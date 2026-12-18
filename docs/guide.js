// One learning order for the home page, the navigation and the previous/next links.
// Experiment numbers remain stable even when the teaching order changes.
window.mountGuide = () => {
  const { pick: t, lang, ko } = window.labLocale;
  const $ = (id) => document.getElementById(id);
  const root = new URL(document.body.dataset.root, location.href);
  const repo = 'https://github.com/Munsik/engineering-mythbusters';
  const tracks = [
    {
      title: t('Search quality', '검색 품질 개선'),
      blurb: t(
        'Does reranking work as well on 300 research questions as it does on the airline example?',
        '항공사 예제에서 효과가 있던 재정렬이 논문 검색 300건에서도 도움이 될까요?',
      ),
      steps: ['pilot', '001', '002', '004', 'budget', '010'],
    },
    {
      title: t('Elasticsearch setup', 'Elasticsearch 구성'),
      blurb: t(
        'Compare search methods on the same index, then check licensing, memory and filters.',
        '같은 색인에서 검색 방식을 비교하고 라이선스, 벡터 용량, 필터 조건을 확인합니다.',
      ),
      steps: ['es', '011', '005', '006'],
    },
    {
      title: t('Korean support & RAG', '한국어 상담과 RAG'),
      blurb: t(
        'Find a help article, use it to route a ticket and decide when to search again.',
        '문의에 맞는 안내문을 찾고 접수 코드를 고른 뒤 언제 다시 검색할지 판단합니다.',
      ),
      steps: ['003', '007', '008', '009'],
    },
  ];
  const pages = {
    home: ['', t('Start here', '시작하기')],
    pilot: [
      'pilot.html?q=12&base=0&window=30',
      t('Airline example', '항공사 예제로 시작'),
      t(
        'Start with the keyword results on the left. Change how many articles are reranked on the right, then try another question.',
        '왼쪽은 키워드 검색, 오른쪽은 재정렬한 결과입니다. 후보 수를 바꾸고 다른 문의도 골라 보세요.',
      ),
    ],
    '001': [
      'reranking.html?base=0&window=30',
      t('Rerank the shortlist', '후보 문서 재정렬'),
      t(
        'The guitar example worked. Change the number of papers the model rereads and see how often the rankings improve across 300 queries.',
        '항공사 예제에서 본 효과가 논문 검색에서도 나타날까요? 모델이 다시 읽을 논문 수를 바꾸고 순위가 좋아진 질문이 몇 개인지 확인해 보세요.',
      ),
    ],
    '002': [
      'retrieval/',
      t('Recover missed results', '놓친 문서 찾기'),
      t(
        'Reranking can only move papers already found. Check the 36 queries where keyword search missed the evidence entirely.',
        '처음부터 후보에 없던 논문은 재정렬로 찾을 수 없습니다. 키워드 검색이 놓친 질문 36개에서 벡터 검색과 하이브리드 검색을 비교해 보세요.',
      ),
    ],
    '004': [
      'retrieval/?view=fusion',
      t('Tune rank fusion', '두 검색 순위 합치기'),
      t(
        'Reciprocal rank fusion (RRF) combines keyword and vector rankings. Try a smaller RRF constant to give the first few results in each list more influence.',
        '앞에서 본 키워드 검색과 벡터 검색 결과를 각 문서의 순위에 따라 합칩니다. 이 방식을 RRF라고 합니다. 순위 상수를 낮추면 각 목록의 상위 문서에 더 큰 비중을 둡니다.',
      ),
    ],
    budget: [
      'retrieval/?view=scenario',
      t('Set a time limit', '응답시간 정하기'),
      t(
        'Use the original timings for the four searches. Give search 10 ms, then 20 ms. Which method finds evidence in time?',
        '앞서 비교한 검색 방식의 실제 응답시간을 살펴봅니다. 검색에 10ms, 20ms를 허용하면 어느 방식이 시간 안에 관련 논문을 더 많이 찾을까요?',
      ),
    ],
    '010': [
      'native/?lab=010',
      t('Rerank selectively', '필요할 때만 재정렬'),
      t(
        'Reranking takes time. Try it only when the first few keyword and vector results share no papers.',
        '재정렬 시간을 줄이기 위해 키워드 검색과 벡터 검색 상위에 공통 논문이 없을 때만 재정렬해 보세요.',
      ),
    ],
    es: [
      'native/',
      t('Compare retrievers', '검색 방식 비교'),
      t(
        'Compare keyword, vector and hybrid search on one index. Start with the number of questions answered in the first five results.',
        '같은 색인에서 키워드, 벡터, 하이브리드 검색을 비교합니다. 상위 5개 안에 관련 논문이 나온 질문 수부터 보세요.',
      ),
    ],
    '011': [
      'hybrid/',
      t('Basic vs Trial', 'Basic과 Trial 비교'),
      t(
        'Compare the same combination rule in the app and in Elasticsearch. Check the transfer size alongside quality.',
        '앱과 Elasticsearch에서 각각 순위를 합쳤을 때 검색 품질과 전송량이 어떻게 달라지는지 비교합니다.',
      ),
    ],
    '005': [
      'native/?lab=005',
      t('Vector precision', '벡터 용량과 정확도'),
      t(
        'When you compress vectors, do you still find the same nearest neighbors? Check disk usage as well.',
        '벡터를 압축하면 가까운 문서를 몇 개나 그대로 찾을까요? 디스크 사용량도 비교해 보세요.',
      ),
    ],
    '006': [
      'native/?lab=006',
      t('When to filter', '필터 적용 시점'),
      t(
        'Apply the same filter during and after vector search. Count how many eligible papers remain.',
        '벡터 검색 중에 필터를 적용할 때와 검색이 끝난 뒤 적용할 때 남는 논문 수를 비교합니다.',
      ),
    ],
    '003': [
      'native/?lab=003',
      t('Search in Korean', '한국어로 검색하기'),
      t(
        'Start with 30 support questions. Check whether removing spaces changes which article appears first.',
        '고객 문의 30개로 시작합니다. 띄어쓰기를 없애면 첫 번째 안내문이 달라지는지 살펴보세요.',
      ),
    ],
    '007': [
      'native/?lab=007',
      t('Choose an embedding', '임베딩 모델 비교'),
      t(
        'Keep the same articles and questions. Change the model that turns the text into vectors.',
        '안내문과 문의는 그대로 두고 글을 벡터로 바꾸는 모델을 비교합니다.',
      ),
    ],
    '008': [
      'native/?lab=008',
      t('Route a ticket', '문의 유형 분류'),
      t(
        'Check whether the model chooses a supported ticket code, including cases where no article answers the question.',
        '찾은 안내문을 근거로 모델이 접수 코드를 올바르게 선택하는지 확인합니다. 답이 없는 문의 6개도 살펴보세요.',
      ),
    ],
    '009': [
      'native/?lab=009',
      t('Try a second search', '추가 검색의 효과'),
      t(
        'When the model cannot choose a code, try a vector search. Compare the extra calls with the tickets recovered.',
        '모델이 접수 코드를 고르지 못하면 벡터 검색을 한 번 더 합니다. 추가 호출 횟수와 새로 해결한 문의 수를 비교해 보세요.',
      ),
    ],
  };
  const url = (route) => {
    const u = new URL(route || './', root);
    u.searchParams.set('lang', lang);
    return u.href;
  };
  const href = (id) => url(pages[id][0]);
  const params = new URLSearchParams(location.search);
  const live = document.documentElement.dataset.mode === 'live';
  let current = document.body.dataset.page;
  if (current === 'es') {
    const lab = params.get('lab');
    if (lab === '004') {
      location.replace(href('004'));
      return;
    }
    if (['003', '005', '006', '007', '008', '009', '010'].includes(lab)) current = lab;
  }
  if (current === '002' && !live) {
    const view =
      location.hash === '#fusion' || location.hash === '#scenario'
        ? location.hash.slice(1)
        : params.get('view');
    if (view === 'fusion' || view === 'scenario') {
      current = view === 'fusion' ? '004' : 'budget';
      const u = new URL(location.href);
      u.hash = '';
      u.searchParams.set('view', view);
      history.replaceState(null, '', u);
    }
  }
  const home = current === 'home';
  const track = tracks.find((c) => c.steps.includes(current));
  const index = track?.steps.indexOf(current);
  document.body.dataset.lesson = current;
  const icon = (path, size = 19) =>
    `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>`;
  const glyphs = [
    'M19 19l-4-4M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z',
    'M3 6l9-4 9 4-9 4zM3 11l9 4 9-4M3 16l9 4 9-4',
    'M4 3h16v13H9l-5 5zM8 8h8M8 12h5',
  ];
  const arrow = icon('M4 12h16m-7-7 7 7-7 7', 17);
  const rail = document.createElement('aside');
  rail.id = 'mapRail';
  rail.setAttribute('aria-label', t('Lab guide', '실험 길잡이'));
  const contents =
    `<a class="guideHome" href="${href('home')}" ${home ? 'aria-current="page"' : ''}>${icon('M3 10l9-7 9 7v10h-6v-7H9v7H3z', 17)}${pages.home[1]}</a>` +
    tracks
      .map(
        (
          c,
          i,
        ) => `<details ${track === c || (home && i === 0) ? 'open' : ''}><summary>${icon(glyphs[i], 17)}${c.title}${icon('M6 9l6 6 6-6', 15)}</summary>
 <ol>${c.steps.map((id, j) => `<li><a data-lesson-link="${id}" href="${href(id)}" ${current === id ? 'aria-current="page"' : ''}><span>${j + 1}</span>${pages[id][1]}</a></li>`).join('')}</ol></details>`,
      )
      .join('') +
    `<div class="railExtras"><button data-env>${icon('M3 4h18v12H3zM12 16v4m-4 0h8', 17)}${t('Lab environment', '실험 환경')}</button><a href="${repo}">${icon('M8 6l-6 6 6 6m8-12 6 6-6 6M14 3l-4 18', 17)}GitHub</a></div>`;
  rail.innerHTML = contents;
  const header = document.querySelector('body > header');
  const brand = header.querySelector('.brand');
  brand.href = href('home');
  const locale = header.querySelector('.locale');
  const share = $('share');
  const method = header.querySelector('button#method');
  const head = document.createElement('div');
  head.className = 'guideTop';
  head.innerHTML = `<div class="guideBrand"><button id="mapToggle" aria-label="${t('Open guide', '실험 목록 열기')}" aria-haspopup="dialog">${icon('M3 5h18M3 12h18M3 19h18', 22)}</button></div><div class="guideTools"></div>`;
  head.firstChild.append(brand);
  const tools = head.lastChild;
  tools.append(locale);
  if (method) {
    method.textContent = t('Method', '측정 방법');
    method.className = 'guideMethod';
    tools.append(method);
  }
  if (share) {
    share.textContent = t('Share', '공유');
    share.className = 'guideShare';
    tools.append(share);
  }
  header.replaceChildren(head);
  const main = document.querySelector('main');
  const shell = document.createElement('div');
  shell.id = 'guideShell';
  main.before(shell);
  const column = document.createElement('div');
  column.id = 'guideContent';
  shell.append(rail, column);
  column.append(main);
  const footer = document.querySelector('body > footer');
  if (footer) column.append(footer);
  const dialog = document.createElement('dialog');
  dialog.id = 'guideModal';
  dialog.setAttribute('aria-labelledby', 'guideLabel');
  document.body.append(dialog);
  const pop = (label, html) => {
    dialog.innerHTML = `<div class="dialogHead"><h2 id="guideLabel">${label}</h2><button id="guideClose" aria-label="${t('Close', '닫기')}">${icon('M6 6l12 12M6 18 18 6')}</button></div>${html}`;
    $('guideClose').onclick = () => dialog.close();
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
  };
  dialog.onclick = (e) => {
    if (e.target === dialog) dialog.close();
  };
  $('mapToggle').onclick = () =>
    pop(t('Lab guide', '실험 목록'), `<div class="guideMenu">${contents}</div>`);
  const airline = home || current === 'pilot',
    korean = tracks[2] === track,
    replay = ['budget', '004', '010'].includes(current),
    native = tracks[1] === track;
  const path = airline
    ? '001-reranking'
    : current === '001'
      ? '001-reranking/scifact'
      : current === '011'
        ? '011-hybrid'
        : native || korean || current === '010'
          ? 'native'
          : '002-retrieval';
  const status = live
    ? t('Live in your browser', '브라우저에서 직접 검색')
    : replay
      ? t('Simulation using recorded results', '실측 데이터로 모의 계산')
      : t('Recorded results', '실측 결과');
  const engine = live
    ? 'ONNX Runtime Web'
    : current === '011'
      ? 'Elasticsearch 9.6.0 · Basic / Trial'
      : native
        ? 'Elasticsearch 9.6.0 · Trial'
        : korean
          ? 'Elasticsearch 9.6.0 · Ollama'
          : 'Elasticsearch 9.6.0 · Python';
  const dataset = airline
    ? t('15 questions and 80 fictional airline articles', '가상의 항공사 문의 15개와 안내문 80개')
    : korean
      ? t(
          (['008', '009'].includes(current) ? 36 : 30) +
            ' simulated Korean requests and 30 articles',
          '가상 고객 문의 ' +
            (['008', '009'].includes(current) ? 36 : 30) +
            '개와 한국어 안내문 30개',
        )
      : t(
          'BEIR SciFact · 300 English queries and 5,183 papers',
          'BEIR SciFact · 영어 질문 300개와 논문 5,183편',
        );
  const environment = () => {
    if (home) {
      const sections = [
        [
          t('Recorded results', '실측 결과'),
          t(
            'We ran Elasticsearch 9.6.0 locally and saved the rankings. The airline example and the first SciFact experiment use Python for reranking.',
            '로컬에서 Elasticsearch 9.6.0으로 검색한 결과를 저장했습니다. 항공사 예제와 첫 논문 검색 실험에서는 Python으로 순위를 다시 매겼습니다.',
          ),
        ],
        [
          t('Simulations', '모의 계산'),
          t(
            'Use saved results to change the rank fusion constant, time limit or reranking rule. No cluster is needed.',
            '순위 상수, 응답시간, 재정렬 조건을 바꾸면 저장된 결과로 브라우저가 다시 계산합니다. 별도 클러스터는 필요 없습니다.',
          ),
        ],
        [
          t('Try your own query', '직접 검색'),
          t(
            'Search 5,183 abstracts in English using models downloaded to your browser. This search does not call Elasticsearch.',
            '검색 모델을 브라우저에 내려받아 영어로 논문 초록 5,183편을 검색합니다. Elasticsearch로 검색어를 보내지 않습니다.',
          ),
        ],
        [
          t('Run Elasticsearch yourself', '내 환경에서 재현하기'),
          t(
            'Each lab links to its setup instructions under Environment. The Basic vs Trial lab uses two separate local nodes.',
            '각 단계의 실험 환경에서 실행 방법과 코드를 열 수 있습니다. Basic과 Trial 비교에는 별도의 로컬 노드 두 개를 사용했습니다.',
          ),
        ],
      ];
      pop(
        t('Lab environment', '실험 환경'),
        `<dl>${sections.map(([title, body]) => `<dt>${title}</dt><dd>${body}</dd>`).join('')}</dl><a class="guideAction" href="${repo}#run-the-experiments-locally">${t('Local setup', '로컬 실행 방법')} ${arrow}</a>`,
      );
      return;
    }
    const lines = [
      [
        t('Current lab', '현재 실험'),
        pages[current][1] +
          (/^\d+$/.test(current) ? ' · ' + t('Experiment ', '실험 ') + current : ''),
      ],
      [
        t('What happens here', '이 화면에서 하는 일'),
        live
          ? t(
              'Search and model inference run on your device. Enter an English query. The models download on first use.',
              '이 기기에서 영어 검색어로 검색하고 모델을 실행합니다. 처음 검색할 때 모델을 내려받습니다.',
            )
          : replay
            ? t(
                'The browser recalculates outcomes from experiment 002. Changing a setting does not time a new search.',
                '실험 002에서 저장한 순위와 응답시간을 바탕으로 브라우저에서 다시 계산합니다. 설정을 바꿔도 검색 시간을 새로 측정하지 않습니다.',
              )
            : t(
                'Explore saved results from a local test. This page does not connect to a running cluster.',
                '로컬 테스트에서 저장한 결과를 살펴봅니다. 이 화면은 실행 중인 클러스터에 연결하지 않습니다.',
              ),
      ],
      [t('Data', '데이터'), dataset],
      [live ? t('Engine', '검색 엔진') : t('Original run', '측정 환경'), engine],
      [
        t('How it works', '처리 방식'),
        live
          ? t(
              'Browser BM25 and quantized MiniLM models. Timings depend on this device.',
              '브라우저용 BM25와 양자화한 MiniLM 모델을 사용합니다. 기기에 따라 속도가 달라집니다.',
            )
          : airline || current === '001'
            ? t(
                'Elasticsearch retrieves 50 candidates with BM25. A local MiniLM model rescores the first 10, 30 or 50.',
                'Elasticsearch가 BM25로 후보 50개를 찾고 로컬 MiniLM 모델이 상위 10개, 30개 또는 50개를 재정렬했습니다.',
              )
            : current === '011'
              ? t(
                  'Basic accepted query + knn and client fusion via _msearch. Built-in RRF and Linear ran on Trial.',
                  'Basic에서는 query + knn과 _msearch를 사용했습니다. 내장 RRF와 Linear는 Trial에서 실행했습니다.',
                )
              : korean
                ? t(
                    'Local Nori, vector models and a simulated support queue. The routing experiments also use Gemma 4.',
                    'Nori와 벡터 모델을 이용한 로컬 검색 기록입니다. 문의 분류 실험에는 Gemma 4도 사용했습니다.',
                  )
                : native
                  ? t(
                      'One primary shard on a local Trial node. Elasticsearch combines rankings. MiniLM runs on a separate local endpoint for reranking.',
                      '로컬 Trial 노드의 기본 샤드 한 개에서 검색했습니다. 순위 결합은 Elasticsearch가, 재정렬 점수 계산은 별도 로컬 MiniLM 모델이 맡았습니다.',
                    )
                  : t(
                      'Elasticsearch retrieved keyword and vector results. Python combined the two lists using RRF. MiniLM reranked the top 30.',
                      'Elasticsearch가 키워드와 벡터로 검색하고 Python이 두 순위를 RRF로 합쳤습니다. 재정렬 실험에서는 MiniLM이 상위 30개를 다시 평가했습니다.',
                    ),
      ],
    ];
    pop(
      t('Lab environment', '실험 환경'),
      `<dl>${lines.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl><a class="guideAction" href="${repo}/tree/main/experiments/${path}">${t('Setup and source code', '재현 방법과 소스 코드')} ${arrow}</a>`,
    );
  };
  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-env]')) environment();
  });
  if (home) {
    document.title = t('Search experiments', '검색 실험실') + ' | Engineering Mythbusters';
    main.innerHTML = `<div class="starter"><div class="startStory"><div class="guideTag">${t('TRY IT FIRST', '첫 번째 예제')}</div>
 <h1>${t('Why is the right answer in tenth place?', '원하는 답이 왜 10위에 있을까요?')}</h1>
 <p>${t('A passenger asks about bringing a guitar on board. The first result is a guitar event. Can we move the baggage policy to the top?', '기타를 기내에 가져가고 싶은데 첫 번째 검색 결과는 기타 체험 행사입니다. 악기 반입 안내문을 맨 위로 올릴 수 있을까요?')}</p>
 <button id="tryRank" class="guideAction" disabled>${t('Rerank the top 30', '상위 30개 다시 정렬하기')} ${arrow}</button>
 <p id="startResult" role="status"></p>
 <a id="continue" href="${href('pilot')}">${t('Explore the airline example', '항공사 예제 자세히 보기')} ${arrow}</a>
 </div>
 <div class="sampleBoard">
 <div class="sampleQuery">${icon(glyphs[0], 20)}${t('Can I take a guitar on the flight with me?', '기타를 기내에 가지고 탈 수 있나요?')}</div>
 <div id="startRanks"></div><div class="sampleCaption">${t('Fictional airline · Recorded results', '가상 항공사 · 실측 결과')}</div>
 </div></div>
 <div class="courseHeading"><h2>${t('Choose a learning path', '무엇부터 알아볼까요?')}</h2><button data-env>${t('Lab environment', '실험 환경')} ${icon('M9 6l6 6-6 6', 14)}</button></div>
 <div class="courseList">${tracks.map((c, i) => `<section><div class="courseIcon">${icon(glyphs[i], 21)}</div><div><h3>${c.title}</h3><p>${c.blurb}</p></div><a href="${href(c.steps[0])}">${t('Start', '시작하기')} ${arrow}</a></section>`).join('')}</div>
 <div class="quickStart"><b>${t('Have a query in mind?', '내 검색어로 실험하려면')}</b><a href="${url('retrieval/?mode=live')}">${t('Search in your browser', '브라우저에서 직접 검색')} ${arrow}</a></div>`;
    fetch(new URL('results.json', root))
      .then((r) => r.json())
      .then((data) => {
        const q = data.queries.find((q) => q.id === '12');
        const title = (id) =>
          ko ? window.airlineKorean.documents[id][0] : data.passages.find((p) => p.id === id).title;
        const btn = $('tryRank');
        const render = (after) => {
          const list = after ? q.runs[30].top : q.pool;
          const positions = after ? [0, 1, 2] : [0, 1, 9];
          $('startRanks').innerHTML = positions
            .map((n, i) => {
              const id = list[n];
              return `${i === 2 && !after ? '<div class="rankGap">⋮</div>' : ''}<div class="rankPaper ${id === '12A' ? 'relevant' : ''}"><span>${t('#' + (n + 1), n + 1 + '위')}</span><strong>${title(id)}</strong>${id === '12A' ? `<small>${t('Relevant', '관련 문서')}</small>` : ''}</div>`;
            })
            .join('');
          if (after)
            $('startRanks').insertAdjacentHTML(
              'beforeend',
              `<div class="rankWon">${t('Cabin policy moved from #10 to #1', '악기 기내 반입 안내가 10위에서 1위로 올라왔습니다.')}</div>`,
            );
          btn.innerHTML =
            (after
              ? t('Restore keyword results', '처음 순위로 돌아가기')
              : t('Rerank the top 30', '상위 30개 다시 정렬하기')) +
            ' ' +
            arrow;
          $('startResult').textContent = after
            ? t(
                'The model compared the question with each of the first 30 articles. This second pass is called reranking.',
                '모델이 질문과 문서의 내용을 함께 읽고 순서를 바꿨습니다. 이렇게 검색 결과의 순위를 다시 매기는 과정을 재정렬이라고 합니다.',
              )
            : '';
          btn.onclick = () => {
            const u = new URL(location.href);
            if (after) u.searchParams.delete('example');
            else u.searchParams.set('example', 'reranked');
            history.replaceState(null, '', u);
            render(!after);
          };
          btn.disabled = false;
        };
        render(params.get('example') === 'reranked');
      })
      .catch(() => {
        $('startResult').textContent = t(
          'Could not load the example. Reload to try again.',
          '예제를 불러오지 못했습니다. 페이지를 새로고침해 주세요.',
        );
      });
    return;
  }
  const mode = ['001', '002'].includes(current);
  const info = document.createElement('div');
  info.className = 'lessonInfo';
  info.innerHTML = `<div class="trail"><a href="${href('home')}">${t('Start', '처음')}</a> / ${track.title} / <b>${t('Step ' + (index + 1) + ' of ' + track.steps.length, track.steps.length + '단계 중 ' + (index + 1) + '단계')}</b></div>
<button data-env class="envButton"><span>${mode && !live ? 'SciFact · ' + t('300 queries', '질문 300개') : status}</span>${t('Environment', '실험 환경')} ${icon('M9 6l6 6-6 6', 14)}</button>`;
  main.prepend(info);
  if (mode) {
    const tabs = document.createElement('div');
    tabs.className = 'modeLinks';
    const base = current === '001' ? 'reranking.html' : 'retrieval/';
    tabs.innerHTML = `<a href="${href(current)}" ${!live ? 'aria-current="page"' : ''}>${t('Recorded results', '실측 결과')}</a><a href="${url(base + '?mode=live')}" ${live ? 'aria-current="page"' : ''}>${t('Try your own query', '직접 검색')}</a>`;
    info.after(tabs);
  }
  if (current === 'pilot')
    document.title = t('Airline example', '항공사 검색 예제') + ' | Engineering Mythbusters';
  const intro = main.querySelector(
    mode ? '#' + (live ? 'live' : 'benchmark') + ' .intro' : '.intro',
  );
  if (!live && intro) {
    if (current === 'pilot')
      intro.querySelector('h1').textContent = t(
        'Can a model move the cabin policy to the top?',
        '악기 반입 안내가 몇 위로 올라왔을까요?',
      );
    if (current === '004' || current === 'budget') {
      intro.querySelector('h1').textContent =
        current === '004'
          ? t('How should we combine the two rankings?', '두 검색 결과를 어떤 순서로 합칠까요?')
          : t('How fast does search need to be?', '검색에 얼마나 시간을 쓸 수 있을까요?');
      document.title = intro.querySelector('h1').textContent + ' | Engineering Mythbusters';
    }
    if (!native && !korean && current !== '010')
      intro.querySelector('p').textContent = pages[current][2];
  }
  // Keep one shared example when moving between the two ranking views.
  if (!live && ['002', '004'].includes(current)) {
    const destination = current === '002' ? '004' : '002';
    window.linkRankingExample = (q) => {
      const selected = new URL(href(destination));
      selected.searchParams.set('id', q);
      for (const a of document.querySelectorAll(
        '[data-lesson-link="' +
          destination +
          '"], .stepEnd ' +
          (current === '002' ? '.goNext' : '.goBack'),
      ))
        a.href = selected.href;
    };
  }
  const next = track.steps[index + 1],
    prev = track.steps[index - 1];
  const end = document.createElement('div');
  end.className = 'stepEnd';
  const target = next || 'home';
  const back = prev || 'home';
  end.innerHTML = `<a class="goBack" href="${href(back)}"><small>← ${t('Previous', '이전')}</small>${pages[back][1]}</a><a class="goNext" href="${href(target)}"><small>${next ? t('Next', '다음') : t('Choose another path', '다른 주제 살펴보기')} →</small>${pages[target][1]}</a>`;
  if (current === '002' || current === '004') {
    const to = current === '002' ? '004' : '002';
    const nextExample = () =>
      window.linkRankingExample?.(new URL(location.href).searchParams.get('id') || '800');
    dialog.addEventListener('toggle', () => {
      if (dialog.open && dialog.querySelector('[data-lesson-link="' + to + '"]')) nextExample();
    });
  }
  if (next && !live) {
    const bridge = document.createElement('p');
    bridge.className = 'upNext';
    bridge.textContent = pages[next][2];
    end.prepend(bridge);
  }
  const notes = main.querySelector('footer');
  if (notes) notes.before(end);
  else main.append(end);
};
