// ADR-0286 (chủ dự án 25/12/2026, «1»): đối tác nộp MỘT PHẦN thì không ghi kèm «Khách đã trả đối tác»; nộp đủ số còn phải nộp thì ghi như cũ. Chạy qua ứng dụng thật (SQLite tạm).
// Tên người, SĐT là GIẢ. Đơn mẫu: khách phải trả 1.700.000 ₫, đối tác phải trả Tour Đảo 1.000.000 ₫.
import { test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { BEN, SALES, capHanMuc, donA, donB, dung, dvBaLoai, dvMau, ghiNop, ghiThay, loi, phieu, xacNhanNop } from "../tests/audit/cua-ve-han-muc-khung.mjs";
import { khaiKhachDaTra } from "./shared/cong-no-dai-ly.ts";

async function dungDon(lap: typeof donB = donB) {
  const w = await dung({ moiKhach: 200_000, theoLoai: { treEm: 0, nguoiCaoTuoi: 300_000 } });
  assert.equal((await capHanMuc(w, BEN, 1_700_000)).status, 201);
  return { w, id: await lap(w, { paymentTerm: "CREDIT" }, [dvBaLoai({ adult: 2, child: 1, senior: 1 })]) };
}
const thuKhach = (w: any, id: string) => w.q("SELECT amount FROM bil_payment_receipt WHERE order_id = ? AND kind_code = 'CUSTOMER_PAYMENT' ORDER BY rowid", id).map((r: any) => Number(r.amount));

for (const [ten, lap, ghi] of [["văn phòng ghi thay", donB, ghiThay], ["đối tác tự ghi", donA, ghiNop]] as const) {
  test(`${ten}: nộp một phần ⇒ không dòng tiền khách, Kế toán xác nhận được; nộp nốt ⇒ ghi đủ tiền khách, hết nợ`, async () => {
    const { w, id } = await dungDon(lap as typeof donB);
    const r = await ghi(w, id, 50_000, 0);
    assert.equal(r.status, 201, r.text);
    assert.deepEqual(thuKhach(w, id), [], "không khoản thu nào của khách");
    assert.equal((await xacNhanNop(w, id)).status, 200);
    assert.deepEqual(await phieu(w, id), { tong: 1_000_000, daThu: 50_000, conLai: 950_000 });
    assert.deepEqual(thuKhach(w, id), []);
    const r2 = await ghi(w, id, 950_000, 1_700_000);
    assert.equal(r2.status, 201, r2.text);
    assert.deepEqual(thuKhach(w, id), [1_700_000]);
    assert.equal((await xacNhanNop(w, id)).status, 200);
    assert.deepEqual(await phieu(w, id), { tong: 1_000_000, daThu: 1_000_000, conLai: 0 });
  });
}

test("trình duyệt gửi số tiền khách sai với luật (một phần mà khai đủ, đủ mà khai 0) ⇒ 409, không ghi gì", async () => {
  const { w, id } = await dungDon();
  for (const [soTien, khai] of [[50_000, 1_700_000], [999_999, 1_700_000], [1_000_000, 0]]) assert.equal(loi(await ghiThay(w, id, soTien, khai)).status, 409, `${soTien}/${khai}`);
  assert.deepEqual([thuKhach(w, id).length, Number(w.q("SELECT count(*) n FROM bil_agent_remittance WHERE order_id = ?", id)[0].n)], [0, 0]);
});

test("phiếu nói cho form biết đơn đi luật công nợ", async () => {
  const { w, id } = await dungDon();
  const nop = (await w.call("GET", `/api/orders/${id}/cong-no-dai-ly`, { as: SALES })).json.phieu.nop;
  assert.deepEqual([nop.theoCongNo, nop.khachDaTra, nop.tran], [true, 1_700_000, 1_000_000]);
});

test("luật thuần: một phần ⇒ 0; đủ ⇒ như cũ; đơn không đi luật công nợ ⇒ luôn như cũ", () => {
  const v = { tran: 100, khachDaTra: 170 };
  assert.equal(khaiKhachDaTra({ ...v, soTien: 99, theoCongNo: true }), 0);
  assert.equal(khaiKhachDaTra({ ...v, soTien: 100, theoCongNo: true }), 170);
  assert.equal(khaiKhachDaTra({ ...v, soTien: 1, theoCongNo: false }), 170);
});

test("ca 4: đơn KHÔNG đi luật công nợ (bản chụp ghi hai bên được hưởng — ADR-0280 Đ1 mục 9) giữ như cũ: nộp một phần vẫn phải khai đủ tiền khách, khai 0 bị từ chối", async () => {
  const { w } = await dungDon();
  const id = await donB(w, { paymentTerm: "PREPAID" }, [dvMau(), dvBaLoai({ adult: 2, child: 0, senior: 0 })]);
  // Khuôn src/don-doi-tac-theo-no-0280.test.ts: bản chụp mới của dịch vụ thứ hai trỏ bản cũ, người hưởng là bên khác.
  const sv = String(w.q("SELECT id FROM order_service WHERE order_id = ? ORDER BY rowid DESC LIMIT 1", id)[0].id);
  const cot = (w.q("SELECT name FROM pragma_table_info('ord_service_terms')") as { name: string }[]).map((c) => c.name);
  const chon = cot.map((c) => (c === "id" ? "'terms-0286'" : c === "beneficiary_party_id" ? "?" : c === "source" ? "'MANUAL'" : c === "reason" ? "'dựng dữ liệu thử'" : c === "supersedes_id" ? "id" : c)).join(", ");
  assert.equal(w.sqlite.prepare(`INSERT INTO ord_service_terms (${cot.join(", ")}) SELECT ${chon} FROM ord_service_terms WHERE order_service_id = ?`).run(`pty-${SALES}`, sv).changes, 1);
  const nop = (await w.call("GET", `/api/orders/${id}/cong-no-dai-ly`, { as: SALES })).json.phieu.nop;
  assert.deepEqual([nop.theoCongNo, nop.ghiThay, nop.khachDaTra > 0], [false, true, true]);
  assert.equal(loi(await ghiThay(w, id, 50_000, 0)).ma, "stale", "không được lặng lẽ bỏ dòng khai: Kế toán sẽ không xác nhận được khoản nộp");
  assert.equal(loi(await ghiThay(w, id, 50_000, nop.khachDaTra)).ma, "ghi_thay_ben_dat_khong_huong", "đúng câu của hôm nay (ADR-0246 Đ3)");
});
