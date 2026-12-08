# ADR-0239 — Toàn quyền xoá vĩnh viễn từ chỗ chờ của Đợt 1

- **Trạng thái:** **proposed, TẠM GÁC 2026-12-08** — chủ dự án gõ trong khung trò chuyện, nguyên văn: *«Đồng ý, gác xóa vĩnh viễn, vì sau này xóa sẽ là thủ công»*, sau khi đơn thử đã được dọn về 0 theo ADR-0245 (chạy thật 2026-12-08). Không thi công, không trình duyệt cho tới khi chủ mở lại. Đề xuất sửa Hiến pháp ở kho luật gốc là việc của kho đó: rút hay giữ do chủ quyết tại đó, phiên của dự án này không ghi thay. Trạng thái trước ngày gác: proposed 2026-12-01, **CHỜ HIẾN PHÁP**; không trình duyệt được cho tới khi (1) bản sửa Hiến pháp (N5, 5.8) và Hiến chương hệ thống (5.5, 4.2a) ở kho luật gốc đã chốt (đề xuất: `docs/superpowers/specs/2026-12-01-de-xuat-sua-hien-phap-xoa-vinh-vien.md`) và (2) dự án đã nâng ghim `playbook/` lên bản đó. Lời chủ dự án 2026-12-01, nguyên văn: *«ok cho xóa, trái hiến pháp nhưng đây quyết định cuối cùng. Toàn quyền sẽ cấp cho thành viên khác :"QUản trị, kế toán, quản lý bán hàng" được quyền xóa dữ liệu trong bảng điều khiển của toàn quyền, audittrail vẫn hoạt động để biết ai xóa gì, sau hành động xóa , dữ liệu ẩn đi hoàn toàn khỏi tất cả màn hiển thị của mọi vai tương ứng với quyền dữ liệu đó nhưng luôn hiển thị được ở màn của Toàn quyền (tức toàn quyền sẽ là người được permantly xóa sau đó với nút hành động cụ thể )»*; rồi *«Chọn cách 1, làm hai đợt , chia ra 2 phiên phụ làm song song»*. Trước câu đầu, chủ đã được báo một lần rằng xoá hẳn đang bị Hiến pháp chặn (P18).
- **Chủ đã trả lời hai câu của Đợt 2** (2026-12-01, ở phiên gốc, phiên gốc chuyển nguyên văn): *«Đợt 2 theo khuyến nghị cả hai câu»*: câu 1 chọn (a), từ chối xoá vĩnh viễn bản ghi có tiền; câu 2 chọn đường A (một lần phát hành gộp ở kho gốc, rồi nâng ghim một lần). Trả lời câu hỏi không phải duyệt ADR; ADR vẫn proposed.
- **Chủ duyệt tạm Phần A của tệp đề xuất** (2026-12-02, gõ ở phiên điều phối, phiên gốc chuyển nguyên văn): *«Duyệt tạm Phần A đề xuất xoá vĩnh viễn, gồm A.8 mục 3; chốt sau 7 ngày nếu tôi không rút; cho ghi vào kho luật gốc.»* Đây là duyệt tạm bản sửa luật ở kho gốc, không phải duyệt ADR này; điều kiện (1) và (2) ở dòng Trạng thái vẫn chưa thoả. Bản Hiến chương hệ thống hiện hành ở kho gốc là v2.0.0 (trên GitHub), bản sửa sẽ đưa lên v3.0.0 (tệp đề xuất A.4, B.1).
- **Ngày:** 2026-12-01. **Số:** 0239 (quét mọi nhánh và cây làm việc 1/12: lớn nhất 0237; 0238 của Đợt 1).
- **Kiểm độc lập:** ba vòng, người kiểm chỉ đọc. Vòng một trên `5b3c54eef`, vòng hai trên `9f036f20d`, vòng ba trên `963e3ab2e` (chỉ các đoạn Phần A của tệp đề xuất đổi sau vòng hai, và sự nhất quán của ADR này, README, BACKLOG với Phần A); vòng hai và vòng ba không thấy sai sự thật. Bản này sửa theo cả ba vòng; các sửa nhỏ của vòng ba không qua vòng kiểm nữa.
- **Thay:** [ADR-0163](ADR-0163-toan-quyen-xoa-han-du-lieu-de-thu-nghiem.md) (proposed, tạm gác). Dùng lại thiết kế của nó (vé xoá trong cùng lô, sổ xoá chỉ mang mã, xem trước số đếm, xác nhận lại danh tính, một lô tất cả hoặc không, `audit-invariants` đạt sau khi xoá); đổi ai, xoá được gì, có hạn hay không và thứ tự.
- **Dựa vào:** ADR-0238 (Đợt 1: người được Toàn quyền cấp quyền bấm «Xoá», bản ghi rời mọi màn hình, chỉ Toàn quyền thấy và khôi phục; ADR-0238 Đ6 đã dành chỗ cho nút xoá vĩnh viễn). ADR này gọi chỗ đó là **chỗ chờ của Đợt 1**; tên trên giao diện do ADR-0238 trình chủ chọn.
- **Loại:** việc lớn (dữ liệu, quyền, luật). Không chạm tiền: chủ chọn (a).
- **Cửa:** quyền là hai chiều (công tắc bật, tắt). **Mỗi lần xoá là một chiều.**
- **Số quyết định chạm quyền/dữ liệu khi trình: 1.** Vì bảng gốc của nhiều module nhận thêm dấu «đã xoá vĩnh viễn» và có một bảng sổ xoá mới, lúc trình phải kèm **trang ghép** (`CLAUDE.md` §9); soạn khi trình, không soạn bây giờ.
- **Xây trên lỗ đang hở:** **HC-5.19** (chưa từng diễn tập khôi phục, mà khôi phục là đường lui duy nhất). HC-4.2 không bị chạm (chủ chọn (a)). Theo `CLAUDE.md` §3, ADR này không được duyệt trước khi lỗ được vá hoặc chủ ghi «Cho phép, có ghi lý do» ở `docs/quyen-hoan.json`; riêng việc lên bản chính thức thì Đ6 đòi diễn tập trước, và điều kiện (6) của bản sửa Hiến pháp cũng đòi, nên không gia hạn được.
- **Áp luật:**
  - **Theo ngoại lệ có tên đề xuất cho Hiến chương hệ thống 5.5 và 4.2a** (tệp đề xuất A.3): xoá dòng phụ thuộc và ghi rỗng dòng gốc, chỉ trên đối tượng không còn phần nào thuộc điều kiện (5). Chưa có hiệu lực tới khi bản sửa chốt và dự án nâng ghim. **Không** đi đường lệch có chủ ý (tệp đề xuất A.6 mục 7: dựa vào cách đọc còn tranh cãi giữa Hiến pháp 3.1 và 9.7, và vướng Hiến chương 6.4). Phần I `docs/ARCHITECTURE.md` 5.5 thêm câu trỏ về ngoại lệ đó nếu lúc thi công Phần I chưa rút theo Hiến chương chung (tệp đề xuất B.4).
  - **Giữ nguyên:** 4.5 (không xoá người), 5.12 và 5.20 (nhật ký), 5.26 (mã máy cấp, không đổi, không cấp lại), 5.1 (chặn ở tầng lưu trữ, chỉ nhường cho vé xoá), 5.3 (module chủ tự khai câu xoá của mình), 5.11 (tác nhân tự động, AI không chạy được), 5.2 và 5.6 (dòng chính sách và bản chụp còn được đơn khác dùng thì không xoá được, Đ2 mục 6).
  - **Không chạm** (chủ chọn (a)): 4.2 (sổ chỉ-thêm, sai thì đảo), 5.14 (khoá kỳ).
  - Khác 5.24: 5.24 xoá nội dung cá nhân theo yêu cầu của chính người đó; ADR này xoá bản ghi theo lệnh của Toàn quyền. Hai đường không thay nhau.
- **Kernel 18** (`docs/kernel-18.md`): dòng 4 (quyền: thao tác mới, chỉ Toàn quyền), dòng 5 (vòng đời: trạng thái cuối «đã xoá vĩnh viễn» của dòng gốc), dòng 8 (ranh giới giao dịch: một lô), dòng 12 (nhật ký: thêm sổ xoá; nhật ký không bao giờ bị xoá). Dòng 13 (sổ tiền) không chạm (chủ chọn (a)). Sửa tờ khai cùng lần lưu khi thi công.

## Bối cảnh

Chủ muốn người dùng chủ động hơn: được xoá dữ liệu, dữ liệu xoá rồi biến khỏi mọi màn hình, chỉ Toàn quyền còn thấy, rồi Toàn quyền xoá hẳn bằng một nút riêng. Phần đầu là Đợt 1 (ADR-0238), làm được ngay. Phần sau là ADR này, bị Hiến pháp 5.8 chặn (N5 trên dữ liệu đã phát hành thuộc hạng tuyệt đối) cho tới khi sửa Hiến pháp theo Điều 9.

Khác ADR-0163 ở ba chỗ do lời chủ: không xoá thẳng mà chỉ xoá từ chỗ chờ; nhật ký và sổ xoá không bao giờ bị xoá («audittrail vẫn hoạt động để biết ai xóa gì»); lý do không còn là thử nghiệm mà là vận hành lâu dài, nên bỏ hạn dùng.

**Dữ kiện quyết định cách xoá:** nhật ký trỏ tới đơn và tài khoản bằng khoá liên kết (`audit_log.order_id` → `orders(id)`, `audit_log.staff_id` → `staff(id)`, migration `0007`; các migration sau chỉ thêm cột). Xoá hẳn dòng đơn thì hoặc phải xoá nhật ký của nó (chủ cấm), hoặc phá khoá liên kết. Vì thế «xoá vĩnh viễn» ở đây là: mọi nội dung và mọi dòng phụ thuộc mất hẳn, **dòng gốc còn lại chỉ có mã, dấu đã xoá vĩnh viễn và thời điểm xoá** để nhật ký và sổ xoá còn chỗ trỏ (Đ3).

## Đ1 — Ai

- Chỉ **Toàn quyền**, qua một thao tác mới trong `src/shared/permissions.ts` (mọi cột khác `none`; tên mã do kế hoạch thi công chọn, ví dụ `data.purge`), máy chủ thi hành.
- Trên bản chính thức, tính năng **mặc định tắt**; Toàn quyền bật, tắt bằng một công tắc có nhật ký (đề xuất của người soạn). Không có ngày hết hạn (đề xuất của người soạn; khác ADR-0163 Đ6, vì lý do không còn là thử nghiệm).
- Mỗi lần xoá phải **xác nhận lại danh tính** ngay trước khi chạy. Hôm nay chưa có cơ chế sẵn; kế hoạch thi công chốt (giống ADR-0163 Đ1).
- Người được Toàn quyền cấp quyền «Xoá» ở Đợt 1 (Quản trị, Kế toán, Quản lý bán hàng) **không** xoá vĩnh viễn được. Tác nhân tự động và trợ lý AI không chạy được lệnh này (HC 5.11).

## Đ2 — Xoá vĩnh viễn được gì

**Chỉ bản ghi đang ở chỗ chờ của Đợt 1.** Bản ghi chưa qua bước «Xoá» thì không có nút. Toàn quyền khôi phục bản ghi khỏi chỗ chờ theo ADR-0238; đã xoá vĩnh viễn thì không khôi phục được.

**Không bao giờ xoá được** (máy từ chối, nói rõ lý do):

1. Nhật ký (`audit_log`) và sổ xoá ở Đ4, kể cả bằng chính lệnh này.
2. **Con người:** tài khoản đăng nhập, và hồ sơ của người đã từng có tài khoản hay từng là người thao tác trong nhật ký. Lý do: Hiến chương 4.5 (nghỉ việc là ngưng, không xoá người), và nhật ký trỏ tới người làm (`audit_log.staff_id`), nên xoá người là mất câu trả lời «ai xoá gì». Muốn gỡ nội dung cá nhân của người đó thì dùng phiếu yêu cầu xoá theo 5.24. Hồ sơ chưa từng là người thao tác (ví dụ khách lẻ, tổ chức chỉ làm bên đặt) thì xoá được như bản ghi khác, nếu qua mục 6 (đề xuất của người soạn).
3. Tài khoản Toàn quyền đang bấm, tài khoản Toàn quyền cuối cùng, hồ sơ công ty chủ (giữ như ADR-0164).
4. Cấu trúc và bảng mã hệ thống (bảng, trigger, mã quyền, mã trạng thái).
5. **Bản ghi có tiền hoặc chứng từ đã ra ngoài** (chủ chọn (a) ngày 2026-12-01). Danh sách **tối thiểu**; kế hoạch thi công đếm đủ qua view công bố của từng module chủ, và không được đọc hẹp hơn:
   - dòng sổ công nợ, bút toán, điều chỉnh: `bil_posting`, `bil_debt_line`, `bil_accounting_entry`, `bil_adjustment_request`, `order_money_adjustment`;
   - lần thu và chứng từ thu: `bil_payment_receipt`, `bil_receipt_proof` (ảnh biên lai chuyển khoản), `bil_receipt_recon`, `bil_receipt_bank_txn`;
   - khoản nộp của đại lý: `bil_agent_remittance`, `bil_remittance_proof`;
   - hoàn tiền, cọc: `bil_outside_refund`, `bil_deposit_approval`;
   - vé đã cấp hoặc đã gửi khách: `vdt_ticket`, `vdt_delivery`;
   - chuyến đã kết thúc có chi phí: `vc_trip_cost_line`;
   - biên nhận, phiếu đã xuất gửi khách (nhật ký `exported_png`, `exported_pdf`);
   - điều khoản hợp đồng với đối tác, nhà cung cấp nếu bản ghi có (kế hoạch đếm; người soạn chưa tìm bảng tương ứng).

   **Hệ quả:** đơn đã có tiền nằm mãi ở chỗ chờ, ẩn với mọi người trừ Toàn quyền, không bao giờ xoá vĩnh viễn được.
6. **Bản ghi còn được dữ liệu sống trỏ tới** (điều kiện (2) của bản sửa Hiến pháp): ví dụ hồ sơ còn là bên đặt của một đơn chưa xoá vĩnh viễn; dịch vụ, dòng chính sách hay mức cấu hình còn được một dòng đơn hoặc một bản chụp của đơn khác dùng (HC 5.2, 5.6). Máy từ chối và nói rõ còn vướng gì, ví dụ «Còn 3 đơn đang trỏ tới hồ sơ này». Dòng gốc của bản ghi đã xoá vĩnh viễn không tính là dữ liệu sống.

## Đ3 — Một lần xoá làm gì

Trong **một lô**, tất cả hoặc không:

1. **Dòng gốc giữ lại:** mã định danh, mã hiện cho người (ví dụ mã đơn `TD-…`), dấu «đã xoá vĩnh viễn», thời điểm xoá. Mọi cột nội dung khác về rỗng. Lý do: nhật ký trỏ tới dòng gốc bằng khoá liên kết (Bối cảnh), và mã đã cấp không được cấp lại (Đ5 mục 6). Khớp điều kiện (4) của bản sửa Hiến pháp và ngoại lệ đề xuất ở Hiến chương 5.5.
2. **Mọi dòng phụ thuộc bị xoá**: chỉ những dòng **thuộc riêng** bản ghi này (ví dụ với đơn: dịch vụ, chặng, hành khách, ghi chú, ảnh bàn giao), theo danh sách khai sẵn của từng module chủ qua `index.ts`. Không bao giờ xoá dòng của một bản ghi khác (bản ghi khác còn trỏ tới thì đã bị Đ2 mục 6 chặn). Không dùng `CASCADE`. Danh sách đầy đủ do kế hoạch đếm; **chưa đếm** số bảng.
3. **Tệp đính kèm** (kho R2) không nằm trong lô ghi (HC 5.16): gỡ sau khi lô thành công; lô ghi một trạng thái chờ gỡ để thấy được và gỡ lại được khi lỗi.
4. Sau khi xoá, `audit-invariants` vẫn đạt: không dòng mồ côi, sổ không lệch. Một lần xoá không giữ được điều này thì bị từ chối (giữ ADR-0163 Đ3).
5. Nhật ký cũ của bản ghi **giữ nguyên**; bản ghi biến mất, lịch sử thao tác về nó thì không (xem Hệ quả về nội dung còn lại trong nhật ký).

## Đ4 — Sổ xoá

Mỗi lần xoá ghi một dòng vào một sổ mới, trong cùng lô: ai xoá vĩnh viễn, lúc nào, lý do, loại dữ liệu, mã bản ghi, ai đã đưa bản ghi vào chỗ chờ và lúc nào (lấy từ Đợt 1), số dòng đã xoá theo từng bảng. Sổ chỉ mang mã, không mang nội dung bị xoá (theo cách của 5.24). Chỉ Toàn quyền đọc. Sổ chỉ-thêm: trigger cấm sửa và cấm xoá, **kể cả khi có vé xoá**.

## Đ5 — Mọi đường khác vẫn bị chặn (giữ ADR-0163 Đ5)

1. Trigger chặn xoá chỉ nhường khi có **vé xoá** ghi trong cùng lô với câu xoá, và vé bị huỷ ở cuối lô. Xoá bằng đường khác trong mã, hay gõ SQL tay mà không có vé, vẫn bị từ chối.
2. Cần **một migration mới** thay các trigger chặn xoá đang có, vì migration đã áp không được sửa; kèm bài chứng minh cấu trúc trước và sau chỉ khác điều kiện nhường vé. Số trigger: đếm thô 1/12 có 171 câu `BEFORE DELETE` và 70 câu `DROP TRIGGER` trong `migrations/` (chưa trừ trigger đã bỏ hay dựng lại); ADR-0163 ước khoảng 100. Kế hoạch đếm chính xác trên lược đồ hiện hành.
3. **Trigger chặn sửa và ràng buộc trên dòng gốc** cũng phải nhường cho vé xoá ở bước ghi rỗng (Đ3 mục 1): bảng `orders` có trigger `BEFORE UPDATE` ở ít nhất 14 migration (`0007`, `0008`, `0034`, `0044`, `0133`, `0136`, `0138`, `0141`, `0143`, `0144`, `0146`, `0175`, `0184`, `0187`), cùng các cột `NOT NULL` và `CHECK`. Kế hoạch chọn: cho các cột đó nhận giá trị rỗng khi có dấu «đã xoá vĩnh viễn», hay ghi một giá trị giữ chỗ đã định; và làm như vậy cho bảng gốc của mọi loại bản ghi xoá được.
4. Mỗi module tự khai câu xoá của mình qua `index.ts`; một lệnh ở gốc lắp ráp ghép thành một lô (ADR-0002, HC 5.3). Module cũ còn ngoại lệ kiến trúc thì kế hoạch nói rõ cách làm.
5. Màn hình theo thứ tự: chọn bản ghi trong chỗ chờ → xem trước toàn bộ phần sẽ bị xoá kèm số đếm → nhập lý do → gõ lại mã bản ghi → xác nhận lại danh tính. Số đếm đổi sau lúc xem trước thì từ chối (giữ ADR-0163 Đ5).
6. **Mã không cấp lại:** hôm nay mã đơn sinh bằng số lớn nhất trong ngày cộng một (`src/modules/orders/repository.ts`, câu chèn đơn), nên nếu dòng gốc mất thì đơn sau sẽ nhận lại mã của đơn đã xoá, trong khi biên nhận đã gửi khách vẫn mang mã đó. Dòng gốc giữ mã (Đ3 mục 1) chặn việc này; bài kiểm ghim lại (tiêu chí 6).

## Đ6 — Thứ tự

1. Bản sửa Hiến pháp và Hiến chương hệ thống được ghi nhận ở kho luật gốc, qua 7 ngày, chốt, ghi CHANGELOG, gắn tag. Theo đường A (chủ chọn 1/12): cùng một lần phát hành (tag mới) với phần hợp nhất luật thực thi và Hiến chương v2.0.0, hai phần này đã gộp vào main kho gốc trên GitHub từ tháng 10 nhưng chưa gắn tag (tệp đề xuất B.1, B.3).
2. Nâng ghim `playbook/` lên tag đó một lần. **Tới lúc này ADR này mới trình duyệt được**, kèm trang ghép.
3. Đợt 1 (ADR-0238) đã thi công và chạy.
4. Xây và thử trên **bản Development** (ADR-0162). Bản này **chưa dựng xong** (kiểm 1/12: `wrangler.dev.jsonc` còn mã cơ sở dữ liệu toàn số 0; chủ chưa làm Task 7 của kế hoạch ADR-0162). Đường A cũng cần bản này trước khi nâng ghim (Hiến pháp v4 N2).
5. Diễn tập khôi phục đạt (HC-5.19), vì đó là đường lui duy nhất.
6. Lên bản chính thức, công tắc tắt; Toàn quyền tự bật.

## Đối chiếu

- **Theo Oracle:** bất biến sát nơi giữ dữ liệu (nguyên lý 3) và vết kiểm toán đầy đủ. Theo hiểu biết của người soạn (chưa đối chiếu tài liệu Oracle), Oracle không cho xoá giao dịch đã ghi sổ; dữ liệu cũ dọn bằng chương trình dọn có tên, theo chính sách lưu giữ, do quản trị chạy, có vết. ADR này đi cùng hướng: một lệnh có tên, chỉ một vai, không chạm sổ, sổ xoá không xoá được.
- **Theo MWG:** T3 kiểm soát bằng thiết kế: giới hạn ở trigger và vé xoá, không ở lời hứa của người bấm; T2 một sự thật: dòng gốc giữ mã nên nhật ký, sổ xoá và chứng từ đã gửi vẫn chỉ về một chỗ.
- **Kernel 18:** dòng 4, 5, 8, 12; tờ khai sửa cùng lần lưu khi thi công.
- **Chọn:** xoá nội dung và dòng phụ thuộc, giữ dòng gốc chỉ còn mã, dấu và thời điểm xoá; từ chối bản ghi có tiền và bản ghi còn được dữ liệu sống trỏ tới. Vừa đúng lời chủ (dữ liệu mất hẳn, vẫn biết ai xoá gì) vừa không phá nhật ký, mã và sổ. Hợp quy mô: thêm một sổ và một công tắc, không thêm dịch vụ mới.

## Hệ quả chủ cần biết

- **Xoá vĩnh viễn là mất.** Đường lui duy nhất là điểm khôi phục của cơ sở dữ liệu: đưa **cả** cơ sở dữ liệu về lúc đó, mất mọi dữ liệu mới sau đó, và chỉ trong thời hạn nhà cung cấp giữ (**chưa kiểm** số ngày với gói đang dùng). Tệp trong kho R2 theo hiểu biết của người soạn không có điểm khôi phục (**chưa kiểm**).
- **«Mất hẳn» không trọn vẹn.** Nhật ký cũ của bản ghi còn nguyên, gồm họ tên người đã được ghi (5.20, ngoại lệ họ tên) và, ở một số dòng nhật ký cũ trước luật hiện hành, cả số điện thoại (`src/CLAUDE.md`, nhật ký cũ chưa được dọn). Ngoài Nền tảng còn bản sao mà lệnh này không với tới: ảnh, PDF đã xuất về máy người dùng, tin đã gửi khách, bản sao lưu. Bên trong Nền tảng, các bản chép khác (thông báo, Bảng tin, phiếu chống ghi trùng) **chưa liệt kê hết**; kế hoạch phải liệt kê.
- **Người không xoá vĩnh viễn được** (Đ2 mục 2): tài khoản thử và hồ sơ nhân viên thử chỉ nằm ở chỗ chờ, ẩn với mọi người trừ Toàn quyền.
- **Đơn có tiền không xoá vĩnh viễn được** (chủ chọn (a)).
- **Phải xoá theo thứ tự:** đơn trước, hồ sơ và cấu hình sau (Đ2 mục 6).
- **Dịch vụ lấy từ Google Sheet:** xoá vĩnh viễn một dịch vụ còn trên Sheet thì lần đồng bộ sau sẽ tạo lại nó (mã tour từ Sheet là khoá tự nhiên, HC 2.1a). Muốn mất hẳn thì bỏ khỏi Sheet trước.
- Đường dẫn, mã QR đã gửi khách trỏ tới bản ghi đã xoá sẽ báo không còn dữ liệu.
- Một phiên Toàn quyền bị lộ vẫn gây hại được; Đ1, Đ2 và Đ5 thu hẹp chứ không xoá hết rủi ro.

## Việc kèm khi thi công

Migration thay trigger chặn xoá, trigger chặn sửa và ràng buộc trên dòng gốc (Đ5), sổ xoá (Đ4); Phần I `docs/ARCHITECTURE.md` 5.5 trỏ về ngoại lệ có tên của Hiến chương chung nếu Phần I chưa rút, và bảng thi hành; `CLAUDE.md` §7 (câu «không xoá cứng … ngoại lệ có tên duy nhất» thêm lệnh này; tệp luật, chủ duyệt); `docs/kernel-18.md` dòng 4, 5, 8, 12; `docs/SO-HANG-RAO.md` (vé xoá, sổ xoá, cổng phát hành của tiêu chí 12); `docs/data-dictionary.json`; bản đồ quyền và bài ghim quyền; rà các bài `src/migrations-*.test.ts` nói về chặn xoá và chặn sửa; `scripts/audit-checks.mjs` thêm luật cho dòng gốc đã xoá; chữ giao diện qua bảng tham chiếu (`docs/BANG-THAM-CHIEU.md`), tên nút chờ chủ chọn (gợi ý: «Xoá vĩnh viễn»).

## Tiêu chí nghiệm thu

1. Mọi quyền trừ Toàn quyền gọi lệnh xoá vĩnh viễn đều bị từ chối, kể cả người đã được cấp quyền «Xoá» ở Đợt 1. Công tắc tắt thì Toàn quyền cũng bị từ chối.
2. Bản ghi chưa ở chỗ chờ thì bị từ chối, câu báo nói rõ.
3. `DELETE` trên một bảng có chặn, không có vé xoá, bị cơ sở dữ liệu từ chối; `UPDATE` ghi rỗng dòng gốc không có vé cũng bị từ chối (quan sát chặn thật, ghi sổ hàng rào).
4. Xoá vĩnh viễn một đơn sạch tiền có dịch vụ, chặng, hành khách: mọi dòng phụ thuộc mất; dòng gốc còn mã đơn, dấu đã xoá và thời điểm xoá, không còn nội dung; nhật ký của đơn còn nguyên; sổ xoá có đúng một dòng với số đếm khớp; `audit-invariants` đạt.
5. Đơn có bất kỳ dòng nào ở Đ2 mục 5 bị từ chối, câu báo nói rõ còn vướng gì.
6. Xoá vĩnh viễn đơn có mã lớn nhất trong ngày, rồi lập đơn mới cùng ngày: đơn mới **không** nhận lại mã cũ.
7. Tài khoản hoặc hồ sơ đã từng là người thao tác trong nhật ký bị từ chối; sau mọi lần xoá, không dòng nhật ký nào trỏ tới người không còn.
8. Hồ sơ còn là bên đặt của một đơn chưa xoá vĩnh viễn, hoặc dịch vụ, dòng chính sách còn được dòng đơn hay bản chụp khác dùng, bị từ chối; xoá xong đơn đó thì hồ sơ xoá được.
9. Nhật ký và sổ xoá không sửa, không xoá được, kể cả khi có vé xoá. Sổ xoá không chứa tên, số điện thoại hay nội dung bản ghi.
10. Một câu trong lô hỏng thì không dòng nào bị xoá, dòng gốc không đổi.
11. Gỡ tệp R2 lỗi thì trạng thái chờ gỡ hiện cho Toàn quyền và gỡ lại được.
12. Cổng phát hành (`npm run trien-khai`) đỏ khi bản phát hành có lệnh xoá vĩnh viễn mà mục HC-5.19 ở `docs/quyen-hoan.json` còn mở (điều kiện (6); quan sát chặn thật, ghi sổ hàng rào).

## Câu đã hỏi chủ và trả lời

Chủ 2026-12-01, ở phiên gốc (chuyển nguyên văn): *«Đợt 2 theo khuyến nghị cả hai câu»*.

1. **Đợt 2 – câu 1.** Bản ghi có tiền: **chủ chọn (a), từ chối**. Không chọn: (b) xoá phần không thuộc tiền sau khi kế toán xác nhận; (c) cho xoá cả tiền.
2. **Đợt 2 – câu 2.** Đường để luật sửa có hiệu lực: **chủ chọn A** (một lần phát hành gộp ở kho gốc, nâng ghim một lần).

Chủ xác nhận thêm khi chốt chữ Phần A của tệp đề xuất (trước ngày bắt đầu đếm 7 ngày): đi đường sửa thẳng Hiến chương 5.5 và 4.2a thay cho lệch có chủ ý (A.8 mục 3). Câu trả lời trên có trước điểm này nên không tính là đã xác nhận nó.

Đề xuất của người soạn, chủ bác được khi duyệt: mặc định tắt bằng công tắc, không hạn dùng (Đ1); hồ sơ chưa từng là người thao tác thì xoá được (Đ2 mục 2).
