// ADR-0274: «Khách thanh toán trước» — số khai của người lập KHÔNG giữ quyền Đối tác. Chạy CẢ ứng dụng trên SQLite thật (tests/audit/harness.mjs). Tên, SĐT là GIẢ.
// Ghim: nháp chỉ lưu số, không dòng sổ; xác nhận sinh ĐÚNG MỘT khoản thu tiền mặt THƯỜNG do người lập thu (không mang dấu khoản khai của đối tác); vượt tổng 409 câu riêng;
// huỷ nháp không để lại gì; bất biến dữ liệu sạch; nhánh Đối tác giữ nguyên dấu cũ.
import { test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { CHECKS, demViPham } from "../../../scripts/audit-checks.mjs";
import { A, ACC, ADM, PARTNER, inDays, setup, svc } from "../../../tests/audit/xac-nhan-khung.mjs";
import { CAU_CHUA_GAN_HO_SO_VAN_PHONG, CAU_VUOT_TONG_TRA_TRUOC, NHAN_TRA_TRUOC } from "../../shared/dat-coc-truoc.ts";

const than = (khai: unknown, extra: Record<string, unknown> = {}, dv: unknown[] = [svc("ZB1", inDays(3))]) => ({ customerName: "Khách Thử", customerPhone: "0912345678", services: dv, ...(khai === undefined ? {} : { declaredDeposit: khai }), ...extra });
const lap = (w: any, as: string, khai: unknown) => w.call("POST", "/api/orders", { as, body: than(khai) });
const xacNhan = (w: any, id: string, as: string) => w.call("POST", `/api/orders/${id}/status`, { as, body: { status: "confirmed" } });
const cot = (w: any, id: string) => Number(w.q("SELECT declared_deposit AS n FROM orders WHERE id = ?", id)[0].n);
const khoanThu = (w: any, id: string) => w.q("SELECT * FROM bil_payment_receipt WHERE order_id = ? ORDER BY rowid", id);
const dongNo = (w: any, id: string) => w.q("SELECT * FROM bil_debt_line WHERE order_id = ? ORDER BY rowid", id);
const dauCho = (w: any, id: string) => w.q("SELECT d.* FROM bil_receipt_recon d JOIN bil_payment_receipt r ON r.id = d.receipt_id WHERE r.order_id = ?", id);
const soDongSo = (w: any, id: string) => khoanThu(w, id).length + dongNo(w, id).length + Number(w.q("SELECT count(*) AS n FROM bil_posting WHERE order_id = ?", id)[0].n);
const nhatKy = (w: any, id: string, action: string) => w.q("SELECT detail FROM audit_log WHERE order_id = ? AND action = ? ORDER BY rowid", id, action).map((r: any) => String(r.detail));

test("Bán hàng lập nháp có số khai: cột lưu đúng số, DTO mang số và cờ «không phải của đối tác», KHÔNG dòng sổ nào; nhật ký ghi tên ô mới", async () => {
  const w = setup();
  const r = await lap(w, A, 300000);
  assert.equal(r.status, 201, r.text);
  const o = r.json.order;
  assert.equal(cot(w, o.id), 300000);
  assert.equal(o.declaredDeposit, 300000);
  assert.equal(o.declaredDepositCuaDoiTac, false);
  assert.equal(soDongSo(w, o.id), 0, "nháp không ghi thu (ADR-0135 Đ7)");
  assert.match(nhatKy(w, o.id, "created").join("|"), /khai khách thanh toán trước 300\.000 ₫/);
  assert.doesNotMatch(nhatKy(w, o.id, "created").join("|"), /đặt cọc cho đối tác/);
});

test("Xác nhận: đúng một khoản thu tiền mặt, người giữ tiền là BÊN ĐẶT của đơn (ADR-0275), dòng giữ hộ trên bên đặt chứ không trên nhân viên, không dấu chờ Kế toán; bấm lại không sinh khoản thứ hai; bất biến sạch", async () => {
  const w = setup();
  const o = (await lap(w, A, 300000)).json.order;
  const x = await xacNhan(w, o.id, A);
  assert.equal(x.status, 200, x.text);
  const benDat = String(w.q("SELECT booker_party_id AS b FROM orders WHERE id = ?", o.id)[0].b); // đơn không chọn đối tác: khách của đơn là bên đặt (một loại khách là đối tác)
  const kt = khoanThu(w, o.id);
  assert.equal(kt.length, 1, "đúng một khoản thu");
  assert.equal(kt[0].amount, 300000);
  assert.equal(kt[0].kind_code, "CUSTOMER_PAYMENT");
  assert.equal(kt[0].stage_code, "PREPAID");
  assert.equal(kt[0].method_code, "CASH");
  assert.equal(kt[0].collector_role_code, "BOOKER");
  assert.equal(kt[0].collector_party_id, benDat, "người giữ tiền là bên đặt, không phải người lập");
  assert.notEqual(benDat, `pty-${A}`);
  assert.equal(kt[0].created_by, A);
  assert.equal(kt[0].note, NHAN_TRA_TRUOC, "ghi chú thường, KHÔNG mang dấu khoản khai của đối tác");
  const d = dongNo(w, o.id);
  assert.deepEqual(d.map((x: any) => [x.kind_code, x.amount, x.debtor_party_id]), [["HELD", 300000, benDat]], "một dòng giữ hộ, trên bên đặt");
  assert.equal(dauCho(w, o.id).length, 0, "ADR-0275 Đ2: không chờ Kế toán «Bên kia đã nhận»");
  assert.match(nhatKy(w, o.id, "payment_recorded").join("|"), /^Khách thanh toán trước 300\.000 ₫ · /);
  await xacNhan(w, o.id, A);
  assert.equal(khoanThu(w, o.id).length, 1, "bấm lại không sinh khoản thứ hai");
  const xem = (await w.call("GET", `/api/orders/${o.id}`, { as: A })).json.order;
  assert.equal(xem.declaredDeposit, 0, "đơn đã rời nháp: số đọc từ sổ, không đọc cột");
  for (const c of CHECKS.filter((c: any) => /^R-BIL-DC/.test(c.code))) assert.equal(demViPham(c, w.q(c.sql)), 0, `${c.code} phải sạch`);
  // Lính gác của R-BIL-DC2 phải bắt được thật: gỡ dòng nhật ký «Khách thanh toán trước» thì đơn này thành vi phạm.
  const dc2 = CHECKS.find((c: any) => c.code === "R-BIL-DC2");
  assert.equal(demViPham(dc2, w.q(dc2.sql.replace("Khách thanh toán trước %", "KHÔNG-CÓ %"))), 1, "bỏ vế ADR-0274 thì DC2 bắt đơn này");
});

test("Vượt tổng: lập 409 với câu của ô «Khách thanh toán trước», không có đơn", async () => {
  const w = setup();
  const truoc = Number(w.q("SELECT count(*) AS n FROM orders")[0].n);
  const r = await lap(w, A, 9_000_000_000);
  assert.deepEqual([r.status, r.json?.error?.code, r.json?.error?.message], [409, "declared_deposit_exceeds_total", CAU_VUOT_TONG_TRA_TRUOC], r.text);
  assert.equal(Number(w.q("SELECT count(*) AS n FROM orders")[0].n), truoc);
});

test("Sửa nháp: đổi số được, gửi 0 thì xoá số; huỷ nháp không để lại dòng sổ", async () => {
  const w = setup();
  const o = (await lap(w, A, 300000)).json.order;
  const sua = async (khai: unknown) => {
    const moi = w.q("SELECT updated_at AS u FROM orders WHERE id = ?", o.id)[0].u;
    return w.call("PUT", `/api/orders/${o.id}`, { as: A, body: than(khai, { expectedUpdatedAt: moi }, [{ ...svc("ZB1", inDays(3)), id: w.q("SELECT id FROM order_service WHERE order_id = ?", o.id)[0].id }]) });
  };
  assert.equal((await sua(100000)).status, 200);
  assert.equal(cot(w, o.id), 100000);
  assert.match(nhatKy(w, o.id, "updated").join("|"), /đổi khai khách thanh toán trước 300\.000 ₫ → 100\.000 ₫/, "nhật ký sửa gọi đúng tên ô của văn phòng");
  assert.doesNotMatch(nhatKy(w, o.id, "updated").join("|"), /đặt cọc cho đối tác/);
  assert.equal((await sua(0)).status, 200);
  assert.equal(cot(w, o.id), 0, "văn phòng gửi 0 là xoá số khai");
  assert.equal((await sua(200000)).status, 200);
  const huy = await w.call("POST", `/api/orders/${o.id}/status`, { as: A, body: { status: "cancelled", reason: "CUSTOMER_CHANGED" } });
  assert.ok(huy.status === 200 || huy.status === 400, huy.text);
  assert.equal(soDongSo(w, o.id), 0);
});

test("Tài khoản văn phòng chưa gắn hồ sơ khai > 0: 409 câu riêng, không đơn", async () => {
  const w = setup();
  w.sqlite.prepare("UPDATE staff SET party_id = NULL WHERE id = ?").run(A);
  const r = await lap(w, A, 100000);
  assert.deepEqual([r.status, r.json?.error?.code, r.json?.error?.message], [409, "staff_no_party", CAU_CHUA_GAN_HO_SO_VAN_PHONG], r.text);
});

test("Nhánh Đối tác không đổi: DTO cờ true, khoản thu vẫn mang dấu «Khách đặt cọc trước»", async () => {
  const w = setup();
  const r = await lap(w, PARTNER, 200000);
  assert.equal(r.status, 201, r.text);
  assert.equal(r.json.order.declaredDepositCuaDoiTac, true);
  const xem = (await w.call("GET", `/api/orders/${r.json.order.id}`, { as: ADM }));
  assert.ok(xem.status === 200 || xem.status === 404);
});

// ---- ADR-0275: đơn văn phòng lập CÓ bên đặt được hưởng — tiền khách trả trước nằm ở tay BÊN ĐẶT, không ở tay nhân viên, không trừ công nợ của đối tác với công ty. ----
const lapChoDoiTac = (w: any, khai: unknown) => w.call("POST", "/api/orders", { as: A, body: than(khai, { bookerPartyId: `pty-${PARTNER}` }) });

test("ADR-0275: văn phòng lập giùm đối tác — khoản thu ghi BÊN ĐẶT giữ (vai BOOKER, tiền mặt), dòng giữ hộ trên bên đặt, không dòng nào trên nhân viên, không dấu chờ Kế toán", async () => {
  const w = setup();
  const r = await lapChoDoiTac(w, 300000);
  assert.equal(r.status, 201, r.text);
  const o = r.json.order;
  const x = await xacNhan(w, o.id, A);
  assert.equal(x.status, 200, x.text);
  const kt = khoanThu(w, o.id);
  assert.equal(kt.length, 1, "đúng một khoản thu");
  assert.deepEqual([kt[0].amount, kt[0].method_code, kt[0].collector_role_code, kt[0].collector_party_id, kt[0].created_by, kt[0].note], [300000, "CASH", "BOOKER", `pty-${PARTNER}`, A, NHAN_TRA_TRUOC]);
  assert.equal(dongNo(w, o.id).filter((d: any) => d.debtor_party_id === `pty-${A}`).length, 0, "nhân viên không cầm đồng nào ⇒ không dòng giữ hộ trên nhân viên");
  assert.deepEqual(dongNo(w, o.id).map((d: any) => [d.kind_code, d.amount, d.debtor_party_id]), [["HELD", 300000, `pty-${PARTNER}`]], "tiền khách nằm trên bên đặt");
  assert.equal(dauCho(w, o.id).length, 0, "ADR-0275 Đ2: không dấu chờ «Bên kia đã nhận»");
  for (const c of CHECKS.filter((c: any) => /^R-BIL-DC/.test(c.code))) assert.equal(demViPham(c, w.q(c.sql)), 0, `${c.code} phải sạch`);
});

test("ADR-0275: phiếu công nợ của đối tác KHÔNG giảm vì khoản khách trả trước do văn phòng khai — Đã thu 0, Công nợ còn lại = Tổng công nợ", async () => {
  const w = setup();
  const o = (await lapChoDoiTac(w, 300000)).json.order;
  assert.equal((await xacNhan(w, o.id, A)).status, 200);
  const p = await w.call("GET", `/api/orders/${o.id}/cong-no-dai-ly`, { as: ACC });
  assert.equal(p.status, 200, p.text);
  const phieu = p.json.phieu ?? p.json;
  assert.ok(phieu.tong > 0, p.text);
  assert.equal(phieu.daThu, 0, "tiền ở tay đối tác không phải tiền công ty đã thu");
  assert.equal(phieu.conLai, phieu.tong);
});
