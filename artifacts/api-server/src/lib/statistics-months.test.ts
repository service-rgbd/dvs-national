import assert from 'node:assert/strict';
import {test} from 'node:test';
import {recentUtcMonths,fillSubmissionMonths} from './statistics-months';
test('six mois civils, passage d’année et bornes UTC',()=>{
  const range=recentUtcMonths(new Date('2026-02-03T12:00:00Z'));
  assert.deepEqual(range.months,['2025-09','2025-10','2025-11','2025-12','2026-01','2026-02']);
  assert.equal(range.start.toISOString(),'2025-09-01T00:00:00.000Z');
  assert.equal(range.end.toISOString(),'2026-03-01T00:00:00.000Z');
});
test('remplit les mois sans soumission uniquement dans le résultat agrégé',()=>{
  const {months}=recentUtcMonths(new Date('2026-12-26T10:00:00Z'));
  assert.deepEqual(fillSubmissionMonths(months,[{month:'2026-09',count:7},{month:'2026-12',count:2},{month:'2026-05',count:99}]).map(x=>x.count),[0,0,7,0,0,2]);
});
