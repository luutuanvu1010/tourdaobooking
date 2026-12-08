# Kế hoạch thi công bản 2: cài đặt theo điểm đến (lát E, F)

> **Cho người thi công:** dùng `superpowers:subagent-driven-development` (khuyến nghị) hoặc `superpowers:executing-plans`, làm từng task theo thứ tự; bước dùng ô đánh dấu `- [ ]`. Trước khi bắt đầu, đọc lát E, F ở mục 12 và mục 5 (đoạn «Điều tôi đổi»), 8, 14 của bản thiết kế, rồi mục «Ràng buộc chung» của bảng việc `docs/superpowers/plans/2026-12-08-diem-den-danh-sach-viec.md`. **Làm sau khi bản 1 của phần ba đã chạy thật.** Kế hoạch viết tới mức giao diện mã và tiêu chí trên mã ngày 8/12; **Task 1 bước 0 là kiểm kê lại rồi chốt từng bước.**

**Mục tiêu:** khung giờ đón và ngày bắt đầu thu phí đưa đón đặt riêng được cho từng điểm đến, điểm đến chưa đặt riêng thì dùng giá trị chung; ảnh gửi khách mang dòng thương hiệu và khẩu hiệu của điểm đến của đơn. Sau bản này, mở một điểm đến mới chỉ là nhập dữ liệu.

**Kiến trúc:** hai bảng chính sách chỉ-thêm (`ord_pickup_slot_policy` của `orders`, `prc_transfer_fee_start` của `pricing`) thêm cột mã điểm đến rỗng được; dòng rỗng là «chung». Mỗi module chủ có MỘT hàm tra «riêng rồi chung». Mã điểm đến đi vào `pricing` như một tham số do `orders` truyền (không thêm cạnh module). Chữ trên ảnh đi từ `loc_destination` qua `ReceiptDto` do máy chủ dựng; `buildConfirmation` (chỉ chạy ở trình duyệt) đọc từ DTO thay cho hai hằng.

**Công nghệ:** TypeScript (Cloudflare Worker, D1), `node --test`, esbuild; không thêm thư viện.

**Đặc tả:** `docs/superpowers/specs/2026-12-08-diem-den-design.md`, lát E, F.

**Xây trên lỗ đang hở: HC-5.19** (có migration). **Kernel 18:** dòng 10.

**Đối chiếu:** Oracle 5 (giá trị cài đặt tra theo bậc riêng rồi chung, có ngày hiệu lực), MWG T2 (một hàm tra cho mỗi chính sách), Oracle 3 (sổ vàng phí đưa đón không đổi đáp án).

## Ràng buộc riêng của bản 2

- **Chỉ ba thứ nhận giá trị riêng.** Mốc xếp xe và luật tài xế (`vc_dispatch_policy`), ba công tắc giờ đón, mức giảm phí theo cấp: không đụng; có bài kiểm ghim «hai điểm đến nhận cùng một giá trị».
- **Dòng đang có của hai bảng giữ mã rỗng** và tiếp tục là giá trị chung; không gieo dòng riêng cho điểm đến nào.
- **Khoá chống ghi đè và mốc «dòng mới nhất» hôm nay tính cho CẢ BẢNG** (`valid_from_at UNIQUE`; `phi-don-repo.ts` đọc dòng mới nhất; `phi-don-route.ts` so dòng hiện hành trước khi ghi). Từ bản này phải tính THEO PHẠM VI: dòng hiện hành của đúng điểm đến đang sửa (hoặc của «chung»). Hai người sửa hai phạm vi khác nhau không chặn nhau; hai người sửa cùng phạm vi thì người sau nhận 409 như hôm nay.
- **Tham số `diemDen` của các route đọc nhận ba dạng:** một mã (tra riêng rồi chung), `chung` (đúng dòng chung, dùng cho màn cài đặt kể cả khi điểm đến mặc định đã đặt riêng), vắng (điểm đến mặc định).
- **`ngayBatDauApPhiDon` và hàm tra khung giờ đón nhận điểm đến là tham số BẮT BUỘC,** để mọi chỗ gọi phải nói rõ đơn nào. Chỗ không có đơn (màn cài đặt, «Thử tra») truyền điểm đến người dùng đang chọn hoặc `null` cho «chung».
- **Câu đọc ngày bắt đầu thu phí hôm nay không lọc `valid_from_at <= bây giờ`;** giữ đúng hành vi đó cho dòng chung, và áp cùng hành vi cho dòng riêng (không đổi nghĩa trong bản này).
- **Sổ vàng phí đưa đón và mọi bài hiện có xanh nguyên, không sửa đáp án.**
- **Hai hằng `THUONG_HIEU`, `KHAU_HIEU` gỡ khỏi `src/shared/order-confirmation.ts`;** bài `src/shared/order-confirmation.test.ts` đang ghim nguyên hai câu thì đổi sang truyền hai câu đó qua DTO và vẫn so đúng chữ; `src/bang-tu-giao-dien.test.ts` bỏ ngoại lệ `KHAU_HIEU` nếu không còn cần.
- **Hôm nay chưa có màn nào đặt khung giờ đón** (chỉ có route `POST /api/cai-dat/khung-gio-don`, ô `settings.ops`). Bản này thêm khối đặt khung giờ đón vào màn «Điểm đến» (chung và riêng), vì không có màn thì «mở điểm đến mới chỉ bằng nhập dữ liệu» không thành.
- **Chữ:** «Chung cho mọi điểm đến», «Dòng thương hiệu», «Khẩu hiệu» (mục 7 của bản thiết kế).

## Trọng tâm soát

1. **Điểm đến đã đặt riêng rồi muốn quay về chung** ⇒ thêm một dòng «dùng giá trị chung»; từ đó tra ra đúng dòng chung hiện hành, kể cả khi dòng chung đổi về sau. Task 1 ca (c), Task 2 ca (c).
2. **Đơn sửa sau khi cài đặt riêng đổi** ⇒ khung giờ đón kiểm theo chính sách lúc bấm; phí đưa đón của đơn đã xác nhận không tính lại (giữ luật chụp đang có). Task 2 ca (d).
3. **Dòng khung giờ đón riêng bị hỏng dữ liệu** ⇒ rơi về chung rồi về `KHUNG_MAC_DINH`, không làm form đặt đơn hỏng. Task 1 ca (d).
4. **Ảnh của đơn thuộc điểm đến chưa điền chữ** ⇒ dùng chữ của điểm đến mặc định, không in dòng trống. Task 3 ca (b).
5. **Màn «Thử tra» và route `GET /api/orders/phi-don-ap`** ⇒ trả đúng theo điểm đến được hỏi; vắng tham số ⇒ theo mặc định như hôm nay. Task 2 ca (e).

## Người lập kế hoạch quyết

- **«Dùng giá trị chung»** ghi bằng một dòng riêng của điểm đến mang cờ `use_common = 1` (bảng chỉ thêm, không xoá được dòng riêng).
- **Khối đặt khung giờ đón nằm ở màn «Điểm đến»,** dùng route ghi đang có (thêm trường `diemDen`), ô quyền `settings.ops` giữ nguyên.
- **Ngày bắt đầu thu phí riêng đặt ở màn Phí đưa đón đang có** (`web/phi-don.ts`), thêm ô chọn điểm đến; ô quyền `admin.manage` giữ nguyên.
- **`ReceiptDto` mang hai trường chữ** (`thuongHieu`, `khauHieu`) do `receipt` lấy từ điểm đến của đơn qua `orders` và view `v_loc_destination` mở rộng hai cột chữ; `receipt` không thêm cạnh tới `locations` nếu `orders` đã trả sẵn hai câu trong dữ liệu đơn (người thi công chọn đường ít cạnh nhất, ghi sổ).

---

### Task 0: ADR lượt 2 (cổng: chủ duyệt rồi mới làm Task 1)

**Tệp:** tạo `docs/adr/ADR-<số kế tiếp>-cai-dat-theo-diem-den.md`, `docs/superpowers/specs/2026-12-08-diem-den-luot-2/TRANG-GHEP.md`; sửa `docs/adr/README.md`, `docs/quyen-hoan.json`. Chỉ dùng công cụ sửa tệp. Việc của phiên điều phối.

- [ ] **Bước 1: soạn ADR** BA quyết định (đúng trần một lượt duyệt), kèm trang ghép vì hai bảng chính sách dùng chung nhận thêm một chiều dữ liệu: Đ1 luật tra «riêng rồi chung», cách quay về chung, và khung giờ đón theo điểm đến (mở rộng các ADR giờ đón; nơi đọc: form, cổng quyết định giờ đón); Đ2 ngày bắt đầu thu phí theo điểm đến (mở rộng ADR-0203 phần ngày áp, giữ ADR-0218 cách tính; chạm tiền); Đ3 chữ trên ảnh gửi khách theo điểm đến. Điều phụ, không phải quyết định mới: danh sách thứ GIỮ CHUNG có tên (mốc xếp xe và luật tài xế, ba công tắc giờ đón, mức giảm phí theo cấp, chương trình miễn phí phạm vi «mọi dịch vụ», cấp đại lý) và điều kiện mở lại. Bảng «Chữ trên màn», Đối chiếu, Hệ quả, Hoàn tác (phát hành lại bản trước; dòng riêng để nguyên, không ai đọc). Dòng «Xây trên lỗ đang hở: HC-5.19».
- [ ] **Bước 2: trình chủ;** ghi lời duyệt, câu cho phép; **lưu.**

### Task 1: khung giờ đón theo điểm đến

**Tệp:** tạo `migrations/<số kế tiếp>_khung_gio_don_theo_diem_den.sql`, bài migration; sửa `src/modules/orders/chang-hanh-khach-repo.ts` (`slotPolicy`, `slotPolicyInsert`), `src/modules/orders/index.ts` (hai route `…/cai-dat/khung-gio-don`), `xac-nhan-route.ts` (cổng quyết định giờ đón), `src/shared/khung-gio-don.ts` nếu cần, `src/shared/contracts.ts`.

**Giao diện mã (sinh ra):**
```ts
// chang-hanh-khach-repo.ts
/** Dòng hiệu lực mới nhất của điểm đến; không có, hoặc dòng đó mang use_common, thì dòng chung hiệu lực mới nhất. `diemDen = null` ⇒ dòng chung. */
export async function slotPolicy(db: D1Database, nowIso: string, diemDen: string | null): Promise<SlotPolicyRow & { rieng: boolean }>;
export function slotPolicyInsert(db, id, slotsJson, note, at, actorId, diemDen: string | null, dungChung: boolean): D1PreparedStatement;
// GET /api/cai-dat/khung-gio-don?diemDen=<mã> — vắng ⇒ điểm đến mặc định; trả thêm { rieng: boolean }
// POST /api/cai-dat/khung-gio-don — thân thêm { diemDen: string | null, dungChung?: boolean }
```
Migration: `ord_pickup_slot_policy` thêm `destination_code` (rỗng được), `use_common` (0/1, mặc định 0; chỉ có nghĩa khi có mã); `CHECK` dòng chung không mang `use_common`.

- [ ] **Bước 0: kiểm kê lại** mọi chỗ đọc `ord_pickup_slot_policy` và `prc_transfer_fee_start` (`grep` tên bảng và tên hàm trong `src/`, `scripts/`, `web/`), mọi chỗ gọi `tinhPhiNhap`, mọi chỗ dùng `THUONG_HIEU`, `KHAU_HIEU`; đối chiếu với danh sách trong kế hoạch này; ghi sổ điều phối.
- [ ] **Bước 1: bài kiểm đỏ:** (a) chỉ có dòng chung: tra với mọi điểm đến ra dòng chung, `rieng: false`; (b) đặt riêng cho PQ: tra PQ ra dòng riêng, tra mặc định ra dòng chung; (c) thêm dòng «dùng chung» cho PQ, rồi đổi dòng chung: tra PQ ra dòng chung MỚI; (d) dòng riêng có `slots_json` hỏng: route GET trả dòng chung, dòng chung hỏng nốt thì `KHUNG_MAC_DINH`; (e) cổng `POST /api/orders/:id/quyet-dinh` đổi giờ đón của đơn PQ kiểm theo khung của PQ, của đơn mặc định theo khung chung; (f) route ghi: người không giữ `settings.ops` ⇒ 403; mã điểm đến lạ ⇒ 400; nhật ký `pickup_slot_policy_changed` mang mã điểm đến; (g) `GET …?diemDen=chung` trả dòng chung kể cả khi điểm đến mặc định đã đặt riêng; (h) hai lệnh ghi cho hai điểm đến khác nhau dựa trên cùng một lần đọc ⇒ cả hai được; hai lệnh cho cùng một điểm đến ⇒ lệnh sau 409; (i) bài ghim «giữ chung»: đơn của hai điểm đến nhận cùng mốc xếp xe (`ctx.mocToiThieu`), cùng kết quả ba công tắc giờ đón ở cổng xác nhận.
- [ ] **Bước 2–4:** chạy đỏ; viết; chạy xanh; `npm run typecheck`; `npm run dict`. **Lưu** `git commit -m "Khung giờ đón theo điểm đến: tra riêng rồi chung"`.

### Task 2: ngày bắt đầu thu phí đưa đón theo điểm đến

**Tệp:** tạo `migrations/<số kế tiếp>_ngay_thu_phi_theo_diem_den.sql`, `src/phi-don-theo-diem-den.test.ts`; sửa `src/modules/pricing/phi-don-repo.ts` (`ngayBatDauApPhiDon`, `batDauApMoiNhat`), `phi-don-route.ts` (BA chỗ đọc ngày áp: màn bảng phí, route đặt ngày, «Thử tra»), `src/modules/orders/service.ts` (`tinhPhiNhap`), `src/modules/orders/index.ts` (route `phi-don-ap` và các chỗ gọi `tinhPhiNhap`).

**Giao diện mã (sinh ra):**
```ts
// pricing/phi-don-repo.ts — tham số điểm đến BẮT BUỘC
export const ngayBatDauApPhiDon = async (db: D1Database, diemDen: string | null): Promise<string | null>;
// POST /api/pricing/phi-don/bat-dau-ap — thân thêm { diemDen: string | null, dungChung?: boolean }
// GET /api/orders/phi-don-ap?diemDen=<mã> — vắng ⇒ điểm đến mặc định
// tinhPhiNhap nhận điểm đến của đơn và truyền xuống
```
Migration: `prc_transfer_fee_start` thêm `destination_code`, `use_common` như Task 1. `pricing` không đọc bảng hay view của `locations`.

- [ ] **Bước 1: bài kiểm đỏ** (`src/phi-don-theo-diem-den.test.ts`, route thật): (a) chỉ dòng chung: đơn PQ và đơn mặc định cùng ngày có phí như nhau; (b) PQ đặt ngày riêng ở tương lai: đơn PQ xác nhận hôm nay phí 0 (không dòng phí), đơn mặc định có phí như trước; (c) PQ quay về chung ⇒ như (a); (d) đơn PQ đã xác nhận có phí, sau đó PQ đặt ngày riêng ở tương lai ⇒ phí của đơn đó không đổi; (e) `GET /api/orders/phi-don-ap` vắng tham số bằng kết quả với mã mặc định; «Thử tra» nhận điểm đến; (f) người không giữ `admin.manage` đặt ngày ⇒ 403; nhật ký mang mã điểm đến; (g) khoá chống ghi đè theo phạm vi như Task 1 ca (h); (h) bài ghim «giữ chung»: mức giảm phí theo cấp của đơn hai điểm đến như nhau. Thêm: mọi bài sổ vàng phí đưa đón hiện có chạy xanh với lời gọi đã thêm tham số, không sửa đáp án.
- [ ] **Bước 2–4:** chạy đỏ (typecheck chỉ ra mọi chỗ gọi thiếu tham số; đó là mục đích); viết; chạy xanh; `npm run dict`.
- [ ] **Bước 5: quan sát chặn thật** tham số bắt buộc; ghi `docs/SO-HANG-RAO.md`. **Lưu** `git commit -m "Ngày bắt đầu thu phí đưa đón theo điểm đến; phí của đơn đã xác nhận không tính lại"`.

### Task 3: ảnh gửi khách theo điểm đến

**Tệp:** sửa `src/shared/order-confirmation.ts` (+ bài), `src/shared/contracts.ts` (`ReceiptDto`), `src/modules/receipt/index.ts`, chỗ `orders` trả dữ liệu đơn cho `receipt`, view `v_loc_destination` (thêm hai cột chữ, migration mới), `src/bang-tu-giao-dien.test.ts`.

**Giao diện mã (sinh ra):**
```ts
// contracts.ts — ReceiptDto thêm
thuongHieu: string; khauHieu: string; // của điểm đến của đơn; trống ⇒ máy chủ điền của điểm đến mặc định
// order-confirmation.ts — headerDoiTac đọc receipt.thuongHieu, receipt.khauHieu; gỡ THUONG_HIEU, KHAU_HIEU
```

- [ ] **Bước 1: bài kiểm đỏ:** (a) đơn mặc định: mô hình ảnh mẫu đối tác mang đúng «Tour Đảo Nha Trang» và «Trải nghiệm biển đảo tuyệt vời tại Khánh Hòa» (qua DTO); (b) đơn PQ có chữ riêng ⇒ mang chữ của PQ; PQ để trống ⇒ chữ của mặc định; (c) mẫu nội bộ không đổi; (d) tệp `order-confirmation.ts` không còn hai hằng.
- [ ] **Bước 2–4:** chạy đỏ; viết; chạy xanh; `npm run typecheck`. **Lưu** `git commit -m "Ảnh gửi khách đọc dòng thương hiệu và khẩu hiệu của điểm đến của đơn"`.

### Task 4: giao diện

**Tệp:** sửa `web/diem-den.ts` (ô «Dòng thương hiệu», «Khẩu hiệu»; khối khung giờ đón chung và riêng), `web/phi-don.ts` (ô chọn điểm đến cho ngày bắt đầu thu), `web/order-form.ts` và `web/xac-nhan-don-ui.ts` (gọi khung giờ đón VÀ `GET /api/orders/phi-don-ap` kèm điểm đến của đơn), bài giao diện.

- [ ] **Bước 1: bài kiểm đỏ** (DOM giả): một điểm đến ⇒ hai màn cài đặt không có ô chọn điểm đến, lưu gửi `diemDen: null`; hai điểm đến ⇒ có ô với lựa chọn đầu «Chung cho mọi điểm đến»; chọn một điểm đến đang dùng chung ⇒ hiện giá trị chung kèm chữ «Dùng giá trị chung» và nút đặt riêng; đang riêng ⇒ có lối quay về chung; form đặt đơn của đơn PQ gọi khung giờ đón và `phi-don-ap` với tham số PQ (khối phí đưa đón hiện hay ẩn theo ngày áp của PQ, không theo Khánh Hoà); đổi ô «Điểm đến» trên form thì gọi lại cả hai.
- [ ] **Bước 2–4:** chạy đỏ; viết; `npm run build:web`; `npm run typecheck`. **Lưu.**

### Task 5: e2e, kịch bản Chrome, tài liệu

- [ ] **Bước 1: e2e** mở rộng `tests/e2e/diem-den.mjs`: đặt khung giờ đón và ngày thu phí riêng cho điểm đến thứ hai, lập và xác nhận một đơn ở mỗi điểm đến, so phí và khung; quay về chung; `audit-invariants` sạch.
- [ ] **Bước 2: kịch bản Chrome** màn «Điểm đến» (khối khung giờ đón), màn Phí đưa đón, ảnh gửi khách của hai điểm đến; khổ 390 và 1280.
- [ ] **Bước 3: tài liệu** (`docs/SYSTEM-DESIGN.md`, công thức «mở một điểm đến mới» ở `docs/CHANGE-GUIDE.md` thêm các bước cài đặt, `docs/kernel-18.md` dòng 10), bảng tham chiếu, mục nhật ký thay đổi.
- [ ] **Bước 4:** gộp bản chính; MỘT lần `npm test`, MỘT lần `npm run test:e2e`. **Lưu.**

### Task 6: kiểm độc lập, đánh giá giao diện, lệnh cho chủ

- [ ] **Bước 1:** `nguoi-kiem-doc-lap` (kèm mã lần lưu), trần sửa cố ý bốn phép: (1) cho hàm tra khung giờ đón bỏ qua dòng riêng; (2) cho `ngayBatDauApPhiDon` luôn đọc dòng chung; (3) bỏ nhánh «dùng chung»; (4) trả lại hằng viết cứng ở ảnh. Mỗi phép phải làm đúng một bài đã nêu đỏ.
- [ ] **Bước 2:** `nguoi-danh-gia-giao-dien`: màn «Điểm đến» có khối khung giờ đón, màn Phí đưa đón, ảnh gửi khách.
- [ ] **Bước 3–5:** sửa; gửi chủ ảnh, MỘT khối `npm run day-len`, nói rõ cần `npm run trien-khai`; nhắc bảng «mở một điểm đến mới» ở mục 3 của bản thiết kế; cập nhật bảng việc.

## Nợ biết trước

- Mốc xếp xe, luật tài xế, ba công tắc giờ đón, mức giảm phí theo cấp vẫn chung cho mọi điểm đến.
- Lưu đơn (lập, sửa) hôm nay không kiểm khung giờ đón, chỉ cổng quyết định giờ đón kiểm; bản này không đổi điều đó.
