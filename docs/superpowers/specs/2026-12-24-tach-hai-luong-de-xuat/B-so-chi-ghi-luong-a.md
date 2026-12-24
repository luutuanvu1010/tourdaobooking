# Đề xuất quyết định B: Sổ của Công ty chỉ ghi luồng A (tiền khách trả đối tác ra khỏi sổ; bước chốt ghi thẳng số đối tác nợ)

- Trạng thái: đề xuất, chờ chủ duyệt. AI soạn, không tự duyệt. Chưa có số ADR (phiên trên máy của chủ đặt số khi chép vào docs/adr/). Mã được đọc: 9418fd4d.
- Xây trên lỗ đang hở: HC-5.19, HC-4.2; cần câu cho phép kèm lời duyệt. Lý do người soạn ghi: migration chỉ thêm (một cột, hai mã loại dòng, trigger), không sửa dòng dữ liệu nào; hai loại dòng mới do lệnh chốt của máy sinh; riêng nút «Công ty trả» là lệnh một người ghi (câu 2).

## 1. Tóm tắt cho chủ

**Đổi gì.** Với đơn của đối tác xác nhận từ ngày bật luật mới, sổ của Công ty chỉ còn ghi tiền giữa Tour Đảo và đối tác:

1. Tiền khách lẻ trả cho đối tác (kể cả ô «Khách thanh toán trước», «Khách đặt cọc cho đối tác») không còn thành khoản thu, không còn ghi đối tác «đang giữ».
2. Nút «Đã chuyển tiền» bỏ dòng «Khách đã trả bạn … ₫».
3. Bước «Đối tác đã trả đủ» ghi thẳng một dòng «đối tác phải trả theo giá đại lý», kèm dòng «Tour Đảo đã thu hộ» nếu phía Tour Đảo có thu của khách. Không còn dòng hoa hồng, không còn khoản máy tự ghi.
4. «Hoàn thành» chỉ hỏi: còn ai nợ Công ty ở đơn này không.
5. Có nút «Công ty trả» để trả lại phần Tour Đảo nợ đối tác.

**Vì sao.** Mục tiêu bạn nêu 24/12: tách hai luồng, không theo dõi nợ giữa đối tác và khách.

**Được.** Đối tác không phải khai số của khách mới trả được tiền. Sau bước chốt, Sổ công nợ và Phiếu công nợ là một số.

**Mất.** (a) Trước bước chốt, Sổ công nợ vẫn không ghi đối tác đang nợ; xem ở Phiếu công nợ và thẻ «Đối tác nợ». (b) Đơn luật mới đã chốt: sửa khoản thu, hoàn tiền cho khách, phân định trách nhiệm tạm bị từ chối, phải đi yêu cầu điều chỉnh hai người; khi đó biên nhận của khách và số hướng dẫn viên cần thu không sửa theo được. (c) Thôi chặn bước chốt vì «cọc còn ở tay đối tác» (lời bạn 12/11). (d) Đơn xác nhận trước ngày bật chạy luật cũ tới khi xong.

**Cần bạn quyết:** ba câu ở mục 6. Đề nghị phát hành một bản, sau đề xuất A, cùng đề xuất C.

## 2. Quyết định

«Đơn dấu 1» = đơn mang dấu luật mới (Đ1); Đ2 đến Đ13 chỉ nói về đơn này. «Dòng nghĩa vụ», «dòng thu hộ» = hai loại dòng sổ mới (tên trên màn: câu 3).

- **Đ1. Dấu theo đơn.** Cột mới `orders.agent_ledger_basis`; câu xác nhận ghi một lần, không đổi sau đó: 1 khi bên đặt là «đối tác trả phí» (dùng lại vị từ của dấu phí đưa đón) và luật mới đang bật (một hằng trong mã); còn lại 0. Đơn «Khách lẻ» và đơn xác nhận trước ngày bật giữ luật cũ. Mọi nơi đọc hỏi một hàm thuần; với nháp, hàm trả lời theo bên đặt hiện tại (khuôn của dấu phí). **Đổi bên đặt sau xác nhận:** đơn dấu 1 chỉ đổi được sang hồ sơ cũng là «đối tác trả phí», có phí đưa đón hay không; khác thì từ chối bằng câu rõ. (Hôm nay đơn không có phí vẫn đổi được sang hồ sơ chỉ «Khách lẻ»; khi đó dấu sai nghĩa.)
- **Đ2. Tiền khách trả phía đối tác không vào sổ:** không khoản thu, không dòng giữ hộ, không dấu chờ đối chiếu. «Phía đối tác» (một hàm): người thu là bên đặt, hoặc người ghi là tài khoản giữ quyền Đối tác.
  - **Số «khách đã trả, đã đặt cọc cho đối tác» khai trên đơn:** đơn **vẫn xác nhận bình thường**; lô xác nhận không sinh khoản thu, không sinh dòng sổ, không cổng nào của `billing` chạy vì số đó. Số ở lại trên đơn; nơi lưu và luật sửa do đề xuất C định; không đường nào của `billing` đọc nó.
  - **Ba lệnh bị từ chối bằng câu rõ** khi người thu, người giữ là phía đối tác: (1) «Nhập khoản thu», gồm cả tài khoản giữ quyền Đối tác khai «Công ty thu» tiền mặt (sinh dòng giữ hộ trên chính người khai); (2) «Sửa khoản thu đã ghi»; (3) «Chuyển tiền sang đơn mới». Lệnh (3) còn bị từ chối khi đơn nhận đang có số «khách đã trả đối tác» lớn hơn 0 (đề xuất C thêm; gốc lắp ráp tiêm điều kiện, `billing` không tự đọc cột).
  - **Ba đường ghi không còn:** (4) khoản khai kèm lệnh nộp tiền; (5) lô «công nhận lời khai» khi xác nhận khoản nộp; (6) khoản máy tự ghi ở bước chốt.
  - **(7) Lớp cơ sở dữ liệu:** không nhận khoản thu vai bên đặt, dòng giữ hộ của bên đặt, dòng hoa hồng, dòng giảm giá bên đặt chịu.
- **Đ3. Lệnh nộp tiền** («Đã chuyển tiền», văn phòng ghi thay) chỉ gồm số tiền, ngày chuyển, biên lai; trần vẫn là Công nợ còn lại trừ khoản đang chờ. Xác nhận: sổ có đúng một dòng nộp mang dấu «nộp theo công nợ đại lý». Từ chối: sổ không còn gì.
- **Đ4. Trước bước chốt**, sổ của bên đặt chỉ có dòng phí đưa đón (như hôm nay) và dòng nộp («Nộp trước»). Số nợ đọc từ hàm «Công nợ đại lý», công thức không đổi: Đã thu = tiền phía Tour Đảo đã nhận của khách + tiền đối tác đã nộp.
- **Đ5. Bước chốt ghi thẳng**, cùng lô với phiếu chốt: (a) dòng nghĩa vụ, bên đặt nợ Công ty, bằng tổng giá đại lý (cùng hàm của Phiếu công nợ); (b) dòng thu hộ, Công ty nợ bên đặt, bằng đúng phần «tiền phía Tour Đảo đã nhận của khách» mà hàm «Công nợ đại lý» tính sát trước lô (Đã thu trừ tiền đối tác đã nộp), nếu lớn hơn 0; (c) dòng giá vốn như cũ. Không dòng hoa hồng, giảm giá bên đặt chịu, khoản máy ghi. Vì dựng như vậy, sau lô số dư sổ của bên đặt luôn bằng Công nợ còn lại đọc sát trước lô. Chỉ dòng thu hộ được làm sổ đổi dấu (Công ty nợ lại đối tác).
- **Đ6. Điều kiện bấm bước chốt.** Giữ: tới ngày đi, bản chụp hoa hồng đủ và ghi đúng bên đặt, không còn khoản chờ Kế toán xác nhận hay chưa rõ người thu, Công nợ còn lại ≤ 0. **Siết một:** còn khoản thu nào của đơn chưa được tính vào «Đã thu» thì chưa chốt («Công ty thu» tiền mặt chờ Kế toán xác nhận; cọc chuyển từ đơn huỷ mà người giữ chưa nộp). Lý do: sau chốt số đọc từ sổ (Đ7), tiền nằm ngoài dòng thu hộ sẽ không được trừ cho đối tác. **Bỏ hai** (câu 1): «cọc trả sau còn ở tay đối tác» (sổ không còn dữ liệu để xét) và «khách trả dư» (chỉ còn tính được bằng cách so tiền phía Tour Đảo thu với giá bán lẻ).
- **Đ7. Sau bước chốt, số của đơn đọc từ sổ:** hàm «Công nợ đại lý» vẫn là cửa duy nhất, trả Công nợ còn lại = số dư sổ giữa bên đặt và Công ty (không tính dòng phân định). Phiếu sau chốt vẫn cộng đúng: Tổng công nợ (dòng nghĩa vụ ròng + phí) − Đã thu (thu hộ ròng + tiền đối tác đã nộp) + một dòng mới «đã trả lại đối tác» (tên: câu 3) = Công nợ còn lại. Lý do: công thức hôm nay không đổi số khi Công ty trả lại đối tác (mục 3.3).
- **Đ8. «Hoàn thành»** bấm được khi không bên nào còn nợ Công ty ở đơn theo sổ; bỏ vế «đã thu bán lẻ bằng phải thu». Khoản Công ty còn nợ không chặn.
- **Đ9. Lệnh sau bước chốt (phương án nhỏ nhất).** Sửa mức hoa hồng, số đối tác phải trả, số đã thu hộ: yêu cầu điều chỉnh có người thứ hai duyệt, trên hai loại dòng mới; loại «Hoa hồng», «Giảm giá bên đặt chịu» bị từ chối. «Sửa khoản thu đã ghi», hoàn tiền cho khách, «Phân định trách nhiệm»: từ chối bằng câu rõ (trước bước chốt vẫn chạy như hôm nay). Hệ quả: sau chốt không còn lệnh ghi hoàn tiền cho khách; điều chỉnh sổ không đổi khoản thu, nên biên nhận và số hướng dẫn viên cần thu (đề xuất C) sai mãi ở ca đó. Ghi nợ cho bên gây lỗi ở đơn đã chốt: **để sau**, vì luật phân định dựa trên «đã thu bán lẻ bằng phải thu».
- **Đ10. Trả lại phần Tour Đảo nợ đối tác.** Nút «Công ty trả» ở trang chi tiết một bên của Sổ công nợ, theo từng đơn của nhóm «Công ty nợ bên này»; lệnh đã có, ô quyền không đổi, trần là số Công ty đang nợ theo sổ. «Nộp trước» không trả bằng nút (giữ quyết định 0281), thêm lớp cơ sở dữ liệu. Bù sang đơn khác: **để sau** (quyết định đối soát riêng).
- **Đ11. Sổ công nợ, bảng kiểm khoá tháng.** Đơn dấu 1 không nằm ở nhóm «đang giữ»: số dương theo sổ (phí chưa nộp, nợ tăng sau chốt) vào nhóm riêng (câu 3); số âm trước chốt là «Nộp trước», sau chốt hoặc ở đơn huỷ là «Công ty nợ». Cộng theo từng đơn, không bù với đơn luật cũ của cùng đối tác. Bảng kiểm khoá tháng tách «Nộp trước» khỏi «Số dư». Câu chặn xoá hồ sơ giữ nguyên.
- **Đ12. Hai nhóm đơn còn theo luật bán lẻ.** Đơn dấu 0 giữ như hôm nay; đường cũ còn nguyên nên không kẹt thêm. Đơn dấu 1 **luôn theo công nợ đại lý**: bước chốt, trang đơn và trần khoản nộp không hỏi điều kiện kênh thu nữa (hôm nay nhóm «dấu Tắt, người lập khác bên đặt» bị trả về luật bán lẻ, khoản nộp vướng trần cũ). Bản chụp ghi bên được hưởng khác bên đặt: thêm một lý do chặn riêng ở bước chốt, Kế toán xử lý (câu: câu 3); hôm nay không có lý do đó, đơn rơi về «Còn thiếu» theo giá bán lẻ.
- **Đ13. Đơn huỷ.** Không đòi khoản khách đã đưa đối tác. Phần đối tác đã nộp thành «Công ty nợ», trả bằng nút. Tiền phía Tour Đảo đã thu của khách giữ luật đơn huỷ hiện có.
- **Đ14.** Một bản phát hành; đơn đang mở theo lối (a) (mục 9).

## 3. Ví dụ «xong khi»

«Hàm thật» = chạy hàm thuần của `src/modules/billing/rules.ts` ở 9418fd4d (`soDuCap`, `nopTruocChoChot`, `tinhConLai`, `kiemQuyetToan`, `lyDoChuaHoanThanh`…), chưa chạy đường có cơ sở dữ liệu. «Đi tay» = cách ghi mới, chưa có mã.

**3.1 Đơn mẫu:** bán lẻ 1.050.000 ₫, mức 5 %, giá đại lý 997.500 ₫, khách trả trước cho đối tác 500.000 ₫.

| Lúc | Sổ ghi (bên đặt với Công ty) | Màn Sổ công nợ | Phiếu công nợ | Nguồn |
|---|---|---|---|---|
| 1. Xác nhận | không dòng | không có hàng | còn 997.500 | hàm thật |
| 2. Khách trả trước đối tác 500.000 | không dòng, không khoản thu | không có hàng | còn 997.500 | hàm thật |
| 3. Đối tác chuyển 997.500, Kế toán xác nhận | dòng nộp 997.500 | «Nộp trước 997.500 ₫» | còn 0 | hàm thật |
| 4. Bước chốt | thêm dòng nghĩa vụ 997.500; số dư 0 | không còn hàng | còn 0 | loại dòng đi tay, phép cộng hàm thật |
| 5. «Hoàn thành» | bấm được | | | hàm thật khi bỏ vế bán lẻ; để nguyên thì bị chặn (đã thu 0 ₫ khác phải thu 1.050.000 ₫) |

500.000 ₫ không ở cột nào. Hôm nay cùng đơn này sổ ghi lần lượt 0; đang giữ 500.000; 1.050.000; 52.500; 0.

**3.2 Ca có phí:** giá đại lý 900.000 ₫ + phí 50.000 ₫. Xác nhận: sổ +50.000 (dòng phí), Phiếu còn 950.000. Nộp 950.000: sổ −900.000, «Nộp trước 900.000 ₫», Phiếu còn 0 (hàm thật). Bước chốt: thêm nghĩa vụ 900.000, sổ về 0 (đi tay).

**3.3 Hướng dẫn viên thu hộ (SV-PD-41):** đối tác nợ 950.000 ₫ (dịch vụ 1.000.000, hoa hồng 100.000, phí 50.000); hướng dẫn viên thu tiền mặt của khách 1.000.000 ₫.

| Lúc | Sổ của đối tác | Phiếu công nợ | Nguồn |
|---|---|---|---|
| Trước chốt | +50.000 (phí); hướng dẫn viên giữ 1.000.000 | Tour Đảo cần trả lại 50.000 | hàm thật |
| Bước chốt | + nghĩa vụ 900.000, + thu hộ 1.000.000 ⇒ **−50.000**, «Công ty nợ 50.000 ₫» | −50.000 | đi tay; khớp sổ vàng; thiếu dòng thu hộ ra +950.000 |
| «Công ty trả» 50.000 | 0 | Tổng 950.000 − Đã thu 1.000.000 + đã trả lại 50.000 = 0 (Đ7) | hàm thật: lệnh được nhận; công thức hôm nay vẫn ra −50.000 |
| «Hoàn thành» | chặn tới khi hướng dẫn viên nộp 1.000.000 | | hàm thật |

**3.4 Huỷ sau khi đối tác đã chuyển 997.500 ₫:** sổ −997.500; màn đổi từ «Nộp trước» sang «Công ty nợ 997.500 ₫»; đơn huỷ không có Phiếu; lệnh «Công ty trả» 997.500 được nhận (hàm thật). Tour Đảo không đòi 500.000 ₫ khách đưa đối tác.

**3.5 Bớt khách sau khi đã chuyển đủ** (đơn 3.1 có 2 khách, bớt còn 1; nợ mới 498.750 ₫): trước chốt sổ vẫn «Nộp trước 997.500 ₫», Phiếu ghi Tour Đảo cần trả lại 498.750; lệnh «Công ty trả» bị từ chối bằng câu của quyết định 0281 (hàm thật), chỉ còn yêu cầu điều chỉnh. Bước chốt: thêm nghĩa vụ 498.750, sổ −498.750, «Công ty nợ 498.750 ₫», nút dùng được (dòng mới đi tay; trần hàm thật).

## 4. Thay, sửa điều nào của quyết định cũ và lời chủ cũ

Chỉ áp cho đơn dấu 1; đơn dấu 0 giữ nguyên.

| Nguồn | Điều | Nguyên văn ngắn | Thay bằng |
|---|---|---|---|
| ADR-0026; 0079 | điều 4; điều 3 | «ai cầm thì người đó có dòng tiền đang giữ hộ… kể cả… đại lý tự thu cọc» | phía đối tác không có dòng (Đ2); nhân viên, quầy giữ |
| ADR-0079 | điều 2 (C1 = A), điều 6 | «`HOA_HONG`… Tour Đảo nợ người hưởng» | cặp dòng của Đ5, gần phương án B từng trình; `GIA_VON` giữ |
| Lời chủ 1/10 (nguồn 0079, 0080) | U3 | «bù trừ hoa hồng với tiền đại lý đang giữ» | hết; vế «đơn "Đã giao" thì sổ ghi ngay ai nợ ai» **giữ** |
| ADR-0025; 0088; 0116 | điều 3, 7; đ1–đ5, đ9 | «Đã giao khi đã thu = phải thu»; «Thay lần thu»; hoàn sau Đã giao qua phân định | Đ6, Đ8; sau chốt: từ chối (Đ9) |
| ADR-0182 | Đ2 mục 9 (chủ chọn b1, 12/11) | «Khách đã trả bạn X ₫»; «Không thêm loại dòng sổ mới» | bỏ, thêm hai loại dòng; gần (b2) đã loại, chủ đổi bằng lời 24/12 |
| ADR-0246 | Đ3 gạch 2, 4, 5; Đ4 | «một lần bấm này công nhận luôn rằng khách đã trả đối tác» | bỏ; ai ghi thay, biên lai, tách người: giữ |
| ADR-0132; 0159, 0197; 0274, 0275 | lời khai, ô cọc, ô trả trước | ô khai thành khoản thu, dòng giữ hộ | không vào sổ (C định nơi lưu); 0132 giữ cho quầy |
| ADR-0279 | Đ1 mục 4–8 | «máy chủ tự thêm một khoản thu X» | bỏ |
| ADR-0280 | Đ1 mục 3, 9; Đ3 mục 5 | «kể cả «cọc trả sau còn ở tay đại lý»»; hai nhóm đơn | Đ6, Đ12; R-BIL-13 đổi (mục 10) |
| Lời chủ 12/11 | «Chặn tới khi nộp» | cọc trả sau ở tay đối tác thì chưa chốt | thôi áp (câu 1) |
| ADR-0089; lời chủ 2/10 | đ6, đ11, đ12 | «Đơn của đối tác mà đại lý cầm cọc… mặc định trừ vào kỳ đối soát» | không đòi (chủ chọn 24/12); chuyển cọc: Đ2 lệnh 3 |
| ADR-0281 | Đ2 mục 2, 6; Đ3 mục 4 | «Không dựng nút «công ty trả» ở lần này» | Đ10, Đ11; Đ1, Đ3 của 0281 giữ |
| ADR-0251 | Q1.4 (mã đang hẹp: chỉ chặn đơn có phí) | đổi khách «sang bên đặt không phải đối tác bị từ chối» | đơn dấu 1: chặn cả khi không có phí (Đ1) |
| ADR-0183 (proposed) | cả văn bản | ô cọc, «Thu hộ đối tác» | B không dựa vào; nên rút hoặc viết lại theo C |

## 5. Không làm ở quyết định này

- Hai cửa lập riêng, module riêng cho luồng B; nơi lưu số khách trả đối tác, biên nhận, số hướng dẫn viên cần thu (đề xuất C).
- Cửa mở vé và hạn mức trả sau (đề xuất A).
- Đơn «Khách lẻ» do nhân viên lập (phần 2b): mang dấu 0, giữ nguyên.
- Dời mốc ghi nợ về lúc xác nhận; bù nợ giữa các đơn; một lần chuyển tiền cho nhiều đơn; chính sách phí huỷ.
- Chuyển đơn đang mở sang luật mới; sửa dòng sổ cũ; bảng giá đại lý riêng; trần giảm giá cho khách.

## 6. Câu hỏi cho chủ

**Câu 1. Bỏ hai điều kiện chặn bước chốt thuộc về tiền của khách** («cọc trả sau còn ở tay đối tác», lời bạn 12/11; «khách trả dư»)?
- (a) Bỏ cả hai ở đơn luật mới (khuyến nghị). Được: bước chốt chỉ xét nợ với Tour Đảo. Mất: thay lời 12/11; phía Tour Đảo lỡ thu quá giá bán lẻ thì phần dư thành «Tour Đảo nợ lại đối tác», không chờ hoàn cho khách; sau chốt cũng không còn lệnh ghi hoàn tiền cho khách (Đ9).
- (b) Bỏ điều kiện cọc, giữ «khách trả dư». Được: Tour Đảo không cầm tiền thừa của khách qua bước chốt. Mất: bước chốt còn đọc giá bán lẻ.
- Giữ điều kiện cọc thì không làm được: sổ không còn ghi cọc ở tay đối tác.

**Câu 2. Trả lại phần Tour Đảo nợ đối tác bằng cách nào ở lượt này?**
- (a) Nút «Công ty trả» cho phần sổ ghi Công ty nợ thật (sau bước chốt, hoặc đơn huỷ); trước bước chốt tiền nộp dư chỉ trả qua yêu cầu điều chỉnh hai người (khuyến nghị). Được: nhỏ, giữ quyết định 22/12. Mất: bớt khách sau khi đã nộp thì đối tác chờ tới ngày đi, hoặc cần hai người.
- (b) Như (a), thêm: trước bước chốt được trả ngay phần nộp vượt số nợ hiện hành. Được: trả sớm. Mất: trần này chỉ máy chủ canh.
- (c) Chưa dựng nút, mọi lần trả lại cần hai người. Được: không lệnh trả tiền nào một người ghi. Mất: chậm ở ca thu hộ dư, huỷ sau khi nộp.

**Câu 3. Chữ trên màn** (chi tiết Sổ công nợ, yêu cầu điều chỉnh).
- Dòng nghĩa vụ: «Đối tác phải trả theo giá đại lý» (khuyến nghị) / «Tiền dịch vụ theo giá đại lý» / «Mua theo giá đại lý» (gợi mua đi bán lại; nên hỏi Kế toán về chứng từ, thuế).
- Dòng thu hộ: «Tour Đảo đã thu hộ» (khuyến nghị) / «Tiền khách trả qua Tour Đảo» / «Tour Đảo thu của khách».
- Nhóm số dương của đơn luật mới: «Đối tác nợ theo sổ» (khuyến nghị) / «Phải trả đã ghi sổ» / để chung «đang giữ».
- Dòng mới trên Phiếu sau chốt (Đ7): «Tour Đảo đã trả lại đối tác» (khuyến nghị, cùng chữ với «Tour Đảo cần trả lại đối tác») / «Công ty đã trả lại» / «Đã hoàn lại đối tác».
- Câu chặn khi bản chụp ghi sai bên (Đ12): «Hoa hồng của đơn đang ghi cho bên khác bên đặt — Kế toán lấy lại hoa hồng theo bảng mức.» (khuyến nghị) / chủ sửa chữ.

## 7. Đối chiếu

- **Theo Oracle** (`docs/Ref/Oracle-crm-triet-ly-va-checklist.md`): mỗi số tiền một hàm (Oracle 1): Đ4, Đ7 giữ một cửa đọc. Một lệnh, một lô (Oracle 2): hai dòng mới nằm trong lô chốt. Luật sát dữ liệu (Oracle 3): dấu của đơn, việc cấm dòng phía đối tác, chiều của dòng mới có trigger; nhưng **số tiền** của dòng nghĩa vụ và trần khoản nộp chỉ canh ở mã cộng kiểm định kỳ (dòng thu hộ có lưới ở phiếu chốt).
- **Theo MWG** (`docs/Ref/MWG-5-tru-cot.md`): một sự thật (T1, T2); đối tác không còn phải khai số của khách (T3). Từng bước nhỏ, quy trình ngoài đời trước (T4): **lệch**, vì gộp phần 3 và 4 vào một bản; cần Kế toán xác nhận bằng văn bản cách trả lại đối tác và chữ trên chứng từ trước khi thi công. Không bảng mới, không module mới.
- **Kernel 18** (`docs/kernel-18.md`): chạm dòng 9, 10, 13; dòng 6 qua C. Tờ khai sửa dòng 10, 13 cùng lần lưu thi công.
- **Hiến chương** (`docs/ARCHITECTURE.md` Phần I): 1.1 (đối tác không giữ tiền của Tour Đảo, họ nợ Tour Đảo); 4.2 (dòng sinh từ sự kiện chốt); 4.3 (một sổ: giữ); 5.1 (lệch nêu trên, cùng loại đã duyệt ở ADR-0079 điều 6, ADR-0280 Đ3 mục 3); 5.4 (một cửa, hai quãng trước và sau chốt); 5.6 (thêm một dấu chụp); 5.17 (ca sổ vàng mới phải được xác nhận trước khi nhận mã); 5.23 (không giá trị tự khai nào của đối tác còn vào sổ).
- **Chọn:** Cách Chốt, ghi thẳng, theo dấu từng đơn. Lỗi thật nó chặn: tiền khách bị ghi thành nợ của đối tác; đối tác phải khai «khách đã trả» mới nộp được. **Chỗ lệch cần chủ chấp nhận rõ:** (1) Hiến chương 5.1 cho hai con số trên; (2) MWG T4; (3) thay lời chủ 12/11; (4) ba lệnh sửa sai sau chốt tạm đóng.

## 8. Cửa một chiều hay hai chiều; cách lùi

- **Hai chiều với đơn chưa xác nhận:** đặt hằng bật về «tắt» rồi phát hành; đơn xác nhận sau đó mang dấu 0, chạy luật cũ.
- **Một chiều với đơn đã mang dấu 1:** dấu không đổi được, sổ chỉ-thêm, đường đọc hai loại dòng mới phải giữ mãi.
- **Phát hành lại bản cũ khi đã có đơn dấu 1: không dùng được cho các đơn đó, chỉ sửa tiến.** Trigger của Đ2 vẫn nằm ở cơ sở dữ liệu sau khi lùi mã. Bản cũ bấm bước chốt sẽ chèn khoản máy ghi vai bên đặt và dòng hoa hồng (`src/modules/billing/service.ts:794-797`, `:785`), nên cả lô bị huỷ; lệnh nộp tiền của bản cũ kèm khoản «Khách đã trả bạn» cũng bị chặn. Đơn dấu 1 chỉ nộp tiền và chốt được bằng bản mới. Đơn đã chốt kiểu mới thì bản cũ đọc sai và không «Hoàn thành» được (suy từ đọc mã, chưa chạy).

## 9. Chuyển tiếp và thứ tự phát hành

- **Thứ tự cứng (người điều phối quyết):** vá lỗ L1 trước (việc riêng, vì mã lệch ADR-0182 Đ1 mục 6) → A áp **một luật cho cả ba nhóm đơn**, kể cả đơn do người của tổ chức đối tác lập → B cùng C. Nếu A giữ cửa cũ cho nhóm đó thì đơn dấu 1 của họ khoá vé mãi: cửa cũ đòi sổ bán lẻ thu đủ (`src/modules/billing/dat-coc.ts:94-100`). B và phần tối thiểu của C lên **cùng một bản**: thiếu C thì số «cần thu» của hướng dẫn viên ở đơn dấu 1 thành cả giá bán lẻ, dễ thu trùng.
- **Một bản cho cả phần 3 và 4 (khuyến nghị).** Nếu tách hai bản thì bản đầu chưa đặt được lớp (7) của Đ2, vì bước chốt kiểu cũ còn phải ghi khoản máy ghi và dòng hoa hồng. Số dư vẫn về 0 (hàm thuần), nhưng mỗi lần chốt máy lại ghi vào sổ «khách đã trả đối tác» bằng cả giá bán lẻ (1.050.000 ₫ ở đơn mẫu), đúng thứ cần bỏ; sinh một dạng dữ liệu thứ ba phải đọc mãi; C phải xử riêng khoản máy ghi; «Hoàn thành» vẫn đòi số bán lẻ. Cái giá: bản lớn hơn. Giảm rủi ro: thi công và kiểm theo hai lát; phát hành với hằng đang tắt, thử một đơn rồi mới bật; phát hành đầu tháng, ngay sau khi khoá sổ.
- **Đơn đang mở: lối (a)**, đơn đã xác nhận giữ luật cũ tới khi xong. Lý do: không sửa dòng dữ liệu nào; dấu giữ nghĩa «ghi một lần lúc xác nhận». Cái giá: các đơn đó vẫn có dòng «Khách đã trả bạn».
- **Số liệu phải đọc từ bản chạy thật trước khi phát hành** (lệnh chỉ đọc, phiên trên máy của chủ): số đơn đã xác nhận chưa chốt, theo ngày đi trước và sau ngày phát hành, ngày đi xa nhất; trong đó số đơn có khoản thu hoặc dòng giữ hộ của bên đặt, có khoản nộp đang chờ, có tiền phía Tour Đảo thu hộ; số đơn thuộc hai nhóm của ADR-0280 Đ1 mục 9. **Ngưỡng xét lại** (người soạn đề nghị): hơn 30 đơn luật cũ có ngày đi sau ngày phát hành, hoặc ngày đi xa nhất quá 45 ngày, thì trình chủ lối (c).

## 10. Cho người thi công

`B/` = `src/modules/billing/`, `M/` = `migrations/`. Việc lớn: đỏ trước xanh sau, người kiểm độc lập, chạy e2e.

**Mã:** dấu ở `src/modules/orders/chang-hanh-khach-repo.ts:537-543` (dùng lại `VE_BEN_DAT_HUONG` `:523`), hàm thuần theo khuôn `src/shared/phi-ben-dat.ts`; nộp tiền `B/khoan-nop.ts:66-77`, `:145-189`, `:243-277`; ô khai lúc xác nhận `src/modules/orders/xac-nhan-chung.ts:375-395` (đơn sẽ mang dấu 1: không câu nào, khuôn `phiSoChoLenh`), `B/dat-coc.ts:108-147`; khoản thu `B/service.ts:266-298`, `B/rules.ts:657-675`, `B/coc.ts:302-351`, `B/thay-lan-thu.ts`; bước chốt `B/service.ts:762-802` (bỏ nhánh máy ghi `:794-797`, thay `sinhPhieuDaGiao` `:785`), `:553`, `B/rules.ts:860-878`, `:1062-1157` (hai điều kiện ở `:1124-1127`), `web/order.ts:1256-1265`; «Hoàn thành» `B/service.ts:836-873`, `B/rules.ts:1179-1208`; hàm «Công nợ đại lý» `B/cong-no-dai-ly.ts:83-119`, `B/rules.ts:33`; đơn dấu 1 không qua vị từ `theoCongNoDaiLy` (`B/rules.ts:1151-1157`) ở bước chốt, trang đơn và `B/khoan-nop.ts:259-263`; đổi bên đặt `src/modules/orders/index.ts:2573-2576`, `src/modules/orders/repository.ts:1916-1917`; sau chốt `B/dieu-chinh.ts:23-27`, `B/phan-dinh.ts:259`, `B/service.ts:1099-1105`; «Công ty trả» `B/service.ts:1016-1077`, `B/rules.ts:339-372`, nút ở `web/so-cong-no.ts`; Sổ và khoá tháng `B/rules.ts:969-1029`, `B/service.ts:1298-1409`, `B/repository.ts:143-154`, `web/khoa-thang.ts:134-140`.

**Màn và chữ của form «Đã chuyển tiền» (thuộc B, cả đường văn phòng ghi thay):** `web/khoan-nop-ui.ts:96-113`, `:151` (dòng «Khách đã trả bạn … ₫», «Khách đã trả đối tác … ₫», trường `khachDaTra`), gọi từ `web/order.ts:1544`; `src/shared/contracts.ts:3463-3496`; chữ ở `src/shared/cong-no-dai-ly.ts:52`, `:63` và `src/shared/bang-tham-chieu-khai-niem.ts:1475`, `:1482`; nơi dựng phiếu `src/modules/receipt/index.ts:120`; danh sách khoản nộp chờ `B/index.ts:526`. Đơn dấu 0 giữ form cũ.

**Migration: MỘT tệp chung với đề xuất C** (người điều phối quyết; số đặt lúc gộp, sau khi liệt kê mọi nhánh chưa gộp). Mọi bước là thêm, hoặc đổi chỉ cho đơn dấu 1, nên không cần bản thu gọn:
1. Cột `orders.agent_ledger_basis` (của B) và cột «nhờ thu hộ» (của C), cho phép trống, không điền cho đơn cũ; trigger gác dấu (khuôn `M/0224:40`); dựng lại **đúng một lần** mỗi trigger liệt kê cột của `orders`, chép từ bản mới nhất: `orders_delivered_lock` (`M/0225:37`), `orders_trash_frozen_update` (`M/0225:73`, gốc `M/0196:134`); vế gác của câu đổi bên đặt; view công bố `v_ord_so_luong_a`.
2. Hai mã ở `bil_debt_kind`, đề nghị `MUA_GIA_DAI_LY`, `THU_HO`.
3. Dựng lại, thêm vế «đơn dấu 1»: `bil_posting_delivered_paid` (`M/0045:234`; miễn vế so tiền, giữ vế người thu chưa rõ), `bil_posting_completed_due` (`M/0135:236`), `bil_refund_within_held` (`M/0224:118`; bỏ hai loại mới).
4. Trigger mới: lớp (7) của Đ2; hai loại mới chỉ ở đơn dấu 1, chỉ ở phiếu chốt hoặc phiếu điều chỉnh. **Chỉ dòng của phiếu chốt** bị ràng (khuôn `M/0112:47-65`): đúng chiều, tối đa một dòng mỗi loại, dòng nghĩa vụ không vượt `gross_snapshot`, dòng thu hộ bằng tổng khoản thu ròng của đơn (lưới của điều kiện siết ở Đ6). Dòng của phiếu điều chỉnh không bị ràng chiều: nó cũng là dòng gốc (`M/0094:98-105`, `B/dieu-chinh.ts:166`) và giảm nợ là dòng ngược chiều. Đơn dấu 1 chưa huỷ, chưa chốt không nhận dòng «trả» cho bên đặt ở phiếu quyết toán (phiếu điều chỉnh vẫn nhận; đọc `v_ord_order_state`, `M/0196:112`).
5. Không đổi: `bil_debt_line_settlement_no_flip` (`M/0241`; chính nó là trần của nút «Công ty trả»), `bil_posting_completed_settled` (`M/0135:246`), lưới thương mại `M/0112:49-76`.

Mỗi trigger: quan sát chặn thật một lần, ghi `docs/SO-HANG-RAO.md`.

**Bất biến** (`scripts/audit-checks.mjs`): R-BIL-1 (`:554`), R-BIL-16 (`:716`) bỏ đơn dấu 1; R-BIL-2 (`:676`) giữ cho giá vốn; R-BIL-13 (`:271-300`) thêm dòng nghĩa vụ vào tập nợ gốc, vế «dòng mang dấu sau bước chốt» không áp đơn dấu 1; R-ORD-DC1 (`:785`) **không đổi** (chỉ đọc `orders` và bản chụp). Thêm (mã đề nghị): LA-1 dòng nghĩa vụ của phiếu chốt = tổng giá đại lý tính lại bằng hàm máy chủ; LA-2 đơn dấu 1 không có dòng nào thuộc lớp (7) của Đ2; LA-3 dòng thu hộ của phiếu chốt = tổng khoản thu ròng của đơn (không cộng phiếu điều chỉnh); LA-4w cảnh báo tiền nộp vượt nợ; R-ORD mới: dấu sổ 1 thì dấu phí 1.

**Sổ vàng:** ca cũ gắn nhãn luật cũ, giữ đáp án. Ca mới chờ chủ hoặc Kế toán xác nhận từng đồng: năm ví dụ mục 3; bản mới của SV-PD-40, 42, 43 (`golden/phi-dua-don.json`; SV-PD-41 giữ đáp án), C-1…C-5 (`so-cong-no-luot-2.json`), và ca tương ứng ở năm tệp `golden/` còn lại về chốt, cọc, điều chỉnh, đơn huỷ, phân định.

**Bài kiểm:** luật thuần cạnh `B/rules.ts`; e2e năm ví dụ tới «Hoàn thành» và «Công ty trả»; một ca hồi quy đủ đường cũ cho đơn dấu 0; ba lệnh của Đ2 bị từ chối; đơn có số khai vẫn xác nhận được, sổ không có dòng nào; đơn nhận cọc chuyển: số dư sau lô bằng Công nợ còn lại; đổi bên đặt sang «Khách lẻ» bị từ chối; đơn «dấu Tắt» nộp và chốt được; điều chỉnh giảm nợ được nhận; bài quét «không nơi nào đọc cột dấu ngoài hàm» và «hàm Công nợ đại lý, cửa mở vé, bước chốt không đọc hai cột của C»; `src/doc-dong-so-phi.test.ts`; kịch bản Chrome ba màn. Sửa `docs/data-dictionary.json` (`npm run dict`), `docs/kernel-18.md`, `docs/SYSTEM-DESIGN.md`.

## 11. Giao diện với đề xuất A và C

**Với A** (đã đọc mục 2, 11 của bản A): cửa mở vé và hạn mức chỉ đọc hàm «Công nợ đại lý»; A không có migration, không dấu theo đơn, không đổi bước chốt. **Điều kiện cứng:** lỗ L1 (người của tổ chức đối tác tự ghi «Tôi thu» đang được tính là tiền đã về Tour Đảo) vá trước; rồi A áp một luật cho cả ba nhóm đơn; rồi mới tới B (lý do ở mục 9). Đ2 đóng đường ghi của L1 cho đơn dấu 1; đơn cũ vẫn cần bản vá.

**Với C** (đã đọc mục 2, 9, 11 của bản C tối 24/12):
- C lưu số khách đã trả đối tác ở cột sẵn có `orders.declared_deposit` và thêm một cột của `orders` cho số «nhờ Tour Đảo thu hộ». Không cửa, không trần, không dòng sổ nào của B đọc hai cột đó.
- B công bố cho C hàm hỏi dấu (Đ1). «Số phía Tour Đảo đã thu của khách» là **hai con số có chủ ý, không gộp** (người điều phối quyết): số của luồng A («Đã thu», dòng thu hộ) chỉ gồm khoản đã về hoặc đã được xác nhận, do B định; số trên biên nhận giữ nguồn đang dùng (`soTienBienNhan`, `B/index.ts:1375`, gồm cả khoản chờ và tiền tại quầy).
- `billing` **không đọc** số «nhờ thu hộ»: số hướng dẫn viên cần thu do một hàm thuần ở `src/shared/` tính, ghép ở `receipt` và gốc lắp ráp; `billing` chỉ cấp số tiền mặt phía Tour Đảo đã thu. Khoản hướng dẫn viên thật thu vẫn ghi «Tôi thu» như hôm nay.
- Form «Đã chuyển tiền» do B đổi (mục 10). C bỏ lối vào «Nhập khoản thu» trên màn của đối tác; câu từ chối của Đ2 dùng chữ ở Đ11 của bản C.
- «Phía đối tác» theo định nghĩa của Đ2 (danh sách «hoặc»); C sửa cho khớp. Migration dùng chung một tệp (mục 10).

**B cần A và C giữ:** không quyết định nào của luồng A đọc hai cột của C.

## 12. Điều chưa kiểm, điều chưa chắc

- Chưa nhìn màn chạy thật, chưa đọc dữ liệu thật. Ví dụ mục 3 chạy bằng hàm thuần; chưa chạy đường có cơ sở dữ liệu, `npm test`, e2e.
- Chưa mở mã: `web/so-cong-no.ts`; phần còn lại của `web/khoan-nop-ui.ts`, module `receipt`, `B/thay-lan-thu.ts`, `B/phan-dinh.ts`, `B/coc.ts` ngoài dòng đã dẫn; `orders_trash_frozen_booker` (`M/0225:82`) có phải dựng lại khi thêm cột không.
- Đã đọc trọn phần quyết định của mười một ADR được giao. ADR-0025, 0026, 0116, 0132, 0159, 0197, 0274 chỉ biết qua phần các ADR đó dẫn lại; phải đọc trọn trước khi chép thành ADR.
- Chưa kiểm lệnh «Công ty trả» ở đơn đã «Hoàn thành»; «Nộp trước» cuối tháng của đơn huỷ tính theo trạng thái lúc xem (view chưa có ngày huỷ).
- Chưa chắc: tài khoản vừa là nhân viên vừa giữ quyền Đối tác thuộc phía nào khi thu tiền. Tạm theo luật «có quyền Đối tác là áp».
- Chưa chắc tần suất các ca bị Đ9 từ chối; nếu thường gặp thì phải làm lượt riêng sớm. Chưa chắc điều kiện siết của Đ6 có làm kẹt ca cọc chuyển từ đơn huỷ ngoài đời không.
- Chưa hỏi Kế toán về chứng từ, thuế khi chuyển từ «hưởng hoa hồng» sang «trả theo giá đại lý», và cách trả lại đối tác ngoài đời.
- Bản A, C mới đọc các mục nêu ở mục 11. Lỗ L1: đã mở ba dòng mã bản A dẫn (`B/service.ts:269`, `B/cong-no-dai-ly.ts:77`, `B/rules.ts:201`), thấy khớp; chưa chạy thử.
- Mã cột, mã loại dòng, mã bất biến và hai ngưỡng ở mục 9 là đề nghị của người soạn.

## 13. Vòng kiểm

- **Ai kiểm:** một người kiểm độc lập, chỉ đọc, tối 24/12/2026, trên bản chưa có mục này. **Kết luận:** «đủ để trình chủ nếu sửa các điểm 1–6». Người kiểm thấy khớp: ví dụ 3.1–3.5 từng đồng, hơn 20 chỗ tệp:dòng, hai lỗ đang hở, migration lớn nhất 0241.
- **Người soạn tự mở mã từng điểm trước khi sửa; không điểm nào người kiểm sai** (riêng điểm 6, điều kiện kênh ở `B/rules.ts:1155`, lệch một dòng so với số người kiểm dẫn).
  1. (Chặn) Mục 8 viết lại: đơn dấu 1 chỉ nộp tiền và chốt được bằng bản mới; lùi bản là sửa tiến.
  2. Trigger chỉ ràng dòng của phiếu chốt; LA-1, LA-3 chỉ so dòng của phiếu chốt.
  3. Đ1 thêm luật: đơn dấu 1 chỉ đổi bên đặt sang «đối tác trả phí», kể cả khi không có phí.
  4. Đ7 thêm dòng «đã trả lại đối tác» để Phiếu cộng đúng; sửa ví dụ 3.3; tên ở câu 3.
  5. Mục 9, 11 ghi thứ tự cứng: vá L1 → A một luật cho cả ba nhóm → B cùng C.
  6. Đ12: đơn dấu 1 luôn theo công nợ đại lý, bỏ điều kiện kênh; thêm lý do chặn cho bản chụp sai bên.
  7. Mục 1, Đ9, câu 1 nói rõ hệ quả: sau chốt không ghi được hoàn tiền cho khách.
  8. Mục 10: một tệp migration chung với C; trigger chép từ bản mới nhất `M/0225`.
  9. Đ2 thêm lệnh bị từ chối: tài khoản Đối tác khai «Công ty thu» tiền mặt.
  10. Đ5: dòng thu hộ theo cách dựng; thêm bài kiểm; chuyển cọc bị từ chối cả khi đơn nhận có số «khách đã trả đối tác».
- **Giáp ranh với C (người điều phối quyết):** hai con số «phía Tour Đảo đã thu» không gộp; `billing` không đọc số «nhờ thu hộ»; «phía đối tác» theo định nghĩa của B.
- **Người soạn tự thêm, chưa qua kiểm:** điều kiện siết tổng quát ở Đ6 và lưới cho dòng thu hộ ở mục 10. Bản sau khi sửa chưa được soát lại.
