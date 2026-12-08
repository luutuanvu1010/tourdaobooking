// ADR-0247 — «Xoá» ĐỊA ĐIỂM (gói 3, 2026-12-08) qua ROUTE THẬT (khung tests/audit/harness.mjs — router + mọi module trên SQLite dựng từ migrations, gốc lắp ráp thật).
// Phủ: lô Xoá một bước (tự «Ngưng dùng» rồi ghi dấu), địa điểm đã xoá rời `GET /api/locations`, sửa bị 410, khối «Dữ liệu đã xoá», Khôi phục về trạng thái ngưng dùng; «còn vướng» của
// orders (chặng của đơn chưa xong) và dispatch (phân công đang mở) — đếm, câu gác trong lô, 409 kèm mã; luật R7 của đơn: chọn MỚI địa điểm đã xoá bị từ chối, đơn cũ đang giữ điểm đó vẫn
// lưu được phần khác và vẫn hiện tên. Cổng quyền (403 Kế toán / Quản lý bán hàng có «Quyền xoá») ở src/thung-rac-van-hanh-khung.test.ts. Tên, số ở đây là dữ liệu GIẢ.
import { test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { seedStaff, world } from "../../../tests/audit/harness.mjs";
import { loaiVuongXoa } from "../../shared/thung-rac-ho-so.ts";
import { cauGacDiaDiemOrders, demVuongDiaDiemOrders } from "../orders/dia-diem-vuong-repo.ts";
import { cauGacDiaDiemDispatch, demVuongDiaDiemDispatch } from "../dispatch/dia-diem-vuong-repo.ts";

const SUP = "0e247300-0000-4000-8000-000000000001"; // Quản trị hệ thống
const QT = "0e247300-0000-4000-8000-000000000002"; // Quản trị + Quyền xoá
const SALES = "0e247300-0000-4000-8000-000000000003";
const DD = "0e247300-0000-4000-8000-0000000000d1"; // địa điểm sẽ xoá
const DD2 = "0e247300-0000-4000-8000-0000000000d2"; // địa điểm đơn đang dùng
const BEN = "a941dd7d-faab-4098-9ab9-1df7fa6dd551"; // Bến tàu du lịch Nha Trang (gieo ở 0010)
const T = "2026-12-01T03:00:00.000Z";
const ngayVN = (n: number) => new Date(Date.now() + 7 * 3600e3 + n * 86400e3).toISOString().slice(0, 10);
const D = ngayVN(5);
type Res = { status: number; text: string; json: any };

function setup() {
  const w = world();
  seedStaff(w.sqlite, { id: SUP, phone: "0907247301", name: "Chủ Thử", perms: ["SUPER_ADMIN"] });
  seedStaff(w.sqlite, { id: QT, phone: "0907247302", name: "Quản Trị Xoá", perms: ["ADMIN", "DATA_TRASH"] });
  seedStaff(w.sqlite, { id: SALES, phone: "0907247303", name: "An Bán", perms: ["SALES"] });
  const run = (sql: string, ...a: (string | number | null)[]) => w.sqlite.prepare(sql).run(...a);
  run("INSERT INTO loc_location (id, code, name, location_type_code, sort_order, active, created_at, updated_at) VALUES (?, 'DD_XOA_247', 'Điểm sẽ xoá', 'HOTEL', 50, 1, ?, ?)", DD, T, T);
  run("INSERT INTO loc_location (id, code, name, location_type_code, sort_order, active, created_at, updated_at) VALUES (?, 'DD_DON_247', 'Khách sạn của đơn cũ', 'HOTEL', 51, 1, ?, ?)", DD2, T, T);
  run("INSERT INTO catalog_item (code, name, unit, price_adult, price_child, in_sheet, first_seen_at, updated_at) VALUES ('TOUR_247', 'Tour thử', 'perPax', 500000, 300000, 1, ?, ?)", T, T);
  return { w, run };
}
type W = ReturnType<typeof setup>["w"];
const goi = (w: W, as: string, method: string, duong: string, body?: unknown): Promise<Res> => w.call(method, duong, { as, body });
const ma = (r: Res) => r.json?.error?.code as string | undefined;
/** Dòng truy vấn thành đối tượng thường (node:sqlite trả đối tượng không prototype — so deepEqual lệch). */
const dong = (w: W, sql: string, ...a: unknown[]): Record<string, unknown>[] => w.q(sql, ...a).map((r: Record<string, unknown>) => ({ ...r }));
const ok = async (p: Promise<Res>, st: number, viec: string): Promise<Res> => {
  const r = await p;
  assert.equal(r.status, st, `${viec}: ${r.text}`);
  return r;
};
const OUT = (pickupLocationId: string) => ({ direction: "OUT", pickupDate: "", pickupTime: "06:30", pickupLocationId, pickupPlace: "", dropoffLocationId: BEN, dropoffPlace: "" });
const dichVu = (legs: unknown[]) => ({
  kind: "catalog", pickupChoice: "DON", catalogCode: "TOUR_247", pax: { adult: 2, child: 0, senior: 0, infant: 0 }, catalogPriceSeen: { adult: 500000, child: 300000 }, departDate: D, legs,
});
const lapDon = (w: W, legs: unknown[]) => goi(w, SALES, "POST", "/api/orders", { customerName: "Khách Thử", customerPhone: "0912345678", services: [dichVu(legs)] });
/** Đưa địa điểm vào dữ liệu đã xoá THẲNG bằng SQL (đúng thứ tự lô: ngưng dùng rồi ghi dấu) — bỏ qua «còn vướng», để thử đơn cũ đang giữ điểm đã xoá. */
const xoaThang = (run: ReturnType<typeof setup>["run"], id: string) => {
  run("UPDATE loc_location SET active = 0, updated_at = ? WHERE id = ?", T, id);
  run("INSERT INTO loc_location_trash (id, location_id, deleted_at, deleted_by, reason, created_at, created_by, updated_at, updated_by) VALUES (?, ?, ?, 'x', NULL, ?, 'x', ?, 'x')", `dau-${id}`, id, T, T, T);
};
/** Chạy câu gác trong một lô: trả mã vướng câu gác ném (null = không ném). */
async function gacNem(db: D1Database, cau: D1PreparedStatement[]): Promise<string | null> {
  try {
    await db.batch(cau);
    return null;
  } catch (e) {
    return loaiVuongXoa(e);
  }
}

test("orders `dd_chang_don`: chặng mở của đơn chưa xong (nháp, đã xác nhận) đếm; đơn đang ở dữ liệu đã xoá CŨNG đếm (tiền lệ dịch vụ); chặng đóng, đơn đã huỷ, đơn đã giao không đếm; câu gác ném đúng dấu khi còn", async () => {
  const { w, run } = setup();
  const db = w.env.DB as D1Database;
  const NAY = "2026-12-08", LUC = "2026-12-08T03:00:00.000Z";
  assert.deepEqual(await demVuongDiaDiemOrders(db, DD, NAY, LUC), { dd_chang_don: 0 });
  assert.equal(await gacNem(db, cauGacDiaDiemOrders(db, DD, NAY, LUC)), null);
  const dem = async () => (await demVuongDiaDiemOrders(db, DD, NAY, LUC)).dd_chang_don;
  const o1 = (await ok(lapDon(w, [OUT(DD)]), 201, "lập đơn nháp")).json.order;
  assert.equal(await dem(), 1, "đơn nháp");
  assert.equal(await gacNem(db, cauGacDiaDiemOrders(db, DD, NAY, LUC)), "dd_chang_don");
  run("UPDATE orders SET status = 'confirmed' WHERE id = ?", o1.id);
  assert.equal(await dem(), 1, "đơn đã xác nhận chưa giao");
  run("UPDATE orders SET delivered_at = ?, delivered_by = 'x' WHERE id = ?", T, o1.id);
  assert.equal(await dem(), 0, "đơn đã giao");
  assert.equal(await gacNem(db, cauGacDiaDiemOrders(db, DD, NAY, LUC)), null);
  const o2 = (await ok(lapDon(w, [OUT(DD)]), 201, "lập đơn sẽ huỷ")).json.order;
  run(`INSERT INTO ord_cancel_reason (id, order_id, reason_code, group_code, note, cancelled_date, reclassifies_id, legacy, created_at, created_by, updated_at, updated_by)
    VALUES ('lydo-o2', ?, 'X', 'KHACH_HUY', NULL, '2026-12-08', NULL, 0, ?, 'x', ?, 'x')`, o2.id, T, T);
  run("UPDATE orders SET status = 'cancelled' WHERE id = ?", o2.id);
  assert.equal(await dem(), 0, "đơn đã huỷ");
  const o3 = (await ok(lapDon(w, [OUT(DD)]), 201, "lập đơn sẽ xoá")).json.order;
  run("INSERT INTO ord_order_trash (id, order_id, deleted_at, deleted_by, reason, created_at, created_by, updated_at, updated_by) VALUES ('thr-don', ?, ?, 'x', 'Thử', ?, 'x', ?, 'x')", o3.id, T, T, T);
  assert.equal(await dem(), 1, "đơn đang ở dữ liệu đã xoá vẫn cản (khôi phục đơn xong thì điều phối không bị 410 vì điểm đã xoá)");
  const o4 = (await ok(lapDon(w, [OUT(DD)]), 201, "lập đơn có chặng sẽ đóng")).json.order;
  assert.equal(await dem(), 2);
  run("UPDATE ord_transfer_leg SET closed_at = ?, close_reason_code = 'NOT_NEEDED' WHERE order_id = ?", T, o4.id);
  assert.equal(await dem(), 1, "chặng đã đóng không đếm; còn đơn đã xoá");
  // Nơi TRẢ cũng tính.
  await ok(lapDon(w, [{ ...OUT(BEN), dropoffLocationId: DD }]), 201, "lập đơn trả ở địa điểm");
  assert.equal(await dem(), 2, "nơi trả");
});

test("dispatch `dd_phan_cong`: phân công MỞ gắn địa điểm đếm (kể cả dòng không gắn đơn); phân công đã đóng, của đơn đã giao không đếm; câu gác ném đúng dấu", async () => {
  const { w, run } = setup();
  const db = w.env.DB as D1Database;
  const NAY = "2026-12-08", LUC = "2026-12-08T03:00:00.000Z";
  assert.deepEqual(await demVuongDiaDiemDispatch(db, DD, NAY, LUC), { dd_phan_cong: 0 });
  const don = (await ok(lapDon(w, []), 201, "lập đơn")).json.order;
  run("UPDATE orders SET status = 'confirmed' WHERE id = ?", don.id);
  run(`INSERT INTO dsp_assignment (id, order_id, task_kind_code, party_id, location_id, status_code, valid_from_at, created_at, created_by, updated_at, updated_by)
    VALUES ('pc-1', ?, 'HANDLE', ?, ?, 'PENDING', ?, ?, 'x', ?, 'x')`, don.id, `pty-${SALES}`, DD, T, T, T);
  assert.deepEqual(await demVuongDiaDiemDispatch(db, DD, NAY, LUC), { dd_phan_cong: 1 });
  assert.equal(await gacNem(db, cauGacDiaDiemDispatch(db, DD, NAY, LUC)), "dd_phan_cong");
  run("UPDATE dsp_assignment SET valid_to_at = ? WHERE id = 'pc-1'", T);
  assert.deepEqual(await demVuongDiaDiemDispatch(db, DD, NAY, LUC), { dd_phan_cong: 0 }, "phân công đã đóng");
  run(`INSERT INTO dsp_assignment (id, order_id, task_kind_code, party_id, location_id, status_code, valid_from_at, created_at, created_by, updated_at, updated_by)
    VALUES ('pc-2', ?, 'HANDLE', ?, ?, 'PENDING', ?, ?, 'x', ?, 'x')`, don.id, `pty-${SALES}`, DD, T, T, T);
  assert.deepEqual(await demVuongDiaDiemDispatch(db, DD, NAY, LUC), { dd_phan_cong: 1 });
  run("UPDATE orders SET delivered_at = ?, delivered_by = 'x' WHERE id = ?", T, don.id);
  assert.deepEqual(await demVuongDiaDiemDispatch(db, DD, NAY, LUC), { dd_phan_cong: 0 }, "đơn đã giao");
  assert.equal(await gacNem(db, cauGacDiaDiemDispatch(db, DD, NAY, LUC)), null);
  // Đơn đang ở dữ liệu đã xoá CŨNG cản (tiền lệ dịch vụ).
  const don2 = (await ok(lapDon(w, []), 201, "lập đơn sẽ xoá")).json.order;
  run(`INSERT INTO dsp_assignment (id, order_id, task_kind_code, party_id, location_id, status_code, valid_from_at, created_at, created_by, updated_at, updated_by)
    VALUES ('pc-3', ?, 'HANDLE', ?, ?, 'PENDING', ?, ?, 'x', ?, 'x')`, don2.id, `pty-${SALES}`, DD, T, T, T);
  run("INSERT INTO ord_order_trash (id, order_id, deleted_at, deleted_by, reason, created_at, created_by, updated_at, updated_by) VALUES ('thr-don2', ?, ?, 'x', 'Thử', ?, 'x', ?, 'x')", don2.id, T, T, T);
  assert.deepEqual(await demVuongDiaDiemDispatch(db, DD, NAY, LUC), { dd_phan_cong: 1 }, "đơn đang ở dữ liệu đã xoá vẫn cản");
});

test("Xoá địa điểm không còn được dùng (tiêu chí 4, 6, 7): lô tự Ngưng dùng rồi ghi dấu; rời GET /api/locations của mọi tài khoản; sửa ⇒ 410; khối «Dữ liệu đã xoá» có người xoá, lý do; Khôi phục ⇒ hiện lại, vẫn ngưng dùng", async () => {
  const { w } = setup();
  await ok(goi(w, QT, "POST", `/api/locations/${DD}/xoa`, { lyDo: "Nhập nhầm" }), 200, "xoá");
  assert.deepEqual(dong(w, "SELECT active, updated_by FROM loc_location WHERE id = ?", DD), [{ active: 0, updated_by: QT }], "lô tự ngưng dùng");
  assert.deepEqual(dong(w, "SELECT deleted_by, reason, restored_at FROM loc_location_trash WHERE location_id = ?", DD), [{ deleted_by: QT, reason: "Nhập nhầm", restored_at: null }]);
  assert.deepEqual(dong(w, "SELECT action FROM audit_log WHERE target_id = ? ORDER BY rowid", DD).map((r: any) => r.action), ["location_updated", "location_trashed"]);
  for (const ai of [SALES, QT, SUP]) {
    const ds = (await ok(goi(w, ai, "GET", "/api/locations"), 200, "danh sách")).json.locations as { id: string }[];
    assert.equal(ds.some((l) => l.id === DD), false, `${ai}: địa điểm đã xoá rời danh sách`);
    assert.equal(ds.some((l) => l.id === DD2), true, "địa điểm khác vẫn còn");
  }
  const sua = await goi(w, QT, "PUT", `/api/locations/${DD}`, { name: "Đổi tên", locationTypeCode: "HOTEL", address: null, sortOrder: 1, active: true, quickPickOrder: null, expectedUpdatedAt: "x" });
  assert.equal(sua.status, 410, sua.text);
  assert.equal(ma(sua), "da_xoa");
  const lan2 = await goi(w, QT, "POST", `/api/locations/${DD}/xoa`, {});
  assert.equal(lan2.status, 409, lan2.text);
  assert.equal(ma(lan2), "da_xoa");
  const khoi = (await ok(goi(w, SUP, "GET", "/api/locations/thung-rac"), 200, "khối Địa điểm")).json;
  assert.deepEqual(khoi.diaDiem.map((d: any) => ({ id: d.id, ma: d.ma, ten: d.ten, nguoiXoa: d.nguoiXoa, lyDo: d.lyDo })), [{ id: DD, ma: "DD_XOA_247", ten: "Điểm sẽ xoá", nguoiXoa: "Quản Trị Xoá", lyDo: "Nhập nhầm" }]);
  assert.equal(typeof khoi.diaDiem[0].xoaLuc, "string");
  assert.equal((await goi(w, SUP, "POST", `/api/locations/${DD}/khoi-phuc`, {})).status, 400, "khôi phục bắt buộc lý do");
  await ok(goi(w, SUP, "POST", `/api/locations/${DD}/khoi-phuc`, { lyDo: "Xoá nhầm" }), 200, "khôi phục");
  const sau = (await ok(goi(w, SALES, "GET", "/api/locations"), 200, "danh sách sau khôi phục")).json.locations as { id: string; active: boolean }[];
  assert.deepEqual(sau.filter((l) => l.id === DD).map((l) => l.active), [false], "hiện lại, vẫn ngưng dùng");
  assert.equal(w.q("SELECT count(*) AS n FROM audit_log WHERE target_id = ? AND action = 'location_restored'", DD)[0].n, 1);
  const lai = await goi(w, SUP, "POST", `/api/locations/${DD}/khoi-phuc`, { lyDo: "Lần hai" });
  assert.equal(lai.status, 409, lai.text);
  assert.equal(ma(lai), "khong_o_thung_rac");
  assert.deepEqual((await ok(goi(w, SUP, "GET", "/api/locations/thung-rac"), 200, "khối sau khôi phục")).json.diaDiem, []);
});

test("Xoá địa điểm đã ngưng dùng sẵn: không ghi thêm dòng «sửa địa điểm» vào nhật ký", async () => {
  const { w, run } = setup();
  run("UPDATE loc_location SET active = 0 WHERE id = ?", DD);
  await ok(goi(w, QT, "POST", `/api/locations/${DD}/xoa`, {}), 200, "xoá");
  assert.deepEqual(dong(w, "SELECT action FROM audit_log WHERE target_id = ?", DD).map((r: any) => r.action), ["location_trashed"]);
  assert.deepEqual(dong(w, "SELECT reason FROM loc_location_trash WHERE location_id = ?", DD), [{ reason: null }], "để trống lý do");
});

test("Xoá địa điểm còn chặng của đơn chưa xong (tiêu chí 4) ⇒ 409 con_vuong mã dd_chang_don, không ghi gì, địa điểm vẫn đang dùng", async () => {
  const { w } = setup();
  await ok(lapDon(w, [OUT(DD)]), 201, "lập đơn");
  const r = await goi(w, QT, "POST", `/api/locations/${DD}/xoa`, { lyDo: "Thử" });
  assert.equal(r.status, 409, r.text);
  assert.deepEqual(r.json.vuong.map((v: any) => v.ma), ["dd_chang_don"]);
  assert.match(r.json.error.message, /Còn 1 /);
  assert.deepEqual(dong(w, "SELECT active FROM loc_location WHERE id = ?", DD), [{ active: 1 }]);
  assert.equal(w.q("SELECT count(*) AS n FROM loc_location_trash")[0].n, 0);
});

test("R7 của đơn (ADR-0247 Đ7 — lớp chặn chặng là máy chủ): chọn MỚI địa điểm đã xoá ⇒ 400; đơn cũ đang giữ điểm đó vẫn sửa giờ đón được, vẫn hiện tên; đổi sang điểm đã xoá ⇒ 400", async () => {
  const { w, run } = setup();
  const don = (await ok(lapDon(w, [OUT(DD2)]), 201, "lập đơn")).json.order;
  await ok(goi(w, SALES, "POST", `/api/orders/${don.id}/status`, { status: "confirmed" }), 200, "xác nhận");
  xoaThang(run, DD2);
  const moi = await lapDon(w, [OUT(DD2)]);
  assert.equal(moi.status, 400, `đơn mới chọn địa điểm đã xoá: ${moi.text}`);
  const doc = (await ok(goi(w, SALES, "GET", `/api/orders/${don.id}`), 200, "đọc đơn")).json.order;
  const chang = doc.services[0].legs[0];
  assert.equal(chang.pickupLabel, "Khách sạn của đơn cũ", "đơn cũ vẫn hiện tên");
  const giu = { pickupDate: chang.pickupDate, pickupTime: "07:15", pickupLocationId: DD2, pickupPlace: "", dropoffLocationId: chang.dropoffLocationId, dropoffPlace: "" };
  await ok(goi(w, SALES, "PUT", `/api/orders/${don.id}/legs/${chang.id}`, { expectedUpdatedAt: chang.updatedAt, leg: giu }), 200, "đơn cũ đổi giờ, giữ điểm đã xoá");
  const doc2 = (await ok(goi(w, SALES, "GET", `/api/orders/${don.id}`), 200, "đọc lại")).json.order;
  const chang2 = doc2.services[0].legs[0];
  assert.equal(chang2.pickupTime, "07:15");
  // Đơn cũ đổi nơi đón SANG một điểm khác đã xoá ⇒ từ chối (chỉ điểm chặng đang giữ mới được miễn).
  xoaThang(run, DD);
  const doiTra = { ...giu, pickupLocationId: DD };
  const r = await goi(w, SALES, "PUT", `/api/orders/${don.id}/legs/${chang2.id}`, { expectedUpdatedAt: chang2.updatedAt, leg: doiTra });
  assert.equal(r.status, 400, `đổi nơi đón sang điểm đã xoá: ${r.text}`);
});
