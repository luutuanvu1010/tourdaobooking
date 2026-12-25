# Sổ điều phối: sổ chỉ ghi luồng A, luồng B chỉ lập phiếu thu (ADR-0283, ADR-0284)

> Hồ sơ có ngày, mở 25/12/2026 ở phiên trên máy của chủ. Kế hoạch: `2026-12-25-so-chi-luong-a-va-phieu-thu-ke-hoach.md` cùng thư mục. Nhánh: `claude/so-luong-a`, tách từ `claude/a-cua-ve-han-muc` (bản 3.119, lúc mở CHƯA phát hành).

## Điểm dừng

| # | Điều | Trạng thái 25/12/2026 |
|---|---|---|
| D1 | Xây khi HC-5.19, HC-4.2 còn mở | ĐÃ CÓ lời chủ «cho phép»; đã ghi bốn khoá ở `docs/quyen-hoan.json` |
| D2 | Ca sổ vàng mới được chủ hoặc Kế toán xác nhận từng đồng | CHỜ; chưa soạn |
| D3 | Ý kiến Kế toán bằng văn bản | CHỜ; chặn L5, L6 |
| D4 | Câu trên Phiếu khi người của tổ chức đang cầm tiền | CHỜ |

## L0 — sổ sách đầu việc

- Ba dấu hiệu xuất phát: có `scripts/bang-don-dinh-l1.mjs`; cửa vé theo Công nợ còn lại (ADR-0282, nhánh gốc); có câu vàng `CAU_QUET_DOI_TAC_CHUA_TRA_DU`.
- ADR-0283, ADR-0284 đã ở `docs/adr/`, mục lục có dòng.
- Migration lớn nhất ở mọi nhánh trên máy: `0241`. Số mới đặt lúc gộp.
- Kế hoạch bản 1 chưa có kết quả kiểm trên máy này (gói bản 3 của phiên đám mây chưa về): cho người độc lập kiểm lại trên mã mới nhất trước khi viết L1.

## Lời chủ mới, sau ngày viết kế hoạch

- ADR-0285: đối tác tự chọn hình thức; vượt hạn mức thì đề xuất trả ngay. QR của phiếu khớp số chọn («trả phần vượt hay trả hết thì cũng đều hiện mã QR cho khớp số tiền»).
- ADR-0286: nộp một phần không ghi «Khách đã trả đối tác» (chủ «1»); không thêm ô hỏi tiền khách ở form ghi khoản nộp (chủ «2»), ai biết thì nhập ở «Nhập khoản thu».
- «hệ thống phải phản ánh trung thực và kịp thời những gì diễn ra».

## Ruling và nợ

(chưa có)
