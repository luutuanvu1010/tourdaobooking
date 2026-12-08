// Bằng chứng cho ADR-0245 (việc 2 của bước thi công): sau khi áp tệp xoá, còn bảng nào GIỮ LẠI mà vẫn mang mã của dòng đã bị xoá không?
// Khoá ngoại thì máy sinh đã lần; kịch bản này bắt phần gắn bằng MÃ (không khoá ngoại), bằng cách so dữ liệu thật trước và sau.
// Dùng: node --experimental-sqlite --no-warnings docs/evidence/2026-12-08-xoa-don-thu-lan-hai/quet-ma-mo-coi.mjs <thư mục D1 TRƯỚC khi xoá> <thư mục D1 SAU khi xoá>
// Hai thư mục là D1 local (thư mục `E2E_GIU_D1=1 npm run test:e2e` để lại, và bản `chay-thu.mjs --giu` chép ra). Chỉ đọc. Không in giá trị, chỉ in tên bảng, cột và số dòng.
import { DatabaseSync } from "node:sqlite";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { sinhTepXoa } from "../../../scripts/xoa-don-thu-lan-hai/sinh-tep-xoa.mjs";

// Thư mục D1 local của wrangler còn chứa .sqlite của kho tệp, KV, nhật ký theo dõi: cơ sở dữ liệu D1 nằm ở v3/d1/miniflare-D1DatabaseObject/.
const mo = (thuMuc) => {
  const noi = join(thuMuc, "v3", "d1", "miniflare-D1DatabaseObject");
  const t = readdirSync(noi).filter((f) => /\.sqlite$/.test(f) && f !== "metadata.sqlite");
  if (t.length !== 1) throw new Error(`${noi}: cần đúng một tệp .sqlite của D1, thấy ${t.length}`);
  return new DatabaseSync(join(noi, t[0]), { readOnly: true });
};
const [truoc, sau] = [mo(process.argv[2]), mo(process.argv[3])];
const { bangXoa } = sinhTepXoa({ tran: { don: 0, phieu_thu: 0, chuyen: 0, ve_da_cap: 0, muc_hoa_hong: 0, cap: 0 } });
const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g;

// Mã của dòng đã mất: khoá chính dạng chữ của mọi bảng bị dọn (có ở TRƯỚC, không còn ở SAU), cộng mã đơn và mã cấp.
const daMat = new Map(); // giá trị → bảng nguồn
for (const b of bangXoa) {
  const khoa = truoc.prepare(`PRAGMA table_info("${b}")`).all().filter((c) => c.pk).map((c) => c.name);
  if (khoa.length !== 1) continue;
  const con = new Set(sau.prepare(`SELECT "${khoa[0]}" AS k FROM "${b}"`).all().map((r) => r.k));
  for (const r of truoc.prepare(`SELECT "${khoa[0]}" AS k FROM "${b}"`).all()) if (typeof r.k === "string" && r.k.length >= 8 && !con.has(r.k)) daMat.set(r.k, b);
}
for (const r of truoc.prepare("SELECT order_code AS k FROM orders").all()) daMat.set(r.k, "orders.order_code");
console.log(`mã của dòng đã mất: ${daMat.size} (từ ${bangXoa.length} bảng bị dọn)`);

const bangSau = sau.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '\\_cf\\_%' ESCAPE '\\' AND name <> 'd1_migrations'").all().map((r) => r.name);
const thay = [];
for (const b of bangSau) {
  for (const c of sau.prepare(`PRAGMA table_info("${b}")`).all()) {
    const nguon = new Map();
    for (const r of sau.prepare(`SELECT "${c.name}" AS v FROM "${b}" WHERE typeof("${c.name}") = 'text'`).all()) {
      const trung = daMat.get(r.v) ?? (r.v.length > 36 ? (r.v.match(UUID) ?? []).map((u) => daMat.get(u)).find(Boolean) : undefined)
        ?? (r.v.length > 12 ? [...r.v.matchAll(/TD[-A-Z0-9]{6,}/g)].map((m) => daMat.get(m[0])).find(Boolean) : undefined);
      if (trung) nguon.set(trung, (nguon.get(trung) ?? 0) + 1);
    }
    for (const [n, so] of nguon) thay.push({ bang: b, cot: c.name, tro_ve: n, so_dong: so });
  }
}
if (thay.length === 0) console.log("KHÔNG bảng giữ lại nào còn mang mã của dòng đã xoá.");
else { console.log("Bảng giữ lại còn mang mã của dòng đã xoá:"); console.table(thay); }
