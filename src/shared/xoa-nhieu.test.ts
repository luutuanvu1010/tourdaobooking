// Luật thuần «Xoá nhiều đơn» (đặc tả 2026-12-05-xoa-nhieu-don): xoá LẦN LƯỢT, đơn bị máy chủ từ chối thì bỏ qua kèm lý do; không rõ kết quả thì dừng.
import { test } from "node:test";
import assert from "node:assert/strict";
import { TOI_DA_XOA_NHIEU, cauTongKet, chayXoaNhieu, thanLenhXoaNhieu } from "./xoa-nhieu.ts";

const don = (...ma: string[]) => ma.map((m) => ({ id: m.toLowerCase(), maDon: m }));
const loi = (status: number, code: string, message: string) => Object.assign(new Error(message), { status, code });

test("trần một lượt là 50", () => assert.equal(TOI_DA_XOA_NHIEU, 50));

test("xoá lần lượt, đơn bị từ chối bỏ qua kèm câu máy chủ; đơn giữ vé thêm lối đi", async () => {
  const goi: string[] = [];
  let dangChay = 0;
  const kq = await chayXoaNhieu(don("A", "B", "C", "D", "E"), async (id) => {
    assert.equal(++dangChay, 1, "không gửi song song");
    goi.push(id);
    await new Promise((r) => setTimeout(r, 1));
    dangChay--;
    if (id === "b") throw loi(409, "don_con_ve_mo", "Còn 1 vé đã cấp chưa đóng.");
    if (id === "c") throw loi(409, "bo_qua_don_co_tien", "Đơn đã có tiền.");
    if (id === "d") throw loi(503, "unavailable", "Chưa kiểm được.");
  });
  assert.deepEqual(goi, ["a", "b", "c", "d", "e"]);
  assert.deepEqual(kq.daXoa, ["A", "E"]);
  assert.deepEqual(kq.boQua, [
    { maDon: "B", lyDo: "Còn 1 vé đã cấp chưa đóng. Huỷ đơn trước rồi mới xoá." },
    { maDon: "C", lyDo: "Đơn đã có tiền." },
    { maDon: "D", lyDo: "Chưa kiểm được." },
  ]);
  assert.equal(kq.chuaRo, null);
  assert.deepEqual(kq.chuaThu, []);
  assert.equal(cauTongKet(kq), "Đã xoá 2 đơn. Bỏ qua 3 đơn.");
});

for (const [ten, nem] of [
  ["mất mạng", () => new TypeError("fetch failed")],
  ["máy chủ lỗi 500", () => loi(500, "error", "Có lỗi.")],
  ["lần bấm trước còn đang xử lý", () => loi(409, "dang_xu_ly", "Đang xử lý.")],
] as const) {
  test(`${ten} giữa chừng ⇒ dừng: đơn đang gửi «chưa rõ», phần sau «chưa thử»`, async () => {
    const kq = await chayXoaNhieu(don("A", "B", "C"), async (id) => { if (id === "b") throw nem(); });
    assert.deepEqual(kq.daXoa, ["A"]);
    assert.equal(kq.chuaRo, "B");
    assert.deepEqual(kq.chuaThu, ["C"]);
    assert.equal(cauTongKet(kq), "Đã xoá 1 đơn. Bỏ qua 0 đơn. Đã dừng giữa chừng.");
  });
}

test("mất quyền giữa chừng ⇒ dừng, đơn đó chưa xoá nên nằm trong «chưa thử», kèm câu máy chủ", async () => {
  const kq = await chayXoaNhieu(don("A", "B"), async () => { throw loi(403, "khong_co_quyen_xoa_nhieu", "Chỉ Toàn quyền."); });
  assert.deepEqual(kq.chuaThu, ["A", "B"]);
  assert.equal(kq.chuaRo, null);
  assert.equal(kq.viSaoDung, "Chỉ Toàn quyền.");
});

test("cổng chung từ chối (mất vai giữa chừng) ⇒ dừng, không lặp cùng một câu cho mọi đơn", async () => {
  let n = 0;
  const kq = await chayXoaNhieu(don("A", "B", "C"), async () => { n++; throw loi(403, "forbidden", "Không có quyền."); });
  assert.equal(n, 1);
  assert.deepEqual(kq.chuaThu, ["A", "B", "C"]);
});

test("M2: đơn mà lượt trước (kết quả «chưa rõ») đã xoá ⇒ máy chủ trả `da_xoa`, tính là ĐÃ XOÁ, không phải bỏ qua", async () => {
  const kq = await chayXoaNhieu(don("A", "B"), async (id) => { if (id === "a") throw loi(409, "da_xoa", "Dữ liệu này đã bị xoá"); });
  assert.deepEqual(kq.daXoa, ["A", "B"]);
  assert.deepEqual(kq.boQua, []);
  assert.equal(cauTongKet(kq), "Đã xoá 2 đơn. Bỏ qua 0 đơn.");
});

test("M2: mỗi lượt gửi thân lệnh riêng (mã lượt) ⇒ vé chống ghi trùng của lượt trước không bị dùng lại, máy chủ không phát lại «lần trước đã ghi»", () => {
  const a = thanLenhXoaNhieu("Khách huỷ", "luot-1");
  const b = thanLenhXoaNhieu("Khách huỷ", "luot-2");
  assert.deepEqual(a, { lyDo: "Khách huỷ", nhieuDon: true, luot: "luot-1" });
  assert.notEqual(JSON.stringify(a), JSON.stringify(b), "vé ADR-0094 khoá theo thân lệnh: hai lượt phải khác thân");
  assert.equal(JSON.stringify(thanLenhXoaNhieu("Khách huỷ", "luot-1")), JSON.stringify(a), "trong một lượt, gửi lại vẫn cùng thân (cùng vé)");
});

test("M3: hết phiên đăng nhập giữa chừng ⇒ dừng, giữ bảng kết quả; đơn đó và phần sau vào «chưa thử», kèm câu máy chủ", async () => {
  let n = 0;
  const kq = await chayXoaNhieu(don("A", "B", "C"), async (id) => { n++; if (id === "b") throw loi(401, "unauthenticated", "Chưa đăng nhập hoặc đã hết hạn đăng nhập."); });
  assert.equal(n, 2, "không gửi tiếp sau khi hết phiên");
  assert.deepEqual(kq.daXoa, ["A"]);
  assert.deepEqual(kq.chuaThu, ["B", "C"]);
  assert.equal(kq.chuaRo, null);
  assert.equal(kq.viSaoDung, "Chưa đăng nhập hoặc đã hết hạn đăng nhập.");
});

test("báo tiến độ trước mỗi đơn", async () => {
  const moc: string[] = [];
  await chayXoaNhieu(don("A", "B"), async () => {}, (i, n) => moc.push(`${i}/${n}`));
  assert.deepEqual(moc, ["1/2", "2/2"]);
});
