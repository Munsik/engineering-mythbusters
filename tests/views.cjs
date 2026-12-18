// Exercise the controls that change the learning experience without changing the data.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const base = process.argv[2] || 'http://127.0.0.1:8000/';
(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  try {
    for (const [lang, width] of [
      ['ko', 1280],
      ['en', 390],
    ]) {
      const p = await browser.newPage({ viewport: { width, height: 850 } });
      p.setDefaultTimeout(12000);
      const errors = [];
      p.on('pageerror', (e) => errors.push(e.message));
      const click = (s) => p.click(s);
      const go = async (path, selector) => {
        await p.goto(base + path + (path.includes('?') ? '&' : '?') + 'lang=' + lang);
        await p.waitForSelector(selector);
      };
      const check = async (name) => {
        await p.evaluate(() => document.fonts.ready);
        assert(
          await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
          name + ' overflow',
        );
        assert(!/undefined|NaN|\[object Object\]/.test(await p.innerText('main')), name);
        if (process.env.QA_DIR)
          await p.screenshot({ path: process.env.QA_DIR + '/' + name + lang + '.png' });
      };
      const mode = async (kind) => {
        const url = p.url().split('?')[0];
        await click('[data-layout-choice="' + kind + '"]');
        assert.equal(await p.getAttribute('body', 'data-layout'), kind);
        assert.equal(p.url().split('?')[0], url);
      };
      await go('', '#tryRank:enabled');
      assert(!(await p.isVisible('#continue')));
      await click('#tryRank');
      await click('#continue');
      await p.waitForSelector('[data-w="10"][aria-pressed="true"]');
      assert(!(await p.isVisible('#budget')));
      await check('pilot');
      await click('#windows [data-w="30"]');
      assert.match(await p.innerText('#pilotOutcome'), /21.*4/);
      await p.selectOption('#query', '07');
      await click('.returnExample');
      assert.equal(await p.inputValue('#query'), '12');
      await mode('play');
      assert(await p.isVisible('#budget'));
      await p.fill('#budget', '125');
      await p.reload();
      await p.waitForSelector('#budget');
      assert.equal(await p.inputValue('#budget'), '125');
      await mode('guide');
      await click('#present');
      assert(!(await p.isVisible('#mapRail')));
      await click('.envButton');
      await p.waitForSelector('#guideModal .labFlow li');
      await check('flow');
      await p.keyboard.press('Escape');
      assert.equal(await p.getAttribute('#present', 'aria-pressed'), 'true');
      await click('.goNext');
      await p.waitForSelector('#queryReading');
      assert.equal(await p.getAttribute('#present', 'aria-pressed'), 'true');
      await p.keyboard.press('Escape');
      assert.equal(await p.getAttribute('#present', 'aria-pressed'), 'false');
      await p.selectOption('#query', '716');
      await click('.goNext');
      await p.waitForSelector('#rankStrip strong');
      assert.equal(await p.inputValue('#query'), '716');
      await click('.returnExample');
      assert.equal(await p.inputValue('#query'), '800');
      assert.match(await p.innerText('#page'), /800/);
      await check('search');
      const notes = 'https://munsik.github.io/engineering-notes/' + (lang === 'ko' ? '' : 'en/');
      assert.equal(await p.getAttribute('#mapRail [data-notes-home]', 'href'), notes);
      assert.equal(
        await p.getAttribute('[data-notes-article]', 'href'),
        notes + 'search/06-retrieval-layer/',
      );
      await click('.extraStudy:has(#matrix)>summary');
      assert.equal(await p.locator('#matrix button').count(), 36);
      assert.equal(await p.locator('#matrix button[tabindex="0"]').count(), 1);
      await p.locator('#matrix button[tabindex="0"]').focus();
      await p.keyboard.press('Home');
      await p.keyboard.press('Enter');
      assert.equal(await p.inputValue('#query'), '1');
      await mode('play');
      await p.waitForSelector('#grid .paper');
      await p.locator('#matrix').scrollIntoViewIfNeeded();
      await check('matrix');
      await click('.trail a');
      await p.waitForSelector('.courseProgress button');
      await p.click('.courseList section:first-child a');
      await p.waitForSelector('#rankStrip strong');
      assert.equal(await p.inputValue('#query'), '1');
      assert.equal(await p.getAttribute('body', 'data-layout'), 'play');
      await click('.trail a');
      await click('.courseProgress button');
      assert.equal(await p.locator('.courseProgress button').count(), 0);
      await go('hybrid/', '#licenses table');
      assert.deepEqual(await p.locator('#licenses .probe small').allInnerTexts(), [
        '200',
        '200',
        '200',
        '200',
        '403',
        '200',
        '403',
        '200',
      ]);
      await check('license');
      await go('native/', '#trace .rankShort');
      assert(!(await p.isVisible('#trace .rawList')));
      await mode('play');
      await p.waitForSelector('#trace span.rawList');
      await click('.goNext');
      await p.waitForSelector('#licenses table');
      assert.equal(await p.getAttribute('body', 'data-layout'), 'play');
      await go('native/?lab=008', '#trace .ranking');
      await check('route');
      await click('[data-example="16"]');
      assert.equal(await p.inputValue('#case'), '16');
      await click('.goNext');
      await p.waitForSelector('#trace .ranking');
      assert.equal(await p.inputValue('#case'), '16');
      await click('[data-example="31"]');
      await check('retry');
      await mode('play');
      assert(await p.isVisible('#stats'));
      await click('[data-lang="' + (lang === 'en' ? 'ko' : 'en') + '"]');
      await p.waitForSelector('#stats');
      assert.equal(await p.inputValue('#case'), '31');
      assert.equal(await p.getAttribute('body', 'data-layout'), 'play');
      assert.deepEqual(errors, []);
      console.log(
        'PASS',
        lang,
        'layouts, progress, example reset, presentation, keyboard, licenses and language',
      );
      await p.close();
    }
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
