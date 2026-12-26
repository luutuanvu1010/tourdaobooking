// ADR-0271 (Đ1, Đ2) qua route thật (tests/audit/harness.mjs). Mọi giá trị là GIẢ.
// Đ1: đối tác là BÊN ĐẶT xem được đơn đã rời nháp do người khác lập (danh sách, chi tiết, tiền, biên nhận, hành khách), KHÔNG ghi được gì trên đơn; không nhận tên nhân viên, ghi chú thanh toán.
// Đ2: cờ `xemPhieu` do máy chủ tính (danh sách + chi tiết) khớp với route phiếu cho ba nhóm: bên đặt, người quản lý, thành viên trên đơn chính mình lập.
import { test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { world, seedStaff } from "../tests/audit/harness.mjs";
import { laBenDatCuaDon } from "./shared/ben-dat-cua-toi.ts";

const SALES = "11111111-1111-4111-8111-111111111111";
const ACC = "33333333-3333-4333-8333-333333333333";
const SUP = "77777777-7777-4777-8777-777777777777";
const NAM = "66666666-6666-4666-8666-666666666601"; // người quản lý của Sunrise
const TV = "66666666-6666-4666-8666-666666666603"; // thành viên Sunrise
const TV2 = "66666666-6666-4666-8666-666666666605"; // thành viên khác của Sunrise
const A = "66666666-6666-4666-8666-666666666606"; // đối tác cá nhân
const C = "66666666-6666-4666-8666-666666666607"; // đối tác cá nhân khác
const SUNRISE = "dda00000-0000-4000-8000-0000000000a1";
const AT = "2026-10-01T00:00:00.000Z";
const PA = `pty-${A}`;

type W = ReturnType<typeof world>;
const vai = (w: W, party: string): void => {
  w.sqlite.prepare("INSERT INTO pty_party_role (id, party_id, role_type_code, valid_from_date, created_at, updated_at) VALUES (?, ?, 'TRAVEL_AGENCY', '2026-01-01', ?, ?)").run(`r-${party}`, party, AT, AT);
};
const lienKet = (w: W, person: string, loai: "MANAGER_OF" | "MEMBER_OF"): void => {
  w.sqlite.prepare("INSERT INTO pty_party_relationship (id, from_party_id, to_party_id, relationship_type_code, valid_from_date, created_at, updated_at) VALUES (?, ?, ?, ?, '2026-10-01', ?, ?)")
    .run(`lk-${person}`, `pty-${person}`, SUNRISE, loai, AT, AT);
};
const inDays = (n: number) => new Date(Date.now() + 7 * 3600e3 + n * 86400e3).toISOString().slice(0, 10);
const lap = async (w: W, as: string, extra: Record<string, unknown> = {}): Promise<string> => {
  const r = await w.call("POST", "/api/orders", {
    as,
    body: {
      customerName: "Khách Thử", customerPhone: "0912345678", customerNote: "ăn chay", paymentNote: "CHU-NOI-BO-123",
      services: [{ kind: "catalog", pickupChoice: "KHONG_DON", catalogCode: "ZA1", pax: { adult: 2, child: 0, senior: 0, infant: 0 }, catalogPriceSeen: { adult: 500000 }, departDate: inDays(4) }],
      ...extra,
    },
  });
  assert.equal(r.status, 201, r.text);
  return r.json.order.id as string;
};
async function setup() {
  const w = world();
  for (const [id, phone, name, perms] of [
    [SALES, "0900000001", "An Bán Hàng", ["SALES"]], [ACC, "0900000003", "Kế Toán", ["ACCOUNTING"]], [SUP, "0900000007", "Chủ", ["SUPER_ADMIN"]], [NAM, "0900000021", "Nam Quản Lý", ["PARTNER"]],
    [TV, "0900000023", "Tú Thành Viên", ["PARTNER"]], [TV2, "0900000025", "Vy Thành Viên", ["PARTNER"]], [A, "0900000026", "Đối Tác A", ["PARTNER"]], [C, "0900000027", "Đối Tác C", ["PARTNER"]],
  ] as const) seedStaff(w.sqlite, { id, phone, name, perms: [...perms] });
  w.sqlite.exec("INSERT INTO catalog_item (code, name, unit, price_adult, in_sheet, first_seen_at, updated_at) VALUES ('ZA1', 'Tour đảo', 'perPax', 500000, 1, '2026-01-01', '2026-01-01')");
  w.sqlite.prepare("INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES (?, 'ORGANIZATION', 'Khách sạn Sunrise', 1, ?, ?)").run(SUNRISE, AT, AT);
  vai(w, SUNRISE); // hồ sơ cá nhân đã mang loại đối tác từ `seedStaff`
  lienKet(w, NAM, "MANAGER_OF");
  lienKet(w, TV, "MEMBER_OF");
  lienKet(w, TV2, "MEMBER_OF");
  return w;
}
const donXacNhan = async (w: W, benDat: string): Promise<string> => {
  const id = await lap(w, SALES, { bookerPartyId: benDat });
  assert.equal((await w.xacNhanDon(id, SALES)).status, 200);
  return id;
};
const dong = async (w: W, as: string, id: string) => {
  const r = await w.call("GET", "/api/orders?limit=100", { as });
  assert.equal(r.status, 200, r.text);
  return (r.json.orders as Record<string, unknown>[]).find((o) => o.id === id);
};
const ma = async (w: W, as: string, duong: string) => (await w.call("GET", duong, { as })).status;

test("Đ1: đơn nhân viên lập giùm, đã xác nhận ⇒ bên đặt thấy ở danh sách, mở được đơn, tiền, hành khách, biên nhận, phiếu", async () => {
  const w = await setup();
  const id = await donXacNhan(w, PA);
  const d = await dong(w, A, id);
  assert.ok(d, "đơn có trong danh sách của bên đặt");
  assert.equal(d!.xemPhieu, true, "hàng danh sách mang cờ nút");
  const ct = await w.call("GET", `/api/orders/${id}`, { as: A });
  assert.equal(ct.status, 200, ct.text);
  assert.equal(ct.json.xemPhieu, true);
  assert.equal("phieuGiuTen" in ct.json, false, "Đối tác: tên nút theo trạng thái nợ");
  // ADR-0295 Đ-D1 (lượt sửa 27/12/2026): tên nút mở phiếu do máy chủ nói — Kế toán thuần nhận cờ giữ tên «Phiếu công nợ», Bán hàng và Quản trị hệ thống không nhận.
  const co = async (as: string) => { const j = (await w.call("GET", `/api/orders/${id}`, { as })).json; return [j.xemPhieu, j.phieuGiuTen]; };
  assert.deepEqual([await co(ACC), await co(SALES), await co(SUP)], [[true, true], [true, undefined], [true, undefined]]);
  assert.equal(ct.json.canModify, false);
  for (const x of ["payments", "passengers", "receipt", "cong-no-dai-ly"]) assert.equal(await ma(w, A, `/api/orders/${id}/${x}`), 200, x);
  const tien = await w.call("POST", "/api/ledger/balances", { as: A, body: { orderIds: [id] } });
  // ĐỔI CÓ CHỦ ĐÍCH 21/12/2026 (ADR-0279 Đ3 mục 2 (b)): bên đặt mở được phiếu công nợ của đơn ⇒ danh sách nhận SỐ NỢ (`noDoiTac`), không còn số bán lẻ (`balances`).
  assert.deepEqual([Object.keys(tien.json.balances), Object.keys(tien.json.noDoiTac)], [[], [id]]);
  const p = await w.call("GET", `/api/orders/${id}/cong-no-dai-ly`, { as: A });
  assert.equal(p.json.phieu.nop.ghiDuoc, true, "bên đặt tự ghi «Đã chuyển tiền» được");
  assert.equal((await w.call("GET", `/api/orders/${id}/receipt`, { as: A })).json.receipt.mau, "doi_tac", "Đ1 mục 6: mẫu của đối tác");
});

test("Đ1 mục 5: không tên / mã nhân viên lập, không ghi chú thanh toán; ghi chú khách hàng vẫn có; người lập và văn phòng không đổi", async () => {
  const w = await setup();
  const id = await donXacNhan(w, PA);
  for (const x of ["", "/receipt", "/payments", "/cong-no-dai-ly"]) {
    const r = await w.call("GET", `/api/orders/${id}${x}`, { as: A });
    for (const cam of ["An Bán Hàng", SALES, "CHU-NOI-BO-123"]) assert.ok(!r.text.includes(cam), `${x || "chi tiết"} lộ ${cam}`);
  }
  const ct = await w.call("GET", `/api/orders/${id}`, { as: A });
  assert.equal(ct.json.order.customerNote, "ăn chay");
  assert.ok(!JSON.stringify(await dong(w, A, id)).includes("An Bán Hàng"));
  const vp = await w.call("GET", `/api/orders/${id}`, { as: SALES });
  assert.equal(vp.json.order.staffName, "An Bán Hàng");
  assert.equal(vp.json.order.paymentNote, "CHU-NOI-BO-123");
  const cuaA = await lap(w, A);
  assert.equal((await w.call("GET", `/api/orders/${cuaA}`, { as: A })).json.order.paymentNote, "CHU-NOI-BO-123", "đơn chính mình lập giữ nguyên");
});

test("Đ1 mục 5: không dò ra nhân viên lập bằng ô tìm kiếm hay bộ lọc người lập; tìm theo tên khách vẫn ra", async () => {
  const w = await setup();
  const id = await donXacNhan(w, PA);
  const tim = async (qs: string): Promise<string[]> => ((await w.call("GET", `/api/orders?${qs}`, { as: A })).json.orders as { id: string }[]).map((o) => o.id);
  assert.deepEqual(await tim(`q=${encodeURIComponent("Khách Thử")}`), [id]);
  assert.deepEqual(await tim(`q=${encodeURIComponent("An Bán")}`), []);
  assert.deepEqual(await tim(`nguoiLap=${SALES}`), []);
  const cuaA = await lap(w, A);
  assert.deepEqual(await tim(`q=${encodeURIComponent("Đối Tác A")}`), [cuaA], "đơn mình lập vẫn tìm được theo tên mình");
});

test("Đ2: đơn cũ không phải đơn đại lý (dấu 0, nhân viên lập) ⇒ không có phiếu thì cũng không có nút", async () => {
  const w = await setup();
  const id = await lap(w, SALES, { bookerPartyId: PA });
  w.sqlite.prepare("UPDATE orders SET status = 'confirmed', booker_partner_snapshot = 0 WHERE id = ?").run(id);
  assert.equal(await ma(w, A, `/api/orders/${id}/cong-no-dai-ly`), 409);
  assert.equal((await dong(w, A, id))!.xemPhieu, undefined);
  assert.equal((await w.call("GET", `/api/orders/${id}`, { as: A })).json.xemPhieu, undefined);
});

test("laBenDatCuaDon (hàm thuần): chỉ Đối tác, đúng hồ sơ, đơn đã xác nhận hoặc đã huỷ", () => {
  const a = { permissions: ["PARTNER"] as const, partyId: "p" };
  for (const [status, mong] of [["confirmed", true], ["cancelled", true], ["draft", false], ["", false]] as const) assert.equal(laBenDatCuaDon(a, { status, bookerPartyId: "p" }), mong, status);
  assert.equal(laBenDatCuaDon(a, { status: "confirmed", bookerPartyId: "q" }), false);
  assert.equal(laBenDatCuaDon({ permissions: ["PARTNER"], partyId: null }, { status: "confirmed", bookerPartyId: null }), false);
  assert.equal(laBenDatCuaDon({ permissions: ["INTERN"], partyId: "p" }, { status: "confirmed", bookerPartyId: "p" }), false);
});

test("Đ1: cờ chỉ mở ô xem — bên đặt không sửa, huỷ, sửa hành khách, thu tiền, xem vé; đối tác khác không thấy gì", async () => {
  const w = await setup();
  const id = await donXacNhan(w, PA);
  assert.equal((await w.call("POST", `/api/orders/${id}/status`, { as: A, body: { status: "cancelled", lyDo: "KHACH_DOI_Y" } })).status, 403);
  assert.equal((await w.call("POST", `/api/orders/${id}/passengers`, { as: A, body: { expectedUpdatedAt: "x", them: [] } })).status, 403);
  assert.equal((await w.call("POST", `/api/orders/${id}/payments`, { as: A, body: {} })).status, 403);
  assert.equal((await w.call("GET", `/api/ve/don/${id}`, { as: A })).status, 404);
  assert.equal(await dong(w, C, id), undefined);
  for (const x of ["", "/payments", "/receipt", "/passengers", "/cong-no-dai-ly"]) assert.equal(await ma(w, C, `/api/orders/${id}${x}`), 403, x);
  assert.deepEqual((await w.call("POST", "/api/ledger/balances", { as: C, body: { orderIds: [id] } })).json.balances, {});
});

test("Đ1: nháp và nháp đang chờ xác nhận do nhân viên soạn ⇒ bên đặt không thấy", async () => {
  const w = await setup();
  const id = await lap(w, SALES, { bookerPartyId: PA });
  assert.equal(await dong(w, A, id), undefined);
  assert.equal(await ma(w, A, `/api/orders/${id}`), 404);
  w.sqlite.prepare("INSERT INTO ord_confirm_request (id, order_id, submitted_at, submitted_by, deadline_at, created_at, updated_at) VALUES (?, ?, ?, ?, '2099-01-01T00:00:00.000Z', ?, ?)").run(`yc-${id}`, id, AT, SALES, AT, AT);
  assert.equal(await dong(w, A, id), undefined);
  assert.equal(await ma(w, A, `/api/orders/${id}`), 404);
});

test("Đ1: đơn đã huỷ vẫn xem được nhưng không có nút", async () => {
  const w = await setup();
  const id = await donXacNhan(w, PA);
  const huy = await w.call("POST", `/api/orders/${id}/status`, { as: SUP, body: { status: "cancelled", lyDo: "KHACH_DOI_Y" } });
  assert.equal(huy.status, 200, huy.text);
  const d = await dong(w, A, id);
  assert.ok(d);
  assert.equal(d!.xemPhieu, undefined);
  assert.equal((await w.call("GET", `/api/orders/${id}`, { as: A })).json.xemPhieu, undefined);
});

test("Đ2: người quản lý tổ chức có nút ở đơn văn phòng lập và đơn chính mình lập; không tự ghi khoản nộp", async () => {
  const w = await setup();
  const id = await donXacNhan(w, SUNRISE);
  const cuaNam = await lap(w, NAM, { tuCach: SUNRISE });
  assert.equal((await w.call("POST", `/api/orders/${cuaNam}/gui-don`, { as: NAM, body: {} })).status, 200);
  for (const x of [id, cuaNam]) {
    assert.equal((await dong(w, NAM, x))!.xemPhieu, true);
    assert.equal((await w.call("GET", `/api/orders/${x}`, { as: NAM })).json.xemPhieu, true);
    const p = await w.call("GET", `/api/orders/${x}/cong-no-dai-ly`, { as: NAM });
    assert.equal(p.status, 200, p.text);
    assert.equal(p.json.phieu.nop.ghiDuoc, false);
  }
});

test("Đ2: thành viên có nút ở đơn chính mình lập thay mặt tổ chức; không thấy đơn thành viên khác; rời tổ chức thì mất nút", async () => {
  const w = await setup();
  const id = await lap(w, TV, { tuCach: SUNRISE });
  w.sqlite.prepare("UPDATE orders SET status = 'confirmed' WHERE id = ?").run(id);
  assert.equal((await dong(w, TV, id))!.xemPhieu, true);
  assert.equal((await w.call("GET", `/api/orders/${id}`, { as: TV })).json.xemPhieu, true);
  const kq = await w.call("GET", `/api/orders/${id}/cong-no-dai-ly`, { as: TV });
  assert.notEqual(kq.status, 403, kq.text);
  if (kq.status === 200) assert.equal(kq.json.phieu.nop.ghiDuoc, false);
  assert.equal(await dong(w, TV2, id), undefined);
  assert.equal(await ma(w, TV2, `/api/orders/${id}/cong-no-dai-ly`), 404);
  w.sqlite.prepare("UPDATE pty_party_relationship SET valid_to_date = '2026-10-02' WHERE id = ?").run(`lk-${TV}`);
  assert.equal((await dong(w, TV, id))!.xemPhieu, undefined, "đơn mình lập vẫn thấy, hết nút");
  assert.equal((await w.call("GET", `/api/orders/${id}`, { as: TV })).json.xemPhieu, undefined);
  assert.equal(await ma(w, TV, `/api/orders/${id}/cong-no-dai-ly`), 403);
});

test("Đ2: đổi bên đặt A → C ⇒ A thôi thấy, C thấy; văn phòng giữ nút như cũ, Bán hàng không phụ trách không có nút", async () => {
  const w = await setup();
  const id = await donXacNhan(w, PA);
  for (const ai of [SALES, ACC, SUP]) assert.equal((await w.call("GET", `/api/orders/${id}`, { as: ai })).json.xemPhieu, true, ai);
  assert.equal((await dong(w, SALES, id))!.xemPhieu, undefined, "danh sách văn phòng không đổi");
  const cuaA = await lap(w, A);
  w.sqlite.prepare("UPDATE orders SET status = 'confirmed' WHERE id = ?").run(cuaA);
  assert.equal((await w.call("GET", `/api/orders/${cuaA}`, { as: SALES })).json.xemPhieu, undefined, "ADR-0246: đơn đối tác tự lập");
  w.sqlite.prepare("UPDATE orders SET booker_party_id = ? WHERE id = ?").run(`pty-${C}`, id);
  assert.equal(await dong(w, A, id), undefined);
  assert.ok(await dong(w, C, id));
});
