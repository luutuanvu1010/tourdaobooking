# Sổ điều phối thi công: một loại khách là đối tác (phần một)

- **Bảng việc:** `docs/superpowers/plans/2026-12-07-mot-loai-khach-danh-sach-viec.md` (nơi duy nhất ghi «còn bao nhiêu việc»). **Bản thiết kế:** `docs/superpowers/specs/2026-12-07-mot-loai-khach-doi-tac-design.md`.
- **Sổ này** là hồ sơ có ngày: ghi phán quyết của điều phối, chỗ kế hoạch lệch mã, nợ, số đo thời gian. Không sửa lại cho khớp về sau; điều gì đổi thì thêm dòng mới có ngày.
- Mỗi bản phát hành một mục lớn. Bản nào chưa bắt đầu thì chưa có mục.

---

## Bản 1 — đối tác thấy hoa hồng trước khi gửi đơn (lát D)

- **Kế hoạch:** `docs/superpowers/plans/2026-12-07-mot-loai-khach-ban-1-tinh-thu-hoa-hong.md`. **ADR:** `docs/adr/ADR-0243-doi-tac-thay-hoa-hong-truoc-khi-gui-don.md`.
- **Worktree** `.claude/worktrees/ban-khai-man-10c907`, nhánh `claude/dazzling-villani-8d2b36`, cắt từ bản chính `ebbceb8dc` (bản 3.75). Nhánh kế hoạch `claude/simplify-registration-flow-0a004a` (`7febc8076`, chỉ sáu tệp tài liệu) nhập vào nhánh này ở lần lưu `77fc49e54`.
- **Vai của phiên:** thi công và điều phối. Không tự nghiệm thu (Hiến pháp N8): Task 5 giao người kiểm độc lập và người đánh giá giao diện.

### 1. Kiểm phiên song song (7/12/2026, 22 giờ)

Đã chạy đủ bốn phép của mục 4 bảng việc: `git worktree list` (39 worktree), 15 nhánh mới sửa nhất, danh sách phiên không lọc theo nhóm, số migration và số ADR trên bản chính lẫn 40 nhánh chưa nhập.

- **Không nhánh chưa nhập nào sửa** `src/modules/orders/thuong-mai.ts`, `src/modules/orders/index.ts`, `web/order-form.ts`, `src/modules/orders/rules.ts`, `src/shared/contracts.ts` (so từ điểm tách khỏi bản chính). Sáu worktree có phiên đang sống đều không còn phần chưa lưu.
- **Số ADR kế tiếp 0243, migration kế tiếp 0202:** không nhánh nào, không worktree nào (kể cả phần chưa lưu) giữ ADR từ 0243 trở lên hay migration từ 0202 trở lên. Bản 1 không có migration.
- **Một phiên đang sống chạm tệp DÙNG CHUNG kiểu «thêm dòng»:** nhánh `worktree-xoa-dot-2` (đi trước bản chính 7 lần lưu, lần cuối `e11c1e3ca` lúc 21:57 ngày 7/12; việc «xoá nhiều dịch vụ») đã thêm mục nhật ký thay đổi **3.76** và sửa `docs/BANG-THAM-CHIEU.md`, `src/shared/bang-tham-chieu-*.ts`, `src/shared/changelog.ts`, `docs/KICH-BAN-CHROME.md`, `docs/SO-HANG-RAO.md`, `src/goi-trang-nhe.test.ts`, `docs/HANDOFF-N1.md`. Không chạm ba tệp lõi của bản 1 nên không phải lý do dừng; xem phán quyết R4.

**Kiểm lại sáng 8/12, 04:50 (sau khi chủ duyệt, trước khi giao Task 1).**

- Bản chính ở máy đã lên `e11c1e3ca`: đúng bảy lần lưu của nhánh `worktree-xoa-dot-2` (bản 3.76). `origin/main` còn `ebbceb8dc`, vì lệnh `npm run day-len worktree-xoa-dot-2` của chủ đang chạy (bắt đầu khoảng 04:47). Bảy lần lưu đó không chạm tệp lõi nào của bản 1; có chạm các tệp dùng chung đã kể ở trên. Xem R7.
- Không worktree nào có phần chưa lưu ở năm tệp lõi.
- Ba nhánh chưa nhập có sửa `src/modules/orders/index.ts` so với điểm tách khỏi bản chính: `claude/jolly-hugle-4b03ff` (dừng 7/12 vì trùng việc), `worktree-adr-0199-van-phong-nhap-coc` (13/11), `worktree-xac-nhan-don-2` (19/10). Cả ba không có worktree đang mở và đứng yên từ ngày ghi, nên không phải lý do dừng. Dòng «không nhánh chưa nhập nào sửa» của lượt kiểm tối 7/12 vì thế chưa đủ: đúng ra là «không nhánh nào còn người làm».

### 2. Kiểm kê lại chữ ký ở mục «Giao diện mã» (mã ở `77fc49e54`)

| Tên trong kế hoạch | Mã thật | Kết luận |
|---|---|---|
| `cheDoThuongMai` (`thuong-mai.ts`) | Bảy trường `laDoiTac, laDonCuaMinh, coXemDon, coXemThuongMai, chiXemDonDuocGiao, partyId, nguoiHuong`; luật 4 nằm ở dòng `if (v.laDoiTac) return …` | Khớp. Task 1 thêm `quanLyCuaBen` |
| Hai nơi gọi `cheDoThuongMai` trong `orders/index.ts` | Route `GET /api/orders/:id/thuong-mai` (chưa lấy `laQuanLyCuaBen` từ `ctx`) và hàm trong `canhBaoGiamGiaCuaDon` của `GET /api/orders/:id` (route này đã có `laQuanLyCuaBen`) | Khớp |
| `ctx.laQuanLyCuaBen: (partyId: string \| null) => Promise<boolean>` | Đúng chữ ký; gốc lắp ráp tiêm, một định nghĩa `laQuanLyCoHieuLuc` ở `src/index.ts` | Khớp |
| `dungThuongMai(v: { laDoiTac; xemNguoiBan } & PhanThuongMai)` | Đúng; `PhanThuongMai` gồm `duKien, chuaChup, chup, dichVu, ten, congTyChuId, giamGiaHieuLuc, phiDon, ghiTay?` | Khớp bước 8 của Task 2 |
| `validateOrder` (`rules.ts`), khối «từ Đơn cần ít nhất một dịch vụ tới hết phép cộng tạm tính» | Khối đó KHÔNG liền mạch: giữa bước ghép chặng (`withLegs`) và bước cộng dòng có đoạn kiểm danh sách hành khách (`passengers`); `validateOrder` còn dùng `legsGiven` của bước ghép chặng | **Lệch.** Phán quyết R1; đã sửa mục «Giao diện mã» và bước 3 của Task 2 trong kế hoạch |
| `priceGuard(staff, order: ValidOrder, ctx, batNhapTay)` | Chỉ đọc `order.services`, `order.items` | Khớp (đổi kiểu tham số thành `Pick<…>` được) |
| `tranGiamGiaNhap` | Khối chép tay `docBangChoChup` + `chupDon`, khoá tạm `dv-<thứ tự>`, chỉ chạy khi có bên đặt | Khớp |
| `tinhPhiNhap(db, dv, { bookerPartyId, doiTay, ngay })`, `dichVuNhapChoPhi`, `PhiNhap { apDung, tong, theoChang, thieu, chiTiet }` | Đúng | Khớp |
| `benDangThayMat: (t: unknown) => Promise<KetQuaChonTuCach>`, `tuCachGui`, `loiTuCach`, `failure`, `thanKhiKhongNhapNoiDon(db, staff, than, luc)`, `coPhiDonTrongThan`, `doiTayTheoThan`, `manualPolicy`, `tienChoHoaHong`, `coNguoiHuongDon` | Đều có, đúng chữ ký | Khớp |
| `ThuongMaiDoiTacDto`, `chuHoaHongDoiTac(v, dinhDang)`, `recompute()`, `collect()` của `web/order-form.ts` | Đều có | Khớp |

### 3. Quét trước khi thi công (cặp task chung tệp hoặc chung giao diện mã)

| Cặp / task | Bên sinh ra ↔ bên dùng | Thấy gì |
|---|---|---|
| Task 1 ↔ Task 2 | `cheDoThuongMai(…, quanLyCuaBen)`, `quanLyCuaCacBen` ↔ bước 6.6 của route tính thử | Khớp. Cả hai sửa `orders/index.ts`, làm lần lượt nên không giẫm nhau |
| Task 1 (tự thân) | Bảy ca của bài kiểm ↔ luật 4 mới | Khớp từng ca (đã tính tay): ca 4 dừng ở luật 1, ca 5 ở luật 3, ca 6 không giữ quyền Đối tác |
| Task 1 ↔ `canhBaoGiamGiaCuaDon` | Luật 4 mới ↔ cảnh báo «giảm giá vượt hoa hồng» ở trang đơn | Người quản lý từ nay cũng nhận cảnh báo này trên đơn mình lập thay tổ chức. Đúng ý (cùng một hàm quyết); ADR-0243 ghi rõ ở Đ2 |
| Task 2 (tự thân) | Sáu ca `dungTinhThu` ↔ luật của hàm | Khớp từng ca |
| Task 2 (tự thân) | `kiemDichVuCuaThan` «tách nguyên văn» ↔ `validateOrder` | Lệch, xem R1 |
| Task 2 ↔ bài quét sẵn có | Route POST mới ↔ `src/route-access.test.ts` (danh sách route + số đếm), bài quét lệnh ghi | Kế hoạch đã dặn khai miễn theo khuôn `POST /api/parties/:id/merge/preview`; nhắc thêm tệp `route-access.test.ts` trong đề giao |
| Task 2 ↔ Task 3 | `TinhThuHoaHongResponse` ↔ `khoiTinhThu` | Khớp. Vừa thiếu mức vừa phí chưa tính được ⇒ «Bạn trả Công ty» hiện «Chờ Công ty cài mức» (thiếu mức đứng trước), đúng luật kế hoạch ghi |
| Task 2 ↔ Task 4 | Các ca (a)…(i) ↔ e2e | Khớp; e2e lặp đúng số |
| Task 3 ↔ Task 4 | Khối trên form ↔ kịch bản Chrome | Chữ «1.000.000 ₫» phụ thuộc hàm định dạng tiền của `web/`; người thi công Task 4 đọc chữ thật trên màn rồi mới ghim |
| Task 4 ↔ phiên khác | Mục nhật ký thay đổi ↔ nhánh `worktree-xoa-dot-2` | Trùng số 3.76, xem R4 |
| Task 1 ↔ trang Chi tiết đơn (`web/`) | Luật 4 mới ↔ điều kiện trình duyệt gọi `GET …/thuong-mai` | Không phải sửa `web/`: `coXemPhanDoiTac` (`src/shared/phan-doi-tac-hien-thi.ts`) chỉ hỏi ô `order.terms.view` với người lập đơn, mà người quản lý chính là người lập ⇒ trang đã gọi sẵn, máy chủ trả 200 là khối hiện |
| Task 3 ↔ trần cỡ gói | Tệp mới của màn Tạo đơn ↔ bài `src/goi-trang-nhe.test.ts` | Bài này chỉ có MỘT trần, cho gói trang Đơn hàng (`web/orders.ts`, 127.576 byte). Gói Tạo đơn (`web/order-form.ts`) không có trần byte. Việc phải giữ: không thêm gì vào tệp mà gói trang Đơn hàng nhập; chữ và luật hiển thị mới nằm ở tệp mới `src/shared/tinh-thu-hien-thi.ts`. Bước 4 và 7 của Task 3 vẫn chạy bài này để chứng minh gói Đơn hàng không đổi |

**Mốc trước khi sửa (7/12, mã `650774c7d`):** `node --test src/modules/orders/thuong-mai.test.ts src/modules/orders/thuong-mai-route.test.ts src/quan-ly-ben-dat-truyen-co.test.ts` ra 48/48 xanh; `npm run typecheck` 0 lỗi. Thư viện trong `node_modules` khớp tệp khoá (0 gói lệch), không cần cài lại.

### 4. Phán quyết của điều phối

- **R1 (7/12, Task 2 bước 3; kế hoạch lệch mã).** `validateOrder` có đoạn kiểm danh sách hành khách nằm giữa bước ghép chặng và bước cộng dòng, và cần `legsGiven`. Quyết: trong `rules.ts` tách hai hàm con không xuất: phần «dịch vụ và chặng» (từ câu «Đơn cần ít nhất một dịch vụ» tới hết `withLegs`, trả `services` và `legsGiven`) và phần «cộng dòng» (trả `items`, `subtotal`). `validateOrder` gọi phần một → đoạn hành khách (giữ nguyên chỗ) → phần hai, nên thứ tự câu báo lỗi không đổi một chữ. `kiemDichVuCuaThan` (xuất) gọi phần một rồi phần hai, trả đúng `Pick<ValidOrder, "services" | "items" | "subtotal">` như kế hoạch. Vì sao: kế hoạch đòi «không đổi hành vi». Giá nếu sai: một vòng sửa trong Task 2.
- **R2 (7/12; sửa một câu dữ kiện, không đổi phạm vi).** Kế hoạch và bảng việc viết danh sách ô nhận cờ người quản lý là điều «chủ đã chốt ở ADR-0213» và «quyết định ngày 17/11 … không xem phần hoa hồng của đơn do thành viên lập». Đã mở lại: ADR-0213 (accepted 16/11/2026) Đ5 kể người quản lý thấy đơn đã gửi, sổ công nợ, hạn mức Trả sau, cấp độ đại lý của tổ chức, và KHÔNG nhắc khối hoa hồng. Danh sách bảy ô `O_NHAN_QUAN_LY_BEN_DAT` cùng dòng «`order.terms.view` không bao giờ nhận cờ» là phán quyết điều phối R13 lúc thi công (sổ `2026-11-16-dang-ky-dot-2-thi-cong-nhat-ky.md`, Task 12), ghim bằng bài `src/quan-ly-ben-dat-truyen-co.test.ts`. Hôm nay người quản lý không thấy khối hoa hồng của MỌI đơn đứng tên tổ chức, kể cả đơn chính họ lập. ADR-0243 viết theo đúng sự thật này.
- **R3 (7/12; cách dùng kỹ năng thi công theo trợ lý).** Task 0 do phiên điều phối tự soạn (kế hoạch dặn; tệp luật chỉ sửa bằng công cụ sửa tệp). Task 1–4: mỗi task một trợ lý thi công (mô hình tầm trung trở lên) rồi một lượt soát theo task (đúng đặc tả và chất lượng mã). Lượt soát cả nhánh của kỹ năng chính là Task 5: MỘT vòng `nguoi-kiem-doc-lap` với đúng ba phép sửa cố ý, chạy song song `nguoi-danh-gia-giao-dien`. Sổ khôi phục của kỹ năng (bị git bỏ qua) chỉ ghi trạng thái task và mã lần lưu; phán quyết chỉ ghi ở sổ này.
- **R4 (7/12; số phiên bản nhật ký thay đổi).** Nhánh `worktree-xoa-dot-2` đã chiếm 3.76. Task 4 xem lại bản chính và nhánh đó rồi mới đặt số: bản chính còn 3.75 thì bản 1 ghi 3.76 và báo chủ rằng bản nào nhập sau phải đổi số; bản chính đã lên 3.76 thì nhập bản chính vào nhánh này rồi ghi 3.77. Trước khi đưa lệnh `npm run day-len` kiểm lại một lần nữa.
- **R5 (7/12; phạm vi kiểm của route tính thử).** Theo mục «Người lập kế hoạch quyết»: route tính thử không chạy lại `resolveLegPlaces`, luật bán theo loại, ngừng bán theo ngày, Trả sau. Điều phối thêm vào cùng nhóm: chính sách hiện / ẩn trường cấp dịch vụ (`apTruongDichVu`) và ô phụ của nháp (`oPhuNhap`). Lý do: form thật không gửi giá trị của ô đang ẩn, nên số tính thử chỉ lệch với thân tự soạn tay; route chỉ đọc, không lộ thêm gì. Ca (h) của Task 2 và e2e ghim «số tính thử = số sau khi gửi».

- **R6 (7/12; điều phải quyết lúc giao Task 3, ghi trước để khỏi quên).** Phần Tóm tắt của màn Tạo đơn hôm nay có dòng «Phí đưa đón: Tính khi lưu» khi đơn có lượt đưa đón (`web/order-form.ts`, trong `recompute()`). Khi khối «Hoa hồng của bạn (dự kiến)» đã hiện số phí thì hai dòng nói hai điều về cùng một khoản. Kế hoạch chưa nói gì. Người thi công Task 3 đọc đoạn đó rồi báo lại; điều phối quyết trước khi viết phần `web/`.

- **Đính chính R2 (7/12, sau khi đã trình chủ).** R13 được ghi ở mục «Câu hỏi còn mở (đã tự quyết — Ruling)» của kế hoạch `docs/superpowers/plans/2026-11-16-dang-ky-dot-2-ke-hoach.md`, tức là AI tự quyết trong kế hoạch thi công ngày 16/11; sổ thi công cùng ngày chỉ dẫn lại. R2 ở trên ghi nguồn là sổ thi công, chưa đủ. Phiên lập kế hoạch (phiên gốc) đã tự mở lại, đã đính chính với chủ ở phiên của nó, và nhờ phiên này sửa hai câu ghi sai nguồn: bảng việc mục 2 điểm 1, và kế hoạch bản 1 ở dòng «Đơn do thành viên lập» cùng dòng Đ2 của Task 0. Điều phối đã tự kiểm nguồn rồi sửa đúng nguyên văn phiên gốc đưa, trong một lần lưu. Cùng lần lưu, câu tương ứng ở Bối cảnh của ADR-0243 (đang «proposed») ghi lại cho khớp; phần Quyết định không đổi chữ nào. Phạm vi thi công không đổi.

- **Chủ duyệt ADR-0243 (8/12, 04:47).** Nguyên văn: «duyệt và thi công», gõ ở khung trò chuyện của phiên này. Chủ không chọn phương án khác cho Đ2 (d), nên đơn do thành viên lập giữ như hôm nay; kế hoạch và đề bài Task 1 đã trích không phải sửa. Dòng Trạng thái của ADR và dòng mục lục đổi thành «accepted» trong cùng lần lưu với dòng này.

- **R7 (8/12; lúc nào gộp bản chính vào nhánh, nối R4).** Bản chính ở máy đang đi trước GitHub vì một lệnh nhập của phiên khác còn chạy. Gộp lúc này thì lệnh nhập của bản 1 về sau có thể đẩy luôn phần chưa qua bộ kiểm của phiên kia (đã xảy ra thật ngày 21/11). Quyết: Task 1 làm trước, vì chỉ chạm `thuong-mai.ts`, `orders/index.ts` và hai bài kiểm, không tệp nào bản 3.76 sửa. Gộp bản chính vào nhánh ngay khi bản chính ở máy trùng `origin/main`, tốt nhất là trước Task 2 (Task 2 sửa `docs/SO-HANG-RAO.md`, Task 3 sửa bảng tham chiếu, Task 4 sửa nhật ký thay đổi và kịch bản Chrome: đều là tệp bản 3.76 đã sửa). Tới lúc giao Task 2 mà hai bên chưa trùng thì vẫn giao, gộp sau. Theo R4, mục nhật ký thay đổi của bản 1 là **3.77**. Giá nếu sai: một lần gộp có xung đột ở tệp kiểu «thêm dòng».

- **Task 1 xong (8/12, 04:57).** Lần lưu `611cd6f83`. Lượt soát theo task: đúng đặc tả, chất lượng đạt, không phát hiện mức Quan trọng trở lên. Hai mục «không kiểm được từ phần thay đổi», điều phối tự xử lý: (a) bài route có đỏ trước khi sửa mã hay không thì phần thay đổi không chứng minh được thứ tự; báo cáo của người thi công ghi đỏ đúng ca người quản lý (404 thay vì 200), và phép sửa cố ý số 1 của Task 5 sẽ thử lại bằng cách khác; (b) điều phối tự chạy lại Bước 6: 50/50 xanh, kiểm kiểu 0 lỗi. Dòng cảnh báo duy nhất trong đầu ra là «SQLite is an experimental feature» của Node, có từ trước. Người thi công dựng «đơn do thành viên lập» bằng đơn đã xác nhận (văn phòng xác nhận thay), vì thành viên không tự gửi đơn được; ca ghim vẫn đúng điều cần ghim.

- **R7 đã làm (8/12, 04:57).** Lệnh nhập bản 3.76 thoát lúc 04:55; bản chính ở máy trùng `origin/main` (`e11c1e3ca`). Thử gộp trên giấy (`git merge-tree`) không xung đột; đã gộp bản chính vào nhánh ở lần lưu `6ca4e6d2d`. Sau gộp: kiểm kiểu 0 lỗi; ba bài của Task 1 và `src/route-access.test.ts` 52/52 xanh. Số route trên bản chính vẫn 635 (bản 3.76 không thêm route), không có migration mới, `package-lock.json` không đổi.

- **R8 (8/12; Task 2, kế hoạch nói thiếu về chỗ phải khai route mới).** Bước 6 của Task 2 chỉ dặn «khai miễn ở bài quét lệnh ghi theo cách `POST /api/parties/:id/merge/preview`». Đã dò trong kho: một route POST chỉ đọc phải được khai ở nhiều nơi hơn. (1) `src/route-access.test.ts`: danh sách, hai số đếm, một dòng lịch sử. (2) Ba danh sách phân loại route ghi của bộ Thùng rác dưới `tests/audit/` (`thung-rac-route-ghi-ds.mjs`, `thung-rac-cau-hinh-ghi-ds.mjs`, `thung-rac-ho-so-ghi-ds.mjs`). (3) Route khai «chỉ đọc» tự vào bài quét đường đọc, nên phải khai cả tham số gieo ở `thung-rac-quet-khung.mjs`, có thể cả khung hồ sơ và khung cấu hình. Lớp chống ghi trùng (công thức z11 của `docs/CHANGE-GUIDE.md`) tự áp cho mọi POST có đăng nhập; route chỉ đọc không ghi dòng nào nên vé không bao giờ bị tiêu, không cần mục miễn (tệp miễn chỉ dành cho route công khai và phải chủ duyệt). Quyết: đưa cả danh sách này vào đề giao Task 2. Người thi công chạy bộ «canh danh sách route» (mốc 8/12 trước khi sửa: 390/390 xanh trong 14 giây, gồm `route-access`, `route-write-guard`, `nhap-tay-guard` và mọi `src/thung-rac-*.test.ts`) cùng các bài của công thức z11; phân loại route mới theo tiền lệ gần nhất; không nới hàng rào nào; báo lại cách phân loại kèm lý do. Chỗ nào khung đòi phán đoán «route này có để lộ dữ liệu đã xoá không» mà tiền lệ không trả lời được thì dừng, hỏi điều phối. Giá nếu sai: đỏ ở `npm test` của Task 4, sửa bằng vài dòng khai.

- **R9 (8/12; thêm một bước vào ca (d) của bài route Task 2).** Người soát Task 1 nhận xét (mức Nhỏ): chưa có ca ở tầng route cho câu «người quản lý thôi có hiệu lực thì mất quyền xem ngay ở lần gọi sau» của ADR-0243 Đ2; Task 1 chỉ ghim ở hàm thuần (`quanLyCuaBen: []` ra 404). Quyết: ca (d) của Task 2 thêm một bước: gỡ người quản lý rồi gọi lại `POST /api/orders/tinh-thu` với cùng thân, khẳng định mã khác 200 và thân không có khoá `doiTac`. Lý do: đây là điểm 5 của «Trọng tâm soát» và là câu chữ của ADR; route mới và route đọc dùng chung `quanLyCuaCacBen` nên một ca đủ ghim dây nối. Giá nếu sai: một ca kiểm thừa.

- **Sửa R9 và bổ sung R8 (8/12, trước khi giao Task 2, sau một lượt soát cách giao việc).** (1) R9 đặt sai chỗ: trên route tính thử, gỡ người quản lý thì lời gọi lại nhiều khả năng bị chặn ngay ở bước kiểm tư cách (`benDangThayMat`), chưa tới `quanLyCuaCacBen`, nên bài xanh mà không thử câu của ADR. Sửa: bước «gỡ rồi gọi lại» đặt ở route đọc của Task 1, trong `src/modules/orders/thuong-mai-route.test.ts`: người quản lý lập đơn thay tổ chức, `GET /api/orders/:id/thuong-mai` ra 200; gỡ người quản lý; cùng lời gọi ra 404. Route đó không kiểm lại tư cách, nên chỉ dây nối mới quyết. Làm trong Task 2. (2) Ca (g) đếm dòng MỌI bảng (lấy tên từ `sqlite_master`, khẳng định có `lg_lan_gui`), không chỉ năm bảng kế hoạch kể: bài tĩnh «chỉ đọc» chỉ quét thân route, không thấy lệnh ghi trong các hàm route gọi, và lời khẳng định «lệnh không ghi thì không có vé» của R8 cần bằng chứng bằng bài. (3) Phân loại ở bộ Thùng rác: route tính thử đọc mã dịch vụ từ thân, tức là đọc cấu hình, nên không xếp «không chạm». `validationContext` dùng `danhMucConSong` nên dịch vụ đã xoá bị từ chối y như ở `POST /api/orders`; khung phân loại đòi chứng minh điều đó thì làm theo tiền lệ của `POST /api/orders`, không rõ thì dừng, hỏi điều phối.
- **Đã kiểm một câu của ADR-0243 Đ3 (8/12).** Câu «Bạn trả Công ty = tổng giá đại lý + phí đưa đón dự kiến, khớp với Phiếu công nợ với Tour Đảo» đúng với mã hôm nay: `src/modules/orders/gia-dai-ly.ts` tính `tong` của phiếu = Σ giá đại lý + Σ phí đưa đón hiện hành (ADR-0203 ĐB3, chủ chọn 14/11). Bản 4 đổi chỗ phí ở biên nhận và tổng tiền của khách, không đổi phiếu. `PhanThuongMai.phiDon` không được `dungThuongMai` đọc, nên Task 2 truyền `phiDon: 0` không làm mất số nào.

- **R6 đã quyết (8/12, lúc Task 2 đang chạy; điều phối tự đọc `recompute()` của `web/order-form.ts` thay cho người thi công Task 3).** Hôm nay, đơn có lượt đưa đón thì Tóm tắt (từ 960px) và bảng chi tiết tiền (dưới 960px) hiện dòng «Phí đưa đón: Tính khi lưu» (các hàng `[data-phi-don]`, ẩn / hiện theo `coLuot` trong `recompute()`). Bản thiết kế, lát D, đặt khối mới «trong Tóm tắt» với một dòng «Phí đưa đón» của riêng nó, nên cùng một khung sẽ có hai dòng cùng nhãn, hai giá trị. Quyết: khi khối tính thử đang hiện dòng «Phí đưa đón» (số tiền, hoặc câu «Chưa tính được, sẽ tính khi gửi.»), ẩn các hàng `[data-phi-don]`; khối ẩn, khối báo lỗi, hay khối không có dòng phí thì các hàng đó giữ đúng như hôm nay. `recompute()` dùng trạng thái khối vẽ gần nhất để khỏi nháy dòng cũ trong 500 ms chờ. Lý do: một khoản, một dòng (MWG T1); việc đảo ngược được, chỉ bề mặt (CLAUDE.md §3, P8), nên điều phối tự quyết, ghi lại ở đây và trong báo cáo cho chủ. Văn phòng và tài khoản không giữ quyền Đối tác không đổi gì. Giá nếu sai: một dòng điều kiện ở `recompute()`.

- **R10 (8/12, người thi công Task 2 hỏi lại hai câu; sửa điểm (3) của «Sửa R9 và bổ sung R8»).** (1) Danh sách route ghi của Thùng rác cấu hình (`tests/audit/thung-rac-cau-hinh-ghi-ds.mjs`): đọc lại đầu tệp thì tiêu chí của nhóm «không chạm» là «route KHÔNG THỂ ghi dòng mới trỏ cấu hình đã xoá», không phải «route không nhận mã cấu hình». Route tính thử không ghi dòng nào, nên thuộc «không chạm», với một lý do mới nói đúng điều đó; hai tiền lệ POST chỉ đọc (`merge/preview`, `ledger/balances`) cũng nằm ở nhóm này. Người thi công đã xếp tạm vào nhóm «miễn» và nâng trần 25 lên 26; bài `src/thung-rac-cau-hinh-ghi.test.ts` canh trần «chỉ được giảm» báo đỏ. Nâng trần là nới hàng rào, AI không tự làm (CLAUDE.md §3); trả trần về 25 đúng nguyên dòng cũ. Điểm (3) cũ («không xếp «không chạm»») là do điều phối đọc nhầm tiêu chí của danh sách. (2) Bài quét đường đọc cấu hình (`tests/audit/thung-rac-cau-hinh-khung.mjs`) báo route «đọc cấu hình mà gieo chưa tới»: khung gửi một thân cố định cho mỗi route POST. Quyết: xếp vào `KHONG_VOI_TOI_CAU_HINH` theo tiền lệ `GET /api/dang-ky/phieu`, lý do nêu đúng chướng ngại đã quan sát, kèm một ca chạy thật: xoá dịch vụ bằng lệnh Xoá thật, rồi so phản hồi của tính thử khi gửi mã đã xoá với khi gửi mã không có (giống hệt từng byte; câu báo có chứa mã thì thay mã bằng chữ giữ chỗ rồi mới so, và ghi rõ). Ca này phải được thấy đỏ một lần (tạm bỏ lọc Thùng rác của danh mục ⇒ đỏ ⇒ hoàn nguyên). Mở rộng khung quét cho nhiều thân là việc lớn hơn bản 1, không làm. Giá nếu sai: một mục ở danh sách và một bài kiểm.

### 5. Lượt soát dữ kiện của ADR-0243 trước khi trình chủ (7/12)

Một vòng, trợ lý `nguoi-kiem-doc-lap` chỉ đọc, soát lần lưu `650774c7d`. Kết luận «đạt có điều kiện»: chín khẳng định đều đúng với mã; không câu nào sai tới mức làm chủ quyết sai. Bốn phát hiện, đã xử lý trong cùng một lần ghi ADR:

- **T1 (Trung), đã sửa.** Câu «họ vốn tính ra được hoa hồng bằng phép trừ» nói quá. Đúng là: chỉ với đơn đã xác nhận, trừ tay từng dòng giữa hai màn; dịch vụ thiếu mức thì phép trừ ra 0 vì phiếu tính dòng đó theo giá bán lẻ (điều phối đã mở lại chú thích kiểu dòng phiếu ở `src/modules/orders/gia-dai-ly.ts`). Bối cảnh của ADR viết lại theo đúng mức đó.
- **T2 (Trung), đã sửa.** Phần «Mất» của phương án khác cho (d) viết như thể bắt buộc thêm ô `order.terms.view` vào danh sách bảy ô. Thật ra còn cách để route tự hỏi thêm cờ. ADR nay nêu cả hai cách và nói cách nào cũng thêm việc cùng một lượt soát quyền. Điều phối thêm một ý người soát chưa nêu: trang Chi tiết đơn chỉ gọi phần hoa hồng khi `coXemPhanDoiTac` đúng, nên phương án đó còn phải sửa điều kiện gọi ở trình duyệt.
- **T3 (Thấp), đã sửa.** Hai câu «Dự kiến, tính theo bảng mức hôm nay…» và «Chưa tính được, sẽ tính khi gửi.» nằm ở lát D (mục 12) của bản thiết kế, không ở bảng mục 7. ADR ghi lại nguồn cho đúng. Kế hoạch (mục «Ràng buộc riêng») cũng ghi «mục 7» cho cả bốn chữ; không sửa kế hoạch vì chữ không đổi.
- **T4 (Thấp), đã kiểm.** Câu «phí đưa đón ghi Tính khi lưu» người soát chưa kiểm ở `web/`; điều phối đã mở `web/order-form.ts` và thấy đúng.

Cùng lần ghi, mục «Quyền và cổng» của ADR đổi thành «Trang ghép ngắn» đủ ba ý của `docs/adr/README.md`, phòng khi chủ trả lời gộp với một câu duyệt đang chờ của phiên khác.

### 6. Nợ (không chặn phát hành)

Chưa có. (Dòng này ghi tối 7/12; các mục dưới thêm từ 8/12.)

- **N1 (8/12, mức Thấp; thấy lúc dò cho Task 2 và 3).** Trình duyệt tự mở một «vé chống ghi trùng» cho mọi lệnh POST và giữ vé ở máy tới khi máy chủ trả lời rõ. Lần tính thử nào đứt mạng, hoặc bị bỏ dở vì người dùng rời trang, để lại một mục; kho giữ tối đa 50 mục trong 24 giờ, mục cũ nhất bị đẩy ra. Trên lý thuyết, 50 lần tính thử hỏng với 50 nội dung khác nhau có thể đẩy mất vé của một lệnh ghi đang chờ bấm lại. Không sửa trong bản 1: cách sửa gọn nhất chạm `web/api.ts` hoặc danh sách route của lớp vé, là mã mọi gói trang đều nhúng, kể cả gói Đơn hàng đang sát trần cỡ gói. Nêu cho người kiểm độc lập ở Task 5 cân lại mức.

### 7. Số đo thời gian

| Việc | Bắt đầu | Xong | Ghi chú |
|---|---|---|---|
| Bước 0, đọc, kiểm phiên song song, kiểm kê lại, quét trước | 7/12 21:57 | 7/12 22:04 | |
| Task 0: soạn ADR-0243, một vòng soát dữ kiện, sửa | 7/12 22:04 | 7/12 22:14 | người soát chạy khoảng 2,5 phút; chờ chủ duyệt |
| Chờ chủ duyệt ADR-0243 | 7/12 22:15 | 8/12 04:47 | qua đêm; không tính vào thời gian thi công |
| Ghi lời duyệt, kiểm lại phiên song song | 8/12 04:47 | 8/12 04:58 | giờ xong là ước lượng lúc ghi; lần lưu thật lúc 04:50 |
| Task 1: thi công | 8/12 04:51 | 8/12 04:55 | một trợ lý tầm trung; một lần lưu; không vòng sửa |
| Task 1: soát theo task, điều phối chạy lại Bước 6 | 8/12 04:55 | 8/12 04:57 | đạt |
| Gộp bản chính (bản 3.76) vào nhánh, chạy lại bài; dò chỗ phải khai route cho Task 2 | 8/12 04:57 | 8/12 05:10 | bộ «canh danh sách route» 390 bài chạy 14 giây |

### 8. Còn treo, trình chủ

- Duyệt ADR-0243, trong đó chọn cho đơn do thành viên lập: giữ như hôm nay (khuyến nghị) hay mở cho người quản lý.
- **8/12, 04:47: đã xong.** Chủ duyệt bằng lời «duyệt và thi công», giữ như hôm nay. Không còn điều nào treo.
