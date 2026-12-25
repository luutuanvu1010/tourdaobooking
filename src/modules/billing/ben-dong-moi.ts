// BÊN CỦA DÒNG TIỀN MỚI (ADR-0238 Phần 2; ruling 38 — chủ chọn T2-A, 2026-12-05): mỗi hàm trả các hồ sơ mà lệnh sổ tiền tương ứng SẼ ghi dòng tiền mới trỏ tới (bên trả / bên nhận),
// lấy ĐÚNG như hàm ghi lấy (thân, yêu cầu đã tạo, khoản thu đã khai, khoản nộp, dòng gốc bị đảo). Route gọi `chanGhiHoSoDaXoa(...)` trên kết quả, sau lời hỏi quyền, trước lô ghi:
// bên ở Thùng rác ⇒ 410, muốn ghi thì Toàn quyền khôi phục trước (ADR-0164 Đ4). Chỉ đọc, không SQL mới (dùng hàm đọc có sẵn). Mã công ty chủ có thể có trong danh sách — không bao giờ ở
// Thùng rác nên cổng bỏ qua.
import { lineById, linesOfReceipt, lineReversed, receiptById } from "./repository";
import { yeuCauTheoId } from "./dieu-chinh-repo";
import { nopTheoId } from "./khoan-nop-repo";
import { phanDinhTheoDon, phanDinhTheoId } from "./phan-dinh-repo";
import { khoanCua } from "./phan-dinh";
import { UUID_RE } from "../../shared/http";

const chu = (x: unknown): string | null => (typeof x === "string" && x !== "" ? x : null);
/** Mã hồ sơ của ô dạng `{ partyId }` (người trả, người giữ); "cong_ty" hay dạng khác ⇒ null. */
const maTrongO = (o: unknown): string | null => (o && typeof o === "object" ? chu((o as { partyId?: unknown }).partyId) : null);
const thanCua = (raw: unknown): Record<string, unknown> => (raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {});

/**
 * Người thu và «thu cho» của một khoản thu — lô «Huỷ khoản thu» chép hai cột đó sang khoản đảo, và dòng nợ của khoản (giữ hộ) chỉ có người thu ↔ công ty chủ. Chỉ đọc khoản thu (không đọc
 * dòng nợ ở đây: bài đua «hai lần đọc» của ben-kia.test.ts đếm đúng lần đọc dòng của lô đảo).
 */
async function benDaoKhoanThu(db: D1Database, receiptId: unknown): Promise<string[]> {
  const id = chu(receiptId);
  const rc = id ? await receiptById(db, id) : null;
  return rc ? [rc.collector_party_id, rc.collected_for_party_id].filter((x): x is string => !!x) : [];
}

/** `POST /api/ledger/adjustments`: yêu cầu điều chỉnh (bên nợ, bên được nợ của thân); «Huỷ khoản thu» (người thu + dòng nợ của khoản); «Huỷ dòng sổ» (hai bên của dòng gốc). */
export async function benDieuChinh(db: D1Database, raw: unknown): Promise<string[]> {
  const b = thanCua(raw);
  if (b.loai === "dieu_chinh") return [chu(b.benNo), chu(b.benDuocNo)].filter((x): x is string => x !== null);
  if (b.loai === "dao_lan_thu") return benDaoKhoanThu(db, b.receiptId);
  if (b.loai === "dao_dong") {
    const id = chu(b.lineId);
    const l = id ? await lineById(db, id) : null;
    return l ? [l.debtor_party_id, l.creditor_party_id] : [];
  }
  return [];
}
/** Duyệt yêu cầu điều chỉnh: dòng nợ mới mang hai bên của YÊU CẦU đã tạo. */
export async function benDuyetYeuCau(db: D1Database, yeuCauId: string): Promise<string[]> {
  const y = await yeuCauTheoId(db, yeuCauId);
  return y ? [y.debtor_party_id, y.creditor_party_id].filter((x): x is string => !!x) : [];
}
/** «Bên kia đã nhận»: dòng giữ hộ mới trỏ NGƯỜI THU của khoản đã khai (bên đặt / quầy nhà cung cấp). */
export async function benXacNhanBenKia(db: D1Database, receiptId: string): Promise<string[]> {
  const rc = await receiptById(db, receiptId);
  return rc?.collector_party_id ? [rc.collector_party_id] : [];
}
/** «Công ty đã nhận»: dòng đảo giữ hộ trỏ NGƯỜI KHAI còn giữ hộ (dòng HELD còn hiệu lực của khoản). Khoản MỚI chỉ ghi dấu đối chiếu — không dòng nào, danh sách rỗng. */
export async function benXacNhanCongTyNhan(db: D1Database, receiptId: string): Promise<string[]> {
  const out: string[] = [];
  for (const l of await linesOfReceipt(db, receiptId)) if (l.kind_code === "HELD" && l.reverses_line_id === null && !(await lineReversed(db, l.id))) out.push(l.debtor_party_id);
  return out;
}
/** Xác nhận khoản nộp: phiếu quyết toán mới trỏ ĐẠI LÝ của khoản nộp. */
export async function benXacNhanKhoanNop(db: D1Database, orderId: string, nopId: string): Promise<string[]> {
  const n = await nopTheoId(db, orderId, nopId);
  return n ? [n.agent_party_id] : [];
}
/** Nộp / trả: bên của thân (`partyId`). */
export const benQuyetToan = (raw: unknown): string[] => [chu(thanCua(raw).partyId)].filter((x): x is string => x !== null);
/** Hoàn khách, chi hoàn cọc: người trả của thân (`nguoiTra: { partyId }`; Công ty ⇒ rỗng). */
/** Kèm quầy mà khoản hoàn thuộc về (`thuocPhan`, lát L6): khoản hoàn mang mã hồ sơ đó. */
export const benNguoiTra = (raw: unknown): string[] => [maTrongO(thanCua(raw).nguoiTra), chu((thanCua(raw).thuocPhan as { nhaCungCapPartyId?: unknown } | null | undefined)?.nhaCungCapPartyId)].filter((x): x is string => x !== null);
/** Chuyển cọc sang đơn mới (ruling 39): người đang cầm tiền của thân (`nguoiGiu: { partyId }`). */
export const benNguoiGiu = (raw: unknown): string[] => [maTrongO(thanCua(raw).nguoiGiu)].filter((x): x is string => x !== null);
/** Người thu tiền / «thu cho» của các khoản thu MỚI trong thân (`moi` của lô Thay, lô huỷ phân định): `nguoiThu.partyId`, `nguoiThu.nhaCungCapPartyId`, `thuChoNhaCungCapPartyId`. */
function benThuMoi(moi: unknown): string[] {
  const out: string[] = [];
  for (const x of Array.isArray(moi) ? moi : []) {
    const b = thanCua(x);
    const nt = thanCua(b.nguoiThu);
    for (const v of [nt.partyId, nt.nhaCungCapPartyId, b.thuChoNhaCungCapPartyId]) if (chu(v)) out.push(v as string);
  }
  return out;
}
/** «Sửa khoản thu đã ghi» (ruling 39): người thu tiền + «thu cho» của từng khoản CŨ bị đảo (`cu`), và người thu của khoản MỚI (`moi`). */
export async function benThayLanThu(db: D1Database, raw: unknown): Promise<string[]> {
  const b = thanCua(raw);
  const out = benThuMoi(b.moi);
  for (const id of Array.isArray(b.cu) ? b.cu : []) out.push(...(await benDaoKhoanThu(db, id)));
  return out;
}
/**
 * Ghi sổ theo phân định (ruling 39): bên chịu của phân định đang ghi; phân định ĐỔI bên chịu thì thêm bên chịu hiện tại của khoản (dòng ngược chiều); người trả khách (`nguoiTra`); người thu của
 * lô Thay (`thay.moi`). Cùng cách đọc của `ghiTheoPhanDinh`.
 */
export async function benGhiPhanDinh(db: D1Database, rulingId: string, raw: unknown): Promise<string[]> {
  const b = thanCua(raw);
  const out = [...benNguoiTra(b), ...benThuMoi(thanCua(b.thay).moi)];
  const r = UUID_RE.test(rulingId) ? await phanDinhTheoId(db, rulingId) : null;
  if (!r || r.step_code !== "RULING") return out;
  if (r.liable_party_id) out.push(r.liable_party_id);
  const dongDon = await phanDinhTheoDon(db, r.order_id);
  if (dongDon.find((d) => d.id === r.target_id)?.step_code !== "REQUEST") {
    const goc = dongDon.find((d) => d.id === r.root_id);
    const ben = goc ? khoanCua(dongDon, goc).benChiu : null;
    if (ben) out.push(ben);
  }
  return out;
}
/** Huỷ khoản phân định (ruling 39): bên chịu hiện tại của khoản (dòng ngược chiều) và người thu của khoản thu mới (`moi`). Cùng cách đọc của `daoKhoan`. */
export async function benHuyPhanDinh(db: D1Database, rootId: string, raw: unknown): Promise<string[]> {
  const out = benThuMoi(thanCua(raw).moi);
  const goc = UUID_RE.test(rootId) ? await phanDinhTheoId(db, rootId) : null;
  if (!goc || goc.step_code !== "POSTED") return out;
  const ben = khoanCua(await phanDinhTheoDon(db, goc.order_id), goc).benChiu;
  return ben ? [...out, ben] : out;
}
