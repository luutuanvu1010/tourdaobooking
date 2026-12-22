import "./dat-out.mjs"; // đặt OUT TRƯỚC khi các thư viện gốc đọc biến
// Kịch bản Chrome + axe — SỔ CÔNG NỢ GỌI ĐÚNG TÊN «ĐỐI TÁC NỘP TRƯỚC» (ADR-0281 Đ3, chủ duyệt 22/12/2026). Tiêu chí 9, ba ca, hai khổ 390 rồi 1280.
// D1 local tạm; mọi tên, số là GIẢ. Mỗi đối tác hưởng mức riêng 10 %. Đơn «nợ không giữ»: Bán hàng lập giùm 3 khách × 1.350.000, giảm 385.000; hướng dẫn viên bớt còn 1 khách
// ⇒ phải thu bán lẻ 965.000, hoa hồng 135.000, giá đại lý 1.215.000; Công ty thu đủ 965.000 ⇒ đối tác còn nợ 250.000 và không giữ đồng nào của đơn. Văn phòng ghi thay
// khoản nộp 250.000, Kế toán xác nhận ⇒ dòng nộp mang dấu, đơn chưa qua bước ⇒ khoản nộp trước chờ chốt 250.000.
//   Ca (i)   «Đại Lý Một»: chỉ có khoản nộp trước ⇒ «Nộp trước 250.000 ₫», không còn «Công ty nợ».
//   Ca (ii)  «Đại Lý Hai»: thêm 100.000 công ty nợ thật ở CÙNG đơn (điều chỉnh loại hoàn khách, người thứ hai duyệt) ⇒ «Công ty nợ 100.000 ₫ · Nộp trước 250.000 ₫».
//   Ca (iii) «Đại Lý Ba»: nộp trước 250.000 ở đơn A, đang giữ 100.000 tiền khách ở đơn B ⇒ «Đang giữ 100.000 ₫ · Nộp trước 250.000 ₫».
// Sáu chỗ của Đ3 mục 2: ô tổng, nút lọc, hàng danh sách, câu đầu trang chi tiết, nhóm, dòng cộng cuối trang chi tiết. Không ca nào báo «Lệch».
// Chủ chọn 22/12/2026 «Số dư còn lại»: hai dòng «Cộng các đơn», «= Số dư» cuối trang chi tiết hiện số dư còn lại (ca i: 0 ₫), dòng «Nộp trước» đứng riêng sau cùng.
// Chạy từ GỐC repo, sau `npm run build:web`:
//   AXE_JS="$PWD/node_modules/axe-core/axe.min.js" CHROME_BIN=docs/evidence/2026-09-20-a2/kich-ban/chrome-wrap.sh node docs/evidence/2026-12-22-adr-0281/kich-ban/so-cong-no-nop-truoc-smoke.mjs
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { CHU, MOB, OUT, assert, axe, axeNote, boDem, dungMoiTruong, noCode, noOverflowX, sleep, vnDate } from "../../2026-09-29-adr-0049/kich-ban/dp-lib.mjs";

const BH = { name: "Bán Hàng Nộp Trước", phone: "0900000791", pin: "246791", permissions: ["SALES"] };
const KT = { name: "Kế Toán Nộp Trước", phone: "0900000792", pin: "246792", permissions: ["ACCOUNTING"] };
const KT2 = { name: "Kế Toán Duyệt", phone: "0900000793", pin: "246793", permissions: ["ACCOUNTING"] };
const HDV = { name: "Hướng Dẫn Nộp Trước", phone: "0900000794", pin: "246794", permissions: ["FIELD"] };
const DL = [1, 2, 3].map((i) => ({ name: `Đại Lý ${["Một", "Hai", "Ba"][i - 1]}`, phone: `090000079${4 + i}`, pin: `24679${4 + i}`, permissions: ["PARTNER"], vai: "TRAVEL_AGENCY" }));
const RONG = { width: 1280, height: 860, mobile: false };
const { env, call } = await dungMoiTruong([CHU, BH, KT, KT2, HDV, ...DL]);
const b = boDem("SO CONG NO — DOI TAC NOP TRUOC (ADR-0281)");
const ANH = join(OUT, "anh");
mkdirSync(ANH, { recursive: true });
const dung = (r, ma, viec) => assert.equal(r.status, ma, `${viec}: ${r.status} ${r.text}`);
const chup = async (p, ten, khung) => {
  await sleep(400);
  const cao = await p.ev("Math.ceil(document.documentElement.scrollHeight)");
  const dat = (h) => p.send("Emulation.setDeviceMetricsOverride", { width: khung.width, height: h, deviceScaleFactor: khung.mobile ? 2 : 1, mobile: khung.mobile });
  await dat(Math.max(khung.height, cao));
  await sleep(350);
  const r = await p.send("Page.captureScreenshot", { format: "png" });
  writeFileSync(join(ANH, `${ten}.png`), Buffer.from(r.result.data, "base64"));
  await dat(khung.height);
  await sleep(200);
};
const PNG = Buffer.from(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d, 0x49, 0x48, 0x44, 0x52, 7, 7, 7])).toString("base64");
let demMa = 0;

dung(await call(CHU, "POST", "/api/cai-dat/xac-nhan-don", { pham: "SERVICE", ma: "TD101", canXacNhan: false }), 200, "tắt cờ cần xác nhận");
const partyCua = (a) => env.sql(`SELECT party_id FROM staff WHERE phone = '${a.phone}'`)[0].party_id;
const BEN = DL.map(partyCua);
const HDV_PARTY = partyCua(HDV);
const CONG_TY = env.sql("SELECT party_id FROM v_pty_owner_company LIMIT 1")[0].party_id;
for (const ben of BEN) dung(await call(CHU, "POST", "/api/pricing/hoa-hong", { doiTuong: { loai: "DOI_TAC", partyId: ben }, phamVi: "ALL", kieu: "RATE", tyLeBp: 1000, tuNgay: vnDate(0) }), 201, "mức riêng 10%");
const than = (ten, ben, nguoiLon, giam) => ({
  customerName: ten, customerPhone: "0903261005", customerEmail: "", customerNote: "", discount: giam, paymentNote: "", paymentTerm: "PREPAID", bookerPartyId: ben,
  services: [{ kind: "catalog", catalogCode: "TD101", pickupChoice: "KHONG_DON", pax: { adult: nguoiLon, child: 0, senior: 0, infant: 0 }, catalogPriceSeen: { adult: 1350000 }, departDate: vnDate(3), legs: [] }],
});
async function lapDon(ten, ben, nguoiLon, giam) {
  const r = await call(BH, "POST", "/api/orders", than(ten, ben, nguoiLon, giam));
  dung(r, 201, `lập giùm ${ten}`);
  dung(await call(BH, "POST", `/api/orders/${r.json.order.id}/status`, { status: "confirmed" }), 200, `xác nhận ${ten}`);
  return r.json.order;
}
/** Đơn «nợ 250.000 mà không giữ tiền khách», rồi nộp 250.000 theo công nợ (dòng nộp mang dấu). */
async function donNopTruoc(ten, ben) {
  const o = await lapDon(ten, ben, 3, 385_000);
  env.sql(`INSERT INTO dsp_assignment (id, order_id, task_kind_code, party_id, status_code, valid_from_at, created_at, created_by, updated_at, updated_by) VALUES ('${crypto.randomUUID()}', '${o.id}', 'HANDLE', '${HDV_PARTY}', 'PENDING', '2026-12-01T00:00:00.000Z', '2026-12-01T00:00:00.000Z', NULL, '2026-12-01T00:00:00.000Z', NULL)`);
  const dv = env.sql(`SELECT id FROM order_service WHERE order_id = '${o.id}'`)[0].id;
  dung(await call(HDV, "POST", `/api/orders/${o.id}/handler-money-edit`, { reason: "Khách bớt người", services: [{ id: dv, pax: { adult: 1, child: 0, senior: 0, infant: 0 } }] }), 200, `bớt khách ${ten}`);
  dung(await call(KT, "POST", `/api/orders/${o.id}/payments`, { soTien: 965_000, hinhThuc: "CASH", nguoiThu: "cong_ty" }), 201, `Công ty thu ${ten}`);
  const p = await call(BH, "GET", `/api/orders/${o.id}/cong-no-dai-ly`);
  dung(p, 200, "phiếu công nợ");
  assert.equal(p.json.phieu.conLai, 250_000, `Công nợ còn lại của ${ten}: ${JSON.stringify(p.json.phieu)}`);
  dung(await call(BH, "POST", `/api/orders/${o.id}/khoan-nop-thay`, { soTien: 250_000, ngayChuyen: vnDate(0), khachDaTra: p.json.phieu.nop.khachDaTra ?? 0, bienLai: { noiDung: PNG } }), 201, `ghi thay khoản nộp ${ten}`);
  const nopId = env.sql(`SELECT id FROM bil_agent_remittance WHERE order_id = '${o.id}' ORDER BY rowid DESC LIMIT 1`)[0].id;
  dung(await call(KT, "POST", `/api/orders/${o.id}/khoan-nop/${nopId}/xac-nhan`, { maGiaoDich: `MANT${String(++demMa).padStart(6, "0")}`, soThucChuyen: 250_000 }), 200, `Kế toán xác nhận khoản nộp ${ten}`);
  assert.equal(Number(env.sql(`SELECT COUNT(*) AS n FROM bil_debt_line WHERE order_id = '${o.id}' AND agent_debt_basis = 1`)[0].n), 1, "dòng nộp mang dấu");
  return o;
}
// Mọi dữ liệu dựng TRƯỚC khi mở trang (mỗi tài khoản một nơi đăng nhập).
const D1 = await donNopTruoc("Khách Ca Một", BEN[0]);
const D2 = await donNopTruoc("Khách Ca Hai", BEN[1]);
const yc = await call(KT, "POST", "/api/ledger/adjustments", { loai: "dieu_chinh", lyDo: "công ty nhận hộ khoản hoàn của khách", orderId: D2.id, benNo: CONG_TY, benDuocNo: BEN[1], soTien: 100_000, loaiDong: "REFUND" });
dung(yc, 201, "yêu cầu điều chỉnh hoàn khách");
dung(await call(KT2, "POST", `/api/ledger/adjustment-requests/${yc.json.yeuCauId}/approve`), 201, "người thứ hai duyệt");
const D3A = await donNopTruoc("Khách Ca Ba A", BEN[2]);
const D3B = await lapDon("Khách Ca Ba B", BEN[2], 1, 0);
dung(await call(KT, "POST", `/api/orders/${D3B.id}/payments`, { soTien: 100_000, hinhThuc: "CASH", nguoiThu: "ben_dat" }), 201, "khách trả đối tác 100.000");

const maDon = (o) => String(env.sql(`SELECT order_code FROM orders WHERE id = '${o.id}'`)[0].order_code);
const chu = (sel) => `((el) => el ? el.innerText.replace(/\\s+/g, ' ').trim() : null)(document.querySelector(${JSON.stringify(sel)}))`;
const hang = (ben) => chu(`#scn-ds [data-ben="${ben}"]`);
const CA = [
  { ten: "Đại Lý Một", ben: BEN[0], cau: "Nộp trước 250.000 ₫", nhom: { dangGiu: null, congTyNo: null, nopTruoc: [D1, "250.000 ₫"] }, cong: "Đang giữ 0 ₫ Công ty nợ 0 ₫ Cộng các đơn 0 ₫ = Số dư 0 ₫ ✓ Khớp Nộp trước 250.000 ₫", ma: "i" },
  { ten: "Đại Lý Hai", ben: BEN[1], cau: "Công ty nợ 100.000 ₫ · Nộp trước 250.000 ₫", nhom: { dangGiu: null, congTyNo: [D2, "100.000 ₫"], nopTruoc: [D2, "250.000 ₫"] }, cong: "Đang giữ 0 ₫ Công ty nợ 100.000 ₫ Cộng các đơn -100.000 ₫ = Số dư -100.000 ₫ ✓ Khớp Nộp trước 250.000 ₫", ma: "ii" },
  { ten: "Đại Lý Ba", ben: BEN[2], cau: "Đang giữ 100.000 ₫ · Nộp trước 250.000 ₫", nhom: { dangGiu: [D3B, "100.000 ₫"], congTyNo: null, nopTruoc: [D3A, "250.000 ₫"] }, cong: "Đang giữ 100.000 ₫ Công ty nợ 0 ₫ Cộng các đơn 100.000 ₫ = Số dư 100.000 ₫ ✓ Khớp Nộp trước 250.000 ₫", ma: "iii" },
];

try { for (const [khung, hau] of [[MOB, "390"], [RONG, "1280"]]) {
  // ---- Danh sách: ô tổng, nút lọc, ba hàng ----
  let p = await env.as(KT, "/so-cong-no", khung);
  await p.waitFor(`!!document.querySelector('#scn-ds [data-ben]')`, "danh sách các bên đã vẽ", 15000);
  await b.step(`${hau}-ds`, `${hau}: danh sách — ô «Đối tác nộp trước 750.000 ₫» tách khỏi «Công ty đang nợ 100.000 ₫»; nút lọc «Nộp trước (3)»; ba hàng đúng chữ${axeNote()}`, async () => {
    await sleep(500);
    const tong = await p.ev(chu("#scn-tong"));
    assert.match(tong, /Các bên đang giữ 100\.000 ₫ Công ty đang nợ 100\.000 ₫ Đối tác nộp trước 750\.000 ₫ Số bên 3/, tong);
    const loc = await p.ev(chu("#scn-loc"));
    assert.match(loc, /Tất cả \(3\) Đang giữ \(1\) Công ty nợ \(1\) Nộp trước \(3\)/, loc);
    for (const c of CA) {
      const h = await p.ev(hang(c.ben));
      assert.equal(h, `${c.ten} ${c.cau}`, `hàng của ${c.ten}`);
    }
    assert.equal(await p.ev(noCode), "");
    assert.equal(await p.ev(noOverflowX), true);
    if (hau === "390") await chup(p, `01-danh-sach-${hau}`, khung);
    // Nút lọc «Công ty nợ»: chỉ Đại Lý Hai (công ty nợ thật); «Nộp trước»: cả ba.
    await p.ev(`[...document.querySelectorAll('#scn-loc button')].find((x) => x.innerText.startsWith('Công ty nợ')).click()`);
    await sleep(300);
    assert.deepEqual(await p.ev(`[...document.querySelectorAll('#scn-ds [data-ben]')].map((x) => x.querySelector('strong').innerText)`), ["Đại Lý Hai"]);
    await p.ev(`[...document.querySelectorAll('#scn-loc button')].find((x) => x.innerText.startsWith('Nộp trước')).click()`);
    await sleep(300);
    assert.equal(await p.ev(`document.querySelectorAll('#scn-ds [data-ben]').length`), 3);
    await axe(p, `Sổ công nợ, danh sách ${hau}`);
  });
  p.close();
  // ---- Chi tiết từng ca: câu đầu trang, nhóm, dòng cộng, không «Lệch» ----
  for (const c of CA) {
    p = await env.as(KT, `/so-cong-no#ben=${encodeURIComponent(c.ben)}`, khung);
    await p.waitFor(`!!document.querySelector('#scn-ct-khu [data-khoi="cau-so-du"]')`, `chi tiết ${c.ten} đã vẽ`, 15000);
    await b.step(`${hau}-${c.ma}`, `${hau}: ca (${c.ma}) ${c.ten} — câu đầu trang «${c.cau}»; nhóm «Đối tác nộp trước»; dòng cộng có «Nộp trước 250.000 ₫»; không «Lệch»${axeNote()}`, async () => {
      await sleep(500);
      assert.equal(await p.ev(chu('#scn-ct-khu [data-khoi="cau-so-du"]')), c.cau);
      for (const [khoa, tieuDe] of [["dangGiu", "Bên này đang giữ"], ["congTyNo", "Công ty nợ bên này"], ["nopTruoc", "Đối tác nộp trước"]]) {
        const n = await p.ev(chu(`#scn-ct-khu [data-nhom="${khoa}"]`));
        const mong = c.nhom[khoa];
        if (!mong) { assert.equal(n, null, `nhóm «${tieuDe}» không có mặt ở ca (${c.ma})`); continue; }
        assert.ok(n.startsWith(`${tieuDe} · 1 đơn ${mong[1]}`), `nhóm «${tieuDe}»: ${n}`);
        assert.ok(n.includes(maDon(mong[0])), `nhóm «${tieuDe}» có đơn ${maDon(mong[0])}: ${n}`);
      }
      const ct = await p.ev(chu("#scn-ct-khu"));
      // Chủ chọn 22/12/2026 «Số dư còn lại»: hai dòng tổng theo số dư còn lại (không còn số âm của khoản nộp trước); «Nộp trước» đứng riêng sau cùng.
      assert.ok(ct.endsWith(c.cong), `khối cộng cuối trang phải là «${c.cong}»: ${ct}`);
      assert.doesNotMatch(ct, /Lệch|lệch/, ct);
      if (c.ma === "i") assert.doesNotMatch(await p.ev(chu('#scn-ct-khu [data-khoi="cau-so-du"]')), /Công ty nợ/);
      assert.equal(await p.ev(noCode), "");
      assert.equal(await p.ev(noOverflowX), true);
      await chup(p, `0${CA.indexOf(c) + 2}-chi-tiet-ca-${c.ma}-${hau}`, khung);
      await axe(p, `Sổ công nợ, chi tiết ca ${c.ma} ${hau}`);
    });
    p.close();
  }
}
} finally {
  await env.stop?.();
  await env.tat?.();
}
b.xong();
