// Lệnh CHỈ ĐỌC `scripts/bang-don-doi-cua-ve-adr-0282.mjs` (ADR-0282, mục «Chuyển tiếp»): liệt kê đơn đang mở đổi kết quả mở vé và đối tác có hạn mức khả dụng nằm giữa hai cách đo.
// Chạy `tinhBang` với chính hàm máy chủ trên SQLite tạm, qua bộ nối chỉ đọc của lệnh. Tên người, SĐT là GIẢ.
import { test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { BEN, GIA_DAI_LY, GIA_LE, NCC, ORG, SALES, capHanMuc, donA, donB, dung, dvCoPhi, dvMau, thu } from "../tests/audit/cua-ve-han-muc-khung.mjs";
import { dbChiDocNhanh, inBang, napHam, tinhBang } from "../scripts/bang-don-doi-cua-ve-adr-0282.mjs";

const ma = (w: any, id: string) => String(w.q("SELECT order_code AS ma FROM orders WHERE id = ?", id)[0].ma);
const noi = (w: any, cau: string[] = []) => dbChiDocNhanh(async (sql: string) => { cau.push(sql); return w.q(sql); });

test("đơn đổi kết quả mở vé: đủ giá đại lý mà thiếu giá bán ⇒ sẽ mở; tiền quầy chờ Kế toán ⇒ sẽ khoá; đơn không đổi thì không liệt kê; chỉ phát câu đọc, không lộ tên người", async () => {
  const w = await dung();
  const seMo = await donB(w);
  assert.equal((await thu(w, seMo, SALES, GIA_DAI_LY, "toi")).status, 201);
  const seKhoa = await donB(w, {}, [dvMau("ZQ1")], ORG);
  assert.equal((await thu(w, seKhoa, SALES, GIA_LE, { nhaCungCapPartyId: NCC })).status, 201);
  await donA(w); // chưa thu đồng nào: trước khoá, sau khoá
  const cau: string[] = [];
  const b = await tinhBang(noi(w, cau), await napHam());
  assert.deepEqual([b.dangMo, b.cuaDoiTac, b.khongDoc], [3, 3, []]);
  assert.deepEqual(new Map(b.doi.map((d: any) => [d.ma, [d.truoc, d.sau, d.no, d.toChuc]])), new Map([
    [ma(w, seMo), [false, true, 0, null]], [ma(w, seKhoa), [true, false, GIA_DAI_LY, "Khách sạn Sunrise"]],
  ]));
  assert.ok(cau.length > 5 && cau.every((s) => /^\s*(SELECT|WITH)\b/i.test(s)), "chỉ có câu đọc");
  const chu = inBang(b);
  assert.match(chu, /SẼ MỞ .*: 1 đơn/);
  assert.match(chu, /SẼ KHOÁ .*: 1 đơn/);
  assert.doesNotMatch(chu, /Đối Tác Hưởng|Khách Thử|09\d{8}/, "không tên người, không số điện thoại");
});

test("đối tác nằm giữa hai cách đo hạn mức: khả dụng đủ số đối tác trả mà chưa đủ giá bán ⇒ liệt kê; đủ cả hai hoặc thiếu cả hai ⇒ không", async () => {
  for (const [hanMuc, muon] of [[GIA_DAI_LY - 1, 0], [GIA_DAI_LY, 1], [GIA_LE - 1, 1], [GIA_LE, 0]] as const) {
    const w = await dung();
    await donA(w); // Thanh toán ngay, chưa có hạn mức ⇒ không tính vào nợ trả sau
    assert.equal((await capHanMuc(w, BEN, hanMuc)).status, 201);
    const b = await tinhBang(noi(w), await napHam());
    assert.deepEqual([b.coHanMuc, b.giua.length], [1, muon], `hạn mức ${hanMuc}`);
    if (muon) assert.equal(b.giua[0].khaDung, hanMuc);
  }
});

test("đơn mà đối tác trả phí đưa đón: cách đo cũ gồm CẢ phí ⇒ vẫn nhận ra đối tác nằm giữa hai cách đo (người kiểm độc lập bắt 25/12/2026)", async () => {
  // Giá bán 1.000.000 ₫, hoa hồng 10 %, phí 100.000 ₫ ⇒ cũ đo 1.100.000 ₫, mới đo 1.000.000 ₫; phaiThu 1.000.000 ₫ không gồm phí. Phí 150.000 ₫ (lớn hơn hoa hồng) ⇒ 1.150.000 / 1.050.000 ₫.
  for (const [donGia, cu, moi] of [[50_000, 1_100_000, 1_000_000], [75_000, 1_150_000, 1_050_000]] as const) {
    for (const [hanMuc, muon] of [[moi - 1, 0], [moi, 1], [cu - 1, 1], [cu, 0]] as const) {
      const w = await dung({ tyLeBp: 1000, phi: true });
      await donB(w, {}, [dvCoPhi(donGia)]);
      assert.equal((await capHanMuc(w, BEN, hanMuc)).status, 201);
      const b = await tinhBang(noi(w), await napHam());
      assert.equal(b.giua.length, muon, `phí ${donGia} mỗi khách, hạn mức ${hanMuc}`);
      if (muon) assert.deepEqual([b.giua[0].don[0].doCu, b.giua[0].don[0].doiTacTra], [cu, moi]);
    }
  }
});

test("bộ nối từ chối câu ghi và lô ghi", async () => {
  const db = noi(await dung());
  await assert.rejects(() => db.prepare("UPDATE orders SET total = 0").all(), /chỉ đọc từ chối/);
  await assert.rejects(() => db.prepare("SELECT 1").run(), /không có câu ghi/);
  await assert.rejects(() => db.batch(), /không chạy lô ghi/);
});
