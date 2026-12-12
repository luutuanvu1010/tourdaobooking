// ADR-0238 Đ3, Đ4 (kế hoạch 2026-12-01 Task 3): quyền xoá đơn là MỘT hàm thuần hỏi bảng quyền hai lần (ô `data.trash`, rồi ô `order.modify` đúng phạm vi), rồi luật «đơn đã có tiền
// chỉ Toàn quyền» (ô `data.restore` — không viết cứng mã quyền). Thứ tự xét cố định: khong_co_quyen_xoa → ngoai_pham_vi → don_co_tien.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  CAU_NGOAI_PHAM_VI_THEO_LOAI, CAU_TU_CHOI_XOA, cauTuChoiXoa, quyenXoaCauHinhHoaHong, quyenXoaDiaDiem, quyenXoaDichVu, quyenXoaDon, quyenXoaGiayToNguoi, quyenXoaGiayToToChuc, quyenXoaGiayToXe,
  quyenXoaHoSo, quyenXoaTaiKhoan, quyenXoaXe, type MaTuChoiXoa,
} from "./quyen-xoa.ts";
import { PERMISSION_CODES, can } from "./permissions.ts";
import { TIEN_CHI_TOAN_QUYEN_MESSAGE } from "./roles.ts";
import type { PermissionCode } from "./permissions.ts";

const ai = (id: string, ...permissions: PermissionCode[]) => ({ id, permissions });
const don = (ownerId: string, v: { assigned?: boolean; coTien?: boolean } = {}) => ({ ownerId, assigned: v.assigned ?? false, coTien: v.coTien ?? false });

test("Quản trị có «Quyền xoá» + đơn chưa có tiền (của người khác) → được", () => {
  assert.deepEqual(quyenXoaDon(ai("qt", "ADMIN", "DATA_TRASH"), don("khac")), { duoc: true });
});

test("Quản trị KHÔNG có «Quyền xoá» → khong_co_quyen_xoa (kể cả đơn của mình)", () => {
  assert.deepEqual(quyenXoaDon(ai("qt", "ADMIN"), don("qt")), { duoc: false, ma: "khong_co_quyen_xoa" });
});

test("Kế toán có «Quyền xoá» → ngoai_pham_vi (ô order.modify của Kế toán là none)", () => {
  assert.deepEqual(quyenXoaDon(ai("kt", "ACCOUNTING", "DATA_TRASH"), don("kt")), { duoc: false, ma: "ngoai_pham_vi" });
});

test("Quản lý bán hàng có «Quyền xoá»: đơn người khác không được giao → ngoai_pham_vi; đơn của mình → được; đơn mình đang phụ trách → được", () => {
  const ql = ai("ql", "SALES", "SALES_MANAGER", "DATA_TRASH");
  assert.deepEqual(quyenXoaDon(ql, don("khac")), { duoc: false, ma: "ngoai_pham_vi" });
  assert.deepEqual(quyenXoaDon(ql, don("ql")), { duoc: true });
  assert.deepEqual(quyenXoaDon(ql, don("khac", { assigned: true })), { duoc: true });
});

test("đơn đã có tiền với người có «Quyền xoá» (không phải Toàn quyền) → don_co_tien; Toàn quyền + đơn có tiền → được", () => {
  assert.deepEqual(quyenXoaDon(ai("qt", "ADMIN", "DATA_TRASH"), don("khac", { coTien: true })), { duoc: false, ma: "don_co_tien" });
  assert.deepEqual(quyenXoaDon(ai("ql", "SALES", "SALES_MANAGER", "DATA_TRASH"), don("ql", { coTien: true })), { duoc: false, ma: "don_co_tien" });
  assert.deepEqual(quyenXoaDon(ai("tq", "SUPER_ADMIN"), don("khac", { coTien: true })), { duoc: true });
});

test("thứ tự xét: thiếu mã thắng ngoài phạm vi thắng có tiền", () => {
  assert.deepEqual(quyenXoaDon(ai("kt", "ACCOUNTING"), don("khac", { coTien: true })), { duoc: false, ma: "khong_co_quyen_xoa" });
  assert.deepEqual(quyenXoaDon(ai("kt", "ACCOUNTING", "DATA_TRASH"), don("khac", { coTien: true })), { duoc: false, ma: "ngoai_pham_vi" });
});

test("«Quyền xoá» một mình (dữ liệu sai luật kéo theo) không xoá được gì; mọi vai không mã (Bán hàng, HDV, Đối tác, Nhân sự…) → khong_co_quyen_xoa", () => {
  assert.deepEqual(quyenXoaDon(ai("x", "DATA_TRASH"), don("x")), { duoc: false, ma: "ngoai_pham_vi" });
  for (const p of ["SALES", "FIELD", "PARTNER", "INTERN", "HR", "DRIVER", "DRIVER_PARTNER", "SALES_MANAGER"] as PermissionCode[]) {
    assert.deepEqual(quyenXoaDon(ai("x", p), don("x", { assigned: true })), { duoc: false, ma: "khong_co_quyen_xoa" }, p);
  }
});

test("mỗi mã từ chối có câu tiếng Việt nói rõ lý do (không lộ mã thô)", () => {
  for (const [ma, cau] of Object.entries(CAU_TU_CHOI_XOA)) {
    assert.ok(cau.length >= 20, ma);
    assert.doesNotMatch(cau, /[a-z]+_[a-z]+|DATA_TRASH/, ma);
  }
  assert.match(CAU_TU_CHOI_XOA.khong_co_quyen_xoa, /Quyền xoá/);
  assert.match(CAU_TU_CHOI_XOA.don_co_tien, /Quản trị hệ thống/);
});

// ===== ADR-0238 Phần 2, Task 2 (phần thuần): hồ sơ và tài khoản. Ô ghim theo mã THẬT của permissions.ts/roles.ts hôm nay. Chữ câu từ chối «chờ chủ chọn». =====
const hs = (v: { ganTaiKhoan?: boolean; congTyChu?: boolean; daGop?: boolean } = {}) => ({ ganTaiKhoan: v.ganTaiKhoan ?? false, congTyChu: v.congTyChu ?? false, daGop: v.daGop ?? false });
const tk = (...permissions: PermissionCode[]) => ({ id: "dich", permissions });
const VAI: Record<string, PermissionCode[]> = { "Quản trị": ["ADMIN"], "Kế toán": ["ACCOUNTING"], "Quản lý bán hàng": ["SALES", "SALES_MANAGER"], "Nhân sự": ["HR"], "Toàn quyền": ["SUPER_ADMIN"] };

test("hồ sơ không gắn tài khoản: ghim từng vai × có/không «Quyền xoá» (party.write: Quản trị, Kế toán, Quản lý bán hàng, Toàn quyền có; Nhân sự không)", () => {
  const duoc: Record<string, boolean> = { "Quản trị": true, "Kế toán": true, "Quản lý bán hàng": true, "Nhân sự": false, "Toàn quyền": true };
  for (const [ten, ma] of Object.entries(VAI)) {
    // Toàn quyền có sẵn ô data.trash (chiToanQuyen), không cần mã DATA_TRASH
    assert.deepEqual(quyenXoaHoSo(ai("x", ...ma), hs()), ten === "Toàn quyền" ? { duoc: true } : { duoc: false, ma: "khong_co_quyen_xoa" }, `${ten} không mã`);
    assert.deepEqual(quyenXoaHoSo(ai("x", ...ma, "DATA_TRASH"), hs()), duoc[ten] ? { duoc: true } : { duoc: false, ma: "ngoai_pham_vi" }, `${ten} có mã`);
  }
});

test("hồ sơ: thứ tự xét data.trash → party.write → công ty chủ → gắn tài khoản → đã gộp", () => {
  const qt = ai("x", "ADMIN", "DATA_TRASH");
  const tatCa = hs({ ganTaiKhoan: true, congTyChu: true, daGop: true });
  assert.deepEqual(quyenXoaHoSo(ai("x", "ADMIN"), tatCa), { duoc: false, ma: "khong_co_quyen_xoa" });
  assert.deepEqual(quyenXoaHoSo(ai("x", "HR", "DATA_TRASH"), tatCa), { duoc: false, ma: "ngoai_pham_vi" });
  assert.deepEqual(quyenXoaHoSo(qt, tatCa), { duoc: false, ma: "la_cong_ty_chu" });
  assert.deepEqual(quyenXoaHoSo(qt, hs({ ganTaiKhoan: true, daGop: true })), { duoc: false, ma: "ho_so_gan_tai_khoan" });
  assert.deepEqual(quyenXoaHoSo(qt, hs({ daGop: true })), { duoc: false, ma: "ho_so_da_gop" });
  assert.deepEqual(quyenXoaHoSo(qt, hs()), { duoc: true });
});

test("tài khoản: không có «Quyền xoá» → khong_co_quyen_xoa; vai không có account.edit (Kế toán, Quản lý bán hàng) → ngoai_pham_vi", () => {
  for (const [ten, ma] of Object.entries(VAI)) if (ten !== "Toàn quyền") assert.deepEqual(quyenXoaTaiKhoan(ai("x", ...ma), tk("SALES")), { duoc: false, ma: "khong_co_quyen_xoa" }, ten);
  assert.deepEqual(quyenXoaTaiKhoan(ai("x", "SUPER_ADMIN"), tk("SALES")), { duoc: true }, "Toàn quyền có sẵn ô data.trash");
  for (const ten of ["Kế toán", "Quản lý bán hàng"]) assert.deepEqual(quyenXoaTaiKhoan(ai("x", ...VAI[ten], "DATA_TRASH"), tk("SALES")), { duoc: false, ma: "ngoai_pham_vi" }, ten);
});

test("tài khoản: Quản trị / Nhân sự / Toàn quyền có «Quyền xoá» xoá được tài khoản bán hàng thường; Nhân sự có account.edit nên qua ô (ii) (ADR-0264 Đ3: Nhân sự nay nhận được mã xoá — gốc thứ tư của GOC_CUA_QUYEN_XOA; đảo ADR-0238 Đ3)", () => {
  for (const ten of ["Quản trị", "Toàn quyền"]) assert.deepEqual(quyenXoaTaiKhoan(ai("x", ...VAI[ten], "DATA_TRASH"), tk("SALES")), { duoc: true }, ten);
  const nhanSu = quyenXoaTaiKhoan(ai("x", "HR", "DATA_TRASH"), tk("SALES"));
  assert.deepEqual(nhanSu, { duoc: true });
});

test("tài khoản: xoá chính mình → chinh_minh (thắng cấp bậc và quyền tiền)", () => {
  assert.deepEqual(quyenXoaTaiKhoan(ai("tq", "SUPER_ADMIN", "DATA_TRASH"), { id: "tq", permissions: ["SUPER_ADMIN"] }), { duoc: false, ma: "chinh_minh" });
  assert.deepEqual(quyenXoaTaiKhoan(ai("qt", "ADMIN", "DATA_TRASH"), { id: "qt", permissions: ["ADMIN"] }), { duoc: false, ma: "chinh_minh" });
});

test("tài khoản: cấp trên (Toàn quyền) chỉ Toàn quyền xoá → tai_khoan_cap_tren; Quản trị xoá Kế toán → tai_khoan_giu_tien", () => {
  const qt = ai("qt", "ADMIN", "DATA_TRASH");
  assert.deepEqual(quyenXoaTaiKhoan(qt, tk("SUPER_ADMIN")), { duoc: false, ma: "tai_khoan_cap_tren" });
  assert.deepEqual(quyenXoaTaiKhoan(ai("nv", "HR", "DATA_TRASH"), tk("SUPER_ADMIN")), { duoc: false, ma: "tai_khoan_cap_tren" });
  assert.deepEqual(quyenXoaTaiKhoan(qt, tk("ACCOUNTING")), { duoc: false, ma: "tai_khoan_giu_tien" });
  assert.deepEqual(quyenXoaTaiKhoan(ai("tq", "SUPER_ADMIN"), tk("ACCOUNTING")), { duoc: true });
});

test("tài khoản lai có Đối tác: theo đúng can() của từng ô — Quản trị xoá được tài khoản Đối tác + Bán hàng; Kế toán + Đối tác (lai) vẫn là tài khoản giữ tiền", () => {
  const qt = ai("qt", "ADMIN", "DATA_TRASH");
  assert.deepEqual(quyenXoaTaiKhoan(qt, tk("PARTNER", "SALES")), { duoc: true });
  assert.deepEqual(quyenXoaTaiKhoan(qt, tk("PARTNER", "ACCOUNTING")), { duoc: false, ma: "tai_khoan_giu_tien" });
});

test("mã mới: mỗi mã một câu riêng, giữ nguyên chữ «ngoai_pham_vi» của đơn, tách theo loại; tai_khoan_giu_tien dùng nguyên văn câu ADR-0090", () => {
  assert.equal(CAU_TU_CHOI_XOA.tai_khoan_giu_tien, TIEN_CHI_TOAN_QUYEN_MESSAGE);
  assert.equal(CAU_TU_CHOI_XOA.ngoai_pham_vi, CAU_NGOAI_PHAM_VI_THEO_LOAI.don);
  assert.equal(CAU_NGOAI_PHAM_VI_THEO_LOAI.don, "Đơn này ngoài phạm vi bạn được xoá: bạn chỉ xoá được đơn mình được sửa.");
  assert.match(CAU_NGOAI_PHAM_VI_THEO_LOAI.ho_so, /hồ sơ/);
  assert.match(CAU_NGOAI_PHAM_VI_THEO_LOAI.tai_khoan, /tài khoản/);
  const cac = Object.values(CAU_TU_CHOI_XOA);
  assert.equal(new Set(cac).size, cac.length, "mỗi mã một câu khác nhau");
  for (const ma of ["la_cong_ty_chu", "ho_so_gan_tai_khoan", "ho_so_da_gop", "chinh_minh", "tai_khoan_cap_tren", "tai_khoan_giu_tien"] as const) assert.ok(CAU_TU_CHOI_XOA[ma], ma);
});

// Việc hoãn của soát Task 2 (nhỏ 1; ADR-0238 Phần 2 Task 3): route Xoá hồ sơ / tài khoản lấy câu từ chối qua `cauTuChoiXoa(ma, loai)` — chỉ «ngoai_pham_vi» đổi theo loại bản ghi.
test("cauTuChoiXoa: «ngoai_pham_vi» lấy câu ĐÚNG loại (đơn / hồ sơ / tài khoản); mọi mã khác trả đúng CAU_TU_CHOI_XOA, không phụ thuộc loại", () => {
  for (const loai of ["don", "ho_so", "tai_khoan"] as const) assert.equal(cauTuChoiXoa("ngoai_pham_vi", loai), CAU_NGOAI_PHAM_VI_THEO_LOAI[loai], loai);
  assert.notEqual(cauTuChoiXoa("ngoai_pham_vi", "ho_so"), CAU_TU_CHOI_XOA.ngoai_pham_vi, "câu của hồ sơ không phải câu của đơn");
  assert.notEqual(cauTuChoiXoa("ngoai_pham_vi", "tai_khoan"), CAU_TU_CHOI_XOA.ngoai_pham_vi, "câu của tài khoản không phải câu của đơn");
  for (const ma of Object.keys(CAU_TU_CHOI_XOA) as MaTuChoiXoa[]) {
    if (ma === "ngoai_pham_vi") continue;
    for (const loai of ["don", "ho_so", "tai_khoan"] as const) assert.equal(cauTuChoiXoa(ma, loai), CAU_TU_CHOI_XOA[ma], `${ma} / ${loai}`);
  }
});

// ADR-0238 Phần 3, Task 2 — dịch vụ: ô (ii) là ô của nút «Ngừng bán» (`catalog.hidden.write`: Quản lý bán hàng, Quản trị, Toàn quyền — Đ3 bảng); tài khoản giữ quyền Đối tác (kể cả lai)
// bị từ chối như mọi route cấu hình hôm nay (`holdsPartner` — kiểm kê mục 4). Thứ tự cố định: data.trash → catalog.hidden.write → Đối tác.
test("dịch vụ: ghim từng vai × có/không «Quyền xoá» — Quản trị, Quản lý bán hàng, Toàn quyền xoá được; Kế toán ngoài phạm vi (không ngừng bán được); thiếu mã ⇒ khong_co_quyen_xoa", () => {
  assert.deepEqual(quyenXoaDichVu(ai("qt", "ADMIN", "DATA_TRASH")), { duoc: true });
  assert.deepEqual(quyenXoaDichVu(ai("ql", "SALES", "SALES_MANAGER", "DATA_TRASH")), { duoc: true });
  assert.deepEqual(quyenXoaDichVu(ai("tq", "SUPER_ADMIN")), { duoc: true });
  assert.deepEqual(quyenXoaDichVu(ai("kt", "ACCOUNTING", "DATA_TRASH")), { duoc: false, ma: "ngoai_pham_vi" });
  for (const v of [["ADMIN"], ["SALES", "SALES_MANAGER"], ["ACCOUNTING"], ["SALES"], ["PARTNER"], ["HR"]] as PermissionCode[][]) {
    assert.deepEqual(quyenXoaDichVu(ai("x", ...v)), { duoc: false, ma: "khong_co_quyen_xoa" }, v.join("+"));
  }
});

test("dịch vụ: tài khoản lai giữ quyền Đối tác bị từ chối dù có «Quyền xoá» và ô ngừng bán (holdsPartner); thứ tự xét thiếu mã thắng Đối tác", () => {
  assert.deepEqual(quyenXoaDichVu(ai("lai", "SALES", "SALES_MANAGER", "PARTNER", "DATA_TRASH")), { duoc: false, ma: "ngoai_pham_vi" });
  assert.deepEqual(quyenXoaDichVu(ai("lai", "ADMIN", "PARTNER", "DATA_TRASH")), { duoc: false, ma: "ngoai_pham_vi" });
  assert.deepEqual(quyenXoaDichVu(ai("lai", "ADMIN", "PARTNER")), { duoc: false, ma: "khong_co_quyen_xoa" });
  assert.match(CAU_NGOAI_PHAM_VI_THEO_LOAI.dich_vu, /dịch vụ/);
  assert.equal(cauTuChoiXoa("ngoai_pham_vi", "dich_vu"), CAU_NGOAI_PHAM_VI_THEO_LOAI.dich_vu);
  assert.notEqual(CAU_NGOAI_PHAM_VI_THEO_LOAI.dich_vu, CAU_TU_CHOI_XOA.ngoai_pham_vi, "câu của dịch vụ không phải câu của đơn");
});

test("vai trò / cấp độ đại lý / mức hoa hồng (ADR-0238 Phần 3, Task 3): «Quyền xoá» + ô sửa bảng hoa hồng (partner.commission.write — Kế toán, Quản trị, Toàn quyền) → được; Quản lý bán hàng có «Quyền xoá» → ngoai_pham_vi; thiếu mã → khong_co_quyen_xoa", () => {
  assert.deepEqual(quyenXoaCauHinhHoaHong(ai("kt", "ACCOUNTING", "DATA_TRASH")), { duoc: true });
  assert.deepEqual(quyenXoaCauHinhHoaHong(ai("qt", "ADMIN", "DATA_TRASH")), { duoc: true });
  assert.deepEqual(quyenXoaCauHinhHoaHong(ai("tq", "SUPER_ADMIN")), { duoc: true });
  assert.deepEqual(quyenXoaCauHinhHoaHong(ai("ql", "SALES", "SALES_MANAGER", "DATA_TRASH")), { duoc: false, ma: "ngoai_pham_vi" });
  assert.deepEqual(quyenXoaCauHinhHoaHong(ai("bh", "SALES", "DATA_TRASH")), { duoc: false, ma: "ngoai_pham_vi" });
  for (const v of [["ADMIN"], ["ACCOUNTING"], ["SALES", "SALES_MANAGER"], ["PARTNER"], ["HR"]] as PermissionCode[][]) {
    assert.deepEqual(quyenXoaCauHinhHoaHong(ai("x", ...v)), { duoc: false, ma: "khong_co_quyen_xoa" }, v.join("+"));
  }
});

test("vai trò / cấp / mức: tài khoản lai giữ quyền Đối tác bị từ chối dù có «Quyền xoá» và ô sửa bảng hoa hồng (holdsPartner); câu «ngoài phạm vi» riêng của bảng hoa hồng", () => {
  assert.deepEqual(quyenXoaCauHinhHoaHong(ai("lai", "ACCOUNTING", "PARTNER", "DATA_TRASH")), { duoc: false, ma: "ngoai_pham_vi" });
  assert.deepEqual(quyenXoaCauHinhHoaHong(ai("lai", "ACCOUNTING", "PARTNER")), { duoc: false, ma: "khong_co_quyen_xoa" });
  assert.match(CAU_NGOAI_PHAM_VI_THEO_LOAI.hoa_hong, /hoa hồng/);
  assert.equal(cauTuChoiXoa("ngoai_pham_vi", "hoa_hong"), CAU_NGOAI_PHAM_VI_THEO_LOAI.hoa_hong);
});

// ---- ADR-0247 Đ2: xe, giấy tờ xe, giấy tờ của hồ sơ (người, tổ chức), địa điểm — «Quyền xoá» + ô sửa của loại đó; không ô quyền mới -----------------------------------------------
const KHONG_TK = { linked: false, manageable: false };
const TAP = (m: number) => ({ id: `tap-${m}`, permissions: PERMISSION_CODES.filter((_, i) => m & (1 << i)) });

test("ADR-0247: xe, giấy tờ xe, giấy tờ của hồ sơ, địa điểm — Quản trị có «Quyền xoá» và Quản trị hệ thống xoá được; Kế toán, Quản lý bán hàng có «Quyền xoá» ⇒ ngoai_pham_vi (tiêu chí 5); thiếu mã ⇒ khong_co_quyen_xoa", () => {
  const nam = [quyenXoaXe, quyenXoaGiayToXe, (w: ReturnType<typeof ai>) => quyenXoaGiayToNguoi(w, KHONG_TK), (w: ReturnType<typeof ai>) => quyenXoaGiayToToChuc(w, KHONG_TK), quyenXoaDiaDiem];
  for (const [i, q] of nam.entries()) {
    assert.deepEqual(q(ai("qt", "ADMIN", "DATA_TRASH")), { duoc: true }, `hàm ${i}: Quản trị có «Quyền xoá»`);
    assert.deepEqual(q(ai("tq", "SUPER_ADMIN")), { duoc: true }, `hàm ${i}: Quản trị hệ thống`);
    assert.deepEqual(q(ai("kt", "ACCOUNTING", "DATA_TRASH")), { duoc: false, ma: "ngoai_pham_vi" }, `hàm ${i}: Kế toán`);
    assert.deepEqual(q(ai("ql", "SALES", "SALES_MANAGER", "DATA_TRASH")), { duoc: false, ma: "ngoai_pham_vi" }, `hàm ${i}: Quản lý bán hàng`);
    assert.deepEqual(q(ai("hr", "HR", "DATA_TRASH")), { duoc: false, ma: "ngoai_pham_vi" }, `hàm ${i}: Nhân sự`);
    for (const v of [["ADMIN"], ["ACCOUNTING"], ["SALES", "SALES_MANAGER"], ["PARTNER"], ["DRIVER"]] as PermissionCode[][]) {
      assert.deepEqual(q(ai("x", ...v)), { duoc: false, ma: "khong_co_quyen_xoa" }, `hàm ${i}: ${v.join("+")} thiếu mã (thắng ngoài phạm vi)`);
    }
  }
});

test("ADR-0247: năm hàm quyền xoá bằng ĐÚNG «data.trash VÀ ô sửa của loại» trên đủ 4096 tập quyền — không điều kiện nào ngoài bản đồ quyền", () => {
  let duoc = 0;
  for (let m = 0; m < 1 << PERMISSION_CODES.length; m++) {
    const w = TAP(m);
    const xoa = can(w, "data.trash");
    assert.equal(quyenXoaXe(w).duoc, xoa && can(w, "vehicle.manage"), w.permissions.join("+"));
    assert.equal(quyenXoaGiayToXe(w).duoc, xoa && can(w, "vehicle.manage"), w.permissions.join("+"));
    assert.equal(quyenXoaGiayToNguoi(w, KHONG_TK).duoc, xoa && can(w, "party.document.write"), w.permissions.join("+"));
    assert.equal(quyenXoaGiayToToChuc(w, KHONG_TK).duoc, xoa && can(w, "party.document.write"), w.permissions.join("+"));
    assert.equal(quyenXoaDiaDiem(w).duoc, xoa && can(w, "admin.manage"), w.permissions.join("+"));
    if (quyenXoaXe(w).duoc) duoc++;
  }
  assert.ok(duoc > 0 && duoc < 1 << PERMISSION_CODES.length, "chống bài rỗng");
});

test("ADR-0247: giấy tờ của hồ sơ gắn tài khoản — luật cấp bậc như cửa sửa giấy tờ hôm nay: tài khoản không quản lý được ⇒ ngoai_pham_vi; quản lý được / không gắn tài khoản ⇒ được; thiếu mã thắng cấp bậc", () => {
  const qt = ai("qt", "ADMIN", "DATA_TRASH");
  for (const q of [quyenXoaGiayToNguoi, quyenXoaGiayToToChuc]) {
    assert.deepEqual(q(qt, { linked: true, manageable: false }), { duoc: false, ma: "ngoai_pham_vi" });
    assert.deepEqual(q(qt, { linked: true, manageable: true }), { duoc: true });
    assert.deepEqual(q(qt, { linked: true }), { duoc: false, ma: "ngoai_pham_vi" }, "gắn tài khoản mà không rõ quản lý được hay không ⇒ từ chối kín");
    assert.deepEqual(q(qt, { linked: false }), { duoc: true }, "nhận thẳng kết quả ctx.partyAccount của hồ sơ không gắn tài khoản");
    assert.deepEqual(q(qt, { linked: false, manageable: false }), { duoc: true });
    assert.deepEqual(q(ai("qt", "ADMIN"), { linked: true, manageable: false }), { duoc: false, ma: "khong_co_quyen_xoa" });
  }
});

test("ADR-0247: câu «ngoài phạm vi» riêng cho xe, giấy tờ của hồ sơ, địa điểm — tiếng Việt có dấu, khác câu của đơn", () => {
  for (const [loai, chu] of [["xe", /xe/], ["giay_to_ho_so", /giấy tờ/], ["dia_diem", /địa điểm/]] as const) {
    assert.match(CAU_NGOAI_PHAM_VI_THEO_LOAI[loai], chu);
    assert.equal(cauTuChoiXoa("ngoai_pham_vi", loai), CAU_NGOAI_PHAM_VI_THEO_LOAI[loai]);
    assert.notEqual(CAU_NGOAI_PHAM_VI_THEO_LOAI[loai], CAU_TU_CHOI_XOA.ngoai_pham_vi);
    assert.equal(cauTuChoiXoa("khong_co_quyen_xoa", loai), CAU_TU_CHOI_XOA.khong_co_quyen_xoa);
  }
});

// ---- ADR-0267 Đ2 (bản một): chuyến xe, điểm đến, khu vực địa điểm, nhóm dịch vụ, đặc điểm dịch vụ. «Đủ cả hai»: ô `data.trash` VÀ ô sửa của CHÍNH loại đó hôm nay. Không ô quyền mới. ----
import { quyenXoaChuyenXe, quyenXoaDacDiem, quyenXoaDiemDen, quyenXoaKhuVuc, quyenXoaNhomDichVu } from "./quyen-xoa.ts";
const NAM_BAN_MOT = { chuyen_xe: quyenXoaChuyenXe, diem_den: quyenXoaDiemDen, khu_vuc: quyenXoaKhuVuc, nhom_dich_vu: quyenXoaNhomDichVu, dac_diem: quyenXoaDacDiem } as const;
const duocGi = (w: ReturnType<typeof ai>) => (Object.keys(NAM_BAN_MOT) as (keyof typeof NAM_BAN_MOT)[]).filter((k) => NAM_BAN_MOT[k](w).duoc);

test("ADR-0267: Quản trị có «Quyền xoá» xoá được chuyến xe, khu vực, nhóm, đặc điểm — KHÔNG xoá được điểm đến (ô sửa điểm đến chỉ Quản trị hệ thống giữ)", () => {
  const qt = ai("qt", "ADMIN", "DATA_TRASH");
  assert.deepEqual(duocGi(qt), ["chuyen_xe", "khu_vuc", "nhom_dich_vu", "dac_diem"]);
  assert.deepEqual(quyenXoaDiemDen(qt), { duoc: false, ma: "ngoai_pham_vi" });
});

test("ADR-0267: Quản trị hệ thống xoá được cả năm; Kế toán có «Quyền xoá» ngoài phạm vi cả năm; Bán hàng có «Quyền xoá» chỉ được chuyến xe", () => {
  assert.equal(duocGi(ai("tq", "SUPER_ADMIN")).length, 5);
  const kt = ai("kt", "ACCOUNTING", "DATA_TRASH");
  assert.deepEqual(duocGi(kt), []);
  for (const f of Object.values(NAM_BAN_MOT)) assert.deepEqual(f(kt), { duoc: false, ma: "ngoai_pham_vi" });
  assert.deepEqual(duocGi(ai("bh", "SALES", "DATA_TRASH")), ["chuyen_xe"]);
});

test("ADR-0267: không có «Quyền xoá» ⇒ khong_co_quyen_xoa cho cả năm, kể cả Quản trị; thứ tự xét cố định (thiếu cả hai ⇒ vẫn khong_co_quyen_xoa)", () => {
  for (const f of Object.values(NAM_BAN_MOT)) {
    assert.deepEqual(f(ai("qt", "ADMIN")), { duoc: false, ma: "khong_co_quyen_xoa" });
    assert.deepEqual(f(ai("kt", "ACCOUNTING")), { duoc: false, ma: "khong_co_quyen_xoa" });
  }
});

test("ADR-0267: năm hàm khớp ĐÚNG ô sửa hôm nay trên MỌI tổ hợp hai mã quyền — trip.dispatch, settings.ops, admin.manage; đặc điểm thêm «không giữ quyền Đối tác»", () => {
  let dem = 0;
  for (const a of PERMISSION_CODES) for (const b of PERMISSION_CODES) {
    const w = ai("w", ...(a === b ? [a] : [a, b]));
    const xoa = can(w, "data.trash");
    assert.equal(quyenXoaChuyenXe(w).duoc, xoa && can(w, "trip.dispatch"), w.permissions.join("+"));
    assert.equal(quyenXoaDiemDen(w).duoc, xoa && can(w, "settings.ops"), w.permissions.join("+"));
    assert.equal(quyenXoaKhuVuc(w).duoc, xoa && can(w, "admin.manage"), w.permissions.join("+"));
    assert.equal(quyenXoaNhomDichVu(w).duoc, xoa && can(w, "admin.manage"), w.permissions.join("+"));
    assert.equal(quyenXoaDacDiem(w).duoc, xoa && can(w, "admin.manage") && !w.permissions.includes("PARTNER"), w.permissions.join("+"));
    dem++;
  }
  assert.ok(dem >= 100, "chống bài rỗng");
});

test("ADR-0267: câu «ngoài phạm vi» riêng cho từng loại của bản một, nêu đúng tên loại", () => {
  for (const [loai, chu] of [["chuyen_xe", /chuyến xe/], ["diem_den", /điểm đến/], ["khu_vuc", /khu vực/], ["nhom_dich_vu", /nhóm dịch vụ/], ["dac_diem", /đặc điểm/]] as const) {
    assert.match(cauTuChoiXoa("ngoai_pham_vi", loai), chu);
    assert.equal(cauTuChoiXoa("khong_co_quyen_xoa", loai), CAU_TU_CHOI_XOA.khong_co_quyen_xoa);
  }
});
