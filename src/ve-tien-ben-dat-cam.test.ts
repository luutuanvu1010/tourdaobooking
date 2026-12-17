// ADR-0272 Đ2 (chủ duyệt 2026-12-17): ở đơn do NHÂN VIÊN lập, tiền bên đặt đang cầm (khoản «bên đặt nhận» chưa nộp về công ty) không tính là đã thu khi mở vé — cùng tình trạng
// tiền mà đối tác tự lập đơn thì vé đã khoá sẵn (ADR-0170). «Tôi thu», «Công ty thu» (kể cả chuyển khoản chờ Kế toán) giữ như cũ. Việc GIỮ vé không đổi. Số «đã thu», «còn lại»
// ở trang đơn không đổi. Chạy qua ứng dụng thật trên SQLite tạm (tests/audit/xac-nhan-khung.mjs). Tên người, SĐT là GIẢ.
import { test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { A, ACC, ADM, PARTNER, inDays, setup, svc } from "../tests/audit/xac-nhan-khung.mjs";
import { CAU_CHO_DOI_TAC_NOP } from "./shared/ve-cau-khoa.ts";

const BEN = `pty-${PARTNER}`;
const TONG = 1_000_000; // 2 người lớn × 500.000 đ
const PNG = (n: number) => { const u = new Uint8Array(40); u.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d, 0x49, 0x48, 0x44, 0x52, 0, 0, n, n]); return u; };
type W = ReturnType<typeof setup>;

async function dung(): Promise<W> {
  const w = setup();
  const lo = await w.call("POST", "/api/ve/lo", { as: ADM, body: { catalogCode: "ZA1", nhomKhach: "ADULT", tenSanPham: "Tour đảo" } });
  assert.equal(lo.status, 201, lo.text);
  const ve = Array.from({ length: 3 }, (_x, i) => ({ noiDung: Buffer.from(PNG(i + 1)).toString("base64"), maVe: `BI.MAT.${i + 1}`, tuNgay: "2026-01-01", denNgay: "2027-12-31" }));
  assert.equal((await w.call("POST", `/api/ve/lo/${lo.json.loId}/ve`, { as: ADM, body: { ve } })).json.themDuoc, 3);
  assert.equal((await w.call("POST", `/api/ve/lo/${lo.json.loId}/xac-nhan`, { as: ADM, body: {} })).status, 200);
  return w;
}
/** Đơn Thanh toán ngay do Bán hàng An lập (bên đặt `ben`; null = khách lẻ), đã xác nhận, máy đã giữ 2 vé. */
async function don(w: W, ben: string | null): Promise<string> {
  const r = await w.call("POST", "/api/orders", { as: A, body: { customerName: "Khách Thử", customerPhone: "0912345678", services: [svc("ZA1", inDays(3))], ...(ben ? { bookerPartyId: ben } : {}) } });
  assert.equal(r.status, 201, r.text);
  const id = r.json.order.id as string;
  assert.equal((await w.call("POST", `/api/orders/${id}/status`, { as: A, body: { status: "confirmed" } })).status, 200);
  assert.equal(veGiu(w, id).length, 2);
  return id;
}
const veGiu = (w: W, id: string) => (w.q("SELECT a.id FROM vdt_allocation a WHERE a.order_id = ? AND a.released_at IS NULL", id) as { id: string }[]).map((x) => x.id);
const moAnh = async (w: W, id: string, as: string = ADM): Promise<number> => (await w.call("GET", `/api/ve/anh/${veGiu(w, id)[0]}`, { as })).status;
const thu = async (w: W, id: string, as: string, body: Record<string, unknown>): Promise<string> => {
  const r = await w.call("POST", `/api/orders/${id}/payments`, { as, body: { soTien: TONG, hinhThuc: "CASH", ...body } });
  assert.equal(r.status, 201, r.text);
  return w.q("SELECT id FROM bil_payment_receipt WHERE order_id = ? ORDER BY rowid DESC LIMIT 1", id)[0].id as string;
};
/** Số «đã thu» mà các màn tiền đọc (hàm `daThuCuaDon` qua route biên nhận tiền của đơn): không đổi theo ADR-0272 — chỉ cổng vé đọc khác. */
const tienTrenDon = async (w: W, id: string): Promise<number> => {
  const r = await w.call("GET", `/api/orders/${id}/payments`, { as: ACC });
  assert.equal(r.status, 200, r.text);
  return r.json.daThu as number;
};

test("ADR-0272 bài kiểm 1: nhân viên lập giùm đối tác, ghi «bên đặt nhận» đủ tiền ⇒ vẫn giữ 2 vé nhưng vé khoá; Kế toán xác nhận «Bên kia đã nhận» ⇒ vẫn khoá; đối tác nộp đủ về công ty ⇒ mở", async () => {
  const w = await dung();
  const id = await don(w, BEN);
  assert.equal(await moAnh(w, id), 403); // chưa thu
  const khoan = await thu(w, id, ADM, { nguoiThu: "ben_dat" });
  assert.equal(veGiu(w, id).length, 2); // việc giữ vé không đổi
  assert.equal(await moAnh(w, id), 403); // trước ADR-0272: 200
  const xem = await w.call("GET", `/api/ve/don/${id}`, { as: ADM });
  assert.equal(xem.json.thuDu, false);
  assert.equal(xem.json.choDoiTacNop, true); // cờ của câu đang có: «Đang chờ đối tác nộp tiền về công ty nên chưa xem hoặc gửi được vé.»
  assert.match(CAU_CHO_DOI_TAC_NOP, /^Đang chờ đối tác nộp tiền về công ty/);
  assert.deepEqual(xem.json.veXem, []);
  assert.equal(await tienTrenDon(w, id), TONG); // khoản thu vẫn ghi đủ trên đơn — chỉ cổng vé đọc khác
  const xn = await w.call("POST", `/api/ledger/counterparty-receipts/${khoan}/confirm`, { as: ACC, body: {} });
  assert.equal(xn.status, 200, xn.text);
  assert.equal(await moAnh(w, id), 403); // tiền vẫn ở tay bên đặt
  const nua = await w.call("POST", "/api/ledger/settlements", { as: ACC, body: { chieu: "nop", partyId: BEN, phanBo: [{ orderId: id, soTien: TONG - 1 }] } });
  assert.equal(nua.status, 201, nua.text);
  assert.equal(await moAnh(w, id), 403); // còn thiếu 1 đồng chưa nộp
  const not = await w.call("POST", "/api/ledger/settlements", { as: ACC, body: { chieu: "nop", partyId: BEN, phanBo: [{ orderId: id, soTien: 1 }] } });
  assert.equal(not.status, 201, not.text);
  assert.equal(await moAnh(w, id), 200);
});

test("ADR-0272 bài kiểm 2: nhân viên lập đơn cho khách lẻ, ghi «bên đặt nhận» đủ tiền ⇒ vé khoá", async () => {
  const w = await dung();
  const id = await don(w, null);
  await thu(w, id, ADM, { nguoiThu: "ben_dat" });
  assert.equal(veGiu(w, id).length, 2);
  assert.equal(await moAnh(w, id), 403);
});

test("ADR-0272 bài kiểm 3: đơn nhân viên lập — «Tôi thu», «Công ty thu» tiền mặt, «Công ty thu» chuyển khoản chờ Kế toán ⇒ xem được vé như cũ", async () => {
  // Chuyển khoản «Công ty thu» chỉ có ở đơn khách lẻ: đơn của đối tác chỉ nhận khoản thu hộ bằng tiền mặt (ADR-0178).
  for (const [ten, ben, as, body] of [
    ["Tôi thu (đơn lập giùm đối tác)", BEN, A, { nguoiThu: "toi" }],
    ["Công ty thu tiền mặt (đơn lập giùm đối tác)", BEN, ACC, { nguoiThu: "cong_ty" }],
    ["Tôi thu (đơn khách lẻ)", null, A, { nguoiThu: "toi" }],
    ["Công ty thu chuyển khoản chờ Kế toán (đơn khách lẻ)", null, A, { nguoiThu: "cong_ty", hinhThuc: "BANK_TRANSFER" }],
  ] as const) {
    const w = await dung();
    const id = await don(w, ben);
    await thu(w, id, as, body);
    assert.equal(await moAnh(w, id), 200, ten);
  }
});

test("ADR-0272 bài kiểm 3 (tiếp): thu 400.000 đ «Tôi thu», 600.000 đ «bên đặt nhận» ⇒ chỉ phần bên đặt cầm bị trừ, vé khoá; bên đặt nộp phần đó ⇒ mở", async () => {
  const w = await dung();
  const id = await don(w, BEN);
  await thu(w, id, A, { nguoiThu: "toi", soTien: 400_000 });
  const khoan = await thu(w, id, ADM, { nguoiThu: "ben_dat", soTien: 600_000 });
  assert.equal(await moAnh(w, id), 403);
  assert.equal((await w.call("POST", `/api/ledger/counterparty-receipts/${khoan}/confirm`, { as: ACC, body: {} })).status, 200);
  assert.equal(await moAnh(w, id), 403);
  assert.equal((await w.call("POST", "/api/ledger/settlements", { as: ACC, body: { chieu: "nop", partyId: BEN, phanBo: [{ orderId: id, soTien: 600_000 }] } })).status, 201);
  assert.equal(await moAnh(w, id), 200);
});

test("ADR-0272 + ADR-0182 Đ2 mục 12: đơn có hoa hồng — bên đặt nhận đủ tiền khách, nộp về công ty đúng giá đại lý ⇒ vé mở (phần còn ở tay bên đặt là hoa hồng)", async () => {
  const w = await dung();
  const m = await w.call("POST", "/api/pricing/hoa-hong", { as: ACC, body: { doiTuong: { loai: "VAI", code: "TRAVEL_AGENCY" }, phamVi: "ALL", kieu: "PER_PAX", moiKhach: 50_000, tuNgay: "2026-01-01" } });
  assert.equal(m.status, 201, m.text);
  const id = await don(w, BEN); // giá đại lý 2 × 450.000 = 900.000 đ
  const khoan = await thu(w, id, ADM, { nguoiThu: "ben_dat" });
  assert.equal((await w.call("POST", `/api/ledger/counterparty-receipts/${khoan}/confirm`, { as: ACC, body: {} })).status, 200);
  assert.equal(await moAnh(w, id), 403);
  assert.equal((await w.call("POST", "/api/ledger/settlements", { as: ACC, body: { chieu: "nop", partyId: BEN, phanBo: [{ orderId: id, soTien: 899_999 }] } })).status, 201);
  assert.equal(await moAnh(w, id), 403); // còn nợ công ty 1 đồng
  assert.equal((await w.call("POST", "/api/ledger/settlements", { as: ACC, body: { chieu: "nop", partyId: BEN, phanBo: [{ orderId: id, soTien: 1 }] } })).status, 201);
  assert.equal(await moAnh(w, id), 200);
});

// Chỗ ADR-0275 gặp ADR-0272 Đ2 (chủ dự án 17/12/2026: khách trả trước là trả cho đối tác, không phải trả cho công ty): «Khách thanh toán trước» của văn phòng sinh khoản thu tiền mặt
// mà người giữ tiền là BÊN ĐẶT (vai BOOKER) — đúng loại tiền ADR-0272 Đ2 trừ khi mở vé. Ai đổi vai của khoản này về nhân viên thì bài này đỏ.
test("ADR-0275 gặp ADR-0272 Đ2: nhân viên lập giùm đối tác, gõ «Khách thanh toán trước» đủ tiền ⇒ khoản thu vai bên đặt, vé khoá tới khi đối tác nộp về công ty", async () => {
  const w = await dung();
  const r = await w.call("POST", "/api/orders", { as: A, body: { customerName: "Khách Thử", customerPhone: "0912345678", services: [svc("ZA1", inDays(3))], bookerPartyId: BEN, declaredDeposit: TONG } });
  assert.equal(r.status, 201, r.text);
  const id = r.json.order.id as string;
  assert.equal((await w.call("POST", `/api/orders/${id}/status`, { as: A, body: { status: "confirmed" } })).status, 200);
  assert.equal(veGiu(w, id).length, 2);
  const khoan = w.q("SELECT id, collector_role_code AS vai, collector_party_id AS ai, amount AS so FROM bil_payment_receipt WHERE order_id = ?", id) as { id: string; vai: string; ai: string; so: number }[];
  assert.deepEqual(khoan.map((k) => [k.vai, k.ai, Number(k.so)]), [["BOOKER", BEN, TONG]]);
  assert.equal(await moAnh(w, id), 403, "tiền ở tay đối tác: vé chưa mở");
  const xem = await w.call("GET", `/api/ve/don/${id}`, { as: ADM });
  assert.equal(xem.json.thuDu, false);
  assert.equal(xem.json.choDoiTacNop, true);
  // ADR-0275 Đ2: khoản không chờ Kế toán «Bên kia đã nhận» (không có dấu chờ). Đối tác nộp thiếu 1 đồng ⇒ vẫn khoá; nộp đủ về công ty ⇒ vé mở.
  assert.equal(w.q("SELECT count(*) AS n FROM bil_receipt_recon WHERE receipt_id = ?", khoan[0]!.id)[0].n, 0);
  assert.equal((await w.call("POST", "/api/ledger/settlements", { as: ACC, body: { chieu: "nop", partyId: BEN, phanBo: [{ orderId: id, soTien: TONG - 1 }] } })).status, 201);
  assert.equal(await moAnh(w, id), 403);
  assert.equal((await w.call("POST", "/api/ledger/settlements", { as: ACC, body: { chieu: "nop", partyId: BEN, phanBo: [{ orderId: id, soTien: 1 }] } })).status, 201);
  assert.equal(await moAnh(w, id), 200);
});
