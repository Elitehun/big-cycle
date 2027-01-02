// 티커 찾기: 추가 창에서 이름이나 티커를 치면 골라 넣을 수 있게 한다.
//  - L: 스터디에서 자주 볼 것. "티커|이름|종류|찾기말"
//  - KS, KE: 한글 이름을 붙인 주식과 ETF. "티커|이름|찾기말"
//  - CO: 종가가 들어오는 것을 확인한 코인. "기호|이름|찾기말". 티커는 BTC-USD 모양이 된다. 새 코인은 scripts/check-coins.mjs 로 확인하고 넣는다
//  - 나머지 미국 상장 종목 전체는 us-tickers.js 에 있고, 추가 창을 열 때 load() 로 붙인다(영문 이름)
(function (root) {
  "use strict";
  var L = [
    "SPY|S&P500|ETF|지수", "VOO|뱅가드 S&P500|ETF|지수", "QQQ|나스닥100|ETF|지수", "SCHD|슈왑 미국 배당주|ETF|배당 dividend", "IBIT|아이셰어즈 비트코인|ETF|비트코인 암호화폐", "SMH|반에크 반도체|ETF|반도체 semiconductor", "SOXX|아이셰어즈 반도체|ETF|반도체 semiconductor",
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
  ].map(function (x) { var p = x.split("|"); return { t: p[0], n: p[1], k: p[2], q: p[3] || "" }; });
  var KS = [
    "GOOG|알파벳 C|구글 google alphabet;ADI|아날로그디바이스|반도체;MCHP|마이크로칩|반도체;ON|온세미|반도체 전력반도체;NXPI|NXP|반도체 차량용;MPWR|모놀리식파워|반도체 전력;SWKS|스카이웍스|반도체;GFS|글로벌파운드리|반도체 파운드리;UMC|UMC|반도체 파운드리 대만;ASX|ASE|반도체 패키징 대만;AMKR|앰코|반도체 패키징;ENTG|인테그리스|반도체 소재;ONTO|온투|반도체 장비;CAMT|캠텍|반도체 장비",
    "NVMI|노바|반도체 장비;CRUS|시러스로직|반도체;RMBS|램버스|메모리 반도체;ALAB|아스테라랩스|반도체 데이터센터;CRDO|크레도|반도체 데이터센터 네트워크;AAOI|어플라이드옵토|광통신;WOLF|울프스피드|전력반도체;LSCC|래티스|반도체;SITM|사이타임|반도체;MKSI|MKS|반도체 장비;FORM|폼팩터|반도체 장비;ACLS|액셀리스|반도체 장비;AEHR|에어테스트|반도체 장비",
    "STM|ST마이크로|반도체;CBRS|세레브라스|AI 반도체;HPQ|HP|컴퓨터;NTAP|넷앱|저장장치;ACN|액센츄어|컨설팅;ADP|ADP|급여;WDAY|워크데이|소프트웨어;TEAM|아틀라시안|소프트웨어;MDB|몽고DB|소프트웨어 데이터베이스;ZS|지스케일러|보안;FTNT|포티넷|보안;OKTA|옥타|보안;S|센티넬원|보안;RBRK|루브릭|보안;HUBS|허브스팟|소프트웨어;DOCU|도큐사인|소프트웨어",
    "ZM|줌|화상회의;TWLO|트윌리오|소프트웨어;SHOP|쇼피파이|전자상거래;XYZ|블록|핀테크 스퀘어;PYPL|페이팔|핀테크;COIN|코인베이스|암호화폐 비트코인;HOOD|로빈후드|핀테크 증권;SOFI|소파이|핀테크;AFRM|어펌|핀테크;UPST|업스타트|핀테크;NU|누홀딩스|핀테크 브라질;MSTR|스트래티지|비트코인 마이크로스트래티지;MARA|마라홀딩스|비트코인 채굴;RIOT|라이엇|비트코인 채굴",
    "CLSK|클린스파크|비트코인 채굴;IREN|아이렌|비트코인 데이터센터;CIFR|사이퍼|비트코인 데이터센터;HUT|헛8|비트코인 데이터센터;APLD|어플라이드디지털|데이터센터;WULF|테라울프|비트코인 데이터센터;CORZ|코어사이언티픽|비트코인 데이터센터;GLXY|갤럭시디지털|암호화폐 데이터센터;CRCL|서클|스테이블코인 암호화폐;FIG|피그마|소프트웨어 디자인;GTLB|깃랩|소프트웨어",
    "ESTC|엘라스틱|소프트웨어;DT|다이나트레이스|소프트웨어;CDNS|케이던스|반도체 설계;SNPS|시놉시스|반도체 설계;PTC|PTC|소프트웨어;ADSK|오토데스크|소프트웨어;ROP|로퍼|소프트웨어;TYL|타일러|소프트웨어;VEEV|비바시스템즈|소프트웨어 헬스케어;CTSH|코그니전트|IT서비스;INFY|인포시스|인도 IT서비스;EPAM|EPAM|IT서비스;GDDY|고대디|도메인;AKAM|아카마이|네트워크",
    "FFIV|F5|네트워크;FSLY|패스틀리|네트워크;DOCN|디지털오션|클라우드;BOX|박스|클라우드;DBX|드롭박스|클라우드;RBLX|로블록스|게임 메타버스;U|유니티|게임;TTWO|테이크투|게임;APP|앱러빈|광고 게임;TTD|트레이드데스크|광고;PINS|핀터레스트|소셜;SNAP|스냅|소셜 스냅챗;RDDT|레딧|소셜;SPOT|스포티파이|음악;NFLX|넷플릭스|스트리밍;DIS|디즈니|스트리밍 놀이공원",
    "LYV|라이브네이션|공연;SONY|소니|게임 일본;NTES|넷이즈|게임 중국;SE|씨(Sea)|전자상거래 게임 동남아;GRAB|그랩|차량호출 동남아;CPNG|쿠팡|전자상거래 한국;MELI|메르카도리브레|전자상거래 남미;BABA|알리바바|전자상거래 중국;JD|징둥|전자상거래 중국;PDD|핀둬둬|전자상거래 중국 테무;BIDU|바이두|검색 중국;TCOM|트립닷컴|여행 중국;TME|텐센트뮤직|음악 중국",
    "BILI|빌리빌리|동영상 중국;NIO|니오|전기차 중국;XPEV|샤오펑|전기차 중국;LI|리오토|전기차 중국;UBER|우버|차량호출;LYFT|리프트|차량호출;DASH|도어대시|배달;ABNB|에어비앤비|여행;BKNG|부킹홀딩스|여행;EXPE|익스피디아|여행;EBAY|이베이|전자상거래;ETSY|엣시|전자상거래;CHWY|츄이|반려동물;W|웨이페어|전자상거래;CVNA|카바나|중고차;DKNG|드래프트킹스|스포츠베팅",
    "DUOL|듀오링고|교육;WBTN|웹툰엔터테인먼트|네이버웹툰;GRVY|그라비티|게임;SOUN|사운드하운드|AI 음성;BBAI|빅베어AI|AI;AI|C3 AI|AI;PATH|유아이패스|AI 자동화;TEM|템퍼스AI|AI 헬스케어;SERV|서브로보틱스|로봇 배달;RGTI|리게티|양자;QBTS|디웨이브퀀텀|양자;QUBT|퀀텀컴퓨팅|양자;JOBY|조비|도심항공 UAM;ACHR|아처|도심항공 UAM;EH|이항|드론 중국",
    "LUNR|인튜이티브머신스|우주;ASTS|AST스페이스모바일|우주 위성;PL|플래닛랩스|우주 위성;RDW|레드와이어|우주;SPCE|버진갤럭틱|우주;SPCX|스페이스X|우주 일론머스크 스타링크;ANT|앤트로픽|AI 클로드;VSAT|비아샛|위성;GSAT|글로벌스타|위성;FLY|파이어플라이|우주;VOYG|보이저|우주;RIVN|리비안|전기차;LCID|루시드|전기차;F|포드|자동차;GM|GM|자동차 제너럴모터스",
    "STLA|스텔란티스|자동차;TM|도요타|자동차 일본;HMC|혼다|자동차 일본;RACE|페라리|자동차;QS|퀀텀스케이프|배터리 전고체;SQM|SQM|리튬;LAC|리튬아메리카스|리튬;ENVX|에노빅스|배터리;CHPT|차지포인트|충전;PLUG|플러그파워|수소;BLDP|발라드파워|수소;FCEL|퓨얼셀에너지|수소 연료전지;ENPH|엔페이즈|태양광;SEDG|솔라엣지|태양광;FSLR|퍼스트솔라|태양광;RUN|선런|태양광",
    "NXT|넥스트파워|태양광 넥스트래커;ARRY|어레이|태양광;CSIQ|캐나디안솔라|태양광;FLNC|플루언스|ESS 배터리;EOSE|이오스에너지|ESS 배터리;MBLY|모빌아이|자율주행;AUR|오로라|자율주행 트럭;PONY|포니AI|자율주행 중국;WRD|위라이드|자율주행 중국;APTV|앱티브|자동차부품;MGA|마그나|자동차부품;HSAI|허사이|라이다 자율주행;CVX|셰브론|석유;COP|코노코필립스|석유",
    "OXY|옥시덴탈|석유;SLB|SLB|석유 슐럼버거;HAL|핼리버튼|석유;BKR|베이커휴즈|석유 가스터빈;EOG|EOG|석유;DVN|데번|석유;FANG|다이아몬드백|석유;PSX|필립스66|정유;VLO|발레로|정유;MPC|마라톤페트롤리엄|정유;KMI|킨더모건|천연가스 파이프라인;WMB|윌리엄스|천연가스 파이프라인;OKE|원오크|파이프라인;ET|에너지트랜스퍼|파이프라인;EPD|엔터프라이즈프로덕츠|파이프라인",
    "MPLX|MPLX|파이프라인;LNG|셰니에르|천연가스 LNG;VG|벤처글로벌|천연가스 LNG;EQT|EQT|천연가스;AR|안테로리소시스|천연가스;TRGP|타르가|천연가스;SHEL|쉘|석유 영국;BP|BP|석유 영국;TTE|토탈에너지스|석유 프랑스;EQNR|에퀴노르|석유 노르웨이;PBR|페트로브라스|석유 브라질;EC|에코페트롤|석유 콜롬비아;ENB|엔브리지|파이프라인 캐나다;SU|선코어|석유 캐나다",
    "NNE|나노뉴클리어|원자력 SMR;LEU|센트러스|원자력 우라늄 농축;UEC|우라늄에너지|우라늄;DNN|데니슨마인스|우라늄;NXE|넥스젠|우라늄;UUUU|에너지퓨얼스|우라늄 희토류;BWXT|BWXT|원자력 방산;TLN|탈렌|전력 원자력;NRG|NRG에너지|전력;DUK|듀크에너지|전력 유틸리티;SO|서던컴퍼니|전력 유틸리티;D|도미니언|전력 유틸리티 데이터센터;AEP|AEP|전력 유틸리티",
    "EXC|엑셀론|전력 유틸리티;SRE|셈프라|전력 유틸리티;PEG|PSEG|전력 유틸리티 원자력;ED|콘에디슨|전력 유틸리티;XEL|엑셀에너지|전력 유틸리티;PCG|PG&E|전력 유틸리티;EIX|에디슨인터내셔널|전력 유틸리티;WEC|WEC|전력 유틸리티;ETR|엔터지|전력 유틸리티;AWK|아메리칸워터|수도 유틸리티;CAT|캐터필러|건설기계 발전기;DE|디어|농기계 존디어;HON|하니웰|산업재 자동화",
    "GE|GE에어로스페이스|항공 엔진 방산;MMM|3M|산업재;BA|보잉|항공 방산;NOC|노스럽그러먼|방산;GD|제너럴다이내믹스|방산;LHX|L3해리스|방산;HII|헌팅턴잉걸스|방산 조선;TDG|트랜스다임|항공부품;HWM|하우멧|항공부품;HEI|하이코|항공부품;AXON|액슨|보안 테이저;KTOS|크라토스|방산 드론;AVAV|에어로바이런먼트|방산 드론;ONDS|온다스|방산 드론;RCAT|레드캣|방산 드론",
    "LDOS|레이도스|방산;BAH|부즈앨런|방산 컨설팅;EMR|에머슨|자동화 산업재;ITW|일리노이툴웍스|산업재;PH|파커하니핀|산업재;CMI|커민스|엔진 발전기;PCAR|파카|트럭;JCI|존슨콘트롤즈|냉각 데이터센터;CARR|캐리어|냉난방;TT|트레인|냉난방 데이터센터;OTIS|오티스|승강기;AME|아메텍|산업재;FAST|패스널|산업재;URI|유나이티드렌탈|장비임대;GWW|그레인저|산업재",
    "WM|웨이스트매니지먼트|폐기물;RSG|리퍼블릭서비스|폐기물;UNP|유니언퍼시픽|철도;CSX|CSX|철도;NSC|노퍽서던|철도;UPS|UPS|물류;FDX|페덱스|물류;DAL|델타항공|항공;UAL|유나이티드항공|항공;AAL|아메리칸항공|항공;LUV|사우스웨스트항공|항공;ODFL|올드도미니언|트럭운송;EME|엠코|건설 데이터센터;FIX|컴포트시스템즈|냉난방 데이터센터;MTZ|마스텍|건설 전력망",
    "NVT|엔벤트|전력기기 데이터센터;POWL|파월|전력기기;AYI|아큐이티|조명;GNRC|제너락|발전기;JBL|자빌|전자제조;FLEX|플렉스|전자제조;CLS|셀레스티카|전자제조 데이터센터;SANM|산미나|전자제조;TTMI|TTM|기판;APH|암페놀|커넥터 데이터센터;TEL|TE커넥티비티|커넥터;KEYS|키사이트|계측;GRMN|가민|웨어러블;MSI|모토로라솔루션스|통신장비;UI|유비쿼티|네트워크",
    "ZBRA|지브라|바코드 로봇;CGNX|코그넥스|머신비전 로봇;RR|리치테크로보틱스|로봇;BAC|뱅크오브아메리카|은행;WFC|웰스파고|은행;C|씨티그룹|은행;GS|골드만삭스|투자은행;MS|모건스탠리|투자은행;SCHW|찰스슈왑|증권;BLK|블랙록|자산운용;BX|블랙스톤|사모펀드;KKR|KKR|사모펀드;APO|아폴로|사모펀드;ARES|아레스|사모펀드;CG|칼라일|사모펀드;OWL|블루아울|사모대출",
    "ARCC|아레스캐피털|사모대출 배당;MAIN|메인스트리트|사모대출 배당;BRK-B|버크셔해서웨이 B|워런버핏;BRK-A|버크셔해서웨이 A|워런버핏;V|비자|카드 결제;MA|마스터카드|카드 결제;AXP|아메리칸익스프레스|카드 아멕스;COF|캐피털원|카드;USB|US뱅코프|은행;PNC|PNC|은행;TFC|트루이스트|은행;SPGI|S&P글로벌|신용평가;MCO|무디스|신용평가;ICE|인터컨티넨탈익스체인지|거래소",
    "CME|CME그룹|거래소;NDAQ|나스닥|거래소;CBOE|시카고옵션거래소|거래소;MSCI|MSCI|지수;FICO|페어아이작|신용점수;FISV|파이서브|결제;FIS|FIS|결제;GPN|글로벌페이먼츠|결제;PGR|프로그레시브|보험;CB|처브|보험;TRV|트래블러스|보험;ALL|올스테이트|보험;AIG|AIG|보험;MET|메트라이프|보험;PRU|푸르덴셜파이낸셜|보험;AFL|애플랙|보험;AON|에이온|보험중개",
    "LMND|레모네이드|보험 AI;HSBC|HSBC|은행 영국;UBS|UBS|은행 스위스;DB|도이체방크|은행 독일;BCS|바클레이스|은행 영국;MUFG|미쓰비시UFJ|은행 일본;SMFG|미쓰이스미토모|은행 일본;KB|KB금융|은행 한국;SHG|신한지주|은행 한국;WF|우리금융지주|은행 한국;KEP|한국전력|전력 한국;PKX|포스코홀딩스|철강 한국;LPL|LG디스플레이|디스플레이 한국;SKM|SK텔레콤|통신 한국",
    "KT|KT|통신 한국;IBKR|인터랙티브브로커스|증권;LPLA|LPL파이낸셜|증권;UNH|유나이티드헬스|건강보험;JNJ|존슨앤드존슨|제약;ABBV|애브비|제약;MRK|머크|제약;PFE|화이자|제약;NVO|노보노디스크|비만약 제약 위고비;AZN|아스트라제네카|제약;NVS|노바티스|제약;SNY|사노피|제약;GSK|GSK|제약;BMY|브리스톨마이어스|제약;AMGN|암젠|바이오;GILD|길리어드|바이오",
    "VRTX|버텍스|바이오;REGN|리제네론|바이오;BIIB|바이오젠|바이오;MRNA|모더나|바이오 백신;BNTX|바이오엔텍|바이오 백신;TMO|써모피셔|의료장비;DHR|다나허|의료장비;ABT|애보트|의료기기;MDT|메드트로닉|의료기기;SYK|스트라이커|의료기기 로봇;BSX|보스턴사이언티픽|의료기기;EW|에드워즈|의료기기;DXCM|덱스콤|의료기기 혈당;PODD|인슐렛|의료기기;IDXX|아이덱스|동물의료",
    "ZTS|조에티스|동물의약;CVS|CVS헬스|약국 보험;CI|시그나|건강보험;ELV|엘리번스|건강보험;HUM|휴매나|건강보험;CNC|센틴|건강보험;MCK|맥케슨|의약유통;COR|센코라|의약유통;CAH|카디널헬스|의약유통;HCA|HCA헬스케어|병원;GEHC|GE헬스케어|의료장비;BDX|벡톤디킨슨|의료기기;HIMS|힘스앤허스|원격의료 비만약;TDOC|텔라닥|원격의료;OSCR|오스카헬스|건강보험",
    "CRSP|크리스퍼|유전자가위 바이오;NTLA|인텔리아|유전자가위 바이오;BEAM|빔테라퓨틱스|유전자가위 바이오;VKTX|바이킹테라퓨틱스|비만약 바이오;ALNY|앨나일람|바이오;ILMN|일루미나|유전체;RXRX|리커전|AI 신약;IQV|아이큐비아|임상;WMT|월마트|유통;COST|코스트코|유통;TGT|타깃|유통;HD|홈디포|유통;LOW|로우스|유통;MCD|맥도날드|외식;SBUX|스타벅스|외식;CMG|치폴레|외식",
    "YUM|얌브랜즈|외식 KFC;QSR|레스토랑브랜즈|외식 버거킹;DPZ|도미노피자|외식;NKE|나이키|의류;LULU|룰루레몬|의류;DECK|데커스|신발 호카;ONON|온홀딩|신발;CROX|크록스|신발;BIRK|버켄스탁|신발;TJX|TJX|유통;ROST|로스스토어|유통;ULTA|울타뷰티|화장품;EL|에스티로더|화장품;ELF|엘프뷰티|화장품;PG|P&G|생활용품;KO|코카콜라|음료;PEP|펩시코|음료",
    "MNST|몬스터베버리지|음료;KDP|큐리그닥터페퍼|음료;CELH|셀시어스|음료;PM|필립모리스|담배;MO|알트리아|담배;BTI|브리티시아메리칸토바코|담배;CL|콜게이트|생활용품;KMB|킴벌리클라크|생활용품;MDLZ|몬델리즈|식품;GIS|제너럴밀스|식품;KHC|크래프트하인즈|식품;HSY|허쉬|식품;STZ|컨스텔레이션브랜즈|주류;BUD|AB인베브|주류;DEO|디아지오|주류;TSN|타이슨푸드|식품;KR|크로거|유통",
    "SYY|시스코 식자재|식자재;DG|달러제너럴|유통;DLTR|달러트리|유통;ORLY|오라일리|자동차부품;AZO|오토존|자동차부품;BBY|베스트바이|유통;GME|게임스톱|유통;AMC|AMC|영화관;MAR|메리어트|호텔;HLT|힐튼|호텔;RCL|로열캐리비안|크루즈;CCL|카니발|크루즈;LVS|라스베이거스샌즈|카지노;MGM|MGM|카지노;WYNN|윈리조트|카지노;CAVA|카바|외식;SG|스위트그린|외식",
    "WING|윙스톱|외식;BROS|더치브로스|외식;TOST|토스트|외식 결제;LEN|레나|주택건설;DHI|DR호튼|주택건설;PHM|풀티|주택건설;NVR|NVR|주택건설;RL|랄프로렌|의류;TPR|태피스트리|의류 코치;AS|아머스포츠|의류;PTON|펠로톤|운동기구;FERG|퍼거슨|건자재;LIN|린데|산업가스;SHW|셔윈윌리엄스|페인트;APD|에어프로덕츠|산업가스;ECL|에코랩|수처리;NUE|뉴코어|철강",
    "STLD|스틸다이내믹스|철강;CLF|클리블랜드클리프스|철강;AA|알코아|알루미늄;NEM|뉴몬트|금광;AEM|애그니코이글|금광;B|배릭|금광;WPM|휘튼|금 은;FNV|프랑코네바다|금;KGC|킨로스|금광;AU|앵글로골드|금광;GFI|골드필즈|금광;PAAS|팬아메리칸실버|은광;HL|헤클라|은광;CDE|쿠어마이닝|은광;AG|퍼스트마제스틱|은광;BHP|BHP|광산 구리;RIO|리오틴토|광산 구리;VALE|발레|철광석",
    "SCCO|서던코퍼|구리;TECK|텍리소시스|구리;MP|MP머티리얼즈|희토류;USAR|USA희토류|희토류;TMC|TMC|심해광물;VMC|벌컨|건자재;MLM|마틴마리에타|건자재;CRH|CRH|건자재;DOW|다우|화학;DD|듀폰|화학;O|리얼티인컴|리츠 배당;PLD|프로로지스|리츠 물류;AMT|아메리칸타워|리츠 통신탑;CCI|크라운캐슬|리츠 통신탑;SPG|사이먼프로퍼티|리츠 쇼핑몰;WELL|웰타워|리츠 헬스케어",
    "PSA|퍼블릭스토리지|리츠 창고;VICI|VICI|리츠 카지노;IRM|아이언마운틴|리츠 데이터센터;CBRE|CBRE|부동산;Z|질로우|부동산;OPEN|오픈도어|부동산;AGNC|AGNC|리츠 배당;NLY|애널리캐피털|리츠 배당;T|AT&T|통신;VZ|버라이즌|통신;TMUS|T모바일|통신;CMCSA|컴캐스트|통신;CHTR|차터|통신;NOK|노키아|통신장비;ERIC|에릭슨|통신장비;VOD|보다폰|통신 영국",
    "SAP|SAP|소프트웨어 독일;RELX|렐엑스|정보 영국"
  ], KE = [
    "VOO|뱅가드 S&P500|지수;IVV|아이셰어즈 S&P500|지수;SPYM|SPDR S&P500 저비용|지수;VTI|뱅가드 미국 전체|지수;ITOT|아이셰어즈 미국 전체|지수;VT|뱅가드 전세계|지수;VXUS|뱅가드 미국 제외 전세계|지수 해외;VEA|뱅가드 선진국|지수 해외;VWO|뱅가드 신흥국|지수 해외;EEM|아이셰어즈 신흥국|지수 해외;IEMG|아이셰어즈 신흥국 핵심|지수 해외",
    "EFA|아이셰어즈 선진국|지수 해외;QQQM|나스닥100 저비용|지수;QQQE|나스닥100 동일가중|지수;DIA|다우존스30|지수;IWM|러셀2000 소형주|지수;VB|뱅가드 소형주|지수;IJR|아이셰어즈 소형주|지수;MDY|SPDR 중형주|지수;IJH|아이셰어즈 중형주|지수;RSP|S&P500 동일가중|지수;OEF|S&P100|지수;MGK|뱅가드 초대형 성장주|성장;VUG|뱅가드 성장주|성장",
    "VTV|뱅가드 가치주|가치;SCHG|슈왑 대형 성장주|성장;SCHX|슈왑 대형주|지수;IWF|러셀1000 성장주|성장;IWD|러셀1000 가치주|가치;IVW|S&P500 성장주|성장;IVE|S&P500 가치주|가치;MTUM|아이셰어즈 모멘텀|모멘텀;QUAL|아이셰어즈 퀄리티|퀄리티;USMV|아이셰어즈 저변동성|저변동;SPLV|인베스코 저변동성|저변동;SPMO|인베스코 S&P500 모멘텀|모멘텀",
    "COWZ|페이서 현금흐름|현금흐름;MOAT|반에크 경제적 해자|해자;AVUV|아반티스 소형 가치주|가치;SCHD|슈왑 미국 배당주|배당 dividend;VIG|뱅가드 배당성장|배당 dividend;VYM|뱅가드 고배당|배당 dividend;DGRO|아이셰어즈 배당성장|배당 dividend;HDV|아이셰어즈 고배당|배당 dividend;NOBL|프로셰어즈 배당귀족|배당 dividend",
    "SPYD|SPDR S&P500 고배당|배당 dividend;DVY|아이셰어즈 배당주|배당 dividend;SDY|SPDR 배당주|배당 dividend;DGRW|위즈덤트리 배당성장|배당 dividend;JEPI|JP모건 S&P500 커버드콜|커버드콜 배당 covered call;JEPQ|JP모건 나스닥 커버드콜|커버드콜 배당 covered call",
    "QYLD|글로벌X 나스닥100 커버드콜|커버드콜 배당 covered call;XYLD|글로벌X S&P500 커버드콜|커버드콜 배당 covered call;RYLD|글로벌X 러셀2000 커버드콜|커버드콜 배당 covered call;QYLG|글로벌X 나스닥100 커버드콜 성장|커버드콜 배당 covered call;DIVO|앰플리파이 배당 커버드콜|커버드콜 배당 covered call",
    "SPYI|네오스 S&P500 커버드콜|커버드콜 배당 covered call;QQQI|네오스 나스닥100 커버드콜|커버드콜 배당 covered call;GPIQ|골드만삭스 나스닥100 커버드콜|커버드콜 배당 covered call;GPIX|골드만삭스 S&P500 커버드콜|커버드콜 배당 covered call;TLTW|아이셰어즈 장기국채 커버드콜|커버드콜 채권 covered call",
    "PFF|아이셰어즈 우선주|우선주 배당;TQQQ|레버리지 나스닥100 3배|레버리지;SQQQ|인버스 나스닥100 3배|인버스;QLD|레버리지 나스닥100 2배|레버리지;PSQ|인버스 나스닥100|인버스;UPRO|레버리지 S&P500 3배 (프로셰어즈)|레버리지;SPXL|레버리지 S&P500 3배 (디렉시온)|레버리지;SPXU|인버스 S&P500 3배 (프로셰어즈)|인버스;SPXS|인버스 S&P500 3배 (디렉시온)|인버스",
    "SSO|레버리지 S&P500 2배|레버리지;SH|인버스 S&P500|인버스;SOXL|레버리지 반도체 3배|레버리지 반도체;SOXS|인버스 반도체 3배|인버스 반도체;USD|레버리지 반도체 2배|레버리지 반도체;TECL|레버리지 기술주 3배|레버리지;TNA|레버리지 러셀2000 3배|레버리지;TSLL|레버리지 테슬라 2배|레버리지 테슬라;NVDL|레버리지 엔비디아 2배|레버리지 엔비디아;TMF|레버리지 장기국채 3배|레버리지 채권;BITX|레버리지 비트코인 2배|레버리지 비트코인",
    "KORU|레버리지 한국 3배|레버리지 한국;LABU|레버리지 바이오 3배|레버리지 바이오;FNGU|레버리지 빅테크 3배|레버리지;XSD|SPDR 반도체|반도체 semiconductor;PSI|인베스코 반도체|반도체 semiconductor;SOXQ|인베스코 필라델피아 반도체|반도체 semiconductor;FTXL|퍼스트트러스트 반도체|반도체 semiconductor;SMHX|반에크 팹리스 반도체|반도체 설계 fabless",
    "CHPX|글로벌X AI 반도체|반도체 양자;DRAM|라운드힐 메모리 반도체|메모리 반도체 memory;DISK|테마 메모리 반도체|메모리 반도체 memory;DDRX|테마즈 메모리 반도체|메모리 반도체 memory;VGT|뱅가드 기술|기술;IYW|아이셰어즈 기술|기술;FTEC|피델리티 기술|기술;WCLD|위즈덤트리 클라우드|클라우드 소프트웨어;CLOU|글로벌X 클라우드|클라우드 소프트웨어",
    "IHAK|아이셰어즈 사이버보안|보안;BUG|글로벌X 사이버보안|보안;FDN|퍼스트트러스트 인터넷|인터넷;ARTY|아이셰어즈 미래 AI·기술|AI 인공지능;CHAT|라운드힐 생성형 AI|AI 인공지능;IGPT|인베스코 AI·차세대 소프트웨어|AI 인공지능;IVES|웨드부시 AI 혁명|AI 인공지능;AIS|비스타셰어즈 AI 슈퍼사이클|AI 인프라;AIPO|디파이언스 AI·전력 인프라|AI 전력",
    "MAGS|라운드힐 매그니피센트7|빅테크 매그니피센트;FNGS|마이크로섹터스 빅테크|빅테크;ARKG|아크 유전체|바이오 유전체;ARKQ|아크 자율주행·로봇|로봇 자율주행;ARKW|아크 차세대 인터넷|인터넷 AI;ARKF|아크 핀테크|핀테크;HUMN|라운드힐 휴머노이드 로봇|로봇 휴머노이드;KOID|크레인셰어즈 휴머노이드 로봇|로봇 휴머노이드 피지컬AI;BOTT|테마즈 휴머노이드 로봇|로봇 휴머노이드",
    "RACK|반에크 데이터센터 공급망|데이터센터 data center;IDGT|아이셰어즈 디지털 인프라|데이터센터 리츠;ZAP|글로벌X 미국 전력화|전력 전력기기;VOLT|테마 전력화|전력 전력기기;ELFY|ALPS 전력화 인프라|전력 전력기기;POWR|아이셰어즈 미국 전력 인프라|전력 전력기기;IFRA|아이셰어즈 미국 인프라|인프라;IGF|아이셰어즈 글로벌 인프라|인프라",
    "NUKZ|레인지 원자력|원자력 원전 nuclear;URNM|스프롯 우라늄 광산|우라늄 원자력;URNJ|스프롯 소형 우라늄 광산|우라늄 원자력;PBW|인베스코 청정에너지|태양광 풍력;QCLN|퍼스트트러스트 청정에너지|태양광 전기차;ACES|ALPS 청정에너지|태양광 풍력;FAN|퍼스트트러스트 풍력|풍력;HYDR|글로벌X 수소|수소;DRIV|글로벌X 자율주행·전기차|전기차 자율주행",
    "IDRV|아이셰어즈 자율주행·전기차|전기차 자율주행;BATT|앰플리파이 배터리|배터리 2차전지;XAR|SPDR 항공·방산|방산;PPA|인베스코 항공·방산|방산;UFO|프로큐어 우주|우주 space;MARS|라운드힐 우주|우주 space;JETS|US글로벌 항공사|항공 여행;IYT|아이셰어즈 운송|운송 물류;XTN|SPDR 운송|운송 물류;IBIT|아이셰어즈 비트코인|비트코인 암호화폐",
    "FBTC|피델리티 비트코인|비트코인 암호화폐;GBTC|그레이스케일 비트코인|비트코인 암호화폐;BITO|프로셰어즈 비트코인 선물|비트코인 암호화폐;ETHA|아이셰어즈 이더리움|이더리움 암호화폐;BLOK|앰플리파이 블록체인|블록체인 암호화폐;WGMI|코인셰어즈 비트코인 채굴|비트코인 채굴;TLT|아이셰어즈 미국 장기국채|채권 20년;EDV|뱅가드 초장기 국채|채권;IEF|아이셰어즈 미국 국채 7~10년|채권",
    "IEI|아이셰어즈 미국 국채 3~7년|채권;SHY|아이셰어즈 미국 국채 1~3년|채권;GOVT|아이셰어즈 미국 국채 전체|채권;SGOV|아이셰어즈 초단기 국채|채권 현금 파킹;BIL|SPDR 초단기 국채|채권 현금 파킹;SHV|아이셰어즈 단기 국채|채권 현금 파킹;USFR|위즈덤트리 변동금리 국채|채권 현금 파킹;TIP|아이셰어즈 물가연동국채|채권 물가;AGG|아이셰어즈 미국 종합채권|채권",
    "BND|뱅가드 미국 종합채권|채권;LQD|아이셰어즈 투자등급 회사채|채권;VCIT|뱅가드 중기 회사채|채권;HYG|아이셰어즈 하이일드 회사채|채권;JNK|SPDR 하이일드 회사채|채권;EMB|아이셰어즈 신흥국 달러채권|채권;MUB|아이셰어즈 지방채|채권;BNDX|뱅가드 해외채권|채권;JAAA|야누스헨더슨 AAA CLO|채권;IAU|아이셰어즈 금|금 gold 안전자산",
    "GLDM|SPDR 금 저비용|금 gold 안전자산;SLV|아이셰어즈 은|은 silver;GDXJ|반에크 소형 금광|금광 gold;SIL|글로벌X 은광|은광 silver;SILJ|앰플리파이 소형 은광|은광 silver;CPER|구리 선물|구리 copper;PPLT|애버딘 백금|백금 platinum;PALL|애버딘 팔라듐|팔라듐;REMX|반에크 희토류|희토류 rare earth;DBC|인베스코 원자재|원자재",
    "PDBC|인베스코 원자재 (세금서류 없음)|원자재;DBA|인베스코 농산물|농산물;USO|미국 원유|원유 석유;BNO|브렌트유|원유 석유;UNG|미국 천연가스|천연가스;UUP|인베스코 달러 강세|달러;FXY|인베스코 엔화|엔화 일본;XME|SPDR 금속·광산|철강 광산;PICK|아이셰어즈 금속·광산|광산;XOP|SPDR 석유·가스 탐사|석유;OIH|반에크 원유 서비스|석유;AMLP|알레리안 MLP|파이프라인 배당",
    "VDE|뱅가드 에너지|에너지;FXI|아이셰어즈 중국 대형주|중국;MCHI|아이셰어즈 MSCI 중국|중국;ASHR|중국 본토 CSI300|중국;CQQQ|인베스코 중국 기술|중국 기술;EWJ|아이셰어즈 일본|일본;DXJ|위즈덤트리 일본 환헤지|일본;EWT|아이셰어즈 대만|대만;INDA|아이셰어즈 인도|인도;EPI|위즈덤트리 인도|인도;SMIN|아이셰어즈 인도 소형주|인도;EWZ|아이셰어즈 브라질|브라질",
    "EWW|아이셰어즈 멕시코|멕시코;VNM|반에크 베트남|베트남;EIDO|아이셰어즈 인도네시아|인도네시아;EWS|아이셰어즈 싱가포르|싱가포르;EWA|아이셰어즈 호주|호주;EWC|아이셰어즈 캐나다|캐나다;EWU|아이셰어즈 영국|영국;EWG|아이셰어즈 독일|독일;EWQ|아이셰어즈 프랑스|프랑스;EWI|아이셰어즈 이탈리아|이탈리아;VGK|뱅가드 유럽|유럽;FEZ|SPDR 유로존 50|유럽;EUAD|유럽 방산|유럽 방산",
    "ARGT|글로벌X 아르헨티나|아르헨티나;ILF|아이셰어즈 남미 40|남미;KSA|아이셰어즈 사우디|사우디;VNQ|뱅가드 미국 리츠|리츠 부동산;SCHH|슈왑 미국 리츠|리츠 부동산;IYR|아이셰어즈 미국 부동산|리츠 부동산;KBE|SPDR 은행|은행 금융;KBWB|인베스코 대형 은행|은행 금융;IAI|아이셰어즈 증권사|증권 금융;KIE|SPDR 보험|보험 금융;VFH|뱅가드 금융|금융",
    "IHI|아이셰어즈 의료기기|의료기기;VHT|뱅가드 헬스케어|헬스케어;PPH|반에크 제약|제약;XRT|SPDR 소매|소비재 유통;ITB|아이셰어즈 주택건설|주택;IYC|아이셰어즈 소비재|소비재;PEJ|인베스코 레저|여행 외식;ESPO|반에크 게임|게임;HERO|글로벌X 게임|게임;VIXY|단기 변동성(VIX)|변동성;UVXY|레버리지 변동성(VIX) 1.5배|변동성 레버리지;DBMF|아이엠지피 매니지드 퓨처스|대체투자"
  ];
  var CO = "BTC|비트코인|bitcoin;ETH|이더리움|ethereum;XRP|리플|ripple 엑스알피;SOL|솔라나|solana;DOGE|도지코인|dogecoin 밈코인;ADA|에이다|cardano 카르다노;AVAX|아발란체|avalanche;LINK|체인링크|chainlink;SUI|수이|sui;HBAR|헤데라|hedera;LTC|라이트코인|litecoin;XLM|스텔라루멘|stellar;BCH|비트코인캐시|bitcoin cash;DOT|폴카닷|polkadot;UNI|유니스왑|uniswap;AAVE|에이브|aave;NEAR|니어프로토콜|near protocol;SHIB|시바이누|shiba inu 밈코인";
  var NO = { BNB: "비앤비", TRX: "트론", HYPE: "하이퍼리퀴드" };   // 확인해 보니 종가 자료가 없는 코인(2027-01-02)
  CO.split(";").forEach(function (x) { var p = x.split("|"); L.push({ t: p[0] + "-USD", n: p[1], k: "코인", q: p[2] + " " + p[0] + " 코인 암호화폐 가상자산" }); });
  [[KS, "주식"], [KE, "ETF"]].forEach(function (g) { g[0].join(";").split(";").forEach(function (x) { var p = x.split("|"); if (!L.some(function (y) { return y.t === p[0]; })) L.push({ t: p[0], n: p[1], k: g[1], q: p[2] || "" }); }); });
  var by = {}, full = {}, rest = [], squash = function (s) { return s.replace(/[\s·,.()&-]/g, ""); };
  var ready = function (x) { x.q = (x.n + " " + x.q + " " + (x.e || "")).toLowerCase(); x.z = squash(x.q); return x; };
  L.forEach(function (x) { by[x.t] = ready(x); });

  root.BCTickers = {
    list: L, count: function () { return L.length + rest.length; },
    // 한글 이름이 있으면 그것, 없으면 전체 목록의 영문 이름(full: true)
    get: function (t) { return by[t] || full[t] || null; },
    // 종가 자료가 없어 넣을 수 없는 코인이면 그 이름
    noCoin: function (text) { var s = String(text || "").trim().toUpperCase().replace(/-USD$/, ""); return NO[s] || Object.keys(NO).map(function (k) { return NO[k]; }).filter(function (n) { return n === s; })[0] || null; },
    // 전체 목록 붙이기: 한 줄에 "티커|영문 이름|E(ETF)"
    load: function (text) {
      if (rest.length || !text) return;
      text.trim().split("\n").forEach(function (l) {
        var p = l.split("|"); if (p.length < 3) return;
        if (by[p[0]]) { by[p[0]].e = p[1]; ready(by[p[0]]); return; }      // 한글 이름이 있는 종목은 영문 이름으로도 찾게 한다
        rest.push(full[p[0]] = ready({ t: p[0], n: p[1], k: p[2] === "E" ? "ETF" : "주식", q: "", full: true }));
      });
    },
    // 티커가 똑같은 것, 티커가 그 글자로 시작하는 것, 이름이 그 말로 시작하는 것, 이름 안에 들어 있는 것 순서
    // first: 먼저 보여 줄 종류(코인을 발표할 때는 "코인")
    find: function (text, max, first) {
      var s = String(text || "").trim().toLowerCase().replace(/\s+/g, " "), t = s.toUpperCase().replace(/\./g, "-"), z = squash(s), out = [];
      if (!s) return [];
      var score = function (x) {
        if (x.t === t) return 0;
        if (x.t.indexOf(t) === 0) return x.full ? 3 : 1;
        if ((" " + x.q + " ").indexOf(" " + s + " ") >= 0) return x.full ? 3.5 : 1.5;      // 낱말이 똑같은 것: "금"을 치면 금융보다 금이 먼저
        if (x.q.indexOf(s) === 0) return x.full ? 4 : 2;
        if ((" " + x.q).indexOf(" " + s) >= 0) return x.full ? 5 : 2;      // 한글 이름이 있는 것끼리는 목록에 적힌 순서대로
        if (z.length > 1 && (x.q.indexOf(s) >= 0 || x.z.indexOf(z) >= 0)) return x.full ? 7 : 6;
        return -1;
      };
      L.concat(rest).forEach(function (x, i) { var v = score(x); if (v >= 0) out.push([first && x.k === first ? v - 10 : v, x.full ? (x.k === "ETF" ? 1 : 0) : 0, x.full ? x.t.length : 0, i, x]); });
      out.sort(function (a, b) { return a[0] - b[0] || a[1] - b[1] || a[2] - b[2] || a[3] - b[3]; });
      return out.slice(0, max || 7).map(function (r) { return r[4]; });
    }
  };
})(typeof window !== "undefined" ? window : globalThis);
