// Dựng tệp SQL «Xoá hẳn» từng loại của mỗi module từ `khai.mjs` (ADR-0291).
//   node scripts/xoa-han/sinh.mjs                       ghi lại src/modules/<m>/xoa-han-loai-repo.ts
//   node scripts/xoa-han/sinh.mjs --migration <số>      dựng hai migration liền số (CHỈ khi chúng chưa áp lên bản chạy thật); tách hai tệp vì D1 không nhận tệp quá khoảng 100 KB
import { readFileSync, readdirSync, rmSync, existsSync, writeFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";
import { KHAI, THU_TU_MODULE } from "./khai.mjs";

const GOC = new URL("../../", import.meta.url);
export const veCua = (loai) => `IN (SELECT code FROM v_aud_purge_ticket WHERE kind = '${loai}')`;
const dem = (dk) => dk.replaceAll("{x}", "= ?1");
const xoa = (dk, loai) => dk.replaceAll("{x}", veCua(loai));
export const duongDan = (m) => `src/modules/${m}/xoa-han-loai-repo.ts`;

/** Module có phần ở loại nào, theo thứ tự chạy trong lô (module chủ cuối cùng). */
export const thuTuCua = (loai) => [...THU_TU_MODULE.filter((m) => m !== KHAI[loai].module), KHAI[loai].module];

export function tepModule(m) {
  const cau = [], xuat = [];
  const them = (ten, sql) => { const bien = ten.toUpperCase(); cau.push(`const ${bien} = defineSql(${JSON.stringify(m)}, ${JSON.stringify(ten)}, ${JSON.stringify(sql)});`); return bien; };
  for (const [loai, k] of Object.entries(KHAI)) {
    const rieng = k.rieng.filter((r) => r[0] === m), chan = k.chan.filter((c) => c[0] === m), bo = (k.boTro ?? []).filter((b) => b[0] === m);
    const dong = (k.chanDong ?? []).filter((c) => c[0] === m), rn = (k.rongNgoai ?? []).filter((c) => c[0] === m);
    const chu = k.module === m;
    if (!rieng.length && !chan.length && !bo.length && !chu && !dong.length && !rn.length) continue;
    const p = [];
    if (rieng.length) {
      const d = rieng.map((r) => `(SELECT count(*) FROM ${r[1]} WHERE ${dem(r[2])})`);
      p.push(`dem: ${them(`xoa_han_loai_${loai}_dem`, `SELECT ${rieng.map((r, i) => `${d[i]} AS ${r[1]}`).join(", ")}`)}`);
      p.push(`gac: ${them(`xoa_han_loai_${loai}_gac`, `SELECT json_extract('{}', 'xoa_han_so_dong_doi') WHERE ${d.join(" + ")} <> ?2`)}`);
      const tep = rieng.filter((r) => r[3]?.tep);
      if (tep.length) p.push(`tep: [${tep.map((r) => { const [kho, cot, them2] = r[3].tep; return `{ kho: "${kho}", sql: ${them(`xoa_han_loai_${loai}_tep_${r[1]}`, `SELECT DISTINCT ${cot} AS khoa FROM ${r[1]} WHERE ${cot} IS NOT NULL AND ${them2 ? `${them2} AND ` : ""}${dem(r[2])}`)} }`; }).join(", ")}]`);
      p.push(`xoa: [${rieng.map((r) => them(`xoa_han_loai_${loai}__${r[1]}`, `DELETE FROM ${r[1]} WHERE ${xoa(r[3]?.xoaDk ?? r[2], loai)}`)).join(", ")}]`);
    }
    if (dong.length) {
      const [, bang, khoa, dk] = dong[0];
      p.push(`chanDong: ${them(`xoa_han_loai_${loai}_chan_dong`, `SELECT (SELECT count(*) FROM ${bang} WHERE ${dem(dk)}) AS ${khoa}`)}`);
      p.push(`gacChanDong: ${them(`xoa_han_loai_${loai}_gac_chan_dong`, `SELECT json_extract('{}', 'xoa_han_con_dung') WHERE EXISTS (SELECT 1 FROM ${bang} WHERE ${dem(dk)})`)}`);
    }
    if (rn.length) p.push(`rong: [${rn.map(([, b, cot, set]) => them(`xoa_han_loai_${loai}_rong_${b}`, `UPDATE ${b} SET ${set} WHERE ${cot} ${veCua(loai)}`)).join(", ")}]`);
    if (chan.length) {
      const theo = new Map();
      for (const [, bang, khoa, dk, cot] of chan) theo.set(khoa, [...(theo.get(khoa) ?? []), [bang, dk, cot]]);
      // Mỗi câu báo một số: đếm đơn vị người dùng hiểu (đơn, chuyến) khi có cột gom; nhiều bảng cùng câu thì lấy số lớn nhất, không cộng trùng.
      const so = [...theo].map(([khoa, ds]) => { const c = ds.map(([b, dk, cot]) => `(SELECT count(${cot ? `DISTINCT ${cot}` : "*"}) FROM ${b} WHERE ${dem(dk)})`); return [khoa, c.length > 1 ? `max(${c.join(", ")})` : c[0]]; });
      p.push(`chan: ${them(`xoa_han_loai_${loai}_chan`, `SELECT ${so.map(([khoa, c]) => `${c} AS ${khoa}`).join(", ")}`)}`);
      p.push(`gacChan: ${them(`xoa_han_loai_${loai}_gac_chan`, `SELECT json_extract('{}', 'xoa_han_con_dung') WHERE ${chan.map((c) => `EXISTS (SELECT 1 FROM ${c[1]} WHERE ${dem(c[3])})`).join(" OR ")}`)}`);
    }
    if (bo.length) p.push(`boTro: [${bo.map(([, b, cot, dk]) => them(`xoa_han_loai_${loai}_bo_tro_${b}`, `UPDATE ${b} SET ${cot} = NULL WHERE ${xoa(dk, loai)}`)).join(", ")}]`);
    if (chu) {
      p.push(`doc: ${them(`xoa_han_loai_${loai}_doc`, `SELECT g.${k.khoa} AS ma FROM ${k.goc} g JOIN ${k.dau} t ON t.${k.cotDau} = g.${k.khoa} AND t.restored_at IS NULL WHERE g.${k.khoa} = ?1 AND g.purged_at IS NULL`)}`);
      p.push(`rong: [${[...(k.rongKem ?? []).map(([b, cot, set]) => them(`xoa_han_loai_${loai}_rong_${b}`, `UPDATE ${b} SET ${set} WHERE ${cot} ${veCua(loai)}`)),
        them(`xoa_han_loai_${loai}_rong`, `UPDATE ${k.goc} SET purged_at = ?1, ${k.rong} WHERE ${k.khoa} ${veCua(loai)}`)].join(", ")}]`);
      p.push(`gacXong: ${them(`xoa_han_loai_${loai}_gac_xong`, `SELECT json_extract('{}', 'xoa_han_chua_ghi_rong') WHERE NOT EXISTS (SELECT 1 FROM ${k.goc} WHERE ${k.khoa} = ?1 AND purged_at = ?2)`)}`);
      if (k.tien) p.push(`tien: ${them(`xoa_han_loai_${loai}_tien`, `SELECT count(*) AS n FROM ${k.tien[1]} WHERE ${dem(k.tien[2])}`)}`);
    }
    xuat.push(`  ${loai}: { ${p.join(", ")} },`);
  }
  if (!xuat.length) return null;
  return `// MÁY SINH từ scripts/xoa-han/khai.mjs (ADR-0291): đừng sửa tay, sửa khai.mjs rồi chạy \`node scripts/xoa-han/sinh.mjs\` (bài src/xoa-han-loai-khai.test.ts so lại).
// Phần của ${m} trong lệnh «Xoá hẳn» từng loại ở «Dữ liệu đã xoá». Câu xoá, câu ghi rỗng KHÔNG nhận mã: chỉ chạm dòng của bản ghi đang có vé (\`v_aud_purge_ticket\`).
import { defineSql } from "../../shared/sql-registry.ts";
import type { PhanLoaiXoaHan } from "../../shared/xoa-han-loai-sql.ts";

${cau.join("\n")}

export const xoaHanLoai: PhanLoaiXoaHan = {
${xuat.join("\n")}
};
`;
}

// ---- migration ----
const DAU_VET = "created_at TEXT NOT NULL,\n  created_by TEXT,\n  updated_at TEXT NOT NULL,\n  updated_by TEXT";
/** Điều kiện nhường của MỘT dòng ở bảng `b`: dòng đó thuộc phần xoá (hay phần bỏ con trỏ) của một bản ghi đang có vé. */
const theoDong = (b, ds) => `EXISTS (SELECT 1 FROM ${b} WHERE rowid = OLD.rowid AND (${ds.map(([loai, dk]) => `(${xoa(dk, loai)})`).join(" OR ")}))`;
export function dieuKienNhuong() {
  const xoaB = new Map(), suaB = new Map();
  const day = (m, b, v) => m.set(b, [...(m.get(b) ?? []), v]);
  for (const [loai, k] of Object.entries(KHAI)) {
    for (const r of k.rieng) day(xoaB, r[1], [loai, r[3]?.xoaDk ?? r[2]]);
    for (const b of k.boTro ?? []) day(suaB, b[1], [loai, b[3]]);
    for (const [, b, cot] of k.rongNgoai ?? []) day(suaB, b, [loai, `${cot} {x}`]);
    for (const [b, cot] of k.rongKem ?? []) day(suaB, b, [loai, `${cot} {x}`]);
    day(suaB, k.goc, [loai, null]);
  }
  const gop = (b, ds) => {
    const goc = ds.filter((d) => d[1] === null).map(([loai]) => `EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = '${loai}' AND ve.code = OLD.${KHAI[loai].khoa})`);
    const dong = ds.filter((d) => d[1] !== null);
    const ra = [...goc, ...(dong.length ? [theoDong(b, dong)] : [])];
    return ra.length > 1 ? `(${ra.join(" OR ")})` : ra[0];
  };
  return { xoa: new Map([...xoaB].map(([b, d]) => [b, gop(b, d)])), sua: new Map([...suaB].map(([b, d]) => [b, gop(b, d)])) };
}
/** Thêm vế «trừ khi có vé» vào một trigger, giữ nguyên văn phần còn lại. */
export function themVe(sql, dk) {
  const che = sql.replace(/'(?:[^']|'')*'|--[^\n]*/g, (s) => "~".repeat(s.length));
  const i = che.search(/\bBEGIN\b/), dau = sql.slice(0, i), than = sql.slice(i);
  const w = che.slice(0, i).search(/\bWHEN\b/);
  return w < 0 ? `${dau.trimEnd()}\nWHEN NOT ${dk}\n${than}` : `${dau.slice(0, w)}WHEN NOT ${dk}\n  AND (${dau.slice(w + 4).trim()})\n${than}`;
}
/** Trigger phải nhường: chặn xoá ở bảng có dòng bị xoá; mọi trigger lúc sửa ở bảng gốc, bảng ghi rỗng kèm và bảng bị bỏ con trỏ (trừ trigger kiểm kiểu số của tiền). */
export function triggerNhuong(db) {
  const { xoa: x, sua: s } = dieuKienNhuong();
  return db.prepare("SELECT name, tbl_name, sql FROM sqlite_master WHERE type = 'trigger' ORDER BY rowid").all().flatMap((t) => {
    if (/^goc_/.test(t.name)) return []; // tài khoản gốc: không lệnh nào được nhường (ADR-0270; Phần B mục 4 của đề xuất sửa luật)
    const dau = t.sql.replace(/\s+/g, " ").split(/\bBEGIN\b/)[0];
    const dk = /\bBEFORE DELETE\b/.test(dau) ? x.get(t.tbl_name) : /\b(BEFORE|AFTER) UPDATE\b/.test(dau) && !/_money_integer_/.test(t.name) ? s.get(t.tbl_name) : undefined;
    return dk ? [{ ...t, moi: themVe(t.sql, dk) }] : [];
  });
}
export function dbTruoc(tep) {
  const D = new URL("migrations/", GOC), db = new DatabaseSync(":memory:");
  db.exec("PRAGMA foreign_keys = OFF");
  for (const f of readdirSync(D).filter((f) => f.endsWith(".sql") && f < tep).sort()) db.exec(readFileSync(new URL(f, D), "utf8"));
  return db;
}
function dungMigration(so) {
  const tep = `${so}_xoa_han_moi_loai.sql`, db = dbTruoc(tep), trg = triggerNhuong(db), ra = [];
  // Nửa sau (trigger của van-chuyen, dang-ky, orders, billing) sang tệp thứ hai. Giữa hai tệp không lệnh nào chạy được: mã cũ không biết vé, mã mới triển khai sau cả hai.
  const sau = (t) => /^(vc|dk|ord|bil)_/.test(t.tbl_name);
  ra.push(`-- Migration ${tep.slice(0, 4)} — «Xoá hẳn» mọi loại trong «Dữ liệu đã xoá» (ADR-0291; Hiến pháp v6.0.0 N5 phần Ranh giới, Hiến chương v4.0.0 5.5 ở kho luật gốc). Nối tiếp 0243 (đơn).
-- DỰNG BẰNG MÁY: scripts/xoa-han/sinh.mjs từ scripts/xoa-han/khai.mjs. Trước khi gộp: soát số migration với main; main đã đổi trigger nào ở phần (4) thì dựng lại.
--
-- (1) VÉ \`aud_purge_ticket\` (loại, mã): chèn ở đầu lô, rút ở cuối cùng lô; không cấp cho bản ghi đã có dòng sổ xoá, không rút khi chưa ghi sổ. Ngoài lô không bao giờ còn vé (R-XH-1).
--     Bảng đặt ở module nhật ký (audit) vì mọi module đều đã được phép đọc view của nó; điều kiện «đang ở dữ liệu đã xoá» vì vậy nằm ở trigger của từng bảng gốc (\`*_xoa_han_can_ve\`).
-- (2) SỔ XOÁ \`aud_purge_log\`: chỉ thêm; loại, mã, ai, lúc nào, lý do, số dòng theo bảng. Không tên, không số tiền.
-- (3) \`purged_at\` ở ${Object.keys(KHAI).length} bảng gốc: dòng ở lại chỉ còn mã và giá trị giữ chỗ; dấu «đã xoá» vẫn mở nên mọi đường đọc tiếp tục lọc. \`aud_purge_file\`: hàng chờ gỡ tệp khỏi kho.
-- (4) ${trg.length} trigger dựng lại NGUYÊN VĂN, chỉ thêm vế «trừ khi có vé», một phần ở tệp số liền sau (bài src/migrations-xoa-han-moi-loai.test.ts). \`audit_log\` KHÔNG nhường.
`);
  ra.push(`CREATE TABLE aud_purge_ticket (
  kind TEXT NOT NULL,
  code TEXT NOT NULL,
  ${DAU_VET},
  PRIMARY KEY (kind, code)
);
CREATE TABLE aud_purge_log (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (length(trim(kind)) > 0),
  code TEXT NOT NULL CHECK (length(trim(code)) > 0),
  purged_at TEXT NOT NULL,
  purged_by TEXT NOT NULL,
  reason TEXT NOT NULL CHECK (length(trim(reason)) > 0),
  had_money INTEGER NOT NULL CHECK (had_money IN (0, 1)),
  document_confirmed INTEGER NOT NULL CHECK (document_confirmed IN (0, 1)),
  row_counts TEXT NOT NULL CHECK (json_valid(row_counts) AND json_type(row_counts) = 'object'),
  ${DAU_VET},
  UNIQUE (kind, code),
  CHECK (had_money = 0 OR document_confirmed = 1)
);
CREATE TABLE aud_purge_file (
  id TEXT PRIMARY KEY,
  bucket TEXT NOT NULL,
  storage_key TEXT NOT NULL,
  r2_deleted_at TEXT,
  ${DAU_VET},
  UNIQUE (bucket, storage_key)
);
CREATE VIEW v_aud_purge_ticket AS SELECT kind, code FROM aud_purge_ticket;
-- Khoá tệp đã xếp hàng chờ gỡ: câu xoá dòng ảnh của giấy tờ chỉ chạm đúng ảnh vừa xếp trong lô.
CREATE VIEW v_aud_purge_file AS SELECT bucket, storage_key FROM aud_purge_file;
-- Tài khoản của người đang có vé «Xoá hẳn» hồ sơ: câu xoá của các module giữ dữ liệu theo tài khoản đọc view này.
CREATE VIEW v_stf_purge_account AS SELECT s.id AS staff_id FROM staff s JOIN v_aud_purge_ticket ve ON ve.kind = 'ho_so' AND ve.code = s.party_id;

CREATE TRIGGER aud_purge_ticket_once BEFORE INSERT ON aud_purge_ticket WHEN EXISTS (SELECT 1 FROM aud_purge_log l WHERE l.kind = NEW.kind AND l.code = NEW.code)
BEGIN SELECT RAISE(ABORT, 'xoa_han_khong_o_da_xoa: bản ghi đã xoá hẳn'); END;
CREATE TRIGGER aud_purge_ticket_no_update BEFORE UPDATE ON aud_purge_ticket BEGIN SELECT RAISE(ABORT, 'xoa_han_ve: vé xoá không sửa'); END;
CREATE TRIGGER aud_purge_ticket_close_when_done BEFORE DELETE ON aud_purge_ticket WHEN NOT EXISTS (SELECT 1 FROM aud_purge_log l WHERE l.kind = OLD.kind AND l.code = OLD.code)
BEGIN SELECT RAISE(ABORT, 'xoa_han_ve: chưa ghi sổ xoá'); END;
CREATE TRIGGER aud_purge_log_needs_ticket BEFORE INSERT ON aud_purge_log WHEN NOT EXISTS (SELECT 1 FROM aud_purge_ticket t WHERE t.kind = NEW.kind AND t.code = NEW.code)
BEGIN SELECT RAISE(ABORT, 'xoa_han_ve: sổ xoá chỉ ghi trong lô xoá hẳn'); END;
CREATE TRIGGER aud_purge_log_no_update BEFORE UPDATE ON aud_purge_log BEGIN SELECT RAISE(ABORT, 'purge_log_append_only: sổ xoá không sửa được'); END;
CREATE TRIGGER aud_purge_log_no_delete BEFORE DELETE ON aud_purge_log BEGIN SELECT RAISE(ABORT, 'purge_log_append_only: sổ xoá không xoá được'); END;
CREATE TRIGGER aud_purge_file_one_way BEFORE UPDATE ON aud_purge_file
WHEN NEW.id IS NOT OLD.id OR NEW.bucket IS NOT OLD.bucket OR NEW.storage_key IS NOT OLD.storage_key OR OLD.r2_deleted_at IS NOT NULL OR NEW.r2_deleted_at IS NULL
BEGIN SELECT RAISE(ABORT, 'purge_file_one_way: hàng chờ gỡ tệp chỉ đóng dấu đã gỡ một lần'); END;
CREATE TRIGGER aud_purge_file_no_delete BEFORE DELETE ON aud_purge_file BEGIN SELECT RAISE(ABORT, 'purge_file_no_delete: hàng chờ gỡ tệp không xoá dòng'); END;
`);
  for (const k of Object.values(KHAI)) ra.push(`ALTER TABLE ${k.goc} ADD COLUMN purged_at TEXT;`);
  ra.push("ALTER TABLE staff ADD COLUMN purged_at TEXT;");
  ra.push("");
  // Trigger cũ dựng lại TRƯỚC, ba cửa mới của bảng gốc SAU.
  const dungLai = (ds) => ds.map((t) => `DROP TRIGGER ${t.name};\n${t.moi};`);
  ra.push(...dungLai(trg.filter((t) => !sau(t))));
  ra.push("");
  for (const [loai, k] of Object.entries(KHAI)) {
    ra.push(`CREATE TRIGGER ${k.goc}_xoa_han_can_ve BEFORE UPDATE OF purged_at ON ${k.goc}
WHEN NEW.purged_at IS NOT OLD.purged_at AND (OLD.purged_at IS NOT NULL OR NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = '${loai}' AND ve.code = OLD.${k.khoa})
  OR NOT EXISTS (SELECT 1 FROM ${k.dau} t WHERE t.${k.cotDau} = OLD.${k.khoa} AND t.restored_at IS NULL))
BEGIN SELECT RAISE(ABORT, 'xoa_han_khong_o_da_xoa: dấu đã xoá hẳn chỉ ghi một lần, khi có vé và bản ghi đang ở dữ liệu đã xoá'); END;
CREATE TRIGGER ${k.goc}_xoa_han_chen BEFORE INSERT ON ${k.goc} WHEN NEW.purged_at IS NOT NULL
BEGIN SELECT RAISE(ABORT, 'xoa_han_ve: dòng mới không mang dấu đã xoá hẳn'); END;
CREATE TRIGGER ${k.goc}_xoa_han_dong_cung BEFORE UPDATE ON ${k.goc} WHEN OLD.purged_at IS NOT NULL
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;
CREATE TRIGGER ${k.dau}_xoa_han_khong_khoi_phuc BEFORE UPDATE OF restored_at ON ${k.dau} WHEN EXISTS (SELECT 1 FROM ${k.goc} g WHERE g.${k.khoa} = OLD.${k.cotDau} AND g.purged_at IS NOT NULL)
BEGIN SELECT RAISE(ABORT, 'xoa_han_khong_khoi_phuc: bản ghi đã xoá hẳn, không khôi phục được'); END;`);
  }
  // Tài khoản: ghi rỗng chỉ cùng lô xoá hẳn hồ sơ, khi đã ngưng và đang ở dữ liệu đã xoá; sau đó đông cứng, không khôi phục.
  ra.push(`CREATE TRIGGER staff_xoa_han_can_ve BEFORE UPDATE OF purged_at ON staff
WHEN NEW.purged_at IS NOT OLD.purged_at AND (OLD.purged_at IS NOT NULL OR OLD.active <> 0 OR NOT EXISTS (SELECT 1 FROM v_aud_purge_ticket ve WHERE ve.kind = 'ho_so' AND ve.code = OLD.party_id)
  OR NOT EXISTS (SELECT 1 FROM stf_staff_trash t WHERE t.staff_id = OLD.id AND t.restored_at IS NULL) OR EXISTS (SELECT 1 FROM v_stf_tai_khoan_goc g WHERE g.staff_id = OLD.id))
BEGIN SELECT RAISE(ABORT, 'xoa_han_khong_o_da_xoa: chỉ ghi rỗng tài khoản đã ngưng, đang ở dữ liệu đã xoá, không phải tài khoản gốc'); END;
CREATE TRIGGER staff_xoa_han_chen BEFORE INSERT ON staff WHEN NEW.purged_at IS NOT NULL
BEGIN SELECT RAISE(ABORT, 'xoa_han_ve: dòng mới không mang dấu đã xoá hẳn'); END;
CREATE TRIGGER staff_xoa_han_dong_cung BEFORE UPDATE ON staff WHEN OLD.purged_at IS NOT NULL
BEGIN SELECT RAISE(ABORT, 'da_xoa: Dữ liệu này đã bị xoá'); END;
CREATE TRIGGER stf_staff_trash_xoa_han_khong_khoi_phuc BEFORE UPDATE OF restored_at ON stf_staff_trash WHEN EXISTS (SELECT 1 FROM staff g WHERE g.id = OLD.staff_id AND g.purged_at IS NOT NULL)
BEGIN SELECT RAISE(ABORT, 'xoa_han_khong_khoi_phuc: tài khoản đã xoá hẳn, không khôi phục được'); END;`);
  const so2 = String(Number(so) + 1).padStart(4, "0");
  return { [tep]: ra.join("\n") + "\n", [`${so2}_xoa_han_moi_loai_tiep.sql`]: `-- Migration ${so2} — phần tiếp của ${so} (ADR-0291): dựng lại ${trg.filter(sau).length} trigger của van-chuyen, dang-ky, orders, billing, NGUYÊN VĂN cộng vế «trừ khi có vé».\n-- Tách tệp vì D1 không nhận một tệp quá khoảng 100 KB. DỰNG BẰNG MÁY: scripts/xoa-han/sinh.mjs.\n\n${dungLai(trg.filter(sau)).join("\n")}\n` };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const i = process.argv.indexOf("--migration");
  if (i > 0) for (const [tep, sql] of Object.entries(dungMigration(process.argv[i + 1]))) writeFileSync(new URL(`migrations/${tep}`, GOC), sql);
  for (const m of readdirSync(new URL("src/modules/", GOC))) {
    const s = tepModule(m), u = new URL(duongDan(m), GOC);
    if (s) writeFileSync(u, s); else if (existsSync(u)) rmSync(u);
  }
}
