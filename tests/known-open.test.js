// Known-open bugs from PUNCHLIST.md. Each check describes the FIXED behavior, so it
// reports OPEN today. These never fail the run. When one reports FIXED, move it
// into visitor.test.js or admin.test.js so it starts blocking releases.
const { openApp, seed } = require('./harness');

module.exports = async ({ browser, url, ok }) => {
  const { pub } = seed.build();
  let { ctx, page } = await openApp(browser, url, null);
  let r;

  // #14: clicking the Game tab mid-round should not throw the player back to the landing.
  r = await page.evaluate(id => { playSegment(window._allSegments.find(x => x.id === id)); showView('game');
    return document.getElementById('game-playing').style.display; }, pub.pub1);
  ok('#14 Game tab click mid-round keeps the round', r === 'flex', r);

  // #15: when a segment has no reveal text, the reveal should fall back to trueStory.
  r = await page.evaluate(async id => { playSegment(window._allSegments.find(x => x.id === id));
    selectGameEntry(document.querySelector('#gc-entries .game-card-pill[data-index="0"]'), 0);
    await submitGameGuess(); return document.getElementById('gc-reveal').innerText; }, pub.pub2);
  ok('#15 Reveal falls back to trueStory when revealText is empty', /Best Actor/.test(r), r);

  // #20: the library count should not include unaired Coming Soon segments.
  r = await page.evaluate(() => document.getElementById('stat-total').textContent);
  ok('#20 Library count excludes Coming Soon segments', r === '2', r);
  await ctx.close();

  ({ ctx, page } = await openApp(browser, url, 'admin'));
  // #19: bulk import should reject an unknown status before writing anything.
  r = await page.evaluate(() => { try { setBulkReady(parseBulkJSON(JSON.stringify([{ film: 'X', status: 'bogus' }])), 'paste'); } catch (e) { return 'rejected'; }
    return bulkSegments ? 'accepted' : 'rejected'; });
  ok('#19 Bulk import rejects an unknown status', r === 'rejected', r);

  // #19: a file named .JSON (upper case) should load.
  r = await page.evaluate(() => new Promise(res => { const f = new File(['[{"film":"Y","status":"draft"}]'], 'BATCH.JSON', { type: 'application/json' });
    bulkSegments = null; loadBulkFile(f); setTimeout(() => res(bulkSegments ? 'loaded' : 'refused'), 300); }));
  ok('#19 Bulk import accepts a .JSON file name in upper case', r === 'loaded', r);

  // #20: after its air date, a scheduled segment's badge should read published.
  r = await page.evaluate(() => { const s = window._allSegments.find(x => x.id === 'pub1');
    const copy = { ...s, id: 'tmp-sched', status: 'scheduled', airDate: '2026-01-01' }; window._allSegments.push(copy);
    openModal('tmp-sched'); const t = document.querySelector('#modal-meta .card-status')?.textContent;
    closeModalDirect(); window._allSegments.pop(); return t; });
  ok('#20 Modal badge shows "published" after a scheduled segment airs', r === 'published', r);
  await ctx.close();
};
