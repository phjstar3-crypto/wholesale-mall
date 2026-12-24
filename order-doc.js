// 주문서 한 장의 모양을 정하는 곳 — 텍스트 · 화면(HTML) · 시트(엑셀/구글 시트) 모두 여기서 만듭니다.
//
// 주문(order) 형식:
// { id, createdAt(ISO), status: "new"|"confirmed", confirmedAt, title, rate,
//   customer: { company, person, phone, address(배송지점), kind(일반 발주|오픈 물량), openBranch, date, memo },
//   groups: [{ category, qty, amount, lines: [{ sku, name, retail, price, qty, amount }] }],
//   totals: { kinds, qty, retail, amount, ask } }
(function () {
  "use strict";

  // 삼묘상점 브랜드 컬러: 로고 레드 #B92F38 · 네이비 #1E4D76
  const T = {
    ink: "#1B2533", sub: "#4A5565", muted: "#8A919B", faint: "#B5BAC1",
    line: "#E7E5E2", fill: "#F2F1EF", fill2: "#FAF9F8",
    red: "#B92F38", redSoft: "#FBECED", navy: "#1E4D76", navySoft: "#E9F0F6", white: "#FFFFFF",
  };
  const num = (n) => (Number(n) || 0).toLocaleString("ko-KR");
  const won = (n) => num(n) + "원";
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  // ---- 달러 (해외 회원) ---- 발주에 fx(1달러 = 몇 원)가 있으면 달러로 보여요. 저장된 금액은 늘 원화 사입가예요.
  const r1 = (n) => Math.round((n + 1e-9) * 10) / 10;
  const usdOf = (krw, fx) => Math.round((Number(krw) || 0) * 10 / fx) / 10;   // 소수점 1자리 반올림
  const usd = (n) => "$" + (Number(n) || 0).toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  /** 원화 주문 → 달러 주문 (한 개 값을 먼저 반올림하고 수량을 곱해요). 국내 주문은 그대로 */
  function view(o) {
    if (!o || o.usd || !(o.fx > 0)) return o;
    const groups = (o.groups || []).map((g) => {
      const lines = (g.lines || []).map((l) => { const price = usdOf(l.price, o.fx); return { ...l, price, amount: r1(price * (Number(l.qty) || 0)) }; });
      return { ...g, lines, amount: r1(lines.reduce((a, l) => a + l.amount, 0)) };
    });
    return { ...o, usd: true, hidden: false, krw: (o.totals || {}).amount || 0, groups, totals: { ...o.totals, amount: r1(groups.reduce((a, g) => a + g.amount, 0)) } };
  }
  const money = (o, n) => (o.usd ? usd(n) : won(n));   // 합계처럼 단위를 붙여 쓰는 금액
  const cell = (o, n) => (o.usd ? usd(n) : num(n));    // 표 안의 금액
  // 사입가를 숨긴 거래처(hidden)의 발주는 금액 없이 수량만 보여요
  const totalText = (o) => { const v = view(o); return v.hidden ? `${num(v.totals.qty)}개` : money(v, v.totals.amount); };
  const DOW = ["일", "월", "화", "수", "목", "금", "토"];

  // 한국 시간 기준 날짜 조각
  function kst(iso) {
    const d = new Date(new Date(iso).getTime() + 9 * 3600e3);
    return {
      y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate(),
      hh: d.getUTCHours(), mm: d.getUTCMinutes(), dow: DOW[d.getUTCDay()],
    };
  }
  const pad = (n) => String(n).padStart(2, "0");
  const dateKey = (iso) => { const k = kst(iso); return `${k.y}-${pad(k.m)}-${pad(k.d)}`; };
  const dateLabel = (iso) => { const k = kst(iso); return `${k.y}년 ${k.m}월 ${k.d}일 (${k.dow})`; };
  const timeLabel = (iso) => { const k = kst(iso); return `${k.hh < 12 ? "오전" : "오후"} ${k.hh % 12 || 12}:${pad(k.mm)}`; };
  const whenLabel = (iso) => { const k = kst(iso); return `${k.y}. ${pad(k.m)}. ${pad(k.d)}. ${timeLabel(iso)}`; };
  const stamp = (iso) => { const k = kst(iso); return `${k.y}${pad(k.m)}${pad(k.d)}`; };

  // 사입가 비율: 품목마다 다를 수 있어요 (l.rate). 예전 발주는 주문 전체 비율(o.rate) 하나예요.
  const lineRate = (o, l) => (l && l.rate > 0 ? l.rate : (o.rate || 1));
  const pctOf = (r) => Math.round(r * 100);
  /** 모든 품목이 같은 비율이면 그 % (예: 50), 품목마다 다르면 0 */
  function ratePct(o) {
    const s = new Set();
    for (const g of o.groups || []) for (const l of g.lines || []) s.add(pctOf(lineRate(o, l)));
    return s.size > 1 ? 0 : s.size ? [...s][0] : pctOf(o.rate || 1);
  }
  const discount = (o) => `${100 - ratePct(o)}%`;
  const unitNote = (o) => (o.usd ? "금액 단위: 달러 ($)" : `금액 단위: 원 · ${rateNote(o)}`);
  const rateNote = (o) => (ratePct(o) ? `사입가 = 소비자가의 ${ratePct(o)}%` : "사입가 = 품목별 비율 적용");
  const hasDiscount = (o) => !o.usd && !o.hidden && ratePct(o) !== 100;
  const TOT = (o) => (o.hidden ? "총 수량" : "총 합계 (사입가)");
  const eyebrow = (o) => (o.title || "").replace(/\s*주문하기\s*/, " ").replace(/\s+/g, " ").trim();
  const fileBase = (o) => `사입주문_${(o.customer.company || "업체").replace(/[\\/:*?"<>|]/g, "")}_${stamp(o.createdAt)}`;
  const amountText = (o, l) => (l.price ? money(o, l.amount) : "문의");
  // 주문 내용: 일반 발주 / 오픈 물량 (오픈 지점명). 예전 발주에는 없어요
  const kindText = (c) => !c || !c.kind ? "" : c.kind === "오픈 물량" ? `오픈 물량${c.openBranch ? ` (${c.openBranch})` : ""}` : String(c.kind);

  // ---------- 텍스트 (복사용) ----------
  function text(o) {
    o = view(o);
    const c = o.customer, t = o.totals;
    const out = [
      `[${eyebrow(o)} 사입 주문서]`,
      `주문일시: ${whenLabel(o.createdAt)}`,
      `업체명: ${c.company}`,
      `담당자: ${c.person} / ${c.phone}`,
    ];
    if (o.id) out.splice(1, 0, `발주번호: ${o.id}`);
    if (c.address) out.push(`배송지점: ${c.address}`);
    if (kindText(c)) out.push(`주문 내용: ${kindText(c)}`);
    if (c.date) out.push(`희망 출고일: ${c.date}`);
    if (c.memo) out.push(`요청사항: ${c.memo}`);
    if (o.hidden) {   // 금액 없이 수량만
      out.push("", "─ 주문 상품 (상품명 / 수량) ─");
      for (const g of o.groups) {
        out.push("", `■ ${g.category}`);
        for (const l of g.lines) out.push(`${l.name} / ${l.qty}개`);
        out.push(`${g.category} 소계 : ${g.qty}개`);
      }
      out.push("", "────────────", `총 ${t.kinds}종 ${t.qty}개`);
      return out.join("\n");
    }
    out.push("", o.usd ? "─ 주문 상품 (상품명 / 사입가 / 수량 / 합계) ─" : "─ 주문 상품 (상품명 / 소비자가 / 사입가 / 수량 / 합계) ─");
    for (const g of o.groups) {
      out.push("", `■ ${g.category}`);
      for (const l of g.lines) out.push(`${l.name} / ${o.usd ? "" : `${l.retail ? won(l.retail) : "문의"} / `}${l.price ? money(o, l.price) : "문의"} / ${l.qty}개 / ${amountText(o, l)}`);
      out.push(`${g.category} 소계 : ${money(o, g.amount)} (${g.qty}개)`);
    }
    out.push("", "────────────", `총 ${t.kinds}종 ${t.qty}개`);
    if (hasDiscount(o)) out.push(`소비자가 합계 ${won(t.retail)} → ${rateNote(o)}`);
    out.push(`총 합계(사입가) : ${money(o, t.amount)}${t.ask ? " + 가격 문의 품목" : ""}`);
    return out.join("\n");
  }

  // 상품 작은 사진 (images/<SKU>.jpg). 사진이 없으면 빈 칸으로 둬요.
  function thumb(sku) {
    if (!/^SKU-[A-Z0-9]{8}$/i.test(String(sku || ""))) return `<span class="doc-thumb"></span>`;
    const v = window.PRODUCT_IMAGES_VERSION ? `?v=${window.PRODUCT_IMAGES_VERSION}` : "";
    const synced = (window.PRODUCT_IMAGE_URLS || {})[sku];   // 삼묘오피스에서 동기화한 드라이브 사진
    const repo = `images/${esc(sku)}.jpg${v}`;
    // 드라이브 사진이 안 뜨면 GitHub images/ 사진으로 한 번 더, 그것도 없으면 빈 칸
    return synced
      ? `<img class="doc-thumb" src="${esc(synced)}" data-fb="${repo}" alt="" loading="lazy" onerror="if(this.dataset.fb){this.src=this.dataset.fb;this.removeAttribute('data-fb')}else{this.style.visibility='hidden'}">`
      : `<img class="doc-thumb" src="${repo}" alt="" loading="lazy" onerror="this.style.visibility='hidden'">`;
  }

  // ---------- 수정 요청: 지금 발주(a)와 요청한 내용(b) 비교 ----------
  function diff(a, b) {
    b = view({ fx: a.fx, ...b }); a = view(a);
    const flat = (o) => {
      const m = new Map();
      for (const g of o.groups || []) for (const l of g.lines || []) m.set(l.sku, l);
      return m;
    };
    const A = flat(a), B = flat(b), items = [];
    for (const [sku, l] of B) {
      const old = A.get(sku);
      if (!old) items.push({ type: "add", sku, name: l.name, to: l.qty });
      else if (old.qty !== l.qty) items.push({ type: "qty", sku, name: l.name, from: old.qty, to: l.qty });
    }
    for (const [sku, l] of A) if (!B.has(sku)) items.push({ type: "remove", sku, name: l.name, from: l.qty });
    const val = (c, k) => k === "kind" ? kindText(c || {}) : String((c || {})[k] || "");
    const info = [["담당자", "person"], ["연락처", "phone"], ["배송지점", "address"], ["주문 내용", "kind"], ["희망 출고일", "date"], ["요청사항", "memo"]]
      .filter(([, k]) => val(a.customer, k) !== val(b.customer, k))
      .map(([label, k]) => ({ label, from: val(a.customer, k), to: val(b.customer, k) }));
    return { items, info, from: a.totals || {}, to: b.totals || {} };
  }
  function diffHtml(a, b) {
    const d = diff(a, b), m = (n) => (a.fx > 0 ? usd(n) : won(n));
    const row = (it) => {
      const tag = { add: ["추가", "add"], remove: ["빼기", "rm"], qty: ["수량", "qty"] }[it.type];
      const q = it.type === "add" ? `${num(it.to)}개` : it.type === "remove" ? `<s>${num(it.from)}개</s>` : `${num(it.from)} → <b>${num(it.to)}</b>개`;
      return `<li><span class="chg ${tag[1]}">${tag[0]}</span>${thumb(it.sku)}<span class="chg-nm">${esc(it.name)}</span><span class="chg-q">${q}</span></li>`;
    };
    return `${d.items.length ? `<ul class="chg-list">${d.items.map(row).join("")}</ul>` : ""}
      ${d.info.length ? `<ul class="chg-info">${d.info.map((x) => `<li><span>${esc(x.label)}</span>${esc(x.from || "-")} → <b>${esc(x.to || "-")}</b></li>`).join("")}</ul>` : ""}
      ${!d.items.length && !d.info.length ? `<p class="muted-sm">바뀐 내용이 없어요</p>` : ""}
      <p class="chg-total">${a.hidden ? `총 ${num(d.from.qty)}개 → <b>${num(d.to.qty)}개</b>` : `총 ${num(d.from.qty)}개 · ${m(d.from.amount)} → <b>${num(d.to.qty)}개 · ${m(d.to.amount)}</b>`}</p>`;
  }

  // ---------- 화면 · 인쇄용 HTML ----------
  function html(o) {
    o = view(o);
    const qo = !!o.hidden;                     // 수량만: 소비자가 · 단가 · 합계 칸이 없어요
    const full = !o.usd && !qo, n5 = qo ? 3 : full ? 5 : 4;   // 달러 주문서에는 소비자가 칸이 없어요
    const c = o.customer, t = o.totals;
    const info = [
      ["업체명", c.company], ["담당자", c.person], ["연락처", c.phone],
      ["배송지점", c.address], ["주문 내용", kindText(c)], ["희망 출고일", c.date], ["요청사항", c.memo],
    ].filter(([, v]) => v);
    const meta = [o.id && `발주번호 ${o.id}`, `주문일시 ${whenLabel(o.createdAt)}`, o.editedAt && `수정 ${whenLabel(o.editedAt)}`].filter(Boolean).join("  ·  ");
    let no = 0;
    return `<article class="doc">
      <header class="doc-head">
        <p class="doc-eyebrow">${esc(eyebrow(o))}</p>
        <h1>사입 주문서</h1>
        <p class="doc-meta">${esc(meta)}</p>
      </header>
      <section class="doc-top">
        <dl class="doc-info">${info.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>
        <div class="doc-total">
          <span>${TOT(o)}</span>
          <strong>${qo ? `${num(t.qty)}개` : `${money(o, t.amount)}${t.ask ? " +" : ""}`}</strong>
          <small>${qo ? `${t.kinds}종` : `${t.kinds}종 ${num(t.qty)}개`}${hasDiscount(o) ? ` · 소비자가 ${won(t.retail)}에서 ${ratePct(o) ? `${discount(o)} 할인` : "품목별 할인"}` : ""}</small>
        </div>
      </section>
      <table class="doc-table${qo ? " qty-only" : full ? "" : " usd"}">
        <colgroup><col class="c-no"><col class="c-sku"><col>${full ? `<col class="c-n">` : ""}${qo ? `<col class="c-q">` : `<col class="c-n"><col class="c-q"><col class="c-a">`}</colgroup>
        <thead><tr><th>No</th><th>SKU</th><th>상품명</th>${full ? "<th>소비자가</th>" : ""}${qo ? "<th>수량</th>" : "<th>사입가</th><th>수량</th><th>합계</th>"}</tr></thead>
        ${o.groups.map((g) => `<tbody>
          <tr class="cat"><td colspan="${n5 + (qo ? 1 : 2)}">${esc(g.category)}<span>${g.lines.length}종</span></td></tr>
          ${g.lines.map((l) => `<tr>
            <td class="no">${++no}</td><td class="sku">${esc(l.sku)}</td><td class="nm"><div class="doc-nm">${thumb(l.sku)}<span>${esc(l.name)}</span></div></td>
            ${full ? `<td class="r">${l.retail ? num(l.retail) : "문의"}</td>` : ""}${qo ? "" : `<td class="w">${l.price ? cell(o, l.price) : "문의"}${full && !ratePct(o) && l.price ? `<small class="lr">${pctOf(lineRate(o, l))}%</small>` : ""}</td>`}
            <td class="q">${num(l.qty)}</td>${qo ? "" : `<td class="a">${l.price ? cell(o, l.amount) : "문의"}</td>`}</tr>`).join("")}
          <tr class="sub"><td colspan="${n5}">${esc(g.category)} 소계</td><td class="q">${num(g.qty)}</td>${qo ? "" : `<td class="a">${cell(o, g.amount)}</td>`}</tr>
        </tbody>`).join("")}
        <tfoot><tr><td colspan="${n5}">${TOT(o)}</td><td class="q">${num(t.qty)}</td>${qo ? "" : `<td class="a">${money(o, t.amount)}</td>`}</tr></tfoot>
      </table>
      ${qo ? "" : `<p class="doc-note">${unitNote(o)}${t.ask ? " · '문의' 품목은 별도 안내" : ""}</p>`}
      ${o.usd && document.body.dataset.mode === "admin" ? `<p class="doc-note fx-note">해외 발주 · 원화 사입가 합계 ${won(o.krw)} · 1달러 = ${won(o.fx)} 기준 (관리자에게만 보여요)</p>` : ""}
    </article>`;
  }

  // ---------- 시트 설계도 (엑셀 · 구글 시트가 같은 모양으로 그립니다) ----------
  // 열: A 여백 | B No | C SKU | D 상품명 | E 소비자가 | F 사입가 | G 수량 | H 합계 | I 여백
  const NUM = "#,##0";
  const WON = '#,##0"원"';
  const USD = '"$"#,##0.0';
  const bottom = T.fill;
  const STYLES = {
    eyebrow: { bold: true, size: 10, color: T.red },
    title: { bold: true, size: 22, color: T.navy },
    meta: { size: 10, color: T.muted },
    section: { bold: true, size: 12, color: T.navy, border: T.line },
    label: { size: 10, color: T.muted, border: bottom },
    value: { size: 10, color: T.ink, border: bottom, wrap: true },
    grandLabel: { bold: true, size: 11, color: T.red, bg: T.redSoft },
    grandValue: { bold: true, size: 16, color: T.red, bg: T.redSoft, align: "right", numFmt: WON },
    th: { bold: true, size: 9, color: T.navy, bg: T.navySoft, align: "center" },
    cat: { bold: true, size: 11, color: T.navy, border: T.line },
    no: { size: 9, color: T.faint, align: "center", border: bottom },
    sku: { size: 9, color: T.muted, align: "left", border: bottom },
    name: { size: 10, color: T.ink, border: bottom },
    retail: { size: 10, color: T.faint, align: "right", numFmt: NUM, border: bottom },
    price: { size: 10, color: T.sub, align: "right", numFmt: NUM, border: bottom },
    qty: { size: 10, bold: true, color: T.ink, align: "right", numFmt: NUM, border: bottom },
    amount: { size: 10, bold: true, color: T.ink, align: "right", numFmt: NUM, border: bottom },
    subLabel: { size: 10, bold: true, color: T.sub, bg: T.fill2, align: "right" },
    subQty: { size: 10, bold: true, color: T.sub, bg: T.fill2, align: "right", numFmt: NUM },
    subAmt: { size: 10, bold: true, color: T.red, bg: T.fill2, align: "right", numFmt: NUM },
    totLabel: { bold: true, size: 12, color: T.white, bg: T.navy, align: "right" },
    totQty: { bold: true, size: 12, color: T.white, bg: T.navy, align: "right", numFmt: NUM },
    totAmt: { bold: true, size: 13, color: T.white, bg: T.navy, align: "right", numFmt: WON },
    note: { size: 9, color: T.faint },
  };

  // 달러 주문서는 소비자가 열이 없어서 E 사입가 | F 수량 | G 합계 로 한 칸씩 당겨져요. 사입가를 숨긴 거래처는 E 수량까지만
  function sheetSpec(o) {
    o = view(o);
    const qo = !!o.hidden, full = !o.usd && !qo, W7 = qo ? 4 : full ? 7 : 6, [P, Q, A] = qo ? ["", "E", ""] : full ? ["F", "G", "H"] : ["E", "F", "G"];
    const tail = qo ? 1 : 2;   // 소계 · 합계 줄에서 이름 뒤에 오는 칸 수
    const styles = qo ? { ...STYLES, grandValue: { ...STYLES.grandValue, numFmt: NUM } } : full ? STYLES : Object.fromEntries(Object.entries(STYLES).map(([k, st]) =>
      [k, ["grandValue", "price", "amount", "subAmt", "totAmt"].includes(k) ? { ...st, numFmt: USD } : st]));
    const c = o.customer, t = o.totals;
    const rows = [];
    const add = (h, cells = []) => { rows.push({ h, cells }); return rows.length; };
    const gap = (h) => add(h);

    gap(18);
    add(20, [{ v: eyebrow(o), s: "eyebrow", span: W7 }]);
    add(40, [{ v: "사입 주문서", s: "title", span: W7 }]);
    add(22, [{ v: [o.id && `발주번호 ${o.id}`, `주문일시 ${whenLabel(o.createdAt)}`].filter(Boolean).join("   ·   "), s: "meta", span: W7 }]);
    gap(16);

    add(30, [{ v: "주문 정보", s: "section", span: W7 }]);
    for (const [k, v] of [
      ["업체명", c.company], ["담당자", c.person], ["연락처", c.phone],
      ["배송지점", c.address], ["주문 내용", kindText(c)], ["희망 출고일", c.date], ["요청사항", c.memo],
    ]) add(26, [{ v: k, s: "label", span: 2 }, { v: v || "-", s: "value", span: W7 - 2 }]);
    gap(16);

    add(30, [{ v: "주문 요약", s: "section", span: W7 }]);
    add(26, [{ v: "품목 / 수량", s: "label", span: 2 }, { v: `${t.kinds}종 / ${num(t.qty)}개`, s: "value", span: W7 - 2 }]);
    if (full) add(26, [{ v: "소비자가 합계", s: "label", span: 2 }, { v: won(t.retail), s: "value", span: 5 }]);
    const grand = { v: qo ? t.qty : t.amount, s: "grandValue", span: W7 - 2 };
    add(40, [{ v: "  " + TOT(o), s: "grandLabel", span: 2 }, grand]);
    gap(22);

    const headerRow = add(30, ["No", "SKU", "상품명", ...(qo ? [] : full ? ["소비자가", `사입가 (${discount(o)} 할인)`] : ["사입가"]), "수량", ...(qo ? [] : ["합계"])].map((v) => ({ v, s: "th" })));
    const subRows = [];
    let no = 0;
    for (const g of o.groups) {
      gap(8);
      add(32, [{ v: `${g.category}   ${g.lines.length}종`, s: "cat", span: W7 }]);
      const first = rows.length + 1;
      for (const l of g.lines) {
        const r = rows.length + 1;
        add(26, [
          { v: ++no, s: "no" },
          { v: l.sku, s: "sku" },
          { v: l.name, s: "name" },
          ...(full ? [{ v: l.retail || "문의", s: "retail" }] : []),
          ...(qo ? [] : [{ v: l.price || "문의", s: "price" }]),
          { v: l.qty, s: "qty" },
          ...(qo ? [] : [l.price ? { f: `${P}${r}*${Q}${r}`, v: l.amount, s: "amount" } : { v: "문의", s: "amount" }]),
        ]);
      }
      const last = rows.length;
      subRows.push(add(30, [
        { v: `${g.category} 소계`, s: "subLabel", span: W7 - tail },
        { f: `SUM(${Q}${first}:${Q}${last})`, v: g.qty, s: "subQty" },
        ...(qo ? [] : [{ f: `SUM(${A}${first}:${A}${last})`, v: g.amount, s: "subAmt" }]),
      ]));
    }
    gap(12);
    const totRow = add(42, [
      { v: TOT(o), s: "totLabel", span: W7 - tail },
      { f: subRows.map((n) => `${Q}${n}`).join("+") || "0", v: t.qty, s: "totQty" },
      ...(qo ? [] : [{ f: subRows.map((n) => `${A}${n}`).join("+") || "0", v: t.amount, s: "totAmt" }]),
    ]);
    grand.f = `${qo ? Q : A}${totRow}`;
    gap(8);
    if (!qo) add(20, [{ v: `${full ? `금액 단위: 원  ·  ${rateNote(o)}` : unitNote(o)}${t.ask ? "  ·  '문의' 품목은 별도 안내" : ""}`, s: "note", span: W7 }]);
    gap(18);

    return {
      title: `${fileBase(o)}`,
      sheetName: "사입 주문서",
      widths: qo ? [18, 44, 118, 420, 90, 18] : full ? [18, 44, 118, 300, 88, 110, 64, 112, 18] : [18, 44, 118, 360, 110, 64, 112, 18],
      startCol: 2,
      headerRow,
      rows,
      styles,
    };
  }

  window.OrderDoc = { view, money, usd, totalText, ratePct, text, html, diff, diffHtml, sheetSpec, fileBase, dateKey, dateLabel, timeLabel, whenLabel, won, num, esc, kst };
})();
