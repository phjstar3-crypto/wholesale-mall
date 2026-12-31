// 거래처 로그인 화면 — 가입 신청 → 삼묘상점 승인 → 자기 아이디·비밀번호로 로그인
// 로그인하면 구글 시트(Apps Script)가 로그인 토큰과 상품 데이터 열쇠를 줘요.
// 열쇠로 data/locked.js 를 풀어 window.PRODUCTS_RAW 등에 넣고, data-next 의 스크립트를 차례로 불러옵니다.
// 자동 로그인을 켜면 이 기기에서 최대 30일 동안 로그인이 유지되고, 끄면 창(탭)을 닫을 때 로그아웃돼요.
// 계정이 정지되면 바로 로그인 화면으로 돌아가요.
(function () {
  "use strict";
  const me = document.currentScript;
  const NEXT = (me.dataset.next || "").split(/\s+/).filter(Boolean);
  const NEEDS_DATA = me.dataset.decrypt !== "no";
  const STORE = "samyo-session";
  const AUTO = "samyo-auto";            // 자동 로그인을 켠 기기의 로그인 정보
  const AUTO_PICK = "samyo-auto-pick";  // 마지막에 고른 자동 로그인 켬/끔
  const ENDPOINT = String((window.ORDER_CONFIG || {}).appsScriptUrl || "").trim();
  const L = window.LOCKED_DATA;

  const b64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // 개인정보 수집·이용 안내 (가입 신청 · 기존 거래처 동의 화면). 자세한 내용은 privacy.html
  const CONSENT_BOX = `<div style="border:1px solid #d9d4cc;border-radius:10px;padding:10px 12px;background:#faf8f5;font-size:13px;line-height:1.7;max-height:190px;overflow:auto;text-align:left">
    <b>수집 항목</b> 메일 주소(아이디), 비밀번호(암호화), 국가, 상호, 담당자(발주 · 정산)와 연락처, 사업자등록번호, 대표자명, 업태·종목, 주소, 세금계산서 메일, 사업자등록증 사본<br>
    <b>수집·이용 목적</b> 도매 거래처 확인과 가입 승인, 발주 접수·배송, 거래명세서·세금계산서 발행, 거래 관련 연락<br>
    <b>보유 기간</b> 거래를 끝내거나 탈퇴를 요청할 때까지. 단, 세법·전자상거래법에 따라 거래 기록은 5년 보관<br>
    <b>보관 위치</b> 구글(Google LLC) 클라우드 서버에 보관해요(국외 이전 포함)<br>
    동의하지 않을 수 있지만, 동의하지 않으면 도매몰 가입과 발주를 할 수 없어요.
    <a href="privacy.html" target="_blank" rel="noopener">개인정보 처리방침 전체 보기</a></div>`;

  // ---- 해외 가입 화면 문구: 영어(기본) · 중국어 번체/간체 · 일본어. 나라별 언어는 config.js 의 lang ----
  const box4 = (rows, no, link) => `<div style="border:1px solid #d9d4cc;border-radius:10px;padding:10px 12px;background:#faf8f5;font-size:13px;line-height:1.7;max-height:190px;overflow:auto;text-align:left">
    ${rows.map(([h, x]) => `<b>${h}</b> ${x}<br>`).join("\n    ")}
    ${no} <a href="privacy.html" target="_blank" rel="noopener">${link}</a></div>`;
  const TEXT = {
    en: {
      lang: "en", title: "SAMMYO STORE Wholesale", lead: "Send your application and we will review it.<br>You can sign in and order once it is approved.",
      country: "Country / Region", choose: "Select your country / region", email: "Email (login ID)", pw: "Password", pw2: "Confirm password", pwNote: "At least 6 characters. Stored encrypted.",
      biz: "Business information", consent: "Consent to collection and use of personal information", agree: "(Required) I agree to the collection and use of my personal information",
      go: "Sign up", sending: "Sending…", have: "Already approved?", login: "Sign in", back: "Back to sign in",
      need: (x) => `Please fill in: ${x}`, badMail: "Please enter a valid email address.", shortPw: "Password must be at least 6 characters.", diffPw: "The passwords do not match.", mustAgree: "Please agree to the collection and use of personal information.",
      dup: "This email is already registered. Please sign in or contact SAMMYO STORE.", busy: "There are too many applications right now. Please try again in an hour.", fileType: "Please upload an image (JPG · PNG) or a PDF.", fileBig: "The file is too large (8 MB max).", net: "Could not connect to the server. Please check your internet connection.", fail: "Your application could not be sent. Please try again later.",
      done: (m) => `<b>Your application has been sent.</b><br>Once it is approved, you can sign in with <b>${m}</b> and the password you chose.`,
      box: box4([["Information collected", "Email (login ID), password (encrypted), country/region, company name, contact person, phone, business registration No., address, representative (optional), business registration document (optional)"],
        ["Purpose", "Verifying wholesale customers and approving applications, processing orders and shipping, issuing transaction statements, business communication"],
        ["Retention", "Until trading ends or you ask us to delete your account. Transaction records are kept for 5 years as required by Korean law"],
        ["Storage", "Google LLC cloud servers (includes transfer abroad)"]], "You may decline, but you will then be unable to sign up or place orders.", "Full privacy policy (Korean)"),
    },
    "zh-Hant": {
      lang: "zh-Hant", title: "SAMMYO STORE 批發會員", lead: "送出申請後，我們將進行審核。<br>審核通過後即可登入訂購。",
      country: "國家/地區", choose: "請選擇國家/地區", email: "電子郵件(登入帳號)", pw: "密碼", pw2: "確認密碼", pwNote: "至少 6 個字元，密碼會加密儲存。",
      biz: "公司資料", consent: "個人資料蒐集與使用同意", agree: "(必填) 我同意上述個人資料蒐集與使用",
      go: "申請加入", sending: "傳送中…", have: "已通過審核？", login: "登入", back: "返回登入",
      need: (x) => `請填寫：${x}`, badMail: "請輸入正確的電子郵件。", shortPw: "密碼至少需要 6 個字元。", diffPw: "兩次輸入的密碼不一致。", mustAgree: "請勾選同意個人資料蒐集與使用。",
      dup: "此電子郵件已註冊。請登入或與 SAMMYO STORE 聯絡。", busy: "目前申請人數較多，請於 1 小時後再試。", fileType: "請上傳圖片(JPG · PNG)或 PDF。", fileBig: "檔案太大(上限 8MB)。", net: "無法連線至伺服器，請檢查網路連線。", fail: "申請未能送出，請稍後再試。",
      done: (m) => `<b>已送出加入申請。</b><br>審核通過後，即可使用 <b>${m}</b> 與您設定的密碼登入。`,
      box: box4([["蒐集項目", "電子郵件(登入帳號)、密碼(加密儲存)、國家/地區、公司名稱、聯絡人、聯絡電話、公司登記號碼(統一編號)、地址、負責人(選填)、公司登記證明文件(選填)"],
        ["蒐集與使用目的", "確認批發客戶身分與審核註冊、受理訂單與出貨、開立交易明細、交易相關聯絡"],
        ["保存期間", "至終止交易或要求刪除帳號為止。但依韓國法令，交易紀錄須保存 5 年"],
        ["保存地點", "Google LLC 雲端伺服器(包含跨境傳輸)"]], "您可以不同意，但不同意時將無法註冊及訂購。", "隱私權政策全文(韓文)"),
    },
    "zh-Hans": {
      lang: "zh-Hans", title: "SAMMYO STORE 批发会员", lead: "提交申请后，我们将进行审核。<br>审核通过后即可登录订购。",
      country: "国家/地区", choose: "请选择国家/地区", email: "电子邮箱(登录账号)", pw: "密码", pw2: "确认密码", pwNote: "至少 6 个字符，密码会加密保存。",
      biz: "公司信息", consent: "个人信息收集与使用同意", agree: "(必填) 我同意上述个人信息的收集与使用",
      go: "申请注册", sending: "提交中…", have: "已通过审核？", login: "登录", back: "返回登录",
      need: (x) => `请填写：${x}`, badMail: "请输入正确的电子邮箱。", shortPw: "密码至少需要 6 个字符。", diffPw: "两次输入的密码不一致。", mustAgree: "请勾选同意个人信息的收集与使用。",
      dup: "该邮箱已注册。请登录或联系 SAMMYO STORE。", busy: "当前申请人数较多，请 1 小时后再试。", fileType: "请上传图片(JPG · PNG)或 PDF。", fileBig: "文件太大(上限 8MB)。", net: "无法连接服务器，请检查网络连接。", fail: "申请未能提交，请稍后再试。",
      done: (m) => `<b>已提交注册申请。</b><br>审核通过后，即可使用 <b>${m}</b> 和您设置的密码登录。`,
      box: box4([["收集项目", "电子邮箱(登录账号)、密码(加密保存)、国家/地区、公司名称、联系人、联系电话、统一社会信用代码、地址、负责人(选填)、营业执照(选填)"],
        ["收集与使用目的", "确认批发客户身份与审核注册、受理订单与发货、开具交易明细、交易相关联系"],
        ["保存期限", "至终止交易或要求删除账号为止。但根据韩国法律，交易记录须保存 5 年"],
        ["保存地点", "Google LLC 云服务器(包含跨境传输)"]], "您可以不同意，但不同意时将无法注册及订购。", "隐私政策全文(韩文)"),
    },
    ja: {
      lang: "ja", title: "SAMMYO STORE 卸売会員", lead: "お申し込み後、内容を確認いたします。<br>承認されるとログインして注文できます。",
      country: "国・地域", choose: "国・地域を選択してください", email: "メールアドレス(ログインID)", pw: "パスワード", pw2: "パスワード(確認)", pwNote: "6文字以上。暗号化して保存します。",
      biz: "事業者情報", consent: "個人情報の収集・利用への同意", agree: "(必須) 上記の個人情報の収集・利用に同意します",
      go: "会員登録を申し込む", sending: "送信中…", have: "承認済みの方は", login: "ログイン", back: "ログイン画面へ",
      need: (x) => `入力してください：${x}`, badMail: "正しいメールアドレスを入力してください。", shortPw: "パスワードは6文字以上で入力してください。", diffPw: "パスワードが一致しません。", mustAgree: "個人情報の収集・利用に同意してください。",
      dup: "このメールアドレスは登録済みです。ログインするか、SAMMYO STOREまでお問い合わせください。", busy: "現在お申し込みが集中しています。1時間後にもう一度お試しください。", fileType: "画像(JPG・PNG)またはPDFをアップロードしてください。", fileBig: "ファイルが大きすぎます(8MBまで)。", net: "サーバーに接続できません。インターネット接続を確認してください。", fail: "送信できませんでした。しばらくしてからもう一度お試しください。",
      done: (m) => `<b>お申し込みを受け付けました。</b><br>承認後、<b>${m}</b> と設定したパスワードでログインできます。`,
      box: box4([["収集項目", "メールアドレス(ログインID)、パスワード(暗号化)、国・地域、会社名・店舗名、ご担当者名、電話番号、法人番号または登録番号、住所、代表者名(任意)、事業者証明書類(任意)"],
        ["収集・利用目的", "卸売取引先の確認と登録の承認、注文の受付・配送、取引明細書の発行、取引に関するご連絡"],
        ["保管期間", "取引終了またはアカウント削除のご依頼まで。ただし、韓国の法令により取引記録は5年間保管します"],
        ["保管場所", "Google LLC のクラウドサーバー(国外移転を含む)"]], "同意しないこともできますが、その場合は会員登録と注文ができません。", "プライバシーポリシー全文(韓国語)"),
    },
  };
  const textOf = (country) => TEXT[window.ProfileForm.langOf(country)] || TEXT.en;
  // 화면 언어 (i18n.js). 한국어면 ""
  const I = window.I18N;
  const nowLang = () => (I && I.lang !== "ko" ? I.lang : "");
  const consentBox = (country) => (window.ProfileForm.abroad(country) ? (TEXT[nowLang()] || textOf(country)).box : CONSENT_BOX);

  // ---- 로그인 정보 (다른 스크립트도 씀: window.Session) ----
  const Session = {
    preview: false,
    // 자동 로그인: localStorage(AUTO) 에 남아서 창을 닫아도 유지돼요 (서버 로그인 기간 30일까지)
    // 끄면: sessionStorage 라서 창(탭)을 닫으면 지워지고 로그아웃돼요. 둘 중 한 곳에만 둬요
    get auto() { try { return !sessionStorage.getItem(STORE) && !!localStorage.getItem(AUTO); } catch { return false; } },
    get() { try { return JSON.parse(sessionStorage.getItem(STORE) || localStorage.getItem(AUTO) || "null"); } catch { return null; } },
    set(s, auto = this.auto) {
      const v = JSON.stringify(s);
      if (auto) try { localStorage.setItem(AUTO, v); sessionStorage.removeItem(STORE); return; } catch {}
      try { localStorage.removeItem(AUTO); } catch {}
      try { sessionStorage.setItem(STORE, v); } catch {}
    },
    clear() {
      try { for (const k of [STORE, "samyo-wholesale-cart", "samyo-wholesale-form"]) sessionStorage.removeItem(k); } catch {}
      try { for (const k of [AUTO, "samyo-auto-cart"]) localStorage.removeItem(k); } catch {}
    },
    get token() { return (this.get() || {}).token || ""; },
    get account() { return (this.get() || {}).account || null; },
    async logout() {
      const t = this.token;
      this.clear();
      if (t && ENDPOINT) try { await call("logout", { token: t }); } catch {}
      location.reload();
    },
  };
  window.Session = Session;

  async function call(action, payload) {
    let res;
    try {
      res = await fetch(ENDPOINT, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ action, ...payload }) });
    } catch { throw new Error("서버에 연결하지 못했어요. 인터넷 연결을 확인해 주세요"); }
    let data;
    try { data = await res.json(); } catch { throw new Error("서버 응답을 읽지 못했어요"); }
    if (!data.ok) throw new Error(data.error || "요청을 처리하지 못했어요");
    return data;
  }

  async function decrypt(keyB64) {
    const key = await crypto.subtle.importKey("raw", b64(keyB64), "AES-CBC", false, ["decrypt"]);
    const plain = await crypto.subtle.decrypt({ name: "AES-CBC", iv: b64(L.iv) }, key, b64(L.ct));
    const data = JSON.parse(new TextDecoder().decode(plain));
    if (!data || !Array.isArray(data.products)) throw new Error("bad");
    return data;
  }

  function loadNext(i = 0) {
    if (i >= NEXT.length) return;
    const s = document.createElement("script");
    s.src = NEXT[i];
    s.onload = () => loadNext(i + 1);
    document.body.appendChild(s);
  }
  function accountChip(acc) {
    const nav = document.querySelector(".top-actions");
    if (!nav || !acc) return;
    const wrap = document.createElement("span");
    wrap.className = "acct";
    wrap.innerHTML = `<span class="acct-name">${esc(acc.company)}</span><button type="button" class="ghost acct-me">내 정보${needs(acc) ? `<i class="acct-dot" aria-label="입력할 정보가 있어요"></i>` : ""}</button><button type="button" class="ghost acct-out">로그아웃</button>`;
    wrap.querySelector(".acct-me").addEventListener("click", () => openProfile(false));
    wrap.querySelector(".acct-out").addEventListener("click", () => Session.logout());
    nav.prepend(wrap);
    if (I) I.mount(nav);
    // 개인정보 동의 전(이 기능 전에 가입한 거래처)이면 먼저 동의를 받고,
    // 임시 비밀번호이거나 사업자 정보가 비어 있으면 바로 내 정보를 열어요
    const next = () => { if (needs(Session.account || acc)) openProfile(true); };
    if (acc.agreed === false) setTimeout(() => askConsent(next), 300);
    else if (needs(acc)) setTimeout(() => openProfile(true), 300);
  }
  /* 이미 가입한 거래처: 개인정보 수집·이용 동의를 한 번 받아요. 동의하지 않으면 로그아웃 */
  function askConsent(then) {
    const PF = window.ProfileForm;
    if (!PF) return;
    const far = !nowLang() && PF.abroad((Session.account || {}).country), t = textOf((Session.account || {}).country);
    const d = PF.modal(`<h2>개인정보 수집·이용 동의${far ? `<br>${t.consent}` : ""}</h2>
      <p class="lead">삼묘상점 도매몰을 계속 이용하려면 아래 내용에 동의해 주세요. 한 번만 받아요.</p>
      ${consentBox((Session.account || {}).country)}
      <label style="display:flex;gap:8px;align-items:flex-start;font-weight:600;margin:12px 0 4px"><input name="agree" type="checkbox" style="width:auto;margin-top:3px"> <span>(필수) 위 개인정보 수집·이용에 동의해요${far ? `<br>${t.agree}` : ""}</span></label>
      <p class="err" role="alert" style="color:#b92f38;min-height:1.2em;margin:4px 0"></p>
      <div class="acts" style="display:flex;gap:8px;justify-content:flex-end;align-items:center"><button type="button" class="ghost" data-no>동의하지 않음 (로그아웃)</button><button type="button" class="go" data-ok>동의하고 계속</button></div>`);
    d.addEventListener("cancel", (e) => e.preventDefault());   // Esc로 닫히지 않게
    const err = d.querySelector(".err"), ok = d.querySelector("[data-ok]");
    d.querySelector("[data-no]").addEventListener("click", () => { d.close(); Session.logout(); });
    ok.addEventListener("click", async () => {
      if (!d.querySelector("[name=agree]").checked) { err.textContent = "동의 칸에 체크해 주세요."; return; }
      ok.disabled = true; ok.textContent = "저장 중…"; err.textContent = "";
      try {
        const s = Session.get(), r = await call("agree", { token: s.token });
        Session.set({ ...s, account: r.account });
        d.close(); then();
      } catch (x) { err.textContent = x.message; ok.disabled = false; ok.textContent = "동의하고 계속"; }
    });
  }
  // 관리자 미리보기: 관리자 키로 로그인한 기기에서는 주문 화면을 볼 수 있어요 (발주는 막혀 있어요)
  function previewBar() {
    const nav = document.querySelector(".top-actions");
    if (nav) {
      const wrap = document.createElement("span");
      wrap.className = "acct";
      wrap.innerHTML = `<span class="acct-name preview">관리자 미리보기</span><a class="top-link blue" href="admin.html">관리자 화면 ›</a>`;
      const gs = window.PREVIEW_GRADES || [];
      if (gs.length) {
        // 어느 등급 거래처가 보는 가격으로 볼지 골라요
        const lab = document.createElement("label");
        lab.className = "grade-pick";
        lab.innerHTML = `<span>등급</span><select aria-label="미리보기 등급">${gs.map((g) =>
          `<option value="${esc(g.name)}"${g.name === window.PRICE_GRADE ? " selected" : ""}>${esc(g.name)} (${Math.round(g.rate * 100)}%)</option>`).join("")}</select>`;
        lab.querySelector("select").addEventListener("change", (e) => {
          try { sessionStorage.setItem(GRADE_KEY, e.target.value); } catch {}
          location.reload();
        });
        wrap.prepend(lab);
      }
      // 어느 나라 회원이 보는 상품으로 볼지 골라요
      const cs = (window.ORDER_CONFIG || {}).countries || [];
      if (cs.length > 1) {
        const lab = document.createElement("label");
        lab.className = "grade-pick";
        lab.innerHTML = `<span>국가</span><select aria-label="미리보기 국가">${cs.map((c) =>
          `<option value="${esc(c.name)}"${c.name === (window.PREVIEW_COUNTRY || cs[0].name) ? " selected" : ""}>${esc(c.name)}</option>`).join("")}</select>`;
        lab.querySelector("select").addEventListener("change", (e) => {
          try { sessionStorage.setItem(COUNTRY_KEY, e.target.value); } catch {}
          location.reload();
        });
        wrap.prepend(lab);
      }
      nav.replaceChildren(wrap);
      if (I) I.mount(nav);
    }
    const note = document.createElement("div");
    note.className = "preview-note";
    note.textContent = window.PREVIEW_COUNTRY
      ? `관리자 미리보기 · ${window.PREVIEW_COUNTRY} 회원에게 보이는 상품이에요. 상품 시트에서 '글로벌'을 체크했거나 '글로벌 국가'에 ${window.PREVIEW_COUNTRY}을(를) 고른 상품만 나와요.`
      : "관리자 미리보기예요. 국내 거래처가 보는 화면과 같지만, 발주하기는 할 수 없어요. 해외 국가 전용 상품은 위에서 국가를 고르면 보여요.";
    document.querySelector(".topbar")?.after(note);
  }
  // ---- 삼묘오피스에서 동기화한 상품 목록 · 사진 (구글 시트 '상품 데이터' 탭) ----
  // 로그인하면 Apps Script가 catalog 를 같이 줘요. 없으면 예전처럼 data/locked.js 를 풀어 써요.
  // 해외 회원은 보여 줄 상품이 하나도 없어도 그대로 써요 (예전 상품 데이터에는 국내 전용 상품이 들어 있어서)
  const okCatalog = (c) => !!(c && Array.isArray(c.products) && (c.products.length || c.foreign));
  // 관리자 미리보기에서 고른 나라에 보이는 상품만 남겨요. 규칙은 Code.gs 의 catalog_ 와 같아요
  const COUNTRY_KEY = "samyo-preview-country";
  function previewCountry(c) {
    const cs = (window.ORDER_CONFIG || {}).countries || [];
    let want = "";
    try { want = sessionStorage.getItem(COUNTRY_KEY) || ""; } catch {}
    window.PREVIEW_COUNTRY = "";
    if (!c) return c;
    window.CATALOG_ALL = c.products;   // 나라로 거르기 전 전체 상품 (카테고리 최소 수량 일괄 변경용)
    const w = c.world || {}, home = (cs[0] || {}).name;
    if (!cs.slice(1).some((x) => x.name === want)) {   // 국내: 글로벌 없이 해외 국가만 고른 상품은 빼요
      const own = (sku) => { const x = w[sku]; return !x || !!x[0] || !x[1] || String(x[1]).split(",").some((t) => t.trim() === home); };
      return { ...c, products: c.products.filter((p) => own(p[1])) };
    }
    window.PREVIEW_COUNTRY = want;
    const see = (sku) => { const x = w[sku]; return !!x && (!!x[0] || String(x[1]).split(",").some((t) => t.trim() === want)); };
    const en = c.en || {};   // 해외 회원에게는 영문 상품명 (비어 있으면 원래 이름)
    return { ...c, foreign: true, products: c.products.filter((p) => see(p[1])).map((p) => (en[p[1]] ? [en[p[1]], ...p.slice(1)] : p)) };
  }
  const driveImg = (id) => `https://lh3.googleusercontent.com/d/${encodeURIComponent(id)}=w600`;
  function applyCatalog(c) {
    window.SHOP_FOREIGN = !!c.foreign;
    document.documentElement.classList.toggle("abroad", !!c.foreign);
    window.PRODUCTS_RAW = c.products;
    window.PRODUCTS_UPDATED_AT = c.updatedAt || "";
    window.DISCONTINUED_SKUS = Array.isArray(c.hide) ? c.hide : (window.DISCONTINUED_SKUS || []);
    window.NEW_PRODUCTS = Object.assign({}, window.NEW_PRODUCTS || {}, c.newDates || {});
    const urls = {}, fallback = {};
    const repo = new Set(window.PRODUCT_IMAGES || []);
    const v = window.PRODUCT_IMAGES_VERSION ? `?v=${window.PRODUCT_IMAGES_VERSION}` : "";
    for (const [sku, id] of Object.entries(c.images || {})) {
      if (!/^[\w-]{10,}$/.test(String(id))) continue;
      urls[sku] = driveImg(id);
      if (repo.has(sku)) fallback[urls[sku]] = `images/${sku}.jpg${v}`;
    }
    window.PRODUCT_IMAGE_URLS = urls;
    window.PRODUCT_IMAGES = [...new Set([...repo, ...Object.keys(urls)])];
    // 드라이브 사진이 안 뜨면 GitHub에 있는 예전 사진으로 바꿔요 (그 사진도 없으면 원래대로 빈칸)
    window.addEventListener("error", (e) => {
      const img = e.target;
      if (!(img instanceof HTMLImageElement) || img.dataset.fb) return;
      const alt = fallback[img.src];
      if (!alt) return;
      img.dataset.fb = "1"; img.src = alt; e.stopPropagation();
    }, true);
  }
  // ---- 사입가 등급 ----
  // 거래처: pricing = { grade, rate, rates } — 내 등급의 비율과 등급별 제품 비율
  // 관리자 미리보기: pricing = { grades: [{ name, rate }], table: { 등급: { SKU: 비율 } } } — 보고 싶은 등급을 골라요
  const GRADE_KEY = "samyo-preview-grade";
  function applyPricing(pr) {
    window.PRODUCT_RATES = {}; window.PRICE_HIDE = false; window.PRICE_FX = 0; window.BASE_RATE = 0; window.PRICE_GRADE = ""; window.BEST_SKUS = []; window.BEST_AUTO = []; window.PRODUCT_LINKS = {}; window.PRODUCT_MOQ = {};
    if (!pr) return;
    window.PRODUCT_MOQ = pr.moq && typeof pr.moq === "object" ? pr.moq : {};   // 상품별 최소 주문 수량
    window.BEST_SKUS = Array.isArray(pr.best) ? pr.best : [];   // 관리자가 고른 BEST 상품
    window.BEST_AUTO = Array.isArray(pr.bestAuto) ? pr.bestAuto : [];   // 출고량으로 자동으로 고른 BEST (관리자 미리보기만)
    window.PRODUCT_LINKS = pr.links && typeof pr.links === "object" ? pr.links : {};   // 상품 자세히 보기 (스마트스토어)
    if (Array.isArray(pr.grades) && pr.grades.length) {
      let want = "";
      try { want = sessionStorage.getItem(GRADE_KEY) || ""; } catch {}
      const g = pr.grades.find((x) => x.name === want) || pr.grades[0];
      window.PREVIEW_GRADES = pr.grades;
      window.PRICE_FX = window.PREVIEW_COUNTRY ? pr.fx || 0 : 0;   // 해외 나라로 미리보기하면 달러로
      window.PRICE_GRADE = g.name; window.BASE_RATE = g.rate;
      window.PRODUCT_RATES = (pr.table && pr.table[g.name]) || {};
    } else {
      window.PRICE_GRADE = pr.grade || ""; window.BASE_RATE = pr.rate > 0 ? pr.rate : 0;
      window.PRICE_HIDE = !!pr.hide;   // 사입가를 숨긴 거래처: 서버가 비율 없이 소비자가(100%)로만 보내요
      window.PRODUCT_RATES = pr.rates || {};
      window.PRICE_FX = pr.fx || 0;   // 해외 회원: 1달러 = 몇 원 (있으면 달러 사입가만 보여요)
    }
  }
  async function enter(s) {
    // 사입가 비율: 등급 비율 + 등급별 제품 비율 (관리자가 주문 화면에서 바꾼 것)
    applyPricing(s.pricing);
    if (okCatalog(s.catalog)) applyCatalog(s.catalog);
    else if (NEEDS_DATA) {
      const data = await decrypt(s.dataKey);
      window.PRODUCTS_RAW = data.products;
      window.PRODUCTS_UPDATED_AT = data.updatedAt || "";
    }
    document.getElementById("site-gate")?.remove();
    document.documentElement.classList.remove("locked");
    // 가입한 나라의 말로 (직접 고른 언어가 있으면 그 언어). 관리자 미리보기는 고른 나라의 말로
    if (I) {
      if (Session.preview) I.use(`preview:${window.PREVIEW_COUNTRY || ""}`, window.PREVIEW_COUNTRY || "");
      else if (s.account) I.use(s.account.id, s.account.country);
    }
    if (Session.preview) previewBar(); else accountChip(s.account);
    loadNext();
  }

  // ---- 화면 ----
  const css = `
  html.locked body > *:not(#site-gate){visibility:hidden}
  #site-gate{position:fixed;inset:0;z-index:9999;overflow:auto;display:grid;justify-items:center;align-items:start;padding:24px;background:#f4f3f1;
    font-family:Pretendard Variable,Pretendard,-apple-system,"Apple SD Gothic Neo","Malgun Gothic",sans-serif;color:#1b2533}
  #site-gate .card{width:min(400px,100%);background:#fff;border-radius:24px;padding:30px 26px 24px;text-align:center;
    box-shadow:0 2px 6px rgba(0,27,55,.06),0 18px 40px rgba(0,27,55,.10)}
  #site-gate .card{margin-block:auto}
  #site-gate .card[lang="ja"]{font-family:"Hiragino Sans","Yu Gothic UI","Meiryo",sans-serif}
  #site-gate .card[lang="zh-Hant"]{font-family:"PingFang TC","Microsoft JhengHei",sans-serif}
  #site-gate .card[lang="zh-Hans"]{font-family:"PingFang SC","Microsoft YaHei",sans-serif}
  #site-gate img{height:84px;margin:-6px auto 8px;display:block}
  #site-gate h1{font-size:20px;margin:0 0 6px;letter-spacing:-.02em}
  #site-gate .lead{margin:0 0 18px;color:#8a919b;font-size:14px;line-height:1.5}
  #site-gate form{display:grid;gap:8px;text-align:left}
  #site-gate label{font-size:13px;color:#4e5968;display:grid;gap:4px}
  #site-gate input{width:100%;box-sizing:border-box;height:48px;border-radius:12px;border:0;background:#f2f1ef;padding:0 14px;
    font:inherit;font-size:16px;color:inherit;outline:none}
  #site-gate input[type=checkbox]{flex:none;height:18px;padding:0}
  #site-gate input:focus{box-shadow:0 0 0 2px #1e4d76}
  #site-gate .go{width:100%;height:52px;margin-top:8px;border:0;border-radius:14px;background:#b92f38;color:#fff;
    font:inherit;font-size:16px;font-weight:700;cursor:pointer}
  #site-gate .go:disabled{opacity:.6;cursor:default}
  #site-gate .err{color:#d6343f;font-size:13px;min-height:18px;margin:6px 0 0;text-align:center}
  #site-gate .swap{margin:14px 0 0;font-size:14px;color:#8a919b}
  #site-gate .swap button{border:0;background:none;color:#1e4d76;font:inherit;font-weight:700;cursor:pointer;padding:4px}
  #site-gate .two{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:8px}
  #site-gate .hint{font-size:12px;color:#9aa1aa;margin:-2px 0 2px}
  #site-gate .admin-in{margin:18px 0 0;padding-top:14px;border-top:1px solid #f0efed;font-size:13px}
  #site-gate .admin-in a{color:#9aa1aa;text-decoration:none;padding:6px}
  #site-gate .admin-in a:hover{color:#1e4d76;text-decoration:underline}
  #site-gate .okbox{background:#e8f7ef;color:#11804c;border-radius:14px;padding:16px;font-size:14px;line-height:1.6;margin:4px 0 0}
  #site-gate .card.wide{width:min(560px,100%)}
  #site-gate .auto{display:flex;align-items:center;gap:8px;min-height:44px;font-size:14px;color:#1b2533;cursor:pointer}
  #site-gate .auto input[type=checkbox]{width:20px;height:20px;margin:0;accent-color:#1e4d76}
  #site-gate .auto small{font-size:12px;color:#8a919b}
  #site-gate .hint.center{text-align:center;margin:10px 0 0}
  #site-gate .pf label b{color:#d6343f;font-weight:600;margin-left:2px}
  #site-gate .pf .file input{width:1px;height:1px;padding:0}
  #site-gate .pf .pf-row .sub{height:48px}
  #site-gate .pf .note{font-size:12px;color:#9aa1aa;margin:-4px 0 0}
  #site-gate .pf .sec{margin:8px 0 0;padding-top:12px;border-top:1px solid #f0efed;font-size:14px;font-weight:700}`;

  let box;
  function frame(inner, wide, t) {
    if (!box) {
      const st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);
      box = document.createElement("div"); box.id = "site-gate";
      document.body.appendChild(box);
    }
    box.scrollTop = 0;
    box.innerHTML = `<div class="card${wide ? " wide" : ""}"${t ? ` lang="${t.lang}"` : ""}><img src="images/logo.png" alt="${t ? "SAMMYO STORE" : "삼묘상점"}"><h1>${t ? t.title : "삼묘상점 거래처 전용"}</h1>${inner}</div>`;
    return box;
  }
  function message(msg) { frame(`<p class="lead">${esc(msg)}</p>`); }

  function showLogin(msg) {
    if (I) I.use("login", "");
    const b = frame(`${I ? I.rowHtml() : ""}<p class="lead">가입 승인을 받은 메일 주소로 로그인해 주세요.</p>
      <form autocomplete="on">
        <label>메일 주소<input name="loginId" type="email" autocomplete="username" autocapitalize="off" spellcheck="false" required></label>
        <label>비밀번호<input name="password" type="password" autocomplete="current-password" required></label>
        <label class="auto"><input name="auto" type="checkbox"><span>자동 로그인</span><small>이 기기에서 30일 동안 유지</small></label>
        <button class="go" type="submit">로그인</button>
        <p class="err" role="alert">${esc(msg || "")}</p>
      </form>
      <p class="swap">처음이신가요? <button type="button" data-to="signup">가입 신청 (내국인)</button></p>
      <p class="swap" style="margin-top:2px" lang="en">New here? <button type="button" data-to="signup-intl">Sign up (International)</button></p>
      <p class="hint center">비밀번호를 잊었다면 삼묘상점에 연락해 주세요.<br>임시 비밀번호를 알려 드려요.</p>
      <p class="hint center"><a href="privacy.html" target="_blank" rel="noopener" style="color:inherit">개인정보 처리방침</a></p>
      <p class="admin-in"><a href="admin.html">삼묘상점 관리자 로그인</a></p>`);
    const form = b.querySelector("form"), btn = b.querySelector(".go"), err = b.querySelector(".err");
    // 예전 영문 아이디로도 로그인할 수 있게 메일 모양 검사는 하지 않아요
    // 자동 로그인: 전에 고른 대로. 처음이면 폰 · 태블릿은 켜고, 여럿이 쓸 수 있는 컴퓨터는 꺼 둬요
    let pick = "";
    try { pick = localStorage.getItem(AUTO_PICK) || ""; } catch {}
    form.elements.auto.checked = pick ? pick === "on" : matchMedia("(pointer: coarse)").matches;
    form.elements.loginId.type = "text";
    form.elements.loginId.setAttribute("inputmode", "email");
    b.querySelector("[data-to]").addEventListener("click", () => showSignup());
    b.querySelector('[data-to="signup-intl"]').addEventListener("click", () => showSignupAbroad());
    form.elements.loginId.focus();
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      btn.disabled = true; btn.textContent = "확인 중…"; err.textContent = "";
      try {
        const r = await call("login", { loginId: form.elements.loginId.value.trim(), password: form.elements.password.value });
        const s = { token: r.token, account: r.account, dataKey: r.dataKey, catalog: r.catalog || null, pricing: r.pricing || null };
        const auto = form.elements.auto.checked;
        Session.clear();   // 전에 쓰던 계정의 정보 · 담은 상품이 섞이지 않게
        try { localStorage.setItem(AUTO_PICK, auto ? "on" : "off"); } catch {}
        Session.set(s, auto);
        await enter(s);
      } catch (x) {
        err.textContent = x.message === "bad" ? "상품 데이터를 열지 못했어요. 삼묘상점에 알려 주세요." : /승인 전/.test(x.message) && !nowLang() ? `${x.message} · Your application is awaiting approval.` : x.message;
        btn.disabled = false; btn.textContent = "로그인";
      }
    });
  }

  // 빈 필수 칸의 이름 (별표 빼고)
  const labelOf = (el) => ((el.closest("label")?.querySelector(".lb") || {}).textContent || "필수 정보").replace("*", "").trim();

  // 국내 가입 (한국 사업자 양식)
  function showSignup() {
    const PF = window.ProfileForm;
    const b = frame(`<p class="lead">가입 신청을 보내면 삼묘상점에서 확인 후 승인해 드려요.<br>세금계산서 발행을 위해 사업자 정보를 정확히 적어 주세요.</p>
      <form autocomplete="on" class="pf" novalidate>
        <label><span class="lb">메일 주소 (로그인 아이디)<b aria-hidden="true">*</b></span><input name="email" type="email" autocomplete="username" autocapitalize="off" spellcheck="false" required maxlength="100"></label>
        <div class="two">
          <label><span class="lb">비밀번호<b aria-hidden="true">*</b></span><input name="password" type="password" autocomplete="new-password" required minlength="6"></label>
          <label><span class="lb">비밀번호 확인<b aria-hidden="true">*</b></span><input name="password2" type="password" autocomplete="new-password" required minlength="6"></label>
        </div>
        <p class="note">6자 이상 · 삼묘상점도 알 수 없게 암호화해 저장해요</p>
        <p class="sec">사업자 정보</p>
        ${PF.fields({}, { sameEmail: true })}
        <p class="sec">개인정보 수집·이용 동의</p>
        ${CONSENT_BOX}
        <label style="display:flex;gap:8px;align-items:flex-start;font-weight:600;margin-top:8px"><input name="agree" type="checkbox" style="width:auto;margin-top:3px"> <span>(필수) 위 개인정보 수집·이용에 동의해요</span></label>
        <button class="go" type="submit">가입 신청</button>
        <p class="err" role="alert"></p>
      </form>
      <p class="swap">이미 승인을 받았나요? <button type="button" data-to="login">로그인</button></p>`, true);
    const form = b.querySelector("form"), btn = b.querySelector(".go"), err = b.querySelector(".err");
    PF.bind(form, { email: () => form.elements.email.value.trim() });
    b.querySelector("[data-to]").addEventListener("click", () => showLogin());
    form.elements.email.focus({ preventScroll: true });
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      err.textContent = "";
      const bad = emptyOf(form);
      if (bad) { err.textContent = `${labelOf(bad)}을(를) 넣어 주세요.`; bad.focus(); return; }
      if (!form.elements.email.checkValidity()) { err.textContent = "메일 주소를 바르게 넣어 주세요."; return; }
      if (form.elements.password.value.length < 6) { err.textContent = "비밀번호는 6자 이상으로 정해 주세요."; return; }
      if (form.elements.password.value !== form.elements.password2.value) { err.textContent = "비밀번호 두 개가 서로 달라요."; return; }
      if (!form.elements.agree.checked) { err.textContent = "개인정보 수집·이용에 동의해 주세요."; form.elements.agree.focus(); return; }
      btn.disabled = true; btn.textContent = "보내는 중…";
      try {
        const { profile, cert } = await PF.read(form);
        const email = form.elements.email.value.trim().toLowerCase();
        await call("signup", { email, password: form.elements.password.value, profile, cert, agree: true });
        const done = frame(`<div class="okbox"><b>가입 신청을 보냈어요.</b><br>삼묘상점에서 승인하면 <b>${esc(email)}</b> 와 정한 비밀번호로 로그인할 수 있어요.</div>
          <p class="swap"><button type="button" data-to="login">로그인 화면으로</button></p>`);
        done.querySelector("[data-to]").addEventListener("click", () => showLogin());
      } catch (x) {
        err.textContent = x.message;
        btn.disabled = false; btn.textContent = "가입 신청";
      }
    });
  }
  const emptyOf = (form) => [...form.querySelectorAll("[required]")].find((el) => el.type === "file" ? !el.files.length : !el.value.trim());

  // 해외 가입. 처음에는 영어이고, 고른 나라에 따라 중국어 · 일본어로 바뀌어요 (적은 내용은 남겨요).
  // 해외 회원은 그 나라에 보이는 상품만 봐요
  function showSignupAbroad(country, keep) {
    const PF = window.ProfileForm, t = textOf(country), star = '<b aria-hidden="true">*</b>';
    const b = frame(`<p class="lead">${t.lead}</p>
      <form autocomplete="on" class="pf" novalidate>
        <label><span class="lb">${t.country}${t.lang === "en" ? "" : " (Country / Region)"}${star}</span><select name="country" required>
          <option value="">${t.choose}</option>${PF.COUNTRIES.slice(1).sort((a, b) => (a.signup || a.label).localeCompare(b.signup || b.label, "en")).map((c) =>   // 영문 철자 순서
          `<option value="${esc(c.name)}"${c.name === country ? " selected" : ""}>${esc(c.signup || c.label)}</option>`).join("")}</select></label>
        <label><span class="lb">${t.email}${star}</span><input name="email" type="email" autocomplete="username" autocapitalize="off" spellcheck="false" required maxlength="100"></label>
        <div class="two">
          <label><span class="lb">${t.pw}${star}</span><input name="password" type="password" autocomplete="new-password" required minlength="6"></label>
          <label><span class="lb">${t.pw2}${star}</span><input name="password2" type="password" autocomplete="new-password" required minlength="6"></label>
        </div>
        <p class="note">${t.pwNote}</p>
        <p class="sec">${t.biz}</p>
        ${PF.fields({ country }, { solo: true })}
        <p class="sec">${t.consent}</p>
        ${t.box}
        <label style="display:flex;gap:8px;align-items:flex-start;font-weight:600;margin-top:8px"><input name="agree" type="checkbox" style="width:auto;margin-top:3px"> <span>${t.agree}</span></label>
        <button class="go" type="submit">${t.go}</button>
        <p class="err" role="alert"></p>
      </form>
      <p class="swap">${t.have} <button type="button" data-to="login">${t.login}</button></p>`, true, t);
    const form = b.querySelector("form"), btn = b.querySelector(".go"), err = b.querySelector(".err"), f = form.elements;
    PF.bind(form);
    b.querySelector("[data-to]").addEventListener("click", () => showLogin());
    if (keep) {
      for (const [k, v] of Object.entries(keep.values)) if (f[k]) f[k].value = v;
      if (keep.files && keep.files.length) { f.cert.files = keep.files; f.cert.dispatchEvent(new Event("change")); }
    }
    f.country.focus({ preventScroll: true });
    f.country.addEventListener("change", () => {
      const values = {};
      for (const el of form.querySelectorAll("input:not([type=file]):not([type=checkbox])")) if (el.name) values[el.name] = el.value;
      showSignupAbroad(f.country.value, { values, files: f.cert.files });
    });
    const stop = (msg, el) => { err.textContent = msg; if (el) el.focus(); };
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      err.textContent = "";
      const bad = emptyOf(form);
      if (bad) return stop(t.need(labelOf(bad)), bad);
      if (!f.email.checkValidity()) return stop(t.badMail, f.email);
      if (f.password.value.length < 6) return stop(t.shortPw, f.password);
      if (f.password.value !== f.password2.value) return stop(t.diffPw, f.password2);
      if (country === "대만" && f.bizNo.value.replace(/\D/g, "").length !== 8) return stop("統一編號請填寫 8 位數字。", f.bizNo);
      if (!f.agree.checked) return stop(t.mustAgree, f.agree);
      btn.disabled = true; btn.textContent = t.sending;
      try {
        const { profile, cert } = await PF.read(form);
        const email = f.email.value.trim().toLowerCase();
        await call("signup", { email, password: f.password.value, profile, cert, agree: true });
        const done = frame(`<div class="okbox">${t.done(esc(email))}</div>
          <p class="swap"><button type="button" data-to="login">${t.back}</button></p>`, false, t);
        done.querySelector("[data-to]").addEventListener("click", () => showLogin());
      } catch (x) {
        // 서버와 파일 검사 안내는 한국어라서 고른 언어로 바꿔 보여요
        const m = x.message || "";
        stop(/이미 가입된/.test(m) ? t.dup : /신청이 (많|너무)/.test(m) ? t.busy : /8MB/.test(m) ? t.fileBig : /PDF로 올려/.test(m) ? t.fileType
          : /메일 주소/.test(m) ? t.badMail : /연결하지 못/.test(m) ? t.net : t.fail);
        btn.disabled = false; btn.textContent = t.go;
      }
    });
  }

  // ---- 내 정보 · 비밀번호 바꾸기 ----
  // 임시 비밀번호로 들어왔거나 사업자 정보가 비어 있으면 처음에 바로 열고, 다 채울 때까지 닫을 수 없어요.
  const needs = (a) => !!(a && (a.mustChange || (a.missing && a.missing.length)));
  function openProfile(force) {
    const PF = window.ProfileForm, a = Session.account;
    if (!PF || !a) return;
    const d = PF.modal(`
      <h2>내 정보</h2>
      <p class="lead">${a.email ? `로그인 메일 <b>${esc(a.email)}</b>` : `아이디 <b>${esc(a.id)}</b>`}${PF.abroad(a.country) ? ` · 국가 <b>${esc(a.country)}</b>` : " · 세금계산서는 아래 정보로 발행돼요."}</p>
      ${a.mustChange ? `<p class="warn"><b>임시 비밀번호로 로그인했어요.</b> 아래에서 새 비밀번호로 바꿔 주세요.</p>` : ""}
      ${a.missing && a.missing.length ? `<p class="warn">발주하려면 <b>${esc(a.missing.join(", "))}</b>을(를) 채워 주세요.</p>` : ""}
      <form class="pf" novalidate>
        ${PF.fields(a, nowLang() ? { solo: PF.abroad(a.country), lang: nowLang() } : {})}
        <p class="sec">비밀번호 바꾸기${a.mustChange ? "" : ` <small style="font-weight:400;color:#9aa1aa">(바꿀 때만 적어 주세요)</small>`}</p>
        <label>지금 비밀번호${a.mustChange ? " (받은 임시 비밀번호)" : ""}<input name="current" type="password" autocomplete="current-password"></label>
        <div class="two">
          <label>새 비밀번호<input name="next" type="password" autocomplete="new-password" minlength="6"></label>
          <label>새 비밀번호 확인<input name="next2" type="password" autocomplete="new-password" minlength="6"></label>
        </div>
        <p class="err" role="alert"></p>
        <div class="acts">
          <button type="button" class="ghost" data-out>로그아웃</button><span class="sp"></span>
          ${force ? "" : `<button type="button" data-close>닫기</button>`}
          <button type="submit" class="go">저장</button>
        </div>
      </form>`);
    const form = d.querySelector("form"), err = d.querySelector(".err"), btn = d.querySelector(".go");
    PF.bind(form, { email: () => a.email });
    if (force) d.addEventListener("cancel", (e) => e.preventDefault());   // Esc 로 닫히지 않게
    d.querySelector("[data-close]")?.addEventListener("click", () => d.close());
    d.querySelector("[data-out]").addEventListener("click", () => Session.logout());
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      err.textContent = "";
      const f = form.elements, pw = { cur: f.current.value, next: f.next.value, next2: f.next2.value };
      const bad = [...form.querySelectorAll("[required]")].find((el) => el.type === "file" ? !el.files.length : !el.value.trim());
      if (bad) { err.textContent = `${labelOf(bad)}을(를) 넣어 주세요.`; bad.focus(); return; }
      const wantPw = a.mustChange || pw.cur || pw.next || pw.next2;
      if (wantPw) {
        if (!pw.cur) { err.textContent = "지금 비밀번호를 넣어 주세요."; f.current.focus(); return; }
        if (pw.next.length < 6) { err.textContent = "새 비밀번호는 6자 이상으로 정해 주세요."; f.next.focus(); return; }
        if (pw.next !== pw.next2) { err.textContent = "새 비밀번호 두 개가 서로 달라요."; f.next2.focus(); return; }
      }
      btn.disabled = true; btn.textContent = "저장 중…";
      try {
        const token = Session.token;
        let acc = null;
        if (wantPw) {
          acc = (await call("changePassword", { token, current: pw.cur, password: pw.next })).account;
          // 비밀번호는 바뀌었어요: 정보 저장이 실패해도 다시 바꾸지 않게 비워 둬요
          f.current.value = f.next.value = f.next2.value = ""; a.mustChange = false;
          Session.set({ ...Session.get(), account: acc });
        }
        const { profile, cert } = await PF.read(form);
        acc = (await call("updateProfile", { token, profile, cert })).account;
        Session.set({ ...Session.get(), account: acc });
        d.close();
        document.querySelectorAll(".acct-name:not(.preview)").forEach((el) => { el.textContent = acc.company; });
        if (!needs(acc)) document.querySelectorAll(".acct-dot").forEach((el) => el.remove());
        const form2 = document.getElementById("orderForm");
        if (form2 && form2.elements.company) form2.elements.company.value = acc.company;
        if (needs(acc)) openProfile(true);
        else toast2(wantPw ? "비밀번호와 정보를 저장했어요" : "내 정보를 저장했어요");
      } catch (x) {
        err.textContent = x.message;
        btn.disabled = false; btn.textContent = "저장";
      }
    });
  }
  function toast2(m) { if (typeof window.toast === "function") window.toast(m); }
  window.openProfile = () => openProfile(false);

  async function start() {
    document.documentElement.classList.add("locked");
    // 예전 방식으로 이 기기에 남겨 두던 로그인 정보는 지워요 (자동 로그인은 AUTO 를 써요)
    try { for (const k of ["samyo-session", "samyo-admin-key", "samyo-wholesale-cart", "samyo-wholesale-form"]) localStorage.removeItem(k); } catch {}
    if (!ENDPOINT) { message("아직 준비 중이에요. 삼묘상점에 문의해 주세요."); return; }
    if (NEEDS_DATA && (!L || !window.crypto?.subtle)) {
      message(!L ? "데이터를 불러오지 못했어요." : "이 브라우저에서는 열 수 없어요. 크롬이나 사파리로 열어 주세요.");
      return;
    }
    // 관리자 미리보기: 관리자 화면의 "주문 화면 보기"(?preview)로 왔거나,
    // 거래처로 로그인하지 않았는데 이 기기에 관리자 키가 있으면
    async function tryPreview() {
      let key = "";
      try { key = sessionStorage.getItem("samyo-admin-key") || ""; } catch {}
      if (!NEEDS_DATA || !key) return false;
      try {
        const r = await call("adminData", { key });
        Session.preview = true;
        Session.canMoq = key.indexOf("staff:") !== 0 || !!(r.staff && r.staff.moq);     // 최소 수량 고치기: 사장님 + 허용받은 직원
        Session.canBest = key.indexOf("staff:") !== 0 || !!(r.staff && r.staff.best);   // BEST 고르기: 사장님 + 허용받은 직원
        await enter({ dataKey: r.dataKey, account: null, catalog: previewCountry(r.catalog || null), pricing: r.pricing || null });
        return true;
      } catch { Session.preview = false; return false; }
    }
    const s = Session.get();
    if (/[?&]preview\b/.test(location.search) && await tryPreview()) return;
    if (!s || !s.token) {
      if (!(await tryPreview())) showLogin();
      return;
    }
    try { await enter(s); }
    catch { Session.clear(); showLogin(); return; }
    // 계정이 정지됐거나 상품 열쇠가 바뀌었는지 뒤에서 확인
    try {
      const r = await call("me", { token: s.token });
      // 상품 목록이나 사입가(등급 · 비율)가 바뀌었으면 다시 열어요
      const catChanged = JSON.stringify(r.catalog || null) !== JSON.stringify(s.catalog || null) ||
        JSON.stringify(r.pricing || null) !== JSON.stringify(s.pricing || null);
      if (catChanged || r.dataKey !== s.dataKey || JSON.stringify(r.account) !== JSON.stringify(s.account)) {
        Session.set({ ...s, account: r.account, dataKey: r.dataKey, catalog: r.catalog || null, pricing: r.pricing || null });
        // 상품 목록이 새로 동기화됐으면 다시 열어서 반영 (고르던 상품은 그대로 남아요)
        if (r.dataKey !== s.dataKey || catChanged) location.reload();
      }
    } catch (x) {
      if (/로그인이 필요/.test(x.message)) { Session.clear(); location.reload(); }
    }
  }
  start();
})();
