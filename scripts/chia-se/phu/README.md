# Tour Đảo Booking: bản sao để làm việc nhóm

Đây là bản sao mã nguồn của Nền tảng đặt dịch vụ nội bộ Công ty TNHH Tour Đảo. Bản chính do chủ dự án giữ. Bản sao này để bạn đọc mã, chạy thử ở máy mình và làm việc được giao.

Mã thuộc Công ty TNHH Tour Đảo và là tài liệu nội bộ: không sao chép, không chuyển ra ngoài công ty.

## Chạy ở máy

Cần Node 22.

```
cp .dev.vars.example .dev.vars   # điền các khoá theo chú thích trong tệp (tệp này không vào kho)
npm ci
npm run db:migrate:local
npm run dev                      # tự dựng lại web/ thành public/js/
```

Tạo tài khoản đầu tiên trên máy: đọc chú thích đầu tệp `scripts/create-staff.mjs`. Máy của bạn chạy trên cơ sở dữ liệu thử riêng, không chạm dữ liệu thật.

## Kiểm

```
npm run typecheck   # phải 0 lỗi
npm test            # toàn bộ bài kiểm
npm run test:e2e    # gọi API thật trên cơ sở dữ liệu tạm; cần mạng
```

Một tệp: `node --test src/shared/service-form.test.ts`.

## Luật viết mã

Một phần các điều dưới đây có bài kiểm canh ngay trong bản sao này. Phần còn lại được kiểm khi chủ dự án đưa việc của bạn về bản chính, nên hãy tự soát trước khi gửi.

- Chữ trên giao diện, thông báo lỗi, ghi chú trong mã và lời ghi lần lưu: tiếng Việt có dấu.
- Tiền là số nguyên VNĐ và chỉ tính ở máy chủ; không tin số tiền gửi từ trình duyệt. Ngày giờ theo giờ Việt Nam.
- Máy chủ chia thành module ở `src/modules/<tên>/`. Module chỉ dùng module khác qua `index.ts`; chỉ module chủ ghi bảng của mình.
- Không xoá cứng dữ liệu. Migration chỉ thêm tệp mới, không sửa tệp cũ. Thêm bảng hay cột thì cập nhật `docs/data-dictionary.json` rồi chạy `npm run dict`.
- Giao diện dựng bằng `h()`, không dùng `innerHTML`. Giá trị CSS lấy từ các biến ở đầu `public/app.css`. Trang mới phải khai trong `PAGES` và trong lệnh `build:web`.
- Mọi đường ghi của API phải khai quyền; mặc định là từ chối.
- Sửa hành vi thì viết bài kiểm trước cho đỏ, rồi sửa cho xanh.
- Không đưa khoá bí mật, số điện thoại hay tên khách thật vào kho.

## Gửi việc về bản chính

Làm trên nhánh riêng của bạn, mở yêu cầu nhập vào nhánh `main` của bản sao này, rồi báo chủ dự án. Chủ dự án xem, kiểm và tự đưa vào bản chính.

Bản sao không tự cập nhật theo bản chính. Khi có bản mới, chủ dự án đẩy vào nhánh `tu-ban-chinh`; bạn gộp nhánh đó vào nhánh của mình.
