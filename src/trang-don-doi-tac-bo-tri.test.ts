// Bài nối dây cho phần nhập từ kho nhóm Tdbooking (PR 10 và phần nút của PR 11, 26/12/2026): bố cục trang đơn của tài khoản Đối tác và nút «Đóng» ở hai hộp.
// Điều quan trọng nhất bài này giữ: khối «Thanh toán» của Đối tác KHÔNG bị ẩn — nó mang số «Bạn còn phải trả Tour Đảo», hạn trả và nút nộp tiền (ADR-0271 Đ2, ADR-0280, ADR-0284).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const doc = (tep: string): string => readFileSync(new URL(`../${tep}`, import.meta.url), "utf8");
const don = doc("web/order.ts");
const hopAnh = doc("web/confirmation-dialog.ts");
const thanHam = (ten: string): string => {
  const dau = don.indexOf(`function ${ten}(`);
  assert.notEqual(dau, -1, `không thấy hàm ${ten}`);
  return don.slice(dau, don.indexOf("\n}\n", dau));
};

test("bố cục Đối tác: chỉ chạy cho tài khoản Đối tác, dời «Vé điện tử» và «Hoa hồng của bạn» lên đầu cột phụ, «Hành khách» xuống trên «Lịch sử»", () => {
  assert.match(don, /if \(laTaiKhoanDoiTac\(staff!\)\) boTriChoDoiTac\(\);/);
  const than = thanHam("boTriChoDoiTac");
  assert.match(than, /getElementById\("ve-don"\), document\.getElementById\("phan-doi-tac"\)/);
  assert.match(than, /cotPhu\.prepend\(\.\.\.lenDau\)/);
  assert.match(than, /lichSu\.before\(hanhKhach\)/);
});

test("bố cục Đối tác KHÔNG ẩn và không gỡ khối «Thanh toán»", () => {
  const than = thanHam("boTriChoDoiTac");
  assert.doesNotMatch(than, /thanh-toan/);
  assert.doesNotMatch(than, /hidden/);
  assert.doesNotMatch(than, /\.remove\(\)/);
});

test("các mốc mà hàm dời khối dựa vào còn trong trang đơn", () => {
  for (const moc of ['id: "ve-don"', 'id: "phan-doi-tac"', '"data-khoi": "hanh-khach"', '"data-khoi": "lich-su"', '"data-khoi": "thanh-toan"']) assert.ok(don.includes(moc), `thiếu mốc ${moc}`);
});

test("nút «Đóng» cho Đối tác ở hộp «Ảnh gửi khách» và ở «Phiếu công nợ với Tour Đảo»: nút phụ, chỉ đóng hộp", () => {
  assert.match(hopAnh, /laTaiKhoanDoiTac\(o\.viewer\) \? h\("button", \{ type: "button", class: "nut confirm-close", "data-cap": "phu", "data-rong": "day" \}, "Đóng"\) : null/);
  assert.match(hopAnh, /dongDuoi\?\.addEventListener\("click", \(\) => close\(\)\)/);
  assert.match(don, /laTaiKhoanDoiTac\(staff!\) \? h\("button", \{ type: "button", class: "nut", "data-cap": "phu", "data-action": "phieu-dong" \}, "Đóng"\) : null/);
  assert.match(don, /nutDong\?\.addEventListener\("click", \(\) => bang\.close\(\)\)/);
});
