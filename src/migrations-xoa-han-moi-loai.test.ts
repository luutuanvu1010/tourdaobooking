// Kiểm migration *_xoa_han_moi_loai.sql (ADR-0291): luật nằm ở CSDL, thử bằng SQL thẳng.
//   1. mỗi trigger dựng lại = bản cũ NGUYÊN VĂN + vế «trừ khi có vé»; đủ mọi trigger mà khai.mjs đòi; không trigger nào mất; nhật ký không nhường;
//   2. vé, sổ xoá, dấu xoá hẳn: từng cửa chặn thật;  3. `DELETE` không vé, vé của mã khác, vé của loại khác đều bị từ chối.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { KHAI } from "../scripts/xoa-han/khai.mjs";
import { dbTruoc, triggerNhuong } from "../scripts/xoa-han/sinh.mjs";

const D = new URL("../migrations/", import.meta.url);
const FILE = readdirSync(D).find((f) => f.endsWith("_xoa_han_moi_loai.sql"))!;
const TIEP = readdirSync(D).find((f) => f.endsWith("_xoa_han_moi_loai_tiep.sql"))!; // tách vì D1 không nhận tệp quá khoảng 100 KB
const ap = (db: DatabaseSync) => { for (const f of [FILE, TIEP]) db.exec(readFileSync(new URL(f, D), "utf8")); };
const cu = dbTruoc(FILE);
const moi = dbTruoc(FILE);
ap(moi);
const trig = (db: DatabaseSync) => new Map((db.prepare("SELECT name, tbl_name, sql FROM sqlite_master WHERE type = 'trigger'").all() as { name: string; tbl_name: string; sql: string }[]).map((t) => [t.name, t]));

test("1. trigger đổi đúng bằng tập máy sinh, nguyên văn cộng vế vé; không mất trigger nào; nhật ký và sổ xoá không nhường", () => {
  const a = trig(cu), b = trig(moi);
  assert.deepEqual([...a.keys()].filter((k) => !b.has(k)), []);
  const can = new Map(triggerNhuong(cu).map((t: any) => [t.name, t.moi]));
  const doi = [...a.keys()].filter((k) => a.get(k)!.sql !== b.get(k)!.sql);
  assert.deepEqual(doi.sort(), [...can.keys()].sort());
  assert.ok(doi.length > 120, `chống bài rỗng: ${doi.length}`);
  const gon = (s: string) => s.replace(/\s+/g, " ").trim();
  for (const k of doi) {
    assert.equal(b.get(k)!.sql, can.get(k), k);
    // Bỏ đúng vế thêm thì về nguyên văn bản cũ.
    const s = b.get(k)!.sql, i = s.indexOf("WHEN NOT ");
    let d = 0, j = s.indexOf("(", i);
    do { d += s[j] === "(" ? 1 : s[j] === ")" ? -1 : 0; j++; } while (d > 0);
    assert.match(s.slice(i, j), /v_aud_purge_ticket|v_stf_purge_account/, k);
    const con = s.slice(j).trimStart();
    const goc = con.startsWith("AND (") ? `${s.slice(0, i)}WHEN ${con.slice(5, con.search(/\)\nBEGIN\b/))} ${con.slice(con.search(/\)\nBEGIN\b/) + 2)}` : `${s.slice(0, i)}${con}`;
    assert.equal(gon(goc), gon(a.get(k)!.sql), k);
  }
  assert.ok(!doi.some((k) => ["audit_log", "ord_purge_log"].includes(b.get(k)!.tbl_name)));
  for (const k of ["audit_log_no_delete", "audit_log_no_update"]) assert.doesNotMatch(b.get(k)!.sql, /purge/);
});

const AT = "2026-12-26T03:00:00.000Z";
function mau(): DatabaseSync {
  const db = dbTruoc(FILE);
  ap(db);
  for (const c of ["XH_A", "XH_B"]) {
    db.prepare("INSERT INTO ctl_attribute (code, name, sort_order, active, created_at, updated_at) VALUES (?, 'Tên', 1, 1, ?, ?)").run(c, AT, AT);
    db.prepare("INSERT INTO ctl_attribute_value (code, attribute_code, name, sort_order, active, created_at, updated_at) VALUES (?, ?, 'Giá trị', 1, 1, ?, ?)").run(`${c}_V`, c, AT, AT);
    db.prepare("UPDATE ctl_attribute SET active = 0 WHERE code = ?").run(c);
  }
  db.prepare("INSERT INTO ctl_attribute_trash (id, attribute_code, deleted_at, deleted_by, created_at, updated_at) VALUES ('t', 'XH_A', ?, 's', ?, ?)").run(AT, AT, AT);
  return db;
}
const ve = (db: DatabaseSync, kind: string, code: string) => db.prepare("INSERT INTO aud_purge_ticket (kind, code, created_at, updated_at) VALUES (?, ?, 'x', 'x')").run(kind, code);
const so = (db: DatabaseSync, code = "XH_A") => db.prepare("INSERT INTO aud_purge_log (id, kind, code, purged_at, purged_by, reason, had_money, document_confirmed, row_counts, created_at, updated_at) VALUES (?, 'dac_diem', ?, 'x', 's', 'Thử', 0, 0, '{}', 'x', 'x')").run(`l-${code}`, code);

test("2. vé, dấu xoá hẳn, sổ xoá: từng cửa chặn thật", () => {
  const db = mau();
  assert.throws(() => db.exec("UPDATE ctl_attribute SET purged_at = 'x' WHERE code = 'XH_A'"), /da_xoa|xoa_han/, "không vé");
  assert.throws(() => so(db), /xoa_han_ve/, "sổ ngoài lô");
  ve(db, "dac_diem", "XH_B");
  assert.throws(() => db.exec("UPDATE ctl_attribute SET purged_at = 'x' WHERE code = 'XH_B'"), /xoa_han_khong_o_da_xoa/, "có vé nhưng chưa «Xoá»");
  ve(db, "dac_diem", "XH_A");
  assert.throws(() => db.exec("DELETE FROM aud_purge_ticket"), /xoa_han_ve/, "rút vé khi chưa ghi sổ");
  assert.throws(() => db.exec("UPDATE aud_purge_ticket SET code = 'z'"), /xoa_han_ve/);
  so(db);
  db.exec("UPDATE ctl_attribute SET purged_at = 'x', name = '—' WHERE code = 'XH_A'");
  db.exec("DELETE FROM aud_purge_ticket WHERE code = 'XH_A'");
  for (const s of ["UPDATE aud_purge_log SET reason = 'khác'", "DELETE FROM aud_purge_log"]) assert.throws(() => db.exec(s), /purge_log_append_only/);
  assert.throws(() => db.exec("UPDATE ctl_attribute SET name = 'x' WHERE code = 'XH_A'"), /da_xoa/);
  assert.throws(() => db.exec("UPDATE ctl_attribute_trash SET restored_at = 'x', restored_by = 's', restore_reason = 'Thử'"), /xoa_han_khong_khoi_phuc/);
  assert.throws(() => ve(db, "dac_diem", "XH_A"), /xoa_han_khong_o_da_xoa/, "xoá hẳn lần hai");
  assert.throws(() => db.exec("INSERT INTO ctl_attribute (code, name, sort_order, active, created_at, updated_at) VALUES ('XH_A', 'Lại', 1, 1, 'x', 'x')"), /UNIQUE/, "mã đã xoá hẳn không cấp lại");
});

test("3. DELETE: không vé, vé mã khác, vé loại khác đều bị từ chối; đúng vé thì qua và chỉ qua đúng dòng", () => {
  const db = mau();
  const xoa = (c: string) => db.prepare("DELETE FROM ctl_attribute_value WHERE attribute_code = ?").run(c);
  assert.throws(() => xoa("XH_A"), /ctl_append_only/);
  ve(db, "dich_vu", "XH_A");
  assert.throws(() => xoa("XH_A"), /ctl_append_only/, "vé loại khác");
  ve(db, "dac_diem", "XH_B");
  assert.throws(() => xoa("XH_A"), /ctl_append_only/, "vé mã khác");
  ve(db, "dac_diem", "XH_A");
  assert.equal(Number(xoa("XH_A").changes), 1);
});

test("4. bảng gốc của mọi loại có đủ ba cửa mới, bảng dấu có cửa chặn khôi phục", () => {
  const b = trig(moi);
  for (const k of Object.values(KHAI) as any[]) for (const t of [`${k.goc}_xoa_han_can_ve`, `${k.goc}_xoa_han_chen`, `${k.goc}_xoa_han_dong_cung`, `${k.dau}_xoa_han_khong_khoi_phuc`]) assert.ok(b.has(t), t);
});
