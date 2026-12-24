// 나눠서 출고 (1차 · 2차 …) — 주문서 오른쪽에 출고 칸을 붙여요
// 관리자 화면: 상품마다 출고 수량 · 출고일 · 운송장(여러 개)을 넣고 고쳐요.  거래처 화면: 보기만 해요.
// 넓은 화면은 표 오른쪽 칸으로, 휴대폰은 표 위의 '1차 출고' 상자로 보여요. 인쇄에는 나오지 않아요.
(function () {
  "use strict";
  const { esc, num } = window.OrderDoc;
  const day = (s) => esc(String(s || "").replace(/-/g, "."));
  const sumOf = (l) => Object.values(l).reduce((a, q) => a + (Number(q) || 0), 0);
  const kinds = (l) => Object.keys(l).filter((k) => l[k] > 0).length;

  /** 주문 수량 { SKU: 수량 } */
  function want(o) {
    const q = {};
    for (const g of o.groups || []) for (const l of g.lines || []) q[l.sku] = (q[l.sku] || 0) + (Number(l.qty) || 0);
    return q;
  }
  /** 남은 수량 { SKU: 수량 } (skip = 빼고 계산할 차수) */
  function left(o, skip) {
    const q = want(o);
    for (const s of o.ships || []) if (s.n !== skip) for (const [k, v] of Object.entries(s.lines)) if (k in q) q[k] = Math.max(0, q[k] - v);
    return q;
  }
  const leftSum = (o) => sumOf(left(o));
  const any = (o) => (o.ships || []).some((s) => sumOf(s.lines) > 0);   // 하나라도 나갔는지 (모두 0으로 고친 출고는 빼고)
  const next = (o) => Math.max(0, ...(o.ships || []).map((s) => s.n)) + 1;   // 새로 등록할 차수 (가운데 출고를 취소하면 번호가 비어요)
  const partial = (o) => any(o) && o.status !== "shipped";
  const offHtml = (s, admin) => (sumOf(s.lines) > 0 ? "" : `<em class="sx-off">${admin ? "0개" : "출고 취소"}</em>`);

  // "로젠택배 405-2135-4223" → 택배사와 번호를 나눠서 번호가 중간에 끊기지 않게
  const trackText = (t) => { const m = /^(\D+?)\s+(\d[\dA-Za-z-]*)$/.exec(t); return m ? `<span>${esc(m[1])}</span> <span class="n">${esc(m[2])}</span>` : `<span>${esc(t)}</span>`; };
  const trackHtml = (s) => (s.tracks.length ? `<ul class="sx-tr">${s.tracks.map((t) => `<li><button type="button" data-copy="${esc(t)}" title="운송장 번호 복사">${trackText(t)}</button></li>`).join("")}</ul>` : "");
  const actHtml = (s, admin) => (admin ? `<span class="sx-act"><button type="button" data-ship-edit="${s.n}">${s.tracks.length ? "수정" : "운송장 입력"}</button><button type="button" class="st" data-ship-stock="${s.n}" title="삼묘오피스 재고에 이 출고를 반영해요. 이미 반영했으면 두 번 빠지지 않아요">재고 반영</button><button type="button" class="del" data-ship-del="${s.n}" title="이 출고를 아예 지우고 재고를 되돌려요">출고 취소</button></span>` : "");

  /** 주문서(#doc)에 출고 칸 붙이기. d = 입력 중인 출고 { n, isNew, at, tracks, q } */
  function decorate(root, o, admin, d) {
    const ships = o.ships || [];
    if (!ships.length && !d) return;
    const table = root.querySelector(".doc-table"), doc = root.querySelector(".doc");
    const rest = left(o), room = d ? left(o, d.n) : null, more = sumOf(rest) > 0;
    const cols = ships.map((s) => (d && !d.isNew && s.n === d.n ? { d } : { s }));
    if (d && d.isNew) cols.push({ d });
    if (more && !d) cols.push({ rest: true });

    const ths = table.querySelectorAll("thead th"), n0 = ths.length, cg = table.querySelector("colgroup"), cs = cg.children;
    if (!o.hidden) {   // 사입가를 숨긴 거래처 주문서에는 금액 칸이 없어요
      ths[ths.length - 3].classList.add("w"); ths[ths.length - 1].classList.add("a");
      cs[cs.length - 3].classList.add("w"); cs[cs.length - 1].classList.add("a");
    }
    const cls = (c) => `sx ${c.d ? "dr" : c.rest ? "rs" : "sh"}`;
    cg.insertAdjacentHTML("beforeend", cols.map((c) => `<col class="${cls(c)}">`).join(""));
    // 머리글 위에 한 줄: 왼쪽은 안내, 오른쪽은 차수 · 출고일 · 운송장
    const sent = ships.reduce((a, s) => a + sumOf(s.lines), 0);
    const tip = d ? "오른쪽 칸에 이번에 보낼 수량을 넣어 주세요. 비워 두면 다음 출고로 남아요." : admin && more ? `지금까지 ${num(sent)}개 출고 · ${num(sumOf(rest))}개 남았어요` : "";
    add(table.tHead.rows[0], cols.map((c) => `<th class="${cls(c)} sn">${c.rest ? "" : "수량"}</th>`));
    table.tHead.insertAdjacentHTML("afterbegin", `<tr class="sx-head"><td colspan="${n0}">${tip}</td></tr>`);
    table.tHead.rows[0].insertAdjacentHTML("beforeend", cols.map((c) => `<th class="${cls(c)}">${
      c.d ? `<b>${c.d.n}차 출고</b><label>출고일<input type="date" id="sxAt" value="${esc(c.d.at)}"></label><div class="sx-in" id="sxTracks">${tracksIn(c.d)}</div><button type="button" id="sxFill">남은 수량 모두 넣기</button>`
      : c.rest ? "<b>남은 수량</b>"
      : `<b>${c.s.n}차 출고</b>${offHtml(c.s, admin)}<time>${day(c.s.at)}</time>${trackHtml(c.s)}${actHtml(c.s, admin)}`}</th>`).join(""));

    const seen = new Set();
    let gi = 0;
    for (const body of table.tBodies) {
      const g = o.groups[gi++], keys = [...new Set(g.lines.map((l) => l.sku))];
      const rows = body.rows;
      add(rows[0], cols.map((c) => `<td class="${cls(c)}"></td>`));
      g.lines.forEach((l, i) => {
        const first = !seen.has(l.sku); seen.add(l.sku);
        add(rows[i + 1], cols.map((c) => {
          if (!first) return `<td class="${cls(c)}"></td>`;
          if (c.d) return `<td class="${cls(c)}">${room[l.sku] > 0 ? `<input type="text" inputmode="numeric" maxlength="5" data-sku="${esc(l.sku)}" data-max="${room[l.sku]}" value="${esc(c.d.q[l.sku] ?? "")}" placeholder="최대 ${num(room[l.sku])}" aria-label="${esc(l.name)} 출고 수량" autocomplete="off">` : `<span class="sx-ok">출고 끝</span>`}</td>`;
          const q = c.rest ? rest[l.sku] : c.s.lines[l.sku];
          return `<td class="${cls(c)}">${q > 0 ? num(q) : c.rest ? '<span class="sx-ok">✓</span>' : ""}</td>`;
        }));
      });
      add(rows[rows.length - 1], cols.map((c) => {
        const src = c.rest ? rest : c.s ? c.s.lines : null, q = src ? keys.reduce((a, k) => a + (Number(src[k]) || 0), 0) : 0;
        return `<td class="${cls(c)}">${q ? num(q) : ""}</td>`;
      }));
    }
    add(table.tFoot.rows[0], cols.map((c) => `<td class="${cls(c)}"${c.d ? ' id="sxFoot"' : ""}>${c.d ? "" : num(sumOf(c.rest ? rest : c.s.lines))}</td>`));

    // 표가 넓어지면 옆으로 밀어서 봐요
    const extra = cols.reduce((a, c) => a + (c.d ? 176 : c.rest ? 72 : 110), 0);
    table.classList.add("has-sx"); if (d) table.classList.add("drafting");
    table.style.setProperty("--sx-w", `${(o.hidden ? 420 : o.fx > 0 ? 520 : 584) + extra}px`);
    doc.style.setProperty("--sx-max", `${900 + extra}px`); doc.classList.add("has-sx");
    const box = document.createElement("div"); box.className = "sx-scroll";
    table.before(box); box.append(table);
    if (ships.length && !d) box.insertAdjacentHTML("beforebegin", cards(o, admin, more ? rest : null));
    if (d) {
      box.insertAdjacentHTML("afterend", `<div class="sx-bar no-print"><p><b>${d.n}차 출고</b><span id="sxSum"></span></p>${
        d.isNew ? "" : '<button type="button" id="sxDel" class="danger-ghost">출고 취소</button>'}<button type="button" id="sxCancel">${d.isNew ? "취소" : "닫기"}</button><button type="button" id="sxSave" class="primary">저장하기</button></div>`);
      sum(root, d);
    }
  }
  const add = (tr, cells) => tr.insertAdjacentHTML("beforeend", cells.join(""));

  // 운송장은 "택배사 번호" 한 줄로 저장하고, 입력할 때만 택배사 고르기와 번호 칸으로 나눠요. 택배사를 늘리려면 여기에 더하면 돼요
  const CARRIERS = ["로젠택배", "우체국택배"];
  function splitTrack(t) {
    t = String(t || "").replace(/^\s+/, "");
    for (const c of CARRIERS) { const m = new RegExp(`^${c.replace("택배", "")}(?:택배)?(?=[\\s\\d:]|$)[\\s:]*(.*)$`).exec(t); if (m) return { c, no: m[1] }; }
    const m = /^(\D*[^\d\s-])\s+(\d.*)$/.exec(t);   // 예전에 직접 적은 다른 택배사
    return m ? { c: m[1], no: m[2] } : { c: "", no: t };
  }
  const known = (t) => CARRIERS.includes(splitTrack(t).c);
  const joinTrack = (c, no) => (known(no) ? no : c ? `${c} ${no}` : no);
  /** 저장할 모양으로: 번호가 없는 칸은 빼요 */
  const cleanTracks = (list) => list.map((t) => { const s = splitTrack(t), no = s.no.trim(); return no ? (s.c ? `${s.c} ${no}` : no) : ""; }).filter(Boolean);
  const tracksIn = (d) => `<span>운송장 (박스마다 하나씩)</span>${d.tracks.map((t, i) => {
    const s = splitTrack(t), opts = CARRIERS.includes(s.c) ? CARRIERS : [s.c].concat(CARRIERS);
    return `<div class="sx-trk"><select data-tc="${i}" aria-label="운송장 ${i + 1} 택배사">${opts.map((c) => `<option value="${esc(c)}"${c === s.c ? " selected" : ""}>${esc(c || "택배사 선택")}</option>`).join("")}</select><input type="text" data-tr="${i}" maxlength="45" value="${esc(s.no)}" placeholder="${s.c === "우체국택배" ? "번호 13자리" : "405-2135-4223"}" aria-label="운송장 ${i + 1} 번호" autocomplete="off"></div>`;
  }).join("")}<button type="button" id="sxAddTr">+ 운송장 추가</button>`;

  // 휴대폰용 상자
  function cards(o, admin, rest) {
    const name = {};
    for (const g of o.groups) for (const l of g.lines) name[l.sku] = l.name;
    const list = (l) => `<details><summary>상품 보기</summary><ul>${Object.keys(l).filter((k) => l[k] > 0).map((k) => `<li><span>${esc(name[k] || k)}</span><b>${num(l[k])}</b></li>`).join("")}</ul></details>`;
    return `<section class="sx-cards no-print">${o.ships.map((s) => `<div><h4>${s.n}차 출고<time>${day(s.at)}</time>${offHtml(s, admin) || `<small>${kinds(s.lines)}종 ${num(sumOf(s.lines))}개</small>`}</h4>${trackHtml(s)}${offHtml(s) ? "" : list(s.lines)}${actHtml(s, admin)}</div>`).join("")}${
      rest ? `<div class="rs"><h4>남은 수량<small>${kinds(rest)}종 ${num(sumOf(rest))}개</small></h4>${list(rest)}</div>` : ""}</section>`;
  }

  /** 입력한 수량 읽기 → { lines, kinds, qty, bad } 그리고 아래 합계 고치기 */
  function sum(root, d) {
    const lines = {}; let bad = 0;
    for (const i of root.querySelectorAll("input[data-sku]")) {
      const t = i.value.trim().replace(/,/g, ""), n = t === "" ? 0 : /^\d+$/.test(t) ? Number(t) : NaN;
      const wrong = !(n >= 0 && n <= Number(i.dataset.max));
      i.classList.toggle("bad", wrong); i.setAttribute("aria-invalid", String(wrong));
      if (t) d.q[i.dataset.sku] = i.value.trim(); else delete d.q[i.dataset.sku];
      if (wrong) bad++; else if (n) lines[i.dataset.sku] = n;
    }
    const r = { lines, kinds: kinds(lines), qty: sumOf(lines), bad };
    const s = root.querySelector("#sxSum"), f = root.querySelector("#sxFoot"), ok = root.querySelector("#sxSave");
    if (s) { s.textContent = bad ? `남은 수량보다 많거나 숫자가 아닌 칸이 ${bad}개 있어요` : r.qty ? `${r.kinds}종 ${num(r.qty)}개` : d.isNew ? "출고할 수량을 넣어 주세요" : "모두 0개예요 · 저장하면 이 출고가 취소돼서 없어져요"; s.className = bad ? "bad" : ""; }
    if (f) f.textContent = r.qty ? num(r.qty) : "";
    if (ok) ok.disabled = !!bad || (!r.qty && d.isNew);
    return r;
  }

  // 운송장을 누르면 복사 (번호만)
  document.addEventListener("click", (e) => {
    const b = e.target.closest && e.target.closest("[data-copy]"); if (!b) return;
    const t = b.dataset.copy, m = /[A-Za-z]{0,4}\d[\dA-Za-z -]{6,}$/.exec(t);
    navigator.clipboard.writeText((m ? m[0] : t).trim()).then(() => window.toast("운송장 번호를 복사했어요"), () => window.toast("복사하지 못했어요"));
  });

  window.Ships = { decorate, left, leftSum, any, next, partial, sum, tracksIn, splitTrack, joinTrack, cleanTracks, CARRIERS };
})();
