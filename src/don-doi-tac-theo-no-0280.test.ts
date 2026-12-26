// ADR-0280 (chủ duyệt 22/12/2026 «Duyệt 0280») — đơn của đối tác: số chính là số đối tác còn nợ Tour Đảo. Qua ỨNG DỤNG THẬT (khung thử `world()`, SQLite tạm đủ migration).
// Việc 1 của kế hoạch `docs/superpowers/plans/2026-12-22-adr-0280-don-doi-tac-theo-no-ke-hoach.md`: công thức «Đã thu» của hàm «Công nợ đại lý» thêm (d) tiền quầy nhà cung cấp đã
// được Kế toán xác nhận (Đ2) và (e) phần nộp của bên đặt vượt tiền đang giữ (Đ3 mục 2). Các việc sau thêm bài vào tệp này. Tên người, SĐT là GIẢ.
import { test } from "node:test";
// `coQr: false` ở các dòng so `noDoiTac` (ADR-0295 Đ-D1, G4): khung thử của tệp này chưa cài tài khoản nhận tiền của công ty nên phiếu không có mã QR; ca có mã: src/ten-nut-phieu-theo-qr.test.ts.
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
async function donXacNhan(w: W, dichVu: DvNhap[], o: { owner?: string; giam?: number; dauTat?: boolean } = {}): Promise<string> {
  const id = uuid();
  const sub = dichVu.reduce((t, d) => t + d.khach * d.donGia, 0);
  const tong = sub - (o.giam ?? 0);
  const owner = o.owner ?? SALES;
  // `dauTat`: đơn mang dấu Tắt của ADR-0178 (dấu chụp lúc lập đơn, không đổi được về sau) — chỉ để dựng nhóm thứ hai của ADR-0280 Đ1 mục 9.
  w.sqlite.prepare(`INSERT INTO orders (id, order_code, staff_id, status, customer_name, customer_phone, subtotal, discount, total, remaining_amount, booker_party_id, company_collects_snapshot, created_at, updated_at)
    VALUES (?, ?, ?, 'draft', 'Khách Giả', '0900000099', ?, ?, ?, ?, ?, ?, ?, ?)`).run(id, `TD-280-${seq}`, owner, sub, o.giam ?? 0, tong, tong, BEN, o.dauTat ? 0 : null, AT, AT);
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

// ---------------------------------------------------------------------------------------------------------------------------------------------------
// Việc 3 — Đ3: khoản nộp của bên đặt lấy trần là Công nợ còn lại (đường «khoản nộp»), dòng nộp mang dấu (migration 0241). Tiêu chí 4, 5 (vế nộp), 7, 11.
// ---------------------------------------------------------------------------------------------------------------------------------------------------
const NOP = await import("../tests/audit/nop-theo-cong-no.mjs");
const nopTheoCongNo = (w: W, id: string, soTien: number): Promise<string> => NOP.nopTheoCongNo(w, { id, soTien, ghi: SALES, xacNhan: KT });
const nhanNopThang = async (w: W, id: string, soTien: number, ben = BEN) => {
  const r = await nopThang(w, id, soTien, ben);
  return [r.status, r.json.error?.code ?? null];
};
/** Đơn của tiêu chí 4: 2 khách × 2.500.000, giảm 500.000 (= hoa hồng 10 %); bớt còn 1 khách ⇒ tạm tính 2.500.000, phải thu bán lẻ 2.000.000, hoa hồng 250.000, giá đại lý 2.250.000.
 *  Công ty thu đủ bán lẻ 2.000.000 ⇒ đối tác còn nợ 250.000 và KHÔNG giữ đồng nào của đơn (giảm giá lớn hơn hoa hồng sau khi bớt khách). */
async function donNoKhongGiu(w: W): Promise<string> {
  const id = await donXacNhan(w, [TOUR(2_500_000, 2)], { giam: 500_000 });
  const sua = await w.call("POST", `/api/orders/${id}/handler-money-edit`, { as: HDV, body: { reason: "Khách bớt người", services: [{ id: `${id}-s0`, pax: { adult: 1, child: 0, senior: 0, infant: 0 } }] } });
  assert.equal(sua.status, 200, sua.text);
  assert.equal((await thu(w, KT, id, mat(2_000_000, "cong_ty"))).status, 201);
  const p = await phieu(w, id);
  assert.deepEqual([p.tong, p.daThu, p.conLai], [2_250_000, 2_000_000, 250_000]);
  assert.equal((await tien(w, id)).conLai, 0, "sổ bán lẻ đã đủ");
  return id;
}

test("tiêu chí 4: đối tác nợ 250.000 ₫ và không giữ đồng nào ⇒ ghi nhận nộp 250.001 ₫: 409; 250.000 ₫: nhận, Công nợ còn lại về 0 ₫ (bản 3.115: Kế toán xác nhận bị từ chối, đơn kẹt); bấm được bước; số dư của đối tác ở đơn tính trên mọi loại dòng = 0", async () => {
  const { w, ct } = await setup();
  const id = await donNoKhongGiu(w);
  const chan = await giao(w, id);
  assert.deepEqual([chan.status, chan.json.error?.message], [409, "Đối tác còn nợ Tour Đảo 250.000 ₫ — chờ đối tác thanh toán."]);
  const vuot = await NOP.ghiNopThay(w, { id, soTien: 250_001, ghi: SALES });
  assert.deepEqual([vuot.status, vuot.json.error?.code], [409, "nop_vuot_tran"], vuot.text);
  const dongNop = await nopTheoCongNo(w, id, 250_000);
  const p = await phieu(w, id);
  assert.deepEqual([p.daThu, p.conLai], [2_250_000, 0], "khoản nộp vượt số đang giữ làm nợ giảm (Đ3 mục 2)");
  assert.equal((await conThu(w, id))?.no, 0);
  assert.equal(soDu(w, id, ct), -250_000, "giữa lúc nộp và lúc qua bước: sổ ghi Tour Đảo đang nợ lại đối tác 250.000 (Đ3 mục 4)");
  const g = await giao(w, id);
  assert.equal(g.status, 200, g.text);
  assert.equal(soDu(w, id, ct), 0, "qua bước: giảm giá bên đặt chịu 500.000 − hoa hồng 250.000 − đã nộp 250.000 = 0 trên MỌI loại dòng");
  assert.equal((await phieu(w, id)).conLai, 0, "phiếu không lệch trước và sau bước");
  assert.equal(w.q("SELECT agent_debt_basis AS d FROM bil_debt_line WHERE id = ?", dongNop)[0].d, 1);
});

test("tiêu chí 5 (vế nộp): nợ 200.000 ₫ (khách trả đối tác 300.000 ₫, quầy 700.000 ₫ đã xác nhận) ⇒ nộp 200.001 ₫: 409; nộp 200.000 ₫: nợ 0 ₫, «Đã thu» 900.000 ₫, bấm được bước", async () => {
  const { w, ct } = await setup();
  const id = await donXacNhan(w, [TAM_BUN(3), TOUR(100_000)]);
  assert.equal((await thu(w, HDV, id, mat(300_000, "ben_dat"))).status, 201);
  assert.equal((await benKia(w, cuoi(w, id))).status, 200);
  assert.equal((await thu(w, HDV, id, mat(700_000, { nhaCungCapPartyId: NCC }))).status, 201);
  assert.equal((await benKia(w, cuoi(w, id))).status, 200);
  assert.equal((await phieu(w, id)).conLai, 200_000);
  const vuot = await NOP.ghiNopThay(w, { id, soTien: 200_001, ghi: SALES });
  assert.deepEqual([vuot.status, vuot.json.error?.code], [409, "nop_vuot_tran"], vuot.text);
  await nopTheoCongNo(w, id, 200_000);
  const p = await phieu(w, id);
  assert.deepEqual([p.daThu, p.conLai], [900_000, 0], "không đồng nào tính hai lần");
  assert.equal((await giao(w, id)).status, 200);
  assert.equal(soDu(w, id, ct), 0);
});

/** Phiếu sổ chèn tay làm phiếu mẹ cho dòng chèn tay (bài lớp cơ sở dữ liệu). */
function phieuTay(w: W, orderId: string): string {
  const id = uuid();
  w.sqlite.prepare("INSERT INTO bil_posting (id, kind_code, order_id, occurred_date, created_at, created_by, updated_at, updated_by) VALUES (?, 'SETTLEMENT', ?, ?, ?, ?, ?, ?)").run(id, orderId, vnHomNay(), AT, KT, AT, KT);
  return id;
}
const chenDongNop = (w: W, v: { phieu: string; orderId: string; no: string; co: string; so: number; loai?: string; dau: number }) => w.sqlite.prepare(
  `INSERT INTO bil_debt_line (id, posting_id, debtor_party_id, creditor_party_id, amount, kind_code, order_id, created_at, created_by, updated_at, updated_by, agent_debt_basis) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
).run(uuid(), v.phieu, v.no, v.co, v.so, v.loai ?? "SETTLEMENT", v.orderId, AT, KT, AT, KT, v.dau);

test("Đ3 mục 1 — trần đọc lại lúc Kế toán xác nhận: khoản nộp 250.000 ₫ đang chờ, trong lúc đó nợ tụt còn 150.000 ₫ ⇒ xác nhận 409 «vượt Công nợ còn lại», không ghi dòng nào, khoản vẫn chờ", async () => {
  const { w, ct } = await setup();
  const id = await donNoKhongGiu(w);
  const g = await NOP.ghiNopThay(w, { id, soTien: 250_000, ghi: SALES });
  assert.equal(g.status, 201, g.text);
  // «Người khác vừa ghi giữa lúc ghi và lúc xác nhận»: một dòng nộp mang dấu 100.000 của đúng bên đặt (chèn thẳng — trigger nhận) làm nợ còn 150.000.
  chenDongNop(w, { phieu: phieuTay(w, id), orderId: id, no: ct, co: BEN, so: 100_000, dau: 1 });
  assert.equal((await phieu(w, id)).conLai, 150_000);
  const dong = Number(w.q("SELECT count(*) n FROM bil_debt_line WHERE order_id = ?", id)[0].n);
  const x = await NOP.xacNhanNop(w, { id, nopId: NOP.nopCuoi(w, id), xacNhan: KT });
  assert.deepEqual([x.status, x.json.error?.code], [409, "nop_vuot_cong_no"], x.text);
  assert.equal(Number(w.q("SELECT count(*) n FROM bil_debt_line WHERE order_id = ?", id)[0].n), dong, "không ghi dòng nào");
  assert.equal(String(w.q("SELECT status_code s FROM bil_agent_remittance WHERE id = ?", NOP.nopCuoi(w, id))[0].s), "PENDING", "khoản vẫn chờ");
});

test("tiêu chí 7: bốn ca vẫn bị chặn — nhân viên nộp vượt số đang giữ; ghi quyết toán trực tiếp cho bên đặt vượt số đang giữ; chèn thẳng dòng nộp vượt KHÔNG mang dấu; dấu đặt trên dòng nộp của người không phải bên đặt (và trên dòng không phải dòng nộp)", async () => {
  const { w, ct } = await setup();
  const id = await donNoKhongGiu(w);
  // (1) Khoản nộp của nhân viên vượt số đang giữ ⇒ 409 như hôm nay.
  const don2 = await donXacNhan(w, [TOUR(1_000_000)]);
  assert.equal((await thu(w, HDV, don2, mat(100_000, "toi"))).status, 201);
  assert.deepEqual(await nhanNopThang(w, don2, 100_001, `pty-${HDV}`), [409, "settlement_exceeds_held"]);
  assert.deepEqual(await nhanNopThang(w, don2, 100_000, `pty-${HDV}`), [201, null]);
  // (2) Ghi quyết toán TRỰC TIẾP cho bên đặt vượt số đang giữ ⇒ vẫn 409, dù Công nợ còn lại là 250.000 (đường này giữ trần cũ của ADR-0092 Đ2).
  assert.deepEqual(await nhanNopThang(w, id, 250_000), [409, "settlement_exceeds_held"]);
  assert.deepEqual(await nhanNopThang(w, id, 1), [409, "settlement_exceeds_held"]);
  // (3), (4) Lớp cơ sở dữ liệu: dòng chèn thẳng, không qua mã.
  const phieuMe = phieuTay(w, id);
  const chen = (v: { no: string; co: string; so: number; loai?: string; dau: number }) => chenDongNop(w, { phieu: phieuMe, orderId: id, ...v });
  assert.throws(() => chen({ no: ct, co: BEN, so: 250_000, dau: 0 }), /settlement_sign_flip/, "dòng nộp vượt số đang nợ theo sổ, KHÔNG mang dấu ⇒ trigger chặn như 0080");
  assert.throws(() => chen({ no: ct, co: `pty-${HDV}`, so: 1_000, dau: 1 }), /agent_debt_basis_invalid/, "dấu trên dòng nộp của người không phải bên đặt");
  assert.throws(() => chen({ no: ct, co: `pty-${PT2}`, so: 1_000, dau: 1 }), /agent_debt_basis_invalid/, "dấu trên dòng nộp của đối tác KHÁC");
  assert.throws(() => chen({ no: BEN, co: ct, so: 1_000, dau: 1 }), /agent_debt_basis_invalid/, "dấu trên dòng chiều «trả» (công ty không phải bên nợ của dòng)");
  assert.throws(() => chen({ no: ct, co: BEN, so: 1_000, loai: "HELD", dau: 1 }), /agent_debt_basis_invalid/, "dấu trên dòng không phải dòng nộp");
  assert.throws(() => chen({ no: ct, co: BEN, so: 1_000, dau: 2 }), /CHECK constraint failed/, "dấu chỉ nhận 0 hoặc 1");
  assert.equal(Number(w.q("SELECT count(*) n FROM bil_debt_line WHERE order_id = ? AND kind_code = 'SETTLEMENT'", id)[0].n), 0, "không dòng nào lọt");
  // Có răng: đúng dòng nộp của bên đặt, mang dấu ⇒ trigger nhận dù vượt số đang nợ theo sổ (trần của trường hợp này chỉ canh ở mã — Đ3 mục 3).
  chen({ no: ct, co: BEN, so: 250_000, dau: 1 });
  assert.equal((await phieu(w, id)).conLai, 0);
});

test("Đ3 mục 3 — trần của dòng mang dấu chỉ canh ở mã: trong `xacNhanKhoanNop`, Công nợ còn lại đọc SAU mọi lần đọc khác, sát trước lô", async () => {
  const { readFileSync } = await import("node:fs");
  const ma = readFileSync(new URL("./modules/billing/khoan-nop.ts", import.meta.url), "utf8");
  const than = ma.slice(ma.indexOf("export async function xacNhanKhoanNop"), ma.indexOf("/** Kế toán từ chối khoản nộp"));
  const doc = than.indexOf("await soNopCuaDon(");
  const lo = than.indexOf("await db.batch(stmts)");
  assert.ok(doc > 0 && lo > doc, "có lần đọc công nợ rồi mới tới lô");
  assert.equal(than.slice(doc, lo).match(/await /g)?.length ?? 0, 1, "giữa lần đọc Công nợ còn lại và lô không còn lần đọc nào khác");
  assert.match(than.slice(doc, lo), /nop\.amount > so\.phieu\.conLai/, "trần là Công nợ còn lại");
});

/** Yêu cầu điều chỉnh có người thứ hai duyệt (ADR-0115): Kế toán tạo, Kế toán KHÁC duyệt. Trả kết quả lệnh tạo (để bài tự xét 409) hoặc lệnh duyệt. */
async function dieuChinhCoDuyet(w: W, body: { orderId: string; benNo: string; benDuocNo: string; soTien: number; loaiDong: string }) {
  const t = await w.call("POST", "/api/ledger/adjustments", { as: KT, body: { loai: "dieu_chinh", lyDo: "ghi nhầm lần nộp của đối tác", ...body } });
  if (t.status !== 201) return t;
  return w.call("POST", `/api/ledger/adjustment-requests/${t.json.yeuCauId}/approve`, { as: KT2 });
}

test("Đ3 mục 4 (ADR-0281 Đ3 làm rõ) — giữa lúc nộp và lúc qua bước: dòng sổ ghi công ty nợ lại đối tác đúng số đã nộp, nhưng màn Sổ công nợ gọi đó là «Đối tác nộp trước», không cộng vào «Công ty đang nợ»; trang đơn không báo ai «đang giữ chưa nộp», phiếu và bước chốt theo Công nợ còn lại (0 ₫, bấm được)", async () => {
  const { w } = await setup();
  const id = await donNoKhongGiu(w);
  await nopTheoCongNo(w, id, 250_000);
  const so = (await w.call("GET", "/api/ledger", { as: KT })).json;
  // Trước ADR-0281 hàng này là [BEN, −250.000] và ô «Công ty đang nợ» cộng 250.000: đúng sổ nhưng sai tên. Nay: số dư còn lại 0, khoản nộp trước 250.000 ở trường và ô riêng.
  assert.deepEqual([so.soDu.map((x: { partyId: string; dangGiu: number; nopTruoc?: number }) => [x.partyId, x.dangGiu, x.nopTruoc ?? 0]), so.tongDangGiu, so.tongCongTyNo, so.tongNopTruoc], [[[BEN, 0, 250_000]], 0, 0, 250_000], "Sổ công nợ: Đại Lý A nộp trước 250.000, không phải Công ty nợ");
  const t = await tien(w, id, KT);
  assert.deepEqual([t.keToan.dangGiu, t.banDangGiu, t.lyDoChuaGiao, t.coTheGiao, t.mayGhiKhachDaTra], [[], 0, null, true, 0], "trang đơn: không ai đang giữ tiền chưa nộp; bước chốt mở");
  assert.equal((await phieu(w, id)).conLai, 0);
});

test("tiêu chí 11 (a): khoản nộp theo Đ3 bị huỷ bằng điều chỉnh có người thứ hai duyệt ⇒ đơn hiện đúng số đối tác còn nợ — trước bước bằng dòng «Nộp / trả» chiều ngược; sau bước sổ đã cân nên dòng «Nộp / trả» bị từ chối, điều chỉnh tăng nợ thì được; nộp lại được", async () => {
  const { w, ct } = await setup();
  // «Huỷ dòng sổ» riêng trên dòng của khoản nộp đã xác nhận vẫn bị từ chối như hôm nay (không đổi).
  const a = await donNoKhongGiu(w);
  const dongNop = await nopTheoCongNo(w, a, 250_000);
  const huyThang = await w.call("POST", "/api/ledger/adjustments", { as: KT, body: { loai: "dao_dong", lineId: dongNop, lyDo: "ghi nhầm lần nộp của đối tác" } });
  assert.deepEqual([huyThang.status, huyThang.json.error?.code], [409, "remittance_line_needs_approval"]);
  // Trước bước: sổ đang ghi Tour Đảo nợ lại đối tác 250.000 ⇒ dòng «Nộp / trả» chiều ngược 250.000 được duyệt; nợ trở lại 250.000, bước lại bị chặn.
  const d1 = await dieuChinhCoDuyet(w, { orderId: a, benNo: BEN, benDuocNo: ct, soTien: 250_000, loaiDong: "SETTLEMENT" });
  assert.equal(d1.status, 201, d1.text);
  assert.deepEqual([(await phieu(w, a)).conLai, (await conThu(w, a))?.no, soDu(w, a, ct)], [250_000, 250_000, 0], "phiếu và cột «Còn thu» hiện lại 250.000; sổ trở về 0 như trước khi nộp");
  const chan = await giao(w, a);
  assert.deepEqual([chan.status, chan.json.error?.message], [409, "Đối tác còn nợ Tour Đảo 250.000 ₫ — chờ đối tác thanh toán."]);
  // Sau bước.
  const b = await donNoKhongGiu(w);
  await nopTheoCongNo(w, b, 250_000);
  assert.equal((await giao(w, b)).status, 200);
  const d2 = await dieuChinhCoDuyet(w, { orderId: b, benNo: BEN, benDuocNo: ct, soTien: 250_000, loaiDong: "SETTLEMENT" });
  assert.deepEqual([d2.status, d2.json.error?.code], [409, "adjustment_flips_sign"], "sau bước sổ của đối tác ở đơn đã về 0: không còn gì để ghi «Nộp / trả» chiều ngược (luật ADR-0092 Đ2 giữ nguyên)");
  const d3 = await dieuChinhCoDuyet(w, { orderId: b, benNo: BEN, benDuocNo: ct, soTien: 250_000, loaiDong: "HELD" });
  assert.equal(d3.status, 201, d3.text);
  const p = await phieu(w, b);
  assert.deepEqual([p.daThu, p.conLai, (await conThu(w, b))?.no, soDu(w, b, ct)], [2_000_000, 250_000, 250_000, 250_000], "đơn đã qua bước hiện đúng số đối tác còn nợ ở phiếu, cột «Còn thu» và sổ");
  assert.equal(daGiao(w, b), true, "đơn vẫn ở sau bước chốt (ADR-0177: đơn đã qua bước mà còn nợ)");
  await nopTheoCongNo(w, b, 250_000);
  assert.deepEqual([(await phieu(w, b)).conLai, soDu(w, b, ct)], [0, 0], "nộp lại được, hết nợ");
});

test("tiêu chí 11 (b): huỷ đơn sau khi đã nộp theo Đ3 ⇒ sổ ghi Tour Đảo nợ lại đối tác đúng số đã nộp, có đường trả; trả quá số đó vẫn bị chặn", async () => {
  const { w, ct } = await setup();
  const id = await donNoKhongGiu(w);
  await nopTheoCongNo(w, id, 250_000);
  assert.equal(soDu(w, id, ct), -250_000);
  const huyDon = await w.call("POST", `/api/orders/${id}/status`, { as: SUPER, body: { status: "cancelled", lyDo: "KHACH_DOI_Y" } });
  assert.equal(huyDon.status, 200, huyDon.text);
  assert.equal(soDu(w, id, ct), -250_000, "đơn huỷ: sổ ghi Tour Đảo nợ lại đối tác đúng 250.000 đã nộp");
  assert.equal((await conThu(w, id)), undefined, "đơn huỷ không còn số nợ ở danh sách (ADR-0279 Đ3 mục 4)");
  const tra = (soTien: number) => w.call("POST", "/api/ledger/settlements", { as: KT, body: { chieu: "tra", partyId: BEN, phanBo: [{ orderId: id, soTien }] } });
  assert.equal((await tra(250_001)).status, 409, "trả quá số Tour Đảo đang nợ ⇒ 409 như hôm nay");
  const r = await tra(250_000);
  assert.equal(r.status, 201, `đường trả lại đối tác: ${r.text}`);
  assert.equal(soDu(w, id, ct), 0);
});

// ---------------------------------------------------------------------------------------------------------------------------------------------------
// Việc 4 — Đ3 mục 5: bài soát sổ định kỳ R-BIL-13 / R-BIL-13w (scripts/audit-checks.mjs) xét riêng dòng nộp mang dấu, với trần là số nợ. Chạy CHÍNH câu SQL của bài soát
// (cùng hàm đếm `demViPham` với scripts/audit-invariants.mjs) trên cơ sở dữ liệu thử do mã ghi.
// ---------------------------------------------------------------------------------------------------------------------------------------------------
interface KiemDK { code: string; sql: string; level: string }
const AC = (await import(new URL("../scripts/audit-checks.mjs", import.meta.url).href)) as { CHECKS: KiemDK[]; demViPham: (c: KiemDK, rows: unknown[]) => number };
const soat = (w: W, code: string): number => {
  const c = AC.CHECKS.find((x) => x.code === code)!;
  return AC.demViPham(c, w.sqlite.prepare(c.sql.replace(/\s+/g, " ").trim()).all());
};

test("Đ3 mục 5 — R-BIL-13 bản mới trên dữ liệu của tiêu chí 4: khoản nộp theo công nợ (không giữ đồng nào) không bị báo, cả trước lẫn sau bước chốt (bản cũ: báo lỗi); một dòng mang dấu vượt số nợ chèn tay ⇒ báo lỗi", async () => {
  const { w, ct } = await setup();
  const id = await donNoKhongGiu(w);
  await nopTheoCongNo(w, id, 250_000);
  assert.equal(soat(w, "R-BIL-13"), 0, "trước bước: dòng mang dấu không bị coi là nộp quá số giữ");
  assert.equal((await giao(w, id)).status, 200);
  assert.equal(soat(w, "R-BIL-13"), 0, "sau bước: giảm giá bên đặt chịu 500.000 − hoa hồng 250.000 − nộp 250.000 = 0, không âm");
  assert.equal(soat(w, "R-BIL-13w"), 0);
  // Chèn thẳng một dòng mang dấu 1 đồng VƯỢT số nợ (đúng bên đặt nên trigger nhận — trần chỉ canh ở mã): bài soát bắt.
  chenDongNop(w, { phieu: phieuTay(w, id), orderId: id, no: ct, co: BEN, so: 1, dau: 1 });
  assert.equal(soat(w, "R-BIL-13"), 1, "dòng mang dấu vượt số nợ ⇒ R-BIL-13 báo đúng một cặp (bên, đơn)");
});

test("Đ3 mục 5 — R-BIL-13 bản mới không nới luật cũ: tiêu chí 5 (vừa giữ hộ vừa nộp theo công nợ) sạch; dòng nộp KHÔNG mang dấu vượt số giữ (gỡ trigger rồi chèn tay) vẫn bị báo, kể cả ở đơn có dòng mang dấu", async () => {
  const { w, ct } = await setup();
  const id = await donXacNhan(w, [TAM_BUN(3), TOUR(100_000)]);
  assert.equal((await thu(w, HDV, id, mat(300_000, "ben_dat"))).status, 201);
  assert.equal((await benKia(w, cuoi(w, id))).status, 200);
  assert.equal((await thu(w, HDV, id, mat(700_000, { nhaCungCapPartyId: NCC }))).status, 201);
  assert.equal((await benKia(w, cuoi(w, id))).status, 200);
  await nopTheoCongNo(w, id, 200_000);
  assert.equal(soat(w, "R-BIL-13"), 0);
  assert.equal((await giao(w, id)).status, 200);
  assert.equal(soat(w, "R-BIL-13"), 0, "sau bước: giữ 300.000 − hoa hồng 100.000 − nộp 200.000 = 0");
  // Luật cũ còn nguyên: bỏ trigger «sổ không đổi dấu» rồi chèn một dòng nộp KHÔNG mang dấu 400.000 (bên đặt chỉ giữ 300.000) ⇒ báo.
  w.sqlite.exec("DROP TRIGGER bil_debt_line_settlement_no_flip");
  chenDongNop(w, { phieu: phieuTay(w, id), orderId: id, no: ct, co: BEN, so: 400_000, dau: 0 });
  assert.equal(soat(w, "R-BIL-13"), 1, "nộp không mang dấu vượt số giữ hộ ⇒ vẫn là lỗi như trước ADR-0280");
});

// ---------------------------------------------------------------------------------------------------------------------------------------------------
// Tiêu chí 10 (vế «hai nhóm của Đ1 mục 9») trên ĐƠN THẬT — bổ sung sau kiểm độc lập 22/12/2026. Mỗi nhóm: trang đơn (ba người xem), ô tổng Trang chủ (ba người xem),
// bước chốt và cột «Còn thu» cùng lúc. Các con số dưới đây đã được chạy đối chiếu trên bản chép mã 3.115 (e29c9b2ef) bằng cùng một bài dò: giống hệt.
// ---------------------------------------------------------------------------------------------------------------------------------------------------
const tongConThieu = async (w: W, as: string): Promise<[number, number] | number> => {
  const r = await w.call("GET", "/api/ledger/unpaid-summary", { as });
  return r.status === 200 ? [r.json.total, r.json.count] : r.status;
};
/** Ba người xem của trang đơn: không ai nhận dòng số nợ; phần bán lẻ và lý do giữ đơn như nhau. */
const trangDonBanLe = async (w: W, id: string, mong: { conLai: number; ma: string | null; ai: string | null }) => {
  for (const as of [KT, SALES, PT]) {
    const t = await tien(w, id, as);
    assert.equal(t.noDoiTac, undefined, `đơn không đi luật công nợ ⇒ trang đơn KHÔNG có dòng số nợ (người xem ${as})`);
    assert.deepEqual([t.conLai, t.lyDoChuaGiao?.ma ?? null, t.lyDoChuaGiao?.aiXuLy ?? null], [mong.conLai, mong.ma, mong.ai], `phần bán lẻ và lý do giữ như bản 3.115 (người xem ${as})`);
  }
};

test("tiêu chí 10 — nhóm 2 của Đ1 mục 9 (đơn mang dấu Tắt, người lập không phải bên đặt): bước chốt, trang đơn, ô tổng giữ luật bán lẻ như bản 3.115 — chặn «Còn thiếu …», không dòng số nợ, người lập thu đủ bán lẻ thì bấm được dù đối tác chưa nộp gì", async () => {
  const { w } = await setup();
  const id = await donXacNhan(w, [TOUR(1_000_000)], { dauTat: true });
  await trangDonBanLe(w, id, { conLai: 1_000_000, ma: "underpaid", ai: "Hướng dẫn viên" });
  assert.deepEqual([await tongConThieu(w, KT), await tongConThieu(w, SALES), await tongConThieu(w, ADMIN)], [[0, 0], [1_000_000, 1], [1_000_000, 1]], "ô tổng: theo sổ bán lẻ; Kế toán thuần vẫn bỏ đơn đại lý như bản 3.115");
  const chan = await giao(w, id);
  assert.deepEqual([chan.status, chan.json.error?.message], [409, "Còn thiếu 1.000.000 ₫ — ghi thêm khoản thu hoặc sửa đơn trước."], "câu của luật bán lẻ, KHÔNG phải «Đối tác còn nợ Tour Đảo …»");
  assert.equal((await conThu(w, id))?.no, 900_000, "cột «Còn thu» vẫn theo ADR-0279 (không đổi ở lượt này)");
  assert.equal((await thu(w, SALES, id, mat(1_000_000, "toi"))).status, 201);
  await trangDonBanLe(w, id, { conLai: 0, ma: null, ai: null });
  assert.deepEqual([await tongConThieu(w, KT), await tongConThieu(w, SALES), await tongConThieu(w, ADMIN)], [[0, 0], [0, 0], [0, 0]]);
  assert.equal((await giao(w, id)).status, 200, "sổ bán lẻ đủ ⇒ qua bước như bản 3.115");
  assert.equal(daGiao(w, id), true);
});

test("tiêu chí 10 — nhóm 1 của Đ1 mục 9 (bản chụp hoa hồng ghi HAI bên được hưởng): đang đi luật công nợ thì rời hẳn — không dòng số nợ, ô tổng theo sổ bán lẻ, bước chốt giữ đơn bằng câu «Thiếu mức hoa hồng …» của Kế toán cả khi công ty đã thu đủ, như bản 3.115", async () => {
  const { w } = await setup();
  const id = await donXacNhan(w, [TOUR(1_000_000), TOUR(500_000)]);
  // Trước: đơn đi luật công nợ (hai dịch vụ, một bên hưởng là bên đặt) — nợ 1.350.000.
  assert.deepEqual((await tien(w, id)).noDoiTac, { no: 1_350_000, nhan: "Đối tác nợ Tour Đảo", coQr: false });
  assert.deepEqual(await tongConThieu(w, KT), [1_350_000, 1]);
  // Dựng: bản chụp của dịch vụ thứ hai được thay bằng bản mới (bảng chỉ-thêm: bản mới trỏ bản cũ) ghi người hưởng là đối tác KHÁC ⇒ đơn có hai bên được hưởng.
  const cot = (w.q("SELECT name FROM pragma_table_info('ord_service_terms')") as { name: string }[]).map((c) => c.name);
  const chon = cot.map((c) => c === "id" ? "'terms-0280-m9'" : c === "beneficiary_party_id" ? `'pty-${PT2}'` : c === "source" ? "'MANUAL'" : c === "reason" ? "'dựng dữ liệu thử'" : c === "supersedes_id" ? "id" : c).join(", ");
  assert.equal(w.sqlite.prepare(`INSERT INTO ord_service_terms (${cot.join(", ")}) SELECT ${chon} FROM ord_service_terms WHERE order_service_id = ?`).run(`${id}-s1`).changes, 1);
  await trangDonBanLe(w, id, { conLai: 1_500_000, ma: "terms_missing", ai: "Kế toán" });
  assert.deepEqual([await tongConThieu(w, KT), await tongConThieu(w, SALES), await tongConThieu(w, ADMIN)], [[0, 0], [1_500_000, 1], [1_500_000, 1]]);
  const chan = await giao(w, id);
  assert.equal(chan.status, 409);
  assert.match(String(chan.json.error?.message), /^Thiếu mức hoa hồng \/ nhà cung cấp/, "giữ đơn bằng luật cũ của bản chụp, không bằng câu công nợ");
  assert.equal((await thu(w, KT, id, mat(1_500_000, "cong_ty"))).status, 201);
  await trangDonBanLe(w, id, { conLai: 0, ma: "terms_missing", ai: "Kế toán" });
  assert.deepEqual([await tongConThieu(w, KT), await tongConThieu(w, SALES), await tongConThieu(w, ADMIN)], [[0, 0], [0, 0], [0, 0]]);
  assert.equal((await giao(w, id)).status, 409, "vẫn giữ tới khi Kế toán sửa bản chụp — như bản 3.115");
  assert.equal(daGiao(w, id), false);
});

test("Đ1 mục 6 — Thực tập là người lập đơn nhận dòng số nợ ở đơn của mình (cùng số với Kế toán và phiếu); Thực tập không phải người lập thì không mở được tiền của đơn", async () => {
  const { w } = await setup();
  const cuaToi = await donXacNhan(w, [TOUR(1_000_000)], { owner: TT });
  const cuaNguoiKhac = await donXacNhan(w, [TOUR(1_000_000)]);
  assert.deepEqual((await tien(w, cuaToi, TT)).noDoiTac, { no: 900_000, nhan: "Đối tác nợ Tour Đảo", coQr: false });
  assert.equal((await tien(w, cuaToi, KT)).noDoiTac.no, (await phieu(w, cuaToi)).conLai);
  const r = await w.call("GET", `/api/orders/${cuaNguoiKhac}/payments`, { as: TT });
  assert.equal(r.status, 403, "Thực tập ngoài phạm vi không mở được tiền của đơn");
  assert.equal(await tongConThieu(w, TT), 403, "Thực tập không có ô tổng (tiêu chí 9)");
});

// ---------------------------------------------------------------------------------------------------------------------------------------------------
// Việc 9 — tiêu chí 14: lệnh CHỈ ĐỌC cho chủ (`scripts/bang-don-doi-so-adr-0280.mjs`). Ở đây lệnh chạy trên cơ sở dữ liệu thử qua CHÍNH bộ nối chỉ đọc của nó
// (mỗi câu của hàm «Công nợ đại lý» được điền tham số thành chữ SQL rồi chạy như một câu `--command`) — phần duy nhất không thử được là lời gọi wrangler.
// ---------------------------------------------------------------------------------------------------------------------------------------------------
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import * as BANG from "../scripts/bang-don-doi-so-adr-0280.mjs";

test("tiêu chí 14 — lệnh chỉ đọc: liệt kê đúng đơn bị đổi số (số cũ, số mới, vì sao), đếm hai nhóm của Đ1 mục 9 và đơn «Khách lẻ»; mọi câu nó phát đều là câu đọc; không in tên khách, số điện thoại", async () => {
  const { w } = await setup();
  // (1) đơn tiền quầy đã xác nhận: cũ 540.000, mới −60.000; (2) đơn nộp theo công nợ khi không giữ đồng nào: cũ 250.000, mới 0; (3) đơn thường: không đổi; (4) đơn đã «Hoàn thành»: không thuộc bảng.
  const quay = await donXacNhan(w, [TAM_BUN(2)]);
  assert.equal((await thu(w, HDV, quay, mat(600_000, { nhaCungCapPartyId: NCC }))).status, 201);
  assert.equal((await benKia(w, cuoi(w, quay))).status, 200);
  const nop = await donNoKhongGiu(w);
  await nopTheoCongNo(w, nop, 250_000);
  const thuong = await donXacNhan(w, [TOUR(1_000_000)]);
  const ma = (id: string) => String(w.q("SELECT order_code AS m FROM orders WHERE id = ?", id)[0].m);

  const cau: string[] = [];
  const db = BANG.dbChiDoc((sql: string) => (cau.push(sql), w.sqlite.prepare(sql).all()));
  const { congNoNhieuDon } = await BANG.napCongNo();
  let b = await BANG.tinhBang(db, congNoNhieuDon);
  assert.ok(cau.length > 3 && cau.every((c) => /^\s*(SELECT|WITH)\b/i.test(c) && !/\?\d/.test(c)), "mọi câu lệnh phát ra mở đầu bằng SELECT / WITH và đã điền đủ tham số");
  assert.deepEqual(b.tong, { dangMo: 3, congNo: 3, muc9BanChup: 0, muc9DauTat: 0, khongDaiLy: 0 });
  assert.deepEqual(b.khachLe, { tong: 0, congNo: 0, muc9: 0, khongDaiLy: 0 });
  assert.deepEqual(
    b.doiSo.map((d: Record<string, unknown>) => [d.ma, d.daBuoc, d.cu, d.moi, d.quay, d.nopVuot]).sort(),
    [[ma(quay), false, 540_000, -60_000, 600_000, 0], [ma(nop), false, 250_000, 0, 0, 250_000]].sort(),
    "số cũ = số mới + hai số hạng mới; đơn thường không vào bảng",
  );
  // Số mới của lệnh = đúng số màn hình đang hiện (cùng một hàm).
  for (const id of [quay, nop, thuong]) assert.equal(b.dong.find((d: { ma: string }) => d.ma === ma(id)).moi, (await phieu(w, id)).conLai);
  const chu = BANG.inBang(b);
  assert.match(chu, new RegExp(`${ma(quay)} \\| chưa \\| 540\\.000 ₫ \\| −60\\.000 ₫ \\| 600\\.000 ₫ \\| 0 ₫ \\| có thể mở sớm hơn`));
  assert.match(chu, new RegExp(`${ma(nop)} \\| chưa \\| 250\\.000 ₫ \\| 0 ₫ \\| 0 ₫ \\| 250\\.000 ₫ \\| có thể mở sớm hơn`));
  assert.ok(!/Khách Giả|09\d{8}|@/.test(chu), "bảng không mang tên khách, số điện thoại, email");

  // Đơn qua bước chốt vẫn là đơn đang mở (chưa «Hoàn thành») và vẫn hiện số; cửa mở vé không còn là chuyện của đơn đã qua bước.
  assert.equal((await giao(w, quay)).status, 200);
  // Hai nhóm của Đ1 mục 9 + «Khách lẻ»: đơn thường mang dấu Tắt mà người lập (Bán hàng) không phải bên đặt ⇒ đi luật bán lẻ; bên đặt mang thêm loại «Khách lẻ».
  w.sqlite.exec("DROP TRIGGER orders_company_collects_locked"); // chỉ để DỰNG dữ liệu thử: dấu chụp lúc lập đơn vốn không đổi được
  w.sqlite.prepare("UPDATE orders SET company_collects_snapshot = 0 WHERE id = ?").run(thuong);
  w.sqlite.prepare("INSERT INTO pty_party_role (id, party_id, role_type_code, valid_from_date, created_at, updated_at) VALUES ('r-0280-le', ?, ?, '2026-01-01', ?, ?)").run(BEN, BANG.LOAI_KHACH_LE, AT, AT);
  b = await BANG.tinhBang(db, congNoNhieuDon);
  assert.deepEqual(b.tong, { dangMo: 3, congNo: 2, muc9BanChup: 0, muc9DauTat: 1, khongDaiLy: 0 });
  assert.deepEqual(b.khachLe, { tong: 3, congNo: 2, muc9: 1, khongDaiLy: 0 });
  assert.match(BANG.inBang(b), new RegExp(`${ma(quay)} \\| rồi \\| 540\\.000 ₫ \\| −60\\.000 ₫ \\| 600\\.000 ₫ \\| 0 ₫ \\| không đổi`));
  // Đơn đã «Hoàn thành» ra khỏi bảng.
  w.sqlite.prepare("UPDATE orders SET completed_at = ?, completed_by = ? WHERE id = ?").run(new Date().toISOString(), KT, quay);
  assert.equal((await BANG.tinhBang(db, congNoNhieuDon)).tong.dangMo, 2);
});

test("tiêu chí 14 — bộ nối của lệnh chỉ đọc từ chối mọi đường ghi: câu không phải SELECT / WITH, hai câu nối nhau, `run`, `batch`; tham số chuỗi có dấu nháy được nhân đôi", async () => {
  const chay: string[] = [];
  const db = BANG.dbChiDoc((sql: string) => (chay.push(sql), []));
  for (const sql of ["UPDATE orders SET total = 0", "DELETE FROM orders", "SELECT 1; DELETE FROM orders", "INSERT INTO orders (id) VALUES (?1)", "PRAGMA writable_schema = 1"]) {
    await assert.rejects(() => db.prepare(sql).bind("x").all(), /chỉ đọc từ chối/, sql);
  }
  await assert.rejects(() => db.prepare("SELECT 1").run(), /chỉ đọc/);
  await assert.rejects(() => db.batch([]), /chỉ đọc/);
  assert.deepEqual(chay, [], "không câu nào trong số đó tới được nơi chạy");
  assert.equal(BANG.dienThamSo("SELECT * FROM t WHERE a = ?1 AND b = ?2 AND c = ?1 AND d = ?3", ["O'Hara", 7, null]), "SELECT * FROM t WHERE a = 'O''Hara' AND b = 7 AND c = 'O''Hara' AND d = NULL");
  assert.throws(() => BANG.dienThamSo("SELECT ?1, ?2", ["a"]), /tham số thứ 2/);
  assert.throws(() => BANG.dienThamSo("SELECT ?1", [{ a: 1 }]), /không điền được/);
  // Một tham số chuỗi mang `; DROP …` nằm trọn trong dấu nháy — vẫn là một câu đọc.
  await db.prepare("SELECT ?1 AS x").bind("a'; DROP TABLE orders; --").all();
  assert.deepEqual(chay, ["SELECT 'a''; DROP TABLE orders; --' AS x"]);
});

// Câu hỏi 5 của báo cáo kết quả — chủ chọn 22/12/2026 «Ghi rõ tiền đang giữ»: ở đơn đi luật công nợ chưa chốt bước, dòng của bên đặt trong khối «Kế toán» nói rõ đó là
// tiền khách đối tác đang giữ, gồm cả hoa hồng (không còn đọc như một số phải thu thứ hai cạnh «Đối tác nợ Tour Đảo»). Mọi dòng khác giữ câu đã duyệt 18/10/2026.
test("ADR-0280 câu hỏi 5: dòng tiền bên đặt đang giữ ở đơn đi luật công nợ ghi rõ là tiền khách, gồm cả hoa hồng", async () => {
  const { cauTienDangGiu } = await import("./shared/nut-khoan-thu.ts");
  assert.equal(cauTienDangGiu("Đại Lý A", "1.270.000 ₫", true), "Đại Lý A đang giữ 1.270.000 ₫ tiền khách của đơn này, gồm cả hoa hồng");
  assert.equal(cauTienDangGiu("Đại Lý A", "270.000 ₫", true), "Đại Lý A đang giữ 270.000 ₫ tiền khách của đơn này, gồm cả hoa hồng", "đúng cả khi nợ đã về 0, chỉ còn phần hoa hồng");
  assert.equal(cauTienDangGiu("Nam HDV", "500.000 ₫", false), "Nam HDV còn 500.000 ₫ chưa nộp về công ty", "nhân viên, hướng dẫn viên và đơn không đi luật công nợ: câu cũ");
  assert.doesNotMatch(cauTienDangGiu("Đại Lý A", "1 ₫", true), /chưa nộp về công ty|của công ty/, "câu mới không gợi ý đây là số phải nộp");
});

// ---------------------------------------------------------------------------------------------------------------------------------------------------
// ADR-0281 (chủ duyệt 22/12/2026 «Duyệt 0281») — tiền đối tác nộp trước khi chốt bước không phải tiền Tour Đảo nợ. Việc B2 (Đ2): lệnh «công ty trả» ghi trực tiếp lấy trần
// ở từng đơn = số công ty đang nợ theo sổ TRỪ khoản nộp trước chờ chốt; mã lỗi riêng, câu chặn chủ duyệt. Canh ở lệnh, không trigger. Tiêu chí 1 đến 8.
// ---------------------------------------------------------------------------------------------------------------------------------------------------
const MA_TRA_NOP_TRUOC = "tra_khoan_nop_truoc";
const cauTraNopTruoc = (ma: string, so: string) => `Đơn ${ma}: ${so} là tiền đối tác nộp trước, chưa phải tiền công ty nợ. Muốn trả lại trước khi đơn qua bước «Đối tác đã trả đủ» thì tạo yêu cầu điều chỉnh.`;
const traThang = (w: W, phanBo: { orderId: string; soTien: number }[], ben = BEN) => w.call("POST", "/api/ledger/settlements", { as: KT, body: { chieu: "tra", partyId: ben, phanBo } });
const maDon = (w: W, id: string) => String(w.q("SELECT order_code c FROM orders WHERE id = ?", id)[0].c);
const soDong = (w: W, id: string) => Number(w.q("SELECT COUNT(*) n FROM bil_debt_line WHERE order_id = ?", id)[0].n);
const ketQua = (r: { status: number; json: { error?: { code?: string; message?: string } } }) => [r.status, r.json.error?.code ?? null, r.json.error?.message ?? null];

test("ADR-0281 tiêu chí 1, 2: đơn nợ 250.000 ₫ không giữ tiền khách, nộp 250.000 ₫ mang dấu, chưa qua bước ⇒ «công ty trả» 1 ₫ và 250.000 ₫ đều 409 mã riêng, câu ghi 250.000 ₫, không dòng sổ mới, nợ vẫn 0 ₫; qua bước ⇒ sổ về 0, hết khoản nộp trước", async () => {
  const { w, ct } = await setup();
  const id = await donNoKhongGiu(w);
  await nopTheoCongNo(w, id, 250_000);
  const truoc = soDong(w, id);
  const cau = cauTraNopTruoc(maDon(w, id), "250.000 ₫");
  assert.deepEqual(ketQua(await traThang(w, [{ orderId: id, soTien: 1 }])), [409, MA_TRA_NOP_TRUOC, cau]);
  assert.deepEqual(ketQua(await traThang(w, [{ orderId: id, soTien: 250_000 }])), [409, MA_TRA_NOP_TRUOC, cau]);
  assert.deepEqual([soDong(w, id), soDu(w, id, ct), (await phieu(w, id)).conLai], [truoc, -250_000, 0], "không dòng sổ mới; Công nợ còn lại vẫn 0 ₫");
  // Tiêu chí 2: qua bước ⇒ số dư ở đơn về 0, khoản nộp trước chờ chốt bằng 0 ⇒ lệnh «trả» trở về luật cũ (không còn gì để trả).
  assert.equal((await giao(w, id)).status, 200);
  assert.equal(soDu(w, id, ct), 0);
  assert.deepEqual(ketQua(await traThang(w, [{ orderId: id, soTien: 1 }])).slice(0, 2), [409, "settlement_exceeds_owed"], "sau bước: mã lỗi cũ, không còn mã «nộp trước»");
});

test("ADR-0281 tiêu chí 4: cùng đơn có thêm 100.000 ₫ công ty nợ thật (sổ ghi công ty nợ 350.000 ₫) ⇒ khoản nộp trước 250.000 ₫; trả 100.001 ₫ bị từ chối, 100.000 ₫ được nhận", async () => {
  const { w, ct } = await setup();
  const id = await donNoKhongGiu(w);
  await nopTheoCongNo(w, id, 250_000);
  // Công ty nợ thật: yêu cầu điều chỉnh loại hoàn khách, có người thứ hai duyệt (đường ghi ở ADR-0281 tiêu chí 4).
  const d = await dieuChinhCoDuyet(w, { orderId: id, benNo: ct, benDuocNo: BEN, soTien: 100_000, loaiDong: "REFUND" });
  assert.equal(d.status, 201, d.text);
  assert.equal(soDu(w, id, ct), -350_000);
  assert.deepEqual(ketQua(await traThang(w, [{ orderId: id, soTien: 100_001 }])), [409, MA_TRA_NOP_TRUOC, cauTraNopTruoc(maDon(w, id), "250.000 ₫")]);
  const r = await traThang(w, [{ orderId: id, soTien: 100_000 }]);
  assert.equal(r.status, 201, r.text);
  assert.equal(soDu(w, id, ct), -250_000, "phần công ty nợ thật đã trả; khoản nộp trước còn nguyên");
  assert.deepEqual(ketQua(await traThang(w, [{ orderId: id, soTien: 1 }])).slice(0, 2), [409, MA_TRA_NOP_TRUOC]);
});

/** Đơn của ADR-0281 tiêu chí 5: 2 khách × 2.500.000, giảm 400.000; bớt còn 1 khách ⇒ phải thu bán lẻ 2.100.000, hoa hồng 250.000, giá đại lý 2.250.000. Công ty thu 2.000.000,
 *  khách trả đối tác 100.000 (Kế toán ghi) ⇒ đối tác đang giữ 100.000 theo sổ, còn nợ 250.000. */
async function donNoGiuMotPhan(w: W, ct: string): Promise<string> {
  const id = await donXacNhan(w, [TOUR(2_500_000, 2)], { giam: 400_000 });
  const sua = await w.call("POST", `/api/orders/${id}/handler-money-edit`, { as: HDV, body: { reason: "Khách bớt người", services: [{ id: `${id}-s0`, pax: { adult: 1, child: 0, senior: 0, infant: 0 } }] } });
  assert.equal(sua.status, 200, sua.text);
  assert.equal((await thu(w, KT, id, mat(2_000_000, "cong_ty"))).status, 201);
  const giu = await thu(w, KT, id, mat(100_000, "ben_dat"));
  assert.equal(giu.status, 201, giu.text);
  const p = await phieu(w, id);
  assert.deepEqual([p.tong, p.conLai, soDu(w, id, ct)], [2_250_000, 250_000, 100_000], "nợ 250.000 ₫, đang giữ 100.000 ₫ theo sổ");
  return id;
}

test("ADR-0281 tiêu chí 5: đối tác đang giữ 100.000 ₫ tiền khách ở chính đơn, nợ 250.000 ₫, nộp 250.000 ₫ mang dấu (sổ ghi công ty nợ 150.000 ₫) ⇒ khoản nộp trước 150.000 ₫; trả 1 ₫ bị từ chối", async () => {
  const { w, ct } = await setup();
  const id = await donNoGiuMotPhan(w, ct);
  await nopTheoCongNo(w, id, 250_000);
  assert.equal(soDu(w, id, ct), -150_000);
  assert.deepEqual(ketQua(await traThang(w, [{ orderId: id, soTien: 1 }])), [409, MA_TRA_NOP_TRUOC, cauTraNopTruoc(maDon(w, id), "150.000 ₫")]);
  assert.deepEqual(ketQua(await traThang(w, [{ orderId: id, soTien: 150_000 }])).slice(0, 2), [409, MA_TRA_NOP_TRUOC]);
});

test("ADR-0281 tiêu chí 3, 6, 7: huỷ đơn ⇒ trả được đúng số đã nộp; phiếu hai đơn mà một đơn vượt trần ⇒ cả phiếu không ghi; đơn không có dòng mang dấu ⇒ lệnh «trả» như cũ; điều chỉnh «Nộp / trả» chiều ngược có người thứ hai duyệt vẫn qua", async () => {
  const { w, ct } = await setup();
  // Đơn A: đã nộp 250.000 rồi HUỶ ⇒ công ty nợ thật 250.000 (tiêu chí 3). Đơn B: đã nộp 250.000, chưa qua bước ⇒ khoản nộp trước 250.000.
  const a = await donNoKhongGiu(w);
  await nopTheoCongNo(w, a, 250_000);
  assert.equal((await w.call("POST", `/api/orders/${a}/status`, { as: SUPER, body: { status: "cancelled", lyDo: "KHACH_DOI_Y" } })).status, 200);
  const b = await donNoKhongGiu(w);
  await nopTheoCongNo(w, b, 250_000);
  const [dA, dB] = [soDong(w, a), soDong(w, b)];
  // Tiêu chí 7 vế một: phiếu hai đơn, đơn B vượt trần ⇒ cả phiếu không ghi (đơn A một mình thì trả được).
  assert.deepEqual(ketQua(await traThang(w, [{ orderId: a, soTien: 250_000 }, { orderId: b, soTien: 1 }])), [409, MA_TRA_NOP_TRUOC, cauTraNopTruoc(maDon(w, b), "250.000 ₫")]);
  assert.deepEqual([soDong(w, a), soDong(w, b), soDu(w, a, ct), soDu(w, b, ct)], [dA, dB, -250_000, -250_000], "không dòng nào được ghi ở cả hai đơn");
  // Tiêu chí 3: đơn huỷ ⇒ 250.001 bị từ chối bằng mã CŨ (không phải khoản nộp trước), 250.000 được nhận.
  assert.deepEqual(ketQua(await traThang(w, [{ orderId: a, soTien: 250_001 }])).slice(0, 2), [409, "settlement_exceeds_owed"]);
  assert.equal((await traThang(w, [{ orderId: a, soTien: 250_000 }])).status, 201);
  assert.equal(soDu(w, a, ct), 0);
  // Tiêu chí 7 vế hai: đơn KHÔNG có dòng mang dấu (công ty nợ thật 100.000 do điều chỉnh hoàn khách) ⇒ kết quả như bản thi công ADR-0280: mã cũ, câu cũ, trả đúng số thì nhận.
  const c = await donNoKhongGiu(w);
  assert.equal((await dieuChinhCoDuyet(w, { orderId: c, benNo: ct, benDuocNo: BEN, soTien: 100_000, loaiDong: "REFUND" })).status, 201);
  assert.deepEqual(ketQua(await traThang(w, [{ orderId: c, soTien: 100_001 }])), [409, "settlement_exceeds_owed", `Số tiền trả vượt số công ty đang nợ người này cho đơn ${maDon(w, c)} (đang nợ 100.000 ₫).`]);
  assert.equal((await traThang(w, [{ orderId: c, soTien: 100_000 }])).status, 201);
  // Tiêu chí 6: yêu cầu điều chỉnh «Nộp / trả» chiều ngược 250.000 ở đơn B, người thứ hai duyệt ⇒ được nhận (luật Đ2 chỉ nằm ở lệnh ghi trực tiếp), nợ trở lại 250.000, bước bị chặn.
  const d = await dieuChinhCoDuyet(w, { orderId: b, benNo: BEN, benDuocNo: ct, soTien: 250_000, loaiDong: "SETTLEMENT" });
  assert.equal(d.status, 201, d.text);
  assert.deepEqual([(await phieu(w, b)).conLai, soDu(w, b, ct), (await giao(w, b)).status], [250_000, 0, 409]);
});

test("ADR-0281 tiêu chí 8: đổi bên đặt sau khi bên cũ đã nộp 250.000 ₫ mang dấu, đơn chưa qua bước ⇒ «công ty trả» cho bên cũ 1 ₫ vẫn bị từ chối (tính theo bên ĐÃ NỘP)", async () => {
  const { w, ct } = await setup();
  const id = await donNoKhongGiu(w);
  await nopTheoCongNo(w, id, 250_000);
  // Lệnh thật «Đổi khách» KHÔNG dựng được ca này: ở đơn giảm giá lớn hơn hoa hồng (loại đơn duy nhất sổ ghi công ty nợ sau khi nộp) lệnh trả 409 `discount_exceeds_commission`.
  const doi = await w.call("PUT", `/api/orders/${id}/booker`, { as: SALES, body: { bookerPartyId: `pty-${PT2}`, customerName: "Khách Đổi", customerPhone: "0912345679", customerEmail: "", customerNote: "", expectedUpdatedAt: String(w.q("SELECT updated_at u FROM orders WHERE id = ?", id)[0].u) } });
  assert.deepEqual([doi.status, doi.json.error?.code], [409, "discount_exceeds_commission"]);
  // Nên đổi bên đặt thẳng trên dữ liệu thử (chỉ để dựng ca; luật thuần của ca này ở rules.test.ts).
  w.sqlite.prepare("UPDATE orders SET booker_party_id = ? WHERE id = ?").run(`pty-${PT2}`, id);
  assert.equal(String(w.q("SELECT booker_party_id b FROM orders WHERE id = ?", id)[0].b), `pty-${PT2}`);
  assert.deepEqual(ketQua(await traThang(w, [{ orderId: id, soTien: 1 }])), [409, MA_TRA_NOP_TRUOC, cauTraNopTruoc(maDon(w, id), "250.000 ₫")]);
  assert.equal(soDu(w, id, ct), -250_000);
});

// ---------------------------------------------------------------------------------------------------------------------------------------------------
// ADR-0281 việc B3 (Đ3 mục 1) — Sổ công nợ phía máy chủ: khoản nộp trước tính theo TỪNG ĐƠN rồi cộng lên cho từng đối tác; số dư còn lại vẫn bù giữa các đơn. Tiêu chí 9, 10.
// ---------------------------------------------------------------------------------------------------------------------------------------------------
type HangSo = { partyId: string; dangGiu: number; nopTruoc?: number };
const soTong = async (w: W) => {
  const r = await w.call("GET", "/api/ledger", { as: KT });
  assert.equal(r.status, 200, r.text);
  const hang = (r.json.soDu as HangSo[]).find((x) => x.partyId === BEN);
  return { hang: hang ? [hang.dangGiu, hang.nopTruoc ?? 0] : null, tong: [r.json.tongDangGiu, r.json.tongCongTyNo, r.json.tongNopTruoc] };
};
const soBen = async (w: W) => {
  const r = await w.call("GET", `/api/ledger/ben/${BEN}`, { as: KT });
  assert.equal(r.status, 200, r.text);
  const nhom = (n: { don: { orderId: string; soTien: number }[]; tong: number }) => [n.don.map((d) => [d.orderId, d.soTien]), n.tong];
  return { dangGiu: nhom(r.json.dangGiu), congTyNo: nhom(r.json.congTyNo), nopTruoc: nhom(r.json.nopTruoc), soDu: r.json.soDu, conLai: r.json.conLai, congConLai: r.json.congConLai, congCacDon: r.json.congCacDon, lech: r.json.lech };
};
/** Đơn mà đối tác đang giữ 100.000 ₫ tiền khách (Kế toán ghi khách trả đối tác), không nộp gì. */
async function donDangGiu100(w: W): Promise<string> {
  const id = await donXacNhan(w, [TOUR(1_000_000)]);
  const r = await thu(w, KT, id, mat(100_000, "ben_dat"));
  assert.equal(r.status, 201, r.text);
  return id;
}

test("ADR-0281 tiêu chí 9 (máy chủ): ca (i) chỉ nộp trước; ca (ii) thêm công ty nợ thật; ca (iii) hai đơn — hàng, ba ô tổng, nhóm, dòng cộng đúng từng trường, cờ «lệch» bằng 0; qua bước thì hết", async () => {
  // (i) Tiêu chí 1: «Nộp trước 250.000 ₫», không còn «Công ty nợ».
  {
    const { w } = await setup();
    const id = await donNoKhongGiu(w);
    await nopTheoCongNo(w, id, 250_000);
    assert.deepEqual(await soTong(w), { hang: [0, 250_000], tong: [0, 0, 250_000] });
    assert.deepEqual(await soBen(w), { dangGiu: [[], 0], congTyNo: [[], 0], nopTruoc: [[[id, 250_000]], 250_000], soDu: -250_000, conLai: 0, congConLai: 0, congCacDon: -250_000, lech: 0 });
    // Đơn qua bước ⇒ ô, hàng và nhóm mới không còn đối tác đó (sổ ở đơn về 0).
    assert.equal((await giao(w, id)).status, 200);
    assert.deepEqual(await soTong(w), { hang: null, tong: [0, 0, 0] });
  }
  // (ii) Tiêu chí 4: «Công ty nợ 100.000 ₫ · Nộp trước 250.000 ₫» — phần công ty nợ thật của CÙNG đơn vẫn ở nhóm «Công ty nợ bên này».
  {
    const { w, ct } = await setup();
    const id = await donNoKhongGiu(w);
    await nopTheoCongNo(w, id, 250_000);
    assert.equal((await dieuChinhCoDuyet(w, { orderId: id, benNo: ct, benDuocNo: BEN, soTien: 100_000, loaiDong: "REFUND" })).status, 201);
    assert.deepEqual(await soTong(w), { hang: [-100_000, 250_000], tong: [0, 100_000, 250_000] });
    assert.deepEqual(await soBen(w), { dangGiu: [[], 0], congTyNo: [[[id, 100_000]], 100_000], nopTruoc: [[[id, 250_000]], 250_000], soDu: -350_000, conLai: -100_000, congConLai: -100_000, congCacDon: -350_000, lech: 0 });
  }
  // (iii) Ví dụ hai đơn của Đ3 mục 1: giữ 100.000 ₫ ở đơn B, nộp trước 250.000 ₫ ở đơn A ⇒ «Đang giữ 100.000 ₫ · Nộp trước 250.000 ₫»; ô «Công ty đang nợ» không cộng gì.
  {
    const { w } = await setup();
    const a = await donNoKhongGiu(w);
    await nopTheoCongNo(w, a, 250_000);
    const b = await donDangGiu100(w);
    assert.deepEqual(await soTong(w), { hang: [100_000, 250_000], tong: [100_000, 0, 250_000] });
    assert.deepEqual(await soBen(w), { dangGiu: [[[b, 100_000]], 100_000], congTyNo: [[], 0], nopTruoc: [[[a, 250_000]], 250_000], soDu: -150_000, conLai: 100_000, congConLai: 100_000, congCacDon: -150_000, lech: 0 });
  }
});

test("ADR-0281 tiêu chí 9 (máy chủ): đối tác giữ đúng bằng số đã nộp trước ở đơn khác (số dư sổ bằng 0) vẫn có hàng ở danh sách", async () => {
  const { w } = await setup();
  const a = await donNoKhongGiu(w);
  await nopTheoCongNo(w, a, 250_000);
  const b = await donXacNhan(w, [TOUR(1_000_000)]);
  assert.equal((await thu(w, KT, b, mat(250_000, "ben_dat"))).status, 201);
  assert.deepEqual(await soTong(w), { hang: [250_000, 250_000], tong: [250_000, 0, 250_000] });
  assert.equal((await soBen(w)).lech, 0);
});

test("ADR-0281 tiêu chí 10 (đối chiếu): trên cùng dữ liệu gồm các ca của tiêu chí 1, 3, 4, 5 và ví dụ hai đơn, khoản nộp trước của đối tác do Sổ công nợ tính ra bằng đúng số hàm của Đ1 tính trên từng đơn", async () => {
  const { nopTruocChoChot } = await import("./modules/billing/rules.ts");
  const { w, ct } = await setup();
  const c1 = await donNoKhongGiu(w); // tiêu chí 1: 250.000
  await nopTheoCongNo(w, c1, 250_000);
  const c3 = await donNoKhongGiu(w); // tiêu chí 3: đã huỷ ⇒ 0
  await nopTheoCongNo(w, c3, 250_000);
  assert.equal((await w.call("POST", `/api/orders/${c3}/status`, { as: SUPER, body: { status: "cancelled", lyDo: "KHACH_DOI_Y" } })).status, 200);
  const c4 = await donNoKhongGiu(w); // tiêu chí 4: 250.000 (cùng 100.000 công ty nợ thật)
  await nopTheoCongNo(w, c4, 250_000);
  assert.equal((await dieuChinhCoDuyet(w, { orderId: c4, benNo: ct, benDuocNo: BEN, soTien: 100_000, loaiDong: "REFUND" })).status, 201);
  const c5 = await donNoGiuMotPhan(w, ct); // tiêu chí 5: 150.000
  await nopTheoCongNo(w, c5, 250_000);
  const cB = await donDangGiu100(w); // đơn B của ví dụ hai đơn: không dòng mang dấu ⇒ 0
  // Nguồn thứ hai: đọc thẳng dòng sổ và trạng thái từng đơn, tính bằng hàm của Đ1.
  let theoHam = 0;
  const tungDon: number[] = [];
  for (const id of [c1, c3, c4, c5, cB]) {
    const lines = (w.q("SELECT debtor_party_id d, creditor_party_id c, amount a, agent_debt_basis b FROM bil_debt_line WHERE order_id = ?", id) as { d: string; c: string; a: number; b: number }[])
      .map((l) => ({ debtorPartyId: l.d, creditorPartyId: l.c, amount: Number(l.a), agentDebtBasis: Number(l.b) === 1 }));
    const tt = w.q("SELECT status s, delivered_at g FROM orders WHERE id = ?", id)[0] as { s: string; g: string | null };
    const so = nopTruocChoChot({ lines, ben: BEN, congTyId: ct, daHuy: tt.s === "cancelled", daQuaBuoc: tt.g !== null });
    tungDon.push(so);
    theoHam += so;
  }
  assert.deepEqual(tungDon, [250_000, 0, 250_000, 150_000, 0]);
  const so = await soTong(w);
  assert.deepEqual([so.hang?.[1], so.tong[2]], [theoHam, theoHam], "ô «Đối tác nộp trước» và hàng của đối tác bằng đúng tổng hàm Đ1 trên từng đơn (650.000 ₫)");
  const ben = await soBen(w);
  assert.deepEqual([ben.nopTruoc[1], ben.lech], [theoHam, 0], "nhóm «Đối tác nộp trước» ở chi tiết cộng ra cùng số; không lệch");
  // Số dư còn lại của hàng: sổ = −250.000 (c1) −250.000 (c3 huỷ: nợ thật) −350.000 (c4) −150.000 (c5) +100.000 (cB) = −900.000; bỏ 650.000 nộp trước ⇒ công ty nợ thật 250.000.
  assert.deepEqual([so.hang?.[0], so.tong], [-250_000, [0, 250_000, 650_000]]);
});
