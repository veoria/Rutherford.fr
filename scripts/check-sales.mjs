import assert from 'node:assert/strict';
import { xriteEmail } from "../crm-ui/xrite-email.mjs";
import { xriteCountries, countryCsv, countryTable } from '../crm-ui/xrite-countries.mjs';
import { salesRequest, salesReport } from '../lib/crm/sales.ts';
import { assignSales, filterSales, salesGroups, salesTotal, soldSystems, NO_COUNTRY, NO_PARTNER } from '../crm-ui/sales.mjs';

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
const byTitle = (a, b) => assignSales(report, [], links, [
  { b: 'R', id: 42, titleCountry: a }, { b: 'R', id: 44, titleCountry: b },
  { b: 'V', id: 42, titleCountry: 'France' },
]);
const bySite = byTitle('Suisse', 'Suisse');
assert.equal(bySite[0].country, 'Suisse');
assert.equal(bySite[0].basis, 'Titre du deal');
assert.equal(bySite[1].country, 'Suisse');
assert.equal(salesTotal(bySite).ht, 11000);
assert.equal(byTitle('Suisse', 'Italie')[0].country, 'Espagne');
assert.equal(byTitle('Suisse', undefined)[0].country, 'Espagne');
assert.equal(bySite[2].country, NO_COUNTRY);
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

// A shared invoice can repeat the first ID on its second system line.
const sale = (doc, ids, systems, xrite='Facturé') => ({ ...line, doc, ids, systems, xrite });
const fixture = [
  sale('A', [1], 1), sale('A', [1,2], 1), sale('A', [1,2,3], 0),
  sale('B', [4,5], 2), sale('C', [4], -1), sale('D', [4], null),
  sale('E', [6], 1, 'Circuit'), sale('F', [7], 1, 'Proposition'),
  {...sale('G', [5], 1), year:2010}, {...sale('H', [8], 1), country:'Italie'},
];
const billed = filterSales(fixture, {channel:'billed',year:'2009',country:'Espagne'});
assert.equal(salesTotal(billed).systems,3);
assert.equal(salesTotal(billed).unknown,1);
const ids = rows => soldSystems(rows).items.map(x=>x.id);
assert.deepEqual(ids(billed), [5,2,1]);
assert.deepEqual(ids(billed.slice().reverse()), [5,2,1]);
assert.deepEqual(ids(filterSales(fixture,{channel:'circuit'})), [6]);
assert.deepEqual(ids(filterSales(fixture,{channel:'pending'})), [7]);
assert.deepEqual(ids(filterSales(fixture,{channel:'known'})), [8,6,5,2,1]);
assert.deepEqual(ids(filterSales(fixture,{channel:'billed',partner:'Autre'})), []);
assert.equal(salesGroups(billed,'country','idCount')[0].idCount,3);
assert.deepEqual(ids([sale('A',[5],1),sale('B',[5],1),sale('C',[5],-1)]),[5]);
assert.deepEqual(ids([sale('A',[5,6],2),sale('B',[5,6],-1)]),[]);
assert.equal(soldSystems([sale('A',[],1),sale('B',[1,2],1)]).unresolved,2);
assert.deepEqual(ids([sale('A',[5],-1),sale('B',[4],null),sale('C',[2],0)]),[]);
console.log('Distinct X-Rite IDs, buyer vs distributor, credits, shared invoices and filters OK');
const indexed = assignSales(report, [], links, [
  { b:'R', id:42, products:['Alpha','Beta'] }, { b:'R', id:44, products:['Beta'] },
  { b:'V', id:42, products:['Gamma'] },
]);
assert.deepEqual(filterSales(indexed,{products:['Alpha']}).map(r=>r.doc),['AV123457']);
assert.equal(filterSales(indexed,{products:['Alpha','Beta']}).length,2);
assert.equal(filterSales(indexed,{products:['Gamma']}).length,0);
assert.equal(filterSales(indexed,{kinds:['Système']}).length,3);
assert.equal(filterSales(indexed,{kinds:['Transport'],products:['Alpha']}).length,0);
assert.equal(filterSales(indexed,{channel:'billed',products:['Beta']}).length,0);
assert.equal(filterSales(indexed,{products:['Beta'],country:'Espagne',year:'2009',kinds:['Système']}).length,2);
assert.equal(salesTotal(filterSales(indexed,{products:['Beta']})).ht,10045);
console.log('Product selection, mixed invoices, line types and combined criteria OK');

const byCountry = xriteCountries(fixture, [
  {b:'R',id:2,titleCountry:'Thailand'}, {b:'V',id:1,titleCountry:'France'},
]);
assert.deepEqual(countryTable(byCountry,'fr').rows,[['Espagne',2],['Italie',1],['Thaïlande',1]]);
assert.equal(countryCsv(byCountry,'en'), '\uFEFF"Country","Systems"\r\n"Spain",2\r\n"Italy",1\r\n"Thailand",1\r\n');
assert.equal(countryCsv(byCountry,'fr'), '\uFEFF"Pays";"Nombre de systèmes"\r\n"Espagne";2\r\n"Italie";1\r\n"Thaïlande";1\r\n');
const uncertain = xriteCountries([
  sale('A',[2581],1), {...sale('B',[2581],1),country:'Italie'},
  {...sale('FA123456',[2582],1),country:'=12345+12345'},
],[]);
assert.deepEqual(uncertain,[{code:'',count:2}]);
assert.equal(countryCsv(uncertain,'en'),'\uFEFF"Country","Systems"\r\n"Unassigned",2\r\n');
assert.deepEqual(xriteCountries(billed,[]),[{code:'ES',count:3}]);
assert.deepEqual(xriteCountries([],[]),[]);
console.log('X-Rite country totals and bilingual two-column CSV OK');
const china = xriteCountries(['Chine','China','Chine continentale','Mainland China','CN']
  .map((country,i) => ({...sale('CN'+i,[i+1],1),country})),[]);
assert.deepEqual(china,[{code:'CN',count:5}]);
assert.deepEqual(countryTable(china,'en').rows,[['China',5]]);
assert.deepEqual(countryTable(china,'fr').rows,[['Chine',5]]);

const mailOptions = {groups:byCountry,period:'2009',asOf:'2009-12-01',language:'en'};
const mail = xriteEmail(mailOptions);
assert.match(mail.html,/4 systems/);
assert.match(mail.html,/in 3 countries/);
assert.match(mail.html,/Through December 1, 2009/);
assert.match(mail.plain,/Spain   2/);
assert.match(mail.plain,/Total   4/);
assert.doesNotMatch(JSON.stringify(mail),/€|12345|FA123456|Partenaire|<script|admin\/crm/);
const frMail = xriteEmail({...mailOptions,language:'fr',filtered:true,groups:china});
assert.match(frMail.html,/5 systèmes/);
assert.match(frMail.html,/dans 1 pays/);
assert.match(frMail.html,/Sélection/);
assert.match(frMail.html,/Chine/);
assert.match(frMail.html,/Au 1 décembre 2009/);
assert.doesNotMatch(xriteEmail({...mailOptions,groups:uncertain}).html,/in 1 country/);
assert.throws(()=>xriteEmail({...mailOptions,period:'<img>'}));
assert.match(xriteEmail({...mailOptions,period:'2008 – 2009'}).html,/2008 – 2009/);
assert.doesNotMatch(xriteEmail({...mailOptions,period:'2008'}).html,/2009/);
console.log('HTML email amounts excluded, totals, dates, selection and languages OK');
