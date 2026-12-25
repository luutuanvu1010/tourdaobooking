// Sổ vàng golden/so-luong-a-vi-du.json — năm ví dụ của ADR-0283, năm của ADR-0284, sáu dòng của ADR-0287, bản luật mới của SV-PD-40, 42, 43 (lát L7). Mọi ca CHỜ chủ dự án hoặc Kế toán xác nhận.
// LỚP 1: ca tự cân. LỚP 2: chạy từng bước của TỆP trên ứng dụng thật, số lấy từ tệp; lệnh hay khoá đáp án lạ ⇒ đỏ. Bước mang `cho_ghep` mà lát đó chưa ghép (tests/audit/so-luong-a-ghep.mjs) thì
// chuỗi dừng ở đó và phần còn lại hiện thành `todo` có tên. Tên người là GIẢ.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import {
  ADM, BEN, DT, HDV, KT, NCC, SALES, SUP, dauSo, datMocSo, dichVuDau, donB, dongSo, dung, dvCoPhi, dvMau, ghiThay, huyKhoanThu, khoanCuoi, loi, ngayVN, nopThang, phieu, phieuDu, phuTrach, suaSoKhach, thu, veMo,
  xacNhanNop, xacNhanTienMat,
} from "../tests/audit/cua-ve-han-muc-khung.mjs";
import { DA_GHEP } from "../tests/audit/so-luong-a-ghep.mjs";
import { dongCanThu } from "./shared/can-thu-khach.ts";
import { HANDLER_HIDDEN, buildConfirmation } from "./shared/order-confirmation.ts";

type W = Awaited<ReturnType<typeof dung>>;
const tep = JSON.parse(readFileSync(new URL("../golden/so-luong-a-vi-du.json", import.meta.url), "utf8"));
const cases = tep.cac_ca as any[];
const HO_SO: Record<string, string> = { DOI_TAC: BEN, HUONG_DAN_VIEN: `pty-${HDV}` };
const vnd = (n: number) => `${n.toLocaleString("vi-VN")} ₫`;
const buocCua = (c: any): any[] => c.kich_ban.flatMap((k: any) => k.buoc);

test("LỚP 1: đủ ca, mã không trùng, ca chờ xác nhận không có tên người, tiền là số nguyên, ca chưa có đáp án được nêu tên", () => {
  assert.deepEqual(cases.map((c) => c.ma), [
    ...[1, 2, 3, 4, 5].map((n) => `SV-VD-A${n}`), ...[1, 2, 3, 4, 5].map((n) => `SV-VD-B${n}`), ...[1, 2, 3, 4, 5, 6].map((n) => `SV-VD-T${n}`), "SV-PD-40-LA", "SV-PD-42-LA", "SV-PD-43-LA",
  ]);
  for (const c of cases) {
    if (c.xac_nhan.trang_thai === "cho_xac_nhan") assert.deepEqual([c.xac_nhan.nguoi, c.xac_nhan.ngay], [null, null], c.ma);
    else assert.ok(c.xac_nhan.trang_thai === "da_xac_nhan" && c.xac_nhan.nguoi && c.xac_nhan.ngay, c.ma);
    assert.ok(c.nguon.length > 10 && buocCua(c).some((b) => b.dap_an), c.ma);
  }
  const so = (x: unknown): void => { if (typeof x === "number") assert.ok(Number.isInteger(x), String(x)); else if (x && typeof x === "object") Object.values(x).forEach(so); };
  so(cases);
  assert.deepEqual(tep.chua_co_dap_an.ma, ["C-1", "C-2", "C-3", "C-4", "C-5"]);
});

test("LỚP 1: sổ tự cân — số dư đối tác bằng cộng các dòng đã nêu; ngay sau bước chốt số dư sổ bằng Công nợ còn lại; dòng nghĩa vụ cộng phí bằng số đối tác trả khi không đổi số khách", () => {
  let dem = 0;
  for (const c of cases) for (const k of c.kich_ban) {
    let du: number | null = 0; // null = chuỗi có bước không nêu dòng sổ nên không cộng tiếp được
    let doiKhach = false;
    let phi = 0;
    for (const b of k.buoc) {
      const a = b.dap_an ?? {};
      if (b.lenh === "sua_so_khach") doiKhach = true;
      const cuaDoiTac = (a.dong ?? []).filter((d: any) => d.ben === "DOI_TAC");
      phi += cuaDoiTac.filter((d: any) => d.loai === "PHI_DUA_DON").reduce((s: number, d: any) => s + d.so_tien, 0);
      if (du !== null) du += cuaDoiTac.reduce((s: number, d: any) => s + d.so_tien, 0);
      if (a.so_du_doi_tac !== undefined) {
        if (du !== null && a.dong) { assert.equal(du, a.so_du_doi_tac, `${c.ma} «${k.ten}» ${b.lenh}`); dem++; }
        du = a.so_du_doi_tac;
      } else if (!a.dong && ["ke_toan_xac_nhan_nop", "cong_ty_tra", "xac_nhan"].includes(b.lenh)) du = null;
      if (b.lenh === "chot" && a.dong) {
        if (a.phieu_con !== undefined) { assert.equal(a.so_du_doi_tac, a.phieu_con, `${c.ma}: sau chốt sổ và Phiếu là một số`); dem++; }
        const nv = a.dong.filter((d: any) => d.loai === "MUA_GIA_DAI_LY");
        assert.equal(nv.length, 1, c.ma);
        if (!doiKhach && phi > 0) { assert.equal(nv[0].so_tien + phi, c.dau_vao.doi_tac_tra, `${c.ma}: nghĩa vụ + phí`); dem++; }
        if (a.man_so) assert.equal(a.man_so.so_tien, Math.abs(a.so_du_doi_tac), c.ma);
      }
    }
  }
  assert.ok(dem >= 8, `chống bài rỗng: ${dem}`);
});

// ---- LỚP 2 ----
const giay = async (w: W, id: string): Promise<string[]> => {
  const r = await w.call("GET", `/api/orders/${id}/receipt`, { as: SUP });
  assert.equal(r.status, 200, r.text);
  const s = buildConfirmation(r.json.receipt, HANDLER_HIDDEN).blocks.find((b) => b.kind === "summary") as { rows: { label: string; value: string }[] };
  return s.rows.map((x) => `${x.label}: ${x.value}`);
};
const canThu = async (w: W, id: string) => { const r = await w.call("POST", "/api/orders/can-thu", { as: HDV, body: { orderIds: [id] } }); assert.equal(r.status, 200, r.text); return r.json.canThu[id]; };
const manSo = async (w: W) => {
  const r = await w.call("GET", `/api/ledger/ben/${BEN}`, { as: KT });
  if (r.status === 404) return null;
  assert.equal(r.status, 200, r.text);
  const hang = ([["nopTruoc", "nop_truoc"], ["congTyNo", "cong_ty_no"], ["dangGiu", "dang_giu"]] as const).flatMap(([k, nhom]) => (r.json[k]?.don ?? []).map((d: any) => ({ nhom, so_tien: d.soTien })));
  assert.ok(hang.length <= 1, JSON.stringify(hang));
  return hang[0] ?? null;
};
const soDu = (w: W, id: string, ben: string) => dongSo(w, id).filter((d: any) => d.ben === HO_SO[ben]).reduce((s: number, d: any) => s + d.so, 0);
/** Mỗi khoá đáp án một cách đọc; khoá lạ ⇒ đỏ. `truoc` = số dòng sổ trước bước. */
const DOC: Record<string, (w: W, id: string, truoc: number, muon: any) => unknown> = {
  dong: (w, id, truoc) => dongSo(w, id).slice(truoc).map((d: any) => ({ loai: d.loai, ben: Object.keys(HO_SO).find((k) => HO_SO[k] === d.ben) ?? d.ben, so_tien: d.so })),
  so_du_doi_tac: (w, id) => soDu(w, id, "DOI_TAC"),
  so_du_huong_dan_vien: (w, id) => soDu(w, id, "HUONG_DAN_VIEN"),
  man_so: (w) => manSo(w),
  phieu_con: async (w, id) => (await phieu(w, id))?.conLai ?? null,
  so_khoan_thu: (w, id) => w.q("SELECT count(*) AS n FROM bil_payment_receipt WHERE order_id = ?", id)[0].n,
  thu_ho_tien_mat: async (w, id) => (await w.call("POST", "/api/ledger/balances", { as: DT, body: { orderIds: [id] } })).json.noDoiTac[id].thuHoTienMat,
  cho_ke_toan: async (w, id) => (await phieuDu(w, id)).nop.nhanVienCho,
  con_duoc_nop: async (w, id) => (await phieuDu(w, id, SALES)).nop.tran,
  co_qr: async (w, id) => (await phieuDu(w, id, SALES)).qr !== null,
  ve_mo: (w, id) => veMo(w, id),
  // Văn bản nêu các dòng tiền của giấy, không nêu nhãn phụ đứng sau (câu «…và tại quầy» nằm trong chính dòng): so đúng thứ tự các dòng đã nêu.
  giay: async (w, id, _t, muon) => (await giay(w, id)).slice(0, muon.length),
  phan: async (w, id) => (await w.call("GET", `/api/orders/${id}/receipt`, { as: SUP })).json.receipt.phan.map((p: any) => ({ tong: p.tong, da_tra: p.daTra, con_lai: p.conLai })),
  viec: async (w, id) => dongCanThu(await canThu(w, id), vnd).filter((d) => d.loai !== "khong_thu_them").map((d) => d.chu),
  can_thu: async (w, id) => (await canThu(w, id)).canThu,
  vuot_tong: async (w, id) => (await w.call("GET", `/api/orders/${id}/tien-khach`, { as: SUP })).json.tienKhach.nhomKhach.vuot,
  lich_su: (w, id) => w.q("SELECT detail FROM audit_log WHERE order_id = ? AND action = 'customer_paid_changed' ORDER BY rowid DESC LIMIT 1", id)[0].detail,
  trong_so_coc: async (w, id) => { const r = await w.call("GET", "/api/ledger/coc", { as: KT }); assert.equal(r.status, 200, r.text); return r.text.includes(id); },
};
const LENH: Record<string, (w: W, id: string, b: any) => Promise<{ status: number; text: string; json: any }>> = {
  xac_nhan: async () => ({ status: 200, text: "", json: {} }), // đơn đã được dựng và xác nhận trước bước đầu
  sua_so_cua_khach: (w, id, b) => w.call("PUT", `/api/orders/${id}/tien-khach`, { as: SALES, body: {
    expectedUpdatedAt: w.q("SELECT updated_at AS u FROM orders WHERE id = ?", id)[0].u, ...(b.khach_da_tra !== undefined ? { declaredDeposit: b.khach_da_tra } : {}), ...(b.nho_thu_ho !== undefined ? { nhoThuHo: b.nho_thu_ho } : {}),
  } }),
  doi_tac_nop: (w, id, b) => ghiThay(w, id, b.so_tien),
  ke_toan_xac_nhan_nop: (w, id) => xacNhanNop(w, id),
  huong_dan_vien_thu: (w, id, b) => thu(w, id, HDV, b.so_tien, "toi"),
  ke_toan_xac_nhan_tien_mat: (w, id) => xacNhanTienMat(w, khoanCuoi(w, id)),
  ke_toan_huy_khoan_thu: (w, id) => huyKhoanThu(w, khoanCuoi(w, id)),
  khach_tra_quay: (w, id, b) => thu(w, id, SALES, b.so_tien, { nhaCungCapPartyId: NCC }),
  huong_dan_vien_nop: (w, id, b) => nopThang(w, id, b.so_tien, HO_SO.HUONG_DAN_VIEN),
  cong_ty_tra: (w, id, b) => w.call("POST", "/api/ledger/settlements", { as: KT, body: { chieu: "tra", partyId: BEN, phanBo: [{ orderId: id, soTien: b.so_tien }] } }),
  sua_so_khach: (w, id, b) => suaSoKhach(w, id, dichVuDau(w, id), { adult: b.so_khach }),
  huy: (w, id) => w.call("POST", `/api/orders/${id}/status`, { as: ADM, body: { status: "cancelled", lyDo: "KHACH_DOI_Y" } }),
  // Bước chốt mở từ ngày đi: đưa ngày đi về hôm nay ngay trước khi bấm.
  chot: (w, id) => { w.sqlite.prepare("UPDATE order_service SET depart_date = ? WHERE order_id = ?").run(ngayVN(0), id); return w.call("POST", `/api/orders/${id}/delivered`, { as: KT, body: {} }); },
  hoan_thanh: (w, id) => w.call("POST", `/api/orders/${id}/completed`, { as: KT, body: {} }),
};

/** Dựng đơn theo `dau_vao` và kiểm số đầu vào đúng là số của đơn. */
async function dungDon(c: any): Promise<{ w: W; id: string }> {
  const v = c.dau_vao;
  const w = await dung({ tyLeBp: v.hoa_hong_ty_le_bp, phi: v.dich_vu === "co_phi", checkin: v.tra_luc_checkin === true });
  if (v.dich_vu === "mau_va_quay" || v.dich_vu === "dich_vu_1_trieu") w.sqlite.exec("UPDATE catalog_item SET price_adult = 500000 WHERE code IN ('ZC1', 'ZQ1')");
  if (v.dich_vu === "mau_va_quay") assert.equal((await w.call("POST", "/api/tra-luc-checkin/dich-vu", { as: ADM, body: { targetKind: "SERVICE", targetCode: "ZQ1", allowed: true } })).status, 200);
  const nam = (ma: string) => ({ ...dvMau(ma), catalogPriceSeen: { adult: 500_000 } });
  const dv = ({ mau: () => [dvMau()], co_phi: () => [dvCoPhi(v.phi_moi_khach)], mau_va_quay: () => [nam("ZC1"), nam("ZQ1")], dich_vu_1_trieu: () => [nam("ZC1")] } as Record<string, () => unknown[]>)[v.dich_vu]!();
  if (v.luat !== "cu") await datMocSo(w);
  const id = await donB(w, {
    ...(v.tra_luc_checkin ? { traLucCheckin: true } : {}), ...(v.khach_da_tra ? { declaredDeposit: v.khach_da_tra } : {}), ...(v.nho_thu_ho ? { nhoThuHo: v.nho_thu_ho } : {}),
  }, dv);
  phuTrach(w, id);
  assert.equal(dauSo(w, id), v.luat === "cu" ? 0 : 1);
  assert.equal(w.q("SELECT total AS t FROM orders WHERE id = ?", id)[0].t, v.gia_ban_le, `${c.ma}: giá bán của đơn`);
  if (v.doi_tac_tra !== undefined) assert.equal((await phieu(w, id))!.tong, v.doi_tac_tra, `${c.ma}: số đối tác trả Tour Đảo`);
  return { w, id };
}

for (const c of cases) for (const k of c.kich_ban) {
  const cho = k.buoc.findIndex((b: any) => b.cho_ghep && !(DA_GHEP as Record<string, boolean>)[b.cho_ghep]);
  const chay = cho === -1 ? k.buoc : k.buoc.slice(0, cho);
  test(`LỚP 2 ${c.ma} «${k.ten}»: ${chay.length} bước khớp từng đồng`, async () => {
    const { w, id } = await dungDon(c);
    for (const [i, b] of chay.entries()) {
      const ten = `${c.ma} «${k.ten}» bước ${i + 1} ${b.lenh}`;
      assert.ok(LENH[b.lenh], `${ten}: lệnh lạ`);
      const truoc = b.lenh === "xac_nhan" ? 0 : dongSo(w, id).length;
      const r = await LENH[b.lenh]!(w, id, b);
      if (b.tu_choi) {
        assert.equal(r.status, 409, `${ten}: phải bị từ chối, ${r.text}`);
        if (typeof b.tu_choi === "string") assert.equal(loi(r).ma, b.tu_choi, ten);
        if (DA_GHEP.L5) for (const chu of b.cau_khi_da_ghep ?? []) assert.ok(loi(r).cau.includes(chu), `${ten}: câu «${loi(r).cau}» thiếu «${chu}»`);
      } else assert.ok(r.status >= 200 && r.status < 300, `${ten}: ${r.status} ${r.text}`);
      for (const [khoa, muon] of Object.entries(b.dap_an ?? {})) {
        assert.ok(DOC[khoa], `${ten}: khoá đáp án lạ «${khoa}»`);
        assert.deepEqual(await DOC[khoa]!(w, id, truoc, muon), muon, `${ten}: ${khoa}`);
      }
    }
  });
  if (cho !== -1) test(`LỚP 2 ${c.ma} «${k.ten}»: ${k.buoc.length - cho} bước sau, từ «${k.buoc[cho].lenh}», chờ ghép ${k.buoc[cho].cho_ghep}`, { todo: true });
}

test("cờ chờ ghép còn đúng: mã của bước chốt đã có mà cờ L5 còn tắt (hoặc ngược lại) ⇒ đỏ, nhắc bật ở tests/audit/so-luong-a-ghep.mjs", async () => {
  const { w, id } = await dungDon(cases[0]);
  assert.equal((await LENH.doi_tac_nop!(w, id, { so_tien: 997_500 })).status, 201);
  assert.equal((await LENH.ke_toan_xac_nhan_nop!(w, id, {})).status, 200);
  assert.equal((await LENH.chot!(w, id, {})).status, DA_GHEP.L5 ? 200 : 409);
});

test("ca chờ xác nhận được đếm để điều phối chặn gộp (điểm dừng D2)", (t) => {
  const cho = cases.filter((c) => c.xac_nhan.trang_thai !== "da_xac_nhan").map((c) => c.ma);
  if (cho.length > 0) t.diagnostic(`${cho.length} ca chờ xác nhận: ${cho.join(", ")}`);
});
