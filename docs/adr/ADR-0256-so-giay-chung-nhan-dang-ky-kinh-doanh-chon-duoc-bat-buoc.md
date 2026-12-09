# ADR-0256 — Số giấy chứng nhận đăng ký kinh doanh: Quản trị hệ thống chọn bắt buộc hay không

- **Trạng thái:** **accepted** 2026-12-09 — chủ dự án gõ trong khung trò chuyện, nguyên văn: *«Sửa luôn, đồng thời cho phép tắt bắt buộc với Số giấy chứng nhận đăng ký kinh doanh»*. Cách làm kỹ thuật dưới đây do AI chọn theo lời đó.
- **Loại:** việc lớn (dữ liệu: dựng lại bảng `dk_submission_org` để bỏ NOT NULL hai cột số GPKD; luật máy chủ nhận phiếu và lô duyệt). **Cửa:** hai chiều về mã (bản cũ vẫn đọc được bảng mới), một chiều về dữ liệu sau khi có phiếu thiếu số (bản cũ coi số là luôn có).
- **Số quyết định chạm quyền/dữ liệu trong lượt duyệt:** 1.
- **Sửa ADR cũ:** đổi đúng một ý của [ADR-0255](ADR-0255-quan-tri-he-thong-chon-o-bat-buoc-cua-phieu-dang-ky.md) Đ2 — «Số giấy chứng nhận đăng ký kinh doanh» chuyển từ nhóm giữ bắt buộc sang nhóm Quản trị hệ thống chọn (Đ3). Không sửa chữ của ADR-0255; ô «Tôi được tổ chức cho phép đăng ký thay» vẫn luôn bắt buộc.

## Quyết định

**Đ1 — Ô «Số giấy chứng nhận đăng ký kinh doanh» chọn được** ở nhóm «Ô bắt buộc — thông tin tổ chức». Lúc lên bản giữ «Bắt buộc» (migration chèn một dòng chính sách mới chép dòng hiện hành, thêm ô này vào danh sách) để không gì đổi cho tới khi Quản trị hệ thống bỏ tích.

**Đ2 — Dữ liệu:** bảng `dk_submission_org` được dựng lại theo khuôn 0156 (bảng mới → chép nguyên dòng → bỏ bảng cũ → đổi tên → dựng lại trigger), hai cột `gpkd_number`, `gpkd_key` nhận NULL, cùng NULL hoặc cùng có. Trigger `dk_decision_guard` (đọc bảng này) được bỏ và dựng lại nguyên văn quanh việc đổi tên.

**Đ3 — Phiếu không có số GPKD:**
- Bước xác minh không đòi kết luận mục «Giấy chứng nhận đăng ký kinh doanh» (cùng luật ADR-0255 Đ5).
- Danh bạ chỉ nhận dòng giấy chứng nhận CÓ SỐ (CHECK của migration 0103, không đổi). Vì vậy: phiếu không số thì lô duyệt KHÔNG tạo dòng giấy chứng nhận cho tổ chức mới; tổ chức CÓ SẴN đã có dòng hiện hành thì không thêm dòng (không bao giờ thay số đang có bằng dòng trống), tệp nối vào dòng hiện hành.
- Ảnh giấy chứng nhận và «Tệp khác của tổ chức» nối vào dòng giấy chứng nhận ⇒ lệnh gửi phiếu từ chối phiếu có tệp ở hai ô đó mà không có số (câu «Đã tải ảnh giấy chứng nhận… thì cần nhập số giấy chứng nhận.»). Quản trị hệ thống đặt ảnh giấy chứng nhận bắt buộc thì số giấy chứng nhận tự thành bắt buộc.
- Kiểm «số GPKD đã thuộc tổ chức khác» bỏ qua khi không có số.

## Đối chiếu (ADR-0160)

- **Oracle:** luật «một số GPKD một tổ chức» vẫn ở cơ sở dữ liệu (trigger `pty_organization_document_gpkd_one_org_*` bỏ qua dòng không số); cấu hình là dữ liệu có ngày hiệu lực (dòng chính sách).
- **MWG:** đúng quy mô — chỉ mở một ô theo lời chủ, không mở ô «được cho phép đăng ký thay» (chứng cứ pháp lý của phiếu).

## Hệ quả

- Migration 0221 (0219, 0220 đã có trên nhánh chưa gộp).
- Hồ sơ tổ chức duyệt từ phiếu thiếu số sẽ thiếu mục giấy chứng nhận ở dấu «Đã xác minh» cho tới khi nhân viên bổ sung ở Danh bạ.
