// Kịch bản Chrome của đợt dọn bề mặt giao diện theo vai (lời chủ dự án 26/12/2026; ADR-0295).
// Dựng dữ liệu trên D1 TẠM, mở từng màn bị đụng ở 390 và 1280 bằng đúng vai, chụp ảnh rồi soi chữ trên màn. Không cần mạng ngoài.
//   Chạy từ GỐC repo:  AXE_JS=$PWD/node_modules/axe-core/axe.min.js node docs/evidence/2026-12-26-gon-giao-dien/kich-ban/gon-giao-dien-smoke.mjs
//   ANH=<thư mục> đổi chỗ để ảnh; CHI_CHUP=1 chỉ chụp, không soi (ảnh «trước» trên bản nền); MAN=BH-nhap,TX-toi chỉ vài màn.
// Ảnh chỉ nằm trên máy (.gitignore chặn — ADR-0215 Đ3).
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { startEnv, sleep, vnDate, insertStaffSqlThu } from "../../2026-09-20-a2/kich-ban/a2-cdp.mjs";

const ANH = process.env.ANH ?? "docs/evidence/2026-12-26-gon-giao-dien/anh/sau";
const CHI_CHUP = process.env.CHI_CHUP === "1";
const AXE = process.env.AXE_JS ? readFileSync(process.env.AXE_JS, "utf8") : null;
mkdirSync(ANH, { recursive: true });
const LOC = "a941dd7d-faab-4098-9ab9-1df7fa6dd551"; // Bến tàu du lịch Nha Trang (có sẵn trong migration)

const mk = (name, n, permissions, vai) => ({ name, phone: "09000007" + n, pin: "2468" + n, permissions, ...(vai ? { vai } : {}) });
const A = {
  BH: mk("Lê Bán Hàng", "01", ["SALES"]), BH2: mk("Vũ Bán Hàng Khác", "02", ["SALES"]), QLBH: mk("Đỗ Quản Lý Bán Hàng", "03", ["SALES", "SALES_MANAGER"]),
  KT: mk("Phạm Kế Toán", "04", ["ACCOUNTING"]), QT: mk("Trần Quản Trị", "05", ["ADMIN"]), CHU: mk("Chủ Hệ Thống", "06", ["SUPER_ADMIN"]),
  HDV: mk("Ngô Hướng Dẫn", "07", ["FIELD"]), TT: mk("Bùi Thực Tập", "08", ["INTERN"]), TX: mk("Hồ Tài Xế", "09", ["DRIVER"]),
  DT: mk("Nguyễn Cộng Tác", "10", ["PARTNER"], "TRAVEL_AGENCY"), NAM: mk("Trịnh Quản Lý Sunrise", "11", ["PARTNER"], "TRAVEL_AGENCY"), TV: mk("Mai Thành Viên", "12", ["PARTNER"], "TRAVEL_AGENCY"),
};
const env = await startEnv();
const don = {}, hong = [];
const phien = new Map();
async function call(a, method, path, body) {
  if (!phien.has(a.phone)) phien.set(a.phone, await env.login(a));
  const c = phien.get(a.phone);
  for (let i = 0; ; i++) {
    try {
      const r = await fetch(env.base + path, { method, headers: { "content-type": "application/json", origin: env.base, cookie: `${c.name}=${c.value}` }, body: body === undefined ? undefined : JSON.stringify(body) });
      const text = await r.text();
      let json = null;
      try { json = JSON.parse(text); } catch { /* không phải JSON */ }
      return { status: r.status, json, text };
    } catch (e) { if (i > 2) throw e; await sleep(300); } // kết nối giữ-sống đã chết sau lệnh wrangler dài
  }
}
const ok = async (viec, a, m, p, b) => { const r = await call(a, m, p, b); assert.ok(r.status < 300, `${viec}: ${r.status} ${r.text.slice(0, 250)}`); return r; };

try {
  const AT = "2026-01-01T00:00:00.000Z";
  env.sql((await Promise.all(Object.values(A).map((a) => insertStaffSqlThu(a)))).join("\n").replace(/\n/g, " "));
  const nguoi = Object.fromEntries(env.sql("SELECT phone, id, party_id FROM staff").map((r) => [r.phone, r]));
  const party = (a) => nguoi[a.phone].party_id, sid = (a) => nguoi[a.phone].id;
  const org = randomUUID(), khach = randomUUID();
  const quanHe = (a, loai) => `INSERT INTO pty_party_relationship (id,from_party_id,to_party_id,relationship_type_code,valid_from_date,created_at,updated_at) VALUES ('${randomUUID()}','${party(a)}','${org}','${loai}','2026-01-01','${AT}','${AT}')`;
  const vai = (id, loai) => `INSERT INTO pty_party_role (id,party_id,role_type_code,valid_from_date,created_at,updated_at) VALUES ('${randomUUID()}','${id}','${loai}','2026-01-01','${AT}','${AT}')`;
  env.sql([
    `INSERT INTO pty_party (id,party_kind,display_name,active,created_at,updated_at) VALUES ('${org}','ORGANIZATION','Khách sạn Sunrise',1,'${AT}','${AT}')`,
    `INSERT INTO pty_organization (party_id,created_at,updated_at) VALUES ('${org}','${AT}','${AT}')`, vai(org, "TRAVEL_AGENCY"), quanHe(A.NAM, "MANAGER_OF"), quanHe(A.TV, "MEMBER_OF"),
    `INSERT INTO pty_party (id,party_kind,display_name,active,created_at,updated_at) VALUES ('${khach}','PERSON','Đặng Thu Hà',1,'${AT}','${AT}')`,
    `INSERT INTO pty_person (party_id,family_name,given_name,created_at,updated_at) VALUES ('${khach}','Đặng Thu','Hà','${AT}','${AT}')`, vai(khach, "CUSTOMER"),
  ].join(";"));
  const ct = env.sql("SELECT party_id FROM v_pty_owner_company LIMIT 1")[0].party_id;
  await ok("tài khoản nhận tiền", A.CHU, "PUT", `/api/parties/${ct}/tai-khoan-nhan-tien`, { maNganHang: "VCB", soTaiKhoan: "0011001234567", chuTaiKhoan: "CONG TY TNHH TOUR DAO", truocDo: null });
  for (const [ma, can] of [["TD101", false], ["TTB06", true]]) await ok("cờ kiểm vé " + ma, A.CHU, "POST", "/api/cai-dat/xac-nhan-don", { pham: "SERVICE", ma, canXacNhan: can });
  await ok("mức 5%", A.CHU, "POST", "/api/pricing/hoa-hong", { doiTuong: { loai: "VAI", code: "TRAVEL_AGENCY" }, phamVi: "ALL", kieu: "RATE", tyLeBp: 500, tuNgay: vnDate(0) });
  await ok("bằng lái tài xế", A.QT, "POST", `/api/parties/${party(A.TX)}/documents`, { typeCode: "GPLX", number: "780000000709", classCode: "D1", expiryDate: vnDate(400) });

  const tour = () => ({ kind: "catalog", catalogCode: "TD101", pickupChoice: "DON", pax: { adult: 2, child: 1, senior: 0, infant: 0 }, catalogPriceSeen: { adult: 1350000, child: 950000 }, departDate: vnDate(3), departTime: "08:00", note: "Khách ăn chay",
    legs: [{ direction: "OUT", pickupDate: vnDate(3), pickupTime: "07:30", pickupLocationId: null, pickupPlace: "Khách sạn Sheraton, 26 Trần Phú", dropoffLocationId: LOC, dropoffPlace: "" }] });
  const motor = () => ({ kind: "catalog", catalogCode: "TTB06", pickupChoice: "KHONG_DON", pax: { adult: 2, child: 0, senior: 0, infant: 0 }, catalogPriceSeen: { adult: 800000 }, departDate: vnDate(3), legs: [] });
  const TEN = ["Hoàng Minh", "Lý Thu Trang", "Phan Quốc Bảo", "Võ Ngọc Anh", "Đinh Gia Huy", "Tạ Mỹ Linh", "Cao Đức Tài", "Lâm Bích Ngọc", "Dương Văn Phúc", "Kiều Khánh Vy", "Trương Hải Đăng", "Mạc Tuyết Nhi", "Quách Thanh Sơn", "Triệu Kim Oanh", "La Nhật Nam", "Ông Cẩm Tú"];
  let n = 0;
  const lap = async (key, a, them = {}, services = [tour()]) => {
    const i = n++;
    const cuaDoiTac = [A.DT, A.NAM, A.TV].includes(a);
    const r = await ok("lập " + key, a, "POST", "/api/orders", {
      customerName: TEN[i], customerPhone: `09033000${10 + i}`, customerEmail: "khach@example.com", customerNote: "", discount: 0, paymentNote: "", paymentTerm: "PREPAID",
      passengers: [{ fullName: TEN[i], birthYear: 1990, paxCode: null }], ...(cuaDoiTac ? {} : { bookerPartyId: khach }), services, ...them });
    don[key] = r.json.order.id;
  };
  const xn = (key) => ok("xác nhận " + key, A.BH, "POST", `/api/orders/${don[key]}/status`, { status: "confirmed" });
  const gui = (key) => ok("gửi " + key, A.DT, "POST", `/api/orders/${don[key]}/gui-don`, {});
  const hdv = (key) => ok("giao " + key, A.CHU, "PUT", `/api/orders/${don[key]}/handler`, { staffId: sid(A.HDV) });
  const thu = (key, so) => ok("thu " + key, A.KT, "POST", `/api/orders/${don[key]}/payments`, { soTien: so, hinhThuc: "CASH", nguoiThu: "cong_ty" });

  await lap("nhap", A.BH);
  await lap("giam", A.BH, { bookerPartyId: party(A.DT), discount: 50000, paymentNote: "Thu nốt khi lên tàu" }); await xn("giam");
  await lap("no", A.BH, { bookerPartyId: party(A.DT) }); await xn("no"); await hdv("no");
  await lap("huy", A.BH); await xn("huy"); await ok("huỷ", A.CHU, "POST", `/api/orders/${don.huy}/status`, { status: "cancelled", lyDo: "OTHER", ghiChu: "Khách đổi kế hoạch" });
  await lap("xong", A.BH, { bookerPartyId: party(A.DT) }); await xn("xong"); await thu("xong", 3467500);
  await lap("le", A.BH); await xn("le");
  await lap("cho", A.DT, {}, [motor()]); await gui("cho");
  await lap("dt", A.DT); await gui("dt"); await hdv("dt");
  await lap("du", A.DT); await gui("du"); await thu("du", 3467500); // đối tác đã trả đủ, chưa chốt: phiếu không còn mã QR
  await lap("dtNhap", A.DT);
  await lap("to", A.TV, { tuCach: org }); await ok("gửi quản lý", A.TV, "POST", `/api/orders/${don.to}/gui-quan-ly`, {}); await ok("quản lý gửi", A.NAM, "POST", `/api/orders/${don.to}/gui-don`, {});
  await lap("tt", A.TT, { bookerPartyId: party(A.DT) });
  // Đơn Trả sau cách ghi cũ, hướng dẫn viên phụ trách (lượt sửa 27/12: không thấy «Hạn trả … · còn nợ …»).
  await ok("hạn mức trả sau", A.CHU, "POST", "/api/tra-sau/han-muc", { partyId: party(A.DT), hanMuc: 50000000, gioTra: 168, gioAnHan: 0, lyDo: "thử" });
  await lap("tsCu", A.BH, { bookerPartyId: party(A.DT), paymentTerm: "CREDIT" }); await xn("tsCu"); await hdv("tsCu");
  await lap("bo", A.BH); await xn("bo"); await ok("xoá đơn", A.CHU, "POST", `/api/orders/${don.bo}/xoa`, { lyDo: "Lập nhầm" });
  // «Đã trả đủ» chỉ bấm được từ ngày đi: lùi ngày đi của một đơn thử (gỡ trigger khoá dịch vụ TRÊN D1 TẠM).
  for (const t of env.sql("SELECT name FROM sqlite_master WHERE type='trigger' AND tbl_name = 'order_service'")) env.sql(`DROP TRIGGER ${t.name}`);
  env.sql(`UPDATE order_service SET depart_date='${vnDate(-1)}' WHERE order_id='${don.xong}'`);
  const p0 = (await ok("tiền", A.KT, "GET", `/api/orders/${don.xong}/payments`)).json;
  await ok("đã trả đủ", A.KT, "POST", `/api/orders/${don.xong}/delivered`, { khachDaTraDoiTac: p0.mayGhiKhachDaTra ?? 0 });
  await ok("hoàn thành", A.KT, "POST", `/api/orders/${don.xong}/completed`, {});
  await ok("mốc cách ghi sổ mới", A.CHU, "POST", "/api/moc-so-luong-a", { ngay: vnDate(0), tuLucDaDoc: null });
  await sleep(1200);
  await lap("moi", A.DT); await gui("moi"); await hdv("moi");
  await lap("tsMoi", A.BH, { bookerPartyId: party(A.DT), paymentTerm: "CREDIT" }); await xn("tsMoi"); await hdv("tsMoi"); // Trả sau, cách ghi sổ mới
  console.log("✓ dựng dữ liệu");

  // ---- soi từng màn ----
  /** «⋯» cùng hàng nút: tâm dọc của nó nằm trong chiều cao của nút đầu tiên đang hiện. */
  const CUNG_HANG = `(() => { const m = document.querySelector('#actions .hh-viec-khac'); const b = [...document.querySelectorAll('#actions > .nut:not(.hh-viec-khac)')].find((x) => x.getClientRects().length); if (!m || !b) return null;
    const r = m.getBoundingClientRect(), s = b.getBoundingClientRect(), g = r.top + r.height / 2; return g >= s.top && g <= s.bottom && r.right <= innerWidth; })()`;
  const co = (t, ...cau) => cau.forEach((c) => assert.ok(t.includes(c), `thiếu «${c}» trong:\n${t}`));
  const khong = (t, ...cau) => cau.forEach((c) => assert.ok(!t.includes(c), `còn «${c}» trong:\n${t}`));
  const dem = (t, c) => t.split(c).length - 1;
  const LICH_SU = `(() => { const k = document.querySelector('[data-khoi="lich-su"]'); const b = k?.querySelector('button[aria-expanded]'); return b ? { mo: b.getAttribute('aria-expanded'), than: document.getElementById(b.getAttribute('aria-controls'))?.getClientRects().length ?? -1, dong: k.querySelectorAll('[role=listitem]').length } : null; })()`;
  const MO_PHIEU = async (p) => { await p.ev(`document.querySelector('#order [data-action="cong-no-dai-ly"]').click()`); await p.waitFor(`!!document.querySelector('[data-khoi="phieu-cong-no"] [data-so]')`, "phiếu", 10000); await sleep(900); };
  const PHIEU = "document.querySelector('.sheet').innerText";
  const TOAN_MAN = "document.body.innerText";
  const CHI_TIET_HIEN = `(document.querySelector('[data-khoi="phieu-chi-tiet"]')?.getClientRects().length ?? 0) > 0`;
  const MO_BIEN_LAI = async (p) => { await p.ev(`[...document.querySelectorAll('[data-action="send-confirmation"]')].find((x) => x.getClientRects().length).click()`); await p.waitFor(`!!document.querySelector('.confirm-close')`, "hộp ảnh gửi khách", 15000); await sleep(1200); };
  /** [vai, tên, đường, soi, việc làm trước khi chụp]. */
  const M = [
    ["BH", "nhap", `/order?id=${don.nhap}`, async (t, p, w) => {
      khong(t, "Giảm giá", "Tạm tính", "đã trả trước", "Ghi chú thanh toán", "Sửa đưa đón", "Sửa danh sách hành khách", "Đơn nháp — sửa trong biểu mẫu đơn");
      co(t, "Tổng cộng", "Còn lại", "Chờ nhận");
      assert.deepEqual(await p.ev(`[...document.querySelectorAll('[data-action="send-confirmation"]')].map((x) => x.dataset.cap + ":" + x.textContent)`), ["phu:Biên lai khách lẻ", "phu:Biên lai khách lẻ"], "C8, F1: nút viền ở đơn nháp, tên mới");
      assert.equal(dem(t, "khách chưa có tên"), 1, "một câu thiếu tên");
      assert.equal(await p.ev(`[...document.querySelectorAll('main a[href^="/order-form"]')].filter((x) => x.getClientRects().length).length`), 1, "một lối «Sửa»");
      if (w === 390) assert.equal(await p.ev(CUNG_HANG), true, "⋯ cùng hàng nút");
    }],
    ["BH", "giam", `/order?id=${don.giam}`, async (t, p, w) => {
      co(t, "Tạm tính", "Giảm giá", "50.000", "Thu nốt khi lên tàu", "Chờ nhận", "Chờ Bán hàng nhận", "Đơn đã xác nhận: dịch vụ và đơn giá đã khoá.", "Đối tác nợ Tour Đảo");
      khong(t, "Còn sửa được", "Tổng thành tiền", "Phần mềm kế toán"); // C7: Bán hàng không đánh dấu được ⇒ không có khối khi chưa đánh dấu
      const tm = await p.ev(TOAN_MAN); co(tm, "Biên lai khách lẻ"); khong(tm, "Xem ảnh gửi khách");
      if (w === 390) assert.equal(await p.ev(CUNG_HANG), true, "⋯ cùng hàng nút");
      const l = await p.ev(LICH_SU);
      assert.deepEqual([l.mo, l.than, l.dong >= 2], ["false", 0, true], "Lịch sử đóng sẵn, đủ dòng trong trang");
      await p.ev(`document.querySelector('[data-khoi="lich-su"] button').focus()`);
      await p.send("Input.dispatchKeyEvent", { type: "keyDown", key: "Enter", code: "Enter", windowsVirtualKeyCode: 13, text: "\r" });
      await p.send("Input.dispatchKeyEvent", { type: "keyUp", key: "Enter", code: "Enter", windowsVirtualKeyCode: 13 });
      await sleep(200);
      const l2 = await p.ev(LICH_SU);
      assert.deepEqual([l2.mo, l2.than > 0], ["true", true], "phím Enter mở Lịch sử");
      assert.equal(await p.ev(`document.querySelector('[data-khoi="khach-hang"] a[href^="tel:"]')?.getAttribute('href')`), "tel:0903300011");
    }],
    ["KT", "no", `/order?id=${don.no}`, async (t) => { co(t, "Tổng cộng", "Đối tác nợ Tour Đảo", "mới được sửa hoặc huỷ đơn này", "Phần mềm kế toán"); khong(t, "Khách hàng đã trả trước", "Tổng giá đại lý", "Số khách thì bạn sửa được"); assert.equal(dem(t, "⋯ rồi chọn"), 1); }],
    ["BH", "huy", `/order?id=${don.huy}`, async (t) => { khong(t, "Chờ nhận", "Chờ Bán hàng nhận", "Chọn Hướng dẫn viên", "cần đủ trước khi xe chạy", "Chưa xếp xe", "Đánh dấu được khi đơn đã xác nhận"); co(t, "Đã huỷ", "1/3"); }], // G3: đơn huỷ không nhắc xếp xe, không nhắc đánh dấu
    ["CHU", "huy", `/order?id=${don.huy}`, async (t, p) => {
      khong(t, "Chờ nhận", "Chờ Bán hàng nhận", "cần đủ trước khi xe chạy");
      await p.ev(`document.querySelector('[data-action="viec-khac"]').click()`); await sleep(500);
      co(await p.ev(PHIEU), "Chọn Hướng dẫn viên"); // ADR-0030 S20-5: đơn huỷ vẫn giao được người theo dõi khách
      await p.ev("document.querySelector('.sheet .sheet-close').click()"); await sleep(400);
    }],
    ["KT", "xong", `/order?id=${don.xong}`, async (t) => { khong(t, "Chờ nhận", "Chờ Bán hàng nhận", "cần đủ trước khi xe chạy"); co(t, "Hoàn thành", "Đã thu"); }],
    ["BH", "cho", `/order?id=${don.cho}`, async (t, p) => {
      khong(t, "Chưa tải được");
      const k = await p.ev(`document.querySelector('[data-khoi="khach-hang"]').innerText`);
      khong(k, "Tên\n", "Số điện thoại", "—"); co(k, "Nguyễn Cộng Tác");
    }],
    ["HDV", "no", `/order?id=${don.no}`, async (t, p) => { co(t, "Hướng dẫn viên không sửa hoặc huỷ đơn ở đây", "Lê Bán Hàng"); khong(t, "Phần đối tác", "Đối tác nợ Tour Đảo", "Tổng giá đại lý"); khong(await p.ev(TOAN_MAN), "Biên lai khách lẻ"); }], // C1; F3 (chủ 27/12): không nút biên lai ở mọi đơn
    ["HDV", "moi", `/order?id=${don.moi}`, async (t, p) => { co(t, "Đối tác không nhờ thu hộ ở đơn này"); khong(t, "Không cần thu thêm của khách", "Phần đối tác", "Đối tác nợ Tour Đảo", "Tổng giá đại lý", "Tổng cộng"); khong(await p.ev(TOAN_MAN), "Biên lai khách lẻ"); }], // C1, C2
    // Lượt sửa 27/12 (Đ-C1): danh sách của hướng dẫn viên không có số đối tác nợ ở thẻ, cột «Còn thu», kể cả phần xổ xuống của đơn cách cũ.
    ["HDV", "tra-sau-cu", `/order?id=${don.tsCu}`, async (t, p) => { const tm = await p.ev(TOAN_MAN); co(tm, "Trả sau"); khong(tm, "còn nợ", "Đối tác nợ Tour Đảo", "Biên lai khách lẻ"); }],
    ["HDV", "tra-sau-moi", `/order?id=${don.tsMoi}`, async (t, p) => { const tm = await p.ev(TOAN_MAN); khong(tm, "còn nợ", "Đối tác nợ Tour Đảo", "Biên lai khách lẻ", "Tổng cộng"); }],
    ["HDV", "ds-don", "/orders", async (t, p) => { await sleep(1500); khong(await p.ev(TOAN_MAN), "Đối tác nợ Tour Đảo"); khong(await p.ev(`[...document.querySelectorAll('.order-card-details')].map((x) => x.textContent).join(' | ')`), "Đối tác nợ", "thu hộ tiền mặt"); }],
    ["TT", "nguoi-khac", `/order?id=${don.no}`, async (t) => { co(t, "không có quyền xem", "Về Đơn hàng"); khong(t, "mới được thay đổi", "Tải lại đơn"); }],
    ["TT", "cua-minh", `/order?id=${don.tt}`, async (t) => { co(t, "Tổng cộng", "Còn lại"); }],
    ["TX", "don", `/order?id=${don.no}`, async (t) => { co(t, "Tài khoản này không dùng được màn hình đơn"); khong(t, "Tải lại đơn", "Về Đơn hàng"); }],
    ["TX", "toi", "/account", async (t) => { khong(t, "hạng Hạng"); assert.equal(dem(t, "••••0709"), 1, "bằng lái hiện một lần"); }],
    ["CHU", "da-xoa", "/thung-rac", async (t, p) => {
      co(t, "Đơn hàng", "Chưa có gì đã xoá ở: Hồ sơ, Tài khoản"); khong(t, "Chưa có hồ sơ nào đã xoá");
      assert.equal(await p.ev(`[...document.querySelectorAll('main section.khoi')].filter((x) => x.getClientRects().length && x.id.startsWith('tr-')).length`), 1, "chỉ khối có dữ liệu");
    }],
    ["CHU", "da-xoa-xe", "/thung-rac?loai=xe", async (t) => { co(t, "Chưa có xe nào đã xoá."); }],
    ["BH", "hoa-hong", "/hoa-hong", async (t) => { khong(t, "còn thiếu mức hôm nay"); co(t, "Cấp cho đối tác tự đăng ký"); }],
    ["KT", "hoa-hong", "/hoa-hong", async (t) => { co(t, "còn thiếu mức hôm nay"); }],
    ["NAM", "to-chuc", `/to-chuc?id=${org}`, async (t) => { khong(t, "không còn nợ", "Không có đơn nào còn nợ"); co(t, "Tổ chức chưa được Trả sau"); }],
    ["DT", "ds-don", "/orders", async (t, p, w) => { khong(t, "Đối tác nợ Tour Đảo"); if (w === 390) co(t, "Bạn còn phải trả Tour Đảo"); const xo = await p.ev(`[...document.querySelectorAll('.order-card-details')].map((x) => x.textContent).join(' | ')`); co(xo, "Mã đơn"); khong(xo, "Tổng "); }], // Đ-E5 (lượt sửa 27/12): không «Tổng» ở mọi đơn, kể cả nháp, chờ, huỷ
    ["KT", "ds-don", "/orders", async (t, p, w) => { if (w === 390) co(t, "Đối tác nợ Tour Đảo"); khong(t, "Bạn còn phải trả"); }],
    ["BH", "ds-don", "/orders", async (t, p) => { co(await p.ev(`[...document.querySelectorAll('.order-card-details')].map((x) => x.textContent).join(' | ')`), "Tổng "); }], // vai khác giữ «Tổng»
    // Đ-B (lượt sửa 27/12): Thực tập không còn ô «Giảm giá» khoá và câu kèm; Bán hàng vẫn có ô.
    ["TT", "tao-don", "/order-form", async (t, p) => { khong(await p.ev(TOAN_MAN), "Thực tập không được giảm giá"); assert.equal(await p.ev("document.getElementById('discount').getClientRects().length"), 0, "ô giảm giá của Thực tập không hiện"); }],
    ["BH", "tao-don", "/order-form", async (t, p) => { assert.ok((await p.ev("document.getElementById('discount').getClientRects().length")) > 0, "Bán hàng vẫn có ô giảm giá"); }],
    ["DT", "dt", `/order?id=${don.dt}`, async (t, p) => { co(t, "Bạn còn phải trả Tour Đảo", "Quét QR thanh toán"); khong(t, "Khách hàng đã trả trước", "Giảm giá", "Hoa hồng", "hoa hồng"); const tm = await p.ev(TOAN_MAN); co(tm, "Biên lai khách lẻ"); khong(tm, "Tạo biên nhận cho khách"); }],
    ["DT", "nhap", `/order?id=${don.dtNhap}`, async (t) => { co(t, "Gửi đơn", "Tổng giá đại lý"); khong(t, "Sửa danh sách hành khách"); }],
    // D2: có mã ⇒ tên hộp «Quét QR thanh toán», số cần chuyển một lần, ba dòng tài khoản, chi tiết đóng sẵn; không mã ⇒ tên phiếu, chi tiết mở sẵn.
    ["DT", "phieu", `/order?id=${don.dt}`, async (t, p) => {
      const s = await p.ev(PHIEU);
      co(s, "Quét QR thanh toán", "Số cần chuyển", "Chủ tài khoản", "Nội dung", "Xem chi tiết công nợ", "Lưu ảnh", "Đóng"); khong(s, "Phiếu công nợ với Tour Đảo");
      assert.equal(dem(s, "Số cần chuyển"), 1, "số cần chuyển một lần");
      assert.equal(await p.ev(CHI_TIET_HIEN), false, "chi tiết đóng sẵn");
      await p.ev(`document.querySelector('.sheet [aria-controls][aria-expanded="false"]').click()`); await sleep(300);
      assert.equal(await p.ev(CHI_TIET_HIEN), true, "bấm thì mở chi tiết");
      co(await p.ev(PHIEU), "Tổng công nợ");
    }, MO_PHIEU],
    ["DT", "phieu-het-no", `/order?id=${don.du}`, async (t, p) => { const s = await p.ev(PHIEU); co(s, "Phiếu công nợ với Tour Đảo", "Tổng công nợ"); khong(s, "Quét QR thanh toán", "Số cần chuyển"); assert.equal(await p.ev(CHI_TIET_HIEN), true, "không có mã ⇒ chi tiết mở sẵn"); co(t, "Xem phiếu công nợ"); }, MO_PHIEU],
    ["DT", "tao-don", "/order-form", async (t) => { khong(t, "Hoa hồng", "hoa hồng"); }], // E1
    // D1 (chủ 27/12): Kế toán thuần giữ «Phiếu công nợ»; Quản trị theo tên mới.
    ["KT", "phieu", `/order?id=${don.dt}`, async (t, p) => { co(t, "Phiếu công nợ"); khong(t, "Quét QR thanh toán"); const s = await p.ev(PHIEU); co(s, "Phiếu công nợ với Tour Đảo", "Số cần chuyển", "Xem chi tiết công nợ"); }, MO_PHIEU],
    ["QT", "phieu", `/order?id=${don.dt}`, async (t, p) => { co(t, "Quét QR thanh toán"); const s = await p.ev(PHIEU); co(s, "Quét QR thanh toán", "Số cần chuyển"); khong(s, "Phiếu công nợ với Tour Đảo"); }, MO_PHIEU],
    // F1: hộp mang tên «Biên lai khách lẻ» (cùng tên nút, lượt sửa 27/12), có nút «Đóng» cho văn phòng; bấm thì hộp đóng.
    ["BH", "bien-lai", `/order?id=${don.giam}`, async (t, p) => {
      assert.equal(await p.ev("document.getElementById('confirm-sheet-title').innerText"), "Biên lai khách lẻ");
      co(await p.ev("document.querySelector('.confirm-foot').innerText"), "Đóng");
      await p.ev("document.querySelector('.confirm-close').click()"); await sleep(500);
      assert.equal(await p.ev("!!document.querySelector('.confirm-close')?.getClientRects().length"), false, "bấm «Đóng» thì hộp đóng");
    }, MO_BIEN_LAI],
    ["KT", "du", `/order?id=${don.du}`, async () => {}],
    ["KT", "tra-sau-cu", `/order?id=${don.tsCu}`, async (t, p) => { co(await p.ev(TOAN_MAN), "còn nợ"); }], // chống bài rỗng: văn phòng vẫn thấy dòng hạn trả kèm số nợ
    ["KT", "moi", `/order?id=${don.moi}`, async () => {}],
    ["BH", "le", `/order?id=${don.le}`, async () => {}],
    ["BH2", "no", `/order?id=${don.no}`, async () => {}],
    // C5: ô «Còn thiếu» của Bán hàng thường ghi «Của tôi»; Quản lý bán hàng giữ «Toàn công ty».
    ["BH", "trang-chu", "/", async (t, p, w) => { if (w === 390) co(await p.ev("document.querySelector('.dash-so-thieu').closest('a').innerText"), "Của tôi"); }],
    ["BH2", "trang-chu", "/", async (t, p, w) => { if (w === 390) co(await p.ev("document.querySelector('.dash-so-thieu').closest('a').innerText"), "Của tôi", "Không có đơn nào"); }],
    ["QLBH", "trang-chu", "/", async (t, p, w) => { if (w === 390) co(await p.ev("document.querySelector('.dash-so-thieu').closest('a').innerText"), "Toàn công ty"); }],
  ];
  const loc = process.env.MAN ? process.env.MAN.split(",") : null;
  let vaiCu = null, p = null;
  for (const [v, ten, duong, soi, truoc] of M) {
    if (loc && !loc.includes(`${v}-${ten}`)) continue;
    if (vaiCu !== v) {
      p?.close();
      p = await env.openPage({ width: 390, height: 844, mobile: true });
      const c = await env.login(A[v]);
      await p.send("Network.setCookie", { name: c.name, value: c.value, url: env.base, httpOnly: true });
      vaiCu = v;
    }
    for (const [w, h, mobile] of [[390, 844, true], [1280, 800, false]]) {
      const nhan = `${v}-${ten}-${w}`;
      const dat = (hh) => p.send("Emulation.setDeviceMetricsOverride", { width: w, height: hh, deviceScaleFactor: 1, mobile });
      try {
        await dat(h);
        await p.send("Page.navigate", { url: env.base + duong });
        await sleep(600);
        await p.waitFor("document.readyState === 'complete' && (document.querySelector('main')?.innerText.length ?? 0) > 40", nhan, 20000);
        await sleep(2000);
        if (truoc) await truoc(p, w);
        const cao = truoc ? h : await p.ev("document.documentElement.scrollHeight");
        await dat(Math.max(h, cao)); await sleep(300);
        writeFileSync(join(ANH, `${nhan}.png`), Buffer.from((await p.send("Page.captureScreenshot", { format: "png" })).result.data, "base64"));
        await dat(h); await sleep(150);
        if (!CHI_CHUP) {
          const t = await p.ev("document.querySelector('main').innerText");
          assert.ok(await p.ev("document.documentElement.scrollWidth <= innerWidth"), "không tràn ngang");
          await soi(t, p, w);
          if (AXE) {
            await p.ev(AXE + ";0");
            const vp = await p.ev(`axe.run(document, { runOnly: { type: "tag", values: ["wcag2a","wcag2aa","wcag21a","wcag21aa"] }, resultTypes: ["violations"] }).then((r) => r.violations.map((v) => v.id + ": " + v.nodes.slice(0, 2).map((x) => x.target.join(" ")).join(", ")))`);
            // Nợ CÓ TỪ TRƯỚC đợt này (web/thong-bao-ui.ts không đổi): chuông có số tin chưa đọc thì chữ thấy được khác `aria-label` «Thông báo» — ghi ở sổ thi công 2026-12-27, chưa sửa.
            assert.deepEqual(vp.filter((x) => !x.startsWith("meta-viewport") && x !== "label-content-name-mismatch: .bell"), [], "axe"); // meta-viewport: chủ chọn khoá phóng to cho PWA (như mọi kịch bản khác)
          }
          assert.deepEqual(p.consoleErrors, [], "không lỗi console");
        }
        console.log(`✓ ${nhan} (cao ${cao})`);
      } catch (e) {
        hong.push(nhan);
        console.log(`✗ ${nhan}: ${e.message.slice(0, 1500)}`);
        p.consoleErrors.length = 0;
      }
    }
  }
  p?.close();
} finally {
  await env.stop();
}
console.log(hong.length ? `HỎNG ${hong.length}: ${hong.join(", ")}` : "TẤT CẢ ĐẠT");
process.exitCode = hong.length ? 1 : 0;
