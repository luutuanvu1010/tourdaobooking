# Kế hoạch thi công bản 2: máy tự mở tài khoản, đặt mã PIN liền (lát D)

> **Cho người thi công:** dùng `superpowers:subagent-driven-development` (khuyến nghị) hoặc `superpowers:executing-plans`, làm từng task theo thứ tự; bước dùng ô đánh dấu `- [ ]`. Trước khi bắt đầu, đọc lát D và lát F «Lượt 2» ở mục 12, câu A ở mục 5, mục 8, 16 của bản thiết kế, rồi mục «Ràng buộc chung» của bảng việc `docs/superpowers/plans/2026-12-08-dang-ky-dung-ngay-danh-sach-viec.md`. **Làm sau khi bản 1 đã chạy thật.** Kế hoạch này viết tới mức giao diện mã và tiêu chí; **Task 1 bước 0 là kiểm kê lại mã sau bản 1 rồi chốt từng bước** (tên hàm của bản 1 có thể đã đổi lúc thi công).

**Mục tiêu:** phiếu cá nhân gửi lần đầu, không phần tổ chức, có số điện thoại và email chưa xuất hiện ở tài khoản hay hồ sơ nào, được một tác nhân tự động mở tài khoản ngay trong lời gọi gửi phiếu; người đăng ký đặt mã PIN ở màn kế tiếp mà không xin mã lần hai. Mọi phiếu khác chờ văn phòng như bản 1. Quản trị hệ thống giữ công tắc và trần mỗi ngày.

**Kiến trúc:** tác nhân `TU_MO_TAI_KHOAN` giữ đúng một ô, gọi đúng phần lõi của lệnh «Mở tài khoản» (bản 1) với kết luận «hồ sơ mới». Công tắc, trần, «chỉ hồ sơ mới», «không phần tổ chức» nằm trong câu chốt của cơ sở dữ liệu (`dk_decision_guard`), nên một lời gọi lọt qua kiểm ở máy chủ vẫn bị chặn. Tra trùng liên hệ là một hàm đúng/sai của `parties`. Đặt PIN liền dùng mốc bắt đầu của phiên đăng ký (`startMs`, vốn đặt lúc nhập mã và giữ nguyên qua các lần cấp lại cookie).

**Công nghệ:** TypeScript (Cloudflare Worker, D1), `node --test`, esbuild; không thêm thư viện.

**Đặc tả:** `docs/superpowers/specs/2026-12-08-dang-ky-dung-ngay-design.md`, lát D. Kiểm kê mã ngày 8/12/2026 ở bản chính `c325b057` (trước bản 1).

**Xây trên lỗ đang hở: HC-5.19** (có migration). **Kernel 18:** dòng 1, 2, 4, 9, 10, 12.

**Đối chiếu:** Oracle 6 và Hiến chương 5.11 (tác nhân có định danh, một ô, đi qua lệnh có kiểm quyền, có nhật ký, không quyết tiền), Oracle 3 (công tắc và trần ở câu chốt), MWG T4 (tự động hoá sau khi phần người làm đã chạy). Lệch có tên, chủ duyệt ở Task 0: ADR-0186 Đ1 (tác nhân chạy trong một lời gọi công khai), ADR-0206 Đ8 (phần lộ ở câu A), ADR-0207 Đ7 (không đòi mã mới trong số phút cho phép).

## Ràng buộc riêng của bản 2

- **Điều kiện trước:** hỏi chủ kết quả phiên «Yêu cầu phát hành trên App Store/Google Play». Nền tảng đã lên kho mà lối xin xoá tài khoản (ADR-0200 Đ4) chưa có thì nói với chủ một lần trước Task 0; chủ quyết làm Đ4 trước hay không.
- **Công tắc gieo TẮT;** bật là việc của chủ trên bản chạy thật.
- **Tác nhân đúng một ô** (`registration.auto_open`), dựng ở đúng một tệp mới, gọi từ đúng một chỗ (`guiPhieu`). Bài N7 của `src/tac-nhan-tu-dong.test.ts` siết theo.
- **Máy không bao giờ:** gắn hồ sơ có sẵn; mở phiếu có phần tổ chức; mở phiếu gửi lại (chỉ lần gửi đầu, `current_version = 1`); mở khi một điều kiện đọc không được (đóng khi không rõ).
- **Mọi lý do không mở trả đúng câu trả lời của phiếu thường** (cùng mã trạng thái, cùng thân). Các bước tra chạy đủ, theo thứ tự cố định, không dừng sớm.
- **Tự mở hỏng giữa chừng không làm hỏng việc gửi:** phiếu ở `CHO_XAC_MINH`, người đăng ký nhận câu trả lời thường, lỗi ghi log không kèm dữ liệu khai.
- **Cấu hình công khai (`GET /api/dang-ky/cau-hinh`) không trả công tắc hay trần.**
- **Chữ:** mục 7 của bản thiết kế: «Tự mở tài khoản», «Tài khoản máy vừa mở», «Tài khoản đã mở. Đặt mã PIN để đăng nhập.», «Máy tự mở tài khoản» (tên tác nhân ở Nhật ký), «Văn phòng sẽ xem phiếu và báo bạn qua email.».

## Trọng tâm soát

1. **Hai phiếu khác email, cùng số điện thoại, gửi sát nhau** ⇒ đúng một tài khoản; phiếu kia nằm chờ văn phòng, người gửi nhận câu thường, không lỗi 500. Task 2 ca (f).
2. **Trần ở biên và qua nửa đêm giờ Việt Nam** ⇒ trần 1: phiếu thứ hai trong ngày chờ; sang ngày mới đếm lại. Task 1 ca (c), Task 2 ca (d).
3. **Phiếu gửi lại sau «Cần bổ sung»** ⇒ máy không mở. Task 2 ca (e).
4. **Mã mời vào tổ chức:** hợp lệ và khớp số ⇒ máy mở và mở liên kết thành viên; người mời hết quyền ⇒ phiếu chờ văn phòng, người đăng ký nhận câu thường. Task 2 ca (g).
5. **Công tắc tắt đúng lúc đang gửi** ⇒ câu chốt chặn, phiếu ở `CHO_XAC_MINH`, không hồ sơ, không tài khoản. Task 2 ca (h).
6. **Đặt PIN liền chỉ cho phiếu do tác nhân mở, trong số phút cho phép** ⇒ phiếu do người mở, hoặc quá phút, vẫn đòi mã email mới. Task 3 ca (b), (c).
7. **Cột «người tạo» trong lô duyệt** có khoá ngoại tới tài khoản hay không ⇒ không câu nào hỏng vì người quyết là tác nhân. Task 2 bước 0.

## Người lập kế hoạch quyết

- **«Trùng»** = số chuẩn hoá là số đăng nhập của một tài khoản, HOẶC có một dòng liên hệ đang mở (số hoặc email) ở BẤT KỲ hồ sơ nào, kể cả hồ sơ đã gộp và hồ sơ ở Thùng rác. Rộng hơn câu chữ của bản thiết kế («chưa gộp»); rộng thì thêm phiếu về tay người, không thêm rủi ro.
- **Chỉ lần gửi đầu.** Phiếu đã qua tay văn phòng thì văn phòng quyết.
- **Ba con số là cột của `dk_policy`:** công tắc, trần mỗi ngày (gieo 30), số phút đặt PIN liền (gieo 30). Màn chính sách cho đổi công tắc và trần; số phút đổi bằng migration như các hạn khác.
- **Ngày của trần tính trong câu chốt** bằng `date(decided_at, '+7 hours')` (giờ Việt Nam), vì trigger không nhận tham số.
- **Thư «đã duyệt» đang có dùng lại** cho tài khoản do máy mở.
- **Ô `registration.auto_open` khai hàng `chiToanQuyen()`** theo tiền lệ `registration.agent.purge`; không route nào cho người gọi.

---

### Task 0: ADR lượt 2 (cổng: chủ duyệt rồi mới làm Task 1)

**Tệp:** tạo `docs/adr/ADR-<số kế tiếp>-may-tu-mo-tai-khoan-doi-tac.md`, `docs/superpowers/specs/2026-12-08-dang-ky-luot-2/DE-XUAT-HIEN-CHUONG.md`; sửa `docs/adr/README.md`, `docs/quyen-hoan.json`. Chỉ dùng công cụ sửa tệp. Việc của phiên điều phối.

- [ ] **Bước 1: soạn ADR** một quyết định, các điều:
  - Đ1. Tác nhân `TU_MO_TAI_KHOAN`, một ô; điều kiện máy mở (đủ bảy điều của lát D.2, cộng «chỉ lần gửi đầu»); lớp câu chốt.
  - Đ2. Ngoại lệ có tên của ADR-0186 Đ1: tác nhân này chạy trong route gửi phiếu; cách bài N7 siết.
  - Đ3. Phần lộ còn lại so với ADR-0206 Đ8 (câu A, chủ chọn a ngày 8/12): nói rõ dò được gì, tốn gì, để lại dấu gì; bật công tắc là chấp nhận.
  - Đ4. Đặt PIN liền: thay một phần ADR-0207 Đ7; điều kiện; phần giữ nguyên.
  - Đ5. Công tắc, trần, danh sách «Tài khoản máy vừa mở».
  - Giới hạn phải nói thẳng (mục 16 của bản thiết kế): người giữ ô kiểm giấy tờ tự tạo đối tác giả qua trang công khai rồi tự kiểm; người chiếm số của người khác.
  - Bảng «Chữ trên màn». Đối chiếu. Hệ quả. Hoàn tác (tắt công tắc là đủ; tài khoản đã mở giữ nguyên). Dòng «Xây trên lỗ đang hở: HC-5.19».
- [ ] **Bước 2: diff Hiến chương 5.29** theo lát F «Lượt 2», chép nguyên chữ; sửa dòng 5.29 và dòng 5.11 của bảng thi hành.
- [ ] **Bước 3: trình chủ;** ghi lời duyệt, câu cho phép; **lưu.**

### Task 1: chính sách, tác nhân, câu chốt

**Tệp:** tạo `migrations/<số kế tiếp>_tu_mo_tai_khoan.sql`, `src/migrations-tu-mo.test.ts`; sửa `src/shared/permissions.ts`, `src/shared/permissions.test.ts`, `src/tac-nhan-tu-dong.test.ts` (hằng `MA`, `O_CUA`), `src/shared/audit-actions.ts` (nhãn tác nhân), `src/modules/dang-ky/repository.ts` (`ChinhSachDangKyRow`, `CHINH_SACH`, `DOI_CHINH_SACH`), `chinh-sach-route.ts` (+ bài), `docs/data-dictionary.json`, `src/hang-du-lieu.test.ts`.

**Giao diện mã (sinh ra):**
```ts
// src/shared/permissions.ts
export const MA_TAC_NHAN = [..., "TU_MO_TAI_KHOAN"] as const;
// QUYEN_TAC_NHAN: TU_MO_TAI_KHOAN: ["registration.auto_open"]; MATRIX: "registration.auto_open": chiToanQuyen(),
// src/modules/dang-ky/repository.ts — ChinhSachDangKyRow thêm
auto_open: number; auto_open_daily_cap: number; instant_pin_minutes: number;
// chinh-sach-route.ts — thân ghi thêm hai khoá bắt buộc
{ nhanDangKy: boolean, loaiMo: string[], dangHieuLuc: string, tuMo: boolean, tranTuMoNgay: number } // tranTuMoNgay nguyên, 1..500
```
Migration: ba cột `NOT NULL DEFAULT` (0, 30, 30) có `CHECK`; tạo lại `dk_decision_guard` (chép bản của bản 1) thêm nhánh khi `NEW.kind = 'DUYET' AND NEW.decided_by = 'TU_MO_TAI_KHOAN'`, `RAISE` nếu: dòng `dk_policy` hiệu lực lúc `decided_at` có `auto_open <> 1`; số dòng `dk_decision` cùng `decided_by`, cùng `date(decided_at, '+7 hours')` đã bằng trần; phiên bản có dòng `dk_submission_org`; `match_kind IS NOT 'NEW'`; `kind` của phiếu khác `PERSON`; `current_version <> 1`. Thêm vế ngược: `verified_by = 'TU_MO_TAI_KHOAN'` mà `decided_by` khác ⇒ `RAISE`.

- [ ] **Bước 0: kiểm kê lại** `dk_decision_guard`, `moTaiKhoanTuPhieu`, `loDuyetDangKy`, `guiPhieu`, `datPinKichHoat` sau bản 1; sửa kế hoạch nếu chữ ký khác; ghi sổ điều phối.
- [ ] **Bước 1: bài kiểm đỏ.** `src/migrations-tu-mo.test.ts` (chèn thẳng `dk_decision`): (a) công tắc tắt ⇒ lỗi; (b) bật, phiếu hợp lệ ⇒ được; (c) trần 1: quyết định thứ hai cùng ngày giờ Việt Nam ⇒ lỗi; quyết định lúc 17:30 UTC và 16:30 UTC hôm sau (hai ngày Việt Nam khác nhau) ⇒ cả hai được; (d) có phần tổ chức, `match_kind = 'EXISTING'`, `current_version = 2`, phiếu `HOAN_TAT` ⇒ mỗi ca một lỗi; (e) người quyết là tài khoản thường ⇒ không bị nhánh này chặn. Bài chính sách: thân thiếu `tuMo` ⇒ 400; đổi công tắc sinh một dòng `dk_policy` mới chép đủ mọi cột khác, có nhật ký; dòng gieo có `auto_open = 0`. `src/tac-nhan-tu-dong.test.ts`: sáu tác nhân, tác nhân mới đúng một ô.
- [ ] **Bước 2–4:** chạy đỏ; viết; chạy xanh; `npm run typecheck`; `npm run dict`.
- [ ] **Bước 5: quan sát chặn thật** từng vế của nhánh tác nhân; ghi `docs/SO-HANG-RAO.md`. **Lưu** `git commit -m "Tự mở tài khoản: chính sách, tác nhân một ô, câu chốt nhánh tác nhân"`.

### Task 2: tra trùng liên hệ và lệnh tự mở

**Tệp:** tạo `src/modules/dang-ky/tu-mo.ts`, `src/modules/dang-ky/tu-mo.test.ts`; sửa `src/modules/parties/repository.ts` và `index.ts` (hàm tra, bài cạnh), `src/modules/dang-ky/phieu-route.ts` (`guiPhieu`), `mo-tai-khoan-route.ts` (tách phần lõi), `src/shared/dang-ky-duyet.ts`, `src/index.ts` (`loDuyetDangKy` nhận người quyết là tác nhân), `src/tac-nhan-tu-dong.test.ts` (N7), `src/shared/lan-gui-mien.ts` nếu cần.

**Giao diện mã (sinh ra):**
```ts
// src/modules/parties (xuất qua index.ts) — không trả hồ sơ, chỉ đúng/sai
/** Có dòng liên hệ ĐANG MỞ mang số (đã chuẩn hoá) hoặc email (đã chuẩn hoá) này ở bất kỳ hồ sơ nào, kể cả đã gộp, kể cả ở Thùng rác. */
export async function coHoSoMangLienHe(db: D1Database, v: { phoneKey: string; emailKey: string }): Promise<boolean>;
// src/shared/dang-ky-duyet.ts — LoDuyetDangKyVao thêm
tacNhan?: MaTacNhan; // có ⇒ mọi dòng nhật ký của lô mang agentCode, staffId rỗng
// src/modules/dang-ky/tu-mo.ts — tệp DUY NHẤT dựng tacNhan("TU_MO_TAI_KHOAN")
export type KetQuaTuMo = { mo: true; hanDatPin: string } | { mo: false };
/** Chỉ `guiPhieu` gọi, ngay sau khi lô gửi thắng. Tự hỏi `can(tác nhân, "registration.auto_open")`. Không ném lỗi ra ngoài. */
export async function tuMoSauKhiGui(ctx: Pick<Ctx<"public">, "env" | "loDuyetDangKy" | "conQuyenMoi" | "exec">, v: { registrationId: string; identityId: string; at: string }): Promise<KetQuaTuMo>;
```
`tuMoSauKhiGui`: đọc chính sách, phiếu, bản khai, email của danh tính; chạy ĐỦ các bước tra (công tắc; đếm trong ngày; `current_version === 1`; không phần tổ chức; vai mở hoặc lời mời đang giữ khớp số và người mời còn quyền; `findStaffByPhone`; `coHoSoMangLienHe`) rồi mới quyết; đủ thì dựng lô bằng phần lõi của «Mở tài khoản» với `hoSo: { kieu: "MOI" }`, người quyết là tác nhân, kết luận `ROLE` đạt do tác nhân ghi, `choGiayTo` theo luật bản 1. Lô hỏng (câu chốt, số vừa có tài khoản) ⇒ `{ mo: false }`.
`guiPhieu` trả, khi `mo`: `{ trangThai: "DA_DUYET", datPinLien: true, hanDatPin }`; còn lại: đúng thân hôm nay.

- [ ] **Bước 0: kiểm kê cột «người tạo»** của mọi câu trong lô duyệt (hồ sơ, vai, tài khoản, cấp riêng, đồng ý, kết luận mục, `verified_by`, `decided_by`): cột nào có khoá ngoại tới tài khoản hoặc bị trigger đòi là tài khoản thì ghi rỗng và để nhật ký mang tác nhân; ghi bảng kiểm kê vào sổ điều phối.
- [ ] **Bước 1: bài kiểm đỏ** (`tu-mo.test.ts`, route thật, công tắc bật trừ khi nói khác):
  - (a) số và email mới ⇒ thân có `datPinLien: true`; phiếu `DA_DUYET`; một hồ sơ, một tài khoản `active = 0`; `awaits_documents = 1`; cấp riêng theo «Cấp cho đối tác tự đăng ký» của vai; `audit_log` dòng `staff_created` có `agent_code = 'TU_MO_TAI_KHOAN'`, `staff_id` rỗng.
  - (b) công tắc tắt; (c) số đã là số đăng nhập; số trùng liên hệ của một hồ sơ ở Thùng rác; email trùng liên hệ của một hồ sơ tổ chức; (d) vượt trần; (e) phiếu gửi lại sau «Cần bổ sung»; phiếu có phần tổ chức ⇒ mỗi ca: phiếu `CHO_XAC_MINH`, không hồ sơ mới, và `deepEqual(thân, thân của ca công tắc tắt)`, cùng mã trạng thái.
  - (f) hai lời gọi gửi song song, hai email, cùng số ⇒ đúng một tài khoản; lời còn lại nhận thân thường.
  - (g) mã mời hợp lệ ⇒ mở và có liên kết thành viên; người mời bị gỡ quyền trước khi gửi ⇒ thân thường, phiếu chờ.
  - (h) giả câu chốt hỏng (đổi công tắc ngay trước lô) ⇒ thân thường, không hồ sơ, không tài khoản, phiếu `CHO_XAC_MINH`.
  - (i) `audit_log`, `dk_event`, log không chứa số điện thoại, email.
  - Bài cạnh `parties`: `coHoSoMangLienHe` đúng với hồ sơ thường, hồ sơ đã gộp, hồ sơ ở Thùng rác, liên hệ đã đóng ⇒ sai.
  - `src/tac-nhan-tu-dong.test.ts`: danh sách tệp dựng tác nhân thêm đúng `src/modules/dang-ky/tu-mo.ts`; bài mới: `tuMoSauKhiGui` chỉ được nhập ở `phieu-route.ts`; không tệp nào khác chứa chuỗi `"TU_MO_TAI_KHOAN"` ngoài `permissions.ts`, `tu-mo.ts`, `audit-actions.ts` và tệp bài kiểm.
- [ ] **Bước 2–4:** chạy đỏ; viết; chạy xanh cùng `node --test src/modules/dang-ky/ src/tac-nhan-tu-dong.test.ts`; `npm run typecheck`.
- [ ] **Bước 5: quan sát chặn thật** bài N7 mới (gọi `tuMoSauKhiGui` từ một route khác ⇒ đỏ); ghi `docs/SO-HANG-RAO.md`. **Lưu** `git commit -m "Tự mở tài khoản: tra trùng liên hệ, lệnh của tác nhân trong lời gọi gửi phiếu"`.

### Task 3: đặt mã PIN liền

**Tệp:** sửa `src/modules/dang-ky/kich-hoat-route.ts` (+ bài), `repository.ts` (`phieuKichHoat` trả thêm người quyết của quyết định `DUYET`).

**Giao diện mã:** `PhieuKichHoatRow` thêm `nguoi_duyet: string | null`. Trong `datPinKichHoat`, ngay trước `kiemMaEmail`: `mienMa = body?.ma == null && p.nguoi_duyet === "TU_MO_TAI_KHOAN" && nowMs - startMs <= chinhSach.instant_pin_minutes * 60_000`. `mienMa` ⇒ bỏ `kiemMaEmail`, `tieuMa`, `clearAttempts`; mọi bước khác, kể cả lô, giữ nguyên. Thân có `ma` ⇒ đường cũ.

- [ ] **Bước 1: bài kiểm đỏ:** (a) phiếu do tác nhân mở, cùng phiên, không `ma` ⇒ 200, tài khoản bật, đăng nhập bằng số và PIN được, không cookie `td_session`; (b) cùng ca, đồng hồ giả lập quá số phút ⇒ 401 như thiếu mã hôm nay; xin mã mới rồi gửi kèm ⇒ 200; (c) phiếu do người mở, không `ma` ⇒ 401; (d) đặt PIN lần hai ⇒ từ chối (câu chốt kích hoạt); (e) phiên đăng ký của phiếu KHÁC không đặt được PIN cho phiếu này.
- [ ] **Bước 2–4:** chạy đỏ; viết; chạy xanh cùng các bài bí mật đăng nhập của `staff` và bài «bốn cửa cấp phiên». **Lưu** `git commit -m "Đặt mã PIN liền cho tài khoản do máy mở, trong số phút của chính sách"`.

### Task 4: giao diện

**Tệp:** sửa `web/dang-ky.ts`, `web/dang-ky-hang-cho.ts`, `web/dang-ky-chinh-sach.ts`, `src/modules/dang-ky/xac-minh-route.ts` (`xemHangCho` trả thêm nhóm), bài giao diện tương ứng.

- [ ] **Bước 1: bài kiểm đỏ** (DOM giả): gửi phiếu nhận `datPinLien: true` ⇒ màn «Tài khoản đã mở. Đặt mã PIN để đăng nhập.» có hai ô PIN, KHÔNG có ô mã và khung Turnstile; nhận thân thường ⇒ màn «Văn phòng sẽ xem phiếu và báo bạn qua email.»; máy chủ trả 401 lúc đặt PIN ⇒ hiện bước xin mã như hôm nay. Hàng chờ: khối «Tài khoản máy vừa mở» liệt kê mã phiếu, vai, lúc mở, đã đặt PIN chưa, lối sang tài khoản; tên hồ sơ chỉ khi người xem giữ `party.view`; 30 ngày. Màn chính sách: công tắc «Tự mở tài khoản» và ô trần, lưu gửi đủ năm khoá.
- [ ] **Bước 2–4:** chạy đỏ; viết (`xemHangCho` thêm `mayMo: [{ id, tenLoai, moLuc, daDatPin, staffId, tenHoSo? }]`); chạy xanh; `npm run build:web`; `npm run typecheck`. **Lưu.**

### Task 5: e2e, kịch bản Chrome, tài liệu

- [ ] **Bước 1: e2e** `tests/e2e/dang-ky-tu-mo.mjs`: bật công tắc → số mới gửi phiếu → đặt PIN không mã → đăng nhập → đơn thanh toán ngay; số trùng một hồ sơ gieo sẵn → phiếu ở hàng chờ; tắt công tắc cuối kịch bản; `audit-invariants` sạch. Bất biến mới `R-DK-11` (cảnh báo): quyết định của tác nhân luôn có `match_kind = 'NEW'` và không phần tổ chức.
- [ ] **Bước 2: kịch bản Chrome** `dang-ky-smoke.mjs` thêm nhánh tự mở (390 và 1280).
- [ ] **Bước 3: tài liệu** (`docs/SYSTEM-DESIGN.md`, `docs/kernel-18.md`, runbook: «bật công tắc» là bước của chủ, kèm việc đặt cấp), bảng tham chiếu, mục nhật ký thay đổi.
- [ ] **Bước 4:** gộp bản chính; MỘT lần `npm test`, MỘT lần `npm run test:e2e`. **Lưu.**

### Task 6: kiểm độc lập, đánh giá giao diện, lệnh cho chủ

- [ ] **Bước 1:** `nguoi-kiem-doc-lap`, trần sửa cố ý năm phép: (1) bỏ vế công tắc ở câu chốt; (2) bỏ `coHoSoMangLienHe` khỏi điều kiện; (3) cho ca trùng trả thân khác; (4) bỏ điều kiện người quyết ở `mienMa`; (5) gọi `tuMoSauKhiGui` từ route khác. Mỗi phép phải làm đúng một bài đã nêu đỏ.
- [ ] **Bước 2:** `nguoi-danh-gia-giao-dien`: màn đặt PIN liền, hàng chờ có khối mới, màn chính sách.
- [ ] **Bước 3–5:** sửa; gửi chủ ảnh, khối lệnh `npm run day-len`, nói rõ cần triển khai; nhắc hai việc của chủ: đặt cấp, tự bật công tắc; cập nhật bảng việc.

## Nợ biết trước

- Thời gian trả lời của ca mở và ca không mở khác nhau (ca mở chạy thêm một lô); phần lộ này nằm trong câu A.
- Người khai số khác nhưng cùng người thật sinh hồ sơ trùng; văn phòng gộp.
- Phiếu thứ hai cùng số (khi phiếu đầu đang chờ văn phòng) có thể được máy mở trước; phiếu đầu sẽ bị từ chối với lý do «thông tin này đã có trong hệ thống».
