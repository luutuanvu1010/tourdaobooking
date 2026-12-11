// Trục «Điểm đến» (ADR-0253, phần ba bản 1 Task 6): form đặt đơn, danh sách đơn, Điều phối xe, Danh mục (nhóm dịch vụ), màn «Điểm đến» trên Chrome thật, D1 tạm,
// HAI trạng thái: (A) một điểm đến (D1 mới — chỉ điểm đến gieo) ⇒ không ô, không bộ lọc, màn y như trước; (B) hai điểm đến đang bật (điểm đến thứ hai gieo qua ROUTE thật
// trên D1 tạm — không bao giờ remote) ⇒ ô «Điểm đến» ở form đặt đơn, bộ lọc ở danh sách đơn, Điều phối, Danh mục. Ảnh 1280 + 390 (chỉ nằm trên máy — ADR-0215 Đ3).
// Tài khoản: lệnh API dùng «Chủ Thử» (Quản trị + Quản trị hệ thống) và KHÔNG mở trang nào bằng tài khoản đó (đăng nhập một nơi — mở trang sẽ đá phiên API);
// trang mở lần lượt, mỗi tài khoản một trang, đóng trước khi mở trang của tài khoản khác (chung kho cookie). Tên GIẢ.
//   A1) 1280 + 390, Bán hàng: form đặt đơn không có ô «Điểm đến»; danh sách đơn, Điều phối không có bộ lọc «Điểm đến».
//   A2) 1280 + 390, Quản trị: Danh mục không có bộ lọc «Điểm đến» ở khối Nhóm dịch vụ.
//   A3) 1280 + 390, Quản trị hệ thống: màn «Điểm đến» một dòng, nhãn «Mặc định», không nút «Tắt».
//   (gieo) thêm điểm đến thứ hai qua route, bật; một nhóm của nó.
//   B1) 1280 + 390, Quản trị hệ thống: màn «Điểm đến» hai dòng, dòng mới có nút «Tắt».
//   B2) 1280 + 390, Bán hàng: form đặt đơn có ô «Điểm đến» (hai lựa chọn); danh sách đơn và Điều phối có bộ lọc «Điểm đến» (lựa chọn đầu «Mọi điểm đến»).
//   B3) 1280 + 390, Quản trị: Danh mục có bộ lọc «Điểm đến»; dòng nhóm mới ghi tên điểm đến.
//   (tắt) tắt điểm đến thứ hai qua route.
//   C1) 1280 + 390, Bán hàng: form đặt đơn KHÔNG ô (chỉ một điểm đến đang bật); danh sách đơn, Điều phối VẪN có bộ lọc (có hai điểm đến).
//   C2) 1280 + 390, Quản trị: Danh mục VẪN có bộ lọc.
// Chạy từ GỐC repo (worktree), sau `npm run build:web` (không cần mạng ngoài):
//   TMPDIR=$(mktemp -d) AXE_JS=$PWD/node_modules/axe-core/axe.min.js CHROME_BIN=$PWD/docs/evidence/2026-09-20-a2/kich-ban/chrome-wrap.sh node docs/evidence/2026-12-09-diem-den/kich-ban/diem-den-smoke.mjs
import "./dat-out.mjs";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ACCOUNTS, CHU, MOB, OUT, assert, axe, axeNote, boDem, dungMoiTruong, noOverflowX, sleep } from "../../2026-09-29-adr-0049/kich-ban/dp-lib.mjs";

const RONG = { width: 1280, height: 860, mobile: false };
const { env, call } = await dungMoiTruong([CHU]);
const API = ACCOUNTS.chu;
const b = boDem("DIEM DEN (ADR-0253)");
mkdirSync(join(OUT, "anh"), { recursive: true });
const dung = (r, ma, viec) => {
  assert.equal(r.status, ma, `${viec}: ${r.status} ${r.text}`);
  return r.json;
};
const chup = async (p, ten) => {
  await sleep(450);
  const r = await p.send("Page.captureScreenshot", { format: "png" });
  writeFileSync(join(OUT, "anh", `${ten}.png`), Buffer.from(r.result.data, "base64"));
};
const doiKhung = async (p, khung, cho) => {
  await p.send("Emulation.setDeviceMetricsOverride", { width: khung.width, height: khung.height, deviceScaleFactor: khung.mobile ? 2 : 1, mobile: khung.mobile });
  await p.send("Emulation.setTouchEmulationEnabled", { enabled: khung.mobile });
  await p.send("Page.reload", {});
  await sleep(300);
  await p.waitFor("document.readyState === 'complete'", "tải lại theo khổ mới");
  await p.waitFor(cho, "trang sau tải lại", 12000);
  await sleep(1500); // chờ lời gọi /api/diem-den (ô, bộ lọc dựng sau khi đọc danh sách)
};
const co = (sel) => `!!document.querySelector(${JSON.stringify(sel)})`;
const soLuaChon = (sel) => `[...document.querySelectorAll(${JSON.stringify(sel + " option")})].map((o) => o.textContent.trim())`;
const loiConsole = (p, ten) => assert.deepEqual(p.consoleErrors.filter((e) => !/40[349]|favicon/.test(e)), [], `${ten}: lỗi console ${JSON.stringify(p.consoleErrors)}`);

/** Mở `duong` bằng `ai`, chụp hai khổ, gọi `kiem(p, khung)` ở mỗi khổ; đóng trang. */
async function haiKho(ai, duong, cho, ten, kiem) {
  const p = await env.as(ai, duong, RONG);
  try {
    for (const [khung, nhan] of [[RONG, "1280"], [MOB, "390"]]) {
      await doiKhung(p, khung, cho);
      assert.equal(await p.ev(noOverflowX), true, `${ten} ${nhan}: tràn ngang`);
      await kiem(p, nhan);
      await chup(p, `${ten}-${nhan}`);
      await axe(p, `${ten} ${nhan}`);
    }
    loiConsole(p, ten);
  } finally {
    p.close();
  }
}

// Thanh bước THAY chỗ giữ `#buoc-slot` lúc nạp trang (web/order-form.ts) ⇒ form sẵn sàng khi chỗ giữ đã biến mất và có ô tên khách.
const SAN_FORM = "!document.getElementById('buoc-slot') && !!document.querySelector('#customerName')";
const SAN_DON = "document.readyState === 'complete' && !!document.querySelector('main')";
const SAN_DP = co("#dp-ngay") + " || !!document.querySelector('main h1')";
const SAN_DM = "!!document.querySelector('main') && document.body.innerText.includes('Nhóm dịch vụ')";
const SAN_DD = co("#dd-khoi .dong");

try {
  // ---- A) một điểm đến ------------------------------------------------------------------------------------------------------------------------------------------------
  await b.step("A1", `Bán hàng, một điểm đến: form đặt đơn không ô, danh sách đơn và Điều phối không bộ lọc «Điểm đến» (1280 + 390)${axeNote()}`, async () => {
    await haiKho(ACCOUNTS.salesA, "/order-form", SAN_FORM, "a1-form-mot", async (p) => assert.equal(await p.ev(co("#o-diem-den")), false, "không ô Điểm đến"));
    await haiKho(ACCOUNTS.salesA, "/orders", SAN_DON, "a1-don-mot", async (p) => assert.equal(await p.ev(co("#loc-diem-den")), false, "không bộ lọc"));
    await haiKho(ACCOUNTS.salesA, "/dieu-phoi", SAN_DP, "a1-dieu-phoi-mot", async (p) => assert.equal(await p.ev(co("#dp-diem-den")), false, "không bộ lọc"));
  });
  await b.step("A2", `Quản trị, một điểm đến: Danh mục không bộ lọc «Điểm đến» (1280 + 390)${axeNote()}`, async () => {
    await haiKho(ACCOUNTS.admin, "/catalog", SAN_DM, "a2-danh-muc-mot", async (p) => assert.equal(await p.ev(co("#nhom-loc-diem-den")), false, "không bộ lọc"));
  });
  await b.step("A3", `Quản trị hệ thống: màn «Điểm đến» một dòng «Mặc định», không nút «Tắt» (1280 + 390)${axeNote()}`, async () => {
    await haiKho(CHU, "/diem-den", SAN_DD, "a3-diem-den-mot", async (p) => {
      assert.equal(await p.ev("document.querySelectorAll('#dd-khoi .dong').length"), 1);
      assert.match(await p.ev("document.querySelector('#dd-khoi .dong').innerText"), /Mặc định/);
      assert.equal(await p.ev(co("#dd-khoi [data-action='tat']")), false, "điểm đến mặc định không có nút Tắt");
    });
  });

  // ---- gieo điểm đến thứ hai (route thật, D1 tạm) -------------------------------------------------------------------------------------------------------------------
  const tao = dung(await call(API, "POST", "/api/diem-den", { ten: "Phú Quốc" }), 201, "thêm điểm đến").diemDen;
  dung(await call(API, "PUT", `/api/diem-den/${tao.ma}`, { ten: tao.ten, thuTu: tao.thuTu, dongThuongHieu: tao.dongThuongHieu, khauHieu: tao.khauHieu, dangBat: true, expectedUpdatedAt: tao.updatedAt }), 200, "bật");
  dung(await call(API, "POST", "/api/catalog/groups", { name: "Tour Phú Quốc", diemDen: tao.ma }), 201, "nhóm Phú Quốc");

  // ---- B) hai điểm đến ------------------------------------------------------------------------------------------------------------------------------------------------
  await b.step("B1", `Quản trị hệ thống: màn «Điểm đến» hai dòng, dòng mới có «Tắt» (1280 + 390)${axeNote()}`, async () => {
    await haiKho(CHU, "/diem-den", SAN_DD, "b1-diem-den-hai", async (p) => {
      assert.equal(await p.ev("document.querySelectorAll('#dd-khoi .dong').length"), 2);
      assert.equal(await p.ev(co(`#dd-khoi .dong[data-ma='${tao.ma}'] [data-action='tat']`)), true);
    });
  });
  await b.step("B2", `Bán hàng, hai điểm đến: ô ở form đặt đơn, bộ lọc ở danh sách đơn và Điều phối (1280 + 390)${axeNote()}`, async () => {
    await haiKho(ACCOUNTS.salesA, "/order-form", SAN_FORM, "b2-form-hai", async (p) => {
      assert.equal(await p.ev(co("#o-diem-den")), true, "có ô Điểm đến");
      const ds = await p.ev(soLuaChon("#o-diem-den"));
      assert.equal(ds.length, 2, JSON.stringify(ds));
      assert.ok(ds.includes("Phú Quốc"));
    });
    await haiKho(ACCOUNTS.salesA, "/orders", SAN_DON + " && " + co("#loc-diem-den"), "b2-don-hai", async (p) => {
      assert.equal((await p.ev(soLuaChon("#loc-diem-den")))[0], "Mọi điểm đến");
    });
    await haiKho(ACCOUNTS.salesA, "/dieu-phoi", co("#dp-diem-den"), "b2-dieu-phoi-hai", async (p) => {
      assert.equal((await p.ev(soLuaChon("#dp-diem-den")))[0], "Mọi điểm đến");
      // Ô «Điểm đến» ở bảng «Chuyến mới» mang cùng dấu data-mui-ve: dò bằng một ô mẫu cùng dấu (không mở bảng).
      assert.equal(await p.ev("(() => { const s = document.createElement('select'); s.className = 'o'; s.setAttribute('data-mui-ve', ''); document.body.append(s); const a = getComputedStyle(s).appearance; s.remove(); return [a, getComputedStyle(document.getElementById('dp-diem-den')).appearance].join(); })()"), "none,none");
    });
  });
  await b.step("B3", `Quản trị, hai điểm đến: Danh mục có bộ lọc «Điểm đến», dòng nhóm mới ghi tên điểm đến (1280 + 390)${axeNote()}`, async () => {
    await haiKho(ACCOUNTS.admin, "/catalog", co("#nhom-loc-diem-den"), "b3-danh-muc-hai", async (p, khung) => {
      assert.equal((await p.ev(soLuaChon("#nhom-loc-diem-den")))[0], "Mọi điểm đến");
      assert.match(await p.ev("document.querySelector('main').innerText"), /Tour Phú Quốc[\s\S]{0,200}Phú Quốc/);
      // Hộp «Thêm nhóm»: ô «Điểm đến» dùng mũi tên vẽ chung (appearance: none) như bộ lọc, không mũi tên mặc định của trình duyệt. Chụp rồi đóng hộp.
      await p.ev("document.getElementById('nhom-them').click()");
      await p.waitFor(co("#nhom-diem-den"), "hộp Thêm nhóm có ô Điểm đến");
      await sleep(400);
      const kieu = await p.ev("[getComputedStyle(document.getElementById('nhom-diem-den')).appearance, getComputedStyle(document.getElementById('nhom-loc-diem-den')).appearance]");
      assert.deepEqual(kieu, ["none", "none"], `kiểu ô chọn ${khung}`);
      await chup(p, `b3-them-nhom-hai-${khung}`);
      await p.ev("document.getElementById('nhom-diem-den').closest('dialog, .sheet, [role=dialog]').querySelector('button[aria-label], .nut[data-cap=loi]').click()");
      await p.waitFor("!document.getElementById('nhom-diem-den')", "đóng hộp Thêm nhóm");
    });
  });

  // ---- C) hai điểm đến, một đang TẮT (lúc chuẩn bị một điểm đến mới) -----------------------------------------------------------------------------------------------
  // Hai luật khác nhau: bộ lọc và ô ở màn quản theo «có» (`hienBoLocDiemDen`); ô ở form đặt đơn theo «đang bật» (`diemDenChonDuoc`). Trạng thái A, B không tách được hai luật.
  const hienTai = dung(await call(API, "GET", "/api/diem-den/quan"), 200, "danh sách quản").diemDen.find((d) => d.ma === tao.ma);
  dung(await call(API, "PUT", `/api/diem-den/${tao.ma}`, { ten: hienTai.ten, thuTu: hienTai.thuTu, dongThuongHieu: hienTai.dongThuongHieu, khauHieu: hienTai.khauHieu, dangBat: false, expectedUpdatedAt: hienTai.updatedAt }), 200, "tắt");
  await b.step("C1", `Bán hàng, hai điểm đến mà một tắt: form đặt đơn KHÔNG ô; danh sách đơn và Điều phối VẪN có bộ lọc (1280 + 390)${axeNote()}`, async () => {
    await haiKho(ACCOUNTS.salesA, "/order-form", SAN_FORM, "c1-form-mot-tat", async (p) => assert.equal(await p.ev(co("#o-diem-den")), false, "không ô Điểm đến khi chỉ một điểm đến đang bật"));
    await haiKho(ACCOUNTS.salesA, "/orders", SAN_DON + " && " + co("#loc-diem-den"), "c1-don-mot-tat", async (p) => {
      assert.equal((await p.ev(soLuaChon("#loc-diem-den"))).length, 3, "Mọi điểm đến + hai điểm đến (kể cả điểm đến tắt)");
    });
    await haiKho(ACCOUNTS.salesA, "/dieu-phoi", co("#dp-diem-den"), "c1-dieu-phoi-mot-tat", async () => undefined);
  });
  await b.step("C2", `Quản trị, hai điểm đến mà một tắt: Danh mục VẪN có bộ lọc «Điểm đến» (1280 + 390)${axeNote()}`, async () => {
    await haiKho(ACCOUNTS.admin, "/catalog", co("#nhom-loc-diem-den"), "c2-danh-muc-mot-tat", async () => undefined);
  });
} catch (e) {
  console.log(`✗ dựng dữ liệu hỏng: ${String(e?.stack ?? e).split("\n").slice(0, 10).join("\n")}`);
  process.exitCode = 1;
} finally {
  b.xong();
  await env.stop();
}
