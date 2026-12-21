const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const base = process.argv[2] || 'http://127.0.0.1:8000/';
(async () => {
  const b = await chromium.launch({ channel: 'chrome', headless: true });
  try {
    for (const [lang, width] of [
      ['ko', 1360],
      ['en', 390],
    ]) {
      const p = await b.newPage({ viewport: { width, height: 910 } });
      const errors = [];
      p.on('pageerror', (e) => errors.push(e.message));
      p.setDefaultTimeout(20000);
      const click = (s) => p.click(s);
      const select = (s, v) => p.selectOption(s, String(v));
      let steps = 0;
      const go = async (id) => {
        const current = await p.getAttribute('body', 'data-lesson');
        assert.match(await p.innerText('.intro:visible p'), lang === 'ko' ? /[가-힣]/ : /[a-z]/);
        assert((await p.innerText('.upNext')).length > 50, current);
        await click('.lessonCheck summary');
        const quiz = p.locator('.lessonCheck');
        const outcomes = [];
        for (const button of await quiz.locator('button').all()) {
          await button.click();
          const feedback = await quiz.locator('[role=status]').innerText();
          assert(feedback.length > 35, feedback);
          outcomes.push(feedback.startsWith(lang === 'ko' ? '맞습니다.' : 'Correct.'));
        }
        assert.deepEqual(outcomes.sort(), [false, true]);
        assert(
          await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
          'open quiz overflow ' + current,
        );
        steps++;
        await click('.goNext');
        await p.waitForSelector('body[data-lesson="' + id + '"]');
      };
      const shot = async (s, tag) => {
        if (s === '#stats' && !(await p.isVisible('#stats')))
          await click('.extraStudy:has(#stats)>summary');
        await p.waitForSelector(s);
        const text = (await p.innerText(s)).replace(/\s+/g, ' ');
        const readings = (await p.locator('.reading:visible').allInnerTexts()).join(' ');
        console.log(lang, tag, readings || text.slice(0, 130));
        if (tag !== 'home') assert(readings && !/undefined|NaN|\[object/.test(readings), tag);
        if (tag === 'pilot30') assert.match(readings, /21.*→.*4/);
        if (tag === '001.800') assert.match(readings, /50/);
        if (tag === '002.800') assert.match(readings, /20.*1.*21.*20/);
        if (tag === 'budget10') assert.match(readings, /232.*22.*210/);
        if (tag === 'budget20') assert.match(readings, /232.*232.*20/);
        if (tag === '005') assert.match(readings, /8 of their|8개가/);
        if (tag === '006') assert.match(readings, /10.*50.*5/);
        if (tag === '008.4') assert.match(text, /T07/);
        if (tag === '009.16') assert.match(readings, /T20.*T16/);
        assert(
          await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
          'overflow ' + tag,
        );
      };
      await p.goto(base + '?lang=' + lang);
      await click('#tryRank:enabled');
      await shot('#startRanks', 'home');
      await click('#continue');
      await p.waitForSelector('#windows [data-w="10"][aria-pressed="true"]');
      await click('#windows [data-w="10"]');
      await shot('#insight', 'pilot10');
      await click('#windows [data-w="30"]');
      await shot('#insight', 'pilot30');
      await click('#expand');
      await click('[data-doc="12A"]');
      await p.keyboard.press('Escape');
      await select('#query', '07');
      assert.match(await p.innerText('#rankReading'), /50/);
      await select('#query', '12');
      await go('001');
      await click('#simpleOptions button:nth-child(3)');
      await shot('#simpleSummary', '001.30');
      await click('#simpleOptions button:last-child');
      await shot('#simpleSummary', '001.50');
      assert.equal(await p.inputValue('#query'), '800');
      await shot('#topicStats', '001.800');
      await go('002');
      await p.waitForSelector('#rankStrip strong');
      assert.deepEqual(
        await p.locator('#rankStrip strong').allTextContents(),
        lang === 'ko' ? ['50위 밖', '2위', '20위', '1위'] : ['Outside top 50', '#2', '#20', '#1'],
      );
      await click('.extraStudy:has(#matrix)>summary');
      await click('#matrix [data-q="800"]');
      await click('.extraStudy:has(#grid)>summary');
      await shot('#grid', '002.800');
      await click('#labels');
      await p.keyboard.press('Escape');
      await go('004');
      await select('#constant', 60);
      await shot('#fusionOutcome', '004.60');
      await select('#constant', 5);
      await select('#fusionDepth', 10);
      await shot('#caseRanks', '004.5');
      await go('budget');
      for (const n of [10, 20]) {
        await click('[data-ms="' + n + '"]');
        await shot('#decision', 'budget' + n);
      }
      await go('010');
      await p.waitForSelector('#case');
      assert.equal(await p.inputValue('#case'), '800');
      for (const n of [3, 5]) {
        await click('[data-n="' + n + '"]');
        await shot('#trace', '010.' + n);
      }
      await go('home');
      await click('.courseList section:nth-child(2) a');
      await select('#case', 1191);
      await shot('#stats', 'es');
      await go('011');
      await click('#method [data-value="linear"]');
      await shot('#compare .reading', '011.linear');
      await click('#method [data-value="rrf"]');
      await click('.extraStudy:has(#tie)>summary');
      await click('#tie [data-value="id"]');
      await shot('#replay', '011.rrf');
      await go('005');
      await select('#case', 198);
      await shot('#stats', '005');
      await go('006');
      await select('#case', 1);
      await shot('#stats', '006');
      await go('home');
      await click('.courseList section:nth-child(3) a');
      for (const id of ['003', '007', '008', '009']) {
        if (id !== '003') await go(id);
        await p.waitForSelector('#case');
        assert.equal(await p.inputValue('#case'), id === '009' ? '16' : '4');
        await select('#case', 4);
        if (['003', '007'].includes(id)) {
          for (const n of [3, 5, 3]) {
            await click('[data-n="' + n + '"]');
            await shot('#stats', id + '.' + n);
          }
        }
        await shot('#trace', id + '.4');
        if (id === '008' || id === '009') {
          await select('#case', 16);
          await shot('#trace', id + '.16');
          await select('#case', 31);
          await shot('#trace', id + '.31');
          await select('#case', 16);
        }
      }
      await go('home');
      for (const [path, submit, results] of [
        ['reranking.html', '#submit', '#rankings .hit'],
        ['retrieval/', '#go', '#grid .paper'],
      ]) {
        const query = 'How does sleep affect learning?';
        if (submit === '#submit') {
          await p.goto(base + path + '?mode=live&lang=' + lang);
          await p.fill('#phrase', query);
        } else {
          await click('.goNext');
          await p.waitForSelector('#go:enabled');
          assert.equal(await p.inputValue('#phrase'), query);
        }
        await click(submit);
        await p.waitForSelector(results, { timeout: 90000 });
        if (submit === '#submit') {
          await p.waitForSelector('#rankings .duo', { timeout: 90000 });
          await p.locator('#depth button').nth(2).click();
          await p.waitForSelector('#rankings .duo', { timeout: 90000 });
          assert.match(await p.innerText('#liveReading'), /\d/);
          await p.locator('#rankings .hit').first().click();
          await p.keyboard.press('Escape');
        }
        if (submit === '#go') {
          await click('#rerankNow');
          await p.waitForSelector('#grid .col:nth-child(4) .paper', { timeout: 90000 });
        }
        await shot(results, 'live.' + path);
      }
      assert.equal(steps, 14);
      assert.deepEqual(errors, []);
      console.log('COMPLETE', lang);
      await p.close();
    }
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
