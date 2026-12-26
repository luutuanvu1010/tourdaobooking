// Phạm vi của con số hiển thị (Kiểu D — kiểm theo vai 2/10, lộ trình 3/10 V1.5c): số "toàn công ty" và số "của tôi" đứng cạnh nhau thì MỖI ô mang nhãn phạm vi.
// THUẦN; import kèm đuôi .ts. Test: pham-vi-so.test.ts (quét cả web/home.ts — mọi ô số truyền phạm vi từ bảng này).
export const NHAN_PHAM_VI = { TOAN_CONG_TY: "Toàn công ty", CUA_TOI: "Của tôi" } as const;
export type PhamVi = keyof typeof NHAN_PHAM_VI;

/**
 * ADR-0295 C5 (chủ dự án 26/12/2026): số «Còn thiếu tiền» ở Trang chủ của Bán hàng thường chỉ tính đơn CHÍNH HỌ lập. Quản lý bán hàng, Kế toán, Quản trị, Quản trị hệ thống giữ số toàn công ty; tài
 * khoản kiêm vai theo vai rộng hơn. Chủ nêu phạm vi bằng tên vai nên hỏi mã quyền (như `trangChuQuanTri`). Máy chủ dùng hàm này để lọc và gửi cờ `cuaToi`; màn đọc cờ, không tự suy.
 */
export const thieuTienChiCuaToi = (who: { readonly permissions: readonly string[] }): boolean =>
  who.permissions.includes("SALES") && !["SALES_MANAGER", "ACCOUNTING", "ADMIN", "SUPER_ADMIN"].some((p) => who.permissions.includes(p));

/**
 * Bốn ô số của Trang chủ (thẻ điện thoại + thẻ máy tính): khớp máy chủ — "Còn thiếu tiền" (`GET /api/ledger/unpaid-summary`, mọi đơn đang thu; Bán hàng thường: đơn mình lập, máy chủ gửi `cuaToi` — ADR-0295 C5), "Chờ xác
 * nhận" / "Chưa phụ trách" (`draftCount` / `unassignedCount` của `GET /api/orders/dashboard`, cả bảng); "Doanh thu" (`revenueWeek`, theo người lập = người xem).
 * ADR-0135 Đ3 (25/10): `draftCount` nay là số đơn nháp CỦA NGƯỜI XEM (nháp là vùng riêng của người lập) nên khoá ô nháp đổi tên `donNhap` và mang phạm vi "Của tôi";
 * `unassignedCount` chỉ đếm đơn đã xác nhận. Tên cũ `choXacNhan` nhường chỗ cho thẻ «đơn chờ xác nhận» của bước xác nhận (ADR-0136).
 * Máy chủ đổi phạm vi một số thì đổi dòng ở đây.
 */
export const PHAM_VI_O_TRANG_CHU = {
  conThieu: "TOAN_CONG_TY",
  donNhap: "CUA_TOI",
  chuaPhuTrach: "TOAN_CONG_TY",
  chuaBanHang: "TOAN_CONG_TY", // ADR-0142 Đ6: đơn chưa có người phụ trách (Bán hàng / Quản trị / Toàn quyền / Kế toán thấy cả công ty; người lập thấy đơn của mình)
  doanhThu: "CUA_TOI",
  // Thẻ "Việc của bạn" (máy tính, 15/10): `dieuChinh` đếm phần chờ CHÍNH người xem duyệt (`choDuyetChoToi`); `xemLai` (cảnh báo giá + giấy tờ), `chuyenHomNay`, `gopY` (hàng đợi) là cả công ty.
  dieuChinh: "CUA_TOI",
  xemLai: "TOAN_CONG_TY",
  chuyenHomNay: "TOAN_CONG_TY",
  gopY: "TOAN_CONG_TY",
  donCho: "TOAN_CONG_TY", // ADR-0136 Đ9: đơn đang chờ xác nhận của cả công ty
  doiChieu: "TOAN_CONG_TY", // Trang chủ Phương án A (31/10): khoản chờ đối chiếu / thu trước của đơn huỷ là sổ của cả công ty
  thuTruoc: "TOAN_CONG_TY",
  tuGhi: "TOAN_CONG_TY", // ADR-0187 Đ3 mức (a): dòng tiền tự ghi đơn mình lập chờ soát — sổ của cả công ty
  choChayThieu: "TOAN_CONG_TY", // ADR-0184: chuyến hôm nay của cả công ty chạy dù xe thiếu giấy tờ
} as const satisfies Record<string, PhamVi>;
