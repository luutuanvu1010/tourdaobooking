# Kế hoạch thi công bản 3: mọi đơn có đối tác đứng tên, màn Tạo đơn một ô «Đối tác» (lát A + B)

> **Cho người thi công:** dùng `superpowers:subagent-driven-development` (khuyến nghị) hoặc `superpowers:executing-plans`, làm từng task theo thứ tự; bước dùng ô đánh dấu `- [ ]`. Trước khi bắt đầu, đọc lát A, lát B ở mục 12 và mục 7, 8, 10 của bản thiết kế, rồi mục «Ràng buộc chung» của bảng việc `docs/superpowers/plans/2026-12-07-mot-loai-khach-danh-sach-viec.md`. **Làm sau khi bản 2 đã vào bản chính** (đối tác chưa có tài khoản phải trả được tiền trước khi mọi đơn thành đơn đối tác). Kiểm kê mã lập ngày 7/12/2026 ở lần lưu `2a6a029c5`; bản 1, 2 đổi tệp nào dưới đây thì kiểm kê lại đúng chỗ đó ở Task 1.

**Mục tiêu:** đơn mới nào cũng có bên đặt là một hồ sơ đang là đối tác được hưởng hoa hồng; người mua lần đầu được thêm thành đối tác ngay trong lô lưu đơn (một loại đối tác riêng, hiện tên «Khách lẻ»); đơn đã xác nhận giữ nguyên là «đơn đối tác» hay không theo dấu chụp của chính nó; màn Tạo đơn của văn phòng và bảng «Đổi khách» chỉ còn một ô «Đối tác» có tự điền; hồ sơ nhận số điện thoại nước ngoài.

**Kiến trúc:** (1) Một định nghĩa SQL «bên đặt là đối tác» dùng chung cho câu xác nhận, dấu chụp và các nơi đọc. (2) Cột `orders.booker_partner_snapshot` chụp ở câu xác nhận; đơn đã rời nháp đọc dấu, đơn nháp đọc vai hiện tại. (3) `resolveBooker` thành «bảo đảm là đối tác»: tra trùng theo số (ADR-0098), tạo hồ sơ hoặc gắn thêm loại người mua mới, đều là câu của `parties` ghép vào lô của `orders`. (4) Luật «phải có đối tác» nằm ở lệnh lưu, ở cổng chung của ba cửa xác nhận, và ở chính câu `ORDER_CONFIRM`.

**Công nghệ:** TypeScript (Cloudflare Worker, D1), `node --test`, esbuild; không thêm thư viện.

**Đặc tả:** `docs/superpowers/specs/2026-12-07-mot-loai-khach-doi-tac-design.md`, lát A và B (chủ chọn A ở câu 1: hồ sơ nhận số nước ngoài).

**Xây trên lỗ đang hở: HC-5.19** (migration thêm cột, điền dữ liệu cũ, gieo loại đối tác). Cần câu cho phép của chủ ở lượt duyệt ADR, ghi khoá vào `docs/quyen-hoan.json`. **Kernel 18:** dòng 2 (Bên, vai), 4 (Quyền), 5 (Vòng đời đơn), 10 (Bản chụp); sửa tờ khai ở Task 9.

**Đối chiếu:** Oracle 1 (một người một hồ sơ, vai đứng sau; tra trùng trước khi tạo), Oracle 3 và MWG T3 (điều kiện xác nhận nằm trong chính câu cập nhật), Oracle 2 (tạo hồ sơ, gắn loại, lưu đơn một lô có nhật ký), Hiến chương 5.6 (trạng thái dẫn xuất quan trọng được chụp lúc chốt). Chọn: gieo một loại đối tác bằng cơ chế loại là dữ liệu của ADR-0117, không biến vai «Khách hàng» thành loại đối tác.

## Ràng buộc riêng của bản 3

- **Đơn đã xác nhận trước bản này không đổi:** mẫu biên nhận, phiếu công nợ, cổng vé, kênh thu của chúng đọc dấu chụp (0 hoặc 1) điền lúc chạy migration, TRƯỚC khi gieo loại mới.
- **Đơn do tài khoản Đối tác lập không đổi:** máy chủ vẫn ép bên đặt theo tư cách; tài khoản chưa có vai trò vẫn lưu nháp được và vẫn nhận đúng mã `doi_tac_chua_co_vai_tro` khi gửi (ADR-0185). Luật 400 «thiếu đối tác» lúc lưu chỉ áp cho người không giữ quyền Đối tác.
- **Người không xem được hồ sơ** (không có `party.view`, không giữ quyền Đối tác) không nhận thêm tên, mã hay vai của hồ sơ người khác qua ô tìm, câu báo lỗi, trang đơn hay lịch sử.
- **Nhân viên Tour Đảo không đứng tên đơn:** hồ sơ nội bộ (vai nội bộ, hoặc tài khoản giữ quyền nội bộ) bị từ chối; không tự gỡ, không tự thêm vai.
- **Loại người mua mới** có mã cố định `LD_MUA_MOI`, khai một lần ở `src/shared/roles.ts`; đổi tên được, KHÔNG tắt được, KHÔNG đưa vào Thùng rác được; không sinh quyền đăng nhập; không tự vào danh sách vai mở đăng ký công khai.
- **Số điện thoại:** hồ sơ nhận số Việt Nam (lưu `0xxxxxxxxx`, như hôm nay) và số nước ngoài (lưu `+<mã nước><số>`, tổng 8 đến 15 chữ số, mã nước khác 84). Ô «Số điện thoại khách» của đơn và số đăng nhập của tài khoản không đổi luật.
- **Chữ** theo mục 7 của bản thiết kế, phương án đứng đầu. Câu nào chưa có trong mục 7 thì ghép từ chữ đang có và đưa vào ADR để chủ thấy.
- **Tệp điều khiển việc kiểm** (`tests/e2e/lib.mjs`, `scripts/audit-checks.mjs`) bị sửa ở bản này: `npm run day-len` sẽ hỏi lý do; ghi sẵn lý do vào sổ điều phối.
- **Gói Đơn hàng dư 0 byte:** không sửa tệp `src/shared/` nào mà gói `web/orders.ts` kéo theo; buộc phải sửa thì dừng, xin chủ nới trần.
- **Bảo trì bật trong lúc triển khai**, và chỉ tắt sau khi Kế toán đã gán cấp và đặt mức «mọi dịch vụ» cho loại người mua mới (Task 9, Task 10).

## Trọng tâm soát

1. **Hai nhân viên lập đơn cho cùng một số mới trong cùng một lúc** ⇒ chỉ một hồ sơ được tạo; lệnh thua tự chạy lại một lần và dùng lại hồ sơ kia; không ai nhận 500. Task 3 ca (g).
2. **Hồ sơ khách cũ được ghi thêm loại đối tác** ⇒ đơn «khách lẻ» đã xác nhận trước đó của chính hồ sơ ấy mở ra y như cũ (mẫu biên nhận nội bộ, không phiếu công nợ, vé không khoá lại). Task 2 ca (c), Task 3 ca (c).
3. **Gộp hồ sơ, hoặc Kế toán gỡ loại đối tác của bên đặt, sau khi đơn đã xác nhận** ⇒ dấu của đơn không đổi; đơn nháp của hồ sơ đó không xác nhận được và báo câu rõ. Task 2 ca (d), Task 6 ca (f).
4. **Số gõ theo nhiều cách** (`0905 000 111`, `+84905000111`, `84905000111`, `+61 412 345 678`, `0061412345678`) ⇒ cùng một người chỉ ra một hồ sơ; số nước ngoài sai độ dài bị từ chối bằng câu rõ. Task 4.
5. **Thân cũ hoặc thân bịa** (không có khoá bên đặt, `bookerPartyId: null`, hồ sơ đã ngưng, hồ sơ công ty chủ) ⇒ không lối nào sinh được đơn đã xác nhận mà thiếu đối tác; chạy thẳng câu xác nhận trong cơ sở dữ liệu cũng không đổi dòng nào. Task 6 ca (b), (e).

## Người lập kế hoạch quyết

- **Tên:** cột `orders.booker_partner_snapshot`; mã loại `LD_MUA_MOI`, tên hiện «Khách lẻ» (mục 7, chủ không chọn khác); bất biến mới `R-ORD-BD1` (lỗi) và `R-PTY-SDT1` (cảnh báo). Mã `R-PTY-7` mà ADR-0098 Đ6 đặt đã bị luật khác dùng.
- **Một định nghĩa «là đối tác»:** hồ sơ đang mở một vai có trong bảng người hưởng đang bật VÀ không phải công ty chủ. Câu xác nhận hôm nay không loại công ty chủ, hàm `nguoiHuongCua` thì loại: thống nhất theo `nguoiHuongCua`.
- **ADR-0098 làm tới đâu:** Đ1, Đ2, Đ3, Đ5 làm đủ. Đ3b thu hẹp: chỉ người không có `party.view` VÀ không giữ quyền Đối tác mới không nhận `bookerPartyId`, `bookerName` (tài khoản Đối tác vẫn thấy tên bên đặt của đơn mình). Đ4 thay bằng A4. Đ6 làm dạng cảnh báo. Đ7 (chặn trùng ở Danh bạ) không làm, ghi vào Nợ.
- **Hồ sơ chỉ mang loại `LD_MUA_MOI` vẫn là «khách thuần»** với phần phân định trách nhiệm của sổ (dựng lại view `v_pty_khach_thuan`), vì với phần đó họ vẫn là khách cuối. Nêu trong ADR để chủ duyệt.
- **Tìm đối tác:** mở rộng `GET /api/pricing/nguoi-huong`, không thêm route. Người có `party.view` tìm theo số nhận thêm danh sách hồ sơ cá nhân chưa là đối tác.
- **Tự điền cho người không có `party.view`:** chỉ điền tên (lấy từ kết quả tìm), không điền số, không hiện câu «chưa có số điện thoại».
- **Bộ thử:** mặc định mới của mọi đơn thử là «có bên đặt người mua mới, cấp mức 0 %»; hành vi chỉ còn ở đơn cũ (QR giá bán lẻ, «Công ty thu» chuyển khoản, giảm giá tự do, vé tự mở, mẫu biên nhận nội bộ) được giữ bài kiểm bằng một hàm dựng «đơn khách lẻ kiểu cũ».
- **Không sửa** cách đọc «người lập là tài khoản Đối tác thuần» (cũng là đọc hiện trạng): ngoài phạm vi, ghi vào Nợ.

---

### Task 0: ADR của bản 3 (cổng: chủ duyệt rồi mới làm Task 1)

**Tệp:** tạo `docs/adr/ADR-<số kế tiếp>-moi-don-co-doi-tac-dung-ten.md`; sửa `docs/adr/README.md`, `docs/quyen-hoan.json`. Việc của phiên điều phối. Một quyết định ba vế nên vẫn là một lượt, không cần trang ghép.

- [ ] **Bước 1: soạn ADR:** Đ1 loại người mua mới (mã, tên, không tắt, không xoá, không mở đăng ký; cấp gán bằng «Gán cho vai trò»). Đ2 bảng «bảo đảm là đối tác» của A3 (bảy dòng) và ai làm được. Đ3 luật phải có đối tác ở lệnh lưu, ba cửa xác nhận, «Đổi khách», câu xác nhận. Đ4 dấu chụp theo đơn và hệ quả «gỡ loại không làm đơn đã xác nhận thành khách lẻ». Đ5 số nước ngoài. Đ6 ADR-0098 làm tới đâu (như mục «Người lập kế hoạch quyết»). Đ7 «khách thuần». Bảng văn bản bị sửa: ADR-0011 điều 1, ADR-0077, ADR-0098 Đ2 Đ4, ADR-0117 đ3. Kèm ba câu chưa có trong mục 7 để chủ thấy: «Khách này đã có hồ sơ, hệ thống dùng lại.» (ADR-0098 Đ3), «Có nhiều hồ sơ trùng số này. Chọn một hồ sơ.», và câu nhắc ở màn Cấp độ đại lý: «Loại «Khách lẻ» chưa được gán cấp, hoặc cấp của nó chưa có mức cho mọi dịch vụ. Đơn của người mua mới sẽ bị giữ ở bước «Khách đã trả đủ».» Hoàn tác: phát hành lại bản trước; cột và loại mới để nguyên; hồ sơ đã mang loại mới để nguyên.
- [ ] **Bước 2: trình chủ một lượt**; nhận câu cho phép HC-5.19, ghi khoá vào `docs/quyen-hoan.json`.
- [ ] **Bước 3: lưu** `git commit -m "ADR-<số>: mọi đơn có đối tác đứng tên (đề xuất)"`.

### Task 1: migration và một định nghĩa «là đối tác»

**Tệp:** tạo `migrations/<số kế tiếp>_don_co_doi_tac.sql`, `src/migrations-don-co-doi-tac.test.ts`, `src/ben-dat-la-doi-tac-mot-dinh-nghia.test.ts`; sửa `src/shared/roles.ts`, `src/modules/orders/chang-hanh-khach-repo.ts`, `docs/data-dictionary.json` rồi `npm run dict`, `src/migrations-orders-da-giao.test.ts` (NT-R6).

**Giao diện mã (sinh ra):**
```ts
// src/shared/roles.ts
export const LOAI_NGUOI_MUA_MOI = "LD_MUA_MOI";
// src/modules/orders/chang-hanh-khach-repo.ts
/** MỘT định nghĩa: hồ sơ `cot` đang là đối tác được hưởng (vai mở có trong bảng người hưởng đang bật, không phải công ty chủ). */
export const benDatLaDoiTacSql = (cot: string): string =>
  `(EXISTS (SELECT 1 FROM v_pty_open_role r JOIN v_prc_beneficiary_role b ON b.role_type_code = r.role_type_code WHERE r.party_id = ${cot}) AND ${cot} NOT IN (SELECT party_id FROM v_pty_owner_company))`;
/** «Đơn đối tác» của đơn `a`: đơn đã rời nháp đọc dấu chụp, đơn nháp đọc vai hiện tại. */
export const donDoiTacSql = (a: string): string => `COALESCE(${a}.booker_partner_snapshot, ${benDatLaDoiTacSql(`${a}.booker_party_id`)})`;
```
Migration, đúng thứ tự (khuôn `0187`, `0184`):
1. `ALTER TABLE orders ADD COLUMN booker_partner_snapshot INTEGER CHECK (booker_partner_snapshot IS NULL OR booker_partner_snapshot IN (0, 1));`
2. `DROP TRIGGER orders_delivered_lock;` rồi điền mọi đơn `status <> 'draft'` bằng đúng biểu thức của `benDatLaDoiTacSql('orders.booker_party_id')`.
3. `CREATE TRIGGER orders_booker_partner_snapshot_guard`: `NULL →` giá trị chỉ trong câu `draft → confirmed`; không về `NULL`; `0 ↔ 1` được (cho «Đổi khách»).
4. Dựng lại `orders_delivered_lock` với danh sách cột của bản mới nhất CỘNG cột mới.
5. SAU các bước trên: `INSERT INTO pty_role_type (code, name, sort_order, active, role_group, is_partner_label, …) VALUES ('LD_MUA_MOI', 'Khách lẻ', …, 1, 'OTHER', 1, …)`; `INSERT INTO prc_beneficiary_role ('LD_MUA_MOI', 1, …)`.
6. Dựng lại view `v_pty_khach_thuan`: hồ sơ chỉ mang `LD_MUA_MOI` (ngoài các vai mà view đang coi là khách) vẫn là khách thuần.
7. `INSERT INTO ord_audit_cutoff (code, …) VALUES ('R-ORD-BD1', …)`.

- [ ] **Bước 1: bài kiểm đỏ.** `migrations-don-co-doi-tac.test.ts` (gieo ở migration liền trước rồi áp migration này): đơn đã xác nhận của đại lý ⇒ dấu 1; đơn đã xác nhận không bên đặt ⇒ 0; đơn đã xác nhận có bên đặt chỉ mang vai `CUSTOMER` ⇒ 0; đơn đã xác nhận có bên đặt là công ty chủ ⇒ 0; đơn nháp ⇒ `NULL`; sau migration gắn `LD_MUA_MOI` cho hồ sơ `CUSTOMER` kia ⇒ dấu của đơn cũ vẫn 0; `UPDATE` dấu trên đơn nháp không đổi trạng thái ⇒ lỗi trigger gác; có đúng một dòng `pty_role_type` mã `LD_MUA_MOI` với `is_partner_label = 1` và một dòng `prc_beneficiary_role` đang bật. `ben-dat-la-doi-tac-mot-dinh-nghia.test.ts` (tĩnh): chuỗi SQL của `ORDER_CONFIRM`, `BOOKER_LA_DOI_TAC`, `DON_DAI_LY_NHIEU`, câu chụp lại của `changeBooker` đều chứa đúng chuỗi do `benDatLaDoiTacSql` sinh; trong `src/modules/orders` không còn chuỗi `JOIN v_prc_beneficiary_role` nào viết tay ngoài hàm đó.
- [ ] **Bước 2: chạy** hai bài: ĐỎ. **Bước 3:** viết migration, hai hàm SQL, hằng mã loại, từ điển dữ liệu. Số migration: số lớn nhất trên mọi nhánh chưa nhập cộng 1.
- [ ] **Bước 4: chạy** `node --test src/migrations-don-co-doi-tac.test.ts src/ben-dat-la-doi-tac-mot-dinh-nghia.test.ts src/migrations-orders-da-giao.test.ts src/migrations-loai-doi-tac.test.ts src/roles-schema.test.ts src/vai-mot-nguon.test.ts src/architecture.test.ts && npm run dict && npm run typecheck`. Mong: xanh.
- [ ] **Bước 5: lưu** `git commit -m "Đơn đối tác: dấu chụp theo đơn, loại người mua mới, một định nghĩa «bên đặt là đối tác» (ADR-<số> Đ1, Đ4)"`.

### Task 2: bốn nơi đọc chuyển sang dấu chụp; câu xác nhận ghi dấu

**Tệp:** sửa `src/modules/orders/chang-hanh-khach-repo.ts` (`ORDER_CONFIRM` ghi `booker_partner_snapshot`, `partner_cash_only` dùng `benDatLaDoiTacSql`), `src/modules/orders/repository.ts` (`BOOKER_LA_DOI_TAC`, `changeBooker` chụp lại dấu như đang làm với `partner_cash_only`), `src/modules/orders/thuong-mai-repo.ts` (`DON_DAI_LY_NHIEU`, `coDaiLyNhieuDon`); bài `src/modules/orders/soan-xac-nhan.test.ts`, `src/modules/receipt/bien-nhan.test.ts`, `src/cong-no-dai-ly.test.ts`.

- [ ] **Bước 1: bài kiểm đỏ** (khung thử): (a) xác nhận đơn của đại lý ⇒ dấu 1; (b) `bookerLaDoiTac` của `GET /api/orders/:id`, mẫu biên nhận, `laDonDaiLy` của phiếu công nợ, diện đối tác của cổng vé (`dienDoiTacCuaDon`) cùng trả theo dấu; (c) đơn đã xác nhận có dấu 0 mà bên đặt nay được gắn loại đối tác ⇒ bốn nơi vẫn trả «không phải đơn đối tác»: biên nhận mẫu `noi_bo`, `GET …/cong-no-dai-ly` 409 `khong_phai_don_dai_ly`, vé không bị khoá lại; (d) đơn đã xác nhận có dấu 1 mà bên đặt bị gỡ hết loại đối tác, hoặc bị gộp sang một hồ sơ cá nhân thường ⇒ bốn nơi vẫn trả «đơn đối tác»; (e) «Đổi khách» của đơn đã xác nhận sang đối tác khác ⇒ dấu chụp lại theo bên đặt mới; (f) đơn nháp: bốn nơi đọc vai hiện tại như hôm nay.
- [ ] **Bước 2: chạy:** ĐỎ ở (c), (d). **Bước 3:** sửa bốn câu SQL dùng `donDoiTacSql`. **Bước 4:** chạy `node --test src/modules/orders/soan-xac-nhan.test.ts src/modules/receipt/bien-nhan.test.ts src/cong-no-dai-ly.test.ts src/ben-dat-la-doi-tac-mot-dinh-nghia.test.ts src/dat-coc-noi-goi.test.ts && npm run typecheck`: xanh.
- [ ] **Bước 5: lưu** `git commit -m "Đơn đối tác đọc theo dấu chụp của đơn: biên nhận, phiếu công nợ, cổng vé, chi tiết đơn (ADR-<số> Đ4)"`.

### Task 3: «bảo đảm là đối tác» trong lô lưu đơn (A3, ADR-0098)

**Tệp:** sửa `src/modules/parties/index.ts`, `src/modules/parties/repository.ts`, `src/modules/parties/rules.ts` (công bố hàm), `src/modules/orders/service.ts` (`resolveBooker`), `src/modules/orders/index.ts` (ba nơi gọi), `src/modules/orders/repository.ts` (DTO theo Đ3b), `src/shared/contracts.ts`, `src/shared/audit-actions.ts`; bài `src/modules/orders/ben-dat-bao-dam.test.ts` (mới), `src/nhap-tay-guard.test.ts`.

**Giao diện mã (sinh ra):**
```ts
// parties/index.ts (công bố)
export type XetBenDat = "LA_DOI_TAC" | "GAN_DUOC" | "NOI_BO" | "KHONG_HUONG" | "KHONG_DUNG_DUOC" | "TO_CHUC_CHUA_LA_DOI_TAC";
/** Hồ sơ có sẵn này đứng tên đơn được không. `coQuyenNoiBo` = tài khoản gắn hồ sơ đang giữ quyền nội bộ (nơi gọi hỏi module staff). */
export async function xetBenDat(db: D1Database, partyId: string, coQuyenNoiBo: boolean, homNay: string): Promise<XetBenDat>;
/** Câu mở thêm vai LD_MUA_MOI cho hồ sơ cá nhân có sẵn (chưa chạy; để orders ghép vào lô). */
export function ganLoaiMuaMoiStatement(db: D1Database, partyId: string, from: string, actorId: string, at: string): D1PreparedStatement;
// newPersonStatements thêm tuỳ chọn: chỉ chèn hồ sơ khi CHƯA có hồ sơ cá nhân đang dùng nào mang số này (ADR-0098 Đ5)
newPersonStatements(db, input, actorId, at, opts?: { chiKhiChuaCoSo?: string }): { partyId: string; statements: D1PreparedStatement[] };
// orders/service.ts
export type ResolvedBooker =
  | { ok: true; write: BookerWrite; dungLai: boolean }
  | { ok: false; status: 400 | 409; code: "invalid_input" | "ben_dat_noi_bo" | "ben_dat_khong_huong" | "ben_dat_trung_so"; message: string; trung?: { partyId: string; ten: string }[] }
  | { ok: "khong_gan"; message: string };          // chỉ cho người không có party.view: nháp lưu không bên đặt
export async function resolveBooker(db: D1Database, booker: BookerInput, ai: { staffId: string; xemHoSo: boolean }, now: Date, current?: { id: string | null; name: string | null }): Promise<ResolvedBooker>;
// contracts.ts — OrderResponse (lập, lưu) thêm
bookerReused?: true;                     // ADR-0098 Đ3
benDatChuaGan?: string;                  // câu chung khi nháp lưu không bên đặt
// audit-actions.ts
party_partner_type_added_on_order: "Thêm đối tác khi lập đơn"
```
Bảng luật của `resolveBooker` (sau khi tra `hoSoCaNhanKhop` theo số đã chuẩn hoá): đúng bảy dòng của mục A3 trong bản thiết kế. Vai của hồ sơ mới là `LOAI_NGUOI_MUA_MOI`, không còn `CUSTOMER`. Nhật ký: `party_created` như cũ; thêm `party_partner_type_added_on_order` (chi tiết: mã loại, không tên, không số) khi gắn loại cho hồ sơ có sẵn. Tài khoản Đối tác không bao giờ đi nhánh tạo hay gắn.

- [ ] **Bước 1: bài kiểm đỏ** (`ben-dat-bao-dam.test.ts`, khung thử; Bán hàng `A` có `party.view`, Thực tập `T` không):
  - (a) `A` lập đơn với `newBooker { fullName: "Chị Lan", phone: "0905 000 111" }`, số chưa có: 201; có một hồ sơ cá nhân mới, số chính `0905000111`, đúng một vai mở `LD_MUA_MOI`, không có vai `CUSTOMER`; `GET /api/orders/:id` có `bookerLaDoiTac === true`.
  - (b) Gõ lại đúng số đó ở đơn sau (kể cả dạng `+84 905 000 111`): 201, `bookerPartyId` là hồ sơ cũ, không sinh hồ sơ thứ hai.
  - (c) Số trùng đúng một hồ sơ chỉ mang vai `CUSTOMER` đang đứng tên một đơn đã xác nhận (dấu 0): 201; hồ sơ có thêm vai `LD_MUA_MOI`; nhật ký có `party_partner_type_added_on_order`; đơn cũ: biên nhận vẫn mẫu `noi_bo`, phiếu công nợ vẫn 409.
  - (d) Chọn hồ sơ của một nhân viên (vai nội bộ; và ca tài khoản giữ quyền Bán hàng mà hồ sơ không có vai nội bộ): 409 `ben_dat_noi_bo`, câu «Hồ sơ này là nhân viên Tour Đảo nên không đứng tên đơn được. Chọn đối tác khác.»; không dòng nào được ghi.
  - (e) Hồ sơ mang `DRIVER_EXTERNAL`, hoặc mang một loại đối tác đã tắt: 409 `ben_dat_khong_huong`, câu «Hồ sơ này chưa được hưởng hoa hồng. Nhờ Quản trị gắn loại đối tác ở Danh bạ.»; hồ sơ không có thêm vai nào.
  - (f) Hai hồ sơ cùng số: `A` nhận 409 `ben_dat_trung_so` kèm `trung` (hai phần tử, chỉ `partyId` và `ten`); gửi lại với `bookerPartyId` một trong hai ⇒ đi tiếp theo (b) hoặc (c).
  - (g) Hai lệnh lập đơn cùng số mới chạy `Promise.all`: cả hai 201, đúng một hồ sơ mang số đó, hai đơn cùng `bookerPartyId`.
  - (h) `T` gõ số trùng đúng một hồ sơ dùng được: 201, thân có `bookerReused === true`, không có `bookerPartyId`, `bookerName`; `GET /api/orders/:id` bằng `T` cũng không có hai trường đó; lịch sử đơn `T` thấy không chứa tên hồ sơ cũ. `T` gõ số trùng hồ sơ nhân viên, hoặc trùng hai hồ sơ: 201, đơn nháp `booker_party_id` rỗng, thân có `benDatChuaGan === "Chưa gắn được đối tác cho số này. Văn phòng sẽ gắn."`.
  - (i) Tổ chức chưa là đối tác: 400 với câu đang có. Hồ sơ đã ngưng: 400 với câu đang có.
  - (k) Tài khoản Đối tác lập đơn: bên đặt vẫn bị ép theo tư cách, không có hồ sơ nào được tạo hay gắn loại.
- [ ] **Bước 2: chạy:** ĐỎ. **Bước 3:** viết `xetBenDat`, `ganLoaiMuaMoiStatement`, tuỳ chọn `chiKhiChuaCoSo` (chỉ câu chèn `pty_party` mang cổng; các câu sau hỏng khoá ngoại làm cả lô lui; `orders` bắt lỗi đó, chạy lại `resolveBooker` MỘT lần), viết lại `resolveBooker`, sửa ba nơi gọi, DTO theo Đ3b thu hẹp.
- [ ] **Bước 4: chạy** `node --test src/modules/orders/ben-dat-bao-dam.test.ts src/nhap-tay-guard.test.ts src/modules/parties/*.test.ts src/architecture.test.ts && npm run typecheck`. Bài cũ nào đỏ vì `newBooker` nay sinh đối tác thì ghi tên vào sổ điều phối, sửa ở Task 5.
- [ ] **Bước 5: lưu** `git commit -m "Lập đơn: bảo đảm bên đặt là đối tác, tra trùng theo số trước khi tạo hồ sơ (ADR-<số> Đ2, Đ6; ADR-0098)"`.

### Task 4: hồ sơ nhận số điện thoại nước ngoài (A4)

**Tệp:** sửa `src/shared/phone.ts`, `src/shared/phone.test.ts`, `src/shared/booker.ts` (`parseBooker`), `src/modules/parties/rules.ts` (`validateContact`), `src/modules/parties/index.ts` (`/api/parties/lookup`), `src/shared/phan-doi-tac-hien-thi.ts` (`soTimDoiTac`).

**Giao diện mã (sinh ra):**
```ts
// src/shared/phone.ts — normalizePhone (chỉ số Việt Nam) GIỮ NGUYÊN cho số đăng nhập
/** Số của HỒ SƠ: số Việt Nam ⇒ "0xxxxxxxxx"; số nước ngoài ⇒ "+<mã nước><số>" (mã nước khác 84; tổng 8–15 chữ số; nhận tiền tố "+" hoặc "00"); còn lại null. */
export function chuanHoaSoHoSo(input: string): string | null;
export const CAU_SO_HO_SO_SAI = "Số điện thoại không hợp lệ (số Việt Nam 10 số, hoặc số nước ngoài dạng +mã nước).";
```

- [ ] **Bước 1: bài kiểm đỏ** (`phone.test.ts`): `chuanHoaSoHoSo("0905 000 111") === "0905000111"`; `("+84905000111")` và `("84905000111")` cùng ra `"0905000111"`; `("+61 412 345 678") === "+61412345678"`; `("0061412345678") === "+61412345678"`; `("+1 (415) 555-2671") === "+14155552671"`; `("+61 41")`, `("+1234567890123456")`, `("abc")`, `("")` ⇒ `null`; `("+84 12")` ⇒ `null` (mã 84 phải là số Việt Nam hợp lệ). Khung thử: lập đơn với `newBooker { fullName: "John", phone: "+61 412 345 678" }` ⇒ 201, hồ sơ có số chính `+61412345678`; lập lại với `0061 412 345 678` ⇒ dùng lại hồ sơ đó; thêm liên hệ số nước ngoài ở Danh bạ ⇒ được; `GET /api/parties/lookup?phone=+61412345678` ⇒ ra hồ sơ John; số đăng nhập của tài khoản vẫn từ chối số nước ngoài.
- [ ] **Bước 2: chạy:** ĐỎ. **Bước 3:** viết hàm; bốn nơi của hồ sơ đổi sang `chuanHoaSoHoSo` và `CAU_SO_HO_SO_SAI`. Không đổi nơi nào khác trong 19 tệp đang dùng `normalizePhone`.
- [ ] **Bước 4: chạy** `node --test src/shared/phone.test.ts src/shared/booker.test.ts src/modules/parties/*.test.ts src/modules/pricing/tim-doi-tac-theo-so.test.ts src/modules/orders/ben-dat-bao-dam.test.ts && npm run typecheck`. Mong: xanh.
- [ ] **Bước 5: lưu** `git commit -m "Hồ sơ nhận số điện thoại nước ngoài (ADR-<số> Đ5)"`.

### Task 5: chuyển bộ thử sang «mọi đơn có đối tác»

**Tệp:** sửa `tests/e2e/lib.mjs` (`orderInput`, hàm mới), `tests/e2e/run.mjs` hoặc nơi gieo dữ liệu thử, `tests/audit/harness.mjs`, `scripts/giao-dien/moi-truong.mjs`, `scripts/dev-iphone.mjs` nếu có gieo đơn; các bài và kịch bản bị ảnh hưởng. Làm TRƯỚC Task 6 để lúc bật luật chặn, bộ thử đã sẵn.

**Giao diện mã (sinh ra, trong `tests/e2e/lib.mjs`; `tests/audit/harness.mjs` có bản tương ứng):**
```js
/** Gieo một lần cho cơ sở dữ liệu thử: một cấp, gán cho loại LD_MUA_MOI, mức 0 % «mọi dịch vụ». */
export async function gieoCapNguoiMuaMoi();
/** Mặc định mới: đơn có bên đặt là người mua mới (số ngẫu nhiên mỗi lần gọi). `extra.bookerPartyId` hoặc `extra.newBooker` ghi đè. */
export const orderInput = (extra = {}) => ({ customerName: "Nguyễn Văn A", customerPhone: "0901 234 567", newBooker: { fullName: "Nguyễn Văn A", phone: randomPhone() }, services: [catalogService()], ...extra });
/** «Đơn khách lẻ kiểu cũ» đã xác nhận (như đơn xác nhận trước bản 3): lập nháp qua route, gỡ bên đặt và xác nhận bằng SQL với hai dấu 0, rồi Kế toán «Chụp bù». Trả id đơn. */
export async function donKhachLeCu(phienLap, phienKeToan, extra = {});
```

- [ ] **Bước 1:** viết ba hàm trên và bản tương ứng cho khung thử; `gieoCapNguoiMuaMoi` chạy trong bước dựng cơ sở dữ liệu thử của e2e và của khung thử.
- [ ] **Bước 2: phân loại.** Chạy `TMPDIR=$(mktemp -d) npm test` và `npm run test:e2e` MỘT lần (lần chạy dài thứ nhất của bản), ghi mọi bài đỏ vào sổ điều phối theo ba nhóm: (A) hết đỏ nhờ mặc định mới; (B) khẳng định hành vi chỉ còn ở đơn cũ ⇒ đổi sang `donKhachLeCu`, không đổi kỳ vọng; (C) khẳng định hành vi của đơn mới nay đã khác theo mục 4 của bản thiết kế (chỉ tiền mặt, không QR, vé theo cổng tiền, giảm giá không vượt hoa hồng) ⇒ sửa kỳ vọng, mỗi bài một dòng lý do. Kiểm kê 7/12 đếm tối thiểu: 66 kịch bản e2e dùng `orderInput`, 50 tệp bài xác nhận đơn không bên đặt.
- [ ] **Bước 3: điều kiện dừng:** nhóm (C) quá 25 tệp, hoặc có bài không xếp được vào ba nhóm ⇒ DỪNG, báo phiên điều phối kèm bảng.
- [ ] **Bước 4:** sửa theo bảng; chạy lại RIÊNG từng tệp đã sửa (`node --test <tệp>`, `node tests/e2e/run.mjs -- <tên>`), không chạy lại cả bộ.
- [ ] **Bước 5: lưu** `git commit -m "Bộ thử: mặc định đơn có bên đặt người mua mới; hàm dựng đơn khách lẻ kiểu cũ"` (thân ghi lý do sửa `tests/e2e/lib.mjs`).

### Task 6: luật «phải có đối tác» ở lệnh lưu, ba cửa xác nhận, «Đổi khách»

**Tệp:** sửa `src/modules/orders/index.ts` (`POST /api/orders`, `PUT /api/orders/:id`, `PUT /api/orders/:id/booker`), `src/modules/orders/rules.ts` (`validateBookerChange`), `src/modules/orders/xac-nhan-chung.ts` (`kiemCongXacNhan`), `src/modules/orders/xac-nhan-route.ts`, `src/modules/orders/chang-hanh-khach-repo.ts` (`ORDER_CONFIRM` thêm vế), `src/modules/orders/repository.ts` (`BOOKER_VALUE`, `changeBooker`); bài `src/modules/orders/phai-co-doi-tac.test.ts` (mới).

**Giao diện mã (sinh ra):**
```ts
// xac-nhan-chung.ts — gọi trong kiemCongXacNhan, ĐỨNG SAU congDoiTacChuaCoVaiTro
export const CAU_LUU_THIEU_DOI_TAC = "Chọn đối tác cho đơn.";
export const CAU_XAC_NHAN_THIEU_DOI_TAC = "Đơn chưa có đối tác. Chọn đối tác rồi xác nhận.";
export async function congPhaiCoDoiTac(db: D1Database, don: { bookerPartyId: string | null }): Promise<Response | null>;   // 409 `don_chua_co_doi_tac` | 409 `ben_dat_khong_huong`
```
`ORDER_CONFIRM` thêm vế `AND ${benDatLaDoiTacSql("orders.booker_party_id")}` và ghi `booker_partner_snapshot = 1`.

- [ ] **Bước 1: bài kiểm đỏ** (khung thử):
  - (a) Bán hàng `POST /api/orders` không có bên đặt: 400, câu `CAU_LUU_THIEU_DOI_TAC`; `PUT /api/orders/:id` thân không có khoá bên đặt trên một nháp cũ `booker_party_id` rỗng: 400 cùng câu; trên nháp đã có bên đặt: giữ bên đặt, 200.
  - (b) Xác nhận một nháp không bên đặt qua `/status`, `quyet-dinh`, `gui-don`: cả ba 409 `don_chua_co_doi_tac`, câu `CAU_XAC_NHAN_THIEU_DOI_TAC`; `gui-don` không mở yêu cầu nào (cả nhánh A). Chạy thẳng câu `ORDER_CONFIRM` cho nháp đó: `changes === 0`.
  - (c) Nháp có bên đặt vừa bị gỡ loại đối tác: ba cửa 409 `ben_dat_khong_huong`.
  - (d) Đơn của tài khoản Đối tác chưa có vai trò: lưu nháp 201 như hôm nay; `gui-don` vẫn 409 `doi_tac_chua_co_vai_tro` (không bị mã mới che).
  - (e) «Đổi khách» với `bookerPartyId: null`: 400, câu `CAU_LUU_THIEU_DOI_TAC`; sang hồ sơ đã ngưng: lỗi rõ, đơn KHÔNG bị ghi bên đặt rỗng; sang công ty chủ: 409 `ben_dat_khong_huong`.
  - (f) Nháp có bên đặt bị gộp sang một hồ sơ cá nhân thường: xác nhận 409 `ben_dat_khong_huong`; mở «Đổi khách», chọn lại đối tác: xác nhận được.
  - (g) Đơn hợp lệ xác nhận qua ba cửa: `booker_partner_snapshot = 1`, `partner_cash_only = 1`.
- [ ] **Bước 2: chạy:** ĐỎ. **Bước 3:** sửa mã. Luật 400 lúc lưu chỉ áp khi người gọi không giữ quyền Đối tác; hai ngoại lệ «nháp không bên đặt» chỉ đến từ kết quả `khong_gan` của `resolveBooker`.
- [ ] **Bước 4: chạy** `node --test src/modules/orders/phai-co-doi-tac.test.ts src/modules/orders/ben-dat-bao-dam.test.ts src/modules/orders/soan-xac-nhan.test.ts src/dat-coc-noi-goi.test.ts src/nhap-tay-guard.test.ts && npm run typecheck`. Mong: xanh.
- [ ] **Bước 5: lưu** `git commit -m "Đơn mới phải có đối tác: lệnh lưu, ba cửa xác nhận, «Đổi khách», câu xác nhận (ADR-<số> Đ3)"`.

### Task 7: giao diện một ô «Đối tác» (lát B)

**Tệp:** tạo `src/shared/o-doi-tac.ts`, `src/shared/o-doi-tac.test.ts`, `web/o-doi-tac.ts`; sửa `src/modules/pricing/index.ts` và `repository.ts` (`GET /api/pricing/nguoi-huong`), `src/shared/contracts.ts` (`NguoiHuongTimResponse`), `web/order-form.ts`, `web/booker-sheet.ts`, `public/order-form.html`, `src/shared/booker.ts` (bỏ `NO_BOOKER_TEXT`, `NO_BOOKER_VALUE`), `src/shared/phan-doi-tac-hien-thi.ts`, `src/shared/bang-tham-chieu-viec.ts`; xoá `web/dat-qua-doi-tac.ts`, `web/booker-picker.ts`, `web/canh-bao-doi-tac.ts` khi không còn nơi dùng.

**Giao diện mã (sinh ra):**
```ts
// contracts.ts
export interface NguoiHuongTimResponse { ketQua: { partyId: string; ten: string; loai: "PERSON" | "ORGANIZATION" }[]; sapThanhDoiTac: { partyId: string; ten: string }[] }   // sapThanhDoiTac: chỉ khi người gọi có party.view và đang tìm theo số
// src/shared/o-doi-tac.ts
export const NHAN_THEM_DOI_TAC = "＋ Thêm đối tác mới";
export const NHAN_DIEN_LAI = "Điền lại theo đối tác";
export const CHU_SAP_THANH_DOI_TAC = "sẽ thành đối tác khi lưu";
export interface OKhach { giaTri: string; tuDien: boolean }              // tuDien: giá trị hiện tại do máy điền
/** Chọn đối tác xong: ô trống hoặc đang mang giá trị tự điền thì nhận giá trị mới; ô đã sửa tay giữ nguyên. `so` null = không điền ô số. */
export function tuDienKhach(truoc: { ten: OKhach; so: OKhach }, doiTac: { ten: string; so: string | null }): { ten: OKhach; so: OKhach; hienDienLai: boolean };
export function dienLaiKhach(doiTac: { ten: string; so: string | null }): { ten: OKhach; so: OKhach };
```

- [ ] **Bước 1: bài kiểm đỏ.** `o-doi-tac.test.ts`: ô trống ⇒ nhận tên và số, `hienDienLai === false`; ô tên đã sửa tay thành «Anh Nam» rồi đổi đối tác ⇒ tên vẫn «Anh Nam», số nhận số mới, `hienDienLai === true`; đối tác không có số (`so: null`) ⇒ chỉ tên đổi, ô số giữ nguyên; `dienLaiKhach` ghi đè cả hai. Bài route của `nguoi-huong`: Bán hàng tìm theo số trùng một hồ sơ `CUSTOMER` ⇒ `sapThanhDoiTac` có đúng hồ sơ đó (chỉ `partyId`, `ten`); Thực tập tìm cùng số ⇒ `sapThanhDoiTac` rỗng và không tìm theo số; hồ sơ nhân viên không bao giờ nằm trong `sapThanhDoiTac`.
- [ ] **Bước 2: chạy:** ĐỎ. **Bước 3:** viết phần thuần và phần máy chủ.
- [ ] **Bước 4: màn Tạo đơn và bảng «Đổi khách»** dùng chung `web/o-doi-tac.ts`, theo đúng khung vẽ và sáu gạch đầu dòng của lát B: kết quả tìm gồm ba loại dòng; «Thêm đối tác mới» mở hai ô «Tên đối tác *», «Số điện thoại *» ngay trong khung, không ghi gì tới khi lưu; tự điền bằng `tuDienKhach` (người có `party.view` lấy tên và số chính qua `GET /api/parties/:id`, thiếu số thì dùng câu sẵn có «Đối tác này chưa có số điện thoại.» kèm lối mở Danh bạ; người không có `party.view` chỉ điền tên); nháp cũ chưa có đối tác: ô trống kèm câu `CAU_LUU_THIEU_DOI_TAC`. Bỏ công tắc «Đơn của», khung «Đúng, qua …», nút «Điền thông tin đối tác», dòng «Hồ sơ khách: chưa liên kết (không bắt buộc)». Giữ nút «Điền thông tin của tôi». Phản hồi `bookerReused` ⇒ hiện «Khách này đã có hồ sơ, hệ thống dùng lại.»; `benDatChuaGan` ⇒ hiện đúng câu đó; 409 `ben_dat_trung_so` ⇒ hiện danh sách `trung` để chọn. Dựng bằng `h()`, ô gõ 16px, dùng thành phần của khung gốc (công thức z41), không thêm luật bố cục mới.
- [ ] **Bước 5: bảng tham chiếu** (z34): gỡ mục «Điền thông tin đối tác», sửa `thatSuLam` và `manHinh` còn chữ «Qua đối tác»; khai hai chữ mới. Chạy `npm run tham-chieu`.
- [ ] **Bước 6: chạy** `npm run build:web && node --test src/shared/o-doi-tac.test.ts src/shared/phan-doi-tac-hien-thi.test.ts src/ben-dat-doi-tac-noi-day-giao-dien.test.ts src/modules/pricing/tim-doi-tac-theo-so.test.ts src/modules/pricing/o-dat-qua-noi-cong.test.ts src/bang-tham-chieu.test.ts src/goi-trang-nhe.test.ts && npm run typecheck`. Bài nào chỉ kiểm thành phần đã xoá thì xoá cùng lần lưu, ghi tên vào sổ điều phối.
- [ ] **Bước 7: lưu** `git commit -m "Màn Tạo đơn và «Đổi khách»: một ô «Đối tác», tự điền tên và số (ADR-<số>; lát B)"`.

### Task 8: canh mức và loại người mua mới (A5)

**Tệp:** sửa `scripts/audit-checks.mjs`, `src/audit-invariants.test.ts`, `src/modules/pricing/index.ts` (màn Cấp độ đại lý trả cờ nhắc; route tắt, xoá loại đối tác từ chối `LOAI_NGUOI_MUA_MOI`), `src/modules/parties/index.ts` (`vaiDangKyDuoc` bỏ mã này), `web/` của màn Cấp độ đại lý; `docs/SO-HANG-RAO.md`.

- [ ] **Bước 1: bài kiểm đỏ:** `R-ORD-BD1` (lỗi): đơn có `confirmed_at` từ mốc `R-ORD-BD1` mà `booker_partner_snapshot` khác 1 hoặc `booker_party_id` rỗng; `R-PTY-SDT1` (cảnh báo): hai hồ sơ cá nhân đang dùng, chưa gộp, cùng số chính; `R-PRC-MM1` (cảnh báo): loại `LD_MUA_MOI` chưa được gán cấp, hoặc cấp của nó không có mức phạm vi «mọi dịch vụ» đang hiệu lực. Mỗi luật một ca vi phạm và một ca sạch. Route: tắt loại `LD_MUA_MOI` ⇒ 409; đưa vào Thùng rác ⇒ 409; đổi tên ⇒ 200; danh sách vai mở đăng ký không chứa mã này; màn Cấp độ đại lý trả `nhacNguoiMuaMoi === true` khi `R-PRC-MM1` đang vi phạm.
- [ ] **Bước 2: chạy:** ĐỎ. **Bước 3:** viết; trước khi đặt mã, `grep -n "R-ORD-BD\|R-PTY-SDT\|R-PRC-MM" scripts/` để chắc chưa dùng. Màn hiện câu nhắc đã duyệt ở ADR. **Bước 4:** `node --test src/audit-invariants.test.ts src/modules/pricing/*.test.ts && npm run typecheck`: xanh.
- [ ] **Bước 5: lưu** `git commit -m "Kiểm dữ liệu và câu nhắc: loại người mua mới phải có cấp và mức; không tắt, không xoá được loại này"`.

### Task 9: e2e, kịch bản Chrome, tài liệu, nhật ký thay đổi

**Tệp:** tạo `tests/e2e/mot-loai-khach.mjs` (đăng ký ở `tests/e2e/danh-sach.mjs`, `thoi-gian.json`, `README.md`); kịch bản Chrome mới cho màn Tạo đơn và bảng «Đổi khách»; sáu kịch bản cũ bấm công tắc «Đơn của» ghi đầu tệp «thay bằng …» và sửa bảng `docs/KICH-BAN-CHROME.md`, không chạy lại; sửa `docs/SYSTEM-DESIGN.md` (§5, §6, §7), `docs/CHANGE-GUIDE.md` (a1, công thức về bên đặt), `docs/kernel-18.md` dòng 2, 5, 10, `docs/HANDOFF-N1.md` (runbook: bật bảo trì; một migration; NGAY SAU khi áp migration Kế toán gán cấp và đặt mức «mọi dịch vụ» cho loại «Khách lẻ»; rồi mới tắt bảo trì), nhật ký thay đổi, bài Hướng dẫn về lập đơn và «Đổi khách» (z32).

- [ ] **Bước 1: e2e** qua HTTP thật: sáu điều «Xong khi» của lát A với đúng các giá trị của bản thiết kế («Chị Lan, 0905 000 111»; «John, +61 412 345 678»), cộng ca đơn «khách lẻ» kiểu cũ (`donKhachLeCu`) mở ra y như cũ sau khi hồ sơ của nó thành đối tác.
- [ ] **Bước 2: kịch bản Chrome** (390 xanh rồi mới 1280): bốn điều «Xong khi» của lát B; khẳng định trên cả hai màn không còn chữ «Khách lẻ», «Qua đối tác» ở công tắc. Cần `AXE_JS`. Ảnh thật hai khổ để chủ duyệt.
- [ ] **Bước 3: tài liệu, nhật ký thay đổi.**
- [ ] **Bước 4: bộ kiểm dài, lần thứ hai và cũng là lần cuối của bản:** `TMPDIR=$(mktemp -d) npm test`, rồi `npm run test:e2e`.
- [ ] **Bước 5: lưu** `git commit -m "Mọi đơn có đối tác: e2e, kịch bản Chrome, tài liệu, nhật ký thay đổi"`.

### Task 10: kiểm độc lập, đánh giá giao diện, giao lệnh cho chủ

- [ ] **Bước 1:** giao `nguoi-kiem-doc-lap` (chỉ đọc) lần lưu cuối của Task 9, lát A và B, ADR, kế hoạch này, bảng phân loại của Task 5. Trần sửa cố ý, đúng năm phép: (1) bỏ vế đối tác khỏi `ORDER_CONFIRM` ⇒ ca (b) Task 6 đỏ ở phép chạy thẳng câu; (2) bốn nơi đọc bỏ `COALESCE` với dấu ⇒ ca (c) Task 2 đỏ; (3) migration gieo loại trước khi điền dấu ⇒ bài migration không bắt được: người kiểm phải tự dựng ca «hồ sơ `CUSTOMER` đã có `LD_MUA_MOI` trước khi điền» và báo kết quả; (4) bỏ cổng `chiKhiChuaCoSo` ⇒ ca (g) Task 3 đỏ; (5) trả `bookerName` cho Thực tập ⇒ ca (h) Task 3 đỏ. Người kiểm không chạy `npm test`, e2e.
- [ ] **Bước 2:** song song, `nguoi-danh-gia-giao-dien` chấm màn Tạo đơn và bảng «Đổi khách» ở 390 và 1280.
- [ ] **Bước 3:** lỗi Cao hoặc Trung thì sửa và chạy lại bài liên quan; lỗi Thấp vào Nợ.
- [ ] **Bước 4:** đưa chủ ảnh thật hai khổ để duyệt, rồi MỘT khối lệnh `npm run day-len`, kèm câu «cần triển khai, bật bảo trì trước; có một migration» và ba việc sau triển khai theo thứ tự: Kế toán gán cấp và đặt mức cho loại «Khách lẻ»; chủ chạy `node scripts/audit-invariants.mjs --db remote` (chỉ đọc) xem `R-PRC-MM1` đã hết; tắt bảo trì.

**Xong khi** (bản thiết kế): sáu điều của lát A và bốn điều của lát B có bằng chứng ở e2e, kịch bản Chrome và ảnh chủ đã duyệt; năm dòng «Trọng tâm soát» có bài kiểm xanh.

**Nợ ghi sẵn** (không chặn phát hành): ADR-0098 Đ7 (chặn tạo trùng ở Danh bạ) chưa làm; «người lập là tài khoản Đối tác thuần» vẫn đọc quyền hiện tại; chú thích ở `chang-hanh-khach-repo.ts` trỏ tới một bài kiểm không tồn tại (thay bằng bài mới của Task 1); nút «Điền thông tin của tôi» chép số đăng nhập (có từ trước).
