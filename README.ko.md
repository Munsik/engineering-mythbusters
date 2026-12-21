[English](README.md) · **한국어**

# Engineering Mythbusters

[실험실 열기](https://munsik.github.io/engineering-mythbusters/?lang=ko) · [오해와 진실](https://munsik.github.io/engineering-mythbusters/myths/?lang=ko) · [보안 판단 실습](https://munsik.github.io/engineering-mythbusters/security/?lang=ko) · [검색 설계](https://munsik.github.io/engineering-notes/search/06-retrieval-layer/) · [전체 실험](https://munsik.github.io/engineering-notes/experiments/) · [다음 실험](ROADMAP.md)

**기타를 기내에 들고 탈 수 있을까요?** 키워드 검색에서는 기타 행사 안내가 1위이고 기내 반입 규정은 10위입니다. 항공사 예제에서 reranking을 거친 뒤 승객에게 어떤 문서가 전달될지 살펴보세요. 후보를 늘렸을 때 오히려 순위가 나빠지는 질문도 있습니다.

## 실험을 고르는 법

- 시간이 짧다면 [**오해와 진실**](https://munsik.github.io/engineering-mythbusters/myths/?lang=ko)부터 여세요. Elasticsearch 검색과 운영에서 흔한 오해 29가지 중 하나를 고르고 맞다, 아니다, 조건에 따라 다르다 중에서 먼저 판단합니다. 그다음 측정 결과와 비교합니다. 먼저 내 환경(하는 일, 데이터 언어, 라이선스, 응답시간 예산, 수집량)을 고르면 맞는 항목이 앞으로 오고, 항목마다 내 조건으로 측정한 결과인지 알려 줍니다. 여러 값으로 측정한 항목은 내 값을 넣으면 그 안에 들어가는 측정값을 보여 주고, 측정값 사이는 추정하지 않습니다. 항목마다 내 클러스터에서 실행할 요청도 있습니다. 응답을 붙여 넣으면 브라우저 안에서 공개 실측과 나란히 비교하며, 붙여 넣은 내용은 저장하거나 보내지 않습니다. 판정마다 조건을 바꿔 볼 수 있는 차트가 있고, 근거는 실측·Elastic 문서·추정·해석으로 구분해 표시합니다. 결과를 만든 실험으로 바로 이동할 수 있습니다. 15가지는 이 저장소의 실험 파일에서 [`scripts/myth_facts.py`](scripts/myth_facts.py)가 수치를 가져옵니다. 14가지는 [Engineering Notes](https://munsik.github.io/engineering-notes/)가 공개한 원본 결과를 [`scripts/notes_facts.py`](scripts/notes_facts.py)가 고정된 커밋에서 읽고 파일마다 대조합니다. 2026년 12월 21일에는 Notes 글을 다시 실측하고 검수하는 engineering-notes #100의 최신 커밋(dd9c851)에서도 같은 파일이 바이트 단위로 같았고, 판정과 실무 권장도 그 검수 내용에 맞췄습니다. 접근 제어, ML job 수, Query DSL, RAG 평가처럼 #100에서 결과가 아직 바뀌고 있는 주제는 넣지 않았습니다. 측정 결과가 Elastic 공식 문서와 다른 항목은 문서 내용을 함께 보여 주고 측정 조건을 밝히며, 측정 결과를 문서의 정정으로 제시하지 않습니다.
- 보안 판단을 연습하고 싶다면 [**보안 판단 실습**](https://munsik.github.io/engineering-mythbusters/security/?lang=ko)을 여세요. Engineering Notes의 보안 판단 실습 34개를 옮겼습니다. 탐지 설계, 계정과 권한, 내부 정보 유출, AI 에이전트, 보안 아키텍처, 통제 효과 검증 분야의 가상 사례입니다. 정책을 읽고 사례를 먼저 판정한 뒤, 같은 기록에 판정 기준별로 적용한 결과와 기준마다 정책과 다른 판정이 몇 건인지 확인합니다. 13개 실습에는 새 기록과 두 가지 기준으로 다시 시험한 추가 시험이 있습니다. 추가 시험은 따로 보여 주고 기본 사례의 결과와 합산하지 않습니다. 반출 승인을 어디서 다시 확인할지, 어떤 반출 경보부터 조사할지, 조건을 추가하면 어떤 사건을 놓치는지 직접 조작해 보는 Notes 실습 3개도 각 분야 맨 앞에 있습니다. 이 실습의 모듈은 `docs/security/notes/`에 바이트 단위로 그대로 복사했고, CI가 그 뒤의 Notes 검증(송신·수신 기록 두 번 일치, Python 결과와 32가지 조건 조합 일치)을 함께 실행합니다. 제품을 측정한 결과가 아닙니다. 사례, 정책, 판정 기준, 기준 판정을 모두 Notes 작성자가 정했으므로 일치 여부는 내부 일관성만 보여 줍니다. [`scripts/security_facts.py`](scripts/security_facts.py)가 같은 고정 커밋에서 실행 계획, 두 번의 실행 기록(labs/security/rechecks의 추가 시험 기록 포함), 기준 설명, 글의 사례표를 읽고, 두 실행과 두 언어가 같은지 확인한 뒤 파일마다 SHA-256을 기록합니다. 실습 데이터는 engineering-notes #100의 최신 커밋(3784253)에서도 같습니다. 핵심 판단 문구는 #100에서 아직 다듬고 있어 복사하지 않고 Notes 글로 연결합니다.
- **검색 품질 개선**에서는 후보 목록을, **Elasticsearch 구성**에서는 라이선스와 색인 설정을 비교합니다. **한국어 상담과 RAG**에서는 안내문 검색부터 문의 분류까지 따라갑니다. **실험 환경**을 열면 각각 어디서 측정했는지 나옵니다.
- 따라 해보기와 직접 실험하기는 저장된 실측 결과를 사용합니다. 단계별 문제를 풀고 다음으로 넘어가면 진도가 기록됩니다. 과정별로 이어서 하거나 초기화할 수 있습니다. 한 과정은 약 10분입니다. 발표 모드에서는 옆 메뉴가 숨겨지고 Esc로 돌아옵니다.
- 001과 002에서는 영어 검색어를 직접 입력할 수 있습니다. 계정 없이 브라우저에서 BM25와 양자화된 ONNX 모델을 실행합니다. 001에서 처음 rerank할 때 문서 외에 모델과 실행 파일 약 33MB를 받습니다. Off를 선택하면 키워드로만 검색합니다. 새 질문에는 관련성 정답이 없습니다.
- 언어를 바꿔도 설정은 유지됩니다. 실시간 검색은 다시 실행하세요. 진도에는 검색어가 저장되지 않지만 공유 링크와 JSON에는 들어갈 수 있습니다. 항공사 자료 전체와 SciFact 주장 300개에 한국어 번역을 제공합니다. 사실과 다른 주장도 있습니다. 논문, 모델 입력과 정답은 영어 원문을 사용합니다.

| 실험 | 바로 가기 |
|---|---|
| 오해와 진실 | [흔한 오해 29가지, 먼저 판단하고 측정 결과로 확인](https://munsik.github.io/engineering-mythbusters/myths/?lang=ko) |
| 보안 판단 실습 | [가상 사례로 만든 실습 34개와 직접 조작 실습 3개](https://munsik.github.io/engineering-mythbusters/security/?lang=ko) |
| 항공사 예제 | [기타 기내 반입](https://munsik.github.io/engineering-mythbusters/pilot.html?lang=ko&q=12&window=10) |
| 001 · reranking | [후보 수 비교](https://munsik.github.io/engineering-mythbusters/reranking.html?lang=ko) · [실시간 검색](https://munsik.github.io/engineering-mythbusters/reranking.html?mode=live&lang=ko) |
| 002 · 검색 | [시간 내 근거 검색](https://munsik.github.io/engineering-mythbusters/retrieval/?lang=ko&ms=10&k=5#scenario) · [실시간 검색](https://munsik.github.io/engineering-mythbusters/retrieval/?mode=live&lang=ko) |
| Elasticsearch 실습 | [Elasticsearch 실험실](https://munsik.github.io/engineering-mythbusters/native/?lang=ko) |
| 003 · 한국어 검색 | [한국어 고객 문의](https://munsik.github.io/engineering-mythbusters/native/?lab=003&lang=ko) |
| 004 · RRF 설정 | [순위 결합 상수](https://munsik.github.io/engineering-mythbusters/retrieval/?top=5&rrf=5&lang=ko#fusion) |
| 005 · 벡터 양자화 | [벡터 양자화](https://munsik.github.io/engineering-mythbusters/native/?lab=005&lang=ko) |
| 006 · 필터 적용 시점 | [필터 적용 시점](https://munsik.github.io/engineering-mythbusters/native/?lab=006&lang=ko) |
| 007 · 임베딩 모델 | [임베딩 모델 비교](https://munsik.github.io/engineering-mythbusters/native/?lab=007&lang=ko) |
| 008 · RAG 문의 분류 | [검색 결과와 답변](https://munsik.github.io/engineering-mythbusters/native/?lab=008&lang=ko) |
| 009 · 답변 보류 후 재검색 | [답변 보류 후 재검색](https://munsik.github.io/engineering-mythbusters/native/?lab=009&lang=ko) |
| 010 · 조건부 reranking | [조건부 reranking](https://munsik.github.io/engineering-mythbusters/native/?lab=010&lang=ko) |
| 011 · Basic 하이브리드 검색 | [Basic과 Trial 비교](https://munsik.github.io/engineering-mythbusters/hybrid/?lang=ko) |

## 001 · 몇 건을 rerank해야 할까요?

[SciFact 실험](experiments/001-reranking/scifact/)은 질문 300개, 논문 초록 5,183개와 관련성이 확인된 질문·논문 쌍 339개를 사용했습니다. Elasticsearch 9.6.0에서 요청 1,200건의 BM25 후보를 구하고 로컬 FP32 MiniLM L6 모델로 상위 10·30·50건을 rerank했습니다. 브라우저는 토큰 처리와 정밀도가 다릅니다.

| reranking 후보 수 | nDCG@10 | MRR@10 | Recall@10 | 클라이언트 p95 |
| --- | ---: | ---: | ---: | ---: |
| BM25 단독 | 0.6606 | 0.6283 | 0.7843 | 4.2 ms |
| 10 | 0.6669 | 0.6390 | 0.7843 | 300.5 ms |
| 30 | 0.6748 | 0.6480 | 0.7859 | 780.5 ms |
| 50 | 0.6670 | 0.6413 | 0.7736 | 1,428.7 ms |

30건에서 50건으로 늘리자 질문 3개는 개선되고 279개는 같았으며 18개는 나빠졌습니다. 평균 nDCG@10 차이는 −0.00775였고 대응 표본 부트스트랩 95% 신뢰구간은 −0.01621~+0.00025로 0을 포함했습니다. p95는 648.3ms 늘었습니다. 46위에서 2위로 오른 [715번](https://munsik.github.io/engineering-mythbusters/?lang=ko&mode=benchmark&id=715&base=30&window=50)과 1위에서 4위로 내려간 [742번](https://munsik.github.io/engineering-mythbusters/?lang=ko&mode=benchmark&id=742&base=30&window=50)을 비교하세요. 이 환경에서 평균이 가장 좋았던 후보 수를 모든 검색에 적용할 수는 없습니다.

[순위 비교](docs/assets/scifact.png) · [실행 원본](docs/scifact/run.json) · [TREC로 대조한 점수와 구간](docs/scifact/summary.json)

### 항공사 예제

[기타 기내 반입](https://munsik.github.io/engineering-mythbusters/?lang=ko&q=12&base=0&window=30&budget=150&rows=5), 33위에서 2위로 오른 [지연 증명서](https://munsik.github.io/engineering-mythbusters/?lang=ko&q=20&base=30&window=50&budget=150&rows=5), 점수가 0.439에서 0.278로 떨어진 [포인트 승급](https://munsik.github.io/engineering-mythbusters/?lang=ko&q=16&base=30&window=50&budget=150&rows=10)을 비교하세요. p95 허용 시간을 100, 150, 250ms로 바꾸면 조건을 충족하는 설정 중 실측 평균이 가장 높은 것을 고릅니다.

| 후보 수 | 평균 nDCG@10 | 중앙값 | p95 | 150ms 초과 | BM25 대비 개선 / 동일 / 하락 |
| --- | ---: | ---: | ---: | ---: | ---: |
| BM25 단독 | 0.449 | 2.4 ms | 3.5 ms | 0 / 75 | — |
| 10 | 0.539 | 30.4 ms | 48.2 ms | 0 / 75 | 8 / 6 / 1 |
| 30 | 0.632 | 81.7 ms | 139.6 ms | 2 / 75 | 12 / 2 / 1 |
| 50 | 0.666 | 136.8 ms | 238.7 ms | 7 / 75 | 13 / 1 / 1 |

150ms 조건에서 30건이 가장 좋았지만 두 요청은 제한을 넘겼습니다. 20건을 늘리면 평균 nDCG@10은 0.034, p95는 99.1ms 늘었습니다. M4 Pro 한 대에서 가상 문서 80개와 영어 질문 15개로 네 조건을 다섯 번씩 측정했습니다. 시간 기록은 300건이지만 독립적인 질문은 15개입니다. [실험 절차](experiments/001-reranking/PROTOCOL.md)와 [한계](experiments/001-reranking/)를 참고하세요.

## 002 · 후보 목록에 정답이 없다면

[800번 질문](https://munsik.github.io/engineering-mythbusters/reranking.html?lang=ko&window=30&id=800)에서 BM25는 50위 안에 관련 논문을 올리지 못했습니다. [검색 단계](https://munsik.github.io/engineering-mythbusters/retrieval/?lang=ko&id=800#explorer)에서 벡터 검색은 2위, 하이브리드는 20위, reranking 후에는 1위였습니다. [834번](https://munsik.github.io/engineering-mythbusters/retrieval/?lang=ko&id=834#explorer)은 BM25가 찾았지만 하이브리드가 놓친 유일한 질문입니다.

- 상위 50건에서 벡터 검색은 누락 36건 중 23건을, 하이브리드는 21건을 되찾았습니다. 하이브리드는 기존 264건 중 263건을 유지했고 nDCG@10은 0.6894였습니다. 30건을 rerank하자 누락 질문 중 3건이 상위 10위로 추가 진입했지만 전체 적중 질문은 253개에서 246개로 줄었습니다.
- 상위 5건으로 줄이면 하이브리드는 300개 중 232개에서 근거를 찾았지만 앞서 놓친 36개에서는 하나도 찾지 못했습니다. 벡터 검색은 그중 11개를 찾았습니다. 004에서 RRF rank_constant를 바꿔 보세요. 이 설정들은 테스트 데이터에서 살펴본 값이므로 실제 조정에는 별도 데이터를 사용하세요.

[실험 방법](experiments/002-retrieval/) · [순위 변화](docs/assets/recovery.png) · [복구 결과 CSV](docs/retrieval/recovery.csv) · [실행 1,200건](docs/retrieval/run.json) · [점수](docs/retrieval/summary.json)

## 003~011 · Elasticsearch와 한국어 상담

로컬 Trial 노드에서 진행한 [Elasticsearch 실험](experiments/native/)의 nDCG@10은 Linear 0.7146, RRF 0.6887이었습니다. 두 방식 모두 233개 질문에서 상위 5건 안에 근거가 있었습니다. 시간에는 질문 임베딩이 빠져 있습니다. 브라우저 BM25와 Elasticsearch의 상위 10개 순서가 모두 같았던 질문은 300개 중 81개입니다. 한국어 상담은 가상 문의 중 답이 있는 30건과 없는 6건을 구분해 채점합니다.

[순위 원본](docs/native/scifact.json) · [대응 표본 구간](docs/native/analysis.json) · [추가 측정 5회](docs/retrieval/recheck.csv)

[011](experiments/011-hybrid/)에서 Elasticsearch 9.6.0 Basic은 `query + knn`과 `_msearch`를 허용했습니다. 클라이언트 결합은 Python에서 실행했습니다. 내장 RRF와 Linear는 Basic에서 라이선스 오류가 났고 Trial에서는 실행됐습니다. 두 Linear 구현의 점수는 0.7146으로 같았습니다. 같은 Trial 노드에서 내장 Linear의 HTTP 본문 전송량은 46% 줄었습니다. 응답 시간은 회차별로 달랐습니다. [507번](https://munsik.github.io/engineering-mythbusters/hybrid/?lang=ko&q=507#detail)에서 동점 처리 차이를 확인하세요.

[측정 구간 60개](docs/hybrid/metrics.csv) · [질문별 비교](docs/hybrid/summary.json) · [Elastic 하이브리드 검색 문서](https://www.elastic.co/docs/solutions/search/hybrid-search)

## 로컬 실행과 검증

브라우저가 데이터를 읽을 수 있도록 파일을 HTTP로 제공하고 <http://127.0.0.1:8000/?lang=ko>를 엽니다. 공개 클러스터나 API 키는 필요하지 않습니다.

```sh
python3 -m http.server 8000 --bind 127.0.0.1 --directory docs
```

다른 터미널에서 실행합니다. Python은 순위와 파일 체크섬을, Node는 36개 시나리오와 순위 결합, 흔한 오해 29가지의 수치와 차트를 확인합니다. 브라우저 검사는 Chrome과 Playwright가 필요하며 한·영 14단계, 퀴즈, 공유 링크와 실시간 검색을 다룹니다.

```sh
python3 -m unittest discover -s tests -v
python3 scripts/myth_facts.py --check
python3 scripts/notes_facts.py --check   # --notes PATH를 주면 engineering-notes 체크아웃과 대조합니다
python3 scripts/security_facts.py --check   # 보안 판단 실습도 같은 방식으로 대조합니다
node tests/myths.mjs
node tests/budget.mjs
node tests/fusion.mjs
for suite in views learn guide languages playground myths security; do
  node "tests/$suite.cjs" http://127.0.0.1:8000/ || break
done
node tests/native.cjs
node tests/retrieval.cjs http://127.0.0.1:8000/retrieval/
python3 scripts/offline.py
node tests/browser.cjs
```

마지막 두 명령은 `dist/`에 항공사 실습용 파일을 만들고 검사합니다. [최초 오프라인 버전](https://github.com/Munsik/engineering-mythbusters/releases/download/v0.1.0/Architecture-Playground-001.html)에는 실측 결과와 JSON 내보내기가 포함됩니다. 공유 링크는 공개 사이트로 연결됩니다.

[김문식](https://github.com/Munsik)의 개인 프로젝트 · [데이터·모델·글꼴 라이선스](NOTICE.md) · [Hybrid Search Lab](https://github.com/Munsik/es-hybrid-search-lab)
