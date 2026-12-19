// ADR-0277 tiêu chí nghiệm thu 14 — đo thời gian MÁY CHỦ trả danh sách 50 đơn (GET /api/orders?limit=50), trước và sau khi máy chủ gửi tên trạng thái kèm từng đơn.
// Cùng dữ liệu thử ở hai lần đo: kịch bản này tự dựng 50 đơn qua route thật trên khung thử (tests/audit/harness.mjs: cả ứng dụng, SQLite trong tiến trình), đủ loại:
//   12 đơn Đối tác tự lập (4 chưa thu, 4 có khoản nộp «Đã chuyển tiền» đang chờ, 4 đã được Kế toán xác nhận), 12 đơn nhân viên lập (4 chưa thu, 4 thu một phần, 4 thu đủ),
//   6 đơn nhân viên lập cho đối tác có khoản «bên đặt nhận» (3 chờ xác nhận, 3 nộp đủ), 6 đơn Trả sau (3 còn nợ, 3 hết nợ), 6 đơn chưa xác nhận, 8 đơn huỷ (4 không tiền,
//   2 có tiền chưa hoàn, 2 đã chi hoàn). Người xem: Quản trị (thấy mọi đơn). 5 lượt làm nóng rồi 31 lượt đo; in trung vị (mili giây) và số đơn trả về.
// LƯU Ý: SQLite chạy ngay trong tiến trình nên con số chỉ so được «trước / sau» trên cùng máy, không phải thời gian trên D1 thật.
// Chạy từ gốc kho:  TMPDIR=$(mktemp -d) node docs/evidence/2026-12-19-adr-0277/kich-ban/do-danh-sach-50-don.mjs
import assert from "node:assert/strict";
import { seedStaff } from "../../../../tests/audit/harness.mjs";
import { A, ACC, ADM, PARTNER, SUP, inDays, setup, svc } from "../../../../tests/audit/xac-nhan-khung.mjs";

const BEN = `pty-${PARTNER}`;
const DT2 = "88888888-8888-4888-8888-888888888802"; // Đối tác thứ hai: có hạn mức Trả sau
const BEN2 = `pty-${DT2}`;
const PNG = { noiDung: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d, 0x49, 0x48, 0x44, 0x52, 7, 7, 7]).toString("base64") };
const homNay = () => new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
const w = setup();
const ok = async (p, ma, viec) => { const r = await p; assert.equal(r.status, ma, `${viec}: ${r.text}`); return r; };
seedStaff(w.sqlite, { id: DT2, phone: "0900000022", name: "Đối Tác Hai", perms: ["PARTNER"] });
const ct = String(w.q("SELECT party_id FROM v_pty_owner_company LIMIT 1")[0].party_id);
await ok(w.call("PUT", `/api/parties/${ct}/tai-khoan-nhan-tien`, { as: SUP, body: { maNganHang: "VCB", soTaiKhoan: "0011001234567", chuTaiKhoan: "CONG TY TNHH TOUR DAO", truocDo: null } }), 200, "tài khoản nhận tiền");
await ok(w.call("POST", "/api/pricing/hoa-hong", { as: ACC, body: { doiTuong: { loai: "VAI", code: "TRAVEL_AGENCY" }, phamVi: "ALL", kieu: "PER_PAX", moiKhach: 100_000, tuNgay: "2026-01-01" } }), 201, "mức hoa hồng");
await ok(w.call("POST", "/api/tra-sau/han-muc", { as: SUP, body: { partyId: BEN2, hanMuc: 50_000_000, gioTra: 168, gioAnHan: 0, lyDo: "đo danh sách" } }), 201, "hạn mức");

const lap = async (as, ma, them = {}) => (await ok(w.call("POST", "/api/orders", { as, body: { customerName: "Khách Đo", customerPhone: "0912345678", services: [svc(ma, inDays(5))], ...them } }), 201, "lập đơn")).json.order.id;
const xacNhan = (as, id) => ok(as === PARTNER || as === DT2 ? w.call("POST", `/api/orders/${id}/gui-don`, { as, body: {} }) : w.call("POST", `/api/orders/${id}/status`, { as, body: { status: "confirmed" } }), 200, "xác nhận");
const moDon = async (as, ma = "ZB1", them = {}) => { const id = await lap(as, ma, them); await xacNhan(as, id); return id; };
const thu = (id, as, nguoiThu, soTien) => ok(w.call("POST", `/api/orders/${id}/payments`, { as, body: { soTien, hinhThuc: "CASH", nguoiThu } }), 201, "khoản thu");
const khoanMoi = (id) => String(w.q("SELECT id FROM bil_payment_receipt WHERE order_id = ? AND reverses_id IS NULL AND kind_code = 'CUSTOMER_PAYMENT' ORDER BY rowid DESC", id)[0].id);
const lan = async (n, f) => { for (let i = 0; i < n; i++) await f(i); };

await lan(4, () => moDon(PARTNER, "ZA1", { paymentTerm: "PREPAID" }));
await lan(8, async (i) => {
  const id = await moDon(PARTNER, "ZA1", { paymentTerm: "PREPAID" });
  await ok(w.call("POST", `/api/orders/${id}/khoan-nop`, { as: PARTNER, body: { soTien: 800_000, ngayChuyen: homNay(), khachDaTra: 1_000_000, bienLai: PNG } }), 201, "Đã chuyển tiền");
  if (i < 4) return;
  const nid = String(w.q("SELECT id FROM bil_agent_remittance WHERE order_id = ? ORDER BY rowid DESC", id)[0].id);
  await ok(w.call("POST", `/api/orders/${id}/khoan-nop/${nid}/xac-nhan`, { as: ACC, body: { maGiaoDich: `MADO${String(i).padStart(6, "0")}`, soThucChuyen: 800_000 } }), 200, "xác nhận khoản nộp");
});
await lan(4, () => moDon(A));
await lan(4, async () => thu(await moDon(A), A, "toi", 250_000));
await lan(4, async () => thu(await moDon(A), A, "toi", 600_000));
await lan(6, async (i) => {
  const id = await moDon(A, "ZB1", { bookerPartyId: BEN });
  await thu(id, A, "ben_dat", 600_000);
  if (i < 3) return;
  await ok(w.call("POST", `/api/ledger/counterparty-receipts/${khoanMoi(id)}/confirm`, { as: ACC, body: {} }), 200, "Bên kia đã nhận");
  await ok(w.call("POST", "/api/ledger/settlements", { as: ACC, body: { chieu: "nop", partyId: BEN, phanBo: [{ orderId: id, soTien: 600_000 }] } }), 201, "nộp");
});
await lan(6, async (i) => {
  const id = await moDon(DT2, "ZB1", { paymentTerm: "CREDIT" });
  if (i >= 3) await thu(id, ACC, "cong_ty", 400_000); // giá đại lý của ZB1: 600.000 − 2 × 100.000
});
await lan(6, () => lap(ADM, "ZB1"));
const huy = (id) => ok(w.call("POST", `/api/orders/${id}/status`, { as: ADM, body: { status: "cancelled", lyDo: "KHACH_DOI_Y" } }), 200, "huỷ");
await lan(4, async () => huy(await moDon(ADM)));
await lan(4, async (i) => {
  const id = await moDon(A);
  await thu(id, A, "toi", 300_000);
  await huy(id);
  if (i < 2) return;
  const d = (await ok(w.call("POST", `/api/orders/${id}/coc/duyet`, { as: SUP, body: { loai: "hoan", soTien: 300_000, lyDo: "Khách đổi ý, hoàn theo thoả thuận" } }), 201, "duyệt hoàn")).json.duyetId;
  await ok(w.call("POST", `/api/orders/${id}/coc/chi`, { as: ACC, body: { duyetId: d, soTien: 300_000, hinhThuc: "CASH", nguoiTra: { partyId: `pty-${A}` }, ngayPhatSinh: homNay() } }), 201, "chi hoàn");
});

const goi = async () => { const t0 = performance.now(); const r = await w.call("GET", "/api/orders?limit=50", { as: ADM }); const ms = performance.now() - t0; assert.equal(r.status, 200, r.text); return { ms, r }; };
for (let i = 0; i < 5; i++) await goi();
const do_ = [];
let cuoi;
for (let i = 0; i < 31; i++) { const x = await goi(); do_.push(x.ms); cuoi = x.r; }
do_.sort((a, b) => a - b);
const ten = {};
for (const o of cuoi.json.orders) { const t = o.tenTrangThai?.ten ?? "(máy chủ chưa gửi tên)"; ten[t] = (ten[t] ?? 0) + 1; }
console.log(JSON.stringify({ soDon: cuoi.json.orders.length, tongDonTrongCSDL: w.q("SELECT count(*) n FROM orders")[0].n, trungViMs: Number(do_[15].toFixed(3)), nhoNhatMs: Number(do_[0].toFixed(3)), lonNhatMs: Number(do_[30].toFixed(3)), tenTrangThai: ten }));
