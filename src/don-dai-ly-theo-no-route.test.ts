// ADR-0279 Đ1 (chủ duyệt 21/12/2026) — đơn đại lý qua «Đối tác đã trả đủ» theo Công nợ còn lại; máy tự ghi phần chênh «khách đã trả đại lý» trong CÙNG lô. Qua ỨNG DỤNG THẬT
// (khung thử xac-nhan-khung, SQLite tạm đủ migration). Đơn ví dụ của ADR: ZA1 4 người lớn × 500.000 = 2.000.000 (giá lẻ), hoa hồng 75.000/khách = 300.000 ⇒ giá đại lý 1.700.000.
// Tên người, SĐT là GIẢ.
import { test } from "node:test";
// `coQr: false` ở các dòng so `noDoiTac` (ADR-0295 Đ-D1, G4): khung thử của tệp này chưa cài tài khoản nhận tiền của công ty nên phiếu không có mã QR; ca có mã: src/ten-nut-phieu-theo-qr.test.ts.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { A, ACC, ADM, H, INTERN, LAI, PARTNER, SUP, inDays, leg, setup, svc } from "../tests/audit/xac-nhan-khung.mjs";
import { cauDoiTacConNo } from "./shared/cong-no-dai-ly.ts";

const BEN = `pty-${PARTNER}`;
const BON_KHACH = { pax: { adult: 4, child: 0, senior: 0, infant: 0 } };
type W = ReturnType<typeof setup>;

async function dung(moiKhach = 75_000): Promise<W> {
  const w = setup();
  const m = await w.call("POST", "/api/pricing/hoa-hong", { as: ACC, body: { doiTuong: { loai: "VAI", code: "TRAVEL_AGENCY" }, phamVi: "ALL", kieu: "PER_PAX", moiKhach, tuNgay: "2026-01-01" } });
  assert.equal(m.status, 201, m.text);
  return w;
}
/** Đơn do tài khoản Đối tác lập, Gửi đơn nhánh B (xác nhận ngay). `them` ghi đè thân lập đơn (giảm giá, Trả sau…). */
async function donDaiLy(w: W, them: Record<string, unknown> = {}, dichVu: unknown[] = [svc("ZA1", inDays(3), [], BON_KHACH)]): Promise<string> {
  const r = await w.call("POST", "/api/orders", { as: PARTNER, body: { customerName: "Khách Thử", customerPhone: "0912345678", services: dichVu, paymentTerm: "PREPAID", ...them } });
  assert.equal(r.status, 201, r.text);
  const id = r.json.order.id as string;
  const g = await w.call("POST", `/api/orders/${id}/gui-don`, { as: PARTNER, body: {} });
  assert.equal(g.status, 200, g.text);
  assert.equal(w.q("SELECT status FROM orders WHERE id = ?", id)[0].status, "confirmed");
  return id;
}
const toiThu = (w: W, id: string, soTien: number) => w.call("POST", `/api/orders/${id}/payments`, { as: PARTNER, body: { soTien, hinhThuc: "CASH", nguoiThu: "toi" } });
const congTyThu = (w: W, id: string, soTien: number) => w.call("POST", `/api/orders/${id}/payments`, { as: ACC, body: { soTien, hinhThuc: "CASH", nguoiThu: "cong_ty" } });
const nop = (w: W, id: string, soTien: number) => w.call("POST", "/api/ledger/settlements", { as: ACC, body: { chieu: "nop", partyId: BEN, phanBo: [{ orderId: id, soTien }] } });
/** Đại lý giữ hộ rồi nộp đủ `soTien` (Kế toán đã ghi nhận) — cách nói của tiêu chí 1, 2. */
async function giuRoiNop(w: W, id: string, soTien: number): Promise<void> {
  assert.equal((await toiThu(w, id, soTien)).status, 201);
  const n = await nop(w, id, soTien);
  assert.equal(n.status, 201, n.text);
}
const toiNgayDi = (w: W, id: string) => w.sqlite.prepare("UPDATE order_service SET depart_date = ? WHERE order_id = ?").run(inDays(0), id); // «Đối tác đã trả đủ» chỉ từ ngày đi
const tien = async (w: W, id: string, as = SUP) => {
  const r = await w.call("GET", `/api/orders/${id}/payments`, { as });
  assert.equal(r.status, 200, r.text);
  return r.json;
};
const bam = (w: W, id: string, body: Record<string, unknown>, as = SUP) => w.call("POST", `/api/orders/${id}/delivered`, { as, body });
const congTy = (w: W): string => String(w.q("SELECT party_id FROM v_pty_owner_company LIMIT 1")[0].party_id);
/** Số dư của đại lý ở đơn trên sổ: dương = đại lý nợ Tour Đảo, âm = Tour Đảo nợ đại lý. */
const soDu = (w: W, id: string): number => {
  const ct = congTy(w);
  let so = 0;
  for (const l of w.q("SELECT debtor_party_id d, creditor_party_id c, amount a FROM bil_debt_line WHERE order_id = ?", id) as { d: string; c: string; a: number }[]) {
    if (l.d === BEN && l.c === ct) so += l.a;
    else if (l.d === ct && l.c === BEN) so -= l.a;
  }
  return so;
};
const khoanThu = (w: W, id: string) =>
  (w.q("SELECT id, amount, collector_role_code AS vai, collector_party_id AS ai, method_code AS ht, stage_code AS gd, created_by AS ghi FROM bil_payment_receipt WHERE order_id = ? AND reverses_id IS NULL ORDER BY rowid", id) as
    { id: string; amount: number; vai: string; ai: string; ht: string; gd: string; ghi: string }[]);
const dauCho = (w: W, id: string): number => Number(w.q("SELECT count(*) n FROM bil_receipt_recon c JOIN bil_payment_receipt r ON r.id = c.receipt_id WHERE r.order_id = ?", id)[0].n);
const nhatKy = (w: W, id: string): string[] => (w.q("SELECT action FROM audit_log WHERE order_id = ? ORDER BY rowid", id) as { action: string }[]).map((x) => x.action);
const daGiao = (w: W, id: string): boolean => w.q("SELECT delivered_at d FROM orders WHERE id = ?", id)[0].d !== null;

test("tiêu chí 1: 2.000.000 / hoa hồng 300.000, đại lý giữ hộ rồi nộp đủ 1.700.000 ⇒ không còn lý do chặn; bấm ⇒ đã thu 2.000.000, đúng MỘT khoản thu mới 300.000 người thu là bên đặt, không dấu chờ; số dư đại lý 0; nhật ký đủ hai dòng", async () => {
  const w = await dung();
  const id = await donDaiLy(w);
  await giuRoiNop(w, id, 1_700_000);
  toiNgayDi(w, id);
  const t = await tien(w, id);
  assert.deepEqual([t.conLai, t.lyDoChuaGiao, t.coTheGiao, t.mayGhiKhachDaTra], [300_000, null, true, 300_000], "bán lẻ còn thiếu 300.000 nhưng không còn lý do chặn; X = 300.000");
  const truoc = nhatKy(w, id).length;
  const g = await bam(w, id, { khachDaTraDoiTac: 300_000 });
  assert.equal(g.status, 200, g.text);
  const thu = khoanThu(w, id);
  assert.deepEqual(thu.map((r) => [r.amount, r.vai, r.ai]), [[1_700_000, "BOOKER", BEN], [300_000, "BOOKER", BEN]]);
  assert.deepEqual([thu[1]!.ht, thu[1]!.gd, thu[1]!.ghi], ["OTHER", "AT_DELIVERY", SUP], "hình thức «Khác», ghi ở bước này, người ghi là người bấm");
  assert.equal(dauCho(w, id), 0, "khoản máy ghi không mang dấu chờ");
  assert.equal(soDu(w, id), 0, "giữ hộ 300.000 cấn đúng hoa hồng 300.000");
  assert.deepEqual(nhatKy(w, id).slice(truoc).sort(), ["order_delivered", "payment_recorded"]);
  const sau = await tien(w, id);
  assert.deepEqual([sau.daThu, sau.conLai, sau.mayGhiKhachDaTra], [2_000_000, 0, 0]);
  assert.ok(sau.deliveredAt);
});

test("tiêu chí 1 (cách văn phòng đang ghi trên bản chạy thật): Kế toán ghi «Công ty thu» đúng giá đại lý 1.700.000 ⇒ bấm được; cả đơn Trả sau (chủ chọn 1a)", async () => {
  const w = await dung();
  for (const them of [{}, { paymentTerm: "CREDIT" }]) {
    if (them.paymentTerm) assert.equal((await w.call("POST", "/api/tra-sau/han-muc", { as: SUP, body: { partyId: BEN, hanMuc: 10_000_000, gioTra: 168, gioAnHan: 12, lyDo: "thử" } })).status, 201);
    const id = await donDaiLy(w, them);
    assert.equal((await congTyThu(w, id, 1_700_000)).status, 201);
    toiNgayDi(w, id);
    const t = await tien(w, id);
    assert.deepEqual([t.lyDoChuaGiao, t.coTheGiao, t.mayGhiKhachDaTra], [null, true, 300_000]);
    assert.equal((await bam(w, id, { khachDaTraDoiTac: 300_000 })).status, 200);
    assert.equal(soDu(w, id), 0);
    assert.equal((await tien(w, id)).daThu, 2_000_000);
  }
});

test("tiêu chí 2: đại lý mới giữ hộ rồi nộp 1.000.000 ⇒ Công nợ còn lại 700.000 ⇒ 409, câu chứa 700.000 ₫, không ghi dòng nào", async () => {
  const w = await dung();
  const id = await donDaiLy(w);
  await giuRoiNop(w, id, 1_000_000);
  toiNgayDi(w, id);
  const t = await tien(w, id);
  assert.equal(t.lyDoChuaGiao.cau, cauDoiTacConNo("700.000 ₫"));
  assert.deepEqual([t.lyDoChuaGiao.ma, t.coTheGiao, t.mayGhiKhachDaTra], ["underpaid", false, 0]);
  const truoc = { thu: khoanThu(w, id).length, dong: w.q("SELECT count(*) n FROM bil_debt_line WHERE order_id = ?", id)[0].n, nk: nhatKy(w, id).length };
  for (const body of [{}, { khachDaTraDoiTac: 1_000_000 }, { khachDaTraDoiTac: 0 }]) {
    const g = await bam(w, id, body);
    assert.equal(g.status, 409, g.text);
    assert.match(g.json.error.message, /700\.000 ₫/);
    assert.equal(g.json.error.message, cauDoiTacConNo("700.000 ₫"));
  }
  assert.deepEqual({ thu: khoanThu(w, id).length, dong: w.q("SELECT count(*) n FROM bil_debt_line WHERE order_id = ?", id)[0].n, nk: nhatKy(w, id).length }, truoc, "không ghi dòng nào");
  assert.equal(daGiao(w, id), false);
});

test("tiêu chí 3: đơn có giảm giá — thành tiền 1.300.000, giảm 50.000, hoa hồng 605.000, giá đại lý 695.000 đã nộp ⇒ máy ghi 555.000; số dư đại lý ở đơn 0", async () => {
  // Đúng số của ADR: ZA1 2 khách × 500.000 (hoa hồng 250.000/khách) + ZB1 1 khách × 300.000 (hoa hồng 105.000/khách) ⇒ thành tiền 1.300.000, hoa hồng 605.000.
  const w = setup();
  for (const [catalogCode, moiKhach] of [["ZA1", 250_000], ["ZB1", 105_000]] as const) {
    const m = await w.call("POST", "/api/pricing/hoa-hong", { as: ACC, body: { doiTuong: { loai: "VAI", code: "TRAVEL_AGENCY" }, phamVi: "SERVICE", catalogCode, kieu: "PER_PAX", moiKhach, tuNgay: "2026-01-01" } });
    assert.equal(m.status, 201, m.text);
  }
  const id = await donDaiLy(w, { discount: 50_000 }, [svc("ZA1", inDays(3)), svc("ZB1", inDays(3), [], { pax: { adult: 1, child: 0, senior: 0, infant: 0 } })]);
  const p = (await w.call("GET", `/api/orders/${id}/cong-no-dai-ly`, { as: ACC })).json.phieu;
  assert.equal(p.tong, 695_000, "giá đại lý = 1.300.000 − 605.000 (giảm giá không đổi nợ)");
  assert.equal((await tien(w, id)).phaiThu, 1_250_000, "phải thu bán lẻ = 1.300.000 − 50.000");
  await giuRoiNop(w, id, 695_000);
  toiNgayDi(w, id);
  const t = await tien(w, id);
  assert.deepEqual([t.lyDoChuaGiao, t.mayGhiKhachDaTra], [null, 555_000]);
  assert.equal((await bam(w, id, { khachDaTraDoiTac: 555_000 })).status, 200);
  assert.equal(khoanThu(w, id).at(-1)!.amount, 555_000);
  assert.equal(soDu(w, id), 0, "giữ hộ 555.000 + giảm giá bên đặt chịu 50.000 = hoa hồng 605.000");
});

test("tiêu chí 4: Công nợ còn lại −10.000 ⇒ bấm được; sau bước, sổ ghi Tour Đảo nợ đại lý 10.000", async () => {
  const w = await dung();
  const id = await donDaiLy(w);
  assert.equal((await congTyThu(w, id, 1_710_000)).status, 201);
  toiNgayDi(w, id);
  const p = (await w.call("GET", `/api/orders/${id}/cong-no-dai-ly`, { as: ACC })).json.phieu;
  assert.equal(p.conLai, -10_000);
  const t = await tien(w, id);
  assert.deepEqual([t.lyDoChuaGiao, t.mayGhiKhachDaTra], [null, 290_000]);
  assert.equal((await bam(w, id, { khachDaTraDoiTac: 290_000 })).status, 200);
  assert.equal(soDu(w, id), -10_000, "Tour Đảo nợ đại lý 10.000 — bằng đúng Công nợ còn lại lúc ghi");
});

test("tiêu chí 5: đơn không phải đơn đại lý ⇒ như hôm nay (còn thiếu thì 409 câu cũ, không khoản máy ghi); người dùng tự gửi khoản «khách trả đại lý» kèm bước ⇒ vẫn bị từ chối", async () => {
  // «Đơn khách lẻ kiểu cũ» (không bên đặt, bản chụp «không người hưởng») — loại đơn duy nhất còn không phải đơn đại lý từ 7/12/2026.
  const w = setup();
  const le = await w.donKhachLeCu({ as: A, keToan: ACC, body: { customerName: "Khách Thử", customerPhone: "0912345678", services: [svc("ZA1", inDays(0), [], BON_KHACH)] } }) as string;
  assert.equal((await w.call("POST", `/api/orders/${le}/payments`, { as: ACC, body: { soTien: 1_700_000, hinhThuc: "CASH", nguoiThu: "cong_ty" } })).status, 201);
  const t = await tien(w, le);
  assert.deepEqual([t.lyDoChuaGiao.cau, t.mayGhiKhachDaTra], ["Còn thiếu 300.000 ₫ — ghi thêm khoản thu hoặc sửa đơn trước.", 0]);
  const g = await bam(w, le, { khachDaTraDoiTac: 300_000 });
  assert.equal(g.status, 409, g.text);
  assert.equal(g.json.error.message, "Còn thiếu 300.000 ₫ — ghi thêm khoản thu hoặc sửa đơn trước.");
  assert.equal(khoanThu(w, le).length, 1);

  // Đơn đại lý: khoản «khách trả đại lý» do NGƯỜI DÙNG gửi kèm bước này vẫn bị cấm như cũ (nhánh mới chỉ cho khoản máy ghi).
  const w2 = await dung();
  const id = await donDaiLy(w2);
  assert.equal((await congTyThu(w2, id, 1_700_000)).status, 201);
  toiNgayDi(w2, id);
  const k = await bam(w2, id, { lanThu: { soTien: 300_000, hinhThuc: "OTHER", nguoiThu: "ben_dat" } });
  assert.equal(k.status, 400, k.text);
  assert.match(k.json.error.message, /Ghi khoản khách trả cho đại lý \/ tại quầy trước/);
  // ĐỔI CÓ CHỦ ĐÍCH 22/12/2026 (ADR-0280 Đ1 mục 4 bỏ câu cuối của ADR-0279 Đ1 mục 4): lệnh kèm khoản thu của người bấm KHÔNG còn đi luật bán lẻ ở đơn đi luật công nợ — bị từ chối
  // thẳng, không ghi gì. Bài cũ khẳng định câu bán lẻ «Còn thiếu 200.000 ₫…»; nay đơn đã hết nợ nên nhận câu «tải lại» (câu tạm dùng chữ sẵn có — sổ điều phối ADR-0280, câu hỏi 1).
  const cu = await bam(w2, id, { lanThu: { soTien: 100_000, hinhThuc: "CASH", nguoiThu: "cong_ty" }, khachDaTraDoiTac: 300_000 });
  assert.equal(cu.status, 409, cu.text);
  assert.deepEqual([cu.json.error.code, cu.json.error.message], ["stale", "Số tiền đã thu vừa thay đổi — tải lại màn hình rồi thử lại."]);
  assert.equal(khoanThu(w2, id).length, 1, "không ghi gì");
  assert.equal(daGiao(w2, id), false);
});

test("tiêu chí 7: người bấm là Quản trị, hoặc Hướng dẫn viên đang phụ trách ⇒ khoản máy ghi vẫn sinh giữ hộ ngay trên bên đặt, không dấu chờ (Đ1 mục 5)", async () => {
  const w = await dung();
  for (const nguoi of [ADM, H]) {
    const id = await donDaiLy(w);
    assert.equal((await congTyThu(w, id, 1_700_000)).status, 201);
    toiNgayDi(w, id);
    if (nguoi === H) {
      const gan = await w.call("PUT", `/api/orders/${id}/handler`, { as: ADM, body: { staffId: H } });
      assert.equal(gan.status, 200, gan.text);
    }
    const g = await bam(w, id, { khachDaTraDoiTac: 300_000 }, nguoi);
    assert.equal(g.status, 200, g.text);
    const moi = khoanThu(w, id).at(-1)!;
    assert.deepEqual([moi.amount, moi.vai, moi.ai, moi.ghi], [300_000, "BOOKER", BEN, nguoi]);
    const giuHo = w.q("SELECT debtor_party_id d, amount a, kind_code k FROM bil_debt_line WHERE receipt_id = ?", moi.id) as { d: string; a: number; k: string }[];
    assert.deepEqual(giuHo.map((l) => [l.d, l.a, l.k]), [[BEN, 300_000, "HELD"]], "giữ hộ ngay trên bên đặt dù người bấm không phải Kế toán");
    assert.equal(dauCho(w, id), 0);
    assert.equal(soDu(w, id), 0);
  }
});

test("tiêu chí 8: trình duyệt gửi số X cũ (hoặc không gửi) ⇒ 409 «tải lại», không ghi gì", async () => {
  const w = await dung();
  const id = await donDaiLy(w);
  assert.equal((await congTyThu(w, id, 1_700_000)).status, 201);
  toiNgayDi(w, id);
  for (const body of [{ khachDaTraDoiTac: 250_000 }, {}, { khachDaTraDoiTac: 0 }, { khachDaTraDoiTac: "300000" }]) {
    const g = await bam(w, id, body);
    assert.equal(g.status, 409, g.text);
    assert.equal(g.json.error.code, "stale");
    assert.match(g.json.error.message, /tải lại/);
  }
  assert.equal(khoanThu(w, id).length, 1);
  assert.equal(daGiao(w, id), false);
  // Đơn không còn phần chênh (đại lý tự ghi đủ bán lẻ) mà trình duyệt vẫn gửi X cũ 300.000 ⇒ cũng 409 tải lại; gửi đúng 0 thì qua, máy không ghi khoản nào.
  assert.equal((await toiThu(w, id, 300_000)).status, 201);
  const cu = await bam(w, id, { khachDaTraDoiTac: 300_000 });
  assert.deepEqual([cu.status, cu.json.error.code], [409, "stale"]);
  assert.equal((await bam(w, id, { khachDaTraDoiTac: 0 })).status, 200);
  assert.equal(khoanThu(w, id).length, 2, "không có phần chênh ⇒ máy không ghi khoản nào");
  assert.equal(soDu(w, id), 0, "giữ hộ 300.000 đại lý tự ghi cấn đúng hoa hồng");
});

test("Đ1 mục 8: Công nợ còn lại đọc lại trong lệnh bấm, SÁT trước lô — trang vừa tải thấy bấm được, đơn thêm khách trước khi bấm ⇒ chặn bằng câu công nợ mới, không ghi gì", async () => {
  const w = await dung();
  const id = await donDaiLy(w);
  await giuRoiNop(w, id, 1_700_000);
  toiNgayDi(w, id);
  const t = await tien(w, id);
  assert.deepEqual([t.coTheGiao, t.mayGhiKhachDaTra], [true, 300_000]);
  // Giữa lần tải trang và lần bấm: Kế toán sửa số khách 4 → 5 ⇒ giá đại lý thêm 500.000 − 75.000 = 425.000.
  const dv = w.q("SELECT id FROM order_service WHERE order_id = ?", id)[0].id as string;
  const sua = await w.call("POST", `/api/orders/${id}/money-edit`, { as: ACC, body: { lyDo: "THEM_NGUOI", services: [{ id: dv, pax: { adult: 5, child: 0, senior: 0, infant: 0 } }] } });
  assert.equal(sua.status, 200, sua.text);
  const g = await bam(w, id, { khachDaTraDoiTac: 300_000 });
  assert.equal(g.status, 409, g.text);
  assert.equal(g.json.error.message, cauDoiTacConNo("425.000 ₫"));
  assert.equal(khoanThu(w, id).length, 1, "không ghi gì");
  assert.equal(daGiao(w, id), false);
  // Thứ tự đọc trong `daGiao` (điều kiện chỉ canh ở mã): phiếu công nợ đọc SAU khoản thu, dấu đối chiếu, dấu công tắc; TRƯỚC lô.
  const sv = readFileSync(new URL("./modules/billing/service.ts", import.meta.url), "utf8");
  const than = sv.slice(sv.indexOf("export async function daGiao("), sv.indexOf("export async function hoanThanh("));
  const viTri = (chu: string) => { const i = than.indexOf(chu); assert.ok(i >= 0, `daGiao có «${chu}»`); return i; };
  const phieu = viTri("await input.phieuDaiLy()");
  for (const truoc of ["await receiptsOfOrder(", "await reconOfOrder(", "await kenhThuCuaDon(", "await docLanThu("]) assert.ok(viTri(truoc) < phieu, `«${truoc}» đọc trước phiếu công nợ`);
  assert.ok(phieu < viTri("await db.batch(stmts)"), "phiếu công nợ đọc trước lô");
  assert.equal(than.slice(phieu, viTri("await db.batch(stmts)")).match(/await (?!db\.batch)/g)?.length ?? 0, 1, "giữa lần đọc phiếu và lô không còn lần đọc nào khác");
});

// ĐỔI CÓ CHỦ ĐÍCH 22/12/2026 — ADR-0280 Đ1 mục 3 (chủ duyệt «Duyệt 0280»; lời chủ 22/12: «hệ thống chỉ theo dõi công nợ giữa đại lý và công ty Tour đảo, không theo dõi công nợ giữa
// khách lẻ và đại lý»). Bài cũ «CHỜ CHỦ QUYẾT» ghim luật tạm của bản 3.115: sổ bán lẻ đủ thì bấm được dù đối tác còn nợ 1.500.000. Nay bị chặn; nộp đủ mới qua.
test("ADR-0280 Đ1 mục 3: bán lẻ đã ghi đủ (đại lý tự ghi «Tôi thu» 2.000.000) mà đại lý CHƯA nộp đủ cho Tour Đảo ⇒ CHẶN bằng câu công nợ, không ghi gì; nộp đủ rồi thì bấm được, máy không phải ghi thêm, số dư đại lý 0", async () => {
  const w = await dung();
  const id = await donDaiLy(w);
  assert.equal((await toiThu(w, id, 2_000_000)).status, 201);
  assert.equal((await nop(w, id, 200_000)).status, 201);
  toiNgayDi(w, id);
  const t = await tien(w, id);
  assert.deepEqual([t.conLai, t.coTheGiao, t.mayGhiKhachDaTra], [0, false, 0], "sổ bán lẻ đã đủ nhưng bước chưa mở");
  assert.deepEqual([t.lyDoChuaGiao?.ma, t.lyDoChuaGiao?.cau], ["underpaid", cauDoiTacConNo("1.500.000 ₫")], "giá đại lý 1.700.000 − đã nộp 200.000");
  const g = await bam(w, id, {});
  assert.equal(g.status, 409, g.text);
  assert.match(g.text, /1\.500\.000/);
  assert.equal(daGiao(w, id), false);
  assert.equal(khoanThu(w, id).length, 1, "không ghi khoản nào");
  // Đại lý nộp nốt 1.500.000 ⇒ Công nợ còn lại 0 ⇒ qua; bán lẻ đã đủ nên máy không ghi thêm.
  assert.equal((await nop(w, id, 1_500_000)).status, 201);
  const t2 = await tien(w, id);
  assert.deepEqual([t2.lyDoChuaGiao, t2.coTheGiao, t2.mayGhiKhachDaTra], [null, true, 0]);
  const g2 = await bam(w, id, { khachDaTraDoiTac: 0 });
  assert.equal(g2.status, 200, g2.text);
  assert.equal(khoanThu(w, id).length, 1, "máy không ghi khoản nào");
  assert.equal(soDu(w, id), 0, "giữ hộ 2.000.000 − đã nộp 1.700.000 − hoa hồng 300.000");
});

test("ca cọc trả sau còn ở tay đại lý: đơn Trả sau, công nợ ≤ 0 nhưng còn tiền khách đặt cọc cho đối tác chưa nộp ⇒ vẫn giữ bằng câu cọc (luật 12/11 không đổi)", async () => {
  const w = await dung();
  assert.equal((await w.call("POST", "/api/tra-sau/han-muc", { as: SUP, body: { partyId: BEN, hanMuc: 10_000_000, gioTra: 168, gioAnHan: 12, lyDo: "thử" } })).status, 201);
  const id = await donDaiLy(w, { paymentTerm: "CREDIT", declaredDeposit: 200_000 });
  // Công ty đã nhận dư so với giá đại lý, nhưng cọc 200.000 vẫn ở tay đại lý.
  assert.equal((await congTyThu(w, id, 1_700_000)).status, 201);
  toiNgayDi(w, id);
  const t = await tien(w, id);
  assert.equal(t.lyDoChuaGiao?.ma, "deposit_held", JSON.stringify(t.lyDoChuaGiao));
  assert.match(t.lyDoChuaGiao.cau, /200\.000 ₫ tiền khách đặt cọc cho đối tác chưa nộp về Công ty/);
  const g = await bam(w, id, { khachDaTraDoiTac: t.mayGhiKhachDaTra });
  assert.equal(g.status, 409, g.text);
  assert.equal(daGiao(w, id), false);
});

test("ca có phí đưa đón trong công nợ: giá đại lý + phí đã nộp đủ ⇒ bấm được, máy ghi đúng phần chênh, số dư đại lý ở đơn bằng Công nợ còn lại lúc ghi", async () => {
  const w = await dung();
  // Phí đưa đón áp từ hôm nay; đơn văn phòng lập cho đối tác mang mức 20.000 đ/khách trong thân (ADR-0214).
  const tuLuc = (await w.call("GET", "/api/pricing/phi-don", { as: ADM })).json.batDauAp.tuLuc;
  assert.equal((await w.call("POST", "/api/pricing/phi-don/bat-dau-ap", { as: ADM, body: { ngay: inDays(0), tuLucDaDoc: tuLuc } })).status, 200);
  const r = await w.call("POST", "/api/orders", { as: A, body: { customerName: "Khách Thử", customerPhone: "0912345678", bookerPartyId: BEN,
    services: [svc("ZA1", inDays(3), [{ ...leg(inDays(3), "06:30"), doiPhi: { donGia: 20_000, lyDo: "Văn phòng chọn thử" } }], BON_KHACH)] } });
  assert.equal(r.status, 201, r.text);
  const id = r.json.order.id as string;
  assert.equal((await w.call("POST", `/api/orders/${id}/status`, { as: A, body: { status: "confirmed" } })).status, 200);
  const p = (await w.call("GET", `/api/orders/${id}/cong-no-dai-ly`, { as: ACC })).json.phieu;
  assert.equal(p.tong, 1_700_000 + 80_000, `công nợ gồm phí đưa đón 20.000 × 4: ${JSON.stringify(p.phiDong)}`);
  assert.equal((await congTyThu(w, id, p.tong)).status, 201);
  toiNgayDi(w, id);
  const t = await tien(w, id);
  assert.equal(t.lyDoChuaGiao, null, JSON.stringify(t.lyDoChuaGiao));
  assert.equal(t.mayGhiKhachDaTra, t.conLai);
  assert.ok(t.mayGhiKhachDaTra > 0);
  const g = await bam(w, id, { khachDaTraDoiTac: t.mayGhiKhachDaTra });
  assert.equal(g.status, 200, g.text);
  const sau = (await w.call("GET", `/api/orders/${id}/cong-no-dai-ly`, { as: ACC })).json.phieu;
  assert.equal(sau.conLai, 0, "Công nợ còn lại không đổi khi qua bước");
  // Số dư trên sổ của đại lý ở đơn (mọi loại dòng, kể cả dòng phí) sau bước = Công nợ còn lại lúc ghi (0).
  assert.equal(soDu(w, id), 0, "số dư của đại lý ở đơn sau bước = Công nợ còn lại lúc ghi");
});

test("tiêu chí 9: công tắc ADR-0178 đang Tắt — đơn văn phòng lập giùm đại lý vẫn bấm được; đơn do chính đại lý lập lúc công tắc Tắt (mang dấu Tắt) cũng bấm được", async () => {
  const w = await dung();
  const tat = await w.call("POST", "/api/kenh-thu-doi-tac", { as: SUP, body: { congTyThu: false } });
  assert.ok(tat.status === 200 || tat.status === 201, tat.text);
  // (a) văn phòng lập giùm đại lý lúc công tắc Tắt.
  const r = await w.call("POST", "/api/orders", { as: A, body: { customerName: "Khách Thử", customerPhone: "0912345678", services: [svc("ZA1", inDays(0), [], BON_KHACH)], bookerPartyId: BEN } });
  assert.equal(r.status, 201, r.text);
  const vp = r.json.order.id as string;
  assert.equal((await w.xacNhanDon(vp, A)).status, 200);
  assert.equal((await congTyThu(w, vp, 1_700_000)).status, 201);
  const t = await tien(w, vp);
  assert.deepEqual([t.lyDoChuaGiao, t.mayGhiKhachDaTra], [null, 300_000]);
  assert.equal((await bam(w, vp, { khachDaTraDoiTac: 300_000 })).status, 200);
  assert.equal(soDu(w, vp), 0);
  // (b) đại lý tự lập lúc công tắc Tắt ⇒ đơn mang dấu Tắt; người lập chính là bên đặt.
  const id = await donDaiLy(w);
  assert.equal(w.q("SELECT company_collects_snapshot d FROM orders WHERE id = ?", id)[0].d, 0, "đơn mang dấu Tắt");
  await giuRoiNop(w, id, 1_700_000);
  toiNgayDi(w, id);
  const g = await bam(w, id, { khachDaTraDoiTac: 300_000 });
  assert.equal(g.status, 200, g.text);
  assert.equal(soDu(w, id), 0);
});

test("tiêu chí 6 (ADR-0279 Đ2): Kế toán bấm được «Xác nhận đối tác đã trả đủ» rồi bấm tiếp «Hoàn thành»; Bán hàng, Thực tập, Đối tác nhận 403; cờ `quyenGiao` theo đúng ô quyền", async () => {
  const w = await dung();
  const id = await donDaiLy(w);
  assert.equal((await congTyThu(w, id, 1_700_000)).status, 201);
  toiNgayDi(w, id);
  for (const [ten, ai] of [["Bán hàng", A], ["Đối tác", PARTNER]] as const) {
    const g = await bam(w, id, { khachDaTraDoiTac: 300_000 }, ai);
    assert.equal(g.status, 403, `${ten}: ${g.text}`);
    assert.equal((await tien(w, id, ai)).quyenGiao, false, ten);
  }
  // Thực tập: đơn của chính mình (xem được tiền) vẫn không bấm được.
  const tt = await w.call("POST", "/api/orders", { as: INTERN, body: { customerName: "Khách Thử", customerPhone: "0912345678", bookerPartyId: BEN, services: [svc("ZA1", inDays(0), [], BON_KHACH)] } });
  assert.equal(tt.status, 201, tt.text);
  assert.equal((await bam(w, tt.json.order.id, {}, INTERN)).status, 403);
  assert.equal(daGiao(w, id), false);
  const t = await tien(w, id, ACC);
  assert.deepEqual([t.quyenGiao, t.coTheGiao, t.mayGhiKhachDaTra], [true, true, 300_000]);
  const g = await bam(w, id, { khachDaTraDoiTac: 300_000 }, ACC);
  assert.equal(g.status, 200, g.text);
  assert.deepEqual([khoanThu(w, id).at(-1)!.amount, khoanThu(w, id).at(-1)!.ghi], [300_000, ACC], "khoản máy ghi mang tên người bấm");
  assert.equal(soDu(w, id), 0);
  const h = await w.call("POST", `/api/orders/${id}/completed`, { as: ACC, body: {} });
  assert.equal(h.status, 200, h.text);
  assert.deepEqual(nhatKy(w, id).filter((a) => a === "order_delivered" || a === "order_completed"), ["order_delivered", "order_completed"], "nhật ký ghi từng lần bấm");
});

// ---------------------------------------------------------------------------------------------------------------------------------------------------
// ADR-0280 (chủ duyệt 22/12/2026) việc 2 — bước chốt chặn theo nợ. Tiêu chí 1, 2, 6 của ADR-0280, đúng đơn ví dụ: 2.000.000 ₫, hoa hồng 300.000 ₫ (giá đại lý 1.700.000 ₫).
// ---------------------------------------------------------------------------------------------------------------------------------------------------
const demSo = (w: W, id: string) => [
  Number(w.q("SELECT count(*) n FROM bil_payment_receipt WHERE order_id = ?", id)[0].n), Number(w.q("SELECT count(*) n FROM bil_debt_line WHERE order_id = ?", id)[0].n),
  Number(w.q("SELECT count(*) n FROM bil_posting WHERE order_id = ?", id)[0].n), Number(w.q("SELECT count(*) n FROM audit_log WHERE order_id = ?", id)[0].n),
];

test("ADR-0280 tiêu chí 1, 2: sổ bán lẻ đã ghi đủ 2.000.000 ₫ (đối tác giữ), đối tác mới nộp 1.000.000 ₫ ⇒ 409, câu chứa 700.000 ₫, «Ai xử lý» có cả Đối tác, không ghi dòng nào (bản 3.115: qua); nộp nốt 700.000 ₫ ⇒ bấm được, số dư của đối tác ở đơn = 0", async () => {
  const w = await dung();
  const id = await donDaiLy(w);
  assert.equal((await toiThu(w, id, 2_000_000)).status, 201);
  assert.equal((await nop(w, id, 1_000_000)).status, 201);
  toiNgayDi(w, id);
  for (const as of [SUP, ACC, ADM]) {
    const t = await tien(w, id, as);
    assert.deepEqual([t.conLai, t.coTheGiao, t.lyDoChuaGiao?.ma, t.lyDoChuaGiao?.cau, t.lyDoChuaGiao?.aiXuLy], [0, false, "underpaid", cauDoiTacConNo("700.000 ₫"), "Đối tác, Kế toán"], `người xem ${as}`);
  }
  const truoc = demSo(w, id);
  for (const as of [SUP, ACC, ADM]) {
    const g = await bam(w, id, {}, as);
    assert.equal(g.status, 409, g.text);
    assert.equal(g.json.error?.code, "not_deliverable");
    assert.equal(g.json.error?.message, cauDoiTacConNo("700.000 ₫"));
  }
  assert.equal(daGiao(w, id), false);
  assert.deepEqual(demSo(w, id), truoc, "bị chặn: không khoản thu, không dòng sổ, không phiếu, không dòng nhật ký nào thêm");
  // Tiêu chí 2: nộp nốt 700.000 ₫ (Kế toán ghi nhận) ⇒ bấm được; máy không phải ghi thêm khoản nào (sổ bán lẻ đã đủ).
  assert.equal((await nop(w, id, 700_000)).status, 201);
  const t2 = await tien(w, id);
  assert.deepEqual([t2.lyDoChuaGiao, t2.coTheGiao, t2.mayGhiKhachDaTra], [null, true, 0]);
  const g2 = await bam(w, id, { khachDaTraDoiTac: 0 }, ACC);
  assert.equal(g2.status, 200, g2.text);
  assert.equal(daGiao(w, id), true);
  assert.equal(soDu(w, id), 0, "giữ hộ 2.000.000 − đã nộp 1.700.000 − hoa hồng 300.000");
});

test("ADR-0280 tiêu chí 6 (Đ1 mục 4): lệnh chốt bước KÈM khoản thu của người bấm, ở đơn đi luật công nợ ⇒ 409, không ghi gì — cả khi đối tác còn nợ lẫn khi đã hết nợ (bản 3.115: lệnh có kèm thì đi luật bán lẻ, qua)", async () => {
  const w = await dung();
  // (a) Còn nợ 1.700.000: người bấm kèm «Công ty thu» đủ bán lẻ 2.000.000 — bản 3.115 cho qua theo sổ bán lẻ.
  const a = await donDaiLy(w);
  toiNgayDi(w, a);
  const truocA = demSo(w, a);
  for (const lanThu of [{ soTien: 2_000_000, hinhThuc: "CASH", nguoiThu: "cong_ty" }, { soTien: 2_000_000, hinhThuc: "CASH", nguoiThu: "toi" }]) {
    const g = await bam(w, a, { lanThu }, SUP);
    assert.equal(g.status, 409, g.text);
    assert.equal(g.json.error?.message, cauDoiTacConNo("1.700.000 ₫"), "còn nợ: câu chặn đã duyệt, nói số nợ");
  }
  assert.equal(daGiao(w, a), false);
  assert.deepEqual(demSo(w, a), truocA, "không ghi gì");
  // (b) Đã hết nợ (Công ty đã nhận đủ giá đại lý 1.700.000), bán lẻ còn thiếu 300.000: kèm khoản thu 300.000 ⇒ vẫn 409; bấm KHÔNG kèm thì qua (máy tự ghi 300.000 — ADR-0279 Đ1 mục 4).
  const b = await donDaiLy(w);
  assert.equal((await congTyThu(w, b, 1_700_000)).status, 201);
  toiNgayDi(w, b);
  const truocB = demSo(w, b);
  const gb = await bam(w, b, { lanThu: { soTien: 300_000, hinhThuc: "CASH", nguoiThu: "cong_ty" }, khachDaTraDoiTac: 0 }, SUP);
  assert.equal(gb.status, 409, gb.text);
  assert.equal(daGiao(w, b), false);
  assert.deepEqual(demSo(w, b), truocB, "không ghi gì");
  const ok = await bam(w, b, { khachDaTraDoiTac: 300_000 }, SUP);
  assert.equal(ok.status, 200, ok.text);
});

test("ADR-0280 tiêu chí 10 (giữ nguyên): đơn KHÔNG phải đơn đại lý — lệnh chốt kèm khoản thu của người bấm vẫn đi luật bán lẻ như bản 3.115 (thu nốt rồi qua)", async () => {
  const w = await dung();
  const id = await w.donKhachLeCu({ as: A, keToan: ACC, body: { customerName: "Khách Thử", customerPhone: "0912345678", services: [svc("ZA1", inDays(0), [], BON_KHACH)] } }) as string;
  const phaiThu = Number(w.q("SELECT total FROM orders WHERE id = ?", id)[0].total);
  const g = await bam(w, id, { lanThu: { soTien: phaiThu, hinhThuc: "CASH", nguoiThu: "cong_ty" } }, SUP);
  assert.equal(g.status, 200, g.text);
  assert.equal(daGiao(w, id), true);
});

// ---------------------------------------------------------------------------------------------------------------------------------------------------
// ADR-0280 việc 5 — máy chủ gửi số nợ: dòng chính của trang đơn (Đ1 mục 6, tiêu chí 8) và ô tổng «Còn thiếu tiền» của Trang chủ (Đ1 mục 7, tiêu chí 9).
// ---------------------------------------------------------------------------------------------------------------------------------------------------
const DT_KHAC = "abababab-abab-4bab-8bab-abababababab";
const conThuDs = async (w: W, id: string, as: string): Promise<number | undefined> => {
  const r = await w.call("POST", "/api/ledger/balances", { as, body: { orderIds: [id] } });
  return r.status === 200 ? r.json.noDoiTac?.[id]?.no : undefined;
};
const oTong = async (w: W, as: string) => {
  const r = await w.call("GET", "/api/ledger/unpaid-summary", { as });
  return r.status === 200 ? { count: r.json.count as number, total: r.json.total as number } : r.status;
};

test("ADR-0280 tiêu chí 8: trang đơn của đơn ở tiêu chí 1 — Kế toán, Quản trị, Toàn quyền, Bán hàng nhận dòng chính 700.000 ₫ bằng cột «Còn thu» và phiếu; đối tác chủ đơn nhận cùng số với nhãn «Bạn còn phải trả Tour Đảo»; đối tác khác không mở được đơn; ai không nhận số nợ ở danh sách thì trang đơn cũng không", async () => {
  const w = await dung();
  const { seedStaff } = await import("../tests/audit/harness.mjs");
  seedStaff(w.sqlite, { id: DT_KHAC, phone: "0900000077", name: "Đối Tác Khác", perms: ["PARTNER"] });
  const id = await donDaiLy(w);
  assert.equal((await toiThu(w, id, 2_000_000)).status, 201);
  assert.equal((await nop(w, id, 1_000_000)).status, 201);
  const phieuNo = (await w.call("GET", `/api/orders/${id}/cong-no-dai-ly`, { as: ACC })).json.phieu.conLai as number;
  assert.equal(phieuNo, 700_000);
  for (const as of [ACC, ADM, SUP, A]) {
    const t = await tien(w, id, as);
    assert.deepEqual(t.noDoiTac, { no: 700_000, nhan: "Đối tác nợ Tour Đảo", coQr: false }, `trang đơn, người xem ${as}`);
    assert.equal(await conThuDs(w, id, as), 700_000, `cột «Còn thu», người xem ${as}`);
    assert.deepEqual([t.phaiThu, t.daThu, t.conLai], [2_000_000, 2_000_000, 0], "phần giá bán cho khách vẫn gửi như cũ (giao diện không in «Còn lại» khi có dòng chính)");
  }
  const dt = await tien(w, id, PARTNER);
  assert.deepEqual(dt.noDoiTac, { no: 700_000, nhan: "Bạn còn phải trả Tour Đảo", coQr: false }, "đối tác chủ đơn: cùng số, nhãn theo cột «Khuyến nghị» đã duyệt");
  assert.equal(await conThuDs(w, id, PARTNER), 700_000);
  const khac = await w.call("GET", `/api/orders/${id}/payments`, { as: DT_KHAC });
  assert.ok(khac.status === 403 || khac.status === 404, `đối tác khác không mở được đơn: ${khac.status}`);
  assert.ok(!khac.text.includes("700000"), "không lộ số nợ cho đối tác khác");
  // Không ai thấy thêm số mới so với ADR-0279: người nào danh sách không gửi số nợ thì trang đơn cũng không (Thực tập và Hướng dẫn viên ngoài phạm vi đơn; tài khoản lai).
  for (const as of [INTERN, H, LAI]) {
    const r = await w.call("GET", `/api/orders/${id}/payments`, { as });
    const ds = await conThuDs(w, id, as);
    assert.equal(r.status === 200 ? r.json.noDoiTac?.no : undefined, ds, `trang đơn và danh sách cùng một câu trả lời cho ${as} (danh sách: ${ds})`);
    assert.equal(ds, undefined, `${as} không nhận số nợ ở danh sách`);
  }
  // Hướng dẫn viên ĐANG phụ trách đơn: đã thấy số nợ ở danh sách theo ADR-0279 ⇒ trang đơn cũng thấy, cùng số.
  w.sqlite.prepare(`INSERT INTO dsp_assignment (id, order_id, task_kind_code, party_id, status_code, valid_from_at, created_at, created_by, updated_at, updated_by)
    VALUES ('pc-0280-tc8', ?, 'HANDLE', ?, 'PENDING', '2026-10-01T00:00:00.000Z', '2026-10-01T00:00:00.000Z', NULL, '2026-10-01T00:00:00.000Z', NULL)`).run(id, `pty-${H}`);
  assert.deepEqual([(await tien(w, id, H)).noDoiTac?.no, await conThuDs(w, id, H)], [700_000, 700_000]);
  // Đơn đã qua bước chốt vẫn có dòng chính (0 ₫); đơn không phải đơn đại lý thì không có trường này.
  assert.equal((await nop(w, id, 700_000)).status, 201);
  toiNgayDi(w, id);
  assert.equal((await bam(w, id, { khachDaTraDoiTac: 0 })).status, 200);
  assert.deepEqual((await tien(w, id, ACC)).noDoiTac, { no: 0, nhan: "Đối tác nợ Tour Đảo", coQr: false });
  const le = await w.donKhachLeCu({ as: A, keToan: ACC, body: { customerName: "Khách Thử", customerPhone: "0912345678", services: [svc("ZA1", inDays(0), [], BON_KHACH)] } }) as string;
  assert.equal((await tien(w, le, ACC)).noDoiTac, undefined, "đơn không phải đơn đại lý giữ như bản 3.115");
});

test("ADR-0280 tiêu chí 9: ô tổng «Còn thiếu tiền» — đơn ở tiêu chí 1 góp 700.000 ₫ vào tổng của Kế toán thuần, Quản trị, Quản trị hệ thống (cùng một cách); Bán hàng thường chỉ tính đơn mình lập (ADR-0295 C5); đơn nợ âm góp 0 ₫; đơn không phải đơn đại lý vẫn theo số bán lẻ; Hướng dẫn viên, Thực tập, Đối tác vẫn bị từ chối", async () => {
  const w = await dung();
  // (1) đơn của tiêu chí 1: sổ bán lẻ đủ 2.000.000, đối tác còn nợ 700.000 — bản 3.115: không góp đồng nào (bán lẻ đã đủ), Kế toán thuần còn bị bỏ hẳn đơn này.
  const a = await donDaiLy(w);
  assert.equal((await toiThu(w, a, 2_000_000)).status, 201);
  assert.equal((await nop(w, a, 1_000_000)).status, 201);
  for (const as of [ACC, ADM, SUP]) assert.deepEqual(await oTong(w, as), { count: 1, total: 700_000 }, `người xem ${as}`);
  // (2) đơn nợ âm: Công ty đã nhận 1.800.000 > giá đại lý 1.700.000 (Tour Đảo cần trả lại 100.000), bán lẻ còn thiếu 200.000 — góp 0 ₫ (bản 3.115: Quản trị, Bán hàng cộng 200.000).
  const b = await donDaiLy(w);
  assert.equal((await congTyThu(w, b, 1_800_000)).status, 201);
  for (const as of [ACC, ADM, SUP]) assert.deepEqual(await oTong(w, as), { count: 1, total: 700_000 }, `đơn nợ âm không góp, người xem ${as}`);
  // (3) đơn chưa thu đồng nào: góp đúng giá đại lý 1.700.000 (không phải giá bán lẻ 2.000.000).
  const c = await donDaiLy(w);
  for (const as of [ACC, ADM, SUP]) assert.deepEqual(await oTong(w, as), { count: 2, total: 2_400_000 }, `người xem ${as}`);
  // (4) đơn không phải đơn đại lý còn thiếu 2.000.000 bán lẻ: mọi người trong nhóm cộng số bán lẻ như bản 3.115.
  await w.donKhachLeCu({ as: A, keToan: ACC, body: { customerName: "Khách Thử", customerPhone: "0912345678", services: [svc("ZA1", inDays(3), [], BON_KHACH)] } });
  for (const as of [ACC, ADM, SUP]) assert.deepEqual(await oTong(w, as), { count: 3, total: 4_400_000 }, `người xem ${as}`);
  // ADR-0295 C5 (chủ dự án 26/12/2026): Bán hàng thường chỉ thấy tiền còn thiếu của đơn CHÍNH HỌ lập, kèm cờ `cuaToi` — ba đơn đại lý trên do tài khoản Đối tác lập nên không góp; đơn (4) do họ lập thì góp đủ.
  assert.deepEqual(await oTong(w, A), { count: 1, total: 2_000_000 }, "Bán hàng thường: chỉ đơn mình lập");
  assert.equal((await w.call("GET", "/api/ledger/unpaid-summary", { as: A })).json.cuaToi, true);
  assert.equal((await w.call("GET", "/api/ledger/unpaid-summary", { as: ADM })).json.cuaToi, undefined);
  for (const as of [H, INTERN, PARTNER]) assert.equal(await oTong(w, as), 403, `${as} không có ô này`);
  // Lượt sửa sau kiểm độc lập 27/12/2026: «của tôi» = đơn mình LẬP hoặc ĐANG PHỤ TRÁCH. Quản trị đặt Bán hàng A phụ trách đơn (3) của đối tác ⇒ A cộng thêm đúng đơn đó (1.700.000), không thêm đơn nào khác.
  const gan = await w.call("PUT", `/api/orders/${c}/ban-hang`, { as: ADM, body: { staffId: A } });
  assert.equal(gan.status, 200, gan.text);
  assert.deepEqual(await oTong(w, A), { count: 2, total: 3_700_000 }, "Bán hàng thường: đơn mình lập và đơn đang phụ trách");
  for (const as of [ACC, ADM, SUP]) assert.deepEqual(await oTong(w, as), { count: 3, total: 4_400_000 }, `vai rộng không đổi, người xem ${as}`);
});
