// ADR-0257 Đ5.6 (Task 4 của kế hoạch 2026-12-10; phán quyết điều phối D3) — gộp hồ sơ (ADR-0068) với dấu «chờ hậu kiểm», route thật trên khung thử (tests/audit/harness.mjs).
// Còn dấu mà phiếu CHƯA có kết luận cuối ⇒ 409 «hậu kiểm trước» (cả xem trước). Sau «Ngưng tài khoản» (dấu còn): gộp được, trừ khi hồ sơ GIỮ LẠI còn dấu mà lô sẽ dời sang nó đơn
// đã xác nhận trả sau / «Trả lúc check-in» ⇒ 409 (khớp lưới cơ sở dữ liệu: trigger orders_cho_hau_kiem_upd huỷ câu đổi bên đặt của lô). Kết luận cuối thuộc dang-ky, tới parties qua lời
// tiêm `ctx.hauKiemDaKetLuan` của gốc lắp ráp (không cạnh module). Đặt ở gốc `src/` vì dựng dòng của dang-ky. Tên người, SĐT là GIẢ.
import { test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { world, seedStaff } from "../tests/audit/harness.mjs";
import { gieoDongTienKhop } from "../tests/audit/dong-tien.mjs";

const SUP = "77777777-7777-4777-8777-777777777777";
const SALES = "11111111-1111-4111-8111-111111111111";
const DT = "88888888-8888-4888-8888-888888888801"; // tài khoản đối tác — hồ sơ chính B (máy mở; mang dấu)
const B = `pty-${DT}`;
const AT = "2026-12-01T00:00:00.000Z";
const TEN_A = "Khách Gộp Thử";

type W = ReturnType<typeof world>;
function nen(): W {
  const w = world();
  seedStaff(w.sqlite, { id: SUP, phone: "0900000007", name: "Chủ", perms: ["SUPER_ADMIN"] });
  seedStaff(w.sqlite, { id: SALES, phone: "0900000001", name: "Bán Hàng", perms: ["SALES"] });
  seedStaff(w.sqlite, { id: DT, phone: "0900000021", name: TEN_A, perms: ["PARTNER"] });
  return w;
}
/** Hồ sơ phụ A: cá nhân không tài khoản. */
async function taoA(w: W): Promise<string> {
  const r = await w.call("POST", "/api/parties", { as: SUP, body: { kind: "PERSON", fullName: TEN_A, contacts: [{ kind: "PHONE", value: "0912000222" }] } });
  assert.equal(r.status, 201, r.text);
  return r.json.party.id as string;
}
const datDau = (w: W, party: string) =>
  w.sqlite.prepare("INSERT INTO pty_post_review_mark (id, party_id, kind, clears_id, created_at, created_by, updated_at, updated_by) VALUES (?, ?, 'SET', NULL, ?, 'may-thu', ?, 'may-thu')")
    .run(`dau-${party}`, party, AT, AT);
/**
 * Phiếu ĐÃ DUYỆT của hồ sơ `party` + một kết luận hậu kiểm. Câu chốt `dk_post_review_guard` (đòi quyết định DUYỆT của tác nhân — có bài riêng ở src/migrations-hau-kiem.test.ts (e))
 * được gỡ trong khung thử này để dựng ngắn; phần còn lại theo khuôn `dkPhieu` của src/audit-invariants.test.ts.
 */
function ketLuan(w: W, party: string, outcome: "NGUNG" | "CAN_BO_SUNG") {
  const s = w.sqlite;
  const id = "DK_GOPHAUKI";
  if (!s.prepare("SELECT 1 FROM pty_privacy_policy WHERE id = 'dk-pol'").get()) {
    s.prepare("INSERT INTO pty_privacy_policy (id, version, purposes, body, valid_from_at, created_at, created_by, updated_at, updated_by) VALUES ('dk-pol', 1, 'thử', 'thử', ?, ?, 'x', ?, 'x')").run(AT, AT, AT);
  }
  if (!s.prepare("SELECT 1 FROM dk_registration WHERE id = ?").get(id)) {
    s.prepare("INSERT INTO dk_registration (id, kind, status, role_code, created_at, updated_at) VALUES (?, 'PERSON', 'DANG_DIEN', 'TRAVEL_AGENCY', ?, ?)").run(id, AT, AT);
    s.prepare(`INSERT INTO dk_submission (id, registration_id, version, given_name, phone_value, phone_key, policy_id, consented_at, created_at, updated_at)
      VALUES ('dks-gop', ?, 1, 'Thử', '0912000000', '0912000000', 'dk-pol', ?, ?, ?)`).run(id, AT, AT, AT);
    s.prepare("UPDATE dk_registration SET current_version = 1, submitted_at = ? WHERE id = ?").run(AT, id);
    for (const st of ["CHO_XAC_MINH", "CHO_DUYET"]) s.prepare("UPDATE dk_registration SET status = ? WHERE id = ?").run(st, id);
    s.prepare("UPDATE dk_registration SET status = 'DA_DUYET', staff_id = ?, party_id = ?, decided_at = ?, activation_deadline_at = ? WHERE id = ?").run(DT, party, AT, "2026-12-20T00:00:00.000Z", id);
  }
  s.exec("DROP TRIGGER IF EXISTS dk_post_review_guard");
  s.prepare(`INSERT INTO dk_post_review (id, registration_id, outcome, call_confirmed, reason_codes, decided_by, decided_at, created_at, updated_at)
    VALUES (?, ?, ?, 0, ?, ?, ?, ?, ?)`).run(`hk-${outcome}`, id, outcome, outcome === "CAN_BO_SUNG" ? "ROLE" : null, SUP, AT, AT, AT);
}
/** Đơn của hồ sơ phụ, dựng thẳng (bài cổng tiền ở src/cho-hau-kiem-cong-tien.test.ts): `CREDIT` / `CHECKIN` / `PREPAID`, đã xác nhận (hoặc đã giao). */
function donCua(w: W, id: string, booker: string, kieu: "CREDIT" | "CHECKIN" | "PREPAID", daGiao = false) {
  const s = w.sqlite;
  s.prepare(`INSERT INTO orders (id, order_code, staff_id, status, customer_name, customer_phone, subtotal, total, remaining_amount, payment_term, created_at, updated_at, booker_party_id)
    VALUES (?, ?, ?, 'draft', 'Khách', '0900000099', 100000, 100000, 100000, ?, ?, ?, ?)`).run(id, `TD-${id.slice(-4)}`, SALES, kieu === "CREDIT" ? "CREDIT" : "PREPAID", AT, AT, booker);
  s.prepare("INSERT INTO order_service (id, order_id, name, unit, pax_adult, depart_date) VALUES (?, ?, 'Vé', 'perPax', 1, '2026-12-20')").run(`sv-${id}`, id);
  if (kieu === "CHECKIN") s.prepare("INSERT INTO ord_checkin_payment (id, order_id, enabled, valid_from_at, created_at, created_by, updated_at, updated_by) VALUES (?, ?, 1, ?, ?, 's', ?, 's')").run(`ck-${id}`, id, AT, AT, AT);
  gieoDongTienKhop(s, id);
  s.exec("DROP TRIGGER IF EXISTS orders_checkin_service_allowed"); // dấu theo dịch vụ (ADR-0237) có bài riêng; đơn dựng thẳng không có dòng danh mục
  s.prepare("UPDATE orders SET status = 'confirmed', confirmed_at = ? WHERE id = ?").run(AT, id);
  if (daGiao) s.prepare("UPDATE orders SET delivered_at = ?, delivered_by = ? WHERE id = ?").run(AT, SUP, id);
}
const gop = (w: W, a: string) => w.call("POST", `/api/parties/${a}/merge`, { as: SUP, body: { intoPartyId: B, xacNhan: TEN_A } });
const xemTruoc = (w: W, a: string) => w.call("POST", `/api/parties/${a}/merge/preview`, { as: SUP, body: { intoPartyId: B } });
const ma = (r: { json: any }) => r.json?.error?.code;

test("Đ5.6: hồ sơ chính chờ hậu kiểm, phiếu chưa kết luận cuối (kể cả đã «Cần bổ sung») ⇒ xem trước báo, gộp 409 merge_cho_hau_kiem; A giữ nguyên", async () => {
  const w = nen();
  const a = await taoA(w);
  datDau(w, B);
  for (const buoc of ["chua", "bo-sung"] as const) {
    if (buoc === "bo-sung") ketLuan(w, B, "CAN_BO_SUNG");
    const xt = await xemTruoc(w, a);
    assert.equal(xt.status, 200, xt.text);
    assert.deepEqual(xt.json.chan.map((c: { code: string }) => c.code).filter((c: string) => c.startsWith("merge_cho")), ["merge_cho_hau_kiem"], buoc);
    const r = await gop(w, a);
    assert.deepEqual([r.status, ma(r)], [409, "merge_cho_hau_kiem"], `${buoc}: ${r.text}`);
    assert.match(r.json.error.message, /hậu kiểm/);
    assert.equal(w.q("SELECT merged_into_id FROM pty_party WHERE id = ?", a)[0].merged_into_id, null);
  }
});

test("Đ5.6: hồ sơ PHỤ mang dấu chưa kết luận (dựng thẳng — hồ sơ có dấu luôn có tài khoản) cũng chặn: merge_cho_hau_kiem đứng trước", async () => {
  const w = nen();
  const a = await taoA(w);
  datDau(w, a);
  const r = await gop(w, a);
  assert.deepEqual([r.status, ma(r)], [409, "merge_cho_hau_kiem"], r.text);
});

test("Đ5.6: sau «Ngưng tài khoản» (dấu còn) — A không đơn trả sau / «Trả lúc check-in» sẽ dời ⇒ gộp được; có đơn đã xác nhận trả sau hoặc «Trả lúc check-in» chưa giao ⇒ 409 merge_cho_hau_kiem_giu_lai", async () => {
  const w = nen();
  ketLuan(w, B, "NGUNG");
  datDau(w, B);
  // Có đơn «Trả lúc check-in» đã xác nhận chưa giao ⇒ chặn (xem trước + gộp).
  const a1 = await taoA(w);
  donCua(w, "11111111-0000-4000-8000-0000000000c1", a1, "CHECKIN");
  const xt = await xemTruoc(w, a1);
  assert.deepEqual(xt.json.chan.map((c: { code: string }) => c.code).filter((c: string) => c.startsWith("merge_cho")), ["merge_cho_hau_kiem_giu_lai"], xt.text);
  const r1 = await gop(w, a1);
  assert.deepEqual([r1.status, ma(r1)], [409, "merge_cho_hau_kiem_giu_lai"], r1.text);
  assert.doesNotMatch(r1.json.error.message, /Chọn hồ sơ kia/, "không khuyên một ngõ cụt");
  // Đơn trả sau đã xác nhận ⇒ chặn, MỘT lý do (cổng ADR-0188 của billing cũng trả cho_hau_kiem — không nhân đôi).
  const w2 = nen();
  ketLuan(w2, B, "NGUNG");
  datDau(w2, B);
  const a2 = await taoA(w2);
  donCua(w2, "11111111-0000-4000-8000-0000000000c2", a2, "CREDIT");
  const xt2 = await xemTruoc(w2, a2);
  const ma2 = xt2.json.chan.map((c: { code: string }) => c.code) as string[];
  assert.deepEqual(ma2.filter((c) => c.startsWith("merge_cho")), ["merge_cho_hau_kiem_giu_lai"], xt2.text);
  assert.ok(!ma2.includes("merge_credit_no_limit"), "cổng ADR-0188 trả cho_hau_kiem: không thêm lý do «không hạn mức»");
  assert.equal((await gop(w2, a2)).status, 409, "đơn còn nợ nên lý do đầu là merge_credit_debt (đứng trước trong kế hoạch)");
  // Chỉ đơn Thanh toán ngay ⇒ gộp được, đơn sang B.
  const w3 = nen();
  ketLuan(w3, B, "NGUNG");
  datDau(w3, B);
  const a3 = await taoA(w3);
  donCua(w3, "11111111-0000-4000-8000-0000000000c3", a3, "PREPAID");
  const ok = await gop(w3, a3);
  assert.equal(ok.status, 200, ok.text);
  assert.equal(w3.q("SELECT booker_party_id FROM orders WHERE id = '11111111-0000-4000-8000-0000000000c3'")[0].booker_party_id, B);
});

test("Đ5.6 lưới: hồ sơ chính nhận dấu CHEN giữa lúc tính và lúc ghi (A có đơn «Trả lúc check-in» đã xác nhận) ⇒ trigger huỷ cả lô, route 409 merge_cho_hau_kiem_giu_lai (không merge_stale, không 500)", async () => {
  const w = nen();
  const a = await taoA(w);
  donCua(w, "11111111-0000-4000-8000-0000000000c4", a, "CHECKIN");
  w.chenTruocLo((stmts: { sql: string }[]) => stmts.some((x) => /UPDATE orders SET booker_party_id/.test(x.sql)), () => datDau(w, B));
  const r = await gop(w, a);
  assert.deepEqual([r.status, ma(r)], [409, "merge_cho_hau_kiem_giu_lai"], r.text);
  assert.equal(w.q("SELECT merged_into_id FROM pty_party WHERE id = ?", a)[0].merged_into_id, null, "cả lô huỷ");
});
