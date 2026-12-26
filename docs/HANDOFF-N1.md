# HANDOFF — N1 (nền danh tính: hồ sơ, địa điểm, quyền app)

Đặc tả: `docs/superpowers/specs/2026-09-20-n1-nen-danh-tinh-data-model.md` (đã duyệt 2026-09-20). ADR: `docs/adr/ADR-0001…0008`. Kế hoạch: `docs/superpowers/plans/2026-09-20-n1-a-nen-du-lieu.md` và `…-n1-b-chuyen-quyen.md`.

## TRẠNG THÁI TRIỂN KHAI — Phiên bản 3.126 ĐÃ LÊN PRODUCTION; CÁCH GHI SỔ MỚI ĐÃ CÓ NGÀY BẮT ĐẦU 26/12/2026

- **3.126** (mục «Công nợ với Tour Đảo» của đối tác; đơn «Hoàn thành» còn nợ được tính): 22:54 26/12/2026 giờ Việt Nam, commit `5f905aae4`, Worker `bb000994-92bf-41ca-88fb-d982bdc3a5c8`, không migration, GitHub run 51969193123 xanh. GET công khai: bản 3.126, bảo trì tắt, các trang 200, route mới trả 401 khi chưa đăng nhập. CHƯA xác nhận: `audit-invariants` sau bản này, các màn sau đăng nhập, iPhone thật.
- **Ngày bắt đầu cách ghi sổ mới (ADR-0283): chủ báo đã đặt 26/12/2026** tối cùng ngày, và báo Kế toán đã đồng ý. AI không tự đọc được dòng này trên D1 thật. Đơn đối tác xác nhận từ lúc đặt là đơn dấu 1.
- **KHÔNG lùi về bản trước 3.120 khi đã có đơn dấu 1** (runbook 3.120 mục E). Cần dừng thì bấm «Dừng cách ghi sổ mới».
- Chủ chạy `bang-don-dang-mo-adr-0283.mjs --db remote --ngay 2026-12-26`: 0 nháp phải xem lại; còn 1 đơn đối tác theo cách cũ, TD-20261222-0003, sổ còn tiền khách phía đối tác. Các đơn mở khác chủ báo đã chủ động dọn.
- **Còn theo dõi:** đơn đối tác đầu tiên theo cách mới (Phiếu, thẻ «Đối tác nợ», mục của đối tác phải cùng số), rồi chạy `audit-invariants --db remote`.
- **Bản sau:** câu nhắc trên Phiếu cho người của tổ chức đối tác (có mã QR, không có nút báo đã chuyển); các «Câu còn mở» của ADR-0290; đơn «Hoàn thành» mà Tour Đảo nợ lại chưa có ở thẻ và mục; hai lỗ hạn mức ghi ở mục 3.119; đơn có phí đưa đón mà bên đặt thôi vai thì không sửa được tên, SĐT khách; R-PD-1 báo nhầm địa danh trùng nơi cấp giấy tờ.

## TRẠNG THÁI TRIỂN KHAI (cũ) — Phiên bản 3.124 ĐÃ LÊN PRODUCTION (ADR-0291: «Xoá hẳn» 15 loại trong «Dữ liệu đã xoá»; hai migration 0244, 0245)

Chủ tự chạy `day-len` rồi `npm run trien-khai` tối 26/12/2026. Kiểm bằng lệnh chỉ đọc sau khi phát hành.

- Ngày giờ: 2026-12-26 21:13 (giờ Việt Nam; `wrangler deployments list`, 14:13:37Z), phiên bản Worker `7fb563da-f199-4d23-8bb0-d6095086dee2`. Ngay trước (3.123): `3242486c-f72a-48a1-833c-54220931d0b1`, 13:38:51Z.
- Commit: 163a7f4b7 (`origin/main`). Kiểm đủ bộ (GitHub): XANH — https://github.com/luutuanvu1010/tourdaobooking/actions/runs/51957203243
- Migration: «No migrations to apply!». GET công khai: bản 3.124; bảo trì còn BẬT lúc 21:14, hẹn tới 21:19.
- «Xoá hẳn» trên bản chạy thật: chủ báo «ok đã xoá được» (tối 26/12). CHƯA xác nhận: `audit-invariants --db remote` sau khi xoá; iPhone thật.
- Việc còn lại của phiên này: (1) xoá hẳn người có tài khoản, chờ chủ chọn A tự đóng vai, quyền trong lô (kế hoạch ADR-0291, nhật ký); (2) R-PD-1: 2 dòng nhật ký nghi chứa dữ liệu hạng N3, chưa tra; (3) nâng ghim bộ luật lên v5.0.0, cần bản chạy thử; (4) chủ chọn loại cần thêm nút «Xoá» ở `docs/superpowers/specs/2026-12-26-bang-ke-du-lieu-chua-co-nut-xoa.md`; (5) kiểm độc lập phần sửa sau f4e986837.
- Giới hạn: người có tài khoản đăng nhập chưa xoá hẳn được; phần sửa sau f4e986837 chưa qua người kiểm độc lập.

## TRẠNG THÁI TRIỂN KHAI (cũ) — Phiên bản 3.121 ĐÃ LÊN PRODUCTION (ADR-0288: «Xoá hẳn» đơn từ «Dữ liệu đã xoá»; một migration `0243_xoa_han_don`)

Chủ tự chạy `day-len` rồi `npm run trien-khai` ngày 26/12/2026. Các dòng dưới do phiên thi công kiểm bằng lệnh chỉ đọc sau khi phát hành.

- Ngày giờ: 2026-12-26 13:35 (giờ Việt Nam; `wrangler deployments list`, tạo lúc 06:35:58Z), phiên bản Worker `70d790c3-3d6c-4c21-ba4a-28c1bf2793cf`. Bản triển khai ngay trước: `bd46e088-fabd-484d-82f7-dbf6c7439216`, tạo lúc 2026-12-26T03:02:12Z.
- Commit: 975e25618 (`main` = `origin/main`)
- Kiểm trước nhập trên máy: ĐẠT. Kiểm đủ bộ (GitHub): XANH, 13.189 bài — https://github.com/luutuanvu1010/tourdaobooking/actions/runs/51908664732. Có đổi quy trình kiểm: `scripts/cot-tien.mjs` thêm hai cột tiền của `bil_purged_bank_txn`, chỉ siết.
- Lượt thử trên bản sao dữ liệu thật trước khi phát hành (chủ chạy): ĐẠT, xoá hẳn 91/91 đơn.
- Migration: `wrangler d1 migrations list --remote` trả «No migrations to apply!»
- Sau phát hành (GET công khai): `/api/auth/config` trả bản 3.121, bảo trì tắt; `/thung-rac` trả 200. CHƯA xác nhận ở đây: iPhone thật.
- Soát dữ liệu trên bản chạy thật (chủ chạy `audit-invariants --db remote` sau phát hành, dán lại): mọi bất biến đạt, gồm R-ORD-XH-1, R-ORD-XH-2; 7 cảnh báo: R-TC-4 (1), R-PD-1 (2), R-VC-14 (7), R-ORD-12 (1), R-VH-XOA-8 (91), R-PRC-5 (2), R-PRC-MM1 (1).
  - R-VH-XOA-8 (91) là cảnh báo giả, đã tái hiện bằng bài kiểm: lô xoá hẳn gán lại điểm đến và ngày tạo cho dòng rỗng. Luật kiểm nay bỏ dòng `purged_at`. Con số bằng đúng số đơn từng ở Thùng rác nên suy ra chủ đã xoá hẳn cả 91 đơn; chưa đọc thẳng.
  - R-PD-1 (2) CHƯA rõ dòng nào, cột nào, có từ bao giờ: cần tra.
- Lệch có tên: bản sao bộ luật trong dự án còn v2.3.0, nâng ghim dời sau (ADR-0288, mục «Đổi thứ tự ở Đ7»).
- Hoàn tác: mục D của runbook 3.121. Đơn đã xoá hẳn không lấy lại riêng được.

## TRẠNG THÁI TRIỂN KHAI (cũ) — Phiên bản 3.119 ĐÃ LÊN PRODUCTION (ADR-0282: cửa mở vé và hạn mức trả sau chỉ xét nợ với Tour Đảo; ADR-0285: đối tác tự chọn hình thức, vượt hạn mức thì đề xuất trả ngay; ADR-0286: nộp một phần không ghi tiền khách; không migration)

Chủ tự chạy `day-len` rồi `npm run trien-khai` chiều 25/12/2026. Các dòng dưới do phiên trên máy của chủ kiểm bằng lệnh chỉ đọc sau khi phát hành.

- Ngày giờ: 2026-12-25 18:04 (giờ Việt Nam; `wrangler deployments list`, tạo lúc 11:04:28Z), phiên bản Worker `2152d745-5335-4ce3-ae00-e0c9f9f1fb29`
- Commit: b26502470 (`main` = `origin/main`)
- Kiểm trước nhập trên máy: ĐẠT (12.746 bài, e2e 116/116, đo khung gốc). Kiểm đủ bộ (GitHub): XANH — https://github.com/luutuanvu1010/tourdaobooking/actions/runs/51773878774
- Migration: không có; `wrangler d1 migrations list --remote` trả «No migrations to apply!»
- Sau phát hành (GET công khai): `/api/auth/config` trả bản 3.119, bảo trì tắt; sáu trang chính trả 200. CHƯA xác nhận ở đây: kết quả `audit-invariants --db remote` mà `trien-khai` tự chạy; chưa thử trên iPhone thật.
- Lỗ còn mở, định vá ở bản sau: gỡ loại đối tác của hồ sơ còn nợ thì đơn về luật cũ (vé có thể mở sớm, sửa số khách có thể vượt hạn mức); Kế toán sửa tay hoa hồng của đơn trả sau có thể làm nợ vượt hạn mức.
- Hoàn tác: phát hành lại 3.118 là về luật cũ, không có dữ liệu phải lùi.

## RUNBOOK — Phiên bản 3.129, CHƯA PHÁT HÀNH, CHƯA GỘP (gọn giao diện theo vai; ADR-0295 đang «proposed») — không migration

Nhánh `claude/gon-giao-dien-theo-vai`, nền 3.128 trên bản chính (số 3.129 và ngày là TẠM, chỉnh lúc phát hành). Người kiểm độc lập lượt hai (27/12/2026, `4ac1fd3c4`): ĐẠT CÓ ĐIỀU KIỆN, điều kiện là e2e và đo khung do GitHub chạy lúc `day-len` (chọn `c`); chủ đã duyệt lại năm ca sổ vàng đổi nhãn. Hướng dẫn viên KHÔNG có nút «Biên lai khách lẻ». Còn chờ chủ đọc: danh sách «Chữ chờ chủ duyệt» của ADR-0295, dòng «Người bán» trên giấy. Người kiểm độc lập đã đọc lại (việc chạm dữ liệu gửi cho hướng dẫn viên và số «Còn thiếu tiền»). Không migration, không đổi quyền, không đổi công thức tiền. Phát hành: `npm run day-len -- gon-giao-dien-theo-vai`, chọn `c`, rồi `npm run trien-khai`. Bấm thử sau phát hành: (1) Bán hàng mở đơn đối tác còn nợ: nút «Quét QR thanh toán», hộp có «Số cần chuyển» lớn, mã QR, «Xem chi tiết công nợ» đóng sẵn; Kế toán mở cùng đơn: nút «Phiếu công nợ», vẫn xác nhận được khoản nộp; (2) mọi vai: nút «Biên lai khách lẻ», hộp có «Đóng»; dòng khoản thu chuyển khoản: «Ảnh chuyển khoản»; (3) hướng dẫn viên mở đơn đối tác theo cách ghi sổ mới: chỉ thấy số cần thu, vẫn ghi thu được; (4) Bán hàng thường ở Trang chủ: ô «Còn thiếu» ghi «Của tôi»; (5) tài khoản Đối tác: màn Tạo đơn có khối «Bạn trả Công ty (dự kiến)», không chữ «hoa hồng». Lùi bản: lùi mã về 3.128, không đụng dữ liệu. Chi tiết, việc còn nợ và danh sách trường hoa hồng máy chủ còn gửi cho Đối tác: `docs/superpowers/plans/2026-12-27-gon-giao-dien-theo-vai-thi-cong-nhat-ky.md`.

## RUNBOOK — Phiên bản 3.128, ĐANG CHẠY trên production (GET công khai `/api/auth/config` trả `3.128`, kiểm 27/12/2026; giờ phát hành và mã Worker chưa ghi ở đây) (đợt 2c nhập kho nhóm Tdbooking: phần PR 1; ADR-0294) — không migration

Nền 3.127 trên bản chính. `npm run day-len -- nhap-kho-nhom-dot-2c`, chọn `c`, rồi `npm run trien-khai`. Bấm thử: mở một đơn chỉ có vé không đưa đón: không có khối «Đưa đón»; mở một đơn tour: khối còn; Kế toán mở đơn đối tác đã xác nhận: nút tên «Phiếu công nợ», bấm mở phiếu. Lùi bản: lùi mã về 3.127, không đụng dữ liệu. Ba kịch bản Chrome phía văn phòng còn tên nút cũ (`cong-no-smoke`, `khoan-nop-smoke`, `van-phong-lam-thay-smoke`), chưa sửa.

## RUNBOOK — Phiên bản 3.127, CHƯA PHÁT HÀNH (đợt 2b nhập kho nhóm Tdbooking: PR 8; ADR-0293) — không migration

Nền 3.126 trên bản chính (chưa phát hành lúc soạn; bản chạy thật 3.125). `npm run day-len -- nhap-kho-nhom-dot-2b`, chọn `c`, rồi `npm run trien-khai`. Bấm thử: đặt một khoảng «Ngừng bán theo ngày», mở Tạo đơn, chọn ngày trong khoảng: dịch vụ vắng, tìm tên nó thì có câu nói lý do; gõ ngày hôm qua thì không lưu được; không chọn ngày thì lưu được. Lùi bản: lùi mã về 3.126, không đụng dữ liệu. Còn nợ (nhỏ): ô ngày sai chưa viền đỏ; thanh bước vẫn đánh dấu bước Khách đủ khi ngày sai; đổi ngày trúng khoảng thì thẻ đã chọn chưa có cảnh báo trước khi lưu.

## RUNBOOK — Phiên bản 3.126, ĐÃ PHÁT HÀNH 26/12/2026 (mục «Công nợ với Tour Đảo» ở trang Tôi của đối tác) — không migration

Soạn 26/12/2026. Nền: 3.125 (nhập kho nhóm đợt 2a, ADR-0292) trên bản chính. Nhánh `claude/cong-no-voi-tour-dao`. Số và ngày trong nhật ký thay đổi là tạm: có bản khác phát hành trước thì chỉnh.

- **Trước khi phát hành:** không có lệnh nào phải chạy trên bản chạy thật. Bản này chỉ đổi hiển thị, không ghi dòng nào, không đổi công thức.
- **Phát hành:** `npm run day-len -- claude/cong-no-voi-tour-dao`, chờ GitHub kiểm xong, rồi `npm run trien-khai`. Lệnh hỏi áp migration thì DỪNG.
- **Bấm thử sau khi phát hành:**
  1. Tài khoản một đối tác đang còn nợ: mở trang Tôi, mục «Công nợ với Tour Đảo» đứng ngay dưới tên. Tổng bằng hàng của đối tác đó ở thẻ «Đối tác nợ» của Kế toán. Bấm một đơn: Phiếu tự mở, cùng số.
  2. Người quản lý một tổ chức đối tác thấy nhóm mang tên tổ chức; thành viên thấy chữ «chỉ gồm đơn bạn lập».
  3. Tài khoản Bán hàng, Kế toán mở trang Tôi: không có mục này.
  4. «Trả sau của tôi» (đối tác đang được trả sau) chỉ còn hai câu.
- **Lùi bản:** lùi về mã 3.125 bất cứ lúc nào, không đụng dữ liệu. Chỉ muốn trả lại danh sách đơn ở «Trả sau của tôi» thì hoàn nguyên một lần lưu «Trả sau của tôi» giữ hai câu.
- **Đổi cho Kế toán:** thẻ «Đối tác nợ» nay có cả đơn đã «Hoàn thành» còn nợ, nên tổng có thể tăng so với 3.125.
- **Còn mở:** đơn đã «Hoàn thành» mà Tour Đảo cần trả lại đối tác vẫn không có ở thẻ và ở mục (chủ chưa được hỏi); xem thẻ «Tiền đang giữ».

## RUNBOOK — Phiên bản 3.125, ĐÃ PHÁT HÀNH 26/12/2026 (bản chạy thật trả 3.125) (đợt 2a nhập kho nhóm Tdbooking: PR 6, 7; ADR-0292) — không migration

Soạn 26/12/2026, nền 3.124. Nhánh `nhap-kho-nhom-dot-2`. Nhánh `claude/cong-no-voi-tour-dao` cũng đang mang số 3.125: bản nhập sau phải đổi số.

- **Phát hành:** `npm run day-len -- nhap-kho-nhom-dot-2`, chọn `c` (ADR-0269 Đ3), rồi `npm run trien-khai`.
- **Bấm thử:** Quản lý bán hàng mở Phiếu đăng ký đối tác (danh sách có tên, số điện thoại, không email; mở phiếu có email); gửi một phiếu thử thì chuông có tin, Bán hàng không có.
- **Lùi bản:** lùi mã về 3.124, không đụng dữ liệu.
- **Còn nợ (nhỏ):** ô tìm phiếu không khớp khi số lưu và số gõ khác dấu cách; câu gợi ý ô tìm và câu dẫn ngăn «Của tôi» chưa nhắc số điện thoại, phiếu đăng ký (chờ chủ chọn chữ).

## RUNBOOK — Phiên bản 3.124, ĐÃ PHÁT HÀNH 26/12/2026 (ADR-0291: «Xoá hẳn» mọi loại; hai migration `0244_xoa_han_moi_loai`, `0245_xoa_han_moi_loai_tiep`)

Soạn 26/12/2026, nền 3.123 trên bản chính. Nhánh `worktree-xoa-han-don-ghi-chep`.

### A. Trước khi phát hành

1. Luật gốc `v5.0.0` (Hiến chương 4.5, 5.5): **đã** nhập `main` và gắn tag 26/12/2026 (4dfa586, theo phiên điều phối).
2. Hai rủi ro và HC-4.2: chủ **đã** nhận 26/12/2026 («chấp nhận»; «có»), khoá `xay_tren_cho_phep_adr_0291` ở `docs/quyen-hoan.json`.
3. Người kiểm độc lập «đạt».
4. Sao lưu mới, ở thư mục của nhánh: `node scripts/sao-luu.mjs --dich ~/Documents/tourdao-sao-luu --khong-r2`, rồi `node scripts/thu-xoa-han-tren-ban-sao.mjs "<tệp vừa tạo>"`. Phải ra **ĐẠT**; xem `loaiKhac`: `oThungRac` khác `daXoaHan` là mục còn được dùng, đúng luật.

### B. Phát hành

Nền: 3.123 đang chạy (đọc `/api/auth/config` tối 26/12). `npm run day-len -- worktree-xoa-han-don-ghi-chep`, chờ GitHub kiểm xong (có migration, không nhập ngay), rồi `npm run trien-khai`: gõ «c» ở câu áp **HAI** migration (0244 rồi 0245), triển khai ngay sau đó. `day-len` sẽ hỏi lý do vì đổi `scripts/audit-checks.mjs`, `scripts/kiem-phan.mjs`: bản này thêm kiểm, không bớt kiểm nào.

### C. Sau khi phát hành

1. «Dữ liệu đã xoá»: xoá hẳn MỘT mục không quan trọng trước; Nhật ký có dòng «Xoá hẳn dữ liệu».
2. `node scripts/audit-invariants.mjs --db remote` (chỉ đọc, chủ chạy): R-XH-1, R-XH-2 đạt; cảnh báo R-VH-XOA-8 (91) của 3.121 phải mất.
3. Thứ tự dọn: đơn, rồi hồ sơ, rồi dịch vụ và cấu hình.

### D. Lùi bản

- **0244 đã áp mà 0245 hỏng:** không triển khai mã mới; mã cũ chạy bình thường (chỉ thêm bảng, cột, vế nhường khi có vé). Báo phiên thi công.
- **Chưa xoá hẳn mục nào:** lùi mã được, để nguyên hai migration. Người kiểm độc lập đã chạy bài của mã cũ trên cơ sở dữ liệu có 0244, 0245: 300/301 xanh, bài đỏ là bài quét câu ghi ở migration, không phải hành vi.
- **Đã xoá hẳn:** mã cũ hiện lại dòng rỗng tên «—» ở «Dữ liệu đã xoá», «Khôi phục» bị cơ sở dữ liệu từ chối. Mục đã xoá hẳn không lấy lại riêng được.

## RUNBOOK — Phiên bản 3.123, ĐÃ PHÁT HÀNH 26/12/2026 (thẻ «Đối tác nợ» của Sổ công nợ; ADR-0290: Phiếu đơn cách cũ trừ tiền Tour Đảo đã trả lại) — không migration

**Đã lên production:** 20:38 26/12/2026 (giờ Việt Nam), commit `c16d37657`, phiên bản Worker `3242486c-f72a-48a1-833c-54220931d0b1`, không migration; kiểm đủ bộ GitHub run 51954406690 XANH; GET công khai trả đúng 3.123, các trang trả 200 (phiên điều phối kiểm và báo lại, người ghi dòng này không tự kiểm). CHƯA xác nhận kết quả soát dữ liệu ở cuối `trien-khai`; chưa thử trên iPhone thật.

Soạn 26/12/2026. Nền: 3.122 đang chạy (đọc `/api/auth/config` 26/12, bảo trì tắt). Nhánh `claude/the-doi-tac-no-3122` (tên nhánh đặt khi số 3.122 chưa ai dùng). Số và ngày trong nhật ký thay đổi là tạm: có bản khác phát hành trước thì chỉnh.

### A. Trước khi phát hành (chủ chạy, chỉ đọc bản chạy thật)

Đứng ở thư mục của nhánh: `cd /Users/tuanvu/Documents/projects/tourdaobooking/.claude/worktrees/the-doi-tac-no-3122`.

1. `node scripts/bang-don-cong-ty-tra.mjs --db remote`: liệt kê đơn cách cũ mà Tour Đảo đã trả lại đối tác, số trên Phiếu trước, sau và số theo sổ. Đơn không có trong bảng thì Phiếu không đổi số nào.
2. Có dòng nào ghi «PHIẾU SAU KHÁC SỔ» thì DỪNG, gửi lại cho phiên thi công. «0 đơn» là bình thường: chưa đơn nào bị đổi số.

### B. Phát hành

`npm run day-len -- claude/the-doi-tac-no-3122`, chờ GitHub kiểm xong, rồi `npm run trien-khai`. Không có câu hỏi áp migration; nếu lệnh hỏi áp migration thì DỪNG.

### C. Bấm thử sau khi phát hành

1. Kế toán mở «Sổ công nợ»: thẻ «Tiền đang giữ» mở trước, số như hôm trước. Bấm thẻ «Đối tác nợ»: chọn một đối tác, bấm «Mở Phiếu» ở một đơn, «Công nợ còn lại» trên Phiếu bằng số ở thẻ.
2. Lọc «Cần trả lại»: số in đậm là số Tour Đảo cần trả, có chữ «Cần trả lại» ngay dưới.
3. Nếu bảng ở mục A có đơn: mở Phiếu của một đơn trong bảng, có dòng «Tour Đảo đã trả lại đối tác», số còn lại đúng cột «còn lại SAU».
4. Tài khoản Bán hàng hoặc Đối tác không mở được Sổ công nợ. Tài khoản Đối tác mở một đơn đã hết nợ: nút tên «Xem phiếu công nợ».
5. Chủ chạy `node scripts/audit-invariants.mjs --db remote` (chỉ đọc).

### D. Lùi bản

Lùi về mã 3.122 bất cứ lúc nào, không đụng dữ liệu: bản này không ghi dòng nào mới, không migration. Lùi rồi thì thẻ «Đối tác nợ» biến mất và Phiếu của các đơn trong bảng ở mục A lại hiện số cũ (sai); Sổ công nợ vẫn đúng.

### E. Còn mở

- Đơn cách cũ chưa có lần trả lại nào mà có điều chỉnh «Tiền chưa nộp về công ty», «Hoàn khách», «Giảm giá do bên đặt chịu» sau bước «Đối tác đã trả đủ»: Phiếu vẫn khác sổ như bản đang chạy (câu còn mở của ADR-0290).
- Đối tác kiêm nhà cung cấp: còn ca hiếm Phiếu khác sổ (ADR-0290, «Câu còn mở»); trước khi thu hay trả tiền nhóm này, Kế toán đối chiếu Sổ công nợ.
- Đơn đã «Hoàn thành» mà điều chỉnh làm đối tác nợ thêm: chỉ thấy ở thẻ «Tiền đang giữ».
- Bài Hướng dẫn Kế toán chưa có mục về hai thẻ (chủ chọn «Để làm sau»).

## RUNBOOK — Phiên bản 3.122, ĐANG CHẠY từ 26/12/2026 14:38 giờ Việt Nam (nhập đợt 1 các PR của kho nhóm Tdbooking; ADR-0289: trang đơn của Đối tác) — không migration

Soạn 26/12/2026. Nền: 3.121 đang chạy (đọc `/api/auth/config` 26/12, bảo trì tắt). Nhánh `worktree-nhap-kho-nhom-dot-1`.

- **Đã kiểm sau phát hành (lệnh chỉ đọc, 26/12):** `/api/auth/config` trả 3.122, bảo trì tắt; `/`, `/orders`, `/order`, `/order-form` trả 200; mã mới có trên trang; Worker `bc6c351a-335f-4fda-81f0-8baec44b0e0d`; `d1 migrations list --remote` «No migrations to apply!»; `origin/main` = 26fff3731, lượt kiểm GitHub XANH (runs/51915710717). CHƯA xác nhận: `audit-invariants --db remote`, bấm thử bằng tài khoản thật, iPhone.
- **Đợt 2 (đề xuất thứ tự, mỗi lượt tối đa ba quyết định):** 2a phiếu đăng ký đối tác: PR 6, 7. 2b form lập đơn: PR 8, 9. 2c trang đơn: PR 1, phần ảnh gửi khách của PR 11, tên nút phía văn phòng. PR 3 không còn cần: nút của Đối tác đã đổi tên và chỗ đứng theo ADR-0289. Thử ghép lại trên 26fff3731: PR 6, 7, 8 sạch; PR 9 vướng một tệp khung thử; PR 11 vướng ba tệp.
- **Gồm:** PR 4, 14; một phần PR 5, 10, 11; ADR-0289 Đ1–Đ7. **Đã rút, chờ chủ quyết ở đợt 2:** PR 1 (làm đỏ sổ vàng «đơn dấu 0» và trái ADR-0222), PR 3 (hai nút nền đặc, ADR-0234), phần ẩn «Người phụ trách» của PR 5 (ADR-0142), đổi tên nút phía văn phòng, phần ảnh gửi khách của PR 11, PR 6, 7, 8, 9. **Không nhập:** PR 2, 12; PR 13 để riêng.
- **Phát hành:** `npm run day-len -- worktree-nhap-kho-nhom-dot-1`, chọn `c` (mã từ kho nhóm phải kiểm trước, nhập sau: ADR-0269 Đ3), rồi `npm run trien-khai`.
- **Bấm thử sau khi phát hành:** tài khoản Đối tác mở một đơn nháp, một đơn còn nợ (bấm «Quét QR thanh toán», phiếu có mã QR), một đơn hết nợ («Xem phiếu công nợ»); Bán hàng lập đơn mới, hộp «Ảnh gửi khách» không tự mở; Kế toán mở đơn đối tác, bố cục như trước.
- **Lùi bản:** lùi về mã 3.121 bất cứ lúc nào, không đụng dữ liệu.
- **Còn nợ:** sáu kịch bản Chrome lỗi thời (năm kịch bản phía Đối tác và `v1-xac-nhan-png.mjs`), ghi ở `docs/KICH-BAN-CHROME.md`.

## RUNBOOK — Phiên bản 3.121, ĐÃ PHÁT HÀNH 26/12/2026 (ADR-0288: «Xoá hẳn» đơn; một migration `0243_xoa_han_don`)

Soạn 26/12/2026. Nền: bản 3.120 đang chạy (đọc `/api/auth/config` trưa 26/12). Chủ quyết không dựng bản thử; thay bằng lượt thử trên bản sao dữ liệu thật ở máy của chủ (mục A).

### A. Trước khi phát hành (chủ chạy, chỉ đọc bản chạy thật)

Đứng ở thư mục của nhánh: `cd /Users/tuanvu/Documents/projects/tourdaobooking/.claude/worktrees/xoa-han-don`.

1. Sao lưu: `node scripts/sao-luu.mjs --dich "<thư mục cất>" --khong-r2`. Giữ tệp này: nó là đường lùi của dữ liệu.
2. Thử trên bản sao, ở thư mục của nhánh: `node scripts/thu-xoa-han-tren-ban-sao.mjs "<tệp vừa tạo>"`. Phải ra **ĐẠT**, và `donOThungRac`, `daXoaHan` bằng nhau, đúng cỡ số đơn đang thấy ở «Dữ liệu đã xoá». Lệnh này chạy SQLite trên máy, không chứng minh giới hạn số câu của D1 thật: vì vậy mục C vẫn xoá MỘT đơn trước. Chưa đạt thì dừng, gửi khối «DÁN CHO AI».

### B. Phát hành

`npm run day-len -- worktree-xoa-han-don`, chờ GitHub kiểm xong (có migration nên không nhập ngay), rồi `npm run trien-khai`; trả lời «c» ở câu áp MỘT migration. Áp xong phải triển khai ngay.

### C. Sau khi phát hành

1. Trang «Dữ liệu đã xoá» có nút «Xoá hẳn». Xoá hẳn MỘT đơn thử không có tiền trước, xem đơn rời trang và Nhật ký có dòng «Xoá hẳn đơn».
2. Rồi mới xoá hẳn phần còn lại. Từ 25/12 trên bản chạy thật có đơn thật: xem kỹ từng mã trước khi bấm.
3. Chủ chạy `node scripts/audit-invariants.mjs --db remote` (chỉ đọc).

### D. Lùi bản

- **Chưa xoá hẳn đơn nào:** lùi về mã 3.120 được, để nguyên migration 0243 (chỉ thêm; các lớp chặn cũ vẫn chặn như trước khi không có vé xoá). Người kiểm độc lập đã chạy 13 tệp bài hành vi của mã 3.120 trên cơ sở dữ liệu có 0243: xanh; hai tệp đỏ là bài canh danh sách bảng.
- **Đã xoá hẳn dù một đơn:** mã 3.120 không biết đơn rỗng: đơn đó hiện lại ở «Dữ liệu đã xoá» với tên trống, «Khôi phục» bị cơ sở dữ liệu từ chối. Không mất gì thêm. Đơn đã xoá hẳn chỉ lấy lại được bằng cách đưa CẢ cơ sở dữ liệu về điểm khôi phục, mất mọi dữ liệu ghi sau đó.

## RUNBOOK — Phiên bản 3.120, ĐÃ PHÁT HÀNH, 3.121 thay từ 26/12/2026 (ADR-0283, 0284, 0287: cách ghi sổ mới của đơn đối tác; một migration `0242`)

Soạn 25/12/2026, sửa 26/12/2026 sau lượt kiểm độc lập cuối. Hai việc tách nhau: **phát hành** (mọi đơn vẫn theo cách cũ) và **đặt ngày bắt đầu** (đơn đối tác xác nhận từ ngày đó theo cách mới). Lệnh phát hành và nút đặt ngày đều do chủ tự làm.

### A. Trước khi phát hành

1. L5, L6, L7, L9 đã ghép; `npm test`, `npm run typecheck`, `npm run test:e2e`, kịch bản Chrome đều đạt; người kiểm độc lập «đạt», không còn phát hiện mức cao.
2. Ca sổ vàng mới: chủ duyệt 26/12/2026 («duyệt 12 ví dụ»). Cách ghi sổ, phiếu trả lại đối tác: chủ trả lời 25/12/2026. Phần thuế chưa ai trả lời: nên để Kế toán xem TRƯỚC KHI ĐẶT NGÀY bắt đầu.
3. Số migration (`0242`), số bản, ngày trong nhật ký thay đổi khớp `main`. Nút đặt ngày đã mở khoá (26/12/2026).
4. Trình chủ danh sách đơn đối tác đang mở trên bản chạy thật (lệnh chỉ đọc của L9, chủ tự chạy).
5. Kiểm bảng ngày bắt đầu còn trống sau khi áp migration ở bản thử. Migration không được tự thêm dòng nào vào bảng này.

### B. Phát hành khi CHƯA đặt ngày bắt đầu

1. Chủ chạy ở thư mục gốc của kho: `npm run day-len -- claude/so-luong-a`, CHỜ GitHub kiểm xong (bản có migration nên không có lối nhập ngay), rồi `npm run trien-khai`. `trien-khai` áp migration, ghi điểm khôi phục trước khi áp, rồi kiểm dữ liệu.
2. Sau phát hành: trang «Cài đặt lập đơn», khối «Ngày bắt đầu cách ghi sổ mới» phải ghi «Chưa đặt ngày».
3. Xem một đơn đối tác đang mở: số nợ, vé, biên nhận như trước. Khác một đồng là dừng, báo phiên thi công.
4. Để chạy ít nhất vài ngày trước khi đặt ngày.

### C. Trước khi đặt ngày bắt đầu

1. Báo nhân viên bán hàng, hướng dẫn viên, Kế toán, đối tác; mỗi người đọc mục «cách ghi sổ mới» trong Hướng dẫn. Kế toán phải biết: tiền mặt nhân viên thu cần bấm xác nhận từng khoản; sau bước «Đối tác đã trả đủ» không còn sửa khoản thu.
2. Danh sách đơn nháp «Trả lúc check-in» lấy bằng `node scripts/bang-don-dang-mo-adr-0283.mjs --db remote --ngay YYYY-MM-DD` (chỉ đọc, chủ tự chạy). CHƯA mở lại các nháp này: trước ngày bắt đầu form chưa có ô «Nhờ Tour Đảo thu hộ», lưu lại cũng không tính là đã xem.
3. Không thử một đơn trên bản chạy thật: đơn đã xác nhận theo cách mới không quay về cách cũ. Thử ở cơ sở dữ liệu tạm.
4. Ngày đề nghị: ngày đầu tháng kế tiếp (ADR-0283), để một tháng sổ không lẫn hai cách. Không chọn được ngày đã qua.
5. Quản trị hệ thống đặt ngày ở khối «Ngày bắt đầu cách ghi sổ mới», trang «Cài đặt lập đơn».
6. TỪ ngày bắt đầu: người lập mở từng nháp ở mục 2, xem số nhờ thu hộ rồi lưu; chưa làm thì nháp đó chưa xác nhận được. Nháp đang chờ văn phòng xác nhận thì văn phòng trả lại, hoặc người lập rút lại, rồi mới sửa được.
7. Ngày đầu áp dụng: xem đơn đầu tiên cùng Kế toán, từ lúc xác nhận tới lúc nộp tiền, rồi chạy `node scripts/audit-invariants.mjs --db remote` (chỉ đọc, chủ tự chạy).

### D. Cách dừng

Bấm «Dừng cách ghi sổ mới» ở cùng khối; không cần phát hành lại. Đơn xác nhận sau đó theo cách cũ. Đơn đã theo cách mới giữ cách mới tới khi xong. Đã đặt ngày mà chưa tới ngày thì bấm dừng là như chưa đặt. Nháp đã có số nhờ thu hộ lớn hơn 0 thì sau khi dừng sẽ bị từ chối lúc xác nhận: mở ra lưu lại là được.

### E. Cách lùi bản

- **Chưa có đơn nào theo cách mới:** dừng ngày bắt đầu trước, rồi chủ chạy `npx wrangler deployments list` để đối mã, và `npx wrangler rollback 2152d745-5335-4ce3-ae00-e0c9f9f1fb29` (bản 3.119). Migration chỉ thêm nên để nguyên. Người kiểm độc lập đã chạy mã 3.119 trên cơ sở dữ liệu có `0242`: 2.279 bài, 2 đỏ, cả hai là bài so chữ trong mã với view mới. Lệnh rollback thật chưa ai chạy thử.
- **Đã có đơn theo cách mới, dù một đơn:** không lùi bản. Bản cũ không chốt được và đọc sai các đơn đó. Bấm dừng, rồi sửa bằng bản mới.
- Đếm số đơn theo cách mới (chỉ đọc, chủ tự chạy ở thư mục gốc của kho):

```bash
npx wrangler d1 execute tourdao-sales-db --remote --command "SELECT COUNT(*) AS so_don FROM orders WHERE agent_ledger_basis = 1"
```

- Khôi phục cả cơ sở dữ liệu về điểm trước khi áp migration là làm mất mọi đơn, khoản thu ghi sau đó, kể cả đơn thật. Chỉ chủ quyết, khi không còn cách nào khác.

## Lần phát hành trước — Phiên bản 3.118 ĐÃ LÊN PRODUCTION (bản vá L1 «Tôi thu»: tiền người của tổ chức đối tác cầm không còn tính là tổ chức đã trả Tour Đảo — ADR-0182 Đ1 mục 6; kèm tài liệu ADR-0282 đến 0284, chưa có mã của ba quyết định đó; không migration)

Chủ tự chạy `day-len` rồi `npm run trien-khai` sáng 25/12/2026. Khối tóm tắt của lệnh nằm ở Terminal của chủ, chưa chép về đây; các dòng dưới do phiên trên máy của chủ kiểm lại bằng lệnh chỉ đọc sau khi phát hành.

- Ngày giờ: 2026-12-25 11:25 (giờ Việt Nam; `wrangler deployments list`, tạo lúc 04:25:47Z), phiên bản Worker `170f79b5-6c1d-4050-b633-36e443fc1bce`
- Commit: 5c0712966 Nhật ký thay đổi 3.118: bản vá «Tôi thu» của người tổ chức đối tác (`main` = `origin/main`)
- Kiểm đủ bộ (GitHub): XANH — https://github.com/luutuanvu1010/tourdaobooking/actions/runs/51721975152
- Migration: không có; `wrangler d1 migrations list --remote` trả «No migrations to apply!»
- Sau phát hành (GET công khai): `/api/auth/config` trả bản 3.118, bảo trì tắt; bảy trang chính trả 200. CHƯA xác nhận ở đây: kết quả `audit-invariants --db remote` mà `trien-khai` tự chạy.
- Trước phát hành, chủ chạy `scripts/bang-don-dinh-l1.mjs --db remote`: 70 đơn đang mở có bên đặt, 0 đơn dính lỗi.
- Bản 3.117 (rà tên nút, commit `9418fd4dc`) đã chạy thật từ 23/12/2026; lúc đó chưa có mục riêng ở tệp này.

## TRẠNG THÁI TRIỂN KHAI (cũ) — Phiên bản 3.116 ĐÃ LÊN PRODUCTION (ADR-0280: đơn của đối tác lấy số chính là số đối tác còn nợ Tour Đảo, bước chốt chặn theo nợ và đổi tên thành «Đối tác đã trả đủ», khoản nộp tới đúng Công nợ còn lại; ADR-0281: tiền đối tác nộp trước khi chốt bước đứng riêng ở «Đối tác nộp trước», không tính là «Công ty đang nợ», không trả lại được bằng lệnh một người; một migration 0241)

Chủ tự chạy lệnh chỉ đọc xem bảng đơn đổi số, rồi `day-len`, rồi `npm run trien-khai` sáng 23/12. Quyết định: ADR-0280 (chủ duyệt 22/12 «Duyệt 0280») và ADR-0281 (chủ duyệt 22/12 «Duyệt 0281», chọn làm chung lần phát hành). Sổ điều phối `docs/superpowers/plans/2026-12-22-adr-0280-thi-cong-nhat-ky.md`; báo cáo `docs/superpowers/specs/2026-12-22-adr-0280-0281-ket-qua.md`. Khối dưới đây do máy in ở ô Terminal của chủ, phiên thi công chép lại nguyên văn.

- Ngày giờ: 2026-12-23 07:58 (giờ Việt Nam)
- Commit: 3b26f1b17 ADR-0281 việc B6: ghi lượt kiểm cuối rút gọn theo lời chủ
- Kiểm đủ bộ (GitHub): XANH lúc 2026-12-22T23:53:35Z (có đổi quy trình kiểm — xem lý do bên dưới)
- Lượt kiểm: https://github.com/luutuanvu1010/tourdaobooking/actions/runs/51201063552
- Đổi quy trình kiểm — lý do của chủ: Khai cột dấu 0/1 mới của migration 0241 (ADR-0280) là không phải tiền; không nới luật cho cột tiền nào (tệp điều khiển việc kiểm đổi: scripts/cot-tien.mjs)
- Migration đã áp: 0241_nop_theo_cong_no_dai_ly.sql
- Điểm khôi phục Time Travel trước khi áp: 00004b17-00000000-0000514a-a3c09d2c77f50d7b3d9e9889041cc1df
- Worker Version ID: aa2fbf1a-3441-427d-8334-32cafbdb10e8
- Kiểm dữ liệu (audit-invariants --db remote): ĐẠT
- Phiên bản: 3.116
- Cổng phiên bản trước deploy: ĐẠT
- Cổng phiên bản sau deploy: ĐẠT
- Thời gian (không tính lúc chờ chủ trả lời): day-len 7 phút 21 giây (chuẩn bị ở máy 0 phút 03 giây; chờ GitHub kiểm 7 phút 15 giây; so sánh và tóm tắt 0 phút 03 giây); trien-khai 0 phút 44 giây (cổng chỉ-đọc 0 phút 10 giây; build và đọc kết quả kiểm 0 phút 02 giây; migration 0 phút 04 giây; deploy 0 phút 24 giây; kiểm sau deploy 0 phút 04 giây); TỔNG 8 phút 05 giây

Xác nhận chỉ đọc sau triển khai (phiên thi công, sáng 23/12): `GET /api/auth/config` trả `version: 3.116`, bảo trì tắt; `origin/main` = `3b26f1b17`.

Bảng đơn đổi số chủ chạy trước khi nhập (`node scripts/bang-don-doi-so-adr-0280.mjs --db remote`, chỉ đọc, sáng 23/12): 66 đơn đang mở; 65 đơn đi luật công nợ; 1 đơn còn đi luật bán lẻ vì mang dấu Tắt mà người lập không phải bên đặt; 0 đơn đứng tên «Khách lẻ»; **0 đơn bị đổi số nợ khi phát hành**.

**Còn treo sau lần này (ADR-0280, ADR-0281):** (1) Chưa ai bấm thử trên bản chạy thật 3.116 (bước «Đối tác đã trả đủ», ô «Đối tác nộp trước» ở Sổ công nợ, khối «Kế toán» ở trang đơn); chưa thử iPhone thật. (2) Bảng đơn đổi số không đếm đơn mà khách đã trả đủ cho đối tác nhưng đối tác còn nợ công ty: các đơn đó trước 3.116 chốt bước được, nay bị giữ tới khi đối tác trả đủ (đúng ADR-0280 Đ1); chưa ai đếm có bao nhiêu đơn như vậy. (3) Ba câu hỏi không chặn còn chờ chủ, ở sổ điều phối: câu 1 (chữ câu báo khi lệnh chốt bước kèm khoản thu), câu 3 (huỷ một khoản nộp sau khi đã chốt bước: đi đường điều chỉnh hay làm lệnh riêng), câu 4 (Hướng dẫn Kế toán và Đối tác đã chạm trần độ dài; một câu nói rộng hơn mã). (4) Lượt kiểm ở máy trước khi nhập rút gọn theo lời chủ («chỉ chạy bộ kiểm 10 phút thôi»): kiểm kiểu và `npm test` đủ bộ sạch; thử đầu-cuối và đo khung do GitHub kiểm ở lượt trên (xanh). (5) Người kiểm độc lập kết luận «đạt» tại `5d55930ee`; các lần lưu sau đó chỉ là tài liệu. Chưa kiểm: tốc độ, và trường hợp hai lệnh «trả» ghi cùng lúc. (6) Mục nhật ký thay đổi 3.116 ghi ngày 22/12 và còn dòng chú thích «số tạm» trong `src/shared/changelog.ts`; bản chạy thật lên ngày 23/12. Sửa ngày là đổi mã, để lần phát hành sau. (7) Bản «Rà tên nút» (`claude/loving-rosalind-f331e2`) cũng ghi số 3.116 và vướng 13 tệp với bản này: nó phải lấy bản chính về, gỡ vướng, đổi số thành 3.117 rồi mới nhập.

## TRẠNG THÁI TRIỂN KHAI (cũ) — Phiên bản 3.115 ĐÃ LÊN PRODUCTION (ADR-0279 bản «gỡ kẹt»: đơn của đại lý qua bước «Khách đã trả đủ» khi đại lý đã trả đủ số phải trả cho Tour Đảo, máy tự ghi phần chênh; Kế toán bấm được bước này; cột «Còn thu» theo nợ của đại lý ở mọi vai; không migration)

Chủ tự chạy `day-len` rồi `npm run trien-khai` sáng 22/12. Quyết định: ADR-0279 (Đ1, Đ2, Đ3), chủ duyệt 21/12 «Duyệt, mọi vai»; chủ 22/12 trả lời phiên thi công «1 nhập ngay, 2 đúng, 3 đúng». Sổ điều phối `docs/superpowers/plans/2026-12-21-adr-0279-thi-cong-nhat-ky.md`; báo cáo `docs/superpowers/specs/2026-12-21-adr-0279-ket-qua.md`. Khối dưới đây do máy in ở ô Terminal của chủ, phiên thi công chép lại, phiên lập kế hoạch dán vào đây.

- Ngày giờ: 2026-12-22 06:03 (giờ Việt Nam)
- Commit: 48615e3f7 ADR-0279: ghi câu trả lời của chủ 22/12 («1 nhập ngay, 2 đúng, 3 đúng»)
- Kiểm đủ bộ (GitHub): XANH lúc 2026-12-21T22:50:13Z
- Lượt kiểm: https://github.com/luutuanvu1010/tourdaobooking/actions/runs/50914764733
- Migration đã áp: không có
- Worker Version ID: 382c899a-e215-4fbf-b236-9fe5af46f41e
- Kiểm dữ liệu (audit-invariants --db remote): ĐẠT
- Phiên bản: 3.115
- Cổng phiên bản trước deploy: ĐẠT
- Cổng phiên bản sau deploy: ĐẠT
- Thời gian (không tính lúc chờ chủ trả lời): day-len 21 phút 20 giây (chuẩn bị ở máy 0 phút 02 giây; chờ GitHub kiểm 21 phút 14 giây; so sánh và tóm tắt 0 phút 04 giây); trien-khai 0 phút 43 giây (cổng chỉ-đọc 0 phút 10 giây; build và đọc kết quả kiểm 0 phút 02 giây; migration 0 phút 00 giây; deploy 0 phút 24 giây; kiểm sau deploy 0 phút 07 giây); TỔNG 22 phút 03 giây

Xác nhận chỉ đọc sau triển khai (phiên lập kế hoạch, sáng 22/12): `GET /api/auth/config` trả `version: 3.115`, bảo trì tắt; `origin/main` = `48615e3f7`.

**Còn treo sau lần này (ADR-0279):** (1) Chưa ai bấm thử «Xác nhận khách đã trả đủ» trên chín đơn đại lý đang kẹt ở bản 3.115; chưa thử iPhone thật; chưa kiểm công tắc ADR-0178 trên bản chạy thật. (2) Bản này chỉ «gỡ kẹt»: đơn vẫn qua bước khi sổ bán lẻ đã đủ dù đại lý chưa nộp về Tour Đảo. Luật «chặn theo nợ đại lý» chưa làm, cần quyết định bổ sung do chủ duyệt; trong ADR-0279 chữ «thay» ở Đ1 mục 2 rộng hơn mã đang chạy và chưa có dòng làm rõ. (3) Chờ chủ, không gấp: câu 2 (đơn mang dấu Tắt ADR-0178 giữ luật cũ) và câu 3 (chữ Hướng dẫn cho Kế toán, hướng dẫn viên) ở mục 1 sổ điều phối. (4) Người kiểm độc lập kết luận «đạt có điều kiện» tại `71201f112`; các lần lưu sau đó chỉ là tài liệu. (5) Ý của chủ 22/12 về đổi tên bước thành «Đối tác đã trả đủ»: `docs/BACKLOG.md` mục 89, mã `BL-DL-DOI-TEN-BUOC`.

**Sổ này thiếu khối của các bản 3.110 đến 3.114** (ghi 22/12): khối 3.110 nằm ở lần lưu `acb31924c` trên nhánh `claude/pricing-policy-time-period-3fe385`, chưa nhập bản chính, và sẽ vướng với đoạn này khi nhập (giữ cả hai, xếp theo số bản); khối 3.111 đến 3.114 chưa thấy ai dán. Nội dung từng bản xem nhật ký thay đổi `src/shared/changelog.ts`.

## TRẠNG THÁI TRIỂN KHAI (cũ) — Phiên bản 3.109 ĐÃ LÊN PRODUCTION (ADR-0276: mặc định đơn phải được người phụ trách duyệt mới thành «Đã xác nhận» — dịch vụ không có dòng cờ nay là «cần kiểm vé», dòng «không cần» ghi rõ là đường miễn; thẻ Trang chủ «Đơn chưa có người phụ trách» hiện đơn ngay, bỏ điều kiện 15 phút; không migration)

Chủ tự chạy `day-len` (chọn `c`, chờ GitHub xanh) rồi `npm run trien-khai` chiều 18/12. Quyết định: ADR-0276 (Đ1, Đ2, Đ3), chủ gõ 18/12 «Duyệt ADR-0276 (Đ1, Đ2, Đ3).»; đặc tả `docs/superpowers/specs/2026-12-18-bao-don-chua-co-nguoi-phu-trach.md`; sổ điều phối `docs/superpowers/plans/2026-12-18-adr-0276-nguoi-phu-trach-duyet-don-thi-cong-nhat-ky.md`. Khối dưới chép nguyên khối «DÁN VÀO» từ ô Terminal của chủ. Mục của bản 3.108 không có trong tệp này ở bản chính lúc ghi mục này; mục này không ghi thay.

- Ngày giờ: 2026-12-18 14:41 (giờ Việt Nam)
- Commit: b70fd3fd0 ADR-0276: sổ điều phối ghi lượt «gỡ phần làm ngoài quyết định» theo lời chủ 18/12
- Kiểm đủ bộ (GitHub): XANH lúc 2026-12-18T07:38:49Z (có đổi quy trình kiểm — xem lý do bên dưới)
- Lượt kiểm: https://github.com/luutuanvu1010/tourdaobooking/actions/runs/50245814734
- Đổi quy trình kiểm — lý do của chủ: Khung thử khai rõ «không cần kiểm vé» cho dịch vụ mẫu để kịch bản cũ giữ nghĩa sau khi ADR-0276 đổi mặc định sang «cần» (tệp điều khiển việc kiểm đổi: tests/e2e/lib.mjs)
- Migration đã áp: không có
- Worker Version ID: 602458c0-8292-46e4-8794-468be09faba5
- Kiểm dữ liệu (audit-invariants --db remote): ĐẠT
- Phiên bản: 3.109
- Cổng phiên bản trước deploy: ĐẠT
- Cổng phiên bản sau deploy: ĐẠT
- Thời gian (không tính lúc chờ chủ trả lời): day-len 29 phút 25 giây (chuẩn bị ở máy 0 phút 02 giây; chờ GitHub kiểm 29 phút 19 giây; so sánh và tóm tắt 0 phút 04 giây); trien-khai 0 phút 45 giây (cổng chỉ-đọc 0 phút 13 giây; build và đọc kết quả kiểm 0 phút 02 giây; migration 0 phút 00 giây; deploy 0 phút 24 giây; kiểm sau deploy 0 phút 06 giây); TỔNG 30 phút 10 giây

Xác nhận chỉ đọc sau triển khai (phiên điều phối, 18/12 khoảng 14:50): `GET /api/auth/config?t=…` trả `version: 3.109`, bảo trì tắt.

**Còn treo sau lần này (ADR-0276):** (1) Tiêu chí «trước khi phát hành trình chủ hai dữ kiện trên bản chạy thật» CHƯA có bằng chứng: dịch vụ / nhóm nào đang có dòng «không cần» còn hiệu lực (những đơn chỉ gồm dịch vụ đó vẫn tự xác nhận), và công tắc «Nhân viên tự kiểm vé đơn mình lập» đang bật hay tắt (tắt thì cả văn phòng cũng phải nhờ người khác bấm «Còn vé»). Phiên điều phối đọc `GET /api/cai-dat/xac-nhan-don` ba lần đều 403 vì tài khoản trên Chrome của chủ đang «xem như vai trò Kế toán» (AI không tự đổi chế độ); đã nhắn chủ tự xem ở màn Dịch vụ & giá, chủ triển khai mà chưa báo lại. (2) Chưa ai bấm thử trên bản chạy thật: Đối tác «Gửi đơn» ⇒ chờ, người giữ ô xét duyệt «Còn vé», hai thẻ Trang chủ. (3) Chủ dặn 18/12 «không đụng những gì không được đề cập»: bốn chỗ làm ngoài ADR và đặc tả đã gỡ trước khi nhập (`d914fa6b7`), người kiểm độc lập đối chiếu với đúng hai văn bản đó và không còn thấy phần làm thêm. Hai hệ quả để nguyên vì ADR không nói: màn hẹp cài đặt kiểm vé mở sẵn gần như mọi nhóm; đơn đường miễn do văn phòng xác nhận thẳng không có người phụ trách và vào thẻ ngay. (4) Vé đang «cần» theo mặc định muốn thành «đặt riêng» phải gạt tắt rồi gạt bật (gửi «cần» khi đang cần không ghi dòng). (5) Bản chép kịch bản Chrome 18/12 còn sáu bước đỏ có sẵn, không do ADR-0276 (chi tiết ở sổ điều phối); chưa có người chấm giao diện riêng. (6) Lệnh báo tổng 30 phút 10 giây vượt mục tiêu khoảng 10 phút (ADR-0179 Đ1.1), riêng chờ GitHub kiểm 29 phút 19 giây — cảnh báo, không chặn.

## TRẠNG THÁI TRIỂN KHAI (cũ) — Phiên bản 3.107 ĐÃ LÊN PRODUCTION, kèm 3.106 (3.107: ADR-0273 lệnh «Duyệt trả sau» cho từng đơn trong hai mức trần do Toàn quyền đặt, và ADR-0272 Đ2 — ở đơn nhân viên lập, tiền bên đặt đang cầm không mở vé; 3.106: ADR-0274 ô «Khách thanh toán trước» cho văn phòng ở màn Tạo đơn; một migration 0239)

Chủ tự chạy `day-len` (chọn `c`, chờ GitHub xanh) rồi `npm run trien-khai` chiều 17/12. Quyết định: ADR-0273 (Đ1, Đ2) và ADR-0272 (Đ2), chủ gõ 17/12 «Duyệt ADR-0273 (Đ1, Đ2). Duyệt ADR-0272 (Đ2).»; đặc tả `docs/superpowers/specs/2026-12-17-duyet-tra-sau-tung-don.md`; sổ điều phối `docs/superpowers/plans/2026-12-17-duyet-tra-sau-thi-cong-nhat-ky.md`. Khối dưới chép nguyên khối «DÁN VÀO» từ ô Terminal của chủ. Bản 3.106 (ADR-0274) do phiên khác nhập bản chính lúc 15:12 cùng ngày và chưa triển khai riêng; lần triển khai này đưa cả hai bản lên. Mục này không ghi thay phiên đó phần «còn treo» của 3.106.

- Ngày giờ: 2026-12-17 16:12 (giờ Việt Nam)
- Commit: f364296d2 Sau khi gộp bản chính: xếp nhóm hai chỗ đọc hồ sơ ở lệnh «Duyệt trả sau»; ghim chỗ ADR-0274 gặp ADR-0272
- Kiểm đủ bộ (GitHub): XANH lúc 2026-12-17T09:07:41Z (có đổi quy trình kiểm — xem lý do bên dưới)
- Lượt kiểm: https://github.com/luutuanvu1010/tourdaobooking/actions/runs/50014875999
- Đổi quy trình kiểm — lý do của chủ: Thêm năm cột tiền của hai bảng mới (ADR-0273) vào danh sách cột tiền, không bỏ cột nào (tệp điều khiển việc kiểm đổi: scripts/cot-tien.mjs)
- Migration đã áp: 0239_duyet_tra_sau_tung_don.sql
- Điểm khôi phục Time Travel trước khi áp: 000045fb-00000002-00005144-5521eda743ac9f300c4667aad6954c6e
- Worker Version ID: 092b1513-eb5f-4ee3-bde2-41158b1db077
- Kiểm dữ liệu (audit-invariants --db remote): ĐẠT
- Phiên bản: 3.107
- Cổng phiên bản trước deploy: ĐẠT
- Cổng phiên bản sau deploy: ĐẠT
- Thời gian (không tính lúc chờ chủ trả lời): day-len 13 phút 03 giây (chuẩn bị ở máy 0 phút 04 giây; chờ GitHub kiểm 12 phút 55 giây; so sánh và tóm tắt 0 phút 04 giây); trien-khai 1 phút 21 giây (cổng chỉ-đọc 0 phút 15 giây; build và đọc kết quả kiểm 0 phút 02 giây; migration 0 phút 05 giây; deploy 0 phút 33 giây; kiểm sau deploy 0 phút 26 giây); TỔNG 14 phút 24 giây

**Còn treo sau lần này (ADR-0273, ADR-0272 Đ2):** (1) CHƯA ai duyệt trả sau được cho tới khi Quản trị hệ thống đặt công tắc, hai mức trần và số giờ trả ở màn «Cấp độ đại lý», khối «Duyệt trả sau cho từng đơn» (chưa đặt ⇒ mọi lệnh duyệt bị từ chối — đúng thiết kế). (2) Chủ chưa bấm thử «Duyệt trả sau» trên bản chạy thật. (3) Lệnh nhập đầu dừng «không tiến thẳng được» vì ADR-0274 vào bản chính trước; sau khi gộp, `npm test` trọn bộ ở máy đỏ một bài canh (xếp nhóm đọc hồ sơ), đã sửa và chỉ chạy lại bài đó cùng bài liên quan, thêm năm kịch bản e2e liên quan; GitHub kiểm đủ bộ xanh trước khi nhập. Lần gộp chưa có người kiểm độc lập riêng (hai tính năng đã có người kiểm riêng từng bên). (4) Cổng phiên bản sau deploy đỏ lần đầu rồi đạt sau 20 giây; ngay sau đó đọc `/api/auth/config` không kèm tham số vẫn thấy 3.105, thêm `?t=…` thì thấy 3.107 (có vẻ là bản lưu đệm; chưa đo nó giữ bao lâu). (5) Nợ ghi ở `docs/BACKLOG.md` mục 88 và mục «Chưa làm / nợ» của sổ điều phối.

## TRẠNG THÁI TRIỂN KHAI (cũ) — Phiên bản 3.105 ĐÃ LÊN PRODUCTION (ADR-0271: Đối tác thấy cả đơn đứng tên mình do người khác lập, chỉ xem; nút «Thanh toán đơn này cho công ty Tour Đảo» ở danh sách và trang đơn theo cờ máy chủ) — không migration (2026-12-16 07:46 giờ VN)

Chủ tự chạy `day-len` rồi `npm run trien-khai` sáng 16/12. Mục này GHI BÙ ngày 17/12: khi ấy khối «DÁN VÀO» không được chép vào sổ, nên số liệu lấy lại từ bản ghi của lệnh nhập (`<git-common-dir>/tourdao-kiem/ab7a2058d….json`), `wrangler deployments list` và dòng thời gian còn trên ô Terminal của chủ. Chỗ không lấy lại được ghi rõ.

- Ngày giờ: 2026-12-16 07:46 (giờ Việt Nam; `wrangler deployments list` ghi 2026-12-16T00:46:17Z)
- Commit: ab7a2058d ADR-0271: sửa theo kiểm độc lập — không dò được nhân viên lập đơn, nút chỉ có khi đơn có phiếu
- Kiểm đủ bộ (GitHub): XANH lúc 2026-12-16T00:20:55Z
- Lượt kiểm: https://github.com/luutuanvu1010/tourdaobooking/actions/runs/49679139583
- Migration đã áp: không có
- Worker Version ID: 24290767-9984-4496-bbba-afb3d50828c7
- Kiểm dữ liệu (audit-invariants --db remote): không lấy lại được dòng kết quả của lần đó (lần 17/12 trên cùng dữ liệu: ĐẠT)
- Phiên bản: 3.105
- Cổng phiên bản trước và sau deploy: không lấy lại được dòng chữ; bản chạy thật báo 3.105 khi đọc `/api/auth/config` ngày 16 và 17/12
- Thời gian (không tính lúc chờ chủ trả lời): day-len 21 phút 29 giây (chuẩn bị ở máy 0 phút 02 giây; chờ GitHub kiểm 21 phút 23 giây; so sánh và tóm tắt 0 phút 04 giây); trien-khai 0 phút 43 giây (cổng chỉ-đọc 0 phút 11 giây; build và đọc kết quả kiểm 0 phút 02 giây; migration 0 phút 00 giây; deploy 0 phút 26 giây; kiểm sau deploy 0 phút 04 giây); TỔNG 22 phút 12 giây

**Còn treo (ADR-0271):** chủ chưa bấm thử nút «Thanh toán đơn này cho công ty Tour Đảo» ở tài khoản Đối tác trên bản chạy thật.

## TRẠNG THÁI TRIỂN KHAI (cũ) — Phiên bản 3.104 ĐÃ LÊN PRODUCTION (ADR-0270: tài khoản gốc không ai gỡ được quyền, lệnh và khối cấp / gỡ quyền Quản trị hệ thống, nút «Chuyển tài khoản gốc»; cùng lần này lên luôn 3.102 — ADR-0267 bản một, nút «Xoá» cho chuyến xe, điểm đến, khu vực, nhóm và đặc điểm dịch vụ — và 3.103 — rà soát luồng đối tác; hai migration 0237, 0238)

Chủ tự chạy `day-len` (chọn `c`, chờ GitHub xanh) rồi `npm run trien-khai` ngày 14/12. Đặc tả: `docs/superpowers/specs/2026-12-14-cap-quyen-quan-tri-he-thong-va-tai-khoan-goc.md`; quyết định: ADR-0270 (chủ gõ «Duyệt ADR-0270» sau khi triển khai). Khối dưới chép nguyên khối «DÁN VÀO» từ ô Terminal của chủ. Các bản 3.100, 3.101 và 3.103 do phiên khác nhập; mục này không ghi thay các phiên đó.

- Ngày giờ: 2026-12-14 19:24 (giờ Việt Nam)
- Commit: 3b3262dc9 Lượt kiểm GitHub: trần giờ một mảnh đo khung 8 → 14 phút, việc đo 12 → 20 phút
- Kiểm đủ bộ (GitHub): XANH lúc 2026-12-14T12:14:14Z (có đổi quy trình kiểm — xem lý do bên dưới)
- Lượt kiểm: https://github.com/Cong-ty-TNHH-Tour-Dao-Island-Tour/tourdaobooking/actions/runs/49281314496
- Đổi quy trình kiểm — lý do của chủ: may kiem GitHub cham khoang 1,7 lan sau khi kho chuyen rieng tu, phep do khung bi cat o 8 phut; noi len 14 phut, khong doi phep do (tệp điều khiển việc kiểm đổi: .github/workflows/kiem.yml; tệp điều khiển việc kiểm đổi: scripts/kiem-phan.mjs)
- Migration đã áp: 0237_thung_rac_ban_mot.sql, 0238_tai_khoan_goc.sql
- Điểm khôi phục Time Travel trước khi áp: 0000437f-00000000-00005141-8253542e409d462df5e4d6f18e5ded52
- Worker Version ID: 92f6a600-f6ee-4b16-bff7-c700fd83404f
- Kiểm dữ liệu (audit-invariants --db remote): ĐẠT
- Phiên bản: 3.104
- Cổng phiên bản trước deploy: ĐẠT
- Cổng phiên bản sau deploy: ĐẠT
- Thời gian (không tính lúc chờ chủ trả lời): day-len 0 phút 18 giây (chuẩn bị ở máy 0 phút 04 giây; chờ GitHub kiểm 0 phút 09 giây; so sánh và tóm tắt 0 phút 05 giây); trien-khai 0 phút 55 giây (cổng chỉ-đọc 0 phút 13 giây; build và đọc kết quả kiểm 0 phút 03 giây; migration 0 phút 04 giây; deploy 0 phút 29 giây; kiểm sau deploy 0 phút 06 giây); TỔNG 1 phút 13 giây

**Còn treo sau lần này (ADR-0270):** (1) CHƯA có người xác nhận bảng tài khoản gốc trên bản chạy thật có dòng gieo — chủ mở Quản lý tài khoản › khối «Quản trị hệ thống» xem dòng của mình có nhãn «Tài khoản gốc»; bảng rỗng thì không ai được giữ và phải gieo bằng một migration mới (ADR-0270, mục Hệ quả). (2) Chủ chưa bấm thử «Cấp quyền», «Gỡ quyền», «Chuyển tài khoản gốc» trên bản chạy thật. (3) Bộ kiểm đủ ở máy (`kiem-truoc-nhap`) không chạy trên bản cuối theo lời chủ «chỉ kiểm tối đa 5 phút»; GitHub kiểm đủ bộ xanh trước khi nhập.

## TRẠNG THÁI TRIỂN KHAI (cũ) — Phiên bản 3.99 ĐÃ LÊN PRODUCTION (ô tìm và bộ lọc cho chín màn danh sách; Nhật ký lọc theo khoảng ngày và người thao tác; tri thức «Cách Nền tảng vận hành» của trợ lý Mai khớp bản hiện hành — không migration)

Chủ tự chạy `day-len` (chọn `c`, chờ GitHub xanh) rồi `npm run trien-khai` ngày 11/12. Đặc tả: `docs/superpowers/specs/2026-12-11-bo-loc-cac-man-danh-sach.md`. Khối dưới chép nguyên khối «DÁN VÀO» từ ô Terminal của chủ. Các bản 3.97, 3.98 và 3.100 do phiên khác nhập; mục này không ghi thay.

- Ngày giờ: 2026-12-11 18:34 (giờ Việt Nam)
- Commit: 53dbc0d2b Bộ lọc bản 2, sửa sau kiểm: thanh lọc Nhật ký thẳng hàng, khoảng ngày ngược báo rõ, Phiếu đăng ký ẩn ô tìm khi chưa có phiếu
- Kiểm đủ bộ (GitHub): XANH lúc 2026-12-11T11:22:51Z
- Lượt kiểm: https://github.com/Cong-ty-TNHH-Tour-Dao-Island-Tour/tourdaobooking/actions/runs/48771191335
- Migration đã áp: không có
- Worker Version ID: c050bbad-0959-4389-93b2-e8d6936e2822
- Kiểm dữ liệu (audit-invariants --db remote): ĐẠT (mọi bất biến đạt, 6 cảnh báo)
- Phiên bản: 3.99
- Cổng phiên bản trước deploy: ĐẠT
- Cổng phiên bản sau deploy: ĐẠT (lần đầu production còn báo 3.98, máy chờ 20 giây thử lại thì đạt)
- Thời gian (không tính lúc chờ chủ trả lời): day-len 8 phút 56 giây (chuẩn bị ở máy 0 phút 03 giây; chờ GitHub kiểm 8 phút 48 giây; so sánh và tóm tắt 0 phút 05 giây); trien-khai 1 phút 20 giây (cổng chỉ-đọc 0 phút 19 giây; build và đọc kết quả kiểm 0 phút 05 giây; migration 0 phút 00 giây; deploy 0 phút 29 giây; kiểm sau deploy 0 phút 27 giây); TỔNG 10 phút 16 giây (vượt mục tiêu khoảng 10 phút của ADR-0179 Đ1.1, không chặn)
- **Kiểm sau phát hành (chỉ đọc, 11/12 sau 18:34):** `GET /api/auth/config` báo 3.99, bảo trì tắt; sáu trang `/staff`, `/audit`, `/thung-rac`, `/han-muc-tra-sau`, `/locations`, `/cap-dai-ly` trên production đã có ô tìm / ô lọc mới trong trang; `GET /api/audit?tu=…` khi chưa đăng nhập trả 401.
- **Kiểm trước khi nhập rút gọn theo lời chủ («chỉ tối đa 10 phút thôi»):** ở máy chỉ chạy kiểm kiểu và 167 bài kiểm có đọc tới tệp đổi sau lần trọn bộ xanh gần nhất; trọn bộ, e2e và đo khung do lượt kiểm GitHub chạy (xanh 21/21 phần).
- **Chưa kiểm:** chưa ai bấm thử các ô lọc trên bản chạy thật sau khi đăng nhập (ô «Người thao tác» với tên nhân viên thật, ô tìm Phiếu đăng ký với phiếu thật, ô tìm lượt quét ở Đối chiếu vé); chưa thử trên iPhone thật; chưa hỏi lại trợ lý Mai trên bản thật.
- **Nợ nhỏ còn lại:** thanh lọc Nhật ký và Quản lý tài khoản dài nhiều hàng ở khổ điện thoại; ô «Người thao tác» phải gõ có dấu và không khớp dòng do máy tự làm; phiếu đăng ký vượt trần 200 mỗi hàng vẫn chưa với tới (cách vá ghi ở cuối đặc tả, chờ chủ chọn).

## TRẠNG THÁI TRIỂN KHAI (cũ) — Phiên bản 3.96 ĐÃ LÊN PRODUCTION; 3.95 lên riêng ngay trước đó (3.96: ADR-0258 đơn đối tác chưa có nơi đón vẫn xác nhận được, văn phòng điền nơi đón sau bằng «Sửa đưa đón», Điều phối xe không xếp lượt chưa có nơi đón, công tắc «Đối tác không nhập nơi đón» miễn nơi đón cả chiều về — không migration; 3.95: ADR-0263 lối «Quên mã PIN?» ở màn Đăng nhập — mã 6 số qua email rồi tự đặt mã PIN mới, trang Đăng ký làm đối tác báo ngay email đã có tài khoản — migration `0235`)

Hai lần triển khai riêng trong ngày 11/12, ghi chung một mục theo lời phiên điều phối. Chủ tự chạy `day-len` rồi `npm run trien-khai` cho từng bản theo hướng dẫn của phiên điều phối. Hai khối dưới chép khối «DÁN VÀO» do phiên điều phối chuyển (chép nguyên từ ô Terminal của chủ). Người thi công ADR-0258 đối chiếu lại bằng bản ghi kết luận của lệnh nhập (`.git/tourdao-kiem/<mã>.json`), `npx wrangler deployments list` (chỉ đọc) và GET công khai `/api/auth/config`: các số đều khớp.

Đo khung (`c7a4dd7eb`, hàng rào «Kiểm trước nhập trên máy», lượt kiểm https://github.com/Cong-ty-TNHH-Tour-Dao-Island-Tour/tourdaobooking/actions/runs/48707192772) vào bản chính 11/12 10:46. Bản này chỉ đổi công cụ kiểm và tài liệu (7 tệp, không có mã chạy trên bản thật) nên không triển khai riêng; nó lên cùng 3.95.

**3.95 (ADR-0263 Quên mã PIN):**

- Ngày giờ: 2026-12-11 12:05 (giờ Việt Nam; `wrangler deployments list` ghi 2026-12-11T05:04:54Z)
- Commit: 9ee5709ff Merge remote-tracking branch 'origin/main' into claude/quen-ma-pin-adr-0263
- Kiểm đủ bộ (GitHub): XANH lúc 2026-12-11T04:44:13Z
- Lượt kiểm: https://github.com/Cong-ty-TNHH-Tour-Dao-Island-Tour/tourdaobooking/actions/runs/48714487911
- Migration đã áp: 0235_quen_ma_pin.sql
- Điểm khôi phục Time Travel trước khi áp: 0000406b-0000001a-0000513e-fe2478feed453fdcd9924bfd7d235cff
- Worker Version ID: 94c976ce-3e5e-484e-96ad-aa68052c70ec
- Kiểm dữ liệu (audit-invariants --db remote): ĐẠT (mọi bất biến đạt, 5 cảnh báo)
- Phiên bản: 3.95
- Cổng phiên bản trước deploy: ĐẠT
- Cổng phiên bản sau deploy: ĐẠT
- Thời gian (không tính lúc chờ chủ trả lời): day-len 8 phút 16 giây (chuẩn bị ở máy 0 phút 03 giây; chờ GitHub kiểm 8 phút 08 giây; so sánh và tóm tắt 0 phút 05 giây); trien-khai 0 phút 53 giây; TỔNG 9 phút 09 giây
- **Bảo trì KHÔNG bật lúc triển khai** (mục nhật ký 3.95 khuyên bật). Lần này vô hại vì `0235` chỉ thêm một bảng, hai chỉ mục và một khoá (trigger), không sửa dòng có sẵn, nên mã cũ vẫn chạy trong lúc áp.
- **Lỡ chạy triển khai trước lệnh nhập:** khoảng 11:00 `npm run trien-khai` lỡ chạy trước `day-len`; cổng phiên bản chặn (bản ở máy chưa mới hơn production), chủ chọn `k`, không có gì thay đổi.
- **Chưa kiểm:** chưa ai bấm thử «Quên mã PIN?» trên bản chạy thật (nhận mã qua email, đặt mã PIN mới, máy khác bị đăng xuất); chưa thử trên iPhone thật.
- **Còn treo:** bốn điểm chữ nhỏ của Quên mã PIN chờ chủ chọn.
- **Hoàn tác:** phát hành lại bản trước; `0235` chỉ thêm bảng, chỉ mục và khoá nên mã cũ vẫn chạy.

**3.96 (ADR-0258 đơn đối tác chưa có nơi đón):**

- Ngày giờ: 2026-12-11 12:29 (giờ Việt Nam; `wrangler deployments list` ghi 2026-12-11T05:29:16Z)
- Commit: 5cd941da1 Gộp Quên mã PIN đỉnh mới (9ee5709ff, đã chứa main c7a4dd7eb — bản Đo khung) vào nhánh ADR-0258
- Kiểm đủ bộ (GitHub): XANH lúc 2026-12-11T05:22:26Z
- Lượt kiểm: https://github.com/Cong-ty-TNHH-Tour-Dao-Island-Tour/tourdaobooking/actions/runs/48718264536
- Migration đã áp: không có
- Worker Version ID: 34826904-1e75-4155-84d1-a503a8dafa5d
- Kiểm dữ liệu (audit-invariants --db remote): ĐẠT (mọi bất biến đạt, 5 cảnh báo)
- Phiên bản: 3.96
- Cổng phiên bản trước deploy: ĐẠT
- Cổng phiên bản sau deploy: ĐẠT (người ghi kiểm lại bằng GET công khai `/api/auth/config` lúc 12:31: production báo `3.96`, bảo trì tắt)
- Thời gian (không tính lúc chờ chủ trả lời): day-len 15 phút 33 giây (chuẩn bị ở máy 0 phút 04 giây; chờ GitHub kiểm 15 phút 24 giây; so sánh và tóm tắt 0 phút 05 giây); trien-khai 0 phút 47 giây; TỔNG 16 phút 20 giây
- **CẢNH BÁO thời gian:** tổng 16 phút 20 giây vượt mục tiêu khoảng 10 phút (ADR-0179 Đ1.1), vì GitHub kiểm mất 15 phút 24 giây. Máy chỉ cảnh báo, không chặn; ghi lại để người phụ trách kỹ thuật xem.
- Trước khi nhập: `npm run kiem-truoc-nhap` ĐẠT trên 5cd941da1 (typecheck; npm test 1392 giây; e2e 1306 giây; đo khung gốc 1032 giây); người kiểm độc lập ĐẠT (lượt chính tới 068cf4ac2, lượt hẹp phủ bốn lần lưu cuối tới 5cd941da1); người chấm giao diện ĐẠT CÓ ĐIỀU KIỆN (điểm Nặng ở Điều phối xe đã sửa bằng nhãn «Chưa có nơi đón»); kịch bản Chrome `docs/evidence/2026-12-11-adr-0258/` 10/10.
- **Không cần bảo trì:** không migration.
- **Chưa kiểm:** chưa ai bấm thử luồng nơi đón mới trên bản chạy thật (đối tác gửi đơn chưa có nơi đón khi công tắc bật, văn phòng xác nhận, Điều phối xe giữ lượt, «Sửa đưa đón» điền nơi đón); chưa xem màn hiện ra sau khi bấm xếp một lượt đang bị giữ; chưa thử trên iPhone thật.
- **Còn treo:** hai nợ chữ của ADR-0258 chờ chủ chọn — dòng nhắc «Cần … trước khi xếp xe» ở trang đơn, câu gợi ý dưới ô nơi đón ở bảng «Còn vé» (bảng kế hoạch `docs/superpowers/plans/2026-12-11-adr-0258-don-doi-tac-thieu-noi-don.md`).
- **Hoàn tác:** phát hành lại 3.95 (Worker `94c976ce-3e5e-484e-96ad-aa68052c70ec`); không migration nên mã cũ chạy ngay. Lưu ý: bản 3.95 không có lớp giữ lượt chưa có nơi đón ở Điều phối xe, nên đơn đã xác nhận mà còn chữ tạm «(chưa ghi nơi đón)» phải được văn phòng điền nơi đón trước khi xếp xe.

## TRẠNG THÁI TRIỂN KHAI (cũ) — Phiên bản 3.94 ĐÃ LÊN PRODUCTION, kèm 3.93 (3.94: ADR-0264 văn phòng «Sửa» thay phiếu đăng ký đang chờ xác minh, nút «Xoá» phiếu vào Thùng rác — chỉ Quản trị hệ thống khôi phục, Nhân sự bật được «Quyền xoá»; nút «Thoát phiếu này» trên trang đăng ký; 3.93: ADR-0262 Quản trị hệ thống tự sửa nội dung trang giới thiệu đăng ký đối tác; migration `0232`, `0234`)

Chủ tự chạy `day-len` rồi `npm run trien-khai` bằng `!` theo hướng dẫn của phiên điều phối. Phiên điều phối kiểm bằng GET công khai `/api/auth/config`: production báo `3.94`, bảo trì tắt; người thi công 3.94 kiểm lại cùng cách lúc ghi mục này, cùng kết quả. Khối dưới chép nguyên văn khối «DÁN VÀO» do phiên điều phối chuyển.

- Ngày giờ: 2026-12-11 06:54 (giờ Việt Nam)
- Commit: c2bd585d9 Gộp main máy 5281c7e04 (đặc tả rà soát đăng ký, ADR-0263, sổ việc) vào nhánh 3.94 để nhập chung một lần
- Kiểm đủ bộ (GitHub): XANH lúc 2026-12-10T23:52:01Z
- Lượt kiểm: https://github.com/Cong-ty-TNHH-Tour-Dao-Island-Tour/tourdaobooking/actions/runs/48675293731
- Migration đã áp: 0232_noi_dung_trang_gioi_thieu.sql, 0234_thung_rac_phieu_dang_ky.sql
- Điểm khôi phục Time Travel trước khi áp: 0000403d-00000000-0000513d-6d54d8366911d1b96ff42432254344af
- Worker Version ID: 04c385a4-796f-4dc7-ba93-0af52d89dc1f
- Kiểm dữ liệu (audit-invariants --db remote): ĐẠT (mọi bất biến đạt, 5 cảnh báo không chặn; R-DK-XOA-1, R-DK-XOA-2 ✓)
- Phiên bản: 3.94
- Cổng phiên bản trước deploy: ĐẠT
- Cổng phiên bản sau deploy: ĐẠT
- Thời gian: day-len 7 phút 40 giây; trien-khai 0 phút 51 giây; TỔNG 8 phút 31 giây
- **3.93 lên cùng lượt này:** 3.93 (ADR-0262, migration `0232`) đã nhập bản chính nhưng chưa từng triển khai riêng; nó lên production lần đầu cùng 3.94.
- **Công tắc «Quyền xoá» cho vai Nhân sự đang TẮT** (migration `0234` gieo tắt); chủ chưa bật. Muốn Nhân sự xoá được thì Quản trị hệ thống bật ở Quản lý tài khoản.
- **Địa chỉ kho đã đổi:** GitHub báo kho đã chuyển sang `Cong-ty-TNHH-Tour-Dao-Island-Tour/tourdaobooking`. Chủ xác nhận tự chuyển kho; `origin` trên máy đã đổi sang địa chỉ mới (11/12).
- **Chưa kiểm:** chưa ai bấm thử «Sửa», «Xoá», khôi phục phiếu hay «Thoát phiếu này» trên bản chạy thật; chưa thử trên iPhone thật.
- **Hoàn tác:** phát hành lại bản trước; `0232`, `0234` chỉ thêm bảng, view và khoá (trigger), không sửa dòng có sẵn, nên mã cũ vẫn chạy.

## TRẠNG THÁI TRIỂN KHAI (cũ) — Phiên bản 3.92 ĐÃ LÊN PRODUCTION (ADR-0254: khung giờ đón, ngày bắt đầu thu phí đưa đón và tên thương hiệu trên ảnh gửi đối tác theo điểm đến; ADR-0260, ADR-0261 đổi cách `day-len` hỏi lý do và thêm lựa chọn nhập ngay, GitHub kiểm sau; migration `0230`, `0231`)

Chủ tự chạy `day-len` rồi `npm run trien-khai` bằng `!` theo hướng dẫn của phiên điều phối. Phiên điều phối kiểm lúc triển khai xong: production báo `3.92`, bảo trì tắt; khối dưới chép nguyên văn từ đầu ra của lệnh, người thi công bản 2 phần ba ghi mục này.

- Ngày giờ: 2026-12-10 15:53 (giờ Việt Nam)
- Commit: d724bf483 Gộp bản chính (sinh lại bảng tham chiếu sau ADR-0259) vào nhánh ADR-0260, ADR-0261
- Kiểm đủ bộ (GitHub): XANH lúc 2026-12-10T08:46:26Z (có đổi quy trình kiểm — xem lý do bên dưới)
- Lượt kiểm: https://github.com/Cong-ty-TNHH-Tour-Dao-Island-Tour/tourdaobooking/actions/runs/48506533026
- Đổi quy trình kiểm — lý do của chủ: chỉ hỏi lý do khi có dấu hiệu xấu, thêm lựa chọn nhập ngay kiểm sau (tệp điều khiển việc kiểm đổi: scripts/kiem-phan.mjs; tệp điều khiển việc kiểm đổi: scripts/release-lib.mjs)
- Tệp luật đã đổi — lý do của chủ: Thêm ADR-0260 và ADR-0261 chủ duyệt 10/12, chặn AI chạy bộ theo dõi nền (.claude/hooks/guard-remote-lib.mjs; .claude/settings.json; docs/adr/ADR-0254-cai-dat-theo-diem-den.md; docs/adr/ADR-0260-day-len-chi-hoi-ly-do-khi-doi-luat-that-hoac-bo-may-kiem.md; docs/adr/ADR-0261-nhap-ngay-github-kiem-sau.md; docs/adr/README.md)
- Migration đã áp: 0230_khung_gio_don_theo_diem_den.sql, 0231_ngay_thu_phi_don_theo_diem_den.sql
- Điểm khôi phục Time Travel trước khi áp: 00003fc8-00000000-0000513d-720dd2430a25778b2afe78d06be7a47a
- Worker Version ID: 7df87828-12d1-45c8-bf0e-5179cacdb269
- Kiểm dữ liệu (audit-invariants --db remote): ĐẠT
- Phiên bản: 3.92
- Cổng phiên bản trước deploy: ĐẠT
- Cổng phiên bản sau deploy: ĐẠT
- Thời gian (không tính lúc chờ chủ trả lời): day-len 8 phút 21 giây; trien-khai 1 phút 17 giây; TỔNG 9 phút 38 giây
- **Ngoài khối (cùng đầu ra):** kiểm dữ liệu «Mọi bất biến đạt», 4 cảnh báo không chặn.
- **Bảo trì KHÔNG bật lúc triển khai.** Lần này vô hại vì `0230`, `0231` chỉ thêm cột và khoá (trigger), mã cũ vẫn chạy trong lúc áp. Lần có migration đổi dữ liệu thì phải bật.
- **Hai lần nhập:** lần nhập đầu từ đỉnh `bb8ecb272` đỏ ở GitHub vì bảng tham chiếu chưa sinh lại sau khi gộp ADR-0259; sửa ở `19f5422c1` rồi nhập lại, xanh. Trong lúc đó lệnh nhập thứ hai (nhánh ADR-0260, ADR-0261) chen vào bản chính lúc 15:38 sau khi đã gộp `19f5422c1`, nên bản triển khai là `d724bf483` (chứa cả hai việc).
- **Chưa kiểm:** chưa ai đặt khung giờ đón hay ngày thu phí riêng cho một điểm đến trên bản chạy thật; chưa thử ảnh gửi đối tác với điểm đến thứ hai; chưa thử trên iPhone thật. Khi chỉ có một điểm đến thì hành vi như cũ.
- **Hoàn tác:** phát hành lại bản trước; migration chỉ thêm cột và khoá nên mã cũ vẫn chạy (cột mới để trống, mọi dòng cũ là «chung cho mọi điểm đến»).

## TRẠNG THÁI TRIỂN KHAI (cũ) — Phiên bản 3.91 ĐÃ LÊN PRODUCTION (ADR-0259: mọi tài khoản tự thêm hoặc đổi email đăng nhập ở trang «Tôi» bằng mã 6 số gửi qua email; chống dò PIN tính theo tài khoản; migration `0229`) — triển khai 2026-12-10 14:23 giờ Việt Nam

Chủ tự chạy `day-len` rồi `npm run trien-khai` bằng `!` trong phiên thi công ADR-0259. Phiên thi công đọc ô Terminal của chủ và GET công khai `/api/auth/config` lúc 14:25: báo `3.91`, bảo trì tắt.

- Ngày giờ: 2026-12-10 14:23 (giờ Việt Nam)
- Commit: db8aee6a4 ADR-0259: nút mở khối «Email đăng nhập» là nút phụ
- Kiểm đủ bộ (GitHub): XANH lúc 2026-12-10T07:17:31Z (có đổi quy trình kiểm — xem lý do bên dưới)
- Lượt kiểm: https://github.com/Cong-ty-TNHH-Tour-Dao-Island-Tour/tourdaobooking/actions/runs/48493259083
- Đổi quy trình kiểm — lý do của chủ: Thêm kịch bản thử email-dang-nhap cho ADR-0259 (thêm, đổi, trùng email, đăng nhập bằng email) vào danh sách e2e. (tệp điều khiển việc kiểm đổi: tests/e2e/danh-sach.mjs)
- Tệp luật đã đổi — lý do của chủ: Thêm ADR-0259 chủ đã duyệt 10/12 «Duyệt ADR-0259, câu 1 chọn a; cho nới ba rào theo mục Hệ quả; cho phép xây trên HC-5.19.» và dòng mục lục ADR. (docs/adr/ADR-0259-moi-tai-khoan-tu-them-email-dang-nhap.md; docs/adr/README.md)
- Migration đã áp: 0229_email_dang_nhap_moi_tai_khoan.sql
- Điểm khôi phục Time Travel trước khi áp: 00003fb2-00000000-0000513d-ecbf8881debe4fc10f685c84fe668f4d
- Worker Version ID: 7d667f1a-f3d8-4e72-905d-1e83b0c6322d
- Kiểm dữ liệu (audit-invariants --db remote): ĐẠT
- Phiên bản: 3.91
- Cổng phiên bản trước deploy: ĐẠT
- Cổng phiên bản sau deploy: ĐẠT
- Thời gian (không tính lúc chờ chủ trả lời): day-len 8 phút 23 giây; trien-khai 1 phút 04 giây; TỔNG 9 phút 27 giây
- **Ngoài khối (cùng đầu ra):** kiểm dữ liệu «mọi bất biến đạt», 4 cảnh báo không chặn (phiên thi công không đọc tên từng cảnh báo).
- **Lần nhập đầu (13:55) đỏ ở GitHub:** đo khung trang «Tôi» báo hai nút nền đặc (trần một nút mỗi màn); sửa ở `db8aee6a4` rồi nhập lại. Chủ bảo bỏ bộ kiểm đủ trên máy trước khi nhập, nên lỗi này chỉ lộ ở GitHub.
- **Chưa kiểm:** chưa ai thêm email đăng nhập trên bản chạy thật, tức chưa có thư mã thật nào được gửi; chưa thử trên iPhone thật; không rõ bảo trì có được bật lúc áp migration không (lúc kiểm đang tắt).
- **Còn treo:** chữ mới chờ chủ chọn (tên khối, nút, câu báo, hai thư, nhãn nhật ký); chủ tự xem chính sách riêng tư đang đăng. Báo cáo: `docs/superpowers/plans/2026-12-10-email-dang-nhap-moi-tai-khoan-bao-cao-ket-qua.md`.
- **Hoàn tác:** phát hành lại bản trước; migration chỉ thêm bảng nên mã cũ vẫn chạy. Email đã ghi vẫn đăng nhập được ở bản 3.89 trở lên.

## TRẠNG THÁI TRIỂN KHAI (cũ) — Phiên bản 3.90 ĐÃ LÊN PRODUCTION (ADR-0250: mọi đơn mới có một đối tác đứng tên — người mua lần đầu thành hồ sơ mang loại «Khách lẻ»; ADR-0251 sửa đổi 9/12 và 10/12: «Khách lẻ» trả phí đưa đón trong tổng, có QR công ty) — migration `0225` — triển khai 2026-12-10 13:22 giờ Việt Nam

Chủ tự chạy `day-len` rồi `npm run trien-khai` bằng `!` trong phiên điều phối. Phiên điều phối đọc ô Terminal của chủ và GET công khai, chép nguyên văn khối dưới; người thi công bản 3 ghi mục này.

- Ngày giờ: 2026-12-10 13:22 (giờ Việt Nam)
- Commit: 73c1e06fc Sổ bản 3: gộp 3.88/3.89, số bản 3.90, kết quả bộ kiểm cuối
- Kiểm đủ bộ (GitHub): XANH lúc 2026-12-10T06:11:29Z (có đổi quy trình kiểm — xem lý do bên dưới)
- Lượt kiểm: https://github.com/Cong-ty-TNHH-Tour-Dao-Island-Tour/tourdaobooking/actions/runs/48484264930
- Đổi quy trình kiểm — lý do của chủ: Bản 3 (ADR-0250): thêm bất biến R-ORD-BD1, R-ORD-BD2, R-PTY-SDT1, R-PRC-MM1 và cột tiền mới; thêm, sửa kịch bản e2e cho đơn có đối tác; đơn thử mang tên riêng theo số để danh sách nghi trùng không vượt trần. (tệp điều khiển việc kiểm đổi: scripts/audit-checks.mjs; tệp điều khiển việc kiểm đổi: scripts/cot-tien.mjs; tệp điều khiển việc kiểm đổi: tests/e2e/danh-sach.mjs; tệp điều khiển việc kiểm đổi: tests/e2e/lib.mjs; tệp điều khiển việc kiểm đổi: tests/e2e/run.mjs; tệp điều khiển việc kiểm đổi: tests/e2e/thoi-gian.json)
- Tệp luật đã đổi — lý do của chủ: ADR-0250 chủ duyệt 9/12 («Duyệt ADR-0250»); hai mục sửa đổi ADR-0251 ngày 9/12 và 10/12 chủ gõ «Duyệt» trong phiên thi công bản 3; mục lục ADR cập nhật theo. (docs/adr/ADR-0250-moi-don-co-doi-tac-dung-ten.md; docs/adr/ADR-0251-phi-dua-don-chi-doi-tac-tra-cong-ty.md; docs/adr/README.md)
- Migration đã áp: 0225_don_co_doi_tac.sql
- Điểm khôi phục Time Travel trước khi áp: 00003fa2-00000000-0000513d-6821619827ebe19c0b1909e53e8128af
- Worker Version ID: a0280f91-f99d-464b-a310-137a3b016f8a
- Kiểm dữ liệu (audit-invariants --db remote): ĐẠT
- Phiên bản: 3.90
- Cổng phiên bản trước deploy: ĐẠT
- Cổng phiên bản sau deploy: ĐẠT
- Thời gian (không tính lúc chờ chủ trả lời): day-len 8 phút 28 giây (chuẩn bị ở máy 0 phút 03 giây; chờ GitHub kiểm 8 phút 20 giây; so sánh và tóm tắt 0 phút 05 giây); trien-khai 1 phút 03 giây (cổng chỉ-đọc 0 phút 19 giây; build và đọc kết quả kiểm 0 phút 03 giây; migration 0 phút 07 giây; deploy 0 phút 26 giây; kiểm sau deploy 0 phút 08 giây); TỔNG 9 phút 31 giây
- **Ngoài khối (cùng đầu ra):** migration 0225 áp thành công (17 câu); kiểm dữ liệu «mọi bất biến đạt», 4 cảnh báo không chặn — phiên này chưa đọc tên từng cảnh báo; số vi phạm không ghi vì kho công khai. GET công khai `/api/auth/config` báo `3.90`.
- **Lệch runbook — ghi đúng sự thật:** chủ KHÔNG bật bảo trì trước khi triển khai (bước 1 bên dưới bị bỏ qua; lúc kiểm, bảo trì tắt). Hệ quả có thể có: từ lúc Worker mới chạy tới khi gán cấp cho «Khách lẻ», đơn của người mua mới thiếu cấp có mức (xem lý do ở bước 1).
- **Chờ chủ xác nhận:** bước 3 (gán loại «Khách lẻ» vào cấp 6 và đặt mức «mọi dịch vụ») và bước 4 (chạy lại kiểm dữ liệu chỉ đọc, `R-PRC-MM1` phải hết) chủ làm SAU khi triển khai — lúc ghi mục này chưa có xác nhận đã làm.
- **Chưa kiểm:** chưa ai báo đã lập một đơn người mua lần đầu trên bản chạy thật (hồ sơ «Khách lẻ» tự tạo, phí đưa đón trong tổng, có QR công ty); chưa thử iPhone thật.

Phần dưới là ghi chú lúc chờ phát hành 3.90 (runbook, hoàn tác), giữ để tra.

**Trạng thái (ghi 9/12/2026, người thi công Task 9):** nhánh `claude/mot-loai-khach-ban-3-9ab134`, CHƯA gộp bản chính, CHƯA lên production; còn chờ Task 10 (người kiểm độc lập, người chấm giao diện, ảnh hai khổ chủ duyệt). Đặc tả: `docs/superpowers/specs/2026-12-07-mot-loai-khach-doi-tac-design.md` (lát A, B); kế hoạch: `docs/superpowers/plans/2026-12-07-mot-loai-khach-ban-3-moi-don-co-doi-tac.md`; sổ điều phối: `docs/superpowers/plans/2026-12-07-mot-loai-khach-thi-cong-nhat-ky.md` (mục «Bản 3»).

0. **Điều kiện trước:** người kiểm độc lập «đạt»; chủ duyệt ảnh hai khổ. Lúc nhập: lấy lại số migration và số bản trên bản chính mới nhất và mọi nhánh chưa gộp (gộp 9/12 tối sau bản phí đưa đón, nay 3.88: migration đổi 0208 → `0225`, dựng lại ba trigger của `orders` trên thân 0224 — giữ cột `destination_code`, `transfer_fee_on_booker`; số bản 3.89, gộp 10/12 sau 3.89 đăng ký dùng ngay thành 3.90). Phiên «Điểm đến» bản 1 cũng dựng lại `orders_delivered_lock` và `orders_trash_frozen_update`: bản nào nhập sau dựng lại trigger với cột của cả hai rồi chạy lại đủ bộ kiểm. Bốn tệp điều khiển việc kiểm (`tests/e2e/lib.mjs`, `scripts/audit-checks.mjs`, `tests/e2e/danh-sach.mjs`, `tests/e2e/thoi-gian.json`) đổi nên `day-len` sẽ hỏi lý do: «ADR-0250 Đ3 cấm lưu, xác nhận đơn mới không đối tác: mặc định của đơn thử đổi sang có bên đặt người mua mới; thêm hàm dựng đơn khách lẻ kiểu cũ; thêm ba luật kiểm dữ liệu R-ORD-BD1, R-PTY-SDT1, R-PRC-MM1 và kịch bản mot-loai-khach.»
1. **Bật bảo trì TRƯỚC khi triển khai** (chủ, tài khoản Quản trị hệ thống): Tôi › Chế độ bảo trì, chọn 120 phút. Lý do: từ lúc Worker mới chạy, đơn của người mua mới cần cấp có mức; chưa gán cấp thì nhân viên lập đơn sẽ kẹt ở bước «Khách đã trả đủ».
2. **Nhập và triển khai** (ở thư mục gốc dự án; một migration `0225`; `trien-khai` lấy điểm Time Travel TRƯỚC khi áp):
   ```
   cd /Users/tuanbao/Documents/Projects/ctytnhhtourdao/tourdao-sales
   ```
   ```
   npm run day-len -- claude/mot-loai-khach-ban-3-9ab134
   ```
   ```
   npm run trien-khai
   ```
3. **NGAY SAU khi áp migration, trong lúc bảo trì còn bật:** gán loại «Khách lẻ» vào một cấp (ý chủ: cấp 6) bằng nút «Gán cho vai trò» ở màn Cấp độ đại lý, rồi đặt mức hoa hồng phạm vi «mọi dịch vụ» cho cấp đó (0 % cũng là một mức). Trong lúc bảo trì chỉ tài khoản Quản trị hệ thống vào được, nên chủ làm bước này bằng tài khoản đó (Quản trị hệ thống có quyền ghi mức như Kế toán); muốn Kế toán tự làm thì phải tắt bảo trì trước, khi đó nhân viên đã lập đơn được.
4. **Chủ chạy kiểm dữ liệu chỉ đọc** và xem dòng `R-PRC-MM1` đã hết (cảnh báo này còn là bước 3 chưa xong):
   ```
   cd /Users/tuanbao/Documents/Projects/ctytnhhtourdao/tourdao-sales && node scripts/audit-invariants.mjs --db remote
   ```
   Thoát 1 = vi phạm, 2 = không chạy được (không phải dữ liệu sạch). `R-ORD-BD1` phải sạch ngay sau khi áp (mốc đặt lúc áp).
5. **Tắt bảo trì** (Tôi › Chế độ bảo trì). Rồi mới báo nhân viên dùng.

**Hoàn tác:** theo mục «Hoàn tác» của ADR-0250 — phát hành lại bản trước; cột mới, loại «Khách lẻ», hồ sơ đã mang loại đó để nguyên. Sau khi đã áp 0225 mà chạy lại Worker cũ thì đơn xác nhận trong lúc đó không có dấu ⇒ `R-ORD-BD1` báo lỗi (đúng, trình chủ, không tự sửa dữ liệu).
**Chưa kiểm:** chưa chạy trên bản chạy thật; chưa kiểm bản chạy thật hiện còn cấp nào (ADR-0245 đã xoá cấp và mức ngày 8/12); chưa thử iPhone thật.

## TRẠNG THÁI TRIỂN KHAI (cũ) — Phiên bản 3.89 ĐÃ LÊN PRODUCTION, kèm 3.88 (3.89: ADR-0257 đăng ký dùng ngay, hậu kiểm sau — công tắc «Mở tài khoản ngay» mặc định tắt, đăng nhập bằng số điện thoại hoặc email, danh sách «Chờ hậu kiểm»; 3.88: ADR-0251 phí đưa đón của đơn có đối tác đứng tên do đối tác trả Công ty) — migration `0224` (bản sửa) và `0228` — triển khai 2026-12-10 11:02 giờ Việt Nam

Chủ tự chạy `day-len` (10:46–10:54) rồi `npm run trien-khai` (bật bảo trì trước khi áp) trong ô Terminal; lần nhập chung do phiên ADR-0257 gộp bản 4 vào nhánh `claude/hungry-mendeleev-eb4eec`. Phiên «Thiết kế lại trang đăng ký» đọc ô Terminal và chép nguyên văn khối dưới; người thi công bản 4 ghi mục này. Mục 3.86, 3.87 ghi ở nhánh khác, không chép lại ở đây.

- Ngày giờ: 2026-12-10 11:02 (giờ Việt Nam)
- Commit: 5bc632522 Merge branch 'claude/mot-loai-khach-ban-4-a2dca5' into claude/hungry-mendeleev-eb4eec
- Kiểm đủ bộ (GitHub): XANH lúc 2026-12-10T03:54:05Z (có đổi quy trình kiểm — xem lý do bên dưới)
- Lượt kiểm: https://github.com/Cong-ty-TNHH-Tour-Dao-Island-Tour/tourdaobooking/actions/runs/48466919508
- Đổi quy trình kiểm — lý do của chủ: Thêm bất biến R-DK-9 (không đơn trả sau khi bên đặt chờ hậu kiểm), theo ADR-0257 Đ5.5 chủ đã duyệt. (tệp điều khiển việc kiểm đổi: scripts/audit-checks.mjs)
- Tệp luật đã đổi — lý do của chủ: ADR-0257 thêm mục Bổ sung sau duyệt 10/12 ghi nguyên văn lời chủ «duyệt cả hai, căn cước chọn a». (docs/adr/ADR-0257-dang-ky-dung-ngay-hau-kiem.md; docs/adr/README.md)
- Migration đã áp: 0224_phi_don_ben_dat_tra.sql, 0228_dang_ky_dung_ngay_hau_kiem.sql
- Điểm khôi phục Time Travel trước khi áp: 00003f85-00000008-0000513d-61b65c6a301a3931a0083644586d713c
- Worker Version ID: 6c7345f8-2a01-4c59-a609-355f7098457f
- Kiểm dữ liệu (audit-invariants --db remote): ĐẠT
- Phiên bản: 3.89
- Cổng phiên bản trước deploy: ĐẠT
- Cổng phiên bản sau deploy: ĐẠT
- Thời gian (không tính lúc chờ chủ trả lời): day-len 7 phút 54 giây (chuẩn bị ở máy 0 phút 02 giây; chờ GitHub kiểm 7 phút 47 giây; so sánh và tóm tắt 0 phút 05 giây); trien-khai 0 phút 49 giây (cổng chỉ-đọc 0 phút 13 giây; build và đọc kết quả kiểm 0 phút 02 giây; migration 0 phút 03 giây; deploy 0 phút 27 giây; kiểm sau deploy 0 phút 04 giây); TỔNG 8 phút 43 giây
- **Ngoài khối (cùng đầu ra):** kiểm dữ liệu «mọi bất biến đạt», 3 cảnh báo không chặn: R-VC-14 (xe thiếu giấy tờ điều kiện xuất bến, có từ trước), R-PRC-5 (mức hoa hồng còn hiệu lực của hồ sơ đã thôi vai, có từ 3.87), **R-TC-4 MỚI so với 3.87** (tổ chức có liên kết mà không có người quản lý còn hiệu lực) — chưa rõ do dữ liệu hay do mã, AI không đọc được D1 thật. Số vi phạm không ghi vì kho công khai. wrangler áp 0224 rồi 0228, cả hai thành công. Kiểm lại chỉ đọc khoảng 11:05: `GET /api/auth/config` trả 3.89, bảo trì tắt.
- **Lần thử trước (sáng 10/12) dừng ở 0224:** câu điền `transfer_fee_on_booker` vấp khoá Thùng rác `orders_trash_frozen_booker` (`da_xoa`, 5 đơn đã rời nháp nằm trong Thùng rác), D1 huỷ trọn tệp, production không đổi. Sửa tệp 0224 (chưa áp lần nào): gỡ hai khoá Thùng rác trước câu điền, dựng lại sau (khuôn 0225) — lần lưu `dca333e9f` do chủ chép; bài canh `src/migrations-ap-voi-thung-rac.test.ts` (`87ab16e8e`, dòng ở `docs/SO-HANG-RAO.md`). Ghi chú đầy đủ: sổ điều phối `docs/superpowers/plans/2026-12-07-mot-loai-khach-thi-cong-nhat-ky.md`.
- **Chưa kiểm:** chưa ai báo đã mở đơn mới có đối tác và đưa đón trên bản chạy thật (biên nhận không có phí; khối hoa hồng có «Phí đưa đón», số trả Công ty bằng phiếu công nợ); cảnh báo R-ORD-PD-5 có hay không — không thấy trong dữ kiện; R-TC-4 chưa ai xem.

Phần dưới là ghi chú lúc chờ phát hành 3.88 (9/12), giữ để tra hoàn tác.

- **Gì đổi:** đơn có đối tác đứng tên xác nhận TỪ bản này: phí đưa đón ra khỏi tổng tiền của khách, phải thu, biên nhận, ảnh gửi khách; đối tác nợ Công ty khoản phí (dòng «Phí đưa đón» trên sổ, ghi cùng lô với xác nhận / sửa số khách / huỷ / đổi khách); «Đã thu» của Công nợ đại lý tính phần đối tác nộp cho phí. Đơn xác nhận trước bản này (dấu 0) giữ nguyên mọi số. Mô tả mã: `docs/SYSTEM-DESIGN.md` §5 (mục ADR-0251) và §6 (d6).
- **Runbook (thứ tự):** (1) **bật chế độ bảo trì** trước khi áp (mã cũ lưu nháp sẽ ghi lại tổng gồm phí trong lúc migration viết lại tổng của nháp có đối tác); (2) `npm run trien-khai` áp MỘT migration `0224_phi_don_ben_dat_tra.sql` (thêm cột dấu, điền 0 cho mọi đơn đã rời nháp, trừ phí khỏi tổng của nháp có đối tác — bỏ qua nháp có lời khai / cọc vượt tổng mới, dựng lại năm trigger, thêm trigger gác dấu, loại dòng / loại phiếu `PHI_DUA_DON`, hai view, mốc kiểm R-ORD-PD-4) rồi triển khai mã; (3) tắt bảo trì. Kiểm lại `ls migrations` ngay trước khi nhập (số 0224 giữ chỗ; 0205–0209 có thể thuộc nhánh khác).
- **Hoàn tác:** CỬA MỘT CHIỀU với đơn đã xác nhận theo luật mới (ADR-0251 mục Hoàn tác): phát hành lại bản trước sẽ hiểu sai phải thu của các đơn dấu 1 (thiếu đúng số phí) và không đọc dòng `PHI_DUA_DON`. Có đơn dấu 1 rồi thì chỉ sửa tiến, không quay lùi. Trước khi có đơn dấu 1 nào: phát hành lại bản trước được (cột, trigger mới để nguyên; trigger khớp tạm tính coi dấu trống như luật cũ).
- **Việc sau triển khai (chủ tự chạy, chỉ đọc):** `node scripts/audit-invariants.mjs --db remote` — kỳ vọng không lỗi; cảnh báo R-ORD-PD-5 (nếu có) liệt kê nháp mà migration bỏ qua vì lời khai / cọc vượt tổng mới (lưu lại nháp là tự tính lại). Mở một đơn mới có đối tác và đưa đón: biên nhận không có phí, khối hoa hồng có «Phí đưa đón» và số trả Công ty bằng phiếu công nợ.
- **Đã kiểm lúc ghi:** xem báo cáo của người thi công bản 4 Task 8 ở sổ điều phối `docs/superpowers/plans/2026-12-07-mot-loai-khach-thi-cong-nhat-ky.md` (mục Bản 4). Sau lúc ghi đã chạy thêm: vòng chấm giao diện và vòng sửa 1 (B4-R33–R35), kiểm độc lập bản sửa 0224 (B4-R37) — cùng sổ.

## TRẠNG THÁI TRIỂN KHAI (cũ) — Phiên bản 3.85 ĐÃ LÊN PRODUCTION (ADR-0256: Quản trị hệ thống bỏ được bắt buộc «Số giấy chứng nhận đăng ký kinh doanh» của phiếu đăng ký; màn duyệt không còn báo nhầm «vai đã tắt») — migration `0221` — triển khai 2026-12-09 18:32 giờ Việt Nam

Chủ tự chạy `day-len -- claude/dang-ky-dau-sao-290ae7` (chọn `c`) rồi `trien-khai` trong ô Terminal; phiên `claude/dang-ky-dau-sao-290ae7` đọc ô Terminal và chép nguyên văn khối dưới. Kiểm lại chỉ đọc sau đó: `GET /api/auth/config` trả `3.85`.
- Ngày giờ: 2026-12-09 18:32 (giờ Việt Nam)
- Commit: d9a4d1b7d Bài kiểm 0097 (dựng lại bảng mức): bỏ qua migration 0221 như các tệp áp sau 0097 khác
- Kiểm đủ bộ (GitHub): XANH lúc 2026-12-09T11:25:43Z
- Lượt kiểm: https://github.com/Cong-ty-TNHH-Tour-Dao-Island-Tour/tourdaobooking/actions/runs/48289901426
- Tệp luật đã đổi — lý do của chủ: Thêm ADR-0256 chủ đã quyết (docs/adr/ADR-0256-so-giay-chung-nhan-dang-ky-kinh-doanh-chon-duoc-bat-buoc.md; docs/adr/README.md)
- Migration đã áp: 0221_so_gpkd_chon_duoc_bat_buoc.sql (dựng lại `dk_submission_org`, một dòng `dk_policy` mới `mig-0221`)
- Điểm khôi phục Time Travel trước khi áp: 00003edf-00000080-0000513c-d84952e2cdc09aafd1c161c19d98cf65
- Worker Version ID: 50b2b803-fdd6-406c-a75e-aed68f6bdca2
- Kiểm dữ liệu (audit-invariants --db remote): ĐẠT
- Cổng phiên bản trước deploy: ĐẠT; sau deploy: ĐẠT. Tổng 9 phút 16 giây.
- **Chưa kiểm:** `GET /api/dang-ky/cau-hinh` sau triển khai trả ô bắt buộc chọn = chỉ «vai» (không có `toChuc.soGpkd` mà dòng `mig-0221` lẽ ra thêm) — hoặc chủ đã lưu lại khối «Nhận đăng ký mới» sau khi áp, hoặc dòng `mig-0221` không đứng đầu; chưa đọc được bảng trên bản thật (luật cấm `d1 execute` remote). Chủ chưa bấm thử phiếu tổ chức không số.
- Điểm quay lại: Worker `a5b8dab3…` (3.84); mã 3.84 đọc được bảng mới (chỉ nới NOT NULL), nhưng phiếu không số GPKD đã gửi sau 3.85 sẽ vấp mã 3.84 ở bước duyệt.

## TRẠNG THÁI TRIỂN KHAI (cũ) — Phiên bản 3.84 ĐÃ LÊN PRODUCTION (ADR-0255: Quản trị hệ thống chọn ô bắt buộc của phiếu đăng ký ở khối «Nhận đăng ký mới»; Họ tên, Số điện thoại, Tên tổ chức luôn bắt buộc) — migration `0218` — triển khai 2026-12-09 khoảng 17:00 giờ Việt Nam

- Commit: 199da02fa Bài kiểm bất biến R-DK-7: câu chèn dk_policy theo vị trí thêm cột form_required_fields (migration 0218)
- Kiểm đủ bộ (GitHub): XANH lúc 2026-12-09T09:55:04Z (lượt nhập đầu ĐỎ ở R-DK-7, sửa rồi nhập lại)
- Tệp luật đã đổi — lý do của chủ: Thêm ADR-0255 chủ đã duyệt
- Migration đã áp: 0218_o_bat_buoc_phieu_dang_ky.sql. Điểm khôi phục Time Travel trước khi áp: 00003eca-00000000-0000513c-cfa998281562d7e229ffc488c938c500
- Worker Version ID: a5b8dab3-e435-4230-a7e8-05775c408c69. Kiểm dữ liệu (remote): ĐẠT. Tổng 17 phút 25 giây (chờ GitHub 16 phút 34 giây).
- Người kiểm độc lập: ĐẠT, ba điểm nhỏ — đã sửa ở 3.85.

## TRẠNG THÁI TRIỂN KHAI (cũ) — Phiên bản 3.83 ĐÃ LÊN PRODUCTION (trang đăng ký: dấu «*» cho ô bắt buộc, câu «* là ô bắt buộc») — không migration — triển khai 2026-12-09 khoảng 15:50 giờ Việt Nam

- Commit: cd6b5a394. Kiểm đủ bộ (GitHub): XANH lúc 2026-12-09T08:49:04Z. Worker Version ID: không chép được (khối cuối của trien-khai không được dán). Kiểm lại chỉ đọc: `GET /api/auth/config` trả `3.83`.

## TRẠNG THÁI TRIỂN KHAI (cũ) — Phiên bản 3.82 ĐÃ LÊN PRODUCTION (ADR-0246: văn phòng làm thay đối tác không tự ghi được — xem «Phiếu công nợ với Tour Đảo», «Ghi đối tác đã chuyển tiền», Kế toán xác nhận một lần; migration `0204`)

Chủ tự chạy `day-len -- claude/sharp-bun-b6902c` (chọn `c`) rồi `trien-khai` trong ô Terminal. Phiên điều phối bản 2 đọc ô Terminal và chép nguyên văn khối «DÁN VÀO docs/HANDOFF-N1.md» bên dưới. Đặc tả: `docs/superpowers/specs/2026-12-07-mot-loai-khach-doi-tac-design.md` (lát E); kế hoạch và sổ điều phối: `docs/superpowers/plans/2026-12-07-mot-loai-khach-ban-2-van-phong-lam-thay.md`, `docs/superpowers/plans/2026-12-07-mot-loai-khach-thi-cong-nhat-ky.md` (mục «Bản 2»).

- Ngày giờ: 2026-12-09 08:26 (giờ Việt Nam)
- Commit: aaafad79b Tệp kết quả: ghi vòng kiểm độc lập 5 và bộ kiểm đủ trên 82c7faadd
- Kiểm đủ bộ (GitHub): XANH lúc 2026-12-09T01:24:30Z
- Lượt kiểm: https://github.com/Cong-ty-TNHH-Tour-Dao-Island-Tour/tourdaobooking/actions/runs/48203416372
- Tệp luật đã đổi — lý do của chủ: Sửa câu đã cũ theo rà soát 08/12, không đổi nghĩa luật; chủ duyệt bằng lượt nhập này (CLAUDE.md; src/CLAUDE.md; web/CLAUDE.md)
- Migration đã áp: 0204_khoan_nop_nguoi_nop_la_ben_dat.sql
- Điểm khôi phục Time Travel trước khi áp: 00003e65-00000016-0000513c-0b6dec1cc174be3de08ac5d6c4a4ab49
- Worker Version ID: 3fb9a913-1441-431c-afc7-77b0e85c70b3
- Kiểm dữ liệu (audit-invariants --db remote): ĐẠT
- Phiên bản: 3.82
- Cổng phiên bản trước deploy: ĐẠT
- Cổng phiên bản sau deploy: ĐẠT
- Thời gian (không tính lúc chờ chủ trả lời): day-len 8 phút 19 giây (chuẩn bị ở máy 0 phút 02 giây; chờ GitHub kiểm 8 phút 11 giây; so sánh và tóm tắt 0 phút 06 giây); trien-khai 0 phút 44 giây (cổng chỉ-đọc 0 phút 11 giây; build và đọc kết quả kiểm 0 phút 02 giây; migration 0 phút 03 giây; deploy 0 phút 26 giây; kiểm sau deploy 0 phút 02 giây); TỔNG 9 phút 03 giây
- **Đọc khối trên thế nào:** một lần `trien-khai` này mang HAI lượt nhập. Lượt của bản 2 đẩy `d8c8677b5` lên bản chính lúc khoảng 08:07 (lượt kiểm GitHub `…/actions/runs/48199555320`, xanh; lý do của chủ: «Thêm kịch bản thử khoan-nop-thay cho luồng văn phòng ghi thay (ADR-0246).» và «Thêm ADR-0246 đã duyệt 8/12 và dòng mục lục của nó.»). Ngay sau đó chủ nhập nhánh sửa câu cũ trong tệp luật (đỉnh `aaafad79b`, chỉ tài liệu và tệp luật), nên dòng «Commit», «Lượt kiểm», «Tệp luật đã đổi» và thời gian `day-len` trong khối là của lượt nhập sau cùng đó.
- **Gì đổi:** đơn đối tác mà đối tác không tự ghi khoản nộp được (đơn không do chính tài khoản Đối tác đang hoạt động là bên đặt lập: bên đặt chưa có tài khoản, tài khoản đã ngưng, tổ chức, hoặc văn phòng lập giùm): Bán hàng lập hoặc đang phụ trách đơn, Kế toán, Quản trị hệ thống mở được phiếu công nợ của đơn và ghi thay «đối tác đã chuyển tiền» kèm ảnh biên lai; Kế toán khác người ghi xác nhận một lần cho cả khoản nộp lẫn khoản khách đã trả đối tác. Trigger mới: người nộp của mọi khoản nộp phải là bên đặt của đơn.
- **Hoàn tác:** theo mục «Hoàn tác» của ADR-0246 — phát hành lại bản trước; trigger để nguyên (chỉ siết, đúng cả với mã cũ). Khoản ghi thay đang chờ thì bản trước vẫn từ chối được.
- Trước khi nhập: trên nhánh đã gộp bản chính `8659d9c5c` (lần lưu `e8d67f84f`) typecheck 0 lỗi; `npm test` đủ bộ 11.702 bài, 0 đỏ; e2e 107/107. Kiểm độc lập hai lượt đạt (Cao 0, Trung 0) trên `88dea911c` và `32f756ee3`, trước hai lần gộp bản chính ngày 9/12; bốn phép sửa cố ý đều đỏ. Đánh giá giao diện ở khổ 390 và 1280.
- Phiên điều phối tự kiểm (09/12 08:27): GET công khai `/api/auth/config` báo 3.82, bảo trì tắt.
- **Chưa kiểm:** chủ hoặc nhân viên thật chưa bấm thử trên bản chạy thật (Bán hàng mở một đơn đối tác do chính mình lập, đã xác nhận ⇒ thẻ Thanh toán có nút mở phiếu công nợ, trong phiếu có nút «Ghi đối tác đã chuyển tiền»; Kế toán thấy dòng «Khách đã trả đối tác … ₫» trên «Xác nhận đã nhận»); chưa thử iPhone thật; vùng chạm bên trong phiếu chưa đo.
- **Còn treo:** câu giải thích cho form ghi thay (chữ mới, chờ chủ chọn); dòng «còn … chưa nộp về công ty» bằng đúng hoa hồng hiện từ lúc xác nhận tới «Đã giao» (có sẵn từ ADR-0182, dễ bấm nhầm «Đã nộp về công ty»); lời khai ghi kèm khoản nộp được nhận ra bằng bốn trường trùng nhau, chưa có khoá nối — sửa mã quanh `ghiKhoanNop` phải giữ mốc `created_at` chung. Chi tiết: mục «Nợ» của sổ điều phối.

## TRẠNG THÁI TRIỂN KHAI (cũ) — Phiên bản 3.81 ĐÃ LÊN PRODUCTION (ADR-0247: nút «Xoá» cho xe, giấy tờ của xe, giấy tờ của hồ sơ là người và là tổ chức, địa điểm; trang «Dữ liệu đã xoá» thêm các khối đó, khôi phục được; còn được dùng thì chưa xoá được) — migration 0202 và 0203 — triển khai 2026-12-09 06:46 giờ Việt Nam

Chủ tự chạy `day-len -- claude/nut-xoa-xe-giay-to-dia-diem` (chọn `c`) rồi `trien-khai` trong ô Terminal của phiên thi công. Phiên đó đọc ô Terminal và chép nguyên văn khối «DÁN VÀO docs/HANDOFF-N1.md» bên dưới. ADR-0247 chủ duyệt 2026-12-09, nguyên văn «Duyệt ADR-0247; cho phép xây trên HC-5.19, có ghi lý do.»; kế hoạch và kết quả kiểm: `docs/superpowers/plans/2026-12-08-nut-xoa-xe-giay-to-dia-diem.md`. Migration 0202 thuộc việc «ép tiền là số nguyên» của phiên khác: đã vào bản chính ở `ceba96f1d` nhưng không lên số phiên bản nên chưa có lần triển khai riêng; lần này áp cùng 0203. Bản 3.80 (phiên khác, 08/12) chưa có mục riêng trong tệp này lúc ghi.

- Ngày giờ: 2026-12-09 06:46 (giờ Việt Nam)
- Commit: 8659d9c5c ADR-0247 nút «Xoá» cho xe, giấy tờ, địa điểm: ghi lời duyệt của chủ dự án ngày 09/12
- Kiểm đủ bộ (GitHub): XANH lúc 2026-12-08T23:34:16Z (có đổi quy trình kiểm — xem lý do bên dưới)
- Lượt kiểm: https://github.com/Cong-ty-TNHH-Tour-Dao-Island-Tour/tourdaobooking/actions/runs/48186709090
- Đổi quy trình kiểm — lý do của chủ: Thêm bốn câu kiểm dữ liệu và kịch bản thử API cho nút Xoá xe, giấy tờ, địa điểm theo ADR-0247 (tệp điều khiển việc kiểm đổi: scripts/audit-checks.mjs; tệp điều khiển việc kiểm đổi: tests/e2e/danh-sach.mjs; tệp điều khiển việc kiểm đổi: tests/e2e/thoi-gian.json)
- Tệp luật đã đổi — lý do của chủ: Thêm ADR-0247 nút Xoá xe, giấy tờ, địa điểm; chủ dự án duyệt ngày 9/12 (docs/adr/ADR-0247-nut-xoa-cho-xe-giay-to-va-dia-diem.md; docs/adr/README.md)
- Migration đã áp: 0202_tien_la_so_nguyen.sql, 0203_thung_rac_van_hanh.sql
- Điểm khôi phục Time Travel trước khi áp: 00003e54-00000002-0000513b-ca37cddf7d69e0b226612dc33cddec27
- Worker Version ID: 1f275d7d-b9d8-4532-be5f-1461d584524c
- Kiểm dữ liệu (audit-invariants --db remote): ĐẠT (mọi bất biến đạt, 1 cảnh báo)
- Phiên bản: 3.81
- Cổng phiên bản trước deploy: ĐẠT
- Cổng phiên bản sau deploy: ĐẠT
- Thời gian (không tính lúc chờ chủ trả lời): day-len 8 phút 06 giây (chuẩn bị ở máy 0 phút 02 giây; chờ GitHub kiểm 7 phút 59 giây; so sánh và tóm tắt 0 phút 05 giây); trien-khai 0 phút 54 giây (cổng chỉ-đọc 0 phút 16 giây; build và đọc kết quả kiểm 0 phút 02 giây; migration 0 phút 05 giây; deploy 0 phút 28 giây; kiểm sau deploy 0 phút 03 giây); TỔNG 9 phút 00 giây
- Trước khi nhập: `npm test` đủ bộ trên nhánh đã gộp bản chính `ceba96f1d` (lần lưu `a603a2d06`) 11.673 bài, 0 đỏ, 4 todo; typecheck 0 lỗi; e2e 106/106. Sau lần ghi lời duyệt (chỉ tài liệu) chạy lại 16 tệp bài có đọc các tệp đã sửa, 535 bài xanh. Người kiểm độc lập: vòng 1 «đạt có điều kiện» (một Cao, hai Trung, đã sửa), vòng 2 «đạt» cho phần máy chủ (ở `7e211db3d`). Người chấm giao diện chấm năm màn: một phát hiện Nặng (nút «Xoá» giấy tờ ở Danh bạ tô đỏ đặc) đã sửa thành viền đỏ; chỗ sửa đó chưa qua người chấm lần hai. Lần gộp bản chính sáng 09/12 và lần ghi lời duyệt chỉ qua bộ kiểm, chưa qua người kiểm độc lập. Kịch bản Chrome ở `docs/evidence/2026-12-08-nut-xoa-van-hanh/`: kịch bản mới 7/7, bản chép `giay-to-nguoi-smoke` 7/7.
- Phiên thi công tự kiểm (09/12 06:47): GET công khai `/api/auth/config` báo 3.81, bảo trì tắt; `/thung-rac` và `/js/xe-chi-tiet.js` trả 200; `GET /api/van-chuyen/xe` khi chưa đăng nhập trả 401. Trong bước kiểm dữ liệu của `trien-khai`, bốn câu `R-VH-XOA-1…4` và mọi câu `R-TIEN-1` đều ✓ trên D1 remote.
- **Chưa kiểm:** chủ chưa bấm thử «Xoá», «Khôi phục» năm loại trên bản chạy thật; chưa thử iPhone thật; hộp «còn vướng» của giấy tờ và khối «Giấy tờ xe» khi có dòng chưa qua người chấm giao diện.
- **Còn treo:** giấy tờ của hồ sơ tổ chức xoá được ở máy chủ nhưng chưa có màn; các điểm Nhỏ của người chấm giao diện (mục H của tệp kế hoạch); câu «Xe không bị xoá — giấy tờ và lịch sử vẫn giữ.» ở màn Sửa xe nay dễ hiểu nhầm, đổi câu là việc chữ của chủ; chữ «cho-chon» ở bảng tham chiếu; kịch bản `xe-smoke` đỏ sẵn bốn bước (2, 3, 8b, 9) trên bản chính, không do bản này.

## TRẠNG THÁI TRIỂN KHAI (cũ) — Phiên bản 3.79 ĐÃ LÊN PRODUCTION, kèm 3.78 (3.79: nút «Xoá» ở trang đơn của Quản trị hệ thống tự bỏ lượt quét, huỷ đơn rồi xoá trong một lần bấm, đơn có khoản thu thì máy không huỷ; 3.78: «tính thử hoa hồng» bản 1 của phiên khác, ADR-0243, lên cùng lần này) — không migration — triển khai 2026-12-08 10:51 giờ Việt Nam

Chủ tự chạy `day-len -- claude/xem-tung-ve` (chọn `c`) rồi `trien-khai` trong ô Terminal của phiên thi công xoá lẻ. Phiên đó đọc ô Terminal và chép nguyên văn khối «DÁN VÀO docs/HANDOFF-N1.md» bên dưới. Đặc tả xoá lẻ: `docs/superpowers/specs/2026-12-08-xem-tung-ve-cua-don.md` mục 8 (chủ 08/12 «Xóa lẻ tự bỏ lượt và Có luôn nút ở vị trí thích hợp nếu xóa nhiều»). Bản 3.78 không có lần triển khai riêng: phần xoá lẻ thi công dưới số 3.78, gộp bản chính có 3.78 «tính thử hoa hồng» thì đổi thành 3.79.

- Ngày giờ: 2026-12-08 10:51 (giờ Việt Nam)
- Commit: dbf7c1bd1 Gộp bản chính (bản 3.78 «tính thử hoa hồng») vào nhánh xoá lẻ; xoá lẻ đổi thành 3.79
- Kiểm đủ bộ (GitHub): XANH lúc 2026-12-08T03:49:24Z
- Lượt kiểm: https://github.com/Cong-ty-TNHH-Tour-Dao-Island-Tour/tourdaobooking/actions/runs/47980807269
- Migration đã áp: không có
- Worker Version ID: c662d655-5ac6-46bd-abf6-8e12c992cb5c
- Kiểm dữ liệu (audit-invariants --db remote): ĐẠT (mọi bất biến đạt, 2 cảnh báo)
- Phiên bản: 3.79
- Cổng phiên bản trước deploy: ĐẠT
- Cổng phiên bản sau deploy: ĐẠT
- Thời gian (không tính lúc chờ chủ trả lời): day-len 8 phút 02 giây (chuẩn bị ở máy 0 phút 02 giây; chờ GitHub kiểm 7 phút 55 giây; so sánh và tóm tắt 0 phút 05 giây); trien-khai 0 phút 36 giây (cổng chỉ-đọc 0 phút 09 giây; build và đọc kết quả kiểm 0 phút 02 giây; migration 0 phút 00 giây; deploy 0 phút 23 giây; kiểm sau deploy 0 phút 02 giây); TỔNG 8 phút 38 giây
- Trước khi nhập (phần xoá lẻ): `npm test` đủ bộ trên nhánh đã gộp 11.582 bài, 0 đỏ; typecheck 0 lỗi; kịch bản Chrome `docs/evidence/2026-12-08-xem-tung-ve/` 12/12, quan sát chặn thật (`tuHuy` luôn sai ⇒ 1e, 1f đỏ); người kiểm độc lập ĐẠT CÓ ĐIỀU KIỆN (Lớn 1, Nhỏ 3, Nhỏ 4 đã sửa); người chấm giao diện S7, S9 Nặng đã sửa. Phần 3.78 do phiên tính thử hoa hồng kiểm (sổ điều phối của phiên đó).
- Phiên thi công tự kiểm (08/12 ~10:53): GET công khai `/api/auth/config` báo 3.79; `/js/order.js` trên production chứa `data.trash.bulk` và đường bỏ lượt quét `ve/quet/`; `GET /api/ve/don/<mã>/tung-ve` khi chưa đăng nhập trả 401.
- **Chưa kiểm:** chủ chưa bấm thử xoá lẻ trên bản chạy thật (đơn có vé đã dùng; đơn có khoản thu phải bị từ chối); chưa thử khối hoa hồng dự kiến của 3.78; chưa thử iPhone thật.
- **Còn treo:** câu từ chối đơn có tiền còn nhắc «huỷ tay» (S10 người chấm giao diện, nhỏ); S8, S6 từ 3.77; chữ «cho-chon» ở bảng tham chiếu.

## TRẠNG THÁI TRIỂN KHAI (cũ) — Phiên bản 3.77 ĐÃ LÊN PRODUCTION («Từng vé của đơn» trong khối Vé điện tử ở trang đơn: số sê-ri, đã dùng lúc nào, ai quét, nút «Bỏ lượt quét» cho Quản trị / Quản trị hệ thống; xoá nhiều đơn tự bỏ lượt quét của vé đã dùng rồi huỷ đơn trước khi xoá; dòng nhắc quá 50 dịch vụ nói «chuyển hoặc xoá»; trần gói Đơn hàng 128.934) — không migration — triển khai 2026-12-08 08:09 giờ Việt Nam

Chủ tự chạy `day-len -- claude/xem-tung-ve` (chọn `c`) rồi `trien-khai` trong ô Terminal của phiên thi công. Phiên đó đọc ô Terminal và chép nguyên văn khối «DÁN VÀO docs/HANDOFF-N1.md» bên dưới. Đặc tả: `docs/superpowers/specs/2026-12-08-xem-tung-ve-cua-don.md` (chủ 08/12 «Cho tự bỏ lượt quét», «Giữ, làm đi»; nới trần gói «Duyệt nới»).

- Ngày giờ: 2026-12-08 08:09 (giờ Việt Nam)
- Commit: 9623de0b4 Ghi lại dấu đã đọc bài hướng dẫn Kho vé, Đối chiếu vé sau sửa nhỏ ở máy chủ vé (nội dung bài không đổi)
- Kiểm đủ bộ (GitHub): XANH lúc 2026-12-08T01:04:37Z
- Lượt kiểm: https://github.com/Cong-ty-TNHH-Tour-Dao-Island-Tour/tourdaobooking/actions/runs/47958322567
- Migration đã áp: không có
- Worker Version ID: 880be538-2038-48ba-8e61-957523efc34f
- Kiểm dữ liệu (audit-invariants --db remote): ĐẠT (mọi bất biến đạt, 2 cảnh báo)
- Phiên bản: 3.77
- Cổng phiên bản trước deploy: ĐẠT
- Cổng phiên bản sau deploy: ĐẠT
- Thời gian (không tính lúc chờ chủ trả lời): day-len 7 phút 56 giây (chuẩn bị ở máy 0 phút 02 giây; chờ GitHub kiểm 7 phút 48 giây; so sánh và tóm tắt 0 phút 06 giây); trien-khai 0 phút 41 giây (cổng chỉ-đọc 0 phút 10 giây; build và đọc kết quả kiểm 0 phút 02 giây; migration 0 phút 00 giây; deploy 0 phút 25 giây; kiểm sau deploy 0 phút 04 giây); TỔNG 8 phút 37 giây
- Trước khi nhập: `npm test` đủ bộ 11.536 bài, 5 đỏ cùng một chỗ (dấu đọc lại bài hướng dẫn) đã sửa ở 9623de0b4 và chạy riêng xanh; GitHub kiểm đủ bộ XANH; kịch bản Chrome `docs/evidence/2026-12-08-xem-tung-ve/` 8/8, quan sát chặn thật nút «Bỏ lượt quét» ẩn với người không được bỏ; người kiểm độc lập ĐẠT CÓ ĐIỀU KIỆN (Minor 1 đã sửa, điều kiện typecheck đã chạy sạch); người chấm giao diện không có mục CHẶN (S1, S7 đã sửa).
- Phiên thi công tự kiểm (08/12 ~08:12): GET công khai `/api/auth/config` báo 3.77; `/js/order.js` trên production chứa `tung-ve`; `GET /api/ve/don/<mã>/tung-ve` khi chưa đăng nhập trả 401.
- **Chưa kiểm:** chủ chưa thử trên bản chạy thật (xem từng vé, bỏ lượt quét, xoá nhiều đơn có vé đã dùng, Kế toán không thấy nút); chưa thử iPhone thật; lượt 50 đơn chưa chạy thật.
- **Còn treo:** ba góp ý nhỏ của người chấm giao diện chưa làm (S8 nút nằm dưới chữ ở khổ 390, S6 cách ghi nhóm kết quả, S9 câu hộp xoá dài); chữ «Xoá N dịch vụ» và câu khuyên gỡ vé ở bảng tham chiếu còn «cho-chon».

## TRẠNG THÁI TRIỂN KHAI (cũ) — Phiên bản 3.76 ĐÃ LÊN PRODUCTION (xoá nhiều dịch vụ một lượt ở màn «Dịch vụ & giá», chỉ Quản trị hệ thống, tối đa 50; câu hộp «Xoá» dùng chung đổi thành «Bạn có chắc chắn muốn xoá hay không? Dữ liệu đã xoá vẫn khôi phục được ở mục Dữ liệu đã xoá.»; trần gói Đơn hàng 127.639) — không migration — triển khai 2026-12-08 05:00 giờ Việt Nam

Chủ tự chạy `day-len` (chọn `c`) rồi `trien-khai` trong ô Terminal của phiên thi công (nhánh `worktree-xoa-dot-2`). Phiên đó đọc ô Terminal và chép nguyên văn khối «DÁN VÀO docs/HANDOFF-N1.md» bên dưới. Đặc tả: `docs/superpowers/specs/2026-12-07-xoa-nhieu-dich-vu.md` (chủ duyệt 07/12 «Duyệt cả hai»; nới trần gói «Duyệt nới»). Lần lưu này cũng nhập mục 3.75 từ nhánh `claude/them-sua-xoa-dich-vu` (60fa58d0d) để thứ tự 3.76 → 3.75 → 3.74 đúng.

- Ngày giờ: 2026-12-08 05:00 (giờ Việt Nam)
- Commit: e11c1e3ca Trần gói trang Đơn hàng 127.639 (+63, câu hộp Xoá mới); chủ duyệt 07/12 «Duyệt nới»
- Kiểm đủ bộ (GitHub): XANH lúc 2026-12-07T21:54:59Z
- Lượt kiểm: https://github.com/Cong-ty-TNHH-Tour-Dao-Island-Tour/tourdaobooking/actions/runs/47926885756
- Migration đã áp: không có
- Worker Version ID: 0bfac117-48c3-498d-9820-c48b3b19f553
- Kiểm dữ liệu (audit-invariants --db remote): ĐẠT (mọi bất biến đạt, 2 cảnh báo)
- Phiên bản: 3.76
- Cổng phiên bản trước deploy: ĐẠT
- Cổng phiên bản sau deploy: ĐẠT
- Thời gian (không tính lúc chờ chủ trả lời): day-len 7 phút 43 giây (chuẩn bị ở máy 0 phút 02 giây; chờ GitHub kiểm 7 phút 36 giây; so sánh và tóm tắt 0 phút 05 giây); trien-khai 0 phút 43 giây (cổng chỉ-đọc 0 phút 11 giây; build và đọc kết quả kiểm 0 phút 02 giây; migration 0 phút 00 giây; deploy 0 phút 28 giây; kiểm sau deploy 0 phút 02 giây); TỔNG 8 phút 26 giây
- Trước khi nhập: `npm test` đủ bộ 11.531 bài, 0 đỏ; e2e `catalog`, `thung-rac-cau-hinh`, `thung-rac` 6/6; kịch bản Chrome `docs/evidence/2026-12-07-xoa-nhieu-dich-vu/` 3/3, `dich-vu-gia-smoke` 5/5, `xoa-nhieu-dot-2-smoke` 7/7; quan sát chặn thật cổng `nhieuDichVu` ở máy chủ và nút ẩn ở giao diện; người kiểm độc lập ĐẠT CÓ ĐIỀU KIỆN (đã sửa hai điều kiện); người chấm giao diện không có mục CHẶN.
- Phiên thi công tự kiểm (08/12 ~05:05): GET công khai `/api/auth/config` báo 3.76, bảo trì vẫn BẬT tới 2026-12-08 07:38 giờ Việt Nam; `/js/catalog.js` trên production chứa `xoa-nhieu-dv`.
- **Chưa kiểm:** chủ chưa thử xoá nhiều dịch vụ trên bản chạy thật; chưa thử iPhone thật; lượt 50 dịch vụ chưa chạy thật.
- **Còn treo:** chữ nút «Xoá N dịch vụ» ở bảng tham chiếu còn «cho-chon» chờ chủ chọn; hai bản chép cũ `thung-rac-smoke.mjs` đỏ từ 3.76 vì ghim câu hộp cũ (đã ghi ở `docs/KICH-BAN-CHROME.md`).

## TRẠNG THÁI TRIỂN KHAI (cũ) — Phiên bản 3.75 ĐÃ LÊN PRODUCTION (ADR-0242: Nền tảng là nguồn duy nhất của danh mục dịch vụ — «+ Thêm dịch vụ», «Sửa» đủ trường, «Xoá» một bước ngay trên dòng; thôi đồng bộ Google Sheet) — migration 0201 — triển khai 2026-12-07 20:33 giờ Việt Nam

Chủ tự chạy `day-len` rồi `trien-khai` trong ô Terminal của phiên thi công ADR-0242 (nhánh `claude/them-sua-xoa-dich-vu`). Phiên đó đọc ô Terminal và chép nguyên văn khối «DÁN VÀO docs/HANDOFF-N1.md». Mục của bản 3.74 (đã lên 12:42) nằm ở lần lưu 1a784d797 trên nhánh `worktree-xoa-dot-2`, chưa vào main — khi nhập nhánh đó, đặt mục 3.74 DƯỚI mục này.

- Ngày giờ: 2026-12-07 20:33 (giờ Việt Nam)
- Commit: ebbceb8dc Hướng dẫn «Đánh dấu vé cần kiểm vé»: đã đọc lại sau khi dời nút Xoá trên màn hẹp (nội dung không đổi)
- Kiểm đủ bộ (GitHub): XANH lúc 2026-12-07T09:00:41Z (có đổi quy trình kiểm — xem lý do bên dưới)
- Lượt kiểm: https://github.com/Cong-ty-TNHH-Tour-Dao-Island-Tour/tourdaobooking/actions/runs/47784380222
- Đổi quy trình kiểm — lý do của chủ: Bản 3.75 ADR-0242: luật kiểm dữ liệu R-CTL-1 sửa theo nghĩa mới của danh mục (không còn đồng bộ Sheet), vẫn ở mức cảnh báo. (tệp điều khiển việc kiểm đổi: scripts/audit-checks.mjs)
- Tệp luật đã đổi — lý do của chủ: Bản 3.75 ADR-0242: luật kiểm dữ liệu R-CTL-1 sửa theo nghĩa mới của danh mục (không còn đồng bộ Sheet), vẫn ở mức cảnh báo. (docs/adr/ADR-0242-nen-tang-la-nguon-duy-nhat-cua-danh-muc-dich-vu.md; docs/adr/README.md) — *ghi chú: ô Terminal lấy câu lý do thứ nhất cho cả hai câu hỏi; lý do thật của tệp luật là «ADR-0242 mới, chủ duyệt 07/12 («Duyệt»), kèm dòng mục lục ADR».*
- Migration đã áp: 0201_danh_muc_nguon_nen_tang.sql
- Điểm khôi phục Time Travel trước khi áp: 00003d1f-00000038-0000513a-a8e2e55ac50beb392452cb9a04a7fad6
- Worker Version ID: 35d306fa-218d-4a0e-829e-53652c4878ca
- Kiểm dữ liệu (audit-invariants --db remote): ĐẠT (mọi bất biến đạt, 2 cảnh báo)
- Phiên bản: 3.75
- Cổng phiên bản trước deploy: ĐẠT
- Cổng phiên bản sau deploy: ĐẠT
- Thời gian (không tính lúc chờ chủ trả lời): day-len 8 phút 52 giây; trien-khai 0 phút 45 giây; TỔNG 9 phút 37 giây
- Phiên thi công tự kiểm (07/12 ~20:35): `/js/help.js` trên production chứa «3.75»; `/js/catalog.js` trả 200.
- Trước khi nhập: `npm test` đủ bộ 11.529/11.529 đạt trên ebbceb8dc; e2e 104/104 kịch bản xanh; kịch bản Chrome `docs/evidence/2026-12-07-them-sua-xoa-dv/kich-ban/dich-vu-gia-smoke.mjs` 5/5 (1280 và 390, có axe); người kiểm độc lập (chỉ đọc) ĐẠT CÓ ĐIỀU KIỆN cho 93cb96125 và ĐẠT cho phần sửa sau (93cb96125..ebbceb8dc); người chấm giao diện không có mục CHẶN.
- **Chưa kiểm:** chủ chưa thử thêm / sửa / xoá trên bản chạy thật; chưa xem ở chủ đề «Tĩnh», chưa thử iPhone thật.
- **Còn treo:** (1) migration 0201 KHÔNG ghi dòng nhật ký lần chuyển (bài acting-role (e), ADR-0180 Đ2 cấm; điều phối không nới hàng rào) — giá Sheet cũ bị thay không còn dấu; nay 0201 đã áp nên không bổ sung được bằng migration đó; (2) chữ mới ở bảng tham chiếu trạng thái «cho-chon» (Thêm dịch vụ, Sửa dịch vụ, nhãn ô của bảng sửa, ba nhãn nhật ký) chờ chủ chọn; (3) bố cục 390: khối «Nhóm dịch vụ» đẩy danh sách dịch vụ xuống sâu (có từ trước); (4) nợ lần phát hành sau: gỡ mã đồng bộ Sheet (`service.ts`, `sheet.ts`, ô `catalog.sync`), huy hiệu `dem-xung-dot` luôn 0, hai kịch bản Chrome cũ dựng dữ liệu bằng PATCH (nay 410). Nhật ký thi công: `docs/superpowers/plans/2026-12-07-adr-0242-thi-cong-nhat-ky.md`.

## TRẠNG THÁI TRIỂN KHAI (cũ) — Phiên bản 3.74 ĐÃ LÊN PRODUCTION (xoá nhiều đơn: sửa nhỏ theo người chấm giao diện; lý do có dãy số không làm hỏng lệnh huỷ trước; bỏ lời khuyên «huỷ đơn trước» sai; sổ bàn giao 3.71–3.73 và kịch bản Chrome đợt 2) — không migration — triển khai 2026-12-07 12:42 giờ Việt Nam

Chủ tự chạy `day-len` (chọn `c`) rồi `trien-khai` trong ô Terminal của phiên thi công đợt 2 (nhánh `worktree-xoa-dot-2`). Phiên đó đọc ô Terminal và chép nguyên văn khối «DÁN VÀO docs/HANDOFF-N1.md» bên dưới. Chủ giao 07/12 «làm tiếp ba việc còn lại trong 1 lượt» (sổ bàn giao 3.73, kịch bản Chrome, ảnh duyệt).

- Ngày giờ: 2026-12-07 12:42 (giờ Việt Nam)
- Commit: a64d35ea8 Xoá nhiều đơn: khoảng cách nút «Chọn tất cả» bằng đoạn văn, không thêm luật bố cục riêng (trần ADR-0222 Đ7a); trần gói Đơn hàng 127.576
- Kiểm đủ bộ (GitHub): XANH lúc 2026-12-07T04:46:36Z
- Lượt kiểm: https://github.com/Cong-ty-TNHH-Tour-Dao-Island-Tour/tourdaobooking/actions/runs/47750747865
- Migration đã áp: không có
- Worker Version ID: 6d9d76f5-05bf-4f87-8330-1e7b9cf8889a
- Kiểm dữ liệu (audit-invariants --db remote): ĐẠT (mọi bất biến đạt, 2 cảnh báo)
- Phiên bản: 3.74
- Cổng phiên bản trước deploy: ĐẠT
- Cổng phiên bản sau deploy: ĐẠT
- Thời gian (không tính lúc chờ chủ trả lời): day-len 8 phút 01 giây (chuẩn bị ở máy 0 phút 02 giây; chờ GitHub kiểm 7 phút 54 giây; so sánh và tóm tắt 0 phút 05 giây); trien-khai 0 phút 42 giây (cổng chỉ-đọc 0 phút 11 giây; build và đọc kết quả kiểm 0 phút 02 giây; migration 0 phút 00 giây; deploy 0 phút 26 giây; kiểm sau deploy 0 phút 03 giây); TỔNG 8 phút 43 giây
- Phiên thi công tự kiểm (07/12 ~12:45): GET công khai `/api/auth/config` báo 3.74, bảo trì vẫn BẬT tới 2026-12-08 07:38 giờ Việt Nam; `/js/orders.js` trên production chứa `xn-tom-tat`.
- Trước khi nhập: `npm test` đủ bộ 11.499/11.499 đạt; e2e `thung-rac` 4/4; kịch bản Chrome `docs/evidence/2026-12-07-xoa-nhieu-don-dot-2/` 7/7 ở khổ 390 và 1280; người chấm giao diện báo S8–S10 (Nhỏ), đã sửa; hai lỗi phiên điều phối báo (lời khuyên «huỷ đơn trước» sai; lý do có dãy số qua cổng xoá nhưng hỏng cổng huỷ) đã sửa kèm bài kiểm.
- **Chưa kiểm:** chủ chưa thử trên bản chạy thật; chưa xác nhận trên iPhone thật; kịch bản Chrome chưa phủ «Đã huỷ, chưa xoá», «chưa rõ», lượt 50 đơn.
- **Còn treo:** chủ duyệt ảnh và câu «Chờ chuyến chạy xong rồi xoá lại.» (AI tự đặt); nhỏ — xoá lại sau khi máy huỷ mà mất mạng thì đơn vào nhóm «chưa rõ» không ghi «đã huỷ».

## TRẠNG THÁI TRIỂN KHAI (cũ) — Phiên bản 3.73 ĐÃ LÊN PRODUCTION (xoá nhiều đơn đợt 2: «Chọn tất cả»; đơn còn vé hoặc còn khách, chưa có tiền, máy huỷ trước rồi xoá; đơn có tiền xoá được, tiền giữ nguyên) — không migration — triển khai 2026-12-07 10:02 giờ Việt Nam

Chủ tự chạy `day-len` rồi `trien-khai` trong ô Terminal của phiên thi công đợt 2 (nhánh `worktree-xoa-dot-2`). Phiên đó đọc ô Terminal và chép nguyên văn khối «DÁN VÀO docs/HANDOFF-N1.md» bên dưới. Đặc tả: `docs/superpowers/specs/2026-12-06-xoa-nhieu-don-dot-2.md` (chủ duyệt 06/12 «Duyệt cả hai, chọn A»; chủ giao sửa 07/12 «hãy sửa lỗi Còn 1 vé đã cấp chưa đóng, khi thực hiện xóa đơn, làm hàng loạt»).

- Ngày giờ: 2026-12-07 10:02 (giờ Việt Nam)
- Commit: ccca5f59d Câu báo huỷ trước khi xoá: bỏ chữ đã loại «đảo ngược»; trần gói Đơn hàng theo số đo mới 127.367
- Kiểm đủ bộ (GitHub): XANH lúc 2026-12-07T02:55:14Z
- Lượt kiểm: https://github.com/Cong-ty-TNHH-Tour-Dao-Island-Tour/tourdaobooking/actions/runs/47737962096
- Migration đã áp: không có
- Worker Version ID: 575026c8-7e78-4e5a-8612-a1656a22e248
- Kiểm dữ liệu (audit-invariants --db remote): ĐẠT (mọi bất biến đạt, 2 cảnh báo)
- Phiên bản: 3.73
- Cổng phiên bản trước deploy: ĐẠT
- Cổng phiên bản sau deploy: ĐẠT
- Thời gian (không tính lúc chờ chủ trả lời): day-len 8 phút 08 giây (chuẩn bị ở máy 0 phút 02 giây; chờ GitHub kiểm 8 phút 01 giây; so sánh và tóm tắt 0 phút 05 giây); trien-khai 0 phút 51 giây (cổng chỉ-đọc 0 phút 15 giây; build và đọc kết quả kiểm 0 phút 02 giây; migration 0 phút 00 giây; deploy 0 phút 31 giây; kiểm sau deploy 0 phút 03 giây); TỔNG 8 phút 59 giây
- Phiên thi công tự kiểm (07/12 ~10:10): GET công khai `/api/auth/config` báo 3.73, bảo trì BẬT tới 2026-12-08 07:38 giờ Việt Nam; `/js/orders.js` trên production chứa `chon-tat-ca` và `nhieuDon`.
- Trước khi nhập: `npm test` đủ bộ 11.499/11.499 đạt trên ccca5f59d; e2e `thung-rac` đạt; người kiểm độc lập (chỉ đọc) soát 15c3a3ef1, một lỗi chặn ở bảng tham chiếu đã sửa ở ea212b36b.
- **Chưa kiểm:** chủ chưa thử trên bản chạy thật; chưa xác nhận trên iPhone thật.
- **Còn treo:** chủ duyệt ảnh nút «Chọn tất cả» và câu «Chờ chuyến chạy xong rồi xoá lại.» (AI tự đặt, S10); S9 của đặc tả (cỡ câu tóm tắt); nhỏ — xoá lại sau khi máy huỷ mà mất mạng thì đơn vào nhóm «chưa rõ» không ghi «đã huỷ».

## TRẠNG THÁI TRIỂN KHAI (cũ) — Phiên bản 3.72 ĐÃ LÊN PRODUCTION (huỷ vé hoặc huỷ lô vé chỉ cấp vé thay cho đơn đang xác nhận; hai sửa ở màn kết quả xoá nhiều đơn; luật kiểm dữ liệu R-VDT-10) — không migration — triển khai 2026-12-07 09:10 giờ Việt Nam

Chủ tự chạy `day-len` rồi `trien-khai` trong ô Terminal của phiên xoá nhiều đơn. Phiên đó chép nguyên văn khối «DÁN VÀO docs/HANDOFF-N1.md» mà `trien-khai` in ra, rồi chuyển cho phiên điều phối ghi mục này. Báo cáo kết quả: `docs/superpowers/specs/2026-12-06-xoa-nhieu-don-no-3b-ket-qua.md`.

Bản này nhập ngay sau 3.71 và gồm bốn phần:
- phần sửa của nhánh `claude/xoa-nhieu-don-no-3b`;
- kịch bản Chrome của hai nhánh con `claude/mystifying-wilbur-7c3acd` và `claude/peaceful-lamport-b3cf5a`;
- máy quét chữ mở rộng của nhánh `claude/intelligent-davinci-719d7d`;
- lần gộp bản sửa e2e bf9da97ec của 3.71.

- Ngày giờ: 2026-12-07 09:10 (giờ Việt Nam)
- Commit: 9a063ef82 Gộp bản sửa bài e2e Từ chối chuyến của 3.71 (bf9da97ec) vào bản 3.72
- Kiểm đủ bộ (GitHub): XANH lúc 2026-12-07T02:09:07Z (có đổi quy trình kiểm — xem lý do bên dưới)
- Lượt kiểm: https://github.com/Cong-ty-TNHH-Tour-Dao-Island-Tour/tourdaobooking/actions/runs/47732788995
- Đổi quy trình kiểm — lý do của chủ: Thêm luật kiểm dữ liệu R-VDT-10 (mức cảnh báo, chỉ đọc): báo đơn đã huỷ hoặc đơn nháp còn giữ vé; bản 3.72 (tệp điều khiển việc kiểm đổi: scripts/audit-checks.mjs)
- Migration đã áp: không có
- Worker Version ID: 510798a8-0a9c-4765-89e0-93d717659f4c
- Kiểm dữ liệu (audit-invariants --db remote): ĐẠT
- Phiên bản: 3.72
- Cổng phiên bản trước deploy: ĐẠT
- Cổng phiên bản sau deploy: ĐẠT
- Thời gian (không tính lúc chờ chủ trả lời): day-len 7 phút 56 giây (chuẩn bị ở máy 0 phút 02 giây; chờ GitHub kiểm 7 phút 49 giây; so sánh và tóm tắt 0 phút 05 giây); trien-khai 0 phút 37 giây (cổng chỉ-đọc 0 phút 09 giây; build và đọc kết quả kiểm 0 phút 02 giây; migration 0 phút 00 giây; deploy 0 phút 24 giây; kiểm sau deploy 0 phút 02 giây); TỔNG 8 phút 33 giây
- Kiểm dữ liệu, chi tiết (phiên xoá nhiều đơn đọc):
  - Luật mới R-VDT-10 đạt: trên production không có đơn đã huỷ hay đơn nháp nào còn giữ vé.
  - Mọi bất biến đạt; hai cảnh báo cũ R-VC-14 và R-ORD-9, giống bản 3.71 (không chặn).
  - Không ghi số vi phạm vì kho công khai.
- Kiểm trước lệnh nhập, trên đúng 9a063ef82:
  - phiên điều phối chạy typecheck (0 lỗi) và đủ `npm test` (11.497 bài, 0 đỏ, bước 2 đạt);
  - phiên xoá nhiều đơn chạy e2e `tu-choi-bao-ban`, `thung-rac`, `ve-dien-tu`, `ve-tour-dao`, `tra-sau`, `tra-sau-dich-vu`, `ve-ho-tro-tep`: tất cả xanh.
  - `tra-sau` và `tra-sau-dich-vu` gọi `/api/ve/*`. Trước đó chưa ai chạy hai bài này trên bản có phần sửa cấp vé thay.
- Phiên điều phối tự kiểm (07/12 ~09:11):
  - GET công khai `/api/auth/config` báo 3.72.
  - `/js/orders.js` trên production (125.256 byte, dưới trần 125.420) chứa `giuTrangKhiHetPhien` và thân lệnh xoá nhiều có `luot`.
- Chế độ bảo trì: GET công khai lúc ~09:15 báo đang BẬT tới 2026-12-08 07:38 giờ Việt Nam. Bảo trì chỉ Quản trị hệ thống bật được, và tới giờ đó sẽ tự tắt. Phiên điều phối không kiểm ai đã bật.
- **Chưa kiểm:**
  - chưa bấm thử «Huỷ vé» hay «Huỷ lô» với đơn đã huỷ trên production;
  - chưa thử xoá nhiều đơn bằng tài khoản không phải Quản trị hệ thống;
  - chưa xác nhận trên iPhone thật.
- **Còn treo:**
  - Đợt 2 của xoá nhiều đơn (chọn tất cả; xoá cả đơn có tiền hay vé):
    - đặc tả chủ duyệt ngày 06/12, câu 1 chọn A;
    - đặc tả và dòng sổ hạn nằm ở nhánh `claude/xoa-nhieu-don-dot-2`, chưa vào `main`;
    - chưa giao thi công. Điều kiện ghi trong đặc tả: phiên điều phối báo chủ kết luận của trang ghép, và chủ không phản đối.
  - Các nợ nhỏ khác: xem mục «4. Chưa kiểm, còn nợ» và mục «Bổ sung tối 06/12» của báo cáo kết quả.

## TRẠNG THÁI TRIỂN KHAI (cũ) — Phiên bản 3.71 ĐÃ LÊN PRODUCTION (quyền cao nhất đổi tên «Toàn quyền» thành «Quản trị hệ thống») — migration 0200 — triển khai 2026-12-07 08:58 giờ Việt Nam

Chủ tự chạy `day-len` rồi `trien-khai` trong ô Terminal của phiên xoá nhiều đơn. Phiên đó chép nguyên văn khối «DÁN VÀO docs/HANDOFF-N1.md» mà `trien-khai` in ra, rồi chuyển cho phiên điều phối ghi mục này. Đặc tả: `docs/superpowers/specs/2026-12-06-doi-ten-toan-quyen.md`; báo cáo kết quả: `docs/superpowers/specs/2026-12-06-doi-ten-toan-quyen-ket-qua.md`. Migration 0200 do chủ duyệt ngày 06/12, nguyên văn «Chọn A, duyệt migration 0200».

- Ngày giờ: 2026-12-07 08:58 (giờ Việt Nam)
- Commit: bf9da97ec Đổi tên quyền: sửa câu mong đợi sót ở bài e2e Từ chối chuyến
- Kiểm đủ bộ (GitHub): XANH lúc 2026-12-07T01:06:23Z
- Lượt kiểm: https://github.com/Cong-ty-TNHH-Tour-Dao-Island-Tour/tourdaobooking/actions/runs/47725816813
- Migration đã áp: 0200_super_admin_label_quan_tri_he_thong.sql
- Điểm khôi phục Time Travel trước khi áp: 00003cfc-00000000-0000513a-5a385336556c27d73b3b2a6319b2d609
- Worker Version ID: 57e94456-fa78-4c4b-912a-e55855315c78
- Kiểm dữ liệu (audit-invariants --db remote): ĐẠT
- Phiên bản: 3.71
- Cổng phiên bản trước deploy: ĐẠT
- Cổng phiên bản sau deploy: ĐẠT
- Thời gian (không tính lúc chờ chủ trả lời): day-len 9 phút 14 giây (chuẩn bị ở máy 0 phút 02 giây; chờ GitHub kiểm 9 phút 07 giây; so sánh và tóm tắt 0 phút 05 giây); trien-khai 0 phút 42 giây (cổng chỉ-đọc 0 phút 11 giây; build và đọc kết quả kiểm 0 phút 02 giây; migration 0 phút 03 giây; deploy 0 phút 24 giây; kiểm sau deploy 0 phút 02 giây); TỔNG 9 phút 56 giây
- Kiểm dữ liệu, chi tiết (phiên xoá nhiều đơn đọc): mọi bất biến đạt; hai cảnh báo cũ R-VC-14 và R-ORD-9, giống bản 3.70 (không chặn). Không ghi số vi phạm vì kho công khai.
- **Lần nhập đầu ĐỎ:**
  - 07/12 07:15 chủ chạy `day-len` trên đỉnh 69725b791. Lượt kiểm 47721225951 đỏ hai lần (lần tự chạy lại cũng đỏ) ở e2e `tu-choi-bao-ban`.
  - Nguyên nhân: dòng 104 của `tests/e2e/tu-choi-bao-ban.mjs` còn chờ câu cũ «Toàn quyền không từ chối thay — đổi người bằng xếp xe.», trong khi máy chủ và bài đơn vị đã dùng tên mới.
  - `main` trên GitHub và production không đổi.
  - Gốc: `npm test` không chạy `tests/e2e/`, và trước khi nhập không ai chạy e2e của kịch bản này.
  - Sửa bằng bf9da97ec: chỉ đổi tệp e2e đó, gồm câu mong đợi ở dòng 104 và chú thích ở dòng 99.
  - Kiểm lại trước khi đưa lệnh nhập lần hai:
    - phiên đổi tên chạy lại e2e `tu-choi-bao-ban`: xanh;
    - phiên điều phối chạy typecheck (0 lỗi) và đủ `npm test` (11.487 bài, 0 đỏ) trên đúng bf9da97ec.
- Phiên điều phối tự kiểm (07/12 ~09:00):
  - GET công khai `/api/auth/config` báo 3.71.
  - `/js/account.js` trên production chứa «Quản trị hệ thống», không còn «Toàn quyền» (đếm sau khi giải mã `\uXXXX`).
  - Lệnh đọc D1 remote (`wrangler d1 migrations list --remote`) bị bộ phân loại chặn ở cả hai phiên. Việc 0200 đã áp dựa vào hai điều: khối trên ghi «Migration đã áp: 0200…», và `trien-khai` chỉ deploy sau khi bước áp migration xong.
- **Chưa kiểm:** chưa xác nhận trên iPhone thật.
- **Còn treo:** mô tả của vài luật trong `scripts/audit-checks.mjs` (ví dụ R-VC-14, R-ABG-2, R-AUT-MFA-4) còn chữ «Toàn quyền».
  - Chữ này chỉ hiện trong Terminal lúc triển khai, nhân viên không thấy.
  - Đây là tệp điều khiển cách kiểm, nên khi đổi, `day-len` sẽ hỏi lý do.
  - Máy quét chữ không quét `scripts/`.

## TRẠNG THÁI TRIỂN KHAI (cũ) — Phiên bản 3.70 ĐÃ LÊN PRODUCTION (xoá nhiều đơn một lượt cho Toàn quyền) — không migration — triển khai 2026-12-06 18:43 giờ Việt Nam

Chủ tự chạy `day-len` rồi `trien-khai`. Khối dưới do phiên điều phối «Thiết kế quản lý dữ liệu toàn hệ thống» chép từ khối «DÁN VÀO docs/HANDOFF-N1.md» mà `trien-khai` in ra rồi chuyển lại. Phiên ghi mục này (phiên thi công xoá nhiều đơn) không đọc được ô Terminal đó. Đặc tả: `docs/superpowers/specs/2026-12-05-xoa-nhieu-don.md`; báo cáo kết quả: `docs/superpowers/specs/2026-12-06-xoa-nhieu-don-ket-qua.md`. Phần phiên điều phối và phiên ghi tự kiểm nằm ở các dòng cuối.

- Ngày giờ: 2026-12-06 18:43 (giờ Việt Nam)
- Commit: d8eed87a7 Nhập main vào bản 3.70: ba lần lưu tài liệu kiểm lại giao diện 06/12
- Kiểm đủ bộ (GitHub): XANH lúc 2026-12-06T11:21:17Z
- Lượt kiểm: https://github.com/Cong-ty-TNHH-Tour-Dao-Island-Tour/tourdaobooking/actions/runs/47642567145
- Migration đã áp: không có
- Worker Version ID: 3339a4c0-c9ff-49c3-9426-9b4c61b7b2fb
- Kiểm dữ liệu (audit-invariants --db remote): ĐẠT
- Phiên bản: 3.70
- Cổng phiên bản trước deploy: ĐẠT
- Cổng phiên bản sau deploy: ĐẠT
- Thời gian (không tính lúc chờ chủ trả lời): day-len 9 phút 09 giây (chuẩn bị ở máy 0 phút 02 giây; chờ GitHub kiểm 9 phút 02 giây; so sánh và tóm tắt 0 phút 05 giây); trien-khai 0 phút 41 giây (cổng chỉ-đọc 0 phút 10 giây; build và đọc kết quả kiểm 0 phút 02 giây; migration 0 phút 00 giây; deploy 0 phút 27 giây; kiểm sau deploy 0 phút 02 giây); TỔNG 9 phút 50 giây
- Kiểm dữ liệu, chi tiết (phiên điều phối đọc): mọi bất biến đạt; hai cảnh báo cũ R-VC-14 và R-ORD-9, giống bản 3.69 (không chặn). Không ghi số vi phạm vì kho công khai.
- Phiên điều phối tự kiểm (06/12 ~18:45):
  - GET công khai `/api/auth/config` báo 3.70.
  - `/js/orders.js` trên production chứa các chuỗi `data.trash.bulk`, `xoa-da-chon`, `chon-nhieu`, `nhieuDon`; cỡ tệp dưới trần 125.420 byte.
  - Mở `/orders` bằng Chrome của chủ (tài khoản Toàn quyền, chỉ đọc trang): nút «Chọn nhiều đơn» hiện cạnh nút «Lọc».
- Phiên ghi mục này kiểm lại (06/12 ~18:47–18:52):
  - Sau `git fetch origin`, `origin/main` = `main` = d8eed87a7.
  - Lượt kiểm 47642567145 `success` trên đúng `d8eed87a7…` (nhánh chờ kiểm `cho-kiem/d8eed87a7…`, xem bằng `gh run view`).
  - GET công khai `/api/auth/config` báo 3.70, bảo trì BẬT tới 2026-12-06 20:23 giờ Việt Nam.
- **Đã thử trên bản chạy thật:** chủ thử xoá nhiều đơn ngày 06/12; chạy tốt với đơn không có tiền, không có vé. Lời chủ nguyên văn, do phiên điều phối chuyển lại: «đã thử xoá nhiều đơn, chạy tốt với đơn không liên quan đến tiền/vé».
- **Chưa kiểm:** chưa thử bằng tài khoản không phải Toàn quyền để chắc nút bị ẩn; chưa xác nhận trên iPhone thật.
- **Còn treo** (ba điểm đầu có chi tiết ở sổ điều phối Phần 3 `docs/superpowers/plans/2026-12-03-xoa-du-lieu-phan-3-thi-cong-nhat-ky.md`):
  - Chỗ kẹt của phiếu đăng ký «cần bổ sung» mang vai đã tắt hay đã xoá (có từ trước Phần 3; việc riêng chờ chủ).
  - Mười kịch bản Chrome cũ đỏ từ trước gốc `44177e57c` (việc đề xuất).
  - Các điểm nhỏ để sau N2–N7 và hai điểm của lượt soát hẹp. Lần sửa chữ Hướng dẫn kế tiếp phải chạy lại bài C4e.
  - Nợ nhỏ và nghi vấn của xoá nhiều đơn: mục 4 của báo cáo kết quả.
  - Đổi tên «Toàn quyền» thành «Quản trị hệ thống» (đặc tả `docs/superpowers/specs/2026-12-06-doi-ten-toan-quyen.md`, chủ duyệt 06/12): đang thi công ở nhánh riêng.
  - Mục này chưa vào `main`.

## TRẠNG THÁI TRIỂN KHAI (cũ) — Phiên bản 3.69 ĐÃ LÊN PRODUCTION (ADR-0238 Phần 3: người có «Quyền xoá» xoá được dịch vụ đã ngừng bán, vai người dùng đã tắt, cấp độ đại lý đã khoá, mức hoa hồng đã ngừng; trang «Dữ liệu đã xoá» thêm bốn khối đó, khôi phục xong vẫn ngừng bán, vẫn tắt hoặc vẫn khoá như lúc xoá; tên vẫn giữ trên đơn cũ, sổ vé, lịch sử; hoa hồng của đơn cũ không đổi; kèm sửa bài quét Thùng rác đỏ mọi Chủ nhật) — migration 0199 — triển khai 2026-12-06 13:42 giờ Việt Nam

Chủ tự chạy `day-len` (13:13–13:36: gõ hai lý do rồi chọn c) rồi `trien-khai` (13:37–13:42). Khối dưới do phiên điều phối «Thiết kế quản lý dữ liệu toàn hệ thống» chép từ khối «DÁN VÀO docs/HANDOFF-N1.md» mà `trien-khai` in ra rồi chuyển lại; phiên ghi mục này (phiên thi công Phần 3) không đọc được ô Terminal đó. Điều phiên điều phối và phiên ghi tự kiểm ở hai dòng cuối.

- Ngày giờ: 2026-12-06 13:42 (giờ Việt Nam)
- Commit: f01e30de6 Sổ Phần 3: ruling 28 thêm bằng chứng đỏ/xanh, quét bẫy ở khung Phần 2, 3 và giả lập ngày
- Kiểm đủ bộ (GitHub): XANH lúc 2026-12-06T06:35:41Z (có đổi quy trình kiểm)
- Lượt kiểm: https://github.com/Cong-ty-TNHH-Tour-Dao-Island-Tour/tourdaobooking/actions/runs/47617850372
- Đổi quy trình kiểm — lý do của chủ: «Phần 3 Thùng rác: thêm phép kiểm dữ liệu và bài kiểm mới, sửa bài đỏ Chủ nhật» (`scripts/audit-checks.mjs`, `scripts/thoi-gian-test.json`, `tests/e2e/danh-sach.mjs`, `tests/e2e/thoi-gian.json`)
- Tệp luật đã đổi — lý do của chủ: «Duyệt mục bổ sung Phần 3 của ADR-0238: dịch vụ và cấu hình hoa hồng» (`docs/adr/ADR-0238-nguoi-duoc-cap-quyen-xoa-du-lieu-vao-cho-chi-toan-quyen-thay.md`)
- Migration đã áp: 0199_thung_rac_cau_hinh.sql
- Điểm khôi phục Time Travel trước khi áp: 00003c1c-00000002-00005139-0944f16dc93d75eaf3d69e437710865d
- Worker Version ID: d9df2ddb-6da6-46d3-9f96-c34799dcaf5f
- Kiểm dữ liệu (audit-invariants --db remote): ĐẠT, 2 cảnh báo cũ R-VC-14 và R-ORD-9 (không chặn); bốn bất biến mới của Phần 3 — R-CTL-XOA-1, R-PRC-XOA-1, R-BIL-XOA-1, R-CH-XOA-1 — đều đạt (phiên điều phối đọc)
- Phiên bản: 3.69; cổng phiên bản trước và sau deploy: ĐẠT
- Thời gian (không tính lúc chờ chủ trả lời): day-len 10 phút 27 giây (chuẩn bị ở máy 0 phút 02 giây; chờ GitHub kiểm 10 phút 20 giây; so sánh và tóm tắt 0 phút 05 giây); trien-khai 0 phút 44 giây (cổng chỉ-đọc 0 phút 11 giây; build và đọc kết quả kiểm 0 phút 02 giây; migration 0 phút 04 giây; deploy 0 phút 25 giây; kiểm sau deploy 0 phút 02 giây); tổng 11 phút 11 giây (vượt mục tiêu khoảng 10 phút, ADR-0179 Đ1.1 — `trien-khai` nhắc báo người phụ trách kỹ thuật kèm các số đo trên; không chặn)
- Phiên điều phối tự kiểm (06/12 ~13:43–13:50): `origin/main` = `main` = f01e30de6 (`git merge-base --is-ancestor f01e30de6 origin/main` đúng); GET công khai `/api/auth/config` báo 3.69, bảo trì BẬT tới 2026-12-06 20:23 giờ Việt Nam; GET `/api/catalog/thung-rac`, `/api/pricing/thung-rac` không cookie trả 401, một đường không có trả 404 ⇒ hai route mới đã có trên bản thật; `/js/thung-rac.js` trên production chứa đủ năm đường `api/catalog/thung-rac`, `api/pricing/thung-rac`, `api/pricing/loai-doi-tac`, `api/pricing/muc-ta`, `api/pricing/hoa-hong`; mở `/thung-rac` bằng Chrome của chủ (tài khoản Toàn quyền, chỉ đọc trang, không bấm nút nào, đóng thẻ sau đó): đủ bốn khối mới Dịch vụ, Vai người dùng, Cấp độ đại lý, Mức hoa hồng, mỗi khối «Chưa có … nào đã xoá.», không có thông báo lỗi.
- Phiên ghi mục này kiểm lại (06/12 ~13:51): GET công khai `/api/auth/config` vẫn báo 3.69, bảo trì BẬT tới 20:23 giờ Việt Nam; lượt kiểm 47617850372 `success` trên đúng `f01e30de6…` (nhánh chờ kiểm `cho-kiem/f01e30de6…`, `gh run view`). **Chưa kiểm:** chưa bấm thử Xoá / Khôi phục dịch vụ, vai người dùng, cấp, mức trên production (đang bảo trì; AI không ghi lên bản thật); chưa thử trên iPhone thật. **Còn treo** (chi tiết ở sổ điều phối Phần 3 `docs/superpowers/plans/2026-12-03-xoa-du-lieu-phan-3-thi-cong-nhat-ky.md`): chỗ kẹt của phiếu đăng ký «cần bổ sung» mang vai đã tắt hay đã xoá (có từ trước Phần 3; việc riêng chờ chủ); mười kịch bản Chrome cũ đỏ từ trước gốc `44177e57c` (việc đề xuất, ngoài Phần 3); các điểm nhỏ để sau N2–N7 và hai điểm của lượt soát hẹp — lần sửa chữ Hướng dẫn kế tiếp phải chạy lại bài C4e; mục này và mục 84 của `docs/BACKLOG.md` (gộp từ nhánh `claude/so-viec-figma`) chưa vào `main`.

## TRẠNG THÁI TRIỂN KHAI (cũ) — Phiên bản 3.68 ĐÃ LÊN PRODUCTION (ADR-0241: kho chủ đề Tĩnh / Biển ở màn Giao diện công ty, Toàn quyền chọn rồi «Áp dụng cho mọi người», chưa chọn thì giữ màu cũ; bốn màn thí điểm bày lại theo bản vẽ — Trang chủ, Đơn hàng, Chi tiết đơn, Dịch vụ & giá; giá trị tiền và cách tính không đổi) — không migration — triển khai 2026-12-05 21:48 giờ Việt Nam

Chủ tự chạy `day-len` rồi `trien-khai` trong ô Terminal của ứng dụng; phiên thi công «strange-taussig-cec0bd» đọc ô Terminal của `trien-khai` và chép khối dưới.

- Ngày giờ: 2026-12-05 21:48 (giờ Việt Nam)
- Commit: fa5b66781 Sửa theo lượt soát cuối: huy hiệu «Đang ghi đè giá», ba câu Hướng dẫn chỉ đúng chỗ bấm mới, sổ kịch bản và sổ việc để sau
- Kiểm đủ bộ (GitHub): XANH lúc 2026-12-05T14:18:38Z
- Lượt kiểm: https://github.com/Cong-ty-TNHH-Tour-Dao-Island-Tour/tourdaobooking/actions/runs/47528650333
- Tệp luật đã đổi — lý do của chủ: «ADR-0241 kho chủ đề giao diện, chủ duyệt 05/12» (`docs/adr/ADR-0241-kho-chu-de-giao-dien.md`; `docs/adr/README.md`)
- Migration đã áp: không có
- Worker Version ID: 6e226f84-d841-4cf3-aff4-6152cc6b979c
- Kiểm dữ liệu (audit-invariants --db remote): ĐẠT, 2 cảnh báo vận hành — R-VC-14 (7 xe chưa ngừng thiếu giấy tờ điều kiện xuất bến) và R-ORD-9 (1 đơn có danh sách tên nhiều hơn số khách); cùng hai mã đã có ở 3.67, bản này không đổi dữ liệu
- Phiên bản: 3.68; cổng phiên bản trước và sau deploy: ĐẠT
- Thời gian (không tính lúc chờ chủ trả lời): day-len 12 phút 19 giây (chờ GitHub kiểm 12 phút 12 giây); trien-khai 40 giây; tổng 12 phút 59 giây (vượt mục tiêu ~10 phút, ADR-0179 Đ1.1 — không chặn)
- Phiên thi công tự kiểm (05/12 ~21:50): `origin/main` = fa5b66781; lượt kiểm 47528650333 `success` trên đúng `fa5b66781…` (nhánh chờ kiểm `cho-kiem/fa5b66781…`, `gh run view`); GET công khai `/api/auth/config` báo 3.68, bảo trì BẬT tới 2026-12-06 20:23 giờ Việt Nam; `/giao-dien.css` trả ETag băm nội dung (`"d4d2ecb98ebd3517"`, đường `traLoiCss` mới), thân chỉ có núm phông và độ đậm chữ đặt từ trước — **chưa chọn chủ đề** trên production; `app.css`, `js/home.js`, `js/orders.js`, `js/order.js`, `js/catalog.js`, `js/giao-dien.js` trên production trùng từng byte (SHA-256) với bản dựng ở thư mục gốc lúc triển khai. **Chưa kiểm:** chưa mở bốn màn và màn Giao diện trên production bằng tài khoản thật (đang bảo trì); chưa thử trên iPhone thật. **Còn treo:** chủ duyệt ảnh lô 2 (trang ảnh riêng tư của chủ) và chọn chủ đề; `docs/BACKLOG.md` mục 83; Phần 3 ADR-0238 từng định lấy số 3.68 — số này đã dùng, phiên đó lấy 3.69 (`src/shared/changelog.test.ts` đỏ khi trùng số, cổng số phiên bản chặn triển khai); mục này chưa vào `main`.

## TRẠNG THÁI TRIỂN KHAI (cũ) — Phiên bản 3.67 ĐÃ LÊN PRODUCTION (vá lỗ Toàn quyền cuối: không ngưng hay gỡ quyền được tài khoản Toàn quyền cuối cùng đang hoạt động; hai Toàn quyền làm vậy với nhau cùng lúc thì chỉ một bên được) — không migration — triển khai 2026-12-05 14:31 giờ Việt Nam

Chủ tự chạy `day-len` rồi `trien-khai`. Khối dưới do phiên điều phối chép từ khối «DÁN VÀO docs/HANDOFF-N1.md» mà `trien-khai` in ra rồi chuyển lại; phiên ghi mục này không đọc được ô Terminal đó. Điều phiên ghi tự kiểm ở dòng cuối.

- Ngày giờ: 2026-12-05 14:31 (giờ Việt Nam)
- Commit: 53631c4f4 Sổ điều phối Phần 2: vòng sửa H5 kiểm lại đạt, bộ kiểm xanh — sẵn sàng nhập 3.67
- Kiểm đủ bộ (GitHub): XANH lúc 2026-12-05T07:17:52Z
- Lượt kiểm: https://github.com/Cong-ty-TNHH-Tour-Dao-Island-Tour/tourdaobooking/actions/runs/47492225423 (kho đã chuyển sang tổ chức `Cong-ty-TNHH-Tour-Dao-Island-Tour`; địa chỉ cũ ở các mục dưới GitHub vẫn chuyển tiếp)
- Đổi quy trình kiểm — lý do của chủ: «Vá lỗ ngưng được tài khoản Toàn quyền cuối cùng, thêm luật kiểm tương ứng» (`scripts/audit-checks.mjs`)
- Migration đã áp: không có
- Worker Version ID: c33553da-3c1d-4302-b0a0-5b8b134bbf41
- Kiểm dữ liệu (audit-invariants --db remote): ĐẠT, 2 cảnh báo vận hành (R-VC-14, R-ORD-9)
- Phiên bản: 3.67; cổng phiên bản trước và sau deploy: ĐẠT
- Thời gian: tổng 13 phút 45 giây (vượt mục tiêu ~10 phút, ADR-0179 Đ1.1 — không chặn); bản chuyển lại không có số chia day-len / trien-khai.
- Phiên ghi mục này tự kiểm (05/12 ~14:50): `origin/main` = 53631c4f4; lượt kiểm GitHub trên đúng lần lưu đó `success` (`gh run view`); GET công khai `/api/auth/config` báo 3.67, bảo trì BẬT tới 2026-12-06 20:23 giờ Việt Nam. **Chưa kiểm:** chưa bấm thử ngưng / gỡ quyền tài khoản Toàn quyền cuối trên production (đang bảo trì).

## TRẠNG THÁI TRIỂN KHAI (cũ) — Phiên bản 3.66 ĐÃ LÊN PRODUCTION (ADR-0238 Phần 2: nút «Xoá» hồ sơ khách, đại lý, đối tác và tài khoản; trang «Dữ liệu đã xoá» thêm khối Hồ sơ, Tài khoản; chặn xoá khi còn công nợ từng cột, khoản chờ; mọi lệnh ghi tiền mới cho bên đã xoá trả 410) — migration 0198 — triển khai 2026-12-05 09:54 giờ Việt Nam

Chủ tự chạy `day-len` rồi `trien-khai` trong ô Terminal của ứng dụng; phiên thi công «go-lop-cu-g4» đọc ô Terminal của `trien-khai` và chép khối dưới.

- Ngày giờ: 2026-12-05 09:54 (giờ Việt Nam)
- Commit: 0b4fc412c E2e: anh-ban-giao chạy trước passkey; bài giữ passkey cuối danh sách
- Kiểm đủ bộ (GitHub): XANH lúc 2026-12-05T02:49:17Z (có đổi quy trình kiểm)
- Lượt kiểm: https://github.com/luutuanvu1010/tourdaobooking/actions/runs/47468566926
- Đổi quy trình kiểm và tệp luật đã đổi — lý do của chủ (cả hai lần hỏi): «Phần 2 xoá hồ sơ, tài khoản: thêm luật kiểm dữ liệu chặn tiền cho bên đã xoá và kịch bản thử mới» (`scripts/audit-checks.mjs`, `scripts/thoi-gian-test.json`, `tests/e2e/danh-sach.mjs`; `docs/adr/ADR-0238-…`)
- Migration đã áp: 0198_thung_rac_ho_so_tai_khoan.sql
- Điểm khôi phục Time Travel (trước migration): 00003b16-00000000-00005138-7f28bbd043813ba8742f373220f96fca
- Worker Version ID: 8984e5bc-d261-4e66-bcf8-ab82e2317f50
- Kiểm dữ liệu (audit-invariants --db remote): ĐẠT, 2 cảnh báo (nội dung chưa ai đọc lại)
- Phiên bản: 3.66; cổng phiên bản trước và sau deploy: ĐẠT
- Thời gian: day-len 12 phút 58 giây; trien-khai 50 giây; tổng 13 phút 48 giây (vượt mục tiêu ~10 phút, ADR-0179 Đ1.1 — không chặn)
- Lượt nhập đầu (`18456a17f`) ĐỎ ở GitHub (lượt kiểm 47465670412): đo khung gốc mảnh 2, 3 (bảng `/staff`, `/sessions` thò ra ngoài khối ở cửa sổ 860–1180 do luật bề rộng ô nút) và e2e `anh-ban-giao` 401 (đứng sau `passkey` trong cùng phần). Sửa ở `12be2ca1a`, `0b4fc412c` rồi nhập lại; `main` trên GitHub không đổi ở lượt đỏ. Lượt hai có một bài đỏ giả (`goi-bao.test.ts` TC-GB-9: mã ngẫu nhiên chứa «1990»), tự chạy lại xanh.
- Phiên thi công tự kiểm (05/12 ~09:56): `origin/main` = 0b4fc412c; GET công khai `/api/auth/config` báo 3.66, bảo trì BẬT tới 2026-12-06 20:23 giờ Việt Nam. **Chưa kiểm:** chưa bấm thử Xoá / Khôi phục hồ sơ, tài khoản trên production (đang bảo trì). **Còn treo:** hồ sơ có hoa hồng công ty nợ và phân định bằng nhau trên cùng đơn chưa xoá được (ruling 40, chờ chủ); nút «Xoá» lẻ hàng ba ở `/staff` khổ 1280; lỗ ngưng Toàn quyền cuối (có thẻ việc riêng); sổ điều phối `d3282ba74` và mục này chưa vào `main`.

## TRẠNG THÁI TRIỂN KHAI (cũ) — Phiên bản 3.65 ĐÃ LÊN PRODUCTION (ADR-0240: «Quyền xoá» cấp theo vai trò — ba công tắc Quản trị, Kế toán, Quản lý bán hàng, đều TẮT lúc phát hành; trang «Thùng rác» đổi tên «Dữ liệu đã xoá», chuyển sang nhóm «Tài khoản & an toàn») — migration 0197 — triển khai 2026-12-04 15:15 giờ Việt Nam

Chủ tự chạy `day-len` rồi `trien-khai` ở ô Terminal của phiên điều phối «Thiết kế quản lý dữ liệu toàn hệ thống»; phiên đó đọc kết quả rồi chuyển lại cho phiên thi công. Điều phiên thi công tự kiểm ở dòng cuối.

- Ngày giờ: 2026-12-04 15:15 (giờ Việt Nam)
- Commit: f88a3583a Dữ liệu đã xoá: rút chữ nút lối sang thành «Quyền xoá theo vai trò» (hết tràn ngang ở 360)
- Lượt kiểm: https://github.com/luutuanvu1010/tourdaobooking/actions/runs/47294435622
- Tệp luật đã đổi — lý do của chủ (cả hai lần hỏi): «ADR-0240 chủ duyệt 4/12, nới trang Đơn hàng 20 byte»
- Migration đã áp: 0197_quyen_xoa_theo_vai
- Worker Version ID: 6d4c7495-d8a7-4ae0-9dc4-a151e814d1c3
- Điểm khôi phục Time Travel (trước migration): 00003a42-00000014-00005137-b06adeac39775263bdbf72574f5c5e02
- Kiểm dữ liệu (audit-invariants --db remote): ĐẠT; R-STF-XOA-1 và R-STF-XOA-2 đều đạt (không tài khoản giữ Quyền xoá thiếu dòng «Cộng thêm»); 2 cảnh báo cũ không liên quan (R-VC-14 giấy tờ xe, R-ORD-9 số người có tên).
- Phiên bản: 3.65. Thời gian tổng: 9 phút 43 giây.
- Lượt nhập đầu (`8788f7451`) ĐỎ ở đo khung gốc mảnh 4: trang `/thung-rac` tràn ngang ở 360 (nút lối sang chữ quá dài, `.nut` không xuống dòng); sửa ở `f88a3583a` rồi nhập lại. `main` trên GitHub không đổi ở lượt đỏ.
- Phiên thi công tự kiểm (04/12): `origin/main` = f88a3583a; GET công khai `/api/auth/config` báo 3.65, bảo trì tắt. **Chưa kiểm:** chưa ai bật công tắc nào trên production, chưa bấm thử khối «Quyền xoá theo vai trò» ở bản chạy thật; cảnh báo ở Cloudflare.

## TRẠNG THÁI TRIỂN KHAI (cũ) — Phiên bản 3.64 ĐÃ LÊN PRODUCTION (gộp hai lần nhập: 3.63 siết bài quét Thùng rác, xem trước gộp hồ sơ không đếm đơn đã xoá; 3.64 hộp «Xoá» một câu hỏi, lý do xoá không bắt buộc, ba câu chủ duyệt về đơn đã xoá) — không migration — triển khai 2026-12-03 10:11 giờ Việt Nam

Chủ tự chạy `day-len` (3.63 rồi 3.64) và `trien-khai` một lần cho cả hai. Khối dưới do phiên «Audit giao diện Tour đảo Booking» đọc ô Terminal của chủ rồi chuyển lại; phiên thi công không đọc được ô đó. Điều phiên thi công tự kiểm ở dòng cuối.

- Ngày giờ: 2026-12-03 10:11 (giờ Việt Nam)
- Commit: d3d807c9a Bài NT-F7: ca ngoại lệ «Xoá» gửi lý do có số điện thoại thay cho thân trống
- Kiểm đủ bộ (GitHub): XANH lúc 2026-12-03T03:09:03Z
- Lượt kiểm: https://github.com/luutuanvu1010/tourdaobooking/actions/runs/47024219284
- Tệp luật đã đổi — lý do của chủ: Ghi lời chủ 3/12 về hộp Xoá và lý do không bắt buộc vào ADR-0238 (docs/adr/ADR-0238-nguoi-duoc-cap-quyen-xoa-du-lieu-vao-cho-chi-toan-quyen-thay.md)
- Migration đã áp: không có
- Worker Version ID: 0e0a392e-42a4-49e3-83ce-3d1697fcf44c
- Kiểm dữ liệu (audit-invariants --db remote): ĐẠT (2 cảnh báo; nội dung cảnh báo chưa ai đọc lại)
- Phiên bản: 3.64; cổng phiên bản trước và sau deploy: ĐẠT
- Thời gian: day-len 9 phút 09 giây; trien-khai 31 giây.
- Lượt nhập 3.64 đầu tiên (`fe640de71`) ĐỎ ở bài `NT-F7`, đúng lỗi thật do bài kiểm chưa theo luật mới; sửa ở `d3d807c9a` rồi nhập lại. `main` trên GitHub không đổi ở lượt đỏ.
- Phiên thi công tự kiểm (03/12): `origin/main` = d3d807c9a, lượt kiểm GitHub trên đúng lần lưu đó `success`; GET công khai báo 3.64; tệp `/js/order.js` đang chạy có cờ `batBuocLyDo` của hộp mới. **Chưa kiểm:** lần triển khai và cảnh báo ở Cloudflare; chưa ai bấm thử «Xoá» trên production. Chế độ bảo trì vẫn BẬT (tới 03/12 12:08), không do lần này.

## TRẠNG THÁI TRIỂN KHAI (cũ) — Phiên bản 3.62 ĐÃ LÊN PRODUCTION (ADR-0238 Phần 1: «Quyền xoá», nút «Xoá» đơn vào «Thùng rác», «Khôi phục») — migration 0195, 0196 — triển khai 2026-12-03 07:10 giờ Việt Nam

Chủ tự chạy `day-len` rồi `trien-khai` cho nhánh `claude/serene-wilbur-77ba2b`. Phiên thi công ghi mục này; khối dưới do phiên «Audit giao diện Tour đảo Booking» đọc ở ô Terminal của chủ rồi chuyển lại, phiên thi công **không** tự đọc được ô đó. Điều phiên thi công tự kiểm được ghi riêng ở dòng cuối.

- Ngày giờ: 2026-12-03 07:10 (giờ Việt Nam)
- Commit: 17674a45e Hoàn nguyên câu chặn gộp hồ sơ (m3): chủ chưa chọn chữ
- Kiểm đủ bộ (GitHub): XANH lúc 2026-12-03T00:06:49Z
- Lượt kiểm: https://github.com/luutuanvu1010/tourdaobooking/actions/runs/46999499151
- Đổi quy trình kiểm — lý do của chủ: Thêm bài kiểm cho nút Xoá và Thùng rác theo ADR-0238
- Tệp luật đã đổi — lý do của chủ: Ghi ADR-0238 đã duyệt và quyền xoá mới vào tài liệu
- Migration đã áp: 0195_quyen_xoa.sql, 0196_thung_rac_don.sql
- Điểm khôi phục Time Travel trước khi áp: 00003920-00000000-00005136-4e9e93c5c2244bf333d0b4c60896f7fc
- Worker Version ID: 152f4a46-01b6-4f57-8a65-0ef961af65b0
- Kiểm dữ liệu (audit-invariants --db remote): ĐẠT (3 cảnh báo; nội dung cảnh báo chưa được chuyển lại)
- Phiên bản: 3.62; cổng phiên bản trước và sau deploy: ĐẠT
- Thời gian: day-len 7 phút 40 giây; trien-khai 48 giây.
- Phiên thi công tự kiểm (03/12): `main` = `origin/main` = 17674a45e; lượt kiểm GitHub trên đúng lần lưu đó `success`; GET công khai: `/api/auth/config` báo 3.62, `/thung-rac` 200, `/api/orders/thung-rac` đòi đăng nhập. **Chưa tự kiểm:** danh sách migration và lần triển khai ở Cloudflare (lệnh `wrangler` chỉ đọc bị chế độ tự động của phiên từ chối); chưa ai bấm thử «Xoá» / «Khôi phục» trên production. Chế độ bảo trì vẫn BẬT (tới 03/12 12:08), không do lần này.
- Người kiểm độc lập: ĐẠT cho 17674a45e, **kết luận sau khi đã phát hành** (trước đó mới kết luận ĐẠT cho 3a0b65358, bản còn vế m3). Đã so máy: mã khác a9e46c2c6 đúng hai dòng ở `src/shared/changelog.ts` (ngày và chú thích mục 3.62); chạy lại 21 bài liên quan và kiểm kiểu đều xanh; đọc nhật ký đủ bộ không có bài đỏ. Không kiểm được trạng thái ở Cloudflare.

## TRẠNG THÁI TRIỂN KHAI (cũ) — Phiên bản 3.61 ĐÃ LÊN PRODUCTION (gộp hai lần nhập: 3.60 gỡ lớp kiểu cũ đợt G3 Vận chuyển; 3.61 nhánh gộp G1 dùng chung + quản trị, G2 họ Đơn hàng, G4 Tôi / Hỗ trợ / Đăng nhập / Trang chủ — hết tệp giao diện dùng lớp `.btn`/`.card`/`.badge`, trần 0) — không migration — triển khai 2026-12-02 06:51 giờ Việt Nam

Ghi bởi phiên thi công khung gốc D3 → F và điều phối gỡ lớp cũ, chép từ khối «DÁN VÀO» trong ô Terminal của chủ. Chủ ra lệnh 01/12: «gộp 5 phiên vào thành 1 lần gộp với 1 lần chạy duy nhất» — G3 đã nhập trước (f04d9ff51), ba đợt còn lại vào một nhánh gộp `claude/go-lop-cu-gop-g124`, một lần day-len, một lần trien-khai cho cả 3.60 và 3.61.

- Ngày giờ: 2026-12-02 06:51 (giờ Việt Nam)
- Commit: b0fec5e14 Nhánh gộp G1+G2+G4: ghi sổ thi công (giải xung đột, lệch ảnh có chủ ý ở bảng trượt Việc của tôi); sửa chú thích phân rã trần nút lệch theo kiểm độc lập
- Kiểm đủ bộ (GitHub): XANH lúc 2026-12-01T16:01:56Z
- Lượt kiểm: https://github.com/luutuanvu1010/tourdaobooking/actions/runs/46684725222
- Migration đã áp: không có
- Worker Version ID: 318c5e35-47e0-43e0-bf49-62118c63dc46
- Kiểm dữ liệu (audit-invariants --db remote): ĐẠT
- Phiên bản: 3.61; cổng phiên bản trước và sau deploy: ĐẠT
- Thời gian: day-len 7 phút 53 giây (chờ GitHub kiểm 7 phút 46 giây); trien-khai 0 phút 42 giây; TỔNG 8 phút 35 giây.
- Kiểm sau triển khai (GET công khai, 02/12): `/api/auth/config` báo 3.61; `/app.css` có luật `.sheet-foot.hdv-sheet-foot :is(.btn, .nut)` của nhánh gộp. Chế độ bảo trì vẫn BẬT (tới 03/12 12:08), không do lần này.

## TRẠNG THÁI TRIỂN KHAI (cũ) — Phiên bản 3.59 ĐÃ LÊN PRODUCTION (gộp hai lần nhập: 3.58 rà soát cuối Cài đặt lập đơn — nút chữ cái đầu thanh trên đọc đúng chữ; 3.59 khung gốc đợt F — khuôn Trạng thái cho Không có trang, Ngoài mạng, không có quyền; Trang chủ và Đăng nhập khai khuôn, giữ bản vẽ riêng; hết trang chưa chuyển khuôn) — không migration — triển khai 2026-12-01 11:26 giờ Việt Nam

Ghi bởi phiên thi công khung gốc D3 → F, chép từ khối «DÁN VÀO» trong ô Terminal của chủ.

- Ngày giờ: 2026-12-01 11:26 (giờ Việt Nam)
- Commit: f37b73644 Nhập bản chính (rà soát cuối 3.57) vào nhánh đợt F
- Kiểm đủ bộ (GitHub): XANH lúc 2026-12-01T04:24:15Z (có đổi quy trình kiểm — lý do bên dưới)
- Lượt kiểm: https://github.com/luutuanvu1010/tourdaobooking/actions/runs/46573293239
- Đổi quy trình kiểm — lý do của chủ: Đợt F: dạy máy đo khuôn Trạng thái và trang tự vẽ riêng, thêm bốn màn vào lượt đo, bỏ đo hai trang chỉ chuyển hướng (có bài canh), không bỏ bài kiểm nào (tệp điều khiển việc kiểm đổi: scripts/giao-dien/thoi-gian-khung.json; scripts/kiem-phan.mjs)
- Migration đã áp: không có
- Worker Version ID: b2ff7b44-a18f-46f5-867f-9c39420ac5ac
- Kiểm dữ liệu (audit-invariants --db remote): ĐẠT
- Phiên bản: 3.59; cổng phiên bản trước và sau deploy: ĐẠT
- Thời gian: day-len 18 phút 28 giây (chờ GitHub kiểm 18 phút 24 giây); trien-khai 0 phút 42 giây; TỔNG 19 phút 10 giây — vượt mục tiêu ~10 phút (ADR-0179 Đ1.1, không chặn).
- Kiểm sau triển khai (GET công khai, 01/12): `/api/auth/config` báo 3.59; `/login` trả `<body class="login-page" data-khung-goc="trang-thai">`; địa chỉ lạ trả 404.

## TRẠNG THÁI TRIỂN KHAI (cũ) — Phiên bản 3.57 ĐÃ LÊN PRODUCTION (gộp hai lần nhập chưa triển khai: 3.56 khung gốc đợt E — tám trang Tôi, Hồ sơ tổ chức, Hướng dẫn, Yêu cầu của tôi, Nhật ký thay đổi, Đăng ký đối tác, Quét vé, Thiết lập; 3.57 trang riêng «Cài đặt lập đơn» ở Thiết lập › Hệ thống, chỉ Toàn quyền) — không migration — triển khai 2026-12-01 08:53 giờ Việt Nam

Ghi bởi phiên menu Thiết lập / Cài đặt lập đơn, chép từ khối «DÁN VÀO» trong ô Terminal của chủ. Bản 3.55 («Trả lúc check-in» theo dịch vụ, ADR-0237, migration 0194) lên trước đó (production báo 3.55 lúc 07:08 01/12); chưa có mục riêng trong sổ này — phiên Trả lúc check-in bổ sung nếu cần.

- Ngày giờ: 2026-12-01 08:53 (giờ Việt Nam)
- Commit: efbf330f9 Merge branch 'main' into claude/cai-dat-lap-don
- Kiểm đủ bộ (GitHub): XANH lúc 2026-12-01T00:32:26Z (có đổi quy trình kiểm — lý do bên dưới)
- Lượt kiểm: https://github.com/luutuanvu1010/tourdaobooking/actions/runs/46544001246
- Đổi quy trình kiểm — lý do của chủ: khối DÁN VÀO ghi nguyên văn chữ mẫu «ly do doi quy trinh kiem». Việc đổi thật: thêm giây ước 130 cho màn `cai-dat-lap-don` để chia mảnh đo khung cho đều, không bỏ bài kiểm nào (tệp điều khiển việc kiểm đổi: scripts/giao-dien/thoi-gian-khung.json)
- Migration đã áp: không có
- Worker Version ID: 32bafd75-a4a9-4d9d-a6bf-ed671b451285
- Kiểm dữ liệu (audit-invariants --db remote): ĐẠT (3 cảnh báo)
- Phiên bản: 3.57; cổng phiên bản trước và sau deploy: ĐẠT
- Thời gian: day-len 15 phút 02 giây (chờ GitHub kiểm 14 phút 57 giây); trien-khai 0 phút 48 giây; TỔNG 15 phút 50 giây — vượt mục tiêu ~10 phút (ADR-0179 Đ1.1, không chặn).
- Kiểm sau triển khai (GET công khai, 01/12): `/api/auth/config` báo 3.57; `/js/cai-dat-lap-don.js` trả 200.

## TRẠNG THÁI TRIỂN KHAI (cũ) — Phiên bản 3.54 ĐÃ LÊN PRODUCTION (khung gốc đợt D2 — bảy trang Danh mục và vé theo khuôn chung; nút phụ chữ thường trên mọi trang khuôn; Phí đưa đón «Đặt ngày bắt đầu áp» hiện ô chọn ngày; Cài đặt vé «Sửa» mở bảng) — không migration — triển khai 2026-11-30 18:20 giờ Việt Nam

Ghi bởi phiên thi công khung gốc D3 → F, chép từ khối «DÁN VÀO» trong ô Terminal của chủ. Bản 3.53 (sửa giao diện sau rà soát, phần A) đã lên trước đó cùng ngày; mục của nó do phiên rà soát ghi.

- Ngày giờ: 2026-11-30 18:20 (giờ Việt Nam)
- Commit: 2e951e8dd Sổ việc khung gốc: ghi lần day-len D2 đỏ ở mảnh đo 4 và cách sửa bảng giây
- Kiểm đủ bộ (GitHub): XANH lúc 2026-11-30T11:16:44Z (có đổi quy trình kiểm — lý do bên dưới)
- Lượt kiểm: https://github.com/luutuanvu1010/tourdaobooking/actions/runs/46404820566
- Đổi quy trình kiểm — lý do của chủ: Điền giây đo cho các trang mới để chia bốn mảnh kiểm cho đều, không bỏ bài kiểm nào (tệp điều khiển việc kiểm đổi: scripts/giao-dien/thoi-gian-khung.json)
- Migration đã áp: không có
- Worker Version ID: 5a4a7624-8feb-4922-aaa2-3c0281bab4ac
- Kiểm dữ liệu (audit-invariants --db remote): ĐẠT (3 cảnh báo)
- Phiên bản: 3.54; cổng phiên bản trước và sau deploy: ĐẠT
- Thời gian: day-len 19 phút 27 giây (chờ GitHub kiểm 19 phút 22 giây); trien-khai 0 phút 54 giây; TỔNG 20 phút 21 giây — vượt mục tiêu ~10 phút (ADR-0179 Đ1.1, không chặn). Lần day-len đầu (lượt 46390603557) đỏ ở mảnh đo khung 4 vì bảng giây thiếu 30 màn mới (sửa 63b4adfb9).
- Kiểm sau triển khai (GET công khai, 30/11 ~18:25): `/api/auth/config` báo 3.54.

## TRẠNG THÁI TRIỂN KHAI (cũ) — Phiên bản 3.52 ĐÃ LÊN PRODUCTION (gộp ba lần nhập chưa triển khai: 3.50 ADR-0236 đặt cọc; 3.51 khung gốc đợt D3 — bảy trang Thiết lập; 3.52 khung gốc đợt D1 — sáu trang Người và tài khoản) — không migration — triển khai 2026-11-28 08:53 giờ Việt Nam

Ghi bởi phiên thi công khung gốc D3 → F, từ khối «DÁN VÀO docs/HANDOFF-N1.md» trong ô Terminal của chủ (phiên điều phối chép lại nguyên văn) và lệnh chỉ đọc.

- Ngày giờ: 2026-11-28 08:53 (giờ Việt Nam) — `wrangler deployments list`: Created 2026-11-28T01:53:22Z
- Commit: 2cf905d6c Đợt D1: bài cột Cấp độ đại lý nhận thuộc tính bố cục mới (= origin/main lúc deploy)
- Kiểm đủ bộ (GitHub): XANH lúc 2026-11-28T01:12:12Z
- Lượt kiểm: https://github.com/luutuanvu1010/tourdaobooking/actions/runs/46090952266
- Migration đã áp: không có
- Worker Version ID: c2a77b42-1699-499a-9667-a8204f6793f4
- Kiểm dữ liệu (audit-invariants --db remote): ĐẠT (khối kết quả không in số cảnh báo)
- Phiên bản: 3.52; cổng phiên bản: ĐẠT (theo phiên điều phối)
- Thời gian (không tính lúc chờ chủ trả lời): day-len 11 phút 25 giây (chuẩn bị ở máy 0 phút 02 giây; chờ GitHub kiểm 11 phút 19 giây; so sánh và tóm tắt 0 phút 04 giây); trien-khai 0 phút 41 giây (cổng chỉ-đọc 0 phút 13 giây; build và đọc kết quả kiểm 0 phút 01 giây; migration 0 phút 00 giây; deploy 0 phút 25 giây; kiểm sau deploy 0 phút 02 giây); TỔNG 12 phút 06 giây. CẢNH BÁO: vượt mục tiêu khoảng 10 phút (ADR-0179 Đ1.1), không chặn.
- Kiểm sau triển khai (GET công khai, 28/11 ~09:05): `/api/auth/config` báo 3.52. Chế độ bảo trì vẫn BẬT (hẹn tắt 2026-11-29T03:52Z), không do lần này bật.

## TRẠNG THÁI TRIỂN KHAI (cũ) — Phiên bản 3.47 ĐÃ LÊN PRODUCTION (dải vàng «còn thiếu mức» ở trang Hoa hồng hiện đủ câu và danh sách vai trò trên điện thoại; chỉ dải nhắc đầu trang còn cắt hai dòng) — không migration — triển khai 2026-11-26 13:26 giờ Việt Nam

Ghi bởi phiên sửa dải Hoa hồng, chép từ đầu ra `npm run trien-khai` trong ô Terminal của chủ.

- Ngày giờ: 2026-11-26 13:26 (giờ Việt Nam)
- Commit: e283cfa8d Merge branch 'main' into claude/trusting-rosalind-4e0af8 (sửa chính ở 04c75438e, ab2ddcd18; mục nhật ký 355aaa752)
- Kiểm đủ bộ (GitHub): XANH lúc 2026-11-26T05:15:53Z
- Lượt kiểm: https://github.com/luutuanvu1010/tourdaobooking/actions/runs/45759886733
- Migration đã áp: không có
- Worker Version ID: c78e7cb3-bebc-4e46-a001-e185000e5c6a
- Kiểm dữ liệu (audit-invariants --db remote): ĐẠT (3 cảnh báo)
- Phiên bản: 3.47
- Cổng phiên bản trước deploy: ĐẠT; sau deploy: ĐẠT
- Thời gian: day-len 5 phút 18 giây (chờ GitHub kiểm 5 phút 13 giây); trien-khai 0 phút 48 giây; tổng 6 phút 06 giây
- Kiểm sau triển khai (GET công khai, 26/11 ~13:30): `/api/auth/config` báo đúng bản; `/app.css` có luật `#strips .dai-cau`. Lúc đó chế độ bảo trì đang BẬT (hẹn tắt 2026-11-29T03:52Z) — không do lần triển khai này bật; sáng 26/11 lúc 09:30 còn tắt.
- Nợ: kịch bản Chrome `docs/evidence/2026-10-26-hoa-hong-thiet-ke-lai/kich-ban/hoa-hong-smoke.mjs` chưa theo kịp khung gốc đợt C, đỏ sẵn ~40 bước.

## TRẠNG THÁI TRIỂN KHAI (cũ) — Phiên bản 3.46 ĐÃ LÊN PRODUCTION (khung gốc đợt C, ADR-0222 + ADR-0234: 10 trang Tiền theo khung chung — Sổ công nợ, Phân định, Khoá sổ, Điều chỉnh công nợ, Chụp bù, Hoa hồng, Cấp độ đại lý, Hạn mức trả sau, Nhà cung cấp, Giới hạn nhập hoa hồng; số tiền không đổi; kèm sửa nút chính đầu trang rớt hàng ở Điều phối 600) — không migration — triển khai 2026-11-26 07:33 giờ Việt Nam

Ghi bởi phiên thi công đợt C, chép từ đầu ra `npm run trien-khai` trong ô Terminal của chủ.

- Ngày giờ: 2026-11-26 07:33 (giờ Việt Nam)
- Commit: 8757605f8 Khung gốc: nút chính rớt hàng ở đầu trang vẫn đứng mép phải (vùng nội dung từ 560)
- Kiểm đủ bộ (GitHub): XANH lúc 2026-11-26T00:12:57Z
- Lượt kiểm: https://github.com/luutuanvu1010/tourdaobooking/actions/runs/45726431058
- Migration đã áp: không có
- Worker Version ID: 4d1516c1-d783-43c7-9933-7e9565daab44
- Kiểm dữ liệu (audit-invariants --db remote): ĐẠT (3 cảnh báo)
- Phiên bản: 3.46
- Cổng phiên bản trước deploy: ĐẠT; sau deploy: ĐẠT
- Thời gian: day-len 5 phút 57 giây (chờ GitHub kiểm 5 phút 51 giây); trien-khai 0 phút 46 giây; tổng 6 phút 43 giây
- Ghi chú: lần day-len đầu (25/11, lượt kiểm 45713316434) đỏ ở Điều phối @600 vì chữ «Thứ Năm · hôm nay» dài hơn «Thứ Tư» làm nút «+ Chuyến mới» rớt hàng sang trái (lỗi có sẵn từ đợt B) — sửa ở 8757605f8. Hai bài `src/khung-thu-ban-mau.test.ts` và `src/modules/parties/cong-ty-chu.test.ts` đỏ trong khoảng 0–7 giờ sáng giờ Việt Nam (bản chính cũ 3c3cceeff cũng đỏ y hệt): chưa sửa, nên chạy day-len sau 7 giờ.

## TRẠNG THÁI TRIỂN KHAI (cũ) — Phiên bản 3.45 ĐÃ LÊN PRODUCTION (khung gốc đợt B, ADR-0222 + ADR-0234: 15 trang Tài xế – Vận chuyển theo khung chung, lần đầu dùng khuôn «Tổng quan» (trang `dieu-phoi`, `cuoc` và các trang tổng quan khác của đợt); kèm phần rút lượt kiểm GitHub xuống ~6 phút) — không migration — triển khai 2026-11-25 14:39 giờ Việt Nam

Ghi bởi phiên thi công đợt B. Phiên này KHÔNG có đầu ra `npm run trien-khai` của lần chạy thật (lệnh chạy ở ô Terminal của phiên khác), nên các dòng dưới lấy từ nguồn kiểm được; dòng nào không kiểm được thì ghi rõ.

- Ngày giờ: 2026-11-25 14:39 (giờ Việt Nam) — theo `wrangler deployments list` (Created 2026-11-25T07:39:53Z)
- Commit: d19b70166 Sổ bàn giao: ghi trạng thái triển khai bản 3.44 (khung gốc đợt A) — `main` trên máy và GitHub lúc deploy (reflog: `main` tới d19b70166 lúc 14:14, không đổi tới khi deploy); gồm đợt B (0900cc328) và phần rút lượt kiểm (f2c82b783)
- Kiểm đủ bộ (GitHub): XANH lúc 2026-11-25T07:20:24Z
- Lượt kiểm: https://github.com/luutuanvu1010/tourdaobooking/actions/runs/45566632142
- Migration đã áp: không có (`git diff 09051e850 d19b70166 -- migrations` rỗng)
- Worker Version ID: ff4109fe-7d2b-45d7-ba2d-6b7126ec0db1
- Kiểm dữ liệu (audit-invariants --db remote): CHƯA GHI — phiên này không có đầu ra của lần chạy thật và không được phép tự chạy lệnh đọc D1 remote
- Phiên bản: 3.45; lần chạy lại `trien-khai` sau đó dừng ở cổng phiên bản (3.45 = 3.45), không deploy thêm (theo phiên «Đợt gốc ngôn ngữ thị giác»)
- Thời gian day-len / trien-khai: CHƯA GHI (không có đầu ra)
- Kiểm sau triển khai (GET công khai, 25/11 ~15:00): `/cuoc.html` và `/dieu-phoi.html` khai `data-khung-goc="tong-quan"`, `/xe.html` khai `data-khung-goc="danh-sach"`; `/app.css` có token `lh-28` của đợt B.

## TRẠNG THÁI TRIỂN KHAI (cũ) — Phiên bản 3.44 ĐÃ LÊN PRODUCTION (khung gốc đợt A, ADR-0222 + ADR-0234: Tạo / Sửa đơn và Đơn chờ xác nhận theo khung chung — một kiểu khối, nút Lưu ở thanh cuối trang dính đáy, bớt chữ đậm, «Kiểm vé» nút phụ, khuôn trạng thái chung cho rỗng / không quyền / đơn không sửa được) — không migration — triển khai 2026-11-24 21:18 giờ Việt Nam

Ghi bởi phiên thi công đợt A, chép từ đầu ra `npm run trien-khai` trong ô Terminal của chủ.

- Ngày giờ: 2026-11-24 21:18 (giờ Việt Nam)
- Commit: 09051e850 Sổ việc khung gốc: ghi kết quả soát và lượt kiểm cuối của đợt A
- Kiểm đủ bộ (GitHub): XANH lúc 2026-11-24T14:15:42Z
- Lượt kiểm: https://github.com/luutuanvu1010/tourdaobooking/actions/runs/45409952398
- Migration đã áp: không có
- Worker Version ID: bb59c09c-b97b-42d7-8f28-aa27a3dc7058
- Kiểm dữ liệu (audit-invariants --db remote): ĐẠT (3 cảnh báo)
- Phiên bản: 3.44; cổng phiên bản trước và sau deploy: ĐẠT
- Thời gian: day-len 12 phút 17 giây (chờ GitHub kiểm 12 phút 11 giây); trien-khai 0 phút 52 giây; TỔNG 13 phút 09 giây — lệnh cảnh báo vượt mục tiêu ~10 phút (ADR-0179 Đ1.1, không chặn). Lượt đo khung trên GitHub nay đo 8 màn hai lượt (trước 4 màn).
- Kiểm sau triển khai (GET công khai, 24/11 ~21:20): `/order-form.html` khai `data-khung-goc="bieu-mau"`; `/app.css` có token `--kg-mui-chon` của đợt A.

## TRẠNG THÁI TRIỂN KHAI (cũ) — Phiên bản 3.43 ĐÃ LÊN PRODUCTION (ADR-0234 đợt gốc ngôn ngữ thị giác: khối phẳng không bóng, tiền một màu mực, nút phụ nền trắng, dải nhắc đầu trang nền trắng vạch màu, một họ phông và sáu cỡ chữ, mức «gọn» cho bảng Danh sách ở máy tính có chuột; mặc định núm «Nền trang», «Viền», «Phông tiêu đề» đổi) — không migration — triển khai 2026-11-24 15:03 giờ Việt Nam

Ghi bởi phiên thi công đợt gốc, chép từ đầu ra `npm run trien-khai` trong ô Terminal của chủ.

- Ngày giờ: 2026-11-24 15:03 (giờ Việt Nam)
- Commit: 5c6c391f4 Sổ việc khung gốc: ghi kết quả đợt gốc ngôn ngữ thị giác
- Kiểm đủ bộ (GitHub): XANH lúc 2026-11-24T08:02:14Z
- Lượt kiểm: https://github.com/luutuanvu1010/tourdaobooking/actions/runs/45351692734
- Tệp luật đã đổi — lý do của chủ: Thêm ADR-0234 ngôn ngữ thị giác, chủ đã duyệt 24/11 (docs/adr/ADR-0234-ngon-ngu-thi-giac.md; docs/adr/README.md)
- Migration đã áp: không có
- Worker Version ID: c8ed15f5-4e15-45f6-aa98-dee507cab008
- Kiểm dữ liệu (audit-invariants --db remote): ĐẠT (3 cảnh báo)
- Phiên bản: 3.43; cổng phiên bản trước và sau deploy: ĐẠT
- Thời gian: day-len 7 phút 44 giây; trien-khai 0 phút 37 giây; TỔNG 8 phút 21 giây
- Kiểm sau triển khai (GET công khai `/app.css` và `/giao-dien.css`, 24/11 ~15:05): tệp kiểu mới (`--c-surface-alt: #f4f6f8`, 24 chỗ ghi ADR-0234); bộ núm của chủ giữ nguyên (Noto Sans, 500/600).
- Chưa làm (để đợt khung gốc A tới F): nút việc chính duy nhất ở Hỗ trợ và màn tài xế đang là nút viền trắng; 21 nút lệch bảng động từ → cấp nút; chữ đậm trong ruột trang. Chưa thử iPhone thật.

## (Cũ) TRẠNG THÁI TRIỂN KHAI — Phiên bản 3.42 ĐÃ LÊN PRODUCTION (gồm 3.41 việc 9 phần (d): màn Quét vé không tự tải lại trang khi máy chủ phát lại «lần quét trước đã được ghi»; và 3.42 việc 15: tên «Nhà cung cấp» thay «Người bán dịch vụ», luật chia phần quầy nhà cung cấp đọc `supplier_party_id` từ bản chụp đơn, chặn ngừng dòng «Mọi dịch vụ», đổi công ty chủ không biến công ty cũ thành nhà cung cấp) — không migration — triển khai 2026-11-24 07:59 giờ Việt Nam

Ghi bởi phiên điều phối kế hoạch 16 việc, chép từ đầu ra `npm run trien-khai` trong ô Terminal của chủ. Bản 3.41 không triển khai riêng: lên cùng lượt với 3.42.

- Ngày giờ: 2026-11-24 07:59 (giờ Việt Nam)
- Commit: 85f5b637d Bài kiểm kho vé: hạn dùng vé thử tính theo hôm nay, không ghi cứng
- Kiểm đủ bộ (GitHub): XANH lúc 2026-11-24T00:58:10Z
- Lượt kiểm: https://github.com/luutuanvu1010/tourdaobooking/actions/runs/45300262765
- Lần nhập trước đó đỏ (lượt https://github.com/luutuanvu1010/tourdaobooking/actions/runs/45287379563): hai bài `src/modules/ve-dien-tu/nhap-lo-route.test.ts` và `lo-moi-loai-khach.test.ts` ghi cứng hạn dùng vé thử 2026-11-23; kho chỉ đếm vé `valid_to >= hôm nay (giờ VN)` nên từ 24/11 kho báo 0 vé. Mã Nền tảng không sai (bản d63dc4260 cũng đỏ y hệt); commit 85f5b637d đổi hạn dùng thành hôm nay ± 30 ngày.
- Tệp luật đã đổi — lý do của chủ: Ghi quyết định chủ 23/11: màn Quét vé không tự tải lại trang khi lần quét trước đã được ghi (việc 9 phần cuối) (docs/adr/ADR-0175-ve-tour-dao-va-quet-ve.md)
- Migration đã áp: không có
- Worker Version ID: d9b217a1-9f60-4633-8ddc-e68ae240b4e0
- Kiểm dữ liệu (audit-invariants --db remote): ĐẠT (3 cảnh báo có sẵn: R-VC-14 7 xe thiếu giấy tờ, R-ORD-9 1 đơn, R-PRC-PD-3 1 khu vực đón thiếu mức chung)
- Phiên bản: 3.42; cổng phiên bản trước và sau deploy: ĐẠT
- Thời gian: day-len 9 phút 04 giây; trien-khai 0 phút 43 giây; TỔNG 9 phút 47 giây
- Kiểm sau triển khai (GET công khai `/api/auth/config`, 24/11 ~08:00): `version` = 3.42.
- Chưa làm: câu đọc chỉ đọc của việc 15 (`node scripts/cau-doc-chia-phan-nha-cung-cap.mjs` in lệnh; hai cột `ca_1`, `ca_2` đều 0 ⇒ không đơn nào đổi tiền chia phần) CHƯA chạy trước triển khai — chủ chạy sau; khác 0 thì báo phiên kỹ thuật. Các việc treo của 3.40 vẫn còn nguyên (dưới).

## (Cũ) TRẠNG THÁI TRIỂN KHAI — Phiên bản 3.40 ĐÃ LÊN PRODUCTION (gồm 3.39 ADR-0223 việc 1: mã bản dùng thử demo.tourdao.vn, lệnh `len-demo` vào danh sách AI không tự chạy; và 3.40 ADR-0229 việc 10: giá mùa vụ theo % hoặc số tiền, theo nhóm/dịch vụ và khoảng ngày đi, áp sau khi người thứ hai duyệt, đại lý không hưởng hoa hồng trên phần tăng) — migration `0188`, `0189` — triển khai 2026-11-23 20:16 giờ Việt Nam

Ghi bởi phiên điều phối kế hoạch 16 việc, chép từ đầu ra `npm run trien-khai` trong ô Terminal của chủ. Bản trước: 3.38 (việc 11, bản sửa «Vé do ai phát», triển khai 17:53 23/11 do phiên việc 11 làm); 3.36–3.37 (việc 13 ảnh bàn giao, kèm việc 11 và 12) do phiên việc 13 triển khai chiều 23/11 (một lượt, giờ chính xác không ghi lại ở đây) — khối đầu ra của 3.36, 3.37, 3.38 không được chép vào sổ này, chỉ nằm ở tờ ghi chú chung của nhóm phiên.

- Ngày giờ: 2026-11-23 20:16 (giờ Việt Nam)
- Commit: 68c40f38f Gộp main lần ba vào Việc 10 (Giá mùa vụ): giữ cả hai bên
- Kiểm đủ bộ (GitHub): XANH lúc 2026-11-23T13:11:49Z (có đổi quy trình kiểm — xem lý do bên dưới)
- Lượt kiểm: https://github.com/luutuanvu1010/tourdaobooking/actions/runs/45180338043
- Đổi quy trình kiểm — lý do của chủ: Thêm quyết định ADR-0229 giá mùa vụ chủ đã duyệt 22/11 và dòng mục lục của nó (tệp điều khiển việc kiểm đổi: scripts/audit-checks.mjs; tệp điều khiển việc kiểm đổi: scripts/audit-thuong-mai.mjs) — chủ dán nhầm dòng lý do của câu hỏi sau vào câu này; thực chất hai tệp soát học thêm cột `seasonal_increase` và gọi chung hàm `coSoHoaHong` với máy chủ (ADR-0229 Đ10), không nới kiểm.
- Tệp luật đã đổi — lý do của chủ: Thêm quyết định ADR-0229 giá mùa vụ chủ đã duyệt 22/11 và dòng mục lục của nó (docs/adr/ADR-0229-gia-mua-vu.md; docs/adr/README.md)
- Lần nhập trước (3.39, việc 1) — tệp luật đã đổi, lý do của chủ: Thêm lệnh len-demo vào danh sách AI không được tự chạy, theo ADR-0223 bản dùng thử chủ đã duyệt 22/11 (.claude/hooks/guard-remote-lib.mjs; .claude/settings.json; docs/adr/ADR-0223-ban-dung-thu.md) — chỉ siết.
- Migration đã áp: 0188_gia_mua_vu.sql, 0189_chup_gia_mua_vu.sql
- Điểm khôi phục Time Travel trước khi áp: 00003213-00000002-0000512c-f71cbb8a364571f2df1d70bca5e866f5
- Worker Version ID: 7def0638-d16e-4f4d-a703-4b46b1794cf5
- Kiểm dữ liệu (audit-invariants --db remote): ĐẠT (3 cảnh báo)
- Phiên bản: 3.40; cổng phiên bản trước và sau deploy: ĐẠT
- Thời gian: day-len 7 phút 28 giây; trien-khai 0 phút 47 giây; TỔNG 8 phút 15 giây
- Kiểm sau triển khai (GET công khai `/api/auth/config`, 23/11 ~20:20): `version` = 3.40; chế độ bảo trì đang BẬT tới 10:00 25/11 (chủ bật).
- Chưa làm: chưa ai đặt mùa vụ nào; bản dùng thử demo.tourdao.vn CHƯA có tài nguyên Cloudflare (địa chỉ chưa phân giải, chủ tạo theo khối lệnh của việc 1 rồi chạy `npm run len-demo`); ảnh bàn giao (việc 13) còn tắt tới khi chính sách riêng tư có «Số năm giữ ảnh bàn giao» và khoá sao lưu phủ kho `tourdao-sales-anh-ban-giao`; «Trả lúc check-in» (việc 11) chưa đặt dấu cho dịch vụ nào.

## (Cũ) TRẠNG THÁI TRIỂN KHAI — Phiên bản 3.35 ĐÃ LÊN PRODUCTION (ADR-0231 việc 12: hotline trên vé Tour Đảo theo dịch vụ, sửa được cho từng lô) — migration `0185` — triển khai 2026-11-23 13:55 giờ Việt Nam

Bản trước trên production là 3.34 (việc 8 do phiên khác triển khai; dòng của các bản 3.31–3.34 nằm ở nhánh của các việc đó). Đầu ra `npm run trien-khai` (chép nguyên):

- Ngày giờ: 2026-11-23 13:55 (giờ Việt Nam)
- Commit: 6c5e59b48 Gộp main (việc 8, bản 3.34) vào nhánh Việc 12; nhật ký thay đổi thành 3.35
- Kiểm đủ bộ (GitHub): XANH lúc 2026-11-23T06:34:38Z
- Lượt kiểm: https://github.com/luutuanvu1010/tourdaobooking/actions/runs/45124208044
- Tệp luật đã đổi — lý do của chủ: Thêm ADR-0231 hotline trên vé Tour Đảo, chủ duyệt 22/11 (docs/adr/ADR-0231-hotline-tren-ve-tour-dao.md; docs/adr/README.md)
- Migration đã áp: 0185_hotline_tren_ve.sql
- Điểm khôi phục Time Travel trước khi áp: 000031e2-00000000-0000512c-bce61cc10db090b08e5e95c067b93371
- Worker Version ID: 47e05a22-5d73-49b6-9b27-4a825308d0f6
- Kiểm dữ liệu (audit-invariants --db remote): ĐẠT (3 cảnh báo, gồm R-PRC-PD-3 đã có từ trước)
- Phiên bản: 3.35; cổng phiên bản trước và sau deploy: ĐẠT
- Thời gian: day-len 7 phút 45 giây; trien-khai 0 phút 52 giây; TỔNG 8 phút 37 giây
- Kiểm sau triển khai (GET công khai, 23/11 ~14:00): route mới `/api/catalog/so-ho-tro` trả 401 khi chưa đăng nhập (có route, không phải 404); trang chủ 200.
- Chưa làm: chưa ai đặt hotline riêng cho dịch vụ nào trên bản chạy thật, chưa tạo lô vé thật có số riêng, chưa thử trên iPhone thật.

## (Cũ) TRẠNG THÁI TRIỂN KHAI — Phiên bản 3.30 ĐÃ LÊN PRODUCTION (ADR-0225 việc 5: form Đối tác bỏ ô đặt cọc; đơn đối tác xác nhận từ bản này chỉ thu hộ tiền mặt, không QR) — migration `0178`, `0179`, `0184` — triển khai 2026-11-23 08:57 giờ Việt Nam

Bản trước trên production là 3.26, nên lần này mang lên cùng lúc mọi thứ đã vào main sau 3.26: các mục nhật ký 3.27–3.29 (gồm việc 3 tìm đối tác theo số, việc 2 Trả sau ADR-0224) và phí đưa đón từ giá gốc Sheet (ADR-0218, migration 0178–0179). Đầu ra `npm run trien-khai` (chép nguyên):

- Ngày giờ: 2026-11-23 08:57 (giờ Việt Nam)
- Commit: 8257cad88 Gộp main (phí đón từ giá gốc Sheet, ADR-0218) vào nhánh việc 5
- Kiểm đủ bộ (GitHub): XANH lúc 2026-11-23T00:18:47Z
- Lượt kiểm: https://github.com/luutuanvu1010/tourdaobooking/actions/runs/45086820016
- Tệp luật đã đổi — lý do chủ gõ: «ly do doi tep la gi» (docs/adr/ADR-0225-don-doi-tac-khong-thu-ho-chuyen-khoan.md; docs/adr/README.md) — chữ chủ gõ vào ô lý do, ghi nguyên văn; ADR-0225 chủ duyệt 22/11/2026
- Migration đã áp: 0178_phi_don_gia_goc.sql, 0179_phi_don_nguon_tinh.sql, 0184_don_doi_tac_chi_tien_mat.sql
- Điểm khôi phục Time Travel trước khi áp: 000031ae-00000000-0000512c-9a8b328ee2fcb876938851a5d4612a7e
- Worker Version ID: ac26f7df-e97e-46b2-b92c-f7810b54db1f
- Kiểm dữ liệu (audit-invariants --db remote): ĐẠT (3 cảnh báo)
- Phiên bản: 3.30; cổng phiên bản trước và sau deploy: ĐẠT
- Thời gian: day-len 12 phút 34 giây; trien-khai 0 phút 46 giây; TỔNG 13 phút 20 giây (vượt mục tiêu khoảng 10 phút của ADR-0179 Đ1.1, không chặn)
- Chưa làm: chưa ai thử trên iPhone thật; công tắc «Khách của đối tác trả cho Công ty» để Bật, chưa kiểm trên bản chạy thật.

## (Cũ) TRẠNG THÁI TRIỂN KHAI — Phiên bản 3.22 ĐÃ LÊN PRODUCTION (ADR-0222 khung gốc giao diện: bốn màn mẫu Đơn hàng, Chi tiết đơn, Sửa xe, Địa điểm dựng lại theo một khung chung; bảng và khối đổi bố cục theo chỗ trống thật của vùng nội dung) — không migration — triển khai 2026-11-21 13:42 giờ Việt Nam

Ghi BÙ lúc khoảng 14:35 cùng ngày bởi phiên điều phối, KHÔNG phải từ đầu ra `npm run trien-khai`: phiên thi công khung gốc được lưu trữ ngay sau khi chủ triển khai, trước khi kịp ghi sổ. Các dòng dưới lấy từ nguồn đọc lại được (bản ghi lượt kiểm ở `.git/tourdao-kiem/`, `wrangler deployments list`, `git reflog main`, GET công khai); dòng nào không dựng lại được thì ghi rõ.

Khối dựng lại:
- Ngày giờ: 2026-11-21 13:42 (giờ Việt Nam) — theo `wrangler deployments list` (Created 2026-11-21T06:42:36Z)
- Commit: a806786d5 Nhật ký thay đổi: mục số tạm 3.22 cho khung gốc giao diện — `main` đứng ở mã này từ 13:32 tới 14:06 (`git reflog main`)
- Kiểm đủ bộ (GitHub): XANH lúc 2026-11-21T06:39:27Z (có đổi quy trình kiểm: `scripts/release-lib.mjs`, `scripts/sinh-so-do-trang.mjs`; có đổi luật: ADR-0222 và mục lục ADR — lý do ghi trong bản ghi lượt kiểm: «doi quy trinh kiem tra»)
- Lượt kiểm: https://github.com/luutuanvu1010/tourdaobooking/actions/runs/44876031961
- Migration đã áp: không có
- Worker Version ID: 12fa9115-629b-4b12-a2d9-700c36171d25
- Kiểm dữ liệu (audit-invariants --db remote): KHÔNG GHI LẠI ĐƯỢC — đầu ra lệnh triển khai của chủ không được chép lại. Bản này không có migration.
- Phiên bản: 3.22 (cổng sau deploy: đọc lại lúc 14:22, production trả 3.22, bằng mục đầu nhật ký thay đổi; kết quả cổng trước deploy không ghi lại được)
- Thời gian: day-len 7 phút 20 giây; trien-khai không ghi lại được
- Sau triển khai (đọc lại khoảng 14:20–14:30): GET công khai `/api/auth/config` trả phiên bản 3.22; `/app.css` trùng sha256 với `public/app.css` của `main` (đầu `87819ca5b3e96d50`) và có bộ chọn `data-khung-goc`; trang `/orders` có `<body data-khung-goc="danh-sach">`. Lúc 14:06 `main` nhận thêm lệnh đo khung gốc trong lượt kiểm GitHub (`b2b18f094`): chỉ tệp kiểm, kịch bản và tài liệu, không tệp nào thuộc phần chạy thật, nên không cần triển khai lại. Lần chạy `trien-khai` thứ hai của chủ lúc khoảng 14:20 đứng ở cổng phiên bản (3.22 không mới hơn 3.22); phiên điều phối khuyên gõ `k`. Chưa thử trên iPhone, iPad thật; theo sổ việc của phiên thi công, trình duyệt chưa hỗ trợ bố cục theo vùng chứa thì đứng ở bố cục hẹp nhất và chưa thử iPhone đời cũ.

## (Cũ) TRẠNG THÁI TRIỂN KHAI — Phiên bản 3.21 ĐÃ LÊN PRODUCTION (ADR-0221: công tắc «Đối tác không nhập nơi đón» ở trang Tôi của Toàn quyền; khi bật, đối tác chọn Đón là xong, văn phòng điền nơi đón ở bảng «Còn vé»; đơn còn thiếu nơi đón không xác nhận được) — migration `0181` — triển khai 2026-11-21 13:09 giờ Việt Nam

Ghi từ đầu ra `npm run trien-khai` do chủ chạy. Phát hành trước diễn tập khôi phục theo lời chủ (khoá `xay_tren_cho_phep_adr_0221` ở `docs/quyen-hoan.json`). Công tắc gieo **Tắt**: hành vi như 3.20 tới khi Toàn quyền bật ở trang Tôi.

Đường tới bản chính không thẳng, ghi lại để người sau hiểu: lần nhập của nhánh sửa hai lỗi bố cục (`933f39ad6`) đẩy `main` theo tên trong lúc lần nhập của nhánh này đang chờ GitHub kiểm, nên `4bf8ca389` lên GitHub khi lượt kiểm của nó ĐỎ (run 44870246119, e2e `nhap-tay-va-gia-doi-tac`: kịch bản dựng lượt đón chỉ có giờ, cổng ADR-0221 chặn đúng luật). Sửa kịch bản ở `39f26d9b6`; lần nhập sau phải chọn `x` vì `origin/main` không có lượt kiểm xanh để so số bài. Kẽ hở của `day-len` do phiên sửa hai lỗi bố cục đề xuất vá riêng.

Khối máy in ra:
- Ngày giờ: 2026-11-21 13:09 (giờ Việt Nam)
- Commit: 39f26d9b6 e2e nhap-tay-va-gia-doi-tac: đơn nháp cũ dựng với nơi đón thật (ADR-0221 Đ3)
- Kiểm đủ bộ (GitHub): XANH lúc 2026-11-21T05:55:37Z (có đổi quy trình kiểm — lý do của chủ: «ban chinh hien tai bi day nham chua co luot kiem xanh de so»)
- Lượt kiểm: https://github.com/luutuanvu1010/tourdaobooking/actions/runs/44872568577
- Migration đã áp: 0181_cong_tac_noi_don_doi_tac.sql
- Điểm khôi phục Time Travel trước khi áp: 0000302c-00000000-0000512a-fd7a934fec3a6da31d46cb681e8d9748
- Worker Version ID: 38b21175-c238-431a-a33d-1f53f47bbd5f
- Kiểm dữ liệu (audit-invariants --db remote): ĐẠT, 3 cảnh báo có sẵn từ 3.20 (R-VC-14, R-ORD-9, R-PRC-PD-3); R-ORD-12 (nơi đón tạm ở đơn đã xác nhận) đạt.
- Phiên bản: 3.21 (cổng trước deploy ĐẠT, cổng sau deploy ĐẠT)
- Thời gian: day-len 0 phút 09 giây (dùng lại lượt kiểm đã xanh); trien-khai 1 phút 01 giây; tổng 1 phút 10 giây
- Sau triển khai: GET công khai `/api/auth/config` trả phiên bản 3.21; `/js/account.js` có mã công tắc; route `/api/cai-dat/noi-don-doi-tac` trả 401 khi chưa đăng nhập (route có thật). Chủ chạy `trien-khai` lần hai, dừng ở cổng phiên bản (3.21 không mới hơn 3.21) — không deploy thêm. Chưa bật công tắc, chưa thử trên iPhone thật.

## (Cũ) TRẠNG THÁI TRIỂN KHAI — Phiên bản 3.20 ĐÃ LÊN PRODUCTION (sửa hai lỗi bố cục làm hỏng việc: cột tên khách ở Đơn hàng bị bóp khi cửa sổ cỡ vừa; nút lưu bị giấu ở Chính sách điều phối trên điện thoại; kèm lỗi Toàn quyền lưu chính sách lần hai trên cùng trang không được lưu) — không migration — triển khai 2026-11-21 11:36 giờ Việt Nam

Ghi từ đầu ra `npm run trien-khai` do chủ chạy. Bằng chứng đo và các điểm ghi nhận thêm: `docs/evidence/2026-11-21-sua-hai-loi-bo-cuc/README.md`. Lần nhập này mang theo hồ sơ phân tích bố cục 21/11 (`docs/superpowers/specs/2026-11-21-khung-goc-giao-dien/`): chỉ là tài liệu, không đổi mã chạy thật.

Khối máy in ra:
- Ngày giờ: 2026-11-21 11:36 (giờ Việt Nam)
- Commit: c23447ce9 Khoảng chừa thanh trên: giữ nguyên luật #error, viết phần thêm thành luật riêng
- Kiểm đủ bộ (GitHub): XANH lúc 2026-11-21T04:28:57Z
- Lượt kiểm: https://github.com/luutuanvu1010/tourdaobooking/actions/runs/44865823939
- Migration đã áp: không có
- Worker Version ID: fccf29ef-107c-4baa-87ca-1b54a45288ea
- Kiểm dữ liệu (audit-invariants --db remote): ĐẠT, 3 cảnh báo. Hai cảnh báo có sẵn: R-VC-14 (7 xe thiếu giấy tờ là điều kiện xuất bến), R-ORD-9 (1 đơn có danh sách tên nhiều hơn số khách). Cảnh báo thứ ba là R-PRC-PD-3: 1 khu vực đón đang bật chưa có mức chung đi chung còn hiệu lực hôm nay trong khi phí đưa đón đã bật; đơn có đón ở khu vực đó không xác nhận được tới khi Quản trị thêm mức chung ở màn Phí đưa đón (màn đó tự nêu khu vực thiếu). Bản 3.20 không đổi dữ liệu và không chạm phí đưa đón, nên cảnh báo này không do bản 3.20. Lúc ghi chưa rõ khu vực nào và có từ khi nào: mục 3.15 là mục gần nhất nêu tên cảnh báo, khi đó mới có hai.
- Phiên bản: 3.20 (cổng trước deploy ĐẠT, cổng sau deploy ĐẠT)
- Thời gian: day-len 6 phút 31 giây; trien-khai 0 phút 41 giây; tổng 7 phút 12 giây
- Sau triển khai: GET công khai `/api/auth/config` trả phiên bản 3.20; thấy mã mới ở `/app.css` (luật `@container don-bang`, luật `#cs-bottom { z-index … }`), ở trang `/orders` (khối `don-bang`) và ở trang `/chinh-sach-dieu-phoi` (thanh `#cs-bottom` đứng trước thẻ `#hm-the`). Chưa thử trên iPhone thật; chủ chưa bấm thử trên bản chạy thật.

## (Cũ) TRẠNG THÁI TRIỂN KHAI — Phiên bản 3.19 ĐÃ LÊN PRODUCTION (ADR-0220: ngừng bán dịch vụ hoặc nhóm theo khoảng ngày khởi hành; tối ưu giao diện Tạo đơn và ảnh xác nhận đơn; sửa giao diện theo bốn ý của chủ: Tạo đơn và Chi tiết đơn của Đối tác, đổi tên «Nhập khoản thu» và «Thanh toán đơn này cho công ty Tour Đảo», lọc Kho vé) — migration `0180` — triển khai 2026-11-20 21:32 giờ Việt Nam

Ghi từ đầu ra `npm run trien-khai` do chủ chạy. Đặc tả của đợt sửa giao diện: `docs/superpowers/specs/2026-11-20-sua-giao-dien-bon-y-cua-chu.md` (có kết quả kiểm độc lập ở mục 6b). Migration `0180` thuộc việc ngừng bán theo ngày (nhánh khác, đã ở bản chính từ trước).

Khối máy in ra:
- Ngày giờ: 2026-11-20 21:32 (giờ Việt Nam)
- Commit: 917c05b75 H2: không giấu nơi trả đối tác tự gõ; ghi kết quả kiểm độc lập vào đặc tả
- Kiểm đủ bộ (GitHub): XANH lúc 2026-11-20T13:50:52Z
- Lượt kiểm: https://github.com/luutuanvu1010/tourdaobooking/actions/runs/44747016379
- Migration đã áp: 0180_ngung_ban_theo_ngay.sql
- Điểm khôi phục Time Travel trước khi áp: 00002f87-00000004-00005129-8d89e6cabe1af8acef320e0e4c32425c
- Worker Version ID: d54f860a-d408-4f53-ba43-50b1c04c9bf3
- Kiểm dữ liệu (audit-invariants --db remote): ĐẠT
- Phiên bản: 3.19 (cổng trước deploy ĐẠT, cổng sau deploy ĐẠT)
- Thời gian: day-len 6 phút 35 giây; trien-khai 0 phút 47 giây
- Sau triển khai: GET công khai thấy mã mới ở `/js/order.js`, `/js/order-form.js`, `/js/ve-kho.js`, `/app.css`. Chưa thử trên iPhone thật; chủ chưa bấm thử trên bản chạy thật.

## (Cũ) TRẠNG THÁI TRIỂN KHAI — Phiên bản 3.18 ĐÃ LÊN PRODUCTION (ADR-0219: Quản lý bán hàng xác minh phiếu đăng ký đối tác; Quản trị, Nhân sự hoặc Toàn quyền duyệt mở tài khoản; hàng chờ sang trang riêng «Phiếu đăng ký đối tác»; nút Duyệt khoá khi người mở là người xác minh) — không migration — triển khai 2026-11-18 17:48 giờ Việt Nam

Ghi từ đầu ra `npm run trien-khai` do chủ chạy. Bản 3.16 và 3.17 (số sê-ri vé, ADR-0217) đã lên trước, ghi ở nhánh khác. Nhật ký thi công: `docs/superpowers/specs/2026-11-18-adr-0219-nguoi-xac-minh-nguoi-duyet/THI-CONG.md`.

Khối máy in ra:
- Ngày giờ: 2026-11-18 17:48 (giờ Việt Nam)
- Commit: 33b0c5388 ADR-0219: sửa sau lượt kiểm độc lập (đạt có điều kiện)
- Kiểm đủ bộ (GitHub): XANH lúc 2026-11-18T10:44:38Z
- Lượt kiểm: https://github.com/luutuanvu1010/tourdaobooking/actions/runs/44287120062
- Tệp luật đã đổi — lý do của chủ: da xong roi nhe (docs/adr/ADR-0219-doi-nguoi-xac-minh-va-nguoi-duyet-phieu-dang-ky.md; docs/adr/README.md)
- Migration đã áp: không có
- Worker Version ID: 241cb67a-b507-40b2-b06b-5372cede3110
- Kiểm dữ liệu (audit-invariants --db remote): ĐẠT, 3 cảnh báo
- Phiên bản: 3.18 (cổng trước deploy ĐẠT, cổng sau deploy ĐẠT)
- Điều kiện vận hành: cần ít nhất một tài khoản Quản lý bán hàng (kèm mã Bán hàng) để phiếu không kẹt ở bước xác minh; Toàn quyền làm thay được. Chưa thử iPhone thật.

## (Cũ) TRẠNG THÁI TRIỂN KHAI — Phiên bản 3.15 ĐÃ LÊN PRODUCTION (Đăng ký đợt 2, ADR-0212 và ADR-0213: phiếu đăng ký có phần tổ chức; người quản lý tổ chức, tư cách khi lập đơn, Công ty lữ hành; mời thành viên, mã vào tổ chức, chế độ thành viên, thành viên gửi người quản lý xác nhận) — migration `0174`, `0175`, `0176` — triển khai 2026-11-17 14:07 giờ Việt Nam

Ghi từ đầu ra `npm run trien-khai` do chủ chạy. Gộp luôn 3.14 (sửa chữ màn Phí đưa đón) vì `main` mang số đó khi gộp. Runbook của lần này ở khối «ĐÃ TRIỂN KHAI 2026-11-17: Đăng ký đợt 2» bên dưới; các điều kiện trước cho chủ (chưa tích «Thu thông tin tổ chức» khi chưa có chính sách riêng tư đã luật sư soát, soát tổ chức đang dùng để giao người quản lý) vẫn còn hiệu lực.

Khối máy in ra:
- Ngày giờ: 2026-11-17 14:07 (giờ Việt Nam)
- Commit: ccc0f3cfd
- Kiểm đủ bộ (GitHub): XANH lúc 2026-11-17T06:42:42Z (có đổi quy trình kiểm)
- Lượt kiểm: https://github.com/luutuanvu1010/tourdaobooking/actions/runs/44032350497
- Đổi quy trình kiểm và tệp luật — lý do của chủ: ADR-0212 va ADR-0213 chu duyet 16/11, dong tro ADR cu, bang kich ban Chrome dot 2
- Migration đã áp: 0174_dang_ky_to_chuc, 0175_dang_ky_quan_ly_to_chuc, 0176_to_chuc_thanh_vien
- Điểm khôi phục Time Travel trước khi áp: 00002d3b-00000004-00005126-e4ee9a1a9ca29dabb25656e7de1553f0
- Worker Version ID: b83994f4-f2b3-4fc3-99d3-51fd7a60da01
- Kiểm dữ liệu (audit-invariants --db remote): ĐẠT, 2 cảnh báo có sẵn (R-VC-14: 7 xe thiếu giấy tờ xuất bến; R-ORD-9: 1 đơn)
- Phiên bản: 3.15 (cổng trước deploy ĐẠT, cổng sau deploy ĐẠT)
- Chưa thử iPhone thật. Việc sau nghiệm thu: sửa dòng báo ở trang đăng ký, khoá hành vi nháp của người quản lý cũ bằng bài, thêm bất biến cho dòng chờ người quản lý.

## (Cũ) TRẠNG THÁI TRIỂN KHAI — Phiên bản 3.13 ĐÃ LÊN PRODUCTION (phí đưa đón do văn phòng chọn trên từng lượt đón: Miễn phí, 5.000–100.000 đ, Số khác ≤ 5.000.000 đ; chưa chọn thì không xác nhận được; Đối tác không chọn, văn phòng chọn ở bảng Còn vé — ADR-0214) — migration `0173` — triển khai 2026-11-17 10:22 giờ Việt Nam

Ghi từ đầu ra `npm run trien-khai` do chủ chạy (đọc ở ô Terminal của phiên). **Phí đưa đón vẫn chưa thu đồng nào**: ô chọn phí chỉ hiện khi Quản trị đặt «ngày bắt đầu áp» trên màn Phí đưa đón. Bảng phí theo khu vực để nguyên nhưng không còn tính tiền cho đơn. Trạng thái 3.11, 3.12 do nhánh khác ghi.

Khối máy in ra:
- Ngày giờ: 2026-11-17 10:22 (giờ Việt Nam)
- Commit: 969606aac day-len: đọc lượt kiểm lỗi thoáng qua thì chờ một nhịp rồi hỏi lại (gồm lần gộp phí đưa đón 1b5e32c73)
- Kiểm đủ bộ (GitHub): XANH lúc 2026-11-17T00:40:48Z (có đổi quy trình kiểm)
- Lượt kiểm: https://github.com/luutuanvu1010/tourdaobooking/actions/runs/43988744231
- Đổi quy trình kiểm — lý do của chủ: hoi lai khi GitHub loi thoang qua, khong doi cach kiem (`scripts/release-lib.mjs`); lần nhập phí đưa đón trước đó đổi `scripts/audit-checks.mjs` (bất biến R-ORD-PD-1 nhận dòng phí CHON) và tệp luật ADR-0214 + mục lục ADR
- Migration đã áp: 0173_phi_don_chon.sql
- Điểm khôi phục Time Travel trước khi áp: 00002d1a-00000000-00005126-5f8d69c393f76c39c295e9e586d9792d
- Worker Version ID: ae40727d-797b-4b76-8921-5018031444c6
- Kiểm dữ liệu (audit-invariants --db remote): ĐẠT, 2 cảnh báo
- Phiên bản: 3.13 (cổng trước deploy ĐẠT, cổng sau deploy ĐẠT)
- Thời gian: TỔNG 7 phút 17 giây (day-len 6 phút 23 giây; trien-khai 0 phút 54 giây)
- Chưa thử iPhone thật. Kế tiếp: Quản trị đặt «ngày bắt đầu áp» khi muốn bắt đầu thu phí; chủ chọn tên chính thức cho «Chưa chọn» và nhóm câu báo phí đưa đón trong bảng tham chiếu.

## (Cũ) TRẠNG THÁI TRIỂN KHAI — Phiên bản 3.10 ĐÃ LÊN PRODUCTION (câu báo trần giảm giá đổi thành «Giảm giá không được vượt quá tiền dịch vụ.»; thêm dòng kịch bản Chrome cho phí đưa đón vào `web/CLAUDE.md` — chủ chốt câu chờ 2 và 3 của Đợt C) — không migration — triển khai 2026-11-16 06:53 giờ Việt Nam

Ghi từ đầu ra `npm run trien-khai` do chủ chạy (đọc ở ô Terminal của phiên). Chỉ đổi chữ, không đổi dữ liệu. **Phí đưa đón vẫn chưa thu đồng nào** tới khi Quản trị đặt «ngày bắt đầu áp» (Đợt D).

Khối máy in ra:
- Ngày giờ: 2026-11-16 06:53 (giờ Việt Nam)
- Commit: aceda8584 web/CLAUDE.md: thêm dòng kịch bản Chrome cho phí đưa đón trên đơn và màn Phí đưa đón; nhật ký ghi bốn câu chủ chốt
- Kiểm đủ bộ (GitHub): XANH lúc 2026-11-15T15:12:48Z
- Lượt kiểm: https://github.com/luutuanvu1010/tourdaobooking/actions/runs/43727701522
- Tệp luật đã đổi — lý do của chủ: Chủ duyệt thêm dòng kịch bản kiểm Chrome cho phí đưa đón trên đơn và màn Phí đưa đón (web/CLAUDE.md)
- Migration đã áp: không có
- Worker Version ID: 72edb728-19aa-4d2c-8852-a19a0b9eacb1
- Kiểm dữ liệu (audit-invariants --db remote): ĐẠT, 2 cảnh báo có sẵn (R-VC-14 xe thiếu giấy tờ điều kiện xuất bến — 7; R-ORD-9 danh sách có tên nhiều hơn số khách — 1).
- Phiên bản: 3.10 (cổng trước deploy ĐẠT, cổng sau deploy ĐẠT)
- Thời gian: TỔNG 10 phút 37 giây (day-len 9 phút 55 giây, trong đó chờ GitHub kiểm 9 phút 49 giây; trien-khai 0 phút 42 giây) — vượt mục tiêu khoảng 10 phút của ADR-0179 Đ1.1 (máy cảnh báo, không chặn; phần lớn là chờ GitHub kiểm).
- Lúc triển khai, chế độ bảo trì ĐANG BẬT (dự kiến tới 2026-11-16 13:34 giờ Việt Nam). Chưa thử iPhone thật.
- Kế tiếp: Đợt D — Quản trị đặt đủ mức chung mỗi khu vực rồi «ngày bắt đầu áp».

## (Cũ) TRẠNG THÁI TRIỂN KHAI — Phiên bản 3.9 ĐÃ LÊN PRODUCTION (Phí đưa đón Đợt C: đơn có lượt đón tự có dòng «Phí đưa đón» do máy tính, chụp lúc xác nhận, thiếu mức thì không xác nhận được; phí vào công nợ đại lý và biên nhận ở phần Tour Đảo, không hoa hồng, không bị giảm giá của đơn trừ — ADR-0147 Đ3, ADR-0203 ĐB2–ĐB3) — migration `0169` — triển khai 2026-11-15 21:44 giờ Việt Nam

Ghi từ đầu ra `npm run trien-khai` do chủ chạy (đọc ở ô Terminal của phiên). **Phí chưa thu đồng nào**: chỉ chạy khi Quản trị đặt «ngày bắt đầu áp» trên màn Phí đưa đón (Đợt D). Nhật ký thi công: `docs/superpowers/plans/2026-11-15-phi-don-dot-c-thi-cong-nhat-ky.md`.

Khối máy in ra:
- Ngày giờ: 2026-11-15 21:44 (giờ Việt Nam)
- Commit: 58d39e904 Sổ hàng rào và nhật ký Đợt C: lần quan sát thứ năm (cổng thiếu phí) và e2e đủ bộ trên bản cuối
- Kiểm đủ bộ (GitHub): XANH lúc 2026-11-15T14:00:55Z (có đổi quy trình kiểm)
- Lượt kiểm: https://github.com/luutuanvu1010/tourdaobooking/actions/runs/43721284671
- Đổi quy trình kiểm — lý do của chủ: «hoan thanh» (`scripts/audit-checks.mjs`, `scripts/audit-thuong-mai.mjs`, `scripts/thoi-gian-test.json`, `tests/e2e/danh-sach.mjs`, `tests/e2e/thoi-gian.json`)
- Migration đã áp: 0169_phi_don_tren_don.sql
- Điểm khôi phục Time Travel trước khi áp: 00002bf5-00000000-00005124-64576162caf4864c102ff6e712c4205e
- Worker Version ID: 3378f825-4495-405d-8d13-c5a5aee7ff8a
- Kiểm dữ liệu (audit-invariants --db remote): ĐẠT, 2 cảnh báo. Luật mới R-ORD-PD-1, R-PRC-PD-3 đạt.
- Phiên bản: 3.9 (cổng trước deploy ĐẠT, cổng sau deploy ĐẠT)
- Thời gian: TỔNG 9 phút 54 giây (day-len 8 phút 52 giây, trong đó chờ GitHub kiểm 8 phút 45 giây; trien-khai 1 phút 02 giây)
- Chủ chốt bốn câu chờ của Đợt C (15/11, «ok theo khuyến nghị»): giảm sau khi giao giữ như hiện nay; đổi câu trần giảm giá thành «Giảm giá không được vượt quá tiền dịch vụ.» (bản sau); thêm dòng kịch bản Chrome vào `web/CLAUDE.md`; dòng «Tính khi lưu» của biểu mẫu giữ nguyên, Quản trị đặt ngày áp sớm.
- Kế tiếp: Đợt D — Quản trị đặt đủ mức chung mỗi khu vực rồi «ngày bắt đầu áp».

## (Cũ) TRẠNG THÁI TRIỂN KHAI — Phiên bản 3.8 ĐÃ LÊN PRODUCTION (Đợt 1 sau kiểm toán 14/11: ADR-0204 mã giao dịch bắt buộc khi Kế toán xác nhận khoản nộp đại lý, dòng sổ của khoản nộp đã xác nhận không huỷ lẻ; ADR-0205 nháp lưu giá danh mục cũ — chặn Đối tác, Thực tập khi xác nhận, nhân viên chỉ được nhắc; dời ngày đi cân lại vé; dòng Sheet gõ sai giữ dịch vụ, cảnh báo đỏ ở Danh mục) — migration `0166` — triển khai 2026-11-15 12:02 giờ Việt Nam

Ghi từ đầu ra `npm run trien-khai` do chủ chạy (đọc ở ô Terminal của phiên). Các bản 3.1–3.7 do phiên khác triển khai; trạng thái của chúng ghi ở nhánh của phiên đó (chưa có trên dòng này khi ghi).

Khối máy in ra:
- Ngày giờ: 2026-11-15 12:02 (giờ Việt Nam)
- Commit: f68ec4c11 Nhập origin/main 266ecb465 (Bước 2–3 cách làm một người, ADR-0211 đề xuất) vào nhánh Đợt 1 sau kiểm toán
- Kiểm đủ bộ (GitHub): XANH lúc 2026-11-15T04:57:22Z (có đổi quy trình kiểm)
- Lượt kiểm: https://github.com/luutuanvu1010/tourdaobooking/actions/runs/43678451777
- Đổi quy trình kiểm — lý do của chủ: «hoan tat» (`scripts/audit-checks.mjs`, `scripts/thoi-gian-test.json`)
- Tệp luật đã đổi — lý do của chủ: «hoan tat roi» (ADR-0204, ADR-0205, `docs/adr/README.md`)
- Migration đã áp: 0166_ma_giao_dich_khoan_nop.sql
- Điểm khôi phục Time Travel trước khi áp: 00002bbd-00000004-00005124-d7d23e2d2738d1a8fba3230a4a973e51
- Worker Version ID: 0938a9c2-2d0c-43ca-9126-5f023b9304a4
- Kiểm dữ liệu (audit-invariants --db remote): ĐẠT (2 cảnh báo có sẵn: R-VC-14 xe thiếu giấy tờ điều kiện xuất bến — 7; R-ORD-9 danh sách có tên nhiều hơn số khách — 1). Hai luật mới R-BIL-NP1, R-BIL-NP2 đạt.
- Phiên bản: 3.8 (cổng trước deploy ĐẠT, cổng sau deploy ĐẠT)
- Thời gian: TỔNG 9 phút 18 giây (day-len 7 phút 57 giây, trong đó chờ GitHub kiểm 7 phút 52 giây; trien-khai 1 phút 21 giây)
- Kiểm lại sau triển khai (AI, chỉ đọc): `node scripts/kiem-phien-ban.mjs --sau-deploy` ĐẠT — production chạy 3.8. Lúc kiểm, chế độ bảo trì ĐANG BẬT (tới 2026-11-16 13:34 giờ Việt Nam). Chưa thử iPhone thật.
- Kế tiếp: Đợt 2 của kế hoạch kiểm toán (diễn tập khôi phục, xuất dữ liệu ra ngoài Cloudflare, soát tiền hằng ngày) — phải xong trước hạn sổ HC-5.19 31/12; HC-4.2 hạn 30/11.

## (Cũ) TRẠNG THÁI TRIỂN KHAI — Phiên bản 3.0 ĐÃ LÊN PRODUCTION (ADR-0202: nội dung màn bảo trì do Toàn quyền tự sửa ở trang Tôi › Chế độ bảo trì — SĐT hỗ trợ, Zalo, website, chữ, công tắc ẩn/hiện; gồm luôn 2.99 chi tiết dịch vụ ADR-0201) — migration `0162` — triển khai 2026-11-13 21:42 giờ Việt Nam

Ghi từ đầu ra `npm run trien-khai` do chủ chạy (đọc ở ô Terminal của phiên). Bản 2.98 (màn bảo trì 2a) và 2.99 (chi tiết dịch vụ, migration 0160, kho R2 `tourdao-sales-anh-dich-vu`) lên trước đó trong ngày từ hai lần triển khai khác; hồ sơ này không có khối máy của hai lần đó.

Khối máy in ra:
- Ngày giờ: 2026-11-13 21:42 (giờ Việt Nam)
- Commit: 567e3df5f Merge remote-tracking branch 'origin/main' into claude/redesign-maintenance-screen-325ff8
- Kiểm đủ bộ (GitHub): XANH lúc 2026-11-13T14:40:03Z
- Lượt kiểm: https://github.com/luutuanvu1010/tourdaobooking/actions/runs/43443247541
- Migration đã áp: 0162_noi_dung_bao_tri.sql
- Điểm khôi phục Time Travel trước khi áp: 00002a5b-00000000-00005122-7e77b3819c8f73750032b530e27a7e43
- Worker Version ID: 58cf0eca-1e04-4de8-b182-ff73607919e3
- Kiểm dữ liệu (audit-invariants --db remote): ĐẠT (2 cảnh báo)
- Phiên bản: 3.0 (cổng trước deploy ĐẠT, cổng sau deploy ĐẠT)
- Thời gian: TỔNG 11 phút 26 giây (day-len 10 phút 35 giây, trong đó chờ GitHub kiểm 10 phút 27 giây; trien-khai 51 giây) — vượt mục tiêu ~10 phút của ADR-0179 Đ1.1 (cảnh báo, không chặn).
- Kiểm lại sau triển khai (AI, chỉ đọc): `GET /api/auth/config` trả `version` 3.0 và nội dung màn bảo trì chủ đã lưu (SĐT hỗ trợ mới). Lúc kiểm, chế độ bảo trì ĐANG BẬT tới 2026-11-16 13:34 giờ VN (chủ bật). Máy đã mở Nền tảng trước khi triển khai chạy bản cũ trong bộ nhớ đệm ở lần mở đầu (thấy «V2.30» và số cũ), tải lại một lần là bản 3.0.

## (Cũ) TRẠNG THÁI TRIỂN KHAI — Phiên bản 2.97 ĐÃ LÊN PRODUCTION (ADR-0182 phần B: đại lý bấm «Đã chuyển tiền» trên Phiếu công nợ với Tour Đảo kèm ảnh biên lai, Kế toán xác nhận / từ chối có lý do; đơn trả ngay của đối tác mở vé khi Tour Đảo đã nhận đủ giá đại lý; sửa hoa hồng sau «Khách đã trả đủ» làm đổi công nợ) — migration `0159` — triển khai 2026-11-13 10:37 giờ Việt Nam

Ghi từ đầu ra `npm run trien-khai` do chủ chạy. Chủ duyệt phần B 13/11 «Duyệt, phát hành ngay» — KHÔNG chờ diễn tập khôi phục; xây trên `TNV-G1`, `HC-5.19` (khoá `xay_tren_cho_phep_adr_0182_b`, `docs/quyen-hoan.json`). Ảnh biên lai khoản nộp dùng chung kho R2 `tourdao-sales-bien-lai` (tiền tố khoá riêng), không kho mới. Lần nhập đầu dừng ở bước ghi bản ghi kiểm vì Xcode vừa cập nhật khoá lệnh `git`; chủ đồng ý điều khoản Xcode rồi chạy lại là qua. Chưa thử iPhone thật. Nhật ký thi công: `docs/superpowers/plans/2026-11-13-adr-0182-phan-b-thi-cong-nhat-ky.md`.

Bản 2.95 (ADR-0198) và 2.96 (ADR-0182 phần A) đã lên cùng một lần trước đó — `wrangler deployments list`: bản `78d20407-dafc-4d4d-94ed-23c52113559f`, 2026-11-13 05:12 giờ Việt Nam — nhưng hồ sơ này chưa có khối máy của lần đó (không có trong đầu ra lần này).

Khối máy in ra:
- Ngày giờ: 2026-11-13 10:37 (giờ Việt Nam)
- Commit: 1c3d07aa4 ADR-0182 phần B: nhật ký thi công ghi lượt npm test đủ bộ xanh
- Kiểm đủ bộ (GitHub): XANH lúc 2026-11-13T02:58:01Z (có đổi quy trình kiểm — xem lý do bên dưới)
- Lượt kiểm: https://github.com/luutuanvu1010/tourdaobooking/actions/runs/43353723150
- Đổi quy trình kiểm — lý do của chủ: hoan thanh (tệp điều khiển việc kiểm đổi: scripts/audit-checks.mjs; tệp điều khiển việc kiểm đổi: tests/e2e/danh-sach.mjs)
- Migration đã áp: 0159_khoan_nop_dai_ly.sql
- Điểm khôi phục Time Travel trước khi áp: 000029ff-00000000-00005122-552dd20e9e82c1824e113b7b27ac71f4
- Worker Version ID: a4907bb9-145a-46a8-8111-83cf83724d2c
- Kiểm dữ liệu (audit-invariants --db remote): ĐẠT (2 cảnh báo có sẵn: R-VC-14, R-ORD-9)
- Phiên bản: 2.97 (cổng trước deploy ĐẠT, cổng sau deploy ĐẠT)
- Thời gian (không tính lúc chờ chủ trả lời): TỔNG 1 phút 06 giây (day-len 18 giây, trien-khai 48 giây)
- Kiểm lại sau triển khai (AI, chỉ đọc): `GET /api/auth/config` trả `version` 2.97; `GET /api/ledger/khoan-nop-cho` trả 401 khi chưa đăng nhập (route có mặt); `wrangler d1 migrations list --remote` «No migrations to apply»; `wrangler deployments list` bản a4907bb9 nhận 100%.

## (Cũ) TRẠNG THÁI TRIỂN KHAI — Phiên bản 2.94 ĐÃ LÊN PRODUCTION (Đợt 6A: ADR-0196 ảnh biên lai bắt buộc khi Đối tác ghi khoản thu «Công ty thu, chuyển khoản»; Kế toán, Toàn quyền, Đối tác chính chủ xem được; chỉ Toàn quyền gỡ, có lý do — kèm 2.93 ô tích «Nút thanh dưới» 44px) — migration `0158` — kho R2 `tourdao-sales-bien-lai` — triển khai 2026-11-12 12:42 giờ Việt Nam

Ghi từ đầu ra `npm run trien-khai` do chủ chạy. Chủ cho phát hành TRƯỚC buổi diễn tập khôi phục (nguyên văn «Diễn tập sau cùng,»), ghi ở khoá `xay_tren_cho_phep_adr_0196` (`docs/quyen-hoan.json`). Hai kho R2 (production và bản Development) chủ tạo 12/11. Chưa thử iPhone thật (ảnh HEIC), chưa có nút gỡ ảnh trên giao diện (BACKLOG §70). Bản 2.93 chưa từng triển khai riêng — lên cùng lần này.

Khối máy in ra:
- Ngày giờ: 2026-11-12 12:42 (giờ Việt Nam)
- Commit: 98ccdbe84 Đợt 6A: chủ cho phát hành trước diễn tập («Diễn tập sau cùng,»)
- Kiểm đủ bộ (GitHub): XANH lúc 2026-11-12T04:45:47Z; lượt kiểm https://github.com/luutuanvu1010/tourdaobooking/actions/runs/43155885269
- Đổi quy trình kiểm — lý do của chủ: OKE XONG (tệp `scripts/audit-checks.mjs` luật R-BIL-BL1, `scripts/release-lib.mjs` cổng 1e biết kho BIEN_LAI, `tests/e2e/danh-sach.mjs` thêm `bien-lai`)
- Migration đã áp: 0158_bien_lai_chuyen_khoan.sql
- Điểm khôi phục Time Travel trước khi áp: 00002946-00000002-00005121-101fa202bb4c60a556ee3b4344fa6374
- Worker Version ID: b21f0161-4184-4ef1-ab6e-51dc1711c3e4
- Kiểm dữ liệu (audit-invariants --db remote): ĐẠT (2 cảnh báo)
- Phiên bản: 2.94 (cổng trước deploy ĐẠT, cổng sau deploy ĐẠT)
- Thời gian (không tính lúc chờ chủ trả lời): TỔNG 1 phút 00 giây (day-len 13 giây, trien-khai 47 giây)
- Kiểm lại sau triển khai (AI, chỉ đọc): `GET /api/auth/config` trả `version` 2.94; `wrangler d1 migrations list --remote` «No migrations to apply»; `wrangler deployments list` bản b21f0161 nhận 100%.

## (Cũ) TRẠNG THÁI TRIỂN KHAI — Phiên bản 2.93 ĐÃ LÊN PRODUCTION (ô tích mục «Nút thanh dưới» ở trang Tôi có vùng chạm 44px — chỉ CSS, ADR-0187 Đ2.3) — KHÔNG migration — triển khai 2026-11-12 06:07 giờ Việt Nam

Ghi từ đầu ra `npm run trien-khai` do chủ chạy. Chưa thử iPhone thật. Bằng chứng: `docs/evidence/2026-11-12-o-tick-thanh-duoi/`.

Khối máy in ra:
- Ngày giờ: 2026-11-12 06:07 (giờ Việt Nam)
- Commit: 1c2906e44 HANDOFF-N1: ghi trạng thái bản 2.92 (Đợt 6B); mục nhật ký thay đổi 2.93 cho ô tích «Nút thanh dưới»
- Kiểm đủ bộ (GitHub): XANH lúc 2026-11-11T23:06:04Z
- Lượt kiểm: https://github.com/luutuanvu1010/tourdaobooking/actions/runs/43115824505
- Migration đã áp: không có
- Worker Version ID: cf3c02b7-e9cc-4d51-8d69-b79d084b3a41
- Kiểm dữ liệu (audit-invariants --db remote): ĐẠT (2 cảnh báo)
- Phiên bản: 2.93 (cổng trước deploy ĐẠT, cổng sau deploy ĐẠT)
- Thời gian: day-len 10 phút 20 giây; trien-khai 0 phút 40 giây; tổng 11 phút 00 giây (vượt mục tiêu ~10 phút của ADR-0179 Đ1.1, không chặn)

## (Cũ) TRẠNG THÁI TRIỂN KHAI — Phiên bản 2.92 ĐÃ LÊN PRODUCTION (Đợt 6B: ADR-0197 ô «Khách đặt cọc cho đối tác» có cả ở đơn Trả sau; đối tác không tự huỷ đơn Trả sau còn cọc; chưa «Khách đã trả đủ» khi cọc còn ở tay đối tác) — KHÔNG migration — triển khai 2026-11-12 04:58 giờ Việt Nam

Ghi từ lời báo của phiên điều phối (đầu ra `npm run trien-khai` do chủ chạy). Chưa thử iPhone thật.

Khối máy in ra:
- Ngày giờ: 2026-11-12 04:58 (giờ Việt Nam)
- Commit: 4d6ed3b19 Đợt 6B: bài cho nhánh 503 khi không tính được cọc (người kiểm độc lập, mức VỪA)
- Kiểm đủ bộ (GitHub): XANH lúc 2026-11-11T21:49:08Z
- Lượt kiểm: https://github.com/luutuanvu1010/tourdaobooking/actions/runs/43104921142
- Migration đã áp: không có
- Worker Version ID: c897bbff-551d-4bfb-adda-7e1d7c51f88a
- Kiểm dữ liệu (audit-invariants --db remote): ĐẠT
- Phiên bản: 2.92 (cổng trước deploy ĐẠT, cổng sau deploy ĐẠT)
- Thời gian: tổng 11 phút 09 giây (vượt mục tiêu ~10 phút của ADR-0179 Đ1.1, không chặn); lời báo không tách day-len / trien-khai

## (Cũ) TRẠNG THÁI TRIỂN KHAI — Phiên bản 2.91 ĐÃ LÊN PRODUCTION (Đợt 5B: ADR-0193 công tắc «Bắt buộc giờ đón cho đơn đối tác» — Toàn quyền Bật/Tắt ở trang Tôi, mặc định Bật; đơn có lượt đón chưa giờ mà ngày đón đã sát hạn chốt thì bị chặn xác nhận) — migration `0157` — triển khai 2026-11-11 16:43 giờ Việt Nam

Ghi từ đầu ra `npm run trien-khai` do chủ chạy. Chủ chọn nhập TRƯỚC buổi diễn tập khôi phục (diễn tập dời sang 25/11/2026); lời cho phép ghi ở khoá `xay_tren_cho_phep_adr_0193` (`docs/quyen-hoan.json`). Chưa thử iPhone thật, chưa bấm nút trên bản thật.

Khối máy in ra:
- Ngày giờ: 2026-11-11 16:43 (giờ Việt Nam)
- Commit: 26f033f09 Nhật ký Đợt 5B: gộp lần hai với bản chính 8f6934fca (chỉ tài liệu), kiểm xanh
- Kiểm đủ bộ (GitHub): XANH lúc 2026-11-11T09:39:33Z; lượt kiểm https://github.com/luutuanvu1010/tourdaobooking/actions/runs/42995656984
- Đổi quy trình kiểm — lý do của chủ: ok roi (tệp `scripts/audit-checks.mjs`, thêm bài R-ORD-17w)
- Migration đã áp: 0157_cong_tac_gio_don_doi_tac.sql
- Điểm khôi phục Time Travel trước khi áp: 00002899-00000000-00005120-dbabcad2167c7365ef377bfcb78d3b36
- Worker Version ID: c29a7ce0-903c-4bd0-9cc5-2f6d7e9a08da
- Kiểm dữ liệu (audit-invariants --db remote): ĐẠT (2 cảnh báo cũ)
- Phiên bản: 2.91; cổng phiên bản trước và sau deploy: ĐẠT
- Thời gian: tổng 10 phút 42 giây (day-len 9 phút 58 giây; trien-khai 0 phút 44 giây), vượt mục tiêu ~10 phút một chút (ADR-0179 Đ1.1), không chặn.

## (Cũ) TRẠNG THÁI TRIỂN KHAI — Phiên bản 2.90 ĐÃ LÊN PRODUCTION (Đợt 5A: ADR-0191 PIN đầu của tài khoản do Nhân sự tạo do Quản trị cấp; ADR-0192 giữ chữ đã gõ khi hết phiên đăng nhập) — KHÔNG migration — triển khai 2026-11-11 11:01 giờ Việt Nam

Ghi từ ghi chú bàn giao của phiên thi công Đợt 5A (đầu ra `npm run trien-khai` do chủ chạy; chưa thử iPhone thật).

Khối máy in ra:
- Ngày giờ: 2026-11-11 11:01 (giờ Việt Nam)
- Commit: a83580774 Đợt 5A: nhật ký thi công ghi kết quả kiểm đủ bộ và người kiểm độc lập ĐẠT
- Kiểm đủ bộ (GitHub): XANH lúc 2026-11-10T23:01:25Z
- Lượt kiểm: https://github.com/luutuanvu1010/tourdaobooking/actions/runs/42918363865
- Migration đã áp: không có
- Worker Version ID: 4e1d7459-7e10-442c-ba9d-7c8f0d4d69db
- Kiểm dữ liệu (audit-invariants --db remote): ĐẠT (2 cảnh báo cũ, không do đợt này: R-VC-14 — 7 xe thiếu giấy tờ; R-ORD-9 — 1 đơn có danh sách tên nhiều hơn số khách)
- Phiên bản: 2.90 (cổng trước deploy ĐẠT, cổng sau deploy ĐẠT)
- Thời gian: day-len 10 phút 13 giây; trien-khai 0 phút 45 giây; tổng 10 phút 58 giây (vượt mục tiêu ~10 phút của ADR-0179 Đ1.1, không chặn)

Việc còn treo: chữ thay dòng «Hệ thống tự sinh PIN 6 số và chỉ hiện một lần.»; dòng sổ hàng rào cho bài canh «xem mọi khách»; dòng Trạng thái ADR-0071→0191, ADR-0035→0192 (chờ chủ).

## (Cũ) TRẠNG THÁI TRIỂN KHAI — Phiên bản 2.88 ĐÃ LÊN PRODUCTION (sửa lời nhắc ở màn chỉnh giao diện của Toàn quyền, ADR-0195; ẩn/hiện trường theo «không đón / có đón» đã lên ở 2.87, migration `0154`–`0156`) — không migration mới — triển khai 2026-11-10 16:52 giờ Việt Nam

Ghi từ đầu ra `npm run trien-khai` do chủ chạy ở Terminal. Các mục 2.83–2.87 do phiên khác triển khai, không ghi lại ở đây.
- Commit: 35ea0be35 · Kiểm đủ bộ (GitHub): XANH · Worker Version ID: 92b08d3e-0860-4879-8d78-6fd42f4aaaf9
- Kiểm dữ liệu (audit-invariants --db remote): ĐẠT · cổng phiên bản trước và sau deploy: ĐẠT
- Thời gian: tổng 11 phút 08 giây (day-len 10 phút 27 giây; trien-khai 0 phút 41 giây), vượt mục tiêu ~10 phút của ADR-0179 Đ1.1, không chặn.

## (Cũ) TRẠNG THÁI TRIỂN KHAI — Phiên bản 2.82 ĐÃ LÊN PRODUCTION (ADR-0187 Đ2.3: người dùng tự chọn tối đa 4 nút thanh dưới điện thoại ở trang Tôi, nút «Tôi» luôn có; lưu ở máy chủ theo tài khoản; ô quyền `me.favorites.write` cho mọi vai trò trừ Tài xế đối tác; đang «xem như vai trò khác» thì dùng mặc định) — migration `0153` — triển khai 2026-11-09 14:45 giờ Việt Nam

Ghi từ đầu ra `npm run trien-khai` do chủ chạy ở Terminal (phiên thi công đọc ô Terminal; chưa thử iPhone thật).

Khối máy in ra (nguyên văn, rút gọn phần thời gian):
- Ngày giờ: 2026-11-09 14:45 (giờ Việt Nam)
- Commit: 9445ac80d Nhật ký nút thanh dưới: bài bảng tham chiếu đỏ sau gộp, đã sinh lại
- Kiểm đủ bộ (GitHub): XANH lúc 2026-11-09T07:36:35Z (có đổi quy trình kiểm — lý do của chủ: «xong roi»; thay đổi thật: thêm bài e2e `thanh-duoi-ghim` vào `tests/e2e/danh-sach.mjs`, không bỏ bài nào)
- Lượt kiểm: https://github.com/luutuanvu1010/tourdaobooking/actions/runs/42579447608
- Migration đã áp: 0153_thanh_duoi_ghim.sql
- Điểm khôi phục Time Travel trước khi áp: 000026b0-0000000a-0000511e-10e6fd588d89c09219149b82e5ca632f
- Worker Version ID: 05caf7c4-a3ca-43fd-b54d-b9eb307d49eb
- Kiểm dữ liệu (audit-invariants --db remote): ĐẠT (2 cảnh báo)
- Phiên bản: 2.82 (cổng trước deploy ĐẠT, cổng sau deploy ĐẠT)
- Thời gian: day-len 9 phút 46 giây; trien-khai 0 phút 36 giây; tổng 10 phút 22 giây (vượt mục tiêu ~10 phút của ADR-0179 Đ1.1, không chặn)

Việc còn treo: chủ xem lại chữ giao diện «Nút thanh dưới», «Về mặc định» (đang «chờ chọn» ở Bảng tham chiếu); kịch bản Chrome `dot-0-smoke` bước 20 và `dot-c-smoke` đỏ sẵn từ trước (nợ kịch bản, nhật ký thi công `docs/superpowers/plans/2026-11-09-ghim-nut-thanh-duoi-thi-cong-nhat-ky.md`).

## (Cũ) TRẠNG THÁI TRIỂN KHAI — Phiên bản 2.81 ĐÃ LÊN PRODUCTION (ADR-0175 Đợt 1: vé do chính Tour Đảo phát hành — ô «Vé do ai phát» trên từng dịch vụ, lô «Vé Tour Đảo» trong kho vé có mã QR, ô quyền «ve.phat-hanh», Kế toán chỉ thấy lô Tour Đảo, cấp bù vé và tin thiếu vé theo nguồn; MỌI dịch vụ vẫn «Vé hãng ngoài» tới khi Đợt 2 — quét vé — xong) — migration `0151`, `0152` — triển khai 2026-11-09 12:41 giờ Việt Nam

Ghi từ đầu ra `npm run trien-khai` do chủ chạy (chủ gửi cho phiên thi công; chưa thử iPhone thật, chưa chạy kịch bản Chrome cho màn kho vé / tạo vé).

Khối máy in ra (nguyên văn, rút gọn phần thời gian):
- Ngày giờ: 2026-11-09 12:41 (giờ Việt Nam)
- Commit: 35d922543 Bài app-info: dòng phiên bản mới nhất theo mục 2.81
- Kiểm đủ bộ (GitHub): XANH lúc 2026-11-09T05:23:58Z (có đổi quy trình kiểm — lý do của chủ: GitHub xanh 21/21, chưa có lượt kiểm của main để so, vé Tour Đảo Đợt 1)
- Lượt kiểm: https://github.com/luutuanvu1010/tourdaobooking/actions/runs/42566235384
- Migration đã áp: 0151_ve_tour_dao_nguon.sql, 0152_hop_thu_thieu_ve.sql
- Điểm khôi phục Time Travel trước khi áp: 0000269a-00000000-0000511e-9cb465db04f303297af0b6cacb880a2e
- Worker Version ID: 9fe364fc-31a3-411a-8f39-e6ed004ba4ad
- Kiểm dữ liệu (audit-invariants --db remote): ĐẠT (2 cảnh báo)
- Phiên bản: 2.81 (cổng trước deploy ĐẠT, cổng sau deploy ĐẠT)
- Thời gian: day-len 8 phút 45 giây; trien-khai 0 phút 47 giây; tổng 9 phút 32 giây

Việc còn treo: Đợt 2 (quét vé bằng điện thoại, đối chiếu, chặn huỷ khi vé đã dùng); chọn chữ giao diện còn chờ chủ (câu cảnh báo lô chưa cấp, hộp «Huỷ lô vé này?», chữ trang kho vé cho lô Tour Đảo, tên tin thiếu vé).

## (Cũ) TRẠNG THÁI TRIỂN KHAI — Phiên bản 2.79 ĐÃ LÊN PRODUCTION (ADR-0185: tài khoản Đối tác chưa được gán vai trò đối tác lập và lưu nháp được nhưng chưa Gửi đơn được; tài khoản Đối tác / Tài xế đối tác chỉ tạo bằng cách chọn vai trò. Kèm mục 2.78 — ADR-0186, đóng HC-5.11: ba việc định giờ chạy dưới tác nhân có định danh riêng; Quản lý bán hàng bấm được «Đồng bộ ngay từ Google Sheet») — migration `0148`, `0149` — triển khai 2026-11-08 18:28 giờ Việt Nam

Ghi từ đầu ra `npm run trien-khai` do chủ chạy ở một cửa sổ khác (phiên điều phối đọc ô Terminal của chủ và chuyển nguyên văn sang phiên `claude/elated-clarke-9ef3d0`) và lệnh chỉ đọc sau đó (`GET /api/auth/config` trả `2.79`; `wrangler d1 migrations list --remote`: không còn migration chờ; `wrangler deployments list`: 100% bản dưới, tạo 2026-11-08T11:28:12Z). Production đi thẳng 2.77 → 2.79: mục 2.78 (ADR-0186, đóng HC-5.11) chưa từng lên riêng; mục HC-5.11 không còn trong `docs/quyen-hoan.json` trên origin/main.

Khối máy in ra (nguyên văn):
- Ngày giờ: 2026-11-08 18:28 (giờ Việt Nam)
- Commit: 654d48f6d Kế hoạch ADR-0185: ghi lần gộp HC-5.11 (số 2.79), kiểm sau gộp, gộp tài liệu vé Tour Đảo, thứ tự nhập bắt buộc
- Kiểm đủ bộ (GitHub): XANH lúc 2026-11-08T11:11:08Z (có đổi quy trình kiểm — xem lý do bên dưới)
- Lượt kiểm: https://github.com/luutuanvu1010/tourdaobooking/actions/runs/42473909259
- Đổi quy trình kiểm — lý do của chủ: hoan tan (tệp điều khiển việc kiểm đổi: scripts/audit-checks.mjs; tệp điều khiển việc kiểm đổi: tests/e2e/danh-sach.mjs; tệp điều khiển việc kiểm đổi: tests/e2e/lib.mjs; tệp điều khiển việc kiểm đổi: tests/e2e/run.mjs)
- Migration đã áp: 0148_audit_agent_code.sql, 0149_lc1c_doi_tac_can_vai_tro.sql
- Điểm khôi phục Time Travel trước khi áp: 000025f5-00000000-0000511d-75cfe59ac591ebacc34f14a9f52ecc0e
- Worker Version ID: 05402209-08b7-4d8c-bccf-5b5e3e07fb49
- Kiểm dữ liệu (audit-invariants --db remote): ĐẠT
- Phiên bản: 2.79
- Cổng phiên bản trước deploy: ĐẠT
- Cổng phiên bản sau deploy: ĐẠT
- Thời gian (không tính lúc chờ chủ trả lời): day-len 9 phút 50 giây (chuẩn bị ở máy 0 phút 03 giây; chờ GitHub kiểm 9 phút 44 giây; so sánh và tóm tắt 0 phút 03 giây); trien-khai 0 phút 43 giây (cổng chỉ-đọc 0 phút 10 giây; build và đọc kết quả kiểm 0 phút 01 giây; migration 0 phút 04 giây; deploy 0 phút 26 giây; kiểm sau deploy 0 phút 02 giây); TỔNG 10 phút 33 giây
CẢNH BÁO: tổng 10 phút 33 giây vượt mục tiêu khoảng 10 phút (ADR-0179 Đ1.1) — báo người phụ trách kỹ thuật kèm các số đo trên (không chặn).

Ghi thêm:
- Kiểm dữ liệu: câu kiểm mới `R-LC-1c` (mức `fail`, ADR-0185 Đ3) đạt. 3 cảnh báo cũ R-VC-14 (7 vi phạm), R-ORD-9 (1), R-CTL-1 (9) — giống hệt lần 2.76 và 2.77, không do bản này.
- Bốn tệp điều khiển việc kiểm đổi đều do ADR-0185: `scripts/audit-checks.mjs` thêm câu kiểm `R-LC-1c` (Task 4, `14a55052f`); `tests/e2e/danh-sach.mjs` thêm kịch bản `doi-tac-chua-co-vai-tro`, `tests/e2e/lib.mjs` gieo tài khoản Đối tác thử kèm vai trò đối tác mặc định và ghi danh sách tài khoản kiểu cũ cố ý dựng, `tests/e2e/run.mjs` ngưng đúng các tài khoản kiểu cũ đó trên D1 tạm trước `audit-invariants` (Task 5, `e00b1a374`).
- Cảnh báo thời gian: tổng vượt mục tiêu 33 giây, gần hết là chờ GitHub kiểm (9 phút 44 giây). Ghi để người phụ trách kỹ thuật theo dõi, không chặn.
- Thứ tự migration trên production: `0148`, `0149` áp SAU `0150` (2.76) và `0147` (2.77), ngược thứ tự tên. Trước khi nhập, đã áp đủ 136 tệp theo hai thứ tự vào hai CSDL SQLite tạm: không lỗi; sơ đồ chỉ khác thứ tự hai cột cuối của `audit_log` (vô hại, xem mục ADR-0186 bên dưới).
- Điểm quay lại: Worker `c6da1c17-7d83-4ab7-b942-cf223608557e` (2.77). `0148` chỉ mở rộng (cột rỗng được). `0149` chỉ thêm trigger `BEFORE INSERT` ở `stf_permission`: Worker cũ vẫn chạy, riêng việc mở quyền Đối tác cho hồ sơ chưa mang vai trò đối tác bị CSDL từ chối (siết, đúng ý ADR-0185).
- Chưa thử trên iPhone / Chrome thật ở production; kịch bản Chrome `doi-tac-lap-don-smoke` chạy trên bản thử ở máy (nhật ký thi công ADR-0185, Task 7).

## (Cũ) TRẠNG THÁI TRIỂN KHAI — Phiên bản 2.77 ĐÃ LÊN PRODUCTION (ADR-0184: Quản trị / Toàn quyền cho MỘT chuyến chạy dù xe thiếu hoặc hết hạn giấy tờ — nút «Cho chạy dù thiếu giấy tờ», nhãn vàng «Xe thiếu … — đã cho chạy», tài xế nhận tin, thẻ Trang chủ «Xe thiếu giấy tờ — đã cho chạy»; Kiểm định / Bảo hiểm chỉ Toàn quyền cho chạy) — migration `0147` — triển khai 2026-11-08 15:43 giờ Việt Nam

Ghi từ đầu ra `npm run trien-khai` do chủ chạy (phiên `claude/adr-0184-thi-cong` đọc ô Terminal 3) và lệnh chỉ đọc sau đó (`GET /api/auth/config` trả `2.77`; `wrangler d1 migrations list --remote`: không còn migration chờ; `wrangler deployments list`: 100% bản dưới; route mới `GET /api/van-chuyen/cho-chay-thieu/dem` trả 401 khi chưa đăng nhập).
- Commit: `56dab66e5` Sổ ADR-0184: ghi phần kiểm thứ tự migration trên production (từng lần lưu mã: `docs/superpowers/plans/2026-11-07-adr-0184-thi-cong-nhat-ky.md`).
- Kiểm đủ bộ (GitHub): XANH lúc 2026-11-08T08:39:46Z — https://github.com/luutuanvu1010/tourdaobooking/actions/runs/42463290315. Có đổi quy trình kiểm (`scripts/audit-checks.mjs`: thêm kiểm định kỳ `R-VC-36`; `tests/e2e/danh-sach.mjs`: thêm kịch bản `cho-chay-thieu-giay`); lý do chủ gõ: «da kiem xong ròi».
- Migration đã áp: `0147_cho_chay_thieu_giay.sql` — áp SAU `0150` (có từ 2.76), ngược thứ tự mọi lần thử; trước khi đưa lệnh đã kiểm hai tệp không chung đối tượng và áp hai thứ tự ra CSDL giống hệt (nhật ký thi công). Điểm khôi phục Time Travel trước khi áp: `000025d0-00000000-0000511d-685dca4e6a4bcd80bb5045e936922686`.
- Worker Version ID: `c6da1c17-7d83-4ab7-b942-cf223608557e`. Kiểm dữ liệu (audit-invariants --db remote): ĐẠT, gồm kiểm mới `R-VC-36` (đạt); 3 cảnh báo cũ (R-VC-14 — 7 vi phạm, R-ORD-9, R-CTL-1) không do bản này.
- Cổng phiên bản trước deploy: ĐẠT; sau deploy: ĐẠT.
- Thời gian: day-len 8 phút 47 giây (chờ GitHub kiểm 8 phút 40 giây), trien-khai 0 phút 49 giây, tổng 9 phút 36 giây.
- Điểm quay lại: Worker `03c6db3f-3890-464b-9f2f-974e24a29f22` (2.76) — migration 0147 chỉ mở rộng (bảng mới, cột `waiver_id` để trống; ba trigger mới ở bảng dòng con bản chụp chỉ chạy khi có `waiver_id` hoặc có dòng điều kiện dưới bản chụp ĐẠT — điều Worker cũ không bao giờ ghi), Worker cũ vẫn chạy được trên CSDL mới.
- Chưa thử trên iPhone / Chrome thật; chưa ai bấm «Cho chạy dù thiếu giấy tờ» trên production. Nợ còn lại (gồm chưa có nút rút lại sự cho phép): nhật ký thi công mục «Nợ».

## (Cũ) TRẠNG THÁI TRIỂN KHAI — Phiên bản 2.76 ĐÃ LÊN PRODUCTION (ADR-0187 Đ3 mức (a): tách nhiệm vụ — dòng tiền do chính người lập đơn ghi mang dấu «Tự ghi đơn mình lập»; Sổ công nợ có bộ lọc «Cần người thứ hai soát» và nút «Đã soát»; thẻ Trang chủ) — migration `0150` — triển khai 2026-11-08 14:10 giờ Việt Nam

Ghi từ đầu ra `npm run trien-khai` do chủ chạy (phiên `claude/keen-ishizaka-248ee0` đọc ô Terminal) và lệnh chỉ đọc sau đó (`GET /api/auth/config` trả `2.76`; `wrangler d1 migrations list --remote`: không còn migration chờ; `wrangler deployments list`: 100% bản dưới; hai route `/api/ledger/tu-ghi*` trả 401 khi chưa đăng nhập; gói `so-cong-no.js`, `home.js` có phần mới).
- Commit: `6d378b10d` Merge branch 'main' into claude/keen-ishizaka-248ee0 (mã ở `248e5102a`…`126d97cd0`).
- Kiểm đủ bộ (GitHub): XANH lúc 2026-11-08T07:07:55Z — https://github.com/luutuanvu1010/tourdaobooking/actions/runs/42456911231. Có đổi quy trình kiểm (tệp `tests/e2e/danh-sach.mjs`: thêm kịch bản `tach-nhiem-vu`); lý do chủ gõ: «quy trình kiểm có vẻ ổn thôi».
- Migration đã áp: `0150_tach_nhiem_vu_tu_ghi.sql`. Điểm khôi phục Time Travel trước khi áp: `000025c1-00000000-0000511d-7ce2c6fea4909e1345bb5b12529cbbab`.
- Worker Version ID: `03c6db3f-3890-464b-9f2f-974e24a29f22`. Kiểm dữ liệu (audit-invariants --db remote): ĐẠT, 3 cảnh báo cũ (R-VC-14, R-ORD-9, R-CTL-1) không liên quan.
- Cổng phiên bản trước deploy: ĐẠT; sau deploy: ĐẠT.
- Thời gian: day-len 8 phút 59 giây (chờ GitHub kiểm 8 phút 53 giây), trien-khai 0 phút 55 giây, tổng 9 phút 54 giây.
- Điểm quay lại: Worker `995dcad9-f9a9-4dca-8059-4fc6163044a4` (2.75) — lưu ý migration 0150 chỉ mở rộng (cột nullable, view, bảng mới), Worker cũ vẫn chạy được trên CSDL mới.
- Chưa thử trên iPhone / Chrome thật; chưa ai bấm «Đã soát» trên production. Việc chờ chủ quyết: `docs/superpowers/plans/2026-11-08-tach-nhiem-vu-muc-a-thi-cong-nhat-ky.md` mục «Chờ chủ quyết».

## (Cũ) TRẠNG THÁI TRIỂN KHAI — Phiên bản 2.75 ĐÃ LÊN PRODUCTION (menu tên tài khoản: «Xem như vai trò khác» chuyển từ trang Tôi vào menu, ngay trên «Đăng xuất» — chủ dự án 8/11) — không migration — triển khai 2026-11-08 08:25 giờ Việt Nam

- Commit: `27c77e759` Nhật ký thay đổi 2.75: menu tên tài khoản (bước A.0); mã ở `5ce36e3eb`.
- Kiểm đủ bộ (GitHub): XANH lúc 2026-11-08T01:21:43Z — https://github.com/luutuanvu1010/tourdaobooking/actions/runs/42433253174
- Migration đã áp: không có. Worker Version ID: `995dcad9-f9a9-4dca-8059-4fc6163044a4`. Kiểm dữ liệu (audit-invariants --db remote): ĐẠT.
- Cổng phiên bản trước deploy: ĐẠT; sau deploy: ĐẠT. Kiểm lại chỉ đọc 8/11: `GET /api/auth/config` trả `2.75`; gói trang có menu mới, trang Tôi không còn thẻ cũ.
- Thời gian: day-len 9 phút 29 giây, trien-khai 0 phút 58 giây, tổng 10 phút 27 giây — vượt mục tiêu ~10 phút (ADR-0179 Đ1.1), chủ yếu chờ GitHub kiểm 9 phút 23 giây; không chặn.
- Lần lên 2.74 (chỉ thêm mục nhật ký thay đổi cho mã ADR-0180) không ghi riêng: Cloudflare ghi một lần triển khai 2026-11-07T22:55Z (05:55 sáng 8/11 giờ Việt Nam), Worker `52201158-037e-48c6-ba24-752d4bc85d3a`; đoạn in của lần đó không được dán lại.
- Điểm quay lại: Worker `52201158…` (2.74). Chưa thử trên iPhone thật.

## (Cũ) TRẠNG THÁI TRIỂN KHAI — Mã «Toàn quyền xem như vai trò khác» (ADR-0180) ĐÃ LÊN PRODUCTION, số phiên bản còn hiện 2.73 — migration `0145` — triển khai 2026-11-07 22:04 giờ Việt Nam

Ghi 7/11/2026 từ đầu ra `npm run trien-khai` do chủ chạy (phiên `claude/multi-role-admin-view-8030d2` đọc ô Terminal) và lệnh chỉ đọc sau đó (`wrangler d1 migrations list --remote`: không còn migration chờ; `wrangler deployments list`: 100% bản dưới).
- Commit `origin/main`: `5f641781`. Worker Version ID: `0b880fc7-af45-48fd-9e99-f1c10ff79667`.
- Kiểm đủ bộ (GitHub): XANH lúc 2026-11-07T14:52:10Z, lượt https://github.com/luutuanvu1010/tourdaobooking/actions/runs/42382977548. Có đổi quy trình kiểm; lý do của chủ: thêm kịch bản e2e `xem-nhu-vai` vào danh sách chạy và thời gian dự kiến, không bỏ bài nào.
- Migration đã áp: `0145_xem_nhu_vai.sql`. Điểm khôi phục Time Travel trước khi áp: `00002519-00000000-0000511c-b63318689e0332e65978464e318459aa`.
- `audit-invariants --db remote`: mọi bất biến đạt, ba cảnh báo.
- **Cổng phiên bản trước deploy: KHÔNG ĐẠT, chủ chọn tiếp tục** — quên bước A.0 (mục nhật ký thay đổi). Cổng sau deploy ĐẠT ở 2.73. Mục 2.74 thêm sau trên cùng nhánh, lên ở lượt `day-len` + `trien-khai` kế tiếp (không migration).
- **Điểm quay lại:** Worker `9a8d9923` (2.73). Cột mới nullable, mã cũ không đọc.
- **Chưa kiểm:** chưa bấm thử «Xem như vai trò khác» trên Chrome / iPhone thật.

## (Cũ) TRẠNG THÁI TRIỂN KHAI — Phiên bản 2.73 ĐÃ LÊN PRODUCTION (Trả sau: đơn «Khách đã trả đủ» còn nợ được nhắc và Ân hạn, gỡ vai đối tác cuối cùng thì đóng hạn mức — ADR-0181; ADR-0177 accepted; đổi tên bước «Xong và đủ tiền» thành «Khách đã trả đủ») — migration `0146` — triển khai 2026-11-07 19:38 giờ Việt Nam

Ghi 7/11/2026 từ đầu ra `npm run trien-khai` do chủ chạy (phiên `claude/partner-type-ta-oracle-18-efd687` đọc ô Terminal) và lệnh chỉ đọc sau đó.
- Commit `origin/main`: `41f63f04`. Worker Version ID: `9a8d9923-89df-41c3-98ab-286587cd4305`. GET công khai `/api/auth/config`: `version` 2.73. Cổng phiên bản trước và sau deploy: ĐẠT.
- Kiểm đủ bộ (GitHub): XANH lúc 2026-11-07T10:47:37Z, lượt https://github.com/luutuanvu1010/tourdaobooking/actions/runs/42364860582. Có đổi quy trình kiểm; lý do của chủ: thêm kiểm `R-CRD-5` theo ADR-0181 đã duyệt (tệp `scripts/audit-checks.mjs`).
- Migration đã áp: `0146_an_han_don_da_xong.sql` (tạo lại trigger `orders_delivered_lock`, thêm đúng một trường hợp được phép: ba cột hạn trả; không đổi dữ liệu).
- Điểm khôi phục Time Travel trước khi áp: `000024ea-00000000-0000511c-03b6dd3231ff6be884e60ad4cc794948`.
- `audit-invariants --db remote`: mọi bất biến đạt, ba cảnh báo (`R-ORD-9` một đơn, `R-CTL-1` 9 dịch vụ chưa phân nhóm, `R-VC-14` 7 xe thiếu giấy tờ là điều kiện xuất bến — cùng ba cảnh báo như 2.72). Bất biến mới `R-CRD-5` đạt.
- **Điểm quay lại:** Worker `a93afb65` (2.72). Mã 2.72 chạy được trên trigger mới vì trigger chỉ nới thêm một trường hợp.
- **Chưa kiểm:** iPhone thật; chưa thao tác ghi thử trên production; chưa chụp màn có chữ «Khách đã trả đủ».
- **Kế tiếp:** lời cấm «chưa cấp hạn mức Trả sau thật» nay **chủ có thể gỡ** (hai phát hiện TRUNG-1, TRUNG-2 của báo cáo kiểm 7/11 đã sửa ở bản này) — chủ quyết. ADR-0182, ADR-0183 (công nợ đại lý theo giá đại lý, đặt cọc thu hộ) đang proposed, chờ chủ duyệt. Hạn `HC-5.11` ở `docs/quyen-hoan.json` là 2026-11-15.

## (Cũ) TRẠNG THÁI TRIỂN KHAI — Phiên bản 2.72 ĐÃ LÊN PRODUCTION (đợt chung 2.70 Trả sau theo giờ ADR-0172, 0173; 2.71 công tắc «Khách của đối tác trả cho Công ty» ADR-0178 Phần A và Quản trị gán mọi vai trò trừ IT ADR-0176; 2.72 biên nhận mẫu HD-02-DT) — migration `0143`, `0144` — triển khai 2026-11-07 08:03 giờ Việt Nam

Ghi 7/11/2026 08:50 từ lệnh chỉ đọc của phiên chuẩn bị (nhánh `claude/cool-cray-c2ef4e`). Chủ tự chạy `npm run trien-khai`; **phiên ghi chép không đọc được đầu ra của lần chạy đó**, nên kết quả e2e lúc phát hành và dấu Time Travel lấy lúc đó không ghi được ở đây.
- Commit `origin/main` lúc phát hành: `f776fda9`. Worker Version ID: `a93afb65-782a-4342-a497-73d98a5f50ba` (tạo 2026-11-07 01:03 UTC, `wrangler deployments list`). GET công khai `/api/auth/config`: `version` 2.72. `node scripts/kiem-phien-ban.mjs --sau-deploy`: ĐẠT.
- `wrangler d1 migrations list --remote`: không còn migration nào chưa áp (đã áp `0143_tra_sau_theo_gio`, `0144_kenh_thu_doi_tac`).
- **`audit-invariants --db remote` (8:45): mọi bất biến đạt, ba cảnh báo:** `R-VC-14` 7 xe thiếu giấy tờ là điều kiện xuất bến; `R-CTL-1` 8 dịch vụ chưa phân nhóm; `R-ORD-9` một đơn có danh sách tên nhiều hơn số khách (cờ cho văn phòng). `R-DSP-2b` của 2.69 không còn. Hai bất biến mới `R-CRD-4` (2.70) và `R-KT-1` (2.71) đạt.
- **e2e:** `main` `f776fda9` chưa có bản sửa `tests/e2e/chinh-sach-phien.mjs` theo ADR-0176, nên kịch bản đó đỏ (lần chạy thứ hai dưới đây xác nhận: 1/84 đỏ, đúng `chinh-sach-phien`, 83 xanh); mã chạy thật không đổi vì đây chỉ là bài kiểm. Bản sửa đã vào `main` ở lần lưu `0c69a8c5` (phiên khác, 9:03); bản sửa trùng của phiên chuẩn bị bỏ đi khi ghép.
- **Điểm quay lại:** Worker `4367ee7a` (2.69); giới hạn khi chạy mã cũ trên hai migration mới ghi ở mục «ĐÃ PHÁT HÀNH ở bản 2.72» bên dưới (tóm lại: an toàn chừng nào công tắc chưa bị Tắt lần nào).
- **Lúc 8:42 chủ chạy lại `trien-khai` lần thứ hai** (cổng phiên bản báo 2.72 không mới hơn 2.72, chủ chọn tiếp tục): `npm test` xanh, e2e 1160 giây, 1/84 đỏ như trên; chủ dừng ở câu «Có kịch bản e2e đỏ. Vẫn tiếp tục?». Không áp gì, không triển khai lại: `wrangler deployments list` sau đó vẫn `a93afb65`.
- **Chưa kiểm:** iPhone thật; chưa thao tác ghi thử trên production; Toàn quyền chưa bấm công tắc lần nào.
- **Kế tiếp:** nhắc nhân viên mở lại Nền tảng một lần. Lời cấm «chưa cấp hạn mức Trả sau thật» vẫn còn (xem mục đợt chung bên dưới). Hạn `HC-5.11` ở `docs/quyen-hoan.json` là 2026-11-15. Nhánh `claude/interesting-hodgkin-cde2fd` («Có vé», migration `0142`) chờ chủ nhập.

## (Cũ) TRẠNG THÁI TRIỂN KHAI — Phiên bản 2.69 ĐÃ LÊN PRODUCTION (đối tác xem và gửi vé ADR-0170, 0171; số nợ Trả sau đúng khi nộp một phần; màn Hạn mức trả sau chọn đối tác từ danh sách) — không migration — triển khai 2026-11-06 11:35 giờ Việt Nam

Ghi từ khối tóm tắt của `npm run trien-khai` (chủ tự chạy):
- Commit `origin/main`: `2c4b9339`. Worker Version ID: `4367ee7a-0977-4b5c-ae42-9c3ada8b051c`. Cổng phiên bản trước và sau deploy: ĐẠT. GET công khai `/api/auth/config` sau deploy: `version` 2.69.
- **e2e: ĐỎ hai kịch bản trong bộ lớn, chủ chọn tiếp tục:** `coc-don-huy`, `tu-choi-bao-ban`. Chạy lại riêng hai kịch bản trên đúng commit `2c4b9339` lúc máy rảnh: 5/5 xanh (32 giây). Cùng kiểu đỏ chập chờn như 2.60, 2.62, 2.65; lần đỏ không lưu lý do vì đầu ra trôi khỏi Terminal.
- **`audit-invariants --db remote`: ĐẠT, ba cảnh báo như 2.68:** `R-VC-14` 7 xe thiếu giấy tờ là điều kiện xuất bến; `R-CTL-1` 8 dịch vụ chưa phân nhóm; `R-DSP-2b` một người phụ trách đã ngưng hoạt động. `R-CRD-1`, `R-CRD-2` (Trả sau) đạt.
- **Chưa kiểm:** iPhone thật; chưa thao tác ghi thử trên production.
- **Kế tiếp:** bản công nợ ADR-0172, 0173 (nhánh `claude/cong-no-0172-0173-372c0c`, CÓ migration `0143`) chờ chủ nhập rồi triển khai. Chủ chưa cấp Trả sau thật cho đối tác nào; chưa nên cấp tới khi các cổng huỷ đơn, đổi bên, sửa tăng tiền (Task 2, 3 của kế hoạch Trả sau) lên.

## (Cũ) TRẠNG THÁI TRIỂN KHAI — Phiên bản 2.68 ĐÃ LÊN PRODUCTION (nhận hoặc đổi người phụ trách đúng lúc đơn vừa bị huỷ, nợ T4 của ADR-0142 Phần 1) — không migration — triển khai 2026-11-05 21:34 giờ Việt Nam

Ghi từ khối tóm tắt của `npm run trien-khai` (chủ tự chạy) và lệnh chỉ đọc của phiên làm bản sửa:
- Commit `origin/main`: `757673a1`. Worker Version ID: `b1b8e2c6-db2a-4d20-b0c5-47107074600c`. e2e: xanh. Cổng phiên bản trước và sau deploy: ĐẠT. GET công khai sau deploy: `version` 2.68, `maintenance.on` false.
- **`audit-invariants --db remote`: ĐẠT, ba cảnh báo như 2.62:** `R-VC-14` 7 xe thiếu giấy tờ là điều kiện xuất bến; `R-CTL-1` 8 dịch vụ chưa phân nhóm; `R-DSP-2b` một người phụ trách đang mở có tài khoản đã ngưng.
- **Người kiểm độc lập, chỉ đọc: ĐẠT.** Bỏ từng điều kiện «đơn còn xác nhận» ở ba câu ghi thì bài đua đỏ đúng chỗ. Bài đua giả lập việc huỷ chen vào giữa lúc đọc và lúc ghi, chưa tái hiện hai request đồng thời thật.
- **Chưa kiểm:** thao tác này trên production (không ghi thử lên bản thật); iPhone thật.
- **Khoảng trống của tệp này:** các bản 2.63 đến 2.67 không có mục trạng thái riêng ở đây; phiên này không có khối tóm tắt của các lần đó nên không ghi lại. Mục nhật ký thay đổi của từng bản ở `src/shared/changelog.ts`.

## (Cũ) TRẠNG THÁI TRIỂN KHAI — Phiên bản 2.62 ĐÃ LÊN PRODUCTION (màn «Dịch vụ cần kiểm vé», ADR-0136 Đ1, Đ5; vé tắt riêng trong nhóm đang bật) — không migration — triển khai 2026-11-05 05:47 giờ Việt Nam

> Mục dưới do lần phát hành 2.62 ghi và có thể đã cũ. **Hiện trạng production xem bằng lệnh chỉ đọc, không tin tài liệu:** `curl -s https://booking.tourdao.vn/api/auth/config` (số bản), `wrangler deployments list`, `wrangler d1 migrations list tourdao-sales-db --remote`. Lần cuối kiểm (5/11): bản 2.67, `0141` đã áp.

Ghi từ khối tóm tắt của `npm run trien-khai` (chủ tự chạy) và lệnh chỉ đọc của phiên làm màn này:
- Commit `origin/main`: `546f3b54`. Worker Version ID: `f19bbe2b-ac26-41be-9850-11cde2f42aff`. Cổng phiên bản trước và sau deploy: ĐẠT.
- **e2e: ĐỎ 28/82, chủ chọn tiếp tục.** Lần kiểm kéo dài 18.367 giây vì máy ngủ rồi thức liên tục trong đêm (`pmset -g log`). Phiên chạy lại đúng 28 kịch bản đỏ trên `546f3b54`, giữ máy thức: 31/31 xanh trong 281 giây. Nguyên nhân máy ngủ là suy luận, chưa đọc từng dòng lỗi của lần đỏ vì đã trôi khỏi màn hình.
- **`audit-invariants --db remote`: ĐẠT, ba cảnh báo:** `R-VC-14` 7 xe thiếu giấy tờ là điều kiện xuất bến; `R-CTL-1` 8 dịch vụ chưa phân nhóm; `R-DSP-2b` một người phụ trách đang mở có tài khoản đã ngưng.
- **Phiên mở thử bằng Chrome của chủ, tài khoản Toàn quyền, chỉ xem, không gạt:** màn hiện đủ các nhóm và «Chưa phân loại», mọi nhóm báo không có vé cần kiểm.
- **Chưa làm / chưa kiểm:** chủ chưa gạt vé nào (đề xuất VB16, VB350, VB500, VHBTB; AI không ghi lên bản thật), nên hành vi bán chưa đổi; lệnh gạt trên production; iPhone thật; tên màn và nút «Bật / Tắt cả nhóm» còn chờ chủ chọn; trần gói Đơn hàng 103.692 chưa có lời duyệt riêng.

## (Cũ) TRẠNG THÁI TRIỂN KHAI — Phiên bản 2.61 ĐÃ LÊN PRODUCTION (màn «Cấp độ đại lý» gán cấp TA nhanh; đổi 12 tên nút và tách nhãn đơn nháp, ADR-0166) — không migration — triển khai 2026-11-04 16:40 giờ Việt Nam

Ghi từ khối tóm tắt của `npm run trien-khai` (chủ tự chạy) và lệnh chỉ đọc của phiên hoa hồng:
- Commit `origin/main`: `5a89ebae`. Worker Version ID: `c6c57d2b-1921-4173-938e-a832a2b21b02`. e2e: xanh 82/82. Cổng phiên bản trước và sau deploy: ĐẠT. GET công khai sau deploy: `version` 2.61.
- **`audit-invariants --db remote`: ĐẠT, ba cảnh báo như 2.60:** `R-VC-14` 7 xe thiếu giấy tờ là điều kiện xuất bến; `R-CTL-1` 9 dịch vụ chưa phân nhóm; `R-DSP-2b` một người phụ trách đang mở có tài khoản đã ngưng, nên giao lại đơn (chưa xem là đơn nào).
- **Chế độ bảo trì đã tắt** (GET công khai 4/11 sau deploy: `maintenance.on` false), nên người dùng thật nhận bản này ngay.
- **Phiên mở thử bằng Chrome của chủ, tài khoản Toàn quyền, chỉ xem, không lưu:** màn hiện 8 hồ sơ, đều có tài khoản; ô chọn có đủ TA1 đến TA6; mở rồi đóng bảng chọn cấp, dòng không đổi. Khách vãng lai gọi route đọc nhận 401.
- **Chưa kiểm:** lệnh Lưu trên production (chủ tự nghiệm thu); hồ sơ chưa có tài khoản trên production (hiện chưa có hồ sơ nào như vậy mang vai được hưởng); iPhone thật; vai Kế toán trên production; hàng nghìn hồ sơ.
- **Việc kế tiếp:** `docs/superpowers/plans/2026-11-03-hoan-thien-hoa-hong-bang-viec.md`.

## (Cũ) TRẠNG THÁI TRIỂN KHAI — Phiên bản 2.60 ĐÃ LÊN PRODUCTION (công ty lữ hành và đối tác chưa có tài khoản gắn vai ở Danh bạ, hưởng hoa hồng theo cấp, ADR-0155 Đ1, C3, C4, C6) — không migration — triển khai 2026-11-04 14:04 giờ Việt Nam

Ghi từ khối tóm tắt của `npm run trien-khai` (chủ tự chạy) và lệnh chỉ đọc của phiên chiết khấu:
- Commit `origin/main`: `c7ba67e7`. Worker Version ID: `825b3994-769a-4984-87b0-79313c0957fb`. Cổng phiên bản trước và sau deploy: ĐẠT. GET công khai sau deploy: `version` 2.60.
- **e2e: ĐỎ, 1/82 (`xoa-an-danh`); chủ chọn tiếp tục.** Dòng báo lỗi đã trôi khỏi màn hình nên chưa rõ nguyên nhân. Phiên chạy lại trên `c7ba67e7` ba lần đều xanh: chạy riêng; cùng các kịch bản hồ sơ; đúng dãy kịch bản đứng trước nó trong nhóm 2 với `E2E_SONG_SONG=1`. Chưa tái hiện với cả 82 kịch bản song song. Nghi tải máy, chưa chứng minh.
- **`audit-invariants --db remote`: ĐẠT, ba cảnh báo.** `R-VC-14` 7 xe thiếu giấy tờ là điều kiện xuất bến; `R-CTL-1` 9 dịch vụ chưa phân nhóm; **mới so với 2.59:** `R-DSP-2b` một người phụ trách đang mở có tài khoản đã ngưng, nên giao lại đơn (chưa xem là đơn nào).
- **Lời chủ 4/11:** «Duyệt cả ba» (ADR-0155); «Nêu tên người lập» (đơn nháp chặn gỡ vai trò; ngoại lệ hẹp của ADR-0135 Đ1, ghi ở bảng việc hoa hồng).
- **Chế độ bảo trì đang bật** tới 2026-11-05 22:26 giờ Việt Nam (GET công khai sau deploy).
- **Chưa kiểm:** iPhone thật; dòng cảnh báo trên phiếu phân định chưa nhìn trên màn hình; chưa có công ty lữ hành thật gắn vai trên production.

## (Cũ) TRẠNG THÁI TRIỂN KHAI — Phiên bản 2.59 ĐÃ LÊN PRODUCTION (tin «số dư của bạn đổi» tới Đối tác và Tài xế đối tác, ADR-0092 Đ5d, ADR-0115 điều 5) — không migration — triển khai 2026-11-04 07:05 giờ Việt Nam

Ghi từ khối tóm tắt của `npm run trien-khai` (chủ tự chạy) và lệnh chỉ đọc của phiên chiết khấu:
- Commit `origin/main`: `aa4086f6`. Worker Version ID: `83d4f17c-2388-452c-b1ef-7e64bc6c8339`. e2e xanh. Cổng phiên bản trước và sau deploy: ĐẠT. GET công khai 4/11 07:20: `version` 2.59; `wrangler d1 migrations list --remote`: không còn migration chờ.
- **`audit-invariants --db remote`: ĐẠT.** Hai cảnh báo như bản trước: `R-VC-14` 7 xe thiếu giấy tờ là điều kiện xuất bến; `R-CTL-1` 9 dịch vụ chưa phân nhóm.
- **Cùng lần nhập:** hạn diễn tập khôi phục `HC-5.19` dời sang 2026-11-30, do chủ quyết.
- **Chủ 4/11 thấy dòng nhật ký thay đổi và hỏi vì sao ngoài kế hoạch.** Bản sửa này là phần còn thiếu của `TNV-G4`, AI làm rồi mới báo. Sau khi được giải thích, chủ chọn, nguyên văn: «Giữ tin báo».
- **Chế độ bảo trì đang bật** tới 2026-11-05 22:26 giờ Việt Nam (GET công khai 4/11 07:20).
- **Chưa kiểm:** iPhone thật; chủ chưa thử tin này trên tài khoản đối tác; số tin số dư phát từ 2/11 sẽ hiện chưa đọc cho đối tác.
- **`TNV-G3`, `TNV-G4` đã đóng 2026-11-04** sau khi người kiểm độc lập đối chiếu trên mã đã phát hành `aa4086f6`; chưa có người dùng thật chạy bản này vì đang bảo trì.
- **Việc kế tiếp:** `docs/superpowers/plans/2026-11-03-hoan-thien-hoa-hong-bang-viec.md`.

## (Cũ) TRẠNG THÁI TRIỂN KHAI — Phiên bản 2.58 ĐÃ LÊN PRODUCTION (phân định trách nhiệm ADR-0116, cảnh báo khoản thu giống nhau, Khách đặt cọc trước ADR-0159, mục Hướng dẫn riêng, chính sách chiết khấu bốn trục ADR-0161) — migration `0135`, `0136`, `0137` — triển khai 2026-11-03 22:20 giờ Việt Nam

Ghi từ khối tóm tắt của `npm run trien-khai` (chủ tự chạy) và ô Terminal của phiên chiết khấu:
- Commit `origin/main`: `8e6de707`. Worker Version ID: `58cfe2c1-9699-48c7-a595-7eaa58263f3b`. Điểm khôi phục Time Travel trước khi áp: `00002169-00000000-00005118-b6957c4775c2654ffbc428cadf2a1306`. Cổng phiên bản trước và sau deploy: ĐẠT. e2e: xanh.
- **`audit-invariants --db remote`: ĐẠT**, gồm `R-ORD-DC1` theo định nghĩa trần mới (ADR-0161). Hai cảnh báo: `R-VC-14` 7 xe thiếu giấy tờ là điều kiện xuất bến; `R-CTL-1` 9 dịch vụ chưa phân nhóm.
- **Lên trước diễn tập khôi phục, do chủ quyết:** ADR-0159 và `xay_tren_cho_phep` ghi «chỉ phát hành sau diễn tập». Chủ 3/11, nguyên văn: «để diễn tập sau, giờ là lúc cần hoàn thiện phân hệ hoa hồng», rồi tự chạy lệnh. Hạn `HC-5.19` dời sang 2026-11-30, xem `docs/quyen-hoan.json`.
- **Chưa kiểm:** iPhone thật; chủ chưa thử bản này. Nhật ký thay đổi của 2.58 còn ghi ngày tạm 2026-11-02, không ảnh hưởng cổng phiên bản; lần phát hành sau không cần sửa lại.
- **Việc kế tiếp:** `docs/superpowers/plans/2026-11-03-hoan-thien-hoa-hong-bang-viec.md`. `TNV-G3`, `TNV-G4` chỉ đóng sau khi người kiểm đối chiếu trên bản đã phát hành.

## (Cũ) TRẠNG THÁI TRIỂN KHAI — Phiên bản 2.57 ĐÃ LÊN PRODUCTION (gộp vé điện tử 2.55, đặt vé đối tác lượt 1 bản 2.56, lượt 2 bản 2.57: đơn đối tác không nhập giờ đón, văn phòng chốt giờ; công tắc ẩn thông tin khách; cột Cấp độ đại lý và bộ lọc ở Quản lý tài khoản; hai thẻ ở Hoa hồng) — migration `0131`–`0134` — triển khai 2026-11-02 17:46 (giờ VN)

Ghi 2/11/2026 từ khối tóm tắt của `npm run trien-khai` (chủ chạy `day-len` nhánh `claude/dat-ve-luot-2` + `trien-khai`) và lệnh CHỈ ĐỌC của phiên thi công (sổ `docs/superpowers/plans/2026-11-02-dat-ve-doi-tac-luot-2-thi-cong-nhat-ky.md`):
- Commit `origin/main`: `acfb09e7`. Worker Version ID: `21b7bef4-5672-419d-b611-e6237353d89e`. Điểm khôi phục Time Travel trước khi áp: `00002045-00000002-00005117-3cd61fe792f36704fc0ba75c2e4f2fdc`. Cổng phiên bản trước và sau deploy: ĐẠT. `wrangler d1 migrations list --remote`: không còn gì để áp.
- e2e 79/80: đỏ duy nhất H5 với bốn route `gui-don`, `quyet-dinh`, `money-edit`, `handler-money-edit` thiếu tên ở `GHI_NHIEU_LAN`; chủ chọn «c» đi tiếp. Bản sửa danh sách (`cd5abc2a`, `4c46a67b`, phiên vé điện tử) đã ở `main` máy nhưng lúc ghi CHƯA lên `origin/main`; chỉ đổi danh sách và bài kiểm, không cần triển khai lại.
- **`audit-invariants --db remote`: KHÔNG ĐẠT** — `R-PRC-2` 98 vi phạm, cùng con số đã ghi từ bản 2.54 (nguồn đã tra 31/10: bốn loại đối tác thử do chủ tắt, xem mục 2.54 ngay dưới; lần này chưa đối chiếu lại từng dòng). Cảnh báo: đơn còn lần thu người thu chưa rõ 22, `R-ORD-DC1w` 1, `R-VC-14` 7, `R-ORD-9` 1, `R-CTL-1` 9. `R-ORD-17w` và các `R-VDT-*` đạt.
- **Sau đó, 2/11 tối: đã xoá một lần dữ liệu thử (ADR-0158), chủ tự chạy, không cần triển khai.** Trước khi xoá: 157 đơn, 103 phiếu thu, 15 chuyến, 0 vé đã cấp, 630 dòng nhật ký gắn đơn, 104 mức hoa hồng, 7 cấp. Sau khi xoá: các số đó đều 0; 36 tài khoản, 49 hồ sơ, 547 trigger, không sót bảng tạm. `audit-invariants --db remote`: mọi bất biến đạt, `R-PRC-2` hết, 2 cảnh báo `R-VC-14` (7), `R-CTL-1` (9). Điểm khôi phục ngay trước khi xoá: `00002059-00000000-00005117-c41a3e709614bb001089d21014004651`. **Hiện chưa có cấp độ đại lý và mức hoa hồng; Kế toán phải nhập lại trước khi đối tác đặt vé.**
- GET công khai sau triển khai: `/login` 200; `/api/orders`, `/api/pricing/cap-hien-hanh`, `/api/cai-dat/an-thong-tin-khach` khi chưa đăng nhập đều 401. Chưa thử đăng nhập trên production.
- **Triển khai lại cùng bản 2.57, 2026-11-02 19:13** (chủ chạy `trien-khai`, chọn «c» ở cổng phiên bản trước deploy vì số bản không đổi): commit `4c46a67b`, Worker Version ID `b495cec7-be84-456e-966a-f7ae52a23080`; e2e xanh (H5 hết đỏ); không có migration; cổng sau deploy ĐẠT; `audit-invariants --db remote` vẫn KHÔNG ĐẠT vì `R-PRC-2` 98 vi phạm cũ, cảnh báo như trên, mọi `R-VDT-*` đạt. Người kiểm độc lập ĐẠT, chi tiết ở `docs/superpowers/plans/2026-11-02-adr-0156-thi-cong-nhat-ky.md`.

## (Cũ) TRẠNG THÁI TRIỂN KHAI — Phiên bản 2.54 ĐÃ LÊN PRODUCTION (Điều 5.26 mã định danh; nút «Sửa» tên và ghi chú cho loại đối tác và cấp đại lý; tên vai bên ngoài ở màn tài khoản đọc từ CSDL) — migration `0130` — triển khai 2026-10-31 19:49 (giờ VN)

Ghi 31/10/2026 từ khối tóm tắt của `npm run trien-khai` (chủ chạy `day-len` nhánh `claude/super-admin-delete-order-button-eaea12` + `trien-khai`; kế hoạch `docs/superpowers/plans/2026-10-31-ma-dinh-danh-va-sua-loai-doi-tac.md`, sổ thi công `…-ma-dinh-danh-thi-cong-nhat-ky.md`):
- Commit `main` = `origin/main`: `2180b0a4`. Worker Version ID: `b1b7fbf6-82b4-404d-b7dd-6ef4adb30c5f`. Điểm khôi phục Time Travel trước khi áp: `00001ec9-00000004-00005115-be54fb41c369ae38941af2d0bd6b9fbb`.
- `npm test` 6971 đạt, 0 đỏ; e2e đủ bộ xanh; migration đã áp: `0130_ghi_chu_va_dau_vet_loai_cap.sql`. Cổng phiên bản trước và sau deploy: ĐẠT. `GET /api/auth/config` → `version 2.54`, bảo trì TẮT.
- **`audit-invariants --db remote`: KHÔNG ĐẠT** — `R-PRC-2` 98 vi phạm (dòng mức hoa hồng còn hiệu lực theo loại đối tác đã tắt, hoặc trỏ cấp không tồn tại); cảnh báo cũ `R-ORD-9` (1), `R-CTL-1` (9). Bản này không đụng `prc_beneficiary_role` hay `prc_commission_rule` (migration `0130` chỉ thêm cột) — **đã tra 31/10 (lệnh chỉ đọc chủ chạy):** nguồn là bốn loại đối tác thử «Đối tác TA1», «Lữ hành TA2», «Lễ tân TA3», «HDV TA4» (LD_JUJURAFN, LD_IRVXLDKL, LD_ZQZTYMPF, LD_EPNWLOUL) do chủ TẮT lúc 14:52–14:53 giờ VN 31/10 (trước lần triển khai 19:49), mỗi loại còn 24–26 dòng mức đang hiệu lực; tắt loại không tự đóng mức (thiết kế ADR-0117) — không do bản 2.54. Xử lý: Kế toán đóng các dòng mức đó, hoặc bật lại loại. Lệnh tra chỉ đọc (chủ chạy): `npx wrangler d1 execute tourdao-sales-db --remote --command "SELECT r.target_role_code AS loai, b.active AS dang_bat, count(*) AS so_dong FROM prc_commission_rule r LEFT JOIN prc_beneficiary_role b ON b.role_type_code = r.target_role_code WHERE r.target_role_code IS NOT NULL AND r.voided_at IS NULL AND (r.valid_to_date IS NULL OR r.valid_to_date >= '2026-10-31') AND r.target_role_code NOT IN (SELECT role_type_code FROM v_prc_beneficiary_role) GROUP BY 1, 2"`. Dữ liệu production hiện là dữ liệu thử.

## (Cũ) TRẠNG THÁI TRIỂN KHAI — Phiên bản 2.46 ĐÃ LÊN PRODUCTION (Hoa hồng đối tác: nút «Sửa» cho lần áp dụng chính sách theo loại và chính sách riêng của đại lý SẮP bắt đầu; nút «Xem lịch sử» hiện các lần đã ngừng / đã huỷ, chỉ để xem — ADR-0148 Đ1 phần N5) — KHÔNG migration — triển khai 2026-10-29 15:31 (giờ VN)

Ghi 29/10/2026 từ khối tóm tắt của `npm run trien-khai` (chủ chạy `day-len` nhánh `claude/sua-muc-n5-bcfa1e` + `trien-khai`) và lệnh CHỈ ĐỌC của phiên kế hoạch (kế hoạch `docs/superpowers/plans/2026-10-29-sua-muc-n5-ke-hoach.md`; sổ thi công `…-sua-muc-n5-thi-cong-nhat-ky.md`):
- Commit `main` = `origin/main`: `f8e9bd25`. Worker Version ID: `4992102d-7923-4174-bfb9-7345243fce0b`. Điểm khôi phục Time Travel: không còn trong phần đầu ra đọc lại được (không có migration nên không cần).
- e2e 78/78 xanh; `npm test` 6632 bài, 0 đỏ; migration đã áp: không có. Cổng phiên bản trước và sau deploy: ĐẠT. `audit-invariants --db remote`: «Mọi bất biến đạt, 5 cảnh báo» (kể cả `R-PRC-7`).
- `GET /api/auth/config` → `version 2.46`; **bảo trì vẫn BẬT** (`endsAt` 2026-10-31T14:48Z) — bật từ trước, không do lần phát hành này.
- Bản 2.45 (ADR-0149 Đ1 «Được đón không» theo dịch vụ, migration `0127`) đã lên production trước lần này nhưng không có mục trạng thái trong sổ này: `wrangler deployments list` cho thấy lần deploy 14:04 (Worker `ba3d7b56-0547-4a0e-9395-c794c1d6d263`) giữa 2.44 và 2.46; `d1 migrations list --remote` lúc phiên kế hoạch nghiệm thu N5 (trước lần deploy 15:31) đã «No migrations to apply!».
- Đổi hợp đồng (thêm, không đổi): `GET /api/pricing/ho-so/:id/hoa-hong` trả thêm `ganRieng` (lịch sử gắn riêng, kể cả dòng huỷ; KHÔNG lý do sửa vì Bán hàng cũng đọc khối này). Route, quyền không đổi.
- Nghiệm thu: phiên kế hoạch tự chạy lại 132 bài N5 + typecheck trên nhánh; người kiểm độc lập ĐẠT. Chưa bấm «Sửa» trên production (bấm là ghi thật), chưa thử iPhone thật. Còn chờ chủ: NO-N5-4 (chữ «Chưa áp dụng cho loại nào» cạnh dòng «Sắp áp dụng»), nợ NO-N5-1…3.
- **Hoàn tác:** `wrangler rollback` về `ba3d7b56` (2.45) an toàn — 2.46 không đổi dữ liệu.

## ĐÃ TRIỂN KHAI 2026-11-17 (bản 3.15): Đăng ký đợt 2 — MỘT lần phát hành gộp lần A, B1, B2 (ADR-0212, ADR-0213: phiếu có phần tổ chức; người quản lý tổ chức, tư cách khi lập đơn, Công ty lữ hành; mời thành viên, mã vào tổ chức, chế độ thành viên, thành viên gửi người quản lý); migration `0174_dang_ky_to_chuc`, `0175_dang_ky_quan_ly_to_chuc`, `0176_to_chuc_thanh_vien`; mục nhật ký 3.15 — RUNBOOK

Ghi 17/11/2026, nhánh `claude/phat-hanh-dang-ky-dot-2-ff8797` (cắt từ `claude/account-signup-approval-flow-ee612c` tại `afd7eb741`, đã gộp `main` `941513585`). Chủ chốt 17/11 «Gộp cả ba»: ba runbook riêng của lần A, B1, B2 gộp thành khối này. Đã triển khai 17/11/2026 14:07 (xem mục trạng thái ở đầu tệp); đoạn dưới giữ nguyên như lúc soạn. **Lần này CẦN triển khai và CÓ BA migration**, áp đúng thứ tự `0174` → `0175` → `0176` (wrangler tự áp theo tên; số lớn nhất ở `main` lúc gộp là `0173`, không nhánh / bản làm việc riêng nào khác mang `0174`–`0176`).
- **Bước A.0 (đã làm trên nhánh):** MỘT mục 3.15 (ngày 2026-11-17) ở `src/shared/changelog.ts`, gộp lời thường của ba mục tạm cũ (3.13 lần A, 3.14 lần B1, 3.15 lần B2). `main` lúc gộp mang 3.13 (phí đưa đón do văn phòng chọn) và 3.14 (sửa chữ màn Phí đưa đón). Nhánh khác nhập trước thì đặt lại số và ngày theo `node scripts/kiem-phien-ban.mjs`.
- **Ba migration làm gì:**
  - `0174` chỉ thêm cột, bảng, chỉ mục, nhưng **tạo lại (DROP + CREATE) trigger và view** của `parties` và `dang-ky` (trong đó `v_pty_verification_facts`, hai view chính sách riêng tư, trigger khớp phiếu–phần tổ chức). Thêm cột `pty_privacy_policy.covers_org_data` (mặc định 0).
  - `0175` thêm dòng danh mục (hai loại liên kết «Người quản lý của», «Thành viên của»), cột (`pty_party_relationship.replaced_by_id`, `notice_state`; `audit_log.acting_party_id`; `orders.acting_party_id`, `acting_link_kind`), bảng yêu cầu chuyển quyền, chỉ mục, view và trigger; **tạo lại trigger** `lc1c_stf_permission_partner_needs_role` và `orders_delivered_lock`. Đơn nháp cũ có tư cách rỗng và chạy như hôm nay.
  - `0176` chỉ THÊM: bảng lời mời `pty_org_invite` + dòng chính sách trần lời mời gieo sẵn `pty_org_invite_policy`, cột `dk_registration.invite_id`, bảng chế độ thành viên `pty_org_member_mode`, bảng «chờ người quản lý» `ord_member_submit` (trạng thái đóng gồm cả «Đơn đã huỷ» `DON_HUY`), hai view (`v_ord_member_submit_open`, `v_aud_order_notice_direct`), chỉ mục và trigger của các bảng mới.
  - Không migration nào sửa dòng dữ liệu cũ.
- **Điều kiện trước cho chủ (lời thường):**
  1. **Đừng tích ô «Thu thông tin tổ chức»** khi đăng chính sách riêng tư, cho tới khi luật sư soát xong phần thêm `docs/superpowers/specs/2026-11-16-chinh-sach-rieng-tu-ban-nhap/PHAN-THEM-TO-CHUC.md` và phần đó đã vào một bản chính sách được đăng. Chưa tích thì phần tổ chức của phiếu đăng ký ẨN hẳn, máy chủ từ chối phiếu có phần tổ chức; người đăng ký không thấy gì khác. Phần thêm này cũng phải nói số điện thoại trên lời mời được ẩn danh 30 ngày sau khi lời mời kết thúc.
  2. **Soát các tài khoản công ty lữ hành đang có:** máy KHÔNG tự chuyển ai thành người quản lý. Chủ xem từng tổ chức đang dùng Nền tảng rồi nhờ văn phòng giao người quản lý ở hồ sơ tổ chức. Tổ chức chưa có người quản lý thì chưa ai lập đơn thay mặt tổ chức, chưa mời được thành viên, thành viên chưa gửi người quản lý được (vẫn soạn nháp được); đơn đang có không bị ảnh hưởng.
  3. Sau triển khai, **mọi hồ sơ tổ chức đang có hiện «Chưa xác minh»**. Đây chỉ là nhãn, không khoá việc gì; Quản trị xác minh dần khi cần.
  4. Người quản lý chỉ xem và gửi đơn của tổ chức; sửa, huỷ, gửi vé đơn người khác vẫn do người lập làm. Thành viên không bao giờ gửi thẳng lên Tour Đảo, chỉ người quản lý gửi. Tiền khai cọc trên nháp thành viên vẫn đứng tên người lập khi người quản lý gửi lên (hành vi ghim, chờ chủ).
  5. Mặc định mọi tổ chức ở chế độ «Soạn và gửi người quản lý xác nhận»; muốn «Chỉ soạn» thì người quản lý hoặc Toàn quyền đổi. Mã mời chỉ hiện một lần; quên mã thì huỷ lời mời và tạo lời mời mới.
  6. Các điều kiện của đợt 1 (kho R2 `HO_SO`, `TURNSTILE_SECRET_KEY`, thư báo, chính sách riêng tư thật) vẫn áp nếu bật «Nhận đăng ký mới».
- **Xây trên chỗ cho phép:** phát hành TRƯỚC diễn tập khôi phục 25/11 theo quyết định của chủ 16/11 (khoá `xay_tren_cho_phep_adr_0212_0213` ở `docs/quyen-hoan.json`). Hai migration tạo lại trigger đang chạy, nên nếu phải khôi phục D1 thì còn phải triển khai lại bản mã trước đó — bước chưa ai diễn tập (HC-5.19).
- **Ba câu chủ đã quyết 17/11/2026 (nguyên văn «Áp cả ba»):** (1) huỷ đơn khi nháp còn chờ người quản lý ⇒ dòng chờ đóng «Đơn đã huỷ» (`DON_HUY`) trong cùng lô huỷ; (2) nháp tư cách người quản lý của người quản lý cũ sau chuyển quyền: giữ như hiện nay (chỉ huỷ được, người mới không thấy), ghi BACKLOG mục 73; (3) thành viên A mở đơn đã gửi lên của thành viên B cùng tổ chức ⇒ 404 như đơn không tồn tại.
- **Chữ mới chờ chủ chọn (đang dùng tạm; tên nút đã khai «chờ chọn» ở bảng tham chiếu):** nút «Tạo lời mời», «Huỷ lời mời», «Lưu chế độ», «Nhận», «Gửi người quản lý xác nhận», «Rút lại» (gửi người quản lý), «Trả lại»; mục «Mời thành viên», «Lời mời chưa dùng», «Lời mời vào tổ chức», «Mã vào tổ chức (không bắt buộc)», «Nháp chờ»; năm lý do trả lại «Sai dịch vụ», «Sai ngày», «Sai số khách», «Khách không đặt nữa», «Lý do khác»; câu trang đơn «Đơn đang chờ người quản lý của tổ chức xác nhận…», «Người quản lý đã gửi đơn lên Tour Đảo. Đơn đang chờ kiểm vé.», «Người quản lý đã trả lại đơn. Lý do: …»; trạng thái Nháp chờ «Thành viên đang soạn» / «Đang chờ bạn xác nhận» / «Đã gửi lên, đang chờ kiểm vé»; tin «Đơn X đang chờ bạn xác nhận», «Người quản lý đã trả lại đơn X», «Người quản lý đã gửi đơn X lên Tour Đảo».
- **Ghi lại lúc triển khai** (người phát hành): Worker Version ID bản đang chạy TRƯỚC lần này `<chưa ghi lại lúc triển khai; lấy từ wrangler deployments list nếu cần lùi>`, và MỘT điểm khôi phục Time Travel `00002d3b-00000004-00005126-e4ee9a1a9ca29dabb25656e7de1553f0` (ghi trước khi áp 0174) — điểm này đứng trước cả ba migration nên dùng chung cho cả lần phát hành.
- **Hoàn tác (thứ tự bắt buộc)** — lý do: mã cũ chạy được trên CSDL đã thêm cột / bảng, còn mã mới KHÔNG chạy đúng trên CSDL cũ, nên lùi mã trước, khôi phục dữ liệu sau; chế độ bảo trì giữ hai khoảng trống đó không ai ghi. Ba migration ngược thứ tự là `0176` → `0175` → `0174`; vì cả ba lên cùng một lần, MỘT lần khôi phục về điểm ghi trước `0174` lùi cả ba cùng lúc (kể cả khi lần áp dừng giữa chừng, ví dụ `0174` đã áp mà `0175` hỏng).
  1. Bật chế độ bảo trì (trang Tôi › Chế độ bảo trì).
  2. Lùi mã (đứng ở thư mục dự án; kiểm cú pháp bằng `npx wrangler rollback --help`):
     ```
     CI=1 npx wrangler rollback <mã phiên bản trước>
     ```
  3. Khôi phục D1 về điểm đã ghi trước khi áp `0174`:
     ```
     CI=1 npx wrangler d1 time-travel restore tourdao-sales-db --bookmark=<điểm khôi phục>
     ```
  4. Công tắc bảo trì nằm trong D1 nên bước 3 có thể đưa nó về trạng thái cũ: bật lại bảo trì nếu cần, rồi chạy `node scripts/audit-invariants.mjs --db remote` (phải thoát 0).
  5. Tắt chế độ bảo trì.
  Phiếu, hồ sơ, liên kết quản lý / thành viên, yêu cầu chuyển quyền, lời mời, chế độ thành viên, đơn có tư cách và nháp đã gửi người quản lý sinh sau điểm khôi phục mất cùng nhau; người đăng ký gửi lại được, người được mời được mời lại. Bước này **chưa từng diễn tập** (HC-5.19).
- **Kiểm đã có:** ba lần thi công đều có người kiểm độc lập báo đạt trên nhánh nguồn (sổ `docs/superpowers/plans/2026-11-16-dang-ky-dot-2-thi-cong-nhat-ky.md`; kịch bản Chrome `to-chuc-b2-smoke.mjs` 22/22 bước). Bộ kiểm sau khi gộp `main` ghi ở lần lưu của nhánh phát hành. Người phát hành vẫn chạy lại cổng của `npm run trien-khai`.

## ĐANG CHỜ NHẬP: Đăng ký đối tác tự phục vụ, đợt 1 (ADR-0206 … ADR-0210, Hiến chương 5.29); migration `0170_dang_ky`, `0171_tep_cho_dang_ky`, `0172_cap_mac_dinh_dang_ky`; mục nhật ký 3.11 (tách khỏi 3.10: production đã lên 3.10 ngày 16/11 nên cổng phiên bản dừng lần `trien-khai` đầu) — RUNBOOK

Ghi 16/11/2026, nhánh `claude/account-signup-approval-flow-ee612c` (worktree `soan-adr-a-b-ed0d40`; đã nhập `main` `aceda8584` có `0169`). Chưa làm bước nào trên production. **Lần này CẦN triển khai và CÓ BA migration**, áp theo thứ tự tên: `0170_dang_ky` (tám bảng `dk_*`, gieo MỘT dòng chính sách với công tắc **Tắt**), `0171_tep_cho_dang_ky` (tệp chờ của phiếu, mục xác minh bắt buộc, bốn view, trigger đổi tên ⇒ «Cần xác minh lại»), `0172_cap_mac_dinh_dang_ky` (bảng «Cấp cho đối tác tự đăng ký», không gieo dòng). Ba tệp soạn dưới số 0167, 0168, 0170 và đổi số 16/11 khi nhập `main`; chưa tệp nào lên `main` hay production. Ba migration chỉ THÊM bảng / view / trigger, riêng trigger `pty_person_name_reverify` chạy cho mọi lần đổi tên người từ nay (hồ sơ đã xác minh HO_TEN đổi tên ⇒ «Cần xác minh lại»).
- **Bước A.0 (làm 16/11, sửa lần hai cùng ngày):** gạch của đợt này nằm ở mục 3.11 của `src/shared/changelog.ts`, ngày 2026-11-16. Lần `trien-khai` đầu bị cổng phiên bản dừng («bản ở máy 3.10 không mới hơn production 3.10») vì bản 3.10 đã lên production trong lúc chờ; gạch đăng ký được tách ra khỏi mục 3.10 (mục 3.10 giữ nguyên như đang chạy). Người phát hành kiểm lại số lúc triển khai bằng `GET /api/auth/config`.
- **Công tắc «Nhận đăng ký mới» gieo TẮT.** Sau triển khai không ai gửi được phiếu mới; lối «Đăng ký làm đối tác» ở màn Đăng nhập vẫn HIỆN ngay (trang `/dang-ky` nói «Tour Đảo tạm ngừng nhận đăng ký mới.»). Toàn quyền bật ở Quản lý tài khoản › khối «Nhận đăng ký mới».
- **Không mở đăng ký trước khi đăng chính sách riêng tư thật** (bản luật sư duyệt). Máy chủ nay TỪ CHỐI mở khi chưa có chính sách riêng tư đang hiệu lực (409 `no_privacy_policy`), nhưng nếu production đang có một bản thử thì máy chủ không phân biệt được — chủ tự kiểm nội dung bản đang hiệu lực trước khi bật.
- **Kho R2 `HO_SO`** (`tourdao-sales-ho-so`, binding đã có ở `wrangler.jsonc` từ ADR-0123): ảnh căn cước của phiếu vào đây. Bắt buộc có trước khi bật công tắc; kiểm bằng lệnh chỉ đọc `npx wrangler r2 bucket list` (phải thấy `tourdao-sales-ho-so`). Thiếu kho thì ảnh không lưu được (lần tải báo lỗi, dòng ảnh còn «tải dở dang»).
- **Bí mật `TURNSTILE_SECRET_KEY` BẮT BUỘC cho đăng ký** (khác màn Đăng nhập, nơi thiếu khoá thì bỏ qua kiểm): thiếu khoá thì `POST /api/dang-ky/ma` trả **503** «Tạm ngừng nhận đăng ký» cho mọi người — không ai xin được mã (ADR-0206 Đ8, `xin-ma-route.ts`). Production đã có khoá này cho màn Đăng nhập; kiểm bằng lệnh chỉ đọc `npx wrangler secret list` (phải thấy `TURNSTILE_SECRET_KEY`) trước khi bật công tắc. Khoá site (`TURNSTILE_SITE_KEY`, ở `vars`) đi cùng mã.
- **Thư mã xác nhận và ba thư báo** («cần bổ sung», «đã được duyệt», «không được duyệt» — ADR-0206 Đ13, rà soát cuối 16/11) dùng lại Email Service: binding `EMAIL` (`send_email` ở `wrangler.jsonc`) và bí mật CÓ SẴN `FEEDBACK_MAIL_FROM` (địa chỉ người gửi; `src/shared/gui-thu.ts` `cauHinhThu`). KHÔNG cần `FEEDBACK_NOTIFY_EMAIL`, không cần bí mật mới. Thiếu một trong hai thì máy chủ không gửi thư (ghi `dk_mail_failed`): người đăng ký không nhận được mã; thư báo hiện «Thư chưa gửi được» ở hàng chờ, gửi lại bằng «Gửi lại thư» (thư đã duyệt: «Gửi lại lời mời»). Thư thật CHƯA thử trên production (TRINH-CHU).
- **Tác nhân `DON_PHIEU_DANG_KY`** chạy trong Cron có sẵn (`*/15 * * * *`, `src/index.ts` `scheduled`): cho phiếu bỏ dở hết hạn, ẩn danh phiếu kết thúc sau số ngày của chính sách (30), ẩn danh danh tính của phiếu đã duyệt quá hạn kích hoạt + ân hạn (30 ngày), xoá kho ảnh đã quyết gỡ, xoá mã email / lượt tải cũ. Mỗi lượt có việc ghi MỘT dòng nhật ký `agent_code = DON_PHIEU_DANG_KY` chỉ có số đếm. Không cần cấu hình thêm.
- **Mười một việc CHỦ ĐÃ DUYỆT 16/11/2026 («Duyệt theo khuyến nghị»; trước đó chờ chủ duyệt)** (danh sách đủ theo người kiểm toàn nhánh 16/11, `final-review.md` «Owner-gated items»; dòng tương ứng ở `docs/SO-HANG-RAO.md`):
  1. `src/xoa-mot-lenh-co-ten.test.ts` (2)/(2b): danh sách câu được đặt `erased_at` trên bảng `dk_*` (`DK_TEN_DUOC_PHEP`) nay có BA tên; kèm câu ẩn danh bản khai lúc duyệt dùng lại cho tác nhân dọn phiếu (dòng «Lớp 1»).
  2. `src/architecture.test.ts` `XOA_CUNG_KY_THUAT`: hai câu xoá cứng có tên của bảng kỹ thuật (`dk_email_code`, `dk_upload_attempt`).
  3. Bản chụp quyền của vai Quản lý bán hàng (`quan-ly-ban-hang`) nay gồm ô `partner.signup_tier.write`.
  4. Mục hoãn ở `docs/quyen-hoan.json` cho ô `verification.requirement.write` (chưa có route ghi), hạn 31/12/2026.
  5. Trần gói trang Đơn hàng `TRAN_ORDERS` = 114.528 byte mà gói đo được 114.890 (+362) — chủ duyệt nới 16/11/2026 («Duyệt theo khuyến nghị»); trần nay 114.890 (`src/goi-trang-nhe.test.ts`, có dòng ghi lời duyệt).
  6. Gỡ dấu xung đột gộp ở `docs/adr/README.md` (việc của điều phối, tệp luật).
  7. Cạnh phụ thuộc mới `dang-ky → maintenance` ở `ALLOWED_EDGES`.
  8. Hai con số nới của `src/kho-tep-ho-so.test.ts` (chỗ đọc kho 1→2, chỗ đặt kho 2→3; ngoại lệ có tên `tep-cho.ts`).
  9. Ngoại lệ `KHONG_DOI_KET_THUC_PHIEN` của `src/modules/accounts/phien-cung-lo.test.ts` (đặt PIN lần đầu cho tài khoản đang tắt).
  10. Dòng 5.29 (trạng thái và dòng bảng thi hành) ở `docs/ARCHITECTURE.md` do AI viết.
  11. (mới ở vòng sửa cuối 16/11, ngoài danh sách của người kiểm) Danh sách có tên `DK_THU` ở `src/route-write-guard.test.ts`: route «Gửi lại thư» không có chữ `party.view` ở thân route, cổng là `registration.queue.view`, ô theo bước kiểm trong `thu-bao.ts`.
  Câu chủ còn phải quyết (không chặn gộp nhưng cần trả lời): tài khoản «Chưa kích hoạt» sau hết ân hạn (đóng + nhả số điện thoại hay giữ — mã đang giữ, I-2), khớp HO_TEN đúng từng chữ, Nhân sự gán được mọi vai bên ngoài, phiếu CHỜ XÁC MINH / CHỜ DUYỆT không bao giờ hết hạn, tài khoản giữ cả Nhân sự lẫn Kế toán xác minh được (M-8).
- **Sau triển khai:** `audit-invariants --db remote` có thêm năm kiểm R-DK-1 … R-DK-5 (phải 0 vì chưa có phiếu nào). Thử thật trên iPhone (chụp căn cước bằng máy ảnh, ảnh HEIC, Face ID sau kích hoạt) CHƯA làm — việc của chủ trên bản thử `node scripts/dev-iphone.mjs` trước khi bật công tắc.
- **Hoàn tác:** `wrangler rollback` an toàn khi công tắc còn Tắt (mã cũ không đọc bảng `dk_*`; bảng thừa không hại). Đã có phiếu thì lùi mã làm người đăng ký mất trang của mình, tài khoản «Chưa kích hoạt» vẫn tắt — bật lại công tắc sau khi lên lại bản mới. Migration không lùi (chỉ thêm).
- **Kiểm đã có (16/11, máy):** typecheck ba phần; `npm test` đủ bộ một lần (kết quả ở báo cáo Task 13); `npm run test:e2e -- dang-ky` xanh trên D1 tạm; `audit-invariants --strict` trên D1 tạm sau kịch bản: mọi bất biến đạt. Người kiểm độc lập toàn nhánh do người điều phối chạy (kết luận CHƯA ĐẠT, năm việc Important); vòng sửa cuối 16/11 (thư báo, «Trả về xác minh», hàng chờ, các mục nhỏ) — kết quả ở `.superpowers/sdd/2026-11-15-dang-ky-dot-1-ke-hoach/final-fix-report.md`.

## (ĐÃ LÊN 3.9, 15/11) Phí đưa đón, Đợt C — đưa phí vào đơn (ADR-0147 Đ3, ADR-0203 ĐB2–ĐB3); migration `0169_phi_don_tren_don`

Ghi 15/11/2026, nhánh `claude/jolly-kepler-fffdb4` (worktree `two-factor-auth-expiry-328f96`). Chưa làm bước nào trên production. **Lần này CẦN triển khai và CÓ MỘT migration** `0169_phi_don_tren_don` (chỉ thêm: cột loại dòng và cột chụp phí trên `order_item`, bảng chốt lô `ord_xac_nhan_phi_gac`, cờ `ord_confirm_request.transfer_fee_missing`, trigger chỉ siết). Số `0169` đã kiểm 15/11 (`main` lớn nhất `0166`; `0167`–`0168` thuộc nhánh đăng ký tài khoản chưa gộp) — nhánh nào gộp trước thì kiểm lại số.
- **Bước A.0 (mục nhật ký thay đổi, `src/shared/changelog.ts`) CHƯA làm** — người phát hành viết lúc triển khai. Thay đổi nhân viên thấy: đơn có lượt đưa đón có mục «Phí đưa đón» trên trang đơn và biên nhận (đơn chưa xác nhận ghi «dự kiến», mức 0 đồng ghi «Miễn phí»); biểu mẫu lập đơn ghi «Phí đưa đón — Tính khi lưu»; chặng chưa có mức thì không xác nhận được; màn Cấp độ đại lý có câu nhắc cấp cũng quyết định phí. Dòng phí trên đơn chỉ sinh khi có ngày bắt đầu áp; **nhưng dòng «Phí đưa đón — Tính khi lưu» của biểu mẫu và câu nhắc ở Cấp độ đại lý hiện ngay sau triển khai**, kể cả khi chưa đặt ngày (biểu mẫu không biết phí đang bật hay tắt) — xem câu chờ chủ ở nhật ký thi công.
- **Điều không đổi sau khi lên production nếu chưa đặt ngày bắt đầu áp:** không đơn nào có dòng phí, tiền mọi đơn như cũ (phí chỉ sinh khi có ngày áp). **Đặt ngày bắt đầu áp là quyết định của chủ** và có hiệu lực ngay với mọi đơn lưu nháp / xác nhận từ hôm đó; trước đó phải có mức chung cho mọi khu vực đang bật.
- **Câu chờ chủ:** xem mục «Câu chờ chủ» của `docs/superpowers/plans/2026-11-15-phi-don-dot-c-thi-cong-nhat-ky.md` (giảm sau khi giao có ăn vào phí không — Q1; câu báo trần giảm giá; dòng mới cho bảng kịch bản Chrome của `web/CLAUDE.md`).
- **Hoàn tác:** lùi mã bằng `wrangler rollback` an toàn khi CHƯA có đơn nào mang dòng phí (mã cũ không biết `line_kind`; chưa kiểm mã cũ hiện và tính đơn có dòng phí ra sao). Đã có đơn mang dòng phí thì đừng lùi mã: tắt phí bằng «Tắt phí đưa đón» (đơn đã xác nhận giữ phí đã chụp). D1 không có «down»; gỡ cột / bảng chỉ bằng migration SAU theo expand–contract.
- **Kiểm đã có:** typecheck, bài nhắm đúng và e2e lẻ của từng task (nhật ký thi công), kịch bản Chrome `phi-don-don-smoke` (có kiểm màu). Bộ kiểm đủ và người kiểm độc lập (việc tiền + dữ liệu) do người điều phối chạy — kết quả ghi ở nhật ký thi công mục «Kết quả bộ kiểm cuối». Chưa thử iPhone thật.

## ĐANG CHỜ NHẬP: Phí đưa đón, Đợt A + B (ADR-0147 Đ1–Đ2, ADR-0203 ĐB1–ĐB2); migration `0164_vung_don`, `0165_phi_don_bang`; mục nhật ký mới 3.7 (số tạm)

Ghi 15/11/2026, nhánh `claude/pickup-fee-pricing-plan-6eae32` (thi công trong worktree `fix-receipt-service-edit-4f4aae`). Chưa làm bước nào trên production: không áp migration remote, không triển khai. **Lần này CẦN triển khai (`npm run trien-khai`) và CÓ HAI migration** (chỉ thêm, nên áp trước mã là an toàn): `0164_vung_don` (bảng `loc_zone`, cột `loc_location.zone_code`, hai view công bố) và `0165_phi_don_bang` (bốn bảng `prc_transfer_fee_*`, không gieo dòng mức hay ngày bắt đầu áp). Số `0164`, `0165` đã kiểm lại ngày 15/11 sau khi gộp `main` vào nhánh: không trùng tệp nào trong `migrations/`; nhánh ADR-0199 còn giữ `0163` chưa gộp — khi nhánh đó hoặc nhánh nào khác gộp trước, kiểm lại số (`ls migrations` và `git ls-tree --name-only <nhánh> migrations/`), số đổi thì sửa mọi chỗ nhắc.
- **Bước A.0 (mục nhật ký thay đổi, `src/shared/changelog.ts`) đã làm 15/11:** mục mới 3.7 (số tạm, sau 3.6 đã lên production) có hai gạch của đợt này; người phát hành kiểm lại số lúc triển khai. Việc này chỉ Quản trị và Toàn quyền thấy (màn mới, mục «Phí đưa đón» ở thanh bên và khối «Khu vực đón» ở màn Địa điểm); nhân viên khác không thấy gì mới. Câu nhật ký nói đúng: có màn quản lý khu vực đón và bảng phí đưa đón, **chưa áp vào đơn nào**.
- **Điều không đổi sau khi lên production:** KHÔNG đơn nào bị thêm dòng phí hay đổi tiền. Bảng phí chưa có mức nào, chưa có ngày bắt đầu áp, và chưa có Đợt C (dòng phí trên đơn, chụp cấp, cổng thiếu mức, công nợ đại lý, biên nhận). e2e `phi-don.mjs` canh đúng điều này (đơn có chặng, phí «đang áp», tổng tiền và số dòng như đơn không chặng).
- **Việc của chủ sau triển khai:** xem màn Địa điểm › khu vực đón và màn Phí đưa đón trên iPhone thật; quyết các câu chờ ở nhật ký thi công `docs/superpowers/plans/2026-11-14-phi-don-thi-cong-nhat-ky.md` (tên nút tạm, bố cục điện thoại, trần số tiền, ngày bắt đầu áp quá khứ…). **Đừng đặt ngày bắt đầu áp trên production** trước khi Đợt C xong và chủ quyết: đặt ngày chỉ ghi một dòng, chưa đổi tiền, nhưng sau Đợt C sẽ có hiệu lực ngay.
- **Hoàn tác:** bảng mới chỉ được mã mới đọc; lùi mã bằng `wrangler rollback` an toàn, bảng nằm yên. D1 không có «down»; muốn gỡ bảng thì migration SAU theo expand–contract hai lần phát hành (đầu tệp từng migration ghi rõ).
- **Kiểm đã có:** `npm run typecheck` (0 lỗi), e2e lẻ `phi-don` và `locations`, kịch bản Chrome `phi-don-smoke` (có kiểm màu). Bộ kiểm đủ (`npm test`, `npm run test:e2e`) do người điều phối chạy, kết quả ghi ở nhật ký thi công mục «Kết quả bộ kiểm». Việc lớn (tiền, dữ liệu, quyền) cần người kiểm độc lập chỉ đọc đọc cả nhánh trước khi gộp. Hàng rào: `docs/SO-HANG-RAO.md` (các dòng «Phí đưa đón»). Chưa thử iPhone thật.

## ĐANG CHỜ NHẬP: Ô «Có vé» theo nhóm và dịch vụ (ADR-0174); migration `0142_o_co_ve`; mục nhật ký 2.80 (số tạm)

Ghi 5/11/2026, nối lại bản chính 8/11, nhánh `claude/interesting-hodgkin-cde2fd`. **CÓ migration `0142_o_co_ve`:** bảng chỉ thêm `ctl_service_ticket_flag`, gieo Có vé cho mã có lô `PENDING` hoặc `ACTIVE`. Số `0142` không trùng (main có `0141`, `0143` đến `0150`); wrangler theo dõi theo TÊN nên áp sau `0143` vẫn được. Số bản: 2.78 và 2.79 đã lên production 8/11 18:28, nên bản này lấy 2.80; nhánh khác nhập trước mà cũng lấy 2.80 thì phiên phát hành đánh lại số.

- **Điều người dùng sẽ thấy khác:** dịch vụ không dùng vé hết nhãn «Thiếu vé» và nút «Cấp vé». Dịch vụ dùng vé nhưng chưa có lô sẽ là Không vé cho tới khi Quản trị bật ô, nên phải bật trước khi nhập lô.
- **Việc sau triển khai:** Quản trị rà màn Dịch vụ & giá, bật ô cho dịch vụ sắp dùng vé; thử trên iPhone thật.
- **Chưa kiểm:** số đơn đang bị báo sai trên production, vì AI không được chạy `d1 execute --remote`.

## ĐÃ PHÁT HÀNH 8/11/2026 18:28 (mục nhật ký 2.78, lên cùng bản 2.79): Tác nhân tự động có định danh riêng — ADR-0186, đóng mục HC-5.11 (hạn 15/11); migration `0148_audit_agent_code.sql` — đoạn dưới viết lúc chờ phát hành

Ghi 8/11/2026, nhánh `claude/pensive-keller-274010`. Chưa làm bước nào trên production. Người kiểm độc lập 8/11 (ba vòng, chỉ đọc): ĐẠT cho toàn nhánh; hai góp ý vòng đầu (hàng rào chỗ dựng tác nhân, câu nhật ký thay đổi về dòng dọn ảnh vé) đã sửa. Kiểm trên mã lúc đó (đã nhập bản chính `e4843fbce`: menu tên tài khoản, ADR-0185, ADR-0187 — hai ADR chỉ tài liệu): typecheck 0 lỗi; `npm test` chạy một lần, đỏ 4 bài ghim luật trước ADR-0186, đã cập nhật (bốn tệp chạy lại 40/40); e2e 85/85 xanh (kể cả `audit-invariants`).

**Chiều 8/11 nhập thêm bản chính tới `d577c0b89`** (thi công ADR-0187 Đ3 bản 2.76 với migration `0150`, ghi lần lên 2.76, điều 5.28 Hiến chương). Bảy tệp vướng đã ghép — cách ghép ở thông điệp lần lưu `9cafc027a`: câu ghi nhật ký mang cả `tu_ghi_don_minh_lap` lẫn `agent_code`; mục nhật ký thay đổi của nhánh đổi 2.76 → 2.77. Kiểm sau lượt nhập: typecheck 0 lỗi; 205 tệp kiểm liên quan tới chỗ ghép (2.063 bài) xanh; e2e chạy lẻ `catalog`, `tach-nhiem-vu`, `ve-dien-tu` 6/6 xanh (chạy lẻ theo tên nên KHÔNG có `audit-invariants`); người kiểm độc lập vòng 4 (chỉ đọc): ĐẠT, không lỗi mức cao hay trung bình. Cả bộ `npm test`, toàn bộ e2e và `audit-invariants` KHÔNG chạy lại ở máy — GitHub chạy đủ trong `npm run day-len` (ADR-0179).

**Sau đó nhập tiếp bản chính `56dab66e5` (ADR-0184 «cho chạy dù thiếu giấy tờ xe» bản 2.77, migration `0147`, đã lên production) và `6b6b765fe` (ghi lần lên 2.77).** Lần lưu `6b6b765fe` đã kiểm xanh trên GitHub lúc 16:09 nhưng lệnh nhập của phiên ADR-0184 dừng trước bước đẩy (không có bản ghi kết luận); nhánh này chứa nó nên lệnh nhập của nhánh đẩy luôn — không cần chạy lại lệnh nhập của ADR-0184. Năm tệp vướng ở `56dab66e5` đã ghép — cách ghép ở thông điệp lần lưu `f1dde6b6f`: mục nhật ký thay đổi của nhánh đổi 2.77 → 2.78; trần gói Đơn hàng đo lại, kèm lời duyệt của chủ; tệp cấu trúc trợ lý sinh lại bằng máy. Một chỗ vướng ở `6b6b765fe` (bảng migration) giữ dòng 0147 mới rồi dòng 0148. Kiểm sau lượt nhập: typecheck 0 lỗi; 251 tệp kiểm liên quan (2.792 bài) xanh; 45 tệp kiểm đọc tài liệu (577 bài) xanh sau lần nhập phần ghi sổ; e2e chạy lẻ `catalog`, `tach-nhiem-vu`, `ve-dien-tu`, `cho-chay-thieu-giay` 7/7 xanh (chạy lẻ nên KHÔNG có `audit-invariants`); cổng phiên bản ĐẠT (2.78 mới hơn production 2.77); người kiểm độc lập vòng 5 (chỉ đọc, lượt nhập `56dab66e5`): ĐẠT, không phát hiện mới. Cả bộ `npm test`, toàn bộ e2e và `audit-invariants` vẫn KHÔNG chạy lại ở máy — GitHub chạy đủ trong `npm run day-len`.
- **Cần `npm run trien-khai` TRƯỚC 15/11/2026.** Sổ `docs/quyen-hoan.json` đã xoá mục HC-5.11 trong cùng lần sửa nên `npm test` không còn đỏ vì mục này; nhưng production chỉ đúng như sổ khi bản này đã lên.
- **Migration `0148`** chỉ thêm cột rỗng được `audit_log.agent_code` (mở rộng). Mã cũ không đọc cột này ⇒ quay lại Worker trước vẫn chạy (dòng nhật ký của Cron lại rỗng người làm như cũ). Trigger bắt mọi dòng mới có người làm để lần phát hành sau (ADR-0186 Đ8), khi một lệnh chỉ đọc cho thấy không còn dòng mới nào thiếu người làm.
- **Migration sẽ áp: đúng một tệp `0148`.** Lệnh chỉ đọc 8/11 sau 15:50 (`wrangler d1 migrations list tourdao-sales-db --remote`) chỉ còn `0148_audit_agent_code.sql` chờ áp; `0150` (ADR-0187 Đ3) đã áp ở lần lên 2.76, `0147` (ADR-0184) ở lần lên 2.77. Wrangler theo dõi theo TÊN tệp nên `0148` áp SAU hai tệp đó vẫn được: đã thử áp cả 135 tệp theo đúng thứ tự production đã trải qua (…`0146`, `0150`, `0147`, rồi `0148`) trên CSDL nháp (`node:sqlite`) — được; lược đồ chỉ khác thứ tự hai cột cuối của `audit_log` (`tu_ghi_don_minh_lap` đứng trước `agent_code`), cùng tập cột; mã ghi nhật ký và mọi câu chèn vào `audit_log` trong migration đều liệt kê tên cột, các chỗ `SELECT * FROM audit_log` chỉ ở tệp kiểm và tra theo tên. `0149` thuộc nhánh ADR-0185 (`claude/elated-clarke-9ef3d0`) chưa gộp — ai nhập sau kiểm lại số.
- **Số phiên bản:** mục 2.78 ngày 2026-11-08 đứng trên 2.77 (ADR-0184, đã lên production chiều 8/11; `GET /api/auth/config` trả `"version":"2.77"` lúc kiểm) và 2.76 (ADR-0187 Đ3). Lần triển khai này chỉ mang 2.78 — phiên phát hành vẫn kiểm bằng lệnh, không tin dòng này. `src/shared/app-info.test.ts` ghim 2.78. Bản sửa ADR-0185 (`claude/elated-clarke-9ef3d0`, nhập SAU nhánh này) lấy 2.79 (phiên điều phối 8/11).
- **Quyền người đổi đúng một chỗ:** Quản lý bán hàng bấm được «Đồng bộ ngay từ Google Sheet» (route `POST /api/catalog/sync` từ cổng `admin` sang `office` + ô `catalog.sync`). Quản trị, Toàn quyền như cũ; Bán hàng thường, Kế toán vẫn bị từ chối.
- **Không bí mật mới, không đổi `wrangler.jsonc`.** Gói trang Đơn hàng nới trần dung lượng theo số đo (`src/goi-trang-nhe.test.ts`): đo lại sau khi nhập bản chính `56dab66e5` (ADR-0184): 109.677 byte, bản chính một mình 109.351, +326 (dữ liệu bản đồ quyền); trần 109.777. Chủ dự án duyệt phần tăng +326 byte ngày 8/11/2026 ở phiên điều phối, nguyên văn «Duyệt 326 byte».
- **Sau triển khai:** lệnh chỉ đọc kiểm dòng nhật ký Cron MỚI (chỉ sinh khi Sheet có đổi, nên có thể phải chờ) mang `agent_code = 'DONG_BO_DANH_MUC'` (ví dụ `wrangler d1 execute tourdao-sales-db --remote --command "SELECT action, staff_id, agent_code, created_at FROM audit_log WHERE action = 'catalog_synced' ORDER BY created_at DESC LIMIT 3"` — lệnh ĐỌC, chủ chạy).

## ĐÃ PHÁT HÀNH 7/11/2026 22:04 (mục nhật ký 2.74 lên ở lượt sau): Toàn quyền xem như vai trò khác (ADR-0180; migration `0145_xem_nhu_vai.sql`) — đoạn dưới viết lúc chờ phát hành

Ghi 7/11/2026, nhánh `claude/multi-role-admin-view-8030d2`. Chưa có số phiên bản và chưa có mục nhật ký thay đổi (bước A.0 làm khi phát hành). Chưa làm bước nào trên production: không áp migration remote, không triển khai.
- **Migration `0145_xem_nhu_vai` (chỉ mở rộng):** thêm cột `aut_session.acting_role` và `audit_log.acting_role`, cột phiên có ràng buộc `CHECK` chỉ nhận mười mã chọn được (không nhận `SUPER_ADMIN`). Số có thể phải đổi lúc gộp: quy tắc = số lớn nhất trên `main` lúc gộp + 1 (lúc ghi, `main` có đến `0144`).
- **Điều nhân viên thấy:** không ai thấy khác, trừ Toàn quyền: ở trang Tôi có mục «Xem như vai trò khác»; bật thì phiên đó chỉ còn quyền của vai chọn (tự thoát sau 60 phút không thao tác), có thanh «Đang xem như vai trò X» kèm nút «Thoát» (thêm đuôi « · Đang bảo trì» khi chế độ bảo trì đang bật). Chữ này là phán quyết của người điều phối, chủ có thể đổi lại: ban đầu chủ chọn các tên ngắn hơn («Xem như vai khác», «Đang xem như vai khác», «Thoát vai»).
- **Quyền và dấu vai — hai điều khác nhau, nói đúng:** (1) QUYỀN đổi theo từng PHIÊN: máy khác của cùng tài khoản vẫn là Toàn quyền thật. (2) DẤU vai trên nhật ký (`audit_log.acting_role`) được tra theo TÀI KHOẢN trong khoảng 60 phút (cộng 10 giây nới): một máy khác của cùng tài khoản có thể nhận dấu thừa, và hai máy đang đóng hai vai khác nhau có thể ghi nhầm dấu cho nhau. Chữ của ADR-0180 nói khác (dấu theo phiên); không sửa ADR, chủ quyết định. Cột `detail` của hai dòng bật / thoát ghi tên vai tiếng Việt, mã nằm ở cột `acting_role`.
- **Kiểm đã có:** bài quét «xem như vai khác không lọt Toàn quyền» (mọi route × 10 vai), bài ma trận mười vai, bài phiên / route / nhật ký, e2e `tests/e2e/xem-nhu-vai.mjs` (xanh trên D1 local tạm). Chi tiết hàng rào: `docs/SO-HANG-RAO.md` (các dòng ADR-0180). Việc lớn (quyền): cần người kiểm độc lập đọc cả nhánh trước khi gộp.
- **Hoàn tác:** cột mới nullable, mã cũ không đọc nên lùi `wrangler rollback` an toàn; phiên đang đóng vai khi lùi mã sẽ chạy như quyền Toàn quyền thật (cột bị bỏ qua) — chủ tự gỡ vai bằng cách thoát trước khi lùi.
- **Việc của chủ khi phát hành** (AI không chạy): `npm run day-len` rồi `npm run trien-khai` theo mục «Khi chạy `trien-khai`» của đợt hiện hành; câu «Áp 1 migration này lên production?» gõ `c`.
- **Chưa kiểm:** thanh báo và mục chọn chưa xem bằng Chrome / iPhone thật; sổ riêng của module khác (`bil_*`, `fbk_*`…) không mang dấu vai — câu hỏi chờ chủ ở nhật ký thi công.
- **Việc của chủ (không chặn phát hành, mỗi việc một dòng):**
  - ~~Số ADR 0180 trùng~~ — đã xong: nhánh xe thiếu giấy tờ đổi số của họ thành ADR-0184 (main `ec1a4856`).
  - Module `audit` đọc thẳng bảng `aut_session` để gắn dấu: chủ duyệt tiền tố view `v_aut_*` (nới `architecture.test.ts`) hoặc một ngoại lệ có thời hạn (đang ghi ở `docs/SYSTEM-DESIGN.md` §16).
  - Dấu vai chưa hiện ở trang Nhật ký (hiện không nơi nào hiển thị cột này): chủ quyết có hiện hay không.
  - Bảng tin (WebSocket) mở trước khi đóng vai vẫn mang quyền cũ tới khi nối lại.
  - Sổ riêng `bil_*`, `fbk_*` không mang dấu vai (chưa kiểm từng lệnh có dòng `audit_log` cùng lô).
  - ~~Số migration phải kiểm lại lúc gộp~~ — đã kiểm: `0145` không trùng (main có `0144`, `0146`), đã áp production.

## ĐANG CHỜ NHẬP: Phát hành ~10 phút, kiểm đủ bộ trên GitHub (ADR-0179) — đổi chính hai lệnh phát hành, không đổi mã Nền tảng

Ghi 6/11/2026, nhánh `claude/xenodochial-mclaren-12ef4f`; sổ thi công `docs/superpowers/plans/2026-11-06-adr-0179-thi-cong.md`. **Không migration; riêng nhánh này không cần `trien-khai`** (không đổi gì chạy trên production). Luật phát hành CŨ còn áp tới khi nhánh này vào `main`.
- **THỨ TỰ BẮT BUỘC:** lần nhập nhánh này chạy bằng `day-len` CŨ (tiến trình đã nạp mã cũ trước khi gộp) nên không có lượt kiểm trên GitHub và không có bản ghi kết luận; `trien-khai` MỚI sẽ từ chối đúng bản đó. Vì vậy **mọi thứ đang chờ triển khai trên `main` phải triển khai bằng cách cũ TRƯỚC khi nhập nhánh này**; sau khi nhập, lần triển khai kế tiếp phải đi qua một lần lưu mới bằng `day-len` mới. Lệnh từng bước: `docs/superpowers/plans/2026-11-06-adr-0179-lenh-cho-chu.md`.
- **Sau khi vào `main`:** `npm run day-len` không chạy `npm test`/typecheck ở máy nữa; nó đẩy commit lên nhánh phụ `cho-kiem/<mã>`, chờ quy trình `.github/workflows/kiem.yml` (phần riêng + 10 phần `npm test` + 8 phần e2e + việc «Gom kết quả kiểm»; số phần chỉnh theo số đo, tối thiểu 4 và 6) xanh, đỏ thì hỏi chạy lại / dừng / cho qua có lý do, tệp điều khiển kiểm đổi hay số bài giảm thì đòi lý do; ghi bản ghi kết luận `<.git dùng chung>/tourdao-kiem/<mã>.json`; rồi mới hỏi đẩy `main`. `npm run trien-khai` không chạy `npm test`/typecheck/e2e; đọc check-run của GitHub Actions cho đúng commit (≤ 24 giờ) + bản ghi đó; thiếu hay đỏ không có cho qua ⇒ dừng trước migration. Khối tóm tắt có đường dẫn lượt kiểm, lý do cho qua / đổi quy trình, thời gian từng chặng.
- **Lần đầu dùng:** day-len sẽ hỏi lý do «đổi quy trình kiểm» (tệp quy trình mới, chưa có lượt kiểm của `origin/main` để so) — đúng như thiết kế. Cần `gh auth status` đăng nhập tài khoản `luutuanvu1010`.
- **Ba lượt kiểm thử trên GitHub 6/11:** lượt 1 xanh, 18 phút 48 giây (chia theo cỡ tệp lệch); lượt 2 đỏ, ~20 phút (e2e va cổng khi bật wrangler; ba tệp `muc-hien-mo-duoc-*` làm việc nặng ở cấp tệp bị bảng giây tính 0); lượt 3 xanh, 13 phút 43 giây sau khi sửa va cổng. Nay chia theo đồng hồ tường từng tệp đo trên GitHub; ước lượng lượt kiểm ~7–8 phút, CHƯA đo. Số đo từng chặng: sổ thi công.
- **Nhánh `cho-kiem/*` tích dần trên GitHub:** dọn bằng tay khi cần (chủ chạy; xoá nhánh đã nằm trong `main`).
- **Hoàn tác:** trả hai tệp `scripts/release-lib.mjs`, `scripts/chay-test.mjs` về bản trước (mã cũ còn trong lịch sử git); không đụng production.

## ĐÃ PHÁT HÀNH ở bản 2.72 (7/11/2026) — ĐỢT CHUNG 2.70 + 2.71 + 2.72 (đoạn dưới viết lúc chờ phát hành; một lần `npm run trien-khai`; HAI migration `0143_tra_sau_theo_gio`, `0144_kenh_thu_doi_tac`) — chuẩn bị 2026-11-07

Ghi 7/11/2026, nhánh `claude/cool-cray-c2ef4e` (đứng trên `main` `a6c2688a`, đã có trên GitHub). Ba phần của ba phiên lên chung một lần:
- **2.70** Trả sau theo giờ (ADR-0172, 0173) và phần làm hết nợ Trả sau (Task 2, 3 của kế hoạch `docs/superpowers/plans/2026-11-05-tra-sau-lam-het-no.md`, nhánh `claude/festive-payne-7371a2`): migration `0143`. Chi tiết và hoàn tác: mục «Trả sau theo giờ» bên dưới.
- **2.71** công tắc «Khách của đối tác trả cho Công ty» (ADR-0178 Phần A): migration `0144`; cùng mục nhật ký có Quản trị gán mọi vai trò trừ IT (ADR-0176 của `main`, lần lưu `8d8f5150`, không migration). Chi tiết và hoàn tác: mục «Công tắc…» ngay dưới.
- **2.72** biên nhận mẫu HD-02-DT cho đơn đối tác: không migration; kiểm độc lập đạt (phiên biên nhận).

- **Kiểm chỉ đọc 7/11 (phiên chuẩn bị):** GET `/api/auth/config` trả `version` 2.69; `wrangler deployments list`: bản đang chạy `4367ee7a-0977-4b5c-ae42-9c3ada8b051c` (2.69, tạo 2026-11-06 04:35 UTC); `wrangler d1 migrations list --remote`: còn đúng hai, `0143_tra_sau_theo_gio.sql` và `0144_kenh_thu_doi_tac.sql`. `node scripts/kiem-phien-ban.mjs`: ĐẠT (2.72 mới hơn 2.69).
- **Thứ tự migration:** wrangler áp theo tên, `0143` trước `0144`. `0144` dựng lại `orders_delivered_lock` có cột `credit_due_at`, `credit_grace_until` của `0143`, nên phải áp sau `0143` (đúng thứ tự tên). Nhánh chưa nhập còn `0142_o_co_ve` («Có vé», `claude/interesting-hodgkin-cde2fd`): chỉ thêm bảng `ctl_service_ticket_flag`, hai trigger, view `v_ctl_service_ticket_flag` và một câu gieo đọc `vdt_batch`, không đụng `orders`, `bil_*` hay `orders_delivered_lock`, nên áp sau `0143`, `0144` vẫn được (wrangler theo dõi theo tên).
- **Bước A.0 (đã làm 7/11):** giữ ba mục nhật ký riêng 2.70, 2.71, 2.72 (tiền lệ: 2.55–2.57 lên chung bản 2.57). Không gộp, vì bài hướng dẫn đã ghim bản 2.71 ở `src/shared/huong-dan-dau-van.ts` và `src/shared/app-info.test.ts` ghim 2.72. Ngày cả ba mục là 2026-11-07. Thêm hai gạch còn thiếu: ADR-0176 vào 2.71 (lần lưu `8d8f5150` không ghi nhật ký) và bản sửa cổng «sửa tăng» Trả sau (Task 3) vào 2.70.
- **Điểm quay lại:** `4367ee7a` (2.69). Lùi về đó là gỡ cả ba phần cùng lúc; giới hạn của từng migration khi chạy mã cũ ghi ở hai mục dưới.
- **Cổng chặn:** không có. `docs/quyen-hoan.json` không có hạn nào quá ngày lúc 7/11. Hạn gần nhất là `HC-5.11` (HIGH) ngày 2026-11-15: phát hành trễ quá ngày đó thì `npm test` đỏ, phải gia hạn hoặc làm xong trước. Ba lỗ đang hở mà ADR-0178 xây lên (`TNV-G1`, `HC-5.19`, `HC-4.2`) đã có dòng `xay_tren_cho_phep_adr_0178` (chủ cho lên trước diễn tập). ADR-0177 còn proposed nhưng chỉ là văn bản (mã tiền giữ nguyên như 2.69), không chặn.
- **Lời cấm «chưa cấp hạn mức Trả sau thật» vẫn còn hiệu lực sau đợt này:** Task 5 Step 5–7 của kế hoạch làm hết nợ (bộ kiểm dài một lần, người kiểm độc lập đọc cả nhánh, đưa lệnh) chưa đánh dấu xong, và phiên chuẩn bị chưa thấy báo cáo kiểm độc lập ĐẠT cho Task 2, 3. Lời cấm không chặn triển khai.
- **Khi chạy `trien-khai`:** câu «Áp 2 migration này lên production?» gõ `c` (đã báo trước); «Triển khai Worker?» gõ `c` ngay. e2e có thể đỏ chập chờn như 2.60, 2.62, 2.65, 2.69 (`coc-don-huy`, `tu-choi-bao-ban`): chép phần chữ đỏ trước khi trả lời.
- **Sau khi lên:** ghi khối tóm tắt vào mục TRẠNG THÁI TRIỂN KHAI mới ở đầu tệp; kỳ vọng `version` 2.72; `audit-invariants --db remote` nay có thêm `R-CRD-4` (2.70) và `R-KT-1` (2.71). Nhắc nhân viên mở lại Nền tảng một lần.

## ĐÃ PHÁT HÀNH ở bản 2.72 (7/11/2026): Công tắc «Khách của đối tác trả cho Công ty» (ADR-0178 Phần A; mục nhật ký 2.71) + Quản trị gán mọi vai trò trừ IT (ADR-0176)

Ghi 7/11/2026 (phiên chuẩn bị đợt chung), đọc từ ADR-0178, đặc tả `docs/superpowers/specs/2026-11-06-thu-tien-doi-tac-va-tra-sau-theo-dich-vu-design.md`, kế hoạch `docs/superpowers/plans/2026-11-06-thu-tien-doi-tac-va-tra-sau-theo-dich-vu.md` và bàn giao của phiên thi công (nhánh `claude/modest-lovelace-09b5ba`, đã nhập `main`). Chỉ Phần A đi đợt này; **Phần B «Trả sau theo dịch vụ» chưa có mã** (chờ ADR-0177). Kế hoạch không có sổ thi công riêng, ô đánh dấu chưa tích; kết quả kiểm lấy từ bàn giao: người kiểm độc lập ĐẠT (Critical 0, High 0, Important 0, Minor 10; báo cáo nằm trong thư mục `.superpowers/` bị gitignore của worktree đó), e2e xanh và `audit-invariants` đạt ở `946e576a`, `npm test` 8132/0 và typecheck 0 lỗi ở `8eeb3732`.

- **Migration `0144_kenh_thu_doi_tac` (chỉ mở rộng):** bảng chỉ-thêm `bil_partner_channel_setting` (công tắc; không có dòng nào ⇒ Bật; migration KHÔNG gieo dòng, nên ngay sau phát hành mọi thứ chạy như 2.69); cột `orders.company_collects_snapshot` (NULL cho mọi đơn cũ và đơn văn phòng lập) cùng trigger khoá `orders_company_collects_locked`; view `v_ord_kenh_thu`; dựng lại `orders_delivered_lock` (thân của `0143` thêm cột mới); trigger `bil_receipt_partner_channel` (đơn mang dấu 0 chỉ nhận khoản khách trả có người thu là hồ sơ của tài khoản đã lập đơn).
- **Điều nhân viên thấy:** thẻ công tắc ở màn Cấp độ đại lý (Toàn quyền bấm; Kế toán, Quản trị xem). Không ai thấy khác cho tới khi Toàn quyền tắt. Khi Tắt, đơn Đối tác lập sau đó chỉ có «Tôi thu», không QR; Kế toán không dùng «Ghi khoản thu đòi được» cho đơn đó; hướng dẫn viên không ghi thu tại cảng cho đơn đó; đơn Trả trước mang dấu Tắt chỉ mở vé sau khi đối tác nộp và Kế toán ghi nhận.
- **ADR-0176 (cùng bản 2.71, không migration):** Quản trị gán, gỡ được mọi vai trò trừ IT, và cộng tay được mọi quyền trừ Toàn quyền. Rủi ro chủ đã nghe: mục «Rủi ro đã nói với chủ» của ADR-0176. **Kiểm độc lập 2026-11-07** (chủ yêu cầu, phiên chuẩn bị giao): ĐẠT về mã — không đường nào cho Quản trị nhận hay cấp `SUPER_ADMIN` (bốn đường ghi `stf_permission` đều qua hàm luật chung), các điều «không đổi» của Đ3 còn đúng. Người kiểm bắt được lỗi chặn phát hành: `tests/e2e/roles.mjs` và `tests/e2e/quyen-tien.mjs` vẫn khẳng định luật cũ (Quản trị gán Kế toán / Điều hành, cộng tay Quản trị ⇒ 403), đỏ thật khi chạy (`roles.mjs:36`: 200 !== 403) — phiên thi công ADR-0176 chưa chạy e2e. Phiên chuẩn bị đã sửa hai kịch bản theo luật mới, thêm ca vai IT 403 kèm câu nguyên văn và cộng tay `SUPER_ADMIN` 403 qua route thật, Quản trị gán Kế toán rồi đặt lại PIN tài khoản đó ⇒ 403; dòng sổ hàng rào ADR-0176 ở `docs/SO-HANG-RAO.md`. Còn mở (Minor): `docs/adr/README.md` chưa có dòng ADR-0176; chú thích cũ ở `src/shared/roles.ts` (vai Kế toán, IT «chỉ Toàn quyền gán»); từng lớp chặn riêng chưa có bài chứng minh. Lối gỡ Quản trị của `PUT /api/staff/:id/roles` ghi hai lô (câu chốt «còn quản trị viên khác») mà chưa có tên trong `GHI_NHIEU_LAN` (`src/shared/lan-gui-no.ts`) — có từ trước, e2e chưa đi qua nên lớp H5 chưa thấy; đi qua thì H5 đỏ. (Nhánh chưa nhập `claude/xenodochial-mclaren-12ef4f` cũng dùng số ADR-0176 cho việc khác — chia bộ kiểm trên GitHub; phiên nhập nhánh đó phải đổi số.)
- **Hoàn tác:** `wrangler rollback` về `4367ee7a` (2.69). Mọi câu `INSERT INTO orders` của mã 2.69 ghi tên cột (kiểm `git grep` 7/11), nên cột mới không làm mã cũ lỗi; đơn mã cũ tạo có dấu NULL (coi như Bật). **Lùi an toàn hoàn toàn khi công tắc chưa từng Tắt** (không đơn nào mang dấu 0). Đã có đơn mang dấu 0 thì khi chạy mã cũ: (1) công tắc mất tác dụng với đơn mới; (2) đơn mang dấu 0 vẫn bị trigger `bil_receipt_partner_channel` giữ: mã cũ vẫn hiện QR và lựa chọn «Công ty», ghi khoản thu với người thu khác người lập thì CSDL từ chối; mã cũ không dịch lỗi `partner_channel_collector` nên người dùng gặp lỗi chung 500 «Có lỗi hệ thống…» (người kiểm độc lập 7/11 lần theo đường ghi khoản thu thường của 2.69: `billing/service.ts` `throw e` → `router.ts` trả 500; các đường khác — chuyển cọc, phân định, sửa khoản thu, hướng dẫn viên thu lúc «Xong và đủ tiền» — chịu cùng trigger, chưa đọc từng `catch`). Dữ liệu không hỏng vì cả lô bị huỷ. (Nợ Minor M2 của người kiểm: mã mới cũng chưa dịch lỗi này nếu cổng máy chủ bị lọt.) Muốn biết trước khi lùi: chủ chạy câu chỉ đọc `SELECT count(*) FROM orders WHERE company_collects_snapshot = 0`. Giới hạn của `0143` khi chạy mã cũ: mục «Trả sau theo giờ» ngay dưới. ADR-0176 và HD-02-DT không đổi dữ liệu; vai trò Quản trị đã gán giữ nguyên sau khi lùi.
- **Sau phát hành, việc của chủ:** chỉ Tắt công tắc sau khi đã báo đối tác (khách của đơn lập sau đó không chuyển khoản cho Công ty được nữa).
- **Chờ chủ (không chặn):** câu chữ phiên thi công tự đặt (chữ giải thích thẻ công tắc, hộp hỏi khi tắt, câu ở bảng QR, nhãn «‹tên› (người lập đơn)», câu thay form «Ghi khoản thu đòi được», câu thêm ở bài «Cấp hạn mức trả sau» và hướng dẫn Đối tác); trần gói trang Đơn hàng nới thêm 137 byte (105.667 → 105.804, `TRAN_ORDERS` ở `src/goi-trang-nhe.test.ts`); đề xuất một dòng bảng kịch bản Chrome ở `web/CLAUDE.md` (tệp luật, chủ sửa).
- **Chưa kiểm:** axe (thiếu `AXE_JS`), iPhone thật, Chrome cho «Ghi bù», «Ghi khoản thu đòi được» và form ghi; `a2-smoke-order.mjs` đỏ ở chữ cũ «người phụ trách đơn» (nghi không do nhánh, chưa kiểm trên `main`). Minor M1–M10 còn mở theo bàn giao.

## ĐÃ PHÁT HÀNH ở bản 2.72 (7/11/2026): Trả sau theo giờ, ân hạn, luật vận hành công nợ (ADR-0172, ADR-0173; mục nhật ký 2.70 — đi trong đợt chung 2.70–2.72 ở trên)

Ghi 6/11/2026, nhánh `claude/cong-no-0172-0173-372c0c` (đứng trên bản chính có bản 2.69 đã lên production 6/11 — điều kiện «lên sau 2.69» đã thoả). **CÓ migration `0143_tra_sau_theo_gio`** (chỉ mở rộng): hai cột giờ ở `bil_credit_limit`, hai mốc giờ ở `orders` (điền cho đơn cũ = cuối ngày hạn trả cũ giờ Việt Nam), ba bảng `bil_credit_setting`, `bil_credit_tier_default`, `bil_credit_reminder`, trigger hạn chỉ lùi, dựng lại `v_ord_don_tra_sau`, `orders_delivered_lock`, `v_aud_ledger_event`. Số `0142` thuộc nhánh «Có vé» (`claude/interesting-hodgkin-cde2fd`) chưa gộp — hai tệp khác tên nên áp được theo bất kỳ thứ tự nào; phiên phát hành vẫn kiểm `ls migrations` mọi nhánh. Cần `npm run trien-khai` theo `docs/QUY-TRINH-PHAT-HANH.md`. Không chờ diễn tập khôi phục (ADR-0172 «Phát hành»; diễn tập dời 2026-12-31, mục `HC-5.19`).
- **Hoàn tác:** `wrangler rollback` về bản ngay trước được, vì mã mới vẫn GHI KÉP `term_days` và `credit_due_date` nên mã cũ đọc đúng hạn mức và hạn trả. **Hai giới hạn khi đang chạy bản cũ:** (1) **đặt hạn mức mới bị lỗi** — trigger `bil_credit_limit_hours_required` của `0143` đòi cột giờ mà mã cũ không gửi (chủ chưa cấp hạn mức cho ai nên hiện không ảnh hưởng ai; muốn đặt thì lên lại bản mới); (2) đơn Trả sau xác nhận bằng mã cũ thiếu hai mốc giờ ⇒ R-CRD-4 báo; lên lại bản mới rồi điền mốc bằng SQL như phần điền của `0143`.
- **Lần phát hành sau (contract):** bỏ `bil_credit_limit.term_days` và `orders.credit_due_date` (migration mới, sau khi bản này chạy ổn); đổi R-CRD-1, R-CRD-2 sang hai mốc giờ.
- **Sau phát hành, việc của chủ:** Toàn quyền đặt «Mức tối đa Quản trị được cấp» và số gợi ý theo cấp ở màn Cấp độ đại lý trước khi Quản trị cấp hạn mức trả sau cho ai. Tin nhắc chạy theo Cron 15 phút sẵn có.
- **Cùng nhánh (kế hoạch `docs/superpowers/plans/2026-11-05-tra-sau-lam-het-no.md`, 6/11, nhánh `claude/festive-payne-7371a2`):** Task 2, 3 (cổng huỷ / đổi bên / sửa tăng ép bằng kiểu mang nhãn, bảng `DUONG_GHI`) và Task 5 Step 1–4 (e2e vé của đơn Trả sau ở `tests/e2e/tra-sau.mjs` mục 5; huỷ mà không soạn được câu trả vé mang câu bảo vệ ⇒ 503 `tra_sau_chua_dung_duoc`, không còn 500; đổi chữ theo tên chủ chọn 6/11: «Cấp hạn mức» / «Điều chỉnh hạn mức» / «Đóng hạn mức», khối «Hạn mức trả sau», «Chưa cấp», «Hạn mức khả dụng»). Cùng migration `0143`, không thêm migration. Còn Task 5 Step 5–7 (bộ kiểm dài một lần, người kiểm độc lập, đưa lệnh). Lời cấm «chưa cấp hạn mức thật cho tới khi xong Task 2–5» ở mục dưới vẫn còn hiệu lực cho tới khi chủ quyết.
- **Số bản:** bước A.0 ngày 7/11 giữ 2.70 (mục 2.69 đã lên trước, 6/11); đi chung với 2.71, 2.72 — xem mục đợt chung ở trên.

## ĐÃ PHÁT HÀNH ở bản 2.69 (6/11/2026): Đối tác xem và gửi vé của đơn mình lập + bản sửa lỗi tính nợ Trả sau (ADR-0170, 0171; đoạn dưới viết lúc chờ phát hành)

Ghi 5/11/2026, nhánh `claude/adr-0170-doi-tac-xem-ve`, đã nối bản chính (có ADR-0168 Trả sau, 0169, 0172, 0173). **Mục này KHÔNG có migration riêng.** `0141_tra_sau_han_muc` đã áp production (kiểm 5/11 bằng lệnh chỉ đọc), tức Trả sau đã có trên production; số bản đang chạy kiểm bằng lệnh chỉ đọc ở đầu tệp, không ghi cứng ở đây; lần triển khai này mang **bản sửa lỗi tính nợ Trả sau** (mã `TRA-SAU-NO-MOT-PHAN` ở `docs/quyen-hoan.json`, hạn 2026-11-08) cùng ADR-0170, 0171. Cần `npm run trien-khai`, theo `docs/QUY-TRINH-PHAT-HANH.md`. **Hoàn tác:** `wrangler rollback` về bản đang chạy ngay trước lần này (kiểm bằng `wrangler deployments list`), đừng lùi xa hơn vì sẽ mất các bản sửa khác; bản đó vẫn mang lỗi tính nợ (khi Kế toán ghi nộp một phần khoản «Công ty thu» thì nợ ra 0); cấu trúc dữ liệu không đổi nên rollback chạy được. **Cấm vô điều kiện: chưa cấp hạn mức Trả sau thật cho tới khi xong Task 2–5 của kế hoạch `docs/superpowers/plans/2026-11-05-tra-sau-lam-het-no.md`** — dựa vào kỷ luật, không có máy chặn.

- **Điều đối tác sẽ thấy khác:** thấy khối «Vé điện tử» của đơn mình lập; vé chỉ mở khi tiền đã về công ty (khách trả tiền mặt cho đối tác thì phải nộp về công ty rồi vé mới mở); không còn nút «Huỷ đơn» với đơn đã mở vé. Nhắc văn phòng biết để trả lời đối tác.
- **Ghép với ADR-0168 (đã làm khi nối bản chính 5/11):** hai route đường dẫn khách và sáu route vé dùng chung `veMoDuoc`; `choXacNhan` nằm trong kiểu `tienDonVe` cùng `traSau`; chỉ một hàm `veDaMoCuaDon`; số nợ Trả sau (`noTheoDon`) dùng cùng `soChuaVeCongTy` với vé (sửa sau kiểm độc lập lần hai, bài `src/tra-sau-no-doi-tac.test.ts`).
- **ADR-0171 đi cùng bản này (không migration):** (Đ1) người giữ quyền Đối tác không tự sửa số khách đơn đã mở vé; (Đ2) đường dẫn khách chỉ hiện vé chưa mở khi đơn đủ tiền; (Đ3) nút chuyển cọc ghi đúng người đang giữ, máy chủ từ chối «Công ty giữ» khi đơn cũ còn người chưa nộp. Điều văn phòng sẽ thấy: Kế toán có thể gặp lệnh chuyển cọc bị từ chối và phải ghi nộp trước; khách đang cầm đường dẫn có thể thấy ít vé hơn số người đi khi đơn vừa tăng khách chưa thu thêm. **Đã ghép với ADR-0168 (5/11, nối bản chính):** hai route đường dẫn khách dùng chung `veMoDuoc` (Trả sau trong hạn thấy đủ vé); một hàm `veDaMoCuaDon` ở `ve-dien-tu` (trả `null` khi không đọc được), một chỗ khai ở `ctx`.
- **Việc còn lại trước khi phát hành:** chủ thử iPhone thật bằng tài khoản đối tác, gửi nhiều ảnh sang Zalo. Bộ kiểm đủ, e2e và kịch bản Chrome đã chạy xanh 5/11; người kiểm độc lập đã đọc lại phần sửa.
- **Trần gói trang Đơn hàng:** trần hiện là 105.546 byte (`TRAN_ORDERS` ở `src/goi-trang-nhe.test.ts`); chủ duyệt nới theo ADR-0170. Nhập cùng nhánh khác có thể phải đo lại.

## ĐÃ PHÁT HÀNH: Bán hàng phụ trách đơn (ADR-0142 Phần 1; mục nhật ký 2.64)

Ghi 5/11/2026, nhánh `claude/dispatch-pickup-order-display-1da7b5`. Hai migration `0138_ban_hang_phu_trach`, `0140_hop_thu_ban_hang` đã áp production (kiểm 5/11; chỉ thêm: ba bảng `dsp_*`, cột `orders.sales_invitee_party_id`, dựng lại view, trigger). Hoàn tác mã: `wrangler rollback`; mã cũ không nhắc bảng, cột mới nên vẫn chạy.

- **Khe giữa áp migration và deploy:** mốc phát hành là lúc áp `0138` (dòng gieo `gieo-ban-hang`). Đơn mã cũ xác nhận trong khe này không có người phụ trách và sẽ hiện ở thẻ cảnh báo sau 15 phút giờ hành chính. Giữ đúng thứ tự migration rồi deploy ngay, `npm run trien-khai` làm đúng vậy.
- **Trả sau theo hạn mức (`0141_tra_sau_han_muc`, đã áp production, bản 2.67):** đã đổi số và dựng lại trigger `orders_delivered_lock` phủ đủ cột của `0138`; bài NT-R6 ở `src/migrations-orders-da-giao.test.ts` canh. Số `0140` cũng có ở nhánh `claude/sales-order-review-check-b67b86` (`0140_quan_ly_ban_hang`), khác tên nên không đụng.
- **Trần gói trang Đơn hàng:** chủ duyệt 5/11 nâng lên 105.100 byte. Nhập cùng nhánh khác có thể phải đo lại.
- **Sau khi triển khai:** nhắc nhân viên tải lại Nền tảng, vì bản cũ chưa biết các loại tin mới.
- **Chưa làm (Phần 2):** máy chủ vẫn cho Bán hàng nhận ô Hướng dẫn viên qua API (giao diện đã ẩn); Hướng dẫn viên được mời, đồng ý hay từ chối.

## Lần phát hành kế tiếp (chưa số): Kho vé điện tử (ADR-0153, ADR-0156 đã ở `main`, lần lưu `45e91b68`; migration `0131_ve_dien_tu`, `0132_ve_qr_tran_lo`; ADR-0157 và `0134_ve_lo_moi_loai_khach` ở nhánh `claude/ve-dien-tu-qr-tran-lo`, chủ duyệt 2/11, chờ `day-len`) — CHƯA lên production (kiểm chỉ đọc 2/11: `0131`, `0132` đều chưa áp) — GHI CHÚ CHO CHỦ

- **Hai điều kiện trước khi phát hành ADR-0156:** (a) tải **cùng một vé hai lần** rồi so chuỗi QR; khác nhau thì đổi khoá sang 12 số cuối (công thức z31). Coi là đạt theo lời chủ 2/11 (tải lại không đổi QR); máy chưa so vì thư mục mẫu chưa có tệp tải lại. Nếu sai thì `S/N` và dấu vân tệp vẫn chặn trùng. (b) Vé Harbour: ĐẠT 2/11 trên hai mẫu của chủ (Harbour, Harbour + Tata show): đủ 36 chữ số, mỗi ảnh một QR, `S/N` in trên vé bằng 12 số cuối, số `TA.` không nằm trong QR; đọc qua hai bộ đọc và qua trang `/ve-kho` thật khổ 390.
- **Vé Harbour tiêu chuẩn chỉ có một loại, dùng chung cho người lớn, trẻ em và người cao tuổi (chủ xác nhận 2/11).** Sheet có giá ba loại khách (`VHB`) mà lô hiện bắt khai một loại khách, nên chia lô sẽ báo thiếu vé oan. Chủ chọn làm trước khi triển khai («Làm trước»): lô «Mọi loại khách», ADR-0157 chủ duyệt 2/11 («Duyệt»), migration `0134_ve_lo_moi_loai_khach` đi cùng `0131`, `0132`. Chưa kiểm: iPhone thật (đọc 50 ảnh liên tiếp).
- **Kiểm trước khi áp `0132` nếu `0131` đã lên trước:** `0132` thêm chỉ mục duy nhất theo dấu vân tệp, nên dữ liệu đã có hai vé cùng ảnh sẽ làm migration lỗi. Áp cả hai trong cùng một lần thì không có dữ liệu, không cần kiểm. Nếu `0131` đã chạy, trước đó chủ tự chạy lệnh chỉ đọc `npx wrangler d1 execute tourdao-sales-db --remote --command "SELECT content_hash, count(*) AS n FROM vdt_ticket GROUP BY content_hash HAVING n > 1"`; phải ra rỗng. Chưa kiểm: D1 có hoàn lại cả tệp khi một câu trong migration lỗi hay không.
- **Chủ đã duyệt 2/11 ở ADR-0156:** trần gói Đơn hàng 103.178 byte; `R-VDT-4` tính cả vé VOID không mang dấu rút; ảnh của lô đã huỷ lưu 3 ngày rồi máy tự xoá; trong 3 ngày đó Bán hàng, Quản trị, Toàn quyền xem được 4 số cuối và mở được ảnh. Vé đã mở bị khoá hẳn, không nhập lại được (chủ xác nhận 2/11: «Khoá hẳn»). Sau bước này `POST /api/ve/lo/:id/bo` không còn đụng kho nên không nằm trong sổ nợ ghi nhiều lần. **Chủ cần biết:** thêm ba tệp vào `web/vendor/`.

- **Việc chủ làm trước khi gộp:** kho R2 `tourdao-sales-ve-dien-tu` (chủ đã tạo 31/10); đọc diff `wrangler.jsonc` (binding `VE_DIEN_TU`, và `run_worker_first` thêm `/ve/*` cho trang khách); xem hai chỗ nới trần dung lượng gói Đơn hàng ở `src/goi-trang-nhe.test.ts` (chưa có lời duyệt riêng cho con số). Không có bí mật mới (đọc chữ AI chưa làm). Bước A.0 (nhật ký thay đổi) và cổng phiên bản làm như mọi lần.
- **Chủ cần biết (nới nhẹ một danh sách hàng rào):** `src/shared/lan-gui-no.ts` thêm hai dòng nợ ghi nhiều lần có tên: `POST /api/ve/lo/:id/ve` (kho R2 nằm giữa nên không gộp một lô) và `POST /api/orders/:id/status` (cấp vé sau lô xác nhận, cố ý nuốt lỗi để vé hỏng không chặn xác nhận; thiếu vé thì trang đơn hiện «Thiếu N vé» + nút «Cấp vé»). Thêm 2/11 sau khi e2e đủ bộ báo H5 đỏ ở lần `trien-khai`: `gui-don`, `quyet-dinh` (cùng khuôn cấp vé), `money-edit`, `handler-money-edit` (cân vé theo số khách, lô tiền vẫn nguyên khối). Bài e2e `ve-dien-tu` (chạy bằng `npm run test:e2e -- ve-dien-tu`) đã chứng minh các lô cấp / trả vé trên D1 thật.
- **Sau triển khai:** nhập thử một lô nhỏ ở `/ve-kho`; một đơn thu đủ thấy khối «Vé điện tử» ở trang đơn; thử đường dẫn khách trên điện thoại khác; `node scripts/audit-invariants.mjs --db remote` có sáu kiểm `R-VDT-1..6`; Toàn quyền thấy trang «Cài đặt vé điện tử», mặc định 50.
- **Hoàn tác:** gỡ bản mới (rollback Worker) là đủ; bảng `vdt_*` chỉ thêm, bản cũ không đọc. Vé đã giao cho khách (ảnh, đường dẫn) không thu hồi được bằng rollback — thu hồi đường dẫn bằng nút «Thu hồi» trước khi gỡ.

## Lần phát hành kế tiếp: Luật bán theo loại đối tác + đặc điểm dịch vụ (ADR-0146, ADR-0152; migration `0128_dac_diem_dich_vu`, `0129_luat_ban`; nhật ký thay đổi 2.49 — số tạm) — CHƯA gộp, CHƯA lên production — RUNBOOK

**Trạng thái (ghi 30/10/2026, người thi công T14–T15):** nhánh `claude/tinh-trang-ban-va-phu-thu`, CHƯA gộp `main`, CHƯA lên production; KĐL-3 (người kiểm độc lập trước phát hành) **ĐẠT CÓ ĐIỀU KIỆN** 30/10 (`docs/superpowers/specs/2026-10-30-tinh-trang-ban-va-phu-thu/KIEM-THI-CONG-A/KDL-3.md`; điều kiện: bước đổi tên tệp ADR dưới đây, và chủ quyết nợ chữ Trợ giúp). Kế hoạch `docs/superpowers/plans/2026-10-30-adr-0146-va-dac-diem-dich-vu-ke-hoach.md` (mục 9 là nguồn của runbook này), sổ `…-thi-cong-nhat-ky.md`. AI không chạy bước nào có `--remote`, `day-len`, `trien-khai`; chủ chạy mọi lệnh dưới đây ở **thư mục gốc dự án** (checkout gốc, không phải worktree), trong Terminal.

0. **Điều kiện trước:** KĐL-3 «đạt». Ngày phát hành từ **06/11** trở đi: mục HC-5.19 (diễn tập khôi phục) đã diễn tập hoặc gia hạn, không thì `npm test` đỏ và `trien-khai` dừng. Không trong «cửa sổ đóng băng» (phần Hoàn tác).
   **Đổi tên tệp ADR (chủ chạy, TRƯỚC `day-len`) — CHƯA đổi tên thì ĐỪNG `day-len`:** máy KHÔNG canh bước này (`npm test` vẫn xanh); quên thì `main` có hai tệp cùng số 0151 và mục lục trỏ tệp không tồn tại. Mục lục ADR đã trỏ `ADR-0152-…`, tệp còn tên cũ (hàng rào cấm AI đổi tên tệp luật bằng dòng lệnh). Chạy ở thư mục worktree, ba khối theo thứ tự (đi tới thư mục; đổi tên tệp; lưu lần đổi tên):
   ```
   cd /Users/tuanbao/Documents/Projects/ctytnhhtourdao/tourdao-sales/.claude/worktrees/tinh-trang-ban-va-phu-thu
   ```
   ```
   git mv docs/adr/ADR-0151-dac-diem-dich-vu-va-luat-ban-theo-dac-diem.md docs/adr/ADR-0152-dac-diem-dich-vu-va-luat-ban-theo-dac-diem.md
   ```
   ```
   git commit -m "Đổi tên tệp ADR đặc điểm dịch vụ sang số 0152 (khớp mục lục)"
   ```
1. **Số migration và số bản lúc gộp** (người thi công làm, báo chủ): lặp lại bước lấy số trên `main` mới nhất và mọi nhánh / worktree chưa gộp (`ls migrations`, `git ls-tree --name-only <nhánh> migrations/`). `0128` / `0129` đã bị dùng ⇒ đổi tên hai tệp sang hai số kế tiếp liền nhau, `_dac_diem_dich_vu` trước `_luat_ban` (bài tìm theo đuôi tên; sửa dòng số ở `docs/SYSTEM-DESIGN.md` §5). Số nhật ký thay đổi = mục đầu của `main` + 1 (`src/shared/changelog.ts`).
2. **Đẩy và triển khai** (ở thư mục gốc dự án):
   ```
   cd /Users/tuanbao/Documents/Projects/ctytnhhtourdao/tourdao-sales
   ```
   ```
   npm run day-len -- claude/tinh-trang-ban-va-phu-thu
   ```
   ```
   npm run trien-khai
   ```
   Có migration ⇒ `trien-khai` lấy điểm Time Travel TRƯỚC khi áp (chép lại lệnh khôi phục nó in ra), chạy e2e đủ bộ trước, deploy NGAY sau migration. Lỗi Cloudflare 7403: mục cùng tên ở `docs/QUY-TRINH-PHAT-HANH.md`.
3. **Ngay sau deploy:**
   ```
   node scripts/audit-invariants.mjs --db remote
   ```
   Thoát 0 = sạch; 1 = vi phạm; **2 = không chạy được** (không phải sạch). `R-PRC-8`, `R-CTL-2`, `R-CTL-3` phải 0 (bảng mới rỗng). `R-CTL-1` (cảnh báo «dịch vụ chưa phân nhóm», có từ ADR-0058) có thể khác 0 như trước — không phải lỗi của lần này.
4. **Kiểm nhanh trên Nền tảng** (tài khoản Toàn quyền): mục «Luật bán» và «Đặc điểm dịch vụ» hiện trong Thiết lập; danh sách luật rỗng; chưa có đặc điểm nào (không gieo sẵn).
5. **Đường lùi:** `wrangler rollback` chỉ lùi Worker; bốn bảng mới ở lại (chỉ thêm, bản cũ không đọc) — vô hại; luật đã đặt KHÔNG có tác dụng khi chạy bản cũ (bản cũ không có cổng). Không xoá bảng.
6. **Việc bắt buộc trước khi đặt luật đầu tiên** (ADR-0146 mục cùng tên; ADR-0152 Đ5 mục 5) — chưa đặt luật nào trước khi xong:
   1. Đếm tài khoản Đối tác chưa sẵn sàng — lệnh đếm 1 **bản sửa** (kế hoạch R-9: khớp cách máy xét — vai đang mở và loại được hưởng đang bật; chỉ đọc; đã thử cú pháp trên CSDL dựng từ migration, chưa chạy trên dữ liệu thật). Hai cột cuối nên bằng 0:
      ```
      npx wrangler d1 execute tourdao-sales-db --remote --command "SELECT COUNT(*) AS tai_khoan_doi_tac, SUM(s.party_id IS NULL) AS chua_gan_ho_so, SUM(s.party_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM v_pty_open_role r JOIN prc_beneficiary_role b ON b.role_type_code = r.role_type_code AND b.active = 1 WHERE r.party_id = s.party_id)) AS ho_so_chua_mang_loai_duoc_huong FROM staff s WHERE s.active = 1 AND EXISTS (SELECT 1 FROM stf_permission p WHERE p.staff_id = s.id AND p.permission_type_code = 'PARTNER' AND p.valid_to_at IS NULL)"
      ```
   2. Lệnh đếm 2 nguyên văn của phiếu chốt (`docs/superpowers/specs/2026-10-30-tinh-trang-ban-va-phu-thu/00-dau-vao/PHIEU-CHOT-TINH-TRANG-BAN-2026-10-30.md` mục C). **Lưu ý (người thi công T15 phát hiện, chưa hỏi chủ):** lệnh đó lọc `is_partner_label = 1` nên CHỈ liệt kê loại do người dùng thêm — năm loại có sẵn, kể cả «Lễ tân khách sạn» và «Tài xế taxi (giới thiệu khách)», KHÔNG hiện. Muốn xem đủ các loại chặn được (loại được hưởng) và số hồ sơ đang mang, chạy thêm lệnh chỉ đọc này (đã thử trên D1 local 30/10):
      ```
      npx wrangler d1 execute tourdao-sales-db --remote --command "SELECT b.role_type_code AS code, t.name, b.active, COUNT(DISTINCT r.party_id) AS so_ho_so FROM prc_beneficiary_role b JOIN pty_role_type t ON t.code = b.role_type_code LEFT JOIN v_pty_open_role r ON r.role_type_code = b.role_type_code GROUP BY b.role_type_code ORDER BY t.name"
      ```
   3. Khác 0 ở bước 1 ⇒ Toàn quyền gắn hồ sơ cá nhân và loại (đang bật, được hưởng) cho từng tài khoản Đối tác ở Danh bạ (ADR-0117), **trên hồ sơ cá nhân**, không phải hồ sơ công ty. Chạy lại bước 1 tới khi bằng 0. Tài khoản còn sót **không bị luật nào chặn**.
   4. Thiếu loại cần chặn ⇒ thêm ở màn «Hoa hồng đối tác» → Loại đối tác.
   5. Trước luật **theo đặc điểm** đầu tiên: Quản trị tạo đặc điểm và giá trị ở màn «Đặc điểm dịch vụ»; gắn giá trị cho mọi vé của nhóm sẽ dùng trong luật (theo nhóm hoặc từng vé); thẻ «Chưa khai» bằng 0 cho nhóm đó. Nhóm không liên quan: gắn theo nhóm một giá trị như «Không áp dụng».
   6. Rồi mới đặt luật ở màn «Luật bán». Nhớ: hẹn kết thúc «đến hôm nay» vẫn chặn tới hết hôm nay; muốn thôi chặn ngay bấm «Kết thúc ngay».
7. **Ghi trạng thái:** người thi công cập nhật mục «TRẠNG THÁI TRIỂN KHAI» ở đầu tệp này theo kết quả chủ báo (số phiên bản, giờ, migration đã áp — kiểm bằng lệnh chỉ đọc `npx wrangler d1 migrations list tourdao-sales-db --remote`, chủ chạy).

## TRẠNG THÁI TRIỂN KHAI (cũ) — Phiên bản 2.44 ĐÃ LÊN PRODUCTION (Nút «Sửa» ở Hoa hồng đối tác cho mức, chính sách theo loại khách và chính sách riêng của đại lý, kèm ô lý do: mức chưa có đơn dùng thì huỷ–thay, mức đã có đơn dùng thì phần sửa áp từ ngày sau đơn cuối; «Đổi» / «Ngừng» không còn cắt qua ngày của đơn đã dùng mức — ADR-0148 Đ1; mang theo 2.43 sửa ô tích) — CÓ migration `0126_sua_muc_huy_thay` — triển khai 2026-10-29 13:08 (giờ VN)

Ghi 29/10/2026 từ khối tóm tắt của `npm run trien-khai` (chủ chạy `day-len` + `trien-khai`) và lệnh CHỈ ĐỌC của phiên thi công (nhánh `claude/recursing-kilby-af8ebc`; sổ thi công `docs/superpowers/plans/2026-10-29-sua-muc-luot-1-thi-cong-nhat-ky.md`):
- Commit `main` = `origin/main`: `fb538739`. Worker Version ID: `74496f9a-70c2-4b32-aee1-acb708f18c6f`. Điểm khôi phục Time Travel trước khi áp: `00001cbf-00000000-00005113-8255c023db5baa4623cd0d5900fd1a63`.
- e2e xanh; migration đã áp: `0126_sua_muc_huy_thay.sql` (`d1 migrations list --remote` → «No migrations to apply!»). Cổng phiên bản trước và sau deploy: ĐẠT. `audit-invariants --db remote`: «Mọi bất biến đạt, 5 cảnh báo», kể cả bất biến mới `R-PRC-7` (bản chụp hoa hồng tự động không trỏ dòng huỷ, ngày chụp nằm trong khoảng hiệu lực); phiên thi công chạy lại chỉ-đọc sau deploy: cùng kết quả, thoát 0.
- `GET /api/auth/config` → `version 2.44`; **bảo trì BẬT** (`endsAt` 2026-10-31T14:48Z) — bật từ trước, không do lần phát hành này.
- Bản này mang luôn mục 2.43 (ô tích trong nhãn «check» không bị kéo dài — `14fb15f7`, `0aed466d`), vì 2.43 không có lần triển khai riêng.
- Bản 2.41 và 2.42 (29/10) đã lên production nhưng không có mục trạng thái trong sổ này. `wrangler deployments list` cho thấy hai lần deploy giữa 2.40 và 2.44: 07:51 (Worker `e9f1afa8-9a4c-43c8-b483-e05caff8a77a`) và 09:31 (Worker `28ab0dca-c42d-444a-8d8d-2d4362195b1b`), theo thứ tự là 2.41 rồi 2.42 (phiên này chỉ trực tiếp thấy `version 2.42` trước 13:08). Migration `0125` đã áp trước lần này (danh sách chờ lúc đó chỉ còn `0126`). Nội dung từng bản: nhật ký thay đổi `src/shared/changelog.ts`.
- Nghiệm thu: chỉ phần chỉ đọc; chưa bấm «Sửa» trên production (bấm là ghi thật), chưa thử trên iPhone thật. Còn chờ chủ: N5 (giao diện «Sửa» cho gắn loại / gắn riêng sắp áp dụng và chỗ xem dòng «Đã huỷ» — khuyến nghị để lượt sau); nợ NO-1…NO-7 ở sổ thi công.
- **Hoàn tác:** `wrangler rollback` về `28ab0dca` (2.42) an toàn khi CHƯA có dòng huỷ nào. **Sau khi đã có dòng huỷ** (suy từ mã, chưa tái hiện — NO-7): mã cũ không lọc `voided_at` nên có thể chọn dòng huỷ, còn CSDL chặn bản chụp trỏ dòng huỷ (`terms_rule_stale`) ⇒ xác nhận đơn dùng mức đó báo lỗi tới khi phát hành tiến lại. Cột và trigger của `0126` để lại vô hại với mã cũ; bỏ hẳn = migration sau thay lại trigger cũ.

## TRẠNG THÁI TRIỂN KHAI (cũ) — Phiên bản 2.40 ĐÃ LÊN PRODUCTION (Tệp kèm tin vé hỗ trợ: ảnh JPG / PNG / HEIC hoặc PDF, tối đa 5 tệp và 10 MB mỗi tin, 20 tệp / giờ mỗi tài khoản; ảnh thu nhỏ trên máy người gửi; Toàn quyền gỡ được tệp gửi nhầm — ADR-0144) — CÓ migration `0124_ve_ho_tro_tep` + kho R2 MỚI `tourdao-sales-ho-tro` — triển khai 2026-10-28 21:55 (giờ VN)

Ghi 28/10/2026 từ khối tóm tắt của `npm run trien-khai` (chủ chạy `day-len`, tạo kho, `trien-khai`) và lệnh CHỈ ĐỌC của phiên thi công (nhánh `claude/modest-sanderson-b148ce`):
- Commit `main` = `origin/main`: `d9cf8adb`. Worker Version ID: `133922a5-8a79-4aa4-85a4-6137f9ac1cc4`. Điểm khôi phục Time Travel trước khi áp: `00001c30-00000000-00005112-42a90e2baf7dbdc37b2cb61907f98fe8`.
- Migration đã áp: `0124_ve_ho_tro_tep.sql` (`d1 migrations list --remote` → «No migrations to apply!»). Binding lúc deploy có `env.HO_TRO (tourdao-sales-ho-tro)` cạnh `env.HO_SO`. Cổng phiên bản trước và sau deploy: ĐẠT. `audit-invariants --db remote`: «Mọi bất biến đạt, 5 cảnh báo».
- e2e 76/77 xanh. ĐỎ `chong-ghi-trung` ở bước T14 (`POST /api/orders` không vé → 500, kỳ vọng 201) khi chạy 3 nhóm song song, cùng lúc máy có ba `wrangler dev` của phiên khác. Chạy RIÊNG lại trên đúng mã `d9cf8adb` ngay sau đó: 4/4 xanh, T14 xanh ⇒ coi là lỗi môi trường dưới tải (khuôn «500 không thân» của proxy `wrangler dev` — CHƯA chứng minh, vì đầu ra e2e không in thân phản hồi). Đợt này không đổi mã lập đơn hay router. Chủ chọn tiếp tục.
- `GET /api/auth/config` → `version 2.40`; **bảo trì BẬT** (`endsAt` 2026-10-31T14:48Z) — đã bật từ trước lần phát hành này, không do nó. `GET /js/feedback.js` là bản mới (có nút đính kèm `ht-tep-nut`, `image/heic`, `tepLoi`).
- Tạo kho: `npx wrangler r2 bucket create tourdao-sales-ho-tro`. Wrangler 4.147 hỏi thêm «Would you like Wrangler to add it on your behalf?» — trả lời **No**. Lần này trả lời yes ⇒ wrangler viết lại `wrangler.jsonc` ở checkout gốc (thêm binding thừa `remote: true` trỏ kho thật, đổi thụt lề) và `trien-khai` dừng «cây làm việc còn thay đổi»; chủ `git restore wrangler.jsonc` rồi chạy lại.
- Nghiệm thu: chỉ phần chỉ đọc; chưa thử trang có đăng nhập trên production, **chưa thử trên iPhone thật** (danh sách ở `docs/HANDOFF-FEEDBACK.md`, mục «Tệp kèm tin vé hỗ trợ»). Cảnh báo `R-FBK-1` của `audit-invariants` (tệp tải dở hay chờ xoá kho) dọn bằng `POST /api/feedback/tep-cho-xoa/chay-lai` (Toàn quyền). Nợ: `docs/BACKLOG.md` mục 52 (`BL-VE-TEP-…`); `BL-VE-TEP-DOC-SAU-LO` chờ chủ quyết.
- **Hoàn tác:** `wrangler rollback` — bảng `fbk_attachment` thừa ra không làm hỏng mã cũ; tệp đã gửi nằm lại trong kho (mã cũ không đọc).

## TRẠNG THÁI TRIỂN KHAI (cũ) — Phiên bản 2.39 ĐÃ LÊN PRODUCTION (Đưa đón theo nhóm dịch vụ: Quản trị bật / tắt «Có đưa đón» cho từng nhóm ở màn Dịch vụ; hàng «Chọn nhanh» Bến cảng Vinpearl / Bến tàu Nha Trang ở form lập đơn — ADR-0118) — CÓ migration `0121_dua_don_theo_nhom_va_diem_nhanh` — triển khai 2026-10-28 18:19 (giờ VN)

Ghi 28/10/2026 từ khối tóm tắt của `npm run trien-khai` (chủ chạy `day-len` + `trien-khai`) và lệnh CHỈ ĐỌC của phiên dựng lại ADR-0118 (nhánh `claude/service-group-pickup-setup-ae4465`, nhánh 14/10 `claude/tour-dao-booking-audit-bc6c77` dựng lại trên main 2.38; ruling ở `docs/superpowers/plans/2026-10-14-dot-2-luot-1-thi-cong-nhat-ky.md`):
- Commit `main` = `origin/main`: `714fe749`. Worker Version ID: `628ed5a5-4690-4f1d-8d39-54bdde7180ab`. Điểm khôi phục Time Travel trước khi áp: `00001c04-00000004-00005112-085e36ff094d86ac8f3af3a774f63ae5`.
- e2e xanh; migration đã áp: `0121_dua_don_theo_nhom_va_diem_nhanh.sql` (`d1 migrations list --remote` → «No migrations to apply!»). Cổng phiên bản trước và sau deploy: ĐẠT. `audit-invariants --db remote`: «Mọi bất biến đạt, 5 cảnh báo».
- `GET /api/auth/config` → `version 2.39`, bảo trì tắt; `GET /js/order-form.js` là bản mới (có `transferEnabled`, `quickPickOrder`).
- Chủ đồng ý Ruling R-M và R-T ngày 28/10 (sổ thi công mục «Chủ quyết»). Mọi nhóm vẫn **bật** đưa đón (mặc định 1) ⇒ không ai thấy đổi cho tới khi Quản trị tắt một nhóm. Tắt nhóm có đơn đã xác nhận còn lượt thì đơn đó chỉ bỏ được lượt, và không đổi được ngày đi cho tới khi bỏ (R-T) — nên đếm trước khi tắt.
- Nghiệm thu: chỉ phần chỉ đọc; chưa thử trang có đăng nhập trên production, chưa thử trên iPhone thật. Câu đếm chỉ-đọc hai mã `CANG_VINPEARL`, `BEN_TAU_NHA_TRANG` trước phát hành: phiên này không thấy kết quả (chưa kiểm).

## TRẠNG THÁI TRIỂN KHAI (cũ) — Phiên bản 2.38 ĐÃ LÊN PRODUCTION (rà chữ Trang chủ: «Đơn đi», «ghi ngày …»; Hoa hồng đối tác «Có sẵn»; ẩn hai ô «Doanh thu của tôi» / «Đơn nháp» với người không lập được đơn; «Sheet đã đổi giá: <tên dịch vụ>»; trợ giúp Kế toán khớp màn hình; dải nhắc bảo mật hai lớp trên điện thoại không còn bị ô tìm che) — KHÔNG migration — triển khai 2026-10-28 14:03 (giờ VN)

Ghi 28/10/2026 từ khối tóm tắt của `npm run trien-khai` (chủ chạy `day-len` + `trien-khai`) và một lệnh CHỈ ĐỌC của phiên rà chữ Trang chủ (nhánh `claude/partner-commission-menu-logic-6f9db3`):
- Commit `main` = `origin/main`: `431bb82f`. Worker Version ID: `556acf7b-8d6e-4189-a2ea-366d0fddbf05`. e2e xanh; migration đã áp: không có.
- Cổng phiên bản trước và sau deploy: ĐẠT. `audit-invariants --db remote`: «Mọi bất biến đạt, 5 cảnh báo». `GET /api/auth/config` → `version 2.38`, bảo trì tắt.
- Nghiệm thu: chỉ phần chỉ đọc; chưa thử trang có đăng nhập trên production, chưa thử trên iPhone thật.
- Bản 2.36 và 2.37 (27/10) đã lên production nhưng không có mục trạng thái trong sổ này; nội dung xem nhật ký thay đổi `src/shared/changelog.ts`.

## ĐÃ PHÁT HÀNH ở bản 2.42 (29/10/2026) — Đóng dần lỗ TNV-G1: ô đếm thu trước trên Trang chủ Kế toán, tin «đã duyệt hoàn», hai dòng tiền đơn huỷ (ADR-0089; migration `0125`)

Ghi chú 29/10: tiêu đề cũ của mục này là «ĐANG CHỜ PHÁT HÀNH 2.42 (số tạm)»; production đã chạy 2.42 trước lần 2.44 (xem mục 2.44 ở trên). Đoạn dưới là ghi chú gốc lúc chờ, giữ nguyên.

Ghi 28/10/2026 (nhánh `claude/nostalgic-aryabhata-066936`, chưa vào `main`; KHÔNG phải trạng thái production). Khi phát hành: **cần `npm run trien-khai`**, CÓ migration `0125_tin_duyet_hoan_thu_truoc` (chỉ dựng lại view hộp thư `v_aud_order_event`, thêm một hành động — không đụng dòng dữ liệu). Phải lên SAU 2.40 (`0124`); số bản và số migration là TẠM — số 2.41 TRÙNG nhánh `claude/pricing-age-discount-config-328499` (nút Đổi cho mức tạo hôm nay, cũng 2.41 tạm) — nhánh đó ĐÃ vào `main` trên máy (a6720431, 28/10, chưa lên GitHub), nên nhánh NÀY là nhánh gộp sau: khi nhập `main` vào nhánh, đổi mục nhật ký thay đổi của nhánh này thành **2.42** và sửa `src/shared/app-info.test.ts`. Ghép thử trong bộ nhớ (`git merge-tree`, 28/10): chỉ vướng `src/shared/changelog.ts`; gói trang Đơn hàng sau ghép 96.681 byte, dưới trần 96.700 (kiểm 28/10: chưa nhánh nào khác giữ `0125`; `wrangler d1 migrations list --remote` cho thấy CSDL production đã áp tới `0124`, chỉ còn `0125`). Sau khi triển khai, nhắc Kế toán / Toàn quyền **tải lại Nền tảng**: bản giao diện cũ không biết loại tin mới nên ngăn thông báo báo lỗi tới khi tải lại (như tin «chờ xác nhận» ở 0120). **Chưa đóng TNV-G1**: còn 6 ca sổ vàng `golden/don-huy-coc.json` chờ chủ xác nhận (01, 02, 04, 08, 13 đã viết lại chữ 28/10; 07 chờ đặc tả chứng từ `docs/superpowers/specs/2026-10-28-dong-tnv-g1/dac-ta-chung-tu-hoan-ngoai.md`). Hoàn tác: `wrangler rollback` — view có thêm một hành động thì mã cũ chỉ bỏ qua dòng đó (loại tin lạ trả `null`).

## ĐÃ PHÁT HÀNH ở bản 2.36 (27/10/2026) — Bước xác nhận đơn + «Gửi đơn» + nháp riêng tư (ADR-0135, ADR-0136)

Ghi chú 28/10: tiêu đề cũ của mục này là «ĐANG CHỜ PHÁT HÀNH … CHƯA triển khai»; production đã qua 2.36 và 2.37 trước lần 2.38. Đoạn dưới là ghi chú gốc lúc chờ, giữ nguyên.

Ghi 27/10/2026 bằng lệnh CHỈ ĐỌC (phiên xác nhận đơn; chủ chạy `day-len` + `trien-khai`): `origin/main` = `7b5c8218`; `GET /api/auth/config` → `version 2.36`; `d1 migrations list --remote` → không còn migration chờ; `audit-invariants --db remote` đạt, 5 cảnh báo cũ; trang chủ 200, API không phiên 401. Worker Version ID chưa ghi. Chế độ bảo trì đang bật (tới 2026-10-30) nên **chưa thử luồng có đăng nhập** trên production. C0 (đếm nháp cũ đã có khoản thu) chưa chạy: hàng rào chặn AI chạy `d1 execute --remote`, chủ tự chạy. Phần dưới là ghi chú lúc chờ phát hành, giữ để tra.

Ghi 27/10/2026 (lúc chờ phát hành; nhánh `claude/xac-nhan-don-thi-cong`). Khi phát hành: **cần `npm run trien-khai`, CÓ migration `0119_yeu_cau_xac_nhan`** (ba bảng); phiên phát hành kiểm lại số migration (`ls migrations`, mọi nhánh chưa gộp) và số phiên bản ở bước A.0 (mục nhật ký đầu `src/shared/changelog.ts`, kỳ vọng ở `src/shared/app-info.test.ts`). Trước khi chạy `trien-khai`, chủ đếm nháp cũ đã có khoản thu (lệnh ở kế hoạch `docs/superpowers/plans/2026-10-19-xac-nhan-don.md`, Task 2.2 Step 0). Task 3.3b (sửa tiền khi đơn chờ) HOÃN — bản này chạy Hướng 2. Sau phát hành: Toàn quyền đánh dấu dịch vụ / nhóm cần xác nhận qua `POST /api/cai-dat/xac-nhan-don` (giao diện cài đặt chờ Đợt 5; mặc định chưa đánh dấu nên đa số đơn Đối tác đi nhánh B). Việc treo: kịch bản Chrome cũ nhắc ô «Thanh toán trước» (ghi chú đầu tệp), ba lệch chữ ADR ở `docs/SYSTEM-DESIGN.md` §16 chờ chủ.

## TRẠNG THÁI TRIỂN KHAI (cũ) — Phiên bản 2.35 ĐÃ LÊN PRODUCTION (PR 3 «Hoa hồng + Hỗ trợ»: trang Hỗ trợ làm lại — ba thẻ, danh sách hai cột, luồng trao đổi, Gửi yêu cầu, Nhóm hỗ trợ dạng bảng; bảng từ lượt 4: «Việc của nhóm», «Hướng dẫn») — KHÔNG migration — triển khai 2026-10-27 10:32 (giờ VN)

Ghi 27/10/2026 bằng lệnh CHỈ ĐỌC (người kiểm độc lập, phiên Hoa hồng + Hỗ trợ; chủ chạy `day-len` + `trien-khai`):
- Commit `main` = `origin/main`: `33e226eb`. Worker Version ID: `0024b0ba-197e-4042-a6ec-63e08d41c63d` (tạo 2026-10-27T03:32:14Z). Bản liền trước: `0bc2e81d-25b9-4f06-8caa-1802ac6eb362` (2.34).
- `GET /api/auth/config` → `version 2.35`; `kiem-phien-ban.mjs --sau-deploy` ĐẠT; `d1 migrations list --remote` → «No migrations to apply!»; `audit-invariants --db remote` → «Mọi bất biến đạt, 5 cảnh báo»; `GET /feedback` 200, `GET /js/feedback.js` là bản mới.
- Chế độ bảo trì ĐANG BẬT (tới 2026-10-30T04:56Z) — chưa thử trang có đăng nhập trên production. Nghiệm thu: ĐẠT (phần chỉ đọc). Nợ I-1 (bảy ca giao diện theo quyền không còn kịch bản Chrome canh, dựa vào kỷ luật): sổ `docs/superpowers/plans/2026-10-25-hoa-hong-ho-tro-thi-cong-nhat-ky.md`.

## TRẠNG THÁI TRIỂN KHAI (cũ) — Phiên bản 2.34 ĐÃ LÊN PRODUCTION (PR 2 «Hoa hồng + Hỗ trợ»: trang Hoa hồng đối tác làm lại — hai thẻ «Mức đang áp dụng» / «Thiết lập», Tra nhanh, Đổi / Ngừng trong hộp trượt; bảng từ lượt 3: «Chính sách hoa hồng», «Mức riêng», «Đang áp dụng / Sắp áp dụng / Đã ngừng» ở mọi màn cùng nghĩa) — KHÔNG migration — triển khai 2026-10-27 00:32 (giờ VN)

Ghi 27/10/2026 bằng lệnh CHỈ ĐỌC (người kiểm độc lập, phiên Hoa hồng + Hỗ trợ; chủ chạy `day-len` + `trien-khai`):
- Commit `main` = `origin/main`: `7c9f4207`. Worker Version ID: `0bc2e81d-25b9-4f06-8caa-1802ac6eb362` (tạo 2026-10-26T17:32:55Z). Bản liền trước: `bf53dd8e-2100-409a-be09-f7dfdfb6f9f1` (2.33).
- `GET /api/auth/config` → `version 2.34`; `kiem-phien-ban.mjs --sau-deploy` ĐẠT; `d1 migrations list --remote` → «No migrations to apply!»; `audit-invariants --db remote` → «Mọi bất biến đạt, 5 cảnh báo»; `GET /js/hoa-hong.js` là bản mới.
- Chế độ bảo trì ĐANG BẬT (tới 2026-10-30T04:56Z) — chưa thử trang có đăng nhập trên production. Nghiệm thu: ĐẠT (phần chỉ đọc); bằng chứng hành vi ở máy thử (sổ `docs/superpowers/plans/2026-10-25-hoa-hong-ho-tro-thi-cong-nhat-ky.md`).

## TRẠNG THÁI TRIỂN KHAI (cũ) — Phiên bản 2.33 ĐÃ LÊN PRODUCTION (PR máy chủ «Hoa hồng + Hỗ trợ»: Kế toán tìm đối tác theo tên — ADR-0141; nút «Đổi» mức hoa hồng và chính sách mức TA; tra theo loại; hàng đợi Hỗ trợ lọc nhiều trạng thái, tìm, đếm; dòng hệ thống chỉ người xử lý thấy) — KHÔNG migration — triển khai 2026-10-26 16:22 (giờ VN)

Ghi 26/10/2026 bằng lệnh CHỈ ĐỌC (người kiểm độc lập, phiên Hoa hồng + Hỗ trợ; chủ chạy `day-len` + `trien-khai`):
- Commit `main` = `origin/main`: `4976cc00`. Worker Version ID: `bf53dd8e-2100-409a-be09-f7dfdfb6f9f1` (`wrangler deployments list`, tạo 2026-10-26T09:22:52Z). Bản liền trước: `02f8c931-9f22-4bbe-831b-d256a8bd1af5` (04:48Z — bản 2.32 của phiên khác, chưa có mục trạng thái riêng; 2.31 cũng chưa có).
- `GET /api/auth/config` → `version 2.33`; `kiem-phien-ban.mjs --sau-deploy` ĐẠT; `d1 migrations list --remote` → «No migrations to apply!»; `audit-invariants --db remote` thoát 0 (5 cảnh báo, R-CTL-1 9 dịch vụ chưa phân nhóm). GET không phiên `nguoi-huong`, `feedback/queue` → 401.
- Chế độ bảo trì ĐANG BẬT (`endsAt` 2026-10-30T04:56Z) — không do đợt này.
- Nghiệm thu: ĐẠT CÓ ĐIỀU KIỆN — hành vi theo quyền chỉ có bằng chứng trên máy thử (npm test, e2e 72/72 trên `4976cc00`). Còn: chủ hoặc Kế toán thử chỉ-đọc trên production (gõ tên đối tác ở trang Hoa hồng ra kết quả; trang đơn không có ô «Đặt qua đối tác»). Sổ: `docs/superpowers/plans/2026-10-25-hoa-hong-ho-tro-thi-cong-nhat-ky.md`.

## TRẠNG THÁI TRIỂN KHAI (cũ) — Phiên bản 2.30 ĐÃ LÊN PRODUCTION (màn «Sổ công nợ» cho Kế toán / Toàn quyền — P1 của kế hoạch `docs/superpowers/plans/2026-10-24-so-cong-no-doi-tac-ke-hoach.md`; route chỉ đọc `GET /api/ledger/ben/:partyId`; mục menu gộp «Sổ công nợ & khoá sổ») — KHÔNG migration — triển khai 2026-10-25 14:30

Ghi 25/10/2026 bằng lệnh CHỈ ĐỌC trên máy dự án (phiên phân tích góp ý; khối cuối của `trien-khai` 2.30 chạy ở phiên sổ công nợ, chưa ai dán vào đây):
- Commit `main`: `a575f2d9`. Worker Version ID: `4aa1eff4-b089-44f4-8fd8-b7833cb98ce1` (`wrangler deployments list`, tạo 2026-10-25T07:30:42Z).
- `node scripts/kiem-phien-ban.mjs --sau-deploy` → «ĐẠT: production đang chạy đúng bản 2.30.»; `wrangler d1 migrations list tourdao-sales-db --remote` → «No migrations to apply!»; `audit-invariants --db remote` → «Mọi bất biến đạt, 5 cảnh báo (D1 remote)».
- e2e và điểm khôi phục Time Travel của lần này: **chưa ghi** (không thấy khối cuối; `trien-khai` chỉ đưa lên sau khi e2e xanh). Kịch bản Chrome cho màn Sổ công nợ: **chưa chạy** (phiên sổ công nợ tự báo).
- Nghiệm thu chỉ đọc 25/10 14:47 giờ VN (phiên phân tích góp ý): `GET /api/auth/config` → bản 2.30 và **chế độ bảo trì đang bật** (tự tắt 26/10 09:11 giờ VN); tệp giao diện công khai `js/parties.js`, `js/orders.js`, `js/order.js`, `js/cuoc-chuyen.js`, `js/so-cong-no.js` có mã của tính năng 2.29 / 2.30. **Chưa nghiệm thu trên màn hình** (AI không đăng nhập; đang bảo trì): việc của chủ ở dòng dưới và dòng «Còn lại» của khối 2.29.
- **Còn lại (chủ):** Kế toán mở «Sổ công nợ & khoá sổ» trên iPhone và máy tính, đối chiếu số dư vài bên với sổ tay.
- **Chờ đi cùng lần phát hành sau (ghi 25/10, sau khi nhánh `claude/chot-so-dai-ly-dot-2` vào `main`):** mục nhật ký thay đổi **2.31** (số tạm) — chỉ đổi nhãn bảng kiểm khoá tháng thành «Khoản thu chờ đối chiếu», KHÔNG migration. Chủ dặn không triển khai riêng. Phiên phát hành kế tiếp, ở bước A.0: gộp mục của mình vào mục 2.31 (cùng một số) và sửa ngày, đừng chồng thêm số mới — cổng «bản ở máy mới hơn production» đã qua sẵn nhờ mục này, nên tự kiểm mình đã ghi mục chưa. **Thêm ADR-0107** (nhánh `claude/adr-0107-dat-gap-ban-hang`, gộp vào mục 2.31 ngày 25/10): đổi QUYỀN và luật máy chủ — Bán hàng tự bấm «Đặt gấp»; lệnh kèm lý do đặt gấp mà lượt đưa đón chưa qua hạn chốt bị 409 `short_notice_not_needed`, kể cả Quản trị; nhãn «Điều chỉnh khẩn cấp». Vẫn KHÔNG migration, nhưng 2.31 không còn là «chỉ đổi nhãn»: phiên phát hành chạy đủ e2e (có `chang-hanh-khach`, `tai-xe-cuoc`) và đọc mục «Kết quả thi công» cuối `docs/superpowers/plans/2026-10-25-adr-0107-dat-gap-ban-hang.md` (người kiểm độc lập). Nếu đổi số 2.31 thì sửa theo các chữ «bản 2.31» ở `docs/VAN-CHUYEN.md`.

## TRẠNG THÁI TRIỂN KHAI (cũ) — Phiên bản 2.29 ĐÃ LÊN PRODUCTION (góp ý màn Hỗ trợ: mức TA gắn riêng — ADR-0138; SĐT người đi kèm cho tài xế công ty — ADR-0139; lọc «Chưa có người phụ trách»; khoá «Xác nhận đơn» khi chưa có ngày; nhãn «Đã nhập phần mềm kế toán») — migration `0118_muc_ta_gan_rieng` đã áp — triển khai 2026-10-25 06:04

Khối cuối của `npm run trien-khai` (chủ chạy trên máy dự án, AI đọc từ Terminal của phiên):
- Commit `main`: `17fb22d0`. Worker Version ID: `f930862c-c356-4f58-8ead-125a483eb525`.
- e2e: 72/72 kịch bản xanh. Cổng phiên bản trước và sau deploy: ĐẠT («production đang chạy đúng bản 2.29»).
- Điểm khôi phục Time Travel trước khi áp: `00001879-00000000-0000510e-83b28fe21ffa01f07d67b3580a5cf1e3`.
- `audit-invariants --db remote`: «Mọi bất biến đạt, 5 cảnh báo (D1 remote)»; `R-PRC-1`, `R-PRC-5` (mở rộng cho mức riêng) đều ✓.
- **Còn lại (chủ):** thử trên iPhone màn hồ sơ đại lý (gắn / kết thúc mức riêng) và màn cuốc của tài xế công ty; Quản trị thêm SĐT vào Danh bạ cho HDV chưa có số; Kế toán xác nhận ca vàng SV-TA-07/08.

## TRẠNG THÁI TRIỂN KHAI (cũ) — Phiên bản 2.28 ĐÃ LÊN PRODUCTION (gồm 2.27: nút «Từ chối» đơn — ADR-0030 điều 1 — và bộ đếm + hạn mức Từ chối — ADR-0032 kèm sửa đổi điều 5 ngày 24/10; và 2.28: sửa sổ đại lý của phiên khác) — migration `0117_han_muc_tu_choi` đã áp — triển khai 2026-10-24 (giờ chưa ghi)

Ghi 24/10/2026 bằng lệnh chỉ đọc chủ chạy trên máy dự án, kết quả chủ dán vào chat (máy của phiên ghi bị proxy chặn `booking.tourdao.vn` và không có đăng nhập Cloudflare): `node scripts/kiem-phien-ban.mjs --sau-deploy` → «ĐẠT: production đang chạy đúng bản 2.28.»; `wrangler d1 migrations list tourdao-sales-db --remote` → «No migrations to apply!»; `node scripts/audit-invariants.mjs --db remote` → «Mọi bất biến đạt, 5 cảnh báo (D1 remote).»
- Commit `main`: `ed174142`. Worker Version ID: **chưa ghi** (chủ chưa dán khối cuối của `trien-khai`).
- **Kiểm định kỳ mới:** `R-DSP-4`, `R-DSP-5`, `R-DSP-6`, `R-DSP-7` đều ✓ — không có dòng nào trong khe giữa lúc áp migration và lúc deploy. Năm cảnh báo đều không thuộc việc này: lần thu người thu chưa rõ (22), `R-ORD-DC1w` (1), `R-VC-14` (7), `R-ORD-9` (1), `R-CTL-1` (5).
- **Lần `trien-khai` đầu (24/10) dừng đúng:** e2e chính thức đỏ H5 (route Từ chối ghi hai lần một lệnh ở nhánh «chỉ đo vượt» và thua đua); chủ gõ `k`, chưa áp gì. Vá ở nhánh `va-tu-choi-ghi-mot-lan` theo phương án A chủ chọn (ADR-0032 sửa đổi điều 5, commit `187faa89`): nhật ký chạm hạn mức nằm trong chính lô Từ chối, không thêm route nào vào `GHI_NHIEU_LAN`. Người kiểm độc lập ĐẠT. Lần `trien-khai` thứ hai đi hết (e2e đủ bộ theo `trien-khai`; khối cuối chưa dán vào chat).
- **Vì sao H5 lọt tới e2e chính thức:** bài harness không gửi `idempotency-key` nên không qua lớp vé; e2e bổ sung trên máy phiên (tắt Turnstile vì proxy) không chép bước đối chiếu H5 của `run.mjs`. Đã thêm bài H5 đi qua lớp vé (`src/modules/dispatch/han-muc-route.test.ts`) và bẫy ở `docs/CHANGE-GUIDE.md` z26.
- **Hạn mức đang ở chế độ «Chỉ đo» 2/15** (dòng gieo): không ai bị chặn.
- **Còn lại (chủ):** nghiệm thu bằng tay theo danh sách AI gửi trong chat 24/10; sau 1–2 tuần xem bảng số lần và quyết bật «Chặn» (bước 4 dưới). Hình thức ghi sửa đổi ADR-0032 tại chỗ (thay vì ADR mới) chờ chủ trả lời «giữ» / «tách». Nợ N-2 (một dòng đề xuất cho `web/CLAUDE.md`) để sau theo lời chủ.

## Nút «Từ chối» + hạn mức Từ chối (ADR-0030 điều 1, ADR-0032; migration `0117_han_muc_tu_choi.sql`; nhật ký thay đổi 2.27) — ĐÃ PHÁT HÀNH 24/10 cùng bản 2.28 (xem mục trên) — RUNBOOK (giữ để tra)

**Trạng thái (ghi 2026-10-23, người thi công hạn mức):** nhánh `han-muc-ke-hoach` (chứa cả mã nút Từ chối của nhánh `tu-choi-han-muc`), CHƯA gộp `main`, CHƯA kiểm độc lập (H13). Kế hoạch `docs/superpowers/plans/2026-10-23-han-muc-tu-choi-thi-cong.md`, sổ `…-thi-cong-nhat-ky.md`. Q-PH: chủ chốt phát hành CHUNG hai việc một lần (chat 2026-10-23 «… phát hành chung …»); kiểm độc lập ĐẠT CÓ ĐIỀU KIỆN, hai mục NÊN SỬA đã vá; chủ đã duyệt giao diện kèm đổi thứ tự nút thẻ «Đơn của tôi».

1. **Số migration lúc gộp:** ngay trước `day-len`, `ls migrations` trên `main` mới nhất và `git ls-tree --name-only <nhánh> migrations/` cho mọi nhánh chưa gộp; `0117` đã bị dùng ⇒ đổi tên tệp sang số kế tiếp (bài kiểm tìm theo đuôi `_han_muc_tu_choi.sql`, dòng gieo không mang số — không phải sửa gì khác ngoài dòng `0117` ở `docs/SYSTEM-DESIGN.md` §5 Migration). Số nhật ký thay đổi: mục đầu của `main` + 1.
2. **Phát hành:** `npm run day-len -- han-muc-ke-hoach` rồi `npm run trien-khai` (có migration ⇒ trien-khai lấy điểm Time Travel TRƯỚC khi áp và deploy NGAY sau migration). Lần đầu chạy ở chế độ **«Chỉ đo» 2/15** (dòng gieo) — không ai bị chặn.
3. **Ngay sau deploy:** `node scripts/audit-invariants.mjs --db remote` — `R-DSP-6` có thể cảnh báo vài dòng mở trong KHE giữa lúc áp migration và lúc deploy (mã cũ chưa ghi sự kiện): rà tay đúng các dòng có `valid_from_at` trong khe; ngoài khe là lỗi mã. `R-DSP-5`, `R-DSP-7` phải 0.
4. **Sau 1–2 tuần:** Toàn quyền mở Chính sách điều phối → thẻ «Hạn mức Từ chối của hướng dẫn viên», xem số lần; thấy hợp lý thì chọn «Chặn» và bấm Lưu cài đặt (không cần phát hành mã).
5. **Đường lùi:** `wrangler rollback` chỉ lùi Worker; ba bảng mới ở lại (chỉ thêm, bản cũ không đọc) — vô hại. Bản cũ chạy trên CSDL mới thì Nhận / Giao không ghi sự kiện ⇒ `R-DSP-6` báo các dòng đó (cảnh báo).

## Lần phát hành kế tiếp: Sổ đại lý đợt 2 (ADR-0079, ADR-0078 điều 7–10, ADR-0132; migration `0112`, `0113` — số tạm; nhật ký thay đổi 2.24 — số tạm) — ĐÃ PHÁT HÀNH bản 2.24 ngày 19/10/2026 (sửa tiêu đề 25/10; dòng «Trạng thái» bên dưới là lúc soạn runbook) — RUNBOOK

**Trạng thái (ghi 2026-10-19, Task 14):** nhánh `claude/objective-euclid-1c8113`, CHƯA gộp `main`, CHƯA lên production. Đặc tả `docs/superpowers/specs/2026-10-18-so-dai-ly-dot-2/README.md` §5 (phát hành, hoàn tác); sổ thi công `docs/superpowers/plans/2026-10-18-so-dai-ly-dot-2-thi-cong-nhat-ky.md`. Đổi số 19/10 (Ruling R-P11): chữ «0111» của hồ sơ cũ nay là `0112`, «0112» (chụp bù) nay là `0113`, «2.18» / «2.22» nay là 2.24.

**0. Điều kiện diễn tập khôi phục — chủ ĐÃ BỎ cho lần này (19/10).** Chủ dự án duyệt 18/10 (nguyên văn ở `docs/quyen-hoan.json`, mục HC-5.19, trường `xay_tren_cho_phep`): «… chỉ phát hành sau khi đã diễn tập khôi phục dữ liệu.» Ngày 19/10 chủ nói lời mới, do tác tử điều phối chuyển lại (không phải chủ gõ trực tiếp vào phiên thi công), nguyên văn: «bỏ qua khôi phục dữ liệu». Vì vậy diễn tập HC-5.19 **không còn là điều kiện của lần phát hành này**; mục HC-5.19 ở `docs/quyen-hoan.json` vẫn giữ hạn 2026-11-05 (lời mới không gia hạn, không đóng mục — sửa tệp đó là việc của chủ). Hệ quả cần biết: đường lùi «khôi phục Time Travel» ở bước 6 vẫn CHƯA được diễn tập lần nào.

**1. Số migration lúc gộp** (kiểm 2026-10-19 17:50 giờ VN bằng `git ls-tree --name-only <nhánh> migrations/` cho mọi nhánh chưa gộp và `ls migrations` của mọi worktree; KHÔNG `git fetch`): `main` có tới `0111_ten_luat_chuyen_khach` và — gộp trong lúc viết, kiểm lại 18:25 — `0115_chon_don_khung_gio`; nhánh này `0112_so_dai_ly_dot_2`, `0113_chup_bu_khach_le`; nhánh `claude/pricing-discounts-customer-types-edb51c` (worktree `optimistic-wu-2c3796`) giữ `0114_chiet_khau_theo_loai_khach`. Không trùng. Nếu `0115` lên production trước, `0112`/`0113` áp sau vẫn được (wrangler theo dõi theo TÊN, khuôn hai tệp `0016_*`) — hai bên không chung đối tượng (đã đọc tên tệp, CHƯA đọc nội dung `0115`). Kiểm lại ngay trước `day-len`; nhánh khác gộp trước mà đụng `0112`/`0113` thì đổi số nhánh này (bài `src/migrations-so-dai-ly-dot-2.test.ts` tìm theo đuôi `_so_dai_ly_dot_2.sql`; đổi `0113` thì đổi cả dấu `he-thong:0113` ở migration, câu đếm (sau) và `src/chup-bu.test.ts` — khuôn R-P11). Số nhật ký 2.24: `main` đã dùng 2.22, `worktree-xac-nhan-don` giữ 2.23 — kiểm lại ở bước A.0.

**2. Trước phát hành — chủ chạy câu đếm chỉ đọc** (`docs/superpowers/specs/2026-10-18-so-dai-ly-dot-2/cau-dem-chi-doc.sql`, mười câu; AI không chạy `--remote`). Đứng ở thư mục gốc của dự án, chạy cả tệp một lần (mỗi câu một dòng `SELECT`; câu (sau) chạy lúc này ra 0 là đúng):

```
grep -v '^--' docs/superpowers/specs/2026-10-18-so-dai-ly-dot-2/cau-dem-chi-doc.sql | grep -v '^$' | while read -r c; do echo "== $c" | cut -c1-90; CI=1 npx wrangler d1 execute tourdao-sales-db --remote --command "$c" </dev/null; done
```

Dán kết quả vào bảng «Kết quả câu đếm của chủ» của sổ thi công. Đọc kết quả:
- **(lai) phải bằng 0.** Khác 0 ⇒ DỪNG, báo: «Chụp bù» không phủ đơn lai, đơn sẽ kẹt «Đã giao» (`BL-SDL2-DON-LAI`).
- **(b1 không có điều khoản ALL phủ ngày xác nhận) phải bằng 0.** Khác 0 ⇒ DỪNG, báo: `0113` bỏ IM LẶNG các đơn đó nên sau phát hành câu (sau) sẽ nhỏ hơn (b1). Cách gỡ: thêm dòng điều khoản «mọi dịch vụ» của công ty chủ phủ ngày xác nhận của các đơn đó (màn «Người bán dịch vụ»; chưa kiểm màn có nhận ngày bắt đầu trong quá khứ không), đếm lại; hoặc sau phát hành Kế toán bấm «Chụp bù» từng đơn (cũng cần điều khoản phủ ngày đó, không thì 409 thiếu người bán).
- **(b1 xác nhận trước điều khoản ALL sớm nhất) nên bằng 0.** Khác 0 ⇒ báo, không chặn: bản chụp bù ghi ngày chụp = ngày bắt đầu điều khoản (Ruling R-50), người bán và hoa hồng không đổi.
- **(b1) = 0** ⇒ có thể bỏ `0113` lúc gộp (Ruling R-P5) — khuyến nghị GIỮ (câu `INSERT … SELECT` rỗng vô hại; bỏ tệp phải sửa cùng lúc các bài B1–B5 của `src/chup-bu.test.ts`). Ghi lại số dòng dịch vụ của (b1) cho bước 4.
- **(a), (b1x), (b2), (b3), (e)** là việc của Kế toán sau phát hành (mục 5), không chặn.

**1b. (Đã xong 19/10)** Nhánh chiết khấu theo loại khách (ADR-0133) đã gộp sau nhánh này, đổi migration `0114` thành `0116` và lên production bản 2.25 — xem mục «Phiên bản 2.25» bên dưới. Việc kiểm lại `R-BIL-2`, sổ vàng và `src/hoa-hong-mot-nguon.test.ts` đã nằm trong bộ kiểm chính xanh của lần phát hành đó.

**2b. Nhánh đang SAU `main`** (kiểm 18:25: `main` có thêm ~29 commit, gồm nhật ký 2.22, 2.23 và `0115`): điều phối gộp `main` vào nhánh TRƯỚC `day-len` — chắc chắn xung đột ở `src/shared/changelog.ts` (hai bên cùng thêm mục đầu; mục nhánh này giữ số 2.24 nếu `main` vẫn dừng ở 2.23) và `src/shared/app-info.test.ts`; sau khi gộp chạy lại `npm test`, `npm run typecheck` và kiểm lại số migration như bước 1.

**3. Phát hành:** `npm run day-len -- claude/objective-euclid-1c8113` rồi `npm run trien-khai` (có migration ⇒ trien-khai tự lấy điểm Time Travel TRƯỚC khi áp — chép lại lệnh khôi phục nó in ra; e2e đủ bộ chạy trước). Theo `docs/QUY-TRINH-PHAT-HANH.md`; gặp lỗi Cloudflare 7403 thì xem mục cùng tên ở đó.

**4. Ngay sau `wrangler deploy`:**
1. Chạy câu (sau) (dòng cuối của tệp câu đếm): số bản chụp `he-thong:0113` PHẢI bằng số dòng dịch vụ của (b1) ở bước 2. Lệch ⇒ dừng, báo (đọc lại (b1 không có điều khoản ALL …)).
2. `node scripts/audit-invariants.mjs --db remote` (trien-khai đã chạy một lần; chạy lại SAU câu (sau)). Thoát 0 = sạch, 1 = vi phạm, **2 = không chạy được** (không phải sạch). Cảnh báo dự kiến, không chặn: `R-BIL-5w` (gần như mọi đơn «Đã giao» lượt 1 — `BL-SDL2-R-BIL-5W-ON`), `R-BIL-2w`, `R-ORD-DC1w`, `R-BIL-19w`. Lỗi (từ mốc `0112`) phải bằng 0.

**5. Việc của Kế toán sau phát hành** (danh sách từ câu đếm): (b2) cài mức rồi bấm «Chụp bù» (trang «Chụp bù mức», menu Thiết lập); (b3) ghi mức tay từng dòng thiếu; (e) đơn khách lẻ có dòng nhập tay — ghi tay «Tour Đảo bán» cho dòng đó (đã duyệt, A-14); (b1x) danh sách mã đơn + mã dịch vụ — sau khi đơn «Đã giao», bổ sung giá vốn bằng điều chỉnh có duyệt (loại «Giá vốn nhà cung cấp»); (a) đơn đã giao có dòng nhà cung cấp — bổ sung giá vốn tương tự (`R-BIL-2w` liệt kê). Ca vàng C-1…C-5 còn chờ Kế toán xác nhận (`golden/so-cong-no-luot-2.json`).

**6. Đường lùi.** `wrangler rollback` chỉ lùi Worker, **KHÔNG gỡ trigger của `0112`** (và không gỡ bản chụp `0113` đã ghi — vô hại với bản cũ). Khi `0112` đã áp mà Worker chạy bản cũ (sau rollback, hoặc vài giây giữa migration và deploy): «Đã giao» trả **500 chưa dịch** (lỗi `delivered_terms:`) cho (i) đơn có dòng nhập tay chưa ai ghi tay người bán (A-14) và (ii) đơn xác nhận trước `0090` chưa có bản chụp mà `0113` không chụp bù; dữ liệu không hỏng (cả lô huỷ) — nợ đường lùi của Task 2 (sổ thi công, Nợ Task 2). Phiếu «Đã giao» Worker cũ ghi không có `gross_snapshot` ⇒ kiểm định kỳ `R-BIL-17` báo LỖI cho các phiếu đó (đúng nghĩa, ghi lại mã đơn). Gỡ: một **migration MỚI** `DROP TRIGGER bil_posting_delivered_terms;` (số kế tiếp trên mọi nhánh), chủ áp bằng `wrangler d1 migrations apply --remote`; **không sửa tệp `0112` đã áp**. **Ca thứ hai sau rollback (người kiểm toàn nhánh nêu): khoản «khách trả bên kia» đang chờ.** Worker cũ lọc khoản chờ xác nhận (`PENDING_COMPANY`) chỉ theo người thu là Công ty, nên khoản khách trả cho đại lý / tại quầy nhà cung cấp mà Worker mới đã ghi và còn chờ «Bên kia đã nhận» sẽ **biến khỏi danh sách của Kế toán**, nhưng vẫn **chặn «Đã giao»** với câu «Công ty thu…» — câu sai, vì tiền không ở Công ty. Dữ liệu không hỏng. Cách gỡ: Kế toán huỷ khoản thu đó («Huỷ khoản thu», có lý do) rồi ghi thẳng khoản thu đúng người thu bằng bản cũ; khi Worker mới lên lại thì đối chiếu lại các đơn đã gỡ theo cách này. Khôi phục Time Travel về điểm của bước 3 lùi cả dữ liệu lẫn bảng `d1_migrations` và MẤT mọi ghi sau điểm đó — chỉ khi dữ liệu hỏng, và lùi Worker cùng lúc.

## Lần phát hành có xoá dữ liệu (ADR-0126 — Gói 2 lát H-5; migration `0108`) — ĐÃ áp trên production (bản 2.16) — RUNBOOK

**Trạng thái: migration `0108` ĐÃ áp trên production** (kiểm `d1 migrations list --remote` ngày 18/10/2026 → "No migrations to apply!"; cùng lần phát hành bản 2.16 với `0103`–`0105`, `0107` — xem mục «TRẠNG THÁI TRIỂN KHAI — Phiên bản 2.16» ngay dưới). **Việc 5 và việc 6 bên dưới CHƯA làm (chưa có bằng chứng nào đã làm) và PHẢI làm trước lần bấm «Thực hiện» xoá dữ liệu đầu tiên trên production.** Đừng khẳng định trạng thái production từ mục này — kiểm bằng `wrangler d1 migrations list … --remote` và `GET /api/auth/config`.

- **Migration:** `0108_xoa_an_danh.sql` áp SAU `0103`–`0107` (`0106` là vé hỗ trợ đợt 2a, đã ở `main`; `0107` là H-4; `0109`, `0110` của sổ vàng vận chuyển cũng đã ở `main`). Lúc phát hành kiểm số lại: `ls migrations` rồi `git ls-tree --name-only <nhánh> migrations/` cho mọi nhánh chưa gộp (CLAUDE.md §10). `0108` TẠO LẠI bốn trigger chặn sửa của giấy tờ / phiếu tự khai (DROP rồi CREATE) — vô hại khi bảng rỗng hay có dữ liệu; không gieo chính sách, không gieo con số thời hạn.
- **Không cần lệnh Cloudflare mới:** kho `HO_SO` đã có từ H-2. Quy trình chung vẫn là `npm run trien-khai` sau `day-len`.
- **Nhật ký thay đổi:** các mục 2.12–2.16 của nhánh này (2.12 H0/H1, 2.13 H2, 2.14 H3, 2.15 H4, 2.16 H5) đã lên production nguyên số, không đánh số lại (`GET /api/auth/config` → `"version":"2.16"`, kiểm 18/10/2026).

**Việc của chủ / kiểm trước phát hành:**
1. **Không đăng chính sách riêng tư trên production trước khi luật sư duyệt chữ VÀ bản này đã lên.** (Điều kiện Q1 cập nhật: phần «bản dựng có đường xoá» nay là hàng rào máy — cổng phát hành `src/cong-phat-hanh-anh-tu-khai.test.ts`; phần luật sư duyệt chữ và con số ngày vẫn dựa vào kỷ luật.) Hai ô số ngày (`hanXuLyXoaNgay`, `hanGiuPhienNgay`) để TRỐNG cho tới khi luật sư xác nhận; **đăng bản mới thì mọi người phải đồng ý lại, và quên nhập số ở bản mới làm phiếu gửi sau mất hạn** (bản mới nhất thắng — Q2).
2. Gửi luật sư bộ câu Q1 (xem `docs/BACKLOG.md` mục 40, `BL-XOA-CAU-HOI-LUAT-SU`).
3. Duyệt ảnh giao diện ở `docs/evidence/2026-10-17-xoa-an-danh/anh/`.
4. Trả lời Q2–Q6.
5. **Kiểm trên D1 local của `wrangler dev` hoặc e2e (`npm run test:e2e -- xoa-an-danh`) trước khi tin cơ chế huỷ lô:** khi «Thực hiện» thua cuộc đua với «Rút» của người dùng, câu `erasure_batch_abort_if_lost` phải làm D1 HUỶ CẢ LÔ (kể cả câu xoá IP / trình duyệt của auth) và route trả 409 `erasure_not_pending`. Khung thử giả D1 bằng SQLite nên cơ chế này, thứ tự trigger cùng sự kiện và `ROW_NUMBER()` trên D1 thật **CHƯA kiểm** (e2e hôm nay chỉ phủ nhánh thắng).
6. **Id giấy tờ production dài hơn 37 ký tự thì CHECK của dấu ẩn danh chặn ẩn danh** — chưa xem dữ liệu thật; chạy một câu SELECT chỉ-đọc `SELECT max(length(id)) FROM pty_person_document` trên production trước khi bấm «Thực hiện» đầu tiên.
7. Đặc tả diễn tập khôi phục (HC-5.19, hạn 2026-11-05) thêm bước: sau khôi phục D1, liệt kê kho `HO_SO` tiền tố `xoa/` (lệnh chỉ đọc, chủ chạy) và so với `pty_erasure_request`: phiếu có trong kho mà D1 còn `CHO_XU_LY` ⇒ bấm «Thực hiện» lại; phiếu không còn dòng trong D1 ⇒ ghi lại mã hồ sơ, chờ công cụ (`BL-XOA-KHOI-PHUC`).
8. Việc ẩn danh phiên cũ (trang Phiên) chỉ chạy khi chính sách có số ngày giữ phiên; chưa có số thì nút tắt / 409 `chua_co_thoi_han`.

Nợ kỹ thuật của lát này: `docs/BACKLOG.md` mục 40 (mã `BL-XOA-…`). Ghi rõ **dựa vào kỷ luật** (chưa có hàng rào máy): câu ẩn danh sổ phiên của auth không có lính gác phiếu riêng (chỉ nhờ câu chặn lô), chạy lại phiếu sau khôi phục D1.

**Hoàn tác (viết 18/10/2026 sau khi `0108` đã áp; đọc `migrations/0108_xoa_an_danh.sql`):** `0108` THÊM bốn cột rỗng được, không DEFAULT (`pty_person_document.erased_at` dòng 9, `pty_self_submission.erased_at` dòng 106, `pty_privacy_policy.erasure_days` dòng 144 và `session_retention_days` dòng 145), bảng `pty_erasure_request` cùng trigger (dòng 72–103), và TẠO LẠI bốn trigger cùng tên (`DROP TRIGGER` ở dòng 10, 15, 107, 116). Không có `DROP TABLE`, không đổi tên cột. Nên `wrangler rollback` về 2.11 không phá cấu trúc; chỉ ba trigger chạm đường ghi mà mã 2.11 còn làm:
- `pty_person_document_next_ins` (dòng 38–41) chặn chèn dòng gia hạn khi đã có dòng gia hạn còn sống — cùng điều kiện với chỉ mục duy nhất có sẵn, chữ lỗi cố ý giữ «UNIQUE constraint failed». SUY LUẬN: mã 2.11 xử lý lỗi này như cũ (chưa chạy thử).
- `pty_person_document_no_replace` (dòng 35–37) chỉ chặn id trùng. Đã tra: không có `INSERT OR REPLACE` ở `src/modules/parties` và `src/modules/audit` tại commit `01695a3c` (bản 2.11); SUY LUẬN là mã 2.11 luôn dùng id mới.
- `pty_party_merge_erasure` (dòng 148–151) chặn gộp hồ sơ đang có phiếu `CHO_XU_LY` / `DA_THUC_HIEN`. Câu gộp của mã 2.11 (`src/modules/parties/repository.ts:822` tại `01695a3c`) sẽ gặp lỗi ABORT nếu có phiếu như vậy. **CHƯA kiểm** production có phiếu nào chưa; SUY LUẬN là chưa vì chính sách riêng tư chưa được đăng (điều kiện Q1, dựa vào kỷ luật).
- **Điều Worker lùi KHÔNG lấy lại được:** dữ liệu đã bị «Thực hiện» ẩn danh (giấy tờ, phiếu tự khai, thông tin phiên). Chỉ khôi phục Time Travel về trước lần «Thực hiện» mới lấy lại — và mất mọi ghi sau điểm đó. Đó là lý do việc 5 và 6 phải xong TRƯỚC lần «Thực hiện» đầu tiên.
- **Khôi phục Time Travel** lùi cả dữ liệu lẫn bảng `d1_migrations`, nên phải lùi Worker về 2.11 cùng lúc; lệnh và điểm của bản 2.16 ở mục «Phiên bản 2.16» bên dưới. Muốn lùi sau này thì lấy điểm MỚI bằng `wrangler d1 time-travel info` trước, đừng dùng điểm của 17/10.

## TRẠNG THÁI TRIỂN KHAI — Phiên bản 2.26 ĐÃ LÊN PRODUCTION (vá 2.25: «Đã giao», màn tiền và kiểm định kỳ truyền số khách theo loại — ADR-0133; không migration) — triển khai 2026-10-19 22:26 giờ VN

Ghi 19/10/2026 từ khối tóm tắt cuối của `npm run trien-khai`, kiểm lại bằng lệnh chỉ đọc (`GET /api/auth/config` = 2.26; `d1 migrations list --remote` = không còn gì chờ; `audit-invariants --db remote` ĐẠT, 5 cảnh báo cũ).
- Commit: `d685117f`. Worker Version ID: `ef05296a-8ff9-4863-9d1a-d970ced9a4a8`. Không migration.
- **Lỗi đã vá:** bản 2.25 để đơn đại lý dùng mức «theo loại khách» ném lỗi 500 khi bấm «Đã giao» / mở màn tiền (`dongThuongMaiTu` của billing bỏ rơi `pax`), và kiểm định kỳ R-BIL-2 báo lệch giả (script không đọc ba số). Người kiểm độc lập lượt hai tìm ra, lượt ba ĐẠT. Bài khoá: `src/da-giao-theo-loai.test.ts`. Chưa có đơn nào dùng mức theo loại trước khi vá nên không có dữ liệu hỏng.
- **e2e lúc triển khai:** `trien-khai` báo đỏ ở kịch bản `xe-dang-chay` (chủ chọn đi tiếp); chạy riêng ngay sau đó 4/4 xanh, và cả bộ 71/71 xanh trước đó — rớt thoáng qua, không do bản này.
- **Còn lại (chủ/Kế toán):** xem form «Hoa hồng đối tác» bằng mắt; khai thử một mức «theo loại» (Kế toán, Quản trị hoặc Toàn quyền đều khai được) rồi thử «Đã giao» một đơn đại lý bằng tài khoản Quản trị hoặc Toàn quyền — Kế toán KHÔNG có nút «Đã giao» (ADR-0025 đ2; sửa 25/10, bản trước ghi nhầm cả hai bước bằng Kế toán) (ca vàng SV-LK-01: 170.000 đ).

## TRẠNG THÁI TRIỂN KHAI — Phiên bản 2.25 ĐÃ LÊN PRODUCTION (chiết khấu «mỗi khách» theo loại khách — ADR-0133: người lớn / trẻ em / người cao tuổi, em bé luôn 0, trẻ em và người cao tuổi bắt buộc điền) — migration `0116_chiet_khau_theo_loai_khach` đã áp — triển khai 2026-10-19 21:12 giờ VN

Ghi 19/10/2026 từ khối tóm tắt cuối của `npm run trien-khai` (chủ chạy trong Terminal), kiểm lại `GET /api/auth/config` ngay sau đó (`version` = 2.25).
- Commit: `06654831`. e2e: xanh (đủ 69 kịch bản). Kiểm dữ liệu `audit-invariants --db remote`: ĐẠT (5 cảnh báo cũ, không do bản này: R-ORD-9 một đơn, R-CTL-1 năm dịch vụ chưa phân nhóm). Cổng phiên bản trước và sau deploy: ĐẠT.
- Điểm khôi phục Time Travel trước khi áp: `000014b1-00000002-00005109-a4c05d58d1ee6ed9bb1deaa098aaece5`. Worker Version ID: `6a48bc3d-03fb-4193-a201-985a68c71f94`.
- **Hoàn tác:** `0116` chỉ THÊM hai bảng phụ (`prc_commission_rule_pax`, `ord_service_terms_pax`) và hai view/trigger đi kèm, không đổi bảng cũ; đơn và mức cũ không có dòng phụ nên tính y như trước. Lùi Worker về 2.24 an toàn khi chưa có mức «theo loại» nào được khai; đã có mức theo loại rồi mà lùi Worker thì mã cũ bỏ qua dòng phụ và tính một số chung cho mọi khách (sai tiền) — khi đó phải lùi cả dữ liệu bằng Time Travel hoặc đóng các mức theo loại trước.
- **Sổ vàng:** bảy ca SV-LK-01…07 chủ duyệt từng ca 19/10; chủ báo Kế toán đã ký (19/10).
- **Chưa làm (chủ/Kế toán):** khai thử một mức «theo loại» trên màn Hoa hồng đối tác bằng tài khoản Kế toán thật; xem form trên trình duyệt (chưa mở bằng mắt).

## TRẠNG THÁI TRIỂN KHAI — Phiên bản 2.19 ĐÃ LÊN PRODUCTION (rà soát ngôn ngữ giao diện lượt 1 + lượt 2 — ADR-0130: bảng từ giao diện, bảy tên chủ chọn 18/10, hai lỗi nút thẻ Thanh toán, ô hạn chốt của Toàn quyền nhập phút; kèm ADR-0131 đã có trên main) — migration `0111_ten_luat_chuyen_khach` đã áp — triển khai 2026-10-19 08:55 giờ VN

Ghi 19/10/2026 từ khối tóm tắt cuối của `npm run trien-khai` (chủ chạy trong Terminal), kiểm lại bằng lệnh chỉ đọc ngay sau đó.

- **Commit:** `38e4921c` (nhánh `claude/optimistic-wu-2c3796`, gộp bằng `day-len`).
- **Worker:** `411bf191-e5d9-49bd-807f-27a94b6be276` (tạo 2026-10-19T01:55:34Z; `wrangler deployments list`). Bản ngay trước: `bb8ed840-a13e-4d80-a367-e67789eea3f4` (tạo 2026-10-18T22:20:57Z — SUY LUẬN là bản 2.18 ADR-0131, chưa có mục trạng thái riêng trong tệp này).
- **Migration:** `0111_ten_luat_chuyen_khach.sql` (chỉ đổi cột `label` hai dòng `vc_transfer_rule`); `d1 migrations list --remote` → "No migrations to apply!". Điểm khôi phục Time Travel trước khi áp: `00001450-00000000-00005109-8f03a8fdb63f8c5d790a5ac414b42448`.
- **Kiểm:** e2e xanh; `audit-invariants --db remote` ĐẠT (5 cảnh báo không chặn: R-ORD-9 1, R-CTL-1 5, R-ORD-T1w 42…); cổng phiên bản trước và sau deploy ĐẠT; `kiem-phien-ban.mjs --sau-deploy` chạy lại 19/10 → ĐẠT 2.19. Người kiểm độc lập (chỉ đọc) ĐẠT cho `0111`, ô hạn chốt phút và lần nhập main.
- **Hoàn tác:** `0111` chỉ đổi chữ nhãn (mã luật không đổi, `vc_transfer_check` lưu mã, không lưu chữ) — lùi Worker về `bb8ed840` không cần lùi dữ liệu; nhãn mới vẫn hiển thị đúng ở mã cũ. Muốn lấy lại chữ cũ: migration mới đổi ngược (chữ cũ ghi ở đầu tệp `0111`).
- **Còn treo:** BACKLOG §42 (nút huỷ khoản thu trên dòng trả lại / đơn huỷ — chủ duyệt sau). Kịch bản Chrome `chinh-sach-dieu-phoi-smoke` và `moc-chua-co-smoke` đỏ sẵn (menu 15/10, ô mới chưa điền), không do lần này.

## TRẠNG THÁI TRIỂN KHAI — Phiên bản 2.17 ĐÃ LÊN PRODUCTION (tin «giao đơn» gửi người đang phụ trách đọc «… cho bạn phụ trách», cả chuông lẫn màn hình khoá — B-01 của đợt rà soát trước launch 17/10; không migration) — triển khai 2026-10-18 08:45 giờ VN

Ghi 18/10/2026 bằng lệnh CHỈ ĐỌC sau khi chủ chạy `day-len` rồi `trien-khai` trong Terminal. Khối tóm tắt cuối của `trien-khai` chưa được dán, nên dòng nào không kiểm lại được bằng lệnh thì ghi «chưa biết». Đừng khẳng định trạng thái production từ mục này — kiểm bằng lệnh.

- **Commit:** `cae61729` (= `origin/main`, `git fetch` 18/10 08:48). Gói sửa gồm `4679ec27` (câu tin + bài kiểm + nhật ký 2.17), `8a29155e` (mục 2.16 + hướng dẫn chủ `docs/superpowers/plans/2026-10-18-goi-sua-truoc-launch.md`), `cae61729` (vòng sửa sau kiểm độc lập).
- **Worker:** `66bac833-202c-4385-bff4-a62b16f353b0` (tạo 2026-10-18T01:45:55Z, lên 100% lúc 01:45:57Z; `wrangler deployments list`). Bản lùi = 2.16: `92e97b46-885f-41b6-9a00-ce77d84ed343`. `GET /api/auth/config` 08:48 → `"version":"2.17"`.
- **Migration:** không có; `d1 migrations list --remote` → "No migrations to apply!". Vì không có migration nên `trien-khai` không lấy điểm khôi phục Time Travel (bước 4 của `scripts/release-lib.mjs` chỉ lấy khi có migration chờ).
- **Kiểm trước phát hành:** `npm test` 5.590 bài, 5.589 đạt, 0 đỏ, 1 todo; `typecheck` 0 lỗi (18/10, trên `cae61729`); người kiểm độc lập hai vòng ĐẠT (vòng 1 nêu F-1…F-6, vòng 2 xác nhận đã sửa, có phá thử). e2e, `audit-invariants --db remote`, cổng phiên bản sau deploy: chưa biết (thiếu khối tóm tắt); bằng chứng gián tiếp duy nhất là production báo 2.17 khớp mục đầu `changelog.ts`.
- **Sự cố khi gộp (nguyên nhân CHƯA rõ):** hai lần chủ chạy `day-len` (06:06 và khoảng 08:00), bộ kiểm chính in tổng kết xanh (5.590 / 0 đỏ) rồi đứng, không sang «Bước 2/2», chủ phải Ctrl+C. AI chạy lại `node scripts/chay-test.mjs` gắn màn hình giả (`script -q`) 08:08–08:16 thì thoát bình thường; không còn tiến trình mồ côi để lần. Lần khoảng 08:00 trùng hai lượt kiểm của một phiên chạy nền khác (worktree `tao-don-thiet-ke-lai`, dùng chung `node_modules` của checkout gốc). Lần chạy sau đó, lúc máy không có lượt kiểm nào khác, thì qua. Gặp lại: đừng Ctrl+C, xem `pgrep -fl "node --test"` và các tiến trình con / đường ống còn mở.
- **Bảo trì đang TẮT** (`GET /api/auth/config` → `maintenance.on: false`, đã tắt trước 07:53 ngày 18/10, sớm hơn giờ hẹn 07:17 ngày 19/10 — có người giữ Toàn quyền bấm tắt; AI không đọc được nhật ký để biết ai).
- **Chưa kiểm:** câu mới trên production (cách kiểm: giao một đơn cho một tài khoản hướng dẫn viên, xem chuông và màn hình khoá của người đó); kịch bản Chrome; iPhone thật.
- **Hoàn tác:** chỉ đổi chữ, không migration → lùi Worker về 2.16 an toàn (mất câu sửa, dữ liệu không đổi). Chủ tự chạy ở thư mục `tourdao-sales`, **KHÔNG chạy nếu không có sự cố**: `npx wrangler rollback 92e97b46-885f-41b6-9a00-ce77d84ed343`, rồi kiểm `GET /api/auth/config` → `"version":"2.16"`.

## TRẠNG THÁI TRIỂN KHAI (cũ) — Phiên bản 2.16 ĐÃ LÊN PRODUCTION (Gói 2 hồ sơ riêng tư, các lát H-0…H-5 gộp: danh mục dữ liệu cá nhân và hồ sơ mở rộng (ngày sinh, địa chỉ cá nhân, giấy tờ tổ chức) — ADR-0122; kho ảnh giấy tờ — ADR-0123; trang «Hồ sơ của tôi» và chính sách riêng tư — ADR-0124; Hàng chờ xác minh — ADR-0125; yêu cầu xoá dữ liệu cá nhân và ẩn danh hoá — ADR-0126; mục nhật ký 2.12–2.16) — migration `0103_ho_so_mo_rong`, `0104_ho_so_tep`, `0105_ho_so_tu_khai`, `0107_xac_minh_ho_so`, `0108_xoa_an_danh` đã áp (khoảng 2026-10-17 22:16 giờ VN, theo giờ tạo bản Worker)

Hồ sơ này viết ngày 18/10/2026 bằng lệnh CHỈ ĐỌC sau khi chủ đã tự chạy `day-len` rồi `trien-khai` trong Terminal. **Khối tóm tắt cuối của `trien-khai` KHÔNG còn** (không lưu tệp), nên mọi dòng dưới đây hoặc được kiểm lại bằng lệnh chỉ đọc, hoặc ghi «SUY LUẬN» / «CHƯA KIỂM». Đừng khẳng định trạng thái production từ mục này — kiểm bằng lệnh.

- **Commit:** `0780d014` (= `main` = `origin/main` ngày 18/10; reflog `main` ghi gộp nhánh `worktree-ho-so-rieng-tu-2fa` kiểu Fast-forward lúc 21:55:12 giờ VN = 14:55Z, và không có lần di chuyển `main` nào sau đó). SUY LUẬN rằng đây đúng là commit đã triển khai: `trien-khai` đòi `main` == `origin/main`, và `main` không đổi từ 14:55Z tới nay.
- **Worker:** `92e97b46-885f-41b6-9a00-ce77d84ed343` (tạo 2026-10-17T15:16:25Z, đưa lên 100% lúc 15:16:27Z; `wrangler deployments list` ngày 18/10, là bản cuối danh sách). Bản ngay trước đó = bản 2.11: `3bc7af8e-a1cd-48d3-a6de-b0b961dccf68` (13:58Z). `GET /api/auth/config` ngày 18/10 → `"version":"2.16"`.
- **Migration đã áp:** `0103`, `0104`, `0105`, `0107`, `0108`. Cách suy ra: `ls migrations` có đúng các tệp này mới hơn `0102`; tệp nào vào `main` sau `01695a3c` (commit đã triển khai ở 2.11) và chưa có ở bản 2.11 là đúng năm tệp trên (lịch sử git của thư mục `migrations`); `0106`, `0109`, `0110` đã áp ở 2.10 / 2.11. `d1 migrations list tourdao-sales-db --remote` ngày 18/10 → "No migrations to apply!" (nghĩa là mọi tệp trong `migrations/` đã áp; KHÔNG cho biết áp lúc nào). SUY LUẬN: cả năm áp trong lần `trien-khai` dẫn tới bản Worker `92e97b46`, ngay trước 15:16Z.
- **Điểm khôi phục Time Travel (LẤY THEO GIỜ bằng lệnh chỉ đọc ngày 18/10, KHÔNG phải khối tóm tắt của `trien-khai`):** `wrangler d1 time-travel info tourdao-sales-db --timestamp=2026-10-17T14:55:00Z --json` → `000012fd-00000002-00005107-51c8c68f2fa9f11bbe73e1c8b313b6ef`. Chọn 14:55Z vì là lúc `main` vừa nhận bản này, `trien-khai` không thể áp migration trước đó, và còn mất cỡ 16 phút test + e2e trước khi áp (đọc `scripts/release-lib.mjs` bước 4: bookmark thật lấy NGAY TRƯỚC khi áp migration). Điểm này sau lúc áp `0109`/`0110` của 2.11 (13:58Z) nên giữ nguyên cấu trúc 2.11. Nó CÓ THỂ cũ hơn điểm thật vài phút: lùi về đây mất mọi ghi từ 14:55Z tới nay. **Khối tóm tắt thật của `trien-khai` (bookmark thật, Worker Version ID, e2e, kiểm dữ liệu): chủ dán vào đây nếu còn giữ:** ______
- **e2e và kiểm dữ liệu sau deploy** (`audit-invariants --db remote`, cổng phiên bản sau deploy): chưa biết — thiếu khối tóm tắt. Bằng chứng gián tiếp duy nhất: `GET /api/auth/config` báo 2.16 (khớp mục đầu `changelog.ts`). Kịch bản Chrome và iPhone thật: CHƯA kiểm. Kho R2 `tourdao-sales-ho-so` của `0104`: CHƯA kiểm đã tạo (SUY LUẬN là có, vì cổng 1e của `trien-khai` dừng nếu thiếu và Worker đã lên).
- **Kiểm trước phát hành** (đợt rà soát độc lập 17/10, cây ở commit `275c9faf`, mã giống `0780d014`; `275c9faf` chỉ thêm tài liệu, sơ đồ kiến trúc và một bài kiểm — `git diff --stat 0780d014 275c9faf`): `npm run typecheck` 0 lỗi; `npm test` 5.587 bài, 5.586 đạt, 0 đỏ, 1 bài todo. Số liệu này lấy từ báo cáo của vai Vận hành (E) trong đợt rà 17/10 — báo cáo gốc nằm trong phiên làm việc, không có trong repo; hồ sơ `docs/superpowers/specs/2026-10-17-ket-qua-ra-soat-truoc-launch.md` chỉ ghi «bộ kiểm xanh». KHÔNG tự chạy lại trên đúng commit này ngày 18/10 (lần chạy 18/10 là trên nhánh đã có thêm bản sửa câu giao đơn, sau vòng sửa kiểm độc lập: 5.590 bài, 5.589 đạt, 0 đỏ, 1 todo; typecheck 0 lỗi).
- **Bảo trì đang BẬT** (`GET /api/auth/config` ngày 18/10 → `maintenance.on: true`, `endsAt: 2026-10-19T00:17:00.000Z` = 07:17 sáng 19/10 giờ VN): sẽ tự tắt lúc đó; nhân viên ngoài danh sách cho phép chưa vào được. Chủ xác nhận có chủ ý hay không.
- **Việc của chủ còn lại:** (1) chưa đăng chính sách riêng tư (điều kiện Q1, dựa vào kỷ luật — xem runbook `0105` và `0108` ở trên/dưới); (2) việc 5 và 6 của runbook `0108` CHƯA làm; (3) kiểm trên production mục «Sau deploy» của từng runbook `0103`–`0108` nếu muốn.
- **Hoàn tác** (đọc trực tiếp `migrations/0103*.sql` … `0108*.sql` ngày 18/10):
  - **(a) `wrangler rollback` về 2.11 (`3bc7af8e`)** — mã 2.11 chạy trên cấu trúc đã có `0103`–`0108`. Đã kiểm trong tệp: không có `DROP TABLE`, không đổi tên (`RENAME`), mọi `ALTER TABLE` là `ADD COLUMN` rỗng được (`0103_ho_so_mo_rong.sql:7`, `0108_xoa_an_danh.sql:9,106,144,145`); `0104`, `0105` chỉ thêm bảng / trigger; `0107_xac_minh_ho_so.sql` chỉ thêm chỉ mục `idx_audit_target` (dòng 7), view `v_aud_cham_tai_khoan` (dòng 9) và một trigger trên bảng phiếu mới (dòng 22–24). Chỗ DUY NHẤT xoá thứ có sẵn: `DROP TRIGGER` rồi tạo lại cùng tên ở `0108_xoa_an_danh.sql:10,15,107,116`. Trigger có thể chặn câu ghi mà mã 2.11 vẫn làm: (i) `0103_ho_so_mo_rong.sql:11–16` chặn ghi liên hệ loại `ADDRESS` cho hồ sơ không phải cá nhân — mã 2.11 không biết loại này nên không ghi; (ii) `0108_xoa_an_danh.sql:35–41` (`no_replace`, `next_ins`) trên `pty_person_document`; (iii) `0108_xoa_an_danh.sql:148–151` chặn gộp hồ sơ có phiếu xoá. Câu chèn của mã 2.11 ở `repository.ts:574` và `:807` (tại `01695a3c`) khai tên cột đầy đủ nên cột mới không làm vỡ. Kết luận: **không thấy trigger nào chặn đường ghi thường ngày của 2.11**. Còn là SUY LUẬN (chưa chạy mã 2.11 trên D1 đã lên cấu trúc mới): (1) mã 2.11 có thể không hiểu dòng liên hệ `ADDRESS` đã có sẵn khi liệt kê (hiển thị lạ hoặc lỗi); (2) lỗi của `next_ins` được mã 2.11 xử lý như lỗi chỉ mục duy nhất cũ; (3) có phiếu xoá thì gộp hồ sơ lỗi. Rollback Worker không xoá dữ liệu mới (ngày sinh, địa chỉ, phiếu, đồng ý, ảnh trong R2); chúng nằm im trong D1 / kho. Ngoài ra bản 2.11 có binding riêng của nó; nếu `wrangler.jsonc` ở 2.16 thêm binding (kho `HO_SO`) thì bản 2.11 đơn giản không dùng — SUY LUẬN, chưa đọc cấu hình của `3bc7af8e`.
  - **(b) Khôi phục Time Travel** lùi TOÀN BỘ dữ liệu lẫn cấu trúc về mốc đó: mất mọi ghi sau mốc (kể cả đơn, tài khoản, nhật ký, phiếu mới), và bảng `d1_migrations` cũng lùi (năm migration trên thành «chưa áp»). Vì vậy PHẢI lùi Worker về 2.11 cùng lúc (không để mã 2.16 chạy trên cấu trúc cũ). Lệnh để chủ tự chạy ở Terminal, đứng ở thư mục `tourdao-sales` (AI không chạy — `CLAUDE.md` §8), **KHÔNG chạy nếu không có sự cố**:
    ```
    npx wrangler d1 time-travel restore tourdao-sales-db --bookmark=000012fd-00000002-00005107-51c8c68f2fa9f11bbe73e1c8b313b6ef
    ```
    Trước khi chạy: lấy điểm mới nhất bằng `npx wrangler d1 time-travel info tourdao-sales-db` (điểm trên cũ ngày 17/10 — lùi về nó mất mọi ghi từ 14:55Z); sau đó lùi Worker bằng `npx wrangler rollback 3bc7af8e-a1cd-48d3-a6de-b0b961dccf68`; đối chiếu `GET /api/auth/config` → `"version":"2.11"` và `d1 migrations list --remote` báo đúng năm migration chờ. Nhớ: cửa sổ đóng băng ở phần «Hoàn tác» bên dưới.

## TRẠNG THÁI TRIỂN KHAI (cũ) — Phiên bản 2.11 ĐÃ LÊN PRODUCTION (sổ vàng vận chuyển: ADR-0128 — mốc ra lệnh do Quản trị đặt, xe riêng không ai ghép thêm khách, thêm khách thiếu chỗ thì không thêm ghế nào; ADR-0129 — tài xế công ty lái được xe nhà xe thuê kèm cảnh báo, vẫn chặn vượt số chỗ) — migration `0109_cho_phep_tai_xe_cong_ty_lai_xe_thue`, `0110_dieu_kien_chuyen_khach_xe_rieng` đã áp (2026-10-17 20:58 giờ VN)

Chủ chạy `day-len` rồi `trien-khai`; lần `trien-khai` đầu dừng ở bước áp migration vì lỗi Cloudflare 7403 (chưa ghi gì — kiểm bằng `d1 migrations list --remote`), chạy lại thì qua. AI kiểm lại bằng lệnh chỉ đọc:

- **Commit:** `01695a3c` (= `main` = `origin/main` lúc triển khai). Điểm khôi phục Time Travel trước khi áp: `000012f4-00000000-00005107-0960b14d3b5d4f2a4297a4cb12326f65`.
- **Worker:** `3bc7af8e-a1cd-48d3-a6de-b0b961dccf68`. `d1 migrations list --remote` → "No migrations to apply!"; `GET /api/auth/config` → `version` "2.11".
- **Theo khối `trien-khai`:** e2e đủ bộ xanh, `audit-invariants --db remote` ĐẠT (4 cảnh báo cũ: R-CTL-1, R-ORD-T1w), cổng phiên bản trước và sau deploy ĐẠT.
- **Kiểm trước phát hành:** `npm test` 5199 đạt / 0 đỏ; ba lượt người kiểm độc lập (ADR-0128, ADR-0129, bản sửa 0110) đều ĐẠT.
- **Lúc triển khai chế độ bảo trì đang BẬT** (tới 2026-10-19 00:17 UTC) — chủ xác nhận có chủ ý hay không.
- **Việc chủ sau triển khai:** Quản trị / Toàn quyền vào Vận chuyển › Chính sách điều phối đặt mốc 0,5 giờ (30 phút) — mốc KHÔNG gieo bằng migration, tới lúc đặt vẫn là 6 giờ. Hỏi nhà xe: bảo hiểm xe thuê có bao tài xế công ty không (ADR-0129 Q4, CHƯA BIẾT).
- **Chưa kiểm:** kịch bản Chrome trang Chính sách điều phối; chuyến cũ đã phá lệ xe riêng trên production (đếm bằng lệnh chỉ đọc nếu cần).
- **Hoàn tác:** 0109 dựng lại hai trigger LC-13 (nới một chiều), 0110 chỉ THÊM một dòng `vc_transfer_rule`. `wrangler rollback` về 2.10: mã cũ không biết điều kiện `XE_RIENG_DICH` → nhờ chuyển khách bị trigger chặn (409) tới khi lên lại 2.11; muốn lùi hẳn thì khôi phục Time Travel (mất mọi ghi sau điểm trên).

## TRẠNG THÁI TRIỂN KHAI (cũ) — Phiên bản 2.10 ĐÃ LÊN PRODUCTION (Vé hỗ trợ đợt 2a, ADR-0127: khung trò chuyện tự làm mới, mức ưu tiên Thường/Cao/Khẩn, đơn liên quan, Trưởng nhóm «Giao cho người khác») — migration `0106_ve_ho_tro_2a` đã áp (2026-10-17 12:25 giờ VN)

Chủ chạy `day-len` rồi `trien-khai` (lần đầu gõ nhầm thư mục — phải đứng ở thư mục gốc, nhánh `main`); AI kiểm lại bằng lệnh chỉ đọc:

- **Commit:** `99d8cadb` (= `main` = `origin/main` lúc triển khai). Điểm khôi phục Time Travel trước khi áp: `000012ba-00000000-00005107-a11b7cfc7a7477de132b9902dccfa64f`.
- **Worker:** `f8b6d338-c99c-456a-b4d4-9a0535d0b700`. `d1 migrations list --remote` → "No migrations to apply!"; `GET /` → 200; gói `feedback.js` trên production có đường `my-orders`; `GET /api/feedback/my-orders` khi chưa đăng nhập → 401.
- **Theo khối `trien-khai`:** e2e đủ bộ xanh, `audit-invariants --db remote` ĐẠT (4 cảnh báo cũ: R-CTL-1 nhóm dịch vụ, R-ORD-T1w đơn cũ chờ chụp bù), cổng phiên bản trước và sau deploy ĐẠT (production đúng bản 2.10).
- **Kiểm trước phát hành:** `npm test` 5183 bài đạt / 0 đỏ; mỗi việc và cả nhánh có người kiểm độc lập (chỉ đọc), không còn lỗi nặng.
- **Chưa kiểm:** xem vé thật trên production bằng hai tài khoản (tin mới tự hiện sau vài giây); iPhone thật; trạng thái chế độ bảo trì lúc triển khai (AI không đọc).
- **Số hiệu:** ADR-0127 ghi dự kiến migration `0104`, số thật là `0106` (ADR đã duyệt, không sửa; lệch ghi ở `docs/superpowers/plans/2026-10-16-ve-ho-tro-dot-2a-thi-cong-nhat-ky.md`). Nhánh hồ sơ riêng tư (`worktree-ho-so-rieng-tu-2fa`) giữ 0104, 0105, 0107.
- **Việc chờ chủ quyết:** danh sách chọn đơn có cả đơn nháp / đã huỷ; phiếu cũ lỡ giao cho tài khoản bên ngoài (vá `nguoiGiuHopLe`, đụng luật R6); chuyển nhóm có đặt lại mức ưu tiên không — xem `docs/BACKLOG.md` (BL-VE-*).
- **Hoàn tác:** migration 0106 chỉ THÊM ba cột ở `fbk_ticket`; `wrangler rollback` đưa Worker về bản trước, mã cũ chạy bình thường trên cấu trúc mới.

## TRẠNG THÁI TRIỂN KHAI (cũ) — Phiên bản 2.2 ĐÃ LÊN PRODUCTION (ADR-0120, đổi từ 0118: khoản chuyển khoản «Công ty thu» không tạo nợ người khai, «đang đối chiếu», chặn Đã giao, nhắc Kế toán sau 3 ngày; Kế toán duyệt chuyển tiền thu trước sang đơn khác; chữ «cọc» → «Thu trước»; 54 ca sổ vàng đã xác nhận) — migration `0099_bil_doi_chieu_khoan_cong_ty_thu` đã áp (2026-10-15 19:28 giờ VN)

Chủ chạy `day-len` rồi `trien-khai` (lần đầu dừng vì `main` có commit mới, hai lần dừng ở bài đo giờ của hàng rào do máy bận, lần ba qua); AI kiểm lại bằng lệnh chỉ đọc:

- **Commit:** `20103d40` (= `main` = `origin/main`). Điểm khôi phục Time Travel trước khi áp: `0000114c-00000000-00005105-0ea2cb110842df173bfb71ccf3221f25`.
- **Worker:** `4cfc8ced-bc28-425f-acb4-93a8631f8f53` (100%). `GET /api/auth/config` → `"version":"2.2"`; `d1 migrations list --remote` → "No migrations to apply!".
- **Theo khối `trien-khai`:** e2e xanh, `audit-invariants --db remote` ĐẠT (4 cảnh báo cũ: R-CTL-1 nhóm dịch vụ, R-ORD-T1w đơn cũ chờ chụp bù…), cổng phiên bản trước và sau deploy ĐẠT.
- **Bảo trì:** BẬT tới 2026-10-16T12:38Z (19:38 giờ VN 16/10) — chủ quyết khi tắt.
- **Chưa kiểm:** xem bằng iPhone thật dòng nhắc «đang đối chiếu» (trang đơn Kế toán, Trang chủ Kế toán/Toàn quyền); Chrome đã chạy trước gộp lần cuối cho trang đơn, form, Trang chủ, menu (kịch bản `a2-smoke-sheet` đỏ một bước có sẵn trên `main`: tên hành động lịch sử `order_leg_updated`).
- **Số hiệu:** nhánh đưa đón theo nhóm (ADR-0118, migration 0098) CHƯA vào `main`; khi vào phải đổi số phiên bản lên 2.3 trở lên.
- **Sổ vàng:** các ca còn chờ chủ ở `golden/README.md`.
- **Hoàn tác:** migration 0099 chỉ THÊM (bảng `bil_receipt_recon`, tạo lại một view và trigger đảo lần thu), không sửa dữ liệu cũ; chưa diễn tập quay Worker về bản trước.

## TRẠNG THÁI TRIỂN KHAI — Phiên bản 1.96 ĐÃ LÊN PRODUCTION (ADR-0117 lần 1: loại đối tác là dữ liệu — Kế toán, Quản trị, Toàn quyền thêm / tắt / bật loại ở màn «Hoa hồng đối tác», gắn loại cho hồ sơ ở Danh bạ; nhân viên nội bộ không mang loại được hưởng hoa hồng; kiểm định kỳ `R-PRC-6`) — migration `0095_loai_doi_tac_la_du_lieu` đã áp (2026-10-14 12:37 giờ VN)

Khối do `npm run trien-khai` in ra (chủ chạy), kèm phần AI tự kiểm lại bằng lệnh chỉ đọc (2026-10-14):

- **Commit:** `d2ea2c68` (= `origin/main` lúc triển khai). Điểm khôi phục Time Travel trước khi áp: `00001059-00000002-00005104-d6a34009dee81c97119559308e5ea16f`.
- **Worker** (`wrangler deployments list`): mới nhất **18d2969e-9a7b-404c-a192-c75d74bb19b4** (2026-10-14T05:36Z, 100%); trước đó 583ab741 (2026-10-13T22:16Z).
- **Phiên bản:** cổng trước và sau deploy ĐẠT (theo khối `trien-khai`); `GET /api/auth/config` → `"version":"1.96"`. Số 1.96 lúc soạn nhánh là số tạm, `origin/main` khi đó chưa có mục 1.96 nào khác; bản 1.95 (màn Tạo đơn bốn bước, phiên khác) đã lên trước đó và chưa có mục riêng ở tệp này.
- **Migration:** `wrangler d1 migrations list --remote` → "No migrations to apply!".
- **Dữ liệu:** `audit-invariants --db remote` (chủ chạy trong `trien-khai`) → ĐẠT, trong đó có kiểm mới `R-PRC-6`. AI chưa đọc được số cảnh báo chi tiết của lần chạy này (khối in ra chỉ ghi ĐẠT).
- **Kiểm trước phát hành:** typecheck 0; `npm test` 4721 bài / 0 đỏ (cả hai bước); e2e đủ bộ xanh theo khối `trien-khai`. Người kiểm độc lập (chỉ đọc) đã duyệt từng việc của nhánh, rồi toàn nhánh (kết luận «cần sửa», sửa một lượt, duyệt lại «đạt»); sổ điều phối và các phán quyết ở `docs/superpowers/plans/2026-10-14-adr-0117-lan-1-thi-cong-nhat-ky.md`.
- **Bảo trì:** BẬT tới 2026-10-14T11:49Z (18:49 giờ VN) — chủ tự quyết khi tắt.
- **Hoàn tác:** migration 0095 chỉ THÊM (một cột, hai view, sáu trigger), không sửa hay xoá dữ liệu cũ. Chưa diễn tập quay Worker về bản trước sau khi đã có loại mới trong dữ liệu — AI chưa kiểm hành vi bản cũ với dữ liệu đó; cần quay lại thì dùng điểm Time Travel ở trên và xem phần Hoàn tác của tệp này.
- **Chưa kiểm:** bộ e2e đầy đủ và kịch bản Chrome sau lượt sửa cuối của nhánh (người kiểm độc lập không tự chạy; khối `trien-khai` báo e2e xanh nhưng AI chưa đọc chi tiết); màn «Loại đối tác» và ô «Thêm công việc» ở Danh bạ bằng tài khoản thật; iPhone; dữ liệu thật về vai cũ `STAFF` / `SALES` (xem `BL-ADR0117-VAI-CU`).
- **Còn mở:** lỗi tương phản màu của dòng loại «đã tắt» (`.row-off`, CSS dùng chung; ghi ở README bằng chứng `docs/evidence/2026-10-14-loai-doi-tac/`); hố vai cũ `STAFF` / `SALES` kết thúc ngày tương lai (`docs/BACKLOG.md` `BL-ADR0117-VAI-CU`); **lần 2 của ADR-0117 (mức TA dùng chung, dựng lại bảng `prc_commission_rule`) CHƯA duyệt, không làm**; năm mục sổ hoãn hạn 2026-10-31 (`docs/quyen-hoan.json`: TNV-G1/G3/G4, HC-4.2, HC-5.19) cần chủ gia hạn hoặc đóng trước khi `npm test` đỏ từ 1/11.

## TRẠNG THÁI TRIỂN KHAI (cũ) — Phiên bản 1.95 ĐÃ LÊN PRODUCTION (màn Tạo đơn bốn bước: thanh tiến độ dính, khách lên đầu, gập các ô ít dùng; chữ «Check-in» đổi thành «Khách có mặt», phiếu gửi khách ghi «Xe đón khách») — không migration (2026-10-14 05:16 giờ VN)

Chủ chạy `day-len` rồi `trien-khai` (khối kết quả của lệnh, dán lại ở đây theo yêu cầu của lệnh):

- **Commit:** `52f4c123` (= `main` lúc triển khai). Không migration nên không có điểm khôi phục Time Travel mới.
- **Worker Version ID:** `583ab741-8235-4c2d-be6e-a906fcb97381` (2026-10-13T22:16Z).
- **Kiểm lúc triển khai:** e2e 60/60 kịch bản xanh; `audit-invariants --db remote` ĐẠT (4 cảnh báo, không chặn); cổng phiên bản trước và sau deploy ĐẠT (production chạy đúng 1.95).
- **Chưa kiểm:** iPhone thật và VoiceOver với màn bốn bước; 25 ca sổ vàng vẫn chờ Kế toán. Bản này đã có hai lượt kiểm độc lập (đạt) trước khi gộp; số đo và ảnh ở `docs/evidence/2026-10-14-tao-don-bon-buoc/`.
- Bản 1.96 (ADR-0117 lần 1) lên sau bản này; trạng thái hiện hành ở mục trên cùng.

## TRẠNG THÁI TRIỂN KHAI (cũ) — Phiên bản 1.94 ĐÃ LÊN PRODUCTION (sửa nút «Gửi yêu cầu» của màn «Điều chỉnh công nợ»; Trợ giúp Kế toán và Quản trị cho màn đó; kèm bản 1.93 — sửa số khách, ADR-0114: nhắc khuyến mại khi bớt khách, lịch sử số khách, mỗi đơn có ít nhất một người lớn) — không migration (2026-10-13 khoảng 23:13 giờ VN)

Chủ chạy `day-len` rồi `trien-khai`; AI kiểm lại bằng lệnh chỉ đọc (2026-10-13):

- **Commit:** `2dd60820` (= `main` = `origin/main`). Không migration nên không có điểm khôi phục Time Travel mới (điểm gần nhất vẫn là của bản 1.92 ở mục ngay dưới).
- **Worker** (`wrangler deployments list`): mới nhất **a2357740-65a6-4d30-b9a3-7bbe55b4c110** (2026-10-13T16:13Z, 100%); trước đó f50ee369 (bản 1.92).
- **Phiên bản:** `GET /api/auth/config` → `"version":"1.94"`; `kiem-phien-ban.mjs --sau-deploy` → ĐẠT. Migration: `d1 migrations list --remote` → "No migrations to apply!".
- **Bảo trì:** BẬT tới 2026-10-14T11:49Z (18:49 giờ VN) — giữ cho tới khi chủ quyết.
- **Chưa kiểm:** kết quả `trien-khai` lần này (e2e, `audit-invariants --db remote`) AI chưa đọc được từ máy chủ; đợt sửa số khách (1.93) đã có một lượt kiểm độc lập trong nhật ký thi công của nó, còn bản sửa nút + Trợ giúp (1.94) chỉ có test, kịch bản Chrome 36/36 và bạn duyệt, chưa có người kiểm độc lập; các việc còn mở của bản 1.92 (mục dưới) vẫn nguyên.
- **e2e lúc triển khai (tối 13/10) — đã đóng, không còn chặn:** lần `trien-khai` thứ hai đỏ `chuyen-khach` và `H5`; chủ chọn tiếp tục ở câu hỏi cổng, rồi lần đó bị máy từ chối deploy vì `main` đổi giữa chừng (phiên khác chạy `day-len` cùng thư mục); bản 1.94 lên ở một lần chạy sau. Đỏ KHÔNG do mã: kịch bản phụ thuộc tốc độ máy (đề nghị chuyển khách hạn 1 phút bị lệnh gửi sau đóng "Hết hạn" sớm khi bước giữa chậm quá 62 giây), đã tái hiện bằng chờ giả lập và sửa ở commit `8e111d98` (nay trên `main`); nguyên nhân đầy đủ ở sổ điều phối `docs/superpowers/plans/2026-10-13-sua-so-khach-adr-0114-thi-cong-nhat-ky.md`. Bài `src/modules/van-chuyen/tu-choi.test.ts` đỏ trong khoảng 23:30–24:00 giờ VN (mốc 6 giờ) đã được phiên khác sửa (`bd7b87ed`).
- **ADR-0114 (bản 1.93) còn mở:** (a) các chỗ mã khác chữ ADR chờ chủ gật đầu — `docs/SYSTEM-DESIGN.md` §16; (b) hai khoá đáp án mới của sổ vàng sửa số khách chờ Kế toán xem lại (0/12) — `docs/superpowers/specs/2026-10-13-sua-so-khach-adr-0114/02-danh-sach-ke-toan-xem-lai.md`; (c) CHƯA chạy trên production: `node scripts/audit-invariants.mjs --db remote` để đếm đơn đã xác nhận có 0 người đi kèm (`R-ORD-16w`, mức cảnh báo, chủ chạy); chưa thử trên iPhone thật; vài kịch bản Chrome phụ có thể bị luật người lớn làm đỏ chưa chạy — danh sách ở sổ điều phối nói trên, mục "Điều đã chạy và kết quả đã thấy".

## TRẠNG THÁI TRIỂN KHAI (cũ) — Phiên bản 1.92 ĐÃ LÊN PRODUCTION (vá D-1: Đối tác không còn thấy lý do nội bộ và người duyệt trong lịch sử đơn; ADR-0115 đợt công nợ: điều chỉnh sổ cần người thứ hai duyệt, màn «Điều chỉnh công nợ», ô quyền `ledger.adjust.approve`; vá khe «Đã giao» không hoa hồng; kèm đợt 1 giao diện Tạo đơn — bản 1.91) — migration `0094_bil_dieu_chinh_duyet` đã áp (2026-10-13 21:30 giờ VN)

Một lần phát hành đưa lên cả 1.91 (giao diện Tạo đơn, phiên khác) lẫn 1.92. Khối do `npm run trien-khai` in ra (chủ chạy), kèm phần người kiểm độc lập tự kiểm lại bằng lệnh chỉ đọc (2026-10-13):

- **Commit:** `277f5983` (= `main` = `origin/main`). Điểm khôi phục Time Travel trước khi áp: `00000fd9-00000000-00005103-0d18d24c5115cd063215da045a7868c7`.
- **Worker** (`wrangler deployments list`): mới nhất **f50ee369-2a34-4f0a-9a38-eb290ce5845c** (2026-10-13T14:30Z, 100%); trước đó 89eed59f (bản 1.90).
- **Phiên bản:** cổng trước và sau deploy ĐẠT; `GET /api/auth/config` → `"version":"1.92"`.
- **Migration:** `wrangler d1 migrations list --remote` → "No migrations to apply!".
- **Dữ liệu:** `audit-invariants --db remote` (chủ chạy trong `trien-khai`) → "Mọi bất biến đạt, 4 cảnh báo" (R-CTL-1: 5 dịch vụ chưa gán nhóm; R-ORD-T1w: 42 đơn chờ chụp bù đợt 2; còn lại: xem khối in ra).
- **Kiểm trước phát hành:** typecheck 0; `npm test` 4552 bài / 0 đỏ; e2e đủ bộ xanh sau khi sửa token CSS của kịch bản `pwa` (đợt Tạo đơn viết cứng `12rem`); người kiểm độc lập: bản vá D-1, ADR-0115 đợt 1 (hai lượt), vá «Đã giao», nhánh gộp — đều không còn lỗi chặn.
- **Bảo trì:** BẬT tới 2026-10-14T11:49Z (18:49 giờ VN) — giữ cho tới khi mọi người đã đăng nhập bằng bản mới; chủ tự quyết khi tắt.
- **Hoàn tác:** quay Worker về bản cũ thì lệnh điều chỉnh công nợ của bản cũ bị trigger chặn (`adjustment_needs_approval`); các loại phiếu khác chạy bình thường (`docs/CHANGE-GUIDE.md` bẫy 71 mục 6).
- **Chưa kiểm:** màn «Điều chỉnh công nợ» và lịch sử đơn của Đối tác bằng tài khoản thật; kịch bản Chrome (`trang-chu-smoke.mjs` với `AXE_JS`; số mục thanh bên 25/32 mới suy ra) và iPhone; hai câu đếm chỉ đọc ở `docs/BACKLOG.md` mục 29; đợt 1 giao diện Tạo đơn (1.91) chưa có người kiểm độc lập.
- **Còn mở:** `HC-4.2` mới giảm một nửa (đợt 2 điều chỉnh chi phí chuyến xe chưa làm; luật tách theo tài khoản, không theo người), `TNV-G3` (ADR-0116 chưa thi công), cùng hạn 2026-10-31; diễn tập khôi phục `HC-5.19`; Kế toán xác nhận ca vàng (5 ca `SV-DC-01…05` mới); Trợ giúp theo vai chưa nói màn mới; lỗ M-2 (lịch sử đơn lộ lý do yêu cầu điều chỉnh chưa duyệt cho Bán hàng chủ đơn và HDV phụ trách) để đợt 2.

## TRẠNG THÁI TRIỂN KHAI (cũ) — Phiên bản 1.88 ĐÃ LÊN PRODUCTION (gói A+C Vận chuyển: hai nút Chỉ đường — ADR-0105; phải thu không âm — ADR-0109; tài xế nhà xe ngoài dùng Nền tảng, báo bận, từ chối chuyến — ADR-0053; chuyển khách giữa hai xe — ADR-0111; màn tài xế mới; bảng điều phối; báo tài xế khi văn phòng cập nhật khách / điểm theo đơn — ADR-0112; chặn từ chối chuyến khi có khách chuyển vào — ADR-0113) — migration `0084`, `0085`, `0086`, `0089`, `0091`, `0092`, `0093` đã áp (2026-10-13 06:50 giờ VN)

Khối do `npm run trien-khai` in ra (chủ chạy), kèm phần AI tự kiểm lại bằng lệnh chỉ đọc sau khi chủ báo đã triển khai (2026-10-13):

- **Commit:** `17515b0b` (= `origin/main` lúc triển khai). Điểm khôi phục Time Travel trước khi áp: `00000f43-00000002-00005102-a4ffab37d580636d6fdb22fd9e9100c2`.
- **Worker** (`wrangler deployments list`): mới nhất **724ac8e0-9ed9-4b32-a8c7-87a272070c1e** (2026-10-12T23:50Z, 100%); trước đó 7710d9bf-37a0-4e14-89cd-6b13eee1422d (2026-10-12T06:42Z = bản 1.87).
- **Phiên bản:** cổng trước và sau deploy ĐẠT; `GET /api/auth/config` → `"version":"1.88"`.
- **Migration:** `wrangler d1 migrations list --remote` → "No migrations to apply!".
- **Dữ liệu:** `audit-invariants --db remote` (chủ chạy trong `trien-khai` và AI chạy lại) → "Mọi bất biến đạt, 4 cảnh báo": R-VC-14 (7 xe thiếu giấy tờ điều kiện xuất bến), R-CTL-1 (3 dịch vụ chưa gán nhóm), R-ORD-T1w (42 đơn xác nhận trước bảng mức, chờ chụp bù đợt 2), và một thông tin cũ về lần thu «người thu chưa rõ» — không cảnh báo nào do gói này sinh ra.
- **Route mới không đăng nhập:** `GET /api/van-chuyen/cuoc-cua-toi` và `POST …/cuoc-cua-toi/:id/tu-choi` → 401.
- **Kiểm trước phát hành:** typecheck 0; `npm test` 4428 bài / 0 đỏ; e2e đủ bộ 59/59 trên bản ghép (trước lần đặt mốc); người kiểm độc lập ĐẠT CÓ ĐIỀU KIỆN cho A4, A5, C2, C3, ADR-0112, ADR-0113 và bản ghép với `main` (mọi điều kiện đã sửa). Lần đặt mốc cuối (`MOC_TIN_DOI`, `MOC_TIN_CAP_NHAT` = 2026-10-12T23:00:00.000Z) chỉ chạy `npm test` + typecheck; e2e đủ bộ chạy lại trong `trien-khai` (kết quả «e2e: xanh»).
- **Bảo trì:** `GET /api/auth/config` báo chế độ bảo trì BẬT tới 2026-10-13T13:10Z (20:10 giờ VN) — không do AI bật; chủ tự quyết khi tắt.
- **Chưa kiểm:** iPhone / Android thật (nút Chỉ đường, màn tài xế đối tác, nhờ xe khác đón); lượng tin thật của hai nút «Cập nhật khách / điểm theo đơn»; các màn mới bằng tài khoản thật. Việc của chủ còn lại: Kế toán xác nhận 11 ca vàng sổ đại lý; nhờ người hiểu luật xem phần tài xế nhà xe ngoài thấy tên khách (A4); hai lệnh đếm chỉ đọc ở `docs/superpowers/specs/2026-10-09-a4-tai-xe-doi-tac-cho-chu.md`.
- **Nợ để sau:** danh sách ở `docs/superpowers/plans/2026-10-08-van-chuyen-goi-a-c-danh-sach-viec.md`, mục «Nợ để sau» (C28, Đ5 ADR-0113, siết bốn ngoại lệ khung thử, ba bài so cả chuỗi phản hồi hay chập chờn).

## TRẠNG THÁI TRIỂN KHAI (cũ) — Phiên bản 1.87 ĐÃ LÊN PRODUCTION (sổ đại lý đợt 1: mức hoa hồng theo đối tác × dịch vụ/nhóm, bản chụp mức lúc xác nhận, màn «Hoa hồng đối tác» / «Người bán dịch vụ» / «Khoá sổ tháng», «Đặt qua đối tác», «Phần đối tác»; ADR-0077, ADR-0078 B1, ADR-0080 D1) — migration `0090_so_dai_ly_dot_1` đã áp (2026-10-12 13:42 giờ VN)

Khối do `npm run trien-khai` in ra (chủ chạy), kèm phần AI tự kiểm lại bằng lệnh chỉ đọc sau khi chủ báo đã triển khai (2026-10-12):

- **Commit:** `857251dc` (= `origin/main` lúc triển khai). Điểm khôi phục Time Travel trước khi áp: `00000ea3-00000004-00005102-3c1385673923edfa361c8f669906bcbe`.
- **Worker** (`wrangler deployments list`): mới nhất **7710d9bf-37a0-4e14-89cd-6b13eee1422d** (2026-10-12T06:42:51Z, 100%); trước đó d5c6d6a8-e4b4-47ef-b937-9234b6d290fe (2026-10-08T10:35Z = bản 1.86).
- **Phiên bản:** cổng trước và sau deploy ĐẠT; `GET /api/auth/config` → `"version":"1.87"`, bảo trì TẮT.
- **Migration:** `wrangler d1 migrations list --remote` → "No migrations to apply!" (`0090` đã áp).
- **Dữ liệu:** `audit-invariants --db remote` (chủ chạy trong `trien-khai` và AI chạy lại) → "Mọi bất biến đạt, 4 cảnh báo": 22 lần thu «người thu chưa rõ» (cọc cũ chuyển sang sổ — việc Kế toán của sổ tiền lượt 1); `R-VC-14` 7 xe thiếu giấy tờ xuất bến; `R-CTL-1` 3 dịch vụ chưa gán nhóm (Quản trị gán ở màn Danh mục); `R-ORD-T1w` 42 đơn đã xác nhận trước 0090 chưa có bản chụp thương mại (chờ chụp bù ở đợt 2 — đặc tả §9). `R-ORD-T1` (đơn mới sau ân hạn 60 phút) và `R-KY-1`, `R-KY-2`, `R-PRC-1…5`, `R-ORD-T2` đều ✓.
- **Kiểm trước phát hành (nhánh `claude/so-tien-luot-2-dai-ly`):** typecheck 0; `npm test` 3799 bài / 0 đỏ (một bài `standards` chỉ đỏ khi chạy ngoài kho git); e2e ĐỦ BỘ 54/54 + `audit-invariants --strict` đạt ở cả ba nhóm; Chrome `so-dai-ly-smoke` 80/80 và `a2-smoke-order` 11/11 có `AXE_JS`; 14 phép phá cố ý đều đỏ đúng chỗ; kiểm độc lập toàn nhánh (mô hình mạnh nhất) ĐẠT — `docs/superpowers/specs/2026-10-08-so-dai-ly-dot-1/kiem-doc-lap-thi-cong.md`. Sổ: `docs/superpowers/plans/2026-10-08-so-dai-ly-dot-1-thi-cong-nhat-ky.md`.
- **Giới hạn đã biết:** đợt 1 chỉ gắn được hoa hồng cho đại lý là hồ sơ CÁ NHÂN có tài khoản đối tác (hồ sơ tổ chức chưa mang được vai được hưởng — cần ADR); mức ghi tay bị tính lại khi đổi bên đặt đơn đã xác nhận (chủ chọn «ghi nợ» 12/10); đợt 2, đợt 3 chưa làm. Nợ và việc treo: `docs/BACKLOG.md` mục 26–27, mục «Việc còn treo» cuối tệp này.
- **Chưa kiểm:** iPhone thật; các màn mới trên production bằng tài khoản thật (chưa ai mở sau triển khai).
- Bản 1.86 có mục riêng ngay bên dưới (gồm cả 1.85); các bản 1.82–1.84 xem ghi chú ở mục 1.81 phía dưới nữa.

## TRẠNG THÁI TRIỂN KHAI (cũ) — Phiên bản 1.86 ĐÃ LÊN PRODUCTION (QR thanh toán VietQR — ADR-0108; mã giao dịch ngân hàng bắt buộc — ADR-0092 Đ6; gồm cả 1.85) — migration `0087_pty_tai_khoan_nhan_tien`, `0088_bil_ma_giao_dich` đã áp (2026-10-08 17:35 giờ VN)

Chủ dự án tự chạy `npm run day-len -- claude/ticket-sales-qr-payment-cf8e18` rồi `npm run trien-khai` (2026-10-08 chiều). Kết quả do `trien-khai` in ra và AI kiểm lại bằng lệnh chỉ đọc ngay sau đó:

- **Phiên bản:** `kiem-phien-ban.mjs` trước deploy ĐẠT (máy 1.86 > production 1.84), sau deploy ĐẠT ("production đang chạy đúng bản 1.86"); `GET /api/auth/config` → `"version":"1.86"`. Mã = `43857d7a` (= `origin/main` lúc phát hành).
- **Worker** (`wrangler deployments list`): mới nhất **d5c6d6a8-e4b4-47ef-b937-9234b6d290fe** (2026-10-08T10:35Z). Trước đó 72d2dc12-92aa-4149-ab97-97905f0b747d (2026-10-05T23:40Z, bản 1.84).
- **Migration:** `0087`, `0088` áp lúc phát hành; `wrangler d1 migrations list --remote` sau đó → "No migrations to apply!". Điểm khôi phục Time Travel trước khi áp: `00000cc3-00000000-000050fe-4e5b8fb1acc4d276bbc1e552d0f72f84`.
- **Dữ liệu:** `audit-invariants --db remote` → "Mọi bất biến đạt, 3 cảnh báo" (R-VC-14: 7 xe thiếu giấy tờ điều kiện xuất bến; R-CTL-1: 3 dịch vụ chưa gán nhóm; thông tin 22 lần thu người thu chưa rõ — cả ba có từ trước); **R-BIL-D6a, R-BIL-D6b (mới) đạt** — không lần thu nào ghi thiếu mã trong khoảng giữa migration và deploy.
- **Kiểm trước phát hành:** typecheck 0; npm test 3445 (3443 đạt, 0 đỏ, 2 để dành); e2e đủ bộ 52/52 (483 giây, trong `trien-khai`); người kiểm độc lập + người kiểm cuối nhánh ĐẠT sau một lượt sửa; chủ quét QR thật bằng MB Bank và Vietcombank đúng cả bốn thứ. Sổ: `docs/superpowers/plans/2026-10-08-qr-thanh-toan-thi-cong-nhat-ky.md`.
- **Route mới:** `GET /api/orders/:id/qr-thanh-toan` và `GET /api/parties/:id/tai-khoan-nhan-tien` không đăng nhập → 401 (lần gọi đầu ngay sau deploy có một lần 404 do bản cũ còn ở vài nơi, gọi lại 401).
- **Bảo trì:** `GET /api/auth/config` báo đang BẬT tới 2026-10-10 11:50 giờ VN (`endsAt` 2026-10-10T04:50Z) — chủ bật từ trước, không do lần phát hành này.
- **Việc của chủ sau phát hành:** cài tài khoản nhận tiền thật ở Danh bạ → Công ty TNHH Tour Đảo → "Tài khoản nhận tiền" (chưa cài thì nút QR báo "Công ty chưa cài tài khoản nhận tiền"). AI không kiểm được việc này (không đăng nhập production).
- **Chưa kiểm:** nút "Lưu ảnh" trên iPhone thật.

## TRẠNG THÁI TRIỂN KHAI (cũ) — Phiên bản 1.81 ĐÃ LÊN PRODUCTION (Vận chuyển Đợt 7: cam kết "xe riêng" / "xe tối thiểu N chỗ" trên chặng đưa đón, ADR-0056 VK3-A) — migration `0077_cam_ket_chang` đã áp (2026-10-05 18:43 giờ VN)

> **Ghi chú 2026-10-06:** bản **1.84** (`kiem-phien-ban.mjs --sau-deploy` ĐẠT; migration remote "No migrations to apply") nay đã chạy trên production và chứa cả **Tốc độ đợt 1** (ADR-0102, mục nhật ký 1.83). Mục trạng thái của 1.83/1.84 do phiên làm bản 1.84 ghi; dòng này chỉ trỏ tới, không thay.

AI (phiên điều phối Đợt 7) kiểm bằng lệnh chỉ đọc sau khi chủ báo đã `day-len` + `trien-khai` (5/10 tối):

- **Phiên bản:** `node scripts/kiem-phien-ban.mjs --sau-deploy` → "ĐẠT: production đang chạy đúng bản 1.81."; `GET /api/auth/config` → `"version":"1.81"`. Mã 1.81 = `003774e9` (nhánh `van-chuyen-dot-7`, = `origin/main` lúc ghi).
- **Worker** (`wrangler deployments list`): mới nhất **3a53ded5-76fb-42c2-b806-861fe2d7a4dc** (2026-10-05T11:43:16Z = 1.81). Trước đó 9969f186-fbaf-4391-8b2e-d7b9c57eb17c (07:16Z — trước Đợt 7, bản 1.80).
- **Migration:** `wrangler d1 migrations list --remote` → "No migrations to apply!" (`0077` đã áp).
- **Dữ liệu:** `audit-invariants --db remote` → "Mọi bất biến đạt, 3 cảnh báo" (R-CTL-1: 3 dịch vụ chưa gán nhóm; R-BIL-2/5 chưa áp dụng; R-BIL-7 dùng lại R-PTY-1), thoát 0; R-VC-25 (mới) đạt.
- **Tệp công khai:** `/` → 200; `/js/order.js` → 200, có nhãn "XE RIÊNG" (`dp-chip-navy`) và ô "Xe tối thiểu".
- **Bảo trì:** `GET /api/auth/config` báo đang BẬT tới 2026-10-10 16:37 giờ VN (`endsAt` 2026-10-10T09:37Z).
- **Kiểm trước phát hành (nhánh `van-chuyen-dot-7`):** typecheck 0; npm test 3213 đạt / 0 đỏ; e2e đủ bộ 45/45 kịch bản; kiểm độc lập toàn nhánh ĐẠT (4 đột biến riêng) + lượt kiểm phần sau cùng ĐẠT. Sổ: `docs/superpowers/plans/2026-10-05-van-chuyen-dot-7-nhat-ky.md`.
- **Lộ trình Vận chuyển ĐÃ KHOÁ 5/10** (chủ: không vẽ thêm); phần chưa làm + nợ ở `docs/BACKLOG.md` mục 22 (`BL-VC-…`).
- **Chưa kiểm:** iPhone thật; ba kịch bản Chrome cũ đỏ sẵn từ 1.80 (`BL-VC-SMOKE-CU`). Các bản 1.77–1.80 chưa có mục riêng trong sổ này (phiên Đợt 4/5 ghi ở nhật ký đợt).

## TRẠNG THÁI TRIỂN KHAI (cũ) — Phiên bản 1.76 ĐÃ LÊN PRODUCTION (lớp chống ghi trùng chung ADR-0094 — Đợt 0 luồng L; gồm cả 1.73 Trang chủ Quản trị, 1.74 quyền tiền ADR-0090, 1.75 Vận chuyển Đợt 3) — migration `0074_lan_gui` đã áp (2026-10-02 22:08 giờ VN)

AI (phiên "Đợt 0 luồng L") kiểm bằng lệnh chỉ đọc sau khi chủ báo đã `day-len` + `trien-khai` (2/10 tối):

- **Phiên bản:** `node scripts/kiem-phien-ban.mjs --sau-deploy` → "ĐẠT: production đang chạy đúng bản 1.76."; `GET /api/auth/config` → `"version":"1.76"`. Mã 1.76 = `51d76648` (= `origin/main` lúc ghi; nhánh `worktree-dot-0-luong-l`, đã gộp main `a6fd0a3d` = 1.75).
- **Worker** (`wrangler deployments list`): mới nhất **5b2b21ad-e3a3-4485-90b8-4cceb1a70f1a** (2026-10-02T15:08:19Z) — nhiều khả năng 1.76 (lần triển khai cuối, phiên bản công khai khớp); trước đó f9db293c-b08e-44ab-8876-a8a45b04ed38 (14:17Z) và 966bfb5d-6ae1-4cac-8c0d-85aaa82c0f15 (13:55Z) — chưa đối chiếu là bản nào. **Lùi Worker:** `0074` chỉ THÊM hai bảng `lg_*` (mã cũ không đọc) ⇒ lùi mã không vỡ dữ liệu; mã cũ không gửi/không đọc vé (mất chống ghi trùng, như trước 1.76).
- **Migration:** `wrangler d1 migrations list --remote` → "No migrations to apply!" (`0074` đã áp, sau `0075` — wrangler theo TÊN tệp).
- **Khoá:** `LAN_GUI_SECRET` chủ đặt 2/10; bước 1c của `npm run trien-khai` kiểm tên khoá trước migration (lần chạy thật đầu tiên — chủ chạy).
- **Dữ liệu:** `audit-invariants --db remote` → "Mọi bất biến đạt, 4 cảnh báo" (R-CTL-1: 3 dịch vụ chưa gán nhóm; R-BIL-2/5 chưa áp dụng; R-BIL-7 dùng lại R-PTY-1), thoát 0.
- **Tệp công khai:** `/`, `/api/auth/config`, `/js/home.js` → 200; `home.js` có chữ `idempotency-key` (giao diện gửi vé); `GET /api/staff` chưa đăng nhập → 401.
- **T12 (ADR-0094 A-9):** `npm run test:e2e -- chong-ghi-trung` trên đúng `51d76648` → 4/4 xanh (11, 12, 13, HD10, KT03, KT04 gửi lại cùng vé ⇒ một lần ghi; N2 đụng vé ⇒ 409; T14), H5 xanh. Kiểm sau triển khai đạt (trên). ⇒ Điều kiện đóng F-02 ĐỦ; **xoá mục F-02 khỏi `docs/quyen-hoan.json` do chủ làm/ra lệnh** (công cụ của AI chặn việc xoá mục sổ phát hiện an ninh).
- **Kiểm trước phát hành (trên mã đã gộp `05100460`):** typecheck 0; npm test 0 đỏ (2966); e2e 47/47; Chrome `lop-ve-smoke` 6/6, `passkey-smoke` 9/9; kiểm độc lập ĐẠT (vòng 1; vòng 2 sau khi vá lộ PIN; phần gộp). Sổ: `docs/superpowers/plans/2026-10-02-dot-0-lop-ve-nhat-ky.md`.
- **Chưa kiểm:** iPhone thật T3 (chủ); chữ lỗi D1 khi đụng vé trên production (N2 — mới thấy ở D1 local); bảng migration ở `docs/SYSTEM-DESIGN.md` vẫn ghi 0071/0074/0075 "CHƯA lên production" (để lần sửa tài liệu sau).

## TRẠNG THÁI TRIỂN KHAI (cũ) — Phiên bản 1.70 ĐÃ LÊN PRODUCTION (thị giác toàn Nền tảng "Năng động – Tin cậy – Tinh tế"; gồm cả 1.69 Vận chuyển Đợt 2 và 1.67–1.68) — migration `0070_tin_chuyen` đã áp (2026-10-02 17:25 giờ VN)

AI (phiên "Thị giác toàn Nền tảng") kiểm bằng lệnh chỉ đọc sau khi chủ báo đã `day-len` + `trien-khai` (2/10 tối):

- **Phiên bản:** `node scripts/kiem-phien-ban.mjs --sau-deploy` → "ĐẠT: production đang chạy đúng bản 1.70."; `GET /api/auth/config` → `"version":"1.70"`. Mã 1.70 = `a496e8d1` (nhánh `worktree-thi-giac-nen-tang`, đã gộp main e7cd764f = 1.69). Lúc ghi, `origin/main` = ab87d7c3 — sau 1.70 chỉ thêm tài liệu (ADR-0095, phân tích câu hỏi Vận chuyển), số phiên bản vẫn 1.70.
- **Worker** (`wrangler deployments list`): **1ce67b85-27e7-471a-b7a6-11ce7c6c0839** (2026-10-02T10:25:41Z = 1.70). Trước đó e01d29b8-c701-4997-9738-1b28bfc3fdf4 (10:13Z — chưa đối chiếu là bản nào) và 2a02d3c5-a3dd-41cf-959c-a763e9322aea (05:17Z — nhiều khả năng 1.68, chưa đối chiếu). **Lùi Worker:** `0070` chỉ thêm view `v_aud_trip_event` (mã cũ không đọc) ⇒ lùi mã không vỡ dữ liệu; lùi về trước 1.69 thì mất tin báo chuyến của Vận chuyển Đợt 2.
- **Migration:** `wrangler d1 migrations list --remote` → "No migrations to apply!" (`0070` đã áp; trước phát hành còn chờ đúng `0070`).
- **Dữ liệu:** `audit-invariants --db remote` → "Mọi bất biến đạt, 4 cảnh báo" (R-CTL-1: 3 dịch vụ đang hiện chưa gán nhóm; R-BIL-2/5 chưa áp dụng; R-BIL-7 dùng lại R-PTY-1), thoát 0.
- **Tệp công khai:** `/`, `/app.css`, `/js/home.js` → 200; `app.css` có token 1.70 (`--c-lagoon`, `--c-btn-soft-bg`, `--c-receipt-surface-alt`); `home.js` có lớp ô theo nhóm (`dash-o-hop-…`); `GET /api/staff` chưa đăng nhập → 401.
- **Giao diện công ty (ADR-0087):** `GET /api/giao-dien.css` → `:root{}` (không ghi đè) — hai núm "Nền/Chữ nút lưu, xác nhận" đổi nghĩa ở 1.70 không ảnh hưởng cài đặt nào.
- **Bảo trì:** đang BẬT tới 2026-10-05 06:17 giờ VN (`endsAt` 2026-10-04T23:17Z).
- **Kiểm trước phát hành (trên mã đã gộp):** npm test 2802/2802, typecheck 0, e2e 42/42, axe 16 màn × 2 khổ 0 vi phạm serious/critical; kiểm độc lập ĐẠT CÓ ĐIỀU KIỆN → 3 mục trung bình đã sửa, có bài canh (chưa vòng kiểm lại). Đặc tả: `docs/superpowers/specs/2026-10-02-thi-giac-nen-tang-design.md`.
- **Chưa kiểm:** iPhone thật (thanh tab mờ kính, bóng đổ); thao tác bằng tài khoản thật trên production; lần triển khai 10:13Z là gì.
- **Việc treo liên quan:** `docs/BACKLOG.md` mục 19 (núm màu ngọc, màu rê nút lưu theo "Màu chính"); đề xuất một dòng luật `web/CLAUDE.md` ("nút chốt không phải nút gửi form → lớp `btn-chinh`") chờ chủ duyệt; nhánh `worktree-agent-a76ababaa4a5b3183` (Tiền xe thuê T1) đang ghi số "1.70" → đánh lại (≥ 1.71) lúc gộp.

## TRẠNG THÁI TRIỂN KHAI (cũ) — Phiên bản 1.66 ĐÃ LÊN PRODUCTION (Trang chủ điện thoại theo bản vẽ 2026-09-30; gồm cả 1.65 Vận chuyển đợt 1) — không migration mới của 1.66 (2026-10-02 09:09 giờ VN)

AI (phiên "Trang chủ điện thoại") kiểm bằng lệnh chỉ đọc sau khi chủ báo đã `day-len` + `trien-khai` (2/10; lần `trien-khai` đầu dừng ở e2e — `catalog` đỏ chập chờn, chạy riêng trên cùng mã đạt 27 bước — chủ chạy lại):

- **Phiên bản:** `node scripts/kiem-phien-ban.mjs --sau-deploy` → "ĐẠT: production đang chạy đúng bản 1.66."; `GET /api/auth/config` → `"version":"1.66"`. `origin/main` = 01026ec4 (nhánh `worktree-trang-chu-dien-thoai-momo`, đã gộp main 1.65).
- **Worker** (`wrangler deployments list`): **ae754e1e-0d7f-41c9-bb7b-0c6727eed722** (2026-10-02T02:09:45Z = 1.66); trước đó 3b56e772-15e1-47cd-99c2-3d99ad8b12f0 (2026-10-02T01:38:55Z — nhiều khả năng 1.65, chưa đối chiếu). 1.66 chỉ đổi giao diện (không migration, không route) nên lùi Worker về 3b56e772 không vướng dữ liệu.
- **Tệp công khai:** `/`, `/js/home.js`, `/app.css`, `/sw.js` → 200; `/` có `class="trang-chu"`, `#dash-tim`, `#dash-o`, `#dash-so`; `home.js` có các khối mới (dải chào, lưới ô, bảng "Tất cả", thẻ số liệu, dải "Thử lại"); `app.css` có khối "Trang chủ ĐIỆN THOẠI" và token `--hero-bg` / `--c-on-hero`.
- **Chưa kiểm:** kết quả `audit-invariants --db remote` của lần `trien-khai` thứ hai (lệnh tự chạy; AI không thấy đầu ra); iPhone thật.
- **Việc treo liên quan:** Trang chủ riêng cho Hướng dẫn viên / Đối tác — chủ duyệt hướng, đợt riêng (`docs/BACKLOG.md` mục 18). Nhánh `thanh-sang-chu-manh` (thanh sáng, chữ mảnh — chưa gộp) đang ghi số 1.65 → phải đánh lại số (≥ 1.67) lúc gộp; dải đầu Trang chủ đã trỏ token vai `--c-bar-bg` / `--c-on-bar` của nhánh đó (chủ chọn 2-B) nên tự chuyển trắng khi nó lên.

## TRẠNG THÁI TRIỂN KHAI (cũ) — Phiên bản 1.53 ĐÃ LÊN PRODUCTION (gộp 1.49–1.53: gộp hồ sơ ADR-0068, HCNS + hạn chế Quản trị ADR-0071/0072, ô mới của chặng) — migration `0056`–`0059` đã áp (2026-10-01 12:12 giờ VN)

AI (phiên "restrict admin permissions") kiểm bằng lệnh chỉ đọc sau khi chủ báo đã `day-len` + `trien-khai` (1/10; lần `trien-khai` đầu không triển khai gì — chủ chạy lại):

- **Phiên bản:** `GET /api/auth/config` → `"version":"1.53"`. `kiem-phien-ban.mjs --sau-deploy` báo "CHƯA ĐẠT: production 1.53, bản ở máy 1.54" — vì `main` cục bộ đã gộp thêm 1.54 (trợ lý thông minh, migration `0060_tl_bo_nao`) SAU lần triển khai này; 1.53 là đúng bản đã triển khai (`origin/main` lúc đó = 446c64a4).
- **Worker** (`wrangler deployments list`): **53a302c1-e7e8-4c57-b953-815e221d2252** (2026-10-01T05:12:19Z). Trước đó 66cb9e73-c9b0-459e-b12e-91cd9089fda7 (1.48). **Lùi Worker:** chưa đánh giá kỹ — 0056 thêm cột `pty_party.merged_into_id`, 0057 chỉ thêm dòng mã quyền/vai, 0058/0059 thêm cột/bảng chặng; hỏi trước khi lùi.
- **Migration:** `wrangler d1 migrations list --remote` → 0056–0059 đã áp; còn chờ `0060_tl_bo_nao.sql` (thuộc 1.54, chưa triển khai).
- **Dữ liệu:** `audit-invariants --db remote` → "Mọi bất biến đạt, 3 cảnh báo (D1 remote)", thoát 0.
- **Route:** `GET /api/staff` chưa đăng nhập → 401.
- **Bảo trì:** đang BẬT tới 2026-10-05 12:00 giờ VN (`endsAt` 05:00Z). Từ 1.53 bảo trì miễn trừ theo **quyền Toàn quyền**, không còn theo danh sách SĐT (ADR-0071 điều 3).
- **Kiểm độc lập:** ADR-0071/0072 hai vòng ĐẠT; phòng ngừa 7403 (`phong-ngua-wrangler-7403`) ĐẠT.
- **Việc chủ cần làm sau 1.53:** gán vai **Hành chính nhân sự** cho người phụ trách nhân sự (chỉ Toàn quyền gán) — từ 1.53 Quản trị không tạo được tài khoản.
- **Chưa kiểm:** thao tác thật bằng tài khoản HCNS / Quản trị trên production; iPhone thật.

## TRẠNG THÁI TRIỂN KHAI (cũ) — Phiên bản 1.48 (nhóm dịch vụ, ADR-0058) ĐÃ LÊN PRODUCTION — migration `0055_nhom_dich_vu` đã áp (2026-10-01 sáng giờ VN)

AI (phiên điều phối chung) kiểm bằng lệnh chỉ đọc sau khi chủ báo đã `day-len` + `trien-khai` (1/10):

- **Phiên bản:** `node scripts/kiem-phien-ban.mjs --sau-deploy` → "ĐẠT: production đang chạy đúng bản 1.48." `origin/main` = 1a92a1cb (nhánh `thi-cong-luot-1-adr-0058-0062`, đã gộp main 1.47).
- **1.48 gồm:** hai bảng `ctl_group`, `ctl_service_group` (module `catalog`, tiền tố `ctl_`), gieo 14 nhóm / 110 dịch vụ (ATV → Kong Forest) + một dòng nhật ký `catalog_groups_seeded`; năm route Quản trị `/api/catalog/groups…`, `/group-assignments`, `/:code/group-history` (`admin.manage`); DTO danh mục thêm `groupCode` / `groups`; form đơn có hàng chip "Nhóm dịch vụ" (chủ chọn cách 1, chip "Theo nhóm" đổi chữ "Giá theo nhóm"), nhớ theo tài khoản trên máy; màn Dịch vụ & giá có khối "Nhóm dịch vụ" (thêm, đổi tên, Lên/Xuống, Tắt/Bật, chuyển nhiều ≤ 50, lịch sử); kiểm định kỳ R-CTL-1 (cảnh báo); hướng dẫn Quản trị / Bán hàng / Đối tác có đoạn nhóm; bốn dòng luật mục A (chủ duyệt 1/10).
- **Worker** (`wrangler deployments list`): mới nhất **66cb9e73-c9b0-459e-b12e-91cd9089fda7** (2026-09-30T23:19:51Z — nhiều khả năng 1.48, chưa đối chiếu số bản theo từng Worker); trước đó 0bdb5da2-5e41-4842-826d-9bdf6ea5f119 (23:00Z) và cc0ce43e-9faf-4cc2-ad5c-eca2660614d1 (22:48Z). **Lùi Worker:** mã 1.47 không đọc `ctl_*`, bảng mới chỉ thêm ⇒ lùi an toàn về dữ liệu; bảng `ctl_*` ở lại (không xoá cứng).
- **Migration:** `wrangler d1 migrations list --remote` → "No migrations to apply!". Trước phát hành chủ chạy hai câu đếm chỉ-đọc: `co_mat` 110, `dang_tren_sheet` 110, `ngoai_bang_gieo` 0.
- **Route mới:** `GET /api/catalog/groups` và `GET /api/catalog/for-order` chưa đăng nhập → 401.
- **Dữ liệu:** `audit-invariants --db remote` → "Mọi bất biến đạt, 4 cảnh báo": R-CTL-1 ✓ (0 dịch vụ đang hiện mà chưa phân loại ⇒ gieo đủ); cảnh báo cũ: 22 lần thu người thu chưa rõ (Kế toán), R-VC-7 = 2, R-VC-14 = 7, R-ORD-8 = 6.
- **Kiểm độc lập:** K2A hai vòng ĐẠT (nhật ký `docs/superpowers/plans/2026-09-30-luot-1-adr-0058-0062-thi-cong-nhat-ky.md` §5).
- **Chưa kiểm:** thao tác thật bằng tài khoản đăng nhập (Quản trị thấy 14 nhóm; lập đơn bấm "Thể thao biển" thấy 23 dịch vụ; tải lại vẫn nhớ); iPhone thật.
- **Nợ (không chặn):** hướng dẫn Quản trị 3145/3150 chữ sát trần 30 phút; màn Danh mục tải `/api/staff` (có SĐT) chỉ để lấy tên; thứ tự `can()` trong thân route dựa vào kỷ luật; lịch sử nhóm hiện tên nhóm hiện tại.
- **Kế tiếp:** Phần B lượt 1 — ADR-0062 báo tin khi đơn đổi sau xác nhận (nhánh mới từ `main`, số migration = lớn nhất + 1 lúc gộp).

## TRẠNG THÁI TRIỂN KHAI (cũ) — Phiên bản 1.42 (sổ tiền lượt 1 = "Hoàn tất đơn" + giao diện theo góp ý người dùng 30/9) ĐÃ LÊN PRODUCTION; hiện production chạy **1.43** (bảo trì tự tắt — phiên khác, chồng lên 1.42) — migration `0044`, `0045` đã áp (2026-09-30 tối, chủ tự chạy `npm run day-len -- worktree-agent-a70eb0a16a8dbebb3` rồi `npm run trien-khai`)

AI (phiên "phân tích góp ý 30/9") kiểm bằng lệnh chỉ đọc 30/9 ~21:30 giờ VN:

- **Phiên bản:** `node scripts/kiem-phien-ban.mjs --sau-deploy` → "ĐẠT: production đang chạy đúng bản 1.43." `origin/main` = 970f705d chứa trọn 1.42 (0080d65f). Hai lần `trien-khai` đầu KHÔNG tới bước phát hành (lần 2: AI đưa lệnh có `| tee` làm mất TTY → lệnh tự từ chối — đừng dẫn chủ chạy kiểu đó; muốn lưu thông báo dùng `script -q <tệp> npm run trien-khai`).
- **1.42 gồm:** sổ tiền lượt 1 (ADR-0024 đ1–5, ADR-0025, ADR-0026: "Đã giao – đã thu đủ", "Hoàn thành", khoá đơn sau Đã giao, lần thu + sổ công nợ `bil_*`, biên nhận danh sách trắng, cọc cũ chuyển thành lần thu "chưa rõ"; thao tác Kế toán **TẠM** trên trang đơn + trường `keToan` của `GET /api/orders/:id/payments` — gỡ khi dựng hai màn sổ theo bản vẽ Claude Design của chủ); giao diện G1 (bộ lọc đơn nhiều điều kiện, Trang chủ Hôm nay/Ngày mai/Ngày kia, Góp ý thanh bước + "Mở lại", lọc sản phẩm "Hay dùng", tài xế "Ngày kia", thẻ đơn "Đón tại"); form lập đơn: Thanh toán trước Khách, mặc định Chuyển khoản. Kiểm độc lập: sổ tiền 2 vòng, G1 2 vòng, bản gộp 1 vòng — ĐẠT / ĐẠT CÓ ĐIỀU KIỆN đã sửa; `npm test` 1992/1992, e2e 31/31. Nguồn: `docs/superpowers/specs/2026-09-30-phan-tich-gop-y-nguoi-dung.md`, sổ thi công `docs/superpowers/plans/2026-09-30-so-tien-luot-1-thi-cong-nhat-ky.md`.
- **Worker** (`wrangler deployments list`): 9d8572b2-6e80-499a-81e7-6d72d7f627f9 (14:13Z — nhiều khả năng 1.42, chưa đối chiếu số bản), 57805328-d7af-4157-95d4-f125c0dd2fb1 (14:19Z, mới nhất = 1.43). Trước đó fe80ecc9 (13:12Z) và 9c1f6d9c (13:02Z, 1.41 hướng dẫn theo vai). **KHÔNG lùi Worker về bản trước 1.42**: 0045 đã chuyển cọc cũ sang sổ, mã cũ không đọc sổ → hỏi AI trước khi lùi.
- **Migration:** `wrangler d1 migrations list --remote` → "No migrations to apply!" (0044, 0045 đã áp).
- **Dữ liệu:** `audit-invariants --db remote` thoát 0 → "Mọi bất biến đạt, 3 cảnh báo": ⚠ **22 lần thu người thu chưa rõ** (cọc cũ — Kế toán đảo rồi ghi lại đúng người thu bằng nút tạm trên trang đơn; đơn còn lần thu "chưa rõ" KHÔNG bấm Đã giao được); ⚠ R-VC-14 = 7; ⚠ R-ORD-8 = 7. Chín kiểm R-BIL đạt.
- **Chưa kiểm:** thao tác thật bằng tài khoản đăng nhập (Đã giao, Hoàn thành, nút Kế toán); iPhone thật; ca vàng SV-SC-01..04 chờ chủ/Kế toán xác nhận; `v1-xac-nhan-png` bước b (phông) đỏ sẵn từ 1.39.
- **Kế tiếp:** chủ vẽ hai màn sổ (Claude Design); ADR-0059/0060/0061 (accepted 30/9, thi công sau, migration ≥ 0050 do điều phối chung cấp); câu mở: ô "Người lập" chọn từng người (chạm API), thanh lọc ngang máy tính.

## TRẠNG THÁI TRIỂN KHAI (cũ) — Phiên bản 1.40: sửa giao diện nhỏ theo rà soát 30/9 (đếm dịch vụ ở form đơn; "Thông tin chuyến" thu gọn mặc định mọi khổ; thẻ HDV có giờ khởi hành / check-in / ghi chú dịch vụ + "Xem đơn"; tài xế thấy điểm đón, giờ hẹn, số khách TRƯỚC xuất bến; trang đơn không lặp ngày; sửa hai lỗi hiển thị do phông 1.39) — không migration — ĐÃ LÊN PRODUCTION (2026-09-30 17:49 giờ VN, chủ tự chạy `npm run day-len -- giao-dien-sua-nho-1-39` rồi `npm run trien-khai`)

AI (phiên điều phối chung) kiểm bằng lệnh chỉ đọc 30/9 17:50:

- **Phiên bản: 1.40.** `node scripts/kiem-phien-ban.mjs --sau-deploy` → "ĐẠT: production đang chạy đúng bản 1.40."; `GET /api/auth/config` `"version":"1.40"`. (Lần kiểm 17:44 còn 1.39 — lần `trien-khai` đầu chưa tới bước deploy; chủ chạy lại.)
- **Chế độ bảo trì: TẮT** (`on:false`) — lúc 1.38 còn bật tới 4/10; chưa rõ ai tắt (đã hỏi chủ).
- **Mã:** `origin/main` = 63a8e76a (nhánh `giao-dien-sua-nho-1-39` = 1.40, gồm gộp main 1db777f4 bản 1.39 phông chữ và nhánh tài liệu `ra-soat-luong-giao-dien`). Kiểm độc lập ĐẠT CÓ ĐIỀU KIỆN (hai THẤP: dòng APP_NAME ở thẻ HDV; nút "Xem đơn" chưa thử bằng tài khoản HDV thật). Sau gộp phông: `npm test` hai bước thoát 0, typecheck 0, 5 kịch bản Chrome xanh (a2-smoke-form, a2-smoke-order, hdv-viec-cua-toi-smoke, cuoc-smoke, dat-gap-smoke).
- **Worker:** mới nhất **63d5e56c-6820-4e3b-81ee-782e30834030** (2026-09-30T10:49:33Z). Mốc lùi: 9c5c2217-a728-4ce9-9fdb-b28afc8b2c1d (1.39, 09:58Z). Lùi an toàn (không migration).
- **Migration:** không có mới; `wrangler d1 migrations list --remote` → "No migrations to apply!". **Dữ liệu:** `audit-invariants --db remote` → "Mọi bất biến đạt, 2 cảnh báo" (R-VC-14 = 12, R-ORD-8 = 2 — như 1.38).
- **Chưa kiểm:** iPhone thật; "Xem đơn" bằng tài khoản HDV thật.
- **Kế tiếp:** trình chủ ADR 0058–0062 (rà soát 30/9 — `docs/superpowers/specs/2026-09-30-ra-soat-luong-giao-dien-phan-loai-huong-dan.md`; bản nháp đang sửa vòng 2 theo người kiểm độc lập, NGOÀI repo ở `~/.claude/jobs/9b4860df/tmp/adr-nhap/` — phải đưa vào repo trước khi phiên điều phối kết thúc); Sổ tiền lượt 1 đang thi công ở phiên khác (nhánh `worktree-agent-aa1fab0316112d404`, 0044–0045; ADR-0060 đề xuất chèn Task 7b); ADR-0047 Phần B chờ chủ vẽ (nhớ ô nơi trả + "Số khách đi xe").

## TRẠNG THÁI TRIỂN KHAI (cũ) — Phiên bản 1.38: Vận chuyển lượt 1 — Bảng điều phối (ADR-0049), Kernel lượt 1 (ADR-0050), "Đã gọi báo" (ADR-0051), chặng đưa đón + hành khách phần máy chủ (ADR-0047 Phần A), mốc 6 giờ + "Đặt gấp", tài xế chỉ thấy khách trong ngày chạy (ADR-0053 D7.2, Q-L3-B); migration `0034`, `0035`, `0040`–`0043` ĐÃ LÊN PRODUCTION (2026-09-30 15:11 giờ VN, chủ dự án tự chạy `npm run day-len -- phat-hanh-1-38` rồi `npm run trien-khai`)

AI (phiên điều phối chung, tiếp quản điều phối Vận chuyển 30/9) kiểm bằng lệnh chỉ đọc sau khi chủ báo xong (2026-09-30, chiều):

- **Phiên bản: 1.38.** `node scripts/kiem-phien-ban.mjs --sau-deploy` → "ĐẠT: production đang chạy đúng bản 1.38."; `GET /api/auth/config` trả `"version":"1.38"`.
- **Chế độ bảo trì: ĐANG BẬT** (chủ bật lại 30/9), `endsAt` = 2026-10-04T06:21:00Z (13:21 giờ VN ngày 4/10).
- **Mã trên `main` / GitHub:** `origin/main` = e352e348 (nhánh `phat-hanh-1-38` = `giao-dien-dieu-phoi-luot-1` 6593df1 + Q-L3-B 43ae290/cb8df42 + e2e/Chrome + sổ hàng rào dòng Q-L3-B (chủ cho sửa 30/9) + changelog 1.38 + nhật ký 10.39–10.40; gộp `main` gồm `so-do-kien-truc` 45327822). Kiểm độc lập: Q-L3-B ĐẠT CÓ ĐIỀU KIỆN (VỪA-1 đã xử lý ở 947dddc); áp luật lần 17–18 ĐẠT CÓ ĐIỀU KIỆN (VỪA-1 đã sửa ở 2ba0e2c); **kiểm cuối K3 @e16ccfbe ĐẠT CÓ ĐIỀU KIỆN** (chỉ THẤP-1, đã sửa ở cf7aae4b), e2e 30/30. Sau lần sửa cuối: `npm test` hai bước thoát 0, typecheck 0.
- **Worker:** `wrangler deployments list` → mới nhất **d5214617-5c05-4c61-952a-7946617e4d3b**, tạo 2026-09-30T08:11:39Z. Mốc lùi: d886c111-a7d9-4c2d-ac9f-6e5620c9eaf5 (1.37). Lùi Worker về 1.37 an toàn về dữ liệu theo phân tích của người kiểm K3 (migration chỉ thêm; mã 1.37 không đọc bảng chặng mới, không xoá đơn; chưa có chuyến) — **chưa thử lùi thật**; sau khi lùi, chặng thành bản cũ dần (mã 1.37 chỉ ghi cột cũ).
- **Migration D1:** `0034_chang_dua_don`, `0035_hanh_khach`, `0040_dat_gap_chang`, `0041_chinh_sach_dieu_phoi`, `0042_chuyen_xe`, `0043_nhac_goi_bao` đã áp — `wrangler d1 migrations list --remote` → "No migrations to apply!". Trước phát hành remote chờ đúng sáu tệp này (kiểm 30/9).
- **Kiểm dữ liệu:** `audit-invariants --db remote` → "Mọi bất biến đạt, 2 cảnh báo (D1 remote)":
  - ⚠ **R-VC-14 = 12** (6 xe × Kiểm định + Bảo hiểm TNDS, khớp truy vấn chủ chạy trước phát hành). Quản trị nhập giấy **trước khi** dùng Điều phối cho chuyến thật.
  - ⚠ **R-ORD-8 = 2**: chặng mở của đơn đã xác nhận, ngày đón từ hôm nay trở đi, chưa chốt nơi trả (tình trạng nghiệp vụ, không chặn phát hành). **Sửa 30/9:** bản 1.38 CHƯA có màn nào ghi được nơi trả — đơn lập bằng màn hiện tại tạo chặng không nơi trả (`src/shared/chang-dua-don.ts:237`), chỉ đơn cũ được `0034` chép "Nơi check-in"; chặng thiếu nơi trả vẫn xếp được nhưng chuyến bị giữ `CHUA_CO_NOI_TRA` (`src/shared/dieu-phoi-kiem.ts:326`). Số này sẽ TĂNG dần cho tới khi có ADR-0047 Phần B; không phải việc văn phòng làm được hôm nay.
- **AI kiểm công khai (không đăng nhập):** `GET /api/van-chuyen/lich` → 401.
- **Quyết định chủ 30/9:** phát hành nhưng **CHƯA dùng Bảng điều phối cho chuyến thật** cho tới khi có màn nhập tên khách (ADR-0047 Phần B) — chuyến có khách bị giữ `THIEU_TEN` vì `require_manifest` = 1. Mốc 6 giờ có hiệu lực ngay với việc xác nhận đơn: chỉ Quản trị / Toàn quyền bấm "Đặt gấp" — cần báo nhân viên (chưa kiểm đã báo hay chưa).
- **Chưa kiểm:** thao tác thật bằng tài khoản đã đăng nhập (Đặt gấp, Chính sách điều phối, Cuốc của tôi); iPhone thật.
- **Kế tiếp:** ADR-0047 Phần B (chờ bản vẽ); **Sổ tiền lượt 1** (phiên mới, theo `docs/superpowers/plans/2026-09-29-so-tien-luot-1-ke-hoach.md` — Task 0 đo lại, migration ≥ 0044); rồi ADR-0057 T1/T2 → ADR-0052 A-1b, ADR-0053 A-2; ADR-0054/0055/0056 và A-1 theo điều phối. Bỏ nhãn [1.38] trong `docs/so-do-kien-truc/README.md` (§13 của tệp).

## TRẠNG THÁI TRIỂN KHAI (cũ) — Phiên bản 1.37: nhà xe đối tác + tài xế đối tác (ADR-0048 — vai `CARRIER`, quan hệ "Tài xế của", xe của nhà xe, quyền `DRIVER_PARTNER`, LC-1 mới + LC-1b; migration `0037`–`0039`) ĐÃ LÊN PRODUCTION (2026-09-29 14:48 giờ VN, chủ dự án tự chạy `npm run day-len -- phat-hanh-1-37` rồi `npm run trien-khai`)

AI (phiên điều phối) kiểm bằng lệnh chỉ đọc sau khi chủ báo xong (2026-09-29, chiều):

- **Phiên bản: 1.37.** `node scripts/kiem-phien-ban.mjs --sau-deploy` → "ĐẠT: production đang chạy đúng bản 1.37."; `GET /api/auth/config` trả `"version":"1.37"`.
- **Chế độ bảo trì: ĐANG BẬT**, `endsAt` = 2026-10-02T07:16:00Z (14:16 giờ VN ngày 2/10). Lúc kiểm 1.36 (sáng 29/9) còn tắt. Chưa rõ chủ bật có chủ ý hay không — đã hỏi chủ.
- **Mã trên `main` / GitHub:** `origin/main` = `main` = 4c2913c (nhánh `phat-hanh-1-37`: ADR-0048 Phần A + B, R-B1, K1; luật chủ duyệt đã áp — `CLAUDE.md`, `src/CLAUDE.md`, `web/CLAUDE.md`, `docs/ARCHITECTURE.md`, `docs/SO-HANG-RAO.md`; tài liệu ADR-0047/0049 + kế hoạch; tài liệu tham khảo `docs/Ref/transportation-kernel-travel-erp.md` của chủ). Kiểm độc lập: Phần A ĐẠT (3d8f4b0); K2 ĐẠT CÓ ĐIỀU KIỆN (5a024b4, điều kiện = chủ duyệt mục 5 — đã có); soát phần áp luật + lần gộp ĐẠT (149ffc1). `npm test` 1375/1375, typecheck 0.
- **Triển khai:** e2e của `npm run trien-khai` đỏ thoáng qua hai lần (lần 1: `catalog`; lần 2: `catalog` + `dispatch`; một lần chạy riêng `catalog` đỏ ở `tests/e2e/catalog.mjs:121` = Google Sheet 502 `sheet_unreachable` lúc "kéo lại"). Điều phối chạy lại riêng `catalog` + `dispatch` trên đúng mã (4c2913c + một tệp tài liệu) → **2/2 xanh, thoát 0**; `curl` Sheet 200 hai lần. Chủ chọn đi tiếp ("c") ở câu hỏi e2e của lượt thứ hai. Nguyên nhân khả dĩ: Google Sheet chập chờn + máy bận vì nhiều phiên chạy e2e song song — **chưa kiểm chắc** cho `dispatch`.
- **Worker:** `wrangler deployments list` → mới nhất **d886c111-a7d9-4c2d-ac9f-6e5620c9eaf5**, tạo 2026-09-29T07:48:19Z. Mốc lùi: d6db34a6-025d-4862-8ff0-fe4eca065f24 (1.36). Lùi Worker an toàn về dữ liệu (migration chỉ thêm; trigger LC-1 tạo lại chỉ nới thêm `DRIVER_PARTNER`, mã 1.36 không tạo quyền đó).
- **Migration D1:** `0037_tai_xe_doi_tac`, `0038_nha_xe_doi_tac`, `0039_chu_xe_nha_xe` đã áp — `wrangler d1 migrations list --remote` → "No migrations to apply!". **Kiểm dữ liệu:** `audit-invariants --db remote` → "Mọi bất biến đạt (D1 remote)." (có R-LC-1 mới, R-LC-1b, R-PTY-5).
- **AI kiểm công khai (không đăng nhập):** `GET /api/van-chuyen/nha-xe`, `/api/van-chuyen/xe?chu=cong-ty`, `/api/parties/documents/mine` đều 401.
- **Chưa kiểm:** thao tác thật bằng tài khoản đã đăng nhập (tạo nhà xe, tài xế đối tác, xe của nhà xe, đăng nhập bằng tài khoản Tài xế đối tác); iPhone thật.
- **Kế tiếp:** ADR-0047 (chặng đưa đón; `0034`–`0035`) Phần B chờ bản vẽ; ADR-0049 (Bảng điều phối; `0040`–`0042`) lát 1.1/1.3 xong ở nhánh `thi-cong-adr-0049-song-song`, chờ chủ trả lời kẽ hở mốc 6 giờ (Q-A4-1) và "mốc 0 = tắt hẳn" (GA-5).

## TRẠNG THÁI TRIỂN KHAI (cũ) — Phiên bản 1.36: thông báo điện thoại tắt đúng máy (ADR-0046) + tách Danh mục giấy tờ theo chủ dữ liệu (không migration) ĐÃ LÊN PRODUCTION (2026-09-28 23:21 giờ VN, chủ dự án tự chạy `npm run day-len -- thong-bao-tat-dung-may` rồi `npm run trien-khai`)

AI (phiên điều phối) kiểm bằng lệnh chỉ đọc lúc 2026-09-29 (ghi muộn — phiên điều phối tưởng production còn 1.35 cho tới khi người thi công ADR-0048 chạy `kiem-phien-ban` thấy 1.36):

- **Phiên bản: 1.36.** `node scripts/kiem-phien-ban.mjs --sau-deploy` → "ĐẠT: production đang chạy đúng bản 1.36."; `GET /api/auth/config` trả `"version":"1.36"`.
- **Chế độ bảo trì: TẮT** (`maintenance.on: false`, `endsAt: null`).
- **Mã trên `main` / GitHub:** `origin/main` = `main` = ce831f8 (nhánh `thong-bao-tat-dung-may`: ADR-0046, tách hai trang Danh mục giấy tờ, hai dòng `web/CLAUDE.md` chủ duyệt 28/9 tối; nhật ký thay đổi 1.36 ở c9d1f28). Kiểm độc lập cuối ĐẠT (sổ `docs/superpowers/plans/` của ADR-0046 và việc tách Danh mục giấy tờ).
- **Worker:** `wrangler deployments list` → mới nhất **d6db34a6-025d-4862-8ff0-fe4eca065f24**, tạo 2026-09-28T16:21:41Z. Mốc lùi: 673d1843-2310-46e1-b03d-89b358432c1e (1.35). Lùi an toàn về dữ liệu (1.36 không có migration).
- **Migration D1:** không có migration mới; `wrangler d1 migrations list --remote` → "No migrations to apply!". **Kiểm dữ liệu:** `audit-invariants --db remote` → "Mọi bất biến đạt (D1 remote)."
- **Chưa kiểm:** thông báo điện thoại còn bật sau đăng xuất ở MỘT máy khác (thử tay hai máy thật); iPhone thật.
- **Kế tiếp:** Vận chuyển — ADR-0048 (nhà xe, tài xế đối tác; migration `0037`–`0039`; bản tạm 1.37) đang kiểm độc lập cuối; ADR-0047 (chặng đưa đón, danh sách khách; `0034`–`0035`) Phần A xong, Phần B chờ bản vẽ; ADR-0049 (Bảng điều phối; `0040`–`0042`) có kế hoạch, đang kiểm.

## TRẠNG THÁI TRIỂN KHAI (cũ) — Phiên bản 1.35: Vận chuyển lượt 1a (ADR-0040 — xe, giấy tờ xe, giấy tờ của người, tài khoản "Tài xế công ty", danh sách giấy tờ sắp hết hạn; migration `0031`–`0033`) ĐÃ LÊN PRODUCTION (2026-09-28 21:17 giờ VN, chủ dự án tự chạy `npm run day-len -- dac-ta-van-chuyen` rồi `npm run trien-khai`)

AI (phiên điều phối) kiểm bằng lệnh chỉ đọc lúc 2026-09-28 21:20 giờ VN:

- **Phiên bản: 1.35.** `node scripts/kiem-phien-ban.mjs --sau-deploy` → "ĐẠT: production đang chạy đúng bản 1.35."; `GET /api/auth/config` trả `"version":"1.35"`.
- **Chế độ bảo trì: ĐANG BẬT**, `endsAt` = 2026-09-30T07:32:00Z (14:32 giờ VN ngày 30/9) — người không có trong danh sách được phép chưa đăng nhập được để thử.
- **Mã trên `main` / GitHub:** `origin/main` = `main` = 3bb73f0 (nhánh `dac-ta-van-chuyen`, 67 commit: Phần A máy chủ, Phần B giao diện, luật đã áp theo chủ duyệt, mục trạng thái 1.34). `npm test` 1306/1306, typecheck 0. Kiểm độc lập: mốc A24 ĐẠT CÓ ĐIỀU KIỆN; cuối K2 ĐẠT CÓ ĐIỀU KIỆN trên 1a2fe66 (e2e đủ bộ 24/24, 8/8 kịch bản Chrome Phần B, 0 CAO/VỪA); soát phần áp luật ĐẠT trên 3bb73f0. Nhật ký thi công: `docs/superpowers/plans/2026-09-28-van-chuyen-1a-thi-cong-nhat-ky.md`.
- **Worker:** `wrangler deployments list` → mới nhất **673d1843-2310-46e1-b03d-89b358432c1e**, tạo 2026-09-28T14:17:59Z. Mốc lùi: 88993f56-4b18-4eba-bf8a-08693c4d13b0 (1.34). Lùi Worker an toàn về dữ liệu (migration chỉ thêm); dưới mã cũ tài khoản tài xế đăng nhập được nhưng không có quyền nào, vai hiện "chưa gán vai" (kế hoạch `docs/superpowers/plans/2026-09-28-van-chuyen-1a.md` mục 11).
- **Migration D1:** `0031_vai_quyen_tai_xe`, `0032_giay_to_cua_nguoi`, `0033_van_chuyen_xe` đã áp — `wrangler d1 migrations list --remote` → "No migrations to apply!". **Kiểm dữ liệu:** `audit-invariants --db remote` → "Mọi bất biến đạt (D1 remote)." (có R-PTY-1..4, R-VC-1..2).
- **AI kiểm công khai (không đăng nhập):** `GET /api/van-chuyen/xe`, `/api/van-chuyen/sap-het-han`, `/api/parties/documents/mine` đều 401.
- **Vai "Tài xế" cũ trên production:** chủ tự chạy truy vấn chỉ đọc sau triển khai → đang giữ 0, tổng 0 dòng — không hồ sơ nào cần chuyển; tài xế mới tạo bằng vai "Tài xế công ty".
- **Chưa kiểm:** thao tác thật bằng tài khoản đã đăng nhập (15 bước thử tay đã gửi chủ, theo kế hoạch mục 9 bước 7); iPhone thật.
- **Còn mở:** Quản trị ghi / xem đủ số giấy tờ của tài khoản cấp trên — chủ đã chọn "có" rồi hoãn ("Đưa lên bản hiện tại, sửa sau"), `docs/BACKLOG.md` mục 4; nợ nhỏ ở sổ thi công mục 6 (mốc nhắc giấy tờ người cố định 30 ngày, số giấy tờ của xe trong danh sách, bước Chrome cho việc che số khi rời trang); lượt 1b (chuyến xe) chưa bắt đầu.

## TRẠNG THÁI TRIỂN KHAI (cũ) — Phiên bản 1.34: hồ sơ công ty chủ (T2b — ADR-0024 điều 6, ADR-0043; migration `0030`) ĐÃ LÊN PRODUCTION (2026-09-28 12:00 giờ VN, chủ dự án tự chạy `npm run day-len` rồi `npm run trien-khai`)

AI (phiên điều phối) kiểm bằng lệnh chỉ đọc lúc 2026-09-28 18:02 giờ VN:

- **Phiên bản: 1.34.** `node scripts/kiem-phien-ban.mjs --sau-deploy` → "ĐẠT: production đang chạy đúng bản 1.34."; `GET /api/auth/config` trả `"version":"1.34"`.
- **Chế độ bảo trì: ĐANG BẬT.** `GET /api/auth/config` trả `maintenance.on: true`, `endsAt` = 2026-09-30T07:32:00Z (14:32 giờ VN ngày 30/9). Chỉ chủ dự án bật/tắt được (trang Tôi; bị khoá thì SQL ở phần Hoàn tác).
- **Mã trên `main` / GitHub:** `origin/main` = `main` = c276848.
- **Worker:** `wrangler deployments list` → mới nhất **88993f56-4b18-4eba-bf8a-08693c4d13b0**, tạo 2026-09-28T05:00:46Z. Bản ngay trước theo thời gian: abc3f213-8ff9-4178-9c5c-596b2c60a0aa (2026-09-28T04:14:52Z) — CHƯA đối chiếu bằng lệnh xem đó có phải bản 1.33 không. Lùi Worker về trước 1.34 an toàn về dữ liệu vì migration `0030` chỉ thêm (kế hoạch `docs/superpowers/plans/2026-09-28-t2b-ho-so-tour-dao.md` §9 "Hoàn tác").
- **Migration D1:** `wrangler d1 migrations list --remote` → "No migrations to apply!". **Kiểm dữ liệu:** `audit-invariants --db remote` → "Mọi bất biến đạt (D1 remote)."
- **Các bản 1.19–1.33 (27–28/9) không có mục trạng thái riêng ở tệp này.** Nội dung từng bản: `src/shared/changelog.ts` (số 1.32 để trống có chủ đích, xem chú thích mục 1.34 ở đó). Kiểm độc lập và việc còn treo của từng việc: sổ thi công tương ứng trong `docs/superpowers/plans/`.
- **Kế tiếp:** Vận chuyển lượt 1a (ADR-0040; migration `0031`–`0033`; dự kiến bản 1.35) đang thi công. Kế hoạch và runbook: `docs/superpowers/plans/2026-09-28-van-chuyen-1a.md`.

## TRẠNG THÁI TRIỂN KHAI (cũ) — Phiên bản 1.18: kiểm quyền chặt hơn (ADR-0019 Phần B) ĐÃ LÊN PRODUCTION (2026-09-27 10:02 giờ VN, chủ dự án tự chạy `npm run day-len -- gd2-cong-va-bang` rồi `npm run trien-khai`)

AI kiểm bằng lệnh chỉ đọc lúc 2026-09-27 sáng, giờ VN:

- **Phiên bản: 1.18.** `node scripts/kiem-phien-ban.mjs --sau-deploy` → "ĐẠT: production đang chạy đúng bản 1.18."; `GET /api/auth/config` trả `"version":"1.18"`, bảo trì `on:false`.
- **Mã trên `main` / GitHub:** `origin/main` = dc4b4f9 (nhánh `gd2-cong-va-bang`, 15 commit; 938 test, typecheck 0, e2e 21/21). Kiểm độc lập B9 (opus, chỉ đọc, tự chạy lại và tự làm hơn 15 phép đột biến): ĐẠT CÓ ĐIỀU KIỆN, 0 Critical; điều kiện đã xử lý (tài liệu bảo trì sửa; chủ chạy truy vấn P2 trước khi phát hành). Nhật ký thi công: `docs/superpowers/plans/2026-09-25-gd2-thi-cong-nhat-ky.md`.
- **Worker:** `wrangler deployments list` → bản mới nhất **7f7820a1-cc77-4397-ad91-77a3cfa14e51**, tạo 2026-09-27T03:02:17Z. Mốc lùi: b2c0d12f-02b0-43ea-9e6a-858319d1037a (1.17) — cùng cấu hình Durable Object, lùi về đó được.
- **Migration D1:** không có (`wrangler d1 migrations list --remote` → "No migrations to apply!"). **Kiểm dữ liệu:** `audit-invariants --db remote` → "Mọi bất biến đạt (D1 remote)."
- **AI kiểm công khai (không đăng nhập):** `/api/orders/dashboard`, `/api/orders`, `/api/catalog`, `/api/maintenance`, `/api/staff`, `/api/dispatch/handlers`, `/api/dispatch/assignees`, `/api/feedback`, `/api/audit`, `/api/bang-tin` đều 401.
- **Điều người dùng thấy khác:** (1) chỉ Toàn quyền có số điện thoại trong danh sách được phép mới bật/tắt được chế độ bảo trì; (2) Quản trị không còn thêm/kết thúc vai và quan hệ trên hồ sơ của Quản trị khác hoặc của Toàn quyền; (3) bốn chỗ chỉ siết ở máy chủ, giao diện không gọi: Kế toán `GET /api/dispatch/assignees` 403, Kế toán `PUT /api/orders/<id không tồn tại>/handler` 404→403, Thực tập và tài khoản không quyền `GET /api/dispatch/mine` 403.
- **Chưa kiểm:** thao tác thật bằng tài khoản đã đăng nhập trên production (chủ bật/tắt bảo trì ở trang Tôi; Quản trị mở hồ sơ); iPhone thật.
- **Còn mở:** Phần C (hướng dẫn viên xem mọi đơn, ADR-0017) CHƯA được bắt đầu — chủ phải quyết xung đột ADR-0019 điều 3 ↔ ADR-0028 (hướng dẫn viên vào cổng màn đơn sẽ đọc được bảng giá qua `GET /api/catalog`); khuyến nghị: route danh mục riêng cho người lập đơn + sửa ADR-0028 (đã giải quyết bằng ADR-0033 + route `/api/catalog/for-order`, bản 1.19 — chờ chủ day-len/triển khai). `docs/quyen-hoan.json` chỉ còn `task.progress`, `dispatch.guides.view` (hạn 2026-11-30) và bốn mục N3 (hạn 2026-12-31). ADR-0019 đã lên production nên điều kiện "dừng dây chuyền" của đặc tả Đơn tự do (`money.view`, `contact.view`) đã hết; có thể soạn ADR-0030..0032 khi chủ ra lệnh.

## TRẠNG THÁI TRIỂN KHAI (cũ) — Phiên bản 1.17: dòng báo "tạm chưa được giảm giá" của Đối tác nằm gọn một hàng ĐÃ LÊN PRODUCTION (2026-09-26 20:09 giờ VN, chủ dự án tự chạy `npm run day-len -- worktree-sua-dong-giam-gia-doi-tac` rồi `npm run trien-khai`)

AI kiểm bằng lệnh chỉ đọc lúc 2026-09-26 tối, giờ VN:

- **Phiên bản: 1.17.** `node scripts/kiem-phien-ban.mjs --sau-deploy` → "ĐẠT: production đang chạy đúng bản 1.17."; `/js/login.js` công khai có `version:"1.17"`, `/js/order-form.js` có `discount-hint`.
- **Mã trên `main` / GitHub:** `origin/main` = c408616 (524f2ac bản 1.17 + c408616 hai dòng `web/CLAUDE.md` chủ đã duyệt "đồng ý cả hai"); 909 test, typecheck 0, kiểm độc lập ĐẠT CÓ ĐIỀU KIỆN (điều kiện: chủ biết day-len gộp cả dòng luật — đã báo, chủ đồng ý).
- **Worker:** `wrangler deployments list` → bản mới nhất **b2c0d12f-02b0-43ea-9e6a-858319d1037a**, tạo 2026-09-26T13:09:38Z. Mốc lùi: ce51b35f-2c3e-4845-9562-5eca7021ed7a (1.16) — cùng cấu hình Durable Object, lùi về đó được; KHÔNG lùi xa hơn (xem mục 1.16).
- **Migration D1:** không có. **Kiểm dữ liệu:** `audit-invariants --db remote` → "Mọi bất biến đạt (D1 remote)."
- **Chưa kiểm:** nhìn trên iPhone thật; đăng nhập tài khoản Đối tác thật.

## TRẠNG THÁI TRIỂN KHAI (cũ) — Phiên bản 1.16: Bảng tin (thông báo tức thì, ADR-0022) ĐÃ LÊN PRODUCTION (2026-09-26 17:03 giờ VN, chủ dự án tự chạy `npm run day-len -- bang-tin` rồi `npm run trien-khai`)

Số liệu do chủ báo từ kết quả `npm run trien-khai`; phần "AI kiểm" là lệnh chỉ đọc của AI lúc 2026-09-26 chiều, giờ VN:

- **Phiên bản: 1.16.** Chủ báo cổng phiên bản trước và sau deploy đều ĐẠT. AI kiểm: `node scripts/kiem-phien-ban.mjs --sau-deploy` → "ĐẠT: production đang chạy đúng bản 1.16."; `GET /api/auth/config` trả `"version":"1.16"`, bảo trì `on:false`.
- **Mã trên `main` / GitHub:** `origin/main` = 260b92b (nhánh `bang-tin`, đã gộp `main` bản 1.15 vào nhánh trước khi gộp ngược; 909 test, e2e 21/21 lúc phát hành).
- **Worker:** `wrangler deployments list` → bản mới nhất **ce51b35f-2c3e-4845-9562-5eca7021ed7a**, tạo 2026-09-26T10:03:00Z. Bản ngay trước: 7edc1093-c19c-457c-a55c-e02170640096 (1.15). **KHÔNG dùng `wrangler rollback` về bản đó**: lần deploy này mang migration Durable Object (tag `v1`, `new_sqlite_classes`), là cửa một chiều mềm; cách lùi ở mục "Bảng tin (thông báo tức thì, ADR-0022) — ĐÃ PHÁT HÀNH bản 1.16" (Điểm lùi) bên dưới.
- **Migration D1:** không có (chủ báo "Migration đã áp: không có"). Migration Durable Object đi cùng `wrangler deploy`; chưa kiểm được bằng lệnh chỉ đọc.
- **Kiểm dữ liệu:** chủ báo `audit-invariants --db remote` ĐẠT; AI chạy lại: "Mọi bất biến đạt (D1 remote)."
- **AI kiểm công khai (không đăng nhập):** `GET /api/bang-tin` → 401, và `GET` kèm `Upgrade: websocket` → 401 (điểm cuối có mặt, cổng đăng nhập canh trước); `Content-Security-Policy` của `/orders` có `connect-src 'self' wss://booking.tourdao.vn https://challenges.cloudflare.com`.
- **Chưa kiểm:** kết nối Bảng tin THẬT trên production (cần đăng nhập): mở hai tài khoản thật, một bên bấm "Nhận", bên kia phải tự đổi trong vài giây; iPhone thật (Task 13: khoá màn hình ≥ 1 phút rồi mở lại); trình đọc màn hình; Durable Object thật dưới tải; gói/chi phí Cloudflare. Việc còn treo và các câu chờ chủ: `docs/superpowers/plans/2026-09-25-bang-tin-de-xuat-luat.md`.

## TRẠNG THÁI TRIỂN KHAI (cũ) — Phiên bản 1.15: Đối tác và Thực tập xem danh mục chỉ-đọc (ADR-0028) ĐÃ LÊN PRODUCTION (2026-09-26 14:30 giờ VN, chủ dự án tự chạy `npm run day-len -- mo-danh-muc-doi-tac` rồi `npm run trien-khai`)

AI kiểm lại bằng lệnh chỉ đọc lúc 2026-09-26 chiều, giờ VN:

- **Phiên bản: 1.15.** `node scripts/kiem-phien-ban.mjs --sau-deploy` → "ĐẠT: production đang chạy đúng bản 1.15."; `GET /api/auth/config` trả `"version":"1.15"`, bảo trì `on:false`. `GET /api/catalog` chưa đăng nhập → 401 (danh mục vẫn đóng với người ngoài).
- **Mã trên `main` / GitHub:** `origin/main` = 7f1654d (nhánh `mo-danh-muc-doi-tac`, 3 commit từ 1c37641).
- **Worker:** `wrangler deployments list` → bản mới nhất **7edc1093-c19c-457c-a55c-e02170640096**, tạo 2026-09-26T07:30:22Z. Mốc lùi (bản ngay trước): **16742d55-e256-48c5-93f1-532c698d40fa** (bản 1.14). Trước nữa: 6ebf4e78 (1.13).
- **Migration:** "No migrations to apply" (lần này không có migration).
- **Kiểm dữ liệu:** `node scripts/audit-invariants.mjs --db remote` → "Mọi bất biến đạt (D1 remote)".
- **Kiểm trước khi gộp:** `npm test` 817/817, `tsc` 0, `test:e2e` 20/20; Chrome `doi-tac-lap-don-smoke.mjs` 6/6 (Đối tác chọn dịch vụ, ô giá/giảm giá khoá, lưu đơn; Bán hàng không bị khoá; axe 0); người kiểm độc lập (chỉ đọc) ĐẠT sau 2 vòng (vòng 1 bắt thiếu tệp ADR-0028). Bằng chứng: `docs/evidence/2026-09-26-mo-danh-muc-doi-tac/`.
- **Chưa kiểm:** trên iPhone thật. **Có từ trước, chưa sửa:** trang chi tiết đơn của Đối tác gọi `GET /api/dispatch/handlers` → 403 (cổng `office`) nên khối người phụ trách hiện "Chưa tải được người phụ trách."; dòng "tạm chưa được giảm giá" xuống 3 hàng ở khổ máy tính.

## TRẠNG THÁI TRIỂN KHAI (cũ) — Phiên bản 1.14: vá 3 phát hiện kiểm toán HIGH (DK-T3-01, DK-T3-02, DK-T4-02; ADR-0027) ĐÃ LÊN PRODUCTION (2026-09-26 12:20 giờ VN, chủ dự án tự chạy `npm run day-len -- va-3-loi-kiem-toan` rồi `npm run trien-khai`)

AI kiểm lại bằng lệnh chỉ đọc lúc 2026-09-26 trưa, giờ VN:

- **Phiên bản: 1.14.** `node scripts/kiem-phien-ban.mjs --sau-deploy` → "ĐẠT: production đang chạy đúng bản 1.14."; `GET /api/auth/config` trả `"version":"1.14"`, bảo trì `on:false`.
- **Mã trên `main` / GitHub:** `origin/main` = 0aebb92 (nhánh `va-3-loi-kiem-toan`, 12 commit từ 823c1b1). Lần `trien-khai` đầu KHÔNG phát hành (kiểm lúc đó production vẫn 1.13, không có deployment mới, không rõ dừng ở bước nào — AI không thấy output); lần chạy thứ hai phát hành.
- **Worker:** `wrangler deployments list` → bản mới nhất **16742d55-e256-48c5-93f1-532c698d40fa**, tạo 2026-09-26T05:20:57Z. Mốc lùi (bản ngay trước): **6ebf4e78-748e-4b4b-81a8-d3a96d9014e4** (2026-09-25T12:45Z — bản 1.13). Trước nữa: b6466b25 (2026-09-25T11:23Z).
- **Migration:** `wrangler d1 migrations list tourdao-sales-db --remote` → "No migrations to apply" (lần này không có migration).
- **Kiểm dữ liệu:** `node scripts/audit-invariants.mjs --db remote` → "Mọi bất biến đạt (D1 remote)", không cảnh báo.
- **Kiểm trước khi gộp:** `npm test` 817/817, `tsc` 0, `test:e2e` 20/20; Chrome `va3-smoke` 8/8 và các kịch bản hồi quy (a2-smoke ×3, dot-a, dot-c, v1-nguoi-phu-trach, v1-xac-nhan-png, trang-chu-smoke); người kiểm độc lập (chỉ đọc) ĐẠT sau 2 vòng. Nhật ký: `docs/superpowers/plans/2026-09-26-va-3-loi-kiem-toan-nhat-ky.md`; bằng chứng: `docs/evidence/2026-09-26-va-3-loi-kiem-toan/`. `docs/quyen-hoan.json` mục `phat_hien` nay rỗng.
- **Chưa kiểm:** trên iPhone thật ở production (hộp hỏi lại khi HDV huỷ, dịch vụ nhập tay cũ chỉ xem). Đơn Đối tác đã xác nhận trước bản vá chưa được rà lại.
- **Mục trạng thái này từng đứng yên ở 1.6 trong khi production đã lên 1.7…1.13** (DK-T1-01; các nhánh ghi trạng thái 1.7/1.10/1.12 chưa gộp). Mục dưới đây là lịch sử, không phản ánh các bản 1.7–1.13.
- **Hạn tiếp theo trong `docs/quyen-hoan.json`:** 17 mục hoãn quyền hết hạn **2026-10-15** (ADR-0019 / GĐ2) — quá hạn `npm test` đỏ.

## TRẠNG THÁI TRIỂN KHAI (cũ) — Phiên bản 1.6: trang Đăng nhập theo bản thiết kế Claude Design + đổi tên app "Island Booking System" ĐÃ LÊN PRODUCTION (2026-09-24 19:06 giờ VN, chủ dự án tự chạy `npm run day-len -- worktree-dang-nhap-v2` rồi `npm run trien-khai`)

AI kiểm lại bằng lệnh chỉ đọc lúc 2026-09-24 tối, giờ VN:

- **Phiên bản: 1.6.** `node scripts/kiem-phien-ban.mjs --sau-deploy` → "ĐẠT: production đang chạy đúng bản 1.6." (thoát 0); `GET /api/auth/config` trả `"version":"1.6"`; `GET /login` có `<h1>Tour Đảo Booking</h1>`, `#pin-count`, nút Face ID `aria-label="Đăng nhập bằng Face ID / vân tay"`, "Hỗ trợ kỹ thuật"; `GET /manifest.webmanifest` → `name` "Island Booking System", `short_name` "Island Booking".
- **Mã trên `main` / GitHub:** bản 1.6 = c305994 (nhánh `worktree-dang-nhap-v2`); sau đó `origin/main` = 55ee6bf (chỉ sửa một dòng `docs/CHANGE-GUIDE.md`, không đổi mã chạy — lần `trien-khai` thứ hai chủ dừng ở cổng phiên bản bằng `k`, đúng: không có gì để deploy).
- **Worker:** `wrangler deployments list` → bản mới nhất **26e05e67-515c-4354-92ae-03ad23a69ccc**, tạo 2026-09-24T12:06:55Z. Mốc lùi (bản ngay trước): **22f29c8d-d7d9-431f-8601-c585d7e414d8** (2026-09-24T08:18Z — bản 1.5, chưa từng được ghi ở mục này). Trước nữa: 7ce5b2f1 (bản 1.4).
- **Migration:** `wrangler d1 migrations list tourdao-sales-db --remote` → "No migrations to apply" (lần này không có migration mới).
- **Kiểm dữ liệu:** `node scripts/audit-invariants.mjs --db remote` → "Mọi bất biến đạt (D1 remote)".
- **Kiểm trước khi gộp:** `npm test` 656/656, `tsc` 0, `test:e2e` 18/18; kịch bản Chrome `dang-nhap-v2` 5/5, `v1-dang-nhap` 15/15, `passkey-smoke`, `v1-bao-tri`, `trang-chu-smoke`, `dot-c-smoke`, `help-smoke` đạt; người kiểm độc lập (chỉ đọc) kết luận ĐẠT, tự chạy lại. Bằng chứng: `docs/evidence/2026-09-24-dang-nhap-v2/`.
- **Chế độ bảo trì vẫn BẬT** tới 2026-09-26T04:15Z (11:15 giờ VN ngày 26/9); `trien-khai` không đụng tới.
- **Chưa kiểm:** trang Đăng nhập mới và Face ID trên iPhone thật ở production; app đã cài trên iPhone giữ tên cũ dưới biểu tượng tới khi cài lại. Kết quả in ra của lần `trien-khai` deploy 1.6 AI không thấy — các kiểm chỉ đọc ở trên làm lại sau.
- **Chờ chủ:** ghi quyết định đổi tên app vào đặc tả (`docs/SYSTEM-DESIGN.md` §16 đã ghi lệch); `web/CLAUDE.md` còn nhắc "cột thương hiệu" (tệp luật — AI chỉ đề xuất).

## TRẠNG THÁI TRIỂN KHAI (cũ) — Phiên bản 1.4: trang Trợ giúp + nhật ký thay đổi ĐÃ LÊN PRODUCTION (2026-09-24 08:27 giờ VN, chủ dự án tự chạy `npm run day-len -- worktree-changelog-tro-giup` rồi `npm run trien-khai`)

AI kiểm lại bằng lệnh chỉ đọc lúc 2026-09-24, khoảng 08:35 giờ VN:

- **Phiên bản: 1.4.** `node scripts/kiem-phien-ban.mjs --sau-deploy` → "ĐẠT: production đang chạy đúng bản 1.4." (thoát 0); `GET /api/auth/config` trả `"version":"1.4"`; `GET /help` → 200.
- **Mã trên `main` / GitHub:** `origin/main` = d00f8d4 (gộp nhánh `worktree-changelog-tro-giup`, đã chứa Đợt D + sửa Đối tác).
- **Worker:** `wrangler deployments list` → bản mới nhất **7ce5b2f1-c3a0-46af-9282-a26daca31114**, tạo 2026-09-24T01:27:05Z. Mốc lùi (bản ngay trước): **feed0f32-d579-4fe5-93ef-654932b72c4d** (2026-09-23T23:48Z). Trước nữa: ad71111d (2026-09-23T15:42Z) — hai lần deploy Đợt D/sửa Đối tác này chưa từng được ghi ở đây.
- **Migration:** `wrangler d1 migrations list tourdao-sales-db --remote` → "No migrations to apply" (lần này không có migration mới).
- **Kiểm dữ liệu:** `node scripts/audit-invariants.mjs --db remote` → "Mọi bất biến đạt (D1 remote)", thoát 0.
- **Lần chạy `trien-khai` đầu tiên dừng ở `npm test`**, không ghi gì lên remote: test đo thời gian `guard-remote: lệnh dị dạng không làm hook quá giờ` (`src/claude-guard.test.ts:162`) chạy 2003 ms > ngưỡng 1500 ms khi máy bận (tải trung bình ≈ 7,9). Chạy lại thì qua. Nợ: test này chập chờn khi máy bận; nới ngưỡng = nới kiểm của hàng rào → chủ quyết.
- **Chế độ bảo trì vẫn BẬT** tới 2026-09-24T06:59Z (13:59 giờ VN); `trien-khai` không đụng tới.
- **Chưa kiểm:** trang Trợ giúp, chấm đỏ, menu dọc trên iPhone/iPad thật ở production.

## TRẠNG THÁI TRIỂN KHAI (cũ) — Đăng nhập bằng Face ID (ADR-0016 lát 1) ĐÃ LÊN PRODUCTION (2026-09-23 19:48 giờ VN, chủ dự án tự chạy `npm run trien-khai`)

Chủ chạy lệnh ở ứng dụng Terminal. Khối tóm tắt lệnh in ra không hiện trên màn hình của chủ, nên các dòng dưới đây do AI **kiểm lại bằng lệnh chỉ đọc** lúc 2026-09-23, khoảng 20:00 giờ VN.

- **Mã trên `main` / GitHub:** `origin/main` = 854187f (Face ID + hai lệnh `day-len`/`trien-khai`), đẩy bằng `npm run day-len`.
- **Migration:** `wrangler d1 migrations list tourdao-sales-db --remote` báo "No migrations to apply", tức `0023_auth_passkey.sql` đã áp.
- **Worker:** `wrangler deployments list` cho bản mới nhất là **e86521ba-9d8d-43ef-acf5-a95df037cd6f**, tạo 2026-09-23T12:48:33Z. Bản ngay trước (mốc lùi): **0dbc79f0-8cdb-4955-b46f-6c38de598355**.
- **Kiểm dữ liệu:** `node scripts/audit-invariants.mjs --db remote` cho kết quả "Mọi bất biến đạt (D1 remote)", 17 mục, gồm R-AUT-1.
- **e2e trước khi deploy:** 16/17. Kịch bản `catalog` đỏ vì giá TTB03 trên Google Sheet đã đổi thành 1.300.000; chủ chọn tiếp tục. Test đó cần sửa số kỳ vọng.
- **GET công khai:**
  - `GET /api/auth/config` trả `passkey: true`;
  - `/login` trả 200 và có nút `#passkey-login` (ẩn sẵn, chỉ hiện trên máy hỗ trợ).
- **Chế độ bảo trì đang BẬT:** `GET /api/auth/config` trả `maintenance.on = true`, hết hạn 2026-09-24T06:59Z (13:59 giờ VN). Việc bật do chủ làm, không do lệnh triển khai. Lệnh `trien-khai` không đụng tới chế độ bảo trì.
- **Điểm khôi phục Time Travel:** lệnh đã in nhưng chủ không thấy. Lấy lại bằng `wrangler d1 time-travel info tourdao-sales-db --timestamp=2026-09-23T12:45:00Z` (chỉ đọc).
- **Lỗi hiển thị của `npm run trien-khai` (cần điều tra):** sau câu hỏi e2e, chủ không thấy thêm dòng nào, nhưng lệnh vẫn chạy hết (áp migration, deploy, kiểm dữ liệu). Nghi vấn: bộ e2e chạy `wrangler dev` với stdin kế thừa, nên để terminal ở trạng thái lạ. Chưa kiểm. Tạm thời, sau khi chạy luôn kiểm lại bằng các lệnh chỉ đọc ở trên.
- **Chưa kiểm:** đăng nhập bằng Face ID trên iPhone thật ở production. Đây là việc của chủ, khi bảo trì tắt hoặc với SĐT được phép.

### Lịch sử: CHỜ TRIỂN KHAI (trước 2026-09-23 19:48)

**(Lúc viết đoạn này:) CHƯA merge vào `main`, CHƯA triển khai.** Đang ở nhánh thi công (`worktree-thi-cong-passkey`), migration `migrations/0023_auth_passkey.sql` (chỉ THÊM bảng `aut_passkey`) + mã module `auth`/`accounts` (10 route mới, xem `docs/SYSTEM-DESIGN.md` §7) + giao diện (`web/passkey.ts`, `web/login.ts`, `web/account.ts`, `web/staff.ts`). Đặc tả: `docs/superpowers/specs/2026-09-23-passkey-design.md`; kế hoạch: `docs/superpowers/plans/2026-09-23-passkey.md`. Đối chiếu 2026-09-23 (chỉ đọc, `wrangler d1 migrations list tourdao-sales-db --remote`): `0023_auth_passkey.sql` là migration DUY NHẤT chưa áp — mọi migration khác (`0015`…`0022`, KHÔNG có `0019`) đều đã lên production.

- **"8b" (ngưng tài khoản thì gỡ Face ID) ĐÃ LÀM trên nhánh này (2026-09-23, chủ chọn A-4 phương án 1: gỡ trong CÙNG lô ghi).** `PATCH /api/staff/:id` với `active: false` gỡ mọi Face ID của tài khoản bị ngưng trong CÙNG `db.batch()` với câu ngưng: ba câu nối CUỐI batch — gỡ CÓ ĐIỀU KIỆN (chỉ khi tài khoản đang ngưng, đọc qua view `v_stf_staff_label`; câu chốt "còn quản trị viên khác" thua thì không gỡ gì), đẩy `credentials_changed_at` (thu hồi phiên cũ), nhật ký `passkey_removed` "gỡ khi ngưng tài khoản". Kích hoạt lại tài khoản KHÔNG làm Face ID cũ sống lại (e2e `passkey.mjs` bước 13 khẳng định). Bất biến `R-AUT-1` ("không có Face ID còn hiệu lực của tài khoản đã ngưng") vì thế luôn giữ trên đường API; sau khi triển khai, `audit-invariants --db remote` phải XANH HOÀN TOÀN, kể cả `R-AUT-1` — đỏ là lỗi thật, không có ngoại lệ. **Vẫn CHƯA triển khai:** 8b cần kiểm độc lập và gộp cùng nhánh này trước khi đi runbook `0023` bên dưới.
- **Lát 2 (đăng nhập bằng Google) CHƯA lập kế hoạch:** mô phỏng chuyển hướng qua tên miền khác ở lát 0 chưa có kết quả (`docs/evidence/2026-09-23-passkey/ket-luan-lat-0.md` mục "Mô phỏng Google") — phải thử lại trước khi lập kế hoạch lát 2.
- **Trạng thái kiểm tại nhánh (2026-09-23, Task 12 — CHƯA có người kiểm độc lập cho toàn bộ nhánh):** `npm test` 536/536 (thêm 4 test đỏ→xanh cho bất biến `R-AUT-1` ở `src/audit-invariants.test.ts`), `npm run typecheck` 0 lỗi. Việc lớn (CLAUDE.md §3, chạm dữ liệu/quyền/triển khai) — không tự báo "đạt", chờ subagent `nguoi-kiem-doc-lap` (kịch bản: `npm test`, `npm run typecheck`, `npm run test:e2e -- passkey platform admin turnstile maintenance`, đối chiếu tiêu chí đặc tả §4, và thử sửa cố ý một kiểm để xác nhận đỏ).

## CHỜ TRIỂN KHAI — ADR-0014 Phase A (tài khoản Đối tác/Super Admin, đóng D-01/D-02, điều 8)
**Ghi chú cập nhật (2026-09-22, phiên điều phối thiết kế giao diện — chỉ xác nhận qua lệnh chỉ đọc, KHÔNG xác minh nội dung Phase A):** dòng "CHƯA merge vào `main`" NGAY DƯỚI đây đã LỖI THỜI — `origin/main` hiện đã ở sau một merge PR (`kiem-toan-doi-tac`, #15) và `wrangler d1 migrations list --remote` báo "No migrations to apply" (tức `0020` đã áp production). KHÔNG rõ Phase A đã qua kiểm độc lập theo đúng quy trình hay chưa, và KHÔNG rõ chủ dự án đã tự chạy lệnh gán `SUPER_ADMIN` ở dưới chưa — người phụ trách việc ADR-0014 cần tự xác nhận lại, đoạn dưới đây giữ nguyên chưa sửa vì không thuộc phạm vi phiên này.

**(Đoạn gốc, có thể đã lỗi thời — xem ghi chú trên) CHƯA triển khai, CHƯA merge vào `main`.** Đang ở nhánh `kiem-toan-doi-tac`, migration `0020_partner_super_admin_permission_types.sql` (chỉ `INSERT` hai dòng `stf_permission_type`, không đổi schema). Kế hoạch: `docs/superpowers/plans/2026-09-22-adr-0014-phase-a-nen-tang-quyen.md`; quyết định: `docs/adr/ADR-0014-tai-khoan-doi-tac-super-admin-va-sua-sau-xac-nhan.md` (accepted) điều 1–3, 7, 8. **Đây chỉ là Phase A** (nền tảng quyền) — Phase B (hướng dẫn viên sửa/huỷ đơn), Phase C (CTV chọn người phụ trách, "xin nhận/duyệt"), Phase D (chấm đếm) CHƯA thi công; **chưa cấp tài khoản `PARTNER` thật nào** cho tới khi ít nhất Phase A đã qua kiểm độc lập VÀ merge lên `main`.
- **Việc của chủ dự án SAU KHI migration `0020` áp remote** (một lần, chủ tự chạy — không phải AI, `CLAUDE.md` §8): gán vai `SUPER_ADMIN` cho tài khoản của chủ (SĐT không gieo trong migration, theo bài học F-12):
  ```
  npx wrangler d1 execute tourdao-sales-db --remote --command "INSERT INTO stf_permission (id, staff_id, permission_type_code, valid_from_at, created_at, updated_at) SELECT lower(hex(randomblob(16))), s.id, 'SUPER_ADMIN', datetime('now'), datetime('now'), datetime('now') FROM staff s WHERE s.phone = '0989929373' AND NOT EXISTS (SELECT 1 FROM stf_permission p WHERE p.staff_id = s.id AND p.permission_type_code = 'SUPER_ADMIN' AND p.valid_to_at IS NULL)"
  ```
  Kiểm sau (chỉ đọc): `npx wrangler d1 execute tourdao-sales-db --remote --command "SELECT count(*) AS n FROM stf_permission WHERE permission_type_code = 'SUPER_ADMIN' AND valid_to_at IS NULL"` → `n = 1`.
- **Trạng thái kiểm tại nhánh (2026-09-22, phiên soạn kiêm thi công — CHƯA có người kiểm độc lập):** `npm test` 451/451, `npm run typecheck` 0 lỗi, `npm run test:e2e` 16/16 kèm `audit-invariants --strict` xanh. Việc lớn (CLAUDE.md §3) — không tự báo "đạt", chờ subagent kiểm độc lập chỉ đọc.

## TRẠNG THÁI TRIỂN KHAI — Trang chủ mới (`/home`, trang 12/12) ĐÃ LÊN PRODUCTION (2026-09-23, chủ dự án tự chạy lệnh) — ⚠️ CHƯA `git push`

**Mã:** `main` @ `4e7fcfd` (gộp fast-forward từ nhánh `worktree-trang-chu-moi`, không xung đột). Commit này bao gồm CẢ `f4d9cbd` (sửa `CLAUDE.md` §3: khi hỏi chủ chỉ dừng phần việc phụ thuộc câu trả lời) đã gộp trước đó.
**Worker mới:** version `5c582a74-ac7e-480a-99cb-0d4fd24f5ad6` (tạo 2026-09-23T02:38:47Z). **Version trước (để lùi nếu cần):** `65f96d96-8a51-44c0-a9e4-1209995aedcf` (bản 11/12 trang).

**⚠️ VIỆC CÒN THIẾU NGAY:** `origin/main` vẫn ở `3b5fc5b` — **mã đang chạy production CHƯA được đẩy lên GitHub**. Chủ dự án cần chạy `git push origin main` ở checkout gốc. Cho tới lúc đó, bản production chỉ tồn tại trên máy chủ dự án + Cloudflare, không có bản sao trên GitHub.

**Phạm vi:** trang mới `/home` (3 ô số liệu toàn công ty: còn thiếu tiền / đơn nháp chưa xác nhận / chưa có người phụ trách; danh sách "Chuyến đón hôm nay"; doanh thu tuần của riêng người đăng nhập). Route API mới `GET /api/orders/dashboard` (`access: "office"`) — **KHÔNG** đụng `GET /api/orders` hay `listOrders()`. Thêm 1 mục điều hướng "Trang chủ" + 1 icon. Quyết định chủ dự án ghi ở `docs/superpowers/specs/2026-09-23-trang-chu-moi-quyet-dinh.md`; nhật ký thi công + 4 bài học ở `docs/superpowers/plans/2026-09-22-thiet-ke-lai-giao-dien-thi-cong-nhat-ky.md` (mục cuối).

**Không có migration nào áp lần này** (`migrations list --remote` báo "No migrations to apply" cả trước lẫn sau — chỉ đổi mã, không đổi schema). Điểm khôi phục Time Travel ghi TRƯỚC deploy (không cần dùng): `00000204-00000000-000050ef-3f1630d6138c928f7eb89f4aa14f95e0`.

**Cổng trước khi deploy:** `npm test` 502/502, `npm run typecheck` 0 lỗi, `npm run test:e2e` 16/16 + `audit-invariants --strict` đạt, kịch bản Chrome `trang-chu-smoke.mjs` 12/12 thoát mã 0 (có bằng chứng P16 cho 2 lỗi chính). Ba task đều có kiểm độc lập riêng + một lượt kiểm gộp toàn cục; 4 lỗi hành vi thật đã tìm và sửa trước khi deploy.

**Kiểm SAU deploy (chỉ đọc, đã chạy 2026-09-23):** `GET /home` → 200; `GET /api/orders/dashboard` chưa đăng nhập → 401 (đúng, route cần quyền văn phòng); `GET /api/company` → 200; `node scripts/audit-invariants.mjs --db remote` → **mọi bất biến đạt** (16 kiểm). Chế độ bảo trì vẫn BẬT (dự kiến hết 2026-09-24T06:59Z) — deploy trong cửa sổ bảo trì, không ảnh hưởng người dùng thật.

**Chưa kiểm:** chưa ai mở `/home` bằng tài khoản thật trên production; chưa xem trên iPhone thật; chưa có chữ ký duyệt thị giác của chủ dự án.

## TRẠNG THÁI TRIỂN KHAI — Thiết kế lại giao diện, 11/12 trang (Bước 1 + Bước 2 Đợt A/B/C) ĐÃ LÊN PRODUCTION (2026-09-22, chủ dự án tự chạy lệnh; deploy trong lúc CHẾ ĐỘ BẢO TRÌ đang bật có chủ đích — không ảnh hưởng người dùng thật)

**Mã:** `main` @ `40026a7` (gộp fast-forward từ nhánh `thiet-ke-lai-giao-dien`, không có xung đột — `main` là tổ tiên trực tiếp của nhánh này). **Worker mới:** version `65f96d96-8a51-44c0-a9e4-1209995aedcf` (tạo 2026-09-22T17:23:06Z). **Worker/version trước (để lùi về nếu cần):** `b6907583-ab65-45a5-a010-bb46c728d6b6` (2026-09-22T14:13:40Z — bản này đã có sẵn việc ADR-0014 Phase A, xem ghi chú ở mục trên).

**Phạm vi:** 11/12 trang đã restyle theo `docs/superpowers/specs/2026-09-22-thiet-ke-lai-giao-dien-design.md` — Đơn hàng, Nhân viên, Dịch vụ & giá, Địa điểm, Hồ sơ, Nhật ký, Chi tiết đơn, Lập đơn, Đăng nhập, Tôi, Góp ý. **Chưa gồm:** Trang chủ mới (`/home`) — **cập nhật 2026-09-23:** đã THI CÔNG XONG trên nhánh `worktree-trang-chu-moi` (route riêng `GET /api/orders/dashboard`; **KHÔNG** đụng đến `GET /api/orders` hay cách `listOrders()` sắp xếp — API cũ giữ nguyên hành vi đang chạy production), đã qua một lượt kiểm gộp toàn cục + sửa hết các mục Important; **CHƯA gộp vào `main`, CHƯA deploy**. Chi tiết thi công/kiểm độc lập từng đợt: `docs/superpowers/plans/2026-09-22-thiet-ke-lai-giao-dien-thi-cong-nhat-ky.md`.

**Không có migration nào áp lần này** (`wrangler d1 migrations list --remote` báo "No migrations to apply" cả trước lẫn sau deploy — việc này chỉ đổi giao diện/API đọc, không đổi schema). Điểm khôi phục Time Travel ghi TRƯỚC khi deploy (không cần dùng vì không đổi dữ liệu): `000001d5-00000000-000050ee-94b7c5fc2a8dfd393a2a57ffbf65f937`.

**Cổng trước khi deploy (chỉ đọc, AI chạy):** `npm test` 490/490, `npm run typecheck` 0 lỗi (trên đúng cây mã sẽ deploy, kiểm trong worktree trước khi chủ gộp — cây giống hệt sau fast-forward); `audit-invariants --db remote` mọi bất biến đạt.

**Sau triển khai (chỉ đọc, AI xác nhận):** cả 11 trang (`/`, `/login`, `/order`, `/order-form`, `/staff`, `/catalog`, `/locations`, `/parties`, `/audit`, `/account`, `/feedback`) → 200; `/sw.js` `cache-control: no-store`; `/app.css` có token mới của bản thiết kế (`--w-main: 1200px`, `--h-order-skeleton: 180px` — xác nhận đúng bản mới đang chạy, không phải bản cache cũ); `GET /api/auth/config` xác nhận bảo trì vẫn bật đúng ý chủ (`endsAt` không đổi); `audit-invariants --db remote` chạy lại sau deploy vẫn mọi bất biến đạt.

**Chưa kiểm:** thử tay trên điện thoại thật (chủ dự án tự làm khi tiện, dùng số điện thoại được phép vào lúc bảo trì); ảnh bằng chứng Chrome mới nhất của Đợt C/B chưa đối chiếu lại với production (chỉ đối chiếu lúc thi công, trên môi trường tạm).

## Lần phát hành kế tiếp: Đợt D — khung điều hướng dọc + Trang chủ mặc định (ADR-0015)

**Thêm 2026-09-23 (Task 6, F-5):** ADR-0015 mục "Hệ quả" (dòng 48) đã ghi "Người dùng thấy trang khác khi mở app.
Cần báo trước cho nhân viên; nên deploy trong cửa sổ bảo trì." nhưng chưa có chỗ nào biến việc đó thành một BƯỚC
PHẢI LÀM trong runbook. Chưa merge vào `main`, chưa deploy (nhánh `worktree-trang-chu-moi`) — mục này CHỈ ghi thêm
bước còn thiếu, không phải toàn bộ runbook (đi theo trình tự chung của `CLAUDE.md` §8: cổng chỉ-đọc → điểm khôi
phục Time Travel → test + typecheck + e2e xanh → `wrangler deploy` ngay → `audit-invariants --db remote` → ghi
trạng thái).

**Bước bắt buộc, đặt TRƯỚC `wrangler deploy`:**
0. **Báo trước cho nhân viên** rằng giao diện sẽ đổi hẳn dáng (thanh điều hướng ngang → thanh bên dọc ở máy tính,
   Trang chủ thay vì Đơn hàng là trang mở ra đầu tiên khi mở app) TRƯỚC khi deploy, và **cân nhắc deploy trong cửa
   sổ bảo trì** (như hai lần deploy giao diện trước đó). Lý do: service worker cập nhật ngầm (stale-while-
   revalidate), nên lần mở app ĐẦU TIÊN sau deploy trên một máy có thể vẫn thấy bản khung cũ trong vài giây — báo
   trước để nhân viên không hoang mang tưởng app lỗi.

## TRẠNG THÁI TRIỂN KHAI — N2 lát 1 (người đặt trên đơn: `0018_orders_booker_party` + mã) ĐÃ LÊN PRODUCTION (2026-09-22, chủ dự án tự chạy lệnh ghi)
Theo runbook "Lần phát hành kế tiếp: `0018`" bên dưới. **Mã:** `main` @ `da64558` (PR #9; cây giống hệt `fd3ad50` đã kiểm). **Worker mới:** `3245256e-68df-457f-8555-ecd57a4963f4` (tạo 2026-09-22T02:25:09Z). **Worker trước (để lùi về, an toàn — mục C):** `3e648e49-b2dc-4a06-827d-f46555f03383`. Quyết định: ADR-0011; đặc tả `docs/superpowers/specs/2026-09-21-n2-lat-1-khach-tren-don.md` (§13 các chỗ lệch có chủ ý). B5 `staff_party_required` nay lấy số `0019`.
- **Cổng trước khi áp (chỉ đọc, AI chạy):** `migrations list --remote` → chỉ `0018_orders_booker_party` chờ; `audit-invariants --db remote` mọi bất biến đạt; điểm khôi phục Time Travel `00000168-00000000-000050ed-d33ebdc1d16b4404fceecb1d115332b2`; trên `main` @ `da64558`: `npm test` 443/443 (có thêm test của bộ tiêu chuẩn), `typecheck` 0 lỗi; e2e 16/16 + audit `--strict` xanh và Chrome (a2-smoke-form 21/21, a2-smoke-order 10/10, a2-smoke-sheet 13/13, v1-nguoi-phu-trach 12/12) chạy trên cây giống hệt. Không chạy truy vấn đếm trạng thái đơn (`CLAUDE.md` §8 cấm AI `d1 execute` remote).
- **Áp + deploy (chủ dự án tự chạy từ checkout gốc `main`):** `CI=1 npm run db:migrate:remote` rồi ngay sau đó `CI=1 npx wrangler deploy`.
- **Sau triển khai (chỉ đọc, AI chạy):** `migrations list --remote` "No migrations to apply"; `deployments list` → `3245256e…` 100%; `audit-invariants --db remote` mọi bất biến đạt; `GET /order-form`, `/order`, `/login`, `/js/order-form.js` 200; `/sw.js` `cache-control: no-store`; `order-form.js` đang phục vụ có `booker-slot` + `/api/parties/lookup`, `order.js` có `change-booker` + `/booker`. **Chưa kiểm:** `GET /api/orders/:id` trả `bookerPartyId`/`bookerName` (cần đăng nhập), luồng thật trên iPhone, và chưa hỏi ý nhân viên bán hàng.
- **Việc sau triển khai:** nhắc nhân viên mở lại app (service worker lấy bản mới); đơn cũ để trống người đặt (lát 2 mới backfill).

## TRẠNG THÁI TRIỂN KHAI — `0017` (trigger bảo vệ trạng thái đơn + nhật ký chỉ-thêm) ĐÃ ÁP PRODUCTION (2026-09-21, theo lệnh của chủ dự án)
Theo runbook "Lần phát hành kế tiếp: `0017`" bên dưới. **Mã:** `main` @ `6853a26` (PR #5). **Worker không đổi** (không `wrangler deploy`: migration chỉ thêm trigger, mã không đổi).
- **Cổng trước khi áp (chỉ đọc):** `migrations list --remote` → chỉ `0017_order_status_audit_guards` chờ (xác nhận `0016_feedback` và `0016_maintenance` đều đã áp); `audit-invariants --db remote` mọi bất biến đạt; trạng thái đơn chỉ có giá trị hợp lệ (4 `draft`, 2 `confirmed`, 2 `cancelled`); điểm khôi phục Time Travel `00000139-00000000-000050ed-0ef23329799779e5fc739b1620fffa24`; `npm test` 408/408 + `typecheck` 0 lỗi trên commit áp (e2e 15/15 ở `fc92c21`, các commit sau chỉ sửa tài liệu).
- **Áp:** `CI=1 npm run db:migrate:remote` → `0017_order_status_audit_guards.sql` ✅.
- **Sau khi áp (chỉ đọc):** đủ ba trigger `audit_log_no_delete`, `audit_log_no_update`, `orders_status_transition`; `audit-invariants --db remote` mọi bất biến đạt; `migrations list --remote` "No migrations to apply"; `GET /login` 200. Chưa thử tay đơn thử (tuỳ chọn, chủ dự án quyết — mục B.2 của runbook).
- **Hoàn tác:** mục C của runbook (DROP TRIGGER + migration mới để dựng lại; phải ghi lệch vào đây).

## TRẠNG THÁI TRIỂN KHAI — cột "Đăng nhập gần nhất" + chế độ bảo trì (`0015` + `0016`) ĐÃ LÊN PRODUCTION (2026-09-21, theo lệnh của chủ dự án) — chế độ bảo trì đang TẮT
**ĐÃ LÊN PRODUCTION 2026-09-21 (theo lệnh của chủ dự án trong phiên).** Mã triển khai: commit `25d5874` của nhánh `worktree-che-do-bao-tri` (`main` = commit ghi trạng thái này sau khi push fast-forward). Worker **`c72dd98f-cc47-4a94-b57d-294ebc820465`** (`booking.tourdao.vn`, Cron `*/15`); migration `0015` + `0016` ĐÃ áp (✅✅). Điểm khôi phục Time Travel ghi TRƯỚC khi áp: bookmark `00000107-00000000-000050ed-88f6e3384de6d16e43401ed1941e5b5b` (không dùng — hai migration chỉ THÊM). Cổng trước: 388 test + typecheck 0 lỗi + e2e 14/14 & `audit-invariants` xanh + Chrome `v1-dang-nhap.mjs` 15 ✓ và `v1-bao-tri.mjs` 17 ✓; `migrations list --remote` báo đúng hai migration chờ. Kiểm sau deploy (chỉ đọc, không in SĐT): `mnt_setting` `enabled = 0`, `ends_at` NULL — chế độ bảo trì TẮT; cột `staff.last_login_at` có (0 dòng có mốc); `GET /api/auth/config` = `{"turnstileSiteKey":"…","maintenance":{"on":false,"endsAt":null}}` (Turnstile vẫn bật, secret giữ nguyên); `GET /api/maintenance` và `GET /api/auth/me` chưa đăng nhập → 401; `/sw.js` `no-store`; `/api/company` 200; 10 trang 200; `audit-invariants --db remote` xanh. KHÔNG bật chế độ bảo trì, KHÔNG đặt/đổi secret nào. **Chưa kiểm bằng tài khoản thật:** cột "Đăng nhập gần nhất" trống với mọi người cho tới khi họ đăng nhập lại; nút bật/tắt ở `/account` chưa bấm trên production (thao tác ghi). Runbook và đường thoát khẩn: mục "Lần phát hành 0015 + 0016 (chế độ bảo trì) — ĐÃ THỰC HIỆN 2026-09-21" và "Chế độ bảo trì — đường thoát khẩn" bên dưới.

## TRẠNG THÁI TRIỂN KHAI — bản v1.0 ĐÃ LÊN PRODUCTION (2026-09-21, theo lệnh của chủ dự án) — Turnstile ĐÃ BẬT (xem mục "Turnstile ĐÃ BẬT")
Đăng nhập Turnstile + thông tin công ty · người phụ trách · xác nhận đơn PNG. Mọi việc dưới đây làm theo runbook "Lần phát hành v1.0", NGOẠI TRỪ các bước Turnstile thật (chưa có widget/khoá) — mục B.1 (deploy MÃ trước, secret sau) được giữ nguyên.
- **Mã:** `main` @ `9594696`. **Worker:** `21cbaca5-8229-43b8-bab8-928036c9e871` tại `booking.tourdao.vn` (phiên bản ngay trước: `a625adc4-43df-4e67-ac8e-f619aa98732b`, lần phát hành 1). **D1:** đã áp `0013` + `0014` (trước đó tới `0012`).
- **Cổng đã chạy TRƯỚC khi áp (chỉ đọc):** `migrations list --remote` báo đúng hai migration chờ (`0013`, `0014`); điểm khôi phục Time Travel: `000000f8-00000000-000050ed-954f3f5eb124234ac4b645ef6335275a` (lệnh: `npx wrangler d1 time-travel restore tourdao-sales-db --bookmark=<điểm này>`); cổng `0014` (A.5): `mo_coi = 0`; dữ liệu trước: 8 đơn, 12 tài khoản, 15 dịch vụ, 13 hồ sơ. Trên `9594696`: `npm test` 363/363, `npm run typecheck` 0 lỗi, `npm run test:e2e` 13/13 + `audit-invariants --strict` (15 kiểm). Kịch bản Chrome KHÔNG chạy lại lúc deploy (đã chạy ở lúc thi công: `v1-dang-nhap` 15 ✓, `v1-xac-nhan-png` 11 ✓, `v1-nguoi-phu-trach` 12 ✓, `a2-smoke` 21/10/13).
- **Kết quả SAU deploy (chỉ đọc):** 8 đơn = 8 dòng HANDLE đang mở (B.2); `order_service` 15 dòng nguyên; email công ty đã có; `node scripts/audit-invariants.mjs --db remote` 15/15 đạt (gồm R-DSP-1/2a/2b/3); `GET /api/company` 200 đủ 5 trường; `GET /api/auth/config` = `{"turnstileSiteKey":null}` (Turnstile TẮT — đúng); CSP của `/login` có `https://challenges.cloudflare.com`; 10 trang 200; `/sw.js` `no-store`; `GET /api/dispatch/handlers` chưa đăng nhập 401.
- **Turnstile ĐÃ BẬT (2026-09-21, sau deploy mã):** chủ dự án chạy `wrangler secret put TURNSTILE_SITE_KEY` và `TURNSTILE_SECRET_KEY` (đọc từ `.dev.vars` bằng lệnh pipe; tên biến trong `.dev.vars` của chủ dự án đặt sai — `CLOUDFLARE_TURNSTILE_SITE_KEY`/`CLOUDFLARE_TURSTIEL_SECRET_KEY` — nên lệnh đổi tên khi pipe; hệ thống chặn Claude đọc giá trị `.dev.vars`). Claude kiểm SAU đó, không cần đăng nhập: `GET /api/auth/config` trả khoá site thật (`0x4AAA…`); đăng nhập không token → 403 `turnstile_failed`; token giả → 403 `turnstile_failed` (khoá bí mật HỢP LỆ: Cloudflare từ chối token chứ không từ chối secret — secret sai sẽ ra 503 `turnstile_unavailable`); Chrome headless mở `https://booking.tourdao.vn/login`: widget dựng được (ô "Xác minh bạn là con người", nhãn tiếng Việt, không lỗi tên miền), nút Đăng nhập khoá tới khi có token; khối công ty + phiên bản hiện. Console: CSP chặn `https://static.cloudflareinsights.com/beacon.min.js` (Cloudflare Web Analytics tự chèn ở tên miền; vô hại — chỉ mở CSP nếu muốn dùng analytics). CHƯA kiểm: đăng nhập trọn vẹn bằng tài khoản thật qua widget thật (chủ dự án), iPhone/WebKit, log Worker sau khi nhân viên dùng (`wrangler tail`: `turnstile_failed` kèm `missing_token` hàng loạt = máy khách còn `login.js` cũ — đóng-mở app). Hoàn tác tức thì: `npx wrangler secret delete TURNSTILE_SECRET_KEY`.
- **CÒN MỞ:**
  1. ~~Bật Turnstile~~ — ĐÃ LÀM 2026-09-21 (xem mục "Turnstile ĐÃ BẬT" ở trên); còn: đăng nhập thử trọn vẹn bằng tài khoản thật và xem log.
  2. **Kiểm giao diện bằng tài khoản thật** (B.4, chỉ đọc): danh sách `/` mỗi thẻ có "Phụ trách: <tên>"; mở một đơn có khối "Người phụ trách"; "Xác nhận gửi khách" mở ảnh. `json_each` của `GET /api/dispatch/handlers` CHƯA từng chạy trên D1 production: thẻ KHÔNG có dòng và cũng không chip = lời gọi lỗi.
  3. Thử iPhone thật (canvas/chia sẻ/tải ảnh/WebKit); chữ ký thị giác v1.0 và A2 chưa ghi; quyết định 4(a)/(b)/(c) (mục "Ba quyết định cần chủ dự án").
- **Hoàn tác:** dữ liệu production cho thấy đã có tài khoản/hồ sơ tạo dưới mã N1 (12 tài khoản, 13 hồ sơ) ⇒ KHÔNG lùi Worker về `0b13b279-…`; đường lùi Worker an toàn duy nhất là về `a625adc4-…` (xem mục C của runbook v1.0 về những gì mất khi lùi).

## TRẠNG THÁI TRIỂN KHAI — lần phát hành 1 ĐÃ LÊN PRODUCTION (2026-09-21, theo lệnh của chủ dự án)
A1 + N1 (lần 1) + A2 đi cùng MỘT lần phát hành, đúng điều kiện ở mục "Điều kiện TRƯỚC khi triển khai". Không còn việc "triển khai lần 1" nào phải làm; các mục bên dưới giữ lại để tra cứu và cho lần 2.
- **Mã:** `main` @ `9b4ad33`. **Worker:** phiên bản `a625adc4-43df-4e67-ac8e-f619aa98732b` tại `booking.tourdao.vn` (phiên bản ngay trước đó: `0b13b279-b0c2-4032-8cb1-5a3c1c83b593`, 2026-09-19). **D1:** đã áp `0008…0012` (trước đó `0001…0007`); `migrations list --remote` báo "No migrations to apply".
- **Cổng đã chạy TRƯỚC khi áp:** D1 có 3 đơn, 10 tài khoản, 8 dòng tiền; cổng chỉ-đọc `full_name`/`created_at` (mục "Cổng bổ sung" §1) trả **0 dòng**; điểm khôi phục Time Travel đã ghi: `000000ca-00000000-000050ec-d2515812ba718f70d7ec57f18973c50a` (lệnh khôi phục: `npx wrangler d1 time-travel restore tourdao-sales-db --bookmark=<điểm này>`); trên `9b4ad33`: `npm test` 236/236, `npm run typecheck` mã thoát 0, `npm run test:e2e` 10/10 + `audit-invariants` xanh.
- **Kết quả SAU khi deploy (chỉ đọc):** `node scripts/audit-invariants.mjs --db remote` — mọi bất biến đạt (kể cả `PRAGMA foreign_key_check` chạy được trên remote); backfill: 8 địa điểm, 10 hồ sơ = 10 tài khoản (0 tài khoản thiếu `party_id`), 10 quyền đang hiệu lực (1 ADMIN), 3 đơn còn nguyên; `order_service` có 8 dòng vì `0008` chuyển MỖI dòng tiền cũ thành một dịch vụ "nhập tay" (đơn cũ vẫn hiển thị đúng); các trang `/`, `/order-form`, `/order`, `/parties`, `/locations`, `/staff`, `/catalog` trả 200; `/sw.js` là `no-store`; `/api/auth/me` chưa đăng nhập trả 401.
- **CHƯA làm / còn mở:**
  1. Bước "Thử tay" (mục Triển khai, bước 4) và §3 "gọi API thật" — cần đăng nhập ADMIN, việc của chủ dự án (kèm tạo một hồ sơ thử: đó là thao tác GHI, chỉ làm khi đã chắc không hoàn tác).
  2. **Cửa sổ đóng băng thao tác tài khoản/quyền/hồ sơ VẪN HIỆU LỰC** cho tới khi chủ dự án chắc không hoàn tác (mục "Hoàn tác"). Hoàn tác Worker về `0b13b279-…` chỉ an toàn nếu chưa có tài khoản/quyền/hồ sơ nào được tạo hay sửa dưới mã mới.
  3. Quyết định 4(a)/(b)/(c) chưa được chọn. Vì `0011` ĐÃ áp lên remote, phương án 4(a)(ii) (trigger) nay cần MỘT MIGRATION MỚI (không tái sinh `0011` được nữa); (i) và (iii) không đổi.
  4. Chữ ký duyệt thị giác A2 chưa được ghi vào `docs/evidence/2026-09-20-a2/README.md` (chủ dự án ra lệnh triển khai nhưng chưa ghi ngày/người ký/điểm cần sửa).
  5. ~~Gói Workers~~ — **ĐÃ GIẢI QUYẾT 2026-09-21:** chủ dự án xác nhận Cloudflare Worker đang ở gói **trả phí**. Đơn cỡ tối đa (`MAX_SERVICES` 20 × `MAX_LINES_PER_ORDER` 50) cần khoảng 78 câu D1 trong một request tạo và khoảng 83 khi sửa (đếm cả request; xem `docs/SYSTEM-DESIGN.md` §12) — nằm xa giới hạn của gói trả phí, không cần hạ hằng nào.

## Đã có sau N1 (lần phát hành 1)
- Migration `0009…0012` (chỉ thêm — mã cũ vẫn chạy): `v_ord_order_label`, `loc_*` (8 địa điểm), `pty_*` (hồ sơ, liên hệ, vai trò theo nơi, quan hệ), `stf_*` + `staff.party_id` + backfill hồ sơ/quyền cho tài khoản có sẵn.
- API: `/api/parties*`, `/api/locations*`, `PUT /api/staff/:id/permissions`; `POST /api/staff` nhận `permissions[]` (thay `role`).
- Quyền theo bản đồ ADR-0007 ở `src/shared/permissions.ts`; router có `access: "office"`. Tài khoản chỉ-FIELD bị chặn mọi route đơn/tiền/hồ sơ (màn hình "việc của tôi" của họ thuộc N2 — hiện họ đăng nhập được nhưng không có mục nào).
- Trang web: `/parties` (Hồ sơ), `/locations` (Địa điểm), `/staff` (chọn quyền thay vai trò). Vào được từ thanh điều hướng trên (máy tính) và từ mục liên kết của tab Tôi (điện thoại); chưa có thiết kế điện thoại riêng cho hai trang mới (thuộc A2/N2). Hai trang mới đã khai trong `PAGES` của `src/shared/sw-policy.ts` (service worker chỉ cache khung tĩnh, không bao giờ cache `/api`).
- Kiểm máy: `src/architecture.test.ts`, `docs/data-dictionary.json`, `scripts/audit-invariants.mjs` (xem `docs/ARCHITECTURE.md`).

## Đã có trong bản v1.0 (ĐÃ lên production 2026-09-21; lúc deploy mã Turnstile còn tắt, đã bật cùng ngày sau đó — xem mục "TRẠNG THÁI TRIỂN KHAI — bản v1.0" và "Turnstile ĐÃ BẬT" ở trên)
- Migration `0013_company_email` (chỉ dữ liệu: điền email công ty) và `0014_dispatch` (`dsp_*`, view `v_dsp_order_handler`, backfill người phụ trách = người lập cho mọi đơn hiện có). Cả hai chỉ THÊM — mã cũ vẫn chạy (không đọc `dsp_*`).
- Module `company` (`GET /api/company`, công khai, chỉ đọc); màn đăng nhập hiện khối thông tin công ty và dòng phiên bản (`src/shared/app-info.ts`).
- Cloudflare Turnstile ở đăng nhập: máy chủ (`src/modules/auth/turnstile.ts`, `GET /api/auth/config`, 403 `turnstile_failed` / 503 `turnstile_unavailable`, kiểm TRƯỚC bộ chống dò PIN), widget ở `web/login.ts` (`theme: "light"`; tự hỏi lại cấu hình khi `GET /api/auth/config` lỗi), CSP cho Cloudflare ở `public/_headers`. BẬT khi có `TURNSTILE_SECRET_KEY`, TẮT khi vắng.
- Module `dispatch`: người phụ trách đơn — `GET /api/dispatch/handlers`, `GET /api/dispatch/assignees`, `PUT /api/orders/:id/handler`; người phụ trách sửa được đơn (`ctx.isAssigned`), thao tác `dispatch.claim`; `audit-invariants` thêm R-DSP-1/2a/2b/3. Giao diện: mỗi thẻ ở danh sách đơn có dòng "Phụ trách: <tên>" (hoặc chip "Chưa có người phụ trách"); trang đơn có khối "Người phụ trách" + bảng chọn "Đổi người phụ trách" + nút "Nhận phụ trách" (`web/orders.ts`, `web/order.ts`, `web/handler-sheet.ts`; mô tả ở `docs/SYSTEM-DESIGN.md` §9).
- Xác nhận đơn dạng PNG: mô hình chữ thuần (`src/shared/order-confirmation.ts`), bộ vẽ canvas và hộp thoại ở trình duyệt (`web/confirmation-*.ts`), hiện sau khi tạo đơn.
- e2e 13 kịch bản (thêm `company`, `turnstile`, `dispatch` so với 10 của lần phát hành 1); đo lại 2026-09-21 tại `84a0de5`: 13/13 xanh + `audit-invariants --strict` 15 kiểm, `npm test` 363/363, `npm run typecheck` 0 lỗi.
- Kịch bản Chrome v1.0 (ngoài CI, bằng chứng ở `docs/evidence/2026-09-21-v1-0/`): `v1-dang-nhap.mjs` 15 ✓, `v1-xac-nhan-png.mjs` 11 ✓, `v1-nguoi-phu-trach.mjs` 12 ✓ — đo bằng Chrome headless và khoá Turnstile THỬ, không phải iPhone thật, không phải khoá thật; chữ ký thị giác của chủ dự án CHƯA có.

## Đẩy lên GitHub và triển khai: HAI LỆNH chủ dự án tự gõ (từ 2026-09-23)

Bản lời thường cho chủ dự án (từng bước, lệnh nào khi nào, vì sao): `docs/QUY-TRINH-PHAT-HANH.md`.

Đặc tả: `docs/superpowers/specs/2026-09-23-lenh-day-trien-khai-an-toan.md`. Logic + test: `scripts/release-lib.mjs`, `src/release-lib.test.ts`. **AI không được chạy hai lệnh này** (`CLAUDE.md` §8; hook `guard-remote` và `permissions.deny` chặn); chính hai kịch bản cũng **tự từ chối khi không có terminal thật (TTY)**. **Chủ PHẢI chạy cả hai lệnh trong ứng dụng Terminal của macOS** (terminal thật, có TTY; không qua AI, kể cả dạng gõ `! …` trong phiên Claude Code — lời báo chặn của hook cũng nói vậy), đứng ở **thư mục gốc repo, checkout `main`**.

**Đẩy — `npm run day-len -- <nhánh>`** (bỏ `-- <nhánh>` nếu `main` đã chứa sẵn thứ cần đẩy). Bước nào hỏng thì in lý do tiếng Việt, thoát khác 0 và KHÔNG đẩy:

| Bước | Lệnh làm | Dừng khi |
|---|---|---|
| 1 | kiểm TTY | không phải terminal thật |
| 2 | `git rev-parse --abbrev-ref HEAD`, `git status --porcelain` | không ở `main`; còn thay đổi chưa commit |
| 3 | `git fetch origin`, `git merge-base --is-ancestor origin/main main` | GitHub có commit mà `main` cục bộ chưa có (có người đẩy thứ khác) |
| 4 | (nếu có nhánh) `git merge-base --is-ancestor main <nhánh>`, `git rev-parse main` (ghi mã cũ), `git merge --ff-only <nhánh>` | nhánh không tiến thẳng được — KHÔNG bao giờ tạo merge commit, KHÔNG `--force`; không đọc được mã cũ của `main` (để luôn in được lệnh quay lại) |
| 5 | `npm test`, `npm run typecheck` | đỏ — nếu đã gộp ở bước 4 thì in `git reset --hard <mã cũ>` để chủ TỰ chạy nếu muốn (lệnh không tự chạy) |
| 6 | in số commit + danh sách `origin/main..main` + **migration mới** so với `origin/main` | một trong ba lệnh git đọc (`rev-list --count`, `log`, `diff … migrations/`) lỗi hoặc trả kết quả lạ — không bao giờ đoán "không có gì để đẩy"/"không có migration mới" (có migration mới thì in cảnh báo: lần triển khai tới PHẢI áp chúng trước, dùng `npm run trien-khai`) |
| 7 | hỏi "Đẩy lên GitHub? (c/k)" | trả lời khác đúng `c` |
| 8 | (từ 2026-11-21) đọc lại `main`, rồi `git push origin <mã đã kiểm>:refs/heads/main` — đẩy theo MÃ, không theo tên `main`; in `git log -1 origin/main` | push lỗi; `main` trên máy không còn chứa mã đã kiểm; lệnh git đọc lại lỗi. `origin/main` đã chứa mã đã kiểm ⇒ không đẩy, thoát 0 |

**Triển khai — `npm run trien-khai`** (thay các bước tay "cổng chỉ-đọc → Time Travel → test/typecheck → áp migration → deploy NGAY → audit → ghi trạng thái" của các runbook bên dưới). Bước nào hỏng thì dừng, thoát khác 0; không đụng `wrangler secret`, không rollback tự động:

| Bước | Lệnh làm | Dừng khi |
|---|---|---|
| 1 | kiểm TTY, `main`, cây sạch, `git fetch origin`, `main` == `origin/main` | chỉ triển khai mã ĐÃ đẩy lên GitHub |
| 2 | cổng chỉ-đọc `CI=1 npx wrangler d1 migrations list tourdao-sales-db --remote` | lệnh lỗi, hoặc đầu ra không đọc được (không đoán) |
| 2b | cổng số phiên bản TRƯỚC deploy (chỉ đọc): `node scripts/kiem-phien-ban.mjs` — bản ở máy phải MỚI HƠN production | mã 1 (không mới hơn: quên thêm mục nhật ký?) → in đỏ và hỏi "… Chỉ chọn c nếu đang deploy lại ĐÚNG bản đang chạy. Vẫn tiếp tục? (c/k)"; khác đúng `c` → dừng, không ghi gì lên remote; chọn `c` thì khối tóm tắt ghi "Cổng phiên bản trước deploy: KHÔNG ĐẠT (chủ chọn tiếp tục)". Mã 2 hay mã lạ (không đọc được production) → DỪNG, không bao giờ coi là đạt |
| 3 | `npm test`, `npm run typecheck`, `npm run build:web` | đỏ |
| 3b | `npm run test:e2e` ĐỦ BỘ (cần mạng, vài phút; đuôi `audit-invariants --strict` trên D1 tạm) | e2e đỏ → in tên kịch bản đỏ và hỏi "Có kịch bản e2e đỏ. Vẫn tiếp tục? (c/k)"; khác đúng `c` → dừng, không ghi gì lên remote. Dùng khi kịch bản đỏ vì lý do ngoài mã (vd `catalog` đỏ vì giá trên Google Sheet thật vừa đổi) — chủ phán; khối tóm tắt ghi rõ "e2e: ĐỎ (chủ chọn tiếp tục)" |
| 4 | (nếu còn migration chưa áp) in danh sách; `wrangler d1 time-travel info tourdao-sales-db --json` → in điểm khôi phục + lệnh khôi phục; hỏi "Áp N migration này lên production? (c/k)"; `c` → `CI=1 npx wrangler d1 migrations apply tourdao-sales-db --remote` | không lấy được điểm khôi phục; trả lời khác `c` (không áp, không deploy); áp lỗi (KHÔNG deploy) |
| 5 | hỏi "Triển khai Worker lên production? (c/k)" (vừa áp migration thì câu hỏi ghi "PHẢI deploy ngay") | trả lời khác `c` — nếu đã áp migration thì in cảnh báo ĐỎ kèm lệnh deploy để tự chạy ngay |
| 6 | `CI=1 npx wrangler deploy` | deploy lỗi (không chạy bước 7) |
| 7 | `node scripts/audit-invariants.mjs --db remote` | báo ĐẠT / KHÔNG ĐẠT (mã 1) / KHÔNG CHẠY ĐƯỢC (mã 2 — không phải dữ liệu sạch); khác ĐẠT thì thoát khác 0 |
| 7b | cổng số phiên bản SAU deploy (chỉ đọc, chạy SAU bước 7 để không xen giữa deploy và kiểm dữ liệu): `node scripts/kiem-phien-ban.mjs --sau-deploy` — production phải BẰNG bản ở máy; hỏng thì chờ ~20 giây rồi thử lại MỘT lần | không dừng (đã deploy rồi): ghi ĐẠT / KHÔNG ĐẠT / KHÔNG CHẠY ĐƯỢC (mã N) vào tóm tắt; khác ĐẠT thì in lệnh kiểm lại tay `node scripts/kiem-phien-ban.mjs --sau-deploy` và thoát khác 0 |
| 8 | in khối tóm tắt: ngày giờ (giờ VN), commit, dòng `e2e: xanh` hoặc `e2e: ĐỎ (chủ chọn tiếp tục): <tên kịch bản>`, migration đã áp, điểm Time Travel, Worker Version ID (nếu đọc được), kết quả kiểm dữ liệu, `Phiên bản: X`, kết quả hai cổng số phiên bản | — chủ dán khối này vào mục "TRẠNG THÁI TRIỂN KHAI" đầu tệp. Lệnh thoát 0 CHỈ KHI kiểm dữ liệu ĐẠT VÀ cổng sau ĐẠT |

**Lệnh này KHÔNG làm thay** (vẫn làm tay TRƯỚC khi gõ `npm run trien-khai`, theo runbook của từng lần phát hành): các kịch bản Chrome khi chạm giao diện (e2e API thì lệnh ĐÃ chạy ở bước 3b), và các kiểm riêng của từng lần phát hành (ví dụ `GET /api/auth/config` sau deploy Face ID). **Giả định về wrangler:** đầu ra của `migrations list` được đọc theo định dạng của wrangler 4.135.0 (dòng "No migrations to apply" hoặc "Migrations to be applied:" + bảng tên tệp); nâng wrangler mà định dạng đổi thì lệnh DỪNG (an toàn), cần sửa `parsePendingMigrations` + mẫu ở `src/release-lib.fixtures/`. `migrations list --remote` của wrangler gọi `CREATE TABLE IF NOT EXISTS d1_migrations` trước khi đọc — trên production bảng đã có nên thực tế không ghi gì.

## Mọi lần phát hành: bước A.0 — nhật ký thay đổi (từ 2026-09-23)

Trước bước "A. Trước khi deploy" của MỌI runbook, và TRƯỚC khi gõ `npm run trien-khai`:
1. AI thêm mục mới vào đầu `CHANGELOG` (`src/shared/changelog.ts`) theo công thức t "Ghi nhật ký thay đổi" ở `docs/CHANGE-GUIDE.md`, commit cùng nhánh sẽ deploy. Chủ đọc lướt mục này khi duyệt phát hành.
2. Cổng số phiên bản: `npm run trien-khai` TỰ chạy `node scripts/kiem-phien-ban.mjs` trước (bước 2b, sau bước đọc migration) và `--sau-deploy` sau (bước 7b, sau kiểm dữ liệu) — chủ quyết 2026-09-23. Mã thoát của cổng: 0 ĐẠT; 1 = quên tăng số (trước) / production chưa bằng bản ở máy (sau); 2 = không đọc được production, KHÔNG phải đạt. Khối tóm tắt đã có dòng "Phiên bản: X" để dán vào mục "TRẠNG THÁI TRIỂN KHAI".
3. Chỉ khi deploy TAY (không qua `npm run trien-khai`): chạy `node scripts/kiem-phien-ban.mjs` trước và `node scripts/kiem-phien-ban.mjs --sau-deploy` sau `CI=1 npx wrangler deploy`; cả hai phải ĐẠT.

**Lần phát hành đầu tiên mang trang Trợ giúp PHẢI là 1.4** (mục đầu nhắc tới trang Trợ giúp/nhật ký thay đổi). Cổng không bắt được nếu quên, vì production trước đó chưa báo số (coi là 1.0).

## Điều kiện TRƯỚC khi triển khai
- **A2 (giao diện đơn) đã xong về mã (2026-09-20): `tsc -p web` = 0 lỗi; bằng chứng ở `docs/evidence/2026-09-20-a2/`.** Còn MỘT cổng: chủ dự án ký duyệt thị giác (mục "Ký duyệt thị giác" trong `docs/evidence/2026-09-20-a2/README.md`) — **chưa ký thì chưa triển khai**. Nhánh chứa A1 (đơn có `services[]`): triển khai chỉ N1 mà thiếu A2 thì giao diện đơn hỏng trên production, nên A1, N1 và A2 đi cùng một lần phát hành. `web/trip-sheet.ts`, `web/order-form.ts` và `web/order.ts` KHÔNG có kiểm tự động trong repo — sửa các tệp này thì PHẢI chạy lại ba kịch bản `docs/evidence/2026-09-20-a2/kich-ban/a2-smoke-*.mjs`.
- Chủ dự án chạy (chỉ đọc) và ghi lại kết quả: `npx wrangler d1 migrations list tourdao-sales-db --remote` (xem `0008` đã áp chưa) và `npx wrangler d1 execute tourdao-sales-db --remote --command "SELECT count(*) AS orders FROM orders"`.
- Ghi điểm khôi phục D1 Time Travel trước khi áp: `npx wrangler d1 time-travel info tourdao-sales-db`.

## Triển khai — HAI lần phát hành (expand–contract)
`wrangler d1 migrations apply` áp MỌI migration chưa áp, nên migration siết B5 (`staff_party_required`) KHÔNG được nằm trong `migrations/` ở lần 1 — và chưa được có mặt ở lần phát hành v1.0 (mục "Lần phát hành v1.0" bên dưới). **Số của B5 là số KẾ TIẾP sau `0018` (dự kiến `0019`)**: `0013` = `company_email` và `0014` = `dispatch` đã lên production cùng bản v1.0 (2026-09-21); `0015` = `staff_last_login` và `0016` = `maintenance` (chế độ bảo trì + cột "Đăng nhập gần nhất") ĐÃ lên production; `0017` = `order_status_audit_guards` (trigger bảo vệ trạng thái đơn + nhật ký chỉ-thêm) ĐÃ lên production (2026-09-21, xem "TRẠNG THÁI TRIỂN KHAI" đầu tệp); `0018` = `orders_booker_party` (cột người đặt trên đơn, N2 lát 1) **có trong repo, CHƯA lên production** (mục "Lần phát hành kế tiếp: `0018`" bên dưới) — cả sáu chỉ THÊM. Trước khi đặt tên migration mới, kiểm lại `migrations/` và `docs/superpowers/plans/`. **Từ nhánh Góp ý/Báo lỗi, `migrations/` có HAI tệp mang số 0016: `0016_feedback.sql` và `0016_maintenance.sql`** — wrangler theo dõi theo TÊN đầy đủ nên việc này hợp lệ, nhưng khi đọc `wrangler d1 migrations list --remote` phải nhìn TÊN chứ không nhìn số, và nhớ rằng lệnh áp migration sẽ kéo theo `0016_feedback` nếu nó chưa được áp.

**Lần 1 (mở rộng):**
1. Chạy BA lệnh riêng, ghi lại kết quả của từng lệnh (không nối bằng `&&`): (a) `npm test` — kỳ vọng toàn bộ đạt; (b) `npm run typecheck` — **phải là 0 lỗi lúc triển khai** (A2 đã đưa lỗi của `tsc -p web` về 0); (c) `npm run test:e2e` (cần mạng) — kỳ vọng `E2E: 13/13 kịch bản xanh` (số kịch bản THẬT của bản hiện tại: `platform`, `pwa`, `orders`, `trip`, `admin`, `turnstile`, `catalog`, `dispatch`, `admin-race`, `locations`, `parties`, `permissions`, `company`; ba kịch bản `turnstile`, `dispatch`, `company` là của bản v1.0 — lúc lần 1 lên production con số là 10/10, xem "TRẠNG THÁI TRIỂN KHAI") và bước cuối `audit-invariants --strict` xanh.
2. `npm run db:migrate:remote` (áp `0008` nếu chưa, rồi `0009…0012`), **ngay sau đó** `npx wrangler deploy` trong cùng lượt làm việc (khoảng giữa chỉ tính bằng phút: tài khoản do mã cũ tạo lúc đó chưa có hồ sơ/quyền — hiện nhãn "(chưa có hồ sơ)", đơn của họ không biến mất, họ bị từ chối theo mặc định cho tới khi B5 `staff_party_required` — số kế tiếp SAU `0018`, dự kiến `0019` — backfill). Trong khoảng giữa này — **và tiếp tục sau khi triển khai, cho tới khi chắc chắn không hoàn tác nữa** — KHÔNG tạo tài khoản, KHÔNG đổi tên / SĐT đăng nhập / ngưng / kích hoạt tài khoản, KHÔNG đổi quyền, KHÔNG tạo-sửa hồ sơ (lý do và hệ quả: mục "Hoàn tác" ngay dưới).
3. `node scripts/audit-invariants.mjs --db remote` (không `--strict`: còn cảnh báo "chưa có hồ sơ" là đúng nếu có tài khoản khoảng giữa). Mọi dòng `✗` là vi phạm thật. Lệnh này chỉ chạy được SAU khi đã áp `0009…0014` (bản hiện tại của script kiểm cả `pty_*`/`stf_*` của `0009…0012` lẫn bảng `dsp_*` của `0014`): trên một D1 chưa có bảng nào trong số đó — vd production còn ở `0012` — script **thoát mã 2** ("Không chạy được truy vấn trên D1"), mã 2 nghĩa là KHÔNG chạy được chứ KHÔNG phải dữ liệu sạch (mã 1 = có bất biến bị vi phạm). Dùng nó ở bước kiểm SAU khi áp, không phải để kiểm "hiện trạng trước".
4. Thử tay: đăng nhập bằng tài khoản admin; `/staff` hiện cột Quyền; `/parties`, `/locations` mở được; tạo thử một hồ sơ.

**Lần 2 (siết) — chỉ sau khi lần 1 chạy ổn:** làm Task B5 của kế hoạch N1-B (thêm `staff_party_required` với số KẾ TIẾP sau `0018` — dự kiến `0019_staff_party_required.sql`, KHÔNG phải `0013`/`0015`/`0018`, những số đó đã dùng — + test), rồi `npm run db:migrate:remote`, `node scripts/audit-invariants.mjs --db remote --strict`, và kiểm `SELECT count(*) FROM sqlite_master WHERE type='trigger' AND name LIKE 'staff_party_required_%'` = 2.

**Hoàn tác:** migration không có `down`, và "triển khai lại Worker cũ" CHỈ an toàn trong một cửa sổ hẹp — đọc hết ba gạch đầu dòng trước khi dùng.
- **Chưa tạo/sửa tài khoản, quyền hay hồ sơ nào dưới mã mới** → triển khai lại phiên bản Worker trước là đủ: `0009…0012` chỉ thêm nên mã cũ vẫn đọc/ghi bình thường (đã kiểm trên SQLite: mã cũ vẫn `INSERT staff` không `party_id`, vẫn `UPDATE role`/`full_name`, vẫn đếm quản trị viên theo `role`).
- **Đã có dù chỉ một thay đổi dưới mã mới** → hoàn tác CHỈ Worker sẽ sai LẶNG LẼ (không sập, nên càng khó thấy): mã mới ghi hằng `staff.role = 'sales'` và `staff.full_name = ''`, đặt tên ở hồ sơ (`pty_*`) và quyền ở `stf_permission`; mã cũ chỉ đọc `staff.role`/`staff.full_name`. Hệ quả (đã chứng minh bằng SQLite): (i) tài khoản tạo dưới mã mới — kể cả ADMIN — sau khi hoàn tác thành `sales` và TÊN TRỐNG trên mọi màn hình, kể cả cột người lập đơn; (ii) mọi lần cấp/thu hồi quyền và mọi lần đổi tên dưới mã mới biến mất; (iii) ngược lại, quản trị viên đã bị THU HỒI quyền dưới mã mới lại "sống dậy" vì `staff.role` vẫn là `'admin'`. Hoàn tác đúng trong trường hợp này = khôi phục **D1 Time Travel về điểm đã ghi trước khi áp** + triển khai lại Worker cũ; đánh đổi phải nói rõ với chủ dự án: **mất MỌI dữ liệu ghi sau điểm đó** — đơn mới, sửa đơn, thu tiền, tài khoản mới. Chủ dự án quyết, và nên quyết trước khi áp chứ không phải lúc đang sự cố.
- **Vì vậy — cửa sổ đóng băng thao tác tài khoản:** từ lúc chạy `npm run db:migrate:remote`, qua khoảng giữa tới `npx wrangler deploy`, và tiếp tục **cho tới khi chắc chắn không hoàn tác nữa**: KHÔNG tạo tài khoản, KHÔNG sửa tài khoản (tên, SĐT đăng nhập, ngưng/kích hoạt), KHÔNG đổi quyền, KHÔNG tạo/sửa hồ sơ. Mỗi thao tác như vậy loại bỏ dần phương án hoàn tác rẻ (chỉ Worker) và đẩy về phương án Time Travel (mất dữ liệu).

## Lần phát hành v1.0 (đăng nhập Turnstile + thông tin công ty · người phụ trách · xác nhận đơn PNG) — RUNBOOK

Chỉ khi chủ dự án ra lệnh trong phiên đó (`CLAUDE.md` §8). Đặc tả NHÁP: `docs/superpowers/specs/2026-09-21-v1-0-dang-nhap-xac-nhan-phu-trach-design.md` (chưa được chủ dự án duyệt; không phải ADR). Migration của lần này: `0013` (email công ty) + `0014` (dispatch) — cả hai chỉ THÊM, áp CÙNG một lệnh `npm run db:migrate:remote`. Cửa sổ đóng băng thao tác tài khoản/quyền/hồ sơ (mục "Hoàn tác") vẫn hiệu lực nếu chưa được chủ dự án gỡ.

**A. TRƯỚC khi deploy**
1. Chủ dự án tạo widget Turnstile cho `booking.tourdao.vn` ở dashboard Cloudflare (Turnstile → thêm widget, tên miền `booking.tourdao.vn`, chế độ Managed) và lấy hai khoá: khoá site (CÔNG KHAI) và khoá bí mật. Claude không tự tạo widget/khoá thật.
2. Ghi khoá site vào `vars` của `wrangler.jsonc` (`"TURNSTILE_SITE_KEY": "<khoá site>"`; commit được vì công khai). KHÔNG ghi khoá bí mật vào tệp nào và KHÔNG đặt nó ở bước này.
3. **Ngưỡng token — ĐÃ ĐỐI CHIẾU 2026-09-21:** `MAX_TOKEN_LENGTH = 2048` ở `src/modules/auth/turnstile.ts` khớp tài liệu Cloudflare (https://developers.cloudflare.com/turnstile/get-started/server-side-validation/, mục đặc điểm của token: "Maximum length: 2048 characters"). Khoá thử của Cloudflare cấp token ngắn nên e2e không thể chứng minh điều này; sau khi bật khoá thật vẫn xem log: `turnstile_failed` kèm `missing_token` hàng loạt = ngưỡng hoặc máy khách còn `login.js` cũ.
4. Cổng thường lệ (`CLAUDE.md` §8): ghi điểm khôi phục `npx wrangler d1 time-travel info tourdao-sales-db`; chạy RIÊNG `npm test`, `npm run typecheck`, `npm run test:e2e` (kỳ vọng 13/13 + `audit-invariants --strict` xanh); chạy kịch bản Chrome: ba `docs/evidence/2026-09-20-a2/kich-ban/a2-smoke-*.mjs` (kỳ vọng 21 · 10 · 13 dòng ✓), `docs/evidence/2026-09-21-v1-0/kich-ban/v1-dang-nhap.mjs` (15 ✓, cần mạng, ≈ 9 phút), `v1-xac-nhan-png.mjs` (11 ✓) và `v1-nguoi-phu-trach.mjs` (12 ✓, ≈ 5 phút) — cách chạy: `tests/e2e/README.md`. Cả ba việc của v1.0 chưa có chữ ký thị giác của chủ dự án: nên xem ảnh ở `docs/evidence/2026-09-21-v1-0/anh/` (màn đăng nhập, ảnh xác nhận PNG, khối và bảng chọn người phụ trách) trước khi triển khai (chủ dự án quyết có coi là cổng hay không, như với A2), và thử trên iPhone thật những gì bằng chứng chưa phủ được (mục "Chưa kiểm" của README bằng chứng: canvas/chia sẻ/tải ảnh trong PWA, bảng chọn trên WebKit, widget Turnstile trong WebKit).

5. **Cổng chỉ-đọc TRƯỚC khi áp `0014`** — kỳ vọng `0`:
   ```
   npx wrangler d1 execute tourdao-sales-db --remote --command "SELECT count(*) AS mo_coi FROM staff s LEFT JOIN pty_party p ON p.id = s.party_id WHERE s.party_id IS NOT NULL AND p.id IS NULL"
   ```
   Số khác 0 = có tài khoản trỏ `party_id` tới hồ sơ không tồn tại: **KHÔNG áp `0014`**. Câu backfill cuối của `0014` (`INSERT INTO dsp_assignment … SELECT s.party_id …`) sẽ ném `FOREIGN KEY constraint failed` SAU khi các câu trước đó đã tạo bảng/chỉ mục/view. Sửa dữ liệu (chủ dự án quyết) rồi kiểm lại, chỉ áp khi ra `0`. (`PRAGMA foreign_key_check` — kiểm R-N1-10 của `audit-invariants` — cũng bắt loại lỗi này, nhưng script đó chỉ chạy được SAU khi áp `0014`, còn truy vấn ở đây chạy được TRƯỚC khi áp.)

   **Nếu `0014` dừng giữa chừng** (lệnh `npm run db:migrate:remote` báo lỗi): KHÔNG deploy Worker. Kiểm `npx wrangler d1 migrations list tourdao-sales-db --remote` (`0014` còn ở danh sách "chưa áp"; `0013` chỉ điền email, `AND email IS NULL` nên chạy lại vô hại). Coi như các đối tượng do `0014` tạo CÓ THỂ đã tồn tại dở dang (hành vi giao dịch của D1 với tệp nhiều câu chưa được đối chiếu ở đợt này), và chạy lại sẽ chết vì `table already exists`. Trước khi chạy lại phải gỡ đúng các đối tượng của `migrations/0014_dispatch.sql` — chỉ gồm dữ liệu gieo (4 loại việc, 2 trạng thái), backfill chưa chèn được dòng nào — từng câu một nếu remote từ chối nhiều câu trong một `--command`:
   ```
   DROP VIEW IF EXISTS v_dsp_order_handler
   DROP TABLE IF EXISTS dsp_assignment
   DROP TABLE IF EXISTS dsp_assignment_status
   DROP TABLE IF EXISTS dsp_task_kind
   ```
   (chỉ mục `dsp_assignment_order_ix`, `dsp_assignment_service_ix`, `dsp_assignment_party_ix`, `dsp_assignment_handler_open_uq` đi theo bảng `dsp_assignment`.) Rồi sửa nguyên nhân và chạy lại `npm run db:migrate:remote`. Hoặc khôi phục D1 Time Travel về điểm đã ghi ở bước 4 (đánh đổi: mất MỌI dữ liệu ghi sau điểm đó — xem mục "Hoàn tác").

**B. THỨ TỰ deploy — deploy MÃ TRƯỚC khi đặt secret** (không "cùng lượt", không secret trước): service worker phục vụ `/login` và `login.js` từ cache (stale-while-revalidate), nên iPhone đã cài PWA có thể còn chạy `login.js` CŨ (không gửi token) ở lần mở đầu; bật kiểm ngay sẽ khiến họ bị 403.
1. `npm run db:migrate:remote` (áp `0013` + `0014`), rồi **ngay sau đó** `npx wrangler deploy` trong cùng lượt làm việc. Lúc này Turnstile còn TẮT vì chưa có `TURNSTILE_SECRET_KEY`: `GET /api/auth/config` trả `{"turnstileSiteKey":null}`, đăng nhập như cũ; máy chủ ghi cảnh báo `turnstile_disabled` mỗi lần đăng nhập — bình thường ở bước này.
2. Đối chiếu người phụ trách sau khi áp `0014` (chỉ đọc):
   ```
   npx wrangler d1 execute tourdao-sales-db --remote --command "SELECT (SELECT count(*) FROM orders) AS don, (SELECT count(*) FROM dsp_assignment WHERE task_kind_code = 'HANDLE' AND valid_to_at IS NULL) AS phu_trach"
   ```
   Hai số bằng nhau nếu mọi người lập đơn đều có hồ sơ. Đơn do MÃ CŨ tạo trong khoảng giữa lúc áp `0014` và lúc deploy KHÔNG có dòng HANDLE — hợp lệ (đơn không người phụ trách là một trạng thái đúng), nhận bằng "Nhận phụ trách" (`dispatch.claim`); từ khi deploy mọi đơn mới tự có người phụ trách. Muốn liệt kê: đơn nào chưa có HANDLE đang mở (`… WHERE NOT EXISTS (SELECT 1 FROM dsp_assignment a WHERE a.order_id = o.id AND a.task_kind_code = 'HANDLE' AND a.valid_to_at IS NULL)`).
3. `node scripts/audit-invariants.mjs --db remote` (không `--strict`), CHẠY SAU khi đã áp `0014`: script kiểm cả bảng `dsp_*`, nên trên D1 chưa có `0014` nó **thoát mã 2** (không chạy được ≠ dữ liệu sạch); mã 1 = có bất biến bị vi phạm (kể cả R-DSP-3 chồng lấn).
4. Kiểm sau deploy (chỉ đọc, ngoài các trang tĩnh): `GET /api/company` (công khai) → 200 với đủ tên, MST, địa chỉ, hotline, email; và MỘT lời gọi `GET /api/dispatch/handlers?orderIds=<id của một đơn có thật>` (cần đăng nhập) → 200 với tên người phụ trách — câu SQL của nó dùng `json_each`, mới chỉ chạy trên miniflare/SQLite, CHƯA từng chạy trên D1 production. `curl -sI https://booking.tourdao.vn/login` phải có `Content-Security-Policy` cho phép `https://challenges.cloudflare.com`.
   Giao diện (đăng nhập bằng một tài khoản thật; CHỈ ĐỌC — chỉ mở trang, chưa bấm nút nào có ghi):
   - Danh sách đơn `/`: MỖI thẻ có dòng "Phụ trách: <tên>" hoặc chip "Chưa có người phụ trách". Chip là đúng với đơn của tài khoản chưa có hồ sơ lúc áp `0014` hoặc đơn mã cũ tạo giữa lúc áp và lúc deploy (đối chiếu số chip với truy vấn ở bước 2). **Thẻ KHÔNG có dòng nào và cũng không chip = lời gọi `GET /api/dispatch/handlers` đang lỗi** (giao diện chủ ý ẩn dòng khi không biết chứ không hiện chip): xem tab Mạng của trình duyệt hoặc `wrangler tail`; nghi trước hết câu `json_each` trên D1 thật.
   - Mở một đơn: có khối "Người phụ trách" (tên hoặc chip; KHÔNG được ra "Chưa tải được người phụ trách." — đó cũng là lời gọi lỗi); người lập hoặc quản trị thấy nút "Đổi người phụ trách". Nút "Xác nhận gửi khách" mở hộp thoại ảnh (đọc `GET /api/company` và `handlers`), ảnh có dòng "Nhân viên phụ trách: <tên>" khớp khối vừa xem.
5. **Để nhân viên mở app MỘT lần** (mở khi có mạng, để service worker nạp `login.js` mới); hoặc tự mở trang đăng nhập trên vài thiết bị đã cài PWA để chắc.
6. Bật Turnstile: `npx wrangler secret put TURNSTILE_SECRET_KEY` (dán khoá bí mật; KHÔNG cần deploy lại). Rồi kiểm: `GET /api/auth/config` phải KHÁC `{"turnstileSiteKey":null}` (phải trả đúng khoá site — nếu vẫn `null` thì secret/khoá site chưa vào); mở `/login` bằng trình duyệt THẬT (widget hiện, không chỉ curl) và đăng nhập thử bằng một tài khoản thật (kể cả một máy iPhone đã cài PWA); xem log (`wrangler tail` hoặc Logs của Worker): `turnstile_failed` (kèm `detail`) là 403, `turnstile_unavailable`/`turnstile_misconfigured` phải KHÔNG có. 403 hàng loạt ngay sau khi bật: thường là máy khách còn `login.js` cũ (đóng-mở app) hoặc ngưỡng `MAX_TOKEN_LENGTH` sai (mục A.3). Người đã mở trang đăng nhập TRƯỚC khi đặt secret (`config` lúc mở trả `null`, trang chưa có widget) sẽ bị 403 ở lần đăng nhập đầu, rồi trang tự hỏi lại cấu hình và dựng widget (`recoverConfig` ở `web/login.ts`; không cần tải lại) — bình thường, đừng nhầm với lỗi; vài dòng `turnstile_failed` `missing_token` ngay sau lúc bật là hệ quả đó.
7. Ghi trạng thái (mã, phiên bản Worker, điểm Time Travel, kết quả các kiểm trên và mục D nếu đã làm) vào mục "TRẠNG THÁI TRIỂN KHAI" ở đầu tệp này (không ghi vào `CLAUDE.md`: nó không còn ghi hiện trạng).

**C. Hoàn tác** (chỉ khi chủ dự án ra lệnh):
- **Turnstile:** `npx wrangler secret delete TURNSTILE_SECRET_KEY` tắt lại kiểm ngay (không cần deploy; đăng nhập quay về không token).
- **Worker về bản lần phát hành 1** (`a625adc4-43df-4e67-ac8e-f619aa98732b`, `main` @ `9b4ad33`) sau khi `0013`/`0014` đã áp: chạy được và KHÔNG mất dữ liệu — cả hai migration chỉ THÊM, và mã của bản đó không có module `dispatch`, không đọc/ghi `dsp_*` (chỉ một bài kiểm kiến trúc nhắc tiền tố `dsp_`), nên mọi dòng `HANDLE` và nhật ký `order_handler_changed` còn NGUYÊN trong D1, mã cũ chỉ bỏ qua chúng. Cái mất là TÍNH NĂNG, và mất LẶNG LẼ (không lỗi, không cảnh báo): (i) giao diện và route người phụ trách biến mất; (ii) ô `ownOrAssigned` của Bán hàng tụt về `own` (mã cũ: `order.modify`, `order.history.view`, `dispatch.assign` là `own`; `order.trip.edit` tuy là `ownOrAssigned` nhưng mã cũ không tiêm `assigned`) ⇒ người phụ trách KHÔNG phải người lập không còn sửa/xác nhận/huỷ/xem nhật ký/sửa chuyến của đơn được giao — nút biến mất hoặc bị 403, không thông báo nào giải thích; (iii) đơn tạo trong lúc lùi không có dòng `HANDLE` (hợp lệ; nhận bằng "Nhận phụ trách" sau khi triển khai lại; đếm bằng truy vấn ở B.2); (iv) lịch sử đơn và trang nhật ký hiện mã thô `order_handler_changed` thay vì "Đổi người phụ trách" (`actionLabel` của mã cũ trả nguyên mã khi không biết nhãn). Triển khai lại mã mới thì mọi thứ trở lại. **Đây KHÔNG phải cảnh báo "sai lặng lẽ về hồ sơ/quyền" của mục "Hoàn tác" phía trên** — cảnh báo đó nói về `staff.role`/`staff.full_name` khi lùi về bản TRƯỚC N1 (`0b13b279-…`); bản lần 1 đọc `stf_*`/`pty_*` đúng nên lùi về nó không làm tên trống hay quyền sai. Cửa sổ đóng băng thao tác tài khoản/quyền/hồ sơ vẫn theo quyết định của chủ dự án ở mục đó.
- **D1 Time Travel về điểm đã ghi trước khi áp:** mất MỌI dữ liệu ghi sau điểm đó — đơn mới, sửa đơn, MỌI dòng `HANDLE` mới và mọi lần đổi người phụ trách (cùng nhật ký của chúng), tài khoản/hồ sơ mới; `0013`/`0014` cũng bị gỡ (áp lại thì backfill lại người phụ trách = người lập). Chỉ dùng khi có lý do về dữ liệu, không chỉ vì lỗi giao diện; chủ dự án quyết.

**D. Thử ĐỔI người phụ trách trên MỘT đơn thử — thao tác GHI; làm SAU CÙNG, chỉ khi đã chắc không hoàn tác Worker (hoặc chấp nhận hậu quả ở mục C)**
Đổi người ghi `dsp_assignment` (đóng dòng `HANDLE` cũ, mở dòng mới) và một dòng nhật ký `order_handler_changed`. Nó không làm dữ liệu danh tính/quyền sai (khác các thao tác tài khoản ở mục "Hoàn tác"), nhưng sau nó: hoàn tác CHỈ Worker vẫn không mất dữ liệu song người vừa được giao mất quyền sửa đơn ấy (mục C ii), và hoàn tác bằng Time Travel xoá lần đổi này. Vì vậy đừng làm trước khi chủ dự án chắc chắn, và chỉ làm trên MỘT đơn thử.
1. Chuẩn bị: một đơn thử (lập bằng giao diện, tên khách ghi rõ là thử; đơn nháp — mã không có đường xoá đơn nên sau khi thử thì huỷ) và hai tài khoản Bán hàng/Quản trị đang hoạt động có hồ sơ (`GET /api/dispatch/assignees` liệt kê).
2. Đăng nhập bằng người lập hoặc quản trị, mở đơn thử → khối "Người phụ trách" → "Đổi người phụ trách" → chọn người khác → "Lưu người phụ trách". Kỳ vọng: bảng đóng, banner "Đã đổi người phụ trách sang <tên>.", khối và dòng "Phụ trách" ở danh sách hiện tên mới, lịch sử đơn có dòng "Đổi người phụ trách" (kèm người thao tác); trang `/audit` (quản trị) có chi tiết "từ <A> sang <B>" (chỉ tên, không SĐT).
3. Bấm "Xem biên nhận" (trước 1.11: "Xác nhận gửi khách"): ảnh phải in ĐÚNG tên người mới ở dòng "Nhân viên phụ trách" (ảnh dựng ở trình duyệt, đọc tên lúc mở, không nhớ đệm).
4. Nếu có thể, đăng nhập bằng người mới được giao: thấy đơn thử và sửa được (đơn nháp); một tài khoản Bán hàng thứ ba không liên quan không thấy nút đổi/nhận và không sửa được.
5. Dọn: có thể đổi lại về người lập (thêm một dòng lịch sử — không có "hoàn tác", lịch sử và nhật ký luôn còn), rồi huỷ đơn thử. Ghi kết quả vào B.7.

## Lần phát hành 0015 + 0016 (chế độ bảo trì) — ĐÃ THỰC HIỆN 2026-09-21 — RUNBOOK (giữ làm mẫu)

Chỉ khi chủ dự án ra lệnh trong phiên đó (`CLAUDE.md` §8, "Git, triển khai, an toàn"). Mã: nhánh `worktree-che-do-bao-tri` (đã deploy và đã merge vào `main` — xem trạng thái ở đầu tệp). Migration: `0015_staff_last_login` (thêm cột `staff.last_login_at`, TEXT NULL) và `0016_maintenance` (bảng singleton `mnt_setting`, gieo TẮT) — cả hai chỉ THÊM (expand-only), áp CÙNG một lệnh `npm run db:migrate:remote`. Mã CŨ (v1.0, Worker `21cbaca5-8229-43b8-bab8-928036c9e871`) không đọc cột/bảng mới nên vẫn chạy trên schema mới. Thiết kế: `docs/SYSTEM-DESIGN.md` mục 4 ("Chế độ bảo trì"), nhật ký thi công `docs/superpowers/plans/2026-09-21-che-do-bao-tri-thi-cong-nhat-ky.md`.

**A. TRƯỚC khi deploy**
1. Điểm khôi phục: `npx wrangler d1 time-travel info tourdao-sales-db`. Chạy RIÊNG `npm test`, `npm run typecheck`, `npm run test:e2e` trên đúng mã sẽ deploy (đã có: 388 test, typecheck 0 lỗi, e2e 14/14 + `audit-invariants` xanh). Chạm `web/login.ts`/`public/login.html` nên phải có kịch bản Chrome `v1-dang-nhap.mjs` (cần mạng) và `v1-bao-tri.mjs` (đã chạy: 15 ✓ và 17 ✓).
2. Cổng chỉ-đọc: `npx wrangler d1 migrations list tourdao-sales-db --remote` báo ĐÚNG hai migration chờ (`0015`, `0016`). Hai migration này không có backfill, không khoá ngoại, không siết gì — không có cổng dữ liệu riêng như `0014`.
3. Nếu định bật chế độ bảo trì ngay sau đó: nhắn nhân viên trước (mục B.4).

**B. THỨ TỰ**
1. `npm run db:migrate:remote` (áp `0015` + `0016`), rồi **ngay sau đó** `CI=1 npx wrangler deploy` trong cùng lượt làm việc. Không có biến/bí mật mới phải đặt. Khoảng giữa hai lệnh vô hại (Worker cũ chạy trên schema mới).
2. Kiểm sau deploy (chỉ đọc; KHÔNG in SĐT): `CI=1 npx wrangler d1 execute tourdao-sales-db --remote --command "SELECT enabled, ends_at FROM mnt_setting"` → `enabled = 0`, `ends_at` rỗng; `GET /api/auth/config` có `"maintenance":{"on":false,"endsAt":null}`; `GET /api/maintenance` chưa đăng nhập → 401; `node scripts/audit-invariants.mjs --db remote` xanh (KHÔNG có bất biến riêng cho `mnt_setting`); `/sw.js` `no-store`; 10 trang 200.
3. **Cột "Đăng nhập gần nhất" (`/staff`, quản trị):** lúc mới deploy mọi tài khoản hiện "Chưa đăng nhập" — đúng, vì cột chỉ ghi từ lần đăng nhập đầu tiên SAU deploy. Nó ghi khi ĐĂNG NHẬP (không phải khi phiên còn sống được dùng tiếp), nên người còn phiên cũ chưa đăng nhập lại vẫn hiện "Chưa đăng nhập" dù đang dùng app. Cần buộc mọi người đăng nhập lại để có mốc = xoay `SESSION_SECRET` (việc riêng, cần lệnh của chủ dự án, đăng xuất TẤT CẢ). Chủ theo dõi cột này.
4. **Bật chế độ bảo trì** — chỉ khi chủ quyết, và SAU khi cột "Đăng nhập gần nhất" cho thấy mọi người cần dùng app đã đăng nhập bằng bản mới. Nhắn nhân viên trước; bật vào giờ vắng. Dùng tài khoản chủ (`/account` → "Chế độ bảo trì" → chọn giờ dự kiến → Bật). Kiểm: đăng nhập bằng một tài khoản khác (hoặc cửa sổ ẩn danh) → thấy thông điệp bảo trì + đếm ngược, không vào được; chủ dùng app bình thường và thấy dải "Đang ở chế độ bảo trì"; `/audit` có dòng "Đổi chế độ bảo trì" (nhóm "Hệ thống"). Tắt bằng nút ở `/account` khi xong. Bị khoá ngoài → mục "Chế độ bảo trì — đường thoát khẩn" ngay dưới.
5. Ghi trạng thái (mã, phiên bản Worker, điểm Time Travel, kết quả các kiểm trên) vào đầu tệp này (không ghi vào `CLAUDE.md`).

**C. Hoàn tác**
- **Chế độ bảo trì:** tắt bằng nút ở `/account` hoặc bằng SQL (mục dưới); không cần deploy.
- **Worker về `21cbaca5-…` (v1.0):** an toàn, không mất dữ liệu (`0015`/`0016` chỉ thêm, mã cũ không đọc chúng). Mất: cột "Đăng nhập gần nhất", nút và **cổng** bảo trì. **Cẩn thận: lùi Worker khi chế độ bảo trì đang BẬT làm app MỞ LẠI cho mọi người** (mã cũ không có cổng) — tắt chế độ trước nếu muốn giữ đúng ý.
- **Time Travel** không cần cho lần này (không có thay đổi dữ liệu nào phải gỡ); nếu dùng, mất mọi dữ liệu ghi sau điểm đã ghi.

## Lần phát hành kế tiếp: `0017` (trigger bảo vệ trạng thái đơn + nhật ký chỉ-thêm) — RUNBOOK

Chỉ khi chủ dự án ra lệnh trong phiên đó (`CLAUDE.md` §8). Mã: `migrations/0017_order_status_audit_guards.sql` — chỉ THÊM trigger `orders_status_transition` (chặn `orders.status` đổi sai chiều, kể cả SQL chạy tay) và `audit_log_no_update`/`audit_log_no_delete` (chặn sửa/xoá `audit_log`). Không đổi hành vi mã (mã hiện tại chưa từng đi lùi trạng thái hay sửa/xoá nhật ký) nên **không cần `wrangler deploy` đi kèm**. Bối cảnh: báo cáo đối chiếu Oracle TCA (`docs/superpowers/specs/2026-09-21-doi-chieu-oracle-tca.md`), kế hoạch hành động (`docs/superpowers/plans/2026-09-21-doi-chieu-oracle-tca-ke-hoach-hanh-dong.md`, Task 3).

**A. TRƯỚC khi áp (chỉ đọc)**
1. Cổng chỉ-đọc: `CI=1 npx wrangler d1 migrations list tourdao-sales-db --remote` (nhìn TÊN, không nhìn số: có hai tệp `0016_*`). Chỉ được thấy `0017_order_status_audit_guards` là migration chưa áp. Nếu còn tệp khác chưa áp (ví dụ `0016_feedback`) thì DỪNG và hỏi chủ dự án — hai phiên khác nhau từng đều cho là đã "deploy `0016`" trong khi thực ra một phiên deploy `0016_maintenance` và phiên kia deploy `0016_feedback`, nên production có thể còn thiếu một trong hai; kiểm lại bằng chính TÊN migration ở `migrations list --remote`, không suy đoán từ ghi chú hiện trạng.
2. Chỉ-đọc: `node scripts/audit-invariants.mjs --db remote` phải xanh. Bộ kiểm này KHÔNG xem trạng thái đơn, nên chạy thêm `CI=1 npx wrangler d1 execute tourdao-sales-db --remote --command "SELECT status, count(*) AS n FROM orders GROUP BY status"` và ghi kết quả: chỉ được có `draft`/`confirmed`/`cancelled`. Trigger không kiểm dòng cũ, nhưng giá trị lạ nghĩa là đã có đường ghi ngoài mã, phải hỏi chủ dự án trước khi áp. Ghi điểm khôi phục D1 Time Travel: `npx wrangler d1 time-travel info tourdao-sales-db`.
3. `npm test` + `npm run typecheck` + `npm run test:e2e` xanh trên đúng commit sẽ áp.

**B. THỨ TỰ**
1. `CI=1 npm run db:migrate:remote`. Migration không đổi hành vi mã nên **không cần** `wrangler deploy` đi kèm — **chỉ đúng khi `0017` là migration DUY NHẤT chưa áp** (đã xác nhận ở A.1); `db:migrate:remote` áp MỌI migration đang chờ trong một lượt, nên nếu còn migration khác (ví dụ đổi hành vi mã) đi cùng thì phải quay về trình tự triển khai đầy đủ của HANDOFF-N1 (cổng chỉ-đọc, `npm test`/`typecheck`/e2e, áp migration rồi `wrangler deploy` NGAY, kiểm sau deploy) chứ không được bỏ qua `wrangler deploy`.
2. Kiểm sau áp (chỉ đọc): `CI=1 npx wrangler d1 execute tourdao-sales-db --remote --command "SELECT name FROM sqlite_master WHERE type='trigger' AND name IN ('orders_status_transition','audit_log_no_update','audit_log_no_delete')"` → 3 dòng — riêng câu này đã đủ chứng minh cả ba trigger tồn tại, không cần bước ghi nào khác. Thử tay một lần xác nhận + huỷ đơn thử trên app là **tuỳ chọn, chủ dự án quyết** (đây là thao tác GHI thật trên production: không có xoá cứng nên đơn thử này VĨNH VIỄN còn trong dữ liệu — chỉ trạng thái đổi `draft → confirmed → cancelled`; cần một dịch vụ có đủ thông tin chuyến để xác nhận được). `audit-invariants --db remote` xanh.
3. Ghi trạng thái vào đầu tệp này (mã, điểm Time Travel, kết quả các kiểm trên; không ghi vào `CLAUDE.md`).

**C. Hoàn tác:** chỉ khi chủ dự án ra lệnh rõ trong phiên đó — đây là thao tác GHI lên D1 remote.
1. Gỡ cả ba trigger bằng MỘT lệnh execute (ba câu `DROP TRIGGER`, chạy được trong cùng lời gọi):
   ```
   CI=1 npx wrangler d1 execute tourdao-sales-db --remote --command "DROP TRIGGER IF EXISTS orders_status_transition; DROP TRIGGER IF EXISTS audit_log_no_update; DROP TRIGGER IF EXISTS audit_log_no_delete;"
   ```
2. Lệnh trên **không** gỡ dòng `0017_order_status_audit_guards` khỏi bảng `d1_migrations` — migration vẫn được ghi là đã áp, nên một lần `db:migrate:remote` sau đó KHÔNG áp lại `0017` và KHÔNG dựng lại ba trigger. Muốn dựng lại, phải tạo MỘT MIGRATION MỚI (số kế tiếp sau migration cuối cùng đang có trong `migrations/` — hiện là sau `0018`, không phải áp lại `0017`) có cùng nội dung `CREATE TRIGGER`.
3. Sau khi gỡ, kho mã (test/kiến trúc) vẫn coi như production có ba trigger này — không có kiểm máy nào phát hiện lệch — nên PHẢI ghi ngay vào mục "TRẠNG THÁI TRIỂN KHAI" ở đầu tệp này: ngày gỡ, lý do, và rằng production hiện KHÔNG có ba trigger bảo vệ dù `0017` còn nằm trong `d1_migrations`.

## Lần phát hành kế tiếp: `0018` + mã N2 lát 1 (người đặt trên đơn) — RUNBOOK

Chủ dự án quyết và TỰ CHẠY các lệnh ghi lên remote (`wrangler d1 migrations apply --remote`, `wrangler deploy`) — `CLAUDE.md` §8: AI không tự chạy các lệnh này. Mã: `migrations/0018_orders_booker_party.sql` (chỉ THÊM cột `orders.booker_party_id` TEXT NULL + FK `pty_party(id)` NO ACTION + chỉ mục `orders_booker_party_idx`) **cùng với mã N2 lát 1** (`src/shared/booker.ts`/`party-id.ts`, `resolveBooker`, route `PUT /api/orders/:id/booker`, `OrderDto.bookerPartyId/bookerName`, giao diện `web/booker-picker.ts`/`web/booker-sheet.ts`). Đặc tả: `docs/superpowers/specs/2026-09-21-n2-lat-1-khach-tren-don.md` (§13 ghi hai lệch đặc tả có chủ ý). Kế hoạch thi công + ruling: `docs/superpowers/plans/2026-09-21-n2-lat-1-khach-tren-don.md`. ADR: `docs/adr/ADR-0011-khach-tren-don-ngoai-le-quyen.md`.

**KHÁC lần phát hành `0017`: lần này CÓ đổi mã (route mới, `OrderDto` có trường mới, giao diện mới) nên PHẢI `wrangler deploy` NGAY sau khi áp migration** — không được tách rời hai bước như `0017` (migration không đổi hành vi mã nên `0017` không cần deploy đi kèm; `0018` thì cần).

**A. TRƯỚC khi áp (chỉ đọc)**
1. Cổng chỉ-đọc: `CI=1 npx wrangler d1 migrations list tourdao-sales-db --remote` (nhìn TÊN). Kỳ vọng CHỈ thấy `0018_orders_booker_party` là migration chưa áp (xác nhận `0017_order_status_audit_guards` đã áp — xem "TRẠNG THÁI TRIỂN KHAI" đầu tệp).
2. `node scripts/audit-invariants.mjs --db remote` xanh. Ghi điểm khôi phục D1 Time Travel: `npx wrangler d1 time-travel info tourdao-sales-db`.
3. `npm test` (kỳ vọng 424/424) + `npm run typecheck` (0 lỗi) + `npm run build:web` + `npm run test:e2e` (kỳ vọng `E2E: 16/16 kịch bản xanh`, thêm kịch bản `booker` + `audit-invariants --strict`) xanh trên đúng commit sẽ deploy. Đã chạm `web/order-form.ts`, `web/order.ts` → chạy lại ba `docs/evidence/2026-09-20-a2/kich-ban/a2-smoke-*.mjs`; đã chạm khối "Người phụ trách"/`web/handler-sheet.ts` gián tiếp qua `web/order.ts` → chạy lại `docs/evidence/2026-09-21-v1-0/kich-ban/v1-nguoi-phu-trach.mjs` (cách chạy: `tests/e2e/README.md`).

**B. THỨ TỰ**
1. `CI=1 npm run db:migrate:remote` (áp `0018` — chỉ ADD COLUMN + CREATE INDEX, không backfill, không cổng dữ liệu riêng như `0014`), **ngay sau đó** `CI=1 npx wrangler deploy` trong cùng lượt làm việc. Mã cũ (nếu deploy trễ) vẫn chạy được với cột mới vì chỉ `SELECT o.*` (không liệt kê cột) — nhưng đừng dựa vào đó để trì hoãn, cứ deploy ngay theo đúng quy tắc chung.
2. Kiểm sau deploy (chỉ đọc): `GET /order-form` 200; `GET /api/orders/:id` (đăng nhập, một đơn bất kỳ) trả `bookerPartyId`/`bookerName` (đơn cũ: cả hai `null` — đúng, lát 2 mới backfill; `GET /api/orders` liệt kê KHÔNG có hai trường này — `OrderSummaryDto` không mang người đặt); `node scripts/audit-invariants.mjs --db remote` xanh (không có bất biến riêng cho `booker_party_id`); `/sw.js` `no-store`; 11 trang 200. Lập một đơn thử có gắn/không gắn hồ sơ khách là **thao tác GHI thật**, KHÔNG bắt buộc — chủ dự án quyết (tương tự mục D của runbook v1.0).
3. Ghi trạng thái (mã, điểm Time Travel, kết quả kiểm trên) vào mục "TRẠNG THÁI TRIỂN KHAI" đầu tệp này (thay mục "CHỜ TRIỂN KHAI — N2 lát 1"). `CLAUDE.md` mới không ghi hiện trạng production.

**C. Hoàn tác:** chỉ khi chủ dự án ra lệnh rõ trong phiên đó — đây là thao tác trên production (Worker, không GHI D1 remote nếu chỉ lùi Worker, xem dưới).
- **Lùi Worker về phiên bản trước `0018`:** AN TOÀN, không mất dữ liệu — mã cũ chỉ `SELECT o.*` (không liệt kê cột) nên bỏ qua cột `orders.booker_party_id` mới; câu `UPDATE orders` của mã cũ không nhắc tên cột này nên KHÔNG BAO GIỜ đụng tới nó, các liên kết người đặt đã gắn bằng mã mới (nếu có) vẫn còn nguyên trong cột, chỉ không hiển thị/sửa được nữa cho tới khi deploy lại mã mới. Redeploy bằng `wrangler deploy` phiên bản Worker trước đó (Cloudflare Dashboard → Deployments, hoặc `wrangler rollback` nếu dùng).
- **KHÔNG xoá cột `orders.booker_party_id`:** không có migration "contract" nào gỡ cột này ở lát 1 — hoàn tác chỉ là lùi mã, không xoá dữ liệu. Muốn gỡ cột phải là một migration mới, riêng, sau khi chắc chắn không hoàn tác nữa (ngoài phạm vi runbook này).
- **Hồ sơ khách được TẠO trong lúc mã mới còn chạy** (qua "tạo hồ sơ mới" khi lập/sửa đơn) vẫn còn nguyên ở `pty_party`/`pty_person` sau khi lùi Worker — không tự xoá; muốn ngưng dùng thì vào `/parties` ngưng hoạt động tay (đây là thao tác GHI, chủ dự án quyết).
- Ghi việc hoàn tác (ngày, lý do, phiên bản Worker đã lùi về) vào mục "TRẠNG THÁI TRIỂN KHAI" đầu tệp này.

**Lưu ý cho chủ dự án — service worker cache `order-form.js` cũ trên iPhone đã cài PWA:**
Nếu một máy vẫn đang chạy bản `order-form.js` CŨ (từ trước lần deploy này, do service worker phục vụ cache stale-while-revalidate — như mục B của runbook v1.0 đã nói) và người dùng SỬA một đơn NHÁP đã có người đặt bằng máy đó, request `PUT /api/orders/:id` gửi đi sẽ KHÔNG có `bookerPartyId` cũng không có `newBooker` (mã cũ không biết hai trường này). Sau đợt sửa cuối cùng trước khi lên production: máy chủ, trên đúng đường `PUT /api/orders/:id`, phát hiện thân yêu cầu vắng CẢ HAI khoá này và **GIỮ NGUYÊN** người đặt đang lưu trên đơn (không coi là bỏ gắn) — không gọi lại `resolveBooker` để tránh 400 nếu hồ sơ giữ lại vừa bị ngưng trong lúc đó; `bookerPartyId: null` tường minh (client mới, người dùng chủ động bấm "Bỏ gắn") vẫn bỏ gắn như thường. Rủi ro còn lại: không có — một client cũ sửa đơn nháp đã gắn khách sẽ giữ nguyên người đặt, chỉ mất khả năng ĐỔI người đặt cho tới khi mở lại app (service worker tự cập nhật `order-form.js` mới nhờ `BUILD_ID` đổi mỗi lần deploy, như cơ chế Turnstile ở v1.0) — không còn đường âm thầm gỡ hồ sơ khách. `POST /api/orders` và `PUT /api/orders/:id/booker` không đổi hành vi (vắng cả hai khoá vẫn là "không gắn"/"không đổi" như trước, đúng nghiệp vụ của hai đường đó).

## Lần phát hành kế tiếp: `0023` (đăng nhập nhanh bằng Face ID / passkey, ADR-0016) — RUNBOOK

Chủ dự án quyết và TỰ CHẠY các lệnh ghi lên remote (`wrangler d1 migrations apply --remote`, `wrangler deploy`) — `CLAUDE.md` §8: AI không tự chạy các lệnh này; mục này chỉ chuẩn bị và liệt kê NGUYÊN LỆNH. Mã: `migrations/0023_auth_passkey.sql` (chỉ THÊM bảng `aut_passkey`, KHÔNG đổi bảng cũ) **cùng với mã module `auth`/`accounts`** (10 route mới — 2 công khai đăng nhập, 7 tự phục vụ, 1 admin, xem `docs/SYSTEM-DESIGN.md` §7) và giao diện (`web/passkey.ts`, nút Face ID ở `web/login.ts`, mục Face ID ở `web/account.ts`, nút gỡ cho quản trị ở `web/staff.ts`). Đặc tả: `docs/superpowers/specs/2026-09-23-passkey-design.md`; kế hoạch: `docs/superpowers/plans/2026-09-23-passkey.md`. ADR: `docs/adr/ADR-0016-*.md`.

**Giống lần phát hành `0018`: lần này CÓ đổi mã (route mới, giao diện mới) nên PHẢI `wrangler deploy` NGAY sau khi áp migration** — không tách rời hai bước.

**Cấu hình mới, KHÔNG có bí mật mới:** `PASSKEY_RP_ID` = `booking.tourdao.vn`, `PASSKEY_ORIGIN` = `https://booking.tourdao.vn` — cả hai đã có sẵn trong `wrangler.jsonc` (`vars`, đi CÙNG mã khi deploy, không cần `wrangler secret put` riêng, khác Turnstile). Thiếu tính năng nào phía nhân viên trước khi deploy hoàn tất: nút Face ID không hiện (an toàn, không lỗi).

**Điều kiện tiên quyết:** commit sẽ deploy là `main` ĐÃ GỘP nhánh này, gồm cả "8b" (ngưng tài khoản gỡ Face ID trong cùng lô ghi, chủ chọn A-4 phương án 1 — đã làm trên nhánh, cần qua kiểm độc lập trước khi gộp).

**Cách chạy (từ 2026-09-23, trong ứng dụng Terminal của macOS):** sau khi làm tay kịch bản Chrome ở A.3 (e2e đủ bộ thì `npm run trien-khai` tự chạy), gộp và đẩy bằng `npm run day-len -- worktree-thi-cong-passkey` (bảng tóm tắt sẽ liệt kê `0023_auth_passkey.sql` là migration mới), rồi triển khai bằng `npm run trien-khai` — lệnh làm thay A.1, A.2, B.1, phần `audit-invariants` của B.2 và in khối cho B.4 (xem mục "Đẩy lên GitHub và triển khai: HAI LỆNH" ở trên). **Lệnh tự chặn nếu `0023` chưa áp:** nó đọc `migrations list --remote`, thấy `0023` còn chờ thì hỏi áp TRƯỚC khi hỏi deploy; trả lời `k` là không deploy; áp lỗi là không deploy. Chỉ trường hợp đã áp rồi mà trả lời `k` ở câu deploy thì lệnh in cảnh báo đỏ kèm lệnh deploy — khi đó phải deploy NGAY. Các bước A/B dưới đây giữ làm bảng giải thích.

**A. TRƯỚC khi áp (chỉ đọc)**
1. Cổng chỉ-đọc: `CI=1 npx wrangler d1 migrations list tourdao-sales-db --remote` (nhìn TÊN). Kỳ vọng CHỈ thấy `0023_auth_passkey.sql` là migration chưa áp (đối chiếu 2026-09-23: đúng như vậy — mọi migration khác đã lên production, `0019` cố ý bỏ trống chờ B5). **B5 (`staff_party_required`) KHÔNG được có mặt trong `migrations/` ở lần phát hành này.**
2. Ghi điểm khôi phục D1 Time Travel: `npx wrangler d1 time-travel info tourdao-sales-db`. **KHÔNG chạy `audit-invariants --db remote` ở bước này:** bộ kiểm có `R-AUT-1` đọc bảng `aut_passkey`, bảng này chưa tồn tại trước khi áp `0023` nên script thoát mã 2 ("không chạy được", không phải "dữ liệu sạch"). Bất biến chỉ chạy ở bước B.2, sau khi áp.
3. `npm test` (kỳ vọng **545/545** trên đầu nhánh `worktree-thi-cong-passkey` sau đợt bổ sung 2026-09-23 — gồm 4 test của `R-AUT-1`, 4 test "tắt ⇒ mọi route passkey 503" ở `src/passkey-off.test.ts`, 5 test 8b ở `src/modules/accounts/patch-staff.test.ts`; con số SẼ ĐỔI khi gộp với `main` nếu `main` đã có thêm test — lấy số `npm test` của chính commit gộp làm chuẩn) + `npm run typecheck` (0 lỗi) + `npm run build:web` + `npm run test:e2e` (đủ bộ, đuôi `audit-invariants --strict`) xanh trên đúng commit sẽ deploy — chạy trên `main` ĐÃ GỘP nhánh này, không phải trên worktree. Đã chạm `web/login.ts`, `web/account.ts`, `web/staff.ts` → chạy lại kịch bản Chrome `docs/evidence/2026-09-23-passkey/kich-ban/passkey-smoke.mjs` VÀ ba kịch bản cũ hay đụng (`v1-dang-nhap.mjs`, `v1-bao-tri.mjs`, `dot-c-smoke.mjs` — các kịch bản này tự chạy `wrangler dev` riêng nên phải TỰ ghi đè `PASSKEY_RP_ID:`/`PASSKEY_ORIGIN:` rỗng, xem công thức r của `docs/CHANGE-GUIDE.md`, nếu không lời mời Face ID xen vào làm hồi quy).

**B. THỨ TỰ**
1. `CI=1 npm run db:migrate:remote` (áp `0023` — chỉ `CREATE TABLE`/`CREATE INDEX`, không backfill, không cổng dữ liệu riêng), **ngay sau đó** `CI=1 npx wrangler deploy` trong cùng lượt làm việc.
2. Kiểm sau deploy (chỉ đọc): `GET https://booking.tourdao.vn/api/auth/config` có `"passkey":true`; `node scripts/audit-invariants.mjs --db remote` — **kỳ vọng XANH HOÀN TOÀN, kể cả `R-AUT-1`** (8b: ngưng tài khoản luôn gỡ Face ID trong cùng lô ghi). Bất kỳ bất biến nào đỏ, kể cả `R-AUT-1`, là lỗi thật: dừng, báo, cân nhắc hoàn tác ở mục C; KHÔNG nới bất biến; `migrations list --remote` "No migrations to apply"; `/sw.js` `no-store`; 11+ trang 200.
3. **Chủ tự thử trên iPhone thật** (thao tác của người, không phải AI): bật Face ID ở trang Tôi, đăng xuất, đăng nhập lại bằng Face ID, gỡ. Ghi lại kết quả (ảnh/mô tả) vào `docs/evidence/2026-09-23-passkey/`.
4. Ghi trạng thái (mã, điểm Time Travel, kết quả kiểm trên) vào mục "TRẠNG THÁI TRIỂN KHAI" đầu tệp này (thay mục "CHỜ TRIỂN KHAI — Đăng nhập nhanh bằng Face ID / passkey").

**C. Hoàn tác:** chỉ khi chủ dự án ra lệnh rõ trong phiên đó.
- **Tắt tính năng mà KHÔNG lùi mã:** xoá hai dòng `PASSKEY_RP_ID`/`PASSKEY_ORIGIN` khỏi `vars` của `wrangler.jsonc` rồi `wrangler deploy` lại — mọi route passkey (cả 10, kể cả xem danh sách và gỡ — người dùng KHÔNG tự gỡ được, quản trị viên cũng KHÔNG gỡ hộ được qua nút "Gỡ Face ID" khi đang tắt; muốn thu hồi thì đặt lại PIN, vì `reset-pin` vẫn gỡ hết Face ID dù tắt) trả 503 `passkey_unavailable`, nút Face ID biến mất khỏi giao diện (đọc `GET /api/auth/config` → `passkey: false`), bảng `aut_passkey` GIỮ NGUYÊN dữ liệu (không mất Face ID đã bật, bật lại `vars` là dùng được ngay).
- **Lùi Worker về phiên bản trước `0023`:** AN TOÀN — mã cũ không biết bảng `aut_passkey` nên không bao giờ đọc/ghi nó; bảng mới bị "treo" vô hại cho tới khi deploy lại mã mới.
- **KHÔNG xoá bảng `aut_passkey`:** không có migration "contract" nào gỡ bảng này ở lần phát hành này.
- Ghi việc hoàn tác (ngày, lý do) vào mục "TRẠNG THÁI TRIỂN KHAI" đầu tệp này.

## Lần phát hành kế tiếp: `0024` (mô hình người–vai–quyền, ADR-0018, GĐ1) — RUNBOOK

Chủ dự án quyết và TỰ CHẠY các lệnh ghi lên remote (`wrangler d1 migrations apply --remote`, `wrangler deploy`) trong ứng dụng Terminal của macOS — `CLAUDE.md` §8: AI không tự chạy các lệnh này; mục này chỉ chuẩn bị và liệt kê NGUYÊN LỆNH, không phải lệnh để AI gõ. Mã: `migrations/0024_vai_quyen_mac_dinh.sql` **cùng với mã** module `staff`/`accounts`/`parties` (11 vai, trang Nhân viên chọn vai, route `GET/PUT /api/staff/:id/roles`) và giao diện (`web/role-picker.ts`, `web/staff.ts`, `web/parties.ts`). Đặc tả: `docs/superpowers/specs/2026-09-24-mo-hinh-nguoi-vai-quyen-design.md`; kế hoạch: `docs/superpowers/plans/2026-09-24-mo-hinh-vai-gd0-gd1.md`; ADR: `docs/adr/ADR-0018-mo-hinh-nguoi-vai-quyen.md`.

**Migration `0024` CHỈ THÊM** — cột `pty_role_type.role_group`, 10 dòng vai mới trong `pty_role_type` (vai thứ 11, "Kế toán" `ACCOUNTANT`, dùng lại dòng có sẵn — chỉ gán nhóm INTERNAL), bảng `stf_permission_adjustment`, view `v_pty_open_role_group`, hai trigger CSDL (LC-1, LC-3). **Không đổi quyền của bất kỳ tài khoản nào đang có** — không có câu nào tự tính lại quyền cho tài khoản chưa được gán vai mới; route quyền cũ (`PUT /api/staff/:id/permissions`) vẫn chạy y như trước cho tài khoản chưa gán vai.

**Trước khi deploy — một lệnh chỉ đọc, chủ dự án tự chạy, để biết trước có bao nhiêu tài khoản sẽ đổi cách quản lý (không đổi quyền):** hồ sơ đang giữ vai "Kế toán" (mã cũ `ACCOUNTANT`) không gắn với một địa điểm cụ thể, đang mở — sau khi áp `0024`, các tài khoản này sẽ được đọc là đã có vai mô hình mới (vai nhóm INTERNAL, spec §4 "ACCOUNTANT dùng lại"), tức trở thành "role-managed": sửa quyền của họ sau đó phải qua trang Nhân viên, route quyền cũ trả 409 thay vì áp dụng — QUYỀN THỰC TẾ của họ không đổi một ô nào.

```
npx wrangler d1 execute tourdao-sales-db --remote --command "SELECT (s.id IS NOT NULL) AS co_tk, (r.location_id IS NOT NULL) AS gan_noi, (r.valid_to_date IS NOT NULL) AS co_ngay_kt, count(*) FROM pty_party_role r LEFT JOIN staff s ON s.party_id = r.party_id WHERE r.role_type_code='ACCOUNTANT' AND (r.valid_to_date IS NULL OR r.valid_to_date >= date('now','+7 hours')) GROUP BY 1,2,3"
```

Cách đọc: mỗi dòng là một nhóm dòng vai "Kế toán" còn hiệu lực — `co_tk` = 1 là hồ sơ đã có tài khoản; chỉ nhóm `gan_noi` = 0 VÀ `co_ngay_kt` = 0 mới được đọc là vai mô hình mới (nhóm có `co_tk` = 1 là số tài khoản đổi cách quản lý; nhóm `co_tk` = 0 là hồ sơ chưa có tài khoản — khi tạo tài khoản cho họ, trang Nhân viên bắt chọn cả vai Kế toán); các nhóm còn lại (gắn nơi, hoặc có ngày kết thúc) KHÔNG được mô hình mới nhìn thấy — xem nợ (a) ở mục "Việc còn treo".

(Dùng `--command`, KHÔNG dùng `--file`: đường `--file` đi qua cổng nhập khác, từ chối xác thực OAuth — xem nhật ký thi công `docs/superpowers/plans/2026-09-24-mo-hinh-vai-thi-cong-nhat-ky.md`.)

**Các bước phát hành — CHỦ DỰ ÁN tự gõ trong ứng dụng Terminal của macOS, đứng ở thư mục gốc repo (`tourdao-sales`, KHÔNG phải thư mục worktree); AI không chạy các lệnh này (`CLAUDE.md` §8):**
1. Gộp và đẩy nhánh lên `main`:
```
npm run day-len -- gd1-mo-hinh-vai
```
2. Chạy toàn bộ dây chuyền triển khai (cổng chỉ-đọc, kiểm phiên bản, điểm khôi phục, test, migration `0024`, deploy, kiểm sau deploy):
```
npm run trien-khai
```

**Hoàn tác — chỉ khi chủ dự án quyết:** nếu lùi Worker về bản cũ mà GIỮ `0024` (migration không lùi được), (1) tài khoản Thực tập sinh mất mọi quyền truy cập (mã cũ không biết quyền Thực tập — hỏng theo hướng an toàn), và (2) route Hồ sơ cũ sẽ lại nhận gán 10 mã vai mới cho hồ sơ (bản cũ không biết nhóm vai tài khoản). Vì vậy không tự lùi; chủ dự án cân nhắc rồi quyết.

**Sau khi áp `0024`:**
1. `CI=1 npx wrangler d1 migrations list tourdao-sales-db --remote` (nhìn TÊN) → sạch, không còn migration chờ.
2. `node scripts/audit-invariants.mjs --db remote` (chỉ đọc) → **R-LC-1 và R-LC-3 phải = 0 vi phạm.** Kiểm "thông tin" (mức nhẹ hơn, không `--strict`) có thể cảnh báo — không đỏ khi không chạy `--strict`; chạy `--strict` riêng nếu muốn xem đủ.
3. **KHÔNG gán vai hàng loạt.** Chưa có bảng đối chiếu "tài khoản nào nên mang vai nào" — việc đó thuộc đặc tả §14 giai đoạn 2 (chưa làm). Sau khi 0024 lên production, mọi tài khoản (kể cả các dòng "Kế toán" đếm được ở bước trên) vẫn hoạt động y như trước cho tới khi có người vào trang Nhân viên gán vai TỪNG tài khoản một, có xem trước quyền trước khi lưu.

**Báo trước nhân viên (trước khi bấm deploy, không phải sau):**
- Nhãn quyền "Super Admin" đổi tên thành **"Toàn quyền"**.
- Chỉ tài khoản **Toàn quyền** mới cấp được quyền **Quản trị** cho người khác (trước đây Quản trị cũng cấp được).
- Trang Hồ sơ (giao diện) không còn cho CHỌN thêm vai kiểu cũ "Hướng dẫn viên"/"Bán hàng"/"Đại lý"/"Nhân sự" (migration `0024` chỉ đặt `active = 0` cho 4 mã này, không đổi nhóm — máy chủ CHƯA chặn gán mới qua API, chỉ giao diện ẩn lựa chọn) — hồ sơ đã có sẵn các vai này KHÔNG bị đổi.

## Lần phát hành kế tiếp: Thông báo màn hình khoá / Web Push (ADR-0036, migration `0026`) — RUNBOOK

Chủ dự án quyết và TỰ CHẠY mọi lệnh ghi lên remote (`wrangler d1 migrations apply --remote`, `wrangler deploy`, `wrangler secret put/delete`) trong ứng dụng Terminal của macOS — `CLAUDE.md` §8: AI không tự chạy các lệnh này; mục này chỉ chuẩn bị và liệt kê NGUYÊN LỆNH. Mã: `migrations/0026_thong_bao_may.sql` (chỉ THÊM bảng `ntf_push_sub`) cùng mã module `thongbao` (địa chỉ máy, ký VAPID, gửi chia lô qua `BangTin`), giao diện (`web/push-ui.ts`, mục "Thông báo trên điện thoại" ở `web/account.ts`, `web/shell.ts#logout`, `web/sw/sw.ts`). Đặc tả: `docs/superpowers/specs/2026-09-27-thong-bao-he-thong-design.md` §9 (+ §9.5 "Lệch có ghi"). ADR: `docs/adr/ADR-0036-thong-bao-man-hinh-khoa.md`. Kế hoạch: `docs/superpowers/plans/2026-09-27-thong-bao-luot-2-web-push.md`. Hướng dẫn chi tiết cho chủ (lời thường, từng bước, kèm kịch bản thử tay 10 bước trên iPhone thật): **`docs/HUONG-DAN-BAT-THONG-BAO-DIEN-THOAI.md`** — mục này chỉ tóm tắt phần triển khai kỹ thuật, không lặp lại kịch bản thử tay.

**Có gì KHÁC các lần phát hành trước (đọc kỹ):**
1. **Triển khai làm HAI LƯỢT deploy, cách nhau một khoảng thời gian** (giống thứ tự đặt `TURNSTILE_SECRET_KEY` ở bản v1.0, lý do giống nhau: service worker cũ còn cache trên máy nhân viên):
   - **Lượt A** — mã lượt 2 + migration `0026`, **CHƯA có** `VAPID_PUBLIC_KEY` trong `wrangler.jsonc`: đi qua `npm run day-len` + `npm run trien-khai` như một lần phát hành bình thường. Sau lượt A, mục "Thông báo trên điện thoại" ở trang Tôi **vẫn ẩn ở mọi tài khoản** (thiếu khoá — không lỗi); service worker mới (có sẵn `push`/`notificationclick`) đã có mặt trên máy sau khi nhân viên mở app một lần.
   - **Chờ vài ngày** để phần lớn nhân viên/đối tác mở app ít nhất một lần (cùng bẫy Turnstile: service worker cũ không có, không thể bật thông báo cho tới khi cập nhật).
   - **Bước của chủ (một mình, không cần AI):** chạy lệnh tạo khoá VAPID (in ở `docs/HUONG-DAN-BAT-THONG-BAO-DIEN-THOAI.md` bước 3) — lệnh này in dòng "KHOA CONG KHAI: …" ra màn hình VÀ đặt luôn `VAPID_PRIVATE_KEY` bằng `wrangler secret put` (không bao giờ hiện khoá bí mật). Chủ đưa đúng dòng "KHOA CONG KHAI" đó cho AI (phiên nào cũng được, kể cả phiên mới).
   - **Lượt B** — AI thêm dòng khoá công khai vào `vars.VAPID_PUBLIC_KEY` của `wrangler.jsonc` (không phải bí mật), commit, rồi chủ chạy lại `npm run day-len` + `npm run trien-khai` (KHÔNG có migration mới ở lượt này). Sau lượt B, mục "Thông báo trên điện thoại" hiện ra cho mọi tài khoản đang hoạt động.
2. **CHỈ MỘT bí mật mới, KHÔNG có bí mật nào khác:** `VAPID_PRIVATE_KEY`, đặt đúng MỘT LẦN bằng lệnh tạo khoá (đặt sớm hơn — trước lượt B — không sao, vì thiếu khoá công khai thì tính năng vẫn ẩn). **Tuyệt đối không chạy lệnh tạo khoá hai lần** (một lần "để xem khoá công khai", một lần "để đặt bí mật") — mỗi lần sinh MỘT CẶP MỚI, hai lần sẽ lệch cặp và mọi lần gửi bị từ chối âm thầm (403), xem `docs/CHANGE-GUIDE.md` bẫy 47.
3. **Cách kiểm khoá công khai/bí mật có KHỚP nhau không (sau lượt B):** `khoaVapid` (`src/shared/web-push.ts`) tự tính lại khoá công khai từ khoá bí mật và so khớp — lệch cặp thì coi như CHƯA CÓ khoá (trả `null`), giống hệt lúc thiếu khoá: mục "Thông báo trên điện thoại" ở trang Tôi vẫn ẨN dù đã đặt xong cả hai. Vì vậy cách kiểm đơn giản nhất là mở trang Tôi bằng BẤT KỲ tài khoản nào sau lượt B: **mục đó XUẤT HIỆN = khớp, xong.** Không hiện dù chắc chắn đã đặt đủ hai khoá = lệch cặp (thường do chạy lệnh tạo khoá quá một lần) — làm lại đúng Bước 3+4 của `docs/HUONG-DAN-BAT-THONG-BAO-DIEN-THOAI.md` bằng một cặp khoá MỚI. Muốn xem thêm chi tiết (không bắt buộc): `npx wrangler tail --format pretty` lọc dòng `vapid_khoa_lech` — thấy dòng này nghĩa là máy chủ vừa từ chối vì lệch cặp.
4. **Không đổi bí mật/cấu hình nào khác** ngoài `VAPID_PUBLIC_KEY`/`VAPID_PRIVATE_KEY`. Không đổi `vars` khác, không đổi `durable_objects`/`migrations` của Bảng tin.
5. **Tắt tạm — hai cách, sửa 2026-09-28 (chi tiết + lời thường cho chủ: `docs/HUONG-DAN-BAT-THONG-BAO-DIEN-THOAI.md` mục "Tắt tạm"):** Cloudflare KHÔNG cho đọc lại bí mật đã đặt — `wrangler secret delete` xoá VĨNH VIỄN, không "đặt lại là dùng được ngay" (câu cũ ở đây SAI, đã sửa). **Cách A (không nghi lộ, chỉ tạm dừng):** AI tạm bỏ dòng `VAPID_PUBLIC_KEY` khỏi `wrangler.jsonc`, day-len + triển khai như bình thường — giữ NGUYÊN cặp khoá, bật lại chỉ cần thêm đúng dòng đó trở lại rồi deploy lần nữa, không ai phải bấm "Bật" lại. **Cách B (nghi lộ hoặc cần tắt NGAY, không chờ deploy):** `npx wrangler secret delete VAPID_PRIVATE_KEY` (đứng ở thư mục gốc repo) — lệnh này HỎI xác nhận `y/N`, phải gõ `y` rồi Enter. Sau khi xoá thật: mọi lần gửi thôi chạy (thoát sớm ở `dayGoCua`, không lỗi), mục "Thông báo trên điện thoại" biến mất khỏi giao diện ở lần tải trang kế tiếp (`GET /api/account/thong-bao/may` trả `khoa: null`), bảng `ntf_push_sub` GIỮ NGUYÊN dữ liệu nhưng cặp khoá đã MẤT VĨNH VIỄN — bật lại phải làm lại Bước 3+4 với cặp khoá MỚI, và MỌI người đã từng bật phải tự bấm "Bật" lại một lần (nay làm được ổn định, không còn kẹt lỗi — xem điểm 6).
6. **Đổi cặp khoá VAPID (bắt buộc sau Cách B, hoặc khi nghi lộ) làm MỌI máy đã bật phải bấm "Bật" lại** (địa chỉ cũ không còn hợp lệ với khoá mới) — sửa 2026-09-28: trước đây bước bấm lại này có thể kẹt lỗi mãi nếu máy còn nhớ khoá cũ (`InvalidStateError` khi `subscribe()` với khoá khác cái đang có); nay `web/account.ts` tự huỷ subscription cũ trước khi đăng ký khoá mới, nên bấm "Bật" lại luôn thành công. Vẫn chỉ đổi khoá khi thật sự cần (nghi lộ, hoặc theo Cách B) — không làm tuỳ tiện, vì luôn buộc mọi người bấm lại.

**Trước khi phát hành (AI làm, chủ đọc lướt):** bước A.0 (công thức t) làm **HAI LẦN riêng** vì đây là hai lượt deploy:
- **A.0 của Lượt A** (mã lượt 2, khoá còn ẩn): một gạch `doi` chung, kiểu "Cải thiện độ ổn định và an toàn bên trong, không đổi cách dùng." (đúng mẫu công thức t khi chưa có gì người dùng THẤY được — nút còn ẩn tới Lượt B).
- **A.0 của Lượt B** (chỉ đổi `wrangler.jsonc`, thêm khoá công khai): mới thật sự thêm mục tả tính năng, ví dụ hai gạch `moi`: "Bật được thông báo rung trên điện thoại ở trang Tôi, kể cả khi đang khoá màn hình." / "Ai cũng bật được, kể cả tài khoản Đối tác; bấm vào thông báo mở ngay đúng trang liên quan." (dưới 160 ký tự, không chữ kỹ thuật — kiểm bằng `changelogProblems` trước khi commit).
- **Số phiên bản của CẢ HAI lượt chốt LÚC gộp `main`, không đặt sẵn ở nhánh này** (`main` đã có bản `1.23` từ nhánh khác — `git log --oneline main -3`; số kế tiếp thật sự tính lúc `day-len` chạy, đọc `docs/HANDOFF-N1.md` mục "TRẠNG THÁI TRIỂN KHAI" + `src/shared/changelog.ts` của `main` LÚC ĐÓ).

`npm test`/`typecheck`/`test:e2e` xanh trên đúng commit sẽ deploy ở cả hai lượt. Kiểm độc lập (chỉ đọc): Task 1, Task 2+3 đã có (nhật ký thi công `.superpowers/sdd/thong-bao-luot-2/`); Task 4 và Task 5 **đã qua lượt rà cuối độc lập 2026-09-28** + lượt sửa gom đã được kiểm lại phạm vi (còn nợ ghi ở `docs/superpowers/plans/2026-09-27-thong-bao-luot-1-thi-cong-nhat-ky.md` mục lượt 2) — trước đây ghi "chưa có người kiểm" (việc lớn theo `CLAUDE.md` §3: đụng dữ liệu/quyền/triển khai/luật).

**Việc của CHỦ (AI không làm được):** chạy lệnh tạo khoá (Lượt A → chờ → khoá); kịch bản thử tay 10 bước trên iPhone thật ở `docs/HUONG-DAN-BAT-THONG-BAO-DIEN-THOAI.md` (bao gồm giờ yên lặng, đổi PIN thôi nhận, đăng xuất thôi nhận, tài khoản Đối tác) — ghi kết quả thật vào mục nhật ký phát hành (không ghi "đạt" khi chưa thử).

## Bảng tin (thông báo tức thì, ADR-0022) — ĐÃ PHÁT HÀNH bản 1.16 ngày 2026-09-26 — RUNBOOK

**Trạng thái: ĐÃ phát hành (1.16, 2026-09-26 17:03 giờ VN — xem mục "TRẠNG THÁI TRIỂN KHAI" ở đầu tệp).** Phần dưới là runbook đã dùng, giữ lại làm hướng dẫn điểm lùi và vận hành; các câu như "chưa gộp/chưa đẩy/chưa deploy" trong phần này là của thời điểm TRƯỚC phát hành. Chủ dự án quyết và TỰ CHẠY các lệnh đẩy/deploy trong ứng dụng Terminal của macOS (`CLAUDE.md` §8: AI không chạy); mục này chỉ chuẩn bị và liệt kê NGUYÊN LỆNH. Mô tả kỹ thuật: `docs/SYSTEM-DESIGN.md` §2, §3, §9, §11; công thức và bẫy: `docs/CHANGE-GUIDE.md` công thức v, bẫy 35–42; nhật ký thi công: `docs/superpowers/plans/2026-09-25-bang-tin-thi-cong-nhat-ky.md`; bằng chứng giao diện: `docs/evidence/2026-09-25-bang-tin/`; sổ hàng rào: `docs/SO-HANG-RAO.md`.

**Bảng tin là gì (một dòng):** khi một đồng nghiệp lập/nhận/giao/xác nhận/huỷ/sửa một đơn, mọi màn hình đang mở (danh sách đơn, Trang chủ, trang đơn, "Việc của tôi") tự cập nhật, kèm thông báo nhỏ với một số loại thay đổi — qua WebSocket tới MỘT Durable Object. Đối tác chỉ được làm mới màn hình, không có thông báo nhỏ.

**Có gì KHÁC các lần phát hành trước (đọc kỹ):**
1. **KHÔNG có migration D1.** `wrangler d1 migrations list` không đổi. Vì vậy `npm run trien-khai` bước 2 sẽ báo "No migrations to apply" — bình thường (suy từ cách hoạt động, chưa quan sát); bước 4 (Time Travel, hỏi áp migration) bị bỏ qua. Điểm khôi phục Time Travel của D1 KHÔNG liên quan tới lần này.
2. **CÓ migration Durable Object** (`migrations` ở `wrangler.jsonc`: tag `v1`, `new_sqlite_classes: ["BangTin"]`). Nó do CHÍNH `wrangler deploy` (bước 6 của `trien-khai`) tự áp — không có lệnh áp riêng (tài liệu Cloudflare); việc deploy có hỏi/báo gì thêm hay không thì **chưa kiểm** (mới chạy `wrangler dev`, chưa từng `wrangler deploy` với migration Durable Object). Đây là **cửa MỘT chiều mềm**: đọc mục "Điểm lùi" ngay dưới trước khi gõ lệnh.
3. **Không đổi bí mật, không đổi `vars`** của production (không `wrangler secret put`, không sửa `vars`). Không đặt `BANG_TIN_HAN_GIAY` (production dùng mặc định 900 giây).
4. **CSP mới** (`wss://booking.tourdao.vn` ở `connect-src`, `public/_headers`) đi cùng tệp tĩnh, cùng lần deploy. Service worker không cache `/api/*` và không can thiệp WebSocket, nên đường bắt tay luôn đi thẳng tới Worker. Máy đã cài app nhận khung mới khi mở lại/tải lại app; trong lúc khung cũ còn trong bộ nhớ đệm, Bảng tin có thể chưa chạy thêm một lần mở (suy từ cách service worker làm việc — **chưa kiểm trên iPhone thật**); không phải lỗi máy chủ.
5. **Mỗi lần deploy (lần này và mọi lần sau) ngắt MỌI kết nối Bảng tin** (Cloudflare khởi động lại Durable Object). Trình duyệt tự nối lại trong 1–30 giây rồi tải lại dữ liệu — mọi màn hình đang mở tải lại gần như cùng lúc. Không phải sự cố.
6. **Chi phí:** chủ dự án đã xác nhận gói Workers TRẢ PHÍ (2026-09-21, `docs/SYSTEM-DESIGN.md` §12); ước tính của nghiên cứu (`docs/superpowers/specs/2026-09-25-thong-bao-tuc-thi-nghien-cuu.md` §3.6) là nằm trong gói hiện có. **Chưa kiểm** lại bảng giá/giới hạn Durable Object hiện hành trên tài khoản Cloudflare thật.

**Điểm lùi ĐỔI CÁCH (quan trọng):**
- Sau lần deploy này **KHÔNG `wrangler rollback` được** về bản trước: Cloudflare chặn rollback qua một thay đổi vòng đời lớp Durable Object (tài liệu Cloudflare, mục Rollbacks). Ghi mã bản Worker NGAY TRƯỚC lần deploy (`wrangler deployments list`) làm tham chiếu, nhưng đừng dùng `rollback` tới nó.
- **Deploy lại một commit CŨ (trước khi có lớp `BangTin`) bằng `wrangler deploy` cũng KHÔNG an toàn** — cùng lý do (bản cũ không khai lớp/binding/migration đang chạy). **Chưa kiểm** (tài liệu không nêu trường hợp này); đừng thử trên production.
- **Cách lùi tính năng khi cần:** chủ ra lệnh → AI chuẩn bị một commit từ `main` đã **GỠ route `GET /api/bang-tin` và lời gọi `batDauBangTin`** (`web/shell.ts`) nhưng **GIỮ** lớp `BangTin`, binding `BANG_TIN` và khối `migrations`; rồi `npm run trien-khai` như thường (mọi thao tác ghi đơn vẫn chạy; chỉ mất tự cập nhật). Gỡ hẳn lớp cần một migration `deleted_classes` (tag `v2`) — việc riêng, chủ duyệt, không làm trong lúc sự cố.
- Nếu chỉ MỘT phần có vấn đề: Bảng tin lỗi KHÔNG làm hỏng thao tác ghi đơn (phát tin bắn-và-quên, lỗi chỉ ghi dòng log `bang_tin_loi`); phía trình duyệt thoát lặng khi không nối được (chờ lùi tới 30 giây).

**Trước khi phát hành (AI làm, chủ đọc lướt):**
- **Bước A.0 — nhật ký thay đổi.** Mục nhật ký cần số phiên bản, mà số đó đặt LÚC phát hành (không đặt sẵn ở nhánh, vì nhánh khác có thể lấy trước): thêm MỘT mục vào ĐẦU `CHANGELOG` (`src/shared/changelog.ts`) với `version` = số kế tiếp sau số lớn nhất đang có ở `main` lúc đó (bản 1.15 đã có ở `main` và đã lên production khi nhánh gộp `main` 2026-09-26, nên số kế tiếp ít nhất là 1.16; nhưng KHÔNG đặt sẵn: đọc `src/shared/changelog.ts` và mục "TRẠNG THÁI TRIỂN KHAI" ở đầu tệp lúc phát hành, lấy số kế tiếp sau số lớn nhất đang có ở `main` LÚC ĐÓ), `date` = ngày phát hành, một gạch loại `moi`: **"Danh sách đơn, Trang chủ và trang đơn tự cập nhật khi đồng nghiệp nhận, giao, xác nhận hoặc huỷ đơn; có thông báo nhỏ trên màn hình."** (132 ký tự; đã kiểm bằng `changelogProblems`, không có lỗi). Sửa chuỗi kỳ vọng `formatReleaseLine` ở `src/shared/app-info.test.ts` cho khớp, cùng commit (công thức t). **ĐÃ LÀM ngày 2026-09-26 (theo lệnh phát hành của chủ): mục 1.16 đã có ở đầu `CHANGELOG`, chuỗi kỳ vọng ở `app-info.test.ts` đã đổi; `npm test` 909/909, `typecheck` 0 lỗi, `node scripts/kiem-phien-ban.mjs` ĐẠT (bản ở máy 1.16 mới hơn production 1.15). Nếu lúc chủ chạy `day-len` mà `main` đã có bản 1.16 do nhánh khác lấy trước thì phải đổi số theo đoạn trên.**
- **Đã chạy (ở các commit của từng task, xem nhật ký thi công):** `npm test`/`typecheck` xanh ở mọi task (906/906 lúc viết mục này); e2e đủ bộ 21/21 ở Task 7 (`a8cb321`–`d787f6c`, gồm kịch bản `bangtin`); từ Task 8 trở đi chỉ chạy `npm run test:e2e -- pwa` cùng kịch bản Chrome (`bang-tin-smoke.mjs` 36 ✓ 0 ✗ ở Task 10, sau `b8a7619`, các kịch bản cũ của trang bị chạm ở Task 8/9).
- **CÒN PHẢI làm trước khi phát hành (chưa có, đừng coi là đã đạt):** (1) ~~người kiểm độc lập (chỉ đọc) — Task 12~~ ĐÃ CÓ (2026-09-26): kết luận "ĐẠT CÓ ĐIỀU KIỆN", hai điều kiện (gộp `main`, rút lại lời đính chính sai về `getWebSockets`) đã làm; nhật ký thi công mục "Task 12" ghi cả kết quả chạy lại trên cây đã gộp `main` (npm test 909/909, e2e 21/21, Chrome đủ bộ xanh); các quyết định còn chờ chủ ở `docs/superpowers/plans/2026-09-25-bang-tin-de-xuat-luat.md`; (2) `npm run test:e2e` đủ bộ trên đúng commit sẽ phát hành (`npm run trien-khai` bước 3b tự chạy, cần mạng; `run.mjs` tự thêm `--var BANG_TIN_HAN_GIAY:20`); (3) `node --test "tests/audit/*.test.mjs"` (KHÔNG nằm trong `npm test`; so ca đỏ với mốc trước, không được thêm ca đỏ mới); (4) chạy lại kịch bản Chrome `bang-tin-smoke.mjs` (và kịch bản cũ của các trang bị chạm, `docs/evidence/2026-09-25-bang-tin/README.md`) trên đúng commit đó.
- **Việc của CHỦ trước khi phát hành (AI không làm được):** thử trên iPhone thật — `docs/superpowers/plans/2026-09-25-bang-tin-ke-hoach.md` Task 13 (danh sách thử tay; dùng `node scripts/dev-iphone.mjs` cho lần thử LAN, ghi kết quả vào `docs/evidence/2026-09-25-bang-tin/iphone.md`) — **chưa làm**: Safari iPhone thật chưa từng được thử (kể cả CSP `wss:` qua LAN, khoá màn hình ≥ 1 phút, mất mạng thật).

**Các bước — CHỦ DỰ ÁN tự gõ trong ứng dụng Terminal của macOS, đứng ở thư mục gốc repo (`tourdao-sales`, KHÔNG phải thư mục worktree); AI không chạy các lệnh này:**
1. Gộp và đẩy nhánh lên `main` (**có đổi app, cần triển khai**):
```
npm run day-len -- bang-tin
```
2. Chạy dây chuyền triển khai (**có đổi app**; cổng chỉ-đọc, kiểm phiên bản, test + e2e đủ bộ, deploy — tại đây migration Durable Object được áp —, kiểm dữ liệu, kiểm phiên bản sau deploy):
```
npm run trien-khai
```

**Sau khi deploy (chỉ đọc; AI làm, hoặc chủ):**
1. `node scripts/kiem-phien-ban.mjs --sau-deploy` → ĐẠT; `npx wrangler deployments list` → ghi Version ID mới + mã bản ngay trước (KHÔNG dùng để `rollback`).
2. `node scripts/audit-invariants.mjs --db remote` → "Mọi bất biến đạt" như mọi lần.
3. `curl -si https://booking.tourdao.vn/api/bang-tin` (GET, không cookie, chỉ đọc) → `401 unauthenticated` (route đã có và nằm sau cổng đăng nhập).
4. **Thử tay bằng hai tài khoản thật** (hai máy hoặc một máy + một cửa sổ ẩn danh): A mở "Đơn hàng", B lập một đơn → dòng mới hiện ở A trong vài giây không cần bấm tải lại; B bấm "Nhận phụ trách" (hoặc xác nhận/huỷ) một đơn → A thấy thông báo nhỏ. Ghi kết quả vào mục "TRẠNG THÁI TRIỂN KHAI" đầu tệp kèm số phiên bản và Version ID Worker.
5. Không tạo/sửa tài khoản, quyền, hồ sơ trên production trong "cửa sổ đóng băng" (phần Hoàn tác) — lần này không cần thao tác nào như vậy.

## Lần phát hành kế tiếp: QR thanh toán + mã giao dịch ngân hàng (ADR-0108, ADR-0092 Đ6; migration `0087`, `0088`) — RUNBOOK

**Trạng thái: ĐÃ phát hành bản 1.86 ngày 2026-10-08 17:35 giờ VN** (xem mục "TRẠNG THÁI TRIỂN KHAI" ở đầu tệp; phần dưới giữ làm hướng dẫn điểm lùi). Mọi bước sau A.0 do `npm run trien-khai` làm như thường; mục này chỉ ghi điều KHÁC. Đặc tả: `docs/superpowers/specs/2026-10-08-qr-thanh-toan/README.md`; nhật ký thi công: `docs/superpowers/plans/2026-10-08-qr-thanh-toan-thi-cong-nhat-ky.md`; công thức và bẫy: `docs/CHANGE-GUIDE.md` (QR / mã giao dịch).

**Điều kiện phát hành (kiểm LÚC phát hành bằng lệnh chỉ đọc, không tin tài liệu):** migration `0078`–`0083` đã có trên production — `npx wrangler d1 migrations list tourdao-sales-db --remote` chỉ được liệt kê `0087_pty_tai_khoan_nhan_tien`, `0088_bil_ma_giao_dich` (và migration của nhánh khác gộp sau) là chưa áp. Không đổi bí mật, không đổi `vars`, không đổi CSP, không migration Durable Object.

**Bước A.0:** mục nhật ký thay đổi do phiên phát hành viết, số = số kế tiếp sau số lớn nhất ở `main` lúc đó (ngày 2026-10-08 dự kiến 1.86; không đặt sẵn ở nhánh).

**Khoảng hở giữa migration và deploy (đọc trước khi chạy):** từ lúc `trien-khai` áp `0088` tới lúc `wrangler deploy` xong (vài phút, hai bước chạy liền nhau), mã CŨ vẫn chạy trên trigger MỚI. Trong khoảng đó: (a) Kế toán bấm "Công ty đã nhận" hoặc "Thay lần thu" cho khoản chuyển khoản bị trigger chặn — mã cũ không dịch lỗi `bank_txn_required` nên thấy lỗi chung; không có gì được ghi (cả lô bị huỷ); bấm lại sau khi bản mới lên là được. (b) Lần thu chuyển khoản – Công ty thu do Kế toán / Toàn quyền tự ghi bằng mã cũ sẽ KHÔNG có mã, và `audit-invariants --db remote` ngay sau deploy báo `R-BIL-D6b`. **Cách tránh:** báo Kế toán không ghi tiền trong lúc phát hành. Nếu vẫn bị báo: Kế toán sửa bằng "Thay lần thu" có nhập mã. Bản mới đã lên thì luồng không còn hở.

**Ca xấu: deploy hỏng SAU KHI đã áp `0088`** (`trien-khai` dừng ở bước deploy với câu "`wrangler deploy` LỖI — Worker có thể CHƯA đổi", và không tự lùi): khi đó khoảng hở trên KHÔNG còn là "vài phút" — mã cũ chạy trên trigger mới cho tới khi một bản mới lên, có thể hàng giờ. Làm theo thứ tự: (1) đọc lỗi deploy, sửa nguyên nhân, rồi chạy lại `npm run trien-khai`: migration đã áp nên không áp lại, nhưng script vẫn chạy LẠI toàn bộ các cổng phía trước (số phiên bản, `npm test`, `typecheck`, `build:web`, e2e đủ bộ — mất nhiều phút; e2e đỏ thì hỏi c/k) rồi mới deploy, kiểm dữ liệu và kiểm số phiên bản sau deploy. Cách NHANH hơn (chủ quyết, tự chịu việc bỏ các cổng trước): `CI=1 npx wrangler deploy`, rồi ĐỦ HAI lệnh kiểm theo thứ tự — `node scripts/audit-invariants.mjs --db remote`, sau đó `node scripts/kiem-phien-ban.mjs --sau-deploy` (cổng số phiên bản sau deploy, CLAUDE.md §8); không bỏ lệnh nào; (2) trong lúc đó Kế toán tiếp tục KHÔNG ghi tiền — mục (a) và (b) ở trên đúng suốt khoảng chờ; (3) lần thu chuyển khoản – Công ty thu đã lỡ tự ghi trong lúc đó sẽ không có mã: `R-BIL-D6b` báo ở lần kiểm dữ liệu ngay sau khi bản mới lên (báo, không chặn gì), và Kế toán sửa từng lần bằng "Thay lần thu" có nhập mã ngân hàng. Không lùi CSDL vì ca này (xem "Điểm lùi").

**Ngay sau deploy (chủ làm trên Nền tảng thật):** đăng nhập tài khoản Toàn quyền → Danh bạ → hồ sơ công ty chủ → mục "Tài khoản nhận tiền" → cài tài khoản thật của công ty. Chưa cài thì nút "QR thanh toán" báo "Công ty chưa cài tài khoản nhận tiền — báo người phụ trách hệ thống" (không hỏng gì khác). Rồi mở một đơn thật còn tiền cần thu, bấm "QR thanh toán", quét bằng một ứng dụng ngân hàng để thấy đúng tên công ty — không cần bấm chuyển.

**Điểm lùi:** `wrangler rollback` về bản trước được (không có thay đổi Durable Object), nhưng hai migration ở lại: trong lúc chạy mã cũ, "Công ty đã nhận" / "Thay lần thu" cho khoản chuyển khoản ghi từ mốc `R-BIL-D6` vẫn bị trigger chặn như mục (a) ở trên, và lần thu tự ghi thiếu mã như mục (b). Không mất hay hỏng dữ liệu (trigger chặn = cả lô bị huỷ). Lùi hẳn CSDL chỉ bằng điểm khôi phục Time Travel do `trien-khai` tạo trước migration (mất mọi ghi sau điểm đó) — chủ quyết, không làm trong lúc vội.

## Lần phát hành kế tiếp: sổ đại lý đợt 1 (hoa hồng đại lý, người bán dịch vụ, khoá tháng; ADR-0077/0078/0080; migration `0090`) — RUNBOOK

**Trạng thái: ĐÃ phát hành bản 1.87 ngày 2026-10-12 13:42 giờ VN** (xem mục "TRẠNG THÁI TRIỂN KHAI" ở đầu tệp; phần dưới giữ làm hướng dẫn điểm lùi). Mọi bước sau A.0 do `npm run trien-khai` làm như thường; mục này chỉ ghi điều KHÁC. Đặc tả: `docs/superpowers/specs/2026-10-08-so-dai-ly-dot-1/README.md` (§13 rủi ro phát hành); nhật ký thi công: `docs/superpowers/plans/2026-10-08-so-dai-ly-dot-1-thi-cong-nhat-ky.md`; công thức và bẫy: `docs/CHANGE-GUIDE.md` (z15, bẫy 64–66); các hàng rào đã quan sát: `docs/SO-HANG-RAO.md`.

**Điều kiện phát hành (kiểm LÚC phát hành bằng lệnh chỉ đọc, không tin tài liệu):** `npx wrangler d1 migrations list tourdao-sales-db --remote` — rà số `0090` còn trống và còn là số kế tiếp trên mọi nhánh chưa gộp (nhánh nào gộp sau phải dựng lại trên `main` mới và chạy lại toàn bộ kiểm; nhánh Vận chuyển giữ `0089`). Không đổi bí mật, `vars`, CSP hay Durable Object.

**Bước A.0:** mục nhật ký thay đổi của đợt này đã có đầu danh sách trong `src/shared/changelog.ts` (Task 14, số 1.87 chỉ là số tạm); phiên phát hành kiểm lại cho đúng số kế tiếp sau số lớn nhất ở `main` lúc đó và chạy lại `node --test src/shared/app-info.test.ts`.

**Không khoá tháng nào trong ngày phát hành.** Tháng đã khoá KHÔNG mở lại được; khoá nhầm chỉ cứu bằng điểm khôi phục Time Travel (lỗ HC-5.19, chưa diễn tập). Màn «Khoá sổ tháng» có hộp xác nhận nói rõ điều này; chủ báo Kế toán chưa khoá cho tới khi đã đọc hộp đó.

**Khoảng hở giữa migration và deploy (vài phút, hai bước liền nhau):** đơn xác nhận bằng mã CŨ trong khoảng đó không có bản chụp mức. Kiểm định kỳ `R-ORD-T1` cho ân hạn 60 phút kể từ mốc lúc áp migration (dòng `ord_audit_cutoff`), nên `audit-invariants --db remote` ngay sau deploy chỉ cảnh báo `R-ORD-T1w`, không đỏ. Trigger khoá tháng không ảnh hưởng vì chưa tháng nào khoá. **Cách tránh:** báo nhân viên không bấm Xác nhận trong lúc phát hành. Đơn lỡ xác nhận trong khoảng hở: chụp bù là việc đợt 2.

**Ca xấu: hoàn tác Worker về bản cũ SAU KHI đã áp `0090`.** `wrangler rollback` làm được (không đổi Durable Object) nhưng migration ở lại: mọi đơn xác nhận trong lúc chạy bản cũ không có bản chụp, nên `R-ORD-T1` ĐỎ ở lần `audit-invariants` kế tiếp và đỏ cho tới khi đợt 2 chụp bù — đây là tín hiệu đúng, không phải dữ liệu hỏng. Trigger khoá tháng vẫn chặn đúng. Lùi hẳn CSDL chỉ bằng điểm khôi phục Time Travel do `trien-khai` tạo trước migration (mất mọi ghi sau điểm đó) — chủ quyết, không làm trong lúc vội.

**Ngay sau deploy (chủ làm trên Nền tảng thật):** đăng nhập Kế toán → mục «Hoa hồng đối tác»: thêm mức đầu tiên rồi thử bằng «Thử tra»; mục «Người bán dịch vụ»: kiểm có đúng MỘT dòng «công ty chủ bán mọi dịch vụ» (gieo sẵn). Xác nhận một đơn thử có bên đặt là đại lý rồi mở khối «Phần đối tác»: phải hiện hoa hồng và giá đại lý. Đơn đại lý mới tạo từ giờ bị giữ ở «Đã giao» tới đợt 2 (đã báo chủ, dữ liệu hiện chỉ là dữ liệu thử).

**Giới hạn đã biết của đợt 1:** đại lý là hồ sơ TỔ CHỨC (công ty lữ hành) chưa mang được vai được hưởng bằng đường quản trị nào, nên đợt 1 chạy trọn cho đại lý là hồ sơ cá nhân (xem «Việc còn treo» và `docs/SYSTEM-DESIGN.md` §17).

## Lần phát hành kế tiếp: bảo mật hai lớp bằng ứng dụng xác thực (ADR-0074 Phần B; migration `0101`) — RUNBOOK

**Trạng thái: migration `0101` ĐÃ áp trên production** (kiểm `d1 migrations list --remote` ngày 18/10/2026 → "No migrations to apply!"; tệp đã ở `main` từ trước bản 2.11 — không chứng minh được số bản phát hành từ tài liệu nên không ghi). Câu cũ: nhánh `worktree-hai-lop-dang-nhap`, soạn 2026-10-15. Mọi bước sau A.0 do `npm run trien-khai` làm như thường; mục này chỉ ghi điều KHÁC. Đặc tả: `docs/superpowers/specs/2026-10-01-xac-thuc-hai-lop-dac-ta.md`; kế hoạch: `docs/superpowers/plans/2026-10-01-dang-nhap-b-hai-lop-ung-dung-xac-thuc.md`; công thức và bẫy: `docs/CHANGE-GUIDE.md` (z18, bẫy 77); hệ thống: `docs/SYSTEM-DESIGN.md` §4 "Bảo mật hai lớp".

**Việc của chủ TRƯỚC khi triển khai (bắt buộc — thiếu thì không ai bật hay nhập được mã ứng dụng xác thực, máy chủ trả 503):** đặt bí mật mới `MFA_ENCRYPTION_KEY`, đứng ở thư mục `tourdao-sales`. AI KHÔNG chạy các lệnh này (CLAUDE.md §8). Quên bước này thì `npm run trien-khai` DỪNG ở bước 1d (chỉ đọc TÊN khoá, trước migration) và in lại đúng hai lệnh dưới.

1. Sinh một khoá ngẫu nhiên 32 byte (in ra một chuỗi base64):

```
openssl rand -base64 32
```

2. Đặt khoá đó làm bí mật của Worker (dán chuỗi vừa sinh khi được hỏi):

```
npx wrangler secret put MFA_ENCRYPTION_KEY
```

3. Cất chuỗi này ở nơi an toàn (trình quản lý mật khẩu). **Mất hoặc đổi khoá = mọi người đã bật phải nhờ Quản trị tắt rồi bật lại** (khoá ứng dụng xác thực đã lưu không giải được nữa). Không dùng lại khoá này cho `.dev.vars` local.

**Điều kiện phát hành (kiểm LÚC phát hành bằng lệnh chỉ đọc):** `npx wrangler d1 migrations list tourdao-sales-db --remote` — rà số `0101` còn trống và còn là số kế tiếp trên mọi nhánh chưa gộp. Bước A.0: mục `2.4` ở đầu `src/shared/changelog.ts` là số TẠM — kiểm lại cho đúng số kế tiếp ở `main` và chạy lại `node --test src/shared/app-info.test.ts`.

**Ân hạn 14 ngày tính từ lúc migration `0101` ÁP** (câu `UPDATE staff SET mfa_grace_until = now + 14 ngày` cho mọi tài khoản nội bộ đang hoạt động): áp migration và deploy liền nhau như `trien-khai` làm. Báo nhân viên trước: trong 14 ngày vào trang **Tôi → Bảo mật đăng nhập** bật bằng Google Authenticator; hết hạn mà chưa bật thì đăng nhập PIN bị chặn, phải nhờ Quản trị bấm "Tắt bảo mật hai lớp" (mở 24 giờ để bật lại). Face ID không bị hỏi mã. Tài khoản Đối tác / Tài xế đối tác chưa bắt buộc (ADR-G1 chưa duyệt).

**Ngay sau deploy (chủ làm trên Nền tảng thật):** bằng một tài khoản nội bộ, xem dải "Còn 14 ngày để bật bảo mật hai lớp"; bật ở trang Tôi bằng iPhone thật (nút "Mở ứng dụng xác thực" phải mở Google Authenticator và thêm "Tour Đảo" — CHƯA kiểm trên máy thật), cất 10 mã dự phòng; đăng xuất, đăng nhập PIN → phải hỏi mã 6 số. `node scripts/audit-invariants.mjs --db remote` (trien-khai tự chạy) phải xanh `R-AUT-MFA-1/2/3`.

**Ca xấu: hoàn tác Worker về bản cũ SAU KHI đã áp `0101`.** `wrangler rollback` làm được (không đổi Durable Object); mã cũ không đọc các bảng / cột mới nên đăng nhập trở lại PIN thường. Migration ở lại vô hại (chỉ thêm bảng và cột). Khi triển khai lại bản Phần B, hạn ân hạn vẫn tính từ lần áp đầu (có thể đã trôi vài ngày) — báo chủ trước khi chọn rollback lâu.

## Lần phát hành kế tiếp: mã đăng nhập qua email (ADR-0074 Phần C; migration `0102`) — RUNBOOK

**Trạng thái: migration `0102` ĐÃ áp trên production** (kiểm `d1 migrations list --remote` ngày 18/10/2026 → "No migrations to apply!"; tệp đã ở `main` từ trước bản 2.11 — không chứng minh được số bản phát hành từ tài liệu nên không ghi). Câu cũ: nhánh `worktree-hai-lop-email`, soạn 2026-10-16. Các mục «CHƯA ai thử» bên dưới (thử gửi thư thật) vẫn CHƯA kiểm. Cần Phần B đã lên trước (bảng `aut_mfa_factor` của `0101`). Mọi bước sau A.0 do `npm run trien-khai` làm như thường; mục này chỉ ghi điều KHÁC. Kế hoạch: `docs/superpowers/plans/2026-10-01-dang-nhap-c-hai-lop-email.md`; công thức: `docs/CHANGE-GUIDE.md` z18b; hệ thống: `docs/SYSTEM-DESIGN.md` §4 "Mã qua email".

**Không cần bí mật mới.** Gửi thư dùng binding `EMAIL` (`wrangler.jsonc`, `send_email` không khoá danh sách nhận) và bí mật có sẵn `FEEDBACK_MAIL_FROM` (người gửi, cùng tên miền đã cài ở Cloudflare Email). Hai thứ này có sẵn THEO LỜI CHỦ (chủ xác nhận tên miền gửi đã cài 16/10/2026); AI KHÔNG kiểm danh sách bí mật trên Cloudflare. Thiếu một trong hai thì bấm gửi mã trả câu "Chưa gửi được email, thử lại hoặc dùng cách khác." (không lỗi 500, không lộ lỗi nhà cung cấp) — người dùng vẫn đăng nhập bằng ứng dụng xác thực hoặc mã dự phòng.

**Điều kiện phát hành (kiểm LÚC phát hành bằng lệnh chỉ đọc):** `npx wrangler d1 migrations list tourdao-sales-db --remote` — `0102` còn trống và còn là số kế tiếp trên mọi nhánh chưa gộp. Bước A.0: mục `2.7` ở đầu `src/shared/changelog.ts` là số TẠM — kiểm lại cho đúng số kế tiếp ở `main` và chạy lại `node --test src/shared/app-info.test.ts`.

**Thử gửi thật lần đầu (bước 0b của kế hoạch — CHƯA ai thử; chủ tự làm SAU khi phát hành, trên chính tài khoản của mình):** gửi thật chỉ thấy được ở môi trường có tên miền gửi đã cài — e2e và kịch bản Chrome không đi ra hộp thư thật. Cách thử an toàn, không đụng tài khoản người khác:
1. Đăng nhập bằng một tài khoản CỦA CHỦ không giữ Quản trị / Toàn quyền / Kế toán (tài khoản quyền lớn không có lựa chọn email). Không có tài khoản như vậy thì DỪNG, hỏi AI cách khác — đừng tạo tài khoản hay đổi quyền tài khoản thật chỉ để thử (xem "cửa sổ đóng băng" ở phần Hoàn tác).
2. Trang **Tôi → Bảo mật đăng nhập → Nhận mã qua email**, gõ địa chỉ email của chủ, bấm "Gửi mã xác minh". Nếu tài khoản đã bật ứng dụng xác thực thì nhập kèm mã của ứng dụng.
3. Mở hộp thư (xem cả mục Thư rác): thư chủ đề "Mã xác minh đăng nhập Nền tảng Tour Đảo", thân chỉ có mã 6 số và câu "Nếu không phải bạn, đổi PIN ngay và báo IT.", không có liên kết. Nhập mã, bấm "Xác nhận email".
4. Đăng xuất, đăng nhập PIN trên máy chưa tin → bấm "Gửi mã qua email (…)" → nhận thư thứ hai → nhập mã → vào được.
5. Không nhận được thư sau vài phút: bấm gửi lại (tối đa 3 thư / 15 phút). Vẫn không có thì báo AI kèm giờ thử; AI đọc log Worker tìm dòng `mfa_mail_failed` (chỉ có lý do cố định `no_binding` / `no_from` / `send_threw`). Thử xong muốn bỏ thì "Gỡ email nhận mã" (tài khoản nội bộ phải còn ứng dụng xác thực).

**Báo nhân viên:** chỉ người KHÔNG giữ Quản trị / Toàn quyền / Kế toán thấy lựa chọn email; tự nguyện, không bắt buộc ai (ADR-G1 chưa duyệt). Người chỉ dùng email muốn đổi địa chỉ / gỡ email phải dùng một mã dự phòng — dặn cất kỹ bộ mã.

**Sau deploy:** `node scripts/audit-invariants.mjs --db remote` (trien-khai tự chạy) phải xanh `R-AUT-MFA-1/2/3/4`.

**Ca xấu: hoàn tác Worker về bản Phần B SAU KHI đã áp `0102`.** `wrangler rollback` làm được (không đổi Durable Object); mã cũ không đọc bảng `aut_mfa_email_code`. Nhưng yếu tố EMAIL đã bật vẫn nằm ở `aut_mfa_factor`: bản Phần B coi đó là "đã có yếu tố" (người đó bị hỏi mã) mà không có nút gửi email ⇒ người CHỈ có email phải dùng mã dự phòng hoặc nhờ Quản trị tắt lớp hai (suy từ mã Phần B, chưa thử). Báo chủ trước khi chọn rollback.

**CỨU HỘ: Toàn quyền bị khoá vì dòng EMAIL lệch.** Tài khoản Toàn quyền (hoặc Quản trị / Kế toán) chỉ có một dòng yếu tố EMAIL lệch (dữ liệu sửa tay — bất biến `R-AUT-MFA-4` báo đỏ), ân hạn `mfa_grace_until` đã qua hoặc NULL, không có Face ID ⇒ đăng nhập PIN trả 403 `mfa_setup_required` (dòng email không dùng được cho vai lớn nên coi như chưa bật). Người đó KHÔNG tự gỡ được. Đường thoát: (1) một Toàn quyền KHÁC bấm "Tắt bảo mật hai lớp" ở Quản lý tài khoản (kết thúc mọi yếu tố kể cả dòng lệch, mở cửa sổ 24 giờ để bật lại ứng dụng xác thực ngay ở bước đăng nhập); (2) nếu đó là Toàn quyền DUY NHẤT thì chỉ chủ chạy SQL trên D1 remote (CHỦ tự chạy, AI không chạy — `CLAUDE.md` §8; tạo điểm khôi phục Time Travel trước). Câu an toàn, chỉ đụng đúng một tài khoản, không xoá dòng nào (thay `<ID>` bằng id tài khoản, `<GIỜ>` bằng giờ UTC hiện tại dạng `2026-10-20T03:00:00.000Z`, `<GIỜ+24h>` bằng giờ đó cộng một ngày):
```sql
UPDATE aut_mfa_factor SET valid_to_at = '<GIỜ>', updated_at = '<GIỜ>', updated_by = '<ID>' WHERE staff_id = '<ID>' AND kind = 'EMAIL' AND valid_to_at IS NULL;
UPDATE staff SET mfa_enroll_until = '<GIỜ+24h>' WHERE id = '<ID>';
```
Câu đầu kết thúc dòng EMAIL lệch (hết lệch `R-AUT-MFA-4`); câu sau mở cửa sổ bật lại 24 giờ — lần đăng nhập PIN kế tiếp vào thẳng bước "bật ứng dụng xác thực" rồi mới có phiên. (Thay cho câu sau, đặt `mfa_grace_until` = giờ cộng vài ngày cũng mở được, nhưng cho vào thẳng không qua mã — kém an toàn hơn.) Kiểm sau: `node scripts/audit-invariants.mjs --db remote` xanh `R-AUT-MFA-4`.

## Lần phát hành kế tiếp có kho tệp hồ sơ (ADR-0123 — Gói 2 lát H-2; migration `0104`) — RUNBOOK

**Trạng thái: migrations `0103` và `0104` ĐÃ áp trên production** (kiểm `d1 migrations list --remote` ngày 18/10/2026 → "No migrations to apply!"; cùng lần phát hành bản 2.16 — xem mục «Phiên bản 2.16» đầu tệp). Câu cũ: nhánh `worktree-ho-so-rieng-tu-2fa`, soạn 2026-10-17; lần phát hành mang cả `0103` (lát H-1, hồ sơ mở rộng) và `0104`. Mọi bước sau A.0 do `npm run trien-khai` làm như thường; mục này chỉ thêm việc của chủ và điều cần biết.

**Việc của chủ — làm MỘT lần, TRƯỚC `npm run trien-khai`** (AI không được tạo kho — CLAUDE.md §8; `npm run trien-khai` sẽ dừng ở cổng 1e và in lại đúng lệnh này nếu chưa làm). Đứng ở thư mục `tourdao-sales`, trong Terminal:

1. Tạo kho tệp hồ sơ (kho riêng, không công khai):

```
npx wrangler r2 bucket create tourdao-sales-ho-so
```

2. Kiểm đã có kho (phải thấy dòng `name: tourdao-sales-ho-so`):

```
npx wrangler r2 bucket list
```

3. Chạy `npm run trien-khai` như thường lệ.

**Điều kiện phát hành (kiểm LÚC phát hành bằng lệnh chỉ đọc):** `npx wrangler d1 migrations list tourdao-sales-db --remote` — rà `0103`, `0104` còn trống và còn là số kế tiếp trên mọi nhánh chưa gộp (`git ls-tree --name-only <nhánh> migrations/`); đổi số lúc gộp được (bài `src/migrations-ho-so-tep.test.ts` nhận tệp theo đuôi `_ho_so_tep.sql` và đòi nó đứng sau mọi tệp khác).

**Sau phát hành, chủ thử một lần bằng tài khoản Toàn quyền** (chưa có màn hình — lát này chỉ có API; thử khi có màn hình ở lát giao diện): tải một ảnh CCCD chụp bằng iPhone (HEIC) và một PDF, mở lại, xem nhật ký có "Thêm ảnh giấy tờ" / "Mở ảnh giấy tờ" mà không có tên tệp. **Chưa kiểm khi soạn:** (a) `wrangler deploy` có từ chối khi kho chưa tạo không; (b) đầu ra thật của `wrangler r2 bucket list` (cổng 1e đọc theo mã nguồn wrangler 4.147.0); (c) nhãn HEIC thật của iPhone; (d) tốc độ tải 10 MB qua 4G và bộ nhớ Worker khi thân ~14 MB (`BL-TEP-THAN-HAI-LAN`).

**Sau deploy:** `node scripts/audit-invariants.mjs --db remote` (trien-khai tự chạy) phải không vi phạm `R-PTY-11`; `R-PTY-12` (cảnh báo) báo tệp chờ xoá kho — chạy lại bằng `POST /api/parties/tep-cho-xoa/chay-lai` (Toàn quyền).

**Hoàn tác:** migration `0104` chỉ THÊM hai bảng — lùi Worker về bản trước không cần đụng D1; kho R2 để nguyên (rỗng hoặc có ảnh) — KHÔNG xoá kho khi còn dòng `pty_attachment` chưa `r2_deleted_at`.

## Lần phát hành kế tiếp có tự khai hồ sơ (ADR-0124, ADR-0126 đ1 — Gói 2 lát H-3; migration `0105`) — RUNBOOK

**Trạng thái: migration `0105` ĐÃ áp trên production** (kiểm `d1 migrations list --remote` ngày 18/10/2026 → "No migrations to apply!"; cùng lần phát hành bản 2.16). Câu cũ: nhánh `worktree-ho-so-rieng-tu-2fa`, soạn 2026-10-17. Cùng nhánh với `0103` (H-1) và `0104` (H-2, cần chủ tạo kho R2 — mục trên): lần phát hành mang cả ba, `0105` áp SAU `0103`, `0104` (wrangler áp theo tên, tự đúng thứ tự). Mọi bước sau A.0 do `npm run trien-khai` làm như thường. **Không cần lệnh Cloudflare mới** (không bí mật, không kho, không biến mới) ngoài việc tạo kho R2 của `0104`.

**Tự khai CHỈ BẬT khi Toàn quyền đăng chính sách riêng tư** (`POST /api/parties/chinh-sach-rieng-tu`, khung đăng ở trang Tôi). Migration không gieo bản nào (ruling Q1): sau phát hành, mọi người thấy mục "Hồ sơ của tôi" nhưng nút gửi phiếu báo "chưa gửi được" — trạng thái bình thường, không phải lỗi.

**Việc của chủ — Q1: KHÔNG đăng chính sách riêng tư trên production trước khi (1) luật sư duyệt chữ của chính sách và (2) lát H-5 có đường xoá dữ liệu (phiếu xoá, thời hạn lưu — ADR-0126 đ2).** Lý do: đăng là có hiệu lực ngay và không sửa / gỡ được (bảng chỉ-thêm; bản sau chỉ THAY bản trước, người đã đồng ý bản cũ vẫn còn dòng đồng ý); người dùng bắt đầu gửi ngày sinh, địa chỉ, số giấy tờ mà Nền tảng chưa có cách xoá theo yêu cầu. Muốn xem thử: dùng `wrangler dev` hoặc `node scripts/dev-iphone.mjs` (D1 tạm), không dùng production. **Điều kiện Q1 DỰA VÀO KỶ LUẬT, không phải hàng rào máy** (dòng "Điều kiện Q1" ở `docs/SO-HANG-RAO.md`): máy chỉ giới hạn người đăng là Toàn quyền và bắt bấm thêm một lần ở bước xác nhận có câu "không gỡ được" (chống bấm nhầm) — mọi tài khoản Toàn quyền có hồ sơ đều thấy khung đăng ở trang Tôi ngay sau phát hành. Người giữ Toàn quyền trên production cần được dặn trước.

**Điều kiện phát hành (kiểm LÚC phát hành bằng lệnh chỉ đọc):** `npx wrangler d1 migrations list tourdao-sales-db --remote` — rà `0103`–`0105` còn trống và còn là số kế tiếp trên mọi nhánh chưa gộp; đổi số lúc gộp được (bài `src/migrations-ho-so-tu-khai.test.ts` nhận tệp theo đuôi `_ho_so_tu_khai.sql` và đòi nó là tệp mới nhất; bài `migrations-ho-so-tep` đã nới để `0105` đứng sau `0104`).

**Sau deploy:** `node scripts/audit-invariants.mjs --db remote` (trien-khai tự chạy) phải không vi phạm `R-PTY-13` (bảng phiếu rỗng ⇒ đạt). Chủ thử bằng tài khoản thường: trang Tôi có mục "Hồ sơ của tôi", thấy họ tên, điện thoại; chưa có chính sách thì chưa gửi được.

**Hoàn tác:** `0105` chỉ THÊM một bảng + trigger — lùi Worker về bản trước không cần đụng D1. Nếu chính sách đã đăng và đã có phiếu: lùi Worker làm mục "Hồ sơ của tôi" biến mất, phiếu và dòng đồng ý nằm nguyên trong D1 (không xoá).

## Lần phát hành kế tiếp có xác minh hồ sơ (ADR-0125 — Gói 2 lát H-4; migration `0107`) — RUNBOOK

**Trạng thái: migration `0107` ĐÃ áp trên production** (kiểm `d1 migrations list --remote` ngày 18/10/2026 → "No migrations to apply!"; cùng lần phát hành bản 2.16). Câu cũ: nhánh `worktree-ho-so-rieng-tu-2fa`, soạn 2026-10-17. Cùng nhánh với `0103`–`0105`: lần phát hành mang cả bốn; `0107` áp SAU `0103`–`0105` (wrangler áp theo tên, tự đúng thứ tự). Mọi bước sau A.0 do `npm run trien-khai` làm như thường. **Không cần lệnh Cloudflare mới.** Mục nhật ký thay đổi A.0 là mục **2.15 TẠM** (không trùng 2.8–2.14; main đã dùng thật 2.10, 2.11): phiên phát hành đánh số lại theo `main` lúc đó.

**Điều kiện phát hành (kiểm LÚC phát hành bằng lệnh chỉ đọc):** `npx wrangler d1 migrations list tourdao-sales-db --remote`, rồi `git ls-tree --name-only <nhánh> migrations/` cho MỌI nhánh / worktree chưa gộp. Số `0106` đang thuộc nhánh vé hỗ trợ (`0106_ve_ho_tro_2a.sql`, nhánh `claude/support-ticket-module-eb6445`); `0107` là số kế tiếp ở thời điểm soạn — nhánh nào vào `main` sau thì đổi số lúc gộp (bài `src/migrations-xac-minh-ho-so.test.ts` nhận tệp theo đuôi `_xac_minh_ho_so.sql`). `0107` chỉ THÊM (chỉ mục, view, trigger): không bảng, không cột, không gieo.

**Xác minh vô hại khi chưa có chính sách đăng:** hàng chờ là mục trống (chưa ai gửi được phiếu), chấp nhận / từ chối không có phiếu nào để xử lý. Tự khai vẫn CHỈ BẬT khi Toàn quyền đăng chính sách riêng tư (điều kiện Q1 ở mục `0105` ngay trên — luật sư duyệt chữ và lát H-5 có đường xoá; dựa vào kỷ luật). **Chưa có:** ảnh đi kèm phiếu và chấp nhận phiếu giấy tờ (phiếu giấy tờ chỉ từ chối được, 409 `can_anh_giay_to` — ruling Q1 của kế hoạch H-4, chờ lát ảnh). Phiếu ngày sinh và địa chỉ chấp nhận được bình thường.

**Việc của chủ:** (1) duyệt ảnh giao diện `docs/evidence/2026-10-17-xac-minh/anh/` (390 và 1040); (2) trả lời câu Q1–Q5 còn mở (mục "Câu hỏi còn mở" ở báo cáo việc 6 và `docs/BACKLOG.md` mục 39); (3) chạy `day-len` rồi `trien-khai` khi quyết phát hành — nhắc: nhánh phải dựng trên `main` mới nhất. Lưu ý vận hành: người Nhân sự đã tạo một tài khoản thì không bao giờ xác minh được hồ sơ của tài khoản đó (ADR-0125 đ5 vế b), nên cần ít nhất một Nhân sự hoặc Quản trị khác người đã tạo tài khoản, nếu không phiếu chỉ còn Toàn quyền xử lý.

**Sau deploy:** `node scripts/audit-invariants.mjs --db remote` (trien-khai tự chạy) phải không vi phạm `R-PTY-14`, `R-PTY-15`, `R-PTY-16` (bảng phiếu rỗng ⇒ đạt). Chủ thử bằng tài khoản Nhân sự: trang Quản lý tài khoản có khối "Hàng chờ xác minh" (trống); Bán hàng, Kế toán không thấy khối và `GET /api/parties/xac-minh` trả 403.

**Hoàn tác:** `0107` chỉ THÊM view + chỉ mục + trigger — lùi Worker về bản trước không cần đụng D1; phiếu đã chấp nhận / từ chối và dòng xác minh nằm nguyên (không xoá). Nếu cần gỡ riêng trigger: migration MỚI `DROP TRIGGER` (không sửa tệp `0107` đã áp).

## Chế độ bảo trì — đường thoát khẩn

Dùng CHỈ khi chủ dự án bị khoá ngoài (không vào được app để bấm tắt) hoặc chế độ bảo trì kẹt bật. Đây là thao tác GHI lên D1 remote, đi vòng app: theo `CLAUDE.md` §8 chỉ làm khi chủ dự án ra lệnh (hoặc tự chạy bằng `!`). Tác dụng TỨC THÌ (cổng ở máy chủ đọc D1 mỗi request, không đệm), không cần deploy.

Xem trạng thái (chỉ đọc, KHÔNG in SĐT):
```
CI=1 npx wrangler d1 execute tourdao-sales-db --remote --command "SELECT enabled, ends_at FROM mnt_setting"
```
Tắt khẩn:
```
CI=1 npx wrangler d1 execute tourdao-sales-db --remote --command "UPDATE mnt_setting SET enabled = 0 WHERE id = 'default'"
```
- Bảng cố ý không có CHECK chéo cột nên lệnh trên luôn chạy được dù `ends_at` còn giá trị (đã có test ở `src/migrations-maintenance.test.ts`).
- Lệnh này KHÔNG ghi nhật ký `maintenance_changed` (đi vòng app): sau khi dùng, ghi lại vào đầu tệp này (ngày, lý do) để lịch sử không thiếu.
- Sau đó kiểm `GET /api/auth/config` → `"maintenance":{"on":false,…}` và đăng nhập thử; rồi tìm nguyên nhân (từ ADR-0071 điều 3 bảo trì chỉ cho qua tài khoản đang hoạt động giữ Toàn quyền; cột `allowed_phones` không còn được đọc — chủ bị khoá ngoài chỉ khi tài khoản chủ mất `SUPER_ADMIN` hoặc bị ngưng).

Giao diện công ty hỏng (ADR-0087, migration `0069`; màn chỉnh không vào được) — về giao diện mặc định, một câu (chủ tự chạy; KHÔNG ghi nhật ký `giao_dien_changed`, ghi lại vào đầu tệp này sau khi dùng):
```
CI=1 npx wrangler d1 execute tourdao-sales-db --remote --command "UPDATE gd_setting SET tokens = '{}', version = version + 1 WHERE id = 'default'"
```

## Cổng bổ sung trước/sau khi áp lần phát hành 1 (rà soát độc lập, 2026-09-20)

Mục này được THÊM sau một lần rà soát độc lập; nó bổ sung chứ không thay bước nào của mục "Triển khai" ở trên.

### 1. Cổng chỉ-đọc TRƯỚC khi áp `0009…0012` lên remote — kỳ vọng 0 dòng
Chạy (chỉ đọc), ghi lại kết quả cùng điểm khôi phục Time Travel (`npx wrangler d1 time-travel info tourdao-sales-db`) TRƯỚC khi áp:

```
npx wrangler d1 execute tourdao-sales-db --remote --command "<câu dưới>"
```

```sql
SELECT id, length(trim(full_name)) AS len, instr(trim(full_name), '  ') AS double_space, date(created_at, '+7 hours') AS vn_date,
       length(given) AS given_len,
       CASE WHEN instr(head, ' ') > 0 THEN instr(head, ' ') - 1 ELSE length(head) END AS family_len,
       CASE WHEN instr(head, ' ') > 0 THEN length(trim(substr(head, instr(head, ' ') + 1))) ELSE 0 END AS middle_len
FROM (SELECT id, full_name, created_at,
             trim(substr(trim(full_name), length(rtrim(trim(full_name), replace(trim(full_name), ' ', ''))) + 1)) AS given,
             trim(rtrim(trim(full_name), replace(trim(full_name), ' ', ''))) AS head
      FROM staff)
WHERE trim(full_name) = '' OR length(trim(full_name)) > 200 OR date(created_at, '+7 hours') IS NULL
   OR instr(trim(full_name), '  ') > 0 OR instr(full_name, char(9)) > 0 OR instr(full_name, char(10)) > 0 OR instr(full_name, char(13)) > 0 OR instr(full_name, char(160)) > 0
   OR given_len > 60 OR family_len > 60 OR middle_len > 100;
```

Giải thích: mỗi dòng ra là một tài khoản mà bước backfill hồ sơ của `0012` sẽ (a) làm migration ABORT giữa chừng, hoặc (b) chạy xong nhưng tách/ghép tên sai. Truy vấn con `given`/`head` sao chép ĐÚNG cách `0012` (mục 4.2) tách tên: tên (`given`) = từ cuối; `head` = phần còn lại; họ = từ đầu của `head` (nếu `head` có dấu cách, nếu không họ = cả `head`); đệm = phần sau từ đầu của `head`. Ba cột `given_len`, `family_len`, `middle_len` in độ dài từng phần để tự nhìn.
- **(a) ABORT (vi phạm `CHECK`):** `full_name` rỗng/toàn khoảng trắng hoặc dài hơn 200 ký tự (`display_name`); họ dài hơn 60, tên đệm dài hơn 100, tên (từ cuối) dài hơn 60 ký tự (`CHECK` từng phần của `pty_person` — vd một từ 70 ký tự, hoặc họ 70 ký tự, dù tổng còn dưới 200); hoặc `created_at` không phải ISO (`date(...)` trả NULL → cột `valid_from_date` NOT NULL bị vi phạm).
- **(b) SAI LẶNG LẼ:** khoảng trắng đôi, TAB, xuống dòng, NBSP bên trong `full_name`. Backfill bằng SQL chỉ tách theo dấu cách ASCII đơn. Chỉ khoảng trắng ĐÔI làm R-N1-3 của `audit-invariants` đỏ (`display_name` giữ nguyên còn ba phần đã gộp khoảng trắng). Với TAB / xuống dòng / NBSP, `display_name` vẫn khớp tên ghép nên R-N1-3 VẪN XANH, nhưng họ/đệm/tên bị tách sai lặng lẽ (vd `"Nguyễn<TAB>Văn An"` → họ `"Nguyễn<TAB>Văn"`, đệm NULL, tên `"An"`) và không công cụ nào bắt được sau khi áp — vì vậy cổng TRƯỚC KHI ÁP là cơ hội duy nhất.

Cách xử lý dòng ra: sửa `staff.full_name` cho sạch TRƯỚC khi áp (chủ dự án quyết; đây là một `UPDATE` trên remote), hoặc — chỉ với nhóm (b) — chấp nhận và sửa tay hồ sơ ở trang Hồ sơ. Nhóm (a) không thể "chấp nhận": không sửa trước thì migration dừng giữa chừng (khi đó kiểm `npx wrangler d1 migrations list tourdao-sales-db --remote` và dữ liệu trước khi thử lại; khôi phục bằng điểm Time Travel đã ghi nếu cần).

### 2. Số câu trong một `db.batch()` — kiểm TRƯỚC lần nạp nhân viên đầu tiên qua Sheet
- Tạo một tài khoản = **6 câu** trong một batch: hồ sơ (`pty_party`), cá nhân (`pty_person`), vai trò STAFF (`pty_party_role`), tài khoản (`staff`), quyền (`stf_permission`), nhật ký (`audit_log`) — với một quyền (SALES); mỗi quyền thêm là thêm một câu.
- `POST /api/staff/sheet/apply` gộp TẤT CẢ ứng viên vào MỘT `db.batch()`: **6N + 1 câu** (N tài khoản + một dòng nhật ký `staff_synced`); 9 nhân viên ≈ 55 câu. Cùng request còn thêm khoảng N câu tra SĐT trùng và các truy vấn xác thực nằm NGOÀI batch.
- Đối chiếu con số 6N + 1 này với giới hạn HIỆN HÀNH của D1 và của gói Workers đang dùng (số truy vấn D1 mỗi lần gọi Worker; kích thước/số tham số của một câu và một batch) trên trang giới hạn D1 của Cloudflare TRƯỚC lần nạp đầu tiên — các con số đổi theo gói và theo thời gian, và tài liệu này không chép lại con số nào để tránh tin nhầm. Nếu vượt: nạp từng phần (API nhận danh sách `phones`, chọn một phần ứng viên mỗi lần). (Kịch bản `scripts/import-staff.mjs` từng nêu ở đây và cả đường đồng bộ nhân viên từ Sheet đã gỡ ở ADR-0071 — mục này nay chỉ còn giá trị lịch sử.)

### 3. Sau khi áp lần 1 trên remote — kiểm nhanh bằng một lượt gọi API thật
Các câu SQL của module `parties` dùng tham số đánh số `?NNN` và mới chỉ được kiểm trên D1 cục bộ; cần một lượt gọi thật trên remote:
1. Đăng nhập bằng tài khoản ADMIN.
2. `GET /api/locations` (8 địa điểm).
3. `POST /api/parties` (tạo một hồ sơ thử, kèm một liên hệ), rồi `GET /api/parties` và `GET /api/parties/:id`.
4. Đóng liên hệ thử vừa tạo: `POST /api/parties/:id/contacts/:cid/end`.
5. `node scripts/audit-invariants.mjs --db remote` (không `--strict` ở lần 1). Nếu `PRAGMA foreign_key_check` lỗi trên remote thì script thoát mã 2: chạy riêng `npx wrangler d1 execute tourdao-sales-db --remote --command "PRAGMA foreign_key_check"`, tạm bỏ dòng kiểm `R-N1-10` khỏi mảng `CHECKS` (chỉ sửa cục bộ, không commit) rồi chạy lại các kiểm còn lại — như mục "Việc còn treo / nợ" bên dưới đã nêu. Nếu remote từ chối cả lệnh NHIỀU CÂU trong một `--command` (thiết kế "một lần gọi wrangler cho mọi kiểm" hỏng theo cả hai cách), chạy từng câu bất biến một bằng `npx wrangler d1 execute tourdao-sales-db --remote --command "<một câu>"` và đọc kết quả bằng mắt (mỗi câu kỳ vọng 0 dòng / đếm 0).

### 4. Ba quyết định cần chủ dự án
Ghi ngắn, kèm chi phí; chưa sửa gì (không sửa ADR/đặc tả đã duyệt trong bước này).

**(a) Liên hệ chính có thể chồng lấn — và có ĐƯỜNG THẬT qua API hôm nay. CHỐT TRƯỚC KHI ÁP `0011` lên remote.**
`pty_contact_point` chỉ có chỉ mục duy nhất một phần `pty_contact_primary_uq` (`WHERE is_primary = 1 AND valid_to_date IS NULL`: tối đa một liên hệ chính ĐANG MỞ mỗi hồ sơ mỗi loại) — đặc tả đã duyệt chỉ đòi tối đa một liên hệ chính ĐANG MỞ mỗi loại; đặc tả im lặng về ngày kết thúc tương lai. Nhưng ADR-0003 điều 7 nói chống chồng lấn khoảng đã đóng bắt buộc dùng trigger (đã làm cho `pty_party_role`, `pty_party_relationship`), còn liên hệ thì chưa — và đây không phải chuyện giả định: `POST /api/parties/:id/contacts/:cid/end` với `{"validTo":"2099-12-31"}` (mọi ngày tương lai ≥ `valid_from_date` đều được: `validateEndDate` chỉ kiểm định dạng, câu `END_CONTACT` chỉ kiểm `validTo >= valid_from_date`) đóng liên hệ chính bằng một ngày TƯƠNG LAI → dòng rời khỏi chỉ mục một phần NGAY → thêm liên hệ chính mới → hai liên hệ chính cùng hiệu lực hôm nay. Hiển thị không sai (mọi chỗ đọc chỉ lấy dòng `valid_to_date IS NULL`), nhưng lịch sử vi phạm ADR-0003 điều 7 và không kiểm nào bắt.
Lưu ý khi chọn: từ đợt sửa sau rà soát toàn nhánh, khi hồ sơ không còn liên hệ chính ĐANG MỞ (kể cả vì liên hệ chính đã đóng bằng ngày TƯƠNG LAI — dòng đó có `valid_to_date` khác NULL nên bị coi là không còn chính), thêm một liên hệ mới cùng loại sẽ TỰ ĐỘNG thành liên hệ chính (mã ghi đè cả `isPrimary: false`). Vì vậy kịch bản chồng lấn ở trên nay xảy ra chỉ với hai thao tác (đóng bằng ngày tương lai rồi thêm số mới), không cần client yêu cầu `isPrimary: true`.

Ba phương án, chủ dự án chọn một (chưa chọn thay):
- **(i) Chặn ở mã:** từ chối `validTo > hôm nay (giờ Việt Nam)` ở route đóng liên hệ. Chi phí thấp nhất, làm ngay được, không đụng DDL và không cần duyệt lại gì; đổi hành vi nhỏ (không còn hẹn trước ngày kết thúc trong tương lai cho liên hệ).
- **(ii) Trigger, đúng ADR-0003 điều 7 nhất:** thêm 2 trigger `pty_contact_primary_no_overlap_{ins,upd}` vào DDL tham chiếu (`docs/superpowers/specs/2026-09-20-n1-schema-reference.sql`) và TÁI SINH `0011`. Rẻ nếu làm TRƯỚC khi áp `0011` lên remote (sau khi áp thì phải thêm một migration mới); cần chủ dự án duyệt lại DDL đã duyệt.
- **(iii) Chấp nhận, chỉ giám sát:** thêm một kiểm "hai liên hệ chính chồng lấn" vào `scripts/audit-invariants.mjs`. Không đổi schema, không đổi hành vi; chỉ phát hiện SAU khi đã xảy ra chứ không chặn.

**(b) Nhật ký `staff_updated` ghi SĐT — ĐÃ QUYẾT VÀ ĐÃ SỬA (chủ dự án chốt SỬA, 2026-09-21).** `src/modules/accounts/index.ts` (route `PATCH /api/staff/:id`) từng ghi `SĐT ${t.phone} → ${patch.phone}` vào nhật ký, trái ràng buộc "nhật ký không ghi SĐT, email, MST" (lỗi có từ trước N1). Nay chỉ ghi "đổi SĐT đăng nhập", không ghi số; có hai bài kiểm ở `src/modules/accounts/patch-staff.test.ts` (đỏ trước, xanh sau). **Dòng nhật ký `staff_updated` CŨ trên production vẫn còn số** (nhật ký chỉ-thêm, không xoá; chỉ admin xem ở trang nhật ký) — giữ nguyên.

**(c) ADR-0005 mục Quyết định 2 lệch DDL đã duyệt — ghi errata.** ADR viết `stf_permission(staff_id, permission_type_code, created_at, created_by)`, khoá duy nhất `(staff_id, permission_type_code)`; DDL đã duyệt và `0012` thực tế có `id`, `valid_from_at`/`valid_to_at`, đủ bốn cột kiểm toán và chỉ mục duy nhất MỘT PHẦN `stf_permission_open_uq … WHERE valid_to_at IS NULL` (đóng/mở lại quyền giữ lịch sử, đúng "không xoá cứng" của ADR-0003 điều 8). Mã theo DDL; chỉ cần chủ dự án đồng ý ghi errata vào ADR-0005 (chi phí: chỉ tài liệu).

## Diễn tập khôi phục (cách làm: `docs/KHOI-PHUC-DU-LIEU.md`; mỗi lần một mục, mới nhất trên cùng)

### 2026-12-03 — lần đầu, phần cơ sở dữ liệu: ĐẠT
Chủ chạy hai lệnh ở thư mục gốc, trên bản chính `a528bfaa6` (chưa có ADR-0238 Phần 1). Phiên điều phối đọc đầu ra trong cửa sổ của chủ rồi chuyển lại; phiên ghi mục này không tự thấy đầu ra.

- **Sao lưu** (`scripts/sao-luu.mjs`, có `--khong-r2`): 05:35:17 → 05:35:33 giờ Việt Nam, dòng cuối `XONG`. 561 câu cấu trúc, 823 trigger, dữ liệu 12,0 MB; bản mã hoá 2,5 MB, công cụ thử mở lại được, đủ ba tệp cơ sở dữ liệu. Tên bản: `tourdao-20261203-0535.tar.gz.enc`.
- **Diễn tập** (`scripts/dien-tap-khoi-phuc.mjs`) trên đúng bản đó, xong lúc 05:35:56 giờ Việt Nam: nạp được vào cơ sở dữ liệu tạm trên máy; soát bất biến `--strict` «Mọi bất biến đạt, 3 cảnh báo» (mã thoát 0); năm con số (đơn, dòng tiền, tài khoản, hồ sơ, nhật ký) **khớp** production; `KẾT LUẬN: ĐẠT`. Con số cụ thể không chép vào đây vì kho mã đang công khai.
- **Thời gian dựng lại:** công cụ in 0 phút (làm tròn, tức dưới 30 giây), tính cả giải mã, nạp, soát, đếm. Mục tiêu ≤ 1 giờ.
- **Time Travel:** công cụ in ra một điểm khôi phục hiện tại. **Chưa đọc được thời hạn giữ** (bao nhiêu ngày).
- **Chưa gồm:** sáu kho tệp R2 (ảnh giấy tờ, vé, biên lai, ảnh bàn giao), vì máy chưa có khoá chỉ-đọc. Nội dung ba cảnh báo chưa xem (lượt soát production khi triển khai 3.57 ngày 01/12 cũng báo 3 cảnh báo; chưa đối chiếu có phải cùng ba cảnh báo không).
- **Dọn chỗ tạm:** phiên điều phối kiểm thư mục tạm không còn `tourdao-dien-tap-*`, `tourdao-sao-luu-*`.
- **Hệ quả:** điều kiện «phát hành sau diễn tập» của ADR-0238 Phần 1 đã thoả. Mục `HC-5.19` **vẫn mở**; phần còn lại để đóng ghi ở khoá `dien_tap_2026_12_03` của mục đó (`docs/quyen-hoan.json`).

## Việc còn treo / nợ
- **Nợ — lời khai ghi kèm khoản nộp (ADR-0246, bản 2):** lời khai «Khách đã trả đối tác» ghi kèm một khoản nộp được nhận ra bằng bốn trường trùng nhau (cùng đơn, cùng người ghi, cùng mốc `created_at`, người thu là bên đặt = người nộp — `dkLanThuKem` ở `src/modules/billing/khoan-nop-repo.ts`), chưa có khoá nối. Sửa mã quanh `ghiKhoanNop` phải giữ mốc `created_at` chung của hai câu chèn.
- **Nợ có hạn — đổi bên đặt trên NHÁP và phí đưa đón (ADR-0218 Đợt 2, `PUT /api/orders/:id/booker` → `changeBooker` ở `src/modules/orders/repository.ts`):** câu xoá–chèn dòng phí và câu tiền đứng TRƯỚC câu `UPDATE orders` và gác bằng mốc `expectedUpdatedAt` của câu đó (lô nào thắng mốc thì cả hai cùng chạy). Chỉ còn một lệch hẹp: câu `UPDATE` còn điều kiện `BOOKER_VALUE` (hồ sơ bên đặt còn hoạt động và còn vai được hưởng) mà câu phí không có — nếu hồ sơ bị ngưng ĐÚNG giữa lúc kiểm (`resolveBooker`) và lúc ghi thì phí đã tính theo bên đặt mới mà bên đặt chưa đổi (nháp, tự sửa ở lần lưu kế tiếp vì phí tính lại mỗi lần lưu / xác nhận; đơn đã xác nhận không đi đường này). Không phải phát hiện an ninh HIGH nên không vào `docs/quyen-hoan.json`. **Hạn xử lý: 2027-02-28** — thêm câu «chốt thua» (khuôn ADR-0094 / trigger `transfer_fee_confirm_lost` của `0169`) cho lô này, hoặc đưa điều kiện `BOOKER_VALUE` vào câu phí. Người nhận: chủ dự án quyết thời điểm. Kiểm độc lập Đợt 2 nêu ngày 18/11.
- **Phí đưa đón do văn phòng chọn (ADR-0214, migration `0173`, nhánh `claude/heuristic-turing-a00d98`) — phí vẫn chưa chạy tới khi Quản trị đặt «ngày bắt đầu áp».** Sau khi nhánh lên, mỗi lượt đón chỉ có ô «Phí đưa đón» (biểu mẫu đơn, bảng Còn vé) từ ngày áp; trước đó Nền tảng chạy như hôm nay. Đặt ngày áp là việc của chủ / Quản trị, sau khi xem ảnh `docs/evidence/2026-11-phi-don/phi-don-chon-*.png`. Chờ chủ chọn chữ: «Chưa chọn» (dòng đầu ô) và nhóm câu báo ở Bảng tham chiếu (đang «chờ chọn»). Kịch bản Chrome: `phi-don-chon-smoke.mjs` (ô chọn phí) cùng hai kịch bản cũ đã sửa theo luật mới; nợ kỹ thuật ở nhật ký thi công `docs/superpowers/plans/2026-11-16-phi-don-van-phong-chon-thi-cong-nhat-ky.md`.
- **Xem như vai trò khác (ADR-0180) chờ gộp và phát hành:** xem mục «ĐANG CHỜ PHÁT HÀNH: Toàn quyền xem như vai trò khác» ở đầu tệp; còn chờ chủ: dấu vai ở sổ riêng của module khác, và xem hình thật (Chrome, iPhone). Danh sách việc của chủ (trùng số ADR 0180, view `v_aut_*`, hiện dấu ở trang Nhật ký, Bảng tin, sổ riêng, số migration, chữ «vai trò»/«Thoát»): ở mục chờ phát hành đó.
- **CHƯƠNG TRÌNH KHẮC PHỤC KIỂM TOÁN 1–2/10 (lập kế hoạch 2026-10-02, CHƯA thi công) — ưu tiên cao nhất, có hạn sổ dừng dây chuyền.**
  - **Kiểm lại trên `main` @`fc268abe`:**
    - 8/9 phát hiện CAO của đánh giá kiến trúc xác nhận;
    - 100/100 tình huống thử nghiệp vụ chạy lại: 59 dòng gắn cờ **vẫn lỗi**.
  - **Tài liệu:**
    - gốc và phương án: `docs/superpowers/specs/2026-10-02-khac-phuc-audit-goc-va-phuong-an.md` (9 gốc R1–R9);
    - lộ trình 8 đợt + bảng truy vết + cổng "xong": `docs/superpowers/plans/2026-10-02-khac-phuc-audit-00-lo-trinh.md`;
    - kế hoạch chi tiết Đợt 0 (`…-01-dot-0-chong-ghi-trung-quyen-tien.md`) và Đợt 1 (`…-02-dot-1-don-huy-coc.md`).
  - **Hạn:**
    - F-02: **ĐÃ ĐÓNG 2026-10-05** (xoá khỏi `docs/quyen-hoan.json`; điều kiện ADR-0094 A-9 đạt: lớp chống ghi trùng lên production từ 1.76, production đang 1.81, T12 4/4 xanh; chủ dự án giao đóng 2026-10-05).
    - TNV-G1 **15/10**: Đợt 1 khó kịp; chủ quyết gia hạn ngày 10/10.
    - F-03, TNV-G3, TNV-G4 **31/10**: Đợt 2, cần chủ "Duyệt" ADR-0088 + ADR-0092.
  - **Checklist theo dõi** (ai làm gì, đánh dấu từng việc): `docs/superpowers/plans/2026-10-02-khac-phuc-audit-checklist.md`.
  - **Câu chờ chủ:** (a)–(f) chủ đã đồng ý 2/10; còn (i)–(x) ở checklist §10.
  - **Đã xong 2/10:** khoá `LAN_GUI_SECRET` đã đặt trên production; TNV-G1 gia hạn tới 31/10 (dữ liệu là demo).
  - **Bắt đầu ngay được:** Đợt 0 (hai luồng), Đợt 1 Phần A "cầm máu", Đợt 5 phần cửa khẩn cấp, Đợt 7.
- **Thông báo màn hình khoá / Web Push (ADR-0036, nhánh `worktree-thong-bao-he-thong`, CHƯA gộp `main`):** Task 1–5 đã thi công; **đã qua lượt rà cuối 2026-09-28 (người kiểm độc lập, toàn bộ Task 1–5), lượt sửa gom (I-1..I-4 + sửa kèm) chờ kiểm lại đúng phạm vi lượt sửa** (nhật ký `.superpowers/sdd/thong-bao-luot-2/`). Runbook triển khai (hai lượt deploy, cách tạo khoá VAPID, tắt tạm): mục "Thông báo màn hình khoá / Web Push" ở trên; hướng dẫn cho chủ: `docs/HUONG-DAN-BAT-THONG-BAO-DIEN-THOAI.md`. **Chưa làm:** chủ chưa tạo cặp khoá VAPID (chưa deploy Lượt A/B nào); kịch bản 10 bước trên iPhone thật hoàn toàn CHƯA thử (không thể thử trước khi có khoá thật); nhóm > 40 máy (chia lô qua Bảng tin) chỉ kiểm bằng test/e2e, chưa thử với số máy thật lớn. **Giới hạn cũ đã sửa (lượt sửa gom 2026-09-28, I-2):** mục "Đang bật trên máy này" trước đây xét theo TỔNG số máy còn hiệu lực của tài khoản (`soMay > 0`) — tài khoản dùng ≥ 2 máy có thể thấy sai; nay máy chủ trả thêm `mayNay` (đúng MÁY ĐANG XEM, qua `?endpoint=`), giao diện dùng đúng trường đó.
- **⚠ NHÁNH `a0-danh-muc-cho-lap-don` BỊ THAY — KHÔNG GỘP (cập nhật 2026-09-27):** việc đã làm bằng ADR-0033 + nhánh `danh-muc-lap-don` (bản 1.19). Đoạn dưới giữ lại làm lịch sử (GĐ2 Phần A0, chủ chọn 2026-09-26). Bản 1.15 (ADR-0028, đang ở production) đổi cổng `GET /api/catalog` từ `office` sang `orders` để Đối tác/Thực tập lập đơn; cách này **lệch ADR-0019** (Q13/A0 chốt route RIÊNG `GET /api/catalog/for-order`, cổng `orders` + `can(staff, "order.create")`, còn `/api/catalog` giữ `office`). Hiện chưa lộ gì (cổng `orders` chưa có FIELD), nhưng khi GĐ2 thêm FIELD vào cổng `orders` thì hướng dẫn viên đọc được danh mục giá. Nhánh A0 tách từ 782d053 (cũ hơn `main` nhiều bản) và **chưa biết** 1.14/1.15/ADR-0028. Tệp cả hai phía cùng sửa (so `git diff --name-only 782d053` của từng phía, 2026-09-26): `src/modules/catalog/index.ts`, `web/order-form.ts`, `src/route-access.test.ts`, `tests/e2e/orders.mjs`, `src/shared/changelog.ts`, `src/shared/app-info.test.ts`, `docs/SO-HANG-RAO.md`, `docs/SYSTEM-DESIGN.md`. Khi đưa về `main`: giữ cách của A0 (`/api/catalog` → `office`, form gọi `/for-order`), **giữ** luật giá/khoá ô của 1.14–1.15 (`holdsPartner`, `retailOnly` ở `web/order-form.ts`/`web/service-card.ts`), đặt số bản sau 1.15. **Không vướng chữ nhưng sẽ đỏ:** khối "Đối tác + Thực tập đọc danh mục" của `tests/e2e/catalog.mjs` (1.15) gọi thẳng `GET /api/catalog` và chờ 200 — phải đổi sang `/api/catalog/for-order`; kịch bản Chrome bằng chứng `docs/evidence/2026-09-26-mo-danh-muc-doi-tac/kich-ban/doi-tac-lap-don-smoke.mjs` cũng vậy (ngoài `npm test`/e2e, chỉ vỡ khi chạy lại bằng chứng). Trình chủ **ADR sửa ADR-0028 điều 1** (không sửa ADR đã duyệt — N9). Nhật ký: `docs/superpowers/plans/2026-09-26-va-3-loi-kiem-toan-nhat-ky.md` mục cuối.
- `staff.role` (ghi hằng `'sales'`) và `staff.full_name` (ghi `''`) là cột chết có chủ đích; gỡ khi lần đầu phải dựng lại `staff` (ADR-0003 điều 10). `docs/data-dictionary.json` ghi `deprecatedColumns`.
- Module `accounts`, `audit`, `catalog`, `orders` còn ở `LEGACY` của `src/architecture.test.ts` (SQL chưa đăng ký); `wonGuard` của `orders` đọc `audit_log` (ngoại lệ tới N2).
- Sắp xếp danh sách nhân sự/hồ sơ theo `sort_key` dùng `COLLATE NOCASE` — chữ có dấu chưa theo chuẩn tiếng Việt (danh sách chỉ vài chục dòng; nếu cần sắp lại ở mã bằng `Intl.Collator('vi')`).
- `PRAGMA foreign_key_check` trong `audit-invariants` chưa kiểm được trên D1 remote từ máy này; nếu lệnh lỗi trên remote thì chạy riêng `npx wrangler d1 execute tourdao-sales-db --remote --command "PRAGMA foreign_key_check"`.
- Tiếp theo: N2 (người đặt/khách đi tour trên đơn, gộp hồ sơ, phân công, `updateDraftOrder` theo id bền — ADR-0006), N3 (sổ thu tiền, hoá đơn, sửa sau xác nhận), N4 (giá net HDV).
- Trang chủ mới (`/home`, `GET /api/orders/dashboard`): phần "còn thiếu tiền" của `getDashboard()` (`src/modules/orders/repository.ts`) quét TOÀN BẢNG `orders` (`EXPLAIN` cho `SCAN orders`, không có index trên `orders.status`) — chi phí tăng tuyến tính theo số đơn ĐÃ XÁC NHẬN. Chấp nhận được ở quy mô hiện tại (30 nhân viên); cần xem lại (thêm index hoặc đổi truy vấn) khi dữ liệu lớn.
- Trang chủ mới: biên an toàn thanh tab dưới cùng ở khổ điện thoại 390px chỉ còn 13px (đo bằng Chrome headless, `env(safe-area-inset-bottom)` = 0 trên môi trường đo — trên iPhone thật biên này NHỎ HƠN vì vùng an toàn thật > 0). Nếu sau này thêm mục điều hướng nữa ở thanh tab thì phải đo lại (kịch bản `docs/evidence/2026-09-23-trang-chu-moi/kich-ban/trang-chu-smoke.mjs`, mục D).
- **Face ID lát 2 (đăng nhập bằng Google) chưa lập kế hoạch:** mô phỏng chuyển hướng qua tên miền khác ở lát 0 chưa có kết quả (`docs/evidence/2026-09-23-passkey/ket-luan-lat-0.md`) — chưa rõ cửa sổ app cài (PWA) có giữ cookie và quay về đúng cửa sổ sau khi rời tên miền hay không. Phải thử lại bước đó trước khi lập kế hoạch lát 2. Zalo (lát 3, nếu chủ muốn) để sau.
- **Route đăng nhập bằng Face ID chưa có hạn mức riêng theo SĐT/tài khoản** (`POST /api/auth/passkey/login`) — chỉ có hạn mức xin thách thức theo IP ở `POST /api/auth/passkey/options` (`CHALLENGE_IP_LIMIT`, 120 lần/15 phút); route `login` không tự giới hạn số lần thử assertion. Rủi ro thấp (một khoá sai gần như không đoán được — không phải PIN 6 số) nhưng ghi nhận là giới hạn đã biết, chưa có test/route chặn riêng.
- **Kịch bản e2e `passkey` không trả lại mã PIN của tài khoản FIELD** (`tests/e2e/passkey.mjs`, quanh dòng 229–237: admin đặt lại PIN, kịch bản dùng mã mới rồi không đặt về `ACCOUNTS.field.pin`) — chạy `passkey` TRƯỚC `maintenance` (vd `npm run test:e2e -- passkey maintenance`) thì `maintenance` đỏ vì đăng nhập FIELD sai PIN. Thứ tự đủ bộ hiện tại (`maintenance` trước `passkey`) không dính. Có từ `d808c36`; chưa sửa (ghi nhận khi kiểm nhánh Trợ giúp, 2026-09-23).
- **Mô hình người–vai–quyền GĐ1 (ADR-0018, nhánh `gd1-mo-hinh-vai`, migration `0024`), bảy điểm ⚠️ chờ chủ hoặc phiên GĐ2 quyết** — chi tiết và bằng chứng: `docs/superpowers/plans/2026-09-24-mo-hinh-vai-thi-cong-nhat-ky.md`:
  1. Hồ sơ đang giữ vai "Kế toán" (mã cũ `ACCOUNTANT`) không gắn địa điểm, đang mở, sẽ được đọc là vai mô hình mới sau khi áp `0024` (câu đếm ở mục runbook `0024` phía trên) — quyền không đổi, chỉ đổi nơi sửa (trang Nhân viên thay vì route quyền cũ).
  2. Tạo tài khoản MỚI trên một hồ sơ ĐÃ CÓ vai kiểu cũ (`STAFF`/`SALES`/`GUIDE`/`AGENT`) không tự đóng các dòng vai cũ đó — đổi vai (không phải tạo tài khoản) mới đóng. Là câu hỏi dữ liệu, không phải lỗi.
  3. Route vai còn nhận gán MỚI cho mã vai đã ngưng dùng (`active = 0`) — chưa bị chặn ở máy chủ.
  4. Một quản trị viên tự sửa vai của CHÍNH MÌNH ở trang Nhân viên nhận lỗi 403 tiếng Việt (không có nút khoá riêng, chỉ chặn lúc lưu) — cần polish giao diện sau.
  5. ✅ ĐÃ XỬ LÝ 2026-09-26 (ADR-0028, bản 1.15): chủ dự án chọn mở danh mục CHỈ-ĐỌC, kèm giá bán lẻ, cho cả Thực tập và Đối tác (`GET /api/catalog` cổng `orders`). ~~Thực tập sinh lập được đơn nhưng nhận 403 khi mở danh mục dịch vụ.~~
  6. ⚠️ Nợ (a): "vai đang mở" = `valid_to_date IS NULL` ở mọi nơi — dòng vai tài khoản có NGÀY KẾT THÚC trong tương lai, hoặc dòng "Kế toán" GẮN MỘT NƠI, không được luật nhóm (LC-3) và kiểm "chọn đủ vai" nhìn thấy, và không đóng được từ cả trang Hồ sơ lẫn trang Nhân viên (câu đếm ở runbook `0024` cho biết có bao nhiêu).
  7. ⚠️ Nợ (b): danh sách Nhân viên chỉ hiện TÊN VAI cho tài khoản đã gán vai (`web/staff.ts` `accessLabel`), dù tài khoản có thể có thêm quyền cộng tay — nhãn có thể thiếu.
- **Bảng tin (ADR-0022) — ĐÃ lên production bản 1.16 (2026-09-26); việc còn treo, gom một lần** (chi tiết: `docs/superpowers/plans/2026-09-25-bang-tin-de-xuat-luat.md`, `docs/superpowers/plans/2026-09-26-bang-tin-ban-giao-dieu-phoi.md` §6, mục "Task 11" của nhật ký thi công):
  1. **Task 13 — thử iPhone thật (chủ):** danh sách ở `docs/superpowers/plans/2026-09-25-bang-tin-ke-hoach.md` Task 13; lặp lại một lượt ngắn trên production sau phát hành. Chưa kiểm: Safari iPhone thật, khoá màn hình ≥ 1 phút, mất mạng thật, CSP `wss:` qua LAN, trình đọc màn hình (dải "Tải lại" nằm trong nền `inert`).
  2. **Chủ duyệt các đề xuất luật** (chưa hiệu lực; AI không tự sửa `docs/ARCHITECTURE.md`, `web/CLAUDE.md`, `src/CLAUDE.md`): ngoại lệ "gốc lắp ráp nạp tệp lớp Durable Object", hàng bảng kịch bản Chrome cho `bang-tin-smoke.mjs`, ngoại lệ import `.ts` ở hai tệp `web/*-logic.ts`, cập nhật danh sách module ở `src/CLAUDE.md`. Trong lúc chờ, `docs/SYSTEM-DESIGN.md` §16 ghi hai chỗ mã lệch chữ luật.
  3. **Quyết định thiết kế chờ chủ:** (a) R24 — khi bảng/hộp đang mở, dải "Tải lại" và cả thông báo nổi nằm DƯỚI lớp phủ (`.toast-vung` z-index 40 < `.sheet-root` 50); (b) R16 — `POST /api/orders/:id/handler-money-edit` phát tin `tien` cả khi số khách y nguyên (sửa đụng hợp đồng tiền orders↔dispatch); (c) "chấm đếm" cho Đối tác (ADR-0014 điều 12) chưa có; (d) quyết định (5) của ADR-0023 về ô `order.view` của Hướng dẫn viên — khi đổi, bài NT-3 đỏ CÓ CHỦ ĐÍCH và buộc hỏi lại chủ (`docs/SO-HANG-RAO.md`).
  4. **Ngoài phạm vi nhánh này (Đợt E, thị giác, thấy ở ảnh bằng chứng):** chip số khách bị cắt ở 390 px ("2NI") trên danh sách đơn; huy hiệu "Đã xác nhận" xuống dòng lệch cạnh mã đơn ở 1040 px trên `/order`.
  5. **Chưa kiểm/nợ nhỏ:** 8/10 vị trí gọi `dongBangTin` chưa có ca e2e (`docs/SO-HANG-RAO.md`); kiểm lại bảng giá Durable Object trên tài khoản Cloudflare thật; deploy commit cũ trước-DO bằng `wrangler deploy` (chưa kiểm — không thử); danh sách Minor đã hoãn ở bàn giao §6 (vd `laSuKienHopLe` thiếu ca "5 khoá, một khoá sai tên", `docHanGiay` nhận "1e3", `tram.ts` nhận socket trước `setAlarm`, gốc lắp ráp `baoThayDoi` chưa có test đơn vị).
- **Tốc độ đợt 1 (ADR-0102) — đã gộp vào `main` (commit đầu nhánh `20167ef`) và đã chạy thật trong bản 1.84 trên production** (kiểm 2026-10-06, chỉ đọc: `20167ef` là tổ tiên của `main`; `kiem-phien-ban.mjs --sau-deploy` ĐẠT; `/giao-dien.css` và `/api/giao-dien.css` đều trả 200, `text/css`, `etag "v3"`; trang `/orders` có thẻ `href="/giao-dien.css"`). Sổ: `docs/superpowers/plans/2026-10-05-toc-do-dot-1-thi-cong-nhat-ky.md`. **Chưa kiểm:** iPhone thật (mục "quay lại app", "đổi màu công ty"); hiệu quả Smart Placement — lần thử 01:47Z 2026-10-06 header `cf-placement` ra `local-SIN` (chưa thấy `remote-…`; Cloudflare cần tới ~15 phút phân tích và có thể không đổi gì) nên **chưa kết luận có lợi hay không**; chưa đo số giây. Chủ đo bằng `cf-placement` + biểu đồ Request duration; không lợi thì xoá dòng `placement` ở `wrangler.jsonc` rồi triển khai lại. Đợt 2 (gộp câu D1, chuông thông báo, chỉ mục) chưa làm.
- **Sổ đại lý đợt 1 (nhánh `claude/so-tien-luot-2-dai-ly`, migration `0090`, đã gộp `main` và đã lên production bản 1.87 ngày 2026-10-12) — việc còn treo, gom một lần** (runbook: mục «Lần phát hành kế tiếp: sổ đại lý đợt 1» ở trên; nợ nhỏ từng mục: `docs/BACKLOG.md` «Sổ đại lý đợt 1 — nợ nhỏ»):
  1. **Chụp bù đơn cũ** (đợt 2): đơn xác nhận trước khi có bảng mức không có bản chụp; khối «Phần đối tác» ghi «Đơn xác nhận trước khi có bảng mức», `R-ORD-T1w` cảnh báo vĩnh viễn, `R-ORD-T1` đỏ nếu có đơn xác nhận bằng mã cũ sau ân hạn.
  2. **Gộp hồ sơ trùng (ADR-0068) với bản chụp:** gộp đổi bên đặt của đơn chưa giao sang hồ sơ giữ lại nhưng bản chụp giữ `beneficiary_party_id` cũ; đợt 2 quyết (chụp lại hay theo chuỗi gộp).
  3. **`R-BIL-2`** («đơn Đã giao thiếu dòng giá vốn») chưa vào bảng kiểm khoá tháng — đợt 2.
  4. **Mở khoá «Đã giao» cho đơn có người hưởng:** đơn mới có bên đặt là đại lý bị giữ ở «Đã giao» (nên chưa «Hoàn thành» được) tới đợt 2.
  5. **Giới hạn «chỉ đại lý cá nhân»:** hồ sơ TỔ CHỨC chưa mang được vai được hưởng (`POST /api/parties/:id/roles` trả 409 `role_via_account` cho vai bên ngoài; tạo tài khoản chỉ gắn hồ sơ cá nhân), nên ô «Đặt qua đối tác» chưa tìm thấy công ty lữ hành. **Cần ADR:** cho Quản trị gán vai cho hồ sơ tổ chức, hoặc ghi rõ đợt 1 chỉ hỗ trợ đại lý cá nhân (chủ chọn để sau 2026-10-09).
  6. **Chờ chủ:** duyệt nhãn chữ trên các màn mới («Hoa hồng», «Giá đại lý», «Khách tính», «Mức», «Người bán») và bố cục qua ảnh ở `docs/evidence/2026-10-08-so-dai-ly-dot-1/`; ca sổ vàng `golden/so-cong-no-luot-2.json` chờ chủ hoặc Kế toán xác nhận từng ca; các đề xuất sửa luật ở `docs/superpowers/specs/2026-10-08-so-dai-ly-dot-1/de-xuat-luat-dot-1.md`.
  7. **Chưa kiểm:** kịch bản Chrome `so-dai-ly-smoke.mjs` chỉ chạy trên D1 tạm với danh mục giả; chưa đo mạng điện thoại thật; `audit-invariants --db remote` đã chạy sau phát hành 12/10 (đạt, 4 cảnh báo — xem mục trạng thái ở đầu tệp).
