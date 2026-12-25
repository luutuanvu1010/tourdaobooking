# ADR-0286 — Đối tác nộp một phần: không ghi kèm «Khách đã trả đối tác»

- **Trạng thái:** **accepted 2026-12-25** — chủ dự án trả lời trong khung trò chuyện của phiên trên máy của chủ, nguyên văn: **«1»**, cho câu «Khi đối tác mới chuyển **một phần**, máy nên ghi gì về tiền khách?». Lựa chọn 1 lúc đó ghi: «**Không ghi gì (khuyến nghị):** sổ chỉ ghi điều mình biết chắc. Khi bấm «Xác nhận đối tác đã trả đủ», máy vẫn ghi nốt phần tiền khách như hiện nay.» Hai lựa chọn còn lại: 2 giữ như hiện nay; 3 văn phòng tự nhập số khách đã trả. Văn bản này AI soạn SAU câu trả lời; các mục đánh dấu (người soạn) là cách áp do AI chọn, chủ chưa đọc riêng.
- **Loại:** việc lớn (tiền). **Cửa:** hai chiều; không migration, không ô quyền mới, không loại dòng sổ mới. Không sửa dòng dữ liệu cũ.
- **Số:** 0286 (25/12/2026: số lớn nhất ở mọi nhánh trên máy là 0285).
- **Quan hệ với quyết định cũ:**
  - **Sửa** ADR-0182 Đ2 mục 9 (bước 1: dòng khai là bắt buộc ở mọi khoản nộp) và ADR-0246 Đ3 (số «Khách đã trả đối tác» luôn bằng phải thu còn lại của khách): chỉ còn đúng khi khoản nộp **đủ** số còn phải nộp.
  - **Dựa vào** ADR-0280 Đ3 (đơn đi luật công nợ: trần khoản nộp là Công nợ còn lại, không cần đối tác «đang giữ» tiền khách theo sổ), ADR-0281 (khoản nộp trước chờ chốt), ADR-0279 Đ1 mục 4 (bước «Đối tác đã trả đủ» máy ghi nốt phần tiền khách).
  - **Bổ sung** ADR-0285 Đ2: «Trả phần vượt» là khoản nộp một phần nên không ghi kèm tiền khách.
- **Xây trên lỗ đang hở:** HC-5.19 và HC-4.2 như ADR-0280: không migration, không sửa dòng dữ liệu, không thêm đường điều chỉnh sổ.

## Bối cảnh

Đơn khách phải trả 2.700.000 ₫, đối tác phải trả Tour Đảo 2.430.000 ₫. Đối tác chuyển 645.000 ₫. Hôm nay cùng lần ghi khoản nộp, máy ghi «Khách đã trả đối tác 2.700.000 ₫», trong khi Tour Đảo chỉ biết chắc 645.000 ₫ đã về. Dòng ghi kèm có từ ADR-0182 vì lúc đó sổ không nhận khoản nộp khi đối tác chưa «giữ» tiền khách; ADR-0280 đã bỏ điều kiện này cho đơn đi luật công nợ.

## Quyết định

1. Khoản nộp **nhỏ hơn** số còn phải nộp của đơn: máy **không ghi kèm** dòng tiền khách nào, form không hiện dòng «Khách đã trả … ₫».
2. Khoản nộp **bằng** số còn phải nộp: như hôm nay, ghi kèm phần khách chưa trả trên sổ. Nộp nhiều lần thì lần cuối cùng ghi.
3. Bước «Xác nhận đối tác đã trả đủ» không đổi: máy ghi nốt phần tiền khách còn thiếu trên sổ.
4. (người soạn) Áp cho cả hai lối ghi khoản nộp: văn phòng ghi thay («Ghi đối tác đã chuyển tiền») và đối tác tự ghi («Đã chuyển tiền»). Câu hỏi chủ trả lời nói «khi đối tác mới chuyển một phần», không phân biệt ai bấm; một việc một luật.
5. (người soạn) Chỉ áp cho đơn đi luật công nợ (`theoCongNoDaiLy`). Hai nhóm đơn của ADR-0280 Đ1 mục 9 giữ như hôm nay: bỏ dòng khai thì Kế toán không xác nhận được khoản nộp của chúng.
6. Máy chủ quyết; trình duyệt gửi số khác số máy chủ tính thì bị từ chối và phải tải lại phiếu, như hôm nay.

## Ví dụ «xong khi»

| # | Ca | Kết quả |
|---|---|---|
| 1 | Phải nộp 1.000.000 ₫, khách phải trả 1.700.000 ₫; văn phòng ghi thay 50.000 ₫ | Không có khoản thu nào của khách; Kế toán xác nhận được; Công nợ còn lại 950.000 ₫ |
| 2 | Tiếp ca 1, nộp nốt 950.000 ₫ | Cùng lần ghi có «Khách đã trả đối tác 1.700.000 ₫»; xác nhận xong Công nợ còn lại 0 |
| 3 | Đối tác tự ghi một phần | Như ca 1 |
| 4 | Đơn thuộc hai nhóm của ADR-0280 Đ1 mục 9, nộp một phần | Như hôm nay, có dòng khai kèm |
| 5 | Trình duyệt gửi số tiền khách khác 0 ở khoản nộp một phần | Bị từ chối, không ghi gì |

## Đối chiếu

- **Theo Oracle:** một khoản tiền về chỉ ghi nhận đúng khoản đó; tiền giữa đại lý và khách của họ là giao dịch của bên khác.
- **Theo MWG:** một sự thật, ghi tại nguồn; không ghi điều chưa ai xác nhận.
- **Hiến chương:** 5.4 (một công thức: `khaiKhachDaTra` dùng chung máy chủ và màn), 5.1 (máy chủ quyết).
- **Kernel 18:** dòng 7; không đổi tờ khai.

## Phương án đã loại

- **Giữ như hôm nay (2):** sổ ghi khách trả đủ khi chưa ai biết.
- **Văn phòng tự nhập (3):** thêm một ô phải hỏi khách của đối tác; chủ không chọn.

## Hệ quả

- Giữa lúc nộp một phần và lúc chốt, trang đơn ghi khách chưa trả, Sổ công nợ ghi khoản đã nộp là «Nộp trước» (ADR-0281).
- Khoản nộp một phần đã ghi trước bản này giữ nguyên dòng tiền khách đã có.
