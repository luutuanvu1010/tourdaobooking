// Kiểm dữ liệu của lát L7 (ADR-0283, 0284, 0287): R-BIL-LA1, LA2, LA3, LA4w, LA5w, LA6, LA7, LA8, LA9, R-ORD-LA1, R-ORD-LA2. Mỗi mã một ca sạch và một ca phá có chủ ý, chạy CHÍNH câu kiểm và hàm đếm của
// scripts/audit-checks.mjs trên dữ liệu dựng qua ứng dụng thật. Phiếu chốt dựng tay (`chotTay`) vì bước chốt là việc của lát L5; ca sạch qua bước chốt thật nằm ở src/so-vang-so-luong-a-vi-du.test.ts.
import { test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { CHECKS, demViPham } from "../scripts/audit-checks.mjs";
import { ADM, BEN, HDV, KT, NCC, ORG, SALES, SUP, datMocSo, dichVuDau, donB, dung, dvCoPhi, ghiThay, huyKhoanThu, khoanCuoi, nopThang, phieu, phuTrach, suaSoKhach, thu, xacNhanNop, xacNhanTienMat } from "../tests/audit/cua-ve-han-muc-khung.mjs";
import { bamChot } from "../tests/audit/so-luong-a-chot-tay.mjs";
import { chotTay, themDong } from "../tests/audit/so-luong-a-ghep.mjs";
import { NHOM_SOAT_TIEN_VE, locKiemTienVe } from "./modules/audit/soat-tien-hang-ngay.ts";

type W = Awaited<ReturnType<typeof dung>>;
const MA = ["R-BIL-LA1", "R-BIL-LA2", "R-BIL-LA3", "R-BIL-LA4w", "R-BIL-LA5w", "R-BIL-LA6", "R-BIL-LA7", "R-BIL-LA8", "R-BIL-LA9", "R-ORD-LA1", "R-ORD-LA2"] as const;
type Ma = (typeof MA)[number];
const kiem = (ma: string) => { const c = (CHECKS as any[]).filter((x) => x.code === ma); assert.equal(c.length, 1, ma); return c[0]; };
const dem = (w: W, ma: Ma): number => demViPham(kiem(ma), w.sqlite.prepare(kiem(ma).sql.replace(/\s+/g, " ").trim()).all());
/** Chỉ các mã LA-* khác 0. */
const lech = (w: W) => Object.fromEntries(MA.map((m) => [m, dem(w, m)]).filter(([, n]) => n !== 0));
const congTy = (w: W) => String(w.q("SELECT party_id FROM v_pty_owner_company LIMIT 1")[0].party_id);
const goTrigger = (w: W, ...bang: string[]) => { for (const b of bang) for (const t of w.q("SELECT name FROM sqlite_master WHERE type = 'trigger' AND tbl_name = ?", b)) w.sqlite.exec(`DROP TRIGGER "${t.name}"`); };
/** Dòng trùng loại trên một phiếu: cơ sở dữ liệu đã chặn (0242 mục 15c). Khẳng định chặn, rồi gỡ đúng chỉ mục đó để dựng dữ liệu hỏng: kiểm vẫn phải bắt khi lưới mất. */
const themDongTrung = (w: W, id: string, p: string, loai: "MUA_GIA_DAI_LY" | "THU_HO", no: string, co: string, so: number) => {
  assert.throws(() => themDong(w, id, p, loai, no, co, so), /UNIQUE constraint failed: bil_debt_line\.posting_id, bil_debt_line\.kind_code/, "lưới một dòng mỗi loại");
  w.sqlite.exec("DROP INDEX bil_debt_line_one_basis");
  themDong(w, id, p, loai, no, co, so);
};
async function don1(them = {}, tuy = {}, dv?: unknown[]) {
  const w = await dung(tuy);
  await datMocSo(w);
  const id: string = await (dv ? donB(w, them, dv) : donB(w, them));
  phuTrach(w, id);
  return { w, id };
}
const nop = async (w: W, id: string, so: number) => { assert.equal((await ghiThay(w, id, so)).status, 201); assert.equal((await xacNhanNop(w, id)).status, 200); };
const thuMat = async (w: W, id: string, so: number, xacNhan = true) => {
  assert.equal((await thu(w, id, HDV, so, "toi")).status, 201);
  if (xacNhan) assert.equal((await xacNhanTienMat(w, khoanCuoi(w, id))).status, 200);
};

test("mức: kiểm lỗi và cảnh báo đúng loại; kiểm lỗi của nhóm tiền nằm trong soát tiền hằng ngày, cảnh báo thì không", () => {
  assert.deepEqual(MA.map((m) => [m, kiem(m).level]), [["R-BIL-LA1", "fail"], ["R-BIL-LA2", "fail"], ["R-BIL-LA3", "fail"], ["R-BIL-LA4w", "warn"], ["R-BIL-LA5w", "warn"], ["R-BIL-LA6", "fail"], ["R-BIL-LA7", "fail"], ["R-BIL-LA8", "fail"], ["R-BIL-LA9", "fail"], ["R-ORD-LA1", "fail"], ["R-ORD-LA2", "fail"]]);
  const hangNgay = locKiemTienVe(CHECKS as any).map((c) => c.code);
  for (const m of MA) assert.equal(hangNgay.includes(m), NHOM_SOAT_TIEN_VE.test(m) && kiem(m).level === "fail", m);
});

test("sạch: đơn luật cũ và đơn luật mới qua thu hộ, nộp tiền, chốt đúng hai dòng của ADR-0283 Đ5 ⇒ không mã nào báo", async () => {
  // Ví dụ 3.3: dịch vụ 1.000.000, hoa hồng 100.000, phí 50.000; hướng dẫn viên thu hộ 1.000.000 ⇒ nghĩa vụ 900.000, thu hộ 1.000.000.
  const w = await dung({ tyLeBp: 1000, phi: true });
  const cu = await donB(w, {}, [dvCoPhi(25_000)]);
  assert.equal((await thu(w, cu, SALES, 300_000, "toi")).status, 201);
  await datMocSo(w);
  assert.deepEqual(lech(w), {}, "đơn xác nhận trước mốc không bị đòi dấu");
  const id = await donB(w, { declaredDeposit: 200_000 }, [dvCoPhi(25_000)]);
  phuTrach(w, id);
  assert.deepEqual(lech(w), {});
  await thuMat(w, id, 1_000_000);
  assert.deepEqual(lech(w), {}, "thu hộ dư mà đối tác chưa nộp gì thì không phải «nộp vượt»");
  assert.equal((await nopThang(w, id, 1_000_000, `pty-${HDV}`)).status, 201);
  assert.deepEqual(lech(w), {}, "hướng dẫn viên nộp tiền đang giữ không phải đối tác nộp");
  chotTay(w, id, { nghiaVu: 900_000, thuHo: 1_000_000 });
  assert.deepEqual(lech(w), {});
});

test("sạch: đối tác nộp đủ cả phí, chốt không có thu hộ", async () => {
  const { w, id } = await don1({}, { tyLeBp: 1000, phi: true }, [dvCoPhi(25_000)]);
  await nop(w, id, 950_000);
  assert.deepEqual(lech(w), {});
  chotTay(w, id, { nghiaVu: 900_000 });
  assert.deepEqual(lech(w), {});
});

test("LA-1: dòng nghĩa vụ sai một đồng, thiếu dòng, hai dòng, sai chiều, gồm cả phí ⇒ báo", async () => {
  const dungPhieu = async (nghiaVu: number) => { const { w, id } = await don1({}, { tyLeBp: 1000, phi: true }, [dvCoPhi(25_000)]); return { w, id, p: chotTay(w, id, { nghiaVu }) }; };
  for (const so of [899_999, 900_001, 950_000, 1_000_000, 0]) { const { w } = await dungPhieu(so); assert.deepEqual(lech(w), { "R-BIL-LA1": 1 }, String(so)); }
  const { w, id, p } = await dungPhieu(450_000);
  themDongTrung(w, id, p, "MUA_GIA_DAI_LY", BEN, congTy(w), 450_000);
  assert.equal(dem(w, "R-BIL-LA1"), 1, "hai dòng cộng đủ vẫn sai");
  const n = await dungPhieu(0);
  themDong(n.w, n.id, n.p, "MUA_GIA_DAI_LY", congTy(n.w), BEN, 900_000);
  assert.equal(dem(n.w, "R-BIL-LA1"), 1, "sai chiều");
  for (const [so, muon] of [[0, 0], [1000, 1]] as const) {
    const { w: w0, id: id0 } = await don1({}, { tyLeBp: 10_000 });
    chotTay(w0, id0, { nghiaVu: so });
    assert.equal(dem(w0, "R-BIL-LA1"), muon, `giá đại lý 0 ₫, dòng ${so}`);
  }
});

test("LA-1: số tính lại theo số khách hiện hành sau khi bớt khách (ví dụ 3.5: 498.750)", async () => {
  for (const [so, muon] of [[498_750, 0], [997_500, 1]] as const) {
    const { w, id } = await don1();
    assert.equal((await suaSoKhach(w, id, dichVuDau(w, id), { adult: 1 })).status, 200);
    chotTay(w, id, { nghiaVu: so });
    assert.equal(dem(w, "R-BIL-LA1"), muon, String(so));
  }
});

test("LA-2: từng loại dòng phía đối tác ở đơn dấu 1, và dòng mới ở đơn luật cũ hoặc ngoài phiếu chốt, điều chỉnh ⇒ báo", async () => {
  for (const loai of ["HOA_HONG", "GIAM_GIA_BEN_DAT", "HELD"]) {
    const { w, id } = await don1();
    const p = chotTay(w, id, { nghiaVu: 997_500 });
    themDong(w, id, p, loai, BEN, congTy(w), 1000);
    assert.deepEqual(lech(w), { "R-BIL-LA2": 1 }, loai);
  }
  const { w, id } = await don1();
  goTrigger(w, "bil_payment_receipt");
  const luc = new Date().toISOString();
  const them = (vai: string, ai: string | null) => w.sqlite.prepare(`INSERT INTO bil_payment_receipt (id, order_id, kind_code, amount, collector_party_id, collector_role_code, method_code, collected_for_party_id, stage_code, occurred_date, created_at, updated_at)
    SELECT ?, ?, 'CUSTOMER_PAYMENT', 1000, ?, ?, 'BANK_TRANSFER', ?, (SELECT code FROM bil_receipt_stage LIMIT 1), ?, ?, ?`).run(crypto.randomUUID(), id, ai, vai, congTy(w), luc.slice(0, 10), luc, luc);
  them("BOOKER", BEN);
  assert.equal(dem(w, "R-BIL-LA2"), 1, "vai bên đặt");
  them("STAFF", BEN);
  assert.equal(dem(w, "R-BIL-LA2"), 2, "hồ sơ bên đặt dưới vai khác");
  // Dòng giữ hộ của nhân viên ở đơn dấu 1 là đúng luật (ADR-0287 mục 5): ca sạch ở trên đã có.
  const c = await dung();
  const cu = await donB(c);
  const p = chotTay(c, cu, {});
  assert.equal(dem(c, "R-BIL-LA2"), 0);
  themDong(c, cu, p, "THU_HO", congTy(c), BEN, 1000);
  assert.equal(dem(c, "R-BIL-LA2"), 1, "loại dòng mới ở đơn luật cũ");
  const t = await don1();
  goTrigger(t.w, "bil_posting", "bil_debt_line");
  t.w.sqlite.prepare("INSERT INTO bil_posting (id, kind_code, order_id, occurred_date, created_at, updated_at) VALUES ('p-qt', 'SETTLEMENT', ?, ?, ?, ?)").run(t.id, luc.slice(0, 10), luc, luc);
  themDong(t.w, t.id, "p-qt", "MUA_GIA_DAI_LY", BEN, congTy(t.w), 1000);
  assert.equal(dem(t.w, "R-BIL-LA2"), 1, "loại dòng mới ở phiếu quyết toán");
});

test("LA-3: dòng thu hộ khác tổng khoản thu ròng, thiếu, thừa, sai chiều ⇒ báo", async () => {
  for (const [thuThat, dong, muon] of [[300_000, 300_000, 0], [300_000, 299_999, 1], [300_000, 0, 1], [0, 300_000, 1], [0, 0, 0]] as const) {
    const { w, id } = await don1();
    if (thuThat) await thuMat(w, id, thuThat);
    chotTay(w, id, { nghiaVu: 997_500, thuHo: dong });
    assert.deepEqual(lech(w), muon ? { "R-BIL-LA3": 1 } : {}, `${thuThat} / ${dong}`);
  }
  const { w, id } = await don1();
  await thuMat(w, id, 300_000);
  const p = chotTay(w, id, { nghiaVu: 997_500 });
  themDong(w, id, p, "THU_HO", BEN, congTy(w), 300_000);
  assert.equal(dem(w, "R-BIL-LA3"), 1, "sai chiều");
  const h = await don1();
  await thuMat(h.w, h.id, 300_000);
  themDongTrung(h.w, h.id, chotTay(h.w, h.id, { nghiaVu: 997_500, thuHo: 100_000 }), "THU_HO", congTy(h.w), BEN, 200_000);
  assert.equal(dem(h.w, "R-BIL-LA3"), 1, "hai dòng cộng đủ vẫn sai");
});

test("LA-4w: nộp đủ rồi bớt khách ⇒ nhắc trước và sau bước chốt; Công ty trả lại xong ⇒ thôi; đơn huỷ không nhắc", async () => {
  const { w, id } = await don1();
  await nop(w, id, 997_500);
  assert.equal(dem(w, "R-BIL-LA4w"), 0, "nộp đúng bằng nợ");
  assert.equal((await suaSoKhach(w, id, dichVuDau(w, id), { adult: 1 })).status, 200);
  assert.deepEqual([(await phieu(w, id))!.conLai, lech(w)], [-498_750, { "R-BIL-LA4w": 1 }]);
  const p = chotTay(w, id, { nghiaVu: 498_750 });
  assert.deepEqual(lech(w), { "R-BIL-LA4w": 1 }, "sau chốt đọc số dư sổ");
  themDong(w, id, p, "SETTLEMENT", BEN, congTy(w), 498_750);
  assert.deepEqual(lech(w), {}, "Công ty đã trả 498.750");
  const d = await don1();
  await nop(d.w, d.id, 997_500);
  assert.equal((await suaSoKhach(d.w, d.id, dichVuDau(d.w, d.id), { adult: 1 })).status, 200);
  chotTay(d.w, d.id, { nghiaVu: 498_750 });
  // Dòng tăng nợ sau chốt nằm ở phiếu điều chỉnh riêng (ADR-0283 Đ9), không phải dòng thứ hai của phiếu chốt.
  const luc = new Date().toISOString();
  d.w.sqlite.prepare("INSERT INTO bil_posting (id, kind_code, order_id, reason, occurred_date, created_at, updated_at) VALUES ('p-dc', 'ADJUSTMENT', ?, 'Tăng nợ sau chốt', ?, ?, ?)").run(d.id, luc.slice(0, 10), luc, luc);
  themDong(d.w, d.id, "p-dc", "MUA_GIA_DAI_LY", BEN, congTy(d.w), 498_750);
  assert.equal(dem(d.w, "R-BIL-LA4w"), 0, "điều chỉnh tăng nợ sau chốt: sổ về 0 thì thôi nhắc");
  const v = await don1();
  await nop(v.w, v.id, 997_500);
  themDong(v.w, v.id, chotTay(v.w, v.id, { nghiaVu: 997_500 }), "GIA_VON", congTy(v.w), BEN, 840_000);
  assert.equal(dem(v.w, "R-BIL-LA4w"), 0, "bên đặt cũng là nhà cung cấp: giá vốn Công ty nợ không phải tiền nộp vượt");
  const h = await don1();
  await nop(h.w, h.id, 997_500);
  assert.equal((await suaSoKhach(h.w, h.id, dichVuDau(h.w, h.id), { adult: 1 })).status, 200);
  assert.equal(dem(h.w, "R-BIL-LA4w"), 1);
  goTrigger(h.w, "orders");
  h.w.sqlite.prepare("UPDATE orders SET status = 'cancelled' WHERE id = ?").run(h.id);
  assert.equal(dem(h.w, "R-BIL-LA4w"), 0);
});

test("LA-4w: phí đưa đón nằm trong nợ; tiền mặt còn chờ không tính, xác nhận rồi mới tính", async () => {
  const { w, id } = await don1({}, { tyLeBp: 1000, phi: true }, [dvCoPhi(25_000)]);
  await nop(w, id, 950_000);
  assert.equal(dem(w, "R-BIL-LA4w"), 0, "950.000 gồm phí 50.000");
  await thuMat(w, id, 200_000, false);
  assert.equal(dem(w, "R-BIL-LA4w"), 0, "còn chờ Kế toán");
  assert.equal((await xacNhanTienMat(w, khoanCuoi(w, id))).status, 200);
  assert.deepEqual([(await phieu(w, id))!.conLai, dem(w, "R-BIL-LA4w")], [-200_000, 1]);
});

test("LA-5w: tiền mặt chờ quá 3 ngày ⇒ nhắc; mới báo, đã xác nhận, đã huỷ ⇒ không", async () => {
  const { w, id } = await don1();
  await thuMat(w, id, 300_000, false);
  assert.equal(dem(w, "R-BIL-LA5w"), 0);
  goTrigger(w, "bil_payment_receipt");
  const lui = (gio: number) => w.sqlite.prepare("UPDATE bil_payment_receipt SET created_at = ?").run(new Date(Date.now() - gio * 3600e3).toISOString());
  lui(71);
  assert.equal(dem(w, "R-BIL-LA5w"), 0);
  lui(73);
  assert.equal(dem(w, "R-BIL-LA5w"), 1);
  assert.equal((await xacNhanTienMat(w, khoanCuoi(w, id))).status, 200);
  assert.equal(dem(w, "R-BIL-LA5w"), 0);
  const h = await don1();
  await thuMat(h.w, h.id, 300_000, false);
  h.w.sqlite.exec("DROP TRIGGER bil_payment_receipt_no_update");
  h.w.sqlite.prepare("UPDATE bil_payment_receipt SET created_at = ?").run(new Date(Date.now() - 73 * 3600e3).toISOString());
  assert.equal(dem(h.w, "R-BIL-LA5w"), 1);
  assert.ok((await huyKhoanThu(h.w, khoanCuoi(h.w, h.id))).status < 300);
  assert.equal(dem(h.w, "R-BIL-LA5w"), 0, "Kế toán đã huỷ");
});

test("LA-6: khoản tiền mặt nhân viên ghi mà thiếu dấu chờ ⇒ báo; Kế toán, Quản trị hệ thống tự ghi ⇒ không; quyền xét lúc ghi", async () => {
  const { w, id } = await don1();
  let so = 10_000;
  for (const ai of [KT, SUP, HDV, SALES, ADM]) assert.equal((await thu(w, id, ai, (so += 1000), "toi")).status, 201);
  assert.equal(dem(w, "R-BIL-LA6"), 0);
  w.sqlite.prepare("UPDATE stf_permission SET valid_to_at = ? WHERE staff_id = ? AND valid_to_at IS NULL").run(new Date(Date.now() + 1000).toISOString(), KT);
  assert.equal(dem(w, "R-BIL-LA6"), 0, "Kế toán thôi việc sau khi ghi");
  goTrigger(w, "bil_receipt_recon");
  w.sqlite.exec("DELETE FROM bil_receipt_recon");
  assert.equal(dem(w, "R-BIL-LA6"), 3);
});

/** Đơn luật mới đi qua bước chốt THẬT, Kế toán trả lại phần Công ty nợ: chuỗi sạch của LA-7, LA-8, LA-9. */
const traLai = (w: W, id: string, so: number) => w.call("POST", "/api/ledger/settlements", { as: KT, body: { chieu: "tra", partyId: BEN, phanBo: [{ orderId: id, soTien: so }] } });
test("LA-7: «Công ty trả» sau bước chốt thật, ở đơn huỷ ⇒ sạch; dòng trả ghi trước bước chốt (trigger mất) ⇒ báo, kể cả đơn chốt sau đó và đối tác cũ", async () => {
  const { w, id } = await don1();
  await nop(w, id, 997_500);
  assert.equal((await suaSoKhach(w, id, dichVuDau(w, id), { adult: 1 })).status, 200);
  assert.deepEqual(await bamChot(w, id), { nghiaVu: 498_750, thuHo: 0 });
  assert.equal((await traLai(w, id, 498_750)).status, 201);
  const h = await donB(w);
  await nop(w, h, 200_000);
  assert.equal((await w.call("POST", `/api/orders/${h}/status`, { as: ADM, body: { status: "cancelled", lyDo: "KHACH_DOI_Y" } })).status, 200);
  assert.equal((await traLai(w, h, 200_000)).status, 201);
  assert.deepEqual(lech(w), {}, "trả sau bước chốt, trả ở đơn huỷ");
  const chenTra = (x: W, don: string, ben: string) => { const luc = new Date().toISOString(); const p = crypto.randomUUID();
    x.sqlite.prepare("INSERT INTO bil_posting (id, kind_code, order_id, occurred_date, created_at, updated_at) VALUES (?, 'SETTLEMENT', ?, ?, ?, ?)").run(p, don, luc.slice(0, 10), luc, luc);
    themDong(x, don, p, "SETTLEMENT", ben, congTy(x), 1000); };
  const v = await don1();
  await nop(v.w, v.id, 997_500);
  assert.throws(() => chenTra(v.w, v.id, BEN), /tra_truoc_chot/, "cơ sở dữ liệu chặn");
  v.w.sqlite.exec("DROP TRIGGER bil_debt_line_basis_pay_early");
  v.w.sqlite.exec("DROP TRIGGER bil_debt_line_settlement_no_flip"); // lưới khác, không để nó che hộ
  chenTra(v.w, v.id, BEN);
  assert.equal(dem(v.w, "R-BIL-LA7"), 1);
  chenTra(v.w, v.id, NCC);
  assert.equal(dem(v.w, "R-BIL-LA7"), 1, "bên không phải phía đối tác thì không thuộc mã này");
  goTrigger(v.w, "orders");
  v.w.sqlite.prepare("UPDATE orders SET booker_party_id = ? WHERE id = ?").run(ORG, v.id);
  assert.equal(dem(v.w, "R-BIL-LA7"), 1, "đối tác cũ, đã nộp");
  await new Promise((r) => setTimeout(r, 5));
  v.w.sqlite.prepare("UPDATE orders SET delivered_at = ? WHERE id = ?").run(new Date().toISOString(), v.id);
  assert.equal(dem(v.w, "R-BIL-LA7"), 1, "chốt sau đó không xoá lỗi");
});
test("LA-8: khoản thu trước bước chốt ⇒ sạch; khoản thu, khoản hoàn ghi sau giờ chốt (trigger mất) ⇒ báo; đơn luật cũ không xét", async () => {
  const { w, id } = await don1();
  await thuMat(w, id, 300_000);
  await nop(w, id, 697_500);
  assert.deepEqual(await bamChot(w, id), { nghiaVu: 997_500, thuHo: 300_000 });
  assert.deepEqual(lech(w), {});
  const chen = (loai: string) => { const luc = new Date().toISOString(); w.sqlite.prepare(`INSERT INTO bil_payment_receipt (id, order_id, kind_code, amount, collector_party_id, collector_role_code, method_code, collected_for_party_id, stage_code, occurred_date, replacement_id, created_at, created_by, updated_at)
    VALUES (?, ?, ?, 1000, ?, 'COMPANY', 'CASH', ?, 'PREPAID', ?, 'lo-thay', ?, 'x', ?)`).run(crypto.randomUUID(), id, loai, congTy(w), congTy(w), luc.slice(0, 10), luc, luc); };
  w.sqlite.exec("DROP TRIGGER bil_receipt_after_delivered");
  assert.throws(() => chen("CUSTOMER_PAYMENT"), /don_moi_da_chot/, "cơ sở dữ liệu chặn");
  w.sqlite.exec("DROP TRIGGER bil_receipt_basis_delivered");
  chen("CUSTOMER_PAYMENT");
  assert.equal(dem(w, "R-BIL-LA8"), 1);
  chen("CUSTOMER_REFUND");
  assert.equal(dem(w, "R-BIL-LA8"), 2);
  goTrigger(w, "orders");
  w.sqlite.prepare("UPDATE orders SET agent_ledger_basis = 0 WHERE id = ?").run(id);
  assert.equal(dem(w, "R-BIL-LA8"), 0, "đơn luật cũ còn lô thay, lô phân định");
});
test("LA-9: đề nghị «Hoàn tiền, bồi thường» ở đơn luật mới (trigger mất) ⇒ báo; ở đơn luật cũ ⇒ không", async () => {
  const w = await dung();
  const cu = await donB(w);
  await datMocSo(w);
  const id = await donB(w);
  w.sqlite.exec("DROP TRIGGER bil_attribution_request_check"); // lưới khác: đề nghị chỉ ở đơn đã chốt
  const chen = (don: string) => w.sqlite.prepare("INSERT INTO bil_attribution (id, order_id, step_code, amount, reason, created_at, created_by, updated_at) VALUES (?, ?, 'REQUEST', 1000, 'thử lớp dữ liệu', ?, 'x', ?)").run(crypto.randomUUID(), don, new Date().toISOString(), new Date().toISOString());
  chen(cu);
  assert.equal(dem(w, "R-BIL-LA9"), 0);
  assert.throws(() => chen(id), /don_moi_da_chot/, "cơ sở dữ liệu chặn");
  w.sqlite.exec("DROP TRIGGER bil_attribution_basis");
  chen(id);
  assert.equal(dem(w, "R-BIL-LA9"), 1);
});

test("R-ORD-LA1: dấu sổ 1 mà dấu phí khác 1 ⇒ báo", async () => {
  const { w, id } = await don1();
  assert.equal(dem(w, "R-ORD-LA1"), 0);
  goTrigger(w, "orders");
  for (const v of [0, null]) { w.sqlite.prepare("UPDATE orders SET transfer_fee_on_booker = ? WHERE id = ?").run(v, id); assert.equal(dem(w, "R-ORD-LA1"), 1, String(v)); }
});

test("R-ORD-LA2: đơn đối tác xác nhận từ ngày bắt đầu mà dấu 0 hoặc trống ⇒ báo; trước ngày bắt đầu, sau khi dừng, «Khách lẻ», sát lúc đặt mốc ⇒ không", async () => {
  const { w, id } = await don1();
  goTrigger(w, "orders");
  goTrigger(w, "bil_ledger_basis_start");
  const phut = (n: number) => new Date(Date.now() + n * 60e3).toISOString();
  const homNay = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
  const moc = (ds: [string | null, number][]) => {
    w.sqlite.exec("DELETE FROM bil_ledger_basis_start");
    ds.forEach(([ngay, luc], i) => w.sqlite.prepare("INSERT INTO bil_ledger_basis_start (id, start_date, valid_from_at, created_at, updated_at) VALUES (?, ?, ?, '2020-01-01T00:00:00.000Z', '2020-01-01T00:00:00.000Z')").run(`m${i}`, ngay, phut(luc)));
  };
  const xet = (dau: number | null, phi: number) => { w.sqlite.prepare("UPDATE orders SET agent_ledger_basis = ?, transfer_fee_on_booker = ?, confirmed_at = ? WHERE id = ?").run(dau, phi, phut(0), id); return dem(w, "R-ORD-LA2"); };
  moc([[homNay, -10]]);
  assert.deepEqual([xet(1, 1), xet(0, 1), xet(null, 1), xet(0, 0)], [0, 1, 1, 0]);
  const mai = new Date(Date.now() + 31 * 3600e3).toISOString().slice(0, 10);
  moc([[mai, -10]]);
  assert.equal(xet(0, 1), 0, "chưa tới ngày bắt đầu");
  moc([[homNay, -20], [null, -10]]);
  assert.equal(xet(0, 1), 0, "đã dừng trước khi xác nhận");
  moc([[homNay, -20], [null, 10]]);
  assert.equal(xet(0, 1), 1, "dừng sau khi xác nhận không xoá lỗi cũ");
  moc([[homNay, -0.5]]);
  assert.equal(xet(0, 1), 0, "đặt mốc chưa tới một phút trước lúc xác nhận: không kết luận");
  moc([]);
  assert.equal(xet(0, 1), 0, "chưa đặt mốc");
});
