// Kiểm dữ liệu với đơn theo luật sổ mới (ADR-0283 Đ2, ADR-0287; lát L2): bài soát đổi cùng lát với mã làm đổi nó. Đơn dấu 1 giữ số khai mà không khoản thu, có tiền mặt chờ — không báo lỗi;
// cùng dữ liệu đó ở đơn dấu 0 vẫn báo lỗi (luật cũ không bị nới).
import { test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { CHECKS } from "../scripts/audit-checks.mjs";
import { HDV, datMocSo, donB, dung, ghiThay, khoanCuoi, phuTrach, thu, xacNhanNop, xacNhanTienMat } from "../tests/audit/cua-ve-han-muc-khung.mjs";

type W = Awaited<ReturnType<typeof dung>>;
/** Số vi phạm mức lỗi theo mã, chỉ các mã khác 0. */
const viPham = (w: W): Record<string, number> => Object.fromEntries((CHECKS as any[]).filter((c) => c.level === "fail" && c.mode !== "rows").map((c) => [c.code, Number(Object.values(w.sqlite.prepare(c.sql).get() ?? { n: 0 })[0])]).filter(([, n]) => (n as number) > 0));
const dem = (w: W, code: string): number => viPham(w)[code] ?? 0;

test("đơn dấu 1 qua số khai, tiền mặt chờ rồi xác nhận, khoản nộp: không kiểm nào báo thêm lỗi", async () => {
  const w = await dung();
  const goc = viPham(w);
  await datMocSo(w);
  const id = await donB(w, { declaredDeposit: 500_000 });
  phuTrach(w, id);
  assert.deepEqual(viPham(w), goc, "vừa xác nhận");
  assert.equal((await thu(w, id, HDV, 300_000, "toi")).status, 201);
  assert.deepEqual(viPham(w), goc, "tiền mặt đang chờ");
  assert.equal((await xacNhanTienMat(w, khoanCuoi(w, id))).status, 200);
  assert.equal((await ghiThay(w, id, 697_500)).status, 201);
  assert.equal((await xacNhanNop(w, id)).status, 200);
  assert.deepEqual(viPham(w), goc, "đã xác nhận, đã nộp");
});

test("R-BIL-DC2 vẫn bắt đơn dấu 0 có số khai mà không khoản thu", async () => {
  const w = await dung();
  const id = await donB(w);
  w.sqlite.exec("DROP TRIGGER orders_declared_deposit_locked");
  const truoc = dem(w, "R-BIL-DC2");
  w.sqlite.prepare("UPDATE orders SET declared_deposit = 500000 WHERE id = ?").run(id);
  assert.equal(dem(w, "R-BIL-DC2"), truoc + 1);
});

test("R-BIL-1, R-BIL-16: đơn đã chốt mà đã thu bán lẻ khác phải thu, thiếu dòng giảm giá — đơn dấu 1 bỏ qua, đơn dấu 0 vẫn báo", async () => {
  for (const [moi, them] of [[true, 0], [false, 1]] as const) {
    const w = await dung();
    if (moi) await datMocSo(w);
    const id = await donB(w);
    const truoc = [dem(w, "R-BIL-1"), dem(w, "R-BIL-16")];
    for (const t of w.q("SELECT name FROM sqlite_master WHERE type = 'trigger' AND tbl_name = 'bil_posting'")) w.sqlite.exec(`DROP TRIGGER ${String(t.name)}`);
    const luc = new Date(Date.now() + 60_000).toISOString();
    w.sqlite.prepare("INSERT INTO bil_posting (id, kind_code, order_id, occurred_date, due_snapshot, gross_snapshot, created_at, updated_at) VALUES ('chot', 'DELIVERED', ?, ?, 1000000, 1050000, ?, ?)").run(id, luc.slice(0, 10), luc, luc);
    assert.deepEqual([dem(w, "R-BIL-1"), dem(w, "R-BIL-16")], [truoc[0]! + them, truoc[1]! + them], moi ? "dấu 1" : "dấu 0");
  }
});
