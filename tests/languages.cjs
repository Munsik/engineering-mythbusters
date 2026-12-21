const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { pathToFileURL } = require('node:url');
(async () => {
  const b = await chromium.launch({ channel: 'chrome', headless: true });
  const base = process.argv[2] || 'http://127.0.0.1:8000/';
  const p = await b.newPage({ locale: 'en-US' });
  p.setDefaultTimeout(20000);
  const errors = [];
  p.on('pageerror', (e) => {
    errors.push(e.message);
    console.log(e.message);
  });
  async function language(code, sel) {
    await p.click('[data-lang="' + code + '"]');
    await p.waitForSelector('html[lang="' + code + '"] ' + sel);
  }
  async function fits() {
    for (const width of [320, 390, 768, 1024, 1360]) {
      await p.setViewportSize({ width, height: 900 });
      assert.ok(
        await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        'Overflow ' + width + ' ' + p.url(),
      );
    }
  }
  try {
    const pilots = [base + 'pilot.html?ui=play&lang=ko&q=12&base=0&window=30&rows=10'];
    if (fs.existsSync('dist/Architecture-Playground-001.html'))
      pilots.push(
        pathToFileURL('dist/Architecture-Playground-001.html').href +
          '?lang=ko#q=12&base=0&window=30&rows=10',
      );
    for (const url of pilots) {
      await p.goto(url);
      await p.waitForSelector('.doc');
      assert.equal(await p.locator('.doc').count(), 20);
      assert.equal(await p.evaluate(() => Object.keys(window.airlineKorean.documents).length), 80);
      assert.match(await p.innerText('#flow'), /악기 기내 반입/);
      await p.click('[data-doc="12A"]');
      assert.match(await p.innerText('#body'), /머리 위/);
      await p.keyboard.press('Escape');
      await fits();
      await p.click('#filters [data-filter="1"]');
      await language('en', '.doc');
      assert.equal(await p.inputValue('#query'), '12');
      assert.match(await p.innerText('#flow'), /Instruments in the cabin/);
      assert.equal(await p.getAttribute('[data-filter="1"]', 'aria-pressed'), 'true');
      await language('ko', '.doc');
      assert.equal(await p.inputValue('#query'), '12');
      console.log('Pilot passed', url.slice(0, 12));
    }
    await p.goto(base + '?ui=play&lang=ko&id=800&base=0&window=30&budget=750');
    await p.waitForSelector('#graded .hit');
    assert.match(await p.innerText('#current'), /후성유전체/);
    await p.click('#method');
    assert.match(await p.innerText('#body'), /브라우저 검색/);
    await p.keyboard.press('Escape');
    await fits();
    await language('en', '#graded .hit');
    assert.equal(await p.inputValue('#query'), '800');
    assert.equal(await p.inputValue('#budget'), '750');
    await p.goto(base + 'retrieval/?ui=play&lang=ko&id=800&ms=10&k=5#scenario');
    await p.waitForSelector('#impact .best');
    assert.match(await p.innerText('#decision'), /벡터 검색/);
    assert.match(await p.innerText('#impact'), /210 \/ 300/);
    assert.equal(
      await p.evaluate(
        () =>
          [...document.querySelectorAll('#query option')].filter((o) => window.claimsKo[o.value])
            .length,
      ),
      36,
    );
    await p.click('[data-over="hybrid"]');
    assert.equal(await p.locator('[data-open]').count(), 33);
    await p.locator('[data-open]').first().click();
    assert.equal(await p.locator('#query option').count(), 300);
    await p.click('[data-ms="5"]');
    assert.match(await p.innerText('#decision'), /BM25/);
    await p.click('[data-ms="20"]');
    assert.match(await p.innerText('#decision'), /232/);
    await p.fill('#targetMs', '0');
    assert.ok(await p.isDisabled('#auditCSV'));
    await p.fill('#targetMs', '1');
    assert.match(await p.innerText('#decision'), /없습니다/);
    await p.fill('#targetMs', '1000');
    await p.selectOption('#depthK', '1');
    assert.match(await p.innerText('#decision'), /169/);
    const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#auditCSV')]);
    const lines = fs
      .readFileSync(await dl.path(), 'utf8')
      .trim()
      .split(/\r?\n/);
    assert.equal(lines.length, 301);
    assert.equal(
      lines.slice(1).reduce((sum, row) => sum + Number(row.split(',').at(-1)), 0),
      169,
    );
    await fits();
    await language('en', '#impact .best');
    assert.equal(await p.inputValue('#depthK'), '1');
    assert.equal(await p.inputValue('#targetMs'), '1000');
    assert.match(await p.innerText('#decision'), /reranker/);
    console.log('Language, budget, overrun list and CSV passed');
    for (const prefix of ['', 'retrieval/']) {
      await p.goto(base + prefix + '?lang=ko&mode=live');
      await p.waitForSelector(prefix ? '#samples option[value="800"]' : '#depth button', {
        state: 'attached',
      });
      await p.fill('#phrase', 'Sleep and memory');
      await language('en', '#phrase');
      await p.waitForFunction(() => document.getElementById('phrase').value === 'Sleep and memory');
      await language('ko', '#phrase');
      await p.waitForFunction(() => document.getElementById('phrase').value === 'Sleep and memory');
      if (prefix) {
        await p.selectOption('#samples', '800');
        await p.click('#rerankNow');
        await p.waitForSelector('#rerankNow', {state:'hidden',timeout:90000});
        await p.waitForSelector('#export', { timeout: 90000 });
        assert.match(await p.innerText('#progress'), /네 가지/);
        assert.match(await p.innerText('#grid'), /reranking/i);
      } else {
        await p.click('#submit');
        await p.waitForSelector('#rankings .duo', { timeout: 90000 });
        assert.match(await p.innerText('#timings'), /준비 시간 제외/);
      }
      await fits();
    }
    assert.deepEqual(errors, []);
    console.log('Korean live searches passed');
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
