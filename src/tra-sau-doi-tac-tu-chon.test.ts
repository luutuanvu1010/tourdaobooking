// Hình thức thanh toán đối tác được chọn khi lập đơn. ADR-0285 Đ1 (25/12/2026) thay luật «chỉ Trả sau» của ADR-0224: còn hạn mức thì tự chọn. Phần 1: route thật trên khung thử
// (tests/audit/harness.mjs) — lập mới và lưu nháp. Phần 2: luật thuần của màn Tạo đơn (`hinhThucDuocNhan`). Tên người, SĐT là GIẢ.
import { test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { seedStaff } from "../tests/audit/harness.mjs";
import { A, SUP, inDays, setup, svc } from "../tests/audit/xac-nhan-khung.mjs";
import { datQuaHan } from "../tests/audit/tra-sau-moc.mjs";

const DT = "88888888-8888-4888-8888-888888888801"; // Đối tác có hồ sơ mang vai được hưởng ⇒ bên đặt = chính hồ sơ này
const BEN = `pty-${DT}`;
const T_ZB1 = 600_000; // 2 người lớn × 300.000

type W = ReturnType<typeof setup>;
function dung(tuyChon: Record<string, unknown> = {}): W {
  const w = setup(tuyChon);
  seedStaff(w.sqlite, { id: DT, phone: "0900000021", name: "Đối Tác Hưởng", perms: ["PARTNER"] });
  return w;
}
const hanMuc = (w: W, so: number) => w.call("POST", "/api/tra-sau/han-muc", { as: SUP, body: { partyId: BEN, hanMuc: so, gioTra: 168, gioAnHan: 0, lyDo: "thử" } });
const than = (extra: Record<string, unknown> = {}) => ({ customerName: "Khách Thử", customerPhone: "0912345678", services: [svc("ZB1", inDays(3))], ...extra });
/** Lập đơn nháp. `term` vắng ⇒ thân không có khoá hình thức. Văn phòng thì kèm bên đặt BEN («Qua đối tác»). */
const lap = (w: W, as: string, term?: "PREPAID" | "CREDIT") =>
  w.call("POST", "/api/orders", { as, body: than({ ...(term ? { paymentTerm: term } : {}), ...(as === DT ? {} : { bookerPartyId: BEN }) }) });
test("ADR-0285 Đ1: đối tác còn hạn mức TỰ CHỌN — «Thanh toán ngay», bỏ trống hình thức, «Trả sau» đều 201 và giữ đúng hình thức đã gửi", async () => {
  const w = dung();
  assert.equal((await hanMuc(w, 10_000_000)).status, 201);
  for (const [term, muon] of [["PREPAID", "PREPAID"], [undefined, "PREPAID"], ["CREDIT", "CREDIT"]] as const) {
    const r = await lap(w, DT, term);
    assert.equal(r.status, 201, `${term}: ${r.text}`);
    assert.equal(r.json.order.paymentTerm, muon);
  }
});

test("ADR-0285 Đ1: lưu nháp — đối tác đổi qua lại hai hình thức; nháp cũ «Thanh toán ngay» lưu lại khi đã có hạn mức thì giữ nguyên", async () => {
  const w = dung();
  const cu = await lap(w, DT, "PREPAID");
  assert.equal(cu.status, 201, cu.text);
  assert.equal((await hanMuc(w, 10_000_000)).status, 201);
  const sua = async (o: { id: string; updatedAt: string }, extra: Record<string, unknown>) => {
    const r = await w.call("PUT", `/api/orders/${o.id}`, { as: DT, body: than({ expectedUpdatedAt: o.updatedAt, ...extra }) });
    assert.equal(r.status, 200, r.text);
    return r.json.order as { id: string; updatedAt: string; paymentTerm: string };
  };
  const giu = await sua(cu.json.order, {});
  assert.equal(giu.paymentTerm, "PREPAID", "không tự chuyển sang Trả sau");
  const sang = await sua(giu, { paymentTerm: "CREDIT" });
  assert.equal(sang.paymentTerm, "CREDIT");
  assert.equal((await sua(sang, { paymentTerm: "PREPAID" })).paymentTerm, "PREPAID");
});

test("ADR-0224 Đ2.1: đối tác vượt mức, không có hạn mức ⇒ «Thanh toán ngay» vẫn lập được", async () => {
  const w = dung();
  assert.equal((await lap(w, DT, "PREPAID")).status, 201, "không có hạn mức");
  assert.equal((await hanMuc(w, T_ZB1 - 1)).status, 201);
  const r = await lap(w, DT, "PREPAID");
  assert.equal(r.status, 201, `vượt mức: ${r.text}`);
  assert.equal(r.json.order.paymentTerm, "PREPAID");
});

test("ADR-0224 Đ2.1: đối tác có đơn quá hạn ⇒ «Thanh toán ngay» vẫn lập được", async () => {
  const w = dung();
  assert.equal((await hanMuc(w, 10_000_000)).status, 201);
  const cu = await lap(w, A, "CREDIT");
  assert.equal(cu.status, 201, cu.text);
  assert.equal((await w.call("POST", `/api/orders/${cu.json.order.id}/status`, { as: A, body: { status: "confirmed" } })).status, 200);
  datQuaHan(w.sqlite, cu.json.order.id);
  const r = await lap(w, DT, "PREPAID");
  assert.equal(r.status, 201, r.text);
});

test("ADR-0224 Đ2.2: gốc lắp ráp không tiêm cổng hạn mức (không đọc được) ⇒ đối tác vẫn lập được «Thanh toán ngay»", async () => {
  const w = dung({ khongTiemTraSau: true });
  assert.equal((await lap(w, DT, "PREPAID")).status, 201);
});

test("ADR-0224 Đ1.3: văn phòng lập «Qua đối tác» khi bên đặt dùng được Trả sau ⇒ «Thanh toán ngay» vẫn 201", async () => {
  const w = dung();
  assert.equal((await hanMuc(w, 10_000_000)).status, 201);
  const r = await lap(w, A, "PREPAID");
  assert.equal(r.status, 201, r.text);
  assert.equal(r.json.order.paymentTerm, "PREPAID");
});

// ---- Luật thuần của màn Tạo đơn (ADR-0224 Đ2.4, Đ3) --------------------------------------------------------------------------------------------------------------------
type TrangThai = "dung_duoc" | "qua_han" | "vuot" | "khong_co" | "chua_biet";
type Luat = (i: { laDoiTac: boolean; traSau: TrangThai }) => { chonDuoc: readonly ("PREPAID" | "CREDIT")[]; lyDo: string | null };
async function luat(): Promise<Luat> {
  const m = (await import("./shared/han-muc-tra-sau-hien-thi.ts")) as { hinhThucDuocNhan?: Luat };
  assert.equal(typeof m.hinhThucDuocNhan, "function", "chưa có luật thuần `hinhThucDuocNhan` ở src/shared/han-muc-tra-sau-hien-thi.ts (ADR-0224 Đ2.4)");
  return m.hinhThucDuocNhan!;
}

test("ADR-0285 Đ1: đối tác dùng được Trả sau ⇒ hai lựa chọn, không câu lý do", async () => {
  const r = (await luat())({ laDoiTac: true, traSau: "dung_duoc" });
  assert.deepEqual([[...r.chonDuoc].sort(), r.lyDo], [["CREDIT", "PREPAID"], null]);
});

test("ADR-0224 Đ3: đối tác có đơn quá hạn ⇒ chọn được «Thanh toán ngay», kèm câu lý do không số", async () => {
  const r = (await luat())({ laDoiTac: true, traSau: "qua_han" });
  assert.deepEqual([...r.chonDuoc], ["PREPAID"]);
  assert.ok(r.lyDo && !/₫|\d/.test(r.lyDo), "có câu lý do, không số");
});

test("ADR-0224 Đ3: đối tác vừa bị máy chủ báo vượt mức ⇒ hiện lại «Thanh toán ngay» kèm câu lý do", async () => {
  const r = (await luat())({ laDoiTac: true, traSau: "vuot" });
  assert.ok(r.chonDuoc.includes("PREPAID"));
  assert.ok(r.lyDo && !/₫|\d/.test(r.lyDo));
});

test("ADR-0224 Đ1.3: văn phòng có hạn mức dùng được ⇒ vẫn hai lựa chọn, như hôm nay", async () => {
  const r = (await luat())({ laDoiTac: false, traSau: "dung_duoc" });
  assert.deepEqual([...r.chonDuoc].sort(), ["CREDIT", "PREPAID"]);
  assert.equal(r.lyDo, null);
});
