// Ô bắt buộc của phiếu đăng ký (chủ dự án 2026-12-09; ADR-0255): Quản trị hệ thống chọn; chỉ Họ tên, Số điện thoại, Tên tổ chức (cùng hai điều bảng dữ liệu đã khoá) luôn bắt buộc.
// MỘT hàm thuần (`oBatBuoc`, `truongBatBuocThieu` ở src/shared/dang-ky-truong.ts) cho máy chủ (lệnh gửi phiếu), khối chọn và dấu «*» của trang.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  KHOA_VAI, NHAN_O_BAT_BUOC, O_CHON_BAT_BUOC, O_LUON_BAT_BUOC, TEP_CHON_BAT_BUOC, TRUONG_DANG_KY, docOBatBuoc, dungThanGui, oBatBuoc, oCuaPhan, truongBatBuocThieu,
} from "./shared/dang-ky-truong.ts";
import { O_TEP } from "./shared/dang-ky-o-tep.ts";
import { kiemPhanToChuc } from "./shared/to-chuc.ts";
import { mucCoDuLieu } from "./modules/dang-ky/xac-minh.ts";

const MAC_DINH = docOBatBuoc("vai,ngaySinh,giayTo.number"); // giá trị mặc định của cột (migration 0218)

test("ba ô chủ chọn luôn bắt buộc, kể cả khi Quản trị hệ thống không chọn ô nào; số GPKD chọn được (ADR-0256)", () => {
  for (const k of ["hoTen", "dienThoai", "toChuc.tenToChuc"]) assert.equal(oBatBuoc(k, []), true, k);
  assert.equal(oBatBuoc("toChuc.soGpkd", []), false);
  assert.equal(oBatBuoc("toChuc.soGpkd", ["toChuc.soGpkd"]), true);
  assert.deepEqual(O_CHON_BAT_BUOC.filter((k) => oBatBuoc(k, [])), []);
});

test("mỗi ô có ô nhập trên phiếu thuộc đúng một nhóm: luôn bắt buộc, chọn được, hoặc luôn không bắt buộc đã kể tên", () => {
  const luonKhong = ["nguoiGioiThieu", "maVaoToChuc", "toChuc.loaiGiayPhep", "toChuc.soGiayPhep", "toChuc.ngayCapGiayPhep", "toChuc.noiCapGiayPhep", "toChuc.hetHanGiayPhep"];
  for (const t of TRUONG_DANG_KY.filter((x) => x.o)) {
    const nhom = [O_LUON_BAT_BUOC.includes(t.khoa), O_CHON_BAT_BUOC.includes(t.khoa), luonKhong.includes(t.khoa)].filter(Boolean).length;
    assert.equal(nhom, 1, t.khoa);
  }
  for (const k of [...O_LUON_BAT_BUOC, ...O_CHON_BAT_BUOC]) assert.ok(NHAN_O_BAT_BUOC[k], `thiếu tên ô ${k}`);
  for (const o of TEP_CHON_BAT_BUOC) assert.ok(O_TEP[o], o);
});

test("ô luôn bắt buộc của bảng trường khớp cờ batBuoc (máy chủ luôn đòi)", () => {
  for (const t of TRUONG_DANG_KY.filter((x) => x.o)) assert.equal(O_LUON_BAT_BUOC.includes(t.khoa), t.batBuoc, t.khoa);
});

test("docOBatBuoc bỏ mã lạ và giữ thứ tự chuẩn", () => {
  assert.deepEqual(docOBatBuoc("giayTo.number, la,vai,ngaySinh"), [KHOA_VAI, "ngaySinh", "giayTo.number"]);
  assert.deepEqual(docOBatBuoc(""), []);
  assert.deepEqual(docOBatBuoc(null), []);
});

test("vai: bắt buộc khi được chọn, trừ khi phiếu có phần tổ chức; không chọn thì để trống được", () => {
  assert.equal(oBatBuoc(KHOA_VAI, MAC_DINH, false), true);
  assert.equal(oBatBuoc(KHOA_VAI, MAC_DINH, true), false);
  assert.equal(oBatBuoc(KHOA_VAI, [], false), false);
});

test("chọn ô bất kỳ của căn cước thì số căn cước cũng bắt buộc", () => {
  assert.equal(oBatBuoc("giayTo.number", ["giayTo.issuedDate"]), true);
  assert.equal(oBatBuoc("giayTo.number", []), false);
});

test("truongBatBuocThieu đọc đúng thân gửi của trang (dungThanGui) và báo tên ô", () => {
  const than = dungThanGui({ hoTen: "Nguyễn Văn A", dienThoai: "0905123456" }, 1);
  assert.deepEqual(truongBatBuocThieu(than, [], false), []);
  assert.deepEqual(truongBatBuocThieu(than, MAC_DINH, false), ["Ngày sinh", "Số căn cước"]);
  assert.deepEqual(truongBatBuocThieu(dungThanGui({ hoTen: "A" }, 1), [], false), ["Số điện thoại"]);
  const coNgay = dungThanGui({ hoTen: "A", dienThoai: "0905123456", "giayTo.issuedDate": "2020-01-01" }, 1);
  assert.deepEqual(truongBatBuocThieu(coNgay, ["giayTo.issuedDate"], false), ["Số căn cước", "Ngày cấp căn cước"], "có ngày cấp mà không có số ⇒ thân không mang giấy tờ ⇒ đòi số, rồi ngày cấp");
  const du = dungThanGui({ hoTen: "A", dienThoai: "0905123456", "giayTo.number": "079090001231", "giayTo.issuedDate": "2020-01-01" }, 1);
  assert.deepEqual(truongBatBuocThieu(du, ["giayTo.issuedDate"], false), []);
});

test("phần tổ chức: chỉ xét khi phiếu có phần tổ chức; ô luôn bắt buộc gồm tên, xác nhận được cho phép; số giấy chứng nhận khi được chọn", () => {
  const caNhan = { hoTen: "A", dienThoai: "0905123456" };
  assert.deepEqual(truongBatBuocThieu(dungThanGui(caNhan, 1, false), ["toChuc.maSoThue"], false), []);
  const than = dungThanGui({ ...caNhan, "toChuc.tenToChuc": "Công ty A" }, 1, true);
  assert.deepEqual(truongBatBuocThieu(than, ["toChuc.maSoThue"], true), ["Xác nhận được tổ chức cho phép đăng ký thay", "Mã số thuế"]);
  assert.deepEqual(truongBatBuocThieu(than, ["toChuc.soGpkd"], true), ["Xác nhận được tổ chức cho phép đăng ký thay", "Số giấy chứng nhận đăng ký kinh doanh"]);
});

test("ô luôn bắt buộc của phần tổ chức khớp luật kiemPhanToChuc (bỏ trống ⇒ máy chủ từ chối); ô chọn được thì kiemPhanToChuc cho trống", () => {
  const du: Record<string, unknown> = {
    tenToChuc: "Công ty A", tenPhapLy: "Công ty TNHH A", maSoThue: "0123456789", diaChi: "1 Trần Phú", emailHoaDon: "a@b.vn", dienThoai: "0905123456",
    soGpkd: "0123456789", ngayCapGpkd: "2020-01-01", noiCapGpkd: "Khánh Hoà", duocUyQuyen: true,
  };
  const dm = { loai: new Map<string, { hasExpiry: boolean; active: boolean }>() };
  assert.equal(kiemPhanToChuc(du, dm, "2026-12-09").ok, true);
  for (const m of oCuaPhan("TO_CHUC").filter((x) => !x.hienKhi && x.khoa !== "toChuc.loaiGiayPhep")) {
    const thieu = { ...du };
    delete thieu[m.khoa.slice("toChuc.".length)];
    assert.equal(O_LUON_BAT_BUOC.includes(m.khoa), !kiemPhanToChuc(thieu, dm, "2026-12-09").ok, m.khoa);
  }
});

test("bước xác minh bỏ mục mà bản khai để trống; mục luôn có dữ liệu và mã lạ giữ nguyên", () => {
  const ds = ["ROLE", "CALLED", "HO_TEN", "NGAY_SINH", "CCCD", "TEN_PHAP_LY", "MA_SO_THUE", "GPKD", "MA_LA"];
  const khong = { vai: false, ngaySinh: false, cccd: false, dienThoai: true, tenPhapLy: false, maSoThue: false, diaChiToChuc: false, emailHoaDon: false, gpkd: false };
  assert.deepEqual(mucCoDuLieu(ds, khong), ["CALLED", "HO_TEN", "MA_LA"]);
  assert.deepEqual(mucCoDuLieu(ds, { ...khong, vai: true, ngaySinh: true, cccd: true, tenPhapLy: true, maSoThue: true, gpkd: true }), ds);
});

test("trang đăng ký và khối chọn dùng chung hàm, không khai tay", () => {
  const trang = readFileSync(new URL("../web/dang-ky.ts", import.meta.url), "utf8");
  assert.match(trang, /oBatBuoc\(/);
  assert.match(trang, /cauHinh\.oBatBuoc/);
  assert.match(trang, /CAU_O_BAT_BUOC/);
  const khoi = readFileSync(new URL("../web/dang-ky-chinh-sach.ts", import.meta.url), "utf8");
  for (const ten of ["O_LUON_BAT_BUOC", "O_CHON_BAT_BUOC", "TEP_CHON_BAT_BUOC"]) assert.match(khoi, new RegExp(ten));
});
