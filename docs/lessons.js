// Each step starts with one action. The optional check uses a fixed situation
// so its answer is independent of any controls the reader may have changed.
window.labLessons = (t) => ({
  pilot: {
    intro: t(
      'BM25 finds articles by keyword. MiniLM reads each article alongside the question and ranks it again. Try 10 articles, then 30. Where does the second article about musical instruments end up?',
      'BM25가 키워드로 도움말 문서를 찾으면, MiniLM이 문의와 문서를 함께 읽고 순위를 다시 매깁니다. 상위 10개를 고른 뒤 30개로 늘려 보세요. 대형 악기 운송 안내는 몇 위까지 올라오나요?',
    ),
    why: t(
      'The cabin policy moved up for one passenger. A change that helps this question can push other answers down. Test it across 300 research questions.',
      '기타 반입 안내는 위로 올라왔지만, 다른 문의에서는 정답이 밀려날 수도 있습니다. 논문 검색 쿼리 300개에서도 같은 효과가 나타나는지 확인해 보세요.',
    ),
    question: t(
      'In the guitar example, can reranking ten results promote the article originally ranked 21st?',
      '기타 반입 예제에서 처음에 21위였던 문서를 상위 10개만 rerank해서 1위로 올릴 수 있을까요?',
    ),
    answers: [t('Yes', '가능합니다'), t('No', '불가능합니다')],
    correct: 1,
    reason: t(
      'Only the selected articles get new scores. With 30 candidates, the large-instrument policy moved from 21st to fourth.',
      'Reranker는 선택한 범위 안의 문서만 다시 채점합니다. 후보를 30개로 늘리면 21위였던 대형 악기 운송 안내가 4위로 올라옵니다.',
    ),
  },
  '001': {
    intro: t(
      'Try reranking 30 papers, then 50. How many queries scored lower than keyword search? Look at query 800 to see why both settings score zero.',
      '상위 30개와 50개를 차례로 골라 보세요. 키워드 검색보다 점수가 낮아진 쿼리는 몇 개인가요? 800번 쿼리는 왜 두 번 모두 0점일까요?',
    ),
    why: t(
      'For 36 queries, none of the top 50 papers were relevant according to the benchmark. Could vector search find what keyword search missed?',
      '쿼리 36개는 BM25가 찾은 50개 중에 관련 논문이 한 건도 없었습니다. 다른 검색 방식으로는 찾을 수 있을까요?',
    ),
    question: t(
      'What should you check first when a reranker makes no difference?',
      'Rerank해도 점수가 그대로라면 무엇부터 확인해야 할까요?',
    ),
    answers: [
      t('Whether a relevant document is in the candidate list', '후보 안에 관련 논문이 있는지'),
      t('How to add a second reranker', 'Reranker를 하나 더 붙이는 방법'),
    ],
    correct: 0,
    reason: t(
      'Look at the candidate list. If the evidence is missing, change retrieval first. A score of zero alone cannot tell you whether the paper was missing or just below tenth place.',
      '먼저 후보를 확인하세요. 관련 논문이 없다면 1차 검색부터 바꿔야 합니다. 점수가 0이어도 관련 논문이 11위 아래에 있을 수는 있습니다.',
    ),
  },
  '002': {
    intro: t(
      'For 36 of 300 queries, BM25 found no relevant papers in the top 50. Look at query 800. Does combining keyword and vector search move the paper up or down?',
      '쿼리 300개 중 36개는 키워드 검색 상위 50개에 관련 논문이 없었습니다. 800번 쿼리를 보세요. 벡터 검색 결과에 키워드 검색 결과를 합치면 논문 순위가 어떻게 바뀌나요?',
    ),
    why: t(
      'For query 800, a paper fell from second to twentieth when we combined the lists. What happens if we give the top results more weight?',
      '800번 쿼리에서 벡터 검색 2위였던 논문이 두 결과를 합치자 20위로 밀렸습니다. 이번에는 검색 결과는 그대로 두고 순위를 합치는 기준만 바꿔 보겠습니다.',
    ),
    question: t(
      'Vector search recovered 23 of 36 misses. Is 23/36 its success rate on all queries?',
      'BM25가 놓친 쿼리 36개 중 23개는 벡터 검색으로 관련 논문을 찾았습니다. 23/36을 전체 쿼리의 성공률로 봐도 될까요?',
    ),
    answers: [
      t('Yes', '그렇습니다'),
      t('No, it covers only the 36 misses', '아니요, 놓친 쿼리에만 해당합니다'),
    ],
    correct: 1,
    reason: t(
      'The 36 were selected because BM25 missed them in its first 50 results. Compare all 300 queries to see both gains and losses.',
      '36개는 BM25 상위 50개에 관련 논문이 없던 쿼리만 모은 것입니다. 원래 잘 찾던 논문을 새로 놓쳤는지도 알려면 전체 300개를 봐야 합니다.',
    ),
  },
  '004': {
    intro: t(
      'RRF combines two rankings. A smaller constant gives more weight to the top results. With the constant at 5, check the first 5 papers, then the first 10.',
      'RRF는 두 검색 결과의 순위를 합치는 방법입니다. rank_constant가 작을수록 상위 문서에 더 큰 가중치를 줍니다. rank_constant를 5로 두고 상위 5개와 10개를 비교해 보세요.',
    ),
    why: t(
      'Moving evidence up helps only if the application receives it in time. Compare the original four searches under a deadline. We have no new timings for the adjusted constant.',
      '관련 논문이 상위에 있어도 검색이 늦게 끝나면 답변에 쓸 수 없습니다. rank_constant를 바꾼 결과에는 응답 시간 기록이 없으므로, 다음 단계에서는 처음 측정한 네 가지 방식을 비교합니다.',
    ),
    question: t(
      'A paper moves from 20th to eighth. Does it reach a model that reads five papers?',
      '20위에서 8위로 올라온 논문을, 상위 5개만 받는 모델이 볼 수 있을까요?',
    ),
    answers: [t('No', '볼 수 없습니다'), t('Yes', '볼 수 있습니다')],
    correct: 0,
    reason: t(
      'Rank improved, but the application still discards the paper. A top-ten cutoff would include it.',
      '순위는 올랐지만 모델에 넘기는 범위 밖입니다. 상위 10개까지 넘기면 이 논문도 포함됩니다.',
    ),
  },
  budget: {
    intro: t(
      'A model can only use papers that arrive in time. Set the deadline to 10 ms, then 20 ms. How often does a relevant paper make it into the first five before time runs out?',
      '검색한 논문을 답변 근거로 쓰려면 목표 응답 시간 안에 받아야 합니다. 목표를 10ms와 20ms로 바꿔 보세요. 상위 5개 안에 관련 논문이 있고 시간도 지킨 쿼리는 몇 개인가요?',
    ),
    why: t(
      'Reranking every question can exceed the deadline. What if you only rerank when the two searches disagree about the best candidates?',
      '모든 쿼리를 rerank하면 목표 응답 시간을 넘길 수 있습니다. 두 검색의 상위 결과가 전혀 겹치지 않을 때만 rerank하면 reranker를 몇 번 호출하게 될까요?',
    ),
    question: t(
      'A search returns a relevant paper first but takes 12 ms. Does it count with a 10 ms deadline?',
      '관련 논문이 1위였지만 12ms 걸렸습니다. 목표가 10ms라면 성공으로 볼 수 있을까요?',
    ),
    answers: [t('Yes', '성공입니다'), t('No', '시간 초과입니다')],
    correct: 1,
    reason: t(
      'The paper counts as a hit, but it arrived too late. The separate p95 check asks whether at least 95% of searches finished in time.',
      '관련 논문은 찾았지만 시간 안에 성공한 건수에서는 빠집니다. p95는 전체 검색의 95% 이상이 목표 시간 안에 끝났는지를 따로 보는 기준입니다.',
    ),
  },
  '010': {
    intro: t(
      'Rerank only when keyword and vector search have no papers in common near the top. Compare the first 3 results, then the first 5. Does the rule make the same choice?',
      '키워드 검색과 벡터 검색의 상위 결과가 하나도 겹치지 않을 때만 rerank합니다. 비교 범위를 상위 3개에서 5개로 늘리면 같은 쿼리에서도 결정이 달라질까요?',
    ),
    why: t(
      'Before deploying, check three things on your own queries. Did retrieval find the evidence? Did it rank high enough? Did it arrive in time? Measure the full request again with your rule enabled.',
      '실제 서비스에서는 후보에 관련 문서가 있는지, 모델에 넘기는 순위 안에 드는지, 목표 시간 안에 도착하는지를 차례로 확인하세요. Reranking 조건을 적용한 뒤에는 전체 응답 시간을 다시 측정해야 합니다.',
    ),
    question: t(
      'If the rule calls the reranker 38 times out of 300, do we know the latency savings?',
      '300개 중 38개만 rerank하면 응답 시간이 얼마나 줄어드는지도 알 수 있을까요?',
    ),
    answers: [
      t('We need a timed run', '응답 시간을 다시 측정해야 합니다'),
      t('It falls in proportion to the call count', '호출 수에 비례해 줄어듭니다'),
    ],
    correct: 0,
    reason: t(
      'This replay counts decisions using saved rankings. Every request still needs retrieval, and the time per reranking call varies.',
      '저장된 결과로 호출 여부만 계산했습니다. 1차 검색은 모든 요청에 필요하고, reranking에 걸리는 시간도 쿼리마다 다릅니다.',
    ),
  },
  es: {
    intro: t(
      'RRF combines ranks. Linear combines scores after putting them on the same scale. For query 1191, which method puts the first relevant paper closer to the top?',
      'RRF는 순위로 합치고, Linear는 점수를 정규화한 뒤 합칩니다. 1191번 쿼리에서 어느 쪽이 관련 논문을 더 위에 보여 주나요?',
    ),
    why: t(
      'Both methods surfaced evidence in the first five for 233 questions, but the order differed. Can you get similar results on Basic by combining the lists in your application?',
      '두 방식 모두 쿼리 233개에서 상위 5개 안에 관련 논문을 올렸지만 순서는 달랐습니다. Basic 환경에서 애플리케이션이 직접 순위를 합쳐도 비슷한 결과가 나올까요?',
    ),
    question: t(
      'Can two methods have the same number of hits in the first five and different nDCG@10?',
      '상위 5개 안에 관련 논문이 나온 쿼리 수가 같아도 nDCG@10은 다를 수 있을까요?',
    ),
    answers: [t('Yes', '그렇습니다'), t('No', '항상 같습니다')],
    correct: 0,
    reason: t(
      'A first-place hit and a fifth-place hit both count once. The ranking score gives the first one more credit.',
      '관련 논문이 1위에 있든 5위에 있든 똑같이 한 건으로 셉니다. nDCG는 더 위에 나온 논문에 더 높은 점수를 줍니다.',
    ),
  },
  '011': {
    intro: t(
      'Yes. We ran query + knn on Basic. Check the requests below, then compare how much data the app received when Elasticsearch combined the results on Trial.',
      '네. 이번 실험에서는 Basic에서도 query + knn으로 검색할 수 있었습니다. 아래에서 어떤 요청이 허용됐는지 확인한 뒤, Trial에서 결과를 어디서 합치느냐에 따라 전송량이 어떻게 달라졌는지 살펴보세요.',
    ),
    why: t(
      'Combining results on the server reduced the data sent to the app. What takes up space inside the index? Compare two ways to store and search vectors.',
      'Elasticsearch에서 결과를 합치면 애플리케이션으로 보내는 데이터가 줄었습니다. 이번에는 인덱스 안에서 벡터가 차지하는 공간과 검색 결과를 함께 비교해 보세요.',
    ),
    question: t(
      'Does a smaller response guarantee a faster search?',
      '응답 크기가 작아지면 검색도 항상 빨라질까요?',
    ),
    answers: [
      t('Always', '항상 빠릅니다'),
      t('It depends on the workload', '실제 부하에서 확인해야 합니다'),
    ],
    correct: 1,
    reason: t(
      'The server returned ten results instead of two lists of 50. Smaller responses can still take longer if the server spends more time processing the request.',
      'Elasticsearch가 순위를 합치면 50개씩 두 결과를 보내는 대신 최종 10개만 보냅니다. 전송량은 줄어도 서버 처리 시간이나 네트워크 상태에 따라 응답은 늦어질 수 있습니다.',
    ),
  },
  '005': {
    intro: t(
      'Exact search checks every vector. HNSW uses a graph to find nearby vectors. For query 198, how many of the exact top ten still appear when HNSW uses 8-bit vectors?',
      'Exact kNN은 모든 벡터와 비교하고, HNSW는 가까운 벡터끼리 연결한 그래프를 탐색합니다. 198번 쿼리를 int8 벡터로 검색하면 exact kNN 상위 10개 중 몇 개가 남을까요?',
    ),
    why: t(
      'The graph can find close matches that fail a business rule. If only certain documents qualify, should you filter before or after selecting the nearest ones?',
      '비슷한 문서를 잘 찾았더라도 재고가 없거나 판매 지역이 다르면 상품 추천에 쓸 수 없습니다. 필터를 언제 적용해야 원하는 개수만큼 결과를 얻을 수 있을까요?',
    ),
    question: t(
      'Does 98.4% overlap mean 98.4% of the results were relevant?',
      '겹침률 98.4%는 검색 결과의 98.4%가 정답이라는 뜻일까요?',
    ),
    answers: [
      t('Yes', '그렇습니다'),
      t('It measures agreement with exact search', 'Exact kNN 결과와 겹친 비율입니다'),
    ],
    correct: 1,
    reason: t(
      'The reference is the ten closest vectors. Human relevance labels are a separate test. Disk usage here includes the original vectors. We did not measure RAM.',
      '기준은 벡터 거리가 가장 가까운 10개입니다. 실제로 쿼리와 관련 있는지는 따로 평가합니다. 디스크 사용량에는 원본 벡터도 포함되며, 메모리 사용량은 측정하지 않았습니다.',
    ),
  },
  '006': {
    intro: t(
      'Suppose you need ten items that are in stock. Here, a paper qualifies if its ID ends in 0. For query 1, compare filtering during search with filtering the top 50 afterward.',
      '재고가 있는 상품 10개를 보여 줘야 한다고 가정해 보세요. 여기서는 ID가 0으로 끝나는 논문을 재고가 있는 상품으로 취급합니다. 검색 중에 필터를 적용하는 경우와 상위 50개를 찾은 뒤 적용하는 경우를 비교해 보세요.',
    ),
    why: t(
      'For a real index, measure the number of eligible results, their relevance and response time together. Repeat with common and rare filters before choosing a configuration.',
      '실제 인덱스에서는 필터 조건에 맞는 문서가 몇 개 남는지, 원하는 문서가 위에 있는지, 응답 시간은 어떤지 함께 확인하세요. 조건에 맞는 문서가 많을 때와 적을 때를 나눠서 보세요.',
    ),
    question: t(
      'If only five of the first 50 match the filter, does that mean the index has just five eligible documents?',
      '먼저 찾은 50개 중 5개만 필터를 통과했습니다. 인덱스 전체에도 5개뿐일까요?',
    ),
    answers: [
      t('There may be more beyond the first 50', '50위 밖에도 있을 수 있습니다'),
      t('Only five qualify', '전체에 5개뿐입니다'),
    ],
    correct: 0,
    reason: t(
      'A filter applied afterward can only remove candidates from that list. Filtering during the search lets other eligible documents compete for the ten places.',
      '검색 후 필터는 이미 고른 후보에서 문서를 빼기만 합니다. 검색 중에 필터를 적용하면 처음에 50위 밖이던 문서도 상위 10개에 들어올 수 있습니다.',
    ),
  },
  '003': {
    intro: t(
      'Nori splits Korean text into search terms. BGE-M3 looks for similar meaning. For ticket 4, compare the top 3 and top 5 results. When does the order quantity article (T04) appear?',
      'Nori는 한국어 문장을 검색할 단어(토큰)로 나누고, BGE-M3는 의미가 비슷한 문장을 찾는 데 씁니다. 4번 문의에서 상위 3개와 5개를 비교해 보세요. 주문 수량 도움말 문서 T04는 언제 보이나요?',
    ),
    why: t(
      'The vector search found an article that keyword search missed. Would a different model put that article just as high? Keep the same request and compare two models.',
      '같은 문의라도 검색 방식에 따라 원하는 도움말 문서가 보이기도 하고 빠지기도 합니다. 임베딩 모델만 바꾸면 순위가 얼마나 달라질까요?',
    ),
    question: t(
      'If an article ranks fourth, will a model that reads three articles see it?',
      '4위에 있는 도움말 문서가, 상위 3개만 받는 모델에 전달될까요?',
    ),
    answers: [t('No', '전달되지 않습니다'), t('Yes', '전달됩니다')],
    correct: 0,
    reason: t(
      'The article was retrieved but fell below the cutoff. Inspect both its rank and the number of articles sent to the model.',
      '검색으로 찾았더라도 모델에 넘기는 범위에서 빠질 수 있습니다. 정답의 순위와 모델이 실제로 받는 문서 수를 함께 확인하세요.',
    ),
  },
  '007': {
    intro: t(
      'Both models represent text as numbers called embeddings. If you send only three articles for ticket 4, which model includes the correct one (T04)?',
      '두 모델 모두 문장의 의미를 숫자 벡터로 표현합니다. 이를 임베딩이라고 합니다. 4번 문의에서 상위 3개만 넘기면 어느 모델이 주문 수량 도움말 문서 T04를 포함할까요?',
    ),
    why: t(
      'Finding the article is only half of routing. Now give a model up to three articles. Can it choose the right code, or decline to choose when the evidence is missing?',
      '도움말 문서를 찾았다고 해서 올바른 문의 유형 코드를 고르는 것은 아닙니다. 다음에는 모델이 받은 문서와 실제로 고른 코드를 대조해 봅니다.',
    ),
    question: t(
      'Can we attribute the difference to model size alone?',
      '점수 차이를 모델 크기만으로 설명할 수 있을까요?',
    ),
    answers: [t('Yes', '그렇습니다'), t('Other factors changed too', '다른 조건도 달랐습니다')],
    correct: 1,
    reason: t(
      'The models differ in architecture, vector dimensions and precision. Try representative queries and measure the latency before choosing one.',
      '두 모델은 구조, 벡터 차원, 정밀도도 다릅니다. 실제 문의로 검색 품질과 응답 시간을 함께 확인하세요.',
    ),
  },
  '008': {
    intro: t(
      'Gemma 4 could choose a code from up to three articles or return NONE. For ticket 4, open T07. Would advice about a duplicate charge help with an incorrect order quantity?',
      'Gemma 4는 도움말 문서를 최대 3개 읽고 문의 유형을 고르거나, NONE으로 답해 판단을 보류했습니다. 4번 문의에서 T07을 펼쳐 보세요. 카드 중복 청구 안내로 주문 수량 문제를 해결할 수 있을까요?',
    ),
    why: t(
      'A model can abstain when it lacks evidence or choose a plausible but wrong code. Retry only when it returns NONE and check which failures that rule misses.',
      '근거가 부족하면 모델은 판단을 보류할 수도 있고, 그럴듯한 오답을 고를 수도 있습니다. 보류한 경우에만 다시 검색하면 어떤 오류가 남는지 확인해 보세요.',
    ),
    question: t(
      'The model returned a code from the supplied articles. Is that enough to mark it correct?',
      '모델이 받은 도움말 문서에 있는 코드로 답했습니다. 이것만으로 정답이라고 할 수 있을까요?',
    ),
    answers: [
      t('Yes', '그렇습니다'),
      t('It must also match the request', '문의 내용에도 맞아야 합니다'),
    ],
    correct: 1,
    reason: t(
      'T07 appears in the supplied results but covers a duplicate charge. Ticket 4 asks about an incorrect quantity and needs T04.',
      'T07은 모델이 받은 문서에 있지만 카드 중복 청구에 관한 내용입니다. 4번 문의는 주문 수량 오류이므로 T04가 맞습니다.',
    ),
  },
  '009': {
    intro: t(
      'A second search runs only when the first answer is NONE. Compare tickets 4 and 16. Which mistake slips through?',
      '첫 응답이 NONE일 때만 BGE-M3로 다시 검색해 모델에 한 번 더 묻습니다. 4번과 16번 문의를 비교해 보세요. 이 방식으로는 어떤 오류를 놓치게 될까요?',
    ),
    why: t(
      'Review three cases separately before deployment. Track missing evidence, wrong codes chosen from the evidence, and requests that should stay unanswered. Each needs a different fix.',
      '운영 전에는 도움말 문서를 못 찾은 경우, 문서를 보고도 잘못 분류한 경우, 답변을 보류해야 하는 경우를 구분하세요. 각각 검색 설정, 분류 기준, 상담원 연결 정책을 점검하면 됩니다.',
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
      '실제 서비스에서는 정답을 미리 알 수 없습니다. 재검색한 문의뿐 아니라, 첫 응답에서 잘못 분류하고 끝난 문의도 샘플링해서 확인하세요.',
    ),
  },
  '001live': {
    intro: t(
      'Type an English query, try reranking 10 and 30 papers, and open the highest-ranked result. Read its abstract before deciding which order is more useful.',
      '영어 검색어를 입력하고 후보 수를 10개와 30개로 바꿔 보세요. 1위 논문의 초록을 열어 어느 쪽이 검색 의도에 더 잘 맞는지 살펴보세요.',
    ),
    why: t(
      'The next step keeps your query. Run it again with vector search to see what keyword search left out.',
      '다음 단계로 넘어가도 검색어는 그대로 남아 있습니다. 벡터 검색을 실행해 키워드 검색에서 빠진 논문이 있는지 확인해 보세요.',
    ),
  },
  '002live': {
    intro: t(
      'Enter an English query or pick a benchmark example. Compare the top paper in each list, then rerank the first 30 hybrid results.',
      '영어 검색어를 입력하거나 예시 쿼리를 고르세요. 검색 결과별 1위 논문을 비교한 뒤 하이브리드 상위 30개를 rerank해 보세요.',
    ),
    why: t(
      'The browser combines the two lists using RRF. Next, change its constant on the recorded benchmark, where relevance labels let you measure the effect.',
      '브라우저에서는 두 결과를 RRF로 합칩니다. 다음 단계에서는 정답 표시가 있는 측정 데이터로 돌아가 RRF rank_constant의 영향을 확인합니다.',
    ),
  },
});
