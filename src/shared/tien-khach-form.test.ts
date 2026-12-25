// Form «Sửa tiền khách đã trả» (ADR-0284 Đ4): câu từ chối của máy chủ đứng dưới đúng ô sai. Mã lấy từ hàm thuần `xetSuaTienKhach` để bài không quên mã nào.
import { test } from "node:test";
import assert from "node:assert/strict";
import { oSaiTienKhach, xetSuaTienKhach } from "./tien-khach.ts";

test("mỗi lỗi nhập trỏ về đúng ô; lỗi khác (đơn vừa đổi, hết quyền) không trỏ ô nào", () => {
  const goc = { cu: { k: 0, x: 0 }, phaiThu: 100, daThu: 0, phanTourDao: 100, checkin: true, kenhTat: false };
  const ma = (i: object) => { const r = xetSuaTienKhach({ ...goc, ...i } as never); return r.ok ? "được" : oSaiTienKhach(r.ma); };
  assert.deepEqual([
    ma({ moi: { k: 101, x: 0 } }), ma({ moi: { k: 0, x: 101 } }), ma({ moi: { k: 0, x: 1 }, checkin: false }), ma({ moi: { k: 0, x: 1 }, kenhTat: true }), ma({ moi: { k: 1, x: 1 } }),
  ], ["k", "x", "x", "x", "được"]);
  assert.equal(oSaiTienKhach("o_dat_coc_dang_tat"), "k");
  for (const m of ["stale", "forbidden", "order_completed", ""]) assert.equal(oSaiTienKhach(m), null, m);
});
