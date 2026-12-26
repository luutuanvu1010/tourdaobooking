// Kiểm migration *_thung_rac_van_hanh.sql (ADR-0247 Đ1, Đ3, Đ4, Đ5, Đ7; kế hoạch docs/superpowers/plans/2026-12-08-nut-xoa-xe-giay-to-dia-diem.md mục C «Gói NỀN»): DẤU «ĐÃ XOÁ»
// của xe, giấy tờ xe, giấy tờ của người, giấy tờ của tổ chức, địa điểm ở lớp CSDL. Dựng schema THẬT từ mọi migrations/*.sql (bản mẫu của khung thử), chèn / sửa THẲNG bằng SQL
// hoặc bằng ĐÚNG câu của repository (qua D1 giả của khung thử): chứng minh chặn nằm ở CSDL.
// MỖI trigger của tệp có một dòng ở bảng `CA`: một ca BỊ TỪ CHỐI (đúng lời báo của trigger đó) và một ca sinh đôi HỢP LỆ đi qua. Bài «gỡ từng trigger» chạy lại ca bị từ
// chối sau khi DROP đúng trigger đó: lời báo phải mất — tức ca thật sự thử trigger ấy, không phải một trigger khác trùng lời. Trigger là LƯỚI sau một trigger có sẵn
// (dòng gia hạn nối dòng đã xoá, sửa dòng giấy tờ đã huỷ) thì ca gỡ lớp một trước rồi mới thử lưới — ghi rõ ở từng ca.
// Lệnh Xoá / Khôi phục, 410, lọc khi đọc: việc của ba gói module. Tên, số ở đây là GIẢ.
import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import type { DatabaseSync } from "node:sqlite";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { fakeD1, openDb } from "../tests/audit/harness.mjs";
import { anDanhStatements, chanLoNeuThuaXoaStatement, docsForMerge, guiPhieuXoaStatement, quyetPhieuXoaStatement } from "./modules/parties/repository.ts";
import { loGop } from "./modules/parties/gop-lo.ts";
import { cauDoiNguoiDat } from "./modules/orders/nguoi-dat-gop-repo.ts";
import { phanGiuLai } from "./modules/parties/xoa-an-danh.ts";

const DIR = new URL("../migrations/", import.meta.url);
const MATCHES = readdirSync(DIR).filter((f) => f.endsWith("_thung_rac_van_hanh.sql"));

type Db = DatabaseSync;
// biome-ignore lint/suspicious/noExplicitAny: D1 giả của khung thử
type D1 = any;
type V = string | number | null;
const T = "2026-12-01T03:00:00.000Z";
const XOA = "2026-12-02T03:00:00.000Z";
const KP = "2026-12-03T03:00:00.000Z";
const HN = "2026-12-03";
const H = 3600e3;
const T0 = Date.UTC(2027, 0, 10, 1, 0, 0);
const DA_XOA = /da_xoa:/;
const CHUA_TAT = /chua_tat:/;
const DA_AN_DANH = /da_an_danh:/;
const THUNG_RAC = /thung_rac:/;

let n = 0;
const nid = (p: string) => `${p}-${++n}`;
const run = (db: Db, sql: string, ...a: V[]) => db.prepare(sql).run(...a);
const one = <R>(db: Db, sql: string, ...a: V[]) => db.prepare(sql).get(...a) as R;
const all = (db: Db, sql: string, ...a: V[]) => db.prepare(sql).all(...a).map((r) => ({ ...(r as object) })) as Record<string, unknown>[];
const moi = (): { d: Db; D: D1 } => {
  const d = openDb();
  return { d, D: fakeD1(d) };
};
const lo = async (D: D1, ds: unknown[]): Promise<number[]> => (await D.batch(ds)).map((r: { meta: { changes: number } }) => r.meta.changes);
const iso = (ms: number) => new Date(ms).toISOString().replace(/:\d\d\.\d{3}Z$/, ":00.000Z");

// ---- Năm loại: bảng dấu, cột khoá, view --------------------------------------------------------------------------------------------------------------------
const LOAI = {
  xe: { bang: "vc_vehicle_trash", cot: "vehicle_id", view: "v_vc_vehicle_trash", tr: "vc_vehicle_trash" },
  giayToXe: { bang: "vc_vehicle_document_trash", cot: "vehicle_document_id", view: "v_vc_vehicle_document_trash", tr: "vc_vehicle_document_trash" },
  giayToNguoi: { bang: "pty_person_document_trash", cot: "person_document_id", view: "v_pty_person_document_trash", tr: "xoa_gtn_trash" },
  giayToToChuc: { bang: "pty_organization_document_trash", cot: "organization_document_id", view: "v_pty_organization_document_trash", tr: "xoa_gtt_trash" },
  diaDiem: { bang: "loc_location_trash", cot: "location_id", view: "v_loc_location_trash", tr: "xoa_dd_trash" },
} as const;
type TenLoai = keyof typeof LOAI;

/** Chèn dòng dấu MỞ (lý do NULL — hộp «Xoá» không bắt lý do). Trả id dòng. */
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
function hoSo(db: Db, kind: "PERSON" | "ORGANIZATION" = "PERSON", ten = "Người Thử"): string {
  const id = nid("p");
  run(db, "INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES (?, ?, ?, 1, ?, ?)", id, kind, ten, T, T);
  if (kind === "PERSON") run(db, "INSERT INTO pty_person (party_id, given_name, created_at, updated_at) VALUES (?, ?, ?, ?)", id, ten, T, T);
  else run(db, "INSERT INTO pty_organization (party_id, created_at, updated_at) VALUES (?, ?, ?)", id, T, T);
  return id;
}
/** Xe; `status` mặc định đang dùng. Xe ngừng dùng mang ngày kết thúc (CHECK của 0033). */
function xe(db: Db, status: "active" | "maintenance" | "retired" = "active"): string {
  const id = nid("xe");
  const bien = `79B${String(n).padStart(5, "0")}`;
  run(db, `INSERT INTO vc_vehicle (id, plate_number, plate_key, chassis_number, chassis_key, name, model_year, passenger_capacity, owner_party_id, status, valid_from_date, valid_to_date,
     created_at, updated_at) VALUES (?, ?, ?, ?, ?, 'Xe thử', 2020, 15, ?, ?, '2026-09-01', ?, ?, ?)`, id, bien, bien, `KHUNG${n}`, `KHUNG${n}`, congTyChu(db), status, status === "retired" ? "2026-11-30" : null, T, T);
  return id;
}
/** «Ngừng dùng» — đúng hình câu của lô Xoá (đặt trạng thái và ngày kết thúc trong một câu). */
const ngungXe = (db: Db, id: string) => run(db, "UPDATE vc_vehicle SET status = 'retired', valid_to_date = ?, updated_at = ? WHERE id = ? AND status <> 'retired'", HN, XOA, id);
/** Xe đã ngừng dùng rồi vào dữ liệu đã xoá. */
function xeDaXoa(db: Db): { id: string; dau: string } {
  const id = xe(db, "retired");
  return { id, dau: danhDau(db, "xe", id) };
}
let gio = 0;
/** Chuyến PLANNED của xe (mỗi chuyến một khung giờ riêng — không vấp LC-03). */
function chuyen(db: Db, x: string): string {
  const id = nid("tr");
  const tu = T0 + ++gio * 5 * H;
  run(db, `INSERT INTO vc_trip (id, code, vehicle_id, carrier_party_id, service_date, planned_start_ms, planned_end_ms, earliest_start_ms, rest_minutes_snapshot, last_cmd_id,
     created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 30, ?, ?, ?)`, id, `CX-${id}`, x, congTyChu(db), new Date(tu + 7 * H).toISOString().slice(0, 10), tu, tu + 2 * H, tu, randomUUID(), T, T);
  return id;
}
function khungBan(db: Db, x: string): string {
  const id = nid("kb");
  const tu = T0 + ++gio * 5 * H;
  run(db, `INSERT INTO vc_unavailability (id, subject, vehicle_id, driver_party_id, start_ms, end_ms, start_at, end_at, reason_code, created_at, created_by, updated_at, updated_by)
     VALUES (?, 'VEHICLE', ?, NULL, ?, ?, ?, ?, 'BAN_XE_BAO_DUONG', ?, 's1', ?, 's1')`, id, x, tu, tu + H, iso(tu), iso(tu + H), T, T);
  return id;
}
function giayToXe(db: Db, x: string, o: { loai?: string; truoc?: string | null } = {}): string {
  const id = nid("gx");
  run(db, `INSERT INTO vc_vehicle_document (id, vehicle_id, document_type_code, document_number, issued_date, expiry_date, previous_id, created_at, updated_at)
     VALUES (?, ?, ?, ?, '2026-01-01', '2027-01-01', ?, ?, ?)`, id, x, o.loai ?? "INSPECTION", `SO-${id}`, o.truoc ?? null, T, T);
  return id;
}
const huyGiayToXe = (db: Db, id: string) => run(db, "UPDATE vc_vehicle_document SET voided_at = ?, updated_at = ? WHERE id = ?", XOA, XOA, id);
function giayToNguoi(db: Db, party: string, o: { loai?: string; truoc?: string | null } = {}): string {
  const id = nid("gn");
  const so = `0790${String(n).padStart(8, "0")}`;
  run(db, `INSERT INTO pty_person_document (id, party_id, document_type_code, document_number, number_key, issued_date, issued_place, expiry_date, previous_id, created_at, created_by,
     updated_at, updated_by) VALUES (?, ?, ?, ?, ?, '2020-01-01', 'Nơi cấp thử', '2035-01-01', ?, ?, 's-1', ?, 's-1')`, id, party, o.loai ?? "CCCD", so, so, o.truoc ?? null, T, T);
  return id;
}
const huyGiayToNguoi = (db: Db, id: string) => run(db, "UPDATE pty_person_document SET voided_at = ?, updated_at = ?, updated_by = 's-1' WHERE id = ?", XOA, XOA, id);
/** Câu mang ĐÚNG hình ẩn danh của 0108 (số → dấu, nơi cấp rỗng) — không kèm phiếu xoá nào. */
const anDanhTho = (db: Db, id: string) => run(db, `UPDATE pty_person_document SET erased_at = ?, document_number = 'XOA' || upper(replace(id, '-', '')), number_key = 'XOA' || upper(replace(id, '-', '')),
  issued_place = NULL, updated_at = ?, updated_by = 'adm' WHERE id = ?`, KP, KP, id);
function giayToToChuc(db: Db, party: string, o: { loai?: string; truoc?: string | null } = {}): string {
  const id = nid("gt");
  const so = `4200${String(n).padStart(6, "0")}`;
  run(db, `INSERT INTO pty_organization_document (id, party_id, document_type_code, document_number, number_key, issued_date, issued_place, expiry_date, previous_id, created_at, created_by,
     updated_at, updated_by) VALUES (?, ?, ?, ?, ?, '2020-01-01', 'Nơi cấp thử', NULL, ?, ?, 's-1', ?, 's-1')`, id, party, o.loai ?? "GPKD", so, so, o.truoc ?? null, T, T);
  return id;
}
const huyGiayToToChuc = (db: Db, id: string) => run(db, "UPDATE pty_organization_document SET voided_at = ?, updated_at = ?, updated_by = 's-1' WHERE id = ?", XOA, XOA, id);
function diaDiem(db: Db, active: 0 | 1 = 1): string {
  const id = nid("dd");
  run(db, "INSERT INTO loc_location (id, code, name, location_type_code, sort_order, active, created_at, updated_at) VALUES (?, ?, ?, 'OFFICE', 50, ?, ?, ?)", id, `DD_THU_${n}`, `Điểm thử ${n}`, active, T, T);
  return id;
}
const ngungDiaDiem = (db: Db, id: string) => run(db, "UPDATE loc_location SET active = 0, updated_at = ? WHERE id = ? AND active = 1", XOA, id);
function diaDiemDaXoa(db: Db): { id: string; dau: string } {
  const id = diaDiem(db, 0);
  return { id, dau: danhDau(db, "diaDiem", id) };
}
const vai = (db: Db, party: string, noi: string | null, den: string | null = null): string => {
  const id = nid("v");
  run(db, "INSERT INTO pty_party_role (id, party_id, role_type_code, location_id, valid_from_date, valid_to_date, created_at, updated_at) VALUES (?, ?, 'CUSTOMER', ?, '2026-01-01', ?, ?, ?)", id, party, noi, den, T, T);
  return id;
};
function don(db: Db): { o: string; p: string } {
  const p = hoSo(db);
  const s = nid("s");
  run(db, "INSERT INTO staff (id, full_name, phone, pin_hash, role, active, created_at, party_id) VALUES (?, '', ?, 'x', 'sales', 1, ?, ?)", s, `09${String(n).padStart(8, "0")}`, T, p);
  const o = nid("o");
  run(db, "INSERT INTO orders (id, order_code, staff_id, status, customer_name, customer_phone, created_at, updated_at) VALUES (?, ?, ?, 'draft', 'Khách Giả', '0900000009', ?, ?)", o, `TD-${o}`, s, T, T);
  return { o, p };
}
const phanCong = (db: Db, o: string, p: string, noi: string | null) =>
  run(db, `INSERT INTO dsp_assignment (id, order_id, task_kind_code, party_id, location_id, status_code, valid_from_at, created_at, created_by, updated_at, updated_by)
    VALUES (?, ?, 'HANDLE', ?, ?, 'PENDING', ?, ?, NULL, ?, NULL)`, nid("pc"), o, p, noi, T, T, T);
/** Giấy tờ (xe / người / tổ chức) đã huỷ rồi vào dữ liệu đã xoá. */
function giayToXeDaXoa(db: Db, x = xe(db)): { id: string; dau: string; xe: string } {
  const id = giayToXe(db, x);
  huyGiayToXe(db, id);
  return { id, dau: danhDau(db, "giayToXe", id), xe: x };
}
function giayToNguoiDaXoa(db: Db, p = hoSo(db)): { id: string; dau: string; p: string } {
  const id = giayToNguoi(db, p);
  huyGiayToNguoi(db, id);
  return { id, dau: danhDau(db, "giayToNguoi", id), p };
}
function giayToToChucDaXoa(db: Db, p = hoSo(db, "ORGANIZATION")): { id: string; dau: string; p: string } {
  const id = giayToToChuc(db, p);
  huyGiayToToChuc(db, id);
  return { id, dau: danhDau(db, "giayToToChuc", id), p };
}

// ---- Bảng ca: MỖI trigger một ca bị từ chối + một ca hợp lệ ----------------------------------------------------------------------------------------------------
interface Ca { loi: RegExp; dung: (d: Db) => { chan: () => unknown; duoc: () => unknown } }
/** Năm cặp trigger của dòng dấu: không xoá dòng; chỉ khôi phục một lần. `gieo` trả mã bản ghi ĐÃ ở trạng thái nghỉ. */
const caDongDau = (loai: TenLoai, gieo: (d: Db) => string): Record<string, Ca> => ({
  [`${LOAI[loai].tr}_no_delete`]: {
    loi: THUNG_RAC,
    dung: (d) => {
      const dau = danhDau(d, loai, gieo(d));
      return { chan: () => run(d, `DELETE FROM ${LOAI[loai].bang} WHERE id = ?`, dau), duoc: () => assert.equal(khoiPhuc(d, loai, dau).changes, 1) };
    },
  },
  [`${LOAI[loai].tr}_restore_once`]: {
    loi: THUNG_RAC,
    dung: (d) => {
      const dau = danhDau(d, loai, gieo(d));
      return { chan: () => run(d, `UPDATE ${LOAI[loai].bang} SET reason = 'Sửa lý do', updated_at = ? WHERE id = ?`, KP, dau), duoc: () => assert.equal(khoiPhuc(d, loai, dau).changes, 1) };
    },
  },
});
const xeNghi = (d: Db) => xe(d, "retired");
const giayToXeDaHuy = (d: Db) => { const g = giayToXe(d, xe(d)); huyGiayToXe(d, g); return g; };
const giayToNguoiDaHuy = (d: Db) => { const g = giayToNguoi(d, hoSo(d)); huyGiayToNguoi(d, g); return g; };
const giayToToChucDaHuy = (d: Db) => { const g = giayToToChuc(d, hoSo(d, "ORGANIZATION")); huyGiayToToChuc(d, g); return g; };

const CA: Record<string, Ca> = {
  // ==== Xe ====
  ...caDongDau("xe", xeNghi),
  vc_vehicle_trash_chua_tat: {
    loi: CHUA_TAT,
    dung: (d) => ({ chan: () => danhDau(d, "xe", xe(d, "active")), duoc: () => danhDau(d, "xe", xe(d, "retired")) }),
  },
  vc_vehicle_khong_sua_da_xoa: {
    loi: DA_XOA,
    dung: (d) => {
      const x = xeDaXoa(d).id;
      const nghi = xe(d, "retired");
      const sua = (id: string) => run(d, "UPDATE vc_vehicle SET name = 'Tên mới', updated_at = ? WHERE id = ?", KP, id);
      return { chan: () => sua(x), duoc: () => assert.equal(sua(nghi).changes, 1) };
    },
  },
  vc_trip_khong_ghi_xe_da_xoa: {
    loi: DA_XOA,
    // Sinh đôi: xe đã ngừng dùng mà CHƯA xoá — CSDL không có trigger nào khác chặn chuyến mới của xe ngừng dùng (lớp máy chủ lo) ⇒ đúng trigger này là thứ chặn.
    dung: (d) => ({ chan: () => chuyen(d, xeDaXoa(d).id), duoc: () => chuyen(d, xe(d, "retired")) }),
  },
  vc_trip_khong_doi_sang_xe_da_xoa: {
    loi: DA_XOA,
    dung: (d) => {
      const t = chuyen(d, xe(d));
      const xoa = xeDaXoa(d).id;
      const nghi = xe(d, "retired");
      const doi = (x: string) => run(d, "UPDATE vc_trip SET vehicle_id = ? WHERE id = ?", x, t);
      return { chan: () => doi(xoa), duoc: () => assert.equal(doi(nghi).changes, 1) };
    },
  },
  vc_unavailability_khong_ghi_xe_da_xoa: {
    loi: DA_XOA,
    dung: (d) => ({ chan: () => khungBan(d, xeDaXoa(d).id), duoc: () => khungBan(d, xe(d, "retired")) }),
  },
  vc_vehicle_document_khong_ghi_xe_da_xoa: {
    loi: DA_XOA,
    dung: (d) => ({ chan: () => giayToXe(d, xeDaXoa(d).id), duoc: () => giayToXe(d, xe(d, "retired")) }),
  },
  // ==== Giấy tờ xe ====
  ...caDongDau("giayToXe", giayToXeDaHuy),
  vc_vehicle_document_trash_chua_tat: {
    loi: CHUA_TAT,
    dung: (d) => ({ chan: () => danhDau(d, "giayToXe", giayToXe(d, xe(d))), duoc: () => danhDau(d, "giayToXe", giayToXeDaHuy(d)) }),
  },
  vc_vehicle_document_trash_xe_da_xoa: {
    loi: DA_XOA,
    dung: (d) => {
      // Giấy tờ ĐÃ HUỶ (qua được «đã nghỉ») của xe sẽ bị xoá: huỷ dòng trước, rồi mới ngừng dùng và xoá xe.
      const x = xe(d);
      const g = giayToXe(d, x);
      huyGiayToXe(d, g);
      ngungXe(d, x);
      danhDau(d, "xe", x);
      return { chan: () => danhDau(d, "giayToXe", g), duoc: () => danhDau(d, "giayToXe", giayToXeDaHuy(d)) };
    },
  },
  vc_vehicle_document_khong_sua_da_xoa: {
    loi: DA_XOA,
    // Nhánh «giấy tờ của xe đã xoá»: dòng CÒN HIỆN HÀNH (không trigger có sẵn nào chặn sửa) của xe đã xoá. Nhánh «chính dòng đã xoá» ở bài riêng bên dưới.
    dung: (d) => {
      const x = xe(d);
      const g = giayToXe(d, x);
      ngungXe(d, x);
      danhDau(d, "xe", x);
      const song = giayToXe(d, xe(d));
      const sua = (id: string) => run(d, "UPDATE vc_vehicle_document SET document_number = 'SO-SUA', updated_at = ? WHERE id = ?", KP, id);
      return { chan: () => sua(g), duoc: () => assert.equal(sua(song).changes, 1) };
    },
  },
  vc_vehicle_document_khong_noi_dong_da_xoa: {
    loi: DA_XOA,
    // LƯỚI sau vc_vehicle_document_renew_ins (0033 — dòng trước phải chưa huỷ; dòng đã xoá luôn đã huỷ): gỡ lớp một rồi thử.
    dung: (d) => {
      const g = giayToXeDaXoa(d);
      const x2 = xe(d);
      const song = giayToXe(d, x2);
      d.exec("DROP TRIGGER vc_vehicle_document_renew_ins");
      return { chan: () => giayToXe(d, g.xe, { truoc: g.id }), duoc: () => giayToXe(d, x2, { truoc: song }) };
    },
  },
  // ==== Giấy tờ của người ====
  ...caDongDau("giayToNguoi", giayToNguoiDaHuy),
  xoa_gtn_trash_chua_tat: {
    loi: CHUA_TAT,
    dung: (d) => ({ chan: () => danhDau(d, "giayToNguoi", giayToNguoi(d, hoSo(d))), duoc: () => danhDau(d, "giayToNguoi", giayToNguoiDaHuy(d)) }),
  },
  xoa_gtn_trash_da_an_danh: {
    loi: DA_AN_DANH,
    dung: (d) => {
      const g = giayToNguoiDaHuy(d);
      anDanhTho(d, g);
      return { chan: () => danhDau(d, "giayToNguoi", g), duoc: () => danhDau(d, "giayToNguoi", giayToNguoiDaHuy(d)) };
    },
  },
  xoa_gtn_trash_ho_so_da_xoa: {
    loi: DA_XOA,
    dung: (d) => {
      const p = hoSo(d);
      const g = giayToNguoi(d, p);
      huyGiayToNguoi(d, g);
      run(d, `INSERT INTO pty_party_trash (id, party_id, nguon, deleted_at, deleted_by, reason, created_at, created_by, updated_at, updated_by)
        VALUES (?, ?, 'HO_SO', ?, 'nguoi-xoa', NULL, ?, 'nguoi-xoa', ?, 'nguoi-xoa')`, nid("thr"), p, XOA, XOA, XOA);
      return { chan: () => danhDau(d, "giayToNguoi", g), duoc: () => danhDau(d, "giayToNguoi", giayToNguoiDaHuy(d)) };
    },
  },
  xoa_gtn_sua_pty_person_document: {
    loi: DA_XOA,
    // Câu mang đúng hình ẩn danh nhưng KHÔNG có phiếu xoá: trigger *_voided (0108) miễn phép ẩn danh, *_erase_shape nhận hình ⇒ chỉ còn trigger này chặn. Sinh đôi: cùng câu
    // trên dòng đã huỷ KHÔNG ở dữ liệu đã xoá.
    dung: (d) => {
      const xoa = giayToNguoiDaXoa(d).id;
      const huy = giayToNguoiDaHuy(d);
      return { chan: () => anDanhTho(d, xoa), duoc: () => assert.equal(anDanhTho(d, huy).changes, 1) };
    },
  },
  xoa_gtn_pty_person_document: {
    loi: DA_XOA,
    // LƯỚI sau pty_person_document_renew_ins (0032): gỡ lớp một rồi thử.
    dung: (d) => {
      const g = giayToNguoiDaXoa(d);
      const p2 = hoSo(d);
      const song = giayToNguoi(d, p2);
      d.exec("DROP TRIGGER pty_person_document_renew_ins");
      return { chan: () => giayToNguoi(d, g.p, { truoc: g.id }), duoc: () => giayToNguoi(d, p2, { truoc: song }) };
    },
  },
  // ==== Giấy tờ của tổ chức ====
  ...caDongDau("giayToToChuc", giayToToChucDaHuy),
  xoa_gtt_trash_chua_tat: {
    loi: CHUA_TAT,
    dung: (d) => ({ chan: () => danhDau(d, "giayToToChuc", giayToToChuc(d, hoSo(d, "ORGANIZATION"))), duoc: () => danhDau(d, "giayToToChuc", giayToToChucDaHuy(d)) }),
  },
  xoa_gtt_trash_ho_so_da_xoa: {
    loi: DA_XOA,
    dung: (d) => {
      const p = hoSo(d, "ORGANIZATION");
      const g = giayToToChuc(d, p);
      huyGiayToToChuc(d, g);
      run(d, `INSERT INTO pty_party_trash (id, party_id, nguon, deleted_at, deleted_by, reason, created_at, created_by, updated_at, updated_by)
        VALUES (?, ?, 'HO_SO', ?, 'nguoi-xoa', NULL, ?, 'nguoi-xoa', ?, 'nguoi-xoa')`, nid("thr"), p, XOA, XOA, XOA);
      return { chan: () => danhDau(d, "giayToToChuc", g), duoc: () => danhDau(d, "giayToToChuc", giayToToChucDaHuy(d)) };
    },
  },
  xoa_gtt_sua_pty_organization_document: {
    loi: DA_XOA,
    // LƯỚI sau pty_organization_document_voided (0103 — dòng đã huỷ không sửa, không miễn nào): gỡ lớp một rồi thử. Sinh đôi: cùng câu trên dòng đã huỷ KHÔNG ở dữ liệu đã xoá.
    dung: (d) => {
      const xoa = giayToToChucDaXoa(d).id;
      const huy = giayToToChucDaHuy(d);
      d.exec("DROP TRIGGER pty_organization_document_voided");
      const sua = (id: string) => run(d, "UPDATE pty_organization_document SET issued_place = 'Nơi khác', updated_at = ? WHERE id = ?", KP, id);
      return { chan: () => sua(xoa), duoc: () => assert.equal(sua(huy).changes, 1) };
    },
  },
  xoa_gtt_pty_organization_document: {
    loi: DA_XOA,
    // LƯỚI sau pty_organization_document_renew_ins (0103): gỡ lớp một rồi thử.
    dung: (d) => {
      const g = giayToToChucDaXoa(d);
      const p2 = hoSo(d, "ORGANIZATION");
      const song = giayToToChuc(d, p2);
      d.exec("DROP TRIGGER pty_organization_document_renew_ins");
      return { chan: () => giayToToChuc(d, g.p, { truoc: g.id }), duoc: () => giayToToChuc(d, p2, { truoc: song }) };
    },
  },
  // ==== Địa điểm ====
  ...caDongDau("diaDiem", (d) => diaDiem(d, 0)),
  xoa_dd_trash_chua_tat: {
    loi: CHUA_TAT,
    dung: (d) => ({ chan: () => danhDau(d, "diaDiem", diaDiem(d, 1)), duoc: () => danhDau(d, "diaDiem", diaDiem(d, 0)) }),
  },
  xoa_dd_sua_loc_location: {
    loi: DA_XOA,
    dung: (d) => {
      const xoa = diaDiemDaXoa(d).id;
      const nghi = diaDiem(d, 0);
      const dungLai = (id: string) => run(d, "UPDATE loc_location SET active = 1, updated_at = ? WHERE id = ?", KP, id);
      return { chan: () => dungLai(xoa), duoc: () => assert.equal(dungLai(nghi).changes, 1) };
    },
  },
  xoa_dd_pty_party_role: {
    loi: DA_XOA,
    dung: (d) => ({ chan: () => vai(d, hoSo(d), diaDiemDaXoa(d).id), duoc: () => vai(d, hoSo(d), diaDiem(d, 0)) }),
  },
  xoa_dd_sua_pty_party_role: {
    loi: DA_XOA,
    // Mở lại dòng vai đã kết thúc gắn địa điểm đã xoá ⇒ chặn; RÚT NGẮN (kết thúc) một dòng vai còn mở gắn địa điểm đã xoá ⇒ đi qua.
    dung: (d) => {
      const noi = diaDiem(d, 1);
      const p = hoSo(d);
      const cu = vai(d, p, noi, "2026-06-30");
      const mo = vai(d, hoSo(d), noi);
      ngungDiaDiem(d, noi);
      danhDau(d, "diaDiem", noi);
      return {
        chan: () => run(d, "UPDATE pty_party_role SET valid_to_date = NULL, updated_at = ? WHERE id = ?", KP, cu),
        duoc: () => assert.equal(run(d, "UPDATE pty_party_role SET valid_to_date = ?, updated_at = ? WHERE id = ?", HN, KP, mo).changes, 1),
      };
    },
  },
  xoa_dd_dsp_assignment: {
    loi: DA_XOA,
    dung: (d) => {
      const a = don(d);
      const b = don(d);
      return { chan: () => phanCong(d, a.o, a.p, diaDiemDaXoa(d).id), duoc: () => phanCong(d, b.o, b.p, diaDiem(d, 0)) };
    },
  },
};

const sqlTep = () => readFileSync(new URL(MATCHES[0]!, DIR), "utf8").replace(/--.*$/gm, "");
const triggerCuaTep = () => [...sqlTep().matchAll(/CREATE TRIGGER\s+(\w+)/gi)].map((m) => m[1]!);

// =========================================================================================================================================================
test("đúng MỘT tệp *_thung_rac_van_hanh.sql, số 0203; chỉ-thêm; năm bảng, năm chỉ mục một phần, năm view đúng hai cột; tên trigger đúng khuôn; không CASE trong thân trigger", () => {
  assert.deepEqual(MATCHES, ["0203_thung_rac_van_hanh.sql"]);
  const sql = sqlTep();
  assert.doesNotMatch(sql, /\bDROP\b|\bALTER\b|\bBEGIN\s+TRANSACTION\b|\bCOMMIT\b/i, "chỉ thêm; không BEGIN / COMMIT (wrangler tự gói cả tệp)");
  const { d } = moi();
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
    // Bảng dấu KHÔNG có cột trỏ hồ sơ / tài khoản (bài quét «cột trỏ» của 0198 không phải thêm dòng miễn).
    assert.deepEqual(all(d, `PRAGMA table_info(${bang})`).map((c) => String(c.name)).filter((c) => /(^|_)party_id$|(^|_)staff_id$/.test(c)), [], bang);
  }
  for (const m of sql.matchAll(/CREATE TRIGGER[\s\S]*?\bEND;/gi)) assert.doesNotMatch(m[0], /\bCASE\b/i, `trigger có CASE (bẫy bộ đọc của D1): ${m[0].slice(0, 80)}`);
  const moiTao = triggerCuaTep();
  assert.equal(moiTao.length, 34, "số trigger của tệp");
  assert.deepEqual([...moiTao].sort(), Object.keys(CA).sort(), "MỖI trigger của tệp có đúng một dòng ở bảng CA (ca bị từ chối + ca hợp lệ)");
  assert.deepEqual(moiTao.filter((t) => /^(staff_|stf_)/.test(t)), [], "tên staff_% / stf_% dành cho migration siết B5 (src/migrations-n1.test.ts)");
  assert.deepEqual(moiTao.filter((t) => !/^(vc_|xoa_gtn_|xoa_gtt_|xoa_dd_)/.test(t)), [], "tiền tố: vc_ (van-chuyen), xoa_gtn_, xoa_gtt_, xoa_dd_");
});

test("trigger trên bảng vc_* mang tên vc_ và thân chỉ nhắc bảng vc_ (không view, không bảng module khác); không trigger nào của vc_* / ord_transfer_leg đọc dấu của địa điểm (Đ7)", () => {
  const { d } = moi();
  const moiTao = new Set(triggerCuaTep());
  const trig = (d.prepare("SELECT name, tbl_name, sql FROM sqlite_master WHERE type = 'trigger'").all() as { name: string; tbl_name: string; sql: string }[]).filter((t) => moiTao.has(t.name));
  assert.equal(trig.length, 34);
  const doiTuong = (d.prepare("SELECT name FROM sqlite_master WHERE type IN ('table', 'view')").all() as { name: string }[]).map((r) => r.name);
  for (const t of trig) {
    assert.equal(t.name.startsWith("vc_"), t.tbl_name.startsWith("vc_"), `${t.name} trên ${t.tbl_name}: bảng vc_ ⇔ tên vc_`);
    if (!t.name.startsWith("vc_")) continue;
    const than = t.sql.replace(/'(?:[^']|'')*'/g, "''");
    assert.deepEqual(doiTuong.filter((o) => !o.startsWith("vc_") && o !== "v_aud_purge_ticket" /* vé «Xoá hẳn», ADR-0291 */ && new RegExp(`\\b${o}\\b`, "i").test(than)), [], `${t.name}: thân nhắc đối tượng ngoài vc_`);
  }
  const docDauDiaDiem = (d.prepare("SELECT name, tbl_name FROM sqlite_master WHERE type = 'trigger' AND sql LIKE '%loc_location_trash%'").all() as { name: string; tbl_name: string }[])
    .filter((t) => t.tbl_name.startsWith("vc_") || t.tbl_name === "ord_transfer_leg");
  assert.deepEqual(docDauDiaDiem, [], "ADR-0247 Đ7: bảng vận chuyển trỏ địa điểm và chặng đưa đón của đơn chỉ có lớp máy chủ");
  assert.deepEqual(all(d, "SELECT sql FROM sqlite_master WHERE name = 'v_loc_location_label'").map((r) => String(r.sql).includes("trash")), [false], "view nhãn địa điểm không đổi (lịch sử giữ tên)");
});

test("MỖI trigger: ca bị từ chối ném ĐÚNG lời báo của nó, ca sinh đôi hợp lệ đi qua", () => {
  for (const [ten, ca] of Object.entries(CA)) {
    const { d } = moi();
    const { chan, duoc } = ca.dung(d);
    assert.throws(chan, ca.loi, `${ten}: ca bị từ chối`);
    assert.doesNotThrow(duoc, `${ten}: ca hợp lệ`);
  }
});

test("gỡ từng trigger: ca bị từ chối của nó KHÔNG còn ném lời báo đó — mỗi ca thử đúng trigger mang tên", () => {
  for (const [ten, ca] of Object.entries(CA)) {
    const { d } = moi();
    d.exec(`DROP TRIGGER ${ten}`);
    const { chan } = ca.dung(d);
    let loi = "";
    try {
      chan();
    } catch (e) {
      loi = String(e);
    }
    assert.doesNotMatch(loi, ca.loi, `${ten}: đã gỡ mà ca vẫn ném lời báo cũ — ca đang thử một trigger khác`);
  }
});

// ---- Dòng dấu -------------------------------------------------------------------------------------------------------------------------------------------------
const chanDong = (fn: () => unknown, msg: string) => assert.throws(fn, (e: unknown) => THUNG_RAC.test(String(e)) && !DA_XOA.test(String(e)), msg);
const GIEO_NGHI: Record<TenLoai, (d: Db) => string> = { xe: xeNghi, giayToXe: giayToXeDaHuy, giayToNguoi: giayToNguoiDaHuy, giayToToChuc: giayToToChucDaHuy, diaDiem: (d) => diaDiem(d, 0) };

test("dòng dấu (năm bảng): dòng mở thứ hai ⇒ UNIQUE; xoá dòng, sửa dòng mở, khôi phục hai lần, mở lại ⇒ thung_rac (không da_xoa); lý do NULL được, chữ trắng thì không; view chỉ còn dòng mở", () => {
  const { d } = moi();
  for (const loai of Object.keys(LOAI) as TenLoai[]) {
    const { bang, cot, view, tr } = LOAI[loai];
    for (const t of [`${tr}_no_delete`, `${tr}_restore_once`]) {
      const sql = one<{ sql: string }>(d, "SELECT sql FROM sqlite_master WHERE type = 'trigger' AND name = ?", t).sql;
      assert.match(sql, new RegExp(`ON\\s+${bang}\\b`), t);
      assert.match(sql, /RAISE\(ABORT, 'thung_rac: /, `${t}: lời báo mở đầu «thung_rac: »`);
      assert.doesNotMatch(sql, /da_xoa:/, `${t}: không dùng tiền tố router dịch thành 410`);
    }
    const ma = GIEO_NGHI[loai](d);
    assert.throws(() => danhDau(d, loai, ma, "   "), /CHECK/, `${bang}: lý do chỉ có khoảng trắng`);
    const dau = danhDau(d, loai, ma);
    assert.equal(one<{ r: string | null }>(d, `SELECT reason AS r FROM ${bang} WHERE id = ?`, dau).r, null, "lý do xoá không bắt buộc");
    assert.deepEqual(all(d, `SELECT ${cot} AS ma, deleted_at FROM ${view} WHERE ${cot} = ?`, ma), [{ ma, deleted_at: XOA }]);
    assert.throws(() => danhDau(d, loai, ma, "Lý do"), new RegExp(`UNIQUE constraint failed: ${bang}\\.${cot}`), "hai người cùng xoá: người sau vấp chỉ mục");
    chanDong(() => run(d, `DELETE FROM ${bang}`), `${bang}: không xoá dòng`);
    chanDong(() => run(d, `UPDATE ${bang} SET updated_at = ? WHERE id = ?`, KP, dau), `${bang}: đẩy giờ sửa dòng mở`);
    assert.throws(() => run(d, `UPDATE ${bang} SET restored_at = ?, restored_by = 'tq', restore_reason = NULL, updated_at = ? WHERE id = ?`, KP, KP, dau), /thung_rac:|CHECK/, "khôi phục thiếu lý do");
    assert.equal(khoiPhuc(d, loai, dau).changes, 1);
    assert.equal(daXoa(d, loai, ma), false, `${view}: khôi phục ⇒ rỗng`);
    chanDong(() => run(d, `UPDATE ${bang} SET restored_at = ?, restored_by = 'khac', restore_reason = 'Lần hai', updated_at = ? WHERE id = ?`, KP, KP, dau), "khôi phục lần hai");
    chanDong(() => run(d, `UPDATE ${bang} SET restored_at = NULL, restored_by = NULL, restore_reason = NULL WHERE id = ?`, dau), "mở lại dòng đã khôi phục");
    const dau2 = danhDau(d, loai, ma, "Nhập trùng");
    assert.notEqual(dau2, dau);
    assert.equal(one<{ c: number }>(d, `SELECT count(*) AS c FROM ${bang} WHERE ${cot} = ?`, ma).c, 2, "lịch sử xoá / khôi phục giữ đủ");
  }
});

test("năm trigger khôi phục-một-lần phủ MỌI cột ngoài nhóm khôi phục (đổi kèm câu khôi phục ⇒ thung_rac); tự kiểm: cột thêm tạm ⇒ lọt", () => {
  const { d } = moi();
  d.exec("PRAGMA foreign_keys = OFF; PRAGMA ignore_check_constraints = ON");
  for (const loai of Object.keys(LOAI) as TenLoai[]) {
    const { bang } = LOAI[loai];
    const dau = danhDau(d, loai, GIEO_NGHI[loai](d));
    const lot = (): string[] => {
      const cols = (d.prepare(`PRAGMA table_info(${bang})`).all() as { name: string }[]).map((c) => c.name);
      const out: string[] = [];
      for (const c of cols.filter((x) => !["restored_at", "restored_by", "restore_reason", "updated_at", "updated_by"].includes(x))) {
        d.exec("SAVEPOINT thu");
        try {
          run(d, `UPDATE ${bang} SET restored_at = ?, restored_by = 'tq', restore_reason = 'Khôi phục thử', updated_at = ?, updated_by = 'tq',
            ${c} = CASE WHEN ${c} IS NULL THEN 'z' ELSE NULL END WHERE id = ?`, KP, KP, dau);
          out.push(c);
        } catch (e) {
          if (!THUNG_RAC.test(String(e))) out.push(`${c} (lỗi khác: ${String(e).slice(0, 80)})`);
        } finally {
          d.exec("ROLLBACK TO thu");
          d.exec("RELEASE thu");
        }
      }
      return out;
    };
    assert.deepEqual(lot(), [], `${bang}: cột lọt — thêm cột thì PHẢI tạo lại trigger restore_once liệt kê cột đó`);
    d.exec(`ALTER TABLE ${bang} ADD COLUMN cot_them_sau TEXT`);
    assert.deepEqual(lot(), ["cot_them_sau"], `${bang}: tự kiểm bộ bắt`);
  }
});

// ---- Xe -------------------------------------------------------------------------------------------------------------------------------------------------------
test("xe — xoá MỘT bước: «Ngừng dùng» rồi chèn dấu trong một lô ⇒ được; xe còn chuyến chưa kết thúc ⇒ bước ngừng dùng đổ, cả lô lui, xe vẫn đang dùng; đang dùng / bảo dưỡng ⇒ chua_tat", () => {
  const { d } = moi();
  const loXoa = (x: string) => {
    d.exec("BEGIN");
    try {
      ngungXe(d, x);
      const dau = danhDau(d, "xe", x);
      d.exec("COMMIT");
      return dau;
    } catch (e) {
      d.exec("ROLLBACK");
      throw e;
    }
  };
  const a = xe(d);
  const dau = loXoa(a);
  assert.deepEqual(all(d, "SELECT status AS s, valid_to_date AS t FROM vc_vehicle WHERE id = ?", a), [{ s: "retired", t: HN }]);
  assert.equal(daXoa(d, "xe", a), true);
  const b = xe(d);
  chuyen(d, b);
  assert.throws(() => loXoa(b), /lc02_capacity: xe còn chuyến chưa kết thúc/, "trigger vc_vehicle_trip_retire (0042) vẫn là lớp chặn của điều kiện «còn chuyến»");
  assert.equal(one<{ s: string }>(d, "SELECT status AS s FROM vc_vehicle WHERE id = ?", b).s, "active", "cả lô lui");
  assert.equal(daXoa(d, "xe", b), false);
  assert.throws(() => danhDau(d, "xe", xe(d, "maintenance")), CHUA_TAT, "xe đang bảo dưỡng chưa phải «ngừng dùng»");
  // Khôi phục KHÔNG tự bật lại: xe trở về vẫn ngừng dùng, rồi mới «Dùng lại» được.
  assert.throws(() => run(d, "UPDATE vc_vehicle SET status = 'active', valid_to_date = NULL, updated_at = ? WHERE id = ?", KP, a), DA_XOA, "dùng lại xe đang ở dữ liệu đã xoá");
  khoiPhuc(d, "xe", dau);
  assert.equal(one<{ s: string }>(d, "SELECT status AS s FROM vc_vehicle WHERE id = ?", a).s, "retired", "khôi phục không đổi dòng xe");
  assert.equal(run(d, "UPDATE vc_vehicle SET status = 'active', valid_to_date = NULL, updated_at = ? WHERE id = ?", KP, a).changes, 1, "sau khôi phục: dùng lại được");
});

test("xe đã xoá: chuyến cũ vẫn đọc được biển số (Đ5); số khung vẫn giữ chỗ; giấy tờ và khung bận có sẵn nằm yên, khôi phục xe thì về nguyên", () => {
  const { d } = moi();
  const x = xe(d);
  const t = chuyen(d, x);
  const g = giayToXe(d, x);
  const kb = khungBan(d, x);
  run(d, "UPDATE vc_trip SET status = 'CANCELLED', cancel_reason_code = 'HUY_KHAC' WHERE id = ?", t);
  const truoc = { g: all(d, "SELECT * FROM vc_vehicle_document WHERE vehicle_id = ?", x), kb: all(d, "SELECT * FROM vc_unavailability WHERE vehicle_id = ?", x) };
  ngungXe(d, x);
  const dau = danhDau(d, "xe", x);
  assert.equal(one<{ b: string }>(d, "SELECT v.plate_number AS b FROM vc_trip t JOIN vc_vehicle v ON v.id = t.vehicle_id WHERE t.id = ?", t).b.startsWith("79B"), true);
  const khung = one<{ k: string }>(d, "SELECT chassis_key AS k FROM vc_vehicle WHERE id = ?", x).k;
  assert.throws(() => run(d, `INSERT INTO vc_vehicle (id, plate_number, plate_key, chassis_number, chassis_key, name, model_year, passenger_capacity, owner_party_id, status, valid_from_date,
    created_at, updated_at) VALUES ('xe-trung', '79B99999', '79B99999', ?, ?, 'Xe khác', 2021, 15, ?, 'active', '2026-09-01', ?, ?)`, khung, khung, congTyChu(d), T, T), /UNIQUE constraint failed: vc_vehicle\.chassis_key/);
  assert.throws(() => run(d, "UPDATE vc_vehicle_document SET document_number = 'SO-SUA', updated_at = ? WHERE id = ?", KP, g), DA_XOA, "sửa sai giấy tờ của xe đã xoá");
  assert.throws(() => huyGiayToXe(d, g), DA_XOA, "huỷ dòng giấy tờ của xe đã xoá");
  assert.deepEqual({ g: all(d, "SELECT * FROM vc_vehicle_document WHERE vehicle_id = ?", x), kb: all(d, "SELECT * FROM vc_unavailability WHERE vehicle_id = ?", x) }, truoc, "giấy tờ, khung bận không đổi byte nào");
  assert.equal(run(d, "UPDATE vc_unavailability SET withdrawn_at = ?, withdrawn_by = 's1', version = 2, updated_at = ?, updated_by = 's1' WHERE id = ?", KP, KP, kb).changes, 1, "rút khung bận cũ: CSDL cho qua (lớp máy chủ 410)");
  khoiPhuc(d, "xe", dau);
  assert.equal(run(d, "UPDATE vc_vehicle_document SET document_number = 'SO-SUA', updated_at = ? WHERE id = ?", KP, g).changes, 1, "sau khôi phục xe: giấy tờ sửa được như cũ");
  assert.doesNotThrow(() => giayToXe(d, x, { loai: "TPL_INSURANCE" }), "sau khôi phục xe: thêm giấy tờ được");
  // Chuyến đổi khỏi xe đã xoá, hay sửa cột khác của chuyến cũ, không vướng trigger đổi-sang.
  const y = xeDaXoa(d).id;
  const t2 = chuyen(d, xe(d));
  assert.throws(() => run(d, "UPDATE vc_trip SET vehicle_id = ? WHERE id = ?", y, t2), DA_XOA);
  assert.equal(run(d, "UPDATE vc_trip SET updated_at = ? WHERE id = ?", KP, t2).changes, 1, "câu sửa không đổi xe đi qua");
});

// ---- Giấy tờ xe -------------------------------------------------------------------------------------------------------------------------------------------------
test("giấy tờ xe — «đã nghỉ» = đã huỷ dòng: dòng hiện hành và dòng đã có dòng gia hạn (chưa huỷ) ⇒ chua_tat; xoá một bước dòng hiện hành = huỷ rồi chèn dấu; dòng trước hiện hành trở lại", () => {
  const { d } = moi();
  const x = xe(d);
  const cu = giayToXe(d, x);
  const moiNhat = giayToXe(d, x, { truoc: cu });
  assert.throws(() => danhDau(d, "giayToXe", moiNhat), CHUA_TAT, "dòng hiện hành chưa huỷ");
  assert.throws(() => danhDau(d, "giayToXe", cu), CHUA_TAT, "dòng đã có dòng gia hạn nhưng chưa huỷ: xoá dòng gia hạn trước (lời đầu migration, mục (2))");
  assert.throws(() => huyGiayToXe(d, cu), /vehicle_document_superseded/, "dòng đã có dòng gia hạn không huỷ được (0033) — nên không tự «về nghỉ» được");
  huyGiayToXe(d, moiNhat);
  const dau = danhDau(d, "giayToXe", moiNhat);
  assert.equal(daXoa(d, "giayToXe", moiNhat), true);
  // Dòng trước thành hiện hành trở lại (nghĩa có sẵn của «huỷ dòng gia hạn») ⇒ tới lượt nó xoá được theo cùng cách: mới → cũ thì dòng nào cũng xoá được.
  huyGiayToXe(d, cu);
  danhDau(d, "giayToXe", cu);
  assert.equal(one<{ c: number }>(d, "SELECT count(*) AS c FROM v_vc_vehicle_document_trash").c, 2);
  // Khôi phục: dòng trở về như một dòng đã huỷ trong lịch sử (ADR-0247 Đ3) — không thành hiện hành.
  khoiPhuc(d, "giayToXe", dau);
  assert.equal(one<{ v: string | null }>(d, "SELECT voided_at AS v FROM vc_vehicle_document WHERE id = ?", moiNhat).v, XOA);
});

test("giấy tờ xe đã xoá — nhánh «chính dòng đã xoá» của trigger khoá: gỡ vc_vehicle_document_voided (0033) thì câu sửa dòng đã xoá vẫn ⇒ da_xoa; dòng đã huỷ KHÔNG xoá thì sửa được", () => {
  const { d } = moi();
  const xoa = giayToXeDaXoa(d).id;
  const huy = giayToXeDaHuy(d);
  const sua = (id: string) => run(d, "UPDATE vc_vehicle_document SET document_number = 'SO-SUA', updated_at = ? WHERE id = ?", KP, id);
  assert.throws(() => sua(xoa), /da_xoa:|vehicle_document_voided/, "hai lớp cùng chặn");
  d.exec("DROP TRIGGER vc_vehicle_document_voided");
  assert.throws(() => sua(xoa), DA_XOA, "lưới: chỉ còn trigger khoá của 0203");
  assert.equal(sua(huy).changes, 1, "sinh đôi (đã gỡ lớp một): dòng đã huỷ không ở dữ liệu đã xoá");
});

// ---- Giấy tờ của người ------------------------------------------------------------------------------------------------------------------------------------------
test("giấy tờ của người — «đã nghỉ» = đã huỷ dòng; dòng đã ẩn danh hoá ⇒ da_an_danh (kể cả đã huỷ); xoá một bước dòng hiện hành; khôi phục về dòng đã huỷ", () => {
  const { d } = moi();
  const p = hoSo(d);
  const cu = giayToNguoi(d, p, { loai: "HEALTH_CHECK" });
  const moiNhat = giayToNguoi(d, p, { loai: "HEALTH_CHECK", truoc: cu });
  assert.throws(() => danhDau(d, "giayToNguoi", moiNhat), CHUA_TAT);
  assert.throws(() => danhDau(d, "giayToNguoi", cu), CHUA_TAT, "dòng đã có dòng gia hạn nhưng chưa huỷ");
  huyGiayToNguoi(d, moiNhat);
  const dau = danhDau(d, "giayToNguoi", moiNhat);
  khoiPhuc(d, "giayToNguoi", dau);
  assert.equal(one<{ v: string | null }>(d, "SELECT voided_at AS v FROM pty_person_document WHERE id = ?", moiNhat).v, XOA, "khôi phục: vẫn là dòng đã huỷ");
  // Dòng hiện hành đã ẩn danh (chưa huỷ): cả hai trigger đều từ chối; dòng đã huỷ + đã ẩn danh: chỉ trigger ẩn danh.
  const q = hoSo(d);
  const song = giayToNguoi(d, q);
  anDanhTho(d, song);
  assert.throws(() => danhDau(d, "giayToNguoi", song), /chua_tat:|da_an_danh:/);
  const huy = giayToNguoiDaHuy(d);
  anDanhTho(d, huy);
  assert.throws(() => danhDau(d, "giayToNguoi", huy), DA_AN_DANH);
});

function chinhSachRiengTu(d: Db): void {
  d.prepare(`INSERT INTO pty_privacy_policy (id, version, purposes, body, valid_from_at, created_at, created_by, updated_at, updated_by)
    VALUES ('pol', 1, 'Mục đích thử', 'Toàn văn thử', ?, ?, 's-sup', ?, 's-sup')`).run(T, T, T);
}

test("MIỄN CÓ TÊN — lô thực hiện phiếu xoá dữ liệu cá nhân (ĐÚNG các câu của route) trên hồ sơ có giấy tờ ở dữ liệu đã xoá ⇒ chạy TRỌN, dòng đã xoá được ẩn danh, vẫn ở dữ liệu đã xoá; cùng câu không có phiếu ⇒ da_xoa", async () => {
  const { d, D } = moi();
  chinhSachRiengTu(d);
  const p = hoSo(d, "PERSON", "Nguyễn An");
  const xoa = giayToNguoiDaXoa(d, p).id;
  const hienHanh = giayToNguoi(d, p, { loai: "HEALTH_CHECK" });
  const soTruoc = one<{ s: string }>(d, "SELECT document_number AS s FROM pty_person_document WHERE id = ?", xoa).s;
  await lo(D, [guiPhieuXoaStatement(D, { id: "px", partyId: p, actorId: "u-gui", at: XOA })]);
  // Đúng thứ tự lô của route POST /api/parties/phieu-xoa/:pid/thuc-hien: quyết → chặn lô thua → các câu ẩn danh (an_danh_giay_to chạy trên MỌI giấy tờ của tập hồ sơ).
  const kq = await lo(D, [
    quyetPhieuXoaStatement(D, { id: "px", actorId: "adm", at: KP, giuTen: false, phanGiuLai: phanGiuLai({ giuTen: false, coTaiKhoan: false }).join(",") }),
    chanLoNeuThuaXoaStatement(D, { id: "px", actorId: "adm", at: KP }),
    ...anDanhStatements(D, { id: "px", partyId: p, actorId: "adm", at: KP, homNay: HN }),
  ]);
  assert.equal(kq[0], 1, "câu quyết thắng");
  for (const id of [xoa, hienHanh]) {
    const r = one<{ e: string | null; s: string; noi: string | null }>(d, "SELECT erased_at AS e, document_number AS s, issued_place AS noi FROM pty_person_document WHERE id = ?", id);
    assert.equal(r.e, KP, `${id}: đã ẩn danh`);
    assert.match(r.s, /^XOA/, `${id}: số đã thay bằng dấu`);
    assert.equal(r.noi, null);
  }
  assert.notEqual(one<{ s: string }>(d, "SELECT document_number AS s FROM pty_person_document WHERE id = ?", xoa).s, soTruoc);
  assert.equal(daXoa(d, "giayToNguoi", xoa), true, "dòng vẫn ở dữ liệu đã xoá");
  // Hồ sơ R KHÔNG có phiếu: cùng câu ẩn danh, cùng mốc và người của phiếu px (của hồ sơ KHÁC) ⇒ da_xoa.
  const xoaR = giayToNguoiDaXoa(d).id;
  assert.throws(() => anDanhTho(d, xoaR), DA_XOA, "ẩn danh giấy tờ đã xoá không có phiếu của đúng hồ sơ");
  assert.equal(one<{ e: string | null }>(d, "SELECT erased_at AS e FROM pty_person_document WHERE id = ?", xoaR).e, null);
  // Miễn chỉ cho phép ẩn danh: sau phiếu, sửa cột khác của dòng đã xoá vẫn bị chặn (ở đây là trigger đóng băng dòng đã ẩn danh của 0108 hoặc trigger khoá).
  assert.throws(() => run(d, "UPDATE pty_person_document SET expiry_date = '2040-01-01', updated_at = ?, updated_by = 'adm' WHERE id = ?", KP, xoa), /da_xoa:|person_document_erased/);
});

test("LÔ GỘP HỒ SƠ (ĐÚNG các câu của lô) với hồ sơ phụ có giấy tờ ở dữ liệu đã xoá ⇒ chạy trọn KHÔNG cần miễn: câu huỷ chỉ chạm dòng chưa huỷ, dòng đã xoá không đổi byte nào", async () => {
  const { d, D } = moi();
  const [a, b] = [hoSo(d, "PERSON", "An Phụ"), hoSo(d, "PERSON", "An Chính")];
  const xoa = giayToNguoiDaXoa(d, a).id;
  const hienHanh = giayToNguoi(d, a, { loai: "HEALTH_CHECK" });
  const truoc = all(d, "SELECT * FROM pty_person_document WHERE id = ?", xoa);
  // Kế hoạch giấy tờ đúng luật của keHoachGop (gop.ts): huỷ MỌI dòng chưa huỷ của hồ sơ phụ, chép dòng hiện hành sang hồ sơ chính.
  const docs = await docsForMerge(D, a);
  assert.equal(docs.length, 2, "docs_for_merge đọc đủ cả dòng đã xoá (gói Hồ sơ quyết có lọc hay không)");
  const gt = docs.map((r) => ({ id: r.id, typeCode: r.document_type_code, typeName: r.type_name, className: r.class_name, previousId: r.previous_id, voided: r.voided_at !== null, current: r.is_current === 1 }));
  const song = gt.filter((x) => !x.voided);
  assert.deepEqual(song.map((x) => x.id), [hienHanh], "dòng đã xoá luôn đã huỷ ⇒ không bao giờ vào danh sách huỷ / chép của lô gộp");
  const ke = { lienHe: { dong: [], mo: [] }, congViec: { dong: [], mo: [] }, quanHe: { dong: [], mo: [] }, giayTo: { huy: song, chep: song.filter((x) => x.current), giu: [] } };
  const l = loGop(D, { a, b, ke: ke as never, giayToDu: new Map(docs.map((r) => [r.id, r])), homNay: HN, at: KP, actorId: "adm", tepTheoGiayTo: new Map() });
  await lo(D, [...l.truocDon, cauDoiNguoiDat(D, a, b, KP), l.lat, ...l.sauNhatKy]);
  assert.equal(one<{ m: string | null }>(d, "SELECT merged_into_id AS m FROM pty_party WHERE id = ?", a).m, b, "hồ sơ phụ đã lật");
  assert.equal(one<{ v: string | null }>(d, "SELECT voided_at AS v FROM pty_person_document WHERE id = ?", hienHanh).v, KP, "dòng hiện hành của hồ sơ phụ bị lô gộp huỷ");
  assert.equal(one<{ c: number }>(d, "SELECT count(*) AS c FROM pty_person_document WHERE party_id = ? AND voided_at IS NULL", b).c, 1, "dòng hiện hành chép sang hồ sơ chính");
  assert.deepEqual(all(d, "SELECT * FROM pty_person_document WHERE id = ?", xoa), truoc, "dòng đã xoá không đổi");
  assert.equal(daXoa(d, "giayToNguoi", xoa), true);
});

// ---- Giấy tờ của tổ chức ----------------------------------------------------------------------------------------------------------------------------------------
test("giấy tờ của tổ chức — «đã nghỉ» = đã huỷ dòng; xoá một bước dòng hiện hành; khôi phục về dòng đã huỷ; hai lớp cùng chặn sửa dòng đã xoá", () => {
  const { d } = moi();
  const p = hoSo(d, "ORGANIZATION");
  const cu = giayToToChuc(d, p, { loai: "TRANSPORT" });
  const moiNhat = giayToToChuc(d, p, { loai: "TRANSPORT", truoc: cu });
  assert.throws(() => danhDau(d, "giayToToChuc", moiNhat), CHUA_TAT);
  assert.throws(() => danhDau(d, "giayToToChuc", cu), CHUA_TAT, "dòng đã có dòng gia hạn nhưng chưa huỷ");
  huyGiayToToChuc(d, moiNhat);
  const dau = danhDau(d, "giayToToChuc", moiNhat);
  assert.throws(() => run(d, "UPDATE pty_organization_document SET issued_place = 'Nơi khác', updated_at = ? WHERE id = ?", KP, moiNhat), /da_xoa:|organization_document_voided/);
  khoiPhuc(d, "giayToToChuc", dau);
  assert.equal(one<{ v: string | null }>(d, "SELECT voided_at AS v FROM pty_organization_document WHERE id = ?", moiNhat).v, XOA);
  assert.equal(daXoa(d, "giayToToChuc", moiNhat), false);
});

// ---- Địa điểm -----------------------------------------------------------------------------------------------------------------------------------------------------
test("địa điểm — xoá MỘT bước: «Ngưng dùng» rồi chèn dấu; đang dùng ⇒ chua_tat; đã xoá: mọi câu sửa ⇒ da_xoa; khôi phục vẫn ngưng dùng rồi mới dùng lại được; view nhãn vẫn có tên", () => {
  const { d } = moi();
  const noi = diaDiem(d, 1);
  assert.throws(() => danhDau(d, "diaDiem", noi), CHUA_TAT);
  ngungDiaDiem(d, noi);
  const dau = danhDau(d, "diaDiem", noi);
  for (const [cau, moTa] of [
    ["UPDATE loc_location SET active = 1, updated_at = ? WHERE id = ?", "dùng lại"],
    ["UPDATE loc_location SET name = 'Tên mới', updated_at = ? WHERE id = ?", "đổi tên"],
    ["UPDATE loc_location SET quick_pick_order = 5, updated_at = ? WHERE id = ?", "đặt «Chọn nhanh»"],
    ["UPDATE loc_location SET zone_code = NULL, updated_at = ? WHERE id = ?", "đổi khu vực"],
  ] as const) assert.throws(() => run(d, cau, KP, noi), DA_XOA, moTa);
  assert.deepEqual(all(d, "SELECT name, active FROM v_loc_location_label WHERE id = ?", noi).length, 1, "view nhãn vẫn trả dòng của địa điểm đã xoá (đơn cũ, chuyến cũ vẫn có tên)");
  khoiPhuc(d, "diaDiem", dau);
  assert.equal(one<{ a: number }>(d, "SELECT active AS a FROM loc_location WHERE id = ?", noi).a, 0, "khôi phục không tự bật lại");
  assert.equal(run(d, "UPDATE loc_location SET active = 1, updated_at = ? WHERE id = ?", KP, noi).changes, 1);
});

test("địa điểm đã xoá — vai của hồ sơ: chèn, mở lại, kéo dài, chuyển dòng sang ⇒ da_xoa; rút ngắn, vai không gắn nơi, vai gắn nơi khác ⇒ được; phân công: chèn ⇒ da_xoa; sau khôi phục ⇒ được", () => {
  const { d } = moi();
  const noi = diaDiem(d, 1);
  const khac = diaDiem(d, 1);
  const p = hoSo(d);
  const daDong = vai(d, p, noi, "2026-06-30");
  const conHan = vai(d, hoSo(d), noi, "2027-06-30");
  const noiKhac = vai(d, hoSo(d), khac);
  ngungDiaDiem(d, noi);
  const dau = danhDau(d, "diaDiem", noi);
  assert.throws(() => vai(d, hoSo(d), noi), DA_XOA, "vai mới gắn địa điểm đã xoá");
  assert.throws(() => run(d, "UPDATE pty_party_role SET valid_to_date = NULL, updated_at = ? WHERE id = ?", KP, daDong), DA_XOA, "mở lại");
  assert.throws(() => run(d, "UPDATE pty_party_role SET valid_to_date = '2028-01-01', updated_at = ? WHERE id = ?", KP, conHan), DA_XOA, "kéo dài");
  assert.throws(() => run(d, "UPDATE pty_party_role SET location_id = ?, updated_at = ? WHERE id = ?", noi, KP, noiKhac), DA_XOA, "chuyển dòng vai sang địa điểm đã xoá");
  assert.equal(run(d, "UPDATE pty_party_role SET valid_to_date = '2026-12-31', updated_at = ? WHERE id = ?", KP, conHan).changes, 1, "rút ngắn đi qua");
  assert.doesNotThrow(() => vai(d, hoSo(d), null), "vai không gắn nơi");
  assert.doesNotThrow(() => vai(d, hoSo(d), khac), "vai gắn nơi còn sống");
  const a = don(d);
  assert.throws(() => phanCong(d, a.o, a.p, noi), DA_XOA);
  assert.doesNotThrow(() => phanCong(d, a.o, a.p, null), "phân công không gắn nơi");
  khoiPhuc(d, "diaDiem", dau);
  assert.doesNotThrow(() => vai(d, hoSo(d), noi), "sau khôi phục: vai gắn nơi này lại được (địa điểm vẫn ngưng dùng — lớp máy chủ lo)");
  const b = don(d);
  assert.doesNotThrow(() => phanCong(d, b.o, b.p, noi));
});
