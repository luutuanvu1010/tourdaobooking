// ADR-0295 C2 (chủ dự án 26/12/2026: «Với đơn theo cách ghi sổ mới, máy chủ thôi gửi giá bán và số đối tác nợ cho hướng dẫn viên»): MỘT chỗ cắt số tiền khỏi phản hồi cho người chỉ xem đơn
// được giao, ở đơn theo luật sổ mới đã rời nháp — cùng vị từ `chiThaySoCanThu` (can-thu-khach.ts) mà màn đã dùng để ẩn. Người đó đọc số cần thu ở `GET /api/orders/:id/tien-khach`,
// `POST /api/orders/can-thu`. Tài khoản kiêm vai xem được mọi đơn thì vị từ sai ⇒ giữ nguyên. Đơn cách cũ, đơn khách lẻ, nháp: không đi qua đây. Chỉ MÁY CHỦ dùng. Thuần, không I/O.
// Bài quét mọi route đọc của đơn: src/hdv-khong-nhan-gia.test.ts.
import type { DongLichSuSoKhachDto, OrderDto, OrderPaymentsResponse, OrderServiceDto } from "./contracts.ts";
import { CHU_SO_MOI } from "./so-luong-a-chu.ts";

/** Số tiền viết trong câu: «997.500 ₫», «1.050.000», «0 ₫» (kèm khoảng trắng đứng trước). */
const SO_TIEN = /\s?[−-]?\d{1,3}(?:\.\d{3})+(?:\s?₫)?|\s?\d+\s?₫/g;
/** Câu báo bỏ con số, giữ lời («Đối tác còn nợ Tour Đảo 997.500 ₫ — …» ⇒ «Đối tác còn nợ Tour Đảo — …»). */
export const boSoTienTrongCau = (cau: string): string => cau.replace(SO_TIEN, "");
const coSoTien = (s: string): boolean => new RegExp(SO_TIEN.source).test(s);

/** Lý do giữ đơn mang số tiền của phía đối tác. */
const MA_CO_SO_NO: ReadonlySet<string> = new Set(["underpaid", "remittance_pending", "receipt_uncounted", "ledger_mismatch", "deposit_held"]);
/**
 * Câu «Đang giữ đơn» trên màn của hướng dẫn viên ở đơn cách cũ (ADR-0295 C1): bỏ số đối tác nợ, giữ lời. Lý do mà chính hướng dẫn viên xử lý («Còn thiếu X — ghi thêm khoản thu») mang số phải thu
 * của khách nên giữ nguyên.
 */
export const boSoNoTrongCau = (l: { ma: string; cau: string; aiXuLy: string }): string => (MA_CO_SO_NO.has(l.ma) && l.aiXuLy !== "Hướng dẫn viên" ? boSoTienTrongCau(l.cau) : l.cau);

/** Đơn chi tiết: mọi số giá bán về 0 và dòng tiền của dịch vụ để trống, KÈM cờ `chiCanThu` — nơi đọc thấy cờ thì không được hiện các số đó. Số khách, giờ, nơi đón giữ nguyên. */
export function boGiaCuaDon<T extends OrderDto & { services: OrderServiceDto[] }>(o: T): T & { chiCanThu: true } {
  return { ...o, subtotal: 0, discount: 0, total: 0, giamGiaHieuLuc: 0, declaredDeposit: 0, phiDuaDon: null, services: o.services.map((s) => ({ ...s, items: [] })), chiCanThu: true };
}

/** Lịch sử đơn: mẩu chữ mang số tiền bị bỏ, dòng thì giữ (vẫn thấy việc gì, lúc nào). */
export const boSoTienTrongLichSu = <T extends { detail?: string | null }>(ds: readonly T[]): T[] =>
  ds.map((e) => {
    if (!e.detail || !coSoTien(e.detail)) return e;
    const con = e.detail.split(" | ").map((p) => p.split("; ").filter((m) => !coSoTien(m)).join("; ")).filter((p) => p !== "").join(" | ");
    return { ...e, detail: con || null };
  });
export const boTamTinh = (ds: readonly DongLichSuSoKhachDto[]): DongLichSuSoKhachDto[] => ds.map((d) => ({ ...d, tamTinh: null }));

/**
 * Tiền của đơn (`GET …/payments`): còn cờ, nút, lựa chọn người thu và số tiền công ty CHÍNH HỌ đang giữ; số theo giá bán, khoản thu của người khác, số đối tác nợ thì không. Lý do đang giữ đơn
 * giữ lời, bỏ số; riêng câu «còn phải thu hộ» mang số cần thu nên giữ.
 */
export function boGiaCuaTien(t: OrderPaymentsResponse): OrderPaymentsResponse {
  const { noDoiTac: _no, daThuChoKeToan: _cho, ...con } = t;
  const cau = <L extends { ma: string; cau: string } | null>(l: L): L => (l === null || laCauThuHo(l.cau) ? l : { ...l, cau: boSoTienTrongCau(l.cau) });
  return { ...con, giamTru: 0, phaiThu: 0, daThu: 0, conLai: 0, du: 0, chuaRo: 0, mayGhiKhachDaTra: 0, lanThu: [], coc: null, lyDoChuaGiao: cau(t.lyDoChuaGiao), lyDoChuaHoanThanh: cau(t.lyDoChuaHoanThanh) };
}

/** Câu «Còn X tiền mặt phải thu hộ của khách …»: X chính là số cần thu, hướng dẫn viên phải biết ⇒ giữ nguyên. */
const laCauThuHo = (cau: string): boolean => cau === CHU_SO_MOI.chotConThuHo((cau.match(SO_TIEN)?.[0] ?? "").trim());
/** Câu từ chối (4xx) của một lệnh gửi cho người đó: bỏ con số trong câu, giữ mã lỗi và lời. */
export async function boSoTrongLoi(res: Response): Promise<Response> {
  if (res.status < 400) return res;
  const than = (await res.clone().json().catch(() => null)) as { error?: { code?: string; message?: string } } | null;
  const loi = than?.error;
  if (!loi?.message || laCauThuHo(loi.message) || !coSoTien(loi.message)) return res;
  return new Response(JSON.stringify({ error: { code: loi.code, message: boSoTienTrongCau(loi.message) } }), { status: res.status, headers: res.headers });
}
