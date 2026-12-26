// ADR-0295 Đ-D1, sửa theo người chấm giao diện 27/12/2026 (G4): tên nút mở phiếu chọn theo việc phiếu CÓ mã QR hay không, không chỉ theo số nợ. Máy chủ nói (`noDoiTac.coQr` của
// `GET /api/orders/:id/payments`), cùng con số «trần nộp» mà route phiếu dùng để dựng mã. Tên, số là GIẢ.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { DT, KT, SALES, datMocSo, donB, dung, ghiNop, phieuDu, xacNhanNop } from "../tests/audit/cua-ve-han-muc-khung.mjs";

type W = Awaited<ReturnType<typeof dung>>;
const no = async (w: W, id: string, as: string) => (await w.call("GET", `/api/orders/${id}/payments`, { as })).json.noDoiTac;
const coMa = async (w: W, id: string, as: string) => (await phieuDu(w, id, as)).qr !== null;

for (const luat of ["cũ", "mới"] as const) {
  test(`đơn cách ghi sổ ${luat}: cờ coQr của trang đơn khớp việc phiếu có mã QR ở ba lúc — còn nợ, khoản nộp đủ đang chờ Kế toán, Kế toán đã xác nhận`, async () => {
    const w = await dung();
    if (luat === "mới") await datMocSo(w);
    const id = await donB(w);
    for (const as of [DT, SALES, KT]) assert.deepEqual([(await no(w, id, as)).coQr, await coMa(w, id, as)], [true, true], `còn nợ, ${as}`);
    assert.equal((await ghiNop(w, id, 997_500)).status, 201);
    for (const as of [DT, SALES, KT]) {
      const n = await no(w, id, as);
      assert.ok(n.no > 0, "khoản chờ chưa làm giảm số nợ");
      assert.deepEqual([n.coQr, await coMa(w, id, as)], [false, false], `khoản nộp đủ đang chờ: còn nợ nhưng phiếu không có mã, ${as}`);
    }
    assert.equal((await xacNhanNop(w, id)).status, 200);
    for (const as of [DT, SALES, KT]) assert.deepEqual([(await no(w, id, as)).coQr, await coMa(w, id, as)], [false, false], `hết nợ, ${as}`);
  });
}

test("trang đơn chọn tên nút theo cờ của máy chủ, không tự suy từ số nợ", () => {
  const don = readFileSync(new URL("../web/order.ts", import.meta.url), "utf8");
  assert.match(don, /const cn = nutCongNo\(order, noDoiTac != null && !noDoiTac\.coQr\);/);
  assert.doesNotMatch(don, /nutCongNo\(order, noDoiTac != null && noDoiTac\.no <= 0\)/);
});
