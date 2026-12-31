/**
 * 삼묘상점 거래처 주문 — Google Apps Script 백엔드
 *
 * 거래처
 *  - signup   : 가입 신청 ('거래처' 시트에 '승인 대기'로 추가)
 *  - login    : 승인된 거래처만 로그인 → 로그인 토큰 + 상품 데이터 열쇠
 *  - me       : 로그인 유지 확인
 *  - logout   : 로그아웃
 *  - order    : 발주하기 ('발주 기록' 시트에 한 줄, 발주번호 발급)
 *  - myOrders : 내 발주만 조회
 *  - editOrder: 확인 전이면 바로 수정, 확인 완료면 '수정 요청'으로 저장 (발송 완료는 불가)
 *  - saveDraft / getDraft : 고르던 상품 임시 저장 · 불러오기 (발주하면 지워져요)
 *  - koreaList : 모든 한국 제품 보기 (가격 없이 정보만)
 *  - chat / chatSend / chatImage : 채팅 문의 (자기 방만). 관리자 쪽은 chatRooms / chatOpen / chatReply / chatPhoto
 *  - updateProfile / changePassword : 내 정보(사업자 정보 · 세금계산서 메일 · 사업자등록증) 고치기 / 비밀번호 바꾸기
 * 관리자 (ADMIN_KEY 필요)
 *  - createAccount / updateAccount : 거래처 미리 등록(임시 비밀번호) / 정보 고치기
 *  - auth, adminOrders, adminData(주문 화면 미리보기), status(확인 전/확인 완료/발송 완료), accounts, setAccount(승인/정지), resetPassword
 *  - saveShip / removeShip : 나눠서 출고 등록 · 수정 / 출고 취소(기록까지 지우기) ('출고 기록' 탭, 직원도 가능)
 *  - resolveRequest : 거래처의 수정 요청 반영 / 거절
 *  - deleteOrder    : 발주 삭제 (숨긴 '삭제된 발주' 시트로 옮겨 둬요. 발주번호는 다시 쓰지 않아요)
 *  - setRate        : 등급별 제품 사입가 비율
 *  - setBest        : 상품 BEST 표시 켜기 / 끄기 (사장님 + 'BEST 선택'을 허용한 직원)
 *  - staffPerm      : 직원마다 'BEST 선택' · '최소 수량 변경' 허용 켜기 / 끄기 (사장님만)
 *  - setMoq         : 상품별 최소 주문 수량('최소 수량' 탭) 바꾸기 (사장님 + '최소 수량 변경'을 허용한 직원). 발주 · 수정 때 서버에서도 확인해요
 *  - setLink        : 상품 자세히 보기 링크(스마트스토어) 넣기 / 고치기 / 지우기
 *  - setGrade / saveGrades : 거래처 등급 바꾸기 / 등급 목록('사입가 등급' 탭) 저장
 *  - sendStatement  : 거래명세서 발행 — PDF를 첨부해 메일 보내기 ('명세서 발송' 탭에 기록)
 *  - setIssued        : 발주마다 거래명세서 · 세금계산서 (해외: 인보이스 · 입금 확인) 체크 ('발행 체크' 탭, 직원도 가능)
 *  - sendInvoice    : 해외 인보이스 발행 ('인보이스 발송' 탭에 기록). invoiceInfo / saveInvoiceInfo : 우리 주소 · 입금 계좌 · 서명 (숨긴 '인보이스 설정' 탭)
 * 사입가는 거래처 등급의 비율(예: VIP 50%, 일반 60%)로 정해지고, 발주를 받을 때 서버에서 다시 계산해요.
 *
 * 스크립트 속성(프로젝트 설정 → 스크립트 속성)
 *  - ADMIN_KEY : 관리자 화면 비밀번호
 *  - DATA_KEY  : tools/lock.ps1 이 알려 주는 상품 데이터 열쇠
 * 설치 방법은 README.md 의 "구글 시트 연결" 을 참고하세요.
 */

const ORDER_SHEET = '발주 기록';
const ACC_SHEET = '거래처';
const HEADERS = ['발주번호', '발주일시', '상태', '업체명', '담당자', '연락처', '품목 수', '총 수량', '사입가 합계', '처리일시', '주문 데이터 (수정하지 마세요)', '거래처 아이디', '수정'];
const COL = { id: 1, at: 2, status: 3, company: 4, person: 5, phone: 6, kinds: 7, qty: 8, amount: 9, confirmedAt: 10, json: 11, account: 12, edit: 13 };
const STATUS_LABEL = { new: '확인 전', confirmed: '확인 완료', shipped: '발송 완료' };
const ACC_HEADERS = ['아이디 (메일)', '상호', '담당자', '연락처', '상태', '가입일시', '승인일시', '메모', '(비밀번호 확인용 1)', '(비밀번호 확인용 2)', '등급',
  '사업자번호', '대표자명', '업태', '종목', '주소', '상세 주소', '세금계산서 메일', '사업자등록증', '비밀번호 변경 필요', '개인정보 동의', '사입가 숨김', '국가', '최근 접속', '정산 담당자 (비어 있으면 담당자와 같음)', '정산 담당자 연락처',
  '명세서용 본사 상호', '명세서용 본사 사업자번호', '명세서용 본사 대표', '명세서용 본사 주소'];
const AC = { id: 1, company: 2, person: 3, phone: 4, status: 5, at: 6, approvedAt: 7, memo: 8, salt: 9, hash: 10, grade: 11,
  bizNo: 12, ceo: 13, bizType: 14, bizItem: 15, addr: 16, addr2: 17, taxEmail: 18, cert: 19, mustChange: 20, agreed: 21, hidePrice: 22, country: 23, lastAt: 24, taxPerson: 25, taxPhone: 26, bill: 27 };
// 거래명세서를 본사 이름으로 발행하는 거래처(지점)의 본사 정보. 관리자만 고치고, 상호가 비어 있으면 거래처 정보 그대로 발행해요
const BILL = [['name', 60], ['biz', 20], ['ceo', 30], ['addr', 200]];
const SEEN_GAP = 5 * 60000;   // 최근 접속은 5분에 한 번만 적어요
// 가입할 수 있는 나라 (상품 시트 '글로벌 국가' 목록과 같은 이름). 비어 있으면 대한민국이에요.
// 가입 화면에 보이는 나라는 config.js 의 countries 에서 정해요
const HOME = '대한민국';
const COUNTRIES = [HOME, '대만', '일본', '중국', '홍콩', '태국', '베트남', '싱가포르', '말레이시아', '인도네시아', '필리핀', '미국', '캐나다', '영국', '프랑스', '독일', '호주'];
const ACC_LABEL = { pending: '승인 대기', approved: '승인', stopped: '정지' };
const DRAFT_SHEET = '임시 저장';
const TRASH_SHEET = '삭제된 발주';
const TOKEN_DAYS = 30;   // 로그인 유지 기간 (보안: 180일 → 30일)
const TZ = 'Asia/Seoul';

// ---------- 입구 ----------
function doPost(e) {
  GRADES_ = null; NAMES_ = null; MOQ_ = null; SHIPS_ = null;
  let req;
  try { req = JSON.parse(e.postData.contents); } catch (err) { return json_({ ok: false, error: '잘못된 요청이에요' }); }
  ACTION_ = String((req && req.action) || ''); STAFF_ = null;
  try {
    switch (req.action) {
      case 'signup':   return json_({ ok: true, account: signup_(req) });
      case 'login':    return json_(Object.assign({ ok: true }, login_(req.loginId, req.password)));
      case 'me':       { const a = seen_(session_(req.token)); return json_(Object.assign({ ok: true, account: pub_(a) }, shop_(a))); }
      case 'logout':   PropertiesService.getScriptProperties().deleteProperty('tok:' + String(req.token || '')); return json_({ ok: true });
      case 'order':    { const a = seen_(session_(req.token)); return json_({ ok: true, order: maskOrder_(a, saveOrder_(a, req.order)) }); }
      case 'myOrders': { const a = session_(req.token); return json_({ ok: true, orders: listOrders_().filter(function (o) { return o.accountId === a.id; }).map(function (o) { return maskOrder_(a, withShips_(o, false)); }) }); }
      case 'editOrder': { const a = session_(req.token), r = editOrder_(a, req.id, req.order); if (r && r.order) r.order = maskOrder_(a, r.order); return json_(Object.assign({ ok: true }, r)); }
      case 'saveDraft': return json_({ ok: true, savedAt: saveDraft_(session_(req.token), req.draft) });
      case 'getDraft':  return json_({ ok: true, draft: getDraft_(session_(req.token)) });
      case 'updateProfile':  return json_({ ok: true, account: updateProfile_(session_(req.token), req.profile, req.cert) });
      case 'changePassword': return json_({ ok: true, account: changePassword_(session_(req.token), req.current, req.password, req.token) });
      case 'agree':          return json_({ ok: true, account: agree_(session_(req.token)) });
      case 'koreaList': { if (req.key) { auth_(req.key); return json_({ ok: true, korea: korea_(req.country) }); } const a = session_(req.token); return json_({ ok: true, korea: korea_(a.country) }); }
      case 'chat':      { const a = session_(req.token); return json_(Object.assign({ ok: true }, chatRoom_(a.id, req, false))); }
      case 'chatSend':  { const a = session_(req.token); chatAdd_(a, false, req); return json_(Object.assign({ ok: true }, chatRoom_(a.id, {}, false))); }
      case 'chatImage': { const a = session_(req.token); return json_({ ok: true, data: chatImage_(req.id, a.id) }); }
      case 'chatRooms': auth_(req.key); return json_(Object.assign({ ok: true }, chatRooms_(req.v)));
      case 'chatOpen':  auth_(req.key); return json_(Object.assign({ ok: true }, chatRoom_(String(req.id || ''), req, true)));
      case 'chatReply': { auth_(req.key); const a = chatAcc_(req.id); chatAdd_(a, true, req); return json_(Object.assign({ ok: true }, chatRoom_(a.id, {}, true))); }
      case 'chatPhoto': auth_(req.key); return json_({ ok: true, data: chatImage_(req.id, '') });

      case 'auth':          auth_(req.key); return json_({ ok: true, staff: STAFF_ ? staffPub_(STAFF_) : null, weak: !STAFF_ && String(prop_('ADMIN_KEY') || '').length < 12 });
      case 'staffLogin':    return json_(Object.assign({ ok: true }, staffLogin_(req.loginId, req.password)));
      case 'staffLogout':   if (String(req.key || '').indexOf('staff:') === 0) PropertiesService.getScriptProperties().deleteProperty('stok:' + String(req.key).slice(6)); return json_({ ok: true });
      case 'staffPassword': auth_(req.key); return json_({ ok: true, staff: staffPassword_(req.current, req.password) });
      case 'staffList':     auth_(req.key); return json_({ ok: true, staff: staffList_().map(staffPub_) });
      case 'staffAdd':      auth_(req.key); return json_(Object.assign({ ok: true }, staffAdd_(req.id, req.name)));
      case 'staffReset':    auth_(req.key); return json_({ ok: true, password: staffReset_(req.id) });
      case 'staffRemove':   auth_(req.key); staffRemove_(req.id); return json_({ ok: true, staff: staffList_().map(staffPub_) });
      case 'staffPerm':     auth_(req.key); return json_({ ok: true, staff: staffPerm_(req.id, req.perm, req.on === true) });
      case 'adminOrders':   auth_(req.key); return json_({ ok: true, orders: listOrders_().map(function (o) { return withShips_(o, true); }) });
      case 'adminData':     auth_(req.key); return json_({ ok: true, dataKey: dataKey_(), catalog: catalog_('', true), pricing: adminPricing_(), staff: STAFF_ ? staffPub_(STAFF_) : null });   // 관리자 미리보기용 상품 열쇠
      case 'status':        auth_(req.key); return json_({ ok: true, order: withShips_(setStatus_(req.id, req.status, req.close === true), true) });
      case 'saveShip':      auth_(req.key); return json_({ ok: true, order: withShips_(saveShip_(req), true) });
      case 'removeShip':    auth_(req.key); return json_({ ok: true, order: withShips_(removeShip_(req.id, req.n, req.rev), true) });
      case 'resolveRequest': auth_(req.key); return json_({ ok: true, order: withShips_(resolveRequest_(req.id, !!req.accept), true) });
      case 'deleteOrder':   auth_(req.key); deleteOrder_(req.id); return json_({ ok: true });
      case 'setRate':       auth_(req.key); return json_({ ok: true, rates: setRate_(req.sku, req.rate, req.grade) });
      case 'setBest':       auth_(req.key); return json_({ ok: true, best: setBest_(req.sku, req.on) });
      case 'setMoq':        auth_(req.key); return json_({ ok: true, moq: setMoq_(req.skus, req.moq) });
      case 'setLink':       auth_(req.key); return json_({ ok: true, links: setLink_(req.sku, req.url, req.name) });
      case 'accounts':      auth_(req.key); return json_({ ok: true, accounts: accRows_().map(function (r) { return pub_(acc_(r), !STAFF_); }), grades: STAFF_ ? [] : grades_() });   // 직원: 사업자등록증·메모는 빼고
      case 'createAccount': auth_(req.key); return json_(Object.assign({ ok: true }, createAccount_(req.profile, req.grade, req.cert, req.password)));
      case 'updateAccount': auth_(req.key); return json_({ ok: true, account: adminUpdate_(req.id, req.profile, req.cert) });
      case 'setGrade':      auth_(req.key); return json_({ ok: true, account: setGrade_(req.id, req.grade) });
      case 'setHidePrice': auth_(req.key); if (STAFF_) throw new Error('사장님만 바꿀 수 있어요'); return json_({ ok: true, account: setHidePrice_(req.id, !!req.on) });
      case 'saveGrades':    auth_(req.key); return json_({ ok: true, grades: saveGrades_(req.grades) });
      case 'setAccount':    auth_(req.key); return json_({ ok: true, account: setAccount_(req.id, req.status) });
      case 'resetPassword': auth_(req.key); return json_({ ok: true, password: resetPassword_(req.id) });
      case 'sendStatement': auth_(req.key); return json_(Object.assign({ ok: true }, sendStatement_(req.mail)));
      case 'setIssued':     auth_(req.key); return json_({ ok: true, issued: setIssued_([req.id], req.kind, req.on === true)[String(req.id)] });
      case 'invoiceInfo':   auth_(req.key); return json_({ ok: true, info: invoiceInfo_(), used: invoiceUsed_() });
      case 'saveInvoiceInfo': auth_(req.key); return json_({ ok: true, info: saveInvoiceInfo_(req.info) });
      case 'sendInvoice':   auth_(req.key); return json_(Object.assign({ ok: true }, sendInvoice_(req.mail)));
      default:             return json_({ ok: false, error: '알 수 없는 요청이에요' });
    }
  } catch (err) {
    return json_({ ok: false, error: String((err && err.message) || err) });
  }
}

function doGet() {
  return json_({ ok: true, service: '삼묘상점 거래처 주문' });
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

function prop_(k) { return PropertiesService.getScriptProperties().getProperty(k); }

// ---------- 직원 계정 (발주 처리만) ----------
// 사장님은 관리자 키, 직원은 메일 + 비밀번호로 로그인해요. 직원이 로그인하면 'staff:토큰'을 관리자 키 자리에 써요.
// 직원이 할 수 있는 일: 발주 보기 · 확인/발송 처리 · 수정 요청 처리 · 거래명세서 보내기 · 채팅 답장 (거래처 관리 · 등급 · 삭제는 사장님만)
const STAFF_OK = ['auth', 'adminOrders', 'adminData', 'status', 'saveShip', 'removeShip', 'resolveRequest', 'sendStatement', 'setIssued', 'invoiceInfo', 'sendInvoice', 'accounts', 'staffPassword', 'koreaList', 'chatRooms', 'chatOpen', 'chatReply', 'chatPhoto'];
// 사장님이 직원마다 켜 줄 수 있는 일 (action → 직원 정보의 허용 칸). 켜 주지 않으면 못 써요
const STAFF_PERMS = { setBest: 'best', setMoq: 'moq' };
const STAFF_HOURS = 12;   // 직원 로그인 유지 시간
const STAFF_MAX = 5;
let ACTION_ = '';         // 지금 요청의 action
let STAFF_ = null;        // 지금 요청한 직원 (사장님이면 null)

function staffList_() { try { return JSON.parse(prop_('STAFF') || '[]'); } catch (e) { return []; } }
function staffSave_(list) { PropertiesService.getScriptProperties().setProperty('STAFF', JSON.stringify(list)); }
function staffPub_(s) { return { id: s.id, name: s.name || '', at: s.at || '', lastLogin: s.lastLogin || '', mustChange: !!s.mustChange, best: s.best === true, moq: s.moq === true }; }
function staffFind_(id) { id = String(id || '').toLowerCase(); return staffList_().filter(function (s) { return s.id === id; })[0] || null; }
function staffSession_(token) {
  const raw = token ? prop_('stok:' + token) : null;
  let t = null;
  try { t = raw && JSON.parse(raw); } catch (e) {}
  const s = t && t.exp > Date.now() ? staffFind_(t.id) : null;
  if (!s) throw new Error('직원 로그인이 끝났어요. 관리자 키 또는 직원 계정으로 다시 로그인해 주세요');
  return s;
}
function staffRevoke_(id) {
  const props = PropertiesService.getScriptProperties(), all = props.getProperties();
  Object.keys(all).forEach(function (k) {
    if (k.indexOf('stok:') !== 0) return;
    try { if (JSON.parse(all[k]).id === id) props.deleteProperty(k); } catch (e) { props.deleteProperty(k); }
  });
}
function staffLogin_(loginId, pw) {
  const id = clean_(loginId, 100).toLowerCase();
  const cache = CacheService.getScriptCache(), fk = 'sfail:' + id;
  const fails = Number(cache.get(fk) || 0);
  if (fails >= 5) throw new Error('비밀번호를 여러 번 틀렸어요. 10분 뒤에 다시 시도해 주세요');
  const s = staffFind_(id);
  if (!s || hash_(s.salt, String(pw || '')) !== s.hash) {
    cache.put(fk, String(fails + 1), 600);
    throw new Error('메일 주소나 비밀번호가 맞지 않아요');
  }
  cache.remove(fk);
  const props = PropertiesService.getScriptProperties();
  cleanTokens_(props);
  const token = Utilities.getUuid() + Utilities.getUuid().replace(/-/g, '');
  props.setProperty('stok:' + token, JSON.stringify({ id: s.id, exp: Date.now() + STAFF_HOURS * 3600000 }));
  const list = staffList_();
  list.forEach(function (x) { if (x.id === s.id) x.lastLogin = new Date().toISOString(); });
  staffSave_(list);
  return { key: 'staff:' + token, staff: staffPub_(s) };
}
/** 사장님: 직원 추가 → 임시 비밀번호 */
function staffAdd_(id, name) {
  id = email_(id, '직원 메일 주소');
  name = clean_(name, 30);
  if (!name) throw new Error('직원 이름을 넣어 주세요');
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const list = staffList_();
    if (list.some(function (s) { return s.id === id; })) throw new Error('이미 등록된 직원 메일이에요');
    if (list.length >= STAFF_MAX) throw new Error('직원 계정은 ' + STAFF_MAX + '개까지 만들 수 있어요');
    const pw = tempPw_(), salt = salt_();
    list.push({ id: id, name: name, salt: salt, hash: hash_(salt, pw), mustChange: true, at: new Date().toISOString() });
    staffSave_(list);
    return { staff: list.map(staffPub_), password: pw };
  } finally { lock.releaseLock(); }
}
/** 사장님: 직원에게 'BEST 선택' · '최소 수량 변경' 같은 일을 허용하거나 막기 (로그인해 있는 직원에게도 바로 적용돼요) */
function staffPerm_(id, perm, on) {
  if (perm !== 'best' && perm !== 'moq') throw new Error('알 수 없는 권한이에요');
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const list = staffList_(), s = list.filter(function (x) { return x.id === String(id || '').toLowerCase(); })[0];
    if (!s) throw new Error('직원을 찾지 못했어요');
    if (on) s[perm] = true; else delete s[perm];
    staffSave_(list);
    return list.map(staffPub_);
  } finally { lock.releaseLock(); }
}
/** 사장님: 직원 비밀번호 초기화 → 임시 비밀번호 (로그인해 있던 기기는 로그아웃) */
function staffReset_(id) {
  const list = staffList_(), s = list.filter(function (x) { return x.id === String(id || '').toLowerCase(); })[0];
  if (!s) throw new Error('직원을 찾지 못했어요');
  const pw = tempPw_();
  s.salt = salt_(); s.hash = hash_(s.salt, pw); s.mustChange = true;
  staffSave_(list);
  staffRevoke_(s.id);
  return pw;
}
/** 사장님: 직원 삭제 (바로 로그아웃) */
function staffRemove_(id) {
  id = String(id || '').toLowerCase();
  staffSave_(staffList_().filter(function (s) { return s.id !== id; }));
  staffRevoke_(id);
}
/** 직원: 내 비밀번호 바꾸기 */
function staffPassword_(current, next) {
  if (!STAFF_) throw new Error('직원 계정으로 로그인했을 때만 바꿀 수 있어요');
  next = String(next || '');
  if (hash_(STAFF_.salt, String(current || '')) !== STAFF_.hash) throw new Error('지금 비밀번호가 맞지 않아요');
  if (next.length < 8 || next.length > 100) throw new Error('새 비밀번호는 8자 이상으로 정해 주세요');
  if (next === String(current)) throw new Error('지금과 다른 비밀번호로 정해 주세요');
  const list = staffList_(), s = list.filter(function (x) { return x.id === STAFF_.id; })[0];
  s.salt = salt_(); s.hash = hash_(s.salt, next); s.mustChange = false;
  staffSave_(list);
  return staffPub_(s);
}

function auth_(key) {
  key = String(key || '');
  STAFF_ = null;
  if (key.indexOf('staff:') === 0) {
    const s = staffSession_(key.slice(6));
    const perm = STAFF_PERMS.hasOwnProperty(ACTION_) ? STAFF_PERMS[ACTION_] : '';
    if (perm ? s[perm] !== true : STAFF_OK.indexOf(ACTION_) < 0) throw new Error(perm ? '사장님이 허용한 직원만 쓸 수 있어요' : '이 기능은 사장님만 쓸 수 있어요');
    // 임시 비밀번호로는 비밀번호 바꾸기만 할 수 있어요
    if (s.mustChange && ACTION_ !== 'auth' && ACTION_ !== 'staffPassword') throw new Error('먼저 새 비밀번호로 바꿔 주세요');
    STAFF_ = s;
    return;
  }
  const k = prop_('ADMIN_KEY');
  if (!k) throw new Error('ADMIN_KEY가 설정되지 않았어요 (Apps Script 스크립트 속성)');
  // 관리자 키를 계속 맞혀 보는 공격 막기: 30분 안에 10번 틀리면 30분 동안 잠가요 (마지막으로 틀린 때부터)
  const cache = CacheService.getScriptCache(), fk = 'adminfail';
  const fails = Number(cache.get(fk) || 0);
  if (fails >= 10) throw new Error('관리자 키를 여러 번 틀려서 30분 동안 잠가 두었어요. 잠시 뒤에 다시 시도해 주세요');
  if (String(key || '') !== k) {
    cache.put(fk, String(fails + 1), 1800);
    throw new Error('관리자 키가 맞지 않아요');
  }
}

// ---------- 상품 목록 (삼묘오피스 → '상품 데이터' 탭) ----------
// 1줄: 동기화 시각 | 값,  3줄: 머리글,  4줄부터: SKU | 상품명 | 카테고리 | 판매가 | 사진 파일 ID | 숨김 | 신상품 날짜 | 글로벌 | 글로벌 국가 | 판매가($)
// 탭이 없거나 비어 있으면 null → 주문 화면은 예전처럼 data/locked.js 를 써요.
const CATALOG_SHEET = '상품 데이터';
// 해외 회원(country 가 대한민국이 아님)에게는 '글로벌'이거나 그 나라가 적힌 상품만 줘요. 나머지는 아예 보내지 않아요.
// admin 이면 world = { SKU: [글로벌(1/0), "대만, 일본"] } 도 같이 줘요 (미리보기에서 나라별로 보기)
function foreign_(country) { return !!country && country !== HOME; }
function catalog_(country, admin) {
  const abroad = foreign_(country), none = abroad ? { updatedAt: '', products: [], images: {}, hide: [], newDates: {}, foreign: true } : null;
  const sh = SpreadsheetApp.getActive().getSheetByName(CATALOG_SHEET);
  if (!sh || sh.getLastRow() < 4) return none;
  const vals = sh.getRange(1, 1, sh.getLastRow(), 11).getValues();
  const hasEn = String(vals[2][10]).trim() === '상품명(영문)';
  const hasWorld = String(vals[2][7]).trim() === '글로벌' && String(vals[2][8]).trim() === '글로벌 국가';
  const day = function (v) { return v instanceof Date ? Utilities.formatDate(v, TZ, 'yyyy-MM-dd') : String(v || '').trim(); };
  const out = { updatedAt: day(vals[0][1]), products: [], images: {}, hide: [], newDates: {} };
  if (abroad) out.foreign = true;
  if (admin) { out.world = {}; out.en = {}; }   // en: 영문 상품명 (관리자가 나라를 골라 미리 볼 때 써요)
  for (let i = 3; i < vals.length; i++) {
    const r = vals[i], sku = String(r[0] || '').trim();
    if (!sku) continue;
    const glob = hasWorld && String(r[7] || '').trim() === 'Y';
    const nat = hasWorld ? String(r[8] || '').split(',').map(function (t) { return t.trim(); }).filter(Boolean) : [];
    if (abroad && !glob && nat.indexOf(country) < 0) continue;
    if (!abroad && !admin && !glob && nat.length && nat.indexOf(HOME) < 0) continue;   // 국가만 고른 상품은 그 나라 전용이라 국내에는 안 보여요
    if (admin && (glob || nat.length)) out.world[sku] = [glob ? 1 : 0, nat.join(', ')];
    const en = hasEn ? String(r[10] || '').trim() : '';
    if (admin && en) out.en[sku] = en;
    out.products.push([abroad && en ? en : String(r[1] || ''), sku, String(r[2] || ''), Number(r[3]) || 0]);   // 해외 회원은 영문 상품명 (비어 있으면 원래 이름)
    if (String(r[4] || '').trim()) out.images[sku] = String(r[4]).trim();
    if (String(r[5] || '').trim()) out.hide.push(sku);
    const d = day(r[6]); if (d) out.newDates[sku] = d;
  }
  return out.products.length ? out : none;
}
// 해외 회원은 달러로 보여요: 사입가(원) ÷ USD_RATE, 소수점 1자리 반올림 (계산은 order-doc.js 의 view). 시트에는 원화 그대로 저장해요
const USD_RATE = 1380;
/** 거래처 화면에 주는 상품 · 가격. 해외 회원에게는 예전 상품 데이터 열쇠(모든 상품이 들어 있어요)와 소비자가 · 비율을 주지 않아요 */
function shop_(a) {
  if (!foreign_(a.country)) return { dataKey: dataKey_(), catalog: catalog_(), pricing: pricing_(a) };
  const pr = realPricing_(a), cat = catalog_(a.country), ok = {};
  cat.products.forEach(function (p) { ok[p[1]] = 1; p[3] = Math.round(p[3] * (pr.rates[p[1]] || pr.rate)); });   // 소비자가 자리에 사입가만
  pr.grade = ''; pr.rate = 1; pr.rates = {}; pr.fx = USD_RATE;
  const only = function (m) { const o = {}; Object.keys(m || {}).forEach(function (k) { if (ok[k]) o[k] = m[k]; }); return o; };
  pr.best = (pr.best || []).filter(function (s) { return ok[s]; });
  pr.links = only(pr.links);
  pr.moq = only(pr.moq);
  return { dataKey: '', catalog: cat, pricing: pr };
}
/** SKU → [원래 상품명, 영문 상품명]. 발주는 늘 원래 이름으로 저장하고, 해외 회원에게 돌려줄 때만 영문으로 바꿔요 */
let NAMES_ = null;
function names_() {
  if (NAMES_) return NAMES_;
  const out = {}, sh = SpreadsheetApp.getActive().getSheetByName(CATALOG_SHEET);
  if (sh && sh.getLastRow() >= 4) {
    const vals = sh.getRange(3, 1, sh.getLastRow() - 2, 11).getValues();
    const hasEn = String(vals[0][10]).trim() === '상품명(영문)';
    vals.slice(1).forEach(function (r) {
      const sku = String(r[0] || '').trim(); if (sku) out[sku] = [String(r[1] || ''), hasEn ? String(r[10] || '').trim() : ''];
    });
  }
  return (NAMES_ = out);
}
/** 해외 회원: 그 나라에 보이는 상품만 발주할 수 있어요 */
function checkVisible_(acc, order) {
  if (!foreign_(acc.country)) return;
  const cat = catalog_(acc.country), ok = {};
  cat.products.forEach(function (p) { ok[p[1]] = 1; });
  cat.hide.forEach(function (s) { delete ok[s]; });
  order.groups.forEach(function (g) { ((g && g.lines) || []).forEach(function (l) {
    if (!l || !Object.prototype.hasOwnProperty.call(ok, String(l.sku))) throw new Error('주문할 수 없는 상품이 있어요. 새로고침한 뒤 다시 골라 주세요 · 部分商品無法訂購，請重新整理頁面');
  }); });
}

// ---------- 모든 한국 제품 보기 (정보만) ----------
/** 국내에 파는 모든 상품: [상품명, SKU, 카테고리, 이 나라에서 주문할 수 있으면 1]. 가격은 보내지 않아요 */
function korea_(country) {
  const home = catalog_() || { products: [], images: {}, hide: [], newDates: {}, updatedAt: '' }, abroad = foreign_(country), can = {}, hide = {}, names = names_();
  home.hide.forEach(function (s) { hide[s] = 1; });
  if (abroad) catalog_(country).products.forEach(function (p) { can[p[1]] = 1; });
  const out = { updatedAt: home.updatedAt, products: [], images: {}, newDates: {} };
  home.products.forEach(function (p) {
    const sku = p[1];
    if (hide[sku]) return;
    out.products.push([(abroad && names[sku] && names[sku][1]) || p[0], sku, p[2], !abroad || can[sku] ? 1 : 0]);
    if (home.images[sku]) out.images[sku] = home.images[sku];
    if (home.newDates[sku]) out.newDates[sku] = home.newDates[sku];
  });
  return out;
}

// ---------- 채팅 문의 (거래처 ↔ 삼묘상점) ----------
// 거래처마다 따로인 1:1 방이에요. 다른 거래처의 대화는 볼 수 없어요. 숨긴 '채팅' 탭에 한 줄씩 쌓여요.
// 사진은 드라이브 '거래처 채팅 사진' 폴더에 비공개로 두고, 그 방에서만 chatImage 로 읽어요.
// 스크립트 속성: CHAT_V(전체 바뀐 표시) · cv:<아이디>(그 방 바뀐 표시) · crm:/crs:<아이디>(거래처 · 상점이 읽은 곳)
const CHAT_SHEET = '채팅';
const CHAT_HEAD = ['보낸 시각', '거래처 아이디', '상호', '보낸 쪽', '보낸 사람', '내용', '사진 파일 ID', '번호', '시각 숫자 (수정하지 마세요)'];
const CHAT_ROOM_MAX = 300;    // 한 방에서 보여 주는 최근 메시지 수
const CHAT_IMG_MAX = 4 * 1024 * 1024;
function chatSheet_() {
  const ss = book_();
  let sh = ss.getSheetByName(CHAT_SHEET);
  if (!sh) {
    sh = ss.insertSheet(CHAT_SHEET);
    sh.getRange(1, 1, 1, CHAT_HEAD.length).setValues([CHAT_HEAD]).setFontWeight('bold').setBackground('#1E4D76').setFontColor('#FFFFFF');
    sh.setFrozenRows(1);
    sh.setColumnWidth(6, 420);
    sh.getRange('A:A').setNumberFormat('yyyy-mm-dd hh:mm');
    sh.hideSheet();
  }
  return sh;
}
function chatRows_() {
  const sh = book_().getSheetByName(CHAT_SHEET);
  if (!sh || sh.getLastRow() < 2) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, CHAT_HEAD.length).getValues().map(function (r) {
    return { room: String(r[1]), company: String(r[2]), shop: String(r[3]) === '삼묘상점', by: String(r[4] || ''), text: String(r[5] == null ? '' : r[5]), file: String(r[6] || ''), id: String(r[7]), ts: Number(r[8]) || 0 };
  }).filter(function (m) { return m.room && m.id && m.ts; });
}
/** 화면에 주는 메시지. 거래처에게는 답한 직원 이름을 보내지 않아요 */
function chatPub_(m, admin) {
  const o = { id: m.id, ts: m.ts, shop: m.shop, text: m.text, img: !!m.file };
  if (admin && m.shop) o.by = m.by;
  return o;
}
function chatRead_(kind, id) { return Number(prop_(kind + id) || 0); }
function chatBump_(id) {
  const v = Date.now() + '-' + Utilities.getUuid().slice(0, 6);
  PropertiesService.getScriptProperties().setProperty('cv:' + id, v);
  PropertiesService.getScriptProperties().setProperty('CHAT_V', v);
}
function chatMark_(kind, id, ts) {
  ts = Math.min(Number(ts) || 0, Date.now() + 60000);
  if (!(ts > chatRead_(kind, id))) return;
  PropertiesService.getScriptProperties().setProperty(kind + id, String(ts));
  chatBump_(id);
}
/** 한 방의 대화. v 가 그대로면 시트를 읽지 않고 { same: true } */
function chatRoom_(id, req, admin) {
  if (req.read) chatMark_(admin ? 'crs:' : 'crm:', id, req.read);
  const v = prop_('cv:' + id) || '0';
  if (req.v && req.v === v) return { v: v, same: true };
  const msgs = chatRows_().filter(function (m) { return m.room === id; }).slice(-CHAT_ROOM_MAX).map(function (m) { return chatPub_(m, admin); });
  return { v: v, msgs: msgs, mine: chatRead_(admin ? 'crs:' : 'crm:', id), other: chatRead_(admin ? 'crm:' : 'crs:', id) };
}
function chatAdd_(acc, shop, req) {
  const text = clean_(req.text, 1000), img = req.img && req.img.data ? req.img : null;
  if (!text && !img) throw new Error('보낼 내용을 써 주세요');
  if (!shop) {   // 거래처: 1분에 40개까지
    const cache = CacheService.getScriptCache(), k = 'chn:' + acc.id, n = Number(cache.get(k) || 0);
    if (n >= 40) throw new Error('메시지를 너무 많이 보냈어요. 잠시 뒤에 다시 보내 주세요');
    cache.put(k, String(n + 1), 60);
  }
  const file = img ? chatSaveImg_(acc, img) : '';
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = chatSheet_(), last = sh.getLastRow();
    const prev = last > 1 ? Number(sh.getRange(last, 9).getValue()) || 0 : 0;
    const ts = Math.max(Date.now(), prev + 1), id = Utilities.getUuid().slice(0, 13);
    sh.appendRow([new Date(ts), text_(acc.id), text_(acc.company), shop ? '삼묘상점' : '거래처', text_(shop ? (STAFF_ ? STAFF_.name : '사장님') : acc.person), text_(text), text_(file), text_(id), ts]);
    PropertiesService.getScriptProperties().setProperty((shop ? 'crs:' : 'crm:') + acc.id, String(ts));   // 답했으면 앞의 말도 읽은 거예요
    chatBump_(acc.id);
  } finally { lock.releaseLock(); }
}
function chatSaveImg_(acc, img) {
  if (String(img.type) !== 'image/jpeg') throw new Error('사진만 보낼 수 있어요');
  const bytes = Utilities.base64Decode(String(img.data));
  if (bytes.length > CHAT_IMG_MAX) throw new Error('사진이 너무 커요');
  const props = PropertiesService.getScriptProperties(), fid = props.getProperty('CHAT_FOLDER');
  let folder = null;
  if (fid) try { folder = DriveApp.getFolderById(fid); } catch (e) { folder = null; }
  if (!folder) { folder = DriveApp.createFolder('거래처 채팅 사진'); props.setProperty('CHAT_FOLDER', folder.getId()); }
  const name = (clean_(acc.company, 40) || '거래처') + '_' + Utilities.formatDate(new Date(), TZ, 'yyMMdd_HHmm') + '.jpg';
  return folder.createFile(Utilities.newBlob(bytes, 'image/jpeg', name)).getId();
}
/** 채팅 사진 읽기: room 을 주면 그 방의 사진만 (거래처는 자기 방만) */
function chatImage_(mid, room) {
  const m = chatRows_().filter(function (x) { return x.id === String(mid || '') && x.file && (!room || x.room === room); })[0];
  if (!m) throw new Error('사진을 찾지 못했어요');
  return Utilities.base64Encode(DriveApp.getFileById(m.file).getBlob().getBytes());
}
/** 관리자: 방 목록 (대화가 있는 방 + 승인된 거래처) */
function chatRooms_(v0) {
  const v = prop_('CHAT_V') || '0';
  if (v0 && v0 === v) return { v: v, same: true };
  const by = {}, out = [];
  chatRows_().forEach(function (m) { const b = by[m.room] || (by[m.room] = { list: [], company: '' }); b.list.push(m); b.company = m.company || b.company; });
  const seen = {};
  accRows_().map(acc_).forEach(function (a) {
    if (!by[a.id] && a.status !== 'approved') return;
    seen[a.id] = 1;
    out.push({ id: a.id, company: a.company, person: a.person, country: a.country, status: a.status });
  });
  Object.keys(by).forEach(function (id) { if (!seen[id]) out.push({ id: id, company: by[id].company, person: '', country: '', status: 'gone' }); });
  out.forEach(function (r) {
    const b = by[r.id], read = chatRead_('crs:', r.id);
    if (!b) return;
    const m = b.list[b.list.length - 1];
    r.last = { ts: m.ts, shop: m.shop, text: m.text.slice(0, 80), img: !!m.file };
    r.unread = b.list.filter(function (x) { return !x.shop && x.ts > read; }).length;
  });
  return { v: v, rooms: out };
}
function chatAcc_(id) {
  const a = findAcc_(id);
  if (!a) throw new Error('거래처를 찾지 못했어요');
  return a;
}

// ---------- 제품별 사입가 비율 (숨긴 '사입가 비율' 탭: SKU | 비율 | 바꾼 시각 | 등급) ----------
// 삼묘오피스 동기화가 '상품 데이터' 탭을 덮어써도 지워지지 않도록 따로 둬요. 등급마다 따로 정하고,
// 정하지 않은 SKU는 그 등급의 비율('사입가 등급' 탭)을 써요. 등급 칸이 비어 있으면 첫 번째 등급 것이에요.
const RATE_SHEET = '사입가 비율';
function rateSheet_() {
  const ss = SpreadsheetApp.getActive();
  let sh = ss.getSheetByName(RATE_SHEET);
  if (!sh) {
    sh = ss.insertSheet(RATE_SHEET);
    sh.setFrozenRows(1);
    sh.hideSheet();
  }
  if (sh.getRange(1, 4).getValue() !== '등급') sh.getRange(1, 1, 1, 4).setValues([['SKU', '비율 (소비자가 대비)', '바꾼 시각', '등급']]);
  return sh;
}
/** [{ row, sku, rate, grade }] */
function rateRows_() {
  const sh = SpreadsheetApp.getActive().getSheetByName(RATE_SHEET);
  if (!sh || sh.getLastRow() < 2) return [];
  const first = grades_()[0].name;
  return sh.getRange(2, 1, sh.getLastRow() - 1, 4).getValues().map(function (r, i) {
    return { row: i + 2, sku: String(r[0] || '').trim(), rate: Number(r[1]), grade: String(r[3] || '').trim() || first };
  }).filter(function (x) { return x.sku && x.rate > 0 && x.rate <= 1; });
}
/** 그 등급의 제품별 비율 { SKU: 비율 } */
function rates_(grade) {
  const out = {};
  rateRows_().forEach(function (x) { if (x.grade === grade) out[x.sku] = x.rate; });
  return out;
}
/** rate: 0.01~1 (소비자가의 몇 %), 비우면 그 등급의 비율로 되돌려요 */
function setRate_(sku, rate, grade) {
  sku = clean_(sku, 60);
  if (!sku) throw new Error('SKU가 없어요');
  const g = grades_().filter(function (x) { return x.name === String(grade || ''); })[0];
  if (!g) throw new Error('등급을 찾지 못했어요. 관리자 화면을 새로고침해 주세요');
  const v = rate === '' || rate == null ? null : Math.round(Number(rate) * 1000) / 1000;
  if (v !== null && !(v >= 0.01 && v <= 1)) throw new Error('비율은 1~100% 사이로 넣어 주세요');
  const lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    const sh = rateSheet_();
    const hit = rateRows_().filter(function (x) { return x.sku === sku && x.grade === g.name; })[0];
    if (v === null) { if (hit) sh.deleteRow(hit.row); }
    else if (hit) sh.getRange(hit.row, 2, 1, 3).setValues([[v, new Date(), text_(g.name)]]);
    else sh.appendRow([text_(sku), v, new Date(), text_(g.name)]);
  } finally { lock.releaseLock(); }
  return rates_(g.name);
}

// ---------- 최소 주문 수량 ('최소 수량' 탭: SKU | 상품명 | 카테고리 | 최소 수량 | 바꾼 시각) ----------
// 상품마다 이 수량 이상으로만 발주할 수 있어요. 시트에서 바로 고쳐도 되고, 관리자 미리보기의 상품 카드에서 고쳐도 돼요.
// 비어 있거나 탭에 없는 상품은 1개부터 살 수 있어요.
const MOQ_SHEET = '최소 수량', MOQ_MAX = 9999;
let MOQ_ = null;   // 요청 한 번 안에서만 기억해요
function moqSheet_() {
  const ss = SpreadsheetApp.getActive();
  let sh = ss.getSheetByName(MOQ_SHEET);
  if (!sh) {
    sh = ss.insertSheet(MOQ_SHEET);
    sh.getRange(1, 1, 1, 5).setValues([['SKU', '상품명', '카테고리', '최소 수량', '바꾼 시각']]);
    sh.setFrozenRows(1);
  }
  return sh;
}
/** { SKU: 최소 수량 } — 숫자로 적힌 것만 */
function moq_() {
  if (MOQ_) return MOQ_;
  const out = {}, sh = SpreadsheetApp.getActive().getSheetByName(MOQ_SHEET);
  if (sh && sh.getLastRow() >= 2) sh.getRange(2, 1, sh.getLastRow() - 1, 4).getValues().forEach(function (r) {
    const sku = String(r[0] || '').trim(), n = Math.floor(Number(r[3]));
    if (sku && n >= 1 && n <= MOQ_MAX) out[sku] = n;
  });
  return (MOQ_ = out);
}
/** 사장님 · 허용받은 직원: 여러 상품의 최소 수량을 한 번에 바꾸기. n 을 비우면 '정하지 않음'(1개부터) */
function setMoq_(skus, n) {
  const seen = {};
  const list = (Array.isArray(skus) ? skus : []).map(function (s) { return clean_(s, 60); }).filter(function (s) { if (!s || seen[s]) return false; seen[s] = 1; return true; });
  if (!list.length || list.length > 2000) throw new Error('상품을 골라 주세요');
  const v = n === '' || n == null ? '' : Number(n);
  if (v !== '' && !(v >= 1 && v <= MOQ_MAX && Math.floor(v) === v)) throw new Error('최소 수량은 1~' + MOQ_MAX + ' 사이 숫자로 넣어 주세요');
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const cat = {}, cs = SpreadsheetApp.getActive().getSheetByName(CATALOG_SHEET);
    if (cs && cs.getLastRow() >= 4) cs.getRange(4, 1, cs.getLastRow() - 3, 3).getValues().forEach(function (r) { const s = String(r[0] || '').trim(); if (s) cat[s] = [String(r[1] || ''), String(r[2] || '')]; });
    const sh = moqSheet_(), last = sh.getLastRow(), now = new Date(), at = {};
    const cells = last > 1 ? sh.getRange(2, 4, last - 1, 2).getValues() : [];
    if (last > 1) sh.getRange(2, 1, last - 1, 1).getValues().forEach(function (r, i) { const s = String(r[0] || '').trim(); if (s) (at[s] = at[s] || []).push(i); });
    const add = [];
    list.forEach(function (s) {
      if (at[s]) at[s].forEach(function (i) { cells[i] = [v, now]; });
      else if (cat[s]) add.push([text_(s), text_(cat[s][0]), text_(cat[s][1]), v, now]);
      else throw new Error('상품을 찾지 못했어요: ' + s);
    });
    if (cells.length) sh.getRange(2, 4, cells.length, 2).setValues(cells);
    if (add.length) sh.getRange(last + 1, 1, add.length, 5).setValues(add);
    SpreadsheetApp.flush();
  } finally { lock.releaseLock(); }
  MOQ_ = null;
  return moq_();
}
/** 최소 수량보다 적게 담은 발주 막기. 이미 넣은 발주를 고칠 때는 그 발주에 있던 수량까지는 그대로 둘 수 있어요 */
function checkMoq_(order, before) {
  const count = function (o) {
    const q = {};
    ((o && o.groups) || []).forEach(function (g) { ((g && g.lines) || []).forEach(function (l) { q[l.sku] = (q[l.sku] || 0) + (Number(l.qty) || 0); }); });
    return q;
  };
  const m = moq_(), q = count(order), olds = (before || []).map(count), bad = [];
  order.groups.forEach(function (g) { (g.lines || []).forEach(function (l) {
    const n = Number(m[l.sku]) || 0;
    if (!(q[l.sku] < n)) return;
    if (olds.some(function (o) { return o[l.sku] > 0 && q[l.sku] >= o[l.sku]; })) return;
    bad.push(String(l.name || l.sku).slice(0, 60) + ' ≥ ' + n);
  }); });
  if (bad.length) throw new Error('최소 수량보다 적은 상품이 있어요. 새로고침한 뒤 다시 확인해 주세요 (' + bad.slice(0, 3).join(', ') + (bad.length > 3 ? ' …' : '') + ')');
}

// ---------- BEST 상품 ----------
// 보이는 BEST = 직접 고른 BEST (스크립트 속성 BEST_SKUS) + 자동 BEST ('자동 BEST' 탭) − 직접 끈 것 (BEST_OFF)
// - 자동 BEST: 삼묘오피스 재고 현황판이 전체 출고량으로 카테고리별 상위 상품을 골라 '자동 BEST' 탭에 써요.
// - 관리자 미리보기에서 ★ BEST 를 끄면 자동 BEST 라도 꺼진 채로 남고(BEST_OFF), 다시 켜면 직접 고른 BEST 가 돼요.
const AUTO_BEST_SHEET = '자동 BEST';
function propList_(name) {
  try {
    const v = JSON.parse(PropertiesService.getScriptProperties().getProperty(name) || '[]');
    return Array.isArray(v) ? v.filter(function (s) { return typeof s === 'string' && s; }) : [];
  } catch (e) { return []; }
}
// '자동 BEST' 탭: 1줄 적용 시각 | 값, 2줄 기간 | 값, 3줄 머리글, 4줄부터 SKU | 카테고리 | 순위 | 출고량 | 상품명
function autoBest_() {
  try {
    const sh = SpreadsheetApp.getActive().getSheetByName(AUTO_BEST_SHEET);
    if (!sh || sh.getLastRow() < 4) return [];
    const vals = sh.getRange(4, 1, sh.getLastRow() - 3, 1).getValues(), out = [], seen = {};
    vals.forEach(function (r) { const s = String(r[0] || '').trim(); if (s && !seen[s]) { seen[s] = 1; out.push(s); } });
    return out.slice(0, 600);
  } catch (e) { return []; }
}
function best_() {
  const off = {}; propList_('BEST_OFF').forEach(function (s) { off[s] = 1; });
  const out = [], seen = {};
  propList_('BEST_SKUS').concat(autoBest_()).forEach(function (s) { if (!seen[s] && !off[s]) { seen[s] = 1; out.push(s); } });
  return out;
}
function setBest_(sku, on) {
  sku = clean_(sku, 60);
  if (!sku) throw new Error('SKU가 없어요');
  const lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    const props = PropertiesService.getScriptProperties();
    const list = propList_('BEST_SKUS').filter(function (s) { return s !== sku; });
    const off = propList_('BEST_OFF').filter(function (s) { return s !== sku; });
    if (on) list.push(sku);
    else if (autoBest_().indexOf(sku) >= 0) off.push(sku);   // 자동 BEST 를 끄면 다음 자동 적용 때도 꺼진 채로 둬요
    if (list.length > 300) throw new Error('BEST 상품은 300개까지 정할 수 있어요');
    props.setProperty('BEST_SKUS', JSON.stringify(list));
    props.setProperty('BEST_OFF', JSON.stringify(off.slice(-500)));
    return best_();
  } finally { lock.releaseLock(); }
}

// ---------- 사입가 등급 ('사입가 등급' 탭: 등급 | 사입가 비율 | 신규 가입 기본) ----------
// 거래처마다 '거래처' 탭 '등급' 열에 등급 이름이 있어요. 비어 있거나 없는 이름이면 '기본' 등급을 써요.
const GRADE_SHEET = '사입가 등급';
const GRADE_SEED = [['VIP', 0.5, ''], ['일반', 0.6, '기본']];
let GRADES_ = null;   // 요청 한 번 안에서만 기억해요
function gradeSheet_() {
  const ss = book_();
  let sh = ss.getSheetByName(GRADE_SHEET);
  if (!sh) {
    sh = ss.insertSheet(GRADE_SHEET);
    sh.getRange(1, 1, 1, 3).setValues([['등급', '사입가 비율 (소비자가 대비)', '신규 가입 기본']])
      .setFontWeight('bold').setBackground('#1E4D76').setFontColor('#FFFFFF');
    sh.setFrozenRows(1);
    sh.setColumnWidths(1, 3, 170);
    sh.getRange('B2:B').setNumberFormat('0%');
    sh.getRange(2, 1, GRADE_SEED.length, 3).setValues(GRADE_SEED);
    // 등급이 생기기 전에 바꾼 제품별 비율은 첫 등급(VIP) 것으로 적어 둬요
    const rs = rateSheet_(), n = rs.getLastRow() - 1;
    if (n > 0) {
      const col = rs.getRange(2, 4, n, 1);
      col.setValues(col.getValues().map(function (r) { return [String(r[0] || '').trim() || GRADE_SEED[0][0]]; }));
    }
    SpreadsheetApp.flush();
  }
  return sh;
}
/** [{ name, rate, isDefault }] — 시트 순서대로, 기본 등급은 꼭 하나 */
function grades_() {
  if (GRADES_) return GRADES_;
  const sh = gradeSheet_(), last = sh.getLastRow(), out = [], seen = {};
  if (last >= 2) sh.getRange(2, 1, last - 1, 3).getValues().forEach(function (r) {
    const name = String(r[0] || '').trim(), v = Number(r[1]);
    if (!name || seen[name] || !(v > 0 && v <= 1)) return;
    seen[name] = true;
    out.push({ name: name, rate: Math.round(v * 1000) / 1000, isDefault: !!String(r[2] || '').trim() });
  });
  if (!out.length) out.push({ name: '일반', rate: 0.6, isDefault: true });
  let found = false;
  out.forEach(function (g) { if (g.isDefault) { if (found) g.isDefault = false; found = true; } });
  if (!found) out[out.length - 1].isDefault = true;
  GRADES_ = out;
  return out;
}
function defaultGrade_() { return grades_().filter(function (g) { return g.isDefault; })[0]; }
function gradeOf_(a) {
  const name = a && a.grade;
  return grades_().filter(function (g) { return g.name === name; })[0] || defaultGrade_();
}
/** 실제 사입가 정보 (서버 계산용) */
function realPricing_(a) {
  const g = gradeOf_(a);
  return { grade: g.name, rate: g.rate, rates: rates_(g.name), best: best_(), links: links_(), moq: moq_() };
}
/** 거래처 화면에 주는 가격 정보. 사입가를 숨긴 거래처에는 비율을 보내지 않고 소비자가(100%)로만 보여요 */
function pricing_(a) {
  if (a && a.hidePrice) return { hide: true, grade: '', rate: 1, rates: {}, best: best_(), links: links_(), moq: moq_() };
  return realPricing_(a);
}
/** 사입가를 숨긴 거래처에게 돌려주는 발주: 사입가 · 비율 · 사입가 합계를 소비자가로 바꿔요 (시트에는 실제 금액 그대로) */
function maskOrder_(a, o) {
  if (o && a && foreign_(a.country)) {   // 해외 회원: 소비자가 · 비율 · 등급은 빼고 돌려줘요
    const w = JSON.parse(JSON.stringify(o)), nm = names_();
    if (!w.fx) w.fx = USD_RATE;
    [w, w.request].forEach(function (x) {
      if (!x) return;
      delete x.rate; delete x.grade;
      if (x.totals) delete x.totals.retail;
      (x.groups || []).forEach(function (g) { (g.lines || []).forEach(function (l) { delete l.retail; delete l.rate; const n = nm[l.sku]; if (n && n[1]) l.name = n[1]; }); });
    });
    return w;
  }
  if (!o || !a || !a.hidePrice) return o;
  const m = JSON.parse(JSON.stringify(o));
  const fix = function (x) {
    if (!x) return;
    x.rate = 1; delete x.grade;
    let all = 0, retail = 0;
    (x.groups || []).forEach(function (g) {
      let ga = 0;
      (g.lines || []).forEach(function (l) {
        const q = Number(l.qty) || 0;
        l.rate = 1; l.price = Number(l.retail) || 0; l.amount = l.price * q; ga += l.amount; retail += l.price * q;
      });
      g.amount = ga; all += ga;
    });
    if (x.totals) { x.totals.amount = all; x.totals.retail = retail; }
  };
  fix(m); fix(m.request);
  m.hidden = true;
  return m;
}
/** 관리자 미리보기: 모든 등급 + 등급별 제품 비율 */
function adminPricing_() {
  const gs = grades_(), table = {};
  gs.forEach(function (g) { table[g.name] = {}; });
  rateRows_().forEach(function (x) { if (table[x.grade]) table[x.grade][x.sku] = x.rate; });
  return { fx: USD_RATE, grades: gs, table: table, best: best_(), bestAuto: autoBest_(), links: links_(), moq: moq_() };
}

// ---------- 상품 자세히 보기 링크 ('상품 링크' 탭: SKU | 상품명 | 링크 | 바꾼 시각) ----------
// 확대 화면의 '해당 상품 자세히 보기' 버튼이 여는 스마트스토어 상품 페이지예요.
// 시트에서 바로 고쳐도 되고, 관리자 미리보기의 확대 화면에서 고쳐도 돼요. 링크가 비어 있으면 버튼이 안 보여요.
const LINK_SHEET = '상품 링크';
function linkSheet_() {
  const ss = SpreadsheetApp.getActive();
  let sh = ss.getSheetByName(LINK_SHEET);
  if (!sh) { sh = ss.insertSheet(LINK_SHEET); sh.setFrozenRows(1); }
  if (sh.getRange(1, 1).getValue() !== 'SKU') sh.getRange(1, 1, 1, 4).setValues([['SKU', '상품명 (참고용)', '링크 (https://…)', '바꾼 시각']]);
  return sh;
}
// ---------- 거래명세서 발행: PDF를 첨부해 메일로 보내고 '명세서 발송' 탭에 기록 ----------
const SEND_SHEET = '명세서 발송';
const BRAND_FROM = 'lakepark@sammyostore.com';
function sendSheet_() {
  const ss = SpreadsheetApp.getActive();
  let sh = ss.getSheetByName(SEND_SHEET);
  if (!sh) { sh = ss.insertSheet(SEND_SHEET); sh.setFrozenRows(1); }
  if (sh.getRange(1, 1).getValue() !== '보낸 시각') sh.getRange(1, 1, 1, 8).setValues([['보낸 시각', '업체', '받는 메일', '참조', '제목', '예상 발송일', '합계 금액', '발주번호']]);
  return sh;
}
function mails_(v, max) {
  const list = String(v || '').split(/[,;\s]+/).map(function (x) { return x.trim(); }).filter(Boolean);
  if (list.length > max) throw new Error('메일 주소가 너무 많아요');
  list.forEach(function (x) { if (!EMAIL_RE.test(x) || x.length > 100) throw new Error('메일 주소를 확인해 주세요: ' + x); });
  return list.join(',');
}
/** 편집기에서 한 번 실행하세요: 메일 보내기 권한을 허용하고, 보내는 주소(lakepark) 등록 여부를 보여 줘요 */
function checkMail() {
  Logger.log('오늘 더 보낼 수 있는 메일: ' + MailApp.getRemainingDailyQuota() + '통');
  const ok = GmailApp.getAliases().indexOf(BRAND_FROM) >= 0;
  Logger.log(ok ? BRAND_FROM + ' 주소로 보내요' : BRAND_FROM + ' 이(가) 아직 Gmail 보내는 주소에 없어요. ' + Session.getEffectiveUser().getEmail() + ' 로 보내고 답장은 ' + BRAND_FROM + ' 로 받아요');
}

function sendStatement_(m) {
  m = m || {};
  const r = mailPdf_(m, '거래명세서', '삼묘상점');
  try {
    sendSheet_().appendRow([new Date(), text_(clean_(m.company, 60)), text_(r.to), text_(r.cc), text_(r.subject), text_(clean_(m.shipDate, 20)),
      Number(m.amount) || 0, text_((Array.isArray(m.orders) ? m.orders : []).slice(0, 50).join(', '))]);
  } catch (err) {}
  // 거래처로 보냈으면(시험 발송 제외) '거래명세서 발급 및 발송'을 자동으로 체크해요. 체크를 못 해도 메일은 이미 나갔으니 오류로 돌려주지 않아요
  let issued = null;
  if (m.mark === true && Array.isArray(m.orders)) { try { issued = setIssued_(m.orders.slice(0, 50), 'stmt', true); } catch (err) {} }
  return { sentAt: new Date().toISOString(), to: r.to, from: r.from, issued: issued };
}

// ---------- 발행 체크 (국내: 거래명세서 · 세금계산서, 해외: 인보이스 · 입금 확인) ----------
// '발행 체크' 탭 한 줄 = 발주 하나. 칸이 비어 있지 않으면 체크된 것으로 봐요 (시트에서 직접 지우거나 적어도 돼요). 거래처 화면에는 보내지 않아요.
const ISSUE_SHEET = '발행 체크';
const ISSUE_HEADERS = ['발주번호', '업체명', '거래명세서 발급 및 발송', '체크한 사람', '세금계산서 발행', '체크한 사람', '인보이스 발급 및 발송', '체크한 사람', '입금 확인', '체크한 사람'];
const ISSUE_COL = { stmt: 3, tax: 5, inv: 7, paid: 9 };   // 시각 칸. 바로 오른쪽이 체크한 사람
let ISSUED_ = null;
function issued_() {
  if (ISSUED_) return ISSUED_;
  const out = {}, sh = book_().getSheetByName(ISSUE_SHEET), last = sh ? sh.getLastRow() : 0;
  const at = function (v) { return v instanceof Date ? v.toISOString() : String(v == null ? '' : v).trim(); };
  if (last > 1) sh.getRange(2, 1, last - 1, ISSUE_HEADERS.length).getValues().forEach(function (v, i) {
    const id = String(v[0] || '').trim();
    if (!id) return;
    const x = out[id] = { row: i + 2 };
    Object.keys(ISSUE_COL).forEach(function (k) { x[k] = at(v[ISSUE_COL[k] - 1]); x[k + 'By'] = String(v[ISSUE_COL[k]] || ''); });
  });
  return (ISSUED_ = out);
}
function issuedOf_(id) {
  const x = issued_()[String(id)] || {}, out = {};
  Object.keys(ISSUE_COL).forEach(function (k) { out[k] = x[k] || ''; out[k + 'By'] = x[k + 'By'] || ''; });
  return out;
}
/** 발주 여러 건을 한 번에 체크 · 해제 → { 발주번호: { stmt, stmtBy, tax, taxBy, inv, invBy, paid, paidBy } } */
function setIssued_(ids, kind, on) {
  const col = Object.prototype.hasOwnProperty.call(ISSUE_COL, String(kind)) ? ISSUE_COL[kind] : 0;
  if (!col) throw new Error('알 수 없는 체크예요');
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    ISSUED_ = null;
    const names = {}, out = {};
    rows_().forEach(function (r) { names[String(r.values[COL.id - 1])] = String(r.values[COL.company - 1] || ''); });
    ids = ids.map(String).filter(function (id) { return Object.prototype.hasOwnProperty.call(names, id); });
    if (!ids.length) throw new Error('발주를 찾지 못했어요');
    const ss = book_();
    let sh = ss.getSheetByName(ISSUE_SHEET);
    const fresh = !sh;
    if (fresh) { sh = ss.insertSheet(ISSUE_SHEET); sh.setFrozenRows(1); }
    if (fresh || String(sh.getRange(1, ISSUE_COL.paid).getValue()) !== ISSUE_HEADERS[ISSUE_COL.paid - 1]) {   // 새 탭이거나 해외 칸이 없던 예전 탭
      sh.getRange(1, 1, 1, ISSUE_HEADERS.length).setValues([ISSUE_HEADERS]).setFontWeight('bold').setBackground('#1E4D76').setFontColor('#FFFFFF');
      sh.setColumnWidths(1, ISSUE_HEADERS.length, 150);
      ['C:C', 'E:E', 'G:G', 'I:I'].forEach(function (c) { sh.getRange(c).setNumberFormat('yyyy-mm-dd hh:mm'); });
    }
    const by = text_(STAFF_ ? STAFF_.name : '사장님'), now = new Date();
    ids.forEach(function (id) {
      const cur = issued_()[id];
      if (cur ? !!cur[kind] === on : !on) return;   // 이미 그 상태면 처음 체크한 시각을 그대로 둬요
      if (cur) sh.getRange(cur.row, col, 1, 2).setValues([on ? [now, by] : ['', '']]);
      else {
        const row = ISSUE_HEADERS.map(function (h, i) { return i === 0 ? text_(id) : i === 1 ? text_(names[id]) : ''; });
        row[col - 1] = now; row[col] = by;
        sh.appendRow(row);
        ISSUED_[id] = { row: sh.getLastRow() };
      }
    });
    SpreadsheetApp.flush();
    ISSUED_ = null;
    ids.forEach(function (id) { out[id] = issuedOf_(id); });
    return out;
  } finally { lock.releaseLock(); }
}

// ---------- 해외 인보이스 ----------
// 계좌번호 · 서명은 누구나 볼 수 있는 GitHub 코드에 적지 않고 숨긴 '인보이스 설정' 탭에만 둬요 (A 항목 | B 값 | C 키)
const INV_SHEET = '인보이스 설정', INV_LOG = '인보이스 발송';
const INV_KEYS = [['sellerName', '회사 이름'], ['sellerAddr', '회사 주소'], ['sellerTel', '회사 전화'], ['sellerEmail', '회사 메일'], ['signer', '서명 이름'],
  ['bankName', '은행 이름'], ['bankBranch', '은행 지점'], ['bankAddr', '은행 주소'], ['bankTel', '은행 전화'], ['swift', 'SWIFT 코드'], ['accName', '예금주'], ['accNo', '계좌번호'],
  ['signature', '서명 그림 (수정하지 마세요)']];
function invoiceInfo_() {
  const sh = SpreadsheetApp.getActive().getSheetByName(INV_SHEET), out = {};
  INV_KEYS.forEach(function (k) { out[k[0]] = ''; });
  if (sh && sh.getLastRow() >= 2) sh.getRange(2, 1, sh.getLastRow() - 1, 3).getValues().forEach(function (r) {
    const k = String(r[2] || '').trim();
    if (Object.prototype.hasOwnProperty.call(out, k)) out[k] = String(r[1] == null ? '' : r[1]);
  });
  return out;
}
/** 사장님만 (STAFF_OK 에 없어요). 서명 그림은 그대로 둬요 */
function saveInvoiceInfo_(p) {
  p = p || {};
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const ss = SpreadsheetApp.getActive(), now = invoiceInfo_();
    let sh = ss.getSheetByName(INV_SHEET);
    if (!sh) { sh = ss.insertSheet(INV_SHEET); sh.setFrozenRows(1); sh.hideSheet(); }
    const rows = INV_KEYS.map(function (k) {
      const v = k[0] === 'signature' || !(k[0] in p) ? now[k[0]] : clean_(p[k[0]], 300);
      now[k[0]] = v;
      return [k[1], long_(v), k[0]];
    });
    sh.getRange(1, 1, rows.length + 1, 3).setValues([['항목', '값', '키 (수정하지 마세요)']].concat(rows));
    return now;
  } finally { lock.releaseLock(); }
}
/** 이미 보낸 인보이스 번호 (최근 300건) */
function invoiceUsed_() {
  const sh = SpreadsheetApp.getActive().getSheetByName(INV_LOG);
  if (!sh || sh.getLastRow() < 2) return [];
  const last = sh.getLastRow(), from = Math.max(2, last - 299);
  return sh.getRange(from, 1, last - from + 1, 9).getValues().map(function (r) {
    return { no: String(r[1]), orders: String(r[8]).split(/[,\s]+/).filter(Boolean) };
  }).filter(function (x) { return x.no; });
}
function sendInvoice_(m) {
  m = m || {};
  const no = clean_(m.no, 40), orders = (Array.isArray(m.orders) ? m.orders : []).slice(0, 50).map(function (x) { return clean_(x, 40); });
  if (!no) throw new Error('인보이스 번호를 넣어 주세요');
  const mine = orders.slice().sort().join();
  if (invoiceUsed_().some(function (u) { return u.no === no && u.orders.slice().sort().join() !== mine; })) throw new Error('이미 다른 발주에 쓴 인보이스 번호예요: ' + no);
  const r = mailPdf_(m, 'Invoice', 'SAMMYO STORE');
  let logged = true;
  try {
    const ss = SpreadsheetApp.getActive();
    let sh = ss.getSheetByName(INV_LOG);
    if (!sh) {
      sh = ss.insertSheet(INV_LOG); sh.setFrozenRows(1);
      sh.getRange(1, 1, 1, 9).setValues([['보낸 시각', '인보이스 번호', '업체', '받는 메일', '참조', '제목', '예상 발송일', '합계 금액 ($)', '발주번호']]);
    }
    sh.appendRow([new Date(), text_(no), text_(clean_(m.company, 60)), text_(r.to), text_(r.cc), text_(r.subject), text_(clean_(m.shipDate, 20)), Number(m.amount) || 0, text_(orders.join(', '))]);
  } catch (err) { logged = false; }
  let issued = null;
  if (m.mark === true) { try { issued = setIssued_(orders, 'inv', true); } catch (err) {} }   // 해외 거래처로 보냈으면 '인보이스 발급 및 발송'을 자동으로 체크
  return { sentAt: new Date().toISOString(), to: r.to, from: r.from, logged: logged, issued: issued };
}

/** PDF를 첨부해 메일 보내기 → { to, cc, subject, from } */
function mailPdf_(m, what, sender) {
  const to = mails_(m.to, 5), cc = mails_(m.cc, 5);
  if (!to) throw new Error('받는 메일 주소를 넣어 주세요');
  const subject = clean_(m.subject, 200), body = String(m.body || '').slice(0, 10000);
  if (!subject || !body.trim()) throw new Error('제목과 내용을 넣어 주세요');
  const b64 = String(m.pdf || '');
  if (!b64 || b64.length > 14e6) throw new Error(what + ' PDF를 만들지 못했어요');
  const fname = (clean_(m.filename, 120).replace(/[\\/:*?"<>|]/g, '') || what).replace(/\.pdf$/i, '') + '.pdf';
  const pdf = Utilities.newBlob(Utilities.base64Decode(b64), 'application/pdf', fname);
  if (MailApp.getRemainingDailyQuota() < 2 + (cc ? cc.split(',').length : 0)) throw new Error('오늘 보낼 수 있는 메일 수를 다 썼어요. 내일 다시 보내 주세요');
  // 보내는 주소: Gmail '다른 주소에서 메일 보내기'에 BRAND_FROM 이 등록돼 있으면 그 주소로, 아니면 이 계정으로 보내고 답장은 BRAND_FROM 으로 받아요
  // 사본: BRAND_FROM 메일함(다음)에도 남도록 숨은참조로 보내요
  const opt = { name: clean_(m.fromName, 40) || sender, attachments: [pdf], replyTo: BRAND_FROM, bcc: BRAND_FROM };
  if (cc) opt.cc = cc;
  let alias = false;
  try { alias = GmailApp.getAliases().indexOf(BRAND_FROM) >= 0; } catch (err) {}
  if (alias) GmailApp.sendEmail(to, subject, body, Object.assign({ from: BRAND_FROM }, opt));
  else MailApp.sendEmail(to, subject, body, opt);
  return { to: to, cc: cc, subject: subject, from: alias ? BRAND_FROM : Session.getEffectiveUser().getEmail() };
}

function goodUrl_(u) {
  u = String(u || '').trim();
  return /^https:\/\/[^\s<>"']+$/.test(u) && u.length <= 500 ? u : '';
}
function links_() {
  const sh = SpreadsheetApp.getActive().getSheetByName(LINK_SHEET);
  const out = {};
  if (!sh || sh.getLastRow() < 2) return out;
  sh.getRange(2, 1, sh.getLastRow() - 1, 3).getValues().forEach(function (r) {
    const sku = String(r[0] || '').trim(), u = goodUrl_(r[2]);
    if (sku && u) out[sku] = u;
  });
  return out;
}
/** 관리자: 한 상품의 링크 넣기 · 고치기 · 지우기(빈 값) */
function setLink_(sku, url, name) {
  sku = clean_(sku, 60);
  if (!sku) throw new Error('SKU가 없어요');
  url = String(url || '').trim();
  const u = goodUrl_(url);
  if (url && !u) throw new Error('링크는 https:// 로 시작하는 주소로 넣어 주세요');
  const lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    const sh = linkSheet_(), n = sh.getLastRow();
    const skus = n > 1 ? sh.getRange(2, 1, n - 1, 1).getValues().map(function (r) { return String(r[0] || '').trim(); }) : [];
    const i = skus.indexOf(sku);
    if (i >= 0) sh.getRange(i + 2, 3, 1, 2).setValues([[u, new Date()]]);
    else if (u) sh.appendRow([text_(sku), clean_(name, 100), u, new Date()]);
    SpreadsheetApp.flush();
  } finally { lock.releaseLock(); }
  return links_();
}

/** 거래처 화면에서 사입가 · 비율을 숨길지 (지점에서 비율을 몰랐으면 하는 업체용) */
function setHidePrice_(id, on) {
  const a = findAcc_(id);
  if (!a) throw new Error('거래처를 찾지 못했어요');
  accSheet_().getRange(a.row, AC.hidePrice).setValue(on ? '숨김' : '');
  SpreadsheetApp.flush();
  return pub_(findAcc_(id), true);
}
/** 거래처 등급 바꾸기 */
function setGrade_(id, grade) {
  const a = findAcc_(id);
  if (!a) throw new Error('거래처를 찾지 못했어요');
  const g = grades_().filter(function (x) { return x.name === String(grade || ''); })[0];
  if (!g) throw new Error('등급을 찾지 못했어요. 새로고침해 주세요');
  accSheet_().getRange(a.row, AC.grade).setValue(text_(g.name));
  SpreadsheetApp.flush();
  return pub_(findAcc_(id), true);
}
/** 등급 목록 저장: [{ name, rate, isDefault, from(원래 이름) }]. 이름을 바꾸면 거래처 · 제품 비율도 따라 바뀌고,
 *  지운 등급의 거래처는 기본 등급으로, 그 등급의 제품별 비율은 지워져요. */
function saveGrades_(list) {
  if (!Array.isArray(list) || !list.length || list.length > 20) throw new Error('등급은 1~20개로 정해 주세요');
  const next = list.map(function (g) {
    const name = clean_(g && g.name, 20), v = Math.round(Number(g && g.rate) * 1000) / 1000;
    if (!name) throw new Error('등급 이름을 넣어 주세요');
    if (!(v >= 0.01 && v <= 1)) throw new Error(name + ': 비율은 1~100% 사이로 넣어 주세요');
    return { name: name, rate: v, isDefault: !!(g && g.isDefault), from: clean_(g && g.from, 20) };
  });
  const names = {};
  next.forEach(function (g) { if (names[g.name]) throw new Error('같은 이름의 등급이 있어요: ' + g.name); names[g.name] = true; });
  if (next.filter(function (g) { return g.isDefault; }).length !== 1) throw new Error('신규 가입 기본 등급을 하나만 골라 주세요');
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const old = grades_().map(function (g) { return g.name; });
    const rename = {}, kept = {};
    next.forEach(function (g) {
      if (g.from && old.indexOf(g.from) >= 0) { kept[g.from] = true; if (g.from !== g.name) rename[g.from] = g.name; }
    });
    const removed = {};
    old.forEach(function (n) { if (!kept[n]) removed[n] = true; });
    // 거래처 등급
    const as = accSheet_();
    accRows_().forEach(function (r) {
      const v = String(r.values[AC.grade - 1] || '').trim();
      if (rename[v]) as.getRange(r.row, AC.grade).setValue(text_(rename[v]));
      else if (removed[v]) as.getRange(r.row, AC.grade).setValue('');
    });
    // 제품별 비율 (아래 줄부터 지워야 줄 번호가 안 밀려요)
    const rs = rateSheet_();
    rateRows_().reverse().forEach(function (x) {
      if (removed[x.grade]) rs.deleteRow(x.row);
      else rs.getRange(x.row, 4).setValue(text_(rename[x.grade] || x.grade));
    });
    // 등급 탭
    const sh = gradeSheet_(), last = sh.getLastRow();
    if (last >= 2) sh.getRange(2, 1, last - 1, 3).clearContent();
    sh.getRange(2, 1, next.length, 3).setValues(next.map(function (g) { return [text_(g.name), g.rate, g.isDefault ? '기본' : '']; }));
    sh.getRange(2, 2, next.length, 1).setNumberFormat('0%');
    SpreadsheetApp.flush();
    GRADES_ = null;
    return grades_();
  } finally { lock.releaseLock(); }
}
/** 발주 금액을 서버에서 다시 계산해요: 거래처 등급과 '상품 데이터' 탭의 판매가 기준 (화면에서 바꾼 값은 무시) */
function reprice_(acc, order) {
  const p = realPricing_(acc);
  delete order.hidden;   // 화면 표시용 표시는 저장하지 않아요 (관리자는 실제 사입가로 봐요)
  order.rate = p.rate;
  order.grade = p.grade;
  if (foreign_(acc.country)) order.fx = USD_RATE; else delete order.fx;   // 발주할 때의 환율을 같이 남겨요
  const sh = SpreadsheetApp.getActive().getSheetByName(CATALOG_SHEET);
  const retail = {};
  if (sh && sh.getLastRow() >= 4) sh.getRange(4, 1, sh.getLastRow() - 3, 4).getValues().forEach(function (r) {
    const sku = String(r[0] || '').trim(); if (sku) retail[sku] = Number(r[3]) || 0;
  });
  const nm = foreign_(acc.country) ? names_() : {};   // 해외 회원 화면은 영문 이름이라, 발주서에는 원래 이름으로 되돌려 저장해요
  const t = { kinds: 0, qty: 0, retail: 0, amount: 0, ask: false };
  order.groups.forEach(function (g) {
    let ga = 0, gq = 0;
    (g.lines || []).forEach(function (l) {
      const n = nm[l.sku]; if (n && n[0]) l.name = n[0];
      const q = Math.max(0, Math.floor(Number(l.qty) || 0));
      l.qty = q;
      if (Object.prototype.hasOwnProperty.call(retail, l.sku)) {
        const r = p.rates[l.sku] || p.rate;
        l.retail = retail[l.sku]; l.rate = r; l.price = Math.round(l.retail * r);
      }
      l.amount = (Number(l.price) || 0) * q;
      if (!l.price) t.ask = true;
      ga += l.amount; gq += q;
      t.kinds++; t.retail += (Number(l.retail) || 0) * q;
    });
    g.amount = ga; g.qty = gq;
    t.amount += ga; t.qty += gq;
  });
  order.totals = t;
  return order;
}

function dataKey_() {
  const k = prop_('DATA_KEY');
  if (!k) throw new Error('DATA_KEY가 설정되지 않았어요 (Apps Script 스크립트 속성)');
  return k;
}

// 사용자 입력이 수식(=, +, -, @)으로 읽히지 않도록 글자로 고정
function text_(v) {
  return "'" + String(v == null ? '' : v).slice(0, 2000);
}
// 주문 데이터(JSON)처럼 긴 글자: 자르지 않아요 (셀 한 칸은 5만 자까지)
function long_(v) {
  return "'" + String(v == null ? '' : v);
}
function clean_(v, n) { return String(v == null ? '' : v).trim().slice(0, n || 100); }

function book_() {
  const id = prop_('SHEET_ID');
  return id ? SpreadsheetApp.openById(id) : SpreadsheetApp.getActiveSpreadsheet();
}

// ---------- 거래처 계정 ----------
// 아이디는 메일 주소예요 (예전에 만든 영문 아이디도 그대로 로그인돼요).
// 사업자 정보 · 세금계산서 메일 · 사업자등록증(구글 드라이브 '거래처 사업자등록증' 폴더)을 같이 받아요.
function accSheet_() {
  const ss = book_();
  let sh = ss.getSheetByName(ACC_SHEET);
  if (!sh) {
    sh = ss.insertSheet(ACC_SHEET);
    sh.setFrozenRows(1);
    sh.setColumnWidths(1, ACC_HEADERS.length, 110);
    sh.setColumnWidth(AC.id, 180);
    sh.setColumnWidth(AC.company, 160);
    sh.getRange('F:G').setNumberFormat('yyyy-mm-dd hh:mm');
    sh.hideColumns(AC.salt, 2);
  }
  // 예전에 만든 시트에도 새 열 머리글을 붙여요 (열이 모자라면 먼저 늘려요)
  if (sh.getMaxColumns() < ACC_HEADERS.length) sh.insertColumnsAfter(sh.getMaxColumns(), ACC_HEADERS.length - sh.getMaxColumns());
  const head = sh.getRange(1, 1, 1, ACC_HEADERS.length).getValues()[0];
  if (head.some(function (v, i) { return String(v) !== ACC_HEADERS[i]; })) {
    sh.getRange(1, 1, 1, ACC_HEADERS.length).setValues([ACC_HEADERS])
      .setFontWeight('bold').setBackground('#1E4D76').setFontColor('#FFFFFF');
    if (sh.getMaxRows() > 1) sh.getRange(2, AC.agreed, sh.getMaxRows() - 1, 1).setNumberFormat('yyyy-mm-dd hh:mm');
    if (sh.getMaxRows() > 1) sh.getRange(2, AC.lastAt, sh.getMaxRows() - 1, 1).setNumberFormat('yyyy-mm-dd hh:mm');
  }
  return sh;
}
/** 거래처가 들어온 시각 남기기 (로그인 · 도매몰 열기 · 발주). 기록이 안 돼도 이용에는 지장이 없게 해요 */
function seen_(a) {
  try {
    if (a.lastAt && Date.now() - new Date(a.lastAt).getTime() < SEEN_GAP) return a;
    accSheet_().getRange(a.row, AC.lastAt).setValue(new Date());
  } catch (e) {}
  return a;
}

function accRows_() {
  const sh = accSheet_();
  const last = sh.getLastRow();
  if (last < 2) return [];
  return sh.getRange(2, 1, last - 1, ACC_HEADERS.length).getValues().map(function (r, i) { return { row: i + 2, values: r }; });
}

// 거래처가 적는 정보: 키 → [열, 최대 글자 수, 이름]
const PROFILE = {
  company: [AC.company, 60, '상호'], person: [AC.person, 30, '담당자'], phone: [AC.phone, 30, '연락처'],
  bizNo: [AC.bizNo, 20, '사업자번호'], ceo: [AC.ceo, 30, '대표자명'], bizType: [AC.bizType, 100, '업태'], bizItem: [AC.bizItem, 200, '종목'],
  addr: [AC.addr, 120, '주소'], addr2: [AC.addr2, 80, '상세 주소'], taxEmail: [AC.taxEmail, 100, '세금계산서 메일'],
  // 정산 담당자(세금계산서 · 입금). 비어 있으면 발주 담당자(person · phone)와 같은 사람이에요
  taxPerson: [AC.taxPerson, 30, '정산 담당자'], taxPhone: [AC.taxPhone, 30, '정산 담당자 연락처'],
};
// 발주하려면 꼭 있어야 하는 정보 (사업자등록증 포함)
const REQUIRED = ['company', 'person', 'phone', 'bizNo', 'ceo', 'bizType', 'bizItem', 'addr', 'taxEmail'];
// 해외 거래처: 한국 세금계산서용 정보(업태 · 종목 · 계산서 메일)와 사업자등록증은 없어도 돼요
const REQUIRED_ABROAD = ['company', 'person', 'phone', 'bizNo', 'addr'];
function required_(country) { return foreign_(country) ? REQUIRED_ABROAD : REQUIRED; }
function country_(v) {
  const c = clean_(v, 20) || HOME;
  if (COUNTRIES.indexOf(c) < 0) throw new Error('국가를 다시 골라 주세요');
  return c;
}
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function acc_(r) {
  const v = r.values, label = String(v[AC.status - 1]);
  const status = label === ACC_LABEL.approved ? 'approved' : label === ACC_LABEL.stopped ? 'stopped' : 'pending';
  const iso = function (d) { return d instanceof Date ? d.toISOString() : ''; };
  const a = { row: r.row, id: String(v[AC.id - 1]), status: status, createdAt: iso(v[AC.at - 1]), approvedAt: iso(v[AC.approvedAt - 1]),
    salt: String(v[AC.salt - 1]), hash: String(v[AC.hash - 1]), grade: String(v[AC.grade - 1] || '').trim(),
    memo: String(v[AC.memo - 1] || ''), cert: String(v[AC.cert - 1] || '').trim(), mustChange: !!String(v[AC.mustChange - 1] || '').trim(),
    agreed: !!String(v[AC.agreed - 1] == null ? '' : v[AC.agreed - 1]).trim(),
    agreedAt: iso(v[AC.agreed - 1]), lastAt: iso(v[AC.lastAt - 1]),
    hidePrice: !!String(v[AC.hidePrice - 1] == null ? '' : v[AC.hidePrice - 1]).trim(),
    country: String(v[AC.country - 1] == null ? '' : v[AC.country - 1]).trim() || HOME };
  Object.keys(PROFILE).forEach(function (k) { a[k] = String(v[PROFILE[k][0] - 1] == null ? '' : v[PROFILE[k][0] - 1]).trim(); });
  a.bill = {};
  BILL.forEach(function (b, i) { const x = v[AC.bill - 1 + i]; a.bill[b[0]] = String(x == null ? '' : x).trim(); });
  return a;
}
/** 비어 있는 필수 정보 이름들 */
function missing_(a) {
  const out = required_(a.country).filter(function (k) { return !a[k]; }).map(function (k) { return PROFILE[k][2]; });
  if (!a.cert && !foreign_(a.country)) out.push('사업자등록증');
  return out;
}
/** 화면에 주는 계정 정보. admin 이면 사업자등록증 주소 · 메모도 */
function pub_(a, admin) {
  const o = { id: a.id, email: a.id.indexOf('@') > 0 ? a.id : '', status: a.status, createdAt: a.createdAt, approvedAt: a.approvedAt,
    grade: gradeOf_(a).name, hasCert: !!a.cert, mustChange: a.mustChange, missing: missing_(a), agreed: a.agreed };
  Object.keys(PROFILE).forEach(function (k) { o[k] = a[k]; });
  o.hidePrice = !!a.hidePrice;
  o.country = a.country;
  if (admin || STAFF_) o.bill = a.bill;   // 거래명세서를 만드는 관리자 · 직원에게만
  if (a.hidePrice && !admin) o.grade = '';   // 사입가를 숨긴 거래처에는 등급 이름도 안 보여요
  if (admin) { o.certUrl = a.cert; o.memo = a.memo; o.agreedAt = a.agreedAt; o.lastAt = a.lastAt; }
  return o;
}
function findAcc_(id) {
  id = String(id || '').trim().toLowerCase();
  const r = accRows_().filter(function (x) { return String(x.values[AC.id - 1]).toLowerCase() === id; })[0];
  return r ? acc_(r) : null;
}

function hash_(salt, pw) {
  let h = salt + '|' + pw;
  for (let i = 0; i < 1000; i++) {
    h = Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, h + salt, Utilities.Charset.UTF_8));
  }
  return h;
}
function salt_() { return Utilities.getUuid().replace(/-/g, ''); }
function tempPw_() {
  const chars = 'abcdefghjkmnpqrstuvwxyz23456789';
  let pw = '';
  for (let i = 0; i < 8; i++) pw += chars.charAt(Math.floor(Math.random() * chars.length));
  return pw;
}
function checkPw_(pw) {
  if (pw.length < 6 || pw.length > 100) throw new Error('비밀번호는 6자 이상으로 정해 주세요');
}
/** 관리자가 정하는 처음 비밀번호 (거래처가 첫 로그인 때 바꿔요) */
function initPw_(pw) {
  pw = String(pw).trim();
  if (pw.length < 4 || pw.length > 100) throw new Error('처음 비밀번호는 4자 이상으로 정해 주세요');
  return pw;
}
function email_(v, label) {
  const e = clean_(v, 100).toLowerCase();
  if (!EMAIL_RE.test(e)) throw new Error((label || '메일 주소') + '를 바르게 넣어 주세요');
  return e;
}
/** 받은 정보 정리 (없는 칸은 건드리지 않아요) */
function cleanProfile_(p, country) {
  const out = {};
  p = p || {};
  Object.keys(PROFILE).forEach(function (k) { if (k in p) out[k] = clean_(p[k], PROFILE[k][1]); });
  if (out.bizNo && foreign_(country)) {
    if (country === '대만') {
      out.bizNo = out.bizNo.replace(/\D/g, '');
      if (out.bizNo.length !== 8) throw new Error('統一編號請填寫 8 位數字 (사업자번호는 숫자 8자리로 넣어 주세요)');
    }
  } else if (out.bizNo) {
    const d = out.bizNo.replace(/\D/g, '');
    if (d.length !== 10) throw new Error('사업자번호는 숫자 10자리로 넣어 주세요');
    out.bizNo = d.slice(0, 3) + '-' + d.slice(3, 5) + '-' + d.slice(5);
  }
  if (out.taxEmail) out.taxEmail = email_(out.taxEmail, '세금계산서 메일');
  return out;
}
function writeProfile_(sh, row, p) {
  Object.keys(p).forEach(function (k) { sh.getRange(row, PROFILE[k][0]).setValue(text_(p[k])); });
}

/** 관리자: 명세서용 본사 정보 (상호를 비우면 네 칸 모두 비워요) */
function writeBill_(sh, row, bill) {
  if (!bill) return;
  const on = !!clean_(bill.name, 60);
  sh.getRange(row, AC.bill, 1, BILL.length).setValues([BILL.map(function (b) { return on ? text_(clean_(bill[b[0]], b[1])) : ''; })]);
}

/** 사업자등록증 저장 → 드라이브 파일 주소. cert = { name, type, data(base64) } */
const CERT_TYPES = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/heic': 'heic', 'application/pdf': 'pdf' };
function saveCert_(email, company, cert) {
  if (!cert || !cert.data) return '';
  const ext = CERT_TYPES[String(cert.type || '').toLowerCase()];
  if (!ext) throw new Error('사업자등록증은 사진(JPG · PNG) 또는 PDF로 올려 주세요');
  const bytes = Utilities.base64Decode(String(cert.data));
  if (bytes.length > 8 * 1024 * 1024) throw new Error('사업자등록증 파일이 너무 커요 (8MB까지)');
  const props = PropertiesService.getScriptProperties();
  let folder = null;
  const fid = props.getProperty('CERT_FOLDER');
  if (fid) try { folder = DriveApp.getFolderById(fid); } catch (e) { folder = null; }
  if (!folder) { folder = DriveApp.createFolder('거래처 사업자등록증'); props.setProperty('CERT_FOLDER', folder.getId()); }
  const day = Utilities.formatDate(new Date(), TZ, 'yyMMdd');
  const name = (clean_(company, 40) || '거래처') + '_' + email + '_' + day + '.' + ext;
  return folder.createFile(Utilities.newBlob(bytes, cert.type, name)).getUrl();
}

function signup_(req) {
  const id = email_(req.email || req.loginId);
  const pw = String(req.password || '');
  checkPw_(pw);
  const country = country_((req.profile || {}).country);
  const p = cleanProfile_(req.profile || req, country);
  const miss = required_(country).filter(function (k) { return !p[k]; }).map(function (k) { return PROFILE[k][2]; });
  if (miss.length) throw new Error(miss.join(', ') + '을(를) 넣어 주세요');
  if (!foreign_(country) && (!req.cert || !req.cert.data)) throw new Error('사업자등록증을 첨부해 주세요');
  if (req.agree !== true) throw new Error('개인정보 수집·이용에 동의해 주세요');
  // 가입 신청 남용 막기: 1시간에 10건까지 (넘으면 잠시 뒤에)
  const sc = CacheService.getScriptCache(), sn = Number(sc.get('signups') || 0);
  if (sn >= 10) throw new Error('지금 가입 신청이 많아요. 1시간 뒤에 다시 시도하거나 삼묘상점에 문의해 주세요');
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    if (findAcc_(id)) throw new Error('이미 가입된 메일 주소예요. 로그인하거나 삼묘상점에 문의해 주세요');
    if (accRows_().length >= 500) throw new Error('가입 신청이 너무 많아요. 삼묘상점에 문의해 주세요');
    const url = saveCert_(id, p.company, req.cert);
    const salt = salt_();
    const sh = accSheet_();
    sh.appendRow(newRow_(id, ACC_LABEL.pending, '', salt, hash_(salt, pw), '', url, ''));
    writeProfile_(sh, sh.getLastRow(), p);
    sh.getRange(sh.getLastRow(), AC.agreed).setValue(new Date());
    sh.getRange(sh.getLastRow(), AC.country).setValue(country);
    sc.put('signups', String(sn + 1), 3600);
    return { id: id, company: p.company, status: 'pending' };
  } finally { lock.releaseLock(); }
}
function newRow_(id, status, approvedAt, salt, hash, grade, cert, mustChange) {
  const row = [];
  for (let i = 0; i < ACC_HEADERS.length; i++) row.push('');
  row[AC.id - 1] = text_(id); row[AC.status - 1] = status; row[AC.at - 1] = new Date(); row[AC.approvedAt - 1] = approvedAt;
  row[AC.salt - 1] = salt; row[AC.hash - 1] = hash; row[AC.grade - 1] = grade ? text_(grade) : '';
  row[AC.cert - 1] = cert || ''; row[AC.mustChange - 1] = mustChange || '';
  return row;
}

function login_(loginId, pw) {
  const id = clean_(loginId, 100).toLowerCase();
  const cache = CacheService.getScriptCache(), fk = 'fail:' + id;
  const fails = Number(cache.get(fk) || 0);
  if (fails >= 5) throw new Error('비밀번호를 여러 번 틀렸어요. 10분 뒤에 다시 시도해 주세요');
  const a = findAcc_(id);
  if (!a || !a.hash || hash_(a.salt, String(pw || '')) !== a.hash) {
    cache.put(fk, String(fails + 1), 600);
    throw new Error('메일 주소나 비밀번호가 맞지 않아요');
  }
  cache.remove(fk);
  if (a.status === 'pending') throw new Error('아직 가입 승인 전이에요. 삼묘상점에서 승인하면 로그인할 수 있어요' + (a.country === '대만' ? ' · 帳號審核中，核准後即可登入' : ''));
  if (a.status === 'stopped') throw new Error('이용이 멈춘 계정이에요. 삼묘상점에 문의해 주세요');
  seen_(a);
  const props = PropertiesService.getScriptProperties();
  cleanTokens_(props);
  const token = Utilities.getUuid() + Utilities.getUuid().replace(/-/g, '');
  props.setProperty('tok:' + token, JSON.stringify({ id: a.id, exp: Date.now() + TOKEN_DAYS * 86400000 }));
  return Object.assign({ token: token, account: pub_(a) }, shop_(a));
}

function cleanTokens_(props) {
  const all = props.getProperties(), now = Date.now();
  Object.keys(all).forEach(function (k) {
    if (k.indexOf('tok:') !== 0 && k.indexOf('stok:') !== 0) return;
    try { if (JSON.parse(all[k]).exp < now) props.deleteProperty(k); } catch (e) { props.deleteProperty(k); }
  });
}

/** 로그인 토큰 → 승인된 거래처 (아니면 오류) */
function session_(token) {
  const raw = token ? prop_('tok:' + String(token)) : null;
  let t = null;
  try { t = raw && JSON.parse(raw); } catch (e) {}
  if (!t || t.exp < Date.now()) throw new Error('로그인이 필요해요');
  const a = findAcc_(t.id);
  if (!a || a.status !== 'approved') throw new Error('로그인이 필요해요');
  return a;
}

/** 거래처: 내 정보 고치기 (사업자등록증을 새로 올리면 바꿔요) */
function updateProfile_(acc, profile, cert) {
  const p = cleanProfile_(profile, acc.country);
  const blank = required_(acc.country).filter(function (k) { return k in p && !p[k]; }).map(function (k) { return PROFILE[k][2]; });
  if (blank.length) throw new Error(blank.join(', ') + '을(를) 비워 둘 수 없어요');
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const sh = accSheet_();
    writeProfile_(sh, acc.row, p);
    if (cert && cert.data) sh.getRange(acc.row, AC.cert).setValue(saveCert_(acc.id, p.company || acc.company, cert));
    SpreadsheetApp.flush();
  } finally { lock.releaseLock(); }
  return pub_(findAcc_(acc.id));
}
/** 이 거래처의 로그인을 모두 끊어요 (keep: 지금 쓰는 기기의 토큰은 남겨요) */
function dropTokens_(id, keep) {
  const props = PropertiesService.getScriptProperties(), all = props.getProperties();
  Object.keys(all).forEach(function (k) {
    if (k.indexOf('tok:') !== 0 || k === 'tok:' + keep) return;
    try { if (JSON.parse(all[k]).id === id) props.deleteProperty(k); } catch (e) {}
  });
}

/** 거래처: 비밀번호 바꾸기 (지금 비밀번호 확인) */
function changePassword_(acc, current, next, token) {
  if (hash_(acc.salt, String(current || '')) !== acc.hash) throw new Error('지금 비밀번호가 맞지 않아요');
  next = String(next || '');
  checkPw_(next);
  if (next === String(current)) throw new Error('지금과 다른 비밀번호로 정해 주세요');
  const salt = salt_();
  const sh = accSheet_();
  sh.getRange(acc.row, AC.salt, 1, 2).setValues([[salt, hash_(salt, next)]]);
  sh.getRange(acc.row, AC.mustChange).setValue('');
  SpreadsheetApp.flush();
  dropTokens_(acc.id, token);   // 자동 로그인으로 남아 있던 다른 기기는 로그아웃
  return pub_(findAcc_(acc.id));
}
/** 개인정보 수집·이용 동의 (이미 가입한 거래처는 다음 로그인 때 한 번 동의해요) — 동의한 시각을 남겨요 */
function agree_(acc) {
  if (!acc.agreed) { accSheet_().getRange(acc.row, AC.agreed).setValue(new Date()); SpreadsheetApp.flush(); }
  return pub_(findAcc_(acc.id));
}

/** 관리자: 거래처 미리 등록 (바로 승인 · 임시 비밀번호) → { account, password } */
function createAccount_(profile, grade, cert, password) {
  const country = country_(profile && profile.country);
  const p = cleanProfile_(profile, country);
  const id = email_(profile && profile.email);
  if (!p.company) throw new Error('상호를 넣어 주세요');
  const g = grades_().filter(function (x) { return x.name === String(grade || ''); })[0] || defaultGrade_();
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    if (findAcc_(id)) throw new Error('이미 등록된 메일 주소예요');
    const url = cert && cert.data ? saveCert_(id, p.company, cert) : '';
    const pw = password ? initPw_(password) : tempPw_(), salt = salt_();
    const sh = accSheet_();
    sh.appendRow(newRow_(id, ACC_LABEL.approved, new Date(), salt, hash_(salt, pw), g.name, url, '임시 비밀번호'));
    const row = sh.getLastRow();
    writeProfile_(sh, row, p);
    writeBill_(sh, row, profile && profile.bill);
    sh.getRange(row, AC.country).setValue(country);
    if (profile && profile.memo) sh.getRange(row, AC.memo).setValue(text_(clean_(profile.memo, 200)));
    SpreadsheetApp.flush();
    return { account: pub_(findAcc_(id), true), password: pw };
  } finally { lock.releaseLock(); }
}
/** 관리자: 거래처 정보 고치기 */
function adminUpdate_(id, profile, cert) {
  const a = findAcc_(id);
  if (!a) throw new Error('거래처를 찾지 못했어요');
  const country = profile && 'country' in profile ? country_(profile.country) : a.country;
  const p = cleanProfile_(profile, country);
  if ('company' in p && !p.company) throw new Error('상호는 비워 둘 수 없어요');
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const sh = accSheet_();
    writeProfile_(sh, a.row, p);
    writeBill_(sh, a.row, profile && profile.bill);
    if (country !== a.country) sh.getRange(a.row, AC.country).setValue(country);
    if (profile && 'memo' in profile) sh.getRange(a.row, AC.memo).setValue(text_(clean_(profile.memo, 200)));
    if (cert && cert.data) sh.getRange(a.row, AC.cert).setValue(saveCert_(a.id, p.company || a.company, cert));
    SpreadsheetApp.flush();
  } finally { lock.releaseLock(); }
  return pub_(findAcc_(id), true);
}

function setAccount_(id, status) {
  if (!ACC_LABEL[status]) throw new Error('알 수 없는 상태예요');
  const a = findAcc_(id);
  if (!a) throw new Error('거래처를 찾지 못했어요');
  const sh = accSheet_();
  sh.getRange(a.row, AC.status).setValue(ACC_LABEL[status]);
  if (status === 'approved' && !a.approvedAt) sh.getRange(a.row, AC.approvedAt).setValue(new Date());
  // 승인할 때 등급이 비어 있으면 신규 가입 기본 등급을 적어 둬요 (기본 등급을 나중에 바꿔도 그대로)
  if (status === 'approved' && !a.grade) sh.getRange(a.row, AC.grade).setValue(text_(defaultGrade_().name));
  SpreadsheetApp.flush();
  return pub_(findAcc_(id), true);
}

/** 임시 비밀번호 → 거래처가 다음에 로그인하면 바꾸게 해요 */
function resetPassword_(id) {
  const a = findAcc_(id);
  if (!a) throw new Error('거래처를 찾지 못했어요');
  const pw = tempPw_(), salt = salt_();
  const sh = accSheet_();
  sh.getRange(a.row, AC.salt, 1, 2).setValues([[salt, hash_(salt, pw)]]);
  sh.getRange(a.row, AC.mustChange).setValue('임시 비밀번호');
  dropTokens_(a.id);   // 자동 로그인으로 남아 있던 기기는 모두 로그아웃
  return pw;
}

/** 처음 한 번 편집기에서 실행해 구글 드라이브 권한을 허용해요 (사업자등록증 저장용) */
function 드라이브권한확인() {
  const f = DriveApp.getRootFolder();
  Logger.log('드라이브 권한 OK: ' + f.getName());
}

// ---------- 발주 기록 ----------
function sheet_() {
  const ss = book_();
  let sh = ss.getSheetByName(ORDER_SHEET);
  if (!sh) {
    sh = ss.insertSheet(ORDER_SHEET, 0);
    sh.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS])
      .setFontWeight('bold').setBackground('#1E4D76').setFontColor('#FFFFFF');
    sh.setFrozenRows(1);
    sh.setColumnWidths(1, HEADERS.length, 110);
    sh.setColumnWidth(COL.company, 160);
    sh.setColumnWidth(COL.json, 120);
    sh.getRange('B:B').setNumberFormat('yyyy-mm-dd hh:mm');
    sh.getRange('J:J').setNumberFormat('yyyy-mm-dd hh:mm');
    sh.getRange('I:I').setNumberFormat('#,##0"원"');
  }
  // 예전에 만든 시트에도 '수정' 열 머리글을 붙여요
  if (!sh.getRange(1, COL.edit).getValue()) {
    sh.getRange(1, COL.edit).setValue(HEADERS[COL.edit - 1])
      .setFontWeight('bold').setBackground('#1E4D76').setFontColor('#FFFFFF');
  }
  return sh;
}

function checkOrder_(o) {
  if (!o || typeof o !== 'object' || !o.customer || !Array.isArray(o.groups) || !o.groups.length) throw new Error('주문 내용이 비어 있어요');
  const lines = o.groups.reduce(function (a, g) { return a + ((g && g.lines) || []).length; }, 0);
  if (lines > 2000) throw new Error('품목이 너무 많아요. 나눠서 발주해 주세요');
}

function saveOrder_(acc, order) {
  checkOrder_(order);
  // 세금계산서 때문에 사업자 정보가 다 있어야 발주할 수 있어요
  if (acc.mustChange) throw new Error('임시 비밀번호를 먼저 바꿔 주세요 (오른쪽 위 내 정보)');
  const miss = missing_(acc);
  if (miss.length) throw new Error('내 정보에서 ' + miss.join(', ') + '을(를) 먼저 넣어 주세요');
  checkVisible_(acc, order);
  reprice_(acc, order);
  checkMoq_(order);
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = sheet_();
    const now = new Date();
    const day = Utilities.formatDate(now, TZ, 'yyMMdd');
    const last = sh.getLastRow();
    const ids = last > 1 ? sh.getRange(2, COL.id, last - 1, 1).getValues().map(function (r) { return String(r[0]); }) : [];
    // 삭제한 발주의 번호도 다시 쓰지 않아요 (삼묘오피스 출고 기록이 발주번호로 구분돼서)
    const tr = book_().getSheetByName(TRASH_SHEET), tl = tr ? tr.getLastRow() : 0;
    if (tl > 1) tr.getRange(2, COL.id, tl - 1, 1).getValues().forEach(function (r) { ids.push(String(r[0])); });
    const n = ids.filter(function (id) { return id.indexOf(day + '-') === 0; })
      .reduce(function (m, id) { return Math.max(m, parseInt(id.slice(day.length + 1), 10) || 0); }, 0) + 1;
    const id = day + '-' + ('00' + n).slice(-3);

    // 업체명은 가입한 계정 기준으로 고정
    const customer = Object.assign({}, order.customer, { company: acc.company });
    const o = Object.assign({}, order, { id: id, createdAt: now.toISOString(), status: 'new', confirmedAt: '', accountId: acc.id, customer: customer });
    const json = JSON.stringify(o);
    if (json.length > 49000) throw new Error('주문 내용이 너무 길어요. 나눠서 발주해 주세요');
    const t = o.totals || {};
    sh.appendRow([
      text_(id), now, STATUS_LABEL.new,
      text_(customer.company), text_(customer.person), text_(customer.phone),
      Number(t.kinds) || 0, Number(t.qty) || 0, Number(t.amount) || 0, '', long_(json), text_(acc.id),
    ]);
    deleteDraft_(acc);
    return o;
  } finally {
    lock.releaseLock();
  }
}

// ---------- 임시 저장 (거래처별 한 줄, 숨긴 시트) ----------
function draftSheet_() {
  const ss = book_();
  let sh = ss.getSheetByName(DRAFT_SHEET);
  if (!sh) {
    sh = ss.insertSheet(DRAFT_SHEET);
    sh.getRange(1, 1, 1, 3).setValues([['거래처 아이디', '저장일시', '데이터 (수정하지 마세요)']]).setFontWeight('bold');
    sh.setFrozenRows(1);
    sh.hideSheet();
  }
  return sh;
}
function draftRow_(sh, id) {
  const last = sh.getLastRow();
  if (last < 2) return 0;
  const ids = sh.getRange(2, 1, last - 1, 1).getValues();
  for (let i = 0; i < ids.length; i++) if (String(ids[i][0]) === id) return i + 2;
  return 0;
}
function saveDraft_(acc, draft) {
  if (!draft || typeof draft !== 'object' || typeof draft.cart !== 'object') throw new Error('저장할 내용이 없어요');
  const json = JSON.stringify({ cart: draft.cart, form: draft.form || {} });
  if (json.length > 45000) throw new Error('임시 저장 내용이 너무 길어요');
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = draftSheet_(), now = new Date();
    const row = draftRow_(sh, acc.id);
    if (row) sh.getRange(row, 2, 1, 2).setValues([[now, long_(json)]]);
    else sh.appendRow([text_(acc.id), now, long_(json)]);
    return now.toISOString();
  } finally { lock.releaseLock(); }
}
function getDraft_(acc) {
  const sh = draftSheet_(), row = draftRow_(sh, acc.id);
  if (!row) return null;
  const v = sh.getRange(row, 2, 1, 2).getValues()[0];
  try {
    const d = JSON.parse(v[1]);
    d.savedAt = v[0] instanceof Date ? v[0].toISOString() : '';
    return d;
  } catch (e) { return null; }
}
function deleteDraft_(acc) {
  const sh = draftSheet_(), row = draftRow_(sh, acc.id);
  if (row) sh.deleteRow(row);
}

function rows_() {
  const sh = sheet_();
  const last = sh.getLastRow();
  if (last < 2) return [];
  return sh.getRange(2, 1, last - 1, HEADERS.length).getValues().map(function (r, i) {
    return { row: i + 2, values: r };
  });
}

function toOrder_(r) {
  let o;
  try { o = JSON.parse(r.values[COL.json - 1]); } catch (e) { return null; }
  delete o.ships;   // 출고 기록은 '출고 기록' 탭에서만 읽어요
  // 시트에서 '상태'를 직접 고쳐도 반영되게 시트 값을 우선합니다
  const label = String(r.values[COL.status - 1]);
  o.status = label === STATUS_LABEL.shipped ? 'shipped' : label === STATUS_LABEL.confirmed ? 'confirmed' : 'new';
  const c = r.values[COL.confirmedAt - 1];
  o.confirmedAt = c instanceof Date ? c.toISOString() : '';
  o.accountId = String(r.values[COL.account - 1] || o.accountId || '');
  freshNames_(o); freshNames_(o.request);
  return o;
}
/** 주문서의 상품명은 늘 지금 이름으로 보여요 (SKU 기준). 목록에서 없어진 상품은 주문 때 이름 그대로. 수량 · 금액은 바꾸지 않아요 */
function freshNames_(x) {
  if (!x || !Array.isArray(x.groups)) return;
  const nm = names_();
  x.groups.forEach(function (g) { ((g && g.lines) || []).forEach(function (l) {
    const n = l && Object.prototype.hasOwnProperty.call(nm, l.sku) ? nm[l.sku] : null; if (n && n[0]) l.name = n[0];
  }); });
}

function listOrders_() {
  return rows_().map(toOrder_).filter(Boolean);
}

function setStatus_(id, status, close) {
  if (!STATUS_LABEL[status]) throw new Error('알 수 없는 상태예요');
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const r = findRow_(id);
    if (!r) throw new Error('발주를 찾지 못했어요');
    const list = ships_()[String(id)] || [];
    if (list.length && status === 'new') throw new Error('출고를 등록한 발주는 확인 전으로 되돌릴 수 없어요');
    // 나눠서 출고하는 발주를 남은 수량이 있는 채로 끝내는 건 화면에서 한 번 더 확인했을 때만
    if (list.length && status === 'shipped' && !close && !allShipped_(toOrder_(r), list)) throw new Error('아직 남은 수량이 있어요. 화면을 새로고침한 뒤 다시 해 주세요');
    return writeStatus_(sheet_(), r, status);
  } finally { lock.releaseLock(); }
}
function writeStatus_(sh, r, status) {
  const at = status === 'new' ? '' : new Date();   // 확인·발송한 시각
  sh.getRange(r.row, COL.status).setValue(STATUS_LABEL[status]);
  sh.getRange(r.row, COL.confirmedAt).setValue(at);
  SpreadsheetApp.flush();
  r.values[COL.status - 1] = STATUS_LABEL[status];
  r.values[COL.confirmedAt - 1] = at;
  return toOrder_(r);
}

// ---------- 나눠서 출고 (1차 · 2차 …) ----------
// '출고 기록' 탭 한 줄 = 출고 한 번. 출고일 · 운송장은 시트에서 직접 고쳐도 화면에 보여요 (운송장은 한 줄에 하나).
// 재고는 삼묘오피스가 차수마다 따로 빼요 (입출고 기록 키 ext:발주번호/차수|SKU).
const SHIP_SHEET = '출고 기록';
const SHIP_HEADERS = ['발주번호', '차수', '출고일', '운송장 번호', '종 수', '수량', '업체명', '등록일시', '등록한 사람', '출고 데이터 (수정하지 마세요)'];
let SHIPS_ = null;
function shipSheet_() {
  const ss = book_();
  let sh = ss.getSheetByName(SHIP_SHEET);
  if (!sh) {
    sh = ss.insertSheet(SHIP_SHEET);
    sh.getRange(1, 1, 1, SHIP_HEADERS.length).setValues([SHIP_HEADERS]).setFontWeight('bold').setBackground('#1E4D76').setFontColor('#FFFFFF');
    sh.setFrozenRows(1);
    sh.setColumnWidths(1, SHIP_HEADERS.length, 100);
    sh.setColumnWidth(4, 200);
    sh.getRange('H:H').setNumberFormat('yyyy-mm-dd hh:mm');
  }
  return sh;
}
/** { 발주번호: [{ n(차수), at(출고일), tracks[], lines{SKU: 수량}, by, rev, row }] } */
function ships_() {
  if (SHIPS_) return SHIPS_;
  const out = {}, sh = book_().getSheetByName(SHIP_SHEET), last = sh ? sh.getLastRow() : 0;
  if (last > 1) sh.getRange(2, 1, last - 1, SHIP_HEADERS.length).getValues().forEach(function (v, i) {
    const id = String(v[0] || '').trim(), n = Number(v[1]);
    let d; try { d = JSON.parse(v[9]); } catch (e) { return; }
    if (!id || !(n >= 1) || !d || !d.lines) return;
    (out[id] = out[id] || []).push({
      n: n, at: v[2] instanceof Date ? Utilities.formatDate(v[2], TZ, 'yyyy-MM-dd') : String(v[2] || ''),
      tracks: String(v[3] || '').split('\n').map(function (t) { return t.trim(); }).filter(Boolean),
      lines: d.lines, by: String(v[8] || ''), rev: String(d.rev || ''), row: i + 2,
    });
  });
  Object.keys(out).forEach(function (k) { out[k].sort(function (a, b) { return a.n - b.n; }); });
  return (SHIPS_ = out);
}
/** 주문에 출고 기록을 붙여요 (등록한 사람은 관리자 화면에만) */
function withShips_(o, admin) {
  if (o && admin) o = Object.assign({}, o, { issued: issuedOf_(o.id) });   // 발행 체크는 관리자 화면에만
  const list = o && ships_()[String(o.id)];
  if (!list || !list.length) return o;
  return Object.assign({}, o, { ships: list.map(function (s) {
    const x = { n: s.n, at: s.at, tracks: s.tracks, lines: s.lines };
    if (admin) { x.by = s.by; x.rev = s.rev; }
    return x;
  }) });
}
function orderQty_(o) {
  const q = {};
  ((o && o.groups) || []).forEach(function (g) { ((g && g.lines) || []).forEach(function (l) { q[l.sku] = (q[l.sku] || 0) + (Number(l.qty) || 0); }); });
  return q;
}
function shippedQty_(list, skip) {
  const q = {};
  list.forEach(function (s) { if (s.n !== skip) Object.keys(s.lines).forEach(function (k) { q[k] = (q[k] || 0) + (Number(s.lines[k]) || 0); }); });
  return q;
}
function allShipped_(o, list) {
  const want = orderQty_(o), sent = shippedQty_(list);
  return list.length > 0 && Object.keys(want).every(function (k) { return (sent[k] || 0) >= want[k]; });
}
function noneShipped_(id) {
  const sent = shippedQty_(ships_()[String(id)] || []);
  return !Object.keys(sent).some(function (k) { return sent[k] > 0; });
}
/** 발주 수량을 이미 출고한 수량보다 적게 바꾸지 못하게 */
function checkShipped_(id, order) {
  const want = orderQty_(order), sent = shippedQty_(ships_()[String(id)] || []);
  if (Object.keys(sent).some(function (k) { return sent[k] > (want[k] || 0); })) throw new Error('이미 출고한 수량보다 적게 바꿀 수 없어요');
}
/** 모두 나가면 '발송 완료', 다 나갔던 발주를 줄이면 다시 '확인 완료' */
function settle_(sh, r, wasFull) {
  const o = toOrder_(r), full = allShipped_(o, ships_()[String(o.id)] || []);
  if (full && o.status !== 'shipped') return writeStatus_(sh, r, 'shipped');
  if (!full && ((wasFull && o.status === 'shipped') || o.status === 'new')) return writeStatus_(sh, r, 'confirmed');
  return o;
}
function saveShip_(req) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = sheet_(), r = findRow_(req.id), cur = r && toOrder_(r);
    if (!cur) throw new Error('발주를 찾지 못했어요');
    const id = String(cur.id), list = ships_()[id] || [], n = Number(req.n);
    if (cur.status === 'shipped' && !list.length) throw new Error('이미 한 번에 발송 완료한 발주예요');
    const old = list.filter(function (s) { return s.n === n; })[0];
    const next = list.length ? list[list.length - 1].n + 1 : 1;
    if (req.isNew ? n !== next : !old || old.rev !== String(req.rev || '')) throw new Error('다른 사람이 먼저 출고를 고쳤어요. 새로고침한 뒤 다시 해 주세요');
    const at = String(req.at || '');
    if (!/^20\d\d-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(at)) throw new Error('출고일을 골라 주세요');
    const tracks = (Array.isArray(req.tracks) ? req.tracks : []).map(function (t) { return clean_(String(t == null ? '' : t).replace(/\s+/g, ' '), 60); }).filter(Boolean);
    if (tracks.length > 30) throw new Error('운송장은 30개까지 넣을 수 있어요');
    const want = orderQty_(cur), sent = shippedQty_(list, n), lines = {};
    let kinds = 0, qty = 0;
    Object.keys(req.lines || {}).forEach(function (k) {
      const q = Number(req.lines[k]);
      if (q === 0) return;
      if (!(Number.isInteger(q) && q > 0) || !Object.prototype.hasOwnProperty.call(want, k)) throw new Error('출고 수량을 다시 확인해 주세요 (' + clean_(k, 30) + ')');
      if (q + (sent[k] || 0) > want[k]) throw new Error('주문 수량보다 많이 출고할 수 없어요 (' + clean_(k, 30) + ')');
      lines[k] = q; kinds++; qty += q;
    });
    // 잘못 나간 출고는 모두 0으로 고칠 수 있어요 (차수는 남고 수량만 0). 새 출고는 한 상품이라도 있어야 해요
    if (!kinds && !old) throw new Error('출고할 수량을 한 상품이라도 넣어 주세요');
    const wasFull = allShipped_(cur, list), now = new Date();
    const row = [text_(id), n, text_(at), text_(tracks.join('\n')), kinds, qty, text_(cur.customer && cur.customer.company), now,
      text_(STAFF_ ? STAFF_.name || STAFF_.id : '사장님'), long_(JSON.stringify({ rev: Utilities.getUuid().slice(0, 8), lines: lines }))];
    const ss = shipSheet_();
    if (old) ss.getRange(old.row, 1, 1, row.length).setValues([row]); else ss.appendRow(row);
    SpreadsheetApp.flush();
    SHIPS_ = null;
    // 나간 것이 하나도 없게 됐으면 (남은 수량 없이 끝낸 발주도) 다시 확인 완료로
    return settle_(sh, r, wasFull || noneShipped_(id));
  } finally { lock.releaseLock(); }
}
/** 출고 취소: 기록을 아예 지워요. 재고 기록이 차수로 맞춰져 있어서 다른 차수의 번호는 바꾸지 않아요 */
function removeShip_(id, n, rev) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = sheet_(), r = findRow_(id), cur = r && toOrder_(r);
    if (!cur) throw new Error('발주를 찾지 못했어요');
    const list = ships_()[String(cur.id)] || [], s = list.filter(function (x) { return x.n === Number(n); })[0];
    if (!s) throw new Error('이미 취소한 출고예요. 새로고침해 주세요');
    if (s.rev !== String(rev || '')) throw new Error('다른 사람이 먼저 출고를 고쳤어요. 새로고침한 뒤 다시 해 주세요');
    const wasFull = allShipped_(cur, list);
    shipSheet_().deleteRow(s.row);
    SpreadsheetApp.flush();
    SHIPS_ = null;
    // 하나 남은 출고를 지우면 (남은 수량 없이 끝낸 발주도) 다시 확인 완료로
    return settle_(sh, r, wasFull || noneShipped_(cur.id));
  } finally { lock.releaseLock(); }
}

// ---------- 발주 삭제 (숨긴 '삭제된 발주' 시트로 옮겨요) ----------
function trashSheet_() {
  const ss = book_();
  let sh = ss.getSheetByName(TRASH_SHEET);
  if (!sh) {
    sh = ss.insertSheet(TRASH_SHEET);
    sh.getRange(1, 1, 1, HEADERS.length + 1).setValues([HEADERS.concat(['삭제일시'])]).setFontWeight('bold');
    sh.setFrozenRows(1);
    sh.hideSheet();
  }
  return sh;
}
function deleteOrder_(id) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = sheet_(), r = findRow_(id);
    if (!r) throw new Error('발주를 찾지 못했어요 (이미 삭제됐을 수 있어요)');
    trashSheet_().appendRow(r.values.map(function (v) { return typeof v === 'string' ? long_(v) : v; }).concat([new Date()]));
    sh.deleteRow(r.row);
    SpreadsheetApp.flush();
  } finally { lock.releaseLock(); }
}

// ---------- 수정 · 수정 요청 ----------
function findRow_(id) {
  return rows_().filter(function (x) { return String(x.values[COL.id - 1]) === String(id); })[0];
}

// 발주 내용(상품 · 주문 정보 · 합계)만 바꾼 새 주문
function withContent_(o, src, company) {
  return Object.assign({}, o, {
    groups: src.groups, totals: src.totals, rate: src.rate || o.rate, fx: src.fx,
    customer: Object.assign({}, src.customer, { company: company }),
  });
}

function writeOrder_(sh, r, o, editNote) {
  const json = JSON.stringify(o);
  if (json.length > 49000) throw new Error('주문 내용이 너무 길어요. 나눠서 발주해 주세요');
  const t = o.totals || {}, c = o.customer || {};
  sh.getRange(r.row, COL.person, 1, 6).setValues([[text_(c.person), text_(c.phone), Number(t.kinds) || 0, Number(t.qty) || 0, Number(t.amount) || 0, r.values[COL.confirmedAt - 1]]]);
  sh.getRange(r.row, COL.json).setValue(long_(json));
  sh.getRange(r.row, COL.edit).setValue(editNote);
  SpreadsheetApp.flush();
  r.values[COL.json - 1] = json;
  r.values[COL.edit - 1] = editNote;
  return toOrder_(r);
}

function stamp_(d) { return Utilities.formatDate(d, TZ, 'MM/dd HH:mm'); }

/** 거래처가 발주를 고쳐요: 확인 전 → 바로 수정 / 확인 완료 → 수정 요청 */
function editOrder_(acc, id, order) {
  checkOrder_(order);
  checkVisible_(acc, order);
  reprice_(acc, order);
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = sheet_(), r = findRow_(id);
    const cur = r && toOrder_(r);
    if (!cur || cur.accountId !== acc.id) throw new Error('발주를 찾지 못했어요');
    if (cur.status === 'shipped') throw new Error('이미 발송된 발주는 고칠 수 없어요. 삼묘상점에 문의해 주세요');
    checkMoq_(order, [cur, cur.request]);
    checkShipped_(id, order);
    const now = new Date();
    if (cur.status === 'new') {
      const o = withContent_(cur, order, acc.company);
      o.editedAt = now.toISOString();
      o.editCount = (Number(cur.editCount) || 0) + 1;
      delete o.request;
      return { mode: 'edited', order: writeOrder_(sh, r, o, '수정됨 ' + stamp_(now)) };
    }
    const o = Object.assign({}, cur, {
      request: { at: now.toISOString(), groups: order.groups, totals: order.totals, rate: order.rate, fx: order.fx, customer: Object.assign({}, order.customer, { company: acc.company }) },
    });
    delete o.requestResult;
    return { mode: 'requested', order: writeOrder_(sh, r, o, '수정 요청 ' + stamp_(now)) };
  } finally { lock.releaseLock(); }
}

/** 관리자: 수정 요청 반영(accept) / 거절 */
function resolveRequest_(id, accept) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = sheet_(), r = findRow_(id);
    const cur = r && toOrder_(r);
    if (!cur) throw new Error('발주를 찾지 못했어요');
    if (!cur.request) throw new Error('수정 요청이 없어요');
    const now = new Date();
    let o;
    if (accept) {
      checkShipped_(id, cur.request);
      o = withContent_(cur, cur.request, cur.customer.company);
      o.editedAt = now.toISOString();
      o.editCount = (Number(cur.editCount) || 0) + 1;
    } else {
      o = Object.assign({}, cur);
    }
    o.requestResult = { result: accept ? 'accepted' : 'rejected', at: now.toISOString(), requestedAt: cur.request.at };
    delete o.request;
    const wasFull = allShipped_(cur, ships_()[String(id)] || []);
    const saved = writeOrder_(sh, r, o, (accept ? '요청 반영 ' : '요청 거절 ') + stamp_(now));
    return accept && ships_()[String(id)] ? settle_(sh, r, wasFull) : saved;
  } finally { lock.releaseLock(); }
}
