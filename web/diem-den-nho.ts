// Nhớ lựa chọn «Điểm đến» lần cuối ở máy này (ADR-0253, kế hoạch bản 1 «Người lập kế hoạch quyết»; khuôn web/tu-cach-nho.ts): MỘT khoá cho mọi màn (form đặt đơn, danh sách
// đơn, điều phối, «Chờ nhận», «Đơn của tôi», danh mục). "" = «Mọi điểm đến». Chỉ là tiện lợi; mỗi màn kiểm lại bằng danh sách vừa tải (`diemDenLoc`, `oDiemDenForm`). Bọc try/catch.
const KHOA = "tourdao.diemDenCuoi";
export const docDiemDen = (): string | null => { try { return localStorage.getItem(KHOA); } catch { return null; } };
export const luuDiemDen = (ma: string): void => { try { localStorage.setItem(KHOA, ma); } catch { /* không lưu được: bỏ qua */ } };
