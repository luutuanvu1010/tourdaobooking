// Hướng dẫn: Quản lý bán hàng (ADR-0169). Luật viết ở src/shared/huong-dan.ts.
import type { NhomHuongDan } from "./huong-dan.ts";

export const HD_QUAN_LY_BAN_HANG: NhomHuongDan = {
  id: "quan-ly-ban-hang",
  tieuDe: "Quản lý bán hàng",
  quyen: ["SALES_MANAGER"],
  gioiThieu: "Bạn làm được mọi việc của Bán hàng (xem nhóm Bán hàng), thêm ba việc: chọn vé nào phải chờ kiểm vé, ngừng bán hoặc mở bán lại một dịch vụ, và lấy ngay bảng giá mới từ Google Sheet. Bạn không sửa giá, không sửa nhóm dịch vụ: các việc đó của Quản trị.",
  batDauNhanh: `1. Mở [[Dịch vụ & giá]].
2. Gõ tên vé ở ô **Tìm vé**, ví dụ «buffet».
3. Gạt công tắc **Cần kiểm vé** ở dòng vé đó, hoặc bấm nút **⋯** cuối dòng rồi chọn [[Ngừng bán]] nếu tạm không bán dịch vụ này.`,
  muc: [
    {
      tieuDe: "Menu của bạn",
      noiDung: `- Máy tính: nhóm **THIẾT LẬP** có [[Dịch vụ & giá]] và [[Phiếu đăng ký đối tác]]; các mục khác giống Bán hàng.
- Điện thoại: Trang chủ có ô [[Dịch vụ & giá]]; trang **Tôi** có dòng [[Phiếu đăng ký đối tác]].
- Ở trang phiếu, bạn xác minh phiếu đăng ký đối tác. Quản trị hoặc Nhân sự duyệt mở tài khoản sau đó.`,
    },
    {
      tieuDe: "Chọn vé cần kiểm vé",
      noiDung: `1. Vào [[Dịch vụ & giá]], tìm vé cần đổi.
2. Gạt công tắc **Cần kiểm vé** ở dòng vé. Muốn áp cho mọi vé của một nhóm thì mở nhóm rồi gạt công tắc **Cả nhóm cần kiểm vé**.
3. Vé đã gạt riêng không đổi theo nhóm nữa.

Vé được bật phải chờ người kiểm vé báo còn vé rồi đơn mới được xác nhận. Đơn đã xác nhận không đổi. Mỗi lần gạt đều được ghi vào nhật ký.`,
    },
    {
      tieuDe: "Ngừng bán, mở bán lại",
      noiDung: `1. Vào [[Dịch vụ & giá]], tìm dịch vụ.
2. Bấm nút **⋯** cuối dòng rồi chọn [[Ngừng bán]]. Dòng đó hiện chữ **Đã ngừng bán**, và người lập đơn không chọn được dịch vụ này nữa.
3. Khi bán lại được, bấm **⋯** rồi chọn [[Mở bán lại]].
4. Không bán nữa hẳn: bấm **⋯** ở dịch vụ đã ngừng bán rồi chọn [[Xoá]] (cần «Quyền xoá»). Dịch vụ còn dùng ở đâu thì Nền tảng báo để gỡ trước. Chỉ Quản trị hệ thống khôi phục được dịch vụ đã xoá.`,
    },
    {
      tieuDe: "Lấy bảng giá mới từ Google Sheet",
      noiDung: `1. Vào [[Dịch vụ & giá]].
2. Bấm [[Đồng bộ ngay từ Google Sheet]] ở đầu màn. Xong, Nền tảng báo số dịch vụ được thêm, đổi, ẩn.
3. Nếu Sheet sắp làm ẩn nhiều dịch vụ, trình duyệt hỏi lại: chỉ đồng ý khi bạn chắc Sheet đúng.

Không bấm thì Nền tảng vẫn tự đồng bộ mỗi 15 phút. Giá Quản trị đã ghi đè không bị đổi.`,
    },
    {
      tieuDe: "Việc cần nhờ người khác",
      noiDung: `- Sửa giá, sửa nhóm dịch vụ: nhờ Quản trị.
- Công tắc **Nhân viên tự kiểm vé đơn mình lập**: nhờ người giữ Quản trị hệ thống.
- Gán hoặc gỡ vai trò Quản lý bán hàng cho người khác: chỉ Quản trị hoặc Quản trị hệ thống làm được, Nhân sự không làm được.`,
    },
  ],
};
