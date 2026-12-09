// ADR-0250 Đ6 + phán quyết B3-R12 (nợ đóng ở Task 7 của kế hoạch bản 3): người KHÔNG có `party.view` VÀ không giữ quyền Đối tác (Thực tập, Hướng dẫn viên) không nhận mã, tên
// bên đặt qua BẤT KỲ phản hồi nào trả dữ liệu đơn — danh sách, chi tiết, lịch sử, lưu, sửa chuyến, sửa chặng, sửa tiền, «Đổi khách», đổi trạng thái — chỉ cờ `coBenDat`.
// Hai lớp: (1) bài QUÉT route thật (khung thử) — người bị che gọi từng route đọc / sửa đơn họ được mở, so chữ THÔ của phản hồi (mọi mã trạng thái) với tên và mã hồ sơ bên đặt;
// (2) bài TĨNH — mọi `json({ … } satisfies OrderResponse | MoneyEditResponse | OrderDetailResponse)` của orders đi qua `dtoBenDat(` (route mới thêm sau không lọt; route Thực tập
// không mở được như sửa chặng, sửa tiền vẫn được canh ở lớp này).
// Ngoài phạm vi, CHƯA che (trình điều phối ở báo cáo Task 7): `GET …/thuong-mai` trả `nguoiHuong.ten` (người hưởng = bên đặt) — bài chỉ canh MÃ hồ sơ ở route đó.
// Tên người, SĐT là GIẢ.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { A, ADM, H, INTERN, inDays, setup, svc } from "../../../tests/audit/xac-nhan-khung.mjs";

type W = ReturnType<typeof setup>;
const TEN = "Bà Tư Bí Mật";
const TEN_KHAC = "Ông Năm Kín Đáo";
const than = (ben: Record<string, unknown> = {}) => ({ customerName: "Khách Thử", customerPhone: "0912345678", services: [svc("ZB1", inDays(3))], ...ben });
const benDat = (w: W, id: string) => w.q("SELECT booker_party_id AS b FROM orders WHERE id = ?", id)[0].b as string;
const capNhat = (w: W, id: string) => w.q("SELECT updated_at AS u FROM orders WHERE id = ?", id)[0].u as string;
function canh(w: W, id: string) {
  return (nhan: string, text: string, ...ten: string[]) => {
    const ma = benDat(w, id);
    const mau = nhan.endsWith("/thuong-mai") ? ma : [...ten, ma].join("|");
    assert.doesNotMatch(text, new RegExp(mau), `${nhan} lộ bên đặt: ${text.slice(0, 300)}`);
  };
}

test("quét route — Thực tập: danh sách, chi tiết, lịch sử, biên nhận, lưu đơn mới và lưu nháp, trước / sau xác nhận và sau văn phòng «Đổi khách»", async () => {
  const w = setup();
  w.gieoCapNguoiMuaMoi();
  const r = await w.call("POST", "/api/orders", { as: INTERN, body: than({ newBooker: { fullName: TEN, phone: "0905111222" } }) });
  assert.equal(r.status, 201, r.text);
  const id = r.json.order.id as string;
  const lo = canh(w, id);
  lo("POST /api/orders", r.text, TEN);
  const doc = ["/api/orders", `/api/orders/${id}`, `/api/orders/${id}/thuong-mai`, `/api/orders/${id}/receipt`, `/api/orders/${id}/qr-thanh-toan`];
  const quet = async (giai: string, ...ten: string[]) => {
    for (const p of doc) lo(`${giai} GET ${p}`, (await w.call("GET", p, { as: INTERN })).text, ...ten);
  };
  await quet("nháp", TEN);
  const luu = await w.call("PUT", `/api/orders/${id}`, { as: INTERN, body: { ...than(), expectedUpdatedAt: capNhat(w, id) } });
  assert.equal(luu.status, 200, luu.text);
  lo("PUT /api/orders/:id", luu.text, TEN);
  const xn = await w.xacNhanDonCu(id, INTERN, A);
  assert.equal(xn.status, 200, xn.text);
  await quet("đã xác nhận", TEN);
  const doiA = await w.call("PUT", `/api/orders/${id}/booker`, { as: ADM, body: { customerName: "Khách Thử", customerPhone: "0912345678", newBooker: { fullName: TEN_KHAC, phone: "0905333444" }, expectedUpdatedAt: capNhat(w, id) } });
  assert.equal(doiA.status, 200, doiA.text);
  await quet("sau đổi khách", TEN, TEN_KHAC); // lịch sử «đổi hồ sơ khách “…” → “…”» không còn tên
  assert.equal((await w.call("GET", `/api/orders/${id}`, { as: INTERN })).json.order.coBenDat, true);
  // Đối chứng: người có party.view vẫn thấy tên bên đặt — bài không «xanh giả».
  assert.match((await w.call("GET", `/api/orders/${id}`, { as: ADM })).text, new RegExp(TEN_KHAC));
});

test("quét route — Hướng dẫn viên được giao: chi tiết, việc của tôi (route sửa chuyến / chặng / tiền không mở cho người bị che — canh bằng bài tĩnh)", async () => {
  const w = setup();
  w.gieoCapNguoiMuaMoi();
  const r = await w.call("POST", "/api/orders", { as: A, body: than({ newBooker: { fullName: TEN, phone: "0905555666" } }) });
  assert.equal(r.status, 201, r.text);
  const id = r.json.order.id as string;
  const lo = canh(w, id);
  assert.equal((await w.xacNhanDon(id, A)).status, 200);
  assert.equal((await w.call("PUT", `/api/orders/${id}/handler`, { as: A, body: { staffId: H } })).status, 200);
  const ct = await w.call("GET", `/api/orders/${id}`, { as: H });
  lo("GET chi tiết (HDV)", ct.text, TEN);
  assert.equal(ct.json.order.coBenDat, true);
  lo("GET dispatch/mine (HDV)", (await w.call("GET", "/api/dispatch/mine", { as: H })).text, TEN);
});

test("tĩnh: mọi phản hồi OrderResponse / MoneyEditResponse / OrderDetailResponse của orders đi qua dtoBenDat(", () => {
  const thuMuc = new URL("./", import.meta.url);
  const tep = readdirSync(thuMuc).filter((f) => f.endsWith(".ts") && !f.endsWith(".test.ts"));
  let dem = 0;
  for (const f of tep) {
    const src = readFileSync(new URL(f, thuMuc), "utf8");
    const re = /satisfies (OrderResponse|MoneyEditResponse|OrderDetailResponse)\b/g;
    for (let m = re.exec(src); m; m = re.exec(src)) {
      const dau = src.lastIndexOf("json({", m.index);
      assert.ok(dau >= 0, `${f}: không thấy json({ trước ${m[0]}`);
      assert.match(src.slice(dau, m.index), /dtoBenDat\(/, `${f}:${src.slice(0, m.index).split("\n").length} phản hồi ${m[1]} không qua dtoBenDat(`);
      dem++;
    }
  }
  assert.ok(dem >= 15, `quét được ${dem} phản hồi — ít bất thường, bài có thể đã hỏng`);
});
