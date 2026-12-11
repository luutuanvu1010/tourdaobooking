// Bảng Đơn hàng (khuôn Danh sách của khung gốc giao diện, ADR-0222): khuôn cột của dòng đơn, khai bằng TÊN cột của thang (ngan 96, vua 128, dai 200; `gian` là cột
// co giãn, không hẹp hơn 180). Tệp thuần, không nhập gì: web/order-card.ts (dựng ô) và web/orders.ts (đặt khuôn lên khối bảng) cùng đọc, bài src/khung-web.test.ts
// cộng lại để chắc cột tên khách không bao giờ bị bóp ở đúng mốc bật bảng (lỗi 21/11/2026: cột tên co về 0 khi cửa sổ rộng 1.100 tới 1.199).
// Lô 2 thí điểm (DH-1, 05/12/2026): tên dịch vụ lên dòng đơn — khuôn rộng có cột «Dịch vụ» giữa Khách và Số khách, khuôn vừa ghi dịch vụ thành dòng phụ dưới số
// điện thoại (thêm cột ở khuôn vừa thì cột tên khách ở mốc 800 hụt dưới 180); số điện thoại nằm dưới tên khách ở cả hai khuôn.

/** Tên vùng của từng ô trong dòng đơn. */
export const VUNG_O_DON = { ngay: "ngay", ten: "ten", sdt: "sdt", dichVu: "dv", khach: "khach", tien: "tien", trangThai: "tt", noiDon: "dia", nhapKeToan: "kt" } as const;

export const BANG_DON = {
  /** Vùng nội dung từ 800: năm cột; số điện thoại, rồi dịch vụ, nằm dưới tên khách. */
  vua: { cot: ["vua", "gian", "ngan", "vua", "vua"], vung: ["ngay ten khach tien tt", ". sdt . . .", ". dv dv dv .", ". dia dia dia .", ". kt kt kt ."] },
  /** Vùng nội dung từ 1040: sáu cột, dịch vụ có cột riêng; số điện thoại nằm dưới tên khách. */
  rong: { cot: ["vua", "gian", "dai", "ngan", "vua", "vua"], vung: ["ngay ten dv khach tien tt", ". sdt . . . .", ". dia dia dia dia .", ". kt kt kt kt ."] },
} as const;
