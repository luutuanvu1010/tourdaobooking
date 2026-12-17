// Cổng «Duyệt trả sau» của billing (ADR-0273 Đ1 mục 2c–2e, 2g; mục 11 (i)): đọc chính sách, loại bên đặt, dấu chờ hậu kiểm, nợ của bên đặt (đơn quá hạn, tổng nợ theo duyệt),
// hạn mức và «Công nợ còn lại» của CHÍNH đơn đang duyệt, rồi hỏi MỘT luật thuần `quyetDuyetTraSau`. `orders` gọi qua hàm do gốc lắp ráp tiêm (`ctx.kiemDuyetTraSau`).
// KHÔNG tự kiểm quyền người gọi và KHÔNG xét trạng thái đơn (nháp, huỷ, đã là Trả sau, «Trả lúc check-in», đủ vé) — đó là phần của route ở `orders`.
import { quyetDuyetTraSau, type KetQuaKiemDuyet } from "../../shared/duyet-tra-sau";
import { vnToday } from "../../shared/vn-date";
import { congNoNhieuDon } from "./cong-no-dai-ly";
import { benDoiTacKhongLe, chinhSachDuyetHienHanh } from "./duyet-tra-sau-repo";
import { hanMucHieuLuc, noCuaBenDat } from "./tra-sau";
import { benChoHauKiem, dangGanToChuc, phienBanHienTai } from "./tra-sau-repo";

/**
 * `null` = không tính được tiền của đơn ⇒ nơi gọi trả 503, không đoán (ADR-0273 Đ1 mục 2). Nợ của đơn = «Công nợ còn lại» của phần nghiệp vụ «Công nợ đại lý» (ADR-0182 Đ1) —
 * cùng hàm với phiếu công nợ, không công thức thứ hai; đơn đang duyệt còn là Thanh toán ngay nên CHƯA nằm trong `tongTheoDuyet` của bên đặt.
 */
/**
 * `nguoiDuyetPartyId`: hồ sơ của người bấm duyệt (từ phiên, không từ trình duyệt). Bên đặt là chính hồ sơ đó, hoặc là tổ chức người đó đang gắn (người quản lý, thành viên — view
 * công bố `v_pty_org_link`) ⇒ từ chối: không ai tự cho mình nợ (khuôn `tuDatTraSau` của lệnh cấp hạn mức, ADR-0172).
 */
export async function kiemDuyetTraSau(db: D1Database, i: { orderId: string; benDat: string; nguoiDuyetPartyId: string | null; bayGio?: string }): Promise<KetQuaKiemDuyet | null> {
  const bayGio = i.bayGio ?? new Date().toISOString();
  const benDatCuaNguoiDuyet = i.nguoiDuyetPartyId !== null && (i.nguoiDuyetPartyId === i.benDat || (await dangGanToChuc(db, i.nguoiDuyetPartyId, i.benDat)));
  const version = await phienBanHienTai(db, i.benDat);
  const [chinhSach, laDoiTacKhongLe, choHauKiem, no, hanMuc, cuaDon] = await Promise.all([
    chinhSachDuyetHienHanh(db, bayGio),
    benDoiTacKhongLe(db, i.benDat),
    benChoHauKiem(db, i.benDat),
    noCuaBenDat(db, i.benDat, bayGio),
    hanMucHieuLuc(db, i.benDat, vnToday(new Date(bayGio))),
    congNoNhieuDon(db, [{ id: i.orderId, booker_party_id: i.benDat, status: "confirmed" }]),
  ]);
  const x = cuaDon.get(i.orderId);
  if (!x) return null;
  const kq = quyetDuyetTraSau({ benDatCuaNguoiDuyet, chinhSach, laDoiTacKhongLe, choHauKiem, coDonQuaHan: no.coDonQuaHan, noCuaDon: x.no, noTheoDuyet: no.tongTheoDuyet, hanMuc });
  return kq.ok ? { ...kq, version } : kq;
}

export { chinhSachDuyetHienHanh } from "./duyet-tra-sau-repo";
