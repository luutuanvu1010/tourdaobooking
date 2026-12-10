# Nhật ký thi công — ADR-0259 «mọi tài khoản tự thêm email đăng nhập»

- Kế hoạch: `docs/superpowers/plans/2026-12-10-email-dang-nhap-moi-tai-khoan-ke-hoach.md`. ADR: `docs/adr/ADR-0259-moi-tai-khoan-tu-them-email-dang-nhap.md` (accepted 10/12/2026).
- Worktree `.claude/worktrees/dang-ky-dung-ngay-85aac6`, nhánh `claude/loving-sutherland-11bd94`. Sổ này là hồ sơ có ngày: ghi phán quyết, lệch kế hoạch, nợ và kết quả từng task; không sửa lại cho khớp về sau.

## Phán quyết của phiên điều phối (10/12/2026, trước lần giao D1)

1. Gom task thành năm lần giao: D1 = Task 1 + 2, D2 = Task 3 + 4, D3 = Task 5 + 6, D4 = Task 7, D5 = Task 8. Task 0 và Task 9 do điều phối tự làm.
2. **Cách (b) của ADR Đ2.2:** tiêu mã trước bằng một lệnh ghi ngoài vé (khuôn `kiemMaBatEmail`), rồi một lô gồm câu ghi cột `staff.login_email` và dòng nhật ký. Lý do: cách (a) bắt câu ghi của `staff` đọc một view của `auth`, tức thêm một cạnh module mới, điều kế hoạch nói phải dừng hỏi chủ. Giá nếu sai: khi lô hỏng vì trùng (409) thì mã đã bị tiêu, người dùng phải xin mã mới; bất biến «cột không đổi khi mã chưa hợp lệ» vẫn giữ. Không thêm view `v_aut_*`.
3. Số migration **0229**. Bản chính tới 0228; không nhánh nào (`git ls-tree` mọi nhánh cục bộ) có 0229 trở lên; 0225–0227 chỉ nằm ở worktree của phiên khác.
4. `npm test`, e2e, đo khung đủ bộ chỉ chạy MỘT lần ở Task 9; giữa chừng chỉ `node --test` tệp liên quan và `npm run typecheck`.
5. Người kiểm độc lập chỉ ở Task 9, làm đúng sáu phép sửa cố ý của kế hoạch.

## Task 0 — chuẩn bị (10/12/2026)

Gộp `claude/tour-dao-signup-redesign-bccac2` (`7b52f6b35`) vào nhánh thi công; `origin/main` = `5bc632522` đã có sẵn trong nhánh. `npm ci` thoát 0.

### Bảng kiểm «Xong khi» (ADR-0259)

| # | Hành vi | Bài kiểm | Trạng thái |
|---|---|---|---|
| 1 | Nhân viên cũ thêm email ở «Tôi», đăng nhập lại bằng email + PIN; bằng số vẫn được | | |
| 2 | PIN sai ở bước gửi mã: không gửi thư, lượt sai tính vào chống dò PIN | | |
| 3 | Mã gửi A, xác nhận kèm B: từ chối, cột không đổi | | |
| 4 | Sai 5 lần hết mã; quá 10 phút từ chối; mã mới làm mã cũ hết dùng; vượt ba trần bị chặn; không khoá đăng nhập hay lớp hai | | |
| 5 | Email của tài khoản khác: gửi trả như thường, xác nhận 409, hai cột không đổi | | |
| 6 | Mã việc này không qua route xác nhận email lớp hai, và ngược lại | | |
| 7 | Sai bằng email 5 lần khoá cả đăng nhập bằng số 15 phút; Mở khoá gỡ cả hai; đăng nhập đúng gỡ cả hai | | |
| 8 | Đổi email: thư báo tới email cũ; nhật ký «đổi» không chứa địa chỉ; không bảng nào chứa mã thô hay địa chỉ thô của khoá chống dò | | |
| 9 | Phiếu xoá dữ liệu cá nhân và lệnh xoá tài khoản làm cột về rỗng; email thêm lại được ở tài khoản khác | | |
| 10 | npm test, typecheck, e2e, đo khung xanh; sáu phép sửa cố ý; chấm giao diện «Tôi» và Đăng nhập | | |

## Nợ, lỗi nhỏ (sửa gom trước Task 9)

(chưa có)
