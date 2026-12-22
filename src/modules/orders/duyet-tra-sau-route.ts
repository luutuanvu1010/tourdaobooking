// Lệnh «Duyệt trả sau» cho từng đơn (ADR-0273 Đ1, chủ duyệt 2026-12-17) — route nằm ở `orders` vì đây là nơi DUY NHẤT ghi `payment_term`.
//   POST /api/tra-sau/don/:id/duyet { lyDo } → đơn Thanh toán ngay đã xác nhận, đã giữ đủ vé, thành đơn Trả sau trong hai mức trần của chính sách (billing).
// Ai bấm được: ô `credit.order.approve` (Quản lý bán hàng, Kế toán, Quản trị, Toàn quyền mọi đơn; Bán hàng đơn mình lập hoặc đang phụ trách). Tài khoản giữ quyền Đối tác KHÔNG
// duyệt được dù giữ thêm quyền khác (không ai tự cho mình nợ). `orders` không import billing, không import kho vé: cổng tiền (`kiemDuyetTraSau`), công tắc (`duyetTraSauBat`),
// «đủ vé» (`donDuVe`) và câu gác phiên bản do gốc lắp ráp tiêm; không tiêm / không đọc được ⇒ 503, không đoán.
// MỘT lô: dòng duyệt → đổi đơn sang Trả sau + chụp hai mốc hạn từ lúc duyệt → nhật ký `credit_order_approved` (chỉ khi câu đổi thắng) → câu gác phiên bản công nợ của bên đặt
// (hai lệnh làm tăng nợ cùng lúc chỉ một lệnh qua). Sau lô, đơn là đơn Trả sau thường: vé mở theo cổng đang có, nhắc hạn, quá hạn, huỷ, đổi bên đặt dùng nguyên luật cũ.
import { duocGiaoTheoO } from "../../shared/ban-hang-phu-trach";
import type { DuyetTraSauResponse, OrderDetailResponse, StaffProfile } from "../../shared/contracts";
import { MA_DON_KHONG_DUYET, kiemLyDoDuyet, xetThieuVe, type MaDonKhongDuyet } from "../../shared/duyet-tra-sau";
import { UUID_RE, error, json, readJson } from "../../shared/http";
import { can, holdsPartner } from "../../shared/permissions";
import { route } from "../../shared/router";
import { CHU_HAN_CHO_VE, dongTien, hanTraTu, hetAnHanTu, ngayCuaMoc } from "../../shared/tra-sau";
import { auditStatement } from "../audit";
import { cauDuyetTraSau, donChoDuyetTraSau, dongDuyetTraSau, lucConVeCuaDon, type DonChoDuyetRow } from "./chang-hanh-khach-repo";
import { maCanKiemVeLuc } from "./xac-nhan-chung";
import { bookerLaDoiTacCuaDon, nextStamp } from "./repository";
import { dichLoiTraSau } from "./tra-sau-cong";

const NOT_FOUND = () => error(404, "not_found", "Không tìm thấy đơn.");
const KHONG_DUYET = () => error(403, "forbidden", "Chỉ Quản lý bán hàng, Kế toán, Quản trị, Quản trị hệ thống, hoặc Bán hàng lập hay đang phụ trách đơn mới duyệt trả sau được.");
const DA_GIAO_DON = () => error(409, "order_delivered", "Đơn đã ở bước Đối tác đã trả đủ: không sửa, huỷ hay đổi người phụ trách được nữa.");
const CHUA_KIEM_DUOC = (cau: string) => error(503, "duyet_tra_sau_chua_dung_duoc", cau);
const loiDon = (ma: MaDonKhongDuyet) => error(409, ma, MA_DON_KHONG_DUYET[ma]);

/** Trạng thái đơn không cho duyệt (ADR-0273 Đ1 mục 2a, 2b, 2c) — MỘT hàm cho lệnh và cho cờ của trang đơn. `null` = đơn ở trạng thái duyệt được (chưa xét vé, tiền, trần). */
export function maDonKhongDuyet(d: { status: string; paymentTerm: "PREPAID" | "CREDIT"; deliveredAt: string | null; traLucCheckin: boolean; bookerPartyId: string | null; laDonDoiTac: boolean }): MaDonKhongDuyet | null {
  if (d.status === "draft") return "don_con_nhap";
  if (d.status === "cancelled") return "don_da_huy";
  if (d.status !== "confirmed") return "don_con_nhap";
  if (d.deliveredAt !== null) return "don_da_giao";
  if (d.paymentTerm !== "PREPAID") return "don_da_tra_sau";
  if (d.traLucCheckin) return "don_tra_luc_checkin";
  if (d.bookerPartyId === null || !d.laDonDoiTac) return "don_khong_phai_don_doi_tac";
  return null;
}

/** Người gọi có ô duyệt với ĐÚNG đơn này không (quyền Đối tác ⇒ không, dù giữ thêm quyền khác). `giao` = «đang phụ trách» đã tính bằng `duocGiaoTheoO`. */
export const duocDuyetTraSau = (staff: StaffProfile, d: { nguoiLapId: string; giao: boolean; bookerPartyId?: string | null }): boolean =>
  !holdsPartner(staff) && can(staff, "credit.order.approve", { ownerId: d.nguoiLapId, assigned: d.giao })
  && !(staff.partyId !== null && d.bookerPartyId !== undefined && d.bookerPartyId !== null && staff.partyId === d.bookerPartyId); // nút không hiện khi bên đặt là chính người xem (lệnh còn chặn cả tổ chức của họ)

/**
 * Ai NHÌN THẤY người duyệt và lý do trên trang đơn: người không giữ quyền Đối tác VÀ có ô duyệt (ở bất kỳ phạm vi nào) — Bán hàng, Quản lý bán hàng, Kế toán, Quản trị, Toàn quyền.
 * Hướng dẫn viên, Thực tập, Tài xế, Nhân sự không nhận: lý do là chữ tự do, có thể nhắc tên bên đặt (ADR-0250 Đ6) — siết thêm so với ADR-0273 Đ1 mục 12 (chỉ nêu tài khoản Đối tác).
 */
export const thayNguoiDuyet = (staff: StaffProfile): boolean => !holdsPartner(staff) && can(staff, "credit.order.approve", { ownerId: staff.id });

/**
 * Khối «theo duyệt» của trang đơn (đơn Trả sau đã xác nhận có dòng duyệt). CHỈ gọi cho người xem không giữ quyền Đối tác (ADR-0273 Đ1 mục 12: đối tác không thấy tên người duyệt
 * và lý do). Không có dòng duyệt ⇒ undefined.
 */
export async function theoDuyetTrenDon(db: D1Database, orderId: string): Promise<NonNullable<NonNullable<OrderDetailResponse["traSau"]>["theoDuyet"]> | undefined> {
  const r = await dongDuyetTraSau(db, orderId);
  return r ? { nguoiDuyet: r.nguoi_duyet ?? "", luc: r.created_at, lyDo: r.reason, tuDuyet: r.self_approved === 1 } : undefined;
}

const sangLuat = (d: DonChoDuyetRow, laDonDoiTac: boolean) =>
  ({ status: d.status, paymentTerm: d.payment_term, deliveredAt: d.delivered_at, traLucCheckin: d.tra_luc_checkin === 1, bookerPartyId: d.booker_party_id, laDonDoiTac });

export const duyetTraSauRoutes = () => [
  route("POST", "/api/tra-sau/don/:id/duyet", "office", async ({ chanGhiDonDaXoa, env, request, params, staff, isAssigned, isSalesOwner, kiemDuyetTraSau, donDuVe, cauGacPhienBanTraSau, baoThayDoi }) => {
    const id = params.id!;
    const d = UUID_RE.test(id) ? await donChoDuyetTraSau(env.DB, id) : null;
    if (!d) return NOT_FOUND();
    const [assigned, laBanHang] = await Promise.all([isAssigned(id), isSalesOwner(id)]);
    const giao = duocGiaoTheoO("credit.order.approve", { laNguoiPhuTrach: assigned, laBanHangPhuTrach: laBanHang }); // ADR-0142: danh sách trắng (tính ra biến trước)
    // Lời hỏi quyền nằm NGAY trong thân lệnh (bài src/route-write-guard.test.ts đọc thân handler): cùng luật với `duocDuyetTraSau` của cờ trang đơn.
    if (holdsPartner(staff) || !can(staff, "credit.order.approve", { ownerId: d.staff_id, assigned: giao })) return KHONG_DUYET();
    // ADR-0135: nháp là riêng tư — người không lập đơn không được biết nháp có tồn tại.
    if (d.status === "draft" && d.staff_id !== staff.id) return NOT_FOUND();
    { const xoa = await chanGhiDonDaXoa(id); if (xoa) return xoa; } // cổng ghi đơn đã xoá (ADR-0238 Đ1, ADR-0164 Đ4): sau cổng quyền, trước trạng thái / lô ghi
    // NT-F7: đơn đã «Đối tác đã trả đủ» bị khoá mọi route ghi của orders bằng CÙNG mã `order_delivered` — đứng trước bước đọc thân (bài src/modules/billing/sau-da-giao.test.ts).
    if (d.delivered_at !== null) return DA_GIAO_DON();
    const lyDo = kiemLyDoDuyet((((await readJson(request)) ?? {}) as Record<string, unknown>).lyDo);
    if (!lyDo.ok) return error(400, "invalid_input", lyDo.cau);
    const ma = maDonKhongDuyet(sangLuat(d, await bookerLaDoiTacCuaDon(env.DB, id)));
    if (ma) return loiDon(ma);
    const benDat = d.booker_party_id!; // `maDonKhongDuyet` đã chặn đơn không bên đặt
    // Đủ vé (ADR-0273 mục 2f, sửa bởi ADR-0278 Đ1): BA trạng thái — không đọc được thì 503, không coi là đủ. Thiếu ở dịch vụ «Cần kiểm vé» đã có «Còn vé, xác nhận đơn» (cờ bật
    // cả lúc bấm «Còn vé» lẫn bây giờ) ⇒ duyệt LÚC CHỜ VÉ: hạn trả để trống, chụp khi đơn giữ đủ vé (cho-ve-han.ts).
    const ve = await donDuVe(id);
    if (ve === "khong_doc_duoc") return CHUA_KIEM_DUOC("Chưa kiểm được vé của đơn nên chưa duyệt trả sau được. Thử lại sau ít phút.");
    let choVe = false;
    if (ve !== "du") {
      const maThieu = [...new Set(ve.thieu)];
      const bayGio = new Date().toISOString();
      let co: { canLucDuyet: Set<string>; canLucConVe: Set<string> | null };
      try { // ADR-0278 Đ1 mục 3: không đọc được cờ hay dấu «Còn vé» ⇒ 503, không đoán
        const lucConVe = await lucConVeCuaDon(env.DB, id);
        const [canLucDuyet, canLucConVe] = await Promise.all([maCanKiemVeLuc(env.DB, maThieu, bayGio), lucConVe === null ? Promise.resolve(null) : maCanKiemVeLuc(env.DB, maThieu, lucConVe)]);
        co = { canLucDuyet, canLucConVe };
      } catch {
        return CHUA_KIEM_DUOC("Chưa kiểm được vé của đơn nên chưa duyệt trả sau được. Thử lại sau ít phút.");
      }
      const xet = xetThieuVe({ maThieu, ...co });
      if (xet === "don_thieu_ve" || xet === "don_chua_con_ve") return loiDon(xet);
      choVe = xet === "cho_ve";
    }
    // Cổng tiền của billing (mục 2c–2e, 2g): chính sách, loại bên đặt, chờ hậu kiểm, đơn quá hạn, công nợ của đơn, hai mức trần.
    const kq = await kiemDuyetTraSau({ orderId: id, benDat, nguoiDuyetPartyId: staff.partyId });
    if (!kq) return CHUA_KIEM_DUOC("Chưa đọc được công nợ của đơn nên chưa duyệt trả sau được. Thử lại sau ít phút.");
    // «Không ai tự cho mình nợ» là chuyện QUYỀN (bên đặt là chính người duyệt hoặc tổ chức của họ) ⇒ 403; các mã còn lại là trạng thái ⇒ 409.
    if (!kq.ok) return error(kq.ma === "ben_dat_cua_nguoi_duyet" ? 403 : 409, kq.ma, kq.cau);
    const at = nextStamp(d.updated_at);
    const hanTra = choVe ? null : hanTraTu(at, kq.gioTra);
    const hetAnHan = hanTra === null ? null : hetAnHanTu(hanTra, kq.gioAnHan);
    const tuDuyet = d.staff_id === staff.id;
    let results: D1Result[];
    try {
      results = await env.DB.batch([
        ...cauDuyetTraSau(env.DB, {
          orderId: id, lyDo: lyDo.lyDo, no: kq.no, tranDon: kq.tranDon, tranDoiTac: kq.tranDoiTac, gioTra: kq.gioTra, gioAnHan: kq.gioAnHan, tuDuyet, at, by: staff.id, mocCu: d.updated_at,
          hanTra, hetAnHan, ngayHan: hanTra === null ? null : ngayCuaMoc(hanTra), choVe,
        }),
        auditStatement(env.DB, {
          staffId: staff.id, action: "credit_order_approved", at, targetType: "order", targetId: id, orderId: id,
          detail: `công nợ ${dongTien(kq.no)} · trần mỗi đơn ${dongTien(kq.tranDon)} · trần mỗi đối tác ${dongTien(kq.tranDoiTac)} · trả trong ${kq.gioTra} giờ, ân hạn ${kq.gioAnHan} giờ · ${hanTra === null ? CHU_HAN_CHO_VE : `hạn trả ${hanTra}`}${tuDuyet ? " · tự duyệt" : ""} · lý do: ${lyDo.lyDo}`,
        }, "changes() > 0"),
        ...cauGacPhienBanTraSau(benDat, kq.version, at),
      ]);
    } catch (e) {
      const thua = dichLoiTraSau(e); // câu gác phiên bản thua (có lệnh khác vừa làm nợ của bên đặt đổi) hoặc lưới chờ hậu kiểm ⇒ 409, cả lô lui
      if (thua) return thua;
      if (/\bcredit_approval_waiting:/.test(e instanceof Error ? e.message : String(e))) return loiDon("don_chua_con_ve"); // lưới 0240 (đơn vừa bị rút xác nhận chen giữa) ⇒ 409, cả lô lui
      throw e;
    }
    if ((results[1]!.meta.changes ?? 0) === 0) return error(409, "stale", "Đơn vừa được người khác đổi. Mở lại đơn rồi thử lại.");
    baoThayDoi({ orderId: id, thayDoi: "tien" });
    return json({ ok: true, hanTra, hetAnHan, no: kq.no } satisfies DuyetTraSauResponse);
  }),
];
