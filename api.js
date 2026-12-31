// 구글 Apps Script(구글 시트)와 통신 — 발주 저장 · 내 발주 조회 · 관리자 기능
// 거래처 요청에는 로그인 토큰(window.Session)을, 관리자 요청에는 관리자 키를 붙여 보냅니다.
(function () {
  "use strict";

  const ENDPOINT = String((window.ORDER_CONFIG || {}).appsScriptUrl || "").trim();

  async function call(action, payload) {
    if (!ENDPOINT) throw new Error("구글 시트에 연결되지 않았어요 (config.js 의 appsScriptUrl)");
    let res;
    try {
      // text/plain 으로 보내야 Apps Script가 추가 확인(preflight) 없이 받습니다.
      res = await fetch(ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({ action, ...payload }),
      });
    } catch {
      throw new Error("서버에 연결하지 못했어요. 인터넷 연결을 확인해 주세요");
    }
    if (!res.ok) throw new Error(`서버 응답 오류 (${res.status})`);
    let data;
    try { data = await res.json(); } catch { throw new Error("서버 응답을 읽지 못했어요"); }
    if (!data.ok) throw new Error(data.error || "요청을 처리하지 못했어요");
    return data;
  }

  // 거래처 요청: 로그인이 풀렸으면 로그인 화면으로
  async function partner(action, payload) {
    try {
      return await call(action, { token: window.Session ? window.Session.token : "", ...payload });
    } catch (err) {
      if (/로그인이 필요/.test(err.message) && window.Session) { window.Session.clear(); location.reload(); }
      throw err;
    }
  }

  window.OrderAPI = {
    remote: !!ENDPOINT,

    // ---- 거래처 ----
    /** 발주 접수 → 발주번호가 붙은 주문 */
    async submitOrder(order) { return (await partner("order", { order })).order; },
    /** 내 발주만 */
    async myOrders() { return (await partner("myOrders", {})).orders; },
    /** 발주 고치기 → { mode: "edited"(바로 수정) | "requested"(수정 요청), order } */
    async editOrder(id, order) { const r = await partner("editOrder", { id, order }); return { mode: r.mode, order: r.order }; },
    /** 고르던 상품 임시 저장 → 저장 시각 */
    async saveDraft(draft) { return (await partner("saveDraft", { draft })).savedAt; },
    /** 임시 저장한 내용 (없으면 null) */
    async getDraft() { return (await partner("getDraft", {})).draft; },

    // ---- 모든 한국 제품 보기 · 채팅 문의 ----
    /** 한국에서 파는 모든 상품 (가격 없음). 관리자 미리보기에서는 고른 나라 기준 */
    async koreaList(country) {
      const pre = window.Session && window.Session.preview;
      return (pre ? await call("koreaList", { key: sessionStorage.getItem("samyo-admin-key") || "", country }) : await partner("koreaList", {})).korea;
    },
    /** 내 채팅방 → { v, msgs, mine, other } 또는 바뀐 게 없으면 { same: true }. read = 여기까지 읽었어요 */
    async chat(v, read) { return partner("chat", { v, read }); },
    async chatSend({ text, img }) { return partner("chatSend", { text, img }); },
    async chatImage(id) { return (await partner("chatImage", { id })).data; },
    async chatRooms(v, key) { return call("chatRooms", { v, key }); },
    async chatOpen(id, v, read, key) { return call("chatOpen", { id, v, read, key }); },
    async chatReply(id, { text, img }, key) { return call("chatReply", { id, text, img, key }); },
    async chatPhoto(id, key) { return (await call("chatPhoto", { id, key })).data; },

    // ---- 관리자 ----
    /** 상품 사진(드라이브 파일 ID) 목록 { SKU: id } */
    async catalogImages(key) { const r = await call("adminData", { key }); return (r.catalog && r.catalog.images) || {}; },
    async verifyKey(key) { return await call("auth", { key }); },
    // ---- 직원 계정 (발주 처리만) ----
    /** 직원 로그인 → { key: "staff:토큰", staff } */
    async staffLogin(loginId, password) { const r = await call("staffLogin", { loginId, password }); return { key: r.key, staff: r.staff }; },
    async staffLogout(key) { try { await call("staffLogout", { key }); } catch {} },
    async staffPassword(current, password, key) { return (await call("staffPassword", { current, password, key })).staff; },
    async staffList(key) { return (await call("staffList", { key })).staff; },
    /** → { staff(목록), password(임시) } */
    async staffAdd(id, name, key) { const r = await call("staffAdd", { id, name, key }); return { staff: r.staff, password: r.password }; },
    async staffReset(id, key) { return (await call("staffReset", { id, key })).password; },
    /** 직원에게 허용할 일 켜기 · 끄기 (perm = "best" | "moq") → 직원 목록 */
    async staffPerm(id, perm, on, key) { return (await call("staffPerm", { id, perm, on: !!on, key })).staff; },
    async staffRemove(id, key) { return (await call("staffRemove", { id, key })).staff; },
    async adminOrders(key) { return (await call("adminOrders", { key })).orders; },
    /** status = "new" | "confirmed" | "shipped" */
    async setStatus(id, status, key, close) { return (await call("status", { id, status, key, close: !!close })).order; },
    /** 나눠서 출고 등록 · 수정 { id, n(차수), isNew, rev, at, tracks[], lines{SKU: 수량} } → 바뀐 발주 */
    async saveShip(ship, key) { return (await call("saveShip", { ...ship, key })).order; },
    async removeShip(id, n, rev, key) { return (await call("removeShip", { id, n, rev, key })).order; },
    /** 수정 요청 반영(accept=true) / 거절 */
    async resolveRequest(id, accept, key) { return (await call("resolveRequest", { id, accept, key })).order; },
    /** 발주 삭제 (구글 시트의 숨긴 '삭제된 발주' 시트로 옮겨져요) */
    async deleteOrder(id, key) { await call("deleteOrder", { id, key }); return true; },
    /** 등급별 제품 사입가 비율 (rate = 소비자가 대비 0.01~1, "" 이면 등급 비율로) → 그 등급의 바뀐 전체 비율 */
    async setRate(sku, rate, key, grade) { return (await call("setRate", { sku, rate, key, grade })).rates; },
    /** BEST 표시 켜기 · 끄기 → BEST SKU 목록 */
    async setBest(sku, on, key) { return (await call("setBest", { sku, on: !!on, key })).best; },
    /** 최소 주문 수량 (여러 상품 한 번에, moq = "" 이면 정하지 않음) → { SKU: 최소 수량 } */
    async setMoq(skus, moq, key) { return (await call("setMoq", { skus, moq, key })).moq; },
    async setLink(sku, url, name, key) { return (await call("setLink", { sku, url: url || "", name: name || "", key })).links; },
    /** { accounts, grades } */
    /** 거래명세서 메일 보내기 → { sentAt, to } */
    async setIssued(id, kind, on, key) { return (await call("setIssued", { id, kind, on: !!on, key })).issued; },
    async sendStatement(mail, key) { return call("sendStatement", { mail, key }); },
    /** 해외 인보이스: { info(우리 주소 · 계좌 · 서명), used(보낸 번호) } */
    async invoiceInfo(key) { return call("invoiceInfo", { key }); },
    async saveInvoiceInfo(info, key) { return (await call("saveInvoiceInfo", { info, key })).info; },
    async sendInvoice(mail, key) { return call("sendInvoice", { mail, key }); },
    async accounts(key) { const r = await call("accounts", { key }); return { accounts: r.accounts, grades: r.grades || [] }; },
    /** 거래처 등급 바꾸기 → 바뀐 거래처 */
    /** 거래처 미리 등록 → { account, password(임시) } */
    async createAccount(profile, grade, cert, key, password) { const r = await call("createAccount", { profile, grade, cert, key, password: password || "" }); return { account: r.account, password: r.password }; },
    /** 거래처 정보 고치기 → 바뀐 거래처 */
    async updateAccount(id, profile, cert, key) { return (await call("updateAccount", { id, profile, cert, key })).account; },
    async setGrade(id, grade, key) { return (await call("setGrade", { id, grade, key })).account; },
    /** 거래처 화면에서 사입가 · 비율 숨기기 (사장님만) */
    async setHidePrice(id, on, key) { return (await call("setHidePrice", { id, on, key })).account; },
    /** 등급 목록 저장 [{ name, rate, isDefault, from }] → 저장된 등급 목록 */
    async saveGrades(grades, key) { return (await call("saveGrades", { grades, key })).grades; },
    /** status = "pending" | "approved" | "stopped" */
    async setAccount(id, status, key) { return (await call("setAccount", { id, status, key })).account; },
    /** 임시 비밀번호를 만들어 돌려줘요 */
    async resetPassword(id, key) { return (await call("resetPassword", { id, key })).password; },
  };
})();
