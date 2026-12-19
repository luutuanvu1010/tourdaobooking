// ADR-0278 (chủ duyệt 2026-12-19) — «Duyệt trả sau» lúc kho còn thiếu vé ở dịch vụ «Cần kiểm vé» đã được bấm «Còn vé»; hạn trả chụp khi đơn giữ đủ vé. Chạy ứng dụng THẬT trên
// SQLite tạm của khung thử (tests/audit/xac-nhan-khung.mjs). Số thứ tự «bài N» là của mục «Bài kiểm» trong ADR-0278; lưới cơ sở dữ liệu (bài 12) ở src/duyet-tra-sau-cho-ve-csdl.test.ts,
// luật thuần ở src/shared/duyet-tra-sau-cho-ve.test.ts. Tên người, SĐT là GIẢ.
// Đơn mẫu: Bán hàng An lập giùm đối tác, ZA1 (Có vé, gắn «Cần kiểm vé») 2 người lớn × 500.000 đ; hoa hồng 50.000 đ / khách ⇒ «Công nợ còn lại» 900.000 đ; kho 0 vé.
import { test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { app, seedStaff } from "../tests/audit/harness.mjs";
import { A, ACC, ADM, B, PARTNER, SUP, datCo, inDays, setup, svc } from "../tests/audit/xac-nhan-khung.mjs";
import { CHECKS, demViPham } from "../scripts/audit-checks.mjs";
import { tacNhan } from "./shared/permissions.ts";

const QL = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1"; // Quản lý bán hàng (kèm Bán hàng — ADR-0169)
const BEN = `pty-${PARTNER}`;
const NO = 900_000;
const CS = { bat: true, tranDon: 10_000_000, tranDoiTac: 10_000_000, gioTra: 24, gioAnHan: 0 };
const LY_DO = "đối tác quen, chờ vé Vinpearl về kho";
const GIO = 3_600_000;
const PNG = (n: number) => { const u = new Uint8Array(40); u.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d, 0x49, 0x48, 0x44, 0x52, 0, 0, n, n]); return u; };
type W = ReturnType<typeof setup>;

async function dung(cs: Record<string, unknown> = CS): Promise<W> {
  const w = setup({});
  seedStaff(w.sqlite, { id: QL, phone: "0900000031", name: "Quản Lý", perms: ["SALES", "SALES_MANAGER"] });
  const m = await w.call("POST", "/api/pricing/hoa-hong", { as: ACC, body: { doiTuong: { loai: "VAI", code: "TRAVEL_AGENCY" }, phamVi: "ALL", kieu: "PER_PAX", moiKhach: 50_000, tuNgay: "2026-01-01" } });
  assert.equal(m.status, 201, m.text);
  assert.equal((await w.call("POST", "/api/tra-sau/chinh-sach-duyet", { as: SUP, body: cs })).status, 201);
  return w;
}
let soLo = 0;
async function nhapKho(w: W, soVe: number): Promise<void> {
  const goc = ++soLo * 50;
  const lo = await w.call("POST", "/api/ve/lo", { as: ADM, body: { catalogCode: "ZA1", nhomKhach: "ADULT", tenSanPham: "Vinpearl có ăn" } });
  assert.equal(lo.status, 201, lo.text);
  const ve = Array.from({ length: soVe }, (_x, i) => ({ noiDung: Buffer.from(PNG((goc + i) % 250 + 1)).toString("base64"), maVe: `BI.MAT.${goc}.${i}`, tuNgay: "2026-01-01", denNgay: "2027-12-31" }));
  for (let i = 0; i < ve.length; i += 3) {
    const me = ve.slice(i, i + 3);
    assert.equal((await w.call("POST", `/api/ve/lo/${lo.json.loId}/ve`, { as: ADM, body: { ve: me } })).json?.themDuoc, me.length);
  }
  assert.equal((await w.call("POST", `/api/ve/lo/${lo.json.loId}/xac-nhan`, { as: ADM, body: {} })).status, 200);
}
/** Đơn ZA1 (đã gắn «Cần kiểm vé») An lập giùm đối tác ⇒ «Gửi kiểm vé» ⇒ Bình bấm «Còn vé, xác nhận đơn». */
async function donConVe(w: W, services = [svc("ZA1", inDays(3))]): Promise<string> {
  const r = await w.call("POST", "/api/orders", { as: A, body: { customerName: "Khách Thử", customerPhone: "0912345678", services, bookerPartyId: BEN } });
  assert.equal(r.status, 201, r.text);
  const id = r.json.order.id as string;
  const g = await w.call("POST", `/api/orders/${id}/gui-xac-nhan`, { as: A, body: {} });
  assert.equal(g.status, 201, g.text);
  const v = (await w.call("GET", `/api/orders/${id}`, { as: B })).json;
  const c = await w.call("POST", `/api/orders/${id}/quyet-dinh`, { as: B, body: { ketQua: "CON_VE", yeuCauId: v.xacNhan.yeuCau.id, updatedAt: v.order.updatedAt } });
  assert.equal(c.status, 200, c.text);
  return id;
}
const duyet = (w: W, id: string, as: string = QL) => w.call("POST", `/api/tra-sau/don/${id}/duyet`, { as, body: { lyDo: LY_DO } });
const dong = (w: W, id: string) => w.q("SELECT status, payment_term, credit_due_at, credit_grace_until, credit_due_date, updated_at FROM orders WHERE id = ?", id)[0] as Record<string, string | null>;
const ma = (r: { json?: { error?: { code?: string } } }) => r.json?.error?.code;
const noTraSau = async (w: W) => ((await w.call("GET", `/api/tra-sau/han-muc/${BEN}/don`, { as: ACC })).json.don as { orderId: string; no: number; hanTra: string | null }[]);
const MAY = tacNhan("TINH_HAN_KHI_DU_VE");
const chupHanChoVeDinhGio = (db: unknown, hoi: unknown, nguoi: unknown, bayGio: string): Promise<number> => app.chupHanChoVeDinhGio(db, hoi, nguoi, bayGio);
const hoiTu = (w: W, thieu: boolean, ngayDi: string | null) => async (_id: string) => ({ thieu, ngayDiThieuSomNhat: thieu ? ngayDi : null });

test("bài 1, 2: duyệt lúc kho 0 vé ⇒ Trả sau, hạn trống, nợ 900.000 đ; lô 2 vé vào kho ⇒ hạn = lúc cấp bù + 24 giờ, nhật ký ghi người xác nhận lô; cấp lại không đổi hạn", async () => {
  const w = await dung();
  datCo(w, "SERVICE", "ZA1", true);
  const id = await donConVe(w);
  const r = await duyet(w, id);
  assert.equal(r.status, 200, r.text);
  assert.deepEqual([r.json.hanTra, r.json.hetAnHan, r.json.no], [null, null, NO]);
  assert.deepEqual({ ...dong(w, id), updated_at: undefined }, { status: "confirmed", payment_term: "CREDIT", credit_due_at: null, credit_grace_until: null, credit_due_date: null, updated_at: undefined });
  assert.equal(w.q("SELECT awaiting_tickets FROM ord_credit_approval WHERE order_id = ?", id)[0].awaiting_tickets, 1);
  assert.match(w.q("SELECT detail FROM audit_log WHERE action = 'credit_order_approved' AND order_id = ?", id)[0].detail, /Hạn trả: tính khi đủ vé/);
  assert.deepEqual((await noTraSau(w)).map((x) => [x.orderId, x.no, x.hanTra]), [[id, NO, null]]);
  // Không quá hạn, không nhắc: kiểm dữ liệu không báo đơn này (R-CRD-1, R-CRD-4, R-CRD-8 và luật mới).
  const crd = (CHECKS as { code: string; sql: string }[]).filter((c) => c.code.startsWith("R-CRD-"));
  for (const c of crd) assert.equal(demViPham(c, w.sqlite.prepare(c.sql.replace(/\s+/g, " ").trim()).all()), 0, c.code);
  // Lùi hạn ở đơn chưa có hạn ⇒ 409 câu riêng.
  const lui = await w.call("POST", `/api/tra-sau/don/${id}/an-han`, { as: SUP, body: { hanMoi: new Date(Date.now() + 99 * GIO).toISOString(), lyDo: "thử" } });
  assert.equal(lui.status, 409, lui.text);
  assert.equal(ma(lui), "chua_co_han_tra");
  const truoc = Date.now();
  await nhapKho(w, 2);
  const d = dong(w, id);
  assert.ok(d.credit_due_at, "đã chụp hạn");
  const han = Date.parse(d.credit_due_at!);
  assert.ok(han >= truoc + 24 * GIO - 5 && han <= Date.now() + 24 * GIO + 5, `hạn ${d.credit_due_at}`);
  assert.equal(d.credit_grace_until, d.credit_due_at); // ân hạn 0 giờ
  const nk = w.q("SELECT staff_id, agent_code, detail FROM audit_log WHERE action = 'credit_due_set_on_tickets' AND order_id = ?", id) as { staff_id: string; agent_code: string | null; detail: string }[];
  assert.equal(nk.length, 1);
  assert.deepEqual([nk[0]!.staff_id, nk[0]!.agent_code], [ADM, null]);
  assert.doesNotMatch(nk[0]!.detail, /09\d{8}|@/);
  assert.equal((await w.call("POST", "/api/ve/cap", { as: ADM, body: { orderId: id } })).status < 500, true);
  assert.equal(dong(w, id).credit_due_at, d.credit_due_at);
  assert.equal(w.q("SELECT COUNT(*) AS n FROM audit_log WHERE action = 'credit_due_set_on_tickets'")[0].n, 1);
});

test("bài 3: lô chỉ 1 vé ⇒ giữ 1/2, hạn vẫn trống", async () => {
  const w = await dung();
  datCo(w, "SERVICE", "ZA1", true);
  const id = await donConVe(w);
  assert.equal((await duyet(w, id)).status, 200);
  await nhapKho(w, 1);
  assert.equal(w.q("SELECT COUNT(*) AS n FROM vdt_allocation WHERE order_id = ? AND released_at IS NULL", id)[0].n, 1);
  assert.equal(dong(w, id).credit_due_at, null);
});

test("bài 3b (Đ2 mục 3, đường sửa số khách): giữ 1/2 vé, bớt còn 1 khách ⇒ đơn đủ vé ⇒ có hạn ngay, người làm là người sửa", async () => {
  const w = await dung();
  datCo(w, "SERVICE", "ZA1", true);
  const id = await donConVe(w);
  assert.equal((await duyet(w, id)).status, 200);
  await nhapKho(w, 1);
  assert.equal(dong(w, id).credit_due_at, null);
  const dv = w.q("SELECT id FROM order_service WHERE order_id = ?", id)[0].id as string;
  const truoc = Date.now();
  const bot = await w.call("POST", `/api/orders/${id}/money-edit`, { as: ADM, body: { lyDo: "BOT_NGUOI", services: [{ id: dv, pax: { adult: 1, child: 0, senior: 0, infant: 0 } }] } });
  assert.equal(bot.status, 200, bot.text);
  const han = dong(w, id).credit_due_at;
  assert.ok(han && Date.parse(han) >= truoc + 24 * GIO - 5 && Date.parse(han) <= Date.now() + 24 * GIO + 5, `hạn ${han}`);
  assert.equal(w.q("SELECT staff_id FROM audit_log WHERE action = 'credit_due_set_on_tickets' AND order_id = ?", id)[0].staff_id, ADM);
});

test("bài 4: thiếu ở dịch vụ «Có vé» không cần kiểm vé ⇒ don_thieu_ve; xác nhận thẳng trước khi gắn cờ ⇒ don_chua_con_ve", async () => {
  const w = await dung();
  datCo(w, "SERVICE", "ZA1", true);
  w.sqlite.exec("INSERT INTO ctl_service_ticket_flag (id, scope, code, has_ticket, valid_from_at, created_at, updated_at) VALUES ('co-ve-zb1', 'SERVICE', 'ZB1', 1, '2026-01-01T00:00:00.000Z', '2026-01-01', '2026-01-01')");
  const tron = await donConVe(w, [svc("ZA1", inDays(3)), svc("ZB1", inDays(3))]);
  const r = await duyet(w, tron);
  assert.equal(r.status, 409, r.text);
  assert.equal(ma(r), "don_thieu_ve");
  // Đơn ZA1 xác nhận thẳng lúc ZA1 chưa gắn cờ, rồi mới gắn ⇒ không có «Còn vé» ⇒ don_chua_con_ve.
  const w2 = await dung();
  const n = await w2.call("POST", "/api/orders", { as: A, body: { customerName: "Khách Thử", customerPhone: "0912345678", services: [svc("ZA1", inDays(3))], bookerPartyId: BEN } });
  const id = n.json.order.id as string;
  assert.equal((await w2.call("POST", `/api/orders/${id}/status`, { as: A, body: { status: "confirmed" } })).status, 200);
  datCo(w2, "SERVICE", "ZA1", true);
  const r2 = await duyet(w2, id);
  assert.equal(r2.status, 409, r2.text);
  assert.equal(ma(r2), "don_chua_con_ve");
  assert.equal(dong(w2, id).payment_term, "PREPAID");
});

test("bài 4 (ca ba): «Còn vé» của yêu cầu mở lúc dịch vụ chưa gắn cờ ⇒ don_chua_con_ve", async () => {
  const w = await dung();
  // Yêu cầu xác nhận mở vì ZB1 (Không vé) gắn «Cần kiểm vé»; lúc «Còn vé» ZA1 chưa gắn cờ; gắn cờ ZA1 SAU đó.
  datCo(w, "SERVICE", "ZB1", true);
  const id = await donConVe(w, [svc("ZA1", inDays(3)), svc("ZB1", inDays(3))]);
  datCo(w, "SERVICE", "ZA1", true, new Date().toISOString());
  const r = await duyet(w, id);
  assert.equal(r.status, 409, r.text);
  assert.equal(ma(r), "don_chua_con_ve");
});

test("bài 5, 6: nợ của đơn chờ vé tính vào trần mỗi đối tác; đơn chờ vé không chặn lần duyệt khác của đối tác", async () => {
  const w = await dung({ ...CS, tranDoiTac: 1_000_000, tranDon: 1_000_000 });
  datCo(w, "SERVICE", "ZA1", true);
  const mot = await donConVe(w);
  assert.equal((await duyet(w, mot)).status, 200);
  const hai = await donConVe(w);
  const r = await duyet(w, hai);
  assert.equal(r.status, 409, r.text);
  assert.equal(ma(r), "vuot_tran_doi_tac"); // 900.000 + 900.000 > 1.000.000 dù đơn một chưa có vé
  const w2 = await dung();
  datCo(w2, "SERVICE", "ZA1", true);
  const a = await donConVe(w2);
  assert.equal((await duyet(w2, a)).status, 200);
  const b = await donConVe(w2);
  assert.equal((await duyet(w2, b)).status, 200, "đơn chờ vé không phải đơn quá hạn");
});

test("bài 7, 8, 8b: lượt Cron — đơn đã hết thiếu (gỡ ô «Có vé») ⇒ hạn từ lúc quét; tới 00:00 ngày đi vẫn thiếu ⇒ hạn 00:00 ngày đi + 24 giờ; đơn huỷ bỏ qua; nhật ký mang mã tác nhân", async () => {
  const w = await dung();
  datCo(w, "SERVICE", "ZA1", true);
  const ngayDi = inDays(3);
  const het = await donConVe(w);
  const toi = await donConVe(w);
  const huy = await donConVe(w);
  for (const id of [het, toi, huy]) assert.equal((await duyet(w, id)).status, 200);
  const h = await w.call("POST", `/api/orders/${huy}/status`, { as: ADM, body: { status: "cancelled", lyDo: "KHACH_DOI_Y" } });
  assert.equal(h.status, 200, h.text);
  assert.equal((await noTraSau(w)).some((x) => x.orderId === huy), false, "đơn huỷ hết nợ");
  // Lượt 1: kho vé trả lời «không còn thiếu» cho đơn `het`, «còn thiếu, ngày đi …» cho các đơn khác; bây giờ chưa tới ngày đi.
  const bayGio = new Date().toISOString();
  const hoi = (id: string) => (id === het ? hoiTu(w, false, null)(id) : hoiTu(w, true, ngayDi)(id));
  assert.equal(await chupHanChoVeDinhGio(w.env.DB, hoi, MAY, bayGio), 1);
  assert.equal(dong(w, het).credit_due_at, new Date(Date.parse(bayGio) + 24 * GIO).toISOString());
  assert.equal(dong(w, toi).credit_due_at, null);
  // Lượt 2: 00:05 giờ Việt Nam ngày đi, đơn `toi` vẫn thiếu ⇒ mốc gốc 00:00 ngày đi.
  const dau = Date.parse(`${ngayDi}T00:00:00.000+07:00`);
  assert.equal(await chupHanChoVeDinhGio(w.env.DB, hoi, MAY, new Date(dau + 5 * 60_000).toISOString()), 1);
  assert.equal(dong(w, toi).credit_due_at, new Date(dau + 24 * GIO).toISOString());
  assert.equal(dong(w, huy).credit_due_at, null, "đơn huỷ bỏ qua");
  const nk = w.q("SELECT staff_id, agent_code FROM audit_log WHERE action = 'credit_due_set_on_tickets' ORDER BY rowid") as { staff_id: string | null; agent_code: string }[];
  assert.deepEqual(nk.map((x) => [x.staff_id, x.agent_code]), [[null, "TINH_HAN_KHI_DU_VE"], [null, "TINH_HAN_KHI_DU_VE"]]);
  // Hàm hỏi can() trước khi đọc / ghi: Bán hàng không giữ ô của tác nhân ⇒ bị từ chối.
  await assert.rejects(chupHanChoVeDinhGio(w.env.DB, hoi, { id: A, permissions: ["SALES"] }, bayGio), (e: Error) => e.name === "TuChoiQuyen");
});

test("bài 8 (ca duyệt đúng ngày đi): mốc gốc là lúc duyệt, không phải 00:00 ngày đi; lưới cơ sở dữ liệu không huỷ câu chụp", async () => {
  const w = await dung();
  datCo(w, "SERVICE", "ZA1", true);
  const id = await donConVe(w);
  assert.equal((await duyet(w, id)).status, 200);
  const lucDuyet = w.q("SELECT created_at FROM ord_credit_approval WHERE order_id = ?", id)[0].created_at as string;
  // Cron chạy lúc ngày đi đã qua 00:00 mà lúc duyệt muộn hơn 00:00 ngày đi đó (giả lập: ngày đi = hôm nay giờ VN, lúc duyệt là bây giờ).
  const homNay = new Date(Date.parse(lucDuyet) + 7 * GIO).toISOString().slice(0, 10);
  const hoi = async () => ({ thieu: true, ngayDiThieuSomNhat: homNay });
  assert.equal(await chupHanChoVeDinhGio(w.env.DB, hoi, MAY, new Date(Date.parse(lucDuyet) + 60_000).toISOString()), 1);
  assert.equal(dong(w, id).credit_due_at, new Date(Date.parse(lucDuyet) + 24 * GIO).toISOString());
});

test("bài 13: R-CRD-9 báo đơn chờ vé đã qua ngày đi mà còn trống hạn; lượt Cron chụp xong thì hết báo", async () => {
  const w = await dung();
  datCo(w, "SERVICE", "ZA1", true);
  const id = await donConVe(w);
  assert.equal((await duyet(w, id)).status, 200);
  const r9 = (CHECKS as { code: string; sql: string }[]).find((c) => c.code === "R-CRD-9")!;
  const dem = () => demViPham(r9, w.sqlite.prepare(r9.sql.replace(/\s+/g, " ").trim()).all());
  assert.equal(dem(), 0, "ngày đi chưa tới");
  w.sqlite.prepare("UPDATE order_service SET depart_date = ? WHERE order_id = ?").run(inDays(-2), id); // giả lập: Cron không chạy tới quá ngày đi
  assert.equal(dem(), 1);
  const ngayDi = inDays(-2);
  assert.equal(await chupHanChoVeDinhGio(w.env.DB, async () => ({ thieu: true, ngayDiThieuSomNhat: ngayDi }), MAY, new Date().toISOString()), 1);
  assert.equal(dem(), 0);
});
