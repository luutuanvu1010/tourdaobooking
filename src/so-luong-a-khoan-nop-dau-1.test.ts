// ADR-0283 Đ2 (số khai, đường 4–5), Đ3, Đ4, Đ12 (lát L2): đơn theo luật sổ mới — số khai ở lại trên đơn, lệnh nộp không khai kèm, dòng nộp luôn mang dấu, luôn theo công nợ đại lý.
// Đáp án lấy ở mục 3.1 (bước 1–3) và 3.2 của ADR-0283. Qua ứng dụng thật (SQLite tạm). Tên là GIẢ.
import { test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { BEN, DT, KT, KT2, ORG, SALES, SUP, ADM, datMocSo, dauSo, demGhi, dongSo, donA, donB, donC, dung, dvCoPhi, dvMau, ghiNop, ghiThay, loi, ngayVN, nopThang, phieu, phieuDu, than, thu, tuChoiNop, veMo, xacNhanNop } from "../tests/audit/cua-ve-han-muc-khung.mjs";
import { theoCongNoDaiLy } from "./modules/billing/rules.ts";

type W = Awaited<ReturnType<typeof dung>>;
const khaiTrenDon = (w: W, id: string) => Number(w.q("SELECT declared_deposit AS k FROM orders WHERE id = ?", id)[0].k);

for (const [ten, lap, nop] of [["đối tác tự lập, tự nộp", donA, ghiNop], ["văn phòng lập hộ, ghi thay", donB, ghiThay]] as const) {
  test(`ADR-0283 3.1 bước 1–3 — ${ten}`, async () => {
    const w = await dung();
    await datMocSo(w);
    const id = await lap(w, { declaredDeposit: 500_000 });
    assert.equal(dauSo(w, id), 1);
    assert.deepEqual([demGhi(w, id), khaiTrenDon(w, id)], [{ thu: 0, so: 0, nop: 0 }, 500_000], "xác nhận: không khoản thu, không dòng sổ, số khai ở lại trên đơn");
    assert.equal(Number(w.q("SELECT count(*) AS n FROM audit_log WHERE order_id = ? AND action = 'payment_recorded'", id)[0].n), 0);
    assert.deepEqual(await phieu(w, id), { tong: 997_500, daThu: 0, conLai: 997_500 });
    assert.equal(await veMo(w, id), false);
    const p = await phieuDu(w, id, lap === donA ? DT : SALES);
    assert.deepEqual([p.nop.khachDaTra, p.nop.theoCongNo, p.nop.tran], [0, true, 997_500], "phiếu không đòi khai tiền khách, kể cả khi nộp đủ");
    assert.equal(loi(await nop(w, id, 997_500, 500_000)).ma, "stale", "gửi kèm số khách đã trả ⇒ từ chối");
    assert.deepEqual(demGhi(w, id), { thu: 0, so: 0, nop: 0 });
    const g = await nop(w, id, 997_500, 0);
    assert.equal(g.status, 201, g.text);
    assert.deepEqual(demGhi(w, id), { thu: 0, so: 0, nop: 1 });
    const x = await xacNhanNop(w, id);
    assert.equal(x.status, 200, x.text);
    assert.deepEqual([demGhi(w, id).thu, dongSo(w, id)], [0, [{ loai: "SETTLEMENT", ben: BEN, so: -997_500, dau: 1 }]], "đúng một dòng nộp, mang dấu");
    assert.deepEqual(await phieu(w, id), { tong: 997_500, daThu: 997_500, conLai: 0 });
    assert.equal(await veMo(w, id), true);
    const so = (await w.call("GET", `/api/ledger/ben/${BEN}`, { as: KT })).json;
    assert.deepEqual([so.nopTruoc.don.map((d: any) => d.soTien), so.dangGiu.don, so.congTyNo.don, so.lech], [[997_500], [], [], 0], "Sổ công nợ: «Nộp trước 997.500 ₫»");
  });
}

test("ADR-0283 3.2 — đơn có phí: sổ +50.000; nộp 950.000 ⇒ sổ −900.000, Phiếu còn 0", async () => {
  const w = await dung({ phi: true, tyLeBp: 1000 });
  await datMocSo(w);
  const id = await donB(w, {}, [dvCoPhi(25_000)]);
  assert.deepEqual(dongSo(w, id), [{ loai: "PHI_DUA_DON", ben: BEN, so: 50_000 }]);
  assert.equal((await phieu(w, id))!.conLai, 950_000);
  assert.equal((await ghiThay(w, id, 950_000)).status, 201);
  const x = await xacNhanNop(w, id);
  assert.equal(x.status, 200, x.text);
  assert.deepEqual(dongSo(w, id), [{ loai: "PHI_DUA_DON", ben: BEN, so: 50_000 }, { loai: "SETTLEMENT", ben: BEN, so: -950_000, dau: 1 }]);
  assert.equal(dongSo(w, id).reduce((s: number, d: any) => s + d.so, 0), -900_000);
  assert.equal((await phieu(w, id))!.conLai, 0);
});

test("nộp nhiều lần; từ chối khoản nộp ⇒ sổ không có gì", async () => {
  const w = await dung();
  await datMocSo(w);
  const id = await donA(w);
  assert.equal((await ghiNop(w, id, 400_000)).status, 201);
  assert.equal((await tuChoiNop(w, id)).status, 200);
  assert.deepEqual([demGhi(w, id).thu, demGhi(w, id).so], [0, 0]);
  assert.equal((await ghiNop(w, id, 400_000)).status, 201);
  assert.equal((await xacNhanNop(w, id)).status, 200);
  assert.equal((await ghiNop(w, id, 597_500)).status, 201);
  assert.equal((await xacNhanNop(w, id)).status, 200);
  assert.deepEqual(dongSo(w, id).map((d: any) => [d.loai, d.so, d.dau]), [["SETTLEMENT", -400_000, 1], ["SETTLEMENT", -597_500, 1]]);
  assert.equal(await veMo(w, id), true);
});

test("Đ12 — đơn «kênh thu Tắt, người lập khác bên đặt» mang dấu 1: nộp được, dòng mang dấu (đơn dấu 0 cùng loại vẫn theo luật cũ)", async () => {
  const w = await dung();
  const tat = async () => { const r = await w.call("POST", "/api/kenh-thu-doi-tac", { as: SUP, body: { congTyThu: false } }); assert.ok(r.status < 300, r.text); };
  await tat();
  const cu = await donC(w);
  await datMocSo(w);
  const id = await donC(w);
  assert.deepEqual([dauSo(w, cu), dauSo(w, id)], [0, 1]);
  assert.equal((await phieuDu(w, cu, SALES).catch(() => phieuDu(w, cu))).nop.theoCongNo, false);
  assert.equal((await phieuDu(w, id)).nop.theoCongNo, true);
  const g = await ghiThay(w, id, 997_500, 0, KT);
  assert.equal(g.status, 201, g.text);
  const x = await xacNhanNop(w, id, KT2);
  assert.equal(x.status, 200, x.text);
  assert.deepEqual(dongSo(w, id), [{ loai: "SETTLEMENT", ben: ORG, so: -997_500, dau: 1 }]);
  assert.equal(await veMo(w, id), true);
});

test("hàm thuần: dấu 1 ⇒ luôn theo công nợ, bất kể bản chụp ghi bên khác, chưa chụp, hay kênh thu Tắt; không phải đơn đại lý ⇒ null", () => {
  const phieu = { conLai: 5, bookerPartyId: "dt" };
  const kenh = { dau: 0 as const, nguoiLap: "khac" };
  assert.deepEqual(theoCongNoDaiLy({ phieu, phan: null, kenh, soLuongA: true }), { congNo: 5, benDat: "dt" });
  assert.equal(theoCongNoDaiLy({ phieu, phan: null, kenh, soLuongA: false }), null);
  assert.equal(theoCongNoDaiLy({ phieu: null, phan: null, kenh, soLuongA: true }), null);
});

test("bên đặt đã thôi vai đối tác sau lúc xác nhận: đơn dấu 1 vẫn nộp được và vé vẫn mở theo công nợ", async () => {
  const w = await dung();
  await datMocSo(w);
  const id = await donB(w);
  w.sqlite.prepare("UPDATE pty_party_role SET valid_to_date = '2026-06-01', updated_at = '2026-10-01T00:00:00.000Z' WHERE party_id = ? AND valid_to_date IS NULL").run(BEN);
  assert.equal((await ghiThay(w, id, 997_500, 0)).status, 201);
  assert.equal((await xacNhanNop(w, id)).status, 200);
  assert.equal(await veMo(w, id), true);
});

test("đơn huỷ «lập lại» còn giữ tiền: nháp theo luật mới khai lại được (lưu nháp, sửa nháp) và xác nhận được; nháp luật cũ vẫn bị chặn", async () => {
  const w = await dung();
  const cu = await donA(w, { declaredDeposit: 300_000 });
  const h = await w.call("POST", `/api/orders/${cu}/status`, { as: ADM, body: { status: "cancelled", lyDo: "SAI_THONG_TIN" } });
  assert.equal(h.status, 200, h.text);
  const lapNhap = () => w.call("POST", "/api/orders", { as: DT, body: than({ declaredDeposit: 300_000 }) });
  assert.equal(loi(await lapNhap()).ma, "declared_deposit_reissue_held");
  await datMocSo(w, ngayVN(1));
  assert.equal(loi(await lapNhap()).ma, "declared_deposit_reissue_held", "mốc chưa tới: nháp còn theo luật cũ");
  await datMocSo(w);
  const r = await lapNhap();
  assert.equal(r.status, 201, r.text);
  const o = r.json.order;
  const s = await w.call("PUT", `/api/orders/${o.id}`, { as: DT, body: { ...than({ declaredDeposit: 350_000 }), expectedUpdatedAt: o.updatedAt } });
  assert.equal(s.status, 200, s.text);
  const g = await w.call("POST", `/api/orders/${o.id}/gui-don`, { as: DT, body: {} });
  assert.equal(g.status, 200, g.text);
  assert.deepEqual([dauSo(w, o.id), khaiTrenDon(w, o.id), demGhi(w, o.id)], [1, 350_000, { thu: 0, so: 0, nop: 0 }]);
});

test("cửa «Gửi xác nhận» của văn phòng hỏi đúng dấu dự kiến: đơn huỷ «lập lại» còn giữ tiền thì nháp luật mới gửi được, nháp luật cũ (mốc chưa tới) vẫn bị chặn", async () => {
  const w = await dung();
  const luc = new Date(Date.now() - 1000).toISOString();
  w.sqlite.prepare("INSERT INTO ord_service_confirm_flag (id, scope, code, required, valid_from_at, created_at, updated_at) VALUES ('co', 'SERVICE', 'ZQ1', 1, ?, ?, ?)").run(luc, luc, luc);
  const cu = await donB(w, { declaredDeposit: 300_000 });
  assert.equal((await w.call("POST", `/api/orders/${cu}/status`, { as: ADM, body: { status: "cancelled", lyDo: "SAI_THONG_TIN" } })).status, 200);
  await datMocSo(w);
  const id = (await w.call("POST", "/api/orders", { as: SALES, body: than({ bookerPartyId: BEN, declaredDeposit: 300_000 }, [dvMau("ZQ1")]) })).json.order.id;
  const gui = () => w.call("POST", `/api/orders/${id}/gui-xac-nhan`, { as: SALES, body: {} });
  await datMocSo(w, ngayVN(1));
  assert.equal(loi(await gui()).ma, "declared_deposit_reissue_held", "mốc chưa tới: luật cũ");
  await datMocSo(w);
  const g = await gui();
  assert.equal(g.status, 201, g.text);
});

test("Sổ công nợ ghi trực tiếp «nộp» cho bên đặt đơn dấu 1 chưa có dòng phí ⇒ bị từ chối như cũ (không đường vòng sinh dòng không dấu)", async () => {
  const w = await dung();
  await datMocSo(w);
  const id = await donB(w);
  assert.equal(loi(await nopThang(w, id, 997_500)).ma, "settlement_exceeds_held");
  void thu;
});
