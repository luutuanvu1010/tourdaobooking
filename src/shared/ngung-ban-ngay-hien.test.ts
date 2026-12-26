// Ô chọn dịch vụ của form lập đơn ẩn dịch vụ đang «Ngừng bán theo ngày» trúng NGÀY ĐI đã chọn (ADR-0220). Chưa chọn ngày ⇒ không ẩn (máy chủ vẫn chặn ở cổng khi ghi).
import { test } from "node:test";
import assert from "node:assert/strict";
import { dangNgungBanNgay, locDichVuConBan } from "./ngung-ban-ngay-hien.ts";

const a = { code: "A", ngungBanNgay: [{ tu: "2026-12-25", den: "2027-01-05" }] };
const b = { code: "B" };

test("ngày trong khoảng (gồm hai đầu) ⇒ đang ngừng bán; ngoài khoảng, chưa có ngày, hoặc dịch vụ không có khoảng ⇒ không", () => {
  assert.deepEqual(["2026-12-24", "2026-12-25", "2027-01-05", "2027-01-06"].map((n) => dangNgungBanNgay(a, n)), [false, true, true, false]);
  assert.equal(dangNgungBanNgay(a, null), false);
  assert.equal(dangNgungBanNgay(a, ""), false);
  assert.equal(dangNgungBanNgay(b, "2026-12-30"), false);
});

test("locDichVuConBan bỏ dịch vụ ngừng bán đúng ngày đi và giữ nguyên thứ tự phần còn lại", () => {
  assert.deepEqual(locDichVuConBan([a, b], "2026-12-30").map((x) => x.code), ["B"]);
  assert.deepEqual(locDichVuConBan([a, b], "2026-12-01").map((x) => x.code), ["A", "B"]);
  assert.deepEqual(locDichVuConBan([a, b], null).map((x) => x.code), ["A", "B"]);
});

// Giả định của chủ (17/12): ngừng một ngày 13-03 ⇒ chỉ ẩn ngày đó; đoạn 13-03→17-03 ⇒ ẩn cả đoạn, 18-03 hiện lại.
test("giả định 2: ngừng bán đúng ngày 13-03 ⇒ chỉ ẩn ngày 13-03, 12-03 và 14-03 trở đi hiện lại", () => {
  const dv = { code: "A", ngungBanNgay: [{ tu: "2027-03-13", den: "2027-03-13" }] };
  assert.deepEqual(["2027-03-12", "2027-03-13", "2027-03-14", "2027-03-20"].map((n) => dangNgungBanNgay(dv, n)), [false, true, false, false]);
});

test("giả định 3: đoạn 13-03→17-03 ⇒ ẩn cả đoạn (gồm hai đầu), hiện lại từ 18-03", () => {
  const dv = { code: "A", ngungBanNgay: [{ tu: "2027-03-13", den: "2027-03-17" }] };
  assert.deepEqual(["2027-03-12", "2027-03-13", "2027-03-15", "2027-03-17", "2027-03-18"].map((n) => dangNgungBanNgay(dv, n)), [false, true, true, true, false]);
});

test("nhiều đoạn rời nhau: ẩn ở từng đoạn, hiện ở kẽ giữa", () => {
  const dv = { code: "A", ngungBanNgay: [{ tu: "2027-03-13", den: "2027-03-17" }, { tu: "2027-03-20", den: "2027-03-20" }] };
  assert.deepEqual(["2027-03-17", "2027-03-18", "2027-03-19", "2027-03-20", "2027-03-21"].map((n) => dangNgungBanNgay(dv, n)), [true, false, false, true, false]);
});
