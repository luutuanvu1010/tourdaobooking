// Bài NỐI DÂY của đợt dọn bề mặt giao diện theo vai (lời chủ dự án 26/12/2026: «xem trường nào không cần thiết thì loại bỏ … rà soát lại màn hình của tất cả các vai để tránh việc hiển thị dư
// thừa thông tin theo vai đó»). Luật thuần có bài cạnh tệp; ở đây canh phần mã giao diện mà kịch bản Chrome không chạy trong `npm test`
// (docs/evidence/2026-12-26-gon-giao-dien/kich-ban/gon-giao-dien-smoke.mjs soi màn thật).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { laCauThieuTen, cauThieuTen, canhBaoXacNhan } from "./shared/canh-bao-xac-nhan.ts";
import { CAU_TO_CHUC_CHUA_TRA_SAU, CAU_TO_CHUC_HET_DON_TRA_SAU } from "./shared/cong-no-cua-toi-hien-thi.ts";
import { boLapHang } from "./shared/giay-to-hien-thi.ts";
import { NHAN_BAN_CON_PHAI_TRA } from "./shared/nhan-no-doi-tac.ts";

const doc = (tep: string): string => readFileSync(new URL(`../${tep}`, import.meta.url), "utf8");
const don = doc("web/order.ts");

test("trang đơn: máy chủ từ chối tiền (403 / 404) thì bỏ dòng, lỗi tải THẬT vẫn báo «Chưa tải được»", () => {
  assert.match(don, /e instanceof ApiError && \(e\.status === 403 \|\| e\.status === 404\) \? "khong-duoc-xem" : null\)/);
  assert.match(don, /!tienKhongDuocXem\) rows\.push\(kvSo\("Đã thu \/ còn lại", "Chưa tải được"\)\);/);
});

test("trang đơn: ẩn dòng 0 ₫ và dòng trống; KHÔNG ẩn tổng, đã thu, còn lại, công nợ", () => {
  assert.match(don, /order\.subtotal !== order\.total \|\| order\.discount \? \[kvSo\("Tạm tính", vnd\(order\.subtotal\)\), kvSo\("Giảm giá", vnd\(order\.discount\)\)\] : \[\]\), kvSo\("Tổng cộng", vnd\(order\.total\)\)\);/);
  assert.match(don, /const hienDaTra = \(order: Order, t: Api\.OrderPaymentsResponse\): boolean => t\.daThu !== 0 \|\| order\.deliveredAt !== null;/, "«Đã thu 0 ₫» (sau bước đã trả đủ) vẫn hiện");
  assert.equal(don.split("if (hienDaTra(order, t)) rows.push(kvSo(nhanTienDaTra(order).nhan, vnd(t.daThu)));").length - 1, 2);
  assert.match(don, /\n    rows\.push\(t\.du > 0 \? kvSo\("Khách trả dư"/, "«Còn lại» không có điều kiện ẩn");
  assert.match(don, /\n    rows\.push\(cap\(t\.noDoiTac\.nhan, vnd\(Math\.abs\(t\.noDoiTac\.no\)\)/, "số công nợ không có điều kiện ẩn");
  assert.match(don, /!anChiTiet\("paymentNote"\) && order\.paymentNote\)/);
});

test("trang đơn: đơn đã đóng thôi nhắc việc chờ; đơn huỷ vẫn giao được người theo dõi qua «⋯» (ADR-0030 S20-5)", () => {
  assert.match(don, /if \(handler === null && donDaDong\(order\)\) \{\n\s*if \(order\.status === "cancelled" && controls\.assign && !order\.deliveredAt\) giaoDonHuy = changeButton\(order, null, controls\.assignLabel\);\n\s*return null;/);
  assert.match(don, /khoiHanhKhachDon\(khachDon, viecDs, !donDaDong\(order\) && !canhBaoXN\.some\(laCauThieuTen\), order\.manifestExempt\)/);
});

test("trang đơn nháp: một lối sửa (nút «Sửa»); khối «Đưa đón», «Hành khách» chỉ có nút khi đơn đã xác nhận", () => {
  assert.equal((don.match(/\/order-form\?id=\$\{encodeURIComponent\(order\.id\)\}/g) ?? []).length, 1);
  assert.match(don, /const viecDuaDon: HTMLElement\[\] = order\.status === "confirmed" && a\.editTrip \? \[nutSuaDuaDon\(order\)\] : \[\];/);
  assert.match(don, /const viecDs: HTMLElement\[\] = khachDon && suaKhach && order\.status === "confirmed" \? \[nutSuaDanhSach\(order, khachDon\)\] : \[\];/);
});

test("câu thiếu tên nhận ra được dù đơn mang dấu miễn danh sách hay không; câu khác thì không", () => {
  assert.ok(laCauThieuTen(cauThieuTen(2)) && laCauThieuTen(cauThieuTen(12, true)));
  const chang = { direction: "OUT", dropoffLabel: null, paxOverride: null } as never;
  const cau = canhBaoXacNhan([{ pax: { adult: 2, child: 0, senior: 0, infant: 0 }, unit: "perPax", legs: [chang] }], ["a"]);
  assert.equal(cau.filter(laCauThieuTen).length, 1, JSON.stringify(cau));
});

test("trang đơn: vai không được xem đơn thấy đúng câu và lối ra, không phải «Tải lại đơn»; số khách bấm là gọi", () => {
  assert.match(don, /err\.status === 403 && err\.code === "forbidden"\) \{\n\s*if \(canAccessOrders\(staff!\)\) trangThaiToanTrang\("403", \{ trangCha: \{ nhan: "Đơn hàng", href: TRANG\.donHang\.duong \} \}\);/);
  assert.match(don, /h\("a", \{ href: `tel:\$\{sdt\.replace/);
});

test("màn Tổ chức: không câu nào nói «không còn nợ» — dữ liệu của khối chỉ gồm đơn Trả sau", () => {
  const tc = doc("web/to-chuc.ts");
  assert.doesNotMatch(tc, /không còn nợ|Không có đơn nào còn nợ/);
  assert.doesNotMatch(CAU_TO_CHUC_CHUA_TRA_SAU, /không còn nợ/);
  assert.match(CAU_TO_CHUC_CHUA_TRA_SAU, /«Công nợ với Tour Đảo»/);
  assert.match(CAU_TO_CHUC_HET_DON_TRA_SAU, /đơn Trả sau/);
  assert.match(tc, /if \(!daTai\) \{ replaceChildren\(goc, h\("p", \{ class: "muted" \}, "Không tải được công nợ lúc này\."\)\); return; \}/, "tải lỗi thì nói tải lỗi, không suy ra hết nợ");
});

test("danh sách Đơn hàng: đối tác đọc nhãn ngôi thứ hai, một chữ với trang đơn; chiều ngược giữ nhãn máy chủ", () => {
  assert.ok(doc("public/orders.html").includes(`class="nut don-phieu" data-no="${NHAN_BAN_CON_PHAI_TRA}"`));
  assert.match(doc("web/orders.ts"), /if \(n && phieu && n\.no >= 0\) n\.nhan = phieu\.dataset\.no!;/);
});

test("Hoa hồng đối tác: dải «còn thiếu mức» chỉ cho người cài được mức; khối cấp cho đối tác tự đăng ký vẫn xem được (ADR-0209 Đ2)", () => {
  assert.match(doc("web/hoa-hong.ts"), /if \(can\(staff, "partner\.commission\.write"\)\) veDai\(daiEl, d\);/);
  assert.match(doc("web/cap-dang-ky.ts"), /if \(!can\(nguoiDung, "partner\.commission\.view"\)\) return null;/);
});

test("trang Tôi của tài xế: giấy tờ kể một lần; tên giấy tờ không còn «hạng Hạng»", () => {
  assert.equal(boLapHang("Giấy phép lái xe hạng Hạng D1"), "Giấy phép lái xe hạng D1");
  assert.equal(boLapHang("Căn cước công dân (CCCD)"), "Căn cước công dân (CCCD)");
  assert.match(doc("web/account.ts"), /coMucGiayTo\.then\(\(co\) => co && coPhanTaiXe\(staff\)\)/);
  assert.match(doc("web/ho-so-cua-toi.ts"), /caNhan && !boGiayTo \? dong\("Giấy tờ"/);
});
