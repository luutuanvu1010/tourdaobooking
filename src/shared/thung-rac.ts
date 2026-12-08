// THÙNG RÁC (ADR-0238 Đ1, Đ6; tên chủ chọn 2026-12-01 — mục «Tên gọi»): hằng dùng chung máy chủ ↔ giao diện và luật kiểm lý do Xoá / Khôi phục. Thuần, không I/O.
// «Xoá» = đặt bản ghi vào Thùng rác (không dòng nghiệp vụ nào bị xoá hay sửa — HC 5.5); chỉ Toàn quyền thấy ở trang «Thùng rác» và «Khôi phục».
// Trigger của CSDL báo «da_xoa: …» khi có lệnh ghi vào bản ghi đã xoá (migration 0196); router (src/shared/router.ts) dịch thành HTTP_DA_XOA + CAU_DA_XOA.
// Import kèm đuôi .ts (chạy trực tiếp bằng `node --test`). Test cạnh tệp: thung-rac.test.ts.
import { EMAIL_TRONG_CHU, chuaMaHoacSdt } from "./text-guards.ts";

/** Mã lỗi máy (không bao giờ hiện cho người dùng): bản ghi đã ở Thùng rác. */
export const MA_DA_XOA = "da_xoa";
/** Mở đường dẫn / ghi vào bản ghi đã xoá: 410 (Gone). Xoá lần hai cùng một đơn: 409 cùng mã (lệnh xung đột, không phải mở đường dẫn). */
export const HTTP_DA_XOA = 410;
/** Câu chủ đã chốt (ADR-0238 «Tên gọi»): người không phải Toàn quyền mở đường dẫn của bản ghi đã xoá chỉ thấy câu này, không nội dung. */
export const CAU_DA_XOA = "Dữ liệu này đã bị xoá";
/**
 * Chữ thay TÊN của đơn đã xoá ở hai chỗ có chủ ý còn giữ dòng (ADR-0238 «Tên gọi», ADR-0165 Đ3, ADR-0164 Đ3): sổ công nợ và các hàng chờ của sổ, chuyến đã kết thúc.
 * Nhân viên nội bộ thấy kèm mã đơn; Đối tác, Tài xế đối tác không nhận mã đơn lẫn mã nội bộ của đơn.
 */
export const CHU_DON_DA_XOA = "Đơn đã xoá";
/**
 * Chữ ô «mã đơn» của một dòng sổ / chuyến / hàng chờ mà máy chủ có thể gắn `nhanDon` (giao diện dùng chung — Task 7): đơn ở Thùng rác ⇒ «<mã> · Đơn đã xoá» khi người xem nhận mã
 * (nhân viên nội bộ), chỉ «Đơn đã xoá» khi mã rỗng / null (Đối tác, tài xế — ADR-0165 Đ3); đơn còn sống ⇒ mã, thiếu mã ⇒ «—». Không bao giờ ra chuỗi rỗng.
 * Hai cách máy chủ báo «không có mã» (`""` ở vài DTO, `null` ở DTO khác) đều đi qua đây.
 */
export const chuMaDon = (d: { maDon?: string | null; nhanDon?: string }): string => (d.nhanDon ? (d.maDon ? `${d.maDon} · ${d.nhanDon}` : d.nhanDon) : d.maDon || "—");
/**
 * Mã đơn để HIỆN ở chỗ KHÔNG phải Sổ công nợ (câu chặn / câu lỗi của gộp hồ sơ — A4 của đợt sửa cuối 02/12): đơn ở Thùng rác thay mã bằng `CHU_DON_DA_XOA` (ADR-0238 Đ1: chỉ Sổ công nợ
 * cho nhân viên nội bộ thấy mã đơn đã xoá), nhãn hiện một lần, giữ thứ tự. Danh sách không rỗng vẫn không rỗng ⇒ việc chặn không đổi.
 */
export function maHoacNhanDaXoa(ds: readonly { ma: string; daXoa: boolean }[]): string[] {
  const ra: string[] = [];
  for (const d of ds) if (!d.daXoa || !ra.includes(CHU_DON_DA_XOA)) ra.push(d.daXoa ? CHU_DON_DA_XOA : d.ma);
  return ra;
}

/**
 * Câu chỉ cách gỡ, nối SAU câu chặn của gộp hồ sơ khi danh sách đơn có «Đơn đã xoá»: đơn ở Thùng rác không sửa, không thu tiền được cho tới khi khôi phục (chủ chọn 2026-12-03,
 * «theo khuyến nghị cả ba câu»). Danh sách chỉ có đơn còn sống ⇒ chuỗi rỗng.
 */
export const veKhoiPhucTruoc = (maDon: readonly string[]): string => (maDon.includes(CHU_DON_DA_XOA) ? ` ${CHU_DON_DA_XOA} thì nhờ Quản trị hệ thống «Khôi phục» trước.` : "");

/** Câu hỏi DUY NHẤT của hộp «Xoá», dùng chung cho mọi loại bản ghi (lời chủ 2026-12-03; ADR-0238 mục «Bổ sung sau duyệt»). Đổi 2026-12-07 thành «…vẫn khôi phục được…»
 *  (đặc tả 2026-12-07-xoa-nhieu-dich-vu câu 2); chủ CHỌN LẠI 2026-12-08, nguyên văn: «Cần ngắn gọn và đơn giản "Thao tác không thể đảo ngược, bạn có chắc chắn xóa", mặc dù
 *  sau đó dữ liệu sẽ hiện trong thùng rác của Quản trị hệ thống» — chủ biết bản ghi vẫn khôi phục được (với người bấm thì không tự lấy lại được). Viết «xoá» như tên nút. */
export const CAU_HOI_XOA = "Thao tác không thể đảo ngược, bạn có chắc chắn xoá?";

/** Độ dài lý do Xoá / Khôi phục, tính sau khi cắt khoảng trắng hai đầu. */
export const LY_DO_MIN = 3;
export const LY_DO_MAX = 300;
export const CAU_LY_DO_DO_DAI = `Hãy ghi lý do (từ ${LY_DO_MIN} đến ${LY_DO_MAX} ký tự).`;
/** Lý do vào nhật ký chỉ-thêm (HC 5.12, 5.20): không được mang số điện thoại, email, mã vé, dãy số dài — chặn hẳn, không che rồi ghi. */
export const CAU_LY_DO_CO_SO = "Lý do không được chứa số điện thoại, email, mã vé hay dãy số dài — chỉ ghi bằng lời.";
const CO_EMAIL = new RegExp(EMAIL_TRONG_CHU.source); // không cờ `g`: không giữ `lastIndex` giữa hai lần gọi

/**
 * Kiểm lý do BẮT BUỘC («Khôi phục»; «Xoá» dùng `kiemLyDoTuyChon`): câu lỗi tiếng Việt, hoặc `null` khi hợp lệ. Dùng CHUNG một hàm thuần với lý do huỷ vé của Kho vé (`chuaMaHoacSdt`, src/shared/text-guards.ts —
 * kế hoạch 2026-12-01 Task 3, quyết định Q13). Máy chủ lưu bản đã cắt trắng.
 */
export function kiemLyDoXoa(lyDo: unknown): string | null {
  const chu = typeof lyDo === "string" ? lyDo.trim() : "";
  if (chu.length < LY_DO_MIN || chu.length > LY_DO_MAX) return CAU_LY_DO_DO_DAI;
  // Vòng sửa 1 (m3): thêm chặn email ở ĐÂY, không ở `chuaMaHoacSdt` — Kho vé giữ nguyên hành vi.
  return coSoTrongLyDo(chu) ? CAU_LY_DO_CO_SO : null;
}
const coSoTrongLyDo = (chu: string): boolean => chuaMaHoacSdt(chu) || CO_EMAIL.test(chu);

/** Chữ ghi vào Thùng rác và nhật ký khi người xoá để trống lý do (cột `reason` của CSDL không nhận chữ rỗng — 0196). */
export const CHU_KHONG_NEU_LY_DO = "Không nêu lý do";
/** Kiểm lý do KHÔNG bắt buộc của «Xoá» (chủ 2026-12-03): để trống thì qua; có chữ thì không chặn ngắn, vẫn chặn quá dài và số điện thoại, email, mã vé (nhật ký chỉ thêm). */
export function kiemLyDoTuyChon(lyDo: unknown): string | null {
  if (lyDo === undefined || lyDo === null) return null;
  if (typeof lyDo !== "string" || lyDo.trim().length > LY_DO_MAX) return CAU_LY_DO_DO_DAI;
  return coSoTrongLyDo(lyDo.trim()) ? CAU_LY_DO_CO_SO : null;
}
/** Lý do «Xoá» để lưu (đã qua `kiemLyDoTuyChon`). */
export const lyDoXoaDeLuu = (lyDo: unknown): string => (typeof lyDo === "string" && lyDo.trim()) || CHU_KHONG_NEU_LY_DO;

/**
 * CÂU GÁC CỦA LÔ XOÁ (vòng sửa 1 của người soát, I-1; khuôn `cauChanDuoiSoDaDung` của Kho vé): module chủ dữ liệu (van-chuyen, ve-dien-tu, billing, orders) công bố một câu CHƯA CHẠY
 * `SELECT json_extract('{}', '<dấu>') WHERE <cùng điều kiện với câu đọc trước>` — điều kiện đúng thì `json_extract` với đường dẫn hỏng NÉM LỖI ⇒ cả lô Xoá lui. Câu gác đứng TRƯỚC câu chèn
 * dòng Thùng rác trong CÙNG lô: lệnh khác xếp khách / cấp vé / ghi tiền chen vào giữa lúc đọc và lúc ghi vẫn bị chặn. Dấu là MỘT nguồn cho bên dựng câu và bên dịch lỗi (route Xoá của orders).
 */
export const DAU_CHAN_XOA = {
  khach: "chan_xoa_khach_tren_chuyen",
  ve: "chan_xoa_ve_da_cap",
  tien: "chan_xoa_don_co_tien",
} as const;
export type LoaiChanXoa = keyof typeof DAU_CHAN_XOA;
/** Lỗi của lô Xoá do câu gác nào ném (đọc dấu trong lời báo của CSDL); lỗi khác ⇒ `null` (nơi gọi ném tiếp, không nuốt lỗi thật). */
export function loaiChanXoa(e: unknown): LoaiChanXoa | null {
  const msg = e instanceof Error ? e.message : String(e);
  for (const k of Object.keys(DAU_CHAN_XOA) as LoaiChanXoa[]) if (msg.includes(DAU_CHAN_XOA[k])) return k;
  return null;
}
