// BÀI CHẠY THẬT của hai cổng ghi hồ sơ / tài khoản đã xoá trên các lệnh GẮN VỚI ĐƠN (ADR-0238 Phần 2, Task 6 Bước 1; ADR-0164 Đ4; Hiến chương 5.1): lần thu, người phụ trách,
// Bán hàng phụ trách, lập / sửa đơn, đổi bên đặt, ghi tay bên bán, khôi phục đơn, chuyến xe. Khuôn src/thung-rac-ho-so-route-ghi.test.ts (Task 5) trên thế giới của
// tests/audit/xac-nhan-khung.mjs (đơn, dịch vụ danh mục). Luật «410 hay 404» của kế hoạch: 410 chỉ cho ghế từng xem được bản ghi, sau mọi cổng xem; ghế khác giữ đúng mã của bản
// ghi còn sống. Tên, số điện thoại là dữ liệu GIẢ (dấu «Qxw»).
import { test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { seedStaff } from "../tests/audit/harness.mjs";
import { A, ACC, ADM, PARTNER, SUP, inDays, lap, setup as setupDon, svc } from "../tests/audit/xac-nhan-khung.mjs";
import {
  DRIVER, DRIVER2, NGAY, NGAY_SAU, SALES as BH_VC, batDongHo, don as donVc, nhaXeKhung, setup as setupVc, taiXeNhaXe, taoChuyen, thanhTaiXe, tienDo, uuid, xe as xeCongTy, xeNhaXe,
} from "../tests/audit/dieu-phoi-khung.mjs";
import { CAU_DA_XOA } from "./shared/thung-rac.ts";

const DAU = "Qxw";
const AT = "2026-11-01T00:00:00.000Z";
const DA_XOA = { error: { code: "da_xoa", message: CAU_DA_XOA } };
const HSX = "pty-0e238600-0000-4000-8000-0000000000b1"; // hồ sơ cá nhân không tài khoản sẽ xoá
const HSY = "pty-0e238600-0000-4000-8000-0000000000b2"; // sinh đôi còn sống
const TKX = "0e238600-0000-4000-8000-0000000000a1"; // tài khoản sẽ xoá
const TKY = "0e238600-0000-4000-8000-0000000000a2"; // sinh đôi còn sống

function setup() {
  const w = setupDon();
  for (const [id, ten, so] of [[HSX, `${DAU} Hồ Sơ Xoá`, "0652000621"], [HSY, "Hồ Sơ Sống", "0652000622"]]) {
    w.sqlite.prepare("INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES (?, 'PERSON', ?, 1, ?, ?)").run(id, ten, AT, AT);
    w.sqlite.prepare("INSERT INTO pty_person (party_id, given_name, created_at, updated_at) VALUES (?, ?, ?, ?)").run(id, ten, AT, AT);
    w.sqlite.prepare("INSERT INTO pty_contact_point (id, party_id, contact_kind_code, value, value_normalized, is_primary, valid_from_date, created_at, updated_at) VALUES (?, ?, 'PHONE', ?, ?, 1, '2026-01-01', ?, ?)")
      .run(crypto.randomUUID(), id, so, so, AT, AT);
  }
  seedStaff(w.sqlite, { id: TKX, phone: "0911000611", name: `${DAU} Tài Khoản Xoá`, perms: ["SALES"], vai: "SALES_STAFF" });
  seedStaff(w.sqlite, { id: TKY, phone: "0911000612", name: "Tài Khoản Sống", perms: ["SALES"], vai: "SALES_STAFF" });
  return w;
}
type W = ReturnType<typeof setup>;

/** Mọi dòng trỏ một trong `ids` (mọi bảng, mọi cột `id` / `*_id` / `*_by`) — chụp trước / sau (khuôn src/thung-rac-ho-so-route-ghi.test.ts). */
function chup(w: W, ids: readonly string[]): Record<string, unknown[]> {
  const out: Record<string, unknown[]> = {};
  const dsIn = ids.map(() => "?").join(", ");
  for (const { name: b } of w.q("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name") as { name: string }[]) {
    for (const c of (w.q(`PRAGMA table_info(${b})`) as { name: string }[]).filter((x) => /^(id|.*_id|.*_by)$/.test(x.name))) {
      const r = (w.q(`SELECT * FROM ${b} WHERE ${c.name} IN (${dsIn})`, ...ids) as object[]).map((x) => JSON.stringify(x)).sort();
      if (r.length) out[`${b}.${c.name}`] = r;
    }
  }
  return out;
}
function khongLo(r: { text: string }, tag: string): void {
  for (const dau of [DAU, "0911000611", "0652000621"]) assert.ok(!r.text.includes(dau), `${tag}: thân trả về lộ «${dau}» — ${r.text.slice(0, 200)}`);
}
async function xoaThat(w: W): Promise<void> {
  assert.equal((await w.call("POST", `/api/parties/${HSX}/xoa`, { as: SUP, body: {} })).status, 200, "xoá hồ sơ bằng route Xoá");
  assert.equal((await w.call("POST", `/api/staff/${TKX}/xoa`, { as: SUP, body: { lyDo: "Nhân viên nghỉ việc" } })).status, 200, "xoá tài khoản bằng route Xoá");
}
type Res = { status: number; text: string; json: any };
/** Ghế từng thấy: lệnh trên bản ghi đã xoá ⇒ 410 câu chung; ghế không thấy: mã + mã lỗi giống hệt bản ghi còn sống. Không dòng nào của `ids` đổi, thân không lộ. */
async function soDoi(w: W, ten: string, goi: (ben: "x" | "y") => Promise<Res>, thay: boolean, ids: readonly string[], loi: string[]): Promise<void> {
  const truoc = chup(w, ids);
  const rx = await goi("x");
  khongLo(rx, ten);
  if (thay) {
    if (rx.status !== 410 || JSON.stringify(rx.json) !== JSON.stringify(DA_XOA)) loi.push(`${ten}: ${rx.status} ${rx.text.slice(0, 160)}`);
  } else {
    const ry = await goi("y");
    if (rx.status !== ry.status || rx.json?.error?.code !== ry.json?.error?.code || rx.status === 410) loi.push(`${ten}: đã xoá ${rx.status} ${rx.json?.error?.code} ≠ còn sống ${ry.status} ${ry.json?.error?.code}`);
  }
  assert.deepEqual(chup(w, ids), truoc, `${ten}: dòng của bản ghi đã xoá bị đổi`);
}

test("billing (Task 6) — lần thu với NGƯỜI THU là hồ sơ ở Thùng rác: Kế toán, Toàn quyền ⇒ 410 (trước: «Không tìm thấy người thu tiền»); người lập không phải Kế toán ⇒ đúng câu của hồ sơ còn sống", async () => {
  const w = setup();
  const don = await lap(w, A, [svc("ZB1", inDays(3))]);
  assert.equal((await w.call("POST", `/api/orders/${don.id}/status`, { as: A, body: { status: "confirmed" } })).status, 200);
  await xoaThat(w);
  const loi: string[] = [];
  const thu = (as: string) => (ben: "x" | "y") => w.call("POST", `/api/orders/${don.id}/payments`, { as, body: { soTien: 100_000, hinhThuc: "CASH", nguoiThu: { partyId: ben === "x" ? HSX : HSY } } });
  for (const ghe of [ACC, SUP]) await soDoi(w, `lần thu · ${ghe}`, thu(ghe), true, [HSX], loi);
  await soDoi(w, "lần thu · người lập (Bán hàng)", thu(A), false, [HSX], loi);
  assert.deepEqual(loi, []);
});

test("dispatch (Task 6) — giao người phụ trách / đặt Bán hàng phụ trách là TÀI KHOẢN ở Thùng rác: ghế văn phòng giao được ⇒ 410 (trước: «đã ngưng hoạt động»); ghế không giao được ⇒ đúng mã của tài khoản còn sống", async () => {
  const w = setup();
  const don = await lap(w, A, [svc("ZB1", inDays(3))]);
  assert.equal((await w.call("POST", `/api/orders/${don.id}/status`, { as: A, body: { status: "confirmed" } })).status, 200);
  await xoaThat(w);
  const loi: string[] = [];
  const giao = (as: string) => (ben: "x" | "y") => w.call("PUT", `/api/orders/${don.id}/handler`, { as, body: { staffId: ben === "x" ? TKX : TKY } });
  const banHang = (as: string) => (ben: "x" | "y") => w.call("PUT", `/api/orders/${don.id}/ban-hang`, { as, body: { staffId: ben === "x" ? TKX : TKY } });
  const ids = [TKX, `pty-${TKX}`];
  for (const ghe of [A, ADM, SUP]) await soDoi(w, `giao người phụ trách · ${ghe}`, giao(ghe), true, ids, loi);
  for (const ghe of [ADM, SUP]) await soDoi(w, `đặt Bán hàng phụ trách · ${ghe}`, banHang(ghe), true, ids, loi);
  await soDoi(w, "đặt Bán hàng phụ trách · Bán hàng (không có ô)", banHang(A), false, ids, loi);
  await soDoi(w, "giao người phụ trách · Kế toán (không có ô)", giao(ACC), false, ids, loi);
  assert.deepEqual(loi, []);
});

test("dispatch (ruling 7d; đợt sửa cuối Task 7b mục 8 — một câu theo danh sách mã thay cho mỗi người một câu) — GET /api/dispatch/handlers: ghế giữ quyền Đối tác nhận mã RỖNG của người phụ trách có hồ sơ ở Thùng rác, tên giữ; người còn sống và ghế nội bộ giữ nguyên mã", async () => {
  const w = setup();
  const LAI = "0e238600-0000-4000-8000-0000000000a9"; // tài khoản lai Bán hàng + Đối tác (ghế bên ngoài xem được mọi đơn)
  seedStaff(w.sqlite, { id: LAI, phone: "0911000619", name: "Lai Bán Hàng", perms: ["SALES", "PARTNER"] });
  const don: string[] = [];
  for (const [ai, gio] of [[TKX, 3], [TKY, 4], [TKX, 5]] as const) {
    const d = await lap(w, A, [svc("ZB1", inDays(gio))]);
    assert.equal((await w.call("POST", `/api/orders/${d.id}/status`, { as: A, body: { status: "confirmed" } })).status, 200);
    const g = await w.call("PUT", `/api/orders/${d.id}/handler`, { as: ADM, body: { staffId: ai } });
    assert.equal(g.status, 200, g.text);
    don.push(d.id);
  }
  // Hồ sơ của TKX vào Thùng rác như lô Xoá tài khoản (dòng `TAI_KHOAN`) — đơn đang phụ trách chặn lệnh Xoá thật nên chèn tay (dữ liệu cũ / đua).
  w.sqlite.prepare("INSERT INTO pty_party_trash (id, party_id, nguon, deleted_at, deleted_by, created_at, created_by, updated_at, updated_by) VALUES (?, ?, 'TAI_KHOAN', ?, ?, ?, ?, ?, ?)")
    .run(crypto.randomUUID(), `pty-${TKX}`, AT, SUP, AT, SUP, AT, SUP);
  const doc = async (as: string) => {
    const r = await w.call("GET", `/api/dispatch/handlers?orderIds=${don.join(",")}`, { as });
    assert.equal(r.status, 200, r.text);
    return r.json.handlers as Record<string, { partyId: string; staffId: string | null; name: string } | null>;
  };
  const ngoai = await doc(LAI);
  const noiBo = await doc(ADM);
  for (const id of [don[0]!, don[2]!]) {
    assert.deepEqual({ ...ngoai[id] }, { partyId: "", staffId: null, name: noiBo[id]!.name }, "ghế ngoài: mã rỗng, tên giữ (P2-1)");
    assert.deepEqual([noiBo[id]!.partyId, noiBo[id]!.staffId], [`pty-${TKX}`, TKX], "ghế nội bộ giữ mã");
  }
  assert.deepEqual({ ...ngoai[don[1]!] }, { ...noiBo[don[1]!] }, "người phụ trách còn sống: hai ghế như nhau");
  assert.deepEqual([noiBo[don[1]!]!.partyId, noiBo[don[1]!]!.staffId], [`pty-${TKY}`, TKY]);
});

test("orders (Task 6) — lập / lưu nháp / đổi bên đặt / ghi tay bên bán với HỒ SƠ hay TÀI KHOẢN ở Thùng rác: ghế văn phòng ⇒ 410 (trước: «không còn dùng được» / «đã ngưng»), Đối tác ⇒ đúng mã của bản ghi còn sống", async () => {
  const w = setup();
  const nhap = await lap(w, A, [svc("ZB1", inDays(3))]);
  const daXn = await lap(w, A, [svc("ZB1", inDays(4))]);
  assert.equal((await w.call("POST", `/api/orders/${daXn.id}/status`, { as: A, body: { status: "confirmed" } })).status, 200);
  await xoaThat(w);
  const loi: string[] = [];
  const ids = [HSX, TKX, `pty-${TKX}`];
  const lapVoi = (as: string, them: (ben: "x" | "y") => Record<string, unknown>) => (ben: "x" | "y") =>
    w.call("POST", "/api/orders", { as, body: { customerName: "Khách Thử", customerPhone: "0912345678", services: [svc("ZB1", inDays(3))], ...them(ben) } });
  const tk = (ben: "x" | "y") => (ben === "x" ? TKX : TKY);
  const hs = (ben: "x" | "y") => (ben === "x" ? HSX : HSY);
  await soDoi(w, "lập đơn · bên đặt · Bán hàng", lapVoi(A, (b) => ({ bookerPartyId: hs(b) })), true, ids, loi);
  await soDoi(w, "lập đơn · người phụ trách chọn sẵn · Bán hàng", lapVoi(A, (b) => ({ handlerStaffId: tk(b) })), true, ids, loi);
  await soDoi(w, "lập đơn · mời Bán hàng · Bán hàng", lapVoi(A, (b) => ({ banHangMoiStaffId: tk(b) })), true, ids, loi);
  await soDoi(w, "lập đơn · bên đặt · Đối tác", lapVoi(PARTNER, (b) => ({ bookerPartyId: hs(b) })), false, ids, loi);
  const doc = async (id: string) => (await w.call("GET", `/api/orders/${id}`, { as: A })).json.order;
  const luu = (them: (ben: "x" | "y") => Record<string, unknown>) => async (ben: "x" | "y") => {
    const o = await doc(nhap.id);
    return w.call("PUT", `/api/orders/${nhap.id}`, { as: A, body: { customerName: "Khách Thử", customerPhone: "0912345678", expectedUpdatedAt: o.updatedAt, services: [svc("ZB1", inDays(3), [], { id: o.services[0].id })], ...them(ben) } });
  };
  await soDoi(w, "lưu nháp · bên đặt", luu((b) => ({ bookerPartyId: hs(b) })), true, ids, loi);
  await soDoi(w, "lưu nháp · mời Bán hàng", luu((b) => ({ banHangMoiStaffId: tk(b) })), true, ids, loi);
  const doiBen = async (ben: "x" | "y") => w.call("PUT", `/api/orders/${nhap.id}/booker`, { as: A, body: { customerName: "Khách Thử", customerPhone: "0912345678", bookerPartyId: hs(ben), expectedUpdatedAt: (await doc(nhap.id)).updatedAt } });
  await soDoi(w, "đổi bên đặt", doiBen, true, ids, loi);
  const ghiTay = (as: string) => (ben: "x" | "y") => w.call("POST", `/api/orders/${daXn.id}/thuong-mai/${daXn.services[0].id}`, { as, body: { lyDo: "Ghi tay theo hợp đồng mới", nguoiBan: { partyId: hs(ben), tyLeMuaBp: 1000 } } });
  for (const ghe of [ACC, SUP]) await soDoi(w, `ghi tay bên bán · ${ghe}`, ghiTay(ghe), true, ids, loi);
  await soDoi(w, "ghi tay bên bán · Bán hàng (không có ô)", ghiTay(A), false, ids, loi);
  assert.deepEqual(loi, []);
});

test("orders (đợt sửa cuối Task 7b mục 12; soát Task 6 phần 1, nhỏ 5) — ô mời Bán hàng với mã tài khoản KHÔNG mời được kể cả khi còn sống (Thực tập, Đối tác) đã xoá ⇒ GIỐNG HỆT từng byte tài khoản sống cùng loại (400), không 410; lập lẫn lưu nháp", async () => {
  const w = setup();
  const TT_X = "0e238600-0000-4000-8000-0000000000c1", TT_Y = "0e238600-0000-4000-8000-0000000000c2"; // Thực tập
  const DT_X = "0e238600-0000-4000-8000-0000000000c3", DT_Y = "0e238600-0000-4000-8000-0000000000c4"; // Đối tác
  seedStaff(w.sqlite, { id: TT_X, phone: "0911000631", name: "Thực Tập Xoá", perms: ["INTERN"] });
  seedStaff(w.sqlite, { id: TT_Y, phone: "0911000632", name: "Thực Tập Sống", perms: ["INTERN"] });
  seedStaff(w.sqlite, { id: DT_X, phone: "0911000633", name: "Đối Tác Xoá", perms: ["PARTNER"] });
  seedStaff(w.sqlite, { id: DT_Y, phone: "0911000634", name: "Đối Tác Sống", perms: ["PARTNER"] });
  for (const id of [TT_X, DT_X]) assert.equal((await w.call("POST", `/api/staff/${id}/xoa`, { as: SUP, body: {} })).status, 200, `xoá ${id} bằng route Xoá`);
  const nhap = await lap(w, A, [svc("ZB1", inDays(3))]);
  const lapVoi = (moi: string) => w.call("POST", "/api/orders", { as: A, body: { customerName: "Khách Thử", customerPhone: "0912345678", services: [svc("ZB1", inDays(3))], banHangMoiStaffId: moi } });
  const luuVoi = async (moi: string) => {
    const o = (await w.call("GET", `/api/orders/${nhap.id}`, { as: A })).json.order;
    return w.call("PUT", `/api/orders/${nhap.id}`, { as: A, body: { customerName: "Khách Thử", customerPhone: "0912345678", expectedUpdatedAt: o.updatedAt, services: [svc("ZB1", inDays(3), [], { id: o.services[0].id })], banHangMoiStaffId: moi } });
  };
  for (const [ten, goi] of [["lập đơn", lapVoi], ["lưu nháp", luuVoi]] as const) {
    for (const [x, y] of [[TT_X, TT_Y], [DT_X, DT_Y]]) {
      const [rx, ry] = [await goi(x), await goi(y)];
      assert.equal(ry.status, 400, `${ten}: đối chứng tài khoản sống không mời được: ${ry.text}`);
      assert.deepEqual([rx.status, rx.text], [ry.status, ry.text], `${ten}: tài khoản đã xoá không mời được trả GIỐNG HỆT tài khoản sống cùng loại`);
    }
  }
});

test("orders (Task 6, ruling 4) — bên đặt vào Thùng rác GIỮA lúc route kiểm và lúc lô chạy (BOOKER_VALUE ra NULL): lập và lưu nháp ⇒ 410, không ghi đơn mất bên đặt", async () => {
  const w = setup();
  const trash = (pid: string) => () => {
    const at = new Date().toISOString();
    w.sqlite.prepare("INSERT INTO pty_party_trash (id, party_id, nguon, deleted_at, deleted_by, created_at, created_by, updated_at, updated_by) VALUES (?, ?, 'HO_SO', ?, ?, ?, ?, ?, ?)")
      .run(crypto.randomUUID(), pid, at, SUP, at, SUP, at, SUP);
  };
  const soDon = () => Number(w.q("SELECT count(*) AS n FROM orders")[0].n);
  const truoc = soDon();
  w.chenTruocLo((stmts: { sql: string }[]) => stmts.some((s) => /INSERT INTO orders/.test(s.sql)), trash(HSY));
  const r = await w.call("POST", "/api/orders", { as: A, body: { customerName: "Khách Thử", customerPhone: "0912345678", services: [svc("ZB1", inDays(3))], bookerPartyId: HSY } });
  assert.equal(r.status, 410, `lập đơn: ${r.text}`);
  assert.deepEqual(r.json, DA_XOA);
  assert.equal(soDon(), truoc, "không đơn nào được ghi (trước: đơn mới với booker_party_id NULL)");
  // Lưu nháp: bên đặt mới HSZ vào Thùng rác ngay trước lô.
  const HSZ = "pty-0e238600-0000-4000-8000-0000000000b3";
  w.sqlite.prepare("INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES (?, 'PERSON', 'Hồ Sơ Đua', 1, ?, ?)").run(HSZ, AT, AT);
  w.sqlite.prepare("INSERT INTO pty_person (party_id, given_name, created_at, updated_at) VALUES (?, 'Hồ Sơ Đua', ?, ?)").run(HSZ, AT, AT);
  const nhap = await lap(w, A, [svc("ZB1", inDays(3))]);
  const o = (await w.call("GET", `/api/orders/${nhap.id}`, { as: A })).json.order;
  // ADR-0250 (bản 3): nháp mới luôn có bên đặt (khung thử mặc định người mua mới) ⇒ «không đổi» so với bên đặt ĐANG LƯU, không còn NULL.
  const benDatCu = w.q("SELECT booker_party_id FROM orders WHERE id = ?", nhap.id)[0].booker_party_id;
  assert.ok(benDatCu, "nháp có bên đặt trước lệnh lưu");
  w.chenTruocLo((stmts: { sql: string }[]) => stmts.some((s) => /UPDATE orders SET customer_name/.test(s.sql)), trash(HSZ));
  const s = await w.call("PUT", `/api/orders/${nhap.id}`, { as: A, body: { customerName: "Khách Thử", customerPhone: "0912345678", expectedUpdatedAt: o.updatedAt, services: [svc("ZB1", inDays(3), [], { id: o.services[0].id })], bookerPartyId: HSZ } });
  assert.equal(s.status, 410, `lưu nháp: ${s.text}`);
  assert.deepEqual({ ...w.q("SELECT updated_at, booker_party_id FROM orders WHERE id = ?", nhap.id)[0] }, { updated_at: o.updatedAt, booker_party_id: benDatCu }, "nháp không đổi");
});

test("orders (Task 6, ruling 10c) — khôi phục ĐƠN khi một BÊN của đơn (bộ cột của «đơn gắn với hồ sơ») đang ở Thùng rác ⇒ 409 nói khôi phục hồ sơ trước; khôi phục hồ sơ rồi khôi phục đơn ⇒ 200", async () => {
  const w = setup();
  const loi: string[] = [];
  // Đơn đã xác nhận, bên đặt HSX, chưa có tiền; Toàn quyền xoá đơn rồi xoá HSX (đơn đã xoá không chặn lệnh Xoá hồ sơ).
  const don = (await w.call("POST", "/api/orders", { as: A, body: { customerName: "Khách Thử", customerPhone: "0912345678", services: [svc("ZB1", inDays(3))], bookerPartyId: HSX } })).json.order;
  assert.equal((await w.call("POST", `/api/orders/${don.id}/status`, { as: A, body: { status: "confirmed" } })).status, 200);
  const xoaDon = await w.call("POST", `/api/orders/${don.id}/xoa`, { as: SUP, body: {} });
  assert.equal(xoaDon.status, 200, `xoá đơn: ${xoaDon.text}`);
  assert.equal((await w.call("POST", `/api/parties/${HSX}/xoa`, { as: SUP, body: {} })).status, 200, "xoá bên đặt sau khi đơn đã xoá");
  const truoc = chup(w, [don.id, HSX]);
  const r = await w.call("POST", `/api/orders/${don.id}/khoi-phuc`, { as: SUP, body: { lyDo: "Khôi phục nhầm lần trước" } });
  if (r.status !== 409 || r.json?.error?.code !== "ho_so_cua_don_da_xoa") loi.push(`khôi phục đơn: ${r.status} ${r.text.slice(0, 160)}`);
  khongLo(r, "khôi phục đơn");
  assert.deepEqual(chup(w, [don.id, HSX]), truoc, "đơn vẫn ở Thùng rác, không dòng nào đổi");
  assert.equal((await w.call("POST", `/api/parties/${HSX}/khoi-phuc`, { as: SUP, body: { lyDo: "Khôi phục hồ sơ trước" } })).status, 200, "khôi phục hồ sơ");
  const lai = await w.call("POST", `/api/orders/${don.id}/khoi-phuc`, { as: SUP, body: { lyDo: "Khôi phục sau khi có hồ sơ" } });
  if (lai.status !== 200) loi.push(`khôi phục đơn sau hồ sơ: ${lai.status} ${lai.text.slice(0, 160)}`);
  assert.deepEqual(loi, []);
});

test("orders (đợt sửa cuối Task 7b mục 7; soát Task 6 phần 1, nhỏ 4) — lệnh Xoá hồ sơ chen GIỮA lúc «Khôi phục» đơn qua cổng và lúc lô chạy ⇒ câu gác trong lô làm cả lô lui, 409 ho_so_cua_don_da_xoa; đơn vẫn ở Thùng rác, không nhật ký", async () => {
  const w = setup();
  const don = (await w.call("POST", "/api/orders", { as: A, body: { customerName: "Khách Thử", customerPhone: "0912345678", services: [svc("ZB1", inDays(3))], bookerPartyId: HSY } })).json.order;
  assert.equal((await w.call("POST", `/api/orders/${don.id}/status`, { as: A, body: { status: "confirmed" } })).status, 200);
  assert.equal((await w.call("POST", `/api/orders/${don.id}/xoa`, { as: SUP, body: {} })).status, 200, "xoá đơn");
  // Đơn đã xoá không chặn lệnh Xoá hồ sơ của nó ⇒ lệnh Xoá HSY (giả bằng dòng Thùng rác — đúng dòng lô Xoá hồ sơ chèn) chen vào ngay trước lô Khôi phục đơn.
  w.chenTruocLo((stmts: { sql: string }[]) => stmts.some((s) => /UPDATE ord_order_trash SET restored_at/.test(s.sql)), () => {
    const at = new Date().toISOString();
    w.sqlite.prepare("INSERT INTO pty_party_trash (id, party_id, nguon, deleted_at, deleted_by, created_at, created_by, updated_at, updated_by) VALUES (?, ?, 'HO_SO', ?, ?, ?, ?, ?, ?)")
      .run(crypto.randomUUID(), HSY, at, SUP, at, SUP, at, SUP);
  });
  const r = await w.call("POST", `/api/orders/${don.id}/khoi-phuc`, { as: SUP, body: { lyDo: "Khôi phục nhầm lần trước" } });
  assert.equal(r.status, 409, `khôi phục đơn: ${r.text}`);
  assert.equal(r.json?.error?.code, "ho_so_cua_don_da_xoa");
  assert.equal(Number(w.q("SELECT count(*) AS n FROM ord_order_trash WHERE order_id = ? AND restored_at IS NULL", don.id)[0].n), 1, "đơn vẫn ở Thùng rác (trước: đơn sống trỏ hồ sơ đã xoá — trái R-PTY-XOA-2)");
  assert.equal(Number(w.q("SELECT count(*) AS n FROM audit_log WHERE action = 'order_restored' AND target_id = ?", don.id)[0].n), 0, "không nhật ký khôi phục");
});

test("van-chuyen (Task 6; ruling 1) — xe, dòng giá thuê, chuyến, người đi kèm trỏ HỒ SƠ ở Thùng rác (bảng vc_* không có trigger): ghế làm được ⇒ 410, ghế khác ⇒ đúng mã của hồ sơ còn sống; không dòng nào đổi", async () => {
  const tat = batDongHo();
  try {
    const w = setupVc();
    const AT_VC = "2026-09-01T00:00:00.000Z";
    const nguoi = (id: string, ten: string) => {
      w.sqlite.prepare("INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES (?, 'PERSON', ?, 1, ?, ?)").run(id, ten, AT_VC, AT_VC);
      w.sqlite.prepare("INSERT INTO pty_person (party_id, given_name, created_at, updated_at) VALUES (?, ?, ?, ?)").run(id, ten, AT_VC, AT_VC);
      return id;
    };
    // X sẽ xoá (route Xoá thật — không cái nào dưới đây chặn), Y sinh đôi còn sống: nhà xe (vai CARRIER), tài xế công ty (hồ sơ không tài khoản), hướng dẫn viên (tài khoản FIELD).
    const nx = { x: nhaXeKhung(w, `${DAU} Nhà Xe Xoá`), y: nhaXeKhung(w, "Nhà Xe Sống") };
    const tx = { x: thanhTaiXe(w, nguoi("pty-0e238600-0000-4000-8000-0000000000e1", `${DAU} Tài Xế Xoá`)), y: thanhTaiXe(w, nguoi("pty-0e238600-0000-4000-8000-0000000000e2", "Tài Xế Sống")) };
    const HDV_X = "0e238600-0000-4000-8000-0000000000f1";
    const HDV_Y = "0e238600-0000-4000-8000-0000000000f2";
    seedStaff(w.sqlite, { id: HDV_X, phone: "0911000631", name: `${DAU} Hướng Dẫn Xoá`, perms: ["FIELD"], vai: "GUIDE_INTERNAL" });
    seedStaff(w.sqlite, { id: HDV_Y, phone: "0911000632", name: "Hướng Dẫn Sống", perms: ["FIELD"], vai: "GUIDE_INTERNAL" });
    const hdv = { x: `pty-${HDV_X}`, y: `pty-${HDV_Y}` };
    // Dòng giá thuê MỞ của cả hai nhà xe (giá thuê không chặn lệnh Xoá); một xe ĐÃ NGỪNG của nhà xe X (xe đã ngừng không chặn lệnh Xoá).
    const tuyen = (await w.call("POST", "/api/van-chuyen/tuyen", { as: ACC, body: { ten: "Tuyến thử cổng" } })).json.tuyen.find((t: any) => t.ten === "Tuyến thử cổng").ma as string;
    const coXe = (await w.call("POST", "/api/van-chuyen/co-xe", { as: ACC, body: { tuSoKhach: 10, denSoKhach: 16 } })).json.coXe.find((c: any) => c.tuSoKhach === 10 && c.dangDung).ma as string;
    const thanGia = (nhaXe: string) => ({ requestId: uuid(), nhaXePartyId: nhaXe, tuyen, coXe, soTien: 1_200_000, tuNgay: "2027-03-01", denNgay: null, ghiChu: null, thayDongId: null });
    const gia: Record<string, string> = {};
    for (const b of ["x", "y"] as const) {
      const r = await w.call("POST", "/api/van-chuyen/bang-gia", { as: ACC, body: thanGia(nx[b]) });
      assert.equal(r.status, 201, r.text);
      gia[b] = r.json.dong.id as string;
    }
    const xeNgung: Record<string, string> = {};
    for (const b of ["x", "y"] as const) {
      xeNgung[b] = uuid();
      w.sqlite.prepare(`INSERT INTO vc_vehicle (id, plate_number, plate_key, chassis_number, chassis_key, name, model_year, passenger_capacity, owner_party_id, status, valid_from_date, valid_to_date,
         created_at, updated_at) VALUES (?, ?, ?, ?, ?, 'Xe đã ngừng', 2018, 16, ?, 'retired', '2026-09-01', '2026-12-01', ?, ?)`).run(xeNgung[b], `79D0000${b === "x" ? 1 : 2}`, `79D0000${b === "x" ? 1 : 2}`,
        `KHUNGNG${b.toUpperCase()}`, `KHUNGNG${b.toUpperCase()}`, nx[b], AT_VC, AT_VC);
    }
    // Một chuyến còn sống (xe công ty, tài xế công ty có tài khoản) và một đơn có chặng để xếp.
    const c = await taoChuyen(w, { xe: xeCongTy(w), taiXe: `pty-${DRIVER}` });
    const d = await donVc(w, {});
    const xeCty = xeCongTy(w);
    for (const id of [nx.x, tx.x]) assert.equal((await w.call("POST", `/api/parties/${id}/xoa`, { as: SUP, body: {} })).status, 200, "xoá hồ sơ bằng route Xoá");
    assert.equal((await w.call("POST", `/api/staff/${HDV_X}/xoa`, { as: SUP, body: {} })).status, 200, "xoá tài khoản hướng dẫn viên bằng route Xoá");
    const ids = [nx.x, tx.x, hdv.x, HDV_X, gia.x!, xeNgung.x!];
    const loi: string[] = [];
    const XE = { plateNumber: "79B-012.34", chassisNumber: "RL4GA3FV0M1027734", name: "Ford Transit", modelYear: 2019, passengerCapacity: 15 };
    const phienBan = async () => (await w.call("GET", `/api/van-chuyen/chuyen/${c.chuyen.id}`, { as: BH_VC })).json.chuyen.version as number;
    const ca: [string, (as: string) => (ben: "x" | "y") => Promise<Res>, string[], string[]][] = [
      ["thêm xe của nhà xe", (as) => (ben) => w.call("POST", "/api/van-chuyen/xe", { as, body: { ...XE, ownerPartyId: nx[ben] } }), [ADM, SUP], [BH_VC]],
      ["đổi chủ xe sang nhà xe", (as) => async (ben) => w.call("PUT", `/api/van-chuyen/xe/${xeCty}`, {
        as, body: { ...XE, status: "active", ownerPartyId: nx[ben], expectedUpdatedAt: String(w.q("SELECT updated_at FROM vc_vehicle WHERE id = ?", xeCty)[0].updated_at) } }), [ADM, SUP], [BH_VC]],
      ["sửa xe đã ngừng của nhà xe", (as) => (ben) => w.call("PUT", `/api/van-chuyen/xe/${xeNgung[ben]}`, { as, body: {} }), [ADM, SUP], [BH_VC]],
      ["thêm giá thuê của nhà xe", (as) => (ben) => w.call("POST", "/api/van-chuyen/bang-gia", { as, body: thanGia(nx[ben]) }), [ACC, ADM, SUP], [BH_VC]],
      ["kết thúc giá thuê của nhà xe", (as) => (ben) => w.call("POST", `/api/van-chuyen/bang-gia/${gia[ben]}/ket-thuc`, { as, body: { denNgay: "2027-03-05" } }), [ACC, ADM, SUP], [BH_VC]],
      ["tạo chuyến với tài xế", (as) => (ben) => w.call("POST", "/api/van-chuyen/chuyen", {
        as, body: { requestId: uuid(), xeId: xeCongTy(w), taiXePartyId: tx[ben], batDau: { ngay: "2027-03-11", gio: "16:00" }, ketThuc: { ngay: "2027-03-11", gio: "18:00" } } }), [BH_VC, ADM, SUP], [ACC]],
      ["đổi tài xế của chuyến", (as) => async (ben) => w.call("PUT", `/api/van-chuyen/chuyen/${c.chuyen.id}`, { as, body: { version: await phienBan(), requestId: uuid(), taiXePartyId: tx[ben] } }), [BH_VC, ADM, SUP], [ACC]],
      ["xếp khách kèm người đi kèm", (as) => async (ben) => w.call("POST", `/api/van-chuyen/chuyen/${c.chuyen.id}/phan-bo`, {
        as, body: { version: await phienBan(), requestId: uuid(), chang: [{ legId: d.legId, soSuat: 2 }], nguoiDiKem: [hdv[ben]] } }), [BH_VC, ADM, SUP], [ACC]],
    ];
    for (const [ten, goi, thay, khongThay] of ca) {
      for (const ghe of thay) await soDoi(w, `${ten} · ${ghe}`, goi(ghe), true, ids, loi);
      for (const ghe of khongThay) await soDoi(w, `${ten} · ${ghe}`, goi(ghe), false, ids, loi);
    }
    assert.deepEqual(loi, []);
  } finally {
    tat();
  }
});

test("van-chuyen (Task 6; ruling 32, 39 — ruling 39 thay phần «chuyến đã chạy thì miễn» của ruling 25) — lệnh chi phí chuyến xe thuê của NHÀ XE ở Thùng rác: điều chỉnh, đảo dòng trên chuyến ĐÃ CHẠY, ĐÃ HUỶ và phí huỷ muộn cho nhà xe CŨ của chuyến đã đổi sang xe công ty ⇒ Kế toán / Quản trị 410, không dòng mới trỏ nhà xe đã xoá; sinh đôi còn sống 201; lấy lại giá bảng / giá thoả thuận (lưới chỉ với chuyến chưa xuất bến, ruling 32) trả ĐÚNG mã của nhà xe còn sống trên chuyến đã chạy; không 500", async () => {
  const tat = batDongHo();
  try {
    const w = setupVc();
    const tuyen = (await w.call("POST", "/api/van-chuyen/tuyen", { as: ACC, body: { ten: "Tuyến thử chi phí" } })).json.tuyen.find((t: any) => t.ten === "Tuyến thử chi phí").ma as string;
    const coXe = (await w.call("POST", "/api/van-chuyen/co-xe", { as: ACC, body: { tuSoKhach: 10, denSoKhach: 16 } })).json.coXe.find((c: any) => c.tuSoKhach === 10 && c.dangDung).ma as string;
    // X sẽ xoá, Y sinh đôi còn sống. Mỗi nhà xe: xe 16 chỗ, tài xế (quan hệ «Tài xế của»), dòng giá thuê khớp tuyến + cỡ.
    const nx = { x: nhaXeKhung(w, `${DAU} Nhà Xe Chi Phí`), y: nhaXeKhung(w, "Nhà Xe Chi Phí Sống") };
    const tx = { x: taiXeNhaXe(w, nx.x), y: taiXeNhaXe(w, nx.y) };
    const xeNx = { x: xeNhaXe(w, nx.x, 16), y: xeNhaXe(w, nx.y, 16) };
    const daChay: Record<string, string> = {};
    const doiXe: Record<string, string> = {};
    const daHuy: Record<string, string> = {};
    const dongHuy: Record<string, string> = {};
    const ghiCp = async (as: string, chuyen: string, duoi: string, than: Record<string, unknown>) => {
      const pb = (await w.call("GET", `/api/van-chuyen/chuyen/${chuyen}/chi-phi`, { as })).json.chiPhi.phienBanChiPhi as number;
      return w.call("POST", `/api/van-chuyen/chuyen/${chuyen}/chi-phi/${duoi}`, { as, body: { requestId: uuid(), phienBanChiPhi: pb, ...than } }) as Promise<Res>;
    };
    const PHI_HUY = { soTien: 300_000, lyDo: "CPX_HUY_MUON", ghiChu: "nhà xe đã điều xe tới bến" };
    for (const [b, taiXeCty] of [["x", DRIVER], ["y", DRIVER2]] as const) {
      const g = await w.call("POST", "/api/van-chuyen/bang-gia", { as: ACC, body: { requestId: uuid(), nhaXePartyId: nx[b], tuyen, coXe, soTien: 1_200_000, tuNgay: "2027-03-01", denNgay: null, ghiChu: null, thayDongId: null } });
      assert.equal(g.status, 201, g.text);
      // Chuyến ĐÃ CHẠY: xe nhà xe, tuyến có giá (dòng giá chụp lúc xếp), xuất bến rồi kết thúc.
      const a = await w.call("POST", "/api/van-chuyen/chuyen", { as: BH_VC, body: { requestId: uuid(), xeId: xeNx[b], taiXePartyId: tx[b], tuyen, batDau: { ngay: NGAY, gio: "12:30" }, ketThuc: { ngay: NGAY, gio: "15:00" } } });
      assert.equal(a.status, 201, a.text);
      daChay[b] = a.json.chuyen.id as string;
      assert.equal((await tienDo(w, "van-phong", daChay[b]!, "xuat-ben")).status, 200, "xuất bến");
      const kt = await tienDo(w, "van-phong", daChay[b]!, "ket-thuc-gian-doan", { lyDo: "GIAN_DOAN_XE_HONG" });
      assert.equal(kt.status, 200, kt.text);
      // Chuyến CHƯA CHẠY đã đổi sang XE CÔNG TY (khuôn 4.7 của tien-xe-route.test.ts): chủ của chuyến là công ty chủ, nhà xe cũ không còn vướng.
      const b2 = await w.call("POST", "/api/van-chuyen/chuyen", { as: BH_VC, body: { requestId: uuid(), xeId: xeNx[b], taiXePartyId: tx[b], tuyen, batDau: { ngay: NGAY, gio: "16:00" }, ketThuc: { ngay: NGAY, gio: "17:00" } } });
      assert.equal(b2.status, 201, b2.text);
      doiXe[b] = b2.json.chuyen.id as string;
      const v = (await w.call("GET", `/api/van-chuyen/chuyen/${doiXe[b]}`, { as: BH_VC })).json.chuyen.version as number;
      const s = await w.call("PUT", `/api/van-chuyen/chuyen/${doiXe[b]}`, { as: BH_VC, body: { version: v, requestId: uuid(), xeId: xeCongTy(w, 16), taiXePartyId: `pty-${taiXeCty}` } });
      assert.equal(s.status, 200, s.text);
      // Vòng sửa 1 (soát m1): chuyến THUÊ ĐÃ HUỶ (chưa từng chạy) — xếp có giá bảng, huỷ bằng lệnh thật (lô huỷ đảo dòng giá), phí huỷ muộn ghi TRƯỚC khi xoá. Chuyến huỷ không chặn
      // lệnh Xoá nhà xe, nên đây là đường thật để lệnh chi phí chạm nhà xe đã xoá trên chuyến CHƯA chạy xong.
      const c3 = await w.call("POST", "/api/van-chuyen/chuyen", { as: BH_VC, body: { requestId: uuid(), xeId: xeNx[b], taiXePartyId: tx[b], tuyen, batDau: { ngay: NGAY, gio: "18:00" }, ketThuc: { ngay: NGAY, gio: "19:00" } } });
      assert.equal(c3.status, 201, c3.text);
      daHuy[b] = c3.json.chuyen.id as string;
      const vh = (await w.call("GET", `/api/van-chuyen/chuyen/${daHuy[b]}`, { as: BH_VC })).json.chuyen.version as number;
      const h = await w.call("POST", `/api/van-chuyen/chuyen/${daHuy[b]}/huy`, { as: BH_VC, body: { version: vh, requestId: uuid(), lyDo: "HUY_KHAC" } });
      assert.equal(h.status, 200, h.text);
      const p = await ghiCp(ACC, daHuy[b]!, "dieu-chinh", PHI_HUY);
      assert.equal(p.status, 201, `phí huỷ muộn trước khi xoá: ${p.text}`);
      dongHuy[b] = w.q("SELECT id FROM vc_trip_cost_line WHERE trip_id = ? AND kind = 'ADJUSTMENT' ORDER BY rowid DESC LIMIT 1", daHuy[b])[0].id as string;
    }
    // Ruling 39: một dòng điều chỉnh trên chuyến ĐÃ CHẠY của mỗi nhà xe, ghi TRƯỚC khi xoá (đích của «đảo dòng» sau khi xoá).
    const dongTruoc: Record<string, string> = {};
    for (const b of ["x", "y"] as const) {
      const r = await ghiCp(ACC, daChay[b]!, "dieu-chinh", { soTien: 40_000, lyDo: "CPX_CAU_DUONG", ghiChu: null });
      assert.equal(r.status, 201, `điều chỉnh trước khi xoá: ${r.text}`);
      dongTruoc[b] = w.q("SELECT id FROM vc_trip_cost_line WHERE trip_id = ? AND kind = 'ADJUSTMENT' ORDER BY rowid DESC LIMIT 1", daChay[b])[0].id as string;
    }
    // Đủ điều kiện lệnh Xoá (không nới điều kiện): xe của nhà xe X ngừng dùng, quan hệ «Tài xế của» đóng; rồi xoá nhà xe X và tài xế của nó bằng route Xoá thật.
    w.sqlite.prepare("UPDATE vc_vehicle SET status = 'retired', valid_to_date = '2027-03-11', updated_at = ? WHERE id = ?").run(new Date().toISOString(), xeNx.x);
    w.sqlite.prepare("UPDATE pty_party_relationship SET valid_to_date = '2027-03-10', updated_at = ? WHERE from_party_id = ? AND to_party_id = ? AND valid_to_date IS NULL").run(new Date().toISOString(), tx.x, nx.x);
    for (const id of [nx.x, tx.x]) {
      const r = await w.call("POST", `/api/parties/${id}/xoa`, { as: SUP, body: {} });
      assert.equal(r.status, 200, `xoá hồ sơ bằng route Xoá: ${r.text}`);
    }
    const loi: string[] = [];
    const soDong = (chuyen: string) => w.q("SELECT count(*) n FROM vc_trip_cost_line WHERE trip_id = ?", chuyen)[0].n as number;
    const dongCuaNx = () => w.q("SELECT count(*) n FROM vc_trip_cost_line WHERE carrier_party_id = ?", nx.x)[0].n as number;
    for (const ghe of [ACC, ADM]) {
      const kq: Record<string, Record<string, Res>> = { x: {}, y: {} };
      const truocNx = dongCuaNx();
      for (const b of ["x", "y"] as const) {
        // Ruling 39 (T2-A; thay phần «chuyến đã chạy thì miễn» của ruling 25): dòng MỚI trỏ nhà xe đã xoá ⇒ 410 trên MỌI chuyến — điều chỉnh (nhà xe chịu chi phí), đảo dòng (nhà xe của dòng gốc).
        kq[b]!.dieuChinh = await ghiCp(ghe, daChay[b]!, "dieu-chinh", { soTien: 50_000, lyDo: "CPX_CAU_DUONG", ghiChu: null });
        const dongDao = b === "x" ? dongTruoc.x! : w.q("SELECT id FROM vc_trip_cost_line WHERE trip_id = ? AND kind = 'ADJUSTMENT' ORDER BY rowid DESC LIMIT 1", daChay[b])[0]?.id as string;
        kq[b]!.dao = await ghiCp(ghe, daChay[b]!, "dao", { dongId: dongDao, lyDo: "CPX_NHAP_SAI", ghiChu: null });
        kq[b]!.chupLai = await ghiCp(ghe, daChay[b]!, "chup-lai", {});
        kq[b]!.giaThoaThuan = await ghiCp(ghe, daChay[b]!, "gia-thoa-thuan", { soTien: 1_350_000, ghiChu: "đã chốt với nhà xe" });
        // Chuyến đã đổi sang XE CÔNG TY (khuôn 4.7): dòng phí huỷ muộn trỏ nhà xe CŨ (nhaXeChiuChiPhi) — nhà xe cũ đã xoá ⇒ 410 (T2-A, câu chờ chủ T2 đã chốt A).
        kq[b]!.phiHuyMuon = await ghiCp(ghe, doiXe[b]!, "dieu-chinh", PHI_HUY);
      }
      if (dongCuaNx() !== truocNx) loi.push(`${ghe}: có dòng chi phí MỚI trỏ nhà xe đã xoá`);
      // Vòng sửa 1 (soát m1; ruling 25 «miễn chỉ cho chuyến ĐÃ CHẠY»): chuyến ĐÃ HUỶ của nhà xe đã xoá — điều chỉnh, đảo dòng qua cổng hồ sơ trên nhà xe / tài xế của chuyến ⇒ 410 câu
      // chung, không dòng mới; sinh đôi còn sống ⇒ 201.
      const truocX = soDong(daHuy.x!);
      const hx = await ghiCp(ghe, daHuy.x!, "dieu-chinh", PHI_HUY);
      const dx = await ghiCp(ghe, daHuy.x!, "dao", { dongId: dongHuy.x, lyDo: "CPX_NHAP_SAI", ghiChu: null });
      for (const [ten, r] of [["phí huỷ muộn", hx], ["đảo dòng", dx]] as const) {
        if (r.status !== 410 || JSON.stringify(r.json) !== JSON.stringify(DA_XOA)) loi.push(`chuyến đã huỷ · ${ten} · ${ghe}: nhà xe đã xoá ${r.status} ${r.text.slice(0, 140)} (mong 410)`);
      }
      if (soDong(daHuy.x!) !== truocX) loi.push(`chuyến đã huỷ · ${ghe}: có dòng chi phí mới cho nhà xe đã xoá`);
      const hy = await ghiCp(ghe, daHuy.y!, "dieu-chinh", PHI_HUY);
      const dongY = w.q("SELECT id FROM vc_trip_cost_line WHERE trip_id = ? AND kind = 'ADJUSTMENT' ORDER BY rowid DESC LIMIT 1", daHuy.y)[0].id as string;
      const dy = await ghiCp(ghe, daHuy.y!, "dao", { dongId: dongY, lyDo: "CPX_NHAP_SAI", ghiChu: null });
      if (hy.status !== 201 || dy.status !== 201) loi.push(`chuyến đã huỷ · ${ghe}: còn sống phí huỷ muộn ${hy.status}, đảo dòng ${dy.status} (mong 201) — ${hy.text.slice(0, 80)} ${dy.text.slice(0, 80)}`);
      for (const [lenh, mongX, mongY] of [["dieuChinh", 410, 201], ["dao", 410, 201], ["chupLai", 409, 409], ["giaThoaThuan", 409, 409], ["phiHuyMuon", 410, 201]] as const) {
        const [rx, ry] = [kq.x![lenh]!, kq.y![lenh]!];
        if (rx.status !== mongX || ry.status !== mongY || (mongX === 410 && JSON.stringify(rx.json) !== JSON.stringify(DA_XOA)) || (mongX === mongY && rx.json?.error?.code !== ry.json?.error?.code)) {
          loi.push(`${lenh} · ${ghe}: nhà xe đã xoá ${rx.status} ${rx.json?.error?.code ?? ""} (mong ${mongX}), còn sống ${ry.status} ${ry.json?.error?.code ?? ""} (mong ${mongY}) — ${rx.text.slice(0, 160)}`);
        }
      }
    }
    assert.deepEqual(loi, []);
    assert.equal(w.q("SELECT count(*) n FROM v_pty_party_trash WHERE party_id IN (?, ?)", nx.x, tx.x)[0].n, 2, "hai hồ sơ vẫn ở Thùng rác");
  } finally {
    tat();
  }
});

test("van-chuyen (Task 6; ruling 32; vòng sửa 1 m1) — LƯỚI của «lấy lại giá bảng» / «giá thoả thuận» / «điều chỉnh» / «đảo dòng»: chuyến CHƯA XUẤT BẾN mà nhà xe hay tài xế ở Thùng rác (đặt tay — lệnh Xoá thật bị chuyến đó chặn) ⇒ Kế toán, Quản trị 410, không dòng chi phí nào; sinh đôi còn sống ⇒ đúng mã cũ", async () => {
  const tat = batDongHo();
  try {
    const w = setupVc();
    const tuyen = (await w.call("POST", "/api/van-chuyen/tuyen", { as: ACC, body: { ten: "Tuyến thử lưới" } })).json.tuyen.find((t: any) => t.ten === "Tuyến thử lưới").ma as string;
    await w.call("POST", "/api/van-chuyen/co-xe", { as: ACC, body: { tuSoKhach: 10, denSoKhach: 16 } });
    const vaoThungRac = (pid: string) => {
      const at = new Date().toISOString();
      w.sqlite.prepare("INSERT INTO pty_party_trash (id, party_id, nguon, deleted_at, deleted_by, created_at, created_by, updated_at, updated_by) VALUES (?, ?, 'HO_SO', ?, ?, ?, ?, ?, ?)")
        .run(crypto.randomUUID(), pid, at, SUP, at, SUP, at, SUP);
    };
    // Chuyến thiếu giá (xe 16 chỗ, chưa có dòng giá khớp) ⇒ hai lệnh đặt giá hợp lệ với nhà xe còn sống.
    const chuyen: Record<string, string> = {};
    const gio: Record<string, [string, string]> = { nx: ["12:30", "13:30"], tx: ["14:00", "15:00"], y: ["16:00", "17:00"] };
    const nx: Record<string, string> = {};
    for (const b of ["nx", "tx", "y"] as const) {
      nx[b] = nhaXeKhung(w, b === "y" ? "Nhà Xe Lưới Sống" : `${DAU} Nhà Xe Lưới ${b}`);
      const r = await w.call("POST", "/api/van-chuyen/chuyen", { as: BH_VC, body: { requestId: uuid(), xeId: xeNhaXe(w, nx[b]!, 16), taiXePartyId: taiXeNhaXe(w, nx[b]!), tuyen,
        batDau: { ngay: NGAY, gio: gio[b]![0] }, ketThuc: { ngay: NGAY, gio: gio[b]![1] } } });
      assert.equal(r.status, 201, r.text);
      chuyen[b] = r.json.chuyen.id as string;
    }
    vaoThungRac(nx.nx!);
    vaoThungRac(String(w.q("SELECT driver_party_id d FROM vc_trip_driver WHERE trip_id = ? AND valid_to_at IS NULL", chuyen.tx)[0].d));
    const loi: string[] = [];
    const goi = async (as: string, c: string, duoi: string, than: Record<string, unknown>): Promise<Res> => {
      const pb = (await w.call("GET", `/api/van-chuyen/chuyen/${c}/chi-phi`, { as })).json.chiPhi.phienBanChiPhi as number;
      return w.call("POST", `/api/van-chuyen/chuyen/${c}/chi-phi/${duoi}`, { as, body: { requestId: uuid(), phienBanChiPhi: pb, ...than } });
    };
    for (const ghe of [ACC, ADM]) {
      // Vòng sửa 1 (soát m1): điều chỉnh, đảo dòng cũng qua cổng nhà xe / tài xế trên chuyến CHƯA CHẠY XONG (ở đây lên kế hoạch — lưới; cổng đứng trước mọi kiểm của lệnh).
      for (const [duoi, than] of [["chup-lai", {}], ["gia-thoa-thuan", { soTien: 1_350_000, ghiChu: "đã chốt với nhà xe" }],
        ["dieu-chinh", { soTien: 50_000, lyDo: "CPX_CAU_DUONG", ghiChu: null }], ["dao", { dongId: uuid(), lyDo: "CPX_NHAP_SAI", ghiChu: null }]] as const) {
        for (const b of ["nx", "tx"] as const) {
          const truoc = w.q("SELECT count(*) n FROM vc_trip_cost_line WHERE trip_id = ?", chuyen[b])[0].n;
          const r = await goi(ghe, chuyen[b]!, duoi, than);
          if (r.status !== 410 || JSON.stringify(r.json) !== JSON.stringify(DA_XOA)) loi.push(`${duoi} · ${b} đã xoá · ${ghe}: ${r.status} ${r.text.slice(0, 140)}`);
          if (w.q("SELECT count(*) n FROM vc_trip_cost_line WHERE trip_id = ?", chuyen[b])[0].n !== truoc) loi.push(`${duoi} · ${b} · ${ghe}: có dòng chi phí mới`);
        }
      }
    }
    // Sinh đôi còn sống: lệnh đi tiếp như cũ (409 «chưa có giá bảng» rồi 201 giá thoả thuận).
    const y1 = await goi(ACC, chuyen.y!, "chup-lai", {});
    if (y1.status !== 409 || y1.json?.error?.code !== "khong_co_gia_bang") loi.push(`chup-lai · còn sống: ${y1.status} ${y1.text.slice(0, 140)}`);
    const y2 = await goi(ACC, chuyen.y!, "gia-thoa-thuan", { soTien: 1_350_000, ghiChu: "đã chốt với nhà xe" });
    if (y2.status !== 201) loi.push(`gia-thoa-thuan · còn sống: ${y2.status} ${y2.text.slice(0, 140)}`);
    const y3 = await goi(ACC, chuyen.y!, "dieu-chinh", { soTien: 50_000, lyDo: "CPX_CAU_DUONG", ghiChu: null });
    if (y3.status !== 201) loi.push(`dieu-chinh · còn sống: ${y3.status} ${y3.text.slice(0, 140)}`);
    assert.deepEqual(loi, []);
  } finally {
    tat();
  }
});

test("van-chuyen (ruling 37(a); kiểm bổ sung I-2) — phí huỷ muộn ghi cho nhà xe CŨ khi nhà xe CÒN SỐNG (chuyến đã đổi sang xe công ty, khuôn 4.7) ⇒ lệnh Xoá nhà xe 409 «còn vướng» chi phí chưa chốt, không vào Thùng rác; «Huỷ dòng» phí đó ⇒ Xoá 200; sau đó sửa chuyến đổi NGÀY và huỷ chuyến KHÔNG ghi dòng chi phí nào trỏ nhà xe đã xoá", async () => {
  const tat = batDongHo();
  try {
    const w = setupVc();
    const tuyen = (await w.call("POST", "/api/van-chuyen/tuyen", { as: ACC, body: { ten: "Tuyến thử I-2" } })).json.tuyen.find((t: any) => t.ten === "Tuyến thử I-2").ma as string;
    const coXe = (await w.call("POST", "/api/van-chuyen/co-xe", { as: ACC, body: { tuSoKhach: 10, denSoKhach: 16 } })).json.coXe.find((c: any) => c.tuSoKhach === 10 && c.dangDung).ma as string;
    const nx = nhaXeKhung(w, `${DAU} Nhà Xe Phí Huỷ`);
    const tx = taiXeNhaXe(w, nx);
    const xeX = xeNhaXe(w, nx, 16);
    const g = await w.call("POST", "/api/van-chuyen/bang-gia", { as: ACC, body: { requestId: uuid(), nhaXePartyId: nx, tuyen, coXe, soTien: 1_200_000, tuNgay: "2027-03-01", denNgay: null, ghiChu: null, thayDongId: null } });
    assert.equal(g.status, 201, g.text);
    const c = await w.call("POST", "/api/van-chuyen/chuyen", { as: BH_VC, body: { requestId: uuid(), xeId: xeX, taiXePartyId: tx, tuyen, batDau: { ngay: NGAY, gio: "16:00" }, ketThuc: { ngay: NGAY, gio: "17:00" } } });
    assert.equal(c.status, 201, c.text);
    const chuyen = c.json.chuyen.id as string;
    const version = async () => (await w.call("GET", `/api/van-chuyen/chuyen/${chuyen}`, { as: BH_VC })).json.chuyen.version as number;
    const s = await w.call("PUT", `/api/van-chuyen/chuyen/${chuyen}`, { as: BH_VC, body: { version: await version(), requestId: uuid(), xeId: xeCongTy(w, 16), taiXePartyId: `pty-${DRIVER}` } });
    assert.equal(s.status, 200, s.text);
    const ghiCp = async (duoi: string, than: Record<string, unknown>) => {
      const pb = (await w.call("GET", `/api/van-chuyen/chuyen/${chuyen}/chi-phi`, { as: ACC })).json.chiPhi.phienBanChiPhi as number;
      return w.call("POST", `/api/van-chuyen/chuyen/${chuyen}/chi-phi/${duoi}`, { as: ACC, body: { requestId: uuid(), phienBanChiPhi: pb, ...than } }) as Promise<Res>;
    };
    const p = await ghiCp("dieu-chinh", { soTien: 300_000, lyDo: "CPX_HUY_MUON", ghiChu: "nhà xe đã điều xe tới bến" });
    assert.equal(p.status, 201, `phí huỷ muộn khi nhà xe còn sống: ${p.text}`);
    // Đủ các điều kiện Xoá khác (không nới điều kiện nào — khuôn bài «chi phí chuyến» ở trên): xe của nhà xe ngừng dùng, quan hệ «Tài xế của» đóng.
    w.sqlite.prepare("UPDATE vc_vehicle SET status = 'retired', valid_to_date = '2027-03-11', updated_at = ? WHERE id = ?").run(new Date().toISOString(), xeX);
    w.sqlite.prepare("UPDATE pty_party_relationship SET valid_to_date = '2027-03-10', updated_at = ? WHERE from_party_id = ? AND to_party_id = ? AND valid_to_date IS NULL").run(new Date().toISOString(), tx, nx);
    const trongThungRac = () => w.q("SELECT count(*) n FROM v_pty_party_trash WHERE party_id = ?", nx)[0].n as number;
    const x1 = await w.call("POST", `/api/parties/${nx}/xoa`, { as: SUP, body: {} });
    assert.equal(x1.status, 409, `phí huỷ muộn còn hiệu lực trên chuyến chưa kết thúc ⇒ không xoá được: ${x1.text}`);
    assert.equal(x1.json.error.code, "con_vuong");
    assert.deepEqual(x1.json.vuong.map((v: { ma: string }) => v.ma), ["chi_phi_chua_chot"]);
    assert.match(x1.json.error.message, /«Điều phối xe»/);
    khongLo(x1, "409 còn vướng");
    assert.equal(trongThungRac(), 0, "không vào Thùng rác");
    // «Huỷ dòng» phí (lệnh thật) ⇒ hết vướng ⇒ Xoá 200.
    const dongPhi = w.q("SELECT id FROM vc_trip_cost_line WHERE trip_id = ? AND kind = 'ADJUSTMENT' ORDER BY rowid DESC LIMIT 1", chuyen)[0].id as string;
    const d = await ghiCp("dao", { dongId: dongPhi, lyDo: "CPX_NHAP_SAI", ghiChu: null });
    assert.equal(d.status, 201, `«Huỷ dòng» phí huỷ muộn: ${d.text}`);
    const x2 = await w.call("POST", `/api/parties/${nx}/xoa`, { as: SUP, body: {} });
    assert.equal(x2.status, 200, `hết chi phí chưa chốt ⇒ xoá được: ${x2.text}`);
    assert.equal(trongThungRac(), 1);
    // Sau khi xoá: sửa chuyến đổi NGÀY chạy và huỷ chuyến (hai lô đảo MỌI dòng còn hiệu lực) không ghi dòng nào trỏ nhà xe đã xoá (I-2 biến thể B, B2).
    const dongCuaNx = () => w.q("SELECT count(*) n FROM vc_trip_cost_line WHERE carrier_party_id = ?", nx)[0].n as number;
    const truoc = dongCuaNx();
    const su = await w.call("PUT", `/api/van-chuyen/chuyen/${chuyen}`, { as: BH_VC, body: { version: await version(), requestId: uuid(), batDau: { ngay: NGAY_SAU, gio: "16:00" }, ketThuc: { ngay: NGAY_SAU, gio: "17:00" } } });
    assert.equal(su.status, 200, `đổi ngày chạy: ${su.text}`);
    assert.equal(dongCuaNx(), truoc, "đổi ngày chạy: không dòng chi phí mới trỏ nhà xe đã xoá");
    const h = await w.call("POST", `/api/van-chuyen/chuyen/${chuyen}/huy`, { as: BH_VC, body: { version: await version(), requestId: uuid(), lyDo: "HUY_KHAC" } });
    assert.equal(h.status, 200, `huỷ chuyến: ${h.text}`);
    assert.equal(dongCuaNx(), truoc, "huỷ chuyến: không dòng chi phí mới trỏ nhà xe đã xoá");
  } finally {
    tat();
  }
});

test("van-chuyen (ruling 39, T2-A) — sửa chuyến đổi NGÀY và huỷ chuyến khi nhà xe của dòng chi phí còn hiệu lực ở Thùng rác (dữ liệu đua — lệnh Xoá thật bị «chi phí chưa chốt» chặn): ghế điều phối ⇒ 410, không dòng chi phí mới; sinh đôi còn sống ⇒ 200", async () => {
  const tat = batDongHo();
  try {
    const w = setupVc();
    const tuyen = (await w.call("POST", "/api/van-chuyen/tuyen", { as: ACC, body: { ten: "Tuyến thử ruling 39" } })).json.tuyen.find((t: any) => t.ten === "Tuyến thử ruling 39").ma as string;
    const coXe = (await w.call("POST", "/api/van-chuyen/co-xe", { as: ACC, body: { tuSoKhach: 10, denSoKhach: 16 } })).json.coXe.find((c: any) => c.tuSoKhach === 10 && c.dangDung).ma as string;
    const chuyen: Record<string, string> = {};
    const nx: Record<string, string> = {};
    for (const [b, gio] of [["x", "16:00"], ["y", "18:00"]] as const) {
      nx[b] = nhaXeKhung(w, b === "x" ? `${DAU} Nhà Xe Ruling 39` : "Nhà Xe Ruling 39 Sống");
      const g = await w.call("POST", "/api/van-chuyen/bang-gia", { as: ACC, body: { requestId: uuid(), nhaXePartyId: nx[b], tuyen, coXe, soTien: 1_200_000, tuNgay: "2027-03-01", denNgay: null, ghiChu: null, thayDongId: null } });
      assert.equal(g.status, 201, g.text);
      const c = await w.call("POST", "/api/van-chuyen/chuyen", { as: BH_VC, body: { requestId: uuid(), xeId: xeNhaXe(w, nx[b]!, 16), taiXePartyId: taiXeNhaXe(w, nx[b]!), tuyen, batDau: { ngay: NGAY, gio }, ketThuc: { ngay: NGAY, gio: `${Number(gio.slice(0, 2)) + 1}:00` } } });
      assert.equal(c.status, 201, c.text);
      chuyen[b] = c.json.chuyen.id as string;
    }
    const at = new Date().toISOString();
    w.sqlite.prepare("INSERT INTO pty_party_trash (id, party_id, nguon, deleted_at, deleted_by, created_at, created_by, updated_at, updated_by) VALUES (?, ?, 'HO_SO', ?, ?, ?, ?, ?, ?)")
      .run(crypto.randomUUID(), nx.x, at, SUP, at, SUP, at, SUP);
    const version = async (c: string) => (await w.call("GET", `/api/van-chuyen/chuyen/${c}`, { as: BH_VC })).json.chuyen.version as number;
    const soDong = (c: string) => w.q("SELECT count(*) n FROM vc_trip_cost_line WHERE trip_id = ?", c)[0].n as number;
    const loi: string[] = [];
    for (const b of ["x", "y"] as const) {
      const truoc = soDong(chuyen[b]!);
      const su = await w.call("PUT", `/api/van-chuyen/chuyen/${chuyen[b]}`, { as: BH_VC, body: { version: await version(chuyen[b]!), requestId: uuid(), batDau: { ngay: NGAY_SAU, gio: "08:00" }, ketThuc: { ngay: NGAY_SAU, gio: "09:00" } } });
      const mong = b === "x" ? 410 : 200;
      if (su.status !== mong || (b === "x" && JSON.stringify(su.json) !== JSON.stringify(DA_XOA))) loi.push(`sửa chuyến ${b}: ${su.status} ${su.text.slice(0, 140)} (mong ${mong})`);
      if (b === "x" && soDong(chuyen[b]!) !== truoc) loi.push("sửa chuyến x: có dòng chi phí mới");
      const truocH = soDong(chuyen[b]!);
      const h = await w.call("POST", `/api/van-chuyen/chuyen/${chuyen[b]}/huy`, { as: BH_VC, body: { version: await version(chuyen[b]!), requestId: uuid(), lyDo: "HUY_KHAC" } });
      if (h.status !== mong || (b === "x" && JSON.stringify(h.json) !== JSON.stringify(DA_XOA))) loi.push(`huỷ chuyến ${b}: ${h.status} ${h.text.slice(0, 140)} (mong ${mong})`);
      if (b === "x" && soDong(chuyen[b]!) !== truocH) loi.push("huỷ chuyến x: có dòng chi phí mới");
    }
    assert.deepEqual(loi, []);
  } finally {
    tat();
  }
});
