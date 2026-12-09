// Dấu «*» của trang đăng ký (chủ dự án 2026-12-09): ô có dấu ⇔ máy chủ đòi ô đó lúc gửi phiếu. Đối chiếu `oBatBuoc` (src/shared/dang-ky-truong.ts, trang dùng) với CHÍNH các hàm
// kiểm của máy chủ: `mucChuaDapUng` (mục bắt buộc của chính sách), `kiemPhanToChuc` (phần tổ chức), `vaiCaNhanRongDuoc` (vai cá nhân).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { KHOA_VAI, O_CUA_MUC, TRUONG_DANG_KY, oBatBuoc, oCuaPhan } from "./shared/dang-ky-truong.ts";
import { NHAN_MUC_CHO_NGUOI_DANG_KY } from "./shared/dang-ky-hien-thi.ts";
import { mucChuaDapUng, type DuLieuKiemMuc } from "./modules/dang-ky/rules.ts";
import { kiemPhanToChuc } from "./shared/to-chuc.ts";

/** Năm mục bản chạy thật đang đòi (GET /api/dang-ky/cau-hinh, 2026-12-09). */
const MUC_CHAY_THAT = ["ROLE", "CALLED", "HO_TEN", "NGAY_SINH", "CCCD"];

test("mỗi mục bắt buộc máy chủ biết đều nối với một ô của phiếu", () => {
  for (const ma of Object.keys(NHAN_MUC_CHO_NGUOI_DANG_KY)) assert.ok(O_CUA_MUC[ma], `mục ${ma} chưa nối với ô nào — trang không gắn được «*»`);
  for (const [ma, khoa] of Object.entries(O_CUA_MUC)) if (khoa !== KHOA_VAI) assert.ok(TRUONG_DANG_KY.some((t) => t.khoa === khoa && t.o), `mục ${ma} nối tới ô lạ ${khoa}`);
});

test("mục nối với ô: bỏ trống đúng dữ kiện của ô thì máy chủ báo thiếu đúng mục đó", () => {
  const du: DuLieuKiemMuc = { loaiHopLe: true, loaiToChucHopLe: false, hoTen: true, ngaySinh: true, dienThoai: true, cccdConHan: true };
  const dieuKien: Record<string, keyof DuLieuKiemMuc> = { HO_TEN: "hoTen", NGAY_SINH: "ngaySinh", CALLED: "dienThoai", CCCD: "cccdConHan", ROLE: "loaiHopLe" };
  for (const ma of Object.keys(O_CUA_MUC)) {
    assert.deepEqual(mucChuaDapUng([ma], du), [], ma);
    assert.deepEqual(mucChuaDapUng([ma], { ...du, [dieuKien[ma]!]: false }), [ma], ma);
  }
});

test("phần cá nhân với năm mục của bản chạy thật: đúng năm ô có «*»", () => {
  const sao = [KHOA_VAI, ...oCuaPhan("CA_NHAN").map((m) => m.khoa)].filter((k) => oBatBuoc(k, MUC_CHAY_THAT));
  assert.deepEqual(sao.sort(), ["dienThoai", "giayTo.number", "hoTen", "ngaySinh", KHOA_VAI].sort());
});

test("chính sách không đòi mục nào: chỉ họ tên và vai có «*» (máy chủ luôn đòi hai ô này)", () => {
  const sao = [KHOA_VAI, ...oCuaPhan("CA_NHAN").map((m) => m.khoa)].filter((k) => oBatBuoc(k, []));
  assert.deepEqual(sao.sort(), ["hoTen", KHOA_VAI].sort());
});

test("bật phần tổ chức: vai cá nhân thôi bắt buộc (máy chủ cho để trống)", () => {
  assert.equal(oBatBuoc(KHOA_VAI, MUC_CHAY_THAT, false), true);
  assert.equal(oBatBuoc(KHOA_VAI, MUC_CHAY_THAT, true), false);
});

test("phần tổ chức: ô có «*» ⇔ bỏ trống ô đó thì kiemPhanToChuc từ chối", () => {
  const du: Record<string, unknown> = {
    tenToChuc: "Công ty A", tenPhapLy: "Công ty TNHH A", maSoThue: "0123456789", diaChi: "1 Trần Phú", emailHoaDon: "a@b.vn", dienThoai: "0905123456",
    soGpkd: "0123456789", ngayCapGpkd: "2020-01-01", noiCapGpkd: "Khánh Hoà", duocUyQuyen: true,
  };
  const dm = { loai: new Map<string, { hasExpiry: boolean; active: boolean }>() };
  assert.equal(kiemPhanToChuc(du, dm, "2026-12-09").ok, true);
  for (const m of oCuaPhan("TO_CHUC")) {
    const con = m.khoa.slice("toChuc.".length);
    const thieu = { ...du };
    delete thieu[con];
    assert.equal(oBatBuoc(m.khoa, MUC_CHAY_THAT), !kiemPhanToChuc(thieu, dm, "2026-12-09").ok, m.khoa);
  }
});

test("trang đăng ký gắn «*» bằng oBatBuoc và có câu chú thích", () => {
  const src = readFileSync(new URL("../web/dang-ky.ts", import.meta.url), "utf8");
  assert.match(src, /oBatBuoc\(/);
  assert.match(src, /CAU_O_BAT_BUOC/);
  assert.match(src, /\.batBuoc/); // ô tệp: batBuoc của oTheoVai
});
