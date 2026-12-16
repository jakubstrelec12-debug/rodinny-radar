import test from 'node:test';
import assert from 'node:assert/strict';
import {pickFeatured} from './featured.js';
const now=Date.parse('2026-12-16T10:00:00Z');
const old={title:'Včera',starts_at:'2026-12-15T10:00:00Z'};
const fair={title:'Za zvířátky do DDM',starts_at:'2026-12-19T12:00:00Z'};
const movie={title:'Pohádky pod stromeček',category:'Kino',starts_at:'2026-12-20T14:00:00Z'};
const far={title:'Za měsíc',starts_at:'2027-01-19T10:00:00Z'};
test('Feature follows editorial priority without selecting expired or far-away events',()=>{
  assert.equal(pickFeatured([old,movie,fair,far],now),fair);
  assert.equal(pickFeatured([old,movie,far],now),movie);
  assert.equal(pickFeatured([old,far],now),null);
});
