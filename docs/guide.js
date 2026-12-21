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
        '항공사 예제에서 효과가 있던 reranking이 논문 검색 쿼리 300개에서도 효과가 있을까요?',
      ),
      steps: ['pilot', '001', '002', '004', 'budget', '010'],
    },
    {
      title: t('Elasticsearch in practice', 'Elasticsearch 실무 구성'),
      blurb: t(
        'Compare search methods on the same index, then check licensing, vector storage and filters.',
        '같은 인덱스에서 검색 방식을 비교하고, 라이선스, 벡터 저장 용량, 필터 위치를 확인합니다.',
      ),
      steps: ['es', '011', '005', '006'],
    },
    {
      title: t('Korean support & RAG', '한국어 고객 문의와 RAG'),
      blurb: t(
        'Find a help article, use it to route a ticket and decide when to search again.',
        '문의에 맞는 도움말 문서를 찾아 문의 유형을 분류하고, 언제 다시 검색할지 판단합니다.',
      ),
      steps: ['003', '007', '008', '009'],
    },
  ];
  const pages = {
    home: ['', t('Start here', '시작하기')],
    myths: ['myths/', t('Myth check', '오해와 진실')],
    security: ['security/', t('Security decisions', '보안 판단 실습')],
    pilot: ['pilot.html?q=12&base=0&window=10', t('Airline example', '항공사 예제로 시작')],
    '001': ['reranking.html?base=0&window=30', t('Rerank the shortlist', '후보 문서 reranking')],
    '002': ['retrieval/', t('Find what BM25 missed', 'BM25가 놓친 문서 찾기')],
    '004': ['retrieval/?view=fusion', t('Tune hybrid search', '하이브리드 검색 튜닝')],
    budget: ['retrieval/?view=scenario', t('Set a latency budget', '목표 응답 시간 정하기')],
    '010': ['native/?lab=010', t('Rerank selectively', '필요할 때만 reranking')],
    es: ['native/', t('Compare retrievers', '검색 방식 비교')],
    '011': ['hybrid/', t('Basic vs Trial', 'Basic과 Trial 비교')],
    '005': ['native/?lab=005', t('Vector precision', '벡터 양자화와 정확도')],
    '006': ['native/?lab=006', t('When to filter', '필터 적용 위치')],
    '003': ['native/?lab=003', t('Search in Korean', '한국어로 검색하기')],
    '007': ['native/?lab=007', t('Compare embedding models', '임베딩 모델 비교')],
    '008': ['native/?lab=008', t('Route a ticket', '문의 유형 분류')],
    '009': ['native/?lab=009', t('Try a second search', '재검색의 효과')],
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
  const mythPage = current === 'myths';
  const practicePage = current === 'security';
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
  rail.setAttribute('aria-label', t('Lab guide', '실험 목록'));
  const notesRoot = 'https://munsik.github.io/engineering-notes/' + (ko ? '' : 'en/');
  const contents =
    `<a class="guideHome" href="${href('home')}" ${home ? 'aria-current="page"' : ''}>${icon('M3 10l9-7 9 7v10h-6v-7H9v7H3z', 17)}${pages.home[1]}</a><a class="guideHome" data-myths-link href="${href('myths')}" ${mythPage ? 'aria-current="page"' : ''}>${icon('M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3Z', 17)}${pages.myths[1]}</a><a class="guideHome" data-security-link href="${href('security')}" ${practicePage ? 'aria-current="page"' : ''}>${icon('M12 3l7 3v6c0 4.5-3 7.6-7 9-4-1.4-7-4.5-7-9V6z', 17)}${pages.security[1]}</a>` +
    tracks
      .map(
        (
          c,
          i,
        ) => `<details ${track === c ? 'open' : ''}><summary>${icon(glyphs[i], 17)}${c.title}${icon('M6 9l6 6 6-6', 15)}</summary>
 <ol>${c.steps.map((id, j) => `<li><a data-lesson-link="${id}" href="${href(id)}" ${current === id ? 'aria-current="page"' : ''}><span>${j + 1}</span>${pages[id][1]}</a></li>`).join('')}</ol></details>`,
      )
      .join('') +
    `<div class="railExtras"><a data-notes-home href="${notesRoot}">${icon('M4 4h16v16H4zM8 8h8M8 12h8M8 16h5', 17)}Engineering Notes</a>` +
    `<a data-notes-labs href="${notesRoot}experiments/">${icon('M4 6h2M9 6h11M4 12h2M9 12h11M4 18h2M9 18h11', 17)}${t('All labs on Notes', 'Notes 실험 목록 보기')}</a>` +
    `<button data-env>${icon('M3 4h18v12H3zM12 16v4m-4 0h8', 17)}${t('Lab environment', '실험 환경')}</button><a href="${repo}">${icon('M8 6l-6 6 6 6m8-12 6 6-6 6M14 3l-4 18', 17)}GitHub</a></div>`;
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
    pop(t('Lab guide', '실험 목록'), `<div class="guideMenu">${rail.innerHTML}</div>`);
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
      ? t('Simulation using recorded results', '측정 결과로 시뮬레이션')
      : t('Recorded results', '측정 결과');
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
    ? t('15 questions and 80 fictional airline articles', '가상의 항공사 문의 15개와 도움말 문서 80개')
    : korean
      ? t(
          (['008', '009'].includes(current) ? 36 : 30) +
            ' simulated Korean requests and 30 articles',
          '가상 고객 문의 ' +
            (['008', '009'].includes(current) ? 36 : 30) +
            '개와 한국어 도움말 문서 30개',
        )
      : t(
          'BEIR SciFact · 300 English queries and 5,183 papers',
          'BEIR SciFact · 영어 쿼리 300개와 논문 초록 5,183건',
        );
  const environment = () => {
    if (practicePage) {
      pop(
        t('Lab environment', '실험 환경'),
        `<dl><dt>${t('What these results are', '결과의 성격')}</dt><dd>${t(
          'Simulated cases. The Engineering Notes author fixed the policy, the inputs, the rules and the reference decision before running them. Agreement shows internal consistency only, not how often these situations occur or how a product performs.',
          '가상 사례입니다. Engineering Notes 작성자가 정책, 입력값, 판정 기준, 기준 판정을 실행 전에 정했습니다. 판정이 일치한다는 것은 내부 일관성을 뜻하며, 실제 발생 빈도나 제품 성능을 뜻하지 않습니다.',
        )}</dd><dt>${t('How they were produced', '실행 방식')}</dt><dd>${t(
          'Each rule is a SQL expression evaluated in an in-memory SQLite database by Python 3.12 on Linux. Each exercise ran twice and both runs match. Missing evidence stays unresolved instead of turning into a yes or no.',
          '판정 기준마다 SQL 조건식을 Linux의 Python 3.12와 메모리 SQLite로 계산했습니다. 실습마다 두 번 실행했고 두 결과가 같습니다. 기록이 없는 값은 예나 아니요로 바꾸지 않고 판단 보류로 남깁니다.',
        )}</dd><dt>${t('In this browser', '이 화면에서 하는 일')}</dt><dd>${t(
          'The page reads the saved results only. Your calls stay in this browser.',
          '저장된 결과만 읽습니다. 내가 고른 판정은 이 브라우저에만 저장됩니다.',
        )}</dd></dl><a class="guideAction" href="https://github.com/Munsik/engineering-notes/tree/8261b4abce6278db30227b168e53723195e7247f/labs/security/decisions">${t('Plans and recorded runs', '실행 계획과 기록 보기')} ${arrow}</a>`,
      );
      return;
    }
    if (home || mythPage) {
      const sections = [
        [
          t('Recorded results', '측정 결과'),
          t(
            'We ran Elasticsearch 9.6.0 locally and saved the rankings. The airline example and the first SciFact experiment use Python for reranking.',
            '로컬 Elasticsearch 9.6.0으로 검색한 결과를 저장해 두었습니다. 항공사 예제와 첫 번째 논문 검색 실험에서는 reranking을 Python으로 수행했습니다.',
          ),
        ],
        [
          t('Simulations', '시뮬레이션'),
          t(
            'Use saved results to change the rank fusion constant, time limit or reranking rule. No cluster is needed.',
            'RRF rank_constant, 목표 응답 시간, reranking 조건을 바꾸면 브라우저가 저장된 결과로 다시 계산합니다. 별도의 클러스터는 필요 없습니다.',
          ),
        ],
        [
          t('Try your own query', '내 검색어로 검색'),
          t(
            'Search 5,183 abstracts in English using models downloaded to your browser. This search does not call Elasticsearch.',
            '검색 모델을 브라우저로 내려받아 논문 초록 5,183건을 영어로 검색합니다. 검색어는 Elasticsearch로 전송되지 않습니다.',
          ),
        ],
        [
          t('Run Elasticsearch yourself', '내 환경에서 재현하기'),
          t(
            'Each lab links to its setup instructions under Environment. The Basic vs Trial lab uses two separate local nodes.',
            '각 단계의 실험 환경 화면에서 실행 방법과 코드를 볼 수 있습니다. Basic과 Trial 비교에는 별도의 로컬 노드 두 개를 사용했습니다.',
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
              '이 기기에서 직접 모델을 실행해 영어 검색어로 검색합니다. 처음 검색할 때 모델을 내려받습니다.',
            )
          : replay
            ? t(
                'The browser recalculates outcomes from experiment 002. Changing a setting does not time a new search.',
                '실험 002에서 저장한 순위와 응답 시간으로 브라우저에서 다시 계산합니다. 설정을 바꿔도 응답 시간을 새로 측정하지는 않습니다.',
              )
            : t(
                'Explore saved results from a local test. This page does not connect to a running cluster.',
                '로컬 테스트에서 저장한 결과를 보여 줍니다. 이 화면은 실제 클러스터에 연결하지 않습니다.',
              ),
      ],
      [t('Data', '데이터'), dataset],
      [live ? t('Engine', '검색 엔진') : t('Original run', '측정 환경'), engine],
      [
        t('How it works', '처리 방식'),
        live
          ? t(
              'Browser BM25 and quantized MiniLM models. Timings depend on this device.',
              '브라우저용 BM25와 양자화한 MiniLM 모델을 씁니다. 기기에 따라 속도가 다릅니다.',
            )
          : airline || current === '001'
            ? t(
                'Elasticsearch retrieves 50 candidates with BM25. A local MiniLM model rescores the first 10, 30 or 50.',
                'Elasticsearch가 BM25로 후보 50개를 찾고, 로컬 MiniLM 모델이 그중 상위 10개, 30개 또는 50개를 rerank했습니다.',
              )
            : current === '011'
              ? t(
                  'Basic accepted query + knn and client fusion via _msearch. Built-in RRF and Linear ran on Trial.',
                  'Basic에서는 query + knn과 _msearch를 사용했습니다. 내장 RRF와 Linear는 Trial에서 실행했습니다.',
                )
              : korean
                ? t(
                    'Local Nori, vector models and a simulated support queue. The routing experiments also use Gemma 4.',
                    'Nori와 벡터 모델로 로컬에서 검색한 기록입니다. 문의 분류 실험에는 Gemma 4도 사용했습니다.',
                  )
                : native
                  ? t(
                      'One primary shard on a local Trial node. Elasticsearch combines rankings. MiniLM runs on a separate local endpoint for reranking.',
                      '로컬 Trial 노드의 기본 shard 한 개에서 검색했습니다. 순위 결합은 Elasticsearch가, rerank 점수 계산은 별도의 로컬 MiniLM 모델이 맡았습니다.',
                    )
                  : t(
                      'Elasticsearch retrieved keyword and vector results. Python combined the two lists using RRF. MiniLM reranked the top 30.',
                      'Elasticsearch로 키워드 검색과 벡터 검색을 하고, Python에서 두 결과를 RRF로 합쳤습니다. Reranking 실험에서는 MiniLM이 상위 30개를 다시 채점했습니다.',
                    ),
      ],
    ];
    pop(
      t('Lab environment', '실험 환경'),
      `${labFlow(t, current, live)}<dl>${lines.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl><a class="guideAction" href="${repo}/tree/main/experiments/${path}">${t('Setup and source code', '재현 방법과 소스 코드')} ${arrow}</a>`,
    );
  };
  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-env]')) environment();
  });
  if (home) {
    document.title = t('Search experiments', '검색 실험실') + ' | Engineering Mythbusters';
    main.innerHTML = `<div class="starter"><div class="startStory"><div class="guideTag">${t('TRY IT FIRST', '먼저 해 보기')}</div>
 <h1 id="startTitle"></h1>
 <p id="storyLead"></p>
 <p id="startResult" role="status"></p>
 <a id="continue" class="guideAction" hidden href="${href('pilot')}">${t('Compare 10 and 30 results', '10개와 30개 비교하기')} ${arrow}</a>
 <button id="tryRank" class="guideAction" disabled>${t('Rerank the results', '검색 결과 rerank하기')} ${arrow}</button>
 </div>
 <div class="sampleBoard">
 <div class="sampleQuery">${icon(glyphs[0], 20)}${t('Can I bring a guitar on board?', '기타를 기내에 가지고 탈 수 있나요?')}</div>
 <div id="startRanks"></div><div class="sampleCaption">${t('Fictional airline · Recorded results', '가상 항공사 · 측정 결과')}</div>
 </div></div>
 <section class="mythTeaser" id="mythTeaser" hidden><div class="courseHeading"><h2>${t('Heard any of these?', '이런 말, 들어 보셨나요?')}</h2><a class="textlink" href="${href('myths')}">${t('All claims', '전체 보기')} ${icon('M9 6l6 6-6 6', 14)}</a></div><ul></ul></section>
 <div class="courseHeading"><h2>${t('Choose a learning path', '주제 고르기')}</h2><button data-env>${t('Lab environment', '실험 환경')} ${icon('M9 6l6 6-6 6', 14)}</button></div>
 <div class="courseList">${tracks.map((c, i) => `<section><div class="courseIcon">${icon(glyphs[i], 21)}</div><div><h3>${c.title}</h3><p>${c.blurb}</p></div><a href="${href(c.steps[0])}" aria-label="${c.title} · ${t('Start', '시작하기')}">${t('Start', '시작하기')} ${arrow}</a></section>`).join('')}</div>
 <div class="quickStart"><b>${t('Have a query in mind?', '직접 검색해 보고 싶다면')}</b><a href="${url('retrieval/?mode=live')}">${t('Search in your browser', '브라우저에서 직접 검색')} ${arrow}</a></div>`;
    if (window.mythBoard) {
      // One claim per topic, plus the deadline question that cuts across all of them.
      const { myths, topics } = window.mythBoard(t);
      const picks = ['rerank-depth', 'int8-disk', 'synonym-live', 'ack-complete'];
      const box = $('mythTeaser');
      box.querySelector('ul').innerHTML = picks
        .map((id) => {
          const m = myths.find((x) => x.id === id);
          const u = new URL(href('myths'));
          u.searchParams.set('myth', id);
          return `<li><a href="${u.href}"><small>${topics.find(([k]) => k === m.topic)[1]}</small>${m.claim}</a></li>`;
        })
        .join('');
      box.hidden = false;
    }
    const courses = main.querySelectorAll('.courseList section');
    tracks.forEach((course, i) => {
      const history = lessonHistory(course, pages, href);
      const card = courses[i],
        start = card.querySelector('a');
      const note = document.createElement('small');
      note.className = 'courseProgress';
      card.querySelector('h3').after(note);
      function show() {
        const saved = history.resume();
        const total = course.steps.length;
        note.textContent = t(total + ' steps · about 10 min', total + '단계 · 약 10분');
        start.href = saved?.href || href(course.steps[0]);
        start.innerHTML =
          (saved?.done === total
            ? t('Review', '다시 보기')
            : saved
              ? t('Resume', '이어서 하기')
              : t('Start', '시작하기')) +
          ' ' +
          arrow;
        start.setAttribute('aria-label', course.title + ' · ' + start.textContent.trim());
        if (!saved) return;
        note.append(
          ' · ' +
            t(`${saved.done}/${total} completed`, `${saved.done}/${total}단계 완료`) +
            ' · ' +
            saved.title,
        );
        const reset = document.createElement('button');
        reset.textContent = t('Clear progress', '진행 상황 초기화');
        reset.setAttribute('aria-label', course.title + ' · ' + reset.textContent);
        reset.onclick = () => {
          history.reset();
          show();
          start.focus();
        };
        note.append(reset);
      }
      show();
      window.addEventListener('pageshow', show);
    });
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
          $('startTitle').textContent = after
            ? t('The right article is now first', '10위였던 정답 문서가 1위로 올라왔습니다')
            : t('Why is the right answer in tenth place?', '원하는 답이 왜 10위에 있을까요?');
          $('storyLead').textContent = after
            ? t(
                'A model read the question alongside each of the first 30 articles and changed their order. This is called reranking.',
                '모델이 검색 결과 30개를 문의 내용과 하나씩 비교해 순서를 다시 매겼습니다. 이 과정을 reranking이라고 합니다.',
              )
            : t(
                'You want to fly with a guitar, but the first result is a guitar event. Can you bring the cabin policy to the top?',
                '기타를 기내에 가지고 탈 수 있는지 검색했더니 기타 체험 행사가 먼저 나옵니다. 악기 반입 안내를 맨 위로 올려 볼까요?',
              );
          $('continue').hidden = !after;
          btn.className = after ? 'rewind' : 'guideAction';
          btn.innerHTML = after
            ? t('Try again', '다시 해보기')
            : t('Rerank the results', '검색 결과 rerank하기') + ' ' + arrow;
          $('startResult').textContent = after
            ? t(
                'Would reranking just 10 articles work as well?',
                '상위 10개만 rerank해도 같은 결과가 나올까요?',
              )
            : '';
          btn.onclick = () => {
            const u = new URL(location.href);
            if (after) u.searchParams.delete('example');
            else u.searchParams.set('example', 'reranked');
            history.replaceState(null, '', u);
            render(!after);
            if (!after) $('continue').focus({ preventScroll: true });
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
  if (mythPage || practicePage) return;
  const lesson = window.labLessons(t)[current + (live ? 'live' : '')];
  const mode = ['001', '002'].includes(current);
  const info = document.createElement('div');
  info.className = 'lessonInfo';
  info.innerHTML = `<div class="trail"><a href="${href('home')}">${t('Start', '처음')}</a> / ${track.title} / <b>${t('Step ' + (index + 1) + ' of ' + track.steps.length, track.steps.length + '단계 중 ' + (index + 1) + '단계')}</b></div>
<button data-env class="envButton"><span>${mode && !live ? 'SciFact · ' + t('300 queries', '쿼리 300개') : status}</span>${t('Environment', '실험 환경')} ${icon('M9 6l6 6-6 6', 14)}</button>`;
  main.prepend(info);

  const progress = lessonHistory(track, pages, href);
  const layout = document.createElement('div');
  layout.className = 'viewBar';
  const route = current === '001' ? 'reranking.html' : 'retrieval/';
  layout.innerHTML = `<div class="layoutChoice" role="group" aria-label="${t('View', '보기 방식')}">
  <button data-layout-choice="guide">${t('Guided lab', '따라 해 보기')}</button><button data-layout-choice="play">${t('Playground', '직접 실험하기')}</button></div>
  ${mode ? `<a class="liveJump" href="${url(route + '?mode=live')}">${t('Try your own query', '내 검색어로 검색')} ${arrow}</a>` : ''}
  <button class="presentBtn" id="present" aria-pressed="false"></button>`;
  info.after(layout);
  const controls = layout.querySelectorAll('[data-layout-choice]');
  const record = () => {
    if (!live) progress.save(current);
  };
  const linkView = () => {
    for (const a of document.querySelectorAll('[data-lesson-link],.stepEnd a')) {
      const u = new URL(a.href);
      if (u.pathname === root.pathname || u.searchParams.has('mode')) continue;
      if (document.body.dataset.layout === 'play') u.searchParams.set('ui', 'play');
      else u.searchParams.delete('ui');
      a.href = u.href;
    }
  };
  const setView = (value, update = true) => {
    document.body.dataset.layout = value;
    for (const button of controls)
      button.setAttribute('aria-pressed', String(button.dataset.layoutChoice === value));
    if (update) {
      const u = new URL(location.href);
      if (value === 'play') u.searchParams.set('ui', 'play');
      else u.searchParams.delete('ui');
      history.replaceState(null, '', u);
      record();
      linkView();
      window.dispatchEvent(new Event('labview'));
    }
  };
  for (const button of controls)
    button.onclick = () => {
      const value = button.dataset.layoutChoice;
      if (live) {
        const back = new URL(href(current));
        if (value === 'play') back.searchParams.set('ui', 'play');
        const id = new URLSearchParams(location.hash.slice(1)).get('id');
        if (id && /^\d+$/.test(id)) back.searchParams.set('id', id);
        location.assign(back.href);
      } else setView(value);
    };
  if (live) {
    controls[1].removeAttribute('aria-pressed');
    controls[1].textContent = t('Playground', '직접 실험하기');
    const badge = document.createElement('strong');
    badge.className = 'liveBadge';
    badge.textContent = t('Live search', '내 검색어로 검색');
    layout.querySelector('.layoutChoice').append(badge);
    layout.querySelector('.liveJump').remove();
  } else {
    setView(params.get('ui') === 'play' ? 'play' : 'guide', false);
    window.addEventListener('pagehide', record);
    window.addEventListener('pageshow', record);
  }
  // Each analysis stays accessible without leaving the example.
  const fold = (selector, label) => {
    const nodes = [...main.querySelectorAll(selector)];
    if (!nodes.length) return;
    const details = document.createElement('details');
    details.className = 'extraStudy';
    const summary = document.createElement('summary');
    summary.textContent = label;
    details.append(summary);
    nodes[0].before(details);
    details.append(...nodes);
    const sync = () => {
      details.open = document.body.dataset.layout === 'play';
    };
    sync();
    if (location.hash && details.contains(document.getElementById(location.hash.slice(1))))
      details.open = true;
    window.addEventListener('labview', sync);
  };
  window.foldStudy = fold;
  if (!live) {
    if (current === 'pilot')
      fold(
        '.runinfo,#compare,.audit,.note',
        t('Compare all 15 questions and response times', '문의 15개 전체 결과와 응답 시간 비교'),
      );
    if (current === '001') {
      const rankSync = () => {
        $('rankDetails').open = document.body.dataset.layout === 'play';
      };
      window.addEventListener('labview', rankSync);
      fold('#graded', t('Read the ranked papers', '논문 목록과 초록 보기'));
      fold('#benchdata .facts', t('How to interpret the benchmark', '전체 결과 해석 방법'));
    }
    if (current === '002') {
      $('measured').before($('explorer'));
      fold('#grid,#toolbar', t('See the papers in all four lists', '네 가지 검색 결과 펼쳐 보기'));
      fold(
        '[data-recovery]:not(#fullMetrics)',
        t('Explore the 36 queries BM25 missed', 'BM25가 놓친 쿼리 36개 비교하기'),
      );
    }
    if (current === '011')
      fold(
        '#detail,#ops',
        t('Inspect individual rankings and resource use', '쿼리별 순위와 리소스 사용량 살펴보기'),
      );
  }
  const present = $('present');
  const presentMode = (on) => {
    document.body.classList.toggle('presenting', on);
    present.setAttribute('aria-pressed', String(on));
    present.textContent = on ? t('Exit presentation', '발표 종료') : t('Present', '발표 모드');
    try {
      sessionStorage.setItem('mythbusters:present', on ? '1' : '0');
    } catch {}
    window.dispatchEvent(new Event('resize'));
  };
  let presenting = false;
  try {
    presenting = sessionStorage.getItem('mythbusters:present') === '1';
  } catch {}
  presentMode(presenting);
  present.onclick = () => presentMode(!document.body.classList.contains('presenting'));
  document.addEventListener('keydown', (e) => {
    if (
      e.key === 'Escape' &&
      !document.querySelector('dialog[open]') &&
      document.body.classList.contains('presenting')
    )
      presentMode(false);
  });
  if (current === 'pilot')
    document.title = t('Airline example', '항공사 검색 예제') + ' | Engineering Mythbusters';
  const intro = main.querySelector(
    mode ? '#' + (live ? 'live' : 'benchmark') + ' .intro' : '.intro',
  );
  if (!live && intro) {
    if (current === 'pilot')
      intro.querySelector('h1').textContent = t(
        'How many results should we rerank?',
        '몇 개를 rerank해야 원하는 답이 맨 위로 올라올까요?',
      );
    if (current === '004' || current === 'budget') {
      intro.querySelector('h1').textContent =
        current === '004'
          ? t('How should we combine the two rankings?', '두 검색 결과를 어떻게 합칠까요?')
          : t('How fast does search need to be?', '검색 응답 시간은 얼마까지 허용할 수 있을까요?');
      document.title = intro.querySelector('h1').textContent + ' | Engineering Mythbusters';
    }
  }
  if (intro) intro.querySelector('p').textContent = lesson.intro;
  const examples = {
    pilot: '12',
    '001': '800',
    '002': '800',
    es: '1191',
    '005': '198',
    '006': '1',
    '003': '4',
    '007': '4',
    '008': '4',
  };
  const sample = examples[current];
  if (!live && sample && intro) {
    const reset = document.createElement('button');
    reset.className = 'returnExample';
    reset.hidden = true;
    reset.textContent =
      current === 'pilot'
        ? t('Back to the guitar question', '기타 반입 문의로 돌아가기')
        : t('Back to example #' + sample, '예시 ' + sample + '번으로 돌아가기');
    intro.after(reset);
    window.describeExample = (id, restore) => {
      const other = String(id) !== sample;
      const message =
        current === 'pilot'
          ? t(
              'Compare the two lists. Which answers moved into the top ten?',
              '두 결과를 비교해 보세요. 어떤 문서가 새로 10위 안에 들어왔나요?',
            )
          : korean
            ? t(
                'Compare the selected ticket with the articles returned by each search method.',
                '선택한 문의의 정답 도움말 문서를 각 검색 방식이 찾았는지 확인해 보세요.',
              )
            : current === '005'
              ? t(
                  'How many of the exact top ten remain after quantization?',
                  '벡터를 양자화해도 exact kNN 상위 10개 중 몇 개가 남을까요?',
                )
              : current === '006'
                ? t(
                    'How many papers pass the filter in each list?',
                    '방식별로 필터 조건에 맞는 논문이 몇 건 남았나요?',
                  )
                : current === '001'
                  ? t(
                      'Try another cutoff. Did the score change for this query?',
                      'Rerank할 문서 수를 바꿔 보세요. 이 쿼리의 점수는 어떻게 달라졌나요?',
                    )
                  : t(
                      'Compare the first relevant result in each list. Does combining the lists move it up or down?',
                      '검색 결과마다 관련 논문이 처음 나온 순위를 비교해 보세요. 두 결과를 합치면 순위가 어떻게 달라지나요?',
                    );
      intro.querySelector('p').textContent = other ? message : lesson.intro;
      reset.hidden = !other;
      reset.onclick = () => {
        restore(sample);
        intro.querySelector('h1').tabIndex = -1;
        intro.querySelector('h1').focus();
      };
    };
  }
  if (current === 'pilot') {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'openSettings';
    button.textContent = t('Set a latency budget in Playground', '직접 실험하기에서 목표 응답 시간 설정');
    button.onclick = () => {
      setView('play');
      $('budget').focus();
    };
    main.querySelector('.config .controls').append(button);
  }
  const next = track.steps[index + 1],
    prev = track.steps[index - 1];
  const end = document.createElement('div');
  end.className = 'stepEnd';
  const target = next || 'home';
  const back = prev || 'home';
  end.innerHTML = `<a class="goBack" href="${href(back)}"><small>← ${t('Previous', '이전')}</small>${pages[back][1]}</a><a class="goNext" href="${href(target)}"><small>${next ? t('Next', '다음') : t('Choose another path', '다른 주제 보기')} →</small>${pages[target][1]}</a>`;
  if (live) {
    const link = end.querySelector(current === '001' ? '.goNext' : '.goBack');
    const destination = url(
      current === '001' ? 'retrieval/?mode=live' : 'reranking.html?mode=live',
    );
    const update = () => {
      const u = new URL(destination);
      const text = $('phrase').value.trim();
      if (text) u.hash = new URLSearchParams({ text }).toString();
      link.href = u.href;
    };
    $('phrase').addEventListener('input', update);
    link.addEventListener('click', update);
    update();
  }
  if (!live) {
    end.querySelector('.goNext').addEventListener('click', () => progress.save(current, true));
    record();
  }
  const bridge = document.createElement('p');
  bridge.className = 'upNext';
  const label = document.createElement('b');
  label.textContent = next
    ? t('What’s next?', '다음 실험')
    : t('Applying this in production', '실무에 적용할 때');
  bridge.append(label, lesson.why);
  end.prepend(bridge);
  const notes = main.querySelector('footer');
  if (notes) notes.before(end);
  else main.append(end);
  if (!live) linkView();
  if (lesson.question) {
    const check = document.createElement('details');
    check.className = 'lessonCheck';
    check.innerHTML = `<summary>${t('Check your understanding', '이해한 내용 확인하기')}</summary><p>${lesson.question}</p>
    <div>${lesson.answers.map((answer) => `<button type="button" aria-pressed="false">${answer}</button>`).join('')}</div>
    <p role="status"></p>`;
    const answers = check.querySelectorAll('button');
    answers.forEach(
      (button, i) =>
        (button.onclick = () => {
          answers.forEach((b) => b.setAttribute('aria-pressed', String(b === button)));
          const ok = i === lesson.correct;
          check.querySelector('[role=status]').textContent =
            (ok ? t('Correct. ', '맞습니다. ') : t('Try again. ', '다시 생각해 보세요. ')) +
            lesson.reason;
        }),
    );
    end.before(check);
  }
  // Keep external reading links outside .stepEnd so query IDs and view flags stay in this lab.
  const reading = {
    pilot: ['12-context-metrics', t('How ranking metrics work', '검색 순위와 점수 읽는 법')],
    '001': [
      '12-context-metrics',
      t('When a high score hides missing evidence', '점수가 높아도 정답 문서가 빠질 수 있는 이유'),
    ],
    '003': ['04-korean-analysis', t('Korean text analysis with Nori', 'Nori로 한국어 분석하기')],
    '005': [
      '08-model-dependency',
      t('Changing an embedding model', '임베딩 모델을 바꿀 때 확인할 것'),
    ],
    '006': ['02-query-dsl', t('Filters in Query DSL', 'Query DSL 필터 사용법')],
    '007': [
      '08-model-dependency',
      t('Changing an embedding model', '임베딩 모델을 바꿀 때 확인할 것'),
    ],
    '008': [
      '07-context-assembly',
      t('What actually reaches the model?', '모델이 실제로 받는 문서'),
    ],
    '009': ['10-rag-evaluation', t('Evaluating RAG answers', 'RAG 답변 평가하기')],
    '010': ['12-context-metrics', t('Choosing a ranking metric', '검색 평가 지표 고르기')],
    budget: ['07-context-assembly', t('What to pass to the model', '모델에 넘길 문서 고르기')],
  };
  const [slug, text] = reading[current] || [
    '06-retrieval-layer',
    t('Designing retrieval for RAG', 'RAG 검색 단계 설계하기'),
  ];
  const related = document.createElement('nav');
  related.className = 'notesLinks';
  related.setAttribute('aria-label', t('Further reading', '더 알아보기'));
  related.innerHTML = `<a data-notes-article href="${notesRoot}search/${slug}/">Engineering Notes · ${text}</a>
    <a href="${notesRoot}workshops/#search-lab">${t('Build a search demo', '검색 데모 직접 구현하기')} →</a>`;
  end.after(related);
  // Link each lab to the claims it tests. The claim text lives in one file.
  if (!live) {
    const add = () => {
      const tested = window.mythBoard(t).myths.filter((m) => m.lab === current);
      for (const m of tested.reverse()) {
        const a = document.createElement('a');
        const u = new URL(href('myths'));
        u.searchParams.set('myth', m.id);
        a.href = u.href;
        a.dataset.mythLink = m.id;
        a.textContent = t('Myth check · ', '오해와 진실 · ') + m.claim;
        related.prepend(a);
      }
    };
    if (window.mythBoard) add();
    else {
      const script = document.createElement('script');
      script.src = new URL('myths/content.js', root).href;
      script.onload = add;
      document.head.append(script);
    }
  }
  // Only share an ID where it refers to the same question in both datasets.
  if (!live && (korean || (track === tracks[0] && current !== 'pilot'))) {
    let selected;
    window.linkRankingExample = (q) => {
      selected = q;
      for (const a of document.querySelectorAll('[data-lesson-link], .stepEnd a')) {
        const dest = a.dataset.lessonLink || (a.classList.contains('goNext') ? target : back);
        if (!track.steps.includes(dest) || dest === 'pilot') continue;
        const url = new URL(href(dest));
        if (!(korean && +q > 30 && ['003', '007'].includes(dest))) url.searchParams.set('id', q);
        a.href = url.href;
      }
      linkView();
    };
    dialog.addEventListener('toggle', () => {
      if (dialog.open && selected) window.linkRankingExample(selected);
    });
  }
};

// Save only the settings of a recorded example, never free text or a URL.
function lessonHistory(track, pages, href) {
  const key = 'mythbusters:path:' + track.steps[0];
  const fields = [
    'id',
    'q',
    'base',
    'window',
    'budget',
    'rows',
    'filter',
    'group',
    'ms',
    'k',
    'rrf',
    'top',
    'method',
    'workers',
    'repeat',
    'scope',
    'tie',
    'ui',
    'details',
  ];
  function read() {
    try {
      const state = JSON.parse(localStorage.getItem(key));
      if (state && track.steps.includes(state.last) && Array.isArray(state.done)) return state;
    } catch {}
    return { done: [] };
  }
  return {
    resume() {
      const state = read();
      if (!state.last) return null;
      const url = new URL(href(state.last));
      for (const name of fields)
        if (typeof state.settings?.[name] === 'string')
          url.searchParams.set(name, state.settings[name]);
      return {
        href: url.href,
        title: pages[state.last][1],
        done: track.steps.filter((id) => state.done.includes(id)).length,
      };
    },
    save(last, completed = false) {
      const state = read(),
        params = new URLSearchParams(location.search);
      if (completed && !state.done.includes(last)) state.done.push(last);
      const settings = Object.fromEntries(
        fields.filter((name) => params.has(name)).map((name) => [name, params.get(name)]),
      );
      try {
        localStorage.setItem(key, JSON.stringify({ last, done: state.done, settings }));
      } catch {}
    },
    reset() {
      try {
        localStorage.removeItem(key);
      } catch {}
    },
  };
}

function labFlow(t, id, live) {
  const model = t('Embeddings', '임베딩');
  const labels = live
    ? [
        t('Your query', '내 검색어'),
        id === '001' ? 'BM25' : 'BM25 + ' + model,
        id === '001' ? 'MiniLM' : t('RRF · optional reranking', 'RRF · 선택적 reranking'),
        t('Browser results', '브라우저 결과'),
      ]
    : ['pilot', '001'].includes(id)
      ? [
          'Elasticsearch · BM25',
          t('50 candidates', '후보 50개'),
          'MiniLM',
          t('New ranks', 'Rerank 결과'),
        ]
      : ['002', '004', 'budget', '010'].includes(id)
        ? [
            'Elasticsearch',
            'BM25 + ' + t('vectors', '벡터'),
            'Python · RRF',
            id === '004'
              ? t('Recalculate ranks', '순위 재계산')
              : id === 'budget'
                ? t('Check deadline', '목표 시간 내 도착 여부')
                : id === '010'
                  ? t('Rerank if needed', '조건부 reranking')
                  : t('MiniLM · top 30', 'MiniLM · 상위 30개'),
          ]
        : id === '011'
          ? [
              'BM25 + kNN',
              t('App or Elasticsearch', '애플리케이션 또는 Elasticsearch'),
              'RRF / Linear',
              t('Top 10', '상위 10개'),
            ]
          : id === '005'
            ? [
                model,
                t('Exact or HNSW', 'Exact kNN 또는 HNSW'),
                t('Top 10', '상위 10개'),
                t('Overlap', '겹침률'),
              ]
            : id === '006'
              ? [
                  t('Filter condition', '필터 조건'),
                  t('During or after kNN', 'kNN 검색 중 또는 후'),
                  t('Eligible results', '필터 조건에 맞는 문서'),
                ]
              : id === 'es'
                ? [
                    'BM25 + kNN',
                    'Elasticsearch · Trial',
                    'RRF / Linear',
                    t('Compare ranks', '순위 비교'),
                  ]
                : id === '007'
                  ? [
                      t('Korean ticket', '한국어 문의'),
                      'BGE-M3 / EmbeddingGemma 2',
                      t('Compare ranks', '순위 비교'),
                    ]
                  : id === '003'
                    ? [
                        t('Korean ticket', '한국어 문의'),
                        'Nori / BGE-M3',
                        t('Compare rankings', '순위 비교'),
                      ]
                    : [
                        id === '009' ? 'Nori BM25' : t('Nori or hybrid', 'Nori 또는 하이브리드'),
                        t('Up to 3 articles', '도움말 문서 최대 3개'),
                        'Gemma 4',
                        id === '009'
                          ? t('Retry on NONE', 'NONE이면 재검색')
                          : t('Code or NONE', '코드 또는 NONE'),
                      ];
  return `<ol class="labFlow" aria-label="${t('Processing steps', '처리 순서')}">${labels.map((x) => `<li>${x}</li>`).join('')}</ol>`;
}
