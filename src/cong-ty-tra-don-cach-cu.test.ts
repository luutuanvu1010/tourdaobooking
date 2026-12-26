// ADR-0290 (chủ 26/12/2026 «ok»): Phiếu công nợ của đơn theo CÁCH CŨ trừ khoản «Công ty trả» để khớp sổ. Qua ứng dụng thật (SQLite tạm). Đơn mẫu: 2 khách × 525.000 = 1.050.000 ₫, hoa hồng 5 %
// ⇒ đối tác phải trả 997.500 ₫. Phần cuối là phép thử ngẫu nhiên có hạt giống cố định: sau bước chốt, Phiếu phải bằng số dư sổ của bên đặt. Tên là GIẢ.
import { test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import {
  ADM, BEN, HDV, KT, KT2, NCC, capHanMuc, datMocSo, dauSo, dichVuDau, donB, dongSo, dung, dvCoPhi, dvMau, ghiThay, khoanCuoi, loi, manHanMuc, ngayVN, nopThang, phieuDu, phuTrach, suaSoKhach, thu, xacNhanNop,
} from "../tests/audit/cua-ve-han-muc-khung.mjs";
import { benLaNhaCungCap, ghiTayMuc, goTrigger } from "../tests/audit/so-luong-a-chot-tay.mjs";
import { hangCua, theKhopPhieu } from "../tests/audit/the-doi-tac-no-khop-phieu.mjs";

type W = Awaited<ReturnType<typeof dung>>;
const ok = (r: any) => { assert.ok(r.status < 300, r.text); return r; };
const dvHomNay = () => ({ ...dvMau(), departDate: ngayVN(0) });
const buoc = (w: W, id: string, ten: "delivered" | "completed", body: unknown = {}) => w.call("POST", `/api/orders/${id}/${ten}`, { as: KT, body });
const tra = (w: W, id: string, so: number, ben = BEN) => w.call("POST", "/api/ledger/settlements", { as: KT, body: { chieu: "tra", partyId: ben, phanBo: [{ orderId: id, soTien: so }] } });
const congTy = (w: W) => String(w.q("SELECT party_id AS p FROM v_pty_owner_company LIMIT 1")[0].p);
/** Số dư sổ của bên đặt với Công ty (dương = đối tác nợ), bỏ khoản phân định — đọc thẳng sổ, không mượn hàm đang được kiểm. */
const soDu = (w: W, id: string, bo: string[] = ["ATTRIBUTION"]) => dongSo(w, id).filter((d: any) => d.ben === BEN && !bo.includes(d.loai)).reduce((s: number, d: any) => s + d.so, 0);
const so4 = async (w: W, id: string) => { const p = await phieuDu(w, id); assert.equal(p.tong - p.daThu + (p.daTraLai ?? 0), p.conLai, "các dòng của Phiếu cộng ra đúng số còn lại"); return [p.tong, p.daThu, p.daTraLai ?? 0, p.conLai]; };
/** Chốt đơn cách cũ như màn: gửi kèm số «khách đã trả đối tác» mà máy sẽ ghi. */
const chot = async (w: W, id: string) => {
  const t = (await w.call("GET", `/api/orders/${id}/payments`, { as: KT })).json;
  return buoc(w, id, "delivered", t.mayGhiKhachDaTra > 0 ? { khachDaTraDoiTac: t.mayGhiKhachDaTra } : {});
};
const huyLanTra = (w: W, id: string, so: number) => w.call("POST", "/api/ledger/adjustments", { as: KT, body: { loai: "dao_dong", lineId: String(w.q("SELECT l.id FROM bil_debt_line l WHERE l.order_id = ? AND l.kind_code = 'SETTLEMENT' AND l.amount = ? AND l.debtor_party_id = ? AND l.reverses_line_id IS NULL ORDER BY l.rowid DESC LIMIT 1", id, so, BEN)[0].id), lyDo: "Ghi nhầm lần trả này" } });
const nop = async (w: W, id: string, so: number) => { const g = await ghiThay(w, id, so); return g.status === 201 ? xacNhanNop(w, id) : g; };
/** Đơn cách cũ, hướng dẫn viên đã thu đủ 1.050.000 của khách, đã chốt: Tour Đảo nợ lại 52.500. */
async function donNoLai(tuy: Record<string, unknown> = {}) {
  const w = await dung(tuy);
  const id = await donB(w, {}, [dvHomNay()]);
  phuTrach(w, id);
  assert.notEqual(dauSo(w, id), 1, "chống bài rỗng: đơn theo cách cũ");
  ok(await thu(w, id, HDV, 1_050_000, "toi"));
  ok(await chot(w, id));
  assert.deepEqual([await so4(w, id), soDu(w, id)], [[997_500, 1_050_000, 0, -52_500], -52_500]);
  return { w, id };
}

test("lỗi gốc: hướng dẫn viên thu 1.050.000, chốt, Công ty trả 52.500 ⇒ sổ 0 thì Phiếu cũng 0, có dòng «đã trả lại»; thẻ «Đối tác nợ» thôi ghi cần trả lại", async () => {
  const { w, id } = await donNoLai();
  assert.equal(hangCua(await theKhopPhieu(w), BEN)!.canTraLai, 52_500);
  ok(await tra(w, id, 52_500));
  assert.equal(soDu(w, id), 0);
  assert.deepEqual(await so4(w, id), [997_500, 1_050_000, 52_500, 0]);
  assert.equal(hangCua(await theKhopPhieu(w), BEN), undefined);
  assert.equal(loi(await tra(w, id, 1)).ma, "settlement_exceeds_owed");
  ok(await nopThang(w, id, 1_050_000, `pty-${HDV}`));
  ok(await buoc(w, id, "completed"));
  assert.deepEqual(await so4(w, id), [997_500, 1_050_000, 52_500, 0], "Hoàn thành không đổi số");
});

test("trả nhiều lần, huỷ một lần trả: mỗi bước Phiếu bằng sổ", async () => {
  const { w, id } = await donNoLai();
  ok(await tra(w, id, 20_000));
  assert.deepEqual([await so4(w, id), soDu(w, id)], [[997_500, 1_050_000, 20_000, -32_500], -32_500]);
  ok(await tra(w, id, 30_000));
  assert.deepEqual([await so4(w, id), soDu(w, id)], [[997_500, 1_050_000, 50_000, -2_500], -2_500]);
  ok(await huyLanTra(w, id, 20_000));
  assert.deepEqual([await so4(w, id), soDu(w, id)], [[997_500, 1_050_000, 30_000, -22_500], -22_500]);
  ok(await huyLanTra(w, id, 30_000));
  assert.deepEqual([await so4(w, id), "daTraLai" in (await phieuDu(w, id))], [[997_500, 1_050_000, 0, -52_500], false], "huỷ hết: đúng như chưa từng trả");
});

test("không cộng đôi: đối tác từng nộp rồi mới được trả lại — số còn lại vốn đã đúng 0, nay vẫn 0, chỉ tách ra dòng «đã trả lại»", async () => {
  const w = await dung();
  const id = await donB(w, {}, [dvHomNay()]);
  phuTrach(w, id);
  ok(await nop(w, id, 200_000));
  ok(await thu(w, id, HDV, 1_050_000, "toi"));
  ok(await chot(w, id));
  assert.deepEqual([await so4(w, id), soDu(w, id)], [[997_500, 1_250_000, 0, -252_500], -252_500]);
  ok(await tra(w, id, 100_000)); // nằm trong số đối tác từng nộp: công thức cũ đã ra −152.500
  assert.deepEqual([await so4(w, id), soDu(w, id)], [[997_500, 1_250_000, 100_000, -152_500], -152_500]);
  ok(await tra(w, id, 152_500)); // vượt số từng nộp 52.500: phần công thức cũ làm mất
  assert.deepEqual([await so4(w, id), soDu(w, id)], [[997_500, 1_250_000, 252_500, 0], 0]);
});

test("đối tác nộp một ít, phần lớn do hướng dẫn viên thu: lần trả lớn hơn số từng nộp ⇒ tính đúng một lần, không mất phần vượt", async () => {
  const w = await dung();
  const id = await donB(w, {}, [dvHomNay()]);
  phuTrach(w, id);
  ok(await nop(w, id, 10_000));
  ok(await thu(w, id, HDV, 1_050_000, "toi"));
  ok(await chot(w, id));
  assert.deepEqual([await so4(w, id), soDu(w, id)], [[997_500, 1_060_000, 0, -62_500], -62_500]);
  ok(await tra(w, id, 62_500));
  assert.deepEqual([await so4(w, id), soDu(w, id)], [[997_500, 1_060_000, 62_500, 0], 0]);
});

test("có phí đưa đón và hướng dẫn viên thu vượt: Công ty trả 50.000 ⇒ Phiếu 0, phí không tính hai lần", async () => {
  const w = await dung({ phi: true, tyLeBp: 1000 });
  const id = await donB(w, {}, [dvCoPhi(25_000)]);
  w.sqlite.prepare("UPDATE order_service SET depart_date = ? WHERE order_id = ?").run(ngayVN(0), id);
  phuTrach(w, id);
  ok(await thu(w, id, HDV, 1_000_000, "toi"));
  ok(await chot(w, id));
  assert.deepEqual([await so4(w, id), soDu(w, id)], [[950_000, 1_000_000, 0, -50_000], -50_000]);
  ok(await tra(w, id, 50_000));
  assert.deepEqual([await so4(w, id), soDu(w, id)], [[950_000, 1_000_000, 50_000, 0], 0]);
});

test("bên đặt kiêm nhà cung cấp: trả giá vốn KHÔNG phải «đã trả lại» và không làm Phiếu đòi đối tác — kể cả khi họ từng nộp; phần bù số âm của Phiếu thì có", async () => {
  const w = await dung();
  await benLaNhaCungCap(w);
  const id = await donB(w, {}, [dvHomNay()]);
  await ghiTayMuc(w, id, 500);
  phuTrach(w, id);
  ok(await thu(w, id, HDV, 1_050_000, "toi"));
  ok(await chot(w, id));
  assert.deepEqual([(await so4(w, id))[3], soDu(w, id)], [-52_500, -52_500 - 840_000]);
  ok(await tra(w, id, 60_000)); // 52.500 bù Phiếu, 7.500 là giá vốn
  assert.deepEqual([await so4(w, id), soDu(w, id)], [[997_500, 1_050_000, 52_500, 0], -832_500]);
  ok(await tra(w, id, 832_500));
  assert.deepEqual([await so4(w, id), soDu(w, id)], [[997_500, 1_050_000, 52_500, 0], 0]);
  const b = await donB(w, {}, [dvHomNay()]);
  await ghiTayMuc(w, b, 500);
  ok(await nop(w, b, 997_500));
  ok(await chot(w, b));
  assert.deepEqual([(await so4(w, b))[3], soDu(w, b)], [0, -840_000]);
  ok(await tra(w, b, 840_000));
  assert.deepEqual([await so4(w, b), soDu(w, b)], [[997_500, 997_500, 0, 0], 0], "trả giá vốn không thành nợ của đối tác");
});

test("đơn Trả sau: Công ty trả lại rồi thì «Đang nợ» vẫn 0; đơn theo cách ghi sổ mới không đổi", async () => {
  const w = await dung();
  ok(await capHanMuc(w, BEN, 5_000_000));
  const id = await donB(w, { paymentTerm: "CREDIT" }, [dvHomNay()]);
  phuTrach(w, id);
  ok(await thu(w, id, HDV, 1_050_000, "toi"));
  ok(await chot(w, id));
  ok(await tra(w, id, 52_500));
  assert.deepEqual([(await so4(w, id))[3], (await manHanMuc(w, BEN))!.dangNo], [0, 0]);
  await datMocSo(w);
  const moi = await donB(w, {}, [dvHomNay()]);
  assert.equal(dauSo(w, moi), 1);
  ok(await nop(w, moi, 997_500));
  ok(await suaSoKhach(w, moi, dichVuDau(w, moi), { adult: 1 }));
  ok(await chot(w, moi));
  ok(await tra(w, moi, 98_750));
  assert.deepEqual([await so4(w, moi), soDu(w, moi)], [[498_750, 997_500, 98_750, -400_000], -400_000]);
});

test("trước bước chốt: tiền đối tác nộp trước không trả bằng «Công ty trả» được (ADR-0281) nên Phiếu không đổi; đơn huỷ: trả lại được, sổ về 0, đơn huỷ không có Phiếu và không có trong thẻ", async () => {
  const w = await dung();
  const id = await donB(w, {}, [dvHomNay()]);
  ok(await nop(w, id, 200_000));
  assert.equal(loi(await tra(w, id, 50_000)).ma, "tra_khoan_nop_truoc");
  assert.deepEqual(await so4(w, id), [997_500, 200_000, 0, 797_500]);
  ok(await w.call("POST", `/api/orders/${id}/status`, { as: ADM, body: { status: "cancelled", lyDo: "KHACH_DOI_Y" } }));
  ok(await tra(w, id, 200_000));
  assert.equal(soDu(w, id), 0);
  assert.notEqual((await w.call("GET", `/api/orders/${id}/cong-no-dai-ly`, { as: KT })).status, 200);
  assert.equal(hangCua(await theKhopPhieu(w), BEN), undefined);
});

test("lệnh chỉ đọc bang-don-cong-ty-tra: liệt kê đúng đơn cách cũ có «Công ty trả», số trước (công thức 3.120) và sau; không phát câu ghi nào; không tên người, số điện thoại", async () => {
  const { w, id } = await donNoLai();
  ok(await tra(w, id, 52_500));
  const nopRoi = await donB(w, {}, [dvHomNay()]); // số còn lại không đổi vì trả trong phạm vi từng nộp
  phuTrach(w, nopRoi);
  ok(await nop(w, nopRoi, 100_000));
  ok(await thu(w, nopRoi, HDV, 1_050_000, "toi"));
  ok(await chot(w, nopRoi));
  ok(await tra(w, nopRoi, 100_000));
  await donB(w, {}, [dvHomNay()]); // không có lần trả nào: không vào bảng
  await datMocSo(w); // đơn theo cách ghi sổ mới có «Công ty trả»: cũng không vào bảng
  const moi = await donB(w, {}, [dvHomNay()]);
  ok(await nop(w, moi, 997_500));
  ok(await suaSoKhach(w, moi, dichVuDau(w, moi), { adult: 1 }));
  ok(await chot(w, moi));
  ok(await tra(w, moi, 98_750));
  const S = await import(new URL("../scripts/bang-don-cong-ty-tra.mjs", import.meta.url).href);
  const cau: string[] = [];
  const db = { prepare: (sql: string) => { cau.push(sql); return w.env.DB.prepare(sql); } };
  const b = await S.tinhBang(db, await napCongNo(new URL(".", import.meta.url).pathname));
  assert.deepEqual(b.dong.map((d: any) => [d.daTraLai, d.truoc, d.sau]), [[52_500, -52_500, 0], [100_000, -52_500, -52_500]]);
  assert.equal(b.doiSo.length, 1);
  assert.ok(cau.length > 0 && cau.every((c) => /^\s*(SELECT|WITH)\b/i.test(c)), "chỉ câu đọc");
  const chu = S.inBang(b);
  assert.match(chu, /2 đơn — trong đó 1 đơn đổi/);
  assert.doesNotMatch(chu, /Hưởng|0912345678|Khách Thử|@/);
});

// ---------------------------------------------------------------------------------------------------------------------------------------------------
// Phép thử ngẫu nhiên, hạt giống cố định (đổi bằng HAT_GIONG=<số>, số vòng bằng SO_VONG=<số>; mỗi thế giới 9 đơn vì máy chủ chỉ nhận 20 ảnh biên lai một giờ). Trọng tài là SỔ: sau bước chốt, Công nợ còn lại của Phiếu = số dư sổ của bên đặt (bỏ
// khoản phân định, giá vốn) ở MỌI bước, có hay không có «Công ty trả». Kèm so hai bản mã: SO_BAN_CU=<thư mục src của bản 3.120, vd `git archive 8bd61fb16 src | tar -x -C …`> thì mọi trường
// của đơn chưa có «Công ty trả», và mọi trường của đơn theo cách ghi sổ mới, phải y nguyên bản đó trên cùng dữ liệu.
// ---------------------------------------------------------------------------------------------------------------------------------------------------
const napCongNo = async (thuMucSrc: string) => {
  const esbuild = await import("esbuild");
  const gia = { name: "cloudflare-workers-gia", setup(b: any) { b.onResolve({ filter: /^cloudflare:workers$/ }, () => ({ path: new URL("../tests/audit/cloudflare-workers-gia.mjs", import.meta.url).pathname })); } };
  const kq = await esbuild.build({ stdin: { contents: 'export { congNoNhieuDon } from "./modules/billing/cong-no-dai-ly";', resolveDir: thuMucSrc, loader: "ts" }, bundle: true, format: "esm", platform: "neutral", target: "es2022", write: false, logLevel: "silent", plugins: [gia] });
  return (await import(`data:text/javascript;base64,${Buffer.from(kq.outputFiles[0]!.text).toString("base64")}`)).congNoNhieuDon as (db: unknown, dons: unknown[], tuy?: unknown) => Promise<Map<string, any>>;
};
test("ngẫu nhiên: sau bước chốt Phiếu = sổ ở mọi bước; đơn chưa có «Công ty trả» và đơn cách mới y nguyên bản trước", async () => {
  let hat = Number(process.env.HAT_GIONG ?? 20261226) >>> 0;
  const rnd = () => { hat = (hat + 0x6d2b79f5) >>> 0; let t = hat; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const nguyen = (a: number, b: number) => a + Math.floor(rnd() * (b - a + 1));
  const tien = (max: number) => Math.min(max, 1_000 * nguyen(1, Math.max(1, Math.floor(max / 1_000))));
  const soDon = 9;
  const soVong = Number(process.env.SO_VONG ?? 2);
  const banNay = await napCongNo(new URL(".", import.meta.url).pathname);
  const banCu = process.env.SO_BAN_CU ? await napCongNo(process.env.SO_BAN_CU) : null;
  const dem = { donChot: 0, soSanh: 0, lanTra: 0, huyTra: 0, dieuChinh: 0, soHaiBan: 0, traVuotSoNop: 0, donMoi: 0, hoan_khach: 0, bot_khach: 0, quay: 0, ben_dat: 0 } as Record<string, number>;
  for (const [i, tuy] of Array.from({ length: soVong }, () => [{ tyLeBp: 500 }, { tyLeBp: 1000, phi: true }, { tyLeBp: 1000 }, { tyLeBp: 500, moi: true }]).flat().entries()) {
    const w = await dung({ tyLeBp: tuy.tyLeBp, ...(tuy.phi ? { phi: true } : {}) });
    if (tuy.moi) await datMocSo(w);
    const ct = congTy(w);
    for (let j = 0; j < soDon; j++) {
      const coQuay = !tuy.phi && rnd() < 0.3;
      const id = await donB(w, {}, tuy.phi ? [dvCoPhi(25_000)] : [dvHomNay(), ...(coQuay ? [{ ...dvMau("ZQ1"), departDate: ngayVN(0) }] : [])]);
      if (tuy.phi) goTrigger(w, ["order_service", "orders", "ord_transfer_leg"], () => w.sqlite.prepare("UPDATE order_service SET depart_date = ? WHERE order_id = ?").run(ngayVN(0), id));
      phuTrach(w, id);
      const ten = `hạt ${process.env.HAT_GIONG ?? 20261226}, thế giới ${i}, đơn ${j}`;
      const viec: string[] = [];
      let coTra = false;
      const lam = async (nhan: string, r: Promise<any>) => { const x = await r; viec.push(`${nhan}:${x.status}`); if (x.status < 300 && nhan in dem) dem[nhan]!++; return x.status < 300; };
      const soat = async (daChot: boolean) => {
        const dau = { id, booker_party_id: BEN, status: "confirmed" };
        const tuyDoc = { kemLuatCongNo: true, kemThanhPhan: true, kemPhiaDoiTac: true };
        const nay = (await banNay(w.env.DB, [dau], tuyDoc)).get(id);
        if (banCu && (!coTra || tuy.moi)) { assert.deepEqual(nay, (await banCu(w.env.DB, [dau], tuyDoc)).get(id), `${ten}: y nguyên bản trước — ${viec.join(" ")}`); dem.soHaiBan!++; }
        const p = nay.phieu;
        assert.equal(p.tong - p.daThu + (p.daTraLai ?? 0), p.conLai, `${ten}: các dòng cộng đúng — ${viec.join(" ")}`);
        if (!daChot) return p;
        assert.equal(p.conLai, soDu(w, id, ["ATTRIBUTION", "GIA_VON"]), `${ten}: Phiếu = sổ — ${viec.join(" ")}`);
        dem.soSanh!++;
        return p;
      };
      for (let k = nguyen(1, 4); k > 0; k--) {
        const con = (await soat(false)).conLai;
        const cach = nguyen(0, 6);
        if (cach <= 1) await lam("hdv", thu(w, id, HDV, tien(1_000_000), "toi"));
        else if (cach === 2 && con > 1_000) await lam("nop", nop(w, id, tien(con)));
        else if (cach === 3 && !tuy.moi) await lam("ben_dat", thu(w, id, KT, tien(600_000), "ben_dat"));
        else if (cach === 4 && coQuay) await lam("quay", thu(w, id, KT, tien(1_050_000), { nhaCungCapPartyId: NCC }));
        else if (cach === 5) await lam("hoan_khach", w.call("POST", "/api/ledger/refunds", { as: KT, body: { orderId: id, soTien: tien(100_000), hinhThuc: "BANK_TRANSFER", nguoiTra: "cong_ty", ...(tuy.moi && coQuay ? { thuocPhan: "tour_dao" } : {}) } }));
        else if (cach === 6 && rnd() < 0.5) await lam("bot_khach", suaSoKhach(w, id, dichVuDau(w, id), { adult: 1 }));
        if (tuy.moi) for (const r of w.q("SELECT id, amount FROM bil_payment_receipt WHERE order_id = ? AND id IN (SELECT receipt_id FROM bil_receipt_recon WHERE kind_code = 'DECLARED') AND id NOT IN (SELECT receipt_id FROM bil_receipt_recon WHERE kind_code = 'CONFIRMED')", id)) {
          const c = (await soat(false)).conLai;
          await lam("kt_xac_nhan", w.call("POST", `/api/ledger/counterparty-receipts/${r.id}/confirm`, { as: KT, body: Number(r.amount) > Math.max(0, c) ? { vuotDaXem: Number(r.amount) - Math.max(0, c) } : {} }));
        }
      }
      // Cho chốt được: hướng dẫn viên thu nốt phần khách còn thiếu (có khi làm Tour Đảo nợ lại), hoặc đối tác nộp nốt.
      const t = (await w.call("GET", `/api/orders/${id}/payments`, { as: KT })).json;
      if (!tuy.moi && rnd() < 0.7 && t.conLai > 0) await lam("hdv_not", thu(w, id, HDV, t.conLai, "toi"));
      const con = (await soat(false)).conLai;
      if (con > 0) await lam("nop_not", nop(w, id, con));
      if (!(await lam("chot", chot(w, id)))) { await soat(false); continue; }
      dem.donChot!++;
      if (tuy.moi) dem.donMoi!++;
      await soat(true);
      const daTra: number[] = [];
      for (let k = nguyen(2, 6); k > 0; k--) {
        const no = soDu(w, id, []);
        const cach = nguyen(0, 5);
        if (cach <= 2 && no < 0) {
          const so = rnd() < 0.4 ? -no : tien(-no);
          const daNop = -dongSo(w, id).filter((d: any) => d.ben === BEN && d.loai === "SETTLEMENT").reduce((s: number, d: any) => s + d.so, 0);
          if (await lam(`tra ${so}`, tra(w, id, so))) { coTra = true; daTra.push(so); dem.lanTra!++; if (!tuy.moi && so > Math.max(0, daNop)) dem.traVuotSoNop!++; }
        } else if (cach === 3 && daTra.length > 0) {
          const so = daTra.pop()!;
          if (await lam(`huy_tra ${so}`, huyLanTra(w, id, so))) dem.huyTra!++; // vẫn là đơn từng có «Công ty trả»: không so với bản trước
        } else if (cach === 4 && no > 0) await lam(`nop_thang ${no}`, nopThang(w, id, tien(no)));
        else if (cach === 5) {
          const [benNo, benDuocNo] = rnd() < 0.5 ? [ct, BEN] : [BEN, ct];
          const y = await w.call("POST", "/api/ledger/adjustments", { as: KT, body: { loai: "dieu_chinh", orderId: id, benNo, benDuocNo, soTien: tien(30_000), loaiDong: tuy.moi ? "MUA_GIA_DAI_LY" : "HOA_HONG", lyDo: "Điều chỉnh theo biên bản đối soát" } });
          if (y.status === 201 && (await lam("dieu_chinh", w.call("POST", `/api/ledger/adjustment-requests/${y.json.yeuCauId}/approve`, { as: KT2 })))) dem.dieuChinh!++;
        }
        await soat(true);
      }
    }
  }
  if (process.env.IN_DEM) console.log(JSON.stringify(dem));
  assert.ok(dem.donChot! >= 20 && dem.lanTra! >= 20 && dem.traVuotSoNop! >= 5 && [dem.huyTra, dem.dieuChinh, dem.donMoi, dem.hoan_khach, dem.bot_khach, dem.quay, dem.ben_dat].every((n) => n! >= 2), `chống bài rỗng: ${JSON.stringify(dem)}`);
});
