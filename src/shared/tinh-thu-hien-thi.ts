// ADR-0243 Đ3 (bản 1, Task 3): luật hiển thị của khối «Bạn trả Công ty (dự kiến)» (tên cũ «Hoa hồng của bạn (dự kiến)», đổi ở ADR-0295 E1) trên màn Tạo đơn của tài khoản Đối tác — chữ, thứ tự dòng, «chưa biết thì không bao
// giờ hiện 0». Thuần, có bài kiểm cạnh tệp. Trình duyệt chỉ VẼ số máy chủ trả (`POST /api/orders/tinh-thu`), không tự tính tiền (Hiến chương 5.4). Gọi máy chủ, chờ
// trễ và vẽ: web/tinh-thu-hoa-hong.ts. Gói trang Đơn hàng (web/orders.ts, có trần dung lượng) không nhập tệp này.
import type { TinhThuHoaHongResponse } from "./contracts.ts";
import type { PermissionHolder } from "./permissions.ts";
import { chuHoaHongDoiTac, doiTacThieuVaiTro, type BenDatChon } from "./phan-doi-tac-hien-thi.ts";
import { TEN_PHI_DUA_DON } from "./phi-don-hien-thi.ts";
import { laTuCachThanhVien, type CheDoTuCach, type TuCachHienThi } from "./tu-cach-hien-thi.ts";

// Chữ mới: ADR-0243 mục «Chữ trên màn» (đã khai ở bảng tham chiếu). Nhãn dòng còn lại dùng chữ đang có ở khối «Hoa hồng của bạn» của trang đơn.
export const NHAN_TRA_CONG_TY = "Bạn trả Công ty";
/**
 * ADR-0295 E1 (chủ 26/12/2026: «không hiện phần hoa hồng»): thay tên cũ «Hoa hồng của bạn (dự kiến)» của ADR-0243. Viết NGUYÊN chuỗi (không ghép từ `NHAN_TRA_CONG_TY`) để
 * bài A2 của Hướng dẫn (src/shared/huong-dan.test.ts) còn tìm thấy tên khối trong mã; bài kiểm cạnh tệp giữ nó bắt đầu bằng đúng `NHAN_TRA_CONG_TY`.
 */
export const TIEU_DE_TINH_THU = "Bạn trả Công ty (dự kiến)";
export const CAU_DU_KIEN_TINH_THU = "Dự kiến, tính theo bảng mức hôm nay; số chốt khi đơn được xác nhận.";
export const CAU_CHUA_TINH_DUOC = "Chưa tính được, sẽ tính khi gửi.";

/** Kết quả một lần gọi: thân máy chủ trả, hoặc mã lỗi (`null` = mất mạng, hết giờ — không có phản hồi). */
export type KetQuaGoiTinhThu = { ok: true; res: TinhThuHoaHongResponse } | { ok: false; status: number | null };
/** `laCau` (vòng sửa 1, R13): giá trị là CÂU («Chưa tính được…», «Chờ Công ty cài mức»), không phải số tiền — màn vẽ hàng thường cho câu xuống dòng, không vẽ hàng kiểu số. */
export type KhoiTinhThu = { kieu: "an" } | { kieu: "loi"; cau: string } | { kieu: "co"; dong: { nhan: string; giaTri: string; laCau: boolean }[]; ghiChu: string };

/**
 * 404 = không được xem (thành viên lập thay tổ chức, chưa có tư cách, không có người hưởng) ⇒ khối ẩn lặng lẽ; lỗi khác (thân chưa hợp lệ khi form đang điền dở) hoặc mất mạng
 * ⇒ câu «chưa tính được», không chặn gửi đơn. Có số: «Bạn trả Công ty», đứng sau «Tổng giá đại lý» và «Phí đưa đón» khi hôm nay đơn có dòng phí.
 */
export function khoiTinhThu(kq: KetQuaGoiTinhThu, vnd: (n: number) => string): KhoiTinhThu {
  if (!kq.ok) return kq.status === 404 ? { kieu: "an" } : { kieu: "loi", cau: CAU_CHUA_TINH_DUOC };
  const { doiTac, phiDon, phiChuaTinhDuoc, traCongTy } = kq.res;
  const dong: { nhan: string; giaTri: string; laCau: boolean }[] = [];
  // Có phí đưa đón thì mới cần thấy số nào cộng ra «Bạn trả Công ty»; không có phí thì hai số bằng nhau nên chỉ một dòng. Không có dòng giá bán, không có dòng hoa hồng (ADR-0295 E1).
  if (phiChuaTinhDuoc || phiDon !== null) dong.push({ nhan: "Tổng giá đại lý", giaTri: doiTac.tong.giaDaiLy === null ? chuHoaHongDoiTac(null, vnd) : vnd(doiTac.tong.giaDaiLy), laCau: doiTac.tong.giaDaiLy === null });
  // Phí chưa tính được (lượt đón thiếu giá gốc) thì câu, không bao giờ số; phí đang áp mà ra 0 đồng là số thật. `phiDon` null và tính được = hôm nay đơn không có dòng phí.
  if (phiChuaTinhDuoc) dong.push({ nhan: TEN_PHI_DUA_DON, giaTri: CAU_CHUA_TINH_DUOC, laCau: true });
  else if (phiDon !== null) dong.push({ nhan: TEN_PHI_DUA_DON, giaTri: vnd(phiDon), laCau: false });
  // Không cộng nửa vời: máy chủ trả null khi còn thiếu mức (nói điều này trước, cùng chữ ở mọi ô) hoặc phí chưa tính được.
  dong.push(traCongTy !== null
    ? { nhan: NHAN_TRA_CONG_TY, giaTri: vnd(traCongTy), laCau: false }
    : { nhan: NHAN_TRA_CONG_TY, giaTri: doiTac.choCongTyCaiMuc ? chuHoaHongDoiTac(null, vnd) : CAU_CHUA_TINH_DUOC, laCau: true });
  return { kieu: "co", dong, ghiChu: CAU_DU_KIEN_TINH_THU };
}

/** R6 (phán quyết điều phối 8/12): khối đang hiện dòng «Phí đưa đón» (số tiền, hoặc câu chưa tính được) ⇒ màn ẩn hàng cũ «Phí đưa đón: Tính khi lưu» — một khoản, một dòng. */
export const khoiCoDongPhi = (k: KhoiTinhThu): boolean => k.kieu === "co" && k.dong.some((d) => d.nhan === TEN_PHI_DUA_DON);

/**
 * MỌI điều kiện màn KHÔNG gọi tính thử (khối ẩn lặng lẽ, không câu báo — ADR-0243 Đ2 (c)); vòng sửa 1, R13 của sổ điều phối; n2 của lượt soát Task 3. Máy chủ vẫn là cổng và vẫn
 * trả 404 cho các trường hợp này, nhưng nó kiểm thân TRƯỚC, nên form đang điền dở của người không được xem nhận 400 / 409, tức câu «Chưa tính được…». Nhận dữ liệu THÔ của màn:
 * chưa có dịch vụ (`soDichVu`); màn đòi chọn tư cách mà chưa chọn (`cheDoTC`, `tuCachChon`); tư cách đang chọn là thành viên tổ chức (`laTuCachThanhVien`, cùng hàm ẩn nút
 * «Gửi đơn»); chưa có tư cách nào mà tài khoản Đối tác thiếu vai trò (`doiTacThieuVaiTro` với bên đặt máy chủ ép, cùng điều kiện hiện dải báo). Tài khoản chỉ quản lý một tổ chức,
 * không có vai riêng, đã có tư cách (tổ chức) nên vẫn gọi.
 */
export const khongGoiTinhThu = (v: {
  soDichVu: number; cheDoTC: CheDoTuCach; tuCachChon: TuCachHienThi | null; staff: PermissionHolder; benDatCuaToi: BenDatChon | null | undefined;
}): boolean =>
  v.soDichVu === 0
  || (v.cheDoTC !== "khong" && v.tuCachChon === null)
  || laTuCachThanhVien(v.tuCachChon)
  || (v.tuCachChon === null && doiTacThieuVaiTro(v.staff, v.benDatCuaToi));

/** Chỉ phản hồi của lần gọi mới nhất được vẽ. */
export function boChonMoiNhat(): { batDau(): number; conMoi(so: number): boolean } {
  let moiNhat = 0;
  return { batDau: () => ++moiNhat, conMoi: (so) => so === moiNhat };
}
