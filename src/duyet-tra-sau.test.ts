// ADR-0273 (chủ duyệt 2026-12-17) — lệnh «Duyệt trả sau» cho từng đơn, chạy qua ứng dụng THẬT trên SQLite tạm của khung thử (tests/audit/xac-nhan-khung.mjs): lập đơn, giữ vé,
// đặt chính sách, duyệt, xem vé, sửa tăng. Số thứ tự «bài kiểm N» là của mục «Bài kiểm» trong ADR. Bài 13 (lưới cơ sở dữ liệu) ở src/modules/orders/duyet-tra-sau-csdl.test.ts;
// phần biên của hai mức trần ở src/shared/duyet-tra-sau.test.ts. Tên người, SĐT là GIẢ.
// Đơn mẫu: Bán hàng An lập giùm đối tác, 2 người lớn × 500.000 đ = 1.000.000 đ; hoa hồng 50.000 đ / khách ⇒ giá đại lý 450.000 đ ⇒ «Công nợ còn lại» 900.000 đ.
import { test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { seedStaff } from "../tests/audit/harness.mjs";
import { A, ACC, ADM, B, H, INTERN, LAI, PARTNER, SUP, inDays, setup, svc } from "../tests/audit/xac-nhan-khung.mjs";
import { CHECKS, demViPham } from "../scripts/audit-checks.mjs";

const QL = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1"; // Quản lý bán hàng (kèm Bán hàng — ADR-0169)
const DT2 = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2"; // đối tác thứ hai
const BEN = `pty-${PARTNER}`;
const NO = 900_000;
const CS = { bat: true, tranDon: 5_000_000, tranDoiTac: 10_000_000, gioTra: 72, gioAnHan: 24 };
const LY_DO = "đối tác quen, hẹn chuyển khoản thứ Hai";
const GIO = 3_600_000;
const PNG = (n: number) => { const u = new Uint8Array(40); u.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d, 0x49, 0x48, 0x44, 0x52, 0, 0, n, n]); return u; };
type W = ReturnType<typeof setup>;
type Tuy = Parameters<typeof setup>[0];

async function dung(tuy: Tuy = {}, soVe = 20): Promise<W> {
  const w = setup(tuy);
  seedStaff(w.sqlite, { id: QL, phone: "0900000031", name: "Quản Lý", perms: ["SALES", "SALES_MANAGER"] });
  seedStaff(w.sqlite, { id: DT2, phone: "0900000032", name: "Đối Tác Hai", perms: ["PARTNER"] });
  const m = await w.call("POST", "/api/pricing/hoa-hong", { as: ACC, body: { doiTuong: { loai: "VAI", code: "TRAVEL_AGENCY" }, phamVi: "ALL", kieu: "PER_PAX", moiKhach: 50_000, tuNgay: "2026-01-01" } });
  assert.equal(m.status, 201, m.text);
  if (soVe > 0) await nhapKho(w, soVe);
  return w;
}
let soLo = 0;
async function nhapKho(w: W, soVe: number): Promise<void> {
  const goc = ++soLo * 50;
  const lo = await w.call("POST", "/api/ve/lo", { as: ADM, body: { catalogCode: "ZA1", nhomKhach: "ADULT", tenSanPham: "Tour đảo" } });
  assert.equal(lo.status, 201, lo.text);
  const ve = Array.from({ length: soVe }, (_x, i) => ({ noiDung: Buffer.from(PNG((goc + i) % 250 + 1)).toString("base64"), maVe: `BI.MAT.${goc}.${i}`, tuNgay: "2026-01-01", denNgay: "2027-12-31" }));
  for (let i = 0; i < ve.length; i += 3) { // nhập từng mẻ nhỏ (route giới hạn cỡ mỗi lần gửi)
    const me = ve.slice(i, i + 3);
    const r = await w.call("POST", `/api/ve/lo/${lo.json.loId}/ve`, { as: ADM, body: { ve: me } });
    assert.equal(r.json?.themDuoc, me.length, r.text);
  }
  assert.equal((await w.call("POST", `/api/ve/lo/${lo.json.loId}/xac-nhan`, { as: ADM, body: {} })).status, 200);
}
const datChinhSach = (w: W, cs: Record<string, unknown> = CS, as: string = SUP) => w.call("POST", "/api/tra-sau/chinh-sach-duyet", { as, body: cs });
/** Đơn Thanh toán ngay do nhân viên lập giùm bên đặt `ben`, đã xác nhận (máy giữ vé ngay sau xác nhận nếu kho có). */
async function don(w: W, as: string = A, extra: Record<string, unknown> = {}, ben: string | null = BEN): Promise<string> {
  const r = await w.call("POST", "/api/orders", { as, body: { customerName: "Khách Thử", customerPhone: "0912345678", services: [svc("ZA1", inDays(3))], ...(ben ? { bookerPartyId: ben } : {}), ...extra } });
  assert.equal(r.status, 201, r.text);
  const id = r.json.order.id as string;
  const x = await w.call("POST", `/api/orders/${id}/status`, { as, body: { status: "confirmed" } });
  assert.equal(x.status, 200, x.text);
  return id;
}
const duyet = (w: W, id: string, as: string, body: Record<string, unknown> = { lyDo: LY_DO }) => w.call("POST", `/api/tra-sau/don/${id}/duyet`, { as, body });
const dong = (w: W, id: string) => w.q("SELECT status, payment_term, credit_due_at, credit_grace_until, credit_basis, updated_at FROM orders WHERE id = ?", id)[0] as Record<string, string | null>;
const veGiu = (w: W, id: string) => (w.q("SELECT a.id FROM vdt_allocation a WHERE a.order_id = ? AND a.released_at IS NULL", id) as { id: string }[]).map((x) => x.id);
const moAnh = async (w: W, id: string, as: string = ADM): Promise<number> => (await w.call("GET", `/api/ve/anh/${veGiu(w, id)[0]}`, { as })).status;
const chiTiet = async (w: W, id: string, as: string) => (await w.call("GET", `/api/orders/${id}`, { as })).json as { duyetTraSau?: true; traSau?: { no: number; theoDuyet?: { nguoiDuyet: string; lyDo: string; tuDuyet: boolean } } | null; order: { paymentTerm: string; hanTra: string | null } };
const noTraSau = async (w: W, ben = BEN) => ((await w.call("GET", `/api/tra-sau/han-muc/${ben}/don`, { as: ACC })).json.don as { orderId: string; no: number; coSo: string }[]);
const ma = (r: { json?: { error?: { code?: string } } }) => r.json?.error?.code;

test("bài kiểm 1: chưa có chính sách, hoặc chính sách đang tắt ⇒ mọi vai nhận 409; trang đơn không có cờ cho nút", async () => {
  const w = await dung();
  const id = await don(w);
  for (const as of [A, QL, ACC, ADM, SUP]) {
    const r = await duyet(w, id, as);
    assert.equal(r.status, 409, r.text);
    assert.equal(ma(r), "duyet_tra_sau_tat");
    assert.equal((await chiTiet(w, id, as)).duyetTraSau, undefined);
  }
  assert.equal((await datChinhSach(w, { ...CS, bat: false })).status, 201);
  assert.equal(ma(await duyet(w, id, SUP)), "duyet_tra_sau_tat");
  assert.equal((await chiTiet(w, id, SUP)).duyetTraSau, undefined);
  assert.equal(dong(w, id).payment_term, "PREPAID");
  assert.equal(w.q("SELECT COUNT(*) AS n FROM ord_credit_approval")[0].n, 0);
  // Bật lại ⇒ cờ có cho người duyệt được, không có cho người không duyệt được.
  assert.equal((await datChinhSach(w)).status, 201);
  assert.equal((await chiTiet(w, id, A)).duyetTraSau, true);
  assert.equal((await chiTiet(w, id, B)).duyetTraSau, undefined);
  assert.equal((await chiTiet(w, id, PARTNER)).duyetTraSau, undefined);
});

test("bài kiểm 2: Bán hàng lập đơn bấm duyệt, có lý do ⇒ đơn thành Trả sau, hạn trả từ lúc duyệt, vé mở, có dòng duyệt và nhật ký, không có dòng sổ mới", async () => {
  const w = await dung();
  assert.equal((await datChinhSach(w)).status, 201);
  const id = await don(w, B); // Bình lập; Quản lý bán hàng duyệt ⇒ không phải tự duyệt
  assert.equal(veGiu(w, id).length, 2);
  assert.equal(await moAnh(w, id), 403); // trước khi duyệt: đơn Thanh toán ngay chưa thu, vé khoá
  const soTruoc = w.q("SELECT (SELECT COUNT(*) FROM bil_debt_line) AS dong, (SELECT COUNT(*) FROM bil_payment_receipt) AS thu")[0];
  const truoc = Date.now();
  const r = await duyet(w, id, QL);
  assert.equal(r.status, 200, r.text);
  assert.equal(r.json.no, NO);
  const d = dong(w, id);
  assert.equal(d.payment_term, "CREDIT");
  assert.equal(d.credit_basis, null); // đơn theo duyệt nhận ra bằng dòng duyệt, cột loại để trống
  const luc = Date.parse(d.updated_at!);
  assert.ok(luc >= truoc - 5 && luc <= Date.now() + 5);
  assert.equal(Date.parse(d.credit_due_at!), luc + 72 * GIO);
  assert.equal(Date.parse(d.credit_grace_until!), luc + (72 + 24) * GIO);
  assert.deepEqual([r.json.hanTra, r.json.hetAnHan], [d.credit_due_at, d.credit_grace_until]);
  const no = await noTraSau(w);
  assert.deepEqual(no.map((x) => [x.orderId, x.no, x.coSo]), [[id, NO, "APPROVAL"]]);
  assert.equal(await moAnh(w, id), 200);
  assert.deepEqual({ ...w.q("SELECT reason, debt_amount, order_ceiling, party_ceiling, term_hours, grace_hours, self_approved, created_by FROM ord_credit_approval WHERE order_id = ?", id)[0] },
    { reason: LY_DO, debt_amount: NO, order_ceiling: 5_000_000, party_ceiling: 10_000_000, term_hours: 72, grace_hours: 24, self_approved: 0, created_by: QL });
  const nk = w.q("SELECT staff_id, detail FROM audit_log WHERE action = 'credit_order_approved' AND order_id = ?", id) as { staff_id: string; detail: string }[];
  assert.equal(nk.length, 1);
  assert.equal(nk[0]!.staff_id, QL);
  assert.match(nk[0]!.detail, /công nợ 900\.000 ₫ · trần mỗi đơn 5\.000\.000 ₫ · trần mỗi đối tác 10\.000\.000 ₫ · trả trong 72 giờ, ân hạn 24 giờ .* · lý do: đối tác quen/);
  assert.doesNotMatch(nk[0]!.detail, /09\d{8}|@/);
  assert.deepEqual({ ...w.q("SELECT (SELECT COUNT(*) FROM bil_debt_line) AS dong, (SELECT COUNT(*) FROM bil_payment_receipt) AS thu")[0] }, { ...soTruoc });
  // Trang đơn: văn phòng thấy ai duyệt và lý do; cờ nút hết (đơn đã là Trả sau).
  const ct = await chiTiet(w, id, ACC);
  assert.equal(ct.order.paymentTerm, "CREDIT");
  assert.equal(ct.duyetTraSau, undefined);
  assert.deepEqual(ct.traSau?.theoDuyet && { ...ct.traSau.theoDuyet, luc: undefined }, { nguoiDuyet: "Quản Lý", lyDo: LY_DO, tuDuyet: false, luc: undefined });
  // Tài khoản Đối tác: thấy «Trả sau» và hạn trả; không thấy tên người duyệt, lý do.
  const dt = await chiTiet(w, id, PARTNER);
  assert.equal(dt.order.paymentTerm, "CREDIT");
  assert.equal(dt.order.hanTra, d.credit_due_at);
  assert.equal(dt.traSau?.theoDuyet, undefined);
  assert.doesNotMatch(JSON.stringify(dt), /Quản Lý|hẹn chuyển khoản|5000000|10000000/);
  // Người không có ô duyệt (Hướng dẫn viên được giao đơn, Thực tập) không nhận tên người duyệt, lý do — lý do là chữ tự do.
  const giao = await w.call("PUT", `/api/orders/${id}/handler`, { as: ADM, body: { staffId: H } });
  assert.equal(giao.status, 200, giao.text);
  const hdv = await w.call("GET", `/api/orders/${id}`, { as: H });
  assert.equal(hdv.status, 200, hdv.text);
  assert.equal(hdv.json.traSau?.theoDuyet, undefined);
  for (const as of [H, INTERN]) assert.doesNotMatch((await w.call("GET", `/api/orders/${id}`, { as })).text, /hẹn chuyển khoản|Quản Lý/, as);
  // Duyệt lần hai ⇒ 409 mã riêng.
  assert.equal(ma(await duyet(w, id, QL)), "don_da_tra_sau");
});

test("bài kiểm 3: quyền — Bán hàng không lập, không phụ trách 403; Đối tác, Hướng dẫn viên, Thực tập 403; tài khoản lai Đối tác + Bán hàng 403; bốn vai còn lại 200 trên đơn bất kỳ", async () => {
  const w = await dung();
  assert.equal((await datChinhSach(w)).status, 201);
  const cuaAn = await don(w, A);
  for (const as of [B, PARTNER, H, INTERN, LAI]) assert.equal((await duyet(w, cuaAn, as)).status, 403, as);
  // Tài khoản lai LÀ NGƯỜI LẬP vẫn không duyệt được vì giữ quyền Đối tác (đổi người lập thẳng ở CSDL: tài khoản giữ quyền Đối tác không lập giùm bên đặt khác được).
  const cuaLai = await don(w, A, {}, `pty-${DT2}`);
  w.sqlite.prepare("UPDATE orders SET staff_id = ? WHERE id = ?").run(LAI, cuaLai);
  assert.equal(w.q("SELECT staff_id FROM orders WHERE id = ?", cuaLai)[0].staff_id, LAI);
  assert.equal((await duyet(w, cuaLai, LAI)).status, 403);
  assert.equal((await chiTiet(w, cuaLai, LAI)).duyetTraSau, undefined);
  assert.equal(dong(w, cuaAn).payment_term, "PREPAID");
  for (const as of [QL, ACC, ADM, SUP]) {
    const id = await don(w, A, {}, `pty-${DT2}`);
    const r = await duyet(w, id, as);
    assert.equal(r.status, 200, `${as} ${r.text}`);
  }
  // Bán hàng ĐANG PHỤ TRÁCH đơn người khác lập (ADR-0142) duyệt được.
  const cuaAn2 = await don(w, A);
  assert.equal((await duyet(w, cuaAn2, B)).status, 403);
  const g = await w.call("PUT", `/api/orders/${cuaAn2}/ban-hang`, { as: ADM, body: { staffId: B } });
  assert.equal(g.status, 200, g.text);
  assert.equal((await duyet(w, cuaAn2, B)).status, 200);
});

test("bài kiểm 4: người lập tự duyệt ⇒ qua, cờ tự duyệt bật ở dòng duyệt, nhật ký và trang đơn; người khác duyệt ⇒ cờ tắt", async () => {
  const w = await dung();
  assert.equal((await datChinhSach(w)).status, 201);
  const tu = await don(w, A);
  assert.equal((await duyet(w, tu, A)).status, 200);
  assert.equal(w.q("SELECT self_approved FROM ord_credit_approval WHERE order_id = ?", tu)[0].self_approved, 1);
  assert.match(w.q("SELECT detail FROM audit_log WHERE action = 'credit_order_approved' AND order_id = ?", tu)[0].detail as string, / · tự duyệt · /);
  assert.equal((await chiTiet(w, tu, ADM)).traSau?.theoDuyet?.tuDuyet, true);
  const khac = await don(w, A, {}, `pty-${DT2}`);
  assert.equal((await duyet(w, khac, ACC)).status, 200);
  assert.equal(w.q("SELECT self_approved FROM ord_credit_approval WHERE order_id = ?", khac)[0].self_approved, 0);
  assert.doesNotMatch(w.q("SELECT detail FROM audit_log WHERE action = 'credit_order_approved' AND order_id = ?", khac)[0].detail as string, /tự duyệt/);
});

test("bài kiểm 5: trần mỗi đơn — công nợ hơn trần một đồng 409, đúng bằng trần thì qua", async () => {
  const w = await dung();
  const id = await don(w);
  assert.equal((await datChinhSach(w, { ...CS, tranDon: NO - 1 })).status, 201);
  const r = await duyet(w, id, ACC);
  assert.equal(r.status, 409);
  assert.equal(ma(r), "vuot_tran_don");
  assert.match(r.json.error.message, /900\.000 ₫.*899\.999 ₫/);
  assert.equal((await datChinhSach(w, { ...CS, tranDon: NO })).status, 201);
  assert.equal((await duyet(w, id, ACC)).status, 200);
});

test("bài kiểm 6: trần mỗi đối tác tính cả đơn đang duyệt; đối tác trả bớt thì duyệt được", async () => {
  const w = await dung();
  assert.equal((await datChinhSach(w, { ...CS, tranDon: 1_000_000, tranDoiTac: 1_500_000 })).status, 201);
  const d1 = await don(w);
  assert.equal((await duyet(w, d1, ACC)).status, 200);
  const d2 = await don(w);
  const r = await duyet(w, d2, ACC);
  assert.equal(r.status, 409, r.text);
  assert.equal(ma(r), "vuot_tran_doi_tac"); // 900.000 + 900.000 > 1.500.000
  // Đối tác khác không bị ảnh hưởng: trần tính theo TỪNG đối tác.
  const d3 = await don(w, A, {}, `pty-${DT2}`);
  assert.equal((await duyet(w, d3, ACC)).status, 200);
  // Đối tác trả 400.000 đ cho đơn thứ nhất (Kế toán ghi «Công ty thu») ⇒ nợ theo duyệt còn 500.000 đ ⇒ 500.000 + 900.000 ≤ 1.500.000.
  const t = await w.call("POST", `/api/orders/${d1}/payments`, { as: ACC, body: { soTien: 400_000, hinhThuc: "CASH", nguoiThu: "cong_ty" } });
  assert.equal(t.status, 201, t.text);
  assert.equal((await noTraSau(w)).find((x) => x.orderId === d1)?.no, 500_000);
  assert.equal((await duyet(w, d2, ACC)).status, 200);
});

test("bài kiểm 7: đơn mới giữ 1/2 vé ⇒ 409 câu thiếu vé; vé vào kho, máy cấp bù đủ ⇒ duyệt được; đơn không có dịch vụ «Có vé» ⇒ duyệt được", async () => {
  const w = await dung({}, 1);
  assert.equal((await datChinhSach(w)).status, 201);
  const id = await don(w);
  assert.equal(veGiu(w, id).length, 1);
  const r = await duyet(w, id, ACC);
  assert.equal(r.status, 409, r.text);
  assert.equal(ma(r), "don_thieu_ve");
  assert.match(r.json.error.message, /thiếu vé/);
  assert.equal(dong(w, id).payment_term, "PREPAID");
  await nhapKho(w, 3); // lô vào kho ⇒ máy cấp bù cho đơn đang thiếu
  if (veGiu(w, id).length < 2) assert.equal((await w.call("POST", "/api/ve/cap", { as: ADM, body: { orderId: id } })).status, 200);
  assert.equal(veGiu(w, id).length, 2);
  assert.equal((await duyet(w, id, ACC)).status, 200);
  // ZB1 không «Có vé»: 2 × 300.000 − 2 × 50.000 = 500.000 đ công nợ.
  const r2 = await w.call("POST", "/api/orders", { as: A, body: { customerName: "Khách Thử", customerPhone: "0912345678", services: [svc("ZB1", inDays(3))], bookerPartyId: `pty-${DT2}` } });
  const khongVe = r2.json.order.id as string;
  assert.equal((await w.call("POST", `/api/orders/${khongVe}/status`, { as: A, body: { status: "confirmed" } })).status, 200);
  const k = await duyet(w, khongVe, ACC);
  assert.equal(k.status, 200, k.text);
  assert.equal(k.json.no, 500_000);
});

test("bài kiểm 7 (đường từ chối kín): không tiêm, hoặc đọc vé lỗi ⇒ 503, không duyệt; không tiêm cổng tiền ⇒ 503", async () => {
  for (const tuy of [{ khongTiemDuyet: "donDuVe" }, { tiemNemLoi: "donDuVe" }, { khongTiemDuyet: "kiemDuyetTraSau" }] as Tuy[]) {
    const w = await dung(tuy);
    assert.equal((await datChinhSach(w)).status, 201);
    const id = await don(w);
    const r = await duyet(w, id, ACC);
    assert.equal(r.status, 503, `${JSON.stringify(tuy)} ${r.text}`);
    assert.equal(ma(r), "duyet_tra_sau_chua_dung_duoc");
    assert.equal(dong(w, id).payment_term, "PREPAID");
    assert.equal(w.q("SELECT COUNT(*) AS n FROM ord_credit_approval")[0].n, 0);
  }
});

test("bài kiểm 8: mỗi ca không duyệt được nhận 409 với mã riêng", async () => {
  const w = await dung();
  assert.equal((await datChinhSach(w)).status, 201);
  // đơn nháp (người lập bấm)
  const nhap = (await w.call("POST", "/api/orders", { as: A, body: { customerName: "Khách Thử", customerPhone: "0912345678", services: [svc("ZA1", inDays(3))], bookerPartyId: BEN } })).json.order.id as string;
  assert.equal(ma(await duyet(w, nhap, A)), "don_con_nhap");
  assert.equal((await duyet(w, nhap, ACC)).status, 404); // nháp là riêng tư với người không lập (ADR-0135)
  // đơn huỷ
  const huy = await don(w);
  const h = await w.call("POST", `/api/orders/${huy}/status`, { as: ADM, body: { status: "cancelled", lyDo: "KHACH_DOI_Y" } });
  assert.equal(h.status, 200, h.text);
  assert.equal(dong(w, huy).status, "cancelled");
  assert.equal(ma(await duyet(w, huy, ACC)), "don_da_huy");
  // đơn đã là Trả sau (đối tác có hạn mức lập đơn Trả sau)
  assert.equal((await w.call("POST", "/api/tra-sau/han-muc", { as: SUP, body: { partyId: `pty-${DT2}`, hanMuc: 20_000_000, gioTra: 48, gioAnHan: 12, lyDo: "thử" } })).status, 201);
  const ts = await don(w, A, { paymentTerm: "CREDIT" }, `pty-${DT2}`);
  assert.equal(ma(await duyet(w, ts, ACC)), "don_da_tra_sau");
  // đơn «Trả lúc check-in»
  w.sqlite.prepare("INSERT INTO ord_checkin_service_rule (id, target_kind, target_code, allowed, valid_from, created_at, updated_at) VALUES ('ck-za1', 'SERVICE', 'ZA1', 1, ?, ?, ?)").run("2026-01-01T00:00:00.000Z", "2026-01-01T00:00:00.000Z", "2026-01-01T00:00:00.000Z");
  const ck = await don(w, A, { paymentTerm: "PREPAID", traLucCheckin: true });
  assert.equal(ma(await duyet(w, ck, ACC)), "don_tra_luc_checkin");
  // đơn đã thu đủ (Kế toán ghi «Công ty thu» đủ tiền)
  const du = await don(w);
  assert.equal((await w.call("POST", `/api/orders/${du}/payments`, { as: ACC, body: { soTien: 1_000_000, hinhThuc: "CASH", nguoiThu: "cong_ty" } })).status, 201);
  assert.equal(ma(await duyet(w, du, ACC)), "don_da_thu_du");
  // bên đặt chỉ mang loại «Khách lẻ» (đơn không chọn đối tác — ADR-0250: máy mở hồ sơ khách lẻ làm bên đặt): cổng tiền từ chối, khách lẻ không được duyệt trả sau
  const le = await don(w, A, {}, null);
  const rLe = await duyet(w, le, ACC);
  assert.equal(rLe.status, 409, rLe.text);
  assert.equal(ma(rLe), "ben_dat_khong_phai_doi_tac");
  // đơn KHÔNG mang dấu «đơn đối tác» (đơn cũ, dấu chụp 0 — gỡ khoá của dấu ở CSDL thử để dựng dữ liệu cũ)
  const cu = await don(w);
  w.sqlite.exec("DROP TRIGGER orders_booker_partner_snapshot_guard");
  w.sqlite.prepare("UPDATE orders SET booker_partner_snapshot = 0 WHERE id = ?").run(cu);
  assert.equal(ma(await duyet(w, cu, ACC)), "don_khong_phai_don_doi_tac");
  // đơn «Đối tác đã trả đủ»
  const giao = await don(w);
  w.sqlite.prepare("UPDATE orders SET delivered_at = ?, delivered_by = ? WHERE id = ?").run(new Date().toISOString(), SUP, giao);
  assert.equal(ma(await duyet(w, giao, ACC)), "order_delivered"); // cùng mã khoá chung của mọi route ghi sau «Đối tác đã trả đủ» (NT-F7)
  // Không ca nào để lại dòng duyệt.
  assert.equal(w.q("SELECT COUNT(*) AS n FROM ord_credit_approval")[0].n, 0);
});

test("bài kiểm 8 (tiếp): bên đặt chờ hậu kiểm, bên đặt có đơn Trả sau quá hạn ⇒ 409 mã riêng", async () => {
  const w = await dung();
  assert.equal((await datChinhSach(w)).status, 201);
  // Có đơn quá hạn: duyệt một đơn rồi đẩy hai mốc hạn về quá khứ.
  const cu = await don(w);
  assert.equal((await duyet(w, cu, ACC)).status, 200);
  w.sqlite.exec("DROP TRIGGER IF EXISTS orders_credit_due_forward_only");
  w.sqlite.prepare("UPDATE orders SET credit_due_at = ?, credit_grace_until = ? WHERE id = ?").run("2026-01-01T00:00:00.000Z", "2026-01-02T00:00:00.000Z", cu);
  const moi = await don(w);
  const q = await duyet(w, moi, ACC);
  assert.equal(q.status, 409, q.text);
  assert.equal(ma(q), "co_don_qua_han");
  // Chờ hậu kiểm (dấu của parties): đối tác hai.
  const hk = await don(w, A, {}, `pty-${DT2}`);
  w.sqlite.prepare("INSERT INTO pty_post_review_mark (id, party_id, kind, clears_id, created_at, created_by, updated_at, updated_by) VALUES ('hk-1', ?, 'SET', NULL, ?, 'may-thu', ?, 'may-thu')").run(`pty-${DT2}`, "2026-12-01T00:00:00.000Z", "2026-12-01T00:00:00.000Z");
  assert.equal(ma(await duyet(w, hk, ACC)), "cho_hau_kiem");
});

test("bài kiểm 9: thiếu lý do ⇒ 400, đơn không đổi", async () => {
  const w = await dung();
  assert.equal((await datChinhSach(w)).status, 201);
  const id = await don(w);
  for (const body of [{}, { lyDo: "" }, { lyDo: "   " }, { lyDo: 5 }, { lyDo: "x".repeat(501) }, { lyDo: "khách gọi 0905123456 xin nợ" }, { lyDo: "gửi biên lai về ke.toan@daily.vn" }]) {
    const r = await duyet(w, id, ACC, body);
    assert.equal(r.status, 400, JSON.stringify(body));
    assert.equal(ma(r), "invalid_input");
  }
  assert.equal(dong(w, id).payment_term, "PREPAID");
});

test("bài kiểm 10: hai lệnh duyệt cùng lúc cho hai đơn của một đối tác mà cộng lại vượt trần mỗi đối tác ⇒ đúng một lệnh qua", async () => {
  const w = await dung();
  assert.equal((await datChinhSach(w, { ...CS, tranDon: 1_000_000, tranDoiTac: 1_500_000 })).status, 201);
  const [d1, d2] = [await don(w), await don(w)];
  // Lệnh duyệt đơn 2 đã qua cổng (lúc kiểm, bên đặt chưa nợ theo duyệt); NGAY TRƯỚC lô ghi của nó, lệnh duyệt đơn 1 chạy trọn. Cộng lại 1.800.000 đ > trần 1.500.000 đ ⇒ lô của
  // đơn 2 phải thua ở câu gác phiên bản công nợ của bên đặt (cả lô lui: không dòng duyệt, đơn còn Thanh toán ngay).
  let chen = 0;
  w.chenTruocLo((stmts: { sql: string }[]) => stmts.some((x) => /INSERT INTO ord_credit_approval/.test(x.sql)), async () => {
    chen++;
    const r1 = await duyet(w, d1, ACC);
    assert.equal(r1.status, 200, r1.text);
  });
  const r2 = await duyet(w, d2, ADM);
  assert.equal(chen, 1, "lệnh chen phải chạy đúng một lần, giữa lúc kiểm và lúc ghi của lệnh thứ hai");
  assert.deepEqual([r2.status, ma(r2)], [409, "credit_version_stale"], r2.text);
  assert.equal(dong(w, d2).payment_term, "PREPAID");
  assert.deepEqual(w.q("SELECT order_id FROM ord_credit_approval").map((x: { order_id: string }) => x.order_id), [d1]);
  assert.equal(w.q("SELECT COUNT(*) AS n FROM orders WHERE payment_term = 'CREDIT'")[0].n, 1);
  assert.equal(w.q("SELECT COUNT(*) AS n FROM audit_log WHERE action = 'credit_order_approved'")[0].n, 1);
  assert.equal((await noTraSau(w)).reduce((t, x) => t + x.no, 0), NO); // tổng nợ theo duyệt không vượt trần 1.500.000 đ
  // Bấm lại sau khi thua: cổng thấy nợ theo duyệt 900.000 đ ⇒ từ chối vì vượt trần mỗi đối tác (không còn là lỗi «vừa thay đổi»).
  assert.equal(ma(await duyet(w, d2, ADM)), "vuot_tran_doi_tac");
});

const hanMucCua = async (w: W, ben = BEN) =>
  ((await w.call("GET", "/api/tra-sau/han-muc", { as: ACC })).json.danhSach as { partyId: string; hanMuc: number | null; dangNo: number; conDuocDung: number | null }[]).find((x) => x.partyId === ben);

test("bài kiểm 11: bên đặt có hạn mức ⇒ hạn trả theo số giờ của hạn mức; nợ theo duyệt trừ vào hạn mức; duyệt không xét hạn mức còn lại nên nợ có thể vượt hạn mức", async () => {
  const w = await dung();
  assert.equal((await datChinhSach(w)).status, 201);
  assert.equal((await w.call("POST", "/api/tra-sau/han-muc", { as: SUP, body: { partyId: BEN, hanMuc: 20_000_000, gioTra: 48, gioAnHan: 12, lyDo: "thử" } })).status, 201);
  const d1 = await don(w); // nhân viên lập, để Thanh toán ngay dù đối tác có hạn mức
  assert.equal((await duyet(w, d1, ACC)).status, 200);
  const x = dong(w, d1);
  const luc = Date.parse(x.updated_at!);
  assert.equal(Date.parse(x.credit_due_at!), luc + 48 * GIO); // theo hạn mức (48, 12), không theo chính sách (72, 24)
  assert.equal(Date.parse(x.credit_grace_until!), luc + (48 + 12) * GIO);
  assert.deepEqual({ ...w.q("SELECT term_hours, grace_hours FROM ord_credit_approval WHERE order_id = ?", d1)[0] }, { term_hours: 48, grace_hours: 12 });
  const h1 = await hanMucCua(w);
  assert.deepEqual([h1?.dangNo, h1?.conDuocDung], [NO, 20_000_000 - NO]); // 19.100.000 đ
  // Hạ hạn mức còn 1.000.000 đ ⇒ chỉ còn dùng được 100.000 đ; duyệt đơn 900.000 đ VẪN qua (còn trong hai mức trần).
  assert.equal((await w.call("POST", "/api/tra-sau/han-muc", { as: SUP, body: { partyId: BEN, hanMuc: 1_000_000, gioTra: 48, gioAnHan: 12, lyDo: "hạ thử" } })).status, 201);
  assert.equal((await hanMucCua(w))?.conDuocDung, 100_000);
  const d2 = await don(w);
  assert.equal((await duyet(w, d2, ACC)).status, 200);
  const h2 = await hanMucCua(w);
  assert.deepEqual([h2?.dangNo, h2?.conDuocDung], [2 * NO, 0]); // nợ 1.800.000 đ vượt hạn mức 1.000.000 đ ⇒ khả dụng về 0
  // Đơn Trả sau mới theo hạn mức của bên đặt bị từ chối «vượt hạn mức» cho tới khi nợ xuống dưới hạn mức.
  const moi = await w.call("POST", "/api/orders", { as: A, body: { customerName: "Khách Thử", customerPhone: "0912345678", services: [svc("ZA1", inDays(3))], bookerPartyId: BEN, paymentTerm: "CREDIT" } });
  assert.deepEqual([moi.status, ma(moi)], [409, "vuot_han_muc"], moi.text);
});

const themKhach = async (w: W, id: string, nguoiLon: number, as: string = ADM) => {
  const dv = w.q("SELECT id FROM order_service WHERE order_id = ?", id)[0].id as string;
  return w.call("POST", `/api/orders/${id}/money-edit`, { as, body: { lyDo: "THEM_NGUOI", services: [{ id: dv, pax: { adult: nguoiLon, child: 0, senior: 0, infant: 0 } }] } });
};

test("bài kiểm 12: sửa tăng ở đơn theo duyệt xét hai mức trần hiện hành, không xét hạn mức; đổi chính sách không đổi hạn của đơn đã duyệt", async () => {
  const w = await dung();
  assert.equal((await datChinhSach(w, { ...CS, tranDon: 2_000_000, tranDoiTac: 2_000_000 })).status, 201);
  const id = await don(w); // bên đặt KHÔNG có hạn mức
  assert.equal((await duyet(w, id, ACC)).status, 200);
  const han = dong(w, id);
  // Thêm 1 khách: phần tăng 500.000 đ (theo tổng đơn) ⇒ 900.000 + 500.000 ≤ 2.000.000 ⇒ qua, dù bên đặt không có hạn mức.
  const r1 = await themKhach(w, id, 3);
  assert.equal(r1.status, 200, r1.text);
  assert.equal((await noTraSau(w)).find((x) => x.orderId === id)?.no, 1_350_000); // 3 khách × giá đại lý 450.000 đ (tổng đơn hiệu lực 1.500.000 đ — cột total giữ số lúc xác nhận)
  // Thêm tiếp 2 khách: phần tăng 1.000.000 đ ⇒ 1.350.000 + 1.000.000 > 2.000.000 ⇒ 409, câu của văn phòng có số trần.
  const r2 = await themKhach(w, id, 5);
  assert.deepEqual([r2.status, ma(r2)], [409, "vuot_tran_don"], r2.text);
  assert.match(r2.json.error.message, /2\.000\.000 ₫/);
  // Bên đặt có hạn mức còn RỘNG mà phần tăng vượt trần duyệt ⇒ vẫn 409: đơn theo duyệt xét trần duyệt, không xét hạn mức.
  assert.equal((await w.call("POST", "/api/tra-sau/han-muc", { as: SUP, body: { partyId: BEN, hanMuc: 50_000_000, gioTra: 48, gioAnHan: 12, lyDo: "thử" } })).status, 201);
  const r3 = await themKhach(w, id, 5);
  assert.deepEqual([r3.status, ma(r3)], [409, "vuot_tran_don"], r3.text);
  // Công tắc tắt ⇒ không tăng được; giảm khách thì không qua cổng.
  assert.equal((await datChinhSach(w, { ...CS, bat: false })).status, 201);
  const r4 = await themKhach(w, id, 4);
  assert.deepEqual([r4.status, ma(r4)], [409, "duyet_tra_sau_tat"], r4.text);
  assert.equal((await themKhach(w, id, 2)).status, 200);
  // Toàn quyền đặt chính sách mới (giờ khác) ⇒ hai mốc hạn của đơn đã duyệt không đổi.
  assert.equal((await datChinhSach(w, { ...CS, gioTra: 1, gioAnHan: 0 })).status, 201);
  const sau = dong(w, id);
  assert.deepEqual([sau.credit_due_at, sau.credit_grace_until], [han.credit_due_at, han.credit_grace_until]);
  assert.deepEqual({ ...w.q("SELECT term_hours, grace_hours FROM ord_credit_approval WHERE order_id = ?", id)[0] }, { term_hours: 72, grace_hours: 24 });
});

test("bài kiểm 14: chính sách — chỉ Toàn quyền đặt; mỗi lần đặt thêm một dòng, dòng cũ nguyên; trần mỗi đơn lớn hơn trần mỗi đối tác ⇒ 400; ai xem được", async () => {
  const w = await dung({}, 0);
  for (const as of [ADM, ACC, QL, A, PARTNER, LAI]) assert.equal((await datChinhSach(w, CS, as)).status, 403, as);
  assert.equal(w.q("SELECT COUNT(*) AS n FROM bil_credit_approval_policy")[0].n, 0);
  for (const as of [ACC, ADM, QL, SUP]) {
    const r = await w.call("GET", "/api/tra-sau/chinh-sach-duyet", { as });
    assert.equal(r.status, 200, as);
    assert.deepEqual(r.json, { chinhSach: null, coQuyenDat: as === SUP });
  }
  for (const as of [A, B, H, INTERN, PARTNER, LAI]) assert.equal((await w.call("GET", "/api/tra-sau/chinh-sach-duyet", { as })).status, 403, as);
  const r1 = await datChinhSach(w);
  assert.equal(r1.status, 201, r1.text);
  const dau = { ...w.q("SELECT * FROM bil_credit_approval_policy")[0] };
  await new Promise((xong) => setTimeout(xong, 3)); // mốc hiệu lực là lúc lưu: hai lần lưu cách nhau ít nhất một mili giây
  const r2 = await datChinhSach(w, { bat: true, tranDon: 3_000_000, tranDoiTac: 6_000_000, gioTra: 24, gioAnHan: 0 });
  assert.equal(r2.status, 201, r2.text);
  const tat = w.q("SELECT * FROM bil_credit_approval_policy ORDER BY effective_at") as Record<string, unknown>[];
  assert.equal(tat.length, 2);
  assert.deepEqual({ ...tat[0] }, dau); // dòng cũ nguyên
  const xem = (await w.call("GET", "/api/tra-sau/chinh-sach-duyet", { as: ACC })).json;
  assert.deepEqual({ ...xem.chinhSach, hieuLucTu: undefined }, { bat: true, tranDon: 3_000_000, tranDoiTac: 6_000_000, gioTra: 24, gioAnHan: 0, hieuLucTu: undefined });
  assert.equal(xem.coQuyenDat, false);
  for (const sai of [{ ...CS, tranDon: 10_000_001 }, { ...CS, tranDon: 0 }, { ...CS, tranDon: 1.5 }, { ...CS, gioTra: 0 }, { ...CS, gioAnHan: 8761 }, { ...CS, bat: "co" }, {}]) {
    const r = await datChinhSach(w, sai);
    assert.deepEqual([r.status, ma(r)], [400, "invalid_input"], JSON.stringify(sai));
  }
  assert.match((await datChinhSach(w, { ...CS, tranDon: 10_000_001 })).json.error.message, /không được lớn hơn/);
  assert.equal(w.q("SELECT COUNT(*) AS n FROM bil_credit_approval_policy")[0].n, 2);
  // Nhật ký: mỗi lần đặt một dòng, trước → sau, không gắn đơn.
  const nk = w.q("SELECT staff_id, order_id, detail FROM audit_log WHERE action = 'credit_approval_policy_set' ORDER BY rowid") as { staff_id: string; order_id: string | null; detail: string }[];
  assert.equal(nk.length, 2);
  assert.deepEqual([nk[0]!.staff_id, nk[0]!.order_id], [SUP, null]);
  assert.match(nk[0]!.detail, /^chưa đặt → bật, trần mỗi đơn 5\.000\.000 ₫, trần mỗi đối tác 10\.000\.000 ₫, trả trong 72 giờ, ân hạn 24 giờ$/);
  assert.match(nk[1]!.detail, /^bật, trần mỗi đơn 5\.000\.000 ₫.* → bật, trần mỗi đơn 3\.000\.000 ₫, trần mỗi đối tác 6\.000\.000 ₫, trả trong 24 giờ, ân hạn 0 giờ$/);
});

test("bộ kiểm dữ liệu sau khi duyệt: đơn theo duyệt (cột loại trống) không làm đỏ luật nào về Trả sau (R-CRD-*), kể cả sau khi thêm khách và huỷ", async () => {
  const w = await dung();
  assert.equal((await datChinhSach(w)).status, 201);
  const [d1, d2] = [await don(w), await don(w, B, {}, `pty-${DT2}`)];
  assert.equal((await duyet(w, d1, ACC)).status, 200);
  assert.equal((await duyet(w, d2, QL)).status, 200);
  assert.equal((await themKhach(w, d1, 3)).status, 200);
  const huy = await w.call("POST", `/api/orders/${d2}/status`, { as: ADM, body: { status: "cancelled", lyDo: "KHACH_DOI_Y" } });
  assert.equal(huy.status, 200, huy.text); // đơn theo duyệt còn nợ, vé chưa mở cho khách ⇒ huỷ được theo luật huỷ đơn Trả sau đang có
  const crd = (CHECKS as { code: string; sql: string; level: string }[]).filter((c) => c.code.startsWith("R-CRD-") && c.level === "fail");
  assert.ok(crd.some((c) => c.code === "R-CRD-6") && crd.some((c) => c.code === "R-CRD-8"), "phải có R-CRD-6 và R-CRD-8");
  for (const c of crd) assert.equal(demViPham(c, w.sqlite.prepare(c.sql.replace(/\s+/g, " ").trim()).all()), 0, c.code);
});

test("không ai tự cho mình nợ: người duyệt có hồ sơ là bên đặt, hoặc đang gắn với tổ chức là bên đặt ⇒ 403; người khác duyệt được", async () => {
  const w = await dung();
  assert.equal((await datChinhSach(w)).status, 201);
  const T = "2026-01-01T00:00:00.000Z";
  // Hồ sơ của nhân viên không đứng tên đơn được (409 `ben_dat_noi_bo` lúc lập đơn) nên ca «bên đặt là chính người duyệt» chỉ còn ở đơn cũ của tài khoản TỪNG là Đối tác.
  const noiBo = await w.call("POST", "/api/orders", { as: A, body: { customerName: "Khách Thử", customerPhone: "0912345678", services: [svc("ZA1", inDays(3))], bookerPartyId: `pty-${ACC}` } });
  assert.deepEqual([noiBo.status, ma(noiBo)], [409, "ben_dat_noi_bo"], noiBo.text);
  // (1) Đối tác tự lập đơn (bên đặt là chính hồ sơ mình), sau đó tài khoản thôi quyền Đối tác và thành Bán hàng: họ là người lập, có ô duyệt, nhưng bên đặt là chính họ ⇒ 403.
  const moi = await w.call("POST", "/api/orders", { as: DT2, body: { customerName: "Khách Thử", customerPhone: "0912345678", services: [svc("ZA1", inDays(3))], paymentTerm: "PREPAID" } });
  assert.equal(moi.status, 201, moi.text);
  const cuaMinh = moi.json.order.id as string;
  assert.equal((await w.call("POST", `/api/orders/${cuaMinh}/gui-don`, { as: DT2, body: {} })).status, 200);
  assert.equal(dong(w, cuaMinh).status, "confirmed");
  w.sqlite.prepare("UPDATE stf_permission SET permission_type_code = 'SALES' WHERE staff_id = ? AND permission_type_code = 'PARTNER'").run(DT2);
  const r = await duyet(w, cuaMinh, DT2);
  assert.deepEqual([r.status, ma(r)], [403, "ben_dat_cua_nguoi_duyet"], r.text);
  assert.equal((await chiTiet(w, cuaMinh, DT2)).duyetTraSau, undefined); // nút cũng không hiện
  assert.equal(dong(w, cuaMinh).payment_term, "PREPAID");
  assert.equal((await duyet(w, cuaMinh, ADM)).status, 200); // người khác duyệt được
  // (2) Bên đặt là TỔ CHỨC mà người duyệt đang gắn (người quản lý) ⇒ cũng 403.
  w.sqlite.prepare("INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES ('cccccccc-cccc-4ccc-8ccc-cccccccccc01', 'ORGANIZATION', 'Đại Lý Tổ Chức', 1, ?, ?)").run(T, T);
  w.sqlite.prepare("INSERT INTO pty_organization (party_id, created_at, updated_at) VALUES ('cccccccc-cccc-4ccc-8ccc-cccccccccc01', ?, ?)").run(T, T);
  w.sqlite.prepare("INSERT INTO pty_party_role (id, party_id, role_type_code, location_id, valid_from_date, created_at, updated_at) VALUES ('vai-tc-1', 'cccccccc-cccc-4ccc-8ccc-cccccccccc01', 'TRAVEL_AGENCY', NULL, '2026-01-01', ?, ?)").run(T, T);
  w.sqlite.prepare("INSERT INTO pty_party_relationship (id, from_party_id, to_party_id, relationship_type_code, valid_from_date, created_at, updated_at) VALUES ('lk-1', ?, 'cccccccc-cccc-4ccc-8ccc-cccccccccc01', 'MANAGER_OF', '2026-01-01', ?, ?)").run(`pty-${QL}`, T, T);
  const cuaToChuc = await don(w, A, {}, "cccccccc-cccc-4ccc-8ccc-cccccccccc01");
  const r2 = await duyet(w, cuaToChuc, QL);
  assert.deepEqual([r2.status, ma(r2)], [403, "ben_dat_cua_nguoi_duyet"], r2.text);
  assert.equal((await duyet(w, cuaToChuc, SUP)).status, 200);
});

test("bài kiểm 12 (tiếp): sửa tăng ở đơn theo duyệt cũng xét trần MỖI ĐỐI TÁC (tổng nợ theo duyệt của bên đặt), không chỉ trần mỗi đơn", async () => {
  const w = await dung();
  assert.equal((await datChinhSach(w, { ...CS, tranDon: 1_900_000, tranDoiTac: 1_900_000 })).status, 201);
  const [d1, d2] = [await don(w), await don(w)];
  assert.equal((await duyet(w, d1, ACC)).status, 200);
  assert.equal((await duyet(w, d2, ACC)).status, 200); // nợ theo duyệt 1.800.000 đ
  const r = await themKhach(w, d1, 3); // phần tăng 500.000 đ: đơn 900.000 + 500.000 còn trong trần mỗi đơn (1.900.000), nhưng 1.800.000 + 500.000 > 1.900.000 của đối tác
  assert.deepEqual([r.status, ma(r)], [409, "vuot_tran_doi_tac"], r.text);
  assert.equal((await noTraSau(w)).reduce((t, x) => t + x.no, 0), 2 * NO);
});

// ADR-0280 Đ2 mục 3 (chủ duyệt 22/12/2026): lệnh «Duyệt trả sau» đọc CÙNG hàm «Công nợ đại lý» — tiền khách trả tại quầy nhà cung cấp đã được Kế toán xác nhận nay tính vào «Đã thu».
test("ADR-0280 Đ2 mục 3: quầy nhà cung cấp thu 400.000 đ (Kế toán ghi) ⇒ duyệt trả sau đúng số còn nợ 500.000 đ; quầy thu đủ giá đại lý 900.000 đ ⇒ không còn nợ để duyệt (bản 3.115: cả hai đơn còn nợ 900.000 đ)", async () => {
  const w = await dung();
  assert.equal((await datChinhSach(w)).status, 201);
  const AT = "2026-10-01T00:00:00.000Z";
  w.sqlite.prepare("INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES ('pty-ncc-0280', 'ORGANIZATION', 'Quầy Thử', 1, ?, ?)").run(AT, AT);
  w.sqlite.prepare("INSERT INTO pty_party_role (id, party_id, role_type_code, valid_from_date, created_at, updated_at) VALUES ('r-0280-ncc', 'pty-ncc-0280', 'SUPPLIER', '2026-01-01', ?, ?)").run(AT, AT);
  const c = await w.call("POST", "/api/pricing/cung-ung", { as: ACC, body: { phamVi: "SERVICE", catalogCode: "ZA1", nguoiBanPartyId: "pty-ncc-0280", tyLeMuaBp: 8000, tuNgay: "2026-01-01" } });
  assert.equal(c.status, 201, c.text);
  const quay = (id: string, soTien: number) => w.call("POST", `/api/orders/${id}/payments`, { as: ACC, body: { soTien, hinhThuc: "CASH", nguoiThu: { nhaCungCapPartyId: "pty-ncc-0280" } } });
  const mot = await don(w);
  assert.equal((await quay(mot, 400_000)).status, 201);
  const d = await duyet(w, mot, SUP);
  assert.equal(d.status, 200, d.text);
  assert.deepEqual((await noTraSau(w)).map((x) => [x.orderId, x.no]), [[mot, 500_000]], "số nợ được duyệt = giá đại lý 900.000 − 400.000 quầy đã thu");
  const du = await don(w);
  assert.equal((await quay(du, 900_000)).status, 201);
  assert.equal(ma(await duyet(w, du, SUP)), "don_da_thu_du");
});
