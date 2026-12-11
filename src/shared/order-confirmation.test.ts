import { test } from "node:test";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import type { CompanyDto, OrderDetailDto, OrderItemDto, OrderServiceDto, OrderStatus, ReceiptDto } from "./contracts.ts";
import { buildConfirmation, DIEU_KHOAN_HUY, HANDLER_HIDDEN, PENDING_HANDLER_TEXT, type ConfirmationBlock, type ConfirmationModel } from "./order-confirmation.ts";
// Sổ tiền lượt 1 (Task 8): bộ dựng nhận BIÊN NHẬN (ReceiptDto) máy chủ dựng theo danh sách trắng — bài này dựng ReceiptDto bằng CHÍNH hàm của máy chủ
// (`dungBienNhan`) từ dữ liệu mẫu dạng đơn, để phép thử "không lộ nội bộ" vẫn đưa MỌI ô nội bộ của đơn vào nguồn.
import { dungBienNhan } from "../modules/receipt/rules.ts";

// ---- dữ liệu mẫu: đúng hình dạng OrderDetailDto (id/mã nội bộ có tên riêng để phép thử "không lộ" không đúng/sai do trùng chữ) ----
const NO_TRIP = { departDate: null, departTime: null, pickupTime: null, pickupPlace: null, checkinDate: null, checkinTime: null, checkinPlace: null, note: null };
const FULL_TRIP = {
  departDate: "2026-09-25", departTime: "07:30", pickupTime: "07:00", pickupPlace: "Khách sạn Sunrise",
  checkinDate: "2026-09-25", checkinTime: "06:45", checkinPlace: "Bến Cầu Đá", note: "GHI-CHU-NOI-BO: khách đi xe lăn, báo tài xế",
};
const COMPANY: CompanyDto = {
  name: "CÔNG TY TNHH TOUR ĐẢO", taxCode: "4201969169", hotline: "0845 256 256", email: "Tourdaotravel@gmail.com",
  address: "19 Đường B2, Khu đô thị Vĩnh Điềm Trung, Phường Tây Nha Trang, Tỉnh Khánh Hoà",
};
const item = (o: Partial<OrderItemDto> = {}): OrderItemDto => ({
  id: "item_INTERNAL_1", catalogCode: "TD101", paxCode: "adult", description: "Tour 4 đảo Nha Trang — Người lớn", detail: null,
  quantity: 2, unitPrice: 1350000, catalogPrice: 1350000, lineTotal: 2700000, ...o,
});
// Trẻ em: đơn giá thương lượng 900.000 thấp hơn giá danh mục 950.000 → giao diện trong nhà có nhãn "khác giá danh mục", ảnh gửi khách thì KHÔNG.
const childItem = (): OrderItemDto =>
  item({ id: "item_INTERNAL_2", paxCode: "child", description: "Tour 4 đảo Nha Trang — Trẻ em", detail: "Trẻ 5–10 tuổi", quantity: 1, unitPrice: 900000, catalogPrice: 950000, lineTotal: 900000 });
const svc = (o: Partial<OrderServiceDto> = {}): OrderServiceDto => ({
  id: "svc_INTERNAL_1", kind: "catalog", catalogCode: "TD101", name: "Tour 4 đảo Nha Trang", unit: "perPax", pax: { adult: 2, child: 1, senior: 0, infant: 0 },
  items: [item(), childItem()], catalogStatus: "price_changed", ...FULL_TRIP, ...o,
});
/** Mẫu dạng đơn + hai số của billing (`paid`, `remaining` — không thuộc đơn, đi vào ReceiptDto). */
type DonMau = OrderDetailDto & { chuAnh: { thuongHieu: string; khauHieu: string }; paid: number; remaining: number };
/** ADR-0254 Đ3: hai câu của điểm đến mặc định (chữ gieo migration 0222) — máy chủ đặt vào biên nhận, không còn là hằng của bộ dựng. */
const CHU_KHANH_HOA = { thuongHieu: "Tour Đảo Nha Trang", khauHieu: "Trải nghiệm biển đảo tuyệt vời tại Khánh Hòa" };
const order = (o: Partial<DonMau> = {}): DonMau => ({
  id: "ord_INTERNAL", orderCode: "TD-20260921-0007", staffId: "stf_INTERNAL", staffName: "Nguyễn Thu Hà", bookerPartyId: null, bookerName: null, bookerLaDoiTac: false, manifestExempt: false, status: "draft",
  customerName: "Trần Văn Bình", customerPhone: "0901234567", customerEmail: "binh.tran@example.com", customerNote: "Cả nhà ăn chay, xin xếp ghế gần nhau",
  subtotal: 3600000, discount: 100000, total: 3500000, giamGiaHieuLuc: 100000, deliveredAt: null, completedAt: null, paid: 1000000, remaining: 2500000,
  paymentNote: "PAYMENT-NOTE-NOI-BO: cọc qua Vietcombank", createdAt: "2026-09-20T18:30:00.000Z", updatedAt: "2026-09-20T18:35:00.000Z", confirmedAt: null,
  services: [svc()], chuAnh: CHU_KHANH_HOA, ...o,
});

// ---- tiện ích đọc mô hình ----
type Kind = ConfirmationBlock["kind"];
const blocksOf = <K extends Kind>(m: ConfirmationModel, kind: K): Extract<ConfirmationBlock, { kind: K }>[] =>
  m.blocks.filter((b): b is Extract<ConfirmationBlock, { kind: K }> => b.kind === kind);
function one<K extends Kind>(m: ConfirmationModel, kind: K): Extract<ConfirmationBlock, { kind: K }> {
  const all = blocksOf(m, kind);
  assert.equal(all.length, 1, `phải có đúng một khối "${kind}"`);
  return all[0]!;
}
const build = (o: DonMau, handler: string | null | typeof HANDLER_HIDDEN = "Lê Minh Tuấn", company: CompanyDto = COMPANY): ConfirmationModel =>
  buildConfirmation(dungBienNhan(o, company, { daTra: o.paid, conLai: o.remaining }, null), handler);
/** Giá trị của dòng nhãn/giá trị có nhãn `label` (undefined = không có dòng đó). */
const value = (rows: { label: string; value: string }[], label: string): string | undefined => rows.find((r) => r.label === label)?.value;
const details = (s: OrderServiceDto): { label: string; value: string }[] => one(build(order({ services: [s] })), "service").details;

test("đủ trường: khối theo thứ tự đầu trang → tiêu đề → khách → dịch vụ → tổng kết → chân trang, chữ đã định dạng sẵn", () => {
  const m = build(order());
  assert.deepEqual(m.blocks.map((b) => b.kind), ["header", "title", "customer", "service", "summary", "footer"]);
  assert.equal(m.orderCode, "TD-20260921-0007");
  assert.equal(m.fileName, "xac-nhan-TD-20260921-0007.png");
  assert.deepEqual(m.blocks, [
    { kind: "header", logo: true, maMau: null, companyName: "CÔNG TY TNHH TOUR ĐẢO", lines: ["MST: 4201969169", COMPANY.address, "Hotline: 0845 256 256 · Email: Tourdaotravel@gmail.com"] },
    {
      kind: "title", title: "XÁC NHẬN ĐƠN DỊCH VỤ", status: { code: "draft", text: "Chờ xác nhận" },
      rows: [{ label: "Mã đơn", value: "TD-20260921-0007" }, { label: "Ngày lập", value: "21/09/2026" }, { label: "Nhân viên phụ trách", value: "Lê Minh Tuấn" }],
      note: null,
    },
    {
      kind: "customer", heading: "Thông tin khách hàng",
      rows: [
        { label: "Họ tên", value: "Trần Văn Bình" }, { label: "Số điện thoại", value: "0901234567" },
        { label: "Email", value: "binh.tran@example.com" }, { label: "Ghi chú / yêu cầu", value: "Cả nhà ăn chay, xin xếp ghế gần nhau" },
      ],
    },
    {
      kind: "service", index: 1, name: "Tour 4 đảo Nha Trang",
      details: [
        { label: "Khởi hành", value: "25/09/2026 · 07:30" }, // đặc tả 20/11: bảng bên dưới đã ghi từng loại khách ⇒ không in dòng «Số khách»
        { label: "Xe đón khách", value: "07:00 · Khách sạn Sunrise" }, { label: "Khách có mặt", value: "25/09/2026 · 06:45 · Bến Cầu Đá" },
      ],
      columns: { description: "Mô tả", quantity: "SL", unitPrice: "Đơn giá", lineTotal: "Thành tiền" },
      lines: [
        { description: "Tour 4 đảo Nha Trang — Người lớn", detail: null, quantity: "2", unitPrice: "1.350.000 ₫", lineTotal: "2.700.000 ₫" },
        { description: "Tour 4 đảo Nha Trang — Trẻ em", detail: "Trẻ 5–10 tuổi", quantity: "1", unitPrice: "900.000 ₫", lineTotal: "900.000 ₫" },
      ],
      subtotal: { label: "Cộng dịch vụ", value: "3.600.000 ₫" },
    },
    {
      kind: "summary",
      rows: [
        { label: "Tạm tính", value: "3.600.000 ₫", emphasis: false }, { label: "Giảm giá", value: "-100.000 ₫", emphasis: false },
        { label: "Tổng cộng", value: "3.500.000 ₫", emphasis: false }, { label: "Khách hàng đã trả trước", value: "1.000.000 ₫", emphasis: false }, // một số nổi bật: «Còn lại»
        { label: "Còn lại", value: "2.500.000 ₫", emphasis: true },
      ],
    },
    { kind: "footer", lines: [DIEU_KHOAN_HUY, "Cảm ơn quý khách đã tin tưởng và lựa chọn dịch vụ của chúng tôi.", "Cần hỗ trợ, quý khách vui lòng liên hệ hotline 0845 256 256."] },
  ]);
});

test("dòng rỗng bị ẩn: không email/ghi chú của khách, không giờ đón, không check-in, không ngày khởi hành", () => {
  const m = build(order({ customerEmail: null, customerNote: null, services: [svc({ ...NO_TRIP })] }));
  assert.deepEqual(one(m, "customer").rows.map((r) => r.label), ["Họ tên", "Số điện thoại"]);
  assert.deepEqual(one(m, "service").details.map((d) => d.label), [], "đặc tả 20/11: bảng đã ghi từng loại khách ⇒ không còn dòng «Số khách»");
  // chuỗi chỉ có khoảng trắng cũng coi là rỗng
  assert.deepEqual(one(build(order({ customerEmail: "   ", customerNote: " \n " })), "customer").rows.map((r) => r.label), ["Họ tên", "Số điện thoại"]);
});

test("chân trang/đầu trang: công ty không email → không dòng Email; không hotline → không dòng liên hệ; không MST → không dòng MST", () => {
  const bare: CompanyDto = { ...COMPANY, email: null };
  assert.deepEqual(one(build(order(), null, bare), "header").lines, ["MST: 4201969169", COMPANY.address, "Hotline: 0845 256 256"]);
  const noHotline: CompanyDto = { ...COMPANY, hotline: "", taxCode: "", email: null };
  const m = build(order(), null, noHotline);
  assert.deepEqual(one(m, "header").lines, [COMPANY.address]);
  assert.deepEqual(one(m, "footer").lines, [DIEU_KHOAN_HUY, "Cảm ơn quý khách đã tin tưởng và lựa chọn dịch vụ của chúng tôi."]);
});

test("thông tin chuyến: từng mảnh vắng thì dòng rút gọn; chỉ ẩn dòng khi mọi mảnh của nó đều vắng", () => {
  assert.equal(value(details(svc({ ...NO_TRIP, pickupTime: "07:00" })), "Xe đón khách"), "07:00");
  assert.equal(value(details(svc({ ...NO_TRIP, pickupPlace: "Bến Cầu Đá" })), "Xe đón khách"), "Bến Cầu Đá");
  assert.equal(value(details(svc({ ...NO_TRIP, departDate: "2026-09-25" })), "Khởi hành"), "25/09/2026");
  assert.equal(value(details(svc({ ...NO_TRIP, departTime: "07:30" })), "Khởi hành"), "07:30");
  assert.equal(value(details(svc({ ...NO_TRIP })), "Khởi hành"), undefined);
  assert.equal(value(details(svc({ ...NO_TRIP })), "Xe đón khách"), undefined);
});

test("khách có mặt (cột checkin): chỉ ẩn khi cả ngày, giờ và nơi đều vắng; vắng ngày = 'Cùng ngày khởi hành' (như trang đơn)", () => {
  assert.equal(value(details(svc({ ...NO_TRIP })), "Khách có mặt"), undefined);
  assert.equal(value(details(svc({ ...NO_TRIP, checkinTime: "09:00" })), "Khách có mặt"), "Cùng ngày khởi hành · 09:00");
  assert.equal(value(details(svc({ ...NO_TRIP, checkinPlace: "Bến Cầu Đá" })), "Khách có mặt"), "Cùng ngày khởi hành · Bến Cầu Đá");
  assert.equal(value(details(svc({ ...NO_TRIP, checkinDate: "2026-09-26", checkinTime: "09:00" })), "Khách có mặt"), "26/09/2026 · 09:00");
});

test("nhiều dịch vụ: mỗi dịch vụ một khối đánh số từ 1; tổng dịch vụ chỉ hiện khi dịch vụ có từ hai dòng tiền trở lên", () => {
  const manual = svc({
    id: "svc_INTERNAL_2", kind: "manual", catalogCode: null, name: "Xe đưa đón riêng", unit: "manual", pax: { adult: 3, child: 0, senior: 0, infant: 0 }, catalogStatus: null, ...NO_TRIP,
    items: [item({ id: "item_INTERNAL_3", catalogCode: null, paxCode: null, description: "Xe 7 chỗ 2 chiều", detail: "Cả đoàn", quantity: 1, unitPrice: 800000, catalogPrice: null, lineTotal: 800000 })],
  });
  const m = build(order({ services: [svc(), manual, svc({ id: "svc_INTERNAL_3", name: "Lặn biển", ...NO_TRIP })] }));
  const services = blocksOf(m, "service");
  assert.deepEqual(services.map((s) => [s.index, s.name, s.lines.length, s.subtotal?.value ?? null]), [
    [1, "Tour 4 đảo Nha Trang", 2, "3.600.000 ₫"],
    [2, "Xe đưa đón riêng", 1, null],
    [3, "Lặn biển", 2, "3.600.000 ₫"],
  ]);
  assert.deepEqual(m.blocks.map((b) => b.kind), ["header", "title", "customer", "service", "service", "service", "summary", "footer"]);
});

test("dịch vụ theo nhóm (per5Pax): 'N khách' không tách loại; dòng tiền giữ chi tiết 'giá mỗi nhóm' và số lượt", () => {
  const group = svc({
    name: "Phao chuối", catalogCode: "TTB03", unit: "per5Pax", pax: { adult: 7, child: 0, senior: 0, infant: 0 }, ...NO_TRIP,
    items: [item({ catalogCode: "TTB03", description: "Phao chuối", detail: "7 khách (giá mỗi nhóm tối đa 5 khách)", quantity: 2, unitPrice: 1500000, catalogPrice: 1500000, lineTotal: 3000000 })],
  });
  const s = one(build(order({ services: [group] })), "service");
  assert.equal(value(s.details, "Số khách"), "7 khách");
  assert.deepEqual(s.lines, [{ description: "Phao chuối", detail: "7 khách (giá mỗi nhóm tối đa 5 khách)", quantity: "2", unitPrice: "1.500.000 ₫", lineTotal: "3.000.000 ₫" }]);
  assert.equal(s.subtotal, null);
});

test("dịch vụ nhập tay: số khách chỉ 'N khách' (0 khách → không dòng); dòng tiền nhiều dòng, chi tiết rỗng → null, có tổng dịch vụ", () => {
  const manual = (guests: number): OrderServiceDto => svc({
    kind: "manual", catalogCode: null, name: "Xe đưa đón riêng", unit: "manual", pax: { adult: guests, child: 0, senior: 0, infant: 0 }, catalogStatus: null, ...NO_TRIP,
    items: [
      item({ catalogCode: null, paxCode: null, description: "Xe 7 chỗ 2 chiều", detail: "Cả đoàn", quantity: 1, unitPrice: 800000, catalogPrice: null, lineTotal: 800000 }),
      item({ id: "item_INTERNAL_4", catalogCode: null, paxCode: null, description: "Nước suối", detail: "", quantity: 6, unitPrice: 10000, catalogPrice: null, lineTotal: 60000 }),
    ],
  });
  const s = one(build(order({ services: [manual(3)] })), "service");
  assert.equal(value(s.details, "Số khách"), "3 khách");
  assert.deepEqual(s.lines.map((l) => [l.description, l.detail, l.quantity, l.unitPrice, l.lineTotal]), [
    ["Xe 7 chỗ 2 chiều", "Cả đoàn", "1", "800.000 ₫", "800.000 ₫"],
    ["Nước suối", null, "6", "10.000 ₫", "60.000 ₫"],
  ]);
  assert.deepEqual(s.subtotal, { label: "Cộng dịch vụ", value: "860.000 ₫" });
  assert.equal(value(details(manual(0)), "Số khách"), undefined);
});

test("số khách theo người: loại có 0 khách không in; giữ thứ tự người lớn, trẻ em, người cao tuổi, em bé; phân cách bằng dấu phẩy", () => {
  const pax = (adult: number, child: number, senior: number, infant: number) => value(details(svc({ ...NO_TRIP, pax: { adult, child, senior, infant } })), "Số khách");
  assert.equal(pax(2, 0, 1, 0), "2 người lớn, 1 người cao tuổi");
  assert.equal(pax(0, 1, 0, 0), "1 trẻ em");
  assert.equal(pax(0, 0, 0, 3), "3 em bé");
  assert.equal(pax(1, 2, 3, 4), "1 người lớn, 2 trẻ em, 3 người cao tuổi, 4 em bé");
  assert.equal(pax(0, 0, 0, 0), undefined);
});

test("KHÔNG lộ nội bộ: ghi chú vận hành, nhãn khác giá/đổi giá danh mục, mã danh mục, id, đơn vị thô, ghi chú thanh toán, cách cọc, giá danh mục", () => {
  const manual = svc({
    id: "svc_INTERNAL_2", kind: "manual", catalogCode: null, name: "Xe đưa đón riêng", unit: "manual", pax: { adult: 3, child: 0, senior: 0, infant: 0 }, catalogStatus: "unavailable",
    items: [item({ id: "item_INTERNAL_3", catalogCode: null, paxCode: null, description: "Xe 7 chỗ 2 chiều", quantity: 1, unitPrice: 800000, catalogPrice: null, lineTotal: 800000 })],
  });
  const text = JSON.stringify(build(order({ services: [svc(), manual] })));
  for (const banned of [
    "ord_INTERNAL", "stf_INTERNAL", "svc_INTERNAL", "item_INTERNAL", "TD101",
    "GHI-CHU-NOI-BO", "PAYMENT-NOTE-NOI-BO", "Vietcombank", "Tiền mặt", "cash",
    "Khác giá", "khác giá", "Giá danh mục đã đổi", "Dịch vụ đã ẩn khỏi danh mục", "price_changed", "unavailable",
    "perPax", "manual", "950.000", "950000", "Nguyễn Thu Hà", // Nguyễn Thu Hà = người lập; đã có handlerName nên không in
  ]) assert.ok(!text.includes(banned), `không được có "${banned}" trong ảnh gửi khách`);
  // ghi chú/yêu cầu CỦA KHÁCH thì có in (khác ghi chú vận hành của dịch vụ)
  assert.ok(text.includes("Cả nhà ăn chay"));
});

test("trạng thái: nháp 'Chờ xác nhận', đã xác nhận 'Đã xác nhận', đã huỷ 'Đã huỷ' (kèm mã trạng thái để bộ vẽ tô màu)", () => {
  const cases: [OrderStatus, string][] = [["draft", "Chờ xác nhận"], ["confirmed", "Đã xác nhận"], ["cancelled", "Đã huỷ"]];
  for (const [code, text] of cases) assert.deepEqual(one(build(order({ status: code })), "title").status, { code, text });
});

test("nhân viên phụ trách: có tên thì in tên, không có câu chờ; null/trống → KHÔNG dòng, in câu chờ nhận; KHÔNG BAO GIỜ dùng tên người lập thay thế (chủ dự án 2026-09-28)", () => {
  const title = (o: OrderDetailDto, handler: string | null) => one(build(o, handler), "title");
  const rows = (o: OrderDetailDto, handler: string | null) => title(o, handler).rows;
  assert.equal(value(rows(order(), "Lê Minh Tuấn"), "Nhân viên phụ trách"), "Lê Minh Tuấn");
  assert.equal(title(order(), "Lê Minh Tuấn").note, null);
  for (const handler of [null, "   "]) {
    assert.equal(value(rows(order(), handler), "Nhân viên phụ trách"), undefined, `handler=${JSON.stringify(handler)}: không còn dòng "Nhân viên phụ trách"`);
    assert.equal(title(order(), handler).note, PENDING_HANDLER_TEXT, `handler=${JSON.stringify(handler)}: phải có câu chờ nhận`);
  }
  // đơn nào cũng vậy kể cả staffName rỗng — tên người lập không bao giờ xuất hiện thay cho người phụ trách
  assert.equal(title(order({ staffName: "" }), null).note, PENDING_HANDLER_TEXT);
  assert.ok(!JSON.stringify(build(order(), null)).includes("Nguyễn Thu Hà"), "tên người lập không được in dù đơn chưa có người phụ trách");
});

test("người xem KHÔNG được biết người phụ trách (Đối tác — máy chủ trả 403): vẫn tạo ảnh, KHÔNG dòng phụ trách, KHÔNG câu chờ, KHÔNG tên người lập", () => {
  const t = one(build(order(), HANDLER_HIDDEN), "title");
  assert.equal(value(t.rows, "Nhân viên phụ trách"), undefined);
  assert.equal(t.note, null, "không được khẳng định đơn đang chờ khi người xem không biết");
  assert.ok(!JSON.stringify(build(order(), HANDLER_HIDDEN)).includes("Nguyễn Thu Hà"), "tên người lập không được in");
});

test("tổng kết: đúng số của đơn (không tự tính lại); MỘT số nổi bật; không giảm giá thì không in Tạm tính / Giảm giá; không trả trước thì chỉ Tổng cộng; còn lại âm giữ nguyên dấu", () => {
  const rows = (o: OrderDetailDto) => one(build(o), "summary").rows;
  const a = rows(order({ subtotal: 12345678, discount: 0, giamGiaHieuLuc: 0, total: 12345678, paid: 5000000, remaining: 7345678 }));
  assert.deepEqual(a.map((r) => [r.label, r.value, r.emphasis]), [
    ["Tổng cộng", "12.345.678 ₫", false], ["Khách hàng đã trả trước", "5.000.000 ₫", false], ["Còn lại", "7.345.678 ₫", true],
  ]);
  // Đặc tả 20/11: không giảm giá, chưa trả trước ⇒ chỉ một dòng, và nó nổi bật.
  const gon = rows(order({ subtotal: 12345678, discount: 0, giamGiaHieuLuc: 0, total: 12345678, paid: 0, remaining: 12345678 }));
  assert.deepEqual(gon.map((r) => [r.label, r.value, r.emphasis]), [["Tổng cộng", "12.345.678 ₫", true]]);
  // Có giảm giá ⇒ đủ ba dòng đầu; vẫn một số nổi bật.
  const giam = rows(order({ subtotal: 1000, discount: 100, giamGiaHieuLuc: 100, total: 900, paid: 0, remaining: 900 }));
  assert.deepEqual(giam.map((r) => [r.label, r.value, r.emphasis]), [["Tạm tính", "1.000 ₫", false], ["Giảm giá", "-100 ₫", false], ["Tổng cộng", "900 ₫", true]]);
  const over = rows(order({ subtotal: 4000000, discount: 0, giamGiaHieuLuc: 0, total: 4000000, paid: 5000000, remaining: -1000000 }));
  assert.equal(over.find((r) => r.label === "Còn lại")!.value, "-1.000.000 ₫");
  // số hiển thị là số của đơn, kể cả khi lệch so với tổng các dòng (máy chủ là nơi tính; ảnh chỉ in lại)
  const odd = rows(order({ subtotal: 111, total: 222, remaining: 333, paid: 444, discount: 5, giamGiaHieuLuc: 5 }));
  assert.deepEqual(odd.map((r) => r.value), ["111 ₫", "-5 ₫", "222 ₫", "444 ₫", "333 ₫"]);
});

test("ngày lập: đổi UTC sang ngày giờ Việt Nam (UTC+7) rồi dd/mm/yyyy; dữ liệu ngày hỏng → không dòng", () => {
  const day = (createdAt: string) => value(one(build(order({ createdAt })), "title").rows, "Ngày lập");
  assert.equal(day("2026-09-20T18:30:00.000Z"), "21/09/2026"); // 01:30 sáng 21/09 giờ VN
  assert.equal(day("2026-09-21T16:59:59.000Z"), "21/09/2026"); // 23:59:59 giờ VN
  assert.equal(day("2026-09-21T17:00:00.000Z"), "22/09/2026"); // 00:00 ngày kế
  assert.equal(day("không-phải-ngày"), undefined);
});

test("tên tệp: xac-nhan-<mã đơn>.png; ký tự lạ trong mã đơn bị thay bằng gạch để tên tệp luôn an toàn", () => {
  assert.equal(build(order({ orderCode: "TD-20260921-0007" })).fileName, "xac-nhan-TD-20260921-0007.png");
  assert.equal(build(order({ orderCode: "TD 2026/09?21" })).fileName, "xac-nhan-TD-2026-09-21.png");
  assert.equal(build(order({ orderCode: "  " })).fileName, "xac-nhan.png");
});

test("chữ nhiều dòng: xuống dòng kiểu Windows được chuẩn về \\n và cắt khoảng trắng hai đầu (bộ vẽ tách theo \\n)", () => {
  const m = build(order({ customerNote: "  Dị ứng hải sản\r\nĐón sớm\rGhế trẻ em \n" }));
  assert.equal(value(one(m, "customer").rows, "Ghi chú / yêu cầu"), "Dị ứng hải sản\nĐón sớm\nGhế trẻ em");
});

test("thuần: không sửa dữ liệu vào; kết quả chỉ gồm chữ/số/mảng/đối tượng (đi qua JSON không đổi); đơn không dịch vụ vẫn dựng được", () => {
  const input = order({ services: [svc(), svc({ id: "svc_INTERNAL_2", ...NO_TRIP })] });
  const before = structuredClone(input);
  const m = build(input);
  assert.deepEqual(input, before);
  assert.deepEqual(JSON.parse(JSON.stringify(m)), m);
  assert.deepEqual(build(order({ services: [] })).blocks.map((b) => b.kind), ["header", "title", "customer", "summary", "footer"]);
});

// ---- làm sạch chuỗi in ra ảnh (rà soát Task 9 → Task 10): mọi chuỗi trong mô hình đi qua clean(), nên đủ các ô người dùng nhập tay ----
// Bộ vẽ đưa thẳng chuỗi vào canvas: ký tự điều khiển/NUL làm lệch phép đo, còn bidi (U+202A–202E, U+2066–2069) đảo chiều chữ ngay trong ảnh gửi khách.
// Ký tự ẩn viết bằng MÃ SỐ (cp) chứ không chép vào tệp: chép vào thì mắt thường không thấy và công cụ soạn thảo dễ đổi mất.
const cp = (...codes: number[]): string => String.fromCodePoint(...codes);
const NUL = cp(0), BEL = cp(7), TAB = cp(9), VT = cp(0x0b), FF = cp(0x0c), CR = cp(0x0d), SOH = cp(1), DEL = cp(0x7f), NEL = cp(0x85);
const LINE_SEP = cp(0x2028), PARA_SEP = cp(0x2029);
const LRE = cp(0x202a), RLE = cp(0x202b), LRO = cp(0x202d), RLO = cp(0x202e), LRI = cp(0x2066), RLI = cp(0x2067), FSI = cp(0x2068), PDI = cp(0x2069);
/** Có ký tự điều khiển (trừ "\n") hoặc bidi không? — dò từng mã, không dùng biểu thức chính quy có ký tự lạ. */
const hasBanned = (s: string): boolean =>
  [...s].some((ch) => {
    const c = ch.codePointAt(0)!;
    return (c <= 0x1f && c !== 0x0a) || (c >= 0x7f && c <= 0x9f) || c === 0x2028 || c === 0x2029 || (c >= 0x202a && c <= 0x202e) || (c >= 0x2066 && c <= 0x2069);
  });
/** Mọi chuỗi (giá trị và khoá) nằm sâu trong `v`. */
function strings(v: unknown, out: string[] = []): string[] {
  if (typeof v === "string") out.push(v);
  else if (Array.isArray(v)) for (const x of v) strings(x, out);
  else if (v !== null && typeof v === "object") for (const [k, x] of Object.entries(v)) (out.push(k), strings(x, out));
  return out;
}

test("làm sạch: ký tự điều khiển, NUL và bidi bị bỏ ở MỌI ô nhập tay (tên/ghi chú khách, tên dịch vụ, mô tả/chi tiết dòng, nơi đón, tên phụ trách, công ty)", () => {
  const dirty = order({
    orderCode: `TD-20260921-0007${RLO}`,
    customerName: `Trần${RLO} Văn${NUL} Bình${BEL}`,
    customerNote: `${LRI}Ăn chay${PDI}\nĐón sớm${RLI}${DEL}`,
    services: [
      svc({
        kind: "manual", catalogCode: null, name: `Xe${LRE} đưa đón${SOH}`, unit: "manual", pax: { adult: 3, child: 0, senior: 0, infant: 0 }, catalogStatus: null,
        ...FULL_TRIP, pickupPlace: `Bến${LRO} Cầu Đá${NUL}`, note: "GHI-CHU-NOI-BO",
        items: [item({ catalogCode: null, paxCode: null, description: `Xe 7 chỗ${NUL} 2 chiều${RLE}`, detail: `Cả${FSI} đoàn${PDI}`, catalogPrice: null })],
      }),
    ],
  });
  const m = build(dirty, `Lê${RLO} Minh Tuấn${NEL}`, { ...COMPANY, name: `CÔNG TY${RLO} TNHH TOUR ĐẢO`, address: `${COMPANY.address}${NUL}` });
  assert.deepEqual(strings(m).filter(hasBanned), [], "không chuỗi nào còn ký tự điều khiển/bidi");
  assert.equal(m.orderCode, "TD-20260921-0007");
  assert.equal(m.fileName, "xac-nhan-TD-20260921-0007.png");
  assert.equal(value(one(m, "customer").rows, "Họ tên"), "Trần Văn Bình");
  assert.equal(value(one(m, "customer").rows, "Ghi chú / yêu cầu"), "Ăn chay\nĐón sớm");
  const s = one(m, "service");
  assert.equal(s.name, "Xe đưa đón");
  assert.equal(value(s.details, "Xe đón khách"), "07:00 · Bến Cầu Đá");
  assert.deepEqual(s.lines.map((l) => [l.description, l.detail]), [["Xe 7 chỗ 2 chiều", "Cả đoàn"]]);
  assert.equal(one(m, "header").companyName, "CÔNG TY TNHH TOUR ĐẢO");
  assert.equal(value(one(m, "title").rows, "Nhân viên phụ trách"), "Lê Minh Tuấn");
});

test("làm sạch: tab thành dấu cách; các dấu ngắt dòng lạ (VT, FF, NEL, U+2028, U+2029, CRLF, CR) thành \\n — không dính chữ, dòng trống giữa giữ nguyên", () => {
  const raw = `a${TAB}b${VT}c${FF}d${NEL}e${LINE_SEP}f${PARA_SEP}g${CR}\nh${CR}i\n\nj`;
  const note = value(one(build(order({ customerNote: raw })), "customer").rows, "Ghi chú / yêu cầu");
  assert.equal(note, "a b\nc\nd\ne\nf\ng\nh\ni\n\nj");
});

test("làm sạch: chuỗi chỉ toàn ký tự điều khiển/bidi coi như rỗng (dòng bị ẩn); dấu gõ rời được gộp về dạng dựng sẵn (NFC) để đo chữ đúng", () => {
  const m = build(order({ customerEmail: `${RLO}${NUL}${LRI}`, customerNote: ` ${LINE_SEP}${PARA_SEP} ${BEL} ` }));
  assert.deepEqual(one(m, "customer").rows.map((r) => r.label), ["Họ tên", "Số điện thoại"]);
  // "Nguyễn" gõ rời: e + dấu mũ (U+0302) + dấu ngã (U+0303); "Thành": a + dấu huyền (U+0300)
  const decomposed = `Nguye${cp(0x302, 0x303)}n Tha${cp(0x300)}nh`;
  const composed = value(one(build(order({ customerName: decomposed })), "customer").rows, "Họ tên");
  assert.equal(composed, `Nguy${cp(0x1ec5)}n Th${cp(0xe0)}nh`);
  assert.equal(composed!.length, "Nguyễn Thành".length);
});

// ---- ADR-0089 đ3, đ9a, đ10 (năm lỗi tiền Đợt 1 Phần C): nhãn tiền, thông báo huỷ, điều khoản huỷ ----
const HUY = (h: Partial<NonNullable<ReceiptDto["huy"]>> = {}): NonNullable<ReceiptDto["huy"]> => ({ nhom: "KHACH_HUY", daTra: 500_000, dangDoiChieu: 0, hoanTruocHuy: 0, daDuyet: 0, daChi: 0, daChuyen: 0, daDuyetChuyen: 0, han: "2027-01-09", ...h });
const buildHuy = (h: NonNullable<ReceiptDto["huy"]>) =>
  buildConfirmation(dungBienNhan({ ...order(), status: "cancelled" }, COMPANY, { daTra: h.daTra, conLai: 0, huy: h }, null), null);

test("NT-V2 (đ9a): đơn huỷ → tiêu đề THÔNG BÁO HUỶ, KHÔNG dòng 'Còn lại', có 'Khách hàng đã trả trước'; khách huỷ chưa duyệt → câu chính sách", () => {
  const m = buildHuy(HUY());
  assert.equal(one(m, "title").title, "THÔNG BÁO HUỶ ĐƠN DỊCH VỤ");
  const rows = one(m, "summary").rows;
  assert.ok(!rows.some((r) => r.label === "Còn lại"), JSON.stringify(rows));
  assert.deepEqual(rows.at(-1), { label: "Khách hàng đã trả trước", value: "500.000 ₫", emphasis: true });
  assert.equal(one(m, "footer").lines[0], "Theo chính sách của Tour Đảo, tiền cọc không được hoàn lại khi khách huỷ.");
  assert.ok(!one(m, "footer").lines.includes(DIEU_KHOAN_HUY), "điều khoản huỷ chỉ ở ảnh xác nhận");
});

test("NT-V2 (đ9a; chủ 28/10 SV-DH-04: «Đã hoàn trả»): đã duyệt → 'Tour Đảo hoàn Y' (khách huỷ thêm 'chậm nhất ngày'); đã chi → 'Đã hoàn trả'; chuyển → 'Đã chuyển'; chưa xác nhận → 'Đang đối chiếu'; chưa kết luận → câu trung tính", () => {
  const duyet = one(buildHuy(HUY({ daDuyet: 200_000 })), "summary").rows;
  assert.deepEqual(duyet.find((r) => r.label.startsWith("Tour Đảo hoàn")), { label: "Tour Đảo hoàn (chậm nhất ngày 09/01/2027)", value: "200.000 ₫", emphasis: false });
  const ctHuy = one(buildHuy(HUY({ nhom: "CONG_TY_HUY", daDuyet: 500_000, daChi: 300_000 })), "summary").rows;
  assert.deepEqual(ctHuy.filter((r) => /hoàn/.test(r.label)).map((r) => [r.label, r.value]), [["Tour Đảo hoàn", "200.000 ₫"], ["Đã hoàn trả", "300.000 ₫"]], "công ty huỷ: không hứa ngày");
  const chuyen = one(buildHuy(HUY({ nhom: "LAP_LAI", daDuyet: 500_000, daDuyetChuyen: 500_000, daChuyen: 500_000 })), "summary").rows;
  assert.deepEqual(chuyen.filter((r) => r.label !== "Tạm tính" && r.label !== "Giảm giá" && r.label !== "Tổng cộng").map((r) => r.label), ["Khách hàng đã trả trước", "Đã chuyển sang đơn mới"]);
  // Kiểm độc lập vòng 2: duyệt CHUYỂN chưa thực hiện không in "Tour Đảo hoàn" (trước đây in "Tour Đảo hoàn 500.000 ₫").
  const choChuyen = one(buildHuy(HUY({ nhom: "LAP_LAI", daDuyet: 500_000, daDuyetChuyen: 500_000 })), "summary").rows;
  assert.ok(!choChuyen.some((r) => r.label.startsWith("Tour Đảo hoàn")), JSON.stringify(choChuyen));
  assert.deepEqual(choChuyen.find((r) => r.label === "Sẽ chuyển sang đơn mới")?.value, "500.000 ₫");
  const doi = one(buildHuy(HUY({ daTra: 0, dangDoiChieu: 300_000 })), "summary").rows;
  assert.deepEqual(doi.find((r) => r.label === "Đang đối chiếu")?.value, "300.000 ₫");
  assert.equal(one(buildHuy(HUY({ nhom: "CHUA_KET_LUAN" })), "footer").lines[0], "Tour Đảo sẽ liên hệ quý khách về khoản đã trả trước.");
});

test("chủ 28/10 (SV-DH-13 «ghi đủ các dòng»): đã trả lại khách TRƯỚC khi huỷ → dòng 'Đã trả lại khách trước khi huỷ' ngay sau 'Khách hàng đã trả trước'; không có thì không in", () => {
  const rows = one(buildHuy(HUY({ daTra: 1_200_000, hoanTruocHuy: 200_000, daDuyet: 1_000_000 })), "summary").rows.map((r) => [r.label, r.value]);
  const i = rows.findIndex(([l]) => l === "Khách hàng đã trả trước");
  assert.deepEqual(rows.slice(i, i + 3), [["Khách hàng đã trả trước", "1.200.000 ₫"], ["Đã trả lại khách trước khi huỷ", "200.000 ₫"], ["Tour Đảo hoàn (chậm nhất ngày 09/01/2027)", "1.000.000 ₫"]]);
  assert.ok(!one(buildHuy(HUY()), "summary").rows.some((r) => r.label === "Đã trả lại khách trước khi huỷ"));
});

test("NT-V1 + NT-V3 (đ3, đ10): ảnh xác nhận — 'Khách hàng đã trả trước' trước Đã giao, 'Đã thu' sau Đã giao; dòng điều khoản huỷ kèm đường dẫn", () => {
  const truoc = one(build(order()), "summary").rows.map((r) => r.label);
  assert.ok(truoc.includes("Khách hàng đã trả trước") && truoc.includes("Còn lại"));
  const sau = one(buildConfirmation(dungBienNhan({ ...order(), status: "confirmed", deliveredAt: "2026-10-01T00:00:00.000Z" }, COMPANY, { daTra: 1_000_000, conLai: 0 }, null), null), "summary").rows.map((r) => r.label);
  assert.ok(sau.includes("Đã thu") && !sau.includes("Khách hàng đã trả trước"));
  assert.equal(one(build(order()), "footer").lines[0], "Khi khách huỷ, tiền cọc không được hoàn lại. Xem đầy đủ: tourdao.vn/chinh-sach-thanh-toan");
});

// Sổ đại lý đợt 2, Task 12 (ADR-0078 điều 10; đặc tả P5): biên nhận có HAI người bán ⇒ khối tổng kết in từng phần (người bán, tổng, đã trả, còn lại / trả tại quầy);
// chân trang nói Tour Đảo là đối tác đặt vé của phần nhà cung cấp. Một người bán ⇒ y như cũ (không dòng phần).
test("biên nhận hai phần: tổng kết in từng phần theo người bán; phần nhà cung cấp «Trả tại quầy»; chân trang nêu vai đối tác đặt vé", () => {
  const goc = dungBienNhan(order({ status: "confirmed" }), COMPANY, { daTra: 1_000_000, conLai: 2_500_000 }, null);
  const hai: ReceiptDto = {
    ...goc,
    phan: [
      { nguoiBan: "CÔNG TY TNHH TOUR ĐẢO", vaiTourDao: "nguoi_ban", dichVu: ["Tour 4 đảo Nha Trang"], tong: 2_900_000, giamGia: 100_000, daTra: 1_000_000, conLai: 1_900_000, traTaiQuay: false },
      { nguoiBan: "i-resort", vaiTourDao: "doi_tac_dat_ve", dichVu: ["Vé tắm bùn"], tong: 600_000, giamGia: 0, daTra: 0, conLai: 600_000, traTaiQuay: true },
    ],
  };
  const m = buildConfirmation(hai, "Lê Minh Tuấn");
  const rows = one(m, "summary").rows;
  assert.equal(value(rows, "Phần 1 · CÔNG TY TNHH TOUR ĐẢO"), "2.900.000 ₫");
  assert.equal(value(rows, "Phần 2 · i-resort"), "600.000 ₫");
  assert.equal(value(rows, "Trả tại quầy i-resort"), "600.000 ₫");
  // Tổng của cả đơn vẫn ở đầu, không đổi.
  assert.equal(value(rows, "Tổng cộng"), "3.500.000 ₫");
  const chan = one(m, "footer").lines.join("\n");
  assert.match(chan, /Phần 2 do i-resort bán; Tour Đảo là đối tác đặt vé\./);
  // Phần nhà cung cấp đã trả đủ ⇒ «Còn lại 0 ₫», không «Trả tại quầy … 0 ₫».
  const du = one(buildConfirmation({ ...hai, phan: [hai.phan[0]!, { ...hai.phan[1]!, daTra: 600_000, conLai: 0 }] }, "Lê Minh Tuấn"), "summary").rows;
  assert.equal(value(du, "Trả tại quầy i-resort"), undefined);
  assert.equal(du.filter((r) => r.label === "Còn lại").at(-1)?.value, "0 ₫");
  // Một phần ⇒ không dòng «Phần …».
  const motPhan = one(buildConfirmation({ ...goc, phan: [hai.phan[0]!] }, "Lê Minh Tuấn"), "summary").rows;
  assert.ok(!motPhan.some((r) => r.label.startsWith("Phần ")));
});

// ---- HD-02-DT: biên nhận cho đơn của đối tác (đặc tả 2026-11-06-bien-nhan-don-doi-tac §3, §4) — máy chủ quyết mẫu (`ReceiptDto.mau`), bộ dựng chỉ rẽ nhánh theo đó ----
const buildDt = (o: DonMau, handler: string | null | typeof HANDLER_HIDDEN = "Lê Minh Tuấn"): ConfirmationModel =>
  buildConfirmation(dungBienNhan({ ...o, bookerLaDoiTac: true }, COMPANY, { daTra: o.paid, conLai: o.remaining }, null, false), handler);
const labels = (rows: { label: string }[]): string[] => rows.map((r) => r.label);
/** Đơn một dịch vụ giá khớp danh mục (không giá bị sửa), tổng 2.700.000. */
/** Đọc số từ chuỗi tiền đã định dạng ("-1.350.000 ₫" → -1350000): bỏ "₫", dấu chấm, khoảng trắng; giữ dấu trừ. */
const soTien = (v: string | undefined): number => Number((v ?? "0").replace(/[₫.\s]/g, ""));
/** Dòng đầu − Giảm giá − Giảm sau khi giao − dòng đã trả − Phải thu, tính từ các dòng của mô hình (dòng giảm mang dấu âm sẵn ⇒ cộng); 0 = khớp. */
function soDu(rows: { label: string; value: string }[]): number {
  const daTra = rows.find((r) => r.label === "Đã thu" || r.label === "Khách đã trả trước");
  const giam = (l: string): number => soTien(value(rows, l));
  return soTien(rows[0]!.value) + giam("Giảm giá") + giam("Giảm sau khi giao") - soTien(daTra?.value) - soTien(value(rows, "Phải thu"));
}
const donKhop = (o: Partial<DonMau> = {}): DonMau => order({ services: [svc({ items: [item()] })], subtotal: 2_700_000, discount: 0, giamGiaHieuLuc: 0, total: 2_700_000, paid: 0, remaining: 2_700_000, ...o });

test("HD-02-DT: phần đầu không logo, có mã mẫu, thương hiệu, khẩu hiệu, Hotline; không MST, không địa chỉ công ty", () => {
  const m = buildDt(order());
  assert.deepEqual(one(m, "header"), {
    kind: "header", logo: false, maMau: "Mẫu HD-02-DT", companyName: "Tour Đảo Nha Trang",
    lines: ["Trải nghiệm biển đảo tuyệt vời tại Khánh Hòa", "Hotline: 0845 256 256"],
  });
  const text = JSON.stringify(m);
  for (const banned of ["4201969169", "Vĩnh Điềm Trung", "CÔNG TY TNHH"]) assert.ok(!text.includes(banned), `không được có "${banned}"`);
});

test("ADR-0254 Đ3: HD-02-DT in dòng thương hiệu và khẩu hiệu của điểm đến của đơn (máy chủ đặt vào biên nhận)", () => {
  const m = buildDt(order({ chuAnh: { thuongHieu: "Tour Đảo Phú Quốc", khauHieu: "Biển xanh Phú Quốc" } }));
  assert.deepEqual(one(m, "header"), { kind: "header", logo: false, maMau: "Mẫu HD-02-DT", companyName: "Tour Đảo Phú Quốc", lines: ["Biển xanh Phú Quốc", "Hotline: 0845 256 256"] });
  const r = dungBienNhan({ ...order({ chuAnh: { thuongHieu: "Tour Đảo Phú Quốc", khauHieu: "Biển xanh Phú Quốc" } }), bookerLaDoiTac: true }, COMPANY, { daTra: 0, conLai: 0 }, null, false);
  assert.equal(r.thuongHieu, "Tour Đảo Phú Quốc");
  assert.equal(r.khauHieu, "Biển xanh Phú Quốc");
});

test("ADR-0254 Đ3: không in dòng trống — khẩu hiệu trống thì bỏ dòng; thương hiệu trống thì dùng tên công ty", () => {
  const h = one(buildDt(order({ chuAnh: { thuongHieu: "", khauHieu: "" } })), "header");
  assert.equal(h.companyName, COMPANY.name);
  assert.deepEqual(h.lines, ["Hotline: 0845 256 256"]);
});

test("ADR-0254 Đ3: mẫu nội bộ không đổi theo điểm đến (vẫn tên công ty, logo, không khẩu hiệu)", () => {
  const a = one(build(order()), "header");
  const b = one(build(order({ chuAnh: { thuongHieu: "Tour Đảo Phú Quốc", khauHieu: "Biển xanh Phú Quốc" } })), "header");
  assert.deepEqual(b, a);
  assert.ok(!JSON.stringify(b).includes("Phú Quốc"));
});

test("ADR-0254 Đ3: order-confirmation.ts không còn hai hằng thương hiệu, khẩu hiệu (chữ đọc từ điểm đến)", () => {
  const src = readFileSync(new URL("./order-confirmation.ts", import.meta.url), "utf8");
  assert.doesNotMatch(src, /\bTHUONG_HIEU\b|\bKHAU_HIEU\b/);
  assert.ok(!src.includes("Tour Đảo Nha Trang") && !src.includes("tuyệt vời tại Khánh Hòa"));
});

test("mẫu nội bộ: phần đầu giữ logo, không mã mẫu", () => {
  const h = one(build(order()), "header");
  assert.equal(h.logo, true);
  assert.equal(h.maMau, null);
});

test("HD-02-DT: khối khách — Họ tên khách, Số điện thoại, Địa chỉ (một điểm đón), Ghi chú; không email", () => {
  const c = one(buildDt(order()), "customer");
  assert.deepEqual(labels(c.rows), ["Họ tên khách", "Số điện thoại", "Địa chỉ", "Ghi chú"]);
  assert.equal(value(c.rows, "Địa chỉ"), "Khách sạn Sunrise");
  assert.ok(!JSON.stringify(c).includes("binh.tran@example.com"));
});

test("HD-02-DT: hai điểm đón khác nhau ⇒ khối khách không Địa chỉ, mỗi dịch vụ có Địa chỉ đón; « KS A » và «KS A» là một nơi", () => {
  const hai = buildDt(order({ services: [svc({ pickupPlace: "KS A" }), svc({ id: "svc_INTERNAL_2", pickupPlace: "KS B" })] }));
  assert.ok(!labels(one(hai, "customer").rows).includes("Địa chỉ"));
  const dv = blocksOf(hai, "service");
  assert.deepEqual(dv.map((s) => value(s.details, "Địa chỉ đón")), ["KS A", "KS B"]);
  assert.deepEqual(labels(dv[0]!.details), ["Khởi hành", "Giờ đón", "Địa chỉ đón", "Khách có mặt"]); // đặc tả 20/11: bảng đã ghi từng loại khách ⇒ bỏ «Số lượng»
  // một dịch vụ có điểm đón, dịch vụ kia không ⇒ vẫn một nơi
  const mot = buildDt(order({ services: [svc({ pickupPlace: "KS A" }), svc({ id: "svc_INTERNAL_2", ...NO_TRIP })] }));
  assert.equal(value(one(mot, "customer").rows, "Địa chỉ"), "KS A");
  // khác khoảng trắng hai đầu vẫn là một nơi
  const cung = buildDt(order({ services: [svc({ pickupPlace: " KS A " }), svc({ id: "svc_INTERNAL_2", pickupPlace: "KS A" })] }));
  assert.equal(value(one(cung, "customer").rows, "Địa chỉ"), "KS A");
  assert.ok(blocksOf(cung, "service").every((s) => value(s.details, "Địa chỉ đón") === undefined));
});

test("HD-02-DT: dịch vụ — Số lượng, Khởi hành, Giờ đón, Khách có mặt; cột Loại khách | SL | Giá công bố | Thành tiền", () => {
  const s = one(buildDt(donKhop()), "service");
  assert.deepEqual(labels(s.details), ["Số lượng", "Khởi hành", "Giờ đón", "Khách có mặt"]);
  assert.equal(value(s.details, "Giờ đón"), "07:00");
  assert.deepEqual(s.columns, { description: "Loại khách", quantity: "SL", unitPrice: "Giá công bố", lineTotal: "Thành tiền" });
});

test("HD-02-DT: dịch vụ có giá bị sửa ⇒ cột Đơn giá, dòng tổng đầu Tạm tính; dịch vụ theo nhóm / nhập tay ⇒ cột Mô tả", () => {
  const m = buildDt(order());
  assert.equal(one(m, "service").columns.unitPrice, "Đơn giá");
  assert.equal(one(m, "summary").rows[0]!.label, "Tạm tính");
  // Ca hỗn hợp: «Đơn giá»/«Tạm tính» cũng là chữ của mẫu nội bộ nên chưa phân biệt được hai mẫu; đi kèm dấu riêng của mẫu đối tác («Loại khách», mã mẫu) và so với mẫu nội bộ.
  const hon = order({ services: [svc({ items: [item()] }), svc({ id: "svc_INTERNAL_2" })], subtotal: 6_300_000, discount: 0, giamGiaHieuLuc: 0, total: 6_300_000, paid: 0, remaining: 6_300_000 });
  const dt = buildDt(hon);
  const [khop, sua] = blocksOf(dt, "service");
  assert.equal(one(dt, "header").maMau, "Mẫu HD-02-DT");
  assert.deepEqual([khop!.columns.description, khop!.columns.unitPrice], ["Loại khách", "Giá công bố"]);
  assert.deepEqual([sua!.columns.description, sua!.columns.unitPrice], ["Loại khách", "Đơn giá"]);
  assert.equal(one(dt, "summary").rows[0]!.label, "Tạm tính");
  // cùng đơn, mẫu nội bộ: không «Giá công bố», cột đầu «Mô tả», không mã mẫu
  const nb = build(hon);
  assert.ok(blocksOf(nb, "service").every((x) => x.columns.unitPrice === "Đơn giá" && x.columns.description === "Mô tả"));
  assert.equal(one(nb, "header").maMau, null);
  assert.equal(one(buildDt(donKhop({ services: [svc({ unit: "per4Pax", items: [item()] })] })), "service").columns.description, "Mô tả");
  assert.equal(one(buildDt(donKhop({ services: [svc({ kind: "manual", catalogCode: null, unit: "manual", items: [item({ catalogCode: null, paxCode: null, catalogPrice: null })] })] })), "service").columns.description, "Mô tả");
});

test("HD-02-DT: tổng — Tổng giá công bố, Giảm giá (khác 0), Khách đã trả trước (khác 0), Phải thu = conLai; cộng khớp", () => {
  const a = one(buildDt(donKhop()), "summary").rows;
  assert.deepEqual(labels(a), ["Tổng giá công bố", "Phải thu"]);
  assert.equal(value(a, "Phải thu"), "2.700.000 ₫");
  const b = one(buildDt(donKhop({ discount: 100_000, giamGiaHieuLuc: 100_000, total: 2_600_000, paid: 1_000_000, remaining: 1_600_000 })), "summary").rows;
  assert.deepEqual(labels(b), ["Tổng giá công bố", "Giảm giá", "Khách đã trả trước", "Phải thu"]);
  assert.equal(value(b, "Phải thu"), "1.600.000 ₫");
  assert.deepEqual(b.filter((r) => r.emphasis).map((r) => r.label), ["Phải thu"]);
  // cộng khớp tính từ CHÍNH các dòng của mô hình: dòng đầu − Giảm giá − Giảm sau khi giao − dòng đã trả = Phải thu
  assert.equal(soDu(b), 0, "ca (b): các dòng của mô hình cộng khớp Phải thu");
  const c = one(buildDt(donKhop({ paid: -50_000, remaining: 2_650_000 })), "summary").rows;
  assert.deepEqual(labels(c), ["Tổng giá công bố", "Khách đã trả trước", "Phải thu"]);
  assert.equal(value(c, "Khách đã trả trước"), "-50.000 ₫");
});

test("HD-02-DT: đã giao ⇒ dòng Đã thu thay Khách đã trả trước", () => {
  const rows = one(buildDt(donKhop({ status: "confirmed", deliveredAt: "2026-10-01T00:00:00.000Z", paid: 3_500_000, remaining: 0 })), "summary").rows;
  assert.ok(labels(rows).includes("Đã thu") && !labels(rows).includes("Khách đã trả trước"), JSON.stringify(labels(rows)));
  assert.equal(value(rows, "Phải thu"), "0 ₫");
});

test("HD-02-DT: đơn đã giao có giảm sau khi giao ⇒ dòng «Giảm sau khi giao» mang dấu âm, dòng đã trả là «Đã thu», các dòng cộng khớp Phải thu", () => {
  const o = donKhop({ status: "confirmed", deliveredAt: "2026-10-01T00:00:00.000Z", discount: 100_000, giamGiaHieuLuc: 100_000, total: 2_600_000, paid: 1_000_000, remaining: 1_600_000 });
  const rows = one(buildConfirmation(dungBienNhan({ ...o, bookerLaDoiTac: true }, COMPANY, { daTra: 1_000_000, conLai: 1_000_000, giamTru: 600_000 }, null, false), null), "summary").rows;
  assert.deepEqual(labels(rows), ["Tổng giá công bố", "Giảm giá", "Giảm sau khi giao", "Đã thu", "Phải thu"]);
  assert.equal(value(rows, "Giảm sau khi giao"), "-600.000 ₫");
  assert.equal(value(rows, "Phải thu"), "1.000.000 ₫");
  assert.equal(soDu(rows), 0, "2.700.000 − 100.000 − 600.000 − 1.000.000 = 1.000.000");
});

test("HD-02-DT: đơn huỷ ⇒ thân giống hệt thông báo huỷ của mẫu nội bộ, chỉ khác phần đầu", () => {
  const huy = { nhom: "KHACH_HUY" as const, daTra: 300_000, dangDoiChieu: 0, hoanTruocHuy: 0, daDuyet: 0, daChi: 0, daChuyen: 0, daDuyetChuyen: 0, han: "2026-10-01" };
  const dung = (doiTac: boolean) => buildConfirmation(dungBienNhan({ ...order(), status: "cancelled", bookerLaDoiTac: doiTac }, COMPANY, { daTra: 300_000, conLai: 0, huy }, null, false), null);
  const noiBo = dung(false);
  const doiTac = dung(true);
  assert.deepEqual(doiTac.blocks.slice(1), noiBo.blocks.slice(1));
  assert.notDeepEqual(doiTac.blocks[0], noiBo.blocks[0]);
  assert.equal((doiTac.blocks[0] as { maMau: string | null }).maMau, "Mẫu HD-02-DT");
});

test("HD-02-DT: nhiều người bán ⇒ giữ các dòng Phần … và câu vai từng phần", () => {
  const goc = dungBienNhan({ ...order({ status: "confirmed" }), bookerLaDoiTac: true }, COMPANY, { daTra: 1_000_000, conLai: 2_500_000 }, null, false);
  const hai: ReceiptDto = {
    ...goc,
    phan: [
      { nguoiBan: "CÔNG TY TNHH TOUR ĐẢO", vaiTourDao: "nguoi_ban", dichVu: ["Tour 4 đảo Nha Trang"], tong: 2_900_000, giamGia: 100_000, daTra: 1_000_000, conLai: 1_900_000, traTaiQuay: false },
      { nguoiBan: "i-resort", vaiTourDao: "doi_tac_dat_ve", dichVu: ["Vé tắm bùn"], tong: 600_000, giamGia: 0, daTra: 0, conLai: 600_000, traTaiQuay: true },
    ],
  };
  const dt = buildConfirmation(hai, "Lê Minh Tuấn");
  const nb = buildConfirmation({ ...hai, mau: "noi_bo" }, "Lê Minh Tuấn");
  const sauDt = one(dt, "summary").rows;
  const sauNb = one(nb, "summary").rows;
  assert.deepEqual(sauDt.slice(sauDt.findIndex((r) => r.label === "Phải thu") + 1), sauNb.slice(sauNb.findIndex((r) => r.label === "Còn lại") + 1));
  assert.ok(sauDt.some((r) => r.label === "Phần 2 · i-resort") && sauDt.some((r) => r.label === "Trả tại quầy i-resort"));
  assert.deepEqual(one(dt, "footer"), one(nb, "footer"));
  assert.match(one(dt, "footer").lines.join("\n"), /Phần 2 do i-resort bán; Tour Đảo là đối tác đặt vé\./);
});

// ---- Đợt C, Task 6: khối «Phí đưa đón» trên biên nhận (chủ 15/11, câu 3) ----
test("khối Phí đưa đón: «Miễn phí» chỉ cho dòng đơn giá 0 đồng; dòng số lượng 0 (đơn giá > 0) in 0 ₫; đơn nháp ghi «Phí đưa đón (dự kiến)»", () => {
  const dong = (o: Record<string, unknown>) => ({
    id: "fee_INTERNAL", legId: "leg_INTERNAL", serviceId: "svc_INTERNAL_1", direction: "OUT" as const, zoneCode: "ZONE_INTERNAL", zoneName: "Bãi Dài",
    kind: "PER_PAX" as const, returnPax: null, quantity: 2, unitPrice: 70000, lineTotal: 140000, description: "Phí đưa đón — chiều đi, Bãi Dài", ...o,
  });
  const phi = (duKien: boolean) => ({
    dong: [dong({}), dong({ id: "fee2", direction: "RETURN", unitPrice: 0, lineTotal: 0, description: "Phí đưa đón — chiều về, Bãi Dài" }), dong({ id: "fee3", quantity: 0, lineTotal: 0 })],
    thieu: [],
    duKien,
  });
  // ADR-0218 Đ3: khách lẻ mặc định gộp phí vào giá; khối «Phí đưa đón» chỉ còn khi công tắc «Hiện riêng» bật (hoặc mẫu đối tác) ⇒ dựng với công tắc bật.
  const buildRieng = (o: DonMau): ConfirmationModel => buildConfirmation(dungBienNhan(o, COMPANY, { daTra: o.paid, conLai: o.remaining }, null, false, true), "Lê Minh Tuấn");
  const lay = (m: ConfirmationModel) => blocksOf(m, "service").find((b) => b.name.startsWith("Phí đưa đón"))!;
  const nhap = lay(buildRieng(order({ phiDuaDon: phi(true) })));
  assert.equal(nhap.name, "Phí đưa đón (dự kiến)");
  assert.deepEqual(nhap.lines.map((l) => [l.quantity, l.lineTotal]), [["2", "140.000 ₫"], ["2", "Miễn phí"], ["0", "0 ₫"]]);
  const daChup = lay(buildRieng(order({ status: "confirmed", confirmedAt: "2026-09-21T01:00:00.000Z", phiDuaDon: phi(false) })));
  assert.equal(daChup.name, "Phí đưa đón");
  assert.deepEqual(daChup.lines.map((l) => l.lineTotal), ["140.000 ₫", "Miễn phí", "0 ₫"]);
});
