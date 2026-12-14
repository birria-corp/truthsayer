'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { buildPublic, hasAired, pubIdFor, parseStorageUrl, todayInAirTz } = require('../lib');

const full = {
  segmentId: 'ep-1-x', film: 'X', topic: 't', variant: 'standard', episodeNumber: 1, tsNumber: 2,
  airDate: '2026-01-01', status: 'published', setupText: 'setup', revealText: 'SECRET', trueStory: 'TRUTH',
  fullText: 'FULL', optionsText: 'OPTS', closer: 'CLOSE', authorUid: 'u', authorEmail: 'e@x',
  questionAudioUrl: 'q', revealAudioUrl: 'r', specialAudioUrl: null,
  entries: [{ text: 'a', isTrue: false }, { text: 'b', isTrue: true }]
};
const leaks = ['SECRET', 'TRUTH', 'FULL', 'OPTS', 'CLOSE', 'isTrue', 'authorUid', 'e@x', '"r"'];

test('gated published segment hides answer fields', () => {
  const out = buildPublic('d1', full, '2026-06-01');
  const json = JSON.stringify(out);
  leaks.forEach(l => assert.ok(!json.includes(l), 'leaked ' + l));
  assert.strictEqual(out.gated, true);
  assert.deepStrictEqual(out.entries, [{ text: 'a' }, { text: 'b' }]);
});
test('draft is never public', () => assert.strictEqual(buildPublic('d', { ...full, status: 'draft' }, '2026-06-01'), null));
test('unaired scheduled is a teaser only', () => {
  const out = buildPublic('d', { ...full, status: 'scheduled', airDate: '2026-12-31' }, '2026-06-01');
  assert.deepStrictEqual(Object.keys(out).sort(), ['aired', 'airDate', 'episodeNumber', 'film', 'pubId', 'status', 'tsNumber'].sort());
  assert.strictEqual(out.aired, false);
});
test('scheduled on its air date is live', () => {
  assert.ok(hasAired({ status: 'scheduled', airDate: '2026-06-01' }, '2026-06-01'));
  assert.ok(!hasAired({ status: 'scheduled', airDate: '2026-06-02' }, '2026-06-01'));
  assert.ok(!hasAired({ status: 'scheduled' }, '2026-06-01'));
});
test('segment with no correct entry exposes reveal (nothing to guess)', () => {
  const out = buildPublic('d', { ...full, entries: [], revealText: 'MONO' }, '2026-06-01');
  assert.strictEqual(out.revealText, 'MONO');
  assert.strictEqual(out.gated, false);
});
test('multi-round answers stripped', () => {
  const out = buildPublic('d', { ...full, entries: [], variant: 'multi-round',
    rounds: [{ title: 'R1', questionText: 'q', revealText: 'RR', options: [{ text: 'o', isTrue: true }] }] }, '2026-06-01');
  const json = JSON.stringify(out.rounds);
  assert.ok(!json.includes('RR') && !json.includes('isTrue'));
});
test('pubId stable, 20 hex, differs from doc id', () => {
  assert.strictEqual(pubIdFor('abc'), pubIdFor('abc'));
  assert.match(pubIdFor('abc'), /^[0-9a-f]{20}$/);
});
test('parseStorageUrl', () => {
  assert.deepStrictEqual(parseStorageUrl('https://firebasestorage.googleapis.com/v0/b/b.app/o/segments%2Fd1%2Freveal.mp3?alt=media&token=t'), { bucket: 'b.app', path: 'segments/d1/reveal.mp3' });
  assert.deepStrictEqual(parseStorageUrl('https://storage.googleapis.com/b.app/segments/d1/reveal.m4a'), { bucket: 'b.app', path: 'segments/d1/reveal.m4a' });
  assert.strictEqual(parseStorageUrl('https://example.com/x.mp3'), null);
});
test('todayInAirTz format', () => assert.match(todayInAirTz(), /^\d{4}-\d{2}-\d{2}$/));
