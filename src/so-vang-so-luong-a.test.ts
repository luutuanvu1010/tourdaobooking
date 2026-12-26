// Sổ vàng golden/so-luong-a.json — sổ chỉ ghi số đối tác phải trả Tour Đảo (ADR-0283), tiền mặt nhân viên thu hộ chờ Kế toán xác nhận (ADR-0287). AI KHÔNG tự đánh dấu ca nào là đã xác nhận.
// LỚP 1: ca tự cân (phép cộng của Phiếu; số dư sổ khớp Phiếu sau chốt). LỚP 2: chạy từng bước của TỆP trên ứng dụng thật, số lấy từ tệp.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { ADM, BEN, HDV, KT, NCC, datMocSo, dichVuDau, donB, dongSo, dung, dvCoPhi, dvMau, ghiThay, huyKhoanThu, khoanCuoi, ngayVN, nopThang, phieuDu, phuTrach, suaSoKhach, thu, veMo, xacNhanNop, xacNhanTienMat } from "../tests/audit/cua-ve-han-muc-khung.mjs";
import { benLaNhaCungCap, ghiTayMuc } from "../tests/audit/so-luong-a-chot-tay.mjs";
import { theKhopPhieu } from "../tests/audit/the-doi-tac-no-khop-phieu.mjs";

const cases = (JSON.parse(readFileSync(new URL("../golden/so-luong-a.json", import.meta.url), "utf8")) as { cac_ca: any[] }).cac_ca;

test("sổ vàng cách ghi sổ mới LỚP 1: đủ năm ví dụ của ADR-0283 và sáu dòng của ADR-0287, mã không trùng; ca chờ xác nhận không có tên người; Phiếu tự cộng đúng; sau chốt số dư sổ = Công nợ còn lại", () => {
  const ma = cases.map((c) => c.ma);
  assert.equal(new Set(ma).size, ma.length);
  for (const m of ["SV-LA-31", "SV-LA-32", "SV-LA-33", "SV-LA-34", "SV-LA-35", ...Array.from({ length: 6 }, (_, i) => `SV-TM-0${i + 1}`)]) assert.ok(ma.includes(m), m);
  let soBuocSauChot = 0;
  for (const c of cases) {
    if (c.xac_nhan.trang_thai === "cho_xac_nhan") assert.deepEqual([c.xac_nhan.nguoi, c.xac_nhan.ngay], [null, null], c.ma);
    else assert.ok(c.xac_nhan.trang_thai === "da_xac_nhan" && c.xac_nhan.nguoi && c.xac_nhan.ngay, c.ma);
    let daChot = false;
    for (const b of c.buoc) {
      const d = b.dap_an;
      if (b.lenh === "chot" && !b.ma_loi) daChot = true;
      if (d.phieu) assert.equal(d.phieu.tong - d.phieu.da_thu + (d.phieu.da_tra_lai ?? 0), d.phieu.con_lai, `${c.ma} ${b.lenh}: Tổng − Đã thu + đã trả lại`);
      if (daChot && d.phieu) { soBuocSauChot++; assert.equal(d.so_doi_tac, d.phieu.con_lai - (d.gia_von_con_no ?? 0), `${c.ma} ${b.lenh}: số dư sổ = Công nợ còn lại trừ giá vốn còn nợ`); }
      if (d.so_doi_tac !== undefined) assert.equal((d.so_cong_no.dang_giu ?? 0) + (d.so_cong_no.no_theo_so ?? 0) - (d.so_cong_no.nop_truoc ?? 0) - (d.so_cong_no.cong_ty_no ?? 0), d.so_doi_tac, `${c.ma} ${b.lenh}: các nhóm của Sổ công nợ cộng lại bằng số dư`);
    }
  }
  assert.ok(soBuocSauChot >= 10, "chống bài rỗng");
});

for (const c of cases) {
  test(`sổ vàng cách ghi sổ mới LỚP 2: ${c.ma} — ${c.nguon}`, async () => {
    const v = c.dau_vao;
    const w = await dung({ tyLeBp: v.hoa_hong_bp, checkin: !!v.checkin, phi: v.dich_vu === "co_phi" });
    if (v.ben_dat_la_nha_cung_cap) await benLaNhaCungCap(w);
    if (!v.don_cu) await datMocSo(w);
    const homNay = ngayVN(0);
    const dv = v.dich_vu === "co_phi" ? dvCoPhi(v.phi_moi_khach) : { ...dvMau(), departDate: homNay };
    const id = await donB(w, { ...(v.checkin ? { traLucCheckin: true } : {}), ...(v.khach_da_tra_doi_tac ? { declaredDeposit: v.khach_da_tra_doi_tac } : {}), ...(v.nho_thu_ho ? { nhoThuHo: v.nho_thu_ho, daXemThuHo: true } : {}) }, [dv, ...(v.kem_ve_quay ? [{ ...dvMau("ZQ1"), departDate: homNay }] : [])]);
    if (v.dich_vu === "co_phi") w.sqlite.prepare("UPDATE order_service SET depart_date = ? WHERE order_id = ?").run(homNay, id); // đơn có đón phải lập trước ngày đi; dời ngày để bấm được bước chốt
    phuTrach(w, id);
    if (v.ben_dat_la_nha_cung_cap) await ghiTayMuc(w, id, v.hoa_hong_bp);
    const nop = async (so: number) => { const g = await ghiThay(w, id, so); return g.status === 201 ? xacNhanNop(w, id) : g; };
    if (v.da_nop) assert.equal((await nop(v.da_nop)).status, 200);
    const LENH: Record<string, (b: any) => Promise<any>> = {
      xem: async () => ({ status: 200 }),
      nop: (b) => nop(b.so),
      nop_cho: (b) => ghiThay(w, id, b.so),
      kt_xac_nhan_nop: (b) => xacNhanNop(w, id, KT, b.vuot_da_xem ? { vuotDaXem: b.vuot_da_xem } : {}),
      hdv_thu: (b) => thu(w, id, HDV, b.so, "toi"),
      kt_xac_nhan_thu: () => xacNhanTienMat(w, khoanCuoi(w, id)),
      // Khách trả tại quầy, Kế toán tự ghi nên coi như đã xác nhận; Công ty hoàn cho khách tiền thuộc phần quầy.
      quay_thu: (b) => thu(w, id, KT, b.so, { nhaCungCapPartyId: NCC }),
      hoan_phan_quay: (b) => w.call("POST", "/api/ledger/refunds", { as: KT, body: { orderId: id, soTien: b.so, hinhThuc: "BANK_TRANSFER", nguoiTra: "cong_ty", thuocPhan: { nhaCungCapPartyId: NCC } } }),
      kt_huy_thu: () => huyKhoanThu(w, khoanCuoi(w, id)),
      hdv_nop: (b) => nopThang(w, id, b.so, `pty-${HDV}`),
      cong_ty_tra: (b) => w.call("POST", "/api/ledger/settlements", { as: KT, body: { chieu: "tra", partyId: BEN, phanBo: [{ orderId: id, soTien: b.so }] } }),
      bot_khach: (b) => suaSoKhach(w, id, dichVuDau(w, id), { adult: b.so }),
      huy: () => w.call("POST", `/api/orders/${id}/status`, { as: ADM, body: { status: "cancelled", lyDo: "KHACH_DOI_Y" } }),
      chot: () => w.call("POST", `/api/orders/${id}/delivered`, { as: KT, body: {} }),
      hoan_thanh: () => w.call("POST", `/api/orders/${id}/completed`, { as: KT, body: {} }),
    };
    for (const [i, b] of c.buoc.entries()) {
      const cho = `${c.ma} bước ${i + 1} (${b.lenh})`;
      assert.ok(LENH[b.lenh], `${cho}: lệnh lạ`);
      const r = await LENH[b.lenh]!(b);
      if (b.ma_loi) assert.deepEqual([r.status, r.json?.error?.code], [409, b.ma_loi], cho);
      else assert.ok(r.status < 300, `${cho}: ${r.text}`);
      const d = b.dap_an;
      if (d.so_doi_tac !== undefined) {
        assert.equal(dongSo(w, id).filter((x: any) => x.ben === BEN).reduce((s: number, x: any) => s + x.so, 0), d.so_doi_tac, `${cho}: số dư sổ`);
        const so = (await w.call("GET", `/api/ledger/ben/${BEN}`, { as: KT })).json;
        const nhom = Object.fromEntries([["dang_giu", so.dangGiu], ["cong_ty_no", so.congTyNo], ["nop_truoc", so.nopTruoc], ["no_theo_so", so.noTheoSo]].map(([k, x]: any) => [k, (x?.don ?? []).reduce((s: number, e: any) => s + e.soTien, 0)]).filter(([, x]) => x !== 0));
        assert.deepEqual([nhom, so.lech ?? 0], [d.so_cong_no, 0], `${cho}: nhóm ở Sổ công nợ`);
      }
      if (d.phieu === null) assert.notEqual((await w.call("GET", `/api/orders/${id}/cong-no-dai-ly`, { as: KT })).status, 200, `${cho}: đơn huỷ không có Phiếu`);
      else {
        const p = await phieuDu(w, id);
        assert.deepEqual({ tong: p.tong, da_thu: p.daThu, con_lai: p.conLai, ...(p.daTraLai ? { da_tra_lai: p.daTraLai } : {}) }, d.phieu, `${cho}: Phiếu`);
        if (d.cho !== undefined) assert.equal(p.nop.nhanVienCho ?? 0, d.cho, `${cho}: tiền mặt chờ Kế toán`);
        if (d.con_nop_duoc !== undefined) assert.deepEqual([p.nop.tran, p.qr?.soTien ?? 0], [d.con_nop_duoc, d.con_nop_duoc], `${cho}: số còn được nộp và số trên QR`);
      }
      if (d.ve_mo !== undefined) assert.equal(await veMo(w, id), d.ve_mo, `${cho}: vé`);
      await theKhopPhieu(w, `${cho}: thẻ «Đối tác nợ»`);
    }
  });
}
