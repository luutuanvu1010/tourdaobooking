// ADR-0283 Đ9 (lát L6): đơn theo luật sổ mới ĐÃ chốt — sửa khoản thu, hoàn tiền cho khách, «Hoàn tiền, bồi thường» bị từ chối; yêu cầu điều chỉnh nhận hai loại dòng mới. Tên là GIẢ.
// `bamChot` bấm bước chốt thật (lát L5).
import { test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { ADM, BEN, HDV, KT, KT2, NCC, ORG, SALES, SUP, datMocSo, demGhi, dichVuDau, donB, dongSo, dung, khoanCuoi, loi, ngayVN, nopVaXacNhan, phuTrach, suaSoKhach, thu, xacNhanTienMat } from "../tests/audit/cua-ve-han-muc-khung.mjs";
import { bamChot, congTy, goTrigger, soDu } from "../tests/audit/so-luong-a-chot-tay.mjs";
import { CHU_SO_MOI } from "./shared/so-luong-a-chu.ts";

type W = Awaited<ReturnType<typeof dung>>;
const khongGhi = async (w: W, id: string, lam: () => Promise<any>, mong: { status: number; ma: string; cau?: string }, ten = "") => {
  const dem = () => [demGhi(w, id), w.q("SELECT count(*) AS n FROM bil_attribution")[0].n, w.q("SELECT count(*) AS n FROM bil_adjustment_request")[0].n];
  const truoc = dem();
  const l = loi(await lam());
  assert.deepEqual({ status: l.status, ma: l.ma, ...(mong.cau ? { cau: l.cau } : {}) }, mong, ten);
  assert.deepEqual(dem(), truoc, `${ten}: không ghi gì`);
};
/** Đơn luật mới: hướng dẫn viên thu 300.000 (đã xác nhận), đối tác nộp 697.500, đã chốt. */
async function daChot(w: W) {
  const id = await donB(w);
  phuTrach(w, id);
  assert.equal((await thu(w, id, HDV, 300_000, "toi")).status, 201);
  const khoan = khoanCuoi(w, id);
  assert.equal((await xacNhanTienMat(w, khoan)).status, 200);
  await nopVaXacNhan(w, id, "b", 697_500);
  assert.deepEqual(await bamChot(w, id), { nghiaVu: 997_500, thuHo: 300_000 });
  assert.equal(soDu(w, id, BEN), 0);
  return { id, khoan };
}
const mo = async () => { const w = await dung(); await datMocSo(w); return w; };
const dc = (w: W, orderId: string, loaiDong: string, benNo: string, benDuocNo: string, soTien: number, as = KT) =>
  w.call("POST", "/api/ledger/adjustments", { as, body: { loai: "dieu_chinh", orderId, benNo, benDuocNo, soTien, loaiDong, lyDo: "Sửa số đã ghi sau khi chốt" } });
const duyet = (w: W, y: any, as = KT2) => w.call("POST", `/api/ledger/adjustment-requests/${y.json.yeuCauId}/approve`, { as });
const SAU_CHOT = { status: 409, ma: "don_moi_da_chot" };

test("đơn đã chốt: «Sửa khoản thu đã ghi», hoàn tiền cho khách, «Đề nghị hoàn, bồi thường» đều 409 bằng câu rõ, không ghi gì", async () => {
  const w = await mo();
  const { id, khoan } = await daChot(w);
  const sua = () => w.call("POST", "/api/ledger/receipt-replacements", { as: KT, body: { orderId: id, cu: [khoan], moi: [{ soTien: 200_000, hinhThuc: "CASH", nguoiThu: { partyId: `pty-${HDV}` } }], lyDo: "Ghi nhầm số tiền thu" } });
  await khongGhi(w, id, sua, { ...SAU_CHOT, cau: CHU_SO_MOI.sauChotSuaKhoanThu }, "sửa khoản thu");
  await khongGhi(w, id, () => w.call("POST", "/api/ledger/receipt-replacements", { as: KT, body: { orderId: id, cu: [], moi: [{ soTien: 1_000, hinhThuc: "CASH", nguoiThu: "cong_ty" }], lyDo: "Ghi bù khoản thu thiếu" } }), { ...SAU_CHOT, cau: CHU_SO_MOI.sauChotSuaKhoanThu }, "ghi bù khoản thu");
  await khongGhi(w, id, () => w.call("POST", "/api/ledger/refunds", { as: KT, body: { orderId: id, soTien: 100_000, hinhThuc: "CASH", nguoiTra: "cong_ty" } }), { ...SAU_CHOT, cau: CHU_SO_MOI.sauChotHoanKhach }, "hoàn khách");
  await khongGhi(w, id, () => w.call("POST", "/api/ledger/phan-dinh", { as: KT, body: { orderId: id, soTien: 100_000, lyDo: "Khách bị trễ tàu, xin hoàn" } }), { ...SAU_CHOT, cau: CHU_SO_MOI.sauChotHoanKhach }, "đề nghị hoàn, bồi thường");
  await khongGhi(w, id, () => thu(w, id, HDV, 1_000, "toi"), { status: 409, ma: "order_delivered" }, "nhập khoản thu như hôm nay");
});

test("đề nghị đã có sẵn (dữ liệu ghi ngoài đường của mã): không quyết được, không ghi tiền được ở đơn đã chốt", async () => {
  const w = await mo();
  const { id } = await daChot(w);
  const at = "2026-12-25T00:00:00.000Z";
  const chen = (rid: string, buoc: string, dich: string | null, them: object = {}) => {
    const c: Record<string, unknown> = { id: rid, order_id: id, step_code: buoc, target_id: dich, amount: 100_000, reason: "Khách bị trễ tàu, xin hoàn", created_at: at, created_by: KT2, updated_at: at, updated_by: KT2, ...them };
    w.sqlite.prepare(`INSERT INTO bil_attribution (${Object.keys(c).join(",")}) VALUES (${Object.keys(c).map(() => "?").join(",")})`).run(...(Object.values(c) as any[]));
  };
  const [deNghi, quyet] = [crypto.randomUUID(), crypto.randomUUID()];
  goTrigger(w, ["bil_attribution"], () => { chen(deNghi, "REQUEST", null); });
  await khongGhi(w, id, () => w.call("POST", `/api/ledger/phan-dinh/${deNghi}/quyet`, { as: SUP, body: { truongHop: "T8", benChiuPartyId: `pty-${HDV}`, soTien: 100_000, coTienRa: true, lyDo: "Hướng dẫn viên đến trễ" } }), SAU_CHOT, "quyết");
  goTrigger(w, ["bil_attribution"], () => { chen(quyet, "RULING", deNghi, { case_code: "T8", liable_party_id: `pty-${HDV}`, money_out: 1 }); });
  await khongGhi(w, id, () => w.call("POST", `/api/ledger/phan-dinh/${quyet}/ghi`, { as: KT, body: { hinhThuc: "CASH", nguoiTra: "cong_ty" } }), SAU_CHOT, "ghi tiền");
});

test("trước bước chốt: sửa khoản thu và hoàn khách của đơn luật mới vẫn chạy như trước", async () => {
  const w = await mo();
  const id = await donB(w);
  assert.equal((await thu(w, id, KT, 300_000, "cong_ty")).status, 201);
  assert.equal((await w.call("POST", "/api/ledger/receipt-replacements", { as: KT, body: { orderId: id, cu: [khoanCuoi(w, id)], moi: [{ soTien: 200_000, hinhThuc: "CASH", nguoiThu: "cong_ty" }], lyDo: "Ghi nhầm số tiền thu" } })).status, 201);
  assert.equal((await w.call("POST", "/api/ledger/refunds", { as: KT, body: { orderId: id, soTien: 200_000, hinhThuc: "CASH", nguoiTra: "cong_ty" } })).status, 201);
});

test("lớp cơ sở dữ liệu: đơn luật mới đã chốt không nhận khoản thu, khoản trả khách nào, không nhận dòng phân định", async () => {
  const w = await mo();
  const { id } = await daChot(w);
  for (const t of ["bil_receipt_after_delivered"]) w.sqlite.exec(`DROP TRIGGER ${t}`); // đo riêng lớp mới
  const at = "2026-12-25T00:00:00.000Z";
  for (const loai of ["CUSTOMER_PAYMENT", "CUSTOMER_REFUND"]) {
    assert.throws(() => w.sqlite.prepare(`INSERT INTO bil_payment_receipt (id, order_id, kind_code, amount, collector_party_id, collector_role_code, method_code, collected_for_party_id, stage_code, occurred_date, replacement_id, created_at, created_by, updated_at)
      VALUES (?, ?, ?, 1000, ?, 'COMPANY', 'CASH', ?, 'PREPAID', ?, 'lo-thay', ?, 'x', ?)`).run(crypto.randomUUID(), id, loai, congTy(w), congTy(w), ngayVN(0), at, at), /don_moi_da_chot/, loai);
  }
  assert.throws(() => w.sqlite.prepare("INSERT INTO bil_attribution (id, order_id, step_code, amount, reason, created_at, created_by, updated_at) VALUES (?, ?, 'REQUEST', 1000, 'thử lớp dữ liệu', ?, 'x', ?)").run(crypto.randomUUID(), id, at, at), /don_moi_da_chot/);
});

test("điều chỉnh: giảm số đối tác phải trả ⇒ Công ty nợ lại đúng số đó, trả được bằng nút; tăng số đã thu hộ cũng vậy; người thứ hai duyệt", async () => {
  const w = await mo();
  const { id } = await daChot(w);
  const ct = congTy(w);
  const y = await dc(w, id, "MUA_GIA_DAI_LY", ct, BEN, 97_500);
  assert.equal(y.status, 201, y.text);
  assert.equal(soDu(w, id, BEN), 0, "chưa duyệt thì sổ chưa đổi");
  assert.equal(loi(await duyet(w, y, KT)).ma, "adjreq_same_person");
  assert.equal((await duyet(w, y)).status, 201);
  assert.equal(soDu(w, id, BEN), -97_500);
  const c = (await w.call("GET", `/api/ledger/ben/${BEN}`, { as: KT })).json;
  assert.deepEqual(c.congTyNo.don.map((d: any) => [d.orderId, d.soTien, d.traDuoc]), [[id, 97_500, 97_500]]);
  const z = await dc(w, id, "THU_HO", ct, BEN, 50_000);
  assert.equal((await duyet(w, z)).status, 201);
  assert.equal(soDu(w, id, BEN), -147_500);
  assert.deepEqual(dongSo(w, id).slice(-2), [{ loai: "MUA_GIA_DAI_LY", ben: BEN, so: -97_500 }, { loai: "THU_HO", ben: BEN, so: -50_000 }]);
  const ds = (await w.call("GET", "/api/ledger/adjustment-requests", { as: KT })).json.yeuCau;
  assert.deepEqual(ds.map((x: any) => x.loaiDongNhan).sort(), ["Tour Đảo đã thu hộ", "Đối tác phải trả theo giá đại lý"].sort());
  // Tăng số phải trả (chiều đối tác nợ thêm): giảm phần Công ty đang nợ, không vượt số đó.
  assert.equal(loi(await dc(w, id, "MUA_GIA_DAI_LY", BEN, ct, 147_501)).ma, "adjustment_flips_sign");
  assert.equal((await dc(w, id, "MUA_GIA_DAI_LY", BEN, ct, 97_500)).status, 201);
});

test("điều chỉnh hai loại mới: không làm số đã ghi thành âm; chỉ giữa bên đặt và Công ty; đơn chưa chốt, đơn luật cũ thì từ chối; hoa hồng, giảm giá bên đặt chịu vẫn từ chối", async () => {
  const w = await dung();
  const cu = await donB(w);
  await datMocSo(w);
  const chua = await donB(w);
  const { id } = await daChot(w);
  const ct = congTy(w);
  await khongGhi(w, id, () => dc(w, id, "MUA_GIA_DAI_LY", ct, BEN, 997_501), { status: 409, ma: "dieu_chinh_qua_so_da_ghi" }, "giảm quá số phải trả đã ghi");
  await khongGhi(w, id, () => dc(w, id, "THU_HO", BEN, ct, 300_001), { status: 409, ma: "dieu_chinh_qua_so_da_ghi" }, "giảm quá số đã thu hộ");
  assert.equal((await dc(w, id, "THU_HO", BEN, ct, 300_000)).status, 201);
  for (const [a, b] of [[`pty-${HDV}`, ct], [ct, NCC], [BEN, `pty-${HDV}`]] as const) await khongGhi(w, id, () => dc(w, id, "THU_HO", a, b, 1_000), { status: 409, ma: "dieu_chinh_sai_ben" }, `${a} → ${b}`);
  for (const loai of ["MUA_GIA_DAI_LY", "THU_HO"]) {
    await khongGhi(w, chua, () => dc(w, chua, loai, BEN, ct, 1_000), { status: 409, ma: "commercial_before_delivered" }, "chưa chốt");
    await khongGhi(w, cu, () => dc(w, cu, loai, BEN, ct, 1_000), { status: 409, ma: "dieu_chinh_chi_don_moi" }, "đơn luật cũ");
  }
  for (const loai of ["HOA_HONG", "GIAM_GIA_BEN_DAT"]) await khongGhi(w, id, () => dc(w, id, loai, BEN, ct, 1_000), { status: 409, ma: "tien_khach_phia_doi_tac" }, loai);
});

test("hai yêu cầu cùng giảm số phải trả: duyệt cái thứ hai bị chặn khi hai số cộng lại quá số đã ghi", async () => {
  const w = await mo();
  const { id } = await daChot(w);
  const ct = congTy(w);
  const [a, b] = [await dc(w, id, "MUA_GIA_DAI_LY", ct, BEN, 500_000), await dc(w, id, "MUA_GIA_DAI_LY", ct, BEN, 500_000)];
  assert.deepEqual([a.status, b.status], [201, 201]);
  assert.equal((await duyet(w, a)).status, 201);
  assert.equal(loi(await duyet(w, b)).ma, "dieu_chinh_qua_so_da_ghi");
});

test("không «Huỷ dòng sổ» riêng dòng nghĩa vụ, dòng thu hộ: phải qua yêu cầu điều chỉnh có người thứ hai", async () => {
  const w = await mo();
  const { id } = await daChot(w);
  for (const loai of ["MUA_GIA_DAI_LY", "THU_HO"]) {
    const dong = String(w.q("SELECT id FROM bil_debt_line WHERE order_id = ? AND kind_code = ?", id, loai)[0].id);
    await khongGhi(w, id, () => w.call("POST", "/api/ledger/adjustments", { as: KT, body: { loai: "dao_dong", lineId: dong, lyDo: "Thử huỷ riêng dòng" } }), { status: 409, ma: "commercial_line_needs_approval" }, loai);
  }
});

test("câu «đơn đã ở bước …» ở đơn luật mới đã chốt trỏ sang yêu cầu điều chỉnh, không nhắc «Sửa khoản thu đã ghi»: sửa số khách, huỷ, đổi đối tác, ghi khoản thu, huỷ khoản thu, đổi hướng dẫn viên; đơn luật cũ giữ câu cũ", async () => {
  const w = await dung();
  const cu = await donB(w);
  assert.equal((await thu(w, cu, KT, 1_050_000, "cong_ty")).status, 201);
  const khoanCu = khoanCuoi(w, cu);
  await bamChot(w, cu);
  await datMocSo(w);
  const { id, khoan } = await daChot(w);
  const moc = (don: string) => w.q("SELECT updated_at AS u FROM orders WHERE id = ?", don)[0].u;
  const lenh = (don: string, k: string): [string, () => Promise<any>][] => [
    ["sửa số khách", () => suaSoKhach(w, don, dichVuDau(w, don), { adult: 1 })],
    ["huỷ", () => w.call("POST", `/api/orders/${don}/status`, { as: ADM, body: { status: "cancelled", lyDo: "KHACH_DOI_Y" } })],
    ["đổi đối tác", () => w.call("PUT", `/api/orders/${don}/booker`, { as: SALES, body: { customerName: "Khách Thử", customerPhone: "0912345678", bookerPartyId: ORG, expectedUpdatedAt: moc(don) } })],
    ["ghi khoản thu", () => thu(w, don, KT, 1_000, "cong_ty")],
    ["huỷ khoản thu", () => w.call("POST", "/api/ledger/adjustments", { as: KT, body: { loai: "dao_lan_thu", receiptId: k, lyDo: "Ghi nhầm khoản thu" } })],
    ["đổi hướng dẫn viên", () => w.call("PUT", `/api/orders/${don}/handler`, { as: ADM, body: { staffId: HDV } })],
  ];
  for (const [ten, goi] of lenh(id, khoan)) {
    const l = loi(await goi());
    assert.equal(l.status, 409, `${ten}: ${l.cau}`);
    assert.ok(l.cau.endsWith(CHU_SO_MOI.sauChotDuongSua) && !/Sửa khoản thu đã ghi/.test(l.cau), `${ten}: ${l.cau}`);
  }
  for (const [ten, goi] of lenh(cu, khoanCu)) {
    const l = loi(await goi());
    assert.equal(l.status, 409, `${ten}: ${l.cau}`);
    assert.match(l.cau, /“Sửa khoản thu đã ghi”\.$/, `đơn cũ, ${ten}`);
  }
});
