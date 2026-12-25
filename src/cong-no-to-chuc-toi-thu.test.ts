// Bản vá L1 (24/12/2026) — mã lệch ADR-0182 Đ1 mục 6 («Không tính: khoản đại lý tự khai («Tôi thu»)…», và mục «Một luật cố định») và ADR-0170 Đ2 mục 2
// («Tiêu chí là tình trạng của tiền, không phải ai ghi khoản»; «đối tác không tự tạo được ca này»). Sau ADR-0213, người của một TỔ CHỨC đối tác (hồ sơ cá nhân khác hồ sơ tổ chức
// đứng tên đơn) ghi «Tôi thu» thì khoản mang vai STAFF, và hàm «Công nợ đại lý» từng coi đó là tiền nhân viên Tour Đảo cầm hộ (đã về Công ty): tổ chức tự xoá nợ của mình.
// Bản vá ở PHÍA ĐỌC: `soChuaVeCongTy` nhận vị từ «hồ sơ phía đối tác» của đơn (`phiaDoiTacNhieuDon`, src/modules/billing/cong-no-dai-ly.ts) — tiền họ cầm không được miễn.
// Chạy qua ỨNG DỤNG THẬT (khung thử `world()`, SQLite tạm đủ migration). Tên người, SĐT là GIẢ. Đơn mẫu: 2 người lớn × 525.000 ₫ = 1.050.000 ₫; hoa hồng 5 % ⇒ giá đại lý 997.500 ₫.
import { mock, test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { app, world, seedStaff } from "../tests/audit/harness.mjs";

const SALES = "11111111-1111-4111-8111-111111111111";
const HDV = "22222222-2222-4222-8222-222222222222";
const KT = "44444444-4444-4444-8444-444444444444";
const KT2 = "45454545-4545-4545-8545-454545454545";
const SUP = "77777777-7777-4777-8777-777777777777";
const QL = "66666666-6666-4666-8666-666666666601"; // người quản lý của tổ chức
const TV = "66666666-6666-4666-8666-666666666603"; // thành viên của tổ chức
const CN = "66666666-6666-4666-8666-666666666604"; // đối tác CÁ NHÂN, không gắn tổ chức nào
const LAI = "66666666-6666-4666-8666-666666666605"; // vừa Bán hàng vừa giữ quyền Đối tác, là thành viên của tổ chức
const ORG = "dda00000-0000-4000-8000-0000000000a1";
const AT = "2026-10-01T00:00:00.000Z";
const GIA_LE = 1_050_000;
const GIA_DAI_LY = 997_500;
const HAN_MUC = 1_100_000; // đủ MỘT đơn (997.500), không đủ hai
const CAU_CON_NO = "Đối tác còn nợ Tour Đảo 997.500 ₫ — chờ đối tác thanh toán.";
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d, 0x49, 0x48, 0x44, 0x52, 7, 7, 7]);
/** Ngày dân sự giờ Việt Nam, lệch `n` ngày so với hôm nay. */
const ngay = (n: number) => new Date(Date.now() + 7 * 3600e3 + n * 86400e3).toISOString().slice(0, 10);
const homNay = () => ngay(0);
type W = ReturnType<typeof world>;
type NguoiThu = "toi" | "cong_ty" | { partyId: string };

/** `hanMuc`: hạn mức Trả sau của tổ chức và của đối tác cá nhân. Đơn Thanh toán ngay cần hạn mức KHÔNG đủ một đơn (đối tác còn hạn mức đủ thì máy chỉ nhận Trả sau — ADR-0224). */
async function setup(hanMuc = HAN_MUC): Promise<W> {
  const w = world();
  for (const [id, phone, name, perms] of [
    [SALES, "0900000001", "An Bán", ["SALES"]], [HDV, "0900000002", "Nam HDV", ["FIELD"]], [KT, "0900000005", "Lan Kế Toán", ["ACCOUNTING"]], [KT2, "0900000045", "Mai Kế Toán", ["ACCOUNTING"]],
    [SUP, "0900000007", "Chủ", ["SUPER_ADMIN"]], [QL, "0900000021", "Quang Quản Lý", ["PARTNER"]], [TV, "0900000023", "Tú Thành Viên", ["PARTNER"]], [CN, "0900000024", "Cúc Cá Nhân", ["PARTNER"]],
    [LAI, "0900000025", "Lai Bán Hàng", ["SALES", "PARTNER"]],
  ] as const) seedStaff(w.sqlite, { id, phone, name, perms: [...perms] });
  w.sqlite.exec("INSERT INTO catalog_item (code, name, unit, price_adult, in_sheet, first_seen_at, updated_at) VALUES ('ZA1', 'Tour đảo', 'perPax', 525000, 1, '2026-01-01', '2026-01-01')");
  w.sqlite.prepare("INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES (?, 'ORGANIZATION', 'Khách sạn Sunrise', 1, ?, ?)").run(ORG, AT, AT);
  w.sqlite.prepare("INSERT INTO pty_organization (party_id, legal_name, created_at, updated_at) VALUES (?, 'Khách sạn Sunrise', ?, ?)").run(ORG, AT, AT);
  w.sqlite.prepare("INSERT INTO pty_party_role (id, party_id, role_type_code, valid_from_date, created_at, updated_at) VALUES ('r-org-l1', ?, 'TRAVEL_AGENCY', '2026-01-01', ?, ?)").run(ORG, AT, AT);
  for (const [nguoi, loai] of [[QL, "MANAGER_OF"], [TV, "MEMBER_OF"], [LAI, "MEMBER_OF"]] as const) {
    w.sqlite.prepare("INSERT INTO pty_party_relationship (id, from_party_id, to_party_id, relationship_type_code, valid_from_date, created_at, updated_at) VALUES (?, ?, ?, ?, '2026-10-01', ?, ?)")
      .run(`lk-${nguoi}`, `pty-${nguoi}`, ORG, loai, AT, AT);
  }
  const m = await w.call("POST", "/api/pricing/hoa-hong", { as: KT, body: { tuNgay: "2026-01-01", doiTuong: { loai: "VAI", code: "TRAVEL_AGENCY" }, phamVi: "ALL", kieu: "RATE", tyLeBp: 500 } });
  assert.equal(m.status, 201, m.text);
  for (const ben of [ORG, `pty-${CN}`]) {
    const r = await w.call("POST", "/api/tra-sau/han-muc", { as: SUP, body: { partyId: ben, hanMuc, gioTra: 168, gioAnHan: 12, lyDo: "thử" } });
    assert.equal(r.status, 201, r.text);
  }
  return w;
}
/** Liên kết người → tổ chức bằng SQL (như phần gieo); `den` = ngày đóng (hai đầu đều còn hiệu lực), null = đang mở. */
const lienKet = (w: W, id: string, nguoi: string, loai: "MANAGER_OF" | "MEMBER_OF", tu: string, den: string | null) =>
  w.sqlite.prepare("INSERT INTO pty_party_relationship (id, from_party_id, to_party_id, relationship_type_code, valid_from_date, valid_to_date, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
    .run(id, `pty-${nguoi}`, ORG, loai, tu, den, AT, AT);
/** Ngày đi = hôm nay: bước «Xác nhận đối tác đã trả đủ» chỉ bấm được từ ngày đi. */
const than = (them: Record<string, unknown>) => ({
  customerName: "Khách Thử", customerPhone: "0912345678",
  services: [{ kind: "catalog", pickupChoice: "KHONG_DON", catalogCode: "ZA1", pax: { adult: 2, child: 0, senior: 0, infant: 0 }, catalogPriceSeen: { adult: 525000 }, departDate: homNay() }],
  ...them,
});
const lap = (w: W, as: string, them: Record<string, unknown>) => w.call("POST", "/api/orders", { as, body: than(them) });
/** Đơn lập THAY MẶT tổ chức, đã xác nhận: người quản lý tự gửi; thành viên gửi người quản lý rồi người quản lý gửi lên (ADR-0213 Đ8). */
async function donThayMat(w: W, nguoiLap: string, hinhThuc: "CREDIT" | "PREPAID" = "CREDIT"): Promise<string> {
  const r = await lap(w, nguoiLap, { tuCach: ORG, paymentTerm: hinhThuc });
  assert.equal(r.status, 201, r.text);
  const id = r.json.order.id as string;
  if (nguoiLap !== QL) assert.equal((await w.call("POST", `/api/orders/${id}/gui-quan-ly`, { as: nguoiLap, body: {} })).status, 201);
  const g = await w.call("POST", `/api/orders/${id}/gui-don`, { as: QL, body: {} });
  assert.equal(g.status, 200, g.text);
  assert.deepEqual({ ...w.q("SELECT status, staff_id AS lap, booker_party_id AS ben, acting_party_id AS thay FROM orders WHERE id = ?", id)[0] }, { status: "confirmed", lap: nguoiLap, ben: ORG, thay: ORG });
  return id;
}
/** Đơn do người `as` lập và tự xác nhận (đối tác cá nhân: Gửi đơn; văn phòng: xác nhận), bên đặt theo `them`. */
async function donThuong(w: W, as: string, them: Record<string, unknown>): Promise<string> {
  const r = await lap(w, as, them);
  assert.equal(r.status, 201, r.text);
  const id = r.json.order.id as string;
  assert.equal((await w.xacNhanDon(id, as)).status, 200);
  return id;
}
const thu = (w: W, id: string, as: string, nguoiThu: NguoiThu = "toi", hinhThuc = "CASH", soTien = GIA_LE) => w.call("POST", `/api/orders/${id}/payments`, { as, body: { soTien, hinhThuc, nguoiThu } });
async function phieu(w: W, id: string): Promise<{ tong: number; daThu: number; conLai: number }> {
  const r = await w.call("GET", `/api/orders/${id}/cong-no-dai-ly`, { as: SUP });
  assert.equal(r.status, 200, r.text);
  return { tong: r.json.phieu.tong, daThu: r.json.phieu.daThu, conLai: r.json.phieu.conLai };
}
/** Màn «Hạn mức trả sau» của Kế toán: số «Đang nợ» và phần còn dùng được của một bên đặt. */
async function hanMucCua(w: W, ben: string): Promise<{ dangNo: number; conDuocDung: number }> {
  const r = await w.call("GET", "/api/tra-sau/han-muc", { as: KT });
  assert.equal(r.status, 200, r.text);
  const d = r.json.danhSach.find((x: { partyId: string }) => x.partyId === ben);
  return { dangNo: d.dangNo, conDuocDung: d.conDuocDung };
}
const cuaVe = async (w: W, id: string) => { const t = await app.tienDonVe(w.env.DB, id); return { daThu: t.daThu, phaiThu: t.phaiThu, choNop: t.choNop, choXacNhan: t.choXacNhan }; };
const khoanThu = (w: W, id: string) => w.q("SELECT collector_role_code AS vai, collector_party_id AS nguoiThu, amount AS soTien FROM bil_payment_receipt WHERE order_id = ? ORDER BY rowid", id).map((x: object) => ({ ...x }));
const loaiDong = (w: W, id: string): string[] => w.q("SELECT kind_code AS k FROM bil_debt_line WHERE order_id = ? ORDER BY rowid", id).map((x: { k: string }) => x.k);
const chot = (w: W, id: string) => w.call("POST", `/api/orders/${id}/delivered`, { as: KT, body: {} });
const ganHdv = (w: W, id: string) => w.sqlite.prepare(`INSERT INTO dsp_assignment (id, order_id, task_kind_code, party_id, status_code, valid_from_at, created_at, created_by, updated_at, updated_by)
  VALUES (?, ?, 'HANDLE', ?, 'PENDING', ?, ?, NULL, ?, NULL)`).run(crypto.randomUUID(), id, `pty-${HDV}`, AT, AT, AT);

const CON_NGUYEN = { tong: GIA_DAI_LY, daThu: 0, conLai: GIA_DAI_LY };
const NO_NGUYEN = { dangNo: GIA_DAI_LY, conDuocDung: HAN_MUC - GIA_DAI_LY };
const DA_VE = { tong: GIA_DAI_LY, daThu: GIA_LE, conLai: GIA_DAI_LY - GIA_LE }; // tiền Tour Đảo đã nhận đủ giá bán lẻ ⇒ Tour Đảo nợ lại phần hoa hồng
const HET_NO = { dangNo: 0, conDuocDung: HAN_MUC };

// ---------------------------------------------------------------------------------------------------------------------------------------------------
// Tiêu chí 1: người của tổ chức tự ghi «Tôi thu» khi chưa đồng nào về Công ty ⇒ nợ của tổ chức KHÔNG đổi, hạn mức không nhả, bước chốt vẫn bị từ chối.
// ---------------------------------------------------------------------------------------------------------------------------------------------------
const TU_GHI: readonly { ten: string; nguoi: string; hinhThuc: string; nguoiThu: NguoiThu }[] = [
  { ten: "người quản lý, tiền mặt", nguoi: QL, hinhThuc: "CASH", nguoiThu: "toi" },
  { ten: "người quản lý, chuyển khoản", nguoi: QL, hinhThuc: "BANK_TRANSFER", nguoiThu: "toi" },
  { ten: "người quản lý, hình thức «khác»", nguoi: QL, hinhThuc: "OTHER", nguoiThu: "toi" },
  { ten: "người quản lý, người thu ghi bằng mã hồ sơ của chính mình", nguoi: QL, hinhThuc: "CASH", nguoiThu: { partyId: `pty-${QL}` } },
  { ten: "thành viên, đơn mình lập (người quản lý gửi lên)", nguoi: TV, hinhThuc: "CASH", nguoiThu: "toi" },
  { ten: "tài khoản vừa Bán hàng vừa giữ quyền Đối tác, là thành viên", nguoi: LAI, hinhThuc: "CASH", nguoiThu: "toi" },
];
for (const c of TU_GHI) {
  test(`L1: ${c.ten} — tự ghi «Tôi thu» 1.050.000 ₫ ⇒ Phiếu công nợ vẫn còn 997.500 ₫, «Đang nợ» không đổi, đơn Trả sau thứ hai vẫn vượt hạn mức, bước chốt vẫn bị từ chối`, async () => {
    const w = await setup();
    const id = await donThayMat(w, c.nguoi);
    assert.deepEqual(await phieu(w, id), CON_NGUYEN);
    assert.deepEqual(await hanMucCua(w, ORG), NO_NGUYEN);
    const truoc = await lap(w, c.nguoi, { tuCach: ORG, paymentTerm: "CREDIT" });
    assert.equal(truoc.status, 409, truoc.text);
    assert.equal(truoc.json.error.code, "vuot_han_muc");

    const r = await thu(w, id, c.nguoi, c.nguoiThu, c.hinhThuc);
    assert.equal(r.status, 201, r.text);
    // Phía GHI không đổi (bản vá ở phía đọc, phủ cả khoản đã ghi từ trước): khoản vẫn mang vai STAFF, người thu là hồ sơ cá nhân của người ghi.
    assert.deepEqual(khoanThu(w, id), [{ vai: "STAFF", nguoiThu: `pty-${c.nguoi}`, soTien: GIA_LE }]);

    assert.deepEqual(await phieu(w, id), CON_NGUYEN, "chưa đồng nào về Công ty: Đã thu 0, còn 997.500 ₫");
    assert.deepEqual(await hanMucCua(w, ORG), NO_NGUYEN, "«Đang nợ» của tổ chức không đổi");
    const sau = await lap(w, c.nguoi, { tuCach: ORG, paymentTerm: "CREDIT" });
    assert.equal(sau.status, 409, sau.text);
    assert.equal(sau.json.error.code, "vuot_han_muc", "đơn Trả sau thứ hai vẫn vượt hạn mức");
    const g = await chot(w, id);
    assert.equal(g.status, 409, g.text);
    assert.deepEqual(g.json.error, { code: "not_deliverable", message: CAU_CON_NO });
    assert.deepEqual(loaiDong(w, id), ["HELD"], "sổ không ghi thêm dòng hoa hồng nào");
  });
}

test("L1: người quản lý thấy đúng số ở «Trả sau của tôi» — tổ chức vẫn đang nợ 997.500 ₫ sau khi tự ghi «Tôi thu»", async () => {
  const w = await setup();
  const id = await donThayMat(w, QL);
  assert.equal((await thu(w, id, QL)).status, 201);
  const r = await w.call("GET", "/api/tra-sau/cua-toi", { as: QL });
  assert.equal(r.status, 200, r.text);
  const tc = r.json.toChuc.find((t: { partyId: string }) => t.partyId === ORG);
  assert.equal(tc.dangNo, GIA_DAI_LY);
  assert.equal(tc.conDuocDung, HAN_MUC - GIA_DAI_LY);
});

test("L1 (cửa mở vé, đơn Thanh toán ngay): người lập thay mặt tự ghi «Tôi thu» ⇒ vé vẫn khoá và Phiếu công nợ vẫn còn 997.500 ₫", async () => {
  const w = await setup(100_000);
  const id = await donThayMat(w, QL, "PREPAID");
  assert.equal((await thu(w, id, QL)).status, 201);
  assert.deepEqual(await cuaVe(w, id), { daThu: 0, phaiThu: GIA_LE, choNop: GIA_LE, choXacNhan: 0 });
  assert.deepEqual(await phieu(w, id), CON_NGUYEN);
});

// ---------------------------------------------------------------------------------------------------------------------------------------------------
// Tiêu chí 2: luồng ngay thẳng vẫn chạy — «Tôi thu» rồi tiền thật về Công ty đúng giá đại lý ⇒ Phiếu còn 0.
// ---------------------------------------------------------------------------------------------------------------------------------------------------
test("L1 ngay thẳng (a): người quản lý ghi «Tôi thu» 1.050.000 ₫, rồi nộp 997.500 ₫ tiền đang giữ về Công ty (Kế toán ghi nhận tiền nộp) ⇒ Phiếu còn 0, hết nợ, chốt được", async () => {
  const w = await setup();
  const id = await donThayMat(w, QL);
  assert.equal((await thu(w, id, QL)).status, 201);
  const thieu = await w.call("POST", "/api/ledger/settlements", { as: KT, body: { chieu: "nop", partyId: `pty-${QL}`, phanBo: [{ orderId: id, soTien: GIA_DAI_LY - 1 }] } });
  assert.equal(thieu.status, 201, thieu.text);
  assert.deepEqual(await phieu(w, id), { tong: GIA_DAI_LY, daThu: GIA_DAI_LY - 1, conLai: 1 }, "nộp thiếu 1 đồng ⇒ còn nợ đúng 1 đồng");
  const not = await w.call("POST", "/api/ledger/settlements", { as: KT, body: { chieu: "nop", partyId: `pty-${QL}`, phanBo: [{ orderId: id, soTien: 1 }] } });
  assert.equal(not.status, 201, not.text);
  assert.deepEqual(await phieu(w, id), { tong: GIA_DAI_LY, daThu: GIA_DAI_LY, conLai: 0 });
  assert.deepEqual(await hanMucCua(w, ORG), HET_NO);
  assert.equal((await lap(w, QL, { tuCach: ORG, paymentTerm: "CREDIT" })).status, 201, "hạn mức đã nhả: đơn Trả sau thứ hai lập được");
  const g = await chot(w, id);
  assert.equal(g.status, 200, g.text);
  assert.deepEqual(await phieu(w, id), { tong: GIA_DAI_LY, daThu: GIA_DAI_LY, conLai: 0 }, "sau bước chốt Phiếu vẫn 0");
});

// Điểm 1 sau kiểm độc lập (25/12/2026): bản vá làm Phiếu hiện còn nợ khi người của tổ chức đang cầm tiền, nên đường «tổ chức nộp» (Kế toán ghi thay khoản nộp) từng mở ra — tổ chức
// nộp 997.500 ₫ rồi người cầm nộp thêm thì Tour Đảo thu hai lần (Phiếu −997.500 ₫). Lối cũ được giữ: trần khoản nộp của tổ chức TRỪ phần tiền người phía đối tác đang cầm chưa nộp;
// tiền đó về Công ty bằng đúng đường «người cầm nộp tiền đang giữ».
const taiKhoanNhanTien = async (w: W) => {
  const ct = String(w.q("SELECT party_id FROM v_pty_owner_company LIMIT 1")[0].party_id);
  assert.equal((await w.call("PUT", `/api/parties/${ct}/tai-khoan-nhan-tien`, { as: SUP, body: { maNganHang: "VCB", soTaiKhoan: "0011001234567", chuTaiKhoan: "CONG TY TNHH TOUR DAO", truocDo: null } })).status, 200);
};
const ghiThay = (w: W, id: string, soTien: number, khachDaTra: number) =>
  w.call("POST", `/api/orders/${id}/khoan-nop-thay`, { as: KT, body: { soTien, ngayChuyen: homNay(), khachDaTra, bienLai: { noiDung: Buffer.from(PNG).toString("base64") } } });
const xacNhanNop = (w: W, id: string, soTien: number, ma: string) => {
  const nid = String(w.q("SELECT id FROM bil_agent_remittance WHERE order_id = ? AND status_code = 'PENDING'", id)[0].id);
  return w.call("POST", `/api/orders/${id}/khoan-nop/${nid}/xac-nhan`, { as: KT2, body: { maGiaoDich: ma, soThucChuyen: soTien } });
};
const nopDangGiu = (w: W, id: string, nguoi: string, soTien: number) => w.call("POST", "/api/ledger/settlements", { as: KT, body: { chieu: "nop", partyId: `pty-${nguoi}`, phanBo: [{ orderId: id, soTien }] } });
const phanNop = async (w: W, id: string): Promise<{ tran: number; ghiThay: boolean }> => {
  const r = await w.call("GET", `/api/orders/${id}/cong-no-dai-ly`, { as: KT });
  assert.equal(r.status, 200, r.text);
  return { tran: r.json.phieu.nop.tran, ghiThay: r.json.phieu.nop.ghiThay };
};
const hoanThanh = (w: W, id: string) => w.call("POST", `/api/orders/${id}/completed`, { as: KT, body: {} });

test("L1 điểm 1: người của tổ chức đang cầm 1.050.000 ₫ ⇒ tổ chức KHÔNG nộp trùng được 997.500 ₫ (trần khoản nộp 0, ghi thay bị từ chối); người cầm nộp đủ ⇒ chốt và «Hoàn thành», không đồng nào thu hai lần", async () => {
  const w = await setup();
  await taiKhoanNhanTien(w);
  const id = await donThayMat(w, QL);
  assert.equal((await thu(w, id, QL)).status, 201);
  assert.deepEqual(await phieu(w, id), CON_NGUYEN);
  assert.deepEqual(await phanNop(w, id), { tran: 0, ghiThay: false }, "Phiếu còn nợ nhưng phần đó đang ở tay người của tổ chức: không còn gì để tổ chức nộp bằng khoản nộp");
  const r = await ghiThay(w, id, GIA_DAI_LY, 0);
  assert.equal(r.status, 409, r.text);
  assert.deepEqual(r.json.error, { code: "nop_vuot_tran", message: "Đơn này không còn công nợ để nộp." });
  assert.equal(w.q("SELECT count(*) AS n FROM bil_agent_remittance WHERE order_id = ?", id)[0].n, 0, "không khoản nộp nào được ghi");
  // Lối ngay thẳng (i): chính người cầm nộp tiền đang giữ. Nộp đủ giá bán lẻ ⇒ Tour Đảo nợ lại tổ chức phần hoa hồng, chốt và «Hoàn thành» được.
  assert.equal((await nopDangGiu(w, id, QL, GIA_LE)).status, 201);
  assert.deepEqual(await phieu(w, id), DA_VE);
  assert.equal((await chot(w, id)).status, 200);
  const xong = await hoanThanh(w, id);
  assert.equal(xong.status, 200, xong.text);
  assert.deepEqual(await phieu(w, id), DA_VE, "sau «Hoàn thành»: Tour Đảo nợ lại đúng 52.500 ₫ hoa hồng, không hơn");
});

test("L1 điểm 1, cầm một phần: người của tổ chức cầm 500.000 ₫ ⇒ tổ chức chỉ nộp được phần còn lại 497.500 ₫; người cầm nộp 500.000 ₫ ⇒ Phiếu 0, chốt và «Hoàn thành»", async () => {
  const w = await setup();
  await taiKhoanNhanTien(w);
  const id = await donThayMat(w, QL);
  assert.equal((await thu(w, id, QL, "toi", "CASH", 500_000)).status, 201);
  assert.deepEqual(await phieu(w, id), CON_NGUYEN);
  assert.deepEqual(await phanNop(w, id), { tran: GIA_DAI_LY - 500_000, ghiThay: true });
  const vuot = await ghiThay(w, id, GIA_DAI_LY, GIA_LE - 500_000);
  assert.equal(vuot.status, 409, vuot.text);
  assert.deepEqual(vuot.json.error, { code: "nop_vuot_tran", message: "Số tiền vượt số còn phải nộp của đơn (còn 497.500 ₫)." });
  const dung = await ghiThay(w, id, GIA_DAI_LY - 500_000, GIA_LE - 500_000);
  assert.equal(dung.status, 201, dung.text);
  const xn = await xacNhanNop(w, id, GIA_DAI_LY - 500_000, "MAKN000011");
  assert.equal(xn.status, 200, xn.text);
  assert.deepEqual(await phieu(w, id), { tong: GIA_DAI_LY, daThu: GIA_DAI_LY - 500_000, conLai: 500_000 });
  assert.equal((await phanNop(w, id)).tran, 0, "phần còn lại đang ở tay người của tổ chức");
  assert.equal((await nopDangGiu(w, id, QL, 500_000)).status, 201);
  assert.deepEqual(await phieu(w, id), { tong: GIA_DAI_LY, daThu: GIA_DAI_LY, conLai: 0 });
  assert.deepEqual(await hanMucCua(w, ORG), HET_NO);
  assert.equal((await chot(w, id)).status, 200);
  const xong = await hoanThanh(w, id);
  assert.equal(xong.status, 200, xong.text);
  assert.deepEqual(await phieu(w, id), { tong: GIA_DAI_LY, daThu: GIA_DAI_LY, conLai: 0 });
});

test("L1 điểm 1, lối ngay thẳng (ii): tổ chức không có ai cầm tiền ⇒ nộp bình thường — Kế toán ghi thay khoản nộp 997.500 ₫ kèm «Khách đã trả đối tác», Kế toán khác xác nhận ⇒ Phiếu 0, chốt và «Hoàn thành»", async () => {
  const w = await setup();
  await taiKhoanNhanTien(w);
  const id = await donThayMat(w, QL);
  assert.deepEqual(await phanNop(w, id), { tran: GIA_DAI_LY, ghiThay: true });
  const ghi = await ghiThay(w, id, GIA_DAI_LY, GIA_LE);
  assert.equal(ghi.status, 201, ghi.text);
  assert.deepEqual(await phieu(w, id), CON_NGUYEN, "khoản nộp còn chờ xác nhận chưa trừ nợ");
  const xn = await xacNhanNop(w, id, GIA_DAI_LY, "MAKN000012");
  assert.equal(xn.status, 200, xn.text);
  assert.deepEqual(await phieu(w, id), { tong: GIA_DAI_LY, daThu: GIA_DAI_LY, conLai: 0 });
  assert.deepEqual(await hanMucCua(w, ORG), HET_NO);
  assert.equal((await chot(w, id)).status, 200);
  const xong = await hoanThanh(w, id);
  assert.equal(xong.status, 200, xong.text);
  assert.deepEqual(await phieu(w, id), { tong: GIA_DAI_LY, daThu: GIA_DAI_LY, conLai: 0 });
});

test("L1 điểm 1, lúc xác nhận: khoản nộp của tổ chức đang chờ mà sau đó một người của tổ chức được ghi là đang cầm tiền của đơn ⇒ Kế toán xác nhận bị từ chối, khoản nộp vẫn chờ", async () => {
  const w = await setup();
  await taiKhoanNhanTien(w);
  const id = await donThayMat(w, QL);
  assert.equal((await ghiThay(w, id, GIA_DAI_LY, GIA_LE)).status, 201);
  assert.equal((await thu(w, id, KT, { partyId: `pty-${TV}` })).status, 201); // Kế toán ghi thêm: một thành viên đang cầm 1.050.000 ₫ của đơn
  const xn = await xacNhanNop(w, id, GIA_DAI_LY, "MAKN000013");
  assert.equal(xn.status, 409, xn.text);
  assert.deepEqual(xn.json.error, { code: "nop_vuot_tran", message: "Đơn này không còn công nợ để nộp." });
  assert.equal(w.q("SELECT status_code AS s FROM bil_agent_remittance WHERE order_id = ?", id)[0].s, "PENDING");
  assert.deepEqual(loaiDong(w, id).filter((k) => k === "SETTLEMENT"), [], "không dòng nộp nào được ghi");
});

// Lượt soát 2 (25/12/2026): phần «người phía đối tác đang cầm chưa nộp» phải tính TRỰC TIẾP từ số họ còn giữ của đơn — gồm cả khoản khai đặt cọc và khoản «Công ty thu» tiền mặt
// họ khai (đã rời diện chờ vì nộp một phần). Lấy hiệu hai lượt tính thì bằng 0 với các khoản hàm vốn đã tính ở cả hai lượt, trần hở lại.
for (const hinhThuc of ["CREDIT", "PREPAID"] as const) {
  test(`L1 điểm 1, tiền đặt cọc (${hinhThuc === "CREDIT" ? "Trả sau" : "Thanh toán ngay"}): người lập thay mặt khai khách đặt cọc 1.050.000 ₫ ⇒ tổ chức không nộp trùng được (trần 0, ghi thay bị từ chối); người cầm nộp ⇒ Đã thu đúng 1.050.000 ₫, không thu hai lần`, async () => {
    const w = await setup(hinhThuc === "CREDIT" ? HAN_MUC : 100_000);
    await taiKhoanNhanTien(w);
    const r = await lap(w, QL, { tuCach: ORG, paymentTerm: hinhThuc, declaredDeposit: GIA_LE });
    assert.equal(r.status, 201, r.text);
    const id = r.json.order.id as string;
    assert.equal((await w.call("POST", `/api/orders/${id}/gui-don`, { as: QL, body: {} })).status, 200);
    assert.deepEqual(khoanThu(w, id), [{ vai: "STAFF", nguoiThu: `pty-${QL}`, soTien: GIA_LE }], "khoản khai đặt cọc nằm trên hồ sơ cá nhân của người lập");
    assert.deepEqual(await phieu(w, id), CON_NGUYEN);
    assert.deepEqual(await phanNop(w, id), { tran: 0, ghiThay: false });
    const ghi = await ghiThay(w, id, GIA_DAI_LY, 0);
    assert.equal(ghi.status, 409, ghi.text);
    assert.deepEqual(ghi.json.error, { code: "nop_vuot_tran", message: "Đơn này không còn công nợ để nộp." });
    assert.equal((await nopDangGiu(w, id, QL, GIA_LE)).status, 201);
    assert.deepEqual(await phieu(w, id), DA_VE, "Đã thu 1.050.000 ₫ — không phải 2.047.500 ₫");
  });
}

test("L1 điểm 1, «Công ty thu» tiền mặt do người của tổ chức khai: nộp một phần nhỏ (khoản rời diện chờ) ⇒ trần KHÔNG nhảy lên — người đó còn cầm 1.049.000 ₫ thì tổ chức vẫn không nộp trùng được", async () => {
  const w = await setup();
  await taiKhoanNhanTien(w);
  const id = await donThayMat(w, QL);
  assert.equal((await thu(w, id, QL, "cong_ty")).status, 201);
  assert.deepEqual(await phanNop(w, id), { tran: 0, ghiThay: false }, "khoản còn chờ Kế toán xác nhận: đã trừ ở phần «Công ty thu» chờ");
  assert.equal((await nopDangGiu(w, id, QL, 1_000)).status, 201);
  assert.deepEqual(await phieu(w, id), { tong: GIA_DAI_LY, daThu: 1_000, conLai: GIA_DAI_LY - 1_000 });
  assert.deepEqual(await phanNop(w, id), { tran: 0, ghiThay: false }, "người khai còn cầm 1.049.000 ₫: không trừ trùng, cũng không bỏ sót");
  const ghi = await ghiThay(w, id, GIA_DAI_LY - 1_000, 0);
  assert.equal(ghi.status, 409, ghi.text);
  assert.equal(ghi.json.error.code, "nop_vuot_tran");
  // Người cầm nộp nốt đúng giá đại lý ⇒ Phiếu 0; phần còn lại là hoa hồng treo trên hồ sơ cá nhân (bài ghim bên dưới).
  assert.equal((await nopDangGiu(w, id, QL, GIA_DAI_LY - 1_000)).status, 201);
  assert.deepEqual(await phieu(w, id), { tong: GIA_DAI_LY, daThu: GIA_DAI_LY, conLai: 0 });
});

test("HÀNH VI CÓ TỪ TRƯỚC, KHÔNG VÁ (ghim): người của tổ chức cầm 1.050.000 ₫ mà chỉ nộp đúng giá đại lý 997.500 ₫ ⇒ Phiếu 0, chốt được, nhưng «Hoàn thành» bị chặn vì còn 52.500 ₫ treo trên hồ sơ cá nhân; nộp nốt thì «Hoàn thành» được", async () => {
  // Trên mã gốc 9418fd4 cũng vậy: phía ghi gán khoản «Tôi thu» của người của tổ chức vào hồ sơ CÁ NHÂN, còn hoa hồng ghi cho TỔ CHỨC nên hai số không tự cấn trừ. Đổi là việc của phía ghi (cần quyết định riêng).
  const w = await setup();
  const id = await donThayMat(w, QL);
  assert.equal((await thu(w, id, QL)).status, 201);
  assert.equal((await nopDangGiu(w, id, QL, GIA_DAI_LY)).status, 201);
  assert.deepEqual(await phieu(w, id), { tong: GIA_DAI_LY, daThu: GIA_DAI_LY, conLai: 0 });
  assert.equal((await chot(w, id)).status, 200);
  const ket = await hoanThanh(w, id);
  assert.equal(ket.status, 409, ket.text);
  assert.deepEqual(ket.json.error, { code: "not_completable", message: "Còn người chưa nộp tiền về công ty: Quang Quản Lý còn 52.500 ₫ chưa nộp — ghi nộp tiền / xác nhận công ty đã nhận trước." });
  assert.equal((await nopDangGiu(w, id, QL, GIA_LE - GIA_DAI_LY)).status, 201);
  assert.equal((await hoanThanh(w, id)).status, 200);
  assert.deepEqual(await phieu(w, id), DA_VE);
});

test("L1 ngay thẳng (c), đơn Thanh toán ngay: cửa mở vé của người lập thay mặt không đổi — nộp đủ giá bán lẻ thì vé mở; Phiếu về 0 ngay khi đã nộp đủ giá đại lý", async () => {
  const w = await setup(100_000);
  const id = await donThayMat(w, QL, "PREPAID");
  assert.equal((await thu(w, id, QL)).status, 201);
  const nop = (soTien: number) => w.call("POST", "/api/ledger/settlements", { as: KT, body: { chieu: "nop", partyId: `pty-${QL}`, phanBo: [{ orderId: id, soTien }] } });
  assert.equal((await nop(GIA_DAI_LY)).status, 201);
  assert.deepEqual(await phieu(w, id), { tong: GIA_DAI_LY, daThu: GIA_DAI_LY, conLai: 0 });
  // Người của tổ chức không có phiếu nộp tiền theo chính mình (ADR-0182 Đ2 mục 11) nên cửa vé giữ luật cũ: tiền về Công ty đủ giá bán lẻ mới mở — như trước bản vá.
  assert.deepEqual(await cuaVe(w, id), { daThu: GIA_DAI_LY, phaiThu: GIA_LE, choNop: GIA_LE - GIA_DAI_LY, choXacNhan: 0 });
  assert.equal((await nop(GIA_LE - GIA_DAI_LY)).status, 201);
  assert.deepEqual(await cuaVe(w, id), { daThu: GIA_LE, phaiThu: GIA_LE, choNop: 0, choXacNhan: 0 });
  assert.deepEqual(await phieu(w, id), DA_VE);
});

// ---------------------------------------------------------------------------------------------------------------------------------------------------
// Tiêu chí 5: Kế toán ghi thay khoản thu, chọn một người của tổ chức làm người thu; người cầm tiền là người phía đối tác nhưng không phải người lập đơn.
// (Người của tổ chức KHÔNG tự ghi được trên đơn người khác lập — 403 — nên ca này chỉ Kế toán tạo ra được.)
// ---------------------------------------------------------------------------------------------------------------------------------------------------
test("L1: người của tổ chức không tự ghi tiền được trên đơn người khác lập (người quản lý trên đơn thành viên lập, trên đơn văn phòng lập cho tổ chức; thành viên trên đơn người quản lý lập)", async () => {
  const w = await setup(9_000_000); // đủ hạn mức cho ba đơn của bài này
  const cuaTv = await donThayMat(w, TV);
  assert.equal((await thu(w, cuaTv, QL)).status, 403);
  const cuaQl = await donThayMat(w, QL);
  assert.equal((await thu(w, cuaQl, TV)).status, 403);
  const cuaVp = await donThuong(w, SALES, { bookerPartyId: ORG, paymentTerm: "CREDIT" });
  assert.equal((await thu(w, cuaVp, QL)).status, 403);
  assert.equal((await thu(w, cuaVp, TV)).status, 403);
});

test("L1: Kế toán ghi thay khoản thu, người thu là NGƯỜI LẬP đơn thay mặt tổ chức ⇒ tiền vẫn ở tay người phía đối tác: Phiếu còn 997.500 ₫", async () => {
  const w = await setup();
  const id = await donThayMat(w, QL);
  assert.equal((await thu(w, id, KT, { partyId: `pty-${QL}` })).status, 201);
  assert.deepEqual(khoanThu(w, id), [{ vai: "STAFF", nguoiThu: `pty-${QL}`, soTien: GIA_LE }]);
  assert.deepEqual(await phieu(w, id), CON_NGUYEN);
  assert.deepEqual(await hanMucCua(w, ORG), NO_NGUYEN);
});

test("L1: Kế toán ghi thay khoản thu, người thu là một THÀNH VIÊN của tổ chức bên đặt (không phải người lập đơn) ⇒ Phiếu còn 997.500 ₫; đơn Thanh toán ngay thì vé vẫn khoá", async () => {
  const w = await setup();
  const id = await donThayMat(w, QL);
  assert.equal((await thu(w, id, KT, { partyId: `pty-${TV}` })).status, 201);
  assert.deepEqual(await phieu(w, id), CON_NGUYEN);
  assert.deepEqual(await hanMucCua(w, ORG), NO_NGUYEN);

  const w2 = await setup(100_000);
  const id2 = await donThayMat(w2, QL, "PREPAID");
  assert.equal((await thu(w2, id2, KT, { partyId: `pty-${TV}` })).status, 201);
  assert.deepEqual(await cuaVe(w2, id2), { daThu: 0, phaiThu: GIA_LE, choNop: GIA_LE, choXacNhan: 0 });
  assert.deepEqual(await phieu(w2, id2), CON_NGUYEN);
});

test("L1: đơn văn phòng lập cho tổ chức — Kế toán ghi người thu là người quản lý của tổ chức ⇒ Phiếu còn 997.500 ₫", async () => {
  const w = await setup();
  const id = await donThuong(w, SALES, { bookerPartyId: ORG, paymentTerm: "CREDIT" });
  assert.equal((await thu(w, id, KT, { partyId: `pty-${QL}` })).status, 201);
  assert.deepEqual(await phieu(w, id), CON_NGUYEN);
  assert.deepEqual(await hanMucCua(w, ORG), NO_NGUYEN);
});

// ---------------------------------------------------------------------------------------------------------------------------------------------------
// Tính bền: «người phía đối tác» đọc từ dữ liệu của đơn (đơn lập thay mặt tổ chức, người lập) và liên kết của hồ sơ còn hiệu lực vào ngày ghi khoản thu —
// không phụ thuộc quyền Đối tác hiện tại, không phụ thuộc người đó còn ở tổ chức hay không.
// ---------------------------------------------------------------------------------------------------------------------------------------------------
test("L1 bền: gỡ quyền Đối tác của người đã tự ghi «Tôi thu» ⇒ Phiếu vẫn còn 997.500 ₫, «Đang nợ» không đổi", async () => {
  const w = await setup();
  const id = await donThayMat(w, QL);
  assert.equal((await thu(w, id, QL)).status, 201);
  w.sqlite.prepare("UPDATE stf_permission SET valid_to_at = ?, updated_at = ? WHERE staff_id = ? AND permission_type_code = 'PARTNER'").run(new Date().toISOString(), new Date().toISOString(), QL);
  assert.equal(w.q("SELECT count(*) AS n FROM v_stf_quyen_mo WHERE staff_id = ?", QL)[0].n, 0, "chống bài rỗng: quyền đã gỡ thật");
  assert.deepEqual(await phieu(w, id), CON_NGUYEN);
  assert.deepEqual(await hanMucCua(w, ORG), NO_NGUYEN);
});

test("L1 bền: thành viên rời tổ chức sau khi tự ghi «Tôi thu», hoặc sau khi Kế toán ghi họ là người thu ⇒ Phiếu vẫn còn 997.500 ₫", async () => {
  const w = await setup(9_000_000); // đủ hạn mức cho hai đơn
  const cuaTv = await donThayMat(w, TV);
  assert.equal((await thu(w, cuaTv, TV)).status, 201);
  const cuaQl = await donThayMat(w, QL);
  assert.equal((await thu(w, cuaQl, KT, { partyId: `pty-${TV}` })).status, 201);
  w.sqlite.prepare("UPDATE pty_party_relationship SET valid_to_date = ?, updated_at = ? WHERE id = ?").run(homNay(), new Date().toISOString(), `lk-${TV}`);
  assert.equal(w.q("SELECT count(*) AS n FROM v_pty_org_link WHERE person_party_id = ?", `pty-${TV}`)[0].n, 0, "chống bài rỗng: liên kết đã đóng thật");
  assert.deepEqual(await phieu(w, cuaTv), CON_NGUYEN, "đơn chính họ lập thay mặt");
  assert.deepEqual(await phieu(w, cuaQl), CON_NGUYEN, "đơn người khác lập, Kế toán ghi họ là người thu");
});

test("L1 bền (vế đơn, độc lập với liên kết): dòng liên kết của người lập không còn trong cơ sở dữ liệu ⇒ đơn lập thay mặt vẫn nhận ra người lập là phía đối tác, Phiếu vẫn còn 997.500 ₫", async () => {
  // Mã hiện không có đường nào xoá dòng liên kết (chỉ đóng bằng ngày), nhưng cơ sở dữ liệu không chặn DELETE trên bảng này: vế đọc tư cách của ĐƠN phải tự đứng được.
  const w = await setup();
  const id = await donThayMat(w, TV);
  assert.equal((await thu(w, id, TV)).status, 201);
  w.sqlite.prepare("DELETE FROM pty_party_relationship WHERE id = ?").run(`lk-${TV}`);
  assert.equal(w.q("SELECT count(*) AS n FROM pty_party_relationship WHERE from_party_id = ?", `pty-${TV}`)[0].n, 0, "chống bài rỗng: dòng liên kết đã mất thật");
  assert.deepEqual(await phieu(w, id), CON_NGUYEN);
  assert.deepEqual(await hanMucCua(w, ORG), NO_NGUYEN);
});

// ---------------------------------------------------------------------------------------------------------------------------------------------------
// Vế (b) xét theo NGÀY GHI khoản thu (giờ Việt Nam; cột `created_at` của khoản thu), không xét «từng gắn» và không xét «đang gắn hôm nay»:
// người vô can không bị bắt, số đã có không đổi ngược về trước, và người rời tổ chức sau khi thu thì tiền họ cầm vẫn chưa về.
// ---------------------------------------------------------------------------------------------------------------------------------------------------
test("L1 vế (b), vô can 1: hướng dẫn viên TỪNG là thành viên của tổ chức, liên kết đã đóng trước ngày thu ⇒ tiền mặt họ thu vẫn tính là đã về như mọi nhân viên Tour Đảo", async () => {
  const w = await setup();
  lienKet(w, "lk-cu-hdv", HDV, "MEMBER_OF", ngay(-60), ngay(-1)); // đóng từ hôm qua
  const id = await donThayMat(w, QL);
  ganHdv(w, id);
  assert.equal((await thu(w, id, HDV)).status, 201);
  assert.deepEqual(await phieu(w, id), DA_VE);
  assert.deepEqual(await hanMucCua(w, ORG), HET_NO);

  const w2 = await setup(100_000);
  lienKet(w2, "lk-cu-hdv", HDV, "MEMBER_OF", ngay(-60), ngay(-1));
  const id2 = await donThayMat(w2, QL, "PREPAID");
  ganHdv(w2, id2);
  assert.equal((await thu(w2, id2, HDV)).status, 201);
  assert.deepEqual(await cuaVe(w2, id2), { daThu: GIA_LE, phaiThu: GIA_LE, choNop: 0, choXacNhan: 0 }, "vé mở như trước");
});

test("L1 vế (b), vô can 2: Bán hàng thu trước, về sau mới được gắn làm thành viên của tổ chức ⇒ số đã có KHÔNG đổi ngược về trước", async () => {
  const w = await setup();
  const id = await donThuong(w, SALES, { bookerPartyId: ORG, paymentTerm: "CREDIT" });
  assert.equal((await thu(w, id, SALES)).status, 201);
  assert.deepEqual(await phieu(w, id), DA_VE);
  lienKet(w, "lk-sau-sales", SALES, "MEMBER_OF", ngay(1), null); // liên kết chỉ có hiệu lực từ ngày mai — sau ngày ghi khoản thu
  assert.equal(w.q("SELECT count(*) AS n FROM v_pty_org_link WHERE person_party_id = ?", `pty-${SALES}`)[0].n, 1, "chống bài rỗng: liên kết đã có thật");
  assert.deepEqual(await phieu(w, id), DA_VE, "khoản ghi trước ngày gắn không bị tính lại");
  assert.deepEqual(await hanMucCua(w, ORG), HET_NO);
});

test("L1 vế (b), ranh giới ngày: liên kết đóng đúng NGÀY ghi khoản thu vẫn tính là có hiệu lực (hai đầu đều tính) — thành viên thu rồi rời tổ chức trong ngày thì tiền vẫn chưa về", async () => {
  const w = await setup();
  const id = await donThayMat(w, QL);
  w.sqlite.prepare("UPDATE pty_party_relationship SET valid_to_date = ?, updated_at = ? WHERE id = ?").run(homNay(), new Date().toISOString(), `lk-${TV}`);
  assert.equal((await thu(w, id, KT, { partyId: `pty-${TV}` })).status, 201);
  assert.deepEqual(await phieu(w, id), CON_NGUYEN);
});

test("L1 vế (b), múi giờ: ngày ghi khoản thu tính theo giờ Việt Nam — khoản ghi lúc 03:00 sáng giờ Việt Nam (còn là «hôm qua» theo UTC) thuộc ngày mới, liên kết đóng hôm qua không còn hiệu lực", async () => {
  const d = new Date();
  const moc = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1, 20, 0, 0); // 20:00 UTC = 03:00 sáng hôm sau theo giờ Việt Nam
  mock.timers.enable({ apis: ["Date"], now: moc });
  try {
    const homQuaVn = ngay(-1);
    assert.equal(homQuaVn, new Date(moc).toISOString().slice(0, 10), "chống bài rỗng: lúc này ngày UTC chính là «hôm qua» theo giờ Việt Nam");
    const w = await setup();
    lienKet(w, "lk-cu-hdv", HDV, "MEMBER_OF", ngay(-60), homQuaVn);
    const id = await donThayMat(w, QL);
    ganHdv(w, id);
    assert.equal((await thu(w, id, HDV)).status, 201);
    assert.deepEqual(await phieu(w, id), DA_VE);
  } finally {
    mock.timers.reset();
  }
});

// Lượt soát 2 (25/12/2026): Kế toán «Sửa khoản thu đã ghi» và lệnh «chuyển tiền sang đơn mới» sinh khoản thu MỚI mang mốc ghi của lúc sửa / lúc chuyển cho cùng một món tiền.
// Xét liên kết theo ngày của khoản mới thì nợ tự mất (người thu đã rời tổ chức trước ngày sửa), hoặc số đã có đổi ngược (người thu được gắn vào tổ chức trước ngày sửa).
// Nay xét theo ngày ghi của khoản GỐC trong chuỗi (`mocGhiGoc`, src/modules/billing/rules.ts).
test("L1 vế (b), Kế toán «Sửa khoản thu đã ghi» sau khi người thu đã rời tổ chức ⇒ số GIỮ NGUYÊN 997.500 ₫ — xét theo ngày ghi của khoản gốc, không theo ngày sửa (cả người lập đơn thay mặt lẫn thành viên không phải người lập)", async () => {
  mock.timers.enable({ apis: ["Date"], now: Date.now() });
  try {
    const w = await setup(9_000_000);
    const cuaQl = await donThayMat(w, QL);
    assert.equal((await thu(w, cuaQl, QL)).status, 201); // người lập thay mặt tự ghi
    const cuaQl2 = await donThayMat(w, QL);
    assert.equal((await thu(w, cuaQl2, KT, { partyId: `pty-${TV}` })).status, 201); // Kế toán ghi một thành viên (không phải người lập) làm người thu
    assert.deepEqual(await phieu(w, cuaQl), CON_NGUYEN);
    assert.deepEqual(await phieu(w, cuaQl2), CON_NGUYEN);
    // Hai người rời tổ chức hôm nay; ba ngày sau Kế toán sửa cả hai khoản (giữ nguyên người thu, số tiền), rồi ba ngày sau nữa sửa lần hai (chuỗi hai mắt).
    for (const n of [QL, TV]) w.sqlite.prepare("UPDATE pty_party_relationship SET valid_to_date = ?, replaced_by_id = 'x', updated_at = ? WHERE id = ?").run(homNay(), new Date().toISOString(), `lk-${n}`);
    assert.deepEqual(await phieu(w, cuaQl2), CON_NGUYEN, "rời tổ chức sau khi thu: khoản đã ghi vẫn chưa về");
    for (const lan of [1, 2]) {
      mock.timers.tick(3 * 86400e3);
      for (const [don, nguoi] of [[cuaQl, QL], [cuaQl2, TV]] as const) {
        const cu = String(w.q("SELECT r.id FROM bil_payment_receipt r WHERE r.order_id = ? AND r.reverses_id IS NULL AND NOT EXISTS (SELECT 1 FROM bil_payment_receipt d WHERE d.reverses_id = r.id)", don)[0].id);
        const r = await w.call("POST", "/api/ledger/receipt-replacements", { as: KT, body: { orderId: don, cu: [cu], moi: [{ soTien: GIA_LE, hinhThuc: "CASH", nguoiThu: { partyId: `pty-${nguoi}` } }], lyDo: `Ghi lại khoản thu cho đúng (lần ${lan})` } });
        assert.ok(r.status === 200 || r.status === 201, r.text);
      }
      assert.deepEqual(await phieu(w, cuaQl), CON_NGUYEN, `lần sửa ${lan}: người lập đơn thay mặt`);
      assert.deepEqual(await phieu(w, cuaQl2), CON_NGUYEN, `lần sửa ${lan}: thành viên đã rời trước ngày sửa — tiền vẫn ở tay họ, nợ không tự mất`);
    }
  } finally {
    mock.timers.reset();
  }
});

test("L1 vế (b), vô can qua đường sửa: Bán hàng thu trước, được gắn làm thành viên sau, rồi Kế toán «Sửa khoản thu đã ghi» sau ngày gắn ⇒ số đã có KHÔNG đổi ngược", async () => {
  mock.timers.enable({ apis: ["Date"], now: Date.now() });
  try {
    const w = await setup();
    const id = await donThuong(w, SALES, { bookerPartyId: ORG, paymentTerm: "CREDIT" });
    assert.equal((await thu(w, id, SALES)).status, 201);
    assert.deepEqual(await phieu(w, id), DA_VE);
    lienKet(w, "lk-sau-sales", SALES, "MEMBER_OF", ngay(1), null);
    mock.timers.tick(3 * 86400e3);
    const cu = String(w.q("SELECT id FROM bil_payment_receipt WHERE order_id = ? AND reverses_id IS NULL", id)[0].id);
    const r = await w.call("POST", "/api/ledger/receipt-replacements", { as: KT, body: { orderId: id, cu: [cu], moi: [{ soTien: GIA_LE, hinhThuc: "CASH", nguoiThu: { partyId: `pty-${SALES}` } }], lyDo: "Ghi lại khoản thu cho đúng người thu" } });
    assert.ok(r.status === 200 || r.status === 201, r.text);
    assert.deepEqual(await phieu(w, id), DA_VE, "khoản gốc ghi trước ngày gắn: sửa về sau không làm nó thành tiền phía đối tác");
  } finally {
    mock.timers.reset();
  }
});

test("L1 vế (b), chuyển tiền từ đơn huỷ sang đơn mới sau khi người cầm đã rời tổ chức ⇒ ở đơn nhận tiền vẫn CHƯA về — xét theo ngày ghi của khoản gốc ở đơn huỷ, không theo ngày chuyển", async () => {
  mock.timers.enable({ apis: ["Date"], now: Date.now() });
  try {
    const w = await setup(9_000_000);
    const a = await donThayMat(w, QL);
    assert.equal((await thu(w, a, KT, { partyId: `pty-${TV}` }, "CASH", 300_000)).status, 201); // thành viên (không phải người lập) cầm 300.000 ₫ của đơn A
    assert.deepEqual(await phieu(w, a), CON_NGUYEN);
    assert.equal((await w.call("POST", `/api/orders/${a}/status`, { as: SUP, body: { status: "cancelled", lyDo: "THOI_TIET" } })).status, 200);
    const b = await donThayMat(w, QL);
    const maB = String(w.q("SELECT order_code AS m FROM orders WHERE id = ?", b)[0].m);
    w.sqlite.prepare("UPDATE pty_party_relationship SET valid_to_date = ?, updated_at = ? WHERE id = ?").run(homNay(), new Date().toISOString(), `lk-${TV}`); // rời tổ chức hôm nay
    mock.timers.tick(3 * 86400e3);
    const d = await w.call("POST", `/api/orders/${a}/coc/duyet`, { as: SUP, body: { loai: "chuyen", soTien: 300_000, lyDo: "Dời lịch do thời tiết", donNhan: maB } });
    assert.equal(d.status, 201, d.text);
    const c = await w.call("POST", `/api/orders/${a}/coc/chuyen`, { as: KT, body: { duyetId: d.json.duyetId, soTien: 300_000, nguoiGiu: { partyId: `pty-${TV}` } } });
    assert.equal(c.status, 201, c.text);
    assert.deepEqual(khoanThu(w, b), [{ vai: "STAFF", nguoiThu: `pty-${TV}`, soTien: 300_000 }]);
    assert.deepEqual(await phieu(w, b), CON_NGUYEN, "300.000 ₫ vẫn ở tay người đã rời tổ chức: Đã thu 0");
  } finally {
    mock.timers.reset();
  }
});

// Lượt soát 3 (25/12/2026): (1) khoản gốc của lệnh chuyển phải tìm theo NGƯỜI CẦM (bên nợ của dòng giữ hộ gắn với khoản), không theo người thu ghi trên khoản — «Công ty thu»
// tiền mặt ghi người thu là Công ty trong khi tiền nằm ở tay người khai; (2) chuỗi chuyển dài bao nhiêu mắt cũng phải lần tới gốc.
const chuyenSangDonMoi = async (w: W, tu: string, sang: string, soTien: number, nguoiGiu: string) => {
  const ma = String(w.q("SELECT order_code AS m FROM orders WHERE id = ?", sang)[0].m);
  const d = await w.call("POST", `/api/orders/${tu}/coc/duyet`, { as: SUP, body: { loai: "chuyen", soTien, lyDo: "Dời lịch do thời tiết", donNhan: ma } });
  assert.equal(d.status, 201, d.text);
  const c = await w.call("POST", `/api/orders/${tu}/coc/chuyen`, { as: KT, body: { duyetId: d.json.duyetId, soTien, nguoiGiu: { partyId: `pty-${nguoiGiu}` } } });
  assert.equal(c.status, 201, c.text);
};
const huyDon = async (w: W, id: string) => assert.equal((await w.call("POST", `/api/orders/${id}/status`, { as: SUP, body: { status: "cancelled", lyDo: "THOI_TIET" } })).status, 200);
const roiToChuc = (w: W, nguoi: string) => w.sqlite.prepare("UPDATE pty_party_relationship SET valid_to_date = ?, updated_at = ? WHERE id = ?").run(homNay(), new Date().toISOString(), `lk-${nguoi}`);

for (const roi of [true, false]) {
  test(`L1 vế (b), chuyển tiền mà khoản gốc là «Công ty thu» tiền mặt do thành viên khai (người thu ghi là Công ty, người cầm là thành viên)${roi ? ", thành viên đã rời tổ chức trước ngày chuyển" : " — đối chứng: không rời tổ chức"} ⇒ ở đơn nhận tiền vẫn CHƯA về`, async () => {
    mock.timers.enable({ apis: ["Date"], now: Date.now() });
    try {
      const w = await setup(9_000_000);
      const a = await donThayMat(w, TV);
      assert.equal((await thu(w, a, TV, "cong_ty", "CASH", 300_000)).status, 201);
      assert.deepEqual(khoanThu(w, a).map((k: { vai: string }) => k.vai), ["COMPANY"], "người thu ghi trên khoản là Công ty");
      assert.equal((await nopDangGiu(w, a, TV, 1_000)).status, 201);
      await huyDon(w, a);
      const b = await donThayMat(w, QL);
      if (roi) roiToChuc(w, TV);
      mock.timers.tick(3 * 86400e3);
      await chuyenSangDonMoi(w, a, b, 299_000, TV);
      assert.deepEqual(khoanThu(w, b), [{ vai: "STAFF", nguoiThu: `pty-${TV}`, soTien: 299_000 }]);
      assert.deepEqual(await phieu(w, b), CON_NGUYEN, "299.000 ₫ vẫn ở tay thành viên: Đã thu 0");
    } finally {
      mock.timers.reset();
    }
  });
}

test("L1 vế (b), chuỗi chuyển DÀI (bảy lần chuyển liên tiếp qua tám đơn) sau khi người cầm đã rời tổ chức ⇒ ở đơn cuối tiền vẫn CHƯA về — lần tới khoản gốc dù chuỗi dài bao nhiêu mắt", async () => {
  mock.timers.enable({ apis: ["Date"], now: Date.now() });
  try {
    const w = await setup(9_000_000);
    let don = await donThayMat(w, QL);
    assert.equal((await thu(w, don, KT, { partyId: `pty-${TV}` }, "CASH", 300_000)).status, 201);
    roiToChuc(w, TV);
    mock.timers.tick(3 * 86400e3);
    for (let mat = 1; mat <= 7; mat++) {
      await huyDon(w, don);
      const moi = await donThayMat(w, QL);
      await chuyenSangDonMoi(w, don, moi, 300_000, TV);
      assert.deepEqual(await phieu(w, moi), CON_NGUYEN, `sau ${mat} lần chuyển: 300.000 ₫ vẫn ở tay người đã rời tổ chức`);
      don = moi;
    }
  } finally {
    mock.timers.reset();
  }
});

// ---------------------------------------------------------------------------------------------------------------------------------------------------
// Tiêu chí 3: ba nhóm KHÔNG đổi một số nào. Các bài dưới đây xanh ở mã trước bản vá (9418fd4d) và xanh sau bản vá — cùng đáp án.
// ---------------------------------------------------------------------------------------------------------------------------------------------------
test("KHÔNG ĐỔI (nhóm 1): đối tác cá nhân tự lập đơn, tự ghi «Tôi thu» ⇒ khoản vai bên đặt; Phiếu còn 997.500 ₫, vẫn vượt hạn mức, bước chốt bị từ chối, vé khoá", async () => {
  const w = await setup();
  const ben = `pty-${CN}`;
  const id = await donThuong(w, CN, { paymentTerm: "CREDIT" });
  assert.equal((await thu(w, id, CN)).status, 201);
  assert.deepEqual(khoanThu(w, id), [{ vai: "BOOKER", nguoiThu: ben, soTien: GIA_LE }]);
  assert.deepEqual(await phieu(w, id), CON_NGUYEN);
  assert.deepEqual(await hanMucCua(w, ben), NO_NGUYEN);
  const lan2 = await lap(w, CN, { paymentTerm: "CREDIT" });
  assert.equal(lan2.status, 409, lan2.text);
  assert.equal(lan2.json.error.code, "vuot_han_muc");
  const g = await chot(w, id);
  assert.equal(g.status, 409, g.text);
  assert.deepEqual(g.json.error, { code: "not_deliverable", message: CAU_CON_NO });

  const w2 = await setup(100_000);
  const id2 = await donThuong(w2, CN, { paymentTerm: "PREPAID" });
  assert.equal((await thu(w2, id2, CN)).status, 201);
  assert.deepEqual(await cuaVe(w2, id2), { daThu: 0, phaiThu: GIA_LE, choNop: GIA_LE, choXacNhan: 0 });
  assert.deepEqual(await phieu(w2, id2), CON_NGUYEN);
});

test("KHÔNG ĐỔI (nhóm 2): nhân viên Tour Đảo không giữ quyền Đối tác ghi «Tôi thu» tiền mặt trên đơn đối tác ⇒ vẫn tính là đã về (ADR-0182 Đ1 mục 6 c)", async () => {
  // Hướng dẫn viên phụ trách, trên đơn người quản lý lập thay mặt tổ chức và trên đơn đối tác cá nhân tự lập.
  for (const [ten, nguoiLap, them, ben] of [["đơn thay mặt tổ chức", QL, { tuCach: ORG }, ORG], ["đơn đối tác cá nhân", CN, {}, `pty-${CN}`]] as const) {
    const w = await setup();
    const id = await donThuong(w, nguoiLap, { ...them, paymentTerm: "CREDIT" });
    ganHdv(w, id);
    assert.equal((await thu(w, id, HDV)).status, 201, ten);
    assert.deepEqual(khoanThu(w, id), [{ vai: "STAFF", nguoiThu: `pty-${HDV}`, soTien: GIA_LE }], ten);
    assert.deepEqual(await phieu(w, id), DA_VE, ten);
    assert.deepEqual(await hanMucCua(w, ben), HET_NO, ten);

    const w2 = await setup(100_000);
    const id2 = await donThuong(w2, nguoiLap, { ...them, paymentTerm: "PREPAID" });
    ganHdv(w2, id2);
    assert.equal((await thu(w2, id2, HDV)).status, 201, ten);
    assert.deepEqual(await cuaVe(w2, id2), { daThu: GIA_LE, phaiThu: GIA_LE, choNop: 0, choXacNhan: 0 }, `${ten}: vé mở`);
    assert.deepEqual(await phieu(w2, id2), DA_VE, ten);
  }
  // Bán hàng lập đơn cho tổ chức / cho đối tác cá nhân rồi tự ghi «Tôi thu».
  for (const ben of [ORG, `pty-${CN}`]) {
    const w = await setup();
    const id = await donThuong(w, SALES, { bookerPartyId: ben, paymentTerm: "CREDIT" });
    assert.equal((await thu(w, id, SALES)).status, 201);
    assert.deepEqual(khoanThu(w, id), [{ vai: "STAFF", nguoiThu: `pty-${SALES}`, soTien: GIA_LE }]);
    assert.deepEqual(await phieu(w, id), DA_VE);
    assert.deepEqual(await hanMucCua(w, ben), HET_NO);

    const w2 = await setup(100_000);
    const id2 = await donThuong(w2, SALES, { bookerPartyId: ben, paymentTerm: "PREPAID" });
    assert.equal((await thu(w2, id2, SALES)).status, 201);
    assert.deepEqual(await cuaVe(w2, id2), { daThu: GIA_LE, phaiThu: GIA_LE, choNop: 0, choXacNhan: 0 });
    assert.deepEqual(await phieu(w2, id2), DA_VE);
  }
});

test("KHÔNG ĐỔI (nhóm 3): khoản «Công ty thu» — Kế toán ghi thì về ngay; người phía đối tác khai tiền mặt thì chờ Kế toán xác nhận như cũ", async () => {
  const w = await setup();
  const id = await donThayMat(w, QL);
  assert.equal((await thu(w, id, KT, "cong_ty")).status, 201);
  assert.deepEqual(await phieu(w, id), DA_VE);
  assert.deepEqual(await hanMucCua(w, ORG), HET_NO);

  for (const [nguoi, ben, lapDon] of [[QL, ORG, (x: W, h: "CREDIT" | "PREPAID") => donThayMat(x, QL, h)], [CN, `pty-${CN}`, (x: W, h: "CREDIT" | "PREPAID") => donThuong(x, CN, { paymentTerm: h })]] as const) {
    const w1 = await setup();
    const a = await lapDon(w1, "CREDIT");
    assert.equal((await thu(w1, a, nguoi, "cong_ty")).status, 201);
    assert.deepEqual(khoanThu(w1, a).map((k: { vai: string }) => k.vai), ["COMPANY"]);
    assert.deepEqual(await phieu(w1, a), CON_NGUYEN);
    assert.deepEqual(await hanMucCua(w1, ben), NO_NGUYEN);
    const w2 = await setup(100_000);
    const b = await lapDon(w2, "PREPAID");
    assert.equal((await thu(w2, b, nguoi, "cong_ty")).status, 201);
    assert.deepEqual(await cuaVe(w2, b), { daThu: 0, phaiThu: GIA_LE, choNop: 0, choXacNhan: GIA_LE });
  }
});

// ---------------------------------------------------------------------------------------------------------------------------------------------------
// Tiêu chí 6: lệnh CHỈ ĐỌC `scripts/bang-don-dinh-l1.mjs` — liệt kê đơn đang có khoản vai STAFF do người phía đối tác cầm, số nợ trước và sau bản vá.
// ---------------------------------------------------------------------------------------------------------------------------------------------------
test("lệnh chỉ đọc bang-don-dinh-l1: liệt kê đúng đơn dính, số nợ trước (công thức cũ) và sau bản vá; không phát câu ghi nào; không tên người, không số điện thoại", async () => {
  const BANG = await import("../scripts/bang-don-dinh-l1.mjs");
  const w = await setup(9_000_000); // đủ hạn mức cho ba đơn
  const dinh = await donThayMat(w, QL); // người quản lý tự ghi «Tôi thu» — DÍNH
  assert.equal((await thu(w, dinh, QL)).status, 201);
  const hdv = await donThayMat(w, QL); // hướng dẫn viên thu tiền mặt — KHÔNG dính
  ganHdv(w, hdv);
  assert.equal((await thu(w, hdv, HDV)).status, 201);
  const caNhan = await donThuong(w, CN, { paymentTerm: "CREDIT" }); // đối tác cá nhân tự ghi — KHÔNG dính (vai bên đặt, số không đổi)
  assert.equal((await thu(w, caNhan, CN)).status, 201);
  const cau: string[] = [];
  const db = BANG.dbChiDoc((sql: string) => (cau.push(sql), w.sqlite.prepare(sql).all()));
  const { congNoNhieuDon } = await BANG.napCongNo();
  const b = await BANG.tinhBang(db, congNoNhieuDon);
  const ma = (id: string) => String(w.q("SELECT order_code AS m FROM orders WHERE id = ?", id)[0].m);
  assert.equal(b.dangMo, 3);
  assert.deepEqual(b.dinh, [{ ma: ma(dinh), toChuc: "Khách sạn Sunrise", tien: GIA_LE, noTruoc: GIA_DAI_LY - GIA_LE, noSau: GIA_DAI_LY, coPhieu: true }]);
  assert.ok(cau.length > 0 && cau.every((c) => BANG.laCauDoc(c)), "mọi câu phát ra là SELECT / WITH");
  const chu = BANG.inBang(b);
  assert.match(chu, new RegExp(`${ma(dinh)} \\| Khách sạn Sunrise \\| 1\\.050\\.000 ₫ \\| −52\\.500 ₫ \\| 997\\.500 ₫ \\| Phiếu công nợ`));
  for (const cam of ["Quang Quản Lý", "Khách Thử", "0912345678", "0900000021"]) assert.ok(!chu.includes(cam), `bảng không được chứa «${cam}»`);
  const soCau = cau.length;
  await assert.rejects(() => db.prepare("UPDATE orders SET total = 0").all(), /chỉ đọc từ chối/);
  await assert.rejects(() => db.batch([]), /không chạy lô ghi/);
  assert.equal(cau.length, soCau, "câu ghi không tới được nơi chạy");
});

test("lệnh chỉ đọc bang-don-dinh-l1 (điểm 3): đơn KHÔNG có Phiếu công nợ (không còn là đơn đại lý) mà người lập thay mặt đang cầm tiền cũng đổi số nợ ⇒ được liệt kê, ghi rõ số theo giá bán lẻ", async () => {
  const BANG = await import("../scripts/bang-don-dinh-l1.mjs");
  const w = await setup();
  const id = await donThayMat(w, QL);
  assert.equal((await thu(w, id, QL)).status, 201);
  // Dựng bằng SQL trạng thái «đơn không phải đơn đại lý»: dấu chụp bên đặt là đối tác = 0 và người lập không còn là Đối tác thuần (đường thật: người lập là tài khoản lai, bên đặt
  // không mang vai được hưởng lúc xác nhận). Nhánh này của `congNoNhieuDon` tính nợ theo phải thu bán lẻ (`noMotDon`) và cũng nhận vị từ phía đối tác.
  w.sqlite.prepare("UPDATE orders SET booker_partner_snapshot = 0 WHERE id = ?").run(id);
  w.sqlite.prepare("UPDATE stf_permission SET valid_to_at = ?, updated_at = ? WHERE staff_id = ? AND permission_type_code = 'PARTNER'").run(new Date().toISOString(), new Date().toISOString(), QL);
  assert.equal((await w.call("GET", `/api/orders/${id}/cong-no-dai-ly`, { as: SUP })).json.phieu ?? null, null, "chống bài rỗng: đơn không còn Phiếu công nợ");
  const db = BANG.dbChiDoc((sql: string) => w.sqlite.prepare(sql).all());
  const { congNoNhieuDon } = await BANG.napCongNo();
  const b = await BANG.tinhBang(db, congNoNhieuDon);
  const ma = String(w.q("SELECT order_code AS m FROM orders WHERE id = ?", id)[0].m);
  assert.deepEqual(b.dinh, [{ ma, toChuc: "Khách sạn Sunrise", tien: GIA_LE, noTruoc: 0, noSau: GIA_LE, coPhieu: false }]);
  assert.match(BANG.inBang(b), new RegExp(`${ma} \\| Khách sạn Sunrise \\| 1\\.050\\.000 ₫ \\| 0 ₫ \\| 1\\.050\\.000 ₫ \\| không có Phiếu`));
});
