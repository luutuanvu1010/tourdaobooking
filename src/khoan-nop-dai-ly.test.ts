// ADR-0182 phần B (accepted 2026-11-13) — khoản nộp của đại lý theo từng đơn, qua ỨNG DỤNG THẬT (khung thử xac-nhan-khung, SQLite tạm, kho R2 giả).
// Đơn ví dụ của ADR: ZA1 2 người lớn × 500.000 = 1.000.000 (giá lẻ), hoa hồng 100.000/khách ⇒ giá đại lý 800.000. Đơn Thanh toán ngay do tài khoản Đối tác lập, Gửi đơn nhánh B.
// Tên người, SĐT là GIẢ.
import { test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { app, seedStaff } from "../tests/audit/harness.mjs";
import { doNhatKyHang } from "../tests/audit/nhat-ky-hang.mjs";
import { CHECKS, demViPham } from "../scripts/audit-checks.mjs";
import { A, ACC, ADM, B, H, INTERN, LAI, PARTNER, SUP, inDays, setup, svc } from "../tests/audit/xac-nhan-khung.mjs";
import { donTruocNgayAp } from "../tests/audit/chi-tien-mat.mjs";
import { chanRoiNop, huyNopSauBuoc } from "../tests/audit/chan-roi-nop.mjs";
import { CAU_CO_KHOAN_CHO, CAU_QUYET_TOAN_TRUNG, NUT_GHI_THAY } from "./shared/cong-no-dai-ly.ts";
import { AUDIT_ACTIONS } from "./shared/audit-actions.ts";

const BEN = `pty-${PARTNER}`;
const ACC2 = "45454545-4545-4545-8545-454545454545";
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d, 0x49, 0x48, 0x44, 0x52, 7, 7, 7]);
const anh = () => ({ noiDung: Buffer.from(PNG).toString("base64") });
const homNay = () => new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
type W = ReturnType<typeof setup>;

async function dung(coMuc = true): Promise<W> {
  const w = setup();
  seedStaff(w.sqlite, { id: ACC2, phone: "0900000045", name: "Kế toán Hai", perms: ["ACCOUNTING"] });
  const ct = String(w.q("SELECT party_id FROM v_pty_owner_company LIMIT 1")[0].party_id);
  const tk = await w.call("PUT", `/api/parties/${ct}/tai-khoan-nhan-tien`, { as: SUP, body: { maNganHang: "VCB", soTaiKhoan: "0011001234567", chuTaiKhoan: "CONG TY TNHH TOUR DAO", truocDo: null } });
  assert.equal(tk.status, 200, tk.text);
  if (coMuc) {
    const m = await w.call("POST", "/api/pricing/hoa-hong", { as: ACC, body: { doiTuong: { loai: "VAI", code: "TRAVEL_AGENCY" }, phamVi: "ALL", kieu: "PER_PAX", moiKhach: 100_000, tuNgay: "2026-01-01" } });
    assert.equal(m.status, 201, m.text);
  }
  return w;
}
async function donDaiLy(w: W, as = PARTNER): Promise<string> {
  const r = await w.call("POST", "/api/orders", { as, body: { customerName: "Khách Thử", customerPhone: "0912345678", services: [svc("ZA1", inDays(3))], paymentTerm: "PREPAID" } });
  assert.equal(r.status, 201, r.text);
  const id = r.json.order.id as string;
  const g = await w.call("POST", `/api/orders/${id}/gui-don`, { as, body: {} });
  assert.equal(g.status, 200, g.text);
  assert.equal(w.q("SELECT status FROM orders WHERE id = ?", id)[0].status, "confirmed", "nhánh B: xác nhận ngay khi gửi");
  return id;
}
const phieu = async (w: W, id: string, as = PARTNER) => {
  const r = await w.call("GET", `/api/orders/${id}/cong-no-dai-ly`, { as });
  assert.equal(r.status, 200, r.text);
  return r.json.phieu;
};
const ghiNop = (w: W, id: string, soTien: number, khachDaTra: number, them: Record<string, unknown> = {}, as = PARTNER) =>
  w.call("POST", `/api/orders/${id}/khoan-nop`, { as, body: { soTien, ngayChuyen: homNay(), khachDaTra, bienLai: anh(), ...them } });
const nopId = (w: W, id: string): string => String(w.q("SELECT id FROM bil_agent_remittance WHERE order_id = ? ORDER BY rowid DESC", id)[0].id);
let demMa = 0;
/** Mã giao dịch riêng cho mỗi lần xác nhận, số thực chuyển = số khoản nộp (kiểm toán 14/11: xác nhận phải kèm mã). `them` ghi đè được `maGiaoDich` / `soThucChuyen` / `boQuaTrung`. */
const xacNhan = (w: W, id: string, nid: string, as = ACC, them: Record<string, unknown> = {}) => {
  const so = Number((w.q("SELECT amount FROM bil_agent_remittance WHERE id = ?", nid)[0] as { amount?: number } | undefined)?.amount ?? 1000);
  return w.call("POST", `/api/orders/${id}/khoan-nop/${nid}/xac-nhan`, { as, body: { maGiaoDich: `MAKN${String(++demMa).padStart(6, "0")}`, soThucChuyen: so, ...them } });
};
const tuChoi = (w: W, id: string, nid: string, lyDo = "Không thấy tiền về sao kê", as = ACC) => w.call("POST", `/api/orders/${id}/khoan-nop/${nid}/tu-choi`, { as, body: { lyDo } });
const veMo = async (w: W, id: string): Promise<boolean> => {
  const r = await w.call("GET", `/api/ve/don/${id}`, { as: ADM });
  assert.equal(r.status, 200, r.text);
  return r.json.thuDu as boolean;
};
const soDu = (w: W, id: string): number => {
  const ct = String(w.q("SELECT party_id FROM v_pty_owner_company LIMIT 1")[0]?.party_id ?? "");
  let so = 0;
  for (const l of w.q("SELECT debtor_party_id d, creditor_party_id c, amount a FROM bil_debt_line WHERE order_id = ?", id) as { d: string; c: string; a: number }[]) {
    if (l.d === BEN && l.c === ct) so += l.a;
    else if (l.d === ct && l.c === BEN) so -= l.a;
  }
  return so;
};
const thuCuaDon = (w: W, id: string) =>
  (w.q("SELECT amount, collector_role_code AS vai FROM bil_payment_receipt WHERE order_id = ? AND reverses_id IS NULL ORDER BY rowid", id) as { amount: number; vai: string }[]).map((r) => ({ amount: r.amount, vai: r.vai }));

test("Ví dụ 1.000.000 / 800.000: «Đã chuyển tiền» ghi một lô (khoản chờ + «Khách đã trả bạn 1.000.000 ₫» + ảnh); Kế toán xác nhận ⇒ SETTLEMENT 800.000, nợ 0, vé mở; «Đối tác đã trả đủ» ⇒ hoa hồng 200.000, số dư 0", async () => {
  const w = await dung();
  const id = await donDaiLy(w);
  const p0 = await phieu(w, id);
  assert.equal(p0.tong, 800_000);
  assert.equal(p0.conLai, 800_000);
  assert.equal(p0.qr?.soTien, 800_000);
  assert.deepEqual([p0.nop.ghiDuoc, p0.nop.khachDaTra, p0.nop.tran], [true, 1_000_000, 800_000]);
  const r = await ghiNop(w, id, 800_000, 1_000_000);
  assert.equal(r.status, 201, r.text);
  assert.deepEqual(thuCuaDon(w, id), [{ amount: 1_000_000, vai: "BOOKER" }], "khoản «Khách đã trả bạn» đi đường «Tôi thu»: người thu là đại lý");
  assert.equal(soDu(w, id), 1_000_000, "dòng giữ hộ HELD ngay trên đại lý");
  assert.equal(w.q("SELECT count(*) n FROM bil_remittance_proof WHERE stored_at IS NOT NULL")[0].n, 1, "ảnh đã lưu kho");
  const p1 = await phieu(w, id);
  assert.equal(p1.conLai, 800_000, "khoản chờ chưa tính vào Đã thu");
  assert.equal(p1.qr, null, "đang có khoản chờ ⇒ ẩn QR");
  assert.equal(p1.ghiChuQr, CAU_CO_KHOAN_CHO);
  assert.equal(p1.nop.ghiDuoc, false);
  assert.equal(p1.nop.khoan[0].trangThai, "PENDING");
  assert.equal(await veMo(w, id), false, "chưa xác nhận ⇒ vé chưa mở");
  assert.equal((await xacNhan(w, id, nopId(w, id), PARTNER)).status, 403, "đại lý không tự xác nhận");
  assert.equal((await xacNhan(w, id, nopId(w, id), ADM)).status, 403, "Quản trị không có ô xác nhận");
  const x = await xacNhan(w, id, nopId(w, id));
  assert.equal(x.status, 200, x.text);
  assert.deepEqual(w.q("SELECT l.amount, l.kind_code k FROM bil_debt_line l JOIN bil_posting p ON p.id = l.posting_id WHERE l.order_id = ? AND p.kind_code = 'SETTLEMENT'", id).map((r: any) => [r.amount, r.k]), [[800_000, "SETTLEMENT"]]);
  assert.equal(soDu(w, id), 200_000, "đại lý còn giữ 200.000 (phần hoa hồng)");
  const p2 = await phieu(w, id);
  assert.equal(p2.conLai, 0);
  assert.equal(p2.nop.khoan[0].trangThai, "CONFIRMED");
  assert.equal(await veMo(w, id), true, "B2: đủ giá đại lý đã xác nhận ⇒ vé mở");
  assert.equal((await xacNhan(w, id, nopId(w, id))).status, 409, "xác nhận lần hai ⇒ 409");
  w.sqlite.prepare("UPDATE order_service SET depart_date = ? WHERE order_id = ?").run(inDays(0), id);
  const g = await w.call("POST", `/api/orders/${id}/delivered`, { as: SUP, body: {} });
  assert.equal(g.status, 200, g.text);
  assert.equal(soDu(w, id), 0, "hoa hồng 200.000 cấn đúng phần đại lý còn giữ — không trả hoa hồng hai lần");
});

test("Đại lý đã «Tôi thu» một phần: X = phần còn thiếu; gửi X cũ ⇒ 409 không ghi gì", async () => {
  const w = await dung();
  const id = await donDaiLy(w);
  assert.equal((await w.call("POST", `/api/orders/${id}/payments`, { as: PARTNER, body: { soTien: 400_000, hinhThuc: "CASH", nguoiThu: "toi" } })).status, 201);
  assert.equal((await phieu(w, id)).nop.khachDaTra, 600_000);
  const sai = await ghiNop(w, id, 800_000, 1_000_000);
  assert.equal(sai.status, 409, sai.text);
  assert.equal(w.q("SELECT count(*) n FROM bil_agent_remittance")[0].n, 0);
  assert.equal((await ghiNop(w, id, 800_000, 600_000)).status, 201);
  assert.deepEqual(thuCuaDon(w, id).map((t) => t.amount), [400_000, 600_000]);
});

test("Khách trả thẳng Công ty: X trừ phần đó; Công nợ còn lại và trần giảm; vượt trần ⇒ 409", async () => {
  const w = await dung();
  const id = await donDaiLy(w);
  assert.equal((await w.call("POST", `/api/orders/${id}/payments`, { as: ACC, body: { soTien: 300_000, hinhThuc: "CASH", nguoiThu: "cong_ty" } })).status, 201);
  const p = await phieu(w, id);
  assert.deepEqual([p.conLai, p.nop.tran, p.nop.khachDaTra, p.qr?.soTien], [500_000, 500_000, 700_000, 500_000]);
  assert.equal((await ghiNop(w, id, 600_000, 700_000)).status, 409);
  assert.equal((await ghiNop(w, id, 500_000, 700_000)).status, 201);
  assert.equal((await xacNhan(w, id, nopId(w, id))).status, 200);
  assert.equal((await phieu(w, id)).conLai, 0);
});

test("Khoản «Công ty thu, chuyển khoản» đối tác khai còn chờ: trần trừ khoản đó; Kế toán xác nhận khoản nộp khi còn khoản chờ ⇒ 409", async () => {
  const w = await dung();
  const id = await donDaiLy(w);
  donTruocNgayAp(w, id); // ADR-0225 Đ2: khoản «Công ty thu, chuyển khoản» ở đơn đối tác chỉ còn ở đơn xác nhận trước ngày áp
  assert.equal((await w.call("POST", `/api/orders/${id}/payments`, { as: PARTNER, body: { soTien: 200_000, hinhThuc: "BANK_TRANSFER", nguoiThu: "cong_ty", bienLai: anh() } })).status, 201);
  const p = await phieu(w, id);
  assert.deepEqual([p.conLai, p.nop.congTyCho, p.nop.tran, p.qr?.soTien], [800_000, 200_000, 600_000, 600_000]);
  assert.equal((await ghiNop(w, id, 700_000, 800_000)).status, 409, "vượt trần");
  assert.equal((await ghiNop(w, id, 600_000, 800_000)).status, 201);
  const x = await xacNhan(w, id, nopId(w, id));
  assert.equal(x.status, 409, x.text);
  assert.equal(w.q("SELECT status_code s FROM bil_agent_remittance")[0].s, "PENDING", "khoản vẫn chờ");
});

test("Bấm hai lần: lần hai ⇒ 409, không thêm khoản thu, khoản nộp, ảnh", async () => {
  const w = await dung();
  const id = await donDaiLy(w);
  assert.equal((await ghiNop(w, id, 800_000, 1_000_000)).status, 201);
  const lan2 = await ghiNop(w, id, 800_000, 0);
  assert.equal(lan2.status, 409, lan2.text);
  assert.equal(w.q("SELECT count(*) n FROM bil_agent_remittance")[0].n, 1);
  assert.equal(w.q("SELECT count(*) n FROM bil_remittance_proof")[0].n, 1);
  assert.equal(thuCuaDon(w, id).length, 1);
});

test("Bấm hai lần đua nhau (hai thẻ): khoản nộp chen vào ngay trước lô ⇒ chỉ mục duy nhất huỷ CẢ lô (không khoản thu kèm), 409", async () => {
  const w = await dung();
  const id = await donDaiLy(w);
  w.chenTruocLo((stmts: { sql: string }[]) => stmts.some((x) => /INSERT INTO bil_agent_remittance/.test(x.sql)), async () => {
    w.sqlite.prepare(`INSERT INTO bil_agent_remittance (id, order_id, agent_party_id, amount, transfer_date, status_code, created_at, created_by, updated_at, updated_by)
      VALUES ('chen-truoc', ?, ?, 100, ?, 'PENDING', ?, ?, ?, ?)`).run(id, BEN, homNay(), new Date().toISOString(), PARTNER, new Date().toISOString(), PARTNER);
  });
  const r = await ghiNop(w, id, 800_000, 1_000_000);
  assert.equal(r.status, 409, r.text);
  assert.equal(thuCuaDon(w, id).length, 0, "khoản thu kèm không lọt");
  assert.equal(w.q("SELECT count(*) n FROM bil_remittance_proof")[0].n, 0);
});

test("Khe đọc–ghi (kiểm độc lập THẤP-2): đơn bị huỷ ngay trước lô ⇒ khoản nộp không chèn VÀ khoản «Khách đã trả bạn» kèm cũng không (không dòng giữ hộ mồ côi), 409", async () => {
  const w = await dung();
  const id = await donDaiLy(w);
  w.chenTruocLo((stmts: { sql: string }[]) => stmts.some((x) => /INSERT INTO bil_agent_remittance/.test(x.sql)), async () => {
    // Giả «người khác vừa huỷ đơn»: bỏ trigger đòi dòng lý do huỷ CHỈ trên SQLite tạm của bài, rồi đổi trạng thái.
    w.sqlite.exec("DROP TRIGGER orders_cancel_requires_reason");
    w.sqlite.prepare("UPDATE orders SET status = 'cancelled', updated_at = ? WHERE id = ?").run(new Date().toISOString(), id);
  });
  const r = await ghiNop(w, id, 800_000, 1_000_000);
  assert.equal(r.status, 409, r.text);
  assert.equal(w.q("SELECT count(*) n FROM bil_agent_remittance")[0].n, 0);
  assert.equal(thuCuaDon(w, id).length, 0, "khoản thu kèm không lọt");
  assert.equal(w.q("SELECT count(*) n FROM bil_debt_line WHERE order_id = ?", id)[0].n, 0, "không dòng giữ hộ mồ côi");
});

test("Ghi trùng qua quyết toán: đơn có khoản nộp chờ ⇒ quyết toán «nộp» của đại lý 409; Đối tác khai «Công ty thu» 409; xác nhận vượt Công nợ còn lại 409", async () => {
  const w = await dung();
  const id = await donDaiLy(w);
  assert.equal((await ghiNop(w, id, 800_000, 1_000_000)).status, 201);
  const qt = await w.call("POST", "/api/ledger/settlements", { as: ACC, body: { chieu: "nop", partyId: BEN, phanBo: [{ orderId: id, soTien: 800_000 }] } });
  assert.equal(qt.status, 409, qt.text);
  assert.equal(qt.json.error.message, CAU_QUYET_TOAN_TRUNG);
  const ct = await w.call("POST", `/api/orders/${id}/payments`, { as: PARTNER, body: { soTien: 100_000, hinhThuc: "CASH", nguoiThu: "cong_ty" } });
  assert.equal(ct.status, 409, ct.text);
  // Lớp CSDL (khe đọc–ghi): trigger chặn «Công ty thu» của chính người có khoản nộp chờ dù lọt qua máy chủ.
  assert.throws(() => w.sqlite.prepare(`INSERT INTO bil_payment_receipt (id, order_id, kind_code, amount, collector_party_id, collector_role_code, method_code, collected_for_party_id, stage_code,
      occurred_date, reverses_id, note, created_at, created_by, updated_at, updated_by) SELECT 'x', ?, 'CUSTOMER_PAYMENT', 1, collector_party_id, 'COMPANY', 'CASH', collected_for_party_id, 'PREPAID', ?, NULL, NULL, ?, ?, ?, ?
      FROM bil_payment_receipt WHERE order_id = ? LIMIT 1`).run(id, homNay(), "t", PARTNER, "t", PARTNER, id), /remittance_pending_company/);
});

test("Xác nhận kiểm lại trần: Kế toán tăng hoa hồng sau khi đại lý ghi ⇒ Công nợ còn lại < khoản nộp ⇒ 409, khoản vẫn chờ", async () => {
  const w = await dung();
  const id = await donDaiLy(w);
  assert.equal((await ghiNop(w, id, 800_000, 1_000_000)).status, 201);
  const dv = String(w.q("SELECT id FROM order_service WHERE order_id = ?", id)[0].id);
  const t = await w.call("POST", `/api/orders/${id}/thuong-mai/${dv}`, { as: ACC, body: { lyDo: "thoả thuận riêng với đại lý", hoaHong: { kieu: "RATE", tyLeBp: 3000 } } });
  assert.equal(t.status, 200, t.text);
  assert.equal((await phieu(w, id)).conLai, 700_000, "Đ1 mục 4: sửa mức sau xác nhận thì nợ đổi theo");
  const x = await xacNhan(w, id, nopId(w, id));
  assert.equal(x.status, 409, x.text);
  assert.equal(w.q("SELECT status_code s FROM bil_agent_remittance")[0].s, "PENDING");
});

test("Khe phần A (Đ1 mục 4): điều chỉnh có duyệt tăng hoa hồng 50.000 SAU «Đối tác đã trả đủ» ⇒ Công nợ còn lại giảm 50.000 («Tour Đảo nợ đại lý 50.000»)", async () => {
  const w = await dung();
  const id = await donDaiLy(w);
  assert.equal((await ghiNop(w, id, 800_000, 1_000_000)).status, 201);
  assert.equal((await xacNhan(w, id, nopId(w, id))).status, 200);
  w.sqlite.prepare("UPDATE order_service SET depart_date = ? WHERE order_id = ?").run(inDays(0), id);
  assert.equal((await w.call("POST", `/api/orders/${id}/delivered`, { as: SUP, body: {} })).status, 200);
  assert.equal((await phieu(w, id)).conLai, 0);
  const ct = String(w.q("SELECT party_id FROM v_pty_owner_company LIMIT 1")[0].party_id);
  const yc = await w.call("POST", "/api/ledger/adjustments", { as: ACC, body: { loai: "dieu_chinh", orderId: id, benNo: ct, benDuocNo: BEN, loaiDong: "HOA_HONG", soTien: 50_000, lyDo: "thưởng thêm hoa hồng cho đại lý" } });
  assert.equal(yc.status, 201, yc.text);
  assert.equal((await w.call("POST", `/api/ledger/adjustment-requests/${yc.json.yeuCauId}/approve`, { as: ACC2 })).status, 201);
  assert.equal((await phieu(w, id)).conLai, -50_000, "hoa hồng tăng sau giao ⇒ Tour Đảo nợ đại lý 50.000");
});

test("Từ chối có lý do ⇒ đại lý thấy lý do; khoản «Khách đã trả bạn» vẫn giữ; ghi được khoản mới (X = 0)", async () => {
  const w = await dung();
  const id = await donDaiLy(w);
  assert.equal((await ghiNop(w, id, 800_000, 1_000_000)).status, 201); // nộp đủ thì mới có dòng khai kèm (ADR-0286)
  const nid = nopId(w, id);
  assert.equal((await tuChoi(w, id, nid, "ngắn")).status, 400, "lý do quá ngắn");
  const tc = await tuChoi(w, id, nid);
  assert.equal(tc.status, 200, tc.text);
  const p = await phieu(w, id);
  assert.equal(p.nop.khoan[0].trangThai, "REJECTED");
  assert.equal(p.nop.khoan[0].lyDoTuChoi, "Không thấy tiền về sao kê", "đại lý thấy lý do");
  assert.deepEqual(thuCuaDon(w, id), [{ amount: 1_000_000, vai: "BOOKER" }]);
  assert.equal(p.nop.ghiDuoc, true, "từ chối xong ghi được khoản mới");
  assert.equal(p.nop.khachDaTra, 0);
  assert.equal((await tuChoi(w, id, nid)).status, 409, "khoản đã quyết");
});

test("Người ghi ≠ người xác nhận: khoản do chính Kế toán ghi (ca dữ liệu) thì Kế toán đó không xác nhận / từ chối được", async () => {
  const w = await dung();
  const id = await donDaiLy(w);
  const nid = "12121212-1212-4212-8212-121212121212";
  w.sqlite.prepare(`INSERT INTO bil_agent_remittance (id, order_id, agent_party_id, amount, transfer_date, status_code, created_at, created_by, updated_at, updated_by)
    VALUES (?, ?, ?, 100, ?, 'PENDING', ?, ?, ?, ?)`).run(nid, id, BEN, homNay(), new Date().toISOString(), ACC, new Date().toISOString(), ACC);
  const x = await xacNhan(w, id, nid);
  assert.equal(x.status, 409, x.text);
  assert.equal(x.json.error.code, "tach_nguoi");
  assert.equal((await tuChoi(w, id, nid)).json.error.code, "tach_nguoi");
  assert.notEqual((await xacNhan(w, id, nid, ACC2)).json?.error?.code, "tach_nguoi");
});

test("Tài khoản Đối tác không có phiếu (đơn của đại lý khác; tài khoản lai Bán hàng + Đối tác không phải bên đặt): không ghi được khoản nộp, cổng vé như cũ", async () => {
  const w = await dung();
  const DT2 = "73737373-7373-4373-8373-737373737373";
  seedStaff(w.sqlite, { id: DT2, phone: "0900000073", name: "Đối Tác Khác", perms: ["PARTNER"] });
  const id = await donDaiLy(w);
  const khac = await ghiNop(w, id, 800_000, 1_000_000, {}, DT2);
  assert.ok([403, 404].includes(khac.status), khac.text);
  const lai = await ghiNop(w, id, 800_000, 1_000_000, {}, LAI);
  assert.ok([403, 404].includes(lai.status), lai.text);
  // Đơn văn phòng lập (Bán hàng), khách lẻ: không phải đơn có phiếu của Đối tác nào.
  const r = await w.call("POST", "/api/orders", { as: A, body: { customerName: "Khách Lẻ", customerPhone: "0912345679", services: [svc("ZA1", inDays(3))] } });
  assert.equal(r.status, 201, r.text);
  const vp = r.json.order.id as string;
  assert.equal((await w.call("POST", `/api/orders/${vp}/status`, { as: A, body: { status: "confirmed" } })).status, 200);
  assert.ok([403, 404].includes((await ghiNop(w, vp, 100_000, 1_000_000)).status));
  assert.equal(w.q("SELECT count(*) n FROM bil_agent_remittance")[0].n, 0);
});

test("B2: đơn Đối tác thiếu mức (giá đại lý = giá lẻ) giữ cổng cũ — nộp 800.000 chưa đủ ⇒ vé chưa mở", async () => {
  const w = await dung(false);
  const id = await donDaiLy(w);
  const p = await phieu(w, id);
  assert.equal(p.conLai, 1_000_000);
  assert.equal((await ghiNop(w, id, 800_000, 0)).status, 201); // một phần ⇒ không khai tiền khách (ADR-0286)
  assert.equal((await xacNhan(w, id, nopId(w, id))).status, 200);
  assert.equal(await veMo(w, id), false, "Công nợ còn lại 200.000 > 0");
});

test("Đơn chưa xác nhận (nháp) không ghi được khoản nộp; ảnh bắt buộc; ngày sau hôm nay bị chặn", async () => {
  const w = await dung();
  const r = await w.call("POST", "/api/orders", { as: PARTNER, body: { customerName: "Khách Thử", customerPhone: "0912345678", services: [svc("ZA1", inDays(3))], paymentTerm: "PREPAID" } });
  const nhap = r.json.order.id as string;
  assert.equal((await ghiNop(w, nhap, 100_000, 1_000_000)).status, 409);
  const id = await donDaiLy(w);
  assert.equal((await ghiNop(w, id, 100_000, 0, { bienLai: null })).status, 400);
  assert.equal((await ghiNop(w, id, 100_000, 0, { ngayChuyen: "2999-01-01" })).status, 400);
  assert.equal(w.q("SELECT count(*) n FROM bil_agent_remittance")[0].n, 0);
});

test("Ảnh biên lai khoản nộp: đại lý chủ khoản, Kế toán, Quản trị xem được (nhật ký trước); Bán hàng, đối tác khác không; Toàn quyền gỡ có lý do", async () => {
  const w = await dung();
  const id = await donDaiLy(w);
  assert.equal((await ghiNop(w, id, 800_000, 1_000_000)).status, 201);
  const nid = nopId(w, id);
  for (const as of [PARTNER, ACC, ADM, SUP]) assert.equal((await w.call("GET", `/api/orders/${id}/khoan-nop/${nid}/bien-lai`, { as })).status, 200, as);
  assert.equal((await w.call("GET", `/api/orders/${id}/khoan-nop/${nid}/bien-lai`, { as: A })).status, 403);
  assert.ok(Number(w.q("SELECT count(*) n FROM audit_log WHERE action = 'agent_remittance_proof_viewed'")[0].n) >= 4);
  assert.equal((await w.call("POST", `/api/orders/${id}/khoan-nop/${nid}/bien-lai/go`, { as: ACC, body: { lyDo: "Gửi nhầm ảnh" } })).status, 403);
  assert.equal((await w.call("POST", `/api/orders/${id}/khoan-nop/${nid}/bien-lai/go`, { as: SUP, body: { lyDo: "Gửi nhầm ảnh" } })).status, 200);
  assert.equal((await w.call("GET", `/api/orders/${id}/khoan-nop/${nid}/bien-lai`, { as: ACC })).status, 404);
  assert.equal((await phieu(w, id)).nop.khoan[0].bienLai, "DA_GO");
  const ds = doNhatKyHang(w.sqlite, ["bil_remittance_proof.content_hash", "bil_remittance_proof.storage_key"]);
  assert.deepEqual(ds.lo, [], "nhật ký chứa giá trị hạng N3 (khoá kho / băm ảnh khoản nộp)");
});

test("Kho hỏng khi đặt ảnh: khoản nộp vẫn ghi (ảnh «chưa tải xong»), R-BIL-BL1 thấy sau 1 giờ, hàng chờ dọn kho thấy và chạy lại được; nhật ký không lộ N3", async () => {
  const w = await dung();
  const id = await donDaiLy(w);
  w.r2BienLai.hong.put = true;
  const r = await ghiNop(w, id, 800_000, 1_000_000);
  assert.equal(r.status, 201, r.text);
  assert.equal(r.json.bienLaiChuaTaiXong, true);
  assert.equal((await phieu(w, id)).nop.khoan[0].bienLai, "CHUA_TAI_XONG");
  // Giả «đã qua 3 giờ»: bỏ trigger giữ mốc tạo CHỈ trên SQLite tạm của bài (không nới luật nào của mã).
  w.sqlite.exec("DROP TRIGGER bil_remittance_proof_identity");
  w.sqlite.prepare("UPDATE bil_remittance_proof SET created_at = ?").run(new Date(Date.now() - 3 * 3600_000).toISOString());
  const c = CHECKS.find((x: any) => x.code === "R-BIL-BL1");
  assert.equal(demViPham(c, w.sqlite.prepare(c.sql.replace(/\s+/g, " ").trim()).all()), 1, "R-BIL-BL1 đếm ảnh khoản nộp tải dở dang");
  const cho = await w.call("GET", "/api/ledger/bien-lai-cho-xoa", { as: SUP });
  assert.equal(cho.status, 200, cho.text);
  assert.equal(cho.json.anh.length, 1);
  w.r2BienLai.hong.put = false;
  const lai = await w.call("POST", "/api/ledger/bien-lai-cho-xoa/chay-lai", { as: SUP, body: {} });
  assert.equal(lai.status, 200, lai.text);
  assert.equal((await phieu(w, id)).nop.khoan[0].bienLai, "CHUA_CO", "tải dở quá hạn ⇒ quyết xoá, khoản thành «Chưa có biên lai»");
  assert.equal(w.q("SELECT count(*) n FROM bil_remittance_proof WHERE r2_deleted_at IS NOT NULL")[0].n, 1);
  const ds = doNhatKyHang(w.sqlite, ["bil_remittance_proof.content_hash", "bil_remittance_proof.storage_key"]);
  assert.deepEqual(ds.lo, []);
});

test("Danh sách chờ cho Kế toán: thấy khoản chờ kèm cờ «còn Công ty thu chờ»; Đối tác, Bán hàng không xem được", async () => {
  const w = await dung();
  const id = await donDaiLy(w);
  assert.equal((await ghiNop(w, id, 800_000, 1_000_000)).status, 201);
  const r = await w.call("GET", "/api/ledger/khoan-nop-cho", { as: ACC });
  assert.equal(r.status, 200, r.text);
  assert.equal(r.json.ds.length, 1);
  assert.equal(r.json.ds[0].soTien, 800_000);
  assert.equal(r.json.ds[0].coCongTyCho, false);
  assert.equal((await w.call("GET", "/api/ledger/khoan-nop-cho", { as: PARTNER })).status, 403);
  assert.equal((await w.call("GET", "/api/ledger/khoan-nop-cho", { as: A })).status, 403);
  assert.equal((await w.call("GET", "/api/ledger/khoan-nop-cho", { as: ACC2 })).status, 200);
});

// ---- Kiểm toán 14/11: mã giao dịch ngân hàng của khoản nộp (migration 0166), cờ ảnh trùng, khoản đã xác nhận không lệch sổ ----
const MA = (n: string) => `XNMA${n}`;
const trangThaiNop = (w: W, nid: string) => String(w.q("SELECT status_code s FROM bil_agent_remittance WHERE id = ?", nid)[0].s);
const LY_DO_TRUNG = "Một lần chuyển trả hai đơn của cùng đại lý";
/** Một đơn đại lý có khoản nộp chờ 800.000 (ví dụ ADR: giá đại lý 800.000). */
async function donCoNop(w: W): Promise<{ id: string; nid: string }> {
  const id = await donDaiLy(w);
  const r = await ghiNop(w, id, 800_000, 1_000_000);
  assert.equal(r.status, 201, r.text);
  return { id, nid: nopId(w, id) };
}

test("T1(a) xác nhận thiếu mã hoặc số thực chuyển ⇒ 400, khoản vẫn chờ, không phiếu; đủ cả hai ⇒ 200 và có dòng mã, nhật ký không chép mã", async () => {
  const w = await dung();
  const { id, nid } = await donCoNop(w);
  const goi = (body: unknown) => w.call("POST", `/api/orders/${id}/khoan-nop/${nid}/xac-nhan`, { as: ACC, body });
  for (const body of [{}, { maGiaoDich: MA("0001") }, { soThucChuyen: 800_000 }]) {
    const r = await goi(body);
    assert.equal(r.status, 400, r.text);
  }
  assert.equal((await goi({ maGiaoDich: "ab", soThucChuyen: 800_000 })).status, 400, "mã quá ngắn");
  assert.equal((await goi({ maGiaoDich: MA("0001"), soThucChuyen: 0 })).status, 400, "số thực chuyển phải > 0");
  assert.equal(trangThaiNop(w, nid), "PENDING");
  assert.equal(w.q("SELECT count(*) n FROM bil_posting WHERE kind_code = 'SETTLEMENT'")[0].n, 0);
  assert.equal(w.q("SELECT count(*) n FROM bil_remittance_bank_txn")[0].n, 0);
  const ok = await goi({ maGiaoDich: "xn ma-0001", soThucChuyen: 800_000 });
  assert.equal(ok.status, 200, ok.text);
  assert.equal(trangThaiNop(w, nid), "CONFIRMED");
  assert.equal(w.q("SELECT txn_code c FROM bil_remittance_bank_txn WHERE remittance_id = ?", nid)[0].c, "XNMA0001", "mã được chuẩn hoá khi lưu");
  for (const d of w.q("SELECT detail FROM audit_log WHERE order_id = ?", id)) assert.doesNotMatch(String(d.detail ?? ""), /XNMA0001/);
});

test("T1(b)(c)(d) hai khoản nộp cùng mã: khác số thực chuyển ⇒ 409; tổng vượt ⇒ 409 (khoản vẫn chờ); tổng không vượt ⇒ cả hai qua (sau cảnh báo cùng mã khác đơn, gửi lại kèm lý do)", async () => {
  const w = await dung();
  const a = await donCoNop(w);
  const b = await donCoNop(w);
  const goi = (x: { id: string; nid: string }, body: Record<string, unknown>) => w.call("POST", `/api/orders/${x.id}/khoan-nop/${x.nid}/xac-nhan`, { as: ACC, body });
  const boQuaTrung = [{ ma: "ma_giao_dich_khac_don", lyDo: LY_DO_TRUNG }];
  // (d) 1.600.000 thực chuyển cho hai khoản 800.000 + 800.000: lần một qua; lần hai bị cảnh báo «khác đơn», gửi lại kèm lý do thì qua.
  assert.equal((await goi(a, { maGiaoDich: MA("0010"), soThucChuyen: 1_600_000 })).status, 200);
  const canh = await goi(b, { maGiaoDich: MA("0010"), soThucChuyen: 1_600_000 });
  assert.equal(canh.status, 409, canh.text);
  assert.equal(canh.json.error.code, "co_the_trung");
  assert.equal(trangThaiNop(w, b.nid), "PENDING");
  // (c) cùng mã, số thực chuyển khác số đã ghi ⇒ 409, kèm số đã ghi để điền sẵn
  const lech = await goi(b, { maGiaoDich: MA("0010"), soThucChuyen: 1_700_000, boQuaTrung });
  assert.equal(lech.status, 409, lech.text);
  assert.equal(lech.json.error.code, "bank_txn_amount_mismatch");
  assert.equal(lech.json.error.soThucChuyen, 1_600_000);
  assert.equal(trangThaiNop(w, b.nid), "PENDING");
  const qua = await goi(b, { maGiaoDich: MA("0010"), soThucChuyen: 1_600_000, boQuaTrung });
  assert.equal(qua.status, 200, qua.text);
  assert.equal(w.q("SELECT count(*) n FROM bil_remittance_bank_txn WHERE txn_code = ?", MA("0010"))[0].n, 2);
  assert.equal(w.q("SELECT count(*) n FROM audit_log WHERE action = 'ledger_duplicate_overridden'")[0].n, 1, "«vẫn ghi» vào nhật ký");
  // (b) khoản thứ ba trên mã 1.600.000 đã chia hết ⇒ tổng vượt
  const c = await donCoNop(w);
  const vuot = await goi(c, { maGiaoDich: MA("0010"), soThucChuyen: 1_600_000, boQuaTrung });
  assert.equal(vuot.status, 409, vuot.text);
  assert.equal(vuot.json.error.code, "bank_txn_over");
  assert.equal(trangThaiNop(w, c.nid), "PENDING");
  assert.equal(w.q("SELECT count(*) n FROM bil_posting WHERE kind_code = 'SETTLEMENT'")[0].n, 2, "khoản thứ ba không sinh phiếu");
});

test("T1(b) khoản nộp + một khoản «Công ty thu, chuyển khoản» cùng mã: tổng vượt số thực chuyển ⇒ 409 ở cả hai chiều", async () => {
  const w = await dung();
  const a = await donCoNop(w);
  const kt = await donDaiLy(w);
  donTruocNgayAp(w, kt); // ADR-0225 Đ2: như trên
  const boQuaTrung = [{ ma: "ma_giao_dich_khac_don", lyDo: LY_DO_TRUNG }];
  const ma = MA("0020");
  // Chiều 1: khoản «Công ty thu» 300.000 gắn mã trước (số thực chuyển 1.000.000); khoản nộp 800.000 cùng mã ⇒ 1.100.000 > 1.000.000
  const thu = await w.call("POST", `/api/orders/${kt}/payments`, { as: ACC, body: { soTien: 300_000, hinhThuc: "BANK_TRANSFER", nguoiThu: "cong_ty", maGiaoDich: ma, soThucChuyen: 1_000_000 } });
  assert.equal(thu.status, 201, thu.text);
  const vuot = await w.call("POST", `/api/orders/${a.id}/khoan-nop/${a.nid}/xac-nhan`, { as: ACC, body: { maGiaoDich: ma, soThucChuyen: 1_000_000, boQuaTrung } });
  assert.equal(vuot.status, 409, vuot.text);
  assert.equal(vuot.json.error.code, "bank_txn_over");
  assert.equal(trangThaiNop(w, a.nid), "PENDING");
  // Vừa đủ: số thực chuyển 1.100.000 cho cả hai ⇒ khoản «Công ty thu» đã ghi số 1.000.000 nên lệch ⇒ mismatch
  const lech = await w.call("POST", `/api/orders/${a.id}/khoan-nop/${a.nid}/xac-nhan`, { as: ACC, body: { maGiaoDich: ma, soThucChuyen: 1_100_000, boQuaTrung } });
  assert.equal(lech.status, 409, lech.text);
  assert.equal(lech.json.error.code, "bank_txn_amount_mismatch");
  // Chiều 2: khoản nộp xác nhận trước với mã mới (1.000.000), rồi «Công ty thu» 300.000 cùng mã ⇒ vượt
  const ma2 = MA("0021");
  assert.equal((await w.call("POST", `/api/orders/${a.id}/khoan-nop/${a.nid}/xac-nhan`, { as: ACC, body: { maGiaoDich: ma2, soThucChuyen: 1_000_000 } })).status, 200);
  const kt2 = await donDaiLy(w);
  donTruocNgayAp(w, kt2);
  const vuot2 = await w.call("POST", `/api/orders/${kt2}/payments`, { as: ACC, body: { soTien: 300_000, hinhThuc: "BANK_TRANSFER", nguoiThu: "cong_ty", maGiaoDich: ma2, soThucChuyen: 1_000_000, boQuaTrung } });
  assert.equal(vuot2.status, 409, vuot2.text);
  assert.equal(vuot2.json.error.code, "bank_txn_over");
});

test("T1(e) cờ ảnh trùng: chỉ Kế toán thấy, đúng khi băm trùng khoản khác, sai khi ảnh khác; băm không lọt ra phiếu", async () => {
  const w = await dung();
  const a = await donCoNop(w);
  const b = await donCoNop(w); // cùng bytes PNG ⇒ cùng băm
  const doc = async (id: string, as: string) => (await w.call("GET", `/api/orders/${id}/cong-no-dai-ly`, { as }));
  const ra = await doc(b.id, ACC);
  assert.equal(ra.status, 200, ra.text);
  assert.equal(ra.json.phieu.nop.khoan[0].bienLaiTrung, true, "ảnh trùng ảnh khoản nộp khác");
  const bam = String(w.q("SELECT content_hash h FROM bil_remittance_proof LIMIT 1")[0].h);
  assert.ok(bam.length === 64);
  assert.ok(!ra.text.includes(bam), "băm không ra ngoài");
  assert.ok(!(await doc(a.id, ACC)).text.includes(bam));
  const dl = await doc(b.id, PARTNER);
  assert.equal(dl.status, 200, dl.text);
  assert.equal(dl.json.phieu.nop.khoan[0].bienLaiTrung, undefined, "đại lý không thấy cờ");
  assert.ok(!dl.text.includes(bam));
  // Ảnh khác ⇒ không cờ. Đổi băm của khoản b (SQLite tạm: bỏ trigger một chiều CHỈ trong bài).
  w.sqlite.exec("DROP TRIGGER bil_remittance_proof_hash_one_way");
  w.sqlite.prepare("UPDATE bil_remittance_proof SET content_hash = ? WHERE remittance_id = ?").run("c".repeat(64), b.nid);
  assert.equal((await doc(b.id, ACC)).json.phieu.nop.khoan[0].bienLaiTrung, false);
  // Trả băm của b về băm của a ⇒ lại trùng
  w.sqlite.prepare("UPDATE bil_remittance_proof SET content_hash = ? WHERE remittance_id = ?").run(String(w.q("SELECT content_hash h FROM bil_remittance_proof WHERE remittance_id = ?", a.nid)[0].h), b.nid);
  assert.equal((await doc(b.id, ACC)).json.phieu.nop.khoan[0].bienLaiTrung, true);
  // Không chặn: xác nhận khoản có cờ vẫn được
  assert.equal((await xacNhan(w, b.id, b.nid)).status, 200);
});

test("T2(a) «huỷ dòng sổ» trên dòng quyết toán của khoản nộp đã xác nhận ⇒ 409, sổ không đổi, khoản vẫn đã xác nhận", async () => {
  const w = await dung();
  const { id, nid } = await donCoNop(w);
  assert.equal((await xacNhan(w, id, nid)).status, 200);
  const dong = String(w.q("SELECT l.id i FROM bil_debt_line l JOIN bil_posting p ON p.id = l.posting_id WHERE p.kind_code = 'SETTLEMENT' AND l.order_id = ?", id)[0].i);
  const dem = Number(w.q("SELECT count(*) n FROM bil_debt_line")[0].n);
  const r = await w.call("POST", "/api/ledger/adjustments", { as: ACC, body: { loai: "dao_dong", lineId: dong, lyDo: "ghi nhầm dòng quyết toán" } });
  assert.equal(r.status, 409, r.text);
  assert.equal(r.json.error.code, "remittance_line_needs_approval");
  assert.equal(Number(w.q("SELECT count(*) n FROM bil_debt_line")[0].n), dem, "không dòng đảo nào được ghi");
  assert.equal(trangThaiNop(w, nid), "CONFIRMED");
});

// ---- ADR-0246 Đ1 (chủ duyệt 8/12/2026): «đối tác tự ghi được» tính theo NGƯỜI LẬP đơn, tài khoản phải CÒN HOẠT ĐỘNG ----
test("doiTacTuGhiDuoc: người lập là tài khoản Đối tác đang hoạt động có hồ sơ là bên đặt ⇒ true; ngưng, hồ sơ khác, văn phòng lập giùm, lai Kế toán + Đối tác, bên đặt null, mã lạ ⇒ false", async () => {
  const w = setup();
  const LAI_KT = "46464646-4646-4646-8646-464646464646";
  seedStaff(w.sqlite, { id: LAI_KT, phone: "0900000046", name: "Lai Kế toán", perms: ["ACCOUNTING", "PARTNER"] });
  const f = (nguoiLap: string, ben: string | null): Promise<boolean> => app.doiTacTuGhiDuoc(w.env.DB, nguoiLap, ben);
  assert.equal(await f(PARTNER, BEN), true, "Đối tác đang hoạt động, hồ sơ là bên đặt");
  assert.equal(await f(PARTNER, `pty-${A}`), false, "hồ sơ khác bên đặt");
  assert.equal(await f(A, BEN), false, "Bán hàng lập giùm, kể cả khi bên đặt có tài khoản Đối tác đang hoạt động");
  assert.equal(await f(LAI_KT, `pty-${LAI_KT}`), false, "lai Kế toán + Đối tác giữ ledger.write ⇒ không phải tài khoản Đối tác");
  assert.equal(await f(PARTNER, null), false, "bên đặt null");
  assert.equal(await f("00000000-0000-4000-8000-000000000000", BEN), false, "mã người lập không tồn tại");
  w.sqlite.prepare("UPDATE staff SET active = 0 WHERE id = ?").run(PARTNER);
  assert.equal(await f(PARTNER, BEN), false, "cùng tài khoản đó đã ngưng");
});

// ---- ADR-0246 Đ1–Đ3 (chủ duyệt 8/12/2026; kế hoạch bản 2 Task 2): văn phòng xem phiếu và ghi thay «đối tác đã chuyển tiền» ----
// Số theo đơn ví dụ của tệp này (ZA1 2 × 500.000 = 1.000.000; hoa hồng vai «Đại lý du lịch» 100.000/khách ⇒ giá đại lý 800.000) thay cho 1.000.000 / 10% của kế hoạch.
const BEN_LE = "pty-a1a1a1a1-a1a1-4a1a-8a1a-a1a1a1a1a1a1"; // id hồ sơ dạng UUID (máy chủ chỉ nhận PARTY_ID_RE)
const BEN_TC = "pty-b2b2b2b2-b2b2-4b2b-8b2b-b2b2b2b2b2b2";
const AT0 = "2026-01-01T00:00:00.000Z";
/** Hồ sơ bên đặt KHÔNG có tài khoản, mở vai `vai` (mặc định «Đại lý du lịch» — vai được hưởng). */
function benKhongTaiKhoan(w: W, id: string, kind: "PERSON" | "ORGANIZATION" = "PERSON", vai = "TRAVEL_AGENCY"): void {
  w.sqlite.prepare("INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES (?, ?, ?, 1, ?, ?)").run(id, kind, kind === "PERSON" ? "Ba" : "Công ty Lữ Hành Thử", AT0, AT0); // tên hiển thị cá nhân = họ tên (luật R-N1-3)
  if (kind === "PERSON") w.sqlite.prepare("INSERT INTO pty_person (party_id, given_name, created_at, updated_at) VALUES (?, 'Ba', ?, ?)").run(id, AT0, AT0);
  else w.sqlite.prepare("INSERT INTO pty_organization (party_id, legal_name, created_at, updated_at) VALUES (?, 'Công ty Lữ Hành Thử', ?, ?)").run(id, AT0, AT0);
  w.sqlite.prepare("INSERT INTO pty_party_role (id, party_id, role_type_code, location_id, valid_from_date, created_at, updated_at) VALUES (?, ?, ?, NULL, '2026-01-01', ?, ?)").run(`r-${id}-${vai}`, id, vai, AT0, AT0);
}
/** Đơn văn phòng lập (Bán hàng `as`) cho bên đặt `ben`, đã xác nhận. */
async function donVanPhong(w: W, ben: string, as = A): Promise<string> {
  const r = await w.call("POST", "/api/orders", { as, body: { customerName: "Khách Thử", customerPhone: "0912345678", bookerPartyId: ben, paymentTerm: "PREPAID", services: [svc("ZA1", inDays(3))] } });
  assert.equal(r.status, 201, r.text);
  const id = r.json.order.id as string;
  const c = await w.call("POST", `/api/orders/${id}/status`, { as, body: { status: "confirmed" } });
  assert.equal(c.status, 200, c.text);
  return id;
}
const ghiThay = (w: W, id: string, soTien: number, khachDaTra: number, as = A, them: Record<string, unknown> = {}) =>
  w.call("POST", `/api/orders/${id}/khoan-nop-thay`, { as, body: { soTien, ngayChuyen: homNay(), khachDaTra, bienLai: anh(), ...them } });
const phieuR = (w: W, id: string, as: string) => w.call("GET", `/api/orders/${id}/cong-no-dai-ly`, { as });
/** Đặt người phụ trách của đơn (mỗi đơn một dòng mở: đóng dòng đang mở trước). */
const nguoiPhuTrach = (w: W, id: string, staffId: string) => {
  w.sqlite.prepare("UPDATE dsp_assignment SET valid_to_at = ?, updated_at = ? WHERE order_id = ? AND valid_to_at IS NULL").run(AT0, AT0, id);
  return w.sqlite.prepare(`INSERT INTO dsp_assignment (id, order_id, task_kind_code, party_id, status_code, valid_from_at, created_at, created_by, updated_at, updated_by) VALUES (?, ?, 'HANDLE', ?, 'PENDING', ?, ?, NULL, ?, NULL)`)
    .run(crypto.randomUUID(), id, `pty-${staffId}`, AT0, AT0, AT0);
};
const dem = (w: W, bang: string, id: string): number => Number(w.q(`SELECT count(*) n FROM ${bang} WHERE ${bang === "bil_receipt_recon" ? "receipt_id IN (SELECT id FROM bil_payment_receipt WHERE order_id = ?)" : "order_id = ?"}`, id)[0].n);

test("ADR-0246 (a)(b)(c): Bán hàng lập đơn cho bên đặt chưa có tài khoản xem phiếu, ghi thay một lô (người nộp = bên đặt, lời khai «Khách đã trả đối tác» có dấu chờ, chưa dòng giữ hộ), mở lại thấy khoản chờ", async () => {
  const w = await dung();
  benKhongTaiKhoan(w, BEN_LE);
  const id = await donVanPhong(w, BEN_LE);
  const p = await phieuR(w, id, A);
  assert.equal(p.status, 200, p.text);
  assert.equal(p.json.phieu.tong, 800_000);
  assert.deepEqual([p.json.phieu.nop.ghiThay, p.json.phieu.nop.ghiDuoc, p.json.phieu.nop.khachDaTra, p.json.phieu.nop.tran], [true, false, 1_000_000, 800_000]);
  assert.match(p.json.phieu.qr.noiDung, /^DL/);
  const dongTruoc = dem(w, "bil_debt_line", id);
  const r = await ghiThay(w, id, 800_000, 1_000_000);
  assert.equal(r.status, 201, r.text);
  assert.ok(String(r.headers.get("location") ?? "").includes(id), "Location trỏ trang đơn");
  const nop = w.q("SELECT status_code s, agent_party_id ben, created_by nguoi, created_at luc FROM bil_agent_remittance WHERE order_id = ?", id);
  assert.deepEqual(nop.map((x: any) => [x.s, x.ben, x.nguoi]), [["PENDING", BEN_LE, A]]);
  const thu = w.q("SELECT id, amount, collector_role_code vai, collector_party_id ben, created_at luc FROM bil_payment_receipt WHERE order_id = ?", id);
  assert.deepEqual(thu.map((x: any) => [x.amount, x.vai, x.ben]), [[1_000_000, "BOOKER", BEN_LE]]);
  assert.equal(thu[0].luc, nop[0].luc, "khoản «Khách đã trả đối tác» và khoản nộp dùng CHUNG một mốc created_at (Task 3 nhận ra cặp bằng mốc này)");
  assert.deepEqual(w.q("SELECT kind_code k FROM bil_receipt_recon WHERE receipt_id = ?", thu[0].id).map((x: any) => x.k), ["DECLARED"], "lời khai bên kia: có dấu chờ, chưa CONFIRMED");
  assert.equal(dem(w, "bil_debt_line", id), dongTruoc, "chưa dòng giữ hộ nào");
  const hanhDong = w.q("SELECT action FROM audit_log WHERE order_id = ?", id).map((x: any) => x.action);
  assert.ok(hanhDong.includes("agent_remittance_recorded_for"));
  assert.ok(!hanhDong.includes("agent_remittance_recorded"));
  assert.equal(AUDIT_ACTIONS.agent_remittance_recorded_for.label, NUT_GHI_THAY, "nhãn nhật ký dùng đúng chữ nút");
  const p2 = (await phieuR(w, id, A)).json.phieu;
  assert.equal(p2.nop.ghiThay, false, "đang có khoản chờ");
  assert.equal(p2.nop.khoan.length, 1);
  assert.equal(p2.nop.khoan[0].trangThai, "PENDING");
});

test("ADR-0246 (d)(e)(f): Bán hàng khác 403 kể cả khi là «Bán hàng phụ trách»; người phụ trách lai Bán hàng + HDV 200; HDV, Thực tập, Quản trị, lai Bán hàng + Đối tác 403", async () => {
  const w = await dung();
  const C = "47474747-4747-4747-8747-474747474747";
  seedStaff(w.sqlite, { id: C, phone: "0900000047", name: "Lai Bán HDV", perms: ["SALES", "FIELD"] });
  benKhongTaiKhoan(w, BEN_LE);
  const id = await donVanPhong(w, BEN_LE);
  assert.equal((await phieuR(w, id, B)).status, 403);
  assert.equal((await ghiThay(w, id, 800_000, 1_000_000, B)).status, 403);
  w.sqlite.prepare(`INSERT INTO dsp_sales_owner (id, order_id, party_id, valid_from_at, valid_to_at, created_at, created_by, updated_at, updated_by, closed_by) VALUES (?, ?, ?, ?, NULL, ?, NULL, ?, NULL, NULL)`)
    .run(crypto.randomUUID(), id, `pty-${B}`, AT0, AT0, AT0);
  assert.equal((await phieuR(w, id, B)).status, 403, "Bán hàng phụ trách (ADR-0142) KHÔNG xem phiếu");
  assert.equal((await ghiThay(w, id, 800_000, 1_000_000, B)).status, 403, "Bán hàng phụ trách KHÔNG ghi thay");
  nguoiPhuTrach(w, id, C);
  const pc = await phieuR(w, id, C);
  assert.equal(pc.status, 200, pc.text);
  assert.equal(pc.json.phieu.nop.ghiThay, true);
  for (const ai of [H, LAI]) {
    nguoiPhuTrach(w, id, ai);
    assert.equal((await ghiThay(w, id, 800_000, 1_000_000, ai)).status, 403, `${ai} đang phụ trách đơn`);
  }
  for (const ai of [INTERN, ADM]) assert.equal((await ghiThay(w, id, 800_000, 1_000_000, ai)).status, 403, ai);
  assert.equal(w.q("SELECT count(*) n FROM bil_agent_remittance")[0].n, 0);
});

test("ADR-0246 (g1)(g2)(g3): đơn do tài khoản Đối tác bên đặt tự lập ⇒ không ai ghi thay; ngưng tài khoản đó ⇒ Kế toán ghi thay được; đơn Bán hàng lập giùm Đối tác đang hoạt động ⇒ ghi thay được, đối tác ghi thêm thì 409", async () => {
  const w = await dung();
  const id = await donDaiLy(w);
  assert.equal((await ghiThay(w, id, 800_000, 1_000_000, ACC)).status, 403, "(g1) Kế toán");
  assert.equal((await phieuR(w, id, ACC)).json.phieu.nop.ghiThay, false);
  const giup = await donVanPhong(w, BEN);
  const pa = await phieuR(w, giup, A);
  assert.equal(pa.status, 200, pa.text);
  assert.equal(pa.json.phieu.nop.ghiThay, true, "(g3)");
  assert.equal((await ghiThay(w, giup, 800_000, 1_000_000, A)).status, 201, "(g3) Bán hàng ghi thay");
  const dt = await ghiNop(w, giup, 800_000, 0);
  assert.equal(dt.status, 409, `(g3) đối tác ghi thêm khi còn khoản chờ: ${dt.text}`);
  assert.equal(dt.json.error.code, "nop_dang_cho");
  w.sqlite.prepare("UPDATE staff SET active = 0 WHERE id = ?").run(PARTNER);
  const g2 = await ghiThay(w, id, 800_000, 1_000_000, ACC);
  assert.equal(g2.status, 201, `(g2) ${g2.text}`);
});

test("ADR-0246 (h): đơn đã «Đối tác đã trả đủ» ⇒ «Khách đã trả đối tác» = 0, ghi thay không sinh khoản thu; khách trả thẳng Công ty 400.000 ⇒ 600.000; số gửi lệch ⇒ 409 stale", async () => {
  const w = await dung();
  benKhongTaiKhoan(w, BEN_LE);
  const id = await donVanPhong(w, BEN_LE);
  assert.equal((await w.call("POST", `/api/orders/${id}/payments`, { as: ACC, body: { soTien: 1_000_000, hinhThuc: "CASH", nguoiThu: "ben_dat" } })).status, 201);
  w.sqlite.prepare("UPDATE order_service SET depart_date = ? WHERE order_id = ?").run(inDays(0), id);
  // ĐỔI CÓ CHỦ ĐÍCH 22/12/2026 (ADR-0280 Đ1 mục 3): bài cũ qua bước khi bên đặt còn nợ đủ 800.000 (giá đại lý), rồi ghi thay khoản nộp sau bước. Nay còn nợ thì bước bị chặn; «đơn đã
  // qua bước mà còn nợ» chỉ còn khi khoản nộp bị huỷ sau bước: chặn đúng 800.000 ⇒ nộp ⇒ qua bước ⇒ Kế toán huỷ dòng nộp ⇒ nợ lại 800.000. Phần khẳng định của ADR-0246 (h) giữ nguyên.
  await chanRoiNop(w, { id, conNo: 800_000, ben: BEN_LE, bam: SUP, keToan: ACC });
  const g = await w.call("POST", `/api/orders/${id}/delivered`, { as: SUP, body: {} });
  assert.equal(g.status, 200, g.text);
  assert.equal(await huyNopSauBuoc(w, { id, ben: BEN_LE, keToan: ACC }), 800_000);
  const p = (await phieuR(w, id, A)).json.phieu;
  assert.deepEqual([p.conLai, p.nop.tran], [800_000, 800_000]);
  assert.equal(p.nop.khachDaTra, 0);
  const soThu = dem(w, "bil_payment_receipt", id);
  const r = await ghiThay(w, id, p.nop.tran, 0);
  assert.equal(r.status, 201, r.text);
  assert.equal(dem(w, "bil_payment_receipt", id), soThu, "X = 0 ⇒ không khoản thu kèm");
  const id2 = await donVanPhong(w, BEN_LE);
  assert.equal((await w.call("POST", `/api/orders/${id2}/payments`, { as: ACC, body: { soTien: 400_000, hinhThuc: "CASH", nguoiThu: "cong_ty" } })).status, 201);
  assert.equal((await phieuR(w, id2, A)).json.phieu.nop.khachDaTra, 600_000);
  const lech = await ghiThay(w, id2, 400_000, 1_000_000);
  assert.equal(lech.status, 409, lech.text);
  assert.equal(lech.json.error.code, "stale");
});

test("ADR-0246 (i): bên đặt là tổ chức ⇒ ghi thay 201; lần hai khi còn khoản chờ ⇒ nop_dang_cho; quyết toán «nộp» tay ⇒ 409; nhật ký không có dãy 8 chữ số", async () => {
  const w = await dung();
  benKhongTaiKhoan(w, BEN_TC, "ORGANIZATION");
  const id = await donVanPhong(w, BEN_TC);
  const r = await ghiThay(w, id, 800_000, 1_000_000, A, { ghiChu: "0912345678", lyDo: "gọi 0912345678" });
  assert.equal(r.status, 201, r.text);
  const lan2 = await ghiThay(w, id, 100_000, 0);
  assert.equal(lan2.status, 409, lan2.text);
  assert.equal(lan2.json.error.code, "nop_dang_cho");
  const qt = await w.call("POST", "/api/ledger/settlements", { as: ACC, body: { chieu: "nop", partyId: BEN_TC, phanBo: [{ orderId: id, soTien: 800_000 }] } });
  assert.equal(qt.status, 409, qt.text);
  assert.equal(qt.json.error.message, CAU_QUYET_TOAN_TRUNG);
  // Mã ảnh (8 ký tự hex ngẫu nhiên) có thể toàn chữ số: bỏ đúng cụm «ảnh xxxxxxxx» trước khi soi (đỏ giả kiểu R7b).
  for (const d of w.q("SELECT detail FROM audit_log WHERE order_id = ?", id)) assert.doesNotMatch(String(d.detail ?? "").replace(/ảnh [0-9a-f]{8}/g, ""), /\d{8,}/);
});

test("ADR-0246 (k): Kế toán ghi thay ⇒ khoản «Khách đã trả đối tác» thành dòng giữ hộ ngay (không dấu chờ); cần Kế toán khác xác nhận", async () => {
  const w = await dung();
  benKhongTaiKhoan(w, BEN_LE);
  const id = await donVanPhong(w, BEN_LE);
  assert.equal((await ghiThay(w, id, 800_000, 1_000_000, ACC)).status, 201);
  const thu = w.q("SELECT id FROM bil_payment_receipt WHERE order_id = ?", id);
  assert.equal(thu.length, 1);
  assert.equal(dem(w, "bil_receipt_recon", id), 0, "không dấu DECLARED");
  const ct = String(w.q("SELECT party_id FROM v_pty_owner_company LIMIT 1")[0].party_id);
  const giu = w.q("SELECT amount FROM bil_debt_line WHERE receipt_id = ? AND debtor_party_id = ? AND creditor_party_id = ?", thu[0].id, BEN_LE, ct);
  assert.deepEqual(giu.map((x: any) => x.amount), [1_000_000], "HELD ngay trên bên đặt");
  assert.equal((await xacNhan(w, id, nopId(w, id))).json.error.code, "tach_nguoi");
});

test("ADR-0246 (m): bản chụp không chỉ ra bên đặt là người hưởng ⇒ ghi thay có X > 0 bị từ chối 409 ghi_thay_ben_dat_khong_huong, không ghi dòng nào; X = 0 ⇒ 201", async () => {
  const w = await dung();
  const KH = "pty-c3c3c3c3-c3c3-4c3c-8c3c-c3c3c3c3c3c3";
  benKhongTaiKhoan(w, KH, "PERSON", "DRIVER_EXTERNAL");
  // ADR-0250 (bản 3): bên đặt là tài xế đối tác (không được hưởng) nay bị từ chối khi lập / xác nhận (409 ben_dat_khong_huong) — dựng «đơn kiểu cũ»: nháp qua route với
  // bên đặt tạm `benDungDonCu`, `xacNhanKhachLeCu` (xác nhận bằng SQL), gắn bên đặt tài xế bằng SQL, rồi Kế toán «Chụp bù» qua route thật ⇒ bản chụp «bên đặt không được
  // hưởng» như lúc xác nhận cũ.
  const lap = await w.call("POST", "/api/orders", { as: A, body: { customerName: "Khách Thử", customerPhone: "0912345678", bookerPartyId: w.benDungDonCu(), paymentTerm: "PREPAID", services: [svc("ZA1", inDays(3))] } });
  assert.equal(lap.status, 201, lap.text);
  const id = lap.json.order.id as string;
  await w.xacNhanKhachLeCu(id);
  w.sqlite.prepare("UPDATE orders SET booker_party_id = ? WHERE id = ?").run(KH, id);
  const cb = await w.call("POST", `/api/orders/${id}/chup-bu`, { as: ACC, body: {} });
  assert.ok(cb.status === 200 || cb.status === 201, cb.text);
  // Bên đặt nhận vai «Đại lý du lịch» SAU khi đơn xác nhận: đơn thành đơn đại lý (có phiếu) nhưng bản chụp ghi «bên đặt không được hưởng».
  w.sqlite.prepare("INSERT INTO pty_party_role (id, party_id, role_type_code, location_id, valid_from_date, created_at, updated_at) VALUES (?, ?, 'TRAVEL_AGENCY', NULL, '2026-01-01', ?, ?)").run(`r-${KH}-ta`, KH, AT0, AT0);
  // ĐỔI CÓ CHỦ ĐÍCH 9/12/2026 (ADR-0250 Đ4): «đơn đại lý» nay đọc DẤU CHỤP lúc xác nhận (0 ở đây), gắn vai sau không còn biến đơn thành đơn đại lý. Dựng lại tình huống lệch
  // (dấu 1 mà bản chụp hoa hồng không chỉ ra bên đặt — như đơn cũ điền dấu lúc áp 0225, hoặc «Đổi khách» qua lại) bằng câu đổi dấu 0 → 1 mà trigger 0225 cho phép.
  w.sqlite.prepare("UPDATE orders SET booker_partner_snapshot = 1 WHERE id = ?").run(id);
  const p = await phieuR(w, id, A);
  assert.equal(p.status, 200, p.text);
  assert.equal(p.json.phieu.nop.khachDaTra, 1_000_000);
  const truoc = ["bil_agent_remittance", "bil_payment_receipt", "bil_receipt_recon"].map((b) => dem(w, b, id));
  const r = await ghiThay(w, id, p.json.phieu.nop.tran, 1_000_000);
  assert.equal(r.status, 409, r.text);
  assert.equal(r.json.error.code, "ghi_thay_ben_dat_khong_huong");
  assert.match(r.json.error.message, /Kế toán/);
  assert.deepEqual(["bil_agent_remittance", "bil_payment_receipt", "bil_receipt_recon"].map((b) => dem(w, b, id)), truoc);
  // X = 0: đơn đã «Đối tác đã trả đủ» — đặt thẳng mốc giao trên SQLite tạm của bài (lệnh «Đối tác đã trả đủ» giữ đơn bên đặt không hưởng: booker_not_beneficiary).
  w.sqlite.prepare("UPDATE orders SET delivered_at = ?, delivered_by = ? WHERE id = ?").run(new Date().toISOString(), SUP, id);
  const p0 = (await phieuR(w, id, A)).json.phieu;
  assert.equal(p0.nop.khachDaTra, 0);
  const r0 = await ghiThay(w, id, p0.nop.tran, 0);
  assert.equal(r0.status, 201, r0.text);
});

test("ADR-0246 Đ3 + ADR-0238 Đ1: đơn ở Thùng rác ⇒ ghi thay 410 «Dữ liệu này đã bị xoá», không khoản nộp nào", async () => {
  const w = await dung();
  benKhongTaiKhoan(w, BEN_LE);
  const id = await donVanPhong(w, BEN_LE);
  // X = 0 (mốc giao đặt thẳng trên SQLite tạm): lô chỉ có khoản nộp — trigger «khoản thu mới trên đơn đã xoá» (0196) không chen vào, nên 410 chỉ có thể do cổng của route.
  w.sqlite.prepare("UPDATE orders SET delivered_at = ?, delivered_by = ? WHERE id = ?").run(new Date().toISOString(), SUP, id);
  const x = await w.call("POST", `/api/orders/${id}/xoa`, { as: SUP, body: { lyDo: "Nhập trùng đơn, xoá thử" } });
  assert.equal(x.status, 200, x.text);
  const r = await ghiThay(w, id, 800_000, 0, ACC);
  assert.equal(r.status, 410, r.text);
  assert.equal(dem(w, "bil_agent_remittance", id), 0);
  assert.equal(dem(w, "bil_payment_receipt", id), 0);
});

// ---- ADR-0246 Đ4 (kế hoạch bản 2 Task 3): Kế toán xác nhận MỘT lần cho lời khai «Khách đã trả đối tác» ghi kèm và khoản nộp ----
// Số theo khung thử: nộp 800.000 (giá đại lý), «Khách đã trả đối tác» 1.000.000 ⇒ sau xác nhận bên đặt còn giữ 200.000 (kế hoạch: 900.000 / 100.000).
const congTy = (w: W): string => String(w.q("SELECT party_id FROM v_pty_owner_company LIMIT 1")[0].party_id);
const soDuBen = (w: W, id: string, ben: string): number => {
  const ct = congTy(w);
  let so = 0;
  for (const l of w.q("SELECT debtor_party_id d, creditor_party_id c, amount a FROM bil_debt_line WHERE order_id = ?", id) as { d: string; c: string; a: number }[]) {
    if (l.d === ben && l.c === ct) so += l.a;
    else if (l.d === ct && l.c === ben) so -= l.a;
  }
  return so;
};
const loaiPhieu = (w: W, id: string): string[] => w.q("SELECT kind_code k FROM bil_posting WHERE order_id = ? ORDER BY rowid", id).map((x: any) => x.k);
const dauKem = (w: W, id: string): string[] =>
  w.q("SELECT d.kind_code k FROM bil_receipt_recon d JOIN bil_payment_receipt r ON r.id = d.receipt_id WHERE r.order_id = ? AND r.collector_role_code = 'BOOKER' ORDER BY d.rowid", id).map((x: any) => x.k);
const dongGiuKem = (w: W, id: string): number =>
  Number(w.q("SELECT count(*) n FROM bil_debt_line l JOIN bil_payment_receipt r ON r.id = l.receipt_id WHERE l.order_id = ? AND l.kind_code = 'HELD' AND r.collector_role_code = 'BOOKER'", id)[0].n);
/** Đơn văn phòng cho bên đặt chưa có tài khoản, Bán hàng A đã ghi thay 800.000 kèm «Khách đã trả đối tác» 1.000.000. */
async function donGhiThay(w: W): Promise<{ id: string; nid: string; thuId: string }> {
  if (!w.q("SELECT 1 FROM pty_party WHERE id = ?", BEN_LE).length) benKhongTaiKhoan(w, BEN_LE);
  const id = await donVanPhong(w, BEN_LE);
  const r = await ghiThay(w, id, 800_000, 1_000_000);
  assert.equal(r.status, 201, r.text);
  return { id, nid: nopId(w, id), thuId: String(w.q("SELECT id FROM bil_payment_receipt WHERE order_id = ? AND collector_role_code = 'BOOKER'", id)[0].id) };
}
const benKiaNhan = (w: W, thuId: string, as = ACC) => w.call("POST", `/api/ledger/counterparty-receipts/${thuId}/confirm`, { as, body: {} });

const viPhamMucLoi = (w: W): string[] =>
  CHECKS.filter((c: any) => c.level === "fail").flatMap((c: any) => {
    const n = demViPham(c, w.sqlite.prepare(c.sql.replace(/\s+/g, " ").trim()).all());
    return n > 0 ? [`${c.code}: ${n}`] : [];
  });
test("ADR-0246 Đ4 (a): một lần xác nhận ⇒ dấu «đã nhận» của lời khai, phiếu COUNTERPARTY_CONFIRMED + dòng giữ hộ 1.000.000, phiếu SETTLEMENT 800.000; Công nợ còn lại 0, bên đặt còn giữ 200.000; dữ liệu sạch", async () => {
  const w = await dung();
  const nen = viPhamMucLoi(w);
  const { id, nid, thuId } = await donGhiThay(w);
  const x = await xacNhan(w, id, nid);
  assert.equal(x.status, 200, x.text);
  assert.deepEqual(dauKem(w, id), ["DECLARED", "CONFIRMED"]);
  const cp = w.q("SELECT id FROM bil_posting WHERE order_id = ? AND kind_code = 'COUNTERPARTY_CONFIRMED'", id);
  assert.equal(cp.length, 1);
  const giu = w.q("SELECT debtor_party_id d, creditor_party_id c, amount a, kind_code k, receipt_id r FROM bil_debt_line WHERE posting_id = ?", cp[0].id).map((x: any) => [x.d, x.c, x.a, x.k, x.r]);
  assert.deepEqual(giu, [[BEN_LE, congTy(w), 1_000_000, "HELD", thuId]]);
  assert.deepEqual(w.q("SELECT l.amount a FROM bil_debt_line l JOIN bil_posting p ON p.id = l.posting_id WHERE p.order_id = ? AND p.kind_code = 'SETTLEMENT'", id).map((x: any) => x.a), [800_000]);
  assert.equal(trangThaiNop(w, nid), "CONFIRMED");
  assert.equal((await phieu(w, id, ACC)).conLai, 0);
  assert.equal(soDuBen(w, id, BEN_LE), 200_000);
  assert.ok(w.q("SELECT 1 FROM audit_log WHERE order_id = ? AND action = 'ledger_counterparty_confirmed'", id).length === 1, "nhật ký «Bên kia đã nhận»");
  // (i) Mọi luật mức lỗi của scripts/audit-checks.mjs: không vi phạm MỚI so với lúc dựng khung (khung thử có sẵn tài khoản lai kiểu cũ LAI — R-LC-1c — từ trước bản này).
  assert.deepEqual(viPhamMucLoi(w).filter((x) => !nen.includes(x)), [], "(i) audit-invariants mức lỗi: không vi phạm mới sau ca (a)");
});

test("ADR-0246 Đ4 (b): từ chối ⇒ không phiếu mới, lời khai vẫn chỉ DECLARED; «Bên kia đã nhận» sau đó vẫn dùng được", async () => {
  const w = await dung();
  const { id, nid, thuId } = await donGhiThay(w);
  const truoc = loaiPhieu(w, id);
  const t = await tuChoi(w, id, nid);
  assert.equal(t.status, 200, t.text);
  assert.deepEqual(loaiPhieu(w, id), truoc);
  assert.deepEqual(dauKem(w, id), ["DECLARED"]);
  assert.equal(trangThaiNop(w, nid), "REJECTED");
  const bk = await benKiaNhan(w, thuId);
  assert.equal(bk.status, 200, bk.text);
  assert.deepEqual(dauKem(w, id), ["DECLARED", "CONFIRMED"]);
});

test("ADR-0246 Đ4 (c): Kế toán ghi thay thì không tự xác nhận; Kế toán khác xác nhận ⇒ lô chỉ có phiếu SETTLEMENT (khoản kèm đã giữ hộ từ lúc ghi)", async () => {
  const w = await dung();
  benKhongTaiKhoan(w, BEN_LE);
  const id = await donVanPhong(w, BEN_LE);
  assert.equal((await ghiThay(w, id, 800_000, 1_000_000, ACC)).status, 201);
  const nid = nopId(w, id);
  assert.equal((await xacNhan(w, id, nid)).json.error.code, "tach_nguoi");
  const truoc = loaiPhieu(w, id);
  const x = await xacNhan(w, id, nid, ACC2);
  assert.equal(x.status, 200, x.text);
  assert.deepEqual(loaiPhieu(w, id).slice(truoc.length), ["SETTLEMENT"]);
  assert.deepEqual(dauKem(w, id), []);
  assert.equal(dongGiuKem(w, id), 1);
});

test("ADR-0246 Đ4 (d): xác nhận và từ chối đua nhau ⇒ đúng một lệnh thắng; khoản bị từ chối thì không dấu «đã nhận», không dòng giữ hộ; hai lệnh xác nhận đua nhau ⇒ mỗi thứ đúng một", async () => {
  // Đua dựng chắc chắn bằng `chenTruocLo`: lệnh kia chạy trọn NGAY TRƯỚC lô của lệnh này (sau mọi bước đọc và kiểm của nó) — lô chỉ còn lính gác «khoản nộp còn PENDING» để thua.
  const loXacNhan = (stmts: { sql: string }[]) => stmts.some((x) => /INSERT INTO bil_receipt_recon/.test(x.sql));
  const loTuChoi = (stmts: { sql: string }[]) => stmts.some((x) => /status_code = 'REJECTED'/.test(x.sql));
  // (1) Từ chối chen vào trước lô xác nhận ⇒ xác nhận thua.
  {
    const w = await dung();
    const { id, nid } = await donGhiThay(w);
    let tc: any;
    w.chenTruocLo(loXacNhan, async () => { tc = await tuChoi(w, id, nid, undefined, ACC2); });
    const x = await xacNhan(w, id, nid);
    assert.equal(tc?.status, 200, tc?.text);
    assert.equal(x.status, 409, x.text);
    assert.equal(x.json.error.code, "nop_da_quyet");
    assert.equal(trangThaiNop(w, nid), "REJECTED");
    assert.deepEqual(dauKem(w, id), ["DECLARED"], "không dấu «đã nhận» khi khoản nộp bị từ chối");
    assert.equal(dongGiuKem(w, id), 0, "không dòng giữ hộ khi khoản nộp bị từ chối");
    assert.deepEqual(loaiPhieu(w, id).filter((k) => k === "COUNTERPARTY_CONFIRMED" || k === "SETTLEMENT"), []);
  }
  // (2) Xác nhận chen vào trước lô từ chối ⇒ từ chối thua, mỗi thứ đúng một.
  {
    const w = await dung();
    const { id, nid } = await donGhiThay(w);
    let xn: any;
    w.chenTruocLo(loTuChoi, async () => { xn = await xacNhan(w, id, nid); });
    const t = await tuChoi(w, id, nid, undefined, ACC2);
    assert.equal(xn?.status, 200, xn?.text);
    assert.equal(t.status, 409, t.text);
    assert.equal(t.json.error.code, "nop_da_quyet");
    assert.equal(trangThaiNop(w, nid), "CONFIRMED");
    assert.equal(dauKem(w, id).filter((k) => k === "CONFIRMED").length, 1);
    assert.equal(dongGiuKem(w, id), 1);
  }
  // (3) Hai Kế toán cùng xác nhận ⇒ đúng một dấu, một dòng giữ hộ, một phiếu SETTLEMENT.
  {
    const w = await dung();
    const { id, nid } = await donGhiThay(w);
    let xn2: any;
    w.chenTruocLo(loXacNhan, async () => { xn2 = await xacNhan(w, id, nid, ACC2); });
    const x = await xacNhan(w, id, nid);
    assert.equal(xn2?.status, 200, xn2?.text);
    assert.equal(x.status, 409, x.text);
    assert.equal(x.json.error.code, "nop_da_quyet");
    assert.equal(dauKem(w, id).filter((k) => k === "CONFIRMED").length, 1);
    assert.equal(dongGiuKem(w, id), 1);
    assert.equal(loaiPhieu(w, id).filter((k) => k === "SETTLEMENT").length, 1);
    assert.equal(loaiPhieu(w, id).filter((k) => k === "COUNTERPARTY_CONFIRMED").length, 1);
  }
});

test("ADR-0246 Đ4 (e): bên đặt của đơn đổi sau khi ghi thay ⇒ xác nhận 409 ben_dat_da_doi đúng câu, khoản vẫn chờ; từ chối được", async () => {
  const w = await dung();
  const { id, nid } = await donGhiThay(w);
  w.sqlite.prepare("UPDATE orders SET booker_party_id = ? WHERE id = ?").run(BEN, id);
  const x = await xacNhan(w, id, nid);
  assert.equal(x.status, 409, x.text);
  assert.equal(x.json.error.code, "ben_dat_da_doi");
  assert.equal(x.json.error.message, "Bên đặt của đơn đã đổi — từ chối khoản nộp này kèm lý do.");
  assert.equal(trangThaiNop(w, nid), "PENDING");
  assert.deepEqual(dauKem(w, id), ["DECLARED"]);
  assert.equal((await tuChoi(w, id, nid)).status, 200);
});

// ĐỔI CÓ CHỦ ĐÍCH 22/12/2026 (ADR-0280 Đ3 mục 1): bài cũ khẳng định khoản nộp 800.000 bị từ chối `settlement_exceeds_held` khi bên đặt mới «giữ» 600.000 theo sổ (lời khai 400.000 khác
// chưa được nhận). Nay khoản nộp của bên đặt ở đơn đi luật công nợ lấy trần là Công nợ còn lại (800.000) ⇒ xác nhận được ngay, dòng nộp mang dấu. Điều ADR-0246 Đ4 (f) cần giữ vẫn giữ:
// lời khai KHÁC của đơn không vào lô (vẫn chờ nút «Bên kia đã nhận» riêng). Số dư cuối bài không đổi (200.000).
test("ADR-0246 Đ4 (f): lời khai khác của đơn (400.000, khai từ trước) không vào lô, vẫn chờ «Bên kia đã nhận»; khoản nộp 800.000 = Công nợ còn lại ⇒ xác nhận 200 dù sổ mới ghi bên đặt giữ 600.000 (ADR-0280 Đ3)", async () => {
  const w = await dung();
  benKhongTaiKhoan(w, BEN_LE);
  const id = await donVanPhong(w, BEN_LE);
  const cu = await w.call("POST", `/api/orders/${id}/payments`, { as: A, body: { soTien: 400_000, hinhThuc: "CASH", nguoiThu: "ben_dat" } });
  assert.equal(cu.status, 201, cu.text);
  const cuId = String(w.q("SELECT id FROM bil_payment_receipt WHERE order_id = ? ORDER BY rowid", id)[0].id);
  assert.equal((await phieu(w, id, A)).nop.khachDaTra, 600_000);
  assert.equal((await ghiThay(w, id, 800_000, 600_000)).status, 201);
  const nid = nopId(w, id);
  const x = await xacNhan(w, id, nid);
  assert.equal(x.status, 200, x.text);
  assert.equal(trangThaiNop(w, nid), "CONFIRMED");
  assert.equal(Number(w.q("SELECT agent_debt_basis AS d FROM bil_debt_line WHERE order_id = ? AND kind_code = 'SETTLEMENT'", id)[0].d), 1, "dòng nộp mang dấu «nộp theo công nợ đại lý»");
  assert.equal(Number(w.q("SELECT count(*) n FROM bil_receipt_recon WHERE receipt_id = ? AND kind_code = 'CONFIRMED'", cuId)[0].n), 0, "lời khai 400.000 khai từ trước KHÔNG được công nhận kèm");
  assert.equal(soDuBen(w, id, BEN_LE), -200_000, "sổ tạm ghi Tour Đảo nợ lại bên đặt: giữ 600.000 (lời khai ghi kèm) − nộp 800.000");
  assert.equal((await benKiaNhan(w, cuId)).status, 200);
  assert.equal(soDuBen(w, id, BEN_LE), 200_000);
});

test("ADR-0246 Đ4 (g)(h): mốc chung của cặp ghi kèm; khachDaTraKem = 1.000.000 ở phiếu và danh sách chờ với khoản ghi thay, null với khoản đối tác tự ghi", async () => {
  const w = await dung();
  const { id, nid, thuId } = await donGhiThay(w);
  assert.equal(w.q("SELECT created_at c FROM bil_payment_receipt WHERE id = ?", thuId)[0].c, w.q("SELECT created_at c FROM bil_agent_remittance WHERE id = ?", nid)[0].c);
  assert.equal((await phieu(w, id, ACC)).nop.khoan[0].khachDaTraKem, 1_000_000);
  assert.equal((await phieuR(w, id, A)).json.phieu.nop.khoan[0].khachDaTraKem, 1_000_000);
  const dt = await donDaiLy(w);
  assert.equal((await ghiNop(w, dt, 800_000, 1_000_000)).status, 201);
  assert.equal((await phieu(w, dt, ACC)).nop.khoan[0].khachDaTraKem, null, "khoản đối tác tự ghi: khoản kèm đã giữ hộ ngay, không còn là lời khai");
  const ds = (await w.call("GET", "/api/ledger/khoan-nop-cho", { as: ACC })).json.ds as { orderId: string; khachDaTraKem: number | null }[];
  assert.equal(ds.find((d) => d.orderId === id)?.khachDaTraKem, 1_000_000);
  assert.equal(ds.find((d) => d.orderId === dt)?.khachDaTraKem, null);
  assert.equal((await xacNhan(w, id, nid)).status, 200);
  assert.equal((await phieu(w, id, ACC)).nop.khoan[0].khachDaTraKem, null, "đã xác nhận ⇒ không còn lời khai chờ");
});

test("Phán quyết B2-R13: route ghi thay từ chối bằng câu riêng; route của đối tác giữ câu cũ", async () => {
  const w = await dung();
  benKhongTaiKhoan(w, BEN_LE);
  const id = await donVanPhong(w, BEN_LE);
  const r = await ghiThay(w, id, 800_000, 1_000_000, B);
  assert.equal(r.status, 403, r.text);
  assert.equal(r.json.error.message, "Tài khoản này không ghi thay được khoản nộp cho đơn này.");
  const dt = await ghiNop(w, id, 800_000, 1_000_000, {}, LAI);
  assert.equal(dt.json.error.message, "Tài khoản này không ghi được khoản nộp cho đơn này. Chỉ đại lý đặt đơn ghi được, trên phiếu công nợ của đơn.");
});

// ---- ADR-0246 (kế hoạch bản 2 Task 4): cờ `lamThayBenDat` của chi tiết đơn; phán quyết B2-R16: cờ «còn Công ty thu chờ» của danh sách khoản nộp chờ ----
const chiTiet = async (w: W, id: string, as: string) => {
  const r = await w.call("GET", `/api/orders/${id}`, { as });
  assert.equal(r.status, 200, r.text);
  return r.json;
};

test("ADR-0246 Task 4: GET /api/orders/:id có lamThayBenDat === true cho Bán hàng lập đơn (bên đặt chưa có tài khoản, hoặc đối tác đang có tài khoản mà văn phòng lập giùm); không có khoá với người khác, đơn nháp, đơn đối tác tự lập, tài khoản giữ quyền Đối tác", async () => {
  const w = await dung();
  benKhongTaiKhoan(w, BEN_LE);
  const id = await donVanPhong(w, BEN_LE);
  assert.equal((await chiTiet(w, id, A)).lamThayBenDat, true);
  assert.equal((await chiTiet(w, id, ACC)).lamThayBenDat, true, "Kế toán mọi đơn");
  const giup = await donVanPhong(w, BEN);
  assert.equal((await chiTiet(w, giup, A)).lamThayBenDat, true, "lập giùm đối tác đang có tài khoản");
  assert.equal(Object.hasOwn(await chiTiet(w, id, B), "lamThayBenDat"), false, "Bán hàng khác");
  w.sqlite.prepare(`INSERT INTO dsp_sales_owner (id, order_id, party_id, valid_from_at, valid_to_at, created_at, created_by, updated_at, updated_by, closed_by) VALUES (?, ?, ?, ?, NULL, ?, NULL, ?, NULL, NULL)`)
    .run(crypto.randomUUID(), id, `pty-${B}`, AT0, AT0, AT0);
  assert.equal(Object.hasOwn(await chiTiet(w, id, B), "lamThayBenDat"), false, "Bán hàng phụ trách (ADR-0142) không");
  nguoiPhuTrach(w, id, LAI);
  assert.equal(Object.hasOwn(await chiTiet(w, id, LAI), "lamThayBenDat"), false, "tài khoản giữ quyền Đối tác (lai) đang phụ trách đơn");
  const nhap = await w.call("POST", "/api/orders", { as: A, body: { customerName: "Khách Thử", customerPhone: "0912345678", bookerPartyId: BEN_LE, paymentTerm: "PREPAID", services: [svc("ZA1", inDays(3))] } });
  assert.equal(nhap.status, 201, nhap.text);
  assert.equal(Object.hasOwn(await chiTiet(w, nhap.json.order.id, A), "lamThayBenDat"), false, "đơn nháp");
  const tuLap = await donDaiLy(w);
  assert.equal(Object.hasOwn(await chiTiet(w, tuLap, ACC), "lamThayBenDat"), false, "đơn do tài khoản Đối tác bên đặt tự lập");
  assert.equal(Object.hasOwn(await chiTiet(w, tuLap, PARTNER), "lamThayBenDat"), false, "chính tài khoản Đối tác");
});

test("Phán quyết B2-R16: danh sách khoản nộp chờ — lời khai ghi KÈM khoản nộp không làm bật cờ «còn Công ty thu chờ»; lời khai khác của đơn vẫn bật", async () => {
  const w = await dung();
  const mot = await donGhiThay(w);
  const hai = await donVanPhong(w, BEN_LE);
  assert.equal((await w.call("POST", `/api/orders/${hai}/payments`, { as: A, body: { soTien: 400_000, hinhThuc: "CASH", nguoiThu: "ben_dat" } })).status, 201);
  assert.equal((await ghiThay(w, hai, 800_000, 600_000)).status, 201);
  const ds = (await w.call("GET", "/api/ledger/khoan-nop-cho", { as: ACC })).json.ds as { orderId: string; coCongTyCho: boolean; khachDaTraKem: number | null }[];
  const d1 = ds.find((d) => d.orderId === mot.id)!;
  assert.deepEqual([d1.coCongTyCho, d1.khachDaTraKem], [false, 1_000_000]);
  const d2 = ds.find((d) => d.orderId === hai)!;
  assert.deepEqual([d2.coCongTyCho, d2.khachDaTraKem], [true, 600_000]);
});

// ---- Lượt sửa sau kiểm (8/12/2026) ----
test("Sửa sau kiểm (ADR-0246 Đ4): lời khai ghi kèm khoản nộp ĐANG CHỜ mang cờ `kemKhoanNopCho` ở danh sách khoản thu của Kế toán; khoản nộp bị từ chối ⇒ mất cờ", async () => {
  const w = await dung();
  const { id, nid, thuId } = await donGhiThay(w);
  const lanThu = async () => ((await w.call("GET", `/api/orders/${id}/payments`, { as: ACC })).json.lanThu as { id: string; kemKhoanNopCho?: true }[]);
  assert.equal((await lanThu()).find((l) => l.id === thuId)?.kemKhoanNopCho, true);
  assert.equal(Object.hasOwn((await w.call("GET", `/api/orders/${id}/payments`, { as: A })).json.lanThu.find((l: { id: string }) => l.id === thuId), "kemKhoanNopCho"), false, "chỉ người ghi sổ nhận cờ");
  assert.equal((await tuChoi(w, id, nid)).status, 200);
  assert.equal(Object.hasOwn((await lanThu()).find((l) => l.id === thuId)!, "kemKhoanNopCho"), false, "khoản nộp đã từ chối ⇒ nút «Bên kia đã nhận» hiện lại theo luật cũ");
});

test("Sửa sau kiểm: ghi thay lần hai sau khi bị từ chối ⇒ «Khách đã trả đối tác» = 0 (lời khai cũ còn hiệu lực), không sinh khoản thu mới", async () => {
  const w = await dung();
  const { id, nid } = await donGhiThay(w);
  assert.equal((await tuChoi(w, id, nid)).status, 200);
  const p = (await phieuR(w, id, A)).json.phieu;
  assert.deepEqual([p.nop.ghiThay, p.nop.khachDaTra], [true, 0]);
  const soThu = dem(w, "bil_payment_receipt", id);
  const r = await ghiThay(w, id, p.nop.tran, 0);
  assert.equal(r.status, 201, r.text);
  assert.equal(dem(w, "bil_payment_receipt", id), soThu);
});

test("Sửa sau kiểm: route ghi thay đi qua cổng ghi nháp chung — nháp của người khác ⇒ 404", async () => {
  const w = await dung();
  benKhongTaiKhoan(w, BEN_LE);
  const nhap = await w.call("POST", "/api/orders", { as: A, body: { customerName: "Khách Thử", customerPhone: "0912345678", bookerPartyId: BEN_LE, paymentTerm: "PREPAID", services: [svc("ZA1", inDays(3))] } });
  assert.equal(nhap.status, 201, nhap.text);
  for (const ai of [B, ACC]) assert.equal((await ghiThay(w, nhap.json.order.id, 800_000, 1_000_000, ai)).status, 404, ai);
});
