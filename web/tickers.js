// 티커 찾기 목록: 추가 창에서 이름이나 티커를 치면 골라 넣을 수 있게 한다. 여기 없는 미국 상장 종목도 티커를 직접 치면 넣을 수 있다.
// 한 줄에 "티커|이름|종류|찾기말"
(function (root) {
  "use strict";
  var L = [
    "SPY|S&P500|ETF|지수", "QQQ|나스닥100|ETF|지수", "SMH|반에크 반도체|ETF|반도체 semiconductor", "SOXX|아이셰어즈 반도체|ETF|반도체 semiconductor",
    "IGV|아이셰어즈 소프트웨어|ETF|소프트웨어 software", "SKYY|퍼스트트러스트 클라우드|ETF|클라우드 cloud", "CIBR|퍼스트트러스트 사이버보안|ETF|보안 cyber", "HACK|앰플리파이 사이버보안|ETF|보안 cyber",
    "AIQ|글로벌X 인공지능|ETF|AI 인공지능", "BOTZ|글로벌X 로봇·AI|ETF|로봇 robot 피지컬AI", "ROBO|로보글로벌 로봇|ETF|로봇 robot 피지컬AI", "QTUM|디파이언스 양자컴퓨팅|ETF|양자 quantum",
    "DTCR|글로벌X 데이터센터|ETF|데이터센터 data center", "SRVR|페이서 데이터센터 리츠|ETF|데이터센터 리츠 data center", "GRID|퍼스트트러스트 전력망|ETF|전력 전력기기 smart grid", "PAVE|글로벌X 미국 인프라|ETF|인프라 infrastructure",
    "XLU|유틸리티 섹터|ETF|전력 유틸리티 utilities", "XLK|기술 섹터|ETF|기술 technology", "XLI|산업재 섹터|ETF|산업재 industrials", "XLE|에너지 섹터|ETF|에너지 energy", "XLF|금융 섹터|ETF|금융 financials",
    "XLV|헬스케어 섹터|ETF|헬스케어 health", "XLB|소재 섹터|ETF|소재 materials", "XLY|임의소비재 섹터|ETF|소비재 consumer", "XLP|필수소비재 섹터|ETF|소비재 staples", "XLC|통신서비스 섹터|ETF|통신 communication", "XLRE|부동산 섹터|ETF|부동산 리츠 real estate",
    "NLR|반에크 우라늄·원자력|ETF|원자력 원전 nuclear", "URA|글로벌X 우라늄|ETF|원자력 우라늄 uranium", "COPX|글로벌X 구리 광산|ETF|구리 copper", "LIT|글로벌X 리튬·배터리|ETF|배터리 2차전지 lithium", "GDX|반에크 금광|ETF|금 gold", "GLD|SPDR 금|ETF|금 gold",
    "ICLN|아이셰어즈 청정에너지|ETF|태양광 풍력 clean energy", "TAN|인베스코 태양광|ETF|태양광 solar", "ITA|아이셰어즈 항공·방산|ETF|방산 defense", "SHLD|글로벌X 방산 기술|ETF|방산 defense", "XBI|SPDR 바이오|ETF|바이오 biotech", "IBB|아이셰어즈 바이오|ETF|바이오 biotech",
    "ARKK|아크 혁신|ETF|혁신 innovation", "ARKX|아크 우주탐사|ETF|우주 space", "XHB|SPDR 주택건설|ETF|주택 homebuilders", "KRE|SPDR 지역은행|ETF|은행 bank", "KWEB|크레인셰어즈 중국 인터넷|ETF|중국 china", "EWY|아이셰어즈 한국|ETF|한국 korea",
    "NVDA|엔비디아|주식|반도체 GPU nvidia", "AMD|AMD|주식|반도체 GPU", "AVGO|브로드컴|주식|반도체 broadcom", "TSM|TSMC|주식|반도체 파운드리 taiwan", "MU|마이크론|주식|메모리 반도체 micron", "ASML|ASML|주식|반도체 장비", "AMAT|어플라이드 머티어리얼즈|주식|반도체 장비 applied materials",
    "LRCX|램리서치|주식|반도체 장비 lam research", "KLAC|KLA|주식|반도체 장비", "INTC|인텔|주식|반도체 intel", "QCOM|퀄컴|주식|반도체 qualcomm", "ARM|ARM|주식|반도체 설계", "MRVL|마벨|주식|반도체 marvell", "TXN|텍사스 인스트루먼트|주식|반도체 texas instruments",
    "SNDK|샌디스크|주식|메모리 저장장치 sandisk", "WDC|웨스턴디지털|주식|메모리 저장장치 western digital", "STX|시게이트|주식|저장장치 seagate", "DELL|델|주식|서버 dell", "SMCI|슈퍼마이크로|주식|서버 supermicro", "HPE|휴렛팩커드 엔터프라이즈|주식|서버 hewlett",
    "ANET|아리스타|주식|네트워크 arista", "CSCO|시스코|주식|네트워크 cisco", "COHR|코히런트|주식|광통신 coherent", "LITE|루멘텀|주식|광통신 lumentum", "CIEN|시에나|주식|광통신 ciena", "GLW|코닝|주식|광통신 유리 corning",
    "VRT|버티브|주식|데이터센터 전력 냉각 vertiv", "ETN|이튼|주식|전력기기 eaton", "GEV|GE 버노바|주식|전력기기 가스터빈 vernova", "PWR|콴타 서비스|주식|전력망 quanta", "HUBB|허벨|주식|전력기기 hubbell", "BE|블룸에너지|주식|연료전지 bloom",
    "CEG|컨스텔레이션 에너지|주식|원자력 전력 constellation", "VST|비스트라|주식|전력 vistra", "NEE|넥스트에라|주식|전력 유틸리티 nextera", "CCJ|카메코|주식|우라늄 cameco", "OKLO|오클로|주식|원자력 SMR oklo", "SMR|뉴스케일|주식|원자력 SMR nuscale",
    "EQIX|에퀴닉스|주식|데이터센터 리츠 equinix", "DLR|디지털 리얼티|주식|데이터센터 리츠 digital realty", "CRWV|코어위브|주식|데이터센터 클라우드 coreweave", "NBIS|네비우스|주식|데이터센터 클라우드 nebius",
    "MSFT|마이크로소프트|주식|클라우드 microsoft", "GOOGL|알파벳|주식|구글 google alphabet", "AMZN|아마존|주식|클라우드 amazon", "META|메타|주식|페이스북 meta", "AAPL|애플|주식|apple", "ORCL|오라클|주식|클라우드 oracle", "TSLA|테슬라|주식|전기차 로봇 tesla", "IBM|IBM|주식|양자",
    "PLTR|팔란티어|주식|소프트웨어 AI palantir", "CRM|세일즈포스|주식|소프트웨어 salesforce", "NOW|서비스나우|주식|소프트웨어 servicenow", "ADBE|어도비|주식|소프트웨어 adobe", "SNOW|스노우플레이크|주식|소프트웨어 snowflake", "DDOG|데이터독|주식|소프트웨어 datadog", "INTU|인튜이트|주식|소프트웨어 intuit",
    "CRWD|크라우드스트라이크|주식|보안 crowdstrike", "PANW|팔로알토|주식|보안 palo alto", "NET|클라우드플레어|주식|보안 네트워크 cloudflare",
    "ISRG|인튜이티브 서지컬|주식|로봇 수술 intuitive", "TER|테라다인|주식|로봇 반도체 장비 teradyne", "ROK|로크웰 오토메이션|주식|로봇 자동화 rockwell", "SYM|심보틱|주식|로봇 물류 symbotic",
    "LMT|록히드마틴|주식|방산 lockheed", "RTX|RTX|주식|방산 raytheon", "RKLB|로켓랩|주식|우주 rocket lab", "IONQ|아이온큐|주식|양자 ionq", "LLY|일라이릴리|주식|바이오 제약 lilly", "FCX|프리포트 맥모란|주식|구리 freeport", "ALB|앨버말|주식|리튬 albemarle", "XOM|엑손모빌|주식|에너지 석유 exxon", "JPM|JP모건|주식|은행 금융 jpmorgan"
  ].map(function (x) { var p = x.split("|"); return { t: p[0], n: p[1], k: p[2], q: (p[0] + " " + p[1] + " " + (p[3] || "")).toLowerCase() }; });
  var by = {};
  L.forEach(function (x) { by[x.t] = x; });
  root.BCTickers = {
    list: L, get: function (t) { return by[t] || null; },
    // 티커가 그 글자로 시작하는 것을 먼저, 그다음 이름과 찾기말에 들어 있는 것
    find: function (text, max) {
      var s = String(text || "").trim().toLowerCase();
      if (!s) return [];
      var a = L.filter(function (x) { return x.t.toLowerCase().indexOf(s) === 0; });
      var b = L.filter(function (x) { return a.indexOf(x) < 0 && x.q.indexOf(s) >= 0; });
      return a.concat(b).slice(0, max || 7);
    }
  };
})(typeof window !== "undefined" ? window : globalThis);
