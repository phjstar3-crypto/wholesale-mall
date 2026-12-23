// 운영 설정 — 이 파일만 고쳐도 화면 동작이 바뀝니다.
window.ORDER_CONFIG = {
  shopName: "삼묘상점",
  pageTitle: "도매몰",

  // 구글 Apps Script 웹 앱 주소 (…/exec). 가입 · 로그인 · 발주가 모두 여기로 가요.
  // 주소가 알려져도 괜찮아요: 승인된 거래처의 로그인이나 관리자 키 없이는 아무것도 볼 수 없어요.
  appsScriptUrl: "https://script.google.com/macros/s/AKfycbyIrD1c8ZT1rbuo498AZjda90QLjE1lhvTOysOnEo-LleohRRf2sr1gesOGemnoJMIKnQ/exec",

  // 사입가 = 판매가 × wholesaleRate (0.5 → 판매가의 50%)
  // 화면에는 판매가와 사입가가 함께 보이고, 주문 합계는 사입가로 계산합니다.
  wholesaleRate: 0.5,

  // 거래처가 메일로 문의할 주소 (모든 한국 제품 보기 · 채팅창에 보여요)
  contactEmail: "contact@sammyostore.com",

  // 최소 주문 금액 (0이면 제한 없음)
  minOrderAmount: 0,

  // 가입할 때 고를 수 있는 나라. 첫 번째가 국내(한국 사업자 양식)이고, 나머지는 해외 양식이에요.
  // name = 상품 시트 '글로벌 국가'에 쓰는 이름과 똑같이, label = 관리자 화면, signup = 해외 가입 화면,
  // lang = 가입 화면 언어 (zh-Hant 중국어 번체 · zh-Hans 중국어 간체 · ja 일본어, 없으면 영어)
  // 나라를 새로 넣을 때는 apps-script/Code.gs 의 COUNTRIES 에도 넣어야 해요.
  countries: [
    { name: "대한민국", label: "대한민국 (Korea)" },
    { name: "대만", label: "대만 (Taiwan)", signup: "Taiwan · 台灣", lang: "zh-Hant" },
    { name: "중국", label: "중국 (China)", signup: "China · 中国", lang: "zh-Hans" },
    { name: "홍콩", label: "홍콩 (Hong Kong)", signup: "Hong Kong · 香港", lang: "zh-Hant" },
    { name: "일본", label: "일본 (Japan)", signup: "Japan · 日本", lang: "ja" },
    { name: "미국", label: "미국 (United States)", signup: "United States" },
    { name: "캐나다", label: "캐나다 (Canada)", signup: "Canada" },
    { name: "영국", label: "영국 (United Kingdom)", signup: "United Kingdom" },
    { name: "프랑스", label: "프랑스 (France)", signup: "France" },
    { name: "독일", label: "독일 (Germany)", signup: "Germany" },
    { name: "호주", label: "호주 (Australia)", signup: "Australia" },
    { name: "싱가포르", label: "싱가포르 (Singapore)", signup: "Singapore" },
    { name: "말레이시아", label: "말레이시아 (Malaysia)", signup: "Malaysia" },
    { name: "인도네시아", label: "인도네시아 (Indonesia)", signup: "Indonesia" },
    { name: "태국", label: "태국 (Thailand)", signup: "Thailand" },
    { name: "베트남", label: "베트남 (Vietnam)", signup: "Vietnam" },
    { name: "필리핀", label: "필리핀 (Philippines)", signup: "Philippines" },
  ],

  // 화면에서 숨길 카테고리
  hiddenCategories: [],

  // 신상품(data/new.js)에 NEW 표시를 붙이는 기간 (일)
  newDays: 30,

  // 발주 내역의 '발송 완료 · 출고 반영하기'가 여는 삼묘오피스 주소 (삼묘상점 팀만 열 수 있어요)
  officeUrl: "https://claude.ai/artifact/BRDdxb49QaUnXH9mtDTTqp",
};
