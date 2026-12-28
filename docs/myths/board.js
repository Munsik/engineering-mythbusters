// Myth board: pick a claim, call it, then check the recorded result.
// Controls only re-read facts.json. Nothing here times a new search.
window.mountMythBoard = () => {
  const { pick: t, lang } = window.labLocale;
  const root = new URL(document.body.dataset.root, location.href);
  const main = document.querySelector('main');
  const { topics, myths } = window.mythBoard(t);
  const checks = window.mythChecks ? window.mythChecks(t) : {};
  const key = 'mythbusters:myths';
  const profileKey = 'mythbusters:profile';
  const checkKey = 'mythbusters:checks';
  const envKey = 'mythbusters:env-form';
  const num = (x) => Number(x).toLocaleString(lang === 'ko' ? 'ko-KR' : 'en-US');
  const works = [
    ['search', t('Search service', '검색 서비스')],
    ['rag', t('RAG or support bot', 'RAG·챗봇')],
    ['ingest', t('Log ingest', '로그 수집')],
    ['alerting', t('Alerting', '알림 운영')],
  ];
  const dataLangs = [
    ['ko', t('Korean', '한국어')],
    ['en', t('English', '영어')],
  ];
  const licenses = [
    ['basic', 'Basic'],
    ['enterprise', t('Enterprise or Trial', 'Enterprise·Trial')],
  ];
  const esc = (s) =>
    String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const arrow =
    '<svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12h16m-7-7 7 7-7 7"/></svg>';
  const guesses = [
    ['yes', t('True', '맞다')],
    ['no', t('False', '틀리다')],
    ['depends', t('It depends', '조건에 따라 다르다')],
  ];
  const verdicts = {
    true: [t('Holds up', '맞음'), 'yes'],
    false: [t('Busted', '틀림'), 'no'],
    depends: [t('It depends', '조건에 따라 다름'), 'depends'],
    partly: [t('Partly true', '일부만 맞음'), 'depends'],
    unproven: [t('Not proven', '근거 부족'), null],
  };
  const tags = {
    measured: t('Measured', '측정'),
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
  // The reader's own environment. Each answer only reorders and labels claims; numbers never change.
  const cleanProfile = (p) => ({
    work: (Array.isArray(p.work) ? p.work : String(p.work || '').split(',')).filter((w) => works.some(([k]) => k === w)),
    lang: dataLangs.some(([k]) => k === p.lang) ? p.lang : '',
    license: licenses.some(([k]) => k === p.license) ? p.license : '',
    budget: Number(p.budget) > 0 ? String(Number(p.budget)) : '',
    eps: Number(p.eps) > 0 ? String(Number(p.eps)) : '',
  });
  let profile = cleanProfile({});
  try {
    profile = cleanProfile(JSON.parse(localStorage.getItem(profileKey) || '{}') || {});
  } catch {}
  if (['work', 'data', 'license', 'budget', 'eps'].some((k) => params.has(k)))
    profile = cleanProfile({
      work: params.get('work'),
      lang: params.get('data'),
      license: params.get('license'),
      budget: params.get('budget'),
      eps: params.get('eps'),
    });
  const hasProfile = () => !!(profile.work.length || profile.lang || profile.license || profile.budget || profile.eps);
  const saveProfile = () => {
    try {
      localStorage.setItem(profileKey, JSON.stringify(profile));
    } catch {}
  };
  let checkDone = {};
  try {
    checkDone = JSON.parse(localStorage.getItem(checkKey) || '{}') || {};
  } catch {}
  const optionValues = (m, k) => (m.controls || []).find((c) => c.key === k)?.options.map(([v]) => v) || [];
  // floor: the longest measured value that fits inside the reader's value; exact: only a measured value.
  const snap = (m, cfg, raw) => {
    const vals = optionValues(m, cfg.key).map(Number).filter(Number.isFinite).sort((a, b) => a - b);
    const v = Number(raw);
    const u = (x) => num(x) + (cfg.unit ? ' ' + cfg.unit : '');
    const list = vals.map(u).join(', ');
    if (!Number.isFinite(v) || v <= 0) return { msg: t('Enter a positive number.', '0보다 큰 숫자를 입력해 주세요.') };
    if (cfg.mode === 'exact') {
      if (vals.includes(v)) return { value: String(v), msg: t(`${u(v)}: a measured value.`, `${u(v)}: 측정한 값입니다.`), ok: true };
      return { msg: t(`${u(v)}: not measured, so nothing is estimated for it. Measured values: ${list}.`, `${u(v)}: 측정하지 않은 값이라 추정하지 않습니다. 측정한 값은 ${list}입니다.`) };
    }
    const below = vals.filter((x) => x <= v);
    if (!below.length)
      return { msg: t(`Nothing was measured at or below ${u(v)}. Measured values: ${list}.`, `${u(v)} 이하로는 측정하지 않았습니다. 측정한 값은 ${list}입니다.`) };
    const pickV = below[below.length - 1];
    if (pickV === v) return { value: String(pickV), msg: t(`${u(v)}: a measured value.`, `${u(v)}: 측정한 값입니다.`), ok: true };
    return {
      value: String(pickV),
      ok: true,
      msg:
        v > vals[vals.length - 1]
          ? t(`Nothing above ${u(pickV)} was measured. Showing ${u(pickV)}, which fits inside ${u(v)}.`, `${u(pickV)}보다 큰 값은 측정하지 않았습니다. ${u(v)} 이내인 ${u(pickV)}의 결과를 보여 줍니다.`)
          : t(`${u(v)} itself was not measured. Showing ${u(pickV)}, the largest measured value inside it.`, `${u(v)}는 측정하지 않았습니다. ${u(v)} 이내에서 가장 큰 측정값인 ${u(pickV)}의 결과를 보여 줍니다.`),
    };
  };
  // How a claim's measured conditions line up with the reader's environment.
  const fitOf = (m) => {
    const f = m.fit || {};
    if (!hasProfile()) return { status: 'none', same: [], diffs: [] };
    const same = [],
      diffs = [];
    const relevant = !profile.work.length || (f.work || []).some((w) => profile.work.includes(w));
    if (profile.work.length && relevant)
      same.push(t(`Same kind of work: ${works.filter(([k]) => profile.work.includes(k) && f.work.includes(k)).map(([, l]) => l).join(', ')}`, `같은 업무: ${works.filter(([k]) => profile.work.includes(k) && f.work.includes(k)).map(([, l]) => l).join(', ')}`));
    if (profile.lang && f.lang)
      (f.lang === profile.lang ? same : diffs).push(
        f.lang === 'en' ? t('Measured on English data (SciFact papers)', '영어 데이터(SciFact)로 측정했습니다') : t('Measured on Korean data', '한국어 데이터로 측정했습니다'),
      );
    if (profile.license === 'basic' && f.paid) diffs.push(t('Measured with a feature that Basic does not include', 'Basic에 없는 기능으로 측정했습니다'));
    if (profile.license === 'basic' && f.basic) same.push(t('Measured on Basic too', 'Basic에서도 측정했습니다'));
    if (profile.eps && f.eps) {
      const e = String(Number(profile.eps));
      if (f.eps.includes(e)) same.push(t(`Measured at ${num(e)} EPS`, `${num(e)} EPS에서 측정했습니다`));
      else diffs.push(t(`${num(e)} EPS was not measured (measured: ${f.eps.map((x) => num(x)).join(', ')} EPS)`, `${num(e)} EPS는 측정하지 않았습니다(측정한 값: ${f.eps.map((x) => num(x)).join(', ')} EPS)`));
    }
    if (profile.budget && f.budget) {
      const cfg = (m.mine || []).find((c) => c.from === 'budget');
      const r = cfg && snap(m, cfg, profile.budget);
      if (r && r.ok) same.push(r.msg);
      else if (r) diffs.push(r.msg);
    }
    return { status: !relevant ? 'other' : diffs.length ? 'partial' : 'match', same, diffs };
  };
  const fitRank = { match: 0, partial: 1, none: 1, other: 2 };
  let topic = topics.some(([k]) => k === params.get('topic')) ? params.get('topic') : 'all';
  const visible = () => {
    const v = myths.filter((m) => topic === 'all' || m.topic === topic);
    return hasProfile() ? v.map((m, i) => [m, i]).sort((a, b) => fitRank[fitOf(a[0]).status] - fitRank[fitOf(b[0]).status] || a[1] - b[1]).map(([m]) => m) : v;
  };
  let current =
    myths.find((m) => m.id === params.get('myth')) ||
    visible().find((m) => !saved[m.id]) ||
    visible()[0];
  if (current && topic !== 'all' && current.topic !== topic) topic = 'all';
  const states = {};
  const mineMsg = {};
  const stateOf = (m) => {
    if (states[m.id]) return states[m.id];
    const s = Object.fromEntries((m.controls || []).map((c) => [c.key, c.initial || c.options[0][0]]));
    for (const cfg of m.mine || []) {
      const from = cfg.from && profile[cfg.from];
      if (!from) continue;
      const r = snap(m, cfg, from);
      if (r.value) s[cfg.key] = r.value;
      mineMsg[m.id + ':' + cfg.key] = { v: from, msg: r.msg };
    }
    return (states[m.id] = s);
  };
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
<p>${t('Pick a claim people repeat about Elasticsearch search and operations. Decide whether it holds, then compare your call with recorded runs and open the experiment that produced them.', 'Elasticsearch로 검색 서비스를 만들고 운영하면서 자주 듣는 말을 골라 보세요. 맞는지 먼저 판단하고 측정 결과와 비교한 뒤, 그 결과를 낸 실험으로 바로 이동할 수 있습니다.')}</p></div>
<div class="mythScore" id="mythScore" role="status"></div></div>
<section class="mythEnv" id="mythEnv" aria-label="${t('My environment', '내 환경')}"></section>
<div class="mythFilters" role="group" aria-label="${t('Topic', '주제')}" id="mythFilters"></div>
<div class="mythLayout"><div class="mythList" role="navigation" aria-label="${t('Claims', '항목 목록')}"><ol id="mythList"></ol></div>
<section class="mythCard" id="mythCard" tabindex="-1" aria-live="polite"></section></div>
<section class="mythSummary mythMine" id="mythMine" tabindex="-1" hidden></section>
<section class="mythSummary" id="mythSummary" tabindex="-1" hidden></section>`;
  const $ = (id) => document.getElementById(id);

  function score() {
    const seen = myths.filter((m) => saved[m.id]).length;
    const judged = myths.filter((m) => ['hit', 'miss'].includes(outcome(m)));
    const hits = judged.filter((m) => outcome(m) === 'hit').length;
    $('mythScore').innerHTML = `<div class="meter"><i style="width:${(seen / myths.length) * 100}%"></i></div>
<b>${t(`${seen} of ${myths.length} checked`, `${myths.length}개 중 ${seen}개 확인`)}</b>
<span>${judged.length ? t(`Your calls matched ${hits} of ${judged.length}`, `예측 ${judged.length}개 중 ${hits}개 일치`) : t('Make a call to start scoring', '예측을 고르면 일치한 수를 셉니다')}</span>
${seen === myths.length ? `<button type="button" class="textlink" id="mythJump">${t('See the summary', '결과 요약 보기')}</button>` : ''}
${hasProfile() ? `<button type="button" class="textlink" id="mythMineOpen">${t(`My environment: ${myths.filter((m) => ['match', 'partial'].includes(fitOf(m).status)).length} claims apply`, `내 환경 기준 요약 (${myths.filter((m) => ['match', 'partial'].includes(fitOf(m).status)).length}개 해당)`)}</button>` : ''}
${seen ? `<button type="button" class="textlink" id="mythReset">${t('Start over', '처음부터 다시')}</button>` : ''}`;
    const mineOpen = $('mythMineOpen');
    if (mineOpen)
      mineOpen.onclick = () => {
        mineShown = true;
        mine();
        const box = $('mythMine');
        box.focus({ preventScroll: true });
        box.scrollIntoView({ block: 'start', behavior: 'smooth' });
      };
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

  // A shared claim link opens on the claim itself. The form stays closed after a skip,
  // and stays open in this tab when the reader only switches language or reloads.
  const envMemory = (store, value) => {
    try {
      if (value === undefined) return store().getItem(envKey);
      if (value) store().setItem(envKey, value);
      else store().removeItem(envKey);
    } catch {}
  };
  const tab = () => sessionStorage;
  const browser = () => localStorage;
  const linked = myths.some((m) => m.id === params.get('myth'));
  let envOpen = !hasProfile() && !envMemory(browser) && (!linked || envMemory(tab) === 'open');
  if (envOpen) envMemory(tab, 'open');
  let mineShown = false;
  function env() {
    const box = $('mythEnv');
    const label = (list, k) => list.find(([id]) => id === k)?.[1];
    if (!envOpen) {
      const parts = [
        profile.work.map((w) => label(works, w)).join(', '),
        label(dataLangs, profile.lang),
        label(licenses, profile.license),
        profile.budget && num(profile.budget) + ' ms',
        profile.eps && num(profile.eps) + ' EPS',
      ].filter(Boolean);
      box.className = 'mythEnv closed';
      box.innerHTML = hasProfile()
        ? `<p><b>${t('My environment', '내 환경')}</b><span>${parts.map(esc).join(' · ')}</span></p>
<p class="envNote">${t('Claims that fit come first, and each one shows where its measurement matches yours.', '내 환경에 맞는 항목을 먼저 보여 주고, 항목마다 측정 조건이 내 환경과 어떻게 같고 다른지 표시합니다.')}</p>
<button type="button" class="textlink" id="envEdit">${t('Change', '바꾸기')}</button><button type="button" class="textlink" id="envClear">${t('Clear', '초기화')}</button>`
        : `<p><b>${t('My environment', '내 환경')}</b><span>${t('Not set', '설정 안 함')}</span></p><button type="button" class="textlink" id="envEdit">${t('Set it up', '설정하기')}</button>`;
      $('envEdit').onclick = () => {
        envOpen = true;
        envMemory(browser, null);
        envMemory(tab, 'open');
        env();
        box.querySelector('button, input')?.focus();
      };
      if ($('envClear'))
        $('envClear').onclick = () => {
          profile = cleanProfile({});
          saveProfile();
          for (const k in states) delete states[k];
          mineShown = false;
          render();
        };
      return;
    }
    const draft = { ...profile, work: [...profile.work] };
    const group = (name, list, multi) =>
      `<div class="envRow"><span>${name}</span><div class="options" role="group" aria-label="${esc(name)}">${list
        .map(([k, l]) => `<button type="button" data-prof="${multi ? 'work' : name === t('Data language', '데이터 언어') ? 'lang' : 'license'}" data-v="${k}">${l}</button>`)
        .join('')}</div></div>`;
    box.className = 'mythEnv open';
    box.innerHTML = `<h2>${t('Start from your own environment', '내 환경 설정')}</h2>
<p class="envNote">${t('Answer what you know and skip the rest. Claims that fit you move to the front and each one says whether it was measured under your conditions. The numbers themselves never change: nothing is estimated beyond what was measured.', '아는 항목만 고르고 나머지는 건너뛰어도 됩니다. 내 환경에 맞는 항목이 앞으로 오고, 항목마다 내 조건과 같은 조건에서 측정했는지 알려 줍니다. 수치 자체는 바뀌지 않으며, 측정하지 않은 조건을 추정하지도 않습니다.')}</p>
${group(t('What I run (pick any)', '담당 업무 (복수 선택)'), works, true)}
${group(t('Data language', '데이터 언어'), dataLangs)}
${group(t('License', '라이선스'), licenses)}
<div class="envRow"><label for="envBudget">${t('Search latency budget (ms)', '목표 검색 응답 시간(ms)')}</label><input id="envBudget" type="number" min="1" inputmode="numeric" placeholder="50" value="${esc(draft.budget)}"></div>
<div class="envRow"><label for="envEps">${t('Peak ingest rate (events per second)', '최대 수집량(EPS, 초당 이벤트 수)')}</label><input id="envEps" type="number" min="1" inputmode="numeric" placeholder="8000" value="${esc(draft.eps)}"></div>
<p class="envNote">${t('Saved only in this browser.', '이 브라우저에만 저장됩니다.')}</p>
<div class="envActions"><button type="button" class="guideAction" id="envApply">${t('Show claims for my environment', '내 환경 기준으로 보기')}</button>
${hasProfile() ? `<button type="button" class="textlink" id="envCancel">${t('Cancel', '취소')}</button>` : `<button type="button" class="textlink" id="envSkip">${t('Skip for now', '지금은 건너뛰기')}</button>`}</div>`;
    const paint = () => {
      for (const b of box.querySelectorAll('[data-prof]')) {
        const k = b.dataset.prof;
        b.setAttribute('aria-pressed', String(k === 'work' ? draft.work.includes(b.dataset.v) : draft[k] === b.dataset.v));
      }
    };
    for (const b of box.querySelectorAll('[data-prof]'))
      b.onclick = () => {
        const k = b.dataset.prof,
          v = b.dataset.v;
        if (k === 'work') draft.work = draft.work.includes(v) ? draft.work.filter((x) => x !== v) : [...draft.work, v];
        else draft[k] = draft[k] === v ? '' : v;
        paint();
      };
    paint();
    $('envApply').onclick = () => {
      draft.budget = $('envBudget').value;
      draft.eps = $('envEps').value;
      profile = cleanProfile(draft);
      saveProfile();
      for (const k in states) delete states[k];
      envOpen = false;
      envMemory(tab, null);
      if (hasProfile()) current = visible().find((m) => !saved[m.id]) || visible()[0];
      render(true);
    };
    const close = $('envCancel') || $('envSkip');
    close.onclick = () => {
      envOpen = false;
      envMemory(tab, null);
      if (!hasProfile()) envMemory(browser, 'skipped');
      env();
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
        const fit = fitOf(m).status;
        const badge = { match: t('My conditions', '내 조건'), partial: t('Some conditions differ', '조건 일부 다름'), other: t('Outside my work', '내 업무와 무관') }[fit];
        return `<li><button type="button" data-myth="${m.id}" class="state-${o} fit-${fit}" ${m === current ? 'aria-current="true"' : ''}>
<span class="mark" aria-hidden="true">${marks[o][0]}</span><span><small>${topicName(m.topic)}${badge ? ` · <em>${badge}</em>` : ''}${checkDone[m.id] ? ` · ${t('checked on my cluster', '내 클러스터에서 확인함')}` : ''}</small>${esc(m.claim)}</span>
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

  function fitBox(m) {
    const f = fitOf(m);
    if (f.status === 'none') return '';
    const head = {
      match: t('Measured under conditions like yours', '내 환경과 같은 조건에서 측정'),
      partial: t('Some measured conditions differ from yours', '측정 조건 일부가 내 환경과 다름'),
      other: t('Outside the work you picked', '선택한 업무와 관련이 적은 항목'),
    }[f.status];
    const items = [...f.diffs.map((x) => ['diff', x]), ...f.same.map((x) => ['same', x])];
    return `<div class="fitBox fit-${f.status}"><b>${head}</b>${items.length ? `<ul>${items.map(([k, x]) => `<li class="${k}">${esc(x)}</li>`).join('')}</ul>` : ''}</div>`;
  }

  // Values pasted into a check stay in memory for this page only and are never stored or sent.
  const pasted = {};
  function checkBlock(m) {
    const c = checks[m.id];
    if (!c) return '';
    const v = (pasted[m.id] ??= {});
    const field = (i) =>
      i.rows
        ? `<label>${esc(i.label)}<textarea data-in="${i.id}" rows="${i.rows}" spellcheck="false" placeholder="${esc(i.placeholder || '')}">${esc(v[i.id] || '')}</textarea></label>`
        : `<label>${esc(i.label)}<input data-in="${i.id}" type="text" inputmode="decimal" placeholder="${esc(i.placeholder || '')}" value="${esc(v[i.id] || '')}"></label>`;
    return `<details class="mythCheck" id="mythCheck"${v.__open ? ' open' : ''}><summary>${t('Check it on my cluster', '내 클러스터로 확인')}</summary>
<p class="envNote">${t('Run these on your own cluster and paste what comes back. The comparison runs in this browser; nothing you paste is stored or sent.', '내 클러스터에서 아래 요청을 실행하고 응답을 붙여 넣으세요. 비교는 이 브라우저 안에서만 하며, 붙여 넣은 내용은 저장하거나 전송하지 않습니다.')}</p>
${c.word ? `<label class="word">${t('Word to analyze', '분석할 단어')}<input data-word type="text" value="${esc(v.__word || (lang === 'ko' ? '휴대폰케이스' : '휴대폰케이스'))}"></label>` : ''}
${(c.steps || []).length ? `<ol class="steps">${c.steps.map(([label, code], i) => `<li><span>${esc(label)}</span><pre><code data-code="${i}">${esc(c.word ? code.replace('<word>', v.__word || '휴대폰케이스') : code)}</code></pre><button type="button" class="textlink" data-copy="${i}">${t('Copy', '복사')}</button></li>`).join('')}</ol>` : ''}
${c.hint ? `<p class="envNote">${esc(c.hint)}</p>` : ''}
<div class="checkInputs">${c.inputs.map(field).join('')}</div>
<button type="button" class="nextMyth" id="checkRun">${t('Compare', '비교하기')}</button>
<div class="checkOut" id="checkOut" role="status" aria-live="polite"></div></details>`;
  }
  function wireCheck(m, box) {
    const c = checks[m.id];
    const d = box.querySelector('#mythCheck');
    if (!c || !d) return;
    const v = pasted[m.id];
    d.ontoggle = () => (v.__open = d.open);
    for (const el of d.querySelectorAll('[data-in]')) el.oninput = () => (v[el.dataset.in] = el.value);
    const word = d.querySelector('[data-word]');
    if (word)
      word.oninput = () => {
        v.__word = word.value;
        d.querySelectorAll('[data-code]').forEach((el) => (el.textContent = c.steps[el.dataset.code][1].replace('<word>', word.value || '<word>')));
      };
    for (const b of d.querySelectorAll('[data-copy]'))
      b.onclick = async () => {
        const text = d.querySelector(`[data-code="${b.dataset.copy}"]`).textContent;
        try {
          await navigator.clipboard.writeText(text);
          b.textContent = t('Copied', '복사했습니다');
        } catch {
          window.prompt(t('Copy this request', '이 요청을 복사하세요'), text);
        }
      };
    d.querySelector('#checkRun').onclick = () => {
      const out = d.querySelector('#checkOut');
      try {
        const r = c.run(v);
        out.className = 'checkOut tone-' + (r.tone || 'info');
        out.innerHTML = `${r.table ? `<table><thead><tr>${r.table.head.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${r.table.rows.map((row) => `<tr>${row.map((x) => `<td>${esc(x)}</td>`).join('')}</tr>`).join('')}</tbody></table>` : ''}
<ul>${(r.lines || []).map((x) => `<li>${esc(x)}</li>`).join('')}</ul>${r.ours ? `<p class="ours"><b>${t('Published result', '공개된 측정 결과')}</b>${esc(r.ours.replace(/^(Published run|Published replay|공개된 측정 결과|공개된 재계산 결과): /, ''))}</p>` : ''}
<p class="envNote">${t('This compares your run with the published one side by side. It is not a sizing or tuning recommendation.', '내 결과와 공개된 측정 결과를 나란히 비교한 것일 뿐, 사이징이나 튜닝 권장 사항은 아닙니다.')}</p>`;
        checkDone[m.id] = r.tone || 'info';
        try {
          localStorage.setItem(checkKey, JSON.stringify(checkDone));
        } catch {}
        list();
        if (mineShown) mine();
      } catch (e) {
        out.className = 'checkOut tone-error';
        out.textContent = e.message;
      }
    };
  }

  // What applies to the reader's environment, gathered in one place they can copy.
  function mine() {
    const box = $('mythMine');
    box.hidden = !(mineShown && hasProfile());
    if (box.hidden) {
      box.innerHTML = '';
      return;
    }
    const rows = myths.filter((m) => ['match', 'partial'].includes(fitOf(m).status));
    const item = (m) => {
      const f = fitOf(m);
      const [label] = saved[m.id] ? verdicts[m.verdict] : [t('Not checked yet', '아직 확인 안 함')];
      return `<li><button type="button" class="textlink" data-open="${m.id}">${esc(m.claim)}</button>
<span>${esc(label)}${f.diffs.length ? ' · ' + esc(f.diffs.join(' · ')) : ''}${checkDone[m.id] ? ' · ' + t('checked on my cluster', '내 클러스터에서 확인함') : ''}</span>
${saved[m.id] && m.action ? `<span class="act">${esc(m.action)}</span>` : ''}</li>`;
    };
    const opened = rows.filter((m) => saved[m.id]).length;
    box.innerHTML = `<h2>${t('For my environment', '내 환경 기준 요약')}</h2>
<p>${t(`${rows.length} claims apply to your environment, and you have opened ${opened}. Recommendations appear once you open a claim.`, `내 환경에 해당하는 항목은 ${rows.length}개이고, 그중 ${opened}개의 결과를 확인했습니다. 실무 권장 사항은 결과를 확인한 항목에만 표시합니다.`)}</p>
<ul>${rows.map(item).join('')}</ul>
<div class="mythActions"><button type="button" class="textlink" id="mineCopy">${t('Copy as a checklist', '체크리스트로 복사')}</button></div>`;
    for (const b of box.querySelectorAll('[data-open]'))
      b.onclick = () => {
        current = myths.find((m) => m.id === b.dataset.open);
        topic = 'all';
        render(true);
      };
    $('mineCopy').onclick = async () => {
      const text = rows
        .map((m) => {
          const head = `- [${saved[m.id] ? 'x' : ' '}] ${m.claim}`;
          const lines = [];
          if (saved[m.id]) lines.push(`  ${t('Result', '결과')}: ${verdicts[m.verdict][0]}`);
          if (saved[m.id] && m.action) lines.push(`  ${t('In practice', '실무에서는')}: ${m.action}`);
          const f = fitOf(m);
          if (f.diffs.length) lines.push(`  ${t('Differs from my setup', '내 환경과 다른 점')}: ${f.diffs.join('; ')}`);
          return [head, ...lines].join('\n');
        })
        .join('\n');
      const b = $('mineCopy');
      try {
        await navigator.clipboard.writeText(text);
        b.textContent = t('Copied', '복사했습니다');
      } catch {
        window.prompt(t('Copy this checklist', '이 체크리스트를 복사하세요'), text);
      }
    };
  }

  let facts;
  function card(focus) {
    const m = current;
    stateOf(m);
    const box = $('mythCard');
    const i = visible().indexOf(m);
    const guess = saved[m.id];
    const head = `<div class="mythMeta"><span>${topicName(m.topic)}</span><span>${t(`Claim ${i + 1} of ${visible().length}`, `${visible().length}개 중 ${i + 1}번째`)}</span>${m.version ? `<span class="ver">${esc(m.version)}</span>` : ''}</div>
<h2>${esc(m.claim)}</h2><p class="mythContext">${esc(m.context)}</p>${fitBox(m)}`;
    if (!guess) {
      box.innerHTML = `${head}<p class="mythAsk">${t('Does it hold? Make your call first.', '이 말, 맞을까요? 먼저 골라 보세요.')}</p>
<div class="mythGuess">${guesses.map(([k, label]) => `<button type="button" data-guess="${k}">${label}</button>`).join('')}</div>
<button type="button" class="textlink mythSkip" data-guess="skip">${t('Show the result without guessing', '예측하지 않고 결과 보기')}</button>`;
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
            ? t(`You said “${mine}”. This data cannot settle it either way.`, `내 예측은 “${mine}”였습니다. 이 데이터로는 어느 쪽인지 확정할 수 없습니다.`)
            : o === 'hit'
              ? t(`You said “${mine}”. Your call matches.`, `내 예측 “${mine}”, 결과와 일치합니다.`)
              : t(`You said “${mine}”. The data points elsewhere.`, `내 예측 “${mine}”, 결과와 다릅니다.`);
      const lab = new URL(m.route, root);
      const external = lab.origin !== root.origin;
      if (!external) lab.searchParams.set('lang', lang);
      const next = nextMyth();
      const sample = m.sample
        ? `<small class="sample${m.sample.small ? ' small' : ''}"${m.sample.small ? ` title="${esc(t('A small sample. Read it as one case, not a general rule.', '표본이 작습니다. 일반적인 결론이 아니라 하나의 사례로 봐 주세요.'))}"` : ''}>${t('Sample', '표본')}: ${esc(m.sample.text)}${m.sample.small ? ' · ' + t('small', '작은 표본') : ''}</small>`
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
${(m.mine || [])
        .map((cfg) => {
          const st = mineMsg[m.id + ':' + cfg.key];
          return `<div class="mine"><label for="mine-${cfg.key}">${esc(cfg.label)}${cfg.unit ? ` (${cfg.unit})` : ''}</label><input id="mine-${cfg.key}" data-mine="${cfg.key}" type="number" min="1" inputmode="numeric" value="${esc(st?.v || '')}"><button type="button" class="textlink" data-mine-go="${cfg.key}">${t('Show the measured result', '측정 결과 보기')}</button>${st ? `<small role="status">${esc(st.msg)}</small>` : ''}</div>`;
        })
        .join('')}
<div class="mythChart" id="mythChart"></div>
<h3>${t('Why', '왜 그럴까요')}</h3>
<ul class="why">${m.why(facts).map(([k, text]) => `<li><span class="tag tag-${k}">${tags[k]}</span>${esc(text)}</li>`).join('')}</ul>
<p class="scope"><b>${t('Measured under', '측정 조건')}</b>${esc(m.scope)}</p>
${checkBlock(m)}
<div class="mythActions"><a class="guideAction" href="${lab.href}">${external ? t('Recorded run and how to repeat it', '측정 기록과 재현 방법') : t('Open the lab', '실험에서 직접 확인')} ${arrow}</a>
${(m.evidence || []).map(([href, label]) => `<a class="textlink" href="${esc(href)}">${esc(label)}</a>`).join('')}
${m.notes ? `<a class="textlink" href="${notesRoot}${m.notes}/">Engineering Notes ${t('article', '관련 글')}</a>` : ''}
<span class="spacer"></span><button type="button" class="textlink" id="mythShare">${t('Copy link', '링크 복사')}</button><button type="button" class="textlink" id="mythAgain">${t('Call it again', '다시 예측하기')}</button>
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
      for (const b of box.querySelectorAll('[data-mine-go]')) {
        const k = b.dataset.mineGo;
        const input = box.querySelector(`[data-mine="${k}"]`);
        const go = () => {
          const cfg = m.mine.find((c) => c.key === k);
          const r = snap(m, cfg, input.value);
          mineMsg[m.id + ':' + k] = { v: input.value, msg: r.msg };
          if (r.value) s[k] = r.value;
          draw();
          let out = b.nextElementSibling;
          if (!out || out.tagName !== 'SMALL') {
            out = document.createElement('small');
            out.setAttribute('role', 'status');
            b.after(out);
          }
          out.textContent = r.msg;
        };
        b.onclick = go;
        input.onkeydown = (e) => {
          if (e.key === 'Enter') go();
        };
      }
      wireCheck(m, box);
      $('mythShare').onclick = async () => {
        const b = $('mythShare');
        const url = new URL(location.href);
        url.searchParams.set('lang', lang);
        if (hasProfile()) {
          if (profile.work.length) url.searchParams.set('work', profile.work.join(','));
          for (const [k, p] of [['data', 'lang'], ['license', 'license'], ['budget', 'budget'], ['eps', 'eps']]) if (profile[p]) url.searchParams.set(k, profile[p]);
        }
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
    box.innerHTML = `<h2>${t(`All ${myths.length} claims checked`, `${myths.length}개 항목을 모두 확인했습니다`)}</h2>
<p>${judged.length ? t(`Your calls matched ${judged.length - missed.length} of ${judged.length}.`, `예측 ${judged.length}개 중 ${judged.length - missed.length}개가 결과와 같았습니다.`) : t('You looked at every result without making a call.', '예측하지 않고 모든 결과를 확인했습니다.')}</p>
${missed.length ? `<h3>${t('Where your call differed', '예측과 결과가 달랐던 항목')}</h3><ul>${missed.map(item).join('')}</ul>` : judged.length ? `<p>${t('Every call matched the data.', '모든 예측이 결과와 일치했습니다.')}</p>` : ''}
${skipped.length ? `<h3>${t('Checked without a call', '예측하지 않고 결과만 본 항목')}</h3><ul>${skipped.map(item).join('')}</ul>` : ''}`;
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
    env();
    score();
    filters();
    list();
    card(focus);
    mine();
    summary();
  }

  // The native fragment jump can run while the list above the card is empty.
  // Correct that jump once, after layout, unless the reader has taken over.
  const arrival = new AbortController();
  if (linked && location.hash === '#mythCard' && performance.getEntriesByType('navigation')[0]?.type === 'navigate') {
    for (const event of ['wheel', 'touchstart', 'pointerdown', 'keydown', 'hashchange', 'pagehide'])
      window.addEventListener(event, () => arrival.abort(), { passive: true, capture: true, signal: arrival.signal });
  } else {
    arrival.abort();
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
      if (arrival.signal.aborted) return;
      document.fonts.ready.then(() => {
        requestAnimationFrame(() => {
          if (!arrival.signal.aborted && current.id === params.get('myth') && location.hash === '#mythCard')
            $('mythCard').scrollIntoView({ block: 'start', behavior: 'instant' });
          arrival.abort();
        });
      });
    })
    .catch(() => {
      arrival.abort();
      $('mythCard').textContent = t(
        'Could not load the results. Reload to try again.',
        '결과를 불러오지 못했습니다. 페이지를 새로고침해 주세요.',
      );
    });
};
