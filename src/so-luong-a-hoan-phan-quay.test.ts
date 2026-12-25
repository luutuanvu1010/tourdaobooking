// Lời chủ 25/12/2026 điểm 4 (cuối kế hoạch; lát L6): Công ty trả lại khách tiền thuộc phần vé mua tại quầy thì hướng dẫn viên KHÔNG thu bù. Kế toán ghi khoản hoàn thuộc phần nào; số cần thu, số
// đã thu hộ, phần chia trên giấy tính theo đó. Đơn luật cũ, khoản hoàn cũ không đổi. Qua ứng dụng thật. Tên là GIẢ.
import { test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { ADM, HDV, KT, NCC, SALES, benKiaDaNhan, datMocSo, demGhi, donB, dung, dvMau, khoanCuoi, loi, phieuDu, phuTrach, thu, xacNhanTienMat } from "../tests/audit/cua-ve-han-muc-khung.mjs";
import { bamChot } from "../tests/audit/so-luong-a-chot-tay.mjs";
import { CHECKS, demViPham } from "../scripts/audit-checks.mjs";
import { tienMatTheoThuCho, daTraTourDao } from "./modules/billing/rules.ts";
import { dongCanThu } from "./shared/can-thu-khach.ts";
import { CHU_SO_MOI } from "./shared/so-luong-a-chu.ts";

type W = Awaited<ReturnType<typeof dung>>;
const vnd = (n: number) => `${String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ".")} ₫`;
const viec = async (w: W, id: string) => dongCanThu((await w.call("POST", "/api/orders/can-thu", { as: HDV, body: { orderIds: [id] } })).json.canThu[id], vnd)[0]!.chu;
const hoan = (w: W, id: string, soTien: number, them: object = {}) => w.call("POST", "/api/ledger/refunds", { as: KT, body: { orderId: id, soTien, hinhThuc: "BANK_TRANSFER", nguoiTra: "cong_ty", ...them } });
const quay = { thuocPhan: { nhaCungCapPartyId: NCC } };
const phan = async (w: W, id: string) => (await w.call("GET", `/api/orders/${id}/receipt`, { as: KT })).json.receipt.phan.map((p: any) => [p.traTaiQuay, p.daTra, p.conLai]);

/** Đơn «Trả lúc check-in»: tour 1.050.000 + vé quầy 1.050.000, nhờ thu hộ `x`; khách đã trả quầy 1.000.000 (đã xác nhận); hướng dẫn viên đã thu hộ 1.050.000 (đã xác nhận). */
async function dungDon(w: W, x = 1_050_000) {
  assert.equal((await w.call("POST", "/api/tra-luc-checkin/dich-vu", { as: ADM, body: { targetKind: "SERVICE", targetCode: "ZQ1", allowed: true } })).status, 200);
  const id = await donB(w, { traLucCheckin: true, nhoThuHo: x }, [dvMau("ZC1"), dvMau("ZQ1")]);
  phuTrach(w, id);
  assert.equal((await thu(w, id, SALES, 1_000_000, { nhaCungCapPartyId: NCC })).status, 201);
  assert.equal((await benKiaDaNhan(w, id)).status, 200);
  assert.equal((await thu(w, id, HDV, 1_050_000, "toi")).status, 201);
  assert.equal((await xacNhanTienMat(w, khoanCuoi(w, id))).status, 200);
  assert.equal(await viec(w, id), "Đã thu hộ đủ 1.050.000 ₫");
  assert.deepEqual((await w.call("GET", `/api/orders/${id}/payments`, { as: KT })).json.keToan.hoanPhanQuay, [{ partyId: NCC, ten: "Quầy mẫu", daTra: 1_000_000 }], "lựa chọn trên màn của Kế toán");
  return id;
}
const mo = async () => { const w = await dung({ checkin: true }); await datMocSo(w); return w; };

test("Công ty hoàn 200.000 thuộc phần vé quầy ⇒ hướng dẫn viên không thu bù, phần quầy trên giấy giảm đúng số đó; huỷ khoản hoàn thì mọi số về như cũ", async () => {
  const w = await mo();
  const id = await dungDon(w);
  assert.deepEqual(await phan(w, id), [[false, 1_050_000, 0], [true, 1_000_000, 50_000]]);
  const r = await hoan(w, id, 200_000, quay);
  assert.equal(r.status, 201, r.text);
  assert.equal(await viec(w, id), "Đã thu hộ đủ 1.050.000 ₫");
  assert.deepEqual(await phan(w, id), [[false, 1_050_000, 0], [true, 800_000, 250_000]]);
  const rid = String(w.q("SELECT id FROM bil_payment_receipt WHERE order_id = ? AND kind_code = 'CUSTOMER_REFUND'", id)[0].id);
  assert.equal((await w.call("POST", "/api/ledger/adjustments", { as: KT, body: { loai: "dao_lan_thu", receiptId: rid, lyDo: "Ghi nhầm khoản hoàn" } })).status, 201);
  assert.deepEqual([await viec(w, id), await phan(w, id)], ["Đã thu hộ đủ 1.050.000 ₫", [[false, 1_050_000, 0], [true, 1_000_000, 50_000]]]);
});

test("Công ty hoàn 200.000 thuộc phần Tour Đảo ⇒ hướng dẫn viên thu lại đúng số đó, phần quầy giữ nguyên", async () => {
  const w = await mo();
  const id = await dungDon(w);
  assert.equal((await hoan(w, id, 200_000, { thuocPhan: "tour_dao" })).status, 201);
  assert.equal(await viec(w, id), "Cần thu của khách: 200.000 ₫ tiền mặt");
  assert.deepEqual(await phan(w, id), [[false, 850_000, 200_000], [true, 1_000_000, 50_000]]);
});

test("đơn có tiền tại quầy mà không nói phần nào ⇒ 400, không ghi gì; quá số khách đã trả cho từng phần, quầy lạ ⇒ 400", async () => {
  const w = await mo();
  const id = await dungDon(w);
  const truoc = demGhi(w, id);
  const tu = async (r: any, cau: string, ma = "invalid_input") => { assert.deepEqual(loi(await r), { status: 400, ma, cau }); assert.deepEqual(demGhi(w, id), truoc); };
  await tu(hoan(w, id, 200_000), CHU_SO_MOI.hoanChonPhan, "can_chon_phan_hoan");
  await tu(hoan(w, id, 1_000_001, quay), CHU_SO_MOI.hoanPhanQuayVuot("1.000.000 ₫"));
  await tu(hoan(w, id, 1_050_001, { thuocPhan: "tour_dao" }), CHU_SO_MOI.hoanPhanTourDaoVuot("1.050.000 ₫"));
  for (const sai of [{ nhaCungCapPartyId: `pty-${HDV}` }, "quay", 5, {}, { nhaCungCapPartyId: 7 }]) await tu(hoan(w, id, 1_000, { thuocPhan: sai }), CHU_SO_MOI.hoanPhanSai);
});

test("quầy tự trả lại khách: máy tự ghi thuộc phần quầy, không hỏi; nói phần khác thì từ chối", async () => {
  const w = await mo();
  const id = await dungDon(w);
  assert.deepEqual(loi(await hoan(w, id, 200_000, { nguoiTra: { partyId: NCC }, thuocPhan: "tour_dao" })).cau, CHU_SO_MOI.hoanPhanSai);
  assert.equal((await hoan(w, id, 200_000, { nguoiTra: { partyId: NCC } })).status, 201);
  assert.equal(await viec(w, id), "Đã thu hộ đủ 1.050.000 ₫");
  assert.deepEqual(await phan(w, id), [[false, 1_050_000, 0], [true, 800_000, 250_000]]);
});

test("đơn luật mới không có tiền tại quầy: không hỏi phần, như trước; đơn luật cũ có tiền tại quầy: không hỏi, dòng ghi ra đúng như trước, gửi phần thì từ chối", async () => {
  const w = await mo();
  const id = await donB(w);
  assert.equal((await thu(w, id, KT, 300_000, "cong_ty")).status, 201);
  assert.equal((await hoan(w, id, 100_000)).status, 201);
  assert.equal("hoanPhanQuay" in (await w.call("GET", `/api/orders/${id}/payments`, { as: KT })).json.keToan, false);
  const w0 = await dung();
  const cu = await donB(w0, {}, [dvMau("ZC1"), dvMau("ZQ1")]);
  assert.equal((await thu(w0, cu, KT, 1_000_000, { nhaCungCapPartyId: NCC })).status, 201);
  assert.deepEqual(loi(await hoan(w0, cu, 100_000, quay)).cau, CHU_SO_MOI.hoanPhanKhongAp);
  assert.equal((await hoan(w0, cu, 100_000)).status, 201);
  const ct = w0.q("SELECT party_id AS p FROM v_pty_owner_company LIMIT 1")[0].p;
  assert.equal(w0.q("SELECT collected_for_party_id AS p FROM bil_payment_receipt WHERE kind_code = 'CUSTOMER_REFUND'")[0].p, ct);
});

test("luật thuần: khoản hoàn thuộc phần quầy không trừ vào tiền phía Tour Đảo, kể cả khi quầy đó không còn bán gì trên đơn", () => {
  const r = (id: string, them: object) => ({ id, kind: "CUSTOMER_PAYMENT", amount: 0, collectorRole: "STAFF", collectorPartyId: "hdv", reversesId: null, collectedForPartyId: "ct", method: "CASH", ...them }) as any;
  const ds = [r("a", { amount: 500 }), r("b", { amount: 300, collectorRole: "SUPPLIER", collectorPartyId: "q", collectedForPartyId: "q" }), r("c", { kind: "CUSTOMER_REFUND", amount: 200, collectorRole: "COMPANY", collectorPartyId: "ct", collectedForPartyId: "q" })];
  assert.deepEqual([...tienMatTheoThuCho(ds, new Set())], [["ct", { mat: 500, cho: 0, khac: 0, hoan: 0 }]]);
  assert.equal(daTraTourDao(ds), 500);
  ds[2].collectedForPartyId = "ct"; // khoản hoàn ghi trước lát L6: luôn mang «thu cho» Công ty
  assert.deepEqual([...tienMatTheoThuCho(ds, new Set())], [["ct", { mat: 500, cho: 0, khac: 0, hoan: 200 }]]);
});

// Chỗ gặp nhau của lát 5 (số thu hộ chụp trên phiếu chốt) và lát 6 (khoản hoàn thuộc phần nào).
for (const [ten, thuocPhan] of [["vé quầy", quay.thuocPhan], ["Tour Đảo", "tour_dao"]] as const) {
  test(`hoàn 50.000 thuộc phần ${ten} trước bước chốt: số thu hộ chụp trên phiếu chốt, dòng thu hộ và Phiếu đều trừ khoản hoàn; Phiếu trước và sau chốt bằng nhau; mọi kiểm dữ liệu sạch`, async () => {
    const w = await mo();
    const id = await dungDon(w);
    assert.equal((await hoan(w, id, 50_000, { thuocPhan })).status, 201);
    if (thuocPhan === "tour_dao") { // còn phải thu hộ 50.000 thì chưa chốt được: hướng dẫn viên thu lại
      await assert.rejects(bamChot(w, id), /Còn 50\.000 ₫ tiền mặt phải thu hộ của khách/);
      assert.equal((await thu(w, id, HDV, 50_000, "toi")).status, 201);
      assert.equal((await xacNhanTienMat(w, khoanCuoi(w, id), KT, { vuotDaXem: 50_000 })).status, 200);
    }
    const rong = thuocPhan === "tour_dao" ? 2_050_000 : 2_000_000;
    const so = async () => { const p = await phieuDu(w, id); return [p.tong, p.daThu, p.conLai]; };
    const truoc = await so();
    assert.equal(truoc[1], rong, "Đã thu trừ khoản hoàn, dù thuộc phần nào");
    assert.equal((await bamChot(w, id)).thuHo, rong);
    assert.equal(w.q("SELECT collected_snapshot AS n FROM bil_posting WHERE order_id = ? AND kind_code = 'DELIVERED'", id)[0].n, rong);
    assert.deepEqual(await so(), truoc);
    for (const c of (CHECKS as any[]).filter((x) => /^R-(BIL|ORD)-LA\d$/.test(x.code))) assert.equal(demViPham(c, w.sqlite.prepare(c.sql.replace(/\s+/g, " ").trim()).all()), 0, c.code);
  });
}
