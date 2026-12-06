// BẢN CHÉP 06/12/2026 của docs/evidence/2026-11-24-khung-goc-dot-b/kich-ban/dieu-phoi-smoke.mjs (bản đợt B và bản gốc 29/9 là hồ sơ có ngày, giữ nguyên). Chạy lại 06/12
// trên bản chính: bản 29/9 4 ✓ / 7 ✗, bản đợt B 5 ✓ / 6 ✗ (1, 3, 4, 6, 7, 8). Bản này đổi đúng các phép so đã cũ — mỗi chỗ có dòng «[06/12]» kèm căn cứ — và KHÔNG đụng
// hai phép so axe đang đỏ vì lỗi thật của trang (xem dưới):
//   - bước 1: lớp của khối chuyến có thêm lớp mức tải `is-tai-*` (gói A+C Vận chuyển, mục C3 — lên production bản 1.88; `mucTai` ở src/shared/dieu-phoi-loc.ts);
//   - bước 3: hộp «Xếp vào chuyến» xếp chuyến hợp lên đầu, rồi chuyến chỉ lệch giờ, rồi chuyến đầy; trong mỗi hạng theo giờ (C32, `luaChonChuyenXep`; lệch giờ chỉ nhắc —
//     ADR-0096 Đ3.5) — thay phép so «đúng thứ tự giờ»;
//   - bước 4: chờ cột «Chưa xếp» vẽ lại thay vì đọc ngay sau dải «Đã xếp …» — trang hiện dải TRƯỚC khi tải lại lịch (`xong()` của web/dieu-phoi.ts), nên đọc ngay là
//     đọc cột cũ (đỏ theo tốc độ máy: đạt 24/11, đỏ 06/12 khi ba kịch bản chạy song song);
//   - bước 7, 8: danh sách mục thanh bên nhóm VẬN CHUYỂN theo menu theo việc (đặc tả 2026-10-14-menu-may-tinh-viec-cua-ban, chủ duyệt 14/10: gom «Xe & giấy tờ»,
//     «Giá & chi phí») và đợt 0 khung chung (đặc tả 2026-10-28, chủ duyệt 28/10: nút gập «Điều phối» gồm «Điều phối xe», «Đề nghị chuyển khách»);
//   - khung hoãn: `nemHoan` nêu MỌI phép so đã hoãn (bản đợt B chỉ nêu cái đầu); bước 1 hoãn cả axe để các phép so sau axe vẫn chạy và được nêu. Bước vẫn ✗ nếu bất kỳ
//     phép so nào đỏ.
// CÒN ĐỎ, KHÔNG SỬA PHÉP SO (lỗi trợ năng thật của trang, có từ trước đợt B): axe `label-content-name-mismatch` (serious) — thẻ chặng `.dp-leg` và khối chuyến `.dp-khoi`
// có tên đọc (`aria-label`) không chứa chữ đang hiện trên nút (web/dieu-phoi.ts `theChang`, `khoi`) ⇒ bước 1 (1040) và bước 6 (390). Kết quả: README-kich-ban.md cùng thư mục.
// ---- phần dưới: chú thích của bản đợt B ----
// Bản chép đợt B khung gốc (24/11/2026) của docs/evidence/2026-09-29-adr-0049/kich-ban/dieu-phoi-smoke.mjs — chỉ đổi bộ chọn theo khung gốc (bảng ở
//   docs/evidence/2026-11-24-khung-goc-dot-b/README-kich-ban-dieu-phoi.md): dải số `#dp-so > div` (dt/dd, nhãn viết thường); loại việc Cần xử lý viết thường; nút `.nut`;
//   câu rỗng `.rong`; điện thoại không còn dải số riêng (#dp-so-m / #dp-so-phu). Thư viện: bản chép ./dp-lib.mjs (vcSub đọc thanh bên mới).
// B1 — V1 Điều phối xe (/dieu-phoi) cho VĂN PHÒNG + mục menu "Vận chuyển › Điều phối xe" (Q-B-4). ADR-0049 V1 (route 1, 5, 40), ADR-0050; bản vẽ
// docs/design/van-chuyen-dieu-phoi/project/01 Dieu phoi xe.dc.html (1a–1g) + dp-chua-xep, dp-dong-thoi-gian, dp-can-xu-ly; bản đối chiếu DOI-CHIEU-2026-09-29.md
// 2.1, 2.13 (không nút "Phá lệ" đứng riêng — phá lệ qua 409 `canQuyen`), H6, H7 (không "Gọi tài xế"), H8, H14, Q2 (không "Đã gọi báo"), mục 4.
// Khoá theo mốc: chỉ theo cờ `khoaMoc` của máy chủ (không tô vùng khoá theo giờ hiện tại). Vạch bây giờ / mốc: kiểm ở test thuần (dữ liệu thử không ở hôm nay).
// Chạy từ GỐC repo, sau `npm run build:web` (không cần mạng ngoài):
//   AXE_JS=<…/axe.min.js> CHROME_BIN=docs/evidence/2026-09-20-a2/kich-ban/chrome-wrap.sh OUT=<thư mục ảnh> node docs/evidence/2026-09-29-adr-0049/kich-ban/dieu-phoi-smoke.mjs
// Kho cookie của Chrome dùng CHUNG: Bán hàng → Quản trị → Kế toán (trang mở sau cùng là của Kế toán).
import { randomUUID } from "node:crypto";
import {
  ACCOUNTS, CHU, DESK, MOB, apiCalls, assert, axe, axeNote, boDem, click, dungDuLieuDieuPhoi, dungMoiTruong, noCode, noOverflowX, shotFull, shotView, shown, sleep, txt,
  typeInto, vcSub,
} from "../../2026-11-24-khung-goc-dot-b/kich-ban/dp-lib.mjs"; // [06/12] thư viện bản chép đợt B (vcSub đọc thanh bên mới), dùng nguyên

const { env, call } = await dungMoiTruong([CHU]);
const b = boDem("DIEU PHOI SMOKE");
const d = await dungDuLieuDieuPhoi(env, call);
// T5: chuyến trống giữa buổi cho chặng O5 (11:00) — XE_A (rảnh 09:30–14:30), Cường (xong T2 lúc 09:30, đủ 30 phút nghỉ).
const t5 = await call(ACCOUNTS.admin, "POST", "/api/van-chuyen/chuyen", { requestId: randomUUID(), xeId: d.XE_A.id, taiXePartyId: d.CUONG.partyId, batDau: { ngay: d.NGAY_XA, gio: "10:30" }, ketThuc: { ngay: d.NGAY_XA, gio: "12:30" } });
assert.equal(t5.status, 201, `tạo T5: ${t5.text}`);
const T5 = t5.json.chuyen;

const cho = (p) => p.waitFor(`!document.getElementById('dp-trang').hidden && !!document.querySelector('#dp-cot-xe .dp-tl-card')`, "bảng điều phối dựng xong");
const ghi = (p) => apiCalls(p).filter((r) => r.method !== "GET" && r.path.startsWith("/api/van-chuyen/chuyen"));
// Đợt B: ô số là <div><dt>nhãn</dt><dd>số<span class="o-phu">phụ</span></dd></div> — ghép từng phần bằng một dấu cách (innerText dính "42 bị giữ" vì không có khoảng trắng giữa số và phần phụ).
const soLieu = `[...document.querySelectorAll('#dp-so > div')].map((s) => [s.querySelector('dt'), ...s.querySelector('dd').childNodes].map((n) => n.textContent.replace(/\\s+/g, ' ').trim()).filter(Boolean).join(' '))`;
const the = `[...document.querySelectorAll('#dp-cot-chua-xep .dp-leg')].map((x) => ({ tag: x.tagName, text: x.innerText.replace(/\\s+/g, ' ').trim() }))`;
const khoi = `[...document.querySelectorAll('.dp-khoi')].map((k) => ({ id: k.dataset.chuyen, cls: [...k.classList].filter((c) => c.startsWith('is-')).join(' '), label: k.getAttribute('aria-label') }))`;
const hang = `[...document.querySelectorAll('.dp-tl-hang .dp-tl-nhan')].map((x) => x.innerText.replace(/\\s+/g, ' ').trim())`;
const viec = `[...document.querySelectorAll('#dp-cot-can-xu-ly .dp-cxl')].map((x) => ({ loai: x.querySelector('.dp-cxl-loai').innerText.trim(), tieuDe: x.querySelector('.dp-cxl-tieu-de').innerText.trim(), ai: x.querySelector('.dp-cxl-ai').innerText.trim(), khoa: x.querySelector('.dp-cxl-khoa')?.innerText.trim() ?? null, nut: [...x.querySelectorAll('.dp-cxl-actions .dp-cxl-btn')].map((n) => n.innerText.trim()) }))`;
const moThe = (legId) => click(`#dp-cot-chua-xep .dp-leg[data-leg="${legId}"]`);
const keoTha = (legId, chuyenId) => `(() => {
  const leg = document.querySelector('.dp-leg[data-leg="${legId}"]'); const blk = document.querySelector('.dp-khoi[data-chuyen="${chuyenId}"]');
  if (!leg || !blk) return false;
  const dt = new DataTransfer();
  leg.dispatchEvent(new DragEvent('dragstart', { bubbles: true, cancelable: true, dataTransfer: dt }));
  const over = new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: dt }); blk.dispatchEvent(over);
  const ok = over.defaultPrevented;
  blk.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt }));
  leg.dispatchEvent(new DragEvent('dragend', { bubbles: true, dataTransfer: dt }));
  return ok;
})()`;
const CAM = ["Gọi tài xế", "Đã gọi báo", "Phá lệ", "Điều chỉnh khẩn cấp"]; // ADR-0104 Đ1: cũng không có nút "Điều chỉnh khẩn cấp" đứng riêng (2.13)
const khongNutCam = async (p) => {
  const nut = await p.ev(`[...document.querySelectorAll('main button, main a.nut')].map((x) => x.innerText.trim())`);
  for (const c of CAM) assert.ok(!nut.includes(c), `không nút "${c}" (H7 / Q2 / 2.13): ${JSON.stringify(nut)}`);
};
/** Đợt B (24/11): phép so ĐỎ SẴN — đã đỏ khi chạy bản cũ của kịch bản trên mã TRƯỚC đợt B (e984cb74f): menu thanh bên đổi 15/10 + đợt 0; thứ tự hộp xếp đổi ở C3
 *  12/10 ("chuyến hợp lên đầu"); axe `label-content-name-mismatch` ở `.dp-leg` 390. HOÃN tới cuối bước (không bỏ): các phép so sau nó vẫn chạy, bước vẫn ✗ nếu nó đỏ. */
const hoan = async (ds, fn) => { try { await fn(); } catch (e) { ds.push(e); } };
// [06/12] Nêu MỌI phép so đã hoãn (bản đợt B chỉ ném cái đầu, các phép so đỏ sau bị che).
const nemHoan = (ds) => { if (ds.length) throw ds.length === 1 ? ds[0] : new Error(ds.map((e, i) => `(${i + 1}/${ds.length}) ${String(e?.message ?? e)}`).join("\n")); };

try {
  // ---- Bán hàng, máy tính ------------------------------------------------------------------------------------------------------------------------------------
  const p = await env.as(ACCOUNTS.salesA, `/dieu-phoi?ngay=${d.NGAY_XA}`, DESK);

  await b.step("1", `1a 1040 Bán hàng: đầu trang (ngày, "+ Chuyến mới"), dải số liệu, ba cột; menu "Vận chuyển › Điều phối xe" đang sáng; không nút Gọi / Đã gọi báo / Phá lệ${axeNote()}`, async () => {
    await cho(p);
    const san1 = [];
    assert.equal(await p.ev(txt("#dp-title")), "Điều phối xe");
    assert.equal(await p.ev(`document.querySelector('#dp-ngay').value`), d.NGAY_XA);
    assert.match(await p.ev(txt("#dp-ngay-nhan")), /^(Thứ (Hai|Ba|Tư|Năm|Sáu|Bảy)|Chủ nhật)$/);
    assert.equal(await p.ev(`document.querySelector('#dp-moi').getAttribute('href')`), `/chuyen-sua?ngay=${d.NGAY_XA}`);
    assert.ok(await p.ev(shown("#dp-moi")));
    assert.deepEqual(await p.ev(soLieu), ["Lượt đưa đón 4", "Đã xếp 3", "Chưa xếp 1", "Chuyến 4 2 bị giữ", `Cần xử lý ${await p.ev(`document.querySelectorAll('#dp-cot-can-xu-ly .dp-cxl').length`)}`, "Chưa xác nhận 0"]);
    assert.equal(await p.ev(shown("#dp-tabs")), false, "máy tính: không thẻ");
    for (const c of ["#dp-cot-chua-xep", "#dp-cot-xe", "#dp-cot-can-xu-ly"]) assert.ok(await p.ev(shown(c)), c);
    const nav = await p.ev(vcSub);
    await hoan(san1, () => assert.deepEqual(nav.items, ["Điều phối xe", "Xe đang chạy"], "Bán hàng: nhóm Vận chuyển chỉ có Điều phối xe + Xe đang chạy (Đợt 5)"));
    await hoan(san1, () => assert.equal(nav.current, "Điều phối xe"));
    assert.deepEqual(await p.ev(the), [{ tag: "BUTTON", text: `11:00 Mường Thanh Luxury → nơi trả chưa chốt ${d.O5.ma} · 5 khách` }], "máy tính: không hiện nút viên 'Xếp vào chuyến…'");
    assert.equal(await p.ev(txt("#dp-cot-chua-xep .dp-col-note")), "Kéo lượt đưa đón thả vào một chuyến, hoặc bấm vào lượt để chọn chuyến");
    assert.deepEqual(await p.ev(hang), ["79A-111.11 15 chỗ Nguyễn Văn An, Phạm Văn Cường", "79A-222.22 29 chỗ Phạm Văn Cường", "79A-333.33 15 chỗ"]);
    assert.equal(await p.ev(txt(".dp-tl-nhom-t")), "XE CÔNG TY");
    const k = await p.ev(khoi);
    // [06/12] Gói A+C Vận chuyển, mục C3 (12/10, lên production bản 1.88): khối chuyến lên kế hoạch / đang chạy mang thêm lớp mức tải `is-tai-<mức>` (web/dieu-phoi.ts
    // `lopTai`, luật `mucTai`: 0 khách = trống, dưới 80% số chỗ = thoáng). T1 3/15, T3 4/15, T2 2/29 ⇒ thoáng; T5 0/15 ⇒ trống. Chuyến bị giữ vẫn là chuyến lên kế hoạch nên có lớp mức tải.
    await hoan(san1, () => assert.deepEqual(k.map((x) => [x.id, x.cls]), [[d.T1.id, "is-plan is-tai-thoang"], [T5.id, "is-plan is-tai-trong"], [d.T3.id, "is-held is-tai-thoang"], [d.T2.id, "is-held is-tai-thoang"]]));
    const v = await p.ev(viec);
    const giu = v.filter((x) => x.loai === "Chuyến bị giữ");
    assert.deepEqual(giu.map((x) => [x.tieuDe, x.ai, x.nut]), [
      [`${d.T2.ma} · 07:30 · 79A-222.22`, "Ai xử lý: Văn phòng, Quản trị, Toàn quyền", []], // ADR-0184 P3, P10: xe thiếu Kiểm định / Bảo hiểm → mã giữ DIEU_KIEN_GIAY_TO_XE_TOAN_QUYEN, «Quản trị, Toàn quyền»; chữ gom theo vai (Văn phòng → Quản trị → Toàn quyền)
      [`${d.T3.ma} · 14:30 · 79A-111.11`, "Ai xử lý: Văn phòng", ["Cập nhật điểm theo đơn"]],
    ]);
    assert.ok(!v.some((x) => x.tieuDe.startsWith(`${d.T3.ma} · TD-`)), "không mục 'nơi hẹn khác điểm' trùng với chuyến bị giữ");
    assert.equal(await p.ev(`!!document.querySelector('.dp-readonly')`), false);
    await khongNutCam(p);
    assert.equal(await p.ev(noCode), "");
    assert.ok(await p.ev(noOverflowX));
    // [06/12] Hoãn cả axe (không bỏ): axe đang đỏ vì lỗi trợ năng thật của trang (`.dp-leg`, `.dp-khoi` — xem đầu tệp); hoãn để ảnh và mọi phép so khác vẫn chạy, bước vẫn ✗.
    await hoan(san1, () => axe(p, "điều phối 1040 Bán hàng"));
    await shotFull(p, "b1-dieu-phoi-ban-hang-may-tinh.png");
    nemHoan(san1);
  });

  await b.step("2", `bấm khối ${d.T3.ma} → thẻ "đang chọn" (xe · tài xế · giờ · tải, tuyến, "Mở chuyến", "Cập nhật điểm theo đơn") → bấm cập nhật → dải kết quả, chuyến hết bị giữ, mục Cần xử lý biến mất`, async () => {
    // Cuộn tới khối 14:30 (nằm ngoài khung khi mới mở ở cột giữa ~350px) rồi bấm: vẽ lại KHÔNG được kéo khung về chuyến đầu ngày.
    const trongKhung = (id) => `(() => { const c = document.querySelector('.dp-tl-cuon').getBoundingClientRect(); const k = document.querySelector('.dp-khoi[data-chuyen="${id}"]').getBoundingClientRect(); return k.left >= c.left - 1 && k.right <= c.right + 1; })()`;
    await p.ev(`(() => { const c = document.querySelector('.dp-tl-cuon'); const k = document.querySelector('.dp-khoi[data-chuyen="${d.T3.id}"]'); c.scrollLeft = k.offsetLeft - 40; return true; })()`);
    assert.ok(await p.ev(trongKhung(d.T3.id)), "khối 14:30 trong khung trước khi bấm");
    await p.ev(click(`.dp-khoi[data-chuyen="${d.T3.id}"]`));
    await p.waitFor(`!!document.querySelector('.dp-chon')`, "thẻ đang chọn");
    await sleep(300);
    assert.ok(await p.ev(trongKhung(d.T3.id)), "sau khi bấm (vẽ lại), khối vừa chọn vẫn trong khung — không nhảy về chuyến đầu ngày");
    assert.equal(await p.ev(`document.querySelector('.dp-khoi[data-chuyen="${d.T3.id}"]').getAttribute('aria-pressed')`), "true");
    assert.equal(await p.ev(txt(".dp-chon-head")), `${d.T3.ma} Bị giữ Đang chọn`);
    assert.equal(await p.ev(txt(".dp-chon-line")), "79A-111.11 · 15 chỗ · Nguyễn Văn An · 14:30–16:30 · tải 4/15");
    assert.equal(await p.ev(txt(".dp-route")), "Novotel Nha Trang ► Bến tàu du lịch Nha Trang");
    assert.equal(await p.ev(`document.querySelector('.dp-chon [data-action="mo-chuyen"]').getAttribute('href')`), `/chuyen?id=${d.T3.id}`);
    await p.ev(click('.dp-chon [data-action="cap-nhat-diem"]'));
    await p.waitFor(`!!document.querySelector('#dp-banner .dp-banner-ok')`, "dải đã cập nhật");
    assert.equal(await p.ev(txt("#dp-banner .dp-banner-ok .banner-title")), `Đã cập nhật điểm theo đơn — ${d.T3.ma}`);
    await p.waitFor(`document.querySelector('.dp-khoi[data-chuyen="${d.T3.id}"]').classList.contains('is-plan')`, "T3 hết bị giữ");
    assert.ok(!(await p.ev(viec)).some((x) => x.tieuDe.startsWith(d.T3.ma)));
    assert.equal(await p.ev(txt(".dp-chon-head")), `${d.T3.ma} Đã lên kế hoạch Đang chọn`, "vẫn chọn chuyến sau khi tải lại");
    assert.deepEqual(Object.keys(JSON.parse(ghi(p).at(-1).body)).sort(), ["requestId", "version"]);
    await shotFull(p, "b1-dieu-phoi-chon-chuyen-may-tinh.png");
  });

  await b.step("3", `bấm thẻ chặng O5 → hộp "Xếp vào chuyến" (chỉ chuyến lên kế hoạch, theo giờ; nút khoá tới khi chọn) → xếp 3/5 vào ${T5.ma} (tách đoàn) → thẻ còn "còn 2/5"${axeNote()}`, async () => {
    await p.ev(moThe(d.O5.legId));
    await p.waitFor(`!!document.querySelector('[data-action="xep-gui"]')`, "hộp xếp mở");
    await sleep(600);
    assert.equal(await p.ev(txt(".dp-sheet-xep .sheet-title")), "Xếp vào chuyến");
    assert.equal(await p.ev(txt(".dp-sheet-xep .dp-sheet-sum")), `11:00 · Mường Thanh Luxury → nơi trả chưa chốt ${d.O5.ma} · 5 khách chưa xếp`);
    const ds = await p.ev(`[...document.querySelectorAll('.dp-sheet-xep .vc-reason')].map((x) => x.innerText.replace(/\\s+/g, ' ').trim())`);
    assert.equal(ds.length, 4, JSON.stringify(ds));
    const san3 = [];
    // [06/12] C32 (gói A+C Vận chuyển, mục C3 — lên production bản 1.88; luật thuần `luaChonChuyenXep` của src/shared/dieu-phoi-loc.ts): chuyến hợp (không đầy, giờ hẹn
    // trong khung) lên đầu, rồi chuyến chỉ lệch giờ (chữ «giờ hẹn ngoài khung giờ chuyến» — chỉ nhắc, ADR-0096 Đ3.5), rồi chuyến đầy («đầy» / «chỉ còn N chỗ»); trong mỗi
    // hạng giữ thứ tự giờ xuất bến. Thay phép so «đúng thứ tự giờ» của bản cũ (đỏ từ C3, 12/10). Thêm: ở dữ liệu thử chỉ T5 (10:30–12:30, giờ hẹn O5 11:00) là chuyến
    // hợp ⇒ T5 đứng đầu.
    const hang = (x) => (/(^| )đầy( |$)|chỉ còn \d+ chỗ/.test(x) ? 2 : /giờ hẹn ngoài khung giờ chuyến/.test(x) ? 1 : 0);
    await hoan(san3, () => assert.ok(ds.every((x, i, a) => i === 0 || hang(a[i - 1]) < hang(x) || (hang(a[i - 1]) === hang(x) && a[i - 1].split(" · ")[1] <= x.split(" · ")[1])), `chuyến hợp lên đầu, trong hạng theo giờ: ${JSON.stringify(ds)}`));
    await hoan(san3, () => assert.ok(ds[0].startsWith(`${T5.ma} · `) && hang(ds[0]) === 0, `chuyến hợp ${T5.ma} đứng đầu: ${JSON.stringify(ds)}`));
    assert.ok(ds.includes(`${T5.ma} · 10:30–12:30 · 79A-111.11 · tải 0/15`), JSON.stringify(ds));
    assert.equal(await p.ev(`document.querySelector('[data-action="xep-gui"]').disabled`), true);
    assert.equal(await p.ev(`document.querySelector('#dp-xep-so').value`), "5");
    assert.equal(await p.ev(txt("#dp-xep-so-hint")), "Ít hơn 5 là tách đoàn — số còn lại ở cột “Chưa xếp”.");
    await axe(p, "hộp xếp 1040");
    await p.ev(click(`.dp-sheet-xep .vc-reason[data-code="${T5.id}"]`));
    await p.ev(typeInto("#dp-xep-so", "3"));
    await shotView(p, "b1-xep-vao-chuyen-may-tinh.png");
    await p.ev(click('[data-action="xep-gui"]'));
    // Cảnh báo sớm lúc xếp (kế hoạch 2026-10-01 — chỉ nhắc, không chặn): O5 chưa chốt nơi trả → dải VÀNG "Đã xếp…" kèm câu nhắc, không dải xanh.
    await p.waitFor(`${txt("#dp-banner .banner-warning .banner-title")} === 'Đã xếp 3 khách vào ${T5.ma}'`, "dải đã xếp (cảnh báo)");
    assert.deepEqual(await p.ev(`[...document.querySelectorAll('#dp-banner .banner-warning li')].map((x) => x.innerText.trim())`), [
      `Lượt đưa đón chưa có nơi trả: ${d.O5.ma} — cần bổ sung ở đơn trước khi xe chạy.`, `Còn 2 khách của ${d.O5.ma} ở cột “Chưa xếp”.`,
    ]);
    assert.equal(await p.ev(`!!document.querySelector('#dp-banner .dp-banner-ok')`), false, "không dải xanh khi có cảnh báo");
    await shotView(p, "b1-xep-canh-bao-noi-tra-may-tinh.png");
    assert.match((await p.ev(the))[0].text, new RegExp(`${d.O5.ma} · còn 2/5 khách$`));
    const body = JSON.parse(ghi(p).at(-1).body);
    assert.deepEqual({ ...body, requestId: "x" }, { requestId: "x", version: T5.version, chang: [{ legId: d.O5.legId, soSuat: 3 }] });
    // Chọn chuyến vừa xếp; O5 chưa chốt nơi trả nên máy chủ giữ chuyến — thẻ nêu nguyên câu lý do.
    assert.equal(await p.ev(txt(".dp-chon-head")), `${T5.ma} Bị giữ Đang chọn`, "chọn chuyến vừa xếp");
    assert.ok((await p.ev(txt(".dp-chon-giu"))).length > 0);
    nemHoan(san3);
  });

  await b.step("4", `kéo thẻ O5 (còn 2) thả vào khối ${T5.ma} → hộp xếp mở với ${T5.ma} đã chọn → xếp nốt → cột Chưa xếp trống`, async () => {
    assert.equal(await p.ev(keoTha(d.O5.legId, T5.id)), true, "khối chuyến lên kế hoạch nhận thả");
    await p.waitFor(`!!document.querySelector('[data-action="xep-gui"]')`, "hộp xếp mở");
    assert.equal(await p.ev(`document.querySelector('.dp-sheet-xep .vc-reason[aria-checked="true"]')?.dataset.code`), T5.id);
    assert.equal(await p.ev(`document.querySelector('[data-action="xep-gui"]').disabled`), false);
    assert.equal(await p.ev(`document.querySelector('#dp-xep-so').value`), "2");
    await p.ev(click('[data-action="xep-gui"]'));
    await p.waitFor(`${txt("#dp-banner .banner-warning .banner-title")} === 'Đã xếp 2 khách vào ${T5.ma}'`, "dải đã xếp (cảnh báo)");
    assert.deepEqual(await p.ev(`[...document.querySelectorAll('#dp-banner .banner-warning li')].map((x) => x.innerText.trim())`), [`Lượt đưa đón chưa có nơi trả: ${d.O5.ma} — cần bổ sung ở đơn trước khi xe chạy.`]);
    // [06/12] Trang hiện dải «Đã xếp …» rồi mới tải lại lịch (`xong()` của web/dieu-phoi.ts: `baoKetQua` trước `await nap()`): đọc cột ngay sau dải là đọc cột CŨ. Chờ cột
    // vẽ lại (tối đa 10 giây) rồi so đúng câu như bản cũ — không nới phép so.
    await p.waitFor(`!!document.querySelector('#dp-cot-chua-xep .rong')`, "cột Chưa xếp vẽ lại sau khi xếp nốt", 10000);
    assert.equal(await p.ev(txt("#dp-cot-chua-xep .rong")), "Không còn lượt đưa đón nào chưa xếp.");
    assert.equal((await p.ev(soLieu))[2], "Chưa xếp 0");
  });

  // ADR-0104 Đ1 (NỚI có tên, 2026-10-08): vượt mốc là điều chỉnh khẩn cấp — Bán hàng có ô trip.urgent_adjust: chặng quá mốc KHÔNG còn dòng khoá; xếp vào chuyến
  // đang khoá → máy chủ 409 lớp KHAN_CAP canQuyen đúng → hộp "Điều chỉnh khẩn cấp" (Bán hàng chỉ mở rồi đóng; Quản trị gửi thật ở bước 7).
  await b.step("5", "ngày trong vùng khoá (Bán hàng): đổi ngày bằng ô ngày → địa chỉ đổi; chặng 'Quá mốc' ở Cần xử lý KHÔNG dòng khoá (ADR-0104 Đ1); khối chuyến mang ổ khoá theo khoaMoc; xếp vào chuyến đang khoá → máy chủ đòi điều chỉnh khẩn cấp → hộp 'Điều chỉnh khẩn cấp' (đóng, không gửi)", async () => {
    await p.ev(typeInto("#dp-ngay", d.NGAY_KHOA));
    await p.waitFor(`location.search === '?ngay=${d.NGAY_KHOA}' && !!document.querySelector('.dp-khoi[data-chuyen="${d.T4.id}"]')`, "sang ngày khoá");
    assert.match(await p.ev(txt("#dp-ngay-nhan")), / · ngày mai$/);
    assert.match((await p.ev(the))[0].text, /^10:00 Quá hạn chốt Citadines Bayfront → Bến tàu du lịch Nha Trang/);
    const q = (await p.ev(viec)).find((x) => x.loai === "Lượt đưa đón quá hạn chốt");
    assert.deepEqual([q.tieuDe, q.khoa, q.nut], ["10:00 · Citadines Bayfront → Bến tàu du lịch Nha Trang", null, []]);
    assert.match((await p.ev(khoi)).find((x) => x.id === d.T4.id).label, /đang khoá$/);
    await p.ev(moThe(d.O4.legId));
    await p.waitFor(`!!document.querySelector('[data-action="xep-gui"]')`, "hộp xếp mở");
    await p.ev(click(`.dp-sheet-xep .vc-reason[data-code="${d.T4.id}"]`));
    assert.equal(await p.ev(txt(".dp-sheet-xep .dg-lock-note")), "Chuyến đã vào vùng khoá trước giờ xe chạy — khi xếp, bạn sẽ chọn lý do điều chỉnh khẩn cấp.");
    assert.equal(await p.ev(txt(`.dp-sheet-xep .vc-reason[data-code="${d.T4.id}"] .dp-radio-sub`)), "đang khoá");
    await p.ev(click('[data-action="xep-gui"]'));
    await p.waitFor(`!!document.querySelector('[data-action="pha-le-gui"]') && !document.querySelector('[data-action="xep-gui"]')`, "hộp điều chỉnh khẩn cấp thay hộp xếp");
    await sleep(600);
    assert.equal(await p.ev(txt('[data-action="pha-le-gui"]')), "Điều chỉnh khẩn cấp và xếp");
    assert.equal(await p.ev(txt("#dp-pha-le-label")), "Lý do điều chỉnh khẩn cấp");
    assert.match(await p.ev(txt(".dp-sheet-pha-le")), /Việc điều chỉnh khẩn cấp ghi vào nhật ký chuyến kèm tên bạn\./);
    assert.doesNotMatch(await p.ev(txt(".dp-sheet-pha-le")), /Phá lệ|Quản trị/);
    await shotView(p, "b1-khan-cap-xep-ban-hang-may-tinh.png");
    await p.ev(`[...document.querySelectorAll('.dp-sheet-pha-le button')].find((x) => x.innerText.trim() === 'Đóng').click()`);
    await p.waitFor(`!document.querySelector('[data-action="pha-le-gui"]')`, "đóng hộp, không gửi");
    assert.equal(ghi(p).filter((r) => r.path.endsWith("/phan-bo") && JSON.parse(r.body).phaLe).length, 0, "Bán hàng đóng hộp: không lệnh kèm lý do");
    await khongNutCam(p);
    assert.equal(await p.ev(noCode), "");
  });
  await p.close();

  // ---- Bán hàng, điện thoại ----------------------------------------------------------------------------------------------------------------------------------
  const pa = await env.as(ACCOUNTS.salesA, "/account", MOB);
  await b.step("6a", "390 Bán hàng trang Tôi: nhóm VẬN CHUYỂN có đúng một dòng 'Điều phối xe'", async () => {
    await pa.waitFor(`!!document.querySelector('#vc-links')`, "nhóm Vận chuyển");
    assert.deepEqual(await pa.ev(`[...document.querySelectorAll('#vc-links .row-link')].map((a) => [a.innerText.trim(), a.getAttribute('href')])`), [["Điều phối xe", "/dieu-phoi"], ["Xe đang chạy", "/xe-dang-chay"]]); // + Xe đang chạy (Đợt 5)
    assert.equal(await pa.ev(txt("#vc-eyebrow")), "VẬN CHUYỂN");
  });
  await pa.close();
  const pm = await env.as(ACCOUNTS.salesA, `/dieu-phoi?ngay=${d.NGAY_KHOA}`, MOB);
  await b.step("6", `1b–1d 390 Bán hàng: ba thẻ (tablist, phím mũi tên), mỗi lúc một cột; dải số liệu 4 ô; dòng thời gian cuộn ngang TRONG thẻ, trang không tràn${axeNote()}`, async () => {
    await cho(pm);
    const tabs = await pm.ev(`[...document.querySelectorAll('#dp-tabs [role=tab]')].map((t) => ({ t: t.innerText.replace(/\\s+/g, ' ').trim(), sel: t.getAttribute('aria-selected') }))`);
    assert.deepEqual(tabs.map((x) => x.sel), ["true", "false", "false"]);
    assert.deepEqual(tabs.map((x) => x.t.replace(/ \d+$/, "")), ["Chưa xếp", "Xe", "Cần xử lý"]);
    assert.ok(await pm.ev(shown("#dp-cot-chua-xep")));
    assert.equal(await pm.ev(shown("#dp-cot-xe")), false);
    // Đợt B (đổi có chủ ý, chủ duyệt ảnh): khung gốc bỏ dải số riêng của điện thoại (#dp-so-m 4 ô, #dp-so-phu); một dải số chung #dp-so hiện ở mọi khổ.
    assert.equal(await pm.ev(shown("#dp-so")), true);
    assert.equal(await pm.ev(`document.querySelectorAll('#dp-so > div').length`), 6);
    assert.equal(await pm.ev(txt(".dp-leg .dp-leg-pill")), "Xếp vào chuyến…", "điện thoại: thẻ chặng có nút viên (bản vẽ 1b)");
    assert.equal(await pm.ev(shown(".dp-chi-may-tinh")), false, "điện thoại: không câu 'Kéo chặng thả…'");
    assert.equal(await pm.ev(`[...document.querySelectorAll('#dp-so > div')][2].querySelector('dd .o-phu')?.innerText.trim() ?? null`), "1 quá hạn chốt", "ô Chưa xếp: câu hạn chốt (trước ở #dp-so-phu)");
    assert.ok(await pm.ev(noOverflowX));
    const san6 = [];
    await hoan(san6, () => axe(pm, "điều phối 390 Chưa xếp"));
    await shotFull(pm, "b1-dieu-phoi-chua-xep-dien-thoai.png");
    await pm.ev(`document.querySelector('#dp-tab-chua-xep').focus()`);
    await pm.ev(`document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))`);
    await pm.waitFor(`document.querySelector('#dp-tab-xe').getAttribute('aria-selected') === 'true' && document.activeElement.id === 'dp-tab-xe'`, "phím → sang thẻ Xe");
    assert.ok(await pm.ev(shown("#dp-cot-xe")));
    assert.equal(await pm.ev(shown("#dp-cot-chua-xep")), false);
    assert.ok(await pm.ev(`(() => { const c = document.querySelector('.dp-tl-cuon'); return c.scrollWidth > c.clientWidth; })()`), "dòng thời gian cuộn ngang");
    assert.ok(await pm.ev(noOverflowX), "trang không tràn ngang");
    await hoan(san6, () => axe(pm, "điều phối 390 Xe")); // đỏ sẵn (suy ra): `.dp-khoi` aria-label không đổi ở đợt B
    await shotFull(pm, "b1-dieu-phoi-xe-dien-thoai.png");
    await pm.ev(click("#dp-tab-can-xu-ly"));
    assert.ok(await pm.ev(shown("#dp-cot-can-xu-ly")));
    await shotFull(pm, "b1-dieu-phoi-can-xu-ly-dien-thoai.png");
    assert.equal(await pm.ev(noCode), "");
    nemHoan(san6);
  });
  await pm.close();

  // ---- Quản trị, máy tính ------------------------------------------------------------------------------------------------------------------------------------
  const q = await env.as(ACCOUNTS.admin, `/dieu-phoi?ngay=${d.NGAY_KHOA}`, DESK);
  await b.step("7", `1f 1040 Quản trị: menu Vận chuyển đủ mục (Điều phối xe đầu); chặng quá mốc KHÔNG dòng khoá, KHÔNG nút vượt luật riêng; xếp vào chuyến đang khoá → hộp "Điều chỉnh khẩn cấp" (ADR-0104 Đ1) → "Điều chỉnh khẩn cấp và xếp" gửi lại kèm phaLe`, async () => {
    await cho(q);
    const san7 = [];
    const nav = await q.ev(vcSub);
    // [06/12] Menu theo việc (đặc tả 2026-10-14-menu-may-tinh-viec-cua-ban, chủ duyệt 14/10): «Xe», «Lịch xe bận», «Sắp hết hạn» gom thành «Xe & giấy tờ»; «Bảng giá thuê
    // xe», «Bảng kê chi phí xe» gom thành «Giá & chi phí»; «Loại giấy tờ xe», «Lý do điều phối» sang nhóm Thiết lập. Đợt 0 khung chung (đặc tả 2026-10-28, chủ duyệt 28/10,
    // khối K3): «Đề nghị chuyển khách» (gói A5, ô trip.override) nằm trong nút gập «Điều phối», liền sau «Điều phối xe». Đối chiếu bảng THANH_BEN của
    // src/shared/muc-giao-dien.ts cho bộ quyền ADMIN. Vẫn so ĐÚNG cả danh sách.
    await hoan(san7, () => assert.deepEqual(nav.items, ["Điều phối xe", "Đề nghị chuyển khách", "Xe đang chạy", "Xe & giấy tờ", "Giá & chi phí"]));
    await hoan(san7, () => assert.equal(nav.current, "Điều phối xe"));
    const qm = (await q.ev(viec)).find((x) => x.loai === "Lượt đưa đón quá hạn chốt");
    assert.deepEqual([qm.khoa, qm.nut], [null, []]);
    await khongNutCam(q);
    await q.ev(moThe(d.O4.legId));
    await q.waitFor(`!!document.querySelector('[data-action="xep-gui"]')`, "hộp xếp mở");
    await q.ev(click(`.dp-sheet-xep .vc-reason[data-code="${d.T4.id}"]`));
    assert.equal(await q.ev(txt(".dp-sheet-xep .dg-lock-note")), "Chuyến đã vào vùng khoá trước giờ xe chạy — khi xếp, bạn sẽ chọn lý do điều chỉnh khẩn cấp.");
    await q.ev(click('[data-action="xep-gui"]'));
    await q.waitFor(`!!document.querySelector('[data-action="pha-le-gui"]') && !document.querySelector('[data-action="xep-gui"]')`, "hộp phá lệ thay hộp xếp");
    await sleep(600);
    assert.equal(await q.ev(txt('[data-action="pha-le-gui"]')), "Điều chỉnh khẩn cấp và xếp");
    assert.match(await q.ev(txt(".dp-sheet-pha-le .dp-sheet-sum")), new RegExp(`^Xếp lượt đưa đón 10:00 · Citadines Bayfront → Bến tàu du lịch Nha Trang ${d.O4.ma} · 2 khách → vào ${d.T4.ma} \\(xe chạy 10:00\\)`));
    await axe(q, "hộp phá lệ xếp 1040");
    await shotView(q, "b1-pha-le-xep-may-tinh.png");
    await q.ev(click('.dp-sheet-pha-le .vc-reason[data-code="PHA_LE_DON_GAP"]'));
    await q.ev(click('[data-action="pha-le-gui"]'));
    await q.waitFor(`${txt("#dp-banner .dp-banner-ok .banner-title")} === 'Đã xếp 2 khách vào ${d.T4.ma}'`, "đã xếp");
    const xep = ghi(q).filter((r) => r.path.endsWith("/phan-bo")).map((r) => JSON.parse(r.body));
    assert.equal(xep.length, 2);
    assert.equal(xep[0].phaLe, undefined);
    assert.deepEqual(xep[1].phaLe, { lyDo: "PHA_LE_DON_GAP" });
    assert.notEqual(xep[0].requestId, xep[1].requestId);
    assert.equal(await q.ev(txt("#dp-cot-chua-xep .rong")), "Không còn lượt đưa đón nào chưa xếp.");
    await shotFull(q, "b1-dieu-phoi-quan-tri-may-tinh.png");
    nemHoan(san7);
  });
  await q.close();

  // ---- Tài xế (không có ô trip.view không ngữ cảnh) — kiểm độc lập K2b T1 -------------------------------------------------------------------------------------
  const tx = await env.as(d.AN.account, `/dieu-phoi?ngay=${d.NGAY_XA}`, DESK);
  await b.step("7b", "K2b T1: tài xế gõ thẳng /dieu-phoi → câu từ chối, KHÔNG ô ngày / nút đổi ngày; bấm đổi ngày (nếu còn) cũng KHÔNG gọi /api/van-chuyen/*", async () => {
    await tx.waitFor(`!document.getElementById('error').hidden`, "câu từ chối");
    assert.equal(await tx.ev(txt("#error")), "Tài khoản này không xem được lịch xe.");
    assert.equal(await tx.ev(shown("#dp-sau")), false, "không nút đổi ngày");
    assert.equal(await tx.ev(shown("#dp-moi")), false);
    await tx.ev(`document.getElementById('dp-sau').click(), true`);
    await sleep(800);
    assert.deepEqual(apiCalls(tx).filter((r) => r.path.startsWith("/api/van-chuyen")).map((r) => r.path), [], "không lời gọi lịch xe nào");
  });
  await tx.close();

  // ---- Kế toán (chỉ xem) ---------------------------------------------------------------------------------------------------------------------------------------
  const k = await env.as(ACCOUNTS.accounting, `/dieu-phoi?ngay=${d.NGAY_XA}`, DESK);
  await b.step("8", `1e Kế toán: dải "Chỉ xem", không "+ Chuyến mới", thẻ chặng / việc không nút; bấm khối chỉ có "Mở chuyến"; menu chỉ Điều phối xe; không lệnh ghi${axeNote()}`, async () => {
    await cho(k);
    assert.equal(await k.ev(txt(".dp-readonly")), "Chỉ xem — Kế toán không xếp xe, không điều chỉnh khẩn cấp hay phá lệ.");
    assert.equal(await k.ev(shown("#dp-moi")), false);
    assert.equal(await k.ev(`document.querySelectorAll('#dp-cot-chua-xep button, #dp-cot-can-xu-ly button, #dp-cot-can-xu-ly .nut').length`), 0);
    const san8 = [];
    const nav8 = await k.ev(vcSub);
    // [06/12] Menu theo việc (đặc tả 2026-10-14, chủ duyệt 14/10): hai mục tiền xe thuê gom thành «Giá & chi phí» (cùng điều kiện hiện trên mọi tập quyền).
    await hoan(san8, () => assert.deepEqual(nav8.items, ["Điều phối xe", "Xe đang chạy", "Giá & chi phí"], "Kế toán: + «Xe đang chạy» (Đợt 5) + «Giá & chi phí» (hai mục tiền xe thuê, Đợt 4 G0)"));
    await k.ev(click(`.dp-khoi[data-chuyen="${d.T2.id}"]`));
    await k.waitFor(`!!document.querySelector('.dp-chon')`, "thẻ đang chọn");
    assert.deepEqual(await k.ev(`[...document.querySelectorAll('.dp-chon .nut')].map((x) => x.innerText.trim())`), ["Mở chuyến"]);
    assert.equal(ghi(k).length, 0);
    await khongNutCam(k);
    assert.equal(await k.ev(noCode), "");
    await hoan(san8, () => axe(k, "điều phối 1040 Kế toán")); // đỏ sẵn (suy ra): `.dp-khoi` aria-label không đổi ở đợt B
    await shotFull(k, "b1-dieu-phoi-ke-toan-may-tinh.png");
    // Trang Tôi của Kế toán: nhóm VẬN CHUYỂN chỉ "Điều phối xe"; thẻ liên kết đầu (#links-top) không rỗng.
    await k.send("Page.navigate", { url: env.base + "/account" });
    await k.waitFor(`!!document.querySelector('#vc-links')`, "trang Tôi Kế toán");
    assert.deepEqual(await k.ev(`[...document.querySelectorAll('#vc-links .row-link')].map((a) => a.innerText.trim())`), ["Điều phối xe", "Xe đang chạy", "Bảng giá thuê xe", "Bảng kê chi phí xe"]);
    assert.ok(await k.ev(`document.querySelectorAll('#links-top .row-link').length > 0`), "thẻ #links-top không rỗng");
    nemHoan(san8);
  });
  await k.close();

  await b.step("9", "không lỗi console ở mọi trang đã mở", async () => {
    for (const pg of [p, pa, pm, q, tx, k]) assert.deepEqual(pg.consoleErrors, []);
  });
} finally {
  b.xong();
  await env.stop();
}
