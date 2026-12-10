// Kịch bản Chrome + axe — VĂN PHÒNG SỬA THAY VÀ XOÁ PHIẾU ĐĂNG KÝ (ADR-0264 Đ1, Đ2; 10/12/2026). Hai khổ 390 và 1280. CHỈ D1 local tạm (startEnv của a2-cdp.mjs): không remote.
// Gieo bằng SQL một phiếu CHỜ XÁC MINH và một phiếu đã ở Thùng rác; Quản trị hệ thống mở hàng chờ «Phiếu đăng ký đối tác»:
//   1. Khung xác minh có nút «Sửa» (đầu khung) và «Xoá» (cuối khung).
//   2. Bấm «Sửa» ⇒ form sửa thay: ô số căn cước TRỐNG (không điền sẵn số đã che), gợi ý «Số đã khai: … Để trống thì giữ số cũ»; ô lý do.
//   3. Trang «Dữ liệu đã xoá» lọc «Phiếu đăng ký»: dòng phiếu đã xoá + nút «Khôi phục».
// Chạy (từ thư mục gốc kho, sau `npm run build:web`):
//   AXE_JS=<…/axe.min.js> OUT=<thư mục ảnh ngoài kho> node docs/evidence/2026-12-10-sua-xoa-phieu/kich-ban/sua-xoa-phieu-smoke.mjs
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { randomBytes } from "node:crypto";
import { insertStaffSqlThu, sleep, startEnv } from "../../2026-09-20-a2/kich-ban/a2-cdp.mjs";
import { axe, axeNote, boDem, noOverflowX } from "../../2026-09-29-adr-0049/kich-ban/dp-lib.mjs";

const OUT = process.env.OUT ?? "docs/evidence/2026-12-10-sua-xoa-phieu";
mkdirSync(OUT, { recursive: true });
const SECRET = randomBytes(48).toString("base64url");
const MOB = { width: 390, height: 844, mobile: true };
const RONG = { width: 1280, height: 860, mobile: false };
const CHU = { name: "Quản Trị Hệ Thống Thử", phone: "0900000861", pin: "246861", permissions: ["SUPER_ADMIN"] };
const AT = new Date().toISOString();

const env = await startEnv({ vars: { SESSION_SECRET: SECRET } });
const b = boDem("SUA XOA PHIEU");
try {
  for (const stmt of (await insertStaffSqlThu(CHU)).split("\n")) if (stmt.trim()) env.sql(stmt);
  const chuId = env.sql(`SELECT id FROM staff WHERE phone = '${CHU.phone}'`)[0].id;
  if (env.sql("SELECT count(*) AS n FROM pty_privacy_policy")[0].n === 0) {
    env.sql(`INSERT INTO pty_privacy_policy (id, version, purposes, body, valid_from_at, created_at, created_by, updated_at, updated_by) VALUES ('cs-smoke', 1, 'Xác minh đối tác (bản thử)', 'Bản thử', '${AT}', '${AT}', '${chuId}', '${AT}', '${chuId}')`);
  }
  const polId = env.sql("SELECT id FROM pty_privacy_policy ORDER BY version DESC LIMIT 1")[0].id;
  const gieo = (id, email, ten) => {
    env.sql(`INSERT INTO dk_registration (id, kind, status, role_code, created_at, updated_at) VALUES ('${id}', 'PERSON', 'DANG_DIEN', 'GUIDE_FREELANCE', '${AT}', '${AT}')`);
    env.sql(`INSERT INTO dk_identity (id, registration_id, provider, subject, contact_email, created_at, updated_at) VALUES ('id-${id}', '${id}', 'EMAIL', '${email}', '${email}', '${AT}', '${AT}')`);
    env.sql(`INSERT INTO dk_submission (id, registration_id, version, family_name, given_name, birth_date, address_value, phone_value, phone_key, document_type_code, document_number, number_key, issued_date, issued_place, expiry_date, policy_id, consented_at, created_at, created_by, updated_at)
      VALUES ('s-${id}', '${id}', 1, 'Nguyễn', '${ten}', '1991-03-04', '5 Trần Phú, Nha Trang', '0912 000 111', '0912000111', 'CCCD', '079 091 000 222', '079091000222', '2022-01-05', 'Cục Cảnh sát QLHC về TTXH', '2041-03-04', '${polId}', '${AT}', '${AT}', 'id-${id}', '${AT}')`);
    env.sql(`UPDATE dk_registration SET current_version = 1, submitted_at = '${AT}' WHERE id = '${id}'`);
    env.sql(`UPDATE dk_registration SET status = 'CHO_XAC_MINH' WHERE id = '${id}'`);
  };
  gieo("DK_SUATHAYA", "ung-vien-mot@example.com", "Văn An");
  gieo("DK_DAXOAAAA", "ung-vien-hai@example.com", "Thị Bình");
  env.sql(`UPDATE dk_identity SET is_open = 0, updated_at = '${AT}' WHERE id = 'id-DK_DAXOAAAA'`);
  env.sql(`INSERT INTO dk_registration_trash (id, registration_id, identity_id, deleted_at, deleted_by, reason, created_at, created_by, updated_at, updated_by) VALUES ('tr-smoke', 'DK_DAXOAAAA', 'id-DK_DAXOAAAA', '${AT}', '${chuId}', 'Phiếu thử trùng', '${AT}', '${chuId}', '${AT}', '${chuId}')`);

  const chup = async (p, ten, khung) => {
    await sleep(400);
    const cao = await p.ev("Math.ceil(document.documentElement.scrollHeight)");
    const dat = (h) => p.send("Emulation.setDeviceMetricsOverride", { width: khung.width, height: h, deviceScaleFactor: khung.mobile ? 2 : 1, mobile: khung.mobile });
    await dat(Math.max(khung.height, cao));
    await sleep(300);
    const r = await p.send("Page.captureScreenshot", { format: "png" });
    writeFileSync(join(OUT, `${ten}.png`), Buffer.from(r.result.data, "base64"));
    await dat(khung.height);
    await sleep(150);
  };
  const bam = (p, sel) => p.ev(`(() => { const el = document.querySelector(${JSON.stringify(sel)}); if (!el) return false; el.click(); return true; })()`);

  for (const [khung, hau] of [[MOB, "390"], [RONG, "1280"]]) {
    await b.step(`${hau}-1`, `${hau}: khung xác minh có «Sửa» và «Xoá»; form sửa thay không điền sẵn số căn cước${axeNote()}`, async () => {
      const p = await env.as(CHU, "/phieu-dang-ky", khung);
      await p.waitFor(`!!document.querySelector('[data-phieu="DK_SUATHAYA"]')`, "dòng phiếu chờ xác minh", 15000);
      assert.equal(await p.ev(`!!document.querySelector('[data-phieu="DK_DAXOAAAA"]')`), false, "phiếu đã xoá không ở hàng chờ");
      await bam(p, '[data-phieu="DK_SUATHAYA"]');
      await p.waitFor(`!!document.querySelector('#dk-hc-sua-thay') && !!document.querySelector('#dk-hc-xoa')`, "nút Sửa và Xoá", 15000);
      assert.equal(await p.ev(`document.querySelector('#dk-hc-sua-thay').innerText.trim()`), "Sửa");
      assert.equal(await p.ev(`document.querySelector('#dk-hc-xoa').innerText.trim()`), "Xoá");
      await chup(p, `01-xac-minh-nut-sua-xoa-${hau}`, khung);
      const tran = await p.ev(`[...document.querySelectorAll('body *')].filter((e) => e.getBoundingClientRect().right > document.documentElement.clientWidth + 1).slice(-5).map((e) => e.tagName + '#' + e.id + '.' + e.className + ' ' + Math.round(e.getBoundingClientRect().right)).join(' | ')`);
      // Hai hàng nút MỚI (Sửa, Xoá) không tràn. Tràn ngang của cả trang ghi ra (không chặn): hàng chọn lý do «Yêu cầu bổ sung» / «Từ chối» có từ trước ADR-0264.
      for (const sel of ["#dk-hc-sua-thay", "#dk-hc-xoa"]) assert.ok(await p.ev(`document.querySelector('${sel}').getBoundingClientRect().right <= document.documentElement.clientWidth + 1`), `${sel} tràn`);
      if (!(await p.ev(noOverflowX))) console.log(`  [ghi nhận] tràn ngang có từ trước: ${tran}`);
      await axe(p, `xac minh ${hau}`);
      await bam(p, "#dk-hc-sua-thay");
      await p.waitFor(`!!document.querySelector('#dk-st-luu')`, "form sửa thay", 15000);
      assert.equal(await p.ev(`document.querySelector('#dk-st-dk-so-giay-to, [id^="dk-st-"][id*="so"]')?.value ?? ''`), "", "ô số không điền sẵn");
      assert.match(await p.ev(`document.body.innerText`), /Để trống thì giữ số cũ/);
      if (!(await p.ev(noOverflowX))) console.log(`  [ghi nhận] form sửa thay ${hau}: tràn ngang`);
      await chup(p, `02-form-sua-thay-${hau}`, khung);
      await axe(p, `sua thay ${hau}`);
      p.close();
    });
    await b.step(`${hau}-2`, `${hau}: «Dữ liệu đã xoá» mục «Phiếu đăng ký» có phiếu đã xoá và nút «Khôi phục»${axeNote()}`, async () => {
      const p = await env.as(CHU, "/thung-rac?loai=phieu_dang_ky", khung);
      await p.waitFor(`!!document.querySelector('[data-phieu-id="DK_DAXOAAAA"]')`, "dòng phiếu đã xoá", 15000);
      assert.match(await p.ev(`document.querySelector('[data-phieu-id="DK_DAXOAAAA"]').innerText`), /Khôi phục/);
      assert.doesNotMatch(await p.ev(`document.querySelector('[data-phieu-id="DK_DAXOAAAA"]').innerText`), /example\.com|0912/, "không email, không số của người đăng ký");
      assert.equal(await p.ev(noOverflowX), true);
      await chup(p, `03-thung-rac-phieu-${hau}`, khung);
      await axe(p, `thung rac ${hau}`);
      p.close();
    });
  }
} finally {
  b.xong();
  await env.stop();
}
