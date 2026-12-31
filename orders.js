// 발주 내역 화면 — 날짜별 발주 목록 · 주문 내용 · 출력
// <body data-mode="partner">  orders.html : 로그인한 거래처가 자기 발주만 봐요 (읽기 전용)
// <body data-mode="admin">    admin.html  : 삼묘상점이 모든 발주를 보고 확인 완료 · 발송 완료(출고 반영)를 해요
(function () {
  "use strict";

  const D = window.OrderDoc;
  const API = window.OrderAPI;
  const ADMIN = document.body.dataset.mode === "admin";
  const KEY_STORE = "samyo-admin-key";
  const $ = (s) => document.querySelector(s);
  const on = (s, ev, fn) => { const el = $(s); if (el) el.addEventListener(ev, fn); };
  const { esc, won, num } = D;

  const state = { orders: [], sel: null, filter: "all", q: "", key: "" };
  if (ADMIN) try { state.key = sessionStorage.getItem(KEY_STORE) || ""; localStorage.removeItem(KEY_STORE); } catch {}
  const STATUS_TEXT = { new: "접수됨 · 확인 전", confirmed: "확인 완료", shipped: "발송 완료" };
  const ROW_TEXT = { new: "확인 전", confirmed: "확인 완료", shipped: "발송 완료" };
  const partial = (o) => window.Ships.partial(o);   // 나눠서 출고하는 중
  const rowCls = (o) => (o.request ? "req" : partial(o) ? "part" : ({ confirmed: "ok", shipped: "ship" })[o.status] || "new");
  const rowText = (o) => (o.request ? "수정 요청" : partial(o) ? "일부 출고" : ROW_TEXT[o.status] || ROW_TEXT.new);
  const EDIT_KEY = "samyo-edit";
  const drafts = new Map();   // 저장하기 전 출고 입력 { 발주번호: { n, isNew, rev, at, tracks, q } }

  function toast(msg) {
    const t = $("#toast");
    t.textContent = msg; t.classList.add("show");
    clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove("show"), 2400);
  }
  window.toast = toast;

  // ---- 불러오기 ----
  async function load({ quiet } = {}) {
    if (ADMIN && !state.key) { openGate(); return; }
    const btn = $("#refresh");
    btn.disabled = true;
    try {
      const list = ADMIN ? await API.adminOrders(state.key) : await API.myOrders();
      state.orders = list.slice().sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
      render();
      if (!quiet) toast(`발주 ${state.orders.length}건을 불러왔어요`);
      if (ADMIN) loadImages();
    } catch (err) {
      if (ADMIN && /관리자 키/.test(err.message)) { logout(true); openGate(err.message); }
      else if (ADMIN && /먼저 새 비밀번호/.test(err.message)) openMyPw(true);
      else toast(err.message);
    } finally { btn.disabled = false; }
  }

  // 관리자 화면: 삼묘오피스에서 동기화한 드라이브 사진 목록을 한 번 불러와 주문서에 써요
  // (GitHub images/ 폴더에 없는 새 상품도 사진이 보이도록). 거래처 화면은 로그인할 때 이미 받아요.
  let imagesLoaded = false;
  async function loadImages() {
    if (imagesLoaded || !state.key) return;
    imagesLoaded = true;
    try {
      const imgs = await API.catalogImages(state.key);
      const urls = {};
      for (const [sku, id] of Object.entries(imgs || {})) {
        if (/^[\w-]{10,}$/.test(String(id))) urls[sku] = `https://lh3.googleusercontent.com/d/${encodeURIComponent(id)}=w300`;
      }
      window.PRODUCT_IMAGE_URLS = Object.assign({}, window.PRODUCT_IMAGE_URLS || {}, urls);
      if (Object.keys(urls).length) render();
    } catch { imagesLoaded = false; }
  }

  // ---- 목록 ----
  function filtered() {
    const q = state.q.trim().toLowerCase();
    return state.orders.filter((o) =>
      // 고르는 중: 인보이스는 해외 발주(달러)만, 거래명세서는 국내 발주만
      (!state.pick || (state.pickFor === "inv") === (o.fx > 0)) &&
      // '확인 전'에는 수정 요청이 온 발주도 함께 보여요
      (state.filter === "all" || (o.status || "new") === state.filter || (state.filter === "new" && o.request)) &&
      (!q || [o.id, o.customer.company, o.customer.person, o.customer.phone].join(" ").toLowerCase().includes(q))
    );
  }

  function renderStats() {
    const st = (s) => state.orders.filter((o) => (o.status || "new") === s);
    if (ADMIN) {
      const today = D.dateKey(new Date().toISOString());
      const fresh = st("new");
      $("#statToday").textContent = `${state.orders.filter((o) => D.dateKey(o.createdAt) === today).length}건`;
      const reqs = state.orders.filter((o) => o.request).length;
      $("#statNew").textContent = `${fresh.length}건${reqs ? ` +요청 ${reqs}` : ""}`;
      $("#statAmount").textContent = won(fresh.reduce((a, o) => a + (o.totals.amount || 0), 0));
    } else {
      $("#statAll").textContent = `${state.orders.length}건`;
      $("#statWait").textContent = `${st("new").length + st("confirmed").length}건`;
      $("#statShip").textContent = `${st("shipped").length}건`;
    }
  }

  // 하루 합계: 관리자는 원화로 모두 더하고(해외 발주는 원화 사입가), 해외 회원은 달러로
  function sumText(items) {
    if (!ADMIN && items.every((o) => o.hidden)) return `${num(items.reduce((a, o) => a + (o.totals.qty || 0), 0))}개`;   // 사입가를 숨긴 거래처
    const krw = (l) => l.reduce((a, o) => a + (o.totals.amount || 0), 0);
    const us = ADMIN ? [] : items.filter((o) => o.fx > 0);
    if (!us.length) return won(krw(items));
    const rest = items.filter((o) => !(o.fx > 0));
    return D.usd(us.reduce((a, o) => a + D.view(o).totals.amount, 0)) + (rest.length ? ` · ${won(krw(rest))}` : "");
  }

  // ---- 발행 체크 (거래명세서 만들기 · 인보이스 발행하기에서 발주마다) ----
  const ISSUE = { stmt: "거래명세서 발급 및 발송", tax: "세금계산서 발행", inv: "인보이스 발급 및 발송", paid: "입금 확인" };
  const issueKinds = (o) => (o.fx > 0 ? ["inv", "paid"] : ["stmt", "tax"]);   // 해외 발주는 인보이스 · 입금 확인
  const allIssued = (o) => !!o.issued && issueKinds(o).every((k) => o.issued[k]);
  const issuing = new Set();   // 저장하는 중인 체크 (발주번호/종류)
  function issueHtml(o) {
    const v = o.issued || {};
    return `<div class="iss" role="group" aria-label="${esc(o.id)} 발행 체크">${issueKinds(o).map((k) => {
      const at = v[k] && !Number.isNaN(Date.parse(v[k])) ? D.whenLabel(v[k]) : "";
      const tip = v[k] ? [at, v[`${k}By`]].filter(Boolean).join(" · ") : "";
      return `<label${v[k] ? ` class="on"` : ""}${tip ? ` title="${esc(tip)}"` : ""}>${ISSUE[k]}<input type="checkbox" data-iss="${k}" data-id="${esc(o.id)}"${v[k] ? " checked" : ""}${issuing.has(`${o.id}/${k}`) ? " disabled" : ""}></label>`;
    }).join("")}</div>`;
  }
  async function toggleIssue(id, kind, on) {
    const o = state.orders.find((x) => x.id === id), key = `${id}/${kind}`; if (!o || issuing.has(key)) return;
    const before = o.issued || {};
    issuing.add(key);
    o.issued = Object.assign({}, before, { [kind]: on ? new Date().toISOString() : "", [`${kind}By`]: "" });
    render();
    let fail = "";
    try {
      const saved = await API.setIssued(id, kind, on, state.key);
      // 다른 칸을 저장하는 중이면 그 칸은 화면 값을 그대로 둬요
      const now = state.orders.find((x) => x.id === id);
      if (now) now.issued = Object.assign({}, now.issued, { [kind]: saved[kind], [`${kind}By`]: saved[`${kind}By`] });
    } catch (err) {
      fail = err.message;
      const now = state.orders.find((x) => x.id === id);
      if (now) now.issued = Object.assign({}, now.issued, { [kind]: before[kind] || "", [`${kind}By`]: before[`${kind}By`] || "" });
    }
    issuing.delete(key);
    render();
    if (/관리자 키|다시 로그인/.test(fail)) { logout(true); openGate(fail); }
    else if (fail) toast(`체크를 저장하지 못했어요. ${fail}`);
  }

  function render() {
    renderStats();
    const today = D.dateKey(new Date().toISOString());
    const list = filtered(), checks = ADMIN && !!state.pick;
    const byDay = new Map();
    for (const o of list) {
      const k = D.dateKey(o.createdAt);
      if (!byDay.has(k)) byDay.set(k, []);
      byDay.get(k).push(o);
    }
    $("#orderList").innerHTML = list.length
      ? [...byDay.values()].map((items) => `
        <section class="day">
          <h3>${D.dateLabel(items[0].createdAt)}${D.dateKey(items[0].createdAt) === today ? ' <em>오늘</em>' : ""}
            <span>${items.length}건 · ${sumText(items)}</span></h3>
          ${items.map((o) => `${checks ? `<div class="pick-item${allIssued(o) ? " all-iss" : ""}">` : ""}
            <button type="button" class="row${state.pick ? (state.pick.has(o.id) ? " picked" : "") : `${ADMIN && o.status === "shipped" && !o.request ? " sent" : ""}${state.sel === o.id ? " on" : ""}`}" data-id="${esc(o.id)}"${state.pick ? ` aria-pressed="${state.pick.has(o.id)}"` : ""}>
              ${state.pick ? `<span class="pick-box" aria-hidden="true"></span>` : `<span class="dot ${rowCls(o)}" aria-hidden="true"></span>`}
              <span class="who"><b>${esc(ADMIN ? o.customer.company : o.id)}</b><small>${D.timeLabel(o.createdAt)}${ADMIN ? ` · ${esc(o.id)}` : ""} · ${o.totals.kinds}종${o.hidden ? "" : ` ${num(o.totals.qty)}개`}</small></span>
              <span class="amt"><b>${D.totalText(o)}</b><small class="${rowCls(o)}">${rowText(o)}</small></span>
            </button>${checks ? `${issueHtml(o)}</div>` : ""}`).join("")}
        </section>`).join("")
      : `<p class="list-empty">${state.pick && state.pickFor === "inv" ? "조건에 맞는 해외 발주가 없어요" : state.pick && state.orders.length ? "조건에 맞는 국내 발주가 없어요" : state.orders.length ? "조건에 맞는 발주가 없어요" : "아직 보낸 발주가 없어요"}</p>`;
    renderDetail();
    renderAdmin();
    if (window.Statement) window.Statement.onRender();
  }

  // ---- 상세 ----
  function renderDetail() {
    // 거래명세서 화면 (statement.js)
    const sv = $("#stmtView");
    if (sv) sv.hidden = !state.stmt;
    const iv = $("#invView");   // 해외 인보이스 (invoice.js)
    if (iv) iv.hidden = !state.inv;
    if (state.stmt || state.inv) {
      $("#detail").hidden = true; $("#detailEmpty").hidden = true;
      document.body.classList.add("has-sel");
      return;
    }
    const o = state.orders.find((x) => x.id === state.sel);
    $("#detail").hidden = !o;
    $("#detailEmpty").hidden = !!o;
    document.body.classList.toggle("has-sel", !!o);
    if (!o) return;
    // 입력하는 사이 다른 사람이 출고를 등록했으면: 새 출고는 다음 차수로, 고치던 출고는 새 내용으로
    const dr = drafts.get(o.id);
    if (dr && dr.isNew) dr.n = window.Ships.next(o);
    else if (dr && !(o.ships || []).some((s) => s.n === dr.n && s.rev === dr.rev)) drafts.delete(o.id);
    const st = o.status || "new";
    const shipped = st === "shipped";
    const pill = $("#statusPill");
    const some = partial(o), sent = (o.ships || []).length;
    pill.textContent = some ? "일부 출고" : STATUS_TEXT[st];
    pill.className = `pill ${st === "new" ? "new" : some ? "part" : shipped ? "ship" : "ok"}`;
    $("#confirmedAt").textContent = st !== "new" && o.confirmedAt
      ? `${D.whenLabel(o.confirmedAt)} 삼묘상점 ${shipped ? "발송" : "확인"}` : "";
    if (ADMIN) {
      const t = $("#toggleStatus");
      t.hidden = shipped || !!sent;
      t.textContent = st === "confirmed" ? "확인 취소" : "확인 완료로 표시";
      t.className = st === "confirmed" ? "" : "confirm";
      // 예전처럼 한 번에 발송한 발주(출고 기록 없음)는 안내만, 나머지는 남은 수량이 있으면 더 출고할 수 있어요
      const rest = window.Ships.leftSum(o), can = rest > 0 && !(shipped && !sent) && !drafts.has(o.id);
      $("#shipBtn").hidden = !can;
      $("#shipBtn").textContent = sent ? "남은 수량 모두 출고하기" : "한 번에 모두 출고하기";
      $("#shipPart").hidden = !can;
      $("#shipPart").textContent = `+ ${window.Ships.next(o)}차 출고 등록`;
      $("#shipPreview").hidden = !can;
      $("#shipClose").hidden = !can || !window.Ships.any(o) || shipped;
      $("#shipDone").hidden = !shipped || !!sent;
    } else {
      const e = $("#editBtn");
      e.hidden = shipped;
      e.textContent = st === "new" ? "수정하기" : o.request ? "수정 요청 다시 하기" : "수정 요청하기";
    }
    renderRequest(o);
    $("#doc").innerHTML = D.html(o);
    window.Ships.decorate($("#doc"), o, ADMIN, drafts.get(o.id));
  }

  // 수정 요청 상자: 요청 중이면 바뀐 내용, 처리됐으면 결과
  function renderRequest(o) {
    const box = $("#reqBox");
    if (!box) return;
    const r = o.request, res = o.requestResult;
    box.className = "req-box no-print";
    if (r) {
      box.innerHTML = `<h4>${ADMIN ? "거래처가 수정을 요청했어요" : "수정 요청을 보냈어요"}<small>${esc(D.whenLabel(r.at))}</small></h4>
        ${ADMIN ? "" : `<p>삼묘상점이 확인하고 반영하면 아래 주문서가 바뀌어요.</p>`}
        <div style="margin-top:10px">${D.diffHtml(o, r)}</div>
        ${ADMIN ? `<div class="req-acts"><button type="button" id="reqNo">거절하기</button><button type="button" id="reqOk" class="primary">요청대로 반영하기</button></div>` : ""}`;
    } else if (res) {
      const ok = res.result === "accepted";
      box.classList.add(ok ? "done" : "no");
      box.innerHTML = `<p><b>${ok ? "수정 요청이 반영됐어요" : "수정 요청이 반영되지 않았어요"}</b> · ${esc(D.whenLabel(res.at))}${ok || ADMIN ? "" : "<br>자세한 내용은 삼묘상점에 문의해 주세요."}</p>`;
    }
    box.hidden = !r && !res;
  }

  async function resolveRequest(accept, btn) {
    const o = state.orders.find((x) => x.id === state.sel); if (!o || !o.request) return;
    if (!confirm(accept ? "요청한 내용으로 발주를 바꿀까요?" : "수정 요청을 거절할까요?")) return;
    btn.disabled = true;
    try {
      const saved = await API.resolveRequest(o.id, accept, state.key);
      Object.keys(o).forEach((k) => delete o[k]);
      Object.assign(o, saved);
      render();
      toast(accept ? "요청한 내용으로 바꿨어요" : "수정 요청을 거절했어요");
    } catch (err) {
      if (/관리자 키/.test(err.message)) { logout(true); openGate(err.message); }
      else toast(err.message);
    } finally { btn.disabled = false; }
  }

  // 직원으로 로그인하면 관리자 키 자리에 "staff:토큰"이 들어가요. 직원 이름 등은 따로 기억해요.
  const ROLE_STORE = "samyo-admin-role";
  const isStaff = () => state.key.indexOf("staff:") === 0;
  const roleInfo = () => { try { return JSON.parse(sessionStorage.getItem(ROLE_STORE) || "null"); } catch { return null; } };
  function renderAdmin() {
    const b = $("#adminBtn");
    if (b) b.hidden = !state.key;
    if (!ADMIN) return;
    const staff = !!state.key && isStaff(), who = $("#whoAmI"), pwb = $("#staffPwBtn");
    document.body.classList.toggle("staff-mode", staff);
    if (who) {
      const r = roleInfo();
      who.hidden = !state.key;
      who.textContent = staff ? `직원 · ${(r && r.name) || ""}` : "사장님";
    }
    if (pwb) pwb.hidden = !staff;
    // 직원은 거래처 관리 탭을 못 써요 → 발주 내역으로
    if (staff && !$("#accountsView").hidden) document.querySelector('.tabs button[data-tab="orders"]')?.click();
  }

  // ---- 관리자 로그인 (admin.html) ----
  let gateMode = "staff";
  function setGateMode(m) {
    gateMode = m;
    for (const b of document.querySelectorAll("#gate [data-gm]")) b.setAttribute("aria-pressed", b.dataset.gm === m);
    $("#gateHelpStaff").hidden = m !== "staff"; $("#gateHelpOwner").hidden = m !== "owner";
    $("#gateId").hidden = $("#gatePw").hidden = m !== "staff"; $("#gateKey").hidden = m !== "owner";
    (m === "staff" ? ($("#gateId").value ? $("#gatePw") : $("#gateId")) : $("#gateKey")).focus();
  }
  function openGate(msg) {
    if (!ADMIN) return;
    $("#gateError").hidden = !msg; $("#gateError").textContent = msg || "";
    $("#gateKey").value = ""; $("#gatePw").value = "";
    if (!$("#gate").open) $("#gate").showModal();
    setGateMode(gateMode);
  }
  async function submitGate() {
    const btn = $("#gateOk");
    let key, role, vr;
    btn.disabled = true;
    try {
      if (gateMode === "staff") {
        const id = $("#gateId").value.trim(), pw = $("#gatePw").value;
        if (!id || !pw) return;
        const r = await API.staffLogin(id, pw);
        key = r.key; role = r.staff;
      } else {
        key = $("#gateKey").value.trim();
        if (!key) return;
        vr = await API.verifyKey(key);
      }
      state.key = key;
      try { sessionStorage.setItem(KEY_STORE, key); if (role) sessionStorage.setItem(ROLE_STORE, JSON.stringify(role)); else sessionStorage.removeItem(ROLE_STORE); } catch {}
      $("#gatePw").value = ""; $("#gateKey").value = "";
      $("#gate").close();
      renderAdmin();
      if (role && role.mustChange) { openMyPw(true); return; }   // 임시 비밀번호 → 먼저 새 비밀번호로
      afterLogin();
      toast(role ? `${role.name}님, 직원으로 로그인했어요` : vr && vr.weak ? "관리자로 로그인했어요 · ⚠️ 관리자 키가 짧아요. Apps Script 설정에서 12자 이상(추천 16자 이상)으로 바꿔 주세요" : "관리자로 로그인했어요");
    } catch (err) {
      $("#gateError").hidden = false; $("#gateError").textContent = err.message;
    } finally { btn.disabled = false; }
  }
  function afterLogin() {
    document.dispatchEvent(new CustomEvent("admin-key", { detail: state.key }));
    load({ quiet: true });
  }
  // ---- 직원: 내 비밀번호 바꾸기 ----
  let pwForced = false;
  function openMyPw(force) {
    pwForced = !!force;
    $("#mpCur").value = $("#mpNew").value = $("#mpNew2").value = "";
    $("#mpErr").hidden = true;
    $("#mpNote").textContent = force ? "임시 비밀번호로 로그인했어요. 새 비밀번호(8자 이상)로 바꾸면 바로 일을 시작할 수 있어요." : "새 비밀번호는 8자 이상으로 정해 주세요.";
    $("#mpCancel").textContent = force ? "로그아웃" : "나중에";
    $("#myPwDialog").showModal();
    $("#mpCur").focus();
  }
  async function submitMyPw() {
    const err = (m) => { $("#mpErr").hidden = false; $("#mpErr").textContent = m; };
    const cur = $("#mpCur").value, nw = $("#mpNew").value;
    if (!cur) return err("지금 비밀번호를 넣어 주세요");
    if (nw.length < 8) return err("새 비밀번호는 8자 이상으로 정해 주세요");
    if (nw !== $("#mpNew2").value) return err("새 비밀번호 두 개가 서로 달라요");
    const btn = $("#mpOk"); btn.disabled = true;
    try {
      const s = await API.staffPassword(cur, nw, state.key);
      try { sessionStorage.setItem(ROLE_STORE, JSON.stringify(s)); } catch {}
      $("#mpCur").value = $("#mpNew").value = $("#mpNew2").value = "";
      $("#myPwDialog").close();
      toast("비밀번호를 바꿨어요");
      if (pwForced) { pwForced = false; afterLogin(); }
    } catch (x) {
      if (/관리자 키/.test(x.message)) { $("#myPwDialog").close(); logout(true); openGate(x.message); }
      else err(x.message);
    } finally { btn.disabled = false; }
  }
  function logout(silent) {
    if (isStaff()) API.staffLogout(state.key);
    state.key = "";
    try { sessionStorage.removeItem(KEY_STORE); sessionStorage.removeItem(ROLE_STORE); } catch {}
    state.orders = []; render();
    renderAdmin();
    document.dispatchEvent(new CustomEvent("admin-key", { detail: "" }));
    if (!silent) location.href = "./"; // 로그아웃하면 첫 로그인 화면으로
  }
  window.AdminKey = { get: () => state.key, isStaff: () => !!state.key && isStaff(), expired: (msg) => { logout(true); openGate(msg); } };
  // 거래명세서(statement.js)가 목록 상태를 함께 써요
  window.AdminOrders = { state, render, filtered, toast };

  // ---- 이벤트 ----
  on("#gateOk", "click", submitGate);
  for (const s of ["#gateKey", "#gateId", "#gatePw"]) on(s, "keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); submitGate(); } });
  on("#gate", "click", (e) => { const b = e.target.closest("[data-gm]"); if (b) { $("#gateError").hidden = true; setGateMode(b.dataset.gm); } });
  on("#staffPwBtn", "click", () => openMyPw(false));
  on("#mpOk", "click", submitMyPw);
  on("#mpNew2", "keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); submitMyPw(); } });
  on("#mpCancel", "click", () => { $("#myPwDialog").close(); if (pwForced) { pwForced = false; logout(); } });
  on("#myPwDialog", "cancel", (e) => { if (pwForced) e.preventDefault(); });
  on("#gate", "cancel", (e) => e.preventDefault()); // 관리자 화면은 로그인해야만 써요
  on("#adminBtn", "click", () => logout());
  on("#refresh", "click", () => load());
  on(".seg", "click", (e) => {
    const b = e.target.closest("button[data-f]"); if (!b) return;
    state.filter = b.dataset.f;
    for (const x of e.currentTarget.querySelectorAll("button")) x.setAttribute("aria-pressed", x === b);
    render();
  });
  on("#q", "input", (e) => { state.q = e.target.value; render(); });
  on("#orderList", "change", (e) => {
    const c = e.target.closest("input[data-iss]"); if (c) toggleIssue(c.dataset.id, c.dataset.iss, c.checked);
  });
  on("#orderList", "click", (e) => {
    const b = e.target.closest(".row"); if (!b) return;
    if (state.pick) { // 거래명세서에 넣을 발주 고르기
      const id = b.dataset.id;
      if (state.pick.has(id)) state.pick.delete(id); else state.pick.add(id);
      render();
      return;
    }
    state.stmt = null; state.inv = null;
    state.sel = b.dataset.id;
    history.replaceState(null, "", `#${encodeURIComponent(state.sel)}`);
    render();
    if (window.matchMedia("(max-width: 1000px)").matches) window.scrollTo({ top: 0 });
  });
  on("#back", "click", () => {
    state.sel = null; state.stmt = null; state.inv = null;
    history.replaceState(null, "", location.pathname);
    render();
  });

  on("#toggleStatus", "click", async (e) => {
    const o = state.orders.find((x) => x.id === state.sel); if (!o) return;
    const next = o.status === "confirmed" ? "new" : "confirmed";
    const btn = e.currentTarget;
    btn.disabled = true;
    try {
      const saved = await API.setStatus(o.id, next, state.key);
      Object.assign(o, { status: saved.status, confirmedAt: saved.confirmedAt });
      render();
      toast(next === "confirmed" ? "확인 완료로 표시했어요" : "확인 전으로 되돌렸어요");
    } catch (err) {
      if (/관리자 키/.test(err.message)) { logout(true); openGate(err.message); }
      else toast(err.message);
    } finally { btn.disabled = false; }
  });

  // ---- 발주 삭제 (관리자) : 취소 요청 · 테스트 발주 ----
  on("#delBtn", "click", () => {
    const o = state.orders.find((x) => x.id === state.sel); if (!o) return;
    $("#delSummary").textContent = `${o.customer.company} · ${o.id} · ${o.totals.kinds}종 ${num(o.totals.qty)}개 · ${D.totalText(o)}`;
    $("#delShipWarn").hidden = o.status !== "shipped" && !(o.ships && o.ships.length);
    $("#delDialog").showModal();
  });
  on("#delCancel", "click", () => $("#delDialog").close());
  on("#delOk", "click", async (e) => {
    const o = state.orders.find((x) => x.id === state.sel); if (!o) return;
    const btn = e.currentTarget;
    btn.disabled = true; btn.textContent = "삭제하는 중…";
    try {
      await API.deleteOrder(o.id, state.key);
      state.orders = state.orders.filter((x) => x.id !== o.id);
      state.sel = null;
      history.replaceState(null, "", location.pathname);
      $("#delDialog").close();
      render();
      toast(`${o.id} 발주를 삭제했어요`);
    } catch (err) {
      $("#delDialog").close();
      if (/관리자 키/.test(err.message)) { logout(true); openGate(err.message); }
      else if (/알 수 없는 요청/.test(err.message)) toast("구글 시트(Apps Script)를 새 버전으로 배포해야 삭제할 수 있어요");
      else toast(err.message);
    } finally { btn.disabled = false; btn.textContent = "삭제하기"; }
  });

  on("#reqBox", "click", (e) => {
    const b = e.target.closest("#reqOk, #reqNo"); if (b) resolveRequest(b.id === "reqOk", b);
  });

  // ---- 수정하기 · 수정 요청하기 (거래처) → 주문 화면에서 상품을 다시 골라요 ----
  on("#editBtn", "click", () => {
    const o = state.orders.find((x) => x.id === state.sel); if (!o || o.status === "shipped") return;
    // 이미 보낸 수정 요청이 있으면 그 내용에서 이어서 고쳐요
    const base = o.request ? Object.assign({}, o, o.request) : o;
    try { sessionStorage.setItem(EDIT_KEY, JSON.stringify({ id: o.id, status: o.status, groups: base.groups, customer: base.customer })); } catch {}
    location.href = `./?edit=${encodeURIComponent(o.id)}`;
  });

  // ---- 발송 완료 · 출고 반영 (관리자) ----
  // 삼묘오피스 주소 뒤에 #ship-발주번호-SKU-수량-SKU-수량…(-m적용내용) 을 붙여 엽니다.
  // (삼묘오피스는 '#이름' 형태만 받을 수 있어서 영문·숫자·하이픈으로만 만들어요. 'SKU-' 머리말은 뺍니다.)
  // 나눠서 출고하면 발주번호 뒤에 -r차수 가 붙고 그 차수의 수량만 들어가요 (모두 지운 차수는 -x → 재고를 되돌려요)
  function shipLines(q) {
    const sum = new Map();
    for (const [sku, n] of Object.entries(q)) {
      const code = String(sku || "").replace(/^SKU-/i, "").toUpperCase();
      if (/^[A-Z0-9]{8}$/.test(code) && n > 0) sum.set(code, (sum.get(code) || 0) + Number(n));
    }
    return [...sum];
  }
  const roundQty = (o, n) => { if (!n) return window.Ships.left({ groups: o.groups }); const s = (o.ships || []).find((x) => x.n === n); return s ? s.lines : {}; };
  // 입출고 기록 '적용 내용'에 들어갈 말: 업체명 · 배송지점 (· 오픈 물량 지점명)
  // 한글은 주소에 못 넣어서 UTF-8 바이트를 16진수로 바꿔 끝에 '-m…'로 붙여요
  function shipLabel(o) {
    const c = o.customer || {};
    return [c.company, c.address, c.kind === "오픈 물량" && c.openBranch ? `오픈 물량 ${c.openBranch}` : ""]
      .map((s) => String(s || "").trim()).filter(Boolean).join(" · ").slice(0, 60);
  }
  const hex = (s) => [...new TextEncoder().encode(s)].map((b) => b.toString(16).padStart(2, "0")).join("");
  const shipHead = (o, view, n) => `ship${view ? "v" : ""}-${String(o.id).replace(/[^0-9A-Za-z-]/g, "")}${n ? `-r${n}` : ""}-`;
  function shipCode(o, view, n, qty) {
    let label = shipLabel(o);
    const head = shipHead(o, view, n) + (shipLines(qty).map(([s, q]) => `${s}-${q}`).join("-") || "x");
    // 출고 취소는 붙여 넣지 않고 바로 열리게 업체명을 줄여서라도 짧게
    if (/-x$/.test(head)) { const c = [...label]; while (c.length && head.length + 2 + hex(c.join("")).length > HASH_MAX) c.pop(); label = c.join("").trim(); }
    return `${head}${label ? `-m${hex(label)}` : ""}`;
  }
  // claude.ai 는 약 128자보다 긴 #주소를 삼묘오피스에 넘겨주지 않아요.
  // 길면 출고 정보를 클립보드에 복사하고 짧은 주소(#ship-발주번호-p)로 열어, 삼묘오피스에서 붙여 넣게 해요.
  const HASH_MAX = 120;
  // view = true: 출고 후 미리보기 (#shipv-…) — 삼묘오피스가 재고만 보여 주고 반영하지 않아요
  // n = 차수 (0 이면 예전처럼 발주 전체), qty = 보낼 수량 { SKU: 수량 }
  function openOffice(o, view, n = 0, qty = roundQty(o, n)) {
    const base = String(window.ORDER_CONFIG.officeUrl || "").split("#")[0];
    if (!base) { toast("config.js 에 삼묘오피스 주소(officeUrl)를 넣어 주세요"); return null; }
    const code = shipCode(o, view, n, qty);
    if (code.length <= HASH_MAX) return window.open(`${base}#${code}`, "_blank", "noopener");
    // 새 탭을 열기 전에 복사해야 해요 (창이 바뀌면 복사가 막혀요)
    let copied;
    try { copied = navigator.clipboard.writeText(code); } catch (e) { copied = Promise.reject(e); }
    copied.then(
      () => toast("출고 정보를 복사했어요. 삼묘오피스 창에서 Ctrl+V 로 붙여 넣어 주세요", 6000),
      () => showShipCode(code)
    );
    return window.open(`${base}#${shipHead(o, view, n)}p`, "_blank", "noopener");
  }
  // 자동 복사가 막혔을 때: 출고 정보를 보여 주고 직접 복사하게 해요
  function showShipCode(code) {
    let d = document.getElementById("shipCodeDlg");
    if (!d) {
      d = document.createElement("dialog"); d.id = "shipCodeDlg"; d.className = "gate-dialog";
      d.innerHTML = `<form class="gate-card" method="dialog"><h2>출고 정보 복사</h2>
        <p class="muted">자동 복사가 안 됐어요. 아래 글자를 모두 복사(Ctrl+C)해서 삼묘오피스 창에 붙여 넣어 주세요.</p>
        <textarea readonly rows="4" style="width:100%;font:13px/1.4 monospace"></textarea>
        <div class="actions"><button type="submit" class="primary">닫기</button></div></form>`;
      document.body.appendChild(d);
    }
    const ta = d.querySelector("textarea"); ta.value = code;
    d.showModal(); ta.focus(); ta.select();
  }
  // ---- 나눠서 출고: 주문서 오른쪽 칸에 입력 → 저장 → 삼묘오피스 재고 반영 ----
  const cur = () => state.orders.find((x) => x.id === state.sel);
  const today = () => D.dateKey(new Date().toISOString());
  const NEW_TRACK = `${window.Ships.CARRIERS[0]} `;
  function startDraft(o, n, fill) {
    const s = n && (o.ships || []).find((x) => x.n === n);
    if (n && !s) return;
    drafts.set(o.id, s
      ? { n, isNew: false, rev: s.rev, at: s.at, tracks: s.tracks.length ? s.tracks.slice() : [NEW_TRACK], q: Object.assign({}, s.lines) }
      : { n: window.Ships.next(o), isNew: true, at: today(), tracks: [NEW_TRACK], q: {} });
    if (fill) fillRest(o);
    render();
    const el = $("#doc .sx-scroll");
    el.scrollLeft = el.scrollWidth;
    el.scrollIntoView({ block: "start", behavior: "smooth" });
    (s && !s.tracks.length ? $("#sxTracks input") : $("#doc input[data-sku]"))?.focus({ preventScroll: true });
  }
  function fillRest(o) {
    const d = drafts.get(o.id), rest = window.Ships.left(o, d.n);
    for (const k of Object.keys(rest)) if (rest[k] > 0) d.q[k] = String(rest[k]);
  }
  function merge(o, saved) { Object.keys(o).forEach((k) => delete o[k]); Object.assign(o, saved); }
  function shipFail(err) {
    if (/관리자 키|직원 로그인이 끝/.test(err.message)) { logout(true); openGate(err.message); }
    else if (/알 수 없는 요청/.test(err.message)) toast("구글 시트(Apps Script)를 새 버전으로 배포해야 쓸 수 있어요");
    else toast(err.message);
  }
  // 저장한 뒤: 재고에 반영할지 물어봐요 (누르는 순간 새 탭이 열려야 해서 창으로 한 번 더 받아요)
  let stock = null;   // { o, n }
  function askStock(o, n, title, qty) {
    const off = !(o.ships || []).some((x) => x.n === n);   // 취소한 출고
    $("#shipHelp").hidden = off;
    $("#shipCancel").textContent = off ? "닫기" : "나중에";
    $("#shipOk").textContent = off ? "삼묘오피스 다시 열기" : "재고에 반영하기";
    stock = { o, n };
    $("#shipTitle").textContent = title;
    $("#shipSummary").textContent = `${o.customer.company} · ${o.id}${qty ? ` · ${qty}` : ""}`;
    $("#shipDialog").showModal();
  }
  const sameQty = (a, b) => { const k = Object.keys(a); return k.length === Object.keys(b).length && k.every((x) => a[x] === b[x]); };
  async function saveDraft(btn) {
    const o = cur(), d = o && drafts.get(o.id); if (!d) return;
    const r = window.Ships.sum($("#doc"), d);
    if (r.bad || (!r.qty && d.isNew)) return;
    if (!r.qty) { askCancel(o, d.n); return; }   // 모두 0으로 고치면 출고 취소
    if (!d.at) { toast("출고일을 골라 주세요"); $("#sxAt").focus(); return; }
    const before = d.isNew ? {} : roundQty(o, d.n);
    btn.disabled = true; btn.textContent = "저장하는 중…";
    try {
      const saved = await API.saveShip({ id: o.id, n: d.n, isNew: d.isNew, rev: d.rev, at: d.at, tracks: window.Ships.cleanTracks(d.tracks), lines: r.lines }, state.key);
      drafts.delete(o.id);
      merge(o, saved);
      render();
      if (sameQty(before, r.lines)) toast(`${d.n}차 출고 정보를 저장했어요`);

      else askStock(o, d.n, `${d.n}차 출고를 저장했어요`, `${r.kinds}종 ${num(r.qty)}개`);
    } catch (err) {
      btn.disabled = false; btn.textContent = "저장하기";
      shipFail(err);
    }
  }
  // 출고 취소: 기록을 아예 지우고, 삼묘오피스를 열어 빠졌던 재고를 되돌려요
  let cancel = null;   // { o, n, rev }
  function askCancel(o, n) {
    const s = (o.ships || []).find((x) => x.n === n); if (!s) return;
    const d = drafts.get(o.id), q = Object.values(s.lines).reduce((a, b) => a + b, 0);
    cancel = { o, n, rev: d && !d.isNew && d.n === n ? d.rev : s.rev };
    $("#undoTitle").textContent = `${n}차 출고를 취소할까요?`;
    $("#undoSummary").textContent = `${o.customer.company} · ${o.id} · ${s.at.replace(/-/g, ".")}${q ? ` · ${num(q)}개` : ""}`;
    $("#undoDialog").showModal();
  }
  async function runCancel(btn) {
    if (!cancel) return;
    const { o, n, rev } = cancel;
    // 새 탭은 누르는 순간 열어 두고, 취소가 끝난 다음에 삼묘오피스로 보내요 (실패하면 닫아요)
    const base = String(window.ORDER_CONFIG.officeUrl || "").split("#")[0], url = base ? `${base}#${shipCode(o, false, n, {})}` : "";
    const tab = url ? window.open("", "_blank") : null;
    if (tab) try { tab.opener = null; tab.document.title = "출고 취소 중"; tab.document.body.textContent = "출고를 취소하는 중이에요. 잠시 후 삼묘오피스가 열려요…"; } catch (e) {}
    btn.disabled = true; btn.textContent = "취소하는 중…";
    try {
      const saved = await API.removeShip(o.id, n, rev, state.key);
      const d = drafts.get(o.id); if (d && !d.isNew && d.n === n) drafts.delete(o.id);
      merge(o, saved);
      $("#undoDialog").close();
      render();
      if (tab) tab.location.replace(url);
      askStock(o, n, `${n}차 출고를 취소했어요`, tab ? "새 탭의 삼묘오피스에서 '재고 맞추기'까지 눌러야 재고가 되돌아와요" : "아래 버튼을 눌러 재고를 되돌려 주세요");
    } catch (err) { if (tab) tab.close(); $("#undoDialog").close(); shipFail(err); }
    finally { btn.disabled = false; btn.textContent = "출고 취소하기"; }
  }
  if (ADMIN) {
    const doc = $("#doc"), draft = () => drafts.get(state.sel);
    doc.addEventListener("input", (e) => {
      const d = draft(); if (!d) return;
      if (e.target.id === "sxAt") d.at = e.target.value;
      else if (e.target.dataset.tr || e.target.dataset.tc) {
        const S = window.Ships, i = e.target.dataset.tr || e.target.dataset.tc, box = e.target.closest(".sx-trk"), sel = box.querySelector("select"), no = box.querySelector("input");
        if (e.target === sel) { const s = S.splitTrack(no.value); if (S.CARRIERS.includes(s.c)) no.value = s.no; no.placeholder = sel.value === "우체국택배" ? "번호 13자리" : "405-2135-4223"; }
        d.tracks[i] = S.joinTrack(sel.value, no.value);
        if (e.target === no) sel.value = S.splitTrack(d.tracks[i]).c || sel.value;   // 번호 칸에 '우체국 123…'처럼 적어도 택배사가 따라가요
      }
      else if (e.target.dataset.sku) window.Ships.sum(doc, d);
    });
    // 운송장 여러 줄을 붙여 넣으면 칸을 나눠요
    doc.addEventListener("paste", (e) => {
      const d = draft(), i = e.target.dataset && e.target.dataset.tr; if (!d || i == null) return;
      const rows = e.clipboardData.getData("text").split(/\r?\n/).map((s) => s.replace(/\s+/g, " ").trim()).filter(Boolean);
      const S = window.Ships, c = S.splitTrack(d.tracks[i]).c;
      if (rows.length < 2 && !S.splitTrack(rows[0]).c) return;
      e.preventDefault();
      d.tracks.splice(Number(i), 1, ...rows.map((t) => (S.splitTrack(t).c ? t : S.joinTrack(c, t)))); d.tracks = d.tracks.slice(0, 30);
      $("#sxTracks").innerHTML = window.Ships.tracksIn(d);
    });
    doc.addEventListener("keydown", (e) => {
      if (e.key !== "Enter" || !e.target.dataset || !e.target.dataset.sku) return;
      e.preventDefault();
      const all = [...doc.querySelectorAll("input[data-sku]")], nx = all[all.indexOf(e.target) + 1];
      if (nx) { nx.focus(); nx.select(); }
    });
    doc.addEventListener("click", (e) => {
      const b = e.target.closest("button"), o = cur(), d = draft(); if (!b || !o) return;
      if (b.dataset.shipEdit) startDraft(o, Number(b.dataset.shipEdit));
      else if (b.dataset.shipStock) openOffice(o, false, Number(b.dataset.shipStock));
      else if (b.dataset.shipDel) askCancel(o, Number(b.dataset.shipDel));
      else if (!d) return;
      else if (b.id === "sxFill") { fillRest(o); for (const i of doc.querySelectorAll("input[data-sku]")) i.value = d.q[i.dataset.sku] || ""; window.Ships.sum(doc, d); }
      else if (b.id === "sxAddTr") {
        if (d.tracks.length >= 30) { toast("운송장은 30개까지 넣을 수 있어요"); return; }
        // 택배사는 앞 칸에서 고른 것을 이어서 골라 줘요
        const c = window.Ships.splitTrack(d.tracks[d.tracks.length - 1]).c;
        d.tracks.push(window.Ships.CARRIERS.includes(c) ? `${c} ` : NEW_TRACK);
        $("#sxTracks").innerHTML = window.Ships.tracksIn(d);
        const all = document.querySelectorAll("#sxTracks input"), el = all[all.length - 1];
        el.focus();
      }
      else if (b.id === "sxCancel") { drafts.delete(o.id); render(); }
      else if (b.id === "sxSave") saveDraft(b);
      else if (b.id === "sxDel") askCancel(o, d.n);
    });
    window.addEventListener("beforeunload", (e) => { if ([...drafts.values()].some((d) => Object.keys(d.q).length || window.Ships.cleanTracks(d.tracks).length)) e.preventDefault(); });
  }
  on("#shipPart", "click", () => { const o = cur(); if (o) startDraft(o); });
  on("#shipBtn", "click", () => { const o = cur(); if (o) startDraft(o, 0, true); });
  on("#shipCancel", "click", () => $("#shipDialog").close());
  on("#undoNo", "click", () => $("#undoDialog").close());
  on("#undoOk", "click", (e) => runCancel(e.currentTarget));
  on("#shipOk", "click", () => { $("#shipDialog").close(); if (stock) openOffice(stock.o, false, stock.n); });
  on("#shipClose", "click", async (e) => {
    const o = cur(), btn = e.currentTarget; if (!o) return;
    if (!confirm(`남은 ${num(window.Ships.leftSum(o))}개는 보내지 않고 발송 완료로 끝낼까요?`)) return;
    btn.disabled = true;
    try { merge(o, await API.setStatus(o.id, "shipped", state.key, true)); render(); toast("발송 완료로 표시했어요"); }
    catch (err) { shipFail(err); }
    finally { btn.disabled = false; }
  });
  on("#shipPreview", "click", () => {
    const o = cur(); if (!o) return;
    const rest = window.Ships.left(o);
    if (!shipLines(rest).length) { toast("재고현황판 SKU가 있는 상품이 없어요"); return; }
    openOffice(o, true, (o.ships || []).length ? window.Ships.next(o) : 0, rest);
  });
  on("#shipAgain", "click", () => { const o = cur(); if (o) openOffice(o); });

  on("#saveXlsx", "click", async (e) => {
    const o = state.orders.find((x) => x.id === state.sel); if (!o) return;
    const btn = e.currentTarget;
    btn.disabled = true;
    try { await window.saveOrderXlsx(o); } catch { toast("엑셀 파일을 만들지 못했어요"); }
    finally { btn.disabled = false; }
  });
  on("#print", "click", () => {
    const o = state.orders.find((x) => x.id === state.sel); if (!o) return;
    const old = document.title;
    document.title = window.I18N ? window.I18N.tr(D.fileBase(o)) : D.fileBase(o); // PDF로 저장할 때 파일 이름
    window.print();
    document.title = old;
  });

  // ---- 라벨 출력 화면에 주문 목록 건네주기 ----
  // 같은 주소의 바코드 라벨 화면(/samyo-label/)이 부탁하면 답해요. 관리자 키 · 담당자 · 연락처 · 주소는 보내지 않아요
  if (ADMIN && "BroadcastChannel" in window) {
    const ch = new BroadcastChannel("samyo-label-orders");
    const send = (orders) => ch.postMessage({ type: "orders", days: window.LabelOrders.days(orders) });
    let asking = false;
    ch.onmessage = async (e) => {
      if (!e.data || e.data.type !== "ask" || !state.key) return;
      const key = state.key;
      if (state.orders.length) send(state.orders);   // 지금 화면에 있는 목록을 먼저 주고, 새 목록을 받아 다시 줘요
      if (asking) return;
      asking = true;
      try { const list = await API.adminOrders(key); if (state.key === key) send(list); } catch { /* 먼저 보낸 목록을 그대로 써요 */ }
      asking = false;
    };
    document.addEventListener("admin-key", (e) => { if (e.detail) ch.postMessage({ type: "ready" }); });
    if (state.key) ch.postMessage({ type: "ready" });
  }

  // ---- 시작 ----
  // 주문 화면에서 '발주 내역 보기'로 오면 그 발주를 바로 열어요 (orders.html#발주번호)
  if (location.hash.length > 1) state.sel = decodeURIComponent(location.hash.slice(1));
  window.reloadOrders = load;
  load({ quiet: true });
})();
