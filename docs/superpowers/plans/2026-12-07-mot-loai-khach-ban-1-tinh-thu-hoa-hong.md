# Kế hoạch thi công bản 1: đối tác thấy hoa hồng trước khi gửi đơn (lát D)

> **Cho người thi công:** dùng `superpowers:subagent-driven-development` (khuyến nghị) hoặc `superpowers:executing-plans`, làm từng task theo thứ tự; bước dùng ô đánh dấu `- [ ]`. Trước khi bắt đầu, đọc lát D ở mục 12 và mục 7, 8, 10 của bản thiết kế, rồi mục «Ràng buộc chung» của bảng việc `docs/superpowers/plans/2026-12-07-mot-loai-khach-danh-sach-viec.md`.

**Mục tiêu:** tài khoản Đối tác thấy thành tiền, hoa hồng, phí đưa đón và số trả Công ty dự kiến ngay trên màn đặt đơn, trước khi bấm «Gửi đơn»; người quản lý có hiệu lực của một tổ chức thấy các số đó cho đơn chính họ lập thay tổ chức, cả ở màn đặt đơn lẫn ở trang đơn.

**Kiến trúc:** một route chỉ đọc `POST /api/orders/tinh-thu` (cổng `orders`) nhận thân giống thân lập đơn, tính bằng đúng các hàm của lệnh lập đơn và lệnh xác nhận (`docBangChoChup`, `chupDon`, `dungThuongMai`, `tinhPhiNhap`), không ghi gì. Luật «ai thấy» nằm trong MỘT hàm thuần `cheDoThuongMai`, dùng chung cho route mới và route `GET /api/orders/:id/thuong-mai`. Trình duyệt chỉ vẽ số máy chủ trả về.

**Công nghệ:** TypeScript (Cloudflare Worker, D1), `node --test`, esbuild; không thêm thư viện.

**Đặc tả:** `docs/superpowers/specs/2026-12-07-mot-loai-khach-doi-tac-design.md` (chủ duyệt 7/12/2026, câu 2 chọn A). Kiểm kê mã ngày 7/12/2026 ở lần lưu `2a6a029c5`, bản chính `ebbceb8dc`.

**Xây trên lỗ đang hở:** không. Bản này không có migration và không chạm sổ. **Kernel 18:** dòng 4 (Quyền).

**Đối chiếu:** Oracle 1 và 4 (một công thức cho một số tiền; quyền là ai × thao tác × phạm vi dữ liệu, máy chủ quyết), MWG T1 (một sự thật: số tính thử và số sau khi gửi cùng một hàm). Chọn: thêm một cửa đọc, không thêm công thức; nới đúng một vế của một hàm thuần, không đụng bảng quyền.

## Ràng buộc riêng của bản 1

- Chỉ số tiền, không tỷ lệ, không «đ/khách», không giá vốn (ADR-0077 C9, ADR-0081): phản hồi dựng từ `ThuongMaiDoiTacDto` bằng chép từng trường.
- Trình duyệt không tự tính hoa hồng hay phí (Hiến chương 5.4).
- Chưa biết thì không bao giờ hiện 0: thiếu mức ⇒ «Chờ Công ty cài mức»; phí chưa tính được ⇒ câu «Chưa tính được, sẽ tính khi gửi.»
- Chữ mới dùng đúng mục 7 của bản thiết kế: «Hoa hồng của bạn (dự kiến)», «Bạn trả Công ty», «Dự kiến, tính theo bảng mức hôm nay; số chốt khi đơn được xác nhận.», «Chưa tính được, sẽ tính khi gửi.» Nhãn dòng còn lại dùng lại chữ đang có ở khối «Hoa hồng của bạn» của trang đơn: «Thành tiền», «Hoa hồng», «Phí đưa đón», «Chờ Công ty cài mức». Không đặt chữ nào khác.
- Không sửa `O_NHAN_QUAN_LY_BEN_DAT` (`src/shared/permissions.ts`): bài `src/quan-ly-ben-dat-truyen-co.test.ts` ghim `order.terms.view` là ô không bao giờ nhận cờ; bản này giữ nguyên.
- Không giới hạn tốc độ ở máy chủ (route sau đăng nhập, chỉ đọc, tốn ngang `GET …/thuong-mai`); trình duyệt gọi trễ 500 ms và chỉ nhận phản hồi của lần gọi mới nhất.

## Trọng tâm soát

1. **Form chưa điền xong** (đã có dịch vụ, chưa có tên và số điện thoại khách) ⇒ vẫn tính được; route không đòi các trường khách. Task 2, ca (a).
2. **Thành viên lập đơn thay tổ chức** ⇒ khối ẩn lặng lẽ, không hiện câu «Chưa tính được…» (đó là «không được xem», không phải «lỗi»). Task 2 ca (d), Task 3 ca `khoiTinhThu` 404.
3. **Gõ nhanh, phản hồi về lệch thứ tự** (lần gọi trước về sau lần gọi sau) ⇒ màn chỉ hiện số của lần gọi mới nhất. Task 3, bài `boChonMoiNhat`.
4. **Thiếu mức hoặc thiếu giá gốc phí** ⇒ không số nào hiện 0 thay cho «chưa biết»; «Bạn trả Công ty» không cộng nửa vời. Task 2, bài `dungTinhThu`.
5. **Thân bịa `tuCach` của tổ chức mình không thuộc, hoặc người quản lý vừa bị gỡ** ⇒ không bao giờ ra số tiền. Task 2 ca (e), Task 1 ca «quanLyCuaBen rỗng».

## Người lập kế hoạch quyết

- **Đơn do thành viên lập:** người quản lý giữ như hôm nay, tức không thấy khối hoa hồng của đơn đó (vẫn thấy phiếu công nợ theo ADR-0213 Đ5). Bản thiết kế viết «sửa trong MỘT hàm `cheDoThuongMai`», còn mở cho đơn thành viên lập thì phải sửa danh sách bảy ô nhận cờ (phán quyết R13 của kế hoạch 16/11, không phải lời chủ; xem R2 của sổ điều phối) hoặc để route tự hỏi thêm cờ. ADR của bản này nêu rõ điều này và để phương án «mở cả đơn thành viên lập» cho chủ cân nhắc.
- **Tên route:** `POST /api/orders/tinh-thu`. Dùng POST vì thân giống thân lập đơn; là route chỉ đọc theo khuôn `POST /api/parties/:id/merge/preview`.
- **Không có tư cách thì không có khối:** tài khoản Đối tác mà `benDangThayMat` trả `chon: null` (chưa có vai trò đối tác, ADR-0185) nhận 404. Bản tính thử không có người hưởng nào cũng 404.
- **Phí hôm nay không có dòng** (không đưa đón, hoặc chưa tới ngày bắt đầu áp) ⇒ `phiDon: null`, dòng «Phí đưa đón» ẩn, «Bạn trả Công ty» bằng tổng giá đại lý. Phí đang áp mà ra 0 (chương trình miễn phí) ⇒ hiện 0.
- **Không chạy lại** `resolveLegPlaces`, luật bán theo loại, ngừng bán theo ngày, Trả sau trong route tính thử: chúng không đổi số tiền, và lúc gửi vẫn chặn như cũ.

---

### Task 0: ADR của bản 1 (cổng: chủ duyệt rồi mới làm Task 1)

**Tệp:** tạo `docs/adr/ADR-<số kế tiếp>-doi-tac-thay-hoa-hong-truoc-khi-gui-don.md` (ngày 7/12 số kế tiếp là 0243; kiểm lại bằng `ls docs/adr | tail -3` và trên mọi nhánh chưa nhập); sửa mục lục `docs/adr/README.md`. Chỉ dùng công cụ sửa tệp. Việc của phiên điều phối, không giao trợ lý.

- [ ] **Bước 1: soạn ADR theo khuôn của `docs/adr/README.md`**, gồm đúng bốn điều:
  - Đ1. Có route tính thử chỉ đọc cho tài khoản giữ quyền Đối tác (kể cả tài khoản lai); cùng công thức với lệnh xác nhận; không ghi, không nhật ký.
  - Đ2. Ai thấy: (a) đơn đứng tên chính hồ sơ của mình, như hôm nay; (b) người quản lý có hiệu lực của tổ chức, với đơn chính họ lập thay tổ chức đó, ở bản tính thử và ở khối «Hoa hồng của bạn» của trang đơn; (c) thành viên không thấy; (d) đơn do thành viên lập giữ như hôm nay. Ghi phương án khác cho (d): mở cả đơn thành viên lập, phải thêm `order.terms.view` vào danh sách bảy ô nhận cờ (R13).
  - Đ3. Chỉ số tiền (giữ ADR-0077 C9, ADR-0081). «Bạn trả Công ty» = tổng giá đại lý + phí đưa đón dự kiến. Chưa biết thì không hiện 0.
  - Đ4. Mở rộng ADR-0213 Đ5 đúng ở vế (b) của Đ2; không văn bản nào khác đổi.
  - Kèm đoạn Đối chiếu (Oracle, MWG, Kernel 18 dòng 4), Hệ quả, Hoàn tác (phát hành lại bản trước; không dữ liệu nào đổi).
- [ ] **Bước 2: trình chủ một lượt duyệt** (một quyết định, không cần trang ghép). Chủ đổi (d) thì sửa «Ràng buộc riêng» và Task 1 của kế hoạch này trước khi làm tiếp.
- [ ] **Bước 3: lưu** `git add docs/adr && git commit -m "ADR-<số>: đối tác thấy hoa hồng trước khi gửi đơn (đề xuất)"`.

### Task 1: luật «ai thấy» trong `cheDoThuongMai`

**Tệp:** sửa `src/modules/orders/thuong-mai.ts`, `src/modules/orders/index.ts` (route `GET /api/orders/:id/thuong-mai` và hàm `canhBaoGiamGiaCuaDon` trong `GET /api/orders/:id`); bài kiểm `src/modules/orders/thuong-mai.test.ts`, `src/modules/orders/thuong-mai-route.test.ts`.

**Giao diện mã:**
- Dùng: `ctx.laQuanLyCuaBen: (partyId: string | null) => Promise<boolean>` (gốc lắp ráp tiêm; MỘT định nghĩa `laQuanLyCoHieuLuc`).
- Sinh ra:
  ```ts
  // src/modules/orders/thuong-mai.ts
  export function cheDoThuongMai(v: {
    laDoiTac: boolean; laDonCuaMinh: boolean; coXemDon: boolean; coXemThuongMai: boolean; chiXemDonDuocGiao: boolean;
    partyId: string | null; nguoiHuong: readonly (string | null)[];
    /** Các hồ sơ trong `nguoiHuong` mà người gọi ĐANG là người quản lý có hiệu lực. Bắt buộc; không biết thì truyền []. */
    quanLyCuaBen: readonly string[];
  }): CheDoThuongMai;
  // src/modules/orders/index.ts (hàm trong tệp, không xuất)
  async function quanLyCuaCacBen(staff: Pick<StaffProfile, "partyId" | "permissions">, nguoiHuong: readonly (string | null)[], laQuanLyCuaBen: (p: string | null) => Promise<boolean>): Promise<string[]>;
  ```
  `quanLyCuaCacBen` trả `[]` ngay khi người gọi không giữ quyền Đối tác; còn lại hỏi `laQuanLyCuaBen` cho từng hồ sơ khác null, khác `staff.partyId`, không lặp.

- [ ] **Bước 1: viết bài kiểm đỏ** trong `thuong-mai.test.ts`:
  ```ts
  test("cheDoThuongMai (lát D): người quản lý có hiệu lực thấy phần của đơn mình lập thay tổ chức; thành viên và đơn người khác lập vẫn 404", () => {
    const goc = { laDoiTac: true, laDonCuaMinh: true, coXemDon: true, coXemThuongMai: true, chiXemDonDuocGiao: false, partyId: "toi" };
    assert.equal(cheDoThuongMai({ ...goc, nguoiHuong: ["tc"], quanLyCuaBen: ["tc"] }), "doiTac");
    assert.equal(cheDoThuongMai({ ...goc, nguoiHuong: ["tc"], quanLyCuaBen: [] }), "404");
    assert.equal(cheDoThuongMai({ ...goc, nguoiHuong: ["tc", "khac"], quanLyCuaBen: ["tc"] }), "404");
    assert.equal(cheDoThuongMai({ ...goc, laDonCuaMinh: false, nguoiHuong: ["tc"], quanLyCuaBen: ["tc"] }), "404");
    assert.equal(cheDoThuongMai({ ...goc, coXemThuongMai: false, nguoiHuong: ["tc"], quanLyCuaBen: ["tc"] }), "403");
    assert.equal(cheDoThuongMai({ ...goc, laDoiTac: false, nguoiHuong: ["tc"], quanLyCuaBen: ["tc"] }), "vanPhong");
    assert.equal(cheDoThuongMai({ ...goc, nguoiHuong: ["toi", null], quanLyCuaBen: [] }), "doiTac");
  });
  ```
  Trong bài quét 4096 tập quyền sẵn có của tệp này: mọi lời gọi cũ thêm `quanLyCuaBen: []` (kỳ vọng cũ giữ nguyên), và thêm một vòng gọi lại với `quanLyCuaBen` = mọi người hưởng khác null, khẳng định ba điều: không giữ quyền Đối tác thì kết quả y như khi truyền `[]`; kết quả `"403"` không bao giờ đổi; `laDonCuaMinh` sai thì vẫn `"404"`.
- [ ] **Bước 2: chạy** `node --test src/modules/orders/thuong-mai.test.ts`. Mong: ĐỎ ở ca mới (hôm nay ra `"404"` thay vì `"doiTac"`).
- [ ] **Bước 3: sửa `cheDoThuongMai`**: chỉ đổi luật 4 thành «có người hưởng khác null, khác `partyId` và không nằm trong `quanLyCuaBen` ⇒ 404». Luật 1, 2, 3 và thứ tự giữ nguyên. Sửa chú thích đầu hàm cho khớp.
- [ ] **Bước 4: sửa hai nơi gọi** trong `index.ts`: lần gọi đầu (chưa biết người hưởng) truyền `quanLyCuaBen: []`; lần gọi hai truyền `await quanLyCuaCacBen(staff, phan.chup.map((c) => c.beneficiaryPartyId), laQuanLyCuaBen)`. Route `GET …/thuong-mai` thêm `laQuanLyCuaBen` vào tham số lấy từ `ctx`.
- [ ] **Bước 5: bài kiểm route.** Trong `thuong-mai-route.test.ts`, theo khuôn dựng tổ chức, người quản lý, thành viên của `src/quan-ly-ben-dat-route.test.ts`, thêm ba ca cho `GET /api/orders/:id/thuong-mai`: người quản lý mở đơn mình lập thay tổ chức ⇒ 200, thân có khoá `doiTac`, không có khoá `vanPhong`; thành viên mở đơn mình lập thay tổ chức ⇒ 404; người quản lý mở đơn do thành viên lập (đã gửi) ⇒ 404.
- [ ] **Bước 6: chạy** `node --test src/modules/orders/thuong-mai.test.ts src/modules/orders/thuong-mai-route.test.ts src/quan-ly-ben-dat-truyen-co.test.ts && npm run typecheck`. Mong: xanh, 0 lỗi kiểu.
- [ ] **Bước 7: lưu** `git commit -m "Hoa hồng: người quản lý của tổ chức thấy phần của đơn mình lập thay tổ chức (ADR-<số> Đ2)"`.

### Task 2: máy chủ tính thử

**Tệp:** tạo `src/modules/orders/tinh-thu.ts`, `src/modules/orders/tinh-thu.test.ts`, `src/modules/orders/tinh-thu-route.test.ts`; sửa `src/modules/orders/rules.ts` (tách hàm), `src/modules/orders/index.ts` (route mới; `tranGiamGiaNhap` và `priceGuard` dùng phần tách), `src/shared/contracts.ts`; thêm dòng vào `docs/SO-HANG-RAO.md`.

**Giao diện mã:**
- Dùng: `cheDoThuongMai`, `quanLyCuaCacBen` (Task 1); `docBangChoChup`, `chupDon` (`src/modules/pricing`); `dungThuongMai`, `coNguoiHuongDon` (`thuong-mai.ts`); `tienChoHoaHong` (`xac-nhan-chung.ts`); `tinhPhiNhap`, `dichVuNhapChoPhi`, `validationContext` (`service.ts`); `doiTayTheoThan`, `thanKhiKhongNhapNoiDon`, `coPhiDonTrongThan`, `tuCachGui`, `loiTuCach`, `failure`, `manualPolicy` (đang dùng trong `POST /api/orders`).
- Sinh ra:
  ```ts
  // src/modules/orders/rules.ts — khối giữa của validateOrder, tách NGUYÊN VĂN thành HAI hàm con không xuất (sửa 7/12 khi kiểm kê lại, phán quyết R1 của sổ điều phối:
  // khối này không liền mạch — đoạn kiểm danh sách hành khách nằm giữa bước ghép chặng và bước cộng dòng, và validateOrder còn cần `legsGiven`):
  //   (1) «dịch vụ và chặng»: từ «Đơn cần ít nhất một dịch vụ» tới hết `withLegs`, trả `services` + `legsGiven`;  (2) «cộng dòng»: trả `items` + `subtotal`.
  // validateOrder gọi (1) → đoạn hành khách (giữ nguyên chỗ) → (2): thứ tự câu báo lỗi không đổi. kiemDichVuCuaThan gọi (1) rồi (2).
  export type DichVuCuaThan = Pick<ValidOrder, "services" | "items" | "subtotal">;
  export function kiemDichVuCuaThan(b: Record<string, unknown>, ctx: ServiceContext): { ok: true; value: DichVuCuaThan } | Failure;

  // src/modules/orders/tinh-thu.ts
  /** Bản chụp DỰ KIẾN của các dịch vụ chưa lưu theo bảng mức ngày `ngay` (khoá tạm `dv-<thứ tự>`); không ghi. MỘT chỗ cho trần giảm giá lúc lập đơn và cho route tính thử. */
  export async function chupThuTheoThan(db: D1Database, services: ValidOrder["services"], bookerPartyId: string, ngay: string): Promise<Pick<PhanThuongMai, "chup" | "dichVu">>;
  export function dungTinhThu(v: { doiTac: ThuongMaiDoiTacDto; phi: Pick<PhiNhap, "apDung" | "tong" | "thieu"> }): TinhThuHoaHongResponse;

  // src/shared/contracts.ts
  export interface TinhThuHoaHongResponse {
    doiTac: ThuongMaiDoiTacDto;        // duKien luôn true
    phiDon: number | null;             // null = hôm nay đơn không có dòng phí, hoặc phí chưa tính được
    phiChuaTinhDuoc: boolean;          // true = có lượt đón thiếu giá gốc
    traCongTy: number | null;          // tổng giá đại lý + phí; null khi còn thiếu mức hoặc phí chưa tính được
  }
  ```
- Luật của `dungTinhThu`: `phiChuaTinhDuoc = phi.apDung && phi.thieu.length > 0`; `phiDon = !phi.apDung || phiChuaTinhDuoc ? null : phi.tong`; `traCongTy = doiTac.tong.giaDaiLy === null || phiChuaTinhDuoc ? null : doiTac.tong.giaDaiLy + (phiDon ?? 0)`. `doiTac` chép từng trường.

- [ ] **Bước 1: bài kiểm đỏ cho `dungTinhThu`** (`tinh-thu.test.ts`):
  ```ts
  const dt = (tong: { thanhTien: number; hoaHong: number | null; giaDaiLy: number | null }) => ({ duKien: true, choCongTyCaiMuc: tong.hoaHong === null, dong: [], tong });
  const so = (r: { phiDon: number | null; phiChuaTinhDuoc: boolean; traCongTy: number | null }) => [r.phiDon, r.phiChuaTinhDuoc, r.traCongTy];
  const du = dt({ thanhTien: 1_000_000, hoaHong: 100_000, giaDaiLy: 900_000 });
  test("dungTinhThu: không đưa đón ⇒ không dòng phí, trả Công ty bằng giá đại lý", () => assert.deepEqual(so(dungTinhThu({ doiTac: du, phi: { apDung: false, tong: 0, thieu: [] } })), [null, false, 900_000]));
  test("dungTinhThu: phí đang áp 50.000 ⇒ trả Công ty 950.000", () => assert.deepEqual(so(dungTinhThu({ doiTac: du, phi: { apDung: true, tong: 50_000, thieu: [] } })), [50_000, false, 950_000]));
  test("dungTinhThu: đang áp mà miễn phí ⇒ phí 0 là số thật", () => assert.deepEqual(so(dungTinhThu({ doiTac: du, phi: { apDung: true, tong: 0, thieu: [] } })), [0, false, 900_000]));
  test("dungTinhThu: có lượt thiếu giá gốc ⇒ phí và số trả Công ty đều null", () => assert.deepEqual(so(dungTinhThu({ doiTac: du, phi: { apDung: true, tong: 25_000, thieu: [{}] as never } })), [null, true, null]));
  test("dungTinhThu: còn dịch vụ chờ cài mức ⇒ số trả Công ty null dù phí tính được", () => assert.deepEqual(so(dungTinhThu({ doiTac: dt({ thanhTien: 1_000_000, hoaHong: null, giaDaiLy: null }), phi: { apDung: true, tong: 50_000, thieu: [] } })), [50_000, false, null]));
  test("dungTinhThu: không lộ tỷ lệ", () => assert.doesNotMatch(JSON.stringify(dungTinhThu({ doiTac: du, phi: { apDung: false, tong: 0, thieu: [] } })), /rateBp|perPax|tyLe|"muc"|giaVon/));
  ```
- [ ] **Bước 2: chạy** `node --test src/modules/orders/tinh-thu.test.ts`. Mong: ĐỎ (chưa có tệp).
- [ ] **Bước 3: tách `kiemDichVuCuaThan`** khỏi `validateOrder` theo đúng hai hàm con ở mục «Giao diện mã» (R1), không đổi hành vi, không đổi thứ tự câu báo lỗi; `priceGuard` đổi kiểu tham số thành `Pick<ValidOrder, "services" | "items">`. Chạy `node --test src/modules/orders/rules.test.ts src/nhap-tay-guard.test.ts`: phải xanh y như trước (bài `nhap-tay-guard` đòi mọi route gọi `validateOrder` cũng gọi `priceGuard`; route mới gọi `kiemDichVuCuaThan` nên thêm tên hàm này vào chính bài đó để route tính thử cũng bị đòi).
- [ ] **Bước 4: viết `chupThuTheoThan` và `dungTinhThu`**; `tranGiamGiaNhap` gọi `chupThuTheoThan` thay cho khối chép tay (kết quả phải y như cũ: chạy `node --test src/modules/orders/price-guards.test.ts` và các bài trần giảm giá đang có).
- [ ] **Bước 5: bài kiểm route đỏ** (`tinh-thu-route.test.ts`, cùng khung thử và cách gieo của `src/quan-ly-ben-dat-route.test.ts`; mức hoa hồng 10% cho loại của đối tác, dịch vụ 2 người lớn × 500.000). `r` là phản hồi của `POST /api/orders/tinh-thu`:
  - (a) Đối tác cá nhân, thân CHỈ có `services`: `r.status === 200`; `r.body.doiTac.tong` bằng `{ thanhTien: 1_000_000, hoaHong: 100_000, giaDaiLy: 900_000 }`; `r.body.doiTac.duKien === true`; `r.body.phiDon === null`; `r.body.traCongTy === 900_000`.
  - (b) Cùng thân, bật phí (ngày bắt đầu áp ≤ hôm nay, giá gốc đưa đón 25.000 mỗi khách, một lượt đón): `r.body.phiDon === 50_000`, `r.body.traCongTy === 950_000`.
  - (c) Dịch vụ chưa có mức: `r.body.doiTac.choCongTyCaiMuc === true`, `r.body.doiTac.tong.hoaHong === null`, `r.body.traCongTy === null`.
  - (d) Người quản lý, `tuCach` = tổ chức: 200 và các số như (a). Thành viên, cùng thân: 404.
  - (e) Đối tác gửi `tuCach` của tổ chức mình không thuộc: mã khác 200, thân không có khoá `doiTac`. Tài khoản Đối tác chưa có vai trò: 404.
  - (f) Bán hàng: 403. Kế toán: 403.
  - (g) Đếm dòng `orders`, `order_service`, `order_item`, `audit_log`, `pty_party` trước và sau ba lần gọi: bằng nhau.
  - (h) Gửi đúng thân của (a) kèm trường khách qua `POST /api/orders`, rồi `GET /api/orders/:id/thuong-mai`: `doiTac.tong` bằng đúng `doiTac.tong` của (a); `bookerPartyId` của đơn bằng hồ sơ mà bản tính thử đã dùng.
  - (i) Thân có khoá `phiDon`: cùng mã lỗi với `POST /api/orders` (`TRANSFER_FEE_NOT_ALLOWED`).
- [ ] **Bước 6: viết route** `route("POST", "/api/orders/tinh-thu", "orders", …)`, đặt cạnh `GET /api/orders/phi-don-ap`, theo đúng thứ tự:
  1. `!can(staff, "order.create")` ⇒ `CANNOT_CREATE()`; `!holdsPartner(staff)` ⇒ `FORBIDDEN()`.
  2. Đọc thân; `coPhiDonTrongThan` ⇒ `TRANSFER_FEE_NOT_ALLOWED()`; `thanKhiKhongNhapNoiDon`.
  3. `kiemDichVuCuaThan` ⇒ lỗi qua `failure(…)`; `priceGuard`.
  4. `benDangThayMat(tuCachGui(than))` ⇒ lỗi qua `loiTuCach`; `chon === null` ⇒ `NOT_FOUND()`. Bên đặt của bản tính thử = `chon.partyId` (cùng hồ sơ mà `benDatCuaTaiKhoan` ép khi gửi; ca (h) ghim).
  5. `chupThuTheoThan(env.DB, services, benDat, vnToday(new Date()))`; không dòng nào có người hưởng ⇒ `NOT_FOUND()`.
  6. `cheDoThuongMai({ laDoiTac: true, laDonCuaMinh: true, coXemDon: true, coXemThuongMai: can(staff, "order.terms.view", { ownerId: staff.id }), chiXemDonDuocGiao: false, partyId: staff.partyId, nguoiHuong, quanLyCuaBen: await quanLyCuaCacBen(…) })`; khác `"doiTac"` ⇒ `NOT_FOUND()`.
  7. `tinhPhiNhap(env.DB, dichVuNhapChoPhi(services), { bookerPartyId: benDat, doiTay: doiTayTheoThan(services, new Map(), staff.id), ngay })`.
  8. `dungThuongMai({ laDoiTac: true, xemNguoiBan: false, duKien: true, chuaChup: false, chup, dichVu, ten: new Map(), congTyChuId: null, giamGiaHieuLuc: 0, phiDon: 0 })` rồi `dungTinhThu`; trả `json(… satisfies TinhThuHoaHongResponse)`.
  Route chỉ đọc dạng POST: khai miễn ở bài quét lệnh ghi theo đúng cách `POST /api/parties/:id/merge/preview` đang được miễn (công thức b và z11 của `docs/CHANGE-GUIDE.md`).
- [ ] **Bước 7: hàng rào «chỉ đọc».** Thêm vào `tinh-thu-route.test.ts` một bài tĩnh đọc `src/modules/orders/index.ts`, cắt thân route `"/api/orders/tinh-thu"` và khẳng định thân có chữ `cheDoThuongMai(` và KHÔNG có `.batch(`, `.run(`, `auditStatement`, `createOrder`. Quan sát chặn thật một lần (thêm tạm `auditStatement` vào thân route ⇒ đỏ ⇒ hoàn nguyên) rồi ghi dòng vào `docs/SO-HANG-RAO.md` kèm ngày quan sát.
- [ ] **Bước 8: chạy** `node --test src/modules/orders/tinh-thu.test.ts src/modules/orders/tinh-thu-route.test.ts src/modules/orders/rules.test.ts src/architecture.test.ts src/orders-cong-bo.test.ts && npm run typecheck`. Mong: xanh, 0 lỗi kiểu.
- [ ] **Bước 9: lưu** `git commit -m "Tính thử hoa hồng trước khi gửi đơn: route chỉ đọc POST /api/orders/tinh-thu (ADR-<số> Đ1, Đ3)"`.

### Task 3: khối «Hoa hồng của bạn (dự kiến)» trên màn đặt đơn

**Tệp:** tạo `src/shared/tinh-thu-hien-thi.ts`, `src/shared/tinh-thu-hien-thi.test.ts`, `web/tinh-thu-hoa-hong.ts`; sửa `web/order-form.ts` (gắn khối, gọi trong `recompute()`), trang HTML của màn Tạo đơn nếu khung Tóm tắt nằm ở đó, `src/shared/bang-tham-chieu*.ts` (bốn chữ mới, công thức z34), `docs/BANG-THAM-CHIEU.md` (máy sinh lại).

**Giao diện mã:**
- Dùng: `TinhThuHoaHongResponse` (Task 2); `chuHoaHongDoiTac` (`src/shared/phan-doi-tac-hien-thi.ts`); hàm `collect()` của `web/order-form.ts` (lấy `services`, `tuCach`).
- Sinh ra:
  ```ts
  // src/shared/tinh-thu-hien-thi.ts
  export const TIEU_DE_TINH_THU = "Hoa hồng của bạn (dự kiến)";
  export const NHAN_TRA_CONG_TY = "Bạn trả Công ty";
  export const CAU_DU_KIEN_TINH_THU = "Dự kiến, tính theo bảng mức hôm nay; số chốt khi đơn được xác nhận.";
  export const CAU_CHUA_TINH_DUOC = "Chưa tính được, sẽ tính khi gửi.";
  export type KetQuaGoiTinhThu = { ok: true; res: TinhThuHoaHongResponse } | { ok: false; status: number | null };
  export type KhoiTinhThu = { kieu: "an" } | { kieu: "loi"; cau: string } | { kieu: "co"; dong: { nhan: string; giaTri: string }[]; ghiChu: string };
  export function khoiTinhThu(kq: KetQuaGoiTinhThu, vnd: (n: number) => string): KhoiTinhThu;
  /** Chỉ phản hồi của lần gọi mới nhất được vẽ. */
  export function boChonMoiNhat(): { batDau(): number; conMoi(so: number): boolean };
  // web/tinh-thu-hoa-hong.ts
  export function taoKhoiTinhThu(v: { layThan: () => { services: unknown[]; tuCach?: unknown } | null; noiVe: readonly HTMLElement[] }): { capNhat(): void };
  ```
- Luật của `khoiTinhThu`: 404 ⇒ `an`; lỗi khác hoặc mất mạng (`status: null`) ⇒ `loi` với `CAU_CHUA_TINH_DUOC`; thành công ⇒ `co`, các dòng theo thứ tự «Thành tiền», «Hoa hồng» (`chuHoaHongDoiTac`), «Phí đưa đón» (chỉ có khi `phiDon !== null` hoặc `phiChuaTinhDuoc`; giá trị là số tiền hoặc `CAU_CHUA_TINH_DUOC`), «Bạn trả Công ty» (số tiền; `null` thì «Chờ Công ty cài mức» khi thiếu mức, còn lại `CAU_CHUA_TINH_DUOC`); `ghiChu` = `CAU_DU_KIEN_TINH_THU`.

- [ ] **Bước 1: bài kiểm đỏ** (`tinh-thu-hien-thi.test.ts`), `vnd = (n) => String(n)`:
  ```ts
  const res = (them: Partial<TinhThuHoaHongResponse>): TinhThuHoaHongResponse => ({ doiTac: { duKien: true, choCongTyCaiMuc: false, dong: [], tong: { thanhTien: 1_000_000, hoaHong: 100_000, giaDaiLy: 900_000 } }, phiDon: null, phiChuaTinhDuoc: false, traCongTy: 900_000, ...them });
  const nhan = (k: KhoiTinhThu) => (k.kieu === "co" ? k.dong.map((d) => `${d.nhan}=${d.giaTri}`) : k.kieu);
  test("khoiTinhThu: không phí ⇒ ba dòng", () => assert.deepEqual(nhan(khoiTinhThu({ ok: true, res: res({}) }, String)), ["Thành tiền=1000000", "Hoa hồng=100000", "Bạn trả Công ty=900000"]));
  test("khoiTinhThu: có phí ⇒ bốn dòng", () => assert.deepEqual(nhan(khoiTinhThu({ ok: true, res: res({ phiDon: 50_000, traCongTy: 950_000 }) }, String)), ["Thành tiền=1000000", "Hoa hồng=100000", "Phí đưa đón=50000", "Bạn trả Công ty=950000"]));
  test("khoiTinhThu: phí chưa tính được ⇒ câu, không số 0", () => assert.deepEqual(nhan(khoiTinhThu({ ok: true, res: res({ phiChuaTinhDuoc: true, traCongTy: null }) }, String)).slice(2), ["Phí đưa đón=Chưa tính được, sẽ tính khi gửi.", "Bạn trả Công ty=Chưa tính được, sẽ tính khi gửi."]));
  test("khoiTinhThu: thiếu mức ⇒ «Chờ Công ty cài mức» ở cả hai dòng", () => { const k = khoiTinhThu({ ok: true, res: res({ doiTac: { duKien: true, choCongTyCaiMuc: true, dong: [], tong: { thanhTien: 1_000_000, hoaHong: null, giaDaiLy: null } }, traCongTy: null }) }, String); assert.deepEqual(nhan(k), ["Thành tiền=1000000", "Hoa hồng=Chờ Công ty cài mức", "Bạn trả Công ty=Chờ Công ty cài mức"]); });
  test("khoiTinhThu: 404 ⇒ ẩn; 409, 400, mất mạng ⇒ câu chưa tính được", () => { assert.equal(khoiTinhThu({ ok: false, status: 404 }, String).kieu, "an"); for (const s of [400, 409, 500, null]) assert.deepEqual(khoiTinhThu({ ok: false, status: s }, String), { kieu: "loi", cau: "Chưa tính được, sẽ tính khi gửi." }); });
  test("boChonMoiNhat: phản hồi của lần gọi cũ về muộn bị bỏ", () => { const b = boChonMoiNhat(); const a = b.batDau(); const c = b.batDau(); assert.equal(b.conMoi(a), false); assert.equal(b.conMoi(c), true); });
  ```
- [ ] **Bước 2: chạy** `node --test src/shared/tinh-thu-hien-thi.test.ts`. Mong: ĐỎ.
- [ ] **Bước 3: viết `tinh-thu-hien-thi.ts`** rồi chạy lại: xanh.
- [ ] **Bước 4: đo trần cỡ gói TRƯỚC khi viết phần `web/`:** `npm run build:web && node --test src/goi-trang-nhe.test.ts`; ghi số dư của gói Tạo đơn vào sổ điều phối.
- [ ] **Bước 5: viết `web/tinh-thu-hoa-hong.ts` và gắn vào `web/order-form.ts`.** Chỉ gắn khi `holdsPartner(tôi)`. Hai nơi vẽ: trong khung Tóm tắt (từ 960px) và trong bảng chi tiết tiền (dưới 960px), dùng lại hàng `dl` và lớp CSS đang có của Tóm tắt; không thêm luật bố cục mới (trần ADR-0222 Đ7a). `layThan()` trả `null` khi chưa có dịch vụ nào hoặc màn đang đòi chọn tư cách mà chưa chọn ⇒ khối ẩn. `capNhat()` gọi ở cuối `recompute()`, trễ 500 ms, dùng `boChonMoiNhat`. Dựng bằng `h()`, không `innerHTML`. Khối có `aria-live="polite"`.
- [ ] **Bước 6: bảng tham chiếu.** Thêm bốn chữ mới theo công thức z34, chạy lệnh sinh `docs/BANG-THAM-CHIEU.md`, rồi `node --test` bài so chữ nút với bảng.
- [ ] **Bước 7: chạy** `npm run build:web && node --test src/goi-trang-nhe.test.ts src/shared/tinh-thu-hien-thi.test.ts && npm run typecheck`. Vượt trần cỡ gói ⇒ DỪNG, báo phiên điều phối (nới trần là việc chủ duyệt); không tự nới.
- [ ] **Bước 8: lưu** `git commit -m "Màn đặt đơn của đối tác: khối «Hoa hồng của bạn (dự kiến)»"`.

### Task 4: e2e, kịch bản Chrome, tài liệu, nhật ký thay đổi

**Tệp:** tạo `tests/e2e/tinh-thu-hoa-hong.mjs` (đăng ký ở `tests/e2e/danh-sach.mjs` và `tests/e2e/thoi-gian.json`, thêm dòng ở `tests/e2e/README.md`); sửa kịch bản Chrome của màn đặt đơn Đối tác và bảng trong `docs/KICH-BAN-CHROME.md`; `docs/SYSTEM-DESIGN.md` §7; `docs/CHANGE-GUIDE.md` (z15 thêm một dòng về route tính thử); mục nhật ký thay đổi (công thức t); bài Hướng dẫn chạm màn đặt đơn (z32); `docs/kernel-18.md` nếu dòng 4 đang kể ai thấy hoa hồng.

- [ ] **Bước 1: kịch bản e2e** theo khuôn `tests/e2e/so-dai-ly.mjs` (tài khoản dùng một lần, hồ sơ theo `Date.now()`), qua HTTP thật: Kế toán đặt mức 10% ⇒ Nhân sự tạo tài khoản Đối tác cá nhân ⇒ lặp lại các ca (a), (b), (c), (f), (g), (h), (i) của Task 2 với đúng các con số đó; phí dùng `dungPhiDon` và `luotDon` của `tests/e2e/lib-phi-don.mjs`. Ca tổ chức (d), (e) đã có ở bài route của Task 2, không lặp ở e2e.
- [ ] **Bước 2: kịch bản Chrome**, một khổ tới khi xanh rồi mới khổ thứ hai (390 rồi 1280): tài khoản Đối tác mở Tạo đơn, chọn 2 người lớn × 500.000 ⇒ thấy khối «Hoa hồng của bạn (dự kiến)» với «Thành tiền 1.000.000 ₫», «Hoa hồng 100.000 ₫», «Bạn trả Công ty 900.000 ₫» và câu dự kiến; gửi đơn ⇒ trang đơn, khối «Hoa hồng của bạn» ra cùng ba số. Tài khoản Bán hàng mở Tạo đơn ⇒ không có khối. Cần `AXE_JS`.
- [ ] **Bước 3: tài liệu và nhật ký thay đổi** như danh sách tệp ở trên; không ghi số dòng mã.
- [ ] **Bước 4: bộ kiểm dài, mỗi bộ MỘT lần:** `TMPDIR=$(mktemp -d) npm test`, rồi `npm run test:e2e`. Đỏ ở bài «không lộ số» hay «hành khách» vì mã ngẫu nhiên thì chạy riêng bài đó một lần trước khi kết luận.
- [ ] **Bước 5: lưu** `git commit -m "Tính thử hoa hồng: e2e, kịch bản Chrome, tài liệu, nhật ký thay đổi"`.

### Task 5: kiểm độc lập, đánh giá giao diện, giao lệnh cho chủ

- [ ] **Bước 1:** giao `nguoi-kiem-doc-lap` (chỉ đọc) mã lần lưu cuối của Task 4, bản thiết kế lát D, ADR của bản này và kế hoạch này. Trần sửa cố ý: đúng ba phép, mỗi phép phải làm đỏ bài đã nêu rồi hoàn nguyên: (1) bỏ vế `quanLyCuaBen` trong luật 4 ⇒ ca thành viên của Task 1 đỏ; (2) trả `phi.tong` khi `phiChuaTinhDuoc` ⇒ bài `dungTinhThu` đỏ; (3) thêm `auditStatement` vào thân route ⇒ bài tĩnh đỏ. Người kiểm không chạy `npm test`, e2e.
- [ ] **Bước 2:** song song, giao `nguoi-danh-gia-giao-dien` chấm màn Tạo đơn của Đối tác ở 390 và 1280.
- [ ] **Bước 3:** lỗi Cao hoặc Trung thì sửa và chạy lại đúng bài liên quan; lỗi Thấp ghi vào mục Nợ của sổ điều phối.
- [ ] **Bước 4:** đưa chủ ảnh thật hai khổ, rồi MỘT khối lệnh `npm run day-len` (chạy ở thư mục gốc của kho), kèm câu «cần triển khai» và việc sau triển khai: mở màn đặt đơn bằng một tài khoản Đối tác thật, xem khối có ra số.

**Xong khi** (bản thiết kế, lát D): sáu điều «Xong khi» của lát D đều có bằng chứng: 1–4 ở e2e và kịch bản Chrome, 5 ở bài route của Task 1 và Task 2, 6 ở ca (f), (g).
