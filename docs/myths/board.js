// Myth board: pick a claim, call it, then check the recorded result.
// Controls only re-read facts.json. Nothing here times a new search.
window.mountMythBoard = () => {
  const { pick: t, lang } = window.labLocale;
  const root = new URL(document.body.dataset.root, location.href);
  const main = document.querySelector('main');
  const { topics, myths } = window.mythBoard(t);
  const key = 'mythbusters:myths';
  const esc = (s) =>
    String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const arrow =
    '<svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12h16m-7-7 7 7-7 7"/></svg>';
  const guesses = [
    ['yes', t('True', '맞다')],
    ['no', t('False', '아니다')],
    ['depends', t('It depends', '조건에 따라 다르다')],
  ];
  const verdicts = {
    true: [t('Holds up', '사실'), 'yes'],
    false: [t('Busted', '사실 아님'), 'no'],
    depends: [t('It depends', '조건에 따라 다름'), 'depends'],
    partly: [t('Partly true', '일부만 맞음'), 'depends'],
    unproven: [t('Not proven', '근거 부족'), null],
  };
  const tags = {
    measured: t('Measured', '실측'),
    docs: t('Elastic docs', 'Elastic 문서'),
    estimate: t('Estimate', '추정'),
    note: t('Reading', '해석'),
  };
  const notesRoot = 'https://munsik.github.io/engineering-notes/' + (lang === 'ko' ? '' : 'en/');
  let saved = {};
  try {
    saved = JSON.parse(localStorage.getItem(key) || '{}') || {};
  } catch {}
  const store = () => {
    try {
      localStorage.setItem(key, JSON.stringify(saved));
    } catch {}
  };
  const params = new URLSearchParams(location.search);
  let topic = topics.some(([k]) => k === params.get('topic')) ? params.get('topic') : 'all';
  const visible = () => myths.filter((m) => topic === 'all' || m.topic === topic);
  let current =
    myths.find((m) => m.id === params.get('myth')) ||
    visible().find((m) => !saved[m.id]) ||
    visible()[0];
  if (current && topic !== 'all' && current.topic !== topic) topic = 'all';
  const states = {};
  const stateOf = (m) =>
    (states[m.id] ??= Object.fromEntries(
      (m.controls || []).map((c) => [c.key, c.initial || c.options[0][0]]),
    ));
  const outcome = (m) => {
    const g = saved[m.id];
    if (!g) return 'open';
    const expected = verdicts[m.verdict][1];
    if (g === 'skip' || !expected) return 'seen';
    return g === expected ? 'hit' : 'miss';
  };
  const topicName = (k) => topics.find(([id]) => id === k)[1];

  document.title = t('Elastic myths, tested', 'Elastic 검색·운영의 오해와 진실') + ' | Engineering Mythbusters';
  main.innerHTML = `<div class="mythHead"><div><div class="guideTag">${t('MYTH CHECK', '오해와 진실')}</div>
<h1>${t('Heard it before? Call it, then check the data', '자주 듣는 말, 먼저 판단하고 측정 결과로 확인하기')}</h1>
<p>${t('Pick a claim people repeat about Elasticsearch search and operations. Decide whether it holds, then compare your call with recorded runs and open the experiment that produced them.', 'Elasticsearch로 검색하고 운영할 때 자주 듣는 말을 고르세요. 맞는지 먼저 판단한 뒤 측정 결과와 비교하고, 그 결과를 만든 실험으로 바로 이동할 수 있습니다.')}</p></div>
<div class="mythScore" id="mythScore" role="status"></div></div>
<div class="mythFilters" role="group" aria-label="${t('Topic', '주제')}" id="mythFilters"></div>
<div class="mythLayout"><div class="mythList" role="navigation" aria-label="${t('Claims', '항목 목록')}"><ol id="mythList"></ol></div>
<section class="mythCard" id="mythCard" tabindex="-1" aria-live="polite"></section></div>
<section class="mythSummary" id="mythSummary" tabindex="-1" hidden></section>`;
  const $ = (id) => document.getElementById(id);

  function score() {
    const seen = myths.filter((m) => saved[m.id]).length;
    const judged = myths.filter((m) => ['hit', 'miss'].includes(outcome(m)));
    const hits = judged.filter((m) => outcome(m) === 'hit').length;
    $('mythScore').innerHTML = `<div class="meter"><i style="width:${(seen / myths.length) * 100}%"></i></div>
<b>${t(`${seen} of ${myths.length} checked`, `${myths.length}개 중 ${seen}개 확인`)}</b>
<span>${judged.length ? t(`Your calls matched ${hits} of ${judged.length}`, `예측 ${judged.length}개 중 ${hits}개 일치`) : t('Make a call to start scoring', '예측을 고르면 점수가 쌓입니다')}</span>
${seen === myths.length ? `<button type="button" class="textlink" id="mythJump">${t('See the summary', '결과 요약 보기')}</button>` : ''}
${seen ? `<button type="button" class="textlink" id="mythReset">${t('Start over', '처음부터 다시')}</button>` : ''}`;
    const jump = $('mythJump');
    if (jump)
      jump.onclick = () => {
        const box = $('mythSummary');
        box.focus({ preventScroll: true });
        box.scrollIntoView({ block: 'start', behavior: 'smooth' });
      };
    const reset = $('mythReset');
    if (reset)
      reset.onclick = () => {
        saved = {};
        store();
        current = visible()[0];
        render(true);
      };
  }

  function filters() {
    const all = [['all', t('All', '전체')], ...topics];
    $('mythFilters').innerHTML = all
      .map(([k, label]) => {
        const count = k === 'all' ? myths.length : myths.filter((m) => m.topic === k).length;
        return `<button type="button" data-topic="${k}" aria-pressed="${topic === k}">${label} <small>${count}</small></button>`;
      })
      .join('');
    for (const b of $('mythFilters').querySelectorAll('button'))
      b.onclick = () => {
        topic = b.dataset.topic;
        if (topic !== 'all' && current.topic !== topic)
          current = visible().find((m) => !saved[m.id]) || visible()[0];
        render();
      };
  }

  function list() {
    const marks = {
      open: ['', t('Not checked', '미확인')],
      hit: ['✓', t('Matched', '예측 일치')],
      miss: ['✕', t('Missed', '예측 다름')],
      seen: ['•', t('Checked', '확인함')],
    };
    $('mythList').innerHTML = visible()
      .map((m) => {
        const o = outcome(m);
        return `<li><button type="button" data-myth="${m.id}" class="state-${o}" ${m === current ? 'aria-current="true"' : ''}>
<span class="mark" aria-hidden="true">${marks[o][0]}</span><span><small>${topicName(m.topic)}</small>${esc(m.claim)}</span>
<span class="sr">${marks[o][1]}</span></button></li>`;
      })
      .join('');
    for (const b of $('mythList').querySelectorAll('button'))
      b.onclick = () => {
        current = myths.find((m) => m.id === b.dataset.myth);
        render(true);
      };
    // Keep the open claim in view inside the list, which scrolls on its own.
    const ol = $('mythList'),
      item = ol.querySelector('[aria-current]')?.parentElement;
    if (item) {
      if (ol.scrollHeight > ol.clientHeight)
        ol.scrollTop = Math.max(0, item.offsetTop - ol.clientHeight / 3);
      if (ol.scrollWidth > ol.clientWidth) ol.scrollLeft = Math.max(0, item.offsetLeft - 8);
    }
  }

  function sync() {
    const u = new URL(location.href);
    u.searchParams.set('myth', current.id);
    if (topic === 'all') u.searchParams.delete('topic');
    else u.searchParams.set('topic', topic);
    history.replaceState(null, '', u);
  }

  function nextMyth() {
    const v = visible();
    const i = v.indexOf(current);
    const after = [...v.slice(i + 1), ...v.slice(0, i)];
    return after.find((m) => !saved[m.id]) || after[0];
  }

  // Charts are rebuilt only when their shape changes, so bars move instead of reappearing.
  function chart(box, blocks) {
    const shape = blocks.map((b) => b.type + b.rows?.length + (b.parts?.length || '')).join('|');
    if (box.dataset.shape !== shape) {
      box.dataset.shape = shape;
      box.innerHTML = blocks
        .map((b) => {
          if (b.type === 'split')
            return `<figure class="mChart split"><figcaption></figcaption><div class="stack">${b.parts.map(() => '<i></i>').join('')}</div><ul class="legend">${b.parts.map(() => '<li><span></span><b></b></li>').join('')}</ul></figure>`;
          return `<figure class="mChart ${b.type}"><figcaption></figcaption><div class="rows">${b.rows
            .map(
              () =>
                `<div class="row"><span class="lab"></span><span class="lane">${b.type === 'dots' ? '<s class="ci"></s><u class="zero"></u><i class="dot"></i>' : '<i></i>'}</span><b class="val"></b><small class="note"></small></div>`,
            )
            .join('')}</div>${b.type === 'dots' ? '<div class="axis" aria-hidden="true"><span></span><span><em></em><em></em></span><span></span></div>' : ''}</figure>`;
        })
        .join('');
    }
    const figures = box.querySelectorAll('figure');
    blocks.forEach((b, i) => {
      const fig = figures[i];
      fig.querySelector('figcaption').textContent = b.title;
      if (b.type === 'split') {
        const segs = fig.querySelectorAll('.stack i'),
          items = fig.querySelectorAll('.legend li');
        b.parts.forEach((p, j) => {
          segs[j].style.width = (p.value / b.total) * 100 + '%';
          segs[j].className = 'tone-' + (p.tone || 'base');
          items[j].className = 'tone-' + (p.tone || 'base');
          items[j].querySelector('span').textContent = p.label;
          items[j].querySelector('b').textContent = p.value;
        });
        return;
      }
      const rows = fig.querySelectorAll('.row');
      const [lo, hi] = b.domain || [0, b.max];
      const at = (v) => Math.max(0, Math.min(100, ((v - lo) / (hi - lo)) * 100));
      const ends = fig.querySelectorAll('.axis em');
      if (ends.length) [ends[0].textContent, ends[1].textContent] = [lo, hi];
      b.rows.forEach((r, j) => {
        const row = rows[j];
        row.className = 'row' + (r.tone ? ' tone-' + r.tone : '');
        row.querySelector('.lab').textContent = r.label;
        row.querySelector('.val').textContent = r.text ?? r.value;
        const note = row.querySelector('.note');
        note.textContent = r.note || '';
        note.hidden = !r.note;
        if (b.type === 'dots') {
          const dot = row.querySelector('.dot'),
            ci = row.querySelector('.ci'),
            zero = row.querySelector('.zero');
          dot.hidden = r.value == null;
          if (r.value != null) dot.style.left = at(r.value) + '%';
          ci.hidden = !r.ci;
          if (r.ci) {
            ci.style.left = at(r.ci[0]) + '%';
            ci.style.width = at(r.ci[1]) - at(r.ci[0]) + '%';
          }
          zero.hidden = b.zero == null;
          if (b.zero != null) zero.style.left = at(b.zero) + '%';
        } else row.querySelector('.lane i').style.width = at(r.value) + '%';
      });
    });
  }

  let facts;
  function card(focus) {
    const m = current;
    const box = $('mythCard');
    const i = visible().indexOf(m);
    const guess = saved[m.id];
    const head = `<div class="mythMeta"><span>${topicName(m.topic)}</span><span>${t(`Claim ${i + 1} of ${visible().length}`, `${visible().length}개 중 ${i + 1}번째`)}</span>${m.version ? `<span class="ver">${esc(m.version)}</span>` : ''}</div>
<h2>${esc(m.claim)}</h2><p class="mythContext">${esc(m.context)}</p>`;
    if (!guess) {
      box.innerHTML = `${head}<p class="mythAsk">${t('Does it hold? Make your call first.', '이 말, 맞을까요? 먼저 골라 보세요.')}</p>
<div class="mythGuess">${guesses.map(([k, label]) => `<button type="button" data-guess="${k}">${label}</button>`).join('')}</div>
<button type="button" class="textlink mythSkip" data-guess="skip">${t('Show the result without guessing', '예측 없이 결과 보기')}</button>`;
      for (const b of box.querySelectorAll('[data-guess]'))
        b.onclick = () => {
          saved[m.id] = b.dataset.guess;
          store();
          render(true);
        };
    } else {
      const [label, expected] = verdicts[m.verdict];
      const mine = guesses.find(([k]) => k === guess)?.[1];
      const o = outcome(m);
      const line =
        guess === 'skip'
          ? ''
          : !expected
            ? t(`You said “${mine}”. This data cannot settle it either way.`, `내 예측은 “${mine}”였습니다. 이 데이터로는 어느 쪽도 확정할 수 없습니다.`)
            : o === 'hit'
              ? t(`You said “${mine}”. Your call matches.`, `내 예측 “${mine}”, 결과와 같습니다.`)
              : t(`You said “${mine}”. The data points elsewhere.`, `내 예측 “${mine}”, 결과와 다릅니다.`);
      const lab = new URL(m.route, root);
      const external = lab.origin !== root.origin;
      if (!external) lab.searchParams.set('lang', lang);
      const next = nextMyth();
      const sample = m.sample
        ? `<small class="sample${m.sample.small ? ' small' : ''}"${m.sample.small ? ` title="${esc(t('A small sample. Read it as one case, not a general rule.', '표본이 작습니다. 일반 규칙이 아니라 하나의 사례로 읽어 주세요.'))}"` : ''}>${t('Sample', '표본')}: ${esc(m.sample.text)}${m.sample.small ? ' · ' + t('small', '작음') : ''}</small>`
        : '';
      box.innerHTML = `${head}<div class="verdict v-${m.verdict}" role="status"><b>${label}</b>${line ? `<span>${line}</span>` : ''}${sample}</div>
<p class="takeaway">${esc(m.takeaway(facts))}</p>
${m.action ? `<p class="action"><b>${t('In practice', '실무에서는')}</b>${esc(m.action)}</p>` : ''}
<div class="mythControls">${(m.controls || [])
        .map(
          (c) =>
            `<div class="ctl"><span>${c.label}</span><div class="options" role="group" aria-label="${esc(c.label)}">${c.options
              .map(([v, l]) => `<button type="button" data-key="${c.key}" data-value="${v}">${l}</button>`)
              .join('')}</div></div>`,
        )
        .join('')}</div>
<div class="mythChart" id="mythChart"></div>
<h3>${t('Why', '왜 그럴까요')}</h3>
<ul class="why">${m.why(facts).map(([k, text]) => `<li><span class="tag tag-${k}">${tags[k]}</span>${esc(text)}</li>`).join('')}</ul>
<p class="scope"><b>${t('Measured under', '측정 조건')}</b>${esc(m.scope)}</p>
<div class="mythActions"><a class="guideAction" href="${lab.href}">${external ? t('Recorded run and how to repeat it', '실측 기록과 재현 방법') : t('Open the lab', '실험에서 직접 확인')} ${arrow}</a>
${m.notes ? `<a class="textlink" href="${notesRoot}${m.notes}/">Engineering Notes ${t('article', '관련 글')}</a>` : ''}
<span class="spacer"></span><button type="button" class="textlink" id="mythShare">${t('Copy link', '링크 복사')}</button><button type="button" class="textlink" id="mythAgain">${t('Call it again', '다시 예측')}</button>
${next !== m ? `<button type="button" class="nextMyth" id="mythNext">${t('Next claim', '다음 항목')} ${arrow}</button>` : ''}</div>`;
      const s = stateOf(m);
      const draw = () => {
        for (const b of box.querySelectorAll('[data-key]'))
          b.setAttribute('aria-pressed', String(s[b.dataset.key] === b.dataset.value));
        chart($('mythChart'), m.chart(facts, s));
      };
      for (const b of box.querySelectorAll('[data-key]'))
        b.onclick = () => {
          s[b.dataset.key] = b.dataset.value;
          draw();
        };
      draw();
      $('mythShare').onclick = async () => {
        const b = $('mythShare');
        const url = new URL(location.href);
        url.searchParams.set('lang', lang);
        try {
          await navigator.clipboard.writeText(url.href);
          b.textContent = t('Link copied', '링크를 복사했습니다');
        } catch {
          window.prompt(t('Copy this link', '이 링크를 복사하세요'), url.href);
        }
      };
      $('mythAgain').onclick = () => {
        delete saved[m.id];
        store();
        render(true);
      };
      if ($('mythNext'))
        $('mythNext').onclick = () => {
          current = next;
          render(true);
        };
    }
    if (focus) {
      const h = box.querySelector('h2');
      h.tabIndex = -1;
      h.focus({ preventScroll: true });
      if (box.getBoundingClientRect().top < 0 || box.getBoundingClientRect().top > innerHeight * 0.6)
        box.scrollIntoView({ block: 'start', behavior: 'smooth' });
    }
  }

  // Once every claim is checked, gather the ones the reader called differently, with the article to read next.
  function summary() {
    const box = $('mythSummary');
    const done = myths.every((m) => saved[m.id]);
    box.hidden = !done;
    if (!done) {
      box.innerHTML = '';
      return;
    }
    const judged = myths.filter((m) => ['hit', 'miss'].includes(outcome(m)));
    const missed = myths.filter((m) => outcome(m) === 'miss');
    const skipped = myths.filter((m) => saved[m.id] === 'skip');
    const item = (m) => {
      const [label] = verdicts[m.verdict];
      const mine = guesses.find(([k]) => k === saved[m.id])?.[1];
      return `<li><button type="button" class="textlink" data-open="${m.id}">${esc(m.claim)}</button>
<span>${mine ? t(`You said “${mine}”, the data says “${label}”.`, `내 예측 “${mine}”, 결과 “${label}”`) : t(`The data says “${label}”.`, `결과 “${label}”`)}</span>
${m.notes ? `<a class="textlink" href="${notesRoot}${m.notes}/">Engineering Notes ${t('article', '관련 글')}</a>` : ''}</li>`;
    };
    box.innerHTML = `<h2>${t(`All ${myths.length} claims checked`, `${myths.length}개를 모두 확인했습니다`)}</h2>
<p>${judged.length ? t(`Your calls matched ${judged.length - missed.length} of ${judged.length}.`, `예측 ${judged.length}개 중 ${judged.length - missed.length}개가 결과와 같았습니다.`) : t('You looked at every result without making a call.', '예측 없이 모든 결과를 봤습니다.')}</p>
${missed.length ? `<h3>${t('Where your call differed', '예측과 결과가 달랐던 항목')}</h3><ul>${missed.map(item).join('')}</ul>` : judged.length ? `<p>${t('Every call matched the data.', '모든 예측이 결과와 같았습니다.')}</p>` : ''}
${skipped.length ? `<h3>${t('Checked without a call', '예측 없이 결과만 본 항목')}</h3><ul>${skipped.map(item).join('')}</ul>` : ''}`;
    for (const b of box.querySelectorAll('[data-open]'))
      b.onclick = () => {
        current = myths.find((m) => m.id === b.dataset.open);
        topic = 'all';
        render(true);
      };
  }

  function render(focus = false) {
    if (!visible().includes(current)) current = visible()[0];
    sync();
    score();
    filters();
    list();
    card(focus);
    summary();
  }

  const get = (name) =>
    fetch(new URL('myths/' + name, root)).then((r) => {
      if (!r.ok) throw new Error(r.status);
      return r.json();
    });
  Promise.all([get('facts.json'), get('notes-facts.json')])
    .then(([data, notesRuns]) => {
      facts = { ...data, notesRuns };
      render();
    })
    .catch(() => {
      $('mythCard').textContent = t(
        'Could not load the results. Reload to try again.',
        '결과를 불러오지 못했습니다. 페이지를 새로고침해 주세요.',
      );
    });
};
