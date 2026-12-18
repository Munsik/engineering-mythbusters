const { chromium } = require('playwright');
const assert = require('node:assert/strict');
(async () => {
  const base = process.argv[2] || 'http://127.0.0.1:8000/';
  const b = await chromium.launch({ channel: 'chrome', headless: true });
  try {
    const p = await b.newPage();
    p.setDefaultTimeout(16000);
    const errors = [],
      requests = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('request', (r) => requests.push(r.url()));
    async function fit() {
      for (const width of [320, 390, 800, 1360]) {
        await p.setViewportSize({ width, height: 980 });
        const sw = await p.evaluate(() => document.documentElement.scrollWidth);
        assert.ok(sw <= width, 'Overflow ' + sw + ' at ' + width + ' ' + p.url());
      }
    }
    for (const lang of ['ko', 'en']) {
      for (const lab of ['es', '003', '005', '006', '007', '008', '009', '010']) {
        await p.goto(base + 'native/?lab=' + lab + '&lang=' + lang);
        await p.waitForSelector('#trace .ranking');
        assert.equal(new URL(p.url()).searchParams.get('lab'), lab);
        const total = await p.locator('#case option').count();
        assert.equal(
          total,
          ['003', '007'].includes(lab) ? 30 : ['008', '009'].includes(lab) ? 36 : 300,
        );
        await p.selectOption('#case', { index: total - 1 });
        if (await p.isVisible('[data-n="1"]')) await p.click('[data-n="1"]');
        assert.equal(new URL(p.url()).searchParams.get('id'), await p.inputValue('#case'));
        await fit();
        console.log(lab, lang, await p.innerText('h1'));
        if (process.env.QA_DIR && lang === 'ko' && ['es', '009'].includes(lab))
          await p.screenshot({ path: process.env.QA_DIR + '/' + lab + '.png' });
      }
      await p.goto(base + 'retrieval/?lang=' + lang + '&rrf=5&top=5#fusion');
      await p.click('[data-layout-choice="play"]');
      await p.click('#fusion .breakdown summary');
      await p.waitForSelector('#fusion .tuned');
      assert.match(await p.innerText('#fusion .tuned'), /239/);
      await p.selectOption('#constant', '1');
      await p.selectOption('#fusionDepth', '10');
      assert.match(await p.innerText('#fusion .tuned'), /258/);
      await p.reload();
      await p.click('#fusion .breakdown summary');
      await p.waitForSelector('#fusion .tuned');
      assert.equal(await p.inputValue('#constant'), '1');
      const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#fusionCsv')]);
      assert.equal(
        require('node:fs')
          .readFileSync(await dl.path(), 'utf8')
          .trim()
          .split('\n').length,
        301,
      );
      await fit();
      await p.click('#resetFusion');
      assert.match(await p.innerText('#fusion .tuned'), /253/);
    }
    await p.goto(base + 'retrieval/?lang=ko&mode=live#id=800');
    await p.waitForSelector('#go:enabled');
    await p.click('#go');
    await p.waitForSelector('#rerankNow', { timeout: 90000 });
    assert.ok(!requests.some((u) => u.endsWith('/q8.onnx')));
    assert.equal(await p.locator('#grid .paper').count(), 15);
    await p.click('#rerankNow');
    await p.waitForSelector('#rerankNow', { state: 'hidden', timeout: 90000 });
    assert.equal(await p.locator('#grid .paper').count(), 20);
    assert.ok(requests.some((u) => u.endsWith('/q8.onnx')));
    assert.deepEqual(errors, []);
    console.log('PASS native, Korean, RRF, on-demand model');
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
