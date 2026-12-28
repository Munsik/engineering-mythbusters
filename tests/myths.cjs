// Myth board in a real browser: call each claim, move every control and check links.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
// Delay the facts until the browser has already tried the native fragment jump.
// Reuse the tab to exercise the returning reader's layout as well.
async function checkArrival(p, base, lang) {
  const settle = () => p.evaluate(async () => {
    await document.fonts.ready;
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  });
  for (const [id, interrupt] of [['synonym-live', false], ['udp-buffer', false], ['synonym-live', true]]) {
    let release;
    const gate = new Promise(resolve => { release = resolve; });
    await p.route('**/notes-facts.json', async route => {
      await gate;
      await route.continue();
    }, { times: 1 });
    try {
      await p.goto(`${base}myths/?lang=${lang}&myth=${id}#mythCard`);
      await settle();
      if (interrupt) {
        await p.keyboard.press('Home');
        await p.waitForFunction(() => scrollY === 0);
      }
    } finally {
      release();
    }
    await p.waitForSelector(`[data-myth="${id}"][aria-current="true"]`);
    await p.waitForSelector('#mythCard h2');
    await settle();
    if (interrupt) {
      assert.equal(await p.evaluate(() => scrollY), 0, 'reader moved before the facts arrived');
    } else {
      const title = await p.locator('#mythCard h2').boundingBox();
      const header = await p.locator('header').boundingBox();
      assert(title.y >= header.y + header.height && title.y + title.height <= p.viewportSize().height, id + ' heading');
    }
  }
}

(async () => {
  const b = await chromium.launch({ headless: true, channel: 'chrome' });
  try {
    const base = process.argv[2] || 'http://127.0.0.1:8000/';
    for (const [lang, width] of [
      ['ko', 1360],
      ['en', 1360],
      ['ko', 390],
      ['en', 390],
    ]) {
      const p = await b.newPage({ viewport: { width, height: width < 800 ? 844 : 920 }, isMobile: width < 800, hasTouch: width < 800 });
      const errors = [];
      p.on('pageerror', (e) => errors.push(e.message));
      await checkArrival(p, base, lang);
      await p.goto(base + '?lang=' + lang);
      await p.waitForSelector('#mythTeaser:not([hidden]) li a');
      assert.equal(await p.locator('#mythTeaser li').count(), 4);
      await p.click('#mythTeaser li:first-child a');
      await p.waitForSelector('.mythGuess button');
      assert.match(p.url(), /myth=rerank-depth/);
      await p.waitForSelector('.mythEnv.closed', { timeout: 5000 });
      assert.equal(await p.locator('#mythList li').count(), 29);
      const ids = await p.$$eval('#mythList button', (bs) => bs.map((x) => x.dataset.myth));
      for (const id of ids) {
        await p.click(`#mythList [data-myth="${id}"]`);
        await p.click('.mythGuess button >> nth=1');
        await p.waitForSelector('.verdict');
        assert.ok(await p.locator('#mythCard .action').count(), 'practical line ' + id);
        assert.ok(await p.locator('#mythShare').count(), 'share link ' + id);
        for (const button of await p.$$('#mythCard [data-key]')) {
          await button.click();
          assert.doesNotMatch(await p.innerText('#mythChart'), /undefined|NaN/);
        }
        assert.doesNotMatch(await p.innerText('#mythCard'), /undefined|NaN/);
        // Bars and dots slide for about half a second; measure the settled layout.
        await p.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished.catch(() => {}))));
        const wide = await p.evaluate(() =>
          document.documentElement.scrollWidth <= innerWidth
            ? []
            : [...document.querySelectorAll('#mythCard *')]
                .filter((e) => e.getBoundingClientRect().right > innerWidth + 1)
                .slice(-3)
                .map((e) => e.tagName + '.' + e.className + ' ' + (e.textContent || '').slice(0, 60)),
        );
        assert.deepEqual(wide, [], 'overflow ' + id + ' ' + lang);
      }
      assert.match(await p.innerText('#mythScore'), /29/);
      await p.click('#mythJump');
      await p.waitForSelector('#mythSummary:not([hidden]) h2');
      assert.doesNotMatch(await p.innerText('#mythSummary'), /undefined|NaN/);
      assert(await p.locator('#mythSummary [data-open]').count() > 0);
      await p.reload();
      await p.waitForSelector('.verdict');
      await p.click('[data-topic="rag"]');
      assert.equal(await p.locator('#mythList li').count(), 5);
      const lab = await p.getAttribute('.mythActions .guideAction', 'href');
      assert.match(lab, new RegExp('native/\\?lab=00[379].*lang=' + lang));
      await p.click('#mythReset');
      await p.waitForSelector('.mythGuess');
      assert.deepEqual(errors, []);
      // My environment: pick a profile, then the board reorders and labels claims.
      await p.evaluate(() => localStorage.clear());
      await p.goto(base + 'myths/?lang=' + lang);
      await p.waitForSelector('.mythEnv.open');
      await p.reload();
      await p.waitForSelector('.mythEnv.open');
      await p.click('#envSkip');
      await p.goto(base + 'myths/?lang=' + lang);
      await p.waitForSelector('.mythEnv.closed');
      await p.click('#envEdit');
      await p.click('[data-prof="work"][data-v="ingest"]');
      await p.click('[data-prof="license"][data-v="basic"]');
      assert.equal(await p.locator('dialog[open]').count(), 0, 'profile buttons must not open other dialogs');
      await p.fill('#envBudget', '300');
      await p.fill('#envEps', '2000');
      await p.click('#envApply');
      await p.waitForSelector('.mythEnv.closed');
      const firstId = await p.getAttribute('#mythList li:first-child button', 'data-myth');
      assert.ok(['ack-complete', 'udp-buffer', 'failure-store'].includes(firstId), 'ingest first, got ' + firstId);
      await p.click('[data-myth="deadline"]');
      await p.click('.mythGuess button >> nth=0');
      assert.equal(await p.getAttribute('[data-key="ms"][data-value="50"]', 'aria-pressed'), 'true', 'budget snaps to 50 ms');
      assert.equal(await p.inputValue('[data-mine="ms"]'), '300', 'budget prefilled');
      assert.match(await p.innerText('.fitBox'), /300/, 'fit box explains the budget');
      await p.fill('[data-mine="ms"]', '3');
      await p.click('[data-mine-go="ms"]');
      assert.equal(await p.getAttribute('[data-key="ms"][data-value="50"]', 'aria-pressed'), 'true', 'out of range keeps the view');
      // Open a check with long requests and make sure the page still fits the screen.
      await p.click('[data-myth="linear-vs-rrf"]');
      await p.click('.mythGuess button >> nth=0');
      await p.click('#mythCheck summary');
      await p.fill('[data-in="rel"]', 'q1: a, b');
      await p.fill('[data-in="c0"]', 'q1: a, x');
      await p.fill('[data-in="c1"]', 'q1: x, b');
      await p.click('#checkRun');
      await p.waitForSelector('#checkOut table');
      await p.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished.catch(() => {}))));
      assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'check overflows');
      await p.click('#mythMineOpen');
      await p.waitForSelector('#mythMine:not([hidden]) li');
      assert.doesNotMatch(await p.innerText('#mythMine'), /undefined|NaN/);
      assert.deepEqual(errors, []);
      await p.goto(base + 'native/?lab=005&lang=' + lang);
      await p.waitForSelector('[data-myth-link="int8-disk"]');
      await p.close();
    }
    console.log('Myth board checks passed');
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
