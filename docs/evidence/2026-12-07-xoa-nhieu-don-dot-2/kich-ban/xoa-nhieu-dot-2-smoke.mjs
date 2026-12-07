// «Xoá nhiều đơn» đợt 2 (đặc tả docs/superpowers/specs/2026-12-06-xoa-nhieu-don-dot-2.md, bản 3.73) trên Chrome thật, D1 tạm, ảnh 390 + 1280 (ảnh chỉ nằm trên máy — ADR-0215 Đ3).
// Chép từ docs/evidence/2026-12-06-xoa-nhieu-don/kich-ban/xoa-nhieu-smoke.mjs (hồ sơ có ngày của 3.70, không sửa). Tên, SĐT, biển số đều GIẢ.
// Mỗi khổ một bộ sáu đơn đã xác nhận, dựng mới: hai đơn sạch; một đơn đã thu tiền; một đơn còn giữ vé (gieo SQL); một đơn còn khách trên chuyến chưa chạy (gieo SQL);
// một đơn VỪA đã thu tiền VỪA còn giữ vé.
//   a) Quản trị hệ thống: «Chọn nhiều đơn» → «Chọn tất cả» tick mọi đơn đang hiện, nút đổi «Bỏ chọn tất cả» → bấm lại bỏ hết → tick sáu đơn thử → «Xoá đơn đã chọn»
//      → hộp «Xoá 6 đơn?» có câu báo đơn còn vé / còn khách sẽ bị huỷ trước.
//   b) «Xoá» → «Đã xoá 5 đơn (2 đơn máy huỷ trước). Bỏ qua 1 đơn.»; đơn vừa có tiền vừa còn vé bị bỏ qua với câu «huỷ tay trước…»; hai đơn máy huỷ ghi «(máy huỷ trước)».
//   c) «Đóng» → năm đơn rời danh sách, đơn bị bỏ qua còn nguyên và vẫn «đã xác nhận»; hai đơn máy huỷ: trạng thái «Đã huỷ», vé đã trả, khách đã rời chuyến.
//   3) Quản trị (không phải Quản trị hệ thống) mở «Đơn hàng»: KHÔNG có nút «Chọn nhiều đơn» ở cả hai khổ.
// Trình duyệt dùng chung kho cookie: tài khoản của bước nào thì mở trang của bước đó SAU CÙNG (env.as đặt cookie riêng trước khi mở).
// Chạy từ GỐC repo, sau `npm run build:web`:
//   AXE_JS=$PWD/node_modules/axe-core/axe.min.js CHROME_BIN=$PWD/docs/evidence/2026-09-20-a2/kich-ban/chrome-wrap.sh OUT=<thư mục ảnh, ngoài kho> node docs/evidence/2026-12-07-xoa-nhieu-don-dot-2/kich-ban/xoa-nhieu-dot-2-smoke.mjs
import "./dat-out.mjs";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { CHU, MOB, OUT, assert, axeNote, boDem, dungMoiTruong, fetchTrang, noCode, noOverflowX, sleep, vnDate } from "../../2026-09-29-adr-0049/kich-ban/dp-lib.mjs";

// axe bỏ qua thanh trên `#topbar` (nút ảnh đại diện — đỏ ở MỌI trang có thanh trên; khuôn thung-rac-smoke.mjs).
const _AXE = process.env.AXE_JS ? readFileSync(process.env.AXE_JS, "utf8") : null;
const axe = async (p, label) => {
  if (!_AXE) return;
  if (!(await p.ev("typeof axe !== 'undefined'"))) await p.ev(`${_AXE}\n;true`);
  const v = await p.ev(`axe.run({ exclude: [['#topbar']] }).then((r) => r.violations.map((x) => ({ id: x.id, impact: x.impact, nodes: x.nodes.length, help: x.help, target: x.nodes.slice(0, 3).map((n) => n.target.join(' ')) })))`);
  assert.deepEqual(v.filter((x) => x.impact === "critical" || x.impact === "serious"), [], `axe (${label})`);
};

const RONG = { width: 1280, height: 860, mobile: false };
const BH = { name: "Bán Hàng Xoá Nhiều", phone: "0900000871", pin: "246871", permissions: ["SALES"] };
const KT = { name: "Kế Toán Xoá Nhiều", phone: "0900000872", pin: "246872", permissions: ["ACCOUNTING"] };
const QT = { name: "Quản Trị Xoá Nhiều", phone: "0900000873", pin: "246873", permissions: ["ADMIN"] };
const LOC = "a941dd7d-faab-4098-9ab9-1df7fa6dd551"; // Bến tàu du lịch Nha Trang (migration 0010)
const NGAY = vnDate(3);
const { env, call } = await dungMoiTruong([CHU, BH, KT, QT]);
const b = boDem("XOA NHIEU DON DOT 2 (Đơn hàng)");
mkdirSync(join(OUT, "anh"), { recursive: true });
const dung = (r, ma, viec) => assert.equal(r.status, ma, `${viec}: ${r.status} ${r.text}`);
const q = (s) => s.replace(/'/g, "''");
const chupKhung = async (p, ten) => {
  await sleep(450);
  const r = await p.send("Page.captureScreenshot", { format: "png" });
  writeFileSync(join(OUT, "anh", `${ten}.png`), Buffer.from(r.result.data, "base64"));
};
const chu = (sel) => `((el) => el ? el.innerText.replace(/\\s+/g, ' ').trim() : null)(document.querySelector(${JSON.stringify(sel)}))`;
const nutChonNhieu = `[...document.querySelectorAll('[data-action="chon-nhieu"]')].some((x) => x.getClientRects().length > 0)`;
const nutTrongDay = (nhan) => `(() => { const b = [...document.querySelectorAll('.sheet-root .sheet-foot button')].find((x) => x.innerText.trim() === ${JSON.stringify(nhan)}); return b ? { co: true, tat: b.disabled } : { co: false }; })()`;
const bamTrongDay = (nhan) => `(() => { const b = [...document.querySelectorAll('.sheet-root .sheet-foot button')].find((x) => x.innerText.trim() === ${JSON.stringify(nhan)} && !x.disabled); if (!b) return false; b.click(); return true; })()`;
const loiConsole = (p, ten) => assert.deepEqual(p.consoleErrors.filter((e) => !/40[349]|410|Gone|Not Found/.test(e)), [], `${ten}: lỗi console ${JSON.stringify(p.consoleErrors)}`);
const dem = (sql) => Number(env.sql(sql)[0].n);

/** Bán hàng lập và xác nhận một đơn (đường thật). `chuyen`: thêm một hành khách để xếp lên chuyến. */
async function lap(ten, sdt, chuyen = false) {
  const r = await call(BH, "POST", "/api/orders", {
    customerName: ten, customerPhone: sdt, customerEmail: "", customerNote: "", discount: 0, depositAmount: 0, depositMethod: null, paymentNote: "",
    services: [{ kind: "catalog", catalogCode: "TTB06", pickupChoice: "DON", pax: { adult: 1, child: 0, senior: 0, infant: 0 }, catalogPriceSeen: { adult: 800000 }, departDate: NGAY,
      legs: [{ direction: "OUT", pickupDate: NGAY, pickupTime: "09:00", pickupLocationId: null, pickupPlace: `Khách sạn Thử ${ten}`, dropoffLocationId: LOC, dropoffPlace: "" }] }],
    passengers: chuyen ? [{ fullName: ten, birthYear: 1980, paxCode: null }] : [],
  });
  dung(r, 201, `lập đơn ${ten}`);
  dung(await call(BH, "POST", `/api/orders/${r.json.order.id}/status`, { status: "confirmed" }), 200, `xác nhận ${ten}`);
  return { id: r.json.order.id, ma: r.json.order.orderCode, ten };
}
const thuTien = async (d) => dung(await call(KT, "POST", `/api/orders/${d.id}/payments`, { soTien: 50000, hinhThuc: "CASH", nguoiThu: "cong_ty" }), 201, `thu tiền ${d.ma}`);
/** Vé đã cấp chưa đóng (khuôn src/thung-rac-don.test.ts — gieo SQL trên D1 tạm). */
function ganVe(d, tag) {
  const at = new Date().toISOString();
  const dv = env.sql(`SELECT id FROM order_service WHERE order_id = '${q(d.id)}'`)[0].id;
  env.sql(`INSERT INTO vdt_batch (id, catalog_code, pax_group, printed_name, status, created_at, updated_at) VALUES ('lo-${tag}', 'TTB06', 'ADULT', 'Vé thử', 'ACTIVE', '${at}', '${at}');
    INSERT INTO vdt_ticket (id, batch_id, ticket_code, valid_from, valid_to, storage_key, content_kind, byte_size, content_hash, stored_at, status, created_at, updated_at)
      VALUES ('ve-${tag}', 'lo-${tag}', 'BI.MAT.${tag}', '2026-01-01', '2099-12-31', 'k-${tag}', 'image/png', 10, 'h-${tag}', '${at}', 'AVAILABLE', '${at}', '${at}');
    UPDATE vdt_ticket SET status = 'ALLOCATED' WHERE id = 've-${tag}';
    INSERT INTO vdt_allocation (id, ticket_id, order_id, order_service_id, pax_group, slot_no, allocated_at, created_at, updated_at) VALUES ('pb-${tag}', 've-${tag}', '${q(d.id)}', '${q(dv)}', 'ADULT', 1, '${at}', '${at}', '${at}')`);
}
/** Khách xếp lên một chuyến chưa chạy (khuôn lượt chấm giao diện 06/12 — biển số, tài xế GIẢ). */
function xepChuyen(d, tag) {
  const at = new Date().toISOString();
  const leg = env.sql(`SELECT id FROM ord_transfer_leg WHERE order_id = '${q(d.id)}' AND closed_at IS NULL`)[0].id;
  const chuCty = env.sql("SELECT party_id FROM v_pty_owner_company")[0].party_id;
  const [xe, tx, trip, sd, sp] = [randomUUID(), randomUUID(), randomUUID(), randomUUID(), randomUUID()];
  const tu = Date.parse(`${NGAY}T07:00:00.000+07:00`);
  env.sql(`INSERT INTO vc_vehicle (id, plate_number, plate_key, chassis_number, chassis_key, name, model_year, passenger_capacity, owner_party_id, status, valid_from_date, created_at, updated_at)
      VALUES ('${xe}', '79B8710${tag}', '79B8710${tag}', 'KHUNGXN${tag}', 'KHUNGXN${tag}', 'Xe thử', 2020, 15, '${chuCty}', 'active', '2026-09-01', '${at}', '${at}');
    INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES ('${tx}', 'PERSON', 'Tài xế thử', 1, '${at}', '${at}');
    INSERT INTO pty_person (party_id, given_name, created_at, updated_at) VALUES ('${tx}', 'Tài xế thử', '${at}', '${at}');
    INSERT INTO vc_trip (id, code, vehicle_id, carrier_party_id, service_date, planned_start_ms, planned_end_ms, earliest_start_ms, rest_minutes_snapshot, rented, last_cmd_id, created_at, updated_at)
      VALUES ('${trip}', 'CX-XN${tag}', '${xe}', '${chuCty}', '${NGAY}', ${tu}, ${tu + 7200000}, ${tu}, 30, 0, '${randomUUID()}', '${at}', '${at}');
    INSERT INTO vc_trip_driver (id, trip_id, driver_party_id, valid_from_at, created_at, updated_at) VALUES ('${randomUUID()}', '${trip}', '${tx}', '${at}', '${at}', '${at}');
    INSERT INTO vc_trip_stop (id, trip_id, seq, kind, location_id, place_text, place_key, created_at, updated_at) VALUES ('${sd}', '${trip}', 1, 'PICKUP', NULL, 'Khách sạn A', 'T:${"a".repeat(64)}', '${at}', '${at}');
    INSERT INTO vc_trip_stop (id, trip_id, seq, kind, location_id, place_text, place_key, created_at, updated_at) VALUES ('${sp}', '${trip}', 2, 'DROPOFF', '${LOC}', NULL, 'L:${LOC}', '${at}', '${at}');
    INSERT INTO vc_leg_appt_ack (id, leg_id, seq, kind, appt_date, appt_time, created_at, updated_at)
      SELECT 'moc-${tag}', '${q(leg)}', 1, 'XEP', '${NGAY}', '09:00', '${at}', '${at}' WHERE NOT EXISTS (SELECT 1 FROM vc_leg_appt_ack WHERE leg_id = '${q(leg)}' AND seq = 1);
    INSERT INTO vc_trip_allocation (id, trip_id, kind, leg_id, passenger_key, board_stop_id, alight_stop_id, status, valid_from_at, created_at, updated_at)
      VALUES ('${randomUUID()}', '${trip}', 'PASSENGER', '${q(leg)}', NULL, '${sd}', '${sp}', 'WAITING', '${at}', '${at}', '${at}')`);
}
/** Một bộ sáu đơn thử, tên có hậu tố của khổ. */
async function taoBo(k, so) {
  const sach1 = await lap(`Khách Sạch Một ${k}`, `0903 87${so} 001`);
  const sach2 = await lap(`Khách Sạch Hai ${k}`, `0903 87${so} 002`);
  const tien = await lap(`Khách Đã Thu Tiền ${k}`, `0903 87${so} 003`);
  await thuTien(tien);
  const ve = await lap(`Khách Còn Giữ Vé ${k}`, `0903 87${so} 004`);
  ganVe(ve, `V${so}`);
  const khach = await lap(`Khách Còn Trên Chuyến ${k}`, `0903 87${so} 005`, true);
  xepChuyen(khach, so);
  const tienVe = await lap(`Khách Có Tiền Còn Vé ${k}`, `0903 87${so} 006`);
  await thuTien(tienVe);
  ganVe(tienVe, `T${so}`);
  return { sach1, sach2, tien, ve, khach, tienVe, tatCa: [sach1, sach2, tien, ve, khach, tienVe] };
}

try {
  /** Một lượt xoá nhiều ở một khổ trên một bộ đơn mới. */
  const luot = async (khung, nhan, bo) => {
    const p = await env.as(CHU, "/orders", khung);
    await b.step(`${nhan}a`, `${khung.width} Quản trị hệ thống: «Chọn tất cả» ↔ «Bỏ chọn tất cả»; tick sáu đơn → hộp «Xoá 6 đơn?» báo đơn còn vé / còn khách sẽ bị huỷ trước${axeNote()}`, async () => {
      await p.waitFor(nutChonNhieu, "nút Chọn nhiều đơn", 15000);
      await p.waitFor(`document.body.innerText.includes(${JSON.stringify(bo.sach1.ten)})`, "danh sách có đơn thử", 15000);
      await p.ev(`[...document.querySelectorAll('[data-action="chon-nhieu"]')].find((x) => x.getClientRects().length > 0).click()`);
      await p.waitFor(`!!document.querySelector('.sheet-root label.chon-dong')`, "bảng chọn", 8000);
      const soDong = await p.ev(`document.querySelectorAll('.sheet-root label.chon-dong').length`);
      assert.equal(await p.ev(chu(".sheet-root [data-action='chon-tat-ca']")), "Chọn tất cả");
      await p.ev(`document.querySelector('.sheet-root [data-action="chon-tat-ca"]').click()`);
      const daTick = await p.ev(`document.querySelectorAll('.sheet-root label.chon-dong input:checked').length`);
      assert.equal(daTick, Math.min(soDong, 50), "Chọn tất cả tick mọi đơn đang hiện (tối đa 50)");
      assert.equal(await p.ev(chu(".sheet-root .sheet-foot [role='status']")), `Đã chọn ${daTick} / 50 đơn.`);
      assert.equal(await p.ev(chu(".sheet-root [data-action='chon-tat-ca']")), "Bỏ chọn tất cả");
      await chupKhung(p, `${nhan}a-chon-tat-ca-${khung.width}`);
      await p.ev(`document.querySelector('.sheet-root [data-action="chon-tat-ca"]').click()`);
      assert.equal(await p.ev(`document.querySelectorAll('.sheet-root label.chon-dong input:checked').length`), 0, "Bỏ chọn tất cả bỏ hết");
      assert.equal(await p.ev(chu(".sheet-root [data-action='chon-tat-ca']")), "Chọn tất cả");
      const tick = await p.ev(`(() => { let n = 0; for (const d of document.querySelectorAll('.sheet-root label.chon-dong')) if (${JSON.stringify(bo.tatCa.map((d) => d.ma))}.some((m) => d.innerText.includes(m))) { d.querySelector('input').click(); n++; } return n; })()`);
      assert.equal(tick, 6, "tick đủ sáu đơn thử");
      assert.equal(await p.ev(chu(".sheet-root .sheet-foot [role='status']")), "Đã chọn 6 / 50 đơn.");
      assert.ok(await p.ev(noOverflowX), "bảng chọn không tràn ngang");
      await chupKhung(p, `${nhan}a-bang-chon-${khung.width}`);
      await axe(p, `bảng chọn ${khung.width}`);
      await p.ev(`document.querySelector('[data-action="xoa-da-chon"]').click()`);
      await p.waitFor(`(${nutTrongDay("Xoá")}).co`, "hộp xác nhận", 8000);
      assert.equal(await p.ev(chu(".sheet-root .sheet-title")), "Xoá 6 đơn?");
      const hop = await p.ev(chu(".sheet-root .sheet-body"));
      assert.ok(hop.includes("máy huỷ đơn trước rồi mới xoá"), `hộp báo huỷ trước — ${hop}`);
      await chupKhung(p, `${nhan}a-hop-xac-nhan-${khung.width}`);
    });
    await b.step(`${nhan}b`, `${khung.width} «Xoá» → «Đã xoá 5 đơn (2 đơn máy huỷ trước). Bỏ qua 1 đơn.»; đơn có tiền còn vé bỏ qua với câu «huỷ tay trước…»; không tràn ngang, không lộ mã thô${axeNote()}`, async () => {
      assert.ok(await p.ev(bamTrongDay("Xoá")), "bấm Xoá ở hộp xác nhận");
      await p.waitFor(`(() => { const x = ${nutTrongDay("Đóng")}; return x.co && !x.tat; })()`, "xoá xong", 45000);
      const than = await p.ev(chu(".sheet-root .sheet-body"));
      assert.ok(than.startsWith("Đã xoá 5 đơn (2 đơn máy huỷ trước). Bỏ qua 1 đơn."), than);
      assert.ok(than.includes(`${bo.tienVe.ma} · ${bo.tienVe.ten}: Đơn đã có tiền mà còn vé hoặc khách trên chuyến: huỷ tay trước để Kế toán lo phần tiền.`), than);
      for (const d of [bo.ve, bo.khach]) assert.ok(than.includes(`${d.ma} · ${d.ten} (máy huỷ trước)`), `${d.ma} ghi «máy huỷ trước» — ${than}`);
      for (const d of [bo.sach1, bo.sach2, bo.tien]) assert.ok(than.includes(`${d.ma} · ${d.ten}`), `${d.ma} trong «Đã xoá» — ${than}`);
      assert.ok(!than.includes("Chưa rõ") && !than.includes("Chưa thử") && !than.includes("Đã huỷ, chưa xoá"), than);
      assert.ok(await p.ev(noOverflowX), "không tràn ngang");
      assert.equal(await p.ev(noCode), "", "không lộ mã thô");
      await chupKhung(p, `${nhan}b-ket-qua-${khung.width}`);
      await axe(p, `bảng kết quả ${khung.width}`);
    });
    await b.step(`${nhan}c`, `${khung.width} «Đóng» → năm đơn rời danh sách; đơn bị bỏ qua còn nguyên; hai đơn máy huỷ: Đã huỷ, vé đã trả, khách rời chuyến; không lỗi console`, async () => {
      assert.ok(await p.ev(bamTrongDay("Đóng")), "bấm Đóng");
      await p.waitFor(`!document.querySelector('.sheet-root .sheet')`, "bảng đóng", 8000);
      const ds = (await fetchTrang(p, "GET", "/api/orders?limit=100")).text;
      for (const d of [bo.sach1, bo.sach2, bo.tien, bo.ve, bo.khach]) assert.ok(!ds.includes(d.ma), `${d.ma} đã rời danh sách`);
      assert.ok(ds.includes(bo.tienVe.ma), `${bo.tienVe.ma} còn trong danh sách`);
      const tt = (d) => env.sql(`SELECT status FROM orders WHERE id = '${q(d.id)}'`)[0].status;
      assert.equal(tt(bo.tienVe), "confirmed", "đơn bị bỏ qua vẫn đã xác nhận");
      assert.equal(dem(`SELECT count(*) AS n FROM vdt_allocation WHERE order_id = '${q(bo.tienVe.id)}' AND released_at IS NULL`), 1, "đơn bị bỏ qua vẫn giữ vé");
      for (const d of [bo.ve, bo.khach]) assert.equal(tt(d), "cancelled", `${d.ma} đã huỷ`);
      assert.equal(dem(`SELECT count(*) AS n FROM vdt_allocation WHERE order_id = '${q(bo.ve.id)}' AND released_at IS NULL`), 0, "vé đã trả");
      assert.equal(dem(`SELECT count(*) AS n FROM vc_trip_allocation a JOIN ord_transfer_leg l ON l.id = a.leg_id WHERE l.order_id = '${q(bo.khach.id)}' AND a.valid_to_at IS NULL`), 0, "khách đã rời chuyến");
      assert.equal(dem(`SELECT count(*) AS n FROM bil_payment_receipt WHERE order_id = '${q(bo.tien.id)}'`), 1, "đơn có tiền đã xoá: khoản thu vẫn còn trong sổ");
      loiConsole(p, `${khung.width}`);
    });
  };

  // Dựng CẢ HAI bộ trước khi mở trang: lập đơn qua `call` sau lượt trình duyệt đầu từng đứt kết nối (ECONNRESET, hai lần liên tiếp 07/12) — lỗi của khung thử, không phải của Nền tảng.
  const boHep = await taoBo("Hẹp", "1");
  const boRong = await taoBo("Rộng", "2");
  await luot(MOB, "1", boHep);
  await luot(RONG, "2", boRong);

  await b.step("3", "Quản trị (không phải Quản trị hệ thống): trang «Đơn hàng» KHÔNG có nút «Chọn nhiều đơn» ở khổ 390 và 1280", async () => {
    for (const khung of [MOB, RONG]) {
      const p = await env.as(QT, "/orders", khung);
      await p.waitFor(`!!document.querySelector('[aria-label^="Lọc đơn"]')`, "thanh công cụ của trang (nút Lọc)", 15000);
      await sleep(800); // nút Chọn nhiều đơn (nếu có) dựng cùng thanh công cụ
      assert.equal(await p.ev(nutChonNhieu), false, `${khung.width}: không có nút`);
      await chupKhung(p, `3-quan-tri-${khung.width}`);
    }
  });
} finally {
  b.xong();
  await env.stop();
}
