import assert from 'node:assert/strict';
import { reviewRequest as parse } from '../lib/crm/reviews.ts';
const item = { action:'decide', deal:42, brand:'R', version:1, revision:0, status:'approved',
  parties:[{role:'reseller', entity:'org', id:125}], labels:[{role:'end', name:'Maison du papier'}] };
assert.deepEqual(parse({ ...item, editor:'stale', proposal:{}, labels:[{...item.labels[0], note:'discard'}] }), item);
assert.deepEqual(parse({ ...item, status:'pending' }), {...item, status:'pending', parties:[], labels:[]});
assert.deepEqual(parse({ ...item, status:'dismissed' }), {...item, status:'dismissed', parties:[], labels:[]});
assert.deepEqual(parse({brand:'R',action:'list',status:'approved'}), {brand:'R',action:'list'});
assert.deepEqual(parse({brand:'R',action:'get',deal:1}), {brand:'R',action:'get',deal:1});
assert.ok(parse({...item,parties:[]}));
for (const patch of [
  {brand:'A'},{brand:'V'},{brand:null},{deal:'42'},{version:0},{version:null},{revision:-1},
  {action:'edit'},{status:'confirmed'},{parties:[],labels:[]},{parties:[...item.parties,...item.parties]},
  {labels:[...item.labels,...item.labels]},{labels:[{name:'Name',role:'owner'}]},
  {parties:Array.from({length:30},(_,i)=>({...item.parties[0],id:i+1}))},
  ...['','  ','name@example.test','<b>','www.example.com','05 21 00 11 22', 'x'.repeat(126)].map(name=>({labels:[{name,role:'end'}]}))
]) assert.equal(parse({...item,...patch}),null);
console.log('Scoped sales review payload checks passed');

import { parseRevenue } from '../crm-ui/revenue.mjs';
const annual = {format:'rutherford-revenue-1',asOf:'2009-12-31',exercises:[{year:2008,net:0},{year:2009,net:12345}]};
const read = (o) => parseRevenue(JSON.stringify(o));
assert.equal(read(annual).rows[1].cumulative,12345);
for (const patch of [
  {format:'other'}, {asOf:'2009-02-29'}, {asOf:'2010-01-02'}, {notes:'extra'},
  {exercises:annual.exercises.slice(1)}, {exercises:annual.exercises.slice().reverse()},
  ...[{note:1},{year:2009},{net:0.1},{net:'1'},{net:2**53}].map(m => ({
    exercises:[{...annual.exercises[0],...m},annual.exercises[1]]
  }))
]) assert.throws(() => read({...annual,...patch}));
