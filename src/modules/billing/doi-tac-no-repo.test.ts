// Thẻ «Đối tác nợ» của màn Sổ công nợ — việc V1 của kế hoạch docs/superpowers/plans/2026-12-24-man-tong-no-doi-tac-ke-hoach.md; đặc tả
// docs/superpowers/specs/2026-12-24-man-tong-no-doi-tac.md mục 3 gạch «Đơn nào được tính». Câu đọc «đơn được tính»: đơn ĐÃ XÁC NHẬN, chưa huỷ, chưa «Hoàn thành», có bên đặt —
// đọc qua view công bố của orders (billing không đọc thẳng bảng `orders`). Khung thử thật (tests/audit/xac-nhan-khung.mjs); đơn dựng thẳng bằng INSERT để có đủ mọi trạng thái
// mà không phải lập qua form; «Đối tác đã trả đủ», «Hoàn thành» và Thùng rác đi qua route thật. Tên người, SĐT là GIẢ.
import { test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { A, ACC, PARTNER, SUP, setup } from "../../../tests/audit/xac-nhan-khung.mjs";
import { gieoBanChup } from "../../../tests/audit/gieo-ban-chup.mjs";
import { gieoLyDoHuy } from "../../../tests/audit/huy-don.mjs";
import { LOAI_NGUOI_MUA_MOI } from "../../shared/roles.ts";
import { donTinhCongNo } from "./doi-tac-no-repo.ts";

type W = ReturnType<typeof setup>;
const AT = "2026-12-01T00:00:00.000Z";
const BEN = `pty-${PARTNER}`;
const vnHomNay = () => new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
let seq = 0;
const uuid = () => `d0170000-0000-4000-8000-${String(++seq).padStart(12, "0")}`;

interface Don { ma: string; status?: "draft" | "confirmed" | "cancelled"; booker?: string | null; traSau?: boolean; hanTra?: string | null; hetAnHan?: string | null }
/** Đơn dựng thẳng: chèn NHÁP (trigger chỉ cho thêm dịch vụ vào đơn nháp) rồi mới đổi trạng thái — khuôn `donDaXacNhan` của lo-ghi.test.ts. */
function chen(w: W, d: Don): string {
  const id = uuid();
  w.sqlite.prepare(`INSERT INTO orders (id, order_code, staff_id, status, customer_name, customer_phone, subtotal, total, remaining_amount, booker_party_id, payment_term, created_at, updated_at)
    VALUES (?, ?, ?, 'draft', 'Khách Giả', '0900000099', 600000, 600000, 600000, ?, ?, ?, ?)`).run(id, d.ma, A, d.booker === undefined ? BEN : d.booker, d.traSau ? "CREDIT" : "PREPAID", AT, AT);
  w.sqlite.prepare(`INSERT INTO order_service (id, order_id, name, unit, pax_adult, depart_date) VALUES (?, ?, 'Tour thường', 'perPax', 2, ?)`).run(`${id}-s`, id, vnHomNay());
  w.sqlite.prepare(`INSERT INTO order_item (id, order_id, service_id, description, quantity, unit_price, line_total) VALUES (?, ?, ?, 'Người lớn', 2, 300000, 600000)`).run(`${id}-i`, id, `${id}-s`);
  if ((d.status ?? "confirmed") === "draft") return id;
  w.sqlite.prepare(`UPDATE orders SET status = 'confirmed', confirmed_at = ?, updated_at = ?, credit_due_at = ?, credit_grace_until = ?, credit_due_date = ? WHERE id = ?`)
    .run(AT, AT, d.hanTra ?? null, d.hetAnHan ?? null, d.hanTra ? d.hanTra.slice(0, 10) : null, id);
  gieoBanChup(w.sqlite, id); // thiếu bản chụp thì trigger của billing chặn «Đã giao»
  if (d.status === "cancelled") {
    gieoLyDoHuy(w.sqlite, id); // trigger `orders_cancel_requires_reason`: lý do trước, rồi mới đổi trạng thái
    w.sqlite.prepare("UPDATE orders SET status = 'cancelled' WHERE id = ?").run(id);
  }
  return id;
}
/** Đi luồng thật tới «Đối tác đã trả đủ» (Kế toán ghi «Công ty thu» tiền mặt đủ phải thu, Toàn quyền bấm bước) và, nếu cần, «Hoàn thành». */
async function chot(w: W, id: string, hoanThanh: boolean): Promise<void> {
  const thu = await w.call("POST", `/api/orders/${id}/payments`, { as: ACC, body: { soTien: 600_000, hinhThuc: "CASH", nguoiThu: "cong_ty" } });
  assert.equal(thu.status, 201, thu.text);
  const giao = await w.call("POST", `/api/orders/${id}/delivered`, { as: SUP, body: {} });
  assert.equal(giao.status, 200, giao.text);
  if (!hoanThanh) return;
  const xong = await w.call("POST", `/api/orders/${id}/completed`, { as: ACC, body: {} });
  assert.equal(xong.status, 200, xong.text);
}
const doc = async (w: W) => new Map((await donTinhCongNo(w.env.DB)).map((r) => [r.order_code, r]));

test("V1: đơn nháp, đơn chờ xác nhận (vẫn là nháp), đơn đã huỷ, đơn đã «Hoàn thành», đơn không bên đặt KHÔNG ra; đơn đã xác nhận có ra", async () => {
  const w = setup();
  chen(w, { ma: "TD-NHAP", status: "draft" });
  chen(w, { ma: "TD-HUY", status: "cancelled" });
  await chot(w, chen(w, { ma: "TD-XONG" }), true);
  chen(w, { ma: "TD-KHONG-BEN", booker: null });
  const mo = chen(w, { ma: "TD-MO" });
  const ra = await doc(w);
  assert.deepEqual([...ra.keys()].sort(), ["TD-MO"], "chỉ đơn đã xác nhận, chưa «Hoàn thành», có bên đặt");
  assert.deepEqual(ra.get("TD-MO"), { id: mo, order_code: "TD-MO", staff_id: A, booker_party_id: BEN, tra_sau: 0, credit_due_at: null, credit_grace_until: null, chi_khach_le: 0, da_xoa: 0 });
});

test("V1: đơn đã qua bước «Đối tác đã trả đủ» mà chưa «Hoàn thành» VẪN ra", async () => {
  const w = setup();
  const id = chen(w, { ma: "TD-DA-GIAO" });
  await chot(w, id, false);
  assert.ok(w.q("SELECT delivered_at FROM orders WHERE id = ?", id)[0].delivered_at, "đơn đã ở bước «Đối tác đã trả đủ»");
  assert.deepEqual([...(await doc(w)).keys()], ["TD-DA-GIAO"]);
});

test("V1: đơn trong Thùng rác VẪN ra, mang cờ `da_xoa` (đặc tả mục 3, 7 «Đơn trong Thùng rác vẫn tính»); khôi phục thì hết cờ", async () => {
  const w = setup();
  const id = chen(w, { ma: "TD-XOA" });
  chen(w, { ma: "TD-SONG" });
  const co = async () => Object.fromEntries([...(await doc(w))].map(([ma, r]) => [ma, r.da_xoa]));
  assert.deepEqual(await co(), { "TD-SONG": 0, "TD-XOA": 0 });
  const xoa = await w.call("POST", `/api/orders/${id}/xoa`, { as: SUP, body: { lyDo: "Xoá thử để kiểm thẻ Đối tác nợ" } });
  assert.equal(xoa.status, 200, xoa.text);
  assert.deepEqual(await co(), { "TD-SONG": 0, "TD-XOA": 1 }, "đơn đã xoá vẫn được tính, kèm cờ");
  const kp = await w.call("POST", `/api/orders/${id}/khoi-phuc`, { as: SUP, body: { lyDo: "Xoá nhầm, khôi phục" } });
  assert.equal(kp.status, 200, kp.text);
  assert.deepEqual(await co(), { "TD-SONG": 0, "TD-XOA": 0 });
});

test("V1: hình thức thanh toán và hai mốc hạn trả đi kèm từng đơn (đơn trả sau chưa có hạn: hai mốc trống)", async () => {
  const w = setup();
  chen(w, { ma: "TD-NGAY" });
  chen(w, { ma: "TD-SAU", traSau: true, hanTra: "2026-12-20T03:00:00.000Z", hetAnHan: "2026-12-20T15:00:00.000Z" });
  chen(w, { ma: "TD-SAU-CHO-HAN", traSau: true });
  const ra = await doc(w);
  assert.deepEqual(
    ["TD-NGAY", "TD-SAU", "TD-SAU-CHO-HAN"].map((m) => [ra.get(m)?.tra_sau, ra.get(m)?.credit_due_at, ra.get(m)?.credit_grace_until]),
    [[0, null, null], [1, "2026-12-20T03:00:00.000Z", "2026-12-20T15:00:00.000Z"], [1, null, null]],
  );
});

/** Hồ sơ dựng thẳng, mang đúng các loại vai đang mở trong `vai`. */
function hoSo(w: W, id: string, vai: string[]): string {
  w.sqlite.prepare("INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES (?, 'PERSON', ?, 1, ?, ?)").run(id, `Hồ Sơ ${id}`, AT, AT);
  vai.forEach((v, i) => w.sqlite.prepare("INSERT INTO pty_party_role (id, party_id, role_type_code, valid_from_date, created_at, updated_at) VALUES (?, ?, ?, '2026-01-01', ?, ?)").run(`${id}-r${i}`, id, v, AT, AT));
  return id;
}

// Sửa sau lượt kiểm kế hoạch (điểm 2): «Khách lẻ» = bên đặt ĐANG mang loại «Khách lẻ» và KHÔNG mang loại đối tác nào khác; «loại đối tác» theo đúng định nghĩa billing đang dùng
// cho hạn mức và «Duyệt trả sau» (vai đang mở thuộc nhóm EXTERNAL, hoặc nhóm OTHER có nhãn đối tác) — KHÔNG mượn vị từ phí đưa đón (vị từ đó còn tuỳ danh sách được hưởng đang bật).
test("V1: cờ «chỉ Khách lẻ» của từng đơn — chỉ «Khách lẻ» ⇒ 1; mang thêm một loại đối tác khác (kể cả loại không nằm trong danh sách được hưởng, hoặc đã bị tắt hưởng) ⇒ 0; không loại nào ⇒ 0", async () => {
  const w = setup();
  // Một loại đối tác tạo qua đường thật (Thiết lập → Loại đối tác): nhóm OTHER, có nhãn đối tác — nhánh thứ hai của định nghĩa «loại đối tác».
  const tao = await w.call("POST", "/api/pricing/loai-doi-tac", { as: SUP, body: { ten: "Loại thử thẻ nợ" } });
  assert.equal(tao.status, 201, tao.text);
  const loaiNhan = String(tao.json.loai.code);
  assert.deepEqual({ ...w.q("SELECT role_group, is_partner_label FROM v_pty_role_type WHERE code = ?", loaiNhan)[0] }, { role_group: "OTHER", is_partner_label: 1 }, "chống bài rỗng");
  const ben: Record<string, string> = {
    "TD-LE": hoSo(w, "pty-chi-le", [LOAI_NGUOI_MUA_MOI]),
    "TD-LE-KHACH": hoSo(w, "pty-le-va-vai-thuong", [LOAI_NGUOI_MUA_MOI, "CUSTOMER"]), // CUSTOMER: nhóm OTHER, không có nhãn đối tác ⇒ vẫn chỉ là khách lẻ
    "TD-LE-DL": hoSo(w, "pty-le-va-dai-ly", [LOAI_NGUOI_MUA_MOI, "TRAVEL_AGENCY"]),
    "TD-LE-TX": hoSo(w, "pty-le-va-tai-xe-doi-tac", [LOAI_NGUOI_MUA_MOI, "DRIVER_EXTERNAL"]), // nhóm EXTERNAL nhưng KHÔNG nằm trong danh sách được hưởng
    "TD-LE-CTV": hoSo(w, "pty-le-va-ctv-tat-huong", [LOAI_NGUOI_MUA_MOI, "COLLABORATOR"]), // loại bị tắt hưởng bên dưới
    "TD-LE-NHAN": hoSo(w, "pty-le-va-loai-nhan-doi-tac", [LOAI_NGUOI_MUA_MOI, loaiNhan]), // loại đối tác do Nền tảng tạo: nhóm OTHER, có nhãn đối tác
    "TD-DL": hoSo(w, "pty-chi-dai-ly", ["TRAVEL_AGENCY"]),
    "TD-TRONG": hoSo(w, "pty-khong-loai", []),
  };
  assert.equal(w.q("SELECT count(*) AS n FROM v_prc_beneficiary_role WHERE role_type_code = 'DRIVER_EXTERNAL'")[0].n, 0, "chống bài rỗng: loại này không nằm trong danh sách được hưởng");
  w.sqlite.prepare("UPDATE prc_beneficiary_role SET active = 0 WHERE role_type_code = 'COLLABORATOR'").run();
  for (const [ma, booker] of Object.entries(ben)) chen(w, { ma, booker });
  chen(w, { ma: "TD-TK-DOI-TAC" });
  const ra = await doc(w);
  assert.deepEqual(
    Object.fromEntries([...ra].map(([ma, r]) => [ma, r.chi_khach_le])),
    { "TD-LE": 1, "TD-LE-KHACH": 1, "TD-LE-DL": 0, "TD-LE-TX": 0, "TD-LE-CTV": 0, "TD-LE-NHAN": 0, "TD-DL": 0, "TD-TRONG": 0, "TD-TK-DOI-TAC": 0 },
  );
  // Đóng loại «Khách lẻ» thì thôi là khách lẻ (đọc vai ĐANG MỞ).
  w.sqlite.prepare("UPDATE pty_party_role SET valid_to_date = '2026-06-30' WHERE party_id = ?").run(ben["TD-LE"]);
  assert.equal((await doc(w)).get("TD-LE")?.chi_khach_le, 0);
});

test("V1: mỗi đơn kèm mã người lập (`staff_id` của đơn) — đầu ra nội bộ để phần «đối tác tự xem» lọc «đơn mình lập»", async () => {
  const w = setup();
  const id = chen(w, { ma: "TD-NGUOI-LAP" });
  w.sqlite.prepare("UPDATE orders SET staff_id = ? WHERE id = ?").run(PARTNER, id);
  assert.equal((await doc(w)).get("TD-NGUOI-LAP")?.staff_id, PARTNER);
});

test("V1: thứ tự ổn định theo mã đơn", async () => {
  const w = setup();
  for (const ma of ["TD-C", "TD-A", "TD-B"]) chen(w, { ma });
  assert.deepEqual((await donTinhCongNo(w.env.DB)).map((r) => r.order_code), ["TD-A", "TD-B", "TD-C"]);
});
