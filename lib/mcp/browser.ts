import { NextRequest, NextResponse } from 'next/server';
import { sameSiteWrite } from '../admin-policy';
import { accepts, empty, issuer, privateHeaders, resource, privateAuth, teamAuth } from './config';
import { consentDetails, teamConsent } from './team-consent';
import { authorization, decide, digest, form, secret, tokenPattern } from './oauth';
import type { Actor, Store } from './store';
import type { AdminAccess } from '../admin-access';

type Gate = () => Promise<AdminAccess>;
const options = { httpOnly: true, secure: true, sameSite: 'lax' as const, path: '/', maxAge: 600 };

function escape(value: unknown) {
  return String(value ?? '').replace(/[<>&"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
}
// Deliberately separate from the marketing layout: no scripts, telemetry, embeds or fonts.
function screen(title: string, body: string, status = 200, team = false) {
  return new NextResponse(
    '<!doctype html><html lang="fr"><meta charset="utf-8">' +
      '<meta name="viewport" content="width=device-width, initial-scale=1"><title>' +
      escape(title) +
      ' · Rutherford</title>' +
      '<style>*{box-sizing:border-box}body{margin:0;color:#16171d;background:#f6f6f4;font:16px/1.5 system-ui,sans-serif}' +
      'main{width:min(94%,560px);margin:7vh auto;background:white;border-radius:20px;overflow:hidden;border:1px solid #dedfdf}' +
      'main:before{content:"";display:block;height:6px;background:linear-gradient(to right,#16171d 14.28%,#00b8ed 14.28% 28.57%,#f00883 28.57% 42.86%,#ffe100 42.86% 57.14%,#ff7419 57.14% 71.43%,#00ae63 71.43% 85.71%,#7140e2 85.71%)}' +
      'article{padding:clamp(16px,5vw,36px);overflow-wrap:anywhere}small{font:600 12px monospace}h1{font-size:clamp(24px,6vw,32px);line-height:1.12;letter-spacing:-.04em}' +
      'h2{font-size:18px;margin-top:24px}ol{padding-left:22px}li{margin:10px 0}.connected{color:#087448}.connect{display:inline-block;background:#2949db;color:white;font-weight:600;border-radius:12px;text-decoration:none;padding:12px 16px}' +
      'form{display:flex;flex-wrap:wrap;gap:12px;margin:24px 0}button{background:#16171d;color:white;border:1px solid #16171d;font:inherit;font-weight:600;min-height:48px;cursor:pointer;border-radius:12px;padding:8px 16px}' +
      'button:first-of-type:not(:only-of-type){background:white;color:#16171d}a{color:#004d73}aside{background:#fff5be;padding:14px;border-radius:12px}dt{font-weight:600}dd{margin:0 0 10px}</style>' +
      '<main><article><small>RUTHERFORD.FR · ' +
      (team ? 'ÉQUIPE' : 'ADMIN') +
      '</small><h1>' +
      escape(title) +
      '</h1>' +
      body +
      (team
        ? '<a href="/account/crm">Retour au CRM équipe</a>'
        : '<a href="/admin">Retour à l’administration</a>') +
      '</article></main></html>',
    // WebKit needs the page origin for consent and revocation POSTs.
    // Redirects, including those with OAuth parameters, keep no-referrer.
    {
      status,
      headers: { ...privateHeaders, 'Referrer-Policy': 'same-origin', 'Content-Type': 'text/html; charset=utf-8' },
    }
  );
}

function redirect(path: string | URL) {
  return NextResponse.redirect(new URL(path, issuer), { status: 303, headers: privateHeaders });
}

function buttons(path: string, csrf: string, choices: [string, string][]) {
  return (
    '<form method="post" action="' +
    escape(path) +
    '"><input type="hidden" name="csrf" value="' +
    csrf +
    '">' +
    choices
      .map(
        ([action, label]) =>
          '<button type="submit" name="decision" value="' + action + '">' + escape(label) + '</button>'
      )
      .join('') +
    '</form>'
  );
}

function expired(team = false) {
  return screen(
    'Demande indisponible',
    '<p>La demande a expiré, a été traitée ou ne correspond pas à cette session. Recommencez depuis ChatGPT.</p>',
    409,
    team
  );
}

async function action(
  req: NextRequest,
  store: Store,
  identity: Actor,
  target: string,
  oauth: { state: string; challenge: string } | null,
  team: boolean,
  tx: string,
  guard: string
) {
  const post = req.method === 'POST';
  const nonce = post ? req.cookies.get(guard)?.value : secret();
  if (!nonce || !tokenPattern.test(nonce)) return expired(team);
  const consent = team ? teamConsent.safeParse(await store('access', 'status', identity)) : null;
  if (team && !consent?.success) return empty(403);
  const rights = consent?.success ? consent.data : null;
  const csrf = digest(
    JSON.stringify([nonce, identity.actor, identity.sid, target, oauth, rights?.revision, rights?.companies])
  );
  if (post) {
    const data = await form(req);
    if (!data || data.get('csrf') !== csrf) return empty(403);
    const choice = data.get('decision');
    if (oauth) {
      if (choice !== 'allow' && choice !== 'deny') return empty(400);
      const url = await decide(
        store,
        rights ? { ...identity, revision: rights.revision } : identity,
        oauth,
        choice === 'allow',
        team ? teamAuth : privateAuth
      );
      if (!url) return expired(team);
      const out = redirect(url);
      out.cookies.set(tx, '', { ...options, maxAge: 0 });
      out.cookies.set(guard, '', { ...options, maxAge: 0 });
      return out;
    }
    if (choice === 'disconnect') {
      const result = await store('access', 'disconnect', identity);
      return result?.actor === identity.actor ? redirect(target) : expired(team);
    }
    return empty(400);
  }
  let out: NextResponse;
  if (rights) {
    out = screen(
      oauth ? 'Connecter ChatGPT au CRM équipe ?' : 'Mes accès ChatGPT',
      consentDetails(rights, !!oauth) +
        (oauth || rights.connections > 0 ? buttons(
          target,
          csrf,
          oauth
            ? [
                ['deny', 'Refuser'],
                ['allow', 'Autoriser ChatGPT'],
              ]
            : [['disconnect', 'Déconnecter ChatGPT']]
        ) : ''),
      200,
      true
    );
  } else if (oauth) {
    const status = await store('access', 'status', identity);
    if (!status) return empty(403);
    out = screen(
      'Autoriser ChatGPT à consulter le CRM de Rutherford et VEORIA ?',
      '<p>ChatGPT pourra consulter les priorités commerciales, le réseau de partenaires et les suggestions de campagnes des deux sociétés, ainsi que l’historique des revendeurs Rutherford.</p>' +
        '<p>Les résultats peuvent inclure des noms de sociétés, des références d’affaires et les caractéristiques des presses. Les coordonnées des contacts, les notes privées et les numéros de série sont exclus.</p>' +
        '<p><strong>Lecture seule.</strong> ChatGPT ne peut ni modifier le CRM, ni attribuer un dossier, ni envoyer de message.</p>' +
        '<aside>Durée maximale de 8 heures. Vérifiez que vous êtes dans votre espace ChatGPT professionnel et que vous avez demandé cette connexion.</aside>' +
        buttons(target, csrf, [
          ['deny', 'Refuser'],
          ['allow', 'Autoriser ChatGPT'],
        ])
    );
  } else {
    const status = await store('access', 'status', identity);
    if (!status) return empty(403);
    out = screen(
      'ChatGPT · Rutherford et VEORIA',
      '<p>Connexions actives sur mon compte <strong>' +
        Number(status.connections) +
        '</strong></p>' +
        '<p>Dans les réglages MCP de votre espace ChatGPT, choisissez OAuth et utilisez cette adresse.</p><code>' +
        resource +
        '</code>' +
        '<p>Accès en lecture seule aux synthèses du CRM des deux sociétés et aux bilans des revendeurs. Chaque connexion expire sous 8 heures et dépend de votre session administrateur. Vous pouvez révoquer toutes les connexions à tout moment.</p>' +
        buttons(target, csrf, [['disconnect', 'Révoquer mes accès ChatGPT']])
    );
  }
  out.cookies.set(guard, nonce, options);
  return out;
}

export async function browserPage(
  req: NextRequest,
  kind: 'admin' | 'oauth',
  getAccess: Gate,
  store: Store,
  team = false
) {
  if (!accepts(req)) return empty(404);
  const path =
    kind === 'admin'
      ? team
        ? '/account/crm/chatgpt'
        : '/admin/mcp'
      : team
        ? '/mcp/team/authorize'
        : '/mcp/authorize';
  const tx = team ? '__Host-rutherford-team-oauth' : '__Host-rutherford-oauth';
  const guard = team ? '__Host-rutherford-team-review' : '__Host-rutherford-review';
  if (req.method === 'POST' && !sameSiteWrite(req.headers)) return empty(403);
  const params = req.nextUrl.searchParams;
  try {
    let oauth = null;
    if (kind === 'oauth') {
      if (req.nextUrl.search) {
        if (req.method !== 'GET') return empty(400);
        const info = authorization(params, team ? teamAuth : privateAuth);
        if (!info) return empty(400);
        // Keep OAuth parameters off the login URL and out of analytics.
        const out = redirect(path);
        out.cookies.set(tx, Buffer.from(JSON.stringify(info)).toString('base64url'), options);
        return out;
      }
      const raw = req.cookies.get(tx)?.value;
      if (!raw) return expired(team);
      try {
        const { challenge, state } = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8'));
        if (
          typeof challenge !== 'string' ||
          !tokenPattern.test(challenge) ||
          typeof state !== 'string' ||
          !/^[\x21-\x7e]{1,1024}$/.test(state)
        )
          return expired(team);
        oauth = { state, challenge };
      } catch {
        return expired(team);
      }
    } else if (req.nextUrl.search) return empty(400);
    const gate = await getAccess();
    if (!gate.ok) {
      if (req.method === 'POST' || gate.reason === 'forbidden') return empty(403);
      const step =
        gate.reason === 'unauthenticated'
          ? 'sign-in'
          : gate.reason === 'needs_2fa_setup'
            ? 'security'
            : 'verify-2fa';
      return redirect('/account/' + step + '?next=' + encodeURIComponent(path + req.nextUrl.search));
    }
    if (!team && !gate.canManage) return empty(403);
    return await action(req, store, { actor: gate.userId, sid: gate.sessionId }, path, oauth, team, tx, guard);
  } catch {
    return screen('Accès temporairement indisponible', '<p>Réessayez plus tard.</p>', 503, team);
  }
}
