// The desktop rail and the small-screen dialog must lead back to the same catalog.
const assert = require('node:assert/strict');
const { chromium } = require('playwright-core');
const base = process.argv[2] || 'http://127.0.0.1:4838/';
async function check(browser, lang, width) {
  const page = await browser.newPage({ viewport: { width, height: 844 }, hasTouch: width < 800 });
  const notes = 'https://munsik.github.io/engineering-notes/' + (lang === 'ko' ? '' : 'en/');
  page.setDefaultTimeout(8000);
  try {
    await page.goto(base + '?lang=' + lang);
    await page.click('#tryRank');
    await page.waitForSelector('#continue:visible');
    for (const step of ['result', 'comparison']) {
      if (step === 'comparison') await page.click('#continue');
      await page.waitForSelector('[data-notes-labs]', {state: 'attached'});
      const small = await page.isVisible('#mapToggle');
      if (small) await page.click('#mapToggle');
      const nav = page.locator(small ? '#guideModal .guideMenu' : '#mapRail');
      const link = nav.locator('[data-notes-labs]');
      await link.scrollIntoViewIfNeeded();
      assert.equal(await nav.locator('[data-notes-home]').getAttribute('href'), notes);
      assert.equal(await link.getAttribute('href'), notes + 'experiments/');
      assert.match(await link.innerText(), lang === 'ko' ? /실험 목록/ : /All labs/);
      assert(await link.isVisible());
      assert(await link.evaluate(a => a.scrollWidth <= a.clientWidth + 1));
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      if (small) await page.keyboard.press('Escape');
      console.log('PASS', lang, width, step, small ? 'menu' : 'rail', notes + 'experiments/');
    }
  } finally { await page.close(); }
}
(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    for (const width of [320, 390, 1280]) {
      for (const lang of ['ko','en']) await check(browser, lang, width);
    }
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
