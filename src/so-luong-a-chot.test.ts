// ADR-0283 Đ5–Đ8, Đ12, ADR-0287 mục 7 (lát L5): bước chốt ghi thẳng, «Hoàn thành», Phiếu công nợ sau chốt của đơn theo luật sổ mới. Đáp án lấy ở mục 3 của bản đề xuất B và ví dụ 3 của
// ADR-0284. Qua ứng dụng thật (SQLite tạm). Bất biến kiểm ở MỌI lần chốt (`chot`): số dư sổ của bên đặt sau lô = Công nợ còn lại đọc sát trước lô = Công nợ còn lại của Phiếu sau lô. Tên là GIẢ.
import { test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import {
  ADM, BEN, DT, HDV, KT, KT2, NCC, ORG, SALES, capHanMuc, datMocSo, dauSo, demGhi, dichVuDau, dongSo, donA, donB, dung, dvCoPhi, dvMau, ghiNop, ghiThay, khoanCuoi, loi, ngayVN, nopThang, phieu, phieuDu, phuTrach,
  suaSoKhach, thu, xacNhanNop, xacNhanTienMat,
} from "../tests/audit/cua-ve-han-muc-khung.mjs";
import { seedStaff } from "../tests/audit/harness.mjs";
import { CHU_SO_MOI } from "./shared/so-luong-a-chu.ts";
import { cauVuotCongNo } from "./shared/cong-no-dai-ly.ts";
import { cauSauHoanKhach } from "./shared/can-thu-khach.ts";
import { lyDoChuaGiaoDuoc, soSauChot, type TinhTrangThuongMai } from "./modules/billing/rules.ts";

type W = Awaited<ReturnType<typeof dung>>;
const HOM_NAY = ngayVN(0);
const dvHomNay = (ma = "ZC1") => ({ ...dvMau(ma), departDate: HOM_NAY });
const buoc = (w: W, id: string, ten: "delivered" | "completed", as = KT, body: unknown = {}) => w.call("POST", `/api/orders/${id}/${ten}`, { as, body });
/** Số dư sổ giữa một bên và Công ty ở đơn, mọi loại dòng (dương = bên đó nợ Công ty). */
const soDu = (w: W, id: string, ben = BEN) => dongSo(w, id).filter((d: any) => d.ben === ben).reduce((s: number, d: any) => s + d.so, 0);
const benSo = async (w: W, ben = BEN) => {
  const r = (await w.call("GET", `/api/ledger/ben/${ben}`, { as: KT })).json;
  return Object.fromEntries((["dangGiu", "congTyNo", "nopTruoc"] as const).map((k) => [k, (r[k]?.don ?? []).map((d: any) => d.soTien)]).filter(([, v]) => (v as number[]).length > 0));
};
const khachDaTra = async (w: W, id: string, them: Record<string, unknown>) => {
  const o = (await w.call("GET", `/api/orders/${id}`, { as: SALES })).json.order;
  const r = await w.call("PUT", `/api/orders/${id}/tien-khach`, { as: SALES, body: { ...them, expectedUpdatedAt: o.updatedAt } });
  assert.equal(r.status, 200, r.text);
};
const lyGiu = async (w: W, id: string, as = KT) => (await w.call("GET", `/api/orders/${id}/payments`, { as })).json.lyDoChuaGiao;
/** Chốt được, kèm bất biến lệch 0 đồng; trả các dòng sổ MỚI của lô. */
async function chot(w: W, id: string, as = KT) {
  const truoc = (await phieu(w, id))!;
  const [dong, dem] = [dongSo(w, id).length, demGhi(w, id)];
  const t = (await w.call("GET", `/api/orders/${id}/payments`, { as })).json;
  assert.deepEqual([t.lyDoChuaGiao, t.coTheGiao, t.mayGhiKhachDaTra], [null, true, 0], "màn: bấm được, máy không ghi gì về tiền khách");
  const r = await buoc(w, id, "delivered", as);
  assert.equal(r.status, 200, r.text);
  const sau = (await phieu(w, id))!;
  assert.equal(soDu(w, id), truoc.conLai, "số dư sổ sau lô = Công nợ còn lại đọc sát trước lô");
  assert.deepEqual(sau, truoc, "Phiếu không nhảy số ở bước chốt");
  assert.deepEqual([demGhi(w, id).thu, demGhi(w, id).nop], [dem.thu, dem.nop], "không khoản thu, khoản nộp nào do máy ghi");
  return dongSo(w, id).slice(dong);
}
async function nopDu(w: W, id: string, so: number, ghi = ghiThay) {
  const g = await ghi(w, id, so, 0);
  assert.equal(g.status, 201, g.text);
  const x = await xacNhanNop(w, id);
  assert.equal(x.status, 200, x.text);
}
const chan = async (w: W, id: string, as = KT) => {
  const truoc = demGhi(w, id);
  const man = await lyGiu(w, id, as);
  const l = loi(await buoc(w, id, "delivered", as));
  assert.deepEqual([l.status, l.ma], [409, "not_deliverable"], String(l.cau));
  assert.equal(man.cau, l.cau, "màn và lệnh nói cùng một lý do");
  assert.deepEqual(demGhi(w, id), truoc, "bị chặn thì không ghi gì");
  assert.equal(w.q("SELECT delivered_at AS d FROM orders WHERE id = ?", id)[0].d, null);
  return man as { ma: string; cau: string; aiXuLy: string };
};
/** Bản chụp hoa hồng chỉ-thêm: sửa thẳng (gỡ lớp chặn của RIÊNG bảng đó) để dựng dữ liệu mà lệnh thật khó tạo. */
function suaBanChup(w: W, id: string, dat: string, ...ts: unknown[]): void {
  for (const t of w.q("SELECT name FROM sqlite_master WHERE type = 'trigger' AND tbl_name = 'ord_service_terms'")) w.sqlite.exec(`DROP TRIGGER ${t.name}`);
  w.sqlite.prepare(`UPDATE ord_service_terms SET ${dat} WHERE order_id = ?`).run(...ts, id);
}
/** Người khác ghi chen giữa lúc máy chủ đọc và lúc ghi lô chốt. */
function chenTruocLo(w: W, re: RegExp, truoc: () => void): void {
  const goc = w.env.DB.batch;
  w.env.DB.batch = async (stmts: { sql: string }[]) => { if (stmts.some((s) => re.test(s.sql))) { w.env.DB.batch = goc; truoc(); } return goc(stmts); };
}

for (const [ten, lap, ghi] of [["đối tác tự lập", donA, ghiNop], ["văn phòng lập hộ", donB, ghiThay]] as const) {
  test(`3.1 — ${ten}: chốt thêm ĐÚNG một dòng nghĩa vụ 997.500, số dư 0, không hoa hồng, không khoản máy ghi; Hoàn thành bấm được dù sổ không có đồng tiền khách nào`, async () => {
    const w = await dung();
    await datMocSo(w);
    const id = await lap(w, { declaredDeposit: 500_000 }, [dvHomNay()]);
    phuTrach(w, id);
    assert.match((await chan(w, id)).cau, /Đối tác còn nợ Tour Đảo 997\.500 ₫/);
    await nopDu(w, id, 997_500, ghi);
    assert.deepEqual(await benSo(w), { nopTruoc: [997_500] });
    assert.deepEqual(await chot(w, id, HDV), [{ loai: "MUA_GIA_DAI_LY", ben: BEN, so: 997_500 }]);
    assert.deepEqual(await phieu(w, id), { tong: 997_500, daThu: 997_500, conLai: 0 });
    assert.deepEqual([await benSo(w), demGhi(w, id).thu], [{}, 0], "không còn hàng ở Sổ công nợ");
    assert.deepEqual(w.q("SELECT due_snapshot AS due, gross_snapshot AS gross FROM bil_posting WHERE order_id = ? AND kind_code = 'DELIVERED'", id).map((r: any) => [r.due, r.gross]), [[1_050_000, 1_050_000]]);
    const t = (await w.call("GET", `/api/orders/${id}/payments`, { as: KT })).json;
    assert.deepEqual([t.lyDoChuaHoanThanh, t.coTheHoanThanh], [null, true], "màn: nút Hoàn thành sáng");
    const h = await buoc(w, id, "completed");
    assert.equal(h.status, 200, h.text);
    assert.equal((await phieu(w, id))!.conLai, 0);
  });
}

test("3.2 — có phí đưa đón: nghĩa vụ 900.000 (không gồm phí đã ghi lúc xác nhận), sổ về 0", async () => {
  const w = await dung({ phi: true, tyLeBp: 1000 });
  await datMocSo(w);
  const id = await donB(w, {}, [dvCoPhi(25_000)]);
  w.sqlite.prepare("UPDATE order_service SET depart_date = ? WHERE order_id = ?").run(HOM_NAY, id);
  await nopDu(w, id, 950_000);
  assert.equal(soDu(w, id), -900_000);
  assert.deepEqual(await chot(w, id), [{ loai: "MUA_GIA_DAI_LY", ben: BEN, so: 900_000 }]);
  assert.deepEqual(await phieu(w, id), { tong: 950_000, daThu: 950_000, conLai: 0 });
  assert.equal((await buoc(w, id, "completed")).status, 200);
});

test("3.3 — hướng dẫn viên thu hộ 1.000.000: nghĩa vụ 900.000 và thu hộ 1.000.000, sổ −50.000; Công ty trả 50.000 thì Phiếu có dòng «đã trả lại»; Hoàn thành chặn tới khi hướng dẫn viên nộp", async () => {
  const w = await dung({ phi: true, tyLeBp: 1000 });
  await datMocSo(w);
  const id = await donB(w, {}, [dvCoPhi(25_000)]);
  w.sqlite.prepare("UPDATE order_service SET depart_date = ? WHERE order_id = ?").run(HOM_NAY, id);
  phuTrach(w, id);
  assert.equal((await thu(w, id, HDV, 1_000_000, "toi")).status, 201);
  assert.equal((await chan(w, id)).ma, "reconciling", "tiền mặt còn chờ Kế toán (ADR-0287 mục 7)");
  assert.equal((await xacNhanTienMat(w, khoanCuoi(w, id))).status, 200);
  assert.equal((await phieu(w, id))!.conLai, -50_000);
  assert.deepEqual(await chot(w, id), [{ loai: "MUA_GIA_DAI_LY", ben: BEN, so: 900_000 }, { loai: "THU_HO", ben: BEN, so: -1_000_000 }]);
  assert.deepEqual([soDu(w, id), await benSo(w), "daTraLai" in (await phieuDu(w, id))], [-50_000, { congTyNo: [50_000] }, false]);
  const tra = (so: number) => w.call("POST", "/api/ledger/settlements", { as: KT, body: { chieu: "tra", partyId: BEN, phanBo: [{ orderId: id, soTien: so }] } });
  assert.equal(loi(await tra(50_001)).ma, "settlement_exceeds_owed");
  assert.equal((await tra(50_000)).status, 201);
  const p = await phieuDu(w, id);
  assert.deepEqual([p.tong, p.daThu, p.daTraLai, p.conLai, soDu(w, id)], [950_000, 1_000_000, 50_000, 0, 0]);
  assert.match(loi(await buoc(w, id, "completed")).cau, /Nam HDV còn 1\.000\.000 ₫ chưa nộp/);
  assert.equal((await nopThang(w, id, 1_000_000, `pty-${HDV}`)).status, 201);
  assert.equal((await buoc(w, id, "completed")).status, 200);
  assert.equal((await phieu(w, id))!.conLai, 0, "hướng dẫn viên nộp tiền không đổi số của đối tác");
});

test("3.5 — bớt khách sau khi đã chuyển đủ: nghĩa vụ 498.750, sổ −498.750, «Công ty nợ 498.750 ₫»", async () => {
  const w = await dung();
  await datMocSo(w);
  const id = await donB(w, {}, [dvHomNay()]);
  await nopDu(w, id, 997_500);
  assert.ok((await suaSoKhach(w, id, dichVuDau(w, id), { adult: 1 })).status < 300);
  assert.equal((await phieu(w, id))!.conLai, -498_750);
  assert.deepEqual(await chot(w, id), [{ loai: "MUA_GIA_DAI_LY", ben: BEN, so: 498_750 }]);
  assert.deepEqual([await benSo(w), (await phieu(w, id))!], [{ congTyNo: [498_750] }, { tong: 498_750, daThu: 997_500, conLai: -498_750 }]);
  assert.equal((await buoc(w, id, "completed")).status, 200, "khoản Công ty còn nợ không chặn Hoàn thành");
});

test("còn phải thu hộ 550.000 thì chưa chốt, kể cả khi đối tác đã chuyển đủ 997.500; chưa chuyển thì lý do «còn nợ» đứng trước; hạ số nhờ thu hộ hoặc thu đủ thì chốt được", async () => {
  const lap = async () => {
    const w = await dung({ checkin: true });
    await datMocSo(w);
    const id = await donB(w, { traLucCheckin: true, declaredDeposit: 500_000, nhoThuHo: 550_000, daXemThuHo: true }, [dvHomNay()]);
    phuTrach(w, id);
    assert.equal((await chan(w, id)).ma, "underpaid");
    await nopDu(w, id, 997_500);
    const l = await chan(w, id);
    assert.deepEqual([l.ma, l.cau], ["collect_pending", CHU_SO_MOI.chotConThuHo("550.000 ₫")]);
    return { w, id };
  };
  const a = await lap();
  assert.equal((await chan(a.w, a.id, HDV)).ma, "collect_pending");
  await khachDaTra(a.w, a.id, { nhoThuHo: 0 });
  assert.deepEqual(await chot(a.w, a.id), [{ loai: "MUA_GIA_DAI_LY", ben: BEN, so: 997_500 }]);
  const b = await lap();
  assert.equal((await thu(b.w, b.id, HDV, 550_000, "toi")).status, 201);
  assert.equal((await chan(b.w, b.id)).ma, "reconciling", "đã thu nhưng Kế toán chưa xác nhận");
  assert.equal((await xacNhanTienMat(b.w, khoanCuoi(b.w, b.id))).status, 200);
  assert.deepEqual(await chot(b.w, b.id), [{ loai: "MUA_GIA_DAI_LY", ben: BEN, so: 997_500 }, { loai: "THU_HO", ben: BEN, so: -550_000 }]);
  assert.deepEqual(await benSo(b.w), { congTyNo: [550_000] });
});

test("ca bớt khách của B mục 10: đã trả đối tác 500.000, nhờ thu 550.000, bớt còn 525.000, đã thu 25.000 ⇒ không bị chặn vì thu hộ", async () => {
  const w = await dung({ checkin: true });
  await datMocSo(w);
  const id = await donB(w, { traLucCheckin: true, declaredDeposit: 500_000, nhoThuHo: 550_000, daXemThuHo: true }, [dvHomNay()]);
  phuTrach(w, id);
  assert.ok((await suaSoKhach(w, id, dichVuDau(w, id), { adult: 1 })).status < 300);
  assert.equal((await thu(w, id, HDV, 25_000, "toi")).status, 201);
  assert.equal((await xacNhanTienMat(w, khoanCuoi(w, id))).status, 200);
  await nopDu(w, id, 473_750);
  assert.deepEqual(await chot(w, id), [{ loai: "MUA_GIA_DAI_LY", ben: BEN, so: 498_750 }, { loai: "THU_HO", ben: BEN, so: -25_000 }]);
  assert.equal(soDu(w, id), 0);
});

test("tiền trả tại quầy nhà cung cấp: thu hộ gồm tiền quầy đã được Kế toán xác nhận; dòng giá vốn như cũ", async () => {
  const w = await dung();
  await datMocSo(w);
  const id = await donB(w, {}, [dvHomNay("ZQ1")]);
  assert.equal((await thu(w, id, SALES, 1_050_000, { nhaCungCapPartyId: NCC })).status, 201);
  assert.equal((await w.call("POST", `/api/ledger/counterparty-receipts/${khoanCuoi(w, id)}/confirm`, { as: KT, body: {} })).status, 200);
  assert.deepEqual(await chot(w, id), [{ loai: "GIA_VON", ben: NCC, so: -840_000 }, { loai: "MUA_GIA_DAI_LY", ben: BEN, so: 997_500 }, { loai: "THU_HO", ben: BEN, so: -1_050_000 }]);
  assert.deepEqual(await benSo(w), { congTyNo: [52_500] });
});

test("bên đặt cũng là nhà cung cấp của đơn: Công ty nợ giá vốn là chuyện khác, không trừ vào Phiếu công nợ với Tour Đảo", async () => {
  const w = await dung();
  w.sqlite.prepare("INSERT INTO pty_party_role (id, party_id, role_type_code, valid_from_date, created_at, updated_at) VALUES ('r-ben-ncc', ?, 'SUPPLIER', '2026-01-01', '2026-10-01T00:00:00.000Z', '2026-10-01T00:00:00.000Z')").run(BEN);
  const c = await w.call("POST", "/api/pricing/cung-ung", { as: KT, body: { phamVi: "SERVICE", catalogCode: "ZC1", nguoiBanPartyId: BEN, tyLeMuaBp: 8000, tuNgay: "2026-01-01" } });
  assert.equal(c.status, 201, c.text);
  await datMocSo(w);
  const id = await donB(w, {}, [dvHomNay()]);
// Hai vai một hồ sơ: máy không tự chọn mức, Kế toán ghi tay mức 5 %.
  const m = await w.call("POST", `/api/orders/${id}/thuong-mai/${dichVuDau(w, id)}`, { as: KT, body: { lyDo: "Ghi tay mức hoa hồng cho đơn", hoaHong: { kieu: "RATE", tyLeBp: 500 } } });
  assert.ok(m.status < 300, m.text);
  await nopDu(w, id, 997_500);
  const truoc = await phieu(w, id);
  const c2 = await buoc(w, id, "delivered");
  assert.equal(c2.status, 200, c2.text);
  assert.deepEqual([await phieu(w, id), soDu(w, id)], [truoc, -840_000], "Phiếu vẫn 0; sổ ghi riêng Công ty nợ giá vốn 840.000");
});

test("bản chụp ghi hoa hồng cho bên khác bên đặt: chặn bằng câu của ADR-0283 Đ12, Kế toán xử lý", async () => {
  const w = await dung();
  await datMocSo(w);
  const id = await donB(w, {}, [dvHomNay()]);
  await nopDu(w, id, 997_500);
  suaBanChup(w, id, "beneficiary_party_id = ?", NCC);
  const l = await chan(w, id);
  assert.deepEqual([l.ma, l.cau, l.aiXuLy], ["beneficiary_mismatch", "Hoa hồng của đơn đang ghi cho bên khác bên đặt — Kế toán lấy lại hoa hồng theo bảng mức.", "Kế toán"]);
});

test("còn khoản thu chưa vào «Đã thu» (nhân viên thu hộ là người của tổ chức đặt đơn, chưa nộp): chưa chốt; người đó nộp xong thì chốt, thu hộ đúng bằng tổng khoản thu", async () => {
  const w = await dung();
  w.sqlite.prepare("INSERT INTO pty_party_relationship (id, from_party_id, to_party_id, relationship_type_code, valid_from_date, created_at, updated_at) VALUES ('lk-sales', ?, ?, 'MEMBER_OF', '2026-10-01', '2026-10-01T00:00:00.000Z', '2026-10-01T00:00:00.000Z')").run(`pty-${SALES}`, ORG);
  await datMocSo(w);
  const id = await donB(w, {}, [dvHomNay()], ORG);
  assert.equal(dauSo(w, id), 1);
  assert.equal((await thu(w, id, SALES, 300_000, "toi")).status, 201);
  assert.equal((await xacNhanTienMat(w, khoanCuoi(w, id))).status, 200);
  assert.equal((await phieu(w, id))!.conLai, 997_500, "tiền người phía đối tác cầm chưa phải tiền đã về");
  const l = await chan(w, id);
  assert.deepEqual([l.ma, l.cau, l.aiXuLy], ["receipt_uncounted", CHU_SO_MOI.chotConKhoanChuaTinh("300.000 ₫"), "Kế toán"]);
  assert.equal((await nopThang(w, id, 300_000, `pty-${SALES}`)).status, 201);
  await nopDu(w, id, 697_500);
  assert.equal((await buoc(w, id, "delivered")).status, 200);
  assert.deepEqual(dongSo(w, id).slice(-2), [{ loai: "MUA_GIA_DAI_LY", ben: ORG, so: 997_500 }, { loai: "THU_HO", ben: ORG, so: -300_000 }]);
  assert.deepEqual([soDu(w, id, ORG), await phieu(w, id)], [0, { tong: 997_500, daThu: 997_500, conLai: 0 }]);
});

test("khách và đối tác cùng trả một đơn (lời chủ 25/12/2026): Kế toán xác nhận được khoản nộp đã ghi dù vượt; chưa xem số vượt thì từ chối kèm số; phần vượt là «Nộp trước», chốt xong là «Công ty nợ»", async () => {
  const w = await dung();
  await datMocSo(w);
  const id = await donB(w, {}, [dvHomNay()]);
  phuTrach(w, id);
  assert.equal((await ghiThay(w, id, 997_500, 0)).status, 201);
  assert.equal("vuotCongNo" in (await phieuDu(w, id)).nop.khoan[0], false, "chưa vượt thì không có số vượt");
  assert.equal((await thu(w, id, HDV, 1_050_000, "toi")).status, 201);
  assert.equal((await xacNhanTienMat(w, khoanCuoi(w, id))).status, 200);
  assert.equal((await phieu(w, id))!.conLai, -52_500);
  assert.equal((await phieuDu(w, id)).nop.khoan[0].vuotCongNo, 997_500);
  assert.equal("vuotCongNo" in (await phieuDu(w, id, DT)).nop.khoan[0], false, "đối tác không nhận cờ của Kế toán");
  const truoc = demGhi(w, id);
  const chua = loi(await xacNhanNop(w, id));
  assert.deepEqual([chua.status, chua.ma, chua.cau], [409, "nop_vuot_chua_xem", `${CHU_SO_MOI.nopVuotThem("52.500 ₫", "997.500 ₫", "1.050.000 ₫")} ${CHU_SO_MOI.nopVuotTaiLai}`]);
  assert.deepEqual(demGhi(w, id), truoc);
  const x = await xacNhanNop(w, id, KT, { vuotDaXem: 997_500 });
  assert.equal(x.status, 200, x.text);
  assert.equal((await phieu(w, id))!.conLai, -1_050_000);
  assert.deepEqual(await benSo(w), { nopTruoc: [997_500] });
  assert.deepEqual(await chot(w, id), [{ loai: "MUA_GIA_DAI_LY", ben: BEN, so: 997_500 }, { loai: "THU_HO", ben: BEN, so: -1_050_000 }]);
  assert.deepEqual(await benSo(w), { congTyNo: [1_050_000] });
});

test("trần lúc GHI khoản nộp giữ nguyên ở đơn dấu 1; số vượt gửi lên sai số máy tính thì từ chối; đơn dấu 0 vẫn không xác nhận vượt được dù gửi số vượt", async () => {
  const w = await dung();
  const cu = await donB(w, {}, [dvHomNay()]);
  await datMocSo(w);
  const id = await donB(w, {}, [dvHomNay()]);
  assert.equal(loi(await ghiThay(w, id, 997_501, 0)).ma, "nop_vuot_tran");
  for (const d of [cu, id]) {
    phuTrach(w, d);
    assert.equal((await ghiThay(w, d, 400_000)).status, 201);
    assert.equal((await thu(w, d, KT, 700_000, "toi")).status, 201);
  }
  assert.equal(loi(await xacNhanNop(w, id, KT2, { vuotDaXem: 1 })).ma, "nop_vuot_chua_xem");
  assert.equal(loi(await xacNhanNop(w, cu, KT2, { vuotDaXem: 102_500 })).ma, "nop_vuot_cong_no");
  assert.equal((await xacNhanNop(w, id, KT2, { vuotDaXem: 102_500 })).status, 200);
  assert.equal((await phieu(w, id))!.conLai, -102_500);
});

test("sau chốt số của đơn đọc từ sổ: điều chỉnh có duyệt làm đối tác nợ thêm ⇒ Phiếu còn 100.000, Hoàn thành chặn; đối tác nộp thêm thì qua", async () => {
  const w = await dung();
  await datMocSo(w);
  const id = await donB(w, {}, [dvHomNay()]);
  await nopDu(w, id, 997_500);
  await chot(w, id);
  const ct = String(w.q("SELECT party_id AS p FROM v_pty_owner_company LIMIT 1")[0].p);
  const y = await w.call("POST", "/api/ledger/adjustments", { as: KT, body: { loai: "dieu_chinh", orderId: id, benNo: BEN, benDuocNo: ct, soTien: 100_000, loaiDong: "REFUND", lyDo: "Đối tác phải trả thêm 100.000" } });
  assert.equal(y.status, 201, y.text);
  assert.equal((await w.call("POST", `/api/ledger/adjustment-requests/${y.json.yeuCauId}/approve`, { as: KT2 })).status, 201);
  assert.deepEqual(await phieu(w, id), { tong: 997_500, daThu: 897_500, conLai: 100_000 }, "ba số vẫn cộng đúng; không gọi là «đã trả lại»");
  assert.equal("daTraLai" in (await phieuDu(w, id)), false);
  const t = (await w.call("GET", `/api/orders/${id}/payments`, { as: KT })).json;
  assert.deepEqual([t.noDoiTac.no, t.keToan.dangGiu], [100_000, []], "nợ theo sổ không phải «tiền đang giữ»");
  assert.match(loi(await buoc(w, id, "completed")).cau, /Đối Tác Hưởng còn 100\.000 ₫ chưa nộp/);
  await nopDu(w, id, 100_000);
  assert.equal((await phieu(w, id))!.conLai, 0);
  assert.equal((await buoc(w, id, "completed")).status, 200);
});

test("sổ đã có khoản điều chỉnh ngoài Phiếu (hoàn khách ghi cho bên đặt) ⇒ chưa chốt, không để số nợ nhảy ở bước chốt", async () => {
  const w = await dung();
  await datMocSo(w);
  const id = await donB(w, {}, [dvHomNay()]);
  await nopDu(w, id, 997_500);
  const ct = String(w.q("SELECT party_id AS p FROM v_pty_owner_company LIMIT 1")[0].p);
  const dc = async (no: string, co: string) => {
    const y = await w.call("POST", "/api/ledger/adjustments", { as: KT, body: { loai: "dieu_chinh", orderId: id, benNo: no, benDuocNo: co, soTien: 40_000, loaiDong: "REFUND", lyDo: "Đối tác trả hộ khách 40.000" } });
    assert.equal(y.status, 201, y.text);
    assert.equal((await w.call("POST", `/api/ledger/adjustment-requests/${y.json.yeuCauId}/approve`, { as: KT2 })).status, 201);
  };
  await dc(ct, BEN);
  const l = await chan(w, id);
  assert.deepEqual([l.ma, l.cau], ["ledger_mismatch", CHU_SO_MOI.chotSoLech("40.000 ₫")]);
  await dc(BEN, ct);
  await chot(w, id);
});

test("đơn Trả sau theo luật sổ mới chốt như đơn thường; không hỏi cọc còn ở tay đối tác, không hỏi khách trả dư", async () => {
  const w = await dung();
  await datMocSo(w);
  assert.equal((await capHanMuc(w, BEN, 2_000_000)).status, 201);
  const id = await donB(w, { paymentTerm: "CREDIT", declaredDeposit: 500_000 }, [dvHomNay()]);
  assert.equal((await thu(w, id, KT, 1_100_000, "cong_ty")).status, 201, "phía Tour Đảo lỡ thu quá giá bán");
  assert.deepEqual(await chot(w, id), [{ loai: "MUA_GIA_DAI_LY", ben: BEN, so: 997_500 }, { loai: "THU_HO", ben: BEN, so: -1_100_000 }]);
  assert.equal((await buoc(w, id, "completed")).status, 200);
});

test("lệnh chốt kèm khoản thu của người bấm, hoặc kèm số «khách đã trả đối tác» như màn cũ: từ chối, không ghi gì", async () => {
  const w = await dung();
  await datMocSo(w);
  const id = await donB(w, {}, [dvHomNay()]);
  await nopDu(w, id, 997_500);
  const truoc = demGhi(w, id);
  assert.equal(loi(await buoc(w, id, "delivered", KT, { khachDaTraDoiTac: 1_050_000 })).ma, "stale");
  assert.equal(loi(await buoc(w, id, "delivered", KT, { lanThu: { soTien: 52_500, hinhThuc: "CASH", nguoiThu: "toi" } })).status, 409);
  assert.deepEqual(demGhi(w, id), truoc);
});

test("khoản thu chen giữa lúc đọc và lúc ghi lô chốt: cả lô lui, trả «tải lại», không lỗi 500; đơn chưa chốt", async () => {
  const w = await dung();
  await datMocSo(w);
  const id = await donB(w, {}, [dvHomNay()]);
  assert.equal((await thu(w, id, KT, 1_000_000, "toi")).status, 201);
  chenTruocLo(w, /INSERT INTO bil_posting/, () => w.sqlite.prepare(`INSERT INTO bil_payment_receipt (id, order_id, kind_code, amount, collector_party_id, collector_role_code, method_code, stage_code, collected_for_party_id, occurred_date, created_at, created_by, updated_at, updated_by)
    VALUES ('chen', ?, 'CUSTOMER_PAYMENT', 10000, ?, 'STAFF', 'CASH', 'PREPAID', (SELECT party_id FROM v_pty_owner_company LIMIT 1), ?, '2026-12-25T00:00:00.000Z', ?, '2026-12-25T00:00:00.000Z', ?)`).run(id, `pty-${HDV}`, HOM_NAY, HDV, HDV));
  const l = loi(await buoc(w, id, "delivered"));
  assert.deepEqual([l.status, l.ma], [409, "stale"], String(l.cau));
  assert.deepEqual([w.q("SELECT delivered_at AS d FROM orders WHERE id = ?", id)[0].d, dongSo(w, id).some((d: any) => d.loai === "THU_HO")], [null, false]);
});

test("dòng nghĩa vụ và dòng thu hộ không huỷ riêng được bằng «Huỷ dòng sổ» (chỉ đổi qua yêu cầu điều chỉnh có người thứ hai duyệt)", async () => {
  const w = await dung();
  await datMocSo(w);
  const id = await donB(w, {}, [dvHomNay()]);
  assert.equal((await thu(w, id, KT, 1_000_000, "toi")).status, 201);
  await chot(w, id);
  for (const loai of ["MUA_GIA_DAI_LY", "THU_HO"]) {
    const dong = String(w.q("SELECT id FROM bil_debt_line WHERE order_id = ? AND kind_code = ?", id, loai)[0].id);
    assert.equal(loi(await w.call("POST", "/api/ledger/adjustments", { as: KT, body: { loai: "dao_dong", lineId: dong, lyDo: "Thử huỷ riêng một dòng" } })).ma, "commercial_line_needs_approval", loai);
  }
});

test("đối tác giảm giá cho khách: nghĩa vụ vẫn là trọn giá đại lý, không dòng giảm giá; phiếu chốt chụp phải thu sau giảm và giá trước giảm", async () => {
  const w = await dung();
  await datMocSo(w);
  const id = await donB(w, { discount: 50_000 }, [dvHomNay()]);
  await nopDu(w, id, 997_500);
  assert.deepEqual(await chot(w, id), [{ loai: "MUA_GIA_DAI_LY", ben: BEN, so: 997_500 }]);
  assert.deepEqual(w.q("SELECT due_snapshot AS due, gross_snapshot AS gross FROM bil_posting WHERE order_id = ? AND kind_code = 'DELIVERED'", id).map((r: any) => [r.due, r.gross]), [[1_000_000, 1_050_000]]);
});

test("người xem không mở được phiếu công nợ của đơn (đối tác lập đơn, đơn đã đổi sang đối tác khác): lý do giữ không nói số theo giá bán lẻ", async () => {
  const w = await dung();
  await datMocSo(w);
  const id = await donA(w, {}, [dvHomNay()]);
  assert.match((await lyGiu(w, id, DT)).cau, /997\.500 ₫/, "còn là bên đặt: thấy số nợ của mình");
  const o = (await w.call("GET", `/api/orders/${id}`, { as: SALES })).json.order;
  const d = await w.call("PUT", `/api/orders/${id}/booker`, { as: ADM, body: { customerName: o.customerName, customerPhone: o.customerPhone, expectedUpdatedAt: o.updatedAt, bookerPartyId: ORG } });
  assert.equal(d.status, 200, d.text);
  const r = await w.call("GET", `/api/orders/${id}/payments`, { as: DT });
  assert.equal(r.status, 200, r.text);
  assert.deepEqual([r.json.lyDoChuaGiao, r.json.coTheGiao], [null, false]);
  assert.equal((await lyGiu(w, id)).ma, "underpaid", "Kế toán vẫn thấy lý do thật");
  // Tài khoản cũ vừa là Quản trị vừa giữ quyền Đối tác: có quyền bấm bước chốt nhưng không mở được phiếu ⇒ nút không sáng khi máy chưa nói được đối tác còn nợ hay không.
  const LAI = "99999999-9999-4999-8999-999999999901";
  seedStaff(w.sqlite, { id: LAI, phone: "0900000091", name: "Tài Khoản Lai", perms: ["ADMIN", "PARTNER"] });
  const l = (await w.call("GET", `/api/orders/${id}/payments`, { as: LAI })).json;
  assert.deepEqual([l.quyenGiao, l.lyDoChuaGiao, l.coTheGiao], [true, null, false]);
});

test("người của tổ chức đặt đơn đang cầm tiền khách: khoản nộp của tổ chức gồm cả phần đó thì chưa xác nhận được, kẻo Tour Đảo thu hai lần", async () => {
  const w = await dung();
  w.sqlite.prepare("INSERT INTO pty_party_relationship (id, from_party_id, to_party_id, relationship_type_code, valid_from_date, created_at, updated_at) VALUES ('lk-sales', ?, ?, 'MEMBER_OF', '2026-10-01', '2026-10-01T00:00:00.000Z', '2026-10-01T00:00:00.000Z')").run(`pty-${SALES}`, ORG);
  await datMocSo(w);
  const id = await donB(w, {}, [dvHomNay()], ORG);
  assert.equal((await ghiThay(w, id, 997_500, 0)).status, 201);
  assert.equal((await thu(w, id, SALES, 300_000, "toi")).status, 201);
  assert.equal((await xacNhanTienMat(w, khoanCuoi(w, id))).status, 200);
  assert.equal(loi(await xacNhanNop(w, id)).ma, "nop_vuot_tran");
  assert.equal((await nopThang(w, id, 300_000, `pty-${SALES}`)).status, 201);
  assert.equal(loi(await xacNhanNop(w, id)).ma, "nop_vuot_chua_xem", "người đó nộp rồi thì chỉ còn là số vượt");
  assert.equal((await xacNhanNop(w, id, KT, { vuotDaXem: 300_000 })).status, 200);
});

test("đơn hoa hồng bằng cả giá bán: nghĩa vụ 0 thì không ghi dòng 0 đồng; chốt được", async () => {
  const w = await dung({ tyLeBp: 10_000 });
  await datMocSo(w);
  const id = await donB(w, {}, [dvHomNay()]);
  assert.equal((await phieu(w, id))!.conLai, 0);
  assert.deepEqual(await chot(w, id), []);
});

// ---- Sửa sau lượt kiểm L5 (người kiểm độc lập, 25/12/2026) ----
/** Đơn của bên đặt cũng là nhà cung cấp, đã nộp `nopSo` và chốt: Phiếu 0 (hoặc âm), sổ Công ty nợ giá vốn 840.000. */
async function donBenLaNcc() {
  const w = await dung();
  w.sqlite.prepare("INSERT INTO pty_party_role (id, party_id, role_type_code, valid_from_date, created_at, updated_at) VALUES ('r-ben-ncc', ?, 'SUPPLIER', '2026-01-01', '2026-10-01T00:00:00.000Z', '2026-10-01T00:00:00.000Z')").run(BEN);
  assert.equal((await w.call("POST", "/api/pricing/cung-ung", { as: KT, body: { phamVi: "SERVICE", catalogCode: "ZC1", nguoiBanPartyId: BEN, tyLeMuaBp: 8000, tuNgay: "2026-01-01" } })).status, 201);
  await datMocSo(w);
  const id = await donB(w, {}, [dvHomNay()]);
  assert.ok((await w.call("POST", `/api/orders/${id}/thuong-mai/${dichVuDau(w, id)}`, { as: KT, body: { lyDo: "Ghi tay mức hoa hồng cho đơn", hoaHong: { kieu: "RATE", tyLeBp: 500 } } })).status < 300);
  return { w, id };
}
const tra = (w: W, id: string, so: number) => w.call("POST", "/api/ledger/settlements", { as: KT, body: { chieu: "tra", partyId: BEN, phanBo: [{ orderId: id, soTien: so }] } });
const dieuChinh = async (w: W, id: string, no: string, co: string, soTien: number, loaiDong: string) => {
  const y = await w.call("POST", "/api/ledger/adjustments", { as: KT, body: { loai: "dieu_chinh", orderId: id, benNo: no, benDuocNo: co, soTien, loaiDong, lyDo: "Điều chỉnh theo biên bản đối soát" } });
  assert.equal(y.status, 201, y.text);
  assert.equal((await w.call("POST", `/api/ledger/adjustment-requests/${y.json.yeuCauId}/approve`, { as: KT2 })).status, 201);
};
const soPhieu = async (w: W, id: string) => { const p = await phieuDu(w, id); return [p.tong, p.daThu, p.daTraLai ?? 0, p.conLai]; };

test("bên đặt cũng là nhà cung cấp: Công ty trả giá vốn từng phần, trả hết, huỷ lần trả ⇒ Phiếu vẫn 0, không đòi đối tác lần hai, hạn mức không đổi", async () => {
  const { w, id } = await donBenLaNcc();
  assert.equal((await capHanMuc(w, BEN, 2_000_000)).status, 201);
  await nopDu(w, id, 997_500);
  assert.equal((await buoc(w, id, "delivered")).status, 200);
  assert.equal((await tra(w, id, 300_000)).status, 201);
  assert.deepEqual([await soPhieu(w, id), soDu(w, id)], [[997_500, 997_500, 0, 0], -540_000], "trả một phần giá vốn");
  assert.equal(loi(await tra(w, id, 540_001)).ma, "settlement_exceeds_owed");
  assert.equal((await tra(w, id, 540_000)).status, 201);
  assert.deepEqual([await soPhieu(w, id), soDu(w, id)], [[997_500, 997_500, 0, 0], 0], "trả hết giá vốn");
  const hm = (await w.call("GET", "/api/tra-sau/han-muc", { as: KT })).json.danhSach.find((x: any) => x.partyId === BEN);
  assert.equal(hm.dangNo, 0);
  assert.equal(loi(await ghiThay(w, id, 1, 0)).ma, "nop_vuot_tran", "không còn gì để đối tác nộp");
  const dong = String(w.q("SELECT id FROM bil_debt_line WHERE order_id = ? AND kind_code = 'SETTLEMENT' AND amount = 540000", id)[0].id);
  assert.ok((await w.call("POST", "/api/ledger/adjustments", { as: KT, body: { loai: "dao_dong", lineId: dong, lyDo: "Ghi nhầm lần trả này" } })).status < 300);
  assert.deepEqual([await soPhieu(w, id), soDu(w, id)], [[997_500, 997_500, 0, 0], -540_000], "huỷ lần trả giá vốn");
  // Ghi lần trả giá vốn bằng yêu cầu điều chỉnh có duyệt, rồi điều chỉnh ngược: Phiếu cũng không nhúc nhích.
  const ct = String(w.q("SELECT party_id AS p FROM v_pty_owner_company LIMIT 1")[0].p);
  await dieuChinh(w, id, BEN, ct, 540_000, "SETTLEMENT");
  assert.deepEqual([await soPhieu(w, id), soDu(w, id)], [[997_500, 997_500, 0, 0], 0]);
  assert.equal((await buoc(w, id, "completed")).status, 200);
});

test("bên đặt cũng là nhà cung cấp, Phiếu đang âm: Công ty trả thì bù số âm của Phiếu trước, phần vượt mới là giá vốn; huỷ lần trả thì cả hai trở lại", async () => {
  const { w, id } = await donBenLaNcc();
  await nopDu(w, id, 997_500);
  assert.ok((await suaSoKhach(w, id, dichVuDau(w, id), { adult: 1 })).status < 300);
  assert.equal((await buoc(w, id, "delivered")).status, 200);
  assert.deepEqual([await soPhieu(w, id), soDu(w, id)], [[498_750, 997_500, 0, -498_750], -498_750 - 420_000]);
  assert.equal((await tra(w, id, 400_000)).status, 201);
  assert.deepEqual(await soPhieu(w, id), [498_750, 997_500, 400_000, -98_750]);
  assert.equal((await tra(w, id, 200_000)).status, 201);
  assert.deepEqual([await soPhieu(w, id), soDu(w, id)], [[498_750, 997_500, 498_750, 0], -318_750], "98.750 bù Phiếu, 101.250 là giá vốn");
  const dong = String(w.q("SELECT id FROM bil_debt_line WHERE order_id = ? AND kind_code = 'SETTLEMENT' AND amount = 200000", id)[0].id);
  assert.ok((await w.call("POST", "/api/ledger/adjustments", { as: KT, body: { loai: "dao_dong", lineId: dong, lyDo: "Ghi nhầm lần trả này" } })).status < 300);
  assert.deepEqual([await soPhieu(w, id), soDu(w, id)], [[498_750, 997_500, 400_000, -98_750], -98_750 - 420_000]);
});

/** Như `chenTruocLo`, việc chen vào là LỆNH THẬT của người khác. */
function chenLenh(w: W, re: RegExp, truoc: () => Promise<unknown>): void {
  const goc = w.env.DB.batch;
  w.env.DB.batch = async (stmts: { sql: string }[]) => { if (stmts.some((s) => re.test(s.sql))) { w.env.DB.batch = goc; await truoc(); } return goc(stmts); };
}
const CHEN: [string, boolean, (w: W, id: string) => Promise<any>][] = [
  ["«Tôi thu» của Kế toán", false, (w, id) => thu(w, id, KT2, 500_000, "toi")],
  ["«Công ty thu»", false, (w, id) => thu(w, id, KT2, 500_000, "cong_ty")],
  ["hướng dẫn viên báo thu", false, (w, id) => thu(w, id, HDV, 500_000, "toi")],
  ["hướng dẫn viên báo thu rồi Kế toán xác nhận", false, async (w, id) => { const r = await thu(w, id, HDV, 500_000, "toi"); assert.equal(r.status, 201, r.text); return xacNhanTienMat(w, khoanCuoi(w, id), KT2); }],
  ["hoàn tiền cho khách", true, (w, id) => w.call("POST", "/api/ledger/refunds", { as: KT2, body: { orderId: id, soTien: 100_000, hinhThuc: "CASH", nguoiTra: "cong_ty", ghiChu: "Khách bớt dịch vụ" } })],
];
for (const thuHo of [0, 300_000]) {
  for (const [ten, canThuHo, viec] of CHEN) {
    if (canThuHo && thuHo === 0) continue; // chưa thu đồng nào thì không có gì để hoàn
    test(`chen giữa lúc đọc và lúc ghi lô chốt — ${ten}, thu hộ đọc được ${thuHo}: cả lô lui, đơn chưa chốt, khoản của người kia còn nguyên; bấm lại thì vào sổ đủ`, async () => {
      const w = await dung();
      await datMocSo(w);
      const id = await donB(w, {}, [dvHomNay()]);
      phuTrach(w, id);
      await nopDu(w, id, 997_500);
      if (thuHo > 0) assert.equal((await thu(w, id, KT, thuHo, "cong_ty")).status, 201);
      let kqChen: any;
      chenLenh(w, /INSERT INTO bil_posting/, async () => { kqChen = await viec(w, id); });
      const l = loi(await buoc(w, id, "delivered"));
      assert.ok(kqChen.status < 300, kqChen.text);
      assert.deepEqual([l.status, l.ma], [409, "stale"], String(l.cau));
      assert.deepEqual([w.q("SELECT delivered_at AS d FROM orders WHERE id = ?", id)[0].d, Number(w.q("SELECT count(*) AS n FROM bil_posting WHERE order_id = ? AND kind_code = 'DELIVERED'", id)[0].n)], [null, 0], "không mốc chốt, không phiếu");
      if (ten === "hướng dẫn viên báo thu") assert.equal((await xacNhanTienMat(w, khoanCuoi(w, id))).status, 200);
      const rong = Number(w.q("SELECT SUM(CASE WHEN kind_code = 'CUSTOMER_REFUND' THEN -amount ELSE amount END) AS s FROM bil_payment_receipt WHERE order_id = ?", id)[0].s);
      assert.deepEqual(await chot(w, id), [{ loai: "MUA_GIA_DAI_LY", ben: BEN, so: 997_500 }, { loai: "THU_HO", ben: BEN, so: -rong }]);
    });
  }
}

test("hai Kế toán xác nhận hai khoản cùng lúc: người ghi sau phải tải lại, rồi thấy đúng số vượt mới (cả hai chiều)", async () => {
  const lap = async () => {
    const w = await dung();
    await datMocSo(w);
    const id = await donB(w, {}, [dvHomNay()]);
    phuTrach(w, id);
    assert.equal((await ghiThay(w, id, 997_500, 0)).status, 201);
    assert.equal((await thu(w, id, HDV, 997_500, "toi")).status, 201);
    return { w, id, rid: khoanCuoi(w, id) };
  };
  // Kế toán thứ hai xác nhận tiền mặt đúng lúc người thứ nhất đang xác nhận khoản nộp.
  const a = await lap();
  let chen: any;
  chenLenh(a.w, /INSERT INTO bil_remittance_bank_txn/, async () => { chen = await xacNhanTienMat(a.w, a.rid, KT2); });
  const l = loi(await xacNhanNop(a.w, a.id));
  assert.equal(chen.status, 200, chen.text);
  assert.deepEqual([l.status, l.ma, a.w.q("SELECT status_code AS s FROM bil_agent_remittance WHERE order_id = ?", a.id)[0].s], [409, "stale", "PENDING"], String(l.cau));
  assert.equal((await phieuDu(a.w, a.id)).nop.khoan[0].vuotCongNo, 997_500);
  assert.equal((await xacNhanNop(a.w, a.id, KT, { vuotDaXem: 997_500 })).status, 200);
  // Chiều ngược: khoản nộp vào trước tiền mặt.
  const b = await lap();
  chenLenh(b.w, /INSERT INTO bil_receipt_recon/, async () => { chen = await xacNhanNop(b.w, b.id, KT2); });
  const m = loi(await xacNhanTienMat(b.w, b.rid));
  assert.equal(chen.status, 200, chen.text);
  assert.deepEqual([m.status, m.ma, Number(b.w.q("SELECT count(*) AS n FROM bil_receipt_recon WHERE kind_code = 'CONFIRMED'")[0].n)], [409, "stale", 0], String(m.cau));
  const guiThang = (them: object) => b.w.call("POST", `/api/ledger/counterparty-receipts/${b.rid}/confirm`, { as: KT, body: them });
  const c = loi(await guiThang({}));
  assert.deepEqual([c.status, c.ma], [409, "nop_vuot_chua_xem"], "chưa thấy số vượt thì tiền mặt cũng không xác nhận được");
  assert.match(c.cau, /^Khoản này vượt số đối tác còn nợ 997\.500 ₫\./);
  assert.equal(loi(await guiThang({ vuotDaXem: 1 })).ma, "nop_vuot_chua_xem");
  assert.equal((await guiThang({ vuotDaXem: 997_500 })).status, 200);
  assert.equal((await phieu(b.w, b.id))!.conLai, -997_500);
});

test("Kế toán khác ghi «Công ty thu» đúng lúc đang xác nhận khoản nộp ⇒ tải lại; huỷ khoản thu của khách chen vào cũng vậy", async () => {
  for (const viec of ["thu", "huy"] as const) {
    const w = await dung();
    await datMocSo(w);
    const id = await donB(w, {}, [dvHomNay()]);
    assert.equal((await ghiThay(w, id, 997_500, 0)).status, 201);
    if (viec === "huy") assert.equal((await thu(w, id, KT2, 100_000, "cong_ty")).status, 201);
    const rid = viec === "huy" ? khoanCuoi(w, id) : "";
    let chen: any;
    chenLenh(w, /INSERT INTO bil_remittance_bank_txn/, async () => {
      chen = await (viec === "thu" ? thu(w, id, KT2, 100_000, "cong_ty") : w.call("POST", "/api/ledger/adjustments", { as: KT2, body: { loai: "dao_lan_thu", receiptId: rid, lyDo: "Ghi nhầm đơn khác" } }));
    });
    const l = loi(await xacNhanNop(w, id, KT, viec === "huy" ? { vuotDaXem: 100_000 } : {}));
    assert.ok(chen.status < 300, chen.text);
    assert.deepEqual([l.status, l.ma], [409, "stale"], viec);
    assert.equal((await xacNhanNop(w, id, KT, viec === "thu" ? { vuotDaXem: 100_000 } : {})).status, 200);
  }
});

test("luật thuần: giá vốn của bên đặt là nhà cung cấp — điều chỉnh ngược lần trả thì giá vốn nợ lại, Phiếu không đổi; giá vốn giảm sau khi đã trả thì tiền đối tác trả lại không thành tiền nộp", () => {
  let n = 0;
  const d = (kind: string, so: number, postingKind = "DELIVERED") => ({ id: `d${++n}`, kind: kind as never, debtorPartyId: so > 0 ? "dt" : "ct", creditorPartyId: so > 0 ? "ct" : "dt", amount: Math.abs(so), reversesLineId: null, postingKind });
  const dau = [d("SETTLEMENT", -1000, "SETTLEMENT"), d("GIA_VON", -800), d("MUA_GIA_DAI_LY", 1000), d("SETTLEMENT", 800, "SETTLEMENT")];
  const khong = { tong: 1000, daThu: 1000, daTraLai: 0, conLai: 0 };
  assert.deepEqual(soSauChot(dau, "dt", "ct"), khong);
  assert.deepEqual(soSauChot([...dau, d("SETTLEMENT", -300, "ADJUSTMENT")], "dt", "ct"), khong);
  const giam = [...dau, d("GIA_VON", 200, "ADJUSTMENT")];
  assert.deepEqual(soSauChot(giam, "dt", "ct"), khong);
  assert.deepEqual(soSauChot([...giam, d("SETTLEMENT", -200, "SETTLEMENT")], "dt", "ct"), khong);
  assert.deepEqual(soSauChot([...giam, d("SETTLEMENT", -250, "SETTLEMENT")], "dt", "ct"), { tong: 1000, daThu: 1050, daTraLai: 0, conLai: -50 });
});

test("câu báo số vượt: đơn còn nợ hoặc vừa hết nợ thì nói phần vượt; Tour Đảo đang nợ lại sẵn thì nói «nợ thêm» và đúng tổng sau khi xác nhận", () => {
  const vnd = (n: number) => `${n} ₫`;
  assert.equal(cauVuotCongNo(100, 100, vnd), null);
  assert.match(cauVuotCongNo(100, 30, vnd)!, /^Khoản này vượt số đối tác còn nợ 70 ₫\. Xác nhận thì Tour Đảo nợ lại đối tác 70 ₫;/);
  assert.match(cauVuotCongNo(100, 0, vnd)!, /nợ lại đối tác 100 ₫;/);
  assert.match(cauVuotCongNo(100, -50, vnd)!, /^Tour Đảo đang nợ lại đối tác 50 ₫\. Xác nhận khoản này thì nợ thêm 100 ₫, tổng cộng nợ lại 150 ₫;/);
});

const goc = { status: "confirmed" as const, deliveredAt: null, homNay: "2026-12-25", ngayDi: ["2026-12-25"], dichVuThieuNgay: [], thuongMai: { trangThai: "KHONG_NGUOI_HUONG" } as TinhTrangThuongMai, anGiaVon: false, soKhoanDoiChieu: 0, so: { daThu: 0, conLai: 9, du: 0, chuaRo: 0 } };
test("luật thuần: thứ tự lý do ở đơn dấu 1; không đọc cọc trả sau, khách trả dư; vắng phần luật mới thì như cũ", () => {
  const moi = { benHuongKhac: false, chuaTinh: 0, canThu: 0, soLech: 0 };
  const hoi = (them: object, luat: object | null = {}) => lyDoChuaGiaoDuoc({ ...goc, congNoDaiLy: 0, ...them, ...(luat ? { luatMoi: { ...moi, ...luat } } : {}) })?.ma ?? null;
  assert.equal(hoi({}), null);
  assert.equal(hoi({ traSau: true, cocConGiu: 5, so: { ...goc.so, conLai: 0, du: 7 } }), null, "hai điều kiện thuộc tiền của khách đã bỏ");
  assert.equal(hoi({ traSau: true, cocConGiu: 5 }, null), "deposit_held", "đơn dấu 0 giữ nguyên");
  assert.equal(hoi({ so: { ...goc.so, conLai: 0, du: 7 } }, null), "overpaid", "đơn dấu 0 giữ nguyên");
  const tatCa = { benHuongKhac: true, chuaTinh: 1, canThu: 1, soLech: 1 };
  assert.equal(hoi({ congNoDaiLy: 1, soKhoanDoiChieu: 1 }, tatCa), "beneficiary_mismatch");
  assert.equal(hoi({ congNoDaiLy: 1, soKhoanDoiChieu: 1 }, { ...tatCa, benHuongKhac: false }), "reconciling");
  assert.equal(hoi({ congNoDaiLy: 1, so: { ...goc.so, chuaRo: 1 } }, { ...tatCa, benHuongKhac: false }), "unknown_collector");
  assert.equal(hoi({ congNoDaiLy: 1 }, { ...tatCa, benHuongKhac: false }), "receipt_uncounted");
  assert.equal(hoi({ congNoDaiLy: 1 }, { canThu: 1, soLech: 1 }), "ledger_mismatch");
  assert.equal(hoi({ congNoDaiLy: 1 }, { canThu: 1 }), "underpaid");
  assert.equal(hoi({}, { canThu: 1 }), "collect_pending");
  assert.equal(hoi({}, { canThu: null }), "stale", "không đọc được số còn phải thu hộ ⇒ giữ, không đoán là 0");
});

test("luật thuần: số sau chốt cộng đúng từ sổ — Tổng − Đã thu + đã trả lại = số dư; phân định và giá vốn không tính; huỷ lần Công ty trả thì hết «đã trả lại»", () => {
  const d = (id: string, kind: string, so: number, them: object = {}) => ({ id, kind: kind as never, debtorPartyId: so > 0 ? "dt" : "ct", creditorPartyId: so > 0 ? "ct" : "dt", amount: Math.abs(so), reversesLineId: null, postingKind: "DELIVERED", ...them });
  const so = [d("a", "PHI_DUA_DON", 50), d("b", "SETTLEMENT", -100, { postingKind: "SETTLEMENT" }), d("c", "MUA_GIA_DAI_LY", 900), d("e", "THU_HO", -1000), d("f", "GIA_VON", -70), d("g", "ATTRIBUTION", 33)];
  assert.deepEqual(soSauChot(so, "dt", "ct"), { tong: 950, daThu: 1100, daTraLai: 0, conLai: -150 });
  const tra = d("h", "SETTLEMENT", 150, { postingKind: "SETTLEMENT" });
  assert.deepEqual(soSauChot([...so, tra], "dt", "ct"), { tong: 950, daThu: 1100, daTraLai: 150, conLai: 0 });
  assert.deepEqual(soSauChot([...so, tra, d("i", "SETTLEMENT", -150, { postingKind: "REVERSAL", reversesLineId: "h" })], "dt", "ct"), { tong: 950, daThu: 1100, daTraLai: 0, conLai: -150 });
  assert.deepEqual(soSauChot([...so, d("k", "SETTLEMENT", 100, { postingKind: "ADJUSTMENT" })], "dt", "ct"), { tong: 950, daThu: 1000, daTraLai: 0, conLai: -50 });
  assert.deepEqual(soSauChot([...so, d("m", "REFUND", -20, { postingKind: "ADJUSTMENT" })], "dt", "ct"), { tong: 950, daThu: 1120, daTraLai: 0, conLai: -170 });
});

// ---- Lượt sửa giao diện cuối (26/12/2026) ----
test("còn khoản nộp chờ Kế toán thì chưa chốt được, ở cả màn lẫn máy chủ, dù đối tác đã hết nợ; xác nhận hoặc từ chối xong thì chốt được", async () => {
  for (const cach of ["xac-nhan", "tu-choi"] as const) {
    const w = await dung(); await datMocSo(w);
    const id = await donB(w, {}, [dvHomNay()]);
    assert.equal((await ghiThay(w, id, 997_500)).status, 201);
    assert.equal((await thu(w, id, KT2, 1_050_000, "cong_ty")).status, 201); // khách cũng trả đủ: nợ −52.500 mà khoản nộp còn chờ
    const man = async () => (await w.call("GET", `/api/orders/${id}/payments`, { as: KT })).json;
    const cau = CHU_SO_MOI.chotConKhoanNop("997.500 ₫");
    const m = await man();
    assert.deepEqual([m.coTheGiao, m.lyDoChuaGiao.cau, m.lyDoChuaGiao.aiXuLy, m.noDoiTac.no], [false, cau, "Kế toán", -52_500]);
    const truoc = demGhi(w, id);
    assert.deepEqual([loi(await buoc(w, id, "delivered")), demGhi(w, id)], [{ status: 409, ma: "not_deliverable", cau }, truoc]);
    if (cach === "xac-nhan") assert.equal((await xacNhanNop(w, id, KT, { vuotDaXem: 997_500 })).status, 200);
    else {
      const nid = w.q("SELECT id FROM bil_agent_remittance WHERE order_id = ?", id)[0].id;
      const r = await w.call("POST", `/api/orders/${id}/khoan-nop/${nid}/tu-choi`, { as: KT, body: { lyDo: "Không thấy tiền về" } });
      assert.equal(r.status, 200, r.text);
    }
    assert.equal((await man()).coTheGiao, true, cach);
    assert.equal((await buoc(w, id, "delivered")).status, 200, cach);
  }
});

test("đổi đối tác khi khoản nộp cũ còn chờ: khoản đó giữ bước chốt nhưng từ chối được, đơn không kẹt; đơn luật cũ có khoản nộp chờ thì không đổi", async () => {
  const w = await dung();
  const cu = await donB(w, {}, [dvHomNay()]);
  await datMocSo(w);
  const id = await donB(w, {}, [dvHomNay()]);
  assert.equal((await ghiThay(w, id, 100_000)).status, 201);
  const doi = await w.call("PUT", `/api/orders/${id}/booker`, { as: SALES, body: { customerName: "Khách Thử", customerPhone: "0912345678", bookerPartyId: ORG, expectedUpdatedAt: w.q("SELECT updated_at AS u FROM orders WHERE id = ?", id)[0].u } });
  assert.equal(doi.status, 200, doi.text);
  assert.equal((await thu(w, id, KT2, 1_050_000, "cong_ty")).status, 201);
  assert.equal(loi(await buoc(w, id, "delivered")).cau, CHU_SO_MOI.chotConKhoanNop("100.000 ₫"));
  const nid = w.q("SELECT id FROM bil_agent_remittance WHERE order_id = ?", id)[0].id;
  assert.equal((await w.call("POST", `/api/orders/${id}/khoan-nop/${nid}/tu-choi`, { as: KT, body: { lyDo: "Đơn đã đổi đối tác" } })).status, 200);
  assert.equal((await buoc(w, id, "delivered")).status, 200);
  assert.equal((await ghiThay(w, cu, 100_000)).status, 201);
  assert.notEqual((await w.call("GET", `/api/orders/${cu}/payments`, { as: KT })).json.lyDoChuaGiao?.ma, "remittance_pending");
});

test("khách trả dư ở Tour Đảo: số nợ lại đối tác sau khi hoàn đúng bằng số câu trên trang đơn nói trước", async () => {
  const w = await dung(); await datMocSo(w);
  const id = await donB(w, {}, [dvHomNay()]);
  assert.equal((await thu(w, id, KT, 1_050_000, "cong_ty")).status, 201);
  assert.ok((await suaSoKhach(w, id, dichVuDau(w, id), { adult: 1 })).status < 300);
  const doc = async () => { const t = (await w.call("GET", `/api/orders/${id}/payments`, { as: KT })).json; const k = (await w.call("GET", `/api/orders/${id}/tien-khach`, { as: KT })).json.tienKhach.nhomKhach; return { no: t.noDoiTac.no, hoan: k.hoanDu, cho: k.choKeToan }; };
  const vn = (n: number) => `${n.toLocaleString("vi-VN")} ₫`;
  const truoc = await doc();
  assert.deepEqual(truoc, { no: -551_250, hoan: 525_000, cho: 0 });
  assert.match(cauSauHoanKhach(truoc, vn)!, /gồm cả 525\.000 ₫ phải hoàn cho khách\. .*còn nợ lại đối tác 26\.250 ₫\.$/);
  assert.equal((await w.call("POST", "/api/ledger/refunds", { as: KT, body: { orderId: id, soTien: 525_000, hinhThuc: "CASH", nguoiTra: "cong_ty" } })).status, 201);
  assert.deepEqual([await doc(), cauSauHoanKhach(await doc(), vn)], [{ no: -26_250, hoan: 0, cho: 0 }, null]);
});
