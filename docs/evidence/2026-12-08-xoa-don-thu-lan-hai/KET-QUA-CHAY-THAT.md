# ADR-0245: kết quả chạy thật trên bản chạy thật (2026-12-08)

Hồ sơ có ngày. Người chạy: chủ dự án, từng lệnh trong Terminal; AI chỉ đọc kết quả. Bản chạy thật đang ở chế độ bảo trì. Wrangler 4.147.0.

| Bước | Lúc (giờ Việt Nam) | Kết quả |
|---|---|---|
| Rà đơn thật | khoảng 15:25 | chủ dự án đọc danh sách rồi đi tiếp |
| Đếm | 15:31 | đơn 214, phiếu thu 86, chuyến 3, vé đã cấp 132, mức hoa hồng 633, cấp 8; lược đồ 234 bảng, 984 trigger, 88 view, mã băm `8330e609de569443` |
| Đặt trần, sinh tệp | lần lưu `3afac3da6` | đúng sáu số trên |
| Khoá tệp ảnh | 15:35 | 2 khoá, đều ở kho ảnh biên lai; tệp nằm ngoài kho mã |
| Sao lưu | 15:44 | `tourdao-20261208-1544.tar.gz.enc`, chỉ cơ sở dữ liệu (`--khong-r2`: máy chưa có khoá đọc kho tệp) |
| Chạy thử trên bản sao lưu | 15:55 | ĐẠT: sáu số về 0, phần giữ nguyên, lược đồ giống hệt, soát `--strict` đạt trước và sau |
| Điểm khôi phục | 15:55 | `00003dc2-00000000-0000513b-316d7d021feb0f231cc6a2bfa2a1b0b0` |
| Chạy thật | khoảng 15:56 | 212 câu lệnh, tệp được đánh dấu đạt, không lỗi |
| Đếm lại | 15:56 | KHỚP: sáu số 0; tài khoản 47, hồ sơ 60, dịch vụ 281, vé 452, lô vé 29 không đổi; mã băm lược đồ không đổi; nhật ký 4477 → 2846 |
| Soát bất biến | sau đó | «Mọi bất biến đạt, 1 cảnh báo» (R-VC-14, xe thiếu giấy tờ, có từ trước) |

Lần chạy thử đầu ở bước sao lưu hỏng «statement too long»: thư mục làm việc cài wrangler 4.135.0 (bản khoá trong kho), bản này cắt sai tệp trigger khi nạp trên máy; cài 4.147.0 như thư mục gốc thì chạy được. Đường chạy thật không bị ảnh hưởng (gửi nguyên tệp, không cắt ở máy).

Chưa làm lúc ghi hồ sơ này: kiểm màn hình trên bản chạy thật, nhập lại cấp và mức hoa hồng, tắt bảo trì (README bước 10, 11); dọn 2 tệp ảnh biên lai trong kho.
