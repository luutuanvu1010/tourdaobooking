// ADR-0238 Đ1, Đ6, «Tên gọi» (kế hoạch 2026-12-01 Phần 1, Task 7): giao diện nút «Xoá», trang «Dữ liệu đã xoá» (tên cũ «Thùng rác», ADR-0240 Đ4), nút «Khôi phục».
// Phần 1 chạy hàm thuần của bảng mục trên ĐỦ 4096 tập quyền; phần 2 quét mã nguồn giao diện (đã che chú thích, giữ chuỗi) và đỏ khi một dây bị đứt.
// Giới hạn: phần quét canh QUÊN, không canh CỐ Ý, không kiểm hành vi chạy — hành vi thật ở kịch bản Chrome docs/evidence/2026-12-01-thung-rac/kich-ban/thung-rac-smoke.mjs (ngoài `npm test`).
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { maskSource } from "../scripts/source-mask-lib.mjs";
import { PERMISSION_CODES, can, type PermissionHolder } from "./shared/permissions.ts";
import { TRANG, coHien, moTrang, thanhBen } from "./shared/muc-giao-dien.ts";
import { GOI_CHINH } from "./shared/muc-giao-dien-goi.ts";
import { PAGES, PRECACHE } from "./shared/sw-policy.ts";

const tho = (tep: string): string => readFileSync(fileURLToPath(new URL(`../${tep}`, import.meta.url)), "utf8");
const doc = (tep: string): string => maskSource(tho(tep), { strings: false, comments: true });
const nguoi = (m: number): PermissionHolder => ({ id: `tap-${m}`, permissions: PERMISSION_CODES.filter((_, i) => m & (1 << i)) });

test("mục «Dữ liệu đã xoá»: hiện ở thanh bên (Thiết lập › Tài khoản & an toàn, cạnh «Nhật ký») ĐÚNG khi có ô order.purge (Toàn quyền, Quản trị — ADR-0288 Đ1), và trang tự mở cho đúng người đó — 4096 tập", () => {
  assert.equal(TRANG.thungRac.duong, "/thung-rac");
  let hien = 0;
  for (let m = 0; m < 1 << PERMISSION_CODES.length; m++) {
    const s = nguoi(m);
    const duoc = can(s, "order.purge");
    assert.equal(duoc, s.permissions.includes("SUPER_ADMIN") || s.permissions.includes("ADMIN"));
    const muc = thanhBen({ staff: s }, "/").flatMap((g) => g.muc).find((x) => x.trang === "thungRac");
    assert.equal(muc !== undefined, duoc, s.permissions.join("+"));
    assert.equal(moTrang("thungRac", s), duoc, `moTrang ${s.permissions.join("+")}`);
    if (muc) {
      hien++;
      assert.equal(muc.nhan, "Dữ liệu đã xoá");
      assert.equal(muc.nhomGap?.nhan, "Tài khoản & an toàn");
      assert.equal(muc.href, "/thung-rac");
    }
  }
  assert.ok(hien > 0 && hien < 1 << PERMISSION_CODES.length, "chống bài rỗng: có tập thấy và tập không thấy");
  assert.ok(!coHien({ trang: "thungRac", nhan: "Dữ liệu đã xoá" }, { khungNho: { admin: true, seesAll: true, office: true, canCreate: true } }), "khung tạm không vẽ (không suy được từ bốn cờ)");
});

test("trang /thung-rac: có trong PAGES, PRECACHE (trang + gói js), build:web, đo khung (kèm số giây), đường gọi chính là route «Dữ liệu đã xoá» của máy chủ", () => {
  assert.ok(PAGES.includes("/thung-rac"));
  assert.ok(PRECACHE.includes("/thung-rac") && PRECACHE.includes("/js/thung-rac.js"));
  const kichBan = (JSON.parse(tho("package.json")) as { scripts: Record<string, string> }).scripts["build:web"]!;
  assert.match(kichBan.split("&&").find((c) => c.includes("esbuild web/login.ts"))!, /\sweb\/thung-rac\.ts\s/);
  assert.equal(GOI_CHINH.thungRac, "GET /api/orders/thung-rac");
  assert.match(tho("scripts/giao-dien/do-khung-ci.mjs"), /\{ khoa: "thung-rac", trang: "\/thung-rac", bo: "SUPER_ADMIN" \}/);
  const giay = (JSON.parse(tho("scripts/giao-dien/thoi-gian-khung.json")) as Record<string, number>)["thung-rac"];
  assert.ok(typeof giay === "number" && giay > 0, "thiếu số giây của màn mới ⇒ một mảnh đo trên GitHub dồn màn rồi treo");
  assert.ok(existsSync(fileURLToPath(new URL("../public/thung-rac.html", import.meta.url))));
  const html = tho("public/thung-rac.html");
  assert.match(html, /<meta name="apple-mobile-web-app-capable" content="yes">/);
  assert.match(html, /<title>Dữ liệu đã xoá — Island Booking System<\/title>/);
  assert.match(html, /data-khung-goc="danh-sach"/);
});

test("web/thung-rac.ts: chốt chặn trình duyệt là CHÍNH hàm của bảng mục; đọc đúng route; «Khôi phục» qua hàm dùng chung; khối «Người giữ Quyền xoá» đã chuyển sang Quản lý tài khoản (ADR-0240 Đ4)", () => {
  const src = doc("web/thung-rac.ts");
  assert.match(src, /if \(!moTrang\("thungRac", staff\)\)/);
  assert.match(src, /api<Api\.ThungRacDonResponse>\("\/api\/orders\/thung-rac"\)/);
  assert.match(src, /\/api\/orders\/\$\{encodeURIComponent\([a-z.]+\)\}\/khoi-phuc/);
  assert.match(src, /hopCoLyDo\(/);
  assert.doesNotMatch(src, /"\/api\/staff"|DATA_TRASH/, "khối «Người giữ Quyền xoá» không còn ở trang này");
  const qx = doc("web/quyen-xoa-vai-tro.ts");
  assert.match(qx, /s\.quyenXoaNguon !== null/, "khối «Người giữ Quyền xoá» lọc theo nguồn máy chủ trả (không tự suy từ mã quyền)");
  assert.match(qx, /"\/api\/staff\/quyen-xoa-theo-vai"/);
  assert.match(doc("web/staff.ts"), /dungKhoiQuyenXoa\(/);
  assert.doesNotMatch(src, /innerHTML/);
});

test("web/hop-ly-do.ts (UI-1): biểu tượng cảnh báo chỉ vẽ khi hộp nguy hiểm; mọi nơi gọi `nguyHiem: false` là hộp «Khôi phục» (việc lành)", () => {
  const src = doc("web/hop-ly-do.ts");
  assert.match(src, /o\.nguyHiem === false \? \[\] : \[h\("div", \{ class: "sheet-canh-bao" \}, icon\("alertCircle", 24\)\)\]/, "biểu tượng cảnh báo có điều kiện theo nguyHiem");
  assert.doesNotMatch(src, /body: \[h\("div", \{ class: "sheet-canh-bao" \}/, "không vẽ biểu tượng vô điều kiện trong thân hộp");
  assert.match(src, /body: \[\.\.\.bieuTuongCanhBao,/);
  let soNoi = 0;
  for (const tep of ["web/order.ts", "web/parties.ts", "web/thung-rac.ts", "web/staff.ts", "web/xoa-cau-hinh.ts"]) {
    const nguon = doc(tep);
    for (const m of nguon.matchAll(/hopCoLyDo\(\{([\s\S]*?)\n\s*gui: /g)) {
      if (!/nguyHiem: false/.test(m[1]!)) continue;
      soNoi++;
      assert.match(m[1]!, /nhanNguyHiem: "Khôi phục"/, `${tep}: hộp không nguy hiểm phải là «Khôi phục»`);
    }
  }
  assert.equal(soNoi, 3, "ba nơi gọi hopCoLyDo với nguyHiem: false (đơn, hồ sơ, trang Dữ liệu đã xoá dùng chung cho tài khoản và bốn loại cấu hình)");
});

test("web/hop-ly-do.ts: dựng trên moBangTruot, kiểm lý do bằng CHÍNH kiemLyDoXoa của máy chủ, ô gõ có nhãn, không confirm()/alert()", () => {
  const src = doc("web/hop-ly-do.ts");
  assert.match(src, /export function hopCoLyDo\(/);
  assert.match(src, /moBangTruot\(/);
  assert.match(src, /kiemLyDoXoa\(/);
  assert.match(src, /class: "o"/, "ô gõ dùng lớp .o (16px — chống phóng to trên iPhone)");
  assert.doesNotMatch(src, /innerHTML|\bconfirm\(|\balert\(/);
  assert.doesNotMatch(doc("web/ve-kho-huy.ts"), /hop-ly-do/, "không đổi hộp huỷ của Kho vé");
});

test("hộp «Xoá» gọn (chủ 3/12): đúng MỘT câu hỏi chung CAU_HOI_XOA, không câu giải thích Thùng rác / đường dẫn; ô lý do không bắt buộc, tiêu điểm ở nút «Thôi»; «Khôi phục» vẫn bắt buộc", () => {
  const src = doc("web/order.ts");
  const hop = src.slice(src.indexOf("tieuDe: `Xoá đơn ${order.orderCode}?`"), src.indexOf("function daiThungRac"));
  // Ngoại lệ có tên (chủ 08/12 chọn «Xóa lẻ tự bỏ lượt» — cách 1 AI trình bày gồm hộp báo trước việc máy huỷ đơn, bỏ lượt quét; đặc tả 2026-12-08-xem-tung-ve-cua-don §8):
  // CHỈ người có ô xoá nhiều, đơn không phải nháp, hộp thêm hai câu CAU_HUY_TRUOC_KHI_XOA_LE. Mọi người khác vẫn đúng một câu.
  assert.match(hop, /hauQua: tuHuy && order\.status !== "draft" \? \[CAU_HOI_XOA, \.\.\.CAU_HUY_TRUOC_KHI_XOA_LE\] : \[CAU_HOI_XOA\],/);
  assert.match(src, /const tuHuy = can\(staff!, "data\.trash\.bulk"\);/);
  assert.match(hop, /batBuocLyDo: false,/);
  assert.match(hop, /nhanLyDo: "Lý do xoá \(không bắt buộc, không ghi số điện thoại\)"/);
  for (const cu of ["biến khỏi mọi màn hình", "sẽ hết hiệu lực cho tới khi đơn được khôi phục"]) assert.ok(!src.includes(cu), `còn câu cũ: ${cu}`);
  const khoiPhuc = src.slice(src.indexOf("function daiThungRac"));
  assert.match(khoiPhuc, /nhanLyDo: "Lý do khôi phục \(bắt buộc, không ghi số điện thoại\)"/);
  const lyDo = doc("web/hop-ly-do.ts");
  assert.match(lyDo, /batBuoc \? kiemLyDoXoa\(oLyDo\.value\) : kiemLyDoTuyChon\(oLyDo\.value\)/);
  assert.match(lyDo, /\(batBuoc \? oLyDo : giu\)\.focus\(\)/);
});

test("web/order.ts: nút «Xoá» hỏi CHÍNH quyenXoaDon; 410 → trạng thái toàn trang «da-xoa»; đơn ở Thùng rác: dải + «Khôi phục» (ô data.restore), không mời sửa đơn", () => {
  const src = doc("web/order.ts");
  assert.match(src, /quyenXoaDon\(staff!/);
  assert.match(src, /trangThaiToanTrang\("da-xoa"/);
  assert.match(src, /\.status === 410/);
  assert.match(src, /\/api\/orders\/\$\{encodeURIComponent\(order\.id\)\}\/xoa/);
  assert.match(src, /\/api\/orders\/\$\{encodeURIComponent\(order\.id\)\}\/khoi-phuc/);
  assert.match(src, /can\(staff!, "data\.restore"\)/);
  assert.match(src, /render\(order, history, canModify && !daXoaDon, handler\)/, "đơn ở Thùng rác: máy chủ vẫn trả canModify cho Toàn quyền — trang không mời sửa");
  const tt = doc("web/trang-thai-he-thong.ts");
  assert.match(tt, /"da-xoa"/);
  assert.match(tt, /CAU_DA_XOA/);
  // Vòng sửa 1 (điều phối 1/12, C8-1): «Phần đối tác» (phần tiền) vẫn hiện trên đơn ở Thùng rác, CHỈ ĐỌC — không «Ghi mức tay», «Chụp bù».
  assert.match(src, /coXemPhanDoiTac\(staff!, order\) \? h\("section", \{ class: "khoi pdt", id: "phan-doi-tac"/);
  assert.match(src, /coGhiTay: duocGhiTay\(staff!, order\) && !daXoaDon/);
});

test("vòng sửa 1: biểu mẫu sửa đơn — 410 ⇒ cả trang «Dữ liệu này đã bị xoá» (không biểu mẫu); đơn ở Thùng rác (Toàn quyền, `daXoa`) ⇒ khuôn «không sửa được» qua hàm thuần; mở màn sửa tài khoản từ ?id= một lần", () => {
  const form = doc("web/order-form.ts");
  assert.match(form, /if \(err instanceof ApiError && err\.status === 410\) return khoaToanTrang\(\{ trangCha: \{ nhan: "Đơn hàng", href: TRANG\.donHang\.duong \} \}, "da-xoa"\);/);
  assert.match(form, /const khongSua = lyDoKhongSuaBieuMau\(\{ canModify, status: order\.status, daXoa \}\);\s*if \(khongSua\) return khongSuaDuoc\(order\.id, khongSua\);/);
  assert.match(doc("web/staff.ts"), /url\.searchParams\.delete\("id"\);\s*url\.searchParams\.delete\("hoSo"\);\s*history\.replaceState\(/, "tải lại trang Quản lý tài khoản không tự mở lại màn sửa: bỏ CẢ `id` lẫn `hoSo` khỏi địa chỉ");
});

// ---- ADR-0238 Phần 2 (Task 7 Bước 1): «Xoá» tài khoản, hồ sơ; khối «Hồ sơ», «Tài khoản» và lọc theo loại ở trang «Dữ liệu đã xoá» -------------------------------------------
/** Đoạn của hộp «Xoá» theo lời chủ 3/12: chỉ câu CAU_HOI_XOA, lý do không bắt buộc, cùng nhãn ô với hộp xoá đơn. */
const HOP_XOA_GON = /hauQua: \[CAU_HOI_XOA\],\s*nhanLyDo: "Lý do xoá \(không bắt buộc, không ghi số điện thoại\)",\s*batBuocLyDo: false,\s*nhanNguyHiem: "Xoá",/;

test("web/staff.ts: nút «Xoá» tài khoản — MỘT hàm dựng cho cả hàng bảng và thẻ, hiện theo CHÍNH quyenXoaTaiKhoan của máy chủ, hộp gọn, gọi đúng route", () => {
  const src = doc("web/staff.ts");
  assert.match(src, /function nutXoaTaiKhoan\(s: Api\.StaffListRowDto\): HTMLButtonElement \| null \{/);
  assert.match(src, /if \(!quyenXoaTaiKhoan\(me, \{ id: s\.id, permissions: s\.permissions \}\)\.duoc\) return null;/, "ẩn / hiện bằng chính hàm quyền dùng chung, không tự suy luật");
  const hang = src.slice(src.indexOf("function row("), src.indexOf("function card("));
  const the = src.slice(src.indexOf("function card("), src.indexOf("async function openEdit("));
  assert.match(hang, /nutXoaTaiKhoan\(s\)/, "hàng bảng dùng hàm chung");
  assert.match(the, /nutXoaTaiKhoan\(s\)/, "thẻ điện thoại dùng hàm chung");
  assert.equal(src.split("/xoa`").length - 1, 1, "một chỗ gọi lệnh Xoá duy nhất");
  assert.match(src, /api\(`\/api\/staff\/\$\{encodeURIComponent\(s\.id\)\}\/xoa`, \{ method: "POST", body: \{ lyDo \} \}\)/);
  const hop = src.slice(src.indexOf("function nutXoaTaiKhoan("));
  assert.match(hop, HOP_XOA_GON);
  assert.match(hop, /"data-cap": "nguy-hiem"/);
});

test("web/parties.ts: nút «Xoá» hồ sơ cạnh «Gộp vào hồ sơ khác…» theo CHÍNH quyenXoaHoSo (qua cachXoaHoSo); hồ sơ gắn tài khoản ⇒ lối sang Quản lý tài khoản", () => {
  const src = doc("web/parties.ts");
  assert.match(src, /cachXoaHoSo\(me, \{ ganTaiKhoan: p\.accountLinked, congTyChu: laChu, daGop \}\)/);
  assert.match(src, /api\(`\/api\/parties\/\$\{encodeURIComponent\(p\.id\)\}\/xoa`, \{ method: "POST", body: \{ lyDo \} \}\)/);
  assert.match(src.slice(src.indexOf("function nutXoaHoSo(")), HOP_XOA_GON);
  assert.match(src, /const sangTaiKhoan = `\/staff\?hoSo=\$\{encodeURIComponent\(p\.id\)\}`;/, "lối sang màn tài khoản mở đúng tài khoản gắn hồ sơ");
  assert.match(src, /cach === "sang-tai-khoan"\) return h\("a", \{[^}]*href: sangTaiKhoan/, "đường dẫn chỉ dùng khi cách xoá là «sang-tai-khoan»");
  assert.match(src, /thanhNut\(null, nutGop, nutXoa, button\("Đóng"/, "đứng cạnh «Gộp vào hồ sơ khác…»");
});

test("web/thung-rac.ts: khối «Hồ sơ», «Tài khoản» đọc đúng route; «Khôi phục» bắt buộc lý do ở cả ba khối; lý do NULL ⇒ «Không nêu lý do»; lọc theo loại qua hàm thuần", () => {
  const src = doc("web/thung-rac.ts");
  assert.match(src, /api<Api\.ThungRacHoSoResponse>\("\/api\/parties\/thung-rac"\)/);
  assert.match(src, /api<Api\.ThungRacTaiKhoanResponse>\("\/api\/staff\/thung-rac"\)/);
  assert.match(src, /\/api\/parties\/\$\{encodeURIComponent\(x\.id\)\}\/khoi-phuc/);
  assert.match(src, /\/api\/staff\/\$\{encodeURIComponent\(x\.id\)\}\/khoi-phuc/);
  assert.equal(src.split('nhanLyDo: "Lý do khôi phục (bắt buộc, không ghi số điện thoại)"').length - 1, 1, "một hộp Khôi phục dùng chung, nhãn ô bắt buộc");
  assert.equal(src.split("nutKhoiPhuc(").length - 1, 15, "hàm dựng nút Khôi phục + mười bốn hàm dựng dòng gọi nó: mười hai loại cũ, chuyến xe, và MỘT hàm chung cho bốn loại tra cứu của ADR-0267 bản một (điểm đến, khu vực, nhóm, đặc điểm) — (ADR-0264 Đ2 thêm phiếu đăng ký (Phần 3 thêm bốn khối cấu hình; ADR-0247 thêm xe, giấy tờ xe, giấy tờ của hồ sơ, địa điểm)");
  assert.doesNotMatch(src, /batBuocLyDo: false/, "Khôi phục luôn bắt buộc lý do (kiemLyDoXoa)");
  assert.match(src, /chuLyDoDaXoa\(x\.lyDo\)/);
  assert.match(src, /nhanKieuHoSo\(x\.loai\)/);
  assert.match(src, /nutLocDaXoa\(/);
  assert.match(src, /hienKhoiDaXoa\(/);
  const html = tho("public/thung-rac.html");
  for (const id of ["tr-don", "tr-ho-so", "tr-tai-khoan", "tr-dich-vu", "tr-loai-doi-tac", "tr-cap", "tr-muc", "tr-xe", "tr-giay-to-xe", "tr-giay-to-ho-so", "tr-dia-diem", "tr-phieu-dang-ky", "tr-chuyen-xe", "tr-diem-den", "tr-khu-vuc", "tr-nhom-dich-vu", "tr-dac-diem"]) {
    assert.match(html, new RegExp(`<section id="${id}" class="khoi" data-kieu="bang"`));
  }
  assert.equal((html.match(/<section id="tr-[a-z-]+" class="khoi" data-kieu="bang"/g) ?? []).length, 17, "đúng mười bảy khối — bằng số loại của LOAI_DA_XOA (ADR-0267 bản một thêm năm)");
  assert.match(html, /<div id="tr-loc" class="thanh-loc" role="group" aria-label="Lọc theo loại"/);
  assert.match(html, /<a class="nut" data-cap="phu" href="\/staff#quyen-xoa">Quyền xoá theo vai trò<\/a>/, "giữ chữ nút lối sang của ADR-0240 (hết tràn ngang ở 360)");
});

test("hộp có ô lý do: câu lỗi nhiều dòng (409 «còn vướng» nối các điều bằng xuống dòng) hiện đủ từng dòng", () => {
  assert.match(doc("web/hop-ly-do.ts"), /h\("p", \{ class: "alert hop-ly-do-loi", role: "alert", hidden: true \}\)/);
  assert.match(tho("public/app.css"), /\.hop-ly-do-loi \{ white-space: pre-line; \}/);
});

// Sửa sau đánh giá giao diện 5/12/2026 (ADR-0238 Phần 2): mỗi sửa một bài canh QUÊN (quét mã nguồn), không kiểm hành vi chạy — hành vi ở kịch bản Chrome thung-rac-ho-so-smoke.mjs.
test("hồ sơ đã xoá: mục «Giấy tờ» ghi đúng lý do chỉ xem, khối «Người liên hệ, tài xế» ẩn khi trống", () => {
  const src = tho("web/parties.ts");
  assert.match(src, /veGiayTo\(giayTo, daXoa \? \{ \.\.\.p, editable: false \} : p, daXoa\)/);
  assert.match(src, /daXoa \? "Hồ sơ này đã bị xoá: chỉ xem\."/);
  assert.match(src, /daXoa && relRows\.length === 0\s*\?\s*null\s*:\s*khoi\(\s*\{ tieuDe: "Người liên hệ, tài xế"/);
  assert.match(tho("src/shared/bang-tham-chieu-khai-niem.ts"), /Hồ sơ này đã bị xoá: chỉ xem\./, "câu mới phải có trong bảng tham chiếu");
});

test("trang «Dữ liệu đã xoá»: khối rỗng gọn khi trang còn dữ liệu; dòng điện thoại đưa nút xuống dưới", () => {
  const src = doc("web/thung-rac.ts");
  assert.match(src, /toggleAttribute\("data-gon", conDuLieu && dem\[l\] === 0\)/);
  const css = tho("public/app.css");
  assert.match(css, /\.khoi\[data-gon\] \.trang-thai\[data-loai="rong"\] > \.vong \{ display: none; \}/);
  assert.equal((src.match(/"data-nut-xuong": ""/g) ?? []).length, 14, "mọi hàm dựng dòng đều đánh dấu nút xuống dưới: mười hai loại cũ, chuyến xe, và một hàm chung cho bốn loại tra cứu của ADR-0267 bản một");
  assert.match(css, /\.ds-dong > \.dong\[data-nut-xuong\] > \.dong-chu \{ flex-basis: 100%; \}/);
  assert.match(css, /@container khoi \(min-width: 560px\) \{ body\[data-khung-goc\] \.ds-dong > \.dong\[data-nut-xuong\] > \.dong-chu \{ flex-basis: var\(--kg-cot-dai\); \}/);
});

// Ô nút cuối dòng KHÔNG đặt bề rộng tối thiểu: luật «hai cột chuẩn từ khối 800» (f96943e6a, 92f9ade65) đẩy bảng /staff và /sessions thò ra ngoài khối ở
// cửa sổ 860–1180 — lượt kiểm GitHub 47465670412 (đo khung gốc mảnh 2, 3) đỏ khi nhập. Trả về luật của bản chính; nút lẻ hàng ba ở /staff là việc riêng.
test("bảng danh sách: ô nút cuối dòng không có bề rộng tối thiểu (bảng không thò ra ngoài khối ở khối 800–1039)", () => {
  const css = tho("public/app.css");
  assert.doesNotMatch(css, /\.bang td > \.hang\[data-mot-hang\] \{[^}]*min-width/);
  assert.match(css, /@container khoi \(min-width: 1040px\) \{ body\[data-khung-goc="danh-sach"\] \.bang td > \.hang\[data-mot-hang\] \{ flex-wrap: nowrap; \} \}/);
});

// ---- ADR-0238 Phần 3 (Task 5a Bước 1): nút «Xoá» của bốn loại cấu hình — canh QUÊN (quét mã nguồn), hành vi ở kịch bản Chrome thung-rac-cau-hinh-smoke.mjs -----------------------------
test("Phần 3: hộp «Xoá» cấu hình — MỘT hàm (web/xoa-cau-hinh.ts) dựng trên hopCoLyDo, hộp gọn theo lời chủ 3/12; mọi trang cấu hình gọi hàm đó, không tự dựng hộp thứ hai", () => {
  const src = doc("web/xoa-cau-hinh.ts");
  assert.match(src, /export function hopXoaCauHinh\(/);
  assert.match(src, HOP_XOA_GON);
  assert.match(src, /api\(o\.duong, \{ method: "POST", body: \{ lyDo \} \}\)/);
  assert.doesNotMatch(src, /innerHTML/);
  for (const tep of ["web/catalog.ts", "web/catalog-kiem-ve.ts", "web/hoa-hong-loai.ts", "web/hoa-hong-cap.ts"]) {
    const s = doc(tep);
    assert.match(s, /hopXoaCauHinh\(\{/, `${tep} gọi hộp chung`);
    assert.doesNotMatch(s, /CAU_HOI_XOA|batBuocLyDo/, `${tep} không tự dựng hộp «Xoá»`);
  }
});

test("Phần 3 + ADR-0242 Đ3.1: «Xoá» dịch vụ — hiện THẲNG trên dòng (không trong «⋯») ở màn của Quản trị và màn hẹp (Quản lý bán hàng), theo CHÍNH coNutXoaDichVu (chỉ quyenXoaDichVu, không còn đòi ngừng bán); gọi đúng route", () => {
  const src = doc("web/catalog.ts");
  assert.match(src, /if \(coNutXoaDichVu\(staff\)\) \{\s*xoa = btn\("Xoá", /, "dòng dịch vụ: theo hàm quyền chung, không theo it.hidden");
  assert.match(src, /h\("div", \{ class: "hh-viec" \}, sua, xoa, mo\)/, "«Xoá» đứng thẳng trên dòng cạnh «Sửa», không trong bảng «⋯»");
  assert.doesNotMatch(src.slice(src.indexOf("function viecDong"), src.indexOf("function viecDong") + 1500).split("]);")[0], /btn\("Xoá"/, "«Xoá» không nằm trong danh sách của bảng «⋯»");
  assert.match(src, /duong: `\/api\/catalog\/\$\{encodeURIComponent\(it\.code\)\}\/xoa`/);
  assert.match(src, /xoa: \(\) => coNutXoaDichVu\(staff\)/, "màn hẹp nhận CHÍNH hàm chung");
  const hep = doc("web/catalog-kiem-ve.ts");
  assert.match(hep, /quyenMan\.xoa\(\)/);
  assert.match(hep, /viec,\s*nutXoa,/, "màn hẹp: «Xoá» đứng thẳng trên dòng, ngoài bảng «⋯»");
  assert.match(hep, /duong: `\/api\/catalog\/\$\{encodeURIComponent\(d\.ma\)\}\/xoa`/);
});

test("Phần 3: «Xoá» vai trò, cấp độ đại lý, mức hoa hồng — hiện theo CHÍNH hàm chung (coNutXoaLoai, coNutXoaCap, viecDongMuc với quyenXoaCauHinhHoaHong); gọi đúng route; nạp lại trang", () => {
  const loai = doc("web/hoa-hong-loai.ts");
  assert.match(loai, /if \(coNutXoaLoai\(d\.nguoiDung, loai\)\)/);
  assert.match(loai, /duong: `\/api\/pricing\/loai-doi-tac\/\$\{encodeURIComponent\(loai\.code\)\}\/xoa`/);
  const cap = doc("web/hoa-hong-cap.ts");
  assert.match(cap, /if \(coNutXoaCap\(d\.nguoiDung, m\)\)/);
  assert.match(cap, /duong: `\/api\/pricing\/muc-ta\/\$\{encodeURIComponent\(m\.code\)\}\/xoa`/);
  assert.match(cap, /duong: `\/api\/pricing\/hoa-hong\/\$\{encodeURIComponent\(r\.id\)\}\/xoa`/);
  assert.equal((cap.match(/xoa: quyenXoaCauHinhHoaHong\(d\.nguoiDung\)\.duoc/g) ?? []).length, 2, "bảng dòng mức và danh sách dòng (thay bảng) cùng truyền cờ «Xoá»");
  assert.equal((cap.match(/XOA: \(nutMo\) => xoaMuc\(r, ten, mo, nutMo, d\.nguoiDung\)/g) ?? []).length, 2, "hai nơi dựng dòng mức cùng gắn việc «Xoá», chuyển nút mở và người bấm (nút «Mở …» khi vướng — đặc tả 2026-12-08) xuống hộp");
  assert.doesNotMatch(cap.slice(cap.indexOf("function veMaTran("), cap.indexOf("function veChonCap(")), /xoa:/, "bảng nhập (ô ma trận) không có «Xoá» — chỉ dòng đang và sắp áp");
  for (const tep of ["web/hoa-hong-loai.ts", "web/hoa-hong-cap.ts"]) assert.match(doc(tep), /sauKhiXoa: \(\) => mo\.napLai\(\)/, `${tep}: xoá xong nạp lại trang`);
  assert.match(doc("web/hoa-hong-hop.ts"), /napLai: \(\) => ctx\.napLai\(\)/);
});

test("Đặc tả 2026-12-08-nut-xoa-va-chi-dan-khi-vuong: mọi hộp Xoá lẻ trả lỗi qua loiXoaCoChiDan với người bấm; hộp dùng chung dựng khối chỉ dẫn", () => {
  assert.match(doc("web/xoa-cau-hinh.ts"), /return loiXoaCoChiDan\(err, o\.nguoi\);/);
  assert.match(doc("web/parties.ts"), /return loiXoaCoChiDan\(err, me\);/);
  assert.match(doc("web/staff.ts"), /return loiXoaCoChiDan\(err, me\);/);
  assert.match(doc("web/order.ts"), /const kq = loiXoaCoChiDan\(err, staff!, ngay \? `\?ngay=\$\{ngay\}` : ""\);/);
  // web/catalog.ts: hai hộp — dịch vụ, và nhóm dịch vụ (ADR-0267 bản một).
  for (const [tep, n] of [["web/catalog.ts", 2], ["web/catalog-kiem-ve.ts", 1], ["web/hoa-hong-loai.ts", 1], ["web/hoa-hong-cap.ts", 2]] as const) {
    assert.equal((doc(tep).match(/hopXoaCauHinh\(\{/g) ?? []).length, n, `${tep}: số hộp Xoá cấu hình`);
  }
  const hop = doc("web/hop-ly-do.ts");
  assert.match(hop, /chiDan\.replaceChildren\(dungChiDan\(cau\.dong\)\);/);
  assert.match(tho("public/app.css"), /\.chi-dan-canh-bao \{ color: var\(--c-danger-text\); font-weight: var\(--fw-semibold\); \}/);
});

test("Phần 3 (đợt sửa cuối — nhỏ 1 của soát Task 5a): hộp «Xoá» mức nhận nút mở do ô việc TRUYỀN XUỐNG (nút «⋯» của dòng, hay nút «Đổi» bày sẵn), không lấy `document.activeElement`", () => {
  const cap = doc("web/hoa-hong-cap.ts");
  const xoaMuc = cap.slice(cap.indexOf("const xoaMuc = "), cap.indexOf("const ngatSauGach"));
  assert.ok(xoaMuc.length > 0, "không thấy hàm xoaMuc");
  assert.doesNotMatch(xoaMuc, /activeElement/, "xoaMuc không đoán nút mở từ phần tử đang có tiêu điểm");
  assert.match(xoaMuc, /opener: nutMo,/);
  const oViec = cap.slice(cap.indexOf("export function oViec("), cap.indexOf("const khoaO = "));
  assert.match(oViec, /chay: Partial<Record<Viec, \(nutMo: HTMLElement\) => void>>/, "ô việc khai việc nhận nút mở");
  assert.match(oViec, /chay: \(\) => chay\[v\]\?\.\(khac\)/, "việc chọn trong bảng «⋯» nhận chính nút «⋯» của dòng");
  assert.match(oViec, /chay\.DOI\?\.\(doi\)/, "nút «Đổi» bày sẵn truyền chính nó");
});

test("Phần 3: chi tiết cấp có bộ lọc trạng thái như hai danh sách mức kia («Đang và sắp áp dụng» / «Tất cả») — không có thì dòng đã ngừng của cấp không hiện, không ai bấm «Xoá» được", () => {
  const cap = doc("web/hoa-hong-cap.ts");
  assert.match(cap, /h\("select", \{ id: "hh-loc-tt-cap", class: "o", "aria-label": "Trạng thái" \}, h\("option", \{ value: "ap" \}, "Đang và sắp áp dụng"\), h\("option", \{ value: "tat-ca" \}, "Tất cả"\)\)/);
  assert.match(cap, /bangDongMuc\(m\.dong, m\.dangBat, d, ghi, mo, locMucCap\)/);
  assert.match(cap, /dsDongMuc\(m\.dong, m\.dangBat, d, ghi, mo, locMucCap\)/);
});

test("Phần 3: khối «Người có cấp riêng» — bộ lọc «Tất cả» liệt kê cả đối tác chỉ còn mức đã ngừng / đã thay (ghepDoiTacRieng với cờ của bộ lọc), không thì không ai xoá được mức của họ", () => {
  const dt = doc("web/hoa-hong-doi-tac.ts");
  assert.equal((dt.match(/ghepDoiTacRieng\(d\.dong, d\.mucTa\.ganRieng, d\.homNay, !loc\.chiConHieuLuc\)/g) ?? []).length, 2, "lần dựng đầu và mỗi lần đổi bộ lọc");
  assert.match(dt, /if \(hienTai\) hienTai\.ds = tatCa;/, "mở cụm / «Xem dòng ↓» tìm trên đúng danh sách đang hiện");
});

test("Phần 3 (Task 5a Bước 2): trang «Dữ liệu đã xoá» — bốn khối cấu hình đọc đúng route (bảng hoa hồng MỘT lời gọi cho ba khối), «Khôi phục» đúng route với câu hậu quả dùng chung, mức hiện thời hạn và trạng thái bằng hàm có sẵn", () => {
  const src = doc("web/thung-rac.ts");
  assert.match(src, /api<Api\.ThungRacDichVuResponse>\("\/api\/catalog\/thung-rac"\)/);
  assert.equal((src.match(/api<Api\.ThungRacHoaHongResponse>\("\/api\/pricing\/thung-rac"\)/g) ?? []).length, 1, "một lời gọi cho ba khối Vai người dùng, Cấp độ đại lý, Mức hoa hồng");
  assert.match(src, /duong: `\/api\/catalog\/\$\{encodeURIComponent\(x\.ma\)\}\/khoi-phuc`/);
  assert.match(src, /duong: `\/api\/pricing\/loai-doi-tac\/\$\{encodeURIComponent\(x\.ma\)\}\/khoi-phuc`/);
  assert.match(src, /duong: `\/api\/pricing\/muc-ta\/\$\{encodeURIComponent\(x\.ma\)\}\/khoi-phuc`/);
  assert.match(src, /duong: `\/api\/pricing\/hoa-hong\/\$\{encodeURIComponent\(x\.id\)\}\/khoi-phuc`/);
  for (const c of ["HAU_QUA_KHOI_PHUC_DICH_VU", "HAU_QUA_KHOI_PHUC_LOAI", "HAU_QUA_KHOI_PHUC_CAP", "HAU_QUA_KHOI_PHUC_MUC"]) assert.match(src, new RegExp(`hauQua: ${c},`), c);
  assert.match(src, /nhanHieuLuc\(x\)/, "thời hạn mức: cùng hàm với bảng dòng mức");
  assert.match(src, /x\.daHuy \? NHAN_TRANG_THAI\.DA_HUY : NHAN_TRANG_THAI\.DA_DONG/, "trạng thái mức: cùng nhãn với bảng dòng mức");
  assert.doesNotMatch(src, /href: `\/(catalog|hoa-hong)/, "không có màn nào mở thẳng cấu hình đã xoá — dòng hiện đủ loại, mã, tên (quyết định Task 5a)");
  const html = tho("public/thung-rac.html");
  for (const [id, ten] of [["tr-dich-vu", "Dịch vụ"], ["tr-loai-doi-tac", "Vai người dùng"], ["tr-cap", "Cấp độ đại lý"], ["tr-muc", "Mức hoa hồng"]]) {
    assert.match(html, new RegExp(`<h2 id="${id}-tieu-de">${ten}</h2>`), id);
    assert.match(html, new RegExp(`<div id="${id}-trang-thai"></div>\\s*<div id="${id}-danh-sach" class="ds-dong" hidden></div>`), id);
  }
});

// ---- ADR-0247 (gói NỀN): bốn khối mới của trang «Dữ liệu đã xoá» — canh QUÊN (quét mã nguồn); hành vi thật ở kịch bản Chrome của gói GHÉP ---------------------------------------------
test("ADR-0247: trang «Dữ liệu đã xoá» — khối «Xe», «Giấy tờ xe» (MỘT lời gọi), «Giấy tờ của hồ sơ» (người và tổ chức chung), «Địa điểm» đọc đúng route; «Khôi phục» đúng route với câu hậu quả dùng chung; giấy tờ không hiện số", () => {
  const src = doc("web/thung-rac.ts");
  assert.equal((src.match(/api<Api\.ThungRacVanChuyenResponse>\("\/api\/van-chuyen\/thung-rac"\)/g) ?? []).length, 1, "một lời gọi cho hai khối Xe, Giấy tờ xe");
  assert.match(src, /api<Api\.ThungRacGiayToHoSoResponse>\("\/api\/parties\/documents\/thung-rac"\)/);
  assert.match(src, /api<Api\.ThungRacDiaDiemResponse>\("\/api\/locations\/thung-rac"\)/);
  assert.match(src, /duong: `\/api\/van-chuyen\/xe\/\$\{encodeURIComponent\(x\.id\)\}\/khoi-phuc`/);
  assert.match(src, /duong: `\/api\/van-chuyen\/xe\/\$\{encodeURIComponent\(x\.xeId\)\}\/giay-to\/\$\{encodeURIComponent\(x\.id\)\}\/khoi-phuc`/);
  assert.match(src, /duong: `\/api\/parties\/\$\{encodeURIComponent\(x\.hoSoId\)\}\/documents\/\$\{encodeURIComponent\(x\.id\)\}\/khoi-phuc`/);
  assert.match(src, /duong: `\/api\/locations\/\$\{encodeURIComponent\(x\.id\)\}\/khoi-phuc`/);
  for (const c of ["HAU_QUA_KHOI_PHUC_XE", "HAU_QUA_KHOI_PHUC_GIAY_TO_XE", "HAU_QUA_KHOI_PHUC_GIAY_TO_HO_SO", "HAU_QUA_KHOI_PHUC_DIA_DIEM"]) assert.match(src, new RegExp(`hauQua: ${c},`), c);
  assert.match(src, /taiHet = \(\): Promise<unknown> => Promise\.all\(\[taiDon\(\), taiHoSo\(\), \.\.\.\(duocKhoiPhuc \? \[taiTaiKhoan\(\)\] : \[\]\), taiDichVu\(\), taiHoaHong\(\), taiVanChuyen\(\), taiGiayToHoSo\(\), taiDiaDiem\(\), taiPhieu\(\)\]\)/);
  assert.doesNotMatch(src, /soGiayTo|documentNumber|noiCap|issuedPlace/, "trang không nhận, không hiện số giấy tờ hay nơi cấp");
  const hopDong = tho("src/shared/contracts.ts");
  const dto = hopDong.slice(hopDong.indexOf("export interface GiayToHoSoTrongThungRacDto"), hopDong.indexOf("export interface ThungRacGiayToHoSoResponse"));
  assert.ok(dto.length > 0);
  assert.doesNotMatch(dto, /\b(so|number|issuedPlace|noiCap)\b\s*[:?]/i, "hợp đồng dữ liệu của khối giấy tờ của hồ sơ không có trường số / nơi cấp (hạng N3)");
  const html = tho("public/thung-rac.html");
  for (const [id, ten] of [["tr-xe", "Xe"], ["tr-giay-to-xe", "Giấy tờ xe"], ["tr-giay-to-ho-so", "Giấy tờ của hồ sơ"], ["tr-dia-diem", "Địa điểm"]]) {
    assert.match(html, new RegExp(`<h2 id="${id}-tieu-de">${ten}</h2>`), id);
    assert.match(html, new RegExp(`<div id="${id}-trang-thai"></div>\\s*<div id="${id}-danh-sach" class="ds-dong" hidden></div>`), id);
  }
});

test("ADR-0264 Đ2: mục «Phiếu đăng ký» — đọc đúng route, «Khôi phục» đúng route với câu hậu quả theo có tài khoản hay không; dòng không tên, không liên hệ của người đăng ký", () => {
  const src = doc("web/thung-rac.ts");
  assert.match(src, /api<Api\.ThungRacPhieuResponse>\("\/api\/dang-ky\/thung-rac"\)/);
  assert.match(src, /duong: `\/api\/dang-ky\/phieu\/\$\{encodeURIComponent\(x\.id\)\}\/khoi-phuc`/);
  assert.match(src, /hauQua: x\.coTaiKhoan \? HAU_QUA_KHOI_PHUC_PHIEU_CO_TAI_KHOAN : HAU_QUA_KHOI_PHUC_PHIEU,/);
  const hopDong = tho("src/shared/contracts.ts");
  const dto = hopDong.slice(hopDong.indexOf("export interface PhieuTrongThungRacDto"), hopDong.indexOf("export interface ThungRacPhieuResponse"));
  assert.ok(dto.length > 0);
  assert.doesNotMatch(dto, /\b(email|hoTen|ten|soDienThoai|phone)\b\s*[:?]/i, "hợp đồng dữ liệu của mục phiếu không có tên, email, số điện thoại của người đăng ký");
  const html = tho("public/thung-rac.html");
  assert.match(html, /<h2 id="tr-phieu-dang-ky-tieu-de">Phiếu đăng ký<\/h2>/);
});
