# Bảng việc: đăng ký xong dùng được ngay (phần hai)

- **Ngày lập:** 2026-12-08. **Bản thiết kế:** `docs/superpowers/specs/2026-12-08-dang-ky-dung-ngay-design.md` (chủ duyệt 8/12/2026: «A-a, B-a, duyệt, lập kế hoạch đi»).
- **Trạng thái:** xong 0 / 21 việc. Việc kế tiếp: Task 0 của bản 1 (soạn văn bản quyết định lượt 1 để chủ duyệt). Tài liệu sống: người thi công sửa dòng này và cột «Trạng thái» ở mục 6 sau mỗi việc.
- **Ba kế hoạch:** `…-ban-1-phieu-ngan-mot-nguoi.md`, `…-ban-2-may-tu-mo.md`, `…-ban-3-phan-cong-ty.md` (cùng thư mục, cùng tiền tố `2026-12-08-dang-ky-dung-ngay`). Bản 1 viết đủ tới từng bài kiểm. Bản 2 và bản 3 viết tới mức giao diện mã và tiêu chí; trước Task 1 của mỗi bản đó phải kiểm kê lại mã sau bản trước rồi mới chốt bước.
- **Hai nửa:** mục 1 đến 3 cho chủ dự án (lời thường). Mục 4 trở đi cho người thi công.

---

## 1. Ba bản phát hành, theo thứ tự

| Bản | Bạn nhận được gì | Bạn cần làm gì |
|---|---|---|
| 1 | Phiếu đăng ký ngắn (tên, số điện thoại, loại đối tác). Một người (Quản lý bán hàng hoặc Quản trị hệ thống) vừa kiểm vừa mở tài khoản. Tài khoản mới nộp giấy tờ sau ở «Hoàn tất hồ sơ». Chưa kiểm giấy tờ thì chưa được trả sau, kể cả «Trả lúc check-in» | Duyệt một văn bản gồm ba quyết định và một câu sửa luật ngày 15/11, kèm câu cho phép. Xem ảnh thật rồi chạy lệnh nhập và lệnh triển khai |
| 2 | Số điện thoại và email chưa có trong Danh bạ thì máy mở tài khoản ngay; người đăng ký đặt mã PIN liền, không xin mã lần hai. Có công tắc «Tự mở tài khoản» và trần mỗi ngày | Duyệt một văn bản (một quyết định, một câu sửa luật, phần lộ ở câu A). Đặt cấp 6 ở ô «Cấp cho đối tác tự đăng ký». Tự bật công tắc khi sẵn sàng |
| 3 | Người đã có tài khoản khai phần công ty trong «Tổ chức của tôi». Người chỉ làm cho công ty chọn «Đăng ký cho công ty» | Duyệt một văn bản (một quyết định). Xem ảnh, chạy hai lệnh |

Mỗi bản làm xong, phát hành xong mới sang bản sau. Thứ tự xen với phần một (đề xuất ngày 8/12, chủ đã xem và không đổi): phần một bản 2 → **phần hai bản 1 → phần hai bản 2** → phần một bản 3 → phần một bản 4 → **phần hai bản 3** → phần ba.

## 2. Bốn điều tôi thấy thêm khi lập kế hoạch

1. **Bước duyệt riêng không biến mất hẳn trong mã.** Phiếu đang chờ duyệt lúc phát hành vẫn phải có người xử lý, nên bốn lệnh của bước duyệt (xem, từ chối, trả về, gửi lại lời mời) chuyển sang tay người kiểm; chỉ lệnh «Duyệt» được thay bằng «Mở tài khoản».
2. **Thư báo cho phiếu «Hoàn tất hồ sơ»** gửi tới email liên hệ của hồ sơ. Hồ sơ không còn email thì không có thư; trạng thái vẫn hiện trong Nền tảng.
3. **Ảnh căn cước hai mặt ở phiếu «Hoàn tất hồ sơ» là bắt buộc bằng luật trong mã**, vì bảng cài đặt ô tệp hiện có không diễn đạt được «bắt buộc riêng cho loại phiếu này». Bản thiết kế ghi «theo bảng ô tệp»; chỗ lệch nhỏ này sẽ nêu trong văn bản quyết định lượt 1.
4. **Thẻ nhắc «Hoàn tất hồ sơ» nằm ở dải chung đầu trang**, nên có thể làm gói trang Đơn hàng vượt trần cỡ. Văn bản quyết định lượt 1 xin sẵn mức nới tối đa 600 byte; vượt số đó thì dừng và hỏi lại.

## 3. Điều chưa biết

- Chưa đo thời gian. Bản 1 lớn (ngang bản 3 của phần một về số hàng rào phải sửa); bản 2 vừa; bản 3 vừa.
- Chưa biết bản chạy thật có bao nhiêu phiếu đang mở, và cấp 6 đang mang mức nào.
- Chưa biết Nền tảng đã lên kho ứng dụng chưa (trong kho mã không có dấu vết). Nếu đã lên, lối xin xoá tài khoản (ADR-0200 Đ4) nên được duyệt trước khi bật công tắc của bản 2.

---

## 4. Ràng buộc chung (mọi task của cả ba kế hoạch đều phải thoả)

- **Thứ tự và nhánh:** bản 1 → 2 → 3. Mỗi bản thi công trong một worktree riêng cắt từ bản chính SAU khi bản trước đã vào bản chính. Phiên lập kế hoạch không thi công (mỗi phiên một vai).
- **Cổng:** Task 0 của mỗi bản là văn bản quyết định (ADR) do chủ duyệt, kèm trang ghép khi có từ hai quyết định, kèm diff Hiến chương 5.29 ở bản 1 và bản 2, kèm câu cho phép «xây trên lỗ đang hở HC-5.19» ghi vào `docs/quyen-hoan.json`. Chưa duyệt thì không viết mã của bản đó. Tệp luật (`docs/adr/`, `docs/ARCHITECTURE.md` qua đề xuất, `CLAUDE.md`) chỉ sửa bằng công cụ sửa tệp, gom mỗi tệp một lần ghi.
- **Trước khi bắt đầu mỗi bản, kiểm phiên song song:** `git worktree list`; `git for-each-ref --sort=-committerdate refs/heads | head -15`; liệt kê phiên đang mở không lọc theo nhóm; `ls migrations | tail -3` và `ls docs/adr | tail -3` trên bản chính lẫn mọi nhánh chưa nhập. Thấy phiên khác chạm `src/modules/dang-ky`, `src/shared/tra-sau.ts`, `src/shared/tra-luc-checkin.ts`, `src/shared/permissions.ts` thì dừng, báo chủ.
- **Số migration và số ADR đặt lúc làm** (ngày 8/12: migration lớn nhất mọi nhánh 0201, ADR lớn nhất 0244). Không sửa migration đã có trên bản chính. **Tên migration mới không được kết thúc bằng `_dang_ky.sql`** (bài `src/migrations-dang-ky.test.ts` đòi đúng một tệp tên như vậy).
- **Mã bất biến:** `R-DK-6`, `R-DK-7`, `R-DK-8` đã có chủ. Bất biến mới lấy từ `R-DK-9`. (Bản thiết kế ghi tên giữ chỗ `R-DK-6`; dùng `R-DK-9`.)
- **Kiểm kê lại:** ba kế hoạch dựa trên mã ở bản chính `c325b057` (8/12). Trước Task 1 của mỗi bản, mở lại đúng các hàm nêu ở «Giao diện mã»; chữ ký khác thì sửa kế hoạch trước, ghi vào sổ điều phối.
- **Bài kiểm:** mỗi task đỏ trước, xanh sau. Giữa chừng chỉ chạy `node --test <tệp liên quan>` và `npm run typecheck`. `npm test` và `npm run test:e2e` chạy mỗi bộ MỘT lần ở task áp chót của bản, với `TMPDIR=$(mktemp -d)`; không chạy khi phiên khác đang chạy bộ kiểm. Bài đỏ vì mã ngẫu nhiên thì chạy riêng lại một lần. Không nối lệnh lưu sau ống `| grep`.
- **Route mới phải khai ở mọi danh sách rào** trước khi coi là xong (bài học bản 1 phần một). Danh sách đủ ở mục «Hàng rào phải khai» của kế hoạch bản 1; bản 2, 3 dùng lại.
- **Giao việc:** trợ lý thi công dùng mô hình tầm trung trở lên; đề giao ghi sẵn tệp và tên hàm, dặn đọc cả khối. Mỗi bản MỘT vòng người kiểm độc lập ở task cuối (giao kèm mã lần lưu), chạy song song với người đánh giá giao diện; người kiểm chỉ làm đúng các phép sửa cố ý mà kế hoạch liệt kê. Lỗi Thấp không mở vòng sửa riêng.
- **Luật mã:** chữ giao diện, câu báo, tài liệu, thông điệp lưu đều tiếng Việt có dấu; gọi hệ thống là «Nền tảng»; chữ nút và nhãn tra `docs/BANG-THAM-CHIEU.md`, chưa có thì dùng đúng mục 7 của bản thiết kế (phương án đầu), khai «đã chốt» với nguồn «chủ duyệt bản thiết kế 8/12, không chọn riêng từng chữ». Tiền là số nguyên đồng, chỉ máy chủ tính. Module chỉ import nhau qua `index.ts`; chỉ module chủ ghi bảng của mình; `dang-ky` và `parties` là module nghiêm (SQL qua `defineSql`). `billing` và `orders` KHÔNG import `dang-ky`: dữ kiện đi qua hàm do gốc lắp ráp tiêm. Giao diện dựng bằng `h()`, không `innerHTML`, giá trị CSS qua token, ô gõ 16px, dùng thành phần của khung gốc. Nhật ký, lịch sử phiếu, câu báo lỗi không ghi số điện thoại, email, số giấy tờ, ngày sinh, địa chỉ.
- **Hàng rào mới** (bài quét, trigger, tham số bắt buộc) phải được quan sát chặn thật một lần rồi mới ghi vào `docs/SO-HANG-RAO.md` kèm ngày. Hàng rào bị đổi theo ADR cũng vậy.
- **Tài liệu sửa cùng lần lưu:** `docs/SYSTEM-DESIGN.md`, `docs/CHANGE-GUIDE.md`, `docs/data-dictionary.json` (rồi `npm run dict`), `docs/kernel-18.md` (dòng 1, 2, 4, 9, 10, 12 theo mục 13 của bản thiết kế), mục nhật ký thay đổi, runbook ở `docs/HANDOFF-N1.md`. Không ghi số dòng mã vào tài liệu sống.
- **Cấm AI tự chạy:** `git push`, nhập vào bản chính, `wrangler deploy`, áp migration lên bản chạy thật, mọi lệnh ghi hay `d1 execute` trên cơ sở dữ liệu thật. Cuối mỗi bản đưa chủ MỘT khối lệnh `npm run day-len`, nói rõ có cần triển khai không.
- **Sổ điều phối:** `docs/superpowers/plans/2026-12-08-dang-ky-dung-ngay-thi-cong-nhat-ky.md`, lập khi bắt đầu bản 1; ghi phán quyết, nợ, số đo thời gian.

## 5. Tên dùng chung giữa các bản (đặt ở bản nào, bản nào dùng lại)

| Tên | Đặt ở | Dùng lại ở |
|---|---|---|
| Loại phiếu `HOAN_TAT`; cột `dk_registration.owner_staff_id`, `dk_registration.awaits_documents` | Bản 1, Task 1 | Bản 1 Task 2–5; Bản 3 (loại phiếu `THEM_TO_CHUC` theo cùng khuôn) |
| `truongDung(body, phieu)`, kiểu `LoaiPhieuKhai = "MO" \| "HOAN_TAT"`, khu ô `hoSo` | Bản 1, Task 1 | Bản 1 Task 2, 4, 5; Bản 3 |
| `mucKetLuanDuoc`, `mucPhaiDatKhiMo`, `mucPhaiDatHoanTat` | Bản 1, Task 1 | Bản 1 Task 2, 4; Bản 2 Task 2 |
| `POST /api/dang-ky/phieu/:id/mo-tai-khoan`, hàm `moTaiKhoanTuPhieu` | Bản 1, Task 2 | Bản 2 Task 2 (tác nhân gọi cùng phần lõi); Bản 3 Task 2 |
| `choGiayTo(db, partyId)`, `ctx.choGiayTo`, mã `cho_giay_to`, `CAU_CHO_GIAY_TO`, `ConDuocDungTraSauResponse.choGiayTo` | Bản 1, Task 3 | Bản 1 Task 5 |
| Ô quyền `registration.self_complete`; route `/api/dang-ky/hoan-tat*`; `POST /api/dang-ky/phieu/:id/kiem-dat` | Bản 1, Task 4 | Bản 1 Task 5; Bản 3 Task 1 |
| Tác nhân `TU_MO_TAI_KHOAN`, ô `registration.auto_open`; cột `dk_policy.auto_open`, `auto_open_daily_cap`, `instant_pin_minutes` | Bản 2, Task 1 | Bản 2 Task 2–4 |
| `coHoSoMangLienHe` (của `parties`), `tuMoSauKhiGui` (của `dang-ky`) | Bản 2, Task 2 | Bản 2 Task 3–4 |

## 6. Bảng việc

Trạng thái: «chưa» · «đang» · «xong» (kèm mã lần lưu) · «chờ chủ».

### Bản 1 — `2026-12-08-dang-ky-dung-ngay-ban-1-phieu-ngan-mot-nguoi.md`

| Task | Việc | Xong khi | Trạng thái |
|---|---|---|---|
| 1.0 | ADR lượt 1 (ba quyết định), diff Hiến chương 5.29, trang ghép, câu cho phép, mức nới trần gói | Chủ duyệt | chưa |
| 1.1 | Dữ liệu và luật thuần: migration, hợp đồng trường, mục phải đạt, ô quyền | Bài migration, bài hợp đồng trường, bài quyền xanh; chỉ mục «một phiếu hoàn tất đang mở» và trigger dấu chờ giấy tờ đã quan sát chặn thật | chưa |
| 1.2 | Phiếu ngắn và lệnh một người «Mở tài khoản» | Quản lý bán hàng mở một mình ra 200; Quản trị, Nhân sự ra 403; hồ sơ mới mang «Chưa xác minh» và dấu chờ giấy tờ | chưa |
| 1.3 | Cổng trả sau và «Trả lúc check-in» | Bên đặt chờ giấy tờ: trả sau theo dịch vụ, theo hạn mức và check-in đều bị từ chối, kể cả khi đổi bên đặt và lúc xác nhận; đối tác cũ y như trước; sổ vàng không sửa đáp án | chưa |
| 1.4 | Phiếu «Hoàn tất hồ sơ» và lệnh «Kiểm đạt» | Tài khoản chờ giấy tờ nộp được; người đã mở tài khoản đó kiểm thì 409; người khác kiểm đạt thì trả sau mở ngay | chưa |
| 1.5 | Giao diện: trang đăng ký ngắn, màn văn phòng, trang «Hoàn tất hồ sơ», thẻ nhắc, câu ở form đặt đơn | Bài giao diện xanh; gói không vượt mức đã duyệt | chưa |
| 1.6 | e2e, kịch bản Chrome, tài liệu, bảng tham chiếu, nhật ký thay đổi | `npm test`, e2e xanh một lần | chưa |
| 1.7 | Kiểm độc lập, đánh giá giao diện, lệnh cho chủ | Không còn lỗi Cao, Trung; chủ đã có ảnh và lệnh | chưa |

### Bản 2 — `2026-12-08-dang-ky-dung-ngay-ban-2-may-tu-mo.md`

| Task | Việc | Xong khi | Trạng thái |
|---|---|---|---|
| 2.0 | ADR lượt 2 (một quyết định), diff Hiến chương 5.29, ngoại lệ ADR-0186 Đ1, câu cho phép | Chủ duyệt | chưa |
| 2.1 | Chính sách (công tắc, trần, phút đặt PIN liền), tác nhân và ô quyền, câu chốt nhánh tác nhân | Công tắc gieo tắt; câu chốt từ chối khi tắt, vượt trần, có phần tổ chức | chưa |
| 2.2 | Tra trùng liên hệ và lệnh tự mở trong lời gọi gửi phiếu | Số và email mới: phiếu ra «Đã duyệt» ngay; trùng, tắt, vượt trần: cùng một câu trả lời như phiếu thường | chưa |
| 2.3 | Đặt mã PIN liền | Trong số phút cho phép không đòi mã; quá thì đòi; phiếu do người mở vẫn đòi mã | chưa |
| 2.4 | Giao diện: bước đặt PIN liền, danh sách «Tài khoản máy vừa mở», công tắc và trần | Bài giao diện xanh | chưa |
| 2.5 | e2e, kịch bản Chrome, tài liệu, nhật ký thay đổi | `npm test`, e2e xanh một lần | chưa |
| 2.6 | Kiểm độc lập, đánh giá giao diện, lệnh cho chủ | Như 1.7 | chưa |

### Bản 3 — `2026-12-08-dang-ky-dung-ngay-ban-3-phan-cong-ty.md`

| Task | Việc | Xong khi | Trạng thái |
|---|---|---|---|
| 3.0 | ADR lượt 3 (một quyết định), câu cho phép | Chủ duyệt | chưa |
| 3.1 | Phiếu «Thêm công ty» của tài khoản đã có và lệnh kiểm | Công ty mới: người khai thành người quản lý; gắn công ty có sẵn: không ai thành người quản lý | chưa |
| 3.2 | «Đăng ký cho công ty» trên trang công khai | Luôn chờ văn phòng; một người mở tài khoản, công ty và người quản lý trong một lô | chưa |
| 3.3 | Giao diện: «Tổ chức của tôi», trang đăng ký, màn văn phòng | Bài giao diện xanh | chưa |
| 3.4 | e2e, kịch bản Chrome, tài liệu, nhật ký thay đổi | `npm test`, e2e xanh một lần | chưa |
| 3.5 | Kiểm độc lập, đánh giá giao diện, lệnh cho chủ | Như 1.7 | chưa |

## 7. Phiên khác đang mở (kiểm ngày 8/12/2026, 14 giờ)

- Không nhánh chưa nhập nào (lưu trong ba ngày gần nhất) chạm `src/modules/dang-ky`, luật trả sau, `permissions.ts` hay `migrations/`.
- Đang chạy: phiên «RA 1 xóa toàn bộ đơn hàng» (nhánh `claude/ra1-delete-all-orders-b88229`) và phiên «Sửa gọn các tệp luật AI đọc» (`claude/lucid-agnesi-04b7b4`, chạm `CLAUDE.md`). Phiên «Yêu cầu phát hành trên App Store/Google Play» đang nghỉ; hỏi chủ kết quả của nó trước bản 2.
- Phần một: bản 2, 3, 4 chưa có phiên thi công. Phần một bản 4 và phần hai bản 1 cùng chạm `billing`: không thi công song song.
