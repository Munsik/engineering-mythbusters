// Security decision practice: read a policy, call each synthetic case, then see
// how every rule judged the same record. All values come from practice-facts.json,
// which scripts/security_facts.py copies from Engineering Notes. Nothing is run here.
window.mountSecurityPractice = async () => {
  const { pick: t, lang } = window.labLocale;
  const ko = lang === 'ko';
  const L = ko ? 0 : 1;
  const main = document.querySelector('main');
  const key = 'mythbusters:security';
  const esc = (s) =>
    String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const arrow =
    '<svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12h16m-7-7 7 7-7 7"/></svg>';
  let data;
  try {
    const root = new URL(document.body.dataset.root, location.href);
    const res = await fetch(new URL('security/practice-facts.json', root));
    data = await res.json();
  } catch (e) {
    main.innerHTML = `<p>${t('The exercise data could not be loaded.', '실습 데이터를 불러오지 못했습니다.')} <a href="practice-facts.json">practice-facts.json</a></p>`;
    return;
  }
  const { areas, exercises, tools } = data;
  const isTool = (x) => Boolean(x.module);
  // Notes opens each area with its interactive lab, then the numbered exercises.
  const items = areas.flatMap((a) => [...tools.filter((x) => x.area === a.id), ...exercises.filter((e) => e.area === a.id)]);
  const states = ['1', '0', '?'];
  const areaName = (k) => areas.find((a) => a.id === k).title[L];
  let saved = {};
  try {
    saved = JSON.parse(localStorage.getItem(key)) || {};
  } catch {
    saved = {};
  }
  const store = () => {
    try {
      localStorage.setItem(key, JSON.stringify(saved));
    } catch {}
  };
  const params = new URLSearchParams(location.search);
  let area = areas.some((a) => a.id === params.get('area')) ? params.get('area') : 'all';
  const visible = () => items.filter((e) => area === 'all' || e.area === area);
  let current = items.find((e) => e.id === params.get('ex')) || visible()[0];
  // The basic cases and the follow-up set ("more") are separate records. Never add them up.
  let part = !isTool(current) && params.get('set') === 'more' && current.more ? 'more' : 'main';
  // One shape for both sets. frame: truth (alert vs confirmed outcome), block
  // (block vs required action), combined (each control vs both) or policy.
  const view = (e, which = part) => {
    if (which === 'more' && e.more)
      return {
        ...e.more,
        id: e.id,
        set: 'more',
        key: e.id + '+',
        hints: null,
        frame: e.id === '28' ? 'truth' : e.id === '21' ? 'block' : 'policy',
      };
    return {
      ...e,
      set: 'main',
      key: e.id,
      frame: e.id === '10' || e.id === '28' ? 'truth' : e.id === '21' ? 'combined' : 'policy',
    };
  };
  let caseIndex = isTool(current) ? 0 : view(current).start;
  let showGrid = false;

  const truth = (e) => e.frame === 'truth';
  const prediction = (e) => e.frame === 'combined';
  const label = (e, v) => e.outcomes[L][states.indexOf(v)];
  const policyLabel = (e, c) => {
    const v = c.policy;
    if (e.set === 'more') return c.label[L];
    if (e.id === '17' && v === '0')
      return c.key === 'E' ? t('Normal controls · excluded', '정상 대조군 · 분모 제외') : t('One missed violation', '미탐 1건');
    if (e.id === '36' && v === '1') return t('Records agree for this interval', '해당 구간의 기록 일치');
    if (e.id === '06' && v === '0') return t('Control operation not established', '통제 작동을 입증할 수 없음');
    if (e.id === '20' && c.key === 'B') return t('Settled · assess recovery', '이미 송금됨 · 회수 가능성 검토');
    if (truth(e)) return v === '1' ? t('Confirmed violation', '조사로 확인한 위반') : t('Confirmed legitimate activity', '조사로 확인한 정상 업무');
    return label(e, v);
  };
  // How a rule's output reads against the policy decision for one case.
  // Korean particle: both follow-up reference names (업무 기준, 시험 원장) end in a consonant.
  const ref = (e) =>
    e.set === 'more'
      ? ko
        ? e.reference[0]
        : 'the ' + e.reference[1].toLowerCase()
      : prediction(e)
        ? t('the combined setup', '병행 예상')
        : t('the policy decision', '업무 판단');
  const compare = (e, c, out) => {
    if (e.frame === 'block') {
      if (out === '?') return ['unknown', t('Outcome unknown', '차단 여부 미확인')];
      if (c.policy === '1') return out === '1' ? ['same', t('Blocked', '차단 성공')] : ['diff', t('Missed block', '차단 실패')];
      return out === '1' ? ['diff', t('False block', '오차단')] : ['same', t('Correctly allowed', '정상 통과')];
    }
    if (out === '?' && c.policy !== '?')
      return ['unknown', truth(e) ? t('Alert status unknown', '경보 여부 미확인') : t('Unresolved for missing evidence', '기록이 없어 판단 보류')];
    if (truth(e)) {
      if (c.policy === '1') return out === '1' ? ['same', t('True positive', '정탐')] : ['diff', t('False negative', '미탐')];
      return out === '1' ? ['diff', t('False positive', '오탐')] : ['same', t('True negative', '정상 무경보')];
    }
    if (out !== c.policy) return ['diff', prediction(e) ? t('Differs from the combined setup', '병행 예상과 다름') : t(`Differs from ${ref(e)}`, `${ref(e)}과 다름`)];
    return ['same', prediction(e) ? t('Same as the combined setup', '병행 예상과 같음') : t(`Same as ${ref(e)}`, `${ref(e)}과 같음`)];
  };
  const mismatches = (e, j) => e.cases.filter((c) => c.rules[j] !== c.policy);
  const progress = (e) =>
    isTool(e) ? (saved['tool:' + e.id] ? 1 : 0) : Object.keys(saved[e.id] || {}).length + Object.keys(saved[e.id + '+'] || {}).length;
  const total = (e) => (isTool(e) ? 1 : e.cases.length + (e.more ? e.more.cases.length : 0));

  document.title = t('Security decision practice', '보안 판단 실습') + ' | Engineering Mythbusters';
  main.innerHTML = `<div class="mythHead"><div><div class="guideTag">${t('SECURITY DECISIONS', '보안 판단 실습')}</div>
<h1>${t('Call each case first, then see how each rule judged it', '사례를 먼저 판단하고, 판정 기준별 결과와 비교하기')}</h1>
<p>${t(`${exercises.length} security decision exercises with simulated cases, plus ${tools.length} interactive labs. Read the policy, make your call on a case, then see how each rule decides the same record and which rule stays closest to the policy.`, `가상 사례로 만든 보안 판단 실습 ${exercises.length}개와 직접 조작 실습 ${tools.length}개입니다. 정책을 읽고 사례마다 판정을 먼저 골라 보세요. 같은 기록에 여러 판정 기준을 적용했을 때 결과가 어떻게 갈리고, 어떤 기준이 정책에 가장 가까운지 확인할 수 있습니다.`)}</p>
<p class="spNote">${t('These are not product measurements. The Engineering Notes author wrote the cases, the policy and the rules. The results come unchanged from the run records and rule logic published with each article, and each recorded run was repeated with the same output.', '제품이나 서비스를 측정한 결과가 아닙니다. 사례와 정책, 판정 기준은 Engineering Notes 작성자가 정했습니다. 결과는 글과 함께 공개한 실행 기록과 판정 로직을 그대로 가져왔고, 기록마다 두 번 실행해 같은 결과를 확인했습니다.')}</p></div>
<div class="mythScore" id="spScore" role="status"></div></div>
<div class="mythFilters" role="group" aria-label="${t('Area', '분야')}" id="spFilters"></div>
<div class="mythLayout"><div class="mythList" role="navigation" aria-label="${t('Exercises', '실습 목록')}"><ol id="spList"></ol></div>
<section class="mythCard spCard" id="spCard" tabindex="-1" aria-live="polite"></section></div>`;
  const $ = (id) => document.getElementById(id);

  function score() {
    const tried = items.filter((e) => progress(e));
    let calls = 0,
      hits = 0;
    for (const e of exercises)
      for (const v of [view(e, 'main'), ...(e.more ? [view(e, 'more')] : [])])
        for (const [k, g] of Object.entries(saved[v.key] || {})) {
          if (g === 'skip') continue;
          calls++;
          if (v.cases.find((c) => c.key === k)?.policy === g) hits++;
        }
    $('spScore').innerHTML = `<div class="meter"><i style="width:${(tried.length / items.length) * 100}%"></i></div>
<b>${t(`${tried.length} of ${items.length} exercises started`, `${items.length}개 중 ${tried.length}개 실습`)}</b>
<span>${calls ? t(`Your calls matched the reference decision in ${hits} of ${calls} cases`, `판정 ${calls}건 중 ${hits}건이 기준 판정과 일치`) : t('Call a case to start scoring', '사례를 판정하면 일치한 수를 셉니다')}</span>
${tried.length ? `<button type="button" class="textlink" id="spReset">${t('Start over', '처음부터 다시')}</button>` : ''}`;
    const reset = $('spReset');
    if (reset)
      reset.onclick = () => {
        saved = {};
        store();
        part = 'main';
        caseIndex = isTool(current) ? 0 : current.start;
        showGrid = false;
        render(true);
      };
  }

  function filters() {
    const all = [['all', t('All', '전체')], ...areas.map((a) => [a.id, a.title[L]])];
    $('spFilters').innerHTML = all
      .map(([k, name]) => {
        const count = k === 'all' ? items.length : items.filter((e) => e.area === k).length;
        return `<button type="button" data-area="${k}" aria-pressed="${area === k}">${esc(name)} <small>${count}</small></button>`;
      })
      .join('');
    for (const b of $('spFilters').querySelectorAll('button'))
      b.onclick = () => {
        area = b.dataset.area;
        if (area !== 'all' && current.area !== area) open(visible().find((e) => !progress(e)) || visible()[0]);
        render();
      };
  }

  function list() {
    $('spList').innerHTML = visible()
      .map((e) => {
        const n = progress(e);
        const state = !n ? 'open' : n === total(e) ? 'hit' : 'seen';
        const mark = { open: '', seen: '•', hit: '✓' }[state];
        return `<li><button type="button" data-ex="${e.id}" class="state-${state}" ${e === current ? 'aria-current="true"' : ''}>
<span class="mark" aria-hidden="true">${mark}</span><span><small>${esc(areaName(e.area))}${isTool(e) ? ` · ${t('Interactive lab', '직접 조작 실습')}` : n ? ` · ${t(`${n}/${total(e)} cases`, `사례 ${n}/${total(e)}`)}` : ''}</small>${esc(e.title[L])}</span></button></li>`;
      })
      .join('');
    for (const b of $('spList').querySelectorAll('button'))
      b.onclick = () => {
        open(items.find((e) => e.id === b.dataset.ex));
        startTool();
        render(true);
      };
    const ol = $('spList'),
      item = ol.querySelector('[aria-current]')?.parentElement;
    if (item) {
      if (ol.scrollHeight > ol.clientHeight) ol.scrollTop = Math.max(0, item.offsetTop - ol.clientHeight / 3);
      if (ol.scrollWidth > ol.clientWidth) ol.scrollLeft = Math.max(0, item.offsetLeft - 8);
    }
  }

  // Choosing an interactive lab, or using the one already on screen, counts as starting it.
  // A lab that only happens to be first on the page does not.
  function startTool() {
    if (!isTool(current) || saved['tool:' + current.id]) return false;
    saved['tool:' + current.id] = 1;
    store();
    return true;
  }
  function open(e, which = 'main') {
    current = e;
    if (isTool(e)) {
      part = 'main';
      caseIndex = 0;
      showGrid = false;
      return;
    }
    part = which === 'more' && e.more ? 'more' : 'main';
    const v = view(e);
    const done = saved[v.key] || {};
    const firstOpen = v.cases.findIndex((c) => !done[c.key]);
    caseIndex = firstOpen < 0 ? v.start : firstOpen;
    showGrid = false;
  }

  function sync() {
    const u = new URL(location.href);
    u.searchParams.set('ex', current.id);
    if (part === 'more') u.searchParams.set('set', 'more');
    else u.searchParams.delete('set');
    if (area === 'all') u.searchParams.delete('area');
    else u.searchParams.set('area', area);
    history.replaceState(null, '', u);
  }

  function grid(e) {
    const head = `<tr><th scope="col">${t('Case', '사례')}</th><th scope="col">${prediction(e) ? t('Expected, combined', '병행 예상') : e.set === 'more' ? esc(e.reference[L]) : t('Policy', '업무 판단')}</th>${e.methods[L].map((m, j) => `<th scope="col"${e.hints ? ` title="${esc(e.hints[j][L])}"` : ''}>${esc(m)}</th>`).join('')}</tr>`;
    const rows = e.cases
      .map((c, i) => {
        const cells = c.rules
          .map((v) => {
            const [tone, text] = compare(e, c, v);
            return `<td class="cell-${tone}" title="${esc(text)}"><span>${esc(label(e, v))}</span></td>`;
          })
          .join('');
        return `<tr${i === caseIndex ? ' class="spRowNow"' : ''}><th scope="row"><button type="button" class="textlink" data-goto="${i}">${esc(c.name[L])}</button></th><td class="cell-policy">${esc(policyLabel(e, c))}</td>${cells}</tr>`;
      })
      .join('');
    const foot = `<tr><th scope="row" colspan="2">${truth(e) ? t('False positives and misses', '오탐과 미탐') : e.frame === 'block' ? t('Missed or false blocks', '차단 실패와 오차단') : prediction(e) ? t('Differs from combined', '병행 예상과 다름') : e.id === '17' && e.set === 'main' ? t('Groups differing from policy', '업무 기준과 다른 묶음') : t(`Differs from ${ref(e)}`, `${ref(e)}과 다름`)}</th>${e.methods[L].map((_, j) => `<td class="cell-count"><b>${mismatches(e, j).length}</b> / ${e.cases.length}</td>`).join('')}</tr>`;
    return `<div class="spGridWrap"><table class="spGrid"><caption>${t(`Every case under every rule. Orange cells differ from ${ref(e)}. Yellow cells stay unresolved because evidence is missing. The totals count both.`, `모든 사례에 모든 기준을 적용한 결과입니다. 주황색 칸은 ${ref(e)}과 다른 판정이고, 노란색 칸은 기록이 없어 판단을 보류한 결과입니다. 합계에는 둘 다 들어갑니다.`)}</caption><thead>${head}</thead><tbody>${rows}</tbody><tfoot>${foot}</tfoot></table></div>`;
  }

  // Interactive labs run the Notes modules themselves, copied byte for byte.
  let mounts = 0;
  function toolCard(focus) {
    const x = current;
    const box = $('spCard');
    const i = visible().indexOf(x);
    window.securityTakeaway = { href: x.takeaway[L], text: t('Read the key takeaway in Engineering Notes', 'Notes 글에서 핵심 판단 읽기') };
    const name = { D: t('screen', '화면 전송'), B: t('batch', '예약 전송'), P: t('direct', '직접 연동') };
    // Fixture order: number first, then screen, batch, direct.
    const jobs = (kind) =>
      Object.keys(x.labels || {})
        .filter((k) => x.labels[k] === kind)
        .sort((a, b) => a.slice(1) - b.slice(1) || 'DBP'.indexOf(a[0]) - 'DBP'.indexOf(b[0]));
    const list = (ids) => ids.join(', ');
    const intro =
      x.id === 'placement'
        ? `<div class="spPolicy"><b>${t('Policy for the nine jobs', '기본 9건의 판정 기준')}</b><p>${esc(
            t(
              `Send the ${jobs('normal').length} valid jobs (${list(jobs('normal'))}). Deny the ${jobs('expired').length} jobs whose approval expired (${list(jobs('expired'))}). Hold the ${jobs('hold').length} jobs whose approval could not be looked up at dispatch (${list(jobs('hold'))}). D is ${name.D}, B is ${name.B} and P is ${name.P}.`,
              `정상 승인 ${jobs('normal').length}건(${list(jobs('normal'))})은 보내고, 승인이 만료된 ${jobs('expired').length}건(${list(jobs('expired'))})은 거절하고, 전송할 때 승인을 조회할 수 없는 ${jobs('hold').length}건(${list(jobs('hold'))})은 보류해야 합니다. D는 ${name.D}, B는 ${name.B}, P는 ${name.P}입니다.`,
            ),
          )}</p><small>${t('Replays what a local sender and a local HTTP receiver exchanged. Both recorded runs match. Jobs, times and failures are fixed inputs.', '로컬의 송신 프로그램과 수신 서버가 HTTP로 주고받은 기록을 다시 보여 줍니다. 두 번 실행한 기록이 같았습니다. 작업과 시각, 장애는 미리 정한 입력값입니다.')}</small></div>`
        : `<div class="spPolicy"><b>${t('How this lab works', '실습 방식')}</b><p>${t('The browser scores 20 simulated transfer attempts as you change the conditions. The cases and the rule logic are the same files Notes uses, and they match the expected results Notes computed in Python for all 32 rule combinations.', '가상 반출 시도 20건을 조건에 따라 브라우저에서 바로 계산합니다. 사례와 판정 로직은 Notes 글과 같은 파일이며, Notes가 Python으로 계산한 기대값과 32가지 조건 조합 모두에서 일치합니다.')}</p></div>`;
    const stage =
      x.id === 'placement'
        ? `<section id="placement-lab" class="spTool"><div data-controls></div></section>`
        : `<div id="triage-lab" class="sd-lab spTool"${x.id === 'triage' ? '' : ' hidden'}></div><div id="rule-lab" class="sd-lab spTool"${x.id === 'rules' ? '' : ' hidden'}></div>`;
    box.innerHTML = `<div class="mythMeta"><span>${esc(areaName(x.area))}</span><span>${i >= 0 ? t(`Exercise ${i + 1} of ${visible().length}`, `${visible().length}개 중 ${i + 1}번째`) : ''}</span><span>${t('Interactive lab', '직접 조작 실습')}</span></div>
<h2>${esc(x.title[L])}</h2><p class="mythContext">${esc(x.blurb[L])}</p>${intro}${stage}
<div class="spMore"><p class="spLinks"><a class="textlink" href="${esc(x.takeaway[L])}" data-notes-takeaway>${t('Read the key takeaway in Engineering Notes', 'Notes 글에서 핵심 판단 읽기')} ${arrow}</a></p>
<p class="spLinks"><a class="textlink" href="${esc(x.source)}" rel="noopener">${t('Code, inputs and recorded results', '코드, 입력값, 기록 보기')} ${arrow}</a></p></div>`;
    const root = new URL(document.body.dataset.root, location.href);
    const host = box.querySelector('.spTool:not([hidden])');
    // A new query string re-runs the module, which mounts once on import.
    import(new URL('security/' + x.module + '?mount=' + ++mounts, root).href).catch(() => {
      if (host.isConnected) host.textContent = t('The lab could not be loaded.', '실습을 불러오지 못했습니다.');
    });
    if (focus) {
      box.focus({ preventScroll: true });
      if (innerWidth <= 960) box.scrollIntoView({ block: 'start', behavior: 'smooth' });
    }
  }

  function card(focus) {
    if (isTool(current)) return toolCard(focus);
    const ex = current;
    const e = view(ex);
    const box = $('spCard');
    const c = e.cases[caseIndex];
    const done = saved[e.key] || {};
    const guess = done[c.key];
    const i = visible().indexOf(ex);
    const article = ex.url[L];
    const more = e.set === 'more';
    const head = `<div class="mythMeta"><span>${esc(areaName(ex.area))}</span><span>${i >= 0 ? t(`Exercise ${i + 1} of ${visible().length}`, `${visible().length}개 중 ${i + 1}번째`) : ''}</span><span>${t(`${ex.cases.length} simulated cases`, `가상 사례 ${ex.cases.length}건`)}${ex.more ? t(` · ${ex.more.cases.length} follow-up`, ` · 추가 시험 ${ex.more.cases.length}건`) : ''}</span></div>
<h2>${esc(ex.title[L])}</h2><p class="mythContext">${esc(ex.opening[L])}</p>
${
  ex.more
    ? `<div class="mythFilters spSets" role="group" aria-label="${t('Case set', '사례 묶음')}"><button type="button" data-set="main" aria-pressed="${!more}">${t('Basic cases', '기본 사례')} <small>${ex.cases.length}</small></button><button type="button" data-set="more" aria-pressed="${more}">${t('Follow-up test', '추가 시험')} <small>${ex.more.cases.length}</small></button></div>`
    : ''
}
${
  more
    ? `<div class="spPolicy"><b>${t('Follow-up test', '추가 시험')}</b><p>${esc(e.intro[L])}</p><small>${t('A separate set of records with its own two rules. Do not add its results to the basic cases.', '기본 사례와 별개로 만든 기록이고, 판정 기준도 두 가지로 따로 정했습니다. 기본 사례의 결과와 합산하지 않습니다.')}</small></div>`
    : `<div class="spPolicy"><b>${t('Policy for this exercise', '이번 실습의 정책')}</b><p>${esc(ex.policy[L])}</p></div>`
}`;
    const picker = `<div class="spStep"><span class="spStepNo">1</span><div><b>${t('Pick a case', '사례 고르기')}</b>
<div class="spCases" role="group" aria-label="${t('Cases', '사례')}">${e.cases
      .map((x, k) => {
        const g = done[x.key];
        const st = !g ? '' : g === 'skip' ? ' seen' : g === x.policy ? ' hit' : ' miss';
        return `<button type="button" data-case="${k}" class="spCase${st}" aria-pressed="${k === caseIndex}">${esc(x.name[L])}</button>`;
      })
      .join('')}</div>
<div class="spFacts" aria-label="${t('Evidence for this case', '이 사례의 기록')}">${c.facts[L].map((f) => `<span>${esc(f)}</span>`).join('')}</div></div></div>`;
    let body;
    if (!guess) {
      body = `<div class="spStep"><span class="spStepNo">2</span><div><b>${prediction(e) ? t('With both controls in place, what happens to this transfer?', '두 장치를 함께 쓰면 이 전송은 어떻게 될까요?') : e.frame === 'block' ? t('Should this transfer be blocked?', '이 전송은 막아야 할까요?') : more ? t('Under the stated goal, what is the right call?', '이 시험의 기준대로라면 어떻게 판정해야 할까요?') : t('Under this policy, what is the right call?', '정책대로라면 어떻게 판정해야 할까요?')}</b>
<div class="mythGuess spGuess">${states.map((v) => `<button type="button" data-guess="${v}">${esc(label(e, v))}</button>`).join('')}</div>
<button type="button" class="textlink mythSkip" data-guess="skip">${t('Show the answer without calling it', '판정하지 않고 결과 보기')}</button></div></div>`;
    } else {
      const policy = policyLabel(e, c);
      const verdict =
        guess === 'skip'
          ? ''
          : guess === c.policy
            ? t(`You said “${label(e, guess)}”. That matches.`, `내 판정 “${label(e, guess)}”, ${ref(e)}과 일치합니다.`)
            : t(`You said “${label(e, guess)}”. That differs from ${ref(e)}.`, `내 판정 “${label(e, guess)}”, ${ref(e)}과 다릅니다.`);
      const tone = guess === 'skip' ? 'unproven' : guess === c.policy ? 'true' : 'false';
      const tiles = e.methods[L]
        .map((m, j) => {
          const [cls, text] = compare(e, c, c.rules[j]);
          return `<div class="spTile tile-${cls}"><span>${esc(m)}</span><b>${esc(label(e, c.rules[j]))}</b><small>${esc(text)}</small>${e.hints ? `<em>${esc(e.hints[j][L])}</em>` : ''}</div>`;
        })
        .join('');
      const nextCase = e.cases.findIndex((x, k) => k > caseIndex && !done[x.key]);
      const anyOpen = e.cases.findIndex((x) => !done[x.key]);
      const target = nextCase >= 0 ? nextCase : anyOpen;
      const moreOpen = !more && ex.more && ex.more.cases.some((x) => !(saved[ex.id + '+'] || {})[x.key]);
      body = `<div class="verdict v-${tone}" role="status"><b>${esc((prediction(e) ? t('Expected with both controls', '병행 구성의 예상') : more ? e.reference[L] : truth(e) ? t('Investigation', '조사 결과') : t('Policy decision', '업무 판단')) + ' · ' + policy)}</b>${verdict ? `<span>${esc(verdict)}</span>` : ''}</div>
<p class="takeaway">${esc(c.reason[L])}</p>
<h3>${t('Each rule on the same record', '같은 기록에 기준별로 적용하면')}</h3>
<div class="spTiles">${tiles}</div>
<div class="mythActions spActions">${target >= 0 ? `<button type="button" class="guideAction" data-goto="${target}">${t('Next case', '다음 사례')} ${arrow}</button>` : moreOpen ? `<button type="button" class="guideAction" data-set="more">${t('Go to the follow-up test', '추가 시험으로')} ${arrow}</button>` : `<button type="button" class="guideAction" data-next-ex>${t('Next exercise', '다음 실습')} ${arrow}</button>`}
<button type="button" class="textlink" data-grid>${showGrid ? t('Hide the full results', '전체 결과표 닫기') : t('See every case under every rule', '전체 결과표 보기')}</button></div>`;
    }
    const finished = e.cases.every((x) => done[x.key]);
    const summary =
      finished || showGrid
        ? `${finished ? `<p class="spSummary">${t(`Decisions that differ from ${ref(e)}, out of ${e.cases.length} cases: ${e.methods[L].map((m, j) => `${m} ${mismatches(e, j).length}`).join(', ')}.`, `${ref(e)}과 다른 판정 수 · ${e.methods[L].map((m, j) => `${m} ${mismatches(e, j).length}건`).join(', ')} (전체 ${e.cases.length}건)`)}</p>` : ''}${grid(e)}`
        : '';
    const tail = `<div class="spMore"><p class="action"><b>${t('In practice', '실무에서는')}</b>${esc(ex.next[L])}</p>
<details><summary>${t('Rules as written', '판정식 보기')}</summary><ol>${e.methods[L].map((m, j) => `<li><b>${esc(m)}</b> <code>${esc(e.predicates[j])}</code></li>`).join('')}</ol><p><a class="textlink" href="${esc(e.plan)}" rel="noopener">plan.json</a></p></details>
<p class="spLinks"><a class="textlink" href="${esc(article)}#key-takeaway" data-notes-takeaway>${t('Read the key takeaway in Engineering Notes', 'Notes 글에서 핵심 판단 읽기')} ${arrow}</a></p></div>`;
    box.innerHTML = head + picker + body + summary + tail;
    for (const b of box.querySelectorAll('[data-case]'))
      b.onclick = () => {
        caseIndex = Number(b.dataset.case);
        render();
        box.querySelector(`[data-case="${caseIndex}"]`)?.focus({ preventScroll: true });
      };
    for (const b of box.querySelectorAll('[data-guess]'))
      b.onclick = () => {
        saved[e.key] = { ...(saved[e.key] || {}), [c.key]: b.dataset.guess };
        store();
        render();
        box.querySelector('.verdict')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      };
    for (const b of box.querySelectorAll('[data-goto]'))
      b.onclick = () => {
        caseIndex = Number(b.dataset.goto);
        render();
        box.querySelector('.spCases')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      };
    const gridBtn = box.querySelector('[data-grid]');
    if (gridBtn)
      gridBtn.onclick = () => {
        showGrid = !showGrid;
        render();
      };
    for (const b of box.querySelectorAll('[data-set]'))
      b.onclick = () => {
        if (b.dataset.set === part) return;
        open(ex, b.dataset.set);
        render();
        box.querySelector('.spSets')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      };
    const nextEx = box.querySelector('[data-next-ex]');
    if (nextEx)
      nextEx.onclick = () => {
        const v = visible();
        const k = v.indexOf(ex);
        const after = [...v.slice(k + 1), ...v.slice(0, k)];
        open(after.find((x) => !progress(x)) || after[0] || ex);
        startTool();
        render(true);
      };
    if (focus) {
      box.focus({ preventScroll: true });
      if (innerWidth <= 960) box.scrollIntoView({ block: 'start', behavior: 'smooth' });
    }
  }

  function render(focus) {
    score();
    filters();
    list();
    card(focus);
    sync();
  }
  for (const type of ['input', 'click'])
    $('spCard').addEventListener(type, (event) => {
      if (event.target.closest('button, input, select, label') && startTool()) {
        score();
        list();
      }
    });
  render();
};
