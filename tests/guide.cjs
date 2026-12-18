const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const base = process.argv[2] || 'http://127.0.0.1:18747/';
(async () => {
  const browser = await chromium.launch({ headless: true, channel: 'chrome' });
  try {
    const p = await browser.newPage();
    p.setDefaultTimeout(15000);
    const errors = [];
    p.on('pageerror', (err) => errors.push(err.message));
    p.on('response', (r) => {
      if (r.status() >= 400) errors.push([r.status(), r.url()]);
    });
    async function fits() {
      await p.evaluate(() => document.fonts.ready);
      assert(
        await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        'overflow ' + p.url(),
      );
    }
    async function check(id) {
      await p.waitForSelector('body[data-lesson="' + id + '"]');
      await fits();
      if (id !== 'home') {
        assert.equal(
          await p.locator('#mapRail [aria-current=page]').getAttribute('data-lesson-link'),
          id,
        );
        await p.click('.envButton');
        assert.match(await p.innerText('#guideModal'), /Elasticsearch|ONNX/);
        assert.equal(
          await p
            .locator(
              '#guideModal a[href*="github.com/Munsik/engineering-mythbusters/tree/main/experiments"]',
            )
            .count(),
          1,
        );
        await p.keyboard.press('Escape');
      }
    }
    const capture = async (name) => {
      if (process.env.QA_DIR)
        await p.screenshot({ path: process.env.QA_DIR + '/' + name + '.png' });
    };
    for (const [lang, width] of [
      ['ko', 1360],
      ['en', 390],
    ]) {
      await p.setViewportSize({ width, height: 920 });
      await p.goto(base + '?lang=' + lang);
      await check('home');
      await p.waitForSelector('#tryRank:enabled');
      await p.click('.courseHeading button');
      assert.match(await p.innerText('#guideModal'), /Basic/);
      await p.keyboard.press('Escape');
      assert.equal(await p.locator('#mapRail li').count(), 14);
      assert.match(await p.innerText('#startRanks .relevant'), /10/);
      await p.click('#tryRank');
      assert.match(
        await p.innerText('#startRanks .rankPaper:first-child'),
        /악기 기내 반입|Instruments in the cabin/,
      );
      await capture('start' + lang);
      await p.click('#continue');
      await check('pilot');
      await p.waitForSelector('#flow .doc');
      assert.equal(await p.inputValue('#query'), '12');
      await p.click('.goNext');
      await check('001');
      await p.waitForSelector('#simpleOptions button');
      await p.click('#simpleOptions button:last-child');
      assert.equal(await p.inputValue('#target'), '50');
      await p.evaluate(() => scrollTo(0, 0));
      await capture('one' + lang);
      await p.click('.goNext');
      await check('002');
      await p.waitForSelector('#rankStrip strong');
      await p.click('.extraStudy:has(#matrix)>summary');
      await p.waitForSelector('#matrix .cell');
      assert(!(await p.isVisible('#fusion')) && !(await p.isVisible('#scenario')));
      await p.click('[data-q="716"]');
      await p.click('.goNext');
      await check('004');
      await p.waitForSelector('#fusionOutcome .fusionBar');
      assert.match(await p.innerText('.focusQuery'), /#716/);
      assert(!(await p.isVisible('#matrix')) && !(await p.isVisible('#scenario')));
      await p.click('.goNext');
      await check('budget');
      await p.waitForSelector('#impact .best');
      assert(!(await p.isVisible('#matrix')) && !(await p.isVisible('#fusion')));
      await p.click('.goNext');
      await check('010');
      await p.waitForSelector('#trace .ranking');
      await p.click('.goNext');
      await check('home');
      if (width < 600) {
        await p.click('#mapToggle');
        await p.click('#guideModal details:nth-of-type(2) summary');
        await p.click('#guideModal [data-lesson-link="011"]');
        await check('011');
        await p.waitForSelector('#cards b');
        await p.click('.envButton');
        await capture('env' + lang);
        await p.keyboard.press('Escape');
      }
      console.log(lang, width, 'guided path, rankings, environment and navigation passed');
    }
    await p.goto(
      base +
        'retrieval/?ui=play&id=800&group=36+misses&rows=5&ms=20&k=5&rrf=5&top=5&lang=ko#fusion',
    );
    await p.waitForSelector('#fusionOutcome');
    assert.match(await p.innerText('#fusionOutcome'), /239/);
    assert.match(await p.innerText('.focusQuery'), /#800/);
    assert.equal(await p.evaluate(() => scrollY), 0);
    await p.click('.caseLinks button');
    const selected = new URL(p.url()).searchParams.get('id');
    await p.selectOption('#constant', '10');
    await p.click('[data-lang=en]');
    await p.waitForSelector('html[lang=en] #fusionOutcome');
    assert.equal(await p.inputValue('#constant'), '10');
    assert.equal(new URL(p.url()).searchParams.get('id'), selected);
    await p.click('.stepEnd .goBack');
    await p.waitForSelector('#grid .paper');
    assert.equal(await p.inputValue('#query'), selected);
    assert.deepEqual(errors, []);
    console.log('Old RRF URL, language switch, preserving query and returning to 002 passed');
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
