// VĂN PHÒNG LÀM THAY ĐỐI TÁC (ADR-0246, bản 2 lát E) trên API THẬT (wrangler dev, D1 local tạm, kho R2 cục bộ BIEN_LAI) — năm điều «Xong khi» của lát E theo thứ tự:
// (1) Bán hàng lập đơn cho bên đặt cá nhân CHƯA có tài khoản (hồ sơ dùng một lần, mức hoa hồng riêng 20%), đơn 2 × 500.000 = 1.000.000, giá đại lý 800.000, đã xác nhận ⇒ trang đơn có
//     cờ `lamThayBenDat`, phiếu có QR «DL…» bằng Công nợ còn lại; (2) ghi thay: «Khách đã trả đối tác» = 1.000.000 do máy tính, nộp 800.000 kèm ảnh ⇒ «Chờ Kế toán xác nhận», lời khai
//     có dấu chờ; Kế toán xác nhận một lần ⇒ dấu «đã nhận», dòng giữ hộ 1.000.000, phiếu quyết toán 800.000, Công nợ còn lại 0; (3) Bán hàng khác 403 (phiếu và ghi thay); đơn do chính tài
//     khoản Đối tác bên đặt lập ⇒ Kế toán không có lối ghi thay (403); (4) bên đặt là công ty lữ hành ⇒ Bán hàng lập đơn ghi thay 201; (5) ghi lần hai / quyết toán «nộp» tay ⇒ 409.
//     Cuối: nhật ký không chép khoá kho ảnh (`nop/`), không dãy 8 chữ số.
// D1 chung với kịch bản khác: mã danh mục riêng ZKT1 (cờ «cần xác nhận» tắt, trả về cuối kịch bản); hồ sơ bên đặt và tài khoản Đối tác dùng một lần; chỉ đọc tài khoản dùng chung.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { ACCOUNTS, call, catalogService, ensureFakeCatalog, gieoTaiKhoanLai, orderInput, session, sql, sqlRows, vnDate } from "./lib.mjs";

await ensureFakeCatalog();
const AT = "'2026-01-01T00:00:00.000Z'";
await sql(`INSERT INTO catalog_item (code,name,unit,price_adult,price_child,price_senior,price_infant,note_child,note_senior,note_infant,sheet_row,in_sheet,first_seen_at,updated_at) VALUES
  ('ZKT1','Dịch vụ ghi thay thử','perPax',500000,NULL,NULL,NULL,NULL,NULL,NULL,97,1,${AT},${AT})
  ON CONFLICT(code) DO UPDATE SET name = excluded.name, price_adult = excluded.price_adult, in_sheet = 1`);

const SUPER = await session(ACCOUNTS.superAdmin);
const ACC = await session(ACCOUNTS.accountant);
const SALES = await session(ACCOUNTS.salesA);
const SALES_B = await session(ACCOUNTS.salesB);
const tag = Date.now().toString(36);
const URL_CD = "/api/cai-dat/xac-nhan-don";
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d, 0x49, 0x48, 0x44, 0x52, 7, 7, 7]);
const anh = () => ({ noiDung: PNG.toString("base64") });

/** Hồ sơ bên đặt KHÔNG có tài khoản, vai TRAVEL_AGENCY (cá nhân hay tổ chức — như hồ sơ đại lý của tests/e2e/so-dai-ly.mjs). Id dạng `pty-<uuid>` (máy chủ chỉ nhận PARTY_ID_RE). */
async function benDat(kind) {
  const id = `pty-${randomUUID()}`;
  const ten = kind === "PERSON" ? `Lan${tag}` : `Công ty Lữ hành ${tag}`;
  await sql([
    `INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES ('${id}', '${kind}', '${ten}', 1, ${AT}, ${AT});`,
    kind === "PERSON"
      ? `INSERT INTO pty_person (party_id, given_name, created_at, updated_at) VALUES ('${id}', '${ten}', ${AT}, ${AT});`
      : `INSERT INTO pty_organization (party_id, legal_name, created_at, updated_at) VALUES ('${id}', '${ten}', ${AT}, ${AT});`,
    `INSERT INTO pty_party_role (id, party_id, role_type_code, valid_from_date, created_at, updated_at) VALUES ('${randomUUID()}', '${id}', 'TRAVEL_AGENCY', '2026-01-01', ${AT}, ${AT});`,
  ].join(" "));
  return id;
}
const mucRieng = async (partyId) => {
  const r = await call(ACC, "POST", "/api/pricing/hoa-hong", { doiTuong: { loai: "DOI_TAC", partyId }, phamVi: "ALL", kieu: "RATE", tyLeBp: 2000, tuNgay: vnDate(0) });
  assert.equal(r.status, 201, JSON.stringify(r.body));
};
const dichVu = () => [catalogService({ catalogCode: "ZKT1", catalogPriceSeen: { adult: 500000 }, pax: { adult: 2 }, departDate: vnDate(4) })];
/** Bán hàng A lập đơn Thanh toán ngay cho bên đặt `ben`, xác nhận thẳng. */
async function donVanPhong(ben) {
  const lap = await call(SALES, "POST", "/api/orders", orderInput({ customerName: `Khách Ghi Thay E2E ${tag}`, customerPhone: "0913579146", paymentTerm: "PREPAID", bookerPartyId: ben, services: dichVu() }));
  assert.equal(lap.status, 201, JSON.stringify(lap.body));
  const id = lap.body.order.id;
  const xn = await call(SALES, "POST", `/api/orders/${id}/status`, { status: "confirmed" });
  assert.equal(xn.status, 200, JSON.stringify(xn.body));
  return id;
}
const phieu = async (c, id) => {
  const r = await call(c, "GET", `/api/orders/${id}/cong-no-dai-ly`);
  assert.equal(r.status, 200, JSON.stringify(r.body));
  return r.body.phieu;
};
const ghiThay = (c, id, soTien, khachDaTra, them = {}) => call(c, "POST", `/api/orders/${id}/khoan-nop-thay`, { soTien, ngayChuyen: vnDate(0), khachDaTra, bienLai: anh(), ...them });

assert.equal((await call(SUPER, "POST", URL_CD, { pham: "SERVICE", ma: "ZKT1", canXacNhan: false })).status, 200);
// QR của phiếu cần tài khoản nhận tiền của công ty: D1 chưa có (kịch bản chạy riêng, hoặc nhóm không có qr-thanh-toan) thì Toàn quyền cài một tài khoản thử — có rồi thì giữ nguyên.
{
  const ct = (await sqlRows("SELECT party_id FROM v_pty_owner_company LIMIT 1"))[0].party_id;
  const urlTk = `/api/parties/${ct}/tai-khoan-nhan-tien`;
  if (!(await call(SUPER, "GET", urlTk)).body.hienTai) {
    const r = await call(SUPER, "PUT", urlTk, { maNganHang: "VCB", soTaiKhoan: "0011001234567", chuTaiKhoan: "CONG TY TNHH TOUR DAO", truocDo: null });
    assert.equal(r.status, 200, JSON.stringify(r.body));
  }
}
const donCuaKichBan = [];
try {
  // ---- (1) Bán hàng lập đơn cho bên đặt chưa có tài khoản ----
  const LAN = await benDat("PERSON");
  await mucRieng(LAN);
  const id = await donVanPhong(LAN);
  donCuaKichBan.push(id);
  const ct = await call(SALES, "GET", `/api/orders/${id}`);
  assert.equal(ct.body.lamThayBenDat, true, "trang đơn có lối mở phiếu công nợ");
  const p0 = await phieu(SALES, id);
  assert.deepEqual([p0.tong, p0.conLai, p0.qr?.soTien, p0.nop.ghiThay, p0.nop.ghiDuoc, p0.nop.khachDaTra, p0.nop.tran], [800000, 800000, 800000, true, false, 1000000, 800000], JSON.stringify(p0));
  assert.match(p0.qr.noiDung, /^DL/, "QR nội dung bắt đầu «DL»");
  console.log("✓ (1) Bán hàng lập đơn cho bên đặt chưa có tài khoản: trang đơn có lối mở phiếu; phiếu QR «DL…» 800.000 = Công nợ còn lại");

  // ---- (3) Bán hàng khác bị từ chối ----
  assert.equal((await call(SALES_B, "GET", `/api/orders/${id}/cong-no-dai-ly`)).status, 403, "Bán hàng khác xem phiếu");
  assert.equal((await ghiThay(SALES_B, id, 800000, 1000000)).status, 403, "Bán hàng khác ghi thay");
  assert.equal(Object.hasOwn((await call(SALES_B, "GET", `/api/orders/${id}`)).body, "lamThayBenDat"), false);
  console.log("✓ (3a) Bán hàng khác (không lập, không phụ trách): phiếu 403, ghi thay 403, trang đơn không có lối");

  // ---- (2) ghi thay rồi Kế toán xác nhận một lần ----
  let r = await ghiThay(SALES, id, 800000, 900000);
  assert.deepEqual([r.status, r.body.error?.code], [409, "stale"], "số «Khách đã trả đối tác» do máy chủ tính, gửi lệch ⇒ 409");
  r = await ghiThay(SALES, id, 800000, 1000000, { ghiChu: "gọi 0913579146" });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  assert.equal(r.body.bienLaiChuaTaiXong, undefined, "kho cục bộ nhận ảnh");
  const nopId = r.body.id;
  const [nop] = await sqlRows(`SELECT agent_party_id, status_code, created_at FROM bil_agent_remittance WHERE id = '${nopId}'`);
  assert.deepEqual([nop.agent_party_id, nop.status_code], [LAN, "PENDING"], "người nộp là bên đặt");
  const [kem] = await sqlRows(`SELECT id, amount, collector_role_code AS vai, collector_party_id AS ben, created_at FROM bil_payment_receipt WHERE order_id = '${id}'`);
  assert.deepEqual([kem.amount, kem.vai, kem.ben, kem.created_at], [1000000, "BOOKER", LAN, nop.created_at], "lời khai ghi kèm cùng mốc");
  assert.deepEqual((await sqlRows(`SELECT kind_code AS k FROM bil_receipt_recon WHERE receipt_id = '${kem.id}'`)).map((x) => x.k), ["DECLARED"]);
  const p1 = await phieu(SALES, id);
  assert.deepEqual([p1.nop.ghiThay, p1.nop.khoan[0].trangThai, p1.nop.khoan[0].khachDaTraKem], [false, "PENDING", 1000000]);
  console.log("✓ (2a) ghi thay: X lệch 409; X = 1.000.000 + 800.000 kèm ảnh ⇒ 201, «Chờ Kế toán xác nhận», lời khai «Khách đã trả đối tác» có dấu chờ, cùng mốc với khoản nộp");

  // ---- (5) ghi cùng lần chuyển lần thứ hai ----
  r = await ghiThay(SALES, id, 100000, 0);
  assert.deepEqual([r.status, r.body.error?.code], [409, "nop_dang_cho"], JSON.stringify(r.body));
  r = await call(ACC, "POST", "/api/ledger/settlements", { chieu: "nop", partyId: LAN, phanBo: [{ orderId: id, soTien: 800000 }] });
  assert.deepEqual([r.status, r.body.error?.code], [409, "nop_dang_cho"], JSON.stringify(r.body));
  console.log("✓ (5) ghi thay lần hai 409; Kế toán quyết toán «nộp» tay khi còn khoản chờ 409");

  const maGd = `E2E${Date.now().toString(36).toUpperCase()}${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
  r = await call(ACC, "POST", `/api/orders/${id}/khoan-nop/${nopId}/xac-nhan`, { maGiaoDich: maGd, soThucChuyen: 800000 });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.deepEqual((await sqlRows(`SELECT kind_code AS k FROM bil_receipt_recon WHERE receipt_id = '${kem.id}' ORDER BY rowid`)).map((x) => x.k), ["DECLARED", "CONFIRMED"]);
  const giu = await sqlRows(`SELECT amount FROM bil_debt_line WHERE receipt_id = '${kem.id}' AND kind_code = 'HELD' AND debtor_party_id = '${LAN}'`);
  assert.deepEqual(giu.map((x) => x.amount), [1000000]);
  const qt = await sqlRows(`SELECT l.amount FROM bil_debt_line l JOIN bil_posting p ON p.id = l.posting_id WHERE l.order_id = '${id}' AND p.kind_code = 'SETTLEMENT'`);
  assert.deepEqual(qt.map((x) => x.amount), [800000]);
  const p2 = await phieu(ACC, id);
  assert.deepEqual([p2.conLai, p2.nop.khoan[0].trangThai, p2.nop.khoan[0].khachDaTraKem], [0, "CONFIRMED", null]);
  console.log("✓ (2b) Kế toán xác nhận một lần ⇒ lời khai «đã nhận» + giữ hộ 1.000.000, quyết toán 800.000, Công nợ còn lại 0");

  // ---- (3b) đơn do chính tài khoản Đối tác bên đặt lập ⇒ không ai ghi thay ----
  const tk = await gieoTaiKhoanLai(`Đối tác tự ghi ${tag}`, ["PARTNER"]);
  await mucRieng(tk.partyId);
  const lapDt = await call(tk.cookie, "POST", "/api/orders", orderInput({ customerName: `Khách Đối Tác E2E ${tag}`, customerPhone: "0913579147", paymentTerm: "PREPAID", services: dichVu() }));
  assert.equal(lapDt.status, 201, JSON.stringify(lapDt.body));
  const idDt = lapDt.body.order.id;
  donCuaKichBan.push(idDt);
  assert.equal((await call(tk.cookie, "POST", `/api/orders/${idDt}/gui-don`, {})).status, 200);
  const pDt = await phieu(ACC, idDt);
  assert.deepEqual([pDt.nop.ghiThay, pDt.nop.ghiDuoc], [false, false], JSON.stringify(pDt.nop));
  r = await ghiThay(ACC, idDt, 800000, 1000000);
  assert.equal(r.status, 403, JSON.stringify(r.body));
  assert.equal(r.body.error.message, "Tài khoản này không ghi thay được khoản nộp cho đơn này.");
  console.log("✓ (3b) đơn do tài khoản Đối tác bên đặt tự lập: Kế toán không có lối ghi thay (403)");

  // ---- (4) bên đặt là công ty lữ hành ----
  const TC = await benDat("ORGANIZATION");
  await mucRieng(TC);
  const idTc = await donVanPhong(TC);
  donCuaKichBan.push(idTc);
  const pTc = await phieu(SALES, idTc);
  assert.equal(pTc.nop.ghiThay, true, JSON.stringify(pTc.nop));
  r = await ghiThay(SALES, idTc, pTc.nop.tran, pTc.nop.khachDaTra);
  assert.equal(r.status, 201, JSON.stringify(r.body));
  console.log("✓ (4) bên đặt là công ty lữ hành: Bán hàng lập đơn ghi thay 201");

  // ---- nhật ký ----
  const ds = donCuaKichBan.map((x) => `'${x}'`).join(",");
  const nk = await sqlRows(`SELECT detail FROM audit_log WHERE order_id IN (${ds})`);
  for (const d of nk) {
    const chu = String(d.detail ?? "");
    assert.doesNotMatch(chu, /nop\//, "nhật ký không chép khoá kho ảnh");
    assert.doesNotMatch(chu.replace(/ảnh [0-9a-f]{8}/g, ""), /\d{8,}/, `nhật ký không có dãy 8 chữ số: ${chu}`);
  }
  assert.ok((await sqlRows(`SELECT count(*) AS n FROM audit_log WHERE order_id = '${id}' AND action = 'agent_remittance_recorded_for'`))[0].n === 1);
  console.log("✓ nhật ký: hành động «Ghi đối tác đã chuyển tiền», không khoá kho ảnh, không dãy số dài");
} finally {
  await call(SUPER, "POST", URL_CD, { pham: "SERVICE", ma: "ZKT1", canXacNhan: false });
}
