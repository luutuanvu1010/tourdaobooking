// Bài của đợt chỉnh màn «Chi tiết đơn» nhập từ kho nhóm Tdbooking (PR 4 và phần ẩn theo vai của PR 5; chủ dự án bên kho nhóm 17/12/2026): ẩn theo vai bên ngoài
// (Đối tác, Cộng tác viên, Hướng dẫn viên độc lập, Tài xế đối tác…) tên dịch vụ nhắc lại ở đầu thẻ «Dịch vụ»; bỏ dòng «Người hưởng: …» ở «Phần đối tác» của văn phòng.
// KHÔNG gồm việc ẩn khối «Người phụ trách» với Đối tác (PR 5 gốc có; trái ADR-0142 mục e, chờ chủ dự án quyết), và KHÔNG gồm việc đổi tên nút «Thanh toán đơn này cho công ty Tour Đảo» của PR 5: tên đó chủ dự án đã chốt (ADR-0271), chờ lời quyết riêng.
// Phần luật thuần (ai là «bên ngoài») kiểm bằng hàm thật; phần dựng giao diện khớp mẫu chữ trong mã như các bài nối dây khác.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { laTaiKhoanBenNgoai, type PermissionCode } from "./shared/permissions.ts";
import { nhanNguoiHuong } from "./shared/phan-doi-tac-hien-thi.ts";

const doc = (tep: string): string => readFileSync(new URL(`../${tep}`, import.meta.url), "utf8");
const don = doc("web/order.ts");
const dichVu = doc("web/order-services.ts");
const doiTac = doc("web/phan-doi-tac.ts");

const vai = (...permissions: PermissionCode[]) => ({ permissions });

test("laTaiKhoanBenNgoai: chỉ tài khoản mà MỌI quyền đều thuộc nhóm bên ngoài", () => {
  assert.equal(laTaiKhoanBenNgoai(vai("PARTNER")), true, "Đối tác, Cộng tác viên, Hướng dẫn viên độc lập, Công ty lữ hành…");
  assert.equal(laTaiKhoanBenNgoai(vai("DRIVER_PARTNER")), true, "Tài xế đối tác");
  for (const p of ["SALES", "ACCOUNTING", "ADMIN", "FIELD", "SUPER_ADMIN", "INTERN", "DRIVER", "HR", "SALES_MANAGER", "DATA_TRASH"] as const) assert.equal(laTaiKhoanBenNgoai(vai(p)), false, p);
  assert.equal(laTaiKhoanBenNgoai(vai("PARTNER", "SALES")), false, "tài khoản lai có quyền nội bộ thì coi là nội bộ");
  assert.equal(laTaiKhoanBenNgoai(vai()), false, "không quyền nào thì không phải «bên ngoài»");
});

test("khối «Khách hàng»: Email và Ghi chú chỉ hiện khi có giá trị (PR 4)", () => {
  assert.match(don, /anChiTiet\("customerEmail"\) \|\| !order\.customerEmail \? null : kv\("Email", order\.customerEmail\)/);
  assert.match(don, /anChiTiet\("customerNote"\) \|\| !order\.customerNote \? null : kv\("Ghi chú", order\.customerNote\)/);
});

test("thẻ «Dịch vụ»: vai bên ngoài không có dòng tên + nhãn đơn vị / mã ở đầu thẻ — chỉ khi tên còn ở dòng tiền", () => {
  assert.match(dichVu, /export function renderServices\(order: Order, locked: boolean, extra: [^)]*\) => HTMLElement \| null = \(\) => null, anGia = false, anDauThe = false\)/);
  // Giữ đầu thẻ khi: dòng tiền bị ẩn (`anGia`), dịch vụ nhập tay (không mã), có nhãn cảnh báo danh mục, hoặc không có dòng tiền — kẻo mất tên dịch vụ.
  assert.match(dichVu, /anDauThe && !anGia && v\.code && !v\.tag && v\.lines\.length > 0 \? null : h\("div", \{ class: "svc-head" \}/);
  assert.match(don, /renderServices\(order, a\.locked, \(sid\) => \{[\s\S]*?\}, chiCanThuCua\(order\), laBenNgoai\)/);
});

test("khối «Người phụ trách» (banHangCard) KHÔNG ẩn theo vai bên ngoài: Đối tác thấy tên Bán hàng phụ trách trên đơn của mình (ADR-0142 mục e)", () => {
  assert.match(don, /const laBenNgoai = laTaiKhoanBenNgoai\(staff!\);/);
  assert.match(don, /const phuTrach = \[banHangCard\(order\), handlerCard\(order, handler\)\]/);
});

test("«Phần đối tác» của văn phòng: không còn dòng «Người hưởng: …», vẫn báo khi đơn không có người hưởng", () => {
  assert.doesNotMatch(doc("src/shared/phan-doi-tac-hien-thi.ts"), /Người hưởng: /);
  assert.equal(nhanNguoiHuong({ nguoiHuong: { ten: "Đại lý Một" } }), null);
  assert.equal(nhanNguoiHuong({ nguoiHuong: null }), "Không có người hưởng hoa hồng");
  assert.match(doiTac, /nhanNguoiHuong\(d\) \? h\("p", \{ class: "pdt-nguoi-huong" \}, nhanNguoiHuong\(d\)\) : null/);
});
