// GIAO DIỆN «XOÁ» HỒ SƠ / TÀI KHOẢN VÀ TRANG «DỮ LIỆU ĐÃ XOÁ» (ADR-0238 Phần 2, Task 7 Bước 1; ADR-0238 Đ6 «lọc theo loại»; ADR-0240 Đ4 tên trang): phần thuần dùng ở web/parties.ts,
// web/thung-rac.ts. Thuần, không I/O. Import kèm đuôi .ts. Test cạnh tệp: du-lieu-da-xoa-hien-thi.test.ts.
// Tệp riêng, không gộp vào thung-rac.ts / thung-rac-ho-so.ts: giữ các tệp đó gọn cho gói trang khác; trang Đơn hàng (trần dư 0 byte) không nạp tệp này.
// Chữ người dùng thấy (nhãn lọc, kiểu hồ sơ): tên khái niệm có sẵn ở bảng tham chiếu («Đơn hàng», «Hồ sơ», «Tài khoản», «Cá nhân», «Tổ chức», «Tất cả»; Phần 3: «Dịch vụ», «Vai người dùng»
// — tên thẻ đã chốt của trang Hoa hồng đối tác, không «Vai trò» vì trang này còn lối «Quyền xoá theo vai trò» theo nghĩa vai của tài khoản —, «Cấp độ đại lý», «Mức hoa hồng»).
import { can, type PermissionHolder } from "./permissions.ts";
import { quyenXoaCauHinhHoaHong, quyenXoaDichVu, quyenXoaHoSo } from "./quyen-xoa.ts";
import { CHU_KHONG_NEU_LY_DO } from "./thung-rac.ts";

/**
 * Mười một loại khối của trang, đúng thứ tự khối trên trang: ba của Phần 1, 2; bốn loại cấu hình của Phần 3 (ADR-0238 Phần 3, Task 5a Bước 2); rồi bốn khối của ADR-0247 — «Xe», «Giấy tờ
 * xe», «Giấy tờ của hồ sơ» (giấy tờ của hồ sơ là người và là tổ chức CHUNG một khối; hai bảng dấu riêng ở cơ sở dữ liệu), «Địa điểm». Nhãn bốn khối mới: chữ của ADR-0247 Đ1, Đ2 —
 * CHỜ CHỦ CHỌN, gói GHÉP khai bảng tham chiếu.
 */
export const LOAI_DA_XOA = ["don", "ho_so", "tai_khoan", "dich_vu", "loai_doi_tac", "cap", "muc", "xe", "giay_to_xe", "giay_to_ho_so", "dia_diem", "phieu_dang_ky", "chuyen_xe", "diem_den", "khu_vuc", "nhom_dich_vu", "dac_diem"] as const;
export type LoaiDaXoa = (typeof LOAI_DA_XOA)[number];
export const NHAN_LOAI_DA_XOA: Readonly<Record<LoaiDaXoa, string>> = {
  don: "Đơn hàng", ho_so: "Hồ sơ", tai_khoan: "Tài khoản", dich_vu: "Dịch vụ", loai_doi_tac: "Vai người dùng", cap: "Cấp độ đại lý", muc: "Mức hoa hồng",
  xe: "Xe", giay_to_xe: "Giấy tờ xe", giay_to_ho_so: "Giấy tờ của hồ sơ", dia_diem: "Địa điểm",
  phieu_dang_ky: "Phiếu đăng ký", // ADR-0264 Đ2 — CHỜ CHỦ CHỌN («Chữ trên màn» của ADR)
  // ADR-0267 bản một — năm khối mới, CHỜ CHỦ CHỌN (AI viết 2026-12-12; tên loại đã có ở bảng tham chiếu).
  chuyen_xe: "Chuyến xe", diem_den: "Điểm đến", khu_vuc: "Khu vực", nhom_dich_vu: "Nhóm dịch vụ", dac_diem: "Đặc điểm dịch vụ",
};
export type LocDaXoa = "tat-ca" | LoaiDaXoa;

/** Hàng nút lọc: «Tất cả» rồi từng loại; số đếm chỉ hiện khi khối đó đã tải xong (null / thiếu = chưa biết, không đoán 0). */
export function nutLocDaXoa(dem: Partial<Record<LoaiDaXoa, number | null>>): { khoa: LocDaXoa; nhan: string }[] {
  return [
    { khoa: "tat-ca", nhan: "Tất cả" },
    ...LOAI_DA_XOA.map((l) => {
      const n = dem[l];
      return { khoa: l, nhan: typeof n === "number" ? `${NHAN_LOAI_DA_XOA[l]} (${n})` : NHAN_LOAI_DA_XOA[l] };
    }),
  ];
}

/**
 * Các loại đã tải xong mà không có gì: ở «Tất cả» không dựng khối, không nút lọc, chỉ kể tên trong MỘT câu (chủ dự án 26/12/2026: chỉ hiện loại có dữ liệu). Khối chưa tải xong (thiếu) hay
 * tải lỗi (null) không tính là trống — vẫn hiện để thấy khung chờ, câu lỗi và «Thử lại». Chọn đích danh một loại (`?loai=`) thì khối đó luôn hiện.
 */
export const loaiTrongDaXoa = (dem: Partial<Record<LoaiDaXoa, number | null>>, thay: readonly LoaiDaXoa[]): LoaiDaXoa[] => thay.filter((l) => dem[l] === 0);
/** Câu gộp các loại trống; rỗng = không có loại nào trống. */
export const cauLoaiTrong = (trong: readonly LoaiDaXoa[], tongLoai: number): string =>
  trong.length === 0 ? "" : trong.length === tongLoai ? "Chưa có dữ liệu nào đã xoá." : `Chưa có gì đã xoá ở: ${trong.map((l) => NHAN_LOAI_DA_XOA[l]).join(", ")}.`;

/** Khối của loại `loai` hiện khi lọc «Tất cả» hoặc đúng loại đó. */
export const hienKhoiDaXoa = (loc: LocDaXoa, loai: LoaiDaXoa): boolean => loc === "tat-ca" || loc === loai;

/** Lọc đọc từ địa chỉ (`?loai=`): chỉ nhận khoá đã biết (so từng chữ, không tra thuộc tính đối tượng); lạ / thiếu ⇒ «Tất cả». */
export const locDaXoaHopLe = (x: unknown): LocDaXoa => (x === "tat-ca" || (LOAI_DA_XOA as readonly unknown[]).includes(x) ? (x as LocDaXoa) : "tat-ca");

/** Lý do của một dòng: người xoá để trống (cột `reason` NULL — 0198) ⇒ «Không nêu lý do», cùng chữ với Thùng rác đơn và nhật ký. */
export const chuLyDoDaXoa = (lyDo: string | null): string => lyDo ?? CHU_KHONG_NEU_LY_DO;

/** Kiểu hồ sơ (`party_kind`) bằng lời; mã lạ ⇒ chuỗi rỗng (không bao giờ lộ mã thô). */
export const nhanKieuHoSo = (loai: string): string => (loai === "PERSON" ? "Cá nhân" : loai === "ORGANIZATION" ? "Tổ chức" : "");

/**
 * Màn hồ sơ (web/parties.ts) đặt gì ở chỗ nút «Xoá»: `"xoa"` khi CHÍNH hàm quyền của máy chủ (`quyenXoaHoSo`) cho phép; `"sang-tai-khoan"` khi hàm từ chối VÌ hồ sơ gắn tài khoản (hồ sơ đó chỉ
 * xoá qua lệnh xoá tài khoản — máy chủ trả 409 dẫn sang) VÀ người xem mở được Quản lý tài khoản (ô `account.view` — cùng ô chốt trang đó); còn lại `null` (không hiện gì). Máy chủ luôn hỏi lại.
 */
export function cachXoaHoSo(who: PermissionHolder, hs: { ganTaiKhoan: boolean; congTyChu: boolean; daGop: boolean }): "xoa" | "sang-tai-khoan" | null {
  const q = quyenXoaHoSo(who, hs);
  if (q.duoc) return "xoa";
  return q.ma === "ho_so_gan_tai_khoan" && can(who, "account.view") ? "sang-tai-khoan" : null;
}

// ---- Nút «Xoá» của bốn loại cấu hình (ADR-0238 Phần 3, Task 5a Bước 1): hiện khi bản ghi ĐÃ TẮT (cùng định nghĩa máy chủ) VÀ CHÍNH hàm quyền của máy chủ cho phép. -----------------
// Điều kiện «không còn gì đang áp theo» chỉ máy chủ biết ⇒ hộp hiện nguyên câu 409 «còn vướng» / 503 máy chủ trả. Mức hoa hồng: luật việc của dòng (`viecDongMuc`, hoa-hong-hien-thi.ts).
/** Dịch vụ (ADR-0242 Đ3.1): chỉ `quyenXoaDichVu` — không còn đòi «Ngừng bán» trước; lô Xoá của máy chủ tự ngừng bán. */
export const coNutXoaDichVu = (who: PermissionHolder): boolean => quyenXoaDichVu(who).duoc;
/** Vai trò (thẻ «Vai người dùng»): không phải vai có sẵn, đã tắt (`dangBat` = cả hai cờ; lệch một cờ máy chủ trả 409 «chưa tắt») VÀ `quyenXoaCauHinhHoaHong`. */
export const coNutXoaLoai = (who: PermissionHolder, l: { coSan: boolean; dangBat: boolean }): boolean => !l.coSan && !l.dangBat && quyenXoaCauHinhHoaHong(who).duoc;
/** Cấp độ đại lý: đã khoá VÀ `quyenXoaCauHinhHoaHong`. */
export const coNutXoaCap = (who: PermissionHolder, c: { dangBat: boolean }): boolean => !c.dangBat && quyenXoaCauHinhHoaHong(who).duoc;

// ---- Dải «Hồ sơ này đã bị xoá.» trên màn hồ sơ (đợt sửa cuối Task 7b mục 16; ADR-0238 Đ1, Đ6 — Toàn quyền mở thẳng hồ sơ đã xoá; khuôn dải trên đơn đã xoá của Phần 1) -----------------
/** Hậu quả trong hộp «Khôi phục hồ sơ <tên>?» — MỘT bản cho trang «Dữ liệu đã xoá» và dải trên hồ sơ. */
export const HAU_QUA_KHOI_PHUC_HO_SO = "Hồ sơ trở lại y nguyên như trước khi xoá và hiện lại ở Danh bạ, ô chọn, tìm kiếm của người được xem hồ sơ.";
/** Hồ sơ bị xoá cùng tài khoản chỉ khôi phục qua tài khoản — câu 409 `khoi_phuc_qua_tai_khoan` của máy chủ và chữ trên dải hồ sơ (một bản; CHỜ CHỦ CHỌN — bảng tham chiếu). */
export const CAU_KHOI_PHUC_QUA_TAI_KHOAN = "Hồ sơ này bị xoá cùng tài khoản của nó. Hãy khôi phục tài khoản ở khối «Tài khoản»; hồ sơ trở lại cùng tài khoản.";
/**
 * Dải trên hồ sơ đã xoá đặt gì cạnh câu «Hồ sơ này đã bị xoá.»: `"khoi-phuc"` ⇒ nút «Khôi phục» (đường `POST /api/parties/:id/khoi-phuc` nhận được); `"qua-tai-khoan"` ⇒ câu
 * CAU_KHOI_PHUC_QUA_TAI_KHOAN + lối sang trang «Dữ liệu đã xoá» (hồ sơ gắn tài khoản — máy chủ trả 409 nếu khôi phục riêng); `null` ⇒ không gì (thiếu ô `data.restore`, hoặc hồ sơ phụ đã gộp —
 * nó ra khỏi Thùng rác cùng hồ sơ chính, dải «Đã gộp vào …» có lối sang đó). Máy chủ luôn hỏi lại.
 */
export function cachKhoiPhucHoSo(who: PermissionHolder, hs: { ganTaiKhoan: boolean; daGop: boolean }): "khoi-phuc" | "qua-tai-khoan" | null {
  if (!can(who, "data.restore") || hs.daGop) return null;
  return hs.ganTaiKhoan ? "qua-tai-khoan" : "khoi-phuc";
}

// ---- Hộp «Khôi phục» của bốn loại cấu hình ở trang «Dữ liệu đã xoá» (ADR-0238 Phần 3, Task 5a Bước 2). CHỜ CHỦ CHỌN (AI viết 2026-12-05), khai bảng tham chiếu «Hộp xác nhận «Xoá» và
// «Khôi phục»». Khôi phục không tự bật lại gì (ADR-0164 Đ5; kế hoạch Phần 3 «Mục tiêu»): dịch vụ vẫn ngừng bán và mang giá đang có trên Google Sheet (chủ chọn P3-1, 2026-12-03); vai trò vẫn tắt;
// cấp vẫn khoá; mức giữ thời hạn cũ (đã ngừng hoặc đã thay) nên không áp cho đơn mới. ----------------------------------------------------------------------------------------
export const HAU_QUA_KHOI_PHUC_DICH_VU = "Dịch vụ trở lại màn «Dịch vụ & giá» nhưng vẫn ngừng bán, giữ nguyên tên và giá như lúc xoá. Muốn bán lại thì bấm «Mở bán lại».";
export const HAU_QUA_KHOI_PHUC_LOAI = "Vai trò trở lại trang «Hoa hồng đối tác» nhưng vẫn tắt. Muốn dùng lại thì bấm «Bật» ở thẻ «Vai người dùng».";
export const HAU_QUA_KHOI_PHUC_CAP = "Cấp độ đại lý trở lại trang «Hoa hồng đối tác» nhưng vẫn khoá. Muốn dùng lại thì bấm «Mở lại cấp».";
export const HAU_QUA_KHOI_PHUC_MUC = "Mức trở lại bảng hoa hồng với đúng thời hạn cũ (đã ngừng hoặc đã thay), nên không áp cho đơn mới.";

// ---- Hộp «Khôi phục» của bốn khối ADR-0247 ở trang «Dữ liệu đã xoá». CHỜ CHỦ CHỌN (AI viết 2026-12-08), gói GHÉP khai bảng tham chiếu. Khôi phục không tự bật lại gì (ADR-0247 Đ3): xe
// vẫn ngừng dùng; địa điểm vẫn ngưng dùng; giấy tờ trở về như một dòng đã huỷ trong lịch sử, không thành hiện hành (ADR-0247 «Hệ quả chủ cần biết»). --------------------------------
export const HAU_QUA_KHOI_PHUC_XE = "Xe trở lại màn «Xe & giấy tờ» cùng giấy tờ và lịch bận của nó nhưng vẫn ngừng dùng. Muốn dùng lại thì mở xe, bấm «Dùng lại xe».";
export const HAU_QUA_KHOI_PHUC_GIAY_TO_XE = "Giấy tờ trở lại lịch sử giấy tờ của xe như một dòng đã huỷ, không thành giấy tờ hiện hành. Muốn dùng tiếp thì nhập dòng mới.";
export const HAU_QUA_KHOI_PHUC_GIAY_TO_HO_SO = "Giấy tờ trở lại lịch sử giấy tờ của hồ sơ như một dòng đã huỷ, không thành giấy tờ hiện hành. Muốn dùng tiếp thì nhập dòng mới.";
// ADR-0264 Đ2 mục 6 — CHỜ CHỦ CHỌN (AI viết 2026-12-10), khai bảng tham chiếu. Phiếu về đúng trạng thái đang có; email nhả lúc xoá được giữ lại nếu chưa ai dùng; lời mời vào tổ chức không giữ lại.
export const HAU_QUA_KHOI_PHUC_PHIEU = "Phiếu trở lại hàng chờ ở đúng trạng thái trước khi xoá, và email của phiếu được giữ chỗ lại. Lời mời vào tổ chức đã trả lại lúc xoá thì không giữ lại.";
export const HAU_QUA_KHOI_PHUC_PHIEU_CO_TAI_KHOAN = "Phiếu trở lại hàng chờ cùng tài khoản và hồ sơ của nó. Tài khoản vẫn ngưng như trước khi xoá; người đăng ký đặt PIN để dùng.";
export const HAU_QUA_KHOI_PHUC_DIA_DIEM = "Địa điểm trở lại màn «Địa điểm» nhưng vẫn ngưng dùng. Muốn dùng lại thì bấm «Sửa», tích «Đang dùng» rồi lưu.";

// ---- Hộp «Khôi phục» của năm khối ADR-0267 bản một. CHỜ CHỦ CHỌN (AI viết 2026-12-12), khai bảng tham chiếu. Khôi phục không tự bật lại gì (ADR-0267 Đ3): chuyến về đúng trạng thái
// cũ (đã huỷ hoặc đã kết thúc); điểm đến, nhóm, đặc điểm vẫn tắt; khu vực vẫn ngưng. ---------------------------------------------------------------------------------------
export const HAU_QUA_KHOI_PHUC_CHUYEN_XE = "Chuyến trở lại màn «Điều phối xe» ở đúng trạng thái trước khi xoá (đã huỷ hoặc đã kết thúc), không chạy lại.";
export const HAU_QUA_KHOI_PHUC_DIEM_DEN = "Điểm đến trở lại màn «Điểm đến» nhưng vẫn tắt. Muốn dùng lại thì bấm «Sửa», bật lại rồi lưu.";
export const HAU_QUA_KHOI_PHUC_KHU_VUC = "Khu vực trở lại màn «Địa điểm» nhưng vẫn ngưng. Muốn dùng lại thì bấm «Sửa», bật lại rồi lưu.";
export const HAU_QUA_KHOI_PHUC_NHOM = "Nhóm trở lại màn «Dịch vụ & giá» nhưng vẫn tắt và không có dịch vụ nào. Muốn dùng lại thì bật nhóm rồi xếp dịch vụ vào.";
export const HAU_QUA_KHOI_PHUC_DAC_DIEM = "Đặc điểm trở lại màn «Đặc điểm dịch vụ» nhưng vẫn tắt, các giá trị của nó cũng vẫn tắt. Muốn dùng lại thì bật đặc điểm và từng giá trị.";
