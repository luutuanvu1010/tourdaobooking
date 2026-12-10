// Migration «Nội dung trang giới thiệu» (ADR-0262): bảng dk_intro_content chỉ thêm dòng, trần độ dài lấy theo TRAN của src/shared/noi-dung-gioi-thieu.ts, dòng gieo = NOI_DUNG_GOC.
// Chèn / sửa THẲNG bằng SQL — chứng minh chặn nằm ở cơ sở dữ liệu. Mỗi ca chỉ một điều kiện sai.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { NOI_DUNG_GOC, O_NOI_DUNG, TRAN, type NoiDungGioiThieu } from "./shared/noi-dung-gioi-thieu.ts";

const DIR = new URL("../migrations/", import.meta.url);
const files = readdirSync(DIR).filter((f) => f.endsWith(".sql")).sort();
const TEP = files.filter((f) => /^\d{4}_noi_dung_trang_gioi_thieu\.sql$/.test(f));
const open = () => {
  const db = new DatabaseSync(":memory:");
  db.exec("PRAGMA foreign_keys = ON");
  for (const f of files) db.exec(readFileSync(new URL(f, DIR), "utf8"));
  return db;
};
type Row = Record<string, unknown>;
const AT = "2990-01-01T00:00:00.000Z";
let n = 0;

function chen(db: DatabaseSync, o: Partial<NoiDungGioiThieu> = {}) {
  const v = { ...NOI_DUNG_GOC, ...o };
  const cot = O_NOI_DUNG.map((x) => x.cot);
  db.prepare(`INSERT INTO dk_intro_content (id, ${cot.join(", ")}, valid_from_at, created_at, created_by, updated_at, updated_by)
    VALUES (?, ${cot.map(() => "?").join(", ")}, ?, ?, 's-sup', ?, 's-sup')`).run(`nd-${++n}`, ...O_NOI_DUNG.map((x) => v[x.khoa]), `${AT.slice(0, 20)}${String(n).padStart(3, "0")}Z`, AT, AT);
}

test("có đúng một tệp migration", () => assert.equal(TEP.length, 1));

test("dòng gieo = NOI_DUNG_GOC, không gắn người", () => {
  const db = open();
  const r = db.prepare("SELECT * FROM dk_intro_content").all() as Row[];
  assert.equal(r.length, 1);
  for (const o of O_NOI_DUNG) assert.equal(r[0]![o.cot], NOI_DUNG_GOC[o.khoa], o.cot);
  assert.equal(r[0]!.created_by, null);
});

test("chỉ thêm dòng: sửa, xoá bị chặn", () => {
  const db = open();
  assert.throws(() => db.exec("UPDATE dk_intro_content SET description = 'x'"), /dk_intro_content_append_only/);
  assert.throws(() => db.exec("DELETE FROM dk_intro_content"), /dk_intro_content_append_only/);
});

test("trần độ dài ở cơ sở dữ liệu khớp TRAN (đúng trần qua, quá một ký tự bị chặn)", () => {
  const db = open();
  const ca: [keyof NoiDungGioiThieu, number][] = [["so1", TRAN.so], ["nhan1", TRAN.nhan], ["diem1", TRAN.diem], ["moTa", TRAN.moTa]];
  for (const [k, t] of ca) {
    chen(db, { [k]: "ê".repeat(t) });
    assert.throws(() => chen(db, { [k]: "ê".repeat(t + 1) }), /CHECK constraint failed/, k);
  }
  chen(db, { tieuDeTruoc: "a".repeat(TRAN.tieuDe - 1), tieuDeSau: "." });
  assert.throws(() => chen(db, { tieuDeTruoc: "a".repeat(TRAN.tieuDe), tieuDeSau: "." }), /CHECK constraint failed/);
});

test("ô bắt buộc không được rỗng; ô được trống nhận rỗng", () => {
  const db = open();
  for (const o of O_NOI_DUNG.filter((x) => x.batBuoc && x.khoa !== "chietKhau")) assert.throws(() => chen(db, { [o.khoa]: "" }), /CHECK constraint failed/, o.cot);
  chen(db, { diem1: "", diem2: "", diem3: "", tieuDeSau: "" });
});

test("mức chiết khấu: số nguyên 1 đến 100", () => {
  const db = open();
  for (const x of [0, 101]) assert.throws(() => chen(db, { chietKhau: x }), /CHECK constraint failed/, String(x));
  assert.throws(() => chen(db, { chietKhau: 9.5 as number }), /CHECK constraint failed/);
  chen(db, { chietKhau: 100 });
});

test("không nhận xuống dòng", () => {
  const db = open();
  assert.throws(() => chen(db, { moTa: "a\nb" }), /CHECK constraint failed/);
});
