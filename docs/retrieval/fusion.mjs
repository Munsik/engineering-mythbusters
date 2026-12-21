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
  root.innerHTML = `<div class="heading"><h2>${t('Compare two RRF settings', 'RRF rank_constant 값별 결과 비교')}</h2><button class="textlink" id="fusionCsv">${t('Download CSV', 'CSV 다운로드')}</button></div>
 <p>${t('The original search used a constant of 60. Compare it with the value you select.', '처음 실험에 쓴 rank_constant 60과 지금 고른 값을 비교합니다.')}</p>
 <div class="tune"><label>${t('Top results to check', '확인할 상위 문서 수')} ${select('fusionDepth', depths, k)}</label>
 <label>${t('RRF constant', 'rank_constant')} ${select('constant', constants, c)}</label><button class="textlink" id="resetFusion">${t('Restore 60', '기본값 60으로 되돌리기')}</button></div>
 <div id="fusionOutcome" role="status"></div><details class="breakdown"><summary>${t('Full comparison and metrics', '검색 방식별 상세 지표')}</summary><div id="comparison"></div></details><div id="caseRanks"></div>
 <p class="hint">${t('Exploratory replay. Only the selected RRF setting changes. Reranking always uses the original 60. No new latency was measured. This test set was already used to explore these settings.', '고른 RRF 설정만 다시 계산합니다. Reranking 결과는 기존 rank_constant 60으로 측정한 기록입니다. 같은 평가 데이터로 설정을 탐색한 결과이므로 별도 데이터로 검증해야 합니다. 응답 시간은 새로 측정하지 않았습니다.')}</p>`;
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
      '상위 ' + k + '개 안에 관련 논문이 나온 쿼리 수',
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
            `<div class="fusionBar"><span>${i ? t('Selected', '선택') : t('Original', '기존')} · ${constant}</span><i><b style="width:${hits / 3}%"></b></i><strong>${hits} / 300</strong></div>`,
        )
        .join('') +
      '<p>' +
      t('Change in hits', 'Hits 변화') +
      ' <b>' +
      (after > before ? '+' : '') +
      (after - before) +
      '</b></p>';
    root.querySelector('#comparison').innerHTML =
      `<div class="scroll"><table><thead><tr><th>${t('Method', '검색 방식')}</th><th>${t('Hits', 'Hits')} @${k} / 300</th><th>${t('Recovered', 'BM25 누락 중 찾은 수')} @${k} / ${misses}</th><th>${t('Lost vs BM25', 'BM25 대비 놓친 쿼리')} @${k}</th><th>nDCG@10</th></tr></thead><tbody>${Object.entries(
        stats,
      )
        .map(
          ([m, v]) =>
            `<tr class="${m === 'tuned' ? 'tuned' : ''}"><td>${labels[m]}</td><td>${v.hits}</td><td><span class="bar"><i style="width:${(100 * v.saved) / misses}%"></i></span>${v.saved}</td><td>${v.lost}</td><td>${v.ndcg.toFixed(4)}</td></tr>`,
        )
        .join('')}</tbody></table></div>
  <p class="hint">${t('The recovery column counts only the 36 queries with no labeled paper in the BM25 top 50. A loss means a BM25 hit at the selected cutoff disappeared.', 'BM25 누락 중 찾은 수는 BM25 상위 50개에 관련 논문이 없던 쿼리 36개만 셉니다. 놓친 쿼리는 같은 상위 K개 기준에서 BM25는 찾았지만 해당 방식은 못 찾은 경우입니다.')}</p>`;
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
          ? t('Both settings include a relevant paper.', '두 설정 모두 관련 논문이 들어 있습니다.')
          : t('Neither setting includes a relevant paper.', '두 설정 모두 관련 논문이 없습니다.')
        : hit(r.tuned)
          ? t(
              'The new setting brings a relevant paper into view.',
              'rank_constant를 바꾸자 관련 논문이 들어왔습니다.',
            )
          : t('The new setting drops the relevant paper.', 'rank_constant를 바꾸자 관련 논문이 빠졌습니다.');
    const title = window.claimTitle(q, topics[q].text);
    root.querySelector('#caseRanks').innerHTML =
      `<h3>${t('Inspect a query', '쿼리별 순위 확인')}</h3><p class="focusQuery"></p>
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
      <p class="reading">${t(`Top ${k} for #${q}. ${effect} Across all 300 queries, ${gained} gained a hit and ${lost} lost one.`, `${q}번 쿼리의 상위 ${k}개 기준입니다. ${effect} 쿼리 300개 전체로는 ${gained}개를 새로 찾고 ${lost}개를 놓쳤습니다.`)}</p>
      <p>${t('Queries that gained or lost a hit', 'rank_constant에 따라 Hit 여부가 달라진 쿼리')} (${candidates.length})</p>
      <div class="caseLinks">${candidates.map((id) => `<button data-case="${id}" aria-pressed="${q === id}">#${id}</button>`).join(' ')}</div>
      <a class="textlink" href="${window.labLocale.localized('./?id=' + q + '#explorer')}">${t('See the original rankings', '원래 검색 순위 보기')} →</a>`;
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
