// ADR-0253 Đ1.2: mã điểm đến do máy cấp, kể cả dòng gieo (mã viết sẵn trong migration). Không tệp nào trong src/, web/, scripts/, tests/ được chứa mã đó —
// điểm đến mặc định nhận ra bằng cờ `is_default`. Bài lấy mã từ chính tệp migration lúc chạy (không viết mã ra đây).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(import.meta.dirname, "..");
const MIGRATION = join(ROOT, "migrations", "0219_diem_den.sql");
const THU_MUC = ["src", "web", "scripts", "tests"];
const BO_QUA = new Set(["node_modules", ".wrangler"]);

function* tep(dir: string): Generator<string> {
  for (const ten of readdirSync(dir)) {
    if (BO_QUA.has(ten)) continue;
    const p = join(dir, ten);
    if (statSync(p).isDirectory()) yield* tep(p);
    else yield p;
  }
}

/** Mã gieo = mã DD_ duy nhất trong câu INSERT INTO loc_destination của migration. */
export function maGieo(): string {
  const sql = readFileSync(MIGRATION, "utf8");
  const ma = new Set(sql.match(/\bDD_[A-Z]{8}\b/g) ?? []);
  assert.equal(ma.size, 1, `migration phải chứa đúng MỘT mã điểm đến gieo, thấy ${ma.size}`);
  return [...ma][0]!;
}

/** Tệp (đường dẫn tương đối) có chứa `ma`. */
export function tepChuaMa(ma: string): string[] {
  const out: string[] = [];
  for (const d of THU_MUC) for (const p of tep(join(ROOT, d))) if (readFileSync(p, "utf8").includes(ma)) out.push(p.slice(ROOT.length + 1));
  return out;
}

test("ADR-0253 Đ1.2: mã điểm đến gieo không xuất hiện trong src/, web/, scripts/, tests/", () => {
  assert.deepEqual(tepChuaMa(maGieo()), []);
});

test("tự kiểm bộ quét: tìm thấy mã khi mã có trong tệp (bài này đọc chính nó)", () => {
  assert.ok(tepChuaMa("tepChuaMa(maGieo())").includes(join("src", "diem-den-ma-gieo.test.ts")));
});
