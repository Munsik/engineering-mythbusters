// Myth board in a real browser: call each claim, move every control and check links.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
(async () => {
  const b = await chromium.launch({ headless: true, channel: 'chrome' });
  try {
    const base = process.argv[2] || 'http://127.0.0.1:8000/';
    for (const [lang, width] of [
      ['ko', 1360],
      ['en', 390],
    ]) {
      const p = await b.newPage({ viewport: { width, height: 920 } });
      const errors = [];
      p.on('pageerror', (e) => errors.push(e.message));
      await p.goto(base + '?lang=' + lang);
      await p.waitForSelector('#mythTeaser:not([hidden]) li a');
      assert.equal(await p.locator('#mythTeaser li').count(), 4);
      await p.click('#mythTeaser li:first-child a');
      await p.waitForSelector('.mythGuess button');
      assert.match(p.url(), /myth=rerank-depth/);
      assert.equal(await p.locator('#mythList li').count(), 24);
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
      assert.match(await p.innerText('#mythScore'), /24/);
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
