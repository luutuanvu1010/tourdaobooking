// Kiểm dữ liệu với đơn theo luật sổ mới ĐÃ CHỐT (ADR-0283 Đ5–Đ8; lát L5): bài soát đổi cùng lát với mã làm đổi nó. R-BIL-2 chỉ so giá vốn; R-BIL-13 vế (2) không áp, dòng nghĩa vụ vào số nợ gốc;
// R-BIL-18, R-BIL-20 canh thêm hai loại dòng mới. Dữ liệu sạch đi qua lệnh thật ⇒ không LỖI nào, câu nhắc chỉ ở đúng ca khai tên; mỗi vi phạm cố ý (SQL tay, gỡ trigger) ⇒ đúng mã đó tăng. Tên là GIẢ.
import { test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { CHECKS, demViPham } from "../scripts/audit-checks.mjs";
import { BEN, HDV, KT, KT2, NCC, SALES, datMocSo, dichVuDau, donB, dung, dvMau, ghiThay, khoanCuoi, ngayVN, nopThang, phuTrach, suaSoKhach, thu, xacNhanNop, xacNhanTienMat } from "../tests/audit/cua-ve-han-muc-khung.mjs";

type W = Awaited<ReturnType<typeof dung>>;
const HOM_NAY = ngayVN(0);
const dv = (ma = "ZC1") => ({ ...dvMau(ma), departDate: HOM_NAY });
/** Số vi phạm của MỌI kiểm (lỗi lẫn cảnh báo), bằng đúng câu và hàm đếm của lệnh soát. */
const soat = (w: W): Record<string, number> => {
  const out: Record<string, number> = {};
  for (const c of CHECKS as any[]) out[`${c.code} · ${c.what}`] = demViPham(c, w.sqlite.prepare(c.sql.replace(/\s+/g, " ").trim()).all());
  return out;
};
const khac = (a: Record<string, number>, b: Record<string, number>) => Object.fromEntries(Object.entries(b).filter(([k, v]) => v !== a[k]).map(([k, v]) => [k.split(" · ")[0], v - (a[k] ?? 0)]));
/** Tách hai mức: lỗi (`fail`) phải rỗng ở mọi ca sạch; câu nhắc (`warn`) chỉ được phép ở đúng ca khai tên. */
const mucCua = (ma: string) => { const m = new Set((CHECKS as any[]).filter((c) => c.code === ma).map((c) => c.level)); assert.equal(m.size, 1, `${ma}: mức không rõ`); return [...m][0]; };
const sach = (a: Record<string, number>, b: Record<string, number>, ca: string, nhacDuocPhep: Record<string, number> = {}) => {
  const d = Object.entries(khac(a, b));
  assert.deepEqual(Object.fromEntries(d.filter(([m]) => mucCua(m) !== "warn")), {}, `${ca}: có lỗi`);
  assert.deepEqual(Object.fromEntries(d.filter(([m]) => mucCua(m) === "warn")), nhacDuocPhep, `${ca}: câu nhắc ngoài danh sách`);
};
const ok = async (p: Promise<any>, ma: number) => { const r = await p; assert.equal(r.status, ma, r.text); return r; };
const buoc = (w: W, id: string, ten: "delivered" | "completed") => ok(w.call("POST", `/api/orders/${id}/${ten}`, { as: KT, body: {} }), 200);
const nop = async (w: W, id: string, so: number) => { await ok(ghiThay(w, id, so), 201); await ok(xacNhanNop(w, id), 200); };
const ct = (w: W) => String(w.q("SELECT party_id AS p FROM v_pty_owner_company LIMIT 1")[0].p);
const phieuChot = (w: W, id: string) => String(w.q("SELECT id FROM bil_posting WHERE order_id = ? AND kind_code = 'DELIVERED'", id)[0].id);
const goTrigger = (w: W, bang: string) => { for (const t of w.q("SELECT name FROM sqlite_master WHERE type = 'trigger' AND tbl_name = ?", bang)) w.sqlite.exec(`DROP TRIGGER "${String(t.name)}"`); };
const chenDong = (w: W, v: { id: string; phieu: string; no: string; co: string; so: number; loai: string; don: string; dichVu?: string | null; dao?: string | null; dau?: number }) =>
  w.sqlite.prepare(`INSERT INTO bil_debt_line (id, posting_id, debtor_party_id, creditor_party_id, amount, kind_code, order_id, order_service_id, reverses_line_id, agent_debt_basis, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(v.id, v.phieu, v.no, v.co, v.so, v.loai, v.don, v.dichVu ?? null, v.dao ?? null, v.dau ?? 0, new Date().toISOString(), new Date().toISOString());
const moi = async (tuy: object = {}) => { const w = await dung(tuy); const goc = soat(w); await datMocSo(w); return { w, goc }; };

test("dữ liệu sạch: chốt có hoa hồng, có thu hộ, có quầy nhà cung cấp, bớt khách sau khi nộp đủ, khách và đối tác cùng trả, nộp trực tiếp sau chốt, Hoàn thành ⇒ không lỗi nào, chỉ nhắc «nộp vượt» ở ca bớt khách và ca cùng trả", async () => {
  const { w, goc } = await moi();
  // (1) nộp đủ rồi chốt, Hoàn thành
  const a = await donB(w, { declaredDeposit: 500_000 }, [dv()]);
  await nop(w, a, 997_500); await buoc(w, a, "delivered"); await buoc(w, a, "completed");
  sach(goc, soat(w), "nộp đủ, chốt, Hoàn thành");
  // (2) hướng dẫn viên thu hộ, Công ty trả lại
  const b = await donB(w, {}, [dv()]);
  phuTrach(w, b);
  await ok(thu(w, b, HDV, 1_050_000, "toi"), 201); await ok(xacNhanTienMat(w, khoanCuoi(w, b)), 200); await buoc(w, b, "delivered");
  await ok(w.call("POST", "/api/ledger/settlements", { as: KT, body: { chieu: "tra", partyId: BEN, phanBo: [{ orderId: b, soTien: 52_500 }] } }), 201);
  sach(goc, soat(w), "thu hộ, Công ty trả");
  // (3) quầy nhà cung cấp: có giá vốn
  const c = await donB(w, {}, [dv("ZQ1")]);
  await ok(thu(w, c, SALES, 1_050_000, { nhaCungCapPartyId: NCC }), 201);
  await ok(w.call("POST", `/api/ledger/counterparty-receipts/${khoanCuoi(w, c)}/confirm`, { as: KT, body: {} }), 200); await buoc(w, c, "delivered");
  sach(goc, soat(w), "tiền quầy");
  // (4) bớt khách sau khi đã chuyển đủ: −498.750 là «Công ty nợ» hợp lệ
  const d = await donB(w, {}, [dv()]);
  await nop(w, d, 997_500); assert.ok((await suaSoKhach(w, d, dichVuDau(w, d), { adult: 1 })).status < 300); await buoc(w, d, "delivered");
  sach(goc, soat(w), "bớt khách", { "R-BIL-LA4w": 1 }); // nộp 997.500, nợ còn 498.750: Tour Đảo nợ lại 498.750
  // (5) khách và đối tác cùng trả
  const e = await donB(w, {}, [dv()]);
  await ok(ghiThay(w, e, 997_500), 201); await ok(thu(w, e, KT2, 1_050_000, "cong_ty"), 201); await ok(xacNhanNop(w, e, KT, { vuotDaXem: 997_500 }), 200); await buoc(w, e, "delivered");
  sach(goc, soat(w), "cùng trả", { "R-BIL-LA4w": 2 }); // thêm đơn này: nợ lại 1.050.000
  // (6) sau chốt đối tác nợ thêm (điều chỉnh có duyệt), Kế toán ghi nộp trực tiếp ở Sổ công nợ (dòng không mang dấu)
  const f = await donB(w, {}, [dv()]);
  await nop(w, f, 997_500); await buoc(w, f, "delivered");
  const y = await ok(w.call("POST", "/api/ledger/adjustments", { as: KT, body: { loai: "dieu_chinh", orderId: f, benNo: BEN, benDuocNo: ct(w), soTien: 100_000, loaiDong: "REFUND", lyDo: "Đối tác phải trả thêm 100.000" } }), 201);
  await ok(w.call("POST", `/api/ledger/adjustment-requests/${y.json.yeuCauId}/approve`, { as: KT2 }), 201);
  await ok(nopThang(w, f, 100_000), 201); await buoc(w, f, "completed");
  sach(goc, soat(w), "nộp trực tiếp sau chốt", { "R-BIL-LA4w": 2 }); // vẫn hai đơn trên
});

test("vi phạm cố ý ở đơn dấu 1 đã chốt: dòng hoa hồng lọt vào phiếu chốt, giá vốn sai ⇒ R-BIL-2; huỷ riêng dòng nghĩa vụ ⇒ R-BIL-20; dòng thu hộ ở phiếu khác ⇒ R-BIL-18; nộp không dấu quá nghĩa vụ ⇒ R-BIL-13", async () => {
  const lap = async (ma = "ZC1", so = 997_500) => { const x = await moi(); const id = await donB(x.w, {}, [dv(ma)]); await nop(x.w, id, so); await buoc(x.w, id, "delivered"); goTrigger(x.w, "bil_debt_line"); goTrigger(x.w, "bil_posting"); return { ...x, id, p: phieuChot(x.w, id) }; };
  const co = (r: Record<string, number>, ma: string) => assert.equal(r[ma], 1, `${ma}: ${JSON.stringify(r)}`);
  const a = await lap();
  chenDong(a.w, { id: "hh", phieu: a.p, no: ct(a.w), co: BEN, so: 52_500, loai: "HOA_HONG", don: a.id, dichVu: dichVuDau(a.w, a.id) });
  co(khac(a.goc, soat(a.w)), "R-BIL-2");
  const b = await lap("ZQ1");
  b.w.sqlite.prepare("UPDATE bil_debt_line SET amount = amount + 1 WHERE order_id = ? AND kind_code = 'GIA_VON'").run(b.id);
  co(khac(b.goc, soat(b.w)), "R-BIL-2");
  const c = await lap();
  const nv = String(c.w.q("SELECT id FROM bil_debt_line WHERE order_id = ? AND kind_code = 'MUA_GIA_DAI_LY'", c.id)[0].id);
  c.w.sqlite.prepare("INSERT INTO bil_posting (id, kind_code, order_id, reason, occurred_date, created_at, updated_at) VALUES ('dao', 'REVERSAL', ?, 'Huỷ riêng một dòng', ?, ?, ?)").run(c.id, HOM_NAY, new Date().toISOString(), new Date().toISOString());
  chenDong(c.w, { id: "dao-nv", phieu: "dao", no: ct(c.w), co: BEN, so: 997_500, loai: "MUA_GIA_DAI_LY", don: c.id, dao: nv });
  co(khac(c.goc, soat(c.w)), "R-BIL-20");
  const d = await lap();
  const sm = String(d.w.q("SELECT posting_id AS p FROM bil_debt_line WHERE order_id = ? AND kind_code = 'SETTLEMENT'", d.id)[0].p);
  chenDong(d.w, { id: "th", phieu: sm, no: ct(d.w), co: BEN, so: 1000, loai: "THU_HO", don: d.id });
  co(khac(d.goc, soat(d.w)), "R-BIL-18");
  const e = await lap();
  chenDong(e.w, { id: "nq", phieu: String(e.w.q("SELECT posting_id AS p FROM bil_debt_line WHERE order_id = ? AND kind_code = 'SETTLEMENT'", e.id)[0].p), no: ct(e.w), co: BEN, so: 997_501, loai: "SETTLEMENT", don: e.id });
  co(khac(e.goc, soat(e.w)), "R-BIL-13");
});

test("đơn dấu 0 không được nới: chốt xong mà nộp mang dấu quá số nợ ⇒ R-BIL-13 vẫn báo; mất dòng hoa hồng ⇒ R-BIL-2 vẫn báo", async () => {
  const w = await dung();
  const goc = soat(w);
  const id = await donB(w, {}, [dv()]);
  await nop(w, id, 997_500); await buoc(w, id, "delivered");
  assert.deepEqual(khac(goc, soat(w)), {});
  goTrigger(w, "bil_debt_line");
  const sm = String(w.q("SELECT posting_id AS p FROM bil_debt_line WHERE order_id = ? AND kind_code = 'SETTLEMENT'", id)[0].p);
  chenDong(w, { id: "du", phieu: sm, no: ct(w), co: BEN, so: 1000, loai: "SETTLEMENT", don: id, dau: 1 });
  assert.equal(khac(goc, soat(w))["R-BIL-13"], 1);
  w.sqlite.prepare("DELETE FROM bil_debt_line WHERE order_id = ? AND kind_code = 'HOA_HONG'").run(id);
  assert.equal(khac(goc, soat(w))["R-BIL-2"], 1);
});
