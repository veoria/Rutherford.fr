// Exercise the real Next handlers with deterministic Graph data and no network.
import assert from 'node:assert/strict';
import { randomBytes, randomUUID, createHash } from 'node:crypto';
import { build } from 'esbuild';
import { createRequire } from 'node:module';
const bundle = await build({
  stdin: {resolveDir:process.cwd(),contents:`
    export {POST} from './app/account/crm/microsoft/route';
    export {GET} from './app/account/crm/microsoft/callback/route';
    export {GET as cron} from './app/api/cron/crm-mail-replies/route';
    export * from './lib/crm/microsoft';`},
  platform:'node', format:'cjs', write:false, bundle:true,
  plugins:[{name:'synthetic',setup(b){
    b.onResolve({filter:/^@vercel\/oidc$/},()=>({path:'oidc',namespace:'federation'}));
    b.onLoad({filter:/.*/,namespace:'federation'},()=>({
      contents:'export const getVercelOidcToken=async options=>globalThis.assertion(options);'
    }));
    b.onResolve({filter:/\/(?:admin-access|supabase\/server)$/},args=>({path:args.path,namespace:'mock'}));
    b.onLoad({filter:/.*/,namespace:'mock'},()=>({
      contents:'export const getAdminAccess=async()=>globalThis.identity;export const createSupabaseAdminClient=()=>globalThis.mockDB;'
    }));
  }}],
});
const api = {};
new Function('require','module',bundle.outputFiles[0].text)(createRequire(import.meta.url),api);
const { POST,GET,cron,microsoftSettings,seal,unseal } = api.exports;
const email = 'person@example.test', account=randomUUID(), brand='R', user=randomUUID(), session=randomUUID();
globalThis.identity={userId:user, sessionId:session, email, ok:true, canManage:false};
const tenant=randomUUID(), client=randomUUID();
const userEnv = { VERCEL_ENV:'production',CRON_SECRET:'fixture',
  CRM_M365_CLIENT_ID:client, CRM_M365_TENANT_ID:tenant, CRM_M365_KEY:randomBytes(32).toString('hex') };
Object.assign(process.env,userEnv);
const settings = microsoftSettings();
assert.ok(settings);
assert.equal(microsoftSettings({...userEnv,VERCEL_ENV:'preview'}),null);
assert.equal(microsoftSettings({...userEnv,CRM_M365_TENANT_ID:'',MSGRAPH_TENANT_ID:tenant}),null);
assert.throws(()=>api.exports.beginMicrosoft(settings,user,session,'V'));
globalThis.assertion=({audience,signal})=>{
  assert.equal(audience,'api://AzureADTokenExchange');
  assert.ok(signal);
  return 'fixture-assertion';
};
assert.equal(microsoftSettings({...userEnv,MSGRAPH_CLIENT_ID:client}),null);
assert.equal(microsoftSettings({...userEnv,CRM_M365_KEY:'invalid'}),null);
const owner={user,brand,email,account};
const token=seal(settings,'sample',owner);
assert.equal(unseal(settings,token,owner),'sample');
for (const patch of [{brand:'V'},{account:randomUUID()},{user:randomUUID()},{email:'other@example.test'}])
  assert.throws(()=>unseal(settings,token,{...owner,...patch}));
assert.throws(()=>unseal(settings,token));
const origin='https://rutherford.fr';
const base=origin+'/account/crm/microsoft';
const headers={host:'rutherford.fr','x-forwarded-proto':'https',origin,'content-type':'application/json','x-crm-request':'1'};
const post=(action,body={},extra={})=>POST(new Request(base,{method:'POST',headers:{...headers,...extra},body:JSON.stringify({brand,action,...body})}));
const run=(secret='fixture')=>cron(new Request(origin+'/api/cron/crm-mail-replies',{headers:{authorization:'Bearer '+secret}}));
let box=null,finished=null,graphEmail=email,mode='ok',challenge,profileOnly=false;
const lease=randomUUID(),campaign=randomUUID();
const customer = {emailAddress:{address:'customer@example.test'}}, sender={emailAddress:{address:email}};
const message={from:sender,toRecipients:[customer],ccRecipients:[],bccRecipients:[],isDraft:false,subject:'Hi Alex',sentDateTime:'2026-03-16T10:00:00Z',conversationId:'abc=',internetMessageId:'<abc@example.test>'};
globalThis.mockDB={rpc:async(name,args)=>{
  const r=args.request;
  if (name==='crm_mail_sync'){
    if(r.action==='collect') return {data:[{...owner,token:box.token,lease,consentedAt:'2026-03-16T09:00:00Z',
      items:[{campaign,person:1,step:0,at:'2026-03-16T10:01:00Z',recipient:customer.emailAddress.address,subject:'Hi {{prenom}}',
        vars:{name:'Alex',firstName:'Alex',orgName:'Press',country:'',distributor:'',reseller:''}}]}]};
    finished=r;
    return {data:{stopped:r.replies.length}};
  }
  assert.equal(name,'team_crm_mailbox');
  assert.equal(args.actor_id,user);assert.equal(args.session_id,session);
  if(r.brand!==brand) return {data:null};
  if(r.action==='connect') box=r;
  if(r.action==='disconnect') box=null;
  return {data:{profileOnly,email,connected:!!box,checkedAt:null,needsReconnect:false}};
}};
let requests=0;
globalThis.fetch=async (input,init)=>{
  requests++;
  assert.equal(init.redirect,'error');
  const url=new URL(input);
  if(url.hostname==='login.microsoftonline.com'){
    assert.equal(init.body.has('client_secret'),false);
    assert.equal(init.body.get('client_assertion'),'fixture-assertion');
    assert.equal(init.body.get('client_assertion_type'),'urn:ietf:params:oauth:client-assertion-type:jwt-bearer');
    assert.equal(url.pathname,'/'+tenant+'/oauth2/v2.0/token');
    if(init.body.has('code')){
      assert.equal(createHash('sha256').update(init.body.get('code_verifier')).digest('base64url'),challenge);
    } else assert.equal(init.body.get('refresh_token'),'fixture-refresh');
    if(mode==='revoked')return Response.json({error:'invalid_grant'},{status:400});
    return Response.json({access_token:'fixture-access',token_type:'Bearer',scope:'User.Read Mail.ReadBasic',refresh_token:init.body.has('code')?'fixture-refresh':'rotated'});
  }
  assert.equal(url.origin,'https://graph.microsoft.com');
  assert.equal(new Headers(init.headers).get('authorization'),'Bearer fixture-access');
  if(url.pathname==='/v1.0/me')return Response.json({id:account,mail:graphEmail,userPrincipalName:email});
  if(mode==='denied')return new Response(null,{status:403});
  if(mode==='busy')return new Response(null,{status:429});
  if(url.pathname.includes('sentitems'))return Response.json({value:[message]});
  if(url.pathname==='/v1.0/me/messages')return Response.json({value:[{from:customer,sender:customer,isDraft:false,id:'x',subject:'Re: Hi Alex',conversationId:'abc=',receivedDateTime:'2026-03-17T10:00:00Z'}]});
  if(url.pathname==='/v1.0/me/messages/x')return Response.json({id:'x',internetMessageHeaders:[{name:'In-Reply-To',value:message.internetMessageId}]});
  throw Error('unplanned request');
};
assert.equal((await post('status',{}, {origin:'https://example.test'})).status,403);
assert.equal((await post('start',{id:user})).status,400);
assert.equal((await post('connect')).status,400);
for (const action of ['start','status','disconnect'])
  assert.equal((await post(action,{brand:'V'})).status,400);
assert.equal((await run('other')).status,401);
const start=async()=>{
  const resp=await post('start');
  const cookie=resp.headers.get('set-cookie');
  assert.match(cookie,/HttpOnly; Secure; SameSite=Lax/);
  const auth=new URL((await resp.json()).url);
  assert.equal(auth.searchParams.get('redirect_uri'),base+'/callback');
  assert.doesNotMatch(auth.href,/fixture-assertion|Mail\.Send/);
  if(profileOnly) assert.equal(auth.searchParams.get('scope'),'https://graph.microsoft.com/User.Read');
  challenge=auth.searchParams.get('code_challenge');
  return (extra='')=>GET(new Request(base+'/callback?code=example&state='+auth.searchParams.get('state')+extra,
    {headers:{...headers,cookie:cookie.split(';')[0]}}));
};
const login=await start();
assert.equal((await login('&state=repeated')).status,400);
assert.match((await login('&company=V')).headers.get('location'),/outlook=failed&company=R/);
globalThis.identity.sessionId=randomUUID();
assert.equal((await login()).status,400);
globalThis.identity.sessionId=session;
assert.equal(requests,0);
graphEmail='other@example.test';
assert.match((await login()).headers.get('location'),/outlook=mismatch/);
assert.equal(box,null);
graphEmail=email;
assert.equal((await (await start())()).headers.get('location'),origin+'/account/crm?outlook=connected&company=R#day');
assert.equal(unseal(settings,box.token,owner),'fixture-refresh');
assert.doesNotMatch(await (await post('status')).text(),/fixture|v1\./);
assert.equal((await run()).status,204);
assert.deepEqual(finished.replies,[{campaign,person:1,step:0}]);
assert.equal(unseal(settings,finished.token,owner),'rotated');
assert.equal(finished.result,'ok');
for(mode of ['busy','denied','revoked']){
  await run();
  assert.equal(finished.result,mode==='busy'?'retry':'reconnect');
  assert.deepEqual(finished.replies,[]);
}
assert.equal((await (await post('disconnect')).json()).connected,false);
profileOnly=true;
mode='ok';
assert.equal((await (await start())()).headers.get('location'),origin+'/account/crm?outlook=connected&company=R#day');
assert.equal(box.account,account);
assert.ok(!('token' in box));
console.log('CRM Microsoft 365 — OAuth, isolation, replay guards, Graph matching, rotation and revocation OK');
