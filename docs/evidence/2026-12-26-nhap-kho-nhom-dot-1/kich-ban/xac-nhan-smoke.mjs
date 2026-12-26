// BẢN CHÉP 26/12/2026 (nhập PR 14 của kho nhóm Tdbooking: tắt tự mở hộp «Ảnh gửi khách») của docs/evidence/2026-12-19-adr-0277/kich-ban/xac-nhan-smoke.mjs (bản 19/12 là hồ sơ có ngày, giữ nguyên).
// Đổi bước 4 và tên nút «Rút đơn về để sửa» (tên cũ «Rút lại» đỏ sẵn trên bản chính từ 22/12) — các dòng «[26/12]»: sau «Gửi đơn» nhánh B chỉ còn câu B, hộp ảnh KHÔNG tự mở. Các bước khác y bản 19/12.
// Chạy từ gốc kho:
//   TMPDIR=$(mktemp -d) OUT=<thư mục ảnh NGOÀI kho> AXE_JS=$PWD/node_modules/axe-core/axe.min.js CHROME_BIN=docs/evidence/2026-09-20-a2/kich-ban/chrome-wrap.sh node docs/evidence/2026-12-26-nhap-kho-nhom-dot-1/kich-ban/xac-nhan-smoke.mjs
// ---- phần dưới: chú thích của bản 19/12 ----
// BẢN CHÉP 19/12/2026 (ADR-0277 Đ1) của docs/evidence/2026-12-06-ra-kich-ban/kich-ban/xac-nhan-smoke.mjs (bản 06/12 là hồ sơ có ngày, giữ nguyên).
// Thay bản chép 18/12 (docs/evidence/2026-12-18-adr-0276/kich-ban/xac-nhan-smoke.mjs), vốn viết cho mặc định «cần kiểm vé» của ADR-0276 Đ1, Đ2 — đã bị ADR-0277 Đ1 thu hồi; bản 18/12 cũng là hồ sơ có ngày, giữ nguyên.
// Các bước trở lại ĐÚNG bản 06/12 (dịch vụ chưa ai gạt là «không cần kiểm vé»: bước 4 Đối tác «Gửi đơn» vé thông thường ⇒ câu B, đơn được xác nhận ngay, hộp ảnh tự mở).
// Chỉ giữ của bản 18/12 phần vá ĐỎ SẴN không liên quan ADR-0276/0277 (dòng «[18/12 — đỏ sẵn…]»): đơn do Bán hàng lập kèm `bookerPartyId` của một tài khoản Đối tác (ADR-0250 Đ3, từ 9/12).
// Chạy từ gốc kho:
//   TMPDIR=$(mktemp -d) OUT=<thư mục ảnh NGOÀI kho> AXE_JS=$PWD/node_modules/axe-core/axe.min.js CHROME_BIN=docs/evidence/2026-09-20-a2/kich-ban/chrome-wrap.sh node docs/evidence/2026-12-19-adr-0277/kich-ban/xac-nhan-smoke.mjs
// Kết quả bản chép 19/12 (AXE_JS đặt): 9/9 ✓ (1, 1c, 4, 5, 2, 2c, 3, 3b, 7). Thư mục ảnh mặc định ra ngoài kho (`./dat-out.mjs`).
//
// BẢN CHÉP 06/12/2026 của docs/evidence/2026-10-26-xac-nhan-don/kich-ban/xac-nhan-smoke.mjs (bản 26/10 là hồ sơ có ngày, giữ nguyên). Bản 26/10 chạy lại 06/12 trên bản
// chính: 6 ✓ / 3 ✗ (đã ghi «đỏ sẵn ở gốc 44177e57c, kiểm 2026-12-05» ở bảng docs/KICH-BAN-CHROME.md). Mỗi chỗ đổi có dòng «[06/12]»:
//   - bước 3: hộp hỏi lại «Còn vé, xác nhận đơn» — đợt G1 đổi nút đồng ý sang `.nut[data-tong="nguy-hiem"]` (bản 26/10 chờ `.btn-danger` tới hết giờ); 3b đổ theo.
//   - [ADR-0295 Đ-F1, 27/12/2026] bước 3b, 2c: nút nay tên «Biên lai khách lẻ» ở mọi vai; 3b thêm soi nút «Đóng» của hộp. Dòng dưới là lời của bản 06/12.
//   - bước 3b, 2c: nút ảnh gửi khách đổi tên — văn phòng «Xem ảnh gửi khách» (bảng tham chiếu đợt 2, chủ chọn 05/11), tài khoản Đối tác «Tạo biên nhận cho khách»
//     (ADR-0182 Đ2 mục 1). Phép so «người xét duyệt không thấy biên nhận» ở 2c của bản 26/10 tìm tên cũ nên luôn đúng — bản này so với tên đang dùng.
//   - bước 7: dải số Điều phối xe viết thường từ khung gốc đợt B (24/11): ô «Chưa xác nhận» thay chữ hoa «CHƯA XÁC NHẬN».
// Thư mục ảnh mặc định ra ngoài kho (`./dat-out.mjs`). Kết quả: README-kich-ban.md cùng thư mục.
// ---- phần dưới: chú thích của bản 26/10 ----
// GHI CHÚ 5/11 (ADR-0142, Task 7): từ bản Bán hàng phụ trách chỉ Bán hàng, Quản trị, Toàn quyền xét duyệt đơn chờ — Kế toán và Hướng dẫn viên MẤT ô `order.confirm.review`.
//   Bước 2, 2c, 3 đổi người xét sang Quản trị (ACCOUNTS.admin); bước 6 (HDV vào /cho-xac-nhan) bị thay bằng ban-hang-phu-trach-smoke.mjs (bước 7) và KHÔNG chạy lại; bước 7 giữ.
//   Chưa chạy lại tệp này sau khi sửa (giới hạn của Task 7); kịch bản mới thay phần đổi nhãn.
// Bước xác nhận đơn + «Gửi đơn» của Đối tác (ADR-0136, Task 3.5, lần giao L6) trên Chrome thật, D1 tạm, 390 + 1040. Dữ liệu đi đường thật (route API); tên, SĐT GIẢ.
//   1) Đối tác (PARTNER thuần) lập nháp CÓ dịch vụ cờ «cần xác nhận» → trang đơn nháp có «Gửi đơn», KHÔNG có «Gửi kiểm vé» / «Xác nhận đơn» → bấm → câu A nguyên văn, dải «Chờ xác nhận», nút «Rút lại».
//   2) Kế toán (người xét duyệt): Trang chủ có thẻ «Đơn chờ xác nhận»; trang /cho-xac-nhan có thẻ đơn (không tên khách / SĐT); mở đơn → bảng «Xác nhận đơn» có Còn vé / Hết vé / Huỷ; không ảnh, không biên nhận.
//   3) Kế toán bấm «Còn vé» → đơn đã xác nhận; Đối tác mở lại thấy đã xác nhận, ảnh «XÁC NHẬN ĐƠN DỊCH VỤ» mở được (Đ11).
//   4) Đối tác lập đơn thường → «Gửi đơn» → nhánh B: câu B nguyên văn rồi hộp ảnh tự mở (Đ13.7).
//   5) Bán hàng (KHÔNG giữ Đối tác): đơn có dịch vụ cờ → nút «Gửi kiểm vé» (không «Xác nhận đơn»), đơn thường vẫn «Xác nhận đơn»; «Gửi kiểm vé» → dải chờ + «Rút lại».
//   6) HDV (FIELD, người xét duyệt nhưng không lập): thấy thẻ Trang chủ và trang /cho-xac-nhan; trang đơn chờ có bảng quyết định, không nút lập đơn.
//   7) Điều phối: ô đếm đổi chữ thành «CHƯA XÁC NHẬN».
// Trình duyệt dùng chung kho cookie: dựng dữ liệu bằng API XONG mới mở trang; tài khoản mở SAU CÙNG là tài khoản trang cần.
// Chạy từ GỐC repo, sau `npm run build:web`:
//   AXE_JS=<…/axe.min.js> CHROME_BIN=docs/evidence/2026-09-20-a2/kich-ban/chrome-wrap.sh OUT=docs/evidence/2026-10-26-xac-nhan-don node docs/evidence/2026-10-26-xac-nhan-don/kich-ban/xac-nhan-smoke.mjs
import "./dat-out.mjs"; // [06/12] OUT mặc định ngoài kho TRƯỚC khi dp-lib đọc biến (dp-lib 29/9 mặc định ghi vào thư mục có ngày)
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { ACCOUNTS, CHU, DESK, MOB, OUT, assert, axe, axeNote, boDem, click, dungMoiTruong, fetchTrang, noCode, noOverflowX, sleep, vnDate } from "../../2026-09-29-adr-0049/kich-ban/dp-lib.mjs";
import { CAU_BAO_GUI_DON } from "../../../../src/shared/gui-don-cau-bao.ts";

const DOITAC = { name: "Đối Tác Gửi Đơn 261", phone: "0900000611", pin: "246611", permissions: ["PARTNER"], vai: "TRAVEL_AGENCY" };
const HDV = { name: "Hướng Dẫn Kiểm Vé 261", phone: "0900000612", pin: "246612", permissions: ["FIELD"] };
// [18/12 — đỏ sẵn từ ADR-0250 Đ3] Đối tác đứng tên đơn do Bán hàng lập; tài khoản này không mở trang nào.
const BEN_DAT = { name: "Đối Tác Bên Đặt 261", phone: "0900000613", pin: "246613", permissions: ["PARTNER"], vai: "TRAVEL_AGENCY" };
const { env, call } = await dungMoiTruong([CHU, DOITAC, HDV, BEN_DAT]);
const b = boDem("XAC NHAN DON (Gui don)");
const ngay = vnDate(3);
const dung = (r, ma, viec) => assert.equal(r.status, ma, `${viec}: ${r.status} ${r.text}`);
const KHACH = { ten: "Khách Thử Xác Nhận", sdt: "0903 261 001" };
const benDat = env.sql(`SELECT party_id FROM staff WHERE phone = '${BEN_DAT.phone}'`)[0].party_id;
const lap = async (who, ma, viec) => {
  const r = await call(who, "POST", "/api/orders", {
    customerName: KHACH.ten, customerPhone: KHACH.sdt, customerEmail: "", customerNote: "", discount: 0, depositAmount: 0, depositMethod: null, paymentNote: "",
    services: [{ kind: "catalog", catalogCode: ma, pickupChoice: "KHONG_DON", pax: { adult: 2, child: 0, senior: 0, infant: 0 }, catalogPriceSeen: { adult: ma === "TD101" ? 1350000 : 800000 }, departDate: ngay, legs: [] }],
    passengers: [],
    ...(who.permissions.includes("PARTNER") ? {} : { bookerPartyId: benDat }), // [18/12 — đỏ sẵn] đơn của tài khoản Đối tác thì máy chủ tự gắn theo tư cách
  });
  dung(r, 201, `lập đơn ${viec}`);
  return r.json.order.id;
};
const chup = async (p, ten, khung) => {
  await sleep(400);
  const cao = await p.ev("Math.ceil(document.documentElement.scrollHeight)");
  const dat = (h) => p.send("Emulation.setDeviceMetricsOverride", { width: khung.width, height: h, deviceScaleFactor: khung.mobile ? 2 : 1, mobile: khung.mobile });
  await dat(Math.max(khung.height, cao));
  await sleep(350);
  const r = await p.send("Page.captureScreenshot", { format: "png" });
  writeFileSync(join(OUT, "anh", `${ten}.png`), Buffer.from(r.result.data, "base64"));
  await dat(khung.height);
  await sleep(200);
};
const doiKhung = async (p, khung) => {
  await p.send("Emulation.setDeviceMetricsOverride", { width: khung.width, height: khung.height, deviceScaleFactor: khung.mobile ? 2 : 1, mobile: khung.mobile });
  await p.send("Emulation.setTouchEmulationEnabled", { enabled: khung.mobile });
  await p.send("Page.reload", {});
  await sleep(300);
  await p.waitFor("document.readyState === 'complete'", "tải lại theo khổ mới");
};
const chu = (sel) => `((el) => el ? el.innerText.replace(/\\s+/g, ' ').trim() : null)(document.querySelector(${JSON.stringify(sel)}))`;
const nut = (nhan) => `[...document.querySelectorAll('main button, main a.btn')].some((x) => x.getClientRects().length > 0 && x.innerText.trim() === ${JSON.stringify(nhan)})`;
const loiConsole = (p, ten) => assert.deepEqual(p.consoleErrors, [], `${ten}: lỗi console ${JSON.stringify(p.consoleErrors)}`);
const khongLo = (txt, ten) => { for (const x of [KHACH.ten, KHACH.sdt, KHACH.sdt.replace(/\s/g, "")]) assert.ok(!txt.includes(x), `${ten}: không được lộ «${x}»`); };

let dungXong = false;
try {
  // ---- Dữ liệu -------------------------------------------------------------------------------------------------------------------------------------------------
  dung(await call(CHU, "POST", "/api/cai-dat/xac-nhan-don", { pham: "SERVICE", ma: "TD101", canXacNhan: true }), 200, "đặt cờ cần xác nhận cho TD101");
  const dA = await lap(DOITAC, "TD101", "Đối tác dịch vụ cờ (nhánh A)");
  const dB = await lap(DOITAC, "TTB06", "Đối tác dịch vụ thường (nhánh B)");
  const dS = await lap(ACCOUNTS.salesA, "TD101", "Bán hàng dịch vụ cờ");
  const dT = await lap(ACCOUNTS.salesA, "TTB06", "Bán hàng dịch vụ thường");
  dungXong = true;

  // ---- 1) Đối tác ---------------------------------------------------------------------------------------------------------------------------------------------
  let p = await env.as(DOITAC, `/order?id=${dA}`, MOB);
  await b.step("1", `390 Đối tác, nháp có dịch vụ cờ: «Gửi đơn» (không «Gửi kiểm vé» / «Xác nhận đơn») → câu A nguyên văn, dải «Chờ xác nhận», «Rút lại»${axeNote()}`, async () => {
    await p.waitFor(nut("Gửi đơn"), "nút Gửi đơn");
    await chup(p, "1-doi-tac-nhap-390", MOB);
    assert.equal(await p.ev(nut("Gửi kiểm vé")), false, "Đối tác không thấy «Gửi kiểm vé»");
    assert.equal(await p.ev(nut("Xác nhận đơn")), false, "Đối tác không thấy «Xác nhận đơn»");
    assert.equal(await p.ev(noCode), "");
    await axe(p, "Đối tác nháp 390");
    await p.ev(click('[data-action="gui-don"]'));
    await p.waitFor(`!!document.querySelector('[data-khoi="cho-xac-nhan"]')`, "dải Chờ xác nhận");
    const txt = await p.ev("document.querySelector('main').innerText");
    assert.ok(txt.includes(CAU_BAO_GUI_DON.A), `câu A nguyên văn: ${txt.slice(0, 400)}`);
    assert.match(await p.ev(chu('[data-khoi="cho-xac-nhan"]')), /^Chờ xác nhận/);
    assert.equal(await p.ev(nut("Rút đơn về để sửa") /* [26/12] tên nút đổi 22/12 (rà tên nút lượt 1) */), true, "có «Rút lại»");
    assert.equal(await p.ev(nut("Gửi đơn")), false, "đang chờ: hết «Gửi đơn»");
    await chup(p, "1b-doi-tac-cho-390", MOB);
    assert.equal(await p.ev(noOverflowX), true, "390 không tràn ngang");
    await axe(p, "Đối tác chờ 390");
  });
  await b.step("1c", "1040 Đối tác, đơn đang chờ: dải chờ + «Rút lại», không tràn ngang", async () => {
    await doiKhung(p, DESK);
    await p.waitFor(`!!document.querySelector('[data-khoi="cho-xac-nhan"]')`, "dải chờ 1040");
    await chup(p, "1c-doi-tac-cho-1040", DESK);
    assert.equal(await p.ev(noOverflowX), true);
    await axe(p, "Đối tác chờ 1040");
    loiConsole(p, "Đối tác nhánh A");
  });
  p.close();

  // ---- 4) Đối tác nhánh B (chạy trước khi Kế toán mở trang để kho cookie không lẫn) -------------------------------------------------------------------------
  p = await env.as(DOITAC, `/order?id=${dB}`, MOB);
  await b.step("4", `390 Đối tác, dịch vụ thường: «Gửi đơn» → câu B nguyên văn; hộp ảnh «XÁC NHẬN ĐƠN DỊCH VỤ» KHÔNG tự mở [26/12]${axeNote()}`, async () => {
    await p.waitFor(nut("Gửi đơn"), "nút Gửi đơn");
    await p.ev(click('[data-action="gui-don"]'));
    await p.waitFor(`document.querySelector('main').innerText.includes(${JSON.stringify(CAU_BAO_GUI_DON.B)})`, "câu B");
    // [26/12] nhập PR 14 của kho nhóm: hộp ảnh không còn tự mở sau «Gửi đơn». Chờ 2 giây (bản cũ hộp bật trong vòng dưới 1 giây) rồi so là không có hộp nào.
    await sleep(2000);
    assert.equal(await p.ev(`!document.querySelector('.confirm-root, dialog[open], [role="dialog"]')`), true, "hộp ảnh gửi khách không tự mở sau «Gửi đơn»");
    await chup(p, "4-doi-tac-nhanh-b-390", MOB);
    assert.equal(await p.ev(`!document.querySelector('[data-khoi="cho-xac-nhan"]')`), true, "nhánh B: không còn dải chờ");
    loiConsole(p, "Đối tác nhánh B");
  });
  p.close();

  // ---- 5) Bán hàng --------------------------------------------------------------------------------------------------------------------------------------------
  p = await env.as(ACCOUNTS.salesA, `/order?id=${dS}`, MOB);
  await b.step("5", `390 Bán hàng: đơn có dịch vụ cờ → «Gửi kiểm vé» (không «Xác nhận đơn») → dải chờ + «Rút lại»; đơn thường vẫn «Xác nhận đơn"${axeNote()}`, async () => {
    await p.waitFor(nut("Gửi kiểm vé"), "nút Gửi kiểm vé");
    assert.equal(await p.ev(nut("Xác nhận đơn")), false, "đơn có dịch vụ cờ: không «Xác nhận đơn»");
    assert.equal(await p.ev(nut("Gửi đơn")), false, "Bán hàng thuần không thấy «Gửi đơn»");
    await chup(p, "5-ban-hang-gui-xac-nhan-390", MOB);
    await axe(p, "Bán hàng nháp 390");
    await p.ev(click('[data-action="gui-xac-nhan"]'));
    await p.waitFor(`!!document.querySelector('[data-khoi="cho-xac-nhan"]')`, "dải chờ");
    assert.equal(await p.ev(nut("Rút đơn về để sửa") /* [26/12] tên nút đổi 22/12 (rà tên nút lượt 1) */), true);
    await chup(p, "5b-ban-hang-cho-390", MOB);
    await p.send("Page.navigate", { url: `${env.base}/order?id=${dT}` });
    await p.waitFor(`location.search.includes('${dT}') && ${nut("Xác nhận đơn")}`, "đơn thường có «Xác nhận đơn»");
    assert.equal(await p.ev(nut("Gửi kiểm vé")), false, "đơn thường: không «Gửi kiểm vé»");
    loiConsole(p, "Bán hàng");
  });
  p.close();

  // ---- 2) Kế toán ---------------------------------------------------------------------------------------------------------------------------------------------
  p = await env.as(ACCOUNTS.admin, "/", DESK); // 5/11: Quản trị thay Kế toán (Kế toán mất ô xét duyệt)
  await b.step("2", `1040 Kế toán: Trang chủ có thẻ «Đơn chờ xác nhận»; trang /cho-xac-nhan có thẻ đơn, không lộ tên / SĐT khách${axeNote()}`, async () => {
    await p.waitFor(`!!document.querySelector('[data-khoa="donCho"]')`, "thẻ Trang chủ donCho", 12000);
    await chup(p, "2-ke-toan-trang-chu-1040", DESK);
    assert.match(await p.ev(chu('[data-khoa="donCho"]')), /Đơn chờ xác nhận/);
    await p.send("Page.navigate", { url: `${env.base}/cho-xac-nhan` });
    await p.waitFor(`document.querySelectorAll('.cx-the').length >= 2`, "hai thẻ đơn chờ", 12000);
    await chup(p, "2b-ke-toan-danh-sach-1040", DESK);
    khongLo(await p.ev("document.querySelector('main').innerText"), "danh sách chờ");
    assert.equal(await p.ev(noCode), "");
    assert.equal(await p.ev(noOverflowX), true);
    await axe(p, "danh sách chờ 1040");
  });
  await b.step("2c", `390 Kế toán mở đơn chờ: bảng «Xác nhận đơn» có Còn vé / Hết vé / Huỷ; không tên khách, không biên nhận${axeNote()}`, async () => {
    await doiKhung(p, MOB);
    await p.send("Page.navigate", { url: `${env.base}/order?id=${dA}` });
    await p.waitFor(`!!document.querySelector('[data-action="quyet-dinh-con-ve"]')`, "bảng quyết định", 12000);
    await chup(p, "2c-ke-toan-bang-390", MOB);
    for (const a of ["quyet-dinh-con-ve", "quyet-dinh-het-ve", "quyet-dinh-huy"]) assert.equal(await p.ev(`!!document.querySelector('[data-action="${a}"]')`), true, a);
    khongLo(await p.ev("document.querySelector('main').innerText"), "trang đơn chờ của người xét duyệt");
    // [06/12] Nút «Xem biên nhận» đổi tên «Xem ảnh gửi khách» (bảng tham chiếu đợt 2, chủ chọn 05/11; lần lưu 1c1e71603) — bản 26/10 tìm tên cũ nên phép so «không thấy»
    // luôn đúng. So lại với tên đang dùng cho văn phòng; ý kiểm giữ nguyên (đơn đang chờ: người xét duyệt không có nút ảnh gửi khách — `anhXacNhanLuc` của web/order.ts).
    // ADR-0295 Đ-F1 (27/12/2026): nút nay tên «Biên lai khách lẻ» ở mọi vai (tên cũ «Xem ảnh gửi khách», «Tạo biên nhận cho khách») — so với tên đang dùng, và soi cả `data-action` để phép so không «luôn đúng» khi tên lại đổi.
    assert.equal(await p.ev(nut("Biên lai khách lẻ")), false, "người xét duyệt không thấy nút ảnh gửi khách");
    assert.equal(await p.ev(`!!document.querySelector('main [data-action="send-confirmation"]')`), false, "người xét duyệt không có nút ảnh gửi khách (theo data-action)");
    assert.equal(await p.ev(noCode), "");
    assert.equal(await p.ev(noOverflowX), true);
    await axe(p, "Kế toán bảng 390");
    loiConsole(p, "Kế toán");
  });
  await b.step("3", "Quản trị bấm «Còn vé» → đơn đã xác nhận", async () => {
    await p.ev(click('[data-action="quyet-dinh-con-ve"]'));
    // [06/12] Đợt G1 (01/12, lần lưu 6c56d4eee): nút đồng ý của hộp hỏi chung là `.nut[data-tong="nguy-hiem"]`, không còn `.btn-danger`.
    await p.waitFor(`!!document.querySelector('.sheet-foot-xac-nhan [data-tong="nguy-hiem"]')`, "hộp hỏi lại trước Còn vé, xác nhận đơn (ADR-0166)", 8000);
    await p.ev(click('.sheet-foot-xac-nhan [data-tong="nguy-hiem"]'));
    await p.waitFor(`!document.querySelector('[data-action="quyet-dinh-con-ve"]')`, "bảng quyết định biến mất", 12000);
    const r = await fetchTrang(p, "GET", `/api/orders/${dA}`);
    assert.equal(r.json.order.status, "confirmed", r.text.slice(0, 300));
  });
  p.close();

  // ---- 6) HDV -------------------------------------------------------------------------------------------------------------------------------------------------
  p = await env.as(HDV, "/cho-xac-nhan", MOB);
  // 5/11: thay bằng ban-hang-phu-trach-smoke.mjs bước 7 — HDV không còn xét duyệt, bước dưới KHÔNG chạy lại.
  if (false) await b.step("6", `390 HDV (FIELD): trang /cho-xac-nhan mở được, thấy đơn chờ của Bán hàng và nút Kiểm vé; không lộ tên / SĐT khách${axeNote()}`, async () => {
    await p.waitFor(`document.querySelectorAll('.cx-the').length >= 1`, "thẻ đơn chờ cho HDV", 12000);
    await chup(p, "6-hdv-danh-sach-390", MOB);
    khongLo(await p.ev("document.querySelector('main').innerText"), "HDV");
    assert.equal(await p.ev(`!!document.querySelector('[data-action="kiem-ve"]')`), true);
    assert.equal(await p.ev(noOverflowX), true);
    await axe(p, "HDV danh sách 390");
    await doiKhung(p, DESK);
    await p.waitFor(`document.querySelectorAll('.cx-the').length >= 1`, "1040");
    await chup(p, "6b-hdv-danh-sach-1040", DESK);
    loiConsole(p, "HDV");
  });
  p.close();

  // ---- 3b) Đối tác thấy đã xác nhận + ảnh --------------------------------------------------------------------------------------------------------------------
  p = await env.as(DOITAC, `/order?id=${dA}`, MOB);
  await b.step("3b", `390 Đối tác mở lại đơn: đã xác nhận, không còn dải chờ / Rút lại, có «Biên lai khách lẻ»; hộp mở ra có nút «Đóng»${axeNote()}`, async () => {
    // [06/12] Tài khoản Đối tác thấy chữ «Tạo biên nhận cho khách» (ADR-0182 Đ2 mục 1) thay «Xem biên nhận» của bản 26/10.
    // ADR-0295 Đ-F1 (27/12/2026): nút nay tên «Biên lai khách lẻ» ở mọi vai, cùng `data-action="send-confirmation"`; hai tên cũ đã bỏ; hộp «Ảnh gửi khách» có nút «Đóng» (`.confirm-close`).
    await p.waitFor(`!document.querySelector('[data-khoi="cho-xac-nhan"]') && ${nut("Biên lai khách lẻ")}`, "đã xác nhận", 12000);
    assert.equal(await p.ev(`document.querySelector('main [data-action="send-confirmation"]')?.innerText.trim() ?? null`), "Biên lai khách lẻ");
    assert.equal(await p.ev(nut("Tạo biên nhận cho khách")), false, "tên cũ đã bỏ");
    assert.equal(await p.ev(nut("Xem ảnh gửi khách")), false, "tên cũ đã bỏ");
    await chup(p, "3b-doi-tac-da-xac-nhan-390", MOB);
    await p.ev(`document.querySelector('main [data-action="send-confirmation"]').click(), true`);
    await p.waitFor(`!!document.querySelector('.confirm-root .confirm-close')`, "hộp ảnh gửi khách có nút Đóng", 15000);
    assert.equal(await p.ev(`document.querySelector('.confirm-root .confirm-close').innerText.trim()`), "Đóng");
    await p.ev(`document.querySelector('.confirm-root .confirm-close').click(), true`);
    await p.waitFor(`!document.querySelector('.confirm-root')`, "nút Đóng đóng hộp", 8000);
    assert.equal(await p.ev(nut("Rút đơn về để sửa") /* [26/12] tên nút đổi 22/12 (rà tên nút lượt 1) */), false);
    await axe(p, "Đối tác đã xác nhận 390");
    loiConsole(p, "Đối tác đã xác nhận");
  });
  p.close();

  // ---- 7) Điều phối -------------------------------------------------------------------------------------------------------------------------------------------
  p = await env.as(ACCOUNTS.admin, "/dieu-phoi", DESK);
  await b.step("7", "1040 Quản trị, Điều phối: ô đếm đơn nháp mang chữ «Chưa xác nhận» (không còn «Đơn nháp»)", async () => {
    // [06/12] Khung gốc đợt B (24/11, chủ duyệt ảnh): dải số của Điều phối xe viết thường, mỗi ô là `#dp-so > div` với nhãn ở `dt` (web/dieu-phoi.ts `o("Chưa xác nhận", …)`);
    // chữ hoa «CHƯA XÁC NHẬN» của bản 26/10 là do CSS cũ. Ý kiểm giữ nguyên: ô đếm đơn nháp mang chữ «Chưa xác nhận», không ô nào còn chữ «Đơn nháp».
    const nhanO = `[...document.querySelectorAll('#dp-so > div dt')].map((x) => x.textContent.trim())`;
    await p.waitFor(`${nhanO}.includes('Chưa xác nhận')`, "ô Chưa xác nhận", 12000);
    assert.equal((await p.ev(nhanO)).some((x) => /đơn nháp/i.test(x)), false, "không ô nào mang chữ «Đơn nháp»");
    await chup(p, "7-dieu-phoi-1040", DESK);
    loiConsole(p, "Điều phối");
  });
  p.close();
} catch (e) {
  console.log(`✗ dựng dữ liệu hỏng${dungXong ? " (sau khi dựng)" : ""}: ${String(e?.stack ?? e).split("\n").slice(0, 10).join("\n")}`);
  process.exitCode = 1;
} finally {
  b.xong();
  await env.stop();
}
