// ADR-0277 Đ2 (chủ duyệt 19/12/2026) — tên ở huy hiệu trạng thái của đơn do MÁY CHỦ gửi, qua route thật: danh sách Đơn hàng (GET /api/orders), chi tiết đơn (GET /api/orders/:id),
// danh sách đơn đang chờ (GET /api/orders/cho-xac-nhan). Tiêu chí nghiệm thu 1, 3, 4, 5, 6, 7, 8, 10 (Thùng rác), 11 (tên danh sách = tên chi tiết — `ten()` so ở MỌI lần đọc).
// Chạy CẢ ứng dụng trên SQLite thật (tests/audit/xac-nhan-khung.mjs). Luật đặt tên thuần: src/shared/ten-trang-thai-don.test.ts; số liệu tiền: src/modules/billing/tien-ve-nhieu-don.test.ts.
// Tiêu chí 4 «chờ vì thiếu phí đưa đón»: bài ở src/modules/orders/phi-don-gia-goc-route.test.ts (khung có bảng giá gốc). Tên người, SĐT là GIẢ.
// Tệp nằm ở gốc src/ (không ở src/modules/orders/) vì bài đi xuyên vùng đơn, vùng tiền và kho vé, có đọc thẳng bảng của vùng tiền để lấy mã khoản nộp.
// ZA1: 2 người lớn × 500.000 = 1.000.000 ₫; ZB1: 2 × 300.000 = 600.000 ₫.
import { test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { A, ACC, ADM, INTERN, PARTNER, SUP, datCo, inDays, lap, setup, svc } from "../tests/audit/xac-nhan-khung.mjs";

type W = ReturnType<typeof setup>;
const BEN = `pty-${PARTNER}`;
const PNG = (n: number) => { const u = new Uint8Array(40); u.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d, 0x49, 0x48, 0x44, 0x52, 0, 0, n, n]); return u; };
const homNay = () => new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
const ok = async (p: Promise<any>, ma: number, viec: string) => { const r = await p; assert.equal(r.status, ma, `${viec}: ${r.text}`); return r; };
const goi = (w: W, id: string, as: string, duong: string, body: unknown = {}) => w.call("POST", `/api/orders/${id}/${duong}`, { as, body });

/** Tên ở chi tiết đơn; đồng thời so với tên của CHÍNH đơn đó ở danh sách Đơn hàng (tiêu chí 11) — cả ba khoá `khoa`, `ten`, `lop`. */
async function ten(w: W, id: string, as: string = ADM): Promise<string> {
  const ct = (await ok(w.call("GET", `/api/orders/${id}`, { as }), 200, "chi tiết đơn")).json;
  const hang = ((await ok(w.call("GET", "/api/orders?limit=50", { as }), 200, "danh sách")).json.orders as any[]).find((o) => o.id === id);
  assert.ok(hang, `${as}: đơn có ở danh sách Đơn hàng`);
  assert.ok(ct.tenTrangThai, "chi tiết đơn có tên trạng thái");
  assert.deepEqual(hang.tenTrangThai, ct.tenTrangThai, "tên ở danh sách trùng tên ở chi tiết");
  return ct.tenTrangThai.ten as string;
}
const veCua = async (w: W, id: string, as: string) => (await ok(w.call("GET", `/api/ve/don/${id}`, { as }), 200, "khối vé")).json as { thuDu: boolean; veXem: unknown[] };
const veGiu = (w: W, id: string) => w.q("SELECT a.id FROM vdt_allocation a WHERE a.order_id = ? AND a.released_at IS NULL", id).length as number;
async function nhapKho(w: W, ma: "ZA1" | "ZB1", soVe: number): Promise<void> {
  const lo = await ok(w.call("POST", "/api/ve/lo", { as: ADM, body: { catalogCode: ma, nhomKhach: "ADULT", tenSanPham: "Tour đảo" } }), 201, "tạo lô vé");
  const ve = Array.from({ length: soVe }, (_x, i) => ({ noiDung: Buffer.from(PNG(i + 1)).toString("base64"), maVe: `BI.MAT.${ma}.${i}`, tuNgay: "2026-01-01", denNgay: "2027-12-31" }));
  for (let i = 0; i < ve.length; i += 3) assert.equal((await w.call("POST", `/api/ve/lo/${lo.json.loId}/ve`, { as: ADM, body: { ve: ve.slice(i, i + 3) } })).json?.themDuoc, ve.slice(i, i + 3).length);
  await ok(w.call("POST", `/api/ve/lo/${lo.json.loId}/xac-nhan`, { as: ADM, body: {} }), 200, "xác nhận lô vé");
}
const hoaHong = (w: W, moiKhach: number) => ok(w.call("POST", "/api/pricing/hoa-hong", { as: ACC, body: { doiTuong: { loai: "VAI", code: "TRAVEL_AGENCY" }, phamVi: "ALL", kieu: "PER_PAX", moiKhach, tuNgay: "2026-01-01" } }), 201, "mức hoa hồng");
const thu = (w: W, id: string, as: string, nguoiThu: unknown, soTien: number) => ok(w.call("POST", `/api/orders/${id}/payments`, { as, body: { soTien, hinhThuc: "CASH", nguoiThu } }), 201, "ghi khoản thu");

test("tiêu chí 1, 3, 8: Đối tác lưu đơn vé thông thường ⇒ «Chưa xác nhận»; «Gửi đơn» ⇒ xác nhận ngay, «Chờ thanh toán», vé đã giữ, Đối tác chưa xem được; «Đã chuyển tiền» ⇒ vẫn «Chờ thanh toán»; Kế toán xác nhận khoản nộp đủ ⇒ «Đã thanh toán», Đối tác xem được vé", async () => {
  const w = setup();
  const ct = String(w.q("SELECT party_id FROM v_pty_owner_company LIMIT 1")[0].party_id);
  await ok(w.call("PUT", `/api/parties/${ct}/tai-khoan-nhan-tien`, { as: SUP, body: { maNganHang: "VCB", soTaiKhoan: "0011001234567", chuTaiKhoan: "CONG TY TNHH TOUR DAO", truocDo: null } }), 200, "tài khoản nhận tiền");
  await hoaHong(w, 100_000);
  await nhapKho(w, "ZA1", 6);
  const o = await lap(w, PARTNER, [svc("ZA1", inDays(3))], { paymentTerm: "PREPAID" });
  assert.equal(await ten(w, o.id, PARTNER), "Chưa xác nhận", "đơn mới lưu");
  const g = await ok(goi(w, o.id, PARTNER, "gui-don"), 200, "Gửi đơn");
  assert.equal(g.json.nhanh, "B", "vé thông thường: xác nhận ngay");
  for (const as of [PARTNER, ADM, A, ACC]) assert.equal(await ten(w, o.id, as), "Chờ thanh toán", as);
  assert.equal(veGiu(w, o.id), 2, "máy đã giữ vé");
  let ve = await veCua(w, o.id, PARTNER);
  assert.deepEqual([ve.thuDu, ve.veXem.length], [false, 0], "Đối tác chưa xem được vé");
  await ok(w.call("POST", `/api/orders/${o.id}/khoan-nop`, { as: PARTNER, body: { soTien: 800_000, ngayChuyen: homNay(), khachDaTra: 1_000_000, bienLai: { noiDung: Buffer.from(PNG(9)).toString("base64") } } }), 201, "Đã chuyển tiền");
  assert.equal(await ten(w, o.id, PARTNER), "Chờ thanh toán", "khoản nộp còn chờ Kế toán");
  assert.equal((await veCua(w, o.id, PARTNER)).thuDu, false);
  const nid = String(w.q("SELECT id FROM bil_agent_remittance WHERE order_id = ? ORDER BY rowid DESC", o.id)[0].id);
  await ok(w.call("POST", `/api/orders/${o.id}/khoan-nop/${nid}/xac-nhan`, { as: ACC, body: { maGiaoDich: "MAKN000277", soThucChuyen: 800_000 } }), 200, "Kế toán xác nhận khoản nộp");
  for (const as of [PARTNER, ADM, ACC]) assert.equal(await ten(w, o.id, as), "Đã thanh toán", as);
  ve = await veCua(w, o.id, PARTNER);
  assert.deepEqual([ve.thuDu, ve.veXem.length], [true, 2], "Đối tác xem được vé");
});

test("tiêu chí 4: vé gạt bật — Đối tác gửi ⇒ «Chờ xác nhận» (cả ở danh sách đơn đang chờ); «Còn vé» ⇒ «Chờ thanh toán»; «Hết vé» ⇒ «Đã huỷ»", async () => {
  const w = setup();
  datCo(w, "SERVICE", "ZB1", true);
  const quyet = (id: string, ketQua: string) => {
    const yc = w.q("SELECT id FROM ord_confirm_request WHERE order_id = ? AND decided_at IS NULL", id)[0].id;
    return goi(w, id, ADM, "quyet-dinh", { ketQua, yeuCauId: yc, updatedAt: w.q("SELECT updated_at u FROM orders WHERE id = ?", id)[0].u, });
  };
  const con = await lap(w, PARTNER, [svc("ZB1", inDays(3))]);
  const het = await lap(w, PARTNER, [svc("ZB1", inDays(3))]);
  for (const o of [con, het]) assert.equal((await ok(goi(w, o.id, PARTNER, "gui-don"), 201, "Gửi đơn vé cần kiểm")).json.nhanh, "A");
  assert.equal(await ten(w, con.id, PARTNER), "Chờ xác nhận");
  assert.equal((await ok(w.call("GET", `/api/orders/${con.id}`, { as: ADM }), 200, "người xét duyệt mở đơn chờ")).json.tenTrangThai.ten, "Chờ xác nhận");
  const cho = (await ok(w.call("GET", "/api/orders/cho-xac-nhan", { as: ADM }), 200, "danh sách đơn đang chờ")).json.don as any[];
  assert.deepEqual(cho.map((d) => d.tenTrangThai.ten), ["Chờ xác nhận", "Chờ xác nhận"]);
  assert.deepEqual(cho.find((d) => d.orderId === con.id).tenTrangThai, (await w.call("GET", `/api/orders/${con.id}`, { as: ADM })).json.tenTrangThai, "tên ở danh sách chờ trùng tên ở chi tiết");
  await ok(quyet(con.id, "CON_VE"), 200, "Còn vé");
  assert.equal(await ten(w, con.id, PARTNER), "Chờ thanh toán");
  const h = await quyet(het.id, "HET_VE");
  assert.equal(h.status, 200, h.text);
  assert.equal(await ten(w, het.id, PARTNER), "Đã huỷ");
});

test("tiêu chí 5: nhân viên lập cho đối tác rồi «Xác nhận đơn» ⇒ «Chờ thanh toán», ô người phụ trách trống; «Duyệt trả sau» ⇒ «Xác nhận và chờ thanh toán», vé mở; trả hết nợ ⇒ «Đã thanh toán»", async () => {
  const w = setup();
  await hoaHong(w, 50_000);
  await nhapKho(w, "ZA1", 6);
  await ok(w.call("POST", "/api/tra-sau/chinh-sach-duyet", { as: SUP, body: { bat: true, tranDon: 5_000_000, tranDoiTac: 10_000_000, gioTra: 72, gioAnHan: 24 } }), 201, "bật Duyệt trả sau");
  const o = await lap(w, A, [svc("ZA1", inDays(3))], { bookerPartyId: BEN });
  await ok(goi(w, o.id, A, "status", { status: "confirmed" }), 200, "Xác nhận đơn");
  assert.equal(await ten(w, o.id, A), "Chờ thanh toán");
  assert.equal(w.q("SELECT count(*) n FROM dsp_sales_owner WHERE order_id = ? AND valid_to_at IS NULL", o.id)[0].n, 0, "bấm «Xác nhận đơn» không thành người phụ trách");
  assert.equal((await veCua(w, o.id, ADM)).thuDu, false);
  await ok(w.call("POST", `/api/tra-sau/don/${o.id}/duyet`, { as: SUP, body: { lyDo: "đối tác quen, hẹn chuyển khoản thứ Hai" } }), 200, "Duyệt trả sau");
  for (const as of [A, ADM, ACC, PARTNER]) assert.equal(await ten(w, o.id, as), "Xác nhận và chờ thanh toán", as);
  assert.equal((await veCua(w, o.id, ADM)).thuDu, true, "đơn Trả sau: vé mở");
  const no = (await w.call("GET", `/api/orders/${o.id}`, { as: ACC })).json.traSau.no as number;
  assert.ok(no > 0);
  await thu(w, o.id, ACC, "cong_ty", no);
  assert.equal((await w.call("GET", `/api/orders/${o.id}`, { as: ACC })).json.traSau.no, 0, "khối Thanh toán: hết nợ");
  assert.equal(await ten(w, o.id, A), "Đã thanh toán");
});

test("tiêu chí 5, 7: tên KHÔNG theo bước «Khách đã trả đủ» — đơn nhân viên thu đủ ⇒ «Đã thanh toán» cả trước lẫn sau bước đó; «Hoàn thành» ⇒ «Hoàn thành»; «Trả lúc check-in» chưa thu ⇒ «Chờ thanh toán»", async () => {
  const w = setup();
  const o = await lap(w, A, [svc("ZB1", inDays(0))]); // ngày đi hôm nay: «Khách đã trả đủ» chỉ bấm được từ ngày đi
  await ok(goi(w, o.id, A, "status", { status: "confirmed" }), 200, "Xác nhận đơn");
  assert.equal(await ten(w, o.id, A), "Chờ thanh toán");
  await thu(w, o.id, ACC, "cong_ty", 250_000);
  assert.equal(await ten(w, o.id, A), "Chờ thanh toán", "thu một phần");
  await thu(w, o.id, ACC, "cong_ty", 350_000);
  assert.equal(await ten(w, o.id, A), "Đã thanh toán");
  await ok(goi(w, o.id, ADM, "delivered"), 200, "Khách đã trả đủ");
  assert.equal(await ten(w, o.id, A), "Đã thanh toán", "bước «Khách đã trả đủ» không đổi tên");
  await ok(goi(w, o.id, ACC, "completed"), 200, "Hoàn thành");
  for (const as of [A, ADM, ACC]) assert.equal(await ten(w, o.id, as), "Hoàn thành", as);
  // dịch vụ được bật «Trả lúc check-in» (dòng luật gieo thẳng, như src/duyet-tra-sau.test.ts)
  w.sqlite.prepare("INSERT INTO ord_checkin_service_rule (id, target_kind, target_code, allowed, valid_from, created_at, updated_at) VALUES ('ck-zb1', 'SERVICE', 'ZB1', 1, ?, ?, ?)").run("2026-01-01T00:00:00.000Z", "2026-01-01T00:00:00.000Z", "2026-01-01T00:00:00.000Z");
  const ck = await lap(w, A, [svc("ZB1", inDays(3))], { paymentTerm: "PREPAID", traLucCheckin: true });
  await ok(goi(w, ck.id, A, "status", { status: "confirmed" }), 200, "xác nhận đơn Trả lúc check-in");
  assert.equal(await ten(w, ck.id, A), "Chờ thanh toán", "«Trả lúc check-in» chưa thu");
});

test("tiêu chí 7: đơn Đối tác đã qua bước «Khách đã trả đủ» mà Đối tác chưa nộp đủ về công ty ⇒ vẫn «Chờ thanh toán»", async () => {
  const w = setup();
  await hoaHong(w, 100_000); // đơn đại lý phải có mức hoa hồng mới qua được bước «Khách đã trả đủ»; phần nợ công ty theo giá đại lý: 400.000
  const o = await lap(w, PARTNER, [svc("ZB1", inDays(0))]);
  await ok(goi(w, o.id, PARTNER, "gui-don"), 200, "Gửi đơn");
  await thu(w, o.id, PARTNER, "toi", 600_000);
  const d = await goi(w, o.id, ADM, "delivered");
  assert.equal(d.status, 200, d.text);
  assert.ok(w.q("SELECT delivered_at d FROM orders WHERE id = ?", o.id)[0].d, "đơn đã qua bước «Khách đã trả đủ»");
  for (const as of [PARTNER, ADM]) assert.equal(await ten(w, o.id, as), "Chờ thanh toán", as);
});

test("tiêu chí 6: Đối tác có hạn mức Trả sau gửi vé thông thường ⇒ «Xác nhận và chờ thanh toán», xem vé ngay", async () => {
  const w = setup();
  await nhapKho(w, "ZA1", 6);
  await ok(w.call("POST", "/api/tra-sau/han-muc", { as: SUP, body: { partyId: BEN, hanMuc: 5_000_000, gioTra: 168, gioAnHan: 0, lyDo: "thử" } }), 201, "hạn mức");
  const o = await lap(w, PARTNER, [svc("ZA1", inDays(3))], { paymentTerm: "CREDIT" });
  await ok(goi(w, o.id, PARTNER, "gui-don"), 200, "Gửi đơn");
  for (const as of [PARTNER, ADM]) assert.equal(await ten(w, o.id, as), "Xác nhận và chờ thanh toán", as);
  const ve = await veCua(w, o.id, PARTNER);
  assert.deepEqual([ve.thuDu, ve.veXem.length], [true, 2], "Đối tác xem vé ngay");
});

test("tiêu chí 8, 10: huỷ không có tiền ⇒ «Đã huỷ»; huỷ có tiền, đã duyệt chưa chi ⇒ «Đã huỷ»; đã chi hoàn hết ⇒ «Đã hoàn tiền»; Thực tập tự xác nhận vé thông thường; đơn ở Thùng rác không mang tên trạng thái", async () => {
  const w = setup();
  const huy = (id: string) => ok(goi(w, id, A, "status", { status: "cancelled", lyDo: "KHACH_DOI_Y" }), 200, "huỷ đơn");
  const moi = async () => { const o = await lap(w, A, [svc("ZB1", inDays(3))]); await ok(goi(w, o.id, A, "status", { status: "confirmed" }), 200, "xác nhận"); return o.id as string; };
  const khongTien = await moi();
  await huy(khongTien);
  assert.equal(await ten(w, khongTien, A), "Đã huỷ");
  const coTien = await moi();
  await thu(w, coTien, A, "toi", 300_000);
  await huy(coTien);
  assert.equal(await ten(w, coTien, A), "Đã huỷ", "có tiền, chưa hoàn");
  const duyetId = String((await ok(goi(w, coTien, SUP, "coc/duyet", { loai: "hoan", soTien: 300_000, lyDo: "Khách đổi ý, hoàn theo thoả thuận" }), 201, "duyệt hoàn")).json.duyetId);
  assert.equal(await ten(w, coTien, A), "Đã huỷ", "đã duyệt hoàn, còn chờ chi");
  await ok(goi(w, coTien, ACC, "coc/chi", { duyetId, soTien: 100_000, hinhThuc: "CASH", nguoiTra: { partyId: `pty-${A}` }, ngayPhatSinh: homNay() }), 201, "chi hoàn một phần");
  assert.equal(await ten(w, coTien, A), "Đã huỷ", "chi một phần, còn khoản chờ chi");
  await ok(goi(w, coTien, ACC, "coc/chi", { duyetId, soTien: 200_000, hinhThuc: "CASH", nguoiTra: { partyId: `pty-${A}` }, ngayPhatSinh: homNay() }), 201, "chi hoàn hết");
  for (const as of [A, ADM, ACC]) assert.equal(await ten(w, coTien, as), "Đã hoàn tiền", as);

  const tt = await lap(w, INTERN, [svc("ZB1", inDays(3))]);
  await ok(goi(w, tt.id, INTERN, "status", { status: "confirmed" }), 200, "Thực tập tự xác nhận vé thông thường");
  assert.equal(await ten(w, tt.id, ADM), "Chờ thanh toán");

  // Thùng rác (Đ2 điểm 1): đơn đã xoá không thuộc tám tên — máy chủ không gửi tên, trang giữ nhãn «Đơn đã xoá» đang có.
  await ok(goi(w, khongTien, SUP, "xoa", { lyDo: "Đơn thử, xoá thử" }), 200, "xoá đơn vào Thùng rác");
  const daXoa = (await ok(w.call("GET", `/api/orders/${khongTien}`, { as: SUP }), 200, "Toàn quyền mở đơn đã xoá")).json;
  assert.equal(daXoa.daXoa, true);
  assert.equal("tenTrangThai" in daXoa, false, "đơn ở Thùng rác không mang tên trạng thái");
});
