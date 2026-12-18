// Run against the published site or a local HTTP server with Playwright + Chrome.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
(async () => {
  const b = await chromium.launch({ headless: true, channel: 'chrome' });
  try {
    const base = process.argv[2] || 'http://127.0.0.1:8000/';
    const p = await b.newPage({ viewport: { width: 1360, height: 960 } });
    const errors = [],
      requests = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('request', (r) => requests.push(r.url()));
    p.setDefaultTimeout(90000);
    await p.goto(base + 'reranking.html?ui=play');
    await p.waitForSelector('#graded .duo');
    assert.equal(await p.locator('#query option').count(), 300);
    await p.click('#filters button:last-child');
    assert.match(await p.innerText('#topicStats'), /Δ -/);
    await p.click('#gold');
    await p.waitForSelector('dialog[open]');
    await p.keyboard.press('Escape');
    await p.click('#next');
    await p.click('#graded .more');
    const query = await p.inputValue('#query');
    await p.reload();
    await p.waitForSelector('#graded .duo');
    assert.equal(await p.inputValue('#query'), query);
    if(!await p.isVisible('#base'))await p.click('#rankDetailTitle');
    await p.selectOption('#base', '0');
    await p.selectOption('#target', '10');
    await p.fill('#budget', '0');
    assert.match(await p.innerText('#recommend'), /No setting/);
    await p.click('#topicStats a');
    await p.waitForSelector('#depth button');
    assert.ok((await p.inputValue('#phrase')).length > 0);
    await p.fill('#phrase', 'How does sleep affect memory consolidation?');
    await p.click('#submit');
    await p.waitForSelector('#rankings .duo');
    assert.equal(await p.locator('#rankings .duo').count(), 5);
    console.log('Live:', await p.innerText('#timings'));
    await p.locator('#rankings .hit').first().click();
    assert.match(await p.innerText('dialog'), /No relevance judgments/);
    await p.keyboard.press('Escape');
    await p.locator('#depth button').nth(2).click();
    await p.waitForSelector('#rankings .duo');
    assert.match(await p.innerText('#rankings .rankhead'), /Top 30/);
    await p.selectOption('#compareLive', '10');
    assert.match(await p.innerText('#rankings .rankhead'), /Top 10/);
    await p.click('#rankings .more');
    assert.equal(await p.locator('#rankings .duo').count(), 10);
    const dl = p.waitForEvent('download');
    await p.click('#export');
    const exported = JSON.parse(require('fs').readFileSync(await (await dl).path(), 'utf8'));
    assert.equal(exported.scores.length, 30);
    assert.equal(exported.ranking.length, 50);
    for (const width of [320, 390, 768, 980, 1360]) {
      await p.setViewportSize({ width, height: 980 });
      assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    }
    await p.fill('#phrase', 'nonexistentxyz987654321');
    await p.click('#submit');
    await p.getByText(/No matching words/).waitFor();
    await p.fill('#phrase', 'circadian clock');
    await p.locator('#depth button').first().click();
    await p.waitForSelector('#rankings .single');
    assert.equal(
      requests.some(
        (url) => url.includes('nonexistentxyz') || url.includes('memory%20consolidation'),
      ),
      false,
    );
    await p.goto(base + '?q=12&base=0&window=30&budget=150&rows=5');
    await p.waitForSelector('.doc');
    assert.equal(await p.inputValue('#query'), '12');
    assert.deepEqual(errors, []);
    console.log('PASS benchmark, live model, export, empty results, legacy links');
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
