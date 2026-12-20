import assert from 'node:assert/strict';
import { salesRequest, salesReport } from '../lib/crm/sales.ts';
import { assignSales, filterSales, salesGroups, salesTotal, NO_COUNTRY, NO_PARTNER } from '../crm-ui/sales.mjs';

const line = {
  year: 2009, issuer: 'PLF DAVID', doc: 'FA123456', ht: 12345, systems: 2,
  country: 'Espagne', partner: 'Partenaire', basis: 'Livraison', status: 'Proposition',
  kind: 'Système', ids: [42, 44], hint: '', missing: false,
};
const report = salesReport.parse({
  asOf: '2009-12-01', annual: [0, 11000], rows: [
    line,
    { ...line, doc: 'AV123457', ht: -2300, systems: -1, ids: [42] },
    { ...line, doc: 'FA123458', ht: 0, missing: true, systems: null, ids: [], country: '', partner: '', status: 'Indéterminé' },
  ],
});
assert.ok(salesRequest.safeParse({ brand: 'R' }).success);
for (const brand of ['V', 'A', null]) assert.equal(salesRequest.safeParse({ brand }).success, false);
assert.equal(salesRequest.safeParse({ brand: 'R', actor: 1 }).success, false);
for (const patch of [{ht: 1.5}, {missing:true}, {year:2010}, {ids:[0]}, {email:'x'}, {hint:'x@example.com'}, {issuer:'V'}]) {
  assert.equal(salesReport.safeParse({ ...report, rows: [{ ...line, ...patch }] }).success, false);
}
assert.equal(salesReport.safeParse({ ...report, annual: [0] }).success, false);
assert.equal(salesReport.safeParse({ ...report, notes: [] }).success, false);

const links = new Map([['R-42', {revision: 1, parties: [{role:'reseller', entity:'org', name:'Atelier'}]}]]);
const review = (deal, name) => ({ deal, status: 'approved', revision: deal === 42 ? 1 : 0,
  labels: name ? [{role:'reseller', name}] : [] });
const assign = (...reviews) => assignSales(report, reviews, links);
const original = assign();
assert.equal(original.length, 4);
assert.equal(original[3].ht, 955);
assert.equal(original[3].country, NO_COUNTRY);
assert.deepEqual(salesTotal(original), { ht: 11000, systems: 1, pending: 2, unknown: 1, missing: 1 });
assert.equal(filterSales(original, {year:'2008'}).length, 0);
assert.equal(filterSales(original, {q:'espagne #44', focus:'proposal'}).length, 1);
assert.equal(filterSales(original, {focus:'missing'}).length, 2);
assert.equal(filterSales(original, {focus:'uncertain'}).length, 1);
assert.equal(assign({...review(42),revision:0})[1].partner, 'Partenaire');
assert.equal(assign({...review(42),status:'dismissed'})[1].partner, NO_PARTNER);
assert.equal(assign(review(42))[0].partner, NO_PARTNER);
assert.equal(assign(review(42), review(44, 'Autre'))[0].status, 'À répartir');
const final = assign(review(42), review(44, 'ATELIER'));
assert.equal(final[0].partner, 'Atelier');
assert.equal(final[1].partner, 'Atelier');
assert.equal(salesTotal(filterSales(final, {focus:'approved'})).ht, 10045);
for (const axis of ['country','partner']) {
  const groups = salesGroups(final, axis, 'ht');
  assert.equal(groups.length, 2);
  assert.equal(groups[0].systems, 1);
  assert.equal(groups.reduce((sum,g) => sum + g.ht, 0), 11000);
}
const alias = {name:'Partenaire de la presse SARL',partner:'Partenaire'};
const named = salesReport.parse({...report, aliases:[alias]});
for (const aliases of [[alias,alias], [{...alias,partner:'Absent'}], [{...alias,extra:'note'}]]) {
  assert.equal(salesReport.safeParse({...report,aliases}).success, false);
}
const saved = new Map([['R-42', {revision:1, parties:[{role:'reseller',entity:'org',name:alias.name}]}]]);
const accepted = assignSales(named, [review(42), review(44,alias.partner)], saved);
assert.equal(accepted[0].status, 'Validé');
assert.equal(accepted[0].partner, alias.partner);
assert.equal(accepted[1].partner, alias.partner);
assert.equal(salesTotal(accepted).ht, 11000);
assert.equal(assignSales(named, [review(42),review(44,alias.name+' Autre')], saved)[0].partner, NO_PARTNER);
console.log('CRM sales projections, attribution and totals OK');

const xr = salesReport.parse({...report,rows:[
  {...line,xrite:'Facturé'},
  {...report.rows[1],xrite:'Facturé'},
  {...line,xrite:'Proposition',systems:3,doc:'FA000013'},
  {...line,kind:'Accessoire X-Rite',systems:0,ids:[],doc:'FA000014'},
  {...line,xrite:'Facturé',systems:null,ids:[],doc:'FA000015'}
]});
for(const patch of [{xrite:'X-Rite'},{xrite:'Circuit'},{xrite:'Proposition',ids:[]}]){
  assert.equal(salesReport.safeParse({...report,rows:[{...line,...patch}]}).success,false);
}
const validation = (deal) => ({...review(deal),labels:[{role:'distributor',name:'X-Rite'}]});
const counts = (...decisions) => {
  const all=assignSales(xr,decisions,links);
  const known=filterSales(all,{channel:'known'}), pending=filterSales(all,{channel:'pending'});
  assert.equal(salesTotal(all).systems,4);
  assert.equal(salesTotal(known).unknown,1);
  assert.equal(filterSales(known,{year:'2008'}).length,0);
  assert.equal(filterSales(known,{country:'Italie'}).length,0);
  return [salesTotal(known).systems,salesTotal(pending).systems];
};
assert.deepEqual(counts(),[1,3]);
assert.deepEqual(counts(validation(42)),[1,3]);
assert.deepEqual(counts({...validation(42),revision:0},validation(44)),[1,3]);
assert.deepEqual(counts(validation(42),validation(44)),[4,0]);
assert.deepEqual(counts(validation(42),{...validation(44),status:'dismissed'}),[1,0]);
assert.deepEqual(counts(review(42),review(44)),[1,0]);
console.log('X-Rite billing, credits, unknown quantities, shared orders and proposal filters OK');
