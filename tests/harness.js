// Shared test harness: static server, browser with Firebase routed to the
// in-memory fake (tests/fakefb), seeded data, and a result collector.
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const seed = require('./seed');

const ROOT = path.join(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg' };

function serve() {
  return new Promise(resolve => {
    const server = http.createServer((req, res) => {
      const rel = decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '') || 'index.html';
      const file = path.join(ROOT, rel);
      if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
      fs.createReadStream(file).pipe(res);
    });
    server.listen(0, () => resolve({ server, url: `http://localhost:${server.address().port}/index.html` }));
  });
}

async function launch() {
  const opts = process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {};
  const browser = await chromium.launch(opts);
  return browser;
}

// A fresh browser context per scenario: clean storage, pinned clock and time zone,
// service workers blocked so they can't bypass the routes below.
async function newContext(browser) {
  const ctx = await browser.newContext({ timezoneId: 'America/Chicago', viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  await ctx.clock.install({ time: new Date(seed.TODAY + 'T12:00:00-05:00') });
  await ctx.clock.resume();
  await ctx.route(/gstatic\.com\/firebasejs\/.*\/firebase-(app|auth|firestore|functions|storage)\.js/, r => {
    const m = r.request().url().match(/firebase-(app|auth|firestore|functions|storage)\.js/)[1];
    r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(path.join(__dirname, 'fakefb', m + '.js'), 'utf8') });
  });
  // No real network: fonts blocked, Storage metadata (welcome/event audio) reports "no file".
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await ctx.route(/firebasestorage\.googleapis\.com/, r => r.fulfill({ status: 404, body: '{}' }));
  await ctx.route(/cloudfunctions\.net/, r => r.abort());
  return ctx;
}

// Open the app as `who` ('admin' | 'visitor' | null) with the seeded library.
async function openApp(browser, url, who, { hash = '', pageErrors = [], dialogs = 'accept' } = {}) {
  const ctx = await newContext(browser);
  const { fs: data, answers } = seed.build();
  await ctx.addInitScript(([d, a, w]) => {
    if (!sessionStorage.getItem('__seeded')) {
      sessionStorage.setItem('__seeded', '1');
      localStorage.setItem('FAKE_FS', JSON.stringify(d));
      localStorage.setItem('FAKE_ANSWERS', JSON.stringify(a));
      if (w) localStorage.setItem('FAKE_USER', w); else localStorage.removeItem('FAKE_USER');
      localStorage.setItem('TS_welcomeSeen', '1');
    }
  }, [data, answers, who]);
  const page = await ctx.newPage();
  page.on('pageerror', e => pageErrors.push(e.message));
  page.on('dialog', d => (dialogs === 'accept' ? d.accept() : d.dismiss()));
  await page.goto(url + hash);
  await page.waitForFunction(() => Array.isArray(window._allSegments) && window._loadedMode, null, { timeout: 10000 });
  await page.waitForTimeout(150);
  return { ctx, page };
}

function collector(suite) {
  const results = [];
  return { ok(name, cond, detail = '') { results.push({ suite, name, pass: !!cond, detail }); }, results };
}

module.exports = { serve, launch, openApp, collector, seed };
