// Security decision practice in a real browser: call every case of every
// exercise, compare each tile and the full grid with practice-facts.json.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const facts = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'docs', 'security', 'practice-facts.json'), 'utf8'));
const shots = process.env.SECURITY_SHOTS;
(async () => {
  const b = await chromium.launch({ headless: true, channel: 'chrome' });
  try {
    const base = process.argv[2] || 'http://127.0.0.1:8000/';
    for (const [lang, width] of [
      ['ko', 1360],
      ['en', 1360],
      ['ko', 390],
      ['en', 390],
    ]) {
      const L = lang === 'ko' ? 0 : 1;
      const p = await b.newPage({ viewport: { width, height: width < 800 ? 844 : 920 }, isMobile: width < 800, hasTouch: width < 800 });
      const errors = [];
      p.on('pageerror', (e) => errors.push(e.message));
      await p.goto(base + 'security/?lang=' + lang);
      await p.waitForSelector('#spList li');
      const items = facts.exercises.length + facts.tools.length;
      const started = async () => Number((await p.innerText('#spScore b')).match(lang === 'ko' ? /중 (\d+)개/ : /^(\d+) of/)[1]);
      assert.equal(await started(), 0, 'a first visit has started nothing');
      assert.equal(await p.locator('#spReset').count(), 0);
      await p.waitForSelector('#triage-lab form');
      await p.click('#triage-lab .sd-reveal');
      assert.equal(await started(), 1, 'using the first lab starts it');
      await p.click('#spReset');
      assert.equal(await started(), 0, 'start over clears the lab on screen');
      assert.equal(await p.locator('#spList li').count(), items);
      assert.equal(await p.locator('#spFilters button').count(), facts.areas.length + 1);
      assert.equal(await p.locator('[data-security-link][aria-current="page"]').count(), 1);
      let calls = 0,
        hits = 0;
      for (const [n, e] of facts.exercises.entries()) {
        await p.click(`#spList [data-ex="${e.id}"]`);
        assert.equal(await p.innerText('#spCard h2'), e.title[L], 'title ' + e.id);
        assert.match(p.url(), new RegExp('ex=' + e.id));
        for (const [i, c] of e.cases.entries()) {
          await p.click(`#spCard [data-case="${i}"]`);
          const facts = await p.$$eval('#spCard .spFacts span', (s) => s.map((x) => x.textContent));
          assert.deepEqual(facts, c.facts[L], `facts ${e.id} ${c.key}`);
          // Alternate the call so the score counts both matches and misses.
          const pick = ['1', '0', '?'][(n + i) % 3];
          await p.click(`#spCard [data-guess="${pick}"]`);
          calls++;
          if (pick === c.policy) hits++;
          await p.waitForSelector('#spCard .verdict');
          assert.equal(await p.innerText('#spCard .takeaway'), c.reason[L], `reason ${e.id} ${c.key}`);
          const tiles = await p.$$eval('#spCard .spTile b', (s) => s.map((x) => x.textContent));
          const labels = (v) => e.outcomes[L][['1', '0', '?'].indexOf(v)];
          assert.deepEqual(tiles, c.rules.map(labels), `tiles ${e.id} ${c.key}`);
          const diff = await p.$$eval('#spCard .spTile', (s) => s.map((x) => x.classList.contains('tile-diff')));
          assert.deepEqual(
            diff,
            c.rules.map((v) => v !== c.policy && !(v === '?' && c.policy !== '?')),
            `differ ${e.id} ${c.key}`,
          );
        }
        // Every case is called, so the grid shows with one count per rule.
        await p.waitForSelector('#spCard .spGrid');
        const counts = await p.$$eval('#spCard .spGrid tfoot td b', (s) => s.map((x) => Number(x.textContent)));
        assert.deepEqual(
          counts,
          e.methods[L].map((_, j) => e.cases.filter((c) => c.rules[j] !== c.policy).length),
          'grid counts ' + e.id,
        );
        assert.equal(await p.locator('#spCard .spGrid tbody tr').count(), e.cases.length);
        if (e.more) {
          // The follow-up test is a separate population with two rules.
          await p.click('#spCard .spActions [data-set="more"]');
          await p.waitForSelector('#spCard [data-set="more"][aria-pressed="true"]');
          assert.match(p.url(), /set=more/);
          for (const [i, c] of e.more.cases.entries()) {
            await p.click(`#spCard [data-case="${i}"]`);
            assert.deepEqual(await p.$$eval('#spCard .spFacts span', (s) => s.map((x) => x.textContent)), c.facts[L], `more facts ${e.id} ${c.key}`);
            await p.click(`#spCard [data-guess="${c.policy}"]`);
            calls++;
            hits++;
            await p.waitForSelector('#spCard .verdict');
            assert.ok((await p.innerText('#spCard .verdict b')).includes(c.label[L]), `more label ${e.id} ${c.key}`);
            const tiles = await p.$$eval('#spCard .spTile b', (s) => s.map((x) => x.textContent));
            assert.deepEqual(tiles, c.rules.map((v) => e.more.outcomes[L][['1', '0', '?'].indexOf(v)]), `more tiles ${e.id} ${c.key}`);
          }
          await p.waitForSelector('#spCard .spGrid');
          const more = await p.$$eval('#spCard .spGrid tfoot td b', (s) => s.map((x) => Number(x.textContent)));
          assert.deepEqual(more, [0, 1].map((j) => e.more.cases.filter((c) => c.rules[j] !== c.policy).length), 'more counts ' + e.id);
          await p.click('#spCard .spSets [data-set="main"]');
          assert.doesNotMatch(p.url(), /set=more/);
        }
        const link = await p.getAttribute('[data-notes-takeaway]', 'href');
        assert.equal(link, e.url[L] + '#key-takeaway');
        const text = await p.innerText('#spCard');
        assert.doesNotMatch(text, /undefined|NaN|\[object/);
        const wide = await p.evaluate(() =>
          document.documentElement.scrollWidth <= innerWidth
            ? []
            : [...document.querySelectorAll('#spCard *')]
                .filter((x) => x.getBoundingClientRect().right > innerWidth + 1 && !x.closest('.spGridWrap'))
                .slice(-3)
                .map((x) => x.tagName + '.' + x.className + ' ' + (x.textContent || '').slice(0, 60)),
        );
        assert.deepEqual(wide, [], 'overflow ' + e.id + ' ' + lang);
        if (shots && ['03', '17', '21', '28'].includes(e.id))
          await p.screenshot({ path: path.join(shots, `security-${lang}-${width}-${e.id}.png`), fullPage: true });
      }
      // Labs copied from Notes run their own modules.
      await p.click('#spList [data-ex="placement"]');
      await p.waitForSelector('#placement-lab [data-scenario]');
      await p.click('#placement-lab [data-guess="2"]');
      await p.click('#placement-lab [data-show]');
      await p.waitForSelector('#placement-lab .cp-stats');
      const shared = await p.innerText('#placement-lab .cp-stats');
      assert.match(shared, /3\/3[\s\S]*1\/4[\s\S]*1\/2/, 'shared service counts');
      await p.selectOption('#placement-lab [data-mode]', 'all');
      await p.click('#placement-lab [data-guess="0"]');
      await p.click('#placement-lab [data-show]');
      assert.match(await p.innerText('#placement-lab .cp-stats'), /3\/3[\s\S]*0\/4[\s\S]*0\/2/, 'both senders');
      assert.equal(await p.getAttribute('#placement-lab .sd-takeaway-link', 'href'), facts.tools[0].takeaway[L]);
      for (const scene of ['timing', 'recovery', 'lost', 'outage']) {
        await p.selectOption('#placement-lab [data-scenario]', scene);
        await p.click('#placement-lab [data-show]');
        assert.doesNotMatch(await p.innerText('#placement-lab'), /undefined|NaN/);
      }
      await p.click('#spList [data-ex="triage"]');
      await p.waitForSelector('#triage-lab form');
      assert.equal(await p.isVisible('#rule-lab'), false);
      await p.click('#triage-lab .sd-reveal');
      assert.ok((await p.innerText('#triage-lab .outcome')).length > 10);
      await p.click('#spList [data-ex="rules"]');
      await p.waitForSelector('#rule-lab form');
      await p.click('#rule-lab .sd-reveal');
      // Approval mismatch alone: 7 losses caught, 1 false alarm, 3 missed, 9 correctly left out.
      const counts = await p.$$eval('#rule-lab .scores strong', (s) => s.map((x) => Number(x.textContent)));
      assert.deepEqual(counts, [7, 1, 3, 9]);
      await p.click('#rule-lab input[value="read"]');
      const stricter = await p.$$eval('#rule-lab .scores strong', (s) => s.map((x) => Number(x.textContent)));
      assert.deepEqual(stricter, [3, 1, 7, 9]);
      const wideTool = await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
      assert.ok(wideTool, 'lab overflow ' + lang);
      if (shots) await p.screenshot({ path: path.join(shots, `security-${lang}-${width}-rules.png`), fullPage: true });
      const score = await p.innerText('#spScore');
      assert.match(score, new RegExp(String(items)));
      assert.match(score, new RegExp(`${calls}[^0-9]+${hits}|${hits}[^0-9]+${calls}`), 'score ' + score);
      // Filters, reload and reset.
      await p.click('[data-area="agents"]');
      assert.equal(await p.locator('#spList li').count(), facts.exercises.filter((e) => e.area === 'agents').length);
      await p.reload();
      await p.waitForSelector('#spCard .verdict');
      await p.click('#spReset');
      await p.waitForSelector('#spCard [data-guess]');
      await p.click('[data-area="all"]');
      await p.click('#spList [data-ex="03"]');
      await p.click('#spCard [data-guess="skip"]');
      await p.click('#spCard [data-grid]');
      await p.waitForSelector('#spCard .spGrid');
      if (width < 800) await p.click('#mapToggle');
      else await p.click('#mapRail [data-env]');
      if (width < 800) {
        await p.click('#guideModal [data-env]');
      }
      await p.waitForSelector('#guideModal[open] dl');
      assert.doesNotMatch(await p.innerText('#guideModal'), /undefined|NaN/);
      assert.deepEqual(errors, []);
      await p.close();
    }
    console.log('Security practice checks passed');
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
