// 거래처 정보 입력 칸 (가입 신청 · 내 정보 · 관리자 거래처 등록에서 같이 써요)
// 상호 · 사업자번호 · 대표자 · 업태 · 종목 · 발주 담당자 · 정산 담당자 · 연락처 · 주소 · 세금계산서 메일 · 사업자등록증
(function () {
  "use strict";
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const css = `
  .pf{display:grid;gap:10px;text-align:left}
  .pf label{font-size:13px;color:#4e5968;display:grid;gap:4px;min-width:0}
  .pf label .lb{display:block}
  .pf label b{color:#d6343f;font-weight:600;margin-left:2px}
  .pf input:not([type=file]):not([type=checkbox]){width:100%;box-sizing:border-box;height:46px;border-radius:12px;border:0;background:#f2f1ef;padding:0 14px;
    font:inherit;font-size:15px;color:#1b2533;outline:none}
  .pf select[name=country]{width:100%;box-sizing:border-box;height:46px;border-radius:12px;border:0;background:#f2f1ef;padding:0 12px;font:inherit;font-size:15px;color:#1b2533}
  .pf .pf-body{display:grid;gap:10px;min-width:0}
  .pf input:focus,.pf select[name=country]:focus{box-shadow:0 0 0 2px #1e4d76;outline:none}
  .pf input[readonly]{color:#8a919b}
  .pf .two{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:8px}
  .pf .pf-row{display:flex;gap:8px;align-items:end;padding:0;border:0;background:none}
  .pf .pf-row label{flex:1}
  .pf .sub{height:46px;flex:none;padding:0 14px;border:0;border-radius:12px;background:#e9f0f7;color:#1e4d76;font:inherit;font-size:14px;font-weight:600;cursor:pointer}
  .pf .link{border:0;background:none;color:#1e4d76;font:inherit;font-size:12px;font-weight:600;cursor:pointer;padding:2px 0;justify-self:start}
  .pf .sec{margin:8px 0 0;padding-top:12px;border-top:1px solid #f0efed;font-size:14px;font-weight:700;color:#1b2533}
  .pf .file{display:flex;align-items:center;gap:10px;background:#f2f1ef;border-radius:12px;padding:10px 12px;cursor:pointer}
  .pf .file input{position:absolute;width:1px;height:1px;opacity:0}
  .pf .file .btn{flex:none;background:#fff;border-radius:10px;padding:8px 12px;font-size:13px;font-weight:600;color:#1e4d76}
  .pf .file .nm{font-size:13px;color:#8a919b;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .pf .file.on .nm{color:#11804c;font-weight:600}
  .pf .tax-who label.same{display:flex!important;flex-direction:row;align-items:center;justify-content:flex-start;gap:8px;margin:0;font-size:14px;color:#1b2533;cursor:pointer;min-height:28px}
  .pf .tax-who label.same input{width:18px!important;height:18px;margin:0;flex:none;accent-color:#1e4d76}
  .pf .tax-who{display:grid;gap:6px;min-width:0}
  .pf .tax-who .two[hidden]{display:none}
  .pf .tax-who[data-req="1"] .two .lb::after{content:"*";color:#d6343f;font-weight:600;margin-left:2px}
  .pf .note{font-size:12px;color:#9aa1aa;margin:-4px 0 0}
  @media (max-width:480px){.pf .two{grid-template-columns:1fr}}
  dialog.pf-dlg{border:0;border-radius:22px;padding:0;width:min(560px,calc(100vw - 24px));max-height:calc(100vh - 32px);box-shadow:0 18px 48px rgba(0,27,55,.18);
    font-family:Pretendard Variable,Pretendard,-apple-system,"Apple SD Gothic Neo","Malgun Gothic",sans-serif;color:#1b2533}
  dialog.pf-dlg::backdrop{background:rgba(20,28,40,.45)}
  .pf-dlg .in{padding:24px 24px 20px}
  .pf-dlg h2{margin:0 0 6px;font-size:20px}
  .pf-dlg .lead{margin:0 0 14px;font-size:13px;color:#8a919b;line-height:1.55}
  .pf-dlg .warn{background:#fff8e6;color:#5c4300;border-radius:12px;padding:10px 12px;font-size:13px;line-height:1.55;margin:0 0 12px}
  .pf-dlg .err{color:#d6343f;font-size:13px;min-height:18px;margin:4px 0 0}
  .pf-dlg .acts{display:flex;gap:8px;align-items:center;margin-top:14px}
  .pf-dlg .acts .sp{flex:1}
  .pf-dlg .acts button{height:46px;padding:0 18px;border-radius:12px;border:0;font:inherit;font-size:15px;font-weight:600;cursor:pointer;background:#f2f1ef;color:#1b2533}
  .pf-dlg .acts button.go{background:#b92f38;color:#fff}
  .pf-dlg .acts button.ghost{background:none;color:#8a919b;font-size:13px;padding:0 6px}
  .pf-dlg .acts button:disabled{opacity:.6;cursor:default}`;
  let styled = false;
  function style() {
    if (styled) return; styled = true;
    const st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);
  }

  const R = '<b aria-hidden="true">*</b>';
  const input = (k, label, v, o = {}) =>
    `<label><span class="lb">${esc(label)}${o.req ? R : ""}</span><input name="${k}" value="${esc(v[k])}"${o.type ? ` type="${o.type}"` : ""}${o.max ? ` maxlength="${o.max}"` : ""}${o.ph ? ` placeholder="${esc(o.ph)}"` : ""}${o.auto ? ` autocomplete="${o.auto}"` : ""}${o.im ? ` inputmode="${o.im}"` : ""}${o.req ? " required" : ""}></label>`;

  // ---- 나라 ----
  const COUNTRIES = (window.ORDER_CONFIG || {}).countries || [{ name: "대한민국", label: "대한민국 (Korea)" }];
  const HOME = COUNTRIES[0].name;
  const abroad = (c) => !!c && c !== HOME;
  const langOf = (c) => (COUNTRIES.find((x) => x.name === c) || {}).lang ||
    (window.I18N && WORDS[window.I18N.lang] ? window.I18N.lang : "en");   // 영어권으로 치는 나라는 화면에서 고른 언어로, 없으면 영어
  /** 나라 고르기 칸 (목록에 없는 나라로 등록된 거래처면 그 나라도 보여요) */
  function countrySelect(cur) {
    style();
    const list = COUNTRIES.some((c) => c.name === (cur || HOME)) ? COUNTRIES : [...COUNTRIES, { name: cur, label: cur }];
    return `<label><span class="lb">국가 · 國家 (Country)${R}</span><select name="country">${list.map((c) =>
      `<option value="${esc(c.name)}"${c.name === (cur || HOME) ? " selected" : ""}>${esc(c.label)}</option>`).join("")}</select></label>`;
  }
  // 해외 거래처 양식: 가입 화면(solo)은 그 나라 말만, 내 정보 · 관리자 화면은 한국어와 같이 써요
  const WORDS = {
    en: { company: "Company name", bizNo: "Business registration No.", ceo: "Representative", person: "Contact person", phone: "Phone", addr: "Address", cert: "Business registration document", opt: "optional", pick: "Choose file", file: "Image (JPG · PNG) or PDF", have: "Uploaded · choose a file to replace" },
    "zh-Hant": { company: "公司名稱", bizNo: "公司登記號碼", ceo: "負責人", person: "聯絡人", phone: "聯絡電話", addr: "地址", cert: "公司登記證明文件", opt: "選填", pick: "選擇檔案", file: "圖片(JPG · PNG) 或 PDF", have: "已上傳 · 重新上傳即可更換" },
    "zh-Hans": { company: "公司名称", bizNo: "统一社会信用代码", ceo: "负责人", person: "联系人", phone: "联系电话", addr: "地址", cert: "营业执照", opt: "选填", pick: "选择文件", file: "图片(JPG · PNG) 或 PDF", have: "已上传 · 重新上传即可更换" },
    ja: { company: "会社名・店舗名", bizNo: "法人番号または登録番号", ceo: "代表者名", person: "ご担当者名", phone: "電話番号", addr: "住所", cert: "事業者証明書類", opt: "任意", pick: "ファイルを選択", file: "画像(JPG・PNG)またはPDF", have: "登録済み・再アップロードで変更できます" },
  };
  const wordsOf = (c, l) => ({ ...(WORDS[l] || WORDS[langOf(c)]), ...(c === "대만" && (!l || l === "zh-Hant") ? { bizNo: "統一編號", bizPh: "8位數字" } : {}) });
  function abroadFields(v, q, solo, lang) {
    const w = wordsOf(v.country, lang), t = (ko, x) => (solo ? x : `${ko} · ${x}`);
    return `
      ${input("company", t("상호", w.company), v, { req: q, max: 60, auto: "organization" })}
      <div class="two">
        ${input("bizNo", t("사업자번호", w.bizNo), v, { req: q, max: 20, ph: w.bizPh })}
        ${input("ceo", `${t("대표자명", w.ceo)} (${w.opt})`, v, { max: 30 })}
      </div>
      <div class="two">
        ${input("person", t("담당자", w.person), v, { req: q, max: 30, auto: "name" })}
        ${input("phone", t("연락처", w.phone), v, { req: q, max: 30, type: "tel", auto: "tel" })}
      </div>
      ${input("addr", t("주소", w.addr), v, { req: q, max: 120, auto: "street-address" })}
      <label><span class="lb">${t("사업자 증명 서류", w.cert)} (${w.opt})</span>
        <span class="file${v.hasCert ? " on" : ""}"><input type="file" name="cert" accept="image/*,application/pdf">
          <span class="btn">${w.pick}</span><span class="nm" data-empty="${esc(w.file)}">${v.hasCert ? w.have : w.file}</span></span>
      </label>`;
  }

  // 정산 담당자(세금계산서 · 입금). 비어 있으면 발주 담당자와 같은 사람이에요. 그래서 '동일'에 체크하면 빈 값으로 보내요
  function taxWho(v, q) {
    const same = !(v.taxPerson || v.taxPhone);
    return `<div class="tax-who" data-req="${q ? 1 : ""}">
        <span class="lb" style="font-size:13px;color:#4e5968">정산 담당자 (세금계산서 · 입금)</span>
        <label class="same"><input type="checkbox" name="taxSame"${same ? " checked" : ""}><span>발주 담당자와 동일</span></label>
        <div class="two"${same ? " hidden" : ""}>
          ${input("taxPerson", "정산 담당자", v, { max: 30 })}
          ${input("taxPhone", "정산 담당자 연락처", v, { max: 30, type: "tel" })}
        </div>
      </div>`;
  }

  /** 정보 칸 HTML. v = 지금 값(v.country 가 해외면 해외 양식), req = 필수 표시 · 확인, certNote = 사업자등록증 안내,
   *  solo = 해외 양식을 한 언어로만, lang = 그 언어 (없으면 나라에 맞춰), pickCountry = 나라 고르기 칸도 (고르면 bind 가 양식을 바꿔요) */
  function fields(v = {}, opt = {}) {
    style();
    if (opt.pickCountry) return `${countrySelect(v.country)}<div class="pf-body">${fields(v, { ...opt, pickCountry: false })}</div>`;
    const q = opt.req !== false;
    if (opt.solo || abroad(v.country)) return abroadFields(v, q, opt.solo, opt.lang);
    return `
      ${input("company", "상호", v, { req: q, max: 60, auto: "organization" })}
      <div class="two">
        ${input("bizNo", "사업자번호", v, { req: q, max: 12, ph: "000-00-00000", im: "numeric" })}
        ${input("ceo", "대표자명", v, { req: q, max: 30 })}
      </div>
      <div class="two">
        ${input("bizType", "업태", v, { req: q, max: 100, ph: "예: 소매" })}
        ${input("bizItem", "종목", v, { req: q, max: 200, ph: "예: 문구, 잡화" })}
      </div>
      <div class="two">
        ${input("person", "발주 담당자", v, { req: q, max: 30, auto: "name" })}
        ${input("phone", "연락처", v, { req: q, max: 30, type: "tel", auto: "tel" })}
      </div>
      ${taxWho(v, q)}
      <div class="pf-row">${input("addr", "사업장 주소", v, { req: q, max: 120, auto: "street-address" })}<button type="button" class="sub" data-pf="addr">주소 검색</button></div>
      ${input("addr2", "상세 주소", v, { max: 80, ph: "층 · 호수" })}
      ${input("taxEmail", "세금계산서 받을 메일", v, { req: q, max: 100, type: "email", auto: "email" })}
      ${opt.sameEmail ? `<button type="button" class="link" data-pf="same">가입 메일과 같게</button>` : ""}
      <label><span class="lb">사업자등록증${q && !v.hasCert ? R : ""}</span>
        <span class="file${v.hasCert ? " on" : ""}"><input type="file" name="cert" accept="image/*,application/pdf"${q && !v.hasCert ? " required" : ""}>
          <span class="btn">파일 선택</span><span class="nm">${v.hasCert ? "등록되어 있어요 · 새로 올리면 바뀌어요" : "사진(JPG · PNG) 또는 PDF"}</span></span>
      </label>
      ${opt.certNote ? `<p class="note">${opt.certNote}</p>` : ""}`;
  }

  /** 주소 검색(다음 우편번호) · 사업자번호 모양 · 파일 이름 · '가입 메일과 같게' */
  function bind(root, opt = {}) {
    const body = root.querySelector(".pf-body"), sel = root.querySelector('select[name="country"]');
    if (opt.pick && body && sel) sel.addEventListener("change", () => {
      // 적은 내용은 남겨 두고 고른 나라의 양식으로 바꿔요
      const v = { ...opt.pick.v, country: sel.value };
      for (const k of KEYS) { const x = body.querySelector(`[name="${k}"]`); if (x) v[k] = x.value; }
      if (body.querySelector('[name="taxSame"]')?.checked) v.taxPerson = v.taxPhone = "";
      opt.pick.v = v;
      body.innerHTML = fields(v, opt.pick.opt);
      bindBody(body, opt);
    });
    bindBody(root, opt);
  }
  function bindBody(root, opt) {
    const el = (n) => root.querySelector(`[name="${n}"]`);
    const home = !!root.querySelector('[name="taxEmail"]');   // 국내 양식일 때만 사업자번호를 000-00-00000 모양으로
    root.querySelector('[data-pf="addr"]')?.addEventListener("click", () => searchAddr((a) => { el("addr").value = a; el("addr2").focus(); }));
    if (home) el("bizNo")?.addEventListener("input", (e) => {
      const d = e.target.value.replace(/\D/g, "").slice(0, 10);
      e.target.value = d.length > 5 ? `${d.slice(0, 3)}-${d.slice(3, 5)}-${d.slice(5)}` : d.length > 3 ? `${d.slice(0, 3)}-${d.slice(3)}` : d;
    });
    const same = el("taxSame");
    if (same) {
      const box = same.closest(".tax-who"), two = box.querySelector(".two");
      const show = () => { two.hidden = same.checked; for (const x of two.querySelectorAll("input")) x.required = !same.checked && !!box.dataset.req; };
      same.addEventListener("change", () => { show(); if (!same.checked) el("taxPerson").focus(); });
      show();
    }
    root.querySelector('[data-pf="same"]')?.addEventListener("click", () => { const m = opt.email && opt.email(); if (m) el("taxEmail").value = m; });
    el("cert")?.addEventListener("change", (e) => {
      const f = e.target.files[0], box = e.target.closest(".file");
      box.classList.toggle("on", !!f);
      box.querySelector(".nm").textContent = f ? f.name : box.querySelector(".nm").dataset.empty || "사진(JPG · PNG) 또는 PDF";
    });
  }

  let daum = null;
  function searchAddr(done) {
    const open = () => new window.daum.Postcode({ oncomplete: (d) => done(d.roadAddress || d.jibunAddress || d.address) }).open();
    if (window.daum && window.daum.Postcode) return open();
    if (!daum) daum = new Promise((ok, no) => {
      const s = document.createElement("script");
      s.src = "https://t1.daumcdn.net/mapjsapi/bundle/postcode/prod/postcode.v2.js";
      s.onload = ok; s.onerror = no; document.head.appendChild(s);
    });
    daum.then(open, () => { daum = null; alert("주소 검색을 열지 못했어요. 주소를 직접 적어 주세요."); });
  }

  const KEYS = ["company", "bizNo", "ceo", "bizType", "bizItem", "person", "phone", "taxPerson", "taxPhone", "addr", "addr2", "taxEmail"];
  /** 폼 → { profile, cert } (cert: 고른 파일이 있을 때만) */
  async function read(form) {
    const profile = {};
    for (const k of KEYS) if (form.elements[k]) profile[k] = form.elements[k].value.trim();
    if (form.elements.taxSame && form.elements.taxSame.checked) profile.taxPerson = profile.taxPhone = "";
    if (form.elements.country) profile.country = form.elements.country.value;
    const f = form.elements.cert && form.elements.cert.files[0];
    return { profile, cert: f ? await fileData(f) : null };
  }

  // 사진은 긴 변 2000px JPEG로 줄여서 보내요 (PDF · HEIC 는 그대로, 8MB까지)
  async function fileData(file) {
    const b64 = (buf) => { let s = ""; const a = new Uint8Array(buf); for (let i = 0; i < a.length; i += 0x8000) s += String.fromCharCode.apply(null, a.subarray(i, i + 0x8000)); return btoa(s); };
    const type = (file.type || "").toLowerCase();
    if (/^image\/(jpeg|png|webp|gif|bmp)$/.test(type)) {
      try {
        const bmp = await createImageBitmap(file);
        const k = Math.min(1, 2000 / Math.max(bmp.width, bmp.height));
        const c = document.createElement("canvas");
        c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
        const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(bmp, 0, 0, c.width, c.height);
        const blob = await new Promise((ok) => c.toBlob(ok, "image/jpeg", 0.85));
        if (blob) return { name: file.name.replace(/\.\w+$/, "") + ".jpg", type: "image/jpeg", data: b64(await blob.arrayBuffer()) };
      } catch {}
    }
    const t = type === "application/pdf" || /\.pdf$/i.test(file.name) ? "application/pdf" : /\.hei[cf]$/i.test(file.name) ? "image/heic" : type;
    if (!/^(image\/(jpeg|png|webp|heic)|application\/pdf)$/.test(t)) throw new Error("사업자등록증은 사진(JPG · PNG) 또는 PDF로 올려 주세요");
    if (file.size > 8 * 1024 * 1024) throw new Error("사업자등록증 파일이 너무 커요 (8MB까지)");
    return { name: file.name, type: t, data: b64(await file.arrayBuffer()) };
  }

  /** 가운데 창. html 안의 <form> 을 돌려줘요 */
  function modal(html) {
    style();
    const d = document.createElement("dialog");
    d.className = "pf-dlg";
    d.innerHTML = `<div class="in">${html}</div>`;
    document.body.appendChild(d);
    d.addEventListener("close", () => d.remove());
    d.showModal();
    return d;
  }

  window.ProfileForm = { fields, bind, read, fileData, modal, esc, KEYS, countrySelect, abroad, langOf, HOME, COUNTRIES };
})();
