// Câu dưới công tắc «Ô khách đặt cọc cho đối tác» theo việc đã đặt ngày bắt đầu cách ghi sổ mới hay chưa.
import { test } from "node:test";
import assert from "node:assert/strict";
import { cauODatCoc } from "./dat-coc-truoc.ts";

test("câu dưới công tắc «Ô khách đặt cọc»: chưa đặt ngày bắt đầu thì đúng câu bản 3.119 ở cả hai trạng thái, không nhắc cách ghi sổ mới", () => {
  assert.equal(cauODatCoc(true, false), "Đối tác ghi được tiền cọc khi tạo đơn. Đơn xác nhận thì số đó thành khoản thu tiền mặt do đối tác giữ.");
  assert.equal(cauODatCoc(false, false), "Đối tác không ghi được tiền cọc mới. Đơn nháp đã ghi trước đó vẫn giữ số và vẫn thành khoản thu khi xác nhận.");
  for (const bat of [true, false]) assert.match(cauODatCoc(bat, true), /cách ghi sổ mới/);
});
