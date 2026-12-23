// KHOẢN NỘP CỦA ĐẠI LÝ (ADR-0182 phần B, accepted 13/11) trên API THẬT (wrangler dev, D1 local tạm, kho R2 cục bộ BIEN_LAI): tài khoản Đối tác dùng một lần, mức hoa hồng RIÊNG
// của hồ sơ đó 20% (không đụng mức theo vai) → đơn Thanh toán ngay 2 × 500.000 = 1.000.000, giá đại lý 800.000 → gửi đơn (đã xác nhận) → phiếu: trần 800.000, «Khách đã trả bạn 1.000.000 ₫»
// → «Đã chuyển tiền» thiếu ảnh 400, kèm PNG 201 (khoản chờ + khoản thu BOOKER 1.000.000 + ảnh đã lưu) → bấm lần hai 409 → quyết toán «nộp» của Kế toán 409 → Đối tác «Công ty thu» 409
// → Kế toán xác nhận ⇒ phiếu SETTLEMENT 800.000, Công nợ còn lại 0 → xác nhận lần hai 409 → Bán hàng không xem ảnh → nhật ký không chép khoá kho.
// D1 chung với kịch bản khác: mã danh mục riêng ZKN1 (cờ «cần xác nhận» tắt, trả về cuối kịch bản); chỉ đọc tài khoản dùng chung.
import assert from "node:assert/strict";
import { ACCOUNTS, call, catalogService, donKhachLeCu, ensureFakeCatalog, gieoTaiKhoanLai, orderInput, session, sql, sqlRows, vnDate } from "./lib.mjs";

await ensureFakeCatalog();
const AT = "'2026-01-01T00:00:00.000Z'";
await sql(`INSERT INTO catalog_item (code,name,unit,price_adult,price_child,price_senior,price_infant,note_child,note_senior,note_infant,sheet_row,in_sheet,first_seen_at,updated_at) VALUES
  ('ZKN1','Dịch vụ khoản nộp thử','perPax',500000,NULL,NULL,NULL,NULL,NULL,NULL,98,1,${AT},${AT})
  ON CONFLICT(code) DO UPDATE SET name = excluded.name, price_adult = excluded.price_adult, in_sheet = 1`);

const SUPER = await session(ACCOUNTS.superAdmin);
const ACC = await session(ACCOUNTS.accountant);
const SALES = await session(ACCOUNTS.salesA);
const tag = Date.now().toString(36);
const tk = await gieoTaiKhoanLai(`Đối tác khoản nộp ${tag}`, ["PARTNER"]);
const DT = tk.cookie;
const BEN = tk.partyId;
const URL_CD = "/api/cai-dat/xac-nhan-don";
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d, 0x49, 0x48, 0x44, 0x52, 7, 7, 7]);
const anh = () => ({ noiDung: PNG.toString("base64") });
const phieu = async (c, id) => {
  const r = await call(c, "GET", `/api/orders/${id}/cong-no-dai-ly`);
  assert.equal(r.status, 200, JSON.stringify(r.body));
  return r.body.phieu;
};

let r = await call(ACC, "POST", "/api/pricing/hoa-hong", { doiTuong: { loai: "DOI_TAC", partyId: BEN }, phamVi: "ALL", kieu: "RATE", tyLeBp: 2000, tuNgay: vnDate(0) });
assert.equal(r.status, 201, JSON.stringify(r.body));
assert.equal((await call(SUPER, "POST", URL_CD, { pham: "SERVICE", ma: "ZKN1", canXacNhan: false })).status, 200);
try {
  const lap = await call(DT, "POST", "/api/orders", orderInput({
    customerName: `Khách Khoản Nộp E2E ${tag}`, customerPhone: "0913579137", paymentTerm: "PREPAID",
    services: [catalogService({ catalogCode: "ZKN1", catalogPriceSeen: { adult: 500000 }, pax: { adult: 2 }, departDate: vnDate(4) })],
  }));
  assert.equal(lap.status, 201, JSON.stringify(lap.body));
  const id = lap.body.order.id;
  assert.equal((await call(DT, "POST", `/api/orders/${id}/gui-don`, {})).status, 200);
  const p0 = await phieu(DT, id);
  assert.deepEqual([p0.tong, p0.conLai, p0.nop.tran, p0.nop.khachDaTra, p0.nop.ghiDuoc], [800000, 800000, 800000, 1000000, true], JSON.stringify(p0));
  console.log("✓ gửi đơn ⇒ phiếu: giá đại lý 800.000, trần 800.000, «Khách đã trả bạn 1.000.000 ₫», nút «Đã chuyển tiền»");

  const nop = (than) => call(DT, "POST", `/api/orders/${id}/khoan-nop`, { soTien: 800000, ngayChuyen: vnDate(0), khachDaTra: 1000000, ...than });
  r = await nop({});
  assert.deepEqual([r.status, r.body.error?.code], [400, "bien_lai_required"], JSON.stringify(r.body));
  r = await nop({ bienLai: anh() });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  assert.equal(r.body.bienLaiChuaTaiXong, undefined, "kho cục bộ nhận ảnh");
  const nopId = r.body.id;
  const thu = await sqlRows(`SELECT amount, collector_role_code AS vai FROM bil_payment_receipt WHERE order_id = '${id}'`);
  assert.deepEqual(thu.map((t) => [t.amount, t.vai]), [[1000000, "BOOKER"]]);
  const dongAnh = (await sqlRows(`SELECT storage_key, stored_at FROM bil_remittance_proof WHERE remittance_id = '${nopId}'`))[0];
  assert.ok(dongAnh && /^nop\/[0-9a-f]{32}$/.test(dongAnh.storage_key) && dongAnh.stored_at, JSON.stringify(dongAnh));
  const p1 = await phieu(DT, id);
  assert.deepEqual([p1.conLai, p1.qr, p1.nop.khoan[0].trangThai], [800000, null, "PENDING"]);
  console.log("✓ thiếu ảnh 400; kèm PNG 201 — khoản chờ + «Khách đã trả bạn» (BOOKER) + ảnh tiền tố nop/; phiếu ẩn QR khi có khoản chờ");

  assert.equal((await nop({ bienLai: anh(), khachDaTra: 0 })).status, 409, "bấm lần hai");
  r = await call(ACC, "POST", "/api/ledger/settlements", { chieu: "nop", partyId: BEN, phanBo: [{ orderId: id, soTien: 800000 }] });
  assert.deepEqual([r.status, r.body.error?.code], [409, "nop_dang_cho"], JSON.stringify(r.body));
  r = await call(DT, "POST", `/api/orders/${id}/payments`, { soTien: 10000, hinhThuc: "CASH", nguoiThu: "cong_ty" });
  assert.deepEqual([r.status, r.body.error?.code], [409, "nop_dang_cho"], JSON.stringify(r.body));
  console.log("✓ bấm lần hai 409; quyết toán «nộp» trùng 409; Đối tác «Công ty thu» khi có khoản chờ 409");

  assert.equal((await call(SALES, "GET", `/api/orders/${id}/khoan-nop/${nopId}/bien-lai`)).status, 403);
  for (const [ten, c] of [["Kế toán", ACC], ["Đối tác chủ khoản", DT]]) {
    const x = await call(c, "GET", `/api/orders/${id}/khoan-nop/${nopId}/bien-lai`);
    assert.equal(x.status, 200, `${ten}: ${x.status}`);
    assert.equal(x.headers.get("content-type"), "image/png", ten);
  }
  // Kiểm toán 14/11: xác nhận phải kèm mã giao dịch ngân hàng + số thực chuyển (D1 chung ⇒ mã ngẫu nhiên, không đụng mã của lần chạy khác).
  r = await call(ACC, "POST", `/api/orders/${id}/khoan-nop/${nopId}/xac-nhan`, {});
  assert.deepEqual([r.status, r.body.error?.code], [400, "bank_txn_required"], "thiếu mã ⇒ 400, khoản vẫn chờ");
  const maGd = `E2E${Date.now().toString(36).toUpperCase()}${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
  const than = { maGiaoDich: maGd, soThucChuyen: 800000 };
  r = await call(ACC, "POST", `/api/orders/${id}/khoan-nop/${nopId}/xac-nhan`, than);
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const qt = await sqlRows(`SELECT l.amount FROM bil_debt_line l JOIN bil_posting p ON p.id = l.posting_id WHERE l.order_id = '${id}' AND p.kind_code = 'SETTLEMENT'`);
  assert.deepEqual(qt.map((x) => x.amount), [800000]);
  const p2 = await phieu(DT, id);
  assert.deepEqual([p2.conLai, p2.nop.khoan[0].trangThai], [0, "CONFIRMED"]);
  assert.equal((await call(ACC, "POST", `/api/orders/${id}/khoan-nop/${nopId}/xac-nhan`, than)).status, 409);
  console.log("✓ Kế toán xác nhận ⇒ SETTLEMENT 800.000, Công nợ còn lại 0; xác nhận lần hai 409; Bán hàng không xem ảnh; Kế toán, đại lý chủ khoản xem được (image/png)");

  const nk = await sqlRows(`SELECT count(*) AS n FROM audit_log WHERE detail LIKE '%nop/%' OR detail LIKE '%${dongAnh.storage_key.slice(4, 16)}%'`);
  assert.equal(nk[0].n, 0, "nhật ký không chép khoá kho");
  console.log("✓ nhật ký không chép khoá kho ảnh");

  // ---- ADR-0279 Đ1 (chủ duyệt 21/12/2026): đơn đại lý qua «Đối tác đã trả đủ» theo Công nợ còn lại; máy tự ghi phần chênh «khách đã trả đại lý» trong cùng lô ----
  // Cùng mã danh mục ZKN1, cùng tài khoản Đối tác dùng một lần (hoa hồng riêng 20 %): đơn 1.000.000, giá đại lý 800.000. Đại lý «Tôi thu» rồi Kế toán ghi quyết toán nộp (đường
  // không phụ thuộc công tắc ADR-0178 — D1 chung với kịch bản khác).
  const ADMIN = await session(ACCOUNTS.admin);
  const CAU_NO = (so) => `Đối tác còn nợ Tour Đảo ${so} ₫ — chờ đối tác thanh toán.`;
  const lapDon = async () => {
    const l = await call(DT, "POST", "/api/orders", orderInput({
      customerName: `Khách Theo Nợ E2E ${tag}`, customerPhone: "0913579137", paymentTerm: "PREPAID",
      services: [catalogService({ catalogCode: "ZKN1", catalogPriceSeen: { adult: 500000 }, pax: { adult: 2 }, departDate: vnDate(4) })],
    }));
    assert.equal(l.status, 201, JSON.stringify(l.body));
    assert.equal((await call(DT, "POST", `/api/orders/${l.body.order.id}/gui-don`, {})).status, 200);
    return l.body.order.id;
  };
  const giuRoiNop = async (don, so) => {
    assert.equal((await call(DT, "POST", `/api/orders/${don}/payments`, { soTien: so, hinhThuc: "CASH", nguoiThu: "toi" })).status, 201);
    const n = await call(ACC, "POST", "/api/ledger/settlements", { chieu: "nop", partyId: BEN, phanBo: [{ orderId: don, soTien: so }] });
    assert.equal(n.status, 201, JSON.stringify(n.body));
    await sql(`UPDATE order_service SET depart_date = '${vnDate(0)}' WHERE order_id = '${don}'`); // «Đối tác đã trả đủ» chỉ từ ngày đi
  };
  const tienDon = async (c, don) => (await call(c, "GET", `/api/orders/${don}/payments`)).body;
  const thuCua = (don) => sqlRows(`SELECT id, amount, collector_role_code AS vai, collector_party_id AS ai, method_code AS ht, stage_code AS gd FROM bil_payment_receipt WHERE order_id = '${don}' AND reverses_id IS NULL ORDER BY rowid`);
  const soDuDaiLy = async (don) => {
    const ct = (await sqlRows("SELECT party_id FROM v_pty_owner_company LIMIT 1"))[0].party_id;
    const ds = await sqlRows(`SELECT debtor_party_id AS d, creditor_party_id AS c, amount AS a FROM bil_debt_line WHERE order_id = '${don}'`);
    return ds.reduce((t, l) => t + (l.d === BEN && l.c === ct ? l.a : l.d === ct && l.c === BEN ? -l.a : 0), 0);
  };

  // Tiêu chí 1, 8: đại lý đã trả đủ giá đại lý 800.000 ⇒ không còn lý do chặn, X = 200.000; X cũ / không gửi ⇒ 409 tải lại; khoản «khách trả đại lý» người dùng tự gửi kèm ⇒ 400 như cũ.
  const d1 = await lapDon();
  await giuRoiNop(d1, 800000);
  let t = await tienDon(SUPER, d1);
  assert.deepEqual([t.conLai, t.lyDoChuaGiao, t.coTheGiao, t.mayGhiKhachDaTra], [200000, null, true, 200000], JSON.stringify(t.lyDoChuaGiao));
  for (const than of [{ khachDaTraDoiTac: 150000 }, {}]) {
    r = await call(SUPER, "POST", `/api/orders/${d1}/delivered`, than);
    assert.deepEqual([r.status, r.body.error?.code], [409, "stale"], JSON.stringify(r.body));
  }
  r = await call(SUPER, "POST", `/api/orders/${d1}/delivered`, { lanThu: { soTien: 200000, hinhThuc: "OTHER", nguoiThu: "ben_dat" } });
  assert.equal(r.status, 400, JSON.stringify(r.body));
  assert.equal((await thuCua(d1)).length, 1, "chưa ghi gì");
  r = await call(SUPER, "POST", `/api/orders/${d1}/delivered`, { khachDaTraDoiTac: 200000 });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  let thu1 = await thuCua(d1);
  assert.deepEqual(thu1.map((x) => [x.amount, x.vai, x.ai]), [[800000, "BOOKER", BEN], [200000, "BOOKER", BEN]]);
  assert.deepEqual([thu1[1].ht, thu1[1].gd], ["OTHER", "AT_DELIVERY"]);
  assert.equal((await sqlRows(`SELECT count(*) AS n FROM bil_receipt_recon WHERE receipt_id = '${thu1[1].id}'`))[0].n, 0, "khoản máy ghi không mang dấu chờ");
  assert.equal(await soDuDaiLy(d1), 0, "giữ hộ 200.000 cấn đúng hoa hồng 200.000");
  t = await tienDon(SUPER, d1);
  assert.deepEqual([t.daThu, t.conLai, Boolean(t.deliveredAt)], [1000000, 0, true]);
  assert.equal((await phieu(ACC, d1)).conLai, 0, "Công nợ còn lại không đổi khi qua bước");
  console.log("✓ ADR-0279 tiêu chí 1, 8: đủ giá đại lý ⇒ bấm được, máy ghi đúng một khoản 200.000 (bên đặt, «Khác», không dấu chờ), số dư đại lý 0; X cũ / thiếu ⇒ 409 tải lại; khoản người dùng gửi kèm ⇒ 400");

  // Tiêu chí 2: mới trả 500.000 ⇒ Công nợ còn lại 300.000 ⇒ 409, câu nói số công nợ, không ghi gì.
  const d2 = await lapDon();
  await giuRoiNop(d2, 500000);
  t = await tienDon(SUPER, d2);
  assert.deepEqual([t.lyDoChuaGiao?.cau, t.coTheGiao, t.mayGhiKhachDaTra], [CAU_NO("300.000"), false, 0]);
  r = await call(SUPER, "POST", `/api/orders/${d2}/delivered`, { khachDaTraDoiTac: 500000 });
  assert.deepEqual([r.status, r.body.error?.message], [409, CAU_NO("300.000")], JSON.stringify(r.body));
  assert.equal((await thuCua(d2)).length, 1, "không ghi gì");
  console.log("✓ ADR-0279 tiêu chí 2: đại lý còn nợ 300.000 ⇒ 409 «Đối tác còn nợ Tour Đảo 300.000 ₫ — chờ đối tác thanh toán.», không ghi gì");

  // Tiêu chí 4, 7: Tour Đảo nhận dư 10.000 (Công nợ còn lại −10.000); người bấm là Quản trị (không phải Kế toán) ⇒ khoản máy ghi vẫn giữ hộ ngay trên bên đặt.
  const d3 = await lapDon();
  await giuRoiNop(d3, 810000);
  assert.equal((await phieu(ACC, d3)).conLai, -10000);
  t = await tienDon(ADMIN, d3);
  assert.deepEqual([t.lyDoChuaGiao, t.mayGhiKhachDaTra], [null, 190000]);
  r = await call(ADMIN, "POST", `/api/orders/${d3}/delivered`, { khachDaTraDoiTac: 190000 });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const moi3 = (await thuCua(d3)).at(-1);
  const giuHo = await sqlRows(`SELECT debtor_party_id AS d, amount AS a, kind_code AS k FROM bil_debt_line WHERE receipt_id = '${moi3.id}'`);
  assert.deepEqual(giuHo.map((l) => [l.d, l.a, l.k]), [[BEN, 190000, "HELD"]]);
  assert.equal(await soDuDaiLy(d3), -10000, "sổ ghi Tour Đảo nợ đại lý 10.000 — bằng Công nợ còn lại lúc ghi");
  console.log("✓ ADR-0279 tiêu chí 4, 7: công nợ −10.000 vẫn bấm được (Quản trị bấm); giữ hộ ngay trên bên đặt; sổ ghi Tour Đảo nợ đại lý 10.000");

  // Tiêu chí 5: đơn không phải đơn đại lý («đơn khách lẻ kiểu cũ») ⇒ như hôm nay: còn thiếu thì câu cũ, máy không ghi gì.
  const le = await donKhachLeCu(SALES, ACC, { customerName: `Khách Lẻ Theo Nợ ${tag}`, services: [catalogService({ catalogCode: "ZKN1", catalogPriceSeen: { adult: 500000 }, pax: { adult: 2 }, departDate: vnDate(0) })] });
  assert.equal((await call(ACC, "POST", `/api/orders/${le}/payments`, { soTien: 800000, hinhThuc: "CASH", nguoiThu: "cong_ty" })).status, 201);
  t = await tienDon(SUPER, le);
  assert.deepEqual([t.lyDoChuaGiao?.cau, t.mayGhiKhachDaTra], ["Còn thiếu 200.000 ₫ — ghi thêm khoản thu hoặc sửa đơn trước.", 0]);
  r = await call(SUPER, "POST", `/api/orders/${le}/delivered`, { khachDaTraDoiTac: 200000 });
  assert.deepEqual([r.status, r.body.error?.message], [409, "Còn thiếu 200.000 ₫ — ghi thêm khoản thu hoặc sửa đơn trước."], JSON.stringify(r.body));
  assert.equal((await thuCua(le)).length, 1);
  console.log("✓ ADR-0279 tiêu chí 5: đơn không phải đơn đại lý giữ luật cũ («Còn thiếu 200.000 ₫ …»), không khoản máy ghi");
} finally {
  await call(SUPER, "POST", URL_CD, { pham: "SERVICE", ma: "ZKN1", canXacNhan: false });
}
