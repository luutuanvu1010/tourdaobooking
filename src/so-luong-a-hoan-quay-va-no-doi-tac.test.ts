// Chỗ lát 5 gặp lát 6 (điều phối quyết 26/12/2026, thay ruling 7 của L6): tiền Công ty bỏ ra hoàn cho khách, dù thuộc phần quầy, làm số Tour Đảo đã nhận của đơn giảm, nên Công nợ còn lại của đối tác
// tăng đúng số đó. Hướng dẫn viên vẫn KHÔNG thu bù phần quầy. Trước đây khoản hoàn lớn hơn tiền phía Tour Đảo đã thu thì mất dấu ở Phiếu và đơn không chốt được mãi. Qua ứng dụng thật. Tên là GIẢ.
import { test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { BEN, HDV, KT, NCC, SALES, benKiaDaNhan, capHanMuc, datMocSo, donB, dung, dvMau, khoanCuoi, manHanMuc, nopThang, nopVaXacNhan, phieuDu, phuTrach, thu, veMo, xacNhanTienMat } from "../tests/audit/cua-ve-han-muc-khung.mjs";
import { bamChot, soDu } from "../tests/audit/so-luong-a-chot-tay.mjs";
import { CHECKS, demViPham } from "../scripts/audit-checks.mjs";

type W = Awaited<ReturnType<typeof dung>>;
const quay = { nhaCungCapPartyId: NCC };
const hoan = async (w: W, id: string, soTien: number, thuocPhan: unknown = quay, nguoiTra: unknown = "cong_ty") => {
  const r = await w.call("POST", "/api/ledger/refunds", { as: KT, body: { orderId: id, soTien, hinhThuc: "BANK_TRANSFER", nguoiTra, ...(thuocPhan ? { thuocPhan } : {}) } });
  assert.equal(r.status, 201, r.text);
};
const so = async (w: W, id: string) => { const p = await phieuDu(w, id); return [p.tong, p.daThu, p.conLai]; };
/** Số còn được nộp và số trên QR. */
const nopDuoc = async (w: W, id: string) => { const p = await phieuDu(w, id); return [p.nop.tran, p.qr?.soTien ?? 0]; };
const phan = async (w: W, id: string) => (await w.call("GET", `/api/orders/${id}/receipt`, { as: KT })).json.receipt.phan.map((p: any) => [p.traTaiQuay, p.daTra, p.conLai]);
const sach = (w: W) => { for (const c of (CHECKS as any[]).filter((x) => /^R-(BIL|ORD)-LA\d$|^R-BIL-(1|2|13)$/.test(x.code))) assert.equal(demViPham(c, w.sqlite.prepare(c.sql.replace(/\s+/g, " ").trim()).all()), 0, c.code); };
/** Tour 1.050.000 + vé quầy 1.050.000 (đối tác trả Tour Đảo 1.995.000); khách trả quầy 1.000.000, Kế toán đã xác nhận. */
const donQuay = async (w: W, them: object = {}) => {
  const id = await donB(w, them, [dvMau("ZC1"), dvMau("ZQ1")]);
  assert.equal((await thu(w, id, SALES, 1_000_000, quay)).status, 201);
  assert.equal((await benKiaDaNhan(w, id)).status, 200);
  assert.deepEqual(await so(w, id), [1_995_000, 1_000_000, 995_000]);
  return id;
};
const mo = async (them: object = {}) => { const w = await dung(them); await datMocSo(w); return w; };
/** Chốt, rồi: Phiếu không nhảy, số chụp và dòng thu hộ đúng `thuHo`, sổ = Phiếu, dữ liệu sạch. */
const chotVaKiem = async (w: W, id: string, thuHo: number) => {
  const truoc = await so(w, id);
  assert.equal((await bamChot(w, id)).thuHo, thuHo);
  assert.equal(w.q("SELECT collected_snapshot AS n FROM bil_posting WHERE order_id = ? AND kind_code = 'DELIVERED'", id)[0].n, thuHo);
  assert.equal(w.q("SELECT count(*) AS n FROM bil_debt_line WHERE order_id = ? AND kind_code = 'THU_HO'", id)[0].n, thuHo > 0 ? 1 : 0);
  assert.deepEqual(await so(w, id), truoc, "Phiếu trước và sau chốt bằng nhau");
  assert.equal(soDu(w, id, BEN), truoc[2], "số dư sổ = Công nợ còn lại");
  sach(w);
};
const chanChot = async (w: W, id: string, cau: RegExp) => assert.rejects(bamChot(w, id), cau);

test("hoàn 200.000 phần quầy TRƯỚC khi đối tác nộp: nợ tăng đúng 200.000 (Phiếu, số còn được nộp, QR); nộp đủ thì vé mở và chốt được; giấy gửi khách chỉ phần quầy giảm", async () => {
  const w = await mo();
  const id = await donQuay(w);
  await hoan(w, id, 200_000);
  assert.deepEqual([await so(w, id), await nopDuoc(w, id)], [[1_995_000, 800_000, 1_195_000], [1_195_000, 1_195_000]]);
  assert.deepEqual(await phan(w, id), [[false, 0, 1_050_000], [true, 800_000, 250_000]]);
  await nopVaXacNhan(w, id, "b", 995_000);
  assert.equal(await veMo(w, id), false, "còn nợ 200.000 thì vé chưa mở");
  await nopVaXacNhan(w, id, "b", 200_000);
  assert.equal(await veMo(w, id), true);
  await chotVaKiem(w, id, 800_000);
});

test("hoàn SAU khi đối tác đã nộp đủ: vé khoá lại, bước chốt nói đối tác còn nợ 200.000; nộp nốt thì chốt được", async () => {
  const w = await mo();
  const id = await donQuay(w);
  await nopVaXacNhan(w, id, "b", 995_000);
  assert.equal(await veMo(w, id), true);
  await hoan(w, id, 200_000);
  assert.deepEqual([await so(w, id), await veMo(w, id)], [[1_995_000, 1_795_000, 200_000], false]);
  await chanChot(w, id, /Đối tác còn nợ Tour Đảo 200\.000 ₫/);
  await nopVaXacNhan(w, id, "b", 200_000);
  await chotVaKiem(w, id, 800_000);
});

test("hoàn nhiều lần, hoàn hết: mỗi lần nợ tăng đúng số hoàn; huỷ một khoản hoàn thì nợ giảm lại; hoàn hết thì không dòng thu hộ, số chụp bằng 0", async () => {
  const w = await mo();
  const id = await donQuay(w);
  await hoan(w, id, 100_000);
  assert.equal((await so(w, id))[2], 1_095_000);
  await hoan(w, id, 150_000);
  assert.equal((await so(w, id))[2], 1_245_000);
  assert.equal((await w.call("POST", "/api/ledger/adjustments", { as: KT, body: { loai: "dao_lan_thu", receiptId: khoanCuoi(w, id), lyDo: "Ghi nhầm khoản hoàn" } })).status, 201);
  assert.equal((await so(w, id))[2], 1_095_000);
  await hoan(w, id, 900_000);
  assert.deepEqual(await so(w, id), [1_995_000, 0, 1_995_000]);
  await nopVaXacNhan(w, id, "b", 1_995_000);
  await chotVaKiem(w, id, 0);
});

test("hướng dẫn viên thu hộ một phần, khoản hoàn lớn hơn số đó; quầy nộp tiền về Công ty sau: các số vẫn khớp, chốt được", async () => {
  const w = await mo({ checkin: true });
  const id = await donQuay(w);
  phuTrach(w, id);
  assert.equal((await thu(w, id, HDV, 50_000, "toi")).status, 201);
  assert.equal((await xacNhanTienMat(w, khoanCuoi(w, id))).status, 200);
  await hoan(w, id, 200_000);
  assert.deepEqual(await so(w, id), [1_995_000, 850_000, 1_145_000]);
  assert.equal((await nopThang(w, id, 1_000_000, NCC)).status, 201);
  assert.deepEqual(await so(w, id), [1_995_000, 850_000, 1_145_000], "quầy nộp về Công ty không đổi nợ của đối tác");
  await nopVaXacNhan(w, id, "b", 1_145_000);
  await chotVaKiem(w, id, 850_000);
});

test("quầy tự trả lại khách: nợ cũng tăng đúng số đó, chốt được", async () => {
  const w = await mo();
  const id = await donQuay(w);
  await hoan(w, id, 200_000, null, { partyId: NCC });
  assert.deepEqual(await so(w, id), [1_995_000, 800_000, 1_195_000]);
  await nopVaXacNhan(w, id, "b", 1_195_000);
  await chotVaKiem(w, id, 800_000);
});

test("đơn trả sau: khoản hoàn làm nợ dùng hạn mức tăng đúng 200.000; nộp đủ thì chốt được", async () => {
  const w = await mo();
  await capHanMuc(w, BEN, 5_000_000);
  const id = await donQuay(w, { paymentTerm: "CREDIT" });
  assert.deepEqual(await manHanMuc(w, BEN), { hanMuc: 5_000_000, dangNo: 995_000, conDuocDung: 4_005_000 });
  await hoan(w, id, 200_000);
  assert.deepEqual(await manHanMuc(w, BEN), { hanMuc: 5_000_000, dangNo: 1_195_000, conDuocDung: 3_805_000 });
  await nopVaXacNhan(w, id, "b", 1_195_000);
  await chotVaKiem(w, id, 800_000);
});

test("khoản khách trả còn CHỜ Kế toán mà Công ty đã hoàn: khoản hoàn không mất dấu trong lúc chờ, nên không nộp thiếu mà vé mở; xác nhận xong thì số khớp", async () => {
  const w = await mo();
  const id = await donB(w); // chỉ tour, đối tác trả 997.500
  phuTrach(w, id);
  assert.equal((await thu(w, id, HDV, 500_000, "toi")).status, 201);
  await hoan(w, id, 500_000, null);
  assert.deepEqual([await so(w, id), await nopDuoc(w, id)], [[997_500, -500_000, 1_497_500], [997_500, 997_500]]);
  assert.equal((await w.call("POST", "/api/ledger/balances", { as: KT, body: { orderIds: [id] } })).json.noDoiTac[id].thuHoTienMat, 0, "«đã thu hộ tiền mặt» không bao giờ âm");
  await nopVaXacNhan(w, id, "b", 497_500);
  assert.equal(await veMo(w, id), false, "đối tác thật sự còn nợ 500.000");
  assert.equal((await xacNhanTienMat(w, khoanCuoi2(w, id))).status, 200);
  assert.deepEqual(await so(w, id), [997_500, 497_500, 500_000]);
  await nopVaXacNhan(w, id, "b", 500_000);
  await chotVaKiem(w, id, 0);
});
const khoanCuoi2 = (w: W, id: string) => String(w.q("SELECT id FROM bil_payment_receipt WHERE order_id = ? AND kind_code = 'CUSTOMER_PAYMENT' ORDER BY rowid DESC LIMIT 1", id)[0].id);

test("đơn luật cũ: cùng chuỗi lệnh thì số nợ giữ đúng công thức cũ (chặn ở 0), không đổi một đồng", async () => {
  const w = await dung();
  const id = await donQuay(w);
  await hoan(w, id, 200_000, null);
  assert.deepEqual(await so(w, id), [1_995_000, 1_000_000, 995_000]);
});
