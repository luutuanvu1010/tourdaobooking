# Kế hoạch thi công bản 1: phiếu ngắn, một người mở tài khoản, giấy tờ nộp sau (lát A, B, C)

> **Cho người thi công:** dùng `superpowers:subagent-driven-development` (khuyến nghị) hoặc `superpowers:executing-plans`, làm từng task theo thứ tự; bước dùng ô đánh dấu `- [ ]`. Trước khi bắt đầu, đọc lát A, B, C ở mục 12 và mục 7, 8, 10, 14 của bản thiết kế, rồi mục «Ràng buộc chung» của bảng việc `docs/superpowers/plans/2026-12-08-dang-ky-dung-ngay-danh-sach-viec.md`.

**Mục tiêu:** phiếu đăng ký chỉ còn họ tên, số điện thoại, vai (hoặc mã mời) và lời đồng ý; một người giữ `registration.verify` vừa kết luận vừa mở tài khoản; tài khoản mở từ phiếu không giấy tờ mang dấu «chờ giấy tờ», nộp giấy tờ qua phiếu «Hoàn tất hồ sơ» ngay trong Nền tảng, và chưa được trả sau (kể cả «Trả lúc check-in») cho tới khi phiếu đó được kiểm đạt.

**Kiến trúc:** không đường tạo tài khoản mới. Lệnh «Mở tài khoản» là MỘT lô ghép câu «xác minh đạt» đang có với lô duyệt đang có (`loDuyetDangKy`), nên đồ thị trạng thái của phiếu không đổi (phiếu đi qua `CHO_DUYET` ngay trong lô). «Chờ giấy tờ» là một cột chụp lúc duyệt trên phiếu, công bố bằng một hàm tra do gốc lắp ráp tiêm cho `billing` và `orders`. Phiếu «Hoàn tất hồ sơ» là một loại phiếu mới của chính module `dang-ky`, gắn với tài khoản thay cho danh tính email, dùng lại bản khai, tệp chờ, kết luận từng mục và các câu ghi của `parties` cho hồ sơ có sẵn.

**Công nghệ:** TypeScript (Cloudflare Worker, D1), `node --test`, esbuild; không thêm thư viện.

**Đặc tả:** `docs/superpowers/specs/2026-12-08-dang-ky-dung-ngay-design.md`, lát A, B, C. Kiểm kê mã ngày 8/12/2026 ở bản chính `c325b057`.

**Xây trên lỗ đang hở: HC-5.19** (có migration). Cần câu cho phép của chủ ở lượt duyệt ADR, ghi khoá `xay_tren_cho_phep_adr_<số>` vào `docs/quyen-hoan.json`. **Kernel 18:** dòng 2, 4, 9, 12.

**Đối chiếu:** Oracle 2 (một lệnh, một lô, có dấu vết), Oracle 3 và MWG T3 (dấu «chờ giấy tờ» chụp ở cơ sở dữ liệu, cổng tiền ở một hàm), MWG T2 (một cửa sinh tài khoản đối tác). Chọn: ghép lô sẵn có thay vì thêm cạnh trạng thái; lệch Hiến chương 5.28 theo lời chủ 8/12, bù bằng lính gác ADR-0125 đ5 ở bước kiểm giấy tờ.

## Ràng buộc riêng của bản 1

- **Không sửa dữ liệu `pty_verification_requirement`.** Phiếu ngắn rẽ khỏi danh sách mục của ADR-0210 theo HÌNH CỦA BẢN KHAI (có giấy tờ hay không), trong mã.
- **Không thêm cạnh vào `dk_registration_transition`** và không thêm giá trị vào `CHECK` của `dk_decision.kind`.
- **Dấu chờ giấy tờ chỉ đặt cho hồ sơ MỚI mà lô không ghi kết luận đạt mục `CCCD`** (đúng lát C.1 của bản thiết kế; kể cả người vào bằng mã mời và người chỉ làm cho tổ chức, để sau này họ nhận thêm vai cá nhân cũng chưa trả sau được khi chưa kiểm giấy tờ). Phiếu gắn hồ sơ có sẵn, phiếu cũ có giấy tờ, mọi dòng có trước migration: 0.
- **`quyetTraSau`, `kiemTraSau`, `traLucCheckinHopLe`, `traLucCheckinDuocChon` nhận `choGiayTo` là tham số BẮT BUỘC**, để mọi chỗ gọi (kể cả bài kiểm) phải nói rõ. Không đặt mặc định. `npm run typecheck` KHÔNG phủ `src/**/*.test.ts`: tự `grep` mọi lời gọi bốn hàm này trong tệp bài kiểm và thêm tham số, nếu không `undefined` sẽ được hiểu là «không chờ giấy tờ».
- **Route của phiếu hoàn tất nằm ở tệp mới** và không gọi `docPhienDangKy` (bài `src/dang-ky-route-dong.test.ts` ghim đúng ba tệp được gọi hàm đó).
- **Mọi chỗ đang coi «phiếu `DA_DUYET` chưa có `activated_at`» là «chờ kích hoạt» phải lọc `kind = 'PERSON'`:** `CHUA_KICH_HOAT`, `TAI_KHOAN_CHUA_KICH_HOAT` (dùng ở danh sách tài khoản, `src/modules/accounts/index.ts`), `HANG_CHO` (`src/modules/dang-ky/repository.ts`), `guiLaiLoiMoi` (`duyet-route.ts`), các việc của `don-phieu.ts`, `R-DK-4`, `R-DK-5`.
- **Trước Task 4, đọc ba chỗ lượt soát kế hoạch chưa đọc:** `src/modules/dang-ky/don-phieu.ts`; các trigger Thùng rác trên `dk_registration` (`migrations/0198…`, `0199…`) với cột mới `owner_staff_id`; phần hàng chờ ở `web/`. Thấy điều trái kế hoạch thì sửa kế hoạch trước, ghi sổ điều phối.
- **Chữ:** dùng phương án đầu ở mục 7 của bản thiết kế: «Hoàn tất hồ sơ», «Mở tài khoản», «Kiểm đạt», câu `CAU_CHO_GIAY_TO` = «Tài khoản của bạn chưa được kiểm giấy tờ nên chưa trả sau được. Hãy chọn thanh toán ngay, hoặc vào Hoàn tất hồ sơ.». Câu cho văn phòng khi bên đặt chờ giấy tờ ghép từ chữ đang có («Bên đặt», «chưa được kiểm giấy tờ», «thanh toán ngay»).
- **Trần cỡ gói:** `TRAN_ORDERS` (`src/goi-trang-nhe.test.ts`) chỉ nới theo đúng mức chủ duyệt ở Task 0, tối đa 600 byte; vượt thì dừng và hỏi lại.

## Trọng tâm soát

1. **Phiếu đang mở lúc phát hành** (bản khai cũ có giấy tờ, đang `CHO_XAC_MINH`, `CAN_BO_SUNG` hay `CHO_DUYET`) ⇒ vẫn mở được tài khoản; mục có giấy tờ vẫn phải kết luận; hồ sơ mang «Đã xác minh» và KHÔNG chờ giấy tờ. Task 1 ca `mucPhaiDatKhiMo` (c), Task 2 ca (e), (f).
2. **Phiếu hoàn tất đã duyệt không làm tài khoản thành «chưa kích hoạt»** ⇒ Quản trị vẫn đặt lại PIN được; hàng chờ không hiện phiếu đó như đang chờ đặt PIN; máy dọn không cho «hết hạn kích hoạt». Task 4 ca (g).
3. **Văn phòng lập đơn, hoặc đổi bên đặt của một đơn trả sau, sang hồ sơ chờ giấy tờ** ⇒ bị chặn bằng câu rõ, cả trả sau lẫn «Trả lúc check-in». Task 3 ca (d), (e).
4. **Thân gửi kiểu cũ** (phiếu mở tài khoản mang `giayTo`, `ngaySinh`; phiếu hoàn tất mang `hoTen`, `soDienThoai`, `loai`) ⇒ 400, không ghi gì. Task 1 ca `truongDung`, Task 2 ca (b), Task 4 ca (b).
5. **Quản lý bán hàng gán vai** (`roleAssignmentProblem` hôm nay chỉ chạy với Quản trị, Nhân sự, Quản trị hệ thống) ⇒ mở được với từng vai đang mở; vai nội bộ vẫn 403. Task 2 ca (a), (h).
6. **Hai lời gọi mở phiếu hoàn tất cùng lúc** ⇒ đúng một phiếu. Task 4 ca (c).

## Người lập kế hoạch quyết

- **Lệnh một người = ghép lô.** `[câu «đạt» → sự kiện → nhật ký xác minh → lô duyệt → câu xếp thư]`. Phiếu ở `CHO_DUYET` (đang dở lúc phát hành) thì bỏ ba câu đầu.
- **Bốn lệnh còn lại của bước duyệt đổi cổng, không đổi đường dẫn:** `GET …/xem-duyet`, `POST …/tu-choi-duyet`, `POST …/tra-ve-xac-minh`, `POST …/gui-lai-loi-moi` sang cổng `office`, hỏi `registration.verify` VÀ `party.view` (cả bốn, vì bài ADR-0219 đòi mọi route cổng `office` của đăng ký hỏi cả hai). `POST …/duyet` và `POST …/dat` gỡ (lệnh «Mở tài khoản» thay cả hai). Ô `registration.approve` rời bảng quyền. Ô `registration.queue.view` bỏ cột Quản trị và Nhân sự (hết việc ở hàng chờ); nêu trong ADR Đ1.
- **«Bản khai có giấy tờ»** = `document_type_code` của bản khai hiện hành khác rỗng. Có ⇒ mục phải đạt như hôm nay. Không ⇒ phiếu ngắn.
- **Phiếu hoàn tất không có danh tính email.** Chủ phiếu là cột `owner_staff_id`. Kết luận Danh bạ do máy chủ đặt sẵn «gắn hồ sơ có sẵn» = hồ sơ của tài khoản, để câu chốt đang có dùng lại nguyên.
- **Bản khai của phiếu hoàn tất chép họ tên và số đăng nhập của tài khoản ở máy chủ** (cột `given_name` bắt buộc; người kiểm cần tên để so ảnh, cần số để gọi). Người nộp không gõ lại. Câu gửi đang có (`GUI_CHEN`) đòi phiếu có vai, vai tổ chức hoặc lời mời, nên với phiếu hoàn tất (vai rỗng) nó khớp 0 dòng một cách lặng lẽ: viết câu gửi RIÊNG cho loại phiếu này.
- **Ảnh căn cước hai mặt bắt buộc bằng hằng trong mã** (`O_TEP_HOAN_TAT_BAT_BUOC`), không thêm dòng `dk_role_slot` (cột `part` có `CHECK` hai giá trị).
- **Lính gác ADR-0125 đ5 ở «Kiểm đạt» kiểm ở máy chủ trước lô** bằng `chamCuaTaiKhoan` và luật ba tầng của `parties`; chưa đưa vào câu ghi. Ghi dòng ở `docs/SO-HANG-RAO.md` là «máy chủ», và một dòng Nợ «đưa vào câu ghi». Chỉ dùng `coChamTaiKhoan` (ba tầng), KHÔNG dùng `xetNguoiXacMinh`: hàm đó còn xét cấp bậc bằng `canManageAccount`, vốn chỉ nhận Quản trị hệ thống, Quản trị, Nhân sự, nên sẽ loại mọi Quản lý bán hàng. Quản trị hệ thống được miễn như ADR-0125, và khi miễn thì dòng xác minh mang dấu `verifier_touched_account`.
- **«Trả lúc check-in» xét theo bên đặt**, kể cả đơn văn phòng lập: bên đặt chờ giấy tờ thì không chọn được.
- **«Hồ sơ của tôi» chỉ đổi ở giao diện:** tài khoản chờ giấy tờ thấy lối sang «Hoàn tất hồ sơ» thay cho ba form tự khai. Route tự khai của `parties` không đổi (phiếu tự khai được duyệt cũng không gỡ dấu chờ giấy tờ).
- **Thư của phiếu hoàn tất** gửi tới email liên hệ đang mở của hồ sơ; không có thì bỏ thư. Câu xếp thư đang có (`cauXepThu`) đòi email của danh tính nên với phiếu hoàn tất nó khớp 0 dòng một cách lặng lẽ: viết câu xếp thư RIÊNG.
- **Khi gắn hồ sơ có sẵn, số phải gọi là số ghi trên HỒ SƠ CŨ** (mục 4 của bản thiết kế), không phải số người đăng ký khai: màn hiện số liên hệ của hồ sơ được chọn, mục kết luận mang nhãn «Đã gọi số điện thoại ghi trên hồ sơ có sẵn» (chữ mới, đưa vào bảng chữ của ADR); đổi hồ sơ được chọn thì kết luận đó phải làm lại.
- **Phiếu hoàn tất không có lưu nháp phía máy chủ** (bản thiết kế lát B.4 ghi «lưu nháp»): chữ đã gõ giữ ở trang như trang đăng ký; nêu trong ADR Đ2. Địa chỉ không bắt buộc. Giới tính ghi vào hồ sơ nếu câu ghi giá trị đang có nhận, không thì ghi Nợ.
- **Hai ô ảnh căn cước của phiếu mở tài khoản chuyển sang chế độ ẩn** bằng hai dòng `dk_role_slot` mới (dữ liệu có ngày hiệu lực), để máy chủ thôi nhận ảnh căn cước ở phiếu ngắn. Phiếu hoàn tất không tra bảng ô tệp cho hai ô này mà dùng hằng `O_TEP_HOAN_TAT_BAT_BUOC`.
- **Người giới thiệu:** trường `nguoiGioiThieu` đưa vào `CHO_O` (hạn 2027-06-30, lý do «phiếu ngắn, ADR lượt 1»); cột giữ.

## Hàng rào phải khai khi thêm, gỡ, đổi cổng route (dùng cho cả ba bản)

| Bài | Phải làm |
|---|---|
| `src/route-access.test.ts` | Thêm, bớt, sửa dòng trong `SNAPSHOT`; sửa hai số đếm cuối tệp (ngày 8/12: 637) |
| `src/xem-nhu-vai-khong-lo-toan-quyen.test.ts` | `SO_ROUTE` khớp số trên |
| `src/lan-gui-phu-route.test.ts` | Số route ghi có đăng nhập (ngày 8/12: 313) |
| `src/route-write-guard.test.ts` | `ACCOUNTS_OPS` (bỏ `registration.approve`); `DK_DUYET`, `DK_XAC_MINH`, `DK_STAFF`; bài ADR-0219 so đủ mọi route `/api/dang-ky/*` không công khai theo cổng |
| `tests/audit/thung-rac-route-ghi-ds.mjs` | Route ghi mới vào `KHONG_CHAM_DON` (lý do `TAI_KHOAN`) |
| `tests/audit/thung-rac-ho-so-ghi-ds.mjs` | `mo-tai-khoan`, `kiem-dat` vào `DA_GAN_CONG_HO_SO` (phải gọi cổng `chanGhiHoSoDaXoa` thật); route của người nộp vào nhóm đúng; KHÔNG nâng `TRAN_MIEN_HO_SO` |
| `tests/audit/thung-rac-cau-hinh-ghi-ds.mjs` | `mo-tai-khoan` vào `DA_GAN_CONG_CAU_HINH` (cổng vai trò đã xoá, như `duyet` hôm nay); KHÔNG nâng trần miễn |
| `tests/audit/thung-rac-quet-khung.mjs`, `…-ho-so-khung.mjs`, `…-cau-hinh-khung.mjs` | Route GET mới vào danh sách đọc tương ứng |
| `src/permission-enforcement.test.ts` | Ô mới phải có route hỏi |
| `src/shared/permissions.test.ts` | Bảng `ADR`, bản đồ theo vai, `ADMIN_NONE_OPS`, danh sách của Nhân sự, bài ADR-0219 |

---

### Task 0: ADR lượt 1 (cổng: chủ duyệt rồi mới làm Task 1)

**Tệp:** tạo `docs/adr/ADR-<số kế tiếp>-phieu-dang-ky-ngan-mot-nguoi-va-hoan-tat-ho-so.md`, `docs/superpowers/specs/2026-12-08-dang-ky-luot-1/DE-XUAT-HIEN-CHUONG.md`, `…/TRANG-GHEP.md`; sửa `docs/adr/README.md`, `docs/quyen-hoan.json`. Chỉ dùng công cụ sửa tệp. Việc của phiên điều phối.

- [ ] **Bước 1: soạn ADR**, gồm đúng các điều:
  - Đ1. Một người: mọi lệnh của phiếu thuộc người giữ `registration.verify` (Quản lý bán hàng, Quản trị hệ thống); bỏ ô `registration.approve`; ô `registration.queue.view` chỉ còn hai vai đó; câu chốt bỏ vế «người duyệt khác người xác minh». Thay ADR-0207 Đ1, Đ4, vế khác người của Đ5; thay bảng của ADR-0219 Đ1, Đ2.
  - Đ2. Phiếu ngắn và phiếu «Hoàn tất hồ sơ»: nội dung phiếu (thay ADR-0206 Đ11); mục phải đạt theo hình bản khai (thay ADR-0207 Đ2 mục 3, 6 và ADR-0210 Đ1 đoạn hai, Đ6 cho phiếu không giấy tờ); loại phiếu mới, ai mở, ai kiểm, lính gác ADR-0125 đ5 áp cho «Kiểm đạt», ảnh hai mặt bắt buộc bằng luật trong mã (lệch nhỏ so với bản thiết kế, nói rõ).
  - Đ3. Dấu «chờ giấy tờ» và cổng tiền: định nghĩa dấu; `quyetTraSau` từ chối trước mọi nhánh; «Trả lúc check-in» từ chối theo bên đặt (câu B = a); bất biến `R-DK-9`. Mở rộng ADR-0168, 0178, 0230.
  - Bảng «Chữ trên màn» (mục 7 của bản thiết kế, phương án đầu), cộng các câu kế hoạch thêm: câu cho văn phòng khi bên đặt chờ giấy tờ; câu khi chọn «Trả lúc check-in» mà chờ giấy tờ; «Hồ sơ của bạn không cần hoàn tất thêm.»; nhãn «Đã gọi số điện thoại ghi trên hồ sơ có sẵn». Mỗi câu đưa chủ hai phương án. Đoạn Đối chiếu. Hệ quả (gồm: nới `TRAN_ORDERS` đúng bằng số byte tăng, tối đa 600; phiếu đang mở đi theo luật mới). Hoàn tác (phát hành lại bản trước; cột mới để nguyên; phiếu hoàn tất đang mở thì từ chối).
  - Dòng «Xây trên lỗ đang hở: HC-5.19».
- [ ] **Bước 2: diff Hiến chương 5.29** theo lát F «Lượt 1» của bản thiết kế, chép nguyên chữ; sửa dòng 5.29 của bảng thi hành.
- [ ] **Bước 3: trang ghép** ba mục theo `docs/adr/README.md`: bảng `dk_registration` nay chứa hai loại phiếu; từng ô `registration.*` áp cho loại nào; cổng nào canh route nào, kể cả chỗ giao diện ẩn hiện theo ô bị đổi nghĩa (hàng chờ, màn Quản lý tài khoản).
- [ ] **Bước 4: trình chủ một lượt duyệt**; nhận nguyên văn câu cho phép xây trên HC-5.19, ghi khoá vào `docs/quyen-hoan.json`; ghi lời duyệt vào dòng Trạng thái của ADR. Sau lời duyệt, áp đúng diff đã duyệt vào `docs/ARCHITECTURE.md` (điều 5.29, dòng Trạng thái của Phần I, dòng 5.29 của bảng thi hành) trong cùng lần lưu ghi lời duyệt.
- [ ] **Bước 5: lưu** `git commit -m "ADR-<số>: phiếu đăng ký ngắn, một người mở tài khoản, hoàn tất hồ sơ (đề xuất)"`.

### Task 1: dữ liệu và luật thuần

**Tệp:** tạo `migrations/<số kế tiếp>_phieu_ngan_va_hoan_tat.sql`, `src/migrations-phieu-ngan.test.ts`; sửa `src/shared/dang-ky-truong.ts`, `src/dang-ky-truong-khop-cot.test.ts`, `src/modules/dang-ky/xac-minh.ts` (+ bài cạnh tệp), `src/modules/dang-ky/rules.ts` (+ bài), `src/shared/permissions.ts`, `src/shared/permissions.test.ts`, `src/migrations-dang-ky.test.ts` (bài (g) ghim `dk_decision_same_person`), `docs/data-dictionary.json` (rồi `npm run dict`), `src/hang-du-lieu.test.ts` (cột mới), `docs/SO-HANG-RAO.md`.

**Giao diện mã (sinh ra):**
```ts
// src/shared/dang-ky-truong.ts
export type LoaiPhieuKhai = "MO" | "HOAN_TAT";
export const KHU_CA_NHAN = ["thongTin", "maVao", "hoSo", "canCuoc", "gioiThieu"] as const; // ngaySinh, gioiTinh, diaChi dời sang khu "hoSo"
export const KHU_THEO_PHIEU: Readonly<Record<LoaiPhieuKhai, readonly (typeof KHU_CA_NHAN)[number][]>> = { MO: ["thongTin", "maVao"], HOAN_TAT: ["hoSo", "canCuoc"] };
export function truongDung(body: unknown, phieu: LoaiPhieuKhai): boolean; // khoá ngoài tập của loại phiếu ⇒ false; phần tổ chức chỉ nhận ở "MO"
export const O_TEP_HOAN_TAT_BAT_BUOC = ["CCCD_MAT_TRUOC", "CCCD_MAT_SAU"] as const;
// src/modules/dang-ky/xac-minh.ts
/** Mục người kiểm ĐƯỢC kết luận trên một phiếu mở tài khoản. */
export function mucKetLuanDuoc(v: { rieng: string; hoSo: readonly string[]; toChuc: readonly string[]; coGiayTo: boolean }): string[];
/** Mục PHẢI đạt lúc «Mở tài khoản». */
export function mucPhaiDatKhiMo(v: { rieng: string; hoSo: readonly string[]; toChuc: readonly string[]; coGiayTo: boolean; ganHoSoCoSan: boolean }): string[];
/** Mục phải đạt của phiếu hoàn tất: mọi mục cá nhân của ADR-0210 cộng CALLED. */
export function mucPhaiDatHoanTat(hoSo: readonly string[]): string[];
// src/shared/permissions.ts — bỏ "registration.approve"; thêm:
"registration.self_complete": row("none", "none", "none", "none", "own", "none", "none", "none", "none", "none"),
```
Luật: `coGiayTo` ⇒ `mucPhaiDatKhiMo` = `mucBatBuoc(rieng, [...hoSo, ...toChuc])` (như hôm nay). Không ⇒ `["ROLE", ...toChuc]`, thêm `"CALLED"` khi `ganHoSoCoSan`. `mucKetLuanDuoc` khi không giấy tờ = `["ROLE", "CALLED", ...toChuc]`.

Migration (thân đủ do người thi công viết; các điều phải có):
```sql
ALTER TABLE dk_registration ADD COLUMN owner_staff_id TEXT;            -- chỉ phiếu HOAN_TAT; không khoá ngoại (module khác)
ALTER TABLE dk_registration ADD COLUMN awaits_documents INTEGER NOT NULL DEFAULT 0 CHECK (awaits_documents IN (0, 1));
CREATE UNIQUE INDEX dk_registration_hoan_tat_open_uq ON dk_registration(owner_staff_id)
  WHERE kind = 'HOAN_TAT' AND status IN ('DANG_DIEN', 'CHO_XAC_MINH', 'CAN_BO_SUNG', 'CHO_DUYET');
-- Tạo lại: dk_registration_kind_ins (nhận 'PERSON', 'HOAN_TAT'; HOAN_TAT đòi owner_staff_id, PERSON cấm);
--          dk_registration_immutable (thêm: owner_staff_id không sửa; awaits_documents chỉ đổi 0→1 trong đúng câu sang DA_DUYET, chỉ với kind PERSON);
--          dk_decision_guard (chép nguyên bản 0174, BỎ vế dk_decision_same_person).
-- Chèn hai dòng dk_role_slot (part 'CA_NHAN', role_code '', ô CCCD_MAT_TRUOC và CCCD_MAT_SAU, mode 'AN'), hiệu lực từ lúc áp.
```

- [ ] **Bước 1: bài kiểm đỏ.**
  - `src/migrations-phieu-ngan.test.ts`: (a) chèn phiếu `HOAN_TAT` thiếu `owner_staff_id` ⇒ lỗi; `PERSON` có `owner_staff_id` ⇒ lỗi; (b) hai phiếu `HOAN_TAT` đang mở cùng chủ ⇒ lỗi chỉ mục; phiếu thứ hai sau khi phiếu đầu `TU_CHOI` ⇒ được; (c) `UPDATE awaits_documents = 1` khi không đổi trạng thái ⇒ lỗi; trong câu sang `DA_DUYET` của phiếu `PERSON` ⇒ được; (d) chèn `dk_decision` loại `DUYET` với `decided_by` bằng `verified_by`, `super_admin_flag = 0` ⇒ ĐƯỢC; thiếu `verified_by` ⇒ vẫn lỗi `dk_decision_not_verified`.
  - `src/migrations-dang-ky.test.ts` bài (g): đổi kỳ vọng thành «trùng người không còn bị chặn từ migration mới».
  - `src/dang-ky-truong-khop-cot.test.ts`: thêm `truongDung({ hoTen, soDienThoai, loai, chinhSachPhienBan }, "MO") === true`; thêm `giayTo` hoặc `ngaySinh` ⇒ `false`; `truongDung({ ngaySinh, diaChi, giayTo, chinhSachPhienBan }, "HOAN_TAT") === true`; thêm `hoTen` ⇒ `false`; mọi ô của khu `hoSo`, `canCuoc` thuộc đúng một loại phiếu.
  - Bài cạnh `xac-minh.ts`: `mucPhaiDatKhiMo` (a) không giấy tờ, hồ sơ mới ⇒ `["ROLE"]`; (b) không giấy tờ, gắn hồ sơ ⇒ `["ROLE", "CALLED"]`; (c) có giấy tờ ⇒ đúng `mucBatBuoc("ROLE,CALLED", ["HO_TEN", "NGAY_SINH", "CCCD"])`; (d) có phần tổ chức ⇒ thêm đủ mục tổ chức. `mucPhaiDatHoanTat(["HO_TEN", "NGAY_SINH", "CCCD"])` ⇒ bốn mục, có `CALLED`.
  - `src/shared/permissions.test.ts`: `registration.approve` không còn; `registration.self_complete` chỉ cột Đối tác `own`.
- [ ] **Bước 2: chạy, thấy đỏ.** `node --test src/migrations-phieu-ngan.test.ts src/dang-ky-truong-khop-cot.test.ts src/modules/dang-ky/xac-minh.test.ts src/shared/permissions.test.ts`
- [ ] **Bước 3: viết migration, sửa `dang-ky-truong.ts`** (dời ba ô sang khu `hoSo`; `nguoiGioiThieu` vào `CHO_O`; `truongDung` nhận `phieu`), **viết ba hàm mục, sửa bảng quyền.** Chỗ còn gọi `can(…, "registration.approve")` tạm trỏ sang `registration.verify` để typecheck qua; Task 2 dọn hẳn.
- [ ] **Bước 4: chạy lại, thấy xanh;** `npm run typecheck`; `npm run dict`.
- [ ] **Bước 5: quan sát chặn thật** chỉ mục «một phiếu hoàn tất đang mở» và trigger `awaits_documents` (sửa cố ý → đỏ → hoàn nguyên); ghi `docs/SO-HANG-RAO.md`; cập nhật dòng của vế «hai người» (đã gỡ theo ADR).
- [ ] **Bước 6: lưu** `git commit -m "Phiếu ngắn: migration loại phiếu hoàn tất, dấu chờ giấy tờ, luật mục phải đạt, ô quyền"`.

### Task 2: phiếu ngắn và lệnh một người «Mở tài khoản»

**Tệp:** tạo `src/modules/dang-ky/mo-tai-khoan-route.ts`, `src/modules/dang-ky/mo-tai-khoan-route.test.ts`; sửa `src/modules/dang-ky/phieu-route.ts`, `xac-minh-route.ts`, `duyet-route.ts` (gỡ `duyetPhieu`, giữ bốn handler còn lại và đổi cổng), `index.ts`, `repository.ts` (`cauDuyetPhieu` nhận dấu), `xac-minh.ts` (`kiemMoTaiKhoan`), `src/shared/dang-ky-duyet.ts`, `src/index.ts` (`loDuyetDangKy`), `src/so-vang-dang-ky-loai-doi-tac.test.ts` và mọi bài đang gọi `…/duyet`, các bài ở bảng «Hàng rào phải khai».

**Giao diện mã:**
- Dùng: `mucKetLuanDuoc`, `mucPhaiDatKhiMo`, `truongDung(body, "MO")` (Task 1); `datStatement`, `suKienNhanVienStatement`, `cauXepThu`, `loDuyetDangKy` (đang có).
- Sinh ra:
```ts
// src/shared/dang-ky-duyet.ts — LoDuyetDangKyVao thêm trường bắt buộc
choGiayTo: 0 | 1; // 1 ⇔ hoSo.kieu === "MOI" && !mucDat.some((m) => m.ma === "CCCD")
// src/modules/dang-ky/xac-minh.ts
export function kiemMoTaiKhoan(body: Record<string, unknown> | null): Kiem<{ phienBan: number; hoSo: HoSoDich | null; hoSoToChuc: HoSoDich | null; nguoiGioiThieuPartyId: string | null; roleCode: string | null; roleCodeToChuc: string | null | undefined }>;
// src/modules/dang-ky/mo-tai-khoan-route.ts
/** POST /api/dang-ky/phieu/:id/mo-tai-khoan — cổng office; thân route hỏi registration.verify VÀ party.view. */
export async function moTaiKhoanTuPhieu(ctx: Ctx<"office">, chanXoa: (...partyIds: (string | null | undefined)[]) => Promise<Response | null>, chanLoaiXoa: (...ma: (string | null | undefined)[]) => Promise<Response | null>): Promise<Response>;
```
Thân `moTaiKhoanTuPhieu`: gộp mọi kiểm trước lô của `xacMinhDat` và của `duyetPhieu` hôm nay (giữ nguyên câu báo), với mục phải đạt = `mucPhaiDatKhiMo(…)` theo `hoSo` trong thân. Phiếu `CHO_XAC_MINH`: lô = `[datStatement, suKienNhanVienStatement("DAT"), auditStatement("registration_verified", "changes() > 0"), ...lo.statements, cauXepThu]`. Phiếu `CHO_DUYET`: dùng kết luận Danh bạ đã lưu (thân không được gửi `hoSo`), lô = `[...lo.statements, cauXepThu]`. Cờ `co` luôn 0. `verifiedBy` truyền vào lô là NGƯỜI BẤM khi phiếu đang `CHO_XAC_MINH` (hôm nay `duyetPhieu` lấy `p.verified_by ?? ""`; ở lô ghép cột đó chưa có lúc dựng lô). Trả `{ trangThai: "DA_DUYET", cap }` như `duyetPhieu`.

`guiPhieu`: `truongDung(body, "MO")`; danh sách mục lúc gửi = `["ROLE", ...mucRiêng, "HO_TEN"]` (bỏ danh sách của ADR-0210). `mucPhaiDat` cũ thay bằng `mucKetLuanDuoc` ở `ketLuanMuc` và ở màn `xemPhieu` (trả thêm `vaiChon`, `vaiChonToChuc` như `xemDeDuyet` đang trả).

- [ ] **Bước 1: bài kiểm đỏ** (`mo-tai-khoan-route.test.ts`, khung thử của `duyet-route.test.ts`); `qlbh` = tài khoản chỉ có Quản lý bán hàng:
  - (a) phiếu ngắn, kết luận `ROLE` đạt, `hoSo: { kieu: "MOI" }` ⇒ 200; có đúng một hồ sơ mới, một tài khoản `active = 0`, phiếu `DA_DUYET`, `awaits_documents = 1`, không dòng `pty_verification` nào, `verified_by = decided_by = qlbh`; lặp với từng vai cá nhân đang mở.
  - (b) gửi phiếu với thân có `giayTo` ⇒ 400, không dòng `dk_submission` mới.
  - (c) gắn hồ sơ có sẵn, chưa kết luận `CALLED` ⇒ 409 `items_not_passed`; kết luận xong ⇒ 200, `awaits_documents = 0`.
  - (d) Quản trị, Nhân sự, Bán hàng gọi `mo-tai-khoan` ⇒ 403; cả bốn route đổi cổng: Quản lý bán hàng 200 hoặc 409 theo trạng thái, Quản trị và Nhân sự 403.
  - (e) phiếu gieo ở `CHO_DUYET` với bản khai có giấy tờ, người xác minh cũ là người khác ⇒ `qlbh` mở được; `awaits_documents = 0`; có dòng xác minh `CCCD`.
  - (f) phiếu `CHO_XAC_MINH` có giấy tờ, chưa kết luận `NGAY_SINH` ⇒ 409 `items_not_passed`.
  - (g) giả lỗi ở câu giữa lô (số đăng nhập vừa có tài khoản) ⇒ phiếu vẫn `CHO_XAC_MINH`, `verified_by` rỗng, không hồ sơ, không tài khoản.
  - (h) thân chọn vai nội bộ ⇒ 400 hoặc 403 như `duyetPhieu` hôm nay.
  - (i) `POST …/duyet` và `POST …/dat` ⇒ 404.
  - (l) phiếu có phần tổ chức, vai cá nhân rỗng, công ty mới ⇒ mở được; `awaits_documents = 1`.
  - (m) phiếu `CHO_XAC_MINH` có giấy tờ, đã kết luận đủ mọi mục ⇒ 200; `awaits_documents = 0`; các dòng xác minh mang người xác minh là người bấm.
  - (n) gắn hồ sơ có sẵn: màn `xemPhieu` trả số liên hệ của hồ sơ được chọn cho người có `party.view`; đổi hồ sơ được chọn sau khi đã kết luận «đã gọi» ⇒ lệnh mở bị từ chối cho tới khi kết luận lại.
  - (o) tải ảnh vào ô căn cước của một phiếu mở tài khoản ⇒ bị từ chối (ô đã ẩn).
  - (k) sau mọi ca: `audit_log`, `dk_event` không chứa số điện thoại, email của phiếu.
- [ ] **Bước 2: chạy, thấy đỏ.**
- [ ] **Bước 3: viết `kiemMoTaiKhoan`, `moTaiKhoanTuPhieu`; thêm `choGiayTo` vào lô và `cauDuyetPhieu`; sửa `guiPhieu`, `ketLuanMuc`, `xemPhieu`; đổi cổng bốn route; gỡ `duyetPhieu` và ô cũ.**
- [ ] **Bước 4: sửa các bài cũ đi qua `…/duyet`** sang `…/mo-tai-khoan` với tài khoản Quản lý bán hàng, không đổi đáp án tiền (`src/so-vang-dang-ky-loai-doi-tac.test.ts`: đáp án hoa hồng giữ nguyên).
- [ ] **Bước 5: khai đủ bảng «Hàng rào phải khai»;** sửa các bài còn ghim luật hai người (`src/modules/dang-ky/duyet-route.test.ts`, `thu-bao-tra-ve.test.ts`, chỗ dùng ở `src/shared/dang-ky-chon-vai.ts`); chạy các bài rào đó cùng `node --test src/modules/dang-ky/`; `npm run typecheck`. **Quan sát chặn thật ba rào vừa đổi** (bài ADR-0219 trong `src/route-write-guard.test.ts`, `src/route-access.test.ts`, bảng quyền): sửa cố ý → đỏ → hoàn nguyên; ghi `docs/SO-HANG-RAO.md`.
- [ ] **Bước 6: lưu** `git commit -m "Phiếu ngắn và lệnh một người «Mở tài khoản»; bước duyệt gộp về người kiểm"`.

### Task 3: cổng trả sau và «Trả lúc check-in»

**Tệp:** sửa `src/shared/tra-sau.ts` (+ bài), `src/shared/tra-luc-checkin.ts` (+ bài), `src/shared/han-muc-tra-sau-hien-thi.ts` (+ bài), `src/shared/contracts.ts`, `src/modules/billing/tra-sau.ts`, `src/modules/billing/index.ts` (route `con-duoc-dung`), `src/modules/orders/tra-sau-cong.ts`, `src/modules/orders/index.ts` (hai chỗ gọi `traLucCheckinHopLe`, và route `PUT /api/orders/:id/booker`), `src/modules/orders/xac-nhan-chung.ts` (cổng xác nhận), `src/modules/parties/index.ts` (`MA_CHAN_TRA_SAU`), `src/modules/dang-ky/repository.ts` và `index.ts`, `src/shared/router.ts`, `src/index.ts`, `scripts/audit-checks.mjs`, `src/audit-invariants.test.ts`; tạo `src/tra-sau-cho-giay-to.test.ts`.

**Giao diện mã (sinh ra):**
```ts
// src/shared/tra-sau.ts
export type MaKhongTraSau = "khong_co_han_muc" | "vuot_han_muc" | "co_don_qua_han" | "tra_sau_dich_vu_khong_dau" | "cho_giay_to";
export const CAU_CHO_GIAY_TO = "Tài khoản của bạn chưa được kiểm giấy tờ nên chưa trả sau được. Hãy chọn thanh toán ngay, hoặc vào Hoàn tất hồ sơ.";
export const CAU_BEN_DAT_CHO_GIAY_TO = "Bên đặt chưa được kiểm giấy tờ nên chưa trả sau được. Hãy chọn thanh toán ngay.";
// quyetTraSau: thêm trường BẮT BUỘC `choGiayTo: boolean`; true ⇒ { ok: false, ma: "cho_giay_to", cau: CAU_BEN_DAT_CHO_GIAY_TO } TRƯỚC mọi nhánh.
// src/modules/billing/tra-sau.ts — kiemTraSau(db, i): `i` thêm trường BẮT BUỘC `choGiayTo: boolean`.
// src/shared/tra-luc-checkin.ts
export function traLucCheckinHopLe(i: { chon: boolean; hinhThuc: HinhThucThanhToan; congTyThuLucLap: 0 | 1 | null; choGiayTo: boolean }): KetQuaTraLucCheckin; // thêm ma "tra_luc_checkin_cho_giay_to"
export function traLucCheckinDuocChon(i: { laDoiTac: boolean; congTyThu: boolean | null; chonDuoc: readonly HinhThucThanhToan[]; choGiayTo: boolean }): boolean; // true ⇒ false, kể cả văn phòng
// src/modules/dang-ky (xuất qua index.ts)
/** Hồ sơ là kết quả của một phiếu PERSON đã duyệt mang dấu chờ giấy tờ, và tài khoản của phiếu đó chưa có phiếu HOAN_TAT nào ĐÃ DUYỆT. */
export async function choGiayTo(db: D1Database, partyId: string): Promise<boolean>;
// src/shared/router.ts — theo đúng khuôn `chuaKichHoat`
choGiayTo: (partyId: string | null) => Promise<boolean>; // null ⇒ false
// src/shared/contracts.ts — ConDuocDungTraSauResponse thêm
choGiayTo: boolean;
```
`src/index.ts`: chỗ lắp `ctx.kiemTraSau` tra `choGiayTo(env.DB, benDat)` rồi truyền xuống; `orders` gọi `ctx.choGiayTo(bookerPartyId)` trước hai lời gọi `traLucCheckinHopLe`. Hai chỗ đó CHƯA ĐỦ, vì route đổi bên đặt và cổng xác nhận không gọi `traLucCheckinHopLe`: thêm cùng luật ở `PUT /api/orders/:id/booker` (đơn đang mang dòng «Trả lúc check-in» mà bên đặt mới chờ giấy tờ ⇒ 409) và ở cổng xác nhận (`kiemCongXacNhan`, lưới cuối). Kiểu `KetQuaKiemTraSau` và hai bảng `Record<MaKhongTraSau, …>` (`CAU_DOI_BEN`, `MA_CHAN_TRA_SAU`) thêm mục mới; `trangThaiTuKetQua` thêm trạng thái riêng để form hiện câu (không rơi về «không có hạn mức», vì ca đó ẩn cả khối). Người gửi là chính đối tác thì câu trả về là `CAU_CHO_GIAY_TO` (qua `cauKhongTraSauChoNguoiGui`).

Bất biến `R-DK-9` (mức lỗi): không đơn nào mang hình thức trả sau hoặc dòng «Trả lúc check-in» mà bên đặt là hồ sơ của một phiếu `PERSON` có `awaits_documents = 1`, và mốc đơn THÀNH trả sau (lúc xác nhận của đơn trả sau; `valid_from_at` của dòng «Trả lúc check-in» đang bật) nằm sau `decided_at` của phiếu đó và trước `decided_at` của phiếu `HOAN_TAT` đã duyệt của cùng tài khoản (chưa có phiếu hoàn tất thì mọi mốc sau lúc mở đều vi phạm). Không so ngày LẬP đơn: nháp thanh toán ngay lập lúc chờ giấy tờ rồi đổi sang trả sau sau khi kiểm đạt là hợp lệ.

- [ ] **Bước 1: bài kiểm đỏ.**
  - `src/shared/tra-sau.test.ts`: `quyetTraSau({ …ca đủ điều kiện SERVICE…, choGiayTo: true })` ⇒ `cho_giay_to`; cùng ca với `LIMIT` có hạn mức dư ⇒ `cho_giay_to`; `choGiayTo: false` ⇒ kết quả cũ từng ca (mọi ca hiện có thêm `choGiayTo: false`, không sửa đáp án).
  - `src/shared/tra-luc-checkin.test.ts`: `traLucCheckinHopLe({ chon: true, hinhThuc: "PREPAID", congTyThuLucLap: 1, choGiayTo: true })` ⇒ `tra_luc_checkin_cho_giay_to`; `chon: false` ⇒ `ok`; `traLucCheckinDuocChon({ laDoiTac: false, …, choGiayTo: true }) === false`.
  - `src/tra-sau-cho-giay-to.test.ts` (route thật, gieo phiếu `PERSON` đã duyệt có dấu): (a) đối tác chờ giấy tờ lưu đơn trả sau với dịch vụ có dấu «Trả sau theo dịch vụ» ⇒ 409, câu `CAU_CHO_GIAY_TO`; (b) cấp hạn mức cho hồ sơ đó rồi lưu ⇒ vẫn 409; (c) lưu đơn «Trả lúc check-in» ⇒ 409; đơn thanh toán ngay thường ⇒ 201; (d) Bán hàng lập đơn trả sau cho bên đặt đó ⇒ 409, câu `CAU_BEN_DAT_CHO_GIAY_TO`; (e) `PUT …/booker` đổi một đơn trả sau sang bên đặt đó ⇒ 409; đổi một đơn «Trả lúc check-in» sang bên đặt đó ⇒ 409; xác nhận một đơn «Trả lúc check-in» mà bên đặt đang chờ giấy tờ (gieo thẳng) ⇒ bị chặn ở cổng xác nhận; (f) `GET /api/tra-sau/con-duoc-dung` ⇒ `choGiayTo: true`; (g) gieo thêm phiếu `HOAN_TAT` đã duyệt của tài khoản ⇒ (a) thành 201 và (f) thành `false`; (h) đối tác cũ có hạn mức, không phiếu nào ⇒ mọi thứ như trước.
  - `src/audit-invariants.test.ts`: gieo một đơn vi phạm ⇒ `R-DK-9` báo đúng một dòng; gieo đúng ⇒ sạch; nháp lập lúc chờ giấy tờ, xác nhận trả sau SAU khi kiểm đạt ⇒ sạch.
- [ ] **Bước 2: chạy, thấy đỏ** (typecheck chỉ ra chỗ gọi thiếu tham số trong mã; với tệp bài kiểm thì `grep` tay, vì typecheck không phủ `*.test.ts`).
- [ ] **Bước 3: viết `choGiayTo` và đường tiêm; sửa bốn hàm luật, `kiemTraSau`, route `con-duoc-dung`, hai chỗ gọi ở `orders`, ba bảng mã, `trangThaiTuKetQua`; thêm `R-DK-9`.**
- [ ] **Bước 4: chạy lại xanh, cùng các bài sổ vàng** `node --test src/tra-sau-dich-vu-don.test.ts src/shared/tra-sau-loai.test.ts src/tra-sau-xac-nhan.test.ts src/tra-sau-duong-ghi.test.ts src/so-vang-thay-mat-to-chuc.test.ts src/tra-luc-checkin-don.test.ts`; không sửa đáp án nào.
- [ ] **Bước 5: quan sát chặn thật** tham số bắt buộc (bỏ `choGiayTo` ở một chỗ gọi ⇒ typecheck đỏ) và `R-DK-9`; ghi `docs/SO-HANG-RAO.md`.
- [ ] **Bước 6: lưu** `git commit -m "Chờ giấy tờ: cổng trả sau và «Trả lúc check-in» theo bên đặt; bất biến R-DK-9"`.

### Task 4: phiếu «Hoàn tất hồ sơ» và lệnh «Kiểm đạt»

**Tệp:** tạo `src/modules/dang-ky/hoan-tat-route.ts`, `hoan-tat-route.test.ts`, `kiem-dat-route.ts`, `kiem-dat-route.test.ts`; sửa `src/modules/dang-ky/index.ts`, `repository.ts` (câu mở phiếu hoàn tất, lọc `kind` ở `CHUA_KICH_HOAT`, `HANG_CHO`), `tep-route.ts` (tách phần lõi tải tệp dùng chung), `don-phieu.ts`, `thu-bao.ts`, `xac-minh-route.ts` (màn và kết luận nhận loại phiếu), `src/modules/parties/index.ts` (xuất hàm cần), `src/index.ts` (lô kiểm đạt), `src/shared/router.ts`, `scripts/audit-checks.mjs` (`R-DK-1`, `R-DK-4`, `R-DK-5` đọc lại cho loại mới; thêm `R-DK-10`), các bài ở bảng «Hàng rào phải khai».

**Giao diện mã:**
- Dùng: `mucPhaiDatHoanTat`, `truongDung(body, "HOAN_TAT")`, `O_TEP_HOAN_TAT_BAT_BUOC` (Task 1); `ctx.choGiayTo` (Task 3); của `parties`: `cauGhiGiaTriDaXacMinh`, `cauXacMinhTuPhieu`, `cauDongYTuPhieu`, `cauChuyenTepCho`, `canCuocThuocHoSoKhac`, `chamCuaTaiKhoan`, `coChamTaiKhoan`.
- Sinh ra (tài khoản, cổng `staff`, thân hỏi `can(staff, "registration.self_complete", { ownerId: staff.id })`):

| Route | Việc |
|---|---|
| `GET /api/dang-ky/hoan-tat` | `{ duocMo: boolean, phieu: null \| { trangThai, lyDo, mucThieu, tep: [{ o, daGui }] } }`; `duocMo` = `choGiayTo(hồ sơ của phiên)` |
| `POST /api/dang-ky/hoan-tat` | Mở phiếu `HOAN_TAT` ở `DANG_DIEN` (`owner_staff_id` = phiên, `role_code` rỗng); đã có phiếu đang mở thì trả phiếu đó; không chờ giấy tờ ⇒ 409 |
| `POST /api/dang-ky/hoan-tat/tep` | Tải một ảnh vào ô; luật dung lượng, số tệp, ô như `taiTepPhieu`; `created_by` = mã tài khoản |
| `POST /api/dang-ky/hoan-tat/gui` | `truongDung(body, "HOAN_TAT")`; đủ `ngaySinh`, căn cước còn hạn, hai ảnh bắt buộc, đồng ý đúng phiên bản chính sách; chép họ tên của hồ sơ và số đăng nhập vào bản khai; phiếu sang `CHO_XAC_MINH`, kết luận Danh bạ đặt sẵn `EXISTING` = hồ sơ của phiên |
| `POST /api/dang-ky/hoan-tat/rut` | Rút; gỡ tệp chờ như `rutPhieu` |

- Sinh ra (văn phòng): `POST /api/dang-ky/phieu/:id/kiem-dat`, cổng `office`, hỏi `registration.verify` + `party.view`, thân `{ phienBan }`. Kiểm trước lô: phiếu `HOAN_TAT` ở `CHO_XAC_MINH`; mọi mục của `mucPhaiDatHoanTat` có kết luận đạt; số căn cước không thuộc hồ sơ khác; **lính gác đ5**: người gọi đã tạo hoặc đã chạm tài khoản chủ phiếu theo ba tầng (`chamCuaTaiKhoan` rồi `coChamTaiKhoan`, mốc là `submitted_at`; Quản trị hệ thống được miễn, có dấu) ⇒ 409 `verify_conflict`, câu `NHAN_LY_DO_CHAN.da_cham`. Lô: `[datStatement → sự kiện → nhật ký → câu chốt DUYET → cauGhiGiaTriDaXacMinh → cauXacMinhTuPhieu → cauDongYTuPhieu (khi khác phiên bản đã có) → cauChuyenTepCho → câu phiếu sang DA_DUYET (party_id, staff_id = chủ phiếu; ẩn danh bản khai) → nhật ký «registration_completed» → câu xếp thư]`. Không câu nào của `staff`, không câu cấp.
- `xemPhieu`, `ketLuanMuc`, `xemSo`, `moTep`, `bo-sung`, `tu-choi` chạy được trên phiếu `HOAN_TAT` (mục kết luận được = `mucPhaiDatHoanTat`); `mo-tai-khoan` trên phiếu `HOAN_TAT` ⇒ 409.

- [ ] **Bước 1: bài kiểm đỏ.**
  - `hoan-tat-route.test.ts`: (a) tài khoản chờ giấy tờ: `GET` ⇒ `duocMo: true`; mở, tải hai ảnh, gửi ⇒ `CHO_XAC_MINH`, bản khai có `given_name` của hồ sơ và số đăng nhập; (b) thân gửi có `hoTen` ⇒ 400; thiếu một ảnh ⇒ 400 nêu ô thiếu; chưa đồng ý đúng phiên bản ⇒ 409; (c) hai lời gọi mở phiếu song song ⇒ đúng một dòng `dk_registration`; (d) đối tác cũ (không chờ giấy tờ) mở ⇒ 409; Bán hàng gọi ⇒ 403; (e) rút ⇒ `DA_RUT`, tệp chờ có quyết gỡ; mở lại được phiếu mới; (f) cookie đăng ký (`td_dang_ky`) không mở được route nào ở đây (401), phiên Nền tảng không gọi được `POST /api/dang-ky/phieu/gui` thay cho cookie.
  - `kiem-dat-route.test.ts`: (a) `A` mở tài khoản `X` (Task 2), `X` nộp phiếu, `A` kiểm đạt ⇒ 409 `verify_conflict`, không ghi gì; (b) `B` (Quản lý bán hàng khác) kết luận bốn mục rồi kiểm đạt ⇒ 200; hồ sơ có ngày sinh, một dòng căn cước, dòng xác minh cho `HO_TEN`, `NGAY_SINH`, `CCCD` mang người kiểm là `B`; tệp thành tệp của hồ sơ; không tài khoản, không hồ sơ mới; dấu của hồ sơ «Đã xác minh»; `choGiayTo` ⇒ `false`; (c) thiếu kết luận `CALLED` ⇒ 409; (d) số căn cước đã thuộc hồ sơ khác ⇒ 409 trước lô; (e) `mo-tai-khoan` trên phiếu này ⇒ 409; (f) Quản trị, Nhân sự gọi ⇒ 403; (g) sau (b): `chuaKichHoat(X) === false`, `PATCH` đặt lại PIN của `X` bởi Quản trị không bị từ chối vì «chưa kích hoạt», `GET /api/dang-ky/hang-cho` không còn phiếu đó, một lượt `donPhieuDangKy` không đổi gì ở phiếu đó; một phiếu hoàn tất `DANG_DIEN` bỏ quá hạn nháp thì được tác nhân cho `HET_HAN` và tệp chờ có quyết gỡ; (h) nhật ký và lịch sử không chứa số giấy tờ, ngày sinh; (i) «kiểm đạt», «yêu cầu bổ sung», «từ chối» mỗi lệnh xếp đúng một thư tới email liên hệ của hồ sơ; hồ sơ không có email ⇒ không thư, lệnh vẫn thành công; (k) Quản trị hệ thống đã mở tài khoản `X` rồi kiểm phiếu của `X` ⇒ được, dòng xác minh mang `verifier_touched_account = 1`; (l) sau (b), danh sách tài khoản không hiện `X` là «chưa kích hoạt», và `gui-lai-loi-moi` trên phiếu hoàn tất ⇒ 409 có câu đúng nghĩa (không phải «quá hạn đặt mã PIN»).
  - `src/audit-invariants.test.ts`: cơ sở dữ liệu sau (b) sạch với `R-DK-1`, `R-DK-4`, `R-DK-5`; `R-DK-10` (phiếu `HOAN_TAT` có chủ, hồ sơ của phiếu là hồ sơ của chủ; phiếu `PERSON` không có chủ) bắt một dòng gieo sai.
- [ ] **Bước 2: chạy, thấy đỏ.**
- [ ] **Bước 3: viết năm route của tài khoản, route kiểm đạt, lô ở `src/index.ts`; lọc `kind = 'PERSON'` ở mọi chỗ «chờ kích hoạt»; thư tới email liên hệ của hồ sơ.**
- [ ] **Bước 4: khai đủ bảng «Hàng rào phải khai»;** chạy các bài rào đó cùng `node --test src/modules/dang-ky/ src/audit-invariants.test.ts src/dang-ky-route-dong.test.ts`; `npm run typecheck`.
- [ ] **Bước 5: quan sát chặn thật** lính gác đ5 ở «Kiểm đạt» (bỏ lời gọi ⇒ ca (a) đỏ); ghi `docs/SO-HANG-RAO.md` (mức «máy chủ») và dòng Nợ.
- [ ] **Bước 6: lưu** `git commit -m "Phiếu «Hoàn tất hồ sơ» và lệnh «Kiểm đạt»: giấy tờ nộp sau, lính gác người mở tài khoản"`.

### Task 5: giao diện

**Tệp:** sửa `web/dang-ky.ts`, `web/dang-ky-hang-cho.ts`, `web/ho-so-cua-toi.ts`, `web/order-form.ts` (`napTraSau`), `src/shared/han-muc-tra-sau-hien-thi.ts`, `src/shared/dang-ky-hien-thi.ts`, `src/shared/sw-policy.ts`, `package.json` (`build:web`), tệp dải chung của khung; tạo `web/hoan-tat-ho-so.ts`, `public/hoan-tat-ho-so.html`, bài giao diện cạnh các tệp đang có bài (`src/ho-so-cua-toi-giao-dien.test.ts`, bài DOM giả theo khuôn `src/tinh-thu-hoa-hong-web.test.ts`).

**Giao diện mã:** dùng mọi route và DTO của Task 2, 3, 4; `KHU_THEO_PHIEU`, `oCuaKhu`, `dungThanGui`.

- [ ] **Bước 1: bài kiểm đỏ** (DOM giả, không Chrome):
  - Trang đăng ký: biểu mẫu chỉ có ô của khu `thongTin`, `maVao`, ô chọn vai, ô đồng ý; không ô ngày sinh, căn cước, ô ảnh cá nhân. Gõ họ tên, để phiên hết (lời gọi trả 401 `registration_session_required`), nhập lại mã ⇒ ô họ tên còn nguyên chữ. Tệp `web/dang-ky.ts` không chứa `localStorage`, `sessionStorage`.
  - Màn văn phòng: phiếu ngắn hiện ô chọn vai và nút «Mở tài khoản»; chọn «Gắn vào hồ sơ này» thì hiện số liên hệ của hồ sơ đó và mục «Đã gọi số điện thoại ghi trên hồ sơ có sẵn» thành bắt buộc trước khi nút bật; đổi hồ sơ được chọn thì mục đó trở lại chưa kết luận; không còn nút «Duyệt mở tài khoản»; phiếu loại hoàn tất hiện nút «Kiểm đạt», không có khối Danh bạ. Người không giữ `registration.verify` không thấy nút nào.
  - Trang «Hoàn tất hồ sơ»: ô của khu `hoSo`, `canCuoc`, hai ô ảnh có dấu bắt buộc; `duocMo: false` ⇒ câu «Hồ sơ của bạn không cần hoàn tất thêm.» (chữ ghép từ tên trang; khai bảng tham chiếu).
  - «Hồ sơ của tôi»: `duocMo: true` ⇒ ba form tự khai thay bằng một lối «Hoàn tất hồ sơ».
  - Form đặt đơn: `choGiayTo: true` ⇒ không lựa chọn trả sau, không «Trả lúc check-in», có câu `CAU_CHO_GIAY_TO` ở `#tra-sau-cau`.
  - Dải chung: tài khoản chờ giấy tờ thấy thẻ «Hoàn tất hồ sơ» dẫn tới `/hoan-tat-ho-so`; tài khoản khác không thấy.
- [ ] **Bước 2: chạy, thấy đỏ.**
- [ ] **Bước 3: viết.** Giữ chữ đã gõ bằng một `Map` ở mức tệp của `web/dang-ky.ts`, xoá khi gửi xong. Trang mới theo công thức c của `docs/CHANGE-GUIDE.md` (`PAGES`, `PRECACHE`, `build:web`, điều hướng). Dữ kiện cho thẻ ở dải chung: đi kèm dữ liệu phiên mà khung đã đọc, hoặc một lời gọi `GET /api/dang-ky/hoan-tat` không chặn việc dựng trang; người thi công chọn, ghi sổ điều phối.
- [ ] **Bước 4: `npm run build:web`, `node --test src/goi-trang-nhe.test.ts`;** vượt `TRAN_ORDERS` thì nới đúng số byte tăng trong mức Task 0 đã duyệt, ghi số đo vào ADR.
- [ ] **Bước 5: `npm run typecheck`; lưu** `git commit -m "Giao diện: trang đăng ký ngắn, màn một người, trang «Hoàn tất hồ sơ», câu chờ giấy tờ ở form đặt đơn"`.

### Task 6: e2e, kịch bản Chrome, tài liệu

**Tệp:** sửa `tests/e2e/dang-ky.mjs`, các kịch bản e2e khác đi qua `…/duyet` (tìm bằng `grep -rl "phieu/.*/duyet" tests/ docs/evidence/*/kich-ban/`), bản chép đợt E của `dang-ky-smoke.mjs`, `dang-ky-to-chuc-smoke.mjs`, `dang-ky-vai-da-xoa-smoke.mjs`; tạo `tests/e2e/hoan-tat-ho-so.mjs`, kịch bản Chrome `hoan-tat-ho-so-smoke.mjs` (390 và 1280) và dòng ở `docs/KICH-BAN-CHROME.md`; sửa `docs/SYSTEM-DESIGN.md`, `docs/CHANGE-GUIDE.md`, `docs/kernel-18.md`, `docs/HANDOFF-N1.md` (runbook), `src/shared/changelog.ts`, `src/shared/bang-tham-chieu-khai-niem.ts`, `src/shared/bang-tham-chieu-viec.ts` (rồi sinh lại `docs/BANG-THAM-CHIEU.md`), `src/shared/huong-dan-doi-tac.ts`, hướng dẫn Bán hàng.

- [ ] **Bước 1: e2e** `tests/e2e/dang-ky.mjs`: phiếu ngắn → Quản lý bán hàng mở → đặt PIN → đăng nhập; `tests/e2e/hoan-tat-ho-so.mjs`: đơn thanh toán ngay được; đơn trả sau theo dịch vụ bị từ chối; nộp phiếu; Quản lý bán hàng THỨ HAI kiểm đạt; đơn trả sau theo dịch vụ được; cuối cùng `audit-invariants` sạch.
- [ ] **Bước 2: kịch bản Chrome** đổi theo màn mới; chạy đúng các kịch bản ở bảng của `web/CLAUDE.md` cho tệp đã sửa (cần `AXE_JS`).
- [ ] **Bước 3: tài liệu, bảng tham chiếu** (mọi chữ mới ở mục 7 của bản thiết kế, trạng thái «đã chốt», nguồn «chủ duyệt bản thiết kế 8/12/2026, không chọn riêng từng chữ»), **mục nhật ký thay đổi** (số phiên bản đặt lúc này, sau khi gộp bản chính).
- [ ] **Bước 4: gộp bản chính mới nhất vào nhánh; chạy MỘT lần** `TMPDIR=$(mktemp -d) npm test` rồi `TMPDIR=$(mktemp -d) npm run test:e2e`; ghi kết quả và mã lần lưu vào sổ điều phối.
- [ ] **Bước 5: lưu** `git commit -m "Bản phiếu ngắn: e2e, kịch bản Chrome, tài liệu, bảng tham chiếu, nhật ký thay đổi"`.

### Task 7: kiểm độc lập, đánh giá giao diện, lệnh cho chủ

- [ ] **Bước 1:** giao `nguoi-kiem-doc-lap` (chỉ đọc) mã lần lưu cuối của Task 6, ADR lượt 1, kế hoạch này, mục «Trọng tâm soát». Trần sửa cố ý, đúng sáu phép: (1) trả lại vế `dk_decision_same_person` ⇒ bài migration đỏ; (2) bỏ `choGiayTo` ở lời gọi `quyetTraSau` trong `kiemTraSau` ⇒ typecheck đỏ; (3) cho `quyetTraSau` bỏ qua `choGiayTo` ở nhánh `SERVICE` ⇒ bài luật đỏ; (4) bỏ lính gác đ5 ở `kiem-dat` ⇒ ca (a) đỏ; (5) bỏ lọc `kind` ở `CHUA_KICH_HOAT` ⇒ ca (g) đỏ; (6) đặt `awaits_documents = 1` cho phiếu gắn hồ sơ có sẵn ⇒ Task 2 ca (c) đỏ.
- [ ] **Bước 2:** song song, giao `nguoi-danh-gia-giao-dien` các màn: trang đăng ký, màn văn phòng (phiếu ngắn, phiếu hoàn tất), trang «Hoàn tất hồ sơ», «Hồ sơ của tôi», form đặt đơn có câu chờ giấy tờ, thẻ ở dải chung; khổ 390 và 1280.
- [ ] **Bước 3:** sửa lỗi Cao, Trung, mục Nặng; lỗi Thấp ghi Nợ.
- [ ] **Bước 4:** gửi chủ ảnh thật hai khổ; nêu riêng điều văn bản duyệt không nói tới theo ba ý (văn bản ghi gì; hệ quả từ bố cục, mã sẵn có; chủ xem rồi quyết). Đưa MỘT khối `npm run day-len`, nói rõ cần `npm run trien-khai` (có migration) và hai việc của chủ sau triển khai: đặt cấp ở «Cấp cho đối tác tự đăng ký»; báo Quản lý bán hàng cách làm mới.
- [ ] **Bước 5:** cập nhật bảng việc và sổ điều phối; lưu.

## Nợ biết trước

- Lính gác đ5 ở «Kiểm đạt» chưa nằm trong câu ghi.
- Gộp hồ sơ: hồ sơ chờ giấy tờ bị gộp vào hồ sơ khác thì dấu không theo sang hồ sơ còn lại.
- Chưa có thông báo cho văn phòng khi có phiếu chờ.
- Tài khoản chờ giấy tờ vẫn gửi được phiếu tự khai của `parties` nếu gọi thẳng máy chủ (không gỡ dấu, không hại tiền).
