// ADR-0243 Đ3 (bản 1, Task 3): luật hiển thị của khối «Hoa hồng của bạn (dự kiến)» trên màn Tạo đơn của tài khoản Đối tác — chữ, thứ tự dòng, «chưa biết thì không bao
// giờ hiện 0». Thuần, có bài kiểm cạnh tệp. Trình duyệt chỉ VẼ số máy chủ trả (`POST /api/orders/tinh-thu`), không tự tính tiền (Hiến chương 5.4). Gọi máy chủ, chờ
// trễ và vẽ: web/tinh-thu-hoa-hong.ts. Gói trang Đơn hàng (web/orders.ts, có trần dung lượng) không nhập tệp này.
import type { TinhThuHoaHongResponse } from "./contracts.ts";
import { chuHoaHongDoiTac } from "./phan-doi-tac-hien-thi.ts";
import { TEN_PHI_DUA_DON } from "./phi-don-hien-thi.ts";

// Chữ mới: ADR-0243 mục «Chữ trên màn» (đã khai ở bảng tham chiếu). Nhãn dòng còn lại dùng chữ đang có ở khối «Hoa hồng của bạn» của trang đơn.
export const TIEU_DE_TINH_THU = "Hoa hồng của bạn (dự kiến)";
export const NHAN_TRA_CONG_TY = "Bạn trả Công ty";
export const CAU_DU_KIEN_TINH_THU = "Dự kiến, tính theo bảng mức hôm nay; số chốt khi đơn được xác nhận.";
export const CAU_CHUA_TINH_DUOC = "Chưa tính được, sẽ tính khi gửi.";

/** Kết quả một lần gọi: thân máy chủ trả, hoặc mã lỗi (`null` = mất mạng, hết giờ — không có phản hồi). */
export type KetQuaGoiTinhThu = { ok: true; res: TinhThuHoaHongResponse } | { ok: false; status: number | null };
export type KhoiTinhThu = { kieu: "an" } | { kieu: "loi"; cau: string } | { kieu: "co"; dong: { nhan: string; giaTri: string }[]; ghiChu: string };

/**
 * 404 = không được xem (thành viên lập thay tổ chức, chưa có tư cách, không có người hưởng) ⇒ khối ẩn lặng lẽ; lỗi khác (thân chưa hợp lệ khi form đang điền dở) hoặc mất mạng
 * ⇒ câu «chưa tính được», không chặn gửi đơn. Có số: «Thành tiền», «Hoa hồng», «Phí đưa đón» (chỉ khi hôm nay đơn có dòng phí), «Bạn trả Công ty».
 */
export function khoiTinhThu(kq: KetQuaGoiTinhThu, vnd: (n: number) => string): KhoiTinhThu {
  if (!kq.ok) return kq.status === 404 ? { kieu: "an" } : { kieu: "loi", cau: CAU_CHUA_TINH_DUOC };
  const { doiTac, phiDon, phiChuaTinhDuoc, traCongTy } = kq.res;
  const dong = [
    { nhan: "Thành tiền", giaTri: vnd(doiTac.tong.thanhTien) },
    { nhan: "Hoa hồng", giaTri: chuHoaHongDoiTac(doiTac.tong.hoaHong, vnd) },
  ];
  // Phí chưa tính được (lượt đón thiếu giá gốc) thì câu, không bao giờ số; phí đang áp mà ra 0 đồng là số thật. `phiDon` null và tính được = hôm nay đơn không có dòng phí.
  if (phiChuaTinhDuoc) dong.push({ nhan: TEN_PHI_DUA_DON, giaTri: CAU_CHUA_TINH_DUOC });
  else if (phiDon !== null) dong.push({ nhan: TEN_PHI_DUA_DON, giaTri: vnd(phiDon) });
  // Không cộng nửa vời: máy chủ trả null khi còn thiếu mức (nói điều này trước, cùng chữ với ô hoa hồng) hoặc phí chưa tính được.
  dong.push({ nhan: NHAN_TRA_CONG_TY, giaTri: traCongTy !== null ? vnd(traCongTy) : doiTac.choCongTyCaiMuc ? chuHoaHongDoiTac(null, vnd) : CAU_CHUA_TINH_DUOC });
  return { kieu: "co", dong, ghiChu: CAU_DU_KIEN_TINH_THU };
}

/** R6 (phán quyết điều phối 8/12): khối đang hiện dòng «Phí đưa đón» (số tiền, hoặc câu chưa tính được) ⇒ màn ẩn hàng cũ «Phí đưa đón: Tính khi lưu» — một khoản, một dòng. */
export const khoiCoDongPhi = (k: KhoiTinhThu): boolean => k.kieu === "co" && k.dong.some((d) => d.nhan === TEN_PHI_DUA_DON);

/** Chỉ phản hồi của lần gọi mới nhất được vẽ. */
export function boChonMoiNhat(): { batDau(): number; conMoi(so: number): boolean } {
  let moiNhat = 0;
  return { batDau: () => ++moiNhat, conMoi: (so) => so === moiNhat };
}
