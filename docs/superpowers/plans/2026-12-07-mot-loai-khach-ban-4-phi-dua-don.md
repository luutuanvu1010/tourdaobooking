# Kế hoạch thi công bản 4: phí đưa đón sang phía đối tác (lát C)

> **Cho người thi công:** dùng `superpowers:subagent-driven-development` (khuyến nghị) hoặc `superpowers:executing-plans`, làm từng task theo thứ tự; bước dùng ô đánh dấu `- [ ]`. Trước khi bắt đầu, đọc lát C ở mục 12 và mục 8, 10, 16 của bản thiết kế, rồi mục «Ràng buộc chung» của bảng việc `docs/superpowers/plans/2026-12-07-mot-loai-khach-danh-sach-viec.md`. **Làm sau khi bản 3 đã vào bản chính** (mọi đơn mới đã có bên đặt để gánh phí). Bản kiểm kê mã của bản này lập ngày 7/12/2026 ở lần lưu `2a6a029c5`; ba bản trước đổi tệp nào dưới đây thì kiểm kê lại đúng chỗ đó ở Task 2.

**Mục tiêu:** với đơn xác nhận từ ngày phát hành bản này, phí đưa đón không còn nằm trong tạm tính, tổng cộng, phải thu, mã QR và mọi giấy gửi khách; phí là khoản bên đặt nợ Công ty, có dòng riêng trên sổ, và «Công nợ đại lý» về đúng 0 khi bên đặt nộp đủ. Đơn xác nhận trước ngày đó giữ nguyên cách cũ.

**Kiến trúc:** (1) Cột dấu `orders.transfer_fee_on_booker` quyết luật của từng đơn: `0` = luật cũ (phí trong tổng của khách), `NULL` hoặc `1` = luật mới. Với luật mới, chính cột `orders.subtotal` và `orders.total` không gồm phí, nên mọi nơi đọc tổng của đơn tự đúng; trigger khớp tạm tính lúc xác nhận được dựng lại để hiểu dấu này. (2) Sổ thêm một loại dòng `PHI_DUA_DON` (bên đặt nợ Công ty), ghi trong cùng lô với lệnh làm phí đổi; câu ghi do `billing` công bố, gốc lắp ráp tiêm vào lô của `orders`. (3) Công thức «Đã thu» của Công nợ đại lý tính thêm phần bên đặt đã nộp cho dòng phí.

**Công nghệ:** TypeScript (Cloudflare Worker, D1), `node --test`, esbuild; không thêm thư viện.

**Đặc tả:** `docs/superpowers/specs/2026-12-07-mot-loai-khach-doi-tac-design.md`, lát C.

**Xây trên lỗ đang hở: HC-5.19** (migration đổi trigger tiền, thêm cột) **và HC-4.2** (thêm một loại dòng sổ; không thêm đường điều chỉnh tay nào). Cần câu cho phép của chủ ở lượt duyệt ADR, ghi hai khoá `xay_tren_cho_phep_adr_<số>` vào `docs/quyen-hoan.json`. **Kernel 18:** dòng 6 (Chứng từ), 10 (Chính sách và bản chụp), 13 (Sổ); sửa tờ khai trong Task 8.

**Đối chiếu:** Oracle 1 và 3 (mỗi số tiền một hàm; luật luôn đúng nằm ở cả cơ sở dữ liệu: trigger khớp tạm tính), Oracle 2 (mỗi khoản nợ một dòng truy được về lệnh sinh ra nó), MWG T1 (giấy gửi khách và sổ với đối tác đọc cùng một nguồn). Chọn: đổi nghĩa cột tổng cho đơn mới thay vì để cột một nghĩa, màn hình một nghĩa.

## Ràng buộc riêng của bản 4

- **Một hàm phải thu:** vẫn `effectiveMoney(dichVu, discount, phi)`; với luật mới đối số `phi` là 0, lấy qua `phiTrongPhaiThu`. Bài `src/phai-thu-mot-ham.test.ts` giữ nguyên danh sách cho phép.
- **Đơn luật cũ không đổi một số nào:** tổng, biên nhận, `gross` của «Khách đã trả đủ», công tắc «Hiện riêng phí đưa đón trên biên nhận khách lẻ», công nợ. Ba ca sổ vàng SV-PD-25, 26, 29 giữ đáp án, gắn nhãn «luật cũ».
- **Giữ:** giảm giá không trừ vào phí; hoa hồng không tính trên phí; mức giảm phí theo cấp; chương trình miễn phí; «Đổi phí»; phí vẫn là dòng `order_item` loại `TRANSFER_FEE`, vẫn chụp lúc xác nhận.
- **Cổng Trả sau không đo thấp đi:** số đo của đơn đang xét vẫn là tiền dịch vụ sau giảm CỘNG phí (C4); vì tổng của đơn nay không gồm phí nên mọi nơi gọi cổng phải cộng phí tường minh.
- **Dòng sổ chỉ-thêm, số dương:** không có dòng âm; bù trừ bằng dòng cùng loại ngược chiều. Phí về 0 thì chỉ ghi dòng bù, không ghi dòng 0.
- **`orders` không import `billing`:** câu sổ đi qua `ctx` do gốc lắp ráp tiêm, theo khuôn `cauDatCocKhiXacNhan` → `ctx.cauCocKhiXacNhan`.
- **Sổ vàng:** AI không tự xác nhận ca; đáp án mới chỉ có hiệu lực khi chủ đã xem (Hiến chương 5.17, `golden/README.md`).
- **Mỗi chỗ đọc `order_item` mới phải khai loại** ở `src/doc-dong-tien-phi-don.test.ts`.
- **Bảo trì bật trong lúc áp migration và triển khai** (migration viết lại tổng của đơn nháp; mã cũ lưu nháp sẽ ghi lại tổng gồm phí).

## Trọng tâm soát

1. **Phí lớn hơn hoa hồng** (người mua mới, hoa hồng 0): khoản nộp bằng đúng công nợ không bị sổ chặn, nộp xong công nợ về 0. Task 5 ca 3, Task 8 e2e.
2. **Đổi bên đặt của đơn đã xác nhận, và gộp hồ sơ**: dòng phí phải theo bên đặt mới; bên đặt cũ không còn nợ phí. Task 4 ca (d); gộp hồ sơ: Task 4 bước 6.
3. **Sửa số khách nhiều lần, rồi huỷ đơn**: tổng ròng các dòng phí trên sổ luôn bằng phí hiện hành; sau huỷ bằng 0. Task 4 ca (b), (c).
4. **Đơn nháp lập trước ngày phát hành, xác nhận sau** (tổng đang lưu còn gồm phí): xác nhận xong tổng không gồm phí, dấu là 1, có dòng phí trên sổ. Task 3 ca (e).
5. **Tháng đã khoá sổ, hoặc phí chưa tới ngày bắt đầu áp, hoặc đơn không đưa đón**: lô xác nhận không sinh phiếu phí rỗng và không vì phiếu phí mà hỏng lệnh xác nhận của đơn không có phí. Task 4 ca (e).

## Người lập kế hoạch quyết

- **Tên:** cột `orders.transfer_fee_on_booker`; loại dòng sổ và loại phiếu cùng mã `PHI_DUA_DON`, tên hiển thị «Phí đưa đón».
- **Nghĩa của dấu:** `0` = luật cũ, điền cho mọi đơn đã rời nháp lúc chạy migration; `NULL` = đơn chưa từng xác nhận; `1` = câu xác nhận ghi. Luật mới ⟺ dấu khác 0. Không dùng mốc ngày.
- **Đổi nghĩa cột tổng thay vì chỉ đổi lúc hiển thị:** lý do ở mục Kiến trúc. Hệ quả: dựng lại trigger `orders_confirm_subtotal_matches`, sửa bất biến R-ORD-15, viết lại tổng của mọi đơn nháp trong migration.
- **Sửa số khách, huỷ, đổi bên đặt ghi dòng chênh lệch**, không đảo từng dòng gốc: tăng phí ⇒ dòng bên đặt → Công ty đúng phần tăng; giảm ⇒ dòng Công ty → bên đặt đúng phần giảm; huỷ ⇒ bù về 0; đổi bên đặt ⇒ bù hết cho bên cũ, ghi đủ cho bên mới. Bất biến đo tổng ròng.
- **Dòng phí không tính là «tiền khách bên đặt đang giữ»:** mọi nơi tính số bên đặt đang giữ hộ phải bỏ loại `PHI_DUA_DON` như đang bỏ ba loại dòng thương mại.
- **Sổ vàng:** giữ ba ca cũ làm ca «luật cũ», thêm bản «luật mới» của chính ba ca đó và bốn ca của lát C. Bản thiết kế viết «viết lại»; giữ ca cũ vì đơn cũ vẫn chạy luật cũ.
- **Khối hoa hồng thêm dòng «Phí đưa đón» và dòng tổng cho MỌI đơn đối tác**, cả luật cũ, vì phiếu công nợ của đơn cũ vốn đã gồm phí.
- **Bất biến «dòng phí trên sổ = phí hiện hành»** đặt ở `scripts/audit-thuong-mai.mjs` (đường kiểm có dùng hàm TypeScript), vì phí theo khách tính lại lúc đọc, câu SQL thuần không tính được.

---

### Task 0: ADR của bản 4, trang ghép, câu cho phép (cổng)

**Tệp:** tạo `docs/adr/ADR-<số kế tiếp>-phi-dua-don-chi-doi-tac-tra-cong-ty.md` và trang ghép theo `docs/adr/README.md` (bắt buộc: bảng dùng chung `bil_debt_line` nhận thêm một loại dữ liệu); sửa `docs/adr/README.md`, `docs/quyen-hoan.json`. Việc của phiên điều phối.

- [ ] **Bước 1: soạn ADR** gồm: Đ1 luật mới theo dấu của đơn (danh sách «không nằm trong» và «nằm trong» của C1); Đ2 loại dòng sổ `PHI_DUA_DON`, bốn sự kiện sinh dòng (xác nhận, sửa số khách, huỷ, đổi bên đặt); Đ3 công thức mới của «Đã thu»; Đ4 đơn cũ giữ luật cũ, công tắc biên nhận chỉ còn tác dụng với đơn cũ; Đ5 Trả sau đo không thấp đi; Đ6 «Hoàn thành» bị giữ khi bên đặt còn nợ phí của đơn (hành vi sẵn có của trigger `bil_posting_completed_settled`, nêu để chủ biết). Bảng văn bản bị sửa lấy từ mục 10 của bản thiết kế (ADR-0079, 0109, 0147 Đ3, 0168 Đ2, 0182 Đ1, 0203 ĐB3, 0218 Đ3). Đoạn Đối chiếu, Hoàn tác (phát hành lại bản trước KHÔNG trả được tổng của đơn đã xác nhận theo luật mới: cửa một chiều với các đơn đó; nêu rõ).
- [ ] **Bước 2: bảng bảy ca sổ vàng** (bốn ca của lát C, ba ca «luật mới» của SV-PD-25, 26, 29) đặt trong ADR để chủ xem con số.
- [ ] **Bước 3: trình chủ một lượt:** duyệt ADR, xác nhận bảy ca, hai câu cho phép (HC-5.19, HC-4.2). Ghi khoá vào `docs/quyen-hoan.json`.
- [ ] **Bước 4: lưu** `git commit -m "ADR-<số>: phí đưa đón chỉ đối tác trả Công ty (đề xuất, kèm trang ghép)"`.

### Task 1: sổ vàng (đỏ trước)

**Tệp:** sửa `golden/phi-dua-don.json`, `golden/README.md`; bài `src/so-vang-phi-don.test.ts`, `src/phi-don-doc-tien.test.ts`.

- [ ] **Bước 1:** ba ca SV-PD-25, 26, 29 thêm trường `luat: "cu"`; không đổi đáp án.
- [ ] **Bước 2:** thêm bảy ca `luat: "moi"`, `xac_nhan` theo đúng lời chủ ở Task 0:
  - SV-PD-40 (ca 1 của lát C): dịch vụ 1.000.000, hoa hồng 100.000, phí 50.000 ⇒ `tong_don 1000000`, `phai_thu_khach 1000000`, `tong_cong_no_dai_ly 950000`; khách trả đối tác 1.000.000, đối tác nộp 950.000 ⇒ `cong_no_con_lai 0`, sau «Khách đã trả đủ» `so_du_so 0`.
  - SV-PD-41 (ca 2): cùng đơn, khách trả hướng dẫn viên 1.000.000 tiền mặt ⇒ `cong_no_con_lai -50000`, sau «Khách đã trả đủ» `so_du_so -50000`.
  - SV-PD-42 (ca 3): hoa hồng 0, phí 50.000; khách trả đối tác 1.000.000, đối tác nộp 1.050.000 ⇒ `tong_cong_no_dai_ly 1050000`, khoản nộp được nhận, `cong_no_con_lai 0`, `so_du_so 0`.
  - SV-PD-43 (ca 4): hoa hồng 100.000, không đưa đón, nộp 900.000 ⇒ mọi số như hôm nay.
  - SV-PD-25m: như SV-PD-25 ⇒ `tong_don 1200000`, `tong_cong_no_dai_ly 1240000`.
  - SV-PD-26m, SV-PD-29m: như 26, 29 nhưng đơn có bên đặt là đối tác hoa hồng 0 ⇒ `tong_don` 1.000.000 và 900.000; phần Tour Đảo trên biên nhận không còn 140.000 phí; `tong_cong_no_dai_ly` 1.140.000 và 1.040.000.
- [ ] **Bước 3:** bài sổ vàng đọc trường `luat` và chạy ca mới qua đường tính của luật mới. Chạy `node --test src/so-vang-phi-don.test.ts`: ca cũ xanh, bảy ca mới ĐỎ.
- [ ] **Bước 4: lưu** `git commit -m "Sổ vàng phí đưa đón: bảy ca luật mới (chủ xác nhận <ngày>), ba ca cũ gắn nhãn luật cũ"`.

### Task 2: migration và luật thuần nền

**Tệp:** tạo `migrations/<số kế tiếp>_phi_don_ben_dat_tra.sql`, `src/shared/phi-ben-dat.ts`, `src/shared/phi-ben-dat.test.ts`, `src/migrations-phi-ben-dat.test.ts`; sửa `docs/data-dictionary.json` (mục `orders`, hai bảng tra `bil_*`, view mới) rồi `npm run dict`; `src/migrations-orders-da-giao.test.ts` (NT-R6 thêm cột).

**Giao diện mã (sinh ra):**
```ts
// src/shared/phi-ben-dat.ts
/** Dấu `orders.transfer_fee_on_booker`: 0 = luật cũ; null (chưa từng xác nhận) hoặc 1 = phí do bên đặt trả Công ty. */
export const phiThuocBenDat = (dau: number | null): boolean => dau !== 0;
/** Phần phí nằm TRONG phải thu của khách: đối số thứ ba của `effectiveMoney`. */
export const phiTrongPhaiThu = (dau: number | null, phi: number): number => (phiThuocBenDat(dau) ? 0 : phi);
```
Migration, đúng thứ tự (khuôn `0187`, `0184`):
1. `ALTER TABLE orders ADD COLUMN transfer_fee_on_booker INTEGER CHECK (transfer_fee_on_booker IS NULL OR transfer_fee_on_booker IN (0, 1));`
2. `DROP TRIGGER orders_delivered_lock;` rồi `UPDATE orders SET transfer_fee_on_booker = 0 WHERE status <> 'draft';`
3. Đơn nháp: trừ tổng dòng `TRANSFER_FEE` khỏi `subtotal`, `total`, `remaining_amount` (chỉ đơn `status = 'draft'` có dòng phí).
4. `CREATE TRIGGER orders_transfer_fee_on_booker_guard`: `NULL → 1` chỉ trong câu `draft → confirmed`; không đổi giá trị đã có; không về `NULL`.
5. Dựng lại `orders_delivered_lock` với danh sách cột của bản mới nhất CỘNG cột mới.
6. `DROP` rồi `CREATE TRIGGER orders_confirm_subtotal_matches`: vế tổng thành `(SELECT COALESCE(SUM(i.line_total), 0) FROM order_item i WHERE i.order_id = NEW.id AND (NEW.transfer_fee_on_booker = 0 OR i.line_kind = 'SERVICE'))`.
7. `INSERT INTO bil_debt_kind` và `bil_posting_kind` dòng `PHI_DUA_DON` («Phí đưa đón»); dựng lại `bil_posting_order_required` thêm `PHI_DUA_DON` vào danh sách phiếu phải có đơn.
8. `CREATE VIEW v_ord_phi_ben_dat AS SELECT id, transfer_fee_on_booker FROM orders;` (cho `billing` đọc).

- [ ] **Bước 1: bài kiểm đỏ.** `phi-ben-dat.test.ts`: `phiThuocBenDat(0) === false`, `(null) === true`, `(1) === true`; `phiTrongPhaiThu(0, 50_000) === 50_000`, `(1, 50_000) === 0`, `(null, 50_000) === 0`. `migrations-phi-ben-dat.test.ts` (gieo dữ liệu ở migration liền trước rồi áp migration này): đơn đã xác nhận và đơn đã huỷ có dấu 0, tổng không đổi; đơn nháp có phí 50.000, tổng 1.050.000 ⇒ sau migration dấu `NULL`, `subtotal = total = 1_000_000`; `UPDATE orders SET transfer_fee_on_booker = 1` trên đơn nháp không đổi trạng thái ⇒ lỗi của trigger gác; câu xác nhận ghi dấu 1 với `subtotal` bằng tổng dòng dịch vụ ⇒ qua; cùng câu với `subtotal` còn gồm phí ⇒ `order_subtotal_mismatch`; chèn phiếu `PHI_DUA_DON` không có đơn ⇒ bị chặn.
- [ ] **Bước 2: chạy** hai bài trên: ĐỎ.
- [ ] **Bước 3: viết migration, tệp thuần, từ điển dữ liệu.** Số migration: số lớn nhất của `migrations/` trên mọi nhánh chưa nhập cộng 1.
- [ ] **Bước 4: chạy** `node --test src/shared/phi-ben-dat.test.ts src/migrations-phi-ben-dat.test.ts src/migrations-orders-da-giao.test.ts src/modules/orders/migration.test.ts src/architecture.test.ts && npm run dict && npm run typecheck`. Mong: xanh.
- [ ] **Bước 5: lưu** `git commit -m "Phí đưa đón bên đặt trả: dấu theo đơn, trigger khớp tạm tính theo dấu, loại dòng sổ PHI_DUA_DON (ADR-<số> Đ1, Đ2)"`.

### Task 3: tiền của đơn (module `orders`)

**Tệp:** sửa `src/modules/orders/service.ts` (`congPhiVaoDon`, `chuanBiPhiDonXacNhan`), `src/modules/orders/chang-hanh-khach-repo.ts` (`ORDER_CONFIRM` ghi `transfer_fee_on_booker = 1`), `src/modules/orders/repository.ts` (DTO danh sách và chi tiết, `computeEffectiveMoney`, `cauTienXacNhanPhi`, câu tiền của nháp sau phí), `src/modules/orders/money-adjustment.ts` (`applyAdjustmentToOrder`, `planMoneyEdit`, `tienHieuLuc`), `src/modules/orders/hoan-tat.ts` (`phaiThuCua`), `src/modules/orders/index.ts` (lập đơn, lưu nháp, sửa chặng nháp, đổi bên đặt nháp, cổng Trả sau «sửa tăng»), `src/modules/orders/xac-nhan-chung.ts`, `src/modules/orders/tra-sau-cong.ts`, `src/modules/orders/thuong-mai.ts` (`PhanThuongMai`), `src/shared/contracts.ts`.

**Giao diện mã:**
- Dùng: `phiThuocBenDat`, `phiTrongPhaiThu` (Task 2).
- Sinh ra:
  ```ts
  // contracts.ts — OrderDto và OrderDetailDto thêm
  phiBenDatTra: boolean;                 // = phiThuocBenDat(dấu của đơn)
  // service.ts — PhiDonXacNhan: subtotalMoi, totalMoi KHÔNG gồm phí; thêm
  tongGomPhi: number;                    // totalMoi + Σ phí tìm được: số đo cho cổng Trả sau
  // thuong-mai.ts — PhanThuongMai thêm
  phiTrongPhaiThu: number;               // = phiTrongPhaiThu(dấu, phiDon): phần phí billing cộng vào gross
  ```
- Luật: `congPhiVaoDon` thôi cộng phí (mọi đơn nháp là luật mới); lệnh lập đơn và lưu nháp truyền `tổng + phí` cho cổng Trả sau, truyền `tổng` (không phí) cho trần lời khai đặt cọc. Mọi lời gọi `effectiveMoney` đổi đối số thứ ba thành `phiTrongPhaiThu(dấu, phí)`. Với đơn luật mới, `subtotal_before` và `subtotal_after` của `order_money_adjustment` là tổng dòng dịch vụ (khớp R-ORD-6a, 6b).

- [ ] **Bước 1: bài kiểm đỏ** (khung thử có cơ sở dữ liệu; thêm vào `src/phi-don-doc-tien.test.ts` và `src/modules/orders/phi-don-xac-nhan.test.ts`), đơn dịch vụ 1.000.000, một lượt đón 2 khách × 25.000, phí đang áp:
  - (a) Lập đơn: `GET /api/orders/:id` ra `subtotal === 1_000_000`, `total === 1_000_000`, `phiBenDatTra === true`, `phiDuaDon.tong === 50_000`; trong cơ sở dữ liệu `orders.total = 1_000_000`.
  - (b) Xác nhận qua cả ba cửa (`/status`, `quyet-dinh`, `gui-don`): `transfer_fee_on_booker = 1`, `subtotal = total = 1_000_000`, còn đúng một dòng phí 50.000.
  - (c) Giảm giá 100.000: `total === 900_000`; giảm 1.000.001 ⇒ bị từ chối như hôm nay.
  - (d) Sửa số khách của đơn (b) thành 3 khách (dịch vụ 1.500.000, phí theo khách 75.000): `total === 1_500_000`, `phiDuaDon.tong === 75_000`; R-ORD-6a, 6b không vi phạm.
  - (e) Đơn nháp có `orders.total = 1_050_000` (gieo thẳng, giả lập nháp cũ), xác nhận: `total = 1_000_000`, dấu 1.
  - (f) Đơn luật cũ (dấu 0, gieo thẳng, tổng 1.050.000): mọi số như trước, `phiBenDatTra === false`; sửa số khách của đơn này: tổng vẫn gồm phí.
  - (g) Trả sau: hạn mức còn 1.020.000 ⇒ đơn (a) chọn Trả sau bị từ chối `vuot_han_muc` (số đo 1.050.000), hạn mức 1.050.000 ⇒ nhận.
  - (h) Lời khai đặt cọc 1.050.000 ⇒ từ chối (trần là 1.000.000).
- [ ] **Bước 2: chạy** hai tệp bài trên: ĐỎ.
- [ ] **Bước 3: sửa mã** theo «Luật». Mỗi chỗ đọc `order_item` mới khai ở `src/doc-dong-tien-phi-don.test.ts`.
- [ ] **Bước 4: chạy** `node --test src/phi-don-doc-tien.test.ts src/modules/orders/phi-don-xac-nhan.test.ts src/modules/orders/phi-don-don.test.ts src/modules/orders/soan-xac-nhan.test.ts src/phai-thu-mot-ham.test.ts src/doc-dong-tien-phi-don.test.ts src/tra-sau-*.test.ts && npm run typecheck`. Mong: xanh; các bài cũ nào đỏ vì kỳ vọng «tổng gồm phí» của đơn mới thì sửa kỳ vọng và ghi từng bài vào sổ điều phối.
- [ ] **Bước 5: lưu** `git commit -m "Tiền của đơn: phí đưa đón ra khỏi tạm tính, tổng và phải thu của khách với đơn luật mới (ADR-<số> Đ1, Đ5)"`.

### Task 4: dòng phí trên sổ (module `billing`, gốc lắp ráp)

**Tệp:** tạo `src/modules/billing/phi-don-so.ts`, `src/modules/billing/phi-don-so.test.ts`, `src/phi-don-so-noi-goi.test.ts`; sửa `src/modules/billing/rules.ts` (`DebtKind` thêm `"PHI_DUA_DON"`), `src/modules/billing/index.ts` (xuất), `src/modules/billing/service.ts` (`thuongMaiCuaDon` dùng `phan.phiTrongPhaiThu`), `src/shared/router.ts`, `src/index.ts` (tiêm), `src/modules/orders/repository.ts` (`soanXacNhan`, `chayLoSuaSoKhach`, `soanHuyDon`, `changeBooker` nhận tham số BẮT BUỘC), các nơi gọi trong `src/modules/orders/index.ts`, `xac-nhan-route.ts`; thêm dòng `docs/SO-HANG-RAO.md`.

**Giao diện mã (sinh ra):**
```ts
// billing/phi-don-so.ts
/** Tổng ròng dòng PHI_DUA_DON của `partyId` với Công ty ở đơn: (bên đặt → Công ty) − (Công ty → bên đặt). */
export function phiTrenSo(lines: readonly LineRow[], partyId: string, congTyId: string): number;
/** Câu sổ đưa nợ phí của đơn về đúng `phiMoi` cho `benDat` (và về 0 cho `benDatCu` khi khác). Rỗng khi không có gì đổi. Câu CHƯA chạy, gác bằng `gac`. */
export async function cauPhiDonTrenSo(db: D1Database, i: { orderId: string; benDat: string | null; benDatCu?: string | null; phiMoi: number; ngay: string; lyDo: "xac_nhan" | "sua_so_khach" | "huy" | "doi_ben_dat"; by: string }): Promise<(gac: { at: string; auditId: string }) => D1PreparedStatement[]>;
// shared/router.ts — ctx
cauPhiDonTrenSo: ((i: Parameters<typeof cauPhiDonTrenSo>[1]) => ReturnType<typeof cauPhiDonTrenSo>) | null;   // null = không tiêm ⇒ route trả 503
// orders/repository.ts — bốn hàm soạn lô thêm tham số BẮT BUỘC `phiSo: (gac) => D1PreparedStatement[]`
```
Một phiếu `PHI_DUA_DON` cho mỗi lần đổi, `occurred_date` = `ngay`, `reason` = `lyDo`. Đơn luật cũ (dấu 0) và đơn không có bên đặt: trả hàm rỗng.

- [ ] **Bước 1: bài kiểm đỏ** (`phi-don-so.test.ts`, khung thử; bên đặt `B`, Công ty `C`):
  - (a) Xác nhận đơn phí 50.000 qua từng cửa trong ba cửa: đúng một phiếu `PHI_DUA_DON`, một dòng `B → C` 50.000; `phiTrenSo === 50_000`. Đơn không đưa đón, đơn phí chưa tới ngày áp: không phiếu nào.
  - (b) Sửa số khách (cả đường văn phòng và đường hướng dẫn viên) 2 → 3 khách: thêm dòng `B → C` 25.000; 3 → 1 khách: thêm dòng `C → B` 50.000; `phiTrenSo` lần lượt 75.000 rồi 25.000.
  - (c) Huỷ đơn đã xác nhận (đường `/status` và đường hướng dẫn viên): thêm dòng bù, `phiTrenSo === 0`. Huỷ đơn nháp: không phiếu.
  - (d) «Đổi khách» của đơn đã xác nhận từ `B` sang `B2`: `phiTrenSo(B) === 0`, `phiTrenSo(B2) === 50_000`.
  - (e) Tháng của ngày xác nhận đã khoá sổ: lệnh xác nhận trả đúng lỗi khoá kỳ đang có, đơn vẫn nháp, không dòng sổ. Đơn không có phí xác nhận trong tháng đã khoá: không bị ảnh hưởng bởi phiếu phí.
  - (f) Đơn luật cũ sửa số khách, huỷ: không phiếu `PHI_DUA_DON` nào.
  - (g) «Khách đã trả đủ» của đơn luật mới giảm giá 100.000: `gross_snapshot − due_snapshot === 100_000` (không phình thêm 50.000), R-BIL-16 không vi phạm.
- [ ] **Bước 2: bài quét nơi gọi** (`src/phi-don-so-noi-goi.test.ts`, khuôn `src/dat-coc-noi-goi.test.ts`): mọi lời gọi `soanXacNhan(`, `chayLoSuaSoKhach(`, `soanHuyDon(`, `changeBooker(` trong `src/modules` truyền đối số `phiSo`; danh sách nơi gọi ghim số lượng (3, 2, 3, 1 theo kiểm kê 7/12; lệch thì sửa cả bài lẫn mã).
- [ ] **Bước 3: chạy** hai bài: ĐỎ.
- [ ] **Bước 4: viết mã**; gốc lắp ráp tiêm `cauPhiDonTrenSo`. Phí hiện hành lấy từ đúng hàm mà trang đơn đang dùng (`phiHieuLuc` cho đơn đã sửa số khách; `phi.tong` của `chuanBiPhiDonXacNhan` lúc xác nhận).
- [ ] **Bước 5: quan sát hàng rào chặn thật:** bỏ đối số `phiSo` ở một nơi gọi ⇒ `npm run typecheck` đỏ và bài quét đỏ ⇒ hoàn nguyên; ghi dòng vào `docs/SO-HANG-RAO.md`.
- [ ] **Bước 6: gộp hồ sơ.** Đọc `keHoachGop` và `soDongNo` (`src/modules/parties/index.ts`): nếu hồ sơ còn dòng sổ mà vẫn gộp được thì DỪNG, báo phiên điều phối (việc sẵn có với mọi loại dòng, cần chủ quyết); nếu đã chặn thì thêm một ca kiểm «hồ sơ còn dòng `PHI_DUA_DON` không gộp được».
- [ ] **Bước 7: chạy** `node --test src/modules/billing/phi-don-so.test.ts src/phi-don-so-noi-goi.test.ts src/dat-coc-noi-goi.test.ts src/da-giao-thuong-mai.test.ts src/architecture.test.ts && npm run typecheck`. Mong: xanh.
- [ ] **Bước 8: lưu** `git commit -m "Sổ: dòng phí đưa đón bên đặt nợ Công ty ở bốn lệnh làm phí đổi (ADR-<số> Đ2)"`.

### Task 5: công thức Công nợ đại lý và các nơi đọc số dư

**Tệp:** sửa `src/modules/billing/cong-no-dai-ly.ts`, `src/modules/billing/rules.ts`, `src/modules/billing/dat-coc.ts` (`tienDonVe`), `src/modules/billing/khoan-nop.ts` nếu cần; tạo `src/doc-dong-so-phi.test.ts`; bài `src/cong-no-dai-ly.test.ts`, `src/khoan-nop-dai-ly.test.ts`.

**Giao diện mã (sinh ra):**
```ts
// billing/rules.ts
/** Loại dòng KHÔNG phải tiền khách mà một bên đang giữ hộ: ba loại thương mại và phí đưa đón. */
export const LOAI_DONG_NGOAI_GIU_HO: ReadonlySet<DebtKind>;   // HOA_HONG, GIAM_GIA_BEN_DAT, GIA_VON, PHI_DUA_DON
// billing/cong-no-dai-ly.ts
export function tinhConLai(i: { tong: number; daThuRong: number; dangDoiChieu: number; conGiu: number; phiDaNop: number }): { daThu: number; conLai: number };
/** Phần bên đặt đã nộp cho dòng phí: tiền nộp trừ vào tiền khách đang giữ trước, phần dư mới trừ vào phí, không vượt `phiTrenSo`. */
export function phiDaNop(i: { giuHo: number; daNop: number; phiTrenSo: number }): number;   // = min(max(0, phiTrenSo), max(0, daNop − giuHo))
```
`tinhConLai`: `daThu = max(0, daThuRong − dangDoiChieu − conGiu) + phiDaNop`; `conLai = tong − daThu`. `giuHo` = tổng dòng `HELD` ròng của bên đặt ở đơn; `daNop` = tổng dòng `SETTLEMENT` chiều nộp ròng. Số «bên đặt đang giữ» tính trên các dòng đã bỏ `LOAI_DONG_NGOAI_GIU_HO`.

- [ ] **Bước 1: bài kiểm đỏ.** Thuần: `phiDaNop({ giuHo: 1_000_000, daNop: 950_000, phiTrenSo: 50_000 }) === 0`; `({ giuHo: 1_000_000, daNop: 1_050_000, phiTrenSo: 50_000 }) === 50_000`; `({ giuHo: 0, daNop: 80_000, phiTrenSo: 50_000 }) === 50_000`; `({ giuHo: 0, daNop: 0, phiTrenSo: 0 }) === 0`. Khung thử, đúng bốn ca sổ vàng SV-PD-40…43 từ lập đơn tới «Khách đã trả đủ», khẳng định từng số của ca; riêng ca 3: `POST …/khoan-nop` với 1.050.000 không trả `settlement_exceeds_held`, Kế toán xác nhận xong `conLai === 0`. Đơn luật cũ có phí: mọi số công nợ như trước.
- [ ] **Bước 2: bài quét** (`src/doc-dong-so-phi.test.ts`, khuôn `src/doc-dong-tien-phi-don.test.ts`): mọi tệp chạy thật trong `src/modules` gọi `soDuCap(`, `soChuaVeCongTy(`, `linesOfOrder(`, `dongCuaCacDon(` phải được xếp vào một trong ba nhóm kèm lý do: «tính cả dòng phí» (số bên đặt nợ Công ty: `kiemQuyetToan`, trigger nộp), «bỏ dòng phí» (tiền khách đang giữ hộ: công nợ, cổng vé), «không liên quan».
- [ ] **Bước 3: chạy:** ĐỎ.
- [ ] **Bước 4: sửa mã** theo «Giao diện mã»; `congNoNhieuDon` và `tienDonVe` lọc bằng `LOAI_DONG_NGOAI_GIU_HO`.
- [ ] **Bước 5: chạy** `node --test src/cong-no-dai-ly.test.ts src/khoan-nop-dai-ly.test.ts src/so-vang-phi-don.test.ts src/doc-dong-so-phi.test.ts src/modules/billing/*.test.ts && npm run typecheck`. Mong: xanh, bảy ca sổ vàng mới xanh.
- [ ] **Bước 6: lưu** `git commit -m "Công nợ đại lý: Đã thu tính phần bên đặt nộp cho dòng phí; dòng phí không tính là tiền giữ hộ (ADR-<số> Đ3)"`.

### Task 6: giấy gửi khách và các màn

**Tệp:** sửa `src/modules/receipt/rules.ts` (`dungBienNhan`), `src/modules/receipt/gop-phi-don.ts`, `src/shared/order-confirmation.ts`, `src/modules/orders/thuong-mai.ts` (`dungThuongMai`), `src/shared/contracts.ts` (`ThuongMaiDoiTacDto`, `ThuongMaiVanPhongDto`), `src/shared/phan-doi-tac-hien-thi.ts`, `web/order.ts` (`tienCard`), `web/phan-doi-tac.ts`, `web/phi-don-bien-nhan-cai-dat.ts`, `src/shared/bang-tham-chieu*.ts`; bài `src/modules/receipt/bien-nhan.test.ts`, `src/modules/receipt/gop-phi-don.test.ts`, `src/modules/orders/thuong-mai.test.ts`.

**Giao diện mã (sinh ra):** hai DTO phần thương mại thêm `phiDon: number` (phí hiện hành của đơn) và `traCongTy: number | null` (`tong.giaDaiLy + phiDon`; `null` khi còn thiếu mức). Chữ: «Phí đưa đón», «Bạn trả Công ty» (khối của đối tác), «Đối tác trả Công ty» (khối văn phòng), theo mục 7 của bản thiết kế. Bản 1 đã dùng «Bạn trả Công ty» ở màn đặt đơn: dùng lại hằng `NHAN_TRA_CONG_TY` của `src/shared/tinh-thu-hien-thi.ts`.

- [ ] **Bước 1: bài kiểm đỏ.** Đơn luật mới phí 50.000: biên nhận (`GET /api/orders/:id/receipt`) có `total === 1_000_000`, không có khối phí, không dòng «gồm đưa đón»; ảnh xác nhận dựng từ biên nhận đó không chứa chữ «Phí đưa đón». Đơn luật cũ: biên nhận y như trước ở cả hai vị trí của công tắc «Hiện riêng». `dungThuongMai`: `doiTac.phiDon === 50_000`, `doiTac.traCongTy === 950_000`; thiếu mức ⇒ `traCongTy === null`; số này bằng `phieu.tong` của `GET …/cong-no-dai-ly` cùng đơn. Mã QR giá bán lẻ của đơn luật mới: số tiền 1.000.000.
- [ ] **Bước 2: chạy:** ĐỎ.
- [ ] **Bước 3: sửa máy chủ:** `dungBienNhan` không đưa `phiDuaDon` vào biên nhận khi `order.phiBenDatTra`; `gopPhiDonVaoDichVu` trả không gộp cho đơn đó.
- [ ] **Bước 4: sửa giao diện:** trang đơn bỏ khối `data-khoi="phi-dua-don"` khỏi thẻ tiền của khách khi `order.phiBenDatTra`; `veDoiTac` và `veVanPhong` thêm dòng «Phí đưa đón» và dòng tổng. Màn cài đặt công tắc biên nhận thêm câu «Chỉ áp cho đơn xác nhận trước khi phí đưa đón chuyển sang phía đối tác.» Trần gói: nếu gói Đơn hàng vượt thì dừng, báo phiên điều phối.
- [ ] **Bước 5: chạy** `npm run build:web && node --test src/modules/receipt/*.test.ts src/modules/orders/thuong-mai.test.ts src/bang-tham-chieu.test.ts src/goi-trang-nhe.test.ts && npm run typecheck`. Mong: xanh.
- [ ] **Bước 6: lưu** `git commit -m "Giấy gửi khách không còn phí đưa đón; khối hoa hồng có dòng phí và số trả Công ty (ADR-<số> Đ1, Đ4)"`.

### Task 7: kiểm dữ liệu

**Tệp:** sửa `scripts/audit-checks.mjs`, `scripts/audit-thuong-mai.mjs`, `src/audit-invariants.test.ts`; `docs/SO-HANG-RAO.md`. Hai tệp `scripts/audit-*.mjs` là tệp điều khiển việc kiểm: `npm run day-len` sẽ hỏi lý do, ghi sẵn lý do vào sổ điều phối.

- [ ] **Bước 1: bài kiểm đỏ** cho bốn thay đổi: R-ORD-15 so `subtotal` với tổng dòng `SERVICE` khi dấu khác 0, với mọi dòng khi dấu 0; R-BIL-13 cộng thêm loại `PHI_DUA_DON`; luật mới `R-ORD-PD-4` (lỗi): đơn đã xác nhận từ mốc phát hành (dòng mới trong `ord_audit_cutoff`) mà dấu khác 1; luật mới `R-BIL-PD-1` (lỗi, ở `audit-thuong-mai.mjs`): tổng ròng dòng `PHI_DUA_DON` của bên đặt ở đơn luật mới khác phí hiện hành (đơn huỷ: khác 0); luật mới `R-ORD-PD-5` (cảnh báo): đơn nháp có `subtotal` khác tổng dòng dịch vụ. Trước khi đặt mã, `grep -n "R-ORD-PD-\|R-BIL-PD-" scripts/` để chắc mã chưa dùng. Mỗi luật một ca vi phạm gieo thẳng và một ca sạch.
- [ ] **Bước 2: chạy** `node --test src/audit-invariants.test.ts`: ĐỎ. **Bước 3:** viết luật; migration của Task 2 thêm dòng mốc `R-ORD-PD-4` (cùng tệp, vì chưa áp ở đâu). **Bước 4:** chạy lại: xanh; ca 3 của sổ vàng không còn vi phạm R-BIL-13.
- [ ] **Bước 5: lưu** `git commit -m "Kiểm dữ liệu: tạm tính theo dấu phí, dòng phí trên sổ khớp phí hiện hành"`.

### Task 8: e2e, kịch bản Chrome, tài liệu, nhật ký thay đổi

**Tệp:** tạo `tests/e2e/phi-don-ben-dat.mjs` (đăng ký ở `tests/e2e/danh-sach.mjs`, `tests/e2e/thoi-gian.json`, `README.md`); sửa các kịch bản e2e đang khẳng định «tổng gồm phí» của đơn mới (`phi-don*.mjs`, `cong-no-dai-ly.mjs`: phần phí); kịch bản Chrome của trang đơn và biên nhận; `docs/SYSTEM-DESIGN.md` §5, §6; `docs/CHANGE-GUIDE.md` (z41, z42, công thức g); `docs/kernel-18.md` dòng 6, 10, 13; `docs/HANDOFF-N1.md` (runbook: bật bảo trì, một migration, việc sau triển khai); nhật ký thay đổi; bài Hướng dẫn chạm biên nhận và phiếu công nợ.

- [ ] **Bước 1: e2e** qua HTTP thật: bốn ca SV-PD-40…43 từ lập đơn tới «Khách đã trả đủ», khẳng định biên nhận, phải thu, phiếu công nợ, công nợ còn lại, số dư sổ đúng từng số của ca; một đơn luật cũ (gieo dấu 0 bằng `sql()`) in biên nhận có dòng phí như cũ.
- [ ] **Bước 2: kịch bản Chrome** (390 rồi 1280): trang đơn luật mới: thẻ tiền của khách không có «Phí đưa đón», khối đối tác có «Phí đưa đón 50.000 ₫» và dòng tổng 950.000 ₫; ảnh xác nhận gửi khách không có dòng phí.
- [ ] **Bước 3: tài liệu, nhật ký thay đổi.**
- [ ] **Bước 4: bộ kiểm dài, mỗi bộ MỘT lần:** `TMPDIR=$(mktemp -d) npm test`, rồi `npm run test:e2e`.
- [ ] **Bước 5: lưu** `git commit -m "Phí đưa đón bên đặt trả: e2e bốn ca, kịch bản Chrome, tài liệu, nhật ký thay đổi"`.

### Task 9: kiểm độc lập, đánh giá giao diện, giao lệnh cho chủ

- [ ] **Bước 1:** giao `nguoi-kiem-doc-lap` (chỉ đọc) lần lưu cuối của Task 8, lát C, ADR, trang ghép, kế hoạch này. Trần sửa cố ý, đúng năm phép: (1) trigger khớp tạm tính bỏ vế dấu ⇒ bài migration đỏ; (2) `phiTrongPhaiThu` luôn trả phí ⇒ ca (a) Task 3 đỏ; (3) bỏ dòng sổ lúc xác nhận ⇒ ca 3 sổ vàng đỏ (`settlement_exceeds_held`); (4) `phiDaNop` luôn 0 ⇒ ca 3 còn nợ 50.000; (5) để dòng phí trong số giữ hộ ⇒ ca 1 còn nợ 50.000. Người kiểm không chạy `npm test`, e2e.
- [ ] **Bước 2:** song song, `nguoi-danh-gia-giao-dien` chấm trang đơn, biên nhận, khối hoa hồng ở 390 và 1280.
- [ ] **Bước 3:** lỗi Cao hoặc Trung thì sửa, chạy lại bài liên quan; lỗi Thấp vào Nợ.
- [ ] **Bước 4:** đưa chủ ảnh thật, rồi MỘT khối lệnh `npm run day-len`, kèm câu «cần triển khai, bật bảo trì trước; có một migration đổi trigger tiền» và việc chủ làm sau triển khai: chạy `node scripts/audit-invariants.mjs --db remote` (chỉ đọc), mở một đơn mới có đưa đón xem biên nhận.

**Xong khi** (bản thiết kế, lát C): bốn ca chạy đúng trên bản thử từ lập đơn tới «Khách đã trả đủ»; một đơn có phí xác nhận trước ngày phát hành in biên nhận như cũ; kiểm dữ liệu không báo lỗi tiền.
