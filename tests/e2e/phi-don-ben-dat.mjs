// PHÍ ĐƯA ĐÓN CHỈ ĐỐI TÁC TRẢ CÔNG TY (ADR-0251, bản 4 Task 8) trên API THẬT (wrangler dev, D1 local tạm): bốn ca sổ vàng SV-PD-40…43 (golden/phi-dua-don.json, khoá
// `cac_ca_ben_dat_tra`) từ Đối tác lập đơn tới «Đối tác đã trả đủ»: tổng đơn, phải thu, biên nhận (không phí), khối «Hoa hồng của bạn» (phí + «Bạn trả Công ty» = phiếu), phiếu
// công nợ, công nợ còn lại, số dư sổ đối tác ↔ Công ty. Cộng một đơn LUẬT CŨ (dấu 0, gieo bằng sql() như đơn xác nhận trước ngày phát hành): biên nhận vẫn có dòng phí, tổng gồm phí.
// D1 chung với kịch bản khác: mã danh mục riêng ZPB1 (cờ «cần xác nhận» tắt, trả về cuối kịch bản); bốn tài khoản Đối tác dùng một lần, mức hoa hồng RIÊNG của từng hồ sơ
// (không đụng mức theo vai); phí đưa đón bật từ hôm nay rồi tắt ở `finally` (tests/e2e/lib-phi-don.mjs — đầu ca đòi phí đang tắt). Chỉ đọc tài khoản dùng chung.
import assert from "node:assert/strict";
import { ACCOUNTS, call, catalogService, ensureFakeCatalog, gieoTaiKhoanLai, orderInput, session, sql, sqlRows, truocMocBd1, vnDate } from "./lib.mjs";
import { conVeKemPhi, dungPhiDon, luotDon } from "./lib-phi-don.mjs";

await ensureFakeCatalog();
const AT = "'2026-01-01T00:00:00.000Z'";
await sql(`INSERT INTO catalog_item (code,name,unit,price_adult,price_child,price_senior,price_infant,note_child,note_senior,note_infant,sheet_row,in_sheet,first_seen_at,updated_at) VALUES
  ('ZPB1','Dịch vụ phí bên đặt thử','perPax',500000,NULL,NULL,NULL,NULL,NULL,NULL,96,1,${AT},${AT})
  ON CONFLICT(code) DO UPDATE SET name = excluded.name, price_adult = excluded.price_adult, in_sheet = 1`);

const SUPER = await session(ACCOUNTS.superAdmin);
const ACC = await session(ACCOUNTS.accountant);
const ADM = await session(ACCOUNTS.admin);
const SALES = await session(ACCOUNTS.salesA);
const tag = Date.now().toString(36);
const URL_CD = "/api/cai-dat/xac-nhan-don";
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d, 0x49, 0x48, 0x44, 0x52, 7, 7, 7]);
const phai = (r, status, ten) => {
  assert.equal(r.status, status, `${ten}: ${r.status} ${JSON.stringify(r.body)}`);
  return r.body;
};
const phieu = async (id) => phai(await call(ACC, "GET", `/api/orders/${id}/cong-no-dai-ly`), 200, "phiếu công nợ").phieu;
const congTy = async () => (await sqlRows("SELECT party_id AS p FROM v_pty_owner_company"))[0].p;
/** Số dư sổ của `ben` với Công ty trên đơn (bên đặt nợ Công ty cộng, Công ty nợ bên đặt trừ) — mọi loại dòng. */
async function soDu(id, ben) {
  const ct = await congTy();
  const dong = await sqlRows(`SELECT debtor_party_id AS d, creditor_party_id AS c, amount AS a FROM bil_debt_line WHERE order_id = '${id}'`);
  return dong.reduce((t, l) => t + (l.d === ben && l.c === ct ? l.a : l.d === ct && l.c === ben ? -l.a : 0), 0);
}
const KHONG_PHI = /Phí đưa đón|— đưa đón|gồm đưa đón/;

assert.equal((await call(SUPER, "POST", URL_CD, { pham: "SERVICE", ma: "ZPB1", canXacNhan: false })).status, 200);
const phi = await dungPhiDon(ADM, { nhan: "PBD", muc: 25_000 });
try {
  /** Đối tác (một lần) với mức hoa hồng riêng `tyLeBp`; lập đơn 2 × 500.000, có / không một lượt đón; gửi đơn; có lượt đón thì văn phòng Còn vé kèm 25.000 đ/khách. */
  async function lapDon(ma, tyLeBp, coDon) {
    const tk = await gieoTaiKhoanLai(`Đối tác phí bên đặt ${ma} ${tag}`, ["PARTNER"]);
    phai(await call(ACC, "POST", "/api/pricing/hoa-hong", { doiTuong: { loai: "DOI_TAC", partyId: tk.partyId }, phamVi: "ALL", kieu: "RATE", tyLeBp, tuNgay: vnDate(0) }), 201, `${ma} mức hoa hồng`);
    const lap = phai(await call(tk.cookie, "POST", "/api/orders", orderInput({
      customerName: `Khách Phí Bên Đặt ${ma} ${tag}`, customerPhone: "0913579140", paymentTerm: "PREPAID",
      services: [catalogService({ catalogCode: "ZPB1", catalogPriceSeen: { adult: 500000 }, pax: { adult: 2 }, departDate: vnDate(4), legs: coDon ? [luotDon(phi.ks.id)] : [] })],
    })), 201, `${ma} lập đơn`);
    const id = lap.order.id;
    if (coDon) {
      phai(await call(tk.cookie, "POST", `/api/orders/${id}/gui-don`, {}), 201, `${ma} gửi đơn (chờ xác nhận)`);
      phai(await conVeKemPhi(ADM, id, phi.phiDon), 200, `${ma} Còn vé kèm phí`);
    } else phai(await call(tk.cookie, "POST", `/api/orders/${id}/gui-don`, {}), 200, `${ma} gửi đơn (nhánh B)`);
    return { tk, id };
  }
  /** Khẳng định chung của đơn dấu 1: tổng / phải thu / biên nhận / khối hoa hồng của Đối tác / phiếu. */
  async function kiemDon(ma, { tk, id }, { phiDon, traCongTy }) {
    const o = phai(await call(tk.cookie, "GET", `/api/orders/${id}`), 200, `${ma} đọc đơn`).order;
    assert.deepEqual([o.status, o.subtotal, o.total, o.phiBenDatTra], ["confirmed", 1_000_000, 1_000_000, true], `${ma} tổng đơn 1.000.000`);
    assert.equal((await sqlRows(`SELECT transfer_fee_on_booker AS d FROM orders WHERE id = '${id}'`))[0].d, 1, `${ma} dấu 1`);
    assert.equal(phai(await call(ACC, "GET", `/api/orders/${id}/payments`), 200, `${ma} tiền`).phaiThu, 1_000_000, `${ma} phải thu của khách`);
    const bn = phai(await call(tk.cookie, "GET", `/api/orders/${id}/receipt`), 200, `${ma} biên nhận`).receipt;
    assert.deepEqual([bn.mau, bn.subtotal, bn.total, bn.phiDuaDon], ["doi_tac", 1_000_000, 1_000_000, []], `${ma} biên nhận`);
    assert.doesNotMatch(JSON.stringify(bn), KHONG_PHI, `${ma} biên nhận không chữ phí`);
    const tm = phai(await call(tk.cookie, "GET", `/api/orders/${id}/thuong-mai`), 200, `${ma} hoa hồng của bạn`).doiTac;
    const p = await phieu(id);
    assert.deepEqual([tm.phiDon, tm.traCongTy, p.tong], [phiDon, traCongTy, traCongTy], `${ma} «Bạn trả Công ty» = phiếu công nợ`);
    return p;
  }
  async function nop(ma, { tk, id }, soTien, khachDaTra) {
    const r = phai(await call(tk.cookie, "POST", `/api/orders/${id}/khoan-nop`, { soTien, ngayChuyen: vnDate(0), khachDaTra, bienLai: { noiDung: PNG.toString("base64") } }), 201, `${ma} khoản nộp`);
    const maGd = `E2EPBD${ma.replace(/\D/g, "")}${Date.now().toString(36).toUpperCase()}${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    phai(await call(ACC, "POST", `/api/orders/${id}/khoan-nop/${r.id}/xac-nhan`, { maGiaoDich: maGd, soThucChuyen: soTien }), 200, `${ma} Kế toán xác nhận`);
  }
  /** «Đối tác đã trả đủ» (ngày đi dời về hôm nay bằng SQL — như bài đường thật). Trả số dư sổ bên đặt ↔ Công ty sau lô. */
  async function giao(ma, { tk, id }) {
    await sql(`UPDATE order_service SET depart_date = '${vnDate(0)}' WHERE order_id = '${id}'`);
    phai(await call(SUPER, "POST", `/api/orders/${id}/delivered`, {}), 200, `${ma} Đối tác đã trả đủ`);
    return soDu(id, tk.partyId);
  }

  // ---- SV-PD-40: hoa hồng 10%, phí 50.000; khách trả đối tác 1.000.000, đối tác nộp 950.000
  {
    const d = await lapDon("SV-PD-40", 1000, true);
    const p0 = await kiemDon("SV-PD-40", d, { phiDon: 50_000, traCongTy: 950_000 });
    assert.equal(p0.conLai, 950_000);
    await nop("SV-PD-40", d, 950_000, 1_000_000);
    const p1 = await phieu(d.id);
    assert.deepEqual([p1.daThu, p1.conLai], [950_000, 0], "SV-PD-40 công nợ về 0");
    assert.equal(await giao("SV-PD-40", d), 0, "SV-PD-40 sổ về 0 sau «Đối tác đã trả đủ»");
    phai(await call(ACC, "POST", `/api/orders/${d.id}/completed`, {}), 200, "SV-PD-40 Hoàn thành");
    console.log("✓ SV-PD-40: tổng 1.000.000, biên nhận không phí, trả Công ty 950.000 = phiếu; nộp 950.000 ⇒ công nợ 0; «Đối tác đã trả đủ» sổ 0; Hoàn thành");
  }
  // ---- SV-PD-41: như ca 40; khách trả tiền mặt cho Công ty 1.000.000
  {
    const d = await lapDon("SV-PD-41", 1000, true);
    await kiemDon("SV-PD-41", d, { phiDon: 50_000, traCongTy: 950_000 });
    phai(await call(ACC, "POST", `/api/orders/${d.id}/payments`, { soTien: 1_000_000, hinhThuc: "CASH", nguoiThu: "cong_ty" }), 201, "SV-PD-41 Công ty thu");
    const p1 = await phieu(d.id);
    assert.equal(p1.conLai, -50_000, "SV-PD-41 Tour Đảo nợ đối tác 50.000");
    assert.equal(await giao("SV-PD-41", d), -50_000, "SV-PD-41 sổ −50.000 sau «Đối tác đã trả đủ»");
    console.log("✓ SV-PD-41: khách trả Công ty 1.000.000 ⇒ công nợ còn lại −50.000; «Đối tác đã trả đủ» sổ −50.000");
  }
  // ---- SV-PD-42: hoa hồng 0, phí 50.000; khách trả đối tác 1.000.000, đối tác nộp 1.050.000
  {
    const d = await lapDon("SV-PD-42", 0, true);
    const p0 = await kiemDon("SV-PD-42", d, { phiDon: 50_000, traCongTy: 1_050_000 });
    assert.equal(p0.conLai, 1_050_000);
    await nop("SV-PD-42", d, 1_050_000, 1_000_000);
    const p1 = await phieu(d.id);
    assert.deepEqual([p1.daThu, p1.conLai], [1_050_000, 0], "SV-PD-42 khoản nộp gồm phí được nhận, công nợ 0");
    assert.equal(await giao("SV-PD-42", d), 0, "SV-PD-42 sổ về 0");
    phai(await call(ACC, "POST", `/api/orders/${d.id}/completed`, {}), 200, "SV-PD-42 Hoàn thành");
    console.log("✓ SV-PD-42: phiếu 1.050.000; nộp 1.050.000 (khách trả 1.000.000) được nhận, công nợ 0; «Đối tác đã trả đủ» sổ 0; Hoàn thành");
  }
  // ---- SV-PD-43: hoa hồng 10%, không đưa đón; nộp 900.000 — mọi số như hôm nay
  {
    const d = await lapDon("SV-PD-43", 1000, false);
    const o = phai(await call(d.tk.cookie, "GET", `/api/orders/${d.id}`), 200, "SV-PD-43 đọc đơn").order;
    assert.deepEqual([o.total, o.phiDuaDon?.dong ?? []], [1_000_000, []]);
    const tm = phai(await call(d.tk.cookie, "GET", `/api/orders/${d.id}/thuong-mai`), 200, "SV-PD-43 hoa hồng").doiTac;
    const p0 = await phieu(d.id);
    assert.deepEqual([tm.phiDon, tm.traCongTy, p0.tong], [0, 900_000, 900_000]);
    await nop("SV-PD-43", d, 900_000, 1_000_000);
    assert.equal((await phieu(d.id)).conLai, 0);
    assert.equal(await giao("SV-PD-43", d), 0, "SV-PD-43 sổ 0");
    phai(await call(ACC, "POST", `/api/orders/${d.id}/completed`, {}), 200, "SV-PD-43 Hoàn thành");
    console.log("✓ SV-PD-43: không đưa đón ⇒ phiếu 900.000; nộp 900.000 ⇒ công nợ 0; «Đối tác đã trả đủ» sổ 0; Hoàn thành");
  }
  // ---- Đơn LUẬT CŨ (dấu 0): văn phòng lập nháp cho đối tác có lượt đón 25.000 × 2, rồi gieo xác nhận theo luật cũ bằng SQL (như đơn xác nhận trước ngày phát hành bản 4:
  // dấu 0, tạm tính gồm phí, không dòng phí trên sổ) — trigger gác dấu cho NULL → 0 trong chính câu nháp → xác nhận; trigger khớp tạm tính dấu 0 đòi Σ MỌI dòng.
  {
    const tk = await gieoTaiKhoanLai(`Đối tác luật cũ ${tag}`, ["PARTNER"]);
    phai(await call(ACC, "POST", "/api/pricing/hoa-hong", { doiTuong: { loai: "DOI_TAC", partyId: tk.partyId }, phamVi: "ALL", kieu: "RATE", tyLeBp: 1000, tuNgay: vnDate(0) }), 201, "luật cũ: mức hoa hồng");
    const n = phai(await call(SALES, "POST", "/api/orders", orderInput({
      customerName: `Khách Luật Cũ ${tag}`, customerPhone: "0913579141", bookerPartyId: tk.partyId,
      services: [catalogService({ catalogCode: "ZPB1", catalogPriceSeen: { adult: 500000 }, pax: { adult: 2 }, departDate: vnDate(4), legs: [luotDon(phi.ks.id, phi.phiDon)] })],
    })), 201, "luật cũ: lập nháp").order;
    assert.deepEqual([n.subtotal, n.phiDuaDon.dong.map((x) => x.lineTotal)], [1_000_000, [50_000]], "nháp có đối tác: tổng không gồm phí, có dòng phí");
    const luc = new Date().toISOString();
    // Gộp bản 3 (ADR-0250, B3-R23): đơn luật cũ xác nhận TRƯỚC mốc R-ORD-BD1 (`truocMocBd1`) và mang dấu «đơn đối tác» 1 (bên đặt là đối tác) — như đơn có trước hai lần phát hành.
    await sql(`UPDATE orders SET status = 'confirmed', confirmed_at = ${truocMocBd1(`'${luc}'`)}, updated_at = '${luc}', transfer_fee_on_booker = 0, partner_cash_only = 1, booker_partner_snapshot = 1,
      subtotal = subtotal + 50000, total = total + 50000, remaining_amount = remaining_amount + 50000 WHERE id = '${n.id}'`);
    phai(await call(ACC, "POST", `/api/orders/${n.id}/chup-bu`, {}), 200, "luật cũ: chụp bù bản chụp thương mại");
    for (const hienRieng of [true, false]) {
      phai(await call(SUPER, "POST", "/api/cai-dat/phi-don-bien-nhan", { hienRieng }), 200, "công tắc hiện riêng");
      const bn = phai(await call(SALES, "GET", `/api/orders/${n.id}/receipt`), 200, "luật cũ: biên nhận").receipt;
      assert.deepEqual([bn.mau, bn.total, bn.phiDuaDon.map((x) => x.lineTotal)], ["doi_tac", 1_050_000, [50_000]], `luật cũ: biên nhận như cũ (công tắc ${hienRieng})`);
    }
    phai(await call(SUPER, "POST", "/api/cai-dat/phi-don-bien-nhan", { hienRieng: false }), 200, "công tắc về mặc định");
    const o = phai(await call(SALES, "GET", `/api/orders/${n.id}`), 200, "luật cũ: đọc đơn").order;
    assert.deepEqual([o.total, o.phiBenDatTra], [1_050_000, false]);
    console.log("✓ đơn luật cũ (dấu 0): biên nhận mẫu đối tác vẫn có dòng phí 50.000, tổng 1.050.000 ở cả hai vị trí công tắc");
  }
} finally {
  await phi.donDep();
  await call(SUPER, "POST", URL_CD, { pham: "SERVICE", ma: "ZPB1", canXacNhan: false });
}
console.log("E2E PHI-DON-BEN-DAT OK");
