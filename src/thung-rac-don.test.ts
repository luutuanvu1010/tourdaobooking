// ADR-0238 Đ1, Đ3, Đ4, Đ6 (kế hoạch 2026-12-01 Phần 1, Task 3): lệnh «Xoá» và «Khôi phục» đơn ở MÁY CHỦ, qua ROUTE THẬT (khung tests/audit/harness.mjs — router + mọi module
// trên SQLite dựng từ migrations). Tiêu chí 1, 5, 6, 7, 11 (phần máy chủ), 12 của ADR-0238; điều kiện xoá của ADR-0164 Đ2 (khách trên chuyến chưa kết thúc, vé đã cấp chưa đóng);
// ADR-0165 (đơn có tiền chỉ Toàn quyền, sổ không đổi); Trọng tâm soát 2 (xoá hai lần) và 5 (khôi phục khi ngày đi đã qua, dịch vụ đã ngừng bán).
// Tên khách, số điện thoại ở đây là dữ liệu GIẢ.
import { test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { seedStaff, world } from "../tests/audit/harness.mjs";
import { A, ACC, ADM, B, LOC, PARTNER, SUP, inDays, lap, leg, svc } from "../tests/audit/xac-nhan-khung.mjs";
import { gieoMocXep } from "../tests/audit/gieo-vc.mjs";
import { CAU_DA_XOA } from "./shared/thung-rac.ts";
import { CAU_TU_CHOI_XOA } from "./shared/quyen-xoa.ts";

interface Check { code: string; sql: string; level: string; mode?: "rows"; dem?: (rows: unknown[]) => number }
const { CHECKS, demViPham } = (await import(new URL("../scripts/audit-checks.mjs", import.meta.url).href)) as {
  CHECKS: Check[];
  demViPham: (c: Check, rows: unknown[]) => number;
};

const QT = "0d238300-0000-4000-8000-000000000001"; // Quản trị + Quyền xoá
const KT = "0d238300-0000-4000-8000-000000000002"; // Kế toán + Quyền xoá
const QL = "0d238300-0000-4000-8000-000000000003"; // Quản lý bán hàng + Quyền xoá (gieo thẳng)
const QL2 = "0d238300-0000-4000-8000-000000000004"; // Quản lý bán hàng — Toàn quyền cấp / gỡ Quyền xoá qua đường đổi quyền có sẵn
const KHOA = Buffer.alloc(32, 7).toString("base64");
const LY_DO = "Nhập trùng đơn, đơn thật đã lập lại";

/**
 * Thế giới thử: nhân viên mẫu của tests/audit/xac-nhan-khung.mjs (cùng mã, cùng hai dịch vụ ZA1 «Có vé», ZB1) — TRỪ tài khoản lai kiểu cũ (Bán hàng + Đối tác, không vai trò đối tác):
 * dữ liệu đó tự nó là một vi phạm mức fail của R-LC-1c, mà tiêu chí 7 đòi 0 vi phạm fail trước khi xoá. Thêm bốn tài khoản của Thùng rác.
 */
function setup(tuyChon: Record<string, unknown> = {}) {
  const w = world(tuyChon);
  seedStaff(w.sqlite, { id: A, phone: "0900000001", name: "An", perms: ["SALES"] });
  seedStaff(w.sqlite, { id: B, phone: "0900000002", name: "Bình", perms: ["SALES"] });
  seedStaff(w.sqlite, { id: ADM, phone: "0900000003", name: "Quản trị", perms: ["ADMIN"] });
  seedStaff(w.sqlite, { id: ACC, phone: "0900000005", name: "Kế toán", perms: ["ACCOUNTING"] });
  seedStaff(w.sqlite, { id: SUP, phone: "0900000007", name: "Chủ", perms: ["SUPER_ADMIN"] });
  seedStaff(w.sqlite, { id: PARTNER, phone: "0900000008", name: "Đối tác", perms: ["PARTNER"] });
  w.sqlite.exec("INSERT INTO catalog_item (code, name, unit, price_adult, in_sheet, first_seen_at, updated_at) VALUES ('ZA1', 'Tour đảo', 'perPax', 500000, 1, '2026-01-01', '2026-01-01')");
  w.sqlite.exec("INSERT INTO catalog_item (code, name, unit, price_adult, in_sheet, first_seen_at, updated_at) VALUES ('ZB1', 'Tour thường', 'perPax', 300000, 1, '2026-01-01', '2026-01-01')");
  w.sqlite.exec("INSERT INTO ctl_service_ticket_flag (id, scope, code, has_ticket, valid_from_at, created_at, updated_at) VALUES ('co-ve-za1', 'SERVICE', 'ZA1', 1, '2026-01-01T00:00:00.000Z', '2026-01-01', '2026-01-01')");
  w.env.MFA_ENCRYPTION_KEY = KHOA;
  w.env.FEEDBACK_MAIL_FROM = "no-reply@tourdao.vn";
  w.env.EMAIL = { send: async () => {} };
  seedStaff(w.sqlite, { id: QT, phone: "0907238301", name: "Quản Trị Xoá", perms: ["ADMIN", "DATA_TRASH"] });
  seedStaff(w.sqlite, { id: KT, phone: "0907238302", name: "Kế Toán Xoá", perms: ["ACCOUNTING", "DATA_TRASH"] });
  seedStaff(w.sqlite, { id: QL, phone: "0907238303", name: "Quản Lý Xoá", perms: ["SALES", "SALES_MANAGER", "DATA_TRASH"], vai: "SALES_MANAGER" });
  seedStaff(w.sqlite, { id: QL2, phone: "0907238304", name: "Quản Lý Hai", perms: ["SALES", "SALES_MANAGER"], vai: "SALES_MANAGER" });
  // ADR-0240 (R-STF-XOA-2): tài khoản CÓ VAI giữ «Quyền xoá» khi công tắc theo vai trò tắt phải có dòng «Cộng thêm» (cấp riêng) — đúng hình dữ liệu thật do màn Sửa tài khoản tạo.
  w.sqlite.prepare("INSERT INTO stf_permission_adjustment (id, staff_id, permission_type_code, direction, reason, valid_from_at, created_at, updated_at) VALUES ('adj-ql-xoa', ?, 'DATA_TRASH', 'ADD', 'cấp riêng', '2026-09-01T00:00:00.000Z', '2026-09-01T00:00:00.000Z', '2026-09-01T00:00:00.000Z')").run(QL);
  return w;
}
type W = ReturnType<typeof setup>;
const xoa = (w: W, as: string, id: string, lyDo: unknown = LY_DO, headers?: Record<string, string>) => w.call("POST", `/api/orders/${id}/xoa`, { as: headers ? undefined : as, body: { lyDo }, headers });
const khoiPhuc = (w: W, as: string, id: string, lyDo: unknown = "Xoá nhầm, lấy lại") => w.call("POST", `/api/orders/${id}/khoi-phuc`, { as, body: { lyDo } });
const dem = (w: W, sql: string, ...a: unknown[]): number => Number((w.q(sql, ...a)[0] as { n: number }).n);
const soDongMo = (w: W, id: string) => dem(w, "SELECT count(*) AS n FROM ord_order_trash WHERE order_id = ? AND restored_at IS NULL", id);
const soNhatKy = (w: W, id: string, action: string) => dem(w, "SELECT count(*) AS n FROM audit_log WHERE order_id = ? AND action = ?", id, action);
const ma = (r: { json: any }) => r.json?.error?.code;

/** Đơn đã xác nhận do `as` lập (ZB1 — không vé), không khoản thu. */
async function donXacNhan(w: W, as: string, services = [svc("ZB1", inDays(3))]): Promise<{ id: string; code: string }> {
  const d = await lap(w, as, services);
  const r = await w.xacNhanDon(d.id, as);
  assert.equal(r.status, 200, r.text);
  return { id: d.id, code: d.orderCode };
}

test("tiêu chí 1, 12: không mã → khong_co_quyen_xoa; Kế toán có mã → ngoai_pham_vi; Quản lý bán hàng: đơn người khác → ngoai_pham_vi, đơn mình → được; Quản trị có mã → được; người xoá gọi khôi phục → 403", async () => {
  const w = setup();
  const d = await donXacNhan(w, A);
  for (const as of [ADM, ACC, A]) {
    const r = await xoa(w, as, d.id);
    assert.equal(r.status, 403, `${as}: ${r.text}`);
    assert.equal(ma(r), "khong_co_quyen_xoa", as);
    assert.equal(r.json.error.message, CAU_TU_CHOI_XOA.khong_co_quyen_xoa);
  }
  const kt = await xoa(w, KT, d.id);
  assert.equal(kt.status, 403, kt.text);
  assert.equal(ma(kt), "ngoai_pham_vi");
  const ql = await xoa(w, QL, d.id);
  assert.equal(ql.status, 403, ql.text);
  assert.equal(ma(ql), "ngoai_pham_vi");
  const doiTac = await xoa(w, PARTNER, d.id);
  assert.equal(doiTac.status, 403, "Đối tác không qua cổng văn phòng");
  assert.equal(soDongMo(w, d.id), 0, "mọi lần bị từ chối không ghi dòng Thùng rác");
  assert.equal(soNhatKy(w, d.id, "order_trashed"), 0);

  const cuaQl = await donXacNhan(w, QL);
  const okQl = await xoa(w, QL, cuaQl.id);
  assert.equal(okQl.status, 200, okQl.text);
  assert.deepEqual(okQl.json, { ok: true });
  assert.equal(soDongMo(w, cuaQl.id), 1);

  const okQt = await xoa(w, QT, d.id);
  assert.equal(okQt.status, 200, okQt.text);
  assert.equal(soDongMo(w, d.id), 1);

  // Tiêu chí 12: người đã xoá (có mã, không phải Toàn quyền) không tự khôi phục.
  for (const [as, id] of [[QT, d.id], [QL, cuaQl.id]] as const) {
    const r = await khoiPhuc(w, as, id);
    assert.equal(r.status, 403, r.text);
    assert.equal(soDongMo(w, id), 1, "vẫn trong Thùng rác");
  }
  assert.equal(soNhatKy(w, d.id, "order_restored"), 0);
});

test("đơn nháp của NGƯỜI KHÁC → 404 như mọi lệnh ghi nháp (ADR-0135 Đ2: nháp chỉ người lập thấy và ghi); nháp của chính mình → được; mã đơn sai dạng / không có → 404", async () => {
  const w = setup();
  const nhapA = await lap(w, A);
  const r = await xoa(w, QT, nhapA.id);
  assert.equal(r.status, 404, r.text);
  assert.equal(soDongMo(w, nhapA.id), 0);
  const nhapQt = await lap(w, QT);
  assert.equal((await xoa(w, QT, nhapQt.id)).status, 200);
  assert.equal((await xoa(w, QT, "khong-phai-uuid")).status, 404);
  assert.equal((await xoa(w, QT, "0d238300-0000-4000-8000-0000000000ff")).status, 404);
});

test("C6 (chủ 1/12, ngoại lệ có tên của ADR-0135 — chỉ nháp người lập TỰ xoá): Toàn quyền mở nháp người khác CHƯA xoá → 404; nháp người lập đã xoá → 200 daXoa: true, rồi khôi phục được; người khác không phải Toàn quyền → 404 như cũ, chính người lập → 410", async () => {
  const w = setup();
  const nhap = await lap(w, QT);
  const xem = (as: string) => w.call("GET", `/api/orders/${nhap.id}`, { as });
  assert.equal((await xem(SUP)).status, 404, "nháp người khác CHƯA xoá: Toàn quyền vẫn 404 (ADR-0135 Đ2)");
  assert.equal((await xoa(w, QT, nhap.id)).status, 200);
  const tq = await xem(SUP);
  assert.equal(tq.status, 200, tq.text);
  assert.equal(tq.json.daXoa, true);
  assert.equal(tq.json.order.id, nhap.id);
  for (const as of [ADM, A, KT]) assert.equal((await xem(as)).status, 404, `${as}: nháp người khác — không dò được`);
  const chu = await xem(QT);
  assert.equal(chu.status, 410, chu.text);
  assert.deepEqual(chu.json, { error: { code: "da_xoa", message: CAU_DA_XOA } });
  // Chỉ nháp người lập TỰ xoá: dòng Thùng rác do người khác đặt (dữ liệu chèn thẳng — không route nào làm được) không mở ngoại lệ.
  const nhapA = await lap(w, A);
  const at = new Date().toISOString();
  w.sqlite.prepare("INSERT INTO ord_order_trash (id, order_id, deleted_at, deleted_by, reason, created_at, created_by, updated_at, updated_by) VALUES (?, ?, ?, ?, 'Thử', ?, ?, ?, ?)")
    .run(crypto.randomUUID(), nhapA.id, at, QT, at, QT, at, QT);
  assert.equal((await w.call("GET", `/api/orders/${nhapA.id}`, { as: SUP })).status, 404, "nháp do người khác đưa vào Thùng rác: không phải ngoại lệ C6");
  // Khôi phục từ trang Thùng rác: nháp trở lại vùng riêng của người lập ⇒ Toàn quyền lại 404.
  assert.equal((await khoiPhuc(w, SUP, nhap.id)).status, 200);
  assert.equal((await xem(SUP)).status, 404);
  assert.equal((await xem(QT)).status, 200);
});

test("gỡ «Quyền xoá» có hiệu lực NGAY: Toàn quyền gỡ qua đường đổi quyền có sẵn → phiên cũ của người đó gọi Xoá → 403 khong_co_quyen_xoa", async () => {
  const w = setup();
  const cap = await w.call("PUT", `/api/staff/${QL2}/roles`, { as: SUP, body: { roles: ["SALES_MANAGER"], adds: ["DATA_TRASH"], removes: [], reason: "Cho xoá đơn nháp sai" } });
  assert.equal(cap.status, 200, cap.text);
  const d1 = await donXacNhan(w, QL2);
  const d2 = await donXacNhan(w, QL2);
  const tok = await w.token(QL2);
  const phien = { cookie: `td_session=${tok}` };
  const truoc = await xoa(w, QL2, d1.id, LY_DO, phien);
  assert.equal(truoc.status, 200, `đối chứng: đang giữ mã thì xoá được — ${truoc.text}`);
  const go = await w.call("PUT", `/api/staff/${QL2}/roles`, { as: SUP, body: { roles: ["SALES_MANAGER"] } });
  assert.equal(go.status, 200, go.text);
  const sau = await xoa(w, QL2, d2.id, LY_DO, phien);
  assert.equal(sau.status, 403, sau.text);
  assert.equal(ma(sau), "khong_co_quyen_xoa");
  assert.equal(soDongMo(w, d2.id), 0);
});

/** Chuyến PLANNED của công ty chủ (một xe, một tài xế, điểm đón chữ tự do + điểm trả danh mục) ngày `ngay` — khuôn src/migrations-thung-rac-don.test.ts. */
function chuyenChuaChay(w: W, ngay: string): { id: string; di: string; tra: string } {
  const at = new Date().toISOString();
  const chu = (w.q("SELECT party_id FROM v_pty_owner_company")[0] as { party_id: string }).party_id;
  const xe = crypto.randomUUID();
  w.sqlite.prepare(`INSERT INTO vc_vehicle (id, plate_number, plate_key, chassis_number, chassis_key, name, model_year, passenger_capacity, owner_party_id, status, valid_from_date,
     created_at, updated_at) VALUES (?, '79B23801', '79B23801', 'KHUNG23801', 'KHUNG23801', 'Xe thử', 2020, 15, ?, 'active', '2026-09-01', ?, ?)`).run(xe, chu, at, at);
  const taiXe = crypto.randomUUID();
  w.sqlite.prepare("INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES (?, 'PERSON', 'Tài xế thử', 1, ?, ?)").run(taiXe, at, at);
  w.sqlite.prepare("INSERT INTO pty_person (party_id, given_name, created_at, updated_at) VALUES (?, 'Tài xế thử', ?, ?)").run(taiXe, at, at);
  const id = crypto.randomUUID();
  const tu = Date.parse(`${ngay}T07:00:00.000+07:00`);
  w.sqlite.prepare(`INSERT INTO vc_trip (id, code, vehicle_id, carrier_party_id, service_date, planned_start_ms, planned_end_ms, earliest_start_ms, rest_minutes_snapshot, rented, last_cmd_id,
     created_at, updated_at) VALUES (?, 'CX-THUNG-RAC', ?, ?, ?, ?, ?, ?, 30, 0, ?, ?, ?)`).run(id, xe, chu, ngay, tu, tu + 2 * 3_600_000, tu, crypto.randomUUID(), at, at);
  w.sqlite.prepare("INSERT INTO vc_trip_driver (id, trip_id, driver_party_id, valid_from_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)").run(crypto.randomUUID(), id, taiXe, at, at, at);
  const diem = (kind: string, seq: number, loc: string | null, text: string | null, key: string) => {
    const s = crypto.randomUUID();
    w.sqlite.prepare("INSERT INTO vc_trip_stop (id, trip_id, seq, kind, location_id, place_text, place_key, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)").run(s, id, seq, kind, loc, text, key, at, at);
    return s;
  };
  return { id, di: diem("PICKUP", 1, null, "Khách sạn A", `T:${"a".repeat(64)}`), tra: diem("DROPOFF", 2, LOC, null, `L:${LOC}`) };
}

test("ADR-0164 Đ2: đơn có khách trên chuyến chưa kết thúc → 409 don_con_khach_tren_chuyen («Còn 1 khách trên chuyến chưa chạy xong»); khách rời chuyến → xoá được", async () => {
  const w = setup();
  const ngay = inDays(3);
  const d = await donXacNhan(w, A, [svc("ZB1", ngay, [leg(ngay, "09:00")])]);
  const legId = (w.q("SELECT id FROM ord_transfer_leg WHERE order_id = ? AND closed_at IS NULL", d.id)[0] as { id: string }).id;
  const c = chuyenChuaChay(w, ngay);
  gieoMocXep(w.sqlite, legId, { ngay });
  const at = new Date().toISOString();
  const suat = crypto.randomUUID();
  w.sqlite.prepare(`INSERT INTO vc_trip_allocation (id, trip_id, kind, leg_id, passenger_key, board_stop_id, alight_stop_id, status, valid_from_at, created_at, updated_at)
     VALUES (?, ?, 'PASSENGER', ?, NULL, ?, ?, 'WAITING', ?, ?, ?)`).run(suat, c.id, legId, c.di, c.tra, at, at, at);
  const r = await xoa(w, QT, d.id);
  assert.equal(r.status, 409, r.text);
  assert.equal(ma(r), "don_con_khach_tren_chuyen");
  assert.equal(r.json.error.message, "Còn 1 khách trên chuyến chưa chạy xong.");
  assert.equal(soDongMo(w, d.id), 0);
  w.sqlite.prepare("UPDATE vc_trip_allocation SET valid_to_at = ?, close_reason = 'REMOVED', updated_at = ? WHERE id = ?").run(at, at, suat);
  const ok = await xoa(w, QT, d.id);
  assert.equal(ok.status, 200, `đối chứng: khách đã rời chuyến thì xoá được — ${ok.text}`);
});

test("ADR-0164 Đ2: đơn có vé đã cấp chưa đóng → 409 don_con_ve_mo («Còn 1 vé đã cấp chưa đóng»); vé đã trả về kho → xoá được", async () => {
  const w = setup();
  const d = await donXacNhan(w, A);
  const at = new Date().toISOString();
  const dv = (w.q("SELECT id FROM order_service WHERE order_id = ?", d.id)[0] as { id: string }).id;
  w.sqlite.prepare("INSERT INTO vdt_batch (id, catalog_code, pax_group, printed_name, status, created_at, updated_at) VALUES ('lo-tr', 'ZB1', 'ADULT', 'Vé thử', 'ACTIVE', ?, ?)").run(at, at);
  w.sqlite.prepare(`INSERT INTO vdt_ticket (id, batch_id, ticket_code, valid_from, valid_to, storage_key, content_kind, byte_size, content_hash, stored_at, status, created_at, updated_at)
     VALUES ('ve-tr', 'lo-tr', 'BI.MAT.TR', '2026-01-01', '2099-12-31', 'k', 'image/png', 10, 'h', ?, 'AVAILABLE', ?, ?)`).run(at, at, at);
  w.sqlite.prepare("UPDATE vdt_ticket SET status = 'ALLOCATED' WHERE id = 've-tr'").run();
  w.sqlite.prepare(`INSERT INTO vdt_allocation (id, ticket_id, order_id, order_service_id, pax_group, slot_no, allocated_at, created_at, updated_at) VALUES ('pb-tr', 've-tr', ?, ?, 'ADULT', 1, ?, ?, ?)`)
    .run(d.id, dv, at, at, at);
  const r = await xoa(w, QT, d.id);
  assert.equal(r.status, 409, r.text);
  assert.equal(ma(r), "don_con_ve_mo");
  assert.equal(r.json.error.message, "Còn 1 vé đã cấp chưa đóng.");
  assert.equal(soDongMo(w, d.id), 0);
  w.sqlite.prepare("UPDATE vdt_allocation SET released_at = ?, release_reason = 'THU_HOI', updated_at = ? WHERE id = 'pb-tr'").run(at, at);
  const ok = await xoa(w, QT, d.id);
  assert.equal(ok.status, 200, `đối chứng: vé đã trả thì xoá được — ${ok.text}`);
});

test("lý do có số điện thoại / email / không phải chữ → 400 ly_do, không dòng Thùng rác, không nhật ký", async () => {
  const w = setup();
  const d = await donXacNhan(w, A);
  for (const body of [{ lyDo: "Khách gọi 0905123456 huỷ" }, { lyDo: "Khách gọi 0905 123 456" }, { lyDo: "gửi an.nguyen@gmail.com" }, { lyDo: "x".repeat(301) }, { lyDo: 12345 }]) {
    const r = await w.call("POST", `/api/orders/${d.id}/xoa`, { as: QT, body });
    assert.equal(r.status, 400, `${JSON.stringify(body)}: ${r.text}`);
    assert.equal(ma(r), "ly_do");
  }
  assert.equal(dem(w, "SELECT count(*) AS n FROM ord_order_trash WHERE order_id = ?", d.id), 0);
  assert.equal(soNhatKy(w, d.id, "order_trashed"), 0);
});

test("Xoá KHÔNG bắt buộc lý do (chủ 3/12): để trống / thiếu ô / hai ký tự → 200; Thùng rác và nhật ký ghi «Không nêu lý do» khi trống, ghi đúng chữ khi có; Khôi phục vẫn bắt buộc lý do", async () => {
  const w = setup();
  for (const [body, luu] of [[{ lyDo: "" }, "Không nêu lý do"], [{ lyDo: "   " }, "Không nêu lý do"], [{}, "Không nêu lý do"], [{ lyDo: "ab" }, "ab"]] as const) {
    const d = await donXacNhan(w, A);
    const r = await w.call("POST", `/api/orders/${d.id}/xoa`, { as: QT, body });
    assert.equal(r.status, 200, `${JSON.stringify(body)}: ${r.text}`);
    assert.equal(w.q("SELECT reason FROM ord_order_trash WHERE order_id = ?", d.id)[0].reason, luu);
    assert.match(String(w.q("SELECT detail FROM audit_log WHERE order_id = ? AND action = 'order_trashed'", d.id)[0].detail), new RegExp(` · ${luu}$`));
    for (const trong of [{ lyDo: "" }, {}]) {
      const k = await w.call("POST", `/api/orders/${d.id}/khoi-phuc`, { as: SUP, body: trong });
      assert.equal(k.status, 400, `Khôi phục ${JSON.stringify(trong)}: ${k.text}`);
      assert.equal(ma(k), "ly_do");
    }
  }
});

test("Trọng tâm 2: xoá hai lần liên tiếp → lần hai 409 da_xoa, chỉ MỘT dòng mở, MỘT dòng nhật ký", async () => {
  const w = setup();
  const d = await donXacNhan(w, A);
  assert.equal((await xoa(w, QT, d.id)).status, 200);
  const lan2 = await xoa(w, SUP, d.id);
  assert.equal(lan2.status, 409, lan2.text);
  assert.equal(ma(lan2), "da_xoa");
  assert.equal(lan2.json.error.message, CAU_DA_XOA);
  assert.equal(soDongMo(w, d.id), 1);
  assert.equal(soNhatKy(w, d.id, "order_trashed"), 1);
  // Khôi phục đơn KHÔNG ở Thùng rác → 409; khôi phục đúng → 200; lần hai → 409.
  const khac = await donXacNhan(w, A);
  const k0 = await khoiPhuc(w, SUP, khac.id);
  assert.equal(k0.status, 409, k0.text);
  assert.equal((await khoiPhuc(w, SUP, d.id)).status, 200);
  assert.equal((await khoiPhuc(w, SUP, d.id)).status, 409);
  assert.equal(soNhatKy(w, d.id, "order_restored"), 1);
});

test("tiêu chí 5: Toàn quyền GET /api/orders/thung-rac → 200 có đơn vừa xoá (ai xoá, lúc nào, lý do), Quản trị cũng 200 (ADR-0288); router không bắt «thung-rac» làm :id; người khác → 403; nhật ký có mã đơn + lý do, không tên / SĐT khách", async () => {
  const w = setup();
  const d = await donXacNhan(w, A);
  const conSong = await donXacNhan(w, A);
  assert.equal((await xoa(w, QT, d.id)).status, 200);
  const r = await w.call("GET", "/api/orders/thung-rac", { as: SUP });
  assert.equal(r.status, 200, r.text);
  assert.ok(Array.isArray(r.json.don), r.text);
  const dong = r.json.don.find((x: { id: string }) => x.id === d.id);
  assert.ok(dong, "có đơn vừa xoá");
  assert.equal(dong.maDon, d.code);
  assert.equal(dong.tenHienThi, "Khách Thử");
  assert.equal(dong.nguoiXoa, "Quản Trị Xoá");
  assert.equal(dong.lyDo, LY_DO);
  assert.match(dong.xoaLuc, /^\d{4}-\d{2}-\d{2}T/);
  assert.ok(!r.json.don.some((x: { id: string }) => x.id === conSong.id), "đơn còn sống không ở Thùng rác");
  // ADR-0288 Đ1 (chủ duyệt 2026-12-26): Quản trị cũng xem khối «Đơn hàng» để «Xoá hẳn»; vẫn không «Khôi phục» (tiêu chí 1, 12 ở trên).
  for (const as of [QT, ADM]) assert.equal((await w.call("GET", "/api/orders/thung-rac", { as })).status, 200, as);
  for (const as of [A, ACC]) assert.equal((await w.call("GET", "/api/orders/thung-rac", { as })).status, 403, as);
  const nk = w.q("SELECT detail, target_id, staff_id FROM audit_log WHERE order_id = ? AND action = 'order_trashed'", d.id) as { detail: string; target_id: string; staff_id: string }[];
  assert.equal(nk.length, 1);
  assert.equal(nk[0]!.staff_id, QT);
  assert.equal(nk[0]!.target_id, d.id);
  assert.ok(nk[0]!.detail.includes(d.code), nk[0]!.detail);
  assert.ok(nk[0]!.detail.includes(LY_DO), nk[0]!.detail);
  assert.ok(!nk[0]!.detail.includes("Khách Thử") && !nk[0]!.detail.includes("0912345678"), "không tên, không SĐT khách");
});

/**
 * Mọi (bảng, cột trỏ đơn) của lược đồ thật — `order_id`, `target_order_id`, mọi `*_order_id` (cùng khuôn src/migrations-thung-rac-don.test.ts) — TRỪ `ord_order_trash` (chính lệnh Xoá /
 * Khôi phục) và `audit_log` (nhật ký của lệnh). Vòng sửa 1 (m2): ảnh chụp «y nguyên» phủ mọi bảng như thế, không chỉ ba bảng.
 */
function bangTroDon(w: W): [string, string][] {
  const ra: [string, string][] = [];
  for (const { name } of w.q("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite\\_%' ESCAPE '\\' ORDER BY name") as { name: string }[]) {
    if (name === "ord_order_trash" || name === "audit_log") continue;
    for (const c of w.q(`PRAGMA table_info(${name})`) as { name: string }[]) if (/(^|_)order_id$/.test(c.name)) ra.push([name, c.name]);
  }
  return ra;
}
/** Ảnh chụp mọi dòng trỏ đơn `id` (dòng xếp theo nội dung — bảng không rowid vẫn so được). */
function chupDon(w: W, id: string, bang: [string, string][]): Record<string, unknown[]> {
  const xep = (rows: unknown[]) => rows.map((r) => JSON.stringify(r)).sort();
  return Object.fromEntries([["orders.id", xep(w.q("SELECT * FROM orders WHERE id = ?", id))], ...bang.map(([t, c]) => [`${t}.${c}`, xep(w.q(`SELECT * FROM ${t} WHERE ${c} = ?`, id))])]);
}

test("Trọng tâm 5: đơn có ngày đi đã qua và dịch vụ đã ngừng bán → khôi phục 200; MỌI dòng của mọi bảng trỏ đơn (orders, dịch vụ, dòng tiền, chặng, hành khách, bản chụp…) giống hệt trước khi xoá", async () => {
  const w = setup();
  const ngay = inDays(3);
  const d = await lap(w, A, [svc("ZB1", ngay, [leg(ngay, "09:00")])], { passengers: [{ fullName: "Hành Khách Thử", birthYear: 1990, paxCode: "adult" }] });
  assert.equal((await w.xacNhanDon(d.id, A)).status, 200);
  w.sqlite.prepare("UPDATE order_service SET depart_date = '2026-01-05' WHERE order_id = ?").run(d.id);
  w.sqlite.prepare("INSERT INTO catalog_override (code, hidden, updated_at) VALUES ('ZB1', 1, ?)").run(new Date().toISOString());
  const bang = bangTroDon(w);
  assert.ok(bang.length >= 20, `chống bài rỗng: ${bang.length} bảng trỏ đơn`);
  const truoc = chupDon(w, d.id, bang);
  for (const k of ["orders.id", "order_service.order_id", "order_item.order_id", "ord_transfer_leg.order_id", "ord_passenger.order_id", "ord_service_terms.order_id"]) {
    assert.ok((truoc[k]?.length ?? 0) > 0, `ảnh chụp không rỗng ở ${k}`);
  }
  assert.equal((await xoa(w, QT, d.id)).status, 200);
  assert.deepEqual(chupDon(w, d.id, bang), truoc, "xoá không sửa dòng nào");
  const k = await khoiPhuc(w, SUP, d.id);
  assert.equal(k.status, 200, k.text);
  assert.deepEqual(chupDon(w, d.id, bang), truoc, "khôi phục: y nguyên");
  assert.equal(soDongMo(w, d.id), 0);
  assert.equal(dem(w, "SELECT count(*) AS n FROM ord_order_trash WHERE order_id = ? AND restored_by = ?", d.id, SUP), 1);
});

test("tiêu chí 6, 7: đơn đã có tiền — người có mã → 403 don_co_tien; Toàn quyền xoá được; kiểm dữ liệu: 0 vi phạm mức fail và số cảnh báo không đổi trước xoá / sau xoá / sau khôi phục; sổ tiền giữ nguyên", async () => {
  const w = setup();
  const d = await donXacNhan(w, A);
  const thu = await w.call("POST", `/api/orders/${d.id}/payments`, { as: ACC, body: { soTien: 200000, hinhThuc: "CASH", nguoiThu: "cong_ty" } });
  assert.equal(thu.status, 201, thu.text);
  const kiem = () => {
    let fail = 0;
    let canhBao = 0;
    const loi: string[] = [];
    for (const c of CHECKS) {
      const n = demViPham(c, w.sqlite.prepare(c.sql.replace(/\s+/g, " ").trim()).all());
      if (c.level === "fail") {
        fail += n;
        if (n > 0) loi.push(`${c.code}: ${n}`);
      } else canhBao += n;
    }
    return { fail, canhBao, loi };
  };
  const soTien = () => ({
    thu: w.q("SELECT * FROM bil_payment_receipt WHERE order_id = ? ORDER BY id", d.id),
    so: w.q("SELECT * FROM bil_debt_line WHERE order_id = ? ORDER BY id", d.id),
  });
  const k0 = kiem();
  assert.equal(k0.fail, 0, `trước khi xoá: ${k0.loi.join("; ")}`);
  const tien0 = soTien();

  for (const as of [QT, QL]) {
    const r = await xoa(w, as, d.id);
    assert.equal(r.status, 403, r.text);
    assert.equal(ma(r), as === QT ? "don_co_tien" : "ngoai_pham_vi");
  }
  const tuChoi = await xoa(w, QT, d.id);
  assert.equal(tuChoi.json.error.message, CAU_TU_CHOI_XOA.don_co_tien);
  assert.equal(soDongMo(w, d.id), 0);

  const ok = await xoa(w, SUP, d.id);
  assert.equal(ok.status, 200, ok.text);
  const k1 = kiem();
  assert.equal(k1.fail, 0, `sau khi xoá: ${k1.loi.join("; ")}`);
  assert.equal(k1.canhBao, k0.canhBao, "số cảnh báo không đổi sau khi xoá");
  assert.deepEqual(soTien(), tien0, "sổ tiền không đổi (ADR-0165)");

  assert.equal((await khoiPhuc(w, SUP, d.id)).status, 200);
  const k2 = kiem();
  assert.equal(k2.fail, 0, `sau khi khôi phục: ${k2.loi.join("; ")}`);
  assert.equal(k2.canhBao, k0.canhBao, "số cảnh báo không đổi sau khi khôi phục");
  assert.deepEqual(soTien(), tien0);
});

test("ADR-0238 Đ4 (đọc thận trọng «khoản cọc»): nháp có lời khai đặt cọc > 0 → người có mã nhận 403 don_co_tien", async () => {
  const w = setup();
  const d = await lap(w, QT);
  w.sqlite.prepare("UPDATE orders SET declared_deposit = 100000 WHERE id = ?").run(d.id);
  const r = await xoa(w, QT, d.id);
  assert.equal(r.status, 403, r.text);
  assert.equal(ma(r), "don_co_tien");
  assert.equal(soDongMo(w, d.id), 0);
});

test("đối chứng phạm vi: Bán hàng B (không mã) và Quản trị không mã không xoá được đơn của A dù có quyền sửa", async () => {
  const w = setup();
  const d = await donXacNhan(w, A);
  assert.equal(ma(await xoa(w, B, d.id)), "khong_co_quyen_xoa");
  assert.equal(ma(await xoa(w, ADM, d.id)), "khong_co_quyen_xoa");
});

test("router dịch lỗi «da_xoa:» của trigger 0196 thành 410 câu đã chốt (không 500, không lộ chữ CSDL): ghi khoản thu mới vào đơn vừa bị xoá", async () => {
  const w = setup();
  const d = await donXacNhan(w, A);
  assert.equal((await xoa(w, QT, d.id)).status, 200);
  const truoc = dem(w, "SELECT count(*) AS n FROM bil_payment_receipt WHERE order_id = ?", d.id);
  const r = await w.call("POST", `/api/orders/${d.id}/payments`, { as: ACC, body: { soTien: 100000, hinhThuc: "CASH", nguoiThu: "cong_ty" } });
  assert.equal(r.status, 410, r.text);
  assert.deepEqual(r.json, { error: { code: "da_xoa", message: CAU_DA_XOA } });
  assert.equal(dem(w, "SELECT count(*) AS n FROM bil_payment_receipt WHERE order_id = ?", d.id), truoc, "cả lô đã huỷ");
});

// ---- Vòng sửa 1 (I-1): đóng cửa sổ giữa lúc KIỂM (khách trên chuyến, vé đã cấp, tiền) và lúc GHI dòng Thùng rác ------------------------------------------------------------
// Khung thử `chenTruocLo`: chạy một thay đổi NGAY TRƯỚC lô Xoá (sau mọi câu đọc của route) — giả một lệnh khác vừa ghi xong. Câu gác CHƯA CHẠY của module chủ (van-chuyen, ve-dien-tu,
// billing, orders) đứng TRƯỚC câu chèn Thùng rác trong CÙNG lô ⇒ cả lô lui, không dòng Thùng rác, không nhật ký.
const laLoXoa = (stmts: { sql: string }[]) => stmts.some((x) => /INSERT INTO ord_order_trash/.test(x.sql));
const khongGhiGi = (w: W, id: string) => {
  assert.equal(dem(w, "SELECT count(*) AS n FROM ord_order_trash WHERE order_id = ?", id), 0, "không dòng Thùng rác");
  assert.equal(soNhatKy(w, id, "order_trashed"), 0, "không nhật ký");
};

test("đua (I-1): khách được xếp lên chuyến chưa chạy GIỮA lúc kiểm và lúc ghi → 409 don_con_khach_tren_chuyen «Còn 1 …», cả lô lui", async () => {
  const w = setup();
  const ngay = inDays(3);
  const d = await donXacNhan(w, A, [svc("ZB1", ngay, [leg(ngay, "09:00")])]);
  const legId = (w.q("SELECT id FROM ord_transfer_leg WHERE order_id = ? AND closed_at IS NULL", d.id)[0] as { id: string }).id;
  const c = chuyenChuaChay(w, ngay);
  gieoMocXep(w.sqlite, legId, { ngay });
  w.chenTruocLo(laLoXoa, () => {
    const at = new Date().toISOString();
    w.sqlite.prepare(`INSERT INTO vc_trip_allocation (id, trip_id, kind, leg_id, passenger_key, board_stop_id, alight_stop_id, status, valid_from_at, created_at, updated_at)
       VALUES (?, ?, 'PASSENGER', ?, NULL, ?, ?, 'WAITING', ?, ?, ?)`).run(crypto.randomUUID(), c.id, legId, c.di, c.tra, at, at, at);
  });
  const r = await xoa(w, QT, d.id);
  assert.equal(r.status, 409, r.text);
  assert.equal(ma(r), "don_con_khach_tren_chuyen");
  assert.equal(r.json.error.message, "Còn 1 khách trên chuyến chưa chạy xong.");
  khongGhiGi(w, d.id);
});

test("đua (I-1): vé được cấp GIỮA lúc kiểm và lúc ghi → 409 don_con_ve_mo «Còn 1 …», cả lô lui", async () => {
  const w = setup();
  const d = await donXacNhan(w, A);
  const dv = (w.q("SELECT id FROM order_service WHERE order_id = ?", d.id)[0] as { id: string }).id;
  w.chenTruocLo(laLoXoa, () => {
    const at = new Date().toISOString();
    w.sqlite.prepare("INSERT INTO vdt_batch (id, catalog_code, pax_group, printed_name, status, created_at, updated_at) VALUES ('lo-dua', 'ZB1', 'ADULT', 'Vé thử', 'ACTIVE', ?, ?)").run(at, at);
    w.sqlite.prepare(`INSERT INTO vdt_ticket (id, batch_id, ticket_code, valid_from, valid_to, storage_key, content_kind, byte_size, content_hash, stored_at, status, created_at, updated_at)
       VALUES ('ve-dua', 'lo-dua', 'BI.MAT.DUA', '2026-01-01', '2099-12-31', 'k', 'image/png', 10, 'h', ?, 'AVAILABLE', ?, ?)`).run(at, at, at);
    w.sqlite.prepare("UPDATE vdt_ticket SET status = 'ALLOCATED' WHERE id = 've-dua'").run();
    w.sqlite.prepare(`INSERT INTO vdt_allocation (id, ticket_id, order_id, order_service_id, pax_group, slot_no, allocated_at, created_at, updated_at) VALUES ('pb-dua', 've-dua', ?, ?, 'ADULT', 1, ?, ?, ?)`)
      .run(d.id, dv, at, at, at);
  });
  const r = await xoa(w, QT, d.id);
  assert.equal(r.status, 409, r.text);
  assert.equal(ma(r), "don_con_ve_mo");
  assert.equal(r.json.error.message, "Còn 1 vé đã cấp chưa đóng.");
  khongGhiGi(w, d.id);
});

test("đua (I-1, đóng rủi ro M19): khoản thu được ghi GIỮA lúc kiểm và lúc ghi → người có mã (không Toàn quyền) nhận 403 don_co_tien, cả lô lui; Toàn quyền thì vẫn xoá được (luật tiền không áp)", async () => {
  const w = setup();
  const thuChen = (id: string) => async () => {
    const r = await w.call("POST", `/api/orders/${id}/payments`, { as: ACC, body: { soTien: 150000, hinhThuc: "CASH", nguoiThu: "cong_ty" } });
    assert.equal(r.status, 201, r.text);
  };
  const d = await donXacNhan(w, A);
  w.chenTruocLo(laLoXoa, thuChen(d.id));
  const r = await xoa(w, QT, d.id);
  assert.equal(r.status, 403, r.text);
  assert.equal(ma(r), "don_co_tien");
  assert.equal(r.json.error.message, CAU_TU_CHOI_XOA.don_co_tien);
  khongGhiGi(w, d.id);
  assert.equal(dem(w, "SELECT count(*) AS n FROM bil_payment_receipt WHERE order_id = ?", d.id), 1, "khoản thu chen vào vẫn còn");

  const d2 = await donXacNhan(w, A);
  w.chenTruocLo(laLoXoa, thuChen(d2.id));
  const tq = await xoa(w, SUP, d2.id);
  assert.equal(tq.status, 200, `Toàn quyền: ${tq.text}`);
  assert.equal(soDongMo(w, d2.id), 1);
});

// Task 8 (điểm nhỏ hoãn từ soát Task 3): hai câu gác tiền đứng ĐẦU mảng câu gác — tiền VÀ khách cùng chen vào ⇒ người có mã nhận 403 don_co_tien (lý do họ không tự gỡ được:
// phải nhờ Toàn quyền), không phải 409 «còn khách» rồi lần sau mới biết đơn có tiền.
test("đua (Task 8): khoản thu VÀ khách trên chuyến cùng chen GIỮA lúc kiểm và lúc ghi → người có mã nhận 403 don_co_tien (câu gác tiền đứng đầu lô), cả lô lui", async () => {
  const w = setup();
  const ngay = inDays(3);
  const d = await donXacNhan(w, A, [svc("ZB1", ngay, [leg(ngay, "09:00")])]);
  const legId = (w.q("SELECT id FROM ord_transfer_leg WHERE order_id = ? AND closed_at IS NULL", d.id)[0] as { id: string }).id;
  const c = chuyenChuaChay(w, ngay);
  gieoMocXep(w.sqlite, legId, { ngay });
  w.chenTruocLo(laLoXoa, async () => {
    const at = new Date().toISOString();
    w.sqlite.prepare(`INSERT INTO vc_trip_allocation (id, trip_id, kind, leg_id, passenger_key, board_stop_id, alight_stop_id, status, valid_from_at, created_at, updated_at)
       VALUES (?, ?, 'PASSENGER', ?, NULL, ?, ?, 'WAITING', ?, ?, ?)`).run(crypto.randomUUID(), c.id, legId, c.di, c.tra, at, at, at);
    const r = await w.call("POST", `/api/orders/${d.id}/payments`, { as: ACC, body: { soTien: 150000, hinhThuc: "CASH", nguoiThu: "cong_ty" } });
    assert.equal(r.status, 201, r.text);
  });
  const r = await xoa(w, QT, d.id);
  assert.equal(r.status, 403, r.text);
  assert.equal(ma(r), "don_co_tien");
  khongGhiGi(w, d.id);
});

test("đua (I-1): lời khai đặt cọc được ghi GIỮA lúc kiểm và lúc ghi (câu gác của chính orders) → 403 don_co_tien, cả lô lui", async () => {
  const w = setup();
  const d = await lap(w, QT, [svc("ZB1", inDays(3))]);
  w.chenTruocLo(laLoXoa, () => { w.sqlite.prepare("UPDATE orders SET declared_deposit = 100000 WHERE id = ?").run(d.id); });
  const r = await xoa(w, QT, d.id);
  assert.equal(r.status, 403, r.text);
  assert.equal(ma(r), "don_co_tien");
  khongGhiGi(w, d.id);
});

// ---- Vòng sửa 1 (m1): hàm tiêm NÉM LỖI ⇒ từ chối kín, không dòng Thùng rác --------------------------------------------------------------------------------------------
// Khung thử `world({ tiemNemLoi: "<tên>" })` làm hỏng ĐÚNG MỘT hàm tiêm của lệnh Xoá (danh sách cho phép ở tests/audit/harness.mjs — chỉ khung thử dựng ứng dụng ghi đè, bài A19 kiến trúc).
test("m1: hàm «đơn đã có tiền» ném lỗi → người có mã nhận 403 don_co_tien (coi như có tiền); khách / vé ném lỗi, hoặc câu gác không dựng được → 503 unavailable; không dòng Thùng rác", async () => {
  for (const [ten, status, code] of [
    ["donDaCoTien", 403, "don_co_tien"],
    ["donConKhachTrenChuyenMo", 503, "unavailable"],
    ["donConVeMo", 503, "unavailable"],
    ["cauChanKhachTrenChuyen", 503, "unavailable"],
    ["cauChanVeMo", 503, "unavailable"],
    ["cauChanDonCoTien", 503, "unavailable"],
  ] as const) {
    const w = setup({ tiemNemLoi: ten });
    const d = await donXacNhan(w, A);
    const r = await xoa(w, QT, d.id);
    assert.equal(r.status, status, `${ten}: ${r.text}`);
    assert.equal(ma(r), code, ten);
    khongGhiGi(w, d.id);
  }
  // Toàn quyền: luật tiền không áp ⇒ không cần câu gác tiền — câu gác tiền hỏng không chặn Toàn quyền; câu gác khách hỏng vẫn chặn.
  const w1 = setup({ tiemNemLoi: "cauChanDonCoTien" });
  const d1 = await donXacNhan(w1, A);
  assert.equal((await xoa(w1, SUP, d1.id)).status, 200);
  const w2 = setup({ tiemNemLoi: "cauChanKhachTrenChuyen" });
  const d2 = await donXacNhan(w2, A);
  const r2 = await xoa(w2, SUP, d2.id);
  assert.equal(r2.status, 503);
  // Task 8: câu 503 chỉ nhắc «tiền» khi luật tiền áp cho người gọi (Toàn quyền không cần kiểm tiền để xoá).
  assert.doesNotMatch(r2.json.error.message, /tiền/, `Toàn quyền: ${r2.json.error.message}`);
  const w3 = setup({ tiemNemLoi: "cauChanKhachTrenChuyen" });
  const d3 = await donXacNhan(w3, A);
  const r3 = await xoa(w3, QT, d3.id);
  assert.equal(r3.status, 503);
  assert.match(r3.json.error.message, /tiền/, `người có mã: ${r3.json.error.message}`);
  assert.throws(() => setup({ tiemNemLoi: "mocToiThieu" }), /chỉ được làm hỏng/, "khung thử không cho làm hỏng hàm tiêm khác");
});

// Xoá nhiều đơn (đặc tả 2026-12-05-xoa-nhieu-don, đợt 2 2026-12-06-xoa-nhieu-don-dot-2): lệnh Xoá nhận cờ `nhieuDon` — chỉ SIẾT: đòi ô `data.trash.bulk` (đợt 2 T1: đơn có tiền KHÔNG còn bị bỏ qua).
// Lệnh Huỷ đơn nhận cùng cờ (T2): đòi ô `data.trash.bulk` và từ chối đơn có tiền (câu 1 = A).
const xoaNhieu = (w: W, as: string, id: string, nhieuDon: unknown = true) => w.call("POST", `/api/orders/${id}/xoa`, { as, body: { lyDo: LY_DO, nhieuDon } });
const thuTien = async (w: W, id: string) => {
  const r = await w.call("POST", `/api/orders/${id}/payments`, { as: ACC, body: { soTien: 100000, hinhThuc: "CASH", nguoiThu: "cong_ty" } });
  assert.equal(r.status, 201, r.text);
};

test("xoá nhiều: người chỉ có «Quyền xoá» gửi cờ → 403 khong_co_quyen_xoa_nhieu, không ghi gì; không cờ thì vẫn xoá lẻ được", async () => {
  const w = setup();
  const d = await donXacNhan(w, A);
  const r = await xoaNhieu(w, QT, d.id);
  assert.equal(r.status, 403, r.text);
  assert.equal(ma(r), "khong_co_quyen_xoa_nhieu");
  // Đặc tả 2026-12-06-doi-ten-toan-quyen mục 2: ví dụ «xong khi» — câu từ chối nói tên mới, so nguyên câu.
  assert.equal(r.json.error.message, "Chỉ Quản trị hệ thống được xoá nhiều đơn một lượt.");
  assert.equal(soDongMo(w, d.id), 0);
  assert.equal((await xoa(w, QT, d.id)).status, 200);
});

test("xoá nhiều (đợt 2, T1): Toàn quyền — đơn sạch và đơn đã có tiền đều xoá được (một dòng nhật ký mỗi đơn); tiền giữ nguyên trong sổ", async () => {
  const w = setup();
  const sach = await donXacNhan(w, A);
  const tien = await donXacNhan(w, A);
  await thuTien(w, tien.id);
  assert.equal((await xoaNhieu(w, SUP, sach.id)).status, 200);
  assert.equal(soNhatKy(w, sach.id, "order_trashed"), 1);
  const r = await xoaNhieu(w, SUP, tien.id);
  assert.equal(r.status, 200, r.text);
  assert.equal(soNhatKy(w, tien.id, "order_trashed"), 1);
  assert.equal(dem(w, "SELECT count(*) AS n FROM bil_payment_receipt WHERE order_id = ?", tien.id), 1);
  const nhap = await lap(w, SUP, [svc("ZB1", inDays(3))]);
  w.sqlite.prepare("UPDATE orders SET declared_deposit = 100000 WHERE id = ?").run(nhap.id);
  assert.equal((await xoaNhieu(w, SUP, nhap.id)).status, 200, "nháp có lời khai đặt cọc cũng xoá được");
});

/** Gắn một vé đã cấp (chưa đóng) cho dịch vụ đầu của đơn. */
function ganVe(w: W, orderId: string, tag: string) {
  const at = new Date().toISOString();
  const dv = (w.q("SELECT id FROM order_service WHERE order_id = ?", orderId)[0] as { id: string }).id;
  w.sqlite.prepare("INSERT INTO vdt_batch (id, catalog_code, pax_group, printed_name, status, created_at, updated_at) VALUES (?, 'ZB1', 'ADULT', 'Vé thử', 'ACTIVE', ?, ?)").run(`lo-${tag}`, at, at);
  w.sqlite.prepare(`INSERT INTO vdt_ticket (id, batch_id, ticket_code, valid_from, valid_to, storage_key, content_kind, byte_size, content_hash, stored_at, status, created_at, updated_at)
     VALUES (?, ?, ?, '2026-01-01', '2099-12-31', 'k', 'image/png', 10, 'h', ?, 'AVAILABLE', ?, ?)`).run(`ve-${tag}`, `lo-${tag}`, `BI.MAT.${tag}`, at, at, at);
  w.sqlite.prepare("UPDATE vdt_ticket SET status = 'ALLOCATED' WHERE id = ?").run(`ve-${tag}`);
  w.sqlite.prepare(`INSERT INTO vdt_allocation (id, ticket_id, order_id, order_service_id, pax_group, slot_no, allocated_at, created_at, updated_at) VALUES (?, ?, ?, ?, 'ADULT', 1, ?, ?, ?)`)
    .run(`pb-${tag}`, `ve-${tag}`, orderId, dv, at, at, at);
}
const veMo = (w: W, orderId: string) => dem(w, "SELECT count(*) AS n FROM vdt_allocation WHERE order_id = ? AND released_at IS NULL", orderId);
const trangThai = (w: W, id: string) => (w.q("SELECT status FROM orders WHERE id = ?", id)[0] as { status: string }).status;
const huyNhieu = (w: W, as: string, id: string, nhieuDon: unknown = true, status = "cancelled") =>
  w.call("POST", `/api/orders/${id}/status`, { as, body: { status, lyDo: "OTHER", ghiChu: "Xoá nhiều đơn", nhieuDon } });

test("xoá nhiều (đợt 2, T2): đơn còn vé, chưa có tiền — xoá báo còn vé; huỷ kiểu nhiều đơn trả vé về kho; xoá lại được; đủ nhật ký huỷ và xoá", async () => {
  const w = setup();
  const d = await donXacNhan(w, A);
  ganVe(w, d.id, "H1");
  const r1 = await xoaNhieu(w, SUP, d.id);
  assert.equal(ma(r1), "don_con_ve_mo", r1.text);
  const h = await huyNhieu(w, SUP, d.id);
  assert.equal(h.status, 200, h.text);
  assert.equal(trangThai(w, d.id), "cancelled");
  assert.equal(veMo(w, d.id), 0, "vé đã trả");
  assert.equal(soNhatKy(w, d.id, "cancelled"), 1);
  const r2 = await xoaNhieu(w, SUP, d.id);
  assert.equal(r2.status, 200, r2.text);
  assert.equal(soNhatKy(w, d.id, "order_trashed"), 1);
});

test("xoá nhiều (đợt 2, câu 1 = A): đơn vừa đã thu tiền vừa còn vé — xoá báo còn vé; huỷ kiểu nhiều đơn bị từ chối 409 bo_qua_don_co_tien; đơn, vé, tiền nguyên; huỷ tay (không cờ) vẫn theo đường cũ", async () => {
  const w = setup();
  const d = await donXacNhan(w, A);
  await thuTien(w, d.id);
  ganVe(w, d.id, "H2");
  assert.equal(ma(await xoaNhieu(w, SUP, d.id)), "don_con_ve_mo");
  const h = await huyNhieu(w, SUP, d.id);
  assert.equal(h.status, 409, h.text);
  assert.equal(ma(h), "bo_qua_don_co_tien");
  assert.equal(h.json.error.message, "Đơn đã có tiền mà còn vé hoặc khách trên chuyến: huỷ tay trước để Kế toán lo phần tiền.");
  assert.equal(trangThai(w, d.id), "confirmed");
  assert.equal(veMo(w, d.id), 1);
  const nhap = await lap(w, SUP, [svc("ZB1", inDays(3))]);
  w.sqlite.prepare("UPDATE orders SET declared_deposit = 100000 WHERE id = ?").run(nhap.id);
  assert.equal(ma(await huyNhieu(w, SUP, nhap.id)), "bo_qua_don_co_tien", "lời khai đặt cọc tính là có tiền");
});

test("xoá nhiều (đợt 2, T2): khoản thu chen GIỮA lúc kiểm và lúc ghi lô huỷ → 409 bo_qua_don_co_tien, cả lô lui (đơn vẫn xác nhận, vé vẫn giữ)", async () => {
  const w = setup();
  const d = await donXacNhan(w, A);
  ganVe(w, d.id, "H3");
  w.chenTruocLo((stmts: { sql: string }[]) => stmts.some((x) => /INSERT INTO ord_cancel_reason/.test(x.sql)), () => thuTien(w, d.id));
  const h = await huyNhieu(w, SUP, d.id);
  assert.equal(h.status, 409, h.text);
  assert.equal(ma(h), "bo_qua_don_co_tien");
  assert.equal(trangThai(w, d.id), "confirmed");
  assert.equal(veMo(w, d.id), 1);
});

test("xoá nhiều (đợt 2, T2): người chỉ có «Quyền xoá» gửi cờ khi huỷ → 403 khong_co_quyen_xoa_nhieu, đơn nguyên; cờ sai kiểu hoặc gửi cùng «xác nhận» → 400; không cờ thì huỷ như cũ", async () => {
  const w = setup();
  const d = await donXacNhan(w, A);
  const r = await huyNhieu(w, QT, d.id);
  assert.equal(r.status, 403, r.text);
  assert.equal(ma(r), "khong_co_quyen_xoa_nhieu");
  assert.equal((await huyNhieu(w, SUP, d.id, "true")).status, 400);
  const nhap = await lap(w, SUP, [svc("ZB1", inDays(3))]);
  assert.equal((await huyNhieu(w, SUP, nhap.id, true, "confirmed")).status, 400);
  assert.equal(trangThai(w, d.id), "confirmed");
  const thuong = await w.call("POST", `/api/orders/${d.id}/status`, { as: QT, body: { status: "cancelled", lyDo: "KHACH_DOI_Y" } });
  assert.equal(thuong.status, 200, thuong.text);
});

test("xoá nhiều: cờ không phải đúng / sai (vd chữ \"true\") → 400, không ghi gì (không âm thầm thành xoá lẻ)", async () => {
  const w = setup();
  const d = await donXacNhan(w, A);
  const r = await xoaNhieu(w, SUP, d.id, "true");
  assert.equal(r.status, 400, r.text);
  assert.equal(soDongMo(w, d.id), 0);
});
