# Trục «Điểm đến» cho dịch vụ, đơn và cài đặt (phần ba)

- **Ngày:** 2026-12-08. **Trạng thái:** chủ dự án đã duyệt ngày 8/12/2026, nguyên văn «duyệt, lập kế hoạch đi» (chữ ở mục 7 chủ không chọn khác nên dùng phương án đứng đầu; chủ không xin tách thêm cài đặt nào ở bản 2). Bảng việc thi công: `docs/superpowers/plans/2026-12-08-diem-den-danh-sach-viec.md`. Bản này đóng băng từ đây; điều gì đổi về sau thì ghi ở ADR của từng bản phát hành, không sửa lại ở đây. Đã qua một lượt đọc độc lập như người thi công ngày 8/12: bảy điểm, trong đó hai chỗ bản nháp viết sai về mã (cách tính phí đưa đón; mốc xếp xe); đã sửa cả bảy, phần đổi so với lời đã nêu với chủ ghi ở mục 5.
- **Nhánh:** `claude/simplify-registration-flow-0a004a`. **Loại:** việc lớn (dữ liệu, tiền, luật) nên cần ADR do chủ duyệt và người kiểm độc lập sau thi công.
- **Phạm vi:** phần ba trong ba phần của yêu cầu ngày 7/12/2026 (ý 4). Phần một: `2026-12-07-mot-loai-khach-doi-tac-design.md`. Phần hai: `2026-12-08-dang-ky-dung-ngay-design.md`.
- **Xây trên lỗ đang hở:** `HC-5.19` (mức HIGH, hạn 2027-06-30, chủ đã gia hạn có lý do). Mỗi lượt duyệt ADR cần một câu cho phép của chủ.
- **Hai nửa:** mục 1 đến 7 là trang cho chủ dự án (lời thường). Mục 8 trở đi là phần cho người thi công.

---

## 1. Bạn muốn gì và đã chốt gì

Lời chủ dự án ngày 7/12/2026, nguyên văn (ý 4): «Thêm trục Region cho toàn bộ dịch vụ/nhóm dịch vụ hiện tại , hiện tại là khánh Hòa. Sắp tới sẽ mở thêm Phú Quốc, Đà Nẵng, Đà Lạt ,.... mà không ảnh hưởng tới hệ thống , đúng với tinh thần Oracle - 18 Kernel».

Ba điều chủ đã chốt ngày 8/12/2026:

1. **Câu 1 = a** (trả lời «1-a»): trên màn hình trục này gọi là «Điểm đến», ví dụ «Điểm đến: Khánh Hoà».
2. **Câu 2 = a** (trả lời «2-a»): ở vùng mới vẫn đội hiện tại bán và điều phối, đối tác địa phương phục vụ. Mọi nhân viên thấy mọi điểm đến và dùng bộ lọc; lần này chưa phân quyền theo điểm đến.
3. **Cách 1** (trả lời «cách 1, viết thiết kế đi»): một danh sách Điểm đến riêng, gắn vào nhóm dịch vụ; dịch vụ theo nhóm; khu vực đón và địa điểm cũng thuộc một điểm đến; mỗi cài đặt chung có giá trị chung và cho đặt riêng theo điểm đến.

AI đã nêu ngày 8/12 và chủ không bác (chưa phải lời duyệt rõ): làm hai bản phát hành; một đơn chỉ thuộc một điểm đến; mọi điểm đến cùng Công ty TNHH Tour Đảo đứng tên và cùng giờ Việt Nam. Danh sách cài đặt nhận giá trị riêng mà AI nêu hôm đó đã đổi sau khi đọc kỹ mã; xem mục 5.

## 2. Làm xong thì Nền tảng chạy thế nào

1. **Có danh sách Điểm đến.** Lúc đầu chỉ có «Khánh Hoà». Quản trị hệ thống thêm «Phú Quốc», «Đà Nẵng»… khi cần.
2. **Mọi thứ đang có thuộc Khánh Hoà.** Mười bốn nhóm dịch vụ, mọi dịch vụ, địa điểm và mọi đơn cũ được gán Khánh Hoà trong lúc phát hành. Bạn không phải nhập lại gì.
3. **Khi chỉ có một điểm đến, màn hình không đổi.** Ô chọn và bộ lọc «Điểm đến» chỉ hiện từ lúc có điểm đến thứ hai đang bật.
4. **Một đơn thuộc một điểm đến.** Người lập đơn chọn điểm đến trước, danh sách dịch vụ chỉ còn dịch vụ của điểm đến đó. Khách đi hai nơi thì lập hai đơn.
5. **Danh mục, danh sách đơn, bảng điều phối xe, danh sách «Chờ nhận» có bộ lọc «Điểm đến»,** nhớ lựa chọn gần nhất trên từng máy.
6. **Ba cài đặt chung nhận được giá trị riêng theo điểm đến** (bản 2): khung giờ đón, ngày bắt đầu thu phí đưa đón, dòng thương hiệu và khẩu hiệu trên ảnh gửi khách. Điểm đến nào chưa đặt riêng thì dùng giá trị chung, tức giá trị hôm nay.
7. **Giá, hoa hồng, phí đưa đón tự tách theo điểm đến mà không phải làm gì thêm,** vì chúng vốn đặt theo từng dịch vụ hoặc từng nhóm: giá bán, giá theo mùa, tạm ngừng bán, mức hoa hồng, luật bán, giá gốc phí đưa đón, kho vé.

## 3. Mở một điểm đến mới sẽ gồm những việc gì

Sau bản 2, mở «Phú Quốc» là các việc nhập dữ liệu sau, không sửa mã:

| Việc | Ai làm | Ở màn nào |
|---|---|---|
| Thêm điểm đến «Phú Quốc», điền dòng thương hiệu cho ảnh gửi khách | Quản trị hệ thống | Điểm đến (màn mới) |
| Thêm nhóm dịch vụ của Phú Quốc, thêm dịch vụ và giá | Người quản danh mục như hôm nay | Dịch vụ và Giá |
| Thêm địa điểm (khách sạn, bến, sân bay) của Phú Quốc | Như hôm nay | Địa điểm |
| Đặt mức hoa hồng cho các nhóm mới (không đặt thì theo mức «mọi dịch vụ») | Kế toán | Hoa hồng đối tác |
| Đặt giá gốc phí đưa đón cho từng dịch vụ mới | Như hôm nay | Phí đưa đón |
| Đặt ngày bắt đầu thu phí đưa đón và khung giờ đón riêng, nếu khác Khánh Hoà | Người giữ từng cài đặt như hôm nay | Các màn cài đặt đang có |
| Bật điểm đến | Quản trị hệ thống | Điểm đến |

Điểm đến đang tắt thì chưa ai lập được đơn cho nó, nên bạn chuẩn bị xong hết rồi mới bật. Ngay khi điểm đến thứ hai được thêm (dù còn tắt), các màn quản lý hiện ô «Điểm đến» để bạn gán nhóm, địa điểm, cài đặt cho nó; màn đặt đơn chỉ hiện ô chọn khi có từ hai điểm đến đang bật.

## 4. Điều đổi trong việc hằng ngày

Trước khi có điểm đến thứ hai: không đổi gì. Từ khi có:

1. Màn đặt đơn có ô «Điểm đến» ở đầu, nhớ lựa chọn gần nhất. Đổi điểm đến khi đơn đã có dịch vụ thì phải bỏ các dịch vụ đó trước.
2. Bảng điều phối xe mở ra theo điểm đến đang chọn; một chuyến xe chỉ chở khách của một điểm đến. Mốc xếp xe trước giờ chạy (6 giờ) và các luật của tài xế vẫn là một bộ chung cho mọi điểm đến.
3. «Điểm đến» là nơi dịch vụ diễn ra. Nơi đón và nơi trả khách không bị ràng theo: danh sách gợi ý ưu tiên địa điểm của điểm đến đó, nhưng khách đi tour Đà Lạt vẫn được đón ở khách sạn Nha Trang.
4. Mỗi điểm đến có bộ nhóm dịch vụ riêng. Loại hình có ở nhiều nơi (thuê xe, du thuyền…) thì mỗi nơi một nhóm; hai nhóm ở hai điểm đến được trùng tên.
5. Dịch vụ chưa xếp nhóm được tính là của Khánh Hoà (điểm đến mặc định). Danh mục nhắc số dịch vụ «Chưa phân loại» để người quản danh mục xếp nhóm.
6. Đổi điểm đến của một nhóm dịch vụ không đổi các đơn đã lập: đơn giữ điểm đến ghi lúc lập.

## 5. Điều cần bạn quyết

**Ba câu đã có trả lời (chủ dự án, 8/12/2026): câu 1 chọn a, câu 2 chọn a, cách 1.** Phần thiết kế bên dưới viết theo đúng các lựa chọn đó.

**Hai quyết định sẽ soạn thành văn bản (ADR) để bạn duyệt**, mỗi bản phát hành một lượt:

1. **Bản 1, trục «Điểm đến».** Danh sách điểm đến và ai quản; nhóm dịch vụ và địa điểm thuộc một điểm đến; đơn và chuyến xe ghi một điểm đến; mọi thứ đang có gán Khánh Hoà; luật riêng của nhóm «Thuê xe» chuyển từ nhận theo mã nhóm sang nhận theo một dấu trên nhóm, để nhóm thuê xe của nơi mới cũng theo luật đó. Kèm một câu thêm vào Hiến chương (mục tổ chức) nói «Điểm đến» là gì và không phải là gì, và lời cho phép hai phần mềm con (danh mục, điều phối xe) được đọc danh sách điểm đến.
2. **Bản 2, cài đặt theo điểm đến.** Ba cài đặt ở mục 2 nhận giá trị riêng; trong đó ngày bắt đầu thu phí đưa đón chạm tiền.

Mỗi lượt cần thêm một câu cho phép xây trên lỗ đang hở HC-5.19, như các lần trước.

**Điều tôi đổi so với lời đã nêu với bạn ngày 8/12.** Hôm đó tôi nói bản 2 cho bảy cài đặt nhận giá trị riêng. Sau khi đọc kỹ mã, còn ba, vì:
- Mức phí đưa đón đã tự tách: từ ngày 18/11 phí tính từ giá gốc đặt theo từng dịch vụ, không còn theo bảng mức chung. Chỉ còn mức giảm phí theo cấp đại lý là chung, và tôi giữ chung vì cấp là của đối tác, không của nơi chốn.
- «Hạn chốt giờ đón» và «mốc xếp xe» là cùng một con số, và con số đó nằm chung một dòng cài đặt với mười hai luật của tài xế và xe (khoảng nghỉ, giờ lái tối đa…). Tách riêng theo điểm đến thì phải tách bảng, và phải trả lời tài xế chạy hai nơi theo luật nào. Tôi để chung; khi một nơi thật sự cần mốc khác thì làm thành một việc riêng.
- Ba công tắc về bắt buộc giờ đón đan vào nhau ở bước xác nhận đơn. Chưa có dấu hiệu chúng phải khác theo nơi, nên để chung.
- Khu vực đón không gắn điểm đến (hôm chọn cách tôi có nêu là gắn): từ 18/11 nó không còn quyết tiền của đơn, nên gắn vào chỉ thêm việc.

Bạn muốn tách thêm thứ nào ngay trong bản 2 thì nói lúc duyệt.

## 6. Điều AI tự quyết (bạn bác được)

1. Chỉ Quản trị hệ thống thêm, đổi tên, bật, tắt điểm đến. Gán nhóm dịch vụ, địa điểm vào điểm đến thì do người đang quản từng thứ đó làm.
2. «Khánh Hoà» là điểm đến mặc định. Điểm đến mặc định không tắt được.
3. Tắt một điểm đến: không lập được đơn mới cho nó; đơn đã có chạy tiếp tới xong. Không có xoá.
4. Dòng dịch vụ nhập tay trên đơn theo điểm đến của đơn.
5. Bộ lọc «Điểm đến» là tiện ích, nhớ theo máy; không phải quyền. Ai có quyền xem thì xem được mọi điểm đến.
6. Xe chưa gắn với điểm đến; chỉ chuyến xe ghi điểm đến. Luật chống trùng giờ của xe và tài xế giữ nguyên.
12. Khu vực đón không gắn điểm đến lần này: từ 18/11 nó không còn quyết tiền của đơn.
13. Mã của điểm đến do máy cấp, không mang tên (kể cả dòng Khánh Hoà); mã không viết cứng ở đâu trong mã nguồn, điểm đến mặc định nhận ra bằng dấu «mặc định».
14. Ô và bộ lọc «Điểm đến» ở các màn quản lý, danh sách đơn, bảng điều phối hiện khi CÓ từ hai điểm đến (kể cả đang tắt, để điểm đến vừa tắt không làm mất dấu phân biệt các đơn và chuyến đang chạy). Ô chọn ở màn đặt đơn hiện khi có từ hai điểm đến ĐANG BẬT.
7. Hoa hồng không thêm bậc «theo điểm đến». Điểm đến mới đặt mức theo nhóm như hôm nay; mức «mọi dịch vụ» vẫn áp cho nhóm nào chưa đặt riêng. Hệ quả: cấp nào đang có mức «mọi dịch vụ» thì mức đó áp luôn cho dịch vụ của điểm đến mới cho tới khi Kế toán đặt mức theo nhóm.
8. Chương trình miễn phí đưa đón phạm vi «mọi dịch vụ» vẫn áp cho mọi điểm đến; muốn riêng một nơi thì dùng phạm vi «theo dịch vụ» đang có.
9. Cấp đại lý, trả sau, đăng ký, kho vé, công nợ, sổ, nhật ký: không tách theo điểm đến lần này.
10. Mọi đối tác bán được mọi điểm đến. Muốn chặn một loại đối tác ở một nơi thì dùng luật bán theo nhóm đang có.
11. Thứ tự: bản 1 rồi bản 2. Cả phần ba xếp sau các bản của phần một và phần hai.

## 7. Chữ chờ bạn chọn

Mỗi dòng: phương án khuyến nghị đứng đầu. Bạn không chọn thì dùng phương án đầu.

| Chỗ dùng | Phương án |
|---|---|
| Tên trục (đã chốt 8/12) | «Điểm đến» |
| Tên màn quản lý | «Điểm đến» · «Danh sách điểm đến» |
| Nút | «Thêm điểm đến» · «＋ Điểm đến mới» |
| Dòng đánh dấu điểm đến mặc định | «Mặc định» · «Điểm đến chính» |
| Lựa chọn đầu của bộ lọc | «Mọi điểm đến» · «Tất cả điểm đến» |
| Câu khi đơn có dịch vụ khác điểm đến | «Dịch vụ này thuộc điểm đến khác. Mỗi đơn chỉ đi một điểm đến; hãy lập đơn riêng.» |
| Câu khi đổi điểm đến của đơn đang có dịch vụ | «Bỏ các dịch vụ đã chọn rồi mới đổi điểm đến.» |
| Câu khi điểm đến đang tắt | «Điểm đến này chưa nhận đơn.» |
| Câu khi xếp khách khác điểm đến lên một chuyến | «Chuyến này thuộc điểm đến khác.» |
| Lựa chọn ở các cài đặt (bản 2) | «Chung cho mọi điểm đến» · «Dùng giá trị chung» |
| Nhãn ô ở màn điểm đến cho ảnh gửi khách | «Dòng thương hiệu» và «Khẩu hiệu» |

---

# Phần cho người thi công

## 8. Mục tiêu, không làm, điều phải tránh

**Mục tiêu.** (1) Mọi dịch vụ, nhóm, địa điểm, đơn, chuyến xe có đúng một điểm đến; dữ liệu đang có là Khánh Hoà. (2) Thêm một điểm đến mới và bán được dịch vụ của nó chỉ bằng dữ liệu. (3) Khi chỉ một điểm đến đang bật, không màn hình hay con số nào đổi. (4) Ba cài đặt ở mục 2 tra theo «riêng của điểm đến, không có thì chung».

**Không làm.** Phân quyền theo điểm đến (ADR-0010: chờ chi nhánh thứ hai). Mốc xếp xe, luật tài xế, ba công tắc giờ đón, mức giảm phí theo cấp riêng theo điểm đến. Điểm đến cho khu vực đón. Cấm nơi đón, nơi trả khác điểm đến. Pháp nhân, chi nhánh, hoá đơn theo điểm đến. Múi giờ, tiền tệ theo điểm đến. Bậc hoa hồng theo điểm đến. Gắn xe, tài xế, nhân viên với điểm đến. Bộ lọc điểm đến ở công nợ, sổ, nhật ký. Cây địa điểm. Xoá điểm đến.

**Điều phải tránh (làm đúng mã mà vẫn hỏng).**
- Một cài đặt tra nhầm giá trị của điểm đến khác, hoặc không rơi về giá trị chung khi điểm đến chưa đặt riêng.
- Sổ vàng tiền (phí đưa đón, hoa hồng) đổi đáp án khi chỉ có Khánh Hoà.
- Ô chọn hay bộ lọc «Điểm đến» hiện ra khi chỉ có một điểm đến; hoặc biến mất khi điểm đến thứ hai bị tắt mà còn đơn, chuyến đang chạy.
- Nhóm thuê xe của điểm đến mới lọt luật X3 vì luật còn so mã `TXE`.
- Điểm đến của đơn tính lại từ nhóm lúc đọc (đổi nhóm làm đổi đơn cũ) thay vì đọc bản chụp.
- Hai nguồn cho «dịch vụ thuộc điểm đến nào».

## 9. Hiện trạng (đã đọc ngày 8/12/2026, bản chính `c325b057`)

- Không bảng, cột nào mang khái niệm vùng, tỉnh, điểm đến, chi nhánh.
- **Danh mục:** dịch vụ ở `catalog_item`; nhóm ở `ctl_group` (phẳng, 14 nhóm gieo gồm cả địa danh như Long Phú, Hòn Tằm lẫn loại hình như Thuê xe, Du thuyền, Thể thao biển; không xoá, chỉ tắt; tên nhóm đang bật không trùng: chỉ mục `ctl_group_name_active`); một dịch vụ một nhóm hiện hành qua `ctl_service_group` (chỉ thêm, `seq` lớn nhất) và view `v_ctl_service_group`; có dịch vụ chưa xếp nhóm. Form đặt đơn nạp `GET /api/catalog/for-order` (mọi dịch vụ đang hiện), thu hẹp bằng ô tìm và hàng nút nhóm (`src/shared/loc-danh-muc.ts`).
- **Địa điểm:** `loc_location` (không cây), `loc_zone` «Khu vực đón» (gieo `NGOAI_VUNG`, luôn bật), view `v_loc_location_zone` quy địa điểm chưa xếp về `NGOAI_VUNG`.
- **Đơn:** nhiều dòng dịch vụ, không luật nào ràng các dịch vụ trong một đơn; nơi chốn chỉ có nơi đón, nơi trả.
- **Cài đặt một dòng hiện hành cho cả Nền tảng** (chỉ thêm, `valid_from_at UNIQUE`): `ord_pickup_slot_policy` (khung giờ đón; mã có bản dự phòng `KHUNG_MAC_DINH`); `prc_transfer_fee_start` (ngày bắt đầu thu phí đưa đón); `vc_dispatch_policy` (MỘT dòng mười ba số: mốc tối thiểu 360 phút, cũng là hạn chốt giờ đón theo ADR-0049 D2, cùng khoảng nghỉ, giờ lái tối đa, hạn Từ chối, số văn phòng…; bảng điều phối nạp một chính sách cho cả màn); ba công tắc giờ đón đan nhau ở cổng xác nhận (`ord_pickup_time_policy`, `ord_pickup_deadline_policy` là cờ 0/1, `ord_partner_pickup_time_optional_policy` của ADR-0228).
- **Phí đưa đón của đơn** (ADR-0218, 18/11, thay ADR-0203 ĐB1): hàm `tinhPhiDonGiaGoc` (`src/modules/pricing/index.ts`) lấy giá gốc theo TỪNG DỊCH VỤ (`ctl_service_transfer_price`), trừ mức giảm theo cấp (`prc_transfer_fee_tier_discount`), xét chương trình miễn phí (`prc_transfer_fee_program`, phạm vi `ALL`, `SERVICES`, `PARTNERS`). Bảng mức nhiều khoá `prc_transfer_fee_rule` chỉ còn cho «Thử tra»; khu vực đón (`loc_zone`) không còn quyết tiền của đơn.
- **Luật riêng của nhóm Thuê xe** (X3: không ghi nhà cung cấp mua lại) so đúng chữ `'TXE'` ở ba nơi: trigger trong `migrations/0090_so_dai_ly_dot_1.sql`, hằng `NHOM_THUE_XE` (`src/shared/so-dai-ly-nhan.ts`, dùng ở `src/modules/orders/index.ts`), bất biến trong `scripts/audit-checks.mjs`.
- **Ranh giới module:** `catalog` hiện chỉ có cạnh tới `audit`; đọc view công bố của module khác ở tầng SQL hay trigger cũng phải khai cạnh ở `ALLOWED_EDGES` (`src/architecture.test.ts`), nới cạnh do chủ duyệt.
- **Hoa hồng:** `prc_commission_rule`, `prc_supply_term` phạm vi `SERVICE`, `GROUP`, `ALL` (cột có `CHECK` liệt kê).
- **Vận chuyển:** `vc_trip` theo `service_date`, không cột nơi; lịch chung ngày D dựng từ mọi chặng của đơn đã xác nhận; bộ lọc theo ca, chiều, nơi trả.
- **Ảnh gửi khách:** `THUONG_HIEU` «Tour Đảo Nha Trang» và `KHAU_HIEU` «…tại Khánh Hòa» viết cứng ở `src/shared/order-confirmation.ts`.
- **Quyền:** phạm vi `own`, `assigned`, `ownOrAssigned`, `any`; không phạm vi theo nơi.
- **Chữ đã có chủ:** «Khu vực đón», «Ngoài khu vực», «vùng đón» (đều là `loc_zone`); «vùng khoá» của mốc xếp xe.

## 10. Ràng buộc: luật và quyết định bị đụng

| Văn bản | Đụng gì | Cách xử lý |
|---|---|---|
| Hiến chương 2.4 | «Trục đơn vị kinh doanh chưa dựng; khi cần, dựng thành vai/quan hệ của hồ sơ tổ chức, không thành cây thư mục cứng. Nơi chốn là địa điểm (`loc_location`)» | «Điểm đến» KHÔNG phải đơn vị kinh doanh: nó là phân loại nơi bán của dịch vụ và nơi chốn, một danh sách phẳng. ADR bản 1 đề xuất thêm một câu vào 2.4 nói rõ điều đó và giữ nguyên câu về đơn vị kinh doanh |
| Hiến chương 2.2, 5.2 | Điều hay đổi là dữ liệu có kiểu, có ngày hiệu lực; không trường tự do | Điểm đến là bảng có khoá mã; cài đặt theo điểm đến là dòng chính sách có ngày hiệu lực như đang có |
| Hiến chương 5.6 | Chụp lúc quyết | Đơn và chuyến xe chụp mã điểm đến |
| ADR-0010 (21/9) | Chỉ thêm phạm vi quyền theo nơi khi có chi nhánh, điểm bán thứ hai | Giữ: không thêm phạm vi. Chủ chọn 2-a |
| ADR-0008, ADR-0147 | Địa điểm; khu vực đón | Địa điểm thêm thuộc tính điểm đến (chỉ để lọc gợi ý). Khu vực đón không đổi |
| ADR-0058, ADR-0242 | Nhóm dịch vụ; danh mục nhập trên Nền tảng | Nhóm thêm thuộc tính điểm đến; form nhóm thêm ô |
| ADR-0152 | Đặc điểm dịch vụ không dùng cho tiền | Không dùng đặc điểm cho điểm đến (cách 2 bị loại) |
| ADR-0218, ADR-0214 (phí đưa đón theo giá gốc của dịch vụ) | Cách tính phí của đơn | Không đổi cách tính: giá gốc theo dịch vụ đã tự tách theo điểm đến. Chỉ ngày bắt đầu thu (`prc_transfer_fee_start`) nhận giá trị riêng ở bản 2 |
| ADR-0049, ADR-0193, ADR-0228 | Mốc xếp xe; ba công tắc giờ đón | Giữ chung (mục 5). Chỉ bảng khung giờ đón nhận giá trị riêng |
| Hiến chương 5.26 | Mã định danh do máy cấp, không mang nghĩa | Mã điểm đến do máy cấp, kể cả dòng gieo; không lệch |
| Hiến pháp Điều 9.4; `ALLOWED_EDGES` | Nới cạnh module phải có chủ duyệt | ADR bản 1 xin hai cạnh chỉ ở tầng SQL: `catalog → locations`, `van-chuyen → locations` (`orders` đã có cạnh tới `locations`). Người thi công kiểm lại danh sách cạnh lúc làm |
| Luật X3 của sổ đại lý (nhóm Thuê xe) | So mã `'TXE'` viết cứng ở ba nơi | ADR bản 1: thêm dấu «nhóm thuê xe» trên nhóm, gieo cho `TXE`; ba nơi đọc dấu thay cho mã |
| Kernel 18 | Dòng 3 (tổ chức và địa điểm), 10 (chính sách có hiệu lực), 11 (danh mục tham chiếu) | Sửa tờ khai cùng lần lưu của từng bản |

## 11. Ba cách đã xét

- **Cách 1 (chủ chọn 8/12): danh sách Điểm đến riêng, gắn vào nhóm dịch vụ.** Một nguồn cho «dịch vụ thuộc điểm đến nào» (nhóm hiện hành của nó); luật theo nhóm tự tách; máy ép được «một đơn một điểm đến».
- **Cách 2: dùng đặc điểm dịch vụ.** Loại: nhãn tự do, không ép được đúng một giá trị, và ADR-0152 chưa cho dùng vào tiền.
- **Cách 3: cây địa điểm tỉnh → khu vực đón → địa điểm.** Loại: đụng mọi chỗ đọc địa điểm; trái tinh thần «không cây cứng» của Hiến chương 2.4.

## 12. Thiết kế

### Lát A. Danh sách Điểm đến (bản 1)

1. **Chủ:** module `locations`. Bảng mới (tên giữ chỗ `loc_destination`): mã (do máy cấp theo Hiến chương 5.26, tiền tố khai ở bảng tiền tố của `src/shared/ma-dinh-danh.ts`; dòng gieo mang một mã đúng khuôn viết sẵn trong migration; không tệp mã nguồn nào viết cứng mã này, điểm đến mặc định tìm bằng cờ), tên, thứ tự, đang bật, là mặc định, dòng thương hiệu, khẩu hiệu (hai cột chữ dùng ở bản 2, gieo đúng hai câu đang viết cứng). Đúng một dòng mặc định (chỉ mục duy nhất có điều kiện); dòng mặc định không tắt được (trigger); không xoá. Tên đang bật không trùng.
2. **View công bố** `v_loc_destination` (mã, tên, đang bật, là mặc định) cho `catalog`, `orders`, `van-chuyen`, `pricing` đọc.
3. **Quyền:** một ô mới (tên giữ chỗ `destination.manage`, hàng `chiToanQuyen()`). Route cổng `admin`: liệt kê, thêm, sửa tên và chữ, bật, tắt. Mọi lệnh có nhật ký trước → sau.
4. **Đọc cho giao diện:** một route cổng `staff` trả MỌI điểm đến (mã, tên, đang bật, mặc định). Một hàm thuần dùng chung quyết hiện hay ẩn: màn quản lý, danh sách đơn, điều phối, «Chờ nhận» hiện khi có từ hai điểm đến; ô chọn ở form đặt đơn hiện khi có từ hai điểm đến đang bật và chỉ liệt kê điểm đến đang bật.
5. **Màn** «Điểm đến» trong khu cài đặt của Quản trị hệ thống.

### Lát B. Nhóm dịch vụ và địa điểm thuộc một điểm đến (bản 1)

1. `ctl_group` và `loc_location` mỗi bảng thêm cột mã điểm đến, bắt buộc, gieo mã của Khánh Hoà cho mọi dòng đang có. Trigger: mã phải có trong danh sách (`ctl_group` đọc view công bố `v_loc_destination`: cạnh mới ở tầng SQL). Chỉ mục tên nhóm đang bật đổi thành không trùng TRONG MỘT điểm đến. `loc_zone` không đổi.
2. **Điểm đến của một dịch vụ** = điểm đến của nhóm hiện hành; chưa xếp nhóm ⇒ điểm đến mặc định. MỘT view công bố của `catalog` (tên giữ chỗ `v_ctl_service_destination`) là nguồn duy nhất; không nơi nào tự tính lại.
3. **Dấu «nhóm thuê xe»:** `ctl_group` thêm một cột cờ, gieo 1 cho nhóm `TXE`; view `v_ctl_service_group` (hoặc một view công bố mới) mang cờ đó. Ba nơi của luật X3 (trigger của sổ đại lý, `NHOM_THUE_XE` và chỗ dùng nó ở `orders`, bất biến trong `scripts/audit-checks.mjs`) đọc cờ thay cho so chữ `'TXE'`. Form nhóm có ô đánh dấu, chỉ người giữ ô quyền sửa nhóm đổi được, có nhật ký.
4. Form nhóm dịch vụ và địa điểm thêm ô «Điểm đến» (hiện khi có từ hai điểm đến; giá trị mặc định là điểm đến mặc định). Người sửa là người đang giữ ô quyền của từng form; không ô quyền mới. Đổi điểm đến có nhật ký trước → sau.
5. Màn danh mục thêm lựa chọn lọc theo điểm đến và dòng nhắc số dịch vụ «Chưa phân loại» khi có từ hai điểm đến.

### Lát C. Một đơn một điểm đến (bản 1)

1. `orders` thêm cột mã điểm đến, bắt buộc, gieo mã của Khánh Hoà cho mọi đơn đang có. Không sửa được sau khi đơn rời trạng thái nháp (trigger).
2. **Lập, lưu đơn:** thân lệnh mang mã điểm đến (vắng ⇒ điểm đến mặc định, để mọi nơi gọi cũ chạy nguyên). Máy chủ kiểm trong đúng chỗ đang kiểm dịch vụ của thân: điểm đến đang bật; mọi dòng dịch vụ danh mục có điểm đến trùng; sai ⇒ 400 với câu ở mục 7. Dòng nhập tay không kiểm.
3. **`GET /api/catalog/for-order`** nhận tham số điểm đến (vắng ⇒ mặc định) và chỉ trả dịch vụ của điểm đến đó. Route tính thử hoa hồng của phần một dùng cùng luật kiểm.
4. **Form đặt đơn:** ô «Điểm đến» ở đầu, chỉ hiện khi có từ hai điểm đến đang bật; nhớ lựa chọn gần nhất trên máy; đổi khi đã có dòng dịch vụ thì hiện câu ở mục 7. Danh sách gợi ý nơi đón, nơi trả và «Chọn nhanh» xếp địa điểm của điểm đến của đơn lên trước; KHÔNG cấm địa điểm của điểm đến khác, máy chủ không kiểm điểm đến của nơi đón, nơi trả (điểm đến là nơi dịch vụ diễn ra).
5. **Danh sách đơn** thêm bộ lọc điểm đến; DTO đơn mang mã và tên điểm đến (trang đơn chỉ hiện khi có từ hai điểm đến). Màn đặt đơn của Đối tác theo đúng các luật này.
6. **Bất biến mới** (mức lỗi, mã lấy theo số kế tiếp lúc làm): mọi dòng dịch vụ danh mục của đơn lập sau ngày phát hành có điểm đến lúc lập trùng điểm đến của đơn. Vì nhóm đổi được điểm đến về sau, bất biến so với bản chụp trên dòng dịch vụ nếu người thi công chụp ở dòng, hoặc chỉ soát đơn chưa hoàn tất; người thi công chọn và nêu trong ADR.

### Lát D. Điều phối xe và «Chờ nhận» (bản 1)

1. `vc_trip` thêm cột mã điểm đến, bắt buộc, gieo mã của Khánh Hoà; đặt lúc tạo chuyến, không sửa.
2. Xếp một chặng lên chuyến: điểm đến của đơn chứa chặng phải trùng điểm đến của chuyến (kiểm ở máy chủ trong lệnh xếp; `van-chuyen` đọc điểm đến của đơn qua hàm đọc hẹp hoặc view công bố của `orders`, như các dữ kiện khác của chặng).
3. Lịch chung, bảng điều phối, danh sách chuyến, danh sách «Chờ nhận» và «Đơn của tôi» của hướng dẫn viên: bộ lọc điểm đến dùng chung một thành phần, nhớ theo máy, ẩn khi chỉ một điểm đến.
4. Tài xế chỉ thấy chuyến mình lái như hôm nay; không bộ lọc.
5. Chính sách điều phối (`vc_dispatch_policy`) không đổi: một bộ cho mọi điểm đến, nên bảng điều phối vẫn nạp một chính sách cho cả màn. Điểm dừng của chuyến không bị ràng theo điểm đến.

### Lát E. Tra cài đặt «riêng rồi chung» (bản 2)

1. Hai bảng `ord_pickup_slot_policy` (khung giờ đón) và `prc_transfer_fee_start` (ngày bắt đầu thu phí đưa đón) mỗi bảng thêm cột mã điểm đến, rỗng được. Dòng rỗng = «chung». Dòng đang có giữ rỗng.
2. **Một luật tra, một hàm cho mỗi module chủ:** dòng hiệu lực mới nhất có mã = điểm đến cần tra; không có thì dòng hiệu lực mới nhất có mã rỗng. Điểm đến đã đặt riêng muốn quay về chung thì thêm một dòng «dùng giá trị chung» (cách ghi do người thi công chọn; bảng chỉ thêm dòng).
3. Mọi chỗ đang đọc hai chính sách này nhận thêm điểm đến của ĐƠN: form đặt đơn và cổng lưu, xác nhận (khung giờ đón); `orders` và `pricing` ở chỗ đọc `ngayBatDauApPhiDon` (mã điểm đến đi như một tham số, `pricing` không đọc bảng của `locations`). Bản dự phòng `KHUNG_MAC_DINH` giữ là lưới cuối. Người thi công liệt kê đủ mọi chỗ đọc (kể cả bất biến trong `scripts/audit-checks.mjs` đang đọc kiểu «một dòng cho cả Nền tảng») trước khi sửa.
4. Hai màn cài đặt đang có thêm ô chọn «Chung cho mọi điểm đến» hoặc một điểm đến (hiện khi có từ hai điểm đến). Ô quyền của từng màn giữ nguyên.
5. Sổ vàng phí đưa đón hiện có chạy nguyên, không sửa đáp án; thêm ca hai điểm đến có ngày bắt đầu thu khác nhau.

### Lát F. Ảnh gửi khách theo điểm đến (bản 2)

1. Ảnh xác nhận và mọi giấy gửi khách đang dùng `THUONG_HIEU`, `KHAU_HIEU` đọc dòng thương hiệu và khẩu hiệu từ điểm đến của đơn. Hai hằng viết cứng thành giá trị gieo của Khánh Hoà ở bản 1, và bị gỡ khỏi mã ở bản 2.
2. Điểm đến chưa điền thì dùng của điểm đến mặc định.

## 13. Đối chiếu

- **Theo Oracle:** cấu hình thay cho sửa lõi (Oracle 5): điểm đến và mọi giá trị riêng là dữ liệu có ngày hiệu lực, tra theo bậc «riêng rồi chung» như cách Oracle tra giá trị cài đặt theo đơn vị rồi về mức toàn hệ thống. Bất biến sát dữ liệu (Oracle 3): «một đơn một điểm đến» và «chuyến một điểm đến» có cột chụp và trigger khoá. Quyền theo phạm vi dữ liệu (Oracle 4): Oracle sẽ tách theo đơn vị kinh doanh hoặc lãnh thổ; ở đây hoãn theo lời chủ 2-a và ADR-0010, vì chưa có đội riêng từng nơi.
- **Theo MWG:** một sự thật (T2): một view cho «dịch vụ thuộc điểm đến nào», một hàm tra cho mỗi chính sách. Chuẩn hoá trước, từng bước (T4): bản 1 chỉ dựng trục, không đổi hành vi khi có một điểm đến; bản 2 mới đụng cài đặt và tiền. Chủ sở hữu rõ (T5): `locations` giữ danh sách, mỗi module giữ cột và chính sách của mình.
- **Kernel 18:** dòng 3 (thêm «điểm đến» vào phần địa điểm; pháp nhân vẫn một), dòng 10 (chính sách có hiệu lực theo điểm đến), dòng 11 (danh mục tham chiếu có trục điểm đến). Dòng 4 không đổi. Tờ khai sửa cùng lần lưu của từng bản.
- **Chọn:** cách 1, hai bản. Lệch có tên: chưa có phạm vi quyền theo điểm đến (Oracle 4) cho tới khi có đội riêng; không thêm bậc hoa hồng theo điểm đến vì bậc «theo nhóm» đã đủ (đúng quy mô, C14).

## 14. Thứ tự thi công và cách kiểm

**Thứ tự.** Mỗi bản: ADR chủ duyệt → thi công → người kiểm độc lập → chủ nhập bản chính, triển khai. Phần ba làm sau phần một và phần hai, vì bản 1 chạm `orders`, form đặt đơn và danh mục mà hai phần kia cũng chạm.

**Tiêu chí nghiệm thu (viết trước, mỗi dòng thành bài kiểm đỏ trước xanh sau).**

- Bản 1:
  - Sau migration: mọi nhóm, địa điểm, đơn, chuyến mang mã của Khánh Hoà; đúng một điểm đến mặc định; không tệp nào trong `src/`, `web/` chứa mã đó.
  - Chỉ có một điểm đến: DOM của form đặt đơn, danh mục, danh sách đơn, bảng điều phối không có ô hay bộ lọc «Điểm đến»; mọi bài hiện có xanh nguyên.
  - Có hai điểm đến, một đang tắt: form nhóm, form địa điểm, danh sách đơn, bảng điều phối CÓ ô và bộ lọc; form đặt đơn KHÔNG có ô chọn.
  - Hai nhóm cùng tên ở hai điểm đến ⇒ được; cùng tên trong một điểm đến ⇒ bị chặn.
  - Đơn có dịch vụ của một nhóm mới mang dấu «nhóm thuê xe» (mã khác `TXE`) mà ghi nhà cung cấp mua lại ⇒ bị chặn ở trigger, ở máy chủ, và bất biến bắt được; nhóm `TXE` hành xử y như trước.
  - Đơn Phú Quốc có nơi đón là một địa điểm của Khánh Hoà ⇒ lưu được.
  - Thêm «Phú Quốc», một nhóm và một dịch vụ của nó: `for-order` với Khánh Hoà không trả dịch vụ đó, với Phú Quốc chỉ trả dịch vụ đó.
  - Lập đơn Phú Quốc mang một dịch vụ Khánh Hoà ⇒ 400; đơn nháp đổi điểm đến được, đơn đã xác nhận không.
  - Điểm đến đang tắt ⇒ không lập được đơn; đơn đã có vẫn xác nhận, sửa, hoàn tất được.
  - Tắt điểm đến mặc định ⇒ bị chặn ở cơ sở dữ liệu.
  - Đổi điểm đến của một nhóm ⇒ đơn cũ giữ điểm đến cũ.
  - Xếp chặng của đơn Phú Quốc lên chuyến Khánh Hoà ⇒ bị từ chối.
  - Người không phải Quản trị hệ thống gọi route quản điểm đến ⇒ 403.
- Bản 2:
  - Chưa đặt riêng: khung giờ đón và ngày bắt đầu thu phí của đơn Phú Quốc bằng giá trị chung; sổ vàng phí đưa đón không đổi đáp án.
  - Đặt khung giờ đón riêng cho Phú Quốc ⇒ đơn Phú Quốc theo khung riêng (form lẫn cổng lưu, xác nhận), đơn Khánh Hoà theo khung chung; thêm dòng «dùng giá trị chung» ⇒ Phú Quốc quay về khung chung.
  - Ngày bắt đầu thu phí riêng của Phú Quốc ở tương lai ⇒ đơn Phú Quốc xác nhận hôm nay không có phí đưa đón, đơn Khánh Hoà cùng ngày có phí như trước.
  - Ảnh gửi khách của đơn Phú Quốc mang dòng thương hiệu và khẩu hiệu của Phú Quốc; của Khánh Hoà y như hôm nay; `src/shared/order-confirmation.ts` không còn hai hằng viết cứng.
  - Mốc xếp xe, ba công tắc giờ đón, mức giảm phí theo cấp: đơn của hai điểm đến nhận cùng một giá trị.

**Bài học từ các bản trước:** route mới phải khai ở mọi danh sách rào (bảng «Hàng rào phải khai» trong `docs/superpowers/plans/2026-12-08-dang-ky-dung-ngay-ban-1-phieu-ngan-mot-nguoi.md`); cột mới vào `docs/data-dictionary.json` và `src/hang-du-lieu.test.ts`; form đặt đơn và gói Đơn hàng có trần cỡ gói.

**Kịch bản Chrome:** form đặt đơn, danh mục, bảng điều phối ở hai trạng thái (một điểm đến, hai điểm đến), khổ 390 và 1280.

## 15. Để lại cho người thi công

Tên bảng, cột, view, route, ô quyền là tên giữ chỗ. Người thi công chọn: cách ghi «quay về giá trị chung» trong bảng chính sách chỉ-thêm; chụp điểm đến ở dòng dịch vụ hay chỉ ở đơn; `van-chuyen` đọc điểm đến của đơn qua view hay hàm đọc hẹp; thành phần bộ lọc dùng chung đặt ở đâu; dấu «nhóm thuê xe» đi qua view đang có hay view mới. Số migration và số ADR đặt lúc thi công.

## 16. Chưa chắc, chưa kiểm

- Bản chạy thật đang có những nhóm, khu vực đón, địa điểm nào ngoài dữ liệu gieo: chưa kiểm (không đổi thiết kế; tất cả nhận Khánh Hoà).
- Có dịch vụ hay địa điểm nào đang bán mà thực ra ở ngoài Khánh Hoà (ví dụ tuyến Đà Lạt từng được nhắc khi bàn giá thuê xe): chưa kiểm. Có thì sau bản 1 chuyển nhóm đó sang điểm đến đúng bằng tay.
- Ngoài luật X3 của nhóm Thuê xe, có luật nào khác nhận ra một nhóm bằng mã viết cứng không: đã tìm chữ `TXE`, chưa quét các mã nhóm khác. Người thi công quét mọi mã nhóm gieo ở `migrations/0055_nhom_dich_vu.sql` trong `src/`, `scripts/`, `migrations/` trước Task 1.
- Mốc xếp xe chung: nơi mới có giờ tour rất sớm hoặc xe của đối tác thì mốc 6 giờ có thể không hợp; khi đó tách mốc khỏi dòng luật tài xế là một việc riêng.
- Chưa đo trần cỡ gói của form đặt đơn và gói Đơn hàng sau khi thêm ô và bộ lọc.
- Phân quyền theo điểm đến, xe theo điểm đến, báo cáo tiền theo điểm đến: chưa làm; khi có đội riêng ở nơi mới thì mở lại theo ADR-0010.
