// Visitor suite: what a signed-out listener sees and can do.
const { openApp, seed } = require('./harness');

module.exports = async ({ browser, url, ok, pageErrors }) => {
  const { pub } = seed.build();
  let { ctx, page } = await openApp(browser, url, null, { pageErrors });
  const E = (f, a) => page.evaluate(f, a);

  // Library
  let r = await E(() => ({ mode: window._loadedMode, films: window._allSegments.map(s => s.film),
    cards: document.querySelectorAll('#recent-list .segment-card').length,
    soon: document.querySelectorAll('#recent-list .card-coming-soon').length }));
  ok('Library: loads the public mirror, not private segments', r.mode === 'public', JSON.stringify(r));
  ok('Library: drafts hidden from visitors', !r.films.includes('Draft Film'), JSON.stringify(r.films));
  ok('Library: published cards plus one Coming Soon card', r.cards === 3 && r.soon === 1, JSON.stringify(r));

  r = await E(() => JSON.stringify(window._allSegments));
  ok('Privacy: visitor data has no answers, reveal, full text or unaired content',
    !/isTrue|FULL-SECRET|CLOSER-KEEP|UNAIRED-SECRET|UNAIRED-REVEAL|He played rhythm guitar|DRAFT-REVEAL/.test(r));

  r = await E(() => { const i = document.getElementById('archive-search'); i.value = 'shining'; filterArchive();
    return [...document.querySelectorAll('#recent-list .card-film-title')].map(x => x.textContent); });
  ok('Search: filters the library by film', r.length === 1 && /Shining/.test(r[0]), JSON.stringify(r));

  r = await E(() => { document.getElementById('archive-search').value = ''; const f = document.getElementById('archive-filter'); f.value = 'published'; filterArchive();
    const n = document.querySelectorAll('#recent-list .card-coming-soon').length; f.value = 'all'; filterArchive(); return n; });
  ok('Status filter: Coming Soon cards obey the filter', r === 0, String(r));

  // Game
  r = await E(() => { showView('game'); startGame(); return { playing: document.getElementById('game-playing').style.display,
    pills: document.querySelectorAll('#gc-entries .game-card-pill').length, film: _gameCurrentSegment.film }; });
  ok('Game: random segment starts with answer options', r.playing === 'flex' && r.pills >= 2 && !/Future|Draft/.test(r.film), JSON.stringify(r));

  // Play The Shining by link-equivalent and guess right
  r = await E(async id => { const s = window._allSegments.find(x => x.id === id); playSegment(s);
    selectGameEntry(document.querySelector('#gc-entries .game-card-pill[data-index="0"]'), 0);
    await submitGameGuess();
    return { correct: document.querySelectorAll('#gc-entries .correct').length, wrong: document.querySelectorAll('#gc-entries .wrong').length,
      reveal: document.getElementById('gc-reveal').innerText }; }, pub.pub1);
  ok('Game: right answer is marked correct and the reveal shows', r.correct === 1 && r.wrong === 0 && /rhythm guitar/.test(r.reveal), JSON.stringify(r));

  r = await E(async id => { const s = window._allSegments.find(x => x.id === id); playSegment(s);
    selectGameEntry(document.querySelector('#gc-entries .game-card-pill[data-index="1"]'), 1);
    await submitGameGuess();
    return { correct: document.querySelectorAll('#gc-entries .correct').length, wrong: document.querySelectorAll('#gc-entries .wrong').length }; }, pub.pub1);
  ok('Game: wrong answer is marked wrong and the right one shown', r.correct === 1 && r.wrong === 1, JSON.stringify(r));

  r = await E(async () => { startGame(); window._gameSelected = null; await submitGameGuess(); return window._gameSubmitted; });
  ok('Game: submitting with no pick does nothing', r === false);

  r = await E(() => ({ tab: document.getElementById('tab-event').classList.contains('visible'), admin: document.getElementById('tab-new').classList.contains('visible') }));
  ok('Tabs: plain visitor sees no Event or admin tabs', !r.tab && !r.admin, JSON.stringify(r));

  r = await E(async () => { const res = await fetch('version.json?t=1'); const v = (await res.json()).version; return { v, app: APP_VERSION }; });
  ok('Version: version.json matches APP_VERSION', r.v === r.app, JSON.stringify(r));
  await ctx.close();

  // Share link opens that segment straight into the game
  ({ ctx, page } = await openApp(browser, url, null, { hash: '#/play/' + pub.pub2, pageErrors }));
  await page.waitForTimeout(300);
  r = await page.evaluate(() => ({ view: document.getElementById('view-game').classList.contains('active'),
    playing: document.getElementById('game-playing').style.display, film: _gameCurrentSegment && _gameCurrentSegment.film }));
  ok('Share link: #/play/<id> opens that segment in the game', r.view && r.playing === 'flex' && /Hail Mary/.test(r.film), JSON.stringify(r));
  await ctx.close();

  // Share link to an unaired segment is refused
  ({ ctx, page } = await openApp(browser, url, null, { hash: '#/play/' + pub.sched, pageErrors }));
  await page.waitForTimeout(300);
  r = await page.evaluate(() => ({ playing: document.getElementById('game-playing').style.display, toast: document.getElementById('toast').textContent }));
  ok('Share link: unaired segment is not playable', r.playing !== 'flex' && /available/.test(r.toast), JSON.stringify(r));
  await ctx.close();

  // Event page by QR link
  ({ ctx, page } = await openApp(browser, url, null, { hash: '#/event', pageErrors }));
  r = await page.evaluate(() => ({ tab: document.getElementById('tab-event').classList.contains('visible'), view: document.getElementById('view-event').classList.contains('active') }));
  ok('Event: #/event link shows the Event tab and page', r.tab && r.view, JSON.stringify(r));
  await ctx.close();
};
