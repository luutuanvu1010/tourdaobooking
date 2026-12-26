// HÀNG RÀO «NỐI DÂY» của ADR-0221 lượt 2 (giao diện): công tắc «Đối tác không nhập nơi đón» ở trang Tôi, form Tạo đơn ẩn hết lượt, bảng «Còn vé» có ô «Nơi đón», Chi tiết đơn không hiện chữ tạm.
// Luật thuần (form-dat-ve.ts, chang-form.ts, dong-gap-the.ts, xac-nhan-hien-thi.ts, noi-don-tam.ts) đã có bài cạnh tệp; bài này quét mã nguồn giao diện (đã che chú thích, giữ chuỗi) và đỏ khi một dây bị đứt.
// Giới hạn: canh QUÊN, không canh CỐ Ý; QUÉT MÃ NGUỒN, không kiểm hành vi chạy (cần Chrome thật — kịch bản docs/evidence/2026-11-21-adr-0221/kich-ban/noi-don-doi-tac-smoke.mjs, ngoài `npm test`).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { maskSource } from "../scripts/source-mask-lib.mjs";

const tho = (tep: string): string => readFileSync(fileURLToPath(new URL(`../${tep}`, import.meta.url)), "utf8");
const doc = (tep: string): string => maskSource(tho(tep), { strings: false, comments: true });

test("công tắc ở trang Cài đặt lập đơn (trước ở trang Tôi; dời 30/11/2026): khối riêng, chỉ dựng khi giữ ô settings.ops, đọc và ghi đúng route, chỉ hiện khi máy chủ trả doiDuoc", () => {
  assert.match(tho("public/cai-dat-lap-don.html"), /<section id="noi-don-cai-dat" class="muc-con" aria-labelledby="noi-don-heading" hidden><\/section>/);
  assert.match(doc("web/cai-dat-lap-don.ts"), /if \(can\(staff, "settings\.ops"\)\) void ganCaiDatNoiDon\(byId\("noi-don-cai-dat"\)\);/);
  const ct = doc("web/noi-don-cai-dat.ts");
  assert.match(ct, /const URL = "\/api\/cai-dat\/noi-don-doi-tac";/);
  assert.match(ct, /if \(!s\.doiDuoc\) return;/);
  assert.match(ct, /const body: Api\.NoiDonDoiTacRequest = \{ bat: !s\.bat \};/);
  assert.match(ct, /h\("h3", \{ id: "noi-don-heading" \}, "Đối tác không nhập nơi đón"\)/, "tên công tắc do chủ chọn 21/11");
  assert.doesNotMatch(ct, /innerHTML/);
});

test("form Tạo đơn: chỉ tài khoản dùng form gọn mới hỏi công tắc, lấy apChoToi, đặt cờ TRƯỚC khi dựng thẻ và truyền xuống thẻ dịch vụ", () => {
  const form = doc("web/order-form.ts");
  assert.match(form, /api<Api\.NoiDonDoiTacResponse>\("\/api\/cai-dat\/noi-don-doi-tac"\)\.then\(\(r\) => r\.apChoToi, \(\) => null\)/);
  assert.match(form, /const layNoiDon = formGon \? docCongTacNoiDon\(\) : Promise\.resolve\(null\);/, "người không giữ quyền Đối tác không hỏi ⇒ form không đổi");
  assert.match(form, /khongNhapNoiDon = noiDonMay === true;/);
  // ADR-0258 Đ4: «miễn nơi đón» là CÔNG TẮC (mọi lượt, mọi dịch vụ), KHÔNG còn ghép luật an toàn — luật an toàn `duaDonAnHetLuot` chỉ quyết khối HIỆN gì (ở khối Đưa đón).
  assert.match(form, /const khongCanNoiDon = \(\): boolean => khongNhapNoiDon;/, "miễn nơi đón theo công tắc, không theo hình dạng lượt");
  assert.doesNotMatch(form, /khongNhapNoiDon && duaDonAnHetLuot/, "không ghép lại luật an toàn vào việc miễn nơi đón (dịch vụ hai chiều bị 400 — ADR-0258 ý 3)");
  assert.match(form, /createServiceCard\(\{[\s\S]*?khongNhapNoiDon: \(\) => khongNhapNoiDon,/);
  assert.ok(form.indexOf("khongNhapNoiDon = noiDonMay === true;") < form.indexOf("await loadOrder();"), "cờ đặt trước khi nạp đơn / dựng thẻ");
  // Mọi chỗ form hỏi lỗi của bản nháp đều mang cờ — sót một chỗ thì «Gửi đơn» bị chặn bởi lỗi «chưa có nơi đón» của ô đang ẩn.
  const goi = form.match(/draftIssues\([^)]*\)/g) ?? [];
  assert.ok(goi.length >= 3, `thấy ${goi.length} chỗ gọi draftIssues`);
  for (const g of goi) assert.match(g, /khongCanNoiDon: khongCanNoiDon\(/, `draftIssues thiếu cờ: ${g}`);
  assert.match(form, /theMoKhiNap\(d, orderDate, laSanBay, khongCanNoiDon\(\)\)/);
  assert.match(form, /await hienLaiNoiDonNeuCan\(err\);/, "máy chủ từ chối 400 thì đọc lại công tắc");
});

test("thẻ dịch vụ: cờ đi vào khối Đưa đón, mọi chỗ hỏi lỗi và dòng gập; dòng gập ghi «Đón» khi không còn chữ nào về đưa đón", () => {
  const the = doc("web/service-card.ts");
  assert.match(the, /const khongCanNoiDon = \(\): boolean => o\.khongNhapNoiDon\?\.\(\) === true;/, "ADR-0258 Đ4: miễn nơi đón theo công tắc, mọi lượt");
  assert.match(the, /anHetLuot: \(\) => o\.khongNhapNoiDon\?\.\(\) === true,/);
  assert.match(the, /coLoiChanLuuDangHien\(draft, issuesVisible, khongCanNoiDon\(\)\)/);
  assert.match(the, /dongGapThe\(d, \{[^}]*khongCanNoiDon: khongCan \}\)/);
  assert.match(the, /dg\.don \?\? \(khongCan \? NHAN_LUA_CHON_DON\.DON : null\)/);
  const goi = the.match(/draftIssues\([^)]*\)/g) ?? [];
  assert.ok(goi.length >= 3);
  for (const g of goi) assert.match(g, /khongCanNoiDon: khongCanNoiDon\(\)/, `draftIssues thiếu cờ: ${g}`);
});

test("khối Đưa đón: lớp dd-an-het-luot theo công tắc VÀ luật an toàn; kiểm lỗi lượt mang cờ miễn nơi đón THEO CÔNG TẮC (ADR-0258 Đ4); CSS ẩn cả khung lượt", () => {
  const khoi = doc("web/khoi-dua-don.ts");
  assert.match(khoi, /const anHet = \(\): boolean => o\.che === "form" && o\.anHetLuot\?\.\(\) === true && duaDonAnHetLuot\(legs, o\.ngayDi\(\)\);/);
  assert.match(khoi, /const mienNoiDon = \(\): boolean => o\.che === "form" && o\.anHetLuot\?\.\(\) === true;/, "ADR-0258 Đ4: miễn nơi đón không ghép luật an toàn");
  assert.match(khoi, /root\.classList\.toggle\("dd-an-het-luot", anHetLuot\);/);
  const goi = khoi.match(/\bloiChang\(l, [^;]*;/g) ?? [];
  assert.equal(goi.length, 2, "hai chỗ khối hỏi lỗi lượt (vẽ lại, bấm Lưu)");
  for (const g of goi) assert.match(g, /, mienNoiDon\(\)\);$/, `loiChang thiếu cờ: ${g}`);
  assert.match(khoi, /changNenGon\(l, i \+ 1, o\.soKhach\(\), o\.ngayDi\(\), coOSoHieu\(l, laSanBay\), mienNoiDon\(\)\)/, "lượt chưa có nơi đón (mọi chiều) vẫn gọn khi công tắc áp");
  const css = tho("public/app.css");
  assert.match(css, /\.dd-an-het-luot > \.dd-ghi-tao,\n\.dd-an-het-luot > \.dd-nut,\n\.dd-an-het-luot > \.dd-chang-khung \{ display: none; \}/);
  assert.doesNotMatch(css, /\.dd-an-het-luot[^{]*\.dd-chon-don/, "hai nút Đón / Không đón không bao giờ bị ẩn");
});

test("bảng Còn vé: ô «Nơi đón» cho lượt canNoiDon dùng thành phần chọn nơi của form, gửi noiDon khi có; ADR-0258 Đ2: ô KHÔNG bắt buộc — không chặn tại chỗ, không xử lý 409 thiếu nơi đón", () => {
  const ui = doc("web/xac-nhan-don-ui.ts");
  assert.match(ui, /if \(lx\.canNoiDon\) \{/);
  assert.match(ui, /taoONoiGoiY\(\{/);
  assert.match(ui, /nhanNoiDonLuot\(lx\.nhanChieu, s\.name\)/);
  assert.match(ui, /w\.o\.classList\.add\("vc-input"\)/, "ô gõ 16px");
  assert.match(ui, /if \(noiDon\.length > 0\) than\.noiDon = noiDon;/);
  assert.doesNotMatch(ui, /thieuNoiDonConVe|CAU_THIEU_NOI_DON_LUOT|pickup_place_required|noiDon\.datLoi/, "ADR-0258 Đ2: không còn đường chặn Còn vé vì chưa ghi nơi đón");
});

test("Chi tiết đơn: nhãn nơi đón của lượt đi qua nhanNoiDon; không tệp giao diện nào hiện thẳng pickupLabel của lượt", () => {
  const don = doc("web/order.ts");
  assert.match(don, /laNoiDonTam\(l\) \? canhEl\(nhanNoiDon\(l\.pickupLabel\)\) : h\("span", null, nhanNoiDon\(l\.pickupLabel\)\)/);
  assert.match(don, /doiTac && laNoiDonTam\(l\) \? nhacEl\(CAU_VAN_PHONG_DIEN_NOI_DON\) : null/);
  // Khung gốc (ADR-0222): khối Đưa đón nhận nút đầu khối (câu «sửa trong biểu mẫu đơn» của đơn nháp đã bỏ 26/12/2026 vì trùng nút «Sửa»), tham số cuối vẫn là cờ tài khoản Đối tác.
  assert.match(don, /khoiDuaDonDon\(order, suaChuyen, viecDuaDon, laTaiKhoanDoiTac\(staff!\)\)/, "câu nhắc chỉ cho tài khoản giữ quyền Đối tác");
  assert.equal((don.match(/\.pickupLabel/g) ?? []).length, 2, "web/order.ts chỉ đọc pickupLabel ở đúng dòng đã bọc nhanNoiDon — thêm chỗ mới thì bọc rồi sửa số này");
});
