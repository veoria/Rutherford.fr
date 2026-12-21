import { randomUUID } from 'node:crypto';
import assert from 'node:assert/strict';
import test from 'node:test';
import { mailDecision, previewApprovedMail } from '../lib/crm/approved-mail';
import { dispatchApprovedMail, officeHours } from '../lib/crm/mail-dispatch';
import { microsoftSettings, seal } from '../lib/crm/microsoft';

const vars = {name:'Sam Test',firstName:'Sam',orgName:'Print',country:'FR',reseller:'',distributor:''};
const email = 'operator@example.test';
const recipient = 'contact@example.test';
const subject = 'Suivi {{organisation}}';
const body = 'Bonjour {{prenom}},\n\nL’équipe {{societe}}';
const campaign = randomUUID();
const person = {vars,name:vars.name,orgName:vars.orgName,email:recipient,person:21};
const ref = {campaign,version:1,fingerprint:'a'.repeat(64)};
const group = {...ref,name:'Séquence',steps:[{subject,body,delay:0}],enabled:false,warning:false,recipients:[person]};
const preview = (item:unknown) => previewApprovedMail({connected:true,campaigns:[item]},email).campaigns[0];

test('approval binds a specific version and list, without client-provided recipients', () => {
  const cmd = {action:'approve',brand:'R',...ref};
  assert.ok(mailDecision.safeParse(cmd).success);
  for (const patch of [{brand:'V'},{email},{version:0},{fingerprint:undefined},{sender:email}])
    assert.equal(mailDecision.safeParse({...cmd,...patch}).success,false);
  assert.ok(preview(group).valid);
  assert.deepEqual(preview(group).recipients[0].messages,[{subject:'Suivi Print',body:'Bonjour Sam,\n\nL’équipe Rutherford'}]);
  for (const target of [email,recipient.toUpperCase(),'a@b.c, second@example.org'])
    assert.equal(preview({...group,recipients:[person,{...person,email:target}]}).valid,false);
  for (const s of ['Bad\nheader','{{inconnu}}','{{revendeur}}'])
    assert.equal(preview({...group,steps:[{subject:s,body,delay:0}]}).valid,false);
});
test('Paris 09:00 inclusive to 17:00 exclusive, DST and weekends', () => {
  for (const d of ['2026-01-05T08:00','2026-07-06T07:00','2026-07-06T14:59']) assert.ok(officeHours(new Date(d+'Z')));
  for (const d of ['2026-01-05T07:59','2026-07-06T15:00','2026-07-04T10:00','2026-01-04T09:00'])
    assert.ok(!officeHours(new Date(d+'Z')));
});

const operator = {user:randomUUID(),email,brand:'R' as const,canSend:true,account:randomUUID()};
const at = '2021-01-05T09:00:00Z';
const who = (address:string) => ({emailAddress:{address}});
const sent = {subject:'Suivi Print',sentDateTime:at,from:who(email),toRecipients:[who(recipient)],ccRecipients:[],
  bccRecipients:[],isDraft:false,conversationId:'abc',internetMessageId:'<abc@example.test>'};
const reply = {id:'msg',conversationId:'abc',from:who(recipient),sender:who(recipient),isDraft:false,
  receivedDateTime:'2021-01-06T09:00:00Z',subject:'Re: Suivi Print'};
async function simulate(scenario:string) {
  const original = process.env;
  const fetcher = globalThis.fetch;
  const calls:string[] = [];
  const posts:unknown[] = [];
  try {
    process.env = {NODE_ENV:'test',VERCEL_ENV:'production',CRM_M365_CLIENT_ID:randomUUID(),
      CRM_M365_TENANT_ID:randomUUID(),CRM_M365_KEY:'12'.repeat(32),CRM_M365_SEND_ENABLED:String(scenario !== 'off')};
    const token = seal(microsoftSettings()!,'test', {...operator,canSend:scenario !== 'readonly'});
    const job = {lease:randomUUID(),token,user:operator.user,account:operator.account,email,recipient,vars,subject,body,
      consentedAt:'2021-01-01T10:00:00Z',prior:scenario === 'first' ? [] : [{at,subject}]};
    globalThis.fetch = async (input,init) => {
      const url = new URL(String(input));
      if (url.origin !== 'https://graph.microsoft.com' || init?.redirect !== 'error') throw Error();
      const path = url.pathname;
      if (path === '/v1.0/me') return Response.json({id:scenario === 'changed'?randomUUID():operator.account,mail:email,userPrincipalName:email});
      if (path.endsWith('/sentitems/messages')) return Response.json({value:scenario==='missing'?[]:[sent]});
      if (path.endsWith('/messages')) return Response.json({value:scenario==='reply'?[reply]:
        scenario==='absence'?[{...reply,subject:'Réponse automatique'}]:[]});
      if (path.endsWith('/messages/msg')) return Response.json({id:'msg',internetMessageHeaders:[{name:'In-Reply-To',value:sent.internetMessageId}]});
      if (path !== '/v1.0/me/sendMail' || init?.method!=='POST') throw Error();
      posts.push(JSON.parse(String(init.body)));
      if(scenario==='timeout') throw Error();
      return new Response(null,{status:scenario==='bad'?200:202});
    };
    await dispatchApprovedMail(async cmd=>{
      assert.equal(cmd.brand,'R');
      calls.push(String(cmd.result||cmd.action));
      if(cmd.action==='claim') return job;
      assert.equal(cmd.lease,job.lease);
      return {ok:scenario!=='stale'};
    },new AbortController().signal,()=>new Date('2026-01-05T10:00:00Z'),async (_s,_input,_sig,profile,send)=>{
      if(profile || !send) throw Error();
      return {access:'test',refresh:'changed'};
    });
    return {calls,posts};
  } finally { globalThis.fetch=fetcher;process.env=original; }
}
test('only approved personal text is submitted, once, and only HTTP 202 is accepted', async()=>{
  for (const s of ['first','followup','bad','timeout']) {
    const {calls,posts} = await simulate(s);
    assert.deepEqual(calls,['claim','begin',['bad','timeout'].includes(s)?'unknown':'accepted']);
    assert.deepEqual(posts,[{message:{subject:'Suivi Print',body:{contentType:'Text',content:'Bonjour Sam,\n\nL’équipe Rutherford'},
      toRecipients:[who(recipient)]},saveToSentItems:true}]);
  }
});
test('no dispatch on missing consent, unverified sent items, reply, stale approval or wrong mailbox',async()=>{
  for (const s of ['off','readonly','stale','absence','missing','reply','changed']) {
    const {calls,posts}=await simulate(s);
    assert.deepEqual(posts,[],s);
    assert.deepEqual(calls,s==='off'?[]:['claim',s==='reply'?'replied':s==='stale'?'begin':'blocked'],s);
  }
});
