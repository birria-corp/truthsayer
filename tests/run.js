// Runs every suite. Exits 1 on any failed gating check or uncaught page error.
// Known-open checks (tests/known-open.test.js) are reported but never fail the run.
// Usage: node tests/run.js   (set PW_CHROMIUM to use a local Chromium binary)
const { serve, launch, collector } = require('./harness');

const SUITES = [
  { name: 'visitor', gating: true },
  { name: 'admin', gating: true },
  { name: 'known-open', gating: false }
];

(async () => {
  const { server, url } = await serve();
  const browser = await launch();
  const all = [];
  for (const suite of SUITES) {
    const c = collector(suite.name);
    const pageErrors = [];
    try {
      await require(`./${suite.name}.test.js`)({ browser, url, ok: c.ok, pageErrors });
    } catch (e) {
      c.ok('suite crashed', false, e.stack.split('\n').slice(0, 3).join(' | '));
    }
    if (suite.gating) c.ok('no uncaught page errors', pageErrors.length === 0, pageErrors.join(' | '));
    all.push(...c.results.map(r => ({ ...r, gating: suite.gating })));
  }
  let failed = false;
  for (const r of all) {
    if (r.gating) {
      if (!r.pass) failed = true;
      console.log(`${r.pass ? 'PASS' : 'FAIL'}  [${r.suite}] ${r.name}${r.detail ? '  - ' + r.detail : ''}`);
    } else {
      console.log(`${r.pass ? 'FIXED' : 'OPEN '}  [${r.suite}] ${r.name}${r.pass ? '  - now passes: move it to a gating suite' : (r.detail ? '  - got: ' + r.detail : '')}`);
    }
  }
  const g = all.filter(r => r.gating);
  const k = all.filter(r => !r.gating);
  console.log(`\n${g.filter(r => r.pass).length}/${g.length} gating checks passed; ${k.filter(r => !r.pass).length} known-open bug checks still open`);
  await browser.close();
  server.close();
  process.exit(failed ? 1 : 0);
})();
