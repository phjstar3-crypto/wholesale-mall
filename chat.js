// 채팅 문의 — 거래처와 삼묘상점의 1:1 대화 (삼묘오피스 팀 채팅과 같은 모양)
// 거래처 화면: 오른쪽 아래 '채팅 문의' 버튼과 떠 있는 채팅창. 관리자 화면(admin.html): '채팅' 탭.
// 대화는 구글 시트의 숨긴 '채팅' 탭, 사진은 드라이브 '거래처 채팅 사진' 폴더(비공개)에 저장돼요.
(function () {
  "use strict";

  const API = window.OrderAPI;
  const ADMIN = document.body.dataset.mode === "admin";
  const PREVIEW = !!(window.Session && window.Session.preview);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const tr = (s) => (window.I18N && !ADMIN ? window.I18N.tr(s) : s);
  const lang = () => (window.I18N && !ADMIN ? window.I18N.lang : "ko");
  const MAIL = String((window.ORDER_CONFIG || {}).contactEmail || "").trim();
  const MAX_PICS = 10;
  const ICON = {
    chat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/><path d="M8.5 11h.01M12 11h.01M15.5 11h.01"/></svg>',
    pic: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 9"/></svg>',
  };
  const toast = (m) => { if (typeof window.toast === "function") return window.toast(m); const t = document.getElementById("toast"); if (!t) return; t.textContent = m; t.classList.add("show"); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove("show"), 2400); };

  // ---- 글자 · 시각 ----
  // 웹 주소는 눌러서 새 탭으로 열리게
  const linkTxt = (s) => String(s || "").split(/((?:https?:\/\/|www\.)[^\s<>"']+)/i).map((p, i) => {
    if (!(i % 2)) return esc(p);
    const tail = (p.match(/[.,!?;:)\]'"~]+$/) || [""])[0], u = tail ? p.slice(0, -tail.length) : p;
    if (!u || /^www\.?$/i.test(u)) return esc(p);
    return `<a href="${esc(/^www\./i.test(u) ? "https://" + u : u)}" target="_blank" rel="noopener noreferrer">${esc(u)}</a>${esc(tail)}`;
  }).join("");
  const hm = (ts) => { const d = new Date(ts); return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`; };
  const dayKey = (ts) => new Date(ts).toDateString();
  const dayTxt = (ts) => new Date(ts).toLocaleDateString(lang(), { month: "long", day: "numeric", weekday: "short" });

  // ---- 사진: 보내기 전에 줄이고(긴 쪽 1600px), 받은 사진은 한 번만 불러와요 ----
  async function shrink(file) {
    const url = URL.createObjectURL(file);
    try {
      const im = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error("열 수 없는 사진이에요. JPG나 PNG로 보내 주세요")); i.src = url; });
      const k = Math.min(1, 1600 / Math.max(im.naturalWidth, im.naturalHeight));
      const c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(im.naturalWidth * k)); c.height = Math.max(1, Math.round(im.naturalHeight * k));
      const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height);
      return { type: "image/jpeg", data: c.toDataURL("image/jpeg", 0.85).split(",")[1] };
    } finally { URL.revokeObjectURL(url); }
  }
  const pics = new Map();   // 메시지 번호 → Promise<data URL>
  let picQ = Promise.resolve();   // 사진은 한 장씩 차례로 불러와요
  function picOf(id) {
    if (!pics.has(id)) {
      const p = picQ.then(() => (ADMIN ? API.chatPhoto(id, window.AdminKey.get()) : API.chatImage(id))).then((d) => `data:image/jpeg;base64,${d}`);
      picQ = p.catch(() => {});
      p.catch(() => pics.delete(id));
      pics.set(id, p);
    }
    return pics.get(id);
  }
  let box = null;
  function zoom(src) {
    if (!box) {
      box = document.createElement("dialog"); box.className = "chat-zoom";
      box.innerHTML = `<img alt=""><button type="button" class="dialog-x" aria-label="닫기">✕</button>`;
      box.addEventListener("click", () => box.close());
      document.body.appendChild(box);
    }
    box.querySelector("img").src = src; box.showModal();
  }

  // ---- 알림음 ----
  const SND = "samyo-chat-sound";
  let sound = true; try { sound = localStorage.getItem(SND) !== "off"; } catch {}
  function beep() {
    if (!sound) return;
    try {
      const A = beep.a || (beep.a = new (window.AudioContext || window.webkitAudioContext)());
      if (A.state === "suspended") { A.resume(); if (A.state === "suspended") return; }
      [880, 1175].forEach((f, i) => { const o = A.createOscillator(), g = A.createGain(), t = A.currentTime + i * 0.13; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.12, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22); o.connect(g).connect(A.destination); o.start(t); o.stop(t + 0.24); });
    } catch {}
  }
  function soundBtn(b) {
    const paint = () => { b.textContent = sound ? "🔔" : "🔕"; b.setAttribute("aria-pressed", String(sound)); b.title = sound ? "새 메시지 알림음 켜짐" : "새 메시지 알림음 꺼짐"; };
    b.setAttribute("aria-label", "알림음"); paint();
    b.addEventListener("click", () => { sound = !sound; try { localStorage.setItem(SND, sound ? "on" : "off"); } catch {} paint(); if (sound) beep(); });
  }

  /* 대화창 한 칸: 메시지 목록 + 입력 칸. mine(m) = 내가 보낸 말인지, send({text, img}) = 보내고 새 대화를 돌려줘요 */
  function pane(root, { mine, name, send, empty }) {
    root.innerHTML = `<div class="chat-msgs" aria-live="polite"></div>
      <div class="chat-prev" hidden></div>
      <form class="chat-form">
        <label class="chat-att" title="사진 보내기 (여러 장 · 붙여넣기 · 끌어다 놓기도 돼요)">${ICON.pic}<input type="file" accept="image/*" multiple aria-label="사진 보내기"></label>
        <textarea rows="1" maxlength="1000" placeholder="메시지를 입력하세요" aria-label="메시지"></textarea>
        <button type="submit" class="chat-send">보내기</button>
      </form>`;
    const $ = (s) => root.querySelector(s), list = $(".chat-msgs"), inp = $("textarea"), prev = $(".chat-prev"), btn = $(".chat-send");
    let files = [], busy = false, room = { msgs: [], other: 0 }, sig = "";
    const urls = new Map(), urlOf = (f) => { if (!urls.has(f)) urls.set(f, URL.createObjectURL(f)); return urls.get(f); };
    const dropUrl = (f) => { if (urls.has(f)) { URL.revokeObjectURL(urls.get(f)); urls.delete(f); } };
    const bottom = () => { list.scrollTop = list.scrollHeight; };

    function draw(r, { jump } = {}) {
      if (r) room = r;
      const s = JSON.stringify([room.msgs.length, (room.msgs[room.msgs.length - 1] || {}).id, room.other, lang()]);
      if (s === sig && !jump) return;
      const near = jump || !sig || list.scrollHeight - list.scrollTop - list.clientHeight < 80;
      sig = s;
      let day = "", html = "";
      for (const m of room.msgs) {
        if (dayKey(m.ts) !== day) { day = dayKey(m.ts); html += `<div class="chat-day" data-raw>${esc(dayTxt(m.ts))}</div>`; }
        const me = mine(m);
        html += `<div class="chat-row${me ? " me" : ""}"><div class="chat-meta"><b data-raw>${esc(me ? "" : name(m))}</b></div><div class="chat-line">
          <div class="chat-bub" data-raw>${m.img ? `<button type="button" class="chat-pic" data-pic="${esc(m.id)}" aria-label="${esc(tr("사진 크게 보기"))}"></button>` : ""}${m.text ? `<span>${linkTxt(m.text)}</span>` : ""}</div>
          <span class="chat-tm">${me && m.ts > room.other ? `<i class="chat-un" title="아직 안 읽었어요">1</i>` : ""}${me && ADMIN && m.by ? `<em data-raw>${esc(m.by)}</em>` : ""}${hm(m.ts)}</span></div></div>`;
      }
      list.innerHTML = html || `<div class="chat-empty">${empty || ""}</div>`;
      for (const b of list.querySelectorAll("[data-pic]")) {
        picOf(b.dataset.pic).then((u) => { const i = new Image(); i.alt = ""; i.onload = () => { const n = list.scrollHeight - list.scrollTop - list.clientHeight < 60; b.replaceChildren(i); if (n || near) bottom(); }; i.src = u; })
          .catch(() => { b.classList.add("bad"); b.textContent = tr("사진을 불러오지 못했어요"); });
      }
      if (near) bottom();
    }
    list.addEventListener("click", (e) => { const i = e.target.closest("[data-pic]"), im = i && i.querySelector("img"); if (im) zoom(im.src); });

    function drawPrev() {
      prev.hidden = !files.length;
      prev.innerHTML = files.map((f, i) => `<span class="chat-th"><img src="${urlOf(f)}" alt=""><button type="button" data-x="${i}" aria-label="사진 빼기">×</button></span>`).join("");
    }
    function add(list2) {
      const ok = [...list2].filter((f) => /^image\//.test(f.type));
      if (!ok.length) return;
      if (files.length + ok.length > MAX_PICS) toast(tr(`사진은 한 번에 ${MAX_PICS}장까지 보낼 수 있어요`));
      files = files.concat(ok).slice(0, MAX_PICS);
      drawPrev(); inp.focus();
    }
    prev.addEventListener("click", (e) => { const b = e.target.closest("[data-x]"); if (!b || busy) return; dropUrl(files.splice(Number(b.dataset.x), 1)[0]); drawPrev(); });
    $("input[type=file]").addEventListener("change", (e) => { add(e.target.files); e.target.value = ""; });
    inp.addEventListener("paste", (e) => { const f = [...(e.clipboardData || {}).files || []].filter((x) => /^image\//.test(x.type)); if (f.length) { e.preventDefault(); add(f); } });
    root.addEventListener("dragover", (e) => { if ([...e.dataTransfer.types].includes("Files")) { e.preventDefault(); root.classList.add("drop"); } });
    root.addEventListener("dragleave", (e) => { if (!root.contains(e.relatedTarget)) root.classList.remove("drop"); });
    root.addEventListener("drop", (e) => { e.preventDefault(); root.classList.remove("drop"); add(e.dataTransfer.files); });
    const grow = () => { inp.style.height = "auto"; inp.style.height = `${Math.min(inp.scrollHeight, 130)}px`; };
    inp.addEventListener("input", grow);
    inp.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing && e.keyCode !== 229) { e.preventDefault(); submit(); } });
    $("form").addEventListener("submit", (e) => { e.preventDefault(); submit(); });

    // 사진이 여러 장이면 한 장씩 보내요 (글은 첫 사진과 함께). 중간에 실패하면 남은 것만 다시 보낼 수 있어요
    async function submit() {
      if (busy) return;
      let text = inp.value.trim();
      if (!text && !files.length) return;
      busy = true; btn.disabled = true; inp.readOnly = true;
      const total = files.length;
      try {
        do {
          const f = files[0];
          if (f && total > 1) btn.textContent = `${total - files.length + 1}/${total}`; else btn.textContent = "…";
          const img = f ? await shrink(f) : null;
          const r = await send({ text, img });
          text = ""; inp.value = ""; grow();
          if (f) { dropUrl(f); files.shift(); drawPrev(); }
          if (r) draw(r, { jump: true });
        } while (files.length);
      } catch (e) { toast(tr(/알 수 없는 요청/.test(e.message) ? "채팅을 준비하고 있어요. 잠시 뒤에 다시 시도해 주세요" : e.message)); }
      finally { busy = false; btn.disabled = false; inp.readOnly = false; btn.textContent = tr("보내기"); inp.focus({ preventScroll: true }); }
    }
    return { draw, bottom, focus: () => inp.focus({ preventScroll: true }), get busy() { return busy; }, reset() { sig = ""; room = { msgs: [], other: 0 }; files.forEach(dropUrl); files = []; drawPrev(); inp.value = ""; grow(); }, lastTs: () => (room.msgs.length ? room.msgs[room.msgs.length - 1].ts : 0) };
  }

  if (ADMIN) adminChat(); else memberChat();

  // ==================== 거래처 화면 ====================
  function memberChat() {
    let fabs = document.querySelector(".fabs");
    if (!fabs) { fabs = document.createElement("div"); fabs.className = "fabs no-print"; document.body.appendChild(fabs); }
    const fab = document.createElement("button");
    fab.type = "button"; fab.className = "chat-fab"; fab.setAttribute("aria-expanded", "false"); fab.setAttribute("aria-label", "채팅 문의");
    fab.innerHTML = `${ICON.chat}<span class="chat-fab-t">채팅 문의</span><span class="chat-badge" hidden></span>`;
    fabs.appendChild(fab);
    const win = document.createElement("section");
    win.id = "chatWin"; win.className = "chat-win no-print"; win.hidden = true; win.setAttribute("aria-label", "채팅 문의");
    win.innerHTML = `<header class="chat-h"><span class="chat-dot"></span><div><strong>삼묘상점 채팅 문의</strong><small>상품 · 구매 문의를 남겨 주시면 답해 드려요</small></div>
      <button type="button" class="chat-snd"></button><button type="button" class="chat-x" aria-label="닫기">✕</button></header><div class="chat-body"></div>
      ${["n", "s", "e", "w", "ne", "nw", "se", "sw"].map((d) => `<span class="rz rz-${d}" data-rz="${d}" aria-hidden="true"></span>`).join("")}`;
    document.body.appendChild(win);
    soundBtn(win.querySelector(".chat-snd"));
    const badge = fab.querySelector(".chat-badge");
    let v = "", first = true, timer = 0, room = null, quietAt = Date.now(), polling = false;

    const P = pane(win.querySelector(".chat-body"), {
      mine: (m) => !m.shop, name: () => tr("삼묘상점"),
      empty: `<b>무엇이든 편하게 물어보세요</b><span>한국 제품 구매 문의도 여기로 남겨 주세요. 답이 오면 오른쪽 아래 버튼에 숫자가 떠요.</span>${MAIL ? `<a href="mailto:${esc(MAIL)}" data-raw>${esc(MAIL)}</a>` : ""}`,
      send: async (m) => {
        if (PREVIEW) throw new Error("관리자 미리보기에서는 보낼 수 없어요. 답장은 관리자 화면의 채팅 탭에서 해 주세요");
        const r = await API.chatSend(m); take(r); quietAt = Date.now(); return r;
      },
    });
    const seen = () => !win.hidden && document.visibilityState === "visible";
    function take(r) {
      if (r.same) return;
      const before = room ? room.msgs.filter((m) => m.shop).length : 0;
      v = r.v; room = r;
      const shopN = r.msgs.filter((m) => m.shop).length;
      if (!first && shopN > before) { quietAt = Date.now(); beep(); if (win.hidden) toast(tr("삼묘상점에서 답장이 왔어요")); }
      first = false;
      paintBadge();
    }
    function paintBadge() {
      const n = room && !seen() ? room.msgs.filter((m) => m.shop && m.ts > room.mine).length : 0;
      badge.hidden = !n; badge.textContent = n > 99 ? "99+" : String(n);
    }
    async function poll() {
      clearTimeout(timer);
      if (PREVIEW) { P.draw({ msgs: [], other: 0 }); return; }
      if (document.visibilityState === "visible" && !P.busy && !polling) {
        polling = true;
        try {
          const last = room && room.msgs.length ? room.msgs[room.msgs.length - 1].ts : 0;
          const read = seen() && room && last > room.mine ? last : 0;
          const r = await API.chat(v, read);
          if (read) room.mine = Math.max(room.mine, read);
          if (!P.busy) { take(r); if (!win.hidden) P.draw(room); }
        } catch {}
        polling = false;
      }
      // 열려 있으면 5초, 3분 동안 조용하면 15초, 닫혀 있으면 45초마다 확인해요
      timer = setTimeout(poll, win.hidden ? 45000 : Date.now() - quietAt > 180000 ? 15000 : 5000);
    }
    const phone = () => matchMedia("(max-width:700px)").matches;
    function open() {
      win.hidden = false; fab.setAttribute("aria-expanded", "true"); document.documentElement.classList.add("chat-on");
      restore(); quietAt = Date.now(); if (room) P.draw(room, { jump: true }); paintBadge(); if (!phone()) P.focus(); poll();
    }
    function close() { win.hidden = true; fab.setAttribute("aria-expanded", "false"); document.documentElement.classList.remove("chat-on"); fab.focus({ preventScroll: true }); }
    fab.addEventListener("click", () => (win.hidden ? open() : close()));
    win.querySelector(".chat-x").addEventListener("click", close);
    win.addEventListener("keydown", (e) => { if (e.key === "Escape") close(); });
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") poll(); });
    window.openChat = open;

    // ---- 창 옮기기 · 크기 조절 (자리는 이 기기에 기억해요) ----
    const POS = "samyo-chat-pos", MINW = 300, MINH = 360;
    const put = (x, y, w, h) => {
      w = Math.min(Math.max(MINW, w), innerWidth - 16); h = Math.min(Math.max(MINH, h), innerHeight - 16);
      Object.assign(win.style, { width: `${w}px`, height: `${h}px`, left: `${Math.min(Math.max(8, x), innerWidth - w - 8)}px`, top: `${Math.min(Math.max(8, y), innerHeight - h - 8)}px`, right: "auto", bottom: "auto" });
    };
    function restore() { if (phone()) { win.removeAttribute("style"); return; } try { const p = JSON.parse(localStorage.getItem(POS) || "null"); if (p && [p.x, p.y, p.w, p.h].every(Number.isFinite)) put(p.x, p.y, p.w, p.h); } catch {} }
    function drag(e, fn) {
      if (phone()) return;
      const r = win.getBoundingClientRect(), sx = e.clientX, sy = e.clientY;
      const mv = (ev) => fn(r, ev.clientX - sx, ev.clientY - sy);
      const up = () => { removeEventListener("pointermove", mv); removeEventListener("pointerup", up); win.classList.remove("moving"); const q = win.getBoundingClientRect(); try { localStorage.setItem(POS, JSON.stringify({ x: q.left, y: q.top, w: q.width, h: q.height })); } catch {} };
      win.classList.add("moving"); addEventListener("pointermove", mv); addEventListener("pointerup", up); e.preventDefault();
    }
    win.addEventListener("pointerdown", (e) => {
      const z = e.target.closest("[data-rz]");
      if (z) {
        const d = z.dataset.rz;
        drag(e, (r, dx, dy) => {
          let x = r.left, y = r.top, w = r.width, h = r.height;
          if (d.includes("e")) w += dx; if (d.includes("s")) h += dy;
          if (d.includes("w")) { w = Math.max(MINW, w - dx); x = r.right - w; }
          if (d.includes("n")) { h = Math.max(MINH, h - dy); y = r.bottom - h; }
          put(x, y, w, h);
        });
      } else if (e.target.closest(".chat-h") && !e.target.closest("button")) drag(e, (r, dx, dy) => put(r.left + dx, r.top + dy, r.width, r.height));
    });
    addEventListener("resize", () => { if (!win.hidden) restore(); });
    // 폰: 키보드가 올라오면 창을 보이는 영역에 맞춰요
    if (window.visualViewport) visualViewport.addEventListener("resize", () => { if (win.hidden || !phone()) return; const vv = visualViewport, kb = innerHeight - vv.height > 120; win.style.height = kb ? `${vv.height}px` : ""; win.style.bottom = kb ? `${innerHeight - vv.height - vv.offsetTop}px` : ""; P.bottom(); });
    poll();
  }

  // ==================== 관리자 화면 ====================
  function adminChat() {
    const $ = (s) => document.querySelector(s), view = $("#chatView"), tab = document.querySelector('.tabs button[data-tab="chat"]');
    if (!view || !tab) return;
    const badge = $("#chatBadge"), key = () => window.AdminKey.get();
    view.innerHTML = `<section class="panel chat-rooms"><div class="chat-rh"><h2>채팅 문의</h2><button type="button" class="ghost chat-snd"></button></div>
        <input type="search" class="chat-q" placeholder="거래처 찾기" aria-label="거래처 찾기"><div class="chat-list"></div></section>
      <section class="panel chat-room"><div class="chat-none"><p>왼쪽에서 거래처를 고르면<br>대화가 여기에 보여요</p></div>
        <div class="chat-one" hidden><header class="chat-h"><button type="button" class="ghost chat-back">← 목록</button><div><strong></strong><small></small></div></header><div class="chat-body"></div></div></section>`;
    soundBtn(view.querySelector(".chat-snd"));
    const S = { v: "", rooms: [], sel: "", rv: "", room: null, timer: 0, first: true, busy: false, off: false };
    const open = () => !view.hidden, shown = () => open() && document.visibilityState === "visible";
    const P = pane(view.querySelector(".chat-body"), {
      mine: (m) => m.shop, name: () => (cur() || {}).company || "거래처",
      empty: "<b>아직 나눈 대화가 없어요</b><span>먼저 말을 걸 수도 있어요. 거래처 화면의 채팅 버튼에 숫자가 떠요.</span>",
      send: async (m) => { const id = S.sel, r = await API.chatReply(id, m, key()); if (S.sel !== id) return null; S.rv = r.v; S.room = r; rooms(); return r; },
    });
    const cur = () => S.rooms.find((r) => r.id === S.sel);
    const when = (ts) => (dayKey(ts) === dayKey(Date.now()) ? hm(ts) : new Date(ts).toLocaleDateString("ko-KR", { month: "numeric", day: "numeric" }));
    const line = (r) => `<button type="button" class="chat-r" data-id="${esc(r.id)}" aria-pressed="${r.id === S.sel}"><span><b>${esc(r.company || r.id)}</b>${r.country && r.country !== "대한민국" ? `<em>${esc(r.country)}</em>` : ""}${r.status === "stopped" ? "<em>정지</em>" : r.status === "gone" ? "<em>삭제된 거래처</em>" : ""}</span>
      ${r.last ? `<small>${r.last.shop ? "나: " : ""}${esc(r.last.text || (r.last.img ? "사진" : ""))}</small><i>${when(r.last.ts)}</i>` : `<small>${esc(r.person || r.id)}</small>`}${r.unread ? `<span class="chat-badge">${r.unread > 99 ? "99+" : r.unread}</span>` : ""}</button>`;
    function drawRooms() {
      const n = S.rooms.reduce((a, r) => a + (r.unread || 0), 0);
      badge.hidden = !n; badge.textContent = n > 99 ? "99+" : String(n);
      const q = view.querySelector(".chat-q").value.trim().toLowerCase();
      const hit = S.rooms.filter((r) => !q || `${r.company} ${r.person} ${r.id} ${r.country}`.toLowerCase().includes(q));
      const on = hit.filter((r) => r.last).sort((a, b) => b.last.ts - a.last.ts), off = hit.filter((r) => !r.last).sort((a, b) => String(a.company).localeCompare(String(b.company), "ko"));
      const was = view.querySelector(".chat-list details");
      const keep = q || (was && was.open);
      view.querySelector(".chat-list").innerHTML = (S.off ? `<p class="list-empty">Apps Script를 새 버전으로 배포해야 써요</p>` : "") + on.map(line).join("") + (on.length || S.off ? "" : `<p class="list-empty">${q ? "대화한 거래처 중에는 없어요" : "아직 들어온 채팅 문의가 없어요"}</p>`) +
        (off.length ? `<details${keep ? " open" : ""}><summary>대화한 적 없는 거래처 ${off.length}곳</summary>${off.map(line).join("")}</details>` : "");
    }
    function fail(e) {
      if (/관리자 키|다시 로그인/.test(e.message)) window.AdminKey.expired(e.message);
      else if (/알 수 없는 요청/.test(e.message)) { S.off = true; if (open()) drawRooms(); }
      else if (open() && !/먼저 새 비밀번호|연결하지 못했/.test(e.message)) toast(e.message);
    }
    async function rooms() {
      const r = await API.chatRooms(S.v, key());
      if (r.same) return;
      const sum = (l) => l.reduce((a, x) => a + (x.unread || 0), 0), before = sum(S.rooms);
      S.off = false; S.v = r.v; S.rooms = r.rooms;
      if (!S.first && sum(S.rooms) > before) { beep(); if (!open()) toast("새 채팅 문의가 왔어요"); }
      S.first = false; drawRooms();
    }
    async function room() {
      const id = S.sel; if (!id) return;
      const last = S.room && S.room.msgs.length ? S.room.msgs[S.room.msgs.length - 1].ts : 0;
      const r = await API.chatOpen(id, S.rv, shown() && S.room && last > S.room.mine ? last : 0, key());
      if (S.sel !== id || r.same || P.busy) return;
      S.rv = r.v; S.room = r; P.draw(r);
      const end = r.msgs.length ? r.msgs[r.msgs.length - 1].ts : 0;
      if (shown() && end > r.mine) { r.mine = end; await API.chatOpen(id, "", end, key()).then((x) => { if (S.sel === id && !P.busy) { S.rv = x.v; S.room = x; P.draw(x); } }); }
    }
    async function poll() {
      clearTimeout(S.timer);
      if (key() && !S.busy) {
        S.busy = true;
        try { if (shown()) await room(); await rooms(); } catch (e) { fail(e); }
        S.busy = false;
      }
      S.timer = setTimeout(poll, S.off ? 300000 : shown() ? 6000 : 40000);   // 채팅 탭을 보고 있으면 6초, 아니면 40초마다
    }
    function pick(id) {
      if (P.busy) { toast("보내는 중이에요. 잠시만 기다려 주세요"); return; }
      S.sel = id; S.rv = ""; S.room = null; P.reset(); drawRooms();
      const r = cur() || {};
      view.classList.toggle("in-room", !!id);
      view.querySelector(".chat-none").hidden = !!id; view.querySelector(".chat-one").hidden = !id;
      if (!id) return;
      view.querySelector(".chat-one strong").textContent = r.company || id;
      view.querySelector(".chat-one small").textContent = [r.country, r.person, r.id].filter(Boolean).join(" · ");
      view.querySelector(".chat-msgs").innerHTML = `<div class="chat-empty">불러오는 중…</div>`;
      room().then(rooms).catch(fail);
    }
    view.querySelector(".chat-list").addEventListener("click", (e) => { const b = e.target.closest("[data-id]"); if (b) pick(b.dataset.id); });
    view.querySelector(".chat-q").addEventListener("input", drawRooms);
    view.querySelector(".chat-back").addEventListener("click", () => pick(""));
    tab.addEventListener("click", () => { S.v = ""; poll(); });
    $("#refresh").addEventListener("click", (e) => { if (open()) { e.stopImmediatePropagation(); S.v = ""; S.rv = ""; poll().then(() => toast("채팅을 새로 불러왔어요")); } }, true);
    document.addEventListener("admin-key", (e) => { if (e.detail) { S.first = true; S.v = ""; poll(); } else { S.rooms = []; S.v = ""; pics.clear(); pick(""); } });
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") poll(); });
    poll();
  }
})();
