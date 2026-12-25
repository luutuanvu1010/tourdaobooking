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

## L1 — nền (25/12/2026; người thi công ghi, CHƯA có người kiểm độc lập)

- Bài hồi quy đơn dấu 0 viết đầu tiên, xanh trên `e761a773b` trước khi đổi mã: `src/so-luong-a-dau-0.test.ts`, mẫu `tests/audit/so-luong-a-dau-0.mau.json`, 9 ca. Mẫu còn xanh khi đồng hồ máy chủ lệch +1, +37, +100 ngày.
- Tên đã chốt trong mã: cột X = `orders.collect_on_behalf_amount`; dấu = `orders.agent_ledger_basis`; bảng mốc `bil_ledger_basis_start`; lệnh `GET`, `POST /api/moc-so-luong-a`; nhật ký `ledger_basis_start_set`; cờ của đơn `OrderDetailDto.soLuongA` (`null` = nháp chưa xét mốc).
- Đỏ trước: chưa có tệp migration thì 24 ca của hai tệp bài migration đỏ, cùng tệp bài hàm thuần. Phá trigger: xem sáu dòng ngày 25/12/2026 ở `docs/SO-HANG-RAO.md`; năm phép ban đầu lọt, đã thêm hai bài.
- Chưa chạy: `npm test` trọn bộ, e2e, kịch bản Chrome (điều phối chạy).

## Ruling và nợ

Người thi công tự chọn ở L1 (không văn bản nào cấm, đảo được trước khi gộp; người kiểm soi lại):

1. Trigger gác dấu đòi dấu sổ 1 đi cùng dấu phí 1. Kế hoạch chỉ định bài soát ở L7; hai dấu ghi cùng câu, cùng vị từ nên siết luôn ở cơ sở dữ liệu. Thêm trigger cấm đơn mới mang sẵn dấu.
2. X có trigger khoá riêng (`orders_collect_on_behalf_locked`), không gộp vào trigger của K, để hai lỗi có hai mã.
3. «Mốc không trước ngày ghi» là CHECK của bảng, không phải trigger.
4. Lệnh đặt mốc ở `/api/moc-so-luong-a`, không dưới `/api/ledger`: bài quét Thùng rác ghim số route đọc dưới đó; route này không đọc đơn nên không sửa số ghim.
5. Không đọc được mốc lúc xác nhận thì 503 cho mọi đơn, kể cả «Khách lẻ». Gốc lắp ráp không tiêm thì coi như chưa có mốc (khuôn `kenhThuHienTai`).
6. Điều chỉnh công nợ CHƯA nhận `MUA_GIA_DAI_LY`, `THU_HO`: nhận bây giờ là cho ghi hai loại này vào đơn luật cũ. L6 mở cho đơn dấu 1 đã chốt.
7. Đổi bên đặt đơn dấu 1 có phí đưa đón giữ câu báo cũ của phí; đơn dấu 1 không phí dùng câu tạm.

Nợ:

- Chữ tạm chờ chủ chọn, gom ở `src/shared/so-luong-a-chu-tam.ts`: nhãn nhật ký đặt mốc, hai chi tiết nhật ký (áp dụng từ, dừng), câu 403, câu ngày sai, câu ngày lùi, câu vừa đổi, câu 503 chưa đọc được mốc, câu từ chối đổi bên đặt. Tổng 9.
- L2: ba cửa xác nhận đã đọc `mocSo` ngay trước `cocChoXacNhan`; dùng lại giá trị đó cho dấu dự kiến, không đọc lần hai. Còn thiếu vế gác «vai bên đặt đổi chen giữa» của «Chỗ dễ sai» mục 1.
- Hai tên loại dòng mới chưa vào bảng tham chiếu (L8): chưa màn nào hiện.
