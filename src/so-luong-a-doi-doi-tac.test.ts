// Lời chủ 25/12/2026 (Q7, sổ điều phối ADR-0283 / 0284): đơn theo luật sổ mới đổi sang đối tác KHÁC mà «khách đã trả đối tác» hoặc «nhờ thu hộ» lớn hơn 0 thì hỏi ngay lúc đổi — người bấm xác
// nhận giữ hay sửa hai số; máy không đoán. Qua ứng dụng thật (SQLite tạm). Tên là GIẢ.
import { test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { BEN, KT, ORG, SALES, datMocSo, dichVuDau, donA, donB, dung, loi, suaSoKhach } from "../tests/audit/cua-ve-han-muc-khung.mjs";
import { CHU_SO_MOI } from "./shared/so-luong-a-chu.ts";

type W = Awaited<ReturnType<typeof dung>>;
const mo = async () => { const w = await dung({ checkin: true }); await datMocSo(w); return w; };
const mau = async (w: W, them: object = { traLucCheckin: true, declaredDeposit: 500_000, nhoThuHo: 550_000 }) => donB(w, them);
const dong = (w: W, id: string) => ({ ...w.q("SELECT booker_party_id AS ben, declared_deposit AS k, collect_on_behalf_amount AS x, updated_at AS u, customer_name AS ten FROM orders WHERE id = ?", id)[0] });
const nhatKy = (w: W, id: string) => w.q("SELECT action, detail FROM audit_log WHERE order_id = ? AND action IN ('booker_changed', 'customer_paid_changed') ORDER BY rowid", id).map((r: any) => ({ ...r }));
const doi = (w: W, id: string, them: object = {}, as = SALES) => w.call("PUT", `/api/orders/${id}/booker`, { as, body: { customerName: "Khách Thử", customerPhone: "0912345678", bookerPartyId: ORG, expectedUpdatedAt: dong(w, id).u, ...them } });
const so = (k: number, x: number) => ({ tienKhach: { declaredDeposit: k, nhoThuHo: x } });
const khongGhi = async (w: W, id: string, lam: () => Promise<any>, ma: string, status = 409) => {
  const truoc = [dong(w, id), nhatKy(w, id).length];
  const r = await lam();
  assert.deepEqual([r.status, loi(r).ma], [status, ma], r.text);
  assert.deepEqual([dong(w, id), nhatKy(w, id).length], truoc, "bị từ chối thì không ghi gì");
  return r;
};

test("đổi sang đối tác khác mà không kèm hai số đã xác nhận: từ chối, không ghi gì; câu báo kèm hai số đang lưu và cờ sửa được", async () => {
  const w = await mo();
  const id = await mau(w);
  const r = await khongGhi(w, id, () => doi(w, id), "can_xac_nhan_tien_khach");
  assert.deepEqual(r.json.error.tienKhach, { khachDaTraDoiTac: 500_000, nhoThuHo: 550_000, traLucCheckin: true, suaDuoc: true });
  assert.equal(loi(r).cau, CHU_SO_MOI.doiBenDatHoiTienKhach);
  // Chỉ một trong hai số lớn hơn 0 cũng hỏi.
  for (const them of [{ declaredDeposit: 500_000 }, { traLucCheckin: true, nhoThuHo: 550_000 }]) { const i = await mau(w, them); await khongGhi(w, i, () => doi(w, i), "can_xac_nhan_tien_khach"); }
});

test("xác nhận giữ hai số: đổi được, hai số không đổi, không dòng «Sửa tiền khách đã trả»; sửa hai số: đổi được, nhật ký trước → sau cùng lần đổi", async () => {
  const w = await mo();
  const giu = await mau(w);
  const r = await doi(w, giu, so(500_000, 550_000));
  assert.equal(r.status, 200, r.text);
  assert.deepEqual([dong(w, giu).ben, dong(w, giu).k, dong(w, giu).x, nhatKy(w, giu).map((n: any) => n.action)], [ORG, 500_000, 550_000, ["booker_changed"]]);
  const doiSo = await mau(w);
  const r2 = await doi(w, doiSo, so(0, 1_050_000));
  assert.equal(r2.status, 200, r2.text);
  assert.deepEqual([r2.json.order.declaredDeposit, r2.json.order.nhoThuHo, dong(w, doiSo).k, dong(w, doiSo).x], [0, 1_050_000, 0, 1_050_000]);
  assert.deepEqual(nhatKy(w, doiSo).map((n: any) => n.action), ["booker_changed", "customer_paid_changed"]);
  assert.equal(nhatKy(w, doiSo)[1].detail, "Đối tác đã thu của khách: 500.000 ₫ → 0 ₫; Nhờ Tour Đảo thu hộ lúc check-in: 550.000 ₫ → 1.050.000 ₫");
  assert.equal(w.q("SELECT count(DISTINCT created_at) AS n FROM audit_log WHERE order_id = ? AND action IN ('booker_changed', 'customer_paid_changed')", doiSo)[0].n, 1);
});

test("hai số đi qua đúng luật trần của lệnh sửa: nâng vượt trần thì từ chối cả lần đổi; số đang vượt mà giữ nguyên thì được", async () => {
  const w = await mo();
  const id = await mau(w);
  await khongGhi(w, id, () => doi(w, id, so(1_050_001, 0)), "khach_da_tra_vuot");
  await khongGhi(w, id, () => doi(w, id, so(500_000, 550_001)), "thu_ho_vuot");
  const thuong = await mau(w, { declaredDeposit: 500_000 });
  await khongGhi(w, thuong, () => doi(w, thuong, so(500_000, 1)), "thu_ho_ngoai_check_in");
  assert.equal((await suaSoKhach(w, id, dichVuDau(w, id), { adult: 1 })).status, 200); // tổng còn 525.000, số nhờ thu 550.000 đang vượt
  assert.equal((await doi(w, id, so(500_000, 550_000))).status, 200);
});

test("bớt khách chen giữa lúc đọc và lúc ghi: thua cả lần đổi (409), không đổi nửa vời", async () => {
  const w = await mo();
  const id = await mau(w, { traLucCheckin: true, declaredDeposit: 100_000, nhoThuHo: 0 });
  const truoc = dong(w, id);
  w.chenTruocLo((stmts: { sql: string }[]) => stmts.some((x) => /UPDATE orders/.test(x.sql) && /booker_party_id/.test(x.sql)), () => suaSoKhach(w, id, dichVuDau(w, id), { adult: 1 }));
  const r = await doi(w, id, so(1_050_000, 0));
  assert.deepEqual([r.status, loi(r).ma], [409, "stale"], r.text);
  assert.deepEqual([dong(w, id).ben, dong(w, id).k, nhatKy(w, id)], [truoc.ben, 100_000, []]);
});

test("không hỏi khi: chỉ sửa tên, số điện thoại khách; hai số đều 0; đơn luật cũ", async () => {
  const w0 = await dung({ checkin: true });
  const cu = await donB(w0, { traLucCheckin: true });
  await datMocSo(w0);
  assert.equal((await doi(w0, cu)).status, 200, "đơn luật cũ như trước");
  const w = await mo();
  const id = await mau(w);
  const r = await doi(w, id, { bookerPartyId: BEN, customerName: "Khách Khác" });
  assert.equal(r.status, 200, r.text);
  assert.deepEqual([dong(w, id).ten, dong(w, id).k, dong(w, id).x], ["Khách Khác", 500_000, 550_000]);
  assert.equal((await doi(w, await mau(w, {}))).status, 200);
});

test("người đổi được đối tác mà không sửa được tiền khách (Bán hàng phụ trách không lập đơn): giữ hai số thì được, đổi số thì 403; thân sai 400", async () => {
  const w = await mo();
  const id = await donA(w, { declaredDeposit: 500_000 }); // đối tác tự lập; Bán hàng không lập
  const S = `INSERT INTO dsp_sales_owner (id, order_id, party_id, valid_from_at, created_at, created_by, updated_at, updated_by) VALUES ('so-1', ?1, ?2, ?3, ?3, ?4, ?3, ?4)`;
  w.sqlite.prepare(S).run(id, `pty-${SALES}`, new Date().toISOString(), SALES);
  const r = await khongGhi(w, id, () => doi(w, id), "can_xac_nhan_tien_khach");
  assert.equal(r.json.error.tienKhach.suaDuoc, false);
  await khongGhi(w, id, () => doi(w, id, so(400_000, 0)), "forbidden", 403);
  for (const xau of [{ tienKhach: { declaredDeposit: 1 } }, { tienKhach: { declaredDeposit: -1, nhoThuHo: 0 } }, { tienKhach: { declaredDeposit: 1, nhoThuHo: "0" } }, { tienKhach: 5 }]) await khongGhi(w, id, () => doi(w, id, xau), "invalid_input", 400);
  assert.equal((await doi(w, id, so(500_000, 0))).status, 200);
  await khongGhi(w, id, () => doi(w, id, { bookerPartyId: BEN }, KT), "forbidden", 403);
});

test("đơn đã tới bước «Đối tác đã trả đủ», đơn đã «Hoàn thành»: từ chối đổi đối tác, kể cả khi kèm hai số hoặc chỉ sửa tên khách; không hỏi hai số, không ghi gì", async () => {
  const w = await mo();
  const id = await mau(w);
  const datThang = (cau: string) => { // chưa có lệnh chốt đơn luật mới (lát L5): đặt thẳng cột, giữ mọi trigger cho bước sau
    const tr = w.q("SELECT name, sql FROM sqlite_master WHERE type = 'trigger' AND tbl_name = 'orders'");
    for (const t of tr) w.sqlite.exec(`DROP TRIGGER "${t.name}"`);
    w.sqlite.prepare(cau).run(id);
    for (const t of tr) w.sqlite.exec(String(t.sql));
  };
  for (const cau of ["UPDATE orders SET delivered_at = '2026-12-25T01:00:00.000Z', delivered_by = 's1' WHERE id = ?", "UPDATE orders SET completed_at = '2026-12-25T02:00:00.000Z', completed_by = 's1' WHERE id = ?"]) {
    datThang(cau);
    for (const them of [{}, so(0, 0), so(500_000, 550_000), { bookerPartyId: BEN, customerName: "Khách Khác" }]) await khongGhi(w, id, () => doi(w, id, them), "order_delivered");
  }
});
