// ADR-0251 Q1.2, Q1.7 (bản 4, Task 6): giấy gửi khách và các màn của đơn phí bên đặt trả (dấu 1). Biên nhận, ảnh xác nhận dựng từ biên nhận, mã QR giá bán lẻ: tổng 1.000.000,
// không có phí đưa đón (không khối, không gộp vào giá, không tên «Phí đưa đón» ở phần Tour Đảo). Khối đối tác: phí 50.000 và số trả Công ty = tổng giá đại lý + phí = đúng
// `phieu.tong` của «Phiếu công nợ với Tour Đảo». Đơn luật cũ (dấu 0): biên nhận y như cũ ở cả hai vị trí công tắc «Hiện riêng». Chạy CẢ ứng dụng trên SQLite thật. Tên GIẢ.
import { test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { world, seedStaff } from "../tests/audit/harness.mjs";
import { buildConfirmation } from "./shared/order-confirmation.ts";

type W = ReturnType<typeof world>;
type Res = { status: number; text: string; json: any };
const SALES = "11111111-1111-4111-8111-111111111111";
const ADM = "55555555-5555-4555-8555-555555555555";
const SUP = "77777777-7777-4777-8777-777777777777";
const ACC = "33333333-3333-4333-8333-333333333333";
const DT = "88888888-8888-4888-8888-888888888801";
const B = `pty-${DT}`;
const AT = "2026-10-01T00:00:00.000Z";
const BEN = "a941dd7d-faab-4098-9ab9-1df7fa6dd551"; // Bến tàu du lịch Nha Trang (0010)
const KS_CR = "cccccccc-0000-4000-8000-000000000001";
const ngayVN = (n: number) => new Date(Date.now() + 7 * 3600e3 + n * 86400e3).toISOString().slice(0, 10);
const HOM_NAY = ngayVN(0);
const D = ngayVN(5);

const ok = async (p: Promise<Res>, ma: number, ten = ""): Promise<Res> => {
  const r = await p;
  assert.equal(r.status, ma, `${ten} ${r.status}: ${r.text}`);
  return r;
};

/** Hoa hồng theo tỷ lệ (phần vạn) cho vai đại lý; `null` = không cài mức. */
async function setup(tyLeBp: number | null): Promise<W> {
  const w = world({});
  seedStaff(w.sqlite, { id: SALES, phone: "0900000001", name: "An Bán", perms: ["SALES"] });
  seedStaff(w.sqlite, { id: ADM, phone: "0900000006", name: "Quản Trị", perms: ["ADMIN"] });
  seedStaff(w.sqlite, { id: SUP, phone: "0900000007", name: "Chủ", perms: ["SUPER_ADMIN"] });
  seedStaff(w.sqlite, { id: ACC, phone: "0900000003", name: "Cúc Kế Toán", perms: ["ACCOUNTING"] });
  seedStaff(w.sqlite, { id: DT, phone: "0900000021", name: "Đối Tác Hưởng", perms: ["PARTNER"] });
  w.sqlite.prepare("INSERT INTO catalog_item (code, name, unit, price_adult, price_child, in_sheet, first_seen_at, updated_at) VALUES ('TOUR_LAN', 'Tour lặn biển', 'perPax', 500000, 300000, 1, ?, ?)").run(AT, AT);
  await ok(w.call("POST", "/api/location-zones", { as: ADM, body: { code: "CR", name: "Bãi Dài – Cam Ranh", sortOrder: 5 } }), 201, "vùng CR");
  w.sqlite.prepare("INSERT INTO loc_location (id, code, name, location_type_code, active, zone_code, created_at, updated_at) VALUES (?, 'KS_CR', 'Khách sạn Cam Ranh', 'HOTEL', 1, 'CR', ?, ?)").run(KS_CR, AT, AT);
  const tuLuc = (await ok(w.call("GET", "/api/pricing/phi-don", { as: ADM }), 200)).json.batDauAp.tuLuc;
  await ok(w.call("POST", "/api/pricing/phi-don/bat-dau-ap", { as: ADM, body: { ngay: HOM_NAY, tuLucDaDoc: tuLuc } }), 200, "bật phí");
  if (tyLeBp !== null) {
    await ok(w.call("POST", "/api/pricing/hoa-hong", { as: ACC, body: { doiTuong: { loai: "VAI", code: "TRAVEL_AGENCY" }, phamVi: "ALL", tuNgay: "2026-01-01", kieu: "RATE", tyLeBp } }), 201, "mức hoa hồng");
  }
  const ct = String(w.q("SELECT party_id FROM v_pty_owner_company LIMIT 1")[0].party_id);
  await ok(w.call("PUT", `/api/parties/${ct}/tai-khoan-nhan-tien`, { as: SUP, body: { maNganHang: "VCB", soTaiKhoan: "0011001234567", chuTaiKhoan: "CONG TY TNHH TOUR DAO", truocDo: null } }), 200, "tài khoản nhận tiền");
  return w;
}
/** Lượt đón chiều đi, văn phòng đổi phí 25.000 đ/khách ⇒ 2 khách = 50.000. */
const OUT = { direction: "OUT", pickupDate: "", pickupTime: "06:30", pickupLocationId: KS_CR, pickupPlace: "", dropoffLocationId: BEN, dropoffPlace: "", doiPhi: { donGia: 25_000, lyDo: "Văn phòng đổi thử" } };
const svc = { kind: "catalog", pickupChoice: "DON", catalogCode: "TOUR_LAN", pax: { adult: 2, child: 0, senior: 0, infant: 0 }, catalogPriceSeen: { adult: 500000, child: 300000 }, departDate: D, legs: [OUT] };
async function lapXacNhan(w: W, booker: string | null) {
  const n = (await ok(w.call("POST", "/api/orders", { as: SALES, body: { customerName: "Khách Thử", customerPhone: "0912345678", services: [svc], ...(booker === null ? {} : { bookerPartyId: booker }) } }), 201, "lập đơn")).json.order;
  await ok(w.call("POST", `/api/orders/${n.id}/status`, { as: SALES, body: { status: "confirmed" } }), 200, "xác nhận");
  return (await ok(w.call("GET", `/api/orders/${n.id}`, { as: SALES }), 200, "đọc đơn")).json.order;
}
const bienNhan = async (w: W, id: string, as = SALES) => (await ok(w.call("GET", `/api/orders/${id}/receipt`, { as }), 200, "biên nhận")).json.receipt;
const hienRieng = (w: W, bat: boolean) => ok(w.call("POST", "/api/cai-dat/phi-don-bien-nhan", { as: SUP, body: { hienRieng: bat } }), 200, "công tắc hiện riêng");
/** Mọi chữ của ảnh xác nhận gửi khách (dựng từ biên nhận, như trình duyệt). */
const chuAnh = (r: any): string => JSON.stringify(buildConfirmation(r, null));
const KHONG_PHI = [/Phí đưa đón/, /— đưa đón/, /gồm đưa đón/];

test("Q1.2 đơn dấu 1 (hoa hồng 10%, phí 50.000): biên nhận và ảnh xác nhận tổng 1.000.000, không phí ở cả hai vị trí công tắc; Σ phần = tổng; QR mặc định 1.000.000", async () => {
  const w = await setup(1000);
  const o = await lapXacNhan(w, B);
  assert.equal(w.q("SELECT transfer_fee_on_booker AS d FROM orders WHERE id = ?", o.id)[0].d, 1);
  assert.deepEqual([o.subtotal, o.total, o.phiBenDatTra], [1_000_000, 1_000_000, true]);
  for (const bat of [false, true]) {
    await hienRieng(w, bat);
    for (const as of [SALES, ACC]) {
      const r = await bienNhan(w, o.id, as);
      assert.equal(r.mau, "doi_tac");
      assert.deepEqual([r.subtotal, r.total, r.conLai], [1_000_000, 1_000_000, 1_000_000], `công tắc ${bat}`);
      assert.deepEqual([r.phiDuaDon, r.phiDuKien, r.dongDuaDonTourDao], [[], false, undefined]);
      assert.equal(r.phan.reduce((t: number, p: any) => t + p.tong, 0), 1_000_000, "Σ phần = tổng");
      assert.deepEqual(r.phan.map((p: any) => p.dichVu), [["Tour lặn biển"]], "phần Tour Đảo không ghi «Phí đưa đón»");
      assert.deepEqual(r.services[0].items.map((i: any) => [i.unitPrice, i.lineTotal]), [[500_000, 1_000_000]], "không gộp phí vào giá");
      for (const re of KHONG_PHI) {
        assert.doesNotMatch(JSON.stringify(r), re);
        assert.doesNotMatch(chuAnh(r), re, "ảnh xác nhận gửi khách");
      }
    }
  }
  // QR giá bán lẻ: đơn có đối tác đứng tên mang dấu «chỉ thu hộ tiền mặt» (ADR-0225 Đ2) nên không có QR vào tài khoản công ty; số QR (nếu có) là `conLai` của billing — cùng
  // số 1.000.000 biên nhận in ở trên (một hàm). Bài khoá: không có nhánh nào in QR giá bán lẻ gồm phí cho đơn này.
  const qr = (await ok(w.call("GET", `/api/orders/${o.id}/qr-thanh-toan`, { as: SALES }), 200, "QR")).json;
  assert.deepEqual(qr, { coQr: false });
});

test("Q1.2 khối đối tác: phiDon 50.000, traCongTy = tổng giá đại lý + phí = phieu.tong của Công nợ đại lý (hoa hồng 10% ⇒ 950.000; hoa hồng 0 ⇒ 1.050.000)", async () => {
  for (const [tyLe, giaDaiLy, tra] of [[1000, 900_000, 950_000], [0, 1_000_000, 1_050_000]] as const) {
    const w = await setup(tyLe);
    const o = await lapXacNhan(w, B);
    const vp = (await ok(w.call("GET", `/api/orders/${o.id}/thuong-mai`, { as: ACC }), 200, "phần đối tác")).json.vanPhong;
    assert.deepEqual([vp.tong.giaDaiLy, vp.phiDon, vp.traCongTy], [giaDaiLy, 50_000, tra], `hoa hồng ${tyLe}`);
    const phieu = (await ok(w.call("GET", `/api/orders/${o.id}/cong-no-dai-ly`, { as: ACC }), 200, "phiếu")).json.phieu;
    assert.equal(vp.traCongTy, phieu.tong, "cùng số Phiếu công nợ với Tour Đảo");
  }
});

test("Q1.7 đơn dấu 0 (không bên đặt): biên nhận y như cũ — công tắc bật in dòng phí riêng, tắt thì gộp vào giá; tổng 1.050.000", async () => {
  const w = await setup(1000);
  // ADR-0250 (bản 3): đơn mới luôn có đối tác đứng tên ⇒ đơn dấu 0 không bên đặt chỉ còn là đơn có trước hai lần phát hành. Dựng bằng trợ giúp «đơn khách lẻ kiểu cũ»
  // của khung thử (nháp với bên đặt tạm, gỡ bên đặt, dấu 0, phí cộng lại vào tổng; Kế toán «Chụp bù»).
  const id = await w.donKhachLeCu({ as: SALES, keToan: ACC, body: { customerName: "Khách Thử", customerPhone: "0912345678", services: [svc] } });
  const o = (await ok(w.call("GET", `/api/orders/${id}`, { as: SALES }), 200, "đọc đơn")).json.order;
  assert.equal(w.q("SELECT transfer_fee_on_booker AS d FROM orders WHERE id = ?", o.id)[0].d, 0);
  assert.deepEqual([o.total, o.phiBenDatTra], [1_050_000, false]);
  await hienRieng(w, true);
  const rieng = await bienNhan(w, o.id);
  assert.deepEqual([rieng.mau, rieng.total, rieng.phiDuaDon.map((d: any) => d.lineTotal)], ["noi_bo", 1_050_000, [50_000]]);
  assert.deepEqual(rieng.phan.map((p: any) => [p.dichVu, p.tong]), [[["Tour lặn biển", "Phí đưa đón"], 1_050_000]]);
  assert.match(chuAnh(rieng), /Phí đưa đón/);
  await hienRieng(w, false);
  const gop = await bienNhan(w, o.id);
  assert.deepEqual([gop.total, gop.phiDuaDon], [1_050_000, []]);
  assert.deepEqual(gop.services[0].items.map((i: any) => [i.unitPrice, i.lineTotal]), [[525_000, 1_050_000]], "ADR-0218 Đ3: gộp phí vào đơn giá như cũ");
  const qr = (await ok(w.call("GET", `/api/orders/${o.id}/qr-thanh-toan`, { as: SALES }), 200, "QR")).json.qr;
  assert.equal(qr.soTien, 1_050_000);
});

// ADR-0251 sửa đổi 2026-12-09 (bản 3): người mua MỚI chỉ mang «Khách lẻ» trả phí trong tổng «như trước» — kể cả công tắc «Hiện riêng phí đưa đón trên biên nhận khách lẻ»: biên
// nhận mẫu nội bộ (không phải mẫu đối tác dù đơn là đơn đối tác), công tắc tắt thì gộp phí vào đơn giá. Đơn đại lý (dấu 1) giữ mẫu đối tác, không phí.
test("ADR-0251 sửa đổi: đơn người mua mới chỉ mang «Khách lẻ» (dấu 0) ⇒ biên nhận mẫu nội bộ, công tắc «Hiện riêng» có tác dụng; tổng gồm phí; có QR chuyển khoản về Công ty", async () => {
  const w = await setup(1000);
  const o = await lapXacNhan(w, null);
  assert.deepEqual([w.q("SELECT transfer_fee_on_booker AS d, booker_partner_snapshot AS s FROM orders WHERE id = ?", o.id)[0].d, o.bookerLaDoiTac, o.total], [0, true, 1_050_000]);
  await hienRieng(w, true);
  const rieng = await bienNhan(w, o.id);
  assert.deepEqual([rieng.mau, rieng.total, rieng.phiDuaDon.map((d: any) => d.lineTotal)], ["noi_bo", 1_050_000, [50_000]]);
  await hienRieng(w, false);
  const gop = await bienNhan(w, o.id);
  assert.deepEqual([gop.mau, gop.total, gop.phiDuaDon], ["noi_bo", 1_050_000, []]);
  assert.deepEqual(gop.services[0].items.map((i: any) => [i.unitPrice, i.lineTotal]), [[525_000, 1_050_000]], "ADR-0218 Đ3: gộp phí vào đơn giá");
  // ADR-0225 sửa đổi 2026-12-09: bên đặt chỉ mang «Khách lẻ» không áp «chỉ thu hộ tiền mặt» ⇒ có mã QR chuyển khoản về Công ty, số gồm phí, như trước.
  assert.equal(w.q("SELECT partner_cash_only AS c FROM orders WHERE id = ?", o.id)[0].c, 0);
  const qr = (await ok(w.call("GET", `/api/orders/${o.id}/qr-thanh-toan`, { as: SALES }), 200, "QR")).json;
  assert.deepEqual([qr.coQr === false, qr.qr?.soTien], [false, 1_050_000], JSON.stringify(qr));
  const dl = await lapXacNhan(w, B);
  const bnDl = await bienNhan(w, dl.id);
  assert.deepEqual([bnDl.mau, bnDl.total, bnDl.phiDuaDon], ["doi_tac", 1_000_000, []], "đơn đại lý giữ mẫu đối tác, không phí");
  assert.equal(w.q("SELECT partner_cash_only AS c FROM orders WHERE id = ?", dl.id)[0].c, 1, "đơn đại lý vẫn «chỉ thu hộ tiền mặt» (ADR-0225)");
  // Đơn CŨ của đại lý thật (xác nhận trước 3.88: dấu phí 0, phí trong tổng, bên đặt không mang «Khách lẻ») ⇒ vẫn mẫu đối tác như cũ — cờ «khách lẻ» đòi vai «Khách lẻ».
  const cu = (await ok(w.call("POST", "/api/orders", { as: SALES, body: { customerName: "Khách Thử", customerPhone: "0912345678", services: [svc], bookerPartyId: B } }), 201, "lập nháp đại lý")).json.order;
  const luc = "2026-01-05T00:00:00.000Z";
  const PHI = "(SELECT COALESCE(SUM(line_total), 0) FROM order_item WHERE order_id = orders.id AND line_kind = 'TRANSFER_FEE')";
  w.sqlite.prepare(`UPDATE orders SET status = 'confirmed', confirmed_at = ?, updated_at = ?, transfer_fee_on_booker = 0, booker_partner_snapshot = 1, partner_cash_only = 1,
    subtotal = subtotal + ${PHI}, total = total + ${PHI}, remaining_amount = remaining_amount + ${PHI} WHERE id = ? AND status = 'draft'`).run(luc, luc, cu.id);
  const bnCu = await bienNhan(w, cu.id);
  assert.deepEqual([bnCu.mau, bnCu.total, bnCu.phiDuaDon.map((d: any) => d.lineTotal)], ["doi_tac", 1_050_000, [50_000]], "đơn cũ của đại lý: mẫu đối tác, phí riêng như trước");
});

// Vòng sửa 1 (B4-R35, giao diện Nặng): «Bạn trả Công ty» / «Đối tác trả Công ty» là số nổi nhất của khối đối tác — chữ to, đậm hơn các ô tổng khác, chỉ bằng token (sau dấu
// mốc PWA của public/app.css). Kịch bản Chrome đo cỡ chữ thật (docs/evidence/2026-12-09-phi-don-ben-dat/kich-ban/phi-don-ben-dat-smoke.mjs).
test("B4-R35: ô «… trả Công ty» của khối đối tác có luật CSS riêng (cỡ --fs-stat-sm, đậm --fw-heavy), nằm sau dấu mốc PWA, chỉ token", async () => {
  const { readFileSync } = await import("node:fs");
  const css = readFileSync(new globalThis.URL("../public/app.css", import.meta.url), "utf8");
  const moc = css.indexOf("/* ---------- app iPhone (PWA)");
  const m = /\.pdt-o\[data-khoi="tra-cong-ty"\] dd \{([^}]*)\}/.exec(css);
  assert.ok(m && m.index > moc, "thiếu luật .pdt-o[data-khoi=\"tra-cong-ty\"] dd sau dấu mốc PWA");
  assert.match(m![1]!, /font-size: var\(--fs-stat-sm\)/);
  assert.match(m![1]!, /font-weight: var\(--fw-heavy\)/);
  assert.doesNotMatch(m![1]!, /#|rgb|hsl|\d+px|rem\b/, "chỉ token");
  const web = readFileSync(new globalThis.URL("../web/phan-doi-tac.ts", import.meta.url), "utf8");
  assert.match(web, /"data-khoi": "tra-cong-ty"/, "ô tổng trả Công ty mang data-khoi");
});
