import test from 'node:test';
import assert from 'node:assert/strict';
import {discover,matchesPeriod,dayKey,dateLabel,registrationLabel,priceLabel} from './discovery.js';
const now=new Date('2026-12-21T12:00:00Z');
const city='Jindřichův Hradec';
const events=[
 {id:'today',title:'Vánoční tvoření',city,kind:'event',environment:'indoor',starts_at:'2026-12-21T15:00:00Z',price_czk:0},
 {id:'weekend',title:'Venkovní hra',city,kind:'event',environment:'outdoor',starts_at:'2026-12-26T14:00:00Z',price_czk:null},
 {id:'place',title:'Herna',city,kind:'place',environment:'indoor',price_czk:100},
 {id:'expired',title:'Včera',city,kind:'event',starts_at:'2026-12-20T14:00:00Z'},
];
test('Dates and evergreen places stay separate, including Today and Weekend filters',()=>{
 assert.deepEqual(discover(events,{period:'Dnes'},now).map(e=>e.id),['today']);
 assert.deepEqual(discover(events,{period:'Víkend'},now).map(e=>e.id),['weekend']);
 assert.deepEqual(discover(events,{mode:'places',period:'Dnes'},now).map(e=>e.id),['place']);
});
test('Free excludes unknown prices, indoor excludes unknown environment, search ignores accents',()=>{
 assert.deepEqual(discover(events,{free:true,environment:'indoor',text:'vanocni'},now).map(e=>e.id),['today']);
 assert.equal(discover(events,{free:true,period:'Víkend'},now).length,0);
});
test('Date boundaries use Prague time even on another device timezone and around DST',()=>{
 assert.equal(dayKey('2026-12-20T23:15:00Z'),'2026-12-21');
 assert.equal(dayKey('2027-03-28T22:30:00Z'),'2027-03-29');
 assert.equal(matchesPeriod({...events[0],starts_at:'2026-12-20T23:15:00Z'},'Dnes',now),true);
 assert.equal(matchesPeriod(events[1],'Víkend',new Date('2026-12-27T12:00:00Z')),false);
});
test('Multi-day events overlap date window; places never imply open all year',()=>{
 const exhibition={...events[0],starts_at:'2026-12-01T23:00:00Z',ends_at:'2027-01-06T22:59:59Z'};
 assert.equal(matchesPeriod(exhibition,'Dnes',now),true);
 assert.equal(dateLabel(events[2]),'Bez pevného termínu');
 assert.equal(priceLabel(events[1]),'Cena neuvedena');
 assert.match(registrationLabel(events[0]),/není uvedena/);
});
