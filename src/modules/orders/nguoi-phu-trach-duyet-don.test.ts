// ADR-0276 (chủ duyệt 18/12/2026) — mặc định đơn phải được người phụ trách duyệt (Đ1), người được tự quyết bấm một lần và thành người phụ trách (Đ2), thẻ Trang chủ nhận đơn ngay (Đ3).
// Chạy CẢ ứng dụng trên SQLite thật (tests/audit/harness.mjs). Khung `setup({ kiemVeMacDinh: true })`: hai dịch vụ mẫu KHÔNG có dòng cờ nào — đúng đường mặc định mới. Ngày đi cách ≥ 3 ngày,
// không dựng lượt dưới hạn chốt trừ ca ghi rõ. Luật thuần: src/shared/xac-nhan-don.test.ts, src/shared/ban-hang-phu-trach.test.ts.
import { test } from "node:test";
import assert from "node:assert/strict";
import { orderActions } from "../../shared/order-view.ts";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { A, ADM, B, INTERN, LAI, PARTNER, SUP, datCo, inDays, lap, leg, setup, svc, vnSau } from "../../../tests/audit/xac-nhan-khung.mjs";

const macDinh = () => setup({ kiemVeMacDinh: true });
const pty = (id: string) => `pty-${id}`;
const goi = (w: any, id: string, as: string, duong: string, body: unknown = {}) => w.call("POST", `/api/orders/${id}/${duong}`, { as, body });
const xacNhanThang = (w: any, id: string, as: string) => goi(w, id, as, "status", { status: "confirmed" });
const trangThai = (w: any, id: string) => w.q("SELECT status FROM orders WHERE id = ?", id)[0].status as string;
const chuO = (w: any, id: string) => w.q("SELECT party_id p FROM dsp_sales_owner WHERE order_id = ? AND valid_to_at IS NULL", id).map((r: any) => r.p) as string[];
const yeuCauMo = (w: any, id: string) => w.q("SELECT id FROM ord_confirm_request WHERE order_id = ? AND decided_at IS NULL", id).map((r: any) => r.id) as string[];
const loiMoi = (w: any, id: string) => w.q("SELECT invitee_party_id p, outcome o FROM dsp_sales_invite WHERE order_id = ? ORDER BY recorded_at, rowid", id).map((r: any) => [r.p, r.o]);
const nhatKy = (w: any, id: string, action: string) => w.q("SELECT staff_id FROM audit_log WHERE order_id = ? AND action = ?", id, action).length as number;
const quyet = (w: any, id: string, as: string, ketQua: string) =>
  goi(w, id, as, "quyet-dinh", { ketQua, yeuCauId: yeuCauMo(w, id)[0], updatedAt: w.q("SELECT updated_at u FROM orders WHERE id = ?", id)[0].u });
const choXacNhan = async (w: any, as: string) => ((await w.call("GET", "/api/orders/cho-xac-nhan", { as })).json.don as any[]).map((d) => d.orderId);
const theChuaCo = async (w: any, as: string) => ((await w.call("GET", "/api/orders/chua-co-ban-hang", { as })).json.don as any[]).map((d) => d.orderId);
const tatTuXacNhan = async (w: any) => assert.equal((await w.call("POST", "/api/cai-dat/xac-nhan-don", { as: SUP, body: { tuXacNhanNoiBo: false } })).status, 200);
const khoiXacNhan = async (w: any, id: string, as: string) => (await w.call("GET", `/api/orders/${id}`, { as })).json.xacNhan;
/** Bộ nút trang đơn mà giao diện dựng từ khối `xacNhan` của máy chủ (cùng hàm `orderActions` với web/order.ts) — người lập, không giữ quyền Đối tác. */
const nutCuaNguoiLap = (xn: any) => orderActions("draft", true, false, { canXacNhan: xn.canXacNhan, dangCho: xn.yeuCau !== null, quyetDinhDuoc: xn.quyetDinhDuoc, giuDoiTacLap: false });

test("Đ1: Đối tác «Gửi đơn» dịch vụ không có dòng cờ → nhánh A, đơn vẫn nháp, chưa có người phụ trách; người giữ ô xét duyệt thấy NGAY ở «Đơn chờ xác nhận» và ở thẻ «Đơn chưa có người phụ trách»", async () => {
  const w = macDinh();
  const o = await lap(w, PARTNER, [svc("ZB1", inDays(3))]);
  const r = await goi(w, o.id, PARTNER, "gui-don");
  assert.equal(r.status, 201, r.text);
  assert.equal(r.json.nhanh, "A");
  assert.equal(r.json.thongBao, "Đơn của bạn đã được gửi và chờ xác nhận");
  assert.deepEqual(r.json.yeuCau.vi, ["DICH_VU"], "mặc định mới dùng lại mã lý do DICH_VU — không thêm mã");
  assert.equal(trangThai(w, o.id), "draft");
  assert.equal(yeuCauMo(w, o.id).length, 1);
  assert.deepEqual(chuO(w, o.id), []);
  assert.equal(nhatKy(w, o.id, "confirmed"), 0);
  for (const as of [A, B, ADM, SUP]) {
    assert.ok((await choXacNhan(w, as)).includes(o.id), `${as}: đơn ở danh sách chờ xác nhận`);
    assert.ok((await theChuaCo(w, as)).includes(o.id), `${as}: đơn ở thẻ chưa có người phụ trách ngay, không chờ 15 phút`);
  }
  assert.ok((await theChuaCo(w, PARTNER)).includes(o.id), "người lập cũng thấy đơn mình ở thẻ");
});

test("Đ1: Bán hàng bấm «Còn vé» → đơn đã xác nhận, người bấm là người phụ trách; đơn rời cả hai danh sách", async () => {
  const w = macDinh();
  const o = await lap(w, PARTNER, [svc("ZB1", inDays(3))]);
  assert.equal((await goi(w, o.id, PARTNER, "gui-don")).status, 201);
  const r = await quyet(w, o.id, B, "CON_VE");
  assert.equal(r.status, 200, r.text);
  assert.equal(trangThai(w, o.id), "confirmed");
  assert.deepEqual(chuO(w, o.id), [pty(B)]);
  for (const as of [A, B, ADM]) {
    assert.ok(!(await choXacNhan(w, as)).includes(o.id), `${as}: rời danh sách chờ`);
    assert.ok(!(await theChuaCo(w, as)).includes(o.id), `${as}: rời thẻ chưa có người phụ trách`);
  }
});

test("Đ1 đường miễn: dịch vụ có dòng «không cần» ghi rõ → Đối tác gửi là xác nhận ngay (nhánh B), và đơn vào thẻ «Đơn chưa có người phụ trách» ngay", async () => {
  const w = macDinh();
  datCo(w, "SERVICE", "ZB1", false);
  const o = await lap(w, PARTNER, [svc("ZB1", inDays(3))]);
  const r = await goi(w, o.id, PARTNER, "gui-don");
  assert.equal(r.status, 200, r.text);
  assert.equal(r.json.nhanh, "B");
  assert.equal(trangThai(w, o.id), "confirmed");
  assert.deepEqual(chuO(w, o.id), [], "Đối tác không thành người phụ trách");
  assert.deepEqual(yeuCauMo(w, o.id), []);
  for (const as of [B, ADM, SUP]) assert.ok((await theChuaCo(w, as)).includes(o.id), `${as}: thấy đơn ở thẻ ngay`);
  // Đơn trộn một dịch vụ được miễn + một dịch vụ theo mặc định ⇒ cả đơn phải chờ duyệt.
  const tron = await lap(w, PARTNER, [svc("ZB1", inDays(3)), svc("ZA1", inDays(3))]);
  const rt = await goi(w, tron.id, PARTNER, "gui-don");
  assert.deepEqual([rt.status, rt.json.nhanh], [201, "A"], rt.text);
});

test("Đ2: Bán hàng tự lập đơn, không mời ai, bấm «Xác nhận» → 200 một lần, người bấm là người phụ trách, không mở yêu cầu (không ai nhận tin «chờ xác nhận»)", async () => {
  const w = macDinh();
  const o = await lap(w, A, [svc("ZB1", inDays(3))]);
  const xn = await khoiXacNhan(w, o.id, A);
  assert.equal(xn.canXacNhan, false, "khối xác nhận: người được tự quyết không phải gửi chờ");
  assert.deepEqual([nutCuaNguoiLap(xn).confirm, nutCuaNguoiLap(xn).send], [true, false], "trang đơn hiện «Xác nhận», không phải «Gửi kiểm vé»");
  const r = await xacNhanThang(w, o.id, A);
  assert.equal(r.status, 200, r.text);
  assert.equal(trangThai(w, o.id), "confirmed");
  assert.deepEqual(chuO(w, o.id), [pty(A)]);
  assert.equal(w.q("SELECT count(*) n FROM ord_confirm_request WHERE order_id = ?", o.id)[0].n, 0);
  assert.equal(nhatKy(w, o.id, "order_confirm_requested"), 0);
  assert.deepEqual(loiMoi(w, o.id), [], "không lời mời nào");
  assert.ok(!(await theChuaCo(w, B)).includes(o.id), "đơn đã có người phụ trách không vào thẻ");
  // Quản trị, Quản trị hệ thống cũng vậy (cùng giữ ô xét duyệt, có hồ sơ).
  for (const as of [ADM, SUP]) {
    const d = await lap(w, as, [svc("ZB1", inDays(3))]);
    assert.equal((await xacNhanThang(w, d.id, as)).status, 200, as);
    assert.deepEqual(chuO(w, d.id), [pty(as)], as);
  }
});

test("Đ2: công tắc tự xác nhận nội bộ Tắt → Bán hàng bấm «Xác nhận» nhận 409 đòi gửi chờ; trang đơn hiện «Gửi kiểm vé»; gửi được và người KHÁC duyệt", async () => {
  const w = macDinh();
  await tatTuXacNhan(w);
  const o = await lap(w, A, [svc("ZB1", inDays(3))]);
  const xn = await khoiXacNhan(w, o.id, A);
  assert.equal(xn.canXacNhan, true);
  assert.deepEqual([nutCuaNguoiLap(xn).confirm, nutCuaNguoiLap(xn).send], [false, true]);
  const r = await xacNhanThang(w, o.id, A);
  assert.equal(r.status, 409, r.text);
  assert.equal(r.json.error.code, "confirm_request_required");
  assert.equal(trangThai(w, o.id), "draft");
  assert.deepEqual(chuO(w, o.id), []);
  assert.equal((await goi(w, o.id, A, "gui-xac-nhan")).status, 201);
  assert.equal((await quyet(w, o.id, A, "CON_VE")).status, 403, "công tắc Tắt: người lập không tự duyệt");
  assert.equal((await quyet(w, o.id, B, "CON_VE")).status, 200);
  assert.deepEqual(chuO(w, o.id), [pty(B)]);
});

test("Đ1: Thực tập lập đơn rồi bấm «Xác nhận» → 409 confirm_request_required với câu hướng dẫn «Gửi kiểm vé»; Thực tập gửi kiểm vé được", async () => {
  const w = macDinh();
  const o = await lap(w, INTERN, [svc("ZB1", inDays(3))]);
  const xn = await khoiXacNhan(w, o.id, INTERN);
  assert.equal(xn.canXacNhan, true, "Thực tập không được tự quyết");
  const r = await xacNhanThang(w, o.id, INTERN);
  assert.equal(r.status, 409, r.text);
  assert.equal(r.json.error.code, "confirm_request_required");
  assert.match(r.json.error.message, /Gửi kiểm vé/);
  assert.equal(trangThai(w, o.id), "draft");
  assert.equal((await goi(w, o.id, INTERN, "gui-xac-nhan")).status, 201);
  assert.ok((await choXacNhan(w, B)).includes(o.id));
  // Dịch vụ được miễn ghi rõ: Thực tập vẫn tự xác nhận như trước, nhưng KHÔNG thành người phụ trách (không giữ ô xét duyệt).
  datCo(w, "SERVICE", "ZA1", false);
  const mien = await lap(w, INTERN, [svc("ZA1", inDays(3))]);
  assert.equal((await xacNhanThang(w, mien.id, INTERN)).status, 200);
  assert.deepEqual(chuO(w, mien.id), []);
});

test("Đ2: đơn có dịch vụ ghi rõ «cần», hoặc có lượt đón dưới hạn chốt chưa đặt gấp, đi đường cũ — người được tự quyết vẫn 409 ở «Xác nhận»", async () => {
  const w = macDinh();
  datCo(w, "SERVICE", "ZA1", true);
  const ghiRo = await lap(w, A, [svc("ZA1", inDays(3))]);
  assert.equal((await khoiXacNhan(w, ghiRo.id, A)).canXacNhan, true);
  const r1 = await xacNhanThang(w, ghiRo.id, A);
  assert.deepEqual([r1.status, r1.json.error?.code], [409, "confirm_request_required"], r1.text);
  const tron = await lap(w, A, [svc("ZB1", inDays(3)), svc("ZA1", inDays(3))]);
  const r2 = await xacNhanThang(w, tron.id, A);
  assert.deepEqual([r2.status, r2.json.error?.code], [409, "confirm_request_required"], "mặc định + ghi rõ «cần» ⇒ không còn là chỉ mặc định");
  const gio = vnSau(60);
  const duoiMoc = await lap(w, A, [svc("ZB1", gio.date, [leg(gio.date, gio.time)])]);
  const r3 = await xacNhanThang(w, duoiMoc.id, A);
  assert.deepEqual([r3.status, r3.json.error?.code], [409, "confirm_request_required"], "mặc định + lượt dưới hạn chốt chưa đặt gấp");
  const g = await goi(w, duoiMoc.id, A, "gui-xac-nhan");
  assert.equal(g.status, 201, g.text);
  assert.deepEqual(g.json.yeuCau.vi, ["DICH_VU", "DAT_GAP"]);
  for (const id of [ghiRo.id, tron.id]) assert.deepEqual(chuO(w, id), []);
});

test("Đ2, Đ3: đơn có mời X → vào thẻ ngay; lời mời mở, người bấm KHÔNG thành người phụ trách; trong thời gian ưu tiên Bán hàng khác không nhận, không duyệt được", async () => {
  const w = macDinh();
  const o = await lap(w, A, [svc("ZB1", inDays(3))], { banHangMoiStaffId: B });
  assert.equal((await xacNhanThang(w, o.id, A)).status, 200);
  assert.deepEqual(chuO(w, o.id), [], "đã mời đồng nghiệp ⇒ như trước: chưa ai phụ trách");
  assert.deepEqual(loiMoi(w, o.id), [[pty(B), null]]);
  for (const as of [A, B, ADM, SUP]) assert.ok((await theChuaCo(w, as)).includes(o.id), `${as}: thẻ có đơn ngay dù đang có người được mời`);
  const khac = await goi(w, o.id, A, "ban-hang/nhan");
  assert.deepEqual([khac.status, khac.json.error?.code], [409, "dang_cho_nguoi_khac"], "trong ưu tiên của X, Bán hàng khác (kể cả người lập) chưa nhận được");
  assert.equal((await goi(w, o.id, ADM, "ban-hang/nhan")).status, 200, "Quản trị nhận thay trong ưu tiên được (ADR-0142 Đ5)");
  // Đơn CHỜ DUYỆT có mời X: trong ưu tiên chỉ X (và Quản trị, Quản trị hệ thống) duyệt được.
  const c = await lap(w, PARTNER, [svc("ZB1", inDays(3))], { banHangMoiStaffId: B });
  assert.equal((await goi(w, c.id, PARTNER, "gui-don")).status, 201);
  assert.ok((await theChuaCo(w, A)).includes(c.id), "đơn chờ có mời X cũng vào thẻ ngay");
  const a = await quyet(w, c.id, A, "CON_VE");
  assert.deepEqual([a.status, a.json.error?.code], [409, "dang_cho_nguoi_khac"], a.text);
  assert.equal((await quyet(w, c.id, B, "CON_VE")).status, 200);
  assert.deepEqual(chuO(w, c.id), [pty(B)]);
});

test("Đ2: Quản trị hệ thống không giữ quyền Đối tác dùng «Gửi đơn» với đơn mình lập → tự quyết như nút «Xác nhận» (nhánh B) và thành người phụ trách; tài khoản lai thì phải chờ", async () => {
  const w = macDinh();
  const o = await lap(w, SUP, [svc("ZB1", inDays(3))]);
  const r = await goi(w, o.id, SUP, "gui-don");
  assert.deepEqual([r.status, r.json.nhanh], [200, "B"], r.text);
  assert.equal(trangThai(w, o.id), "confirmed");
  assert.deepEqual(chuO(w, o.id), [pty(SUP)]);
  // Công tắc Tắt ⇒ Quản trị hệ thống cũng phải gửi chờ.
  await tatTuXacNhan(w);
  const t = await lap(w, SUP, [svc("ZB1", inDays(3))]);
  const rt = await goi(w, t.id, SUP, "gui-don");
  assert.deepEqual([rt.status, rt.json.nhanh], [201, "A"], rt.text);
  assert.deepEqual(chuO(w, t.id), []);
});

test("Đ1 đường miễn, Đ3: Bán hàng xác nhận thẳng đơn CHỈ gồm dịch vụ «không cần» ghi rõ, không mời ai → đơn đã xác nhận, KHÔNG có người phụ trách (như trước ADR-0276), vào thẻ «Đơn chưa có người phụ trách» ngay", async () => {
  // Đ2 «đơn không mời ai thì người bấm thành người phụ trách» chỉ viết cho đơn phải duyệt CHỈ VÌ mặc định mà người được tự quyết bấm một lần. Đường miễn: «vẫn tự xác nhận như hôm nay».
  const w = setup(); // khung mặc định: ZA1, ZB1 khai rõ «không cần»
  const o = await lap(w, A, [svc("ZB1", inDays(3))]);
  assert.equal((await xacNhanThang(w, o.id, A)).status, 200);
  assert.equal(trangThai(w, o.id), "confirmed");
  assert.deepEqual(chuO(w, o.id), [], "đường miễn: người bấm KHÔNG thành người phụ trách");
  assert.deepEqual(loiMoi(w, o.id), []);
  for (const as of [A, B, ADM, SUP]) assert.ok((await theChuaCo(w, as)).includes(o.id), `${as}: đơn miễn vào thẻ chưa có người phụ trách ngay`);
  // Cửa «Gửi đơn» của Quản trị hệ thống (nhánh B) với đơn miễn mình lập: cũng không ai phụ trách.
  const s = await lap(w, SUP, [svc("ZB1", inDays(3))]);
  const rs = await goi(w, s.id, SUP, "gui-don");
  assert.deepEqual([rs.status, rs.json.nhanh], [200, "B"], rs.text);
  assert.deepEqual(chuO(w, s.id), []);
  assert.ok((await theChuaCo(w, B)).includes(s.id));
  // Công tắc tự xác nhận Tắt: đơn miễn vẫn xác nhận thẳng (không thuộc diện phải duyệt), vẫn không ai phụ trách.
  await tatTuXacNhan(w);
  const o2 = await lap(w, A, [svc("ZB1", inDays(3))]);
  assert.equal((await xacNhanThang(w, o2.id, A)).status, 200);
  assert.deepEqual(chuO(w, o2.id), []);
  const p = await lap(w, PARTNER, [svc("ZB1", inDays(3))]);
  assert.equal((await goi(w, p.id, PARTNER, "gui-don")).status, 200);
  assert.deepEqual(chuO(w, p.id), []);
});

test("tài khoản lai (Bán hàng + Đối tác) không được tự quyết: khối xác nhận báo phải chờ", async () => {
  const w = macDinh();
  // Tài khoản lai kiểu cũ không có người hưởng nên không gửi được đơn (ADR-0185) — ở đây chỉ kiểm cờ của khối xác nhận và việc `/status` vẫn đóng với họ.
  const o = await lap(w, LAI, [svc("ZB1", inDays(3))]);
  assert.equal((await khoiXacNhan(w, o.id, LAI)).canXacNhan, true);
  const r = await xacNhanThang(w, o.id, LAI);
  assert.deepEqual([r.status, r.json.error?.code], [409, "partner_submit_required"], r.text);
});

test("Đ2: người bấm CHƯA gắn hồ sơ (dữ liệu cũ) vẫn xác nhận thẳng được nhưng không mở ô người phụ trách — đơn vào thẻ «chưa có người phụ trách»", async () => {
  const w = macDinh();
  const o = await lap(w, A, [svc("ZB1", inDays(3))]);
  w.sqlite.prepare("UPDATE staff SET party_id = NULL WHERE id = ?").run(A); // tài khoản chưa gắn hồ sơ: chỉ còn trong khoảng giữa hai lần triển khai N1
  const r = await xacNhanThang(w, o.id, A);
  assert.equal(r.status, 200, r.text);
  assert.equal(trangThai(w, o.id), "confirmed");
  assert.deepEqual(chuO(w, o.id), [], "không có hồ sơ thì không đứng tên ô người phụ trách được");
  assert.ok((await theChuaCo(w, B)).includes(o.id));
});
