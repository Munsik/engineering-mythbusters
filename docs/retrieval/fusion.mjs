// Recombine only the two recorded inputs. The original reranker has no scores
// for candidates introduced by a different RRF setting.
export function fuse(row, constant) {
  const scores = new Map();
  for (const ids of [row.bm25, row.dense])
    ids.forEach((id, i) => scores.set(id, (scores.get(id) || 0) + 1 / (constant + 1 + i)));
  return [...scores.keys()]
    .sort((a, b) => scores.get(b) - scores.get(a) || (a < b ? -1 : 1))
    .slice(0, 50);
}
export function evaluate(rows, topics, c, k) {
  const byId = {},
    ids = Object.keys(rows);
  let misses = 0;
  const stats = Object.fromEntries(
    ['bm25', 'dense', 'hybrid', 'tuned', 'rerank'].map((m) => [
      m,
      { hits: 0, saved: 0, lost: 0, ndcg: 0 },
    ]),
  );
  for (const q of ids) {
    const r = rows[q],
      gold = topics[q].relevant;
    const ideal = gold.reduce((a, _, i) => a + (i < 10 ? 1 / Math.log2(i + 2) : 0), 0);
    const seen = (byId[q] = {});
    for (const [m, s] of Object.entries(stats)) {
      const order = m === 'tuned' ? fuse(r, c) : r[m];
      const first = order.findIndex((id) => gold.includes(id)) + 1;
      seen[m] = first;
      const hit = first > 0 && first <= k;
      s.hits += +hit;
      s.saved += +(hit && !seen.bm25);
      s.lost += +(!hit && seen.bm25 > 0 && seen.bm25 <= k);
      s.ndcg +=
        order
          .slice(0, 10)
          .reduce((v, id, i) => v + (gold.includes(id) ? 1 / Math.log2(i + 2) : 0), 0) /
        ideal /
        ids.length;
    }
    if (!seen.bm25) misses++;
  }
  return { stats, byId, misses };
}
export function mountFusion(rows, topics, names, choose) {
  const { pick: t } = window.labLocale,
    root = document.getElementById('fusion');
  const opts = new URL(location.href).searchParams;
  const depths = [1, 3, 5, 10, 20, 30, 50],
    constants = [1, 5, 10, 20, 60];
  let k = depths.includes(+opts.get('top')) ? +opts.get('top') : 5;
  let c = constants.includes(+opts.get('rrf')) ? +opts.get('rrf') : 5;
  const select = (name, values, v) =>
    `<select id="${name}">${values.map((n) => `<option ${n === v ? 'selected' : ''}>${n}</option>`).join('')}</select>`;
  root.innerHTML = `<div class="heading"><h2>${t('Compare two RRF settings', '순위 상수에 따른 검색 결과 비교')}</h2><button class="textlink" id="fusionCsv">${t('Download CSV', 'CSV 다운로드')}</button></div>
 <p>${t('Keep the original setting of 60 as a baseline. Change the other setting to see how many questions have a relevant paper near the top.', '기존 상수는 60입니다. 비교할 값을 바꾸며 관련 논문이 상위에 나온 질문 수를 확인하세요.')}</p>
 <div class="tune"><label>${t('Top results to check', '확인할 상위 문서 수')} ${select('fusionDepth', depths, k)}</label>
 <label>${t('RRF constant', '순위 상수')} ${select('constant', constants, c)}</label><button class="textlink" id="resetFusion">${t('Restore 60', '기존 상수 60 적용')}</button></div>
 <div id="fusionOutcome" role="status"></div><details class="breakdown"><summary>${t('Full comparison and metrics', '검색 방식별 상세 지표')}</summary><div id="comparison"></div></details><div id="caseRanks"></div>
 <p class="hint">${t('Exploratory replay. Only the selected RRF setting changes. Reranking always uses the original 60. No new latency was measured. This test set was already used to explore these settings.', '비교할 RRF 설정만 다시 계산합니다. 재정렬은 기존 상수 60을 적용한 기록입니다. 같은 평가 데이터로 설정을 살펴본 결과이므로 별도 검증이 필요합니다. 시간은 새로 측정하지 않았습니다.')}</p>`;
  let data;
  const params = (p) => {
    p.set('rrf', c);
    p.set('top', k);
  };
  function draw() {
    data = evaluate(rows, topics, c, k);
    const labels = {
      ...names,
      hybrid: names.hybrid + ' (60)',
      tuned: 'RRF (' + c + ')',
      rerank: names.rerank + ' (60)',
    };
    const { stats, misses } = data;
    const before = stats.hybrid.hits,
      after = stats.tuned.hits;
    const label = t(
      'Questions with evidence in the first ' + k + ' results',
      '상위 ' + k + '개 안에 관련 논문이 나온 질문 수',
    );
    root.querySelector('#fusionOutcome').innerHTML =
      '<p>' +
      label +
      '</p>' +
      [
        [60, before],
        [c, after],
      ]
        .map(
          ([constant, hits], i) =>
            `<div class="fusionBar"><span>${i ? t('Selected', '비교') : t('Original', '기존')} · ${constant}</span><i><b style="width:${hits / 3}%"></b></i><strong>${hits} / 300</strong></div>`,
        )
        .join('') +
      '<p>' +
      t('Change in hits', '적중 질문 수 변화') +
      ' <b>' +
      (after > before ? '+' : '') +
      (after - before) +
      '</b></p>';
    root.querySelector('#comparison').innerHTML =
      `<div class="scroll"><table><thead><tr><th>${t('Method', '검색 방식')}</th><th>${t('Hits', '적중')} @${k} / 300</th><th>${t('Recovered', '누락 중 복구')} @${k} / ${misses}</th><th>${t('Lost vs BM25', 'BM25 대비 놓친 질문')} @${k}</th><th>nDCG@10</th></tr></thead><tbody>${Object.entries(
        stats,
      )
        .map(
          ([m, v]) =>
            `<tr class="${m === 'tuned' ? 'tuned' : ''}"><td>${labels[m]}</td><td>${v.hits}</td><td><span class="bar"><i style="width:${(100 * v.saved) / misses}%"></i></span>${v.saved}</td><td>${v.lost}</td><td>${v.ndcg.toFixed(4)}</td></tr>`,
        )
        .join('')}</tbody></table></div>
  <p class="hint">${t('The recovery column counts only the 36 queries with no labeled paper in the BM25 top 50. A loss means a BM25 hit at the selected cutoff disappeared.', '복구는 BM25 상위 50개에서 관련 논문이 없던 36개 질문만 셉니다. 놓친 질문은 같은 상위 문서 수에서 BM25만 성공하고 해당 방식은 실패한 경우입니다.')}</p>`;
  }
  let active;
  function show(q) {
    active = q;
    const r = data.byId[q],
      candidates = Object.keys(data.byId).filter((id) => {
        const v = data.byId[id];
        return !!(v.tuned && v.tuned <= k) !== !!(v.hybrid && v.hybrid <= k);
      });
    const hit = (rank) => !!rank && rank <= k;
    const gained = candidates.filter((id) => hit(data.byId[id].tuned)).length;
    const lost = candidates.length - gained;
    const effect =
      hit(r.hybrid) === hit(r.tuned)
        ? hit(r.tuned)
          ? t('Both settings include evidence.', '두 설정 모두 관련 논문을 포함합니다.')
          : t('Neither setting includes evidence.', '두 설정 모두 관련 논문이 빠집니다.')
        : hit(r.tuned)
          ? t(
              'The new setting brings evidence into view.',
              '상수를 바꾸자 관련 논문이 포함됐습니다.',
            )
          : t('The new setting drops evidence.', '상수를 바꾸자 관련 논문이 빠졌습니다.');
    const title = window.claimTitle(q, topics[q].text);
    root.querySelector('#caseRanks').innerHTML =
      `<h3>${t('Inspect a query', '질문별 순위 확인')}</h3><p class="focusQuery"></p>
      <div class="rankSummary">${[
        ['BM25', r.bm25],
        [t('Vector', '벡터'), r.dense],
        ['RRF (60)', r.hybrid],
        ['RRF (' + c + ')', r.tuned],
      ]
        .map(
          ([name, pos]) =>
            `<span>${name} <b>${pos ? t('#' + pos, pos + '위') : t('Outside top 50', '50위 밖')}</b></span>`,
        )
        .join('')}</div>
      <p class="reading">${t(`Top ${k} for #${q}. ${effect} Across all 300 questions, ${gained} gained a hit and ${lost} lost one.`, `${q}번 질문에서 상위 ${k}편만 보면 어떨까요? ${effect} 전체 300건에서는 ${gained}건을 새로 찾고 ${lost}건을 놓쳤습니다.`)}</p>
      <p>${t('Questions that gained or lost a hit', '상수에 따라 적중 여부가 달라진 질문')} (${candidates.length})</p>
      <div class="caseLinks">${candidates.map((id) => `<button data-case="${id}" aria-pressed="${q === id}">#${id}</button>`).join(' ')}</div>
      <a class="textlink" href="${window.labLocale.localized('./?id=' + q + '#explorer')}">${t('View the original rankings in 002', '002에서 원래 검색 순위 보기')} →</a>`;
    root.querySelector('.focusQuery').textContent = '#' + q + ' · ' + title;
    for (const b of root.querySelectorAll('[data-case]'))
      b.onclick = () => {
        choose(b.dataset.case);
        root.querySelector('[data-case="' + b.dataset.case + '"]')?.focus({ preventScroll: true });
      };
  }
  function update() {
    c = +root.querySelector('#constant').value;
    k = +root.querySelector('#fusionDepth').value;
    draw();
    show(active);
    const url = new URL(location.href);
    params(url.searchParams);
    url.searchParams.set('view', 'fusion');
    history.replaceState(null, '', url);
  }
  root.querySelector('#fusionCsv').onclick = () => {
    const lines = [
      'query_id,top_k,constant,bm25,dense,rrf60,custom_rrf,rerank60',
      ...Object.entries(data.byId).map(([q, r]) =>
        [q, k, c, ...Object.values(r).map((n) => n || '')].join(','),
      ),
    ];
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([lines.join('\r\n')], { type: 'text/csv' }));
    a.download = 'rrf-' + c + '-top-' + k + '.csv';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 3000);
  };
  root.querySelector('#resetFusion').onclick = () => {
    root.querySelector('#constant').value = 60;
    update();
  };
  root.onchange = update;
  draw();
  return (p, q) => {
    params(p);
    show(q);
  };
}
