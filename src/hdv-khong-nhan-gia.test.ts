// ADR-0295 C2 (chủ dự án 26/12/2026: «Với đơn theo cách ghi sổ mới, máy chủ thôi gửi giá bán và số đối tác nợ cho hướng dẫn viên») — BÀI QUÉT qua ứng dụng thật (SQLite tạm).
// Quét MỌI route GET khai trong mã (đọc từ nguồn, không liệt kê tay): điền mã đơn, mã dịch vụ vào chỗ tham số, gọi bằng hướng dẫn viên đang phụ trách, không phản hồi nào được mang giá bán, giá đại lý,
// hoa hồng, số khách đã trả đối tác hay số đối tác còn nợ. Route mới tự vào vòng quét. Tên, số là GIẢ.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { HDV, SALES, datMocSo, dichVuDau, donB, dung, dvMau, ghiThay, khoanCuoi, phuTrach, suaSoKhach, thu, xacNhanNop } from "../tests/audit/cua-ve-han-muc-khung.mjs";
import { boSoTienTrongCau, boSoTienTrongLichSu } from "./shared/an-gia-hdv.ts";

type W = Awaited<ReturnType<typeof dung>>;
const GOC = fileURLToPath(new URL("./", import.meta.url));
const tep = (d: string): string[] => readdirSync(d).flatMap((n) => { const p = join(d, n); return statSync(p).isDirectory() ? tep(p) : p.endsWith(".ts") && !p.endsWith(".test.ts") ? [p] : []; });
const ROUTE_GET = [...new Set([...tep(join(GOC, "modules")), join(GOC, "index.ts")].flatMap((f) => [...readFileSync(f, "utf8").matchAll(/route\(\s*"GET",\s*"(\/api\/[^"]+)"/g)].map((m) => m[1]!)))].sort();

/** Số không được lộ, ở dạng trần lẫn dạng có dấu chấm nghìn. */
const co = (chu: string, so: number): boolean => new RegExp(`(?<![\\d.])(?:${so}|${String(so).replace(/\B(?=(\d{3})+(?!\d))/g, "\\.")})(?!\\d|\\.\\d)`).test(chu);

/** Đơn đối tác theo luật sổ mới, đủ dấu vết tiền: giảm giá, khách đã trả đối tác, nhờ thu hộ, đối tác đã nộp một phần, hướng dẫn viên đã thu một phần, sửa số khách. */
async function don(w: W) {
  const id = await donB(w, { traLucCheckin: true, declaredDeposit: 410_000, nhoThuHo: 300_000, discount: 10_000 });
  phuTrach(w, id);
  assert.equal((await ghiThay(w, id, 211_000)).status, 201);
  assert.equal((await xacNhanNop(w, id)).status, 200);
  assert.equal((await thu(w, id, HDV, 120_000, "toi")).status, 201);
  assert.equal((await suaSoKhach(w, id, dichVuDau(w, id), { adult: 1 })).status, 200);
  assert.equal((await suaSoKhach(w, id, dichVuDau(w, id), { adult: 2 })).status, 200);
  return id;
}
const bay = async () => { const w = await dung({ checkin: true }); await datMocSo(w); const id = await don(w); return { w, id }; };

test("bài quét: không route GET nào trả giá bán, giá đại lý, số đối tác nợ của đơn theo luật sổ mới cho hướng dẫn viên đang phụ trách", async () => {
  const { w, id } = await bay();
  const no = (await w.call("GET", `/api/orders/${id}/payments`, { as: SALES })).json;
  assert.ok(no.noDoiTac.no > 0 && no.conLai > 0, "chống bài rỗng: đơn mẫu có số để lộ");
  const cam = [1_050_000, 1_040_000, 525_000, 997_500, 52_500, 410_000, 211_000, no.noDoiTac.no, no.conLai, no.phaiThu];
  assert.ok(ROUTE_GET.length > 150, `đọc được danh sách route (${ROUTE_GET.length})`);
  const dv = dichVuDau(w, id);
  const rid = khoanCuoi(w, id);
  const lo: string[] = [];
  let ok = 0;
  for (const duong of ROUTE_GET) {
    const url = duong.replace(/:receiptId/g, rid).replace(/:serviceId/g, dv).replace(/:[A-Za-z]+/g, id);
    const r = await w.call("GET", url, { as: HDV });
    if (r.status === 200) ok++;
    for (const so of cam) if (co(r.text, so)) lo.push(`GET ${duong} ⇒ ${so}`);
  }
  assert.ok(ok >= 8, `có route trả 200 thật cho hướng dẫn viên (${ok})`);
  for (const body of [{ orderIds: [id] }, { orderIds: [id], banLe: true }]) {
    const r = await w.call("POST", "/api/ledger/balances", { as: HDV, body });
    assert.equal(r.status, 200, r.text);
    for (const so of cam) if (co(r.text, so)) lo.push(`POST /api/ledger/balances ${JSON.stringify(body)} ⇒ ${so}`);
  }
  assert.deepEqual(lo, []);
});

test("việc của hướng dẫn viên không hỏng: vẫn thấy số cần thu, tiền mặt đang chờ, vẫn ghi thu; phản hồi mang cờ `chiCanThu` để màn không hiện số 0 đã cắt", async () => {
  const { w, id } = await bay();
  const d = (await w.call("GET", `/api/orders/${id}`, { as: HDV })).json;
  assert.equal(d.order.chiCanThu, true);
  assert.deepEqual(d.order.services.map((s: { name: string; pax: { adult: number }; items: unknown[] }) => [s.name, s.pax.adult, s.items.length]), [["Tour mẫu", 2, 0]]);
  assert.ok(d.history.some((e: { action: string }) => e.action === "confirmed"), "lịch sử vẫn đủ dòng");
  const ds = (await w.call("GET", "/api/orders", { as: HDV })).json.orders.find((o: { id: string }) => o.id === id);
  assert.deepEqual([ds.chiCanThu, "total" in ds], [true, false]);
  const viec = (await w.call("GET", "/api/dispatch/mine", { as: HDV })).json.assignments[0];
  assert.deepEqual([viec.orderId, "total" in viec], [id, false]);
  const tk = (await w.call("GET", `/api/orders/${id}/tien-khach`, { as: HDV })).json.tienKhach;
  assert.deepEqual([tk.canThu.canThu, tk.canThu.choXacNhan, tk.nhomKhach], [180_000, 120_000, null]);
  assert.equal((await w.call("POST", "/api/orders/can-thu", { as: HDV, body: { orderIds: [id] } })).json.canThu[id].canThu, 180_000);
  const p = (await w.call("GET", `/api/orders/${id}/payments`, { as: HDV })).json;
  assert.deepEqual([p.coTheGhiThu, p.quyenGiao, "noDoiTac" in p], [true, true, false]);
  assert.equal((await thu(w, id, HDV, 180_000, "toi")).status, 201, "vẫn ghi thu được");
});

test("biên nhận, mã QR giá bán, phần đối tác, phiếu công nợ của đơn đó: hướng dẫn viên không nhận; văn phòng như trước", async () => {
  const { w, id } = await bay();
  const ma = async (duong: string, as: string) => (await w.call("GET", `/api/orders/${id}/${duong}`, { as }));
  assert.deepEqual([(await ma("receipt", HDV)).status, (await ma("thuong-mai", HDV)).status, (await ma("cong-no-dai-ly", HDV)).status], [403, 404, 403]);
  assert.deepEqual((await ma("qr-thanh-toan", HDV)).json, { coQr: false });
  assert.deepEqual([(await ma("receipt", SALES)).status, (await ma("thuong-mai", SALES)).status], [200, 200]);
});

test("câu từ chối gửi cho hướng dẫn viên không mang số đối tác nợ", async () => {
  const { w, id } = await bay();
  for (const t of w.q("SELECT name FROM sqlite_master WHERE type='trigger' AND tbl_name='order_service'")) w.sqlite.exec(`DROP TRIGGER ${t.name}`);
  w.sqlite.prepare("UPDATE order_service SET depart_date = '2026-01-02' WHERE order_id = ?").run(id);
  assert.equal((await w.call("POST", `/api/ledger/counterparty-receipts/${khoanCuoi(w, id)}/confirm`, { as: "55555555-5555-4555-8555-555555555555", body: {} })).status, 200);
  const r = await w.call("POST", `/api/orders/${id}/delivered`, { as: HDV, body: {} });
  assert.equal(r.status, 409, r.text);
  assert.match(r.json.error.message, /[Đđ]ối tác còn nợ/);
  assert.doesNotMatch(r.json.error.message, /\d{3}/, r.json.error.message);
  assert.match((await w.call("GET", `/api/orders/${id}/payments`, { as: SALES })).json.lyDoChuaGiao.cau, /\d{3} ₫/, "văn phòng vẫn thấy số");
});

test("giữ nguyên: đơn cách ghi cũ gửi cho hướng dẫn viên; tài khoản kiêm Bán hàng ở đơn mới", async () => {
  const w = await dung({ checkin: true });
  const cu = await donB(w); // trước mốc ⇒ đơn cách cũ
  phuTrach(w, cu);
  await datMocSo(w);
  const moi = await don(w);
  const d = (await w.call("GET", `/api/orders/${cu}`, { as: HDV })).json.order;
  assert.deepEqual([d.total, d.services[0].items[0].unitPrice, "chiCanThu" in d], [1_050_000, 525_000, false]);
  assert.equal((await w.call("GET", `/api/orders/${cu}/receipt`, { as: HDV })).status, 200);
  assert.equal((await w.call("GET", `/api/orders/${cu}/payments`, { as: HDV })).json.noDoiTac.no, 997_500);
  assert.equal((await w.call("GET", "/api/dispatch/mine", { as: HDV })).json.assignments.find((a: { orderId: string }) => a.orderId === cu).total, 1_050_000);
  w.sqlite.prepare("INSERT INTO stf_permission (id, staff_id, permission_type_code, valid_from_at, created_at, updated_at) VALUES ('p-kiem', ?, 'SALES', '2026-10-01T00:00:00.000Z', '2026-10-01T00:00:00.000Z', '2026-10-01T00:00:00.000Z')").run(HDV);
  const k = (await w.call("GET", `/api/orders/${moi}`, { as: HDV })).json.order;
  assert.deepEqual([k.total > 0, "chiCanThu" in k], [true, false], "kiêm Bán hàng: theo quyền Bán hàng");
});

test("cắt số trong chữ: giữ lời, bỏ số; mẩu lịch sử có số thì bỏ mẩu, dòng thì giữ", () => {
  assert.equal(boSoTienTrongCau("Đối tác còn nợ Tour Đảo 997.500 ₫ — chờ nộp."), "Đối tác còn nợ Tour Đảo — chờ nộp.");
  assert.equal(boSoTienTrongCau("Chưa tới ngày đi (29/12/2026)."), "Chưa tới ngày đi (29/12/2026).");
  assert.deepEqual(boSoTienTrongLichSu([{ detail: "Tour mẫu: 2 → 1 khách; tạm tính 1.050.000 → 525.000 ₫ | lý do: khách bận" }, { detail: "trả trước" }, { detail: "0 ₫" }]),
    [{ detail: "Tour mẫu: 2 → 1 khách | lý do: khách bận" }, { detail: "trả trước" }, { detail: null }]);
});
void dvMau;
