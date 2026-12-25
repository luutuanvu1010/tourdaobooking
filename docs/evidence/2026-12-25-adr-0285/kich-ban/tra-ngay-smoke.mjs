// Kịch bản Chrome ADR-0285 — D1 tạm + wrangler dev + Chrome headless, không chạm production, không cần mạng ngoài. Hai khổ 390 và 1280. SĐT, tên là GIẢ.
//   1. Bán hàng sửa số khách ở đơn Trả sau làm Phải thu vượt hạn mức ⇒ bảng còn mở, số đang gõ còn nguyên, câu «Phải thu tăng … vượt hạn mức …», hai nút «Trả phần vượt», «Trả hết».
//   2. Bấm «Trả phần vượt» ⇒ mở phiếu công nợ với form «Ghi đối tác đã chuyển tiền» điền sẵn đúng số.
//   3. Đối tác còn hạn mức mở màn Tạo đơn ⇒ thấy cả «Thanh toán ngay» lẫn «Trả sau», chọn sẵn «Trả sau», đổi được.
// Chạy từ GỐC kho, sau `npm run build:web`:
//   AXE_JS="$PWD/node_modules/axe-core/axe.min.js" OUT=<thư mục ảnh ngoài kho> node docs/evidence/2026-12-25-adr-0285/kich-ban/tra-ngay-smoke.mjs
import { CHU, MOB, assert, axe, axeNote, boDem, dungMoiTruong, noCode, noOverflowX, sleep, vnDate } from "../../2026-11-24-khung-goc-dot-b/kich-ban/dp-lib.mjs";

const BH = { name: "Bán Hàng Trả Ngay", phone: "0900000791", pin: "246791", permissions: ["SALES"] };
const KT = { name: "Kế Toán Trả Ngay", phone: "0900000792", pin: "246792", permissions: ["ACCOUNTING"] };
const DT = { name: "Đối Tác Trả Ngay", phone: "0900000794", pin: "246794", permissions: ["PARTNER"], vai: "TRAVEL_AGENCY" };
const RONG = { width: 1280, height: 860, mobile: false };
const { env, call } = await dungMoiTruong([CHU, BH, KT, DT]);
const b = boDem("TRA NGAY (ADR-0285)");
const QR_HIEN = "(() => { const c = document.querySelector('.qr-anh'); return !!c && !c.hidden; })()";
// Ô số tiền nằm trọn trong vùng nhìn và không bị chân bảng che: điểm giữa ô phải chính là ô đó.
const O_THAY = "(() => { const o = document.querySelector('#nop-so-tien'); const r = o.getBoundingClientRect(); return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) === o; })()";
const dung = (r, ma, viec) => assert.equal(r.status, ma, `${viec}: ${r.status} ${r.text}`);
try {
  dung(await call(CHU, "POST", "/api/cai-dat/xac-nhan-don", { pham: "SERVICE", ma: "TD101", canXacNhan: false }), 200, "tắt cờ cần xác nhận");
  // Có tài khoản nhận tiền thì phiếu mới có QR — thiếu nó, lượt đầu không bắt được QR đòi khác số vừa chọn.
  const ct = env.sql("SELECT party_id FROM v_pty_owner_company LIMIT 1")[0].party_id;
  dung(await call(CHU, "PUT", `/api/parties/${ct}/tai-khoan-nhan-tien`, { maNganHang: "VCB", soTaiKhoan: "0011001234567", chuTaiKhoan: "CONG TY TNHH TOUR DAO", truocDo: null }), 200, "cài tài khoản nhận tiền");
  const BEN = env.sql(`SELECT party_id FROM staff WHERE phone = '${DT.phone}'`)[0].party_id;
  dung(await call(CHU, "POST", "/api/pricing/hoa-hong", { doiTuong: { loai: "DOI_TAC", partyId: BEN }, phamVi: "ALL", kieu: "RATE", tyLeBp: 1000, tuNgay: vnDate(0) }), 201, "mức riêng 10%");
  const hanMuc = async (so) => dung(await call(CHU, "POST", "/api/tra-sau/han-muc", { partyId: BEN, hanMuc: so, gioTra: 168, gioAnHan: 0, lyDo: "thử" }), 201, `hạn mức ${so}`);
  await hanMuc(10_000_000);
  const r = await call(BH, "POST", "/api/orders", { customerName: "Khách Sửa Vượt", customerPhone: "0903261004", customerEmail: "", customerNote: "", discount: 0, paymentNote: "", paymentTerm: "CREDIT", bookerPartyId: BEN,
    services: [{ kind: "catalog", catalogCode: "TD101", pickupChoice: "KHONG_DON", pax: { adult: 2, child: 0, senior: 0, infant: 0 }, catalogPriceSeen: { adult: 1350000 }, departDate: vnDate(3), legs: [] }] });
  dung(r, 201, "lập đơn Trả sau");
  const id = r.json.order.id;
  dung(await call(BH, "POST", `/api/orders/${id}/status`, { status: "confirmed" }), 200, "xác nhận");
  await hanMuc(3_000_000); // nợ 2.430.000 ⇒ còn dùng 570.000; thêm 1 người lớn: Phải thu +1.215.000 ⇒ vượt 645.000

  for (const [khung, hau] of [[MOB, "390"], [RONG, "1280"]]) {
    const p = await env.as(BH, `/order?id=${id}`, khung);
    const nut = "document.querySelector('[data-action=\"sua-so-khach\"]')";
    await p.waitFor(`!!${nut} || !!document.querySelector('[data-action="viec-khac"]')`, "trang đơn", 15000);
    await b.step(`${hau}-1`, `sửa vượt hạn mức ⇒ câu và hai nút, bảng còn mở, số gõ còn nguyên${axeNote()}`, async () => {
      if (!(await p.ev(`!!${nut}`))) await p.ev("document.querySelector('[data-action=\"viec-khac\"]').click()");
      await p.waitFor(`!!${nut}`, "nút Sửa số khách", 5000);
      await p.ev(`${nut}.click()`);
      await p.waitFor("!!document.querySelector('[data-action=\"luu-so-khach\"]')", "bảng mở", 5000);
      await p.ev("document.querySelector('.sheet-root [aria-label^=\"Tăng Người lớn\"], .sheet-root [aria-label^=\"Thêm Người lớn\"]').click()");
      await p.ev("document.querySelector('input[name=\"so-khach-ly-do\"][value=\"THEM_NGUOI\"]').click()");
      await p.ev("document.querySelector('[data-action=\"luu-so-khach\"]').click()");
      await p.waitFor("document.querySelectorAll('[data-khoi=\"tra-ngay\"]:not([hidden]) button').length === 2", "hai nút trả ngay", 8000);
      const chu = await p.ev("document.querySelector('.sheet-root .banner:not([hidden])').innerText.replace(/\\s+/g, ' ').trim()");
      assert.ok(chu.includes("Phải thu tăng 1.215.000 ₫, vượt hạn mức 645.000 ₫. Đối tác trả ngay thì sửa được."), chu);
      assert.deepEqual(await p.ev("[...document.querySelectorAll('[data-khoi=\"tra-ngay\"] button')].map((x) => x.textContent)"), ["Trả phần vượt 645.000 ₫", "Trả hết 2.430.000 ₫"]);
      assert.equal(await p.ev("document.querySelector('.sheet-root .counter-field').value"), "3", "số đang gõ còn nguyên");
      const cao = await p.ev("[...document.querySelectorAll('[data-khoi=\"tra-ngay\"] button, [data-action=\"luu-so-khach\"]')].map((x) => Math.round(x.getBoundingClientRect().height * 10) / 10)");
      assert.ok(cao.every((c) => c >= 44), `vùng chạm ≥ 44: ${cao} (hai nút trả ngay, nút Lưu)`);
      const cach = await p.ev("(() => { const k = document.querySelector('[data-khoi=\"tra-ngay\"]'); const [x, y] = [...k.querySelectorAll('button')].map((n) => n.getBoundingClientRect()); const sau = k.nextElementSibling.getBoundingClientRect(); return { giua: Math.max(y.left - x.right, y.top - x.bottom), duoi: sau.top - y.bottom }; })()");
      assert.ok(cach.giua >= 8 && cach.duoi >= 8, `hai nút không dính nhau, không dính khối dưới: ${JSON.stringify(cach)}`);
      assert.equal(await p.ev(noCode), "");
      assert.equal(await p.ev(noOverflowX), true);
      await p.shot(`${process.env.OUT ?? "docs/evidence/2026-12-25-adr-0285"}/01-vuot-${hau}.png`);
      await axe(p, `bảng vượt hạn mức ${hau}`);
    });
    await b.step(`${hau}-1b`, "đổi lý do hoặc số khách ⇒ câu và hai nút cũ biến mất; bấm Lưu lại ⇒ hiện lại", async () => {
      const AN = "document.querySelector('[data-khoi=\"tra-ngay\"]').hidden && !document.querySelector('.sheet-root .banner:not([hidden])')";
      const HIEN = "document.querySelectorAll('[data-khoi=\"tra-ngay\"]:not([hidden]) button').length === 2";
      const LUU = "document.querySelector('[data-action=\"luu-so-khach\"]').click()";
      await p.ev("[...document.querySelectorAll('input[name=\"so-khach-ly-do\"]')].find((x) => !x.checked).click()");
      assert.equal(await p.ev(AN), true, "đổi lý do: không còn câu, không còn nút");
      await p.ev(LUU);
      await p.waitFor(HIEN, "hiện lại sau khi Lưu", 8000);
      await p.ev("document.querySelector('.sheet-root [aria-label^=\"Tăng Người lớn\"], .sheet-root [aria-label^=\"Thêm Người lớn\"]').click()");
      assert.equal(await p.ev(AN), true, "đổi số khách: không còn câu, không còn nút");
      await p.ev("document.querySelector('.sheet-root [aria-label^=\"Bớt Người lớn\"], .sheet-root [aria-label^=\"Giảm Người lớn\"]').click()");
      await p.ev(LUU);
      await p.waitFor(HIEN, "hiện lại đúng số cũ", 8000);
      assert.equal(await p.ev("document.querySelector('[data-khoi=\"tra-ngay\"] button').textContent"), "Trả phần vượt 645.000 ₫");
    });
    await b.step(`${hau}-2`, `bấm «Trả phần vượt» ⇒ form ghi tiền mở sẵn, điền 645.000${axeNote()}`, async () => {
      await p.ev("document.querySelector('[data-khoi=\"tra-ngay\"] button').click()");
      await p.waitFor("!!document.querySelector('[data-khoi=\"form-nop\"] #nop-so-tien')", "form mở", 8000);
      await sleep(400);
      assert.equal(await p.ev("document.querySelector('#nop-so-tien').value"), "645.000");
      assert.equal(await p.ev("document.querySelector('[data-action=\"ghi-thay-gui\"]').textContent"), "Ghi đối tác đã chuyển tiền");
      const soQr = async (so, viec) => {
        await p.waitFor(`${QR_HIEN} && document.querySelector('.qr-dong').innerText.includes('Số tiền: ${so}đ') && !document.querySelector('[data-action="phieu-luu-anh"]').hidden`, `QR ${so} — ${viec}`, 8000);
      };
      await soQr("645.000", "trả phần vượt: QR khớp số đã chọn");
      const khai = () => p.ev("(() => { const d = document.querySelector('[data-khoi=\"khach-da-tra\"]'); return d.hidden ? '' : d.textContent; })()");
      assert.equal(await khai(), "", "ADR-0286: nộp một phần thì không hiện «Khách đã trả đối tác»");
      const go = (so) => p.ev(`(() => { const o = document.querySelector('#nop-so-tien'); o.value = '${so}'; o.dispatchEvent(new Event('input', { bubbles: true })); })()`);
      await go("700000");
      assert.equal(await p.ev(QR_HIEN), false, "vừa sửa số: QR cũ biến mất ngay");
      await soQr("700.000", "sửa số trong ô: QR đổi theo");
      await p.ev("(() => { window.__f = window.fetch; window.fetch = () => Promise.reject(new TypeError('mất mạng')); })()");
      await go("500000");
      await sleep(900);
      assert.equal(await p.ev(QR_HIEN), false, "mất mạng: không có QR, không giữ QR số cũ");
      await p.ev("window.fetch = window.__f");
      await soQr("500.000", "có mạng lại: QR tự hiện");
      await go("2430000");
      assert.equal(await khai(), "Khách đã trả đối tác 2.700.000 ₫", "gõ đủ số còn phải nộp: dòng khai hiện lại");
      // Người khác vừa ghi khoản nộp ⇒ máy chủ bỏ qua số xin và trả QR = trần: màn không được vẽ số lệch ô.
      await p.ev("(() => { window.__f = window.fetch; window.fetch = (u, o) => window.__f(String(u).replace(/\\?soTien=\\d+/, ''), o); })()");
      await go("400000");
      await sleep(1500);
      assert.equal(await p.ev(QR_HIEN), false, "máy chủ trả QR số khác số trong ô: không vẽ");
      // Lời gọi cũ hỏng muộn không được xoá QR của số mới.
      await p.ev("(() => { window.fetch = (u, o) => /soTien=300000$/.test(String(u)) ? new Promise((_, k) => setTimeout(() => k(new TypeError('hỏng muộn')), 1500)) : window.__f(u, o); })()");
      await go("300000");
      await sleep(700);
      await go("350000");
      await soQr("350.000", "số mới hiện QR");
      await sleep(1500);
      await soQr("350.000", "lời gọi cũ hỏng muộn: QR số mới còn nguyên");
      await p.ev("window.fetch = window.__f");
      await go("9000000");
      await sleep(900);
      assert.equal(await p.ev(QR_HIEN), false, "số quá mức còn phải nộp: không có QR");
      await p.ev("[...document.querySelectorAll('[data-khoi=\"form-nop\"] button')].find((x) => x.textContent === 'Thôi').click()");
      await soQr("2.430.000", "bấm Thôi: QR về số còn phải nộp");
      await p.ev("document.querySelector('[data-action=\"ghi-thay\"]').click()");
      await soQr("645.000", "mở lại form: ô và QR về số đã chọn");
      assert.equal(await p.ev("document.querySelector('#nop-so-tien').value"), "645.000");
      await sleep(300);
      assert.equal(await p.ev(O_THAY), true, "ô số tiền nằm trong tầm nhìn");
      assert.equal(await p.ev(noOverflowX), true);
      await p.shot(`${process.env.OUT ?? "docs/evidence/2026-12-25-adr-0285"}/02-form-${hau}.png`);
      await axe(p, `form ghi tiền ${hau}`);
    });
    await b.step(`${hau}-2b`, "bấm «Trả hết» ⇒ QR đúng số 2.430.000, form điền 2.430.000 và nằm trong tầm nhìn", async () => {
      const p2 = await env.as(BH, `/order?id=${id}`, khung);
      await p2.waitFor(`!!${nut} || !!document.querySelector('[data-action="viec-khac"]')`, "trang đơn", 15000);
      if (!(await p2.ev(`!!${nut}`))) await p2.ev("document.querySelector('[data-action=\"viec-khac\"]').click()");
      await p2.waitFor(`!!${nut}`, "nút Sửa số khách", 5000);
      await p2.ev(`${nut}.click()`);
      await p2.waitFor("!!document.querySelector('[data-action=\"luu-so-khach\"]')", "bảng mở", 5000);
      await p2.ev("document.querySelector('.sheet-root [aria-label^=\"Tăng Người lớn\"]').click()");
      await p2.ev("document.querySelector('input[name=\"so-khach-ly-do\"][value=\"THEM_NGUOI\"]').click()");
      await p2.ev("document.querySelector('[data-action=\"luu-so-khach\"]').click()");
      await p2.waitFor("document.querySelectorAll('[data-khoi=\"tra-ngay\"]:not([hidden]) button').length === 2", "hai nút", 8000);
      await p2.ev("document.querySelectorAll('[data-khoi=\"tra-ngay\"] button')[1].click()");
      await p2.waitFor("document.querySelector('[data-action=\"phieu-luu-anh\"]')?.hidden === false", "nút Lưu ảnh", 8000);
      await sleep(400);
      assert.equal(await p2.ev("document.querySelector('#nop-so-tien').value"), "2.430.000");
      assert.equal(await p2.ev(QR_HIEN), true, "trả hết: có QR");
      assert.match(await p2.ev("document.querySelector('.qr-dong').innerText"), /2\.430\.000/);
      assert.equal(await p2.ev(O_THAY), true, "ô số tiền nằm trong tầm nhìn dù QR hiện ra");
      p2.close();
    });
    p.close();
    const q = await env.as(DT, "/order-form", khung);
    await b.step(`${hau}-3`, `đối tác còn hạn mức: thấy cả hai hình thức, chọn sẵn «Trả sau», đổi được${axeNote()}`, async () => {
      const o = (v) => `document.querySelector('input[type="radio"][value="${v}"]')`;
      const hien = (v) => `(() => { const l = ${o(v)}?.closest('label'); return !!l && l.getClientRects().length > 0; })()`;
      await q.waitFor(`${hien("CREDIT")} && ${hien("PREPAID")}`, "hai lựa chọn", 12000);
      assert.equal(await q.ev(`${o("CREDIT")}.checked`), true, "chọn sẵn Trả sau");
      const cauHien = "!document.querySelector('#tra-sau-cau').hidden";
      assert.equal(await q.ev(cauHien), true, "đang chọn Trả sau: có câu «Nhận vé trước…»");
      await q.ev(`${o("PREPAID")}.click()`);
      await sleep(600);
      assert.equal(await q.ev(cauHien), false, "chọn Thanh toán ngay: không còn câu «Nhận vé trước…»");
      assert.equal(await q.ev(`${o("PREPAID")}.checked`), true, "đổi sang Thanh toán ngay và giữ nguyên");
      assert.equal(await q.ev(noOverflowX), true);
      await q.ev(`${o("PREPAID")}.closest('label').scrollIntoView({ block: 'center' })`);
      await q.shot(`${process.env.OUT ?? "docs/evidence/2026-12-25-adr-0285"}/03-tao-don-${hau}.png`);
      await axe(q, `Tạo đơn của đối tác ${hau}`);
    });
    q.close();
  }
} finally {
  await env.stop?.();
  await env.tat?.();
}
b.xong();
