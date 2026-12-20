import assert from 'node:assert/strict';
import { salesRequest, salesReport } from '../lib/crm/sales.ts';
import { projectSales } from '../lib/crm/reseller-profile.ts';
import { assignSales } from '../crm-ui/sales.mjs';
import { resellerYears, networkActivity } from '../crm-ui/reseller-profile.mjs';

const partner = 'Atelier test';
const source = { partner, country:'France', org:12, portal:'10000000-0000-4000-8000-000000000001',
  from:'2024-01-01', asOf:'2026-12-19', matches:[{key:'deal:44',reason:'Circuit proposé'}] };
const row = { year:2026, country:'France', partner, issuer:'RUTHERFORD', basis:'Site', status:'Document',
  kind:'Système', doc:'F-2026-1', ht:12500, systems:2, orders:['AA-21'], ids:[41,42], hint:'', missing:false };
const report = salesReport.parse({ asOf:'2026-12-20', profileSources:[source], annual:Array(19).fill(0),
  rows:[row, {...row, ht:1250, systems:0}, {...row,doc:'F-2026-2',ht:-750,systems:-1},
    {...row,doc:'F-2026-3',ht:5000,ids:[44],orders:['BB-14'],status:'Proposition',systems:null},
    {...row,doc:'F-2026-4',ht:3000,ids:[],orders:[],orderHint:'XX-25'},
    {...row,doc:'F-2026-5',partner:'Autre atelier',ht:500000},
  ],
});
for (const view of ['resellers','directory']) {
  assert.ok(salesRequest.safeParse({brand:'R',view}).success);
  for (const patch of [{portal:source.portal},{org:12},{brand:'V'},{view:'external'}])
    assert.equal(salesRequest.safeParse({brand:'R',view,...patch}).success,false);
}
for (const patch of [{profileSources:[source,source]}, {profileSources:[{...source,asOf:'2027-01-01'}]},
  {rows:[{...row,orders:['x@example.com']}]}, {profileSources:[{...source,contact:'x'}]}])
  assert.equal(salesReport.safeParse({...report,...patch}).success,false);

const event = { ref:41, validated:'2025-03-04', won:'2026-02-01', po:'AA-21', source:'X-Rite', ticket:null, eligibility:'eligible' };
const ticket = { ref:null,validated:null,won:null,po:null,source:null,ticket:'2026-12-12',eligibility:null };
const records = [event,{...event,ref:42,validated:'2023-12-30'},ticket,ticket,{...ticket,ticket:'2026-12-20'}];
function database(link=12, candidate=true, po='BB-14') {
  const rows = records.map((r,i) => ({...r,key:r.ref ? 'deal:'+r.ref : 'ticket:'+i,
    org_id:source.portal,snapshot:source.asOf}));
  rows.push({...event,ref:44,key:'deal:44',org_id:candidate?null:'10000000-0000-4000-8000-000000000003',
    snapshot:source.asOf,po,validated:'2025-10-18'});
  return {from(table) {
    const where = {};
    return {
      select(cols){assert.ok(!/email|company|gid|name|notes/.test(cols));return this;},
      eq(k,v){where[k]=v;return this;},
      in(k,v){
        assert.equal(table,'organizations');
        assert.deepEqual(where,{type:'reseller'});
        assert.deepEqual([k,v],['id',[source.portal]]);
        return {data:[{id:source.portal,pipedrive_org_id:link}]};
      },
      lte(k,v){assert.deepEqual([k,v],['snapshot',source.asOf]);return this;},
      order(k){assert.equal(k,'key');return this;},
      range(a,b){
        assert.equal(table,'reseller_activity');
        assert.deepEqual(where,{excluded:false});
        assert.deepEqual([a,b],[0,499]);
        return {data:rows.slice(a,b+1)};
      },
    };
  }};
}
assert.deepEqual(await projectSales(null,report,'directory'),{profiles:[{org:12,partner}]});
assert.equal('profileSources' in await projectSales(null,report),false);
await assert.rejects(projectSales(database(13),report,'resellers'));
const payload = await projectSales(database(),report,'resellers');
assert.equal(JSON.stringify(payload).includes(source.portal),false);
const assigned = assignSales(payload,[],new Map());
const deals = [{id:44,b:'R',val:'2025-10-18',elig:'eligible',s:'won',w:'2026-03-01',po:'BB-14'}];
const summarize = (r,include=true) => resellerYears(r,r.profiles[0],assigned,deals,include);
const { years, total } = summarize(payload);
assert.deepEqual([total.ht,total.orders,total.noOrder,total.systems,total.unknown],[21000,2,1,3,1]);
assert.equal(years[0].docs.length,4);
assert.equal(years[0].tickets.length,2);
assert.equal(years[0].portalOrders,1);
assert.equal(years[0].cv.length,0);
assert.deepEqual([years[1].converted,years[1].eligible,total.pendingCV],[2,2,1]);
assert.equal(years[3].covered,false);
const without = summarize(payload,false).total;
assert.deepEqual([without.ht,without.orders,without.cv],[16000,1,1]);
assert.equal(summarize(await projectSales(database(12,false),report,'resellers')).total.cv,1);
for (const po of ['0','000','FA210012','AV210012','F-2026-5','  ']) {
  const x = summarize(await projectSales(database(12,true,po),report,'resellers'));
  assert.deepEqual([x.total.converted,x.total.cv],[1,2]);
}
assert.equal(years[0].rate,null);
assert.equal(total.rate,1);
for (const [po,mismatch] of [['PO BB14',false],['BB-50',true]]) {
  const x = summarize(await projectSales(database(12,true,po),report,'resellers'));
  assert.equal(x.years[1].cv.find((e) => e.ref===44).mismatch,mismatch);
  assert.equal(x.total.converted,2);
}
assert.ok(!JSON.stringify(payload).includes('deal:44'));
const alternate = {org:'h-atelier',country:'France',partner:'Autre atelier',from:source.from,asOf:source.asOf};
assert.equal(salesReport.safeParse({...report,profileSources:[source,{...alternate,matches:source.matches}]}).success,false);
const directory = await projectSales(database(),{...report,profileSources:[source,alternate]},'resellers');
assert.equal(directory.profiles[1].linked,false);
assert.equal(resellerYears(directory,directory.profiles[1],[],[],true).total.rate,null);
const legacy = {...source,candidates:[44]};
delete legacy.matches;
assert.deepEqual(await projectSales(database(),{...report,profileSources:[legacy]},'resellers'),payload);
const decisions = (status) => networkActivity(directory,[{deal:44,status,revision:0,
  labels:[{role:'reseller',entity:'org',name:alternate.partner}]}],new Map());
assert.ok(decisions('dismissed').every(p => p.events.every(e => e.ref!==44)));
assert.ok(decisions('approved')[1].events.some(e => e.ref===44 && !e.pending));
const cohort = resellerYears(payload,{...payload.profiles[0],events:[
  event,{...event},{...event,ref:43},{...event,ref:45,validated:'2026-03-01'},
  {...event,ref:46,po:null},{...event,ref:47,won:'2026-12-20'},
]},assigned,[]);
assert.deepEqual([cohort.total.converted,cohort.total.cv,cohort.total.rate],[2,5,0.4]);
assert.ok(cohort.years[0].cv[0].before);
assert.equal(cohort.years[1].rate,0.5);
assert.equal(cohort.years[0].portalOrders,1);
console.log('Reseller profile privacy, shared orders, credits, cohorts, activity years and pending reviews passed');
