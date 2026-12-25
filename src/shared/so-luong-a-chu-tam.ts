// CHỮ TẠM của ADR-0283 / ADR-0284 (kế hoạch 2026-12-25, luật 3): câu người dùng đọc được mà hai ADR CHƯA định. Gom ở MỘT tệp để điều phối trình chủ chọn một lần; chủ chọn xong thì
// chuyển sang chỗ ở chính thức, vào bảng tham chiếu, và xoá tệp này. Ở lát L9 tệp này phải không còn. Đừng thêm chữ đã có trong ADR vào đây.
// Chưa ai thấy các câu này trên bản chạy thật khi chưa đặt mốc bắt đầu, trừ người tự gọi lệnh đặt mốc.
/** Nhãn nhật ký của lệnh đặt mốc (hằng riêng: `audit-actions.ts` đi vào nhiều gói trang, chỉ mang theo đúng một câu). */
export const NHAN_TAM_NHAT_KY_DAT_MOC = "Đặt ngày bắt đầu sổ chỉ ghi đối tác với Tour Đảo";
/** Nhãn nhật ký của lệnh Kế toán xác nhận tiền mặt nhân viên đã thu (ADR-0287) — hằng riêng, cùng lý do. */
export const NHAN_TAM_NHAT_KY_XAC_NHAN_TIEN_MAT = "Xác nhận nhân viên đã thu tiền mặt";
/** Nút của Kế toán xác nhận tiền mặt nhân viên đã thu (ADR-0287) — hằng riêng để bài so bảng tham chiếu đọc được chữ. */
export const NUT_TAM_XAC_NHAN_TIEN_MAT = "Xác nhận nhân viên đã thu tiền";
/** Hai nút của khối đặt ngày bắt đầu (lát L4b) — hằng riêng, cùng lý do. */
export const NUT_TAM_DAT_MOC = "Đặt ngày bắt đầu";
export const NUT_TAM_DUNG_MOC = "Dừng cách ghi sổ mới";
export const CHU_TAM = {
  /** Chi tiết nhật ký: đặt ngày / dừng. */
  apDungTu: (ngay: string) => `áp dụng từ ${ngay}`,
  dung: "dừng, đơn xác nhận sau đó theo cách cũ",
  /** L4b — khối đặt ngày bắt đầu ở trang «Cài đặt lập đơn» (chỉ Quản trị hệ thống). */
  manDatMoc: {
    tieuDe: "Ngày bắt đầu cách ghi sổ mới",
    giaiThich: "Từ ngày này, sổ công nợ chỉ ghi số đối tác phải trả Tour Đảo. Tiền khách đưa cho đối tác không ghi sổ, chỉ in trên giấy gửi khách.",
    canhBao: "Không lùi ngày được: chỉ chọn được hôm nay hoặc ngày sau. Đơn đã xác nhận theo cách mới thì không quay về cách cũ.",
    nhanChuaDat: "Chưa đặt ngày",
    cauChuaDat: "Mọi đơn vẫn ghi sổ theo cách cũ.",
    nhanSapAp: "Đã đặt ngày",
    cauSapAp: (ngay: string) => `Áp dụng từ ${ngay}. Tới ngày đó, đơn vẫn ghi sổ theo cách cũ.`,
    nhanDangAp: "Đang áp dụng",
    cauDangAp: (ngay: string) => `Áp dụng từ ${ngay}.`,
    oNgay: "Ngày bắt đầu",
    chuaChonNgay: "Chọn ngày bắt đầu.",
    hoiDat: (ngay: string) => `Bắt đầu cách ghi sổ mới từ ${ngay}?`,
    hauQuaDat: "Từ ngày này, mọi đơn của đối tác khi xác nhận ghi sổ theo cách mới và không quay về cách cũ được. Không lùi ngày được.",
    /** Đang áp dụng mà đặt lại một ngày ở phía trước. */
    hauQuaDatXaHon: (ngay: string) => `Cách ghi sổ mới đang áp dụng. Đặt ngày này thì đơn của đối tác xác nhận từ bây giờ tới trước ngày ${ngay} quay về ghi sổ theo cách cũ. Từ ngày ${ngay} mới theo cách mới trở lại. Đơn đã xác nhận theo cách mới giữ nguyên.`,
    /** Gỡ ở lát L9, khi bước «Xác nhận đối tác đã trả đủ» của đơn theo cách mới đã làm xong. */
    chuaDungDuoc: "Chưa dùng được lúc này: đơn theo cách ghi sổ mới chưa bấm «Xác nhận đối tác đã trả đủ» được. Chờ Nền tảng làm xong bước đó rồi mới đặt ngày.",
    hoiDung: "Dừng cách ghi sổ mới?",
    hauQuaDung: "Đơn xác nhận sau lúc này ghi sổ theo cách cũ. Đơn đã xác nhận theo cách mới giữ nguyên cách mới.",
    daDat: (ngay: string) => `Đã đặt ngày bắt đầu ${ngay}.`,
    daDung: "Đã dừng cách ghi sổ mới.",
  },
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
  doiBenDatHoiTienKhach: "Đơn đang có hai số tiền của đối tác cũ. Xem lại cho đúng với đối tác mới rồi bấm «Lưu khách».",
  /** Cùng chỗ đó, với người đổi được đối tác mà không sửa được hai số (Bán hàng phụ trách). */
  doiBenDatChiGiu: "Bạn giữ hai số này được. Cần sửa thì nhờ người lập đơn, «Người phụ trách» hoặc Quản trị.",
  /** Phiếu công nợ khi có tiền mặt chờ Kế toán: số trên QR là số SAU KHI đã trừ khoản chờ (ADR-0287 mục 4). */
  soCanChuyen: "Số cần chuyển, đã trừ khoản đang chờ",
  chuyenDungSoNay: "Chuyển đúng số này (cũng là số trên mã QR), không chuyển theo «Công nợ còn lại».",
  khongCanChuyen: "Chưa cần chuyển thêm: khoản đang chờ Kế toán xác nhận đã đủ số còn nợ.",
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
  suaTienKhachKhongQuyen: "Chỉ người lập đơn, Bán hàng đang là «Người phụ trách» của đơn, Quản trị hoặc Quản trị hệ thống mới sửa được số tiền khách đã trả. Nếu bạn là «Bán hàng phụ trách», hãy nhờ một trong những người đó.",
  /** Người duyệt bấm «Còn vé» mà số nhờ thu hộ không hợp lệ: người duyệt không sửa được số, nói như câu số khai (`CAU_VUOT_TONG_NGUOI_XET`). */
  thuHoNguoiXetVuot: "Số nhờ thu hộ lớn hơn phần khách còn phải trả cho Tour Đảo. Hãy trả đơn để người lập sửa số đó, rồi xác nhận lại.",
  thuHoNguoiXetKhongAp: "Đơn này không nhờ Tour Đảo thu hộ được. Hãy trả đơn để người lập đưa số nhờ thu hộ về 0, rồi xác nhận lại.",
  /** 409 ở mọi cửa xác nhận: đơn «Trả lúc check-in» chưa ai xem số nhờ thu hộ (lời chủ 25/12/2026). Người bấm là người lập / là người khác / là người duyệt. `ten` = tên người lập. */
  thuHoChuaXem: "Đơn «Trả lúc check-in» này chưa có ai xem số nhờ Tour Đảo thu hộ. Mở form sửa đơn, xem số ở ô «Nhờ Tour Đảo thu hộ lúc check-in» rồi lưu, sau đó xác nhận lại.",
  thuHoChuaXemNho: (ten: string) => `Đơn «Trả lúc check-in» này chưa có ai xem số nhờ Tour Đảo thu hộ. Nhờ người lập đơn${ten ? ` (${ten})` : ""} mở form sửa đơn, xem số đó rồi lưu, sau đó xác nhận lại.`,
  thuHoChuaXemNguoiXet: (ten: string | null) => `Đơn «Trả lúc check-in» này chưa có ai xem số nhờ Tour Đảo thu hộ. Hãy trả đơn để người lập${ten ? ` (${ten})` : ""} mở form sửa đơn, xem số đó, lưu rồi gửi lại.`,
  suaTienKhachThieu: "Nhập số tiền cần sửa.",
  /** Trên form, bấm Lưu mà hai ô vẫn như đang lưu. */
  suaTienKhachChuaDoi: "Bạn chưa đổi số nào nên chưa có gì để lưu.",
  suaTienKhachChuaDocTien: "Chưa đọc được số tiền của đơn. Tải lại rồi thử lại.",
  /** L4 — dòng của hướng dẫn viên khi có nhờ thu hộ nhưng khách đã trả đủ phần Tour Đảo bằng đường khác (người lập nâng số khách đã trả, hoặc bớt khách): không gọi là «đã thu hộ đủ». */
  khongCanThuNua: "Khách không còn phải trả thêm ở đơn này",
  /** Cùng chỗ, khi số cần thu bằng 0; số đã được Kế toán xác nhận; câu trên form «Nhập khoản thu» và dưới nút của nó khi không còn gì phải thu. */
  khongThuThem: "Không cần thu thêm của khách.",
  daThuDaXacNhan: (so: string) => `Đã thu, Kế toán đã xác nhận: ${so}`,
  chiGhiKhiDuaThem: "Chỉ ghi khi khách thật sự đưa thêm tiền mặt.",
  /** Vế sau của câu «Hai số đã trả cộng lại vượt tổng … ₫:» (khách trả dư). */
  duKhongHoan: "Tour Đảo không phải hoàn, đối tác và khách tự thu xếp.",
  duHoanHet: (hoan: string) => `Tour Đảo phải hoàn ${hoan}, chờ Kế toán hoàn.`,
  duHoanMotPhan: (hoan: string, con: string) => `Tour Đảo phải hoàn ${hoan} (chờ Kế toán hoàn), ${con} còn lại đối tác và khách tự thu xếp.`,
  /** L4b — trang đơn: tên nhóm tiền của khách trong thẻ «Thanh toán»; câu trên form «Sửa tiền khách đã trả»; câu báo xong; câu khi chưa đọc được số. */
  tenNhomTienKhach: "Tiền của khách",
  huongDanSuaTienKhach: "Số khách đã trả đối tác in trên giấy gửi khách, không vào sổ công nợ.",
  baoDaSuaTienKhach: "Đã sửa tiền khách đã trả.",
  chuaTaiTienKhach: "Chưa tải được tiền của khách. Tải lại đơn rồi thử lại.",
  /** L4b — form lập đơn: câu dưới ô số nhờ thu hộ; câu báo khi bỏ «Trả lúc check-in»; câu dưới ô khách đặt cọc cho đối tác ở đơn theo cách ghi sổ mới (tài khoản Đối tác). */
  goiYThuHo: "Tiền mặt hướng dẫn viên sẽ thu của khách khi check-in. Đã điền sẵn số khách còn thiếu, bạn sửa được. Ghi 0 nếu không nhờ thu.",
  thuHoVeKhong: "Bạn đã bỏ «Trả lúc check-in» nên Tour Đảo không thu hộ nữa (số về 0 ₫).",
  goiYKhachDatCoc: "Số tiền bạn đã nhận của khách, in trên giấy gửi khách. Số này không vào sổ và không làm giảm số bạn nợ Tour Đảo.",
  /** L4 — thông báo huỷ, chỉ in khi khách đã trả Tour Đảo: câu chính sách nói rõ là khoản đã trả Tour Đảo (ADR-0284 Đ8 mục 3), và câu khi lý do huỷ chưa kết luận. */
  huyKhongHoan: "Theo chính sách của Tour Đảo, khoản đã trả cho Tour Đảo không được hoàn lại khi khách huỷ.",
  huyChuaKetLuan: "Tour Đảo sẽ liên hệ quý khách về khoản đã trả cho Tour Đảo.",
  // ---- Lát L5: bước chốt và khoản nộp vượt ----
  /** Bước chốt bị giữ vì còn phải thu hộ của khách (ADR-0283 Đ6 «Siết hai»; ADR-0284 Đ6 mục 6). */
  chotConThuHo: (so: string) => `Còn ${so} tiền mặt phải thu hộ của khách — hướng dẫn viên thu rồi báo thu, hoặc người lập đơn sửa số nhờ thu hộ, rồi mới bấm Xác nhận đối tác đã trả đủ được.`,
  /** Bước chốt bị giữ vì còn khoản thu chưa vào «Đã thu» (ADR-0283 Đ6 «Siết một»). */
  chotConKhoanChuaTinh: (so: string) => `Còn ${so} tiền khách đã trả mà người đang cầm chưa nộp về Công ty — ghi người đó nộp tiền rồi mới bấm Xác nhận đối tác đã trả đủ được.`,
  /** Bước chốt bị giữ vì sổ của đơn có khoản điều chỉnh ngoài Phiếu công nợ: chốt lúc này thì số nợ nhảy. */
  chotSoLech: (so: string) => `Sổ của đơn lệch Phiếu công nợ ${so} vì có khoản điều chỉnh riêng — Kế toán điều chỉnh lại rồi mới bấm Xác nhận đối tác đã trả đủ được.`,
  /** Kế toán xác nhận khoản nộp hoặc tiền mặt làm Tour Đảo nhận dư (lời chủ 25/12/2026): hiện trước khi bấm; cũng là câu 409 khi gửi lên mà chưa kèm số vượt. */
  nopVuotCongNo: (so: string) => `Khoản này vượt số đối tác còn nợ ${so}. Xác nhận thì Tour Đảo nợ lại đối tác ${so}; trả lại được sau khi đơn qua bước «Đối tác đã trả đủ».`,
  /** Cùng chỗ, khi Tour Đảo đang nợ lại đối tác sẵn. */
  nopVuotThem: (dangNo: string, them: string, tong: string) => `Tour Đảo đang nợ lại đối tác ${dangNo}. Xác nhận khoản này thì nợ thêm ${them}, tổng cộng nợ lại ${tong}; trả lại được sau khi đơn qua bước «Đối tác đã trả đủ».`,
  /** Nối sau hai câu trên khi máy chủ từ chối vì số người bấm đã thấy khác số lúc này. */
  nopVuotTaiLai: "Tải lại để xem đúng số rồi xác nhận lại.",
} as const;
