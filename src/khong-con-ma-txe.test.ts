// ADR-0253 Đ2.7: luật X3 (nhóm Thuê xe không ghi nhà cung cấp mua lại) nhận ra nhóm Thuê xe bằng DẤU `ctl_group.is_vehicle_rental`, không so mã `TXE`.
// Chuỗi mã đó (nháy đơn lẫn nháy kép) không còn trong mã nguồn `src/`, `scripts/` — trừ tệp bài kiểm (migration nằm ngoài hai thư mục này).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(import.meta.dirname, "..");
const MA_RE = /(["'`])TXE\1/;

function* tep(dir: string): Generator<string> {
  for (const ten of readdirSync(dir)) {
    const p = join(dir, ten);
    if (statSync(p).isDirectory()) yield* tep(p);
    else yield p;
  }
}

export function tepConMaTxe(): string[] {
  const out: string[] = [];
  for (const d of ["src", "scripts"]) {
    for (const p of tep(join(ROOT, d))) {
      if (/\.test\.(ts|mjs)$/.test(p)) continue;
      if (MA_RE.test(readFileSync(p, "utf8"))) out.push(p.slice(ROOT.length + 1));
    }
  }
  return out;
}

test("ADR-0253 Đ2.7: chuỗi mã nhóm Thuê xe (nháy đơn, nháy kép) không còn trong src/, scripts/ ngoài bài kiểm", () => {
  assert.deepEqual(tepConMaTxe(), []);
});

test("tự kiểm bộ bắt: nhận cả hai kiểu nháy, không nhận chữ trơn", () => {
  assert.ok(MA_RE.test(`x === "TXE"`));
  assert.ok(MA_RE.test(`g.group_code = 'TXE'`));
  assert.ok(!MA_RE.test("nhóm Thuê xe (TXE)"));
});
