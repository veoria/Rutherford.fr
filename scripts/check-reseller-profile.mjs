import assert from 'node:assert/strict';
import { salesRequest, salesReport } from '../lib/crm/sales.ts';
import { projectSales } from '../lib/crm/reseller-profile.ts';
import { assignSales } from '../crm-ui/sales.mjs';
import { resellerYears } from '../crm-ui/reseller-profile.mjs';

const partner = 'Atelier test';
const source = { partner, country:'France', org:12, portal:'10000000-0000-4000-8000-000000000001',
  from:'2024-01-01', asOf:'2026-12-19', candidates:[44] };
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
function database(link=12, candidate=true) {
  return {from(table) {
    const where = {};
    return {
      select(cols){assert.ok(!/email|company|gid|name|notes/.test(cols));return this;},
      eq(k,v){where[k]=v;return this;}, order(){return this;},
      is(k,v){where[k]=v;return this;}, in(k,v){where[k]=v;return this;}, gte(){return this;},
      lte(k,v){
        assert.equal(v,source.asOf);
        if(k==='snapshot') return this;
        assert.deepEqual(where,{org_id:null,excluded:false,ref:[44]});
        return {data:candidate?[{ref:44}]:[]};
      },
      single(){
        assert.equal(table,'organizations');
        assert.deepEqual(where,{id:source.portal,type:'reseller'});
        return {data:{pipedrive_org_id:link}};
      },
      range(){
        assert.equal(table,'reseller_activity');
        assert.deepEqual(where,{org_id:source.portal,excluded:false});
        return {data:records};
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
console.log('Reseller profile privacy, shared orders, credits, activity years and pending reviews passed');
