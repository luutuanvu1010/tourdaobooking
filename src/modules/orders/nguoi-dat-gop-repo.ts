// TỆP SQL "NỬA NGHIÊM" thứ ba của module orders (ADR-0068 Đ1 bước 5, Đ6; hằng `NUA_NGHIEM` ở src/architecture.test.ts): đọc đơn theo người đặt và câu CHƯA CHẠY đổi
// người đặt khi gộp hồ sơ. CHỈ gốc lắp ráp (src/index.ts) gọi — qua ctx.gopHoSo của route gộp ở parties (parties không import orders). Mọi câu qua defineSql,
// đọc hồ sơ CHỈ qua view công bố v_pty_party_label. Import đuôi .ts, không import module khác.
import type { DonCuaNguoiDatTom } from "../../shared/router.ts";
import { defineSql } from "../../shared/sql-registry.ts";
import { maHoacNhanDaXoa } from "../../shared/thung-rac.ts";
import { coSoTuDau } from "../../shared/so-luong-a.ts";
import { VE_BEN_DAT_HUONG } from "./chang-hanh-khach-repo.ts";
import { DIEU_KIEN_DON_CON_SONG } from "./thung-rac-repo.ts";

/** Phần điều kiện tiền của trigger orders_money_update (0007) mà bề mặt mới được đọc: đơn thoả điều kiện này thì MỌI câu UPDATE lên nó bị CSDL từ chối.
 * Cố ý chép một PHẦN điều kiện của trigger: sửa một nơi thì sửa nơi kia. KHÔNG đọc ba cột cọc cũ (deposit_amount / deposit_method / remaining_amount) — bài NT-R9
 * (src/coc-cu-khong-doc.test.ts, ADR-0026 đ9) cấm; đơn lệch riêng ở ba cột đó không được báo trước, nhưng trigger vẫn huỷ cả lô gộp (không ghi dở). */
const LECH_TIEN = `(o.subtotal < 0 OR o.discount < 0 OR o.total IS NOT o.subtotal - o.discount)`;
const DON_CUA_NGUOI_DAT = defineSql(
  "orders",
  "don_cua_nguoi_dat",
  `SELECT o.order_code, o.status, o.delivered_at, ${LECH_TIEN} AS lech, NOT ${DIEU_KIEN_DON_CON_SONG("o")} AS da_xoa,
     (o.payment_term = 'CREDIT' OR (SELECT c.enabled FROM ord_checkin_payment c WHERE c.order_id = o.id ORDER BY c.valid_from_at DESC LIMIT 1) IS 1) AS tien,
     o.agent_ledger_basis AS dau
   FROM orders o WHERE o.booker_party_id = ?1 ORDER BY o.order_code`,
);
// ?1 người đặt cũ (A), ?2 người đặt mới (B), ?3 mốc lô (ISO UTC). updated_at tăng NGHIÊM NGẶT (khuôn nextStamp của repository.ts): mốc lô nếu lớn hơn, không
// thì mốc cũ + 1 mili-giây. ADR-0283 Đ1: đơn luật sổ mới mà hồ sơ chính (vừa) không còn là đối tác ⇒ giờ sửa thành NULL, cột NOT NULL huỷ cả lô (kế hoạch gộp đã chặn trước với câu rõ).
// KHÔNG đặt cột dấu trong SET: khoá Thùng rác xét theo tên cột. Lính gác: A còn đang dùng (lô thua cuộc đua gộp — A đã bị lật — thì không chạm đơn nào), B là cá nhân đang dùng.
const DOI_NGUOI_DAT = defineSql(
  "orders",
  "doi_nguoi_dat_gop",
  `UPDATE orders SET booker_party_id = ?2,
     updated_at = CASE WHEN agent_ledger_basis IS 1 AND NOT ${VE_BEN_DAT_HUONG("?2")} THEN NULL WHEN ?3 > updated_at THEN ?3 ELSE strftime('%Y-%m-%dT%H:%M:%fZ', updated_at, '+0.001 seconds') END
   WHERE booker_party_id = ?1 AND status IN ('draft', 'confirmed') AND delivered_at IS NULL
     AND EXISTS (SELECT 1 FROM v_pty_party_label WHERE id = ?1 AND active = 1)
     AND EXISTS (SELECT 1 FROM v_pty_party_label WHERE id = ?2 AND active = 1 AND party_kind = 'PERSON')`,
);

// Kiểu DonCuaNguoiDatTom khai MỘT lần ở src/shared/router.ts (shared không được import module).
export async function donCuaNguoiDat(db: D1Database, partyId: string): Promise<DonCuaNguoiDatTom> {
  const { results } = await db.prepare(DON_CUA_NGUOI_DAT).bind(partyId).all<{ order_code: string; status: string; delivered_at: string | null; lech: number; da_xoa: number; tien: number; dau: number | null }>();
  const seDoi = results.filter((r) => r.status !== "cancelled" && r.delivered_at === null);
  const conSong = (r: { da_xoa: number }) => r.da_xoa !== 1;
  return {
    doi: seDoi.length,
    giuDaGiao: results.filter((r) => r.delivered_at !== null).length,
    giuDaHuy: results.filter((r) => r.status === "cancelled").length,
    doiConSong: seDoi.filter(conSong).length,
    giuConSong: results.filter((r) => conSong(r) && (r.status === "cancelled" || r.delivered_at !== null)).length,
    // ADR-0135 Đ1: đơn NHÁP chỉ được ĐẾM (`doi`), mã đơn nháp không ra khỏi hàm — người gộp hồ sơ thường không phải người lập (bài nhap-rieng-tu.test.ts).
    // A4 (đợt sửa cuối 02/12; ADR-0238 Đ1): mã đơn ở Thùng rác không ra khỏi hàm — thay bằng «Đơn đã xoá»; việc chặn gộp giữ nguyên (đơn vẫn được đếm, vẫn đổi bên đặt khi gộp).
    lechTien: maHoacNhanDaXoa(seDoi.filter((r) => r.lech === 1 && r.status !== "draft").map((r) => ({ ma: r.order_code, daXoa: r.da_xoa === 1 }))),
    maDoi: maHoacNhanDaXoa(seDoi.filter((r) => r.status !== "draft").map((r) => ({ ma: r.order_code, daXoa: r.da_xoa === 1 }))),
    // ADR-0257 Đ5.6: đơn ĐÃ XÁC NHẬN sẽ đổi người đặt mà là trả sau / «Trả lúc check-in» — cùng điều kiện trigger orders_cho_hau_kiem_upd (dòng check-in hiệu lực bật). Chỉ đếm.
    maSoMoi: maHoacNhanDaXoa(seDoi.filter((r) => coSoTuDau(r.status, r.dau) === true).map((r) => ({ ma: r.order_code, daXoa: r.da_xoa === 1 }))),
    tienDoi: seDoi.filter((r) => r.status !== "draft" && r.tien === 1).length,
  };
}
// ADR-0155 C3: đơn NHÁP đứng tên hồ sơ (kể cả nháp chờ xác nhận = nháp có yêu cầu xác nhận còn mở). Nháp là riêng tư (ADR-0135 Đ1, Đ2): mã đơn CHỈ trả cho đơn đang chờ
// xác nhận (đã nằm trong tay người xét duyệt). Chủ dự án 2026-11-04, nguyên văn: «Nêu tên người lập» — để Quản trị biết nhờ ai huỷ / xác nhận nháp: hàm trả thêm, theo
// từng người lập (`orders.staff_id`, KHÔNG phải `booker_party_id` là bên đặt), SỐ nháp + tên + tài khoản có đang ngưng không. Tên qua view công bố `v_stf_staff_label`
// (orders không đọc bảng staff). KHÔNG trả mã nháp chưa gửi, tên khách, SĐT, tiền; nhật ký không ghi tên người lập. Chỉ gốc lắp ráp gọi (ctx.viecDoKhiThoiVai ở parties).
const DON_NHAP_CUA_NGUOI_DAT = defineSql(
  "orders",
  "don_nhap_cua_nguoi_dat",
  `SELECT o.order_code, o.staff_id, sl.label AS ten, sl.active AS dang_dung, sl.party_id AS ho_so,
     EXISTS (SELECT 1 FROM ord_confirm_request r WHERE r.order_id = o.id AND r.decided_at IS NULL) AS cho FROM orders o
   LEFT JOIN v_stf_staff_label sl ON sl.id = o.staff_id
   WHERE o.booker_party_id = ?1 AND o.status = 'draft' AND ${DIEU_KIEN_DON_CON_SONG("o")} ORDER BY o.order_code`,
);
/** Số nháp của một người lập; `ten` = null khi không rõ tên (không hồ sơ / không tìm thấy nhân viên). */
export interface NguoiLapNhap { ten: string | null; ngung: boolean; so: number }
export async function donChuaXacNhanCua(db: D1Database, partyId: string): Promise<{ donNhap: number; maDonChoXacNhan: string[]; nguoiLap: NguoiLapNhap[] }> {
  const { results } = await db.prepare(DON_NHAP_CUA_NGUOI_DAT).bind(partyId).all<{ order_code: string; staff_id: string | null; ten: string | null; dang_dung: number | null; ho_so: string | null; cho: number }>();
  const theo = new Map<string, NguoiLapNhap>();
  for (const r of results) {
    const ro = r.ten !== null && r.ho_so !== null && r.ten.trim() !== "";
    const khoa = ro ? `s:${r.staff_id}` : "khong-ro";
    const cu = theo.get(khoa);
    if (cu) cu.so++;
    else theo.set(khoa, { ten: ro ? r.ten!.trim() : null, ngung: ro && r.dang_dung === 0, so: 1 });
  }
  const nguoiLap = [...theo.values()].sort((a, b) => b.so - a.so || (a.ten ?? "\uffff").localeCompare(b.ten ?? "\uffff", "vi"));
  return { donNhap: results.length, maDonChoXacNhan: results.filter((r) => r.cho === 1).map((r) => r.order_code), nguoiLap };
}
export const cauDoiNguoiDat = (db: D1Database, tuPartyId: string, sangPartyId: string, at: string): D1PreparedStatement =>
  db.prepare(DOI_NGUOI_DAT).bind(tuPartyId, sangPartyId, at);
