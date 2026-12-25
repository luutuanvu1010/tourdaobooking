// ADR-0283 Đ2, trang ghép mục 4 điểm 1 (lát L2): «phía đối tác» — MỘT hàm hai vế; ba lệnh ghi tiền khách của đơn dấu 1 từ chối phía đối tác, không ghi dòng nào; đơn dấu 0 vẫn được.
// Qua ứng dụng thật (SQLite tạm). Vế «người ghi giữ quyền Đối tác» của hai lệnh chỉ Kế toán gọi được: route đã chặn tài khoản có quyền Đối tác, nên gọi thẳng hàm (lớp trong). Tên là GIẢ.
import { test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { ADM, BEN, DT, HDV, KT, NCC, ORG, QL, SALES, TV, datMocSo, dauSo, demGhi, dongSo, donA, donB, donC, dung, dvMau, khoanCuoi, loi, ngayVN, phuTrach, thu } from "../tests/audit/cua-ve-han-muc-khung.mjs";
import { app, seedStaff } from "../tests/audit/harness.mjs";
import { laKhoanPhiaDoiTac } from "./modules/billing/rules.ts";
import { CHU_SO_MOI } from "./shared/so-luong-a-chu.ts";
import { CAU_TU_CHOI_TIEN_KHACH_PHIA_DOI_TAC } from "./shared/so-luong-a.ts";

type W = Awaited<ReturnType<typeof dung>>;
const LAI = "99999999-9999-4999-8999-999999999901"; // Hướng dẫn viên kiêm Đối tác
const TU_CHOI = { status: 409, ma: "tien_khach_phia_doi_tac", cau: "Đơn này không ghi tiền khách trả cho đối tác vào sổ. Hãy sửa số trên đơn." };
const lai = (w: W) => { seedStaff(w.sqlite, { id: LAI, phone: "0900000099", name: "Lai Đối Tác", perms: ["FIELD", "PARTNER"] }); return LAI; };
const giaoCho = (w: W, id: string, ai: string) => w.sqlite.prepare(`INSERT INTO dsp_assignment (id, order_id, task_kind_code, party_id, status_code, valid_from_at, created_at, updated_at)
  VALUES (?, ?, 'HANDLE', ?, 'PENDING', '2026-10-01T00:00:00.000Z', '2026-10-01T00:00:00.000Z', '2026-10-01T00:00:00.000Z')`).run(crypto.randomUUID(), id, `pty-${ai}`);
const khongGhi = async (w: W, id: string, lam: () => Promise<any>, ten: string) => {
  const truoc = demGhi(w, id);
  assert.deepEqual(loi(await lam()), TU_CHOI, ten);
  assert.deepEqual(demGhi(w, id), truoc, `${ten}: không ghi dòng nào`);
};

test("hàm hai vế: người thu (hoặc người cầm) là bên đặt; người ghi giữ quyền Đối tác, bất kể chọn người thu nào", () => {
  assert.equal(CAU_TU_CHOI_TIEN_KHACH_PHIA_DOI_TAC, TU_CHOI.cau);
  const goc = { nguoiThuPartyId: "nv", vai: "STAFF", nguoiCamPartyId: "nv", benDat: ["dt"], nguoiGhiLaDoiTac: false } as const;
  assert.equal(laKhoanPhiaDoiTac(goc), false);
  assert.equal(laKhoanPhiaDoiTac({ ...goc, nguoiThuPartyId: "dt", nguoiCamPartyId: "dt" }), true);
  assert.equal(laKhoanPhiaDoiTac({ ...goc, vai: "BOOKER", nguoiThuPartyId: "cu" }), true, "vai bên đặt theo bản chụp, dù hồ sơ đã gộp");
  assert.equal(laKhoanPhiaDoiTac({ ...goc, vai: "COMPANY", nguoiThuPartyId: "ct", nguoiCamPartyId: "dt" }), true, "«Công ty thu» tiền mặt do chính bên đặt cầm");
  for (const vai of ["COMPANY", "STAFF", "SUPPLIER", "BOOKER"] as const) assert.equal(laKhoanPhiaDoiTac({ ...goc, vai, nguoiGhiLaDoiTac: true }), true, vai);
});

test("lệnh «Nhập khoản thu» × vế 1 (người thu là bên đặt): Bán hàng, Kế toán chọn bên đặt đều bị từ chối", async () => {
  const w = await dung();
  await datMocSo(w);
  const id = await donB(w);
  assert.equal(dauSo(w, id), 1);
  await khongGhi(w, id, () => thu(w, id, SALES, 100_000, "ben_dat"), "Bán hàng");
  await khongGhi(w, id, () => thu(w, id, KT, 100_000, "ben_dat"), "Kế toán, «khách trả cho đại lý»");
  await khongGhi(w, id, () => thu(w, id, KT, 100_000, { partyId: BEN }), "Kế toán chọn đúng hồ sơ bên đặt");
});

test("lệnh «Nhập khoản thu» × vế 2 (người ghi giữ quyền Đối tác): cá nhân, tổ chức, tài khoản lai; mọi lựa chọn người thu", async () => {
  const w = await dung();
  await datMocSo(w);
  const a = await donA(w);
  for (const nt of ["toi", "cong_ty", "ben_dat", { nhaCungCapPartyId: NCC }] as const) await khongGhi(w, a, () => thu(w, a, DT, 100_000, nt), `đối tác, ${JSON.stringify(nt)}`);
  const c = await donC(w);
  for (const nt of ["toi", "cong_ty"] as const) await khongGhi(w, c, () => thu(w, c, QL, 100_000, nt), `người quản lý tổ chức, ${nt}`);
  const b = await donB(w);
  lai(w); giaoCho(w, b, LAI);
  for (const nt of ["toi", "cong_ty"] as const) await khongGhi(w, b, () => thu(w, b, LAI, 100_000, nt), `tài khoản lai, ${nt}`);
});

test("lệnh «Sửa khoản thu đã ghi»: vế 1 qua route; vế 2 ở hàm", async () => {
  const w = await dung();
  await datMocSo(w);
  const id = await donB(w);
  assert.equal((await thu(w, id, KT, 100_000, "cong_ty")).status, 201);
  const than = (nguoiThu: unknown) => ({ orderId: id, cu: [khoanCuoi(w, id)], moi: [{ soTien: 100_000, hinhThuc: "CASH", nguoiThu }], lyDo: "Ghi nhầm người thu tiền" });
  await khongGhi(w, id, () => w.call("POST", "/api/ledger/receipt-replacements", { as: KT, body: than("ben_dat") }), "«khách trả cho đại lý»");
  await khongGhi(w, id, () => w.call("POST", "/api/ledger/receipt-replacements", { as: KT, body: than({ partyId: BEN }) }), "hồ sơ bên đặt");
  const truoc = demGhi(w, id);
  const kq = await app.ghiThayLanThu(w.env.DB, { orderId: id, phan: null, raw: than("cong_ty"), ai: { staffId: KT, partyId: `pty-${KT}`, laKeToan: true, laDoiTac: true, ghiTien: true } });
  assert.equal(kq.ok, false);
  assert.equal((await (kq as any).res.json()).error.code, TU_CHOI.ma);
  assert.deepEqual(demGhi(w, id), truoc);
  assert.equal((await w.call("POST", "/api/ledger/receipt-replacements", { as: KT, body: than({ partyId: `pty-${HDV}` }) })).status, 201, "người thu là nhân viên thì sửa được");
});

/** Đơn cũ (dấu 0) đã huỷ, `giu` đang cầm 200.000 ₫, đã duyệt chuyển sang đơn dấu 1. */
async function duyetChuyen(w: W, ghiThuCu: (id: string) => Promise<any>, denBen = BEN, tuBen = BEN) {
  const cu = await donB(w, {}, [dvMau()], tuBen);
  const r = await ghiThuCu(cu);
  assert.equal(r.status, 201, r.text);
  await datMocSo(w);
  const h = await w.call("POST", `/api/orders/${cu}/status`, { as: ADM, body: { status: "cancelled", lyDo: "SAI_THONG_TIN" } });
  assert.equal(h.status, 200, h.text);
  const nhan = await donB(w, {}, [dvMau()], denBen);
  assert.equal(dauSo(w, nhan), 1);
  const d = await w.call("POST", `/api/orders/${cu}/coc/duyet`, { as: ADM, body: { loai: "chuyen", soTien: 200_000, lyDo: "Lập lại đơn cho khách", donNhan: w.q("SELECT order_code AS m FROM orders WHERE id = ?", nhan)[0].m } });
  assert.equal(d.status, 201, d.text);
  return { cu, nhan, chuyen: (nguoiGiu: unknown) => w.call("POST", `/api/orders/${cu}/coc/chuyen`, { as: KT, body: { duyetId: d.json.duyetId, soTien: 200_000, nguoiGiu, ngayPhatSinh: ngayVN(0) } }), duyetId: d.json.duyetId };
}

test("lệnh «Chuyển tiền sang đơn mới» vào đơn dấu 1: người giữ là bên đặt của đơn nhận, hoặc bên đặt của đơn cũ ⇒ từ chối, cả hai đơn không ghi gì", async () => {
  for (const den of [BEN, ORG]) {
    const w = await dung();
    const x = await duyetChuyen(w, (id) => thu(w, id, KT, 200_000, "ben_dat"), den);
    const cu = demGhi(w, x.cu);
    await khongGhi(w, x.nhan, () => x.chuyen({ partyId: BEN }), den === BEN ? "cùng đối tác" : "đối tác khác");
    assert.deepEqual(demGhi(w, x.cu), cu);
  }
});

test("lệnh «Chuyển tiền sang đơn mới» vào đơn dấu 1: tổ chức đối tác (không có tài khoản riêng) là bên đặt đơn cũ đang giữ ⇒ từ chối dù đơn nhận của đối tác khác", async () => {
  const w = await dung();
  const x = await duyetChuyen(w, (id) => thu(w, id, KT, 200_000, "ben_dat"), BEN, ORG);
  await khongGhi(w, x.nhan, () => x.chuyen({ partyId: ORG }), "tổ chức giữ");
});

test("lệnh «Chuyển tiền sang đơn mới» vào đơn dấu 1: người giữ có tài khoản giữ quyền Đối tác, hoặc người ghi giữ quyền Đối tác ⇒ từ chối; người giữ là nhân viên ⇒ được", async () => {
  const w = await dung();
  const x = await duyetChuyen(w, (id) => thu(w, id, KT, 200_000, { partyId: `pty-${TV}` }));
  await khongGhi(w, x.nhan, () => x.chuyen({ partyId: `pty-${TV}` }), "thành viên tổ chức đối tác giữ");
  const kq = await app.ghiChuyen(w.env.DB, { orderId: x.cu, raw: { duyetId: x.duyetId, soTien: 200_000, nguoiGiu: { partyId: `pty-${TV}` }, ngayPhatSinh: ngayVN(0) }, ai: { staffId: KT, partyId: `pty-${KT}`, laKeToan: true, laDoiTac: true, ghiTien: true } });
  assert.equal(kq.ok ? null : (await (kq as any).res.json()).error.code, TU_CHOI.ma);
  const w2 = await dung();
  const y = await duyetChuyen(w2, (id) => thu(w2, id, KT, 200_000, { partyId: `pty-${HDV}` }));
  const r = await y.chuyen({ partyId: `pty-${HDV}` });
  assert.equal(r.status, 201, r.text);
  assert.deepEqual(dongSo(w2, y.nhan), [{ loai: "HELD", ben: `pty-${HDV}`, so: 200_000 }]);
});

test("«Công ty thu» không phải chuyển khoản do người không phải Kế toán khai ở đơn dấu 1 ⇒ từ chối, không ghi gì (ADR-0284 Đ7); Kế toán, «Tôi thu», «Khách trả tại quầy» vẫn được; đơn dấu 0 như cũ", async () => {
  const w = await dung();
  const cu = await donB(w);
  phuTrach(w, cu);
  await datMocSo(w);
  const id = await donB(w, {}, [dvMau("ZQ1")]);
  phuTrach(w, id);
  for (const ai of [SALES, HDV, ADM]) {
    const truoc = demGhi(w, id);
    const r = loi(await thu(w, id, ai, 100_000, "cong_ty"));
    assert.deepEqual([r.status, r.ma, r.cau], [409, "chi_toi_thu_hoac_tai_quay", CHU_SO_MOI.chiToiThuHoacTaiQuay], ai);
    assert.deepEqual(demGhi(w, id), truoc);
  }
  assert.equal((await thu(w, id, KT, 100_000, "cong_ty")).status, 201);
  assert.equal((await thu(w, id, SALES, 110_000, "toi")).status, 201);
  assert.equal((await thu(w, id, SALES, 120_000, { nhaCungCapPartyId: NCC })).status, 201);
  for (const [ai, so] of [[SALES, 100_000], [HDV, 110_000], [ADM, 120_000]] as const) assert.equal((await thu(w, cu, ai, so, "cong_ty")).status, 201, `đơn dấu 0, ${ai}`);
});

test("Kế toán chọn người thu là hồ sơ có tài khoản giữ quyền Đối tác (thành viên, người quản lý của tổ chức đặt đơn; tài khoản lai) ở đơn dấu 1 ⇒ từ chối ở cả nhập và sửa; nhân viên thường thì được; đơn dấu 0 như cũ", async () => {
  const w = await dung();
  lai(w);
  const cu = await donB(w, {}, [dvMau()], ORG);
  await datMocSo(w);
  const id = await donB(w, {}, [dvMau()], ORG);
  for (const ai of [TV, QL, LAI]) await khongGhi(w, id, () => thu(w, id, KT, 100_000, { partyId: `pty-${ai}` }), `nhập, ${ai}`);
  assert.equal((await thu(w, id, KT, 100_000, { partyId: `pty-${HDV}` })).status, 201);
  const sua = (don: string, nguoi: string) => w.call("POST", "/api/ledger/receipt-replacements", { as: KT, body: { orderId: don, cu: [khoanCuoi(w, don)], moi: [{ soTien: 100_000, hinhThuc: "CASH", nguoiThu: { partyId: `pty-${nguoi}` } }], lyDo: "Ghi nhầm người thu tiền" } });
  await khongGhi(w, id, () => sua(id, TV), "sửa, thành viên tổ chức");
  assert.equal((await thu(w, cu, KT, 100_000, { partyId: `pty-${TV}` })).status, 201, "đơn dấu 0: nhập");
  assert.equal((await sua(cu, QL)).status, 201, "đơn dấu 0: sửa");
});

test("đơn dấu 0 (chưa đặt mốc): đối tác, Bán hàng, Kế toán vẫn ghi được tiền khách phía đối tác như cũ", async () => {
  const w = await dung();
  const a = await donA(w);
  assert.equal((await thu(w, a, DT, 100_000, "toi")).status, 201);
  assert.equal((await thu(w, a, DT, 110_000, "cong_ty")).status, 201);
  const b = await donB(w);
  phuTrach(w, b);
  assert.equal((await thu(w, b, SALES, 100_000, "ben_dat")).status, 201);
  assert.equal((await thu(w, b, KT, 110_000, { partyId: BEN })).status, 201);
});

test("điều chỉnh sổ ở đơn dấu 1: không nhận dòng giữ hộ của bên đặt; dòng giữ hộ của nhân viên vẫn gửi yêu cầu được; đơn dấu 0 không đổi", async () => {
  const w = await dung();
  const cu = await donB(w);
  await datMocSo(w);
  const id = await donB(w);
  const ct = String(w.q("SELECT party_id FROM v_pty_owner_company LIMIT 1")[0].party_id);
  const gui = (orderId: string, ben: string) => w.call("POST", "/api/ledger/adjustments", { as: KT, body: { loai: "dieu_chinh", orderId, benNo: ben, benDuocNo: ct, soTien: 50_000, loaiDong: "HELD", lyDo: "Bổ sung khoản đang giữ" } });
  assert.deepEqual(loi(await gui(id, BEN)), TU_CHOI);
  assert.ok((await gui(id, `pty-${HDV}`)).status < 300);
  assert.ok((await gui(cu, BEN)).status < 300);
});

test("điều chỉnh sổ ở đơn dấu 1 ĐÃ chốt: từ chối ngay lúc tạo yêu cầu «Hoa hồng» và «Giảm giá bên đặt chịu», dù hai bên của dòng không phải bên đặt; «Giá vốn» không thuộc lớp này", async () => {
  const w = await dung();
  await datMocSo(w);
  const id = await donB(w);
  // Bước chốt của đơn dấu 1 là việc của lát L5: đặt giờ chốt thẳng vào dữ liệu để tới được vế đang đo (chưa chốt thì câu «chưa tới bước» trả trước).
  for (const t of w.q("SELECT name FROM sqlite_master WHERE type = 'trigger' AND tbl_name = 'orders'")) w.sqlite.exec(`DROP TRIGGER "${t.name}"`);
  w.sqlite.prepare("UPDATE orders SET delivered_at = ? WHERE id = ?").run(new Date().toISOString(), id);
  const ct = String(w.q("SELECT party_id FROM v_pty_owner_company LIMIT 1")[0].party_id);
  const gui = (loaiDong: string, ben: string) => w.call("POST", "/api/ledger/adjustments", { as: KT, body: { loai: "dieu_chinh", orderId: id, benNo: ben, benDuocNo: ct, soTien: 50_000, loaiDong, lyDo: "Bổ sung khoản sau khi chốt" } });
  for (const loai of ["GIAM_GIA_BEN_DAT", "HOA_HONG"]) for (const ben of [BEN, `pty-${HDV}`]) assert.deepEqual(loi(await gui(loai, ben)), TU_CHOI, `${loai} ${ben}`);
  assert.notEqual(loi(await gui("GIA_VON", NCC)).ma, TU_CHOI.ma);
});

test("người khai «Công ty thu» tiền mặt chính là bên đặt của đơn (dữ liệu ghi ngoài đường của mã): người cầm tiền là bên đặt ⇒ câu từ chối rõ, không lỗi 500", async () => {
  const w = await dung();
  await datMocSo(w);
  const id = await donB(w);
  w.sqlite.prepare("UPDATE orders SET booker_party_id = ? WHERE id = ?").run(`pty-${SALES}`, id);
  for (const nt of ["toi", "cong_ty"] as const) await khongGhi(w, id, () => thu(w, id, SALES, 100_000, nt), nt);
  // Lớp máy chủ tự đủ, không nhờ trigger che hộ.
  for (const t of ["bil_receipt_basis_partner", "bil_debt_line_basis_partner"]) w.sqlite.exec(`DROP TRIGGER ${t}`);
  for (const nt of ["toi", "cong_ty"] as const) await khongGhi(w, id, () => thu(w, id, SALES, 100_000, nt), `${nt}, đã gỡ trigger`);
});

test("bên đặt đổi sang chính người đang có tiền mặt chờ: Kế toán xác nhận ⇒ câu từ chối rõ của lớp cơ sở dữ liệu, không lỗi 500, không ghi dở", async () => {
  const w = await dung();
  await datMocSo(w);
  const id = await donB(w);
  phuTrach(w, id);
  assert.equal((await thu(w, id, HDV, 100_000, "toi")).status, 201);
  w.sqlite.prepare("UPDATE orders SET booker_party_id = ? WHERE id = ?").run(`pty-${HDV}`, id);
  await khongGhi(w, id, () => w.call("POST", `/api/ledger/counterparty-receipts/${khoanCuoi(w, id)}/confirm`, { as: KT, body: {} }), "xác nhận");
  assert.equal(Number(w.q("SELECT count(*) AS n FROM bil_receipt_recon WHERE kind_code = 'CONFIRMED'")[0].n), 0);
});
