// ADR-0287 (lát L2): tiền mặt nhân viên thu hộ ở đơn theo luật sổ mới — vé mở ngay, sổ chờ Kế toán xác nhận. Đáp án lấy ở bảng «Ví dụ xong khi» của ADR (dòng 1–6).
// Qua ứng dụng thật (SQLite tạm). Chữ trên màn hướng dẫn viên và biên nhận là việc của lát L4. Tên là GIẢ.
import { test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { ADM, BEN, HDV, KT, KT2, NCC, SALES, SUP, capHanMuc, datMocSo, demGhi, dongSo, donB, dung, dvMau, ghiThay, huyKhoanThu, khoanCuoi, khoiVe, loi, manHanMuc, ngayVN, nopThang, phieu, phieuDu, phuTrach, thu, tienVe, veMo, xacNhanNop, xacNhanTienMat } from "../tests/audit/cua-ve-han-muc-khung.mjs";
import { seedStaff } from "../tests/audit/harness.mjs";
import { CAU_QUET_DOI_TAC_CHECKIN, CAU_QUET_DOI_TAC_DON_THUONG } from "./shared/ket-qua-quet.ts";
import { canDoiChieu, sinhDongLanThu } from "./modules/billing/rules.ts";

type W = Awaited<ReturnType<typeof dung>>;
const PTY_HDV = `pty-${HDV}`;
const dauDC = (w: W, rid: string) => w.q("SELECT kind_code AS k FROM bil_receipt_recon WHERE receipt_id = ? ORDER BY rowid", rid).map((r: any) => r.k);
/** Đơn mẫu của ADR: «Trả lúc check-in», phải trả 997.500, đã nộp 447.500, còn nợ 550.000, vé khoá; hướng dẫn viên phụ trách. */
async function mau(cu = false) {
  const w = await dung({ checkin: true });
  if (!cu) await datMocSo(w);
  const id = await donB(w, { traLucCheckin: true });
  phuTrach(w, id);
  assert.equal((await ghiThay(w, id, 447_500)).status, 201);
  assert.equal((await xacNhanNop(w, id)).status, 200);
  assert.deepEqual([(await phieu(w, id))!.conLai, await veMo(w, id)], [550_000, false]);
  return { w, id };
}
const ghi = async (w: W, id: string, so = 550_000, as = HDV) => { const r = await thu(w, id, as, so, "toi"); assert.equal(r.status, 201, r.text); return khoanCuoi(w, id); };

test("dòng 1: hướng dẫn viên ghi thu 550.000 ⇒ nợ còn 550.000, có phần chờ 550.000, vé mở; không dòng sổ mới", async () => {
  const { w, id } = await mau();
  const so = dongSo(w, id);
  const rid = await ghi(w, id);
  assert.deepEqual([dauDC(w, rid), dongSo(w, id)], [["DECLARED"], so]);
  assert.deepEqual(await phieu(w, id), { tong: 997_500, daThu: 447_500, conLai: 550_000 });
  assert.equal((await phieuDu(w, id)).nop.nhanVienCho, 550_000);
  assert.equal(await veMo(w, id), true);
  assert.equal((await tienVe(w, id)).congNoDoiTac.conLai, 550_000, "số nợ trong khối vé không bị bớt; phần chờ đi riêng");
});

test("dòng 2: Kế toán xác nhận ⇒ nợ 0, vé mở, sổ ghi hướng dẫn viên giữ 550.000 tới khi nộp", async () => {
  const { w, id } = await mau();
  const rid = await ghi(w, id);
  for (const ai of [HDV, SALES, ADM]) assert.equal((await xacNhanTienMat(w, rid, ai)).status, 403, "chỉ người giữ quyền ghi sổ");
  const x = await xacNhanTienMat(w, rid);
  assert.equal(x.status, 200, x.text);
  assert.deepEqual(dauDC(w, rid), ["DECLARED", "CONFIRMED"]);
  assert.deepEqual(dongSo(w, id).at(-1), { loai: "HELD", ben: PTY_HDV, so: 550_000 });
  assert.deepEqual(await phieu(w, id), { tong: 997_500, daThu: 997_500, conLai: 0 });
  assert.equal(await veMo(w, id), true);
  assert.equal("nhanVienCho" in (await phieuDu(w, id)).nop, false);
  assert.equal(loi(await xacNhanTienMat(w, rid, KT2)).status, 409, "xác nhận lần hai");
  assert.deepEqual(w.q("SELECT action FROM audit_log WHERE order_id = ? ORDER BY rowid DESC LIMIT 1", id).map((r: any) => r.action), ["ledger_staff_cash_confirmed"]);
  assert.equal((await nopThang(w, id, 550_000, PTY_HDV)).status, 201);
  assert.equal((await phieu(w, id))!.conLai, 0, "nộp về Công ty không đổi nợ của đối tác");
});

test("dòng 3: chỉ ghi 300.000 ⇒ nợ 550.000, chờ 300.000, vé khoá, đối tác còn được nộp 250.000", async () => {
  const { w, id } = await mau();
  await ghi(w, id, 300_000);
  const p = await phieuDu(w, id, SALES);
  assert.deepEqual([p.conLai, p.nop.nhanVienCho, p.nop.tran, p.qr.soTien, await veMo(w, id)], [550_000, 300_000, 250_000, 250_000, false]);
  assert.equal(loi(await ghiThay(w, id, 250_001, 0)).ma, "nop_vuot_tran");
  assert.equal((await ghiThay(w, id, 250_000)).status, 201);
  assert.equal((await xacNhanNop(w, id)).status, 200);
  assert.deepEqual([(await phieu(w, id))!.conLai, await veMo(w, id)], [300_000, true], "nợ 300.000 trừ phần chờ 300.000 = 0");
});

test("dòng 4: Kế toán huỷ vì báo sai (bắt buộc lý do) ⇒ nợ 550.000, vé khoá lại, không dòng sổ nào", async () => {
  const { w, id } = await mau();
  const so = dongSo(w, id);
  const rid = await ghi(w, id);
  assert.equal(await veMo(w, id), true);
  assert.equal(loi(await huyKhoanThu(w, rid, KT, "")).status, 400);
  assert.equal(await veMo(w, id), true);
  const h = await huyKhoanThu(w, rid);
  assert.ok(h.status < 300, h.text);
  assert.deepEqual([dongSo(w, id), (await phieu(w, id))!.conLai, await veMo(w, id)], [so, 550_000, false]);
  assert.equal(loi(await xacNhanTienMat(w, rid)).status, 409, "đã huỷ thì không xác nhận được");
});

test("dòng 5: đang chờ đủ 550.000 thì phiếu ghi nợ 550.000, còn được nộp 0, không QR, có câu chờ", async () => {
  const { w, id } = await mau();
  await ghi(w, id);
  const p = await phieuDu(w, id, SALES);
  assert.deepEqual([p.conLai, p.nop.tran, p.nop.ghiThay, p.qr, p.ghiChuQr], [550_000, 0, false, null, "Đơn đang có khoản chờ Kế toán xác nhận."]);
  assert.deepEqual(loi(await ghiThay(w, id, 1, 0)), { status: 409, ma: "nop_vuot_tran", cau: "Đơn đang có khoản chờ Kế toán xác nhận." });
});

test("dòng 6: đơn cũ (không mang dấu) — nợ giảm ngay, giữ hộ sinh ngay, không dấu chờ", async () => {
  const { w, id } = await mau(true);
  const rid = await ghi(w, id);
  assert.deepEqual([dauDC(w, rid), dongSo(w, id).at(-1), (await phieu(w, id))!.conLai, await veMo(w, id)], [[], { loai: "HELD", ben: PTY_HDV, so: 550_000 }, 0, true]);
});

test("ai ghi thì chờ: hướng dẫn viên, Bán hàng, Quản trị — chờ; Kế toán, Quản trị hệ thống tự ghi — ghi nhận ngay; Kế toán ghi hộ người thu là hướng dẫn viên — ghi nhận ngay", async () => {
  const w = await dung();
  await datMocSo(w);
  const id = await donB(w);
  phuTrach(w, id);
  let so = 10_000;
  for (const [ai, nt, cho] of [[HDV, "toi", true], [SALES, "toi", true], [ADM, "toi", true], [KT, "toi", false], [SUP, "toi", false], [KT, { partyId: PTY_HDV }, false]] as const) {
    so += 1000;
    const r = await thu(w, id, ai, so, nt);
    assert.equal(r.status, 201, r.text);
    const rid = khoanCuoi(w, id);
    assert.deepEqual([dauDC(w, rid), w.q("SELECT count(*) AS n FROM bil_debt_line WHERE receipt_id = ?", rid)[0].n], cho ? [["DECLARED"], 0] : [[], 1], `${ai} ${JSON.stringify(nt)}`);
  }
  assert.equal((await phieu(w, id))!.daThu, 14_000 + 15_000 + 16_000);
});

test("hạn mức trả sau không trống lại khi tiền còn chờ; xác nhận xong mới giảm", async () => {
  const w = await dung();
  await datMocSo(w);
  assert.equal((await capHanMuc(w, BEN, 2_000_000)).status, 201);
  const id = await donB(w, { paymentTerm: "CREDIT" });
  phuTrach(w, id);
  const rid = await ghi(w, id, 400_000);
  assert.deepEqual(await manHanMuc(w, BEN), { hanMuc: 2_000_000, dangNo: 997_500, conDuocDung: 1_002_500 });
  assert.equal((await xacNhanTienMat(w, rid)).status, 200);
  assert.deepEqual(await manHanMuc(w, BEN), { hanMuc: 2_000_000, dangNo: 597_500, conDuocDung: 1_402_500 });
});

test("đơn Trả sau đã hết ân hạn: cửa vé cũng cộng phần tiền mặt đang chờ", async () => {
  const w = await dung();
  await datMocSo(w);
  assert.equal((await capHanMuc(w, BEN, 2_000_000)).status, 201);
  const id = await donB(w, { paymentTerm: "CREDIT" });
  phuTrach(w, id);
  assert.equal((await tienVe(w, id)).traSau.no, 997_500);
  await ghi(w, id, 997_500);
  assert.equal((await tienVe(w, id)).traSau.no, 0);
  assert.equal((await manHanMuc(w, BEN))!.dangNo, 997_500, "màn hạn mức không cộng");
});

test("Kế toán xác nhận khoản nộp khi có tiền mặt chờ: kiểm lại đúng trần của lệnh ghi, không cho nộp trùng", async () => {
  const { w, id } = await mau();
  assert.equal((await ghiThay(w, id, 550_000)).status, 201);
  const rid = await ghi(w, id);
  const x = loi(await xacNhanNop(w, id));
  assert.deepEqual([x.status, x.ma, x.cau], [409, "nop_vuot_tran", "Đơn đang có khoản chờ Kế toán xác nhận."]);
  assert.ok((await huyKhoanThu(w, rid)).status < 300);
  assert.equal((await xacNhanNop(w, id)).status, 200);
});

test("hàng chờ của Kế toán: trang đơn, Sổ công nợ, danh sách Trang chủ đều có khoản, đúng loại; Sổ của hướng dẫn viên chưa ghi nợ", async () => {
  const { w, id } = await mau();
  const rid = await ghi(w, id);
  const t = (await w.call("GET", `/api/orders/${id}/payments`, { as: KT })).json;
  assert.deepEqual([t.keToan.choNhanVien, t.keToan.choBenKia, t.keToan.choXacNhan], [[rid], [], []]);
  assert.deepEqual((await w.call("GET", "/api/ledger", { as: KT })).json.choXacNhan.map((x: any) => [x.receiptId, x.loai, x.nguoiKhai]), [[rid, "nhan_vien", "Nam HDV"]]);
  assert.deepEqual((await w.call("GET", "/api/ledger/coc", { as: KT })).json.doiChieu.map((x: any) => [x.receiptId, x.loai]), [[rid, "nhan_vien"]]);
  assert.equal((await w.call("GET", "/api/ledger/mine", { as: HDV })).json.dangGiu, 0);
  assert.equal(loi(await w.call("POST", "/api/ledger/receipt-replacements", { as: KT, body: { orderId: id, cu: [rid], moi: [{ soTien: 1000, hinhThuc: "CASH", nguoiThu: "cong_ty" }], lyDo: "Sửa khoản đang chờ xác nhận" } })).ma, "ck_cho_xac_nhan");
});

test("bước chốt bị chặn khi còn tiền mặt chờ, câu nói đúng loại khoản (không gọi là chuyển khoản)", async () => {
  const w = await dung();
  await datMocSo(w);
  const id = await donB(w, {}, [{ ...dvMau(), departDate: ngayVN(0) }]);
  phuTrach(w, id);
  await ghi(w, id, 997_500);
  const l = loi(await w.call("POST", `/api/orders/${id}/delivered`, { as: KT, body: {} }));
  assert.equal(l.ma, "not_deliverable");
  assert.match(l.cau, /tiền mặt/);
  assert.doesNotMatch(l.cau, /chuyển khoản/);
});

test("bước chốt của đơn dấu 1 chưa làm xong (lát L5): trả câu rõ, không lỗi 500, không ghi gì", async () => {
  const w = await dung();
  await datMocSo(w);
  const id = await donB(w, {}, [{ ...dvMau(), departDate: ngayVN(0) }]);
  assert.equal((await ghiThay(w, id, 997_500)).status, 201);
  assert.equal((await xacNhanNop(w, id)).status, 200);
  const truoc = demGhi(w, id);
  const r = await w.call("POST", `/api/orders/${id}/delivered`, { as: KT, body: { khachDaTraDoiTac: 1_050_000 } });
  assert.equal(r.status, 409, r.text);
  assert.deepEqual(demGhi(w, id), truoc);
});

test("đơn huỷ còn tiền mặt chờ: tính là đang đối chiếu, chưa là tiền đang giữ; view và hàm cùng số; xác nhận xong thành đã trả", async () => {
  const w = await dung();
  await datMocSo(w);
  const id = await donB(w);
  phuTrach(w, id);
  const rid = await ghi(w, id, 200_000);
  assert.equal((await w.call("POST", `/api/orders/${id}/status`, { as: ADM, body: { status: "cancelled", lyDo: "KHACH_DOI_Y" } })).status, 200);
  const coc = async () => { const c = (await w.call("GET", `/api/orders/${id}/payments`, { as: KT })).json.coc; const v = w.q("SELECT da_tra, dang_doi_chieu, con_giu FROM v_bil_coc_don WHERE order_id = ?", id)[0]; assert.deepEqual([c.daTra, c.dangDoiChieu, c.conGiu], [v.da_tra, v.dang_doi_chieu, v.con_giu]); return [c.daTra, c.dangDoiChieu]; };
  assert.deepEqual(await coc(), [0, 200_000]);
  assert.equal((await xacNhanTienMat(w, rid)).status, 200);
  assert.deepEqual(await coc(), [200_000, 0]);
});

test("khách trả tại quầy nhà cung cấp do văn phòng ghi ở đơn dấu 1: giữ như cũ (chờ «bên kia đã nhận»), cửa vé không cộng", async () => {
  const w = await dung();
  await datMocSo(w);
  const id = await donB(w, {}, [dvMau("ZQ1")]);
  assert.equal((await thu(w, id, SALES, 1_050_000, { nhaCungCapPartyId: NCC })).status, 201);
  assert.deepEqual([dauDC(w, khoanCuoi(w, id)), await veMo(w, id)], [["DECLARED"], false]);
  assert.equal((await khoiVe(w, id)).thuDu, false);
});

test("tài khoản Bán hàng kiêm Đối tác không ghi được khoản «Tôi thu» nào vào trạng thái chờ", async () => {
  const w = await dung();
  await datMocSo(w);
  const LAI = "99999999-9999-4999-8999-999999999902";
  seedStaff(w.sqlite, { id: LAI, phone: "0900000098", name: "Lai Bán Hàng", perms: ["SALES", "PARTNER"] });
  const id = await donB(w);
  w.sqlite.prepare("UPDATE dsp_assignment SET party_id = party_id WHERE 1 = 0").run();
  const r = await thu(w, id, LAI, 100_000, "toi");
  assert.ok(r.status === 403 || loi(r).ma === "tien_khach_phia_doi_tac", r.text);
  assert.deepEqual(demGhi(w, id), { thu: 0, so: 0, nop: 0 });
});

test("luật thuần: «không sinh dòng» và «phải ghi dấu chờ» luôn đi cùng nhau; chỉ tiền mặt, chỉ nhân viên, chỉ đơn dấu 1, không phải Kế toán", () => {
  const goc = { kind: "CUSTOMER_PAYMENT", amount: 1, collectorRole: "STAFF", collectorPartyId: "nv", method: "CASH", nguoiGhiPartyId: "nv", nguoiGhiLaKeToan: false, congTyId: "ct", soLuongA: true } as const;
  const xet = (x: object) => { const v = { ...goc, ...x } as any; return [canDoiChieu(v), sinhDongLanThu(v).length]; };
  assert.deepEqual(xet({}), [true, 0]);
  assert.deepEqual(xet({ soLuongA: false }), [false, 1]);
  assert.deepEqual(xet({ nguoiGhiLaKeToan: true }), [false, 1]);
  assert.deepEqual(xet({ method: "OTHER" }), [false, 1]);
  assert.deepEqual(xet({ collectorRole: "COMPANY", collectorPartyId: "ct" }), [false, 1], "«Công ty thu» tiền mặt giữ luật cũ: dòng giữ hộ trên người khai");
});

test("đua: Kế toán khác xác nhận GIỮA lúc lệnh huỷ đọc và ghi ⇒ lệnh huỷ thua (409), không để dòng giữ hộ mồ côi", async () => {
  const { w, id } = await mau();
  const rid = await ghi(w, id);
  let chen = false;
  w.chenTruocLo((stmts: any[]) => !chen && stmts.some((s) => /INSERT INTO bil_payment_receipt/.test(s.sql)), async () => { chen = true; assert.equal((await xacNhanTienMat(w, rid, KT2)).status, 200); });
  const h = loi(await huyKhoanThu(w, rid));
  assert.ok(chen, "chống bài rỗng");
  assert.deepEqual([h.status, h.ma], [409, "stale"]);
  assert.deepEqual([dongSo(w, id).at(-1), (await phieu(w, id))!.conLai], [{ loai: "HELD", ben: PTY_HDV, so: 550_000 }, 0]);
  assert.ok((await huyKhoanThu(w, rid)).status < 300, "bấm lại: huỷ cả khoản lẫn dòng giữ hộ");
  assert.deepEqual([dongSo(w, id).filter((d: any) => d.loai === "HELD").reduce((s: number, d: any) => s + d.so, 0), (await phieu(w, id))!.conLai], [0, 550_000]);
});

test("danh sách khoản nộp chờ: tiền mặt nhân viên chờ không bị gọi là «Công ty thu» đang chờ", async () => {
  const { w, id } = await mau();
  assert.equal((await ghiThay(w, id, 100_000)).status, 201);
  await ghi(w, id, 200_000);
  const ds = (await w.call("GET", "/api/ledger/khoan-nop-cho", { as: KT })).json;
  assert.deepEqual(ds.ds.map((k: any) => k.coCongTyCho), [false]);
});

// Chủ dự án chốt 25/12/2026 (chọn «1», làm rõ ADR-0287 mục 6): vé đã gửi khách giữ cảnh báo vàng, người quét gọi văn phòng rồi quyết; «khoá lại» chỉ áp cho vé CHƯA gửi.
for (const nho of [null, 0, 300_000]) test(`${nho === null ? "đơn thường" : nho === 0 ? "đơn «Trả lúc check-in» không nhờ thu hộ" : "đơn «Trả lúc check-in» nhờ thu hộ 300.000"} — Kế toán huỷ khoản chờ khi vé đã gửi khách và một vé đã dùng: vé đã dùng giữ nguyên, vé chưa dùng không bị thu nhưng quét ra cảnh báo vàng «chưa thu đủ», câu bảo thu rồi quét lại chỉ khi còn phải thu của khách (ADR-0282 Đ9, ADR-0284)`, async () => {
  const checkin = nho !== null;
  const w = await dung({ checkin });
  await datMocSo(w);
  // Dịch vụ mẫu có vé Tour Đảo, kho 2 vé (khuôn src/modules/ve-dien-tu/quet-route.test.ts); đơn đi hôm nay để quét được.
  const AT = "2026-01-01T00:00:00.000Z";
  w.sqlite.prepare("INSERT INTO ctl_service_ticket_source (id, code, source, valid_from_at, created_at, updated_at) VALUES ('ng', 'ZC1', 'TOUR_DAO', ?, ?, ?)").run(AT, AT, AT);
  w.sqlite.prepare("INSERT INTO ctl_service_ticket_flag (id, scope, code, has_ticket, valid_from_at, created_at, updated_at) VALUES ('co-ve', 'SERVICE', 'ZC1', 1, ?, ?, ?)").run(AT, AT, AT);
  const lo = await w.call("POST", "/api/ve/lo", { as: KT, body: { catalogCode: "ZC1", nhomKhach: "ADULT", tenSanPham: "Tour mẫu", nguon: "TOUR_DAO", soVeDuKien: 2 } });
  assert.equal(lo.status, 201, lo.text);
  const PNG = (n: number) => { const u = new Uint8Array(40); u.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d, 0x49, 0x48, 0x44, 0x52, 0, 0, n, n]); return Buffer.from(u).toString("base64"); };
  const ve = ["A", "B"].map((c, i) => ({ noiDung: PNG(i + 1), maVe: `TD1.${c.repeat(26)}`, tuNgay: ngayVN(-1), denNgay: ngayVN(30), soSeri: lo.json.soSeri[i] }));
  assert.equal((await w.call("POST", `/api/ve/lo/${lo.json.loId}/ve`, { as: KT, body: { ve } })).json.themDuoc, 2);
  assert.equal((await w.call("POST", `/api/ve/lo/${lo.json.loId}/xac-nhan`, { as: KT, body: {} })).status, 200);
  const id = await donB(w, checkin ? { traLucCheckin: true, nhoThuHo: nho } : {}, [{ ...dvMau(), departDate: ngayVN(0) }]);
  phuTrach(w, id);
  const rid = await ghi(w, id, 997_500);
  assert.equal(await veMo(w, id), true);
  const g = await w.call("POST", "/api/ve/giao", { as: SALES, body: { orderId: id, requestId: crypto.randomUUID() } });
  assert.equal(g.status, 200, g.text);
  const [m1, m2] = w.q("SELECT t.ticket_code AS ma FROM vdt_allocation a JOIN vdt_ticket t ON t.id = a.ticket_id WHERE a.order_id = ? AND a.released_at IS NULL ORDER BY a.slot_no", id).map((r: any) => r.ma);
  const quet = (ma: string, xacNhan?: object) => w.call("POST", "/api/ve/quet", { as: HDV, body: { ma, ...(xacNhan ? { xacNhan } : {}) } });
  { const q = (await quet(m1)).json; assert.equal(q.mau, "XANH", JSON.stringify(q)); }
  assert.deepEqual([w.q("SELECT count(*) AS n FROM vdt_scan WHERE ket_qua = 'DA_TINH'")[0].n], [1]);
  const veCuaDon = () => w.q("SELECT ticket_id, revealed_at, released_at FROM vdt_allocation WHERE order_id = ? ORDER BY slot_no", id).map((r: any) => ({ ...r }));
  const truoc = veCuaDon();
  const h = await huyKhoanThu(w, rid);
  assert.ok(h.status < 300, h.text);
  assert.deepEqual([(await phieu(w, id))!.conLai, await veMo(w, id)], [997_500, false]);
  assert.deepEqual([veCuaDon(), w.q("SELECT count(*) AS n FROM vdt_scan WHERE ket_qua = 'DA_TINH'")[0].n], [truoc, 1], "không vé nào bị thu, lượt đã dùng còn nguyên");
  assert.equal((await quet(m1)).json.ma, "DA_DUNG");
  const v = (await quet(m2)).json;
  assert.deepEqual([v.mau, v.ma, v.cau], ["VANG", "CHUA_THU_DU", nho ? CAU_QUET_DOI_TAC_CHECKIN : CAU_QUET_DOI_TAC_DON_THUONG]);
  if (nho) {
    await ghi(w, id, nho);
    const sau = (await quet(m2)).json;
    assert.deepEqual([sau.ma, sau.cau], ["CHUA_THU_DU", CAU_QUET_DOI_TAC_DON_THUONG], "đã thu xong phần được nhờ mà đối tác còn nợ: không bảo thu nữa");
  }
  assert.equal((await quet(m2, { chuaThu: true })).json.mau, "XANH", "người quét xác nhận thì vẫn cho đi, lượt ghi «chưa thu»");
});
