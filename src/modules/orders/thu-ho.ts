// Hai số của khách trên đơn theo luật sổ mới (ADR-0284 Đ3, Đ4; lát L3): cổng số «nhờ thu hộ» lúc LƯU và lúc XÁC NHẬN, đọc thân của lệnh sửa. Luật ở hàm thuần `src/shared/tien-khach.ts`;
// SQL ở `chang-hanh-khach-repo.ts`. Đơn luật cũ: số nhờ thu hộ luôn 0, không cổng nào ở đây chạy thêm câu đọc.
import { error } from "../../shared/http";
import type { BanChup } from "../../shared/hoa-hong-dong";
import { CHU_SO_MOI } from "../../shared/so-luong-a-chu";
import { dauSoLucXacNhan } from "../../shared/so-luong-a";
import { phanTourDao, xetNhoThuHo, type KetQuaTienKhach } from "../../shared/tien-khach";
import type { OrderDetailDto } from "../../shared/contracts";
import { vnToday } from "../../shared/vn-date";

const dong = (n: number): string => `${n.toLocaleString("vi-VN")} ₫`;
/** Kết quả luật thuần → 409 kèm câu; `null` = hợp lệ. */
export function loiTienKhach(kq: KetQuaTienKhach): Response | null {
  if (kq.ok) return null;
  const cau = { khach_da_tra_vuot: CHU_SO_MOI.khachDaTraVuot, thu_ho_vuot: CHU_SO_MOI.thuHoVuot, thu_ho_ngoai_check_in: () => CHU_SO_MOI.thuHoChiCheckin, thu_ho_kenh_tat: () => CHU_SO_MOI.thuHoKenhTat }[kq.ma];
  return error(409, kq.ma, cau(dong(kq.tran)));
}
const THU_HO_DON_CU = () => error(409, "thu_ho_khong_ap", CHU_SO_MOI.thuHoKhongAp);

/** Mốc luật sổ do route đọc (`mocSoLuongAChoLenh`): không đọc được ⇒ 503, không đoán. */
type DocMoc = () => Promise<{ loi: Response } | { moc: string | null }>;
/**
 * Cổng số «nhờ thu hộ» lúc lập và lưu nháp — xét số SẼ lưu (`gui` null = thân không có khoá ⇒ giữ số đang lưu; đơn mới = 0). Máy chủ TỪ CHỐI, không tự đổi số: đơn không phải «Trả lúc
 * check-in» mà số > 0 (kể cả nháp vừa đổi khỏi hình thức đó) ⇒ 409, form phải gửi 0. `null` = được lưu.
 */
export async function congThuHoKhiLuu(
  i: { seLuu: number; khachDaTra: number; checkin: boolean; kenhTat: boolean; benDatTraPhi: boolean }, docMoc: DocMoc,
  /** Phần Tour Đảo của đơn SẼ lưu (`phanTourDaoCuaThan`) — chỉ hỏi khi hình thức và kênh thu đã hợp lệ. */
  phan: () => Promise<number>,
): Promise<Response | null> {
  if (i.seLuu === 0) return null;
  const m = await docMoc();
  if ("loi" in m) return m.loi;
  if (dauSoLucXacNhan({ benDatTraPhi: i.benDatTraPhi, moc: m.moc, homNay: vnToday(new Date()) }) !== 1) return THU_HO_DON_CU();
  const truoc = xetNhoThuHo({ x: i.seLuu, k: 0, phanTourDao: Number.MAX_SAFE_INTEGER, checkin: i.checkin, kenhTat: i.kenhTat }); // hình thức và kênh thu trước, khỏi dựng bản chụp
  return loiTienKhach(truoc.ok ? xetNhoThuHo({ x: i.seLuu, k: i.khachDaTra, phanTourDao: await phan(), checkin: i.checkin, kenhTat: i.kenhTat }) : truoc);
}

/** Phần của đơn mà cổng lúc xác nhận cần (đọc sau `getMeta` như số khai). */
export type DonXetThuHo = Pick<OrderDetailDto, "nhoThuHo" | "daXemThuHo" | "declaredDeposit" | "traLucCheckin" | "services" | "giamGiaHieuLuc">;
/**
 * Cổng số «nhờ thu hộ» ở mọi cửa xác nhận (gọi trong `cocChoXacNhan`): lô sẽ ghi dấu 0 mà số > 0 ⇒ từ chối (số nằm chết trên đơn luật cũ); còn lại kiểm lại trần theo bản chụp của
 * chính lô (nháp chỉ có người bán dự kiến). Kênh thu Tắt không tới được đây: đơn đó không chọn được «Trả lúc check-in» (`traLucCheckinHopLe`).
 */
export function congThuHoXacNhan(o: DonXetThuHo, chup: readonly BanChup[], dauSo: 0 | 1, /** Người duyệt bấm «Còn vé»: không sửa được số, câu báo nói phải trả đơn cho người lập. */ nguoiXet = false,
  /** Tên người lập khi người bấm là người khác (để câu báo nói phải nhờ ai); null = chính người lập bấm. */ nhoNguoiLap: string | null = null): Response | null {
  const x = o.nhoThuHo ?? 0; // đơn đọc thẳng từ cơ sở dữ liệu luôn có số; `null` chỉ ở bản đã che cho hướng dẫn viên
  // Lời chủ 25/12/2026: đơn «Trả lúc check-in» mà chưa ai xem số nhờ thu hộ (nháp soạn trước ngày bắt đầu) thì không xác nhận được. Số 0 đã xem là lời của người lập: được.
  if (dauSo === 1 && o.traLucCheckin && x === 0 && o.daXemThuHo !== true) {
    return error(409, "thu_ho_chua_xem", nguoiXet ? CHU_SO_MOI.thuHoChuaXemNguoiXet(nhoNguoiLap) : nhoNguoiLap !== null ? CHU_SO_MOI.thuHoChuaXemNho(nhoNguoiLap) : CHU_SO_MOI.thuHoChuaXem);
  }
  if (!(x > 0)) return null;
  if (dauSo !== 1) return nguoiXet ? error(409, "thu_ho_khong_ap", CHU_SO_MOI.thuHoNguoiXetKhongAp) : THU_HO_DON_CU();
  const dongDv = o.services.map((s) => ({ id: s.id, thanhTien: s.items.reduce((t, x) => t + x.lineTotal, 0) }));
  const kq = xetNhoThuHo({ x, k: o.declaredDeposit, phanTourDao: phanTourDao({ dong: dongDv, chup, giamGiaHieuLuc: o.giamGiaHieuLuc, phiKhachTra: 0 }), checkin: o.traLucCheckin, kenhTat: false });
  if (nguoiXet && !kq.ok) return error(409, kq.ma, kq.ma === "thu_ho_vuot" ? CHU_SO_MOI.thuHoNguoiXetVuot : CHU_SO_MOI.thuHoNguoiXetKhongAp);
  return loiTienKhach(kq);
}
