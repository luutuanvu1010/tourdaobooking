// ADR-0295 C2 (chủ dự án 26/12/2026: «Với đơn theo cách ghi sổ mới, máy chủ thôi gửi giá bán và số đối tác nợ cho hướng dẫn viên») — BÀI QUÉT qua ứng dụng thật (SQLite tạm).
// Quét MỌI route GET khai trong mã (đọc từ nguồn, không liệt kê tay): điền mã đơn, mã dịch vụ vào chỗ tham số, gọi bằng hướng dẫn viên đang phụ trách, không phản hồi nào được mang giá bán, giá đại lý,
// hoa hồng, số khách đã trả đối tác hay số đối tác còn nợ. Route mới tự vào vòng quét. Tên, số là GIẢ.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { BEN, HDV, SALES, capHanMuc, datMocSo, dichVuDau, donB, dung, dvCoPhi, dvMau, ghiThay, khoanCuoi, phuTrach, suaSoKhach, thu, xacNhanNop } from "../tests/audit/cua-ve-han-muc-khung.mjs";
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

/** Ba ca của bài quét (người kiểm độc lập 27/12/2026 bắt ca Trả sau lọt): Trả lúc check-in đủ dấu vết, Trả sau (CREDIT), đơn có phí đưa đón. */
const CA = {
  "trả lúc check-in": async () => ({ ...(await bay()), camCung: [1_050_000, 1_040_000, 525_000, 997_500, 52_500, 410_000, 211_000] }),
  "trả sau": async () => {
    const w = await dung();
    await datMocSo(w);
    assert.equal((await capHanMuc(w, BEN, 1_100_000)).status, 201);
    const id = await donB(w, { paymentTerm: "CREDIT", discount: 10_000 });
    phuTrach(w, id);
    return { w, id, camCung: [1_050_000, 1_040_000, 525_000, 997_500, 52_500, 1_100_000, 102_500] };
  },
  "có phí đưa đón": async () => {
    const w = await dung({ phi: true });
    await datMocSo(w);
    const id = await donB(w, { discount: 10_000, declaredDeposit: 410_000 }, [dvCoPhi(35_000)]);
    phuTrach(w, id);
    return { w, id, camCung: [1_000_000, 990_000, 500_000, 1_020_000, 70_000, 35_000, 410_000] };
  },
} as const;

for (const [ten, dungCa] of Object.entries(CA)) {
  test(`bài quét (${ten}): không route GET nào, không lệnh ghi nào hướng dẫn viên gọi được, trả giá bán, giá đại lý, số đối tác nợ của đơn theo luật sổ mới`, async () => {
    const { w, id, camCung } = await dungCa();
    const vp = (await w.call("GET", `/api/orders/${id}`, { as: SALES })).json;
    const no = (await w.call("GET", `/api/orders/${id}/payments`, { as: SALES })).json;
    assert.ok(no.noDoiTac.no > 0 && no.conLai > 0, "chống bài rỗng: đơn mẫu có số để lộ");
    if (ten === "trả sau") assert.ok(vp.traSau.no > 0, "chống bài rỗng: văn phòng thấy số nợ trả sau");
    const cam = [...new Set([...camCung, no.noDoiTac.no, no.conLai, no.phaiThu, vp.order.total, vp.order.subtotal, vp.traSau?.no ?? 0].filter((n: number) => n > 0))];
    assert.ok(ROUTE_GET.length > 150, `đọc được danh sách route (${ROUTE_GET.length})`);
    const dv = dichVuDau(w, id);
    const rid = w.q("SELECT id FROM bil_payment_receipt WHERE order_id = ? LIMIT 1", id)[0]?.id ?? id;
    const lo: string[] = [];
    const soi = (ten: string, chu: string) => { for (const so of cam) if (co(chu, so)) lo.push(`${ten} ⇒ ${so}`); };
    let ok = 0;
    for (const duong of ROUTE_GET) {
      const url = duong.replace(/:receiptId/g, String(rid)).replace(/:serviceId/g, dv).replace(/:[A-Za-z]+/g, id);
      const r = await w.call("GET", url, { as: HDV });
      if (r.status === 200) ok++;
      soi(`GET ${duong}`, r.text);
    }
    assert.ok(ok >= 8, `có route trả 200 thật cho hướng dẫn viên (${ok})`);
    // Chủ dự án 27/12/2026: hướng dẫn viên không mở «Biên lai khách lẻ» (trên đó có giá bán) — route biên nhận từ chối bằng câu đang có, ở cả ba ca.
    const bn = await w.call("GET", `/api/orders/${id}/receipt`, { as: HDV });
    assert.deepEqual([bn.status, bn.json.error.code], [403, "forbidden"], bn.text);
    assert.equal((await w.call("GET", `/api/orders/${id}/receipt`, { as: SALES })).status, 200, "văn phòng vẫn mở được");
    for (const body of [{ orderIds: [id] }, { orderIds: [id], banLe: true }]) {
      const r = await w.call("POST", "/api/ledger/balances", { as: HDV, body });
      assert.equal(r.status, 200, r.text);
      soi(`POST /api/ledger/balances ${JSON.stringify(body)}`, r.text);
    }
    // Lệnh ghi hướng dẫn viên gọi được: câu từ chối lẫn phản hồi thành công đều không mang số. Thứ tự: lệnh bị từ chối trước, lệnh đổi đơn sau cùng.
    const pax = (adult: number) => ({ reason: "khách đổi ý", services: [{ id: dv, pax: { adult, child: 0, senior: 0, infant: 0 } }] });
    const GHI: [string, unknown][] = [
      ["delivered", {}], ["handler-money-edit", pax(40)], ["handler-money-edit", pax(1)], ["handler-money-edit", pax(2)],
      ["payments", { soTien: 1_000, hinhThuc: "BANK", nguoiThu: "cong_ty" }], ["payments", { soTien: 1_000, hinhThuc: "CASH", nguoiThu: "toi" }],
      ["handler-refuse", { reason: "busy" }], ["handler-cancel", { reason: "customer_request" }],
    ];
    const ma: number[] = [];
    for (const [duong, body] of GHI) {
      const r = await w.call("POST", `/api/orders/${id}/${duong}`, { as: HDV, body });
      ma.push(r.status);
      soi(`POST …/${duong} (${r.status})`, r.text);
    }
    assert.ok(ma.some((m) => m >= 400) && ma.some((m) => m < 300), `chống bài rỗng: có lệnh bị từ chối lẫn lệnh qua (${ma.join(",")})`);
    assert.deepEqual(lo, []);
  });
}

test("đơn Trả sau theo luật sổ mới: hướng dẫn viên không nhận khối `traSau` (số nợ, trạng thái hạn); văn phòng như trước", async () => {
  const { w, id } = await CA["trả sau"]();
  assert.equal("traSau" in (await w.call("GET", `/api/orders/${id}`, { as: HDV })).json, false);
  assert.equal((await w.call("GET", `/api/orders/${id}`, { as: SALES })).json.traSau.no, 997_500);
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
  // Lượt sửa 27/12 (ADR-0295 Đ-C1): danh sách Đơn hàng của hướng dẫn viên xin `banLe` ⇒ đơn cách cũ chỉ về số khách còn phải trả, không về số đối tác nợ; không xin thì dữ liệu gửi như bản 3.128.
  const so = async (body: object) => (await w.call("POST", "/api/ledger/balances", { as: HDV, body })).json;
  const le = await so({ orderIds: [cu, moi], banLe: true });
  assert.deepEqual(["noDoiTac" in le, Object.keys(le.balances), le.balances[cu].conLai], [false, [cu], 1_050_000]);
  assert.equal((await so({ orderIds: [cu, moi] })).noDoiTac[cu].no, 997_500, "đơn cách cũ, không xin banLe: giữ như 3.128");
  assert.match(readFileSync(join(GOC, "../web/orders.ts"), "utf8"), /"\/api\/ledger\/balances", \{ method: "POST", body: \{ orderIds: rows\.map\(\(r\) => r\.id\), banLe: seesOnlyAssignedOrders\(await nhanVien\) \} \}/, "màn Đơn hàng xin số bán lẻ cho người chỉ xem đơn được giao");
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
