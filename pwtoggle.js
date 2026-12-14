// 비밀번호 칸마다 오른쪽에 눈 모양 '보기' 버튼을 붙여요 (거래처 로그인 · 가입 · 내 정보 · 관리자 로그인 · 비밀번호 바꾸기).
// 나중에 만들어지는 화면(로그인 창, 내 정보 창)도 알아서 붙어요.
(function () {
  "use strict";

  const EYE = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="currentColor" d="M12 5C7 5 2.7 8.1 1 12c1.7 3.9 6 7 11 7s9.3-3.1 11-7c-1.7-3.9-6-7-11-7zm0 11.5A4.5 4.5 0 1 1 12 7.5a4.5 4.5 0 0 1 0 9zm0-7a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z"/></svg>';
  const EYE_OFF = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="currentColor" d="M2.3 3.7 3.7 2.3l18 18-1.4 1.4-3.3-3.3A11.7 11.7 0 0 1 12 19c-5 0-9.3-3.1-11-7a12.4 12.4 0 0 1 4.1-5L2.3 3.7zM7.2 8.6A10 10 0 0 0 3.2 12 9.9 9.9 0 0 0 12 17c1.2 0 2.4-.2 3.4-.6l-1.7-1.7A4.5 4.5 0 0 1 9.3 10.3L7.2 8.6zM12 5c5 0 9.3 3.1 11 7a12.3 12.3 0 0 1-3.2 4.3l-1.4-1.4A10 10 0 0 0 20.8 12 9.9 9.9 0 0 0 12 7c-.8 0-1.6.1-2.4.3L8 5.7C9.3 5.2 10.6 5 12 5zm0 2.5a4.5 4.5 0 0 1 4.5 4.5c0 .5-.1 1-.2 1.4L10.6 7.7c.4-.1.9-.2 1.4-.2z"/></svg>';

  const st = document.createElement("style");
  st.textContent = `
    .pwt { position: relative; display: block; min-width: 0; }
    .pwt:has(> input[hidden]) { display: none; }
    .pwt > input { width: 100%; box-sizing: border-box; padding-right: 46px !important; }
    .pwt > button.pwt-eye { position: absolute; right: 6px; top: 50%; transform: translateY(-50%); width: 36px; height: 36px; min-width: 0;
      display: grid; place-items: center; padding: 0; margin: 0; border: 0; border-radius: 10px; background: transparent; color: #9aa1aa; cursor: pointer; box-shadow: none; }
    .pwt > button.pwt-eye:hover { color: #4a5565; background: rgba(0, 0, 0, .04); }
    .pwt > button.pwt-eye[aria-pressed="true"] { color: #1e4d76; }
    .pwt > input::-ms-reveal { display: none; }`;
  document.head.appendChild(st);

  function enhance(input) {
    if (input.dataset.pwt || (input.parentElement && input.parentElement.classList.contains("pwt"))) return;
    input.dataset.pwt = "1";
    const wrap = document.createElement("span");
    wrap.className = "pwt";
    input.parentNode.insertBefore(wrap, input);
    wrap.appendChild(input);
    const b = document.createElement("button");
    b.type = "button"; b.className = "pwt-eye"; b.tabIndex = -1;
    b.setAttribute("aria-label", "비밀번호 보기"); b.setAttribute("aria-pressed", "false");
    b.innerHTML = EYE;
    // 누르는 동안 입력 칸의 커서가 사라지지 않게
    b.addEventListener("mousedown", (e) => e.preventDefault());
    b.addEventListener("click", (e) => {
      e.preventDefault(); e.stopPropagation();
      const show = input.type === "password";
      input.type = show ? "text" : "password";
      b.innerHTML = show ? EYE_OFF : EYE;
      b.setAttribute("aria-pressed", String(show));
      b.setAttribute("aria-label", show ? "비밀번호 숨기기" : "비밀번호 보기");
    });
    wrap.appendChild(b);
    // 보이게 해 둔 채 창을 닫거나 다시 열어도, 다음엔 가려진 상태로 시작해요
    const form = input.form;
    if (form && !form.dataset.pwtReset) {
      form.dataset.pwtReset = "1";
      form.addEventListener("submit", () => hideAll(form), true);
    }
  }
  function hideAll(root) {
    for (const b of root.querySelectorAll(".pwt-eye[aria-pressed='true']")) b.click();
  }
  function scan(root) {
    if (!root || !root.querySelectorAll) return;
    if (root.matches && root.matches('input[type="password"]')) enhance(root);
    for (const el of root.querySelectorAll('input[type="password"]')) enhance(el);
  }

  scan(document.body);
  new MutationObserver((list) => {
    for (const m of list) for (const n of m.addedNodes) if (n.nodeType === 1) scan(n);
  }).observe(document.body, { childList: true, subtree: true });
  // 대화 상자(dialog)를 닫으면 다시 가려요
  document.addEventListener("close", (e) => { if (e.target && e.target.querySelectorAll) hideAll(e.target); }, true);
})();
