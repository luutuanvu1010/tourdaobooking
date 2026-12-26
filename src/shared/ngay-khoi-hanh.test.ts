// Đơn MỚI (ADR-0293 Đ2): ngày đã chọn không ở quá khứ; chưa chọn ngày thì vẫn lưu nháp được. Ngày "YYYY-MM-DD" giờ VN, so chuỗi.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { CAU_NGAY_KHOI_HANH_QUA_KHU, loiNgayKhoiHanhDonMoi } from "./ngay-khoi-hanh.ts";

const HOM_NAY = "2027-03-13";

test("chưa chọn ngày ⇒ không lỗi (nháp chưa có ngày vẫn lưu được)", () => {
  for (const v of [null, undefined, "", "  "]) assert.equal(loiNgayKhoiHanhDonMoi(v, HOM_NAY), null);
});

test("ngày quá khứ ⇒ báo lỗi; hôm nay và tương lai ⇒ hợp lệ", () => {
  for (const v of ["2027-03-12", "2026-12-31"]) assert.equal(loiNgayKhoiHanhDonMoi(v, HOM_NAY), CAU_NGAY_KHOI_HANH_QUA_KHU);
  for (const v of ["2027-03-13", "2027-03-14"]) assert.equal(loiNgayKhoiHanhDonMoi(v, HOM_NAY), null);
});

test("form: chỉ xét đơn mới (đơn cũ có ngày đã qua vẫn sửa được), tính lại hôm nay lúc bấm lưu", () => {
  const form = readFileSync(new URL("../../web/order-form.ts", import.meta.url), "utf8");
  assert.match(form, /const loiNgay = editId \? null : loiNgayKhoiHanhDonMoi\(orderDate, vnToday\(new Date\(\)\)\);/);
  assert.match(form, /if \(loiNgay\) \{\n\s*lines\.push\(loiNgay\);\n\s*focusables\.push\(orderDateEl\);\n\s*\}/, "có lỗi thì chặn lưu và đưa tới ô ngày");
  assert.match(form, /some\(\(c\) => c\.giaTheoNgay \|\| c\.ngungBanNgay\)\) veLaiOChon\(\);/, "đổi ngày thì vẽ lại ô chọn");
  assert.equal((form.match(/\n\s*veLaiOChon\(\);/g) ?? []).length, 2, "vẽ lại sau khi nạp thẻ (nháp tạm, sửa đơn) và sau khi tải danh mục");
  assert.match(form, /if \(!editId\) orderDateEl\.min = vnToday\(new Date\(\)\);/);
  assert.match(form, /picker\.setItems\(locDichVuConBan\(danhMucGoc, orderDate \|\| null\)/, "ô chọn lọc theo ngày đi");
  assert.match(form, /danhMucGoc\.filter\(\(c\) => dangNgungBanNgay\(c, orderDate \|\| null\)\)\);/, "ô chọn biết dịch vụ nào bị ẩn để nói đúng lý do");
  assert.match(readFileSync(new URL("../../web/catalog-picker.ts", import.meta.url), "utf8"), /dungMucDanhMuc\(dangAn, [^\n]*return CAU_NGUNG_BAN_NGAY_DA_CHON;/);
});
