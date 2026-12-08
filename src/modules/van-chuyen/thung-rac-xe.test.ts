// ADR-0247 (gói Vận chuyển, 2026-12-08) — «Xoá» / «Khôi phục» XE và GIẤY TỜ XE qua ROUTE THẬT (khung tests/audit/dieu-phoi-khung.mjs — mọi module trên SQLite dựng từ migrations; NGAY =
// 2027-03-11, đồng hồ giả 06:00 VN). Tiêu chí nghiệm thu 1, 2, 3 (phần giấy tờ xe), 6, 7 của ADR-0247; Đ4 (còn vướng), Đ5 (lịch sử giữ biển số; số khung giữ chỗ, biển số thì không; giấy tờ ẩn theo xe).
// Cổng quyền (403 thiếu «Quyền xoá», 403 ngoài phạm vi của Kế toán / Quản lý bán hàng, 404, 409 đã xoá) ở src/thung-rac-van-hanh-khung.test.ts. Tên, số ở đây là dữ liệu GIẢ.
import { test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { seedStaff } from "../../../tests/audit/harness.mjs";
import { ADM, DRIVER, LOC, NGAY, SALES, SUP, batDongHo, chuyenSan, setup, taoChuyen, uuid, xe } from "../../../tests/audit/dieu-phoi-khung.mjs";
import { cauGacDiaDiemVanChuyen, demVuongDiaDiemVanChuyen } from "./thung-rac-repo.ts";

const QT = "0e247100-0000-4000-8000-000000000001"; // Quản trị + Quyền xoá
const KT = "0e247100-0000-4000-8000-000000000002"; // Kế toán + Quyền xoá
const QL = "0e247100-0000-4000-8000-000000000003"; // Quản lý bán hàng + Quyền xoá

function dung() {
  const w = setup();
  seedStaff(w.sqlite, { id: QT, phone: "0907247101", name: "Quản Trị Xoá", perms: ["ADMIN", "DATA_TRASH"] });
  seedStaff(w.sqlite, { id: KT, phone: "0907247102", name: "Kế Toán Xoá", perms: ["ACCOUNTING", "DATA_TRASH"] });
  seedStaff(w.sqlite, { id: QL, phone: "0907247103", name: "Quản Lý Xoá", perms: ["SALES", "SALES_MANAGER", "DATA_TRASH"] });
  return w;
}
type W = ReturnType<typeof dung>;
const goi = (w: W, as: string, method: string, duong: string, body?: unknown) => w.call(method, duong, { as, body });
const ma = (r: { json: any }) => r.json?.error?.code as string | undefined;
const dem = (w: W, sql: string, ...a: unknown[]) => (w.q(sql, ...a)[0] as { n: number }).n;
const giayTo = (w: W, x: string, loai: string) => (w.q("SELECT id FROM vc_vehicle_document WHERE vehicle_id = ? AND document_type_code = ? AND voided_at IS NULL ORDER BY created_at DESC, id", x, loai)[0] as { id: string }).id;
const KHUNG_BAN = { batDau: { ngay: NGAY, gio: "18:00" }, ketThuc: { ngay: NGAY, gio: "19:00" }, lyDo: "BAN_XE_BAO_DUONG" };
const LY_DO_KP = { lyDo: "Xoá nhầm, lấy lại" };

test("Xoá xe còn chuyến chưa kết thúc / còn khung bận phía trước ⇒ 409 con_vuong nêu đúng điều; cả lô lui (xe vẫn đang dùng, không dấu, không nhật ký xoá)", async () => {
  const tat = batDongHo();
  try {
    const w = dung();
    const x = xe(w);
    await taoChuyen(w, { xe: x, taiXe: `pty-${DRIVER}` });
    const r = await goi(w, QT, "POST", `/api/van-chuyen/xe/${x}/xoa`, { lyDo: "Bán xe" });
    assert.equal(r.status, 409, r.text);
    assert.equal(ma(r), "con_vuong");
    assert.deepEqual(r.json.vuong.map((v: { ma: string }) => v.ma), ["xe_chuyen_chua_xong"]);
    const x2 = xe(w);
    assert.equal((await goi(w, ADM, "POST", `/api/van-chuyen/xe/${x2}/ban`, KHUNG_BAN)).status, 201);
    const r2 = await goi(w, QT, "POST", `/api/van-chuyen/xe/${x2}/xoa`, {});
    assert.equal(r2.status, 409, r2.text);
    assert.deepEqual(r2.json.vuong.map((v: { ma: string }) => v.ma), ["xe_khung_ban"]);
    assert.equal(dem(w, "SELECT count(*) n FROM vc_vehicle WHERE id IN (?, ?) AND status = 'active'", x, x2), 2);
    assert.equal(dem(w, "SELECT count(*) n FROM vc_vehicle_trash"), 0);
    assert.equal(dem(w, "SELECT count(*) n FROM audit_log WHERE action IN ('vehicle_trashed', 'vehicle_updated')"), 0);
    // Rút khung bận thì xoá được.
    const k = (await goi(w, ADM, "GET", `/api/van-chuyen/xe/${x2}/ban`)).json.dangCo[0];
    assert.equal((await goi(w, ADM, "POST", `/api/van-chuyen/xe/${x2}/ban/${k.id}/rut`, { version: k.version })).status, 200);
    assert.equal((await goi(w, QT, "POST", `/api/van-chuyen/xe/${x2}/xoa`, {})).status, 200);
  } finally { tat(); }
});

test("Xoá xe một bước: lô tự «Ngừng dùng» + dấu + hai nhật ký; xe rời danh sách, mở thẳng 410 (Quản trị hệ thống mở được), mọi cửa ghi 410; chuyến đã chạy vẫn hiện biển số; biển số, số khung giữ chỗ", async () => {
  const tat = batDongHo();
  try {
    const w = dung();
    const c = await chuyenSan(w);
    const x = w.q("SELECT vehicle_id v FROM vc_trip WHERE id = ?", c.id)[0].v as string;
    // Chuyến xong (huỷ) để xe hết vướng — chuyến đã huỷ vẫn là lịch sử có biển số.
    w.sqlite.prepare("UPDATE vc_trip SET status = 'CANCELLED', cancel_reason_code = 'HUY_KHAC' WHERE id = ?").run(c.id);
    const bien = w.q("SELECT plate_number p FROM vc_vehicle WHERE id = ?", x)[0].p as string;
    const r = await goi(w, QT, "POST", `/api/van-chuyen/xe/${x}/xoa`, { lyDo: "Bán xe" });
    assert.equal(r.status, 200, r.text);
    assert.deepEqual(w.q("SELECT status, valid_to_date FROM vc_vehicle WHERE id = ?", x).map((d: any) => ({ ...d })), [{ status: "retired", valid_to_date: NGAY }]);
    assert.deepEqual(w.q("SELECT deleted_by, reason FROM vc_vehicle_trash WHERE vehicle_id = ? AND restored_at IS NULL", x).map((d: any) => ({ ...d })), [{ deleted_by: QT, reason: "Bán xe" }]);
    assert.deepEqual(w.q("SELECT action, detail FROM audit_log WHERE target_id = ? AND action IN ('vehicle_updated', 'vehicle_trashed') ORDER BY action DESC", x).map((d: any) => ({ ...d })), [
      { action: "vehicle_updated", detail: `xe ${bien}: trạng thái Đang dùng → Ngừng dùng` }, { action: "vehicle_trashed", detail: "Bán xe" },
    ]);
    // Rời danh sách xe của mọi vai; mở thẳng: 410, riêng Quản trị hệ thống (data.restore) mở được.
    for (const as of [ADM, SUP]) assert.ok(!(await goi(w, as, "GET", "/api/van-chuyen/xe")).json.vehicles.some((v: { id: string }) => v.id === x), as);
    for (const d of [`/api/van-chuyen/xe/${x}`, `/api/van-chuyen/xe/${x}/ban`]) {
      const m = await goi(w, ADM, "GET", d);
      assert.equal(m.status, 410, `${d}: ${m.text}`);
      assert.equal(ma(m), "da_xoa");
      assert.equal((await goi(w, SUP, "GET", d)).status, 200, d);
    }
    // Cửa ghi: 410.
    const xeDb = (await goi(w, SUP, "GET", `/api/van-chuyen/xe/${x}`)).json;
    const did = xeDb.documents[0].id;
    for (const [method, d, body] of [
      ["PUT", `/api/van-chuyen/xe/${x}`, { ...xeDb.vehicle, status: "active", expectedUpdatedAt: xeDb.vehicle.updatedAt }],
      ["POST", `/api/van-chuyen/xe/${x}/giay-to`, { typeCode: "INSPECTION", expiryDate: "2031-01-01" }],
      ["POST", `/api/van-chuyen/xe/${x}/giay-to/${did}/gia-han`, { expiryDate: "2031-01-01" }],
      ["POST", `/api/van-chuyen/xe/${x}/giay-to/${did}/sua-sai`, { truong: "expiryDate", giaTri: "2031-01-01", lyDo: "NHAP_NHAM", expectedUpdatedAt: "x" }],
      ["POST", `/api/van-chuyen/xe/${x}/ban`, KHUNG_BAN],
      ["POST", `/api/van-chuyen/xe/${x}/giay-to/${did}/xoa`, {}],
    ] as const) {
      const g = await goi(w, SUP, method, d, body);
      assert.equal(g.status, 410, `${method} ${d}: ${g.text}`);
    }
    // Tạo chuyến với xe đã xoá: 410.
    const tc = await goi(w, SALES, "POST", "/api/van-chuyen/chuyen", {
      requestId: uuid(), xeId: x, taiXePartyId: `pty-${DRIVER}`, batDau: { ngay: NGAY, gio: "16:00" }, ketThuc: { ngay: NGAY, gio: "17:00" },
    });
    assert.equal(tc.status, 410, tc.text);
    // Lịch sử: chuyến cũ vẫn hiện biển số.
    assert.equal((await goi(w, SALES, "GET", `/api/van-chuyen/chuyen/${c.id}`)).json.chuyen.xe.bienSo, bien);
    // Đ5 (sửa theo người kiểm độc lập, CAO-1): biển số KHÔNG giữ chỗ — xe đã xoá luôn đã ngừng dùng, luật có sẵn chỉ đòi biển số duy nhất trong xe chưa ngừng dùng. Số khung vẫn giữ chỗ.
    const so = w.q("SELECT chassis_number k FROM vc_vehicle WHERE id = ?", x)[0].k as string;
    const t1 = await goi(w, ADM, "POST", "/api/van-chuyen/xe", { plateNumber: bien, chassisNumber: "KHUNGMOI247", name: "Xe khác", modelYear: 2021, passengerCapacity: 16 });
    assert.equal(t1.status, 201, `xe mới cùng biển với xe đã xoá phải tạo được: ${t1.text}`);
    // CAO-1: xe đang dùng cùng biển với một xe đã xoá vẫn SỬA được (bản đầu trả 409 vehicle_plate_taken cho mọi lần sửa).
    const moi = t1.json.vehicle;
    const suaMoi = await goi(w, ADM, "PUT", `/api/van-chuyen/xe/${moi.id}`, { ...moi, name: "Xe khác, đổi tên", expectedUpdatedAt: moi.updatedAt });
    assert.equal(suaMoi.status, 200, `sửa xe cùng biển với xe đã xoá: ${suaMoi.text}`);
    const t2 = await goi(w, ADM, "POST", "/api/van-chuyen/xe", { plateNumber: "79B-777.77", chassisNumber: so, name: "Xe khác", modelYear: 2021, passengerCapacity: 16 });
    assert.equal(ma(t2), "vehicle_chassis_taken", t2.text);
    // Danh sách «Dữ liệu đã xoá».
    const ds = (await goi(w, SUP, "GET", "/api/van-chuyen/thung-rac")).json;
    assert.deepEqual(ds.xe.map((v: any) => ({ id: v.id, bienSo: v.bienSo, nguoiXoa: v.nguoiXoa, lyDo: v.lyDo })), [{ id: x, bienSo: bien, nguoiXoa: "Quản Trị Xoá", lyDo: "Bán xe" }]);
    assert.deepEqual(ds.giayToXe, [], "giấy tờ của xe đã xoá ẩn theo xe");
    // Khôi phục: lý do bắt buộc; xe về VẪN NGỪNG DÙNG, hiện lại ở danh sách; lần hai ⇒ 409.
    assert.equal((await goi(w, SUP, "POST", `/api/van-chuyen/xe/${x}/khoi-phuc`, {})).status, 400);
    const kp = await goi(w, SUP, "POST", `/api/van-chuyen/xe/${x}/khoi-phuc`, LY_DO_KP);
    assert.equal(kp.status, 200, kp.text);
    assert.equal(w.q("SELECT status s FROM vc_vehicle WHERE id = ?", x)[0].s, "retired");
    assert.ok((await goi(w, ADM, "GET", "/api/van-chuyen/xe")).json.vehicles.some((v: { id: string }) => v.id === x));
    assert.equal((await goi(w, ADM, "GET", `/api/van-chuyen/xe/${x}`)).status, 200);
    assert.equal(dem(w, "SELECT count(*) n FROM audit_log WHERE action = 'vehicle_restored' AND target_id = ? AND detail = ?", x, LY_DO_KP.lyDo), 1);
    const lai = await goi(w, SUP, "POST", `/api/van-chuyen/xe/${x}/khoi-phuc`, LY_DO_KP);
    assert.equal(lai.status, 409);
    assert.equal(ma(lai), "khong_o_thung_rac");
  } finally { tat(); }
});

test("Xoá giấy tờ xe: dòng hiện hành ⇒ lô tự huỷ; dòng đã gia hạn ⇒ 409 giay_to_da_gia_han (xoá mới → cũ thì được); dòng rời lịch sử, ghi 410; khôi phục về dòng đã huỷ; xe đã xoá ⇒ 410", async () => {
  const tat = batDongHo();
  try {
    const w = dung();
    const x = xe(w);
    const kd = giayTo(w, x, "INSPECTION");
    const r = await goi(w, QT, "POST", `/api/van-chuyen/xe/${x}/giay-to/${kd}/xoa`, { lyDo: "Nhập nhầm" });
    assert.equal(r.status, 200, r.text);
    assert.notEqual(w.q("SELECT voided_at v FROM vc_vehicle_document WHERE id = ?", kd)[0].v, null, "lô tự huỷ dòng hiện hành");
    assert.equal(dem(w, "SELECT count(*) n FROM vc_vehicle_document_trash WHERE vehicle_document_id = ? AND restored_at IS NULL", kd), 1);
    assert.equal(dem(w, "SELECT count(*) n FROM audit_log WHERE action = 'vehicle_document_trashed' AND target_id = ?", x), 1);
    const docs = async () => (await goi(w, ADM, "GET", `/api/van-chuyen/xe/${x}`)).json.documents.map((d: { id: string }) => d.id) as string[];
    assert.ok(!(await docs()).includes(kd), "dòng rời lịch sử giấy tờ");
    for (const duoi of ["gia-han", "sua-sai"]) {
      const g = await goi(w, ADM, "POST", `/api/van-chuyen/xe/${x}/giay-to/${kd}/${duoi}`, { expiryDate: "2031-01-01" });
      assert.equal(g.status, 410, `${duoi}: ${g.text}`);
    }
    // Gia hạn bảo hiểm rồi xoá dòng cũ: 409; xoá dòng gia hạn trước rồi dòng cũ: được.
    const bh = giayTo(w, x, "TPL_INSURANCE");
    assert.equal((await goi(w, ADM, "POST", `/api/van-chuyen/xe/${x}/giay-to/${bh}/gia-han`, { expiryDate: "2032-12-31" })).status, 201);
    const bhMoi = giayTo(w, x, "TPL_INSURANCE");
    assert.notEqual(bhMoi, bh);
    const cu = await goi(w, QT, "POST", `/api/van-chuyen/xe/${x}/giay-to/${bh}/xoa`, {});
    assert.equal(cu.status, 409, cu.text);
    assert.equal(ma(cu), "giay_to_da_gia_han");
    assert.equal((await goi(w, QT, "POST", `/api/van-chuyen/xe/${x}/giay-to/${bhMoi}/xoa`, {})).status, 200);
    assert.equal((await goi(w, QT, "POST", `/api/van-chuyen/xe/${x}/giay-to/${bh}/xoa`, {})).status, 200);
    // Danh sách «Dữ liệu đã xoá»: ba dòng, có tên loại, không số giấy tờ.
    const ds = (await goi(w, SUP, "GET", "/api/van-chuyen/thung-rac")).json;
    assert.equal(ds.giayToXe.length, 3);
    assert.ok(ds.giayToXe.every((g: any) => g.xeId === x && !("soGiayTo" in g) && typeof g.tenLoai === "string"));
    // Khôi phục: dòng về như dòng đã huỷ (không hiện hành).
    const kp = await goi(w, SUP, "POST", `/api/van-chuyen/xe/${x}/giay-to/${kd}/khoi-phuc`, LY_DO_KP);
    assert.equal(kp.status, 200, kp.text);
    const lai = (await goi(w, ADM, "GET", `/api/van-chuyen/xe/${x}`)).json.documents.find((d: { id: string }) => d.id === kd);
    assert.ok(lai, "dòng hiện lại trong lịch sử");
    assert.equal(lai.current, false);
    assert.equal(ma(await goi(w, SUP, "POST", `/api/van-chuyen/xe/${x}/giay-to/${kd}/khoi-phuc`, LY_DO_KP)), "khong_o_thung_rac");
    // Xe bị xoá: giấy tờ đã xoá riêng ẩn theo xe; khôi phục giấy tờ ⇒ 410 (khôi phục xe trước).
    assert.equal((await goi(w, QT, "POST", `/api/van-chuyen/xe/${x}/xoa`, {})).status, 200);
    assert.deepEqual((await goi(w, SUP, "GET", "/api/van-chuyen/thung-rac")).json.giayToXe, []);
    assert.equal((await goi(w, SUP, "POST", `/api/van-chuyen/xe/${x}/giay-to/${bh}/khoi-phuc`, LY_DO_KP)).status, 410);
  } finally { tat(); }
});

test("Kế toán, Quản lý bán hàng có «Quyền xoá» ⇒ 403 ở xe và giấy tờ xe; không ghi gì", async () => {
  const w = dung();
  const x = xe(w);
  const kd = giayTo(w, x, "INSPECTION");
  for (const as of [KT, QL]) {
    for (const d of [`/api/van-chuyen/xe/${x}/xoa`, `/api/van-chuyen/xe/${x}/giay-to/${kd}/xoa`]) assert.equal((await goi(w, as, "POST", d, {})).status, 403, `${as} ${d}`);
  }
  assert.equal(dem(w, "SELECT (SELECT count(*) FROM vc_vehicle_trash) + (SELECT count(*) FROM vc_vehicle_document_trash) AS n"), 0);
});

test("Địa điểm — phần của vận chuyển: điểm dừng của chuyến chưa xong, mẫu chặng hiện hành đếm và gác đúng; địa điểm đã xoá ⇒ mẫu chặng 410", async () => {
  const tat = batDongHo();
  try {
    const w = dung();
    const db = w.env.DB as D1Database;
    const bayGio = new Date().toISOString();
    const c = await chuyenSan(w);
    const diem = w.q("SELECT location_id l FROM vc_trip_stop WHERE trip_id = ? AND location_id IS NOT NULL", c.id)[0].l as string;
    const truoc = await demVuongDiaDiemVanChuyen(db, diem, NGAY, bayGio);
    assert.equal(truoc.dd_diem_dung, 1);
    await assert.rejects(db.batch(cauGacDiaDiemVanChuyen(db, diem, NGAY, bayGio)), /vuong_xoa_ddm_diem_dung_chuyen/);
    w.sqlite.prepare("UPDATE vc_trip SET status = 'CANCELLED', cancel_reason_code = 'HUY_KHAC' WHERE id = ?").run(c.id);
    assert.equal((await demVuongDiaDiemVanChuyen(db, diem, NGAY, bayGio)).dd_diem_dung, 0, "chuyến đã huỷ không vướng");
    // Mẫu chặng: bản hiện hành trỏ địa điểm.
    const mau = await goi(w, SUP, "POST", "/api/van-chuyen/mau-chang/ZA1", { mode: "ONE_WAY", returnTimeHint: null, noiTraMacDinhId: LOC });
    assert.equal(mau.status, 201, mau.text);
    assert.equal((await demVuongDiaDiemVanChuyen(db, LOC, NGAY, new Date().toISOString())).dd_mau_chang, 1);
    assert.deepEqual(await db.batch(cauGacDiaDiemVanChuyen(db, "khong-co", NGAY, bayGio)).then((r) => r.length), 3, "không vướng ⇒ ba câu gác chạy qua");
    // Địa điểm khác đã xoá ⇒ mẫu chặng trỏ tới nó: 410.
    const dd = uuid();
    const at = new Date().toISOString();
    w.sqlite.prepare("INSERT INTO loc_location (id, code, name, location_type_code, sort_order, active, created_at, updated_at) VALUES (?, 'DD_DA_XOA', 'Điểm đã xoá', 'OFFICE', 60, 0, ?, ?)").run(dd, at, at);
    w.sqlite.prepare("INSERT INTO loc_location_trash (id, location_id, deleted_at, deleted_by, reason, created_at, created_by, updated_at, updated_by) VALUES (?, ?, ?, 'x', NULL, ?, 'x', ?, 'x')").run(uuid(), dd, at, at, at);
    const m410 = await goi(w, SUP, "POST", "/api/van-chuyen/mau-chang/ZA1", { mode: "ONE_WAY", returnTimeHint: null, noiTraMacDinhId: dd });
    assert.equal(m410.status, 410, m410.text);
  } finally { tat(); }
});
