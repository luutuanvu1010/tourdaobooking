// Đặc tả 2026-12-08-xem-tung-ve-cua-don: GET /api/ve/don/:orderId/tung-ve — từng vé ĐƠN ĐANG GIỮ (số sê-ri, tình trạng) kèm lượt quét «đã dùng» chưa bỏ (giờ, người quét, mã lượt
// để bỏ). Chỉ người thấy Kho vé (ve.kho.manage / ve.phat-hanh). Chuỗi gỡ: bỏ lượt quét → huỷ đơn → xoá — qua ứng dụng THẬT (khung thử dieu-phoi-khung, SQLite tạm).
import { test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { ACC, ADM, DRIVER, FIELD, SALES, SUP, batDongHo, don, setup } from "../../../tests/audit/dieu-phoi-khung.mjs";

const PNG = (n: number) => { const u = new Uint8Array(40); u.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d, 0x49, 0x48, 0x44, 0x52, 0, 0, n, n]); return Buffer.from(u).toString("base64"); };
const AT = "2026-01-01T00:00:00.000Z";
const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const MA_TD = /TD1\.[A-Z2-7]{26}/;

async function chuanBi() {
  const w = setup();
  w.sqlite.prepare("INSERT INTO ctl_service_ticket_source (id, code, source, valid_from_at, created_at, updated_at) VALUES (?, 'ZA1', 'TOUR_DAO', ?, ?, ?)").run(crypto.randomUUID(), AT, AT, AT);
  const lo = await w.call("POST", "/api/ve/lo", { as: ACC, body: { catalogCode: "ZA1", nhomKhach: "ADULT", tenSanPham: "Tour đảo", nguon: "TOUR_DAO", soVeDuKien: 4 } });
  assert.equal(lo.status, 201, lo.text);
  const ve = Array.from({ length: 4 }, (_x, i) => ({ noiDung: PNG(i + 1), maVe: "TD1." + B32[i]!.repeat(26), tuNgay: "2027-01-01", denNgay: "2027-12-31", soSeri: lo.json.soSeri[i] }));
  assert.equal((await w.call("POST", `/api/ve/lo/${lo.json.loId}/ve`, { as: ACC, body: { ve } })).json.themDuoc, 4);
  assert.equal((await w.call("POST", `/api/ve/lo/${lo.json.loId}/xac-nhan`, { as: ACC, body: {} })).status, 200);
  const d = await don(w, { soNguoi: 2 });
  const tong = (await w.call("GET", `/api/orders/${d.id}`, { as: SALES })).json.order.total as number;
  assert.equal((await w.call("POST", `/api/orders/${d.id}/payments`, { as: ADM, body: { soTien: tong, hinhThuc: "CASH", nguoiThu: "cong_ty" } })).status, 201);
  assert.equal((await w.call("POST", "/api/ve/giao", { as: SALES, body: { orderId: d.id, requestId: crypto.randomUUID() } })).status, 200);
  const giu = w.q("SELECT t.serial AS serial, t.ticket_code AS ma FROM vdt_allocation a JOIN vdt_ticket t ON t.id = a.ticket_id WHERE a.order_id = ? AND a.released_at IS NULL ORDER BY a.slot_no", d.id) as { serial: string; ma: string }[];
  const q = await w.call("POST", "/api/ve/quet", { as: FIELD, body: { ma: giu[0]!.ma } });
  assert.equal(q.json.ghi, "DA_TINH", q.text);
  return { w, d, giu };
}
const tungVe = (w: any, as: string, id: string) => w.call("GET", `/api/ve/don/${id}/tung-ve`, { as });

test("từng vé của đơn: vé đã dùng kèm giờ quét, người quét, mã lượt; vé đã gửi chưa dùng không có lượt; không lộ mã vé", async () => {
  const tat = batDongHo();
  try {
    const { w, d, giu } = await chuanBi();
    const r = await tungVe(w, SUP, d.id);
    assert.equal(r.status, 200, r.text);
    assert.equal(r.json.trangThaiDon, "confirmed");
    assert.equal(r.json.boLuotDuoc, true);
    assert.equal(r.json.ve.length, 2);
    const [a, b] = [giu[0]!.serial, giu[1]!.serial].map((s) => r.json.ve.find((v: any) => v.soSeri === s));
    assert.equal(a.tinhTrang, "DA_DUNG");
    assert.ok(a.luot?.id && a.luot.luc, "vé đã dùng có mã lượt và giờ quét");
    assert.equal(typeof a.luot.nguoi, "string");
    assert.equal(a.nguon, "TOUR_DAO");
    assert.equal(b.tinhTrang, "DA_GUI");
    assert.equal(b.luot, undefined);
    assert.deepEqual(r.json.luotLe, []);
    assert.doesNotMatch(r.text, MA_TD);
    assert.doesNotMatch(r.text, /ticket_code|storage_key/);
  } finally { tat(); }
});

test("từng vé của đơn: chỉ người thấy Kho vé; Kế toán xem được nhưng không bỏ được lượt quét; mã đơn sai ⇒ 404", async () => {
  const tat = batDongHo();
  try {
    const { w, d } = await chuanBi();
    assert.equal((await tungVe(w, FIELD, d.id)).status, 403);
    assert.equal((await tungVe(w, DRIVER, d.id)).status, 403);
    const k = await tungVe(w, ACC, d.id);
    assert.equal(k.status, 200, k.text);
    assert.equal(k.json.boLuotDuoc, false);
    assert.equal((await tungVe(w, ADM, d.id)).json.boLuotDuoc, true);
    assert.equal((await tungVe(w, SUP, crypto.randomUUID())).status, 404);
    assert.equal((await tungVe(w, SUP, "khong-phai-ma")).status, 404);
  } finally { tat(); }
});

test("chuỗi gỡ của Quản trị hệ thống: huỷ đơn bị chặn vì vé đã dùng ⇒ bỏ lượt (mã từ danh sách từng vé) ⇒ huỷ ⇒ xoá được; lượt giữ dấu đã bỏ, vé đã gửi thành Đã huỷ", async () => {
  const tat = batDongHo();
  try {
    const { w, d, giu } = await chuanBi();
    const huy = () => w.call("POST", `/api/orders/${d.id}/status`, { as: SUP, body: { status: "cancelled", lyDo: "OTHER", ghiChu: "Xoá nhiều đơn" } });
    const h1 = await huy();
    assert.equal(h1.status, 409, h1.text);
    assert.equal(h1.json.error.code, "don_co_ve_da_dung");
    const ds = (await tungVe(w, SUP, d.id)).json;
    for (const v of ds.ve) if (v.luot) assert.equal((await w.call("POST", `/api/ve/quet/${v.luot.id}/bo`, { as: SUP, body: { lyDo: "Xoá nhiều đơn: bỏ lượt quét để huỷ đơn" } })).status, 200);
    const sau = (await tungVe(w, SUP, d.id)).json;
    assert.ok(sau.ve.every((v: any) => v.luot === undefined && v.tinhTrang !== "DA_DUNG"));
    assert.equal((await huy()).status, 200);
    assert.equal((await tungVe(w, SUP, d.id)).json.ve.length, 0, "huỷ đơn trả hết vé");
    const x = await w.call("POST", `/api/orders/${d.id}/xoa`, { as: SUP, body: { lyDo: "" } });
    assert.equal(x.status, 200, x.text);
    const l = w.q("SELECT voided_at, voided_by, void_reason FROM vdt_scan")[0];
    assert.ok(l.voided_at && l.voided_by === SUP && /Xoá nhiều đơn/.test(l.void_reason), "lượt quét còn nguyên, mang dấu đã bỏ");
    for (const v of giu) assert.equal(w.q("SELECT status FROM vdt_ticket WHERE serial = ?", v.serial)[0].status, "VOID", "vé đã gửi khách thành Đã huỷ, không về kho");
  } finally { tat(); }
});
