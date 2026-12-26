// «Xoá hẳn» đơn (ADR-0288) gặp thẻ «Đối tác nợ», Phiếu công nợ và ADR-0290 (bản 3.123), qua route thật: đơn đã xoá hẳn biến khỏi thẻ, Phiếu và sổ; các đơn khác của cùng đối tác, kể cả đơn
// đã có «Công ty trả», không đổi một đồng. Tên là GIẢ.
import { test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { BEN, HDV, KT, SUP, capHanMuc, datMocSo, donB, dongSo, dung, dvMau, ghiThay, manHanMuc, ngayVN, nopVaXacNhan, phieuDu, phuTrach, thu, xacNhanTienMat, khoanCuoi } from "../tests/audit/cua-ve-han-muc-khung.mjs";
import { hangCua, theKhopPhieu } from "../tests/audit/the-doi-tac-no-khop-phieu.mjs";
import { CHECKS, demViPham } from "../scripts/audit-checks.mjs";
import { hashPin } from "./modules/staff/password.ts";

type W = Awaited<ReturnType<typeof dung>>;
const PIN = "246810";
const BAM = await hashPin(PIN);
const ok = (r: any) => { assert.ok(r.status < 300, r.text); return r; };
const dvHomNay = () => ({ ...dvMau(), departDate: ngayVN(0) });
const the = async () => { const w = await dung(); w.sqlite.prepare("UPDATE staff SET pin_hash = ?").run(BAM); return w; };
const tra = (w: W, id: string, so: number) => w.call("POST", "/api/ledger/settlements", { as: KT, body: { chieu: "tra", partyId: BEN, phanBo: [{ orderId: id, soTien: so }] } });
const xoaHan = async (w: W, ids: string[]) => {
  for (const id of ids) ok(await w.call("POST", `/api/orders/${id}/xoa`, { as: SUP, body: { lyDo: "Đơn thử" } }));
  const giuaChung = await theKhopPhieu(w, "đang ở «Dữ liệu đã xoá»");
  const r = ok(await w.call("POST", "/api/orders/xoa-han", { as: SUP, body: { ids, lyDo: "Dọn đơn thử", pin: PIN, xacNhanChungTu: true } }));
  assert.deepEqual([r.json.daXoa.length, r.json.boQua], [ids.length, []]);
  return giuaChung;
};
/** Sổ công nợ của bên đặt theo màn «Tiền đang giữ»; đối tác hết số dư thì không còn hàng. */
const soMan = async (w: W) => { const r = await w.call("GET", `/api/ledger/ben/${BEN}`, { as: KT }); return r.status === 200 ? { nop: r.json.nopTruoc.tong, congTyNo: r.json.congTyNo.tong, dangGiu: r.json.dangGiu.tong, noTheoSo: r.json.noTheoSo.tong, lech: r.json.lech } : null; };
const viPham = (w: W): string[] => CHECKS.filter((c: any) => c.level === "fail").flatMap((c: any) => { const n = demViPham(c, w.sqlite.prepare(c.sql.replace(/\s+/g, " ").trim()).all()); return n > 0 ? [`${c.code}: ${n}`] : []; });
/** Đơn hướng dẫn viên thu đủ 1.050.000, đã chốt: Tour Đảo nợ lại 52.500 (cả cách cũ lẫn cách mới). */
async function donNoLai(w: W, moi = false): Promise<string> {
  const id = await donB(w, {}, [dvHomNay()]);
  phuTrach(w, id);
  ok(await thu(w, id, HDV, 1_050_000, "toi"));
  if (moi) ok(await xacNhanTienMat(w, khoanCuoi(w, id)));
  ok(await w.call("POST", `/api/orders/${id}/delivered`, { as: KT, body: {} }));
  return id;
}

for (const moi of [false, true]) test(`đối tác có bốn đơn (${moi ? "cách ghi sổ mới" : "cách cũ"}): xoá hẳn đơn có «Công ty trả» và đơn có khoản nộp chờ ⇒ hai đơn đó rời thẻ, Phiếu và sổ; hai đơn còn lại y nguyên`, async () => {
  const w = await the();
  if (moi) await datMocSo(w);
  const daTra = await donNoLai(w, moi);
  ok(await tra(w, daTra, 20_000));
  const nopCho = await donB(w, {}, [dvHomNay()]);
  ok(await ghiThay(w, nopCho, 400_000, 0));
  const conLai1 = await donNoLai(w, moi);
  ok(await tra(w, conLai1, 30_000));
  const conLai2 = await donB(w, {}, [dvHomNay()]);
  await nopVaXacNhan(w, conLai2, "b", 97_500);
  const phieu = async () => [await phieuDu(w, conLai1), await phieuDu(w, conLai2)].map((p: any) => [p.tong, p.daThu, p.daTraLai ?? 0, p.conLai]);
  const [phieuTruoc, soTruoc] = [await phieu(), [dongSo(w, conLai1), dongSo(w, conLai2)]];
  assert.deepEqual(phieuTruoc, [[997_500, 1_050_000, 30_000, -22_500], [997_500, 97_500, 0, 900_000]]);
  const h = hangCua(await theKhopPhieu(w), BEN)!;
  assert.deepEqual([h.soDon, h.no, h.canTraLai, h.choXacNhan], [4, 997_500 + 900_000, 32_500 + 22_500, 400_000]);

  const viPhamTruoc = viPham(w);
  const giua = hangCua(await xoaHan(w, [daTra, nopCho]), BEN)!;
  const sau = hangCua(await theKhopPhieu(w, "sau khi xoá hẳn"), BEN)!;
  assert.deepEqual([sau.soDon, sau.no, sau.canTraLai, sau.choXacNhan], [2, 900_000, 22_500, 0]);
  assert.deepEqual(giua, sau, "vào «Dữ liệu đã xoá» đã rời thẻ; xoá hẳn không đổi thêm gì");
  assert.deepEqual([await phieu(), [dongSo(w, conLai1), dongSo(w, conLai2)]], [phieuTruoc, soTruoc], "đơn còn lại không đổi số trên Phiếu lẫn dòng sổ");
  const so = await soMan(w);
  assert.deepEqual(so, { nop: 97_500, congTyNo: 22_500, dangGiu: 0, noTheoSo: 0, lech: 0 }, "Sổ công nợ chỉ còn tiền của hai đơn kia");
  for (const id of [daTra, nopCho]) {
    assert.deepEqual(dongSo(w, id), []);
    assert.notEqual((await w.call("GET", `/api/orders/${id}/cong-no-dai-ly`, { as: KT })).status, 200);
    assert.ok(!(await w.call("GET", "/api/ledger/doi-tac-no", { as: KT })).text.includes(id));
  }
  ok(await tra(w, conLai1, 22_500));
  assert.equal((await phieuDu(w, conLai1)).conLai, 0, "vẫn trả tiếp được cho đơn còn lại");
  assert.deepEqual([viPham(w), viPhamTruoc], [["R-N1-2: 1"], ["R-N1-2: 1"]], "kiểm dữ liệu không thêm vi phạm nào (dòng R-N1-2 là hồ sơ quầy mẫu của khung thử)");
});

test("xoá hẳn đơn DUY NHẤT của đối tác: đối tác rời cả hai thẻ, hạn mức trả sau hết nợ", async () => {
  const w = await the();
  ok(await capHanMuc(w, BEN, 5_000_000));
  const id = await donB(w, { paymentTerm: "CREDIT" }, [dvHomNay()]);
  await nopVaXacNhan(w, id, "b", 100_000);
  assert.deepEqual([hangCua(await theKhopPhieu(w), BEN)!.traSau, (await manHanMuc(w, BEN))!.dangNo], [897_500, 897_500]);
  await xoaHan(w, [id]);
  const the2 = await theKhopPhieu(w);
  assert.deepEqual([hangCua(the2, BEN), the2.tong.traSauTrongHan, (await manHanMuc(w, BEN))!.dangNo], [undefined, 0, 0]);
  assert.equal((await w.call("GET", "/api/ledger", { as: KT })).json.soDu.some((b: any) => b.partyId === BEN), false);
});
