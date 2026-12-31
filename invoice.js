// 인보이스 (관리자) — 해외 발주를 골라 영문 인보이스 한 장으로 합산하고, PDF를 붙여 메일로 보내요.
// 발주 고르기는 거래명세서(statement.js)와 같은 화면을 써요 (state.pickFor === "inv").
// 우리 회사 주소 · 입금 계좌 · 서명은 누구나 볼 수 있는 이 파일에 적지 않아요. 구글 시트의 숨긴 '인보이스 설정' 탭에서 로그인한 뒤에만 받아 와요.
(function () {
  "use strict";

  const A = window.AdminOrders, D = window.OrderDoc, S = window.Statement;
  if (!A || !D || !S || !document.getElementById("invView")) return;
  const { state, render, toast } = A;
  const { esc, num, kst } = D;
  const $i = (id) => document.getElementById(id);
  const on = (id, ev, fn) => { const el = $i(id); if (el) el.addEventListener(ev, fn); };
  const pad = (n) => String(n).padStart(2, "0");
  const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch { return d; } };
  const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
  const KEY = { r: "samyo-inv-receivers", names: "samyo-inv-names", cc: "samyo-stmt-cc", fee: "samyo-inv-feelabel" };
  const DEFAULT_CC = "contact@sammyostore.com", DEFAULT_FEE = "Delivery fee (EMS)";

  const today = () => { const k = kst(new Date().toISOString()); return `${k.y}-${pad(k.m)}-${pad(k.d)}`; };
  const r2 = (n) => Math.round((Number(n) + 1e-9) * 100) / 100;
  const usd = (n) => "$" + (Number(n) || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  // ---- 품목 영문 이름 ---- (고친 이름은 이 컴퓨터에 기억해요)
  const EN = {
    "고양이 사인보드": "Cat Signboard", "사인보드": "Signboard", "마그넷": "Magnet", "마우스패드": "Mouse Pad", "맥세이프 카드지갑": "MagSafe Card Wallet",
    "맥세이프톡": "MagSafe Grip", "메시지 카드": "Message Card", "스티커": "Sticker", "카드 스티커": "Card Sticker", "아크릴 표지판": "Acrylic Sign", "에코백": "Tote Bag",
    "엽서": "Postcard", "키링": "Keyring", "포스터": "Poster", "핀 뱃지": "Pin Badge",
    "부적": "Lucky Charm", "일반": "Standard", "모션": "Motion", "양면": "Double-sided", "랜덤팩": "Random Pack", "리무버블": "Removable",
  };
  function enName(cat) {
    const own = load(KEY.names, {})[cat];
    if (own) return own;
    if (EN[cat]) return EN[cat];
    const m = /^([^()]+) \(([^()]+)\)$/.exec(cat);
    return m && EN[m[1]] && (EN[m[2]] || /^[\x20-\x7e]+$/.test(m[2])) ? `${EN[m[1]]} (${EN[m[2]] || m[2]})` : cat;
  }

  // ---- 나라 ----
  const countryOf = (name) => ((window.ORDER_CONFIG || {}).countries || []).find((c) => c.name === name) || {};
  const countryEn = (name) => (/\(([^)]+)\)/.exec(countryOf(name).label || "") || [])[1] || "";

  // ---- 서버에서 받는 우리 정보 ----
  let cfg = null, used = [];   // cfg = 회사 · 계좌 · 서명, used = 이미 보낸 인보이스 [{ no, orders }]
  const accounts = { list: null };
  const adminKey = () => window.AdminKey.get();
  async function loadInfo(force) {
    if (cfg && !force) return;
    const r = await window.OrderAPI.invoiceInfo(adminKey());
    cfg = r.info || {}; used = r.used || [];
  }
  async function loadAccounts() {
    if (accounts.list) return;
    accounts.list = (await window.OrderAPI.accounts(adminKey())).accounts || [];
  }

  // ---- 발주 → 인보이스 (엑셀 양식처럼 품목 + 단가가 같은 것끼리 한 줄) ----
  function build(ids) {
    const orders = ids.map((id) => state.orders.find((o) => o.id === id)).filter((o) => o && o.fx > 0)
      .sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)));
    const map = new Map();
    let ask = 0;
    for (const o of orders) for (const g of D.view(o).groups) for (const l of g.lines) {
      const q = Number(l.qty) || 0, p = Number(l.price) || 0;
      if (!q) continue;
      if (!p) ask++;
      const k = g.category + "\u0000" + p;
      if (!map.has(k)) map.set(k, { cat: g.category, price: p, qty: 0 });
      map.get(k).qty += q;
    }
    const lines = [...map.values()].map((l) => ({ ...l, amount: r2(l.price * l.qty) }));
    const first = [...new Set(lines.map((l) => l.cat))];
    lines.sort((a, b) => first.indexOf(a.cat) - first.indexOf(b.cat) || b.price - a.price);
    const qty = lines.reduce((a, l) => a + l.qty, 0), goods = r2(lines.reduce((a, l) => a + l.amount, 0));
    return { orders, lines, cats: first, qty, goods, ask, companies: [...new Set(orders.map((o) => (o.customer || {}).company).filter(Boolean))] };
  }

  // ---- 입력값 ----
  const blankDoc = () => ({ no: "", date: today(), feeLabel: load(KEY.fee, DEFAULT_FEE), fee: "", note: "", sign: true });
  let doc = blankDoc(), noTouched = false, model = null;
  const company = () => (model && model.companies[0]) || "";
  function account() {
    const o = model && model.orders[0], list = accounts.list || [];
    return (o && (list.find((a) => a.id === o.accountId) || list.find((a) => a.company === company()))) || {};
  }
  function receiver() {
    const a = account(), c = (model && model.orders[0] && model.orders[0].customer) || {}, en = countryEn(a.country);
    const base = {
      name: company(), addr: [[a.addr, a.addr2].filter(Boolean).join(", "), en].filter(Boolean).join("\n"),
      tel: a.phone || c.phone || "", person: a.person || c.person || "", tax: a.bizNo || "",
    };
    return Object.assign(base, load(KEY.r, {})[company()] || {});
  }
  const hasFee = () => String(doc.fee).trim() !== "" && Number(doc.fee) >= 0;
  const fee = () => (hasFee() ? r2(doc.fee) : 0);
  const total = () => r2(model.goods + fee());

  // 번호: KPL-날짜. 같은 날 다른 발주로 이미 보냈으면 -2, -3 … 같은 발주를 다시 보내면 같은 번호
  const orderKey = (list) => list.slice().sort().join(",");
  function nextNo() {
    const base = `KPL-${doc.date || today()}`, mine = orderKey(model.orders.map((o) => o.id));
    const same = used.filter((u) => u.no === base || u.no.startsWith(base + "-"));
    const again = same.find((u) => orderKey(u.orders) === mine);
    if (again) return again.no;
    let n = 1, no = base;
    while (same.some((u) => u.no === no)) no = `${base}-${++n}`;
    return no;
  }

  // ---- 인보이스 모양 ----
  const rowsOf = (list) => list.filter(([, v]) => v).map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join("");
  const signSrc = () => (/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test((cfg || {}).signature || "") ? cfg.signature : "");
  function html() {
    const m = model, c = cfg || {}, r = receiver();
    return `<div class="doc stmt inv">
      <div class="doc-head stmt-head">
        <div><p class="doc-eyebrow">SAMMYO STORE</p><h1>INVOICE</h1>
          <p class="doc-meta">No. <b>${esc(doc.no)}</b>  ·  Date ${esc(doc.date)}</p></div>
        <img class="stmt-logo" src="images/logo.png" alt="" />
      </div>
      <div class="stmt-parties">
        <section class="stmt-party"><h4>From</h4><dl>${rowsOf([["Company", c.sellerName], ["Address", c.sellerAddr], ["Tel", c.sellerTel], ["Email", c.sellerEmail]])}</dl></section>
        <section class="stmt-party"><h4>Bill To</h4><dl>${rowsOf([["Company", r.name], ["Address", r.addr], ["Tel", r.tel], ["Attn", r.person], ["Tax ID", r.tax]])}</dl></section>
      </div>
      <p class="inv-greet">We value your business and charge the amount as follows.</p>
      <div class="stmt-total">
        <div><span>TOTAL AMOUNT (USD)</span><strong>${usd(total())}</strong></div>
        <dl>
          <div><dt>Subtotal</dt><dd>${usd(m.goods)}</dd></div>
          <div><dt>Delivery fee</dt><dd>${hasFee() ? usd(fee()) : "—"}</dd></div>
          <div><dt>Total quantity</dt><dd>${num(m.qty)} pcs</dd></div>
        </dl>
      </div>
      <div class="stmt-scroll"><table class="inv-table">
        <colgroup><col class="i-no" /><col /><col class="i-q" /><col class="i-p" /><col class="i-a" /></colgroup>
        <thead><tr><th>No.</th><th>Description</th><th>Quantity</th><th>Unit price</th><th>Amount</th></tr></thead>
        <tbody>${m.lines.map((l, i) => `<tr><td>${i + 1}</td><td>${esc(enName(l.cat))}</td><td>${num(l.qty)}</td><td>${usd(l.price)}</td><td>${usd(l.amount)}</td></tr>`).join("")}
          ${hasFee() ? `<tr class="fee"><td></td><td colspan="3">${esc(doc.feeLabel || DEFAULT_FEE)}</td><td>${usd(fee())}</td></tr>` : ""}</tbody>
        <tbody class="inv-sum"><tr class="gap" aria-hidden="true"><td colspan="5"></td></tr><tr class="tot"><td colspan="2">TOTAL (USD)</td><td>${num(m.qty)}</td><td></td><td>${usd(total())}</td></tr></tbody>
      </table></div>
      <p class="inv-ref">Order No. ${esc(m.orders.map((o) => o.id).join(", "))}</p>
      <section class="inv-bank"><h4>Payment Information</h4><dl>${rowsOf([["Name of Bank", c.bankName], ["Branch of Bank", c.bankBranch]])}<div class="wide"><dt>Address of Bank</dt><dd>${esc(c.bankAddr)}</dd></div>${rowsOf([
        ["Telephone No. of Bank", c.bankTel], ["SWIFT Code", c.swift], ["Account Name", c.accName], ["Account No.", c.accNo]])}</dl></section>
      ${doc.note.trim() ? `<section class="stmt-note"><h4>Remarks</h4><p>${esc(doc.note)}</p></section>` : ""}
      <div class="inv-sign"><div><b>${esc(c.sellerName)}</b>${doc.sign && signSrc() ? `<img src="${signSrc()}" alt="" />` : '<span class="blank-sign"></span>'}<small>${esc(c.signer)}</small></div></div>
    </div>`;
  }

  function draw() {
    if (!state.inv) return;
    model = build(state.inv);
    if (!model.orders.length) { state.inv = null; render(); return; }
    if (!noTouched) { doc.no = nextNo(); $i("invNo").value = doc.no; }
    $i("invDoc").innerHTML = html();
    $i("invMeta").textContent = `${model.companies.join(", ")} · 발주 ${model.orders.length}건`;
    const c = cfg || {}, warn = [];
    if (cfg && !(c.bankName && c.accNo && c.swift)) warn.push("입금 계좌가 비어 있어요. 아래 '우리 회사 · 입금 계좌'에서 채워 주세요");
    if (model.ask) warn.push("가격이 정해지지 않은 상품이 있어 $0.00로 나와요");
    const ko = model.cats.filter((x) => /[가-힣]/.test(enName(x)));
    if (ko.length) warn.push(`영문 이름이 없는 품목이 있어요: ${ko.join(", ")}`);
    $i("invWarn").textContent = warn.join(" · ");
    $i("invWarn").hidden = !warn.length;
  }

  // ---- 입력 칸 ----
  const FIELDS = [["sellerName", "회사 이름"], ["sellerAddr", "회사 주소", 1], ["sellerTel", "전화"], ["sellerEmail", "메일"], ["signer", "서명 이름"],
    ["bankName", "은행 이름"], ["bankBranch", "지점"], ["bankAddr", "은행 주소", 1], ["bankTel", "은행 전화"], ["swift", "SWIFT 코드"], ["accName", "예금주"], ["accNo", "계좌번호"]];
  const field = (attr, label, v, area, ro) => `<label${area ? ' class="stmt-addr"' : ""}>${label}${area
    ? `<textarea ${attr} rows="2"${ro ? " readonly" : ""}>${esc(v)}</textarea>` : `<input ${attr} value="${esc(v)}" autocomplete="off"${ro ? " readonly" : ""} />`}</label>`;
  function fillForm() {
    const r = receiver(), staff = window.AdminKey.isStaff();
    $i("invNo").value = doc.no; $i("invDate").value = doc.date; $i("invFeeLabel").value = doc.feeLabel; $i("invFee").value = doc.fee;
    $i("invNote").value = doc.note; $i("invSign").checked = doc.sign;
    $i("invRecvFor").textContent = company() ? `${company()} 업체용으로 기억해요` : "";
    $i("invRecv").innerHTML = field('data-r="name"', "회사 이름", r.name) + field('data-r="addr"', "주소", r.addr, 1) + field('data-r="tel"', "전화", r.tel)
      + field('data-r="person"', "담당자", r.person) + field('data-r="tax"', "사업자번호", r.tax);
    $i("invNames").innerHTML = model.cats.map((c) => field(`data-cat="${esc(c)}"`, esc(c), enName(c))).join("");
    $i("invSeller").innerHTML = FIELDS.map(([k, l, a]) => field(`data-c="${k}"`, l, (cfg || {})[k] || "", a, staff)).join("");
    $i("invSaveRow").hidden = staff;
    $i("invSave").disabled = true;
  }
  on("invForm", "input", (e) => {
    const t = e.target;
    if (t.id === "invNo") { noTouched = !!t.value.trim(); doc.no = t.value.trim(); }
    else if (t.id === "invDate") doc.date = t.value || today();
    else if (t.id === "invFeeLabel") { doc.feeLabel = t.value; save(KEY.fee, t.value.trim() || DEFAULT_FEE); }
    else if (t.id === "invFee") doc.fee = t.value;
    else if (t.id === "invNote") doc.note = t.value;
    else if (t.id === "invSign") doc.sign = t.checked;
    else if (t.dataset.r) { const all = load(KEY.r, {}); all[company()] = Object.assign({}, all[company()], { [t.dataset.r]: t.value }); save(KEY.r, all); }
    else if (t.dataset.cat) { const n = load(KEY.names, {}); if (t.value.trim()) n[t.dataset.cat] = t.value.trim(); else delete n[t.dataset.cat]; save(KEY.names, n); }
    else if (t.dataset.c) { cfg = Object.assign({}, cfg, { [t.dataset.c]: t.value }); $i("invSave").disabled = false; }
    draw();
  });
  on("invSave", "click", async () => {
    if (!cfg) return;
    const btn = $i("invSave"); btn.disabled = true;
    try {
      await window.OrderAPI.saveInvoiceInfo(Object.fromEntries(FIELDS.map(([k]) => [k, String(cfg[k] || "").trim()])), adminKey());
      toast("우리 회사 · 입금 계좌를 저장했어요");
    } catch (e) { btn.disabled = false; toast(e.message); }
  });

  // ---- 열기 · 닫기 ----
  async function open(ids) {
    try { await loadInfo(true); }   // 계좌 · 번호를 모르고 만들면 안 되니 먼저 받아요
    catch (e) { failed(e); return false; }
    await loadAccounts().catch(() => {});
    state.inv = ids; state.stmt = null; state.pick = null; state.pickFor = ""; state.sel = null;
    doc = blankDoc(); noTouched = false;
    model = build(ids);
    doc.no = nextNo();
    fillForm();
    $i("invForm").open = true;
    render();
    if (window.matchMedia("(max-width: 1000px)").matches) window.scrollTo({ top: 0 });
    return true;
  }
  function failed(e) {
    const msg = String((e && e.message) || e);
    if (/관리자 키|다시 로그인/.test(msg) && window.AdminKey.expired) window.AdminKey.expired(msg); else toast(msg);
  }
  on("invBack", "click", () => { state.pick = new Set(state.inv || []); state.pickFor = "inv"; state.inv = null; render(); });

  const fileBase = () => `Invoice_${doc.no}_${company()}`.replace(/[\\/:*?"<>|]/g, "").replace(/\s+/g, " ").trim();
  function saveBlob(blob, name) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  // 메일에 붙는 것과 똑같은 PDF
  on("invPdf", "click", async (e) => {
    const btn = e.currentTarget, t = btn.textContent; btn.disabled = true; btn.textContent = "만드는 중…";
    try {
      const b = atob(await S.pdf(html())), u = new Uint8Array(b.length);
      for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
      saveBlob(new Blob([u], { type: "application/pdf" }), `${fileBase()}.pdf`);
    } catch (err) { toast(String((err && err.message) || "PDF를 만들지 못했어요")); }
    finally { btn.disabled = false; btn.textContent = t; }
  });
  on("invXlsx", "click", async (e) => {
    const btn = e.currentTarget; btn.disabled = true;
    try { saveBlob(await window.buildOrderXlsx(sheetSpec()), `${fileBase()}.xlsx`); }
    catch { toast("엑셀 파일을 만들지 못했어요"); }
    finally { btn.disabled = false; }
  });

  // ---- 엑셀 (B 번호 | C 품목 | D 수량 | E 단가 | F 금액) ----
  const T = { ink: "#1B2533", sub: "#4A5565", muted: "#8A919B", line: "#E7E5E2", fill: "#F2F1EF", red: "#B92F38", redSoft: "#FBECED", navy: "#1E4D76", navySoft: "#E9F0F6", white: "#FFFFFF" };
  const USD = '"$"#,##0.00', NUM = "#,##0";
  const ST = {
    eyebrow: { bold: true, size: 10, color: T.red }, title: { bold: true, size: 22, color: T.navy }, meta: { size: 10, color: T.muted },
    party: { bold: true, size: 11, color: T.white, bg: T.navy }, value: { size: 10, color: T.ink, wrap: true, border: T.line },
    grandLabel: { bold: true, size: 11, color: T.red, bg: T.redSoft }, grandValue: { bold: true, size: 16, color: T.red, bg: T.redSoft, align: "right", numFmt: USD },
    th: { bold: true, size: 10, color: T.navy, bg: T.navySoft }, thR: { bold: true, size: 10, color: T.navy, bg: T.navySoft, align: "right" },
    td: { size: 10, color: T.ink, border: T.fill }, q: { size: 10, color: T.ink, align: "right", numFmt: NUM, border: T.fill },
    p: { size: 10, color: T.sub, align: "right", numFmt: USD, border: T.fill }, a: { size: 10, bold: true, color: T.ink, align: "right", numFmt: USD, border: T.fill },
    tot: { bold: true, size: 11, color: T.white, bg: T.navy }, totQ: { bold: true, size: 11, color: T.white, bg: T.navy, align: "right", numFmt: NUM },
    totA: { bold: true, size: 12, color: T.white, bg: T.navy, align: "right", numFmt: USD },
    label: { size: 10, color: T.muted, border: T.line }, sign: { bold: true, size: 11, color: T.ink, align: "center" }, signer: { size: 10, color: T.sub, align: "center" },
  };
  function sheetSpec() {
    const m = model, c = cfg || {}, r = receiver(), rows = [];
    const add = (h, cells = []) => { rows.push({ h, cells }); return rows.length; };
    const lines = (v, w) => String(v || "").split(/\r?\n/).reduce((n, x) => n + Math.max(1, Math.ceil(x.length / w)), 0);
    add(18);
    add(20, [{ v: "SAMMYO STORE", s: "eyebrow", span: 5 }]);
    add(40, [{ v: "INVOICE", s: "title", span: 5 }]);
    add(22, [{ v: `No. ${doc.no}   ·   Date ${doc.date}`, s: "meta", span: 5 }]);
    add(12);
    add(28, [{ v: "  From", s: "party", span: 2 }, { v: "  Bill To", s: "party", span: 3 }]);
    const L = [c.sellerName, c.sellerAddr, c.sellerTel && `Tel. ${c.sellerTel}`, c.sellerEmail].filter(Boolean);
    const R = [r.name, r.addr, r.tel && `Tel. ${r.tel}`, r.person && `Attn. ${r.person}`, r.tax && `Tax ID ${r.tax}`].filter(Boolean);
    for (let i = 0; i < Math.max(L.length, R.length); i++)
      add(8 + 17 * Math.max(lines(L[i], 44), lines(R[i], 38)), [{ v: L[i] || "", s: "value", span: 2 }, { v: R[i] || "", s: "value", span: 3 }]);
    add(12);
    add(22, [{ v: "We value your business and charge the amount as follows.", s: "meta", span: 5 }]);
    const grand = { v: total(), s: "grandValue", span: 3 };
    add(40, [{ v: "  TOTAL AMOUNT (USD)", s: "grandLabel", span: 2 }, grand]);
    add(14);
    const headerRow = add(30, [{ v: "No.", s: "th" }, { v: "Description", s: "th" }, { v: "Quantity", s: "thR" }, { v: "Unit price", s: "thR" }, { v: "Amount", s: "thR" }]);
    const a = rows.length + 1;
    m.lines.forEach((l, i) => { const n = rows.length + 1; add(26, [{ v: i + 1, s: "td" }, { v: enName(l.cat), s: "td" }, { v: l.qty, s: "q" }, { v: l.price, s: "p" }, { f: `D${n}*E${n}`, v: l.amount, s: "a" }]); });
    const z = rows.length;
    if (hasFee()) add(26, [{ v: "", s: "td" }, { v: doc.feeLabel || DEFAULT_FEE, s: "td", span: 3 }, { v: fee(), s: "a" }]);
    const last = rows.length;
    const t = add(34, [{ v: "  TOTAL (USD)", s: "tot", span: 2 }, { f: `SUM(D${a}:D${z})`, v: m.qty, s: "totQ" }, { v: "", s: "tot" }, { f: `SUM(F${a}:F${last})`, v: total(), s: "totA" }]);
    grand.f = `F${t}`;
    add(22, [{ v: `Order No. ${m.orders.map((o) => o.id).join(", ")}`, s: "meta", span: 5 }]);
    add(14);
    add(28, [{ v: "  Payment Information", s: "party", span: 5 }]);
    for (const [k, v] of [["Name of Bank", c.bankName], ["Branch of Bank", c.bankBranch], ["Address of Bank", c.bankAddr], ["Telephone No. of Bank", c.bankTel], ["SWIFT Code", c.swift], ["Account Name", c.accName], ["Account No.", c.accNo]])
      if (v) add(8 + 17 * lines(v, 46), [{ v: k, s: "label", span: 2 }, { v, s: "value", span: 3 }]);
    if (doc.note.trim()) { add(12); for (const x of ["Remarks", ...doc.note.split(/\r?\n/)]) add(22, [{ v: x, s: "meta", span: 5 }]); }
    add(20);
    const off = { v: "", s: "signer", span: 2 };
    add(24, [off, { v: c.sellerName || "", s: "sign", span: 3 }]);
    const sr = add(52);
    add(22, [off, { v: c.signer || "", s: "signer", span: 3 }]);
    const images = doc.sign && signSrc() ? [{ base64: signSrc(), col: 3.35, row: sr - 1 + 0.1, width: 170, height: 42 }] : [];
    return { title: fileBase(), sheetName: "INVOICE", widths: [18, 56, 270, 90, 110, 130, 18], startCol: 2, headerRow, rows, styles: ST, images };
  }

  // ---- 발행: PDF를 붙여 메일로 ----
  const LANGS = [["en", "영어"], ["zh-Hant", "중국어 (번체)"], ["zh-Hans", "중국어 (간체)"], ["ja", "일본어"]];
  const MON = "January February March April May June July August September October November December".split(" ");
  const BLANK = { en: "(ship date)", "zh-Hant": "（預計出貨日）", "zh-Hans": "（预计发货日）", ja: "（発送予定日）", ko: "(예상 발송일)" };
  function dateText(v, lang) {
    const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(v || "");
    if (!m) return BLANK[lang];
    return lang === "en" ? `${MON[m[2] - 1]} ${+m[3]}, ${m[1]}` : lang === "ko" ? `${+m[2]}월 ${+m[3]}일` : `${m[1]}年${+m[2]}月${+m[3]}日`;
  }
  const SUBJ = { en: "[SAMMYO STORE] Invoice {no}", "zh-Hant": "[SAMMYO STORE] 訂單請款單（Invoice）{no}", "zh-Hans": "[SAMMYO STORE] 订单付款单（Invoice）{no}", ja: "[SAMMYO STORE] ご注文のインボイス {no}" };
  const BODY = {
    en: (v) => [`Dear ${v.to},`, "", `This is ${v.me} from SAMMYO STORE.`, "", "Thank you very much for your order.", `Please find attached the invoice (No. ${v.no}) for your order.`,
      "Once we receive your payment to the bank account below, we will start preparing your items.", "",
      `- Total amount: ${v.amount} USD (${v.fee ? "delivery fee included" : "delivery fee not included"})`, ...v.bank, `- Estimated ship date: ${v.ship}`, "",
      `Based on our current stock, your order is expected to ship on ${v.ship}.`, "", "If you have any questions, please feel free to contact us at any time.", "", "Best regards,", "", v.me, "SAMMYO STORE"],
    "zh-Hant": (v) => [`${v.to} 您好：`, "", `我是 SAMMYO STORE 的 ${v.me}。`, "", "非常感謝您訂購我們的商品。", `隨信附上本次訂單的請款單（Invoice No. ${v.no}）。`,
      "確認款項匯入以下帳戶後，我們將開始為您備貨。", "", `- 總金額：${v.amount} USD（${v.fee ? "含運費" : "不含運費"}）`, ...v.bank, `- 預計出貨日：${v.ship}`, "",
      `依目前庫存狀況，您的訂單預計於 ${v.ship} 出貨。`, "", "如有任何問題，歡迎隨時與我們聯絡。", "", "敬祝 商祺", "", v.me, "SAMMYO STORE"],
    "zh-Hans": (v) => [`${v.to} 您好：`, "", `我是 SAMMYO STORE 的 ${v.me}。`, "", "非常感谢您订购我们的商品。", `随信附上本次订单的付款单（Invoice No. ${v.no}）。`,
      "确认款项汇入以下账户后，我们将开始为您备货。", "", `- 总金额：${v.amount} USD（${v.fee ? "含运费" : "不含运费"}）`, ...v.bank, `- 预计发货日：${v.ship}`, "",
      `按目前库存情况，您的订单预计于 ${v.ship} 发货。`, "", "如有任何问题，欢迎随时与我们联系。", "", "此致敬礼", "", v.me, "SAMMYO STORE"],
    ja: (v) => [`${v.to} 御中`, "", `いつもお世話になっております。SAMMYO STORE の ${v.me} です。`, "", "このたびはご注文いただき、誠にありがとうございます。", `ご注文のインボイス（No. ${v.no}）を添付いたします。`,
      "下記口座へのご入金を確認後、商品の準備を開始いたします。", "", `- 合計金額：${v.amount} USD（${v.fee ? "送料込み" : "送料別"}）`, ...v.bank, `- 発送予定日：${v.ship}`, "",
      `現在の在庫状況では、${v.ship}に発送予定です。`, "", "ご不明な点がございましたら、いつでもお気軽にお問い合わせください。", "", "よろしくお願いいたします。", "", v.me, "SAMMYO STORE"],
    ko: (v) => [`${v.to} 담당자님, 안녕하세요.`, "", `SAMMYO STORE의 ${v.me}입니다.`, "", "주문해 주셔서 진심으로 감사드립니다.", `주문하신 건의 인보이스(No. ${v.no})를 첨부해 드립니다.`,
      "아래 계좌로 입금이 확인되면 상품 준비를 시작하겠습니다.", "", `- 합계 금액: ${v.amount} USD (${v.fee ? "배송비 포함" : "배송비 별도"})`, ...v.bank, `- 예상 발송일: ${v.ship}`, "",
      `현재 재고 상황으로는 ${v.ship}에 발송될 예정입니다.`, "", "궁금하신 점이 있으면 언제든 편하게 문의해 주세요.", "", "감사합니다.", "", v.me, "SAMMYO STORE"],
  };
  const SHORT = {
    en: (v) => `[SAMMYO STORE] We have emailed the invoice (No. ${v.no}) for your order. Total: ${v.amount} USD. We will prepare your items once payment is received, and the estimated ship date is ${v.ship}. Thank you!`,
    "zh-Hant": (v) => `[SAMMYO STORE] 您的訂單請款單（No. ${v.no}）已寄至您的電子郵件。總金額 ${v.amount} USD。確認收款後即開始備貨，預計於 ${v.ship} 出貨。謝謝您！`,
    "zh-Hans": (v) => `[SAMMYO STORE] 您的订单付款单（No. ${v.no}）已发送至您的电子邮箱。总金额 ${v.amount} USD。确认收款后即开始备货，预计于 ${v.ship} 发货。谢谢您！`,
    ja: (v) => `[SAMMYO STORE] ご注文のインボイス（No. ${v.no}）をメールでお送りしました。合計 ${v.amount} USD。ご入金確認後に商品を準備し、${v.ship}に発送予定です。ありがとうございます。`,
  };
  let iss = null;   // { lang, ship } 지금 열린 발행 창
  function values(lang) {
    const c = cfg || {};
    return {
      to: receiver().name || company(), me: c.signer || "SAMMYO STORE", no: doc.no, amount: usd(total()), fee: hasFee(), ship: dateText($i("invShip").value, lang),
      bank: [["Bank", [c.bankName, c.bankBranch].filter(Boolean).join(" / ")], ["SWIFT Code", c.swift], ["Account Name", c.accName], ["Account No.", c.accNo]].filter(([, v]) => v).map(([k, v]) => `- ${k}: ${v}`),
    };
  }
  function refresh(regen) {
    if (!iss) return;
    const ship = $i("invShip").value, now = dateText(ship, iss.lang), old = dateText(iss.ship, iss.lang), v = values(iss.lang);
    for (const [id, make] of [["invBody", (x) => BODY[iss.lang](x).join("\n")], ["invShort", SHORT[iss.lang]]]) {
      const el = $i(id);
      if (regen) el.dataset.dirty = "";
      if (!el.dataset.dirty) el.value = make(v);
      else if (old !== now) el.value = el.value.split(old).join(now);   // 직접 고친 내용은 날짜만 바꿔 넣어요
    }
    if (regen) $i("invSubj").value = SUBJ[iss.lang].replace("{no}", doc.no);
    iss.ship = ship;
    $i("invKo").textContent = BODY.ko(values("ko")).join("\n");
    $i("invShipTxt").textContent = ship ? `메일에 "${dateText(ship, "ko")}에 발송될 예정"으로 들어가요` : "날짜를 고르면 메일 내용에 들어가요";
  }
  function openIssue() {
    if (!model || !state.inv) return;
    const c = cfg || {};
    if (!(c.bankName && c.accNo && c.swift)) { toast("입금 계좌를 먼저 채워 주세요"); $i("invForm").open = true; $i("invMine").open = true; return; }
    if (!doc.no) { toast("인보이스 번호를 넣어 주세요"); return; }
    if (String(doc.fee).trim() !== "" && !hasFee()) { toast("배송비를 숫자로 넣어 주세요"); $i("invFee").focus(); return; }
    const a = account(), lang = countryOf(a.country).lang || "en";
    iss = { lang, ship: "" };
    $i("invSum").textContent = `${company()} · ${doc.no} · ${usd(total())}${hasFee() ? "" : " · 배송비 미포함"}`;
    $i("invTo").value = a.taxEmail || a.email || "";
    $i("invCc").value = load(KEY.cc, DEFAULT_CC);
    $i("invLang").innerHTML = LANGS.map(([k, l]) => `<option value="${k}"${k === lang ? " selected" : ""}>${l}</option>`).join("");
    $i("invFile").textContent = `${fileBase()}.pdf`;
    $i("invShip").value = ""; $i("invShip").min = today();
    $i("invErr").hidden = true;
    refresh(true);
    $i("invDialog").showModal();
    S.loadPdf().catch(() => {});   // PDF 도구를 미리 받아 둬요
  }
  async function send() {
    if (!iss || !model) return;
    const err = (m) => { $i("invErr").textContent = m; $i("invErr").hidden = false; };
    $i("invErr").hidden = true;
    const to = $i("invTo").value.trim(), cc = $i("invCc").value.trim(), ship = $i("invShip").value;
    if (!ship) { err("예상 발송일을 골라 주세요"); $i("invShip").focus(); return; }
    if (!to) { err("받는 메일 주소를 넣어 주세요"); $i("invTo").focus(); return; }
    const bad = `${to},${cc}`.split(/[,;\s]+/).filter((x) => x && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x));
    if (bad.length) { err(`메일 주소를 확인해 주세요: ${bad[0]}`); return; }
    if (!confirm(`${to} 로 인보이스 메일을 보낼까요?\n\n${doc.no} · ${usd(total())}${hasFee() ? "" : "\n※ 배송비가 들어 있지 않아요"}${cc ? `\n참조: ${cc}` : ""}`)) return;
    const btn = $i("invSend");
    btn.disabled = true;
    try {
      btn.textContent = "PDF 만드는 중…";
      const pdf = await S.pdf(html());
      if (!pdf) throw new Error("인보이스 PDF를 만들지 못했어요");
      btn.textContent = "보내는 중…";
      const ids = model.orders.map((o) => o.id);
      const res = await window.OrderAPI.sendInvoice({
        to, cc, subject: $i("invSubj").value.trim(), body: $i("invBody").value, pdf, filename: fileBase(),
        no: doc.no, company: company(), shipDate: ship, amount: total(), orders: ids,
        mark: !S.ownOnly(to),   // 우리 주소로 보낸 시험 발송은 체크하지 않아요
      }, adminKey());
      const marked = (res && res.issued) || {};
      for (const o of state.orders) if (marked[o.id]) o.issued = marked[o.id];
      used.push({ no: doc.no, orders: ids });
      save(KEY.cc, cc);
      $i("invDialog").close();
      toast(`${company()}에 인보이스 메일을 보냈어요${res && res.from ? ` (보낸 주소 ${res.from})` : ""}`);
    } catch (e) {
      const msg = String((e && e.message) || e);
      if (/관리자 키|다시 로그인/.test(msg)) { $i("invDialog").close(); failed(e); return; }
      err(msg);
    } finally { btn.disabled = false; btn.textContent = "메일 보내기"; }
  }
  on("invIssue", "click", openIssue);
  on("invCancel", "click", () => $i("invDialog").close());
  on("invSend", "click", send);
  on("invShip", "input", () => refresh(false));
  on("invLang", "change", (e) => {
    if (($i("invBody").dataset.dirty || $i("invShort").dataset.dirty) && !confirm("언어를 바꾸면 직접 고친 내용이 기본 문구로 돌아가요. 바꿀까요?")) { e.target.value = iss.lang; return; }
    iss.lang = e.target.value; refresh(true);
  });
  for (const id of ["invBody", "invShort"]) on(id, "input", (e) => { e.target.dataset.dirty = "1"; });
  on("invReset", "click", () => refresh(true));
  on("invShortCopy", "click", async () => {
    try { await navigator.clipboard.writeText($i("invShort").value); toast("짧은 안내 문구를 복사했어요"); }
    catch { $i("invShort").select(); toast("Ctrl+C 로 복사해 주세요"); }
  });
  // 로그아웃하면 계좌 · 거래처 정보를 화면에서 지워요
  document.addEventListener("admin-key", (e) => { if (!e.detail) { cfg = null; used = []; accounts.list = null; state.inv = null; $i("invDoc").innerHTML = ""; $i("invSeller").innerHTML = ""; $i("invRecv").innerHTML = ""; if ($i("invDialog").open) $i("invDialog").close(); } });

  window.Invoice = { open, onRender: draw, sum: (ids) => { const m = build(ids); return { n: m.orders.length, amount: usd(m.goods), companies: m.companies }; } };
})();
