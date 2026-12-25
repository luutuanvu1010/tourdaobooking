// ADR-0246 Đ2 (chủ duyệt 8/12/2026): luật thuần «ai làm thay bên đặt» (`lamThayBenDat`) — một hàm cho máy chủ và giao diện. Không I/O.
import { test } from "node:test";
import assert from "node:assert/strict";
import { NUT_GHI_THAY, dongKhachDaTraDoiTac, lamThayBenDat, soCanChuyen, dongDaThu } from "./cong-no-dai-ly.ts";
import { QUYEN_DUOC_GIAO_BAN_HANG, duocGiaoTheoO } from "./ban-hang-phu-trach.ts";
import type { PermissionCode } from "./permissions.ts";

const nv = (...permissions: PermissionCode[]) => ({ id: "nv", permissions });
const goc = { nguoiLapId: "nv", duocGiao: false, doiTacTuGhi: false };

test("lamThayBenDat: Bán hàng lập đơn ⇒ được; Bán hàng khác không lập, không được giao ⇒ không; đang là người phụ trách ⇒ được", () => {
  assert.equal(lamThayBenDat({ ...goc, nguoi: nv("SALES") }), true);
  assert.equal(lamThayBenDat({ ...goc, nguoi: nv("SALES"), nguoiLapId: "khac" }), false);
  assert.equal(lamThayBenDat({ ...goc, nguoi: nv("SALES"), nguoiLapId: "khac", duocGiao: true }), true);
  assert.equal(lamThayBenDat({ ...goc, nguoi: nv("SALES", "SALES_MANAGER"), nguoiLapId: "khac", duocGiao: true }), true, "Bán hàng kèm Quản lý bán hàng");
});

test("lamThayBenDat: Kế toán và Quản trị hệ thống mọi đơn; Quản trị, Hướng dẫn viên, Thực tập, Nhân sự, Quản lý bán hàng (riêng cột), Quyền xoá không", () => {
  for (const q of ["ACCOUNTING", "SUPER_ADMIN"] as const) assert.equal(lamThayBenDat({ ...goc, nguoi: nv(q), nguoiLapId: "khac" }), true, q);
  for (const q of ["ADMIN", "FIELD", "INTERN", "HR", "SALES_MANAGER", "DATA_TRASH", "DRIVER"] as const) assert.equal(lamThayBenDat({ ...goc, nguoi: nv(q), duocGiao: true }), false, q);
});

test("lamThayBenDat: đơn do chính tài khoản Đối tác là bên đặt lập ⇒ không ai làm thay (ADR-0246 Đ1)", () => {
  for (const q of ["SALES", "ACCOUNTING", "SUPER_ADMIN"] as const) assert.equal(lamThayBenDat({ ...goc, nguoi: nv(q), doiTacTuGhi: true }), false, q);
});

test("lamThayBenDat: giữ quyền Đối tác, kể cả tài khoản lai ⇒ không", () => {
  assert.equal(lamThayBenDat({ ...goc, nguoi: nv("SALES", "PARTNER") }), false);
  assert.equal(lamThayBenDat({ ...goc, nguoi: nv("ACCOUNTING", "PARTNER"), nguoiLapId: "khac" }), false);
  assert.equal(lamThayBenDat({ ...goc, nguoi: nv("PARTNER") }), false);
  assert.equal(lamThayBenDat({ ...goc, nguoi: nv("DRIVER_PARTNER") }), false);
});

test("Bán hàng phụ trách KHÔNG được cộng ô ghi thay (ADR-0142 QĐ1, ADR-0246 Đ2)", () => {
  assert.equal((QUYEN_DUOC_GIAO_BAN_HANG as readonly string[]).includes("dai-ly.nop.ghi-thay"), false);
  assert.equal(duocGiaoTheoO("dai-ly.nop.ghi-thay", { laNguoiPhuTrach: false, laBanHangPhuTrach: true }), false);
});

test("Chữ trên màn (ADR-0246 «Chữ trên màn»): nút và dòng «Khách đã trả đối tác»", () => {
  assert.equal(NUT_GHI_THAY, "Ghi đối tác đã chuyển tiền");
  assert.equal(dongKhachDaTraDoiTac("1.000.000 ₫"), "Khách đã trả đối tác 1.000.000 ₫");
});

test("phiếu có tiền mặt nhân viên chờ Kế toán: số cần chuyển là trần nộp (= số trên QR), không phải Công nợ còn lại; không có khoản chờ đó thì phiếu như trước", () => {
  assert.deepEqual(soCanChuyen({ tran: 447_500, nhanVienCho: 550_000 }), { so: 447_500 });
  assert.deepEqual(soCanChuyen({ tran: 0, nhanVienCho: 997_500 }), { so: 0 });
  for (const n of [{ tran: 997_500 }, { tran: 997_500, nhanVienCho: 0 }, null, undefined]) assert.equal(soCanChuyen(n), null);
});

test("Phiếu: «Đã thu» âm thì tách dòng Tour Đảo hoàn cho khách nhiều hơn đã thu; tổng vẫn cộng khớp", () => {
  assert.deepEqual(dongDaThu(0), [{ nhan: "Đã thu", so: 0, khoa: "da-thu" }]);
  const [thu, hoan] = dongDaThu(-200_000);
  assert.deepEqual([thu!.so, hoan!.so, hoan!.nhan], [0, 200_000, "Tour Đảo hoàn cho khách nhiều hơn đã thu"]);
  assert.equal(997_500 - thu!.so + hoan!.so, 997_500 + 200_000);
});
