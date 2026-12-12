// Phần bổ sung 3: hộp «còn vướng» của điểm đến (có nút «Mở …» vì đích khác màn hiện tại).
import "./dat-out.mjs";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { ACCOUNTS, CHU, MOB, OUT, dungMoiTruong, sleep } from "../../2026-09-29-adr-0049/kich-ban/dp-lib.mjs";
const RONG = { width: 1280, height: 860, mobile: false };
const SU2 = { name: "Toàn Quyền Phụ", phone: "0900000868", pin: "246868", permissions: ["SUPER_ADMIN"] };
const { env, call } = await dungMoiTruong([SU2, CHU]);
const log = [];
const ghi = (m) => { console.log(m); log.push(m); };
const nhin = async (p, ten) => { await sleep(600); const r = await p.send("Page.captureScreenshot", { format: "png" }); writeFileSync(join(OUT, "anh", `${ten}.png`), Buffer.from(r.result.data, "base64")); };
const doiKhung = async (p, k) => {
  await p.send("Emulation.setDeviceMetricsOverride", { width: k.width, height: k.height, deviceScaleFactor: k.mobile ? 2 : 1, mobile: k.mobile });
  await p.send("Emulation.setTouchEmulationEnabled", { enabled: k.mobile });
  await p.send("Page.reload", {}); await sleep(3500);
};
const chu = (sel) => `((el) => el ? el.innerText.replace(/\\s+/g, ' ').trim() : null)(document.querySelector(${JSON.stringify(sel)}))`;
const xoaDong = `(() => { const b = [...document.querySelectorAll('button[data-action="xoa"]')].find((x) => x.getClientRects().length > 0); if (!b) return false; b.scrollIntoView({block:'center'}); b.click(); return true; })()`;
try {
  const d = (await call(SU2, "POST", "/api/diem-den", { ten: "Điểm đến thử có nhóm" })).json.diemDen;
  const g = (await call(ACCOUNTS.admin, "POST", "/api/catalog/groups", { name: "Nhóm thuộc điểm đến thử" })).json.group;
  const l = (await call(ACCOUNTS.admin, "POST", "/api/locations", { code: "DD_THU_DEN", name: "Địa điểm thuộc điểm đến thử", locationTypeCode: "HOTEL", sortOrder: 901 })).json.location;
  env.sql(`UPDATE ctl_group SET destination_code = '${d.ma}' WHERE code = '${g.code}'`);
  env.sql(`UPDATE loc_location SET destination_code = '${d.ma}' WHERE id = '${l.id}'`);
  const p = await env.as(CHU, "/diem-den", RONG);
  await sleep(4000);
  await doiKhung(p, MOB);
  await p.ev(xoaDong); await sleep(900);
  await p.ev(`[...document.querySelectorAll('.sheet-foot button')].find((x) => x.innerText.trim() === 'Xoá')?.click()`);
  await sleep(3000);
  ghi(`hộp điểm đến vướng: ${await p.ev(chu(".sheet"))}`);
  ghi(`liên kết trong hộp: ${JSON.stringify(await p.ev("[...document.querySelectorAll('.sheet a')].map((a) => a.innerText.trim() + ' -> ' + a.getAttribute('href'))"))}`);
  await nhin(p, "64-diem-den-hop-con-vuong-390");
  await p.ev(`document.querySelector('.sheet')?.scrollTo?.(0, 9999)`);
  await doiKhung(p, RONG);
  await p.ev(xoaDong); await sleep(900);
  await p.ev(`[...document.querySelectorAll('.sheet-foot button')].find((x) => x.innerText.trim() === 'Xoá')?.click()`);
  await sleep(3000);
  await nhin(p, "65-diem-den-hop-con-vuong-1280");
  p.close();
} catch (e) { ghi(`LỖI: ${String(e?.stack ?? e).split("\n").slice(0, 6).join("\n")}`); }
finally { writeFileSync(join(OUT, "nhat-ky-chay-3.txt"), log.join("\n") + "\n"); await env.stop(); }
