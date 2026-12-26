// MƯỜI VÍ DỤ của đơn theo luật sổ mới trên API THẬT (wrangler dev, D1 local tạm): năm ví dụ của ADR-0283 (SV-VD-A*), năm của ADR-0284 (SV-VD-B*) — lát L7. Bước và đáp án đọc thẳng từ
// golden/so-luong-a-vi-du.json, không chép số ở đây; lệnh hay khoá đáp án lạ ⇒ dừng. Bước mang `cho_ghep` mà lát đó chưa ghép (khoá `da_ghep` của tệp đó) thì chuỗi dừng ở đó, in ra.
// Mốc đặt trên D1 TẠM của lượt chạy và DỪNG ở `finally`; phí đưa đón cũng tắt ở `finally`. Mã danh mục riêng ZLA1 (Tour Đảo), ZLA2 (quầy nhà cung cấp); mỗi kịch bản con một đối tác dùng một lần
// với mức hoa hồng riêng, một nhà cung cấp dùng một lần. Để lại đơn đã xác nhận mang dấu 1. Tên, SĐT là GIẢ.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ACCOUNTS, call, ensureFakeCatalog, gieoTaiKhoanLai, orderInput, session, sql, sqlRows, vnDate } from "./lib.mjs";
import { dungPhiDon, luotDon } from "./lib-phi-don.mjs";

const VANG = JSON.parse(readFileSync(new URL("../../golden/so-luong-a-vi-du.json", import.meta.url), "utf8"));
const DA_GHEP = VANG.da_ghep;
const ca = VANG.cac_ca.filter((c) => /^SV-VD-[AB]/.test(c.ma));
assert.equal(ca.length, 10, "đủ mười ví dụ");
await ensureFakeCatalog();
const AT = "'2026-01-01T00:00:00.000Z'";
const datGia = (gia) => sql(`INSERT INTO catalog_item (code,name,unit,price_adult,in_sheet,first_seen_at,updated_at) VALUES ('ZLA1','Tour ví dụ luật mới','perPax',${gia},1,${AT},${AT}), ('ZLA2','Vé quầy ví dụ','perPax',${gia},1,${AT},${AT})
  ON CONFLICT(code) DO UPDATE SET price_adult = excluded.price_adult, in_sheet = 1`);
await datGia(525000);
const tag = Date.now().toString(36);
const SA = await session(ACCOUNTS.superAdmin);
const ADM = await session(ACCOUNTS.admin);
const KT = await session(ACCOUNTS.accountant);
const BAN = await session(ACCOUNTS.salesA);
const HDV = await session(ACCOUNTS.field);
const [{ id: hdvId, party_id: hdvHoSo }] = await sqlRows(`SELECT id, party_id FROM staff WHERE phone = '${ACCOUNTS.field.phone}'`);
const phai = (r, ma, ten) => { assert.ok(ma === "2xx" ? r.status >= 200 && r.status < 300 : r.status === ma, `${ten}: ${r.status} ${JSON.stringify(r.body)}`); return r; };
const datMoc = async (ngay) => {
  const { tuLuc } = phai(await call(SA, "GET", "/api/moc-so-luong-a"), 200, "đọc mốc").body;
  phai(await call(SA, "POST", "/api/moc-so-luong-a", { ngay, tuLucDaDoc: tuLuc }), 200, "đặt mốc");
};
for (const ma of ["ZLA1", "ZLA2"]) {
  phai(await call(SA, "POST", "/api/tra-luc-checkin/dich-vu", { targetKind: "SERVICE", targetCode: ma, allowed: true }), 200, "bật Trả lúc check-in");
  phai(await call(SA, "POST", "/api/cai-dat/xac-nhan-don", { pham: "SERVICE", ma, canXacNhan: false }), 200, "tắt cần xác nhận");
}
// Nhà cung cấp bán tại quầy.
const NCC = `e2e-la-ncc-${tag}`;
await sql(`INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES ('${NCC}', 'ORGANIZATION', 'Quầy Ví Dụ ${tag}', 1, ${AT}, ${AT}); INSERT INTO pty_organization (party_id, legal_name, created_at, updated_at) VALUES ('${NCC}', 'Quầy Ví Dụ ${tag}', ${AT}, ${AT});
  INSERT INTO pty_party_role (id, party_id, role_type_code, valid_from_date, created_at, updated_at) VALUES ('${NCC}-r', '${NCC}', 'SUPPLIER', '2026-01-01', ${AT}, ${AT})`.replace(/\n/g, " "));
phai(await call(KT, "POST", "/api/pricing/cung-ung", { phamVi: "SERVICE", catalogCode: "ZLA2", nguoiBanPartyId: NCC, tyLeMuaBp: 8000, tuNgay: vnDate(0) }), 201, "điều khoản cung ứng");

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d, 0x49, 0x48, 0x44, 0x52, 7, 7, 7]).toString("base64");
const khoan = async (id) => (await sqlRows(`SELECT id FROM bil_payment_receipt WHERE order_id = '${id}' AND reverses_id IS NULL ORDER BY rowid DESC LIMIT 1`))[0].id;
let demMa = 0;
/** Mỗi lệnh của tệp một lời gọi API. `x` = { id, ben } của đơn. */
const LENH = {
  xac_nhan: async () => ({ status: 200, body: {} }),
  sua_so_cua_khach: async (x, b) => call(BAN, "PUT", `/api/orders/${x.id}/tien-khach`, { expectedUpdatedAt: (await call(BAN, "GET", `/api/orders/${x.id}`)).body.order.updatedAt,
    ...(b.khach_da_tra !== undefined ? { declaredDeposit: b.khach_da_tra } : {}), ...(b.nho_thu_ho !== undefined ? { nhoThuHo: b.nho_thu_ho } : {}) }),
  doi_tac_nop: (x, b) => call(BAN, "POST", `/api/orders/${x.id}/khoan-nop-thay`, { soTien: b.so_tien, ngayChuyen: vnDate(0), khachDaTra: 0, bienLai: { noiDung: PNG } }),
  ke_toan_xac_nhan_nop: async (x) => {
    const [n] = await sqlRows(`SELECT id, amount FROM bil_agent_remittance WHERE order_id = '${x.id}' ORDER BY rowid DESC LIMIT 1`);
    return call(KT, "POST", `/api/orders/${x.id}/khoan-nop/${n.id}/xac-nhan`, { maGiaoDich: `LA${tag.toUpperCase()}${String(++demMa).padStart(3, "0")}`, soThucChuyen: n.amount });
  },
  huong_dan_vien_thu: (x, b) => call(HDV, "POST", `/api/orders/${x.id}/payments`, { soTien: b.so_tien, hinhThuc: "CASH", nguoiThu: "toi" }),
  // Như màn của Kế toán: đọc số đối tác còn nợ trước khi bấm, khoản vượt thì gửi kèm số vượt đã thấy (lời chủ 25/12/2026).
  ke_toan_xac_nhan_tien_mat: async (x) => {
    const p = phai(await call(KT, "GET", `/api/orders/${x.id}/payments`), 200, "tiền của đơn").body;
    const rid = await khoan(x.id);
    const vuot = Math.max(0, p.lanThu.find((l) => l.id === rid).soTien - Math.max(0, p.noDoiTac?.no ?? 0));
    return call(KT, "POST", `/api/ledger/counterparty-receipts/${rid}/confirm`, vuot > 0 ? { vuotDaXem: vuot } : {});
  },
  khach_tra_quay: (x, b) => call(BAN, "POST", `/api/orders/${x.id}/payments`, { soTien: b.so_tien, hinhThuc: "CASH", nguoiThu: { nhaCungCapPartyId: NCC } }),
  huong_dan_vien_nop: (x, b) => call(KT, "POST", "/api/ledger/settlements", { chieu: "nop", partyId: hdvHoSo, phanBo: [{ orderId: x.id, soTien: b.so_tien }] }),
  cong_ty_tra: (x, b) => call(KT, "POST", "/api/ledger/settlements", { chieu: "tra", partyId: x.ben, phanBo: [{ orderId: x.id, soTien: b.so_tien }] }),
  sua_so_khach: async (x, b) => call(ADM, "POST", `/api/orders/${x.id}/money-edit`, { lyDo: "KHAC", services: [{ id: (await sqlRows(`SELECT id FROM order_service WHERE order_id = '${x.id}' ORDER BY sort_order LIMIT 1`))[0].id, pax: { adult: b.so_khach, child: 0, senior: 0, infant: 0 } }] }),
  huy: (x) => call(ADM, "POST", `/api/orders/${x.id}/status`, { status: "cancelled", lyDo: "KHACH_DOI_Y" }),
  chot: async (x) => { await sql(`UPDATE order_service SET depart_date = '${vnDate(0)}' WHERE order_id = '${x.id}'`); return call(KT, "POST", `/api/orders/${x.id}/delivered`, {}); },
  hoan_thanh: (x) => call(KT, "POST", `/api/orders/${x.id}/completed`, {}),
};
const dongSo = async (x) => (await sqlRows(`SELECT kind_code AS loai, debtor_party_id AS no, creditor_party_id AS co, amount AS so, (creditor_party_id IN (SELECT party_id FROM v_pty_owner_company)) AS vao FROM bil_debt_line WHERE order_id = '${x.id}' ORDER BY rowid`))
  .map((r) => ({ loai: r.loai, ben: (r.vao ? r.no : r.co) === x.ben ? "DOI_TAC" : (r.vao ? r.no : r.co) === hdvHoSo ? "HUONG_DAN_VIEN" : "khac", so_tien: r.vao ? r.so : -r.so }));
const soDu = async (x, ben) => (await dongSo(x)).filter((d) => d.ben === ben).reduce((s, d) => s + d.so_tien, 0);
/** Thẻ «Đối tác nợ» của Sổ công nợ (bản 3.121): mỗi lần đọc Phiếu thì so luôn đơn đó trên thẻ — cùng bốn số; hết nợ, đã huỷ hoặc đã «Hoàn thành» thì không có trong thẻ. */
let soLanSoThe = 0;
const soThe = async (x, p) => {
  const the = phai(await call(KT, "GET", "/api/ledger/doi-tac-no"), 200, "thẻ «Đối tác nợ»").body;
  const d = [...the.doiTac, ...the.khachLe.hang].flatMap((h) => h.don.map((y) => ({ ...y, ben: h.partyId }))).find((y) => y.orderId === x.id);
  const daXong = async () => !!phai(await call(KT, "GET", `/api/orders/${x.id}`), 200, "đơn").body.order.completedAt; // qua API, nhanh hơn đọc D1 bằng lệnh wrangler
  if (!p || p.conLai === 0 || (await daXong())) return assert.equal(d, undefined, "đơn không còn nợ không có trong thẻ");
  assert.deepEqual([d?.ben, d?.tong, d?.daThu, d?.daTraLai ?? 0, d?.conLai], [x.ben, p.tong, p.daThu, p.daTraLai ?? 0, p.conLai], "thẻ «Đối tác nợ» = Phiếu công nợ");
  soLanSoThe++;
};
const phieu = async (x) => { const r = await call(KT, "GET", `/api/orders/${x.id}/cong-no-dai-ly`); const p = r.status === 200 ? r.body.phieu : null; await soThe(x, p); return p; };
const giay = async (x) => phai(await call(BAN, "GET", `/api/orders/${x.id}/receipt`), 200, "biên nhận").body.receipt;
const canThu = async (x) => phai(await call(HDV, "POST", "/api/orders/can-thu", { orderIds: [x.id] }), 200, "cần thu").body.canThu[x.id];
const soTrongChu = (s) => { const m = /:\s*([\d.]+) ₫/.exec(s) ?? /([\d.]+) ₫/.exec(s); return Number(m[1].replaceAll(".", "")); };
/** Cách đọc từng khoá đáp án. Giấy và dòng việc đọc bằng SỐ của phản hồi API (chữ trên giấy đã so ở src/so-vang-so-luong-a-vi-du.test.ts, bằng chính hàm dựng ảnh). */
const DOC = {
  dong: async (x, muon, truoc) => (await dongSo(x)).slice(truoc),
  so_du_doi_tac: (x) => soDu(x, "DOI_TAC"),
  so_du_huong_dan_vien: (x) => soDu(x, "HUONG_DAN_VIEN"),
  man_so: async (x) => {
    const b = (await call(KT, "GET", `/api/ledger/ben/${x.ben}`)).body;
    const ds = [["nopTruoc", "nop_truoc"], ["congTyNo", "cong_ty_no"], ["dangGiu", "dang_giu"]].flatMap(([k, nhom]) => (b[k]?.don ?? []).map((d) => ({ nhom, so_tien: d.soTien })));
    assert.ok(ds.length <= 1, JSON.stringify(ds));
    return ds[0] ?? null;
  },
  phieu_con: async (x) => (await phieu(x))?.conLai ?? null,
  so_khoan_thu: async (x) => (await sqlRows(`SELECT count(*) AS n FROM bil_payment_receipt WHERE order_id = '${x.id}'`))[0].n,
  thu_ho_tien_mat: async (x) => phai(await call(KT, "POST", "/api/ledger/balances", { orderIds: [x.id] }), 200, "số nợ").body.noDoiTac[x.id].thuHoTienMat,
  ve_mo: async (x) => phai(await call(ADM, "GET", `/api/ve/don/${x.id}`), 200, "khối vé").body.thuDu,
  vuot_tong: async (x) => phai(await call(SA, "GET", `/api/orders/${x.id}/tien-khach`), 200, "số của khách").body.tienKhach.nhomKhach.vuot,
  can_thu: async (x) => (await canThu(x)).canThu,
  trong_so_coc: async (x) => JSON.stringify(phai(await call(KT, "GET", "/api/ledger/coc"), 200, "sổ cọc").body).includes(x.id),
  lich_su: async (x) => (await sqlRows(`SELECT detail FROM audit_log WHERE order_id = '${x.id}' AND action = 'customer_paid_changed' ORDER BY rowid DESC LIMIT 1`))[0].detail,
  phan: async (x) => (await giay(x)).phan.map((p) => ({ tong: p.tong, da_tra: p.daTra, con_lai: p.conLai })),
};
const soSanhGiay = async (x, muon, ten) => {
  const r = await giay(x);
  for (const dong of muon) {
    const so = soTrongChu(dong);
    const thay = /^(Tổng giá công bố|Tổng cộng)/.test(dong) ? r.total : /^Đã trả cho nơi bán/.test(dong) ? r.tienKhach.daTraNoiBan : /^Phải thu/.test(dong) ? r.conLai : /^Trả tiền mặt cho hướng dẫn viên/.test(dong) ? r.tienKhach.canThuCheckin : undefined;
    if (thay !== undefined) assert.equal(thay, so, `${ten}: giấy «${dong}»`);
  }
};
const soSanhViec = async (x, muon, ten) => {
  const c = await canThu(x);
  for (const dong of muon) {
    const [khoa, ma] = /^Cần thu của khách/.test(dong) ? ["canThu", "can_thu"] : /^Đã báo thu/.test(dong) ? ["choXacNhan", "cho_xac_nhan"] : ["daThuHo", "da_thu_du"];
    assert.deepEqual([c[khoa], c.trangThai], [soTrongChu(dong), ma], `${ten}: «${dong}»`);
  }
};

let phi = null;
let soBuoc = 0;
const cho = [];
try {
  await datMoc(vnDate(0));
  for (const c of ca) {
    const v = c.dau_vao;
    const nam = v.dich_vu === "mau_va_quay" || v.dich_vu === "co_phi";
    await datGia(nam ? 500000 : 525000);
    if (v.dich_vu === "co_phi" && phi === null) phi = await dungPhiDon(ADM, { nhan: "LAV", muc: v.phi_moi_khach });
    if (v.dich_vu !== "co_phi" && phi !== null) { await phi.donDep(); phi = null; }
    for (const k of c.kich_ban) {
      const tk = await gieoTaiKhoanLai(`Đối tác ví dụ ${c.ma} ${tag}`, ["PARTNER"]);
      phai(await call(KT, "POST", "/api/pricing/hoa-hong", { doiTuong: { loai: "DOI_TAC", partyId: tk.partyId }, phamVi: "ALL", kieu: "RATE", tyLeBp: v.hoa_hong_ty_le_bp, tuNgay: vnDate(0) }), 201, "mức hoa hồng");
      const dv = (ma) => ({ kind: "catalog", catalogCode: ma, pax: { adult: 2, child: 0, senior: 0, infant: 0 }, catalogPriceSeen: { adult: nam ? 500000 : 525000 }, departDate: vnDate(4),
        ...(phi ? { pickupChoice: "DON", legs: [luotDon(phi.ks.id, phi.phiDon)] } : { pickupChoice: "KHONG_DON", legs: [] }) });
      const lap = phai(await call(BAN, "POST", "/api/orders", orderInput({
        customerName: `Khách Ví Dụ ${tag}`, customerPhone: "0913571390", bookerPartyId: tk.partyId, handlerStaffId: hdvId, paymentTerm: "PREPAID", services: v.dich_vu === "mau_va_quay" ? [dv("ZLA1"), dv("ZLA2")] : [dv("ZLA1")],
        ...(v.tra_luc_checkin ? { traLucCheckin: true, nhoThuHo: v.nho_thu_ho ?? 0, daXemThuHo: true } : {}), ...(v.khach_da_tra ? { declaredDeposit: v.khach_da_tra } : {}),
      })), 201, `${c.ma} lập đơn`);
      const x = { id: lap.body.order.id, ben: tk.partyId };
      phai(await call(BAN, "POST", `/api/orders/${x.id}/status`, { status: "confirmed" }), 200, `${c.ma} xác nhận`);
      assert.deepEqual((await sqlRows(`SELECT agent_ledger_basis AS dau, total FROM orders WHERE id = '${x.id}'`))[0], { dau: 1, total: v.gia_ban_le }, c.ma);
      if (v.doi_tac_tra !== undefined) assert.equal((await phieu(x)).tong, v.doi_tac_tra, `${c.ma}: số đối tác trả Tour Đảo`);
      let xong = 0;
      for (const [i, b] of k.buoc.entries()) {
        if (b.cho_ghep && !DA_GHEP[b.cho_ghep]) { cho.push(`${c.ma} «${k.ten}» từ «${b.lenh}» (${k.buoc.length - i} bước, chờ ${b.cho_ghep})`); break; }
        const ten = `${c.ma} «${k.ten}» bước ${i + 1} ${b.lenh}`;
        assert.ok(LENH[b.lenh], `${ten}: lệnh lạ`);
        const truoc = b.lenh === "xac_nhan" ? 0 : (await dongSo(x)).length;
        const r = await LENH[b.lenh](x, b);
        if (b.tu_choi) {
          phai(r, 409, `${ten}: phải bị từ chối`);
          if (typeof b.tu_choi === "string") assert.equal(r.body.error.code, b.tu_choi, ten);
        } else phai(r, "2xx", ten);
        for (const [khoa, muon] of Object.entries(b.dap_an ?? {})) {
          if (khoa === "giay") { await soSanhGiay(x, muon, ten); continue; }
          if (khoa === "viec") { await soSanhViec(x, muon, ten); continue; }
          assert.ok(DOC[khoa], `${ten}: khoá đáp án lạ «${khoa}»`);
          assert.deepEqual(await DOC[khoa](x, muon, truoc), muon, `${ten}: ${khoa}`);
        }
        xong++;
        soBuoc++;
      }
      console.log(`✓ ${c.ma} «${k.ten}»: ${xong}/${k.buoc.length} bước khớp`);
    }
  }
} finally {
  if (phi !== null) await phi.donDep();
  await datMoc(null);
}
for (const d of cho) console.log(`· chờ ghép: ${d}`);
assert.ok(soBuoc >= 40, `chống bài rỗng: ${soBuoc} bước`);
assert.ok(soLanSoThe >= 10, `chống bài rỗng: thẻ «Đối tác nợ» mới so ${soLanSoThe} lần`);
console.log(`E2E SO LUONG A VI DU OK (${soBuoc} bước, ${cho.length} chuỗi chờ ghép; thẻ «Đối tác nợ» khớp Phiếu ${soLanSoThe} lần)`);
