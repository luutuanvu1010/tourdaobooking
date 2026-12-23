// ĐIỀU KIỆN CHẶN «XOÁ» HỒ SƠ VÀ TÀI KHOẢN (ADR-0238 Phần 2; ADR-0164 Đ2, Đ4; kế hoạch docs/superpowers/plans/2026-12-03-xoa-du-lieu-phan-2-ho-so-tai-khoan.md mục «Quyết định»;
// ruling 6 của sổ điều phối): dấu của CÂU GÁC trong lô Xoá, hàm dịch lỗi, câu 409 «còn vướng», phần chung của ba tệp route Thùng rác. Thuần, không I/O (câu hỏi CSDL chỉ tới qua hàm
// truyền vào). Import kèm đuôi .ts. Test cạnh tệp: thung-rac-ho-so.test.ts.
//
// Khuôn câu gác của Phần 1 (`DAU_CHAN_XOA` ở thung-rac.ts): module chủ dữ liệu công bố một câu CHƯA CHẠY `SELECT json_extract('{}', '<dấu>') WHERE <cùng biểu thức với câu đọc>`
// — điều kiện đúng thì `json_extract` với đường dẫn hỏng NÉM LỖI ⇒ cả lô Xoá lui. Câu gác đứng TRƯỚC câu chèn dòng Thùng rác trong CÙNG lô: lệnh khác chen vào giữa lúc đọc và lúc ghi
// vẫn bị chặn. MỖI LÝ DO MỘT DẤU; dấu là MỘT nguồn cho bên dựng câu (repository của từng module) và bên dịch lỗi (route Xoá — Task 3). Câu đếm và câu gác dựng từ CÙNG một hằng
// biểu thức (`cauDemVuongMau` / `gacTuDem`): bài src/thung-rac-ho-so-cau-gac.test.ts so từng chữ.
// Tách khỏi thung-rac.ts: tệp đó nằm trong gói trang Đơn hàng (trần dư 0 byte); tệp này giao diện chưa nạp (Task 7 quyết).
import type { LenhThungRacInput } from "./contracts.ts";
import { error } from "./http.ts";
import { can, type PermissionHolder } from "./permissions.ts";
import type { MaTuChoiXoa } from "./quyen-xoa.ts";
import { CAU_DA_XOA, HTTP_DA_XOA, MA_DA_XOA } from "./thung-rac.ts";

/**
 * Thứ tự khoá = thứ tự câu hiện cho người dùng. Mã cuối (`tap_ho_so_doi`, `ho_so_tai_khoan_doi`, `tra_sau_doi`, `dieu_khoan_doi`) chỉ có ở câu gác: dữ kiện vừa đổi giữa lúc đọc và lúc ghi
 * (không phải một điều kiện có số đếm) — route đọc lại rồi trả câu mới.
 */
export const DAU_VUONG_XOA = {
  don_chua_xoa: "vuong_xoa_don_chua_xoa",
  don_dang_lam: "vuong_xoa_don_nguoi_lap",
  don_dang_phu_trach: "vuong_xoa_don_dang_phu_trach",
  ban_hang_phu_trach: "vuong_xoa_ban_hang_phu_trach",
  ban_hang_duoc_moi: "vuong_xoa_duoc_moi_ban_hang",
  chuyen_chua_xong: "vuong_xoa_chuyen_chua_xong",
  xe_dang_dung: "vuong_xoa_xe_dang_dung",
  chi_phi_chua_chot: "vuong_xoa_chi_phi_xe_chua_chot", // ruling 37(a)
  so_du: "vuong_xoa_so_du_cong_no",
  tra_sau_con_no: "vuong_xoa_tra_sau_con_no",
  han_muc_tra_sau: "vuong_xoa_han_muc_tra_sau",
  dieu_chinh_cho_duyet: "vuong_xoa_dieu_chinh_cho_duyet", // bổ sung ruling 38 — lớp chặn khoản chờ
  khoan_thu_cho_xac_nhan: "vuong_xoa_khoan_thu_cho_xac_nhan",
  khoan_nop_cho_xac_nhan: "vuong_xoa_khoan_nop_cho_xac_nhan",
  dieu_khoan_cung_ung: "vuong_xoa_dieu_khoan_cung_ung",
  don_cho_chup_bu: "vuong_xoa_don_cho_chup_bu",
  muc_hoa_hong_rieng: "vuong_xoa_muc_hoa_hong_rieng",
  cap_rieng: "vuong_xoa_cap_rieng",
  quan_ly_to_chuc: "vuong_xoa_quan_ly_to_chuc",
  quan_he_mo: "vuong_xoa_quan_he_mo",
  phieu_dang_ky: "vuong_xoa_phieu_dang_ky",
  loi_moi_dang_giu: "vuong_xoa_loi_moi_dang_giu_cho",
  yeu_cau_chuyen_mo: "vuong_xoa_yeu_cau_doi_nguoi_quan_ly",
  phieu_ho_tro: "vuong_xoa_phieu_ho_tro",
  toan_quyen_cuoi: "vuong_xoa_toan_quyen_cuoi",
  quan_tri_cuoi: "vuong_xoa_quan_tri_cuoi",
  // ADR-0238 Phần 3, Task 2 — XOÁ DỊCH VỤ: «không còn gì đang áp theo» (kế hoạch «Quyết định»; ruling 3, 14). Tiền tố dv_. `dv_don_o_thung_rac` CHỈ ĐẾM (tập con của
  // `dv_don_chua_xong` — câu gác của mã đó phủ cả đơn ở Thùng rác), không có câu gác riêng.
  dv_don_chua_xong: "vuong_xoa_dv_don_chua_xong",
  dv_don_o_thung_rac: "vuong_xoa_dv_don_o_thung_rac",
  dv_muc_hoa_hong: "vuong_xoa_dv_muc_hoa_hong",
  dv_dieu_khoan: "vuong_xoa_dv_dieu_khoan_ncc",
  dv_luat_ban: "vuong_xoa_dv_luat_ban",
  dv_tra_sau: "vuong_xoa_dv_dau_tra_sau",
  dv_tra_checkin: "vuong_xoa_dv_dau_tra_checkin",
  dv_gia_mua_vu: "vuong_xoa_dv_gia_mua_vu_dang_ap",
  dv_gia_mua_vu_cho_duyet: "vuong_xoa_dv_gia_mua_vu_cho_duyet",
  dv_chinh_sach_gia: "vuong_xoa_dv_chinh_sach_gia", // ADR-0266 «Chỗ phải chạm»: chính sách giá đang áp, sắp áp hoặc chờ duyệt có dòng cho dịch vụ
  dv_ngung_ban_ngay: "vuong_xoa_dv_ngung_ban_ngay",
  dv_chuong_trinh_phi: "vuong_xoa_dv_chuong_trinh_mien_phi",
  dv_phi_don: "vuong_xoa_dv_muc_phi_dua_don",
  dv_lo_ve: "vuong_xoa_dv_lo_ve_con_ve",
  // ADR-0238 Phần 3, Task 3 — XOÁ VAI TRÒ (loại đối tác): «không còn gì đang áp theo» (kế hoạch «Quyết định»; ruling 10). Tiền tố ld_, dấu vuong_xoa_ldt_… (không lồng dấu nào).
  // `ld_ho_so_da_xoa` CHỈ ĐẾM (tập con của `ld_ho_so_mang` — câu gác của mã đó đếm cả hồ sơ đã xoá).
  ld_ho_so_mang: "vuong_xoa_ldt_ho_so_mang_vai",
  ld_ho_so_da_xoa: "vuong_xoa_ldt_trong_do_ho_so_da_xoa",
  ld_muc_hoa_hong: "vuong_xoa_ldt_muc_hoa_hong",
  ld_gan_cap: "vuong_xoa_ldt_gan_cap_do",
  ld_luat_ban: "vuong_xoa_ldt_luat_ban",
  ld_cap_tu_dang_ky: "vuong_xoa_ldt_cap_tu_dang_ky",
  ld_phieu_dang_ky: "vuong_xoa_ldt_phieu_dang_ky",
  ld_mo_dang_ky: "vuong_xoa_ldt_mo_dang_ky",
  // ADR-0238 Phần 3, Task 3 — XOÁ CẤP ĐỘ ĐẠI LÝ. Tiền tố ct_, dấu vuong_xoa_cdl_… (không lồng `vuong_xoa_cap_rieng` của Phần 2). `ct_doi_tac_da_xoa` CHỈ ĐẾM (tập con của `ct_gan_doi_tac`).
  ct_gan_loai: "vuong_xoa_cdl_gan_vai_tro",
  ct_gan_doi_tac: "vuong_xoa_cdl_cap_rieng_doi_tac",
  ct_doi_tac_da_xoa: "vuong_xoa_cdl_trong_do_ho_so_da_xoa",
  ct_muc_hoa_hong: "vuong_xoa_cdl_muc_hoa_hong",
  ct_cap_tu_dang_ky: "vuong_xoa_cdl_cap_tu_dang_ky",
  ct_giam_phi: "vuong_xoa_cdl_giam_phi_dua_don",
  ct_dieu_kien_phi: "vuong_xoa_cdl_dieu_kien_phi_dua_don",
  // ADR-0238 Phần 3, Task 3 — XOÁ MỨC HOA HỒNG (ruling 6: `DK_CHO_CHUP_BU`). Tiền tố mh_, dấu vuong_xoa_mhh_… `mh_don_da_xoa_cho_chup_bu` KHÔNG phải tập con của mã trên (đơn đã xoá nằm ngoài
  // `DK_CHO_CHUP_BU`) — có câu gác riêng (phía an toàn của câu hỏi tiền ở báo cáo Task 3).
  mh_don_cho_chup_bu: "vuong_xoa_mhh_don_cho_chup_bu",
  mh_don_da_xoa_cho_chup_bu: "vuong_xoa_mhh_don_da_xoa_chua_chup",
  // ADR-0247 Đ4 — XOÁ XE (van-chuyen đếm và gác). Tiền tố xe_ (khác `xe_dang_dung` của hồ sơ ở trên), dấu vuong_xoa_xev_… (không lồng dấu nào).
  xe_chuyen_chua_xong: "vuong_xoa_xev_chuyen_chua_ket_thuc",
  xe_khung_ban: "vuong_xoa_xev_khung_ban_chua_rut",
  // ADR-0247 Đ4 — XOÁ ĐỊA ĐIỂM. Tiền tố dd_, dấu vuong_xoa_ddm_… Mỗi mã một module chủ dữ liệu: chặng của đơn (orders); điểm dừng, mẫu chặng, đề nghị chuyển khách (van-chuyen);
  // vai của hồ sơ (parties); phân công (dispatch). Gốc lắp ráp ghép.
  dd_chang_don: "vuong_xoa_ddm_chang_don_chua_xong",
  dd_diem_dung: "vuong_xoa_ddm_diem_dung_chuyen",
  dd_mau_chang: "vuong_xoa_ddm_mau_chang_hien_hanh",
  dd_de_nghi_chuyen: "vuong_xoa_ddm_de_nghi_chuyen_khach",
  dd_vai_mo: "vuong_xoa_ddm_vai_chua_ket_thuc",
  dd_phan_cong: "vuong_xoa_ddm_phan_cong_dang_mo",
  // ADR-0267 Đ2 (bản một) — XOÁ CHUYẾN XE (van-chuyen đếm và gác). Tiền tố cx_, dấu vuong_xoa_cxe_… (không lồng dấu nào).
  cx_con_khach: "vuong_xoa_cxe_con_suat_khach_mo",
  cx_tien_xe: "vuong_xoa_cxe_co_dong_chi_phi",
  cx_de_nghi_chuyen: "vuong_xoa_cxe_de_nghi_chuyen_khach_cho",
  // ADR-0267 Đ2 — XOÁ ĐIỂM ĐẾN. Tiền tố dden_, dấu vuong_xoa_dden_… Mỗi mã một module chủ dữ liệu: nhóm dịch vụ (catalog), địa điểm (locations), đơn (orders), chuyến (van-chuyen).
  dden_nhom: "vuong_xoa_dden_nhom_dich_vu",
  dden_dia_diem: "vuong_xoa_dden_dia_diem_chua_xoa",
  dden_don_chua_xong: "vuong_xoa_dden_don_chua_xong",
  dden_chuyen_chua_xong: "vuong_xoa_dden_chuyen_chua_ket_thuc",
  // ADR-0267 Đ2 — XOÁ KHU VỰC ĐỊA ĐIỂM (locations). `kv_dia_diem_da_xoa` CHỈ ĐẾM (tập con của `kv_dia_diem` — câu gác của mã đó đếm cả địa điểm đã xoá).
  kv_dia_diem: "vuong_xoa_kvu_con_dia_diem",
  kv_dia_diem_da_xoa: "vuong_xoa_kvu_trong_do_dia_diem_da_xoa",
  kv_phi_don: "vuong_xoa_kvu_muc_phi_dua_don", // pricing đếm: mức phí đưa đón chưa hết hạn khoá theo khu vực (bảng điều kiện giữ mã dạng chữ, không trigger)
  // ADR-0267 Đ2 — XOÁ NHÓM DỊCH VỤ. Tiền tố nhom_, dấu vuong_xoa_nhm_… catalog: dịch vụ, đặc điểm, giá; pricing: hoa hồng, điều khoản, luật bán. `nhom_dich_vu_da_xoa` CHỈ ĐẾM.
  nhom_con_dich_vu: "vuong_xoa_nhm_con_dich_vu",
  nhom_dich_vu_da_xoa: "vuong_xoa_nhm_trong_do_dich_vu_da_xoa",
  nhom_dac_diem: "vuong_xoa_nhm_gan_dac_diem_dang_mo",
  nhom_gia: "vuong_xoa_nhm_gia_va_ngung_ban_chua_het",
  nhom_hoa_hong: "vuong_xoa_nhm_muc_hoa_hong",
  nhom_dieu_khoan: "vuong_xoa_nhm_dieu_khoan_ncc",
  nhom_luat_ban: "vuong_xoa_nhm_luat_ban",
  nhom_phi_don: "vuong_xoa_nhm_muc_phi_dua_don", // bảng điều kiện phí đưa đón giữ mã nhóm dạng chữ (khoá SERVICE_GROUP), không khoá ngoại, không trigger — câu đếm và cổng 410 là lớp chặn
  // ADR-0267 Đ2 — XOÁ ĐẶC ĐIỂM DỊCH VỤ. Tiền tố ddv_ (khác dd_ của địa điểm), dấu vuong_xoa_ddv_… catalog: dòng gán mở; pricing: luật bán chưa kết thúc.
  ddv_dang_gan: "vuong_xoa_ddv_dong_gan_dang_mo",
  ddv_luat_ban: "vuong_xoa_ddv_luat_ban_chua_het",
  tap_ho_so_doi: "vuong_xoa_tap_ho_so_vua_doi",
  ho_so_tai_khoan_doi: "vuong_xoa_tai_khoan_vua_doi_ho_so",
  tra_sau_doi: "vuong_xoa_tra_sau_vua_doi",
  dieu_khoan_doi: "vuong_xoa_dieu_khoan_vua_doi",
} as const;
export type MaVuongXoa = keyof typeof DAU_VUONG_XOA;
/** Một điều còn vướng: mã máy (không hiện cho người dùng) + câu nói rõ vướng gì, bao nhiêu, xử lý ở màn nào. Danh sách rỗng = được xoá. */
export interface VuongXoa { ma: MaVuongXoa; cau: string }

/** Lỗi của lô Xoá do câu gác nào ném (đọc dấu trong lời báo của CSDL); lỗi khác ⇒ `null` (nơi gọi ném tiếp, không nuốt lỗi thật). */
export function loaiVuongXoa(e: unknown): MaVuongXoa | null {
  const msg = e instanceof Error ? e.message : String(e);
  for (const k of Object.keys(DAU_VUONG_XOA) as MaVuongXoa[]) if (msg.includes(DAU_VUONG_XOA[k])) return k;
  return null;
}

/** Câu gác theo khuôn: `dieuKien` đúng ⇒ ném lỗi mang dấu của `ma`. */
export const cauGacVuongMau = (ma: MaVuongXoa, dieuKien: string): string => `SELECT json_extract('{}', '${DAU_VUONG_XOA[ma]}') WHERE ${dieuKien}`;
/** Câu gác của một điều kiện ĐẾM: cùng biểu thức `bieuThucDem` với câu đọc, vướng khi số > 0. */
export const gacTuDem = (ma: MaVuongXoa, bieuThucDem: string): string => cauGacVuongMau(ma, `${bieuThucDem} > 0`);
/** Câu đọc nhiều điều kiện một lần: mỗi cột mang tên = mã, giá trị = biểu thức đếm. */
export const cauDemVuongMau = (cot: readonly (readonly [MaVuongXoa, string])[]): string => `SELECT ${cot.map(([ma, x]) => `${x} AS ${ma}`).join(", ")}`;
/**
 * Cột thuộc TẬP HỒ SƠ ở tham số `?n` (mảng JSON mã hồ sơ). Tập hồ sơ (kế hoạch «Quyết định») = hồ sơ + mọi hồ sơ phụ đã gộp thẳng vào nó; `parties` dựng (`tapHoSoXoa`), gốc lắp ráp
 * truyền cho module khác (không module nào khác đọc `pty_party`), và câu gác `tap_ho_so_doi` của parties bảo đảm tập không đổi giữa lúc đọc và lúc ghi.
 */
export const trongTap = (cot: string, n = 1): string => `${cot} IN (SELECT value FROM json_each(?${n}))`;

// ---- Câu 409 (CHỜ CHỦ CHỌN — AI viết 2026-12-04, Task 2; khai bảng tham chiếu ở Task 7 Bước 3) ----------------------------------------------------------------
// Tên màn theo menu hiện hành (src/shared/muc-giao-dien.ts) và docs/BANG-THAM-CHIEU.md. Chỉ số đếm và tên màn: không tên người, không số điện thoại, không mã đơn.
const NHO_QUAN_TRI = "Người không phải Quản trị hãy nhờ Quản trị làm việc này.";
const QUA_NGAY = "xoá được khi ngày kết thúc đã qua";
export const CAU_VUONG_XOA: Readonly<Record<MaVuongXoa, (n: number) => string>> = {
  don_chua_xoa: (n) => `Còn ${n} đơn chưa xoá gắn với hồ sơ này (người đặt, bên thay mặt hoặc bên trong phần đối tác; kể cả đơn đã huỷ, đơn đã tới bước Đối tác đã trả đủ). Hãy xoá các đơn đó ở màn «Đơn hàng» trước.`,
  don_dang_lam: (n) => `Còn ${n} đơn do chính người này lập mà chưa xong (nháp, chờ xác nhận, hoặc đã xác nhận mà chưa tới bước «Đối tác đã trả đủ»). Hãy xử lý hoặc xoá các đơn đó ở màn «Đơn hàng» trước.`,
  don_dang_phu_trach: (n) => `Người này đang phụ trách ${n} đơn chưa tới bước «Đối tác đã trả đủ». Hãy đổi người phụ trách ở màn «Đơn hàng» trước.`,
  ban_hang_phu_trach: (n) => `Người này đang là Bán hàng phụ trách của ${n} đơn chưa tới bước «Đối tác đã trả đủ». Hãy đổi người phụ trách ở màn «Đơn hàng» trước.`,
  ban_hang_duoc_moi: (n) => `Người này đang được mời làm Bán hàng phụ trách của ${n} đơn chưa xong (nháp, chờ xác nhận, hoặc đã xác nhận mà chưa tới bước «Đối tác đã trả đủ»). Hãy đổi người được mời hoặc xử lý các đơn đó ở màn «Đơn hàng» trước.`,
  chuyen_chua_xong: (n) => `Còn ${n} chuyến xe chưa kết thúc có người này lái, đi kèm hoặc là chủ xe. Hãy đổi người ở màn «Điều phối xe» trước.`,
  xe_dang_dung: (n) => `Còn ${n} xe đang dùng đứng tên hồ sơ này. Hãy đổi chủ xe hoặc cho xe ngừng dùng ở màn «Xe & giấy tờ» trước.`,
  // Ruling 37(a) — CHỜ CHỦ CHỌN (AI viết 2026-12-05).
  chi_phi_chua_chot: (n) => `Còn ${n} chuyến xe chưa kết thúc có chi phí xe thuê ghi cho hồ sơ này (ví dụ phí huỷ muộn sau khi chuyến đổi sang xe công ty). Hãy xoá sau khi chuyến kết thúc hoặc bị huỷ; khoản ghi nhầm thì bấm «Huỷ dòng» ở khối «Chi phí chuyến» trong chi tiết chuyến (màn «Điều phối xe»).`,
  // Ruling 38 (T1-A, chủ chọn 2026-12-05) — CHỜ CHỦ CHỌN câu (AI viết 2026-12-05): xét từng cột theo từng đơn, nên hai khoản bù nhau thành số dư 0 vẫn vướng.
  so_du: (n) => `Hồ sơ này còn khoản công nợ chưa quyết toán với ${n} bên: trên ít nhất một đơn còn tiền «đang giữ», «công ty nợ», «nộp trước» hoặc khoản phải nộp theo quyết định ai chịu khác 0 (kể cả khi các khoản bù nhau thành số dư 0). Hãy quyết toán từng khoản ở màn «Sổ công nợ» (chi tiết của bên này) trước.`,
  tra_sau_con_no: (n) => `Còn ${n} đơn trả sau chưa trả hết nợ (kể cả đơn đã xoá). Hãy thu cho hết nợ ở màn «Sổ công nợ» trước.`,
  han_muc_tra_sau: () => `Hồ sơ này còn hạn mức trả sau đang mở. Quản trị hoặc Quản trị hệ thống bấm «Đóng hạn mức» ở màn «Cấp độ đại lý» trước.`,
  // Bổ sung ruling 38 («lớp chặn khoản chờ») — CHỜ CHỦ CHỌN: ba câu mới (AI viết 2026-12-05).
  dieu_chinh_cho_duyet: (n) => `Còn ${n} yêu cầu điều chỉnh công nợ đang chờ duyệt có hồ sơ này là bên nợ hoặc bên được nợ. Hãy duyệt hoặc từ chối (người tạo có thể rút) ở màn «Điều chỉnh công nợ» trước.`,
  khoan_thu_cho_xac_nhan: (n) => `Còn ${n} khoản thu đã khai mà Kế toán chưa xác nhận, có hồ sơ này là người thu tiền hoặc người khai tiền chưa nộp về công ty (khoản «Công ty thu», khách trả cho đại lý hoặc tại quầy nhà cung cấp). Hãy xác nhận hoặc huỷ khoản thu đó ở màn «Sổ công nợ» (mục khoản chờ xác nhận) trước.`,
  khoan_nop_cho_xac_nhan: (n) => `Còn ${n} khoản nộp của đại lý đang chờ Kế toán xác nhận. Hãy xác nhận hoặc từ chối các khoản đó ở màn «Sổ công nợ» (mục khoản nộp chờ xác nhận) trước.`,
  dieu_khoan_cung_ung: (n) => `Hồ sơ này còn ${n} điều khoản nhà cung cấp đang hiệu lực hoặc sắp áp. Hãy ngừng các điều khoản đó ở màn «Nhà cung cấp»; ${QUA_NGAY}.`,
  don_cho_chup_bu: (n) => `Còn ${n} đơn đã xác nhận chưa có bản chụp phần đối tác, có ngày xác nhận nằm trong thời hạn điều khoản nhà cung cấp của hồ sơ này — «Lấy hoa hồng theo bảng mức» theo ngày đó sẽ chép hồ sơ này vào đơn. Hãy lấy hoa hồng cho các đơn đó ở màn «Đơn chờ lấy hoa hồng» trước (đơn nào lấy hoa hồng xong mà ghi hồ sơ này làm nhà cung cấp thì thành đơn gắn với hồ sơ).`,
  muc_hoa_hong_rieng: (n) => `Hồ sơ này còn ${n} mức hoa hồng riêng đang hiệu lực hoặc sắp áp. Hãy ngừng các mức đó ở màn «Hoa hồng đối tác»; ${QUA_NGAY}.`,
  cap_rieng: () => `Hồ sơ này còn cấp riêng đang hiệu lực hoặc sắp áp. Hãy ngừng cấp riêng ở màn «Cấp độ đại lý»; ${QUA_NGAY}.`,
  quan_ly_to_chuc: (n) => `Người này đang là người quản lý của ${n} tổ chức. Hãy giao người quản lý mới hoặc gỡ ở phần tổ chức của màn «Danh bạ» trước. ${NHO_QUAN_TRI}`,
  quan_he_mo: (n) => `Hồ sơ này còn ${n} quan hệ đang mở với hồ sơ khác (thành viên, người liên hệ, người giới thiệu, tài xế của…). Hãy kết thúc các quan hệ đó ở màn «Danh bạ» (mục quan hệ hoặc phần tổ chức) trước. ${NHO_QUAN_TRI}`,
  phieu_dang_ky: (n) => `Còn ${n} phiếu đăng ký đối tác đang chờ văn phòng xác minh hoặc duyệt trỏ tới hồ sơ này. Hãy duyệt, từ chối hoặc trả về xác minh các phiếu đó ở màn «Phiếu đăng ký đối tác» trước.`,
  // Ruling 16 (Task 5 vòng 2) — CHỜ CHỦ CHỌN: hai câu mới.
  loi_moi_dang_giu: (n) => `Tổ chức này còn ${n} lời mời vào tổ chức đang giữ chỗ cho phiếu đăng ký đối tác chưa xong. Hãy duyệt hoặc từ chối các phiếu đó ở màn «Phiếu đăng ký đối tác» trước (phiếu người đăng ký còn đang điền tự hết hạn).`,
  yeu_cau_chuyen_mo: (n) => `Còn ${n} yêu cầu đổi người quản lý tổ chức đang chờ gắn với hồ sơ này. Hãy giao người quản lý cho tổ chức đó ở phần tổ chức của màn «Danh bạ» — yêu cầu đang chờ sẽ đóng — trước.`,
  phieu_ho_tro: (n) => `Người này còn giữ ${n} yêu cầu hỗ trợ chưa xong. Hãy giao cho người khác ở màn «Hỗ trợ» trước.`,
  toan_quyen_cuoi: () => "Đây là Quản trị hệ thống cuối cùng đang hoạt động nên không xoá được.",
  quan_tri_cuoi: () => "Hệ thống phải còn ít nhất một quản trị viên đang hoạt động.", // nguyên văn LAST_ADMIN của accounts
  // ADR-0238 Phần 3, Task 2 — XOÁ DỊCH VỤ. CHỜ CHỦ CHỌN (AI viết 2026-12-05), khai bảng tham chiếu «Câu «còn vướng» khi xoá dịch vụ». Mỗi câu nêu đúng tên việc và chỗ xử lý.
  dv_don_chua_xong: (n) => `Còn ${n} đơn có dịch vụ này chưa xong (nháp, chờ xác nhận, hoặc đã xác nhận mà chưa tới bước «Đối tác đã trả đủ»), kể cả đơn đã xoá. Hãy xử lý các đơn đó ở màn «Đơn hàng» trước.`,
  dv_don_o_thung_rac: (n) => `Trong đó ${n} đơn đã xoá — hãy nhờ Quản trị hệ thống xử lý các đơn đó.`, // ruling 3 (chữ người dùng thấy là «đã xoá», không «Thùng rác» — src/khong-con-chu-thung-rac.test.ts)
  dv_muc_hoa_hong: (n) => `Còn ${n} mức hoa hồng theo dịch vụ này đang hiệu lực hoặc sắp áp. Hãy ngừng các mức đó ở màn «Hoa hồng đối tác»; ${QUA_NGAY}.`,
  dv_dieu_khoan: (n) => `Còn ${n} điều khoản nhà cung cấp cho dịch vụ này đang hiệu lực hoặc sắp áp. Hãy ngừng các điều khoản đó ở màn «Nhà cung cấp»; ${QUA_NGAY}.`,
  dv_luat_ban: (n) => `Còn ${n} luật bán chặn dịch vụ này chưa hết hạn (kể cả luật sắp áp). Hãy kết thúc các luật đó ở màn «Luật bán» trước.`,
  dv_tra_sau: () => "Dịch vụ này còn dấu «Trả sau theo dịch vụ» đang bật. Hãy gỡ dấu ở mục «Trả sau theo dịch vụ» của màn «Dịch vụ & giá» trước.",
  dv_tra_checkin: () => "Dịch vụ này còn dấu «Trả lúc check-in» đang bật. Hãy gỡ dấu ở mục «Trả lúc check-in» của màn «Dịch vụ & giá» trước.",
  dv_gia_mua_vu: (n) => `Còn ${n} giá mùa vụ của dịch vụ này đang áp hoặc sắp áp. Hãy bấm «Kết thúc» ở mục «Giá mùa vụ» trước.`,
  dv_gia_mua_vu_cho_duyet: (n) => `Còn ${n} giá mùa vụ của dịch vụ này đang chờ duyệt. Hãy duyệt rồi kết thúc, hoặc bấm «Kết thúc» luôn, ở mục «Giá mùa vụ» trước.`, // ruling 14
  dv_chinh_sach_gia: (n) => `Còn ${n} chính sách giá có dịch vụ này đang áp, sắp áp hoặc chờ duyệt. Hãy bấm «Kết thúc» ở mục «Chính sách giá» của nhóm trước.`, // ADR-0266 — CHỜ CHỦ CHỌN chữ
  dv_ngung_ban_ngay: (n) => `Còn ${n} khoảng «Ngừng bán theo ngày» của dịch vụ này chưa qua. Hãy bấm «Kết thúc» ở mục «Ngừng bán theo ngày» trước.`,
  dv_chuong_trinh_phi: (n) => `Dịch vụ này còn nằm trong ${n} chương trình miễn phí đưa đón chưa kết thúc. Hãy kết thúc các chương trình đó ở mục «Chương trình miễn phí đưa đón» trước.`,
  dv_phi_don: (n) => `Còn ${n} mức phí đưa đón riêng cho dịch vụ này đang hiệu lực hoặc sắp áp. Hãy kết thúc các mức đó ở màn «Phí đưa đón» trước.`,
  dv_lo_ve: (n) => `Còn ${n} lô vé của dịch vụ này còn vé chưa dùng. Hãy bỏ lô hoặc thu hồi vé ở màn «Vé điện tử» trước.`,
  // ADR-0238 Phần 3, Task 3 — XOÁ VAI TRÒ. CHỜ CHỦ CHỌN (AI viết 2026-12-05), khai bảng tham chiếu «Câu «còn vướng» khi xoá vai trò, cấp độ đại lý, mức hoa hồng».
  ld_ho_so_mang: (n) => `Còn ${n} hồ sơ đang mang vai trò này (kể cả vai trò có ngày kết thúc ở tương lai và hồ sơ đã xoá). Hãy kết thúc vai trò đó trong từng hồ sơ ở màn «Danh bạ» trước.`,
  ld_ho_so_da_xoa: (n) => `Trong đó ${n} hồ sơ đã xoá — hãy nhờ Quản trị hệ thống khôi phục hồ sơ, gỡ vai trò rồi xoá lại.`, // ruling 10 (chữ người dùng thấy là «đã xoá», không «Thùng rác»); «vai trò», không «vai» đứng một mình (bảng từ ADR-0130)
  ld_muc_hoa_hong: (n) => `Còn ${n} mức hoa hồng của vai trò này đang hiệu lực hoặc sắp áp. Hãy ngừng các mức đó ở màn «Hoa hồng đối tác»; ${QUA_NGAY}.`,
  ld_gan_cap: (n) => `Vai trò này còn ${n} lần áp dụng cấp độ đại lý đang hiệu lực hoặc sắp áp. Hãy ngừng áp dụng ở thẻ «Cấp độ đại lý» của màn «Hoa hồng đối tác»; ${QUA_NGAY}.`,
  ld_luat_ban: (n) => `Còn ${n} luật bán của vai trò này chưa hết hạn (kể cả luật sắp áp). Hãy kết thúc các luật đó ở màn «Luật bán» trước.`,
  ld_cap_tu_dang_ky: () => "Vai trò này đang đặt «Cấp cho đối tác tự đăng ký». Hãy bật lại vai trò, chọn «Theo cấp của vai trò» cho nó, tắt vai trò rồi xoá lại.",
  ld_phieu_dang_ky: (n) => `Còn ${n} phiếu đăng ký đối tác đang chờ văn phòng xác minh hoặc duyệt xin vai trò này. Hãy từ chối hoặc trả các phiếu đó về cho người đăng ký bổ sung ở màn «Phiếu đăng ký đối tác» trước.`,
  ld_mo_dang_ky: () => "Vai trò này còn nằm trong danh sách mở cho người đăng ký ở khối «Nhận đăng ký mới» (màn «Phiếu đăng ký đối tác»). Hãy bỏ chọn nó ở đó trước — khôi phục vai trò sau này sẽ không tự mở lại đăng ký.",
  // ADR-0238 Phần 3, Task 3 — XOÁ CẤP ĐỘ ĐẠI LÝ. CHỜ CHỦ CHỌN (AI viết 2026-12-05). «Khoá cấp» không dừng gắn đang áp (kiểm kê mục 3) nên mọi gắn còn hiệu lực / sắp áp phải ngừng trước.
  ct_gan_loai: (n) => `Cấp này còn được áp dụng cho ${n} vai trò (đang hiệu lực hoặc sắp áp). Hãy ngừng áp dụng ở chi tiết cấp trong thẻ «Cấp độ đại lý» của màn «Hoa hồng đối tác»; ${QUA_NGAY}.`,
  ct_gan_doi_tac: (n) => `Cấp này còn là cấp riêng của ${n} đối tác (đang hiệu lực hoặc sắp áp, kể cả hồ sơ đã xoá). Hãy ngừng cấp riêng ở màn «Cấp độ đại lý»; ${QUA_NGAY}.`,
  ct_doi_tac_da_xoa: (n) => `Trong đó ${n} hồ sơ đã xoá — hãy nhờ Quản trị hệ thống khôi phục hồ sơ, ngừng cấp riêng rồi xoá lại.`,
  ct_muc_hoa_hong: (n) => `Cấp này còn ${n} mức hoa hồng đang hiệu lực hoặc sắp áp. Hãy ngừng các mức đó ở chi tiết cấp; ${QUA_NGAY}.`,
  ct_cap_tu_dang_ky: (n) => `Cấp này đang là «Cấp cho đối tác tự đăng ký» của ${n} vai trò. Hãy chọn cấp khác hoặc «Theo cấp của vai trò» cho các vai trò đó trước.`,
  ct_giam_phi: (n) => `Cấp này còn ${n} mức giảm phí đưa đón đang hiệu lực hoặc sắp áp. Hãy ngừng các mức đó ở màn «Phí đưa đón» trước.`,
  ct_dieu_kien_phi: (n) => `Còn ${n} mức phí đưa đón riêng cho cấp này đang hiệu lực hoặc sắp áp. Hãy kết thúc các mức đó ở màn «Phí đưa đón» trước.`,
  // ADR-0238 Phần 3, Task 3 — XOÁ MỨC. CHỜ CHỦ CHỌN (AI viết 2026-12-05).
  mh_don_cho_chup_bu: (n) => `Còn ${n} đơn đã xác nhận chưa có bản chụp phần đối tác, có ngày xác nhận nằm trong thời hạn của mức này — «Lấy hoa hồng theo bảng mức» theo ngày đó có thể cần tới mức. Hãy lấy hoa hồng cho các đơn đó ở màn «Đơn chờ lấy hoa hồng» trước.`,
  mh_don_da_xoa_cho_chup_bu: (n) => `Còn ${n} đơn đã xoá chưa có bản chụp phần đối tác, có ngày xác nhận nằm trong thời hạn của mức này. Hãy nhờ Quản trị hệ thống khôi phục rồi lấy hoa hồng cho các đơn đó trước.`,
  // ADR-0247 Đ4 — XOÁ XE. CHỜ CHỦ CHỌN (AI viết 2026-12-08); gói GHÉP khai bảng tham chiếu. Tên màn theo menu hiện hành.
  xe_chuyen_chua_xong: (n) => `Xe này còn ${n} chuyến chưa kết thúc. Hãy đổi xe của chuyến, huỷ chuyến hoặc chờ chuyến kết thúc ở màn «Điều phối xe» trước.`,
  xe_khung_ban: (n) => `Xe này còn ${n} lịch bận chưa rút ở phía trước. Hãy rút các lịch đó ở màn «Lịch xe bận» trước.`,
  // ADR-0247 Đ4 — XOÁ ĐỊA ĐIỂM. CHỜ CHỦ CHỌN (AI viết 2026-12-08). Gói module chủ dữ liệu của từng mã được sửa câu cho khớp đúng điều kiện đếm của mình.
  dd_chang_don: (n) => `Còn ${n} lượt đưa đón của đơn chưa xong đón hoặc trả ở địa điểm này. Hãy đổi nơi đón, nơi trả của các đơn đó ở màn «Đơn hàng» trước.`,
  dd_diem_dung: (n) => `Còn ${n} chuyến xe chưa kết thúc có điểm dừng ở địa điểm này. Hãy đổi điểm dừng, huỷ chuyến hoặc chờ chuyến kết thúc ở màn «Điều phối xe» trước.`,
  dd_mau_chang: (n) => `Còn ${n} dịch vụ đang đặt địa điểm này làm nơi trả sẵn của lượt đưa đón. Hãy đổi ở nút «Đưa đón» của từng dịch vụ trong màn «Dịch vụ & giá» trước.`,
  dd_de_nghi_chuyen: (n) => `Còn ${n} đề nghị chuyển khách đang chờ hẹn gặp ở địa điểm này. Hãy duyệt, bác hoặc chờ đề nghị được xử lý ở màn «Đề nghị chuyển khách» trước.`,
  dd_vai_mo: (n) => `Còn ${n} hồ sơ đang mang vai trò gắn với địa điểm này (kể cả vai trò có ngày kết thúc ở tương lai). Hãy kết thúc vai trò đó trong từng hồ sơ ở màn «Danh bạ» trước.`,
  dd_phan_cong: (n) => `Còn ${n} việc đang giao gắn với địa điểm này. Hãy đổi người phụ trách hoặc chờ đơn xong ở màn «Đơn hàng» trước.`,
  // ADR-0267 Đ2 (bản một) — CHỜ CHỦ CHỌN (AI viết 2026-12-12), khai bảng tham chiếu «Câu «còn vướng» khi xoá chuyến xe, điểm đến, khu vực, nhóm và đặc điểm dịch vụ». Module chủ dữ liệu
  // của từng mã được sửa câu cho khớp đúng điều kiện đếm của mình.
  cx_con_khach: (n) => `Chuyến này còn ${n} khách chưa xong (đang chờ đón hoặc đang trên xe). Hãy gỡ khách khỏi chuyến ở màn «Điều phối xe» trước.`,
  cx_tien_xe: (n) => `Chuyến này đã có ${n} dòng chi phí xe nên không xoá được: bảng kê tiền xe phải giữ đủ từng dòng, kể cả dòng đã huỷ.`,
  cx_de_nghi_chuyen: (n) => `Còn ${n} đề nghị chuyển khách đang chờ gắn với chuyến này. Hãy duyệt, bác hoặc chờ đề nghị được xử lý ở màn «Đề nghị chuyển khách» trước.`,
  dden_nhom: (n) => `Còn ${n} nhóm dịch vụ thuộc điểm đến này. Hãy chuyển các nhóm đó sang điểm đến khác hoặc xoá nhóm ở màn «Dịch vụ & giá» trước.`,
  dden_dia_diem: (n) => `Còn ${n} địa điểm thuộc điểm đến này. Hãy chuyển các địa điểm đó sang điểm đến khác hoặc xoá địa điểm ở màn «Địa điểm» trước.`,
  dden_don_chua_xong: (n) => `Còn ${n} đơn của điểm đến này chưa xong (nháp, chờ xác nhận, hoặc đã xác nhận mà chưa tới bước «Đối tác đã trả đủ»). Hãy xử lý hoặc xoá các đơn đó ở màn «Đơn hàng» trước.`,
  dden_chuyen_chua_xong: (n) => `Còn ${n} chuyến xe của điểm đến này chưa kết thúc. Hãy huỷ chuyến hoặc chờ chuyến kết thúc ở màn «Điều phối xe» trước.`,
  kv_dia_diem: (n) => `Còn ${n} địa điểm thuộc khu vực này (kể cả địa điểm đã ngưng dùng và đã xoá). Hãy chuyển các địa điểm đó sang khu vực khác ở màn «Địa điểm» trước.`,
  kv_dia_diem_da_xoa: (n) => `Trong đó ${n} địa điểm đã xoá — hãy nhờ Quản trị hệ thống khôi phục, chuyển sang khu vực khác rồi xoá lại.`,
  kv_phi_don: (n) => `Còn ${n} mức phí đưa đón của khu vực này đang hiệu lực hoặc sắp áp. Hãy kết thúc các mức đó ở màn «Phí đưa đón» trước.`,
  nhom_con_dich_vu: (n) => `Nhóm này còn ${n} dịch vụ (kể cả dịch vụ đã xoá). Hãy chuyển các dịch vụ đó sang nhóm khác ở màn «Dịch vụ & giá» trước.`,
  nhom_dich_vu_da_xoa: (n) => `Trong đó ${n} dịch vụ đã xoá — hãy nhờ Quản trị hệ thống khôi phục, chuyển sang nhóm khác rồi xoá lại.`,
  nhom_dac_diem: (n) => `Nhóm này còn mang ${n} đặc điểm dịch vụ. Hãy bỏ giá trị của nhóm ở màn «Đặc điểm dịch vụ» trước.`,
  nhom_gia: (n) => `Nhóm này còn ${n} chính sách giá, giá mùa vụ hoặc khoảng «Ngừng bán theo ngày» chưa hết hạn (kể cả đang chờ duyệt). Hãy bấm «Kết thúc» từng mục ở màn «Dịch vụ & giá» trước.`,
  nhom_hoa_hong: (n) => `Còn ${n} mức hoa hồng theo nhóm này đang hiệu lực hoặc sắp áp. Hãy ngừng các mức đó ở màn «Hoa hồng đối tác»; ${QUA_NGAY}.`,
  nhom_dieu_khoan: (n) => `Còn ${n} điều khoản nhà cung cấp cho nhóm này đang hiệu lực hoặc sắp áp. Hãy ngừng các điều khoản đó ở màn «Nhà cung cấp»; ${QUA_NGAY}.`,
  nhom_luat_ban: (n) => `Còn ${n} luật bán theo nhóm này chưa hết hạn (kể cả luật sắp áp). Hãy kết thúc các luật đó ở màn «Luật bán» trước.`,
  nhom_phi_don: (n) => `Còn ${n} mức phí đưa đón riêng cho nhóm này đang hiệu lực hoặc sắp áp. Hãy kết thúc các mức đó ở màn «Phí đưa đón» trước.`,
  ddv_dang_gan: (n) => `Còn ${n} dịch vụ hoặc nhóm đang mang đặc điểm này. Hãy bỏ giá trị ở màn «Đặc điểm dịch vụ» trước.`,
  ddv_luat_ban: (n) => `Còn ${n} luật bán theo đặc điểm này chưa hết hạn (kể cả luật sắp áp). Hãy kết thúc các luật đó ở màn «Luật bán» trước.`,
  tap_ho_so_doi: () => "Hồ sơ vừa có thay đổi về gộp hồ sơ. Hãy tải lại rồi thử xoá lần nữa.",
  ho_so_tai_khoan_doi: () => "Tài khoản vừa đổi hồ sơ gắn kèm. Hãy tải lại rồi thử xoá lần nữa.",
  tra_sau_doi: () => "Công nợ trả sau của hồ sơ này vừa thay đổi. Hãy tải lại rồi thử xoá lần nữa.",
  dieu_khoan_doi: () => "Điều khoản nhà cung cấp của hồ sơ này vừa thay đổi. Hãy tải lại rồi thử xoá lần nữa.",
};

/** Số đếm theo mã (thiếu = 0) ⇒ danh sách còn vướng theo thứ tự cố định; rỗng = được xoá. */
export function vuongTuDem(dem: Partial<Record<MaVuongXoa, number>>): VuongXoa[] {
  return (Object.keys(DAU_VUONG_XOA) as MaVuongXoa[]).filter((ma) => (dem[ma] ?? 0) > 0).map((ma) => ({ ma, cau: CAU_VUONG_XOA[ma](dem[ma]!) }));
}

// ---- Phần thuần của route Xoá / Khôi phục hồ sơ, tài khoản (Task 3) -----------------------------------------------------------------------------------------------------
/**
 * Dấu câu gác «hồ sơ vẫn chưa có tài khoản» của lô Xoá HỒ SƠ (staff dựng, gốc lắp ráp tiêm): một tài khoản được tạo trên hồ sơ GIỮA lúc đọc và lúc ghi ⇒ cả lô lui, route trả 409
 * `ho_so_gan_tai_khoan` (hồ sơ gắn tài khoản chỉ xoá qua lệnh của tài khoản). Không thuộc DAU_VUONG_XOA: chỉ lô Xoá hồ sơ có, lô Xoá tài khoản thì không.
 */
export const DAU_HO_SO_VUA_GAN_TAI_KHOAN = "xoa_ho_so_vua_gan_tai_khoan";
export const laHoSoVuaGanTaiKhoan = (e: unknown): boolean => (e instanceof Error ? e.message : String(e)).includes(DAU_HO_SO_VUA_GAN_TAI_KHOAN);

/** Mã lỗi máy của 409 «còn vướng» (không hiện cho người dùng). */
export const MA_CON_VUONG = "con_vuong";
/** Câu khi một câu gác ném mà đọc lại không còn thấy vướng (dữ kiện vừa đổi rồi đổi lại). CHỜ CHỦ CHỌN — Task 7 khai bảng tham chiếu. */
export const CAU_VUA_DOI_XOA = "Dữ liệu vừa thay đổi trong lúc xoá. Hãy tải lại rồi thử xoá lần nữa.";
/** Câu 503 khi không kiểm được điều kiện Xoá (hàm tiêm thiếu / đọc lỗi). CHỜ CHỦ CHỌN. */
export const CAU_CHUA_KIEM_XOA = "Chưa kiểm được các điều kiện để xoá. Thử lại sau ít phút.";
/**
 * Câu 503 của hai cổng ghi `ctx.chanGhiHoSoDaXoa` / `ctx.chanGhiTaiKhoanDaXoa` (Task 5 Bước 4) khi không đọc được Thùng rác (hàm tiêm thiếu / đọc lỗi) — từ chối kín, không đoán
 * «còn sống». Khác câu của cổng đơn («Chưa kiểm được đơn này…»). CHỜ CHỦ CHỌN — Task 7 khai bảng tham chiếu.
 */
export const CAU_CHUA_KIEM_HO_SO = "Chưa kiểm được hồ sơ này. Thử lại sau ít phút.";
export const CAU_CHUA_KIEM_TAI_KHOAN = "Chưa kiểm được tài khoản này. Thử lại sau ít phút.";
/**
 * Chữ thay TÊN hồ sơ ở chỗ có chủ ý còn giữ dòng của hồ sơ đã xoá mà người xem không chỉ là Toàn quyền (ruling 21 — hàng chờ dọn ảnh hết lý do giữ: ảnh vẫn phải dọn đúng hạn). Không kèm mã hồ sơ.
 * Khuôn «Đơn đã xoá» của Phần 1. Khác «Người đã xoá dữ liệu» (hồ sơ đã ẨN DANH theo phiếu xoá dữ liệu cá nhân — ADR-0126). CHỜ CHỦ CHỌN — Task 7 khai bảng tham chiếu.
 */
export const CHU_HO_SO_DA_XOA = "Hồ sơ đã xoá";

/** Lý do «Xoá» để ghi vào cột `reason` của Thùng rác hồ sơ / tài khoản (đã qua `kiemLyDoTuyChon`): để trống ⇒ NULL (0198 nhận NULL; màn Thùng rác hiện «Không nêu lý do»). Nhật ký dùng `lyDoXoaDeLuu`. */
export const lyDoCotThungRac = (lyDo: unknown): string | null => (typeof lyDo === "string" && lyDo.trim() ? lyDo.trim() : null);

/**
 * Mã HTTP của một lần từ chối từ `quyenXoaHoSo` / `quyenXoaTaiKhoan`: thiếu mã quyền, ngoài phạm vi, cấp bậc, quyền tiền ⇒ 403; trạng thái của CHÍNH bản ghi (công ty chủ, hồ sơ gắn tài khoản —
 * kế hoạch «409, câu dẫn sang màn tài khoản», hồ sơ đã gộp — kế hoạch «409», chính mình) ⇒ 409, khuôn `account_rule` của PATCH /api/staff/:id.
 */
export const HTTP_TU_CHOI_XOA_BAN_GHI = (ma: MaTuChoiXoa): 403 | 409 =>
  ma === "la_cong_ty_chu" || ma === "ho_so_gan_tai_khoan" || ma === "ho_so_da_gop" || ma === "chinh_minh" ? 409 : 403;

// ---- Phần chung của BA tệp route Thùng rác (orders, parties, accounts — soát Task 3 nhỏ 6, Task 5 nhỏ 6; đợt sửa cuối Task 7b mục 9). Một bản, không chép tay. ----------------
/** Lệnh Xoá trên bản ghi ĐÃ ở Thùng rác: 409 câu chung (không 410 — người gọi vừa thấy bản ghi). */
export const DA_XOA = (): Response => error(409, MA_DA_XOA, CAU_DA_XOA);
/** Trang «Dữ liệu đã xoá» và lệnh Khôi phục: chỉ người giữ ô `data.restore` (Toàn quyền). */
export const CHI_TOAN_QUYEN = (): Response => error(403, "forbidden", "Chỉ Quản trị hệ thống xem và khôi phục được dữ liệu đã xoá.");
/** Trường `lyDo` của thân lệnh Xoá / Khôi phục (thân không phải đối tượng ⇒ undefined; hàm kiểm lý do quyết tiếp). */
export const lyDoCua = (raw: unknown): unknown => (raw !== null && typeof raw === "object" ? (raw as Partial<LenhThungRacInput>).lyDo : undefined);
/** Lỗi lô chứa lời báo «da_xoa:» của trigger 0198 (bản ghi vừa vào Thùng rác qua đường khác giữa lúc đọc và lúc ghi): lệnh Xoá trả 409 «đã xoá», không 410 của router. */
export const laLoiDaXoa = (e: unknown): boolean => /\bda_xoa:/.test(e instanceof Error ? e.message : String(e));
/**
 * ĐƯỜNG DẪN MỞ THẲNG một bản ghi có thể đang ở Thùng rác (ADR-0238 Đ1; kế hoạch «410 hay 404», ruling 8a): gọi SAU mọi cổng xem của route. Không ở Thùng rác ⇒ `{ daXoa: false }`; ở Thùng rác:
 * người giữ ô `data.restore` (Toàn quyền — không viết cứng mã quyền) ⇒ `{ daXoa: true }` (mở thẳng được), người khác ⇒ `{ chan }` = 410 câu chung, không nội dung. `trongThungRac` là câu hỏi CSDL
 * của module chủ (đơn, hồ sơ — cả tập, tài khoản) truyền vào.
 */
export async function xetMoThangDaXoa(staff: PermissionHolder, trongThungRac: () => Promise<boolean>): Promise<{ chan: Response } | { daXoa: boolean }> {
  if (!(await trongThungRac())) return { daXoa: false };
  return can(staff, "data.restore") ? { daXoa: true } : { chan: error(HTTP_DA_XOA, MA_DA_XOA, CAU_DA_XOA) };
}

/** Thân 409 «còn vướng»: mọi câu (mỗi câu một dòng) và danh sách mã cho giao diện (Task 7) — ở cả gốc lẫn trong `error`. */
export const thanVuongXoa = (vuong: readonly VuongXoa[]): { error: { code: string; message: string; vuong: VuongXoa[] }; vuong: VuongXoa[] } => ({
  // `error.vuong` (thêm 8/12, đặc tả 2026-12-08-nut-xoa-va-chi-dan-khi-vuong): trình duyệt chỉ giữ `error` (ApiError.details) — dựng từng dòng chỉ dẫn có nút «Mở …».
  error: { code: MA_CON_VUONG, message: vuong.map((v) => v.cau).join("\n"), vuong: [...vuong] },
  vuong: [...vuong],
});
/** Câu gác `ma` vừa ném ⇒ danh sách để trả 409: đọc lại còn vướng thì dùng nó (câu nêu đúng số mới); rỗng thì câu «vừa đổi» của chính dấu (mã chỉ-câu-gác) hoặc câu chung — không «Còn 0 …». */
export function vuongSauGac(docLai: readonly VuongXoa[], ma: MaVuongXoa): VuongXoa[] {
  if (docLai.length > 0) return [...docLai];
  const chiCauGac = ma === "tap_ho_so_doi" || ma === "ho_so_tai_khoan_doi" || ma === "tra_sau_doi" || ma === "dieu_khoan_doi";
  return [{ ma, cau: chiCauGac ? CAU_VUONG_XOA[ma](0) : CAU_VUA_DOI_XOA }];
}
