const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const base = new URL(process.argv[2] || 'http://127.0.0.1:18746/');
(async () => {
  const browser = await chromium.launch({ headless: true, channel: 'chrome' });
  try {
    const page = await browser.newPage();
    page.setDefaultTimeout(12000);
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('response', (r) => {
      if (r.status() >= 400) errors.push(r.url());
    });
    const widthOK = async () =>
      assert(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        'page overflow ' + page.url(),
      );
    const button = async (k, v) => page.locator('#' + k + ' [data-value="' + v + '"]').click();
    for (const width of [1360, 320, 390]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(new URL('hybrid/?lang=ko&q=507', base).href);
      await page.waitForSelector('#lab');
      await page.evaluate(() => document.fonts.ready);
      await widthOK();
      if (process.env.CAPTURE)
        await page.screenshot({ path: process.env.CAPTURE + width + '.png' });
      assert.equal(await page.locator('#results tbody tr').count(), 9);
      assert.equal(await page.locator('#query option').count(), 300);
      assert.match(await page.innerText('#finding'), /67/);
      assert.match(await page.innerText('#order tr:has(em)'), /30774694/);
      assert.deepEqual((await page.locator('#order tr:has(em) td').allTextContents()).slice(-2), [
        '1',
        '2',
      ]);
      await button('tie', 'id');
      assert.equal(await page.locator('#order .moved').count(), 0);
      assert.deepEqual((await page.locator('#order tr:has(em) td').allTextContents()).slice(-2), [
        '2',
        '2',
      ]);
      await button('tie', 'observed');
      await page.click('#bench');
      await button('scope', 'basic');
      assert.equal(await page.locator('#results tbody tr').count(), 6);
      await button('scope', 'trial');
      await button('workers', '4');
      await button('repeat', '2');
      await button('method', 'linear');
      assert.match(await page.innerText('#cards'), /2.31/);
      await button('filter', 'changed');
      assert.equal(await page.locator('#query option').count(), 11);
      await page.selectOption('#query', { index: 3 });
      const q = await page.inputValue('#query');
      await page.click('[data-lang="en"]');
      await page.waitForURL(/lang=en/);
      await page.waitForSelector('#lab');
      assert.equal(await page.inputValue('#query'), q);
      assert.equal(await page.locator('#results .trial').count(), 9);
      assert.match(await page.innerText('#lead'), /Basic accepted/);
      assert.match(await page.innerText('#cards'), /2.31/);
      await button('inspect', 'rrf');
      await button('filter', 'sets');
      assert.equal(await page.locator('#query option').count(), 26);
      await page.click('#statsTitle');
      await widthOK();
      console.log(width, 'OK', page.url());
    }
    const csv = await page.request.get(new URL('hybrid/metrics.csv', base).href);
    assert.equal((await csv.text()).trim().split('\n').length, 61);
    for (const path of ['', 'retrieval/', 'native/']) {
      await page.goto(new URL(path + '?lang=ko', base).href);
      await page.click('#mapToggle');
      const group = page.locator('#guideModal details').nth(1);
      if (!(await group.evaluate((el) => el.open))) await group.locator('summary').click();
      await group.locator('a[href*="hybrid/"][href*="lang=ko"]').waitFor({ state: 'visible' });
      await widthOK();
    }
    assert.deepEqual(errors, []);
    console.log('Hybrid checks passed');
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
