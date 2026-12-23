// 관리자 화면 '거래처 관리' 탭의 '직원 계정' — 사장님(관리자 키)만 직원을 추가 · 비밀번호 초기화 · 삭제해요.
// 직원은 메일 + 비밀번호로 로그인해서 발주 처리만 할 수 있어요 (서버 Code.gs 의 STAFF_OK).
(function () {
  "use strict";

  const API = window.OrderAPI;
  const $ = (s) => document.querySelector(s);
  const { esc } = window.OrderDoc;
  const toast = (m) => window.toast(m);
  const when = (iso) => (iso ? new Date(iso).toLocaleString("ko-KR", { dateStyle: "medium", timeStyle: "short" }) : "");
  let list = [], loaded = false;

  const ownerKey = () => { const K = window.AdminKey; return K && K.get() && !K.isStaff() ? K.get() : ""; };
  function onErr(err) {
    if (/관리자 키/.test(err.message)) window.AdminKey.expired(err.message);
    else if (/알 수 없는 요청/.test(err.message)) toast("Apps Script를 새 버전으로 배포해야 직원 계정을 쓸 수 있어요");
    else toast(err.message);
  }

  async function load() {
    const key = ownerKey();
    if (!key) { list = []; loaded = false; render(); return; }
    try { list = await API.staffList(key); loaded = true; render(); } catch (err) { onErr(err); }
  }

  function render() {
    const box = $("#staffList");
    if (!box) return;
    if (!list.length) { box.innerHTML = `<p class="staff-empty">${loaded ? "아직 직원 계정이 없어요. 아래에서 추가해 주세요." : "불러오는 중이에요…"}</p>`; return; }
    box.innerHTML = list.map((s) => `
      <div class="staff-row" data-id="${esc(s.id)}">
        <div class="sw"><b>${esc(s.name)}</b>${s.mustChange ? ` <span class="acc-tag warn">임시 비밀번호</span>` : ""}
          <small><code>${esc(s.id)}</code> · 추가 ${esc(when(s.at) || "-")}${s.lastLogin ? ` · 마지막 로그인 ${esc(when(s.lastLogin))}` : " · 아직 로그인 안 함"}</small></div>
        <label class="staff-perm" title="켜면 이 직원도 '주문 화면 보기'에서 상품의 ★ BEST 를 켜고 끌 수 있어요"><input type="checkbox" data-perm="best"${s.best ? " checked" : ""} /> BEST 선택 허용</label>
        <label class="staff-perm" title="켜면 이 직원도 '주문 화면 보기'에서 상품의 최소 주문 수량을 바꿀 수 있어요"><input type="checkbox" data-perm="moq"${s.moq ? " checked" : ""} /> 최소 수량 변경 허용</label>
        <button type="button" data-sact="reset">비밀번호 초기화</button>
        <button type="button" data-sact="remove" class="danger-ghost">삭제</button>
      </div>`).join("");
  }

  function showPw(s, pw) {
    $("#spFor").textContent = `${s.name} (${s.id})`;
    $("#spValue").textContent = pw;
    $("#staffPwDialog").showModal();
  }

  $("#staffForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const key = ownerKey();
    if (!key) { toast("사장님(관리자 키)으로 로그인해야 직원을 추가할 수 있어요"); return; }
    const f = e.target, name = f.elements.name.value.trim(), id = f.elements.id.value.trim().toLowerCase();
    if (!name) { toast("직원 이름을 넣어 주세요"); f.elements.name.focus(); return; }
    if (!f.elements.id.checkValidity() || !id) { toast("직원 메일 주소를 바르게 넣어 주세요"); f.elements.id.focus(); return; }
    const btn = f.querySelector("button"); btn.disabled = true;
    try {
      const r = await API.staffAdd(id, name, key);
      list = r.staff; loaded = true; render();
      f.reset();
      showPw({ name, id }, r.password);
    } catch (err) { onErr(err); } finally { btn.disabled = false; }
  });

  $("#staffList")?.addEventListener("click", async (e) => {
    const b = e.target.closest("[data-sact]"); if (!b) return;
    const key = ownerKey(); if (!key) return;
    const id = b.closest(".staff-row").dataset.id, s = list.find((x) => x.id === id) || { id, name: id };
    if (b.dataset.sact === "reset") {
      if (!confirm(`${s.name} 직원의 비밀번호를 초기화할까요?\n지금 로그인해 있는 기기는 로그아웃돼요.`)) return;
      b.disabled = true;
      try { const pw = await API.staffReset(id, key); s.mustChange = true; render(); showPw(s, pw); }
      catch (err) { onErr(err); } finally { b.disabled = false; }
    } else {
      if (!confirm(`${s.name} 직원 계정을 삭제할까요?\n바로 로그아웃되고 더는 로그인할 수 없어요.`)) return;
      b.disabled = true;
      try { list = await API.staffRemove(id, key); render(); toast(`${s.name} 직원 계정을 삭제했어요`); }
      catch (err) { onErr(err); b.disabled = false; }
    }
  });

  // 직원마다 'BEST 선택' · '최소 수량 변경' 허용 켜기 · 끄기
  $("#staffList")?.addEventListener("change", async (e) => {
    const c = e.target.closest("[data-perm]"); if (!c) return;
    const key = ownerKey(), on = c.checked, id = c.closest(".staff-row").dataset.id, s = list.find((x) => x.id === id) || { name: id };
    if (!key) { c.checked = !on; toast("사장님(관리자 키)으로 로그인해야 바꿀 수 있어요"); return; }
    c.disabled = true;
    try { list = await API.staffPerm(id, c.dataset.perm, on, key); render(); const m = c.dataset.perm === "moq"; toast(on ? `${s.name} 직원도 이제 ${m ? "최소 수량을 바꿀" : "BEST를 고를"} 수 있어요` : `${s.name} 직원의 ${m ? "최소 수량 변경" : "BEST 선택"}을 막았어요`); }
    catch (err) { c.checked = !on; c.disabled = false; onErr(err); }
  });

  $("#spCopy")?.addEventListener("click", async () => {
    try { await navigator.clipboard.writeText($("#spValue").textContent); toast("비밀번호를 복사했어요"); } catch { toast("복사하지 못했어요. 직접 적어 주세요"); }
  });
  $("#spClose")?.addEventListener("click", () => { $("#spValue").textContent = ""; $("#staffPwDialog").close(); });

  // 거래처 관리 탭을 열 때, 로그인 · 로그아웃할 때 다시 불러와요
  document.addEventListener("admin-key", () => load());
  document.querySelector('.tabs button[data-tab="accounts"]')?.addEventListener("click", () => load());
  if (ownerKey()) load(); else render();
})();
