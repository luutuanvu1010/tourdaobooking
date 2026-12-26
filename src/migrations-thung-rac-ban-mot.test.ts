// Kiểm migration *_thung_rac_ban_mot.sql (ADR-0267 Đ1, Đ3, Đ4, Đ6; kế hoạch docs/superpowers/plans/2026-12-11-phu-not-nut-xoa-ban-mot.md Task 1): DẤU «ĐÃ XOÁ» của chuyến xe,
// điểm đến, khu vực địa điểm, nhóm dịch vụ, đặc điểm dịch vụ ở lớp CSDL. Dựng schema THẬT từ mọi migrations/*.sql (bản mẫu của khung thử), chèn / sửa THẲNG bằng SQL: chứng
// minh chặn nằm ở CSDL. Khuôn src/migrations-thung-rac-van-hanh.test.ts.
// MỖI trigger của tệp có một dòng ở bảng `CA`: một ca BỊ TỪ CHỐI (đúng lời báo của trigger đó) và một ca sinh đôi đi qua lớp này (không còn lời báo đó — dòng con của chuyến có
// thể vấp luật khác của vận chuyển, không phải việc của tệp này). Bài «gỡ từng trigger» chạy lại ca bị từ chối sau khi DROP đúng trigger đó: lời báo phải mất.
// Lệnh Xoá / Khôi phục, 410, lọc khi đọc: bài của từng module. Tên, số ở đây là GIẢ.
import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import type { DatabaseSync } from "node:sqlite";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { openDb } from "../tests/audit/harness.mjs";

const DIR = new URL("../migrations/", import.meta.url);
const MATCHES = readdirSync(DIR).filter((f) => f.endsWith("_thung_rac_ban_mot.sql"));
const sqlTep = () => readFileSync(new URL(MATCHES[0]!, DIR), "utf8").replace(/^--.*$/gm, "");
const triggerCuaTep = () => [...sqlTep().matchAll(/CREATE TRIGGER (\w+)/g)].map((m) => m[1]!);

type Db = DatabaseSync;
type V = string | number | null;
const T = "2026-12-01T03:00:00.000Z";
const XOA = "2026-12-02T03:00:00.000Z";
const KP = "2026-12-03T03:00:00.000Z";
const H = 3600e3;
const T0 = Date.UTC(2027, 0, 10, 1, 0, 0);
const DA_XOA = /da_xoa:/;
const CHUA_TAT = /chua_tat:/;
const THUNG_RAC = /thung_rac:/;

let n = 0;
const nid = (p: string) => `${p}-${++n}`;
const run = (db: Db, sql: string, ...a: V[]) => db.prepare(sql).run(...a);
const one = <R>(db: Db, sql: string, ...a: V[]) => db.prepare(sql).get(...a) as R;
const all = (db: Db, sql: string, ...a: V[]) => db.prepare(sql).all(...a).map((r) => ({ ...(r as object) })) as Record<string, unknown>[];
const moi = (): Db => openDb();
/** Chạy `fn`; ném mà lời báo khớp `re` thì trả lời báo, không thì chuỗi rỗng (lỗi khác bỏ qua — ca «đi qua lớp này»). */
const loiKhop = (fn: () => unknown, re: RegExp): string => {
  try {
    fn();
  } catch (e) {
    return re.test(String(e)) ? String(e) : "";
  }
  return "";
};

// ---- Năm loại: bảng dấu, cột khoá, view --------------------------------------------------------------------------------------------------------------------
const LOAI = {
  chuyen: { bang: "vc_trip_trash", cot: "trip_id", view: "v_vc_trip_trash", tr: "vc_trip_trash" },
  diemDen: { bang: "loc_destination_trash", cot: "destination_code", view: "v_loc_destination_trash", tr: "xoa_dden_trash" },
  khuVuc: { bang: "loc_zone_trash", cot: "zone_code", view: "v_loc_zone_trash", tr: "xoa_kv_trash" },
  nhom: { bang: "ctl_group_trash", cot: "group_code", view: "v_ctl_group_trash", tr: "xoa_nhom_trash" },
  dacDiem: { bang: "ctl_attribute_trash", cot: "attribute_code", view: "v_ctl_attribute_trash", tr: "xoa_ddv_trash" },
} as const;
type TenLoai = keyof typeof LOAI;

const danhDau = (db: Db, loai: TenLoai, ma: string, lyDo: string | null = null): string => {
  const id = nid("dau");
  const { bang, cot } = LOAI[loai];
  run(db, `INSERT INTO ${bang} (id, ${cot}, deleted_at, deleted_by, reason, created_at, created_by, updated_at, updated_by) VALUES (?, ?, ?, 'nguoi-xoa', ?, ?, 'nguoi-xoa', ?, 'nguoi-xoa')`, id, ma, XOA, lyDo, XOA, XOA);
  return id;
};
const khoiPhuc = (db: Db, loai: TenLoai, id: string) =>
  run(db, `UPDATE ${LOAI[loai].bang} SET restored_at = ?, restored_by = 'quan-tri-he-thong', restore_reason = 'Xoá nhầm, lấy lại', updated_at = ?, updated_by = 'quan-tri-he-thong'
    WHERE id = ? AND restored_at IS NULL`, KP, KP, id);
const daXoa = (db: Db, loai: TenLoai, ma: string) => one<{ c: number }>(db, `SELECT count(*) AS c FROM ${LOAI[loai].view} WHERE ${LOAI[loai].cot} = ?`, ma).c === 1;

// ---- gieo -------------------------------------------------------------------------------------------------------------------------------------------------
const congTyChu = (db: Db) => one<{ party_id: string }>(db, "SELECT party_id FROM v_pty_owner_company").party_id;
function xe(db: Db): string {
  const id = nid("xe");
  const bien = `79B${String(n).padStart(5, "0")}`;
  run(db, `INSERT INTO vc_vehicle (id, plate_number, plate_key, chassis_number, chassis_key, name, model_year, passenger_capacity, owner_party_id, status, valid_from_date, valid_to_date,
     created_at, updated_at) VALUES (?, ?, ?, ?, ?, 'Xe thử', 2020, 15, ?, 'active', '2026-09-01', NULL, ?, ?)`, id, bien, bien, `KHUNG${n}`, `KHUNG${n}`, congTyChu(db), T, T);
  return id;
}
let gio = 0;
/** Chuyến PLANNED (mỗi chuyến một xe, một khung giờ riêng). */
function chuyen(db: Db): string {
  const id = nid("tr");
  const tu = T0 + ++gio * 5 * H;
  run(db, `INSERT INTO vc_trip (id, code, vehicle_id, carrier_party_id, service_date, planned_start_ms, planned_end_ms, earliest_start_ms, rest_minutes_snapshot, last_cmd_id,
     created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 30, ?, ?, ?)`, id, `CX-${id}`, xe(db), congTyChu(db), new Date(tu + 7 * H).toISOString().slice(0, 10), tu, tu + 2 * H, tu, randomUUID(), T, T);
  return id;
}
const huyChuyen = (db: Db, id: string) => run(db, "UPDATE vc_trip SET status = 'CANCELLED', cancel_reason_code = 'HUY_KHAC', updated_at = ? WHERE id = ?", XOA, id);
function chuyenDaHuy(db: Db): string {
  const id = chuyen(db);
  huyChuyen(db, id);
  return id;
}
function chuyenDaXoa(db: Db): { id: string; dau: string } {
  const id = chuyenDaHuy(db);
  return { id, dau: danhDau(db, "chuyen", id) };
}
const MA_DD = () => `DD_${Array.from({ length: 8 }, () => String.fromCharCode(65 + Math.floor(Math.random() * 26))).join("")}`;
function diemDen(db: Db, active: 0 | 1 = 0): string {
  const code = MA_DD();
  run(db, "INSERT INTO loc_destination (code, name, sort_order, active, is_default, created_at, updated_at) VALUES (?, ?, 10, ?, 0, ?, ?)", code, `Điểm đến thử ${++n}`, active, T, T);
  return code;
}
function diemDenDaXoa(db: Db): { id: string; dau: string } {
  const id = diemDen(db, 0);
  return { id, dau: danhDau(db, "diemDen", id) };
}
function khuVuc(db: Db, active: 0 | 1 = 0): string {
  const code = `KV_THU_${++n}`;
  run(db, "INSERT INTO loc_zone (code, name, sort_order, active, created_at, updated_at) VALUES (?, ?, 10, ?, ?, ?)", code, `Khu vực thử ${n}`, active, T, T);
  return code;
}
function nhom(db: Db, active: 0 | 1 = 0, diemDenCode: string | null = null): string {
  const code = `NHOM_THU_${++n}`;
  if (diemDenCode === null) run(db, "INSERT INTO ctl_group (code, name, sort_order, active, created_at, updated_at) VALUES (?, ?, 900, ?, ?, ?)", code, `Nhóm thử ${n}`, active, T, T);
  else run(db, "INSERT INTO ctl_group (code, name, sort_order, active, destination_code, created_at, updated_at) VALUES (?, ?, 900, ?, ?, ?, ?)", code, `Nhóm thử ${n}`, active, diemDenCode, T, T);
  return code;
}
function nhomDaXoa(db: Db): { id: string; dau: string } {
  const id = nhom(db, 0);
  return { id, dau: danhDau(db, "nhom", id) };
}
function dacDiem(db: Db, active: 0 | 1 = 0): string {
  const code = `DAC_DIEM_THU_${++n}`;
  run(db, "INSERT INTO ctl_attribute (code, name, sort_order, active, created_at, updated_at) VALUES (?, ?, 10, ?, ?, ?)", code, `Đặc điểm thử ${n}`, active, T, T);
  return code;
}
const giaTri = (db: Db, dd: string, active: 0 | 1 = 0): string => {
  const code = `GIA_TRI_THU_${++n}`;
  run(db, "INSERT INTO ctl_attribute_value (code, attribute_code, name, sort_order, active, created_at, updated_at) VALUES (?, ?, ?, 10, ?, ?, ?)", code, dd, `Giá trị thử ${n}`, active, T, T);
  return code;
};
function dacDiemDaXoa(db: Db): { id: string; dau: string } {
  const id = dacDiem(db, 0);
  return { id, dau: danhDau(db, "dacDiem", id) };
}
const diaDiem = (db: Db, diemDenCode: string | null = null): string => {
  const id = nid("dd");
  if (diemDenCode === null) run(db, "INSERT INTO loc_location (id, code, name, location_type_code, sort_order, active, created_at, updated_at) VALUES (?, ?, ?, 'OFFICE', 50, 1, ?, ?)", id, `DD_THU_${n}`, `Điểm thử ${n}`, T, T);
  else run(db, "INSERT INTO loc_location (id, code, name, location_type_code, sort_order, active, destination_code, created_at, updated_at) VALUES (?, ?, ?, 'OFFICE', 50, 1, ?, ?, ?)", id, `DD_THU_${n}`, `Điểm thử ${n}`, diemDenCode, T, T);
  return id;
};

// ---- Dòng con của chuyến: câu chèn tối thiểu (đủ để trigger BEFORE INSERT chạy; cột bắt buộc khác do CSDL xét SAU trigger) ---------------------------------------
const CON_CUA_CHUYEN: Record<string, (d: Db, trip: string) => unknown> = {
  vc_trip_cost_line: (d, trip) => run(d, `INSERT INTO vc_trip_cost_line (id, trip_id, carrier_party_id, kind, amount, occurred_date, cmd_id, created_at, updated_at)
    VALUES (?, ?, ?, 'ADJUSTMENT', 1000, '2026-12-02', ?, ?, ?)`, nid("cl"), trip, congTyChu(d), randomUUID(), T, T),
  vc_trip_event: (d, trip) => run(d, `INSERT INTO vc_trip_event (id, trip_id, kind, request_id, decided_mode, occurred_at, occurred_ms, occurred_source, created_at, updated_at)
    VALUES (?, ?, 'NOTE', ?, 'NORMAL', ?, 1, 'SERVER', ?, ?)`, randomUUID(), trip, randomUUID(), T, T, T),
  vc_trip_allocation: (d, trip) => run(d, `INSERT INTO vc_trip_allocation (id, trip_id, kind, status, valid_from_at, added_after_departure, created_at, updated_at)
    VALUES (?, ?, 'PASSENGER', 'WAITING', ?, 0, ?, ?)`, nid("al"), trip, T, T, T),
  vc_trip_driver: (d, trip) => run(d, "INSERT INTO vc_trip_driver (id, trip_id, driver_party_id, valid_from_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)", nid("dr"), trip, congTyChu(d), T, T, T),
  vc_trip_stop: (d, trip) => run(d, `INSERT INTO vc_trip_stop (id, trip_id, seq, kind, place_text, place_key, status, added_while_running, created_at, updated_at)
    VALUES (?, ?, 9, 'PICKUP', 'Nơi thử', 'T:thu', 'PENDING', 0, ?, ?)`, nid("st"), trip, T, T),
  vc_trip_departure_waiver: (d, trip) => run(d, `INSERT INTO vc_trip_departure_waiver (id, trip_id, cmd_id, vehicle_id, document_type_code, created_at, updated_at)
    VALUES (?, ?, ?, (SELECT vehicle_id FROM vc_trip WHERE id = ?), 'INSPECTION', ?, ?)`, nid("wv"), trip, randomUUID(), trip, T, T),
};
const deNghi = (d: Db, tu: string, den: string) => run(d, `INSERT INTO vc_transfer_request (id, from_trip_id, to_trip_id, scope, pax_count, proposed_by_party_id, proposed_by_staff_id, proposed_at, status, policy_id,
  request_id, created_at, updated_at) VALUES (?, ?, ?, 'ALL', 1, ?, 's1', ?, 'PENDING', 'p1', ?, ?, ?)`, nid("dn"), tu, den, congTyChu(d), T, randomUUID(), T, T);

// ---- Bảng ca: MỖI trigger một ca bị từ chối + một ca đi qua ----------------------------------------------------------------------------------------------------
interface Ca { loi: RegExp; dung: (d: Db) => { chan: () => unknown; duoc: () => unknown }; goTruoc?: string[] }
const GIEO_NGHI: Record<TenLoai, (d: Db) => string> = { chuyen: chuyenDaHuy, diemDen: (d) => diemDen(d, 0), khuVuc: (d) => khuVuc(d, 0), nhom: (d) => nhom(d, 0), dacDiem: (d) => dacDiem(d, 0) };
const GIEO_DANG_DUNG: Record<TenLoai, (d: Db) => string> = { chuyen, diemDen: (d) => diemDen(d, 1), khuVuc: (d) => khuVuc(d, 1), nhom: (d) => nhom(d, 1), dacDiem: (d) => dacDiem(d, 1) };
const caDongDau = (loai: TenLoai): Record<string, Ca> => ({
  [`${LOAI[loai].tr}_no_delete`]: {
    loi: THUNG_RAC,
    dung: (d) => {
      const dau = danhDau(d, loai, GIEO_NGHI[loai](d));
      return { chan: () => run(d, `DELETE FROM ${LOAI[loai].bang} WHERE id = ?`, dau), duoc: () => assert.equal(khoiPhuc(d, loai, dau).changes, 1) };
    },
  },
  [`${LOAI[loai].tr}_restore_once`]: {
    loi: THUNG_RAC,
    dung: (d) => {
      const dau = danhDau(d, loai, GIEO_NGHI[loai](d));
      return { chan: () => run(d, `UPDATE ${LOAI[loai].bang} SET reason = 'Sửa lý do', updated_at = ? WHERE id = ?`, KP, dau), duoc: () => assert.equal(khoiPhuc(d, loai, dau).changes, 1) };
    },
  },
  [`${LOAI[loai].tr}_chua_tat`]: {
    loi: CHUA_TAT,
    dung: (d) => ({ chan: () => danhDau(d, loai, GIEO_DANG_DUNG[loai](d)), duoc: () => danhDau(d, loai, GIEO_NGHI[loai](d)) }),
  },
});
/** Ca «dòng con của chuyến đã xoá»: chèn vào chuyến đã xoá ⇒ da_xoa; cùng câu vào chuyến đã huỷ CHƯA xoá ⇒ không còn da_xoa. */
const caConChuyen = (bang: string): Ca => ({
  loi: DA_XOA,
  dung: (d) => {
    const x = chuyenDaXoa(d).id;
    const song = chuyenDaHuy(d);
    return { chan: () => CON_CUA_CHUYEN[bang]!(d, x), duoc: () => assert.equal(loiKhop(() => CON_CUA_CHUYEN[bang]!(d, song), DA_XOA), "") };
  },
});
const sua = (bang: string, khoa: string) => (d: Db, ma: string) => run(d, `UPDATE ${bang} SET updated_at = ? WHERE ${khoa} = ?`, KP, ma);
/** Ca «chèn dòng trỏ nhóm đã xoá» cho bảng có cột group_code: câu chèn tối thiểu, trigger chạy trước mọi ràng buộc cột. */
const caConNhom = (bang: string): Ca => ({
  loi: DA_XOA,
  dung: (d) => {
    const x = nhomDaXoa(d).id;
    const song = nhom(d, 0);
    const chen = (g: string) => run(d, `INSERT INTO ${bang} (id, group_code) VALUES (?, ?)`, nid("c"), g);
    return { chan: () => chen(x), duoc: () => assert.equal(loiKhop(() => chen(song), DA_XOA), "") };
  },
});

const CA: Record<string, Ca> = {
  ...caDongDau("chuyen"), ...caDongDau("diemDen"), ...caDongDau("khuVuc"), ...caDongDau("nhom"), ...caDongDau("dacDiem"),
  // Chuyến đã xoá luôn ở trạng thái cuối, mà vc_trip_final_frozen (0042) đã khoá mọi câu sửa chuyến ở trạng thái cuối ⇒ trigger này là LƯỚI: ca gỡ lớp một trước.
  vc_trip_khong_sua_da_xoa: {
    loi: DA_XOA, goTruoc: ["vc_trip_final_frozen"],
    dung: (d) => {
      const x = chuyenDaXoa(d).id;
      const song = chuyenDaHuy(d);
      return { chan: () => sua("vc_trip", "id")(d, x), duoc: () => sua("vc_trip", "id")(d, song) };
    },
  },
  vc_trip_cost_line_khong_ghi_chuyen_da_xoa: caConChuyen("vc_trip_cost_line"),
  vc_trip_event_khong_ghi_chuyen_da_xoa: caConChuyen("vc_trip_event"),
  vc_trip_allocation_khong_ghi_chuyen_da_xoa: caConChuyen("vc_trip_allocation"),
  vc_trip_driver_khong_ghi_chuyen_da_xoa: caConChuyen("vc_trip_driver"),
  vc_trip_stop_khong_ghi_chuyen_da_xoa: caConChuyen("vc_trip_stop"),
  vc_trip_departure_waiver_khong_ghi_chuyen_da_xoa: caConChuyen("vc_trip_departure_waiver"),
  vc_transfer_request_khong_ghi_chuyen_da_xoa: {
    loi: DA_XOA,
    dung: (d) => {
      const x = chuyenDaXoa(d).id;
      const a = chuyenDaHuy(d);
      const b = chuyenDaHuy(d);
      return { chan: () => deNghi(d, a, x), duoc: () => assert.equal(loiKhop(() => deNghi(d, a, b), DA_XOA), "") };
    },
  },
  xoa_dden_sua_loc_destination: {
    loi: DA_XOA,
    dung: (d) => {
      const x = diemDenDaXoa(d).id;
      const song = diemDen(d, 0);
      return { chan: () => sua("loc_destination", "code")(d, x), duoc: () => sua("loc_destination", "code")(d, song) };
    },
  },
  xoa_dden_loc_location: { loi: DA_XOA, dung: (d) => ({ chan: () => diaDiem(d, diemDenDaXoa(d).id), duoc: () => diaDiem(d, diemDen(d, 0)) }) },
  xoa_dden_sua_loc_location: {
    loi: DA_XOA,
    dung: (d) => {
      const dd = diaDiem(d);
      const doi = (ma: string) => run(d, "UPDATE loc_location SET destination_code = ?, updated_at = ? WHERE id = ?", ma, KP, dd);
      const x = diemDenDaXoa(d).id;
      return { chan: () => doi(x), duoc: () => doi(diemDen(d, 0)) };
    },
  },
  xoa_dden_ctl_group: { loi: DA_XOA, dung: (d) => ({ chan: () => nhom(d, 1, diemDenDaXoa(d).id), duoc: () => nhom(d, 1, diemDen(d, 0)) }) },
  xoa_dden_sua_ctl_group: {
    loi: DA_XOA,
    dung: (d) => {
      const g = nhom(d, 1);
      const doi = (ma: string) => run(d, "UPDATE ctl_group SET destination_code = ?, updated_at = ? WHERE code = ?", ma, KP, g);
      const x = diemDenDaXoa(d).id;
      return { chan: () => doi(x), duoc: () => doi(diemDen(d, 0)) };
    },
  },
  xoa_kv_sua_loc_zone: {
    loi: DA_XOA,
    dung: (d) => {
      const x = khuVuc(d, 0);
      danhDau(d, "khuVuc", x);
      const song = khuVuc(d, 0);
      return { chan: () => sua("loc_zone", "code")(d, x), duoc: () => sua("loc_zone", "code")(d, song) };
    },
  },
  xoa_nhom_sua_ctl_group: {
    loi: DA_XOA,
    dung: (d) => {
      const x = nhomDaXoa(d).id;
      const song = nhom(d, 0);
      return { chan: () => sua("ctl_group", "code")(d, x), duoc: () => sua("ctl_group", "code")(d, song) };
    },
  },
  xoa_nhom_ctl_sales_pause: caConNhom("ctl_sales_pause"),
  xoa_nhom_ctl_seasonal_price: caConNhom("ctl_seasonal_price"),
  xoa_nhom_ctl_price_policy: caConNhom("ctl_price_policy"),
  xoa_nhom_ctl_group_ticket_source: caConNhom("ctl_group_ticket_source"),
  xoa_nhom_prc_commission_rule: caConNhom("prc_commission_rule"),
  xoa_nhom_prc_supply_term: caConNhom("prc_supply_term"),
  xoa_nhom_prc_sales_block: caConNhom("prc_sales_block"),
  xoa_ddv_sua_ctl_attribute: {
    loi: DA_XOA,
    dung: (d) => {
      const x = dacDiemDaXoa(d).id;
      const song = dacDiem(d, 0);
      return { chan: () => sua("ctl_attribute", "code")(d, x), duoc: () => sua("ctl_attribute", "code")(d, song) };
    },
  },
  xoa_ddv_sua_ctl_attribute_value: {
    loi: DA_XOA,
    dung: (d) => {
      const dd = dacDiem(d, 0);
      const gt = giaTri(d, dd);
      danhDau(d, "dacDiem", dd);
      const gtSong = giaTri(d, dacDiem(d, 0));
      return { chan: () => sua("ctl_attribute_value", "code")(d, gt), duoc: () => sua("ctl_attribute_value", "code")(d, gtSong) };
    },
  },
  xoa_ddv_ctl_attribute_value: { loi: DA_XOA, dung: (d) => ({ chan: () => giaTri(d, dacDiemDaXoa(d).id), duoc: () => giaTri(d, dacDiem(d, 0)) }) },
};

test("đúng MỘT tệp *_thung_rac_ban_mot.sql, số 0237; chỉ-thêm; năm bảng, năm chỉ mục một phần, năm view đúng hai cột; tên trigger đúng khuôn; không CASE trong thân trigger", () => {
  assert.deepEqual(MATCHES, ["0237_thung_rac_ban_mot.sql"]);
  const sql = sqlTep();
  assert.doesNotMatch(sql, /\bDROP\b|\bALTER\b|\bBEGIN\s+TRANSACTION\b|\bCOMMIT\b/i, "chỉ thêm; không BEGIN / COMMIT (wrangler tự gói cả tệp)");
  assert.doesNotMatch(sql, /^\s*(UPDATE|DELETE|INSERT)\b/im, "không câu sửa dữ liệu nào (kế hoạch D-2: áp lỗi thì D1 huỷ trọn tệp)");
  const d = moi();
  const ten = (type: string) => (d.prepare("SELECT name FROM sqlite_master WHERE type = ? ORDER BY name").all(type) as { name: string }[]).map((r) => r.name);
  for (const { bang, cot, view } of Object.values(LOAI)) {
    assert.ok(ten("table").includes(bang), `thiếu bảng ${bang}`);
    assert.deepEqual(all(d, `PRAGMA table_info(${bang})`).map((c) => c.name),
      ["id", cot, "deleted_at", "deleted_by", "reason", "restored_at", "restored_by", "restore_reason", "created_at", "created_by", "updated_at", "updated_by"], bang);
    const ix = one<{ sql: string } | undefined>(d, "SELECT sql FROM sqlite_master WHERE type = 'index' AND tbl_name = ? AND sql LIKE '%UNIQUE%'", bang);
    assert.ok(ix, `${bang}: thiếu chỉ mục duy nhất`);
    assert.match(ix.sql, new RegExp(`\\(${cot}\\)\\s+WHERE\\s+restored_at\\s+IS\\s+NULL`, "i"), `${bang}: chỉ mục duy nhất một phần trên dòng mở`);
    assert.ok(ten("view").includes(view), `thiếu view ${view}`);
    assert.deepEqual(all(d, `PRAGMA table_info(${view})`).map((c) => c.name), [cot, "deleted_at"], `${view}: chỉ khoá + mốc xoá (không người xoá, không lý do)`);
    assert.deepEqual(all(d, `PRAGMA table_info(${bang})`).map((c) => String(c.name)).filter((c) => /(^|_)party_id$|(^|_)staff_id$/.test(c)), [], bang);
  }
  for (const m of sql.matchAll(/CREATE TRIGGER[\s\S]*?\bEND;/gi)) assert.doesNotMatch(m[0], /\bCASE\b/i, `trigger có CASE (bẫy bộ đọc của D1): ${m[0].slice(0, 80)}`);
  const moiTao = triggerCuaTep();
  assert.equal(moiTao.length, 40, "số trigger của tệp");
  assert.deepEqual([...moiTao].sort(), Object.keys(CA).sort(), "MỖI trigger của tệp có đúng một dòng ở bảng CA");
  assert.deepEqual(moiTao.filter((t) => /^(staff_|stf_)/.test(t)), [], "tên staff_% / stf_% dành cho migration siết B5");
  assert.deepEqual(moiTao.filter((t) => !/^(vc_|xoa_dden_|xoa_kv_|xoa_nhom_|xoa_ddv_)/.test(t)), [], "tiền tố: vc_, xoa_dden_, xoa_kv_, xoa_nhom_, xoa_ddv_");
});

test("trigger trên bảng vc_* mang tên vc_ và thân chỉ nhắc bảng vc_; không trigger vc_* / orders nào đọc dấu của điểm đến (dựa vào máy chủ); view nhãn không đổi", () => {
  const d = moi();
  const moiTao = new Set(triggerCuaTep());
  const trig = (d.prepare("SELECT name, tbl_name, sql FROM sqlite_master WHERE type = 'trigger'").all() as { name: string; tbl_name: string; sql: string }[]).filter((t) => moiTao.has(t.name));
  assert.equal(trig.length, 40);
  const doiTuong = (d.prepare("SELECT name FROM sqlite_master WHERE type IN ('table', 'view')").all() as { name: string }[]).map((r) => r.name);
  for (const t of trig) {
    assert.equal(t.name.startsWith("vc_"), t.tbl_name.startsWith("vc_"), `${t.name} trên ${t.tbl_name}: bảng vc_ ⇔ tên vc_`);
    if (!t.name.startsWith("vc_")) continue;
    const than = t.sql.replace(/'(?:[^']|'')*'/g, "''");
    assert.deepEqual(doiTuong.filter((o) => !o.startsWith("vc_") && o !== "v_aud_purge_ticket" /* vé «Xoá hẳn», ADR-0291 */ && new RegExp(`\\b${o}\\b`, "i").test(than)), [], `${t.name}: thân nhắc đối tượng ngoài vc_`);
  }
  const docDauDiemDen = (d.prepare("SELECT name, tbl_name FROM sqlite_master WHERE type = 'trigger' AND sql LIKE '%loc_destination_trash%'").all() as { name: string; tbl_name: string }[])
    .filter((t) => t.tbl_name.startsWith("vc_") || t.tbl_name === "orders");
  assert.deepEqual(docDauDiemDen, [], "đơn và chuyến trỏ điểm đến đã xoá: chỉ có lớp máy chủ (kế hoạch D-3, D-4)");
  for (const v of ["v_loc_destination", "v_loc_zone_label"]) assert.equal(String(one<{ sql: string }>(d, "SELECT sql FROM sqlite_master WHERE name = ?", v).sql).includes("trash"), false, `${v} không đổi (lịch sử giữ tên — Đ4)`);
});

test("MỖI trigger: ca bị từ chối ném ĐÚNG lời báo của nó, ca sinh đôi đi qua", () => {
  for (const [ten, ca] of Object.entries(CA)) {
    const d = moi();
    for (const g of ca.goTruoc ?? []) d.exec(`DROP TRIGGER ${g}`);
    const { chan, duoc } = ca.dung(d);
    assert.throws(chan, ca.loi, `${ten}: ca bị từ chối`);
    assert.doesNotThrow(duoc, `${ten}: ca đi qua`);
  }
});

test("gỡ từng trigger: ca bị từ chối của nó KHÔNG còn ném lời báo đó — mỗi ca thử đúng trigger mang tên", () => {
  for (const [ten, ca] of Object.entries(CA)) {
    const d = moi();
    for (const g of ca.goTruoc ?? []) d.exec(`DROP TRIGGER ${g}`);
    d.exec(`DROP TRIGGER ${ten}`);
    const { chan } = ca.dung(d);
    assert.equal(loiKhop(chan, ca.loi), "", `${ten}: đã gỡ mà ca vẫn ném lời báo cũ — ca đang thử một trigger khác`);
  }
});

test("dòng dấu (năm bảng): dòng mở thứ hai ⇒ UNIQUE; khôi phục hai lần, mở lại ⇒ thung_rac; lý do NULL được, chữ trắng thì không; view chỉ còn dòng mở; xoá lại sau khôi phục được", () => {
  for (const loai of Object.keys(LOAI) as TenLoai[]) {
    const d = moi();
    const ma = GIEO_NGHI[loai](d);
    const dau = danhDau(d, loai, ma);
    assert.equal(daXoa(d, loai, ma), true, loai);
    assert.throws(() => danhDau(d, loai, ma), /UNIQUE constraint failed/, `${loai}: dòng mở thứ hai`);
    assert.throws(() => danhDau(d, loai, GIEO_NGHI[loai](d), "   "), /CHECK constraint failed/, `${loai}: lý do chỉ có chữ trắng`);
    assert.equal(khoiPhuc(d, loai, dau).changes, 1);
    assert.equal(daXoa(d, loai, ma), false, `${loai}: khôi phục xong thì rời view`);
    assert.throws(() => run(d, `UPDATE ${LOAI[loai].bang} SET restored_at = ?, restored_by = 'x', restore_reason = 'lần hai' WHERE id = ?`, KP, dau), THUNG_RAC, `${loai}: khôi phục hai lần`);
    assert.throws(() => run(d, `UPDATE ${LOAI[loai].bang} SET restored_at = NULL, restored_by = NULL, restore_reason = NULL WHERE id = ?`, dau), THUNG_RAC, `${loai}: mở lại dòng đã khôi phục`);
    danhDau(d, loai, ma, "Xoá lần hai");
    assert.equal(one<{ c: number }>(d, `SELECT count(*) AS c FROM ${LOAI[loai].bang} WHERE ${LOAI[loai].cot} = ?`, ma).c, 2, `${loai}: lịch sử giữ cả hai dòng`);
  }
});

test("chuyến xe: PLANNED không vào được; đã huỷ vào được và bản ghi gốc không đổi; khôi phục thì chuyến về đúng trạng thái cũ, chèn dòng con không còn bị da_xoa", () => {
  const d = moi();
  const dangCho = chuyen(d);
  assert.throws(() => danhDau(d, "chuyen", dangCho), CHUA_TAT);
  const truoc = one<Record<string, unknown>>(d, "SELECT * FROM vc_trip WHERE id = ?", chuyenDaHuy(d));
  const id = String(truoc.id);
  const dau = danhDau(d, "chuyen", id);
  assert.deepEqual({ ...one<Record<string, unknown>>(d, "SELECT * FROM vc_trip WHERE id = ?", id) }, { ...truoc }, "xoá không sửa dòng chuyến");
  assert.throws(() => CON_CUA_CHUYEN.vc_trip_event!(d, id), DA_XOA);
  // Sự kiện của chuyến KHÁC nhắc chuyến đã xoá ở related_trip_id cũng bị chặn.
  const khac = chuyenDaHuy(d);
  assert.throws(() => run(d, `INSERT INTO vc_trip_event (id, trip_id, related_trip_id, kind, request_id, decided_mode, occurred_at, occurred_ms, occurred_source, created_at, updated_at)
    VALUES (?, ?, ?, 'NOTE', ?, 'NORMAL', ?, 1, 'SERVER', ?, ?)`, randomUUID(), khac, id, randomUUID(), T, T, T), DA_XOA);
  khoiPhuc(d, "chuyen", dau);
  assert.equal(one<{ status: string }>(d, "SELECT status FROM vc_trip WHERE id = ?", id).status, "CANCELLED");
  assert.equal(loiKhop(() => CON_CUA_CHUYEN.vc_trip_event!(d, id), DA_XOA), "");
});

test("điểm đến mặc định và khu vực NGOAI_VUNG không bao giờ vào được (không tắt được nên vấp chua_tat); xoá một bước = tắt rồi chèn dấu", () => {
  const d = moi();
  const macDinh = one<{ code: string }>(d, "SELECT code FROM loc_destination WHERE is_default = 1").code;
  assert.throws(() => danhDau(d, "diemDen", macDinh), CHUA_TAT);
  assert.throws(() => danhDau(d, "khuVuc", "NGOAI_VUNG"), CHUA_TAT);
  const dd = diemDen(d, 1);
  run(d, "UPDATE loc_destination SET active = 0, updated_at = ? WHERE code = ? AND active = 1", XOA, dd);
  const dau = danhDau(d, "diemDen", dd);
  assert.throws(() => run(d, "UPDATE loc_destination SET active = 1 WHERE code = ?", dd), DA_XOA, "đã xoá thì không bật lại được");
  // Lịch sử giữ tên: view nhãn vẫn trả dòng của điểm đến đã xoá.
  assert.equal(one<{ c: number }>(d, "SELECT count(*) AS c FROM v_loc_destination WHERE code = ?", dd).c, 1);
  khoiPhuc(d, "diemDen", dau);
  assert.equal(one<{ active: number }>(d, "SELECT active FROM loc_destination WHERE code = ?", dd).active, 0, "khôi phục không tự bật lại");
  assert.equal(run(d, "UPDATE loc_destination SET active = 1 WHERE code = ?", dd).changes, 1);
});

test("khu vực đã xoá: gán cho địa điểm bị trigger «khu vực đã ngưng» có sẵn chặn; nhóm đã xoá: xếp dịch vụ vào bị trigger «nhóm đang tắt» có sẵn chặn", () => {
  const d = moi();
  const kv = khuVuc(d, 0);
  danhDau(d, "khuVuc", kv);
  const dd = diaDiem(d);
  assert.throws(() => run(d, "UPDATE loc_location SET zone_code = ? WHERE id = ?", kv, dd), /loc_location_zone_dang_bat/);
  const g = nhomDaXoa(d).id;
  run(d, "INSERT INTO catalog_item (code, name, unit, price_adult, in_sheet, first_seen_at, updated_at) VALUES ('DV_THU', 'Dịch vụ thử', 'khách', 1000, 1, ?, ?)", T, T);
  assert.throws(() => run(d, "INSERT INTO ctl_service_group (id, service_code, group_code, seq, valid_from_at, created_at, updated_at) VALUES ('sg1', 'DV_THU', ?, 1, ?, ?, ?)", g, T, T, T), /ctl_group_inactive/);
});

test("đặc điểm đã xoá: giá trị của nó khoá sửa và không thêm được; khôi phục thì sửa lại được, đặc điểm vẫn tắt", () => {
  const d = moi();
  const dd = dacDiem(d, 0);
  const gt = giaTri(d, dd, 0);
  const dau = danhDau(d, "dacDiem", dd);
  assert.throws(() => run(d, "UPDATE ctl_attribute_value SET active = 1 WHERE code = ?", gt), DA_XOA);
  assert.throws(() => giaTri(d, dd), DA_XOA);
  khoiPhuc(d, "dacDiem", dau);
  assert.equal(one<{ active: number }>(d, "SELECT active FROM ctl_attribute WHERE code = ?", dd).active, 0);
  assert.equal(run(d, "UPDATE ctl_attribute_value SET name = 'Tên mới' WHERE code = ?", gt).changes, 1);
});
