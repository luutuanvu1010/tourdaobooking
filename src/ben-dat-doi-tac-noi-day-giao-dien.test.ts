// HÀNG RÀO "NỐI DÂY" của giao diện bên đặt là đối tác (sổ đại lý đợt 1, Task 11). Luật thuần (src/shared/phan-doi-tac-hien-thi.ts) và các bài nối với route thật chỉ chứng minh
// RẰNG luật đúng; không ai kiểm được nó có được GỌI. Bài này quét mã nguồn giao diện (đã che chú thích, giữ chuỗi) và đỏ khi một dây bị đứt: ô không còn gắn vào form / bảng đổi
// khách, khối "Phần đối tác" không còn được gắn và nạp ở trang đơn, nhãn "Bên đặt (đối tác)" không còn theo cờ của máy chủ, mã id cố định (kịch bản Chrome dựa vào) bị đổi.
// Giới hạn: canh QUÊN, không canh CỐ Ý; không chứng minh giao diện chạy đúng (cần Chrome thật — chưa chạy ở Task 11).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { maskSource } from "../scripts/source-mask-lib.mjs";

const doc = (tep: string): string => maskSource(readFileSync(fileURLToPath(new URL(`../${tep}`, import.meta.url)), "utf8"), { strings: false, comments: true });

// ADR-0250 lát B (kế hoạch bản 3, Task 7): ô «Đặt qua đối tác» (công tắc «Đơn của») thay bằng MỘT ô «Đối tác *» (web/o-doi-tac.ts) ở form lập đơn và bảng «Đổi khách».
test("ô «Đối tác» có id cố định và nằm ở cả form lập đơn lẫn bảng đổi khách; dòng chỉ đọc của Đối tác giữ id", () => {
  assert.match(doc("web/o-doi-tac.ts"), /id:\s*"o-doi-tac"/, "id #o-doi-tac");
  assert.match(doc("web/o-doi-tac.ts"), /id:\s*"ben-dat-chi-doc"/, "id #ben-dat-chi-doc (dòng chỉ đọc của tài khoản Đối tác)");
  assert.match(doc("web/o-doi-tac.ts"), /\/api\/pricing\/nguoi-huong\?q=/, "ô tìm gọi route tìm đối tác");
  assert.match(doc("web/o-doi-tac.ts"), /sapThanhDoiTac/, "ô hiện dòng «sẽ thành đối tác khi lưu»");
  assert.match(doc("web/o-doi-tac.ts"), /tuDienKhach\(/, "tự điền hai ô khách qua luật thuần");
  assert.match(doc("web/order-form.ts"), /oDoiTac\(\{/, "form lập đơn dựng ô");
  assert.match(doc("web/order-form.ts"), /khoiBenDatForm\(\s*staff,\s*benDatCuaToi\(\)\s*\)/, "form lập đơn hỏi luật thuần xem hiện gì, với bên đặt MÁY CHỦ ép");
  assert.match(doc("web/order-form.ts"), /oDt\.guiDi\(\)/, "form lập đơn gửi bên đặt từ ô «Đối tác»");
  assert.match(doc("web/order-form.ts"), /gopBenDat\(/, "form của Đối tác gửi dòng chỉ đọc / ô tra SĐT qua luật gộp");
  assert.match(doc("web/booker-sheet.ts"), /oDoiTac\(\{/, "bảng đổi khách dựng ô");
  assert.match(doc("web/booker-sheet.ts"), /oDt\.guiDi\(\)/, "bảng đổi khách gửi bên đặt từ ô «Đối tác»");
  assert.match(doc("web/order.ts"), /coDatQuaDoiTac:\s*coODatQuaDoiTac\(staff!\)/, "trang đơn bật ô cho đúng người (cổng của route nguoi-huong)");
  assert.match(doc("web/order.ts"), /xemHoSo:\s*can\(staff!,\s*"party\.view"\)/, "tự điền số chỉ cho người xem được hồ sơ");
});

test("bên đặt máy chủ ép đi từ /api/auth/me vào form, không suy ở giao diện", () => {
  assert.match(doc("web/shell.ts"), /benDatMayChuEp\s*=\s*me\.benDatCuaToi\s*\?\?\s*null/, "shell lấy trường benDatCuaToi của /me");
  assert.match(doc("web/shell.ts"), /export const benDatCuaToi\s*=/, "shell xuất hàm đọc");
});

test("trang đơn: khối \"Phần đối tác\" được gắn (id cố định), nạp sau mỗi lần vẽ lại, và nhãn bên đặt theo cờ của máy chủ", () => {
  const order = doc("web/order.ts");
  assert.match(order, /id:\s*"phan-doi-tac"/, "id #phan-doi-tac");
  assert.match(order, /coXemPhanDoiTac\(staff!,\s*order\)/, "chỉ gắn khối cho người có ô order.terms.view");
  assert.match(order, /initPhanDoiTac\(\s*phanDoiTac,/, "nạp khối");
  assert.match(order, /duocGhiTay\(staff!,\s*order\)/, "cờ ghi tay theo luật thuần");
  assert.match(order, /coXemNguoiBan\(staff!\)/, "cờ xem người bán theo luật thuần");
  assert.match(order, /nhanBenDat\(order\.bookerLaDoiTac\)/, "nhãn bên đặt theo cờ bookerLaDoiTac của DTO đơn");
  // initPhanDoiTac phải nằm SAU replaceChildren(root, …) của render (nếu đứng trước, khối vừa nạp bị vẽ đè): vị trí đầu tiên của lời gọi > vị trí replaceChildren(root…) đầu tiên trong render().
  const batDauRender = order.indexOf("function render(");
  assert.ok(batDauRender >= 0);
  assert.ok(order.indexOf("initPhanDoiTac(phanDoiTac", batDauRender) > order.indexOf("replaceChildren(\n    root,", batDauRender), "lời gọi initPhanDoiTac đứng sau replaceChildren(root…) của render()");
});

test("bảng \"Ghi mức tay\": id cố định, gọi đúng route, tách người xem hoa hồng với người xem người bán", () => {
  const khoi = doc("web/phan-doi-tac.ts");
  assert.match(khoi, /\.id\s*=\s*"ghi-tay-sheet"/, "id #ghi-tay-sheet");
  assert.match(khoi, /\/thuong-mai`/, "đọc GET …/thuong-mai");
  assert.match(khoi, /\/thuong-mai\/\$\{encodeURIComponent\(d\.serviceId\)\}`/, "ghi POST …/thuong-mai/:serviceId");
  assert.match(khoi, /v\.coGhiTay\s*&&\s*v\.xemNguoiBan/, "chỉ gọi /api/pricing/cung-ung khi vừa được ghi tay vừa có supply.terms.view");
  assert.match(khoi, /docThanGhiTay\(/, "thân gửi do luật thuần dựng (đã có bài nối với route)");
  assert.match(khoi, /status\s*===\s*404/, "404 ⇒ ẩn khối lặng lẽ");
});

// Task 14, nợ (e) (T11 M5): nhánh LỖI của khối «Phần đối tác» (chưa biết người xem là văn phòng hay Đối tác) dùng tiêu đề trung tính TIEU_DE_LOI, không phải «Phần đối tác». Tiêu đề khi CÓ dữ liệu không đổi.
test("khối \"Phần đối tác\": nhánh lỗi dùng tiêu đề trung tính; nhánh có dữ liệu giữ tiêu đề riêng của từng dạng", () => {
  const khoi = doc("web/phan-doi-tac.ts");
  const veLoi = /function veLoi\(message: string\): void \{([\s\S]*?)\n  \}\n/.exec(khoi)?.[1] ?? "";
  assert.ok(veLoi.length > 0, "tìm thấy hàm veLoi");
  // Khung gốc (ADR-0222, 21/11/2026): tên khối nằm trong đầu khối — `dauKhoi(ten)` dựng `<header class="khoi-dau"><h2>ten</h2></header>`. Điều bài này canh không đổi:
  // nhánh nào dùng tiêu đề nào.
  assert.match(khoi, /const dauKhoi = \(ten: string\): HTMLElement => h\("header", \{ class: "khoi-dau" \}, h\("h2", null, ten\)\);/, "tiêu đề khối vẫn là h2");
  assert.match(veLoi, /dauKhoi\(TIEU_DE_LOI\)/, "veLoi dùng TIEU_DE_LOI");
  assert.doesNotMatch(veLoi, /TIEU_DE_VAN_PHONG|TIEU_DE_DOI_TAC/, "veLoi không gán dạng nào cho người xem");
  assert.match(khoi, /dauKhoi\(TIEU_DE_VAN_PHONG\)/, "dạng văn phòng giữ tiêu đề cũ");
  assert.match(khoi, /dauKhoi\(TIEU_DE_DOI_TAC\)/, "dạng Đối tác giữ tiêu đề cũ");
});

test("bảng «Đổi khách»: ô «Đối tác» đứng đầu, rồi hai ô khách nhãn nổi theo luật thuần; người không có ô giữ ô tra hồ sơ", () => {
  const bang = doc("web/booker-sheet.ts");
  assert.match(bang, /oNhanNoi\(\s*nhanTenKhach\(/, "ô tên khách: nhãn nổi, chữ từ luật thuần");
  assert.match(bang, /oNhanNoi\(\s*nhanSdtKhach\(/, "ô SĐT khách: nhãn nổi, chữ từ luật thuần");
  assert.doesNotMatch(bang, /"Khách lẻ"|"Qua đối tác"|"Đơn của"/, "không còn công tắc «Đơn của»");
  const than = /h\(\s*"div",\s*\{\s*class:\s*"sheet-body"\s*\},([\s\S]*?)\n\s*\),\n/.exec(bang)?.[1] ?? "";
  const viTri = ["oDt?.root", "oTen", "oSdt", "picker?.root"].map((x) => than.indexOf(x));
  assert.ok(viTri.every((v) => v >= 0) && viTri.every((v, i) => i === 0 || v > (viTri[i - 1] ?? -1)), `thứ tự thân bảng: ${JSON.stringify(viTri)}`);
});

test("nhãn tên / SĐT khách ở form lập đơn đi qua luật thuần theo việc đã chọn đối tác", () => {
  const form = doc("web/order-form.ts");
  assert.match(form, /nhanTenKhach\(/);
  assert.match(form, /nhanSdtKhach\(/);
  const html = readFileSync(fileURLToPath(new URL("../public/order-form.html", import.meta.url)), "utf8");
  assert.match(html, /Tên khách đi tour \*/);
  assert.match(html, /id="use-mine"[^>]*>Điền thông tin của tôi</);
  // ADR-0250 lát B: nút «Điền thông tin đối tác» (N5) bỏ — chọn đối tác là tự điền (web/o-doi-tac.ts gọi hồ sơ đối tác cho người có party.view).
  assert.doesNotMatch(html, /id="use-partner"|Điền thông tin đối tác/);
  assert.match(doc("web/o-doi-tac.ts"), /\/api\/parties\/\$\{encodeURIComponent\(c\.partyId\)\}/, "chọn đối tác gọi đúng hồ sơ đối tác đã chọn");
  assert.match(html, /Áp cho mọi dịch vụ trong đơn/);
  assert.match(html, />Khách hàng</);
  // Việc 9 (nợ T3): trước đây một điều kiện HOẶC (`/Email, ghi chú|id="don-cua-slot"/` trên HTML) gần như luôn đúng — chữ «Email, ghi chú» không hề ở HTML (nút gập dựng trong
  // web/order-form.ts), nên vế đó chưa bao giờ được kiểm. Tách thành hai khẳng định, mỗi cái đọc đúng tệp chứa nó.
  assert.match(html, /id="don-cua-slot"/, "chỗ gắn ô «Đối tác» ở hàng đầu khối Khách hàng");
  assert.match(form, /taoKhoiGap\(\{\s*ma:\s*"khach",\s*nhan:\s*"Email, ghi chú"/, "nút gập «Email, ghi chú» của khối khách (dựng trong form)");
});
