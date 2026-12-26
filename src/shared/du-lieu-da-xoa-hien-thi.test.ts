// ADR-0238 Phần 2 (Task 7 Bước 1; Đ6 «lọc theo loại», còn thiếu từ Phần 1): phần thuần của giao diện «Xoá» hồ sơ / tài khoản và trang «Dữ liệu đã xoá».
import { test } from "node:test";
import assert from "node:assert/strict";
import type { PermissionCode } from "./permissions.ts";
import { CHU_KHONG_NEU_LY_DO } from "./thung-rac.ts";
import {
  CAU_KHOI_PHUC_QUA_TAI_KHOAN, HAU_QUA_KHOI_PHUC_CAP, HAU_QUA_KHOI_PHUC_DIA_DIEM, HAU_QUA_KHOI_PHUC_DICH_VU, HAU_QUA_KHOI_PHUC_GIAY_TO_HO_SO, HAU_QUA_KHOI_PHUC_GIAY_TO_XE, HAU_QUA_KHOI_PHUC_HO_SO,
  HAU_QUA_KHOI_PHUC_LOAI, HAU_QUA_KHOI_PHUC_MUC, HAU_QUA_KHOI_PHUC_XE, LOAI_DA_XOA, NHAN_LOAI_DA_XOA,
  cachKhoiPhucHoSo, cachXoaHoSo, chuLyDoDaXoa, coNutXoaCap, coNutXoaDichVu, coNutXoaLoai, hienKhoiDaXoa, locDaXoaHopLe, nhanKieuHoSo, nutLocDaXoa,
} from "./du-lieu-da-xoa-hien-thi.ts";

const ai = (id: string, ...permissions: PermissionCode[]) => ({ id, permissions });
const hs = (v: { ganTaiKhoan?: boolean; congTyChu?: boolean; daGop?: boolean } = {}) => ({ ganTaiKhoan: v.ganTaiKhoan ?? false, congTyChu: v.congTyChu ?? false, daGop: v.daGop ?? false });

test("mười bảy loại theo thứ tự trang (ADR-0267 bản một thêm năm loại ở cuối: Chuyến xe, Điểm đến, Khu vực, Nhóm dịch vụ, Đặc điểm dịch vụ; ADR-0264 Đ2: Phiếu đăng ký; Đơn hàng, Hồ sơ, Tài khoản; Phần 3: Dịch vụ, Vai người dùng, Cấp độ đại lý, Mức hoa hồng; ADR-0247: Xe, Giấy tờ xe, Giấy tờ của hồ sơ, Địa điểm); nhãn tiếng Việt, không mã thô", () => {
  assert.deepEqual([...LOAI_DA_XOA], ["don", "ho_so", "tai_khoan", "dich_vu", "loai_doi_tac", "cap", "muc", "xe", "giay_to_xe", "giay_to_ho_so", "dia_diem", "phieu_dang_ky", "chuyen_xe", "diem_den", "khu_vuc", "nhom_dich_vu", "dac_diem"]);
  assert.deepEqual(LOAI_DA_XOA.map((l) => NHAN_LOAI_DA_XOA[l]),
    ["Đơn hàng", "Hồ sơ", "Tài khoản", "Dịch vụ", "Vai người dùng", "Cấp độ đại lý", "Mức hoa hồng", "Xe", "Giấy tờ xe", "Giấy tờ của hồ sơ", "Địa điểm", "Phiếu đăng ký", "Chuyến xe", "Điểm đến", "Khu vực", "Nhóm dịch vụ", "Đặc điểm dịch vụ"]);
});

test("nút lọc: «Tất cả» đứng đầu, rồi từng loại; số đếm chỉ hiện khi đã biết (null / thiếu = chưa tải xong)", () => {
  assert.deepEqual(nutLocDaXoa({}), [
    { khoa: "tat-ca", nhan: "Tất cả" },
    { khoa: "don", nhan: "Đơn hàng" },
    { khoa: "ho_so", nhan: "Hồ sơ" },
    { khoa: "tai_khoan", nhan: "Tài khoản" },
    { khoa: "dich_vu", nhan: "Dịch vụ" },
    { khoa: "loai_doi_tac", nhan: "Vai người dùng" },
    { khoa: "cap", nhan: "Cấp độ đại lý" },
    { khoa: "muc", nhan: "Mức hoa hồng" },
    { khoa: "xe", nhan: "Xe" },
    { khoa: "giay_to_xe", nhan: "Giấy tờ xe" },
    { khoa: "giay_to_ho_so", nhan: "Giấy tờ của hồ sơ" },
    { khoa: "dia_diem", nhan: "Địa điểm" },
    { khoa: "phieu_dang_ky", nhan: "Phiếu đăng ký" },
    { khoa: "chuyen_xe", nhan: "Chuyến xe" },
    { khoa: "diem_den", nhan: "Điểm đến" },
    { khoa: "khu_vuc", nhan: "Khu vực" },
    { khoa: "nhom_dich_vu", nhan: "Nhóm dịch vụ" },
    { khoa: "dac_diem", nhan: "Đặc điểm dịch vụ" },
  ]);
  assert.deepEqual(nutLocDaXoa({ don: 3, ho_so: 0, tai_khoan: null }).slice(0, 8).map((n) => n.nhan), ["Tất cả", "Đơn hàng (3)", "Hồ sơ (0)", "Tài khoản", "Dịch vụ", "Vai người dùng", "Cấp độ đại lý", "Mức hoa hồng"]);
  assert.deepEqual(nutLocDaXoa({ dich_vu: 2, loai_doi_tac: 1, cap: 0, muc: null }).slice(4, 8).map((n) => n.nhan), ["Dịch vụ (2)", "Vai người dùng (1)", "Cấp độ đại lý (0)", "Mức hoa hồng"]);
  assert.deepEqual(nutLocDaXoa({ xe: 1, giay_to_xe: 0, giay_to_ho_so: 4, dia_diem: null, phieu_dang_ky: 2 }).slice(8, 13).map((n) => n.nhan), ["Xe (1)", "Giấy tờ xe (0)", "Giấy tờ của hồ sơ (4)", "Địa điểm", "Phiếu đăng ký (2)"]);
  assert.deepEqual(nutLocDaXoa({ chuyen_xe: 2, diem_den: 0, khu_vuc: null, nhom_dich_vu: 1 }).slice(13).map((n) => n.nhan), ["Chuyến xe (2)", "Điểm đến (0)", "Khu vực", "Nhóm dịch vụ (1)", "Đặc điểm dịch vụ"]);
});

test("khối hiện theo lọc: «Tất cả» hiện mọi khối; chọn một loại chỉ hiện đúng khối đó", () => {
  for (const l of LOAI_DA_XOA) assert.equal(hienKhoiDaXoa("tat-ca", l), true, l);
  assert.equal(hienKhoiDaXoa("ho_so", "ho_so"), true);
  assert.equal(hienKhoiDaXoa("ho_so", "don"), false);
  assert.equal(hienKhoiDaXoa("ho_so", "tai_khoan"), false);
  assert.equal(hienKhoiDaXoa("tai_khoan", "tai_khoan"), true);
  assert.equal(hienKhoiDaXoa("don", "ho_so"), false);
});

test("lọc đọc từ địa chỉ (?loai=): chỉ nhận đúng một khoá đã biết; lạ / thiếu ⇒ «Tất cả»", () => {
  assert.equal(locDaXoaHopLe("ho_so"), "ho_so");
  assert.equal(locDaXoaHopLe("tai_khoan"), "tai_khoan");
  assert.equal(locDaXoaHopLe("don"), "don");
  assert.equal(locDaXoaHopLe("tat-ca"), "tat-ca");
  for (const l of ["dich_vu", "loai_doi_tac", "cap", "muc"]) assert.equal(locDaXoaHopLe(l), l, `Phần 3: ${l}`);
  for (const l of ["xe", "giay_to_xe", "giay_to_ho_so", "dia_diem"]) assert.equal(locDaXoaHopLe(l), l, `ADR-0247: ${l}`);
  for (const la of ["giay_to_nguoi", "giay_to_to_chuc"]) assert.equal(locDaXoaHopLe(la), "tat-ca", `${la}: mã loại của cổng máy chủ không phải khoá lọc của trang (hai loại chung một khối)`);
  for (const la of [null, undefined, "", "HO_SO", "xoa", "constructor", "__proto__"]) assert.equal(locDaXoaHopLe(la), "tat-ca", String(la));
});

test("lý do: null (người xoá để trống — 0198 nhận NULL) ⇒ «Không nêu lý do»; có chữ thì giữ nguyên", () => {
  assert.equal(chuLyDoDaXoa(null), CHU_KHONG_NEU_LY_DO);
  assert.equal(chuLyDoDaXoa("Nhập trùng"), "Nhập trùng");
});

test("kiểu hồ sơ: Cá nhân / Tổ chức; mã lạ không bao giờ lộ ra (chuỗi rỗng)", () => {
  assert.equal(nhanKieuHoSo("PERSON"), "Cá nhân");
  assert.equal(nhanKieuHoSo("ORGANIZATION"), "Tổ chức");
  assert.equal(nhanKieuHoSo("KHAC"), "");
});

test("nút «Xoá» ở màn hồ sơ: hiện ĐÚNG khi CHÍNH hàm quyenXoaHoSo của máy chủ cho phép", () => {
  assert.equal(cachXoaHoSo(ai("qt", "ADMIN", "DATA_TRASH"), hs()), "xoa");
  assert.equal(cachXoaHoSo(ai("kt", "ACCOUNTING", "DATA_TRASH"), hs()), "xoa", "Kế toán có party.write");
  assert.equal(cachXoaHoSo(ai("tq", "SUPER_ADMIN"), hs()), "xoa", "Toàn quyền");
  assert.equal(cachXoaHoSo(ai("qt", "ADMIN"), hs()), null, "thiếu «Quyền xoá»");
  assert.equal(cachXoaHoSo(ai("hr", "HR", "DATA_TRASH"), hs()), null, "không có party.write ⇒ ngoài phạm vi");
  assert.equal(cachXoaHoSo(ai("qt", "ADMIN", "DATA_TRASH"), hs({ congTyChu: true })), null, "hồ sơ công ty chủ");
  assert.equal(cachXoaHoSo(ai("qt", "ADMIN", "DATA_TRASH"), hs({ daGop: true })), null, "hồ sơ đã gộp vào hồ sơ khác");
});

test("hồ sơ gắn tài khoản: thay nút «Xoá» bằng lối sang Quản lý tài khoản — chỉ khi người xem mở được trang đó (ô account.view); không thì không hiện gì", () => {
  assert.equal(cachXoaHoSo(ai("qt", "ADMIN", "DATA_TRASH"), hs({ ganTaiKhoan: true })), "sang-tai-khoan");
  assert.equal(cachXoaHoSo(ai("tq", "SUPER_ADMIN"), hs({ ganTaiKhoan: true })), "sang-tai-khoan");
  assert.equal(cachXoaHoSo(ai("kt", "ACCOUNTING", "DATA_TRASH"), hs({ ganTaiKhoan: true })), null, "Kế toán không vào được Quản lý tài khoản");
  assert.equal(cachXoaHoSo(ai("qt", "ADMIN"), hs({ ganTaiKhoan: true })), null, "thiếu «Quyền xoá»: không mời sang");
  assert.equal(cachXoaHoSo(ai("tq", "SUPER_ADMIN"), hs({ ganTaiKhoan: true, congTyChu: true })), null, "công ty chủ xét TRƯỚC gắn tài khoản (thứ tự của quyenXoaHoSo)");
});

test("dải hồ sơ đã xoá (đợt sửa cuối Task 7b mục 16): «Khôi phục» ngay trên hồ sơ chỉ khi đường máy chủ nhận — hồ sơ gắn tài khoản ⇒ lối sang «Dữ liệu đã xoá» (khôi phục qua tài khoản); hồ sơ phụ đã gộp ⇒ không gì; thiếu ô data.restore ⇒ không gì", () => {
  assert.equal(cachKhoiPhucHoSo(ai("tq", "SUPER_ADMIN"), { ganTaiKhoan: false, daGop: false }), "khoi-phuc");
  assert.equal(cachKhoiPhucHoSo(ai("tq", "SUPER_ADMIN"), { ganTaiKhoan: true, daGop: false }), "qua-tai-khoan");
  assert.equal(cachKhoiPhucHoSo(ai("tq", "SUPER_ADMIN"), { ganTaiKhoan: false, daGop: true }), null, "hồ sơ phụ đi theo hồ sơ chính (dải «Đã gộp vào …» có lối)");
  assert.equal(cachKhoiPhucHoSo(ai("qt", "ADMIN", "DATA_TRASH"), { ganTaiKhoan: false, daGop: false }), null, "«Quyền xoá» không cho khôi phục");
  assert.match(CAU_KHOI_PHUC_QUA_TAI_KHOAN, /khôi phục tài khoản/);
  assert.match(HAU_QUA_KHOI_PHUC_HO_SO, /^Hồ sơ trở lại y nguyên/);
});

// ---- ADR-0238 Phần 3 (Task 5a Bước 1): nút «Xoá» của bốn loại cấu hình — hiện khi bản ghi ĐÃ TẮT và CHÍNH hàm quyền của máy chủ cho phép ------------------------------------
test("Phần 3 + ADR-0242 Đ3.1: nút «Xoá» dịch vụ — CHÍNH quyenXoaDichVu cho phép (ô ngừng bán, không giữ quyền Đối tác); không còn đòi đã ngừng bán", () => {
  // ADR-0242 Đ3.1: «Xoá» hiện thẳng, không còn đòi «Ngừng bán» trước — chỉ theo quyenXoaDichVu.
  assert.equal(coNutXoaDichVu(ai("qt", "ADMIN", "DATA_TRASH")), true, "đang bán hay đã ngừng bán đều hiện");
  assert.equal(coNutXoaDichVu(ai("ql", "SALES_MANAGER", "SALES", "DATA_TRASH")), true, "Quản lý bán hàng giữ ô ngừng bán");
  assert.equal(coNutXoaDichVu(ai("tq", "SUPER_ADMIN")), true, "Toàn quyền");
  assert.equal(coNutXoaDichVu(ai("qt", "ADMIN")), false, "thiếu «Quyền xoá»");
  assert.equal(coNutXoaDichVu(ai("kt", "ACCOUNTING", "DATA_TRASH")), false, "Kế toán không giữ ô ngừng bán");
  assert.equal(coNutXoaDichVu(ai("lai", "ADMIN", "PARTNER", "DATA_TRASH")), false, "tài khoản lai giữ quyền Đối tác");
});

test("Phần 3: nút «Xoá» vai trò, cấp độ đại lý — chỉ khi đã tắt / đã khoá, không phải vai có sẵn, VÀ CHÍNH quyenXoaCauHinhHoaHong cho phép (ô sửa bảng hoa hồng)", () => {
  const vai = (o: { coSan?: boolean; dangBat?: boolean } = {}) => ({ coSan: o.coSan ?? false, dangBat: o.dangBat ?? false });
  assert.equal(coNutXoaLoai(ai("kt", "ACCOUNTING", "DATA_TRASH"), vai()), true);
  assert.equal(coNutXoaLoai(ai("qt", "ADMIN", "DATA_TRASH"), vai()), true);
  assert.equal(coNutXoaLoai(ai("tq", "SUPER_ADMIN"), vai()), true, "Toàn quyền");
  assert.equal(coNutXoaLoai(ai("kt", "ACCOUNTING", "DATA_TRASH"), vai({ dangBat: true })), false, "đang bật: phải «Tắt» trước");
  assert.equal(coNutXoaLoai(ai("tq", "SUPER_ADMIN"), vai({ coSan: true })), false, "năm vai có sẵn không tắt, không xoá được");
  assert.equal(coNutXoaLoai(ai("ql", "SALES_MANAGER", "SALES", "DATA_TRASH"), vai()), false, "Quản lý bán hàng không sửa được bảng hoa hồng");
  assert.equal(coNutXoaLoai(ai("kt", "ACCOUNTING"), vai()), false, "thiếu «Quyền xoá»");
  assert.equal(coNutXoaLoai(ai("lai", "ACCOUNTING", "PARTNER", "DATA_TRASH"), vai()), false, "tài khoản lai giữ quyền Đối tác");
  assert.equal(coNutXoaCap(ai("kt", "ACCOUNTING", "DATA_TRASH"), { dangBat: false }), true);
  assert.equal(coNutXoaCap(ai("tq", "SUPER_ADMIN"), { dangBat: false }), true);
  assert.equal(coNutXoaCap(ai("kt", "ACCOUNTING", "DATA_TRASH"), { dangBat: true }), false, "cấp đang mở: phải «Khoá cấp» trước");
  assert.equal(coNutXoaCap(ai("ql", "SALES_MANAGER", "SALES", "DATA_TRASH"), { dangBat: false }), false);
  assert.equal(coNutXoaCap(ai("qt", "ADMIN"), { dangBat: false }), false, "thiếu «Quyền xoá»");
});

test("Phần 3 (Task 5a Bước 2): câu hậu quả của hộp «Khôi phục» bốn loại cấu hình — khôi phục KHÔNG tự bật lại (ADR-0164 Đ5); dịch vụ giữ tên và giá như lúc xoá (ADR-0242: không còn Google Sheet, không còn giá ghi đè); chữ người dùng thấy, không «Thùng rác», không mã thô", () => {
  assert.match(HAU_QUA_KHOI_PHUC_DICH_VU, /vẫn ngừng bán/);
  assert.match(HAU_QUA_KHOI_PHUC_DICH_VU, /giữ nguyên tên và giá như lúc xoá/);
  assert.doesNotMatch(HAU_QUA_KHOI_PHUC_DICH_VU, /Google Sheet|ghi đè/);
  assert.match(HAU_QUA_KHOI_PHUC_DICH_VU, /«Mở bán lại»/);
  assert.match(HAU_QUA_KHOI_PHUC_LOAI, /vẫn tắt/);
  assert.match(HAU_QUA_KHOI_PHUC_LOAI, /«Bật»/);
  assert.match(HAU_QUA_KHOI_PHUC_CAP, /vẫn khoá/);
  assert.match(HAU_QUA_KHOI_PHUC_CAP, /«Mở lại cấp»/);
  assert.match(HAU_QUA_KHOI_PHUC_MUC, /thời hạn cũ/);
  assert.match(HAU_QUA_KHOI_PHUC_MUC, /không áp cho đơn mới/);
  for (const c of [HAU_QUA_KHOI_PHUC_DICH_VU, HAU_QUA_KHOI_PHUC_LOAI, HAU_QUA_KHOI_PHUC_CAP, HAU_QUA_KHOI_PHUC_MUC]) {
    assert.doesNotMatch(c, /Thùng rác|[A-Z]{2,}_[A-Z]/, c);
    assert.doesNotMatch(c, /(?<![\p{L}])vai(?! trò| người dùng)/u, `chữ «vai» đứng một mình đã loại: ${c}`);
  }
});

test("ADR-0247: câu hậu quả của hộp «Khôi phục» xe, giấy tờ xe, giấy tờ của hồ sơ, địa điểm — khôi phục KHÔNG tự bật lại (Đ3): xe vẫn ngừng dùng, địa điểm vẫn ngưng dùng, giấy tờ về như dòng đã huỷ; không «Thùng rác», không mã thô", () => {
  assert.match(HAU_QUA_KHOI_PHUC_XE, /vẫn ngừng dùng/);
  assert.match(HAU_QUA_KHOI_PHUC_XE, /«Dùng lại xe»/);
  assert.match(HAU_QUA_KHOI_PHUC_DIA_DIEM, /vẫn ngưng dùng/);
  assert.match(HAU_QUA_KHOI_PHUC_DIA_DIEM, /«Đang dùng»/);
  for (const c of [HAU_QUA_KHOI_PHUC_GIAY_TO_XE, HAU_QUA_KHOI_PHUC_GIAY_TO_HO_SO]) {
    assert.match(c, /như một dòng đã huỷ/);
    assert.match(c, /không thành giấy tờ hiện hành/);
  }
  for (const c of [HAU_QUA_KHOI_PHUC_XE, HAU_QUA_KHOI_PHUC_GIAY_TO_XE, HAU_QUA_KHOI_PHUC_GIAY_TO_HO_SO, HAU_QUA_KHOI_PHUC_DIA_DIEM]) assert.doesNotMatch(c, /Thùng rác|[A-Z]{2,}_[A-Z]/, c);
});

// Chủ dự án 26/12/2026: «Tất cả» chỉ hiện loại có dữ liệu, các loại trống gộp một câu.
test("loaiTrongDaXoa / cauLoaiTrong: chỉ loại đã tải xong và rỗng; đang tải hay lỗi thì không tính là trống", async () => {
  const { cauLoaiTrong, loaiTrongDaXoa } = await import("./du-lieu-da-xoa-hien-thi.ts");
  assert.deepEqual(loaiTrongDaXoa({ don: 2, ho_so: 0, xe: null, cap: 0 }, ["don", "ho_so", "xe", "cap", "muc"]), ["ho_so", "cap"]);
  assert.deepEqual(loaiTrongDaXoa({ tai_khoan: 0, ho_so: 0 }, ["ho_so"]), ["ho_so"], "loại người xem không được thấy thì không kể");
  assert.equal(cauLoaiTrong(["ho_so", "cap"], 5), "Chưa có gì đã xoá ở: Hồ sơ, Cấp độ đại lý.");
  assert.equal(cauLoaiTrong([], 5), "");
  assert.equal(cauLoaiTrong(["ho_so"], 1), "Chưa có dữ liệu nào đã xoá.");
});
