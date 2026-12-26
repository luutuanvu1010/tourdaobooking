// Bài của đợt chỉnh màn «Chi tiết đơn» nhập từ kho nhóm Tdbooking (PR 4 và một phần PR 5), theo các lời quyết của chủ dự án ngày 26/12/2026.
// NHẬP: Email / Ghi chú của khách chỉ hiện khi có giá trị (PR 4); «Phần đối tác» của văn phòng bỏ dòng «Người hưởng» kèm tên, giữ câu báo khi không có người hưởng (PR 5).
// KHÔNG NHẬP (bài này ghim điều ngược lại): bỏ dòng đầu thẻ «Dịch vụ» với vai bên ngoài (chủ 26/12: «a- theo đề xuất» — đầu thẻ là tiêu đề của mục và là nơi duy nhất hiện đơn vị, mã dịch vụ);
// ẩn khối «Người phụ trách» với Đối tác (trái ADR-0142 mục e); đổi tên nút cho văn phòng.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { nhanNguoiHuong } from "./shared/phan-doi-tac-hien-thi.ts";

const doc = (tep: string): string => readFileSync(new URL(`../${tep}`, import.meta.url), "utf8");
const don = doc("web/order.ts");
const dichVu = doc("web/order-services.ts");
const doiTac = doc("web/phan-doi-tac.ts");

test("khối «Khách hàng»: Email và Ghi chú chỉ hiện khi có giá trị (PR 4)", () => {
  assert.match(don, /anChiTiet\("customerEmail"\) \|\| !order\.customerEmail \? null : kv\("Email", order\.customerEmail\)/);
  assert.match(don, /anChiTiet\("customerNote"\) \|\| !order\.customerNote \? null : kv\("Ghi chú", order\.customerNote\)/);
});

test("thẻ «Dịch vụ»: dòng đầu thẻ (tên, đơn vị, mã) LUÔN dựng, không ẩn theo vai", () => {
  assert.match(dichVu, /\n    h\("div", \{ class: "svc-head" \}, h\("div", \{ class: "svc-title" \}, h\("h3", \{ class: "svc-name" \}, v\.name\)/);
  assert.doesNotMatch(dichVu, /anDauThe/);
  assert.doesNotMatch(don, /anDauThe|laBenNgoai|laTaiKhoanBenNgoai/);
});

test("khối «Người phụ trách» (banHangCard) không ẩn theo vai: Đối tác thấy tên Bán hàng phụ trách trên đơn của mình (ADR-0142 mục e)", () => {
  assert.match(don, /const phuTrach = \[banHangCard\(order\), handlerCard\(order, handler\)\]/);
});

test("«Phần đối tác» của văn phòng: không còn dòng «Người hưởng: …», vẫn báo khi đơn không có người hưởng", () => {
  assert.doesNotMatch(doc("src/shared/phan-doi-tac-hien-thi.ts"), /Người hưởng: /);
  assert.equal(nhanNguoiHuong({ nguoiHuong: { ten: "Đại lý Một" } }), null);
  assert.equal(nhanNguoiHuong({ nguoiHuong: null }), "Không có người hưởng hoa hồng");
  assert.match(doiTac, /nhanNguoiHuong\(d\) \? h\("p", \{ class: "pdt-nguoi-huong" \}, nhanNguoiHuong\(d\)\) : null/);
});
