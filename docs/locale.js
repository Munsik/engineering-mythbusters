// English is the default. A shared URL always takes priority over a saved preference.
window.labLocale = (() => {
  const url = new URL(location.href);
  const requested = url.searchParams.get('lang');
  const key = 'engineering-mythbusters.language';
  let saved;
  try {
    saved = localStorage.getItem(key);
  } catch {}
  const lang = ['en', 'ko'].includes(requested) ? requested : saved === 'ko' ? 'ko' : 'en';
  const ko = lang === 'ko';
  document.documentElement.lang = lang;
  const pick = (en, kr) => (ko ? kr : en);
  const messages = {
    'Rerank top 30': '상위 30개 rerank',
    'Compare three searches, then try reranking.':
      '세 가지 검색 결과를 비교하고 직접 rerank해 보세요.',
    'Optional. Rescore the first 30 hybrid results.':
      '선택 사항입니다. 하이브리드 검색 상위 30개를 rerank합니다.',
    'The first search loads about 50 MB of assets. Reranking adds about 23 MB. Your query stays on this device.':
      '처음 검색할 때 약 50MB를, rerank할 때 약 23MB를 추가로 내려받습니다. 검색어는 이 기기 안에서만 처리합니다.',
    'Recorded on Elasticsearch 9.6.0 with Python inference':
      'Elasticsearch 9.6.0과 Python 모델 추론으로 측정한 기록입니다.',
    'Search runs in your browser. No Elasticsearch connection.':
      '이 화면은 Elasticsearch에 연결하지 않고 브라우저에서 검색합니다.',
    '011 · Basic vs Trial': '011 · Basic과 Trial 비교',
    'Elasticsearch 9.6.0 searched. Python combined the rankings and ran the models.':
      '검색은 Elasticsearch 9.6.0이, 순위 결합과 모델 실행은 Python이 맡았습니다.',
    'Elasticsearch lab': 'Elasticsearch 실험실',
    'Korean search and RAG': '한국어 검색과 RAG',
    'Explore RRF settings': 'RRF 설정 비교',
    'Compare the retrieval methods': '검색 방식 비교',
    'Tune the fusion constant': 'RRF rank_constant 조정',
    'Replay results': '측정 결과',
    'Search locally': '내 검색어로 검색',
    'Reranking Lab · Engineering Mythbusters': 'Reranking 실험 · Engineering Mythbusters',
    'Retrieval Lab · Engineering Mythbusters': '검색 방식 비교 · Engineering Mythbusters',
    'Does reranking more documents help? · Engineering Mythbusters':
      'Rerank할 문서를 늘리면 검색 품질이 좋아질까요? · Engineering Mythbusters',
    Benchmark: '벤치마크',
    'Live Playground': '내 검색어로 검색',
    '002 · Hybrid search ↗': '002 · 하이브리드 ↗',
    '001 · Reranking ↗': '001 · Reranking ↗',
    Method: '실험 방법',
    Share: '공유',
    view: '',
    'Share view': '공유',
    'Test a RAG time budget ↓': 'RAG 검색 목표 응답 시간 설정하기 ↓',
    'Try the RAG budget comparison ↗': 'RAG 검색 응답 시간 비교하기 ↗',
    'Airline pilot ↗': '항공사 예제 ↗',
    'SciFact benchmark ↗': 'SciFact 벤치마크 ↗',
    'EXPERIMENT 001': '실험 001',
    'EXPERIMENT 002': '실험 002',
    'LIVE PLAYGROUND': '내 검색어로 검색',
    'Does reranking more documents help?': 'Rerank할 문서를 늘리면 검색 품질이 좋아질까요?',
    'Compare 300 test queries across 5,183 abstracts. Each search starts with Elasticsearch BM25.':
      '논문 초록 5,183건과 쿼리 300개로 비교합니다. Elasticsearch BM25가 찾은 문서의 순위가 reranking 후 어떻게 바뀌는지 살펴보세요.',
    'Try your own query': '내 검색어로 검색',
    'Loading the recorded results…': '측정 결과를 불러오는 중…',
    'Quality vs. latency': '검색 품질과 응답 시간',
    'Raw run ↓': '원본 기록 ↓',
    'p95 budget': 'p95 목표',
    'Paired comparison': '같은 쿼리로 비교 (paired)',
    'Baseline window': '기준 후보 수',
    'Comparison window': '비교 후보 수',
    'Inspect a test query': '쿼리별 순위 비교',
    'Test query': '평가 쿼리',
    'Select a test query': '평가 쿼리 선택',
    'Previous query': '이전 쿼리',
    'Next query': '다음 쿼리',
    'What the benchmark measures': '벤치마크가 측정하는 것',
    'Summary JSON ↓': '요약 JSON ↓',
    'Test labels ↓': '정답 데이터(qrels) ↓',
    'Reproduce the run ↗': '실험 재현 방법 ↗',
    'Search the abstracts yourself.': '논문 초록을 직접 검색해 보세요.',
    'Type an English question to compare keyword search with neural reranking on the same documents.':
      '영어로 검색해 보세요. 키워드 검색 결과를 모델이 rerank하면 순위가 어떻게 달라지는지 볼 수 있습니다.',
    'Search abstracts in English': '영어로 논문 초록 검색',
    'Search abstracts': '논문 초록 검색',
    'How does sleep affect memory?': '예) Sleep and memory',
    'How does sleep affect learning?': '예) Sleep and learning',
    Search: '검색',
    'Rerank top': 'Rerank 후보 수',
    'Local processing · No API key': '브라우저에서 실행 · API key 불필요',
    'First search downloads the corpus (~8 MB) and MiniLM tools (~33 MB). Your query stays on this device.':
      '처음 검색할 때 논문 데이터 약 8MB와 MiniLM 모델 파일 약 33MB를 내려받습니다. 검색어는 이 기기 안에서만 처리합니다.',
    'Try an example': '영어 예시',
    'Retrieve with BM25': 'BM25로 검색',
    'Find up to 50 keyword matches in all 5,183 titles and abstracts.':
      '논문 5,183건의 제목과 초록에서 키워드가 일치하는 문서를 최대 50개 찾습니다.',
    'Rescore with MiniLM': 'MiniLM으로 rerank',
    'Choose 10, 30 or 50 candidates. Your browser scores the question and each passage together.':
      '후보 수를 10개, 30개, 50개 중에서 고르세요. 브라우저에서 검색어와 각 문서를 함께 모델에 넣어 점수를 계산합니다.',
    'Inspect the changes': '순위 변화 확인',
    'Open a result to read the full abstract. Track promotions and demotions across the two lists.':
      '문서를 누르면 초록을 볼 수 있습니다. 두 결과에서 어떤 문서의 순위가 오르거나 내려갔는지 비교하세요.',
    'Export JSON ↓': 'JSON 내보내기 ↓',
    'Compare against': '비교 기준',
    'Uses the same scores for a smaller window':
      '후보 수를 줄여 비교할 때는 이미 계산한 점수를 재사용합니다.',
    'Live mode uses browser BM25 and quantized MiniLM. It has no relevance labels for custom queries.':
      '브라우저에서 BM25와 양자화한 MiniLM을 실행합니다. 직접 입력한 검색어에는 정답 데이터가 없습니다.',
    'See the measured Elasticsearch benchmark ↗': 'Elasticsearch 측정 결과 보기 ↗',
    'Built by': '제작',
    via: '제공',
    Credits: '출처 및 라이선스',
    Close: '닫기',
    'Research retrieval demo. A match can support or contradict a claim. It does not establish that the claim is true.':
      '검색 연구용 데모입니다. 관련 논문은 주장을 뒷받침할 수도, 반박할 수도 있습니다. 검색 결과만으로 주장이 맞는지 판단할 수는 없습니다.',
    'What did BM25 miss?': 'BM25가 놓친 문서, 다른 방식으로 찾을 수 있을까?',
    'For 36 of 300 queries, BM25 found no labeled paper in its first 50 results. Which searches brought one back?':
      '쿼리 300개 중 36개는 BM25 상위 50위 안에 관련 논문이 없었습니다. 다른 검색 방식으로는 얼마나 찾았을까요?',
    'How many of the 36 queries did each method recover?':
      'BM25가 놓친 쿼리 36개 중 몇 개에서 관련 논문을 찾았을까요?',
    'Download CSV ↓': 'CSV 다운로드 ↓',
    'Top 10': '상위 10개',
    'Top 30': '상위 30개',
    'Top 50': '상위 50개',
    'Rank 11–50': '11~50위',
    Missed: '찾지 못함',
    'All 300 queries': '전체 쿼리 300개',
    'Metrics JSON ↓': '지표 JSON ↓',
    'Raw run · 1,200 timings ↓': '원본 측정 기록 1,200건 ↓',
    'Search method': '검색 방식',
    Gained: '새로 찾음',
    Lost: '놓침',
    'Gained and lost count queries relative to BM25 at rank 50. Recall measures the fraction of labeled papers found per query.':
      'BM25와 상위 50개 결과를 비교해 새로 찾은 쿼리와 놓친 쿼리를 셌습니다. Recall은 쿼리별로 관련 논문 중 몇 퍼센트를 찾았는지 나타냅니다.',
    'One query, four rankings.': '검색어 하나로 네 가지 순위를 비교하세요.',
    'Search 5,183 abstracts in English or replay one of the 36 original misses on your device.':
      '논문 초록 5,183건을 영어로 검색하거나, BM25가 놓친 쿼리 36개 중 하나를 고르세요. 한국어 번역이 보이는 쿼리를 골라도 검색에는 영어 원문을 씁니다.',
    'Compare ↵': '비교 ↵',
    'Select an original miss': 'BM25가 놓친 쿼리 선택',
    'Choose one of 36 misses…': 'BM25가 놓친 쿼리 36개 중 선택…',
    'Try a custom example ↗': '예시 검색하기 ↗',
    'In-browser search': '브라우저에서 실행',
    'First use downloads about 73 MB of models, text and vectors. Your query stays on this device unless you share it.':
      '처음 실행할 때 모델, 문서, 벡터 등 약 73MB를 내려받습니다. 직접 공유하지 않는 한 검색어는 이 기기에만 남습니다.',
    'Match the words in your query against titles and abstracts.':
      '검색어를 논문 제목과 초록의 단어와 비교합니다.',
    'Dense vector': '벡터 검색',
    'Compare the query vector with all 5,183 document vectors.':
      '검색어 벡터를 문서 벡터 5,183개와 비교합니다.',
    Hybrid: '하이브리드',
    'Fuse both top-50 lists by rank, then keep 50 papers.':
      '두 검색 방식의 상위 50개 결과를 순위 기준으로 합쳐 50개를 남깁니다.',
    'Hybrid + reranker': '하이브리드 + reranker',
    'Rescore 30 candidates with a cross-encoder.':
      'cross-encoder로 상위 후보 30개의 점수를 다시 계산합니다.',
    'Loading the test collection…': '평가 데이터를 불러오는 중…',
    'Choose a test query': '평가 쿼리 선택',
    'Open a paper to trace its rank across all four methods.':
      '논문을 누르면 네 가지 방식에서의 순위를 확인할 수 있습니다.',
    'SEARCH RELEVANCE': '검색 relevance',
    'View repository on GitHub': 'GitHub 저장소 보기',
    'Change the candidate window to see what moves up, what drops out and how long it takes.':
      'Rerank할 문서 수를 바꿔 보세요. 어떤 문서가 위로 올라가고 어떤 문서가 밀려나는지 응답 시간과 함께 확인할 수 있습니다. 순위와 점수는 영어 원문으로 측정했습니다.',
    'Loading the recorded experiment…': '실험 기록을 불러오는 중…',
    Configuration: '실험 설정',
    Reset: '초기화',
    'BM25 retrieves 50 documents. MiniLM rescores only the window you choose.':
      'BM25가 문서 50개를 찾고, MiniLM이 그중 선택한 수만큼 상위 문서를 rerank합니다.',
    'Latency budget': '목표 응답 시간',
    'ACROSS ALL 15 QUERIES': '전체 문의 15개 기준',
    'Mean nDCG@10': '평균 nDCG@10',
    'p95 latency': 'p95 응답 시간',
    'Rank movement': '순위 변화',
    'Direct answer': '직접 답변',
    Supporting: '참고 자료',
    Unrelated: '관련 없음',
    'Measured replay': '측정 결과',
    'How it works': '실험 설명',
    'Raw data': '원본 데이터',
    'Mean nDCG@10 · higher is better': '평균 nDCG@10 · 높을수록 좋음',
    'p95 latency (ms) →': 'p95 응답 시간 (ms) →',
    'Query breakdown': '문의별 상세 결과',
    'What can you conclude?': '무엇을 알 수 있을까요?',
    'The sample is small and deliberately tricky. Try your own questions, relevance judgments and hardware before setting a production window.':
      '헷갈리기 쉬운 문의만 모은 작은 표본입니다. 실제 운영 설정은 우리 서비스의 검색어와 정답 데이터, 운영 환경으로 검증하세요.',
    'Reproduce the experiment': '실험 재현 방법',
    'Engineering Mythbusters · Built by': 'Engineering Mythbusters · 제작',
    'Independent experiment · Fictional airline data': '독립 실험 · 가상 항공사 데이터',
    'Close dialog': '닫기',
    'Preparing 5,183 abstracts…': '논문 초록 5,183건 준비 중…',
    'Loading MiniLM and WebAssembly (33 MB on first use)…':
      'MiniLM과 WebAssembly 불러오는 중 (최초 33MB)…',
    'Loading the sentence encoder and vector index…': '임베딩 모델과 벡터 인덱스 불러오는 중…',
    'Loading the cross-encoder…': 'cross-encoder 불러오는 중…',
    Improved: '개선',
    Tied: '같음',
    Worse: '하락',
    All: '전체',
    '36 misses': 'BM25가 놓친 쿼리 36개',
    Recovered: '다시 찾은 쿼리',
    'Still missing': '여전히 놓친 쿼리',
    'New losses': '새로 놓친 쿼리',
    'All 300': '전체 300개',
  };
  function text(s) {
    if (!ko) return s;
    if (s.startsWith('Rescoring hybrid candidates'))
      return s.replace('Rescoring hybrid candidates', '하이브리드 후보 rerank 중');
    return Object.hasOwn(messages, s) ? messages[s] : s;
  }
  function localized(href, language = lang) {
    const next = new URL(href, location.href);
    next.searchParams.set('lang', language);
    return next.href;
  }
  function params(p) {
    p.set('lang', lang);
    if (document.body.dataset.layout === 'play') p.set('ui', 'play');
    return p;
  }
  function init() {
    // Only visit initial interface copy. Never rewrite a search term or a corpus record.
    if (ko) {
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        if (n.parentElement.closest('script,style,noscript')) continue;
        const s = n.data.trim().replace(/\s+/g, ' ');
        if (Object.hasOwn(messages, s)) n.data = n.data.replace(n.data.trim(), text(s));
      }
      document.title = text(document.title);
      for (const a of ['aria-label', 'title', 'placeholder']) {
        for (const el of document.querySelectorAll('[' + a + ']'))
          el.setAttribute(a, text(el.getAttribute(a)));
      }
    }
    for (const a of document.querySelectorAll('a[href]:not([download])')) {
      const href = a.getAttribute('href');
      if (href === '#scenario') {
        a.addEventListener('click', (ev) => {
          if (ev.ctrlKey || ev.metaKey || ev.shiftKey || ev.altKey) return;
          ev.preventDefault();
          location.hash = 'scenario';
          document.getElementById('scenario')?.scrollIntoView({ block: 'start' });
        });
      }
      if (
        [
          './',
          '../',
          'retrieval/',
          '../retrieval/',
          'native/',
          '../native/',
          'native/?lab=003',
          '../native/?lab=003',
          'hybrid/',
          '../hybrid/',
          'retrieval/#fusion',
          'pilot.html',
          '?mode=live',
          'retrieval/#scenario',
          'https://munsik.github.io/engineering-mythbusters/retrieval/#scenario',
          'https://munsik.github.io/engineering-mythbusters/',
        ].includes(href)
      )
        a.href = localized(href);
    }
    const group = document.createElement('div');
    group.className = 'locale';
    group.setAttribute('role', 'group');
    group.setAttribute('aria-label', 'Language / 언어');
    for (const code of ['en', 'ko']) {
      const b = document.createElement('button');
      b.type = 'button';
      b.lang = code;
      b.dataset.lang = code;
      b.textContent = code === 'ko' ? '한국어' : 'EN';
      b.setAttribute('aria-pressed', String(lang === code));
      b.onclick = () => {
        try {
          localStorage.setItem(key, code);
        } catch {}
        if (code === lang) return;
        const next = localized(window.labLocale.currentView?.() || location.href, code);
        location.assign(next);
      };
      group.append(b);
    }
    (document.querySelector('.actions') || document.querySelector('header nav')).prepend(group);
    window.mountGuide?.();
  }
  return { ko, lang, init, pick, text, localized, params };
})();
