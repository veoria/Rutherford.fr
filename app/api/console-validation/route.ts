import { checkConsoleEmail } from '@/lib/console-email';
import { NextResponse, type NextRequest } from 'next/server';
import { createSupabaseAdminClient, createSupabaseServerClient } from '@/lib/supabase/server';
import { addDealNote, createConsoleValidationDeal, linkDealParties, pipedriveDealUrl, renameDeal } from '@/lib/pipedrive';
import { attributionLines, formatAttribution, introducerOf, parseAttribution } from '@/lib/attribution';
import { socialAttribution } from '@/lib/crm/marketing';
import { cleanPhone, dealFromLeadToken } from '@/lib/console-lead';
import { addConsoleValidationPreviews, asanaTaskUrl, consoleValidationWatchers, createConsoleValidationTask } from '@/lib/asana';
import {
  assigneeMentionsEnabled,
  discordUserForAsanaUser,
  notifyDiscordConsoleNewRequest,
  notifyDiscordConsoleValidation,
} from '@/lib/discord';
import { dropboxEnabled, uploadConsoleValidation } from '@/lib/dropbox';
import { sendMail } from '@/lib/msgraph';
import { acknowledgementEmail } from '@/lib/console-validation-emails';
import { getNotificationEmail, insertConsoleValidation } from '@/lib/console-validations';
import { recordSupportTaskAssignee } from '@/lib/support-tickets';
import { completeCvInvitation, getCvInvitationByToken } from '@/lib/console-invitations';
import { createInvitation } from '@/lib/organizations';
import { teamInviteEmail } from '@/lib/team-emails';

export const dynamic = 'force-dynamic';
export const maxDuration = 120;

const BUCKET = 'console-validations';
const SIGNED_URL_TTL = 60 * 60 * 24 * 365; // 1 year, so the Asana/CRM links keep working
const PHOTO_FIELDS = new Set(['consolePhoto', 'pressPhoto', 'insideConsolePhoto', 'keysPhoto', 'platePhoto']);

const slug = (value: string) =>
  value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 60) || 'request';

// Photos are uploaded straight to Storage by the browser (see ../upload-url);
// here we only receive their references, so the body stays tiny.
type PhotoRef = { field: string; path: string };

const validPhoto = (p: any): p is PhotoRef =>
  p &&
  typeof p.field === 'string' &&
  PHOTO_FIELDS.has(p.field) &&
  typeof p.path === 'string' &&
  /^tmp\/[a-z0-9-]+\/[a-z]+\.[a-z0-9]+$/i.test(p.path);

const escapeNote = (v: string) => v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Clamps an untrusted attribution field to a short, safe string. */
const str = (v: unknown): string | undefined => {
  const s = typeof v === 'string' ? v.trim().slice(0, 120) : '';
  return s || undefined;
};

export async function POST(request: NextRequest) {
  let body: any;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid body' }, { status: 400 });
  }

  const email = typeof body?.email === 'string' ? body.email.trim() : '';
  const companyName = String(body.companyName ?? '').trim();
  const country = String(body.country ?? '').trim();
  const machineName = String(body.machineName ?? '').trim();
  const notes = String(body.notes ?? '').trim();
  const refCode = String(body.ref ?? '').trim().slice(0, 100) || null;
  const inviteToken = String(body.invite ?? '').trim().slice(0, 200);
  // Where the lead came from (UTM / referrer), captured client-side on the first
  // page of the session. Untrusted input, so every field is clamped.
  const phone = cleanPhone(body.phone);
  const parsedAttribution = parseAttribution(body.attribution);
  const attribution = formatAttribution(parsedAttribution);
  const introducer = introducerOf(parsedAttribution);
  const sourceDetails = attributionLines(parsedAttribution);

  if (!checkConsoleEmail(email).valid) {
    return NextResponse.json({ error: 'A valid email address is required' }, { status: 400 });
  }
  if (!companyName || companyName.length > 200) {
    return NextResponse.json({ error: 'Company name is required' }, { status: 400 });
  }
  if (!country || country.length > 100 || !machineName || machineName.length > 200 || notes.length > 5000) {
    return NextResponse.json({ error: 'Missing or invalid fields' }, { status: 400 });
  }

  const photos: PhotoRef[] = Array.isArray(body.photos) ? body.photos.filter(validPhoto).slice(0, 5) : [];

  // Link the request to the visitor's account when they happen to be signed in.
  let userId: string | null = null;
  let submitterEmail: string | null = null;
  try {
    if (process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
      const { data } = await (await createSupabaseServerClient()).auth.getUser();
      userId = data.user?.id ?? null;
      submitterEmail = data.user?.email ?? null;
    }
  } catch {
    // Anonymous submission — fine.
  }

  // A signed-in reseller / distributor is submitting on behalf of a CLIENT: the
  // company + email are the client's. Attribute the request to the reseller,
  // keep it off their personal tracker (user_id null), and invite the client to
  // claim their account (they link to the reseller's org on sign-in).
  // An invited client reaches the form via a token link (usually anonymous).
  const invitation = inviteToken ? await getCvInvitationByToken(inviteToken) : null;

  let resellerId: string | null = null;
  let resellerOrgId: string | null = null;
  let resellerOrgName: string | null = null;
  let onBehalf = false;
  if (userId && process.env.SUPABASE_SERVICE_ROLE_KEY) {
    try {
      const admin = createSupabaseAdminClient();
      const { data: prof } = await admin
        .from('profiles')
        .select('account_type, organization_id')
        .eq('id', userId)
        .maybeSingle();
      const at = prof?.account_type as string | undefined;
      if (at === 'reseller' || at === 'distributor' || at === 'team') {
        onBehalf = true;
        resellerId = userId;
        // Linking the client into the inviter's org applies to resellers /
        // distributors only — an internal team member's client must not be
        // added to Rutherford's own organization.
        if (at === 'reseller' || at === 'distributor') {
          resellerOrgId = (prof?.organization_id as string | null) ?? null;
          if (resellerOrgId) {
            const { data: org } = await admin
              .from('organizations')
              .select('name')
              .eq('id', resellerOrgId)
              .maybeSingle();
            resellerOrgName = (org?.name as string | null) ?? null;
          }
        }
      }
    } catch {
      /* treat as a normal submission */
    }
  }
  // If the reseller entered their OWN email, it's a normal submission for their
  // own press — not on behalf of a client.
  if (onBehalf && submitterEmail && email.toLowerCase() === submitterEmail.toLowerCase()) {
    onBehalf = false;
    resellerId = null;
  }
  // A valid invitation always attributes the request to the inviter and keeps
  // it off any personal tracker (the client filled it in on their behalf).
  if (invitation) {
    onBehalf = true;
    resellerId = invitation.inviterId;
    resellerOrgId = null;
    resellerOrgName = null;
  }
  const recordUserId = onBehalf ? null : userId;

  // 1) Pipedrive Deal first: its id stamps the title that everything else reuses.
  // When the lead was opened at step 1 (signed token for this email), complete
  // that deal with the press instead of opening a second one.
  const baseTitle = [country, companyName, machineName].map((s) => s.trim()).filter(Boolean).join(' - ');
  const startedDealId = dealFromLeadToken(body.lead, email);
  let dealId: number | null;
  let title: string;
  if (startedDealId) {
    dealId = startedDealId;
    title = `${baseTitle} - ID${startedDealId}`;
    await renameDeal(dealId, title);
  } else {
    const deal = await createConsoleValidationDeal({ company: companyName, country, machine: machineName });
    title = deal?.title ?? baseTitle;
    dealId = deal?.id ?? null;
  }
  await linkDealParties(dealId, { email, company: companyName, phone });

  const submittedAt = new Date().toISOString();
  const infosTxt = [
    'Console validation request',
    `Date     : ${submittedAt}`,
    `Company  : ${companyName}`,
    `Country  : ${country}`,
    `Machine  : ${machineName}`,
    `Email    : ${email}`,
    phone ? `Phone    : ${phone}` : null,
    `Pipedrive: ${dealId ? `ID${dealId}` : 'n/a'}`,
    `Source   : ${attribution}`,
    introducer ? `Apporteur: ${introducer}` : null,
    refCode ? `Referral : ${refCode}` : null,
    notes ? `Notes    : ${notes}` : null,
    '',
    `Photos   : ${photos.map((p) => p.field).join(', ') || 'none'}`,
  ]
    .filter(Boolean)
    .join('\n');

  // 2) Tidy the uploaded photos into a deal-named folder and build share links.
  const photoLinks: Record<string, string> = {};
  let photoCount = 0;
  let storageRef = `${submittedAt.slice(0, 10)}-${dealId ?? Date.now().toString(36)}-${slug(companyName)}`;
  // Final storage paths, kept so the photos can also be mirrored into Dropbox.
  const movedPhotos: { field: string; path: string; ext: string }[] = [];

  if (process.env.SUPABASE_SERVICE_ROLE_KEY && photos.length) {
    const supabase = createSupabaseAdminClient();
    for (const { field, path } of photos) {
      const ext = (path.split('.').pop() || 'jpg').toLowerCase();
      const dest = `${storageRef}/${field}.${ext}`;
      const { error: moveError } = await supabase.storage.from(BUCKET).move(path, dest);
      const finalPath = moveError ? path : dest;
      photoCount += 1;
      movedPhotos.push({ field, path: finalPath, ext });
      const { data: signed } = await supabase.storage.from(BUCKET).createSignedUrl(finalPath, SIGNED_URL_TTL);
      if (signed?.signedUrl) photoLinks[field] = signed.signedUrl;
    }
    await supabase.storage
      .from(BUCKET)
      .upload(`${storageRef}/infos.txt`, new TextEncoder().encode(infosTxt), {
        contentType: 'text/plain; charset=utf-8',
        upsert: true,
      })
      .catch(() => {});
  }

  // 2b) Mirror the request into Dropbox — "<DROPBOX_FOLDER>/<deal title>/" with the
  // photos + infos.txt — when Dropbox is configured. The team works from Dropbox;
  // the Supabase folder above stays the in-account tracker and the fallback.
  // Best-effort: a Dropbox failure is logged and never breaks the submission.
  let dropboxFolder = storageRef;
  let dropboxLink: string | null = null;
  if (dropboxEnabled() && movedPhotos.length && process.env.SUPABASE_SERVICE_ROLE_KEY) {
    try {
      const supabase = createSupabaseAdminClient();
      const files: { field: string; file: File }[] = [];
      for (const { field, path, ext } of movedPhotos) {
        const { data: blob } = await supabase.storage.from(BUCKET).download(path);
        if (blob) files.push({ field, file: new File([blob], `${field}.${ext}`) });
      }
      const up = await uploadConsoleValidation(title, files, infosTxt);
      dropboxFolder = up.folderPath;
      dropboxLink = up.folderLink;
    } catch (error) {
      console.error('Dropbox mirror failed (kept Supabase):', error);
    }
  }

  // 3) Asana task (To do list), 4) acknowledgement email, 5) deal note + row.
  const asanaTaskGid = await createConsoleValidationTask({ title, email, notes, photoLinks, folderLink: dropboxLink });
  // Record who the task is given to before Asana's webhook can report it: the
  // new-request DM below already tells them, so the assignment ping must not.
  if (asanaTaskGid && assigneeMentionsEnabled('console')) {
    const { assigneeGid } = consoleValidationWatchers();
    if (assigneeGid) await recordSupportTaskAssignee(asanaTaskGid, assigneeGid);
  }

  // 3b) Attach lightweight machine previews to the Asana task — a resized JPEG
  // per photo (Supabase image transform), viewable inline in Asana, while the
  // full-resolution originals stay on Dropbox. Best-effort; never blocks.
  if (asanaTaskGid && movedPhotos.length && process.env.SUPABASE_SERVICE_ROLE_KEY) {
    try {
      const supabase = createSupabaseAdminClient();
      const previews: { field: string; file: Blob; ext: string }[] = [];
      for (const { field, path, ext } of movedPhotos) {
        // Both dimensions AND resize:'contain' are required. The transform
        // defaults to resize:'cover', and with a single dimension Storage
        // resizes *and crops* to fill the box — which is why the Asana previews
        // came out cut while the Dropbox originals were intact. 'contain' fits
        // the whole photo inside 1600×1600, so the framing is preserved.
        const { data: signed } = await supabase.storage
          .from(BUCKET)
          .createSignedUrl(path, 600, {
            transform: { width: 1600, height: 1600, resize: 'contain', quality: 68 },
          });
        const res = signed?.signedUrl
          ? await fetch(signed.signedUrl, { cache: 'no-store' }).catch(() => null)
          : null;
        if (res?.ok) {
          previews.push({ field, file: await res.blob(), ext });
          continue;
        }
        // No transform (HEIC source, transforms disabled, quota…): attach the
        // original rather than leaving the task short of a photo.
        const { data: original } = await supabase.storage.from(BUCKET).download(path);
        if (original) previews.push({ field, file: original, ext });
      }
      if (previews.length) await addConsoleValidationPreviews(asanaTaskGid, previews);
    } catch (error) {
      console.error('Asana preview attach failed (non-blocking):', error);
    }
  }

  const ack = acknowledgementEmail({ company: companyName, country, machine: machineName, dealId });
  await sendMail({
    to: await getNotificationEmail(userId, onBehalf ? submitterEmail ?? email : email),
    subject: ack.subject,
    html: ack.html,
  });

  await addDealNote(
    dealId,
    [
      startedDealId
        ? '<b>Validation console terminée</b> : presse et photos reçues.'
        : 'Console validation request received via rutherford.fr/console-validation.',
      `Machine : ${escapeNote(machineName)}`,
      phone ? `Téléphone : ${escapeNote(phone)}` : null,
      `Source : ${escapeNote(attribution)}`,
      ...sourceDetails.map(escapeNote),
      `Photos: ${photoCount}`,
      `Storage: ${storageRef}`,
    ]
      .filter(Boolean)
      .join('<br>')
  );

  const validationId = await insertConsoleValidation({
    userId: recordUserId,
    resellerId,
    refCode,
    email,
    company: companyName,
    country,
    machine: machineName,
    notes,
    pipedriveDealId: dealId,
    dropboxFolder,
    dropboxLink,
    asanaTaskGid,
    photos: photoLinks,
  });

  const social = socialAttribution(parsedAttribution);
  if (validationId && social) {
    try {
      const { error } = await createSupabaseAdminClient()
        .rpc('crm_tag_validation', { cv: validationId, ...social })
        .abortSignal(AbortSignal.timeout(2500));
      if (error) console.warn('Social attribution unavailable');
    } catch { console.warn('Social attribution unavailable'); }
  }

  // Best-effort team ping (no-op without DISCORD_WEBHOOK_URL).
  await notifyDiscordConsoleValidation({
    dealId,
    company: companyName,
    country,
    machine: machineName,
    email,
    asanaUrl: asanaTaskUrl(asanaTaskGid),
    pipedriveUrl: pipedriveDealUrl(dealId),
  });

  // The people the new task is given to (its assignee, and the board's follower
  // when mapped) get a "New console validation request" DM from the Console
  // Validation bot, straight from here rather than through the Asana webhook.
  // The assignee was recorded right after the task was created, so the
  // webhook's assignment ping doesn't repeat this one.
  if (asanaTaskGid && assigneeMentionsEnabled('console')) {
    const { assigneeGid, followerGid } = consoleValidationWatchers();
    const people = new Set(
      [assigneeGid, followerGid].map((gid) => discordUserForAsanaUser(gid)).filter((id): id is string => Boolean(id))
    );
    for (const discordUserId of people) {
      await notifyDiscordConsoleNewRequest(discordUserId, {
        dealId,
        company: companyName,
        country,
        machine: machineName,
        email,
        asanaUrl: asanaTaskUrl(asanaTaskGid),
        pipedriveUrl: pipedriveDealUrl(dealId),
      });
    }
  }

  // Mark the invitation completed (and link the record) so the inviter sees it.
  if (invitation) await completeCvInvitation(inviteToken, validationId);

  // On-behalf submissions: invite the client to claim their account.
  if (onBehalf && resellerOrgId && resellerId) {
    const invite = await createInvitation({
      orgId: resellerOrgId,
      email,
      role: 'member',
      kind: 'client',
      invitedBy: resellerId,
    });
    if (invite) {
      const cmail = teamInviteEmail('client', resellerOrgName, submitterEmail ?? 'Votre revendeur');
      await sendMail({ to: email, subject: cmail.subject, html: cmail.html });
    }
  }

  return NextResponse.json({ ok: true, reference: dealId ? `ID ${dealId}` : null });
}
