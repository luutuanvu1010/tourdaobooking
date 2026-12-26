// Thẻ «Đối tác nợ» — việc V4 của kế hoạch docs/superpowers/plans/2026-12-24-man-tong-no-doi-tac-ke-hoach.md: ĐO TỐC ĐỘ. Đặc tả docs/superpowers/specs/2026-12-24-man-tong-no-doi-tac.md
// mục 3 gạch «Tốc độ»: với 500 đơn được tính, thẻ hiện xong trong 2 giây ở bài đo trên máy phát triển. Bài đo phần MÁY CHỦ của con số đó (route trên SQLite trong bộ nhớ của khung
// thử); phần vẽ của trình duyệt đo ở kịch bản Chrome. Tải gieo gồm cả đơn KHÔNG hiện mà hàm vẫn phải tính (đơn đã trả đủ, đơn không có Phiếu) và đơn của khách lẻ — đúng tải thật:
// route tính MỌI đơn đã xác nhận (đơn «Hoàn thành» theo cách ghi sổ mới đã hết nợ thì câu đọc bỏ trước), không chỉ đơn sẽ hiện.
// Đo thêm 26/12/2026 (kịch bản tạm, nhân bản một đơn «Hoàn thành» hết nợ thành 3.000): đơn cách ghi sổ mới 14 ms, 4 câu; đơn cách cũ khoảng 450 ms, 21 câu; số câu không tăng theo số đơn.
// Bài còn khoá điều làm nên tốc độ: SỐ CÂU TRUY VẤN không lớn theo số đơn (gấp năm số đơn, số câu không đổi) — đo thời gian một mình thì máy nhanh che được vòng lặp câu đọc.
// GIỚI HẠN: SQLite trong bộ nhớ nhanh hơn D1 thật (mỗi câu trên D1 mất thêm một lượt mạng), nên con số mili giây ở đây KHÔNG phải số của bản chạy thật; số câu truy vấn mới là
// thứ chuyển sang D1 được. Tên người, SĐT là GIẢ.
import { test } from "node:test";
import assert from "node:assert/strict";
import { performance } from "node:perf_hooks";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { seedStaff } from "../../../tests/audit/harness.mjs";
import { A, ACC, setup } from "../../../tests/audit/xac-nhan-khung.mjs";
import { gieoBanChup } from "../../../tests/audit/gieo-ban-chup.mjs";
import { LOAI_NGUOI_MUA_MOI } from "../../shared/roles.ts";

type W = ReturnType<typeof setup>;
const AT = "2026-12-01T00:00:00.000Z";
const TRAN_MS = 2000; // con số của đặc tả
const SO_DOI_TAC = 40;
const vnNgay = (n: number) => new Date(Date.now() + 7 * 3600_000 + n * 86400_000).toISOString().slice(0, 10);
const gio = (n: number) => new Date(Date.now() + n * 3600_000).toISOString();
let seq = 0;

function hoSo(w: W, id: string, vai: string | null): string {
  w.sqlite.prepare("INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES (?, 'PERSON', ?, 1, ?, ?)").run(id, `Hồ Sơ ${id}`, AT, AT);
  if (vai) w.sqlite.prepare("INSERT INTO pty_party_role (id, party_id, role_type_code, valid_from_date, created_at, updated_at) VALUES (?, ?, ?, '2026-01-01', ?, ?)").run(`${id}-r`, id, vai, AT, AT);
  return id;
}
/** Đơn ĐÃ XÁC NHẬN dựng thẳng (chèn nháp → dịch vụ → xác nhận → bản chụp), tổng 600.000. `traSau`: 0 = thanh toán ngay; 1 = trả sau trong hạn; 2 = trả sau đã hết ân hạn. */
function don(w: W, booker: string, traSau: 0 | 1 | 2 = 0): string {
  const n = ++seq;
  const id = `d4000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
  w.sqlite.prepare(`INSERT INTO orders (id, order_code, staff_id, status, customer_name, customer_phone, subtotal, total, remaining_amount, booker_party_id, payment_term, created_at, updated_at)
    VALUES (?, ?, ?, 'draft', 'Khách Giả', '0900000099', 600000, 600000, 600000, ?, ?, ?, ?)`).run(id, `TD-V4-${String(n).padStart(5, "0")}`, A, booker, traSau ? "CREDIT" : "PREPAID", AT, AT);
  w.sqlite.prepare(`INSERT INTO order_service (id, order_id, catalog_code, name, unit, pax_adult, depart_date) VALUES (?, ?, 'ZB1', 'Tour thường', 'perPax', 2, ?)`).run(`${id}-s`, id, vnNgay(n % 20));
  w.sqlite.prepare(`INSERT INTO order_item (id, order_id, service_id, catalog_code, pax_code, description, quantity, unit_price, catalog_price, line_total) VALUES (?, ?, ?, 'ZB1', 'adult', 'Người lớn', 2, 300000, 300000, 600000)`).run(`${id}-i`, id, `${id}-s`);
  const han = traSau === 2 ? gio(-72) : traSau === 1 ? gio(72) : null;
  const anHan = traSau === 2 ? gio(-48) : traSau === 1 ? gio(84) : null;
  w.sqlite.prepare(`UPDATE orders SET status = 'confirmed', confirmed_at = ?, updated_at = ?, credit_due_at = ?, credit_grace_until = ?, credit_due_date = ? WHERE id = ?`).run(AT, AT, han, anHan, han ? han.slice(0, 10) : null, id);
  gieoBanChup(w.sqlite, id);
  return id;
}
/**
 * Gieo: `soNo` đơn đối tác còn nợ (chia đều cho 40 đối tác; cứ 5 đơn có 1 trả sau trong hạn, 1 trả sau quá hạn), cộng phần KHÔNG hiện mà vẫn phải tính — `soNo / 10` đơn đối tác
 * đã trả đủ (Kế toán ghi «Công ty thu» qua route thật) và `soNo * 3 / 10` đơn không có Phiếu (bên đặt không mang loại đối tác) — cộng `soNo / 10` đơn của khách lẻ còn nợ.
 */
async function gieo(w: W, soNo: number): Promise<{ soHien: number }> {
  w.gieoCapNguoiMuaMoi();
  const doiTac = Array.from({ length: SO_DOI_TAC }, (_, i) => {
    const id = `47000000-0000-4000-8000-${String(i + 1).padStart(12, "0")}`;
    seedStaff(w.sqlite, { id, phone: `09100${String(i + 1).padStart(5, "0")}`, name: `Đối Tác ${i + 1}`, perms: ["PARTNER"] });
    return `pty-${id}`;
  });
  const khongLoai = hoSo(w, "pty-v4-khong-loai", null);
  const le = Array.from({ length: 10 }, (_, i) => hoSo(w, `pty-v4-le-${i}`, LOAI_NGUOI_MUA_MOI));
  for (let i = 0; i < soNo; i++) don(w, doiTac[i % SO_DOI_TAC]!, i % 5 === 1 ? 1 : i % 5 === 2 ? 2 : 0);
  for (let i = 0; i < soNo / 10; i++) {
    const id = don(w, doiTac[i % SO_DOI_TAC]!);
    const thu = await w.call("POST", `/api/orders/${id}/payments`, { as: ACC, body: { soTien: 600_000, hinhThuc: "CASH", nguoiThu: "cong_ty" } });
    assert.equal(thu.status, 201, thu.text);
  }
  for (let i = 0; i < (soNo * 3) / 10; i++) don(w, khongLoai);
  for (let i = 0; i < soNo / 10; i++) don(w, le[i % le.length]!);
  return { soHien: soNo + soNo / 10 };
}
/** Gọi route và đếm số câu truy vấn nó chuẩn bị (kể cả câu đăng nhập của khung thử — như nhau ở mọi lần gọi). */
async function goi(w: W): Promise<{ json: any; ms: number; soCau: number }> {
  const goc = w.env.DB.prepare.bind(w.env.DB);
  let soCau = 0;
  w.env.DB.prepare = (sql: string) => { soCau++; return goc(sql); };
  try {
    const t0 = performance.now();
    const r = await w.call("GET", "/api/ledger/doi-tac-no", { as: ACC });
    const ms = performance.now() - t0;
    assert.equal(r.status, 200, r.text);
    return { json: r.json, ms, soCau };
  } finally {
    w.env.DB.prepare = goc;
  }
}
const soDonHien = (j: any): number => [...j.doiTac, ...j.khachLe.hang].reduce((t: number, h: any) => t + h.soDon, 0);

test("V4 — tốc độ: 500 đơn đối tác còn nợ (cùng 50 đơn khách lẻ, 50 đơn đã trả đủ, 150 đơn không có Phiếu) ⇒ route trả trong 2 giây; số câu truy vấn không lớn theo số đơn", async () => {
  const nho = setup();
  await gieo(nho, 100);
  const kqNho = await goi(nho);
  assert.equal(soDonHien(kqNho.json), 110, "tải nhỏ: 100 đơn đối tác + 10 đơn khách lẻ");

  const w = setup();
  const { soHien } = await gieo(w, 500);
  await goi(w); // lượt làm nóng (biên dịch câu)
  const lan = [await goi(w), await goi(w), await goi(w)];
  const kq = lan.reduce((a, b) => (b.ms < a.ms ? b : a));
  assert.equal(soDonHien(kq.json), soHien, "550 đơn hiện: 500 của đối tác + 50 của khách lẻ");
  assert.equal(kq.json.doiTac.length, SO_DOI_TAC);
  assert.deepEqual(kq.json.tong, { quaHan: 100 * 600_000, traSauTrongHan: 100 * 600_000, thanhToanNgay: 300 * 600_000, canTraLai: 0, cho: { quaHan: 0, traSauTrongHan: 0, thanhToanNgay: 0 } }, "bốn ô tổng: 100 quá hạn, 100 trả sau trong hạn, 300 thanh toán ngay");
  assert.equal(kq.json.khachLe.tong.thanhToanNgay, 50 * 600_000);
  console.log(`# V4 đo: ${kq.ms.toFixed(0)} ms (nhanh nhất trong 3 lần; các lần: ${lan.map((x) => x.ms.toFixed(0)).join(", ")} ms) cho ${soHien} đơn hiện / 750 đơn phải tính; ${kq.soCau} câu truy vấn (tải 100 đơn: ${kqNho.soCau} câu, ${kqNho.ms.toFixed(0)} ms)`);
  assert.ok(kq.ms <= TRAN_MS, `route mất ${kq.ms.toFixed(0)} ms cho ${soHien} đơn — trần của đặc tả là ${TRAN_MS} ms`);
  assert.equal(kq.soCau, kqNho.soCau, "gấp năm số đơn mà số câu truy vấn không đổi — không có vòng lặp câu đọc theo từng đơn");
});

test("khoản chờ KHÔNG bị cắt ở 200: 205 đơn cùng có khoản nộp chờ ⇒ cả 205 đơn mang số đang chờ (danh sách hàng chờ của màn cắt ở 200 dòng, thẻ thì không được cắt)", async () => {
  const w = setup();
  await gieo(w, 210);
  // Mỗi đơn đối tác một khoản nộp CHỜ 1.000 đ (chỉ mục duy nhất: một khoản chờ mỗi đơn), chèn thẳng — đi qua route cho 205 đơn thì bài chậm vô ích.
  const dons = w.q("SELECT o.id, o.booker_party_id AS ben FROM orders o WHERE o.booker_party_id LIKE 'pty-47000000-%' ORDER BY o.order_code LIMIT 205") as { id: string; ben: string }[];
  assert.equal(dons.length, 205);
  const chen = w.sqlite.prepare(`INSERT INTO bil_agent_remittance (id, order_id, agent_party_id, amount, transfer_date, status_code, created_at, created_by, updated_at, updated_by)
    VALUES (?, ?, ?, 1000, '2026-12-24', 'PENDING', ?, ?, ?, ?)`);
  dons.forEach((d, i) => chen.run(`nop-v4-${String(i).padStart(4, "0")}`, d.id, d.ben, `2026-12-24T00:00:${String(i % 60).padStart(2, "0")}.${String(i).padStart(3, "0")}Z`, A, AT, A));
  const { json } = await goi(w);
  const hang = json.doiTac as any[];
  assert.equal(hang.reduce((t, h) => t + h.choXacNhan, 0), 205 * 1000, "tổng số đang chờ của mọi hàng");
  assert.equal(hang.flatMap((h) => h.don as any[]).filter((d) => d.choXacNhan === 1000).length, 205, "cả 205 đơn đều ghi «chờ Kế toán xác nhận»");
});
