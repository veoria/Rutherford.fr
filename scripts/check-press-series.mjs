import assert from 'node:assert/strict';
import {pressSeries} from '../crm-ui/press-series.mjs';
const a = (t,id=1) => ({t,b:'R',id,o:id});
const source = [a('XX - CX102-5 2013 SN 002002 - CD102-6 2022 SN YY001234 - P123456'),
  a('KBA Rapida 105 s/n 345679',2), a('CX102 S.No. XX123456',3),
  a('R 704 3B Nr88441 - 2015',4),a('CD 74-5 no. 111111',5),
  a('SM74-4 N° 567890',6),a('Heidelberg serial: T123456',7),
  {...a('offset',8),press:{serial:'345679'}}, {...a('CD 74 sn 333333',9),press:{serial:'333333'}},
  {...a('SM74 SN 111111',10),b:'V',press:{serial:'345679'}},
  a('KBA 2022 - PO 212345 - ID99999'), a('KBA ITX2 SN 800009'), a('PC - SN 888889'),
  a('CD 74-5 - commande N° 567899'),a('CD 74-5 - SN 00000'),a('KBA SN 11111-90')];
const groups=pressSeries(source,{2:{name:'Demo'}});
assert.equal(groups.length,9);
assert.equal(groups[0].records.length,2);
assert.equal(groups[0].records[0].company,'Demo');
assert.equal(groups[0].review,true);
assert.equal(groups.find(x=>x.serial==='111111').records.length,1);
assert.deepEqual(groups.filter(x=>!x.review).map(x=>x.serial),['333333']);
assert.equal(groups.find(x=>x.serial==='YY001234').records[0].machine,'CD102-6 2022');
assert.equal(groups.find(x=>x.serial==='002002').records[0].machine,'CX102-5 2013');
assert.deepEqual(pressSeries([],{}),[]);
console.log('Press serial candidates verified');
