'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { renderSharePage, buildPublic, hasAired, pubIdFor, parseStorageUrl, todayInAirTz } = require('../lib');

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

test('share page: aired segment gets film title + logo, redirects to deep link', () => {
  const pub = buildPublic('d1', { ...full }, '2026-06-01');
  const { html, known, target } = renderSharePage(pub.pubId, { ...pub, film: 'The Iron Giant (1999)' }, 'https://x/share/' + pub.pubId);
  assert.ok(known);
  assert.ok(html.includes('<meta property="og:title" content="The Truthsayer - The Iron Giant (1999)">'));
  assert.ok(html.includes('og-image.jpg'));
  assert.ok(target.endsWith('#/play/' + pub.pubId));
  ['SECRET', 'TRUTH', 'isTrue', 'setup'].forEach(l => assert.ok(!html.includes(l), 'leaked ' + l));
});
test('share page: unaired / missing / draft get generic tags only', () => {
  const teaser = buildPublic('d', { ...full, status: 'scheduled', airDate: '2999-01-01', film: 'Future Film' }, '2026-06-01');
  for (const pub of [teaser, null]) {
    const { html, known, target } = renderSharePage('0'.repeat(20), pub, 'https://x');
    assert.ok(!known);
    assert.ok(!html.includes('Future Film'));
    assert.ok(html.includes('content="The Truthsayer">'));
    assert.ok(!target.includes('#/play'));
  }
});
test('share page escapes HTML in film', () => {
  const { html } = renderSharePage('a'.repeat(20), { aired: true, film: '<script>x</script> "q"' }, 'https://x');
  assert.ok(!html.includes('<script>x'));
  assert.ok(html.includes('&lt;script&gt;'));
});

test('share page description text', () => {
  const { html } = renderSharePage('a'.repeat(20), { aired: true, film: 'F' }, 'https://x');
  const want = 'Click to play this Escape Hatch Podcast Truthsayer segment';
  assert.ok(html.includes('<meta property="og:description" content="' + want + '">'));
  assert.ok(html.includes('<meta name="twitter:description" content="' + want + '">'));
  assert.ok(!html.includes('Two lies'));
});
