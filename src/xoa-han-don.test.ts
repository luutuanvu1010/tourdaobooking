// «XOÁ HẲN» ĐƠN (ADR-0288) qua ROUTE THẬT trên khung thử (SQLite dựng từ migrations): quyền, PIN, chứng từ, mất sạch dòng ở MỌI bảng, dòng gốc rỗng, sổ xoá, tiền tính lại, mã giao dịch
// không dùng lại được phần đã mất, đơn dính tiền, đơn khác không đổi, kiểm dữ liệu 0 vi phạm. Tên người, SĐT là GIẢ.
import { test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { CHECKS, demViPham } from "../scripts/audit-checks.mjs";
import { A, ACC, ADM, B, H, INTERN, LAI, PARTNER, SUP, inDays, setup, svc } from "../tests/audit/xac-nhan-khung.mjs";
import { seedStaff } from "../tests/audit/harness.mjs";
import { hashPin } from "./modules/staff/password.ts";

type W = ReturnType<typeof setup>;
const PIN = "246810";
const BAM = await hashPin(PIN);
function dung(): W {
  const w = setup();
  w.sqlite.prepare("UPDATE staff SET pin_hash = ?").run(BAM);
  w.sqlite.prepare("UPDATE stf_permission SET valid_to_at = valid_from_at WHERE staff_id = ? AND permission_type_code = 'PARTNER'").run(LAI); // tài khoản lai của khung là vi phạm R-LC-1c có chủ ý
  return w;
}
const ok = async (p: Promise<{ status: number; text: string; json: any }>, ma: number, viec: string) => {
  const r = await p;
  assert.equal(r.status, ma, `${viec}: ${r.text}`);
  return r;
};
async function donThu(w: W, soTien = 0): Promise<{ id: string; ma: string; tong: number }> {
  const r = await ok(w.call("POST", "/api/orders", { as: A, body: { customerName: "Khách Xoá Hẳn", customerPhone: "0912345678", customerNote: "Dặn riêng", services: [svc("ZB1", inDays(0))], handlerStaffId: H } }), 201, "lập đơn");
  await ok(w.call("POST", `/api/orders/${r.json.order.id}/status`, { as: A, body: { status: "confirmed" } }), 200, "xác nhận");
  if (soTien > 0) await ok(w.call("POST", `/api/orders/${r.json.order.id}/payments`, { as: A, body: { soTien, hinhThuc: "CASH", nguoiThu: "toi" } }), 201, "thu tiền");
  return { id: r.json.order.id, ma: r.json.order.orderCode, tong: Number(w.q("SELECT total FROM orders WHERE id = ?", r.json.order.id)[0].total) };
}
const xoa = (w: W, id: string) => ok(w.call("POST", `/api/orders/${id}/xoa`, { as: SUP, body: { lyDo: "Đơn thử" } }), 200, "xoá");
const xoaHan = (w: W, ids: string[], as = SUP, them: Record<string, unknown> = {}) => w.call("POST", "/api/orders/xoa-han", { as, body: { ids, lyDo: "Dọn đơn thử", pin: PIN, xacNhanChungTu: true, ...them } });

/** Mọi bảng có cột mang mã đơn (theo tên cột) hoặc mã dòng con của đơn: đếm dòng còn trỏ tới `ids`. Lấy từ lược đồ nên bảng mới không lọt. */
function conDauVet(w: W, ids: readonly string[]): string[] {
  const bang = (w.q("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite%'") as { name: string }[]).map((r) => r.name);
  const ds = JSON.stringify(ids);
  const ra: string[] = [];
  for (const b of bang) {
    if (["audit_log", "ord_purge_log", "ord_order_trash", "lg_lan_gui"].includes(b)) continue;
    for (const c of w.q(`PRAGMA table_info("${b}")`) as { name: string; type: string }[]) {
      if (b === "orders" && c.name === "id") continue;
      const n = Number(w.q(`SELECT count(*) AS n FROM "${b}" WHERE "${c.name}" IN (SELECT value FROM json_each(?))`, ds)[0].n);
      if (n > 0) ra.push(`${b}.${c.name}: ${n}`);
    }
  }
  return ra;
}
/** Mã mọi dòng con của đơn trước khi xoá (để tìm con trỏ mồ côi sau khi xoá). */
function maCon(w: W, id: string): string[] {
  const bang = (w.q("SELECT m.name FROM sqlite_master m WHERE m.type = 'table' AND EXISTS (SELECT 1 FROM pragma_table_info(m.name) WHERE name = 'order_id') AND EXISTS (SELECT 1 FROM pragma_table_info(m.name) WHERE name = 'id')") as { name: string }[]).map((r) => r.name);
  return bang.filter((b) => !["audit_log", "ord_order_trash"].includes(b)).flatMap((b) => (w.q(`SELECT id FROM "${b}" WHERE order_id = ?`, id) as { id: string }[]).map((r) => r.id));
}
function viPham(w: W): string[] {
  return CHECKS.filter((c: any) => c.level === "fail").flatMap((c: any) => {
    const n = demViPham(c, w.sqlite.prepare(c.sql.replace(/\s+/g, " ").trim()).all());
    return n > 0 ? [`${c.code}: ${n}`] : [];
  });
}

test("tiêu chí 1, 3: Toàn quyền xoá hẳn đơn có tiền — mọi bảng sạch, dòng gốc chỉ còn mã, nhật ký cũ nguyên, sổ xoá một dòng, kiểm dữ liệu 0 vi phạm; đơn khác không đổi", async () => {
  const w = dung();
  const x = await donThu(w, 200000);
  const y = await donThu(w, 300000);
  assert.deepEqual(viPham(w), [], "đối chứng trước khi xoá");
  await xoa(w, x.id);
  const con = maCon(w, x.id);
  assert.ok(con.length >= 4, `chống bài rỗng: ${con.length} dòng con`);
  const nhatKy = w.q("SELECT id, action, detail FROM audit_log WHERE order_id = ? ORDER BY id", x.id);
  const soY = w.q("SELECT * FROM bil_debt_line WHERE order_id = ? ORDER BY id", y.id);
  const r = await ok(xoaHan(w, [x.id]), 200, "xoá hẳn");
  assert.deepEqual(r.json, { daXoa: [{ id: x.id, maDon: x.ma }], boQua: [] });
  assert.deepEqual(conDauVet(w, [x.id, ...con]), [], "không bảng nào còn trỏ tới đơn hay dòng con của đơn");
  const goc = w.q("SELECT * FROM orders WHERE id = ?", x.id)[0];
  assert.equal(goc.order_code, x.ma);
  assert.ok(goc.purged_at);
  assert.deepEqual([goc.customer_name, goc.customer_phone, goc.customer_note, goc.total, goc.booker_party_id, goc.status, goc.staff_id], ["", "", null, 0, null, "cancelled", SUP]);
  const sau = w.q("SELECT id, action, detail FROM audit_log WHERE order_id = ? ORDER BY id", x.id);
  for (const n of nhatKy) assert.ok(sau.some((s: any) => s.id === n.id && s.detail === n.detail), "nhật ký cũ giữ nguyên");
  assert.equal(sau.length, nhatKy.length + 1);
  assert.equal(sau.find((s: any) => s.action === "order_purged").detail, `${x.ma} · Dọn đơn thử`);
  const so = w.q("SELECT * FROM ord_purge_log");
  assert.equal(so.length, 1);
  assert.deepEqual([so[0].order_id, so[0].purged_by, so[0].trashed_by, so[0].had_money, so[0].document_confirmed, so[0].closed_periods], [x.id, SUP, SUP, 1, 1, "[]"]);
  const dem = JSON.parse(so[0].row_counts);
  assert.equal(dem.bil_payment_receipt, 1);
  assert.ok(dem.order_item >= 1 && dem.order_service === 1);
  assert.ok(!/Khách Xoá Hẳn|0912345678|200000/.test(JSON.stringify(so[0])), "sổ xoá không mang nội dung đơn");
  assert.equal(w.q("SELECT count(*) AS n FROM ord_purge_ticket")[0].n, 0, "không còn vé xoá sau lô");
  assert.deepEqual(w.q("SELECT * FROM bil_debt_line WHERE order_id = ? ORDER BY id", y.id), soY, "sổ của đơn khác không đổi");
  assert.deepEqual(viPham(w), []);
});

test("tiêu chí 3: sau khi xoá hẳn — rời trang «Dữ liệu đã xoá», mở thẳng 410 kể cả Toàn quyền, không khôi phục, không xoá hẳn lần hai, không ghi mới vào đơn", async () => {
  const w = dung();
  const x = await donThu(w);
  await xoa(w, x.id);
  await ok(xoaHan(w, [x.id]), 200, "xoá hẳn");
  assert.deepEqual((await ok(w.call("GET", "/api/orders/thung-rac", { as: SUP }), 200, "trang")).json.don, []);
  for (const duong of [`/api/orders/${x.id}`, `/api/orders/${x.id}/money`]) {
    const r = await w.call("GET", duong, { as: SUP });
    assert.ok([404, 410].includes(r.status), `${duong}: ${r.status} ${r.text}`);
    assert.ok(!r.text.includes(x.ma));
  }
  assert.notEqual((await w.call("POST", `/api/orders/${x.id}/khoi-phuc`, { as: SUP, body: { lyDo: "Lấy lại đơn" } })).status, 200);
  const lai = await ok(xoaHan(w, [x.id]), 200, "lần hai");
  assert.deepEqual([lai.json.daXoa.length, lai.json.boQua.length], [0, 1]);
  assert.throws(() => w.sqlite.prepare("INSERT INTO bil_outside_refund (id, order_id, kind_code, amount, reason, occurred_date, created_at, updated_at) VALUES ('a', ?, 'x', 1, 'x', '2026-01-01', 'x', 'x')").run(x.id), /da_xoa/);
});

test("tiêu chí 1: chỉ Toàn quyền và Quản trị; Quản trị xem được khối đơn và xoá hẳn được đơn có tiền nhưng không «Khôi phục»", async () => {
  const w = dung();
  const x = await donThu(w, 100000);
  await xoa(w, x.id);
  const QL = "12121212-1212-4212-8212-121212121212"; // Quản lý bán hàng có «Quyền xoá»: đưa được đơn vào «Dữ liệu đã xoá» nhưng không xoá hẳn
  seedStaff(w.sqlite, { id: QL, phone: "0900000012", name: "Quản Lý", perms: ["SALES", "SALES_MANAGER", "DATA_TRASH"] });
  for (const as of [A, B, H, ACC, PARTNER, INTERN, QL]) {
    assert.equal((await xoaHan(w, [x.id], as)).status, 403, as);
    assert.equal((await w.call("POST", "/api/orders/xoa-han/xem-truoc", { as, body: { ids: [x.id] } })).status, 403, as);
  }
  assert.equal((await ok(w.call("GET", "/api/orders/thung-rac", { as: ADM }), 200, "Quản trị xem khối đơn")).json.don.length, 1);
  assert.equal((await w.call("GET", "/api/parties/thung-rac", { as: ADM })).status, 200, "ADR-0291: Quản trị xem mọi khối");
  assert.equal((await w.call("GET", "/api/staff/thung-rac", { as: ADM })).status, 403, "trừ khối tài khoản");
  assert.equal((await w.call("POST", `/api/orders/${x.id}/khoi-phuc`, { as: ADM, body: { lyDo: "Thử khôi phục" } })).status, 403);
  assert.equal((await ok(xoaHan(w, [x.id], ADM), 200, "Quản trị xoá hẳn")).json.daXoa.length, 1);
});

test("tiêu chí 6: sai PIN, thiếu lý do, thiếu xác nhận chứng từ, đơn chưa «Xoá» — không dòng nào mất", async () => {
  const w = dung();
  const x = await donThu(w, 100000);
  const chua = await ok(xoaHan(w, [x.id]), 200, "đơn đang mở");
  assert.deepEqual([chua.json.daXoa.length, chua.json.boQua.length], [0, 1]);
  await xoa(w, x.id);
  assert.equal((await xoaHan(w, [x.id], SUP, { pin: "111111" })).status, 401);
  assert.equal((await xoaHan(w, [x.id], SUP, { lyDo: "" })).status, 400);
  assert.equal((await xoaHan(w, [x.id], SUP, { xacNhanChungTu: false })).json.error.code, "chua_xac_nhan_chung_tu");
  assert.equal((await xoaHan(w, [x.id, x.id])).status, 400);
  assert.equal(w.q("SELECT count(*) AS n FROM bil_payment_receipt WHERE order_id = ?", x.id)[0].n, 1);
  assert.equal(w.q("SELECT purged_at FROM orders WHERE id = ?", x.id)[0].purged_at, null);
});

test("tiêu chí 2, 4: xoá nhiều đơn một lượt; tổng đã thu giảm đúng phần của đơn bị xoá; mã đơn lớn nhất trong ngày không cấp lại", async () => {
  const w = dung();
  const giu = await donThu(w, 300000);
  const x = await donThu(w, 100000);
  const y = await donThu(w, 50000);
  const thu = () => Number(w.q("SELECT COALESCE(sum(amount), 0) AS n FROM bil_payment_receipt WHERE reverses_id IS NULL")[0].n);
  assert.equal(thu(), 450000);
  await xoa(w, x.id); await xoa(w, y.id);
  const xem = await ok(w.call("POST", "/api/orders/xoa-han/xem-truoc", { as: SUP, body: { ids: [x.id, y.id] } }), 200, "xem trước");
  assert.deepEqual(new Map(xem.json.don.map((d: any) => [d.id, d.daThu])), new Map([[x.id, 100000], [y.id, 50000]]));
  assert.equal((await ok(xoaHan(w, [x.id, y.id]), 200, "xoá hẳn hai đơn")).json.daXoa.length, 2);
  assert.equal(thu(), 300000);
  const moi = await donThu(w);
  assert.ok(![giu.ma, x.ma, y.ma].includes(moi.ma) && moi.ma > y.ma, `${moi.ma} phải sau ${y.ma}`);
  assert.deepEqual(viPham(w), []);
});

test("R-VH-XOA-8 không đếm dòng rỗng của đơn đã xoá hẳn, dù điểm đến gán lại đang ở «Dữ liệu đã xoá» (bản chạy thật 26/12/2026: 91 cảnh báo giả)", async () => {
  const w = dung();
  // Điểm đến có mã đứng đầu bảng chữ, đã tắt và đã xoá: đúng dòng mà lô xoá hẳn gán cho đơn rỗng.
  const cot = w.q("SELECT * FROM loc_destination LIMIT 1")[0] as Record<string, unknown>;
  const moi = { ...cot, code: "DD_AAAAAAAA", name: "Điểm cũ", active: 0, ...("is_default" in cot ? { is_default: 0 } : {}) };
  w.sqlite.prepare(`INSERT INTO loc_destination (${Object.keys(moi).join(",")}) VALUES (${Object.keys(moi).map(() => "?").join(",")})`).run(...(Object.values(moi) as any[]));
  w.sqlite.prepare("INSERT INTO loc_destination_trash (id, destination_code, deleted_at, deleted_by, created_at, updated_at) VALUES ('dau-cu', 'DD_AAAAAAAA', '2026-01-01T00:00:00.000Z', ?, '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z')").run(SUP);
  const c = CHECKS.find((k: any) => k.code === "R-VH-XOA-8") as any;
  const dem = () => demViPham(c, w.sqlite.prepare(c.sql.replace(/\s+/g, " ").trim()).all());
  const x = await donThu(w);
  await xoa(w, x.id);
  assert.equal(dem(), 0, "đối chứng");
  await ok(xoaHan(w, [x.id]), 200, "xoá hẳn");
  assert.equal(w.q("SELECT destination_code FROM orders WHERE id = ?", x.id)[0].destination_code, "DD_AAAAAAAA", "chống bài rỗng: đúng tình huống");
  assert.equal(dem(), 0);
});
