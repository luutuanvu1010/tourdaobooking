# ADR-0254 — Cài đặt theo điểm đến: khung giờ đón, ngày bắt đầu thu phí đưa đón, chữ trên ảnh gửi khách

- **Trạng thái:** **accepted** 2026-12-09 — chủ dự án gõ trực tiếp trong khung trò chuyện của phiên thi công bản 2, nguyên câu duyệt mẫu: «Duyệt ADR-0254; cho phép xây trên HC-5.19, có ghi lý do.» (khoá `xay_tren_cho_phep_adr_0254` ở `docs/quyen-hoan.json`). Chủ không chọn khác nên nhận phương án ADR đề nghị: chữ giao diện phương án đầu, khung giờ đón không thêm khoá chống ghi đè. AI soạn, không tự duyệt (Hiến pháp N3); trước khi duyệt đã qua hai vòng người kiểm dữ kiện độc lập (chỉ đọc), vòng hai đạt.
- **Loại:** việc lớn (dữ liệu: hai bảng chính sách thêm cột; tiền: ngày bắt đầu thu phí đưa đón). **Cửa:** hai chiều có điều kiện (xem «Hoàn tác»).
- **Số quyết định chạm quyền/dữ liệu trong lượt duyệt:** 3 (Đ1, Đ2, Đ3), đúng trần; kèm trang ghép `docs/superpowers/specs/2026-12-08-diem-den-luot-2/TRANG-GHEP.md` vì hai bảng chính sách dùng chung nhận thêm một chiều dữ liệu.
- **Xây trên lỗ đang hở: HC-5.19** (sao lưu, khôi phục thử theo lịch; `docs/quyen-hoan.json`). Lý do xin xây: hai migration chỉ THÊM hai cột (mã điểm đến rỗng được, cờ «dùng giá trị chung» mặc định 0) vào hai bảng chính sách chỉ-thêm cùng trigger siết; mọi dòng đang có giữ nguyên và vẫn là giá trị chung; không gieo dòng riêng nào; không chạm sổ tiền. Phần cơ sở dữ liệu đã diễn tập khôi phục đạt ngày 2026-12-03.
- **Dựa trên:** bản thiết kế `docs/superpowers/specs/2026-12-08-diem-den-design.md` (chủ duyệt 8/12, lát E, F, mục 5); kế hoạch `docs/superpowers/plans/2026-12-08-diem-den-ban-2-cai-dat-theo-diem-den.md`; ADR-0253 của bản 1 phần ba (trục «Điểm đến», đề xuất lúc soạn, chủ duyệt cùng ngày 9/12; nhánh `claude/diem-den-ban-1-999e07`). Tên ADR-0253 dùng: bảng `loc_destination`, view `v_loc_destination` (`code`, `name`, `active`, `is_default`, `brand_line`, `tagline` — hai cột chữ gieo đúng hai câu đang viết cứng), cột `orders.destination_code`. Tên nào đổi khi ADR-0253 duyệt thì ADR này theo tên đó.
- **Mở rộng (không sửa chữ):** ADR-0134 Đ5 (một bộ khung giờ đón cho mọi dịch vụ → chung hoặc riêng theo điểm đến; người đọc, người đổi theo Đ6 và ADR-0154 giữ nguyên); ADR-0214 Đ3 (ngày bắt đầu áp là công tắc phí → công tắc theo điểm đến). ADR-0203 ĐB1, ĐB2 đã bị ADR-0214 thay, chỉ còn là gốc lịch sử. ADR-0218 (cách tính phí từ giá gốc theo dịch vụ, giảm theo cấp, chương trình miễn phí) **giữ nguyên**.
- **Điều kiện thi công:** chỉ viết mã khi bản 1 phần ba đã vào bản chính.

## Bối cảnh (đọc mã ở bản chính `aaafad79b`, 9/12/2026)

- `ord_pickup_slot_policy` (migration 0115, module `orders`): mỗi dòng một bộ khung giờ đón và câu lưu ý; `slots_json`, `note` bắt buộc; `valid_from_at UNIQUE` cho cả bảng; chỉ thêm. Hàm đọc `slotPolicy` lấy dòng mới nhất đã hiệu lực của cả bảng. Ba chỗ đọc ở máy chủ: route đọc và route ghi `…/cai-dat/khung-gio-don`, cổng đổi giờ đón trong `POST /api/orders/:id/quyet-dinh`. Hai chỗ đọc ở giao diện: form đặt đơn, hộp xác nhận đơn. Route ghi KHÔNG có khoá đọc-rồi-ghi: hai người lưu liền nhau thì người sau thắng.
- **Hôm nay không có màn nào đặt khung giờ đón:** route ghi chỉ được gọi từ API và bài e2e.
- `prc_transfer_fee_start` (migration 0165, module `pricing`): mỗi dòng một ngày bắt đầu thu (rỗng = tắt phí); `valid_from_at UNIQUE` cho cả bảng; câu đọc lấy dòng mới nhất của cả bảng, không lọc theo lúc hiệu lực. Chỗ đọc: `ngayBatDauApPhiDon` (gọi từ `tinhPhiNhap`, bảy chỗ gọi trong `orders`, và route `GET /api/orders/phi-don-ap`), ba chỗ trong `phi-don-route.ts` (màn bảng phí, đặt ngày, «Thử tra»); `docBangPhiDonChoDon` cũng đọc nhưng chỉ còn bài kiểm cũ gọi. Lệnh đặt ngày có khoá đọc-rồi-ghi theo mốc dòng mới nhất CẢ BẢNG. Màn «Phí đưa đón» (`web/phi-don.ts`) có ô đặt ngày.
- `scripts/audit-checks.mjs` không đọc hai bảng này.
- Ảnh gửi khách: hai câu «Tour Đảo Nha Trang», «Trải nghiệm biển đảo tuyệt vời tại Khánh Hòa» viết cứng ở `src/shared/order-confirmation.ts` (chạy ở trình duyệt, dựng từ `ReceiptDto`), **chỉ dùng ở đầu ảnh mẫu đối tác**. Ảnh mẫu nội bộ, khách lẻ in tên công ty từ hồ sơ công ty, không có khẩu hiệu. Bài `src/bang-tu-giao-dien.test.ts` đang đọc hằng `KHAU_HIEU`. Module `receipt` không có bảng, chỉ đọc dữ liệu `orders` trả.
- `pricing` không được đọc `locations` (danh sách cạnh); `orders` được.

## Quyết định

**Đ1 — Khung giờ đón theo điểm đến.**
1. `ord_pickup_slot_policy` thêm `destination_code` (rỗng được) và `use_common` (0/1, mặc định 0). Dòng mã rỗng là «chung»; dòng đang có giữ rỗng. Dòng chung không mang `use_common = 1`. Trigger: mã phải có trong `v_loc_destination`.
2. **Luật tra (một hàm, trong `orders`):** dòng hiệu lực mới nhất mang mã của điểm đến cần tra; không có, hoặc dòng đó mang `use_common = 1`, thì dòng chung hiệu lực mới nhất; dòng chung hỏng hay không có thì bộ dự phòng `KHUNG_MAC_DINH`. Dòng riêng hỏng thì rơi về dòng chung.
3. **Quay về chung:** thêm một dòng của điểm đến mang `use_common = 1`. Từ đó điểm đến tra ra dòng chung hiện hành, kể cả khi dòng chung đổi về sau. Dòng này vẫn phải điền hai ô bắt buộc: máy chủ chép bộ khung và câu lưu ý của dòng chung lúc ghi (máy mới không đọc chúng).
4. **Nơi đọc nhận điểm đến của ĐƠN:** form đặt đơn, hộp xác nhận, cổng đổi giờ đón. Hàm tra nhận điểm đến là tham số bắt buộc. Lưu đơn hôm nay không kiểm khung giờ đón; bản này không đổi điều đó.
5. **Màn mới:** khối đặt khung giờ đón (chung và riêng, kèm nút quay về chung) đặt ở màn «Điểm đến» của bản 1. Đây là dựng phần màn mới, vì hôm nay chưa có màn nào đặt khung giờ đón.
6. **Route:** `GET /api/cai-dat/khung-gio-don?diemDen=` nhận một mã (tra riêng rồi chung), `chung` (đúng dòng chung), hoặc vắng (điểm đến mặc định); trả thêm `rieng`. `POST` nhận thêm `diemDen` (mã hoặc rỗng = chung) và `dungChung`. Ô quyền `settings.ops` giữ nguyên. Nhật ký `pickup_slot_policy_changed` mang tên điểm đến.

**Đ2 — Ngày bắt đầu thu phí đưa đón theo điểm đến (chạm tiền).**
1. `prc_transfer_fee_start` thêm `destination_code`, `use_common` như Đ1. Dòng đang có giữ rỗng, là ngày chung.
2. **Luật tra (một hàm, trong `pricing`):** như Đ1 mục 2, giữ đúng hành vi hôm nay là không lọc theo lúc hiệu lực. `ngayBatDauApPhiDon` nhận điểm đến là tham số bắt buộc; `tinhPhiNhap` nhận điểm đến của đơn và truyền xuống. `pricing` không đọc bảng hay view của `locations`.
3. **Kiểm mã điểm đến ở `pricing`:** gốc lắp ráp tiêm một hàm trả danh sách mã điểm đến và mã mặc định, đúng khuôn `vungDon` đang tiêm cho các route phí đưa đón hôm nay. Không thêm cạnh module. Bảng của `pricing` không có trigger kiểm mã (thân trigger chỉ đọc view của module được phụ thuộc, ADR-0024 điều 5): kiểm mã ở bảng này **dựa vào máy chủ**.
4. **Quay về chung:** dòng `use_common = 1`, ô ngày chép ngày chung lúc ghi (cùng lý do Đ1 mục 3).
5. **Phí của đơn đã xác nhận không tính lại** khi ngày riêng đổi (giữ luật chụp hôm nay).
6. **Route:** `POST /api/pricing/phi-don/bat-dau-ap` thêm `diemDen`, `dungChung`; `GET /api/orders/phi-don-ap?diemDen=` (vắng = mặc định); màn «Phí đưa đón» thêm ô chọn điểm đến, và «Thử tra» nhận điểm đến. Ô quyền `admin.manage` giữ nguyên. Nhật ký `prc_transfer_fee_start_set` mang tên điểm đến.
7. **Khoá chống ghi đè theo phạm vi:** lệnh đặt ngày so mốc dòng mới nhất CỦA ĐÚNG PHẠM VI đang sửa (một điểm đến, hoặc chung), không còn của cả bảng. Hai người sửa hai phạm vi khác nhau không chặn nhau; cùng phạm vi thì người sau nhận 409 như hôm nay. Khoá duy nhất `valid_from_at` của cả bảng giữ nguyên; mốc dòng mới vẫn là «lúc ghi hoặc mới nhất cả bảng + 1 ms», nên hai phạm vi ghi trong cùng một mili-giây (rất hiếm) thì người sau nhận 409 và thử lại.

**Đ3 — Chữ trên ảnh gửi khách mẫu đối tác theo điểm đến.**
1. **Chỉ ảnh mẫu đối tác** (chỗ duy nhất đang dùng hai câu viết cứng) nay đọc «Dòng thương hiệu» và «Khẩu hiệu» của điểm đến của đơn. Hai hằng gỡ khỏi `src/shared/order-confirmation.ts`; bài `src/bang-tu-giao-dien.test.ts` đổi sang soát chữ gieo của điểm đến thay cho hằng.
2. Máy chủ dựng hai câu: `orders` đọc từ `v_loc_destination` (cạnh `orders → locations` đã có) và trả trong dữ liệu đơn cho `receipt`; `ReceiptDto` thêm `thuongHieu`, `khauHieu`. Điểm đến chưa điền thì máy chủ điền của điểm đến mặc định; không in dòng trống. `receipt` không thêm cạnh.
3. Ảnh mẫu nội bộ và khách lẻ không đổi (vẫn in tên công ty từ hồ sơ công ty, không khẩu hiệu). Muốn ảnh khách lẻ cũng đổi theo điểm đến thì là quyết định khác, chưa nêu ở đây.

### Điều đi kèm (không phải quyết định mới)

- **Giữ chung cho mọi điểm đến, có tên:** mốc xếp xe và mười hai luật tài xế, xe (`vc_dispatch_policy`); ba công tắc giờ đón (ADR-0193, ADR-0227, ADR-0228); mức giảm phí theo cấp; chương trình miễn phí phạm vi «mọi dịch vụ»; cấp đại lý. Có bài kiểm ghim «đơn hai điểm đến nhận cùng giá trị». Mở lại khi một nơi thật sự cần khác: một việc riêng, một ADR riêng.
- **Khung giờ đón giữ cách chống ghi đè như hôm nay** (không thêm khoá đọc-rồi-ghi). Kế hoạch ca (h) Task 1 đòi 409 khi hai người lưu cùng điểm đến; hôm nay route khung giờ không có khoá đó, thêm vào là hành vi mới ngoài phạm vi. AI tự quyết, chủ bác được.
- **Một điểm đến** (hôm nay): mọi màn và kết quả y như trước; màn cài đặt không có ô chọn điểm đến.

## Chữ trên màn

| Chỗ | Chữ (phương án đứng đầu là khuyến nghị; chủ không chọn thì dùng phương án đầu) |
|---|---|
| Lựa chọn đầu của ô điểm đến ở màn cài đặt | «Chung cho mọi điểm đến» (đã chốt 8/12) |
| Dòng báo điểm đến đang theo giá trị chung | «Dùng giá trị chung» (đã chốt 8/12) |
| Nút đặt giá trị riêng | «Đặt riêng cho điểm đến này» · «Đặt riêng» |
| Nút quay về chung | «Quay về giá trị chung» · «Dùng lại giá trị chung» |
| Hai ô ở màn «Điểm đến» | «Dòng thương hiệu», «Khẩu hiệu» (đã chốt 8/12) |

## Không làm lần này

Phân quyền theo điểm đến; xe theo điểm đến; báo cáo tiền theo điểm đến; tách mốc xếp xe; kiểm khung giờ đón khi lưu đơn; chữ điểm đến trên ảnh khách lẻ.

## Đối chiếu

- **Oracle:** cấu hình thay cho sửa lõi (Oracle 5) — giá trị riêng là dòng chính sách có ngày hiệu lực, tra theo bậc «riêng rồi chung» như Oracle tra giá trị cài đặt theo đơn vị rồi về mức toàn hệ thống. Lệnh và dấu vết (Oracle 2) — mọi lần đặt riêng, quay về chung đi qua route có kiểm quyền và nhật ký. Luật sát dữ liệu (Oracle 3) — trigger ở bảng của `orders`; ở `pricing` chỉ máy chủ (lệch có tên, Đ2 mục 3).
- **MWG:** một sự thật (T2) — mỗi chính sách một hàm tra; chữ thương hiệu một nơi (`loc_destination`). Chủ sở hữu rõ (T5) — mỗi module giữ cột của bảng mình; `pricing` nhận mã như tham số.
- **Chọn:** thêm cột vào bảng đang có, không bảng mới; đúng quy mô một hai điểm đến, ~30 nhân viên.
- **Kernel 18:** dòng 10 (chính sách có hiệu lực theo điểm đến). Tờ khai sửa cùng lần lưu thi công.

## Hệ quả chủ cần biết

- Mở điểm đến mới chỉ còn là nhập dữ liệu: điểm đến chưa đặt riêng tự theo giá trị chung.
- Đặt ngày thu phí riêng cho một điểm đến ở tương lai thì đơn của điểm đến đó xác nhận trước ngày ấy không có phí đưa đón, đơn nơi khác vẫn có.
- Lần đầu có chỗ trên màn để đặt khung giờ đón (ở màn «Điểm đến»).
- Ảnh khách lẻ không mang chữ của điểm đến (Đ3 mục 3).
- Có hai migration, nên lần triển khai có bước áp thay đổi dữ liệu. Số 0216, 0217 do phiên điều phối giữ cho bản này lúc giao việc (bản chính hôm nay dừng ở 0204); số thật kiểm lại lúc thi công theo `CLAUDE.md` §10.

## Hoàn tác

Bản cũ đọc dòng mới nhất của cả bảng (không biết cột điểm đến). Nếu đã có dòng riêng của một điểm đến, sau khi phát hành lại bản cũ dòng đó thành giá trị cho MỌI đơn; với phí đưa đón, phí đã chụp lên đơn xác nhận thì không tính lại. Vì vậy làm đúng thứ tự:

1. **Trên bản mới, trước khi phát hành lại bản cũ:** chép giá trị chung đang hiện hành (bộ khung giờ đón và câu lưu ý; ngày bắt đầu thu phí), rồi lưu lại đúng giá trị đó ở lựa chọn «Chung cho mọi điểm đến» của cả hai chỗ. Dòng chung vừa ghi thành dòng mới nhất của cả bảng.
2. Kiểm trên bản mới: `GET /api/pricing/phi-don` (trường `batDauAp.ngay`) và `GET /api/cai-dat/khung-gio-don?diemDen=chung` ra đúng giá trị chung. Hai lệnh này chỉ đọc dòng chung, nên không chứng minh dòng mới nhất cả bảng là dòng chung; điều đó do bước 1 bảo đảm (dòng mới luôn lấy mốc mới nhất cả bảng + 1 ms) cùng điều kiện ở bước 4.
3. Phát hành lại bản trước, rồi kiểm lại bằng `GET /api/pricing/phi-don` và `GET /api/cai-dat/khung-gio-don` (bản cũ đọc dòng mới nhất cả bảng): đây là bước xác nhận thật.
4. Không ai lưu cài đặt riêng nào giữa bước 1 và bước 3. Dòng riêng để nguyên, bản cũ không còn đọc tới.

## Tiêu chí nghiệm thu

1. Chưa đặt riêng: khung giờ đón và ngày thu phí của đơn điểm đến thứ hai bằng giá trị chung; sổ vàng phí đưa đón không đổi đáp án.
2. Đặt khung giờ riêng cho điểm đến thứ hai: đơn của nó theo khung riêng (form và cổng đổi giờ đón), đơn Khánh Hoà theo khung chung; thêm dòng «dùng chung» thì quay về khung chung, kể cả khi khung chung đổi sau đó.
3. Ngày thu phí riêng ở tương lai cho điểm đến thứ hai: đơn của nó xác nhận hôm nay không có phí; đơn Khánh Hoà cùng ngày có phí như trước; đơn đã xác nhận trước khi đặt không đổi phí.
4. Hai người đặt ngày thu phí cho hai phạm vi khác nhau từ cùng một lần đọc: cả hai được; cùng phạm vi: người sau nhận 409.
5. Ảnh mẫu đối tác của đơn Khánh Hoà y như hôm nay; của đơn điểm đến thứ hai mang chữ của nó, để trống thì mang chữ mặc định; ảnh khách lẻ không đổi; tệp `order-confirmation.ts` không còn hai hằng.
6. Mốc xếp xe, ba công tắc giờ đón, mức giảm phí theo cấp: đơn hai điểm đến nhận cùng giá trị.
7. Người không giữ ô quyền: 403; mã điểm đến lạ: 400.
8. `npm test`, `npm run typecheck`, `npm run test:e2e` xanh; bài soát bất biến đạt; người kiểm độc lập báo đạt.

## Câu duyệt mẫu

«Duyệt ADR-0254; cho phép xây trên HC-5.19, có ghi lý do.»
