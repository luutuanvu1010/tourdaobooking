import { test } from "node:test";
import assert from "node:assert/strict";
import { CANH_BAO_VUONG_XOA, DICH_VUONG_XOA, chiDanTuVuong, dongChiDan, laMaCoChiDan, tenManCua } from "./chi-dan-vuong-xoa.ts";
import { DAU_VUONG_XOA, CAU_VUONG_XOA, type MaVuongXoa } from "./thung-rac-ho-so.ts";
import { TRANG } from "./muc-giao-dien.ts";
import type { PermissionCode } from "./permissions.ts";

const nguoi = (...permissions: PermissionCode[]) => ({ id: "u1", permissions });
const QUAN_TRI = nguoi("ADMIN", "DATA_TRASH");
const KE_TOAN = nguoi("ACCOUNTING", "DATA_TRASH");

test("mọi mã vướng của máy chủ có đúng một dòng chỉ dẫn (thêm mã mới mà quên khai là đỏ)", () => {
  const maMayChu = Object.keys(DAU_VUONG_XOA).sort();
  const maBang = Object.keys(DICH_VUONG_XOA).filter((m) => !["don_con_khach_tren_chuyen", "don_con_ve_mo", "don_co_tien", "bo_qua_don_co_tien"].includes(m)).sort();
  assert.deepEqual(maBang, maMayChu);
});

test("mọi đích là một trang có thật, và có tên màn trên menu", () => {
  for (const [ma, dich] of Object.entries(DICH_VUONG_XOA)) {
    if (dich.trang === null) continue;
    assert.ok(dich.trang in TRANG, ma);
    assert.notEqual(tenManCua(dich.trang), dich.trang, `${ma}: ${dich.trang} chưa có tên màn trên menu`);
  }
});

test("nút «Mở <tên màn>» chỉ hiện cho người mở được màn đó", () => {
  const cau = CAU_VUONG_XOA.so_du(1);
  // Sổ công nợ: ô ledger.view — Kế toán có, Quản trị không.
  assert.deepEqual(dongChiDan("so_du", cau, KE_TOAN, "/parties").mo, { nhan: "Mở Sổ công nợ & khoá sổ", href: "/so-cong-no" });
  assert.equal(dongChiDan("so_du", cau, QUAN_TRI, "/parties").mo, null);
  // Cảnh báo tiền vẫn hiện dù không có nút.
  assert.equal(dongChiDan("so_du", cau, QUAN_TRI, "/parties").canhBao, CANH_BAO_VUONG_XOA.tien);
});

test("đang đứng ở chính màn đích thì không có nút (câu đã nói mục nào)", () => {
  assert.equal(dongChiDan("dv_gia_mua_vu", CAU_VUONG_XOA.dv_gia_mua_vu(1), QUAN_TRI, "/catalog").mo, null);
  assert.ok(dongChiDan("dv_luat_ban", CAU_VUONG_XOA.dv_luat_ban(1), nguoi("SUPER_ADMIN"), "/catalog").mo);
});

test("lý do không tự gỡ được: không nút; tham số đường dẫn chỉ nối khi có", () => {
  assert.equal(dongChiDan("toan_quyen_cuoi", "x", nguoi("SUPER_ADMIN"), "/staff").mo, null);
  assert.equal(dongChiDan("don_co_tien", "x", QUAN_TRI, "/order").mo, null);
  assert.equal(dongChiDan("don_con_khach_tren_chuyen", "x", QUAN_TRI, "/order", "?ngay=2026-12-09").mo?.href, "/dieu-phoi?ngay=2026-12-09");
  assert.equal(dongChiDan("don_con_khach_tren_chuyen", "x", QUAN_TRI, "/order").canhBao, CANH_BAO_VUONG_XOA.chuyen);
});

test("chiDanTuVuong giữ thứ tự và câu của máy chủ; mã lạ thì nhận ra", () => {
  const vuong = (["don_chua_xoa", "muc_hoa_hong_rieng"] as MaVuongXoa[]).map((ma) => ({ ma, cau: CAU_VUONG_XOA[ma](2) }));
  assert.deepEqual(chiDanTuVuong(vuong, QUAN_TRI, "/parties").map((d) => [d.cau, d.mo?.href]), [[vuong[0]!.cau, "/orders"], [vuong[1]!.cau, "/hoa-hong"]]);
  assert.equal(laMaCoChiDan("ma_moi_cua_may_chu"), false);
  assert.equal(laMaCoChiDan("so_du"), true);
});
