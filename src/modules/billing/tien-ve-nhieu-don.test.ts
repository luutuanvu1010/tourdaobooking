// ADR-0277 Đ2 điểm 5, tiêu chí nghiệm thu 11 — phép đọc tiền HÀNG LOẠT cho danh sách đơn (`tienVeNhieuDon`, `hoanCuaCacDonHuy`) phải cho ĐÚNG kết quả của phép tính TỪNG ĐƠN:
//   · `tienDonVe` (cổng mở vé) trên cả ba nhánh: đơn Đối tác tự lập; đơn nhân viên lập có bên đặt cầm tiền; đơn nhân viên lập khác — gồm khoản đang chờ Kế toán, đơn Trả sau còn nợ / hết nợ;
//   · khối tiền của đơn huỷ đang hiện ở trang đơn (`coc` của GET /api/orders/:id/payments): «đã chi», «chờ chi» — đơn huỷ có hoàn, hoàn một phần, chưa hoàn, không có tiền.
// Không viết lại phép tính nào ở đây: bài chỉ SO hai đường đọc trên cùng một cơ sở dữ liệu, sau TỪNG bước ghi, cho MỌI đơn đang có (đơn đủ loại nằm chung một lô).
// Qua ứng dụng THẬT (khung thử xac-nhan-khung, SQLite tạm). Tên, SĐT là GIẢ. ZA1: 2 khách × 500.000 = 1.000.000 ₫; ZB1: 2 khách × 300.000 = 600.000 ₫.
import { test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { app } from "../../../tests/audit/harness.mjs";
import { A, ACC, ADM, PARTNER, SUP, inDays, setup, svc } from "../../../tests/audit/xac-nhan-khung.mjs";

type W = ReturnType<typeof setup>;
const BEN = `pty-${PARTNER}`;
const PNG = { noiDung: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d, 0x49, 0x48, 0x44, 0x52, 7, 7, 7]).toString("base64") };
const homNay = () => new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
const ok = async (p: Promise<any>, ma: number, viec: string) => { const r = await p; assert.equal(r.status, ma, `${viec}: ${r.text}`); return r; };

async function dung(): Promise<W> {
  const w = setup();
  // Tài khoản nhận tiền của công ty + mức hoa hồng cho vai Đại lý: để đơn Đối tác là «đơn đại lý» có phiếu công nợ (nhánh mở vé theo giá đại lý, ADR-0182 Đ2 mục 12).
  const ct = String(w.q("SELECT party_id FROM v_pty_owner_company LIMIT 1")[0].party_id);
  await ok(w.call("PUT", `/api/parties/${ct}/tai-khoan-nhan-tien`, { as: SUP, body: { maNganHang: "VCB", soTaiKhoan: "0011001234567", chuTaiKhoan: "CONG TY TNHH TOUR DAO", truocDo: null } }), 200, "tài khoản nhận tiền");
  await ok(w.call("POST", "/api/pricing/hoa-hong", { as: ACC, body: { doiTuong: { loai: "VAI", code: "TRAVEL_AGENCY" }, phamVi: "ALL", kieu: "PER_PAX", moiKhach: 100_000, tuNgay: "2026-01-01" } }), 201, "mức hoa hồng");
  return w;
}
async function moDon(w: W, as: string, ma: "ZA1" | "ZB1" = "ZB1", them: Record<string, unknown> = {}): Promise<string> {
  const r = await ok(w.call("POST", "/api/orders", { as, body: { customerName: "Khách Thử", customerPhone: "0912345678", services: [svc(ma, inDays(3))], ...them } }), 201, "lập đơn");
  const id = r.json.order.id as string;
  await ok(as === PARTNER ? w.call("POST", `/api/orders/${id}/gui-don`, { as, body: {} }) : w.call("POST", `/api/orders/${id}/status`, { as, body: { status: "confirmed" } }), 200, "xác nhận đơn");
  return id;
}
const thu = (w: W, id: string, as: string, nguoiThu: unknown, soTien: number) => ok(w.call("POST", `/api/orders/${id}/payments`, { as, body: { soTien, hinhThuc: "CASH", nguoiThu } }), 201, `ghi khoản thu ${JSON.stringify(nguoiThu)}`);
const khoanMoi = (w: W, id: string) => String(w.q("SELECT id FROM bil_payment_receipt WHERE order_id = ? AND reverses_id IS NULL AND kind_code = 'CUSTOMER_PAYMENT' ORDER BY rowid DESC", id)[0].id);
const nop = (w: W, id: string, soTien: number) => ok(w.call("POST", "/api/ledger/settlements", { as: ACC, body: { chieu: "nop", partyId: BEN, phanBo: [{ orderId: id, soTien }] } }), 201, "đối tác nộp");
const huy = (w: W, id: string, as: string) => ok(w.call("POST", `/api/orders/${id}/status`, { as, body: { status: "cancelled", lyDo: "KHACH_DOI_Y" } }), 200, "huỷ đơn");

const chuan = (t: any) => (t ? { daThu: t.daThu, phaiThu: t.phaiThu, choNop: t.choNop, choXacNhan: t.choXacNhan, traSau: t.traSau ? { hanTra: t.traSau.hanTra, hetAnHan: t.traSau.hetAnHan, no: t.traSau.no } : null } : null);
/** So hai đường đọc cho MỌI đơn đang có trong cơ sở dữ liệu. Trả kết quả đọc hàng loạt để bài nói thêm điều nó chờ ở từng bước. */
async function soKhop(w: W, buoc: string) {
  const db = w.env.DB;
  const ids = w.q("SELECT id FROM orders ORDER BY rowid").map((r: any) => String(r.id));
  const lo = await app.tienVeNhieuDon(db, ids);
  assert.equal(lo.size, ids.length, buoc);
  for (const id of ids) assert.deepEqual(chuan(lo.get(id)), chuan(await app.tienDonVe(db, id)), `${buoc}: đọc hàng loạt lệch phép tính từng đơn ở đơn ${id}`);
  // Kết quả của một đơn không phụ thuộc đơn nào nằm chung lô hay thứ tự trong lô.
  const dao = await app.tienVeNhieuDon(db, [...ids].reverse().filter((_, i) => i % 2 === 0));
  for (const [id, t] of dao) assert.deepEqual(chuan(t), chuan(lo.get(id)), `${buoc}: lô khác cho kết quả khác ở đơn ${id}`);
  const daHuy = w.q("SELECT id FROM orders WHERE status = 'cancelled' ORDER BY rowid").map((r: any) => String(r.id));
  const hoan = await app.hoanCuaCacDonHuy(db, daHuy);
  for (const id of daHuy) {
    const coc = (await ok(w.call("GET", `/api/orders/${id}/payments`, { as: ACC }), 200, "khối tiền đơn huỷ")).json.coc;
    assert.deepEqual(hoan.get(id), { daChi: coc.daChi, choChi: coc.choChi }, `${buoc}: «đã chi / chờ chi» đọc hàng loạt lệch khối tiền của đơn huỷ ${id}`);
  }
  return { lo, hoan };
}
const thuDu = (t: any) => t !== null && t.phaiThu > 0 && t.daThu >= t.phaiThu; // chỉ để bài nói điều nó chờ; cổng thật: GET /api/ve/don/:id (so ở bước cuối mỗi bài)
async function soVoiCongVe(w: W, lo: Map<string, any>, ids: readonly string[], buoc: string) {
  for (const id of ids) {
    const ve = (await ok(w.call("GET", `/api/ve/don/${id}`, { as: ADM }), 200, "cổng vé")).json;
    assert.equal(thuDu(lo.get(id)), ve.thuDu, `${buoc}: «đã thu đủ» đọc hàng loạt lệch cổng mở vé ở đơn ${id}`);
  }
}

test("nhánh 1 — đơn Đối tác tự lập: tiền người lập giữ, khoản khai «Công ty thu» chờ Kế toán, nộp từng phần, lời khai «bên đặt nhận», khoản nộp «Đã chuyển tiền» theo giá đại lý", async () => {
  const w = await dung();
  const chuaThu = await moDon(w, PARTNER);
  let k = await soKhop(w, "đơn Đối tác chưa thu");
  assert.equal(thuDu(k.lo.get(chuaThu)), false);

  const tuGiu = await moDon(w, PARTNER);
  await thu(w, tuGiu, PARTNER, "toi", 600_000);
  k = await soKhop(w, "Đối tác tự ghi «Tôi thu» đủ");
  assert.equal(thuDu(k.lo.get(tuGiu)), false, "tiền còn ở tay người lập: chưa đủ theo cổng vé");

  const khai = await moDon(w, PARTNER);
  await thu(w, khai, PARTNER, "cong_ty", 600_000);
  k = await soKhop(w, "Đối tác khai «Công ty thu», chờ Kế toán");
  assert.equal(thuDu(k.lo.get(khai)), false);
  await ok(w.call("POST", `/api/ledger/company-receipts/${khoanMoi(w, khai)}/confirm`, { as: ACC, body: {} }), 200, "Công ty đã nhận");
  k = await soKhop(w, "Kế toán xác nhận «Công ty đã nhận»");
  assert.equal(thuDu(k.lo.get(khai)), true);

  // Đơn đại lý 600.000 bán lẻ, hoa hồng 100.000 / khách ⇒ phần nợ công ty theo giá đại lý là 400.000 (ADR-0182 Đ2 mục 12): về công ty đủ 400.000 thì «đã thu đủ».
  const tungPhan = await moDon(w, PARTNER);
  await thu(w, tungPhan, ACC, "cong_ty", 100_000);
  await thu(w, tungPhan, PARTNER, "toi", 500_000);
  await soKhop(w, "Kế toán thu một phần, phần còn lại Đối tác giữ");
  await nop(w, tungPhan, 100_000);
  k = await soKhop(w, "nộp một phần");
  assert.equal(thuDu(k.lo.get(tungPhan)), false, "về công ty 200.000, còn thiếu theo giá đại lý");
  await nop(w, tungPhan, 200_000);
  k = await soKhop(w, "nộp đủ phần nợ công ty");
  assert.equal(thuDu(k.lo.get(tungPhan)), true);

  const loiKhai = await moDon(w, PARTNER);
  await thu(w, loiKhai, ADM, "ben_dat", 600_000);
  await soKhop(w, "văn phòng ghi «bên đặt nhận» trên đơn Đối tác (lời khai)");
  await ok(w.call("POST", `/api/ledger/counterparty-receipts/${khoanMoi(w, loiKhai)}/confirm`, { as: ACC, body: {} }), 200, "Bên kia đã nhận");
  await soKhop(w, "«Bên kia đã nhận», chưa nộp");
  await nop(w, loiKhai, 600_000);
  k = await soKhop(w, "bên đặt nộp đủ");
  assert.equal(thuDu(k.lo.get(loiKhai)), true);

  // Khoản nộp «Đã chuyển tiền» theo giá đại lý (1.000.000 bán lẻ, hoa hồng 100.000 / khách ⇒ nộp 800.000): chờ Kế toán rồi được xác nhận.
  const daiLy = await moDon(w, PARTNER, "ZA1", { paymentTerm: "PREPAID" });
  await ok(w.call("POST", `/api/orders/${daiLy}/khoan-nop`, { as: PARTNER, body: { soTien: 800_000, ngayChuyen: homNay(), khachDaTra: 1_000_000, bienLai: PNG } }), 201, "Đã chuyển tiền");
  k = await soKhop(w, "khoản nộp «Đã chuyển tiền» đang chờ Kế toán");
  assert.equal(thuDu(k.lo.get(daiLy)), false, "chưa ai xác nhận khoản nộp");
  const nid = String(w.q("SELECT id FROM bil_agent_remittance WHERE order_id = ? ORDER BY rowid DESC", daiLy)[0].id);
  await ok(w.call("POST", `/api/orders/${daiLy}/khoan-nop/${nid}/xac-nhan`, { as: ACC, body: { maGiaoDich: "MAKN000277", soThucChuyen: 800_000 } }), 200, "Kế toán xác nhận khoản nộp");
  k = await soKhop(w, "Kế toán xác nhận khoản nộp đủ theo giá đại lý");
  assert.equal(thuDu(k.lo.get(daiLy)), true, "nộp đủ phần nợ công ty theo giá đại lý: đã thu đủ");
  await soVoiCongVe(w, k.lo, [chuaThu, tuGiu, khai, tungPhan, loiKhai, daiLy], "nhánh 1");
});

test("nhánh 2 và 3 — đơn nhân viên lập: bên đặt cầm tiền (chờ xác nhận, đã xác nhận chưa nộp, nộp đủ); nhân viên tự thu; Kế toán thu; thu một phần", async () => {
  const w = await dung();
  // Nhánh 2: nhân viên lập cho bên đặt là đối tác, khoản «bên đặt nhận».
  const benCam = await moDon(w, A, "ZB1", { bookerPartyId: BEN });
  let k = await soKhop(w, "đơn nhân viên lập cho đối tác, chưa thu");
  assert.equal(thuDu(k.lo.get(benCam)), false);
  await thu(w, benCam, A, "ben_dat", 600_000);
  k = await soKhop(w, "«bên đặt nhận», chờ Kế toán xác nhận");
  assert.equal(thuDu(k.lo.get(benCam)), false, "tiền bên đặt đang cầm không tính là đã thu");
  await ok(w.call("POST", `/api/ledger/counterparty-receipts/${khoanMoi(w, benCam)}/confirm`, { as: ACC, body: {} }), 200, "Bên kia đã nhận");
  await soKhop(w, "«Bên kia đã nhận», bên đặt chưa nộp");
  await nop(w, benCam, 200_000);
  await soKhop(w, "bên đặt nộp một phần");
  await nop(w, benCam, 400_000);
  k = await soKhop(w, "bên đặt nộp đủ");
  assert.equal(thuDu(k.lo.get(benCam)), true);

  // Nhánh 2, một phần nhân viên thu, một phần bên đặt cầm.
  const tron = await moDon(w, A, "ZB1", { bookerPartyId: BEN });
  await thu(w, tron, A, "toi", 400_000);
  await thu(w, tron, A, "ben_dat", 200_000);
  await soKhop(w, "nhân viên thu 400.000, bên đặt cầm 200.000");

  // Nhánh 3: đơn nhân viên lập khác (khách của nhân viên).
  const nvChua = await moDon(w, A);
  const nvMotPhan = await moDon(w, A);
  await thu(w, nvMotPhan, A, "toi", 250_000);
  const nvDu = await moDon(w, A);
  await thu(w, nvDu, A, "toi", 600_000);
  const ktThu = await moDon(w, ADM);
  await thu(w, ktThu, ACC, "cong_ty", 600_000);
  k = await soKhop(w, "đơn nhân viên: chưa thu, thu một phần, tự thu đủ, Kế toán thu đủ");
  assert.deepEqual([nvChua, nvMotPhan, nvDu, ktThu].map((id) => thuDu(k.lo.get(id))), [false, false, true, true]);
  await soVoiCongVe(w, k.lo, [benCam, tron, nvChua, nvMotPhan, nvDu, ktThu], "nhánh 2, 3");
});

test("đơn Trả sau còn nợ và hết nợ: số nợ đọc hàng loạt trùng `tienDonVe` và trùng số ở khối Thanh toán của trang đơn", async () => {
  const w = await dung();
  await ok(w.call("POST", "/api/tra-sau/han-muc", { as: SUP, body: { partyId: BEN, hanMuc: 5_000_000, gioTra: 168, gioAnHan: 0, lyDo: "thử" } }), 201, "hạn mức");
  const conNo = await moDon(w, PARTNER, "ZB1", { paymentTerm: "CREDIT" });
  const hetNo = await moDon(w, PARTNER, "ZB1", { paymentTerm: "CREDIT" });
  const traTruoc = await moDon(w, A); // đơn Thanh toán ngay của nhân viên, nằm chung lô
  let k = await soKhop(w, "hai đơn Trả sau vừa xác nhận, một đơn Thanh toán ngay");
  assert.ok((k.lo.get(conNo) as any).traSau.no > 0, "đơn Trả sau mới: còn nợ");
  assert.equal((k.lo.get(traTruoc) as any).traSau, null, "đơn Thanh toán ngay không mang phần Trả sau");
  await thu(w, hetNo, ACC, "cong_ty", (k.lo.get(hetNo) as any).traSau.no);
  await thu(w, conNo, ACC, "cong_ty", 100_000);
  k = await soKhop(w, "một đơn trả hết, một đơn trả một phần");
  assert.equal((k.lo.get(hetNo) as any).traSau.no, 0);
  assert.ok((k.lo.get(conNo) as any).traSau.no > 0);
  for (const id of [conNo, hetNo]) {
    const d = (await ok(w.call("GET", `/api/orders/${id}`, { as: ACC }), 200, "trang đơn")).json;
    assert.equal(d.traSau.no, (k.lo.get(id) as any).traSau.no, "số nợ ở khối Thanh toán của trang đơn");
  }
});

test("đơn huỷ: không có tiền, có tiền chưa duyệt hoàn, đã duyệt chưa chi, chi một phần, chi hết — «đã chi / chờ chi» đọc hàng loạt trùng khối tiền của trang đơn", async () => {
  const w = await dung();
  const khongTien = await moDon(w, A);
  await huy(w, khongTien, A);
  const coTien = async () => { const id = await moDon(w, A); await thu(w, id, A, "toi", 300_000); await huy(w, id, A); return id; };
  const chuaDuyet = await coTien();
  const duyetChuaChi = await coTien();
  const chiMotPhan = await coTien();
  const chiHet = await coTien();
  let k = await soKhop(w, "bốn đơn huỷ có tiền, chưa duyệt gì");
  assert.deepEqual(k.hoan.get(khongTien), { daChi: 0, choChi: 0 });
  const duyet = async (id: string, soTien: number) => String((await ok(w.call("POST", `/api/orders/${id}/coc/duyet`, { as: SUP, body: { loai: "hoan", soTien, lyDo: "Khách đổi ý, hoàn theo thoả thuận" } }), 201, "duyệt hoàn")).json.duyetId);
  const chi = (id: string, duyetId: string, soTien: number) => ok(w.call("POST", `/api/orders/${id}/coc/chi`, { as: ACC, body: { duyetId, soTien, hinhThuc: "CASH", nguoiTra: { partyId: `pty-${A}` }, ngayPhatSinh: homNay() } }), 201, "chi hoàn");
  await duyet(duyetChuaChi, 300_000);
  const d2 = await duyet(chiMotPhan, 200_000);
  const d3 = await duyet(chiHet, 300_000);
  k = await soKhop(w, "đã duyệt hoàn, chưa chi");
  assert.deepEqual(k.hoan.get(duyetChuaChi), { daChi: 0, choChi: 300_000 });
  await chi(chiMotPhan, d2, 50_000);
  await chi(chiHet, d3, 300_000);
  k = await soKhop(w, "chi một phần và chi hết");
  assert.deepEqual(k.hoan.get(chuaDuyet), { daChi: 0, choChi: 0 });
  assert.deepEqual(k.hoan.get(chiMotPhan), { daChi: 50_000, choChi: 150_000 });
  assert.deepEqual(k.hoan.get(chiHet), { daChi: 300_000, choChi: 0 });
});
