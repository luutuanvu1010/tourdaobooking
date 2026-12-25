# Bảng chốt chữ — ADR-0283, ADR-0284, ADR-0287 (lát L8, 25/12/2026)

> **ĐÃ ÁP VÀO MÃ** 25/12/2026 sau khi ghép L5, L6, L8. Chữ nằm ở `src/shared/so-luong-a-chu.ts` (trước đó là `so-luong-a-chu-tam.ts`); hằng bỏ chữ `TAM` trong tên. Đổi câu thì sửa cả bảng này.
> Lời chủ 25/12/2026: «từ giờ hãy chọn luôn phương án khuyến nghị mà không cần hỏi». Người soạn chọn theo đó, báo chủ sau; chủ đổi câu nào thì sửa câu đó.
> «Câu tạm» = câu trước khi áp. `{…}` = chỗ máy điền. «giữ» = câu chọn đúng bằng câu tạm.

## 1. Tên thống nhất

| Khái niệm | Tên chọn | Dùng ở đâu | Tên thôi dùng ở đơn cách mới |
|---|---|---|---|
| Số khách đã trả phía đối tác | **Đối tác đã thu của khách** (ADR-0284 Đ11) | trang đơn, form «Sửa tiền khách đã trả», bảng đổi đối tác, lịch sử đơn, mọi câu báo của văn phòng và đối tác | «Khách đã trả đối tác», «số tiền khách đã trả đối tác», «Khách đã trả bạn» |
| Cùng số đó, giấy gửi khách | **Đã trả cho nơi bán** (ADR-0284 Đ11) | biên nhận, thông báo huỷ | giữ, không đổi |
| Số nhờ thu hộ | **Nhờ Tour Đảo thu hộ lúc check-in** (ADR-0284 Đ11); trong câu gọi «số nhờ thu hộ» | form đơn, trang đơn, câu báo | — |
| Tiền nhân viên báo thu | **Đã báo thu, chờ Kế toán xác nhận** (lời chủ, ADR-0287) | trang đơn, «Việc của tôi» | giữ nguyên văn |
| Hai cách ghi sổ | **cách ghi sổ mới**, **cách cũ** | cài đặt, câu báo, nhật ký, Hướng dẫn | «luật mới», «đơn dấu 1», «sổ chỉ ghi luồng A» |

**Chỗ chưa thống nhất được, giữ hiện trạng:** ở màn Tạo đơn, ô nhập số này còn hai nhãn «Khách đặt cọc cho đối tác» (đối tác lập) và «Khách thanh toán trước» (văn phòng lập). ADR-0284 Đ4 mục 1 đã duyệt ghi «hai tên đang có», nên đổi nhãn ô cần một lời của chủ. Tạm nối hai tên bằng câu dưới ô (mục 7, dòng `goiYKhachDatCoc` và `GOI_Y_TRA_TRUOC`). Nếu chủ đồng ý: đổi cả hai nhãn thành «Đối tác đã thu của khách», chỉ ở đơn cách mới.

## 2. Nhật ký và nút

| Hằng | Chỗ hiện | Câu tạm | Câu chọn | Vì sao đổi |
|---|---|---|---|---|
| `NHAN_NHAT_KY_DAT_MOC` | Nhật ký | Đặt ngày bắt đầu sổ chỉ ghi đối tác với Tour Đảo | Đặt ngày bắt đầu cách ghi sổ mới | một tên cho cách ghi sổ |
| `NHAN_NHAT_KY_XAC_NHAN_TIEN_MAT` | Nhật ký, lịch sử đơn | Xác nhận nhân viên đã thu tiền mặt | Xác nhận nhân viên đã thu tiền | trùng tên nút |
| `NUT_XAC_NHAN_TIEN_MAT` | Trang đơn, nút của Kế toán | Xác nhận nhân viên đã thu tiền | giữ | |
| `NUT_DAT_MOC` | Cài đặt lập đơn, nút | Đặt ngày bắt đầu | giữ | |
| `NUT_DUNG_MOC` | Cài đặt lập đơn, nút | Dừng cách ghi sổ mới | giữ | |
| `apDungTu` | Nhật ký, chi tiết | áp dụng từ {ngày} | giữ | |
| `dung` | Nhật ký, chi tiết | dừng, đơn xác nhận sau đó theo cách cũ | giữ | |

## 3. Khối đặt ngày bắt đầu (`manDatMoc`, trang «Cài đặt lập đơn», chỉ Quản trị hệ thống)

| Hằng | Chỗ hiện | Câu tạm | Câu chọn | Vì sao đổi |
|---|---|---|---|---|
| `tieuDe` | tên khối | Ngày bắt đầu cách ghi sổ mới | giữ | |
| `giaiThich` | dưới trạng thái | Từ ngày này, sổ công nợ chỉ ghi số đối tác phải trả Tour Đảo. Tiền khách đưa cho đối tác không ghi sổ, chỉ in trên giấy gửi khách. | Đơn của đối tác xác nhận từ ngày này: sổ chỉ ghi số đối tác phải trả Tour Đảo. Tiền khách đưa cho đối tác không vào sổ, chỉ in trên giấy gửi khách. Đơn đã xác nhận trước đó vẫn theo cách cũ. | nói rõ đơn nào đổi, đơn nào không |
| `canhBao` | dải vàng | Không lùi ngày được: chỉ chọn được hôm nay hoặc ngày sau. Đơn đã xác nhận theo cách mới thì không quay về cách cũ. | giữ | |
| `nhanChuaDat` | trạng thái | Chưa đặt ngày | giữ | |
| `cauChuaDat` | trạng thái | Mọi đơn vẫn ghi sổ theo cách cũ. | giữ | |
| `nhanSapAp` | trạng thái | Đã đặt ngày | giữ | |
| `cauSapAp` | trạng thái | Áp dụng từ {ngày}. Tới ngày đó, đơn vẫn ghi sổ theo cách cũ. | Áp dụng từ {ngày}. Trước ngày đó, đơn vẫn ghi sổ theo cách cũ. | «tới ngày đó» dễ hiểu là gồm cả ngày đó |
| `nhanDangAp` | trạng thái | Đang áp dụng | giữ | |
| `cauDangAp` | trạng thái | Áp dụng từ {ngày}. | giữ | |
| `oNgay` | ô nhập | Ngày bắt đầu | giữ | |
| `chuaChonNgay` | báo lỗi | Chọn ngày bắt đầu. | giữ | |
| `hoiDat` | hộp hỏi lại | Bắt đầu cách ghi sổ mới từ {ngày}? | giữ | |
| `hauQuaDat` | hộp hỏi lại | Từ ngày này, mọi đơn của đối tác khi xác nhận ghi sổ theo cách mới và không quay về cách cũ được. Không lùi ngày được. | Đơn của đối tác xác nhận từ ngày này ghi sổ theo cách mới, không quay về cách cũ được. | dải vàng đã nói không lùi ngày |
| `hauQuaDatXaHon` | hộp hỏi lại, khi đang áp dụng | Cách ghi sổ mới đang áp dụng. Đặt ngày này thì đơn của đối tác xác nhận từ bây giờ tới trước ngày {ngày} quay về ghi sổ theo cách cũ. Từ ngày {ngày} mới theo cách mới trở lại. Đơn đã xác nhận theo cách mới giữ nguyên. | Cách ghi sổ mới đang áp dụng. Đặt lại ngày này thì đơn xác nhận từ bây giờ tới trước {ngày} ghi sổ theo cách cũ; từ {ngày} trở đi lại theo cách mới. Đơn đã xác nhận theo cách mới giữ nguyên. | ngắn hơn, cùng nghĩa |
| `chuaDungDuoc` | dải đỏ, hộp hỏi lại | Chưa dùng được lúc này: đơn theo cách ghi sổ mới chưa bấm «Xác nhận đối tác đã trả đủ» được. Chờ Nền tảng làm xong bước đó rồi mới đặt ngày. | Chưa đặt được lúc này: cách ghi sổ mới còn đang kiểm lần cuối. | L5, L6 đã ghép nên lý do cũ hết đúng; nút khoá, câu đứng ngay trên nút. XOÁ ở L9 cùng `KHOA_DAT_MOC` |
| `hoiDung` | hộp hỏi lại | Dừng cách ghi sổ mới? | giữ | |
| `hauQuaDung` | hộp hỏi lại | Đơn xác nhận sau lúc này ghi sổ theo cách cũ. Đơn đã xác nhận theo cách mới giữ nguyên cách mới. | giữ | |
| `daDat` | báo xong | Đã đặt ngày bắt đầu {ngày}. | giữ | |
| `daDung` | báo xong | Đã dừng cách ghi sổ mới. | giữ | |

## 4. Câu báo lỗi của khối ngày bắt đầu và lúc xác nhận đơn

| Hằng | Chỗ hiện | Câu tạm | Câu chọn | Vì sao đổi |
|---|---|---|---|---|
| `chiQuanTriHeThong` | gọi lệnh khi không có quyền | Chỉ Quản trị hệ thống được xem và đặt ngày bắt đầu này. | giữ | |
| `ngaySai` | báo lỗi | Ngày bắt đầu không hợp lệ. | giữ | |
| `ngayLui` | báo lỗi | Ngày bắt đầu không được trước hôm nay. | Ngày bắt đầu phải là hôm nay hoặc ngày sau. | nói điều làm được |
| `vuaDoi` | báo lỗi | Ngày bắt đầu vừa được người khác đổi — tải lại rồi thử lại. | Người khác vừa đổi ngày bắt đầu. Tải lại trang rồi thử lại. | câu ngắn |
| `chuaDocDuocMoc` | lúc xác nhận đơn | Chưa đọc được cài đặt sổ công nợ — thử lại sau ít phút. | Đơn chưa được xác nhận vì Nền tảng chưa đọc được cài đặt. Thử lại sau ít phút. | nói rõ đơn chưa đổi gì |

## 5. Đổi đối tác của đơn

| Hằng | Chỗ hiện | Câu tạm | Câu chọn | Vì sao đổi |
|---|---|---|---|---|
| `doiBenDatCanDoiTac` | báo lỗi | Đơn này ghi nợ cho đối tác nên chỉ đổi được sang một đối tác khác. | giữ | |
| `doiBenDatHoiTienKhach` | câu hỏi trong bảng | Đơn đang có hai số tiền của đối tác cũ. Xem lại cho đúng với đối tác mới rồi bấm «Lưu khách». | giữ | |
| `doiBenDatChiGiu` | cùng bảng, người không sửa được số | Bạn giữ hai số này được. Cần sửa thì nhờ người lập đơn, «Người phụ trách» hoặc Quản trị. | Bạn chỉ giữ nguyên được hai số này. Cần sửa thì nhờ người lập đơn, «Người phụ trách» hoặc Quản trị. | nói rõ «chỉ» |

## 6. Phiếu công nợ, Kế toán xác nhận tiền mặt

| Hằng | Chỗ hiện | Câu tạm | Câu chọn | Vì sao đổi |
|---|---|---|---|---|
| `soCanChuyen` | Phiếu công nợ | Số cần chuyển, đã trừ khoản đang chờ | Số cần chuyển | dòng ngay trên đã nói khoản đang chờ |
| `chuyenDungSoNay` | Phiếu công nợ | Chuyển đúng số này (cũng là số trên mã QR), không chuyển theo «Công nợ còn lại». | giữ | |
| `khongCanChuyen` | Phiếu công nợ | Chưa cần chuyển thêm: khoản đang chờ Kế toán xác nhận đã đủ số còn nợ. | Chưa cần chuyển thêm: khoản này đã đủ số còn nợ. | như trên |
| `cumTienMatCho` | dòng «Đang giữ đơn» | tiền mặt nhân viên đã thu | giữ | |
| `nhanTienMatCho` | hàng chờ của Kế toán | Tiền mặt {tên} đã thu | giữ | |
| `hoiXacNhanTienMat` | hỏi lại | Xác nhận {tên} đã thu của khách {số} tiền mặt? Nợ của đối tác giảm đúng số này, và {tên} giữ số tiền đó tới khi nộp về Công ty. | giữ | |
| `baoXacNhanTienMat` | báo xong | Đã xác nhận nhân viên thu {số} tiền mặt. | giữ | |
| `chiToiThuHoacTaiQuay` | báo lỗi khi ghi thu | Đơn này chỉ ghi được «Tôi thu» bằng tiền mặt, hoặc «Khách trả tại quầy». | giữ | |

## 7. Hai số của khách: form, trang đơn, câu báo

| Hằng | Chỗ hiện | Câu tạm | Câu chọn | Vì sao đổi |
|---|---|---|---|---|
| `khachDaTraVuot` | dưới ô | Số «Đối tác đã thu của khách» lớn hơn số khách còn phải trả. Nhập tối đa {số}. | Số «Đối tác đã thu của khách» tối đa {số} (tính cả số đang ghi). | ngắn; nói rõ số nhập là tổng, không phải phần thêm; giữ tên số vì câu còn hiện ở dải báo của form đơn, nơi có nhiều ô tiền |
| `thuHoVuot` | dưới ô | Số nhờ thu hộ lớn hơn phần khách còn phải trả cho Tour Đảo. Nhập tối đa {số}. | Số nhờ thu hộ tối đa {số} (tính cả số đang ghi). | như trên |
| `thuHoChiCheckin` | báo lỗi | Chỉ đơn «Trả lúc check-in» mới nhờ Tour Đảo thu hộ được. Đưa số nhờ thu hộ về 0 rồi lưu lại. | giữ | |
| `thuHoKenhTat` | báo lỗi | Đơn này khách trả tiền cho đối tác nên không nhờ Tour Đảo thu hộ được. Đưa số nhờ thu hộ về 0 rồi lưu lại. | giữ | |
| `thuHoKhongAp` | báo lỗi | Đơn này không nhờ Tour Đảo thu hộ được. Đưa số nhờ thu hộ về 0 rồi lưu lại. | giữ | |
| `thuHoSaiSo` | báo lỗi | Số nhờ thu hộ phải là số nguyên, không âm (đồng). | Số nhờ thu hộ không hợp lệ. Nhập số tiền bằng đồng, hoặc 0. | «số nguyên, không âm» là chữ toán |
| `suaTienKhachKhongAp` | báo lỗi, chỉ gặp ở đơn cách cũ | Đơn này không sửa được số tiền khách đã trả. | Đơn này ghi sổ theo cách cũ nên không sửa được số «Đối tác đã thu của khách» ở đây. | nói lý do, dùng một tên |
| `suaTienKhachNhap` | báo lỗi | Đơn còn nháp: sửa hai số này ở form đơn. | Đơn còn nháp: bấm «Sửa» để sửa hai số này trong đơn. | chỉ đúng nút |
| `suaTienKhachXong` | báo lỗi | Đơn đã hoàn thành, không sửa được số tiền khách đã trả. | Đơn đã «Hoàn thành» nên không sửa được hai số này nữa. | gồm cả hai số |
| `thuHoDaChot` | báo lỗi | Đơn đã tới bước «Đối tác đã trả đủ», không sửa được số nhờ thu hộ. | giữ | |
| `suaTienKhachKhongQuyen` | báo lỗi | Chỉ người lập đơn, Bán hàng đang là «Người phụ trách» của đơn, Quản trị hoặc Quản trị hệ thống mới sửa được số tiền khách đã trả. Nếu bạn là «Bán hàng phụ trách», hãy nhờ một trong những người đó. | Chỉ người lập đơn, «Người phụ trách» của đơn (Bán hàng), Quản trị hoặc Quản trị hệ thống sửa được hai số này. «Bán hàng phụ trách» thì nhờ một trong những người đó. | ngắn hơn, giữ đủ người |
| `thuHoNguoiXetVuot` | người duyệt bấm «Còn vé, xác nhận đơn» | Số nhờ thu hộ lớn hơn phần khách còn phải trả cho Tour Đảo. Hãy trả đơn để người lập sửa số đó, rồi xác nhận lại. | giữ | |
| `thuHoNguoiXetKhongAp` | như trên | Đơn này không nhờ Tour Đảo thu hộ được. Hãy trả đơn để người lập đưa số nhờ thu hộ về 0, rồi xác nhận lại. | giữ | |
| `thuHoChuaXem` | xác nhận nháp soạn trước ngày bắt đầu, người bấm là người lập | Đơn «Trả lúc check-in» này chưa có ai xem số nhờ Tour Đảo thu hộ. Mở form sửa đơn, xem số ở ô «Nhờ Tour Đảo thu hộ lúc check-in» rồi lưu, sau đó xác nhận lại. | Đơn «Trả lúc check-in» này chưa có ai xem số nhờ thu hộ. Bấm «Sửa», xem ô «Nhờ Tour Đảo thu hộ lúc check-in», lưu lại rồi xác nhận. | chỉ đúng nút, ngắn hơn |
| `thuHoChuaXemNho` | như trên, người bấm không phải người lập | Đơn «Trả lúc check-in» này chưa có ai xem số nhờ Tour Đảo thu hộ. Nhờ người lập đơn{ (tên)} mở form sửa đơn, xem số đó rồi lưu, sau đó xác nhận lại. | Đơn «Trả lúc check-in» này chưa có ai xem số nhờ thu hộ. Nhờ người lập đơn{ (tên)} bấm «Sửa», xem số đó và lưu lại, rồi xác nhận. | như trên |
| `thuHoChuaXemNguoiXet` | như trên, người duyệt | Đơn «Trả lúc check-in» này chưa có ai xem số nhờ Tour Đảo thu hộ. Hãy trả đơn để người lập{ (tên)} mở form sửa đơn, xem số đó, lưu rồi gửi lại. | Đơn «Trả lúc check-in» này chưa có ai xem số nhờ thu hộ. Hãy trả đơn để người lập{ (tên)} xem số đó, lưu rồi gửi lại. | ngắn hơn; bài kiểm đòi cụm «trả đơn để người lập (tên)», câu này vẫn có |
| `suaTienKhachThieu` | báo lỗi | Nhập số tiền cần sửa. | giữ | |
| `suaTienKhachChuaDoi` | form | Bạn chưa đổi số nào nên chưa có gì để lưu. | giữ | |
| `suaTienKhachChuaDocTien` | báo lỗi | Chưa đọc được số tiền của đơn. Tải lại rồi thử lại. | giữ | |
| `tenNhomTienKhach` | trang đơn, tên nhóm | Tiền của khách | giữ | |
| `huongDanSuaTienKhach` | trên form sửa | Số khách đã trả đối tác in trên giấy gửi khách, không vào sổ công nợ. | Số «Đối tác đã thu của khách» chỉ in trên giấy gửi khách, không làm giảm số đối tác nợ Tour Đảo. | một tên; nói hệ quả thay cho «sổ công nợ» |
| `baoDaSuaTienKhach` | báo xong | Đã sửa tiền khách đã trả. | giữ | |
| `chuaTaiTienKhach` | trang đơn, «Việc của tôi» | Chưa tải được tiền của khách. Tải lại đơn rồi thử lại. | Chưa tải được tiền của khách. Tải lại trang rồi xem lại. | hiện ở cả «Việc của tôi», không chỉ trang đơn |
| `goiYThuHo` | form đơn, dưới ô nhờ thu hộ | Tiền mặt hướng dẫn viên sẽ thu của khách khi check-in. Đã điền sẵn số khách còn thiếu, bạn sửa được. Ghi 0 nếu không nhờ thu. | Tiền mặt hướng dẫn viên sẽ thu của khách lúc check-in. Đã điền sẵn số khách còn phải trả Tour Đảo, bạn sửa được. Ghi 0 nếu không nhờ thu. | số điền sẵn không gồm phần trả tại quầy |
| `thuHoVeKhong` | form đơn, bỏ «Trả lúc check-in» | Bạn đã bỏ «Trả lúc check-in» nên Tour Đảo không thu hộ nữa (số về 0 ₫). | giữ | |
| `goiYKhachDatCoc` | form của đối tác, dưới ô | Số tiền bạn đã nhận của khách, in trên giấy gửi khách. Số này không vào sổ và không làm giảm số bạn nợ Tour Đảo. | Số tiền bạn đã nhận của khách, in trên giấy gửi khách. Số này không làm giảm số bạn nợ Tour Đảo. Ở trang đơn, số này tên là «Đối tác đã thu của khách». | nối tên ô với tên ở trang đơn |

| `xemSoThuHo` (mới) | form đơn, bấm Lưu khi chưa thấy số máy điền | — | Chưa lưu: xem số ở ô «Nhờ Tour Đảo thu hộ lúc check-in» đã đúng chưa, rồi bấm lần nữa. | nói đơn chưa đổi, nói đúng một việc phải làm |

Hằng mới `goiYKhachTraTruoc`: `GOI_Y_TRA_TRUOC` (`src/shared/dat-coc-truoc.ts`, form văn phòng) hiện một câu cho cả hai cách. Ở đơn cách mới: «Số tiền khách đã trả trước cho đối tác, in trên giấy gửi khách. Số này không làm giảm số đối tác nợ Tour Đảo. Ở trang đơn, số này tên là «Đối tác đã thu của khách».» Đơn cách cũ giữ câu đang có.

## 8. Hướng dẫn viên, khách trả dư, thông báo huỷ

| Hằng | Chỗ hiện | Câu tạm | Câu chọn | Vì sao đổi |
|---|---|---|---|---|
| `khongCanThuNua` | trang đơn, «Việc của tôi» | Khách không còn phải trả thêm ở đơn này | giữ | |
| `khongThuThem` | như trên, form ghi thu | Không cần thu thêm của khách. | giữ | |
| `daThuDaXacNhan` | như trên | Đã thu, Kế toán đã xác nhận: {số} | giữ | |
| `chiGhiKhiDuaThem` | form ghi thu | Chỉ ghi khi khách thật sự đưa thêm tiền mặt. | giữ | |
| `duKhongHoan` | cảnh báo vượt, vế sau | Tour Đảo không phải hoàn, đối tác và khách tự thu xếp. | giữ | |
| `duHoanHet` | như trên | Tour Đảo phải hoàn {số}, chờ Kế toán hoàn. | giữ | |
| `duHoanMotPhan` | như trên | Tour Đảo phải hoàn {số} (chờ Kế toán hoàn), {số còn} còn lại đối tác và khách tự thu xếp. | giữ | |
| `huyKhongHoan` | thông báo huỷ gửi khách | Theo chính sách của Tour Đảo, khoản đã trả cho Tour Đảo không được hoàn lại khi khách huỷ. | giữ | |
| `huyChuaKetLuan` | thông báo huỷ gửi khách | Tour Đảo sẽ liên hệ quý khách về khoản đã trả cho Tour Đảo. | giữ | |
| `chuaChotDuoc` | bước chốt | Đơn theo cách ghi sổ mới chưa bấm «Xác nhận đối tác đã trả đủ» được. | XOÁ | L5 làm xong bước này |

## 9. Khối «Ô khách đặt cọc cho đối tác» ở trang cài đặt (Q9)

`web/o-dat-coc-cai-dat.ts`, hai câu dưới trạng thái. Câu đang có nói số này luôn «thành khoản thu», sai với đơn cách mới.

| Lúc | Câu đang có | Câu chọn |
|---|---|---|
| Đang bật | Đối tác ghi được tiền cọc khi tạo đơn. Đơn xác nhận thì số đó thành khoản thu tiền mặt do đối tác giữ. | Đối tác ghi được tiền khách đã đưa cho họ. Đơn theo cách ghi sổ mới: số này chỉ in trên giấy gửi khách, không vào sổ. Đơn theo cách cũ: khi xác nhận, số này thành khoản thu tiền mặt do đối tác giữ. |
| Đang tắt | Đối tác không ghi được tiền cọc mới. Đơn nháp đã ghi trước đó vẫn giữ số và vẫn thành khoản thu khi xác nhận. | Đối tác không ghi thêm được, chỉ hạ được số đã ghi. Đơn nháp đã ghi trước đó vẫn giữ số. Khi xác nhận theo cách cũ, số này thành khoản thu; theo cách ghi sổ mới thì chỉ in trên giấy gửi khách. |

## 10. Chữ của L5 (đọc bản đang soạn, chưa lưu, tối 25/12/2026; đối lại khi ghép)

| Hằng | Chỗ hiện | Câu tạm | Câu chọn | Vì sao đổi |
|---|---|---|---|---|
| `chotConThuHo` | dòng «Đang giữ đơn» | Còn {số} tiền mặt phải thu hộ của khách — hướng dẫn viên thu rồi báo thu, hoặc người lập đơn sửa số nhờ thu hộ, rồi mới bấm Xác nhận đối tác đã trả đủ được. | Còn {số} tiền mặt phải thu hộ của khách — chờ hướng dẫn viên thu, hoặc người lập đơn sửa số nhờ thu hộ. | dòng này vốn đã nói đang giữ bước nào; cùng khuôn «… — chờ …» |
| `chotConKhoanChuaTinh` | như trên | Còn {số} tiền khách đã trả mà người đang cầm chưa nộp về Công ty — ghi người đó nộp tiền rồi mới bấm Xác nhận đối tác đã trả đủ được. | Còn {số} tiền của khách mà người đang cầm chưa nộp về Công ty — chờ người đó nộp, Kế toán ghi đã nộp. | như trên |
| `chotSoLech` | như trên | Sổ của đơn lệch Phiếu công nợ {số} vì có khoản điều chỉnh riêng — Kế toán điều chỉnh lại rồi mới bấm Xác nhận đối tác đã trả đủ được. | Sổ của đơn lệch Phiếu công nợ {số} vì có khoản điều chỉnh riêng — chờ Kế toán điều chỉnh lại. | như trên |
| `nopVuotCongNo` | Kế toán xác nhận khoản làm Tour Đảo nhận dư | Khoản này vượt số đối tác còn nợ {số}. Xác nhận thì Tour Đảo nợ lại đối tác {số}; trả lại được sau khi đơn qua bước «Đối tác đã trả đủ». | giữ | |
| `nopVuotThem` | như trên, khi Tour Đảo đang nợ lại đối tác sẵn | Tour Đảo đang nợ lại đối tác {số}. Xác nhận khoản này thì nợ thêm {số}, tổng cộng nợ lại {số}; trả lại được sau khi đơn qua bước «Đối tác đã trả đủ». | giữ | |
| `nopVuotTaiLai` | nối sau hai câu trên, khi máy chủ từ chối vì số đã đổi | Tải lại để xem đúng số rồi xác nhận lại. | giữ | |

## 11. Chữ của L6

| Hằng | Chỗ hiện | Câu tạm | Câu chọn | Vì sao đổi |
|---|---|---|---|---|
| `sauChotSuaKhoanThu` | sửa, ghi bù khoản thu sau chốt | Đơn đã tới bước «Đối tác đã trả đủ» nên không sửa khoản thu được nữa. Số đối tác phải trả hoặc số đã thu hộ bị sai thì gửi yêu cầu điều chỉnh để người thứ hai duyệt. | Đơn đã tới bước «Đối tác đã trả đủ» nên không sửa được khoản thu nữa. Số phải trả hoặc số đã thu hộ bị sai thì gửi yêu cầu điều chỉnh để người thứ hai duyệt. | gọn |
| `sauChotHoanKhach` | hoàn tiền cho khách sau chốt | … Tour Đảo trả lại tiền thì trả cho đối tác, đối tác và khách tự thu xếp. | … Tour Đảo trả lại thì trả cho đối tác; đối tác và khách tự thu xếp. | gọn |
| `dieuChinhQuaSoDaGhi` | yêu cầu điều chỉnh | Giảm quá số đang ghi ở dòng «{tên}» của đơn ({số}). Nhập tối đa số đó. | Dòng «{tên}» của đơn đang ghi {số}. Chỉ giảm được tối đa số đó. | nói số trước |
| `chuyenCocDonCoTienKhach` | duyệt, ghi chuyển tiền sang đơn mới | Đơn nhận đã ghi số khách trả cho đối tác. Chuyển thêm dễ tính hai lần cùng một số tiền. Hỏi lại đối tác: nếu đúng là cùng số tiền thì nhờ người lập đơn sửa số «Đối tác đã thu của khách» trên đơn nhận trước, rồi chuyển. | Đơn nhận đang ghi số «Đối tác đã thu của khách». Chuyển thêm dễ tính hai lần cùng một số tiền. Hỏi lại đối tác: đúng là cùng số tiền thì nhờ người lập đơn sửa số đó trước, rồi chuyển. | một tên |
| `chuyenCocChuaDocTienKhach` | như trên | Chưa đọc được số khách đã trả đối tác của đơn nhận. Thử lại sau ít phút. | Chưa đọc được số «Đối tác đã thu của khách» của đơn nhận. Thử lại sau ít phút. | một tên |

Giữ câu tạm: `dieuChinhChiDonMoi`, `dieuChinhSaiBen`, `gopCanDoiTac`, `hoanThuocPhan`, `hoanPhanTourDao`, `hoanPhanQuay`, `hoanChonPhan`, `hoanPhanSai`, `hoanPhanQuayVuot`, `hoanPhanTourDaoVuot`, `hoanPhanKhongAp`, `oSoChungTu`, `chungTuQuaDai`, `hoiCongTyTra`, `congTyTraQuaTran`, `daGhiCongTyTra`.

## 12. Lượt sửa giao diện cuối (26/12/2026)

| Hằng | Chỗ hiện | Câu chọn | Vì sao |
|---|---|---|---|
| `duKhongHoan`, `duHoanHet`, `duHoanMotPhan` | cảnh báo khách trả dư | thêm «cho khách» sau «hoàn» (thay câu ở mục 8) | ngay dưới có số Tour Đảo nợ lại đối tác |
| `duDaChot` | cùng chỗ, đơn đã chốt | Tour Đảo trả lại thì trả cho đối tác, đối tác và khách tự thu xếp. | sau bước chốt không còn lệnh hoàn cho khách |
| `NHAN_NO_LAI_DOI_TAC` | trang đơn, Phiếu công nợ | Tour Đảo nợ lại đối tác | một tên, chữ ADR-0283 Đ6 |
| `cauSauHoanKhach` | dưới số trên | Số này gồm cả {số} phải hoàn cho khách. Hoàn cho khách xong thì Tour Đảo còn nợ lại đối tác {số}. | số nợ lại đã gồm khoản hoàn khách |
| `chotConKhoanNop` | dòng «Đang giữ đơn» | Còn khoản đối tác nộp {số} đang chờ Kế toán — Kế toán xác nhận hoặc từ chối khoản đó trước. | lý do giữ mới |
| `hoiXacNhanTienMatVuot` | câu hỏi lại của Kế toán | Xác nhận {tên} đã thu của khách {số} tiền mặt? Đối tác đã hết nợ (hoặc: Đối tác chỉ còn nợ {số}) nên xác nhận xong Tour Đảo nợ lại đối tác {số}. {tên} giữ tiền tới khi nộp về Công ty. | thay hai câu ghép dài, câu cũ nói «nợ giảm» khi đã hết nợ |
| `NHAN_HOAN_QUA_DA_THU` | Phiếu công nợ | Tour Đảo hoàn cho khách nhiều hơn đã thu | thay «Đã thu» âm |
| `cauSoDuRong` | cuối trang một bên, Sổ công nợ | Bù trừ các số trên, không tính nộp trước: {tên} nợ Công ty {số}. ✓ Khớp với sổ | nói ai nợ ai |
| `cauODatCoc` | khối «Ô khách đặt cọc cho đối tác» | chưa đặt ngày: đúng câu bản 3.119; đã đặt ngày: câu ở mục 9 | chưa bật thì không đổi chữ của ai |

## 13. Còn lại cho L9

Xoá `chuaDungDuoc` và mở khoá nút (`KHOA_DAT_MOC` ở `web/moc-so-cai-dat.ts`). Ba nút và hai khái niệm trước đây `cho-chon` ở bảng tham chiếu nay `da-chot`, nguồn là lời chủ ở đầu tệp.
