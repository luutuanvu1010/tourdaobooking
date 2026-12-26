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
  assert.match(don, /\n    rows\.push\(cap\(noDoiTac\.nhan, vnd\(Math\.abs\(noDoiTac\.no\)\)/, "số công nợ không có điều kiện ẩn");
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
  assert.match(don, /h\("a", \{ class: "sdt-goi", href: `tel:\$\{sdt\.replace/);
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

// ---- Nhóm C, D, E, F (ADR-0295) ----
import { doiTacPhaiXuLy, chuThieuMuc } from "./shared/cong-no-dai-ly.ts";
import { cauTraSauTrongTong, TEN_MUC_CONG_NO } from "./shared/cong-no-cua-toi-hien-thi.ts";
import { dongChuyenKhoan, dongThongTinQr } from "./shared/qr-thong-tin.ts";
import { NHAN_XEM_BIEN_LAI } from "./shared/bien-lai.ts";
import { HD_DOI_TAC } from "./shared/huong-dan-doi-tac.ts";

test("C4: câu «Đang giữ đơn… Ai xử lý» chỉ hiện với tài khoản Đối tác khi chính họ phải xử lý", () => {
  assert.equal(doiTacPhaiXuLy("Đối tác", false), true);
  assert.equal(doiTacPhaiXuLy("Kế toán hoặc đối tác", false), true);
  assert.equal(doiTacPhaiXuLy("Người lập đơn", true), true, "họ là người lập");
  assert.equal(doiTacPhaiXuLy("Người lập đơn", false), false);
  for (const ai of ["Kế toán", "Hướng dẫn viên", "Văn phòng", "Quản trị"]) assert.equal(doiTacPhaiXuLy(ai, true), false, ai);
  assert.match(don, /&& \(!laTaiKhoanDoiTac\(staff!\) \|\| doiTacPhaiXuLy\(lyDo\.aiXuLy, order\.staffId === staff!\.id\)\)/, "văn phòng vẫn thấy mọi câu");
});

test("C4: «Trả sau của tôi» cạnh mục «Công nợ với Tour Đảo» nói rõ là phần trả sau đã nằm trong tổng; hết nợ thì không thêm vế", () => {
  const cau = cauTraSauTrongTong("Đang nợ 3.000.000 ₫ trên hạn mức 10.000.000 ₫", 3_000_000);
  assert.equal(cau, `Đang nợ trả sau 3.000.000 ₫ trên hạn mức 10.000.000 ₫ — đã nằm trong số «${NHAN_BAN_CON_PHAI_TRA}» ở mục «${TEN_MUC_CONG_NO}».`);
  assert.equal(cauTraSauTrongTong("Đang nợ 0 ₫", 0), "Đang nợ trả sau 0 ₫");
  assert.match(doc("web/tra-sau-cua-toi.ts"), /coMucCongNo\(staff\) \? cauTraSauTrongTong\(dong\.dong2, r\.dangNo \+ r\.dangNoDichVu\) : dong\.dong2/, "người không có mục công nợ giữ câu cũ");
});

test("C5: «Còn thiếu tiền» chỉ tính đơn mình lập hoặc đang phụ trách với Bán hàng thường; vai rộng hơn và tài khoản lai Đối tác giữ số gộp", () => {
  // Hành vi của route (Bán hàng thường chỉ đơn mình lập hoặc đang phụ trách, kèm cờ; Kế toán, Quản trị giữ số gộp): src/don-dai-ly-theo-no-route.test.ts «tiêu chí 9». Tài khoản lai Đối tác: so-la-thuong-mai-toan-nen-tang.test.ts.
  const may = doc("src/modules/billing/index.ts");
  assert.match(may, /who\.permissions\.includes\("SALES"\) && !\(\["SALES_MANAGER", "ACCOUNTING", "ADMIN", "SUPER_ADMIN", "PARTNER"\] as const\)\.some\(\(p\) => who\.permissions\.includes\(p\)\);/);
  assert.match(may, /const laCuaToi = \(id: string\): boolean => nguoiLap === null \|\| nguoiLap\.get\(id\) === staff\.id \|\| dangGiu!\.has\(id\) \|\| banHangPhuTrach!\.get\(id\)\?\.staffId === staff\.id;/);
  assert.match(may, /song\.has\(id\) && laCuaToi\(id\)/);
  assert.match(doc("web/home.ts"), /const pv: PhamVi = t\.cuaToi \? "CUA_TOI" : PHAM_VI_O_TRANG_CHU\[KHOA_PHAM_VI\[t\.khoa\]\];/, "nhãn phạm vi đọc cờ máy chủ, không tự suy");
  assert.match(doc("web/home.ts"), /unpaid\.cuaToi \? "CUA_TOI" : PHAM_VI_O_TRANG_CHU\.conThieu/);
});

test("C6: tài xế không nhận câu nội bộ về giá thuê xe; vẫn biết chuyến chưa đủ điều kiện và văn phòng đang lo", () => {
  const dto = doc("src/modules/van-chuyen/tai-xe-dto.ts");
  assert.match(dto, /export const CAU_CHUA_DU_CHO_TAI_XE = "Chưa đủ điều kiện cho xe chạy";/);
  assert.match(dto, /l\.ma === "THIEU_GIA" \? \{ ma: "CHUA_DU_DIEU_KIEN", loiNhan: CAU_CHUA_DU_CHO_TAI_XE, aiXuLy: "VAN_PHONG" \}/, "mã và câu về giá thuê xe không ra khỏi máy chủ");
  assert.match(doc("src/modules/van-chuyen/dieu-phoi-tien-do.ts"), /!nguoi\.bamThay && l\.ma === "THIEU_GIA" \? \{ \.\.\.l, loiNhan: CAU_CHUA_DU_CHO_TAI_XE \}/, "câu từ chối khi tài xế tự bấm xuất bến cũng vậy; văn phòng bấm thay giữ câu đủ");
});

test("C8: đơn nháp và đơn đã huỷ thì nút ảnh gửi khách là nút viền; đơn đã xác nhận giữ nút chính", () => {
  assert.match(don, /const capAnh = order\.status === "confirmed" \? "chinh" : "phu";/); // G3 (người chấm giao diện 27/12): đơn huỷ cũng là nút viền
  assert.match(don, /"data-cap": capAnh, "data-chi": tren \? "rong" : undefined, "data-action": "send-confirmation" \}, "Biên lai khách lẻ"\)/);
});

test("D1: nút QR giá bán ở đơn của đối tác tên «QR khách trả», đơn khác giữ «QR thanh toán»; hộp mở ra cùng tên", () => {
  assert.match(don, /const btn = order\.bookerLaDoiTac\n\s*\? h\("button", \{ type: "button", class: "nut", "data-cap": "phu", "data-action": "qr-thanh-toan" \}, "QR khách trả"\)\n\s*: h\("button", \{ type: "button", class: "nut", "data-cap": "phu", "data-action": "qr-thanh-toan" \}, "QR thanh toán"\);/);
  assert.match(don, /title: order\.bookerLaDoiTac \? "QR khách trả" : "QR thanh toán",/);
});

test("D2: form QR — số cần chuyển một lần chữ lớn, ba dòng tài khoản, chi tiết gập đóng sẵn; các phần phải thấy ngay nằm NGOÀI phần gập", () => {
  const qr = { nganHang: "VCB", soTaiKhoan: "0123", chuTaiKhoan: "CONG TY TNHH TOUR DAO", noiDung: "TD123", soTien: 700_000 } as never;
  assert.deepEqual(dongChuyenKhoan(qr), ["VCB · 0123", "Chủ tài khoản: CONG TY TNHH TOUR DAO", "Nội dung: TD123"]);
  assert.ok(dongThongTinQr(qr).length >= 3, "ảnh lưu ra vẫn in đủ dòng");
  const i = don.indexOf("async function moPhieuCongNo(");
  const than = don.slice(i, don.indexOf("\nfunction khoiLichSuSoKhach", i));
  assert.match(than, /textContent = p\.qr && !phieuGiuTenDon \? "Quét QR thanh toán" : TEN_PHIEU_CONG_NO;/);
  assert.match(than, /ma: "phieu-chi-tiet",\n\s*nhan: "Xem chi tiết công nợ",\n\s*mo: p\.qr === null,/, "có mã thì đóng sẵn, không có mã thì mở sẵn");
  assert.equal(than.split('"data-so": "can-chuyen"').length - 1, 1, "số cần chuyển chỉ một chỗ");
  assert.match(than, /if \(!qr\) return datSo\(null\);\n\s*datSo\(qr\.soTien\);/, "số lớn luôn là số của mã đang hiện");
  // Phần gập chỉ chứa bảng dịch vụ và các số cộng trừ; khoản đang chờ, câu «chuyển đúng số này», ghi chú QR, hạn trả, khoản nộp đứng ngoài.
  const gap = than.slice(than.indexOf('{ "data-khoi": "phieu-chi-tiet" }'), than.indexOf("    });", than.indexOf('{ "data-khoi": "phieu-chi-tiet" }')));
  for (const cam of ["chuyen-dung-so", "ghiChuQr", "hanTra", "khoiKhoanNop", "dongQr"]) assert.ok(!gap.includes(cam), `«${cam}» không được nằm trong phần gập`);
  for (const co of ['"data-khoi": "chuyen-dung-so"', "p.ghiChuQr ?", "p.hanTra ?"]) assert.ok(than.includes(co), co);
  assert.match(than, /foot: \[luu, nutDong\]/, "«Lưu ảnh» vẫn là nút đầu ở chân hộp");
});

test("E1: màn Tạo / Sửa đơn và Hướng dẫn của Đối tác không còn chữ «hoa hồng»; ghi chú thiếu mức trên phiếu cũng vậy", () => {
  assert.doesNotMatch(JSON.stringify(HD_DOI_TAC), /hoa hồng/i);
  assert.doesNotMatch(chuThieuMuc(true), /hoa hồng/i);
  assert.match(don, /chuThieuMuc\(laTaiKhoanDoiTac\(staff!\)\)/);
  assert.match(doc("web/order-form.ts"), /cauTranGiamGiaForm\(tongTinhTran\(dong\), dong\.some\(dongVuotThanhTien\), holdsPartner\(staff\)\)/);
});

test("E5: thẻ đơn ở danh sách của tài khoản Đối tác không có dòng «Tổng» (giá bán) ở MỌI đơn, kể cả nháp, chờ, huỷ; vai khác giữ", () => {
  assert.match(doc("web/order-card.ts"), /if \(o\.total !== undefined && !o\.anTong\) detailLines\.push\(h\("div", null, "Tổng ", vnd\(o\.total\)\)\);/);
  assert.match(doc("web/orders.ts"), /orderCard\(\{ \.\.\.o, href: `\/order\?id=\$\{o\.id\}`, \.\.\.o\.trip, index, anTong: holdsPartner\(staff\) \}\);/, "cờ theo người xem, không theo từng đơn");
  // đơn mang `chiCanThu` không còn `total` từ máy chủ (bài ở src/so-luong-a-bien-nhan-va-can-thu.test.ts)
  assert.match(doc("src/modules/orders/index.ts"), /\? \{ \.\.\.o, total: undefined, chiCanThu: true as const \} : o\)/);
});

test("F1: một tên «Biên lai khách lẻ» cho mọi vai; tên cũ không còn ở giao diện và hướng dẫn; chữ «biên lai» của ảnh chuyển khoản giữ nguyên", () => {
  const tep = ["web/order.ts", "web/xac-nhan-don-ui.ts", "web/confirmation-dialog.ts", "src/shared/huong-dan-ban-hang.ts", "src/shared/huong-dan-doi-tac.ts", "src/shared/huong-dan-ke-toan.ts"];
  for (const t of tep) assert.doesNotMatch(doc(t), /, "Xem ảnh gửi khách"\)|\[\[Xem ảnh gửi khách\]\]|Tạo biên nhận cho khách"/, t);
  assert.equal(don.split('}, "Biên lai khách lẻ")').length - 1, 1, "một nút, một tên");
});

test("F2: liên kết mở ảnh chuyển khoản của khoản thu, khoản nộp tên «Ảnh chuyển khoản» (một hằng); các câu khác có chữ «biên lai» giữ nguyên", () => {
  assert.equal(NHAN_XEM_BIEN_LAI, "Ảnh chuyển khoản");
  for (const t of ["web/order.ts", "web/khoan-nop-ui.ts", "src/modules/billing/index.ts"]) assert.doesNotMatch(doc(t), /"Xem biên lai"|bấm «Xem biên lai»/, t);
  assert.match(doc("src/shared/bien-lai.ts"), /Chưa có biên lai|Biên lai đã được gỡ/);
});

test("Dữ liệu đã xoá: mọi loại đều trống thì câu báo đứng trong một khối của khung (lệnh đo khung không còn báo trang trống khối)", () => {
  assert.match(doc("web/thung-rac.ts"), /trongEl\.classList\.toggle\("khoi", trong\.length === loaiThay\.length\);/);
});

// ---- Lượt sửa sau kiểm độc lập (27/12/2026) ----
test("C1: dòng «Hạn trả … · còn nợ …» của đơn Trả sau không dựng cho người chỉ xem đơn được giao, ở mọi đơn (cách cũ lẫn mới)", () => {
  assert.match(don, /dongTraSauDon\(order, chiDuocGiao \? null : \(traSauDon \?\? null\)/);
  assert.match(don, /const chiDuocGiao = chiXemDonDuocGiao\(\);/);
});

import { cauCanhBaoGiamGia, cauCanhBaoGiamGiaDoiTac } from "./shared/ben-kia-hien-thi.ts";
test("E1: trang đơn — câu cảnh báo giảm giá vượt gửi cho tài khoản Đối tác không có chữ «hoa hồng» (dùng câu trần đã có); văn phòng giữ câu cũ", () => {
  const vnd = (n: number) => `${n.toLocaleString("vi-VN")} ₫`;
  assert.equal(cauCanhBaoGiamGiaDoiTac({ vuot: 20_000 }, 72_500), "Giảm tối đa 52.500 ₫ cho đơn này.");
  assert.equal(cauCanhBaoGiamGiaDoiTac({ vuot: 80_000 }, 72_500), "Đơn này chưa giảm giá được.");
  assert.equal(cauCanhBaoGiamGiaDoiTac(null, 72_500), null);
  assert.equal(cauCanhBaoGiamGiaDoiTac({ vuot: 0 }, 72_500), null);
  assert.equal(cauCanhBaoGiamGia({ vuot: 20_000 }, vnd), "Giảm giá đang lớn hơn hoa hồng 20.000 ₫ — đại lý chịu phần này.");
  assert.match(don, /const vuotHoaHong = holdsPartner\(staff!\) \? cauCanhBaoGiamGiaDoiTac\(canhBaoGiamGia, order\.giamGiaHieuLuc\) : cauCanhBaoGiamGia\(canhBaoGiamGia, vnd\);/);
});

test("B: màn Tạo đơn của Thực tập không còn ô «Giảm giá» luôn khoá và câu kèm theo; đơn cũ đã có giảm giá thì ô còn để đưa về 0", () => {
  const form = doc("web/order-form.ts");
  assert.match(form, /discountEl\.readOnly = o\.khoa && num\("discount"\) === 0;\n    if \(o\.an && discountEl\.readOnly\) discountEl\.closest<HTMLElement>\("\.o-kem-goi-y"\)!\.hidden = true;\n    else hint = datHint\(o\.cau\);/);
  assert.match(doc("public/order-form.html"), /<div class="o-kem-goi-y" data-cot="6"><label class="o-noi"><span class="o-noi-khung"><input id="discount"/, "khung bao ô giảm giá mà màn ẩn");
});

test("F1: hộp mở ra mang cùng tên với nút — «Biên lai khách lẻ»; Hướng dẫn ba vai gọi hộp bằng tên đó", () => {
  assert.match(doc("web/confirmation-dialog.ts"), /class: "sheet-title" \}, "Biên lai khách lẻ"\)/);
  for (const t of ["src/shared/huong-dan-ke-toan.ts", "src/shared/huong-dan-ban-hang.ts", "src/shared/huong-dan-doi-tac.ts", "web/confirmation-dialog.ts"]) assert.doesNotMatch(doc(t), /Hộp (\*\*|\[\[)Ảnh gửi khách|"Ảnh gửi khách"/, t);
});

test("F1 (chủ 27/12/2026: «Hướng dẫn viên không mở «Biên lai khách lẻ», vì trên đó có giá bán»): người chỉ xem đơn được giao không có nút ở MỌI đơn, kể cả đơn cách cũ", () => {
  assert.match(don, /const coAnh = anhXacNhanLuc\(\) && !tv\?\.quanLyThay && !daXoaDon && !chiXemDonDuocGiao\(\);/);
  assert.equal(doc("web/order.ts").match(/"data-action": "send-confirmation"/g)?.length, 1, "trang đơn chỉ có một chỗ dựng nút");
  for (const t of ["web/viec-cua-toi.ts", "web/orders.ts", "web/order-card.ts"]) assert.doesNotMatch(doc(t), /send-confirmation|Biên lai khách lẻ/, t);
});

// ---- Sửa bề mặt theo người chấm giao diện (27/12/2026, điều phối chuyển G1–G7) ----
import { CHU_SO_MOI } from "./shared/so-luong-a-chu.ts";
const css = doc("public/app.css");
test("G1: liên kết gọi số điện thoại khách ở trang đơn có vùng chạm cao bằng mức chạm tối thiểu, bù lề để không xô hàng", () => {
  assert.match(don, /h\("a", \{ class: "sdt-goi", href: `tel:/);
  assert.match(css, /\.sdt-goi \{ display: inline-flex; align-items: center; min-height: var\(--tap-min\); margin-block: calc\(\(1lh - var\(--tap-min\)\) \/ 2\); \}/);
});
test("G2: «⋯» đứng một mình ở khổ hẹp vẫn canh phải", () => {
  assert.match(css, /#actions > \.nut\.hh-viec-khac \{ flex: none; order: -1; margin-left: auto; \}/);
});
test("G3: đơn đã huỷ không còn câu quyền sửa / huỷ, không câu «Đánh dấu được khi đơn đã xác nhận»; «Chưa xếp xe» không hiện ở đơn huỷ và đơn Hoàn thành", () => {
  assert.match(don, /if \(a\.noPermission && !order\.deliveredAt && !daXoaDon && order\.status !== "cancelled"\) btns\.push\(h\("p", \{ class: "muted" \}, khongQuyenSuaText/);
  assert.match(don, /khoiNhapKeToan\(order\.id, nhapKt, hangXacNhan, order\.status === "cancelled"\)/);
  assert.match(doc("web/nhap-ke-toan-ui.ts"), /\} else if \(!donDaHuy\) \{\n\s*nut\.push\(h\("p", \{ class: "muted" \}, "Đánh dấu được khi đơn đã xác nhận\."\)\);/);
  assert.match(don, /if \(c\.xe\.length === 0 && order\.status !== "cancelled" && !order\.completedAt\) dong\.push\(kv\(nhan, CHUA_XEP_XE, "xe-don-dong"\)\);/);
});
test("G5: câu trên mã QR không còn trỏ tới dòng «Công nợ còn lại» đã nằm trong mục gập", () => {
  assert.equal(CHU_SO_MOI.chuyenDungSoNay, "Chuyển đúng số này (cũng là số trên mã QR).");
});
test("G7: dấu + / − của nút gập không vào tên đọc của trình đọc màn hình (trạng thái đã có ở aria-expanded)", () => {
  assert.match(css, /\.gap-nut::before \{ content: "\+"; content: "\+" \/ ""; /);
  assert.match(css, /\.gap-nut\[aria-expanded="true"\]::before \{ content: "−"; content: "−" \/ ""; \}/);
});
test("G6: thẻ đơn ở danh sách của tài khoản Đối tác không hiện dòng phụ 0 ₫ («Đã trả 0 ₫», «Tour Đảo đã thu hộ tiền mặt 0 ₫»); vai khác giữ", () => {
  const the = doc("web/order-card.ts");
  assert.match(the, /tien: \{ tienSlot, daTraSlot, an0: o\.anTong \}/);
  assert.match(the, /slots\.daTraSlot\.hidden = !!slots\.an0 && !x\[4\];/);
});
