// Lệnh thử «Xoá hẳn» trên bản sao (scripts/thu-xoa-han-tren-ban-sao.mjs, ADR-0288 Đ7): chạy THẬT trên một bản xuất dựng từ khung thử (như sao-luu.mjs tách ba tệp), ở trạng thái TRƯỚC 0243.
// Đạt khi mọi đơn ở «Dữ liệu đã xoá» của bản sao mất hẳn và đơn khác y nguyên; đầu ra không mang tên khách, số điện thoại, mã đơn.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { A, H, SUP, inDays, setup, svc } from "../tests/audit/xac-nhan-khung.mjs";

const GOC = fileURLToPath(new URL("..", import.meta.url));
const chuoi = (v: unknown) => (v === null ? "NULL" : typeof v === "number" ? String(v) : `'${String(v).replaceAll("'", "''")}'`);

test("bản sao có đơn thử ở thùng rác: xoá hẳn trọn, đơn khác không đổi, đầu ra không lộ dữ liệu", async () => {
  const w = setup();
  const ids: string[] = [];
  for (const [i, tien] of [200000, 0, 300000].entries()) {
    const r = await w.call("POST", "/api/orders", { as: A, body: { customerName: "Khách Bản Sao", customerPhone: "0912345678", services: [svc("ZB1", inDays(0))], handlerStaffId: H } });
    assert.equal(r.status, 201, r.text);
    ids.push(r.json.order.id);
    assert.equal((await w.call("POST", `/api/orders/${ids[i]}/status`, { as: A, body: { status: "confirmed" } })).status, 200);
    if (tien) assert.equal((await w.call("POST", `/api/orders/${ids[i]}/payments`, { as: A, body: { soTien: tien, hinhThuc: "CASH", nguoiThu: "toi" } })).status, 201);
  }
  for (const id of ids.slice(0, 2)) assert.equal((await w.call("POST", `/api/orders/${id}/xoa`, { as: SUP, body: { lyDo: "Đơn thử" } })).status, 200);
  // Loại khác đơn (ADR-0291): một đặc điểm không ai dùng (xoá hẳn được) và một dịch vụ còn đơn dùng (bị từ chối, vẫn ĐẠT).
  w.sqlite.exec(`INSERT INTO ctl_attribute (code, name, sort_order, active, created_at, updated_at) VALUES ('XH_BS', 'Tên Bí Mật', 1, 0, 'x', 'x');
    INSERT INTO ctl_attribute_trash (id, attribute_code, deleted_at, deleted_by, created_at, updated_at) VALUES ('t1', 'XH_BS', '2026-12-26T00:00:00.000Z', '${SUP}', 'x', 'x');
    INSERT OR REPLACE INTO catalog_override (code, hidden, updated_at, updated_by) VALUES ('ZB1', 1, 'x', '${SUP}');
    INSERT INTO ctl_service_trash (id, catalog_code, deleted_at, deleted_by, created_at, updated_at) VALUES ('t2', 'ZB1', '2026-12-26T00:00:00.000Z', '${SUP}', 'x', 'x');`);
  const tam = mkdtempSync(join(tmpdir(), "ban-sao-"));
  try {
    mkdirSync(join(tam, "d1"));
    const o = w.q("SELECT type, name, sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY rowid") as { type: string; name: string; sql: string }[];
    const bang = o.filter((x) => x.type === "table");
    const MIG = "CREATE TABLE d1_migrations (id INTEGER PRIMARY KEY, name TEXT);";
    const tenMig = (await import("node:fs")).readdirSync(join(GOC, "migrations")).filter((f) => f.endsWith(".sql")).sort();
    writeFileSync(join(tam, "d1/cau-truc.sql"), `${o.filter((x) => x.type !== "trigger").map((x) => `${x.sql};`).join("\n")}\n${MIG}\n`);
    writeFileSync(join(tam, "d1/du-lieu.sql"), [
      ...bang.flatMap((b) => w.q(`SELECT * FROM "${b.name}"`).map((r: Record<string, unknown>) => `INSERT INTO "${b.name}" (${Object.keys(r).map((k) => `"${k}"`).join(",")}) VALUES (${Object.values(r).map(chuoi).join(",")});`)),
      ...tenMig.map((m) => `INSERT INTO d1_migrations (name) VALUES ('${m}');`),
    ].join("\n"));
    writeFileSync(join(tam, "d1/trigger.sql"), o.filter((x) => x.type === "trigger").map((x) => `${x.sql};`).join("\n"));
    const r = spawnSync("node", ["scripts/thu-xoa-han-tren-ban-sao.mjs", "--thu-muc", tam], { cwd: GOC, encoding: "utf8" });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(r.stdout, /donOThungRac: 2\n/);
    assert.match(r.stdout, /daXoaHan: 2\n/);
    assert.match(r.stdout, /donKhacKhongDoi: true/);
    assert.match(r.stdout, /"dac_diem":\{"oThungRac":1,"daXoaHan":1,/);
    assert.match(r.stdout, /"dich_vu":\{"oThungRac":1,"daXoaHan":0,"conDung":\{"Còn n đơn đang dùng dịch vụ này/);
    assert.match(r.stdout, /lechMoiBang: \{\}/);
    assert.match(r.stdout, /donConLaiKhongDoiSauLoaiKhac: true/);
    assert.doesNotMatch(r.stdout, /Tên Bí Mật|Khách Bản Sao|0912345678|TD-\d/);
    // Bản sao không có đơn nào ở thùng rác: chưa thử được gì ⇒ KHÔNG được báo ĐẠT.
    const duLieu = readFileSync(join(tam, "d1/du-lieu.sql"), "utf8").split("\n").filter((d) => !/^INSERT INTO "\w+_trash"/.test(d)).join("\n");
    writeFileSync(join(tam, "d1/du-lieu.sql"), duLieu);
    const rong = spawnSync("node", ["scripts/thu-xoa-han-tren-ban-sao.mjs", "--thu-muc", tam], { cwd: GOC, encoding: "utf8" });
    assert.equal(rong.status, 1, rong.stdout);
    assert.match(rong.stdout, /chưa thử được gì[\s\S]*CHƯA ĐẠT/);
  } finally { rmSync(tam, { recursive: true, force: true }); }
});

test("lệnh thử không có đường nào tới bản chạy thật: không wrangler, không --remote, không gọi mạng", () => {
  const s = readFileSync(join(GOC, "scripts/thu-xoa-han-tren-ban-sao.mjs"), "utf8").split("\n").filter((d) => !d.trim().startsWith("//")).join("\n");
  assert.doesNotMatch(s, /wrangler|--remote|\bfetch\(|https?:/);
});
