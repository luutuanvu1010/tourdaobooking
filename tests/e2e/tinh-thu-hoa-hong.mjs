// Tính thử hoa hồng trước khi gửi đơn (ADR-0243 Đ1, Đ3; kế hoạch bản 1 Task 4 Bước 1) trên API THẬT (wrangler dev, D1 local tạm): lặp qua HTTP các ca (a), (b), (c), (f), (g),
// (h), (i) của bài route src/modules/orders/tinh-thu-route.test.ts với ĐÚNG các con số đó (ca tổ chức (d), (e) chỉ ở bài route). Mức 10%, dịch vụ 2 người lớn × 500.000 ⇒ thành
// tiền 1.000.000, hoa hồng 100.000, giá đại lý 900.000; bật phí với giá gốc đưa đón 25.000 mỗi khách, một lượt đón ⇒ phí 50.000, «Bạn trả Công ty» 950.000.
// D1 chung với kịch bản khác: mã danh mục riêng ZQH1 (500.000 người lớn); hai tài khoản Đối tác dùng một lần do Nhân sự tạo (tên theo Date.now()): đại lý vai «Công ty lữ hành» có
// mức hoa hồng RIÊNG của hồ sơ đó (không thêm mức theo vai — so-dai-ly.mjs thêm mức theo vai Công ty lữ hành mỗi ngày một lần và đếm đúng một dòng), và lễ tân vai «Lễ tân khách
// sạn» (vai không có mức nào ở bộ e2e) cho ca (c). Phí: tests/e2e/lib-phi-don.mjs (khu vực thử, bật phí từ hôm nay; đầu ca phí phải đang tắt) + một dòng giá gốc 25.000 cho ZQH1
// gieo thẳng `ctl_service_transfer_price` như phi-don-gia-goc.mjs; `finally` tắt phí và ghi dòng giá gốc rỗng mới. Chỉ đọc tài khoản dùng chung.
// Ca (g) đếm số dòng MỌI bảng (tên lấy từ sqlite_master, có lg_lan_gui) trước và sau ba lần gọi; các kịch bản cùng nhóm chạy LẦN LƯỢT trên một D1 (run.mjs) nên không ai ghi chen.
import assert from "node:assert/strict";
import { ACCOUNTS, call, randomPhone, session, sql, sqlRows, vnDate } from "./lib.mjs";
import { dungPhiDon, luotDon } from "./lib-phi-don.mjs";

const MA = "ZQH1";
const AT = "'2026-01-01T00:00:00.000Z'";
await sql(`INSERT INTO catalog_item (code,name,unit,price_adult,price_child,price_senior,price_infant,note_child,note_senior,note_infant,sheet_row,in_sheet,first_seen_at,updated_at) VALUES
  ('${MA}','Tour tính thử hoa hồng','perPax',500000,NULL,NULL,NULL,NULL,NULL,NULL,98,1,${AT},${AT})
  ON CONFLICT(code) DO UPDATE SET name = excluded.name, price_adult = excluded.price_adult, in_sheet = 1`);

const ACC = await session(ACCOUNTS.accountant);
const ADM = await session(ACCOUNTS.admin);
const HR = await session(ACCOUNTS.hr);
const SALES = await session(ACCOUNTS.salesA);
const CHU = String(Date.now()).slice(-6).replace(/\d/g, (d) => "ABCDEGHKLM"[d]); // tên người không chứa chữ số
const phai = (r, status, nhan) => { assert.equal(r.status, status, `${nhan}: ${r.status} ${JSON.stringify(r.body)}`); return r.body; };

/** Nhân sự tạo tài khoản Đối tác theo vai (đường thật); chưa có PIN (ADR-0191) thì Quản trị cấp PIN đầu bằng «Đặt lại PIN»; rồi đăng nhập thật. */
const taoDoiTac = async (fullName, vai) => {
  const phone = randomPhone();
  const b = phai(await call(HR, "POST", "/api/staff", { taoHoSoMoi: true, fullName, phone, roles: [vai] }), 201, `Nhân sự tạo tài khoản Đối tác vai ${vai}`);
  assert.deepEqual(b.staff.permissions, ["PARTNER"]);
  const pin = b.pin ?? phai(await call(ADM, "POST", `/api/staff/${b.staff.id}/reset-pin`), 200, "Quản trị cấp PIN đầu").pin;
  return { partyId: b.staff.partyId, cookie: await session({ phone, pin }) };
};
const DL = await taoDoiTac(`Đại Lý Tính Thử ${CHU}`, "TRAVEL_AGENCY");
const LT = await taoDoiTac(`Lễ Tân Tính Thử ${CHU}`, "HOTEL_RECEPTION");
phai(await call(ACC, "POST", "/api/pricing/hoa-hong", { doiTuong: { loai: "DOI_TAC", partyId: DL.partyId }, phamVi: "ALL", kieu: "RATE", tyLeBp: 1000, tuNgay: vnDate(0) }), 201, "Kế toán đặt mức 10% riêng của đại lý");
console.log("✓ dựng: Nhân sự tạo hai tài khoản Đối tác (Công ty lữ hành, Lễ tân khách sạn); Kế toán đặt mức 10% riêng của đại lý");

const svc = (legs = []) => ({ kind: "catalog", catalogCode: MA, pickupChoice: legs.length > 0 ? "DON" : "KHONG_DON", pax: { adult: 2, child: 0, senior: 0, infant: 0 }, catalogPriceSeen: { adult: 500000 }, departDate: vnDate(4), legs });
const than = (extra = {}, legs = []) => ({ services: [svc(legs)], ...extra });
const tinhThu = (c, body) => call(c, "POST", "/api/orders/tinh-thu", body);
const TONG_A = { thanhTien: 1_000_000, hoaHong: 100_000, giaDaiLy: 900_000 };

// ---- (a) Đối tác cá nhân, thân CHỈ có services
const a = phai(await tinhThu(DL.cookie, than()), 200, "(a)");
assert.deepEqual(a.doiTac.tong, TONG_A);
assert.equal(a.doiTac.duKien, true);
assert.equal(a.phiDon, null);
assert.equal(a.traCongTy, 900_000);
assert.doesNotMatch(JSON.stringify(a), /rateBp|perPax|tyLe|"muc"|giaVon|%/, "không lộ tỷ lệ");
console.log("✓ (a) Đối tác cá nhân ⇒ 200: 1.000.000 / 100.000 / 900.000, dự kiến, không dòng phí, trả Công ty 900.000");

// ---- (c) dịch vụ chưa có mức (vai Lễ tân khách sạn không có mức nào)
const c = phai(await tinhThu(LT.cookie, than()), 200, "(c)");
assert.equal(c.doiTac.choCongTyCaiMuc, true);
assert.equal(c.doiTac.tong.hoaHong, null);
assert.equal(c.traCongTy, null);
console.log("✓ (c) chưa có mức ⇒ choCongTyCaiMuc, hoa hồng null, trả Công ty null (không bao giờ 0)");

// ---- (f) Bán hàng 403, Kế toán 403
for (const [nhan, ck] of [["Bán hàng", SALES], ["Kế toán", ACC]]) {
  const r = await tinhThu(ck, than());
  assert.equal(r.status, 403, `${nhan}: ${JSON.stringify(r.body)}`);
  assert.equal("doiTac" in (r.body ?? {}), false);
}
console.log("✓ (f) Bán hàng 403; Kế toán 403");

// ---- (i) thân có khoá phiDon ⇒ cùng mã lỗi với POST /api/orders
{
  const body = than({ phiDon: [] });
  const r = await tinhThu(DL.cookie, body);
  const lap = await call(DL.cookie, "POST", "/api/orders", { ...body, customerName: "Khách Tính Thử", customerPhone: "0912345678" });
  assert.deepEqual([r.status, r.body?.error?.code], [400, "transfer_fee_not_allowed"], JSON.stringify(r.body));
  assert.deepEqual([lap.status, lap.body?.error?.code], [r.status, r.body.error.code], JSON.stringify(lap.body));
}
console.log("✓ (i) thân có khoá phiDon ⇒ 400 transfer_fee_not_allowed, y như POST /api/orders");

const phi = await dungPhiDon(ADM, { nhan: "TTH", muc: 25_000 });
const gieoGiaGoc = async (moiKhach) => {
  const luc = new Date().toISOString();
  await sql(`INSERT INTO ctl_service_transfer_price (id, catalog_code, per_pax_price, private_price, valid_from_at, created_at, updated_at) VALUES ('${crypto.randomUUID()}', '${MA}', ${moiKhach ?? "NULL"}, NULL, '${luc}', '${luc}', '${luc}')`);
};
try {
  await gieoGiaGoc(25_000);
  const luot = [luotDon(phi.ks.id)];

  // ---- (b) bật phí, một lượt đón
  const b = phai(await tinhThu(DL.cookie, than({}, luot)), 200, "(b)");
  assert.deepEqual(b.doiTac.tong, TONG_A, "phí không vào hoa hồng");
  assert.equal(b.phiDon, 50_000);
  assert.equal(b.traCongTy, 950_000);
  console.log("✓ (b) bật phí, giá gốc 25.000 mỗi khách, một lượt đón ⇒ phí 50.000, trả Công ty 950.000");

  // ---- (g) chỉ đọc: số dòng MỌI bảng trước và sau ba lần gọi (phiên đã mở từ trước)
  const bang = (await sqlRows("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%' ORDER BY name")).map((x) => x.name);
  assert.ok(bang.includes("lg_lan_gui"), "danh sách bảng phải có lg_lan_gui");
  for (const t of ["orders", "order_service", "order_item", "audit_log", "pty_party"]) assert.ok(bang.includes(t), t);
  // D1 giới hạn số vế của câu UNION ALL ⇒ mỗi cụm 50 bảng là MỘT dòng, mỗi bảng một cột đếm (câu con).
  const dem = async () => {
    const kq = {};
    for (let i = 0; i < bang.length; i += 50) {
      const cum = bang.slice(i, i + 50);
      const [dong] = await sqlRows(`SELECT ${cum.map((t, j) => `(SELECT count(*) FROM "${t}") AS c${j}`).join(", ")}`);
      cum.forEach((t, j) => { kq[t] = Number(dong[`c${j}`]); });
    }
    return kq;
  };
  const truoc = await dem();
  assert.equal(Object.keys(truoc).length, bang.length, "đếm đủ mọi bảng");
  assert.equal((await tinhThu(DL.cookie, than({}, luot))).status, 200);
  assert.equal((await tinhThu(LT.cookie, than())).status, 200);
  assert.equal((await tinhThu(SALES, than())).status, 403);
  const sau = await dem();
  const lech = bang.filter((t) => truoc[t] !== sau[t]).map((t) => `${t}: ${truoc[t]} → ${sau[t]}`);
  assert.deepEqual(lech, [], "ba lần gọi không thêm / bớt dòng nào");
  console.log(`✓ (g) chỉ đọc: ${bang.length} bảng (có lg_lan_gui), số dòng trước và sau ba lần gọi bằng nhau`);
} finally {
  await phi.donDep();
  try { await new Promise((r) => setTimeout(r, 5)); await gieoGiaGoc(null); } catch (e) { console.error(`dọn «giá gốc ${MA}» lỗi: ${e?.message ?? e}`); }
}

// ---- (h) số tính thử = số sau khi gửi; bên đặt = hồ sơ bản tính thử đã dùng (đơn nháp, không lượt đón)
{
  const thu = phai(await tinhThu(DL.cookie, than()), 200, "(h) tính thử");
  const lap = phai(await call(DL.cookie, "POST", "/api/orders", { ...than(), customerName: "Khách Tính Thử", customerPhone: "0912345678" }), 201, "(h) lập đơn");
  const id = lap.order.id;
  const tm = phai(await call(DL.cookie, "GET", `/api/orders/${id}/thuong-mai`), 200, "(h) phần hoa hồng của đơn");
  assert.deepEqual(tm.doiTac.tong, thu.doiTac.tong, "tong sau khi gửi = tong tính thử");
  assert.deepEqual(tm.doiTac.tong, TONG_A);
  assert.equal(lap.order.bookerPartyId, DL.partyId, "bên đặt của đơn = hồ sơ của đại lý");
  assert.equal((await sqlRows(`SELECT booker_party_id AS b FROM orders WHERE id = '${id}'`))[0].b, DL.partyId, "cột booker_party_id trên D1");
}
console.log("✓ (h) cùng thân qua POST /api/orders ⇒ phần hoa hồng của đơn nháp có đúng tong của bản tính thử; bên đặt = hồ sơ đại lý");
console.log("E2E TINH-THU-HOA-HONG OK");
