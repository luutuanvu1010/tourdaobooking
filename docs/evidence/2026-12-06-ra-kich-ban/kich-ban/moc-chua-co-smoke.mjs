// BẢN CHÉP 06/12/2026 của docs/evidence/2026-09-29-adr-0049/kich-ban/moc-chua-co-smoke.mjs (bản 29/9 là hồ sơ có ngày, giữ nguyên). Bản 29/9 chạy lại 06/12 trên bản
// chính: 1 ✓ / 5 ✗ (lần chạy đầu chết ở dựng dữ liệu vì ECONNRESET khi ba kịch bản chạy cùng lúc; chạy lại một mình mới tới các bước). Máy chủ VẪN chặn đúng 503 —
// mọi chỗ đỏ là kịch bản đã cũ so với giao diện, mỗi chỗ đổi có dòng «[06/12]»:
//   - bước 1, 4: giờ / nơi đón nhập ở khối «Đưa đón» của thẻ dịch vụ và sửa ở bảng «Sửa đưa đón» (ADR-0047 Phần B, 01/10), không còn ô `[data-trip="pickupTime"]` ở
//     biểu mẫu hay ở «Sửa thông tin chuyến». Bản 29/9 gõ vào ô không còn nên lưu ra đơn KHÔNG có lượt đưa đón, máy chủ (đúng luật: chỉ nháp CÓ chặng mới cần mốc —
//     src/modules/orders/index.ts) lưu được và kịch bản chờ dải 503 tới hết giờ. Cách nhập theo bản chép đặt gấp đợt G2 (2026-12-01-go-lop-cu-g2/kich-ban/dat-gap-smoke.mjs).
//   - bước 2, 3: «Xác nhận đơn» hỏi lại qua hộp hỏi chung; đợt G1 (01/12) đổi nút ⇒ nạp bộ tự trả lời bản chép cùng thư mục (nhận cả hai kiểu nút).
//   - bước 2, 4, 5: ADR-0075 (một tài khoản một phiên): `call` của dp-lib nhớ cookie đăng nhập API theo tài khoản, trình duyệt đăng nhập cùng tài khoản sau đó làm cookie
//     đó hết hiệu lực (401) ⇒ đọc lại qua phiên của chính trang đang mở (`fetchTrang`) hoặc đăng nhập API mới (`goiMoi`) khi trang của tài khoản đó đã đóng.
//   - bước 5: trang Chính sách theo khung gốc D3 (`#cs-form .truong`, lịch sử `.dong`); biểu mẫu nay bắt buộc thêm năm ô ra đời sau kịch bản — giờ lái tối đa
//     (ADR-0055 VK2-B), nhắc nghỉ chuyến dài, cửa sổ cho xe chạy (ADR-0096 Đ2.3), hạn từ chối chuyến (ADR-0053 D8.1), chờ tài xế xe nhận (ADR-0111 Đ3) — điền đúng giá
//     trị mặc định của cột (migration 0071, 0084, 0092, 0093: 8 giờ, 4 giờ, 12 giờ, 12 giờ, 10 phút). Bốn số của bản đầu (6 giờ, 2 giờ, 30, 180) giữ nguyên.
// Thư mục ảnh mặc định ra ngoài kho (`./dat-out.mjs`). Kết quả: README-kich-ban.md cùng thư mục.
// ---- phần dưới: chú thích của bản 29/9 ----
// N-B-3 — 503 `moc_toi_thieu_chua_co` (ADR-0049 D2, I25: chưa có chính sách điều phối đang hiệu lực thì CHẶN, không đoán mốc) ở giao diện: lưu nháp có giờ đón,
// xác nhận đơn, sửa thông tin chuyến đơn đã xác nhận → dải đỏ câu của máy chủ + dòng nói việc cần làm; biểu mẫu không cảnh báo mốc (route mốc 503); Toàn quyền
// lưu bản chính sách đầu tiên thì mọi thứ chạy lại.
// DỰNG "CHÍNH SÁCH RỖNG" TRÊN D1 TẠM CỦA KỊCH BẢN (không sửa máy chủ, không sửa migration): bảng `vc_dispatch_policy` chỉ-thêm có trigger chặn xoá → kịch bản
// `DROP TRIGGER vc_dispatch_policy_no_delete` rồi `DELETE` các dòng, CHỈ trên D1 tạm (tạo mới mỗi lần chạy, xoá khi xong). Trên production không có đường nào
// làm rỗng bảng này — ca này chứng minh giao diện hiện đúng câu nếu máy chủ trả 503.
// Chạy từ GỐC repo, sau `npm run build:web` (không cần mạng ngoài):
//   AXE_JS=<…/axe.min.js> CHROME_BIN=docs/evidence/2026-09-20-a2/kich-ban/chrome-wrap.sh OUT=<thư mục ảnh> node docs/evidence/2026-09-29-adr-0049/kich-ban/moc-chua-co-smoke.mjs
// Kho cookie của Chrome dùng CHUNG: Bán hàng → Quản trị → Toàn quyền.
import "./dat-out.mjs"; // [06/12] OUT mặc định ngoài kho TRƯỚC khi dp-lib đọc biến (dp-lib 29/9 mặc định ghi vào thư mục có ngày)
import { ACCOUNTS, CHU, DESK, MOB, apiCalls, assert, axe, axeNote, boDem, click, dungMoiTruong, fetchTrang, noCode, noOverflowX, shotFull, shotView, shown, txt, typeInto, vnDate } from "../../2026-09-29-adr-0049/kich-ban/dp-lib.mjs"; // [06/12] thư viện 29/9 dùng nguyên; thêm fetchTrang
import { chonNoiJs } from "../../2026-10-18-tao-don-thiet-ke-lai/kich-ban/cham-that.mjs"; // [06/12] chọn nơi đón «Gõ tự do: …» (như bản chép đặt gấp G2)
import { HOP_HOI_TU_DONG } from "./hop-hoi-tu-dong.mjs"; // [06/12] bản chép bộ tự trả lời: nhận cả nút hộp hỏi đợt G1 `.nut[data-tong="nguy-hiem"]` lẫn `.btn-danger` cũ (bản 13/11 chỉ tìm `.btn-danger`, kẹt «hết giờ chờ» từ G1 01/12). Bản cũ: bước 1 khung chung 13/11: trả lời hộp hỏi trong trang (thay confirm() của trình duyệt)

const { env, call } = await dungMoiTruong([CHU]);
const b = boDem("MOC CHUA CO SMOKE");
const MAI = vnDate(1);
const NO_TRIP = { departDate: "", departTime: "", pickupTime: "", pickupPlace: "", checkinDate: "", checkinTime: "", checkinPlace: "", note: "" };
const base = { customerEmail: "", customerNote: "", discount: 0, depositAmount: 0, depositMethod: null, paymentNote: "" };
const svc = (ngay, gio) => ({ kind: "catalog", pickupChoice: "DON", catalogCode: "TD101", pax: { adult: 2, child: 0, senior: 0, infant: 0 }, catalogPriceSeen: { adult: 1350000 }, ...NO_TRIP, departDate: ngay, pickupTime: gio, pickupPlace: "Sheraton Nha Trang" });
const CAU_503 = "Chưa có chính sách điều phối đang hiệu lực (hạn chốt trước giờ đón) — báo người phụ trách hệ thống.";
const DONG_503 = "Chưa lưu, xác nhận hay sửa chuyến có giờ đón được cho tới khi Toàn quyền đặt chính sách điều phối.";
/** [06/12] Gọi API bằng một lần đăng nhập MỚI (không dùng cookie đã nhớ của `call` — ADR-0075 một tài khoản một phiên); chỉ dùng khi trang của tài khoản đó đã đóng. */
const goiMoi = async (account, method, path, body) => {
  const c = await env.login(account);
  const r = await fetch(env.base + path, { method, headers: { "content-type": "application/json", origin: env.base, cookie: `${c.name}=${c.value}` }, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await r.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* không phải JSON */ }
  return { status: r.status, json, text };
};

try {
  // ---- dữ liệu dựng khi CÒN chính sách (bản gieo 6 giờ) ----
  let r = await call(ACCOUNTS.salesA, "POST", "/api/orders", { ...base, customerName: "Khách Nháp", customerPhone: "0903 000 211", services: [svc(MAI, "10:00")] });
  assert.equal(r.status, 201, r.text);
  const nhap = r.json.order;
  r = await call(ACCOUNTS.admin, "POST", "/api/orders", { ...base, customerName: "Khách Đã Xác Nhận", customerPhone: "0903 000 212", services: [svc(vnDate(3), "09:00")] });
  assert.equal(r.status, 201, r.text);
  const daXn = r.json.order;
  r = await call(ACCOUNTS.admin, "POST", `/api/orders/${daXn.id}/status`, { status: "confirmed" });
  assert.equal(r.status, 200, r.text);
  // ---- làm rỗng chính sách trên D1 TẠM ----
  env.sql("DROP TRIGGER vc_dispatch_policy_no_delete");
  env.sql("DELETE FROM vc_dispatch_policy");
  r = await call(ACCOUNTS.salesA, "GET", "/api/orders/moc-toi-thieu");
  assert.deepEqual([r.status, r.json?.error?.code], [503, "moc_toi_thieu_chua_co"], "chuẩn bị: máy chủ báo chưa có mốc");

  // ---- Bán hàng ----
  const s = await env.as(ACCOUNTS.salesA, "/order-form", DESK);
  await b.step("1", `Biểu mẫu (1040, Bán hàng): route mốc 503 → không dải cảnh báo mốc; bấm Lưu → 503 → dải đỏ câu máy chủ + '${DONG_503}'; không tạo đơn${axeNote()}`, async () => {
    await s.waitFor(`!!document.getElementById('catalog-q')`, "ô tìm danh mục");
    await s.ev("document.getElementById('catalog-q').focus(); true");
    await s.ev(typeInto("#catalog-q", "TD101"));
    await s.waitFor("document.querySelectorAll('#catalog-list .catalog-pick').length === 1", "TD101");
    await s.ev("document.querySelector('#catalog-list .catalog-pick').click(); true");
    await s.waitFor(`document.querySelectorAll('#services .svc').length === 1`, "thẻ dịch vụ");
    await s.ev(typeInto("#orderDate", MAI));
    // [06/12] ADR-0047 Phần B (01/10): giờ / nơi đón nhập ở khối «Đưa đón» của thẻ (TD101 không có mẫu chặng → «+ Thêm đưa đón»); ô Nơi đón có gợi ý — chọn dòng
    // «Gõ tự do: …». Như `themDichVuTrenForm` của bản chép đặt gấp G2. Bản 29/9 gõ vào `[data-trip="pickupPlace|pickupTime"]` (không còn) ⇒ đơn không có lượt đưa đón.
    await s.ev(click('#services .svc [data-action="them-dua-don"]'));
    await s.waitFor(`!!document.querySelector('#services .svc .dd-chang [data-o$=":don"]')`, "chặng đưa đón");
    assert.equal(await s.ev(chonNoiJs(`document.querySelector('#services .svc .dd-chang [data-o$=":don"]')`, "Sheraton Nha Trang", "Gõ tự do: ")), true, "ô Nơi đón có dòng 'Gõ tự do: …'");
    await s.waitFor(`document.querySelector('#services .svc .dd-chang [data-o$=":don"]').value === 'Sheraton Nha Trang'`, "ô Nơi đón mang chữ tự do");
    await s.ev(typeInto(`#services .svc .dd-chang [data-o$=":gio"]`, "10:00"));
    await s.ev(typeInto("#customerName", "Khách Trên Biểu Mẫu"));
    await s.ev(typeInto("#customerPhone", "0903 000 213"));
    assert.ok(apiCalls(s).some((c) => c.method === "GET" && c.path === "/api/orders/moc-toi-thieu"), "biểu mẫu có hỏi route mốc");
    assert.equal(await s.ev(`!!document.querySelector('#services .dg-warn')`), false, "không có mốc thì không cảnh báo (không đoán)");
    await s.ev(click("#save"));
    await s.waitFor(`${txt("#save-error .banner-title")} === ${JSON.stringify(CAU_503)}`, "dải 503 trên biểu mẫu");
    assert.deepEqual(await s.ev(`[...document.querySelectorAll('#save-error .banner-lines li')].map((l) => l.textContent)`), [DONG_503]);
    assert.equal(await s.ev(`document.getElementById('save-error').classList.contains('banner-danger')`), true);
    assert.equal(await s.ev("location.pathname"), "/order-form", "không chuyển trang — đơn chưa lưu");
    assert.equal(await s.ev(noCode), "");
    await axe(s, "biểu mẫu 503");
    await shotFull(s, "b7-503-bieu-mau-may-tinh.png");
  });

  await b.step("2", "Trang đơn nháp (1040, Bán hàng): không có mốc → không khoá Xác nhận; bấm → 503 → dải đỏ câu máy chủ + dòng việc cần làm; đơn vẫn nháp", async () => {
    await s.send("Page.navigate", { url: `${env.base}/order?id=${nhap.id}` });
    await s.waitFor(`[...document.querySelectorAll('#actions button')].some((x) => x.textContent === 'Xác nhận đơn')`, "trang đơn nháp");
    assert.equal(await s.ev(`[...document.querySelectorAll('#actions button')].find((x) => x.textContent === 'Xác nhận đơn').disabled`), false);
    assert.equal(await s.ev(`!!document.querySelector('#order .dg-warn')`), false);
    await s.ev(HOP_HOI_TU_DONG); // bước 1 khung chung 13/11: hộp hỏi trong trang thay confirm()
    await s.ev("window.confirm = () => true; true");
    await s.ev(`[...document.querySelectorAll('#actions button')].find((x) => x.textContent === 'Xác nhận đơn').click(); true`);
    await s.waitFor(`${txt("#error .banner-title")} === ${JSON.stringify(CAU_503)}`, "dải 503 trang đơn");
    assert.deepEqual(await s.ev(`[...document.querySelectorAll('#error .banner-lines li')].map((l) => l.textContent)`), [DONG_503]);
    assert.equal((await fetchTrang(s, "GET", `/api/orders/${nhap.id}`)).json.order.status, "draft"); // [06/12] qua phiên của trang (ADR-0075: cookie `call` đã bị đá)
    await axe(s, "trang đơn 503");
    await shotFull(s, "b7-503-don-may-tinh.png");
  });
  s.close();
  const sm = await env.as(ACCOUNTS.salesA, `/order?id=${nhap.id}`, MOB);
  await b.step("3", "390 Bán hàng: cùng dải 503 sau khi bấm Xác nhận; không tràn ngang", async () => {
    await sm.waitFor(`[...document.querySelectorAll('#actions button')].some((x) => x.textContent === 'Xác nhận đơn')`, "trang đơn 390");
    await sm.ev(HOP_HOI_TU_DONG); // bước 1 khung chung 13/11: hộp hỏi trong trang thay confirm()
    await sm.ev("window.confirm = () => true; true");
    await sm.ev(`[...document.querySelectorAll('#actions button')].find((x) => x.textContent === 'Xác nhận đơn').click(); true`);
    await sm.waitFor(`${txt("#error .banner-title")} === ${JSON.stringify(CAU_503)}`, "dải 503 (390)");
    assert.ok(await sm.ev(noOverflowX));
    await axe(sm, "trang đơn 503 390");
    await shotView(sm, "b7-503-don-dien-thoai.png");
  });
  sm.close();

  // ---- Quản trị ----
  const a = await env.as(ACCOUNTS.admin, `/order?id=${daXn.id}`, DESK);
  await b.step("4", "Sửa đưa đón đơn đã xác nhận (Quản trị): đổi giờ đón → 503 → dải đỏ trong bảng, KHÔNG khung Đặt gấp (không phải 409); không lưu", async () => {
    // [06/12] ADR-0047 Phần B (01/10): giờ đón sửa ở bảng «Sửa đưa đón» (lệnh PUT …/legs/:id — máy chủ chặn 503 ở `lenhSuaChang`), không còn ở «Sửa thông tin
    // chuyến» (bảng đó nay không có ô giờ đón). Cách mở như bản chép đặt gấp G2 bước 8.
    await a.waitFor(shown('[data-action="sua-dua-don"]'), "nút sửa đưa đón");
    await a.ev(click('[data-action="sua-dua-don"]'));
    await a.waitFor(shown('.sheet .dd-chang [data-o$=":gio"]'), "bảng sửa đưa đón");
    await a.ev(typeInto('.sheet .dd-chang [data-o$=":gio"]', "09:30"));
    await a.ev(click('.sheet [data-action="luu-dua-don"]'));
    await a.waitFor(`${txt(".sheet .banner .banner-title")} === ${JSON.stringify(CAU_503)}`, "dải 503 trong bảng");
    assert.deepEqual(await a.ev(`[...document.querySelectorAll('.sheet .banner .banner-lines li')].map((l) => l.textContent)`), [DONG_503]);
    assert.equal(await a.ev(`!!document.querySelector('.sheet .dg-panel')`), false, "503 không mở khung Đặt gấp");
    assert.equal((await fetchTrang(a, "GET", `/api/orders/${daXn.id}`)).json.order.services[0].legs[0].pickupTime, "09:00", "không lưu"); // [06/12] qua phiên của trang (ADR-0075)
    await a.ev("new Promise((r) => setTimeout(r, 600))"); // bảng ≥ 641px hiện dần — chờ xong rồi mới đo tương phản
    await axe(a, "bảng sửa chuyến 503");
    await shotView(a, "b7-503-sua-dua-don-may-tinh.png");
  });
  a.close();

  // ---- Toàn quyền: lưu bản chính sách đầu tiên → chạy lại ----
  const c = await env.as(CHU, "/chinh-sach-dieu-phoi", DESK);
  await b.step("5", "Chính sách điều phối khi CHƯA có bản nào: ô trống, lịch sử 'Chưa có bản nào.'; lưu bản đầu (6 giờ, 2 giờ, 30, 180) → 'Bản 1 Đang dùng'; sau đó route mốc 200 và xác nhận được đơn nháp", async () => {
    await c.waitFor(shown("#cs-form .truong"), "form chính sách"); // [06/12] D3: .dp-cs-nums → .truong
    assert.deepEqual(await c.ev(`['mocPhut','satMocPhut','nghiPhut','khaiLuiPhut'].map((t) => document.querySelector('#cs-' + t).value)`), ["", "", "", ""]);
    assert.equal(await c.ev(txt("#cs-lich-su .dong")), "Chưa có bản nào."); // [06/12] D3: .dp-hist-row → .dong
    for (const [t, v] of [["mocPhut", "360"], ["satMocPhut", "120"], ["nghiPhut", "30"], ["khaiLuiPhut", "180"]]) await c.ev(typeInto(`#cs-${t}`, v));
    // [06/12] Năm ô bắt buộc ra đời sau kịch bản (đầu tệp): điền giá trị mặc định của cột — 8 giờ lái, nhắc nghỉ chuyến 4 giờ, cửa sổ 12 giờ, hạn từ chối 12 giờ, chờ nhận 10 phút.
    for (const [t, v] of [["gioLaiGio", "8"], ["chuyenDaiGio", "4"], ["cuaSoGio", "12"], ["hanTuChoiGio", "12"], ["choNhanPhut", "10"]]) await c.ev(typeInto(`#cs-${t}`, v));
    await c.ev(click(".dp-cs-actions button[type=submit]"));
    await c.waitFor(`${txt("#cs-ok")} === 'Đã lưu bản mới — có hiệu lực từ bây giờ.'`, "lưu bản đầu");
    assert.match(await c.ev(txt("#cs-lich-su .dong[data-ban]")), /^Bản 1 Đang dùng Hiệu lực từ /); // [06/12] D3: .dp-hist-row → .dong[data-ban]
    const m = await goiMoi(ACCOUNTS.salesA, "GET", "/api/orders/moc-toi-thieu"); // [06/12] đăng nhập API mới (ADR-0075; trang Bán hàng đã đóng)
    assert.deepEqual([m.status, m.json.mocToiThieuPhut], [200, 360]);
    const x = await goiMoi(ACCOUNTS.salesA, "POST", `/api/orders/${nhap.id}/status`, { status: "confirmed" }); // [06/12] như trên
    assert.equal(x.status, 200, x.text);
    await axe(c, "chính sách chưa có bản → bản 1");
  });
  await b.step("6", "Không lỗi console ngoài 503 cố ý", async () => {
    for (const [ten, pg] of [["bán hàng", s], ["bán hàng 390", sm], ["quản trị", a], ["toàn quyền", c]]) {
      const loi = pg.consoleErrors.filter((e) => !/Failed to load resource: the server responded with a status of (40[13]|503)/.test(e));
      assert.deepEqual(loi, [], ten);
    }
  });
  c.close();
} finally {
  b.xong();
  await env.stop();
}
