// Each step starts with one action. The optional check uses a fixed situation
// so its answer is independent of any controls the reader may have changed.
window.labLessons = (t) => ({
  pilot: {
    intro: t(
      'BM25 ranks articles by matching words. MiniLM reads each question and article together. For the guitar question (#12), switch from 10 to 30 and follow both articles that answer it.',
      'BM25는 검색어와 일치하는 단어를 기준으로 문서에 점수를 매깁니다. MiniLM은 질문과 문서를 함께 읽습니다. 12번 기타 반입 문의에서 후보를 10개에서 30개로 늘려 보세요. 답이 되는 두 안내문의 순위가 어떻게 달라지나요?',
    ),
    why: t(
      'The cabin policy moved up for one passenger. A change that helps this question can push other answers down. Test it across 300 research questions.',
      '기타 반입 안내가 위로 올라왔지만 다른 질문에서는 정답이 밀릴 수도 있습니다. 논문 검색 300건에서도 같은 효과가 나타나는지 확인해 보세요.',
    ),
    question: t(
      'In the guitar example, can reranking ten results promote the article originally ranked 21st?',
      '기타 반입 예제에서 처음에 21위였던 안내문을 상위 10개만 재정렬해서 1위로 올릴 수 있을까요?',
    ),
    answers: [t('Yes', '가능합니다'), t('No', '불가능합니다')],
    correct: 1,
    reason: t(
      'Only the selected articles get new scores. With 30 candidates, the large-instrument policy moved from 21st to fourth.',
      '선택한 범위 안의 문서만 다시 평가합니다. 후보를 30개로 늘리면 21위였던 대형 악기 운송 안내가 4위로 올라옵니다.',
    ),
  },
  '001': {
    intro: t(
      'Compare reranking 30 and 50 papers against keyword search. Count the queries that got worse, then inspect query 800. Why does its score stay at zero?',
      '키워드 검색을 기준으로 후보 30개와 50개를 재정렬했을 때 각각 몇 건이 나빠지는지 보세요. 이어서 800번 질문은 왜 점수가 계속 0인지 확인해 보세요.',
    ),
    why: t(
      'For 36 questions the first 50 results contained no labeled evidence. A reranker has nothing to move up in those cases. Can a vector search find the missing papers?',
      '질문 36개는 처음 찾은 50편 안에 관련 논문이 한 편도 없었습니다. 순서를 바꿔도 해결되지 않으니 이번에는 벡터 검색으로 후보를 더 찾아보겠습니다.',
    ),
    question: t(
      'What should you check first when a reranker makes no difference?',
      '재정렬해도 점수가 그대로라면 먼저 무엇을 확인할까요?',
    ),
    answers: [
      t('Whether the evidence is in the candidate list', '후보 목록에 관련 논문이 있는지'),
      t('How to add a second reranker', '재정렬 모델을 하나 더 붙이는 방법'),
    ],
    correct: 0,
    reason: t(
      'Look at the candidate list. If the evidence is missing, change retrieval first. A score of zero alone cannot tell you whether the paper was missing or just below tenth place.',
      '먼저 후보 목록을 확인하세요. 관련 논문이 없다면 첫 검색부터 바꿔야 합니다. 점수가 0이어도 관련 논문이 11위 이하에 있을 수 있습니다.',
    ),
  },
  '002': {
    intro: t(
      'BM25 missed the evidence for 36 of 300 questions. Vector search looks for similar meaning. Hybrid search combines both lists. Pick a square and compare the first relevant rank in each list.',
      '키워드 검색으로는 300건 중 36건에서 관련 논문을 찾지 못했습니다. 의미가 비슷한 문서를 찾는 벡터 검색과 두 목록을 합치는 하이브리드 검색은 어떨까요? 한 칸을 눌러 첫 관련 논문의 순위를 비교해 보세요.',
    ),
    why: t(
      'On query 800 the same paper ranked second in vector search and twentieth after fusion. Keep the two lists fixed and change how much the first few ranks count.',
      '800번 질문에서 벡터 검색 2위였던 논문이 두 목록을 합치자 20위로 밀렸습니다. 검색 결과는 그대로 두고 순위를 합치는 기준만 바꿔 보겠습니다.',
    ),
    question: t(
      'Vector search recovered 23 of 36 misses. Is 23/36 its success rate on all queries?',
      '벡터 검색이 36건 중 23건을 복구했습니다. 전체 질문의 성공률도 23/36일까요?',
    ),
    answers: [
      t('Yes', '그렇습니다'),
      t('Only for the selected misses', '놓친 질문에만 해당합니다'),
    ],
    correct: 1,
    reason: t(
      'The 36 were selected because BM25 missed them in its first 50 results. Compare all 300 queries to see both gains and losses.',
      '36건은 BM25 상위 50개에 관련 논문이 없던 질문만 모은 것입니다. 원래 잘 찾던 논문을 놓쳤는지도 알려면 전체 300건을 봐야 합니다.',
    ),
  },
  '004': {
    intro: t(
      'Reciprocal rank fusion (RRF) combines rankings. A smaller constant gives more weight to high ranks. Set it to 5 and change the number of results you read from 5 to 10.',
      'RRF는 두 목록에서 문서가 차지한 순위를 점수로 바꿔 합칩니다. 순위 상수가 작을수록 상위 문서에 더 큰 비중을 둡니다. 상수를 5로 놓고 확인할 문서 수를 5개에서 10개로 늘려 보세요.',
    ),
    why: t(
      'Moving evidence up helps only if the application receives it in time. Compare the original four searches under a deadline. We have no new timings for the adjusted constant.',
      '논문이 상위에 있어도 검색이 늦게 끝나면 답변에 쓸 수 없습니다. 상수를 바꾼 결과에는 시간 기록이 없으므로 다음 단계에서는 처음 실측한 네 가지 방식을 비교합니다.',
    ),
    question: t(
      'A paper moves from 20th to eighth. Does it reach a model that reads five papers?',
      '20위에서 8위로 올라온 논문을 상위 5편만 읽는 모델이 볼 수 있을까요?',
    ),
    answers: [t('No', '볼 수 없습니다'), t('Yes', '볼 수 있습니다')],
    correct: 0,
    reason: t(
      'Rank improved, but the application still discards the paper. A top-ten cutoff would include it.',
      '순위는 좋아졌지만 전달 범위 밖입니다. 상위 10편까지 전달하면 이 논문도 포함됩니다.',
    ),
  },
  budget: {
    intro: t(
      'A RAG application sends retrieved papers to a model as evidence. Keep five results and compare 10 ms with 20 ms. A search has to find evidence and return it on time.',
      'RAG는 검색한 자료를 모델에 전달해 답변의 근거로 쓰는 방식입니다. 상위 5편을 전달할 때 검색 시간을 10ms와 20ms로 정해 보세요. 관련 논문을 찾고 시간도 지켜야 성공입니다.',
    ),
    why: t(
      'Reranking every question can exceed the deadline. What if you only rerank when the two searches disagree about the best candidates?',
      '모든 질문을 재정렬하면 목표 시간을 넘길 수 있습니다. 두 검색의 상위 결과가 전혀 겹치지 않을 때만 재정렬하면 몇 번이나 호출해야 할까요?',
    ),
    question: t(
      'A search returns a relevant paper first but takes 12 ms. Does it count with a 10 ms deadline?',
      '관련 논문이 1위지만 12ms 걸렸습니다. 목표가 10ms라면 성공으로 셀까요?',
    ),
    answers: [t('Yes', '성공입니다'), t('No', '시간 초과입니다')],
    correct: 1,
    reason: t(
      'The paper counts as a hit, but it arrived too late. The separate p95 check asks whether at least 95% of searches finished in time.',
      '검색에는 성공했지만 시간 내 성공 건수에서는 빠집니다. p95는 전체 검색의 95% 이상이 목표 시간 안에 끝났는지 따로 판단하는 기준입니다.',
    ),
  },
  '010': {
    intro: t(
      'For query 800, switch from the top 3 to the top 5. If the two lists share even one paper, we keep the hybrid order. Otherwise we use the recorded reranked list.',
      '800번 질문에서 공통 문서를 찾을 범위를 상위 3개에서 5개로 바꿔 보세요. 두 목록에 같은 논문이 하나라도 있으면 기존 순위를 유지하고, 없으면 재정렬한 순위를 사용합니다.',
    ),
    why: t(
      'Before deploying, check three things on your own queries. Did retrieval find the evidence? Did it rank high enough? Did it arrive in time? Measure the full request again with your rule enabled.',
      '실제 서비스에서는 후보에 관련 문서가 있는지, 모델에 전달할 순위 안에 드는지, 제시간에 도착하는지 차례로 확인하세요. 재정렬 조건을 적용한 뒤에는 전체 응답시간을 다시 재야 합니다.',
    ),
    question: t(
      'If the rule calls the reranker 38 times out of 300, do we know the latency savings?',
      '300건 중 38건만 재정렬하면 응답시간이 얼마나 줄어드는지도 알 수 있을까요?',
    ),
    answers: [
      t('We need a timed run', '실제 시간을 다시 재야 합니다'),
      t('It falls in proportion to the call count', '호출 수에 비례해 줄어듭니다'),
    ],
    correct: 0,
    reason: t(
      'This replay counts decisions using saved rankings. Every request still needs retrieval, and the time per reranking call varies.',
      '저장된 결과로 호출 여부만 계산했습니다. 첫 검색은 모든 요청에 필요하고 재정렬에 걸리는 시간도 질문마다 다릅니다.',
    ),
  },
  es: {
    intro: t(
      'On one Elasticsearch index, compare RRF, which combines ranks, with Linear, which combines normalized scores. Look at the average and then at query 1191.',
      '같은 Elasticsearch 색인에서 순위를 합치는 RRF와 점수 범위를 맞춰 더하는 Linear를 비교합니다. 전체 평균을 본 뒤 1191번 질문에서 첫 관련 논문의 위치를 확인하세요.',
    ),
    why: t(
      'Both methods surfaced evidence in the first five for 233 questions, but the order differed. Can you get similar results on Basic by combining the lists in your application?',
      '두 방식 모두 233개 질문에서 상위 5개 안에 관련 논문을 올렸지만 순서는 달랐습니다. Basic 환경에서 앱이 직접 순위를 합쳐도 비슷한 결과가 나올까요?',
    ),
    question: t(
      'Can two methods have the same number of hits in the first five and different nDCG@10?',
      '상위 5개에 관련 논문이 나온 질문 수가 같아도 nDCG@10은 다를 수 있을까요?',
    ),
    answers: [t('Yes', '그렇습니다'), t('No', '항상 같습니다')],
    correct: 0,
    reason: t(
      'A first-place hit and a fifth-place hit both count once. The ranking score gives the first one more credit.',
      '1위에 있어도 5위에 있어도 한 건으로 셉니다. 순위 점수는 더 앞에 나온 논문에 높은 점수를 줍니다.',
    ),
  },
  '011': {
    intro: t(
      'Basic accepted hybrid search with query + knn. To isolate where fusion runs, compare client and built-in Linear on the same Trial index. Check the bytes and p95 separately.',
      'Basic에서도 query + knn으로 하이브리드 검색을 실행했습니다. 순위를 합치는 위치에 따른 차이를 보려면 같은 Trial 색인에서 Linear를 선택하고 전송량과 응답시간을 따로 비교하세요.',
    ),
    why: t(
      'Combining results on the server reduced the data sent to the app. What takes up space inside the index? Compare two ways to store and search vectors.',
      '서버에서 결과를 합치면 앱으로 보내는 데이터가 줄었습니다. 이번에는 색인 안에서 벡터가 차지하는 공간과 검색 결과를 함께 비교해 보세요.',
    ),
    question: t(
      'Does a smaller response guarantee a faster search?',
      '응답 크기가 작아지면 검색도 반드시 빨라질까요?',
    ),
    answers: [
      t('Always', '항상 빠릅니다'),
      t('It depends on the workload', '실제 부하에서 확인해야 합니다'),
    ],
    correct: 1,
    reason: t(
      'The server returned ten hits instead of two lists of 50. Processing time and network latency still matter. Trial allowed the built-in retrievers. Basic rejected those requests.',
      '서버가 50개씩 두 목록을 보내던 방식에서 최종 10개만 보낸 방식으로 바뀌었습니다. 실제 시간에는 연산과 네트워크 지연도 영향을 줍니다. 내장 RRF와 Linear는 Trial에서 실행됐고 Basic에서는 거부됐습니다.',
    ),
  },
  '005': {
    intro: t(
      'Exact search compares every vector. HNSW uses a graph to find close matches faster. For query 198, see how many of the exact top ten remain when HNSW uses 8-bit values.',
      '정확 검색은 모든 벡터를 비교합니다. HNSW는 가까운 벡터를 연결한 그래프에서 후보를 찾습니다. 198번 질문에서 벡터를 8비트로 줄인 뒤에도 정확 검색 상위 10편 중 몇 편이 남는지 보세요.',
    ),
    why: t(
      'The graph can find close matches that fail a business rule. If only certain documents qualify, should you filter before or after selecting the nearest ones?',
      '비슷한 문서를 잘 찾았더라도 재고가 없거나 판매 지역이 다르면 상품 추천에 쓸 수 없습니다. 검색 조건을 언제 적용해야 원하는 개수만큼 결과를 얻을 수 있을까요?',
    ),
    question: t(
      'Does 98.4% overlap mean 98.4% of the results were relevant?',
      '일치율 98.4%는 검색 결과의 98.4%가 정답이라는 뜻일까요?',
    ),
    answers: [
      t('Yes', '그렇습니다'),
      t('It measures agreement with exact search', '정확 검색과 겹친 비율입니다'),
    ],
    correct: 1,
    reason: t(
      'The reference is the ten closest vectors. Human relevance labels are a separate test. Disk usage here includes the original vectors. We did not measure RAM.',
      '기준은 벡터가 가장 가까운 10편입니다. 실제로 질문과 관련 있는지는 별도로 평가합니다. 디스크 집계에는 원본 벡터도 포함되며 메모리 사용량은 측정하지 않았습니다.',
    ),
  },
  '006': {
    intro: t(
      'Imagine showing ten in-stock products. Here a paper qualifies if its ID ends in 0. On query 1, compare filtering inside kNN with filtering the first 50 results afterward.',
      '재고가 있는 상품 10개를 보여준다고 가정해 보세요. 실습에서는 번호가 0으로 끝나는 논문만 남깁니다. 1번 질문에서 가까운 문서를 찾는 중에 거를 때와 상위 50개를 찾은 뒤 거를 때를 비교하세요.',
    ),
    why: t(
      'For a real index, measure the number of eligible results, their relevance and response time together. Repeat with common and rare filters before choosing a configuration.',
      '실제 색인에서는 조건에 맞는 문서가 몇 개 남는지, 원하는 문서가 앞에 있는지, 응답시간은 어떤지 함께 확인하세요. 조건에 맞는 문서가 많을 때와 적을 때를 나눠 보세요.',
    ),
    question: t(
      'If only five of the first 50 match the filter, does that mean the index has just five eligible documents?',
      '먼저 찾은 50편 중 5편만 조건을 통과했습니다. 색인 전체에도 5편뿐일까요?',
    ),
    answers: [
      t('There may be more beyond the first 50', '50위 밖에도 있을 수 있습니다'),
      t('Only five qualify', '전체에 5편뿐입니다'),
    ],
    correct: 0,
    reason: t(
      'A filter applied afterward can only remove candidates from that list. Filtering during the search lets other eligible documents compete for the ten places.',
      '검색 후 필터는 이미 고른 후보에서 문서를 제외합니다. 검색 중에 조건을 적용하면 처음 50위 밖에 있던 문서도 상위 10개에 들어올 수 있습니다.',
    ),
  },
  '003': {
    intro: t(
      'This test uses Korean queries and articles. The English translations are for readers. Nori splits text into terms for keyword search. BGE-M3 turns text into vectors. For ticket 4, switch from the first three results to five and find the order quantity article, T04.',
      'Nori는 한국어를 단어 단위로 분석하고 BGE-M3는 문장을 벡터로 바꿉니다. 4번 문의에서 확인할 문서를 상위 3개에서 5개로 늘려 보세요. 주문 수량 안내문 T04가 어디에 있나요?',
    ),
    why: t(
      'The vector search found an article that keyword search missed. Would a different model put that article just as high? Keep the same request and compare two models.',
      '같은 문의라도 어떤 방식으로 검색하느냐에 따라 원하는 안내문이 보이기도 하고 빠지기도 합니다. 문장을 벡터로 바꾸는 모델만 바꾸면 순위가 얼마나 달라질까요?',
    ),
    question: t(
      'If an article ranks fourth, will a model that reads three articles see it?',
      '4위에 있는 안내문이 상위 3개만 읽는 모델에 전달될까요?',
    ),
    answers: [t('No', '전달되지 않습니다'), t('Yes', '전달됩니다')],
    correct: 0,
    reason: t(
      'The article was retrieved but fell below the cutoff. Inspect both its rank and the number of articles sent to the model.',
      '검색에 성공해도 전달 범위에서 빠질 수 있습니다. 정답의 순위와 모델이 실제로 받는 문서 수를 함께 확인하세요.',
    ),
  },
  '007': {
    intro: t(
      'An embedding is a list of numbers representing text. Both models search the same 30 articles. On ticket 4, compare the rank of T04 when you can pass only three articles to the model.',
      '임베딩은 문장의 특징을 숫자로 나타낸 값입니다. 두 모델로 같은 안내문 30개를 검색했습니다. 4번 문의에서 상위 3개만 전달할 때 어느 모델이 T04를 포함하는지 확인해 보세요.',
    ),
    why: t(
      'Finding the article is only half of routing. Now give a model up to three articles. Can it choose the right code, or decline to choose when the evidence is missing?',
      '안내문이 검색됐다고 올바른 접수 코드가 선택되는 것은 아닙니다. 다음에는 모델이 받은 안내문과 실제로 고른 코드를 대조해 봅니다.',
    ),
    question: t(
      'Can we attribute the difference to model size alone?',
      '점수 차이를 모델 크기만으로 설명할 수 있을까요?',
    ),
    answers: [t('Yes', '그렇습니다'), t('Other factors changed too', '다른 조건도 달랐습니다')],
    correct: 1,
    reason: t(
      'The models differ in architecture, vector dimensions and precision. Try representative queries and measure the latency before choosing one.',
      '두 모델은 구조와 벡터 차원, 정밀도도 다릅니다. 실제 문의로 검색 품질과 응답시간을 함께 확인하세요.',
    ),
  },
  '008': {
    intro: t(
      'Gemma 4 received up to three articles and chose a ticket code or NONE. On ticket 4, open T07. Is a second charge the same problem as the wrong order quantity?',
      'Gemma 4는 안내문을 최대 3개 읽고 접수 코드를 선택하거나 NONE으로 판단을 보류했습니다. 4번 문의에서 T07을 펼쳐 보세요. 카드 중복 청구와 주문 수량 오류가 같은 문제인가요?',
    ),
    why: t(
      'A model can abstain when it lacks evidence or choose a plausible but wrong code. Retry only when it returns NONE and check which failures that rule misses.',
      '근거가 부족할 때 모델이 판단을 보류할 수도 있고 그럴듯한 오답을 고를 수도 있습니다. 보류한 경우에만 다시 검색하면 어떤 오류가 남는지 확인해 보세요.',
    ),
    question: t(
      'The model returned a code from the supplied articles. Is that enough to mark it correct?',
      '모델이 받은 안내문에 있는 코드를 답했습니다. 이 조건만으로 정답일까요?',
    ),
    answers: [
      t('Yes', '그렇습니다'),
      t('It must also match the request', '문의 내용에도 맞아야 합니다'),
    ],
    correct: 1,
    reason: t(
      'T07 appears in the supplied results but covers a duplicate charge. Ticket 4 asks about an incorrect quantity and needs T04.',
      'T07은 모델이 받은 안내문에 있지만 카드 중복 청구에 관한 내용입니다. 4번 문의는 주문 수량 오류이므로 T04가 맞습니다.',
    ),
  },
  '009': {
    intro: t(
      'When the first answer is NONE, search again with BGE-M3 and ask the model once more. Compare tickets 4 and 16. Which one never triggers a second search?',
      '첫 응답이 NONE이면 BGE-M3로 다시 검색한 뒤 모델에 한 번 더 묻습니다. 4번과 16번 문의를 비교해 보세요. 어느 문의에서 재검색이 생략되나요?',
    ),
    why: t(
      'Review three cases separately before deployment. Track missing evidence, wrong codes chosen from the evidence, and requests that should stay unanswered. Each needs a different fix.',
      '운영 전에는 안내문을 못 찾은 경우, 안내문을 보고도 잘못 분류한 경우, 답변을 보류해야 할 경우를 구분하세요. 각각 검색 설정, 분류 기준, 상담원 연결 정책을 점검할 수 있습니다.',
    ),
    question: t(
      'Will a retry on NONE fix an incorrect code like T20 on ticket 16?',
      'NONE일 때만 재검색하면 16번 문의에서 잘못 고른 T20도 바로잡을 수 있을까요?',
    ),
    answers: [
      t('No, the first answer was a code', '아니요. 이미 코드를 선택했습니다'),
      t('Every error triggers a retry', '모든 오답을 다시 검색합니다'),
    ],
    correct: 0,
    reason: t(
      'This rule sees the answer, not the expected code. Audit wrong answers that were accepted as well as requests that were retried.',
      '실제 서비스는 정답을 미리 알지 못합니다. 재검색한 문의와 함께 첫 응답에서 잘못 분류하고 끝난 문의도 표본으로 뽑아 확인하세요.',
    ),
  },
  '001live': {
    intro: t(
      'Type an English query, try reranking 10 and 30 papers, and open the highest-ranked result. Read its abstract before deciding which order is more useful.',
      '영어 검색어를 입력하고 후보를 10개와 30개로 바꿔 보세요. 1위 논문의 초록을 열어 어느 쪽이 질문에 더 잘 답하는지 살펴보세요.',
    ),
    why: t(
      'The next step keeps your query. Run it again with vector search to see what keyword search left out.',
      '다음 단계로 넘어가면 검색어가 그대로 입력돼 있습니다. 벡터 검색을 실행해 키워드 검색에서 빠진 논문이 있는지 확인해 보세요.',
    ),
  },
  '002live': {
    intro: t(
      'Enter an English query or pick a benchmark example. Compare the top paper in each list, then rerank the first 30 hybrid results.',
      '영어 검색어를 입력하거나 예시 질문을 고르세요. 각 목록의 1위 논문을 비교한 뒤 하이브리드 상위 30개를 재정렬해 보세요.',
    ),
    why: t(
      'The browser combines the two lists using RRF. Next, change its constant on the recorded benchmark, where relevance labels let you measure the effect.',
      '브라우저에서는 두 목록을 RRF로 합칩니다. 다음 단계에서는 관련 논문이 표시된 실측 데이터로 돌아가 순위 상수의 영향을 확인합니다.',
    ),
  },
});
