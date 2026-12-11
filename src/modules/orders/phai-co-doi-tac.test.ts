// ADR-0250 Đ3 (kế hoạch bản 3, Task 6): đơn mới phải có đối tác — lệnh lưu (400), ba cửa xác nhận (409), «Đổi khách» (không còn lối bỏ gắn), và chính câu xác nhận trong cơ sở dữ liệu
// (vế «bên đặt là đối tác», chạy thẳng câu cho nháp không bên đặt thì 0 dòng). Cộng ba phán quyết của sổ điều phối: B3-R12 (Thực tập không nhận mã / tên bên đặt; thân thiếu khoá hoặc
// `bookerPartyId: null` ⇒ giữ bên đặt đang lưu), B3-R13 (lần lưu ĐẦU của người mua mới tính trần giảm giá như hồ sơ đã mang «Khách lẻ»), B3-R14 (gắn lại «Khách lẻ» trong cùng ngày
// đã đóng ⇒ mở lại dòng cũ, không 500). Khung thử thật (tests/audit/xac-nhan-khung.mjs). Tên người, SĐT là GIẢ.
import { test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { A, ADM, INTERN, PARTNER, datCo, inDays, setup, svc } from "../../../tests/audit/xac-nhan-khung.mjs";
import { orderConfirm } from "./chang-hanh-khach-repo.ts";

type W = ReturnType<typeof setup>;
const CAU_LUU = "Chọn đối tác cho đơn.";
const CAU_XAC_NHAN = "Đơn chưa có đối tác. Chọn đối tác rồi xác nhận.";
const AT = "2026-09-01T00:00:00.000Z";
let n = 0;
const so = () => `0905${String(++n).padStart(6, "0")}`;
const than = (ben: Record<string, unknown> = {}) => ({ customerName: "Khách Thử", customerPhone: "0912345678", services: [svc("ZB1", inDays(3))], ...ben });
async function lapCoBen(w: W, as = A, ben: Record<string, unknown> = { newBooker: { fullName: "Người Mua", phone: so() } }) {
  const r = await w.call("POST", "/api/orders", { as, body: than(ben) });
  assert.equal(r.status, 201, r.text);
  return r.json.order as { id: string; updatedAt: string; bookerPartyId: string | null };
}
const don = (w: W, id: string) => w.q("SELECT status, booker_party_id AS b, booker_partner_snapshot AS dau, partner_cash_only AS tm, updated_at AS u FROM orders WHERE id = ?", id)[0];
const goBenDat = (w: W, id: string) => w.sqlite.prepare("UPDATE orders SET booker_party_id = NULL WHERE id = ?").run(id);
const xacNhan = (w: W, id: string, as = A) => w.call("POST", `/api/orders/${id}/status`, { as, body: { status: "confirmed" } });
const moYeuCau = (w: W, id: string) => Number(w.q("SELECT count(*) AS c FROM ord_confirm_request WHERE order_id = ?", id)[0].c);
const dongVaiDoiTac = (w: W, p: string) => w.sqlite.prepare("UPDATE pty_party_role SET valid_to_date = valid_from_date WHERE party_id = ? AND valid_to_date IS NULL").run(p);

test("(a) lưu: Bán hàng lập không bên đặt ⇒ 400; lưu nháp thiếu khoá trên nháp không bên đặt ⇒ 400; trên nháp đã có bên đặt ⇒ giữ, 200", async () => {
  const w = setup();
  const r = await w.call("POST", "/api/orders", { as: A, body: than(), khongBenDatMacDinh: true });
  assert.deepEqual([r.status, r.json.error.message], [400, CAU_LUU]);
  const r2 = await w.call("POST", "/api/orders", { as: A, body: than({ bookerPartyId: null }) });
  assert.deepEqual([r2.status, r2.json.error.message], [400, CAU_LUU]);
  const o = await lapCoBen(w);
  const ben = don(w, o.id).b;
  const giu = await w.call("PUT", `/api/orders/${o.id}`, { as: A, body: { ...than(), expectedUpdatedAt: don(w, o.id).u } });
  assert.equal(giu.status, 200, giu.text);
  assert.equal(don(w, o.id).b, ben, "thân thiếu khoá ⇒ giữ bên đặt");
  const bo = await w.call("PUT", `/api/orders/${o.id}`, { as: A, body: { ...than({ bookerPartyId: null }), expectedUpdatedAt: don(w, o.id).u } });
  assert.deepEqual([bo.status, bo.json.error.message], [400, CAU_LUU], "người xem được hồ sơ gửi null ⇒ 400, không bỏ gắn");
  assert.equal(don(w, o.id).b, ben);
  goBenDat(w, o.id); // nháp cũ (trước bản 3) chưa có đối tác
  const cu = await w.call("PUT", `/api/orders/${o.id}`, { as: A, body: { ...than(), expectedUpdatedAt: don(w, o.id).u } });
  assert.deepEqual([cu.status, cu.json.error.message], [400, CAU_LUU]);
});

test("(b) ba cửa xác nhận với nháp không bên đặt ⇒ 409; Gửi đơn không mở yêu cầu; chạy thẳng câu ORDER_CONFIRM ⇒ 0 dòng (đối chứng: có đối tác ⇒ 1 dòng)", async () => {
  const w = setup();
  // /status
  const o1 = await lapCoBen(w);
  goBenDat(w, o1.id);
  const s = await xacNhan(w, o1.id);
  assert.deepEqual([s.status, s.json.error.code, s.json.error.message], [409, "don_chua_co_doi_tac", CAU_XAC_NHAN]);
  // Còn vé, xác nhận đơn: yêu cầu mở khi còn bên đặt, rồi bên đặt bị gỡ
  datCo(w, "SERVICE", "ZB1", true);
  const o2 = await lapCoBen(w);
  const gx = await w.call("POST", `/api/orders/${o2.id}/gui-xac-nhan`, { as: A, body: {} });
  assert.equal(gx.status, 201, gx.text);
  goBenDat(w, o2.id);
  const xem = (await w.call("GET", `/api/orders/${o2.id}`, { as: ADM })).json;
  const qd = await w.call("POST", `/api/orders/${o2.id}/quyet-dinh`, { as: ADM, body: { ketQua: "CON_VE", yeuCauId: xem.xacNhan.yeuCau.id, updatedAt: xem.order.updatedAt } });
  assert.deepEqual([qd.status, qd.json.error.code], [409, "don_chua_co_doi_tac"], qd.text);
  assert.equal(don(w, o2.id).status, "draft");
  // Gửi đơn (cả nhánh A — dịch vụ «cần xác nhận»): cổng tài khoản Đối tác chưa có vai trò của ADR-0185 đứng trước (bên đặt trống ⇒ không người hưởng) — vẫn 409, không yêu cầu nào mở.
  const o3 = await lapCoBen(w, PARTNER, {});
  goBenDat(w, o3.id);
  const g = await w.call("POST", `/api/orders/${o3.id}/gui-don`, { as: PARTNER, body: {} });
  assert.equal(g.status, 409, g.text);
  assert.ok(["don_chua_co_doi_tac", "doi_tac_chua_co_vai_tro"].includes(g.json.error.code), g.text);
  assert.equal(moYeuCau(w, o3.id), 0, "không mở yêu cầu xác nhận");
  assert.equal(don(w, o3.id).status, "draft");
  // Lớp cơ sở dữ liệu: chính câu xác nhận
  const chay = async (id: string) => (await orderConfirm(w.env.DB, id, new Date().toISOString(), "2000-01-01", "2100-12-31", "2000-01-01 00:00", don(w, id).u).run()).meta.changes;
  assert.equal(await chay(o1.id), 0, "nháp không bên đặt ⇒ câu xác nhận không đổi dòng nào");
  const o4 = await lapCoBen(w);
  assert.equal(await chay(o4.id), 1, "đối chứng: bên đặt là đối tác ⇒ câu xác nhận đổi đúng một dòng");
});

test("(c) nháp có bên đặt vừa bị gỡ loại đối tác ⇒ xác nhận 409 ben_dat_khong_huong", async () => {
  const w = setup();
  const o = await lapCoBen(w);
  dongVaiDoiTac(w, don(w, o.id).b);
  const s = await xacNhan(w, o.id);
  assert.deepEqual([s.status, s.json.error.code], [409, "ben_dat_khong_huong"], s.text);
});

test("(d) Đối tác chưa có vai trò (ADR-0185): lưu nháp 201 như hôm nay; Gửi đơn vẫn 409 doi_tac_chua_co_vai_tro (mã mới không che)", async () => {
  const w = setup();
  const { seedStaff } = await import("../../../tests/audit/harness.mjs");
  const DT = "ddd00000-0000-4000-8000-000000000009";
  seedStaff(w.sqlite, { id: DT, phone: "0900000299", name: "Đối Tác Cũ", perms: ["PARTNER"], kieuCu: true });
  const r = await w.call("POST", "/api/orders", { as: DT, body: than() });
  assert.equal(r.status, 201, r.text);
  const g = await w.call("POST", `/api/orders/${r.json.order.id}/gui-don`, { as: DT, body: {} });
  assert.equal(g.json.error?.code, "doi_tac_chua_co_vai_tro", g.text);
});

// Lệch kế hoạch (ghi ở báo cáo): công ty chủ là hồ sơ TỔ CHỨC không phải đối tác được hưởng (định nghĩa loại công ty chủ) ⇒ dòng «tổ chức chưa là đối tác» của ADR-0250 Đ2 (400 câu cũ,
// phán quyết B3-R10) đứng trước dòng «không được hưởng» (409) — vẫn bị từ chối, bên đặt giữ nguyên.
test("(e) «Đổi khách»: null ⇒ 400; hồ sơ đã ngưng ⇒ 400, bên đặt giữ nguyên; công ty chủ ⇒ từ chối (400 tổ chức không được hưởng), bên đặt giữ nguyên", async () => {
  const w = setup();
  const o = await lapCoBen(w);
  const ben = don(w, o.id).b;
  const doi = (b: Record<string, unknown>) => w.call("PUT", `/api/orders/${o.id}/booker`, { as: A, body: { customerName: "Khách Thử", customerPhone: "0912345678", expectedUpdatedAt: don(w, o.id).u, ...b } });
  const a = await doi({ bookerPartyId: null });
  assert.deepEqual([a.status, a.json.error.message], [400, CAU_LUU]);
  const ngung = "ee000000-0000-4000-8000-000000000001";
  w.sqlite.prepare("INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES (?, 'PERSON', 'Người Ngưng', 0, ?, ?)").run(ngung, AT, AT);
  const b = await doi({ bookerPartyId: ngung });
  assert.equal(b.status, 400, b.text);
  assert.equal(don(w, o.id).b, ben, "không bị ghi bên đặt rỗng");
  const cty = String(w.q("SELECT party_id FROM v_pty_owner_company")[0].party_id);
  const c = await doi({ bookerPartyId: cty });
  assert.deepEqual([c.status, c.json.error?.message], [400, "Hồ sơ tổ chức này không phải đối tác được hưởng hoa hồng."], c.text);
  assert.equal(don(w, o.id).b, ben);
});

test("(f) nháp có bên đặt bị gộp sang hồ sơ cá nhân thường ⇒ xác nhận 409; «Đổi khách» chọn lại đối tác ⇒ xác nhận được", async () => {
  const w = setup();
  const o = await lapCoBen(w);
  const thuong = "ee000000-0000-4000-8000-000000000002";
  w.sqlite.prepare("INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES (?, 'PERSON', 'Hồ Sơ Thường', 1, ?, ?)").run(thuong, AT, AT);
  w.sqlite.prepare("UPDATE orders SET booker_party_id = ? WHERE id = ?").run(thuong, o.id); // kết quả của gộp hồ sơ: đơn trỏ sang hồ sơ giữ lại
  const s = await xacNhan(w, o.id);
  assert.deepEqual([s.status, s.json.error.code], [409, "ben_dat_khong_huong"], s.text);
  const d = await w.call("PUT", `/api/orders/${o.id}/booker`, { as: A, body: { customerName: "Khách Thử", customerPhone: "0912345678", expectedUpdatedAt: don(w, o.id).u, newBooker: { fullName: "Người Mua Mới", phone: so() } } });
  assert.equal(d.status, 200, d.text);
  const s2 = await xacNhan(w, o.id);
  assert.equal(s2.status, 200, s2.text);
});

test("(g) đơn hợp lệ xác nhận: dấu «đơn đối tác» 1; «chỉ thu hộ tiền mặt» 0 với người mua chỉ mang «Khách lẻ» (ADR-0225 sửa đổi 9/12), 1 khi bên đặt còn mang vai đại lý", async () => {
  const w = setup();
  const o = await lapCoBen(w);
  const s = await xacNhan(w, o.id);
  assert.equal(s.status, 200, s.text);
  const d = don(w, o.id);
  assert.deepEqual([d.status, d.dau, d.tm], ["confirmed", 1, 0]);
  const k = await lapCoBen(w);
  const pid = w.q("SELECT booker_party_id AS b FROM orders WHERE id = ?", k.id)[0].b as string;
  w.sqlite.prepare("INSERT INTO pty_party_role (id, party_id, role_type_code, valid_from_date, created_at, updated_at) VALUES ('r-kep-g', ?, 'TRAVEL_AGENCY', '2020-01-01', '2020-01-01T00:00:00.000Z', '2020-01-01T00:00:00.000Z')").run(pid);
  const s2 = await xacNhan(w, k.id);
  assert.equal(s2.status, 200, s2.text);
  const d2 = don(w, k.id);
  assert.deepEqual([d2.status, d2.dau, d2.tm], ["confirmed", 1, 1]);
});

test("B3-R12 / Task 3 (h) phần che: Thực tập không nhận mã, tên bên đặt (lưu, chi tiết, lịch sử) — chỉ coBenDat; sửa nháp đã có bên đặt (thiếu khoá hoặc null) ⇒ bên đặt giữ nguyên", async () => {
  const w = setup();
  const r = await w.call("POST", "/api/orders", { as: INTERN, body: than({ newBooker: { fullName: "Bà Tư Bí Mật", phone: so() } }) });
  assert.equal(r.status, 201, r.text);
  const id = r.json.order.id;
  const ben = don(w, id).b;
  assert.ok(ben);
  assert.equal(r.json.order.bookerPartyId, null);
  assert.equal(r.json.order.bookerName, null);
  assert.equal(r.json.order.coBenDat, true);
  assert.doesNotMatch(r.text, new RegExp(`Bà Tư Bí Mật|${ben}`));
  const g = await w.call("GET", `/api/orders/${id}`, { as: INTERN });
  assert.equal(g.status, 200, g.text);
  assert.equal(g.json.order.coBenDat, true);
  assert.doesNotMatch(g.text, new RegExp(`Bà Tư Bí Mật|${ben}`), "chi tiết + lịch sử không lộ tên / mã");
  for (const b of [{}, { bookerPartyId: null }]) {
    const p = await w.call("PUT", `/api/orders/${id}`, { as: INTERN, body: { ...than(b), expectedUpdatedAt: don(w, id).u } });
    assert.equal(p.status, 200, p.text);
    assert.equal(don(w, id).b, ben, `giữ bên đặt (${JSON.stringify(b)})`);
    assert.doesNotMatch(p.text, new RegExp(`Bà Tư Bí Mật|${ben}`));
  }
  // Người xem được hồ sơ (Bán hàng) vẫn thấy bên đặt trên đơn của mình như cũ, không có cờ coBenDat
  const o = await lapCoBen(w);
  const a = await w.call("GET", `/api/orders/${o.id}`, { as: A });
  assert.equal(a.json.order.bookerPartyId, don(w, o.id).b);
  assert.equal(a.json.order.coBenDat, undefined);
});

test("B3-R18: GET /thuong-mai — Thực tập nhận tên người hưởng rỗng, số tiền giữ nguyên; Bán hàng vẫn thấy tên", async () => {
  const w = setup();
  const r = await w.call("POST", "/api/orders", { as: INTERN, body: than({ newBooker: { fullName: "Bà Năm Kín Tên", phone: so() } }) });
  assert.equal(r.status, 201, r.text);
  const id = r.json.order.id; // nháp của chính Thực tập: phần đối tác «dự kiến» theo bên đặt hiện tại
  const t = await w.call("GET", `/api/orders/${id}/thuong-mai`, { as: INTERN });
  assert.equal(t.status, 200, t.text);
  assert.deepEqual(t.json.vanPhong.nguoiHuong, { ten: "" });
  assert.doesNotMatch(t.text, /Bà Năm Kín Tên/);
  const o = await lapCoBen(w, A, { newBooker: { fullName: "Bà Sáu Thấy Tên", phone: so() } }); // cùng thân, người xem được hồ sơ (nháp người khác thì 404 — ADR-0135)
  const a = await w.call("GET", `/api/orders/${o.id}/thuong-mai`, { as: A });
  assert.equal(a.status, 200, a.text);
  assert.deepEqual(a.json.vanPhong.nguoiHuong, { ten: "Bà Sáu Thấy Tên" });
  assert.deepEqual(t.json.vanPhong.tong, a.json.vanPhong.tong, "số tiền giữ nguyên");
  assert.deepEqual(t.json.vanPhong.dong.map((d: { hoaHong: unknown; thanhTien: unknown }) => [d.thanhTien, d.hoaHong]), a.json.vanPhong.dong.map((d: { hoaHong: unknown; thanhTien: unknown }) => [d.thanhTien, d.hoaHong]));
});

test("B3-R13: lần lưu ĐẦU của người mua mới, giảm giá vượt hoa hồng của cấp gán cho «Khách lẻ» (0 %) ⇒ bị chặn như đơn đối tác; không giảm giá ⇒ 201", async () => {
  const w = setup();
  w.gieoCapNguoiMuaMoi();
  const r = await w.call("POST", "/api/orders", { as: A, body: than({ newBooker: { fullName: "Người Mua Giảm", phone: so() }, discount: 50_000 }) });
  assert.deepEqual([r.status, r.json?.error?.code], [400, "discount_exceeds_commission"], r.text);
  assert.equal(Number(w.q("SELECT count(*) AS c FROM pty_party WHERE display_name = 'Người Mua Giảm'")[0].c), 0, "không ghi hồ sơ nào");
  // Hồ sơ có sẵn chỉ mang CUSTOMER (sẽ được gắn «Khách lẻ» trong lô): cùng luật
  const kh = "ee000000-0000-4000-8000-000000000003";
  w.sqlite.prepare("INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES (?, 'PERSON', 'Khách Cũ', 1, ?, ?)").run(kh, AT, AT);
  w.sqlite.prepare("INSERT INTO pty_person (party_id, given_name, created_at, updated_at) VALUES (?, 'Khách Cũ', ?, ?)").run(kh, AT, AT);
  w.sqlite.prepare("INSERT INTO pty_party_role (id, party_id, role_type_code, valid_from_date, created_at, updated_at) VALUES ('r-kc', ?, 'CUSTOMER', '2026-01-01', ?, ?)").run(kh, AT, AT);
  const r2 = await w.call("POST", "/api/orders", { as: A, body: than({ bookerPartyId: kh, discount: 50_000 }) });
  assert.deepEqual([r2.status, r2.json?.error?.code], [400, "discount_exceeds_commission"], r2.text);
  const r3 = await w.call("POST", "/api/orders", { as: A, body: than({ newBooker: { fullName: "Người Mua Không Giảm", phone: so() } }) });
  assert.equal(r3.status, 201, r3.text);
});

test("B3-R14: «Khách lẻ» đóng hôm nay rồi gắn lại trong cùng ngày ⇒ mở lại dòng cũ, không 500, một dòng đang mở", async () => {
  const w = setup();
  const phone = so();
  const o = await lapCoBen(w, A, { newBooker: { fullName: "Chị Hai", phone } });
  const p = don(w, o.id).b as string;
  const homNay = new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
  w.sqlite.prepare("UPDATE pty_party_role SET valid_to_date = ? WHERE party_id = ? AND role_type_code = 'LD_MUA_MOI'").run(homNay, p); // valid_from hôm nay ⇒ đóng hôm nay
  const r = await w.call("POST", "/api/orders", { as: A, body: than({ newBooker: { fullName: "Chị Hai", phone } }) });
  assert.equal(r.status, 201, r.text);
  assert.equal(don(w, r.json.order.id).b, p, "dùng lại hồ sơ");
  const dong = w.q("SELECT valid_to_date AS t FROM pty_party_role WHERE party_id = ? AND role_type_code = 'LD_MUA_MOI'", p);
  assert.equal(dong.length, 1, "không chèn dòng thứ hai");
  assert.equal(dong[0].t, null, "dòng cũ được mở lại");
  assert.equal(Number(w.q("SELECT count(*) AS c FROM audit_log WHERE action = 'party_partner_type_added_on_order' AND target_id = ?", p)[0].c), 1, "nhật ký gắn lại");
});
