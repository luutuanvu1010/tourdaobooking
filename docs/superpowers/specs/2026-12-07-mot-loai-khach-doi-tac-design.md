# Một loại khách là đối tác: lập đơn, hoa hồng, phí đưa đón (phần một)

- **Ngày:** 2026-12-07. **Trạng thái:** chủ dự án đã duyệt ngày 7/12/2026, nguyên văn «1-a, 2-a, duyệt, lập kế hoạch đi» (câu 1 chọn A, câu 2 chọn A; chữ ở mục 7 chủ không chọn khác nên dùng phương án đứng đầu). Đã qua một lượt đọc soát độc lập ngày 7/12. Bảng việc thi công: `docs/superpowers/plans/2026-12-07-mot-loai-khach-danh-sach-viec.md`. Bản này đóng băng từ đây; điều gì đổi về sau thì ghi ở ADR của từng bản phát hành, không sửa lại ở đây.
- **Nhánh:** `claude/simplify-registration-flow-0a004a`. **Loại:** việc lớn (dữ liệu, quyền, tiền) nên cần ADR do chủ duyệt và người kiểm độc lập sau thi công.
- **Phạm vi:** phần một trong ba phần của yêu cầu ngày 7/12/2026 (ý 3, 5, 6). Phần hai (đăng ký, ý 1 và 2) và phần ba (Region, ý 4) viết sau, mỗi phần một bản riêng.
- **Hai nửa:** mục 1 đến 7 là trang cho chủ dự án (lời thường). Mục 8 trở đi là phần cho người thi công (có tên tệp, số dòng).

---

## 1. Bạn muốn gì và đã chốt gì

Lời chủ dự án ngày 7/12/2026, nguyên văn:

- Ý 3: «Bỏ việc phân ra làm khách lẻ và khách đối tác, chỉ còn khách đối tác (nền tảng chỉ phục vụ 01 loại khách là đối tác), kể cả khách lẻ vẫn là 1 cấp đối tác (ở màn tạo đơn chỉ còn mặc định là 01 loại khách đối tác - tức người của công ty chủ quản đặt giùm đối tác), đồng thời rà lại việc điền tự động tên và số điện thoại của đối tác sau khi đối tác được chọn (trong trường hợp tạo đơn giùm đối tác).»
- Ý 5: «Cho hiện hoa hồng đại lý ở màn đặt đơn, trước khi đơn được khởi tạo thành công, đối với màn của đối tác nói chung.»
- Ý 6: «Phí vận chuyển trong phân hệ vận chuyển được cộng vào giá của đại lý trả cho công ty Tour đảo, không thể hiện trên hóa đơn bán lẻ của đối tác với khách hàng.»

Ba điều chủ đã chốt trong cùng phiên:

1. Người chưa là đối tác gọi tới văn phòng thì nhân viên tạo luôn người đó thành đối tác cấp 6 ngay trên màn Tạo đơn, chỉ cần tên và số điện thoại, và đơn đứng tên họ (trả lời «1- theo khuyến nghị»).
2. Phí đưa đón chỉ đối tác trả cho Công ty. Giấy gửi khách chỉ có giá bán lẻ, tổng không gồm phí; đối tác tự quyết có thu lại của khách hay không (trả lời «2-a»).
3. Làm theo Cách 1: một bộ luật đối tác cho mọi đơn, và bù chỗ còn thiếu cho đối tác chưa có tài khoản (trả lời «cách 1, viết thiết kế đi»).

## 2. Làm xong thì Nền tảng chạy thế nào

1. **Mọi đơn có một đối tác đứng tên.** Không còn đơn «khách lẻ». Người mua lần đầu được nhân viên thêm thành đối tác ngay lúc lập đơn. Họ mang một loại đối tác dành riêng cho người mua mới và hưởng cấp mà Công ty gán cho loại đó (bạn định là cấp 6).
2. **Màn Tạo đơn của văn phòng chỉ còn một ô «Đối tác».** Chọn hoặc thêm đối tác xong thì tên và số điện thoại của đối tác tự hiện vào hai ô khách đi tour, nhân viên sửa được khi người đi là người khác.
3. **Phí đưa đón nằm ở phía đối tác.** Biên nhận và ảnh xác nhận gửi khách không có dòng phí và tổng không gồm phí. Phí nằm trong số đối tác trả Công ty.
4. **Đối tác thấy hoa hồng trước khi gửi đơn.** Ngay trên màn đặt đơn của đối tác có bốn con số: tổng giá bán lẻ, hoa hồng, phí đưa đón, và số phải trả Công ty.
5. **Đối tác chưa có tài khoản vẫn chuyển khoản được.** Nhân viên lập đơn gửi cho họ «Phiếu công nợ với Tour Đảo» có mã QR, rồi ghi thay họ là đã chuyển tiền; Kế toán xác nhận như thường.

## 3. Một ví dụ bằng số

Đơn có dịch vụ 1.000.000 đồng, hoa hồng của đối tác 100.000 đồng, phí đưa đón 50.000 đồng, không giảm giá.

| Ở đâu | Hôm nay | Sau khi làm |
|---|---|---|
| Biên nhận gửi khách | Tổng 1.050.000, có dòng «Phí đưa đón» | Tổng 1.000.000, không có dòng phí |
| Phiếu công nợ với Tour Đảo | 950.000 | 950.000 (không đổi) |
| Khối hoa hồng đối tác thấy | Giá đại lý 900.000 (lệch với phiếu công nợ) | Thêm hai dòng: Phí đưa đón 50.000, số trả Công ty 950.000 |
| Màn đặt đơn của đối tác, trước khi gửi | Chỉ thấy giá bán lẻ | Thấy 1.000.000, 100.000, 50.000 và 950.000, kèm chữ «Dự kiến» |

Khách trả đối tác 1.000.000, đối tác chuyển Công ty 950.000 thì đơn hết nợ.

## 4. Năm điều đổi trong việc hằng ngày

Đây là các luật bạn đã duyệt cho đơn đối tác. Từ nay chúng áp cho mọi đơn.

1. Công ty chỉ thu hộ tiền mặt, biên nhận không có mã QR. Đối tác chuyển khoản theo «Phiếu công nợ với Tour Đảo».
2. Vé của Tour Đảo không tự mở lúc xác nhận nữa, trừ đơn «Trả sau». Với đơn văn phòng lập, vé mở khi sổ ghi khách đã trả đủ, như đơn «Qua đối tác» hôm nay.
3. Giảm giá không vượt hoa hồng của đơn. Cấp nào có hoa hồng 0 đồng thì văn phòng không giảm giá được cho đối tác ở cấp đó; cần giảm riêng một đơn thì Kế toán ghi mức tay như hôm nay.
4. Cấp gán cho người mua mới phải có mức hoa hồng cho mọi dịch vụ, 0 đồng cũng là một mức. Thiếu mức thì đơn kẹt ở bước «Khách đã trả đủ». Việc này Kế toán làm một lần trước ngày phát hành.
5. Dịch vụ nào đang có dấu «Trả sau theo dịch vụ» thì người mua mới cũng được nhận vé trước và trả tiền trong hạn, như mọi đối tác.

## 5. Điều cần bạn quyết

**Hai câu đã có trả lời (chủ dự án, 7/12/2026): câu 1 chọn A, câu 2 chọn A.** Phần thiết kế bên dưới viết theo đúng hai phương án đó; các phương án còn lại giữ ở đây làm hồ sơ.

- **Câu 1. Khách chỉ có số điện thoại nước ngoài thì đơn đứng tên ai?** Hôm nay hồ sơ chỉ nhận số Việt Nam, nên đơn của khách này được lưu không gắn hồ sơ. Luật mới bắt mọi đơn có đối tác đứng tên nên phải chọn một lối.
  - A (khuyến nghị): hồ sơ nhận cả số nước ngoài (dạng +mã nước). Mỗi khách vẫn một hồ sơ, tra trùng theo số như số Việt Nam. Thêm việc cho bản phát hành thứ ba, và trả luôn món nợ «chuẩn hoá số quốc tế» đã ghi từ 3/10.
  - B: các đơn này đứng tên một hồ sơ đối tác dùng chung cho khách không có số Việt Nam. Làm nhanh, nhưng mọi khách đó chung một hồ sơ, chung một cấp.
- **Câu 2. Đơn do người của một tổ chức lập thay tổ chức thì ai thấy hoa hồng trước khi gửi?** Hôm nay người lập thay tổ chức không thấy khối hoa hồng của đơn đó, kể cả người quản lý. Công ty lữ hành đều thuộc diện này, nên giữ nguyên thì ý 5 không tới được họ.
  - A (khuyến nghị): người quản lý của tổ chức thấy, ở màn đặt đơn và ở trang đơn; thành viên không thấy. Khớp với việc người quản lý đã xem được phiếu công nợ của tổ chức.
  - B: cả người quản lý và thành viên đều thấy.
  - C: giữ như hôm nay, chỉ đối tác cá nhân thấy.

**Bốn quyết định sẽ soạn thành văn bản (ADR) để bạn duyệt**, mỗi bản phát hành một lượt, trước khi viết mã của bản đó:

1. **Bản 1, hiện hoa hồng trước khi gửi đơn.** Chỉ cần duyệt nếu câu 2 không chọn C, vì khi đó có thêm người được thấy hoa hồng.
2. **Bản 2, văn phòng làm thay đối tác chưa có tài khoản.** Nhân viên lập đơn hoặc đang phụ trách đơn được xem và gửi phiếu công nợ, được ghi thay là đối tác đã chuyển tiền.
3. **Bản 3, mọi đơn phải có đối tác đứng tên.** Gồm ba vế: người lập đơn thêm được đối tác mới thuộc loại dành cho người mua mới, kể cả ghi một hồ sơ cá nhân có sẵn thành đối tác; đơn nào là «đơn đối tác» được chụp lại lúc xác nhận để đơn cũ không đổi theo; hồ sơ nhận số nước ngoài (nếu câu 1 chọn A).
4. **Bản 4, phí đưa đón chỉ đối tác trả cho Công ty.** Phí ra khỏi tổng tiền của khách và mọi giấy gửi khách, có dòng riêng trên sổ nợ giữa đối tác với Công ty.

Hai lỗ an toàn đang mở mà việc này xây lên trên: chưa diễn tập khôi phục đủ (mã HC-5.19) và bút toán điều chỉnh chưa có người duyệt thứ hai (mã HC-4.2). Khi duyệt bản 2, 3, 4 bạn cần ghi thêm một câu cho phép, như các lần trước.

## 6. Điều AI tự quyết (bạn bác được)

1. **Người mua mới mang một loại đối tác riêng, không dùng «Cộng tác viên».** Điều này khác lời tôi nêu ngày 7/12. Lý do: nếu dùng «Cộng tác viên» thì mức hoa hồng và luật «không bán» mà Công ty đặt riêng cho cộng tác viên sẽ áp luôn cho người mua mới. Tên của loại mới ở mục 7.
2. Cấp của loại mới đặt bằng nút «Gán cho vai trò» đang có ở màn Cấp độ đại lý. Ô «Cấp cho đối tác tự đăng ký» để nguyên cho phần đăng ký.
3. Luật giảm giá giữ nguyên (không vượt hoa hồng của đơn). Đã nêu với chủ ngày 7/12, chủ không bác.
4. Không làm công tắc bật, tắt cho việc này. Luật mới có hiệu lực theo bản phát hành; muốn quay lại thì phát hành lại bản cũ.
5. Hồ sơ khách cũ không bị chuyển hàng loạt. Hồ sơ nào đứng tên một đơn mới thì lúc đó mới được ghi thêm là đối tác; các đơn cũ của hồ sơ đó giữ nguyên giấy, tiền, vé.
6. Nháp cũ chưa có đối tác thì phải chọn đối tác trước khi xác nhận.
7. Nhân viên Tour Đảo không đứng tên đơn như một đối tác, theo luật đã có rằng nhân viên nội bộ không hưởng hoa hồng.
8. Cổng mở vé của đơn văn phòng lập giữ như hôm nay, không siết thêm thành «chờ Kế toán xác nhận».
9. Việc ghi thay áp cho mọi đơn mà không tài khoản đối tác nào tự ghi được, gồm cả đơn đứng tên một tổ chức.
10. Thu tiền mặt giữ cách «thu hộ» hiện có; khách trả dư thì thành «dư chờ hoàn» như hôm nay.
11. Người không xem được hồ sơ (Thực tập) gõ trúng số của một hồ sơ không đứng tên đơn được thì chỉ nhận một câu chung, đơn lưu nháp chờ văn phòng gắn đối tác.
12. Thứ tự phát hành: hiện hoa hồng trước, rồi phần làm thay đối tác chưa có tài khoản, rồi màn Tạo đơn mới cùng luật «mọi đơn có đối tác», cuối cùng là phí đưa đón.

## 7. Chữ chờ bạn chọn

Mỗi dòng: phương án khuyến nghị đứng đầu. Bạn không chọn thì dùng phương án đầu.

| Chỗ dùng | Phương án |
|---|---|
| Tên loại đối tác dành cho người mua mới (hiện ở Danh bạ và màn Hoa hồng đối tác; đổi tên được về sau) | «Khách lẻ» · «Khách mua trực tiếp» · «Đối tác mới» |
| Dòng cuối của ô tìm đối tác | «＋ Thêm đối tác mới» · «＋ Đối tác chưa có trong Danh bạ» |
| Lối điền lại hai ô khách | «Điền lại theo đối tác» · «Lấy tên và số của đối tác» |
| Dòng tổng mới trong khối hoa hồng của đối tác | «Bạn trả Công ty» · «Số bạn trả Tour Đảo» |
| Cùng dòng đó ở khối văn phòng xem | «Đối tác trả Công ty» · «Số đối tác trả Tour Đảo» |
| Tên khối tính thử trên màn đặt đơn | «Hoa hồng của bạn (dự kiến)» · «Bạn được hưởng (dự kiến)» |
| Nút ghi thay của văn phòng | «Ghi đối tác đã chuyển tiền» · «Đã chuyển tiền (ghi thay)» |
| Dòng số khách đã trả, trong form ghi thay | «Khách đã trả đối tác» (theo khuôn «Khách đã trả bạn» đang có) |
| Câu khi lưu thiếu đối tác | «Chọn đối tác cho đơn.» |
| Câu khi xác nhận đơn chưa có đối tác | «Đơn chưa có đối tác. Chọn đối tác rồi xác nhận.» |
| Câu khi chọn hồ sơ nhân viên | «Hồ sơ này là nhân viên Tour Đảo nên không đứng tên đơn được. Chọn đối tác khác.» |
| Câu khi hồ sơ không được hưởng hoa hồng | «Hồ sơ này chưa được hưởng hoa hồng. Nhờ Quản trị gắn loại đối tác ở Danh bạ.» |
| Câu chung cho người không xem được hồ sơ | «Chưa gắn được đối tác cho số này. Văn phòng sẽ gắn.» |

---

# Phần cho người thi công

## 8. Mục tiêu, không làm, điều phải tránh

**Mục tiêu.** (a) Đơn mới nào cũng có bên đặt là một hồ sơ đang mang loại đối tác được hưởng hoa hồng; (b) màn Tạo đơn của văn phòng và bảng «Đổi khách» chỉ còn một lối chọn đối tác, có tự điền; (c) phí đưa đón là khoản bên đặt nợ Công ty, không nằm trong số khách cuối trả; (d) phía đối tác thấy hoa hồng dự kiến trước khi gửi đơn; (e) đối tác chưa có tài khoản thanh toán được bằng chuyển khoản qua nhân viên văn phòng.

**Không làm lần này.** Đăng ký tài khoản (phần hai). Region (phần ba). Tính thử hoa hồng cho văn phòng. Đổi cổng mở vé. Trả lại số Công ty nợ đối tác (số âm của công nợ) bằng đường mới. Chuyển hàng loạt hồ sơ vai `CUSTOMER`. Hoá đơn VAT. Viết lại phần thu tiền quanh một con số.

**Điều phải tránh** (làm được mà vẫn hỏng việc):
- Còn một lối nào đó sinh đơn mới không có bên đặt là đối tác rồi xác nhận được.
- Một hồ sơ được ghi thêm loại đối tác làm các đơn đã xác nhận trước đó của nó đổi mẫu biên nhận, có phiếu công nợ, hay khoá lại vé.
- Giấy gửi khách và số đối tác thấy lệch nhau, hoặc số tính thử lệch số sau khi gửi khi bảng mức không đổi.
- Khoản nộp đúng bằng công nợ còn lại mà bị sổ chặn, hoặc nộp xong công nợ không về 0.
- Người không xem được hồ sơ (Thực tập, tài khoản Đối tác) nhận thêm chi tiết hồ sơ của người khác qua ô tìm mới hay qua câu báo lỗi.
- Trình duyệt tự tính hoa hồng hay phí (Hiến chương 5.4).

## 9. Hiện trạng (đã đọc ngày 7/12/2026)

- **Không có cột «loại khách».** Đơn là «của đối tác» khi `orders.booker_party_id` trỏ hồ sơ đang mang vai có trong `prc_beneficiary_role`: `nguoiHuongCua` ở `src/modules/pricing/rules.ts:71-84` (không bên đặt, hoặc bên đặt là công ty chủ thì `NONE`; vai bên ngoài mà không được hưởng thì `KHONG_HUONG`, đơn bị giữ).
- **«Đơn đối tác» đang tính theo vai HIỆN TẠI của bên đặt, không chụp theo đơn:** cờ `bookerLaDoiTac` của chi tiết đơn (`BOOKER_LA_DOI_TAC`, `src/modules/orders/repository.ts`), diện đối tác của cổng vé (`dienDoiTacCuaDon`, `src/modules/orders/index.ts:561-572`), mẫu biên nhận (`mauBienNhan`, `src/modules/receipt/rules.ts:117-120`), `laDonDaiLy` của công nợ (`src/modules/orders/gia-dai-ly.ts`). Chỉ có `partner_cash_only` là chụp ở câu xác nhận (`src/modules/orders/chang-hanh-khach-repo.ts:487-492`), và nó bằng 1 cả khi người lập là tài khoản Đối tác.
- **Màn Tạo đơn của văn phòng:** công tắc «Đơn của: Khách lẻ | Qua đối tác», mặc định «Khách lẻ» (`web/dat-qua-doi-tac.ts:20-40`, gắn ở `web/order-form.ts:1633-1635`); ai thấy ô: `coODatQuaDoiTac` (`src/shared/phan-doi-tac-hien-thi.ts:32`). Ô tra hồ sơ theo số điện thoại `web/booker-picker.ts`. Nút «Điền thông tin đối tác» (`web/order-form.ts:1667-1690`) là lối duy nhất điền tên và số của đối tác; hồ sơ thiếu số chính thì không điền gì. Lối «Đúng, qua …» xoá hai ô khách (`web/order-form.ts:121-133`).
- **Sinh hồ sơ từ đơn:** `resolveBooker` (`src/modules/orders/service.ts:524-560`) tạo thẳng hồ sơ cá nhân + số chính + vai `CUSTOMER` trong cùng lô (ADR-0011 điều 1). Hồ sơ mới chỉ nhận số Việt Nam (`parseBooker`, `src/shared/booker.ts:84-93`). **ADR-0098 (tra trùng theo số trước khi tạo, đã duyệt 3/10) chưa có trong mã ở nhánh này:** không có cờ `bookerReused`, đường lập đơn không gọi tra theo số. Tài khoản Thực tập không tra được hồ sơ (403 ở `GET /api/parties/lookup`) nhưng vẫn dùng được nhánh «người mới».
- **Loại đối tác:** là dữ liệu (ADR-0117): dòng `pty_role_type` nhóm `OTHER` có `is_partner_label = 1` cộng dòng `prc_beneficiary_role`. Cờ loại đối tác của một vai không đổi được khi đã có hồ sơ dùng (trigger `pty_role_type_partner_label_immutable`, `migrations/0095_loai_doi_tac_la_du_lieu.sql`), nên không biến vai `CUSTOMER` thành loại đối tác được. Hồ sơ nội bộ không mang loại đối tác (hai trigger `pty_party_role_partner_label_conflict_*`, cùng tệp). Luật «không bán» theo loại ở `prc_sales_block` (ADR-0146). Mức hoa hồng đặt riêng theo loại thắng mức của cấp gán cho loại; «cấp riêng» của một đối tác thắng cả hai.
- **Cấp:** dữ liệu ở `prc_rate_tier`, không có thứ tự; gán cho loại bằng `prc_role_tier` («Gán cho vai trò»). Mức hoa hồng cho phép 0 và phạm vi «mọi dịch vụ» (`migrations/0097_*.sql`: `rate_bp BETWEEN 0 AND 10000`, `scope IN ('SERVICE','GROUP','ALL')`).
- **Luật riêng của đơn đối tác:** Công ty chỉ thu hộ tiền mặt và không có QR (`src/shared/kenh-thu-doi-tac.ts`, `src/modules/billing/kenh-thu.ts:20-55`; ADR-0225 Đ2); vé Tour Đảo theo cổng tiền khi đơn thuộc diện đối tác (`src/shared/mo-ve-theo-ve.ts`); đơn văn phòng lập đi nhánh cũ của cổng tiền, tức tính mọi khoản thu đang hiệu lực của khách, còn cổng theo giá đại lý chỉ áp cho đơn do tài khoản Đối tác lập và có phiếu (`tienDonVe`, `src/modules/billing/dat-coc.ts:44-71`); trần giảm giá bằng tổng hoa hồng cho mọi người sửa đơn (`src/modules/orders/price-guards.ts:169-176`); mẫu biên nhận `doi_tac` không gộp phí (`src/modules/receipt/gop-phi-don.ts:41-43`, `src/shared/order-confirmation.ts:423`); đơn có bên đặt được hưởng mà mọi vé là vé Tour Đảo có dấu thì thành «Trả sau theo dịch vụ» (ADR-0230; `quyetTraSau`, `src/shared/tra-sau.ts`).
- **Tiền của đơn:** phải thu của khách hôm nay gồm phí: `congPhiVaoDon` cộng phí vào `subtotal` và `total` (`src/modules/orders/service.ts`, cuối khối phí nháp); cơ sở dữ liệu ép `total = subtotal − discount` (`migrations/0007_*.sql`, trigger `orders_money_insert`, `orders_money_update`) và lúc xác nhận `subtotal = Σ order_item.line_total` gồm cả dòng phí (`migrations/0081_*.sql`, trigger `orders_confirm_subtotal_matches`). Thu vượt phải thu không bị chặn, thành «dư chờ hoàn».
- **Công nợ đại lý:** Tổng = Σ giá đại lý + Σ phí (`src/modules/orders/gia-dai-ly.ts`, cuối `ghepGiaDaiLy`). Đã thu lấy từ KHOẢN THU CỦA KHÁCH đã về Công ty (`tinhConLai`, `src/modules/billing/cong-no-dai-ly.ts:29-32`), nên không bao giờ vượt số khách đã trả. Còn lại giữ dấu. Khối «Hoa hồng của bạn» cộng giá đại lý KHÔNG gồm phí (`dungThuongMai`, `src/modules/orders/thuong-mai.ts:147-163`) nên lệch phiếu công nợ.
- **Phiếu công nợ và khoản nộp:** xem phiếu: Kế toán, Quản trị, Quản trị hệ thống (ô `credit.limit.view`), tài khoản đối tác là bên đặt, và người quản lý có hiệu lực của tổ chức là bên đặt (`xemDuocPhieuCongNo`, `src/shared/cong-no-dai-ly.ts`; route `GET /api/orders/:id/cong-no-dai-ly`, `src/modules/receipt/index.ts:91-122`). Ghi khoản nộp chỉ cho tài khoản Đối tác mà hồ sơ của chính nó là bên đặt (`coPhieuNopTien`; ô `dai-ly.nop.ghi`, `src/shared/permissions.ts:176`), nên đơn đứng tên tổ chức hôm nay không ai ghi được. Số «Khách đã trả bạn X» do máy chủ tính bằng phải thu còn lại của khách, người ghi không sửa được (`soNopCuaDon` và chỗ so `khachDaTra !== X`, `src/modules/billing/khoan-nop.ts:56-70, 104-113`). Một lô: khoản nộp chờ + khoản X theo đường «Tôi thu» + ảnh biên lai; Kế toán khác người ghi xác nhận thì sinh phiếu SETTLEMENT; bị từ chối thì khoản X vẫn giữ (đầu tệp `khoan-nop.ts`). Bảng khoản nộp đã tách người nộp khỏi người ghi và chỉ cho một khoản chờ mỗi đơn (`migrations/0159_khoan_nop_dai_ly.sql`). Nộp không được vượt số đang nợ trên sổ: máy chủ trả mã `settlement_exceeds_held` (`kiemQuyetToan`, `src/modules/billing/rules.ts:299-303`), lớp cơ sở dữ liệu là trigger `bil_debt_line_settlement_no_flip` (`migrations/0080_*.sql`).
- **Sổ nợ:** loại dòng `HELD`, `SETTLEMENT`, `REFUND`, `HOA_HONG`, `GIAM_GIA_BEN_DAT`, `GIA_VON`, `ATTRIBUTION` (`src/modules/billing/rules.ts:20`). Dòng giữ hộ chỉ sinh khi ghi khoản thu. Phí đưa đón chưa có loại dòng nào.
- **Hoa hồng của đơn thay mặt tổ chức:** route `GET /api/orders/:id/thuong-mai` truyền hồ sơ của phiên vào `cheDoThuongMai` (`src/modules/orders/index.ts`, `src/modules/orders/thuong-mai.ts`); người hưởng là tổ chức khác hồ sơ của phiên nên tài khoản Đối tác nhận 404, kể cả người quản lý.
- **Tính thử:** đơn nháp đã lưu có bản dự kiến theo bảng mức hôm nay (`phanThuongMaiCuaDon`, `src/modules/orders/index.ts:1044-1068`, dùng `docBangChoChup` + `chupDon`); đơn chưa lưu thì không có route nào trả hoa hồng. Tóm tắt trên form do trình duyệt tính bằng hàm thuần `orderSummary`, riêng phí ghi «Tính khi lưu» (`web/order-form.ts:608-626`).
- **Tìm đối tác:** `GET /api/pricing/nguoi-huong` (`src/modules/pricing/index.ts:1419`) chỉ trả hồ sơ đang được hưởng; tìm theo số chỉ cho người có `party.view`.
- **Mốc cho bất biến mới:** đã có khuôn `ord_audit_cutoff` (`migrations/0090_so_dai_ly_dot_1.sql`).

## 10. Ràng buộc: luật và quyết định bị đụng

| Văn bản | Việc này làm gì với nó |
|---|---|
| ADR-0011 điều 1 | **Sửa** (bản 3): vai sinh ra trong lô lưu đơn đổi từ `CUSTOMER` sang loại đối tác dành cho người mua mới; cho thêm đúng loại đó vào hồ sơ cá nhân có sẵn chưa là đối tác |
| ADR-0098 Đ1–Đ3 | **Thi công luôn** trong bản 3 (chưa có trong mã). Sửa một ô của Đ2: người không xem được hồ sơ gặp từ 2 hồ sơ trùng số thì nháp vẫn lưu không bên đặt, nhưng đơn đó không xác nhận được tới khi văn phòng gắn đối tác. Đ4 (số nước ngoài) **thay** nếu chủ chọn A ở câu 1 |
| ADR-0117 đ1, đ3, đ4 | đ1 **dùng**: gieo một loại đối tác mới bằng đúng cơ chế loại là dữ liệu. đ3 **sửa**: người lập đơn gắn được đúng loại đó, chỉ trong lô lưu đơn. đ4 **giữ** |
| ADR-0077 (điều về đơn không người hưởng) | **Thay** cho đơn mới: không còn đơn «khách lẻ» được xác nhận |
| ADR-0209 | **Không đụng** ở phần này |
| ADR-0146 (luật «không bán» theo loại) | **Giữ**. Loại mới chưa có dòng chặn nào; Công ty đặt được như mọi loại |
| ADR-0079 (trần giảm giá, `gross`) | Trần **giữ**, nay áp mọi đơn. `gross` của phiếu «Khách đã trả đủ» **sửa** (bản 4): chỉ còn tiền dịch vụ |
| ADR-0147 Đ3, ADR-0203 ĐB3 | **Sửa** (bản 4): phí không in trên giấy gửi khách và không nằm trong tổng của khách; vẫn cộng vào công nợ, vẫn không tính hoa hồng |
| ADR-0218 Đ3 | **Thay** cho đơn mới (bản 4): không còn «gộp phí vào giá»; công tắc «Hiện riêng phí đưa đón trên biên nhận khách lẻ» chỉ còn tác dụng với đơn cũ |
| ADR-0109 (phải thu một hàm) | **Sửa** công thức cho đơn mang dấu mới (bản 4); vẫn một hàm |
| ADR-0168 Đ2 (cổng hạn mức Trả sau) | **Sửa** cách đo (bản 4): không được đo thấp hơn số đối tác thật sự nợ |
| ADR-0170, ADR-0175 Đ2, ADR-0178, ADR-0225 Đ2, ADR-0230 | **Giữ**; nay áp cho mọi đơn mới. Riêng «diện đối tác» đọc từ dấu chụp theo đơn (bản 3) |
| ADR-0182 Đ1 (công thức công nợ) | **Sửa** (bản 4): Đã thu tính thêm phần bên đặt nộp cho dòng phí |
| ADR-0182 Đ2 mục 2, 4, 11 | **Mở rộng** (bản 2): người xem phiếu, người ghi khoản nộp, phạm vi «đơn có phiếu». Mục 12 (cổng vé) và mục 13 (chống ghi trùng) **giữ** |
| ADR-0132 (lời khai «Khách trả cho đại lý»), ADR-0196 (ảnh biên lai) | **Giữ**, áp cho khoản ghi thay |
| ADR-0077 C9, ADR-0081 (đối tác chỉ thấy số tiền, không thấy tỷ lệ) | **Giữ** ở màn tính thử |
| ADR-0213 Đ5 (người quản lý xem phiếu công nợ của tổ chức) | **Mở rộng** (bản 1, nếu câu 2 chọn A): người quản lý thấy cả khối hoa hồng |
| Hiến chương 2.1, 5.1, 5.3, 5.4, 5.6, 5.12, 5.17, 5.27 | Phải thoả: một hồ sơ nhiều vai; luật ở cả cơ sở dữ liệu lẫn máy chủ; mỗi bảng một module chủ, lô chung do gốc lắp ráp; tiền chỉ tính ở máy chủ; chụp lúc xác nhận; nhật ký cùng lô; sổ vàng viết lại có chủ xác nhận; một khái niệm một tên |

**Xây trên lỗ đang hở:** HC-5.19 (có migration mới ở bản 2, 3, 4) và HC-4.2 (bản 4 thêm một loại dòng sổ; không thêm đường điều chỉnh tay nào). Cần câu cho phép của chủ trong từng lượt duyệt ADR, ghi khoá vào `docs/quyen-hoan.json`.

## 11. Ba cách đã xét

- **Cách 1, được chọn (chủ 7/12): một bộ luật đối tác cho mọi đơn, bù chỗ thiếu cho đối tác chưa có tài khoản.** Một cách tính và thu tiền; khớp ý 2, 5, 6. Giá phải trả: văn phòng đổi thói quen thu tiền, phần thu tiền thêm việc (lát E).
- **Cách 2: cấp vào cửa «trả như khách lẻ hôm nay»** (giữ QR giá bán lẻ, vé mở lúc xác nhận, giảm giá tự do). Sửa ít, nhưng vẫn là hai loại khách với hai bộ luật dưới tên khác, và phí cùng hoa hồng của cấp đó phải có luật riêng. Trái lời chủ «chỉ còn khách đối tác».
- **Cách 3: viết lại phần thu tiền quanh một con số** (số đối tác trả Công ty). Gọn nhất về lâu dài nhưng là sửa lõi sổ, không hợp một người cùng AI lúc này.

Trong Cách 1, ba lối cho «người mua mới là đối tác loại nào» đã xét: dùng «Cộng tác viên» (bị loại: kéo theo mức và luật bán riêng của cộng tác viên); biến vai `CUSTOMER` thành loại đối tác (bị loại: phải gỡ trigger bất biến của ADR-0117 và lật mọi khách cũ cùng lúc); gieo một loại đối tác mới bằng cơ chế sẵn có (được chọn).

## 12. Thiết kế

### Lát A. Bên đặt bắt buộc là đối tác (bản 3)

**A0. Loại dành cho người mua mới.** Một migration gieo một dòng `pty_role_type` nhóm `OTHER`, `is_partner_label = 1`, mã cố định do migration đặt, tên theo mục 7, cộng một dòng `prc_beneficiary_role`. Không gieo cấp: sau phát hành Công ty gán loại này vào một cấp bằng «Gán cho vai trò» và đặt mức «mọi dịch vụ» cho cấp đó. Loại này không sinh quyền đăng nhập.

**A1. Luật.**
- Lưu đơn mới và lưu nháp (`POST /api/orders`, `PUT /api/orders/:id`): thân phải mang bên đặt (hồ sơ có sẵn hoặc người mới). Thiếu thì 400, câu ở mục 7. Hai ngoại lệ, đều chỉ cho người không có `party.view`: gặp từ 2 hồ sơ trùng số, hoặc trúng một hồ sơ không đứng tên đơn được; khi đó nháp lưu không bên đặt kèm câu chung ở mục 7.
- Xác nhận, ở mọi cửa (xác nhận trực tiếp, «Còn vé, xác nhận đơn», «Gửi đơn» tự xác nhận): bên đặt phải cho `nguoiHuongCua` = `HUONG`. Không thì 409.
- «Đổi khách» sau xác nhận (`PUT /api/orders/:id/booker`): bên đặt mới phải là đối tác; không còn lối bỏ gắn.
- Lớp cơ sở dữ liệu: câu xác nhận (`ORDER_CONFIRM`) thêm vế đòi bên đặt là đối tác, dùng lại đúng vế `EXISTS` đang có trong câu đó.
- Đơn do tài khoản Đối tác lập không đổi: máy chủ vẫn ép bên đặt theo tư cách; tài khoản chưa có vai trò vẫn bị chặn gửi (ADR-0185).

**A2. Dấu «đơn đối tác» chụp theo đơn.** Thêm một cột trên `orders`, ghi ở câu xác nhận (1 khi bên đặt là đối tác lúc đó), chụp lại ở «Đổi khách», không đổi bằng đường nào khác. Trong cùng migration, TRƯỚC khi gieo loại mới, điền cột này cho mọi đơn đã rời nháp theo vai của bên đặt tại lúc chạy migration. Từ đó bốn chỗ đang đọc vai hiện tại (cờ `bookerLaDoiTac` của chi tiết đơn, diện đối tác của cổng vé, mẫu biên nhận, `laDonDaiLy` của công nợ) đọc dấu này cho đơn đã rời nháp; đơn nháp vẫn đọc vai hiện tại. Bất biến kiểm dữ liệu mới: đơn có `confirmed_at` từ mốc phát hành (khuôn `ord_audit_cutoff`) mà dấu khác 1 là lỗi.

Hệ quả phải biết: từ bản này, gỡ loại đối tác khỏi một hồ sơ cũng không còn làm đơn đã xác nhận của hồ sơ đó «thành khách lẻ». Đây là hành vi đúng theo Hiến chương 5.6 và phải ghi trong ADR.

**A3. Bảo đảm là đối tác, trong cùng lô lưu đơn** (sửa `resolveBooker`; câu ghi của `parties` do module đó công bố, gốc lắp ráp ghép lô theo Hiến chương 5.3). Trước hết máy chủ tra theo số đã chuẩn hoá, đúng ADR-0098 Đ1:

| Tình huống | Máy chủ làm |
|---|---|
| Người mới, không hồ sơ cá nhân nào trùng số | Tạo hồ sơ cá nhân + số chính + vai loại mới (không còn `CUSTOMER`) |
| Trùng đúng một hồ sơ, hoặc người lập chọn một hồ sơ, đã là đối tác | Dùng hồ sơ đó, không ghi gì thêm |
| Hồ sơ cá nhân đó chưa mang vai bên ngoài hay loại đối tác nào, và không phải nội bộ (ví dụ chỉ có `CUSTOMER`, hoặc chưa có vai nào) | Mở thêm vai loại mới, cùng lô |
| Hồ sơ nội bộ (luật «nội bộ» của ADR-0117 đ4) | Người có `party.view`: 409, câu «nhân viên Tour Đảo». Người khác: nháp không bên đặt, câu chung |
| Hồ sơ có vai bên ngoài hoặc loại đối tác nhưng không được hưởng (ví dụ `DRIVER_EXTERNAL`, loại đã tắt) | Người có `party.view`: 409, câu «chưa được hưởng hoa hồng». Người khác: nháp không bên đặt, câu chung. Không tự thêm vai |
| Tổ chức chưa là đối tác | Từ chối như hôm nay |
| Từ 2 hồ sơ trùng số | Như ADR-0098 Đ2: văn phòng nhận 409 kèm danh sách để chọn một, rồi đi tiếp theo các dòng trên |

Người làm được: đúng người đang được lập hoặc sửa đơn đó, như ADR-0011 điều 1. Tài khoản Đối tác không bao giờ đi nhánh này. Nhật ký cùng lô: dòng `party_created` như cũ, thêm một dòng cho việc gắn loại đối tác khi lập đơn (ai, hồ sơ, loại; không số điện thoại). Thôi sinh vai `CUSTOMER` mới; dòng vai cũ giữ nguyên.

**A4. Số nước ngoài** (chủ chọn A ở câu 1, 7/12). Hồ sơ nhận số dạng `+<mã nước><số>`, 8 đến 15 chữ số, lưu ở dạng đã chuẩn hoá; tra trùng theo số đầy đủ như số Việt Nam; số Việt Nam giữ dạng `0xxxxxxxxx` như hôm nay. Số đăng nhập của tài khoản không đổi luật. Nếu chủ chọn B: một hồ sơ đối tác dùng chung gieo sẵn, đơn của khách không có số Việt Nam đứng tên hồ sơ đó, tên và số khách chỉ nằm trên đơn.

**A5. Canh mức.** Kiểm dữ liệu mới, mức cảnh báo: loại dành cho người mua mới chưa được gán cấp, hoặc cấp của nó thiếu mức hoa hồng cho ít nhất một dịch vụ đang bán. Màn Cấp độ đại lý hiện câu nhắc tương ứng. Sổ phát hành ghi việc phải làm ngay sau khi áp migration và trước khi mở cho nhân viên dùng: gán cấp cho loại mới, đặt mức «mọi dịch vụ».

**Xong khi.**
1. Bán hàng mở Tạo đơn, không chọn đối tác, bấm lưu: không lưu, thấy «Chọn đối tác cho đơn.»
2. Bán hàng thêm «Chị Lan, 0905 000 111» (số chưa có hồ sơ) rồi lưu: Danh bạ có hồ sơ Chị Lan mang loại dành cho người mua mới; trang đơn ghi «Bên đặt (đối tác): Chị Lan»; hoa hồng dự kiến của đơn tính theo cấp đang gán cho loại đó.
3. Gõ một số đã có đúng một hồ sơ chỉ mang vai «Khách hàng»: đơn dùng lại hồ sơ đó, hồ sơ có thêm loại mới; không sinh hồ sơ thứ hai. Một đơn «khách lẻ» đã xác nhận trước đó của chính hồ sơ này mở ra y như cũ: mẫu biên nhận nội bộ, không có phiếu công nợ, vé không bị khoá lại.
4. Chọn hồ sơ của một nhân viên: bị từ chối, đúng câu.
5. Gọi thẳng máy chủ xác nhận một nháp không có bên đặt: 409. Chạy thẳng câu xác nhận trong cơ sở dữ liệu cho nháp đó: không dòng nào đổi.
6. Thêm khách «John, +61 412 345 678»: lưu được, có hồ sơ; gõ lại đúng số đó ở đơn sau thì dùng lại hồ sơ cũ (khi câu 1 = A).

### Lát B. Màn Tạo đơn của văn phòng và bảng «Đổi khách» (bản 3)

```
┌ Đối tác ────────────────────────────────────────────┐
│ Đối tác *  [ Gõ tên hoặc số điện thoại            ] │
│   Khách sạn Biển Xanh · tổ chức                     │
│   Chị Lan · cá nhân                                 │
│   Anh Nam · cá nhân · sẽ thành đối tác khi lưu      │
│   ＋ Thêm đối tác mới                                │
├─────────────────────────────────────────────────────┤
│ Tên khách đi tour *      [ Chị Lan               ]  │
│ Số điện thoại khách *    [ 0905 000 111          ]  │
│ Điền lại theo đối tác                               │
└─────────────────────────────────────────────────────┘
```

- **Ô «Đối tác *».** Kết quả gồm: hồ sơ đang là đối tác; với người có `party.view` thêm hồ sơ cá nhân trùng số chưa là đối tác, kèm chữ «sẽ thành đối tác khi lưu»; dòng cuối «＋ Thêm đối tác mới». Chỉ trả mã hồ sơ, tên, loại hồ sơ, không trả liên hệ.
- **Thêm mới.** Mở hai ô «Tên đối tác *», «Số điện thoại *» ngay trong khung. Không ghi gì cho tới khi lưu đơn.
- **Tự điền.** Chọn hoặc thêm đối tác xong, «Tên khách đi tour» và «Số điện thoại khách» nhận tên và số chính của đối tác khi ô đang trống hoặc đang mang giá trị tự điền lần trước. Ô đã sửa tay thì giữ, và hiện lối «Điền lại theo đối tác». Đối tác chưa có số chính: chỉ điền tên, hiện câu sẵn có «Đối tác này chưa có số điện thoại.» kèm lối mở Danh bạ. Không bao giờ chép số đăng nhập (ADR-0001 mục 5).
- **Bỏ:** công tắc «Đơn của», khung «Đúng, qua …», nút «Điền thông tin đối tác», dòng «Hồ sơ khách: chưa liên kết (không bắt buộc)». Giữ nút «Điền thông tin của tôi».
- **Người không xem được hồ sơ (Thực tập).** Tìm theo tên; thêm mới bằng tên và số, máy chủ tự khớp theo A3; chỉ nhận câu báo, không nhận chi tiết hồ sơ.
- **Sửa nháp cũ chưa có đối tác:** ô trống kèm câu nhắc; lưu thì đòi chọn.
- **Bảng «Đổi khách»** (`web/booker-sheet.ts`): cùng thành phần, không còn «Khách lẻ».
- Màn của tài khoản Đối tác không đổi ở lát này.

**Xong khi.**
1. Chọn «Khách sạn Biển Xanh» (có số chính): hai ô khách tự mang tên và số đó. Sửa ô tên thành «Anh Nam», đổi sang đối tác khác: ô tên vẫn «Anh Nam», có lối «Điền lại theo đối tác».
2. Chọn đối tác chưa có số chính: ô tên được điền, ô số giữ nguyên, hiện câu kèm lối mở Danh bạ.
3. Ở khổ 390 và 1280, màn Tạo đơn và bảng «Đổi khách» không còn chữ «Khách lẻ», «Qua đối tác» trên công tắc.
4. Tài khoản Thực tập thêm một người có số trùng đúng một hồ sơ dùng được: đơn lưu được và đứng tên hồ sơ cũ, thấy câu «Khách này đã có hồ sơ, hệ thống dùng lại.», không thấy tên hồ sơ cũ.

### Lát C. Phí đưa đón sang phía đối tác (bản 4)

**C1. Luật cho đơn xác nhận từ ngày phát hành bản 4** (đơn mang một dấu thứ hai, chụp ở câu xác nhận, không đổi được sau đó):
- Phí KHÔNG nằm trong: tạm tính, tổng cộng, phải thu của khách, số trên QR giá bán lẻ, phép so thiếu đủ của «Khách đã trả đủ», biên nhận, ảnh xác nhận gửi khách, `gross` của phiếu «Khách đã trả đủ».
- Phí NẰM trong: Tổng của «Công nợ đại lý» (như hôm nay), «Phiếu công nợ với Tour Đảo» (như hôm nay), khối «Phần đối tác» của văn phòng và khối «Hoa hồng của bạn» của đối tác (thêm dòng «Phí đưa đón» và dòng tổng mới bằng tổng giá đại lý cộng phí), màn tính thử (lát D).
- Giữ: giảm giá không trừ vào phí; hoa hồng không tính trên phí; mức giảm phí theo cấp; chương trình miễn phí; «Đổi phí» của văn phòng; phí vẫn là dòng của đơn, vẫn chụp lúc xác nhận.
- Trang đơn: dòng phí rời khỏi khối tiền của khách, chuyển vào khối đối tác.

**C2. Sổ nợ và công thức công nợ.**
- Thêm một loại dòng cho phí: bên đặt nợ Công ty đúng số phí hiện hành. Dòng ghi cùng lô xác nhận; sửa số khách làm đổi phí thì đảo dòng cũ và ghi dòng mới cùng lô; huỷ đơn thì đảo. Câu ghi do `billing` công bố, gốc lắp ráp ghép vào lô của `orders`.
- «Đã thu» của Công nợ đại lý, cho đơn mang dấu mới = tiền khách đã về Công ty (như hôm nay) + phần bên đặt đã nộp cho dòng phí và đã được Kế toán xác nhận. Một khoản nộp trừ vào tiền khách mà bên đặt đang giữ trước, phần còn lại mới trừ vào dòng phí; phần trừ vào phí không vượt tổng dòng phí còn hiệu lực.
- Hai bất biến, có bài kiểm và có dòng trong kiểm dữ liệu: (i) tổng dòng phí còn hiệu lực trên sổ của đơn = phí hiện hành của đơn; (ii) tại lúc ghi một khoản nộp, sau khi đã tính khoản «khách đã trả» của cùng lô, trần nộp (bằng công nợ còn lại) không vượt số bên đặt đang nợ trên sổ.

Lý do: hôm nay Đã thu chỉ đếm tiền của khách, và sổ không có dòng nào cho phí. Khi phí lớn hơn hoa hồng (ca 3 dưới đây), số đối tác phải nộp vượt số khách đã trả: không có dòng phí thì khoản nộp bị chặn (`settlement_exceeds_held`), không sửa công thức thì nộp xong công nợ vẫn không về 0.

**C3. Đơn xác nhận trước ngày phát hành bản 4** giữ cách cũ nhờ dấu: phí trong tổng của khách, giấy in như cũ, công tắc «Hiện riêng phí đưa đón trên biên nhận khách lẻ» vẫn có tác dụng với các đơn này. Màn cài đặt ghi rõ công tắc chỉ còn áp cho đơn cũ.

**C4. Trả sau.** Cổng hạn mức và số nợ Trả sau của đơn mới không được đo thấp hơn «Công nợ đại lý» của đơn (gồm phí).

**C5. Sổ vàng.** Viết lại các ca phí của `golden/` (SV-PD-25, 26, 29) và thêm bốn ca dưới đây; chủ xác nhận trước khi sửa mã (Hiến chương 5.17).

| Ca | Dịch vụ | Hoa hồng | Phí | Ai trả gì | Kết quả phải ra |
|---|---|---|---|---|---|
| 1 | 1.000.000 | 100.000 | 50.000 | Khách trả đối tác 1.000.000; đối tác nộp 950.000 | Biên nhận khách: tổng 1.000.000, không dòng phí. Phải thu của khách 1.000.000. Công nợ 950.000 rồi về 0. Sau «Khách đã trả đủ» sổ giữa đối tác và Công ty về 0 |
| 2 | 1.000.000 | 100.000 | 50.000 | Khách trả tiền mặt cho hướng dẫn viên 1.000.000 | Công nợ còn lại −50.000 (Tour Đảo nợ đối tác 50.000); sau «Khách đã trả đủ» sổ cũng ra đúng −50.000 |
| 3 | 1.000.000 | 0 | 50.000 | Người mua mới, trả theo phiếu công nợ: khách đã trả đối tác 1.000.000, đối tác nộp 1.050.000 | Phiếu công nợ 1.050.000; khoản nộp không bị chặn; Kế toán xác nhận xong công nợ về 0 và sổ về 0 |
| 4 | 1.000.000 | 100.000 | 0 (không đưa đón) | Như ca 1, nộp 900.000 | Mọi số như hôm nay |

**Xong khi.** Bốn ca trên chạy đúng trên bản thử, từ lập đơn tới «Khách đã trả đủ»; một đơn có phí xác nhận trước ngày phát hành in biên nhận như cũ; kiểm dữ liệu không báo lỗi tiền.

### Lát D. Tính thử hoa hồng trước khi gửi (bản 1)

- **Route chỉ đọc**, cổng `orders`, đòi `order.create` và người gọi giữ quyền Đối tác; người khác 403. Thân giống thân lập đơn; máy chủ kiểm bằng đúng các bước của lập đơn (giá danh mục, tư cách) rồi tính, không ghi gì, không nhật ký.
- **Cách tính:** dùng lại `docBangChoChup` + `chupDon` + `dungThuongMai` (cùng công thức với đơn nháp đã lưu và với lúc xác nhận) và đường tính phí nháp `tinhPhiNhap`. Không viết công thức thứ hai.
- **Trả về:** từng dịch vụ (tên, thành tiền, hoa hồng, giá đại lý), tổng, phí đưa đón dự kiến, số trả Công ty (tổng giá đại lý cộng phí); cờ «chờ công ty cài mức» khi thiếu mức; phí chưa tính được (chưa tới ngày áp, thiếu giá gốc) thì trả rỗng, không trả 0. Chỉ số tiền, không tỷ lệ.
- **Ai thấy** (chủ chọn A ở câu 2, 7/12): tài khoản Đối tác với đơn đứng tên chính hồ sơ của mình (như hôm nay), và người quản lý có hiệu lực của tổ chức với đơn thay mặt tổ chức đó. Thành viên không thấy. Luật này sửa trong MỘT hàm `cheDoThuongMai`, nên khối «Hoa hồng của bạn» ở trang đơn cũng mở cho người quản lý: màn tính thử không bao giờ cho thấy nhiều hơn trang đơn sau khi lưu. Nếu chủ chọn C thì không sửa hàm; chọn B thì thêm thành viên.
- **Trên form:** một khối trong Tóm tắt, bốn dòng (tổng giá bán lẻ, hoa hồng, phí đưa đón, số trả Công ty), kèm chữ «Dự kiến, tính theo bảng mức hôm nay; số chốt khi đơn được xác nhận.» Tự tính lại sau khi đổi dịch vụ, số khách, đưa đón, có trễ ngắn. Lỗi mạng hay 4xx: «Chưa tính được, sẽ tính khi gửi.», không chặn gửi đơn.

**Xong khi.**
1. Đối tác ở cấp có mức 10% chọn 2 người lớn × 500.000: trước khi bấm «Gửi đơn» thấy 1.000.000, hoa hồng 100.000, trả Công ty 900.000, có chữ «Dự kiến».
2. Thêm một lượt đón 25.000 mỗi khách (phí đang áp): thấy phí 50.000, trả Công ty 950.000.
3. Dịch vụ chưa có mức: dòng hoa hồng hiện câu «chờ công ty cài mức», không hiện 0.
4. Gửi đơn xong, khối «Hoa hồng của bạn» ở trang đơn ra đúng các số vừa thấy.
5. Người quản lý của một công ty lữ hành lập đơn thay công ty: thấy khối tính thử và, sau khi gửi, thấy khối ở trang đơn. Thành viên của công ty đó lập đơn: không thấy cả hai.
6. Tài khoản Bán hàng gọi route: 403. Đếm dòng các bảng trước và sau một lần gọi: không đổi.

### Lát E. Văn phòng làm thay đối tác chưa có tài khoản (bản 2)

Áp cho đơn đối tác mà KHÔNG tài khoản Đối tác nào tự ghi khoản nộp được, tức không tài khoản nào có hồ sơ là chính bên đặt. Gồm bên đặt cá nhân chưa có tài khoản và mọi bên đặt là tổ chức. Bên đặt cá nhân đã có tài khoản thì giữ nguyên đường của ADR-0182 (tự xem phiếu, tự bấm «Đã chuyển tiền»), để một lần chuyển tiền chỉ có một nơi ghi.

- **E1. Xem và gửi phiếu.** Thêm người xem «Phiếu công nợ với Tour Đảo» (kèm QR «DL») cho các đơn trên: nhân viên văn phòng không giữ quyền Đối tác, là người lập đơn hoặc đang phụ trách đơn. Trang đơn có lối mở phiếu và tạo ảnh để gửi, như biên nhận.
- **E2. Ghi thay.** Cùng những người đó, và Kế toán, ghi được khoản nộp thay bên đặt, đúng khuôn form của đối tác: dòng «Khách đã trả đối tác X» do máy chủ tính bằng phải thu còn lại của khách, không sửa được (đơn đã «Khách đã trả đủ» thì X = 0); ô số đối tác đã chuyển, không vượt trần nộp hiện có; ảnh biên lai theo luật hiện có. Khoản vào trạng thái «Chờ Kế toán xác nhận». Vì X do văn phòng ghi là lời khai về bên kia (ADR-0132), Kế toán khác người ghi xác nhận một lần cho cả hai: cùng lô đó lời khai X thành dòng giữ hộ của bên đặt rồi mới ghi dòng nộp. Kế toán từ chối thì có lý do, không dòng sổ nào, lời khai X vẫn giữ như khoản nộp thường.
- **E3. Cổng mở vé không đổi.** Đơn văn phòng lập vẫn mở vé theo nhánh hiện có (sổ ghi khách đã trả đủ). Đơn do tài khoản Đối tác lập vẫn theo ADR-0182 Đ2 mục 12.
- **E4. Tiền mặt không đổi.** Công ty vẫn «thu hộ tiền mặt» như hôm nay; khách trả dư thành «dư chờ hoàn». Phần bên đặt còn nợ sau đó (ví dụ phí lớn hơn hoa hồng) hiện trên phiếu công nợ và trả bằng chuyển khoản theo E2, hoặc Kế toán ghi quyết toán «nộp» sẵn có.
- **Chống ghi trùng** (mục 13 của ADR-0182) giữ nguyên và phải phủ cả đường ghi thay.
- Bảng khoản nộp không cần đổi cấu trúc.

**Xong khi.**
1. Bán hàng lập đơn cho Chị Lan (chưa có tài khoản), đơn được xác nhận: trang đơn có lối mở phiếu công nợ; phiếu có QR nội dung bắt đầu «DL», số bằng công nợ còn lại.
2. Bán hàng bấm ghi thay: thấy «Khách đã trả đối tác» bằng đúng phải thu còn lại và không sửa được; nhập số đã chuyển kèm ảnh: khoản «Chờ Kế toán xác nhận». Kế toán xác nhận: công nợ giảm đúng số đã chuyển.
3. Một Bán hàng khác, không lập và không phụ trách đơn, mở phiếu: bị từ chối. Đơn có bên đặt cá nhân đã có tài khoản: Bán hàng không có lối ghi thay.
4. Đơn đứng tên một công ty lữ hành: nhân viên lập đơn ghi thay được.
5. Ghi cùng một lần chuyển tiền lần thứ hai (bằng đường ghi thay hoặc quyết toán của Kế toán): bị chặn.

## 13. Đối chiếu

- **Theo Oracle:** một người là một hồ sơ, vai đứng sau; người mua là hồ sơ mang vai đối tác, không có nhánh «khách lẻ» riêng; giá và ưu đãi đi theo tài khoản khách qua bảng giá, ở đây là cấp gán cho loại. Khoản bên mua nợ là sổ phải thu tách khỏi giấy bán lẻ, và mỗi khoản nợ có dòng riêng truy được về chứng từ, nên phí phải là một loại dòng trên sổ chứ không cộng ngầm. Trạng thái dẫn xuất quan trọng được chụp lúc chốt (dấu «đơn đối tác»). Sinh hồ sơ, gắn loại, lưu đơn đi trong một lô có nhật ký.
- **Theo MWG:** một sự thật và một quy trình bán cho mọi khách, bớt ngoại lệ; luật chặn tại nguồn (câu xác nhận trong cơ sở dữ liệu, không chỉ ở màn); đi từng bước nhỏ, bốn bản phát hành.
- **Kernel 18:** chạm dòng 2 (Bên, vai: vai sinh từ đơn, số nước ngoài), 4 (Quyền: người xem phiếu, người ghi thay, người quản lý thấy hoa hồng), 5 (Vòng đời đơn: điều kiện xác nhận), 6 (Chứng từ: biên nhận, phiếu công nợ), 10 (Chính sách và bản chụp: hai dấu chụp theo đơn), 13 (Sổ: loại dòng mới, công thức công nợ). Tờ khai `docs/kernel-18.md` sửa các dòng 2, 10, 13 trong cùng lần lưu của lát làm nó sai.
- **Chọn:** Cách 1. Không lệch tiêu chí nào; không dùng trường mở rộng tự do (Hiến chương 5.2).

## 14. Thứ tự thi công và cách kiểm

Trước mỗi bản có đổi luật: soạn ADR của bản đó, chủ duyệt, rồi mới viết mã (`CLAUDE.md` §9). Mỗi lượt duyệt một quyết định, nên luôn dưới trần ba quyết định một lượt.

| Bản | Lát | Vì sao đứng đây | Kiểm |
|---|---|---|---|
| 1 | D | Chỉ đọc, phía đối tác dùng được ngay | Bài kiểm đỏ trước; e2e; kịch bản Chrome; người đánh giá giao diện; người kiểm độc lập nếu có nới người xem |
| 2 | E | Có ích ngay cho đối tác chưa có tài khoản; phải có trước khi mọi đơn thành đơn đối tác | Người kiểm độc lập (tiền, quyền); e2e khoản nộp; kịch bản Chrome |
| 3 | A + B | Đổi cách lập đơn; phụ thuộc bản 2 | Người kiểm độc lập (dữ liệu, quyền); e2e lập đơn, xác nhận, đổi khách, vé và biên nhận của đơn cũ; kịch bản Chrome; người đánh giá giao diện |
| 4 | C | Đổi lõi tiền; phụ thuộc bản 3 (mọi đơn có bên đặt để gánh phí) | Chủ xác nhận sổ vàng trước; người kiểm độc lập; e2e phí, công nợ, biên nhận; kiểm dữ liệu trên bản thử |

Bản 1 hiện «số trả Công ty» = tổng giá đại lý + phí, đúng với phiếu công nợ cả trước và sau bản 4. Mỗi bản có mục nhật ký thay đổi và đi qua `npm run trien-khai` do chủ chạy.

## 15. Để lại cho người thi công

Tên route tính thử; tên hai cột dấu trên đơn và mã cố định của loại mới; mã loại dòng sổ của phí và loại phiếu mang nó; cách đảo, ghi lại dòng phí khi sửa số khách hoặc huỷ; cách đo cổng hạn mức Trả sau miễn là thoả C4; mở rộng `GET /api/pricing/nguoi-huong` hay thêm route tìm mới; độ trễ tự tính lại và mức giới hạn số lần gọi của route tính thử; vị trí câu nhắc ở màn Cấp độ đại lý; có gom «thu tiền mặt» và «phần bên đặt còn nợ» vào một lần bấm hay không (nếu gom thì sổ vẫn ghi thành hai khoản); cách dọn mã chết sau khi bỏ công tắc và nút cũ; số đo trần cỡ gói và có cần xin chủ nới không; mã và mức của các bất biến kiểm dữ liệu mới; chỗ đặt hàm chuẩn hoá số nước ngoài và các màn Danh bạ phải hiện được số đó.

## 16. Chưa chắc, chưa kiểm

- Bản chạy thật đã đặt «ngày bắt đầu áp» phí đưa đón chưa: là dữ liệu, AI không đọc được. Chưa đặt thì lát C chưa đổi số nào của đơn thật cho tới khi đặt.
- «Cấp 6» là cấp nào trên bản chạy thật và mức của nó: lần xem gần nhất (4/11) có TA1 đến TA6; chưa kiểm lại.
- Các chỗ do trợ lý khảo sát báo mà phiên soạn chưa tự mở lại: `effectiveMoney` (`src/modules/orders/money-adjustment.ts`, quanh dòng 306), cách «Khách đã trả đủ» giữ đơn thiếu mức (`src/modules/billing/rules.ts`, quanh dòng 732), số trên QR và biên nhận (`src/modules/receipt/rules.ts`, quanh dòng 157-186), bất biến R-ORD-15 và R-BIL-16, các ca SV-PD-25, 26, 29, chỗ ghi «dư chờ hoàn» (`src/modules/billing/rules.ts`, quanh dòng 94), nội dung chi tiết của ADR-0109, 0132, 0168, 0170, 0175, 0183, 0196.
- Chưa đo: còn bao nhiêu byte dưới trần cỡ gói của trang Tạo đơn.
- Chưa đếm trên dữ liệu thật: có bao nhiêu hồ sơ nội bộ đang mang vai `CUSTOMER` (những hồ sơ này không đứng tên đơn mới được), và bao nhiêu đơn đã rời nháp sẽ được điền dấu ở A2.
- Lát E giả định việc Kế toán xác nhận lời khai X và khoản nộp trong cùng một lô là làm được với các câu ghi hiện có của `billing`; người thi công phải chứng minh bằng ca 3.
