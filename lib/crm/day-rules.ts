import type { Company, enrich } from './model';

export type DayDeal = ReturnType<typeof enrich> & {
  orgName?: string;
  roles: string[];
  emailCount: number;
  partnerHint?: string;
  language?: string;
};
// The rule engine also accepts the minimal, company-filtered team projection.
type PlanningDeal = Pick<DayDeal,
  | 'id' | 'b' | 's' | 'g' | 'o' | 'a' | 'u' | 'w' | 'due' | 'todo' | 'po'
  | 'orgName' | 'roles' | 'partnerHint' | 'val' | 'elig' | 'country' | 'src'
  | 'language' | 'emailCount'
> & { press?: DayDeal['press'] };

export type DayItem = {
  id: string;
  agent: 'sales' | 'network' | 'campaigns';
  deal: number;
  title: string;
  company: string;
  reason: string;
  next: string;
  days?: number;
  related?: number[];
  priority: 1 | 2 | 3;
  draft?: { subject: string; body: string; linkedin: string };
  filters?: { dealRole?: string; linkedDeal?: string; orgId?: string };
};

// All inputs are calendar dates. Paris time has already been resolved by the caller.
function date(value?: string) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return NaN;
  const time = Date.parse(value + 'T00:00:00Z');
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === value ? time / 86400000 : NaN;
}
function language(value = '') {
  const tag = value.trim().normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  if (/^(?:fr(?:[-_][a-z]{2})?|francais|french)$/.test(tag)) return 'fr';
  if (/^(?:en(?:[-_][a-z]{2})?|anglais|english)$/.test(tag)) return 'en';
}
function company(d: PlanningDeal) {
  const label = d.orgName?.replace(/[\x00-\x1f]/g, ' ').trim();
  return label && !/@|https?:|www\.|(?:\d[ .()-]*){7}/i.test(label)
    ? label.slice(0, 100)
    : 'Affaire #' + d.id;
}
function southAfrica(d: PlanningDeal) {
  return d.b === 'R' && /^(?:south africa|afrique du sud|za)$/i.test(d.country?.trim() || '');
}
function partner(d: PlanningDeal) {
  return (
    !!d.partnerHint?.trim() ||
    southAfrica(d) ||
    d.roles.some((r) => ['distributor', 'reseller', 'referrer'].includes(r)) ||
    /\b(?:x[\s‑–-]*rite|digital view|dealer|reseller|distributor|revendeur|apporteur)\b/i.test(
      [d.src, d.orgName].join(' '),
    )
  );
}
const finalRole = (d: PlanningDeal) => d.roles.includes('end') || d.roles.includes('direct');

// Free text, purchase references, email addresses and serials stay out of proposed copy.
function equipment(d: PlanningDeal, en: boolean) {
  const p = d.press;
  const model = p?.model
    ?.trim()
    .match(
      /^(?:(?:Heidelberg|Speedmaster)\s+){0,2}(?:XL|CD|CX|SM|SX)\s?(?:52|74|75|92|102|104|105|106)(?!\d)/i,
    )?.[0];
  const roland = p?.model
    ?.trim()
    .match(/^(?:man\s*roland\s+){1,2}(R\s?[679]\d{2})(?:\s+(hi\s?print|evolution))?\b/i);
  if (roland)
    return (
      (en ? 'your ' : 'votre ') +
      'Manroland ' +
      roland[1].replace(/\s/g, '').toUpperCase() +
      (roland[2] ? (/evolution/i.test(roland[2]) ? ' Evolution' : ' HiPrint') : '')
    );
  const units =
    p && !p.check && !p.inferred && Number.isInteger(p.units) && p.units! > 0 && p.units! <= 12
      ? p.units
      : null;
  if (model) return (en ? 'your ' : 'votre ') + model.replace(/\s+/g, ' ');
  if (units)
    return en
      ? 'your ' + units + '-unit press'
      : 'votre presse à ' + units + (units === 1 ? ' groupe' : ' groupes');
  return en ? 'your press' : 'votre presse';
}

function message(d: PlanningDeal, en: boolean, coordinate: boolean): NonNullable<DayItem['draft']> {
  const v = d.b === 'V';
  const press = equipment(d, en);
  const technical = v
    ? en
      ? 'Which substrate and production speed would you use to test inline colour measurement?'
      : 'Sur quel support et à quelle vitesse de production souhaitez-vous tester la mesure couleur en ligne ?'
    : en
      ? 'Which colour measurement system do you use on ' +
        press +
        ', and how do you adjust the ink keys today?'
      : 'Quel système de mesure couleur utilisez-vous sur ' +
        press +
        ' et comment réglez-vous les zones d’encrage aujourd’hui ?';
  if (coordinate) {
    const brief = v
      ? en
        ? 'Check the substrate and production speed with the partner before discussing a trial.'
        : 'Demander au partenaire de confirmer le support et la vitesse de production pour un essai.'
      : en
        ? 'Ask the reseller to verify the measuring instrument and ink key interface on ' +
          press.replace(/^your /, 'the ') +
          '.'
        : 'Demander au revendeur de vérifier le système de mesure et la commande des encriers sur ' +
          press.replace(/^votre /, 'la ') +
          '.';
    return en
      ? {
          subject: 'Internal review · Partner coordination',
          body:
            'Confirm the partner responsible for this project and check the latest discussion with the reseller. Agree who will follow up and when.\n\n' +
            brief,
          linkedin:
            'Internal note · Ask the partner who owns the next conversation before proposing any invitation.',
        }
      : {
          subject: 'Note interne · Coordination du réseau',
          body:
            'Identifier le partenaire qui suit ce dossier et vérifier les derniers échanges avec le revendeur. Convenir de la personne qui reprend contact et de la date.\n\n' +
            brief,
          linkedin:
            'Note interne · Confirmer avec le partenaire qui gère la relation avant de proposer une invitation.',
        };
  }
  const offer = v ? [18, 19].includes(d.g) : [4, 5].includes(d.g);
  const next = offer
    ? en
      ? 'Which point in the proposal would you like to review first, the installation scope or the schedule?'
      : 'Quel point de l’offre souhaitez-vous préciser en premier, le périmètre de l’installation ou le calendrier ?'
    : en
      ? 'Would a short call with your production team help us agree on a test?'
      : 'Un échange avec votre responsable de production serait-il utile pour définir un essai ?';
  const topic = v
    ? en
      ? 'Inline colour measurement'
      : 'Mesure couleur en ligne'
    : en
      ? 'Ink control on ' + press
      : 'Réglage de l’encrage sur ' + press;
  return {
    subject: topic,
    body:
      (en ? 'Hello ' : 'Bonjour ') +
      '{{prenom}},\n\n' +
      technical +
      '\n\n' +
      next +
      (en ? '\n\nBest regards,' : '\n\nBien cordialement,') +
      '\n{{societe}}',
    linkedin: en
      ? 'Hello {{prenom}}, would you like to connect to discuss ' +
        (v ? 'inline colour measurement on your production line?' : 'ink control on your presses?')
      : 'Bonjour {{prenom}}, pouvons-nous échanger sur ' +
        (v ? 'la mesure couleur en ligne dans votre atelier ?' : 'le réglage de l’encrage sur vos presses ?'),
  };
}

const stages: Record<number, [string, string, string]> = {
  4: [
    'Revoir l’offre',
    'Offre envoyée',
    'Vérifier le périmètre de l’installation et la date prévue pour la décision.',
  ],
  5: [
    'Préparer la négociation',
    'Négociation',
    'Reprendre le dernier échange et identifier le point à arbitrer avant une nouvelle offre.',
  ],
  6: [
    'Préparer l’essai sur presse',
    'Essai',
    'Vérifier le support, le système de mesure et les critères de réussite avec l’équipe technique.',
  ],
  15: [
    'Qualifier le projet VEORIA',
    'Prospection',
    'Vérifier le type de ligne et l’interlocuteur chargé du contrôle couleur.',
  ],
  16: [
    'Préciser le besoin de mesure',
    'Besoin défini',
    'Confirmer le support, la largeur de bande et la vitesse de production.',
  ],
  17: [
    'Cadrer la présentation VEORIA',
    'Présentation',
    'Vérifier les priorités de production et le support à montrer en démonstration.',
  ],
  18: [
    'Revoir l’offre VEORIA',
    'Offre envoyée',
    'Vérifier les hypothèses de cadence et la date de décision attendue.',
  ],
  19: [
    'Préparer la négociation VEORIA',
    'Négociation',
    'Identifier le point à arbitrer entre la configuration et le calendrier.',
  ],
};

type Suggestion = Pick<DayItem, 'title' | 'reason' | 'next'>;
type Scored = { item: DayItem; rank: number };

export function planDay(
  brand: Company,
  day: string,
  deals: PlanningDeal[],
  archived: Partial<Record<string, 'later' | 'done'>> = {},
  mode: 'admin' | 'team' = 'admin',
): DayItem[] {
  const today = date(day);
  if (!Number.isFinite(today) || !['R', 'V'].includes(brand)) return [];
  const age = (value?: string) => today - date(value);
  const within = (n: number, limit: number) => n >= 0 && n <= limit;
  const scoped = new Map<number, PlanningDeal>();
  for (const d of deals) {
    if (d.b !== brand || !Number.isSafeInteger(d.id) || d.id < 1 || d.s === 'lost') continue;
    const updated = age(d.u);
    if (!(age(d.a) >= 0 && updated >= 0)) continue;
    if (
      d.s === 'won'
        ? !within(age(d.w || d.u), 90)
        : d.s !== 'open' || (updated > 365 && !within(age(d.val), 365))
    )
      continue;
    if (!scoped.has(d.id) || scoped.get(d.id)!.u < d.u) scoped.set(d.id, d);
  }
  const groups = new Map<string, PlanningDeal[]>();
  for (const d of scoped.values()) {
    const k = d.o && d.o > 0 ? 'org' + d.o : 'deal' + d.id;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k)!.push(d);
  }
  const picks: Scored[] = [];
  for (const group of groups.values()) {
    const open = group.filter((d) => d.s === 'open');
    const order = (d: PlanningDeal) => !!d.po?.trim() || !!d.w || (brand === 'R' ? [13, 14] : [20]).includes(d.g);
    const requested = (d: PlanningDeal) =>
      brand === 'R' && d.elig === 'eligible' && within(age(d.val), 90) && age(d.val) >= 7;
    const stage = (d: PlanningDeal) => ((brand === 'R' ? d.g <= 6 : d.g >= 15) ? stages[d.g] : undefined);
    const score = (d: PlanningDeal) => (d.s === 'won' ? 0 : order(d) ? 5 : requested(d) ? 4 : stage(d) ? 3 : 1);
    group.sort((a, b) => score(b) - score(a) || b.u.localeCompare(a.u) || a.id - b.id);
    const d = group[0];
    const related = group.slice(1).map((x) => x.id);
    const pending = group.some((x) => x.todo > 0);
    const won = group.some((x) => x.s === 'won');
    const duplicate = group.length > 1;
    const add = (agent: DayItem['agent'], rank: number, info: Suggestion, extra: Partial<DayItem> = {}) => {
      picks.push({
        rank,
        item: {
          ...info,
          id: agent + ':' + d.id,
          deal: d.id,
          company: company(d),
          priority: 2,
          agent,
          ...extra,
        },
      });
    };

    const missing = !finalRole(d);
    const routeUnknown = !d.roles.some((r) => ['direct', 'reseller', 'distributor'].includes(r));
    if (duplicate) {
      add(
        'network',
        open.length ? 91 : 55,
        {
          title:
            won && open.length
              ? 'Rapprocher la vente et les dossiers ouverts'
              : 'Distinguer les projets du même compte',
          reason:
            group.length +
            ' affaires récentes sur la même organisation. Un même partenaire peut suivre plusieurs clients.',
          next: 'Comparer les presses, les clients finaux et les références de commande avant toute relance. Conserver les dossiers distincts.',
        },
        { related },
      );
    } else if (missing || routeUnknown || !d.o || (southAfrica(d) && !d.roles.includes('reseller'))) {
      add('network', requested(d) ? 81 : won ? 70 : 48, {
        title: missing ? 'Identifier le client final' : 'Vérifier le circuit de vente',
        reason: missing
          ? 'Le client final reste à confirmer pour cette affaire.'
          : 'Le rattachement commercial demande une vérification.',
        next:
          (southAfrica(d) ? 'Vérifier la piste Digital View pour l’Afrique du Sud. ' : '') +
          (missing
            ? 'Vérifier qui exploite la machine avant d’attribuer un rôle. Le déposant peut être un partenaire.'
            : 'Vérifier le bon de commande et les partenaires impliqués avant de confirmer le circuit.'),
      });
    }
    if (!open.length || pending) continue;
    if (order(d)) {
      add('sales', 100, {
        title: 'Contrôler la commande avant toute relance',
        reason: d.po?.trim()
          ? 'Une référence de commande figure sur une affaire encore ouverte.'
          : 'L’étape commerciale indique un accord ou une attente de commande.',
        next: 'Vérifier si cet ID figure sur la facture. Un même bon peut couvrir plusieurs affaires. Suspendre la relance commerciale.',
      });
      continue;
    }
    if (duplicate) continue;
    const step = stage(d);
    const cv = requested(d);
    if (!cv && !step) continue;
    const days = cv ? age(d.val) : age(d.u);
    const coordinated = partner(d);
    const review = d.b === 'R' && (((!!d.val || !!d.elig) && !cv) || !!d.press?.check);
    const label = step?.[1];
    const reason = cv
      ? 'Demande de Console Validation enregistrée il y a ' + days + ' jours, éligibilité confirmée.'
      : 'Étape « ' +
        label +
        ' ». Dernière mise à jour de la fiche il y a ' +
        days +
        ' jour' +
        (days === 1 ? '' : 's') +
        '.';
    const advice =
      step?.[2] || 'Relire la réponse technique et vérifier les conditions d’installation sur la presse.';
    const overdue = age(d.due) > 0;
    add(
      'sales',
      overdue ? 94 : cv ? 88 : step && [5, 19].includes(d.g) ? 86 : 72,
      {
        title: step?.[0] || 'Reprendre une Console Validation éligible',
        reason: reason + (overdue ? ' La date de clôture prévue est passée.' : ''),
        next: coordinated
          ? 'Se coordonner avec le partenaire avant de reprendre le dossier. ' + advice
          : advice,
      },
      { days },
    );

    if (mode === 'team') continue;
    const lang = language(d.language);
    const checks: string[] = [];
    if (coordinated) checks.push('la coordination avec le partenaire');
    if (missing || !d.o) checks.push('le rôle du destinataire');
    else if (routeUnknown) checks.push('le circuit d’achat');
    if (!Number.isSafeInteger(d.emailCount) || d.emailCount <= 0) checks.push('les adresses éligibles');
    if (!lang) checks.push('la langue du contact');
    if (review) checks.push('la validation technique');
    if (!cv && (days < 7 || days > 90 || d.g === 15)) checks.push('le moment du suivi');
    if (checks.length) {
      add(
        'campaigns',
        cv ? 65 : 41,
        {
          title: coordinated ? 'Note interne pour le partenaire' : 'Exemple interne à valider',
          reason: 'Vérifier ' + checks.join(', ') + '.',
          next:
            (!lang ? 'Exemple en français. ' : '') +
            'Relire les échanges et confirmer le circuit avant de préparer une campagne.',
        },
        { days, draft: message(d, lang === 'en', coordinated) },
      );
    } else {
      add(
        'campaigns',
        83,
        {
          title: 'Préparer un brouillon ciblé',
          reason:
            'Rôle final confirmé sur cette affaire. ' +
            d.emailCount +
            ' adresse' +
            (d.emailCount > 1 ? 's éligibles.' : ' éligible.'),
          next: 'Relire les échanges et vérifier les destinataires, les variables et la langue avant toute prise de contact.',
        },
        {
          days,
          draft: message(d, lang === 'en', false),
          filters: { dealRole: 'end', linkedDeal: String(d.id) },
        },
      );
    }
  }
  // Prefer one action per account in the first five. Stable ties never depend on input order.
  picks.sort(
    (a, b) => b.rank - a.rank || a.item.deal - b.item.deal || a.item.agent.localeCompare(b.item.agent),
  );
  const counts = { sales: 0, network: 0, campaigns: 0 };
  const leads = new Set<number>();
  const result: DayItem[] = [];
  for (const { item, rank } of picks) {
    if (archived[item.id]) {
      result.push(item);
      continue;
    }
    if (counts[item.agent]++ >= 25) continue;
    if (leads.size < 5 && !leads.has(item.deal)) {
      item.priority = 1;
      leads.add(item.deal);
    } else if (rank < 70) item.priority = 3;
    result.push(item);
  }
  return result.sort((a, b) => a.priority - b.priority);
}
