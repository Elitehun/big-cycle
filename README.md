# BIG CYCLE

투자 스터디용 상황판입니다. 매수·매도 신호를 주는 프로그램이 아닙니다.

화면: https://elitehun.github.io/big-cycle/

| 화면 | 파일 | 보여 주는 것 |
|---|---|---|
| 홈 | `web/index.html` | 로고와 두 화면의 지금 모습 |
| Economic | `web/economic.html` | 미국 경기·유동성 지표가 역사적으로 어느 위치인지, 그 지표가 과거에 얼마나 맞았는지 |
| Dashboard | `web/dashboard.html` | 발표로 검증한 기술·산업·코인의 사이클 위치, 연결한 ETF·종목·코인의 수익률 |

세 화면이 함께 쓰는 것:

- 바탕 그림, 색, 글꼴, 왼쪽 메뉴, 유리판 칸과 단추: `web/site.css`. 화면마다 다른 것만 `web/dashboard.css`, `web/economic.css` 에 있습니다.
- 밤과 안개 스위치, 메뉴의 현재 자리 표시, 처음 열 때의 움직임: `web/shell.js`. 밤이 기본이고, 고른 쪽은 보는 사람의 브라우저에만 기억됩니다.
- 바탕 그림 `web/scene-night.svg`, `web/scene-mist.svg` 는 사진이 아니라 `scripts/build-scene.mjs` 가 그린 것입니다. 가장 먼 능선이 사이클 곡선입니다. 모양이나 색을 바꿀 때만 한 번 실행합니다.

## 대시보드에 입력하기

1. 대시보드 왼쪽 메뉴의 **발표 추가하기**(휴대폰은 오른쪽 아래 **추가**)에서 기술·산업·코인 중 하나, 검증된 위치, ETF·종목·코인, 설정일을 고르고 **등록하기**를 누릅니다.
2. 깃허브 창이 열리면 내용을 고치지 말고 초록색 버튼(Create)을 누릅니다.
3. 2~5분 뒤 화면에 나타납니다. 처리 결과는 그 이슈에 답글로 달립니다.

- 저장소 주인과 협업자가 보낸 것만 반영됩니다. 다른 사람이 보낸 이슈는 무시합니다.
- 입력은 장부 `data/manual/board.json` 에 쌓입니다. 바뀐 기록은 깃허브 커밋에 모두 남습니다.
- 종목 찾기에는 미국 상장 주식과 ETF 전체가 들어 있습니다. 한글 이름은 `web/tickers.js` 에 적고, 나머지는 `scripts/build-tickers.mjs` 가 매번 새로 받은 상장 목록(`web/us-tickers.js`)에서 찾습니다.
- 위치를 고를 때 나오는 단계와 기준은 `web/board-core.js` 의 판독지에서 옵니다.
- 코인은 장부에 `BTC-USD` 모양으로 적힙니다. 미국 종목에도 BTC, ETH 같은 티커가 있어 섞이지 않게 하기 위해서입니다. 새 코인을 찾기 목록에 넣으려면 Actions 의 "코인 종가 확인"으로 종가가 들어오는지 본 뒤 `web/tickers.js` 의 CO 에 적습니다.

## 코인 사이클 판독지

비트코인 하나로 판정하고, 다른 코인은 그 아래 종목처럼 담습니다. 셋 중 둘 이상이 가리키는 단계가 "오늘 자료"이고, 실제 위치는 모임에서 투표로 정합니다.

| 질문 | 자료 |
|---|---|
| 가격이 시장 전체 평균 매입가의 몇 배인가 | MVRV |
| 반감기 뒤 며칠째인가 | 지난 반감기 날짜. 다음 반감기는 공급량을 보고 스스로 넘어갑니다 |
| 돈이 들어오나 | 실현 시총의 석 달·한 달 증감. 미국 현물 ETF 순유입이 같은 쪽인지 함께 봅니다 |

- 단계를 나누는 숫자는 `web/board-core.js` 의 `C.COIN` 한 곳에 있습니다. 2013년 이후 네 번의 사이클을 보고 그은 초안이라, 모임에서 고쳐 씁니다.
- 숫자는 `scripts/coin-cycle.mjs` 가 하루 세 번 새로 계산합니다. MVRV와 실현 시총은 Coin Metrics 공개 자료에서, ETF 자금은 Coinmico 에서 옵니다.
- ETF 자금을 보려면 저장소 비밀값에 `COINMICO_API_KEY` 를 넣습니다(무료). 없으면 그 칸만 비어 있습니다.

## 종가와 수익률

- 종가는 Alpha Vantage 무료 키로 받습니다. 저장소 Settings > Secrets and variables > Actions 에 `ALPHAVANTAGE_API_KEY` 이름으로 넣습니다.
- 무료 키는 하루 25번까지라 ETF·종목·코인을 합쳐 20개 안팎이 알맞습니다. 넘치면 나머지는 다음 갱신 때 받습니다.
- 수익률은 설정일 종가와 최근 종가를 비교합니다. 설정일이 휴장일이면 다음 거래일 종가를 씁니다. 액면분할은 반영하고 배당은 넣지 않습니다.
- 코인은 쉬는 날이 없어 한국 시각 오전 9시에 하루를 끊습니다. 그날 종가는 다음 날 오전 9시 가격이고, 비교하는 S&P500은 그날이나 직전 거래일 종가를 씁니다.
- 설정일 종가는 `data/state/board-prices.json` 에 적어 둡니다. 받아 둔 가격 원자료는 저장소에 올리지 않습니다.

## 자동 실행

- `.github/workflows/update.yml`: 하루 세 번 자료와 종가를 새로 받아 화면을 다시 게시합니다. 비밀값 `FRED_API_KEY`, `ALPHAVANTAGE_API_KEY`, `COINMICO_API_KEY`(선택)를 씁니다.
- `.github/workflows/board-input.yml`: 대시보드에서 보낸 입력을 장부에 반영하고 화면을 다시 만듭니다.

## PC에서 만들어 보기

- Economic 자료: `node scripts/build-web-data.mjs --refresh` (환경변수 `FRED_API_KEY` 필요)
- 대시보드 자료: `node scripts/build-board.mjs` (환경변수 `ALPHAVANTAGE_API_KEY`, 없으면 위치만 만듭니다)
- 지표 목록과 규칙: `config/indicators.json`

출처: 미국 연준 계열 통계(FRED), 로버트 실러 교수 공개 자료, Alpha Vantage(주가, 코인 가격), Coin Metrics 공개 자료(MVRV·실현 시총, CC BY-NC 4.0), [Data by Coinmico](https://coinmico.com)(ETF 자금), 나스닥 상장 종목 목록(datasets/nasdaq-listings, datasets/nyse-other-listings, PDDL).

This product uses the FRED® API but is not endorsed or certified by the Federal Reserve Bank of St. Louis.
