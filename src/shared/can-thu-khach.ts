/**
 * Ba con số của KHÁCH ở đơn theo luật sổ mới (ADR-0284 Đ5 mục 2, Đ6 mục 1, Đ7; ADR-0287; chủ duyệt 25/12/2026) — luật THUẦN, MỘT nơi cho biên nhận, trang đơn, «Việc của tôi» và (lát L5)
 * chốt chặn của bước «Đối tác đã trả đủ». Số vào do nơi gọi ghép: `orders` cấp K, X; `billing` cấp số đã thu và KHÔNG đọc K, X (Đ6 mục 4, 6).
 * K = khách đã trả phía đối tác; X = số nhờ Tour Đảo thu hộ; T = khách đã trả phía Tour Đảo, gồm tiền tại quầy và khoản đang chờ Kế toán; M = tiền mặt phía Tour Đảo đã thu ở phần Tour
 * Đảo, gồm khoản đang chờ (đã có người cầm thì không thu lần nữa), không gồm tiền tại quầy.
 */
import { CHU_SO_MOI } from "./so-luong-a-chu.ts";

/** «Phải thu» trên biên nhận và số khách còn phải trả ở trang đơn. `conLai` = «còn lại» của `billing` (đã trừ T). */
export const phaiThuKhach = (i: { conLai: number; k: number }): number => Math.max(0, i.conLai - i.k);
/** Số hướng dẫn viên cần thu. `phanConLai` = phần Tour Đảo khách còn phải trả, lấy từ hàm chia phần của biên nhận sau khi đã tính K. Không nơi nào trả X thô thay số này. */
export const soCanThu = (i: { phanConLai: number; x: number; m: number }): number => Math.min(Math.max(0, i.phanConLai), Math.max(0, i.x - i.m));
/** Tiền khách trả phía Tour Đảo của một «thu cho ai»: tiền mặt (`cho` = phần còn chờ Kế toán), trả bằng đường khác (chuyển cọc từ đơn khác, chuyển khoản), và số đã trả lại khách. */
export interface KhoanPhiaTourDao { mat: number; cho: number; khac: number; hoan: number }
/**
 * Số tiền mặt đã thu hộ, ròng (`m`), và phần còn chờ Kế toán (`mCho`). Số trả lại khách, HÌNH THỨC NÀO CŨNG VẬY, trừ vào phần khách trả bằng đường khác trước, quá phần đó mới trừ vào tiền mặt:
 * thu tiền mặt rồi hoàn chuyển khoản thì khách phải đưa lại; hoàn khoản cọc đã chuyển sang thì số đã thu hộ giữ nguyên.
 */
export function tienMatDaThuHo(ds: Iterable<KhoanPhiaTourDao>): { m: number; mCho: number } {
  let [mat, mCho, khac, hoan] = [0, 0, 0, 0];
  for (const d of ds) { mat += d.mat; mCho += d.cho; khac += d.khac; hoan += d.hoan; }
  return { m: Math.max(0, mat - Math.max(0, hoan - khac)), mCho };
}
/** Số vượt khi K + T lớn hơn phải thu hiện hành (0 = không vượt). */
export const soVuotTong = (i: { phaiThu: number; k: number; t: number }): number => Math.max(0, i.k + i.t - i.phaiThu);

/**
 * Người này ở đơn này chỉ được thấy số cần thu của khách (ADR-0284 Đ6 mục 2): đơn theo luật sổ mới đã rời nháp, và người chỉ xem đơn được giao (hướng dẫn viên — `seesOnlyAssignedOrders`).
 * MỘT câu trả lời cho mọi chỗ ẩn tiền: thẻ «Thanh toán», danh sách khoản thu, dòng giá của dịch vụ, khối «Phần đối tác», danh sách Đơn hàng. Đơn luật cũ, nháp, người khác: như trước.
 */
export const chiThaySoCanThu = (don: { soLuongA: boolean | null; status: string }, chiXemDonDuocGiao: boolean): boolean => chiXemDonDuocGiao && don.soLuongA === true && don.status !== "draft";

export type TrangThaiCanThu = "can_thu" | "cho_xac_nhan" | "da_thu_du" | "khong_nho" | "khong_can_thu";
/** Điều hướng dẫn viên được biết về tiền của khách: KHÔNG có X thô; `daThuHo` chỉ có khi đã thu hộ đủ (số nằm trong câu ADR cho). */
export interface CanThuKhachDto { trangThai: TrangThaiCanThu; /** Số cần thu bằng tiền mặt; cũng là số điền sẵn của hộp «Nhập khoản thu». */ canThu: number; /** Tiền mặt đã báo thu, chờ Kế toán xác nhận. */ choXacNhan: number; /** Tiền mặt đã thu, Kế toán đã xác nhận, ròng phần đã trả lại khách. */ daXacNhan: number; daThuHo: number | null }

/** `mCho` = phần của M đang chờ Kế toán. «Đã thu hộ đủ» chỉ khi không còn khoản nào chờ (ADR-0287 mục 2, lời chủ «chưa xác nhận thì không tính là đã thu»). */
export function canThuKhach(i: { phanConLai: number; x: number; m: number; mCho: number }): CanThuKhachDto {
  const canThu = soCanThu(i);
  const du = i.mCho === 0 && i.x > 0 && i.m >= i.x;
  const trangThai: TrangThaiCanThu = canThu > 0 ? "can_thu" : i.mCho > 0 ? "cho_xac_nhan" : du ? "da_thu_du" : i.x === 0 ? "khong_nho" : "khong_can_thu";
  return { trangThai, canThu, choXacNhan: i.mCho, daXacNhan: Math.max(0, i.m - i.mCho), daThuHo: du ? i.x : null };
}

/** Chữ chủ chốt: ADR-0284 Đ6 mục 2, Đ7, Đ8 mục 2; ADR-0287 mục 2. */
export const NHAN_CAN_THU_KHACH = "Cần thu của khách";
export const CAU_KHONG_NHO_THU_HO = "Đối tác không nhờ thu hộ ở đơn này";
export const NHAN_CHO_KE_TOAN = "Đã báo thu, chờ Kế toán xác nhận";
export const CAU_DOI_TAC_TU_THU_XEP = "Khoản này do đối tác và khách tự thu xếp.";
/**
 * Khách trả dư (ADR-0284 Đ7; điều phối chốt 25/12/2026: MỘT câu): `vuot` = hai số đã trả cộng lại vượt phải thu; `hoan` = phần khách trả phía Tour Đảo vượt phải thu, Kế toán phải hoàn cho
 * khách. Phần còn lại nằm ở số đối tác đã thu, đối tác và khách tự thu xếp.
 */
export function cauVuotTong(i: { vuot: number; hoan: number; /** Đã qua bước chốt: không còn lệnh hoàn cho khách (ADR-0283 Đ9). */ daChot?: boolean }, vnd: (n: number) => string): string | null {
  if (i.vuot <= 0) return null;
  const con = i.vuot - i.hoan;
  return `Hai số đã trả cộng lại vượt tổng ${vnd(i.vuot)}: ${i.hoan <= 0 ? CHU_SO_MOI.duKhongHoan : i.daChot ? CHU_SO_MOI.duDaChot : con <= 0 ? CHU_SO_MOI.duHoanHet(vnd(i.hoan)) : CHU_SO_MOI.duHoanMotPhan(vnd(i.hoan), vnd(con))}`;
}

/**
 * Khách trả dư ở phía Tour Đảo thì số Tour Đảo nợ lại đối tác ĐÃ GỒM khoản phải hoàn cho khách (hoàn xong, «Đã thu» giảm đúng số đó — ADR-0283 Đ4): nói rõ để Kế toán không trả hai lần.
 * `no` = số đối tác còn nợ, giữ dấu; `hoan` = số Tour Đảo phải hoàn cho khách. `cho` > 0 (còn tiền chưa xác nhận) ⇒ null: số khách đã trả gồm khoản chờ còn số nợ thì chưa, nói ra là sai.
 */
export function cauSauHoanKhach(i: { no: number; hoan: number; cho: number; daChot?: boolean }, vnd: (n: number) => string): string | null {
  if (i.hoan <= 0 || i.cho > 0 || i.daChot) return null;
  const sau = i.no + i.hoan;
  const dau = i.no < 0 ? `Số này gồm cả ${vnd(Math.min(i.hoan, -i.no))} phải hoàn cho khách. ` : "";
  return `${dau}Hoàn cho khách xong thì ${sau < 0 ? `Tour Đảo còn nợ lại đối tác ${vnd(-sau)}` : sau > 0 ? `đối tác nợ Tour Đảo ${vnd(sau)}` : "hai bên hết nợ"}.`;
}

export interface DongCanThu { loai: TrangThaiCanThu | "da_xac_nhan" | "khong_thu_them"; chu: string }
/**
 * Dòng tiền của hướng dẫn viên ở «Việc của tôi», danh sách Đơn hàng và trang đơn. Dòng đầu là việc phải làm (số cần thu) hoặc kết quả; hết phải thu thì nói rõ không thu thêm (đơn không nhờ thu hộ: câu «không nhờ thu hộ» là đủ). Kèm số đã báo thu
 * và số đã được xác nhận (ADR-0287 ví dụ 3; điều phối chốt 25/12/2026).
 */
export function dongCanThu(c: CanThuKhachDto, vnd: (n: number) => string): DongCanThu[] {
  const cho: DongCanThu[] = c.choXacNhan > 0 ? [{ loai: "cho_xac_nhan", chu: `${NHAN_CHO_KE_TOAN}: ${vnd(c.choXacNhan)}` }] : [];
  // «Đã thu hộ đủ X» đã nói đúng số này thì không lặp lại.
  const daThu: DongCanThu[] = c.daXacNhan > 0 && c.daXacNhan !== c.daThuHo ? [{ loai: "da_xac_nhan", chu: CHU_SO_MOI.daThuDaXacNhan(vnd(c.daXacNhan)) }] : [];
  const thoi: DongCanThu = { loai: "khong_thu_them", chu: CHU_SO_MOI.khongThuThem };
  switch (c.trangThai) {
    case "can_thu": return [{ loai: "can_thu", chu: `${NHAN_CAN_THU_KHACH}: ${vnd(c.canThu)} tiền mặt` }, ...cho, ...daThu];
    case "cho_xac_nhan": return [...cho, ...daThu, thoi];
    case "da_thu_du": return [{ loai: "da_thu_du", chu: `Đã thu hộ đủ ${vnd(c.daThuHo ?? 0)}` }, ...daThu, thoi];
    case "khong_nho": return [{ loai: "khong_nho", chu: CAU_KHONG_NHO_THU_HO }, ...daThu]; // câu này (ADR-0284 Đ6 mục 2) đã nói không phải thu; thêm «Không cần thu thêm» là hai câu một ý (chủ dự án 26/12/2026)
    case "khong_can_thu": return [{ loai: "khong_can_thu", chu: CHU_SO_MOI.khongCanThuNua }, ...daThu];
  }
}
/** Câu đầu form «Nhập khoản thu» khi không còn gì phải thu: mời ghi chỉ khi khách thật sự đưa thêm (ADR-0284 Đ6 mục 3: tiền thật thì vẫn ghi được). null khi còn phải thu. */
export const cauKhongThuThem = (c: CanThuKhachDto, vnd: (n: number) => string): string | null =>
  c.canThu > 0 ? null : [...dongCanThu(c, vnd).map((d) => (/\.$/.test(d.chu) ? d.chu : `${d.chu}.`)), CHU_SO_MOI.chiGhiKhiDuaThem].join(" ");
