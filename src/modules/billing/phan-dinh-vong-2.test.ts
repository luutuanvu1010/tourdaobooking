// ADR-0116 vòng sửa sau kiểm độc lập: chặn đổi / huỷ khoản đã nộp, biên nhận biết giảm trừ, tách khoản phải nộp khỏi "đang giữ", tin bên chịu cũ, danh sách không rơi phiếu chờ, Thay trùng hai luật. Qua ROUTE THẬT trên khung thử.
import { mock, test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { world, seedStaff } from "../../../tests/audit/harness.mjs";
import { gieoBanChup } from "../../../tests/audit/gieo-ban-chup.mjs";

const SALES = "11111111-1111-4111-8111-111111111111";
const HDV = "22222222-2222-4222-8222-222222222222";
const QT = "33333333-3333-4333-8333-333333333333";
const KT = "44444444-4444-4444-8444-444444444444";
const SA = "55555555-5555-4555-8555-555555555555";
const DT = "66666666-6666-4666-8666-666666666666";
const TT = "88888888-8888-4888-8888-888888888888";
const TX = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const KT2 = "77777777-7777-4777-8777-777777777777";
const AT = "2026-09-01T00:00:00.000Z";
const vnHomNay = () => new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
let seq = 0;
const uuid = () => `99999999-9999-4999-8999-${String(++seq).padStart(12, "0")}`;

type W = ReturnType<typeof world>;
function setup(): W {
  const w = world();
  for (const [id, phone, name, perms] of [
    [SALES, "0900000001", "An Bán", ["SALES"]], [HDV, "0900000002", "Nam HDV", ["FIELD"]], [QT, "0900000003", "Quản Trị", ["ADMIN"]], [KT, "0900000005", "Lan Kế Toán", ["ACCOUNTING"]],
    [SA, "0900000006", "Toàn Quyền", ["SUPER_ADMIN"]], [DT, "0900000007", "Đối Tác", ["PARTNER"]], [TT, "0900000009", "Thực Tập", ["INTERN"]], [TX, "0900000010", "Tài Xế", ["DRIVER"]],
    [KT2, "0900000011", "Mai Kế Toán", ["ACCOUNTING"]],
  ] as const) seedStaff(w.sqlite, { id, phone, name, perms: [...perms] });
  return w;
}
const congTy = (w: W) => String(w.q("SELECT party_id FROM v_pty_owner_company")[0].party_id);
const hdv = `pty-${HDV}`;
/** Đơn đã xác nhận `tong` đồng, ngày đi hôm nay, người phụ trách = HDV. */
function don(w: W, tong = 1_000_000): string {
  const id = uuid();
  w.sqlite.prepare(`INSERT INTO orders (id, order_code, staff_id, status, customer_name, customer_phone, subtotal, total, remaining_amount, created_at, updated_at)
    VALUES (?, ?, ?, 'draft', 'Khách Giả', '0900000099', ?, ?, ?, ?, ?)`).run(id, `TD-${seq}`, SALES, tong, tong, tong, AT, AT);
  w.sqlite.prepare(`INSERT INTO order_service (id, order_id, name, unit, pax_adult, depart_date) VALUES (?, ?, 'Vé Hòn Tằm', 'perPax', 1, ?)`).run(`${id}-s`, id, vnHomNay());
  w.sqlite.prepare(`INSERT INTO order_item (id, order_id, service_id, description, quantity, unit_price, line_total) VALUES (?, ?, ?, 'Người lớn', 1, ?, ?)`).run(`${id}-i`, id, `${id}-s`, tong, tong);
  w.sqlite.prepare(`UPDATE orders SET status = 'confirmed', confirmed_at = ?, updated_at = ? WHERE id = ?`).run(AT, AT, id);
  gieoBanChup(w.sqlite, id);
  w.sqlite.prepare(`INSERT INTO dsp_assignment (id, order_id, task_kind_code, party_id, status_code, valid_from_at, created_at, created_by, updated_at, updated_by)
    VALUES (?, ?, 'HANDLE', ?, 'PENDING', ?, ?, NULL, ?, NULL)`).run(uuid(), id, hdv, AT, AT, AT);
  return id;
}
const thu = (w: W, as: string, orderId: string, soTien: number, nguoiThu: unknown = "cong_ty", extra: Record<string, unknown> = {}) =>
  w.call("POST", `/api/orders/${orderId}/payments`, { as, body: { soTien, hinhThuc: "CASH", nguoiThu, ...extra } });
const giao = (w: W, id: string) => w.call("POST", `/api/orders/${id}/delivered`, { as: HDV, body: {} });
/** Đơn đã giao, khách đã trả đủ cho công ty. */
async function daGiao(w: W, tong = 1_000_000): Promise<string> {
  const id = don(w, tong);
  const t = await thu(w, KT, id, tong);
  assert.equal(t.status, 201, t.text);
  const g = await giao(w, id);
  assert.equal(g.status, 200, g.text);
  return id;
}
const deNghi = (w: W, orderId: string, soTien: number, as = KT) => w.call("POST", "/api/ledger/phan-dinh", { as, body: { orderId, soTien, lyDo: "Khách phản ánh HDV quên đón" } });
const quyet = (w: W, id: string, body: Record<string, unknown>, as = QT) => w.call("POST", `/api/ledger/phan-dinh/${id}/quyet`, { as, body: { lyDo: "Đã nghe hai bên, HDV nhận lỗi", ...body } });
const ghi = (w: W, id: string, body: Record<string, unknown> = {}, as = KT) => w.call("POST", `/api/ledger/phan-dinh/${id}/ghi`, { as, body });
const dem = (w: W, sql: string, ...a: unknown[]) => Number(w.q(sql, ...a)[0].n);
const tien = async (w: W, orderId: string) => (await w.call("GET", `/api/orders/${orderId}/payments`, { as: KT })).json;
const noCua = (w: W, orderId: string, ben: string) => Number(w.q(`SELECT COALESCE(SUM(CASE WHEN debtor_party_id = ?2 THEN amount WHEN creditor_party_id = ?2 THEN -amount ELSE 0 END), 0) AS n FROM bil_debt_line WHERE order_id = ?1 AND kind_code = 'ATTRIBUTION'`, orderId, ben)[0].n);
const daThuRong = (w: W, orderId: string) => Number(w.q(`SELECT COALESCE(SUM(CASE WHEN r.kind_code = 'CUSTOMER_REFUND' THEN -r.amount ELSE r.amount END), 0) AS n FROM bil_payment_receipt r WHERE r.order_id = ? AND r.reverses_id IS NULL AND NOT EXISTS (SELECT 1 FROM bil_payment_receipt x WHERE x.reverses_id = r.id)`, orderId)[0].n);
const phaiThuView = (w: W, orderId: string) => Number(w.q("SELECT phai_thu AS n FROM v_bil_phai_thu_hien_hanh WHERE order_id = ?", orderId)[0].n);
const I1 = (w: W, orderId: string) => assert.equal(daThuRong(w, orderId), phaiThuView(w, orderId), "I1: đã thu ròng = phải thu hiện hành");
/** Đề nghị + phân định, trả id phân định. */
async function deNghiVaQuyet(w: W, orderId: string, soTien: number, body: Record<string, unknown>): Promise<{ q: string; r: string }> {
  const q = await deNghi(w, orderId, soTien);
  assert.equal(q.status, 201, q.text);
  const r = await quyet(w, q.json.id, { soTien, ...body });
  assert.equal(r.status, 201, r.text);
  return { q: q.json.id, r: r.json.id };
}
const lanThuId = (w: W, orderId: string, soTien: number) => String(w.q("SELECT id FROM bil_payment_receipt WHERE order_id = ? AND amount = ? AND reverses_id IS NULL AND kind_code = 'CUSTOMER_PAYMENT' ORDER BY created_at", orderId, soTien)[0].id);

import { CHECKS, demViPham } from "../../../scripts/audit-checks.mjs";
import { buildConfirmation } from "../../shared/order-confirmation.ts";

const viPham = (w: W): string[] => (CHECKS as any[]).flatMap((c) => {
  if (!c.code.startsWith("R-BIL") || c.level !== "fail") return [];
  // Đếm bằng CÙNG hàm của scripts/audit-invariants.mjs: kiểm có hàm đếm (`dem` — R-BIL-2, R-BIL-PD-1 của ADR-0251) nhận mọi dòng thô, không phải một ô đếm.
  return demViPham(c, w.sqlite.prepare(c.sql).all()) > 0 ? [c.code] : [];
});
const pd = (id: string, duoi: string) => `/api/ledger/phan-dinh/${id}/${duoi}`;
const nop = (w: W, id: string, so: number, partyId = hdv) => w.call("POST", "/api/ledger/settlements", { as: KT, body: { chieu: "nop", partyId, phanBo: [{ orderId: id, soTien: so }] } });
const nopAs = (w: W, as: string, id: string, so: number, partyId: string) => w.call("POST", "/api/ledger/settlements", { as, body: { chieu: "nop", partyId, phanBo: [{ orderId: id, soTien: so }] } });
const gocCua = (w: W, id: string) => String(w.q("SELECT id FROM bil_attribution WHERE order_id = ? AND step_code = 'POSTED'", id)[0].id);
const doi = (w: W, goc: string) => w.call("POST", pd(goc, "doi-ben-chiu"), { as: QT, body: { truongHop: "T10", lyDo: "Xét lại do bão, không ai lỗi" } });
const huy = (w: W, goc: string, so: number) => w.call("POST", pd(goc, "huy"), { as: KT, body: { soTien: so, lyDo: "Đòi được khách số tiền này", moi: [{ soTien: so, hinhThuc: "CASH", nguoiThu: "cong_ty" }], boQuaTrung: { ma: "lan_thu_tien_mat", lyDo: "Khách trả thêm lần thật" } } });
/** Đơn đã giao, khách trả đủ công ty; khoản T6 HDV chịu, đã trả khách. */
async function khoanHdv(w: W, so = 100_000): Promise<{ id: string; goc: string }> {
  const id = await daGiao(w);
  const { r } = await deNghiVaQuyet(w, id, so, { truongHop: "T6", benChiuPartyId: hdv, coTienRa: true });
  assert.equal((await ghi(w, r, { hinhThuc: "CASH" })).status, 201);
  return { id, goc: gocCua(w, id) };
}
const daoLanNop = async (w: W, id: string) => {
  const dong = w.q("SELECT id FROM bil_debt_line WHERE order_id = ? AND kind_code = 'SETTLEMENT' AND reverses_line_id IS NULL", id);
  for (const d of dong) {
    const r = await w.call("POST", "/api/ledger/adjustments", { as: KT, body: { loai: "dao_dong", lineId: d.id, lyDo: "Công ty trả lại tiền đã nộp" } });
    assert.equal(r.status, 201, r.text);
  }
};

test("Nộp đủ rồi đổi bên chịu ⇒ 409 attribution_da_nop, câu bảo trả lại trước; không dòng mới; R-BIL sạch", async () => {
  const w = setup();
  const { id, goc } = await khoanHdv(w);
  assert.equal((await nop(w, id, 100_000)).status, 201);
  const r = await doi(w, goc);
  assert.equal(r.status, 409, r.text);
  assert.equal(r.json.error.code, "attribution_da_nop");
  assert.match(r.json.error.message, /báo Quản trị hệ thống/);
  assert.equal(dem(w, "SELECT count(*) AS n FROM bil_attribution WHERE root_id = ?", goc), 0);
  assert.deepEqual(viPham(w), []);
});

test("Nộp đủ rồi huỷ khoản ⇒ 409; nộp MỘT PHẦN rồi đổi hoặc huỷ (kể cả huỷ một phần) ⇒ 409", async () => {
  const w = setup();
  const a = await khoanHdv(w);
  assert.equal((await nop(w, a.id, 100_000)).status, 201);
  const h1 = await huy(w, a.goc, 100_000);
  assert.equal(h1.status, 409, h1.text);
  assert.equal(h1.json.error.code, "attribution_da_nop");
  const b = await khoanHdv(w);
  assert.equal((await nop(w, b.id, 30_000)).status, 201);
  assert.equal((await doi(w, b.goc)).json.error.code, "attribution_da_nop");
  assert.equal((await huy(w, b.goc, 50_000)).json.error.code, "attribution_da_nop");
  assert.deepEqual(viPham(w), []);
});

test("Phân định đổi mở TRƯỚC, bên chịu nộp SAU: lúc ghi vẫn chặn", async () => {
  const w = setup();
  const { id, goc } = await khoanHdv(w);
  const d = await doi(w, goc);
  assert.equal(d.status, 201, d.text);
  assert.equal((await nop(w, id, 100_000)).status, 201);
  const g = await ghi(w, d.json.id, {});
  assert.equal(g.status, 409, g.text);
  assert.equal(g.json.error.code, "attribution_da_nop");
  assert.deepEqual(viPham(w), []);
});

test("Đã trả lại (huỷ lần nộp) rồi đổi bên chịu được; rồi huỷ được; R-BIL sạch", async () => {
  const w = setup();
  const { id, goc } = await khoanHdv(w);
  assert.equal((await nop(w, id, 100_000)).status, 201);
  assert.equal((await doi(w, goc)).status, 409);
  await daoLanNop(w, id);
  const d = await doi(w, goc);
  assert.equal(d.status, 201, d.text);
  assert.equal((await ghi(w, d.json.id, {})).status, 201);
  assert.equal(noCua(w, id, hdv), 0);
  assert.deepEqual(viPham(w), []);
  const x = await khoanHdv(w);
  assert.equal((await nop(w, x.id, 100_000)).status, 201);
  await daoLanNop(w, x.id);
  const h2 = await huy(w, x.goc, 100_000);
  assert.equal(h2.status, 201, h2.text);
  assert.deepEqual(viPham(w), []);
});

test("Tiền nộp chỉ phủ tiền mặt đang giữ ⇒ chưa nộp khoản phân định, đổi được; nộp lấn sang khoản ⇒ chặn", async () => {
  const w = setup();
  const id = don(w, 1_000_000);
  assert.equal((await thu(w, HDV, id, 1_000_000, "toi")).status, 201);
  assert.equal((await giao(w, id)).status, 200);
  const { r } = await deNghiVaQuyet(w, id, 300_000, { truongHop: "T6", benChiuPartyId: hdv, coTienRa: true });
  assert.equal((await ghi(w, r, { hinhThuc: "CASH", nguoiTra: { partyId: hdv } })).status, 201);
  assert.equal((await nop(w, id, 700_000)).status, 201); // giữ 1.000.000 − đã trả khách 300.000
  const goc = gocCua(w, id);
  const d = await doi(w, goc);
  assert.equal(d.status, 201, d.text);
  const y = don(w, 1_000_000);
  assert.equal((await thu(w, HDV, y, 1_000_000, "toi")).status, 201);
  assert.equal((await giao(w, y)).status, 200);
  const { r: r2 } = await deNghiVaQuyet(w, y, 300_000, { truongHop: "T6", benChiuPartyId: hdv, coTienRa: true });
  assert.equal((await ghi(w, r2, { hinhThuc: "CASH", nguoiTra: { partyId: hdv } })).status, 201);
  assert.equal((await nop(w, y, 800_000)).status, 201);
  assert.equal((await doi(w, gocCua(w, y))).json.error.code, "attribution_da_nop");
  assert.deepEqual(viPham(w), []);
});

test("Bên chịu là công ty (T10): không có nộp, đổi hay huỷ không bị luật này chặn", async () => {
  const w = setup();
  const id = await daGiao(w);
  const { r } = await deNghiVaQuyet(w, id, 100_000, { truongHop: "T10", benChiuPartyId: "cong_ty", coTienRa: true });
  assert.equal((await ghi(w, r, { hinhThuc: "CASH" })).status, 201);
  const h2 = await huy(w, gocCua(w, id), 100_000);
  assert.equal(h2.status, 201, h2.text);
});

test("Biên nhận đơn một người bán: tổng − giảm trừ − đã trả = còn lại; có dòng giải thích; không báo còn nợ phần đã giảm", async () => {
  const w = setup();
  await khoanHdv(w, 300_000);
  const id = String(w.q("SELECT order_id FROM bil_attribution LIMIT 1")[0].order_id);
  const bn = await w.call("GET", `/api/orders/${id}/receipt`, { as: KT });
  assert.equal(bn.status, 200, bn.text);
  const j = bn.json.receipt;
  assert.deepEqual([j.total, j.giamTru, j.daTra, j.conLai], [1_000_000, 300_000, 700_000, 0]);
  assert.equal(j.total - j.giamTru - j.daTra, j.conLai);
  assert.equal(j.phan.length, 1);
  assert.deepEqual([j.phan[0].tong, j.phan[0].giamTru, j.phan[0].daTra, j.phan[0].conLai], [700_000, 300_000, 700_000, 0]);
  const tom = (buildConfirmation(j, "Nam") as any).blocks.find((b: any) => b.kind === "summary");
  const dong = tom.rows.map((x: any) => x.label);
  assert.ok(dong.some((l: string) => /sau khi giao/i.test(l)), JSON.stringify(dong));
  assert.doesNotMatch(JSON.stringify(j), /phân định/i, "biên nhận gửi khách không nói chuyện nội bộ");
});

test("Sổ của tôi: khoản phân định tách khỏi đang giữ; nộp rồi không thành «công ty nợ»", async () => {
  const w = setup();
  const { id } = await khoanHdv(w, 100_000);
  const a = (await w.call("GET", "/api/ledger/mine", { as: HDV })).json;
  assert.equal(a.dangGiu, 0);
  assert.equal(a.khoanPhanDinh, 100_000);
  assert.ok(a.dong.every((d: { loai: string; soDu: number }) => typeof d.soDu === "number"));
  assert.equal((await nop(w, id, 40_000)).status, 201);
  const b = (await w.call("GET", "/api/ledger/mine", { as: HDV })).json;
  assert.deepEqual([b.dangGiu, b.khoanPhanDinh], [0, 60_000]);
});

test("Sổ công nợ, chi tiết một bên và bảng khoá tháng: cột riêng cho khoản phân định; số dư sổ không đổi", async () => {
  const w = setup();
  const id = don(w, 1_000_000);
  assert.equal((await thu(w, HDV, id, 600_000, "toi")).status, 201);
  assert.equal((await thu(w, KT, id, 400_000)).status, 201);
  assert.equal((await giao(w, id)).status, 200);
  const { r } = await deNghiVaQuyet(w, id, 200_000, { truongHop: "T6", benChiuPartyId: hdv, coTienRa: true });
  assert.equal((await ghi(w, r, { hinhThuc: "CASH" })).status, 201);
  const so = (await w.call("GET", "/api/ledger", { as: KT })).json;
  const dong = so.soDu.find((x: { partyId: string }) => x.partyId === hdv);
  assert.deepEqual([dong.dangGiu, dong.khoanPhanDinh], [600_000, 200_000]);
  assert.equal(so.tongDangGiu, 600_000);
  assert.equal(so.tongPhanDinh, 200_000);
  const ben = (await w.call("GET", `/api/ledger/ben/${hdv}`, { as: KT })).json;
  assert.equal(ben.soDu, 800_000, "số dư sổ vẫn đủ hai phần");
  assert.equal(ben.dangGiu.tong, 600_000);
  assert.equal(ben.khoanPhanDinh.tong, 200_000);
  assert.equal(ben.lech, 0);
  // Bảng kiểm khoá tháng: đưa mọi ngày phát sinh về một tháng đã qua để tháng đó khoá được.
  for (const { name } of w.q("SELECT name FROM sqlite_master WHERE type = 'trigger' AND (tbl_name = 'bil_posting' OR tbl_name = 'bil_payment_receipt') AND sql LIKE '%BEFORE UPDATE%'")) w.sqlite.exec(`DROP TRIGGER "${name}"`);
  w.sqlite.exec("UPDATE bil_posting SET occurred_date = '2026-01-15'; UPDATE bil_payment_receipt SET occurred_date = '2026-01-15'");
  const ky = (await w.call("GET", "/api/ledger/ky", { as: KT })).json;
  assert.equal(ky.bangKiem.thang, "2026-01");
  const dk = ky.bangKiem.soDuCuoiThang.find((x: { ten: string }) => x.ten === dong.ten);
  assert.deepEqual([dk.soDu, dk.khoanPhanDinh], [600_000, 200_000]);
});

test("balancesAt của bảng khoá tháng: tính đến ngày trước khoản thì không có khoản phân định", async () => {
  const { phanDinhTheoBen } = await import("./repository.ts");
  const w = setup();
  await khoanHdv(w, 100_000);
  assert.deepEqual((await phanDinhTheoBen(w.env.DB, "9999-12-31")).map((x: { party_id: string; khoan: number }) => [x.party_id, x.khoan]), [[hdv, 100_000]]);
  assert.deepEqual(await phanDinhTheoBen(w.env.DB, "2000-01-01"), []);
});

test("Tin: bên chịu cũ nhận đúng câu đổi / câu huỷ, không nhận câu «phản hồi trong 3 ngày»; bên mới nhận câu khoản mới", async () => {
  const w = setup();
  const { goc } = await khoanHdv(w);
  const d = await w.call("POST", pd(goc, "doi-ben-chiu"), { as: QT, body: { truongHop: "T6", benChiuPartyId: `pty-${SALES}`, lyDo: "Xét lại, lỗi do người bán" } });
  assert.equal(d.status, 201, d.text);
  assert.equal((await ghi(w, d.json.id, {})).status, 201);
  assert.equal(dem(w, "SELECT count(*) AS n FROM audit_log WHERE action = 'attribution_reassigned' AND target_type = 'staff' AND target_id = ?", HDV), 1);
  assert.equal(dem(w, "SELECT count(*) AS n FROM audit_log WHERE action = 'attribution_posted' AND target_type = 'staff' AND target_id = ?", SALES), 1);
  assert.equal(dem(w, "SELECT count(*) AS n FROM audit_log WHERE action = 'attribution_posted' AND target_type = 'staff' AND target_id = ? AND detail LIKE '%đã đổi%'", HDV), 0);
  const x = await khoanHdv(w);
  assert.equal((await huy(w, x.goc, 50_000)).status, 201);
  assert.equal(dem(w, "SELECT count(*) AS n FROM audit_log WHERE action = 'attribution_reversed' AND target_type = 'staff' AND target_id = ?", HDV), 1);
  const { CAU_DIEU_CHINH } = await import("../../shared/thong-bao.ts");
  assert.match(CAU_DIEU_CHINH.attribution_reassigned.khongTen("TD-1"), /không còn chịu/);
  assert.match(CAU_DIEU_CHINH.attribution_reversed.khongTen("TD-1"), /huỷ hoặc giảm/);
  assert.doesNotMatch(CAU_DIEU_CHINH.attribution_reassigned.khongTen("TD-1"), /3 ngày/);
});

test("Danh sách: hơn 200 đơn mới hơn cũng không làm phiếu chờ cũ rơi khỏi danh sách và ô đếm", async () => {
  const w = setup();
  const id = await daGiao(w);
  const cu = await deNghi(w, id, 100_000);
  assert.equal(cu.status, 201);
  w.sqlite.exec("DROP TRIGGER bil_attribution_request_check; PRAGMA foreign_keys = OFF;");
  const ins = w.sqlite.prepare("INSERT INTO bil_attribution (id, order_id, step_code, amount, reason, created_at, created_by, updated_at, updated_by) VALUES (?, ?, 'REQUEST', 1000, 'Lý do đủ dài để qua', ?, ?, ?, ?)");
  for (let i = 0; i < 205; i++) ins.run(uuid(), uuid(), AT, KT, AT, KT);
  const r = (await w.call("GET", "/api/ledger/phan-dinh", { as: KT })).json;
  assert.ok(r.phieu.some((p: { id: string }) => p.id === cu.json.id), "phiếu chờ cũ còn trong danh sách");
  assert.equal(r.choPhanDinh, 206);
});

test("Lô Thay trùng cả tiền mặt lẫn mã: gửi một lý do thì vẫn hỏi lý do còn lại; gửi cả hai thì ghi được, không lặp mãi", async () => {
  const { gopBoQua, kiemTrung } = await import("../../shared/luat-trung.ts");
  const uv = [{ soTien: 1, ngay: "2026-11-02" }];
  const m1 = { ma: "lan_thu_tien_mat", lyDo: "Khách trả hai lần thật" } as const;
  const m2 = { ma: "ma_giao_dich_khac_don", lyDo: "Một lần chuyển trả hai đơn" } as const;
  const hai = gopBoQua(m1, m2);
  assert.equal(kiemTrung("lan_thu_tien_mat", { ungVien: uv, boQua: hai }).ok, true);
  assert.equal(kiemTrung("ma_giao_dich_khac_don", { ungVien: uv, boQua: hai }).ok, true);
  assert.equal(kiemTrung("ma_giao_dich_khac_don", { ungVien: uv, boQua: m1 }).ok, false);
  assert.deepEqual(gopBoQua(hai, { ma: "lan_thu_tien_mat", lyDo: "Lý do mới hơn nhiều" }), [m2, { ma: "lan_thu_tien_mat", lyDo: "Lý do mới hơn nhiều" }]);
});

test("Mục 3: T4 toàn bộ phải thu mà sổ đang ghi đã thu ⇒ chặn NGAY ở bước phân định (không để phiếu nằm chờ ghi mãi); câu nói xử lý ngoài Nền tảng; T4 một phần vẫn đi đường cũ", async () => {
  const w = setup();
  const id = await daGiao(w);
  const q = await deNghi(w, id, 1_000_000);
  const r = await quyet(w, q.json.id, { soTien: 1_000_000, truongHop: "T4", benChiuPartyId: `pty-${KT}`, coTienRa: false });
  assert.equal(r.status, 409, r.text);
  assert.equal(r.json.error.code, "attribution_i1");
  assert.match(r.json.error.message, /chưa trả đồng nào.*ngoài Nền tảng/);
  assert.equal(dem(w, "SELECT count(*) AS n FROM bil_attribution WHERE order_id = ? AND step_code = 'RULING'", id), 0);
  const y = await daGiao(w);
  const b = await deNghiVaQuyet(w, y, 300_000, { truongHop: "T4", benChiuPartyId: `pty-${KT}`, coTienRa: false });
  const g2 = await ghi(w, b.r, { thay: { cu: [lanThuId(w, y, 1_000_000)], moi: [{ soTien: 700_000, hinhThuc: "CASH", nguoiThu: "cong_ty" }], lyDo: "Khách thật sự chỉ trả 700.000" } }, KT2);
  assert.equal(g2.status, 201, g2.text);
});

test("Mục 2: người giữ ledger.write đọc được ĐÚNG dòng «Vẫn ghi» kèm lý do ở lịch sử đơn, không dòng ẩn khác; Bán hàng, Đối tác không thấy", async () => {
  const w = setup();
  const id = await daGiao(w, 1_000_000);
  void id;
  const o = don(w, 2_000_000);
  assert.equal((await thu(w, KT, o, 500_000)).status, 201);
  assert.equal((await thu(w, KT, o, 500_000, "cong_ty", { boQuaTrung: { ma: "lan_thu_tien_mat", lyDo: "Khách trả hai lần thật" } })).status, 201);
  // Một dòng ẨN khác của cùng đơn: không ai ngoài danh sách được thấy.
  w.sqlite.prepare("INSERT INTO audit_log (id, order_id, staff_id, action, detail, created_at) VALUES (?, ?, ?, 'ledger_settlement', 'dòng ẩn phải giấu', ?)").run(uuid(), o, KT, AT);
  const lichSu = async (as: string) => { const r = await w.call("GET", `/api/orders/${o}`, { as }); return r.status === 200 ? (r.json.history ?? []) as { action: string; detail: string | null; staffName: string }[] : []; };
  const kt = await lichSu(KT);
  const dong = kt.filter((e) => e.action === "ledger_duplicate_overridden");
  assert.equal(dong.length, 1);
  assert.match(dong[0]!.detail ?? "", /Khách trả hai lần thật/);
  assert.equal(dong[0]!.staffName, "", "không tên người làm");
  assert.equal(kt.some((e) => e.action === "ledger_settlement"), false, "không mở dòng ẩn khác");
  for (const as of [SALES, DT, QT]) assert.equal((await lichSu(as)).some((e) => e.action === "ledger_duplicate_overridden"), false, as);
});

test("Danh sách phiếu: đã nộp ⇒ ẩn nút đổi / huỷ, có số đã nộp, KHÔNG có đường trả lại trên màn này", async () => {
  const w = setup();
  const { id } = await khoanHdv(w);
  assert.equal((await nop(w, id, 40_000)).status, 201);
  const xem = async (as = KT) => (await w.call("GET", "/api/ledger/phan-dinh", { as })).json.phieu.find((p: { orderId: string }) => p.orderId === id);
  const a = await xem();
  assert.equal(a.ghi.daNop, 40_000);
  assert.equal("lanNop" in a.ghi, false);
  assert.equal(a.coTheHuy, false);
  assert.equal((await xem(QT)).coTheDoiBenChiu, false);
  const { readFileSync } = await import("node:fs");
  const trang = readFileSync(new URL("../../../web/phan-dinh.ts", import.meta.url), "utf8");
  assert.doesNotMatch(trang, /dao_dong|tra-lai|Trả lại/);
  assert.match((await doi(w, a.ghi.id)).json.error.message, /không đổi bên chịu hay huỷ khoản được trên Nền tảng.*báo Quản trị hệ thống/i);
});

test("Tự ghi «đã nộp» khoản của chính mình ⇒ 409, không dòng mới; người khác ghi được; hai lớp", async () => {
  const w = setup();
  const id = await daGiao(w);
  const { r } = await deNghiVaQuyet(w, id, 200_000, { truongHop: "T6", benChiuPartyId: `pty-${KT2}`, coTienRa: true });
  assert.equal((await ghi(w, r, { hinhThuc: "CASH" })).status, 201);
  const tu = await nopAs(w, KT2, id, 200_000, `pty-${KT2}`);
  assert.equal(tu.status, 409, tu.text);
  assert.equal(tu.json.error.code, "attribution_tu_nop");
  assert.match(tu.json.error.message, /người khác ghi/);
  assert.equal(dem(w, "SELECT count(*) AS n FROM bil_debt_line WHERE order_id = ? AND kind_code = 'SETTLEMENT'", id), 0);
  assert.equal((await nopAs(w, SA, id, 50_000, `pty-${KT2}`)).status, 201, "Toàn quyền ghi cho người khác");
  assert.equal((await nopAs(w, KT, id, 50_000, `pty-${KT2}`)).status, 201, "Kế toán khác ghi");
  // Kế toán đang giữ tiền, không có khoản phân định: vẫn tự ghi như cũ.
  const o = don(w, 300_000);
  assert.equal((await thu(w, KT2, o, 300_000, "toi")).status, 201);
  assert.equal((await nopAs(w, KT2, o, 300_000, `pty-${KT2}`)).status, 201, "không có khoản phân định ⇒ luật này không chặn");
});

test("T8, T9: công ty còn nợ giá vốn / hoa hồng của bên chịu ⇒ khoản vẫn hiện «phải nộp», không bị nuốt", async () => {
  const w = setup();
  const id = await daGiao(w);
  const { r } = await deNghiVaQuyet(w, id, 200_000, { truongHop: "T9", benChiuPartyId: `pty-${KT2}`, coTienRa: true });
  assert.equal((await ghi(w, r, { hinhThuc: "CASH" })).status, 201);
  const giao0 = String(w.q("SELECT id FROM bil_posting WHERE order_id = ? AND kind_code = 'DELIVERED'", id)[0].id);
  const ct = String(w.q("SELECT party_id FROM v_pty_owner_company")[0].party_id);
  w.sqlite.prepare("INSERT INTO bil_debt_line (id, posting_id, debtor_party_id, creditor_party_id, amount, kind_code, order_id, order_service_id, created_at, created_by, updated_at, updated_by) VALUES (?, ?, ?, ?, 500000, 'HOA_HONG', ?, ?, ?, ?, ?, ?)").run(uuid(), giao0, ct, `pty-${KT2}`, id, `${id}-s`, AT, KT, AT, KT);
  const so = (await w.call("GET", "/api/ledger", { as: KT })).json.soDu.find((x: { partyId: string }) => x.partyId === `pty-${KT2}`);
  assert.deepEqual([so.dangGiu, so.khoanPhanDinh], [-500_000, 200_000]);
  const toi = (await w.call("GET", "/api/ledger/mine", { as: KT2 })).json;
  assert.deepEqual([toi.dangGiu, toi.khoanPhanDinh], [-500_000, 200_000]);
  const ben = (await w.call("GET", `/api/ledger/ben/pty-${KT2}`, { as: KT })).json;
  assert.deepEqual([ben.congTyNo.tong, ben.khoanPhanDinh.tong, ben.lech], [500_000, 200_000, 0]);
});

test("ADR-0238 Phần 2 (Task 6 phần 2, Minor 8 — «bỏ hàng hồ sơ đã xoá có số dư 0»): bên chỉ còn khoản phân định mà TỔNG số dư 0 (bù bằng hoa hồng) — còn sống ⇒ Sổ công nợ vẫn hiện hàng; bị xoá ⇒ bỏ hàng", async () => {
  const w = setup();
  const id = await daGiao(w);
  const { r } = await deNghiVaQuyet(w, id, 200_000, { truongHop: "T9", benChiuPartyId: `pty-${KT2}`, coTienRa: true });
  assert.equal((await ghi(w, r, { hinhThuc: "CASH" })).status, 201);
  const giao0 = String(w.q("SELECT id FROM bil_posting WHERE order_id = ? AND kind_code = 'DELIVERED'", id)[0].id);
  const ct = String(w.q("SELECT party_id FROM v_pty_owner_company")[0].party_id);
  // Hoa hồng công ty còn nợ KT2 đúng bằng khoản phân định ⇒ tổng số dư 0 (hồ sơ xoá được), khoản vẫn > 0 (hàng «chỉ có khoản» của tachSoDu).
  w.sqlite.prepare("INSERT INTO bil_debt_line (id, posting_id, debtor_party_id, creditor_party_id, amount, kind_code, order_id, order_service_id, created_at, created_by, updated_at, updated_by) VALUES (?, ?, ?, ?, 200000, 'HOA_HONG', ?, ?, ?, ?, ?, ?)").run(uuid(), giao0, ct, `pty-${KT2}`, id, `${id}-s`, AT, KT, AT, KT);
  const hang = async () => (await w.call("GET", "/api/ledger", { as: KT })).json.soDu.find((x: { partyId: string }) => x.partyId === `pty-${KT2}`);
  assert.deepEqual([(await hang())?.dangGiu, (await hang())?.khoanPhanDinh], [-200_000, 200_000], "còn sống: hàng «chỉ có khoản» vẫn hiện");
  const truoc = await tongSoCongNo(w);
  // Ruling 38 (T1-A): lệnh Xoá thật nay từ chối (khoản «phải nộp» 200.000 vẫn mở trên đơn dù tổng số dư 0). Hàng của bên ĐÃ ở Thùng rác chỉ còn ở dữ liệu xoá trước T1-A ⇒ đặt hai
  // dòng Thùng rác bằng tay như lô Xoá tài khoản đã làm (khuôn «dữ liệu cũ / đua» của Phần 2) để giữ phép kiểm hiển thị.
  const x = await w.call("POST", `/api/staff/${KT2}/xoa`, { as: SA, body: { lyDo: "Nhân viên nghỉ việc" } });
  assert.equal(x.status, 409, `T1-A: tổng số dư 0 mà còn khoản phải nộp ⇒ lệnh Xoá từ chối: ${x.text}`);
  assert.deepEqual(x.json.vuong.map((v: { ma: string }) => v.ma), ["so_du"]);
  w.sqlite.prepare("INSERT INTO stf_staff_trash (id, staff_id, deleted_at, deleted_by, created_at, created_by, updated_at, updated_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?)").run(uuid(), KT2, AT, SA, AT, SA, AT, SA);
  w.sqlite.prepare("INSERT INTO pty_party_trash (id, party_id, nguon, deleted_at, deleted_by, created_at, created_by, updated_at, updated_by) VALUES (?, ?, 'TAI_KHOAN', ?, ?, ?, ?, ?, ?)")
    .run(uuid(), `pty-${KT2}`, AT, SA, AT, SA, AT, SA);
  assert.equal(await hang(), undefined, "đã xoá: Sổ công nợ bỏ hàng của bên có tổng số dư 0");
  // Ruling 33(c) (vòng sửa 1, soát Important 2): ba ô tổng tính trên TOÀN BỘ sổ — xoá chỉ ẩn hàng, không đổi số tổng.
  assert.deepEqual(await tongSoCongNo(w), truoc, "đã xoá: «tổng đang giữ», «tổng công ty nợ», «tổng phân định» không đổi");
});

/** Ba ô tổng của Sổ công nợ (`GET /api/ledger`, ghế Kế toán): [tổng đang giữ, tổng công ty nợ, tổng phân định]. */
async function tongSoCongNo(w: W): Promise<[number, number, number]> {
  const j = (await w.call("GET", "/api/ledger", { as: KT })).json;
  return [j.tongDangGiu, j.tongCongTyNo, j.tongPhanDinh];
}
/** Công ty nợ `ben` `so` đồng trên đơn ĐÃ GIAO `orderId` qua lệnh thật: Kế toán tạo yêu cầu điều chỉnh loại «Hoa hồng» (công ty → bên), Quản trị duyệt. */
async function congTyNoQuaDieuChinh(w: W, orderId: string, ben: string, so: number): Promise<void> {
  const t = await w.call("POST", "/api/ledger/adjustments", {
    as: KT, body: { loai: "dieu_chinh", loaiDong: "HOA_HONG", orderId, benNo: congTy(w), benDuocNo: ben, soTien: so, lyDo: "Bổ sung hoa hồng còn thiếu của đơn" },
  });
  assert.equal(t.status, 201, `tạo yêu cầu điều chỉnh: ${t.text}`);
  const d = await w.call("POST", `/api/ledger/adjustment-requests/${t.json.yeuCauId}/approve`, { as: QT, body: {} });
  assert.ok(d.status === 200 || d.status === 201, `duyệt yêu cầu điều chỉnh: ${d.status} ${d.text}`);
}

test("ADR-0238 Phần 2 (việc 8 — cột tiền khi xoá; ruling 38, chủ chọn T1-A): từng cột của Sổ công nợ khác 0 qua lệnh thật — «đang giữ», «công ty nợ», «phân định» MỘT MÌNH ⇒ lệnh Xoá 409 vì số dư; hai khoản bù nhau thành số dư RÒNG 0 (công ty nợ = phân định trên hai đơn; đang giữ = công ty nợ trên hai đơn; phân định + hoa hồng trên CÙNG đơn) cũng ⇒ 409 — xét TỪNG cột theo từng đơn, không theo số ròng; mỗi ca: 409 ⇔ chi tiết của bên (`GET /api/ledger/ben/:partyId`) còn một trong ba tổng khác 0. Quyết toán thật đóng cả hai khoản ⇒ Xoá 200, ba ô tổng không đổi sau khi xoá (ruling 33(c)), bảng khoá tháng của tháng trước vẫn giữ hàng (ruling 33(b))", async () => {
  // Đồng hồ giả (chỉ Date): gieo trong tháng 03/2027, quyết toán và xoá trong tháng 04/2027 — tháng 03 là tháng khoá được kế tiếp (tháng có dòng sổ sớm nhất).
  mock.timers.enable({ apis: ["Date"], now: Date.parse("2027-03-11T09:00:00+07:00") });
  try {
    await viec8();
  } finally {
    mock.timers.reset();
  }
});
async function viec8(): Promise<void> {
  const ben = `pty-${KT2}`;
  const hangCua = async (w: W) => (await w.call("GET", "/api/ledger", { as: KT })).json.soDu.find((x: { partyId: string }) => x.partyId === ben) ?? null;
  /** Ba tổng của chi tiết một bên trên Sổ công nợ: [đang giữ, công ty nợ, phân định] (bên không có dòng sổ ⇒ 404 ⇒ ba số 0). */
  const chiTiet = async (w: W): Promise<[number, number, number]> => {
    const r = await w.call("GET", `/api/ledger/ben/${ben}`, { as: KT });
    if (r.status === 404) return [0, 0, 0];
    assert.equal(r.status, 200, r.text);
    return [r.json.dangGiu.tong, r.json.congTyNo.tong, r.json.khoanPhanDinh.tong];
  };
  const phanDinh = async (w: W, orderId: string) => {
    const { r } = await deNghiVaQuyet(w, orderId, 200_000, { truongHop: "T9", benChiuPartyId: ben, coTienRa: true });
    assert.equal((await ghi(w, r, { hinhThuc: "CASH" })).status, 201);
  };
  const quyetToan = async (w: W, chieu: "nop" | "tra", orderId: string, so: number) =>
    w.call("POST", "/api/ledger/settlements", { as: KT, body: { chieu, partyId: ben, phanBo: [{ orderId, soTien: so }] } });
  const xoa = (w: W) => w.call("POST", `/api/staff/${KT2}/xoa`, { as: SA, body: { lyDo: "Nhân viên nghỉ việc" } });
  /** Lệnh Xoá 409 chỉ vì số dư ⇔ chi tiết của bên còn tổng khác 0 (MỘT định nghĩa «cột khác 0» cho lệnh Xoá và màn chi tiết). */
  const phaiChanSoDu = async (w: W, cot: string) => {
    const ct = await chiTiet(w);
    assert.ok(ct.some((s) => s !== 0), `${cot}: chi tiết của bên phải còn tổng khác 0 — ${JSON.stringify(ct)}`);
    const x = await xoa(w);
    assert.equal(x.status, 409, `${cot}: lệnh Xoá phải từ chối — ${x.text}`);
    assert.deepEqual(x.json.vuong.map((v: { ma: string }) => v.ma), ["so_du"], `${cot}: lý do duy nhất là số dư công nợ`);
  };
  // Mỗi cột: cách dựng (lệnh thật), hàng mong đợi trên Sổ công nợ [đang giữ, khoản phân định] (null = bên không có hàng — số dư ròng 0, không khoản), ba tổng của chi tiết.
  const ca: { cot: string; dung: (w: W) => Promise<void>; hang: [number, number | undefined] | null; chiTiet: [number, number, number] }[] = [
    // «đang giữ»: Kế toán KT2 tự thu tiền mặt của khách, chưa nộp về công ty — số dư ròng 200.000 ⇒ 409.
    { cot: "đang giữ", dung: async (w) => assert.equal((await thu(w, KT2, don(w), 200_000, "toi")).status, 201), hang: [200_000, undefined], chiTiet: [200_000, 0, 0] },
    // «công ty nợ»: hoa hồng công ty còn nợ KT2 (yêu cầu điều chỉnh có duyệt) — số dư ròng −200.000 ⇒ 409.
    { cot: "công ty nợ", dung: async (w) => congTyNoQuaDieuChinh(w, await daGiao(w), ben, 200_000), hang: [-200_000, undefined], chiTiet: [0, 200_000, 0] },
    // «phân định»: KT2 chịu khoản phân định 200.000 đã ghi sổ, chưa nộp — số dư ròng 200.000 (= khoản), «đang giữ» 0 ⇒ 409.
    { cot: "phân định", dung: async (w) => phanDinh(w, await daGiao(w)), hang: [0, 200_000], chiTiet: [0, 0, 200_000] },
    // T1-A: phân định 200.000 + hoa hồng công ty nợ 200.000 trên CÙNG một đơn — số dư của đơn 0 nhưng khoản «phải nộp» vẫn 200.000 (T8, T9) ⇒ 409.
    {
      cot: "phân định + công ty nợ cùng đơn",
      dung: async (w) => { const id = await daGiao(w); await phanDinh(w, id); await congTyNoQuaDieuChinh(w, id, ben, 200_000); },
      hang: [-200_000, 200_000], chiTiet: [0, 200_000, 200_000],
    },
  ];
  for (const c of ca) {
    const w = setup();
    await c.dung(w);
    const h = await hangCua(w);
    assert.deepEqual(h === null ? null : [h.dangGiu, h.khoanPhanDinh], c.hang, `${c.cot}: hàng trên Sổ công nợ trước khi xoá`);
    assert.deepEqual(await chiTiet(w), c.chiTiet, `${c.cot}: ba tổng của chi tiết bên`);
    await phaiChanSoDu(w, c.cot);
  }
  // Ca cùng đơn: lệnh quyết toán hai chiều đều bị từ chối (số dư của đơn là 0) — bên này chỉ xoá được khi Kế toán xử lý hai khoản bằng điều chỉnh có duyệt (chưa kiểm ở đây; ghi ở báo cáo).
  {
    const w = setup();
    const id = await daGiao(w);
    await phanDinh(w, id);
    await congTyNoQuaDieuChinh(w, id, ben, 200_000);
    for (const chieu of ["nop", "tra"] as const) assert.equal((await quyetToan(w, chieu, id, 200_000)).status, 409, `cùng đơn: quyết toán «${chieu}» bị từ chối`);
  }
  // Hai khoản bù nhau trên HAI đơn — số dư ròng 0. T1-A: 409; quyết toán thật đóng từng khoản (tháng 04) ⇒ Xoá 200.
  const bu: { cot: string; dung: (w: W) => Promise<{ a: string; b: string }>; hang: [number, number] | null; chiTiet: [number, number, number] }[] = [
    // «công ty nợ» 200.000 (đơn B) bù đúng «phân định» 200.000 (đơn A) — câu chờ chủ T1 (ruling 38: chọn A).
    {
      cot: "công ty nợ = phân định",
      dung: async (w) => { const a = await daGiao(w); await phanDinh(w, a); const b = await daGiao(w); await congTyNoQuaDieuChinh(w, b, ben, 200_000); return { a, b }; },
      hang: [-200_000, 200_000], chiTiet: [0, 200_000, 200_000],
    },
    // «đang giữ» 200.000 (đơn A, tiền mặt KT2 tự thu) bù đúng «công ty nợ» 200.000 (đơn B) — bên KHÔNG có hàng trên danh sách Sổ công nợ (số dư ròng 0, không khoản) mà vẫn còn hai cột.
    {
      cot: "đang giữ = công ty nợ",
      dung: async (w) => {
        const a = don(w);
        assert.equal((await thu(w, KT2, a, 200_000, "toi")).status, 201);
        const b = await daGiao(w);
        await congTyNoQuaDieuChinh(w, b, ben, 200_000);
        return { a, b };
      },
      hang: null, chiTiet: [200_000, 200_000, 0],
    },
  ];
  for (const c of bu) {
    mock.timers.reset();
    mock.timers.enable({ apis: ["Date"], now: Date.parse("2027-03-11T09:00:00+07:00") });
    const w = setup();
    const { a, b } = await c.dung(w);
    const h = await hangCua(w);
    assert.deepEqual(h === null ? null : [h.dangGiu, h.khoanPhanDinh], c.hang, `${c.cot}: hàng trên Sổ công nợ trước khi xoá`);
    assert.deepEqual(await chiTiet(w), c.chiTiet, `${c.cot}: ba tổng của chi tiết bên`);
    await phaiChanSoDu(w, c.cot);
    // Tháng 04: quyết toán thật — KT2 nộp khoản của đơn A, công ty trả khoản của đơn B (người ghi là Kế toán khác).
    mock.timers.tick(Date.parse("2027-04-02T09:00:00+07:00") - Date.now());
    const nop = await quyetToan(w, "nop", a, 200_000);
    assert.equal(nop.status, 201, `${c.cot}: quyết toán nộp: ${nop.text}`);
    const tra = await quyetToan(w, "tra", b, 200_000);
    assert.equal(tra.status, 201, `${c.cot}: quyết toán trả: ${tra.text}`);
    assert.deepEqual(await chiTiet(w), [0, 0, 0], `${c.cot}: quyết toán xong — ba tổng của chi tiết về 0`);
    const truoc = await tongSoCongNo(w);
    const x = await xoa(w);
    assert.equal(x.status, 200, `${c.cot}: quyết toán xong ⇒ lệnh Xoá cho — ${x.text}`);
    assert.equal(await hangCua(w), null, `${c.cot}: Sổ công nợ không có hàng của bên đã xoá`);
    assert.deepEqual(await tongSoCongNo(w), truoc, `${c.cot}: ba ô tổng không đổi sau khi xoá (ruling 33(c))`);
    if (c.cot === "công ty nợ = phân định") {
      const ky = (await w.call("GET", "/api/ledger/ky", { as: KT })).json;
      assert.equal(ky.bangKiem?.thang, "2027-03", `${c.cot}: tháng khoá được kế tiếp`);
      assert.deepEqual(ky.bangKiem.soDuCuoiThang.filter((r: { ten: string }) => r.ten === "Mai Kế Toán"), [{ ten: "Mai Kế Toán", soDu: -200_000, khoanPhanDinh: 200_000 }],
        `${c.cot}: bảng khoá tháng 03 (trước lần quyết toán) giữ hàng «chỉ có khoản» của bên đã xoá (ruling 33(b))`);
    }
  }
}

test("tachKhoanPhanDinh: chỉ tiền NỘP vượt tiền giữ mới trừ vào khoản; số tổng không đổi", async () => {
  const { tachKhoanPhanDinh: t } = await import("./rules.ts");
  assert.deepEqual(t({ giuHo: -40, nop: -40, khac: 0, khoan: 100 }), { dangGiu: 0, phaiNop: 60 });
  assert.deepEqual(t({ giuHo: 0, nop: 0, khac: -500, khoan: 200 }), { dangGiu: -500, phaiNop: 200 });
  assert.deepEqual(t({ giuHo: -30, nop: 0, khac: 0, khoan: 100 }), { dangGiu: -30, phaiNop: 100 }, "ứng tiền hoàn khách không phải nộp");
  assert.deepEqual(t({ giuHo: 50, nop: -10, khac: 0, khoan: 100 }), { dangGiu: 50, phaiNop: 100 });
});

test("ADR-0155 Đ1.5: phiếu phân định cờ benChiuKhongTaiKhoan — true khi bên chịu là hồ sơ chưa có tài khoản (công ty lữ hành, cộng tác viên…); false khi có tài khoản, khi là công ty, khi chưa phân định", async () => {
  const w = setup();
  const KHONG_TK = "dda00000-0000-4000-8000-0000000000e1";
  w.sqlite.prepare("INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES (?, 'ORGANIZATION', 'Lữ hành Không Tài Khoản', 1, ?, ?)").run(KHONG_TK, AT, AT);
  w.sqlite.prepare("INSERT INTO pty_organization (party_id, created_at, updated_at) VALUES (?, ?, ?)").run(KHONG_TK, AT, AT);
  w.sqlite.prepare("INSERT INTO pty_party_role (id, party_id, role_type_code, valid_from_date, created_at, updated_at) VALUES ('r-ktk', ?, 'TRAVEL_AGENCY', '2026-01-01', ?, ?)").run(KHONG_TK, AT, AT);
  const cua = async (orderId: string) => (await w.call("GET", "/api/ledger/phan-dinh", { as: KT })).json.phieu.find((p: { orderId: string }) => p.orderId === orderId);
  // chưa phân định
  const id0 = await daGiao(w);
  const q0 = await deNghi(w, id0, 100_000);
  assert.equal(q0.status, 201, q0.text);
  assert.equal((await cua(id0)).benChiuKhongTaiKhoan, false, "chưa có bên chịu");
  // bên chịu chưa có tài khoản — đã phân định, chờ ghi
  const id1 = await daGiao(w);
  const { r } = await deNghiVaQuyet(w, id1, 100_000, { truongHop: "T6", benChiuPartyId: KHONG_TK, coTienRa: true });
  assert.equal((await cua(id1)).benChiuKhongTaiKhoan, true, "đã phân định, chờ ghi");
  // …và sau khi ghi sổ
  const g = await ghi(w, r, { hinhThuc: "CASH", nguoiTra: "cong_ty" });
  assert.equal(g.status, 201, g.text);
  assert.equal((await cua(id1)).benChiuKhongTaiKhoan, true, "đã ghi sổ");
  // bên chịu có tài khoản
  const id2 = await daGiao(w);
  await deNghiVaQuyet(w, id2, 100_000, { truongHop: "T6", benChiuPartyId: hdv, coTienRa: false });
  assert.equal((await cua(id2)).benChiuKhongTaiKhoan, false, "bên chịu có tài khoản");
  // bên chịu là công ty
  const id3 = await daGiao(w);
  await deNghiVaQuyet(w, id3, 100_000, { truongHop: "T10", coTienRa: false });
  assert.equal((await cua(id3)).benChiuKhongTaiKhoan, false, "công ty chịu");
  // bên chịu có tài khoản nhưng đã NGƯNG: cũng không nhận được tin ⇒ true; bật lại ⇒ false
  const id4 = await daGiao(w);
  await deNghiVaQuyet(w, id4, 100_000, { truongHop: "T6", benChiuPartyId: `pty-${TT}`, coTienRa: false });
  assert.equal((await cua(id4)).benChiuKhongTaiKhoan, false, "tài khoản đang hoạt động");
  w.sqlite.prepare("UPDATE staff SET active = 0 WHERE id = ?").run(TT);
  assert.equal((await cua(id4)).benChiuKhongTaiKhoan, true, "tài khoản đã ngưng ⇒ không nhận được tin");
  w.sqlite.prepare("UPDATE staff SET active = 1 WHERE id = ?").run(TT);
  assert.equal((await cua(id4)).benChiuKhongTaiKhoan, false, "bật lại");
});

test("ruling 39 (T2-A): ghi sổ và huỷ khoản phân định mà bên chịu ở Thùng rác ⇒ 410 «Dữ liệu này đã bị xoá», không dòng sổ / phân định / khoản thu mới; bên chịu còn sống ⇒ 201", async () => {
  const demTien = (w: W) => ["bil_debt_line", "bil_attribution", "bil_payment_receipt", "bil_posting"].map((b) => dem(w, `SELECT count(*) AS n FROM ${b}`));
  // Hồ sơ HDV vào Thùng rác giữa lúc phân định và lúc ghi (dữ liệu đua — lệnh Xoá thật bị việc dở / số dư chặn): đặt dòng Thùng rác bằng tay.
  const vaoThungRac = (w: W) => w.sqlite.prepare("INSERT INTO pty_party_trash (id, party_id, nguon, deleted_at, deleted_by, created_at, created_by, updated_at, updated_by) VALUES (?, ?, 'HO_SO', ?, ?, ?, ?, ?, ?)")
    .run(uuid(), hdv, new Date().toISOString(), SA, AT, SA, AT, SA);
  for (const daXoa of [true, false]) {
    // Ghi sổ: bên chịu của phân định đang ghi.
    const w = setup();
    const id = await daGiao(w);
    const { r } = await deNghiVaQuyet(w, id, 100_000, { truongHop: "T6", benChiuPartyId: hdv, coTienRa: true });
    if (daXoa) vaoThungRac(w);
    const truoc = demTien(w);
    const g = await ghi(w, r, { hinhThuc: "CASH" });
    if (daXoa) {
      assert.equal(g.status, 410, g.text);
      assert.equal(g.json.error.code, "da_xoa");
      assert.deepEqual(demTien(w), truoc, "ghi sổ: không dòng mới");
    } else assert.equal(g.status, 201, g.text);
    // Huỷ khoản: bên chịu hiện tại của khoản đã ghi.
    const w2 = setup();
    const k = await khoanHdv(w2);
    if (daXoa) vaoThungRac(w2);
    const truoc2 = demTien(w2);
    const h = await w2.call("POST", pd(k.goc, "huy"), { as: KT, body: { soTien: 50_000, lyDo: "Đòi được khách số tiền này", moi: [{ soTien: 50_000, hinhThuc: "CASH", nguoiThu: "cong_ty" }], boQuaTrung: { ma: "lan_thu_tien_mat", lyDo: "Khách trả thêm lần thật" } } });
    if (daXoa) {
      assert.equal(h.status, 410, h.text);
      assert.deepEqual(demTien(w2), truoc2, "huỷ khoản: không dòng mới");
    } else assert.equal(h.status, 201, h.text);
  }
});
