// Bài nối dây: hộp «Ảnh gửi khách» KHÔNG tự mở sau khi lập đơn (`?moi=1`) và sau «Gửi đơn» (nhập PR 14 của kho nhóm Tdbooking, 26/12/2026).
// Người dùng tự bấm «Xem ảnh gửi khách». Bài đọc mã nguồn giao diện (không chạy trình duyệt): đỏ khi ai đó nối lại lời gọi tự mở.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const doc = (duongDan: string): string => readFileSync(new URL(duongDan, import.meta.url), "utf8");
const trangDon = doc("../web/order.ts");
const buocXacNhan = doc("../web/xac-nhan-don-ui.ts");

test("trang đơn: tham số `moi=1` chỉ bị bỏ khỏi địa chỉ, không còn cờ tự mở hộp ảnh", () => {
  assert.doesNotMatch(trangDon, /autoOpenConfirmation/);
  assert.match(trangDon, /searchParams\.delete\("moi"\)/);
});

test("trang đơn: `openConfirmation` chỉ được gọi từ nút bấm, không gọi thẳng trong lúc tải đơn", () => {
  const goiThang = trangDon.split("\n").filter((dong) => /(^|[^\w.])openConfirmation\(\)/.test(dong) && !/function openConfirmation/.test(dong) && !/addEventListener|=>\s*(void\s+)?openConfirmation\(\)/.test(dong));
  assert.deepEqual(goiThang, []);
});

test("bước xác nhận: «Gửi đơn» xong không mở hộp ảnh; bối cảnh không còn hàm `moAnhXacNhan`", () => {
  assert.doesNotMatch(buocXacNhan, /moAnhXacNhan/);
  assert.doesNotMatch(trangDon, /moAnhXacNhan/);
});
