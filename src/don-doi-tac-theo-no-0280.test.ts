// ADR-0280 (chủ duyệt 22/12/2026 «Duyệt 0280») — đơn của đối tác: số chính là số đối tác còn nợ Tour Đảo. Qua ỨNG DỤNG THẬT (khung thử `world()`, SQLite tạm đủ migration).
// Việc 1 của kế hoạch `docs/superpowers/plans/2026-12-22-adr-0280-don-doi-tac-theo-no-ke-hoach.md`: công thức «Đã thu» của hàm «Công nợ đại lý» thêm (d) tiền quầy nhà cung cấp đã
// được Kế toán xác nhận (Đ2) và (e) phần nộp của bên đặt vượt tiền đang giữ (Đ3 mục 2). Các việc sau thêm bài vào tệp này. Tên người, SĐT là GIẢ.
import { test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { world, seedStaff } from "../tests/audit/harness.mjs";

const SALES = "11111111-1111-4111-8111-111111111111";
const HDV = "22222222-2222-4222-8222-222222222222";
const SUPER = "33333333-3333-4333-8333-333333333333";
const KT = "44444444-4444-4444-8444-444444444444";
const KT2 = "45454545-4545-4545-8545-454545454545";
const ADMIN = "55555555-5555-4555-8555-555555555555";
const PT = "66666666-6666-4666-8666-666666666666"; // tài khoản Đối tác — hồ sơ pty-<id> mang vai TRAVEL_AGENCY («Đại Lý A»)
const PT2 = "67676767-6767-4676-8676-676767676767"; // đối tác KHÁC
const TT = "77777777-7777-4777-8777-777777777777"; // Thực tập
const BEN = `pty-${PT}`;
const NCC = "pty-ncc"; // i-resort — hồ sơ tổ chức, vai SUPPLIER, không tài khoản
const AT = "2026-10-01T00:00:00.000Z";
const vnHomNay = () => new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
let seq = 0;
const uuid = () => `80808080-8080-4080-8080-${String(++seq).padStart(12, "0")}`;
type W = ReturnType<typeof world>;

/** Đại lý A (vai TRAVEL_AGENCY) hưởng 10 % mọi dịch vụ; nhà cung cấp i-resort bán IRESORT, tỷ lệ mua lại 80 % (route thật của Kế toán). */
async function setup(): Promise<{ w: W; ct: string }> {
  const w = world();
  for (const [id, phone, name, perms] of [
    [SALES, "0900000001", "An Bán", ["SALES"]], [HDV, "0900000002", "Nam HDV", ["FIELD"]], [SUPER, "0900000003", "Chủ", ["SUPER_ADMIN"]], [ADMIN, "0900000004", "Quản Trị", ["ADMIN"]],
    [KT, "0900000005", "Lan Kế Toán", ["ACCOUNTING"]], [KT2, "0900000006", "Mai Kế Toán", ["ACCOUNTING"]], [PT, "0900000008", "Đại Lý A", ["PARTNER"]], [PT2, "0900000009", "Đại Lý B", ["PARTNER"]],
    [TT, "0900000010", "Tí Thực Tập", ["INTERN"]],
  ] as const) seedStaff(w.sqlite, { id, phone, name, perms: [...perms] });
  const m = await w.call("POST", "/api/pricing/hoa-hong", { as: KT, body: { tuNgay: "2026-01-01", doiTuong: { loai: "VAI", code: "TRAVEL_AGENCY" }, phamVi: "ALL", kieu: "RATE", tyLeBp: 1000 } });
  assert.equal(m.status, 201, m.text);
  w.sqlite.prepare("INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES (?, 'ORGANIZATION', 'i-resort', 1, ?, ?)").run(NCC, AT, AT);
  w.sqlite.prepare("INSERT INTO pty_party_role (id, party_id, role_type_code, valid_from_date, created_at, updated_at) VALUES ('r-0280-ncc', ?, 'SUPPLIER', '2026-01-01', ?, ?)").run(NCC, AT, AT);
  w.sqlite.exec(`INSERT INTO catalog_item (code, name, unit, price_adult, price_child, price_senior, price_infant, sheet_row, in_sheet, first_seen_at, updated_at)
    VALUES ('IRESORT', 'Vé tắm bùn i-resort', 'perPax', 300000, NULL, NULL, NULL, 1, 1, '${AT}', '${AT}')`);
  const c = await w.call("POST", "/api/pricing/cung-ung", { as: KT, body: { phamVi: "SERVICE", catalogCode: "IRESORT", nguoiBanPartyId: NCC, tyLeMuaBp: 8000, tuNgay: "2026-01-01" } });
  assert.equal(c.status, 201, c.text);
  return { w, ct: String(w.q("SELECT party_id FROM v_pty_owner_company LIMIT 1")[0].party_id) };
}

interface DvNhap { ten: string; catalog: string | null; khach: number; donGia: number }
const TAM_BUN = (khach: number): DvNhap => ({ ten: "Vé tắm bùn i-resort", catalog: "IRESORT", khach, donGia: 300_000 });
const TOUR = (donGia: number, khach = 1): DvNhap => ({ ten: "Tour đảo", catalog: "HONTAM", khach, donGia });
/** Đơn NHÁP bằng SQL (ngày đi = hôm nay), bên đặt = đại lý A, người lập = Bán hàng; rồi người lập xác nhận qua route thật (máy chủ chụp bản chụp) và phân HDV phụ trách. */
async function donXacNhan(w: W, dichVu: DvNhap[], o: { owner?: string; giam?: number } = {}): Promise<string> {
  const id = uuid();
  const sub = dichVu.reduce((t, d) => t + d.khach * d.donGia, 0);
  const tong = sub - (o.giam ?? 0);
  const owner = o.owner ?? SALES;
  w.sqlite.prepare(`INSERT INTO orders (id, order_code, staff_id, status, customer_name, customer_phone, subtotal, discount, total, remaining_amount, booker_party_id, created_at, updated_at)
    VALUES (?, ?, ?, 'draft', 'Khách Giả', '0900000099', ?, ?, ?, ?, ?, ?, ?)`).run(id, `TD-280-${seq}`, owner, sub, o.giam ?? 0, tong, tong, BEN, AT, AT);
  dichVu.forEach((d, i) => {
    const s = `${id}-s${i}`;
    w.sqlite.prepare(`INSERT INTO order_service (pickup_choice, id, order_id, sort_order, catalog_code, name, unit, pax_adult, depart_date) VALUES ('KHONG_DON', ?, ?, ?, ?, ?, 'perPax', ?, ?)`).run(s, id, i, d.catalog, d.ten, d.khach, vnHomNay());
    w.sqlite.prepare(`INSERT INTO order_item (id, order_id, service_id, catalog_code, pax_code, description, quantity, unit_price, catalog_price, line_total) VALUES (?, ?, ?, ?, 'adult', 'Người lớn', ?, ?, ?, ?)`)
      .run(`${s}-i`, id, s, d.catalog, d.khach, d.donGia, d.donGia, d.khach * d.donGia);
  });
  const xn = await w.xacNhanDon(id, owner); // ADR-0135: nháp chỉ người lập xác nhận
  assert.equal(xn.status, 200, xn.text);
  w.sqlite.prepare(`INSERT INTO dsp_assignment (id, order_id, task_kind_code, party_id, status_code, valid_from_at, created_at, created_by, updated_at, updated_by)
    VALUES (?, ?, 'HANDLE', ?, 'PENDING', ?, ?, NULL, ?, NULL)`).run(uuid(), id, `pty-${HDV}`, AT, AT, AT);
  return id;
}
const thu = (w: W, as: string, orderId: string, body: unknown) => w.call("POST", `/api/orders/${orderId}/payments`, { as, body });
const mat = (soTien: number, nguoiThu: unknown) => ({ soTien, hinhThuc: "CASH", nguoiThu });
const cuoi = (w: W, orderId: string) => String(w.q("SELECT id FROM bil_payment_receipt WHERE order_id = ? AND reverses_id IS NULL ORDER BY rowid DESC LIMIT 1", orderId)[0].id);
const benKia = (w: W, receiptId: string) => w.call("POST", `/api/ledger/counterparty-receipts/${receiptId}/confirm`, { as: KT, body: {} });
const giao = (w: W, id: string, body: Record<string, unknown> = {}, as = HDV) => w.call("POST", `/api/orders/${id}/delivered`, { as, body });
const nopThang = (w: W, id: string, soTien: number, ben = BEN) => w.call("POST", "/api/ledger/settlements", { as: KT, body: { chieu: "nop", partyId: ben, phanBo: [{ orderId: id, soTien }] } });
const tien = async (w: W, id: string, as = KT) => {
  const r = await w.call("GET", `/api/orders/${id}/payments`, { as });
  assert.equal(r.status, 200, r.text);
  return r.json;
};
/** Phiếu công nợ của đơn (hàm «Công nợ đại lý») qua route thật. */
const phieu = async (w: W, id: string, as = KT): Promise<{ tong: number; daThu: number; conLai: number }> => {
  const r = await w.call("GET", `/api/orders/${id}/cong-no-dai-ly`, { as });
  assert.equal(r.status, 200, r.text);
  return r.json.phieu;
};
/** Cột «Còn thu» của danh sách (`POST /api/ledger/balances`). */
const conThu = async (w: W, id: string, as = KT): Promise<{ no: number; nhan: string } | undefined> => {
  const r = await w.call("POST", "/api/ledger/balances", { as, body: { orderIds: [id] } });
  assert.equal(r.status, 200, r.text);
  return r.json.noDoiTac?.[id];
};
/** Số dư của một bên ở đơn trên sổ, MỌI loại dòng: dương = bên đó nợ Tour Đảo, âm = Tour Đảo nợ lại. */
const soDu = (w: W, id: string, ct: string, ben = BEN): number => {
  let so = 0;
  for (const l of w.q("SELECT debtor_party_id d, creditor_party_id c, amount a FROM bil_debt_line WHERE order_id = ?", id) as { d: string; c: string; a: number }[]) {
    if (l.d === ben && l.c === ct) so += l.a;
    else if (l.d === ct && l.c === ben) so -= l.a;
  }
  return so;
};
/** Cửa mở vé của đơn (`thuDu` — kho vé so ở một hàm thuần; ở đây chỉ đọc cờ). */
const veMo = async (w: W, id: string): Promise<boolean> => {
  const r = await w.call("GET", `/api/ve/don/${id}`, { as: SUPER });
  assert.equal(r.status, 200, r.text);
  return r.json.thuDu as boolean;
};
const daGiao = (w: W, id: string): boolean => w.q("SELECT delivered_at d FROM orders WHERE id = ?", id)[0].d !== null;

// ---------------------------------------------------------------------------------------------------------------------------------------------------
// Việc 1 — Đ2 (tiền quầy), tiêu chí 3, 5 (vế công thức)
// ---------------------------------------------------------------------------------------------------------------------------------------------------
test("tiêu chí 3: đơn 600.000 ₫, hoa hồng 60.000 ₫, khách trả đủ 600.000 ₫ tại quầy nhà cung cấp — còn chờ xác nhận ⇒ nợ vẫn 540.000 ₫; Kế toán xác nhận ⇒ Công nợ còn lại −60.000 ₫ ở phiếu và cột «Còn thu»; bấm được bước", async () => {
  const { w, ct } = await setup();
  const id = await donXacNhan(w, [TAM_BUN(2)]);
  assert.deepEqual(await phieu(w, id), { ...(await phieu(w, id)), tong: 540_000, daThu: 0, conLai: 540_000 });
  assert.equal((await thu(w, HDV, id, mat(600_000, { nhaCungCapPartyId: NCC }))).status, 201);
  const r = cuoi(w, id);
  let p = await phieu(w, id);
  assert.deepEqual([p.daThu, p.conLai], [0, 540_000], "khoản quầy còn chờ Kế toán xác nhận thì chưa tính (Đ2 mục 1)");
  assert.equal((await conThu(w, id))?.no, 540_000);
  assert.equal((await benKia(w, r)).status, 200);
  p = await phieu(w, id);
  assert.deepEqual([p.tong, p.daThu, p.conLai], [540_000, 600_000, -60_000], "quầy thu nhiều hơn giá đại lý ⇒ Công nợ còn lại âm (Đ2 mục 2)");
  assert.deepEqual(await conThu(w, id), { ...(await conThu(w, id)), no: -60_000, nhan: "Tour Đảo cần trả lại đối tác" }, "cột «Còn thu»: cùng số, cùng dấu với phiếu");
  const g = await giao(w, id);
  assert.equal(g.status, 200, g.text);
  assert.equal(soDu(w, id, ct), -60_000, "sau bước: sổ ghi Tour Đảo nợ lại đối tác đúng hoa hồng 60.000 ₫");
  assert.equal(soDu(w, id, ct, NCC), 600_000 - 480_000, "việc quầy nợ lại Tour Đảo vẫn nằm ở sổ của nhà cung cấp (Đ2 mục 3): giữ 600.000 − giá vốn 80 % × 600.000");
  assert.equal((await phieu(w, id)).conLai, -60_000, "qua bước số không đổi");
});

test("tiêu chí 5 (vế công thức): đơn 1.000.000 ₫, hoa hồng 100.000 ₫; khách trả đối tác 300.000 ₫ và 700.000 ₫ tại quầy (đã xác nhận) ⇒ nợ 200.000 ₫; đối tác nộp 200.000 ₫ ⇒ nợ 0 ₫, «Đã thu» 900.000 ₫; bấm được bước, số dư 0", async () => {
  const { w, ct } = await setup();
  const id = await donXacNhan(w, [TAM_BUN(3), TOUR(100_000)]);
  assert.equal((await phieu(w, id)).tong, 900_000);
  assert.equal((await thu(w, HDV, id, mat(300_000, "ben_dat"))).status, 201, "Hướng dẫn viên khai «khách trả cho đại lý» 300.000");
  assert.equal((await benKia(w, cuoi(w, id))).status, 200);
  assert.equal((await phieu(w, id)).conLai, 900_000, "tiền khách trả đối tác còn ở tay đối tác: không tính (Đ2 mục 4)");
  assert.equal((await thu(w, HDV, id, mat(700_000, { nhaCungCapPartyId: NCC }))).status, 201);
  assert.equal((await benKia(w, cuoi(w, id))).status, 200);
  let p = await phieu(w, id);
  assert.deepEqual([p.daThu, p.conLai], [700_000, 200_000]);
  assert.equal(await veMo(w, id), false, "đơn nhân viên lập: sổ bán lẻ đủ nhưng đối tác còn nợ 200.000 ⇒ vé còn khoá");
  assert.equal((await nopThang(w, id, 200_000)).status, 201);
  p = await phieu(w, id);
  assert.deepEqual([p.daThu, p.conLai], [900_000, 0], "300.000 đang giữ: 200.000 đã nộp vào vế gốc, 700.000 quầy vào (d); không đồng nào hai lần");
  assert.equal(await veMo(w, id), true, "vế «công nợ ≤ 0» của cửa mở vé đọc cùng hàm (Đ2 mục 3): đối tác còn giữ 100.000 = đúng hoa hồng ⇒ vé mở (bản 3.115: nợ còn 700.000, khoá)");
  const g = await giao(w, id);
  assert.equal(g.status, 200, g.text);
  assert.equal(soDu(w, id, ct), 0, "giữ 300.000 − nộp 200.000 − hoa hồng 100.000");
  assert.equal((await phieu(w, id)).conLai, 0);
});
