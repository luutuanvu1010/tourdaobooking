// CHỮ TẠM của ADR-0283 / ADR-0284 (kế hoạch 2026-12-25, luật 3): câu người dùng đọc được mà hai ADR CHƯA định. Gom ở MỘT tệp để điều phối trình chủ chọn một lần; chủ chọn xong thì
// chuyển sang chỗ ở chính thức, vào bảng tham chiếu, và xoá tệp này. Ở lát L9 tệp này phải không còn. Đừng thêm chữ đã có trong ADR vào đây.
// Chưa ai thấy các câu này trên bản chạy thật khi chưa đặt mốc bắt đầu, trừ người tự gọi lệnh đặt mốc.
/** Nhãn nhật ký của lệnh đặt mốc (hằng riêng: `audit-actions.ts` đi vào nhiều gói trang, chỉ mang theo đúng một câu). */
export const NHAN_TAM_NHAT_KY_DAT_MOC = "Đặt ngày bắt đầu sổ chỉ ghi đối tác với Tour Đảo";
/** Nhãn nhật ký của lệnh Kế toán xác nhận tiền mặt nhân viên đã thu (ADR-0287) — hằng riêng, cùng lý do. */
export const NHAN_TAM_NHAT_KY_XAC_NHAN_TIEN_MAT = "Xác nhận nhân viên đã thu tiền mặt";
/** Nút của Kế toán xác nhận tiền mặt nhân viên đã thu (ADR-0287) — hằng riêng để bài so bảng tham chiếu đọc được chữ. */
export const NUT_TAM_XAC_NHAN_TIEN_MAT = "Xác nhận nhân viên đã thu tiền";
export const CHU_TAM = {
  /** Chi tiết nhật ký: đặt ngày / dừng. */
  apDungTu: (ngay: string) => `áp dụng từ ${ngay}`,
  dung: "dừng, đơn xác nhận sau đó theo cách cũ",
  /** 403 của lệnh đọc và đặt mốc. */
  chiQuanTriHeThong: "Chỉ Quản trị hệ thống được xem và đặt ngày bắt đầu này.",
  /** 400: thân sai, ngày sai. */
  ngaySai: "Ngày bắt đầu không hợp lệ.",
  /** 400: ngày trước hôm nay. */
  ngayLui: "Ngày bắt đầu không được trước hôm nay.",
  /** 409: người khác vừa đổi. */
  vuaDoi: "Ngày bắt đầu vừa được người khác đổi — tải lại rồi thử lại.",
  /** 503 khi xác nhận đơn mà không đọc được mốc (không đoán luật của đơn). */
  chuaDocDuocMoc: "Chưa đọc được cài đặt sổ công nợ — thử lại sau ít phút.",
  /** 409: đơn theo luật sổ mới đổi bên đặt sang hồ sơ không phải đối tác trả phí. */
  doiBenDatCanDoiTac: "Đơn này ghi nợ cho đối tác nên chỉ đổi được sang một đối tác khác.",
  /** 409: đổi đối tác của đơn đang có số khách đã trả hoặc số nhờ thu hộ mà người bấm chưa xác nhận hai số (lời chủ 25/12/2026); cũng là câu hỏi trên màn. */
  doiBenDatHoiTienKhach: "Đơn đang ghi hai số dưới đây cho đối tác cũ. Giữ hay sửa lại cho đối tác mới, rồi bấm lưu.",
  /** ADR-0287: cụm chèn vào câu giữ bước chốt «Còn khoản … đang chờ Kế toán xác nhận» khi khoản chờ là tiền mặt nhân viên thu. */
  cumTienMatCho: "tiền mặt nhân viên đã thu",
  /** ADR-0287: nhãn của khoản trong hàng chờ của Kế toán (Sổ công nợ, Trang chủ); `ten` = người thu. */
  nhanTienMatCho: (ten: string | null) => `Tiền mặt ${ten ?? "nhân viên"} đã thu`,
  /** ADR-0287: câu hỏi lại và câu báo xong của nút `NUT_TAM_XAC_NHAN_TIEN_MAT`. */
  hoiXacNhanTienMat: (ten: string, soTien: string) => `Xác nhận ${ten} đã thu của khách ${soTien} tiền mặt? Nợ của đối tác giảm đúng số này, và ${ten} giữ số tiền đó tới khi nộp về Công ty.`,
  baoXacNhanTienMat: (soTien: string) => `Đã xác nhận nhân viên thu ${soTien} tiền mặt.`,
  /** 409: người không phải Kế toán chọn «Công ty thu» ở đơn theo luật sổ mới (ADR-0284 Đ7 chỉ còn hai lựa chọn này cho văn phòng). */
  chiToiThuHoacTaiQuay: "Đơn này chỉ ghi được «Tôi thu» bằng tiền mặt, hoặc «Khách trả tại quầy».",
  /** ADR-0284 Đ4 mục 5 (lát L3): câu từ chối của hai số của khách. `tran` = số lớn nhất nhận được, đã kèm « ₫». */
  khachDaTraVuot: (tran: string) => `Số «Đối tác đã thu của khách» lớn hơn số khách còn phải trả. Nhập tối đa ${tran}.`,
  thuHoVuot: (tran: string) => `Số nhờ thu hộ lớn hơn phần khách còn phải trả cho Tour Đảo. Nhập tối đa ${tran}.`,
  thuHoChiCheckin: "Chỉ đơn «Trả lúc check-in» mới nhờ Tour Đảo thu hộ được. Đưa số nhờ thu hộ về 0 rồi lưu lại.",
  thuHoKenhTat: "Đơn này khách trả tiền cho đối tác nên không nhờ Tour Đảo thu hộ được. Đưa số nhờ thu hộ về 0 rồi lưu lại.",
  thuHoKhongAp: "Đơn này không nhờ Tour Đảo thu hộ được. Đưa số nhờ thu hộ về 0 rồi lưu lại.",
  thuHoSaiSo: "Số nhờ thu hộ phải là số nguyên, không âm (đồng).",
  /** Lệnh «Sửa tiền khách đã trả»: đơn không sửa được hai số. */
  suaTienKhachKhongAp: "Đơn này không sửa được số tiền khách đã trả.",
  suaTienKhachNhap: "Đơn còn nháp: sửa hai số này ở form đơn.",
  suaTienKhachXong: "Đơn đã hoàn thành, không sửa được số tiền khách đã trả.",
  thuHoDaChot: "Đơn đã tới bước «Đối tác đã trả đủ», không sửa được số nhờ thu hộ.",
  /** 403 của lệnh sửa hai số: đúng những người sửa được (ADR-0284 Đ4 mục 3); hướng dẫn viên, Kế toán, bên đặt của đơn văn phòng lập thì không. */
  suaTienKhachKhongQuyen: "Chỉ người lập đơn, Bán hàng đang phụ trách đơn, Quản trị hoặc Quản trị hệ thống mới sửa được số tiền khách đã trả.",
  /** Người duyệt bấm «Còn vé» mà số nhờ thu hộ không hợp lệ: người duyệt không sửa được số, nói như câu số khai (`CAU_VUOT_TONG_NGUOI_XET`). */
  thuHoNguoiXetVuot: "Số nhờ thu hộ lớn hơn phần khách còn phải trả cho Tour Đảo. Hãy trả đơn để người lập sửa số đó, rồi xác nhận lại.",
  thuHoNguoiXetKhongAp: "Đơn này không nhờ Tour Đảo thu hộ được. Hãy trả đơn để người lập đưa số nhờ thu hộ về 0, rồi xác nhận lại.",
  suaTienKhachThieu: "Nhập số tiền cần sửa.",
  suaTienKhachChuaDocTien: "Chưa đọc được số tiền của đơn. Tải lại rồi thử lại.",
  /** L4 — dòng của hướng dẫn viên khi có nhờ thu hộ nhưng khách đã trả đủ phần Tour Đảo bằng đường khác (người lập nâng số khách đã trả, hoặc bớt khách): không gọi là «đã thu hộ đủ». */
  khongCanThuNua: "Khách không còn phải trả thêm ở đơn này",
  /** L4 — thông báo huỷ, chỉ in khi khách đã trả Tour Đảo: câu chính sách nói rõ là khoản đã trả Tour Đảo (ADR-0284 Đ8 mục 3), và câu khi lý do huỷ chưa kết luận. */
  huyKhongHoan: "Theo chính sách của Tour Đảo, khoản đã trả cho Tour Đảo không được hoàn lại khi khách huỷ.",
  huyChuaKetLuan: "Tour Đảo sẽ liên hệ quý khách về khoản đã trả cho Tour Đảo.",
  /** 409 của bước chốt ở đơn theo luật sổ mới, chỉ tới khi lát L5 làm xong bước này (L5 xoá câu). */
  chuaChotDuoc: "Đơn theo cách ghi sổ mới chưa bấm «Xác nhận đối tác đã trả đủ» được.",
} as const;
