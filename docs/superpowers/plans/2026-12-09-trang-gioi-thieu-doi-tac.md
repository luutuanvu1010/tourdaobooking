# Kế hoạch thi công — Phần giới thiệu trên trang /dang-ky (2026-12-09)

> Đặc tả chủ duyệt 9/12: `docs/superpowers/specs/2026-12-09-trang-gioi-thieu-doi-tac.md`. Mockup (hướng A, phần `lp-hero`; bỏ `lp-hero-b`): `docs/superpowers/specs/2026-12-09-trang-gioi-thieu-doi-tac/mockup.html`.
> Người đọc: trợ lý thi công và người soát. Việc chỉ chạm giao diện: không đổi dữ liệu, quyền, API máy chủ, không migration.

## 0. Năm điều chỉnh so với đặc tả (sau khảo sát mã 9/12 — luật của Nền tảng thắng mockup)

Trần của ba bộ máy canh đang kín đúng số đo (`src/khung-goc.test.ts`: 1981 luật bố cục riêng, 112 token `--w-*`, 11 mốc lẻ; `src/ngon-ngu-thi-giac.test.ts`: 45 màu, 7 cỡ chữ, 10 bo góc, 22 bóng; `src/phong-chu.test.ts`: thang sáu cỡ). Trần chỉ được hạ. Vì vậy:

1. **Không thêm khuôn thứ tám.** ADR-0222 Đ2 chốt bảy khuôn; cửa đúng là sổ ngoại lệ (Đ5d). Trang giữ `data-khung-goc="bieu-mau" data-rong="hep"`; phần giới thiệu là «vùng tự do» có tên trong `SO_NGOAI_LE`.
2. **Không thêm token, màu, cỡ chữ, bo góc, bóng nào.** Tiêu đề lớn nhất là `--fs-step-14` (32px) ở mọi khổ (mockup vẽ 48px ở máy tính: báo chủ, không tự nới thang). Không `color-mix()`, không rgba mới.
3. **Tiêu đề đổi «tour biển đảo Nha Trang» → «tour đảo Nha Trang»** vì bảng chữ đã loại bắt chữ «đảo» ngoài các cụm được miễn (`NGHIA_HON_DAO` ở `src/shared/bang-tu-giao-dien.ts`: «Tour Đảo/tour đảo», «các đảo», «ra đảo»…). Không sửa bảng đó.
4. **Nút trên dải nền tối dùng nút thường của bộ** (`.nut` không `data-cap`: nền trắng) thay vì thêm màu theo chủ đề vào kho chủ đề. Không sửa `src/shared/chu-de.ts`.
5. **Không sửa tệp luật.** Không sửa `src/shared/bang-tham-chieu*.ts` (hook coi là tệp luật), `docs/adr/`, `CLAUDE.md`, `.claude/`, `playbook/`. Vì vậy: mọi nút mới KHÔNG mang `data-cap="chinh"`, `data-tong="san-ho"`, không gọi lệnh ghi; không có thẻ `a.nut` nào ngoài `web/dang-ky.ts` mang chữ «Đăng nhập».

Kèm sáu câu chữ sửa cho khớp tính năng thật của tài khoản Đối tác (đã đưa vào mục 3).

## 1. Kiến trúc

### 1.1 `public/dang-ky.html`
Giữ nguyên `<head>`, thuộc tính `<body>`, mọi id `dk-*`, `#thanh-nut`, `#thanh-day`, thẻ script. Chỉ thêm ba vùng chứa và hai lớp bọc quanh `<main>`:

```html
<header id="gt-dau" class="gt-dau vung-tu-do" hidden></header>
<div class="gt-mo-dau">
  <div class="gt-mo-dau-ruot">
    <div id="gt-loi-moi" class="gt-loi-moi vung-tu-do" hidden></div>
    <main> … y nguyên như hôm nay … </main>
  </div>
</div>
<div id="gt-than" class="gt-than vung-tu-do" hidden></div>
```
Cập nhật chú thích đầu trang (thêm một đoạn nói về phần giới thiệu). Hai lớp bọc KHÔNG có luật CSS nào khi tắt chế độ giới thiệu, nên các bước sau và trạng thái đóng hiển thị y như hôm nay.

### 1.2 Chế độ giới thiệu (một công tắc)
`document.body.toggleAttribute("data-gioi-thieu", bat)` cùng `hidden = !bat` trên ba vùng chứa. Bật khi và chỉ khi `buocEmail` chạy lúc đang nhận đăng ký (`!dong`). Tắt ở: `buocEmail` lúc đóng, `buocMa`, `vePhieu` (bao cả `veBieuMau`, `veDatPin`, trang trạng thái). Mặc định tắt (HTML để `hidden`), nên nhánh lỗi lúc mở trang cũng tắt. Khi chuyển từ bật sang tắt: `window.scrollTo(0, 0)`.

### 1.3 `web/dang-ky.ts` (sửa ít nhất có thể; GIỮ các chữ `oBatBuoc(`, `cauHinh.oBatBuoc`, `CAU_O_BAT_BUOC` — bài `src/dang-ky-dau-sao.test.ts`)
- `buocEmail`: khi `!dong` thì khối email là thẻ đăng ký của dải mở đầu:
  - tiêu đề khối = `LOI_VAO_DANG_KY` («Đăng ký làm đối tác», đã có ở `src/shared/dang-ky-giao-dien.ts`), giữ `idTieuDe: "dk-ten-email"`, `moTa: CHU_DANG_KY.giaiThichEmail`, `chuThichSao()`, ô Email, khung Turnstile như cũ;
  - nút «Gửi mã» nằm TRONG khối: `thanhNut(null, gui)`; nút giữ `id: "dk-gui-ma"`, `data-cap="chinh"`, `data-co="lon"`, thêm `data-tong="san-ho"`; gọi `datNutTrang()` (không tham số) để ẩn hai thanh nút của trang;
  - dòng cuối khối: `h("p", { class: "khoi-mo-ta gt-da-co" }, GIOI_THIEU.moDau.daCoTaiKhoan, " ", h("a", { href: "/login" }, "Đăng nhập"))` (liên kết chữ, KHÔNG lớp `nut`);
  - Enter trong ô email = bấm «Gửi mã»;
  - gọi `batGioiThieu(...)`.
  Khi `dong`: mã như hôm nay (không đổi một chữ) rồi `tatGioiThieu()`.
- `buocMa`, `vePhieu`: dòng đầu gọi `tatGioiThieu()`.
- Lấy thông tin công ty: `goiDk<{ company: CompanyDto }>("/api/company")` một lần, không chặn việc vẽ; lỗi (404, mạng) ⇒ `null`.

### 1.4 `web/dang-ky-gioi-thieu.ts` (tệp mới, nhập tĩnh từ `web/dang-ky.ts` — không thêm mục `build:web`)
Xuất `batGioiThieu(nguon, tuy)` và `tatGioiThieu()`. Dựng DOM MỘT lần bằng `h()` (không `innerHTML`, không `confirm(`/`alert(`), nhập chữ từ `src/shared/trang-gioi-thieu-noi-dung` (không đuôi `.ts`), hình vẽ bằng `veHinh` của `./icons` với hình khai tại tệp này (`const HINH: Record<string, readonly Shape[]>`; KHÔNG thêm vào `SHAPES` của `web/icons.ts` vì làm nặng gói Đơn hàng; cùng quy ước: viewBox 24, nét 1.8, đầu tròn; ưu tiên một `path` mỗi hình).
- `#gt-dau`: logo (`<img>` rộng cao khai sẵn, `alt="Tour Đảo"`), bên phải: hotline (liên kết `tel:` dạng chữ, chỉ hiện từ 641; ẩn khi không có số) và liên kết chữ «Đăng nhập» (lớp `gt-dau-loi`, KHÔNG lớp `nut`).
- `#gt-loi-moi`: nhãn trên, `<h1>` (phần «đến 10%» bọc `<em>`), đoạn dẫn, ba điểm có dấu tích. Ảnh nền: `<img class="gt-anh-nen" alt="">` chèn vào đầu `.gt-mo-dau` (srcset 800w/1500w, `sizes="100vw"`, `fetchpriority="high"`), gỡ khi tắt.
- `#gt-than` lần lượt: dải con số (4 ô + dòng «Đối tác toàn quốc của …»); dải quyền lợi (4 thẻ); dải nền tảng (6 mục + cụm hai ảnh có thẻ nổi); dải «Dành cho ai» (thẻ theo `loaiMo`); dải ba bước; dải hỏi đáp (`<details>`, câu đầu mở sẵn); dải mời (nền đậm); chân trang (`<footer>`).
- Nút và liên kết dạng nút (chữ viết THẲNG tại chỗ dựng để máy quét nút đọc được):
  - «Đăng ký ngay»: `h("a", { class: "nut", "data-co": "lon", href: "#dk-email" }, "Đăng ký ngay")` ở dải mời;
  - «Đăng ký cho công ty»: `h("a", { class: "nut", "data-cap": "phu", href: "#dk-email" }, "Đăng ký cho công ty")` ở thẻ tổ chức;
  - hai nút trên: bấm thì cuộn tới thẻ đăng ký và đặt con trỏ vào `#dk-email` (tôn trọng `prefers-reduced-motion`);
  - «Gọi <số>»: `h("a", { class: "nut", "data-co": "lon", "data-nen": "toi", href: tel }, "Gọi ", so)`; «Nhắn Zalo»: `h("a", { class: "nut", "data-co": "lon", "data-nen": "toi", href: zalo, target: "_blank", rel: "noopener" }, "Nhắn Zalo")`. Không có hotline ⇒ không dựng hai nút này.
  - Tên lớp `gt-*` KHÔNG chứa đoạn `nut`, `btn` (máy quét nút nhận nhầm).
- Thông tin công ty về sau khi đã vẽ: điền hotline ở thanh đầu, hai nút của dải mời, câu «Cần gấp, gọi <số>.» của hỏi đáp, và chân trang (tên pháp lý · «Mã số thuế» · địa chỉ · «Hotline»). Không đọc được ⇒ các chỗ đó ẩn, chân trang chỉ còn liên kết `tourdao.vn`.

### 1.5 `src/shared/trang-gioi-thieu-noi-dung.ts` (tệp mới, thuần) — xem mục 3 (chép nguyên văn) + ba hàm thuần
- `lienHeTuHotline(hotline)`: `null` nếu không đủ chữ số; trả `{ hien, tel: "tel:<chữ số>", zalo: "https://zalo.me/<chữ số>" | null }` — Zalo chỉ khi là số di động Việt Nam 10 chữ số (`/^0[35789]\d{8}$/`).
- `theDanhChoAi(loaiMo, phanToChucMo)`: thẻ cá nhân = loại có `phan !== "CHI_TO_CHUC"` (tên lấy từ `ten` của cấu hình, mô tả và hình theo mã, mã lạ dùng `macDinh`), giữ thứ tự cấu hình; `toChuc` = tên các loại `phan !== "CA_NHAN"` khi `phanToChucMo`, ngược lại rỗng.
- `cauGiayTo({ oBatBuoc, oTep, tepKhacMo, coToChuc })`: ghép câu trả lời từ `truongBatBuocThieu({}, ds, false|true)` (`src/shared/dang-ky-truong.ts`) và `oTheoVai(oTep, "CA_NHAN"|"TO_CHUC", "", { tepKhacMo })` lọc `batBuoc` (`src/shared/dang-ky-o-tep.ts`). KHÔNG dùng `mucBatBuoc` (đó là mục xác minh của văn phòng). Mẫu: «Phiếu cá nhân bắt buộc: Họ tên, Số điện thoại. Đăng ký cho tổ chức cần thêm: Tên tổ chức, … Các ô và giấy tờ khác không bắt buộc, gửi kèm nếu có.» (bỏ câu tổ chức khi `coToChuc` sai).
Tệp này không nhập `changelog`, `app-info`, không nhập gì ở `web/` hay `src/modules/`.

### 1.6 `src/shared/khung-goc.ts` — thêm MỘT mục cuối `SO_NGOAI_LE`
```ts
{ man: "Đăng ký làm đối tác", trang: "/dang-ky", phan: "phần giới thiệu ở bước nhập email khi đang nhận đăng ký: thanh đầu trang, dải mở đầu có ảnh, các dải quyền lợi, hỏi đáp, dải mời, chân trang", loai: "vung-tu-do", lyDo: "trang công khai mời đối tác: các dải kín chiều ngang và dải mở đầu có ảnh nằm ngoài vùng nội dung của khuôn Biểu mẫu; thẻ nhập email vẫn là khối của khung, bố cục các dải vẫn dùng thang đo của khung", ngayDuyet: "2026-12-09", nguon: "đặc tả docs/superpowers/specs/2026-12-09-trang-gioi-thieu-doi-tac.md; chủ dự án «ok hướng A» rồi «Duyệt» ngày 9/12/2026 trên ảnh mockup", tep: ["web/dang-ky-gioi-thieu.ts"] },
```

### 1.7 Ảnh: `public/anh/gioi-thieu/` (đã chép sẵn, đừng nén lại)
`dau-trang-1500.jpg` (1500×1000), `dau-trang-800.jpg` (800×533), `thuy-cung-1000.jpg` (1000×667), `xe-dua-don-480.jpg` (480×320), `logo-tourdao.png` (400×72). Không khai vào `PRECACHE`, `STATIC_FILE`, `_headers`.

## 2. CSS — MỌI luật `gt-` nằm TRONG phần khung của `public/app.css`

Chèn một tiểu mục ngay TRƯỚC dòng `/* ---------- Hết khung gốc giao diện (ADR-0222) ---------- */`, mở bằng chú thích «-- Trang giới thiệu (đặc tả 2026-12-09; ngoại lệ có tên ở sổ: /dang-ky) --». Luật cứng (máy canh, sai là `npm test` đỏ):
- Mọi bộ chọn mở đầu bằng `body[data-khung-goc]` (viết `body[data-khung-goc][data-gioi-thieu] …` cho luật của dải mở đầu và của `main`; `body[data-khung-goc] .gt-…` cho phần còn lại). Không `#id` trong bộ chọn.
- Theo cửa sổ chỉ `@media (min-width: 641px)` và `@media (min-width: 900px)`; theo vùng chứa chỉ `@container (min-width: 560px)`, `(min-width: 800px)`, `(min-width: 1040px)` — viết đúng từng ký tự, không đặt tên vùng chứa mới; viết từ hẹp lên rộng.
- Chỉ token có sẵn: không số `px` (trừ đúng `1px`), không `rem`/`em`, không hex, không `rgb()`/`rgba()`/`hsl()`, không `color-mix()`, không `var(--w-…)`, không khai token mới ở `:root`, không `z-index` số (dùng `var(--z-dinh)`), `border-radius` chỉ `var(--radius-sm|md|lg|pill)` hoặc `var(--kg-bo)`/`var(--kg-bo-nho)`, `box-shadow` chỉ `var(--ring-card)` hoặc `var(--shadow-overlay)` (không số), `font-size` chỉ `var(--fs-step-N)` / `var(--fs-label)` / `var(--fs-badge)` / `var(--fs-h2)` / `var(--fs-ui)`. Số không đơn vị, `%`, `aspect-ratio`, `calc(var(--s7) * 5)` thì được.
- Sau khi sửa `app.css`: chạy `node scripts/sinh-bundle-bo-v2.mjs` rồi `node scripts/so-bo-v2-voi-ma.mjs` (bản chép của bộ thiết kế v2; token nào bộ chưa có thì bài `src/bo-v2-khop-ma.test.ts` chỉ ra — khi đó đổi sang token bộ đã có, không thêm token).

Bố cục (dựng lại hình mockup bằng khối của khung, không chép số của mockup):
- **Dải** `.gt-dai`: `container-type: inline-size`; đệm dọc `var(--s7)`, đệm ngang `max(var(--luoi-le), env(safe-area-inset-*))`. Ruột `.gt-ruot`: rộng tối đa `var(--luoi-rong-vua)`, căn giữa, cột dọc `gap: var(--s5)`. Nền: `[data-nen="phu"]` → `var(--c-surface-alt)`; `[data-nen="dam"]` → nền `var(--c-primary-strong)`, chữ `var(--c-on-dark)`.
- **Lưới thẻ**: dùng `luoi()` + `data-cot` của khung (quyền lợi và «Dành cho ai»: `data-cot="3"`, `data-can="deu"`; 6 mục nền tảng: `data-cot="6"`), thẻ là `khoi()` (vỏ khối của khung, không bóng). Ba bước và bốn con số cần lưới riêng (bước: 1 cột, 3 cột từ 800; con số: 2 cột, 4 cột từ 800).
- **Dải mở đầu** `body[data-khung-goc][data-gioi-thieu] .gt-mo-dau`: `container-type: inline-size`, `position: relative`, `overflow: clip`, nền `var(--c-primary-strong)`, chữ `var(--c-on-dark)`. Ruột `.gt-mo-dau-ruot`: lưới một cột `gap: var(--s5)`, rộng tối đa `var(--luoi-rong-vua)`, căn giữa. `main` bên trong: `max-width: var(--kg-o-tim)`, `margin: 0`, `padding: 0`, `color: var(--c-text)`. Từ `@container (min-width: 1040px)`: lưới 12 cột, lời mời `span 7`, `main` `span 5` (`max-width: none`), `gap: var(--s7)`, căn giữa theo chiều dọc.
  - Ảnh nền hẹp hơn 1040: dải ảnh ở đầu (`position: absolute; top: 0; left: 0; width: 100%; height: calc(var(--s7) * 5); object-fit: cover`), lớp phủ `::after` cùng khung `linear-gradient(180deg, transparent, var(--c-primary-strong))`, đệm trên của dải `calc(var(--s7) * 4)`. Từ 1040: ảnh phủ cả dải (`height: 100%`), lớp phủ `linear-gradient(90deg, var(--c-primary-strong) 0%, var(--c-primary-strong) 30%, transparent 85%)`, đệm trên `var(--s7)`. Độ tối của ảnh chỉnh bằng `opacity` của ảnh trên nền `--c-primary-strong` (không rgba).
  - Chế độ giới thiệu ẩn `.dk-dau` và `.dk-ve-dang-nhap` (`display: none`).
  - Thẻ email là `.khoi` chuẩn (không thêm bóng, không đổi đệm, bo góc): máy đo khung đòi một kiểu vỏ khối và 0 khối có bóng trong `main`.
- **Dải con số**: bảng số là một `.khoi` nổi lên mép dưới dải mở đầu (`margin-top: calc(-1 * var(--s6))`, dải này đệm trên 0). Số: `var(--fs-step-12)`, từ 800: `var(--fs-step-14)`; màu `var(--c-primary)`; `font-variant-numeric: tabular-nums`; không cho xuống dòng.
- **Chữ**: `h1` `var(--fs-step-14)`, `line-height: 1.25`, `text-wrap: balance`, `em` màu `var(--c-sand)` không nghiêng. Tiêu đề mục `h2` `var(--fs-step-12)`. Tên thẻ `h3` `var(--fs-step-7)`. Đoạn dẫn `var(--fs-step-7)` hẹp tối đa `var(--kg-doan)`. Nhãn trên (chữ hoa): `var(--fs-label)`, `letter-spacing: var(--ls-eyebrow)`, `line-height: 1.5`, màu `var(--c-primary)` (trên nền đậm: `var(--c-sand)`). Chữ phụ trên nền đậm: `var(--c-on-dark)` kèm `opacity: .85`. Mô tả thẻ dùng lớp `khoi-mo-ta` của khung.
- **Ô hình**: vuông `var(--s7)`, bo `var(--radius-md)`, nền `var(--c-primary-soft)`, hình `var(--s5)` màu `var(--c-primary)`. Thẻ nổi bật (`noiBat`): ô hình nền `var(--c-sand-soft)`, hình `var(--c-sand-text)`; không thêm viền hay bóng cho thẻ.
- **Nút trên nền đậm** `.nut[data-nen="toi"]`: chữ `var(--c-on-dark)`, nền trong suốt, viền `currentColor`. «Đăng ký ngay» là `.nut` thường (nền trắng) — nổi ở mọi chủ đề.
- **Hỏi đáp**: `details` có viền dưới `1px solid var(--c-border)`; `summary` cao tối thiểu `var(--kg-cao-dong)`, chữ `var(--fs-step-7)`, dấu `+`/`−` bằng `::after`; ẩn dấu mặc định.
- **Thanh đầu** `.gt-dau`: cao tối thiểu `var(--bar-h)`, nền `var(--c-surface)`, viền dưới `1px solid var(--c-border)`, logo cao `var(--logo-bar)`; không dính (không `position: sticky`).
- **Cụm ảnh**: ảnh lớn `aspect-ratio: 4 / 3`, bo `var(--radius-lg)`; ảnh nhỏ chồng góc dưới trái viền `var(--s1) solid` cùng màu nền dải; thẻ nổi «Vé đã cấp» nền `var(--c-card)`, `box-shadow: var(--shadow-overlay)`.
- Không tràn ngang ở 360–1920. Mọi vùng bấm cao tối thiểu `var(--h-control)`.

## 3. Nội dung — chép NGUYÊN VĂN vào `src/shared/trang-gioi-thieu-noi-dung.ts`

```ts
export const GIOI_THIEU = {
  moDau: {
    nhan: "Chương trình đối tác Tour Đảo",
    tieuDe: ["Bán vé, tour đảo Nha Trang. Nhận chiết khấu ", "đến 10%", "."],
    moTa: "Dành cho hướng dẫn viên, cộng tác viên, lễ tân khách sạn và tài xế. Đặt vé Sun World, Vinpearl, VinWonders và tour đảo cho khách ngay trên điện thoại — vé cấp tự động, chiết khấu cao nhất thị trường.",
    diem: ["Miễn phí đăng ký", "Có vé ngay", "Đối tác toàn quốc của Vinpearl, Sun Group"],
    daCoTaiKhoan: "Đã có tài khoản?",
  },
  conSo: [
    { so: "2022", chu: "Năm bắt đầu hoạt động" },
    { so: "150+ tỷ", chu: "Doanh thu mỗi năm" },
    { so: "Đến 10%", chu: "Chiết khấu vé Sun World, Vinpearl, VinWonders" },
    { so: "300+", chu: "Đối tác doanh nghiệp và không ngừng tăng" },
  ],
  doiTacLon: { dan: "Đối tác toàn quốc của", ten: ["Vinpearl", "Sun Group"] },
  quyenLoi: {
    nhan: "Quyền lợi đối tác",
    tieuDe: "Vì sao nên làm đối tác của Tour Đảo?",
    moTa: "Bạn tập trung giới thiệu khách. Giá tốt, vé, xe và hỗ trợ khách đã có Tour Đảo lo.",
    the: [
      { hinh: "phanTram", noiBat: true, ten: "Chiết khấu cao nhất thị trường", moTa: "Vé Sun World, Vinpearl, VinWonders chiết khấu đến 10%, cùng hoa hồng tour hấp dẫn. Hoa hồng của từng đơn ghi rõ trên Nền tảng." },
      { hinh: "taiNghe", noiBat: false, ten: "Hỗ trợ bán và chăm sóc khách", moTa: "Văn phòng Tour Đảo tư vấn sản phẩm, giữ chỗ và hỗ trợ khách cùng bạn." },
      { hinh: "nhomNguoi", noiBat: false, ten: "Kết nối chuyên gia, hướng dẫn viên", moTa: "Hỏi nhanh chuyên viên qua hotline, Zalo. Cần hướng dẫn viên cho đoàn, nhắn văn phòng Tour Đảo sắp xếp giúp bạn." },
      { hinh: "khien", noiBat: false, ten: "Minh bạch từng đồng", moTa: "Giá, chiết khấu, tiền đã thu và công nợ của mỗi đơn đều ghi rõ, xem lại được bất cứ lúc nào." },
    ],
  },
  nenTang: {
    nhan: "Nền tảng Tour Đảo Booking",
    tieuDe: "Cả văn phòng đặt tour nằm gọn trong điện thoại",
    moTa: "Đặt dịch vụ, nhận vé, chọn đưa đón và theo dõi tiền trên cùng một nơi. Cài lên điện thoại như một ứng dụng.",
    muc: [
      { hinh: "ve", ten: "Cấp vé tự động", moTa: "Đơn xác nhận xong, vé điện tử được cấp từ kho vé, không phải gọi điện xin vé." },
      { hinh: "tiaChop", ten: "Có vé ngay", moTa: "Vé mở khi đơn đã thanh toán hoặc được trả sau. Bạn gửi vé mã QR cho khách ngay trên điện thoại." },
      { hinh: "vi", ten: "Thanh toán linh hoạt", moTa: "Chuyển khoản hoặc tiền mặt; đối tác đủ điều kiện được trả sau theo hạn mức." },
      { hinh: "nhip", ten: "Theo dõi đơn theo thời gian thực", moTa: "Xem trạng thái đơn và vé bất cứ lúc nào. Có thông báo khi đơn được xác nhận hoặc huỷ." },
      { hinh: "xe", ten: "Đặt xe dễ dàng", moTa: "Chọn đưa đón ngay trong đơn. Tour Đảo xếp xe và báo giờ đón cho khách." },
      { hinh: "muiTenTang", ten: "Chi phí tối ưu", moTa: "Giá và hoa hồng ghi rõ trên từng đơn. Một nơi đặt đủ vé, tour và xe, đỡ công đặt nhiều chỗ." },
    ],
    theNoi: { ten: "Vé đã cấp", moTa: "Gửi khách trên điện thoại" },
  },
  danhChoAi: {
    nhan: "Dành cho ai",
    tieuDe: "Ai có thể trở thành đối tác?",
    moTa: "Bất kỳ ai thường xuyên gặp du khách ở Nha Trang đều có thể kiếm thêm thu nhập cùng Tour Đảo.",
    theoMa: {
      GUIDE_FREELANCE: { hinh: "co", moTa: "Đặt thêm vé, dịch vụ cho đoàn đang dẫn và nhận chiết khấu trên từng vé." },
      COLLABORATOR: { hinh: "themNguoi", moTa: "Bán vé, tour qua Zalo, Facebook của bạn. Tour Đảo lo phần còn lại." },
      HOTEL_RECEPTION: { hinh: "chuong", moTa: "Tư vấn tour, vé cho khách lưu trú ngay tại quầy và nhận hoa hồng." },
      TAXI_DRIVER: { hinh: "taxi", moTa: "Giới thiệu khách ra đảo, đặt vé giúp khách ngay trên xe và nhận hoa hồng." },
    },
    macDinh: { hinh: "themNguoi", moTa: "Giới thiệu khách, đặt dịch vụ trên Nền tảng và nhận hoa hồng." },
    toChuc: { tieuDe: "Bạn đăng ký cho công ty, tổ chức?", moTa: "Đăng ký tài khoản tổ chức, mời nhân viên cùng đặt dịch vụ, công nợ gom rõ ràng theo công ty." },
  },
  cacBuoc: {
    nhan: "Cách tham gia",
    tieuDe: "Bắt đầu trong 3 bước",
    buoc: [
      { ten: "Nhập email", moTa: "Tour Đảo gửi mã 6 số tới email để bạn mở phiếu đăng ký." },
      { ten: "Điền phiếu", moTa: "Chọn vai trò của bạn và điền thông tin. Chỉ các ô có dấu * là bắt buộc." },
      { ten: "Được duyệt, bắt đầu bán", moTa: "Tour Đảo kiểm phiếu và gửi thư báo. Bạn đặt mã PIN, đăng nhập là lập đơn được ngay." },
    ],
  },
  hoiDap: {
    nhan: "Hỏi đáp",
    tieuDe: "Câu hỏi thường gặp",
    phi: { hoi: "Đăng ký có mất phí không?", dap: "Không. Đăng ký làm đối tác của Tour Đảo hoàn toàn miễn phí." },
    giayTo: { hoi: "Tôi cần chuẩn bị giấy tờ gì?" },
    hoaHong: { hoi: "Chiết khấu, hoa hồng được ghi nhận thế nào?", dap: "Mức chiết khấu, hoa hồng ghi trên từng đơn. Bạn xem lại được bất cứ lúc nào trên Nền tảng." },
    duyet: { hoi: "Bao lâu thì phiếu được duyệt?", dap: "Văn phòng Tour Đảo kiểm phiếu và báo kết quả qua email.", canGap: "Cần gấp, gọi" },
  },
  loiMoi: { nhan: "Sẵn sàng chưa?", tieuDe: "Bắt đầu bán cùng Tour Đảo ngay hôm nay", moTa: "Đăng ký miễn phí trong vài phút.", moTaCoLienHe: "Cần tư vấn, gọi hoặc nhắn Zalo cho chúng tôi." },
  chan: { web: "tourdao.vn", webUrl: "https://tourdao.vn", nhanMst: "Mã số thuế", nhanHotline: "Hotline" },
  anh: {
    dauTrangNho: "/anh/gioi-thieu/dau-trang-800.jpg", dauTrangLon: "/anh/gioi-thieu/dau-trang-1500.jpg",
    thuyCung: "/anh/gioi-thieu/thuy-cung-1000.jpg", xe: "/anh/gioi-thieu/xe-dua-don-480.jpg", logo: "/anh/gioi-thieu/logo-tourdao.png",
  },
} as const;
```
Chữ nút («Đăng ký ngay», «Đăng ký cho công ty», «Gọi », «Nhắn Zalo», «Đăng nhập») viết thẳng ở `web/`, không để trong tệp này. Mọi chữ mới phải qua bài `src/bang-tu-giao-dien.test.ts` (tránh: «App», «Loại đối tác», «Trợ giúp», «phiên» và «vai» đứng riêng, «chính sách» ngoài «chính sách riêng tư», «Cách tính», chữ «đảo» ngoài «tour đảo», «Tour Đảo», «ra đảo», «các đảo»).

## 4. Bảng việc

| # | Việc | Xong khi |
|---|---|---|
| T1 | Tệp nội dung + ba hàm thuần + bài kiểm `src/shared/trang-gioi-thieu-noi-dung.test.ts` (đỏ trước, xanh sau) | bài xanh: hàm đúng với ví dụ ở 1.5; mọi `hinh` trong nội dung có hình ở `web/dang-ky-gioi-thieu.ts`; mỗi dòng chữ không rỗng |
| T2 | `khung-goc.ts` (mục sổ), `dang-ky.html`, `dang-ky.ts`, `dang-ky-gioi-thieu.ts` | `npm run typecheck` 0 lỗi; `npm run build:web` xong; các bài ở mục 5 xanh |
| T3 | CSS trong phần khung + sinh lại bản chép bộ v2 | bốn con số của `demTepKieu` không đổi (1981 · 112 · 11); năm con số thị giác không đổi; `src/bo-v2-khop-ma.test.ts` xanh |
| T4 | Bài canh tĩnh `src/trang-gioi-thieu.test.ts` | khoá: ba vùng chứa có `hidden` và lớp `vung-tu-do`, `main` nằm trong `.gt-mo-dau-ruot`; không luật `.gt-` nào ngoài phần khung (dùng `catKhung`); ảnh nêu ở nội dung có trong `public/` và mỗi tệp ≤ 250 KB; `web/dang-ky-gioi-thieu.ts` không `innerHTML`; `buocMa` và `vePhieu` của `web/dang-ky.ts` gọi `tatGioiThieu` |
| T5 | Kịch bản Chrome mới `docs/evidence/2026-12-09-trang-gioi-thieu/kich-ban/gioi-thieu-smoke.mjs` (chép khuôn `docs/evidence/2026-11-30-khung-goc-dot-e/kich-ban/dang-ky-smoke.mjs`) + chạy lại kịch bản cũ | đạt hết ở 390 và 1280 kèm axe; ảnh ở thư mục ngoài kho |
| T6 | Tài liệu mô tả: `docs/SYSTEM-DESIGN.md` (mục Đăng ký đối tác: trang gọi thêm `GET /api/company`; đoạn khung gốc: ngoại lệ mới), `docs/CHANGE-GUIDE.md` (bảng §1 dòng Đăng ký đối tác: «đổi chữ phần giới thiệu → `src/shared/trang-gioi-thieu-noi-dung.ts`», và đoạn «Đổi thông tin công ty»), `docs/KICH-BAN-CHROME.md` (dòng Đăng ký đối tác: thêm tệp mới và kịch bản mới) | ba tệp có câu mới; không sửa tệp luật |

Mục nhật ký thay đổi và việc nhập bản chính do người điều phối làm sau cùng (số phiên bản phụ thuộc bản chính lúc đó).

## 5. Lệnh kiểm (giữa chừng chỉ chạy các tệp này; KHÔNG chạy `npm test` đủ bộ, KHÔNG chạy e2e — người điều phối chạy một lần ở cuối)
```bash
npm run typecheck
npm run build:web
TMPDIR=$(mktemp -d) node --test src/shared/trang-gioi-thieu-noi-dung.test.ts src/trang-gioi-thieu.test.ts src/khung-goc.test.ts src/khung-web.test.ts src/ngon-ngu-thi-giac.test.ts src/phong-chu.test.ts src/quet-gia-tri-cung.test.ts src/thanh-phan-v2-css.test.ts src/token-dot-0.test.ts src/bo-v2-khop-ma.test.ts src/bang-tham-chieu.test.ts src/bang-tu-giao-dien.test.ts src/cap-nut.test.ts src/ratchet-confirm-alert.test.ts src/dang-ky-dau-sao.test.ts src/luoi-bo-cuc.test.ts src/goi-trang-nhe.test.ts src/shared/sw-policy.test.ts src/architecture.test.ts src/thanh-hanh-dong-cuoi.test.ts src/thanh-dinh-day.test.ts src/giao-dien-the-link.test.ts src/cham-dup.test.ts
```
Bài nào đỏ vì việc này thì sửa MÃ của việc này cho đạt; không sửa bài kiểm có sẵn, không nâng trần, không sửa tệp luật. Gặp bài không thể đạt nếu không nới luật: dừng, ghi vào báo cáo.

## 6. Kịch bản Chrome mới (T5) phải kiểm
Dựng máy thử bằng `startEnv()` (`docs/evidence/2026-09-20-a2/kich-ban/a2-cdp.mjs`); gieo chính sách riêng tư có phần tổ chức; mở nhận đăng ký bằng `POST /api/dang-ky/chinh-sach` với tài khoản Quản trị hệ thống (khuôn: `tests/e2e/dang-ky.mjs` dòng 59–82 và kịch bản khuôn dòng 148–184); `GET /api/company` phải 200. Ở khổ 390×844 (điện thoại) và 1280×860:
1. Mở `/dang-ky`: `body` có `data-gioi-thieu`; ba vùng chứa hiện; đúng một `h1` đang hiện, chứa «tour đảo Nha Trang»; `#dk-dong` không có; `.dk-dau` ẩn.
2. `#dk-gui-ma` nằm trong `.khoi` của `main` và không nằm trong `#thanh-nut`/`#thanh-day`; hai thanh đó ẩn; ô `#dk-email` cỡ chữ 16px.
3. Số ô con số = 4; số thẻ «Dành cho ai» = số loại cá nhân đang mở; có thẻ tổ chức khi có loại tổ chức mở; câu trả lời giấy tờ chứa «Họ tên» và «Số điện thoại».
4. Có hotline: nút «Gọi …» có `href` bắt đầu `tel:`, «Nhắn Zalo» có `href` bắt đầu `https://zalo.me/`; chân trang có tên công ty và «Mã số thuế».
5. Không tràn ngang; axe không có lỗi critical/serious; mọi ảnh tải xong (`naturalWidth > 0`).
6. Máy đo khung trên trạng thái giới thiệu: chạy `DO_TRONG_TRANG` rồi `chamO(o, "bieu-mau")` của `scripts/giao-dien/cham-khung-goc.mjs` ⇒ mảng lỗi rỗng.
7. Bấm «Đăng ký ngay»: `document.activeElement` là `#dk-email`.
8. Nhập email, bấm «Gửi mã» (máy thử không bật Turnstile): sang bước mã; `data-gioi-thieu` mất; ba vùng chứa ẩn; `.dk-dau` hiện; `#dk-xac-nhan-ma` nằm trong thanh nút của trang. Bấm «Quay lại»: chế độ giới thiệu bật lại.
9. Đóng nhận đăng ký rồi tải lại: không có `data-gioi-thieu`, có `#dk-dong`, bố cục như bản hôm nay.
10. Chụp toàn trang ở hai khổ (trạng thái giới thiệu, bước mã, trạng thái đóng) vào thư mục `OUT` NGOÀI kho.

## 7. Không làm
Không thêm khuôn, token, màu, cỡ chữ; không sửa `web/icons.ts` (`SHAPES`), `src/shared/chu-de.ts`, `src/shared/sw-policy.ts`, `public/_headers`, `scripts/giao-dien/*`, bài kiểm có sẵn, tệp luật; không thêm trang HTML hay mục `build:web`; không đụng các bước sau email; không commit ảnh chụp màn hình; không `git push`, không gộp vào `main`, không lệnh nào chạm bản chạy thật.
