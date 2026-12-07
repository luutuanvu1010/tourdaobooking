// Luật thuần của dòng ở màn Dịch vụ & giá (kế hoạch 2026-12-05 lô 2 — DV-3, DV-6, DV-7; ADR-0242 gỡ huy hiệu Sheet và ghi đè): huy hiệu chính của dòng dịch vụ,
// dòng phụ giá, chữ tóm tắt của dòng nhóm. Giao diện (web/catalog.ts) chỉ vẽ.
import { test } from "node:test";
import assert from "node:assert/strict";
import { dongPhuDichVu, tomTatNhom, trangThaiDichVu } from "./catalog-dong.ts";

const vnd = (n: number): string => `${n} ₫`;
const TRONG = { adult: null, child: null, senior: null, infant: null };
const THUONG = { hidden: false, supported: true, ngungTheoNgay: false };

test("DV-7: dịch vụ không vướng gì thì trạng thái duy nhất là «Đang bán»", () => {
  assert.deepEqual(trangThaiDichVu(THUONG), ["dang-ban"]);
});

test("DV-7: thứ tự ưu tiên Đã ngừng bán > Đơn vị chưa hỗ trợ > Ngừng bán theo ngày; không kèm «Đang bán»; ADR-0242: không còn huy hiệu Sheet hay ghi đè", () => {
  assert.deepEqual(trangThaiDichVu({ hidden: true, supported: false, ngungTheoNgay: true }), ["da-ngung", "don-vi", "ngung-ngay"]);
  assert.deepEqual(trangThaiDichVu({ ...THUONG, hidden: true }), ["da-ngung"]);
  assert.deepEqual(trangThaiDichVu({ ...THUONG, supported: false }), ["don-vi"]);
  assert.deepEqual(trangThaiDichVu({ ...THUONG, ngungTheoNgay: true }), ["ngung-ngay"]);
});

// Mỗi mẩu giá «nhãn số ₫» không bị xuống dòng giữa chừng (người chấm giao diện 05/12: ở 390 «₫» rớt xuống đầu dòng sau, tách khỏi số): dấu cách TRONG mẩu là
// dấu cách không ngắt (U+00A0); dòng chỉ được xuống ở « · » giữa các mẩu. NB = U+00A0.
const NB = " ";

test("DV-6: dòng phụ = mã · đơn vị · giá có nhãn đủ theo thứ tự bốn loại khách · nhóm", () => {
  assert.equal(
    dongPhuDichVu({ ma: "T3D-S", donVi: "theo người", nhom: "Tour đảo", supported: true, prices: { adult: 450000, child: 320000, senior: null, infant: null } }, vnd),
    `T3D-S · theo người · Người${NB}lớn${NB}450000${NB}₫ · Trẻ${NB}em${NB}320000${NB}₫ · Nhóm: Tour đảo`,
  );
  assert.equal(
    dongPhuDichVu({ ma: "X1", donVi: null, nhom: null, supported: true, prices: { infant: 4, senior: 3, child: 2, adult: 1 } }, vnd),
    `X1 · Người${NB}lớn${NB}1${NB}₫ · Trẻ${NB}em${NB}2${NB}₫ · Người${NB}cao${NB}tuổi${NB}3${NB}₫ · Em${NB}bé${NB}4${NB}₫`,
    "đơn vị ẩn (Toàn quyền ẩn cột), nhóm ẩn (đang xem một nhóm); Người cao tuổi, Em bé vẫn hiện khi có giá",
  );
});

test("DV-6: mẩu giá không có dấu cách thường bên trong — số và «₫» không tách dòng", () => {
  const dong = dongPhuDichVu({ ma: "TD101", donVi: "theo người", nhom: null, supported: true, prices: { adult: 1350000, child: 950000, senior: 1200000, infant: 0 } }, vnd);
  for (const mau of dong.split(" · ").slice(2)) assert.doesNotMatch(mau, / /, `mẩu «${mau}» còn dấu cách thường`);
});

test("DV-6: không có giá nào, hoặc đơn vị chưa hỗ trợ, thì phần giá là «—» (như dòng giá cũ)", () => {
  assert.equal(dongPhuDichVu({ ma: "X2", donVi: "theo người", nhom: null, supported: true, prices: TRONG }, vnd), "X2 · theo người · —");
  assert.equal(dongPhuDichVu({ ma: "X3", donVi: "đơn vị per7", nhom: "Lặn biển", supported: false, prices: { ...TRONG, adult: 5 } }, vnd), "X3 · đơn vị per7 · — · Nhóm: Lặn biển");
});

test("DV-3: chữ tóm tắt dòng nhóm — kiểm vé, có vé chỉ hiện khi bật; nguồn vé hiện khi đọc được; không có quyền xem ô vé thì bỏ phần vé", () => {
  assert.equal(tomTatNhom({ soDichVu: 12, duaDon: true, canKiem: false, ve: { coVe: false, nguon: "Vé hãng ngoài" } }), "12 dịch vụ · Có đưa đón · Vé hãng ngoài");
  assert.equal(tomTatNhom({ soDichVu: 6, duaDon: true, canKiem: true, ve: { coVe: false, nguon: "Vé Tour Đảo" } }), "6 dịch vụ · Có đưa đón · Cần kiểm vé · Vé Tour Đảo");
  assert.equal(tomTatNhom({ soDichVu: 5, duaDon: true, canKiem: false, ve: { coVe: true, nguon: "Vé Tour Đảo" } }), "5 dịch vụ · Có đưa đón · Có vé · Vé Tour Đảo");
  assert.equal(tomTatNhom({ soDichVu: 0, duaDon: false, canKiem: true, ve: null }), "0 dịch vụ · Không đưa đón · Cần kiểm vé");
});
