const { chromium } = require('playwright');
const assert = require('node:assert/strict');
(async () => {
  const b = await chromium.launch({ headless: true, channel: 'chrome' });
  const base = process.argv[2] || 'http://127.0.0.1:8000/retrieval/';
  const p = await b.newPage({ viewport: { width: 1360, height: 1030 } });
  const errors = [],
    requests = [];
  p.setDefaultTimeout(90000);
  p.on('pageerror', (e) => {
    errors.push(e.message);
    console.error(e.message);
  });
  p.on('console', (m) => {
    if (m.type() === 'error') console.error(m.text());
  });
  p.on('request', (r) => requests.push(r.url()));
  p.on('response', (r) => {
    if (!r.ok()) console.log(r.status(), r.url());
  });
  async function fits() {
    for (const width of [320, 390, 800, 1360]) {
      await p.setViewportSize({ width, height: 1030 });
      const w = await p.evaluate(() => document.documentElement.scrollWidth);
      assert.ok(w <= width + 1, 'Viewport ' + width + ' overflows to ' + w);
    }
  }
  try {
    await p.goto(base+'?ui=play');
    await p.waitForSelector('#grid .paper');
    await p.evaluate(() => document.fonts.ready);
    assert.equal(await p.locator('#matrix .cell').count(), 144);
    assert.equal(await p.locator('#query option').count(), 36);
    assert.equal(await p.inputValue('#query'), '800');
    assert.equal(await p.locator('#grid .col').count(), 4);
    console.log(await p.innerText('#table'));
    await p.click('#fullMetrics summary');
    const [traceFile] = await Promise.all([
      p.waitForEvent('download'),
      p.click('a[href="run.json"]'),
    ]);
    const trace = JSON.parse(require('node:fs').readFileSync(await traceFile.path(), 'utf8'));
    assert.equal(Object.keys(trace.results).length, 300);
    const checkTimes = async (q) => {
      const cards = await p.locator('#grid .rank').allInnerTexts();
      ['bm25', 'dense', 'hybrid', 'rerank'].forEach((method, i) => {
        assert.ok(
          cards[i].includes('End to end · ' + trace.results[q].ms[method].toFixed(2) + ' ms'),
        );
      });
    };
    await checkTimes('800');
    if (process.env.UPDATE_PREVIEW === '1' && base.startsWith('http://127.0.0.1'))
      await p.screenshot({ path: 'docs/assets/recovery.png' });
    await fits();
    await p.click('#labels');
    await p.click('.labeldoc');
    assert.match(await p.innerText('#body'), /#20/);
    await p.keyboard.press('Escape');
    await p.click('[data-q="716"]');
    await checkTimes('716');
    assert.match(await p.innerText('#grid'), /#38/);
    await p.click('#filters button:nth-child(4)');
    assert.equal(await p.locator('#query option').count(), 1);
    console.log('Hybrid lost', await p.inputValue('#query'));
    await p.click('#filters button:last-child');
    assert.equal(await p.locator('#query option').count(), 300);
    await p.selectOption('#query', '1191');
    await p.click('#more');
    assert.equal(await p.locator('.paper').count(), 40);
    await p.reload();
    await p.waitForSelector('#grid .paper');
    assert.equal(await p.inputValue('#query'), '1191');
    console.log('Benchmark passed');
    await p.goto(base + '?mode=live#id=800');
    await p.waitForSelector('#samples option[value="800"]', {
      state: 'attached',
    });
    assert.equal(await p.inputValue('#samples'), '800');
    await fits();
    await p.click('#go');
    await p.waitForSelector('#rerankNow');
    await p.click('#rerankNow');
    await p.waitForSelector('#rerankNow', { state: 'hidden' });
    await p.waitForSelector('#export');
    await p.click('#labels');
    assert.doesNotMatch(await p.innerText('#grid'), /End to end/);
    console.log('Live ranks', await p.innerText('#body'));
    await p.keyboard.press('Escape');
    await fits();
    await p.fill('#phrase', 'Sleep and learning retention in university students');
    await p.click('#go');
    await p.waitForSelector('#rerankNow');
    await p.click('#rerankNow');
    await p.waitForSelector('#rerankNow', { state: 'hidden' });
    await p.waitForSelector('#export');
    assert.match(await p.innerText('#topicStats'), /No judgments/);
    assert.equal(await p.locator('#grid .col').count(), 4);
    const [file] = await Promise.all([p.waitForEvent('download'), p.click('#export')]);
    const result = JSON.parse(require('node:fs').readFileSync(await file.path(), 'utf8'));
    assert.equal(result.labels, null);
    assert.equal(result.rankings.dense.length, 50);
    assert.deepEqual(
      result.rankings.hybrid.map((x) => x.id).sort(),
      result.rankings.rerank.map((x) => x.id).sort(),
    );
    assert.ok(requests.every((url) => !url.includes('retention')));
    assert.deepEqual(errors, []);
    console.log('Live search passed', result.stageTimesMs);
  } catch (e) {
    console.error((await p.locator('body').innerText()).slice(0, 1200));
    throw e;
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
