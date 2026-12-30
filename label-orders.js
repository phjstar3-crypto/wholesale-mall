// 바코드 라벨 화면(/samyo-label/)에 보여 줄 주문 목록 만들기 — 관리자 화면과 라벨 화면이 함께 써요
// 담당자 · 연락처 · 주소 · 사입가는 넣지 않아요
(function () {
  "use strict";
  const D = window.OrderDoc;
  const TEXT = { new: "확인 전", confirmed: "확인 완료", shipped: "발송 완료" };
  const CLS = { confirmed: "ok", shipped: "ship" };
  const partial = (o) => window.Ships.partial(o);
  const cls = (o) => (o.request ? "req" : partial(o) ? "part" : CLS[o.status] || "new");
  const text = (o) => (o.request ? "수정 요청" : partial(o) ? "일부 출고" : TEXT[o.status] || TEXT.new);
  function days(orders) {
    const byDay = new Map();
    for (const o of orders.slice().sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))) {
      const k = D.dateKey(o.createdAt);
      if (!byDay.has(k)) byDay.set(k, []);
      byDay.get(k).push(o);
    }
    return [...byDay.values()].map((items) => ({
      label: D.dateLabel(items[0].createdAt),
      sum: `${items.length}건 · ${D.won(items.reduce((a, o) => a + (o.totals.amount || 0), 0))}`,
      orders: items.map((o) => ({
        id: o.id, company: o.customer.company, time: D.timeLabel(o.createdAt), kinds: o.totals.kinds, qty: o.totals.qty,
        total: D.totalText(o), cls: cls(o), text: text(o), abroad: o.fx > 0,
        lines: (o.groups || []).flatMap((g) => (g.lines || []).map((l) => ({ sku: l.sku, name: l.name, qty: l.qty }))),
      })),
    }));
  }
  window.LabelOrders = { days };
})();
