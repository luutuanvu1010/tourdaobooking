# Kế hoạch thi công bản 3: phần công ty khai sau, «Đăng ký cho công ty» (lát E)

> **Cho người thi công:** dùng `superpowers:subagent-driven-development` (khuyến nghị) hoặc `superpowers:executing-plans`, làm từng task theo thứ tự; bước dùng ô đánh dấu `- [ ]`. Trước khi bắt đầu, đọc lát E ở mục 12 và mục 7, 8, 10 của bản thiết kế, ADR-0212 (Đ4 đến Đ6), ADR-0213 (Đ2, Đ6, Đ7, Đ9), rồi mục «Ràng buộc chung» của bảng việc `docs/superpowers/plans/2026-12-08-dang-ky-dung-ngay-danh-sach-viec.md`. **Làm sau khi bản 2 đã vào bản chính** (theo thứ tự xen kẽ với phần một: sau bản 4 của phần một). Kế hoạch này viết tới mức giao diện mã và tiêu chí; **Task 1 bước 0 là kiểm kê lại mã rồi chốt từng bước.**

**Mục tiêu:** tài khoản Đối tác đã có khai phần công ty (tên, mã số thuế, giấy phép kinh doanh kèm ảnh) trong «Tổ chức của tôi»; một người ở văn phòng kiểm một lần; công ty mới thì người khai thành người quản lý, công ty có sẵn thì không. Trang đăng ký công khai bỏ công tắc «đăng ký cho cả tổ chức», thay bằng lối «Đăng ký cho công ty» cho người chỉ làm cho công ty; lối này luôn đi văn phòng.

**Kiến trúc:** loại phiếu thứ ba `THEM_TO_CHUC` theo đúng khuôn phiếu «Hoàn tất hồ sơ» của bản 1 (chủ phiếu là tài khoản, route dưới phiên Nền tảng, kiểm bằng `kiem-dat`), mang phần tổ chức ở `dk_submission_org` đang có. Lô kiểm dùng lại các câu phần tổ chức của `parties` mà lô duyệt đang ghép (`cauMoHoSoToChucDangKy`, `cauQuanLyToChucDangKy`, `cauGhiGiaTriToChuc`, `cauXacMinhToChucTuPhieu`, `cauChuyenTepChoToChuc`) và câu cấp mặc định của `pricing` cho hồ sơ tổ chức. «Đăng ký cho công ty» là phiếu mở tài khoản có phần tổ chức và vai cá nhân rỗng, vốn đã được lệnh «Mở tài khoản» xử lý.

**Công nghệ:** TypeScript (Cloudflare Worker, D1), `node --test`, esbuild; không thêm thư viện.

**Đặc tả:** `docs/superpowers/specs/2026-12-08-dang-ky-dung-ngay-design.md`, lát E. Kiểm kê mã ngày 8/12/2026 ở bản chính `c325b057` (trước bản 1).

**Xây trên lỗ đang hở: HC-5.19** (có migration). **Kernel 18:** dòng 2, 9.

**Đối chiếu:** Oracle 1 (tổ chức là một hồ sơ, người là một hồ sơ, quan hệ đứng giữa), MWG T2 (hồ sơ tổ chức chỉ sinh từ một lệnh kiểm). Chọn: dùng lại khuôn phiếu của bản 1, không thêm đường ghi hồ sơ tổ chức mới.

## Ràng buộc riêng của bản 3

- **Gắn vào công ty có sẵn không bao giờ sinh người quản lý** (ADR-0212 Đ5 mục 3, ADR-0213 Đ6): giữ nguyên, có bài kiểm.
- **Lính gác ADR-0125 đ5 áp cho lệnh kiểm phiếu `THEM_TO_CHUC`** như phiếu hoàn tất: người đã mở hoặc đã chạm tài khoản chủ phiếu không kiểm công ty của nó (công ty được kiểm là được «Trả sau theo dịch vụ»).
- **Máy không tự mở phiếu có phần tổ chức** (câu chốt của bản 2 đã chặn): giữ, có bài kiểm lại.
- **Phiếu mở tài khoản gửi LẦN ĐẦU có phần tổ chức thì vai cá nhân phải rỗng.** Phiếu kiểu cũ (vừa vai cá nhân vừa tổ chức) đang mở lúc phát hành vẫn gửi lại và được mở như bản 1.
- **Chữ:** mục 7 của bản thiết kế: «Đăng ký cho công ty»; nút trong «Tổ chức của tôi»: «Thêm công ty» (chữ của lát E; khai bảng tham chiếu, nguồn «chủ duyệt bản thiết kế 8/12/2026»).

## Trọng tâm soát

1. **Người khai trúng mã số thuế hoặc số giấy phép của một công ty có sẵn** ⇒ người kiểm thấy gợi ý, gắn vào công ty đó thì người khai không thành người quản lý, không thấy công nợ của công ty. Task 1 ca (c).
2. **Tài khoản chờ giấy tờ thêm công ty** ⇒ được; đơn đứng tên công ty (đã kiểm) trả sau theo dịch vụ được, đơn đứng tên cá nhân vẫn bị chặn. Task 1 ca (e).
3. **Một tài khoản thêm hai công ty lần lượt** ⇒ được, mỗi lúc một phiếu đang mở; thêm lại đúng công ty mình đang quản lý ⇒ 409 có câu rõ. Task 1 ca (f).
4. **Người đăng ký cho công ty mà công ty đó đã có trong Danh bạ** ⇒ tài khoản sinh ra không vai, không liên kết sẽ bị chặn trước lô (409 đang có của ADR-0213 Đ7.7), người kiểm trả phiếu về hoặc từ chối. Task 2 ca (c).
5. **Người khai phần công ty rồi rút, hoặc bị từ chối** ⇒ ảnh giấy phép bị gỡ theo luật tệp chờ; không dòng nào ở bảng hồ sơ tổ chức. Task 1 ca (g).

## Người lập kế hoạch quyết

- **Loại phiếu riêng `THEM_TO_CHUC`**, không ghép vào phiếu «Hoàn tất hồ sơ»: hai phiếu có người được mở khác nhau (hoàn tất chỉ cho tài khoản chờ giấy tờ; thêm công ty cho mọi tài khoản Đối tác) và mục phải đạt khác nhau.
- **Dùng chung handler với phiếu hoàn tất,** tham số hoá theo loại phiếu; đường dẫn riêng `/api/dang-ky/them-to-chuc*`; cùng ô `registration.self_complete`.
- **Mục phải đạt của phiếu `THEM_TO_CHUC`** = mục bắt buộc của tổ chức theo ADR-0210 (`mucXacMinhBatBuocToChuc`); không có `CALLED` (số của tài khoản đã được gọi ở phiếu hoàn tất, hoặc chưa cần vì tài khoản chưa trả sau cá nhân).
- **Trang giao diện dùng lại trang «Hoàn tất hồ sơ»** ở chế độ công ty, không thêm trang.
- **Người đăng ký cho công ty vẫn mang dấu chờ giấy tờ** như mọi hồ sơ mới không căn cước (lát C.1 của bản thiết kế). Họ đặt đơn đứng tên công ty nên không bị chặn; thẻ «Hoàn tất hồ sơ» vẫn hiện cho họ.

---

### Task 0: ADR lượt 3 (cổng: chủ duyệt rồi mới làm Task 1)

**Tệp:** tạo `docs/adr/ADR-<số kế tiếp>-phan-cong-ty-khai-sau-va-dang-ky-cho-cong-ty.md`; sửa `docs/adr/README.md`, `docs/quyen-hoan.json`. Chỉ dùng công cụ sửa tệp. Việc của phiên điều phối.

- [ ] **Bước 1: soạn ADR** một quyết định: Đ1 phiếu «Thêm công ty» (ai mở, khai gì, ai kiểm, lính gác, lô ghi gì, người quản lý); Đ2 «Đăng ký cho công ty» (thay công tắc trên trang đăng ký; luôn đi văn phòng; vai cá nhân rỗng); Đ3 cấp của công ty mới theo ADR-0209. Mở rộng ADR-0212 Đ4, Đ6; giữ ADR-0213. Bảng «Chữ trên màn», Đối chiếu, Hệ quả, Hoàn tác, dòng «Xây trên lỗ đang hở: HC-5.19». Trang ghép nếu bảng `dk_registration` nhận loại thứ ba làm đổi nghĩa một ô quyền (nêu rõ ô `registration.self_complete` nay mở cho hai loại phiếu).
- [ ] **Bước 2: trình chủ;** ghi lời duyệt, câu cho phép; **lưu.**

### Task 1: phiếu «Thêm công ty» và lệnh kiểm

**Tệp:** tạo `migrations/<số kế tiếp>_phieu_them_to_chuc.sql`, bài migration; sửa `src/modules/dang-ky/hoan-tat-route.ts`, `kiem-dat-route.ts` (+ bài), `repository.ts`, `index.ts`, `xac-minh-route.ts`, `src/index.ts` (lô kiểm phần tổ chức), `src/shared/dang-ky-truong.ts` (`truongDung` nhận loại `"THEM_TO_CHUC"`: chỉ nhóm `toChuc`, `giayPhepThem` và `chinhSachPhienBan`), `scripts/audit-checks.mjs`, các bài ở bảng «Hàng rào phải khai» của kế hoạch bản 1.

**Giao diện mã (sinh ra):**

| Route (cổng `staff`, ô `registration.self_complete`) | Việc |
|---|---|
| `GET /api/dang-ky/them-to-chuc` | Phiếu đang mở của tài khoản (nếu có), vai tổ chức đang mở, ô tệp |
| `POST /api/dang-ky/them-to-chuc` | Mở phiếu `THEM_TO_CHUC`; chính sách riêng tư đang hiệu lực phải có tích «thu thông tin tổ chức», không thì 409 |
| `POST /api/dang-ky/them-to-chuc/tep` · `/gui` · `/rut` | Như phiếu hoàn tất; `gui` kiểm bằng `kiemPhanToChuc` đang có, ảnh GPKD bắt buộc, vai tổ chức đang mở, tích «Tôi được tổ chức cho phép đăng ký thay» |

`POST /api/dang-ky/phieu/:id/kiem-dat` nhận phiếu `THEM_TO_CHUC` với thân `{ phienBan, hoSoToChuc: { kieu: "MOI" } | { kieu: "CO_SAN", partyId } }`. Kiểm trước lô: mục tổ chức đạt; `toChucDichHopLe`; `trungToChucKhac`; chủ phiếu chưa gắn với công ty đích; lính gác đ5. Lô: `[câu «đạt» (kết luận Danh bạ của người = hồ sơ chủ phiếu; của tổ chức theo thân) → câu chốt → cauMoHoSoToChucDangKy (khi MOI) → cauQuanLyToChucDangKy (khi MOI) → cauGhiGiaTriToChuc → cauXacMinhToChucTuPhieu → cauChuyenTepChoToChuc → câu cấp mặc định cho hồ sơ tổ chức → phiếu sang DA_DUYET, ẩn danh bản khai và phần tổ chức → nhật ký → thư]`.

Migration: tạo lại `dk_registration_kind_ins` nhận thêm `THEM_TO_CHUC` (đòi `owner_staff_id`); chỉ mục duy nhất «một phiếu thêm công ty đang mở mỗi tài khoản».

- [ ] **Bước 0: kiểm kê lại** `hoan-tat-route.ts`, `kiem-dat-route.ts`, lô duyệt phần tổ chức ở `src/index.ts`, `dk_decision_guard` sau bản 2; sửa kế hoạch nếu khác. Lưu ý đã biết: trigger `dk_submission_org_version` đòi có dòng `dk_submission` cùng phiên bản, nên phiếu `THEM_TO_CHUC` vẫn chèn bản khai cá nhân (chép họ tên và số của tài khoản như phiếu hoàn tất).
- [ ] **Bước 1: bài kiểm đỏ:** (a) đối tác khai công ty mới, người kiểm `B` kết luận mục tổ chức, chọn «hồ sơ tổ chức mới» ⇒ một hồ sơ tổ chức mang vai đã chọn, một liên kết `MANAGER_OF` từ hồ sơ của người khai, dòng xác minh cho tên pháp lý, mã số thuế, GPKD, tệp thành tệp của tổ chức, cấp riêng theo chính sách của vai tổ chức; không tài khoản mới; (b) người đã mở tài khoản của người khai kiểm ⇒ 409 `verify_conflict`; (c) gắn công ty có sẵn ⇒ không liên kết quản lý nào mới, người khai gọi `GET /api/to-chuc/:id` của công ty đó ⇒ không thấy; (d) số GPKD hoặc mã số thuế trùng công ty khác mà người kiểm chọn «mới» ⇒ 409 trước lô; (e) tài khoản chờ giấy tờ: thêm công ty được; sau khi kiểm, đơn đứng tên công ty với dịch vụ trả sau ⇒ 201, đơn đứng tên cá nhân ⇒ 409 `cho_giay_to`; (f) phiếu thứ hai khi phiếu đầu đang mở ⇒ trả phiếu đầu; thêm lại công ty đang quản lý ⇒ 409; (g) rút, từ chối ⇒ tệp chờ có quyết gỡ, không dòng `pty_organization` mới; (h) chính sách riêng tư chưa có tích tổ chức ⇒ không mở được; (i) Bán hàng gọi route của người nộp ⇒ 403; nhật ký không chứa mã số thuế, số giấy phép.
- [ ] **Bước 2–4:** chạy đỏ; viết; chạy xanh cùng `node --test src/modules/dang-ky/ src/audit-invariants.test.ts` và các bài rào; `npm run typecheck`; `npm run dict`. Bất biến `R-DK-10` mở rộng cho loại mới.
- [ ] **Bước 5: quan sát chặn thật** lính gác ở ca (b) và chỉ mục một phiếu đang mở; ghi `docs/SO-HANG-RAO.md`. **Lưu** `git commit -m "Phiếu «Thêm công ty»: phần tổ chức khai sau, một người kiểm, người quản lý cho công ty mới"`.

### Task 2: «Đăng ký cho công ty» trên trang công khai

**Tệp:** sửa `src/modules/dang-ky/phieu-route.ts` (+ bài), `rules.ts`, bài của `tu-mo.ts`.

- [ ] **Bước 1: bài kiểm đỏ:** (a) phiếu mới gửi lần đầu có phần tổ chức VÀ vai cá nhân ⇒ 400 có câu «Đăng ký cho công ty thì không chọn vai cá nhân.» (khai bảng tham chiếu); phiếu kiểu cũ đã có `current_version ≥ 1` gửi lại ⇒ được; (b) phiếu có phần tổ chức, vai cá nhân rỗng, công ty mới: Quản lý bán hàng «Mở tài khoản» ⇒ một lô: tài khoản, hồ sơ người, hồ sơ tổ chức, `MANAGER_OF`; `awaits_documents = 1`; (c) cùng phiếu, người kiểm chọn gắn công ty có sẵn ⇒ 409 `org_member_needs_invite`, không ghi gì; (d) công tắc tự mở bật, số và email mới ⇒ phiếu vẫn `CHO_XAC_MINH`, thân thường.
- [ ] **Bước 2–4:** chạy đỏ; viết; chạy xanh; `npm run typecheck`. **Lưu** `git commit -m "«Đăng ký cho công ty»: phiếu có phần tổ chức không mang vai cá nhân, luôn đi văn phòng"`.

### Task 3: giao diện

**Tệp:** sửa `web/dang-ky.ts`, `web/to-chuc-cua-toi.ts`, `web/hoan-tat-ho-so.ts`, `web/dang-ky-hang-cho.ts`, bài giao diện tương ứng.

- [ ] **Bước 1: bài kiểm đỏ** (DOM giả): trang đăng ký không còn công tắc «đăng ký cho cả tổ chức»; có hai lối ở đầu biểu mẫu, mặc định cá nhân; chọn «Đăng ký cho công ty» ⇒ ẩn ô chọn vai cá nhân và ô mã mời, hiện ô của phần tổ chức và ô ảnh GPKD có dấu bắt buộc; khi chính sách chưa mở phần tổ chức ⇒ không có lối này. «Tổ chức của tôi»: nút «Thêm công ty» cho tài khoản Đối tác, kể cả khi hai lời gọi danh sách lỗi (hàm hiện đang thoát sớm); đang có phiếu mở ⇒ hiện trạng thái thay cho nút. Trang «Hoàn tất hồ sơ» chế độ công ty: ô của nhóm `toChuc`, `giayPhepThem`. Màn văn phòng: phiếu `THEM_TO_CHUC` có khối mục tổ chức, khối Danh bạ của tổ chức, nút «Kiểm đạt»; không có khối Danh bạ của người, không ô chọn vai cá nhân.
- [ ] **Bước 2–4:** chạy đỏ; viết; chạy xanh; `npm run build:web`; `npm run typecheck`. **Lưu.**

### Task 4: e2e, kịch bản Chrome, tài liệu

- [ ] **Bước 1: e2e** `tests/e2e/them-cong-ty.mjs` (đối tác thêm công ty → kiểm → lập đơn tư cách công ty); sửa `tests/e2e/dang-ky.mjs` phần tổ chức theo lối «Đăng ký cho công ty»; `audit-invariants` sạch.
- [ ] **Bước 2: kịch bản Chrome** `dang-ky-to-chuc-smoke.mjs` theo lối mới; thêm `them-cong-ty-smoke.mjs` (390 và 1280).
- [ ] **Bước 3: tài liệu,** bảng tham chiếu, hướng dẫn Đối tác, mục nhật ký thay đổi.
- [ ] **Bước 4:** gộp bản chính; MỘT lần `npm test`, MỘT lần `npm run test:e2e`. **Lưu.**

### Task 5: kiểm độc lập, đánh giá giao diện, lệnh cho chủ

- [ ] **Bước 1:** `nguoi-kiem-doc-lap`, trần sửa cố ý bốn phép: (1) cho gắn công ty có sẵn sinh `MANAGER_OF`; (2) bỏ lính gác ở lệnh kiểm phiếu `THEM_TO_CHUC`; (3) bỏ luật «vai cá nhân phải rỗng»; (4) cho tác nhân mở phiếu có phần tổ chức (bỏ vế ở câu chốt).
- [ ] **Bước 2:** `nguoi-danh-gia-giao-dien`: trang đăng ký hai lối, «Tổ chức của tôi», trang khai công ty, màn văn phòng.
- [ ] **Bước 3–5:** sửa; gửi chủ ảnh, khối lệnh `npm run day-len`, nói rõ cần triển khai; cập nhật bảng việc.

## Nợ biết trước

- Người quản lý chưa tự sửa được tên pháp lý, mã số thuế của công ty sau khi kiểm; vẫn qua văn phòng.
- Công ty có sẵn chưa có người quản lý: văn phòng giao bằng màn đang có (ADR-0213 Đ6); chưa có lối để người khai xin làm người quản lý.
