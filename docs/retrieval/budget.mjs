// Analyze the published end-to-end measurements. K only changes which results we inspect.
export function evaluateBudget(rows, topics, k, limit) {
  const methods = ['bm25', 'dense', 'hybrid', 'rerank'];
  const results = methods.map((method) => {
    const hits = [],
      late = [],
      onTime = [],
      times = [];
    for (const [q, row] of Object.entries(rows)) {
      const ms = row.ms[method];
      const hit = row[method].slice(0, k).some((d) => topics[q].relevant.includes(d));
      times.push(ms);
      if (hit) hits.push(q);
      if (ms > limit) late.push(q);
      else if (hit) onTime.push(q);
    }
    times.sort((a, b) => a - b);
    const p95 = times[Math.ceil(times.length * 0.95) - 1];
    return { method, hits, late, onTime, p95, fits: p95 <= limit };
  });
  const best = results
    .filter((x) => x.fits)
    .sort((a, b) => b.onTime.length - a.onTime.length || a.p95 - b.p95)[0];
  return { results, best };
}

export function mountBudget(rows, topics, names, inspect) {
  const { pick: t } = window.labLocale;
  const el = document.getElementById('scenario');
  const params = new URLSearchParams(location.search);
  const depths = [1, 3, 5, 10, 20, 50];
  let k = depths.includes(+params.get('k')) ? +params.get('k') : 5;
  let ms = Number(params.get('ms') || 10);
  if (!Number.isInteger(ms) || ms < 1 || ms > 1000) ms = 10;
  el.innerHTML = `<div class="heading"><h2>${t('Choose a deadline and a result count', '목표 응답 시간과 문서 수 설정')}</h2>
 <button id="auditCSV" class="textlink">${t('Export 300 queries ↓', '쿼리 300개 CSV ↓')}</button></div>
 <p>${t('Set how many papers your RAG system passes to the model and how much time retrieval can take.', 'RAG에서 모델에 넘길 논문 수와, 검색에 허용할 응답 시간을 정하세요.')}</p>
 <div class="controls">
 <label>${t('Top results to check', '확인할 상위 문서 수')} <select id="depthK">${depths.map((n) => '<option value="' + n + '">Top ' + n + '</option>').join('')}</select></label>
 <label>${t('Retrieval budget', '목표 검색 응답 시간')} <input type="number" min="1" max="1000" required step="1" id="targetMs"> ms</label>
 <div class="presets">${[5, 10, 20, 550].map((n) => '<button data-ms="' + n + '">' + n + ' ms</button>').join('')}</div></div>
 <div id="decision" role="status"></div><p class="reading" id="deadlineReading"></p>
 <div id="impact"></div>
 <p class="hint">${t('Each bar counts queries with at least one labeled paper in the top K within the deadline. Select the count to see which queries exceeded the time limit. Changing K only changes the cutoff. All times include the full recorded search and exclude answer generation.', '막대는 상위 K개 안에 관련 논문이 하나 이상 있고 목표 시간도 지킨 쿼리 수입니다. 목표 초과 건수를 누르면 해당 쿼리를 볼 수 있습니다. K를 바꾸면 결과를 보는 범위만 바뀝니다. 응답 시간은 검색 전 과정을 측정한 값이며, 답변 생성 시간은 뺐습니다.')}</p>`;
  const depth = el.querySelector('#depthK'),
    target = el.querySelector('#targetMs');
  depth.value = k;
  target.value = ms;
  function sync() {
    const url = new URL(location.href);
    url.searchParams.set('view', 'scenario');
    url.searchParams.set('ms', ms);
    url.searchParams.set('k', k);
    history.replaceState(null, '', url);
  }
  function refresh() {
    const { results, best } = evaluateBudget(rows, topics, k, ms);
    const count = Object.keys(rows).length;
    el.querySelectorAll('[data-ms]').forEach((b) =>
      b.setAttribute('aria-pressed', String(+b.dataset.ms === ms)),
    );
    const hybrid = results.find((r) => r.method === 'hybrid');
    const found = hybrid.hits.length,
      timely = hybrid.onTime.length;
    const timing =
      found === timely
        ? t(
            `All ${timely} finished within ${ms} ms.`,
            `${timely}건 모두 ${ms}ms 안에 도착했습니다.`,
          )
        : t(
            `${found - timely} took longer than ${ms} ms, leaving ${timely} on time.`,
            `그중 ${found - timely}건은 ${ms}ms를 넘겨, ${timely}건만 목표 시간 안에 도착했습니다.`,
          );
    el.querySelector('#deadlineReading').textContent = t(
      `Hybrid (RRF 60) found evidence in the first ${k} results for ${found} queries. ${timing} The p95 is the time by which 95% of all searches finished.`,
      `하이브리드(RRF, rank_constant 60)는 쿼리 ${found}개에서 상위 ${k}개 안에 관련 논문을 찾았습니다. ${timing} p95는 전체 검색의 95%가 끝나는 시간입니다.`,
    );
    el.querySelector('#decision').textContent = best
      ? t(
          'In this run, ' +
            names[best.method] +
            ' delivered evidence on time for ' +
            best.onTime.length +
            ' of ' +
            count +
            ' queries. We count methods that met the p95 target and break ties by lower p95.',
          '이번 측정에서 ' +
            names[best.method] +
            ' 방식이 p95 목표를 지켰고, 쿼리 ' +
            count +
            '개 중 ' +
            best.onTime.length +
            '개에서 목표 시간 안에 관련 논문을 찾았습니다. 건수가 같으면 p95가 더 낮은 방식을 고릅니다.',
        )
      : t('No recorded method met this p95 budget.', '이 p95 목표를 지킨 검색 방식이 없습니다.');
    const impact = el.querySelector('#impact');
    impact.innerHTML = results
      .map(
        (x) =>
          `<div class="impactRow ${best === x ? 'best' : ''}"><strong>${names[x.method]}</strong><div class="impactBar" title="${x.onTime.length} / ${count}"><i style="width:${(100 * x.onTime.length) / count}%"></i></div><b>${x.onTime.length} / ${count}</b><span>${t('All hits ', '전체 Hits ')}${x.hits.length}</span><span class="${x.fits ? 'good' : 'bad'}">p95 ${x.p95.toFixed(1)} ms ${x.fits ? '✓' : '×'}</span><button class="textlink" data-over="${x.method}" ${x.late.length ? '' : 'disabled'}>${t('Late ', '목표 초과 ')}${x.late.length}${x.late.length ? ' ↗' : ''}</button></div>`,
      )
      .join('');
    for (const x of results) {
      const btn = impact.querySelector('[data-over="' + x.method + '"]');
      btn.setAttribute('aria-label', names[x.method] + ' · ' + btn.textContent);
      btn.onclick = () => inspect(x.method, x.late);
    }
    el.querySelector('#auditCSV').onclick = () => {
      const header = [
        'query_id',
        'top_k',
        'budget_ms',
        ...results.flatMap(({ method: m }) => [m + '_ms', m + '_hit', m + '_hit_in_time']),
      ];
      const lines = Object.entries(rows).map(([id, row]) => [
        id,
        k,
        ms,
        ...results.flatMap((x) => [row.ms[x.method], +x.hits.includes(id), +x.onTime.includes(id)]),
      ]);
      const a = document.createElement('a');
      a.href = URL.createObjectURL(
        new Blob([[header, ...lines].map((r) => r.join(',')).join('\r\n') + '\r\n'], {
          type: 'text/csv',
        }),
      );
      a.download = 'scifact-k' + k + '-' + ms + 'ms.csv';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 3000);
    };
  }
  function update() {
    const invalid = !target.validity.valid;
    target.setAttribute('aria-invalid', String(invalid));
    if (invalid) {
      el.querySelector('#deadlineReading').textContent = '';
      el.querySelector('#decision').textContent = t(
        'Enter a whole number from 1 to 1,000 ms.',
        '1~1,000ms 사이의 정수를 입력하세요.',
      );
      el.querySelector('#impact').replaceChildren();
      el.querySelector('#auditCSV').disabled = true;
      return;
    }
    el.querySelector('#auditCSV').disabled = false;
    ms = +target.value;
    k = +depth.value;
    refresh();
    sync();
  }
  depth.onchange = update;
  target.oninput = update;
  target.onblur = () => {
    if (!target.validity.valid) {
      target.value = ms;
      update();
    }
  };
  for (const b of el.querySelectorAll('[data-ms]'))
    b.onclick = () => {
      target.value = b.dataset.ms;
      update();
    };
  refresh();
  return (p) => {
    p.set('ms', ms);
    p.set('k', k);
  };
}
