// THAY BẰNG (9/12/2026): bước 4 (Bán hàng «có công tắc “Đơn của”») thay bằng docs/evidence/2026-12-09-mot-loai-khach/kich-ban/mot-loai-khach-smoke.mjs (ADR-0250 lát B, 9/12/2026: công tắc đã bỏ, thay bằng ô «Đối tác *»); phần của Đối tác (bước 1–3, 5…) vẫn dùng được.
// BẢN CHÉP ĐỢT G2 (gỡ lớp kiểu cũ họ Đơn hàng, 1/12/2026): bản gốc là hồ sơ có ngày, không sửa. Chỉ đổi đường nhập tương đối và bộ chọn lớp cũ đợt G2 đã gỡ
// (.badge → .huy-hieu, .badge-cancelled → data-trang-thai, .btn-block → [data-rong="day"], «Xoá dòng» .btn-link → .nut[data-cap="nguy-hiem"]). Chạy với OUT=<thư mục ngoài kho>.
// Kịch bản Chrome (bằng chứng giao diện) cho commit c8d3349 trên nhánh mo-danh-muc-doi-tac: tài khoản Đối tác (quyền PARTNER) lập đơn từ danh mục.
//   - GET /api/catalog mở cho Đối tác (trước đây 403 → form hiện "Không tải được danh mục dịch vụ"). Từ ADR-0033 (2026-09-27) form đọc
//     GET /api/catalog/for-order thay thế (route cho người lập đơn); GET /api/catalog về cổng office.
//   - Form: ô đơn giá CHỈ XEM (readOnly) khi bằng giá danh mục; ô "Giảm giá" (#discount) khoá kèm dòng "Tài khoản đối tác tạm chưa được giảm giá.".
//   - Đối chứng: tài khoản Bán hàng KHÔNG bị khoá hai ô trên.
//   - Bước 6–7 (lỗi báo 30/9, L1–L3): trang đơn đã xác nhận của Đối tác / Thực tập không có nút sửa chuyến / đổi khách, không khối người phụ trách, không gọi
//     GET /api/dispatch/handlers; thanh tab điện thoại có "Đơn hàng"; thanh bên máy tính có mục "Đơn hàng" không huy hiệu.
//   - Bước 8–10 (vòng sửa sau nghiệm thu ADR-0100, 12/10): form lập đơn của Thực tập — đứng một mình (1040 + 390) và Thực tập + Bán hàng (1040): ô đơn giá readOnly,
//     ô "Giảm giá" readOnly, dòng báo "Tài khoản Thực tập không được giảm giá." (không phải câu «tạm» của Đối tác), ô trỏ tới dòng báo; bước 10 axe cho Thực tập + Bán hàng.
// Thiết kế lại màn Tạo đơn 18/10/2026 (Việc 9, đặc tả docs/superpowers/specs/2026-10-18-tao-don-thiet-ke-lai/DAC-TA.md mục 3 "Biến thể theo vai"): ô đơn giá nay nằm trong
//   khối gập "Sửa giá" (ẩn bằng `hidden`) nên mọi khẳng định đo ĐANG HIỆN THẬT (getClientRects) — trước đây bước 2/2m/8 khẳng định readOnly trên ô đã vô hình. Thêm: dòng tiền
//   là CHỮ đang hiện; Đối tác / Thực tập không thấy "Sửa giá", Bán hàng thấy và bấm mở được ô sửa; công tắc nhập tay BẬT (Toàn quyền, route thật) → Bán hàng thấy
//   "+ Dịch vụ nhập tay", Đối tác không; Đối tác không có công tắc "Đơn của" (dòng chỉ đọc "Bên đặt" khi máy chủ ép bên đặt); bước 2c: máy chủ trả 400 khi Lưu (giả một
//   lần bằng thay fetch) → khối "Sửa giá" của Đối tác KHÔNG mở ra (trước đây mở và kẹt, không có nút đóng).
// Sửa 2026-09-26 (bản 1.17): dòng báo từng nằm trong cột hẹp của hàng ba ô Thanh toán → xuống 3 hàng ở máy tính. Kịch bản nay tìm dòng báo theo
// NỘI DUNG (không theo vị trí), đếm số hàng hiển thị thật (Range.getClientRects) — máy tính phải 1 hàng, điện thoại ≤ 2 — và kiểm ô giảm giá
// trỏ tới nó bằng aria-describedby.
// Đặt vé của đối tác, lượt 1 (Task 1, 2026-11-02): FORM GỌN cho tài khoản có quyền Đối tác (`formGonDoiTac`). Đối tác: khối «Thông tin chuyến» ẨN, có dòng «Ghi chú» (`input[data-trip-gon="note"]`,
//   nhãn nổi «Ghi chú» luôn thu nhỏ, chữ gợi ý «Thời gian đón»), ô giảm giá không còn nhãn nổi «Giảm giá (₫)» mà có chữ gợi ý + aria-label «Giảm giá cho khách» (bước 2, 2m); gõ ghi chú rồi Lưu → đơn
//   mang ghi chú đó (bước 3); mở lại NHÁP CŨ (lập bằng API, đã có giờ khởi hành, giờ và nơi có mặt) → dòng ghi chú hiện chữ đã lưu, sửa mỗi ghi chú rồi Lưu thì ba giá trị cũ còn nguyên (bước 3g).
//   Đối chứng Bán hàng (bước 4): «Thông tin chuyến» hiện, nhãn «Giảm giá (₫)» còn, không có dòng Ghi chú gọn.
// ADR-0185 Đ1 (8/11/2026): tài khoản Đối tác của kịch bản CỐ Ý chưa có vai trò đối tác («không hưởng» — câu PARTNER_NOTE bước 2, 2m) nên dựng KIỂU CŨ bằng SQL (Nền
//   tảng không còn tạo được tài khoản như vậy: POST /api/staff theo quyền → 400; insertStaffSql đòi `vai`). Thêm: dải vàng «chưa được gán vai trò đối tác» ở đầu thẻ Khách
//   hàng (bước 2, 2m; Bán hàng bước 4 và Thực tập không có); bước 3v bấm «Gửi đơn» trên trang nháp → khung lỗi hiện đúng câu máy chủ, KHÔNG nút «Tải lại đơn»; đơn đã xác
//   nhận của bước 6 dựng bằng văn phòng làm thay (Gửi đơn của tài khoản kiểu cũ nay 409 — khẳng định trước); bước 11: Toàn quyền mở hộp Sửa của tài khoản này ở
//   màn Quản lý tài khoản — khối «Quyền cũ» không có ô Đối tác, Tài xế đối tác; đổi tên rồi Lưu không làm rơi quyền Đối tác (ADR-0185 Đ2, K9, Review Focus 3).
// Dùng lại cơ chế CDP của A2 (startEnv()/ACCOUNTS/ok/sleep/vnDate/setInput từ ../../2026-09-20-a2/kich-ban/a2-cdp.mjs) và mẫu step()/openAs()/call() của
// ../../2026-09-26-va-3-loi-kiem-toan/kich-ban/va3-smoke.mjs. Danh mục là danh mục GIẢ của a2-cdp (TD101 "Tour 4 đảo Nha Trang", người lớn 1.350.000).
// Chạy từ GỐC repo (worktree), sau `npm run build:web`:
//   CHROME_BIN=docs/evidence/2026-09-20-a2/kich-ban/chrome-wrap.sh node docs/evidence/2026-09-26-mo-danh-muc-doi-tac/kich-ban/doi-tac-lap-don-smoke.mjs
// AXE_JS=<…/axe.min.js> (tuỳ chọn) → thêm bước axe RIÊNG (không gộp vào bước 1–4). Ghi ảnh vào $OUT/anh/*.png (mặc định thư mục bằng chứng này).
import { HOP_HOI_TU_DONG } from "../../2026-11-13-buoc-1-khung-chung/kich-ban/hop-hoi-tu-dong.mjs"; // bước 1 khung chung 13/11: trả lời hộp hỏi trong trang (thay confirm() của trình duyệt)
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { ACCOUNTS, ok, setInput, sleep, startEnv, vnDate } from "../../2026-09-20-a2/kich-ban/a2-cdp.mjs";

const OUT = process.env.OUT ?? "docs/evidence/2026-09-26-mo-danh-muc-doi-tac";
const AXE = process.env.AXE_JS && existsSync(process.env.AXE_JS) ? readFileSync(process.env.AXE_JS, "utf8") : null;
mkdirSync(join(OUT, "anh"), { recursive: true });

const DESK = { width: 1040, height: 800, mobile: false };
const MOB = { width: 390, height: 844, mobile: true };

const PARTNER_NOTE = "Chỉ giảm được trên đơn bạn hưởng hoa hồng."; // sổ đại lý đợt 2 Task 12 (Ruling R-124): câu cho Đối tác KHÔNG được hưởng (benDatCuaToi null); câu cũ «tạm chưa được giảm giá» đã bỏ
const INTERN_NOTE = "Tài khoản Thực tập không được giảm giá."; // ADR-0100: trần giảm giá của Thực tập là 0, không phải «tạm» như Đối tác
const CATALOG_ERR = "Không tải được danh mục";
const TD101_ADULT = 1350000;
const PAX = 2;
const DONG_TIEN = "2 người lớn × 1.350.000 = 2.700.000"; // dòng tiền là CHỮ (thiết kế lại 18/10, Task 6)
const CUSTOMER = "Khách Đối Tác Thử";
const GOI_Y_GIAM_GIA = "Giảm giá cho khách"; // src/shared/form-dat-ve.ts: GOI_Y_GIAM_GIA_DOI_TAC
const GOI_Y_GHI_CHU = "Ví dụ: đón lúc 7 giờ 30 tại sảnh"; // GOI_Y_GHI_CHU_DOI_TAC (đổi 20/11/2026, đặc tả tối ưu giao diện Tạo đơn)
const NHAN_GHI_CHU = "Ghi chú đưa đón"; // NHAN_GHI_CHU_DOI_TAC (đổi 20/11/2026)
const GHI_CHU_GON = "Đón 7h sáng"; // ghi chú gõ ở dòng Ghi chú gọn (bước 3)
const O_GHI_CHU_GON = `document.querySelector('input[data-trip-gon="note"]')`;
const DAI_VANG = "Tài khoản của bạn chưa được gán vai trò đối tác: lập và lưu nháp được, nhưng chưa gửi được đơn. Vui lòng báo Tour Đảo."; // src/shared/phan-doi-tac-hien-thi.ts: CAU_DAI_BAO_DOI_TAC_THIEU_VAI_TRO
const CAU_GUI_DON_CA_1 = "Tài khoản của bạn chưa được gán vai trò đối tác nên chưa gửi được đơn. Đơn vẫn được giữ ở dạng nháp. Vui lòng báo Tour Đảo, rồi bấm Gửi đơn lại."; // src/modules/orders/xac-nhan-chung.ts: CAU_DOI_TAC_CHUA_CO_VAI_TRO

let passed = 0;
let failures = 0;
async function step(id, name, fn) {
  try {
    await fn();
    ok(`${id}) ${name}`);
    passed++;
  } catch (e) {
    failures++;
    const msg = String(e?.message ?? e).split("\n").slice(0, 12).join("\n    ");
    console.log(`✗ ${id}) ${name}\n    ${msg}`);
  }
}

const env = await startEnv();
const pages = [];
const anomalies = [];
try {
  // Đăng nhập có thử lại khi ECONNRESET (cùng lý do va3-smoke.mjs: kết nối giữ-sống chết sau các lệnh `wrangler d1 execute`).
  const login = async (account) => {
    for (let i = 0; ; i++) {
      try {
        return await env.login(account);
      } catch (e) {
        if (i >= 2 || e?.cause?.code !== "ECONNRESET") throw e;
        await sleep(200);
      }
    }
  };
  const call = async (account, method, path, body) => {
    const c = await login(account);
    const r = await fetch(env.base + path, {
      method,
      headers: { "content-type": "application/json", origin: env.base, cookie: `${c.name}=${c.value}` },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: r.status, json: await r.json().catch(() => null) };
  };

  /** Mở `path` đã đăng nhập bằng `account`; confirm/alert gốc bị THAY từ trước khi mã trang chạy (hộp gốc làm treo Runtime.evaluate). */
  const openAs = async (account, path, viewport) => {
    const p = await env.openPage(viewport);
    pages.push(p);
    await p.send("Page.addScriptToEvaluateOnNewDocument", {
      source: HOP_HOI_TU_DONG + "window.__dialogs = []; window.confirm = (m) => { window.__dialogs.push('confirm: ' + String(m)); return true; }; window.alert = (m) => { window.__dialogs.push('alert: ' + String(m)); };",
    });
    const c = await login(account);
    await p.send("Network.setCookie", { name: c.name, value: c.value, url: env.base, httpOnly: true });
    await p.send("Page.navigate", { url: env.base + path });
    await p.waitFor("document.readyState === 'complete'", `trang ${path} tải xong`);
    return p;
  };
  const noteErrorLogs = (p, where) => {
    for (const e of p.logEntries.filter((x) => x.level === "error")) anomalies.push(`${where}: [${e.source}] ${e.text} ${e.url ?? ""}`.trim());
  };

  // ---- Tài khoản Đối tác KIỂU CŨ (ADR-0185): quyền Đối tác, hồ sơ chỉ còn vai STAFF — dữ liệu trước ADR, như các tài khoản T-01 trên bản thật. Dựng bằng đường hợp lệ, không
  //      gỡ trigger, cùng cách `gieoTaiKhoanLai(…, { kieuCu: true })` của tests/e2e/lib.mjs: vai trò đối tác → quyền Đối tác → kết thúc vai đó → mở vai STAFF (trigger lc1c
  //      chỉ canh lúc MỞ quyền Đối tác). Máy chủ không ép bên đặt cho nó (benDatCuaToi rỗng) ⇒ câu PARTNER_NOTE và dải vàng hiện. ----
  const partnerPhone = "0900000271";
  const PARTNER = { name: "Đối Tác Lập Đơn", phone: partnerPhone, pin: "246871", permissions: ["PARTNER"], vai: "TRAVEL_AGENCY" };
  {
    const { insertStaffSql } = await import(pathToFileURL(join(process.cwd(), "scripts", "staff-lib.mjs")).href);
    for (const stmt of (await insertStaffSql(PARTNER)).split("\n").filter(Boolean)) env.sql(stmt);
    const at = new Date().toISOString();
    env.sql(`UPDATE pty_party_role SET valid_to_date = valid_from_date, updated_at = '${at}' WHERE party_id = (SELECT party_id FROM staff WHERE phone = '${partnerPhone}') AND valid_to_date IS NULL`);
    env.sql(`INSERT INTO pty_party_role (id, party_id, role_type_code, valid_from_date, created_at, updated_at) SELECT '${randomUUID()}', party_id, 'STAFF', '${vnDate(0)}', '${at}', '${at}' FROM staff WHERE phone = '${partnerPhone}'`);
    console.log(`  (dữ liệu: tài khoản Đối tác KIỂU CŨ ${partnerPhone} — quyền Đối tác, hồ sơ chỉ vai STAFF, gieo SQL)`);
  }
  // ADR-0033 (2026-09-27): form lập đơn đọc danh mục qua GET /api/catalog/for-order; GET /api/catalog về cổng office (Đối tác nhận 403 ở đó).
  const catRes = await call(PARTNER, "GET", "/api/catalog/for-order");
  console.log(`  (GET /api/catalog/for-order bằng Đối tác → ${catRes.status}, ${catRes.json?.items?.length ?? "?"} mục)`);
  // Máy chủ quyết Đối tác có dòng chỉ đọc "Bên đặt" không (trường `benDatCuaToi` của /api/auth/me — giao diện không suy): kịch bản đọc rồi khẳng định theo đúng câu trả lời đó.
  const me = await call(PARTNER, "GET", "/api/auth/me");
  const BEN_DAT = me.json?.benDatCuaToi ?? null;
  console.log(`  (GET /api/auth/me bằng Đối tác → benDatCuaToi = ${JSON.stringify(BEN_DAT)})`);
  // Công tắc nhập tay BẬT (ADR-0061, Toàn quyền, route thật): chỉ khi bật thì "không có + Dịch vụ nhập tay" của Đối tác mới có nghĩa (Bán hàng phải thấy nút).
  const nhapTay = await call(ACCOUNTS.chu, "POST", "/api/cai-dat/nhap-tay", { batNhapTay: true });
  assert.equal(nhapTay.status, 200, `Toàn quyền bật dịch vụ nhập tay: ${nhapTay.status} ${JSON.stringify(nhapTay.json)}`);

  // ---- biểu thức dùng chung trên form ----
  const CARD = "[...document.querySelectorAll('#services .svc')].find((c) => c.querySelector('.svc-name')?.textContent === 'Tour 4 đảo Nha Trang')";
  const ADULT = `(${CARD}).querySelector('.counter-field[aria-label="Người lớn"]')`;
  const ADULT_PRICE = `(${CARD}).querySelector('.price-field[aria-label="Đơn giá người lớn"]')`;
  /** Tìm TD101 trong ô tìm danh mục, chọn, đặt Người lớn = PAX; chờ dòng tiền người lớn hiện. */
  const pickTd101 = async (p) => {
    await p.ev("document.getElementById('catalog-q').focus(); true");
    await p.waitFor("document.querySelectorAll('#catalog-list .catalog-pick').length >= 3 && /TD101/.test(document.getElementById('catalog-list').textContent)", "ô tìm danh mục hiện ≥ 3 dịch vụ gồm TD101", 10000);
    const listed = await p.ev("[...document.querySelectorAll('#catalog-list .catalog-pick')].map((b) => b.textContent.trim().replace(/\\s+/g, ' '))");
    await p.ev(setInput("document.getElementById('catalog-q')", "TD101"));
    await p.waitFor("document.querySelectorAll('#catalog-list .catalog-pick').length === 1", "lọc TD101");
    await p.ev("document.querySelector('#catalog-list .catalog-pick').click(); true");
    await p.waitFor(`!!(${CARD})`, "thẻ Tour 4 đảo Nha Trang");
    await p.ev(setInput(ADULT, String(PAX)));
    // Thiết kế lại 18/10/2026 (Task 6): dòng tiền là CHỮ "2 người lớn × 1.350.000 = 2.700.000"; ô đơn giá nằm trong khối gập "Sửa giá" (Bán hàng bấm mới hiện).
    // Đối tác / Thực tập không có liên kết "Sửa giá": kịch bản này khẳng định cho CẢ HAI vai (bước 2, 2m, 2c, 8, 8m, 9); luoi-khach-tien-smoke.mjs bước 7 thêm nháp cũ lệch giá của Thực tập.
    await p.waitFor(`[...(${CARD}).querySelectorAll('.dong-tien-chu')].some((e) => e.getClientRects().length > 0 && e.textContent === ${JSON.stringify(DONG_TIEN)})`, "dòng tiền chữ người lớn đang hiện");
    await sleep(150);
    return listed;
  };
  /** Trạng thái các ô cần kiểm trên form. `ghiChu`: chữ của dòng báo cần tìm (mặc định câu của Đối tác). */
  // Mọi phần tử đo ĐANG HIỆN THẬT (`getClientRects().length > 0`): ô đơn giá nằm trong khối gập "Sửa giá" bị ẩn bằng `hidden` ở cha — `.line:not([hidden])` vẫn khớp hàng vô hình.
  const formState = (p, ghiChu = PARTNER_NOTE) =>
    p.ev(`(() => {
      const hien = (e) => !!e && e.getClientRects().length > 0;
      const so = (f) => Number((f?.value ?? '').replace(/\\D/g, ''));
      const card = ${CARD};
      const d = document.getElementById('discount');
      const note = [...document.body.querySelectorAll('*')].find((e) => e.children.length === 0 && e.textContent.trim() === ${JSON.stringify(ghiChu)});
      const noteRange = note ? document.createRange() : null;
      if (noteRange) noteRange.selectNodeContents(note);
      const adultPrice = card ? card.querySelector('.price-field[aria-label="Đơn giá người lớn"]') : null;
      const sua = card ? card.querySelector('.svc-sua-gia') : null;
      const ghiChuGon = card ? card.querySelector('input[data-trip-gon="note"]') : null;
      const nhanGhiChu = ghiChuGon ? ghiChuGon.parentElement?.querySelector('.o-noi-chu') : null;
      const nhanGiam = d.parentElement?.querySelector('.o-noi-chu') ?? null;
      const giua = (e) => { const r = e.getBoundingClientRect(); return r.top + r.height / 2; };
      const khoiGia = card ? card.querySelector('[data-gap-than^="gia-"]') : null;
      return {
        card: !!card,
        dongChu: card ? [...card.querySelectorAll('.dong-tien-chu')].filter(hien).map((e) => e.textContent) : [],
        oGiaHien: card ? [...card.querySelectorAll('.price-field')].filter(hien).map((f) => ({ nhan: f.getAttribute('aria-label'), readOnly: f.readOnly, digits: so(f) })) : [],
        adultPrice: adultPrice ? { readOnly: adultPrice.readOnly, digits: so(adultPrice), hien: hien(adultPrice) } : null,
        suaGia: sua ? { hien: hien(sua), chu: sua.textContent } : null,
        khoiGiaMo: khoiGia ? !khoiGia.hidden : null,
        nhapTay: hien(document.getElementById('add-manual')),
        congTac: !!document.getElementById('dat-qua-doi-tac'),
        chiDoc: document.getElementById('ben-dat-chi-doc')?.textContent ?? null,
        daiVang: (() => { const x = [...document.querySelectorAll('p.alert.warn')].find((e) => e.textContent === ${JSON.stringify(DAI_VANG)}); return x ? { hien: hien(x), role: x.getAttribute('role'), trongNgay: !!x.closest('.khach-ngay') } : null; })(),
        tagShown: card ? [...card.querySelectorAll('.tag-price')].some(hien) : null,
        tripKhoi: card ? { hien: hien(card.querySelector('details.trip')) } : null,
        ghiChuGon: ghiChuGon ? { hien: hien(ghiChuGon), placeholder: ghiChuGon.placeholder, value: ghiChuGon.value, maxLength: ghiChuGon.maxLength, mauGoiY: getComputedStyle(ghiChuGon, '::placeholder').color,
          nhan: nhanGhiChu?.textContent ?? null, nhanHien: hien(nhanGhiChu), nhanThuNho: !!nhanGhiChu && giua(nhanGhiChu) < giua(ghiChuGon) - 4 } : null,
        giamGia: { placeholder: d.placeholder, ariaLabel: d.getAttribute('aria-label'), nhan: nhanGiam ? nhanGiam.textContent : null, mauGoiY: getComputedStyle(d, '::placeholder').color },
        discountReadOnly: d.readOnly,
        discountValue: d.value,
        note: note ? { tag: note.tagName, id: note.id, cls: note.className, text: note.textContent.trim(), rows: new Set([...noteRange.getClientRects()].map((r) => Math.round(r.top))).size, visible: note.getClientRects().length > 0 } : null,
        discountDescribedBy: d.getAttribute('aria-describedby'),
        partnerNoteAnywhere: document.body.textContent.includes(${JSON.stringify(PARTNER_NOTE)}),
        catalogErrAnywhere: document.body.textContent.includes(${JSON.stringify(CATALOG_ERR)}),
        subtotal: document.getElementById('sum-subtotal')?.textContent,
      };
    })()`);

  /** Đối tác / Thực tập (`retailOnly`): dòng tiền là chữ đang hiện; KHÔNG có “Sửa giá”; không ô đơn giá nào hiện; ô (ẩn) vẫn readOnly đúng giá danh mục; không nhãn lệch giá. */
  const kiemKhongSuaGia = (s, nhan) => {
    assert.deepEqual(s.dongChu, [DONG_TIEN], `${nhan}: dòng tiền chữ — ${JSON.stringify(s)}`);
    assert.ok(s.suaGia === null || s.suaGia.hien === false, `${nhan}: KHÔNG có “Sửa giá” — ${JSON.stringify(s.suaGia)}`);
    assert.deepEqual(s.oGiaHien, [], `${nhan}: không ô đơn giá nào hiện — ${JSON.stringify(s.oGiaHien)}`);
    assert.deepEqual(s.adultPrice && [s.adultPrice.readOnly, s.adultPrice.digits], [true, TD101_ADULT], `${nhan}: ô đơn giá (ẩn) vẫn readOnly, = giá danh mục — ${JSON.stringify(s.adultPrice)}`);
    assert.equal(s.tagShown, false, `${nhan}: không có nhãn “Khác giá danh mục” — ${JSON.stringify(s)}`);
  };

  /** Form GỌN của Đối tác (lượt 1): khối chuyến ẩn, dòng Ghi chú gọn đúng chữ, ô giảm giá bỏ nhãn nổi (chữ gợi ý + aria-label), chữ gợi ý có màu thật (không trong suốt). */
  const kiemFormGon = (s, nhan) => {
    assert.equal(s.tripKhoi?.hien, false, `${nhan}: khối “Thông tin chuyến” ẨN — ${JSON.stringify(s.tripKhoi)}`);
    assert.ok(s.ghiChuGon, `${nhan}: có dòng Ghi chú gọn (input[data-trip-gon="note"]) — ${JSON.stringify(s)}`);
    assert.equal(s.ghiChuGon.hien, true, `${nhan}: dòng Ghi chú đang hiện — ${JSON.stringify(s.ghiChuGon)}`);
    assert.equal(s.ghiChuGon.placeholder, GOI_Y_GHI_CHU, `${nhan}: chữ gợi ý dòng Ghi chú — ${JSON.stringify(s.ghiChuGon)}`);
    assert.equal(s.ghiChuGon.nhan, NHAN_GHI_CHU, `${nhan}: nhãn nổi của dòng Ghi chú — ${JSON.stringify(s.ghiChuGon)}`);
    assert.equal(s.ghiChuGon.nhanHien, true, `${nhan}: nhãn «${NHAN_GHI_CHU}» đang hiện — ${JSON.stringify(s.ghiChuGon)}`);
    assert.equal(s.ghiChuGon.nhanThuNho, true, `${nhan}: nhãn «${NHAN_GHI_CHU}» luôn ở vị trí thu nhỏ (phía trên chữ gợi ý) dù ô trống — ${JSON.stringify(s.ghiChuGon)}`);
    assert.equal(s.ghiChuGon.maxLength, 1000, `${nhan}: trần ghi chú 1000 — ${JSON.stringify(s.ghiChuGon)}`);
    assert.ok(!["rgba(0, 0, 0, 0)", "transparent"].includes(s.ghiChuGon.mauGoiY), `${nhan}: chữ gợi ý dòng Ghi chú có màu (không trong suốt) — ${s.ghiChuGon.mauGoiY}`);
    assert.deepEqual([s.giamGia.placeholder, s.giamGia.ariaLabel, s.giamGia.nhan], [GOI_Y_GIAM_GIA, GOI_Y_GIAM_GIA, null], `${nhan}: ô giảm giá — chữ gợi ý + aria-label «${GOI_Y_GIAM_GIA}», không còn nhãn nổi — ${JSON.stringify(s.giamGia)}`);
    assert.ok(!["rgba(0, 0, 0, 0)", "transparent"].includes(s.giamGia.mauGoiY), `${nhan}: chữ gợi ý ô giảm giá có màu (không trong suốt) — ${s.giamGia.mauGoiY}`);
  };

  // ==================================================================================================
  // 4) ĐỐI CHỨNG — Bán hàng (mở TRƯỚC, đóng xong mới tới Đối tác: kho cookie chung)
  // ==================================================================================================
  await step("4", "Đối chứng Bán hàng (máy tính 1040): chọn TD101 + 2 người lớn → dòng tiền chữ, liên kết “Sửa giá” HIỆN, bấm thì ô đơn giá hiện và sửa được; ô giảm giá KHÔNG readOnly; có công tắc “Đơn của”, có “+ Dịch vụ nhập tay”; không có dòng “Tài khoản đối tác…”", async () => {
    const p = await openAs(ACCOUNTS.salesA, "/order-form", DESK);
    await p.waitFor("!document.getElementById('add-manual').hidden", "nút + Dịch vụ nhập tay hiện (công tắc đã bật)", 10000);
    await pickTd101(p);
    const s = await formState(p);
    assert.deepEqual(s.dongChu, [DONG_TIEN], `dòng tiền chữ — ${JSON.stringify(s)}`);
    assert.equal(s.suaGia?.hien, true, `Bán hàng thấy “Sửa giá” — ${JSON.stringify(s.suaGia)}`);
    assert.deepEqual(s.oGiaHien, [], `khối “Sửa giá” đóng: chưa có ô đơn giá nào hiện — ${JSON.stringify(s.oGiaHien)}`);
    assert.equal(s.nhapTay, true, "Bán hàng thấy “+ Dịch vụ nhập tay”");
    assert.equal(s.congTac, true, "Bán hàng có công tắc “Đơn của”");
    assert.equal(s.daiVang, null, `Bán hàng KHÔNG có dải vàng của Đối tác chưa có vai trò — ${JSON.stringify(s.daiVang)}`);
    await p.ev(`(${CARD}).querySelector('.svc-sua-gia').click(); true`);
    await p.waitFor(`(${ADULT_PRICE}).getClientRects().length > 0`, "bấm Sửa giá → ô đơn giá hiện");
    const s2 = await formState(p);
    assert.deepEqual(s2.oGiaHien, [{ nhan: "Đơn giá người lớn", readOnly: false, digits: TD101_ADULT }], `ô đơn giá của Bán hàng hiện, KHÔNG readOnly, = giá danh mục — ${JSON.stringify(s2.oGiaHien)}`);
    assert.equal(s.discountReadOnly, false, `ô giảm giá của Bán hàng KHÔNG readOnly — ${JSON.stringify(s)}`);
    // Form gọn KHÔNG áp cho Bán hàng (không giữ quyền Đối tác): khối chuyến hiện, nhãn «Giảm giá (₫)» còn, không có dòng Ghi chú gọn.
    assert.equal(s.tripKhoi?.hien, true, `Bán hàng thấy khối “Thông tin chuyến” — ${JSON.stringify(s.tripKhoi)}`);
    assert.equal(s.ghiChuGon, null, `Bán hàng KHÔNG có dòng Ghi chú gọn — ${JSON.stringify(s.ghiChuGon)}`);
    assert.deepEqual([s.giamGia.nhan, s.giamGia.placeholder, s.giamGia.ariaLabel], ["Giảm giá (₫)", "0", null], `ô giảm giá của Bán hàng giữ nhãn nổi, không đổi chữ — ${JSON.stringify(s.giamGia)}`);
    assert.equal(s.partnerNoteAnywhere, false, `không có dòng “${PARTNER_NOTE}” — ${JSON.stringify(s)}`);
    assert.equal(s.catalogErrAnywhere, false, `không có “${CATALOG_ERR}” — ${JSON.stringify(s)}`);
    assert.deepEqual(p.consoleErrors, [], `lỗi console: ${p.consoleErrors}`);
    noteErrorLogs(p, "Bán hàng /order-form máy tính");
    console.log(`    Bán hàng: dòng tiền ${JSON.stringify(s.dongChu)}, Sửa giá ${JSON.stringify(s.suaGia)} → ô ${JSON.stringify(s2.oGiaHien)}, giảm giá readOnly=${s.discountReadOnly}, nhập tay=${s.nhapTay}`);
    p.close();
  });

  // ==================================================================================================
  // 1–3) ĐỐI TÁC — mọi trang sau đây của cùng tài khoản Đối tác
  // ==================================================================================================
  let desk;
  await step("1", "Đối tác (máy tính 1040): /order-form — ô tìm dịch vụ CÓ dịch vụ để chọn (3 mục danh mục, có TD101), KHÔNG có chữ “Không tải được danh mục”", async () => {
    desk = await openAs(PARTNER, "/order-form", DESK);
    await desk.ev("document.getElementById('catalog-q').focus(); true");
    await desk.waitFor("document.querySelectorAll('#catalog-list .catalog-pick').length >= 3", "ô tìm danh mục hiện dịch vụ", 10000);
    const listed = await desk.ev("[...document.querySelectorAll('#catalog-list .catalog-pick')].map((b) => b.textContent.trim().replace(/\\s+/g, ' '))");
    assert.ok(listed.some((t) => t.includes("TD101")), `có TD101 trong danh sách — ${JSON.stringify(listed)}`);
    const text = await desk.ev("document.body.textContent");
    assert.ok(!text.includes(CATALOG_ERR), `KHÔNG được có “${CATALOG_ERR}”`);
    assert.equal(await desk.ev("location.pathname"), "/order-form", "vẫn ở /order-form (không bị khoá form / chuyển trang)");
    assert.equal(await desk.ev("!!document.getElementById('save') && !document.getElementById('save').disabled"), true, "nút Lưu dùng được");
    console.log(`    danh sách: ${JSON.stringify(listed)}`);
  });

  await step("2", `Đối tác (máy tính 1040): chọn TD101, ${PAX} người lớn → dòng tiền chữ, KHÔNG “Sửa giá”, không ô đơn giá nào hiện (ô ẩn vẫn readOnly 1.350.000); không công tắc “Đơn của” (dòng chỉ đọc “Bên đặt” nếu máy chủ ép), không “+ Dịch vụ nhập tay”; ô “Giảm giá” readOnly, có dòng “${PARTNER_NOTE}” nằm gọn MỘT hàng, ô trỏ tới nó (aria-describedby)`, async () => {
    assert.ok(desk, "trang bước 1 chưa mở");
    await pickTd101(desk);
    await desk.waitFor(`(${ADULT_PRICE}).readOnly === true`, "ô đơn giá người lớn readOnly", 5000);
    const s = await formState(desk);
    kiemKhongSuaGia(s, "Đối tác 1040");
    kiemFormGon(s, "Đối tác 1040");
    assert.equal(s.congTac, false, "Đối tác KHÔNG có công tắc “Đơn của”");
    assert.equal(s.chiDoc, BEN_DAT ? `Bên đặt: ${BEN_DAT.ten}` : null, `dòng chỉ đọc “Bên đặt” theo đúng benDatCuaToi của máy chủ — ${JSON.stringify(s.chiDoc)}`);
    assert.equal(BEN_DAT, null, "tài khoản kiểu cũ: máy chủ không ép bên đặt (benDatCuaToi rỗng)");
    assert.deepEqual(s.daiVang, { hien: true, role: "status", trongNgay: true }, `ADR-0185: dải vàng «chưa được gán vai trò đối tác» hiện ở dòng Ngày khởi hành đầu thẻ Khách hàng — ${JSON.stringify(s.daiVang)}`);
    assert.equal(s.nhapTay, false, "Đối tác KHÔNG thấy “+ Dịch vụ nhập tay” (công tắc đang bật, Bán hàng thấy ở bước 4)");
    assert.equal(s.discountReadOnly, true, `ô giảm giá readOnly — ${JSON.stringify(s)}`);
    assert.equal(s.note?.visible, true, `có dòng “${PARTNER_NOTE}” đang hiện — ${JSON.stringify(s.note)}`);
    assert.equal(s.note.rows, 1, `dòng báo ở máy tính phải nằm gọn 1 hàng — ${JSON.stringify(s.note)}`);
    assert.ok(s.note.id && s.discountDescribedBy === s.note.id, `ô giảm giá trỏ tới dòng báo bằng aria-describedby — ${s.discountDescribedBy} / ${JSON.stringify(s.note)}`);
    assert.equal(s.catalogErrAnywhere, false, `không có “${CATALOG_ERR}”`);
    assert.match(s.subtotal ?? "", /2\.700\.000/, `tạm tính 2.700.000 — ${s.subtotal}`);
    assert.deepEqual(desk.consoleErrors, [], `lỗi console: ${desk.consoleErrors}`);
    await desk.shot(join(OUT, "anh", "doi-tac-form-may-tinh.png"));
    console.log(`    dòng tiền: ${JSON.stringify(s.dongChu)} · ô đơn giá (ẩn) ${JSON.stringify(s.adultPrice)} · Sửa giá ${JSON.stringify(s.suaGia)} · bên đặt ${JSON.stringify(s.chiDoc)} · giảm giá readOnly=${s.discountReadOnly} value="${s.discountValue}" · dòng báo: ${JSON.stringify(s.note)} · tạm tính ${s.subtotal}`);
    noteErrorLogs(desk, "Đối tác /order-form máy tính");
    desk.close();
  });

  const mob = await openAs(PARTNER, "/order-form", MOB);
  await step("2m", `Đối tác (điện thoại 390): chọn TD101, ${PAX} người lớn → dòng tiền chữ, KHÔNG “Sửa giá”, không ô đơn giá nào hiện (ô ẩn readOnly 1.350.000); ô “Giảm giá” readOnly + dòng “${PARTNER_NOTE}”; không có “${CATALOG_ERR}”; không tràn ngang`, async () => {
    await pickTd101(mob);
    await mob.waitFor(`(${ADULT_PRICE}).readOnly === true`, "ô đơn giá người lớn readOnly", 5000);
    const s = await formState(mob);
    kiemKhongSuaGia(s, "Đối tác 390");
    kiemFormGon(s, "Đối tác 390");
    assert.deepEqual(s.daiVang, { hien: true, role: "status", trongNgay: true }, `ADR-0185: dải vàng hiện ở điện thoại — ${JSON.stringify(s.daiVang)}`);
    assert.equal(s.nhapTay, false, "Đối tác KHÔNG thấy “+ Dịch vụ nhập tay”");
    assert.equal(s.discountReadOnly, true, `ô giảm giá readOnly — ${JSON.stringify(s)}`);
    assert.equal(s.note?.visible, true, `có dòng “${PARTNER_NOTE}” đang hiện — ${JSON.stringify(s.note)}`);
    assert.ok(s.note.rows <= 2, `dòng báo ở điện thoại tối đa 2 hàng — ${JSON.stringify(s.note)}`);
    assert.equal(s.catalogErrAnywhere, false, `không có “${CATALOG_ERR}”`);
    const overflow = await mob.ev("document.documentElement.scrollWidth - document.documentElement.clientWidth");
    assert.ok(overflow <= 1, `không tràn ngang ở 390px — lệch ${overflow}px`);
    assert.deepEqual(mob.consoleErrors, [], `lỗi console: ${mob.consoleErrors}`);
    await mob.shot(join(OUT, "anh", "doi-tac-form-dien-thoai.png"));
  });

  // 2b' (G-02, Đợt 1 sửa sau rà soát lần 2, 9/11/2026): «Gửi đơn» của Đối tác khi CHƯA chọn Đón / Không đón → đơn chưa lưu (vẫn ở /order-form, không gọi POST), dải đỏ nói dịch vụ nào thiếu,
  //     nhóm nút Đón / Không đón có aria-invalid và tiêu điểm. Các bước 2c và 3 sau đó bấm «Không đón» trước khi gửi.
  await step("2b2", "Đối tác (điện thoại 390): bỏ trống Đón / Không đón → Gửi đơn → vẫn ở /order-form, dải đỏ «chưa chọn Đón hay Không đón», nhóm nút viền lỗi và có tiêu điểm", async () => {
    await mob.ev(setInput("document.getElementById('customerName')", CUSTOMER));
    await mob.ev(setInput("document.getElementById('customerPhone')", "0903 555 777"));
    await mob.ev(setInput("document.getElementById('orderDate')", vnDate(3)));
    await sleep(200);
    await mob.ev("document.getElementById('save').click(); true");
    await mob.waitFor("document.getElementById('save-error') && !document.getElementById('save-error').hidden && document.getElementById('save-error').textContent.includes('chưa chọn Đón hay Không đón')", "dải đỏ thiếu Đón / Không đón", 10000);
    assert.equal(await mob.ev("location.pathname"), "/order-form", "vẫn ở form (chưa lưu)");
    assert.equal(await mob.ev("document.querySelector('.dd-chon-don')?.getAttribute('aria-invalid')"), "true", "nhóm nút Đón / Không đón có aria-invalid");
    assert.equal(await mob.ev("!!document.querySelector('.dd-chon-don')?.getAttribute('aria-describedby')"), true, "nhóm nút nối dòng lỗi");
    await mob.shot(join(OUT, "anh", "doi-tac-thieu-chon-don-dien-thoai.png"));
  });

  // 2c (Việc 9, nợ T6): máy chủ từ chối lưu (400 không chỉ ra ô) ⇒ form mở MỌI khối gập (`moMoiKhoiGap`). Khối "Sửa giá" của Đối tác không được mở theo: họ không có nút để đóng
  // (trước đây kẹt mở, ô đơn giá chỉ đọc lộ ra tới khi tải lại trang). Giả MỘT lần POST /api/orders trả 400 bằng thay fetch (thân lỗi đúng dạng máy chủ); bước 3 lưu thật sau đó.
  await step("2c", "Đối tác (điện thoại 390): Lưu bị máy chủ từ chối (400 giả một lần) → khung lỗi hiện, khối “Sửa giá” KHÔNG mở, không ô đơn giá nào hiện", async () => {
    await mob.ev(setInput("document.getElementById('customerName')", CUSTOMER));
    await mob.ev(setInput("document.getElementById('customerPhone')", "0903 555 777"));
    await mob.ev(setInput("document.getElementById('orderDate')", vnDate(3)));
    await sleep(200);
    await mob.ev("document.querySelector('[data-action=\"chon-khong-don\"]')?.click(); true"); // G-02: Gửi đơn đòi chọn Đón / Không đón
    await mob.ev(`(() => { const f = window.fetch; let mot = true; window.fetch = (u, o) => { if (mot && String(u).endsWith('/api/orders') && o?.method === 'POST') { mot = false;
      return Promise.resolve(new Response(JSON.stringify({ error: { code: 'invalid_input', message: 'Dữ liệu đơn chưa hợp lệ.' } }), { status: 400, headers: { 'content-type': 'application/json' } })); } return f(u, o); }; return true; })()`);
    await mob.ev("document.getElementById('save').click(); true");
    await mob.waitFor("!document.getElementById('save-error').hidden && document.getElementById('save-error').textContent.includes('Dữ liệu đơn chưa hợp lệ')", "khung lỗi 400 hiện", 10000);
    await sleep(300);
    const s = await formState(mob);
    assert.equal(s.khoiGiaMo, false, `khối “Sửa giá” của Đối tác KHÔNG mở sau 400 — ${JSON.stringify({ khoiGiaMo: s.khoiGiaMo, oGiaHien: s.oGiaHien, suaGia: s.suaGia })}`);
    kiemKhongSuaGia(s, "Đối tác 390 sau 400");
    assert.equal(await mob.ev("location.pathname"), "/order-form", "vẫn ở form (400 không lưu)");
  });

  await step("3", `Đối tác (điện thoại 390): điền tên/SĐT khách, chọn ngày, gõ ghi chú «${GHI_CHU_GON}», bấm Lưu → chuyển sang /order?id=…; đơn (API) tổng = ${PAX} × 1.350.000 = 2.700.000, giảm giá 0, đơn giá = giá danh mục, ghi chú dịch vụ đã lưu`, async () => {
    await mob.ev(setInput("document.getElementById('customerName')", CUSTOMER));
    await mob.ev(setInput("document.getElementById('customerPhone')", "0903 555 777"));
    await mob.ev(setInput("document.getElementById('orderDate')", vnDate(3)));
    await mob.ev(setInput(O_GHI_CHU_GON, GHI_CHU_GON));
    await mob.ev("document.querySelector('[data-action=\"chon-khong-don\"]')?.click(); true"); // G-02: Gửi đơn đòi chọn Đón / Không đón
    await sleep(200);
    await mob.ev("document.getElementById('save').click(); true");
    try {
      await mob.waitFor("location.pathname === '/order' && !!new URLSearchParams(location.search).get('id')", "chuyển tới /order?id=… sau khi lưu", 15000);
    } catch (e) {
      const err = await mob.ev("(document.getElementById('save-error')?.hidden ? '' : document.getElementById('save-error')?.textContent) ?? ''").catch(() => "?");
      const dialogs = await mob.ev("window.__dialogs").catch(() => "?");
      throw new Error(`${e.message}\n#save-error: ${err}\nhộp thoại: ${JSON.stringify(dialogs)}`);
    }
    const orderId = await mob.ev("new URLSearchParams(location.search).get('id')");
    await mob.waitFor("document.readyState === 'complete'", "trang đơn tải xong");
    await sleep(800);
    const r = await call(PARTNER, "GET", `/api/orders/${orderId}`);
    assert.equal(r.status, 200, `Đối tác đọc lại đơn của mình: ${r.status} ${JSON.stringify(r.json)}`);
    const o = r.json.order;
    assert.equal(o.customerName, CUSTOMER);
    assert.equal(o.subtotal, PAX * TD101_ADULT, `tạm tính — ${o.subtotal}`);
    assert.equal(o.discount, 0, `giảm giá — ${o.discount}`);
    assert.equal(o.total, PAX * TD101_ADULT, `tổng — ${o.total}`);
    assert.equal(o.services.length, 1);
    const items = o.services[0].items.map((i) => [i.paxCode, i.quantity, i.unitPrice, i.catalogPrice]);
    assert.deepEqual(items, [["adult", PAX, TD101_ADULT, TD101_ADULT]], `dòng tiền — ${JSON.stringify(items)}`);
    assert.equal(o.services[0].departDate, vnDate(3), "ngày đi đã lưu");
    assert.equal(o.services[0].note, GHI_CHU_GON, `ghi chú dịch vụ gõ ở dòng Ghi chú gọn đã lưu — ${JSON.stringify(o.services[0].note)}`);
    assert.deepEqual(await mob.ev("window.__dialogs"), [], "không bật hộp thoại confirm/alert nào");
    assert.deepEqual(mob.consoleErrors, [], `lỗi console: ${mob.consoleErrors}`);
    noteErrorLogs(mob, "Đối tác /order-form → /order điện thoại");
    console.log(`    đơn ${o.orderCode} (${o.status}): tạm tính ${o.subtotal}, giảm giá ${o.discount}, tổng ${o.total}, dòng ${JSON.stringify(items)}, ngày đi ${o.services[0].departDate}`);
  });

  // 3v (ADR-0185 Đ1): Đối tác kiểu cũ mở nháp vừa lưu ở bước 3, bấm «Gửi đơn» → máy chủ 409 `doi_tac_chua_co_vai_tro`; khung lỗi đầu trang (#error) hiện ĐÚNG câu máy chủ
  //     (ca 1) và KHÔNG có nút «Tải lại đơn» (mã nằm trong LOI_409_KHONG_CU — tải lại không gán được vai trò); đơn vẫn nháp. Mở TRANG MỚI, không bấm trên `mob`: bước 3
  //     đã gọi API bằng chính tài khoản này (`call` = một lần đăng nhập mới) mà mỗi tài khoản chỉ giữ MỘT phiên (từ 2026-10-01) — phiên của `mob` đã bị thay; bấm trên đó
  //     nhận 401 «Bị thay bởi máy khác» và bị đưa về trang đăng nhập (đã đo 8/11). Trạng thái đơn đọc thẳng CSDL tạm, không qua `call`, để không thay phiên của trang đang kiểm.
  const idNhap3 = await mob.ev("new URLSearchParams(location.search).get('id')").catch(() => null);
  mob.close();
  await step("3v", "Đối tác kiểu cũ (điện thoại 390): mở nháp vừa lưu, bấm «Gửi đơn» → khung lỗi hiện câu «chưa được gán vai trò đối tác», không nút «Tải lại đơn», đơn vẫn nháp", async () => {
    assert.ok(idNhap3, "bước 3 đã chuyển sang trang nháp (/order?id=…)");
    const p = await openAs(PARTNER, `/order?id=${encodeURIComponent(idNhap3)}`, MOB);
    const NUT = `document.querySelector('#actions [data-action="gui-don"]')`;
    await p.waitFor(`!!(${NUT}) && !(${NUT}).disabled`, "nút Gửi đơn hiện và bấm được", 15000);
    const truocBam = p.requests.length;
    await p.ev(`(${NUT}).click(); true`);
    try {
      await p.waitFor(`!document.getElementById('error').hidden && document.querySelector('#error .banner-title')?.textContent === ${JSON.stringify(CAU_GUI_DON_CA_1)}`, "khung lỗi hiện câu ca 1", 10000);
    } catch (e) {
      const thay = await p.ev(`(() => { const e = document.getElementById('error'); return { hidden: e?.hidden, title: e?.querySelector('.banner-title')?.textContent ?? null, href: location.href }; })()`);
      const yc = p.requests.slice(truocBam).map((r) => `${r.method} ${r.url.replace(/^https?:\/\/[^/]+/, "")}`);
      throw new Error(`${e.message} — khung lỗi đang có: ${JSON.stringify(thay)} — yêu cầu sau khi bấm: ${JSON.stringify(yc)}`);
    }
    const bao = await p.ev(`(() => { const e = document.getElementById('error'); return { cls: e.className, nut: [...e.querySelectorAll('button')].map((b) => b.textContent.trim()), hien: e.getClientRects().length > 0 }; })()`);
    assert.deepEqual(bao, { cls: "banner banner-danger", nut: [], hien: true }, `khung lỗi nguy hiểm, không nút nào (không «Tải lại đơn») — ${JSON.stringify(bao)}`);
    const trangThai = env.sql(`SELECT status FROM orders WHERE id = '${idNhap3}'`).map((x) => x.status);
    assert.deepEqual(trangThai, ["draft"], `đơn vẫn nháp — ${JSON.stringify(trangThai)}`);
    assert.deepEqual(await p.ev("window.__dialogs"), [], "không bật hộp thoại confirm/alert nào");
    assert.deepEqual(p.consoleErrors.filter((t) => !/409/.test(t)), [], `lỗi console (ngoài dòng 409 của chính lệnh bị chặn): ${p.consoleErrors}`);
    await p.shot(join(OUT, "anh", "doi-tac-chua-co-vai-tro-gui-don.png"));
    noteErrorLogs(p, "Đối tác kiểu cũ /order Gửi đơn");
    p.close();
  });

  // 3g (Task 1, §4.2): mở lại nháp CŨ — lập bằng API với giờ khởi hành 08:00, có mặt 07:30 tại «Cảng Vinpearl», ghi chú «Đón 7h sáng» (như nháp lập từ máy văn phòng, trước khi có form gọn).
  // Form gọn ẩn khối chuyến nhưng không được làm mất ba giá trị đó: sửa mỗi ghi chú rồi Lưu thay đổi → đơn mang ghi chú mới, giờ khởi hành, giờ có mặt, nơi có mặt còn NGUYÊN.
  await step("3g", "Đối tác (máy tính 1040): mở lại nháp cũ → dòng Ghi chú hiện chữ đã lưu, khối chuyến ẩn; sửa ghi chú + Lưu thay đổi → giờ khởi hành 08:00, có mặt 07:30 tại Cảng Vinpearl còn nguyên", async () => {
    const GHI_CHU_CU = "Đón 7h sáng";
    const GHI_CHU_MOI = "Đón 7h30 tại khách sạn";
    const tao = await call(PARTNER, "POST", "/api/orders", {
      customerName: "Khách Nháp Cũ", customerPhone: "0903 555 999", customerEmail: "", customerNote: "", discount: 0, depositAmount: 0, depositMethod: null, paymentNote: "",
      services: [{ kind: "catalog", pickupChoice: "KHONG_DON", catalogCode: "TD101", pax: { adult: 2, child: 0, senior: 0, infant: 0 }, catalogPriceSeen: { adult: TD101_ADULT }, departDate: vnDate(3), departTime: "08:00", pickupTime: "", pickupPlace: "", checkinDate: "", checkinTime: "07:30", checkinPlace: "Cảng Vinpearl", note: GHI_CHU_CU }],
    });
    assert.equal(tao.status, 201, `lập nháp cũ bằng API: ${tao.status} ${JSON.stringify(tao.json)}`);
    const id = tao.json.order.id;
    const p = await openAs(PARTNER, `/order-form?id=${encodeURIComponent(id)}`, DESK);
    await p.waitFor(`document.querySelectorAll('#services .svc').length === 1 && !!${O_GHI_CHU_GON}`, "thẻ dịch vụ của nháp cũ dựng xong, có dòng Ghi chú gọn", 15000);
    const s = await formState(p);
    assert.equal(s.tripKhoi?.hien, false, `khối “Thông tin chuyến” ẨN ở nháp cũ — ${JSON.stringify(s.tripKhoi)}`);
    assert.equal(s.ghiChuGon?.value, GHI_CHU_CU, `dòng Ghi chú hiện chữ đã lưu — ${JSON.stringify(s.ghiChuGon)}`);
    await p.ev(setInput(O_GHI_CHU_GON, GHI_CHU_MOI));
    await sleep(200);
    await p.ev("document.getElementById('save').click(); true");
    await p.waitFor("location.pathname === '/order' && !!new URLSearchParams(location.search).get('id')", "chuyển tới /order?id=… sau khi Lưu thay đổi", 15000);
    const r = await call(PARTNER, "GET", `/api/orders/${id}`);
    assert.equal(r.status, 200, `Đối tác đọc lại đơn của mình: ${r.status}`);
    const sv = r.json.order.services[0];
    assert.deepEqual([sv.note, sv.departTime, sv.checkinTime, sv.checkinPlace], [GHI_CHU_MOI, "08:00", "07:30", "Cảng Vinpearl"], `ghi chú mới, ba giá trị cũ còn nguyên — ${JSON.stringify([sv.note, sv.departTime, sv.checkinTime, sv.checkinPlace])}`);
    assert.deepEqual(p.consoleErrors, [], `lỗi console: ${p.consoleErrors}`);
    noteErrorLogs(p, "Đối tác mở lại nháp cũ /order-form?id=…");
    p.close();
  });

  if (AXE) {
    await step("5", "axe (Đối tác, /order-form máy tính, sau khi chọn TD101): 0 vi phạm critical/serious", async () => {
      const p = await openAs(PARTNER, "/order-form", DESK);
      await pickTd101(p);
      await p.ev(`${AXE}\n;true`);
      const v = await p.ev(`axe.run(document).then((r) => r.violations.map((x) => ({ id: x.id, impact: x.impact, nodes: x.nodes.length, help: x.help })))`);
      const bad = v.filter((x) => x.impact === "critical" || x.impact === "serious");
      assert.deepEqual(bad, [], `axe: ${JSON.stringify(bad)}`);
      p.close();
    });
  }

  // ==================================================================================================
  // 6–7) LỖI BÁO 30/9 (L1, L2, L3): trang đơn ĐÃ XÁC NHẬN của Đối tác / Thực tập — KHÔNG nút "Sửa thông tin chuyến" / "Đổi khách" (máy chủ đòi ô
  //      order.trip.edit = none → 403), KHÔNG khối "Người phụ trách" và KHÔNG lời gọi GET /api/dispatch/handlers (403 với họ — trước đây luôn hiện
  //      "Chưa tải được người phụ trách." + Thử lại); thanh tab điện thoại có "Đơn hàng" (trước: chỉ "Tạo đơn" + "Tôi"), bấm vào ra danh sách đơn của
  //      mình; thanh bên máy tính có mục "Đơn hàng" không huy hiệu, không gọi dashboard. Thực tập mở SAU CÙNG (kho cookie chung).
  // ==================================================================================================
  const donDaXacNhan = async (ai, ten) => {
    const r = await call(ai, "POST", "/api/orders", {
      customerName: ten, customerPhone: "0903 555 888", customerEmail: "", customerNote: "", discount: 0, depositAmount: 0, depositMethod: null, paymentNote: "",
      services: [{ kind: "catalog", pickupChoice: "DON", catalogCode: "TD101", pax: { adult: 2, child: 0, senior: 0, infant: 0 }, catalogPriceSeen: { adult: TD101_ADULT }, departDate: vnDate(3), departTime: "", pickupTime: "07:30", pickupPlace: "Khách sạn Biển Xanh", checkinDate: "", checkinTime: "", checkinPlace: "", note: "" }],
    });
    assert.equal(r.status, 201, `lập đơn: ${JSON.stringify(r.json)}`);
    // ADR-0135/0136: tài khoản giữ quyền Đối tác KHÔNG xác nhận bằng `/status` (409 partner_submit_required) mà bằng nút Gửi đơn = `/gui-don`. ADR-0185: tài khoản Đối tác
    // KIỂU CŨ của kịch bản Gửi đơn → 409 `doi_tac_chua_co_vai_tro` (khẳng định); đơn đã xác nhận của nó chỉ còn là dữ liệu trước ADR — dựng như `xacNhanDonCu` của
    // tests/e2e/lib.mjs: đổi tạm người lập sang Bán hàng, xác nhận qua route thật, trả người lập. Ý bước 6 là trang đơn ĐÃ xác nhận, không phải đường gửi.
    const id = r.json.order.id;
    let c;
    if (ai === PARTNER) {
      const g = await call(ai, "POST", `/api/orders/${id}/gui-don`);
      assert.deepEqual([g.status, g.json?.error?.code], [409, "doi_tac_chua_co_vai_tro"], `ADR-0185: Đối tác kiểu cũ Gửi đơn bị chặn: ${JSON.stringify(g.json)}`);
      env.sql(`UPDATE orders SET staff_id = (SELECT id FROM staff WHERE phone = '${ACCOUNTS.salesA.phone}') WHERE id = '${id}'`);
      try {
        c = await call(ACCOUNTS.salesA, "POST", `/api/orders/${id}/status`, { status: "confirmed" });
      } finally {
        env.sql(`UPDATE orders SET staff_id = (SELECT id FROM staff WHERE phone = '${partnerPhone}') WHERE id = '${id}'`);
      }
    } else c = await call(ai, "POST", `/api/orders/${id}/status`, { status: "confirmed" });
    assert.equal(c.status, 200, `xác nhận đơn: ${c.status} ${JSON.stringify(c.json)}`);
    // Đối chứng máy chủ: sửa chuyến / đổi khách của đơn này bị từ chối (403) — đúng lý do giao diện phải ẩn hai nút.
    const trip = await call(ai, "PUT", `/api/orders/${r.json.order.id}/booker`, { expectedUpdatedAt: "x" });
    assert.equal(trip.status, 403, `máy chủ từ chối đổi khách: ${trip.status}`);
    return r.json.order;
  };
  const trangDon = (p) =>
    p.ev(`(() => ({
      lock: document.querySelector('.lock-note')?.textContent ?? null,
      editTrip: !!document.querySelector('[data-action="edit-trip"]'),
      booker: !!document.querySelector('[data-action="change-booker"]'),
      handlerCard: !!document.querySelector('.handler-card'),
      handlerUnknown: document.body.textContent.includes('Chưa tải được người phụ trách'),
      btns: [...document.querySelectorAll('#actions .nut')].map((b) => b.textContent.trim()),
      tabs: [...document.querySelectorAll('#tabbar .tab')].map((a) => [a.querySelector(':scope > span:last-child').textContent.trim(), a.getAttribute('href'), a.getAttribute('aria-current')]),
      side: [...document.querySelectorAll('#sidebar .sidebar-item')].map((a) => [a.querySelector('.sidebar-item-label')?.textContent.trim(), a.querySelector('.sidebar-item-badge')?.textContent ?? null]),
    }))()`);
  // D5 (bản vẽ M3, ADR-0047 Phần B 2026-10-01): Đối tác, Thực tập (đơn mình lập) còn sửa được danh sách hành khách — câu khoá nói đúng điều đó, vẫn không hứa sửa chuyến.
  const LOCK_KHONG_SUA_CHUYEN = "Đơn đã xác nhận: dịch vụ và đơn giá đã khoá. Còn sửa được danh sách hành khách."; // phiếu kiểm A2 V-1
  // Thanh tab điện thoại nay có «Hỗ trợ» (đã có sẵn trên main trước đợt này; chốt cũ chỉ ba tab, kịch bản đỏ vì chốt cũ chứ không vì mã của đợt này).
  const TABS = [["Đơn hàng", "/orders", "page"], ["Tạo đơn", "/order-form", null], ["Hỗ trợ", "/feedback", null], ["Tôi", "/account", null]];
  const goiHandlers = (p) => p.requests.filter((r) => r.url.includes("/api/dispatch/handlers")).map((r) => r.url);
  const goiDashboard = (p) => p.requests.filter((r) => r.url.includes("/api/orders/dashboard") || r.url.includes("/api/orders/dem-nhap")).map((r) => r.url); // ADR-0102: huy hiệu nay qua /api/orders/dem-nhap
  const kiemTrangDon = async (p, nhan) => {
    await p.waitFor("document.querySelector('#order .huy-hieu')?.textContent === 'Đã xác nhận' && !!document.querySelector('#actions')", `${nhan}: đơn đã xác nhận hiện`, 15000);
    await sleep(600);
    const s = await trangDon(p);
    assert.equal(s.editTrip, false, `${nhan}: KHÔNG nút "Sửa thông tin chuyến" — ${JSON.stringify(s)}`);
    assert.equal(s.booker, false, `${nhan}: KHÔNG nút "Đổi khách" — ${JSON.stringify(s)}`);
    assert.ok(s.btns.includes("Huỷ đơn"), `${nhan}: vẫn có "Huỷ đơn" (order.modify own) — ${JSON.stringify(s.btns)}`);
    assert.equal(s.lock, LOCK_KHONG_SUA_CHUYEN, `${nhan}: câu khoá không hứa "sửa được thông tin chuyến" — ${JSON.stringify(s.lock)}`);
    assert.equal(s.handlerCard, false, `${nhan}: KHÔNG khối "Người phụ trách" — ${JSON.stringify(s)}`);
    assert.equal(s.handlerUnknown, false, `${nhan}: KHÔNG chữ "Chưa tải được người phụ trách"`);
    assert.deepEqual(goiHandlers(p), [], `${nhan}: KHÔNG gọi /api/dispatch/handlers`);
    assert.deepEqual(p.consoleErrors, [], `${nhan}: lỗi console: ${p.consoleErrors}`);
    return s;
  };

  const donDT = await donDaXacNhan(PARTNER, "Khách Đối Tác Đã Xác Nhận");
  await step("6", "L1–L3 Đối tác: trang đơn đã xác nhận (390 + 1040) không nút sửa chuyến / đổi khách, không khối người phụ trách, không gọi handlers; tab điện thoại Đơn hàng · Tạo đơn · Tôi → bấm Đơn hàng ra danh sách đơn của mình; thanh bên máy tính có Đơn hàng không huy hiệu", async () => {
    const d = await openAs(PARTNER, `/order?id=${donDT.id}`, DESK);
    const sd = await kiemTrangDon(d, "Đối tác 1040");
    const donHang = sd.side.find(([t]) => t === "Đơn hàng");
    assert.ok(donHang, `thanh bên có mục "Đơn hàng" — ${JSON.stringify(sd.side)}`);
    assert.equal(donHang[1], null, `mục "Đơn hàng" của Đối tác không huy hiệu — ${JSON.stringify(donHang)}`);
    assert.deepEqual(goiDashboard(d), [], "không gọi /api/orders/dashboard hay /api/orders/dem-nhap (huy hiệu văn phòng)");
    noteErrorLogs(d, "Đối tác /order máy tính");
    await d.shot(join(OUT, "anh", "doi-tac-don-da-xac-nhan-may-tinh.png"));
    d.close();

    const m = await openAs(PARTNER, `/order?id=${donDT.id}`, MOB);
    const sm = await kiemTrangDon(m, "Đối tác 390");
    assert.deepEqual(sm.tabs, TABS, `thanh tab điện thoại — ${JSON.stringify(sm.tabs)}`);
    noteErrorLogs(m, "Đối tác /order điện thoại");
    await m.shot(join(OUT, "anh", "doi-tac-don-da-xac-nhan-dien-thoai.png"));
    await m.ev("document.querySelector('#tabbar a[href=\"/orders\"]').click(); true");
    await m.waitFor("location.pathname === '/orders' && document.querySelectorAll('#list .order-row').length > 0", "bấm tab Đơn hàng → danh sách đơn", 15000);
    await sleep(600);
    const ds = await m.ev("[...document.querySelectorAll('#list .order-row')].map((a) => a.textContent)");
    assert.ok(ds.some((t) => t.includes("Khách Đối Tác Đã Xác Nhận")), `danh sách có đơn của mình — ${JSON.stringify(ds)}`);
    assert.ok(!ds.some((t) => t.includes("HDV:") || t.includes("Chờ nhận")), `thẻ đơn không có dòng người phụ trách — ${JSON.stringify(ds)}`);
    assert.deepEqual(goiHandlers(m), [], "danh sách: KHÔNG gọi /api/dispatch/handlers");
    assert.equal(await m.ev("document.querySelector('#tabbar a[href=\"/orders\"]').getAttribute('aria-current')"), "page", "tab Đơn hàng sáng ở /orders");
    assert.deepEqual(m.consoleErrors, [], `lỗi console: ${m.consoleErrors}`);
    noteErrorLogs(m, "Đối tác /orders điện thoại");
    await m.shot(join(OUT, "anh", "doi-tac-danh-sach-don-dien-thoai.png"));
    m.close();
  });

  const INTERN = { name: "Thực Tập Lập Đơn", phone: "0900000272", pin: "246872", permissions: ["INTERN"] };
  {
    const { insertStaffSql } = await import(pathToFileURL(join(process.cwd(), "scripts", "staff-lib.mjs")).href);
    for (const stmt of (await insertStaffSql(INTERN)).split("\n")) env.sql(stmt);
  }
  const donTT = await donDaXacNhan(INTERN, "Khách Thực Tập Đã Xác Nhận");
  await step("7", "L1–L3 Thực tập (390): trang đơn đã xác nhận không nút sửa chuyến / đổi khách, không khối người phụ trách, không gọi handlers; tab Đơn hàng · Tạo đơn · Tôi", async () => {
    const m = await openAs(INTERN, `/order?id=${donTT.id}`, MOB);
    const sm = await kiemTrangDon(m, "Thực tập 390");
    assert.deepEqual(sm.tabs, TABS, `thanh tab điện thoại — ${JSON.stringify(sm.tabs)}`);
    noteErrorLogs(m, "Thực tập /order điện thoại");
    await m.shot(join(OUT, "anh", "thuc-tap-don-da-xac-nhan-dien-thoai.png"));
    m.close();
  });

  // ==================================================================================================
  // 8–10) THỰC TẬP (ADR-0100, vòng sửa sau nghiệm thu 12/10): khẳng định BẰNG TRÌNH DUYỆT rằng ô đơn giá và ô "Giảm giá" bị khoá (readOnly) và dòng báo đúng chữ —
  //       Thực tập đứng một mình (1040 + 390), rồi Thực tập + Bán hàng (`chiGiaDanhMuc` = có quyền Thực tập là áp, kể cả kèm quyền nội bộ). Mở theo thứ tự
  //       Thực tập → Thực tập + Bán hàng (kho cookie chung: trang của tài khoản nào phải mở sau cùng; mỗi bước đóng trang trước khi tới bước kế).
  // ==================================================================================================
  /** Chọn TD101, 2 người lớn → khẳng định hai ô khoá + dòng báo Thực tập; `rowsMax`: số hàng tối đa của dòng báo (máy tính 1, điện thoại 2). */
  const kiemKhoaThucTap = async (p, nhan, rowsMax) => {
    await pickTd101(p);
    await p.waitFor(`(${ADULT_PRICE}).readOnly === true`, `${nhan}: ô đơn giá người lớn readOnly`, 5000);
    const s = await formState(p, INTERN_NOTE);
    kiemKhongSuaGia(s, nhan);
    assert.equal(s.discountReadOnly, true, `${nhan}: ô “Giảm giá” readOnly — ${JSON.stringify(s)}`);
    assert.equal(s.note?.visible, true, `${nhan}: có dòng “${INTERN_NOTE}” đang hiện — ${JSON.stringify(s.note)}`);
    assert.ok(s.note.rows >= 1 && s.note.rows <= rowsMax, `${nhan}: dòng báo tối đa ${rowsMax} hàng — ${JSON.stringify(s.note)}`);
    assert.ok(s.note.id && s.discountDescribedBy === s.note.id, `${nhan}: ô giảm giá trỏ tới dòng báo bằng aria-describedby — ${s.discountDescribedBy} / ${JSON.stringify(s.note)}`);
    assert.equal(s.partnerNoteAnywhere, false, `${nhan}: KHÔNG có câu của Đối tác “${PARTNER_NOTE}” (Thực tập không phải «tạm») — ${JSON.stringify(s)}`);
    assert.equal(s.daiVang, null, `${nhan}: KHÔNG có dải vàng của Đối tác chưa có vai trò — ${JSON.stringify(s.daiVang)}`);
    assert.equal(s.catalogErrAnywhere, false, `${nhan}: không có “${CATALOG_ERR}”`);
    assert.match(s.subtotal ?? "", /2\.700\.000/, `${nhan}: tạm tính 2.700.000 — ${s.subtotal}`);
    assert.deepEqual(p.consoleErrors, [], `${nhan}: lỗi console: ${p.consoleErrors}`);
    noteErrorLogs(p, nhan);
    console.log(`    ${nhan}: dòng tiền ${JSON.stringify(s.dongChu)} · ô đơn giá (ẩn) ${JSON.stringify(s.adultPrice)} · Sửa giá ${JSON.stringify(s.suaGia)} · giảm giá readOnly=${s.discountReadOnly} value="${s.discountValue}" · dòng báo ${JSON.stringify(s.note)} · tạm tính ${s.subtotal}`);
    return s;
  };

  await step("8", `Thực tập đứng một mình (máy tính 1040): chọn TD101, ${PAX} người lớn → ô đơn giá readOnly (1.350.000), ô “Giảm giá” readOnly, dòng “${INTERN_NOTE}” gọn một hàng, ô trỏ tới nó`, async () => {
    const p = await openAs(INTERN, "/order-form", DESK);
    await kiemKhoaThucTap(p, "Thực tập 1040", 1);
    await p.shot(join(OUT, "anh", "thuc-tap-form-may-tinh.png"));
    p.close();
  });

  await step("8m", `Thực tập đứng một mình (điện thoại 390): cùng khẳng định — hai ô readOnly, dòng “${INTERN_NOTE}” tối đa 2 hàng; không tràn ngang`, async () => {
    const p = await openAs(INTERN, "/order-form", MOB);
    await kiemKhoaThucTap(p, "Thực tập 390", 2);
    const overflow = await p.ev("document.documentElement.scrollWidth - document.documentElement.clientWidth");
    assert.ok(overflow <= 1, `không tràn ngang ở 390px — lệch ${overflow}px`);
    await p.shot(join(OUT, "anh", "thuc-tap-form-dien-thoai.png"));
    p.close();
  });

  // Thực tập + Bán hàng: gieo thẳng hai quyền (như tài khoản Thực tập ở trên). Nếu CSDL từ chối tổ hợp này thì dừng và báo — đừng chữa mã.
  const INTERN_SALES = { name: "Thực Tập Kiêm Bán Hàng", phone: "0900000273", pin: "246873", permissions: ["INTERN", "SALES"] };
  {
    const { insertStaffSql } = await import(pathToFileURL(join(process.cwd(), "scripts", "staff-lib.mjs")).href);
    for (const stmt of (await insertStaffSql(INTERN_SALES)).split("\n")) env.sql(stmt);
  }
  await step("9", `Thực tập + Bán hàng (máy tính 1040): cùng khẳng định — ô đơn giá readOnly, ô “Giảm giá” readOnly, dòng “${INTERN_NOTE}” (có quyền Thực tập là bị áp, kể cả kèm Bán hàng; câu của Thực tập vì không có quyền Đối tác)`, async () => {
    const p = await openAs(INTERN_SALES, "/order-form", DESK);
    await kiemKhoaThucTap(p, "Thực tập + Bán hàng 1040", 1);
    await p.shot(join(OUT, "anh", "thuc-tap-ban-hang-form-may-tinh.png"));
    p.close();
  });

  if (AXE) {
    await step("10", "axe (Thực tập + Bán hàng, /order-form máy tính, sau khi chọn TD101): 0 vi phạm critical/serious", async () => {
      const p = await openAs(INTERN_SALES, "/order-form", DESK);
      await pickTd101(p);
      await p.ev(`${AXE}\n;true`);
      const v = await p.ev(`axe.run(document).then((r) => r.violations.map((x) => ({ id: x.id, impact: x.impact, nodes: x.nodes.length, help: x.help })))`);
      const bad = v.filter((x) => x.impact === "critical" || x.impact === "serious");
      assert.deepEqual(bad, [], `axe: ${JSON.stringify(bad)}`);
      p.close();
    });
  }

  // 11 (ADR-0185 Đ2, kế hoạch K9): màn Quản lý tài khoản — Toàn quyền mở hộp «Sửa» của tài khoản Đối tác KIỂU CŨ: dải «chưa gán vai trò, đang dùng quyền cũ: Đối tác»;
  //     khối «Quyền cũ» KHÔNG có ô Đối tác, Tài xế đối tác (đường quyền cũ không cấp quyền bên ngoài, máy chủ cũng chặn) nhưng còn ô quyền nội bộ; đổi tên rồi Lưu chỉ gửi
  //     PATCH tên, quyền Đối tác còn nguyên (Review Focus 3). Mở SAU CÙNG (kho cookie chung; bước cuối nên đổi tên tài khoản không ảnh hưởng bước nào).
  await step("11", "Toàn quyền (máy tính 1040): Quản lý tài khoản › Sửa tài khoản Đối tác kiểu cũ — khối «Quyền cũ» không có ô Đối tác, Tài xế đối tác; đổi tên rồi Lưu không gửi lệnh đổi quyền, quyền Đối tác còn nguyên", async () => {
    const p = await openAs(ACCOUNTS.chu, "/staff", DESK);
    const HANG = `[...document.querySelectorAll('tr')].find((tr) => (tr.querySelector('td')?.textContent ?? '').startsWith(${JSON.stringify(PARTNER.name)}))`;
    await p.waitFor(`!!(${HANG})`, "hàng của tài khoản Đối tác kiểu cũ hiện", 15000);
    await p.ev(`[...(${HANG}).querySelectorAll('button')].find((b) => b.textContent.trim() === 'Sửa').click(); true`);
    // Hộp Sửa có HAI khối gập: «Chỉnh riêng cho người này» của bảng chọn vai trò (web/role-picker.ts — đứng TRƯỚC) và «Quyền cũ» (web/staff.ts). Tìm theo tiêu đề.
    const KHOI = `[...document.querySelectorAll('#edit details')].filter((d) => d.querySelector(':scope > summary')?.textContent === 'Quyền cũ (chỉ dùng khi chưa gán vai trò)')`;
    await p.waitFor(`!document.getElementById('edit').hidden && (${KHOI}).length === 1`, "hộp Sửa có đúng một khối Quyền cũ", 10000);
    await p.ev(`(${KHOI})[0].open = true; true`);
    const s = await p.ev(`(() => {
      const e = document.getElementById('edit');
      const d = (${KHOI})[0];
      return {
        dai: [...e.querySelectorAll('p.alert.warn')].map((x) => x.textContent),
        oQuyen: [...d.querySelectorAll('label.check')].map((l) => l.textContent.trim()),
      };
    })()`);
    assert.ok(s.dai.some((t) => t.includes("đang dùng quyền cũ: Đối tác.")), `dải «chưa gán vai trò, đang dùng quyền cũ: Đối tác» — ${JSON.stringify(s.dai)}`);
    assert.ok(s.oQuyen.includes("Bán hàng"), `khối Quyền cũ còn ô quyền nội bộ — ${JSON.stringify(s.oQuyen)}`);
    for (const cam of ["Đối tác", "Tài xế đối tác"]) assert.ok(!s.oQuyen.includes(cam), `KHÔNG có ô «${cam}» — ${JSON.stringify(s.oQuyen)}`);
    await p.shot(join(OUT, "anh", "quan-ly-tai-khoan-quyen-cu.png"));
    // Review Focus 3 (K9): ô Đối tác không vẽ nhưng vẫn giữ trạng thái — đổi TÊN rồi Lưu chỉ gửi PATCH tên, KHÔNG gửi PUT …/permissions (gửi thì máy chủ 400, hoặc
    // tệ hơn làm rơi quyền Đối tác của tài khoản kiểu cũ); quyền đang mở sau khi lưu vẫn đúng một dòng Đối tác.
    const truoc = p.requests.length;
    await p.ev(setInput("document.querySelector('#edit input')", `${PARTNER.name} Sửa Tên`));
    await p.ev("[...document.querySelectorAll('#edit .actions button')].find((b) => b.textContent.trim() === 'Lưu').click(); true");
    await p.waitFor("document.getElementById('edit').hidden", "Lưu xong, hộp đóng", 10000);
    const guiDi = p.requests.slice(truoc).filter((r) => r.url.includes("/api/staff/")).map((r) => `${r.method} ${new URL(r.url).pathname.replace(/[0-9a-f-]{36}/g, ":id")}`);
    assert.deepEqual(guiDi.filter((x) => !x.startsWith("GET ")), ["PATCH /api/staff/:id"], `chỉ PATCH đổi tên, không PUT quyền — ${JSON.stringify(guiDi)}`);
    const quyen = env.sql(`SELECT p.permission_type_code AS ma FROM stf_permission p JOIN staff s ON s.id = p.staff_id WHERE s.phone = '${partnerPhone}' AND p.valid_to_at IS NULL`).map((x) => x.ma);
    assert.deepEqual(quyen, ["PARTNER"], `quyền Đối tác còn nguyên sau khi đổi tên — ${JSON.stringify(quyen)}`);
    assert.deepEqual(p.consoleErrors, [], `lỗi console: ${p.consoleErrors}`);
    noteErrorLogs(p, "Toàn quyền /staff");
    p.close();
  });
} finally {
  for (const p of pages) try { p.close(); } catch { /* đã đóng */ }
  await env.stop();
}
if (anomalies.length) console.log(`Điều bất thường (không làm hỏng bước nào):\n  - ${anomalies.join("\n  - ")}`);
console.log(`${passed} bước ✓, ${failures} bước ✗${AXE ? "" : " — CHƯA CHẠY AXE (thiếu AXE_JS)"}`);
if (failures) {
  console.log("ĐỐI TÁC LẬP ĐƠN SMOKE HỎNG");
  process.exit(1);
}
console.log("ĐỐI TÁC LẬP ĐƠN SMOKE OK");
