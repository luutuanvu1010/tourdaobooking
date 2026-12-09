// ADR-0251 Q2 — dòng «Phí đưa đón» (PHI_DUA_DON) trên sổ: khoản bên đặt nợ Công ty về phí đưa đón của đơn mang dấu 1 (phí không nằm trong tổng của khách).
// Bốn lệnh làm phí đổi (xác nhận, sửa số khách, huỷ, đổi khách) gọi `cauPhiDonTrenSo` qua gốc lắp ráp (`ctx.cauPhiDonTrenSo`; `orders` không import billing) rồi nối câu vào
// CHÍNH lô của lệnh. Dòng chỉ-thêm, số dương: ghi phần chênh giữa phí hiện hành và tổng ròng đang có trên sổ (tăng ⇒ bên đặt → Công ty; giảm ⇒ Công ty → bên đặt), không đảo
// từng dòng gốc. Một phiếu `PHI_DUA_DON` cho mỗi lần đổi. Không có đường tay (Q2.5: `dieu-chinh.ts` không nhận loại này; lệnh «Huỷ dòng sổ» từ chối — service.ts).
import type { CauPhiSo, KetQuaPhiSo, LyDoPhiSo, VaoPhiSo } from "../../shared/phi-don-so-kieu.ts";
import { KHONG_PHI_SO } from "../../shared/phi-don-so-kieu.ts";
import { benDatHuong } from "../orders";
import { dongPhiCanGhi } from "./rules";
import { dauPhiBenDat, lineIfPostingStatement, linesOfOrder, ownerCompanyId, postingIfLenhPhiStatement } from "./repository";
import { toLineRow } from "./service";

/** Câu từ chối khi phí không còn ai gánh (đơn dấu 1, bên đặt sau lệnh không phải đối tác được hưởng). Cùng mã với cổng «Đổi khách» của orders (Q1.4). Chữ TẠM, chờ chủ chọn. */
export const CAU_PHI_DON_CAN_DOI_TAC = "Đơn đã chuyển phí đưa đón sang đối tác nên chỉ đổi được sang một đối tác khác.";

/** Nhãn lý do của phiếu (cột `reason`) — tên lệnh như ở nhật ký đơn. */
const NHAN_LY_DO: Record<LyDoPhiSo, string> = { xac_nhan: "Xác nhận đơn", sua_so_khach: "Sửa số khách", huy: "Huỷ đơn", doi_ben_dat: "Đổi khách" };

/**
 * Dựng câu sổ đưa nợ phí của đơn về đúng `phiMoi` cho `benDat` (bên đặt cũ về 0). Đơn luật cũ (dấu 0) và nháp: không câu nào. Lệnh xác nhận: dấu chưa ghi — quyết theo bên đặt lúc xác
 * nhận bằng CÙNG vị từ với câu xác nhận (`benDatHuong` của orders); vai đổi chen giữa thì trigger khớp tạm tính (0210) huỷ cả lô.
 * Lớp an toàn (B4-R10): đơn dấu 1 mà bên đặt sau lệnh không phải đối tác được hưởng (hoặc không có) trong khi phí > 0 ⇒ `ok: false` 409 — lệnh bị từ chối, không bao giờ im lặng
 * bỏ dòng phí. Không đọc được hồ sơ công ty chủ khi có dòng phải ghi ⇒ 503.
 */
export async function cauPhiDonTrenSo(db: D1Database, i: VaoPhiSo): Promise<KetQuaPhiSo> {
  if (!Number.isSafeInteger(i.phiMoi) || i.phiMoi < 0) throw new Error(`phí đưa đón không hợp lệ: ${i.phiMoi}`);
  const dauLuu = await dauPhiBenDat(db, i.orderId);
  if (dauLuu === undefined) return { ok: false, status: 409, code: "not_found", message: "Không tìm thấy đơn." };
  const huong = i.benDat !== null && (await benDatHuong(db, i.benDat));
  const dau = dauLuu === null && i.lyDo === "xac_nhan" ? (huong ? 1 : 0) : dauLuu;
  if (dau !== 1) return { ok: true, cau: KHONG_PHI_SO };
  if (i.phiMoi > 0 && !huong) return { ok: false, status: 409, code: "phi_don_can_doi_tac", message: CAU_PHI_DON_CAN_DOI_TAC };
  const [congTyId, dongDb] = await Promise.all([ownerCompanyId(db), linesOfOrder(db, i.orderId)]);
  const lines = dongDb.map(toLineRow);
  const coDongPhi = lines.some((l) => l.kind === "PHI_DUA_DON");
  if (!congTyId) {
    if (i.phiMoi === 0 && !coDongPhi) return { ok: true, cau: KHONG_PHI_SO };
    return { ok: false, status: 503, code: "owner_company_missing", message: "Chưa có hồ sơ công ty chủ — báo người phụ trách hệ thống." };
  }
  const ghi = dongPhiCanGhi(lines, congTyId, i.benDat, i.phiMoi);
  if (ghi.length === 0) return { ok: true, cau: KHONG_PHI_SO };
  const cau: CauPhiSo = ({ at, auditId }) => {
    const postingId = crypto.randomUUID();
    return [
      postingIfLenhPhiStatement(
        db,
        { id: postingId, kind: "PHI_DUA_DON", orderId: i.orderId, reason: NHAN_LY_DO[i.lyDo], reversesPostingId: null, occurredDate: i.ngay, dueSnapshot: null, at, by: i.by },
        auditId,
      ),
      // Mỗi dòng gác bằng phiếu: phiếu không chèn (lệnh thua) ⇒ không dòng; câu cuối có changes() = 1 ⟺ lệnh thắng (chuỗi changes() của câu nối sau không gãy).
      ...ghi.map((d) =>
        lineIfPostingStatement(db, { id: crypto.randomUUID(), postingId, ...d, kind: "PHI_DUA_DON", orderId: i.orderId, orderServiceId: null, receiptId: null, reversesLineId: null, at, by: i.by }),
      ),
    ];
  };
  return { ok: true, cau };
}
