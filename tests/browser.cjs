const { chromium } = require('playwright'),
  assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const { resolve } = require('node:path');
(async () => {
  const b = await chromium.launch({ headless: true, channel: 'chrome' });
  try {
    let url =
      process.argv[2] || pathToFileURL(resolve('dist/Architecture-Playground-001.html')).href;
    const p = await b.newPage({ viewport: { width: 1360, height: 930 } });
    p.setDefaultTimeout(6000);
    let errors = [];
    p.on('pageerror', (e) => {
      console.log(e);
      errors.push(e.message);
    });
    await p.goto(url.startsWith('http') ? new URL('pilot.html?ui=play',url).href : url);
    await p.waitForSelector('.doc');
    await p.evaluate(() => document.fonts.ready);
    for (let [width, height] of [
      [1360, 930],
      [390, 1110],
      [320, 900],
      [1024, 850],
      [768, 1000],
    ]) {
      await p.setViewportSize({ width, height });
      await p.waitForTimeout(420);
      console.log(
        width,
        await p.evaluate(() => [
          document.documentElement.scrollWidth,
          document.querySelector('.explorer').clientHeight,
          document.querySelector('.config').clientHeight,
          document.querySelector('#flow').offsetHeight,
        ]),
      );
      assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    }
    await p.setViewportSize({ width: 1200, height: 860 });
    await p.locator('#windows [data-w="50"]').click();
    assert.equal(await p.innerText('#quality'), '0.666');
    await p.fill('#budget', '0');
    assert.match(await p.innerText('#advice'), /No measured/);
    await p.fill('#budget', '150');
    await p.click('#advice button');
    assert.equal(await p.innerText('#quality'), '0.632');
    await p.selectOption('#query', '20');
    await p.click('#expand');
    assert.equal(await p.locator('.doc').count(), 20);
    await p.reload();
    await p.waitForSelector('.doc');
    assert.equal(await p.locator('.doc').count(), 20);
    assert.equal(await p.inputValue('#query'), '20');
    await p.click('#next');
    assert.equal(await p.inputValue('#query'), '06');
    await p.click('#prev');
    await p.click('#method');
    await p.keyboard.press('Escape');
    await p.locator('.doc').first().click();
    await p.waitForSelector('dialog[open]');
    await p.keyboard.press('Escape');
    await p.click('#filters [data-filter="3"]');
    console.log('regressions', await p.locator('.row').count());
    await p.locator('.row').first().click();
    await p.click('#plot [data-w="10"] circle');
    assert.equal(await p.innerText('#quality'), '0.539');
    await p.selectOption('#base', '30');
    await p.locator('#windows [data-w="50"]').click();
    await p.selectOption('#query', '16');
    assert.equal(await p.innerText('#score0'), '0.439');
    assert.equal(await p.innerText('#scoreW'), '0.278');
    assert.equal(await p.innerText('#filters button:last-child'), 'Worse 1');
    await p.reload();
    await p.waitForSelector('.doc');
    assert.equal(await p.inputValue('#base'), '30');
    assert.equal(await p.innerText('#score0'), '0.439');
    await p.selectOption('#query', '20');
    assert.equal(await p.innerText('#scoreW'), '0.351');
    await p.click('#reset');
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.mouse.move(0, 0);
    await p.waitForTimeout(950);
    assert.deepEqual(errors, []);
    console.log('PASS', p.url());
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
