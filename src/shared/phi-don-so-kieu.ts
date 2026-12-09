// Kiểu của hàm tiêm «dòng phí đưa đón trên sổ» (ADR-0251 Q2): billing dựng câu, gốc lắp ráp tiêm vào bốn lô của `orders` (`orders` không import billing — ADR-0024 đ4,
// khuôn `dat-coc-kieu.ts`). Tệp riêng vì nhắc kiểu D1 của Worker.

/** Bốn lệnh làm phí đổi (Q2.1). */
export type LyDoPhiSo = "xac_nhan" | "sua_so_khach" | "huy" | "doi_ben_dat";

/** Lính gác của lô: mốc `at` và id dòng nhật ký của CHÍNH lệnh (phiếu phí chỉ chèn khi dòng đó đã ghi — lệnh thua thì không có dòng sổ). */
export interface GacPhiSo { at: string; auditId: string }

/** Câu sổ CHƯA chạy, nối vào lô của lệnh. Mảng rỗng = không có gì đổi. */
export type CauPhiSo = (gac: GacPhiSo) => D1PreparedStatement[];

/**
 * Đầu vào: `benDat` = bên đặt SAU lệnh; `phiMoi` = phí đưa đón hiện hành SAU lệnh (huỷ: 0). Mọi hồ sơ khác đang có dòng phí ròng trên đơn (bên đặt cũ) được bù về 0.
 * Lệnh xác nhận: dấu của đơn chưa ghi (nháp) — billing quyết theo bên đặt lúc xác nhận bằng cùng vị từ với câu xác nhận.
 */
export interface VaoPhiSo {
  orderId: string;
  benDat: string | null;
  phiMoi: number;
  /** Ngày phát sinh của phiếu (giờ Việt Nam). */
  ngay: string;
  lyDo: LyDoPhiSo;
  by: string;
}

/** `ok: false` = lệnh phải bị từ chối (không bao giờ bỏ im lặng dòng phí): tháng khoá do trigger lo, ở đây chỉ còn thiếu hồ sơ công ty chủ và bên đặt không gánh được phí. */
export type KetQuaPhiSo = { ok: true; cau: CauPhiSo } | { ok: false; status: 409 | 503; code: string; message: string };

/** Không có dòng phí nào phải ghi (đơn luật cũ, đơn nháp, đơn không phí và sổ chưa có dòng phí). */
export const KHONG_PHI_SO: CauPhiSo = () => [];
