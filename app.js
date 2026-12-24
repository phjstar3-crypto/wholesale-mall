(function () {
  "use strict";

  const CFG = window.ORDER_CONFIG || {};
  // 사입가 비율: 로그인한 거래처 등급의 비율 (gate.js 가 넣어 줘요). 없으면 config.js 기본값
  const RATE = window.BASE_RATE > 0 ? window.BASE_RATE : (CFG.wholesaleRate > 0 ? CFG.wholesaleRate : 1);
  const GRADE = window.PRICE_GRADE || "";
  // 해외 회원: 1달러 = FX원. 소비자가 없이 달러 사입가만 보여요 (환산은 order-doc.js 의 view). 국내는 0
  const FX = window.PRICE_FX > 0 ? window.PRICE_FX : 0;
  const CART_KEY = "samyo-wholesale-cart";
  const FORM_KEY = "samyo-wholesale-form";
  const TITLE = `${CFG.shopName || ""} ${CFG.pageTitle || "사입 주문"}`.trim();
  const EDIT_KEY = "samyo-edit"; // 발주 내역에서 '수정하기'를 누르면 orders.js 가 넣어 둬요

  // ---- 데이터 정리 ----
  // 형식: [상품명, SKU, 카테고리, 판매가] — 사진은 images/<SKU>.jpg (data/images.js 목록에 있는 것만)
  const hasImage = new Set(window.PRODUCT_IMAGES || []);
  const discontinued = new Set(window.DISCONTINUED_SKUS || []);   // 단종·단종예정은 주문 화면에서 뺌
  // 신상품: data/new.js 의 날짜부터 newDays 동안 NEW 표시
  const NEW_MS = (CFG.newDays > 0 ? CFG.newDays : 30) * 86400000;
  function isNewSku(sku) {
    const d = Date.parse(`${(window.NEW_PRODUCTS || {})[sku] || ""}T00:00:00+09:00`);
    return Number.isFinite(d) && Date.now() - d < NEW_MS;
  }
  // 제품별 사입가 비율: 관리자가 주문 화면(미리보기)에서 바꾼 것. 없으면 기본 비율(RATE)
  let RATES = window.PRODUCT_RATES || {};
  const rateOf = (sku) => (RATES[sku] > 0 && RATES[sku] <= 1 ? RATES[sku] : RATE);
  const products = (window.PRODUCTS_RAW || [])
    .filter(([, sku]) => !discontinued.has(sku))
    .map(([name, sku, category, price]) => ({
      name, sku, category,
      retail: Number(price) || 0,                       // 판매가
      rate: rateOf(sku),
      price: Math.round((Number(price) || 0) * rateOf(sku)),  // 사입가 (주문 금액 계산 기준)
      // 사진: 삼묘오피스에서 동기화한 드라이브 사진 → 없으면 GitHub images/ 폴더 사진
      image: (window.PRODUCT_IMAGE_URLS || {})[sku] ||
        (hasImage.has(sku) ? `images/${sku}.jpg${window.PRODUCT_IMAGES_VERSION ? `?v=${window.PRODUCT_IMAGES_VERSION}` : ""}` : ""),
      isNew: isNewSku(sku),
    }))
    .filter((p) => !(CFG.hiddenCategories || []).includes(p.category));
  // 카테고리 안 정렬: NEW 상품이 맨 위(최근에 올라온 순), 나머지는 이름순.
  // NEW 기간(newDays)이 지나면 자동으로 이름순 자리로 내려가요.
  {
    const catOrder = new Map();
    for (const p of products) if (!catOrder.has(p.category)) catOrder.set(p.category, catOrder.size);
    const newDate = (p) => (p.isNew ? String((window.NEW_PRODUCTS || {})[p.sku] || "") : "");
    products.sort((a, b) =>
      catOrder.get(a.category) - catOrder.get(b.category) ||
      (b.isNew - a.isNew) ||
      newDate(b).localeCompare(newDate(a)) ||
      // 해외 화면은 영문 이름이라 이름순으로 하면 시리즈가 흩어져요. 받은 순서(한글 이름순)를 그대로 써서 국내 화면과 같게 해요
      (window.SHOP_FOREIGN ? 0 : a.name.localeCompare(b.name, "ko", { numeric: true })));
  }
  const bySku = new Map(products.map((p) => [p.sku, p]));
  const categories = [...new Set(products.map((p) => p.category))];
  const newCats = new Set(products.filter((p) => p.isNew).map((p) => p.category));
  const newBadge = (cls) => `<span class="new-badge ${cls}" aria-label="신상품">NEW</span>`;
  // BEST: 관리자가 주문 화면 미리보기에서 고른 인기 상품 (카테고리 순서대로 보여 줘요)
  let BEST = (window.BEST_SKUS || []).filter((s) => bySku.has(s));
  let bestSet = new Set(BEST);
  const autoSet = new Set(window.BEST_AUTO || []);   // 관리자 미리보기: 자동 BEST 표시용
  const bestBadge = (cls) => `<span class="best-badge ${cls}" aria-label="인기 상품">BEST</span>`;

  // 자동 로그인을 켠 기기는 담은 상품도 남겨 둬요. 발주를 고치는 중에는 이 창에만 (새 발주와 섞이지 않게)
  const KEEP = !!(window.Session && window.Session.auto && !window.Session.preview);
  const cartBox = () => (KEEP && !new URLSearchParams(location.search).get("edit") ? [localStorage, "samyo-auto-cart"] : [sessionStorage, CART_KEY]);

  // 상품별 최소 주문 수량 ('최소 수량' 탭). 정하지 않은 상품은 1개부터. 서버(Code.gs checkMoq_)에서도 확인해요
  let MOQ = window.PRODUCT_MOQ || {};
  let keepQty = {};   // 이미 넣은 발주를 고치는 중이면, 그 발주에 있던 수량까지는 그대로 둘 수 있어요
  const moqOf = (sku) => (MOQ[sku] >= 1 ? Math.floor(MOQ[sku]) : 1);
  const minOf = (sku) => (keepQty[sku] > 0 ? Math.min(keepQty[sku], moqOf(sku)) : moqOf(sku));
  // 담아 둔 수량이 최소 수량보다 적으면 최소 수량으로 맞춰요 → 맞춘 상품 수
  function raise(cart) {
    let n = 0;
    for (const sku of Object.keys(cart)) if (cart[sku] < minOf(sku)) { cart[sku] = minOf(sku); n++; }
    return n;
  }
  const raisedMsg = (n) => `최소 수량보다 적게 담긴 상품 ${n}종은 최소 수량으로 맞췄어요`;

  // ---- 상태 ----
  // cats: 고른 카테고리들 (비어 있으면 '전체'). 여러 개 고를 수 있고, 다시 누르면 빠져요
  const state = { q: "", cats: new Set(), best: true, noMoq: false, cart: loadCart() };

  function loadCart() {
    try {
      const [box, key] = cartBox();
      const raw = JSON.parse(box.getItem(key) || "{}");
      const out = {};
      for (const [sku, qty] of Object.entries(raw)) if (bySku.has(sku) && qty > 0) out[sku] = qty;
      return out;
    } catch { return {}; }
  }
  function saveCart() {
    try { const [box, key] = cartBox(); box.setItem(key, JSON.stringify(state.cart)); } catch {}
  }

  // ---- 유틸 ----
  const $ = (s) => document.querySelector(s);
  const won = (n) => n.toLocaleString("ko-KR") + "원";
  const inCur = (l) => (FX ? window.OrderDoc.view({ fx: FX, groups: [{ lines: [{ qty: 1, ...l }] }] }).groups[0].lines[0] : l);   // 가격을 화면 통화로
  const cash = (n) => (FX ? window.OrderDoc.usd(n) : won(n));
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const MAX_QTY = 9999;
  function toast(msg) {
    const t = $("#toast");
    t.textContent = msg; t.classList.add("show");
    clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove("show"), 1800);
  }

  // 상품명 "카테고리_디자인" → 카드에는 디자인 이름을 크게, 앞부분은 작게
  // 이름에 "_"가 없으면(영어 상품, 카드지갑 등) 상품 카테고리를 작게 보여 줘요. "맥세이프톡 (모션)" → "맥세이프톡"
  function splitName(name, cat) {
    const i = name.indexOf("_"), en = name.indexOf(" – ");   // 영문 이름은 "Spinning Keychain – Tomato Cat" 모양이에요
    if (i < 0 && en > 0) return [name.slice(0, en), name.slice(en + 3)];
    return i > 0 ? [name.slice(0, i), name.slice(i + 1).replace(/_/g, " · ")] : [String(cat || "").replace(/\s*\([^)]*\)\s*$/, ""), name];
  }

  // ---- 카탈로그 ----
  function filtered() {
    const q = state.q.trim().toLowerCase();
    return products.filter((p) =>
      (!state.cats.size || state.cats.has(p.category)) &&
      (!state.noMoq || !MOQ[p.sku]) &&
      (!q || p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q))
    );
  }

  function renderChips() {
    const counts = {};
    for (const p of products) counts[p.category] = (counts[p.category] || 0) + 1;
    const chip = (c, on) => `<button type="button" class="chip" data-cat="${esc(c)}" aria-pressed="${on}">${esc(c)}<span class="n">${c === "전체" ? products.length : counts[c]}</span>${newCats.has(c) ? newBadge("chip-new") : ""}</button>`;
    // '전체'는 따로 두고 나머지만 옆으로 밀리게 (폰에서 '전체'가 늘 보이도록)
    const sc = $("#categories .chips-scroll"), left = sc ? sc.scrollLeft : 0;
    // BEST 버튼: 고른 상품이 있을 때만 (관리자 미리보기에는 늘 보여요)
    // 사장님 · 허용받은 직원: 최소 수량을 아직 안 정한 상품만 모아 보기 (새 상품을 빠뜨리지 않게)
    const unset = CAN_MOQ ? products.filter((p) => !MOQ[p.sku]).length : 0;
    const moqChip = unset ? `<button type="button" class="chip chip-moq" data-nomoq aria-pressed="${state.noMoq}">최소 수량 미정<span class="n">${unset}</span></button>` : "";
    const bestChip = BEST.length || ADMIN
      ? `<button type="button" class="chip chip-best" data-best aria-pressed="${state.best}">BEST<span class="n">${BEST.length}</span></button>` : "";
    $("#categories").innerHTML = chip("전체", !state.cats.size) + bestChip + moqChip +
      `<div class="chips-scroll">${categories.map((c) => chip(c, state.cats.has(c))).join("")}</div>`;
    $("#categories .chips-scroll").scrollLeft = left;
  }

  function thumbHtml(p) {
    return p.image
      ? `<button type="button" class="thumb" data-zoom aria-label="${esc(p.name)} 크게 보기"><img src="${esc(p.image)}" alt="" loading="lazy" onerror="this.parentNode.classList.add('noimg');this.remove()"></button>`
      : `<div class="thumb noimg" aria-hidden="true"></div>`;
  }

  // 빨간 % = 소비자가의 몇 % 로 사입하는지 (예: 60% → 소비자가 10,000원이면 사입가 6,000원)
  const pct = (r) => Math.round(r * 100);
  const ADMIN = !!(window.Session && window.Session.preview);   // 관리자 미리보기에서만 % 를 바꿀 수 있어요
  const CAN_BEST = ADMIN && !!window.Session.canBest;           // ★ BEST 켜고 끄기: 사장님 + 사장님이 허용한 직원
  const CAN_MOQ = ADMIN && !!window.Session.canMoq;             // 최소 수량 고치기: 사장님 + 사장님이 허용한 직원
  const HIDE = !!window.PRICE_HIDE && !ADMIN;   // 사입가를 숨긴 거래처: 사입가 · 비율 없이 소비자가만 보여요
  function priceHtml(p) {
    const tag = ADMIN
      ? `<button type="button" class="rate-edit${RATES[p.sku] ? " custom" : ""}" data-rate title="사입가 비율 바꾸기 (소비자가의 ${pct(p.rate)}%)">${pct(p.rate)}%<span aria-hidden="true">✎</span></button>`
      : `<em title="소비자가의 ${pct(p.rate)}%">${pct(p.rate)}%</em>`;
    if (!p.retail) return `<div class="price ask">가격 문의</div>`;
    if (FX) return `<dl class="price"><div class="wholesale"><dt>사입가${ADMIN ? ` ${tag}` : ""}</dt><dd>${cash(inCur(p).price)}</dd></div></dl>`;
    if (p.rate >= 1 && !ADMIN) return `<div class="price"><span class="ws">${won(p.price)}</span></div>`;
    return `<dl class="price">
      <div class="retail"><dt>소비자가</dt><dd>${won(p.retail)}</dd></div>
      <div class="wholesale"><dt>사입가 ${tag}</dt><dd>${won(p.price)}</dd></div>
    </dl>`;
  }

  // ---- 최소 주문 수량 ----
  function moqHtml(p) {
    const n = MOQ[p.sku] ? moqOf(p.sku) : 0;
    if (CAN_MOQ) return `<button type="button" class="moq moq-edit${n ? "" : " none"}" data-moq title="최소 주문 수량 바꾸기">${n ? `최소 ${n}개` : "최소 미정"}<span aria-hidden="true">✎</span></button>`;
    return n > 1 ? `<div class="moq">최소 ${n}개</div>` : "";
  }
  function moqDialog() {
    let d = $("#moqDialog");
    if (d) return d;
    d = document.createElement("dialog");
    d.id = "moqDialog"; d.className = "rate-dialog";
    d.innerHTML = `<form method="dialog" class="rate-card">
      <h2>최소 주문 수량</h2>
      <p class="rate-name"></p>
      <p class="moq-now" hidden></p>
      <p class="rate-hint">거래처는 이 수량 이상으로만 주문할 수 있어요. 모든 등급 · 모든 나라 거래처에 똑같이 적용돼요.</p>
      <div class="rate-presets" role="group" aria-label="자주 쓰는 수량">
        ${[1, 3, 5, 10].map((n) => `<button type="button" data-p="${n}">${n}개</button>`).join("")}
      </div>
      <label class="rate-input">최소 <input type="number" inputmode="numeric" min="1" max="${MAX_QTY}" step="1" /> 개</label>
      <label class="moq-all"><input type="checkbox" /> <span></span></label>
      <p class="rate-err warn" hidden></p>
      <div class="actions">
        <span class="sp"></span>
        <button type="button" class="rate-cancel">취소</button>
        <button type="button" class="rate-ok primary">저장</button>
      </div>
    </form>`;
    document.body.appendChild(d);
    return d;
  }
  // 카테고리의 모든 상품. 해외 나라로 미리보기 중이어도 그 나라에 안 보이는 상품까지 넣어요 (최소 수량은 모든 나라 공통이라)
  function inCategory(cat) {
    const all = (window.CATALOG_ALL || []).filter((x) => x[2] === cat && !discontinued.has(x[1])).map((x) => x[1]);
    return [...new Set([...products.filter((x) => x.category === cat).map((x) => x.sku), ...all])];
  }
  // sku 를 주면 상품 하나(카테고리 모두로 넓힐 수 있음), 비우고 cat 을 주면 카테고리 전체
  function editMoq(sku, cat) {
    const p = sku ? bySku.get(sku) : null; if (!p && !cat) return;
    const same = inCategory(p ? p.category : cat), hid = same.filter((s) => !bySku.has(s)).length;
    const more = hid ? ` (지금 화면에 안 보이는 ${hid}종 포함)` : "";
    const vals = [...new Set(same.map((s) => (MOQ[s] ? moqOf(s) : 0)))].sort((a, b) => a - b);
    const d = moqDialog(), inp = d.querySelector(".rate-input input"), all = d.querySelector(".moq-all input"), err = d.querySelector(".rate-err");
    d.querySelector("h2").textContent = p ? "최소 주문 수량" : "최소 주문 수량 일괄 변경";
    d.querySelector(".rate-name").textContent = p ? p.name : `${cat} · ${same.length}종 모두${more}`;
    d.querySelector(".moq-now").hidden = !!p;
    d.querySelector(".moq-now").textContent = p ? "" : `지금: ${vals.map((v) => (v ? `${v}개` : "미정")).join(" · ")}${vals.length > 1 ? " (상품마다 달라요)" : ""}`;
    d.querySelector(".moq-all").hidden = !p || same.length < 2;
    d.querySelector(".moq-all span").textContent = p ? `'${p.category}' 카테고리 ${same.length}종 모두 같은 수량으로${more}` : "";
    inp.value = p ? (MOQ[sku] ? moqOf(sku) : "") : vals.length === 1 && vals[0] ? vals[0] : ""; all.checked = !p; err.hidden = true;
    const sync = () => d.querySelectorAll(".rate-presets button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.p === inp.value)));
    sync();
    inp.oninput = sync;
    d.querySelector(".rate-presets").onclick = (e) => { const b = e.target.closest("[data-p]"); if (b) { inp.value = b.dataset.p; sync(); } };
    d.querySelector(".rate-cancel").onclick = () => d.close();
    const fail = (m) => { err.textContent = m; err.hidden = false; };
    d.querySelector(".rate-ok").onclick = async (e) => {
      const n = Number(inp.value), btn = e.currentTarget;
      if (!inp.value || !Number.isInteger(n) || n < 1 || n > MAX_QTY) { fail(`1~${MAX_QTY} 사이 숫자로 넣어 주세요`); return; }
      let key = "";
      try { key = sessionStorage.getItem("samyo-admin-key") || ""; } catch {}
      if (!key) { fail("관리자 로그인이 풀렸어요. 관리자 화면에서 다시 로그인해 주세요."); return; }
      const skus = all.checked ? same : [sku];
      await busy(btn, "저장 중…", async () => {
        try {
          MOQ = (await window.OrderAPI.setMoq(skus, n, key)) || {};
          window.PRODUCT_MOQ = MOQ;
          raise(state.cart); saveCart();
          if (!products.some((x) => !MOQ[x.sku])) state.noMoq = false;
          renderChips(); renderList(); renderCart();
          d.close();
          toast(all.checked ? `${skus.length}종의 최소 수량을 ${n}개로 바꿨어요` : `최소 수량을 ${n}개로 바꿨어요`);
        } catch (x) { fail(/알 수 없는 요청/.test(x.message) ? "Apps Script를 새 버전으로 배포해야 써요" : x.message); }
      });
    };
    d.querySelector("form").onsubmit = (e) => { e.preventDefault(); d.querySelector(".rate-ok").click(); };
    d.showModal();
    inp.select();
  }

  // ---- 관리자: 제품별 사입가 비율 바꾸기 ----
  function rateDialog() {
    let d = $("#rateDialog");
    if (d) return d;
    d = document.createElement("dialog");
    d.id = "rateDialog"; d.className = "rate-dialog";
    d.innerHTML = `<form method="dialog" class="rate-card">
      <h2>사입가 비율</h2>
      <p class="rate-name"></p>
      <p class="rate-hint">${GRADE ? `<b>${esc(GRADE)}</b> 등급 거래처에만 적용돼요. ` : ""}소비자가의 몇 %로 사입할지 정해 주세요. 거래처 주문 화면에 바로 적용돼요.</p>
      <div class="rate-presets" role="group" aria-label="자주 쓰는 비율">
        ${[40, 50, 60, 70].map((n) => `<button type="button" data-p="${n}">${n}%</button>`).join("")}
      </div>
      <label class="rate-input">소비자가의 <input type="number" inputmode="numeric" min="1" max="100" step="1" /> %</label>
      <p class="rate-preview"></p>
      <p class="rate-err warn" hidden></p>
      <div class="actions">
        <button type="button" class="rate-reset link">${GRADE ? "등급" : "기본"} 비율(${pct(RATE)}%)로</button>
        <span class="sp"></span>
        <button type="button" class="rate-cancel">취소</button>
        <button type="button" class="rate-ok primary">저장</button>
      </div>
    </form>`;
    document.body.appendChild(d);
    return d;
  }
  function editRate(sku) {
    const p = bySku.get(sku); if (!p) return;
    const d = rateDialog(), inp = d.querySelector("input"), err = d.querySelector(".rate-err");
    d.querySelector(".rate-name").textContent = `${p.name} · 소비자가 ${won(p.retail)}`;
    inp.value = pct(p.rate); err.hidden = true;
    const preview = () => {
      const n = Number(inp.value);
      d.querySelectorAll(".rate-presets button").forEach((b) => b.setAttribute("aria-pressed", String(Number(b.dataset.p) === n)));
      d.querySelector(".rate-preview").textContent = n >= 1 && n <= 100 ? `사입가 ${won(Math.round(p.retail * n / 100))}` : "1~100 사이로 넣어 주세요";
    };
    preview();
    inp.oninput = preview;
    d.querySelector(".rate-presets").onclick = (e) => { const b = e.target.closest("[data-p]"); if (b) { inp.value = b.dataset.p; preview(); } };
    d.querySelector(".rate-cancel").onclick = () => d.close();
    const save = async (rate, btn) => {
      let key = "";
      try { key = sessionStorage.getItem("samyo-admin-key") || ""; } catch {}
      if (!key) { err.textContent = "관리자 로그인이 풀렸어요. 관리자 화면에서 다시 로그인해 주세요."; err.hidden = false; return; }
      await busy(btn, "저장 중…", async () => {
        try {
          RATES = (await window.OrderAPI.setRate(sku, rate, key, GRADE)) || {};
          applyRates();
          d.close();
          toast(rate === "" ? `${GRADE ? "등급" : "기본"} 비율로 되돌렸어요` : `${GRADE ? GRADE + " 등급 " : ""}사입가를 소비자가의 ${pct(rate)}%로 바꿨어요`);
        } catch (e) {
          err.textContent = /알 수 없는 요청/.test(e.message) ? "Apps Script를 새 버전으로 배포해야 써요" : e.message;
          err.hidden = false;
        }
      });
    };
    d.querySelector(".rate-ok").onclick = (e) => {
      const n = Math.round(Number(inp.value));
      if (!(n >= 1 && n <= 100)) { err.textContent = "1~100 사이 숫자로 넣어 주세요"; err.hidden = false; return; }
      save(n / 100, e.currentTarget);
    };
    d.querySelector(".rate-reset").onclick = (e) => save("", e.currentTarget);
    d.querySelector("form").onsubmit = (e) => { e.preventDefault(); d.querySelector(".rate-ok").click(); };
    d.showModal();
    inp.select();
  }
  // 바뀐 비율을 상품 · 장바구니에 다시 반영
  function applyRates() {
    for (const p of products) {
      const r = rateOf(p.sku);
      if (r === p.rate) continue;
      p.rate = r; p.price = Math.round(p.retail * r);
      updateCard(p.sku);
    }
    renderCart();
  }

  // ---- 관리자: BEST 표시 켜기 · 끄기 ----
  // ---------- 상품 자세히 보기 (스마트스토어 링크) ----------
  let LINKS = Object.assign({}, window.PRODUCT_LINKS || {}), zoomSku = "";
  function showLink(sku) {
    const a = $("#zoomLink"), u = LINKS[sku] || "";
    if (/^https:\/\//.test(u)) { a.href = u; a.hidden = false; } else { a.removeAttribute("href"); a.hidden = true; }
  }
  function openZoom(p) {
    LINKS = window.PRODUCT_LINKS || LINKS;
    zoomSku = p.sku;
    $("#zoomImg").src = p.image; $("#zoomName").textContent = p.name;
    showLink(p.sku);
    const f = $("#zoomEdit"); f.hidden = !ADMIN;
    if (ADMIN) { $("#zoomUrl").value = LINKS[p.sku] || ""; $("#zoomMsg").textContent = LINKS[p.sku] ? "" : "아직 링크가 없어요. 거래처 화면에는 버튼이 안 보여요."; }
    $("#zoomDialog").showModal();
  }
  async function saveLink() {
    const sku = zoomSku, p = bySku.get(sku); if (!sku || !p) return;
    let key = "";
    try { key = sessionStorage.getItem("samyo-admin-key") || ""; } catch {}
    if (!key) { $("#zoomMsg").textContent = "관리자 로그인이 풀렸어요. 관리자 화면에서 다시 로그인해 주세요"; return; }
    const url = $("#zoomUrl").value.trim();
    if (url && !/^https:\/\/\S+$/.test(url)) { $("#zoomMsg").textContent = "https:// 로 시작하는 주소를 넣어 주세요"; return; }
    const btn = $("#zoomEdit button"); btn.disabled = true; $("#zoomMsg").textContent = "저장하는 중…";
    try {
      LINKS = (await window.OrderAPI.setLink(sku, url, p.name, key)) || {};
      window.PRODUCT_LINKS = LINKS;
      showLink(sku);
      $("#zoomMsg").textContent = url ? "저장했어요. 거래처 화면에도 바로 반영돼요." : "링크를 지웠어요.";
    } catch (e) {
      $("#zoomMsg").textContent = /알 수 없는 요청/.test(e.message) ? "Apps Script를 새 버전으로 배포해야 써요" : e.message;
    } finally { btn.disabled = false; }
  }

  async function toggleBest(sku, btn) {
    let key = "";
    try { key = sessionStorage.getItem("samyo-admin-key") || ""; } catch {}
    if (!key) { toast("관리자 로그인이 풀렸어요. 관리자 화면에서 다시 로그인해 주세요"); return; }
    const on = !bestSet.has(sku);
    btn.disabled = true;
    try {
      BEST = ((await window.OrderAPI.setBest(sku, on, key)) || []).filter((s) => bySku.has(s));
      bestSet = new Set(BEST);
      renderChips(); renderList();
      toast(on ? "BEST 상품으로 표시했어요" : autoSet.has(sku) ? "자동 BEST를 껐어요. 다음에 자동으로 고를 때도 꺼진 채로 둬요" : "BEST 표시를 껐어요");
    } catch (e) {
      btn.disabled = false;
      toast(/알 수 없는 요청/.test(e.message) ? "Apps Script를 새 버전으로 배포해야 써요" : e.message);
    }
  }

  function cardHtml(p) {
    const qty = state.cart[p.sku] || 0;
    const [prefix, title] = splitName(p.name, p.category);
    return `<article class="card${qty ? " in-cart" : ""}${p.isNew ? " is-new" : ""}${bestSet.has(p.sku) ? " is-best" : ""}" data-sku="${p.sku}">
      ${thumbHtml(p)}${p.isNew ? newBadge("card-new") : ""}${bestSet.has(p.sku) && !CAN_BEST ? bestBadge("card-best") : ""}
      ${CAN_BEST ? `<button type="button" class="best-toggle${bestSet.has(p.sku) ? " on" : ""}" data-best-sku aria-pressed="${bestSet.has(p.sku)}" title="${autoSet.has(p.sku) ? "자동 BEST (전체 출고량 카테고리 상위) · " : ""}BEST 표시 ${bestSet.has(p.sku) ? "끄기" : "켜기"}">★ BEST${autoSet.has(p.sku) && bestSet.has(p.sku) ? `<small class="auto">자동</small>` : ""}</button>` : ""}
      <div class="body">
        ${prefix ? `<div class="prefix">${esc(prefix)}</div>` : ""}
        <div class="name">${esc(title)}</div>
        ${priceHtml(p)}
        ${moqHtml(p)}
      </div>
      <div class="qty">
        <button type="button" data-d="-1" aria-label="빼기" ${qty ? "" : "disabled"}>−</button>
        <input type="number" inputmode="numeric" min="0" value="${qty || ""}" placeholder="0"${minOf(p.sku) > 1 ? ` title="최소 ${minOf(p.sku)}개"` : ""} aria-label="${esc(p.name)} 수량" />
        <button type="button" data-d="1" aria-label="더하기">+</button>
      </div>
    </article>`;
  }

  function renderList() {
    const list = filtered();
    $("#resultCount").textContent = `${list.length}개 상품`;
    const groups = {};
    for (const p of list) (groups[p.category] ||= []).push(p);
    // BEST 버튼이 켜져 있으면 고른 BEST 상품을 맨 위에 한 번 더 모아 보여 줘요 (카테고리 · 검색 조건도 따라요)
    // 카테고리 순서 · 카테고리 안 순서는 아래 목록과 같아요
    const bestItems = state.best ? list.filter((p) => bestSet.has(p.sku)) : [];
    const bestHtml = bestItems.length
      ? `<section class="group group-best"><h2>${bestBadge("group-best")}<span class="best-title">인기 상품</span><span class="muted">${bestItems.length}</span><span class="best-desc">판매량과 고객 만족도가 높은 상품을 추천해 드립니다</span></h2><div class="grid">${bestItems.map(cardHtml).join("")}</div></section>` : "";
    $("#productList").innerHTML = Object.keys(groups).length
      ? bestHtml + Object.entries(groups).map(([cat, items]) =>
          `<section class="group"><h2>${esc(cat)}<span class="muted">${items.length}</span>${newCats.has(cat) ? newBadge("group-new") : ""}${CAN_MOQ ? `<button type="button" class="moq moq-edit group-moq" data-moq-cat="${esc(cat)}" title="이 카테고리 상품의 최소 수량을 한 번에 바꾸기">최소 수량 일괄 변경<span aria-hidden="true">✎</span></button>` : ""}</h2><div class="grid">${items.map(cardHtml).join("")}</div></section>`
        ).join("")
      : window.SHOP_FOREIGN && !products.length
        ? `<p class="muted">지금 주문할 수 있는 상품을 준비하고 있어요.</p>`
        : `<p class="muted">조건에 맞는 상품이 없습니다.</p>`;
  }

  function updateCard(sku) {
    for (const el of document.querySelectorAll(`.card[data-sku="${sku}"]`)) el.outerHTML = cardHtml(bySku.get(sku));
  }

  // ---- 장바구니 ----
  function setQty(sku, qty, step) {
    if (!bySku.has(sku)) return;
    qty = Math.min(MAX_QTY, Math.max(0, Math.floor(Number(qty) || 0)));
    // 최소 수량보다 적으면: − 를 누른 거면 빼고, 그 밖에는(+ · 직접 입력) 최소 수량으로 맞춰요
    const min = minOf(sku);
    if (qty && qty < min) {
      if (step < 0) qty = 0;
      else { if (step !== 1 || !state.cart[sku]) toast(`이 상품은 ${min}개부터 주문할 수 있어요`); qty = min; }
    }
    if (qty) state.cart[sku] = qty; else delete state.cart[sku];
    saveCart();
    updateCard(sku);
    renderCart();
  }

  const order = new Map(products.map((p, i) => [p.sku, i]));
  function cartLines() {
    return Object.entries(state.cart)
      .map(([sku, qty]) => {
        const p = bySku.get(sku);
        return { ...p, qty, amount: p.price * qty };
      })
      .sort((a, b) => order.get(a.sku) - order.get(b.sku));
  }

  // 카테고리별로 묶고 소계 계산 (카테고리 순서는 상품 목록 순서)
  function cartGroups(lines) {
    const map = new Map();
    for (const l of lines) {
      if (!map.has(l.category)) map.set(l.category, { category: l.category, lines: [], qty: 0, amount: 0 });
      const g = map.get(l.category);
      g.lines.push(l); g.qty += l.qty; g.amount += l.amount;
    }
    return [...map.values()];
  }

  const doneTotal = (o) => (o.hidden ? "" : ` · ${window.OrderDoc.totalText(o)}`);   // 사입가를 숨긴 거래처에는 금액 없이
  function renderCart() {
    const v = FX ? window.OrderDoc.view({ fx: FX, groups: cartGroups(cartLines()), totals: {} }) : null;
    const lines = v ? v.groups.flatMap((g) => g.lines) : cartLines();
    const groups = v ? v.groups : cartGroups(lines);
    const noR = !!FX || HIDE, cols = HIDE ? 3 : 6 - (noR ? 1 : 0);   // 해외: 소비자가 칸 없음 · 사입가 숨김: 상품명 · 수량만
    const totalQty = lines.reduce((a, l) => a + l.qty, 0);
    const totalAmt = v ? v.totals.amount : lines.reduce((a, l) => a + l.amount, 0);
    const hasAsk = lines.some((l) => !l.price);
    const num = (n) => (!n ? "문의" : FX ? cash(n) : n.toLocaleString("ko-KR"));
    $("#cartItems").innerHTML = lines.length
      ? `<table class="ct">
          <colgroup><col>${noR ? "" : `<col class="c-r">`}${HIDE ? "" : `<col class="c-w">`}<col class="c-q">${HIDE ? "" : `<col class="c-a">`}<col class="c-x"></colgroup>
          <thead><tr><th>상품명</th>${noR ? "" : "<th>소비자가</th>"}${HIDE ? "" : "<th>사입가</th>"}<th>수량</th>${HIDE ? "" : "<th>합계</th>"}<th></th></tr></thead>
          ${groups.map((g) => `
            <tbody class="gap"><tr><td colspan="${cols}"></td></tr></tbody>
            <tbody class="grp">
            <tr class="cat"><td colspan="${cols}">${esc(g.category)}</td></tr>
            ${g.lines.map((l) => {
              const [prefix, title] = splitName(l.name, g.category);
              return `<tr class="item ci" data-sku="${l.sku}">
                <td class="nm"><div class="nm-row">${l.image
                  ? `<img class="ci-thumb" src="${esc(l.image)}" alt="" loading="lazy" onerror="this.replaceWith(Object.assign(document.createElement('span'),{className:'ci-thumb noimg'}))">`
                  : `<span class="ci-thumb noimg" aria-hidden="true"></span>`}<span>${prefix ? `<small>${esc(prefix)}</small>` : ""}${esc(title)}</span></div></td>
                ${noR ? "" : `<td class="r">${num(l.retail)}</td>`}
                ${HIDE ? "" : `<td class="w">${num(l.price)}</td>`}
                <td class="q">${l.qty}</td>
                ${HIDE ? "" : `<td class="a">${l.price ? num(l.amount) : "문의"}</td>`}
                <td><button type="button" class="x" aria-label="${esc(l.name)} 삭제">✕</button></td>
              </tr>`;
            }).join("")}
            <tr class="sub"><td colspan="${HIDE ? 1 : cols - 3}">${esc(g.category)} 소계</td><td class="q">${g.qty}</td>${HIDE ? "" : `<td class="a">${num(g.amount)}</td>`}<td></td></tr>
            </tbody>
          `).join("")}
        </table>
        <p class="unit">${HIDE ? "" : `금액 단위: ${FX ? "달러 ($)" : "원"} · `}수량 단위: 개</p>`
      : `<p class="empty">주문할 상품의 수량을 입력해 주세요</p>`;
    $("#totalLines").textContent = `${lines.length}종 / ${totalQty}개`;
    $("#retailTotal").textContent = won(lines.reduce((a, l) => a + l.retail * l.qty, 0));
    if (noR) $("#retailTotal").parentElement.style.display = "none";
    $("#totalAmount").textContent = HIDE ? `${totalQty.toLocaleString("ko-KR")}개` : cash(totalAmt) + (hasAsk ? " + 문의" : "");
    $("#fabCount").textContent = totalQty;
    const min = FX ? 0 : CFG.minOrderAmount || 0;   // 최소 주문 금액(원)은 국내 거래처만
    const notice = $("#minNotice");
    notice.hidden = !(min && lines.length && totalAmt < min);
    if (!notice.hidden) notice.textContent = `최소 주문 금액은 ${won(min)}입니다 (${won(min - totalAmt)} 부족)`;
  }

  // ---- 주문서 ----
  // 지금 장바구니 + 입력한 주문 정보 → 주문(order) 한 건 (형식은 order-doc.js 참고)
  function buildOrder() {
    const f = Object.fromEntries(new FormData($("#orderForm")));
    const lines = cartLines();
    const groups = cartGroups(lines).map((g) => ({
      category: g.category, qty: g.qty, amount: g.amount,
      lines: g.lines.map(({ sku, name, retail, rate, price, qty, amount }) => ({ sku, name, retail, rate, price, qty, amount })),
    }));
    const trim = (v) => String(v || "").trim();
    return {
      id: "",
      createdAt: new Date().toISOString(),
      status: "new",
      title: TITLE,   // 화면 언어와 상관없이 발주서에는 한국어 이름으로 저장해요
      rate: RATE,
      ...(HIDE ? { hidden: true } : {}),
      ...(FX ? { fx: FX } : {}),
      customer: {
        company: trim(f.company), person: trim(f.person), phone: trim(f.phone),
        address: trim(f.address), date: trim(f.date), memo: trim(f.memo),
        kind: f.kind === "오픈 물량" ? "오픈 물량" : "일반 발주",
        openBranch: f.kind === "오픈 물량" ? trim(f.openBranch) : "",
      },
      groups,
      totals: {
        kinds: lines.length,
        qty: lines.reduce((a, l) => a + l.qty, 0),
        retail: lines.reduce((a, l) => a + l.retail * l.qty, 0),
        amount: lines.reduce((a, l) => a + l.amount, 0),
        ask: lines.some((l) => !l.price),
      },
    };
  }

  // 버튼을 잠깐 '진행 중' 상태로
  async function busy(btn, label, fn) {
    const old = btn.textContent;
    btn.disabled = true; btn.textContent = label;
    try { return await fn(); } finally { btn.disabled = false; btn.textContent = old; }
  }

  function showReview(show) {
    $("#orderReview").hidden = !show;
    $("#orderDone").hidden = show;
  }

  // 목록이 고정 영역 아래로 지나가 있으면, 목록 맨 위로 올려서 보여주기
  function scrollListTop() {
    const list = $("#productList");
    const offset = $(".topbar").offsetHeight + $("#catalogHead").offsetHeight;
    const y = list.getBoundingClientRect().top + window.scrollY - offset;
    if (window.scrollY > y) window.scrollTo({ top: y });
  }

  // ---- 이벤트 ----
  function bind() {
    $("#search").addEventListener("input", (e) => { state.q = e.target.value; renderList(); });
    $("#categories").addEventListener("click", (e) => {
      const b = e.target.closest(".chip"); if (!b) return;
      if (b.hasAttribute("data-nomoq")) { state.noMoq = !state.noMoq; renderChips(); renderList(); scrollListTop(); return; }
      if (b.hasAttribute("data-best")) { state.best = !state.best; renderChips(); renderList(); scrollListTop(); return; }
      const c = b.dataset.cat;
      if (c === "전체") state.cats.clear();
      else if (state.cats.has(c)) state.cats.delete(c);
      else state.cats.add(c);
      renderChips(); renderList();
      scrollListTop();
    });
    $("#search").addEventListener("input", scrollListTop);

    // 검색 · 카테고리 고정 영역: 상단 바 높이만큼 아래에 붙이고, 붙었을 때 그림자
    const head = $("#catalogHead");
    const syncTop = () => document.documentElement.style.setProperty("--topbar-h", `${$(".topbar").offsetHeight}px`);
    const syncStuck = () => head.classList.toggle("stuck", head.getBoundingClientRect().top <= $(".topbar").offsetHeight + 1 && window.scrollY > 0);
    syncTop(); syncStuck();
    window.addEventListener("resize", () => { syncTop(); syncStuck(); });
    // 글꼴이 늦게 로드되거나 줄바꿈이 바뀌어 상단 바 높이가 달라져도 틈이 생기지 않게
    if ("ResizeObserver" in window) new ResizeObserver(syncTop).observe($(".topbar"));
    window.addEventListener("scroll", syncStuck, { passive: true });

    const list = $("#productList");
    list.addEventListener("click", (e) => {
      const rb = ADMIN && e.target.closest("[data-rate]");
      if (rb) { editRate(rb.closest(".card").dataset.sku); return; }
      const mc = CAN_MOQ && e.target.closest("[data-moq-cat]");
      if (mc) { editMoq("", mc.dataset.moqCat); return; }
      const mq = CAN_MOQ && e.target.closest("[data-moq]");
      if (mq) { editMoq(mq.closest(".card").dataset.sku); return; }
      const bt = e.target.closest("[data-best-sku]");
      if (bt) { toggleBest(bt.closest(".card").dataset.sku, bt); return; }
      const zoom = e.target.closest("[data-zoom]");
      if (zoom) {
        const p = bySku.get(zoom.closest(".card").dataset.sku);
        openZoom(p);
        return;
      }
      const b = e.target.closest("button[data-d]"); if (!b) return;
      const sku = b.closest(".card").dataset.sku;
      setQty(sku, (state.cart[sku] || 0) + Number(b.dataset.d), Number(b.dataset.d));
    });
    list.addEventListener("change", (e) => {
      if (e.target.matches(".qty input")) setQty(e.target.closest(".card").dataset.sku, e.target.value);
    });
    list.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && e.target.matches(".qty input")) e.target.blur();
    });

    $("#cartItems").addEventListener("click", (e) => {
      const b = e.target.closest(".x"); if (!b) return;
      setQty(b.closest(".ci").dataset.sku, 0);
    });
    $("#clearCart").addEventListener("click", () => {
      if (!Object.keys(state.cart).length || !confirm("주문 목록을 모두 비울까요?")) return;
      state.cart = {}; saveCart(); renderList(); renderCart();
    });

    // 주문 정보 입력값 기억
    const form = $("#orderForm");
    try {
      const saved = JSON.parse(sessionStorage.getItem(FORM_KEY) || "{}");
      for (const [k, v] of Object.entries(saved)) if (form.elements[k]) form.elements[k].value = v;
    } catch {}
    // 로그인한 거래처 정보로 채워요 (업체명은 가입한 이름으로 고정)
    const acc = window.Session && window.Session.account;
    if (acc) {
      form.elements.company.value = acc.company;
      form.elements.company.readOnly = true;
      if (!form.elements.person.value) form.elements.person.value = acc.person || "";
      if (!form.elements.phone.value) form.elements.phone.value = acc.phone || "";
    }
    form.addEventListener("input", () => {
      const { company, person, phone, address, kind, openBranch } = Object.fromEntries(new FormData(form));
      try { sessionStorage.setItem(FORM_KEY, JSON.stringify({ company, person, phone, address, kind, openBranch })); } catch {}
    });
    // 주문 내용: '오픈 물량'을 고르면 오픈 지점명 칸이 나와요 (꼭 적어야 해요)
    form.addEventListener("change", (e) => { if (e.target.name === "kind") syncKind(true); });
    syncKind();

    let current = null; // 주문서 창에 띄운 주문
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      if (!cartLines().length) { toast("주문할 상품을 먼저 선택해 주세요"); return; }
      current = buildOrder();
      if (!FX && CFG.minOrderAmount && current.totals.amount < CFG.minOrderAmount) { toast(`최소 주문 금액은 ${won(CFG.minOrderAmount)}입니다`); return; }
      $("#orderText").textContent = window.OrderDoc.text(current);
      showReview(true);
      $("#orderDialog").showModal();
    });

    // 1) 주문서 복사
    $("#copyOrder").addEventListener("click", async () => {
      try { await navigator.clipboard.writeText($("#orderText").textContent); toast("주문서를 복사했어요"); }
      catch { toast("복사에 실패했어요. 직접 선택해 복사해 주세요"); }
    });

    // 2) 엑셀 내보내기 — 주문서와 같은 디자인의 .xlsx 파일로 저장 (구글 시트에서도 열 수 있어요)
    $("#exportSheet").addEventListener("click", (ev) => {
      if (!current) return;
      busy(ev.currentTarget, "만드는 중…", () => window.saveOrderXlsx(current))
        .then(() => toast("엑셀 파일로 저장했어요"))
        .catch(() => toast("파일을 만들지 못했어요. 잠시 후 다시 시도해 주세요"));
    });

    // 3) 발주하기 — 발주 기록에 저장 (수정 중이면 그 발주를 고치거나 수정 요청)
    $("#placeOrder").addEventListener("click", async (ev) => {
      if (!current) return;
      if (window.Session && window.Session.preview) { toast("관리자 미리보기에서는 발주할 수 없어요"); return; }
      if (editing) {
        try {
          const { mode, order } = await busy(ev.currentTarget, "보내는 중…", () => window.OrderAPI.editOrder(editing.id, current));
          $("#doneTitle").textContent = mode === "edited" ? "발주를 수정했어요" : "수정 요청을 보냈어요";
          $("#doneText").innerHTML = `발주번호 <b>${esc(order.id)}</b><br>${order.totals.kinds}종 ${order.totals.qty.toLocaleString("ko-KR")}개${doneTotal(order)}`
            + (mode === "edited" ? "" : `<br><small>삼묘상점이 확인하고 반영하면 발주 내역에서 바뀐 주문서를 볼 수 있어요.</small>`);
          $("#doneView").href = `orders.html#${encodeURIComponent(order.id)}`;
          showReview(false);
          endEdit();
        } catch (err) {
          toast(err.message || "보내지 못했어요. 잠시 후 다시 시도해 주세요");
        }
        return;
      }
      try {
        const saved = await busy(ev.currentTarget, "발주하는 중…", () => window.OrderAPI.submitOrder(current));
        current = saved;
        $("#doneTitle").textContent = "발주가 접수됐어요";
        $("#doneText").innerHTML = `발주번호 <b>${esc(saved.id)}</b><br>${esc(saved.customer.company)} · ${saved.totals.kinds}종 ${saved.totals.qty.toLocaleString("ko-KR")}개${doneTotal(saved)}`;
        $("#doneView").href = `orders.html#${encodeURIComponent(saved.id)}`;
        showReview(false);
        state.cart = {}; saveCart(); renderList(); renderCart();
        $("#draftNote").innerHTML = DRAFT_HINT; // 발주하면 임시 저장은 지워져요
      } catch (err) {
        toast(err.message || "발주하지 못했어요. 잠시 후 다시 시도해 주세요");
      }
    });
    // 4) 임시 저장 — 고르던 상품과 주문 정보를 구글 시트에 저장 (다음 로그인 때 자동으로 불러와요)
    $("#saveDraft").addEventListener("click", async (ev) => {
      if (window.Session && window.Session.preview) { toast("관리자 미리보기에서는 임시 저장할 수 없어요"); return; }
      if (!Object.keys(state.cart).length) { toast("담은 상품이 없어요"); return; }
      const { person, phone, address, date, memo, kind, openBranch } = Object.fromEntries(new FormData(form));
      try {
        const at = await busy(ev.currentTarget, "저장 중…", () => window.OrderAPI.saveDraft({ cart: state.cart, form: { person, phone, address, date, memo, kind, openBranch } }));
        showDraftNote(at);
        toast("임시 저장했어요. 다음에 로그인하면 이어서 고를 수 있어요");
      } catch (err) { toast(err.message || "임시 저장하지 못했어요"); }
    });

    $("#doneClose").addEventListener("click", () => $("#orderDialog").close());
    $("#closeDialog").addEventListener("click", () => $("#orderDialog").close());
    // 사진이나 바깥을 누르면 닫혀요. 아래 칸(상품명 · 자세히 보기 · 관리자 링크 입력)은 눌러도 안 닫혀요
    $("#zoomDialog").addEventListener("click", (e) => {
      if (e.target.closest(".zoom-edit")) return;
      if (e.target.closest("#zoomLink")) { setTimeout(() => $("#zoomDialog").close(), 0); return; }
      if (e.target.closest(".zoom-foot")) return;
      $("#zoomDialog").close();
    });
    $("#zoomEdit").addEventListener("submit", (e) => { e.preventDefault(); saveLink(); });
    $("#cartFab").addEventListener("click", () => $("#cart").scrollIntoView({ behavior: "smooth" }));
    // 맨 위로: 조금 내려가면 나타나요
    const topFab = $("#topFab");
    const syncTopFab = () => { topFab.hidden = window.scrollY < 400; };
    window.addEventListener("scroll", syncTopFab, { passive: true });
    syncTopFab();
    topFab.addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));
  }

  function syncKind(focus) {
    const form = $("#orderForm"), open = form.elements.kind.value === "오픈 물량";
    $("#openRow").hidden = !open;
    form.elements.openBranch.required = open;
    if (open && focus) form.elements.openBranch.focus();
  }
  // 주문 정보 칸 채우기 (주문 내용 버튼은 값이 없으면 '일반 발주')
  function fillForm(c, skipReadOnly) {
    const form = $("#orderForm");
    for (const k of ["person", "phone", "address", "date", "memo", "openBranch"]) {
      const el = form.elements[k];
      if (el && !(skipReadOnly && el.readOnly) && (!skipReadOnly || c[k])) el.value = c[k] || "";
    }
    form.elements.kind.value = c.kind === "오픈 물량" ? "오픈 물량" : "일반 발주";
    syncKind();
  }

  // ---- 발주 수정 모드 (?edit=발주번호) ----
  // 확인 전 발주는 바로 고쳐지고, 확인 완료된 발주는 '수정 요청'으로 보내져요.
  let editing = null;
  function startEdit() {
    const id = new URLSearchParams(location.search).get("edit");
    if (!id) return;
    let e = null;
    try { e = JSON.parse(sessionStorage.getItem(EDIT_KEY) || "null"); } catch {}
    if (!e || e.id !== id || !window.Session || window.Session.preview) {
      history.replaceState(null, "", location.pathname);
      if (KEEP) { state.cart = loadCart(); renderList(); renderCart(); }
      return;
    }
    editing = e;
    if (!e.kept) {   // 이 발주에 원래 있던 수량 (최소 수량이 생기기 전 발주도 고칠 수 있게)
      e.kept = {};
      for (const g of e.groups || []) for (const l of g.lines || []) e.kept[l.sku] = (e.kept[l.sku] || 0) + (Number(l.qty) || 0);
    }
    keepQty = e.kept;
    const form = $("#orderForm");
    if (!e.loaded) {
      // 처음 들어왔을 때만 그 발주의 상품·정보를 담아요 (새로고침하면 고르던 그대로)
      const cart = {};
      let gone = 0;
      for (const g of e.groups || []) for (const l of g.lines || []) {
        if (bySku.has(l.sku) && l.qty > 0) cart[l.sku] = Math.min(MAX_QTY, (cart[l.sku] || 0) + Number(l.qty)); else gone++;
      }
      state.cart = cart; saveCart();
      fillForm(e.customer || {});
      e.loaded = true;
      try { sessionStorage.setItem(EDIT_KEY, JSON.stringify(e)); } catch {}
      if (gone) setTimeout(() => toast(`판매가 끝난 상품 ${gone}종은 빠졌어요`), 600);
    }
    const req = e.status !== "new";
    $("#editText").innerHTML = req
      ? `<b>발주번호 ${esc(e.id)} 수정 요청</b><br>이미 확인된 발주예요. 상품을 고친 뒤 보내면 삼묘상점이 확인하고 반영해요.`
      : `<b>발주번호 ${esc(e.id)} 수정 중</b><br>아직 확인 전이라 보내는 즉시 발주가 바뀌어요.`;
    $("#editBar").hidden = false;
    $("#saveDraft").hidden = true;
    $("#draftNote").hidden = true;
    $("#orderForm button[type=submit]").textContent = req ? "수정 요청서 만들기" : "수정한 주문서 만들기";
    $("#placeOrder").textContent = req ? "수정 요청 보내기" : "수정 저장하기";
    $("#reviewHint").innerHTML = `내용을 확인한 뒤 <b>${req ? "수정 요청 보내기" : "수정 저장하기"}</b>를 눌러 주세요.`;
    renderList(); renderCart();
  }
  function endEdit() {
    editing = null; keepQty = {};
    try { sessionStorage.removeItem(EDIT_KEY); } catch {}
    history.replaceState(null, "", location.pathname);
    // 자동 로그인이면 고치기 전에 담아 둔 상품으로 돌아가요
    state.cart = KEEP ? loadCart() : {}; raise(state.cart); saveCart(); renderList(); renderCart();
    $("#editBar").hidden = true;
    $("#saveDraft").hidden = false;
    $("#draftNote").hidden = false;
    $("#orderForm button[type=submit]").textContent = "주문서 만들기";
    $("#placeOrder").textContent = "발주하기";
    $("#reviewHint").innerHTML = "내용을 확인한 뒤 <b>발주하기</b>를 눌러 주세요. 복사하거나 엑셀 파일로 저장해 보관할 수도 있어요.";
  }
  $("#cancelEdit").addEventListener("click", () => {
    if (!confirm("수정을 그만둘까요? 고친 내용은 저장되지 않아요.")) return;
    const id = editing && editing.id;
    endEdit();
    location.href = id ? `orders.html#${encodeURIComponent(id)}` : "orders.html";
  });

  // ---- 임시 저장 불러오기 ----
  if (KEEP) $("#draftNote").innerHTML = `담은 상품은 이 기기에 남아 있어요. 다른 기기에서도 이어서 고르려면 <b>임시 저장</b>을 눌러 주세요.`;
  const DRAFT_HINT = $("#draftNote").innerHTML;
  function showDraftNote(iso) {
    const t = iso ? new Date(iso).toLocaleString("ko-KR", { month: "numeric", day: "numeric", hour: "numeric", minute: "2-digit" }) : "";
    $("#draftNote").innerHTML = `<b>임시 저장됨</b> · ${esc(t)}<br>상품을 더 고른 뒤에는 다시 <b>임시 저장</b>을 눌러 주세요.`;
  }
  async function restoreDraft() {
    if (!window.Session || window.Session.preview || !window.Session.token || !window.OrderAPI) return;
    try {
      const d = await window.OrderAPI.getDraft();
      if (!d) return;
      showDraftNote(d.savedAt);
      if (Object.keys(state.cart).length) return; // 이미 고르고 있던 게 있으면 덮어쓰지 않아요
      const cart = {};
      let gone = 0;
      for (const [sku, qty] of Object.entries(d.cart || {})) {
        if (bySku.has(sku) && qty > 0) cart[sku] = Math.min(MAX_QTY, Math.floor(qty)); else gone++;
      }
      const form = $("#orderForm");
      fillForm(d.form || {}, true);
      if (!Object.keys(cart).length) return;
      const up = raise(cart);
      state.cart = cart; saveCart(); renderList(); renderCart();
      if (up) setTimeout(() => toast(raisedMsg(up)), 2000);
      toast(`임시 저장한 상품 ${Object.keys(cart).length}종을 불러왔어요${gone ? ` (판매가 끝난 ${gone}종은 빠졌어요)` : ""}`);
    } catch {}
  }

  // ---- 시작 ----
  if (window.I18N) window.I18N.title(TITLE); else document.title = TITLE;
  $("#shopTitle").textContent = TITLE;
  $("#updatedAt").textContent = window.PRODUCTS_UPDATED_AT || "-";
  $("#amountLabel").textContent = HIDE ? "총 수량" : FX || RATE < 1 ? "총 합계 (사입가)" : "총 합계";
  renderChips(); renderList(); renderCart(); bind();
  startEdit();
  if (!editing) {
    const up = raise(state.cart);
    if (up) { saveCart(); renderList(); renderCart(); toast(raisedMsg(up)); }
    restoreDraft();
  }
})();
