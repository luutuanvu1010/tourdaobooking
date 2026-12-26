// Mục «Công nợ với Tour Đảo» ở trang «Của tôi» của đối tác — route `GET /api/cong-no/cua-toi` qua ỨNG DỤNG THẬT (khung thử xac-nhan-khung, SQLite tạm đủ migration). Kế hoạch
// docs/superpowers/plans/2026-12-24-doi-tac-xem-tong-phai-tra-ke-hoach.md việc W2; số tiền lấy đúng từng đồng từ mục 3 của đặc tả docs/superpowers/specs/2026-12-24-doi-tac-xem-tong-phai-tra.md.
// Đơn của ví dụ (mỗi đơn 1 người lớn): ZX1 1.050.000 hoa hồng 5 % ⇒ 997.500; ZX2 1.000.000 hoa hồng 10 % ⇒ 900.000, thêm phí đưa đón 50.000 do bên đặt trả ⇒ 950.000; ZX3 400.000
// hoa hồng 100.000 / khách ⇒ 300.000; ZY1 2.000.000 hoa hồng 200.000 / khách ⇒ 1.800.000; ZY2 1.800.000 − 100.000 ⇒ 1.700.000; ZY3 1.600.000 − 100.000 ⇒ 1.500.000.
// Tên người, tên tổ chức, SĐT là GIẢ.
import { test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { seedStaff } from "../../../tests/audit/harness.mjs";
import { A as BAN_HANG, ACC, ADM, H, INTERN, LAI, PARTNER, SUP, inDays, leg, setup, svc } from "../../../tests/audit/xac-nhan-khung.mjs";
import { khaiKhachDaTra } from "../../shared/cong-no-dai-ly.ts"; // ADR-0286: nộp một phần thì không khai «khách đã trả»
import { datQuaHan } from "../../../tests/audit/tra-sau-moc.mjs";

const DUONG = "/api/cong-no/cua-toi";
const DT_B = "88888888-8888-4888-8888-88888888880b"; // đối tác cá nhân B
const DT_F = "88888888-8888-4888-8888-88888888880f"; // đối tác cá nhân chưa có đơn nào
const QL_C = "88888888-8888-4888-8888-8888888888c1"; // chị C — người quản lý của Công ty lữ hành X
const TV_D = "88888888-8888-4888-8888-8888888888d1"; // anh D — thành viên của X
const TV_E = "88888888-8888-4888-8888-8888888888e1"; // thành viên khác của X
const QT_LAI = "55555555-5555-4555-8555-55555555550a"; // tài khoản lai Quản trị + Đối tác (chỉ còn trong dữ liệu cũ)
const HDV_LAI = "55555555-5555-4555-8555-55555555550b"; // tài khoản lai Hướng dẫn viên + Đối tác
const X = "dda00000-0000-4000-8000-0000000000c1";
const TEN_X = "Công ty lữ hành X";
const BEN_A = `pty-${PARTNER}`;
const MOT = { adult: 1, child: 0, senior: 0, infant: 0 };
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d, 0x49, 0x48, 0x44, 0x52, 7, 7, 7]);
const GIA = { ZX1: 1_050_000, ZX2: 1_000_000, ZX3: 400_000, ZY1: 2_000_000, ZY2: 1_800_000, ZY3: 1_600_000 } as const;
type Ma = keyof typeof GIA;
const homNay = () => new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
const NGAY = "2026-01-01T00:00:00.000Z";
type W = ReturnType<typeof setup>;
type Don = { orderId: string; maDon: string; ngayDi: string | null; traSau: boolean; hanTra: string | null; quaHan: boolean; conLai: number; choXacNhan: number };
type Nhom = { loai: "CUA_TOI" | "TO_CHUC"; tenToChuc: string | null; chiDonToiLap: boolean; phaiTra: number; quaHan: number; choXacNhan: number; canTraLai: number; don: Don[] };
type Muc = { nhom: Nhom[] };

const dv = (ma: Ma, ngay: string, legs: unknown[] = []) => svc(ma, ngay, legs, { pax: MOT, catalogPriceSeen: { adult: GIA[ma] } });

async function dung(): Promise<W> {
  const w = setup();
  for (const [id, phone, name, perms] of [
    [DT_B, "0900000031", "Đối Tác B", ["PARTNER"]], [DT_F, "0900000032", "Đối Tác F", ["PARTNER"]], [QL_C, "0900000033", "Chị C Quản Lý", ["PARTNER"]],
    [TV_D, "0900000034", "Anh D Thành Viên", ["PARTNER"]], [TV_E, "0900000035", "Em E Thành Viên", ["PARTNER"]],
    [QT_LAI, "0900000036", "Quản Trị Lai", ["ADMIN", "PARTNER"]], [HDV_LAI, "0900000037", "Hướng Dẫn Lai", ["FIELD", "PARTNER"]],
  ] as const) seedStaff(w.sqlite, { id, phone, name, perms: [...perms] });
  for (const [code, gia] of Object.entries(GIA)) {
    w.sqlite.prepare("INSERT INTO catalog_item (code, name, unit, price_adult, in_sheet, first_seen_at, updated_at) VALUES (?, ?, 'perPax', ?, 1, ?, ?)").run(code, `Tour ${code}`, gia, NGAY, NGAY);
  }
  for (const muc of [
    { catalogCode: "ZX1", kieu: "RATE", tyLeBp: 500 }, { catalogCode: "ZX2", kieu: "RATE", tyLeBp: 1000 }, { catalogCode: "ZX3", kieu: "PER_PAX", moiKhach: 100_000 },
    { catalogCode: "ZY1", kieu: "PER_PAX", moiKhach: 200_000 }, { catalogCode: "ZY2", kieu: "PER_PAX", moiKhach: 100_000 }, { catalogCode: "ZY3", kieu: "PER_PAX", moiKhach: 100_000 },
  ]) {
    const m = await w.call("POST", "/api/pricing/hoa-hong", { as: ACC, body: { doiTuong: { loai: "VAI", code: "TRAVEL_AGENCY" }, phamVi: "SERVICE", tuNgay: "2026-01-01", ...muc } });
    assert.equal(m.status, 201, m.text);
  }
  const ct = String(w.q("SELECT party_id FROM v_pty_owner_company LIMIT 1")[0].party_id);
  const tk = await w.call("PUT", `/api/parties/${ct}/tai-khoan-nhan-tien`, { as: SUP, body: { maNganHang: "VCB", soTaiKhoan: "0011001234567", chuTaiKhoan: "CONG TY TNHH TOUR DAO", truocDo: null } });
  assert.equal(tk.status, 200, tk.text);
  const tuLuc = (await w.call("GET", "/api/pricing/phi-don", { as: ADM })).json.batDauAp.tuLuc;
  assert.equal((await w.call("POST", "/api/pricing/phi-don/bat-dau-ap", { as: ADM, body: { ngay: inDays(0), tuLucDaDoc: tuLuc } })).status, 200);
  // Tổ chức X: chị C là người quản lý, anh D và E là thành viên; chế độ «Chỉ soạn» (thành viên soạn nháp, người quản lý gửi lên Tour Đảo).
  w.sqlite.prepare("INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES (?, 'ORGANIZATION', ?, 1, ?, ?)").run(X, TEN_X, NGAY, NGAY);
  w.sqlite.prepare("INSERT INTO pty_organization (party_id, created_at, updated_at) VALUES (?, ?, ?)").run(X, NGAY, NGAY);
  w.sqlite.prepare("INSERT INTO pty_party_role (id, party_id, role_type_code, valid_from_date, created_at, updated_at) VALUES (?, ?, 'TRAVEL_AGENCY', '2026-01-01', ?, ?)").run(`r-${X}`, X, NGAY, NGAY);
  for (const [nguoi, loai] of [[QL_C, "MANAGER_OF"], [TV_D, "MEMBER_OF"], [TV_E, "MEMBER_OF"]] as const) {
    w.sqlite.prepare("INSERT INTO pty_party_relationship (id, from_party_id, to_party_id, relationship_type_code, valid_from_date, created_at, updated_at) VALUES (?, ?, ?, ?, '2026-10-01', ?, ?)")
      .run(`lk-${nguoi}`, `pty-${nguoi}`, X, loai, NGAY, NGAY);
  }
  const che = await w.call("PUT", `/api/to-chuc/${X}/che-do`, { as: QL_C, body: { cheDo: "CHI_SOAN" } });
  assert.equal(che.status, 200, che.text);
  return w;
}
/** Cấp hạn mức trả sau cho A. Gọi SAU khi A đã lập đơn thanh toán ngay: đối tác đang được trả sau thì đơn tự lập luôn theo Trả sau. */
async function capHanMuc(w: W): Promise<void> {
  assert.equal((await w.call("POST", "/api/tra-sau/han-muc", { as: SUP, body: { partyId: BEN_A, hanMuc: 10_000_000, gioTra: 168, gioAnHan: 12, lyDo: "thử" } })).status, 201);
}
/** Văn phòng duyệt «Còn vé» cho đơn đang chờ và chọn mức phí đưa đón 50.000 ₫ / khách cho từng lượt (bên đặt là đối tác trả phí ⇒ phí vào Tổng công nợ). */
async function conVe(w: W, id: string): Promise<void> {
  const v = (await w.call("GET", `/api/orders/${id}`, { as: ADM })).json;
  const doiPhi = v.order.services.flatMap((s: { legs: { id: string }[] }) => s.legs.map((l) => ({ legId: l.id, donGia: 50_000, lyDo: "Văn phòng chọn mức" })));
  const c = await w.call("POST", `/api/orders/${id}/quyet-dinh`, { as: ADM, body: { ketQua: "CON_VE", yeuCauId: v.xacNhan.yeuCau.id, updatedAt: v.order.updatedAt, doiPhi } });
  assert.equal(c.status, 200, c.text);
}
const daXacNhan = (w: W, id: string) => assert.equal(w.q("SELECT status FROM orders WHERE id = ?", id)[0].status, "confirmed");
/**
 * Đơn do tài khoản Đối tác `as` lập rồi Gửi đơn. `tuCach` vắng ⇒ bên đặt là hồ sơ của họ; `tuCach: X` ⇒ đứng tên tổ chức. `guiBoi` = người bấm Gửi đơn (thành viên soạn thì người
 * quản lý gửi). Không lượt đón ⇒ xác nhận ngay; có lượt đón ⇒ văn phòng bấm Còn vé.
 */
async function donDoiTac(w: W, as: string, dichVu: unknown[], them: Record<string, unknown> = {}, guiBoi: string = as): Promise<string> {
  const r = await w.call("POST", "/api/orders", { as, body: { customerName: "Khách Thử", customerPhone: "0912345678", services: dichVu, paymentTerm: "PREPAID", ...them } });
  assert.equal(r.status, 201, r.text);
  const id = r.json.order.id as string;
  const g = await w.call("POST", `/api/orders/${id}/gui-don`, { as: guiBoi, body: {} });
  if (g.status === 201) await conVe(w, id);
  else assert.equal(g.status, 200, g.text);
  daXacNhan(w, id);
  return id;
}
/** Đơn do Bán hàng lập giùm, bên đặt là `benDat`, đã xác nhận. */
async function donVanPhong(w: W, benDat: string, dichVu: unknown[]): Promise<string> {
  const r = await w.call("POST", "/api/orders", { as: BAN_HANG, body: { customerName: "Khách Thử", customerPhone: "0912345678", services: dichVu, bookerPartyId: benDat } });
  assert.equal(r.status, 201, r.text);
  const x = await w.xacNhanDon(r.json.order.id, BAN_HANG);
  assert.equal(x.status, 200, x.text);
  daXacNhan(w, r.json.order.id);
  return r.json.order.id as string;
}
const goi = (w: W, as?: string, duoi = "") => w.call("GET", `${DUONG}${duoi}`, as ? { as } : {});
const muc = async (w: W, as: string): Promise<Muc> => {
  const r = await goi(w, as);
  assert.equal(r.status, 200, r.text);
  return r.json as Muc;
};
const cuaToi = (m: Muc): Nhom => m.nhom.find((g) => g.loai === "CUA_TOI")!;
const cuaX = (m: Muc): Nhom => m.nhom.find((g) => g.loai === "TO_CHUC" && g.tenToChuc === TEN_X)!;
const dong = (g: Nhom, id: string): Don => g.don.find((d) => d.orderId === id)!;
const maCua = (w: W, id: string): string => String(w.q("SELECT order_code AS c FROM orders WHERE id = ?", id)[0].c);
const phieu = async (w: W, id: string, as: string) => {
  const r = await w.call("GET", `/api/orders/${id}/cong-no-dai-ly`, { as });
  assert.equal(r.status, 200, r.text);
  return r.json.phieu as { tong: number; daThu: number; conLai: number; hanTra: string | null; nop: { tran: number; khachDaTra: number | null; theoCongNo: boolean; ghiDuoc: boolean } };
};
let demMa = 0;
/** Đối tác bấm «Đã chuyển tiền» `soTien` cho đơn; `xacNhan` ⇒ Kế toán xác nhận luôn khoản đó. */
async function chuyenTien(w: W, id: string, as: string, soTien: number, xacNhan: boolean): Promise<void> {
  const p = await phieu(w, id, as);
  const r = await w.call("POST", `/api/orders/${id}/khoan-nop`, { as, body: { soTien, ngayChuyen: homNay(), khachDaTra: khaiKhachDaTra({ soTien, tran: p.nop.tran, khachDaTra: p.nop.khachDaTra ?? 0, theoCongNo: p.nop.theoCongNo }), bienLai: { noiDung: Buffer.from(PNG).toString("base64") } } });
  assert.equal(r.status, 201, r.text);
  if (xacNhan) await keToanXacNhan(w, id, soTien);
}
async function keToanXacNhan(w: W, id: string, soTien: number): Promise<void> {
  const nid = String(w.q("SELECT id FROM bil_agent_remittance WHERE order_id = ? ORDER BY rowid DESC", id)[0].id);
  const x = await w.call("POST", `/api/orders/${id}/khoan-nop/${nid}/xac-nhan`, { as: ACC, body: { maGiaoDich: `MACNT${String(++demMa).padStart(6, "0")}`, soThucChuyen: soTien } });
  assert.equal(x.status, 200, x.text);
}
/** Hướng dẫn viên đang phụ trách đơn thu tiền mặt của khách (tiền nhân viên cầm hộ tính là Tour Đảo đã nhận). */
async function hdvThu(w: W, id: string, soTien: number): Promise<void> {
  w.sqlite.prepare(`INSERT INTO dsp_assignment (id, order_id, task_kind_code, party_id, status_code, valid_from_at, created_at, created_by, updated_at, updated_by)
    VALUES (?, ?, 'HANDLE', ?, 'PENDING', ?, ?, NULL, ?, NULL)`).run(crypto.randomUUID(), id, `pty-${H}`, NGAY, NGAY, NGAY);
  const r = await w.call("POST", `/api/orders/${id}/payments`, { as: H, body: { soTien, hinhThuc: "CASH", nguoiThu: "toi" } });
  assert.equal(r.status, 201, r.text);
}
/** Ba đơn của ví dụ 5 đứng tên X: anh D lập hai đơn (1.700.000 + 1.500.000 = 3.200.000 ₫), E lập một đơn 1.800.000 ₫; chị C gửi cả ba lên Tour Đảo. */
async function baDonCuaX(w: W): Promise<{ d1: string; d2: string; e1: string }> {
  const d1 = await donDoiTac(w, TV_D, [dv("ZY2", inDays(4))], { tuCach: X }, QL_C);
  const d2 = await donDoiTac(w, TV_D, [dv("ZY3", inDays(6))], { tuCach: X }, QL_C);
  const e1 = await donDoiTac(w, TV_E, [dv("ZY1", inDays(5))], { tuCach: X }, QL_C);
  return { d1, d2, e1 };
}
const KHOA_NHOM = ["canTraLai", "chiDonToiLap", "choXacNhan", "don", "loai", "phaiTra", "quaHan", "tenToChuc"];
const KHOA_DON = ["choXacNhan", "conLai", "hanTra", "maDon", "ngayDi", "orderId", "quaHan", "traSau"];
/** Mọi tên khoá (ở mọi tầng) của một thân JSON. */
function moiKhoa(x: unknown, ra = new Set<string>()): Set<string> {
  if (Array.isArray(x)) for (const y of x) moiKhoa(y, ra);
  else if (x !== null && typeof x === "object") for (const [k, y] of Object.entries(x)) { ra.add(k); moiKhoa(y, ra); }
  return ra;
}

test("quyền: chỉ tài khoản đối tác thuần có mục — Bán hàng, Kế toán, Quản trị, Quản trị hệ thống, Hướng dẫn viên, Thực tập và ba tài khoản lai nhận 403; chưa đăng nhập 401", async () => {
  const w = await dung();
  await donDoiTac(w, PARTNER, [dv("ZX1", inDays(3))]);
  // Tài khoản lai Bán hàng + Đối tác là BÊN ĐẶT của một đơn và mở được Phiếu công nợ của đơn đó hôm nay — vẫn không có mục (đặc tả mục 3 gạch «Quyền»).
  // (Hồ sơ nhân viên không đứng tên đơn mới được — 409 `ben_dat_noi_bo`; đơn như thế chỉ còn trong dữ liệu cũ nên bài đổi bên đặt thẳng ở cơ sở dữ liệu.)
  const cuaLai = await donVanPhong(w, BEN_A, [dv("ZX3", inDays(2))]);
  w.sqlite.prepare("UPDATE orders SET booker_party_id = ? WHERE id = ?").run(`pty-${LAI}`, cuaLai);
  assert.equal((await phieu(w, cuaLai, LAI)).conLai, 300_000, "chống bài rỗng: tài khoản lai mở được Phiếu, còn nợ 300.000 ₫");
  const KHONG_CO_MUC = [
    ["Bán hàng", BAN_HANG], ["Kế toán", ACC], ["Quản trị", ADM], ["Quản trị hệ thống", SUP], ["Hướng dẫn viên", H], ["Thực tập", INTERN],
    ["lai Bán hàng + Đối tác", LAI], ["lai Quản trị + Đối tác", QT_LAI], ["lai Hướng dẫn viên + Đối tác", HDV_LAI],
  ] as const;
  // Gom đủ rồi mới so: một lần đỏ nêu MỌI tài khoản lọt, không dừng ở tài khoản đầu.
  const kq: { ten: string; ma: number; than: string }[] = [];
  for (const [ten, as] of KHONG_CO_MUC) {
    const r = await goi(w, as);
    kq.push({ ten, ma: r.status, than: r.text });
  }
  assert.deepEqual(kq.map((x) => [x.ten, x.ma]), KHONG_CO_MUC.map(([ten]) => [ten, 403]));
  for (const x of kq) assert.doesNotMatch(x.than, /997500|300000|TD-\d{8}|nhom/, `${x.ten}: thân từ chối không mang số, mã đơn hay nhóm nào`);
  assert.equal((await goi(w)).status, 401);
  for (const as of [PARTNER, DT_B, DT_F, QL_C, TV_D]) assert.equal((await goi(w, as)).status, 200, as);
});

test("ví dụ 1, 2, 3, 6 — A: «Bạn còn phải trả Tour Đảo 1.447.500 ₫»; khoản chờ không trừ; Kế toán xác nhận thì còn 450.000 ₫; đơn trả sau quá hạn lên đầu; từng số bằng Phiếu, cột «Còn thu» và thẻ «Đối tác nợ»", async () => {
  const w = await dung();
  const d1 = await donDoiTac(w, PARTNER, [dv("ZX1", inDays(3))]); // Đơn 1 (thanh toán ngay): phải trả 997.500 ₫, chưa trả
  await capHanMuc(w);
  const d2 = await donDoiTac(w, PARTNER, [dv("ZX2", inDays(5), [leg(inDays(5), "06:30")])], { paymentTerm: "CREDIT" }); // Đơn 2 (trả sau, trong hạn): 900.000 + phí đưa đón 50.000
  await chuyenTien(w, d2, PARTNER, 500_000, true); // đã chuyển 500.000 ₫ và Kế toán đã xác nhận
  await donDoiTac(w, DT_B, [dv("ZX3", inDays(6))]); // đơn của đối tác khác

  // Ví dụ 1.
  const m1 = await muc(w, PARTNER);
  assert.equal(m1.nhom.length, 1, "đối tác cá nhân: một nhóm của chính mình");
  const g1 = cuaToi(m1);
  assert.deepEqual([g1.tenToChuc, g1.chiDonToiLap, g1.phaiTra, g1.quaHan, g1.choXacNhan, g1.canTraLai], [null, false, 1_447_500, 0, 0, 0]);
  const hanTra = (await phieu(w, d2, PARTNER)).hanTra;
  assert.ok(hanTra, "đơn trả sau có hạn trả");
  assert.deepEqual(g1.don, [
    { orderId: d1, maDon: maCua(w, d1), ngayDi: inDays(3), hanTra: null, traSau: false, quaHan: false, conLai: 997_500, choXacNhan: 0 },
    { orderId: d2, maDon: maCua(w, d2), ngayDi: inDays(5), hanTra, traSau: true, quaHan: false, conLai: 450_000, choXacNhan: 0 },
  ]);
  // Ví dụ 6 — khớp các nơi khác: Phiếu công nợ, cột «Còn thu» (`POST /api/ledger/balances`) và hàng của A trong thẻ «Đối tác nợ» của Kế toán.
  const conThu = (await w.call("POST", "/api/ledger/balances", { as: PARTNER, body: { orderIds: [d1, d2] } })).json.noDoiTac as Record<string, { no: number }>;
  for (const id of [d1, d2]) {
    assert.equal(dong(g1, id).conLai, (await phieu(w, id, PARTNER)).conLai, "bằng Công nợ còn lại của Phiếu công nợ");
    assert.equal(dong(g1, id).conLai, conThu[id]!.no, "bằng cột «Còn thu» của danh sách Đơn hàng");
  }
  const the = ((await w.call("GET", "/api/ledger/doi-tac-no", { as: ACC })).json.doiTac as { partyId: string; no: number; canTraLai: number; quaHan: number; choXacNhan: number; soDon: number }[]).find((b) => b.partyId === BEN_A)!;
  assert.deepEqual([g1.phaiTra, g1.canTraLai, g1.quaHan, g1.choXacNhan, g1.don.length], [the.no, the.canTraLai, the.quaHan, the.choXacNhan, the.soDon], "tổng của A bằng hàng của A trong thẻ «Đối tác nợ»");
  // ADR-0198 Đ1: không hạn mức, không hạn mức còn lại dưới bất kỳ trường nào (A đang có hạn mức 10.000.000 ₫, còn dùng được 9.550.000 ₫).
  const than = (await goi(w, PARTNER)).text;
  assert.doesNotMatch(than, /hanMuc|conDuocDung|10000000|9550000|9050000|gioTra|gioAnHan/i);
  assert.deepEqual([...moiKhoa(m1)].sort(), [...new Set(["nhom", ...KHOA_NHOM, ...KHOA_DON])].sort(), "thân chỉ gồm các khoá của danh sách trắng");
  assert.equal(than.includes(PARTNER) || than.includes(BEN_A), false, "không mã tài khoản, không mã hồ sơ");

  // Ví dụ 2 — A bấm «Đã chuyển tiền» 997.500 ₫ cho đơn 1: dòng đầu vẫn 1.447.500 ₫, thêm 997.500 ₫ chờ Kế toán xác nhận.
  await chuyenTien(w, d1, PARTNER, 997_500, false);
  const g2 = cuaToi(await muc(w, PARTNER));
  assert.deepEqual([g2.phaiTra, g2.choXacNhan, dong(g2, d1).conLai, dong(g2, d1).choXacNhan, dong(g2, d2).choXacNhan], [1_447_500, 997_500, 997_500, 997_500, 0]);
  await keToanXacNhan(w, d1, 997_500);
  const g2b = cuaToi(await muc(w, PARTNER));
  assert.deepEqual([g2b.phaiTra, g2b.choXacNhan, g2b.don.map((d) => d.orderId)], [450_000, 0, [d2]], "Kế toán xác nhận xong: còn 450.000 ₫, đơn 1 hết khỏi danh sách");

  // Ví dụ 3 — đơn 2 quá hạn trả (hết ân hạn): «trong đó quá hạn 450.000 ₫», đơn 2 có dấu quá hạn và đứng đầu.
  const d3 = await donDoiTac(w, PARTNER, [dv("ZX3", inDays(1))], { paymentTerm: "CREDIT" }); // đơn trả sau khác, đi sớm hơn, còn trong hạn (A đang được trả sau nên đơn mới phải là Trả sau)
  datQuaHan(w.sqlite, d2);
  const g3 = cuaToi(await muc(w, PARTNER));
  assert.deepEqual([g3.phaiTra, g3.quaHan, g3.don.map((d) => [d.orderId, d.quaHan, d.traSau, d.conLai])], [750_000, 450_000, [[d2, true, true, 450_000], [d3, false, true, 300_000]]], "đơn quá hạn đứng đầu dù đi sau");
});

test("ví dụ 4 — B: hướng dẫn viên thu của khách 1.000.000 ₫ cho đơn phải trả 950.000 ₫, đơn khác còn nợ 300.000 ₫ ⇒ «phải trả 300.000 ₫» và riêng «Tour Đảo cần trả lại bạn 50.000 ₫»", async () => {
  const w = await dung();
  const b1 = await donDoiTac(w, DT_B, [dv("ZX2", inDays(4), [leg(inDays(4), "06:30")])]); // phải trả 950.000 ₫ (có 50.000 ₫ phí đưa đón)
  await hdvThu(w, b1, 1_000_000);
  const b2 = await donDoiTac(w, DT_B, [dv("ZX3", inDays(6))]);
  const g = cuaToi(await muc(w, DT_B));
  assert.deepEqual([g.phaiTra, g.canTraLai, g.quaHan, g.choXacNhan], [300_000, 50_000, 0, 0], "hai số không tự trừ cho nhau");
  assert.deepEqual([dong(g, b1).conLai, dong(g, b2).conLai], [-50_000, 300_000]);
  assert.equal(dong(g, b1).conLai, (await phieu(w, b1, DT_B)).conLai);
});

test("ví dụ 5 — tổ chức X: chị C (người quản lý) thấy nhóm «Công ty X» 5.000.000 ₫, ba đơn; anh D (thành viên) thấy 3.200.000 ₫, hai đơn, cờ «chỉ gồm đơn bạn lập»; cả hai mở Phiếu được nhưng không có nút «Đã chuyển tiền»", async () => {
  const w = await dung();
  const { d1, d2, e1 } = await baDonCuaX(w);
  const cuaA = await donDoiTac(w, PARTNER, [dv("ZX1", inDays(3))]);

  const mC = await muc(w, QL_C);
  assert.deepEqual(mC.nhom.map((g) => [g.loai, g.tenToChuc, g.chiDonToiLap, g.phaiTra, g.canTraLai, g.don.length]), [["TO_CHUC", TEN_X, false, 5_000_000, 0, 3]], "C không có đơn đứng tên mình ⇒ chỉ một nhóm của X");
  assert.deepEqual(cuaX(mC).don.map((d) => [d.orderId, d.conLai]), [[d1, 1_700_000], [e1, 1_800_000], [d2, 1_500_000]], "xếp theo ngày đi gần trước");

  const mD = await muc(w, TV_D);
  assert.deepEqual(mD.nhom.map((g) => [g.loai, g.tenToChuc, g.chiDonToiLap, g.phaiTra, g.canTraLai, g.don.length]), [["TO_CHUC", TEN_X, true, 3_200_000, 0, 2]]);
  assert.deepEqual(cuaX(mD).don.map((d) => d.orderId), [d1, d2], "đơn do E lập không lọt");
  const mE = await muc(w, TV_E);
  assert.deepEqual([cuaX(mE).chiDonToiLap, cuaX(mE).phaiTra, cuaX(mE).don.map((d) => d.orderId)], [true, 1_800_000, [e1]]);

  // Cả C và D mở được Phiếu của các đơn trong mục của mình; không ai có nút «Đã chuyển tiền» (văn phòng ghi thay, như hôm nay).
  for (const [as, ids] of [[QL_C, [d1, d2, e1]], [TV_D, [d1, d2]]] as const) {
    for (const id of ids) {
      const p = await phieu(w, id, as);
      assert.equal(p.nop.ghiDuoc, false, `${as} / ${id}`);
      assert.equal(p.conLai, [...cuaX(mC).don].find((d) => d.orderId === id)!.conLai);
    }
  }
  // Đối tác khác không thấy số của X hay của nhau.
  const mA = await muc(w, PARTNER);
  assert.deepEqual(mA.nhom.map((g) => [g.loai, g.phaiTra, g.don.map((d) => d.orderId)]), [["CUA_TOI", 997_500, [cuaA]]]);
  const thanA = JSON.stringify(mA);
  for (const id of [d1, d2, e1]) assert.equal(thanA.includes(id), false);
  assert.equal(thanA.includes(TEN_X), false);
  assert.deepEqual((await muc(w, DT_F)).nhom, [{ loai: "CUA_TOI", tenToChuc: null, chiDonToiLap: false, phaiTra: 0, quaHan: 0, choXacNhan: 0, canTraLai: 0, don: [] }], "đối tác chưa có đơn: một nhóm trống");

  // Thành viên đã rời tổ chức: không còn nhóm của tổ chức đó (ADR-0271 Đ2 — tính tại mỗi lần gọi).
  w.sqlite.prepare("UPDATE pty_party_relationship SET valid_to_date = '2026-10-02' WHERE id = ?").run(`lk-${TV_D}`);
  const sauRoi = await muc(w, TV_D);
  assert.deepEqual(sauRoi.nhom.map((g) => [g.loai, g.tenToChuc, g.don.length]), [["CUA_TOI", null, 0]]);
  assert.equal(JSON.stringify(sauRoi).includes(TEN_X), false);
  assert.equal(cuaX(await muc(w, QL_C)).phaiTra, 5_000_000, "người quản lý vẫn thấy đủ ba đơn");
});

test("hồ sơ lấy từ phiên — gửi kèm mã hồ sơ, mã tổ chức, mã đơn của người khác đều bị bỏ qua: thân vẫn chỉ là số của phiên", async () => {
  const w = await dung();
  const cuaA = await donDoiTac(w, PARTNER, [dv("ZX1", inDays(3))]);
  const cuaB = await donDoiTac(w, DT_B, [dv("ZX3", inDays(6))]);
  const { d1 } = await baDonCuaX(w);
  const chuan = (await goi(w, DT_B)).text;
  assert.deepEqual(cuaToi(JSON.parse(chuan) as Muc).don.map((d) => [d.orderId, d.conLai]), [[cuaB, 300_000]]);
  for (const duoi of [
    `?partyId=${BEN_A}`, `?benDat=${BEN_A}`, `?party=${BEN_A}&staffId=${PARTNER}`, `?toChuc=${X}`, `?tuCach=${X}`, `?orgPartyId=${X}`, `?orderId=${cuaA}`, `?orderIds=${cuaA},${d1}`, `?nguoiLapId=${TV_D}`, `?as=${QL_C}`,
  ]) {
    const r = await goi(w, DT_B, duoi);
    assert.equal(r.status, 200, duoi);
    assert.equal(r.text, chuan, `${duoi}: tham số lạ bị bỏ qua`);
  }
  const coThan = await w.call("GET", DUONG, { as: DT_B, headers: { "x-party-id": BEN_A, "x-to-chuc": X } });
  assert.equal(coThan.text, chuan, "header lạ cũng không đổi gì");
});

test("đơn trong Thùng rác — KHÔNG tính vào tổng, không có dòng nào (chủ 25/12/2026 «Không tính»); khôi phục thì về đúng số cũ", async () => {
  const w = await dung();
  const d1 = await donDoiTac(w, PARTNER, [dv("ZX1", inDays(3))]);
  const d2 = await donDoiTac(w, PARTNER, [dv("ZX3", inDays(6))]);
  const ma1 = maCua(w, d1);
  const truoc = cuaToi(await muc(w, PARTNER));
  assert.deepEqual([truoc.phaiTra, truoc.don.map((d) => d.orderId)], [1_297_500, [d1, d2]]);
  const x = await w.call("POST", `/api/orders/${d1}/xoa`, { as: SUP, body: { lyDo: "Nhập trùng đơn, xoá thử" } });
  assert.equal(x.status, 200, x.text);
  const r = await goi(w, PARTNER);
  assert.equal(r.status, 200, r.text);
  const sau = cuaToi(r.json as Muc);
  assert.deepEqual([sau.phaiTra, sau.don.map((d) => d.orderId)], [300_000, [d2]]);
  assert.equal(r.text.includes(d1) || r.text.includes(ma1), false, "đối tác không nhận mã đơn đã xoá (ADR-0165 Đ3)");
  assert.equal((await w.call("POST", `/api/orders/${d1}/khoi-phuc`, { as: SUP, body: { lyDo: "Xoá nhầm, khôi phục" } })).status, 200);
  assert.deepEqual(cuaToi(await muc(w, PARTNER)), truoc);
});

/**
 * BÀI SO ĐÔI (kế hoạch luật 1, việc W2): với mỗi tài khoản thử, tập đơn trong mục = đúng tập đơn mà `GET /api/orders/:id/cong-no-dai-ly` trả 200 cho tài khoản đó, đơn
 * Công nợ còn lại khác 0 (đã «Hoàn thành» thì phải là số còn nợ) — không thừa (mọi đơn trong mục đều mở được Phiếu) và không thiếu (không đơn nào mở được Phiếu mà số khác 0 lại vắng trong mục);
 * số của từng dòng bằng số của Phiếu. KHÔNG có ngoại lệ nào, kể cả đơn trong Thùng rác (ca cuối bài).
 */
test("bài so đôi — mỗi tài khoản: đơn trong mục ⇔ đơn mở được Phiếu công nợ mà số khác 0, không ngoại lệ", async () => {
  const w = await dung();
  // Của A: tự lập (còn nợ); văn phòng lập giùm (còn nợ); tự lập đã trả đủ (số 0); nháp; đã huỷ.
  const a1 = await donDoiTac(w, PARTNER, [dv("ZX1", inDays(3))]);
  const a2 = await donVanPhong(w, BEN_A, [dv("ZX3", inDays(4))]);
  const a3 = await donDoiTac(w, PARTNER, [dv("ZX3", inDays(7))]);
  await chuyenTien(w, a3, PARTNER, 300_000, true);
  const aNhap = (await w.call("POST", "/api/orders", { as: PARTNER, body: { customerName: "Khách Nháp", customerPhone: "0912345670", services: [dv("ZX1", inDays(8))], paymentTerm: "PREPAID" } })).json.order.id as string;
  const aHuy = await donDoiTac(w, PARTNER, [dv("ZX3", inDays(9))]);
  assert.equal((await w.call("POST", `/api/orders/${aHuy}/status`, { as: SUP, body: { status: "cancelled", lyDo: "KHACH_DOI_Y" } })).status, 200);
  // Của B: Tour Đảo thu dư (số âm) và một đơn còn nợ.
  const b1 = await donDoiTac(w, DT_B, [dv("ZX2", inDays(4), [leg(inDays(4), "06:30")])]);
  await hdvThu(w, b1, 1_000_000);
  const b2 = await donDoiTac(w, DT_B, [dv("ZX3", inDays(6))]);
  // Đứng tên tổ chức X: D lập hai, E lập một, chị C tự lập một, văn phòng lập giùm một. Anh D còn một đơn đứng tên chính mình.
  const { d1, d2, e1 } = await baDonCuaX(w);
  const c1 = await donDoiTac(w, QL_C, [dv("ZX3", inDays(2))], { tuCach: X });
  const xVp = await donVanPhong(w, X, [dv("ZX1", inDays(10))]);
  const dRieng = await donDoiTac(w, TV_D, [dv("ZX3", inDays(3))]);
  const tatCa: string[] = w.q("SELECT id FROM orders ORDER BY created_at, rowid").map((r: { id: string }) => r.id);
  assert.equal(tatCa.length, 13, "đủ 13 đơn gieo");
  const hoanThanh = new Set<string>(w.q("SELECT id FROM orders WHERE completed_at IS NOT NULL").map((r: { id: string }) => r.id));

  /** Tập mong đợi của một tài khoản, đọc từ route Phiếu: mã đơn → Công nợ còn lại (chỉ đơn 200, số khác 0; đã «Hoàn thành» thì phải dương). */
  const tuPhieu = async (as: string): Promise<Map<string, number>> => {
    const ra = new Map<string, number>();
    for (const id of tatCa) {
      const r = await w.call("GET", `/api/orders/${id}/cong-no-dai-ly`, { as });
      if (r.status === 200 && (hoanThanh.has(id) ? r.json.phieu.conLai > 0 : r.json.phieu.conLai !== 0)) ra.set(id, r.json.phieu.conLai);
    }
    return ra;
  };
  const trongMuc = async (as: string): Promise<{ song: Map<string, number>; nhom: Nhom[] }> => {
    const m = await muc(w, as);
    const dons = m.nhom.flatMap((g) => g.don);
    assert.equal(new Set(dons.map((d) => d.orderId)).size, dons.length, `${as}: không đơn nào nằm ở hai nhóm`);
    return { song: new Map(dons.map((d) => [d.orderId, d.conLai])), nhom: m.nhom };
  };
  const xep = (m: Map<string, number>) => [...m].sort(([a], [b]) => (a < b ? -1 : 1));
  const MONG: Record<string, string[]> = {
    [PARTNER]: [a1, a2], [DT_B]: [b1, b2], [DT_F]: [], [QL_C]: [d1, d2, e1, c1, xVp], [TV_D]: [d1, d2, dRieng], [TV_E]: [e1],
  };
  for (const [as, ids] of Object.entries(MONG)) {
    const [mong, co] = [await tuPhieu(as), await trongMuc(as)];
    assert.deepEqual(xep(co.song), xep(mong), `${as}: đơn trong mục = đơn mở được Phiếu mà số khác 0, cùng số từng đồng`);
    assert.deepEqual([...co.song.keys()].sort(), [...ids].sort(), `${as}: chống bài rỗng — đúng các đơn đã gieo`);
    // Mỗi nhóm: «phải trả» = cộng các dòng dương, «cần trả lại» = cộng độ lớn các dòng âm (máy chủ cộng; bài chỉ đối chiếu).
    for (const g of co.nhom) {
      assert.equal(g.phaiTra, g.don.reduce((t, d) => t + Math.max(0, d.conLai), 0), `${as}: tổng nhóm`);
      assert.equal(g.canTraLai, g.don.reduce((t, d) => t + Math.max(0, -d.conLai), 0), `${as}: cần trả lại`);
      for (const d of g.don) assert.deepEqual(Object.keys(d).sort(), KHOA_DON);
    }
  }
  // Đơn nháp, đơn đã huỷ, đơn đã trả đủ: không nằm trong mục của ai.
  const moiMuc = JSON.stringify(await Promise.all(Object.keys(MONG).map((as) => muc(w, as))));
  for (const id of [aNhap, aHuy, a3]) assert.equal(moiMuc.includes(id), false);

  // Xoá d1 (anh D lập, đứng tên X): cả chị C lẫn anh D hết thấy đơn, các đơn còn lại vẫn khớp route Phiếu; người vốn không thấy đơn cũng không đổi.
  const maD1 = maCua(w, d1);
  const xoa = await w.call("POST", `/api/orders/${d1}/xoa`, { as: SUP, body: { lyDo: "Nhập trùng đơn, xoá thử" } });
  assert.equal(xoa.status, 200, xoa.text);
  for (const [as, ids] of Object.entries(MONG)) {
    const [mong, co] = [await tuPhieu(as), await trongMuc(as)];
    assert.deepEqual(xep(co.song), xep(mong), `${as}: sau khi xoá vẫn khớp route Phiếu`);
    assert.deepEqual([...co.song.keys()].sort(), ids.filter((x) => x !== d1).sort());
    const than = (await goi(w, as)).text;
    assert.equal(than.includes(d1) || than.includes(maD1), false, `${as}: không mã đơn đã xoá`);
  }
});

test("xem như vai (ADR-0180): Quản trị hệ thống không có mục; xem như Đối tác thì có mục của CHÍNH hồ sơ mình (trống, không thấy đơn của ai); xem như Bán hàng thì không có", async () => {
  const w = await dung();
  await donDoiTac(w, PARTNER, [dv("ZX1", inDays(3))]);
  const vai = async (role: string) => { const r = await w.call("POST", "/api/auth/xem-nhu-vai", { as: SUP, body: { role } }); assert.equal(r.status, 200, r.text); };
  assert.equal((await goi(w, SUP)).status, 403);
  await vai("PARTNER");
  assert.deepEqual((await muc(w, SUP)).nhom, [{ loai: "CUA_TOI", tenToChuc: null, chiDonToiLap: false, phaiTra: 0, quaHan: 0, choXacNhan: 0, canTraLai: 0, don: [] }]);
  await vai("SALES");
  assert.equal((await goi(w, SUP)).status, 403);
});
