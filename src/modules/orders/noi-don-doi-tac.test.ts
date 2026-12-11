// ADR-0221 — kế hoạch 2026-11-21, lượt 1: «Đối tác không nhập nơi đón»; ADR-0258 (chủ duyệt 11/12/2026) đổi (A) và (B). Ba phần:
//  (A) lập / lưu nháp: người gọi giữ quyền Đối tác VÀ công tắc bật ⇒ lượt (chiều đi, chiều về) không nơi đón được máy chủ ghi chữ tạm; mọi trường hợp khác 400 như trước;
//  (B) ADR-0258 Đ2: chữ tạm KHÔNG chặn xác nhận ở cửa nào (`/status`, Còn vé, Gửi đơn tự xác nhận khi không có lý do khác) — thay cổng 409 `pickup_place_required` của ADR-0221 Đ3;
//  (C) Còn vé nhận `noiDon[]` (không bắt buộc), ghi nơi đón thật trong CÙNG lô xác nhận, ghi kép `order_service.pickup_place` cho lượt chiều đi đầu, có nhật ký; chữ tạm bị từ chối.
// Chạy CẢ ứng dụng trên SQLite thật (tests/audit/harness.mjs). Khuôn con-ve-chot-gio.test.ts.
import { test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { A, ADM, B, LAI, LOC, PARTNER, SUP, datCo, inDays, lap, leg, setup, svc } from "../../../tests/audit/xac-nhan-khung.mjs";
import { NOI_DON_CHUA_GHI } from "../../shared/chang-dua-don.ts";

const NGAY = () => inDays(3);
/** Lượt chiều đi KHÔNG nơi đón (form đối tác lúc công tắc bật gửi đúng thế này: nơi đón rỗng, giờ rỗng). */
const khongNoi = (gio: string | null = null) => ({ ...leg(NGAY(), gio), pickupLocationId: null, pickupPlace: "" });
const than = (services: unknown[]) => ({ customerName: "Khách Thử", customerPhone: "0912345678", services });
const bat = async (w: any, b = true) => assert.equal((await w.call("POST", "/api/cai-dat/noi-don-doi-tac", { as: SUP, body: { bat: b } })).status, 200);
const changCua = (w: any, id: string) => w.q("SELECT id, direction, pickup_location_id loc, pickup_place place, pickup_time gio, updated_by ub FROM ord_transfer_leg WHERE order_id = ? AND closed_at IS NULL ORDER BY direction, id", id).map((r: any) => ({ ...r }));
const cotCu = (w: any, id: string) => w.q("SELECT pickup_place p FROM order_service WHERE order_id = ? ORDER BY sort_order", id).map((r: any) => r.p);
const trangThai = (w: any, id: string) => w.q("SELECT status s FROM orders WHERE id = ?", id)[0].s;
const soNhatKy = (w: any, id: string) => w.q("SELECT count(*) n FROM audit_log WHERE order_id = ?", id)[0].n;
const hoSo = (w: any, id: string) => JSON.stringify({ c: changCua(w, id), s: cotCu(w, id), t: trangThai(w, id), n: soNhatKy(w, id), yc: w.q("SELECT id, decided_at FROM ord_confirm_request WHERE order_id = ?", id).map((r: any) => ({ ...r })) });
function qd(w: any, id: string, as: string, extra: Record<string, unknown> = {}) {
  const moc = w.q("SELECT updated_at u FROM orders WHERE id = ?", id)[0];
  const y = w.q("SELECT id FROM ord_confirm_request WHERE order_id = ? AND decided_at IS NULL", id)[0];
  return w.call("POST", `/api/orders/${id}/quyet-dinh`, { as, body: { yeuCauId: y?.id, updatedAt: moc.u, ketQua: "CON_VE", ...extra } });
}
/** Công tắc bật, Đối tác lập đơn một lượt không nơi đón (không giờ), Gửi đơn ⇒ đơn chờ văn phòng. */
async function donCho(w: any, dichVu: unknown[] = [svc("ZB1", NGAY(), [khongNoi()])]) {
  await bat(w);
  const o = await lap(w, PARTNER, dichVu);
  const g = await w.call("POST", `/api/orders/${o.id}/gui-don`, { as: PARTNER, body: {} });
  assert.equal(g.status, 201, g.text);
  assert.equal(g.json.nhanh, "A");
  return { id: o.id as string, o, legId: o.services[0].legs[0].id as string };
}

// ---- (A) lập / lưu nháp ----
test("(A1) công tắc TẮT (mặc định): Đối tác gửi lượt không nơi đón ⇒ 400 «cần nơi đón», không tạo đơn", async () => {
  const w = setup();
  const r = await w.call("POST", "/api/orders", { as: PARTNER, body: than([svc("ZB1", NGAY(), [khongNoi()])]) });
  assert.equal(r.status, 400, r.text);
  assert.match(r.json.error.message, /cần nơi đón/);
  assert.equal(w.q("SELECT count(*) n FROM orders")[0].n, 0);
});

test("(A2) công tắc BẬT: Đối tác và tài khoản lai lập được; lượt mang chữ tạm, cột cũ order_service.pickup_place NULL; Bán hàng, Toàn quyền vẫn 400", async () => {
  const w = setup();
  await bat(w);
  for (const ai of [PARTNER, LAI]) {
    const r = await w.call("POST", "/api/orders", { as: ai, body: than([svc("ZB1", NGAY(), [khongNoi()])]) });
    assert.equal(r.status, 201, `${ai}: ${r.text}`);
    const c = changCua(w, r.json.order.id);
    assert.equal(c.length, 1);
    assert.deepEqual([c[0].loc, c[0].place], [null, NOI_DON_CHUA_GHI]);
    assert.deepEqual(cotCu(w, r.json.order.id), [null], "cột cũ không mang chữ tạm");
  }
  for (const ai of [A, SUP]) {
    const r = await w.call("POST", "/api/orders", { as: ai, body: than([svc("ZB1", NGAY(), [khongNoi()])]) });
    assert.equal(r.status, 400, `${ai}: ${r.text}`);
    assert.match(r.json.error.message, /cần nơi đón/);
  }
});

test("(A3) ADR-0258 Đ4 — công tắc BẬT: CẢ chiều đi lẫn chiều về không nơi đón đều được ghi chữ tạm (dịch vụ «Hai chiều»); Bán hàng gửi chiều về không nơi đón vẫn 400; lượt có nơi thật giữ nguyên", async () => {
  const w = setup();
  await bat(w);
  const ve = { ...khongNoi("16:00"), direction: "RETURN" };
  const r = await w.call("POST", "/api/orders", { as: PARTNER, body: than([svc("ZB1", NGAY(), [khongNoi(), ve])]) });
  assert.equal(r.status, 201, r.text);
  const c = changCua(w, r.json.order.id);
  assert.deepEqual(c.map((x: any) => [x.direction, x.loc, x.place]), [["OUT", null, NOI_DON_CHUA_GHI], ["RETURN", null, NOI_DON_CHUA_GHI]]);
  assert.deepEqual(cotCu(w, r.json.order.id), [null], "cột cũ không mang chữ tạm");
  const banHang = await w.call("POST", "/api/orders", { as: A, body: than([svc("ZB1", NGAY(), [leg(NGAY(), null), ve])]) });
  assert.equal(banHang.status, 400, banHang.text);
  assert.match(banHang.json.error.message, /cần nơi đón/);
  const o = await lap(w, PARTNER, [svc("ZB1", NGAY(), [leg(NGAY(), null)])]);
  assert.equal(changCua(w, o.id)[0].place, "Khách sạn Dò Tìm");
});

test("(A4) lưu nháp (PUT): BẬT ⇒ Đối tác lưu lại lượt với nơi đón rỗng được (chữ tạm); TẮT ⇒ 400, nháp giữ nguyên", async () => {
  const w = setup();
  const o = await lap(w, PARTNER, [svc("ZB1", NGAY(), [leg(NGAY(), null)])]);
  const sua = (upd: string) => w.call("PUT", `/api/orders/${o.id}`, { as: PARTNER, body: { ...than([{ ...svc("ZB1", NGAY(), [{ ...khongNoi(), id: o.services[0].legs[0].id }]), id: o.services[0].id }]), expectedUpdatedAt: upd } });
  const tat = await sua(o.updatedAt);
  assert.equal(tat.status, 400, tat.text);
  assert.match(tat.json.error.message, /cần nơi đón/);
  assert.equal(changCua(w, o.id)[0].place, "Khách sạn Dò Tìm");
  await bat(w);
  const r = await sua(o.updatedAt);
  assert.equal(r.status, 200, r.text);
  assert.deepEqual([changCua(w, o.id)[0].loc, changCua(w, o.id)[0].place], [null, NOI_DON_CHUA_GHI]);
  assert.deepEqual(cotCu(w, o.id), [null]);
});

// ---- (B) ADR-0258 Đ2: chữ tạm KHÔNG chặn xác nhận ở cửa nào (thay ADR-0221 Đ3) ----
test("(B1) Còn vé KHÔNG kèm noiDon ⇒ 200 confirmed; lượt giữ chữ tạm (vai nội bộ điền sau), giờ văn phòng ghi vẫn vào; noiDon rỗng cũng vậy", async () => {
  for (const them of [{}, { noiDon: [] }]) {
    const w = setup();
    const { id, legId } = await donCho(w);
    const r = await qd(w, id, B, { gioDon: [{ legId, pickupTime: "09:00" }], ...them });
    assert.equal(r.status, 200, `${JSON.stringify(them)}: ${r.text}`);
    assert.deepEqual(r.json, { ketQua: "CON_VE", trangThai: "confirmed" });
    const c = changCua(w, id)[0];
    assert.deepEqual([c.loc, c.place, c.gio], [null, NOI_DON_CHUA_GHI, "09:00"]);
    assert.deepEqual(cotCu(w, id), [null], "cột cũ không mang chữ tạm");
    assert.doesNotMatch(w.q("SELECT detail FROM audit_log WHERE order_id = ? AND action = 'confirmed'", id)[0].detail, /ghi nơi đón/);
  }
});

test("(B1b) ADR-0258 Đ3: sau xác nhận, Quản trị điền nơi đón bằng «Sửa đưa đón» ⇒ 200, lượt có nơi thật; nhật ký ghi «nơi đón Chưa có nơi đón → …», KHÔNG lộ chữ tạm; Đối tác không tự sửa được (403)", async () => {
  const w = setup();
  const { id, legId } = await donCho(w);
  assert.equal((await qd(w, id, B, { gioDon: [{ legId, pickupTime: "09:00" }] })).status, 200);
  const leg = (await w.call("GET", `/api/orders/${id}`, { as: ADM })).json.order.services[0].legs[0];
  const than = { expectedUpdatedAt: leg.updatedAt, leg: { direction: "OUT", pickupDate: NGAY(), pickupTime: "09:00", pickupLocationId: null, pickupPlace: "Khách sạn Điền Sau", dropoffLocationId: leg.dropoffLocationId, dropoffPlace: leg.dropoffLocationId ? "" : (leg.dropoffPlace ?? "") } };
  assert.equal((await w.call("PUT", `/api/orders/${id}/legs/${legId}`, { as: PARTNER, body: than })).status, 403, "Đối tác không có ô sửa đưa đón sau xác nhận");
  const r = await w.call("PUT", `/api/orders/${id}/legs/${legId}`, { as: ADM, body: than });
  assert.equal(r.status, 200, r.text);
  assert.equal(changCua(w, id)[0].place, "Khách sạn Điền Sau");
  const nk = w.q("SELECT detail FROM audit_log WHERE order_id = ? AND detail LIKE '%nơi đón%'", id).map((x: any) => x.detail as string);
  assert.ok(nk.some((d) => d.includes("nơi đón Chưa có nơi đón → Khách sạn Điền Sau")), JSON.stringify(nk));
  assert.ok(!nk.some((d) => d.includes(NOI_DON_CHUA_GHI)), `nhật ký lộ chữ tạm: ${JSON.stringify(nk)}`);
});

test("(B2) công tắc bị TẮT sau lúc đối tác gửi ⇒ Còn vé không nơi đón vẫn 200 (xác nhận không đọc công tắc)", async () => {
  const w = setup();
  const { id, legId } = await donCho(w);
  await bat(w, false);
  const r = await qd(w, id, B, { gioDon: [{ legId, pickupTime: "09:00" }] });
  assert.equal(r.status, 200, r.text);
  assert.equal(trangThai(w, id), "confirmed");
  assert.equal(changCua(w, id)[0].place, NOI_DON_CHUA_GHI);
});

test("(B3) /status: đơn còn lượt mang chữ tạm (dữ liệu cũ, hay gõ thẳng chữ tạm) ⇒ xác nhận được (200), lượt giữ nguyên — Điều phối xe giữ lượt đó", async () => {
  const w = setup();
  const o = await lap(w, A, [svc("ZB1", NGAY(), [{ ...leg(NGAY(), "09:00"), pickupPlace: NOI_DON_CHUA_GHI }])]);
  const r = await w.call("POST", `/api/orders/${o.id}/status`, { as: A, body: { status: "confirmed" } });
  assert.equal(r.status, 200, r.text);
  assert.equal(trangThai(w, o.id), "confirmed");
  assert.equal(changCua(w, o.id)[0].place, NOI_DON_CHUA_GHI);
});

test("(B4) Gửi đơn, dịch vụ không cần kiểm vé: lượt mang chữ tạm KHÔNG còn đẩy đơn sang văn phòng — có giờ ⇒ nhánh B; chưa giờ + «Đơn đối tác không cần giờ đón» bật ⇒ nhánh B; lượt giữ chữ tạm", async () => {
  for (const ca of [{ gio: "09:00", khongCanGio: false }, { gio: null, khongCanGio: true }]) {
    const w = setup();
    await bat(w);
    if (ca.khongCanGio) assert.equal((await w.call("POST", "/api/cai-dat/khong-can-gio-don", { as: SUP, body: { bat: true } })).status, 200);
    const o = await lap(w, PARTNER, [svc("ZB1", NGAY(), [khongNoi(ca.gio)])]);
    const g = await w.call("POST", `/api/orders/${o.id}/gui-don`, { as: PARTNER, body: {} });
    assert.equal(g.status, 200, `${JSON.stringify(ca)}: ${g.text}`);
    assert.equal(g.json.nhanh, "B", JSON.stringify(ca));
    assert.equal(trangThai(w, o.id), "confirmed");
    assert.equal(w.q("SELECT count(*) n FROM ord_confirm_request WHERE order_id = ?", o.id)[0].n, 0, "không mở yêu cầu xác nhận");
    assert.deepEqual(changCua(w, o.id).map((x: any) => [x.loc, x.place]), [[null, NOI_DON_CHUA_GHI]]);
  }
});

test("(B4b) Gửi đơn: dịch vụ CẦN kiểm vé vẫn sang văn phòng (nhánh A) như mọi đơn — chữ tạm không thêm cũng không bớt lý do", async () => {
  const w = setup();
  datCo(w, "SERVICE", "ZA1", true);
  const { id } = await donCho(w, [svc("ZA1", NGAY(), [khongNoi("09:00")])]);
  assert.equal(trangThai(w, id), "draft");
  assert.equal(w.q("SELECT count(*) n FROM ord_confirm_request WHERE order_id = ? AND decided_at IS NULL", id)[0].n, 1);
});

test("(B5) Hết vé / Huỷ trên đơn còn chữ tạm KHÔNG cần nơi đón ⇒ 200", async () => {
  const w = setup();
  const { id } = await donCho(w);
  const r = await qd(w, id, B, { ketQua: "HET_VE" });
  assert.equal(r.status, 200, r.text);
  assert.equal(trangThai(w, id), "cancelled");
});

test("(B6) GHIM: đơn không có chữ tạm đi như trước — Còn vé không noiDon ⇒ 200", async () => {
  const w = setup();
  datCo(w, "SERVICE", "ZA1", true);
  const o = await lap(w, A, [svc("ZA1", NGAY(), [leg(NGAY(), "09:00")])]);
  assert.equal((await w.call("POST", `/api/orders/${o.id}/gui-xac-nhan`, { as: A, body: {} })).status, 201);
  const r = await qd(w, o.id, B);
  assert.equal(r.status, 200, r.text);
  assert.equal(changCua(w, o.id)[0].place, "Khách sạn Dò Tìm");
});

// ---- (C) Còn vé ghi nơi đón ----
test("(C1) noiDon chữ tự do ⇒ 200 confirmed; lượt có nơi thật, người sửa = người xét; cột cũ order_service.pickup_place khớp; nhật ký confirmed nêu «nơi đón»", async () => {
  const w = setup();
  const { id, legId } = await donCho(w);
  const r = await qd(w, id, B, { gioDon: [{ legId, pickupTime: "09:00" }], noiDon: [{ legId, pickupPlace: "  Khách sạn Sao Mai " }] });
  assert.equal(r.status, 200, r.text);
  assert.deepEqual(r.json, { ketQua: "CON_VE", trangThai: "confirmed" });
  const c = changCua(w, id)[0];
  assert.deepEqual([c.loc, c.place, c.gio, c.ub], [null, "Khách sạn Sao Mai", "09:00", B]);
  assert.deepEqual(cotCu(w, id), ["Khách sạn Sao Mai"]);
  const nk = w.q("SELECT detail FROM audit_log WHERE order_id = ? AND action = 'confirmed'", id);
  assert.equal(nk.length, 1);
  assert.match(nk[0].detail, /ghi nơi đón/);
});

test("(C2) noiDon điểm danh mục ⇒ lượt giữ id điểm, chữ NULL; cột cũ = tên điểm", async () => {
  const w = setup();
  const { id, legId } = await donCho(w);
  const r = await qd(w, id, B, { gioDon: [{ legId, pickupTime: "09:00" }], noiDon: [{ legId, pickupLocationId: LOC }] });
  assert.equal(r.status, 200, r.text);
  const c = changCua(w, id)[0];
  assert.deepEqual([c.loc, c.place], [LOC, null]);
  const ten = w.q("SELECT name FROM v_loc_location_label WHERE id = ?", LOC)[0].name;
  assert.deepEqual(cotCu(w, id), [ten]);
});

test("(C3) noiDon sai ⇒ 400, không ghi gì: chữ tạm, cả hai, không cái nào, lượt lạ, nhắc hai lần, không phải mảng, điểm không có thật, lượt đã có nơi đón thật", async () => {
  const w = setup();
  const { id, legId } = await donCho(w, [svc("ZB1", NGAY(), [khongNoi()]), svc("ZA1", NGAY(), [leg(NGAY(), "10:00")])]);
  const coNoi = w.q("SELECT id FROM ord_transfer_leg WHERE order_id = ? AND pickup_place = 'Khách sạn Dò Tìm'", id)[0].id;
  const truoc = hoSo(w, id);
  const gio = [{ legId, pickupTime: "09:00" }];
  const ds: unknown[] = [
    [{ legId, pickupPlace: NOI_DON_CHUA_GHI }],
    [{ legId, pickupLocationId: LOC, pickupPlace: "A" }],
    [{ legId }],
    [{ legId, pickupPlace: "" }],
    [{ legId: crypto.randomUUID(), pickupPlace: "A" }],
    [{ legId, pickupPlace: "A" }, { legId, pickupPlace: "B" }],
    "sai",
    [{ legId, pickupLocationId: crypto.randomUUID() }],
    [{ legId, pickupPlace: "A" }, { legId: coNoi, pickupPlace: "Đổi nơi của lượt đã có" }],
  ];
  for (const noiDon of ds) {
    const r = await qd(w, id, B, { gioDon: gio, noiDon });
    assert.equal(r.status, 400, `${JSON.stringify(noiDon)}: ${r.text}`);
    assert.equal(hoSo(w, id), truoc, JSON.stringify(noiDon));
  }
});

test("(C4) hai dịch vụ cùng thiếu: điền MỘT ⇒ 200; lượt được điền có nơi thật, lượt kia giữ chữ tạm (ADR-0258 Đ2: ô không bắt buộc)", async () => {
  const w = setup();
  const { id, o } = await donCho(w, [svc("ZB1", NGAY(), [khongNoi()]), svc("ZA1", NGAY(), [khongNoi()])]);
  const [l1, l2] = [o.services[0].legs[0].id, o.services[1].legs[0].id];
  const gio = [{ legId: l1, pickupTime: "09:00" }, { legId: l2, pickupTime: "09:30" }];
  const r = await qd(w, id, B, { gioDon: gio, noiDon: [{ legId: l1, pickupPlace: "Khách sạn Một" }] });
  assert.equal(r.status, 200, r.text);
  assert.equal(trangThai(w, id), "confirmed");
  const theoId = new Map(changCua(w, id).map((x: any) => [x.id, x.place]));
  assert.deepEqual([theoId.get(l1), theoId.get(l2)], ["Khách sạn Một", NOI_DON_CHUA_GHI]);
  assert.deepEqual(cotCu(w, id), ["Khách sạn Một", null]);
});

test("(C5) lô THUA (đơn vừa đổi mốc) ⇒ không ghi nơi đón: lượt vẫn mang chữ tạm", async () => {
  const w = setup();
  const { id, legId } = await donCho(w);
  const y = w.q("SELECT id FROM ord_confirm_request WHERE order_id = ? AND decided_at IS NULL", id)[0];
  const r = await w.call("POST", `/api/orders/${id}/quyet-dinh`, { as: B, body: { yeuCauId: y.id, updatedAt: "2000-01-01T00:00:00.000Z", ketQua: "CON_VE", gioDon: [{ legId, pickupTime: "09:00" }], noiDon: [{ legId, pickupPlace: "Khách sạn Sao Mai" }] } });
  assert.equal(r.status, 409, r.text);
  assert.equal(changCua(w, id)[0].place, NOI_DON_CHUA_GHI);
});
