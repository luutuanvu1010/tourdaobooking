// Phần bổ sung: Đặc điểm dịch vụ và nhóm còn dịch vụ (hộp «còn vướng»). Chạy như chup-nut-xoa-ban-mot.mjs.
import "./dat-out.mjs";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { ACCOUNTS, AXE, MOB, OUT, dungMoiTruong, sleep } from "../../2026-09-29-adr-0049/kich-ban/dp-lib.mjs";
const RONG = { width: 1280, height: 860, mobile: false };
const QTX = { name: "Quản Trị Xoá Ban Một", phone: "0900000867", pin: "246867", permissions: ["ADMIN", "DATA_TRASH"] };
const { env, call } = await dungMoiTruong([QTX]);
const log = [];
const ghi = (m) => { console.log(m); log.push(m); };
const nhin = async (p, ten, full) => { await sleep(600); if (full) await p.shot(join(OUT, "anh", `${ten}.png`)); else { const r = await p.send("Page.captureScreenshot", { format: "png" }); writeFileSync(join(OUT, "anh", `${ten}.png`), Buffer.from(r.result.data, "base64")); } };
const doiKhung = async (p, k) => {
  await p.send("Emulation.setDeviceMetricsOverride", { width: k.width, height: k.height, deviceScaleFactor: k.mobile ? 2 : 1, mobile: k.mobile });
  await p.send("Emulation.setTouchEmulationEnabled", { enabled: k.mobile });
  await p.send("Page.reload", {}); await sleep(3500);
};
const hien = (sel) => `[...document.querySelectorAll(${JSON.stringify(sel)})].filter((x) => x.getClientRects().length > 0)`;
const bam = (sel, i = 0) => `(() => { const n = ${hien(sel)}[${i}]; if (!n) return false; n.scrollIntoView({ block: 'center' }); n.click(); return true; })()`;
const chu = (sel) => `((el) => el ? el.innerText.replace(/\\s+/g, ' ').trim() : null)(document.querySelector(${JSON.stringify(sel)}))`;
const axeLog = async (p, n) => { if (!AXE) return; if (!(await p.ev("typeof axe !== 'undefined'"))) await p.ev(`${AXE}\n;true`); ghi(`AXE ${n}: ${JSON.stringify(await p.ev("axe.run(document).then((r) => r.violations.map((x) => ({ id: x.id, impact: x.impact, nodes: x.nodes.length })))"))}`); };
const tab = async (p) => { await p.ev(`[...document.querySelectorAll("button")].find((b) => b.innerText.includes("Định nghĩa"))?.click()`); await sleep(1500); };
try {
  const dac = await call(ACCOUNTS.admin, "POST", "/api/catalog/dac-diem", { ten: "Đặc điểm thử xoá A", giaTri: [{ ten: "Có" }, { ten: "Không" }] });
  ghi(`đặc điểm: ${dac.status}`);
  const g = await call(ACCOUNTS.admin, "POST", "/api/catalog/groups", { name: "Nhóm thử còn dịch vụ" });
  const code = g.json.group.code;
  const AT = new Date().toISOString();
  env.sql(`INSERT INTO ctl_service_group (id, service_code, group_code, seq, valid_from_at, created_at, updated_at) VALUES ('g-bm-1','TD101','${code}',1,'${AT}','${AT}','${AT}')`);
  const p = await env.as(QTX, "/dac-diem-dich-vu", RONG);
  await sleep(4000); await tab(p);
  ghi(`đặc điểm 1280: nút Xoá = ${await p.ev(`${hien("button[data-viec='xoa']")}.length`)}; chữ: ${(await p.ev(chu("main")) ?? "").slice(0, 200)}`);
  await nhin(p, "40-dac-diem-nut-xoa-1280", true); await axeLog(p, "đặc điểm 1280");
  await doiKhung(p, MOB); await tab(p);
  ghi(`đặc điểm 390: nút Xoá = ${await p.ev(`${hien("button[data-viec='xoa']")}.length`)}; tràn ngang: ${!(await p.ev("document.documentElement.scrollWidth <= window.innerWidth + 1"))}`);
  await nhin(p, "41-dac-diem-nut-xoa-390", true); await axeLog(p, "đặc điểm 390");
  if (await p.ev(bam("button[data-viec='xoa']"))) {
    await sleep(900);
    await nhin(p, "42-dac-diem-hop-xoa-390");
    await p.ev(`[...document.querySelectorAll('.sheet-foot button')].find((x) => x.innerText.trim() === 'Xoá')?.click()`);
    await sleep(3000);
    await nhin(p, "43-dac-diem-sau-khi-xoa-390");
  }
  await p.send("Page.navigate", { url: `${env.base}/catalog` });
  await doiKhung(p, MOB);
  await p.ev(`(() => { const d = ${hien(".nhom-dong")}.find((x) => x.innerText.includes('Nhóm thử còn dịch vụ')); const b = d.querySelectorAll('button'); b[b.length-1].scrollIntoView({block:'center'}); b[b.length-1].click(); return true; })()`);
  await sleep(1000);
  await nhin(p, "32-catalog-bang-viec-nhom-co-nut-xoa-390"); await axeLog(p, "bảng ⋯ nhóm 390");
  await p.ev(bam("button[data-act='xoa-nhom']"));
  await sleep(1000);
  await nhin(p, "33-catalog-hop-xoa-nhom-390");
  await p.ev(`[...document.querySelectorAll('.sheet-foot button')].find((x) => x.innerText.trim() === 'Xoá')?.click()`);
  await sleep(3000);
  ghi(`nhóm còn dịch vụ — hộp: ${await p.ev(chu(".sheet"))} | nút: ${JSON.stringify(await p.ev("[...document.querySelectorAll('.sheet-foot button')].map((x) => x.innerText.trim())"))}`);
  await nhin(p, "34-catalog-hop-con-vuong-nhom-390"); await axeLog(p, "hộp còn vướng nhóm");
  await doiKhung(p, RONG);
  await p.ev(`(() => { const d = ${hien(".nhom-dong")}.find((x) => x.innerText.includes('Nhóm thử còn dịch vụ')); const b = d.querySelectorAll('button'); b[b.length-1].click(); return true; })()`);
  await sleep(1000);
  await nhin(p, "36-catalog-bang-viec-nhom-1280");
  p.close();
} catch (e) { ghi(`LỖI: ${String(e?.stack ?? e).split("\n").slice(0, 6).join("\n")}`); }
finally { writeFileSync(join(OUT, "nhat-ky-chay-2.txt"), log.join("\n") + "\n"); await env.stop(); }
