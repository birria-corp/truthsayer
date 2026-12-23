// Admin suite: the signed-in admin's library, builder and editing.
const { openApp } = require('./harness');

module.exports = async ({ browser, url, ok, pageErrors }) => {
  let { ctx, page } = await openApp(browser, url, 'admin', { pageErrors });
  const E = (f, a) => page.evaluate(f, a);

  let r = await E(() => ({ mode: window._loadedMode, n: window._allSegments.length,
    draft: window._allSegments.some(s => s.status === 'draft'),
    tabs: ['tab-new', 'tab-archive', 'tab-event'].map(id => document.getElementById(id).classList.contains('visible')) }));
  ok('Admin: loads private segments including drafts', r.mode === 'admin' && r.n === 4 && r.draft, JSON.stringify(r));
  ok('Admin: New, Archive and Event tabs visible', r.tabs.every(Boolean), JSON.stringify(r.tabs));

  r = await E(() => [
    validateEntries('standard', [{ text: 'a', isTrue: true }, { text: '', isTrue: false }]),
    validateEntries('standard', [{ text: 'a', isTrue: true }, { text: 'b', isTrue: true }]),
    validateEntries('standard', [{ text: 'a', isTrue: true }, { text: 'b', isTrue: false }]),
    validateEntries('list', [{ text: 'a', isTrue: false }, { text: 'b', isTrue: false }]),
    validateEntries('non-standard', [{ text: 'a', isTrue: false }])
  ]);
  ok('Builder: blank options rejected', /blank/.test(r[0]), r[0]);
  ok('Builder: standard needs exactly one correct option', /exactly one/.test(r[1]) && r[2] === '', JSON.stringify(r));
  ok('Builder: list needs a correct option; non-standard needs none', /correct/.test(r[3]) && r[4] === '', JSON.stringify(r));

  // Publish a new segment through the form
  r = await E(async () => {
    showView('new-segment');
    document.getElementById('f-film').value = 'Test Film (2001)';
    document.getElementById('f-ep-num').value = '500';
    document.getElementById('f-ts-num').value = '';
    document.getElementById('f-variant').value = 'standard';
    document.getElementById('f-air-date').value = '2026-06-01';
    entries = [{ text: 'True thing', isTrue: true }, { text: 'Fake thing', isTrue: false }];
    await saveSegment('published');
    const fs = JSON.parse(localStorage.getItem('FAKE_FS'));
    const hit = Object.entries(fs).find(([k, v]) => k.startsWith('segments/') && v.film === 'Test Film (2001)');
    return hit ? { segmentId: hit[1].segmentId, status: hit[1].status, playable: hit[1].playable, inList: window._allSegments.some(s => s.film === 'Test Film (2001)') } : null;
  });
  ok('Builder: publish saves the segment with its ID and status', r && r.segmentId === 'ep-500-test-film-2001' && r.status === 'published' && r.playable && r.inList, JSON.stringify(r));

  // Scheduling needs a future date
  r = await E(async () => { showView('new-segment'); document.getElementById('f-film').value = 'Sched Film';
    document.getElementById('f-ep-num').value = '501'; document.getElementById('f-air-date').value = '2026-01-01';
    entries = [{ text: 'a', isTrue: true }, { text: 'b', isTrue: false }];
    const before = window.__fsWrites.length; await saveSegment('scheduled'); return window.__fsWrites.length - before; });
  ok('Builder: scheduling with a past date is refused', r === 0, String(r));
  await ctx.close();

  // Duplicate ID: dismissing the warning saves nothing
  ({ ctx, page } = await openApp(browser, url, 'admin', { pageErrors, dialogs: 'dismiss' }));
  r = await page.evaluate(async () => { showView('new-segment'); document.getElementById('f-film').value = 'The Shining';
    document.getElementById('f-ep-num').value = '300'; document.getElementById('f-ts-num').value = '';
    document.getElementById('f-air-date').value = '';
    entries = [{ text: 'a', isTrue: true }, { text: 'b', isTrue: false }];
    const before = window.__fsWrites.length; await saveSegment('draft'); return window.__fsWrites.length - before; });
  ok('Builder: duplicate segment ID warns, and Cancel saves nothing', r === 0, String(r));
  await ctx.close();

  // Edit keeps fields the editor does not show (closer)
  ({ ctx, page } = await openApp(browser, url, 'admin', { pageErrors }));
  r = await page.evaluate(async () => {
    openModal('pub1'); enterEditMode(window._editingSegment);
    document.getElementById('edit-topic').value = 'Edited topic';
    await saveEdit();
    await new Promise(res => setTimeout(res, 300));
    const d = JSON.parse(localStorage.getItem('FAKE_FS'))['segments/pub1'];
    return { closer: d.closer, topic: d.topic, film: d.film, entries: (d.entries || []).length, segmentId: d.segmentId };
  });
  ok('Edit: saving keeps the closer and entries', r.closer === 'CLOSER-KEEP' && r.entries === 3 && r.film === 'The Shining (1980)', JSON.stringify(r));
  ok('Edit: changed field is saved and the segment ID is kept', r.topic === 'Edited topic' && r.segmentId === 'ep-300-the-shining', JSON.stringify(r));
  await ctx.close();
};
