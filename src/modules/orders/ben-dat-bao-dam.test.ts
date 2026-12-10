// ADR-0250 Đ2 (kế hoạch bản 3, Task 3): «bảo đảm là đối tác» trong lô lưu đơn — tra theo số đã chuẩn hoá trước (ADR-0098 Đ1), tạo hồ sơ mang loại «Khách lẻ» (LD_MUA_MOI,
// không còn CUSTOMER) hoặc gắn loại đó cho hồ sơ có sẵn; nhân viên Tour Đảo và hồ sơ có vai bên ngoài không được hưởng bị từ chối (409) với người xem được hồ sơ, còn người không
// xem được hồ sơ (Thực tập) nhận nháp không bên đặt + câu chung; trùng số ≥ 2 ⇒ 409 kèm danh sách; hai lệnh đua nhau cho một số mới chỉ sinh một hồ sơ (ADR-0098 Đ5).
// Tài khoản Đối tác không bao giờ đi nhánh này. Khung thử thật (tests/audit/xac-nhan-khung.mjs). Tên người, SĐT là GIẢ.
import { test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { seedStaff } from "../../../tests/audit/harness.mjs";
import { A, ADM, INTERN, inDays, setup, svc } from "../../../tests/audit/xac-nhan-khung.mjs";
import { xetBenDat } from "../parties/rules.ts";

type W = ReturnType<typeof setup>;
const AT = "2026-09-01T00:00:00.000Z";
const CAU_NOI_BO = "Hồ sơ này là nhân viên Tour Đảo nên không đứng tên đơn được. Chọn đối tác khác.";
const CAU_KHONG_HUONG = "Hồ sơ này chưa được hưởng hoa hồng. Nhờ Quản trị gắn vai người dùng là đối tác ở Danh bạ.";
const CAU_CHUA_GAN = "Chưa gắn được đối tác cho số này. Văn phòng sẽ gắn.";
let n = 0;
function hoSo(w: W, ten: string, opts: { kind?: "PERSON" | "ORGANIZATION"; so?: string; vai?: string[]; active?: 0 | 1 } = {}): string {
  const p = `bd000000-0000-4000-8000-${String(++n).padStart(12, "0")}`;
  w.sqlite.prepare("INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)").run(p, opts.kind ?? "PERSON", ten, opts.active ?? 1, AT, AT);
  if ((opts.kind ?? "PERSON") === "PERSON") w.sqlite.prepare("INSERT INTO pty_person (party_id, given_name, created_at, updated_at) VALUES (?, ?, ?, ?)").run(p, ten, AT, AT);
  if (opts.so) {
    w.sqlite.prepare(`INSERT INTO pty_contact_point (id, party_id, contact_kind_code, value, value_normalized, is_primary, valid_from_date, created_at, updated_at)
      VALUES (?, ?, 'PHONE', ?, ?, 1, '2026-01-01', ?, ?)`).run(`c-${++n}`, p, opts.so, opts.so, AT, AT);
  }
  for (const c of opts.vai ?? []) ganVai(w, p, c);
  return p;
}
function ganVai(w: W, p: string, code: string): void {
  w.sqlite.prepare("INSERT INTO pty_party_role (id, party_id, role_type_code, valid_from_date, created_at, updated_at) VALUES (?, ?, ?, '2026-01-01', ?, ?)").run(`r-${++n}`, p, code, AT, AT);
}
const lap = (w: W, as: string, ben: Record<string, unknown>) =>
  w.call("POST", "/api/orders", { as, body: { customerName: "Khách Thử", customerPhone: "0912345678", services: [svc("ZB1", inDays(3))], ...ben } });
const vaiMo = (w: W, p: string): string[] =>
  w.q("SELECT role_type_code AS c FROM pty_party_role WHERE party_id = ? AND valid_to_date IS NULL ORDER BY 1", p).map((r: { c: string }) => r.c);
const hoSoMangSo = (w: W, so: string): string[] =>
  w.q("SELECT DISTINCT party_id AS p FROM pty_contact_point WHERE value_normalized = ? AND valid_to_date IS NULL", so).map((r: { p: string }) => r.p);
const benDatCuaDon = (w: W, id: string): string | null => w.q("SELECT booker_party_id AS b FROM orders WHERE id = ?", id)[0].b;
const demVai = (w: W) => Number(w.q("SELECT count(*) AS c FROM pty_party_role")[0].c);

test("luật thuần xetBenDat: bảy dòng của ADR-0250 Đ2", () => {
  const ca = (o: Partial<{ partyKind: "PERSON" | "ORGANIZATION"; active: boolean; noiBoTheoVai: boolean; coVaiNgoai: boolean }> = {}) =>
    ({ partyKind: "PERSON" as const, active: true, noiBoTheoVai: false, coVaiNgoai: false, ...o });
  assert.equal(xetBenDat(ca(), false, false), "GAN_DUOC", "cá nhân chưa vai bên ngoài");
  assert.equal(xetBenDat(ca({ coVaiNgoai: true }), false, true), "LA_DOI_TAC");
  assert.equal(xetBenDat(ca({ noiBoTheoVai: true }), false, false), "NOI_BO", "vai nội bộ");
  assert.equal(xetBenDat(ca(), true, false), "NOI_BO", "tài khoản giữ quyền nội bộ");
  assert.equal(xetBenDat(ca({ coVaiNgoai: true }), false, false), "KHONG_HUONG");
  assert.equal(xetBenDat(ca({ partyKind: "ORGANIZATION" }), false, false), "TO_CHUC_CHUA_LA_DOI_TAC");
  assert.equal(xetBenDat(ca({ active: false }), false, true), "KHONG_DUNG_DUOC");
  assert.equal(xetBenDat(null, false, false), "KHONG_DUNG_DUOC");
});

test("(a)(b) người mới: tạo hồ sơ mang «Khách lẻ», không CUSTOMER; gõ lại cùng số (kể cả dạng +84) dùng lại hồ sơ đó", async () => {
  const w = setup();
  const r = await lap(w, A, { newBooker: { fullName: "Chị Lan", phone: "0905 000 111" } });
  assert.equal(r.status, 201, r.text);
  const hs = hoSoMangSo(w, "0905000111");
  assert.equal(hs.length, 1);
  assert.deepEqual(vaiMo(w, hs[0]!), ["LD_MUA_MOI"]);
  assert.equal(r.json.order.bookerPartyId, hs[0]);
  assert.equal(r.json.bookerReused, undefined);
  assert.equal((await w.call("GET", `/api/orders/${r.json.order.id}`, { as: A })).json.order.bookerLaDoiTac, true);
  for (const so of ["0905000111", "+84 905 000 111"]) {
    const b = await lap(w, A, { newBooker: { fullName: "Chị Lan", phone: so } });
    assert.equal(b.status, 201, b.text);
    assert.equal(b.json.order.bookerPartyId, hs[0], so);
    assert.equal(b.json.bookerReused, true);
  }
  assert.equal(hoSoMangSo(w, "0905000111").length, 1, "không sinh hồ sơ thứ hai");
});

test("(c) số trùng đúng một hồ sơ chỉ mang CUSTOMER (đã đứng tên đơn xác nhận dấu 0) ⇒ gắn thêm «Khách lẻ» cùng lô, có nhật ký; đơn cũ vẫn mẫu nội bộ", async () => {
  const w = setup();
  const kh = hoSo(w, "Anh Cũ", { so: "0905000222", vai: ["CUSTOMER"] });
  // Đơn cũ đã xác nhận TRƯỚC bản này (dấu 0): dựng bằng SQL — lập qua route nay đã gắn loại cho hồ sơ.
  const cuId = "bd0d0000-0000-4000-8000-000000000001";
  w.sqlite.prepare(`INSERT INTO orders (id, order_code, staff_id, status, customer_name, customer_phone, subtotal, total, remaining_amount, booker_party_id, created_at, updated_at)
    VALUES (?, 'TD-CU-1', ?, 'draft', 'Anh Cũ', '0905000222', 600000, 600000, 600000, ?, ?, ?)`).run(cuId, A, kh, AT, AT);
  w.sqlite.prepare("INSERT INTO order_service (pickup_choice, id, order_id, name, unit, pax_adult, depart_date) VALUES ('KHONG_DON', 'svc-cu-1', ?, 'Tour', 'perPax', 2, '2026-10-01')").run(cuId);
  w.sqlite.prepare(`INSERT INTO order_item (id, order_id, service_id, description, quantity, unit_price, line_total, catalog_code, catalog_price, pax_code)
    VALUES ('it-cu-1', ?, 'svc-cu-1', 'Người lớn', 2, 300000, 600000, 'ZB1', 300000, 'adult')`).run(cuId);
  w.sqlite.prepare("UPDATE orders SET status = 'confirmed', confirmed_at = ?, updated_at = ?, booker_partner_snapshot = 0 WHERE id = ?").run(AT, AT, cuId);
  const cu = { json: { order: { id: cuId } } };
  const truoc = Number(w.q("SELECT count(*) AS c FROM audit_log WHERE action = 'party_partner_type_added_on_order' AND target_id = ?", kh)[0].c);
  const r = await lap(w, A, { newBooker: { fullName: "Anh Cũ", phone: "0905000222" } });
  assert.equal(r.status, 201, r.text);
  assert.equal(r.json.order.bookerPartyId, kh);
  assert.equal(r.json.bookerReused, true);
  assert.deepEqual(vaiMo(w, kh), ["CUSTOMER", "LD_MUA_MOI"]);
  const nk = w.q("SELECT detail FROM audit_log WHERE action = 'party_partner_type_added_on_order' AND target_id = ?", kh);
  assert.equal(nk.length, truoc + 1);
  assert.equal(nk.at(-1).detail, "LD_MUA_MOI", "chi tiết chỉ mã loại, không tên, không số");
  const bn = await w.call("GET", `/api/orders/${cu.json.order.id}/receipt`, { as: ADM });
  assert.equal(bn.json.receipt.mau, "noi_bo", "đơn cũ không đổi mẫu biên nhận");
});

test("(d) hồ sơ nhân viên — vai nội bộ, hoặc tài khoản giữ quyền Bán hàng mà hồ sơ không có vai nội bộ ⇒ 409 ben_dat_noi_bo; không dòng nào được ghi", async () => {
  const w = setup();
  const NV1 = "ccc00000-0000-4000-8000-000000000001";
  const NV2 = "ccc00000-0000-4000-8000-000000000002";
  seedStaff(w.sqlite, { id: NV1, phone: "0900000101", name: "Nhân Viên Có Vai", perms: ["SALES"], vai: "SALES_STAFF" });
  seedStaff(w.sqlite, { id: NV2, phone: "0900000102", name: "Nhân Viên Không Vai", perms: ["SALES"] });
  for (const p of [`pty-${NV1}`, `pty-${NV2}`]) {
    const truoc = [demVai(w), Number(w.q("SELECT count(*) AS c FROM orders")[0].c)];
    const r = await lap(w, A, { bookerPartyId: p });
    assert.deepEqual([r.status, r.json.error?.code, r.json.error?.message], [409, "ben_dat_noi_bo", CAU_NOI_BO], p);
    assert.deepEqual([demVai(w), Number(w.q("SELECT count(*) AS c FROM orders")[0].c)], truoc);
  }
});

test("(e) hồ sơ mang vai bên ngoài không được hưởng (tài xế đối tác; loại đối tác đã tắt) ⇒ 409 ben_dat_khong_huong; không thêm vai", async () => {
  const w = setup();
  const tx = hoSo(w, "Tài Xế Ngoài", { vai: ["DRIVER_EXTERNAL"] });
  w.sqlite.prepare("INSERT INTO pty_role_type (code, name, sort_order, role_group, is_partner_label) VALUES ('LD_DATATTAT', 'Loại đã tắt', 140, 'OTHER', 1)").run();
  w.sqlite.prepare("INSERT INTO prc_beneficiary_role (role_type_code, active, created_at, updated_at) VALUES ('LD_DATATTAT', 0, ?, ?)").run(AT, AT);
  const tat = hoSo(w, "Mang Loại Tắt", { vai: ["LD_DATATTAT"] });
  for (const p of [tx, tat]) {
    const truoc = vaiMo(w, p);
    const r = await lap(w, A, { bookerPartyId: p });
    assert.deepEqual([r.status, r.json.error?.code, r.json.error?.message], [409, "ben_dat_khong_huong", CAU_KHONG_HUONG], p);
    assert.deepEqual(vaiMo(w, p), truoc);
  }
});

test("(f) hai hồ sơ cùng số ⇒ 409 ben_dat_trung_so kèm danh sách (chỉ mã và tên); gửi lại với một mã ⇒ đi tiếp", async () => {
  const w = setup();
  const h1 = hoSo(w, "Trùng Một", { so: "0905000333", vai: ["CUSTOMER"] });
  const h2 = hoSo(w, "Trùng Hai", { so: "0905000333" });
  const r = await lap(w, A, { newBooker: { fullName: "Ai Đó", phone: "0905000333" } });
  assert.equal(r.status, 409, r.text);
  assert.equal(r.json.error.code, "ben_dat_trung_so");
  assert.equal(r.json.error.message, "Có nhiều hồ sơ trùng số này. Chọn một hồ sơ.");
  assert.deepEqual(r.json.error.trung.map((x: object) => Object.keys(x).sort()), [["partyId", "ten"], ["partyId", "ten"]]);
  assert.deepEqual(r.json.error.trung.map((x: { partyId: string }) => x.partyId).sort(), [h1, h2].sort());
  const chon = await lap(w, A, { bookerPartyId: h2 });
  assert.equal(chon.status, 201, chon.text);
  assert.deepEqual(vaiMo(w, h2), ["LD_MUA_MOI"]);
});

test("(g) hai lệnh lập đơn cho cùng một số mới đua nhau ⇒ chỉ một hồ sơ mang số đó; lệnh thua tự xét lại và dùng lại hồ sơ kia (201, không 500)", async () => {
  const w = setup();
  let chen = "";
  // Dựng đua thật (B2-R14): ngay trước lô có câu chèn hồ sơ CÓ CỔNG, «lệnh kia» đã ghi xong hồ sơ cùng số.
  w.chenTruocLo((stmts: { sql: string }[]) => stmts.some((s) => /INSERT INTO pty_party \(id[\s\S]*CASE WHEN EXISTS/.test(s.sql)), () => {
    chen = hoSo(w, "Người Thắng", { so: "0905000444", vai: ["LD_MUA_MOI"] });
  });
  const r = await lap(w, A, { newBooker: { fullName: "Người Thua", phone: "0905000444" } });
  assert.equal(r.status, 201, r.text);
  assert.ok(chen, "lô có cổng đã chạy");
  assert.deepEqual(hoSoMangSo(w, "0905000444"), [chen], "đúng một hồ sơ mang số");
  assert.equal(benDatCuaDon(w, r.json.order.id), chen);
  assert.equal(r.json.bookerReused, true);
});

test("(h) Thực tập: số trùng một hồ sơ dùng được ⇒ 201 bookerReused; trùng hồ sơ nhân viên hoặc trùng hai hồ sơ ⇒ nháp không bên đặt + câu chung", async () => {
  const w = setup();
  const kh = hoSo(w, "Khách Quen", { so: "0905000555", vai: ["CUSTOMER"] });
  const r = await lap(w, INTERN, { newBooker: { fullName: "Khách Quen", phone: "0905000555" } });
  assert.equal(r.status, 201, r.text);
  assert.equal(r.json.bookerReused, true);
  assert.equal(benDatCuaDon(w, r.json.order.id), kh);
  const NV = "ccc00000-0000-4000-8000-000000000003";
  seedStaff(w.sqlite, { id: NV, phone: "0900000103", name: "Nhân Viên", perms: ["SALES"], vai: "SALES_STAFF" });
  w.sqlite.prepare(`INSERT INTO pty_contact_point (id, party_id, contact_kind_code, value, value_normalized, is_primary, valid_from_date, created_at, updated_at)
    VALUES ('c-nv', ?, 'PHONE', '0905000666', '0905000666', 1, '2026-01-01', ?, ?)`).run(`pty-${NV}`, AT, AT);
  hoSo(w, "Trùng A", { so: "0905000777" });
  hoSo(w, "Trùng B", { so: "0905000777" });
  for (const so of ["0905000666", "0905000777"]) {
    const t = await lap(w, INTERN, { newBooker: { fullName: "Ai Đó", phone: so } });
    assert.equal(t.status, 201, t.text);
    assert.equal(benDatCuaDon(w, t.json.order.id), null, so);
    assert.equal(t.json.benDatChuaGan, CAU_CHUA_GAN);
    assert.doesNotMatch(t.text, /Trùng A|Trùng B|Nhân Viên|ccc00000/, "không lộ tên / mã hồ sơ");
  }
});

test("(i) tổ chức chưa là đối tác ⇒ 400 câu cũ; hồ sơ đã ngưng ⇒ 400 câu cũ", async () => {
  const w = setup();
  const tc = hoSo(w, "Công Ty Lạ", { kind: "ORGANIZATION" });
  const ngung = hoSo(w, "Người Ngưng", { active: 0 });
  const a = await lap(w, A, { bookerPartyId: tc });
  assert.deepEqual([a.status, a.json.error.message], [400, "Hồ sơ tổ chức này không phải đối tác được hưởng hoa hồng."]);
  const b = await lap(w, A, { bookerPartyId: ngung });
  assert.deepEqual([b.status, b.json.error.message], [400, "Hồ sơ khách không còn dùng được, hãy chọn lại."]);
});

test("(k) tài khoản Đối tác chưa có vai trò (ADR-0185) không đi nhánh tạo / gắn: không dòng «Khách lẻ» nào sinh ra; gửi đơn vẫn nhận doi_tac_chua_co_vai_tro", async () => {
  const w = setup();
  const DT = "ddd00000-0000-4000-8000-000000000001";
  seedStaff(w.sqlite, { id: DT, phone: "0900000201", name: "Đối Tác Cũ", perms: ["PARTNER"], kieuCu: true });
  const r = await lap(w, DT, {});
  assert.equal(r.status, 201, r.text);
  assert.equal(Number(w.q("SELECT count(*) AS c FROM pty_party_role WHERE role_type_code = 'LD_MUA_MOI'")[0].c), 0);
  const g = await w.call("POST", `/api/orders/${r.json.order.id}/gui-don`, { as: DT, body: {} });
  assert.equal(g.json.error?.code, "doi_tac_chua_co_vai_tro", g.text);
  assert.equal(Number(w.q("SELECT count(*) AS c FROM pty_party_role WHERE role_type_code = 'LD_MUA_MOI'")[0].c), 0);
});
