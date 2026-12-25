# Sổ điều phối: sổ chỉ ghi luồng A, luồng B chỉ lập phiếu thu (ADR-0283, ADR-0284)

> Hồ sơ có ngày, mở 25/12/2026 ở phiên trên máy của chủ. Kế hoạch: `2026-12-25-so-chi-luong-a-va-phieu-thu-ke-hoach.md` cùng thư mục. Nhánh: `claude/so-luong-a`, tách từ `claude/a-cua-ve-han-muc` (bản 3.119, lúc mở CHƯA phát hành).

## Điểm dừng

| # | Điều | Trạng thái 25/12/2026 |
|---|---|---|
| D1 | Xây khi HC-5.19, HC-4.2 còn mở | ĐÃ CÓ lời chủ «cho phép»; đã ghi bốn khoá ở `docs/quyen-hoan.json` |
| D2 | Ca sổ vàng mới được chủ hoặc Kế toán xác nhận từng đồng | CHỜ; chưa soạn |
| D3 | Ý kiến Kế toán bằng văn bản | CHỦ DỰ ÁN trả lời thẳng 25/12/2026 (mục «Ba câu trả lời» dưới); L5, L6 hết bị chặn. Câu 3 đã làm rõ, không còn chặn L4 |
| D4 | Câu trên Phiếu khi người của tổ chức đang cầm tiền | CHỜ |

## L0 — sổ sách đầu việc

- Ba dấu hiệu xuất phát: có `scripts/bang-don-dinh-l1.mjs`; cửa vé theo Công nợ còn lại (ADR-0282, nhánh gốc); có câu vàng `CAU_QUET_DOI_TAC_CHUA_TRA_DU`.
- ADR-0283, ADR-0284 đã ở `docs/adr/`, mục lục có dòng.
- Migration lớn nhất ở mọi nhánh trên máy: `0241`. Số mới đặt lúc gộp.
- Kế hoạch đã được kiểm lại trên `f2e7486d3` (25/12/2026): dùng được nếu sửa; các chỗ sửa ở cuối tệp kế hoạch.

## Lời chủ mới, sau ngày viết kế hoạch

- ADR-0285: đối tác tự chọn hình thức; vượt hạn mức thì đề xuất trả ngay. QR của phiếu khớp số chọn («trả phần vượt hay trả hết thì cũng đều hiện mã QR cho khớp số tiền»).
- ADR-0286: nộp một phần không ghi «Khách đã trả đối tác» (chủ «1»); không thêm ô hỏi tiền khách ở form ghi khoản nộp (chủ «2»), ai biết thì nhập ở «Nhập khoản thu».
- «hệ thống phải phản ánh trung thực và kịp thời những gì diễn ra».
- ADR-0287 accepted: «duyệt quyết định 0287, gồm cả ba điểm trên». Vé mở ngay khi nhân viên ghi thu tiền mặt, sổ chờ Kế toán xác nhận; chỉ đơn dấu 1.

## Ba câu trả lời của chủ dự án (25/12/2026, khung trò chuyện của phiên trên máy của chủ, nguyên văn)

1. «Khi chốt đơn, sổ sẽ ghi "Đối tác trả Tour đảo theo chính sách giá đại lý", không ghi tiền khách trả đối tác và không ghi hoa hồng.» Khớp ADR-0283 Đ5.
2. «Khi tour đảo trả lại tiền cho đối tác, kế toán ghi phiếu (Theo đúng chuẩn mực và quy định của thông tư 99)». Người chép hiểu: chứng từ do Kế toán lập theo chế độ kế toán; Nền tảng ghi lần «Công ty trả». Chưa hỏi có cần ghi số phiếu trên Nền tảng không (việc của L6).
3. «HDV đã thu tiền mặt của khách nhưng kế toán chưa xác nhận thì không tính là đã thu (HDV phải báo với kế toán và được xác nhận thì mới được ghi nhận)». Khớp «Đã thu» của luồng A (ADR-0283 Đ6). LỆCH với ADR-0284 Đ6 mục 1: M (chỉ để tính số hướng dẫn viên còn phải thu) gồm cả tiền mặt đang chờ Kế toán, để không thu khách lần hai. ĐÃ HỎI LẠI cùng ngày: khi hướng dẫn viên đã báo thu mà Kế toán chưa xác nhận, màn của hướng dẫn viên ghi gì. Chủ trả lời nguyên văn: «ghi «Đã báo thu, chờ Kế toán xác nhận»». Kết luận: sổ và «Đã thu» KHÔNG tính tiền đó; màn hướng dẫn viên không nhắc thu lần nữa, hiện đúng câu trên (kèm số tiền). M của ADR-0284 giữ nguyên cách tính (gồm tiền mặt chờ Kế toán), chỉ dùng cho số cần thu; chữ «Đã thu hộ đủ …» chỉ hiện khi Kế toán đã xác nhận.

Không có câu nào của ba câu nói riêng về thuế; chủ là người trả lời, không phải Kế toán.

## Ruling và nợ

(chưa có)
