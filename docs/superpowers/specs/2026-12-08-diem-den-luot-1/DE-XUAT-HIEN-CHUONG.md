# Đề xuất thêm một câu vào Hiến chương 2.4 (ADR-0253 Đ3)

- **Ngày:** 2026-12-09. **Trạng thái:** đề xuất, chờ chủ dự án duyệt cùng ADR-0253. Chưa sửa `docs/ARCHITECTURE.md`; sau lời duyệt, người thi công chép câu dưới vào cuối đoạn 2.4 bằng công cụ sửa tệp, trong cùng lần lưu đầu tiên của bản 1.

## Đoạn 2.4 hôm nay (nguyên văn, `docs/ARCHITECTURE.md`)

> **2.4 Tổ chức.** Tour Đảo hôm nay là **một pháp nhân**. Trục đơn vị kinh doanh / phòng ban **chưa dựng**; khi cần, dựng thành vai/quan hệ của hồ sơ tổ chức, không thành cây thư mục cứng. Nơi chốn (văn phòng, quầy, bến) là **địa điểm** (`loc_location`), vai được gắn với nơi khi cần (ADR-0008).

## Câu thêm vào cuối đoạn

> **Điểm đến** (`loc_destination`, ADR-0253) là danh sách phẳng các nơi Nền tảng bán dịch vụ; nó phân loại nhóm dịch vụ, địa điểm, đơn và chuyến xe, không phải đơn vị kinh doanh, không mang quyền, không mang pháp nhân.

## Vì sao cần câu này

Không có câu này, người đọc sau dễ hiểu «Điểm đến» là trục đơn vị kinh doanh mà 2.4 nói «chưa dựng», rồi gắn quyền, pháp nhân hay hoá đơn vào nó. Câu này giữ nguyên câu về đơn vị kinh doanh, và nói rõ khi nào mới được gắn quyền theo nơi: theo ADR-0010, khi có đội riêng ở nơi mới, bằng một ADR mới.
