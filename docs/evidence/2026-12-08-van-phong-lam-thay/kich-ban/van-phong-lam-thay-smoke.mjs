import "./dat-out.mjs"; // đặt OUT TRƯỚC khi các thư viện gốc đọc biến (thứ tự nạp của ESM theo thứ tự import)
// Kịch bản Chrome + axe — VĂN PHÒNG LÀM THAY ĐỐI TÁC (ADR-0246, bản 2 lát E, 8/12/2026). Khuôn: docs/evidence/2026-11-25-khung-goc-dot-c/kich-ban/khoan-nop-smoke.mjs.
// Hai khổ 390 rồi 1280. D1 local tạm; tên, SĐT, số tài khoản là GIẢ. Đơn mẫu: TD101 2 người lớn × 1.350.000 = 2.700.000, mức hoa hồng riêng 10% của hồ sơ bên đặt ⇒ giá đại lý 2.430.000.
//   1. Bán hàng mở trang đơn (bên đặt cá nhân CHƯA có tài khoản, đơn đã xác nhận) ⇒ có nút «Thanh toán đơn này cho công ty Tour Đảo».
//   2. Mở phiếu ⇒ có QR; nút «Ghi đối tác đã chuyển tiền»; biểu mẫu có số còn phải nộp 2.430.000 ₫, «Khách đã trả đối tác 2.700.000 ₫», ô ảnh biên lai, ô gõ 16px.
//   3. Chọn PNG, gửi ⇒ phiếu mở lại có khoản «Chờ Kế toán xác nhận».
//   4. Kế toán (mở SAU CÙNG — các trang chung kho cookie): thẻ Thanh toán không có nút «Bên kia đã nhận» cho lời khai ghi kèm (sửa sau kiểm); mở phiếu ⇒ dòng «Khách đã trả đối tác 2.700.000 ₫» ngay trên «Xác nhận đã nhận».
//   5. Kế toán xác nhận (mã giao dịch + số thực chuyển) ⇒ «Kế toán đã xác nhận», Công nợ còn lại 0.
// Chạy từ GỐC repo, sau `npm run build:web`:
//   AXE_JS="$PWD/node_modules/axe-core/axe.min.js" CHROME_BIN=docs/evidence/2026-09-20-a2/kich-ban/chrome-wrap.sh node docs/evidence/2026-12-08-van-phong-lam-thay/kich-ban/van-phong-lam-thay-smoke.mjs
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { deflateSync } from "node:zlib";
import { randomUUID } from "node:crypto";
import { CHU, MOB, OUT, assert, axe, axeNote, boDem, dungMoiTruong, noCode, noOverflowX, sleep, vnDate } from "../../2026-09-29-adr-0049/kich-ban/dp-lib.mjs";

const BH = { name: "Bán Hàng Làm Thay", phone: "0900000771", pin: "246771", permissions: ["SALES"] };
const KT = { name: "Kế Toán Làm Thay", phone: "0900000772", pin: "246772", permissions: ["ACCOUNTING"] };
const RONG = { width: 1280, height: 860, mobile: false };
const { env, call } = await dungMoiTruong([CHU, BH, KT]);
const b = boDem("VAN PHONG LAM THAY");
const ANH = join(OUT, "anh");
mkdirSync(ANH, { recursive: true });
const dung = (r, ma, viec) => assert.equal(r.status, ma, `${viec}: ${r.status} ${r.text}`);

function pngThat() {
  const crc = (buf) => { let c = ~0; for (const x of buf) { c ^= x; for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1; } return ~c >>> 0; };
  const khoi = (loai, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(loai), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([len, td, c]); };
  const w = 40, h = 20;
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  const raw = Buffer.alloc((w * 3 + 1) * h, 0x88); for (let y = 0; y < h; y++) raw[y * (w * 3 + 1)] = 0;
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), khoi("IHDR", ihdr), khoi("IDAT", deflateSync(raw)), khoi("IEND", Buffer.alloc(0))]);
}
const TEP_ANH = join(mkdtempSync(join(tmpdir(), "lam-thay-")), "bien-lai.png");
writeFileSync(TEP_ANH, pngThat());

const chup = async (p, ten, khung) => {
  await sleep(400);
  const cao = await p.ev("Math.ceil(document.documentElement.scrollHeight)");
  const dat = (h) => p.send("Emulation.setDeviceMetricsOverride", { width: khung.width, height: h, deviceScaleFactor: khung.mobile ? 2 : 1, mobile: khung.mobile });
  await dat(Math.max(khung.height, cao));
  await sleep(350);
  const r = await p.send("Page.captureScreenshot", { format: "png" });
  writeFileSync(join(ANH, `${ten}.png`), Buffer.from(r.result.data, "base64"));
  await dat(khung.height);
  await sleep(200);
};
const nut = (p, chu) => p.ev(`[...document.querySelectorAll('button')].some((x) => x.getClientRects().length > 0 && x.innerText.trim() === ${JSON.stringify(chu)})`);
const bam = (p, chu) => p.ev(`(() => { const x = [...document.querySelectorAll('button')].find((e) => e.getClientRects().length > 0 && e.innerText.trim() === ${JSON.stringify(chu)}); if (!x) return false; x.click(); return true; })()`);
const chuTrang = (p) => p.ev(`document.body.innerText.replace(/\\s+/g, ' ')`);
// ADR-0295 Đ-D1 (27/12/2026): Bán hàng làm thay thấy «Quét QR thanh toán» khi đơn còn nợ; tài khoản CHỈ giữ quyền Kế toán thấy «Phiếu công nợ». Tên cũ «Thanh toán đơn này cho công ty Tour Đảo» đã bỏ.
const NUT_PHIEU = "Quét QR thanh toán";
const NUT_PHIEU_KT = "Phiếu công nợ";
// ADR-0295 Đ-D2: bảng dịch vụ và các số cộng trừ nằm trong mục gập «Xem chi tiết công nợ» — ĐÓNG sẵn khi phiếu có mã QR, MỞ sẵn khi không có mã. Trả "<aria-expanded>|<thân có hiện>|<tên hộp>".
const mucGap = (p) => p.ev(`(() => { const n = document.querySelector('.sheet [aria-controls][aria-expanded]'); const k = document.querySelector('.sheet [data-khoi="phieu-chi-tiet"]'); return (n ? n.getAttribute('aria-expanded') + '/' + n.innerText.trim() : 'không có nút gập') + '|' + (!!k && k.getClientRects().length > 0) + '|' + (document.querySelector('.sheet .sheet-title')?.textContent ?? '').trim(); })()`);

// Gieo: tài khoản nhận tiền công ty, dịch vụ không cần xác nhận, hồ sơ bên đặt cá nhân KHÔNG tài khoản (vai Đại lý du lịch) với mức hoa hồng riêng 10%.
const ct = env.sql("SELECT party_id FROM v_pty_owner_company LIMIT 1")[0]?.party_id;
dung(await call(CHU, "PUT", `/api/parties/${ct}/tai-khoan-nhan-tien`, { maNganHang: "VCB", soTaiKhoan: "0011001234567", chuTaiKhoan: "CONG TY TNHH TOUR DAO", truocDo: null }), 200, "cài tài khoản nhận tiền");
dung(await call(CHU, "POST", "/api/cai-dat/xac-nhan-don", { pham: "SERVICE", ma: "TD101", canXacNhan: false }), 200, "tắt cờ cần xác nhận");
const BEN = `pty-${randomUUID()}`;
const AT = "2026-01-01T00:00:00.000Z";
env.sql(`INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES ('${BEN}', 'PERSON', 'Lan', 1, '${AT}', '${AT}')`);
env.sql(`INSERT INTO pty_person (party_id, given_name, created_at, updated_at) VALUES ('${BEN}', 'Lan', '${AT}', '${AT}')`);
env.sql(`INSERT INTO pty_party_role (id, party_id, role_type_code, valid_from_date, created_at, updated_at) VALUES ('${randomUUID()}', '${BEN}', 'TRAVEL_AGENCY', '2026-01-01', '${AT}', '${AT}')`);
dung(await call(CHU, "POST", "/api/pricing/hoa-hong", { doiTuong: { loai: "DOI_TAC", partyId: BEN }, phamVi: "ALL", kieu: "RATE", tyLeBp: 1000, tuNgay: vnDate(0) }), 201, "mức riêng 10%");
const KHACH_TRA = "2.700.000";
const GIA_DAI_LY = "2.430.000";
const dichVu = [{ kind: "catalog", catalogCode: "TD101", pickupChoice: "KHONG_DON", pax: { adult: 2, child: 0, senior: 0, infant: 0 }, catalogPriceSeen: { adult: 1350000 }, departDate: vnDate(3), legs: [] }];
const soNop = (id) => env.sql(`SELECT count(*) AS n FROM bil_agent_remittance WHERE order_id = '${id}'`)[0].n;

// Mỗi khổ một đơn, lập + xác nhận TRƯỚC khi mở trình duyệt (đăng nhập trình duyệt bằng tài khoản Bán hàng đá phiên của lời gọi API — luật một máy).
const DON = {};
for (const hau of ["390", "1280"]) {
  const r = await call(BH, "POST", "/api/orders", { customerName: "Khách Thử Làm Thay", customerPhone: "0903261004", customerEmail: "", customerNote: "", discount: 0, paymentNote: "", paymentTerm: "PREPAID", bookerPartyId: BEN, services: dichVu, passengers: [] });
  dung(r, 201, "lập đơn");
  DON[hau] = r.json.order;
  dung(await call(BH, "POST", `/api/orders/${DON[hau].id}/status`, { status: "confirmed" }), 200, "xác nhận đơn");
}

const buoc = async (khung, hau) => {
  const don = DON[hau];
  let p = await env.as(BH, `/order?id=${don.id}`, khung);
  await p.waitFor(`[...document.querySelectorAll('button')].some((x) => x.innerText.trim() === ${JSON.stringify(NUT_PHIEU)})`, "thẻ Thanh toán nạp xong");
  await b.step(`${hau}-1`, `${hau}: Bán hàng — trang đơn của bên đặt chưa có tài khoản có nút «${NUT_PHIEU}»; không mã thô${axeNote()}`, async () => {
    assert.equal(await nut(p, NUT_PHIEU), true);
    assert.equal(await p.ev(noCode), "");
    assert.equal(await p.ev(noOverflowX), true);
    await chup(p, `01-trang-don-ban-hang-${hau}`, khung);
    await axe(p, `trang đơn Bán hàng ${hau}`);
  });
  await b.step(`${hau}-2`, `${hau}: phiếu có QR và nút «Ghi đối tác đã chuyển tiền»; biểu mẫu có số còn phải nộp ${GIA_DAI_LY} ₫, «Khách đã trả đối tác ${KHACH_TRA} ₫», ô ảnh biên lai, ô gõ 16px${axeNote()}`, async () => {
    assert.equal(await bam(p, NUT_PHIEU), true);
    await p.waitFor(`!!document.querySelector('[data-action="ghi-thay"]')`, "nút Ghi đối tác đã chuyển tiền");
    assert.equal(await p.ev(`!!document.querySelector('[data-khoi="phieu-cong-no"] canvas.qr-anh:not([hidden])')`), true, "phiếu có QR");
    // ADR-0295 Đ-D2: có mã ⇒ hộp tên «Quét QR thanh toán», «Số cần chuyển» một lần, mục gập đóng sẵn; mở ra thì hai số đúng giá đại lý. Đóng lại trước khi chụp.
    assert.equal(await mucGap(p), "false/Xem chi tiết công nợ|false|Quét QR thanh toán");
    assert.deepEqual(await p.ev(`[...document.querySelectorAll('.sheet [data-so="can-chuyen"]')].map((x) => x.innerText.replace(/\\s+/g, ' ').trim())`), [`Số cần chuyển: ${GIA_DAI_LY} ₫`]);
    await p.ev(`document.querySelector('.sheet [aria-controls][aria-expanded="false"]').click(), true`);
    assert.equal(await mucGap(p), "true/Xem chi tiết công nợ|true|Quét QR thanh toán");
    assert.equal(await p.ev(`document.querySelector('.sheet [data-so="tong"]').innerText.replace(/\\s+/g, ' ').trim()`), `Tổng công nợ: ${GIA_DAI_LY} ₫`);
    assert.equal(await p.ev(`document.querySelector('.sheet [data-so="con-lai"]').innerText.replace(/\\s+/g, ' ').trim()`), `Công nợ còn lại: ${GIA_DAI_LY} ₫`);
    await p.ev(`document.querySelector('.sheet [aria-controls][aria-expanded="true"]').click(), true`);
    await chup(p, `02a-phieu-co-qr-${hau}`, khung);
    await p.ev(`document.querySelector('[data-action="ghi-thay"]').click(), true`);
    await p.waitFor(`!!document.querySelector('[data-khoi="form-nop"]')`, "biểu mẫu ghi thay");
    const t = await chuTrang(p);
    assert.match(t, new RegExp(`còn phải nộp ${GIA_DAI_LY.replace(/\./g, "\\.")}`));
    assert.match(t, new RegExp(`Khách đã trả đối tác ${KHACH_TRA.replace(/\./g, "\\.")}`));
    assert.doesNotMatch(t, /Khách đã trả bạn/);
    assert.equal(await nut(p, "Ghi đối tác đã chuyển tiền"), true);
    assert.equal(await p.ev(`!!document.querySelector('#nop-bien-lai')`), true);
    assert.equal(await p.ev(`getComputedStyle(document.querySelector('#nop-so-tien')).fontSize`), "16px", "ô gõ 16px");
    assert.equal(await p.ev(noOverflowX), true);
    await chup(p, `02b-form-ghi-thay-${hau}`, khung);
    await axe(p, `biểu mẫu ghi thay ${hau}`);
  });
  await b.step(`${hau}-3`, `${hau}: chọn PNG, gửi ⇒ phiếu mở lại có khoản «Chờ Kế toán xác nhận»; không còn nút ghi thay${axeNote()}`, async () => {
    const doc = await p.send("DOM.getDocument", { depth: -1 });
    const q = await p.send("DOM.querySelector", { nodeId: doc.result.root.nodeId, selector: "#nop-bien-lai" });
    await p.send("DOM.setFileInputFiles", { nodeId: q.result.nodeId, files: [TEP_ANH] });
    await p.ev(`document.querySelector('[data-action="ghi-thay-gui"]').click(), true`);
    await p.waitFor(`!!document.querySelector('[data-khoan-nop][data-trang-thai="PENDING"]')`, "phiếu mở lại có khoản chờ", 15000);
    assert.equal(soNop(don.id), 1);
    const t = await chuTrang(p);
    assert.match(t, /Chờ Kế toán xác nhận/);
    assert.equal(await nut(p, "Ghi đối tác đã chuyển tiền"), false, "không ghi thêm khi đang có khoản chờ");
    assert.equal(await p.ev(noOverflowX), true);
    await chup(p, `03-cho-ke-toan-${hau}`, khung);
    await axe(p, `phiếu có khoản chờ ${hau}`);
  });
  p.close();
  p = await env.as(KT, `/order?id=${don.id}`, khung);
  await p.waitFor(`[...document.querySelectorAll('button')].some((x) => x.innerText.trim() === ${JSON.stringify(NUT_PHIEU_KT)})`, "đơn của Kế toán nạp xong");
  await b.step(`${hau}-4`, `${hau}: Kế toán — thẻ Thanh toán KHÔNG có nút «Bên kia đã nhận» cho lời khai ghi kèm khoản nộp đang chờ (sửa sau kiểm); mở phiếu ⇒ dòng «Khách đã trả đối tác ${KHACH_TRA} ₫» ngay trên «Xác nhận đã nhận»${axeNote()}`, async () => {
    // Sửa sau kiểm (ADR-0246 Đ4): lời khai được công nhận cùng lần «Xác nhận đã nhận» của khoản nộp ⇒ không có nút riêng. Đợi khối Kế toán của thẻ Thanh toán dựng xong rồi mới khẳng định vắng.
    await p.waitFor(`[...document.querySelectorAll('button')].some((x) => x.innerText.trim() === 'Sửa khoản thu đã ghi')`, "khối Kế toán của thẻ Thanh toán");
    assert.equal(await p.ev(`!!document.querySelector('[data-action="ben-kia-da-nhan"]')`), false, "không có nút «Bên kia đã nhận» khi khoản nộp còn chờ");
    assert.equal(await nut(p, "Bên kia đã nhận"), false);
    await chup(p, `04a-ke-toan-the-thanh-toan-${hau}`, khung);
    assert.equal(await nut(p, NUT_PHIEU), false, "ADR-0295 Đ-D1: Kế toán thuần không thấy «Quét QR thanh toán»");
    assert.equal(await bam(p, NUT_PHIEU_KT), true);
    await p.waitFor(`!!document.querySelector('[data-action="xac-nhan-nop"]')`, "nút xác nhận khoản nộp");
    const kem = await p.ev(`(() => { const k = document.querySelector('[data-khoan-nop][data-trang-thai="PENDING"] [data-khoi="khach-da-tra-kem"]'); return k ? k.innerText.trim() : null; })()`);
    assert.equal(kem, `Khách đã trả đối tác ${KHACH_TRA} ₫`.replace(" ₫", " ₫"));
    assert.equal(await p.ev(`(() => { const k = document.querySelector('[data-khoi="khach-da-tra-kem"]'); const n = document.querySelector('[data-action="xac-nhan-nop"]'); return !!k && !!n && k.getBoundingClientRect().bottom <= n.getBoundingClientRect().top + 1; })()`), true, "dòng nằm trên nút");
    assert.equal(await p.ev(noOverflowX), true);
    await chup(p, `04-ke-toan-dong-khach-da-tra-${hau}`, khung);
    await axe(p, `phiếu của Kế toán ${hau}`);
  });
  await b.step(`${hau}-5`, `${hau}: Kế toán xác nhận (mã giao dịch + số thực chuyển) ⇒ «Kế toán đã xác nhận», Công nợ còn lại 0${axeNote()}`, async () => {
    await p.ev(`document.querySelector('[data-action="xac-nhan-nop"]').click(), true`);
    await p.waitFor(`!!document.querySelector('[data-action="xac-nhan-nop-chac"]')`, "hàng hỏi lại");
    const go = (sel, v) => `(() => { const i = document.querySelector('[data-khoi="xac-nhan-nop"] [data-o="${sel}"] input'); i.value = ${JSON.stringify(v)}; i.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`;
    await p.ev(go("ma-giao-dich", `FT${hau}${Date.now() % 1e6}`));
    await p.ev(go("so-thuc-chuyen", GIA_DAI_LY.replace(/\./g, "")));
    await p.ev(`document.querySelector('[data-action="xac-nhan-nop-chac"]').click(), true`);
    await p.waitFor(`!!document.querySelector('[data-khoan-nop][data-trang-thai="CONFIRMED"]')`, "khoản đã xác nhận", 15000);
    const t = await chuTrang(p);
    assert.match(t, /Kế toán đã xác nhận/);
    assert.match(t, /Công nợ còn lại: 0/);
    assert.equal(await mucGap(p), "true/Xem chi tiết công nợ|true|Phiếu công nợ với Tour Đảo", "ADR-0295 Đ-D2: hết nợ, không có mã ⇒ mục gập mở sẵn");
    assert.equal(await p.ev(`!!document.querySelector('[data-khoi="khach-da-tra-kem"]')`), false, "lời khai đã được công nhận cùng lần xác nhận");
    await chup(p, `05-da-xac-nhan-${hau}`, khung);
    await axe(p, `phiếu sau xác nhận ${hau}`);
  });
  p.close();
};

try {
  await buoc(MOB, "390");
  await buoc(RONG, "1280");
} finally {
  await env.stop?.();
  await env.tat?.();
}
b.xong();
