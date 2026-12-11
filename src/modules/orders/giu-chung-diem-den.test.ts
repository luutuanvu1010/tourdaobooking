// ADR-0254 «Điều đi kèm» — bài ghim «đơn hai điểm đến nhận cùng giá trị» cho những thứ GIỮ CHUNG: ba công tắc giờ đón (ADR-0193, ADR-0227, ADR-0228) và mốc xếp xe
// (vc_dispatch_policy qua ctx.mocToiThieu). Hai lớp: (1) hành vi thật trên SQLite (tests/audit/harness.mjs) — công tắc «Bắt buộc giờ đón cho đơn đối tác» cho cùng cờ
// «cần chốt giờ» với đơn Khánh Hoà và đơn điểm đến thứ hai, ở cả hai trạng thái; (2) lưới văn bản: hàm đọc ba công tắc và mốc xếp xe KHÔNG nhận điểm đến (mở lại
// = một ADR riêng, bài này đỏ để nhắc). Không viết mã điểm đến gieo (src/diem-den-ma-gieo.test.ts).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { ADM, PARTNER, SUP, inDays, lap, leg, setup, svc } from "../../../tests/audit/xac-nhan-khung.mjs";

type W = any;
const NGAY = () => inDays(3);
const ROOT = new URL("../../../", import.meta.url).pathname;
const ma = (rel: string): string => readFileSync(`${ROOT}${rel}`, "utf8");

async function themPQ(w: W): Promise<string> {
  const tao = await w.call("POST", "/api/diem-den", { as: SUP, body: { ten: "Phú Quốc" } });
  assert.equal(tao.status, 201, tao.text);
  const d = tao.json.diemDen;
  const bat = await w.call("PUT", `/api/diem-den/${d.ma}`, { as: SUP, body: { ten: d.ten, thuTu: d.thuTu, dongThuongHieu: "", khauHieu: "", dangBat: true, expectedUpdatedAt: d.updatedAt } });
  assert.equal(bat.status, 200, bat.text);
  w.sqlite.exec("INSERT INTO catalog_item (code, name, unit, price_adult, in_sheet, first_seen_at, updated_at) VALUES ('ZPQ', 'Tour Phú Quốc', 'perPax', 300000, 1, '2026-01-01', '2026-01-01')");
  const g = await w.call("POST", "/api/catalog/groups", { as: ADM, body: { name: "Tour Phú Quốc", diemDen: d.ma } });
  assert.equal(g.status, 201, g.text);
  assert.equal((await w.call("PUT", "/api/catalog/group-assignments", { as: ADM, body: { codes: ["ZPQ"], groupCode: g.json.group.code } })).status, 200);
  return d.ma;
}
/** Đối tác lập đơn có lượt đón chưa giờ rồi gửi đơn; trả cờ «cần chốt giờ» chụp vào yêu cầu. */
async function coChotGioKhiGui(w: W, services: unknown[], extra: Record<string, unknown> = {}): Promise<number> {
  const o = await lap(w, PARTNER, services, extra);
  const r = await w.call("POST", `/api/orders/${o.id}/gui-don`, { as: PARTNER, body: {} });
  assert.equal(r.status, 201, r.text);
  return w.q("SELECT pickup_time_required c FROM ord_confirm_request WHERE order_id = ?", o.id)[0].c;
}

test("công tắc «Bắt buộc giờ đón cho đơn đối tác» (ADR-0193): đơn Khánh Hoà và đơn điểm đến thứ hai nhận CÙNG cờ, cả khi Bật lẫn khi Tắt", async () => {
  const w = setup();
  const pq = await themPQ(w);
  const kh = () => coChotGioKhiGui(w, [svc("ZB1", NGAY(), [leg(NGAY(), null)])]);
  const dpq = () => coChotGioKhiGui(w, [svc("ZPQ", NGAY(), [leg(NGAY(), null)], { catalogPriceSeen: { adult: 300000 } })], { diemDen: pq });
  assert.deepEqual([await kh(), await dpq()], [1, 1], "Bật (mặc định)");
  const tat = await w.call("POST", "/api/cai-dat/bat-buoc-gio-don", { as: SUP, body: { bat: false } });
  assert.equal(tat.status, 200, tat.text);
  assert.deepEqual([await kh(), await dpq()], [0, 0], "Tắt");
});

test("lưới: hàm đọc ba công tắc giờ đón và mốc xếp xe không nhận điểm đến (giữ chung — mở lại cần ADR riêng)", () => {
  const xn = ma("src/modules/orders/xac-nhan-repo.ts");
  for (const ten of ["anKhachBat", "docKhongNhapHanhKhach"]) assert.match(xn, new RegExp(`export async function ${ten}\\(db: D1Database, luc: string\\)`), ten);
  const tatCa = ["src/modules/orders/xac-nhan-repo.ts", "src/modules/orders/chang-hanh-khach-repo.ts", "src/modules/orders/gio-don-cai-dat.ts", "src/modules/orders/xac-nhan-route.ts", "src/modules/orders/index.ts"].map(ma).join("\n");
  for (const ten of ["docBatBuocGioDon", "docChanChuaGioSatNgay"]) {
    const goi = [...tatCa.matchAll(new RegExp(`${ten}\\(([^)]*)\\)`, "g"))].map((m) => m[1]!);
    assert.ok(goi.length > 0, `${ten}: không thấy chỗ gọi`);
    for (const g of goi) assert.doesNotMatch(g, /diemDen|destination/i, `${ten}(${g})`);
  }
  assert.match(ma("src/modules/van-chuyen/index.ts"), /export async function mocToiThieuHienHanh\(db: D1Database\): Promise<MocToiThieu \| null>/);
  assert.match(ma("src/index.ts"), /mocToiThieu: \(env\) => mocToiThieuHienHanh\(env\.DB\)/);
});
