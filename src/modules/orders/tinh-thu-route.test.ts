// ADR-0243 Đ1, Đ2, Đ3 — route chỉ đọc `POST /api/orders/tinh-thu` qua cả ứng dụng (tests/audit/harness.mjs — SQLite thật dựng từ migrations/). Mọi giá trị là GIẢ.
// Mức 10% cho loại của đối tác (Đại lý lữ hành), dịch vụ 2 người lớn × 500.000 ⇒ thành tiền 1.000.000, hoa hồng 100.000, giá đại lý 900.000; bật phí đưa đón với giá gốc 25.000 mỗi khách,
// một lượt đón ⇒ phí 50.000, «Bạn trả Công ty» 950.000. Ai thấy: một hàm `cheDoThuongMai` như trang Chi tiết đơn (người quản lý thấy bản tính thay tổ chức, thành viên không).
// Cuối tệp: hàng rào tĩnh «thân route tính thử không có lệnh ghi» (sổ hàng rào docs/SO-HANG-RAO.md).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { world, seedStaff, khaiKhongCanKiemVe } from "../../../tests/audit/harness.mjs";

const SALES = "11111111-1111-4111-8111-111111111111";
const KT = "44444444-4444-4444-8444-444444444444";
const ADM = "55555555-5555-4555-8555-555555555555";
const DT = "88888888-8888-4888-8888-888888888801"; // Đối tác cá nhân (hồ sơ mang vai Đại lý lữ hành)
const QL = "66666666-6666-4666-8666-666666666601"; // người quản lý của tổ chức ORG
const TV = "66666666-6666-4666-8666-666666666603"; // thành viên của ORG
const LA = "66666666-6666-4666-8666-666666666604"; // Đối tác không dính ORG
const CHUA_VAI = "66666666-6666-4666-8666-666666666605"; // Đối tác chưa có vai trò (hình dạng kiểu cũ)
const ORG = "dda00000-0000-4000-8000-0000000000a1";
const AT = "2026-10-01T00:00:00.000Z";
const BEN = "a941dd7d-faab-4098-9ab9-1df7fa6dd551"; // Bến tàu du lịch Nha Trang (0010)
const ngayVN = (n: number) => new Date(Date.now() + 7 * 3600e3 + n * 86400e3).toISOString().slice(0, 10);
type W = ReturnType<typeof world>;
type Res = { status: number; text: string; json: any };

/** `muc` = có mức 10% cho loại Đại lý lữ hành; `phi` = bật phí đưa đón hôm nay + giá gốc 25.000 mỗi khách của ZA1. */
async function setup(v: { muc?: boolean; phi?: boolean } = {}): Promise<W> {
  const w = world();
  seedStaff(w.sqlite, { id: SALES, phone: "0900000001", name: "An Bán", perms: ["SALES"] });
  seedStaff(w.sqlite, { id: KT, phone: "0900000004", name: "Lan Kế Toán", perms: ["ACCOUNTING"] });
  seedStaff(w.sqlite, { id: ADM, phone: "0900000006", name: "Quản Trị", perms: ["ADMIN"] });
  seedStaff(w.sqlite, { id: DT, phone: "0900000021", name: "Đại Lý Cá Nhân", perms: ["PARTNER"] });
  seedStaff(w.sqlite, { id: QL, phone: "0900000022", name: "Nam Quản Lý", perms: ["PARTNER"] });
  seedStaff(w.sqlite, { id: TV, phone: "0900000023", name: "Tú Thành Viên", perms: ["PARTNER"] });
  seedStaff(w.sqlite, { id: LA, phone: "0900000024", name: "Lạ Đối Tác", perms: ["PARTNER"] });
  seedStaff(w.sqlite, { id: CHUA_VAI, phone: "0900000025", name: "Chưa Vai", perms: ["PARTNER"], kieuCu: true });
  w.sqlite.exec("INSERT INTO catalog_item (code, name, unit, price_adult, in_sheet, first_seen_at, updated_at) VALUES ('ZA1', 'Tour đảo', 'perPax', 500000, 1, '2026-01-01', '2026-01-01')");
  khaiKhongCanKiemVe(w.sqlite, "ZA1"); // ADR-0276 Đ1: dịch vụ mẫu khai RÕ «không cần kiểm vé» (đường miễn) để bài giữ nghĩa «đơn thường, xác nhận ngay»
  w.sqlite.prepare("INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES (?, 'ORGANIZATION', 'Khách sạn Sunrise', 1, ?, ?)").run(ORG, AT, AT);
  w.sqlite.prepare("INSERT INTO pty_party_role (id, party_id, role_type_code, valid_from_date, created_at, updated_at) VALUES ('r-org', ?, 'TRAVEL_AGENCY', '2026-01-01', ?, ?)").run(ORG, AT, AT);
  for (const [p, loai] of [[QL, "MANAGER_OF"], [TV, "MEMBER_OF"]] as const) {
    w.sqlite.prepare("INSERT INTO pty_party_relationship (id, from_party_id, to_party_id, relationship_type_code, valid_from_date, created_at, updated_at) VALUES (?, ?, ?, ?, '2026-10-01', ?, ?)")
      .run(`lk-${p}`, `pty-${p}`, ORG, loai, AT, AT);
  }
  if (v.muc ?? true) {
    const r = await w.call("POST", "/api/pricing/hoa-hong", { as: KT, body: { tuNgay: "2026-01-01", doiTuong: { loai: "VAI", code: "TRAVEL_AGENCY" }, phamVi: "ALL", kieu: "RATE", tyLeBp: 1000 } });
    assert.equal(r.status, 201, r.text);
  }
  if (v.phi) {
    w.sqlite.prepare("INSERT INTO ctl_service_transfer_price (id, catalog_code, per_pax_price, private_price, valid_from_at, created_at, updated_at) VALUES ('gg-za1', 'ZA1', 25000, NULL, ?, ?, ?)").run(AT, AT, AT);
    const r = await w.call("POST", "/api/pricing/phi-don/bat-dau-ap", { as: ADM, body: { ngay: ngayVN(0), tuLucDaDoc: null } });
    assert.equal(r.status, 200, r.text);
  }
  return w;
}
const OUT = { direction: "OUT", pickupDate: "", pickupTime: "06:30", pickupLocationId: null, pickupPlace: "Khách sạn A", dropoffLocationId: BEN, dropoffPlace: "" };
const svc = (legs: unknown[] = []) => ({
  kind: "catalog", pickupChoice: legs.length > 0 ? "DON" : "KHONG_DON", catalogCode: "ZA1", pax: { adult: 2, child: 0, senior: 0, infant: 0 }, catalogPriceSeen: { adult: 500000 }, departDate: ngayVN(4), legs,
});
const than = (extra: Record<string, unknown> = {}, legs: unknown[] = []) => ({ services: [svc(legs)], ...extra });
const tinhThu = (w: W, as: string, body: unknown): Promise<Res> => w.call("POST", "/api/orders/tinh-thu", { as, body });
const TONG_A = { thanhTien: 1_000_000, hoaHong: 100_000, giaDaiLy: 900_000 };

test("(a) Đối tác cá nhân, thân CHỈ có services ⇒ 200: 1.000.000 / 100.000 / 900.000, dự kiến, không dòng phí, trả Công ty 900.000; không lộ tỷ lệ", async () => {
  const w = await setup();
  const r = await tinhThu(w, DT, than());
  assert.equal(r.status, 200, r.text);
  assert.deepEqual(r.json.doiTac.tong, TONG_A);
  assert.equal(r.json.doiTac.duKien, true);
  assert.equal(r.json.doiTac.choCongTyCaiMuc, false);
  assert.equal(r.json.phiDon, null);
  assert.equal(r.json.phiChuaTinhDuoc, false);
  assert.equal(r.json.traCongTy, 900_000);
  assert.doesNotMatch(r.text, /rateBp|perPax|tyLe|"muc"|giaVon|%/);
});

test("(b) bật phí (bắt đầu áp hôm nay, giá gốc 25.000 mỗi khách), một lượt đón ⇒ phí 50.000, trả Công ty 950.000", async () => {
  const w = await setup({ phi: true });
  const r = await tinhThu(w, DT, than({}, [OUT]));
  assert.equal(r.status, 200, r.text);
  assert.deepEqual(r.json.doiTac.tong, TONG_A, "phí không vào hoa hồng");
  assert.equal(r.json.phiDon, 50_000);
  assert.equal(r.json.phiChuaTinhDuoc, false);
  assert.equal(r.json.traCongTy, 950_000);
});

test("(c) dịch vụ chưa có mức ⇒ «Chờ Công ty cài mức»: hoa hồng tổng null, trả Công ty null (không bao giờ 0)", async () => {
  const w = await setup({ muc: false });
  const r = await tinhThu(w, DT, than());
  assert.equal(r.status, 200, r.text);
  assert.equal(r.json.doiTac.choCongTyCaiMuc, true);
  assert.equal(r.json.doiTac.tong.hoaHong, null);
  assert.equal(r.json.traCongTy, null);
});

test("(d) người quản lý có hiệu lực, tuCach = tổ chức ⇒ 200, số như (a); thành viên cùng thân ⇒ 404 không số", async () => {
  const w = await setup();
  const ql = await tinhThu(w, QL, than({ tuCach: ORG }));
  assert.equal(ql.status, 200, ql.text);
  assert.deepEqual(ql.json.doiTac.tong, TONG_A);
  assert.equal(ql.json.traCongTy, 900_000);
  const tv = await tinhThu(w, TV, than({ tuCach: ORG }));
  assert.equal(tv.status, 404, tv.text);
  assert.equal(tv.json.error.code, "not_found");
  assert.doesNotMatch(tv.text, /doiTac|100000|900000/);
});

test("(e) Đối tác gửi tuCach của tổ chức mình không thuộc ⇒ khác 200, không khoá doiTac; Đối tác chưa có vai trò ⇒ 404", async () => {
  const w = await setup();
  const la = await tinhThu(w, LA, than({ tuCach: ORG }));
  assert.notEqual(la.status, 200, la.text);
  assert.equal("doiTac" in (la.json ?? {}), false);
  const chua = await tinhThu(w, CHUA_VAI, than());
  assert.equal(chua.status, 404, chua.text);
  assert.equal("doiTac" in (chua.json ?? {}), false);
});

// ADR-0243 Đ1 «kể cả tài khoản lai» (lượt soát Task 2, mục Nhỏ (b)). Tài khoản lai chỉ còn dựng được theo hình dạng KIỂU CŨ (ADR-0083 1b/1c; `seedStaff` của khung thử): vai
// trò đối tác đã kết thúc nên không có tư cách cá nhân; nó cũng không gắn được vào tổ chức (lệnh giao người quản lý / thành viên trả 409 `org_account_invalid` «QUYEN_KHAC» cho
// tài khoản giữ quyền nội bộ — parties/to-chuc-route.ts). Nên câu «kể cả tài khoản lai» đúng ở cổng 403 (route cho nó qua), còn lại theo Đ2 «chưa có tư cách nào thì không
// có khối»: 404 như ca (e).
test("tài khoản lai Đối tác + Bán hàng: qua cổng 403 (không phải 403); không có tư cách nào ⇒ 404, không khoá doiTac", async () => {
  const w = await setup();
  const LAI = "66666666-6666-4666-8666-666666666606";
  seedStaff(w.sqlite, { id: LAI, phone: "0900000026", name: "Lai Bán Hàng", perms: ["PARTNER", "SALES"] });
  const r = await tinhThu(w, LAI, than());
  assert.equal(r.status, 404, r.text);
  assert.equal(r.json.error.code, "not_found");
  assert.equal("doiTac" in (r.json ?? {}), false);
});

test("(f) Bán hàng 403; Kế toán 403 (tính thử chỉ cho tài khoản giữ quyền Đối tác)", async () => {
  const w = await setup();
  for (const as of [SALES, KT]) {
    const r = await tinhThu(w, as, than());
    assert.equal(r.status, 403, `${as}: ${r.text}`);
    assert.equal("doiTac" in (r.json ?? {}), false);
  }
});

test("(g) chỉ đọc: số dòng của MỌI bảng (kể cả lg_lan_gui — vé chống bấm trùng) trước và sau ba lần gọi bằng nhau", async () => {
  const w = await setup({ phi: true });
  for (const as of [DT, QL, TV]) await w.token(as); // mở phiên TRƯỚC khi đếm: dòng phiên của lần gọi đầu không phải việc của route
  const bang = (w.q("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%' ORDER BY name") as { name: string }[]).map((r) => r.name);
  assert.ok(bang.includes("lg_lan_gui"), "danh sách bảng phải có lg_lan_gui");
  for (const t of ["orders", "order_service", "order_item", "audit_log", "pty_party"]) assert.ok(bang.includes(t), t);
  const dem = () => Object.fromEntries(bang.map((t) => [t, Number(w.q(`SELECT count(*) AS n FROM "${t}"`)[0].n)]));
  const truoc = dem();
  assert.equal((await tinhThu(w, DT, than({}, [OUT]))).status, 200);
  assert.equal((await tinhThu(w, QL, than({ tuCach: ORG }, [OUT]))).status, 200);
  assert.equal((await tinhThu(w, TV, than({ tuCach: ORG }))).status, 404);
  assert.deepEqual(dem(), truoc);
});

test("(h) số tính thử = số sau khi gửi: cùng thân + trường khách qua POST /api/orders ⇒ phần hoa hồng của đơn nháp có đúng tong của (a); bên đặt = hồ sơ bản tính thử đã dùng", async () => {
  const w = await setup();
  for (const [as, extra, benDat] of [[DT, {}, `pty-${DT}`], [QL, { tuCach: ORG }, ORG]] as const) {
    const thu = await tinhThu(w, as, than(extra));
    assert.equal(thu.status, 200, thu.text);
    const lap = await w.call("POST", "/api/orders", { as, body: { ...than(extra), customerName: "Khách Thử", customerPhone: "0912345678" } });
    assert.equal(lap.status, 201, lap.text);
    const id = lap.json.order.id as string;
    const tm = await w.call("GET", `/api/orders/${id}/thuong-mai`, { as });
    assert.equal(tm.status, 200, tm.text);
    assert.deepEqual(tm.json.doiTac.tong, thu.json.doiTac.tong, `${as}: tong sau khi gửi`);
    assert.equal(w.q("SELECT booker_party_id AS b FROM orders WHERE id = ?", id)[0].b, benDat, `${as}: bên đặt của đơn`);
  }
});

test("(i) thân có khoá phiDon ⇒ cùng mã lỗi với POST /api/orders (transfer_fee_not_allowed)", async () => {
  const w = await setup();
  const body = than({ phiDon: [] });
  const r = await tinhThu(w, DT, body);
  const lap = await w.call("POST", "/api/orders", { as: DT, body: { ...body, customerName: "Khách Thử", customerPhone: "0912345678" } });
  assert.equal(r.status, 400, r.text);
  assert.equal(r.json.error.code, "transfer_fee_not_allowed");
  assert.equal(r.json.error.code, lap.json.error.code);
  assert.equal(r.status, lap.status);
});

test("thân không phải đối tượng ⇒ cùng mã trạng thái và cùng thân phản hồi với POST /api/orders (dòng đầu của validateOrder)", async () => {
  const w = await setup();
  for (const body of [[], "không phải đơn", 7]) {
    const r = await tinhThu(w, DT, body);
    const lap = await w.call("POST", "/api/orders", { as: DT, body });
    assert.equal(r.status, 400, r.text);
    assert.equal(r.status, lap.status, JSON.stringify(body));
    assert.equal(r.text, lap.text, JSON.stringify(body));
  }
});

// ADR-0238 Phần 3 (ruling 2) — mục KHONG_VOI_TOI_CAU_HINH của tests/audit/thung-rac-cau-hinh-khung.mjs trỏ tới ca này: dịch vụ ĐÃ XOÁ (lệnh Xoá thật của danh mục, khuôn
// src/thung-rac-dich-vu.test.ts) trả GIỐNG HỆT từng byte mã không có trong danh mục. Câu báo có chứa chính mã dịch vụ ⇒ thay mã bằng chữ giữ chỗ «<MÃ>» rồi mới so.
test("Thùng rác: tính thử với mã dịch vụ đã xoá ⇒ cùng mã trạng thái, cùng thân (sau khi thay mã bằng «<MÃ>») như mã không có trong danh mục", async () => {
  const w = await setup();
  const QL_XOA = "0e238340-0000-4000-8000-000000000003"; // Quản lý bán hàng + Quyền xoá (cấp riêng) — như src/thung-rac-dich-vu.test.ts
  seedStaff(w.sqlite, { id: QL_XOA, phone: "0907238343", name: "Quản Lý Xoá", perms: ["SALES", "SALES_MANAGER", "DATA_TRASH"], vai: "SALES_MANAGER" });
  w.sqlite.prepare("INSERT INTO stf_permission_adjustment (id, staff_id, permission_type_code, direction, reason, valid_from_at, created_at, updated_at) VALUES ('adj-ql-xoa-dv', ?, 'DATA_TRASH', 'ADD', 'cấp riêng', ?, ?, ?)").run(QL_XOA, AT, AT, AT);
  w.sqlite.exec("INSERT INTO catalog_item (code, name, unit, price_adult, in_sheet, first_seen_at, updated_at) VALUES ('ZXQ1', 'Tour Vxrqm', 'perPax', 500000, 1, '2026-01-01', '2026-01-01')");
  const thanMa = (ma: string) => ({ services: [{ ...svc(), catalogCode: ma }] });
  assert.equal((await tinhThu(w, DT, thanMa("ZXQ1"))).status, 200, "răng: còn sống thì tính được");
  assert.equal((await w.call("PUT", "/api/catalog/ZXQ1/ngung-ban", { as: QL_XOA, body: { ngungBan: true } })).status, 200);
  const xoa = await w.call("POST", "/api/catalog/ZXQ1/xoa", { as: QL_XOA, body: {} });
  assert.equal(xoa.status, 200, xoa.text);
  const daXoa = await tinhThu(w, DT, thanMa("ZXQ1"));
  const khongCo = await tinhThu(w, DT, thanMa("ZXQ9"));
  assert.notEqual(daXoa.status, 200, daXoa.text);
  assert.equal(daXoa.status, khongCo.status);
  assert.equal(daXoa.text.replaceAll("ZXQ1", "<MÃ>"), khongCo.text.replaceAll("ZXQ9", "<MÃ>"));
  assert.doesNotMatch(daXoa.text, /Vxrqm/, "không lộ tên dịch vụ đã xoá");
});

// ---- Hàng rào «chỉ đọc» (ADR-0243 Đ1: route không ghi dòng nào, không ghi nhật ký) ----

test("hàng rào: thân route tính thử gọi cheDoThuongMai và KHÔNG có .batch(, .run(, auditStatement, createOrder", () => {
  const nguon = readFileSync(new URL("./index.ts", import.meta.url), "utf8");
  const dau = nguon.indexOf('"/api/orders/tinh-thu"');
  assert.notEqual(dau, -1, "không thấy route tính thử");
  const sau = nguon.indexOf("route(", dau);
  assert.notEqual(sau, -1, "chống bài rỗng: phải có route đứng sau");
  const thanRoute = nguon.slice(dau, sau);
  assert.match(thanRoute, /\bcheDoThuongMai\(/);
  for (const cam of [".batch(", ".run(", "auditStatement", "createOrder"]) assert.equal(thanRoute.includes(cam), false, `thân route tính thử có «${cam}»`);
});

// ADR-0251 sửa đổi 2026-12-09 (bản 3): tài khoản Đối tác mà hồ sơ CHỈ mang «Khách lẻ» — đơn của họ để phí trong tổng (dấu 0). «Bạn trả Công ty» là MỘT hàm (`soTraCongTy`:
// giá đại lý + phí) ở cả tính thử lẫn khối đối tác của trang đơn, và đúng với cả hai luật (dấu 0: khách trả phí trong tổng cho đối tác, đối tác nộp lại; dấu 1: đối tác tự gánh
// phí) — nên tính thử không cần cờ phí; bài này ghim: số tính thử = số của đơn sau xác nhận, và đơn đó mang dấu 0, tổng gồm phí.
test("ADR-0251 sửa đổi: Đối tác chỉ mang «Khách lẻ» ⇒ tính thử «Bạn trả Công ty» = số của đơn đã xác nhận (dấu 0, tổng gồm phí)", async () => {
  const w = await setup({ phi: true });
  w.gieoCapNguoiMuaMoi();
  const KL = "66666666-6666-4666-8666-666666666606";
  seedStaff(w.sqlite, { id: KL, phone: "0900000026", name: "Khách Lẻ Có Tài Khoản", perms: ["PARTNER"] });
  w.sqlite.prepare("UPDATE pty_party_role SET valid_to_date = '2026-01-01' WHERE party_id = ? AND valid_to_date IS NULL").run(`pty-${KL}`);
  w.sqlite.prepare("INSERT INTO pty_party_role (id, party_id, role_type_code, valid_from_date, created_at, updated_at) VALUES ('r-kl', ?, 'LD_MUA_MOI', '2026-01-02', ?, ?)").run(`pty-${KL}`, AT, AT);
  const r = await tinhThu(w, KL, than({}, [OUT]));
  assert.equal(r.status, 200, r.text);
  assert.equal(r.json.phiDon, 50_000);
  const lap = await w.call("POST", "/api/orders", { as: KL, body: { customerName: "Khách Thử", customerPhone: "0912345678", ...than({}, [OUT]) } });
  assert.equal(lap.status, 201, lap.text);
  const id = lap.json.order.id;
  const gui = await w.call("POST", `/api/orders/${id}/gui-don`, { as: KL, body: {} }); // «Gửi đơn» của Đối tác: đơn không cần kiểm ⇒ xác nhận luôn (nhánh B)
  assert.equal(gui.status, 200, gui.text);
  assert.equal(w.q("SELECT status AS s FROM orders WHERE id = ?", id)[0].s, "confirmed");
  assert.deepEqual([w.q("SELECT transfer_fee_on_booker AS d FROM orders WHERE id = ?", id)[0].d, w.q("SELECT total AS t FROM orders WHERE id = ?", id)[0].t], [0, 1_050_000]);
  const tm = await w.call("GET", `/api/orders/${id}/thuong-mai`, { as: KL });
  assert.equal(tm.status, 200, tm.text);
  assert.equal(r.json.traCongTy, tm.json.doiTac.traCongTy, "tính thử = khối đối tác của đơn");
  assert.equal(r.json.traCongTy, r.json.doiTac.tong.giaDaiLy + 50_000);
});
