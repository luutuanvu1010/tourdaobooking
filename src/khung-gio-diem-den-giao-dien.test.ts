// ADR-0254 Đ1.4, Đ1.5 — nối dây GIAO DIỆN của khung giờ đón theo điểm đến: lưới VĂN BẢN rẻ (khuôn src/diem-den-giao-dien.test.ts) cho ba trang không chạy được trong
// node:test. Luật thuần (đọc ô gõ, chọn riêng / chung) do src/shared/khung-gio-don.test.ts canh; cổng thật do src/modules/orders/khung-gio-diem-den.test.ts canh.
// Bài này bắt «mất dây»: trang gọi khung không kèm điểm đến của đơn / form, khối cài đặt tự đếm điểm đến hay tự đặt chữ ngoài bảng ADR.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const ROOT = new URL("../", import.meta.url).pathname;
const boChuThich = (s: string): string => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`\\])\/\/[^\n]*/g, "$1");
const ma = (rel: string): string => boChuThich(readFileSync(`${ROOT}${rel}`, "utf8"));

test("hộp «Còn vé»: khung theo điểm đến CỦA ĐƠN (cache theo mã), không gọi khung không tham số", () => {
  const s = ma("web/xac-nhan-don-ui.ts");
  assert.match(s, /layKhung\(order\.diemDen\.ma\)/);
  assert.match(s, /\/api\/cai-dat\/khung-gio-don\?diemDen=\$\{encodeURIComponent\(diemDen\)\}/);
  assert.doesNotMatch(s, /"\/api\/cai-dat\/khung-gio-don"/);
  assert.match(s, /const khungCache = new Map<string, readonly KhungGio\[\]>\(\)/);
});

test("form đặt đơn: nạp lại khung theo thamSoDiemDen khi đổi điểm đến và khi form mở với điểm đến khác mặc định", () => {
  const s = ma("web/order-form.ts");
  assert.match(s, /async function napKhungGio\(\)[\s\S]*?\/api\/cai-dat\/khung-gio-don\$\{thamSoDiemDen\(dd\.giaTri, dd\.macDinh\)\}/);
  assert.match(s, /async function doiDiemDen[\s\S]*?await napKhungGio\(\);\s*\n\}/, "đổi điểm đến ⇒ nạp lại khung");
  assert.match(s, /if \(thamSoDiemDen\(dd\.giaTri, dd\.macDinh\) !== ""\) await napKhungGio\(\);/);
  assert.match(s, /if \(!can\(staff, "order\.create"\) \|\| formGon\) return;/, "cùng điều kiện gọi với lần nạp đầu");
});

test("màn «Điểm đến»: khối khung giờ chỉ với settings.ops; ô chọn qua hienBoLocDiemDen; đúng chữ ADR-0254; ô gõ kiểm bằng luật thuần chung", () => {
  const s = ma("web/diem-den.ts");
  assert.match(s, /if \(can\(staff, "settings\.ops"\)\) veKhung\(\);/);
  assert.match(s, /if \(can\(staff, "settings\.ops"\)\) await napKhung\(\);/);
  assert.match(s, /const hai = hienBoLocDiemDen\(ds\);/);
  for (const chu of ["Chung cho mọi điểm đến", "Dùng giá trị chung", "Đặt riêng cho điểm đến này", "Quay về giá trị chung"]) assert.ok(s.includes(`"${chu}"`), chu);
  assert.match(s, /\{ diemDen: khungChon, dungChung: true \}/);
  assert.match(s, /docKhungTuChu\(khung\.value\)/);
  assert.match(s, /kiemCauLuuY\(luuY\.value\)/);
  assert.doesNotMatch(s, /innerHTML|outerHTML|insertAdjacentHTML/);
});
