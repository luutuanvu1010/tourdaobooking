// Quyết định THUẦN của giao diện "bên đặt là đối tác" (sổ đại lý đợt 1, Task 11; đặc tả §6, §7). Giao diện (web/dat-qua-doi-tac.ts, web/phan-doi-tac.ts, web/order-form.ts, web/booker-sheet.ts, web/order.ts) chỉ
// DỰNG DOM theo các hàm ở đây; máy chủ vẫn kiểm lại mọi thứ. Có bài cạnh tệp (phan-doi-tac-hien-thi.test.ts) và HAI bài nối với route thật:
//  - src/modules/pricing/o-dat-qua-noi-cong.test.ts — cổng ẩn/hiện bằng ĐÚNG câu trả lời 200/403 của route;
//  - src/modules/orders/ghi-tay-nhap-noi.test.ts — thân ghi tay do `docThanGhiTay` dựng được `kiemThanGhiTay` + `kiemGhiTayVoiBanChup` của máy chủ nhận.
// Import kèm đuôi .ts (chạy trực tiếp bằng `node --test`).
//
// GHI CHÚ HỢP NHẤT: `docTyLeTay` / `docTienTay` / `MOI_KHACH_TOI_DA` KHÔNG còn bản riêng — chỉ là tên cũ trỏ về `docTyLePhanTram` / `docTienMoiKhach` / `MOI_KHACH_TOI_DA` của `so-dai-ly-nhap.ts` (một luật đọc ô, hai màn dùng).
// Bài `docTyLeTay / docTienTay` ở phan-doi-tac-hien-thi.test.ts và bài nối `ghi-tay-nhap-noi.test.ts` (đối chiếu `kiemThanGhiTay` của máy chủ) giữ nguyên làm bài canh.
import type { ThuongMaiDoiTacDto, ThuongMaiVanPhongDto } from "./contracts.ts";
import { chenhGiamGiaSauGhiTay, dongVuotThanhTien, type MucGhiTay } from "./hoa-hong-dong.ts";
import { can, holdsPartner, isOffice, type PermissionHolder } from "./permissions.ts";
import { CAU_DON_BI_GIU, CAU_THIEU_MUC, CAU_THIEU_MUC_DA_CHUP, NHAN_LY_DO_THIEU } from "./so-dai-ly-nhan.ts";
import { MOI_KHACH_TOI_DA, docTienMoiKhach, docTyLePhanTram } from "./so-dai-ly-nhap.ts";
import { PHONE_IN_TEXT_MESSAGE, hasLongDigitRun } from "./text-guards.ts";
import { normalizePhone } from "./phone.ts";

/** Bên đặt là một hồ sơ (id + tên) — dùng cho ô "Đặt qua đối tác" và dòng chỉ đọc của Đối tác. */
export interface BenDatChon {
  readonly partyId: string;
  readonly ten: string;
  /** Loại hồ sơ khi vừa chọn ở ô tìm (hiện «cá nhân» / «tổ chức» trên dòng đã chọn); vắng khi nạp lại đơn đã lưu — máy chủ không trả loại. Không gửi đi đâu. */
  readonly loai?: "PERSON" | "ORGANIZATION";
}

// ---------------------------------------------------------------------------------------------------------------------------------------------------------
// Chọn bên đặt (form lập đơn, bảng "Đổi khách")

/**
 * Ô "Đặt qua đối tác" hiện cho ai: ĐÚNG cổng của `GET /api/pricing/nguoi-huong` — người LẬP ĐƠN (`order.create`) mà KHÔNG giữ quyền Đối tác (lời chủ 2026-10-09 "chỉ văn phòng chọn";
 * mọi tài khoản lai SALES / ADMIN + PARTNER cũng không thấy). Máy chủ trả 403 ngoài cổng này, nên hiện ô cho người khác là hiện một ô luôn lỗi.
 */
export const coODatQuaDoiTac = (staff: PermissionHolder): boolean => can(staff, "order.create") && !holdsPartner(staff);

/**
 * N5: nút «Điền thông tin đối tác» (chủ chọn tên 8/11/2026) — điền tên và số điện thoại của đối tác đã chọn vào khung Khách hàng. Hiện khi ĐÃ chọn «Qua đối tác» VÀ người dùng thuộc văn phòng có ô
 * `party.view` (cùng cổng với `GET /api/parties/:id` mà nút gọi: Thực tập và tài khoản Đối tác không được xem hồ sơ nên không thấy nút). Chỉ ẩn / hiện — máy chủ vẫn kiểm lại.
 */
export const hienNutDienDoiTac = (who: PermissionHolder, daChonBenDat: { partyId: string } | null): boolean => daChonBenDat !== null && isOffice(who) && can(who, "party.view");
/** Câu báo nhẹ khi đối tác đã chọn chưa có số điện thoại: không điền rỗng, không xoá ô đang có. Một hằng; đổi chữ chỉ sửa ở đây. */
export const CAU_DOI_TAC_CHUA_CO_SDT = "Đối tác này chưa có số điện thoại.";
/**
 * Việc 3 (kế hoạch 16 việc, 21/11/2026): câu + lối đi khi «Điền thông tin đối tác» gặp hồ sơ chưa có số liên hệ chính. KHÔNG tự chép số đăng nhập (ADR-0001 mục 5).
 * `editable` là trường máy chủ tính của `GET /api/parties/:id` (người đang xem sửa được tên / liên hệ): hồ sơ gắn tài khoản (đối tác tạo từ Quản lý tài khoản) chỉ Quản trị /
 * Toàn quyền sửa được (ô party.staff.write) ⇒ Bán hàng được chỉ đúng người thêm số, kèm lối mở hồ sơ để xem. Chỉ dựng chữ; máy chủ vẫn chặn khi ghi.
 */
export function baoDoiTacChuaCoSdt(p: { id: string; editable: boolean }): { cau: string; nhanLienKet: string; href: string } {
  const href = `/parties?id=${encodeURIComponent(p.id)}`;
  return p.editable
    ? { cau: CAU_DOI_TAC_CHUA_CO_SDT, nhanLienKet: "Thêm số ở Danh bạ", href }
    : { cau: `${CAU_DOI_TAC_CHUA_CO_SDT} Nhờ Quản trị hoặc Quản trị hệ thống thêm số.`, nhanLienKet: "Mở hồ sơ ở Danh bạ", href };
}
/**
 * Việc 3: ô «Tìm đối tác» tìm được theo SỐ ĐIỆN THOẠI cho ai — ĐÚNG cổng tra hồ sơ theo số (`GET /api/parties/lookup`: văn phòng + party.view), để ô này không mở thêm lối
 * «số này của ai» (Thực tập qua cổng tìm người hưởng nhưng không có party.view). Route `nguoi-huong` dùng CHÍNH hàm này (qua `soTimDoiTac`); nhãn ô của giao diện cũng vậy.
 */
export const traDoiTacTheoSo = (who: PermissionHolder): boolean => isOffice(who) && can(who, "party.view");
/** Việc 3: chữ tìm là một số Việt Nam đầy đủ (chuẩn hoá bằng `normalizePhone`) VÀ người tìm được tra theo số ⇒ số đã chuẩn hoá; ngược lại null (tìm theo tên như cũ). */
export const soTimDoiTac = (who: PermissionHolder, q: string): string | null => (traDoiTacTheoSo(who) ? normalizePhone(q.trim()) : null);
/** Việc 3: nhãn + chữ gợi ý của ô tìm đối tác (`theoSo` = `traDoiTacTheoSo(người xem)`). */
export const chuOTimDoiTac = (theoSo: boolean): { nhan: string; goiY: string } =>
  theoSo ? { nhan: "Tìm đối tác theo tên hoặc số điện thoại", goiY: "Gõ tên hoặc số điện thoại" } : { nhan: "Tìm đối tác theo tên", goiY: "Gõ tên đại lý / cộng tác viên" };
/** Việc 3: câu khi ô tìm không ra ai. Người tìm được theo số mà gõ một dãy số chưa đủ (vd «0905 12») được nhắc gõ đủ, không bị báo «không có ai» như tìm theo tên. */
export function cauTimDoiTacRong(q: string, theoSo: boolean): string {
  const t = q.trim();
  if (!t) return "Chưa có đối tác nào được hưởng hoa hồng.";
  if (!theoSo) return "Không có đối tác nào tên như vậy.";
  return /^[+\d\s.\-()]*\d[+\d\s.\-()]*$/.test(t) && normalizePhone(t) === null ? "Gõ đủ 10 số để tìm theo số điện thoại." : "Không có đối tác nào có tên hoặc số điện thoại này.";
}

export type KhoiBenDatForm =
  /** Tài khoản Đối tác mà máy chủ SẼ ép bên đặt (trường `benDatCuaToi` của `/api/auth/me` — giao diện không suy): dòng chỉ đọc "Bên đặt: <tên>", không ô nào để chọn. */
  | { kieu: "chi-doc"; benDat: BenDatChon }
  /** Văn phòng: ô tra hồ sơ khách theo SĐT như hôm nay, thêm ô "Đặt qua đối tác". */
  | { kieu: "tra-sdt-va-dat-qua" }
  /** Còn lại (Đối tác hồ sơ không được hưởng, tài khoản lai, Kế toán…): ô tra hồ sơ khách theo SĐT như hôm nay, KHÔNG có ô "Đặt qua đối tác". */
  | { kieu: "tra-sdt" };

export function khoiBenDatForm(staff: PermissionHolder, benDatCuaToi: BenDatChon | null | undefined): KhoiBenDatForm {
  if (holdsPartner(staff)) return benDatCuaToi ? { kieu: "chi-doc", benDat: benDatCuaToi } : { kieu: "tra-sdt" };
  return coODatQuaDoiTac(staff) ? { kieu: "tra-sdt-va-dat-qua" } : { kieu: "tra-sdt" };
}

/** ADR-0185 Đ1 (chủ chọn chữ 8/11): dải vàng ở đầu thẻ Khách hàng của form lập đơn. Một hằng; đổi chữ chỉ sửa ở đây. */
export const CAU_DAI_BAO_DOI_TAC_THIEU_VAI_TRO = "Tài khoản của bạn chưa được gán vai trò đối tác: lập và lưu nháp được, nhưng chưa gửi được đơn. Vui lòng báo Tour Đảo.";
/**
 * ADR-0185 Đ1 (kế hoạch K10): tài khoản giữ quyền Đối tác mà máy chủ KHÔNG ép bên đặt (trường `benDatCuaToi` của `/api/auth/me` rỗng — giao diện không suy từ vai trò) ⇒ đơn của nó sẽ ra
 * «không người hưởng» và Gửi đơn bị máy chủ chặn (`congDoiTacChuaCoVaiTro`). Báo trước để đối tác biết trước khi gõ; lập và lưu nháp vẫn được. Chỉ ẩn / hiện — máy chủ vẫn chặn.
 */
export const doiTacThieuVaiTro = (staff: PermissionHolder, benDatCuaToi: BenDatChon | null | undefined): boolean => holdsPartner(staff) && !benDatCuaToi;

/** Điều ô tra hồ sơ khách theo SĐT gửi kèm đơn (`bookerPayload` của booker.ts): hoặc gắn hồ sơ có sẵn / bỏ gắn, hoặc tạo hồ sơ cá nhân mới. */
export type BenDatGui = { bookerPartyId: string | null } | { newBooker: { fullName: string; phone: string } };

/**
 * Trường bên đặt gửi kèm đơn: dòng chỉ đọc (Đối tác) hoặc đại lý đã chọn thắng ô tra SĐT — khi đã chọn đại lý, ô tra SĐT bị ẩn nên lựa chọn cũ của nó (kể cả "tạo hồ sơ mới") không được gửi.
 * Không chọn gì thì giữ NGUYÊN điều ô tra SĐT gửi (hành vi hôm nay).
 */
export function gopBenDat(v: { chiDoc: BenDatChon | null; daChon: BenDatChon | null; tra: BenDatGui }): BenDatGui {
  const chon = v.chiDoc ?? v.daChon;
  return chon ? { bookerPartyId: chon.partyId } : v.tra;
}

/**
 * Mở lại đơn đã lưu: bên đặt đang lưu là đối tác (cờ `bookerLaDoiTac` do MÁY CHỦ tính) và người xem CÓ ô "Đặt qua đối tác" ⇒ nạp vào ô đó, không vào ô tra SĐT. Người không có ô (Đối tác, tài khoản lai)
 * giữ cách cũ: ô tra SĐT nạp hồ sơ đang lưu (giữ nguyên bên đặt văn phòng đã gắn — máy chủ miễn kiểm cho bên đặt đang lưu).
 */
export function noiNapBenDat(v: { coODatQua: boolean; bookerLaDoiTac: boolean; bookerPartyId: string | null }): "dat-qua" | "tra-sdt" {
  return v.coODatQua && v.bookerLaDoiTac && v.bookerPartyId !== null ? "dat-qua" : "tra-sdt";
}

/**
 * Nhãn ô tên khách ở form lập đơn và bảng «Đổi khách»: luôn là người ĐI TOUR (đã chọn đối tác hay chưa đều vậy — đối tác chỉ là bên đặt).
 * Tham số cố ý KHÔNG dùng (ghi chú nợ T3, Việc 9): giữ cùng chữ ký với `nhanSdtKhach` để hai nơi gọi lặp chung một vòng, và để đổi luật chữ sau này không phải sửa nơi gọi.
 */
export const nhanTenKhach = (_daChonDoiTac: boolean): string => "Tên khách đi tour *";
/** Nhãn ô SĐT: đã chọn đối tác thì ghi rõ là SĐT của khách (không phải của đối tác). */
export const nhanSdtKhach = (daChonDoiTac: boolean): string => (daChonDoiTac ? "Số điện thoại khách *" : "Số điện thoại *");

export const NHAN_BEN_DAT_DOI_TAC = "Bên đặt (đối tác)";
export const NHAN_HO_SO_KHACH = "Hồ sơ khách";
/** Nhãn dòng bên đặt ở trang đơn: theo cờ `bookerLaDoiTac` của DTO đơn — KHÔNG suy ở giao diện. */
export const nhanBenDat = (laDoiTac: boolean): string => (laDoiTac ? NHAN_BEN_DAT_DOI_TAC : NHAN_HO_SO_KHACH);

// ---------------------------------------------------------------------------------------------------------------------------------------------------------
// Khối "Phần đối tác" ở trang đơn

/** Có nên GỌI `GET /api/orders/:id/thuong-mai` không (ô `order.terms.view`; hướng dẫn viên chỉ mở được đơn mình phụ trách nên `assigned: true`). Máy chủ vẫn quyết: 404 ⇒ ẩn khối lặng lẽ. */
export const coXemPhanDoiTac = (staff: PermissionHolder, order: { staffId: string }): boolean => can(staff, "order.terms.view", { ownerId: order.staffId, assigned: true });

/**
 * Nút "Ghi mức tay": ô `order.terms.override` VÀ không giữ quyền Đối tác (route ghi từ chối cả tài khoản lai — vì phản hồi của nó là DTO văn phòng có tỷ lệ) VÀ đơn đã xác nhận, chưa Đã giao.
 * Khối còn tự ẩn nút khi đơn nháp (`duKien`) hoặc xác nhận trước đợt 1 (`chuaChup`) — xem `hienNutGhiTay`.
 */
export const duocGhiTay = (staff: PermissionHolder, order: { status: string; deliveredAt: string | null }): boolean =>
  can(staff, "order.terms.override") && !holdsPartner(staff) && order.status === "confirmed" && order.deliveredAt === null;

/** Khối người bán / tỷ lệ mua lại / giá vốn của bảng ghi tay: ô `supply.terms.view` (cũng là cổng của `GET /api/pricing/cung-ung`), không phải tài khoản giữ quyền Đối tác. */
export const coXemNguoiBan = (staff: PermissionHolder): boolean => can(staff, "supply.terms.view") && !holdsPartner(staff);

export const hienNutGhiTay = (coGhiTay: boolean, d: Pick<ThuongMaiVanPhongDto, "duKien" | "chuaChup">): boolean => coGhiTay && !d.duKien && !d.chuaChup;

export const TIEU_DE_VAN_PHONG = "Phần đối tác";
export const TIEU_DE_DOI_TAC = "Hoa hồng của bạn";
/** Tiêu đề khi tải khối THẤT BẠI (mạng / 500): chưa biết người xem là văn phòng hay Đối tác nên không dùng hai tiêu đề trên (Task 14, nợ (e)). Nhánh có dữ liệu không đổi. */
export const TIEU_DE_LOI = "Hoa hồng";
export const CAU_CHO_CAI_MUC = "Đang chờ Công ty cài mức cho một số dịch vụ";

export const nhanNguoiHuong = (d: Pick<ThuongMaiVanPhongDto, "nguoiHuong">): string => (d.nguoiHuong ? `Người hưởng: ${d.nguoiHuong.ten}` : "Không có người hưởng hoa hồng");

/** Dòng trạng thái của khối: đơn nháp tính theo bảng mức hôm nay (chưa lưu) / đơn xác nhận trước khi có bảng mức; không thì null. */
export function ghiChuTrangThai(d: Pick<ThuongMaiVanPhongDto, "duKien" | "chuaChup">): string | null {
  if (d.duKien) return "Dự kiến — tính theo bảng mức hôm nay, chưa lưu";
  if (d.chuaChup) return "Đơn xác nhận trước khi có bảng mức";
  return null;
}

/** Câu cảnh báo (màu đỏ) của dòng thiếu mức. `daChup` (đơn đã chụp mức lúc xác nhận): câu «cài mức mới không gỡ được…» thay đuôi «cần cài mức». Chưa có mức: «Chưa có mức cho đối tác này — cần cài mức (cấp) thì mới tính được hoa hồng; đơn bị giữ ở bước Khách đã trả đủ.»; lý do khác (hai mức xung đột…): giữ lý do của máy chủ rồi nối cùng đuôi. */
export const canhBaoThieuMuc = (thieu: string | null, daChup = false): string | null => {
  if (thieu === null) return null;
  const dau = thieu === NHAN_LY_DO_THIEU.NO_RULE ? "Chưa có mức cho đối tác này" : thieu;
  if (daChup) return `${dau} — ${CAU_THIEU_MUC_DA_CHUP}.`;
  return `${dau} — ${CAU_THIEU_MUC}; ${CAU_DON_BI_GIU}.`;
};

/** Tổng hoa hồng: null = chưa đủ mức (không bao giờ hiện 0 thay cho thiếu); 0 là số thật (đơn không người hưởng). `dinhDang` = hàm hiện tiền của nơi gọi. */
export const chuTongHoaHong = (v: number | null, dinhDang: (n: number) => string): string => (v === null ? "Chưa đủ mức" : dinhDang(v));
/**
 * ADR-0161 Đ4: dòng có hoa hồng LỚN HƠN thành tiền của chính dòng thì giá đại lý ra số âm — màn đơn không hiện số âm mà nói thẳng mức đang vượt giá bán. DTO và sổ không đổi (chỉ chữ hiển thị).
 * Bằng thành tiền không phải vượt (giá đại lý 0 là số thật).
 */
export const CAU_HOA_HONG_VUOT = "Hoa hồng vượt thành tiền — Kế toán xem lại";
/** Ô «Giá đại lý» của một dòng (văn phòng và Đối tác dùng chung): vượt ⇒ câu cảnh báo; thiếu mức ⇒ «—»; còn lại là số của máy chủ. */
export const chuGiaDaiLy = (d: { thanhTien: number; hoaHong: number | null; giaDaiLy: number | null }, dinhDang: (n: number) => string): string =>
  dongVuotThanhTien(d) ? CAU_HOA_HONG_VUOT : d.giaDaiLy === null ? "—" : dinhDang(d.giaDaiLy);
/**
 * Ô «Tổng giá đại lý»: còn một dòng vượt thì câu cảnh báo dù tổng còn dương (số dương che mất dòng sai); vừa vượt vừa thiếu mức thì câu vượt thắng «Chưa đủ mức» (cụ thể hơn, cùng thứ tự với `chuGiaDaiLy`).
 * Không dòng vượt: `null` = «Chưa đủ mức», còn lại là số của máy chủ.
 */
export const chuTongGiaDaiLy = (tong: { giaDaiLy: number | null }, dong: readonly { thanhTien: number; hoaHong: number | null }[], dinhDang: (n: number) => string): string =>
  dong.some(dongVuotThanhTien) ? CAU_HOA_HONG_VUOT : tong.giaDaiLy === null ? "Chưa đủ mức" : dinhDang(tong.giaDaiLy);
/** Ô hoa hồng trong bảng của Đối tác: null = Công ty chưa cài mức cho dòng đó. */
export const chuHoaHongDoiTac = (v: number | null, dinhDang: (n: number) => string): string => (v === null ? "Chờ Công ty cài mức" : dinhDang(v));
/** Khối nhà cung cấp (chỉ người có `supply.terms.view` nhận được từ máy chủ). */
export const chuNhaCungCap = (nc: { tyLeMua: string; giaVon: number }, dinhDang: (n: number) => string): string => `Mua lại ${nc.tyLeMua} — giá vốn ${dinhDang(nc.giaVon)}`;

export type DongDoiTac = ThuongMaiDoiTacDto["dong"][number];

/** ADR-0251 Q1.2: dòng tổng của khối «Phần đối tác» (văn phòng). Khối «Hoa hồng của bạn» (Đối tác) dùng `NHAN_TRA_CONG_TY` của src/shared/tinh-thu-hien-thi.ts. */
export const NHAN_DOI_TAC_TRA_CONG_TY = "Đối tác trả Công ty";
/**
 * ADR-0251 Q1.2: khối đối tác của trang đơn thêm dòng «Phí đưa đón» và dòng tổng trả Công ty KHI đơn là đơn phí bên đặt trả (cờ `phiBenDatTra` máy chủ tính) VÀ có dòng phí.
 * Đơn luật cũ (phí nằm trong tổng của khách) và đơn không đưa đón: khối giữ y như cũ. Cùng cờ đó, thẻ tiền của khách bỏ khối phí (`phiRoiTheTien`).
 */
export const hienPhiBenDat = (order: { phiBenDatTra: boolean; phiDuaDon: { dong: readonly unknown[] } | null }): boolean => order.phiBenDatTra && (order.phiDuaDon?.dong.length ?? 0) > 0;
/** Ô số trả Công ty: null mà giá đại lý còn thiếu ⇒ «Chưa đủ mức» (cùng chữ ô tổng); null vì phí của đơn nháp chưa tính được ⇒ «—» (thẻ tiền đã nói lượt nào thiếu). */
export const chuTraCongTy = (d: { traCongTy: number | null; tong: { giaDaiLy: number | null } }, dinhDang: (n: number) => string): string =>
  d.traCongTy !== null ? dinhDang(d.traCongTy) : d.tong.giaDaiLy === null ? "Chưa đủ mức" : "—";

// ---------------------------------------------------------------------------------------------------------------------------------------------------------
// Bảng trượt "Ghi mức tay"

/** Trần «Số tiền mỗi khách» (đồng) — MỘT hằng ở `so-dai-ly-nhap.ts`; bài nối ở ghi-tay-nhap-noi.test.ts so nó với `docHoaHongTay` của máy chủ (src/modules/orders/thuong-mai.ts). */
export { MOI_KHACH_TOI_DA };
export const LY_DO_TOI_THIEU = 10;
export const LY_DO_TOI_DA = 300;

/** Tỷ lệ phần trăm → phần vạn nguyên (12,5% = 1250). Dấu phẩy hoặc chấm, tối đa hai chữ số thập phân, 0…100; cho phép dấu % ở cuối. Cùng hàm với màn Hoa hồng. */
export const docTyLeTay = docTyLePhanTram;

/** Số tiền mỗi khách → đồng nguyên (bỏ dấu chấm nghìn), 0…100.000.000. Cùng hàm với màn Hoa hồng. */
export const docTienTay = docTienMoiKhach;

/** Dòng đếm dưới ô "Lý do" (đếm sau khi cắt khoảng trắng — cùng cách máy chủ đếm). */
export function demLyDo(raw: string): string {
  const n = raw.trim().length;
  if (n < LY_DO_TOI_THIEU) return `${n} ký tự — cần ít nhất ${LY_DO_TOI_THIEU}`;
  if (n > LY_DO_TOI_DA) return `${n}/${LY_DO_TOI_DA} ký tự — quá dài`;
  return `${n}/${LY_DO_TOI_DA} ký tự`;
}

export type NguoiBanForm = { loai: "KHONG_DOI" } | { loai: "TOUR_DAO" } | { loai: "NHA_CUNG_CAP"; partyId: string; tyLeMua: string };
export interface FormGhiTay {
  /** "Phần trăm" / "Số tiền mỗi khách" / "Không đổi hoa hồng". */
  kieu: "RATE" | "PER_PAX" | "KHONG_DOI";
  tyLe: string;
  moiKhach: string;
  nguoiBan: NguoiBanForm;
  lyDo: string;
}
export type TruongGhiTay = "muc" | "nguoiBan" | "tyLeMua" | "lyDo" | "chung";
export interface LoiGhiTay {
  readonly truong: TruongGhiTay;
  readonly message: string;
}
/** Thân `POST /api/orders/:id/thuong-mai/:serviceId` (xem `kiemThanGhiTay` của máy chủ). */
export interface ThanGhiTayGui {
  lyDo: string;
  hoaHong?: { kieu: "RATE"; tyLeBp: number } | { kieu: "PER_PAX"; moiKhach: number };
  nguoiBan?: { partyId: string; tyLeMuaBp?: number };
}

/**
 * Các ô của bảng "Ghi mức tay" → thân gửi máy chủ. Lỗi gom theo ô (người dùng thấy hết một lượt); thân chỉ có khi KHÔNG còn lỗi. Phần để "Không đổi" thì KHÔNG gửi (máy chủ chép từ bản hiện hành).
 * `congTyChuId` = hồ sơ Tour Đảo (từ `GET /api/pricing/cung-ung` → `congTyChu`); null thì không dựng được "Tour Đảo" (không đoán).
 */
export function docThanGhiTay(f: FormGhiTay, congTyChuId: string | null): { ok: true; body: ThanGhiTayGui } | { ok: false; loi: LoiGhiTay[] } {
  const loi: LoiGhiTay[] = [];
  const body: ThanGhiTayGui = { lyDo: f.lyDo.trim() };
  if (f.kieu === "RATE") {
    const r = docTyLeTay(f.tyLe);
    if (r.ok) body.hoaHong = { kieu: "RATE", tyLeBp: r.bp };
    else loi.push({ truong: "muc", message: r.message });
  } else if (f.kieu === "PER_PAX") {
    const r = docTienTay(f.moiKhach);
    if (r.ok) body.hoaHong = { kieu: "PER_PAX", moiKhach: r.dong };
    else loi.push({ truong: "muc", message: r.message });
  }
  const nb = f.nguoiBan;
  if (nb.loai === "TOUR_DAO") {
    if (congTyChuId === null) loi.push({ truong: "nguoiBan", message: "Chưa biết hồ sơ của Tour Đảo — tải lại trang rồi thử lại." });
    else body.nguoiBan = { partyId: congTyChuId };
  } else if (nb.loai === "NHA_CUNG_CAP") {
    if (nb.partyId.trim() === "") loi.push({ truong: "nguoiBan", message: "Chọn nhà cung cấp." });
    const r = docTyLeTay(nb.tyLeMua);
    if (!r.ok) loi.push({ truong: "tyLeMua", message: nb.tyLeMua.trim() === "" ? "Nhập tỷ lệ mua lại của nhà cung cấp." : r.message });
    if (nb.partyId.trim() !== "" && r.ok) body.nguoiBan = { partyId: nb.partyId.trim(), tyLeMuaBp: r.bp };
  }
  if (f.kieu === "KHONG_DOI" && nb.loai === "KHONG_DOI") loi.push({ truong: "chung", message: "Chọn đổi mức hoa hồng hoặc đổi nhà cung cấp." });
  const ly = f.lyDo.trim();
  if (ly.length < LY_DO_TOI_THIEU) loi.push({ truong: "lyDo", message: `Ghi lý do (ít nhất ${LY_DO_TOI_THIEU} ký tự).` });
  else if (ly.length > LY_DO_TOI_DA) loi.push({ truong: "lyDo", message: `Lý do tối đa ${LY_DO_TOI_DA} ký tự.` });
  else if (hasLongDigitRun(ly)) loi.push({ truong: "lyDo", message: PHONE_IN_TEXT_MESSAGE });
  return loi.length === 0 ? { ok: true, body } : { ok: false, loi };
}

/**
 * Sửa 5 sau rà soát «Sổ đại lý đợt 2» (chủ duyệt 24/10, Ruling R-156): câu CẢNH BÁO cạnh nút «Ghi mức» khi mức đang gõ làm tổng hoa hồng của đơn nhỏ hơn giảm giá đã áp
 * (đại lý chịu giảm giá lớn hơn hoa hồng). KHÔNG chặn — máy chủ vẫn nhận. Số tính bằng `chenhGiamGiaSauGhiTay` (src/shared/hoa-hong-dong.ts — một công thức); dữ liệu là
 * DTO văn phòng của màn thương mại (người mở được bảng ghi tay luôn thấy số hoa hồng) + `giamGiaHieuLuc` của đơn đang mở. null = không báo (Không đổi hoa hồng, ô chưa
 * đúng dạng — lỗi ô tự nói, đơn không người hưởng, không vượt).
 */
export function canhBaoHaMucTay(v: {
  dto: Pick<ThuongMaiVanPhongDto, "nguoiHuong"> & { dong: readonly { serviceId: string; thanhTien: number; coSoHoaHong: number; soKhachTinh: number; hoaHong: number | null }[] };
  serviceId: string;
  form: Pick<FormGhiTay, "kieu" | "tyLe" | "moiKhach">;
  giamGiaHieuLuc: number;
  dinhDang: (n: number) => string;
}): string | null {
  if (!v.dto.nguoiHuong || v.form.kieu === "KHONG_DOI") return null;
  let moi: MucGhiTay;
  if (v.form.kieu === "RATE") {
    const r = docTyLeTay(v.form.tyLe);
    if (!r.ok) return null;
    moi = { kieu: "RATE", tyLeBp: r.bp };
  } else {
    const r = docTienTay(v.form.moiKhach);
    if (!r.ok) return null;
    moi = { kieu: "PER_PAX", moiKhach: r.dong };
  }
  const k = chenhGiamGiaSauGhiTay({ dong: v.dto.dong, serviceId: v.serviceId, moi, giamGiaHieuLuc: v.giamGiaHieuLuc });
  if (!k) return null;
  return `Mức này làm tổng hoa hồng của đơn còn ${v.dinhDang(k.tongHoaHong)}, nhỏ hơn giảm giá đã áp cho đơn (${v.dinhDang(v.giamGiaHieuLuc)}); đại lý sẽ phải trả thêm cho công ty phần chênh ${v.dinhDang(k.chenh)}. Vẫn lưu được nếu đúng ý.`;
}
