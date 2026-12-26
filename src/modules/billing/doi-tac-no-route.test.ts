// Thẻ «Đối tác nợ» của màn Sổ công nợ — việc V3 của kế hoạch docs/superpowers/plans/2026-12-24-man-tong-no-doi-tac-ke-hoach.md: route CHỈ ĐỌC `GET /api/ledger/doi-tac-no`.
// Đặc tả docs/superpowers/specs/2026-12-24-man-tong-no-doi-tac.md mục 3: gạch «Quyền» (Kế toán, Quản trị hệ thống xem; Bán hàng, Quản trị, Đối tác, tài khoản lai bị từ chối Ở MÁY
// CHỦ), ví dụ 2 (đơn chưa có dòng sổ vẫn ra), ví dụ 6 (khoản chờ), ví dụ 8 (số một đơn bằng Phiếu công nợ và bằng cột «Còn thu»; «trong đó trả sau» bằng «Đang nợ» ở màn Hạn mức
// trả sau), gạch «Không đổi» (`GET /api/ledger` trả đúng như trước, route mới không ghi gì). Số từng đồng của các ví dụ đã khoá ở bài luật cạnh tệp (doi-tac-no-luat.test.ts);
// bài này khoá ĐƯỜNG DÂY: số trên route là số của hàm «Công nợ đại lý». Khung thử thật (tests/audit/xac-nhan-khung.mjs). Tên người, SĐT là GIẢ.
import { test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { seedStaff } from "../../../tests/audit/harness.mjs";
import { A, ACC, ADM, H, INTERN, LAI, PARTNER, SUP, inDays, setup, svc } from "../../../tests/audit/xac-nhan-khung.mjs";
import { anhBienLai, homNayVn } from "../../../tests/audit/nop-theo-cong-no.mjs";
import { khaiKhachDaTra } from "../../shared/cong-no-dai-ly.ts"; // ADR-0286: nộp một phần thì không khai «khách đã trả»
import { datQuaHan } from "../../../tests/audit/tra-sau-moc.mjs";

type W = ReturnType<typeof setup>;
type Res = { status: number; text: string; json: any };
const BEN = `pty-${PARTNER}`;
const LAI_KT = "46464646-4646-4646-8646-464646464646"; // tài khoản lai Kế toán + Đối tác (chỉ còn trong dữ liệu cũ) — vừa là nhân viên vừa giữ quyền Đối tác
const GIA_ZB1 = 500_000; // 2 người lớn × 300.000 − hoa hồng 50.000 / khách × 2
const GIA_ZA1 = 900_000; // 2 người lớn × 500.000 − 100.000
const DUONG = "/api/ledger/doi-tac-no";

async function dung(coMuc = true): Promise<W> {
  const w = setup();
  seedStaff(w.sqlite, { id: LAI_KT, phone: "0900000046", name: "Lai Kế Toán", perms: ["ACCOUNTING", "PARTNER"] });
  const ct = String(w.q("SELECT party_id FROM v_pty_owner_company LIMIT 1")[0].party_id);
  const tk = await w.call("PUT", `/api/parties/${ct}/tai-khoan-nhan-tien`, { as: SUP, body: { maNganHang: "VCB", soTaiKhoan: "0011001234567", chuTaiKhoan: "CONG TY TNHH TOUR DAO", truocDo: null } });
  assert.equal(tk.status, 200, tk.text);
  if (!coMuc) return w;
  const m = await w.call("POST", "/api/pricing/hoa-hong", { as: ACC, body: { doiTuong: { loai: "VAI", code: "TRAVEL_AGENCY" }, phamVi: "ALL", kieu: "PER_PAX", moiKhach: 50_000, tuNgay: "2026-01-01" } });
  assert.equal(m.status, 201, m.text);
  return w;
}
/** Cấp hạn mức trả sau cho đối tác. Đối tác đã có hạn mức thì đơn mới BẮT BUỘC là Trả sau, nên đơn Thanh toán ngay của bài phải lập TRƯỚC lời gọi này. */
async function capHanMuc(w: W): Promise<void> {
  const hm = await w.call("POST", "/api/tra-sau/han-muc", { as: SUP, body: { partyId: BEN, hanMuc: 10_000_000, gioTra: 168, gioAnHan: 12, lyDo: "thử thẻ Đối tác nợ" } });
  assert.equal(hm.status, 201, hm.text);
}
/** Đơn do chính tài khoản Đối tác lập và gửi (xác nhận ngay): ZB1 ⇒ giá đại lý 500.000; ZA1 ⇒ 900.000. */
async function donDaiLy(w: W, ma: "ZA1" | "ZB1", hinhThuc: "PREPAID" | "CREDIT", ngay = inDays(3)): Promise<string> {
  const r = await w.call("POST", "/api/orders", { as: PARTNER, body: { customerName: "Khách Thử", customerPhone: "0912345678", services: [svc(ma, ngay)], paymentTerm: hinhThuc } });
  assert.equal(r.status, 201, r.text);
  const id = r.json.order.id as string;
  const g = await w.call("POST", `/api/orders/${id}/gui-don`, { as: PARTNER, body: {} });
  assert.equal(g.status, 200, g.text);
  assert.equal(w.q("SELECT status FROM orders WHERE id = ?", id)[0].status, "confirmed");
  return id;
}
const phieu = async (w: W, id: string, as = ACC) => {
  const r = await w.call("GET", `/api/orders/${id}/cong-no-dai-ly`, { as });
  assert.equal(r.status, 200, r.text);
  return r.json.phieu as { tong: number; daThu: number; conLai: number; nop: { tran: number; khachDaTra: number | null; theoCongNo: boolean } };
};
/** Đối tác bấm «Đã chuyển tiền» `soTien` cho đơn (khoản nộp CHỜ Kế toán xác nhận). */
async function daChuyenTien(w: W, id: string, soTien: number): Promise<string> {
  const p = await phieu(w, id, PARTNER);
  const g = await w.call("POST", `/api/orders/${id}/khoan-nop`, { as: PARTNER, body: { soTien, ngayChuyen: homNayVn(), khachDaTra: khaiKhachDaTra({ soTien, tran: p.nop.tran, khachDaTra: p.nop.khachDaTra ?? 0, theoCongNo: p.nop.theoCongNo }), bienLai: anhBienLai() } });
  assert.equal(g.status, 201, g.text);
  return String(w.q("SELECT id FROM bil_agent_remittance WHERE order_id = ? ORDER BY rowid DESC LIMIT 1", id)[0].id);
}
let demMa = 0;
async function keToanXacNhan(w: W, id: string, nopId: string): Promise<void> {
  const so = Number(w.q("SELECT amount FROM bil_agent_remittance WHERE id = ?", nopId)[0].amount);
  const x = await w.call("POST", `/api/orders/${id}/khoan-nop/${nopId}/xac-nhan`, { as: ACC, body: { maGiaoDich: `MADTN${String(++demMa).padStart(6, "0")}`, soThucChuyen: so } });
  assert.equal(x.status, 200, x.text);
}
const doc = async (w: W, as = ACC): Promise<Res> => w.call("GET", DUONG, { as });
const hangCua = (r: Res, partyId = BEN) => (r.json.doiTac as any[]).find((h) => h.partyId === partyId);

test("Quyền: Kế toán và Quản trị hệ thống nhận 200; Bán hàng, Quản trị, Đối tác, tài khoản lai (Bán hàng + Đối tác, Kế toán + Đối tác), hướng dẫn viên, thực tập nhận 403; chưa đăng nhập 401", async () => {
  const w = await dung();
  await donDaiLy(w, "ZB1", "PREPAID");
  for (const [ai, ten] of [[ACC, "Kế toán"], [SUP, "Quản trị hệ thống"]] as const) {
    const r = await doc(w, ai);
    assert.equal(r.status, 200, `${ten}: ${r.text}`);
    assert.equal(hangCua(r)?.no, GIA_ZB1, `${ten} thấy số nợ`);
  }
  for (const [ai, ten] of [[A, "Bán hàng"], [ADM, "Quản trị"], [PARTNER, "Đối tác"], [LAI, "lai Bán hàng + Đối tác"], [LAI_KT, "lai Kế toán + Đối tác"], [H, "hướng dẫn viên"], [INTERN, "thực tập"]] as const) {
    const r = await doc(w, ai);
    assert.equal(r.status, 403, `${ten} phải bị từ chối ở máy chủ: ${r.text}`);
    assert.ok(!r.text.includes(String(GIA_ZB1)), `${ten}: thân lỗi không mang số nợ`);
  }
  assert.equal((await w.call("GET", DUONG, {})).status, 401);
});

test("Ví dụ 2 — đơn vừa xác nhận, chưa ai trả gì: sổ (thẻ hôm nay) KHÔNG có đối tác; thẻ mới CÓ, đúng số của Phiếu", async () => {
  const w = await dung();
  const id = await donDaiLy(w, "ZB1", "PREPAID");
  const so = await w.call("GET", "/api/ledger", { as: ACC });
  assert.equal(so.status, 200, so.text);
  assert.deepEqual((so.json.soDu as any[]).filter((b) => b.partyId === BEN), [], "đối tác chưa có dòng sổ nào ⇒ thẻ hôm nay không hiện");
  const h = hangCua(await doc(w));
  assert.deepEqual([h.soDon, h.no, h.canTraLai, h.traSau, h.thanhToanNgay, h.choXacNhan], [1, GIA_ZB1, 0, 0, GIA_ZB1, 0]);
  const p = await phieu(w, id);
  assert.deepEqual([h.don[0].orderId, h.don[0].tong, h.don[0].daThu, h.don[0].conLai], [id, p.tong, p.daThu, p.conLai]);
  assert.deepEqual([p.tong, p.daThu, p.conLai], [GIA_ZB1, 0, GIA_ZB1]);
  assert.equal(h.ten, "Đối tác", "tên lấy từ nhãn hồ sơ");
});

test("Ví dụ 1, 8 — hai đơn (thanh toán ngay chưa trả; trả sau đã nộp một phần, Kế toán đã xác nhận): số từng đơn = Phiếu = cột «Còn thu»; «trong đó trả sau» = «Đang nợ» ở Hạn mức trả sau", async () => {
  const w = await dung();
  const ngay = await donDaiLy(w, "ZB1", "PREPAID", inDays(2));
  await capHanMuc(w);
  const sau = await donDaiLy(w, "ZA1", "CREDIT", inDays(5));
  await keToanXacNhan(w, sau, await daChuyenTien(w, sau, 400_000));
  const r = await doc(w);
  const h = hangCua(r);
  assert.deepEqual([h.soDon, h.no, h.traSau, h.thanhToanNgay, h.quaHan, h.canTraLai, h.choXacNhan], [2, GIA_ZB1 + GIA_ZA1 - 400_000, GIA_ZA1 - 400_000, GIA_ZB1, 0, 0, 0]);
  assert.equal(h.ngayDiGanNhat, inDays(2), "ngày đi gần nhất = ngày đi sớm nhất trong hai đơn");
  assert.deepEqual(r.json.tong, { quaHan: 0, traSauTrongHan: GIA_ZA1 - 400_000, thanhToanNgay: GIA_ZB1, canTraLai: 0, cho: { quaHan: 0, traSauTrongHan: 0, thanhToanNgay: 0 } });
  // Số của từng đơn bằng Phiếu công nợ của đơn đó…
  const conThu = await w.call("POST", "/api/ledger/balances", { as: ACC, body: { orderIds: [ngay, sau] } });
  assert.equal(conThu.status, 200, conThu.text);
  for (const id of [ngay, sau]) {
    const d = (h.don as any[]).find((x) => x.orderId === id);
    const p = await phieu(w, id);
    assert.deepEqual([d.tong, d.daThu, d.conLai], [p.tong, p.daThu, p.conLai], "ba số của Phiếu");
    // …và bằng cột «Còn thu» của danh sách Đơn hàng.
    assert.equal(conThu.json.noDoiTac[id].no, d.conLai, "cột «Còn thu»");
  }
  const dSau = (h.don as any[]).find((x) => x.orderId === sau);
  assert.deepEqual([dSau.traSau, dSau.quaHan, typeof dSau.hanTra, dSau.conLai], [true, false, "string", GIA_ZA1 - 400_000], "đơn trả sau trong hạn: có hạn trả, không quá hạn");
  assert.deepEqual([(h.don as any[]).find((x) => x.orderId === ngay).traSau, (h.don as any[]).find((x) => x.orderId === ngay).hanTra], [false, null]);
  // «trong đó trả sau» = số «Đang nợ» của đối tác đó ở màn Hạn mức trả sau (hạn mức + theo dịch vụ = `tong` của `noCacBenDat`).
  const hm = await w.call("GET", "/api/tra-sau/han-muc", { as: ACC });
  assert.equal(hm.status, 200, hm.text);
  const dongHm = (hm.json.danhSach as any[]).find((x) => x.partyId === BEN);
  assert.equal(h.traSau, dongHm.dangNo + dongHm.dangNoDichVu);
});

test("Ví dụ 6 — đối tác bấm «Đã chuyển tiền», Kế toán chưa xác nhận: đơn vẫn ghi còn đủ số, kèm số đang chờ; Kế toán xác nhận xong thì hết chờ và hết nợ", async () => {
  const w = await dung();
  const id = await donDaiLy(w, "ZB1", "PREPAID");
  const nopId = await daChuyenTien(w, id, GIA_ZB1);
  let h = hangCua(await doc(w));
  assert.deepEqual([h.no, h.choXacNhan, h.don[0].conLai, h.don[0].choXacNhan], [GIA_ZB1, GIA_ZB1, GIA_ZB1, GIA_ZB1]);
  await keToanXacNhan(w, id, nopId);
  h = hangCua(await doc(w));
  assert.equal(h, undefined, "đã trả đủ ⇒ Công nợ còn lại 0 ⇒ đối tác không còn trong thẻ");
});

test("Quá hạn — đơn trả sau đã hết ân hạn còn nợ: vào ô «Quá hạn», hàng mang số quá hạn; đơn thanh toán ngay của cùng đối tác không «quá hạn» dù ngày đi đã qua", async () => {
  const w = await dung();
  const ngay = await donDaiLy(w, "ZB1", "PREPAID");
  await capHanMuc(w);
  const sau = await donDaiLy(w, "ZA1", "CREDIT");
  w.sqlite.prepare("UPDATE order_service SET depart_date = ? WHERE order_id = ?").run(inDays(-30), ngay);
  datQuaHan(w.sqlite, sau);
  const r = await doc(w);
  assert.deepEqual(r.json.tong, { quaHan: GIA_ZA1, traSauTrongHan: 0, thanhToanNgay: GIA_ZB1, canTraLai: 0, cho: { quaHan: 0, traSauTrongHan: 0, thanhToanNgay: 0 } });
  const h = hangCua(r);
  assert.deepEqual([h.quaHan, h.traSau, h.no], [GIA_ZA1, GIA_ZA1, GIA_ZA1 + GIA_ZB1]);
  assert.deepEqual((h.don as any[]).map((d) => [d.orderId, d.quaHan]), [[sau, true], [ngay, false]], "đơn quá hạn đứng đầu hàng");
});

test("Thùng rác — đơn đã xoá rời thẻ (số tính từ đơn đi theo đơn, như cột «Còn thu» — ADR-0165 Đ2); khôi phục thì về đúng số cũ", async () => {
  const w = await dung();
  const id = await donDaiLy(w, "ZB1", "PREPAID");
  const con = await donDaiLy(w, "ZA1", "PREPAID");
  const truoc = (await doc(w)).json;
  assert.equal(hangCua({ json: truoc } as Res).no, GIA_ZB1 + GIA_ZA1);
  assert.equal((await w.call("POST", `/api/orders/${id}/xoa`, { as: SUP, body: { lyDo: "Xoá thử để kiểm thẻ Đối tác nợ" } })).status, 200);
  const r = await doc(w);
  const h = hangCua(r);
  assert.deepEqual([h.soDon, h.no, (h.don as any[]).map((d) => d.orderId)], [1, GIA_ZA1, [con]], "đơn đã xoá không còn được tính, không còn dòng");
  assert.ok(!r.text.includes(id), "thân không mang mã nội bộ của đơn đã xoá");
  const conThu = await w.call("POST", "/api/ledger/balances", { as: ACC, body: { orderIds: [id, con] } });
  assert.deepEqual(Object.keys(conThu.json.noDoiTac), [con], "cùng luật với cột «Còn thu»: đơn đã xoá bị bỏ");
  assert.equal((await w.call("POST", `/api/orders/${id}/khoi-phuc`, { as: SUP, body: { lyDo: "Xoá nhầm, khôi phục" } })).status, 200);
  assert.deepEqual((await doc(w)).json, truoc, "khôi phục: mọi con số như cũ");
});

test("Khách lẻ — bên đặt chỉ mang loại «Khách lẻ» nằm riêng: không vào danh sách đối tác, không vào bốn ô tổng; có tổng riêng", async () => {
  const w = await dung();
  await donDaiLy(w, "ZB1", "PREPAID");
  // Đơn do Bán hàng lập cho người mua mới (khung thử tự gắn bên đặt loại «Khách lẻ», mức 0 %) ⇒ Phiếu theo giá bán lẻ 600.000.
  const r0 = await w.call("POST", "/api/orders", { as: A, body: { customerName: "Khách Lẻ Thử", customerPhone: "0912345679", services: [svc("ZB1", inDays(4))] } });
  assert.equal(r0.status, 201, r0.text);
  const le = r0.json.order.id as string;
  const xn = await w.call("POST", `/api/orders/${le}/status`, { as: A, body: { status: "confirmed" } });
  assert.equal(xn.status, 200, xn.text);
  const benLe = String(w.q("SELECT booker_party_id FROM orders WHERE id = ?", le)[0].booker_party_id);
  const r = await doc(w);
  assert.deepEqual((r.json.doiTac as any[]).map((h) => h.partyId), [BEN], "khách lẻ không nằm trong danh sách đối tác");
  assert.deepEqual(r.json.tong, { quaHan: 0, traSauTrongHan: 0, thanhToanNgay: GIA_ZB1, canTraLai: 0, cho: { quaHan: 0, traSauTrongHan: 0, thanhToanNgay: 0 } }, "bốn ô tổng chỉ của đối tác");
  const p = await phieu(w, le);
  assert.deepEqual([r.json.khachLe.tong.thanhToanNgay, r.json.khachLe.tong.canTraLai, (r.json.khachLe.hang as any[]).map((h) => [h.partyId, h.no, h.don[0].orderId])], [p.conLai, 0, [[benLe, p.conLai, le]]]);
  assert.equal(p.conLai, 600_000);
  // Sửa sau lượt kiểm kế hoạch (điểm 2): bên đó mang THÊM một loại đối tác khác — kể cả loại không nằm trong danh sách được hưởng (tài xế đối tác) — thì thôi là «chỉ Khách lẻ»:
  // về danh sách đối tác và cộng vào ô tổng. Vị từ phí đưa đón (cách cũ) vẫn coi bên này là khách lẻ.
  w.sqlite.prepare("INSERT INTO pty_party_role (id, party_id, role_type_code, valid_from_date, created_at, updated_at) VALUES ('r-le-them-loai', ?, 'DRIVER_EXTERNAL', '2026-01-01', '2026-12-01T00:00:00.000Z', '2026-12-01T00:00:00.000Z')").run(benLe);
  const r2 = await doc(w);
  assert.deepEqual((r2.json.doiTac as any[]).map((h) => h.partyId).sort(), [BEN, benLe].sort(), "mang thêm loại đối tác khác ⇒ nằm ở danh sách đối tác");
  assert.deepEqual([r2.json.khachLe.tong.thanhToanNgay, (r2.json.khachLe.hang as any[]).length], [0, 0]);
  assert.equal(r2.json.tong.thanhToanNgay, GIA_ZB1 + 600_000, "và cộng vào ô tổng của đối tác");
});

test("Không đổi — route mới CHỈ ĐỌC: không thêm dòng nào vào sổ hay nhật ký, và `GET /api/ledger` trả đúng như trước trên cùng dữ liệu", async () => {
  const w = await dung();
  await daChuyenTien(w, await donDaiLy(w, "ZB1", "PREPAID"), 200_000);
  await capHanMuc(w);
  const sau = await donDaiLy(w, "ZA1", "CREDIT");
  await keToanXacNhan(w, sau, await daChuyenTien(w, sau, 300_000));
  const bang = (w.q("SELECT name FROM sqlite_master WHERE type = 'table' AND (name LIKE 'bil\\_%' ESCAPE '\\' OR name IN ('audit_log', 'orders'))") as { name: string }[]).map((x) => x.name).sort();
  assert.ok(bang.includes("bil_debt_line") && bang.includes("audit_log"), "chống bài rỗng: có đếm sổ và nhật ký");
  const dem = () => Object.fromEntries(bang.map((t) => [t, Number(w.q(`SELECT count(*) AS n FROM ${t}`)[0].n)]));
  const truoc = { so: (await w.call("GET", "/api/ledger", { as: ACC })).json, dem: dem() };
  assert.ok((truoc.so.soDu as any[]).length > 0, "chống bài rỗng: sổ đang có số dư");
  for (let i = 0; i < 2; i++) assert.equal((await doc(w)).status, 200);
  assert.deepEqual({ so: (await w.call("GET", "/api/ledger", { as: ACC })).json, dem: dem() }, truoc);
});

test("Đơn thiếu mức hoa hồng: vẫn hiện, tính theo giá bán lẻ, mang cờ để màn ghi «chưa có mức hoa hồng, tính theo giá bán lẻ»; đơn đủ mức thì không có cờ", async () => {
  const thieu = await dung(false); // chưa đặt mức hoa hồng nào cho loại đối tác
  const id = await donDaiLy(thieu, "ZB1", "PREPAID");
  const p = await thieu.call("GET", `/api/orders/${id}/cong-no-dai-ly`, { as: ACC });
  assert.deepEqual((p.json.phieu.dong as any[]).map((d) => d.thieuMuc), [true], "Phiếu của đơn cũng ghi dòng thiếu mức");
  const h = hangCua(await doc(thieu));
  assert.deepEqual([h.don[0].orderId, h.don[0].thieuMuc, h.don[0].tong, h.no], [id, true, 600_000, 600_000], "thiếu mức ⇒ giá bán lẻ 600.000, có cờ");
  const du = await dung();
  await donDaiLy(du, "ZB1", "PREPAID");
  assert.equal(hangCua(await doc(du)).don[0].thieuMuc, false);
});

test("Đơn do THÀNH VIÊN của một tổ chức đối tác lập (đường thật: thành viên soạn thay mặt tổ chức, người quản lý gửi đơn) được gom về TỔ CHỨC đứng tên đơn, không về hồ sơ của người lập hay người gửi", async () => {
  const w = await dung();
  const AT = "2026-12-01T00:00:00.000Z";
  const TO_CHUC = "dda00000-0000-4000-8000-0000000000b1";
  const QL = "6a6a6a6a-6a6a-4a6a-8a6a-6a6a6a6a6a01"; // người quản lý của tổ chức
  const TV = "6a6a6a6a-6a6a-4a6a-8a6a-6a6a6a6a6a03"; // thành viên
  seedStaff(w.sqlite, { id: QL, phone: "0900000061", name: "Nam Quản Lý", perms: ["PARTNER"] });
  seedStaff(w.sqlite, { id: TV, phone: "0900000063", name: "Tú Thành Viên", perms: ["PARTNER"] });
  w.sqlite.prepare("INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES (?, 'ORGANIZATION', 'Công Ty Lữ Hành Thử', 1, ?, ?)").run(TO_CHUC, AT, AT);
  w.sqlite.prepare("INSERT INTO pty_party_role (id, party_id, role_type_code, valid_from_date, created_at, updated_at) VALUES ('r-to-chuc-the-no', ?, 'TRAVEL_AGENCY', '2026-01-01', ?, ?)").run(TO_CHUC, AT, AT);
  for (const [nguoi, loai] of [[QL, "MANAGER_OF"], [TV, "MEMBER_OF"]] as const)
    w.sqlite.prepare("INSERT INTO pty_party_relationship (id, from_party_id, to_party_id, relationship_type_code, valid_from_date, created_at, updated_at) VALUES (?, ?, ?, ?, '2026-10-01', ?, ?)").run(`lk-${nguoi}`, `pty-${nguoi}`, TO_CHUC, loai, AT, AT);
  // Thành viên lập nháp thay mặt tổ chức (ô Tư cách) rồi gửi người quản lý; người quản lý «Gửi đơn» ⇒ đơn xác nhận, người lập vẫn là thành viên, bên đặt là tổ chức.
  const r0 = await w.call("POST", "/api/orders", { as: TV, body: { customerName: "Khách Thử", customerPhone: "0912345678", services: [svc("ZB1", inDays(3))], tuCach: TO_CHUC } });
  assert.equal(r0.status, 201, r0.text);
  const id = r0.json.order.id as string;
  assert.equal((await w.call("POST", `/api/orders/${id}/gui-quan-ly`, { as: TV, body: {} })).status, 201);
  const g = await w.call("POST", `/api/orders/${id}/gui-don`, { as: QL, body: {} });
  assert.equal(g.status, 200, g.text);
  assert.deepEqual({ ...w.q("SELECT staff_id, status, booker_party_id FROM orders WHERE id = ?", id)[0] }, { staff_id: TV, status: "confirmed", booker_party_id: TO_CHUC }, "chống bài rỗng: người lập là thành viên, đứng tên tổ chức");
  const r = await doc(w);
  const p = await phieu(w, id);
  assert.ok(p.conLai > 0, "chống bài rỗng: đơn còn nợ");
  assert.deepEqual((r.json.doiTac as any[]).map((h) => [h.partyId, h.ten, h.soDon, h.no, (h.don as any[]).map((d) => [d.orderId, d.tong, d.daThu, d.conLai])]), [[TO_CHUC, "Công Ty Lữ Hành Thử", 1, p.conLai, [[id, p.tong, p.daThu, p.conLai]]]], "một hàng, đứng tên tổ chức, số của Phiếu");
  for (const nguoi of [TV, QL]) assert.equal(hangCua(r, `pty-${nguoi}`), undefined, "người lập (thành viên) và người gửi (người quản lý) không có hàng riêng");
  assert.ok(!r.text.includes(TV) && !r.text.includes(QL), "thân không mang mã tài khoản của người lập hay người gửi");
});
