// 모든 한국 제품 보기 — 해외 회원이 한국에서 파는 상품을 모두 둘러보는 화면 (정보만, 주문은 못 해요)
// 가격은 서버에서부터 보내지 않아요. 구매 문의는 채팅이나 메일로 받아요. 국내 회원은 이미 모든 상품을 주문할 수 있어서 버튼이 없어요.
(function () {
  "use strict";
  if (!window.SHOP_FOREIGN) return;
  const nav = document.querySelector(".top-actions"), layout = document.querySelector("main.layout");
  if (!nav || !layout) return;
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const MAIL = String((window.ORDER_CONFIG || {}).contactEmail || "").trim();
  const HASH = "#korea";
  const btn = document.createElement("button");
  btn.type = "button"; btn.className = "ghost korea-btn"; btn.textContent = "모든 한국 제품 보기";
  nav.prepend(btn);

  const view = document.createElement("main");
  view.id = "koreaView"; view.className = "korea"; view.hidden = true;
  view.innerHTML = `<div class="korea-head"><button type="button" class="ghost" data-back>← 주문 화면으로</button><h2>모든 한국 제품</h2></div>
    <div class="korea-note"><div><b>둘러보기 전용 화면이에요. 여기서는 주문할 수 없어요.</b>
      <p>한국에서 판매하는 모든 제품이에요. 한국어로 된 제품이 많아요. 구매를 원하는 제품이 있으면 채팅이나 메일로 문의해 주세요.</p></div>
      <div class="korea-ask"><button type="button" class="primary" data-chat>채팅으로 문의하기</button>${MAIL ? `<a class="button" href="mailto:${esc(MAIL)}"><span>메일 문의</span> <span data-raw>${esc(MAIL)}</span></a>` : ""}</div></div>
    <div class="korea-tools"><input type="search" placeholder="상품명 또는 SKU 검색" aria-label="상품명 또는 SKU 검색" autocomplete="off"><nav class="chips korea-chips" aria-label="카테고리"></nav><p class="muted korea-n"></p></div>
    <div class="korea-list"><p class="muted">불러오는 중…</p></div>`;
  layout.after(view);
  const $ = (s) => view.querySelector(s);
  const S = { list: null, cats: [], cat: "", q: "", busy: false };

  const NEW_MS = ((window.ORDER_CONFIG || {}).newDays > 0 ? window.ORDER_CONFIG.newDays : 30) * 86400000;
  const isNew = (d) => { const t = Date.parse(`${d || ""}T00:00:00+09:00`); return Number.isFinite(t) && Date.now() - t < NEW_MS; };
  function split(name, cat) {
    const i = name.indexOf("_"), en = name.indexOf(" – ");
    if (i < 0 && en > 0) return [name.slice(0, en), name.slice(en + 3)];
    return i > 0 ? [name.slice(0, i), name.slice(i + 1).replace(/_/g, " · ")] : [String(cat || "").replace(/\s*\([^)]*\)\s*$/, ""), name];
  }
  async function load() {
    if (S.list || S.busy) return;
    S.busy = true;
    $(".korea-list").innerHTML = `<p class="muted">불러오는 중…</p>`;
    try {
      const k = await window.OrderAPI.koreaList(window.PREVIEW_COUNTRY || "");
      const urls = {}, repo = new Set(window.PRODUCT_IMAGES || []);
      for (const [s, id] of Object.entries(k.images || {})) if (/^[\w-]{10,}$/.test(String(id))) urls[s] = `https://lh3.googleusercontent.com/d/${encodeURIComponent(id)}=w600`;
      const cats = []; for (const p of k.products) if (!cats.includes(p[2])) cats.push(p[2]);
      S.cats = cats;
      S.list = k.products.map(([name, sku, cat, can], i) => ({ name, sku, cat, can: !!can, i, d: isNew(k.newDates[sku]) ? k.newDates[sku] : "", img: urls[sku] || (repo.has(sku) ? `images/${sku}.jpg` : "") }))
        .sort((a, b) => cats.indexOf(a.cat) - cats.indexOf(b.cat) || b.d.localeCompare(a.d) || a.i - b.i);   // 주문 화면과 같은 순서
      draw();
    } catch (e) {
      $(".korea-list").innerHTML = `<p class="muted"></p><button type="button" data-again>다시 불러오기</button>`;
      $(".korea-list p").textContent = /알 수 없는 요청/.test(e.message) ? "제품 목록을 준비하고 있어요. 잠시 뒤에 다시 열어 주세요" : e.message;
    } finally { S.busy = false; }
  }
  function draw() {
    if (!S.list) return;
    const chip = (c, n) => `<button type="button" class="chip" data-cat="${esc(c)}" aria-pressed="${S.cat === c}"><span>${esc(c || "전체")}</span><span class="n">${n}</span></button>`;
    const sc = $(".chips-scroll"), left = sc ? sc.scrollLeft : 0;
    $(".korea-chips").innerHTML = chip("", S.list.length) + `<div class="chips-scroll">${S.cats.map((c) => chip(c, S.list.filter((p) => p.cat === c).length)).join("")}</div>`;
    $(".chips-scroll").scrollLeft = left;
    const q = S.q.trim().toLowerCase(), hit = S.list.filter((p) => (!S.cat || p.cat === S.cat) && (!q || p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q)));
    $(".korea-n").textContent = `${hit.length}개 상품`;
    const card = (p) => { const [pre, nm] = split(p.name, p.cat); return `<article class="card" data-sku="${esc(p.sku)}">${p.d ? `<span class="new-badge card-new">NEW</span>` : ""}
      ${p.img ? `<button type="button" class="thumb" data-zoom aria-label="${esc(p.name)} 크게 보기"><img src="${esc(p.img)}" alt="" loading="lazy" onerror="this.parentNode.classList.add('noimg');this.remove()"></button>` : `<div class="thumb noimg" aria-hidden="true"></div>`}
      <div class="body"><div class="prefix">${esc(pre)}</div><div class="name" title="${esc(p.name)}">${esc(nm)}</div>${p.can ? `<span class="korea-can">주문 가능</span>` : ""}</div></article>`; };
    $(".korea-list").innerHTML = S.cats.map((c) => { const l = hit.filter((p) => p.cat === c); return l.length ? `<section class="group"><h2><span>${esc(c)}</span><span class="muted">${l.length}</span></h2><div class="grid">${l.map(card).join("")}</div></section>` : ""; }).join("") || `<p class="muted">조건에 맞는 상품이 없습니다.</p>`;
  }
  let back = 0;
  function sync() {
    const on = location.hash === HASH;
    if (on === !view.hidden) return;
    if (on) back = scrollY;
    view.hidden = !on; layout.hidden = on; btn.setAttribute("aria-pressed", String(on));
    document.documentElement.classList.toggle("korea-on", on);
    btn.textContent = on ? "주문 화면으로" : "모든 한국 제품 보기";
    scrollTo(0, on ? 0 : back);
    if (on) load();
  }
  const leave = () => { history.replaceState(null, "", location.pathname + location.search); sync(); };
  btn.addEventListener("click", () => { if (view.hidden) location.hash = HASH; else leave(); });
  addEventListener("hashchange", sync);
  $("input").addEventListener("input", (e) => { S.q = e.target.value; draw(); });
  view.addEventListener("click", (e) => {
    const t = e.target.closest("[data-back],[data-chat],[data-cat],[data-zoom],[data-again]"); if (!t) return;
    if (t.matches("[data-back]")) leave();
    else if (t.matches("[data-chat]")) { if (window.openChat) window.openChat(); }
    else if (t.matches("[data-again]")) load();
    else if (t.matches("[data-cat]")) { S.cat = S.cat === t.dataset.cat ? "" : t.dataset.cat; draw(); }
    else {
      const p = S.list.find((x) => x.sku === t.closest(".card").dataset.sku), z = document.getElementById("zoomDialog");
      document.getElementById("zoomImg").src = p.img; document.getElementById("zoomName").textContent = p.name;
      document.getElementById("zoomLink").hidden = true; document.getElementById("zoomEdit").hidden = true;
      z.showModal();
    }
  });
  sync();
})();
