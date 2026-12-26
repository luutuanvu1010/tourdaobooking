# Cách làm việc trong kho này

Mới vào dự án thì đọc [TIEP-NHAN.md](TIEP-NHAN.md) trước.

## Nhánh và lần lưu

- Mỗi việc một nhánh riêng tách từ `main`. Tên nhánh: `viec/<mô-tả-ngắn-không-dấu>`, ví dụ `viec/loc-don-theo-ngay`.
- Lần lưu nhỏ, mỗi lần một ý. Lời ghi viết tiếng Việt có dấu: dòng đầu nói việc, phần thân nói vì sao.
- Không ghi và không gộp vào `main`, `tu-ban-chinh`: hai nhánh này chỉ nhận các lần làm mới từ bản chính. Kho không khoá nhánh bằng máy; đây là quy ước cả nhóm cùng giữ.

## Trước khi mở yêu cầu nhập

Chạy ở máy và chắc là xanh:

```bash
npm run typecheck
npm test
npm run test:e2e -- <kịch bản liên quan>   # khi chạm API hoặc migration
```

Sửa giao diện thì mở thử trên máy ở khổ điện thoại (bề ngang khoảng 390 điểm ảnh) và khổ máy tính.

## Luật viết mã

- Chữ trên giao diện, thông báo lỗi, ghi chú trong mã và lời ghi lần lưu: tiếng Việt có dấu. Tên gọi tra ở `docs/BANG-THAM-CHIEU.md`; hệ thống được gọi là «Nền tảng».
- Tiền là số nguyên VNĐ và chỉ tính ở máy chủ; không tin số tiền gửi từ trình duyệt. Ngày giờ theo giờ Việt Nam.
- Máy chủ chia thành module ở `src/modules/<tên>/`. Module chỉ dùng module khác qua `index.ts`; chỉ module chủ ghi bảng của mình.
- Không xoá cứng dữ liệu.
- Giao diện dựng bằng `h()`, không dùng `innerHTML`. Giá trị CSS lấy từ các biến ở đầu `public/app.css`. Trang mới phải khai trong `PAGES` và trong lệnh `build:web`.
- Mọi đường ghi của API phải khai quyền; mặc định là từ chối. Đổi quyền hoặc cách tính tiền thì nói rõ trong yêu cầu nhập.
- Sửa hành vi thì viết bài kiểm trước cho đỏ, rồi sửa cho xanh.
- Không đưa khoá bí mật, số điện thoại hay tên khách thật vào kho.
- Không thêm thư viện lúc chạy. Đổi `package.json`, `wrangler.jsonc` hay tệp trong `scripts/` thì tách thành một yêu cầu nhập riêng.

## Migration

- Chỉ thêm tệp mới, không sửa tệp đã có (tệp đã áp lên bản chạy thật không sửa được nữa).
- Số tệp kế tiếp = số lớn nhất trong `migrations/` cộng 1. Số có thể được đổi khi nhập vào bản chính.
- Thêm bảng hay cột thì cập nhật `docs/data-dictionary.json` rồi chạy `npm run dict`.

## Yêu cầu nhập

- Nhắm vào `main`. Một yêu cầu một việc, càng nhỏ càng dễ xem.
- Điền đủ mẫu: việc này làm gì, đã tự kiểm gì, chỗ nào cần người xem chú ý.
- Người phụ trách dự án xem, kiểm rồi nhập vào bản chính; có thể nhập một phần hoặc sửa thêm. Không ai bấm gộp ở kho này.
- Yêu cầu nhập được đóng kèm lời ghi đã nhập phần nào. Sau đó xoá nhánh việc và lấy `main` mới.

## Phát hành

Không phát hành từ kho này: bản chạy thật chỉ phát hành từ bản chính. Không sửa `src/shared/changelog.ts`; số phiên bản và mục nhật ký được thêm khi nhập vào bản chính. Trong yêu cầu nhập, viết sẵn một câu lời thường cho nhân viên về điều đổi.
