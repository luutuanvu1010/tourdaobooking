# Báo cáo kết quả — đăng ký xong dùng ngay, hậu kiểm sau (ADR-0257), 2026-12-10

> Theo `docs/superpowers/specs/MAU-BAO-CAO-KET-QUA.md`. Hồ sơ có ngày, không sửa lại. Chi tiết thi công: `2026-12-10-dang-ky-dung-ngay-hau-kiem-thi-cong-nhat-ky.md` (phán quyết, bằng chứng rào, nợ).

## 1. Kết quả
Khi Quản trị hệ thống bật «Mở tài khoản ngay» (lúc phát hành: TẮT), người đăng ký cá nhân lần đầu, không trùng ai trong Danh bạ, đặt mã PIN ngay trên phiếu; gửi phiếu xong tài khoản mở, đăng nhập được bằng số điện thoại hoặc email. Tài khoản đó chưa trả sau kiểu nào (kể cả «Trả lúc check-in») cho tới khi Quản lý bán hàng hoặc Quản trị hệ thống bấm «Đạt» ở danh sách «Chờ hậu kiểm» (trang Phiếu đăng ký đối tác). Mọi phiếu khác đi đường duyệt như hôm nay.

## 2. Xem tận mắt
Chưa có ảnh (chủ rút thời gian còn 15 phút 10/12: bỏ kịch bản Chrome và người chấm giao diện). Muốn xem: chạy bản thử trên máy (`node scripts/dev-iphone.mjs`), bật công tắc ở màn Chính sách đăng ký.

## 3. Máy đã kiểm
| Ví dụ «xong khi» (đặc tả mục 2) | Cách kiểm | Kết quả |
|---|---|---|
| 1–2. Đăng ký, đặt PIN, «Tài khoản đã mở», đăng nhập bằng email | e2e `tests/e2e/dang-ky.mjs` ca 6b–6e (chạy một lần) | đạt |
| 3. Thanh toán ngay được, trả sau bị chặn; sau «Đạt» trả sau được | cùng e2e (trả sau theo hạn mức) + bài cổng tiền chín đường | đạt |
| 4. Hậu kiểm «Đạt / Cần bổ sung / Ngưng», người thiếu quyền 403 | bài route hậu kiểm 10/10 | đạt |
| 5. Số, email, căn cước trùng hoặc có người giới thiệu ⇒ đường văn phòng, câu thường | `mo-ngay.test.ts` (so `deepEqual`) + e2e ca trùng | đạt |
| 6. Công tắc tắt ⇒ đường cũ; gieo TẮT | bài migration (b) + e2e | đạt |
`npm run typecheck` 0 lỗi; `npm run build:web` chạy được; bài liên quan từng đợt xanh; mỗi rào mới quan sát chặn thật (sổ thi công).

Người kiểm độc lập (chỉ đọc, bản nhanh theo lời chủ, lần lưu 57fd0c321): năm điều bất biến và công tắc gieo TẮT đều đạt, tự chạy lại 119/119 bài; không lỗi Cao/Trung.

## 4. Chưa kiểm
`npm test` đủ bộ, e2e đủ bộ, `do-khung` chưa chạy ở máy (lệnh nhập `day-len` sẽ chạy). Sáu phép sửa cố ý của người kiểm độc lập chưa làm. Chưa có người chấm giao diện, chưa thử iPhone thật. Bước khôi phục cuối của e2e đã sửa nhưng chưa chạy lại. `tests/audit/redteam.test.mjs` đỏ 8 ca có sẵn trên bản chính (không do việc này). Tài liệu còn nợ: `SO-HANG-RAO.md`, `kernel-18.md`, hai dòng 5.11/5.29 của bảng thi hành, `SYSTEM-DESIGN.md`, hướng dẫn đối tác.

## 5. Phát hành
Cần triển khai: có migration `0228` (bật bảo trì lúc áp, mục nhật ký 3.89). Trước khi BẬT công tắc: đặt «Cấp cho đối tác tự đăng ký» (ADR-0209). Chữ chờ chủ chọn: ba nút hậu kiểm, «Đạt» trùng tên bước xác minh, câu 409 gộp hồ sơ.
