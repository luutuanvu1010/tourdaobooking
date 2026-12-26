// NT-F7 (sổ tiền lượt 1 — ADR-0025 đ5, bản làm mới §3 mục 12; kế hoạch Task 6e): sau "Đã giao – đã thu đủ", MỌI route GHI của module `orders` và `dispatch`
// từ chối SỚM bằng câu tiếng Việt (409 `order_delivered`) — danh sách route SINH TỪ MODULE THẬT (gói bằng esbuild, như src/route-access.test.ts), không
// danh sách tay. Mỗi route có MỘT dòng ở bảng CA (thân gửi để đi tới đúng bước kiểm — route kiểm thân trước thì thân phải hợp lệ); route mới không có dòng →
// đỏ; miễn trừ có tên + lý do (khuôn `MIEN` của src/bang-tin-guard.test.ts), mục miễn trừ trỏ route không tồn tại → đỏ. Route của `billing` (Hoàn thành, sổ)
// KHÔNG thuộc danh sách này (chạy được sau Đã giao). SQL chạy tay bị trigger 0044 chặn: src/migrations-orders-da-giao.test.ts (NT-D3).
// Ngoại lệ CÓ TÊN (danh sách `NGOAI_LE`, khác `MIEN` vì route có tác động lên đơn đã có): «Ân hạn» đơn Trả sau đã xong còn nợ (ADR-0181 Đ1); Xoá / Khôi phục đơn, kể cả đơn
// đã «Đối tác đã trả đủ» (ADR-0165 Đ1, ADR-0238 Đ6 — chỉ thêm / đóng dòng Thùng rác, không sửa đơn).
import { test } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import * as esbuild from "esbuild";
import type { AppModule } from "../../shared/router.ts";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { world, seedStaff } from "../../../tests/audit/harness.mjs";

const MODULES_DIR = fileURLToPath(new URL("..", import.meta.url));
const ROUTES: { module: string; method: string; path: string }[] = [];
for (const [dir, exp] of [["orders", "ordersModule"], ["dispatch", "dispatchModule"]] as const) {
  const built = await esbuild.build({ entryPoints: [join(MODULES_DIR, dir, "index.ts")], bundle: true, format: "esm", platform: "neutral", target: "es2022", write: false, logLevel: "silent" });
  const mod = (await import(`data:text/javascript;base64,${Buffer.from(built.outputFiles[0]!.text).toString("base64")}`)) as Record<string, AppModule>;
  for (const r of mod[exp]!.routes) if (r.method !== "GET") ROUTES.push({ module: dir, method: r.method, path: r.path });
}

/** Miễn trừ có tên: route ghi KHÔNG chạm một đơn đã có. */
const MIEN: { route: string; lyDo: string }[] = [
  { route: "POST /api/orders", lyDo: "tạo đơn MỚI — không có đơn đã Đã giao nào để khoá" },
  { route: "POST /api/orders/tinh-thu", lyDo: "tính thử hoa hồng trước khi gửi đơn (ADR-0243 Đ1): route chỉ đọc, không nhận mã đơn, không ghi dòng nào — không có đơn đã Đã giao nào để khoá" },
  { route: "POST /api/orders/tinh-thu-ho", lyDo: "ADR-0284 Đ4 mục 1: số điền sẵn cho đơn chưa lưu — chỉ đọc, không nhận mã đơn" },
  // ADR-0061 điều 6 (miễn trừ có tên, chủ duyệt kèm ADR): bảng ord_manual_service_policy thuộc orders nên route nằm ở orders (chỉ module chủ ghi bảng).
  { route: "POST /api/cai-dat/nhap-tay", lyDo: "đổi chính sách nhập tay toàn hệ thống, không ghi đơn nào, không có đơn để khoá" },
  { route: "POST /api/cai-dat/xac-nhan-don", lyDo: "đổi cờ «cần xác nhận» / công tắc tự xác nhận toàn hệ thống (ADR-0136 Đ1, Đ5), không ghi đơn nào, không có đơn để khoá" },
  { route: "POST /api/cai-dat/an-thong-tin-khach", lyDo: "đổi công tắc «Ẩn thông tin khách» toàn hệ thống (ADR-0154 Đ2.1), không ghi đơn nào, không có đơn để khoá" },
  { route: "POST /api/cai-dat/phi-don-bien-nhan", lyDo: "đổi công tắc «Hiện riêng phí đưa đón trên biên nhận khách lẻ» toàn hệ thống (ADR-0218 Đ3.4), chỉ đổi cách in, không ghi đơn nào, không có đơn để khoá" },
  { route: "POST /api/cai-dat/bat-buoc-gio-don", lyDo: "đổi công tắc «Bắt buộc giờ đón cho đơn đối tác» toàn hệ thống (ADR-0193 mục 1), không ghi đơn nào, không có đơn để khoá" },
  { route: "POST /api/cai-dat/chan-chua-gio-sat-ngay", lyDo: "đổi công tắc «Chặn đơn chưa có giờ đón khi sát ngày đón» toàn hệ thống (ADR-0227 Đ1), không ghi đơn nào, không có đơn để khoá" },
  { route: "POST /api/cai-dat/noi-don-doi-tac", lyDo: "đổi công tắc «Đối tác không nhập nơi đón» toàn hệ thống (ADR-0221 Đ1), không ghi đơn nào, không có đơn để khoá" },
  { route: "POST /api/cai-dat/o-dat-coc-doi-tac", lyDo: "đổi công tắc «Ô khách đặt cọc cho đối tác» toàn hệ thống (ADR-0236 Đ2), không ghi đơn nào, không có đơn để khoá" },
  { route: "POST /api/cai-dat/hanh-khach-doi-tac", lyDo: "đổi công tắc «Đối tác không nhập danh sách hành khách» toàn hệ thống (ADR-0228 Đ1), không ghi đơn nào, không có đơn để khoá" },
  { route: "POST /api/cai-dat/mien-du-ten-doi-tac", lyDo: "đổi công tắc «Đơn đối tác không cần đủ tên khách» toàn hệ thống (ADR-0228 Đ2), không ghi đơn nào, không có đơn để khoá" },
  { route: "POST /api/cai-dat/khong-can-gio-don", lyDo: "đổi công tắc «Đơn đối tác không cần giờ đón» toàn hệ thống (ADR-0228 Đ3), không ghi đơn nào, không có đơn để khoá" },
  { route: "POST /api/cai-dat/ban-hang-phu-trach", lyDo: "đổi giờ hành chính của lời mời người phụ trách toàn hệ thống (ADR-0142 Đ5), không ghi đơn nào, không có đơn để khoá" },
  { route: "POST /api/tra-luc-checkin/dich-vu", lyDo: "đặt / đổi dấu «Trả lúc check-in» của một nhóm hay dịch vụ (ADR-0237 Đ2), bảng cài đặt ord_checkin_service_rule, không ghi đơn nào, không có đơn để khoá" },
  { route: "POST /api/tra-luc-checkin/dich-vu/go", lyDo: "gỡ dấu «Trả lúc check-in» (ADR-0237 Đ2), không ghi đơn nào, không có đơn để khoá" },
  { route: "POST /api/cai-dat/khung-gio-don", lyDo: "đổi khung giờ đón toàn hệ thống (ADR-0134 Đ6), không ghi đơn nào, không có đơn để khoá" },
  // ADR-0089 đ8: phân loại lý do huỷ chỉ chạy trên ĐƠN ĐÃ HUỶ; đơn đã Đã giao không huỷ được (ADR-0025 đ1) ⇒ route trả 409 invalid_state "đơn chưa huỷ".
  // ADR-0032: hai route cài đặt / đặt lại hạn mức Từ chối của dispatch — không ghi đơn nào (sổ sự kiện + cài đặt), không có đơn để khoá.
  { route: "POST /api/dispatch/han-muc-tu-choi/chinh-sach", lyDo: "đổi cài đặt hạn mức Từ chối toàn hệ thống (ADR-0032 điều 7), không ghi đơn nào" },
  { route: "POST /api/dispatch/han-muc-tu-choi/dat-lai", lyDo: "đặt lại số lần Từ chối của hướng dẫn viên (ADR-0032 điều 7) — dòng RESET không gắn đơn" },
  { route: "POST /api/orders/:id/cancel-reason", lyDo: "chỉ đơn đã huỷ — đơn đã Đã giao không bao giờ huỷ được (ADR-0025 đ1), route trả 409 invalid_state" },
];

const SA = "55555555-5555-4555-8555-555555555555";
const HDV = "22222222-2222-4222-8222-222222222222";
/** Bảng ca: route → thân gửi (đi tới đúng bước kiểm). Kỳ vọng mọi dòng: 409 `order_delivered`. */
const CA: Record<string, unknown> = {
  "PUT /api/orders/:id": {},
  "PUT /api/orders/:id/trip": {},
  "POST /api/orders/:id/legs": {},
  "PUT /api/orders/:id/legs/:legId": {},
  "POST /api/orders/:id/legs/:legId/close": {},
  "POST /api/orders/:id/legs/:legId/replace": {},
  "POST /api/orders/:id/legs/:legId/short-notice": { lyDo: "KHAC" },
  "POST /api/orders/:id/passengers": {},
  "PUT /api/orders/:id/booker": {},
  "PUT /api/orders/:id/tien-khach": {}, // ADR-0284 Đ4: đơn luật sổ cũ khoá như mọi lệnh sửa đơn. Riêng đơn luật mới, số «khách đã trả đối tác» còn sửa được tới «Hoàn thành» (src/so-luong-a-tien-khach.test.ts)
  "POST /api/orders/:id/status": { status: "cancelled" },
  "PUT /api/orders/:id/handler": { staffId: HDV },
  "POST /api/orders/:id/handler-cancel": { reason: "customer_requested" },
  "POST /api/orders/:id/handler-money-edit": {},
  "POST /api/tra-sau/don/:id/duyet": {}, // ADR-0273 Đ1 mục 2a: đơn đã «Đối tác đã trả đủ» không duyệt trả sau được — 409 order_delivered TRƯỚC khi đọc thân (lý do)
  "POST /api/orders/:id/money-edit": {}, // ADR-0063 D1 (văn phòng sửa số khách) — 409 TRƯỚC khi đọc thân
  // Sổ đại lý đợt 1 (Task 5): ghi mức hoa hồng tay — thân HỢP LỆ (route kiểm thân trước đơn); đơn Đã giao ⇒ 409 order_delivered trước cả bước tìm bản chụp.
  "POST /api/orders/:id/thuong-mai/:serviceId": { lyDo: "thoả thuận miệng với CTV Lan", hoaHong: { kieu: "RATE", tyLeBp: 1500 } },
  // Sổ đại lý đợt 2 (Task 6): «Chụp bù» — không thân; đơn Đã giao ⇒ 409 order_delivered trước bước đếm bản chụp.
  "POST /api/orders/:id/chup-bu": {},
  // ADR-0136 (Task 3.3): bốn route của bước xác nhận (gui-don thêm ở Task 3.4) — đơn Đã giao đã xác nhận, không còn là nháp ⇒ 409 order_delivered TRƯỚC mọi bước kiểm khác. Thân quyết định hợp lệ (route kiểm thân trước).
  "POST /api/orders/:id/gui-don": {}, // Task 3.4: Gửi đơn của Đối tác — Toàn quyền giữ ô order.submit (any) ⇒ qua cổng quyền rồi 409 order_delivered
  "POST /api/orders/:id/gui-xac-nhan": {},
  "POST /api/orders/:id/rut-xac-nhan": {},
  // ADR-0213 Đ8 (mốc B2 Task 16): ba lệnh «chờ người quản lý» — đơn Đã giao không còn là nháp ⇒ 409 order_delivered sau cổng quyền (Toàn quyền giữ order.modify / order.submit any).
  "POST /api/orders/:id/gui-quan-ly": {},
  "POST /api/orders/:id/rut-gui-quan-ly": {},
  "POST /api/orders/:id/tra-lai": { lyDo: "KHAC" },
  "POST /api/orders/:id/quyet-dinh": { ketQua: "CON_VE", yeuCauId: "99999999-9999-4999-8999-000000000099", updatedAt: "x" },
  // ADR-0030 điều 1 (nút Từ chối): chỉ CHÍNH người phụ trách qua được chốt đúng người (Toàn quyền không phụ trách → 403 có chủ ý) ⇒ dòng này gọi bằng người phụ
  // trách của đơn khoá (HDV, xem NGUOI_GOI) — vẫn phải 409 order_delivered.
  "POST /api/orders/:id/handler-refuse": { lyDo: "BAN_LICH" },
  // ADR-0142: ba route ghi của người phụ trách.
  "POST /api/orders/:id/ban-hang/nhan": {},
  "POST /api/orders/:id/ban-hang/tu-choi": {},
  "PUT /api/orders/:id/ban-hang": { staffId: HDV },
};
/**
 * NGOẠI LỆ CÓ TÊN (khác `MIEN`: route này CÓ ghi một đơn đã có): route ghi được phép chạy sau «Đối tác đã trả đủ». Mỗi mục nêu ADR chủ duyệt và mã lỗi mong đợi trên đơn
 * mẫu của bài dưới (đơn Trả trước đã Đã giao) — mã đó KHÔNG được là `order_delivered`, và đơn vẫn không đổi. Thêm mục mới phải có ADR; mục trỏ route không tồn tại → đỏ.
 */
const NGOAI_LE: { route: string; lyDo: string; than: unknown; maMongDoi: string }[] = [
  {
    route: "POST /api/tra-sau/don/:id/an-han",
    lyDo: "ADR-0181 Đ1: «Ân hạn» đơn Trả sau đã xong còn nợ — chỉ ba cột hạn trả đổi (trigger 0146); đơn mẫu là Trả trước nên route dừng ở bước hình thức thanh toán",
    than: { hanMoi: "2026-12-01T00:00:00.000Z", lyDo: "khách xin thêm hai ngày" },
    maMongDoi: "khong_phai_don_tra_sau",
  },
  // ADR-0238 (Task 3 thêm route; Task 5 xếp ở đây): Xoá / Khôi phục CÓ tác động lên một đơn đã có, kể cả đơn đã «Đối tác đã trả đủ» — nhưng chỉ thêm / đóng dòng Thùng rác (bảng
  // riêng ord_order_trash, HC 5.5), không sửa dòng nào của đơn. Thân của bài làm route dừng ở bước lý do (400 `ly_do`): gọi thật thì đơn mẫu bị xoá và các route sau trả 410 thay vì 409.
  {
    route: "POST /api/orders/:id/xoa",
    lyDo: "ADR-0165 Đ1 (đọc theo ADR-0238): Toàn quyền xoá được cả đơn đã Đã giao, đơn có tiền — lệnh không bị khoá sau «Đối tác đã trả đủ»",
    than: { lyDo: "Khách gọi 0905123456 huỷ" }, // Xoá không bắt buộc lý do từ 3.64: thân trống sẽ xoá thật đơn mẫu; lý do có số điện thoại vẫn 400 `ly_do`
    maMongDoi: "ly_do",
  },
  {
    route: "POST /api/orders/:id/khoi-phuc",
    lyDo: "ADR-0238 Đ6 (Trọng tâm soát 5): khôi phục y nguyên mọi đơn đã xoá, kể cả đơn đã Đã giao — không bị khoá sau «Đối tác đã trả đủ»",
    // Bằng chứng chạy thật (xoá rồi khôi phục một đơn ĐÃ GIAO có tiền, mọi số như cũ): src/thung-rac-so-tien.test.ts, bài «tiêu chí 1, 2, 5».
    than: {},
    maMongDoi: "ly_do",
  },
  // ADR-0288 (chủ duyệt 2026-12-26: «Mọi đơn kể cả đơn có tiền»): xoá hẳn đơn đang ở «Dữ liệu đã xoá», kể cả đơn đã Đã giao. Bằng chứng chạy thật: src/xoa-han-don.test.ts.
  { route: "POST /api/orders/xoa-han", lyDo: "ADR-0288 Đ1: mọi đơn ở «Dữ liệu đã xoá», không theo mã đơn trên đường dẫn", than: {}, maMongDoi: "invalid_input" },
  { route: "POST /api/orders/xoa-han/xem-truoc", lyDo: "ADR-0288 Đ2: chỉ đọc (xem trước)", than: {}, maMongDoi: "invalid_input" },
];
/** Route mà Toàn quyền KHÔNG qua được chốt riêng của route (không phải ô quyền) — gọi bằng người duy nhất qua được chốt; kỳ vọng vẫn là 409 order_delivered. */
const NGUOI_GOI: Record<string, string> = { "POST /api/orders/:id/handler-refuse": HDV };
const khoa = (r: { method: string; path: string }) => `${r.method} ${r.path}`;

test("NT-F7: danh sách route ghi của orders + dispatch (sinh từ module thật) = bảng CA ∪ MIEN; không mục thừa", () => {
  assert.ok(ROUTES.length >= 13, `chống bài rỗng: ${ROUTES.length} route ghi`);
  const that = ROUTES.map(khoa).sort();
  for (const m of MIEN) assert.ok(that.includes(m.route), `mục miễn trừ trỏ route không tồn tại: ${m.route}`);
  for (const k of Object.keys(CA)) assert.ok(that.includes(k), `dòng CA trỏ route không tồn tại: ${k}`);
  for (const n of NGOAI_LE) assert.ok(that.includes(n.route), `mục ngoại lệ trỏ route không tồn tại: ${n.route}`);
  for (const n of NGOAI_LE) assert.ok(!(n.route in CA) && !MIEN.some((m) => m.route === n.route), `route vừa là ngoại lệ vừa ở CA/MIEN: ${n.route}`);
  assert.deepEqual(
    NGOAI_LE.map((n) => n.route),
    ["POST /api/tra-sau/don/:id/an-han", "POST /api/orders/:id/xoa", "POST /api/orders/:id/khoi-phuc", "POST /api/orders/xoa-han", "POST /api/orders/xoa-han/xem-truoc"],
    "ngoại lệ sau «Đối tác đã trả đủ» chỉ có đúng «Ân hạn» (ADR-0181), Xoá / Khôi phục (ADR-0165 Đ1, ADR-0238 Đ6), Xoá hẳn (ADR-0288) — thêm mục phải có ADR chủ duyệt",
  );
  const thieu = that.filter((k) => !(k in CA) && !MIEN.some((m) => m.route === k) && !NGOAI_LE.some((n) => n.route === k));
  assert.deepEqual(thieu, [], "route ghi mới của orders/dispatch phải có dòng ở CA (quyết định: bị khoá sau Đã giao) hoặc miễn trừ có lý do");
});

test("NT-F7: sau Đã giao, MỌI route ghi của orders + dispatch (Toàn quyền gọi — qua mọi ô) trả 409 order_delivered bằng câu tiếng Việt; dữ liệu đơn không đổi", async () => {
  const w = world();
  seedStaff(w.sqlite, { id: SA, phone: "0900000006", name: "Toàn Quyền", perms: ["SUPER_ADMIN"] });
  seedStaff(w.sqlite, { id: HDV, phone: "0900000002", name: "Nam HDV", perms: ["FIELD"] });
  const id = "99999999-9999-4999-8999-000000000001";
  const legId = "99999999-9999-4999-8999-000000000002";
  const AT = "2026-09-01T00:00:00.000Z";
  const homNay = new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
  w.sqlite.prepare(`INSERT INTO orders (id, order_code, staff_id, status, customer_name, customer_phone, subtotal, total, remaining_amount, created_at, updated_at)
    VALUES (?, 'TD-KHOA', ?, 'draft', 'Khách Giả', '0900000099', 100000, 100000, 100000, ?, ?)`).run(id, SA, AT, AT);
  w.sqlite.prepare(`INSERT INTO order_service (pickup_choice, id, order_id, name, unit, pax_adult, depart_date) VALUES ('KHONG_DON', 'svc-khoa', ?, 'Vé', 'perPax', 1, ?)`).run(id, homNay);
  w.sqlite.prepare(`INSERT INTO order_item (id, order_id, service_id, description, quantity, unit_price, line_total) VALUES ('it-khoa', ?, 'svc-khoa', 'Người lớn', 1, 100000, 100000)`).run(id);
  w.sqlite.prepare(`INSERT INTO ord_transfer_leg (id, order_id, order_service_id, direction, pickup_date, pickup_place, created_at, updated_at) VALUES (?, ?, 'svc-khoa', 'OUT', ?, 'Khách sạn', ?, ?)`)
    .run(legId, id, homNay, AT, AT);
  w.sqlite.prepare(`UPDATE orders SET status = 'confirmed', confirmed_at = ?, updated_at = ? WHERE id = ?`).run(AT, AT, id);
  w.sqlite.prepare(`INSERT INTO dsp_assignment (id, order_id, task_kind_code, party_id, status_code, valid_from_at, created_at, created_by, updated_at, updated_by)
    VALUES ('a-khoa', ?, 'HANDLE', ?, 'PENDING', ?, ?, NULL, ?, NULL)`).run(id, `pty-${HDV}`, AT, AT, AT);
  w.sqlite.prepare(`UPDATE orders SET delivered_at = ?, delivered_by = ?, updated_at = ? WHERE id = ?`).run(AT, SA, AT, id);
  const truoc = JSON.stringify(w.q("SELECT * FROM orders WHERE id = ?", id));
  for (const n of NGOAI_LE) {
    const [method, path] = n.route.split(" ") as [string, string];
    const res = await w.call(method, path.replace(":id", id), { as: SA, body: n.than });
    assert.equal(res.json?.error?.code, n.maMongDoi, `${n.route} (ngoại lệ ADR): ${res.text}`);
  }
  for (const r of ROUTES.filter((x) => !MIEN.some((m) => m.route === khoa(x)) && !NGOAI_LE.some((n) => n.route === khoa(x)))) {
    const path = r.path.replace(":id", id).replace(":legId", legId);
    const res = await w.call(r.method, path, { as: NGUOI_GOI[khoa(r)] ?? SA, body: CA[khoa(r)] });
    assert.equal(res.status, 409, `${khoa(r)} (${r.module}): ${res.text}`);
    assert.equal(res.json?.error?.code, "order_delivered", `${khoa(r)}: ${res.text}`);
    assert.match(res.json.error.message, /^Đơn đã ở bước Đối tác đã trả đủ/, khoa(r));
  }
  assert.equal(JSON.stringify(w.q("SELECT * FROM orders WHERE id = ?", id)), truoc, "đơn không đổi");
  const chiTiet = await w.call("GET", `/api/orders/${id}`, { as: SA });
  assert.equal(chiTiet.json.canModify, false, "chi tiết đơn đã Đã giao: không còn nút sửa");
});

test("T-1 (kiểm độc lập): ĐUA — route đọc 'chưa Đã giao', người khác bấm Đã giao ngay trước lô ghi → trigger 0044 chặn, route trả 409 order_delivered tiếng Việt (không 500), dữ liệu không đổi", async () => {
  const w = world();
  seedStaff(w.sqlite, { id: SA, phone: "0900000006", name: "Toàn Quyền", perms: ["SUPER_ADMIN"] });
  const id = "99999999-9999-4999-8999-000000000011";
  const AT = "2026-09-01T00:00:00.000Z";
  const homNay = new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
  w.sqlite.prepare(`INSERT INTO orders (id, order_code, staff_id, status, customer_name, customer_phone, subtotal, total, remaining_amount, created_at, updated_at)
    VALUES (?, 'TD-DUA', ?, 'draft', 'Khách Giả', '0900000099', 100000, 100000, 100000, ?, ?)`).run(id, SA, AT, AT);
  w.sqlite.prepare(`INSERT INTO order_service (pickup_choice, id, order_id, name, unit, pax_adult, depart_date) VALUES ('KHONG_DON', 'svc-dua', ?, 'Vé', 'perPax', 1, ?)`).run(id, homNay);
  w.sqlite.prepare(`INSERT INTO order_item (id, order_id, service_id, description, quantity, unit_price, line_total) VALUES ('it-dua', ?, 'svc-dua', 'Người lớn', 1, 100000, 100000)`).run(id);
  w.sqlite.prepare(`UPDATE orders SET status = 'confirmed', confirmed_at = ?, updated_at = ? WHERE id = ?`).run(AT, AT, id);
  // Bọc lô ghi KẾ TIẾP: "người khác" bấm Đã giao ngay trước lô (tất định — khuôn chenTruocLo của lo-ghi.test.ts).
  const goc = w.env.DB.batch;
  let daChen = false;
  w.env.DB.batch = async (stmts: unknown[]) => {
    w.env.DB.batch = goc;
    daChen = true;
    w.sqlite.prepare(`UPDATE orders SET delivered_at = ?, delivered_by = ? WHERE id = ?`).run(AT, SA, id);
    return goc(stmts);
  };
  const orig = console.warn;
  console.warn = () => {};
  let res;
  try {
    res = await w.call("POST", `/api/orders/${id}/status`, { as: SA, body: { status: "cancelled", lyDo: "KHACH_DOI_Y" } });
  } finally {
    console.warn = orig;
  }
  assert.equal(daChen, true, "route đi qua db.batch (ca đua thật sự xảy ra)");
  assert.equal(res.status, 409, res.text);
  assert.equal(res.json?.error?.code, "order_delivered", res.text);
  assert.match(res.json.error.message, /^Đơn đã ở bước Đối tác đã trả đủ/);
  assert.doesNotMatch(res.text, /SQLITE|D1_ERROR/);
  assert.equal(w.q("SELECT status FROM orders WHERE id = ?", id)[0].status, "confirmed", "lô huỷ: đơn không bị huỷ");
});
