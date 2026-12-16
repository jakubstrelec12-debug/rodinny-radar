import test from 'node:test';
import assert from 'node:assert/strict';
import {eventDistance,matchesAge,loadEvents,PILOT_CENTER} from './data.js';
test('Missing venue position is approximate only in pilot city',()=>{
  assert.equal(eventDistance(PILOT_CENTER,{city:'Jindřichův Hradec',latitude:null,longitude:null}).approximate,true);
  assert.equal(eventDistance(PILOT_CENTER,{city:'Třeboň'}).km,null);
  assert.equal(eventDistance(PILOT_CENTER,{latitude:49.145,longitude:15.004}).approximate,false);
});
test('Single child age is respected; unknown age is not a minimum',()=>{
  assert.equal(matchesAge({min_age:4},[{age:3}],false),false);
  assert.equal(matchesAge({min_age:4},[{age:3},{age:6}],false),true);
  assert.equal(matchesAge({},[{age:3}],false),true);
});
test('API selects published non-expired rows and coalesces duplicate times only', async t=>{
  const first={id:'a',title:'Pohádka',city:'Jindřichův Hradec',starts_at:'2030-12-20T14:00:00Z'};
  const second={...first,id:'b',starts_at:'2030-12-20T15:00:00Z'};
  t.mock.method(globalThis,'fetch',async u=>{
    const params=new URL(u).searchParams;
    assert.equal(params.get('status'),'eq.published');
    assert.match(params.get('or'),/ends_at.gte/);
    return {ok:true,json:async()=>[first,{...first,id:'duplicate'},second,{}]};
  });
  assert.deepEqual((await loadEvents()).map(x=>x.id),['a','b']);
});
