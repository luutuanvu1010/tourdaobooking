// Mã và câu từ chối của lệnh Xoá / Huỷ đơn khi mang cờ «xoá nhiều đơn» (đặc tả 2026-12-05-xoa-nhieu-don; đợt 2: `bo_qua_don_co_tien` chỉ còn ở lệnh Huỷ, câu 1 = A). Thuần, dùng chung máy chủ và giao diện.
export const CAU_XOA_NHIEU = {
  khong_co_quyen_xoa_nhieu: "Chỉ Quản trị hệ thống được xoá nhiều đơn một lượt.",
  bo_qua_don_co_tien: "Đơn đã có tiền mà còn vé hoặc khách trên chuyến: huỷ tay trước để Kế toán lo phần tiền.",
} as const;
