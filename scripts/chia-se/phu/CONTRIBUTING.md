# Cách làm việc trong kho này

Trang này dành cho người được mời vào bản sao của Tour Đảo Booking. Mới vào dự án thì đọc [TIEP-NHAN.md](TIEP-NHAN.md) trước.

## Nhánh và lần lưu

- Mỗi việc một nhánh riêng tách từ `main`. Tên nhánh: `viec/<mô-tả-ngắn-không-dấu>`, ví dụ `viec/loc-don-theo-ngay`.
- Lần lưu nhỏ, mỗi lần một ý. Lời ghi viết tiếng Việt có dấu: dòng đầu nói việc, phần thân nói vì sao.
- Không ghi thẳng vào `main` và `tu-ban-chinh`.

## Trước khi mở yêu cầu nhập

Chạy ở máy và chắc là xanh:

```bash
npm run typecheck
npm test
npm run test:e2e -- <kịch bản liên quan>   # khi chạm API hoặc migration
```

Sửa giao diện thì mở thử trên máy ở khổ điện thoại (bề ngang khoảng 390 điểm ảnh) và khổ máy tính.

## Luật viết mã

Một phần các điều dưới đây có bài kiểm canh ngay trong kho này. Phần còn lại được kiểm khi việc của bạn về bản chính, nên hãy tự soát trước khi gửi.

- Chữ trên giao diện, thông báo lỗi, ghi chú trong mã và lời ghi lần lưu: tiếng Việt có dấu.
- Tiền là số nguyên VNĐ và chỉ tính ở máy chủ; không tin số tiền gửi từ trình duyệt. Ngày giờ theo giờ Việt Nam.
- Máy chủ chia thành module ở `src/modules/<tên>/`. Module chỉ dùng module khác qua `index.ts`; chỉ module chủ ghi bảng của mình.
- Không xoá cứng dữ liệu.
- Giao diện dựng bằng `h()`, không dùng `innerHTML`. Giá trị CSS lấy từ các biến ở đầu `public/app.css`. Trang mới phải khai trong `PAGES` và trong lệnh `build:web`.
- Mọi đường ghi của API phải khai quyền; mặc định là từ chối.
- Sửa hành vi thì viết bài kiểm trước cho đỏ, rồi sửa cho xanh.
- Không đưa khoá bí mật, số điện thoại hay tên khách thật vào kho.
- Không thêm thư viện lúc chạy. Muốn thêm công cụ dựng hay kiểm, hoặc đổi `package.json`, `wrangler.jsonc`, tệp trong `scripts/`, thì hỏi chủ dự án trước và tách thành một yêu cầu nhập riêng.
- Không sửa `src/shared/changelog.ts` (số phiên bản và nhật ký thay đổi). Chủ dự án ghi tệp này khi phát hành.

## Migration

- Chỉ thêm tệp mới, không sửa tệp đã có.
- **Báo chủ dự án trước khi thêm migration** để nhận số tệp. Bản chính cũng đang thêm migration; hai nơi tự đặt số thì sẽ trùng nhau.
- Thêm bảng hay cột thì cập nhật `docs/data-dictionary.json` rồi chạy `npm run dict`.

## Yêu cầu nhập

- Nhắm vào `main` của kho này. Một yêu cầu một việc, càng nhỏ càng dễ xem.
- Điền đủ mẫu: việc này làm gì, đã tự kiểm gì, chỗ nào cần người xem chú ý.
- Người viết không tự gộp. Chủ dự án gộp sau khi việc qua bộ kiểm đủ ở bản chính.
- Mọi lần gộp trong kho này là gộp thường: không squash, không rebase. Bản mới từ bản chính về `main` qua nhánh `tu-ban-chinh`; gộp kiểu khác thì lần cập nhật sau không gộp tiếp được.

## Việc về bản chính thế nào

Chủ dự án xem yêu cầu nhập, đưa phần thay đổi về bản chính và chạy bộ kiểm đủ ở đó. Bộ kiểm ở bản chính bắt được lỗi thì bạn nhận nhận xét ngay trong yêu cầu nhập. Đạt thì chủ dự án gộp yêu cầu nhập ở kho này và phát hành từ bản chính; sau đó bản mới về `main` qua nhánh `tu-ban-chinh`.

Chỉ bản chính mới được phát hành lên bản chạy thật. Khi phần của bạn và phần từ bản chính vướng nhau lúc gộp, phần từ bản chính là chuẩn.
