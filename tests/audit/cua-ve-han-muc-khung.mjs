// Khung dựng thế giới thử cho quyết định A «Cửa mở vé và hạn mức trả sau chỉ xét số nợ với Tour Đảo» (đề xuất 2026-12-24, chủ duyệt 25/12/2026): nhân viên mẫu,
// đối tác cá nhân, một tổ chức đối tác có người quản lý và thành viên, dịch vụ mẫu, mức hoa hồng, và các lệnh tiền đi qua ỨNG DỤNG THẬT (khung `world()`, SQLite tạm đủ migration).
// Chỉ là trợ giúp của bài kiểm (không phải bài); mã sản phẩm không import tệp này. Tên người, SĐT là GIẢ.
// Đơn mẫu của mục 3 bản A: 2 người lớn × 525.000 ₫ = 1.050.000 ₫; hoa hồng 5 % ⇒ giá đại lý 997.500 ₫.
import assert from "node:assert/strict";
import { khaiKhachDaTra } from "../../src/shared/cong-no-dai-ly.ts";
import { app, noiGioiHanNhap, seedStaff, world } from "./harness.mjs";

export const SALES = "11111111-1111-4111-8111-111111111111"; // Bán hàng
export const ADM = "33333333-3333-4333-8333-333333333333"; // Quản trị
export const HDV = "44444444-4444-4444-8444-444444444444"; // Hướng dẫn viên
export const KT = "55555555-5555-4555-8555-555555555555"; // Kế toán
export const KT2 = "45454545-4545-4545-8545-454545454545"; // Kế toán thứ hai (người ghi thay không tự xác nhận)
export const SUP = "77777777-7777-4777-8777-777777777777"; // Quản trị hệ thống
export const DT = "88888888-8888-4888-8888-888888888801"; // đối tác CÁ NHÂN (hồ sơ mang loại «Công ty lữ hành»)
export const QL = "66666666-6666-4666-8666-666666666601"; // người quản lý của tổ chức đối tác
export const TV = "66666666-6666-4666-8666-666666666603"; // thành viên của tổ chức đối tác
export const BEN = `pty-${DT}`;
export const ORG = "dda00000-0000-4000-8000-0000000000a1"; // tổ chức đối tác «Khách sạn Sunrise»
export const NCC = "pty-ncc-quay"; // nhà cung cấp bán tại quầy
export const BEN_TAU = "a941dd7d-faab-4098-9ab9-1df7fa6dd551"; // Bến tàu du lịch Nha Trang (migration 0010)
export const GIA_LE = 1_050_000;
export const GIA_DAI_LY = 997_500;
const AT = "2026-10-01T00:00:00.000Z";
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d, 0x49, 0x48, 0x44, 0x52, 7, 7, 7]);
const anh = () => ({ noiDung: Buffer.from(PNG).toString("base64") });
/** Ngày dân sự giờ Việt Nam, lệch `n` ngày so với hôm nay. */
export const ngayVN = (n) => new Date(Date.now() + 7 * 3600e3 + n * 86400e3).toISOString().slice(0, 10);
const dat = (r, ma, ten) => { assert.equal(r.status, ma, `${ten}: ${r.text}`); return r; };

/**
 * `tyLeBp`: mức hoa hồng theo tỷ lệ của loại «Công ty lữ hành» (500 = 5 %); `moiKhach` (kèm `theoLoai`) thay bằng mức theo số tiền mỗi khách. `checkin`: bật «Trả lúc check-in»
 * cho dịch vụ mẫu. `phi`: bật phí đưa đón từ hôm nay. Mặc định KHÔNG bên nào có hạn mức trả sau (ca nào cần thì tự cấp bằng `capHanMuc`).
 */
export async function dung(tuyChon = {}) {
  const w = world();
  for (const [id, phone, name, perms] of [
    [SALES, "0900000001", "An Bán", ["SALES"]], [ADM, "0900000003", "Quản Trị", ["ADMIN"]], [HDV, "0900000004", "Nam HDV", ["FIELD"]], [KT, "0900000005", "Lan Kế Toán", ["ACCOUNTING"]],
    [KT2, "0900000045", "Mai Kế Toán", ["ACCOUNTING"]], [SUP, "0900000007", "Chủ", ["SUPER_ADMIN"]], [DT, "0900000024", "Đối Tác Hưởng", ["PARTNER"]],
    [QL, "0900000021", "Quang Quản Lý", ["PARTNER"]], [TV, "0900000023", "Tú Thành Viên", ["PARTNER"]],
  ]) seedStaff(w.sqlite, { id, phone, name, perms });
  const dichVu = (ma, ten, them = "") => w.sqlite.exec(`INSERT INTO catalog_item (code, name, unit, price_adult${them ? ", price_child, price_senior" : ""}, in_sheet, first_seen_at, updated_at) VALUES ('${ma}', '${ten}', 'perPax', ${them || "525000"}, 1, '2026-01-01', '2026-01-01')`);
  dichVu("ZC1", "Tour mẫu");
  dichVu("ZQ1", "Vé quầy mẫu");
  dichVu("ZD1", "Tour có đón", "500000, 500000, 500000");
  dichVu("ZE1", "Tour ba loại khách", "500000, 400000, 300000");
  w.sqlite.prepare("INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES (?, 'ORGANIZATION', 'Quầy mẫu', 1, ?, ?)").run(NCC, AT, AT);
  w.sqlite.prepare("INSERT INTO pty_party_role (id, party_id, role_type_code, valid_from_date, created_at, updated_at) VALUES ('r-ncc-quay', ?, 'SUPPLIER', '2026-01-01', ?, ?)").run(NCC, AT, AT);
  w.sqlite.prepare("INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES (?, 'ORGANIZATION', 'Khách sạn Sunrise', 1, ?, ?)").run(ORG, AT, AT);
  w.sqlite.prepare("INSERT INTO pty_organization (party_id, legal_name, created_at, updated_at) VALUES (?, 'Khách sạn Sunrise', ?, ?)").run(ORG, AT, AT);
  w.sqlite.prepare("INSERT INTO pty_party_role (id, party_id, role_type_code, valid_from_date, created_at, updated_at) VALUES ('r-org-a', ?, 'TRAVEL_AGENCY', '2026-01-01', ?, ?)").run(ORG, AT, AT);
  for (const [nguoi, loai] of [[QL, "MANAGER_OF"], [TV, "MEMBER_OF"]]) {
    w.sqlite.prepare("INSERT INTO pty_party_relationship (id, from_party_id, to_party_id, relationship_type_code, valid_from_date, created_at, updated_at) VALUES (?, ?, ?, ?, '2026-10-01', ?, ?)").run(`lk-${nguoi}`, `pty-${nguoi}`, ORG, loai, AT, AT);
  }
  const ct = String(w.q("SELECT party_id FROM v_pty_owner_company LIMIT 1")[0].party_id);
  dat(await w.call("PUT", `/api/parties/${ct}/tai-khoan-nhan-tien`, { as: SUP, body: { maNganHang: "VCB", soTaiKhoan: "0011001234567", chuTaiKhoan: "CONG TY TNHH TOUR DAO", truocDo: null } }), 200, "tài khoản nhận tiền");
  // Mức «số lạ» (vd 100 % để Tổng công nợ về 0) vượt giới hạn nhập 50 %: nới bằng đúng đường của khung thử (chèn một dòng giới hạn chỉ-thêm), không gỡ luật nào.
  if ((tuyChon.tyLeBp ?? 0) > 5000) noiGioiHanNhap(w);
  const muc = tuyChon.moiKhach !== undefined
    ? { kieu: "PER_PAX", moiKhach: tuyChon.moiKhach, ...(tuyChon.theoLoai ? { theoLoai: tuyChon.theoLoai } : {}) }
    : { kieu: "RATE", tyLeBp: tuyChon.tyLeBp ?? 500 };
  dat(await w.call("POST", "/api/pricing/hoa-hong", { as: KT, body: { doiTuong: { loai: "VAI", code: "TRAVEL_AGENCY" }, phamVi: "ALL", tuNgay: "2026-01-01", ...muc } }), 201, "mức hoa hồng");
  dat(await w.call("POST", "/api/pricing/cung-ung", { as: KT, body: { phamVi: "SERVICE", catalogCode: "ZQ1", nguoiBanPartyId: NCC, tyLeMuaBp: 8000, tuNgay: "2026-01-01" } }), 201, "điều khoản cung ứng");
  if (tuyChon.checkin) dat(await w.call("POST", "/api/tra-luc-checkin/dich-vu", { as: ADM, body: { targetKind: "SERVICE", targetCode: "ZC1", allowed: true } }), 200, "bật Trả lúc check-in");
  if (tuyChon.phi) {
    const tuLuc = dat(await w.call("GET", "/api/pricing/phi-don", { as: ADM }), 200, "đọc phí").json.batDauAp.tuLuc;
    dat(await w.call("POST", "/api/pricing/phi-don/bat-dau-ap", { as: ADM, body: { ngay: ngayVN(0), tuLucDaDoc: tuLuc } }), 200, "bật phí đưa đón");
  }
  return w;
}

/** Dịch vụ mẫu: 2 người lớn × 525.000 ₫, không đón. `ma` = "ZQ1" là vé nhà cung cấp bán tại quầy. */
export const dvMau = (ma = "ZC1") => ({ kind: "catalog", pickupChoice: "KHONG_DON", catalogCode: ma, pax: { adult: 2, child: 0, senior: 0, infant: 0 }, catalogPriceSeen: { adult: 525000 }, departDate: ngayVN(3), legs: [] });
/** Dịch vụ có một lượt đón, văn phòng đổi phí `donGia` mỗi khách (2 người lớn × 500.000 ₫ = 1.000.000 ₫; phí = 2 × `donGia`). */
export const dvCoPhi = (donGia) => ({
  kind: "catalog", pickupChoice: "DON", catalogCode: "ZD1", pax: { adult: 2, child: 0, senior: 0, infant: 0 }, catalogPriceSeen: { adult: 500000 }, departDate: ngayVN(5),
  legs: [{ direction: "OUT", pickupDate: "", pickupTime: "06:30", pickupLocationId: null, pickupPlace: "Khách sạn A", dropoffLocationId: BEN_TAU, dropoffPlace: "", doiPhi: { donGia, lyDo: "Văn phòng đổi" } }],
});
/** Dịch vụ ba loại khách (500.000 / 400.000 / 300.000 ₫) cho các dòng sửa số khách. */
export const dvBaLoai = (pax) => ({ kind: "catalog", pickupChoice: "KHONG_DON", catalogCode: "ZE1", pax: { adult: 0, child: 0, senior: 0, infant: 0, ...pax }, catalogPriceSeen: { adult: 500000, child: 400000, senior: 300000 }, departDate: ngayVN(3), legs: [] });
export const than = (them = {}, dichVu = [dvMau()]) => ({ customerName: "Khách Thử", customerPhone: "0912345678", services: dichVu, paymentTerm: "PREPAID", ...them });

/** Như form hiện nay: đơn «Trả lúc check-in» sau khi đặt ngày bắt đầu mà bài không nói số nhờ thu hộ thì là người lập đã xem ô đó và để 0 (ADR-0284; nháp chưa ai xem thì không xác nhận được). */
const daXem = (w, them) => (them.traLucCheckin === true && !them.nhoThuHo && w.q("SELECT count(*) AS n FROM bil_ledger_basis_start")[0].n > 0 ? { nhoThuHo: 0, daXemThuHo: true } : {});
const daXacNhan = (w, id) => assert.equal(w.q("SELECT status FROM orders WHERE id = ?", id)[0].status, "confirmed", "đơn phải đã xác nhận");
/** Nhóm (a): đối tác cá nhân tự lập cho mình rồi Gửi đơn (xác nhận ngay). */
export async function donA(w, them = {}, dichVu = [dvMau()]) {
  const id = dat(await w.call("POST", "/api/orders", { as: DT, body: than({ ...daXem(w, them), ...them }, dichVu) }), 201, "(a) lập").json.order.id;
  dat(await w.call("POST", `/api/orders/${id}/gui-don`, { as: DT, body: {} }), 200, "(a) gửi đơn");
  daXacNhan(w, id);
  return id;
}
/** Nhóm (b): Bán hàng lập hộ, bên đặt là đối tác `ben`, rồi xác nhận. */
export async function donB(w, them = {}, dichVu = [dvMau()], ben = BEN) {
  const id = dat(await w.call("POST", "/api/orders", { as: SALES, body: than({ bookerPartyId: ben, ...daXem(w, them), ...them }, dichVu) }), 201, "(b) lập").json.order.id;
  dat(await w.call("POST", `/api/orders/${id}/status`, { as: SALES, body: { status: "confirmed" } }), 200, "(b) xác nhận");
  daXacNhan(w, id);
  return id;
}
/** Nhóm (c): người của tổ chức lập THAY MẶT tổ chức; thành viên gửi người quản lý, người quản lý gửi lên. */
export async function donC(w, nguoiLap = QL, them = {}) {
  const id = dat(await w.call("POST", "/api/orders", { as: nguoiLap, body: than({ tuCach: ORG, ...daXem(w, them), ...them }) }), 201, "(c) lập").json.order.id;
  if (nguoiLap !== QL) dat(await w.call("POST", `/api/orders/${id}/gui-quan-ly`, { as: nguoiLap, body: {} }), 201, "(c) gửi người quản lý");
  dat(await w.call("POST", `/api/orders/${id}/gui-don`, { as: QL, body: {} }), 200, "(c) gửi đơn");
  assert.deepEqual({ ...w.q("SELECT status, staff_id AS lap, booker_party_id AS ben FROM orders WHERE id = ?", id)[0] }, { status: "confirmed", lap: nguoiLap, ben: ORG });
  return id;
}
export const lapDon = { a: donA, b: donB };

/** Gắn hướng dẫn viên làm người phụ trách đơn (để ghi được «Tôi thu» lúc check-in). */
export const phuTrach = (w, id) => w.sqlite.prepare(`INSERT INTO dsp_assignment (id, order_id, task_kind_code, party_id, status_code, valid_from_at, created_at, created_by, updated_at, updated_by)
  VALUES (?, ?, 'HANDLE', ?, 'PENDING', ?, ?, NULL, ?, NULL)`).run(crypto.randomUUID(), id, `pty-${HDV}`, AT, AT, AT);
/** «Nhập khoản thu»: `nguoiThu` = "toi" | "cong_ty" | "ben_dat" | { nhaCungCapPartyId }. */
export const thu = (w, id, as, soTien, nguoiThu, hinhThuc = "CASH") => w.call("POST", `/api/orders/${id}/payments`, { as, body: { soTien, hinhThuc, nguoiThu } });
export const khoanCuoi = (w, id) => String(w.q("SELECT id FROM bil_payment_receipt WHERE order_id = ? AND reverses_id IS NULL ORDER BY rowid DESC LIMIT 1", id)[0].id);
/** Kế toán bấm «Bên kia đã nhận» cho khoản thu vừa ghi. */
export const benKiaDaNhan = (w, id) => w.call("POST", `/api/ledger/counterparty-receipts/${khoanCuoi(w, id)}/confirm`, { as: KT, body: {} });
/** Kế toán ghi một bên nộp tiền đang giữ về Công ty (Sổ công nợ). */
export const nopThang = (w, id, soTien, ben = BEN) => w.call("POST", "/api/ledger/settlements", { as: KT, body: { chieu: "nop", partyId: ben, phanBo: [{ orderId: id, soTien }] } });
/** Số buộc khai kèm «Khách đã trả bạn …» của form «Đã chuyển tiền» (đọc từ Phiếu như màn). */
async function khaiKem(w, id, as, soTien) {
  const nop = (await w.call("GET", `/api/orders/${id}/cong-no-dai-ly`, { as })).json?.phieu?.nop;
  return nop ? khaiKhachDaTra({ soTien, tran: nop.tran, khachDaTra: nop.khachDaTra ?? 0, theoCongNo: nop.theoCongNo }) : 0; // ADR-0286: đúng hàm form dùng
}
/** Đối tác bấm «Đã chuyển tiền» (khoản nộp chờ Kế toán). `khachDaTra` vắng ⇒ lấy đúng số màn buộc khai. */
export async function ghiNop(w, id, soTien, khachDaTra, as = DT) {
  const x = khachDaTra ?? (await khaiKem(w, id, as, soTien));
  return w.call("POST", `/api/orders/${id}/khoan-nop`, { as, body: { soTien, ngayChuyen: ngayVN(0), khachDaTra: x, bienLai: anh() } });
}
/** Văn phòng «Ghi đối tác đã chuyển tiền» (ghi thay). */
export async function ghiThay(w, id, soTien, khachDaTra, as = SALES) {
  const x = khachDaTra ?? (await khaiKem(w, id, as, soTien));
  return w.call("POST", `/api/orders/${id}/khoan-nop-thay`, { as, body: { soTien, ngayChuyen: ngayVN(0), khachDaTra: x, bienLai: anh() } });
}
const nopId = (w, id) => String(w.q("SELECT id FROM bil_agent_remittance WHERE order_id = ? ORDER BY rowid DESC", id)[0].id);
let demMa = 0;
/** Kế toán xác nhận khoản nộp mới nhất của đơn. `them`: `{ vuotDaXem }` khi khoản vượt Công nợ còn lại (đơn theo luật sổ mới, lời chủ 25/12/2026). */
export function xacNhanNop(w, id, as = KT, them = {}) {
  const nid = nopId(w, id);
  const so = Number(w.q("SELECT amount FROM bil_agent_remittance WHERE id = ?", nid)[0].amount);
  return w.call("POST", `/api/orders/${id}/khoan-nop/${nid}/xac-nhan`, { as, body: { maGiaoDich: `MAKN${String(++demMa).padStart(6, "0")}`, soThucChuyen: so, ...them } });
}
export const tuChoiNop = (w, id) => w.call("POST", `/api/orders/${id}/khoan-nop/${nopId(w, id)}/tu-choi`, { as: KT, body: { lyDo: "Không thấy tiền về sao kê" } });
/** Nộp theo nhóm: (a) đối tác tự bấm, (b) Bán hàng ghi thay; rồi Kế toán xác nhận. */
export async function nopVaXacNhan(w, id, nhom, soTien) {
  dat(nhom === "a" ? await ghiNop(w, id, soTien) : await ghiThay(w, id, soTien), 201, `(${nhom}) ghi khoản nộp ${soTien}`);
  dat(await xacNhanNop(w, id), 200, `(${nhom}) Kế toán xác nhận khoản nộp`);
}

/** Phiếu công nợ với Tour Đảo của đơn (hàm «Công nợ đại lý»); `null` = đơn không có Phiếu. */
export async function phieu(w, id) {
  const r = await w.call("GET", `/api/orders/${id}/cong-no-dai-ly`, { as: SUP });
  if (r.status !== 200 || !r.json.phieu) return null;
  return { tong: r.json.phieu.tong, daThu: r.json.phieu.daThu, conLai: r.json.phieu.conLai };
}
/** Khối vé của đơn như màn đọc (`GET /api/ve/don/:id`). `thuDu` là cờ mở vé của Nền tảng. */
export async function khoiVe(w, id, as = ADM) {
  return dat(await w.call("GET", `/api/ve/don/${id}`, { as }), 200, "khối vé").json;
}
export const veMo = async (w, id) => (await khoiVe(w, id)).thuDu;
/** Số do gốc lắp ráp tiêm cho kho vé (`billing.tienDonVe`). */
export const tienVe = (w, id) => app.tienDonVe(w.env.DB, id);

export const capHanMuc = (w, ben, so) => w.call("POST", "/api/tra-sau/han-muc", { as: SUP, body: { partyId: ben, hanMuc: so, gioTra: 168, gioAnHan: 0, lyDo: "thử" } });
/** Dòng của bên đặt ở màn «Hạn mức trả sau» của Kế toán. */
export async function manHanMuc(w, ben) {
  const d = dat(await w.call("GET", "/api/tra-sau/han-muc", { as: KT }), 200, "màn hạn mức").json.danhSach.find((x) => x.partyId === ben);
  return d ? { hanMuc: d.hanMuc, dangNo: d.dangNo, conDuocDung: d.conDuocDung } : null;
}
export const loi = (r) => ({ status: r.status, ma: r.json?.error?.code ?? null, cau: r.json?.error?.message ?? null });
/** Sửa số khách của một dịch vụ ở đơn đã xác nhận (văn phòng). */
export const suaSoKhach = (w, id, serviceId, pax, as = ADM) => w.call("POST", `/api/orders/${id}/money-edit`, { as, body: { lyDo: "KHAC", services: [{ id: serviceId, pax: { adult: 0, child: 0, senior: 0, infant: 0, ...pax } }] } });
export const dichVuDau = (w, id) => String(w.q("SELECT id FROM order_service WHERE order_id = ? ORDER BY rowid LIMIT 1", id)[0].id);

// ---- ADR-0283 / 0284 / 0287 (lát L2 trở đi): đơn theo luật sổ mới («dấu 1») ----
/** Quản trị hệ thống đặt ngày bắt đầu luật sổ mới (mặc định hôm nay); null = dừng. */
export async function datMocSo(w, ngay = ngayVN(0)) {
  const { tuLuc } = dat(await w.call("GET", "/api/moc-so-luong-a", { as: SUP }), 200, "đọc mốc").json;
  dat(await w.call("POST", "/api/moc-so-luong-a", { as: SUP, body: { ngay, tuLucDaDoc: tuLuc } }), 200, "đặt mốc");
}
export const dauSo = (w, id) => w.q("SELECT agent_ledger_basis AS d FROM orders WHERE id = ?", id)[0].d;
/** Mọi dòng ghi của billing ở một đơn (đếm) — để chứng minh lệnh bị từ chối không ghi gì. */
export const demGhi = (w, id) => Object.fromEntries([["thu", "bil_payment_receipt"], ["so", "bil_debt_line"], ["nop", "bil_agent_remittance"]].map(([k, b]) => [k, Number(w.q(`SELECT count(*) AS n FROM ${b} WHERE order_id = ?`, id)[0].n)]));
/** Dòng sổ của đơn, gọn: loại, số có dấu theo bên đặt / nhân viên nợ Công ty (+) hay Công ty nợ lại (−), dấu nộp theo công nợ. */
export const dongSo = (w, id) => w.q(`SELECT kind_code AS loai, agent_debt_basis AS dau, debtor_party_id AS no, creditor_party_id AS co, amount AS so,
  (creditor_party_id IN (SELECT party_id FROM v_pty_owner_company)) AS vao FROM bil_debt_line WHERE order_id = ? ORDER BY rowid`, id).map((r) => ({ loai: r.loai, ben: r.vao ? r.no : r.co, so: r.vao ? r.so : -r.so, ...(r.dau === 1 ? { dau: 1 } : {}) }));
/** Kế toán xác nhận tiền mặt nhân viên đã báo thu (ADR-0287) NHƯ MÀN: đọc số nợ ở trang đơn, khoản vượt thì gửi kèm số vượt đã thấy. Người không đọc được số nợ thì gửi thân trống. */
export async function xacNhanTienMat(w, rid, as = KT) {
  const r = w.q("SELECT order_id AS don, amount AS so FROM bil_payment_receipt WHERE id = ?", rid)[0];
  const no = (await w.call("GET", `/api/orders/${r.don}/payments`, { as })).json?.noDoiTac?.no;
  const vuot = no === undefined ? 0 : Math.max(0, Number(r.so) - Math.max(0, no));
  return w.call("POST", `/api/ledger/counterparty-receipts/${rid}/confirm`, { as, body: vuot > 0 ? { vuotDaXem: vuot } : {} });
}
/** Kế toán huỷ một khoản thu kèm lý do. */
export const huyKhoanThu = (w, rid, as = KT, lyDo = "Báo nhầm, khách chưa đưa tiền") => w.call("POST", "/api/ledger/adjustments", { as, body: { loai: "dao_lan_thu", receiptId: rid, lyDo } });
/** Phiếu công nợ đầy đủ như Kế toán thấy. */
export const phieuDu = async (w, id, as = KT) => dat(await w.call("GET", `/api/orders/${id}/cong-no-dai-ly`, { as }), 200, "phiếu").json.phieu;
