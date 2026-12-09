// ĐƯỜNG GỌI CHÍNH của từng trang có lối vào (trước ở trường `goi` của `TRANG`, `muc-giao-dien.ts`). Tách riêng (sổ đại lý đợt 2, Task 12 — Ruling R-P27 / R-128):
// chỉ BÀI RÀO đọc bảng này (`tests/audit/muc-hien-mo-duoc-khung.mjs`: mục hiện ⇔ đường gọi chính không bị máy chủ từ chối), không trang nào nhập — để chuỗi đường
// gọi không nằm trong gói giao diện của mọi trang. `satisfies Record<KhoaTrang, …>` ⇒ thêm trang vào `TRANG` mà quên dòng ở đây (hoặc thừa dòng) thì `npm run typecheck`
// đỏ; bài `src/muc-giao-dien-goi.test.ts` kiểm lại cùng điều đó lúc chạy. `goi` của trang chỉ cần đăng nhập là /api/auth/me (initShell gọi ở mọi trang). Đường có
// tham số bắt buộc ghi kèm tham số hợp lệ (vd bảng kê: khoảng ngày) — thiếu thì máy chủ trả 400 trước khi xét quyền, bài rào coi 400 là mã lạ (đỏ).
// `null` chỉ khi có trong danh sách MIỄN của bài rào kèm lý do (thiếu ⇒ bài đỏ "chưa khai").
import type { GoiChinh, KhoaTrang } from "./muc-giao-dien.ts";

export const GOI_CHINH = {
  trangChu: "GET /api/orders/dashboard",
  donHang: "GET /api/orders",
  taoDon: "GET /api/catalog/for-order",
  danhBa: "GET /api/parties",
  dichVu: "GET /api/catalog/quan-ly-ban", // ADR-0169 Đ4: đường đọc chung của Quản trị, Toàn quyền, Quản lý bán hàng (màn đủ còn gọi thêm /api/catalog/admin)
  taiKhoan: "GET /api/staff",
  phieuDangKy: "GET /api/dang-ky/hang-cho", // ADR-0219 Đ3
  phien: "GET /api/sessions",
  diaDiem: "GET /api/locations",
  loaiGiayToNguoi: "GET /api/parties/documents/meta",
  dieuPhoi: "GET /api/van-chuyen/lich",
  xeDangChay: "GET /api/van-chuyen/lich",
  deNghi: "GET /api/van-chuyen/de-nghi",
  bangGiaXe: "GET /api/van-chuyen/bang-gia",
  bangKeXe: "GET /api/van-chuyen/chi-phi?tu=2026-10-01&den=2026-10-01",
  xe: "GET /api/van-chuyen/xe",
  lichXeBan: "GET /api/van-chuyen/ban-xe",
  sapHetHan: "GET /api/van-chuyen/sap-het-han",
  loaiGiayToXe: "GET /api/van-chuyen/meta",
  chinhSachDieuPhoi: "GET /api/van-chuyen/moc-ra-lenh", // ADR-0128 Q1: route mốc mở cho cả Quản trị lẫn Toàn quyền; Toàn quyền còn đọc thêm chính sách đầy đủ
  lyDoDieuPhoi: "GET /api/van-chuyen/ly-do",
  khoaThang: "GET /api/ledger/ky",
  soCongNo: "GET /api/ledger",
  dieuChinhCongNo: "GET /api/ledger/adjustment-requests",
  phanDinh: "GET /api/ledger/phan-dinh",
  hoaHong: "GET /api/pricing/hoa-hong",
  capDaiLy: "GET /api/pricing/cap-dai-ly",
  phiDon: "GET /api/pricing/phi-don",
  hanMucTraSau: "GET /api/tra-sau/han-muc",
  luatBan: "GET /api/pricing/luat-ban",
  dacDiem: "GET /api/catalog/dac-diem",
  nguoiBan: "GET /api/pricing/cung-ung",
  chupBu: "GET /api/orders/cho-chup-bu",
  veKho: "GET /api/ve/kho",
  veCaiDat: "GET /api/ve/cai-dat",
  veDoiChieu: "GET /api/ve/doi-chieu", // ADR-0175 §2.7: ô ve.doi-chieu.view
  quetVe: "GET /api/ve/quet/quyen", // ADR-0175 Đ3: người có ve.quet.tinh hoặc ve.quet.xem; không dữ liệu vé
  hoaHongGioiHan: "GET /api/pricing/gioi-han-nhap",
  choXacNhan: "GET /api/orders/cho-xac-nhan",
  nhatKy: "GET /api/audit",
  guiThongBao: "GET /api/thong-bao/da-gui",
  troLy: "GET /api/tro-ly/cai-dat",
  giaoDien: "GET /api/giao-dien",
  caiDatLapDon: "GET /api/cai-dat/nhap-tay",
  diemDen: "GET /api/diem-den/quan",
  thungRac: "GET /api/orders/thung-rac", // ADR-0238 Đ6: chỉ Toàn quyền (ô data.restore); người khác 403
  trangTaiXe: "GET /api/parties/documents/mine",
  cuoc: "GET /api/van-chuyen/cuoc-cua-toi",
  ban: "GET /api/van-chuyen/ban/cua-toi",
  toi: "GET /api/auth/me",
  thietLap: "GET /api/catalog/admin",
  gopY: "GET /api/feedback/mine",
  troGiup: "GET /api/auth/me",
} as const satisfies Record<KhoaTrang, GoiChinh | null>;
