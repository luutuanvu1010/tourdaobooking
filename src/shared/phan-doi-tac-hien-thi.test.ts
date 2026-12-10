// Quyết định thuần của giao diện "bên đặt là đối tác" (sổ đại lý đợt 1, Task 11): ô "Đặt qua đối tác", dòng chỉ đọc của Đối tác, khối "Phần đối tác", bảng "Ghi mức tay".
// Cổng ẩn/hiện được nối với ROUTE THẬT ở src/modules/pricing/o-dat-qua-noi-cong.test.ts; thân ghi tay được nối với `kiemThanGhiTay` của máy chủ ở src/modules/orders/ghi-tay-nhap-noi.test.ts.
import { test } from "node:test";
import assert from "node:assert/strict";
import { PERMISSION_CODES, can, isOffice, type PermissionCode } from "./permissions.ts";
import {
  CAU_CHO_CAI_MUC, CAU_DAI_BAO_DOI_TAC_THIEU_VAI_TRO, MOI_KHACH_TOI_DA, TIEU_DE_DOI_TAC, TIEU_DE_LOI, TIEU_DE_VAN_PHONG, canhBaoThieuMuc, chuHoaHongDoiTac, chuNhaCungCap, chuTongHoaHong, coODatQuaDoiTac, coXemNguoiBan, coXemPhanDoiTac, demLyDo, docThanGhiTay,
  CAU_DOI_TAC_CHUA_CO_SDT, baoDoiTacChuaCoSdt, cauTimDoiTacRong, chuOTimDoiTac, soTimDoiTac, traDoiTacTheoSo, doiTacThieuVaiTro, docTienTay, docTyLeTay, duocGhiTay, ghiChuTrangThai, gopBenDat, hienNutDienDoiTac, hienNutGhiTay, khoiBenDatForm, nhanBenDat, nhanNguoiHuong, nhanSdtKhach, nhanTenKhach, noiNapBenDat, type FormGhiTay,
  NHAN_DOI_TAC_TRA_CONG_TY, chuTraCongTy, hienPhiBenDat,
} from "./phan-doi-tac-hien-thi.ts";

const staff = (...permissions: PermissionCode[]) => ({ id: "s1", permissions });
const AGENCY = { partyId: "pty-1", ten: "Đại lý Một" };

test("coODatQuaDoiTac: Kế toán vẫn không có ô (ADR-0141 Đ2: chỉ nới cổng tìm đối tác, không nới ô trên form đơn)", () => {
  assert.equal(coODatQuaDoiTac(staff("ACCOUNTING")), false);
});

test("coODatQuaDoiTac: người lập đơn KHÔNG giữ quyền Đối tác — mọi tài khoản lai SALES/ADMIN + PARTNER đều không thấy", () => {
  assert.equal(coODatQuaDoiTac(staff("SALES")), true);
  assert.equal(coODatQuaDoiTac(staff("ADMIN")), true);
  assert.equal(coODatQuaDoiTac(staff("SUPER_ADMIN")), true);
  assert.equal(coODatQuaDoiTac(staff("SALES", "PARTNER")), false, "lai Bán hàng + Đối tác");
  assert.equal(coODatQuaDoiTac(staff("ADMIN", "PARTNER")), false, "lai Quản trị + Đối tác");
  assert.equal(coODatQuaDoiTac(staff("PARTNER")), false);
  assert.equal(coODatQuaDoiTac(staff("ACCOUNTING")), false, "Kế toán không lập đơn");
  assert.equal(coODatQuaDoiTac(staff("FIELD")), false);
  assert.equal(coODatQuaDoiTac(staff("HR")), false);
});

test("doiTacThieuVaiTro (ADR-0185 Đ1, K10): giữ quyền Đối tác mà máy chủ không ép bên đặt (`benDatCuaToi` rỗng) ⇒ hiện dải vàng; có bên đặt, hoặc không giữ quyền Đối tác ⇒ không", () => {
  assert.equal(doiTacThieuVaiTro(staff("PARTNER"), null), true);
  assert.equal(doiTacThieuVaiTro(staff("PARTNER"), undefined), true, "/me chưa trả trường");
  assert.equal(doiTacThieuVaiTro(staff("SALES", "PARTNER"), null), true, "tài khoản lai kiểu cũ");
  assert.equal(doiTacThieuVaiTro(staff("PARTNER"), AGENCY), false);
  assert.equal(doiTacThieuVaiTro(staff("SALES"), null), false);
  assert.equal(doiTacThieuVaiTro(staff("SUPER_ADMIN"), null), false);
  assert.equal(CAU_DAI_BAO_DOI_TAC_THIEU_VAI_TRO, "Tài khoản của bạn chưa được gán vai trò đối tác: lập và lưu nháp được, nhưng chưa gửi được đơn. Vui lòng báo Tour Đảo.");
});

test("khoiBenDatForm: Đối tác được hưởng ⇒ dòng chỉ đọc; Đối tác khác / lai ⇒ ô tra SĐT như cũ; văn phòng ⇒ ô tra SĐT + ô Đặt qua đối tác", () => {
  assert.deepEqual(khoiBenDatForm(staff("PARTNER"), AGENCY), { kieu: "chi-doc", benDat: AGENCY });
  assert.deepEqual(khoiBenDatForm(staff("PARTNER"), null), { kieu: "tra-sdt" });
  assert.deepEqual(khoiBenDatForm(staff("PARTNER"), undefined), { kieu: "tra-sdt" }, "máy chủ cũ chưa có trường: không đoán");
  assert.deepEqual(khoiBenDatForm(staff("SALES", "PARTNER"), null), { kieu: "tra-sdt" }, "lai KHÔNG có ô Đặt qua đối tác");
  assert.deepEqual(khoiBenDatForm(staff("SALES", "PARTNER"), AGENCY), { kieu: "chi-doc", benDat: AGENCY }, "lai mà hồ sơ được hưởng: máy chủ ép ⇒ dòng chỉ đọc");
  assert.deepEqual(khoiBenDatForm(staff("SALES"), null), { kieu: "tra-sdt-va-dat-qua" });
  assert.deepEqual(khoiBenDatForm(staff("SALES"), AGENCY), { kieu: "tra-sdt-va-dat-qua" }, "không giữ quyền Đối tác thì bỏ qua trường lạ");
  assert.deepEqual(khoiBenDatForm(staff("ACCOUNTING"), null), { kieu: "tra-sdt" });
});

test("gopBenDat: dòng chỉ đọc hoặc đã chọn đại lý thắng ô tra SĐT; không thì giữ nguyên điều ô tra SĐT gửi", () => {
  const tra = { bookerPartyId: null } as const;
  const traMoi = { newBooker: { fullName: "A", phone: "0900000000" } };
  assert.deepEqual(gopBenDat({ chiDoc: null, daChon: null, tra }), tra);
  assert.deepEqual(gopBenDat({ chiDoc: null, daChon: null, tra: traMoi }), traMoi);
  assert.deepEqual(gopBenDat({ chiDoc: null, daChon: AGENCY, tra: traMoi }), { bookerPartyId: "pty-1" }, "đã chọn đại lý: bỏ qua hồ sơ mới của ô tra SĐT");
  assert.deepEqual(gopBenDat({ chiDoc: AGENCY, daChon: null, tra }), { bookerPartyId: "pty-1" });
  assert.deepEqual(gopBenDat({ chiDoc: AGENCY, daChon: { partyId: "pty-2", ten: "Khác" }, tra }), { bookerPartyId: "pty-1" }, "hai bên cùng có (không xảy ra trên giao diện thật): bên máy chủ ép thắng, vì máy chủ cũng ép như vậy");
});

test("noiNapBenDat: mở lại nháp — bên đặt là đối tác thì vào ô Đặt qua đối tác (khi có ô), không thì vào ô tra SĐT", () => {
  assert.equal(noiNapBenDat({ coODatQua: true, bookerLaDoiTac: true, bookerPartyId: "pty-1" }), "dat-qua");
  assert.equal(noiNapBenDat({ coODatQua: true, bookerLaDoiTac: false, bookerPartyId: "pty-9" }), "tra-sdt");
  assert.equal(noiNapBenDat({ coODatQua: true, bookerLaDoiTac: true, bookerPartyId: null }), "tra-sdt", "không có hồ sơ thì không có gì để nạp");
  assert.equal(noiNapBenDat({ coODatQua: false, bookerLaDoiTac: true, bookerPartyId: "pty-1" }), "tra-sdt", "không có ô thì giữ như hôm nay (Đối tác / lai)");
});

test("nhanBenDat: nhãn theo cờ máy chủ trả, không suy", () => {
  assert.equal(nhanBenDat(true), "Bên đặt (đối tác)");
  assert.equal(nhanBenDat(false), "Hồ sơ khách");
});

test("cổng khối Phần đối tác: xem theo order.terms.view; ghi tay chỉ khi đúng quyền, không giữ Đối tác, đơn đã xác nhận, chưa Đã giao; người bán chỉ khi có supply.terms.view", () => {
  const don = { staffId: "s1" };
  assert.equal(coXemPhanDoiTac(staff("SALES"), don), true);
  assert.equal(coXemPhanDoiTac(staff("PARTNER"), don), true);
  assert.equal(coXemPhanDoiTac(staff("DRIVER"), don), false);
  assert.equal(coXemPhanDoiTac(staff("HR"), don), false);
  const xacNhan = { status: "confirmed", deliveredAt: null };
  assert.equal(duocGhiTay(staff("ACCOUNTING"), xacNhan), true);
  assert.equal(duocGhiTay(staff("ADMIN"), xacNhan), true);
  assert.equal(duocGhiTay(staff("SALES"), xacNhan), false, "Bán hàng không ghi mức tay");
  assert.equal(duocGhiTay(staff("ACCOUNTING", "PARTNER"), xacNhan), false, "lai Kế toán + Đối tác bị từ chối ở máy chủ");
  assert.equal(duocGhiTay(staff("ACCOUNTING"), { status: "draft", deliveredAt: null }), false);
  assert.equal(duocGhiTay(staff("ACCOUNTING"), { status: "cancelled", deliveredAt: null }), false);
  assert.equal(duocGhiTay(staff("ACCOUNTING"), { status: "confirmed", deliveredAt: "2026-10-01T00:00:00.000Z" }), false, "đã giao");
  assert.equal(coXemNguoiBan(staff("ACCOUNTING")), true);
  assert.equal(coXemNguoiBan(staff("SALES")), false);
  assert.equal(coXemNguoiBan(staff("ACCOUNTING", "PARTNER")), false);
  assert.equal(hienNutGhiTay(true, { duKien: false, chuaChup: false }), true);
  assert.equal(hienNutGhiTay(true, { duKien: true, chuaChup: false }), false, "nháp: dự kiến, chưa có bản chụp để ghi đè");
  assert.equal(hienNutGhiTay(true, { duKien: false, chuaChup: true }), false);
  assert.equal(hienNutGhiTay(false, { duKien: false, chuaChup: false }), false);
});

test("chữ hiển thị của khối: người hưởng, trạng thái, cảnh báo thiếu mức, tổng chưa đủ, nhà cung cấp, Đối tác chờ cài mức", () => {
  const f = (n: number) => `${n}đ`;
  assert.equal(nhanNguoiHuong({ nguoiHuong: { ten: "Đại lý Một" } }), "Người hưởng: Đại lý Một");
  assert.equal(nhanNguoiHuong({ nguoiHuong: null }), "Không có người hưởng hoa hồng");
  assert.equal(ghiChuTrangThai({ duKien: true, chuaChup: false }), "Dự kiến — tính theo bảng mức hôm nay, chưa lưu");
  assert.equal(ghiChuTrangThai({ duKien: false, chuaChup: true }), "Đơn xác nhận trước khi có bảng mức");
  assert.equal(ghiChuTrangThai({ duKien: false, chuaChup: false }), null);
  assert.equal(canhBaoThieuMuc("Chưa có mức cho dịch vụ này"), "Chưa có mức cho đối tác này — cần cài mức (cấp) thì mới tính được hoa hồng; đơn bị giữ ở bước Khách đã trả đủ.");
  assert.equal(canhBaoThieuMuc("Hai mức khác nhau cùng áp — Kế toán chọn một"), "Hai mức khác nhau cùng áp — Kế toán chọn một — cần cài mức (cấp) thì mới tính được hoa hồng; đơn bị giữ ở bước Khách đã trả đủ.");
  assert.doesNotMatch(canhBaoThieuMuc("Chưa có mức cho dịch vụ này") ?? "", /MISSING|RULE_CONFLICT|NO_RULE/);
  // T-02 (Đợt 3): đơn ĐÃ chụp mức lúc xác nhận thì cài thêm mức không gỡ được — câu không được bảo «cần cài mức».
  const daChup = canhBaoThieuMuc("Chưa có mức cho dịch vụ này", true) ?? "";
  assert.doesNotMatch(daChup, /cần cài mức/);
  assert.equal(daChup, "Chưa có mức cho đối tác này — cài mức mới không gỡ được đơn đã xác nhận; Kế toán ghi mức tay cho dòng này.");
  assert.equal(canhBaoThieuMuc(null, true), null);
  assert.equal(canhBaoThieuMuc(null), null);
  assert.equal(chuTongHoaHong(null, f), "Chưa đủ mức");
  assert.equal(chuTongHoaHong(0, f), "0đ", "0 là số thật (đơn không người hưởng), không phải thiếu");
  assert.equal(chuTongHoaHong(120000, f), "120000đ");
  assert.equal(chuHoaHongDoiTac(null, f), "Chờ Công ty cài mức");
  assert.equal(chuHoaHongDoiTac(500, f), "500đ");
  assert.equal(chuNhaCungCap({ tyLeMua: "70%", giaVon: 350000 }, f), "Mua lại 70% — giá vốn 350000đ");
  assert.equal(CAU_CHO_CAI_MUC, "Đang chờ Công ty cài mức cho một số dịch vụ");
});

test("docTyLeTay / docTienTay: cùng luật với máy chủ (phần vạn nguyên, 0–100%; đồng nguyên, trần 100.000.000)", () => {
  assert.deepEqual(docTyLeTay("12,5"), { ok: true, bp: 1250 });
  assert.deepEqual(docTyLeTay("12.5"), { ok: true, bp: 1250 });
  assert.deepEqual(docTyLeTay(" 15% "), { ok: true, bp: 1500 });
  assert.deepEqual(docTyLeTay("0"), { ok: true, bp: 0 });
  assert.deepEqual(docTyLeTay("100"), { ok: true, bp: 10000 });
  assert.deepEqual(docTyLeTay("0,01"), { ok: true, bp: 1 });
  for (const sai of ["", "abc", "12,555", "100,01", "101", "-1", "1e2", "12,5%x"]) assert.equal(docTyLeTay(sai).ok, false, sai);
  assert.deepEqual(docTienTay("50.000"), { ok: true, dong: 50_000 });
  assert.deepEqual(docTienTay("0"), { ok: true, dong: 0 });
  assert.deepEqual(docTienTay("100.000.000"), { ok: true, dong: MOI_KHACH_TOI_DA });
  for (const sai of ["", "50,5", "-1", "abc", "100.000.001", "1234567890"]) assert.equal(docTienTay(sai).ok, false, sai);
});

test("demLyDo: đếm ký tự sau khi cắt khoảng trắng; báo còn thiếu khi dưới 10", () => {
  assert.equal(demLyDo(""), "0 ký tự — cần ít nhất 10");
  assert.equal(demLyDo("  ngắn  "), "4 ký tự — cần ít nhất 10");
  assert.equal(demLyDo("đủ mười ký tự"), "13/300 ký tự");
  assert.equal(demLyDo("a".repeat(300)), "300/300 ký tự");
  assert.equal(demLyDo("a".repeat(301)), "301/300 ký tự — quá dài");
});

const CTY = "pty-cong-ty";
const form = (p: Partial<FormGhiTay> = {}): FormGhiTay => ({ kieu: "RATE", tyLe: "10", moiKhach: "", nguoiBan: { loai: "KHONG_DOI" }, lyDo: "Khách quen, đã thoả thuận mức mới", ...p });

test("docThanGhiTay: dựng đúng thân cho từng kiểu; phần 'Không đổi' không gửi", () => {
  assert.deepEqual(docThanGhiTay(form(), CTY), { ok: true, body: { lyDo: "Khách quen, đã thoả thuận mức mới", hoaHong: { kieu: "RATE", tyLeBp: 1000 } } });
  assert.deepEqual(docThanGhiTay(form({ kieu: "PER_PAX", moiKhach: "50.000" }), CTY), { ok: true, body: { lyDo: "Khách quen, đã thoả thuận mức mới", hoaHong: { kieu: "PER_PAX", moiKhach: 50_000 } } });
  assert.deepEqual(docThanGhiTay(form({ kieu: "KHONG_DOI", nguoiBan: { loai: "TOUR_DAO" } }), CTY), { ok: true, body: { lyDo: "Khách quen, đã thoả thuận mức mới", nguoiBan: { partyId: CTY } } });
  assert.deepEqual(
    docThanGhiTay(form({ kieu: "RATE", tyLe: "15", nguoiBan: { loai: "NHA_CUNG_CAP", partyId: "pty-ncc", tyLeMua: "70" } }), CTY),
    { ok: true, body: { lyDo: "Khách quen, đã thoả thuận mức mới", hoaHong: { kieu: "RATE", tyLeBp: 1500 }, nguoiBan: { partyId: "pty-ncc", tyLeMuaBp: 7000 } } },
  );
  const kq = docThanGhiTay(form({ lyDo: "   Khách quen, đã thoả thuận mức mới   " }), CTY);
  assert.ok(kq.ok && kq.body.lyDo === "Khách quen, đã thoả thuận mức mới", "lý do cắt khoảng trắng hai đầu");
});

test("docThanGhiTay: lỗi gom theo ô, không gửi khi còn lỗi", () => {
  const loi = (f: FormGhiTay, cty: string | null = CTY) => {
    const k = docThanGhiTay(f, cty);
    assert.equal(k.ok, false);
    return k.ok ? [] : k.loi;
  };
  assert.deepEqual(loi(form({ tyLe: "abc" })).map((l) => l.truong), ["muc"]);
  assert.deepEqual(loi(form({ kieu: "PER_PAX", moiKhach: "" })).map((l) => l.truong), ["muc"]);
  assert.deepEqual(loi(form({ kieu: "KHONG_DOI" })).map((l) => l.truong), ["chung"], "không đổi gì cả");
  assert.deepEqual(loi(form({ lyDo: "ngắn" })).map((l) => l.truong), ["lyDo"]);
  assert.deepEqual(loi(form({ lyDo: "a".repeat(301) })).map((l) => l.truong), ["lyDo"]);
  assert.deepEqual(loi(form({ lyDo: "gọi 0905123456 nhé ạ" })).map((l) => l.truong), ["lyDo"]);
  assert.deepEqual(loi(form({ kieu: "KHONG_DOI", nguoiBan: { loai: "NHA_CUNG_CAP", partyId: "", tyLeMua: "70" } })).map((l) => l.truong), ["nguoiBan"]);
  assert.deepEqual(loi(form({ kieu: "KHONG_DOI", nguoiBan: { loai: "NHA_CUNG_CAP", partyId: "pty-ncc", tyLeMua: "" } })).map((l) => l.truong), ["tyLeMua"]);
  assert.deepEqual(loi(form({ kieu: "KHONG_DOI", nguoiBan: { loai: "TOUR_DAO" } }), null).map((l) => l.truong), ["nguoiBan"], "chưa biết Tour Đảo là hồ sơ nào thì không đoán");
  assert.deepEqual(loi(form({ tyLe: "x", lyDo: "" })).map((l) => l.truong).sort(), ["lyDo", "muc"], "gom nhiều lỗi một lượt");
});

test("mọi tập quyền: cổng ẩn/hiện của khối không bao giờ mở cho tài khoản giữ quyền Đối tác ngoài việc XEM", () => {
  const n = PERMISSION_CODES.length;
  for (let mask = 1; mask < 1 << n; mask++) {
    const perms = PERMISSION_CODES.filter((_, i) => mask & (1 << i));
    const s = staff(...perms);
    if (perms.includes("PARTNER")) {
      assert.equal(duocGhiTay(s, { status: "confirmed", deliveredAt: null }), false, perms.join("+"));
      assert.equal(coXemNguoiBan(s), false, perms.join("+"));
      assert.equal(coODatQuaDoiTac(s), false, perms.join("+"));
    }
  }
});

// Task 14, nợ (e) (T11 M5): khối «Phần đối tác» ở nhánh LỖI chưa biết người xem là văn phòng hay Đối tác (dạng chỉ biết khi tải được). Tiêu đề lỗi phải trung tính — không là «Phần đối tác» (sai với Đối tác) hay «Hoa hồng của bạn» (sai với văn phòng).
test("tiêu đề khối lỗi trung tính: khác tiêu đề văn phòng và tiêu đề Đối tác, không nhắc «đối tác» lẫn «của bạn»", () => {
  assert.equal(TIEU_DE_LOI, "Hoa hồng");
  assert.notEqual(TIEU_DE_LOI, TIEU_DE_VAN_PHONG);
  assert.notEqual(TIEU_DE_LOI, TIEU_DE_DOI_TAC);
  assert.ok(!/đối tác|của bạn/i.test(TIEU_DE_LOI), "không gán nhầm dạng nào cho người xem");
  assert.equal(TIEU_DE_VAN_PHONG, "Phần đối tác", "tiêu đề khi CÓ dữ liệu không đổi");
  assert.equal(TIEU_DE_DOI_TAC, "Hoa hồng của bạn", "tiêu đề khi CÓ dữ liệu không đổi");
});

// Màn Tạo đơn thiết kế lại (18/10/2026), Task 3: nhãn tên / SĐT khách theo việc đã chọn đối tác hay chưa.
test("nhanTenKhach / nhanSdtKhach: nhãn đổi khi đã chọn đối tác (người đặt khác người đi tour)", () => {
  assert.equal(nhanTenKhach(false), "Tên khách đi tour *");
  assert.equal(nhanTenKhach(true), "Tên khách đi tour *");
  assert.equal(nhanSdtKhach(false), "Số điện thoại *");
  assert.equal(nhanSdtKhach(true), "Số điện thoại khách *");
});

// Phán quyết đặc tả mục 6 ("Đối tác, Thực tập"): bảng quyền THẬT có cho Thực tập thấy công tắc "Đơn của" không. Chỉ đọc bảng — không đổi quyền nào.
test("Thực tập (chỉ INTERN) THẤY công tắc «Đơn của» — theo bảng quyền thật, order.create của INTERN là «any» và INTERN không phải Đối tác", () => {
  assert.equal(coODatQuaDoiTac(staff("INTERN")), true, "tài khoản chỉ giữ INTERN thấy công tắc");
  assert.deepEqual(khoiBenDatForm(staff("INTERN"), null), { kieu: "tra-sdt-va-dat-qua" });
  assert.equal(coODatQuaDoiTac(staff("INTERN", "PARTNER")), false, "Thực tập kèm Đối tác (lai) thì không");
});

// Sửa 5 sau rà soát (Ruling R-156): cảnh báo khi hạ mức tay làm tổng hoa hồng nhỏ hơn giảm giá đã áp — không chặn, chỉ báo trước khi lưu.
test("canhBaoHaMucTay: đơn 1.000.000, hoa hồng 10% = 100.000, giảm 100.000; hạ xuống 5% ⇒ báo chênh 50.000; giữ 10% / tăng / Không đổi / ô sai / không người hưởng ⇒ không báo", async () => {
  const { canhBaoHaMucTay } = await import("./phan-doi-tac-hien-thi.ts");
  const vnd = (n: number) => `${n.toLocaleString("vi-VN")} ₫`;
  const dto = { nguoiHuong: { ten: "Đại Lý A" }, dong: [{ serviceId: "s1", thanhTien: 1_000_000, coSoHoaHong: 1_000_000, soKhachTinh: 1, hoaHong: 100_000 }] };
  const f = (p: Partial<FormGhiTay>): FormGhiTay => ({ kieu: "RATE", tyLe: "", moiKhach: "", nguoiBan: { loai: "KHONG_DOI" }, lyDo: "", ...p });
  const cau = canhBaoHaMucTay({ dto, serviceId: "s1", form: f({ tyLe: "5" }), giamGiaHieuLuc: 100_000, dinhDang: vnd });
  assert.ok(cau);
  assert.match(cau, /nhỏ hơn giảm giá đã áp cho đơn/);
  assert.match(cau, /đại lý sẽ phải trả thêm cho công ty phần chênh/);
  assert.ok(cau.includes(vnd(50_000)), cau);
  assert.equal(canhBaoHaMucTay({ dto, serviceId: "s1", form: f({ tyLe: "10" }), giamGiaHieuLuc: 100_000, dinhDang: vnd }), null, "bằng giảm giá: không vượt");
  assert.equal(canhBaoHaMucTay({ dto, serviceId: "s1", form: f({ tyLe: "12" }), giamGiaHieuLuc: 100_000, dinhDang: vnd }), null);
  assert.equal(canhBaoHaMucTay({ dto, serviceId: "s1", form: f({ kieu: "KHONG_DOI" }), giamGiaHieuLuc: 100_000, dinhDang: vnd }), null);
  assert.equal(canhBaoHaMucTay({ dto, serviceId: "s1", form: f({ tyLe: "abc" }), giamGiaHieuLuc: 100_000, dinhDang: vnd }), null, "ô sai: lỗi ô tự nói, không cảnh báo");
  assert.equal(canhBaoHaMucTay({ dto: { ...dto, nguoiHuong: null }, serviceId: "s1", form: f({ tyLe: "5" }), giamGiaHieuLuc: 100_000, dinhDang: vnd }), null);
  assert.ok(canhBaoHaMucTay({ dto, serviceId: "s1", form: f({ kieu: "PER_PAX", moiKhach: "40.000" }), giamGiaHieuLuc: 100_000, dinhDang: vnd })?.includes(vnd(60_000)), "mỗi khách × số khách tính");
  // Dòng khác thiếu mức tính 0 (R-73, như kiểm định kỳ R-ORD-DC1).
  const hai = { ...dto, dong: [...dto.dong, { serviceId: "s2", thanhTien: 500_000, coSoHoaHong: 500_000, soKhachTinh: 1, hoaHong: null }] };
  assert.ok(canhBaoHaMucTay({ dto: hai, serviceId: "s1", form: f({ tyLe: "5" }), giamGiaHieuLuc: 100_000, dinhDang: vnd })?.includes(vnd(50_000)));
});

// ADR-0161 Đ4 (Task 4): màn đơn nói «Hoa hồng vượt thành tiền — Kế toán xem lại» thay cho giá đại lý âm. DTO và sổ không đổi; chỉ đổi chữ hiển thị.
test("chuGiaDaiLy: dòng vượt thành tiền ⇒ câu cảnh báo, không bao giờ hiện số âm; thiếu mức ⇒ «—»; bằng thành tiền ⇒ 0đ", async () => {
  const { CAU_HOA_HONG_VUOT, chuGiaDaiLy } = await import("./phan-doi-tac-hien-thi.ts");
  const { nhanDong } = await import("./so-dai-ly-nhan.ts");
  const f = (n: number) => `${nhanDong(n)}đ`;
  assert.equal(CAU_HOA_HONG_VUOT, "Hoa hồng vượt thành tiền — Kế toán xem lại");
  assert.equal(chuGiaDaiLy({ thanhTien: 600_000, hoaHong: 1_000_000, giaDaiLy: -400_000 }, f), CAU_HOA_HONG_VUOT);
  assert.equal(chuGiaDaiLy({ thanhTien: 600_000, hoaHong: 600_001, giaDaiLy: -1 }, f), CAU_HOA_HONG_VUOT, "vượt 1 đồng cũng báo");
  assert.equal(chuGiaDaiLy({ thanhTien: 600_000, hoaHong: null, giaDaiLy: null }, f), "—", "thiếu mức: giữ «—» như cũ");
  assert.equal(chuGiaDaiLy({ thanhTien: 600_000, hoaHong: 600_000, giaDaiLy: 0 }, f), "0đ", "bằng thành tiền là không vượt");
  assert.equal(chuGiaDaiLy({ thanhTien: 600_000, hoaHong: 100_000, giaDaiLy: 500_000 }, f), "500.000đ");
  assert.doesNotMatch(chuGiaDaiLy({ thanhTien: 600_000, hoaHong: 1_000_000, giaDaiLy: -400_000 }, f), /-|−/, "không dấu trừ");
});

test("chuTongGiaDaiLy: có một dòng vượt thì câu cảnh báo dù tổng dương; không dòng vượt thì như cũ (Chưa đủ mức khi tổng null)", async () => {
  const { CAU_HOA_HONG_VUOT, chuTongGiaDaiLy } = await import("./phan-doi-tac-hien-thi.ts");
  const { nhanDong } = await import("./so-dai-ly-nhan.ts");
  const f = (n: number) => `${nhanDong(n)}đ`;
  const vuot = { thanhTien: 300_000, hoaHong: 500_000 };
  const dung = { thanhTien: 1_000_000, hoaHong: 100_000 };
  // Tổng dương dù một dòng vượt: 1.000.000 − 100.000 + 300.000 − 500.000 = 700.000.
  assert.equal(chuTongGiaDaiLy({ giaDaiLy: 700_000 }, [dung, vuot], f), CAU_HOA_HONG_VUOT);
  assert.equal(chuTongGiaDaiLy({ giaDaiLy: 900_000 }, [dung], f), "900.000đ");
  assert.equal(chuTongGiaDaiLy({ giaDaiLy: null }, [dung, { thanhTien: 1, hoaHong: null }], f), "Chưa đủ mức");
  assert.equal(chuTongGiaDaiLy({ giaDaiLy: 0 }, [{ thanhTien: 600_000, hoaHong: 600_000 }], f), "0đ", "bằng thành tiền: không vượt, 0 là số thật");
  // Vừa vượt vừa thiếu mức: câu vượt thắng (cụ thể hơn «Chưa đủ mức», và cùng thứ tự với chuGiaDaiLy). Ghi ở sổ thi công.
  assert.equal(chuTongGiaDaiLy({ giaDaiLy: null }, [vuot, { thanhTien: 1, hoaHong: null }], f), CAU_HOA_HONG_VUOT);
  assert.equal(chuTongGiaDaiLy({ giaDaiLy: 0 }, [], f), "0đ", "đơn không dòng nào (không người hưởng): số thật");
});

// N5 (9/11/2026): nút «Điền thông tin đối tác» — chỉ khi ĐÃ chọn «Qua đối tác» VÀ người dùng thuộc văn phòng có ô party.view (cùng cổng GET /api/parties/:id); Thực tập không thấy.
test("hienNutDienDoiTac: văn phòng có party.view + đã chọn đối tác → hiện; chưa chọn, Thực tập, Đối tác → ẩn", () => {
  for (const q of [["SALES"], ["ADMIN"], ["SUPER_ADMIN"]] as PermissionCode[][]) {
    assert.equal(hienNutDienDoiTac(staff(...q), AGENCY), true, q.join("+"));
    assert.equal(hienNutDienDoiTac(staff(...q), null), false, `${q.join("+")} chưa chọn đối tác`);
  }
  assert.equal(hienNutDienDoiTac(staff("INTERN"), AGENCY), false, "Thực tập không có ô party.view");
  assert.equal(hienNutDienDoiTac(staff("PARTNER"), AGENCY), false, "tài khoản chỉ giữ quyền Đối tác không thấy nút này");
  // Tài khoản lai Bán hàng + Đối tác không có ô «Đặt qua đối tác» (coODatQuaDoiTac = false) nên không bao giờ có `daChonBenDat` — nút không tới được dù luật nút chỉ hỏi văn phòng + party.view.
  assert.equal(coODatQuaDoiTac(staff("SALES", "PARTNER")), false);
});

test("hienNutDienDoiTac: khớp đúng cổng của GET /api/parties/:id trên mọi tập quyền (văn phòng + party.view)", () => {
  const n = PERMISSION_CODES.length;
  for (let mask = 0; mask < 1 << n; mask++) {
    const q = PERMISSION_CODES.filter((_, i) => mask & (1 << i));
    const w = staff(...q);
    if (hienNutDienDoiTac(w, AGENCY)) assert.ok(isOffice(w) && can(w, "party.view"), q.join("+"));
  }
  assert.match(CAU_DOI_TAC_CHUA_CO_SDT, /chưa có số điện thoại/);
});

// Việc 3 (kế hoạch 16 việc, 21/11/2026): ô «Tìm đối tác» của form lập đơn nhận cả số điện thoại. Nhánh tìm theo số chỉ mở cho người VỐN tra được hồ sơ theo số
// (cùng cổng GET /api/parties/lookup: văn phòng + party.view) — Thực tập qua cổng tìm người hưởng nhưng không có party.view, nên không được thêm lối «số này của ai».
test("traDoiTacTheoSo: đúng cổng tra hồ sơ theo số (văn phòng + party.view) trên mọi tập quyền; Thực tập, Đối tác không", () => {
  for (const q of [["SALES"], ["ADMIN"], ["SUPER_ADMIN"], ["ACCOUNTING"]] as PermissionCode[][]) assert.equal(traDoiTacTheoSo(staff(...q)), true, q.join("+"));
  for (const q of [["INTERN"], ["PARTNER"], ["FIELD"], ["HR"], ["DRIVER"]] as PermissionCode[][]) assert.equal(traDoiTacTheoSo(staff(...q)), false, q.join("+"));
  const n = PERMISSION_CODES.length;
  for (let mask = 0; mask < 1 << n; mask++) {
    const w = staff(...PERMISSION_CODES.filter((_, i) => mask & (1 << i)));
    assert.equal(traDoiTacTheoSo(w), isOffice(w) && can(w, "party.view"));
  }
});

test("soTimDoiTac: số Việt Nam đầy đủ (0…, +84…, có dấu cách / chấm / gạch) → số đã chuẩn hoá; tên, số thiếu chữ số, hoặc người không tra được theo số → null", () => {
  const ban = staff("SALES");
  assert.equal(soTimDoiTac(ban, "0905123456"), "0905123456");
  assert.equal(soTimDoiTac(ban, "+84 905 123 456"), "0905123456");
  assert.equal(soTimDoiTac(ban, "0905.123.456"), "0905123456");
  assert.equal(soTimDoiTac(ban, " 0905-123-456 "), "0905123456");
  assert.equal(soTimDoiTac(ban, "Đại lý Biển Xanh"), null, "tên ⇒ tìm theo tên như cũ");
  assert.equal(soTimDoiTac(ban, "0905"), null, "số thiếu chữ số ⇒ không tìm theo số");
  assert.equal(soTimDoiTac(ban, ""), null);
  assert.equal(soTimDoiTac(staff("INTERN"), "0905123456"), null, "Thực tập: không có lối tìm theo số");
});

test("chuOTimDoiTac: người tìm được theo số thấy nhãn + chữ gợi ý nói cả số điện thoại; còn lại giữ chữ cũ (chỉ theo tên)", () => {
  assert.deepEqual(chuOTimDoiTac(true), { nhan: "Tìm đối tác theo tên hoặc số điện thoại", goiY: "Gõ tên hoặc số điện thoại" });
  assert.deepEqual(chuOTimDoiTac(false), { nhan: "Tìm đối tác theo tên", goiY: "Gõ tên đại lý / cộng tác viên" });
});

test("cauTimDoiTacRong: ô trống, không thấy theo tên / số, và số gõ chưa đủ chữ số (chỉ người tìm được theo số mới được nhắc gõ đủ)", () => {
  assert.equal(cauTimDoiTacRong("", true), "Chưa có đối tác nào được hưởng hoa hồng.");
  assert.equal(cauTimDoiTacRong("  ", false), "Chưa có đối tác nào được hưởng hoa hồng.");
  assert.equal(cauTimDoiTacRong("Biển Xanh", false), "Không có đối tác nào tên như vậy.");
  assert.equal(cauTimDoiTacRong("Biển Xanh", true), "Không có đối tác nào có tên hoặc số điện thoại này.");
  assert.equal(cauTimDoiTacRong("0905123456", true), "Không có đối tác nào có tên hoặc số điện thoại này.", "số đủ mà không thấy");
  assert.equal(cauTimDoiTacRong("0905 12", true), "Gõ đủ 10 số để tìm theo số điện thoại.");
  assert.equal(cauTimDoiTacRong("+84 9", true), "Gõ đủ 10 số để tìm theo số điện thoại.");
  assert.equal(cauTimDoiTacRong("0905 12", false), "Không có đối tác nào tên như vậy.", "Thực tập không tìm theo số nên không được nhắc gõ số");
});

test("baoDoiTacChuaCoSdt: người xem sửa được hồ sơ → câu + lối «Thêm số ở Danh bạ»; không sửa được (hồ sơ gắn tài khoản) → nói rõ ai thêm được số + lối mở hồ sơ; không bao giờ tự chép số", () => {
  const sua = baoDoiTacChuaCoSdt({ id: "pty-1", editable: true });
  assert.deepEqual(sua, { cau: CAU_DOI_TAC_CHUA_CO_SDT, nhanLienKet: "Thêm số ở Danh bạ", href: "/parties?id=pty-1" });
  const khong = baoDoiTacChuaCoSdt({ id: "pty-1", editable: false });
  assert.deepEqual(khong, { cau: `${CAU_DOI_TAC_CHUA_CO_SDT} Nhờ Quản trị hoặc Quản trị hệ thống thêm số.`, nhanLienKet: "Mở hồ sơ ở Danh bạ", href: "/parties?id=pty-1" });
  assert.equal(baoDoiTacChuaCoSdt({ id: "a b&c", editable: true }).href, "/parties?id=a%20b%26c", "mã hồ sơ được mã hoá vào đường dẫn");
});

test("ADR-0251 Q1.2: hienPhiBenDat — chỉ đơn phí bên đặt trả CÓ dòng phí; chuTraCongTy — số máy chủ, thiếu mức «Chưa đủ mức», phí chưa tính «—»", () => {
  assert.equal(hienPhiBenDat({ phiBenDatTra: true, phiDuaDon: { dong: [1] } }), true);
  assert.equal(hienPhiBenDat({ phiBenDatTra: true, phiDuaDon: { dong: [] } }), false, "đơn không đưa đón: khối như cũ");
  assert.equal(hienPhiBenDat({ phiBenDatTra: true, phiDuaDon: null }), false);
  assert.equal(hienPhiBenDat({ phiBenDatTra: false, phiDuaDon: { dong: [1] } }), false, "đơn luật cũ: khối như cũ");
  const vnd = (n: number) => `${n} ₫`;
  assert.equal(chuTraCongTy({ traCongTy: 950_000, tong: { giaDaiLy: 900_000 } }, vnd), "950000 ₫");
  assert.equal(chuTraCongTy({ traCongTy: null, tong: { giaDaiLy: null } }, vnd), "Chưa đủ mức");
  assert.equal(chuTraCongTy({ traCongTy: null, tong: { giaDaiLy: 900_000 } }, vnd), "—");
  assert.equal(NHAN_DOI_TAC_TRA_CONG_TY, "Đối tác trả Công ty");
});
