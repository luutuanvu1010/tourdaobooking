// Kiểm migration *_thung_rac_ho_so_tai_khoan.sql (ADR-0238 Phần 2, Task 1 — kế hoạch docs/superpowers/plans/2026-12-03-xoa-du-lieu-phan-2-ho-so-tai-khoan.md): THÙNG RÁC CỦA HỒ SƠ
// VÀ TÀI KHOẢN ở lớp CSDL. Bảng riêng `pty_party_trash` (parties) và `stf_staff_trash` (staff), view `v_pty_party_trash` (dòng mở + hồ sơ phụ đã gộp vào hồ sơ của dòng
// mở), `v_stf_staff_trash`, cột `active` của `v_pty_party_label` tính thêm Thùng rác, trigger chặn ghi vào hồ sơ / tài khoản đã xoá, và N5 của Phần 1 (ẩn ảnh bàn giao của
// đơn đã xoá). Dựng schema THẬT từ mọi migrations/*.sql (bản mẫu của khung thử), chèn / sửa THẲNG bằng SQL hoặc bằng ĐÚNG câu của repository (qua D1 giả của khung thử):
// chứng minh chặn nằm ở CSDL. Mỗi ca CHẶN có ca sinh đôi ĐƯỢC (hồ sơ / tài khoản còn sống, hoặc sau khôi phục). Lệnh Xoá / Khôi phục, 410 ở các task sau.
// Tên, số ở đây là GIẢ.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import type { DatabaseSync } from "node:sqlite";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { fakeD1, openDb } from "../tests/audit/harness.mjs";
import {
  anDanhStatements, chanLoNeuThuaXoaStatement, datChoXoaTepStatement, gopLatStatement, guiPhieuXoaStatement, lmAnDanhStatement, lmHetHanStatement, markTepR2Deleted,
  quyetPhieuXoaStatement,
} from "./modules/parties/repository.ts";
import { loGop } from "./modules/parties/gop-lo.ts";
import { cauDoiNguoiDat } from "./modules/orders/nguoi-dat-gop-repo.ts";
import { insertPermissionStatement, setPinActivateStatement, touchCredentialsStatement, updateStaffStatement, upsertThanhDuoiStatement } from "./modules/staff/repository.ts";
import {
  anDanhPhienCuaTaiKhoanStatement, endAllSessionsIfSuspendedStatement, endSessionStatement, insertPasskeyStatement, insertSessionStatement, revokeAllPasskeysIfSuspendedStatement,
} from "./modules/auth/repository.ts";
import { trustedInsertStatement, trustedRevokeAllIfSuspendedStatement } from "./modules/auth/mfa-repo.ts";
import { anAnhStatement, quyetGoStatement } from "./modules/anh-ban-giao/repository.ts";
import { DAU_TEN, phanGiuLai } from "./modules/parties/xoa-an-danh.ts";

const DIR = new URL("../migrations/", import.meta.url);
const MATCHES = readdirSync(DIR).filter((f) => f.endsWith("_thung_rac_ho_so_tai_khoan.sql"));
const SRC = fileURLToPath(new URL("./", import.meta.url));

type Db = DatabaseSync;
// biome-ignore lint/suspicious/noExplicitAny: D1 giả của khung thử
type D1 = any;
const T = "2026-12-01T03:00:00.000Z";
const XOA = "2026-12-02T03:00:00.000Z";
const KP = "2026-12-03T03:00:00.000Z";
const HN = "2026-12-03";
const DA_XOA = /da_xoa:/;
const THUNG_RAC_LOI = /thung_rac:/;

let n = 0;
const nid = (p: string) => `${p}-${++n}`;
const run = (db: Db, sql: string, ...a: (string | number | null)[]) => db.prepare(sql).run(...a);
const one = <R>(db: Db, sql: string, ...a: (string | number | null)[]) => db.prepare(sql).get(...a) as R;
const all = (db: Db, sql: string, ...a: (string | number | null)[]) => db.prepare(sql).all(...a).map((r) => ({ ...(r as object) })) as Record<string, unknown>[];
const chan = (fn: () => unknown, msg: string) => assert.throws(fn, DA_XOA, msg);
const chanLo = async (p: Promise<unknown>, msg: string) => assert.rejects(p, DA_XOA, msg);
const moi = (): { d: Db; D: D1 } => {
  const d = openDb();
  return { d, D: fakeD1(d) };
};
const lo = async (D: D1, ds: unknown[]): Promise<number[]> => (await D.batch(ds)).map((r: { meta: { changes: number } }) => r.meta.changes);

// ---- gieo -------------------------------------------------------------------------------------------------------------------------------------------------
function hoSo(db: Db, kind: "PERSON" | "ORGANIZATION" = "PERSON", ten = "Người Thử"): string {
  const id = nid("p");
  run(db, "INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES (?, ?, ?, 1, ?, ?)", id, kind, ten, T, T);
  if (kind === "PERSON") run(db, "INSERT INTO pty_person (party_id, given_name, created_at, updated_at) VALUES (?, ?, ?, ?)", id, ten, T, T);
  else run(db, "INSERT INTO pty_organization (party_id, created_at, updated_at) VALUES (?, ?, ?)", id, T, T);
  return id;
}
function taiKhoan(db: Db, party: string | null, active = 1): string {
  const id = nid("s");
  run(db, "INSERT INTO staff (id, full_name, phone, pin_hash, role, active, created_at, party_id) VALUES (?, '', ?, 'x', 'sales', ?, ?, ?)", id, `09${String(n).padStart(8, "0")}`, active, T, party);
  return id;
}
const lienHe = (db: Db, party: string, to: string | null = null): string => {
  const id = nid("lh");
  run(db, `INSERT INTO pty_contact_point (id, party_id, contact_kind_code, value, value_normalized, label, is_primary, valid_from_date, valid_to_date, created_at, updated_at)
    VALUES (?, ?, 'PHONE', ?, ?, 'Nhãn thử', 0, '2026-01-01', ?, ?, ?)`, id, party, `0912${String(n).padStart(6, "0")}`, `0912${String(n).padStart(6, "0")}`, to, T, T);
  return id;
};
const vai = (db: Db, party: string): string => {
  const id = nid("v");
  run(db, "INSERT INTO pty_party_role (id, party_id, role_type_code, location_id, valid_from_date, valid_to_date, created_at, updated_at) VALUES (?, ?, 'CUSTOMER', NULL, '2026-01-01', NULL, ?, ?)", id, party, T, T);
  return id;
};
function don(db: Db, staffId: string, booker: string | null = null): string {
  const id = nid("o");
  run(db, `INSERT INTO orders (id, order_code, staff_id, status, customer_name, customer_phone, booker_party_id, created_at, updated_at)
    VALUES (?, ?, ?, 'draft', 'Khách Giả', '0900000009', ?, ?, ?)`, id, `TD-${id}`, staffId, booker, T, T);
  return id;
}
/** Gộp THẲNG hồ sơ cá nhân `a` vào `b` (đúng khuôn trigger 0056: ngưng + đích + mốc trong một câu). */
const gopTho = (db: Db, a: string, b: string) => run(db, "UPDATE pty_party SET active = 0, merged_into_id = ?, merged_at = ?, updated_at = ? WHERE id = ?", b, T, T, a);

/** Hồ sơ vào Thùng rác (dòng mở, lý do NULL — hộp «Xoá» không bắt lý do). Trả id dòng. */
const xoaHoSo = (db: Db, party: string, nguon: "HO_SO" | "TAI_KHOAN" = "HO_SO", lyDo: string | null = null): string => {
  const id = nid("thr");
  run(db, `INSERT INTO pty_party_trash (id, party_id, nguon, deleted_at, deleted_by, reason, created_at, created_by, updated_at, updated_by)
    VALUES (?, ?, ?, ?, 'nguoi-xoa', ?, ?, 'nguoi-xoa', ?, 'nguoi-xoa')`, id, party, nguon, XOA, lyDo, XOA, XOA);
  return id;
};
const xoaTaiKhoan = (db: Db, staffId: string, lyDo: string | null = null): string => {
  const id = nid("ttk");
  run(db, `INSERT INTO stf_staff_trash (id, staff_id, deleted_at, deleted_by, reason, created_at, created_by, updated_at, updated_by)
    VALUES (?, ?, ?, 'nguoi-xoa', ?, ?, 'nguoi-xoa', ?, 'nguoi-xoa')`, id, staffId, XOA, lyDo, XOA, XOA);
  return id;
};
const khoiPhuc = (db: Db, bang: "pty_party_trash" | "stf_staff_trash", id: string) =>
  run(db, `UPDATE ${bang} SET restored_at = ?, restored_by = 'toan-quyen', restore_reason = 'Xoá nhầm, lấy lại', updated_at = ?, updated_by = 'toan-quyen'
    WHERE id = ? AND restored_at IS NULL`, KP, KP, id);
const trongThungRac = (db: Db, party: string) => one<{ n: number }>(db, "SELECT count(*) AS n FROM v_pty_party_trash WHERE party_id = ?", party).n;

// =========================================================================================================================================================
test("đúng MỘT tệp *_thung_rac_ho_so_tai_khoan.sql, số 0198; bảng, chỉ mục một phần, view, trigger đúng tên; không CASE trong thân trigger; không tên staff_/stf_", () => {
  assert.deepEqual(MATCHES, ["0198_thung_rac_ho_so_tai_khoan.sql"]);
  const { d } = moi();
  const ten = (type: string) => (d.prepare("SELECT name FROM sqlite_master WHERE type = ? ORDER BY name").all(type) as { name: string }[]).map((r) => r.name);
  for (const b of ["pty_party_trash", "stf_staff_trash"]) {
    assert.ok(ten("table").includes(b), `thiếu bảng ${b}`);
    const ix = one<{ sql: string } | undefined>(d, "SELECT sql FROM sqlite_master WHERE type = 'index' AND tbl_name = ? AND sql LIKE '%UNIQUE%'", b);
    assert.ok(ix, `${b}: thiếu chỉ mục duy nhất`);
    assert.match(ix.sql, /WHERE\s+restored_at\s+IS\s+NULL/i, `${b}: chỉ mục duy nhất phải là chỉ mục một phần trên dòng mở`);
  }
  for (const v of ["v_pty_party_trash", "v_stf_staff_trash", "v_pty_party_label"]) assert.ok(ten("view").includes(v), `thiếu view ${v}`);
  for (const t of ["xoa_hs_trash_no_delete", "xoa_hs_trash_restore_once", "xoa_tk_trash_no_delete", "xoa_tk_trash_restore_once", "xoa_tk_khong_mo_lai", "xoa_tk_sua",
    "xoa_hs_sua_staff", "xoa_hs_sua_orders", "xoa_hs_sua_dk_registration", "abg_photo_khong_an_anh_don_da_xoa"]) assert.ok(ten("trigger").includes(t), `thiếu trigger ${t}`);
  const sql = readFileSync(new URL(MATCHES[0]!, DIR), "utf8").replace(/--.*$/gm, "");
  // Bẫy bộ đọc của D1: CASE … END trong thân trigger. View nhãn giữ CASE của 0011 (không nằm trong trigger) — chỉ xét phần thân trigger.
  for (const m of sql.matchAll(/CREATE TRIGGER[\s\S]*?\bEND;/gi)) assert.doesNotMatch(m[0], /\bCASE\b/i, `trigger có CASE: ${m[0].slice(0, 80)}`);
  const moiTao = [...sql.matchAll(/CREATE TRIGGER\s+(\w+)/gi)].map((m) => m[1]!);
  assert.ok(moiTao.length >= 40, `chống bài rỗng: ${moiTao.length} trigger`);
  assert.deepEqual(moiTao.filter((t) => /^(staff_|stf_)/.test(t)), [], "tên staff_% / stf_% dành cho migration siết B5 (src/migrations-n1.test.ts)");
  assert.deepEqual(moiTao.filter((t) => !/^(xoa_hs_|xoa_tk_)/.test(t)), ["abg_photo_khong_an_anh_don_da_xoa"], "trigger của Phần 2 mang tiền tố xoa_hs_ / xoa_tk_ (N5 của Phần 1 giữ khuôn tên Phần 1)");
});

// ---- Quét lược đồ: cột trỏ hồ sơ / tài khoản ---------------------------------------------------------------------------------------------------------------
/** Cột trỏ hồ sơ: khoá ngoại tới pty_party / pty_person / pty_organization (hai bảng sau là phần mở rộng 1–1 của pty_party, khoá là party_id) và mọi cột mang tên
 *  `*party_id` hoặc `merged_into_id` (bảng kiểm kê mục 2: cột nghiệp vụ không khoá ngoại). */
const BANG_HO_SO = new Set(["pty_party", "pty_person", "pty_organization"]);
const LA_COT_HO_SO = /(^|_)party_id$|^merged_into_id$/;
/** Cột trỏ tài khoản: khoá ngoại tới staff, mọi cột tên `*staff_id`, và hai cột không mang tên đó của bản kiểm kê. */
const LA_COT_TAI_KHOAN = /(^|_)staff_id$/;
const COT_TAI_KHOAN_KHAC_TEN = ["fbk_ticket.assignee_id", "fbk_ticket.submitter_id"];
/**
 * Cột chỉ được đặt bằng câu UPDATE (khảo sát vế SET, đầu migration): trigger chặn chèn không đủ, phải có trigger chặn sửa `xoa_hs_sua_<bảng>` xét NEW.<cột>.
 * ĐIỂM YẾU (soát Task 1, nhỏ 3): danh sách TAY, và không có bản cho cột trỏ TÀI KHOẢN. Một cột trỏ hồ sơ / tài khoản MỚI chỉ được đặt bằng câu sửa mà không ai thêm tên vào đây vẫn qua
 * bài quét nhờ trigger chặn CHÈN — ví dụ có sẵn: `fbk_ticket.assignee_id` (người xử lý đổi bằng UPDATE; lớp chặn thật là cổng máy chủ `chanGhiTaiKhoanDaXoa` của hai lệnh giao phiếu và
 * điều kiện `s.active = 1` trong câu PATCH_TICKET). Đừng đọc «bài xanh» là «mọi đường đặt cột đều bị chặn».
 */
const COT_HO_SO_DAT_BANG_SUA = ["orders.booker_party_id", "orders.acting_party_id", "orders.sales_invitee_party_id", "dk_registration.match_party_id",
  "dk_registration.referrer_party_id", "dk_registration.org_match_party_id", "dk_registration.party_id", "staff.party_id"];

const LY_SO_TIEN = "sổ tiền (ADR-0165 Đ3, ADR-0164 Đ4): mọi lệnh sổ tiền vẫn chạy với hồ sơ đã xoá — hồ sơ còn số dư thì không xoá được (điều kiện Xoá, Task 2)";
const LY_VC = "bảng vc_*: trigger của van-chuyen chỉ đọc view trong VIEW_CHO_TRIGGER_VC (src/architecture.test.ts — không nới); không view nào trong đó phủ mọi hồ sơ / tài khoản ⇒ cổng máy chủ (ruling 1: Task 6 Bước 1)";
const LY_DAU_CUA_MINH = "dấu do CHÍNH người đăng nhập sinh ra; tài khoản đã xoá bị ngưng (staff.active = 0) nên không đăng nhập để sinh dòng mới — cửa đăng nhập là lớp chặn";
/** Cột trỏ hồ sơ KHÔNG có trigger chặn — mỗi mục một lý do. Mục không còn bảng.cột thật ⇒ đỏ. */
const MIEN_HO_SO: Record<string, string> = {
  "audit_log.acting_party_id": "nhật ký — mọi lệnh được phép trên hồ sơ đã xoá (Xoá, Khôi phục, sổ tiền, phiếu xoá dữ liệu cá nhân) vẫn ghi nhật ký (ADR-0164 Đ4)",
  "bil_adjustment_request.creditor_party_id": LY_SO_TIEN, "bil_adjustment_request.debtor_party_id": LY_SO_TIEN,
  "bil_agent_remittance.agent_party_id": LY_SO_TIEN,
  "bil_attribution.liable_party_id": `${LY_SO_TIEN}; phân định MỚI lên hồ sơ đã xoá vẫn bị trigger bil_attribution_ruling_check (0135) từ chối nhờ cột active của v_pty_party_label`,
  "bil_credit_guard.party_id": LY_SO_TIEN,
  "bil_credit_reminder.party_id": "tin nhắc hạn Trả sau theo đơn: Phần 1 đã chặn theo đơn đã xoá (trigger bil_credit_reminder_khong_ghi_don_da_xoa); hồ sơ còn đơn chưa xoá thì không xoá được",
  "bil_debt_line.creditor_party_id": LY_SO_TIEN, "bil_debt_line.debtor_party_id": LY_SO_TIEN,
  "bil_payment_receipt.collected_for_party_id": LY_SO_TIEN, "bil_payment_receipt.collector_party_id": LY_SO_TIEN,
  "pty_erasure_request.party_id": "phiếu xoá dữ liệu cá nhân (Hiến chương 5.24): phiếu của hồ sơ đã xoá vẫn gửi, xem, quyết, thực hiện được (kế hoạch, Trọng tâm soát 4)",
  "pty_party.merged_into_id": "hồ sơ mới không bao giờ mang sẵn dấu gộp (trigger pty_party_merge_no_insert, 0056); câu gộp là UPDATE — trigger xoa_hs_sua_pty_party chặn gộp vào hồ sơ đã xoá",
  "pty_party_trash.party_id": "chính bảng Thùng rác: dòng mở thứ hai cho cùng hồ sơ bị chỉ mục duy nhất một phần chặn; khôi phục rồi xoá lại thì thêm dòng mới",
  "vc_refuse_deadline.driver_party_id": LY_VC, "vc_rental_rate.carrier_party_id": LY_VC, "vc_transfer_request.decided_by_party_id": LY_VC,
  "vc_transfer_request.proposed_by_party_id": LY_VC, "vc_trip.carrier_party_id": LY_VC, "vc_trip_allocation.crew_party_id": LY_VC, "vc_trip_cost_line.carrier_party_id": LY_VC,
  "vc_trip_departure_check.driver_party_id": LY_VC, "vc_trip_departure_check.owner_party_id": LY_VC, "vc_trip_driver.closed_by_party_id": LY_VC,
  "vc_trip_driver.driver_party_id": LY_VC, "vc_trip_manifest.crew_party_id": LY_VC, "vc_unavailability.driver_party_id": LY_VC, "vc_vehicle.owner_party_id": LY_VC,
};
/** Cột trỏ tài khoản KHÔNG có trigger chặn — mỗi mục một lý do. */
const MIEN_TAI_KHOAN: Record<string, string> = {
  "audit_log.staff_id": "nhật ký — mọi lệnh được phép trên tài khoản đã xoá (Xoá, Khôi phục, ngưng, đóng phiên) vẫn ghi nhật ký (ADR-0164 Đ4)",
  "aut_session.ended_by": "cột dấu vết ai làm (ADR-0003: người đóng phiên) — đóng phiên là UPDATE, được phép trên tài khoản đã xoá",
  "catalog_override.updated_by": "cột dấu vết ai làm (ADR-0003) — không phải dòng trỏ tới tài khoản như một đối tượng",
  "company_profile.updated_by": "cột dấu vết ai làm (ADR-0003) — không phải dòng trỏ tới tài khoản như một đối tượng",
  "dk_registration.staff_id": "tài khoản sinh TRONG CÙNG lô duyệt phiếu (registration_approve) — tài khoản vừa sinh không thể đang ở Thùng rác",
  "fbk_ticket_read.staff_id": LY_DAU_CUA_MINH, "lg_lan_gui.staff_id": LY_DAU_CUA_MINH, "ntf_ack.staff_id": LY_DAU_CUA_MINH, "ntf_read_mark.staff_id": LY_DAU_CUA_MINH,
  "tl_hoi_dap.staff_id": LY_DAU_CUA_MINH, "tl_luot_hoi.staff_id": LY_DAU_CUA_MINH,
  "pty_org_invite.used_by_staff_id": `parties không có cạnh tới staff (ALLOWED_EDGES) nên trigger không đọc được v_stf_staff_trash; ${LY_DAU_CUA_MINH}`,
  "pty_org_transfer_request.requested_by_staff_id": `parties không có cạnh tới staff (ALLOWED_EDGES); cột dấu vết người gửi yêu cầu; ${LY_DAU_CUA_MINH}`,
  "stf_staff_trash.staff_id": "chính bảng Thùng rác: dòng mở thứ hai cho cùng tài khoản bị chỉ mục duy nhất một phần chặn",
  "vc_transfer_request.proposed_by_staff_id": LY_VC,
};

// Loại bảng nội bộ `_cf_*` của D1 (vd `_cf_KV`) — `_` trong LIKE là ký tự đại diện nên phải ESCAPE (soát Task 1, nhỏ 2: dạng cũ `'%cf_%'` loại lặng lẽ MỌI bảng có chữ «cf»).
const tatCaBang = (d: Db) => (d.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '\\_cf\\_%' ESCAPE '\\' ORDER BY name").all() as { name: string }[]).map((r) => r.name);
function cotTro(d: Db): { hoSo: string[]; taiKhoan: string[] } {
  const hs = new Set<string>();
  const tk = new Set<string>(COT_TAI_KHOAN_KHAC_TEN);
  for (const b of tatCaBang(d)) {
    for (const f of d.prepare(`PRAGMA foreign_key_list("${b}")`).all() as { table: string; from: string }[]) {
      if (BANG_HO_SO.has(f.table) && !(BANG_HO_SO.has(b) && f.from === "party_id")) hs.add(`${b}.${f.from}`);
      if (f.table === "staff") tk.add(`${b}.${f.from}`);
    }
    for (const c of d.prepare(`PRAGMA table_info("${b}")`).all() as { name: string }[]) {
      if (LA_COT_HO_SO.test(c.name) && !(BANG_HO_SO.has(b) && c.name === "party_id")) hs.add(`${b}.${c.name}`);
      if (LA_COT_TAI_KHOAN.test(c.name)) tk.add(`${b}.${c.name}`);
    }
  }
  // pty_person / pty_organization: khoá party_id chính là hồ sơ — dòng mở rộng của hồ sơ đã xoá vẫn phải bị chặn chèn.
  hs.add("pty_person.party_id");
  hs.add("pty_organization.party_id");
  return { hoSo: [...hs].sort(), taiKhoan: [...tk].sort() };
}
const triggerMap = (d: Db) => new Map((d.prepare("SELECT name, tbl_name, sql FROM sqlite_master WHERE type = 'trigger'").all() as { name: string; tbl_name: string; sql: string }[]).map((t) => [t.name, t]));
const thanTrigger = (sql: string) => sql.replace(/'[^']*'/g, "''");

test("quét lược đồ: mọi cột trỏ hồ sơ / tài khoản có trigger chặn chèn (cột chỉ đặt bằng UPDATE: thêm trigger chặn sửa) hoặc dòng miễn có lý do; miễn thừa ⇒ đỏ", () => {
  const { d } = moi();
  const { hoSo: hs, taiKhoan: tk } = cotTro(d);
  assert.ok(hs.length >= 60, `chống bài rỗng: ${hs.length} cột trỏ hồ sơ`);
  assert.ok(tk.length >= 25, `chống bài rỗng: ${tk.length} cột trỏ tài khoản`);
  const trig = triggerMap(d);
  const thieu: string[] = [];
  // `xet` là phép canh LƯỢC ĐỒ, không phải phép chứng minh: chỉ đòi thân trigger CÓ `NEW.<cột>` và CÓ tên view, KHÔNG đòi hai thứ gắn với nhau (soát Task 1, nhỏ 8 — vd
  // `NEW.col IS NOT NULL AND EXISTS (… v_pty_party_trash …)` vẫn qua). Phần «chặn đúng giá trị» do các bài hành vi bên dưới (chèn / sửa trỏ hồ sơ đã xoá ⇒ da_xoa) canh.
  const xet = (k: string, ten: string, kieu: "INSERT" | "UPDATE", view: string) => {
    const [b, c] = k.split(".") as [string, string];
    const t = trig.get(ten);
    if (!t) return thieu.push(`${k}: thiếu trigger ${ten}`);
    if (!new RegExp(`BEFORE\\s+${kieu}\\b[\\s\\S]*?\\bON\\s+${b}\\b`, "i").test(t.sql)) thieu.push(`${k}: ${ten} phải là BEFORE ${kieu} … ON ${b}`);
    const than = thanTrigger(t.sql);
    if (!new RegExp(`\\bNEW\\.${c}\\b`).test(than)) thieu.push(`${k}: ${ten} không xét NEW.${c}`);
    if (!new RegExp(`\\b${view}\\b`).test(than)) thieu.push(`${k}: ${ten} phải đọc ${view}`);
    if (!/RAISE\s*\(\s*ABORT\s*,\s*'da_xoa: /.test(t.sql)) thieu.push(`${k}: ${ten} — lời báo phải mở đầu 'da_xoa: '`);
    return 0;
  };
  for (const k of hs) {
    if (k in MIEN_HO_SO) continue;
    const b = k.split(".")[0]!;
    xet(k, `xoa_hs_${b}`, "INSERT", "v_pty_party_trash");
    if (COT_HO_SO_DAT_BANG_SUA.includes(k)) xet(k, `xoa_hs_sua_${b}`, "UPDATE", "v_pty_party_trash");
  }
  for (const k of tk) if (!(k in MIEN_TAI_KHOAN)) xet(k, `xoa_tk_${k.split(".")[0]!}`, "INSERT", "v_stf_staff_trash");
  assert.deepEqual(thieu, [], "cột trỏ hồ sơ / tài khoản phải có trigger xoa_hs_<bảng> / xoa_tk_<bảng> (ADR-0164 Đ4) hoặc vào MIEN_HO_SO / MIEN_TAI_KHOAN kèm lý do");
  assert.deepEqual(Object.keys(MIEN_HO_SO).filter((k) => !hs.includes(k)), [], "MIEN_HO_SO thừa — mục miễn không còn bảng.cột thật");
  assert.deepEqual(Object.keys(MIEN_TAI_KHOAN).filter((k) => !tk.includes(k)), [], "MIEN_TAI_KHOAN thừa");
  assert.deepEqual(COT_HO_SO_DAT_BANG_SUA.filter((k) => !hs.includes(k) || k in MIEN_HO_SO), [], "COT_HO_SO_DAT_BANG_SUA thừa hoặc trùng miễn");
  for (const [k, ly] of Object.entries({ ...MIEN_HO_SO, ...MIEN_TAI_KHOAN })) assert.ok(ly.trim().length >= 30, `${k}: lý do miễn quá ngắn`);
});

// ---- Quét lược đồ: chặn SỬA bảng pty_* mang nội dung hồ sơ ---------------------------------------------------------------------------------------------------
/** Bảng pty_* mang nội dung hồ sơ: trigger `xoa_hs_sua_<bảng>` BEFORE UPDATE (mọi cột), xét cả dòng cũ (OLD) lẫn dòng mới (NEW — không dời dòng sang hồ sơ đã xoá). */
const CHAN_SUA_HO_SO = ["pty_party", "pty_person", "pty_organization", "pty_contact_point", "pty_party_role", "pty_party_relationship", "pty_person_document",
  "pty_organization_document", "pty_attachment", "pty_bank_account", "pty_self_submission"] as const;
/** Bảng có miễn (a) — lô thực hiện phiếu xoá dữ liệu cá nhân THẬT SỰ sửa các bảng này (anDanhStatements, khảo sát đầu migration). Bảng khác không được mang miễn. */
const MIEN_A = ["pty_party", "pty_person", "pty_contact_point", "pty_person_document", "pty_self_submission", "pty_attachment"];
const LY_CHI_THEM = "bảng chỉ-thêm: trigger <bảng>_no_update đã chặn mọi câu sửa (đổi = dòng mới), nên chặn CHÈN (xoa_hs_<bảng>) là đủ";
const KHONG_CHAN_SUA_HO_SO: Record<string, string> = {
  pty_consent: LY_CHI_THEM, pty_verification: LY_CHI_THEM, pty_org_member_mode: LY_CHI_THEM,
  pty_post_review_mark: LY_CHI_THEM, // ADR-0257 Đ5.1 (migration 0228): dấu chờ hậu kiểm, chỉ-thêm (pty_post_review_mark_no_update)
  pty_org_invite:
    "Cron dọn phiếu đăng ký chạy lm_het_han, lm_an_danh trên MỌI lời mời trong một câu: trigger sửa ở đây làm đổ cả lượt Cron vì một tổ chức đã xoá (bài học A1 Phần 1); lời mời MỚI đã chặn ở xoa_hs_pty_org_invite, dùng lời mời thì vấp chèn quan hệ",
  pty_org_transfer_request:
    "yêu cầu đổi người quản lý là việc của tổ chức: câu đóng (tc_dong_yeu_cau) chạy trong lô đổi quản lý của tổ chức CÒN SỐNG — chặn theo người được đề cử đã xoá làm đổ lô đó; yêu cầu MỚI đã chặn ở chèn",
  pty_erasure_request: "phiếu xoá dữ liệu cá nhân (Hiến chương 5.24): quyết, chặn lô thua, rút, từ chối, đánh dấu bản ngoài phải chạy với hồ sơ đã xoá (Trọng tâm soát 4)",
  pty_party_trash: "chính bảng Thùng rác: hai trigger riêng xoa_hs_trash_no_delete, xoa_hs_trash_restore_once (không xoá dòng, khôi phục đúng một lần)",
};

test("quét lược đồ: mỗi bảng pty_* có cột trỏ hồ sơ ở ĐÚNG MỘT nhóm — chặn sửa (OLD lẫn NEW, view Thùng rác) hoặc «không chặn sửa» có lý do; miễn (a) chỉ ở bảng lô xoá dữ liệu cá nhân chạm", () => {
  const { d } = moi();
  const { hoSo: hs } = cotTro(d);
  const bangPty = [...new Set(hs.map((k) => k.split(".")[0]!).filter((b) => b.startsWith("pty_")))].sort();
  assert.ok(bangPty.length >= 17, `chống bài rỗng: ${bangPty.length} bảng pty_*`);
  const trig = triggerMap(d);
  const loi: string[] = [];
  for (const b of bangPty) {
    const chanSua = (CHAN_SUA_HO_SO as readonly string[]).includes(b);
    if (chanSua === b in KHONG_CHAN_SUA_HO_SO) loi.push(`${b}: phải ở ĐÚNG MỘT nhóm (CHAN_SUA_HO_SO / KHONG_CHAN_SUA_HO_SO)`);
    const t = trig.get(`xoa_hs_sua_${b}`);
    if (!chanSua) {
      if (t) loi.push(`${b}: nhóm «không chặn sửa» mà có trigger ${t.name}`);
      continue;
    }
    if (!t) {
      loi.push(`${b}: thiếu trigger xoa_hs_sua_${b}`);
      continue;
    }
    if (!new RegExp(`BEFORE\\s+UPDATE\\s+ON\\s+${b}\\b`, "i").test(t.sql)) loi.push(`${b}: trigger phải là BEFORE UPDATE ON ${b} (mọi cột — không UPDATE OF)`);
    const than = thanTrigger(t.sql);
    const cot = b === "pty_party" ? [["OLD", "id"], ["NEW", "merged_into_id"]] : hs.filter((k) => k.startsWith(`${b}.`)).flatMap((k) => [["OLD", k.split(".")[1]!], ["NEW", k.split(".")[1]!]]);
    for (const [ben, c] of cot) if (!new RegExp(`\\b${ben}\\.${c}\\b`).test(than)) loi.push(`${b}: thân trigger không xét ${ben}.${c}`);
    if (!/\bv_pty_party_trash\b/.test(than)) loi.push(`${b}: thân trigger phải đọc v_pty_party_trash`);
    if (!/RAISE\s*\(\s*ABORT\s*,\s*'da_xoa: /.test(t.sql)) loi.push(`${b}: lời báo phải mở đầu 'da_xoa: '`);
    if (/\bpty_erasure_request\b/.test(than) !== MIEN_A.includes(b)) loi.push(`${b}: miễn (a) (lô thực hiện phiếu xoá) chỉ được có ở ${MIEN_A.join(", ")}`);
  }
  assert.deepEqual(loi, []);
  assert.deepEqual([...CHAN_SUA_HO_SO, ...Object.keys(KHONG_CHAN_SUA_HO_SO)].filter((b) => !bangPty.includes(b)), [], "danh sách thừa bảng");
  for (const [b, ly] of Object.entries(KHONG_CHAN_SUA_HO_SO)) assert.ok(ly.trim().length >= 40, `${b}: lý do quá ngắn`);
  // Miễn (b) và (c): chỉ chèn pty_verification (xác minh lại của lô phiếu) và chỉ sửa pty_attachment (dọn kho tệp).
  assert.match(thanTrigger(trig.get("xoa_hs_pty_verification")!.sql), /\bpty_erasure_request\b/, "miễn (b) ở xoa_hs_pty_verification");
  for (const [ten, t] of trig) if (/^xoa_hs_/.test(ten) && ten !== "xoa_hs_pty_verification" && !MIEN_A.some((b) => ten === `xoa_hs_sua_${b}`)) {
    assert.doesNotMatch(thanTrigger(t.sql), /\bpty_erasure_request\b/, `${ten}: không được mang miễn phiếu xoá`);
  }
});

/**
 * Khảo sát (Bước 3): mọi câu UPDATE trên bảng pty_* mang cột trỏ hồ sơ và trên staff trong mã máy chủ (đếm sau khi bỏ chú thích). Câu mới ⇒ đỏ ⇒ rà lại «câu này có chạy trên
 * hồ sơ / tài khoản đã xoá không, có chạy theo lô nhiều hồ sơ / theo giờ không» rồi ghi vào đầu migration (khuôn CAU_SUA_BANG_CON của Phần 1).
 */
const CAU_SUA_HO_SO_TAI_KHOAN: Record<string, Record<string, number>> = {
  "modules/parties/repository.ts": {
    pty_contact_point: 4, pty_party_role: 3, pty_party_relationship: 6, pty_person: 5, pty_organization: 2, pty_party: 5, pty_person_document: 4, pty_bank_account: 1,
    pty_attachment: 5, pty_self_submission: 6, pty_erasure_request: 5, pty_org_transfer_request: 1, pty_org_invite: 7,
  },
  // ADR-0259 (Task 3, rà 2026-12-10): + 2 câu `staff.login_email`. `set_login_email`: một dòng, chính tài khoản đang đăng nhập (tài khoản đã xoá không đăng nhập được — phiên đóng
  // cùng lô Xoá), sau khi mã đã tiêu; không lô nhiều tài khoản, không theo giờ. `clear_login_email`: chỉ trong hai lô xoá (Thực hiện phiếu xoá, Xoá tài khoản — Đ6 câu 1 = a), CỐ Ý
  // chạy trên tài khoản đang bị xoá; trigger xoa_tk_sua chỉ chặn đổi phone / party_id nên không vướng; một tài khoản mỗi lô, không theo giờ.
  // Rà soát 14/12/2026 (email đăng nhập lúc kích hoạt): + 1 câu `set_login_email_activate`. Một dòng, chính tài khoản của phiếu đang kích hoạt (`active = 0`), sau khi mã email mới đã
  // tiêu; cùng lô với câu đặt PIN + bật — tài khoản ở Thùng rác thì trigger xoa_tk_khong_mo_lai làm hỏng CẢ lô nên câu này không để lại gì; không lô nhiều tài khoản, không theo giờ.
  "modules/staff/repository.ts": { staff: 11 },
  // ADR-0247 (gói Hồ sơ, 2026-12-08): «huỷ dòng» giấy tờ của tổ chức trong lô Xoá giấy tờ — một dòng, khoá lạc quan; hồ sơ đã xoá ⇒ route 410 trước (cổng chanGhiHoSoDaXoa), trigger
  // xoa_hs_sua_pty_organization_document (0198) là lớp hai; không lô nhiều hồ sơ, không theo giờ.
  "modules/parties/giay-to-thung-rac-repo.ts": { pty_organization_document: 1 },
};
const boChuThichMa = (s: string): string => s.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " ")).replace(/(^|[\s;,(){}])\/\/.*$/gm, "$1");
const maMayChu = (): string[] => {
  const ds = (thuMuc: string): string[] => readdirSync(thuMuc).flatMap((f) => {
    const p = join(thuMuc, f);
    return statSync(p).isDirectory() ? ds(p) : p.endsWith(".ts") && !p.endsWith(".test.ts") ? [p] : [];
  });
  return ds(SRC);
};
test("khảo sát câu sửa hồ sơ / tài khoản: đúng danh sách CAU_SUA_HO_SO_TAI_KHOAN — câu mới phải được rà «chạy trên bản ghi đã xoá? theo lô / theo giờ?» trước khi thêm", () => {
  const { d } = moi();
  const bang = [...new Set(cotTro(d).hoSo.map((k) => k.split(".")[0]!).filter((b) => b.startsWith("pty_") && b !== "pty_party_trash")), "pty_party", "staff"];
  const re = new RegExp(`\\bUPDATE\\s+(?:OR\\s+\\w+\\s+)?(${bang.join("|")})\\b`, "gi");
  const thay: Record<string, Record<string, number>> = {};
  for (const f of maMayChu().filter((x) => !x.endsWith("/xoa-han-loai-repo.ts"))) { // ADR-0291: chính lệnh xoá hẳn, máy sinh, chỉ chạy khi có vé; bài riêng canh
    for (const m of boChuThichMa(readFileSync(f, "utf8")).matchAll(re)) {
      const k = f.slice(SRC.length);
      (thay[k] ??= {})[m[1]!] = (thay[k]?.[m[1]!] ?? 0) + 1;
    }
  }
  assert.deepEqual(thay, CAU_SUA_HO_SO_TAI_KHOAN);
  assert.deepEqual(maMayChu().filter((f) => /\bUPDATE\s+(?:OR\s+\w+\s+)?\$\{/i.test(boChuThichMa(readFileSync(f, "utf8")))).map((f) => f.slice(SRC.length)), [],
    "không câu sửa nào dựng tên bảng động — bộ đếm trên không thấy được");
});

// ---- Tập hồ sơ: chuỗi gộp, view ------------------------------------------------------------------------------------------------------------------------------
test("chuỗi gộp nhiều tầng bị CSDL chặn (pty_party_merge_target, 0056) — v_pty_party_trash đi một bước là đủ; ai nới trigger 0056 thì bài này đỏ", () => {
  const { d } = moi();
  const [a, b, c, e] = [hoSo(d), hoSo(d), hoSo(d), hoSo(d)];
  gopTho(d, a, b);
  assert.throws(() => gopTho(d, b, c), /party_merge_target/, "B đang là đích của A — không gộp tiếp được");
  assert.throws(() => gopTho(d, e, a), /party_merge_target/, "A đã gộp — không làm đích được");
  assert.equal(one<{ n: number }>(d, "SELECT count(*) AS n FROM pty_party a JOIN pty_party b ON b.id = a.merged_into_id WHERE b.merged_into_id IS NOT NULL").n, 0);
});

test("v_pty_party_trash = dòng mở + hồ sơ phụ đã gộp vào hồ sơ của dòng mở; v_stf_staff_trash = dòng mở; khôi phục ⇒ rỗng", () => {
  const { d } = moi();
  const [chinh, phu, khac] = [hoSo(d), hoSo(d), hoSo(d)];
  gopTho(d, phu, chinh);
  const tr = xoaHoSo(d, chinh);
  assert.deepEqual(all(d, "SELECT party_id, deleted_at FROM v_pty_party_trash ORDER BY party_id"), [{ party_id: chinh, deleted_at: XOA }, { party_id: phu, deleted_at: XOA }].sort((x, y) => x.party_id.localeCompare(y.party_id)));
  assert.equal(trongThungRac(d, khac), 0);
  assert.deepEqual(all(d, "PRAGMA table_info(v_pty_party_trash)").map((c) => c.name), ["party_id", "deleted_at"]);
  assert.deepEqual(all(d, "PRAGMA table_info(v_stf_staff_trash)").map((c) => c.name), ["staff_id", "deleted_at"]);
  const s = taiKhoan(d, null);
  const tt = xoaTaiKhoan(d, s);
  assert.deepEqual(all(d, "SELECT staff_id, deleted_at FROM v_stf_staff_trash"), [{ staff_id: s, deleted_at: XOA }]);
  assert.equal(khoiPhuc(d, "pty_party_trash", tr).changes, 1);
  assert.equal(khoiPhuc(d, "stf_staff_trash", tt).changes, 1);
  assert.deepEqual(all(d, "SELECT * FROM v_pty_party_trash"), []);
  assert.deepEqual(all(d, "SELECT * FROM v_stf_staff_trash"), []);
});

test("v_pty_party_label: hồ sơ ở Thùng rác vẫn có dòng, active = 0, tên nguyên; pty_party không đổi byte nào; đúng năm cột cũ đúng thứ tự; khôi phục ⇒ active = 1", () => {
  const { d } = moi();
  assert.deepEqual(all(d, "PRAGMA table_info(v_pty_party_label)").map((c) => c.name), ["id", "display_name", "party_kind", "active", "sort_key"]);
  const x = hoSo(d, "PERSON", "Lan Anh");
  const song = hoSo(d, "PERSON", "Bình");
  const truoc = all(d, "SELECT * FROM pty_party ORDER BY id");
  const nhan = (id: string) => one<Record<string, unknown>>(d, "SELECT id, display_name, party_kind, active, sort_key FROM v_pty_party_label WHERE id = ?", id);
  const nhanTruoc = nhan(x);
  const tr = xoaHoSo(d, x);
  assert.deepEqual({ ...nhan(x) }, { ...nhanTruoc, active: 0 }, "vẫn có dòng, chỉ active đổi");
  assert.equal(nhan(song).active, 1);
  assert.deepEqual(all(d, "SELECT * FROM pty_party ORDER BY id"), truoc, "xoá không sửa dòng hồ sơ nào (tiêu chí 7)");
  khoiPhuc(d, "pty_party_trash", tr);
  assert.deepEqual({ ...nhan(x) }, { ...nhanTruoc });
});

// ---- Chặn ghi vào hồ sơ đã xoá -----------------------------------------------------------------------------------------------------------------------------
test("hồ sơ ở Thùng rác: sửa pty_party, thêm liên hệ, thêm vai, đặt làm người đặt đơn (chèn và sửa) ⇒ da_xoa; chèn bil_debt_line ⇒ được; hồ sơ sống / sau khôi phục ⇒ được", () => {
  const { d } = moi();
  const s = taiKhoan(d, hoSo(d));
  const ct = one<{ party_id: string }>(d, "SELECT party_id FROM v_pty_owner_company").party_id;
  const song = hoSo(d);
  const x = hoSo(d);
  const donSong = don(d, s);
  const tr = xoaHoSo(d, x);
  const sua = (p: string) => run(d, "UPDATE pty_party SET display_name = 'Tên mới', updated_at = ? WHERE id = ?", KP, p);
  const datNguoiDat = (o: string, p: string) => run(d, "UPDATE orders SET booker_party_id = ?, updated_at = ? WHERE id = ?", p, KP, o);
  for (const p of [song]) {
    assert.equal(sua(p).changes, 1);
    lienHe(d, p);
    vai(d, p);
    don(d, s, p);
  }
  chan(() => sua(x), "sửa hồ sơ đã xoá");
  chan(() => lienHe(d, x), "thêm liên hệ");
  chan(() => vai(d, x), "thêm vai");
  chan(() => don(d, s, x), "đơn mới đặt tên hồ sơ đã xoá");
  chan(() => datNguoiDat(donSong, x), "đổi người đặt sang hồ sơ đã xoá");
  assert.equal(datNguoiDat(donSong, song).changes, 1);
  // Sổ tiền (ADR-0165 Đ3): dòng nợ mới có bên là hồ sơ đã xoá vẫn ghi được.
  run(d, "INSERT INTO bil_posting (id, kind_code, order_id, occurred_date, created_at, updated_at) VALUES ('ps1', 'RECEIPT', ?, '2026-12-02', ?, ?)", donSong, KP, KP);
  run(d, `INSERT INTO bil_debt_line (id, posting_id, debtor_party_id, creditor_party_id, amount, kind_code, order_id, created_at, updated_at)
    VALUES ('dl1', 'ps1', ?, ?, 300000, 'HELD', ?, ?, ?)`, x, ct, donSong, KP, KP);
  khoiPhuc(d, "pty_party_trash", tr);
  assert.equal(sua(x).changes, 1);
  lienHe(d, x);
  vai(d, x);
  assert.equal(datNguoiDat(donSong, x).changes, 1);
  // Soát Task 1 (nhỏ 7): «khôi phục rồi MỌI lệnh trên lại được» — kể cả đơn MỚI đặt tên hồ sơ (câu chèn, không chỉ câu sửa).
  const donMoi = don(d, s, x);
  assert.equal(one<{ b: string }>(d, "SELECT booker_party_id AS b FROM orders WHERE id = ?", donMoi).b, x, "đơn mới đặt tên hồ sơ vừa khôi phục");
});

test("hồ sơ PHỤ đã gộp vào hồ sơ ở Thùng rác: thêm liên hệ, sửa liên hệ ⇒ da_xoa; hồ sơ phụ của hồ sơ chính còn sống ⇒ được (sinh đôi)", () => {
  const { d } = moi();
  const [chinhSong, phuSong, chinhXoa, phuXoa] = [hoSo(d), hoSo(d), hoSo(d), hoSo(d)];
  const lhSong = lienHe(d, phuSong, "2026-11-30");
  const lhXoa = lienHe(d, phuXoa, "2026-11-30");
  gopTho(d, phuSong, chinhSong);
  gopTho(d, phuXoa, chinhXoa);
  xoaHoSo(d, chinhXoa);
  assert.equal(trongThungRac(d, phuXoa), 1);
  const suaLh = (id: string) => run(d, "UPDATE pty_contact_point SET label = 'Nhãn mới', updated_at = ? WHERE id = ?", KP, id);
  lienHe(d, phuSong, "2026-11-30");
  assert.equal(suaLh(lhSong).changes, 1);
  chan(() => lienHe(d, phuXoa, "2026-11-30"), "thêm liên hệ cho hồ sơ phụ của hồ sơ đã xoá");
  chan(() => suaLh(lhXoa), "sửa liên hệ của hồ sơ phụ của hồ sơ đã xoá");
});

// ---- Ba hình miễn của trigger chặn sửa pty_* ----------------------------------------------------------------------------------------------------------------
function tep(db: Db, party: string, x: { stored?: boolean; created?: string } = {}): string {
  const id = nid("tep");
  db.prepare(`INSERT INTO pty_attachment (id, party_id, storage_key, content_kind, byte_size, content_hash, stored_at, created_at, created_by, updated_at, updated_by)
    VALUES (?, ?, ?, 'jpg', 1000, ?, ?, ?, 's-1', ?, 's-1')`).run(id, party, `pty/${(++n).toString(16).padStart(32, "0")}`, "a".repeat(64), x.stored === false ? null : T, x.created ?? T, x.created ?? T);
  return id;
}
/** Hồ sơ cá nhân P có tài khoản S (đã đăng nhập, còn phiên mang IP), hồ sơ phụ Q đã gộp vào P, liên hệ, giấy tờ, phiếu tự khai chờ, xác minh NGAY_SINH, một tệp. */
function hoSoDayDu(d: Db): { p: string; q: string; s: string; tep: string } {
  const p = hoSo(d, "PERSON", "Nguyễn An");
  const q = hoSo(d, "PERSON", "An Nguyễn");
  lienHe(d, q, "2026-11-30");
  gopTho(d, q, p);
  lienHe(d, p);
  d.prepare("INSERT INTO pty_consent (id, party_id, policy_id, decision, created_at, created_by, updated_at, updated_by) VALUES (?, ?, 'pol', 'DONG_Y', ?, 'u1', ?, 'u1')").run(nid("dy"), p, T, T);
  d.prepare(`INSERT INTO pty_person_document (id, party_id, document_type_code, document_number, number_key, issued_date, issued_place, expiry_date, created_at, created_by, updated_at, updated_by)
    VALUES (?, ?, 'CCCD', '079000000111', '079000000111', '2020-01-01', 'Nơi cấp thử', '2035-01-01', ?, 's-1', ?, 's-1')`).run(nid("gt"), p, T, T);
  d.prepare(`INSERT INTO pty_self_submission (id, party_id, subject_kind, policy_id, birth_date, status, created_at, created_by, updated_at, updated_by)
    VALUES (?, ?, 'NGAY_SINH', 'pol', '1990-05-06', 'CHO_XAC_MINH', ?, 'u1', ?, 'u1')`).run(nid("tk"), p, T, T);
  d.prepare(`INSERT INTO pty_verification (id, party_id, target_kind, target_id, attribute_code, outcome, reason_code, verifier_touched_account, created_at, created_by, updated_at, updated_by)
    VALUES (?, ?, 'ATTRIBUTE', NULL, 'NGAY_SINH', 'DA_XAC_MINH', NULL, 0, ?, 'adm', ?, 'adm')`).run(nid("xm"), p, T, T);
  const t = tep(d, p);
  const s = taiKhoan(d, p);
  run(d, `INSERT INTO aut_session (id, staff_id, method, single, trusted_device_id, device_label, user_agent, ip, created_at, last_seen_at, expires_at, created_by, updated_at)
    VALUES (?, ?, 'PIN', 0, NULL, 'Máy thử', 'Trình duyệt thử', '10.0.0.9', ?, ?, '2026-12-30T00:00:00.000Z', ?, ?)`, nid("ss"), s, T, T, s, T);
  return { p, q, s, tep: t };
}
function chinhSachRiengTu(d: Db): void {
  d.prepare(`INSERT INTO pty_privacy_policy (id, version, purposes, body, valid_from_at, created_at, created_by, updated_at, updated_by)
    VALUES ('pol', 1, 'Mục đích thử', 'Toàn văn thử', ?, ?, 's-sup', ?, 's-sup')`).run(T, T, T);
}

test("lô thực hiện phiếu xoá dữ liệu cá nhân trên hồ sơ (gắn tài khoản, có hồ sơ phụ) ở Thùng rác ⇒ chạy TRỌN (miễn a, b); cùng các câu không có phiếu của tập hồ sơ ⇒ da_xoa", async () => {
  const { d, D } = moi();
  chinhSachRiengTu(d);
  const h = hoSoDayDu(d);
  xoaTaiKhoan(d, h.s);
  xoaHoSo(d, h.p, "TAI_KHOAN");
  await lo(D, [guiPhieuXoaStatement(D, { id: "px", partyId: h.p, actorId: "u-gui", at: XOA })]);
  // Đúng thứ tự lô của route POST /api/parties/phieu-xoa/:pid/thuc-hien: quyết → chặn lô thua → tám câu ẩn danh → làm rỗng sổ phiên của tài khoản (auth).
  const kq = await lo(D, [
    quyetPhieuXoaStatement(D, { id: "px", actorId: "adm", at: KP, giuTen: false, phanGiuLai: phanGiuLai({ giuTen: false, coTaiKhoan: true }).join(",") }),
    chanLoNeuThuaXoaStatement(D, { id: "px", actorId: "adm", at: KP }),
    ...anDanhStatements(D, { id: "px", partyId: h.p, actorId: "adm", at: KP, homNay: HN }),
    anDanhPhienCuaTaiKhoanStatement(D, h.s, KP, "adm"),
  ]);
  assert.equal(kq[0], 1, "câu quyết thắng");
  assert.equal(one<{ v: string }>(d, "SELECT display_name AS v FROM pty_party WHERE id = ?", h.p).v, DAU_TEN, "tên hồ sơ đã ẩn danh");
  assert.equal(one<{ v: string }>(d, "SELECT display_name AS v FROM pty_party WHERE id = ?", h.q).v, DAU_TEN, "hồ sơ phụ cũng ẩn danh");
  assert.equal(one<{ n: number }>(d, "SELECT count(*) AS n FROM pty_contact_point WHERE party_id IN (?, ?) AND value <> 'Đã xoá'", h.p, h.q).n, 0);
  assert.equal(one<{ n: number }>(d, "SELECT count(*) AS n FROM pty_verification WHERE party_id = ? AND outcome = 'CAN_XAC_MINH_LAI' AND created_at = ?", h.p, KP).n, 1, "miễn (b)");
  assert.equal(one<{ v: string }>(d, "SELECT purge_reason AS v FROM pty_attachment WHERE id = ?", h.tep).v, "PHIEU_XOA");
  assert.equal(one<{ n: number }>(d, "SELECT count(*) AS n FROM aut_session WHERE staff_id = ? AND ip IS NOT NULL", h.s).n, 0, "sổ phiên làm rỗng (câu UPDATE của auth đi qua)");
  assert.equal(one<{ n: number }>(d, "SELECT count(*) AS n FROM pty_self_submission WHERE party_id = ? AND status = 'CHO_XAC_MINH'", h.p).n, 0);
  assert.equal(trongThungRac(d, h.p), 1, "hồ sơ vẫn ở Thùng rác");

  // Hồ sơ R ở Thùng rác, KHÔNG có phiếu: cùng các câu (dấu ẩn danh, mốc trùng mốc của phiếu px của hồ sơ khác) ⇒ da_xoa.
  const r = hoSo(d, "PERSON", "Trần Bình");
  const lhR = lienHe(d, r);
  d.prepare(`INSERT INTO pty_verification (id, party_id, target_kind, target_id, attribute_code, outcome, reason_code, verifier_touched_account, created_at, created_by, updated_at, updated_by)
    VALUES (?, ?, 'ATTRIBUTE', NULL, 'NGAY_SINH', 'DA_XAC_MINH', NULL, 0, ?, 'adm', ?, 'adm')`).run(nid("xm"), r, T, T);
  xoaHoSo(d, r);
  chan(() => run(d, "UPDATE pty_contact_point SET value = 'Đã xoá', value_normalized = 'XOA', label = NULL, updated_at = ?, updated_by = 'adm' WHERE id = ?", KP, lhR), "ẩn danh liên hệ không phiếu");
  chan(() => run(d, "UPDATE pty_party SET display_name = ?, updated_at = ?, updated_by = 'adm' WHERE id = ?", DAU_TEN, KP, r), "ẩn danh tên không phiếu");
  chan(() => run(d, "UPDATE pty_person SET birth_date = NULL, updated_at = ?, updated_by = 'adm' WHERE party_id = ?", KP, r), "ẩn danh người không phiếu");
  chan(() => d.prepare(`INSERT INTO pty_verification (id, party_id, target_kind, target_id, attribute_code, outcome, reason_code, verifier_touched_account, created_at, created_by, updated_at, updated_by)
    VALUES (?, ?, 'ATTRIBUTE', NULL, 'NGAY_SINH', 'CAN_XAC_MINH_LAI', NULL, 0, ?, 'adm', ?, 'adm')`).run(nid("xm"), r, KP, KP), "xác minh lại không phiếu");
});

test("dọn kho tệp SAU lô (đánh dấu đã xoá kho) và lượt quét tải dở dang (một lô nhiều hồ sơ) trên hồ sơ ở Thùng rác ⇒ chạy trọn (miễn c); đánh dấu đã lưu ⇒ da_xoa", async () => {
  const { d, D } = moi();
  const [x, song] = [hoSo(d), hoSo(d)];
  const daLuu = tep(d, x);
  const doDangX = tep(d, x, { stored: false });
  const doDangSong = tep(d, song, { stored: false });
  const doDangX2 = tep(d, x, { stored: false });
  xoaHoSo(d, x);
  // Quyết xoá tệp đã lưu (hàng «chờ xoá»), rồi đánh dấu kho đã xoá — đúng hai câu PURGE_TEP / MARK_TEP_R2_DELETED.
  await lo(D, [datChoXoaTepStatement(D, { id: daLuu, lyDo: "TAI_LEN_LOI", at: KP, actorId: "adm" })]);
  assert.equal(await markTepR2Deleted(D, daLuu, KP), 1);
  // Lượt quét tải dở dang: MỘT lô chứa tệp của hồ sơ đã xoá lẫn hồ sơ còn sống (khuôn route tep-cho-xoa/chay-lai).
  const moc = "2026-12-02T00:00:00.000Z";
  const kq = await lo(D, [doDangX, doDangSong].map((id) => datChoXoaTepStatement(D, { id, lyDo: "TAI_LEN_DO_DANG", at: KP, actorId: "adm", doDangTruoc: moc })));
  assert.deepEqual(kq, [1, 1]);
  const trangThai = (id: string) => ({ ...one<{ q: number; k: number }>(d, "SELECT purged_at IS NOT NULL AS q, r2_deleted_at IS NOT NULL AS k FROM pty_attachment WHERE id = ?", id) });
  assert.deepEqual(trangThai(daLuu), { q: 1, k: 1 }, "tệp đã lưu: quyết xoá rồi đánh dấu kho đã xoá");
  assert.deepEqual(trangThai(doDangX), { q: 1, k: 0 }, "tệp tải dở của hồ sơ đã xoá: quyết xoá trong lượt quét");
  // Câu KHÔNG phải dọn: đánh dấu đã lưu tệp tải dở của hồ sơ đã xoá (MARK_TEP_STORED) ⇒ da_xoa; hồ sơ sống thì được.
  const danhDauLuu = (id: string) => run(d, "UPDATE pty_attachment SET stored_at = ?, updated_at = ? WHERE id = ? AND stored_at IS NULL AND purged_at IS NULL", KP, KP, id);
  chan(() => danhDauLuu(doDangX2), "đánh dấu đã lưu tệp của hồ sơ đã xoá");
  const tSong = tep(d, song, { stored: false });
  assert.equal(danhDauLuu(tSong).changes, 1);
  chan(() => tep(d, x), "tệp mới cho hồ sơ đã xoá");
});

test("miễn (c) phủ MỌI cột không thuộc nhóm dọn kho: bước dọn đổi kèm cột khác ⇒ da_xoa; tự kiểm: cột thêm tạm ⇒ lọt", () => {
  const { d } = moi();
  const x = hoSo(d);
  const t = tep(d, x);
  xoaHoSo(d, x);
  // Đo RIÊNG trigger Thùng rác: gỡ trigger khác của pty_attachment trong CSDL thử (khoá danh tính, một chiều… báo lỗi riêng).
  for (const r of d.prepare("SELECT name FROM sqlite_master WHERE type = 'trigger' AND tbl_name = 'pty_attachment' AND name NOT LIKE 'xoa\\_hs\\_%' ESCAPE '\\'").all() as { name: string }[]) {
    d.exec(`DROP TRIGGER "${r.name}"`);
  }
  d.exec("PRAGMA foreign_keys = OFF; PRAGMA ignore_check_constraints = ON");
  const NHOM_DON = ["purged_at", "purge_reason", "content_hash", "r2_deleted_at", "updated_at", "updated_by"];
  const lot = (): string[] => {
    const cols = (d.prepare("PRAGMA table_info(pty_attachment)").all() as { name: string }[]).map((c) => c.name);
    const out: string[] = [];
    for (const c of cols.filter((x2) => !NHOM_DON.includes(x2))) {
      d.exec("SAVEPOINT thu");
      try {
        run(d, `UPDATE pty_attachment SET purged_at = ?, purge_reason = 'TAI_LEN_LOI', content_hash = NULL, updated_at = ?, updated_by = 'adm',
          ${c} = CASE WHEN ${c} IS NULL THEN 'z' ELSE NULL END WHERE id = ?`, KP, KP, t);
        out.push(c);
      } catch (e) {
        if (!DA_XOA.test(String(e))) out.push(`${c} (lỗi khác: ${String(e).slice(0, 80)})`);
      } finally {
        d.exec("ROLLBACK TO thu");
        d.exec("RELEASE thu");
      }
    }
    return out;
  };
  assert.deepEqual(lot(), [], "cột lọt miễn (c) — thêm cột vào pty_attachment thì PHẢI tạo lại xoa_hs_sua_pty_attachment liệt kê cột đó");
  // Chính bước dọn (không đổi cột nào khác) thì qua; chỉ đẩy giờ sửa (không phải bước dọn) ⇒ da_xoa.
  d.exec("SAVEPOINT don");
  assert.equal(run(d, "UPDATE pty_attachment SET purged_at = ?, purge_reason = 'TAI_LEN_LOI', content_hash = NULL, updated_at = ?, updated_by = 'adm' WHERE id = ?", KP, KP, t).changes, 1);
  d.exec("ROLLBACK TO don");
  d.exec("RELEASE don");
  chan(() => run(d, "UPDATE pty_attachment SET updated_at = ? WHERE id = ?", KP, t), "chỉ đẩy giờ sửa không phải bước dọn");
  d.exec("ALTER TABLE pty_attachment ADD COLUMN cot_them_sau TEXT");
  assert.deepEqual(lot(), ["cot_them_sau"], "tự kiểm bộ bắt");
});

test("Cron dọn phiếu đăng ký (hết hạn + ẩn danh lời mời — câu chạy trên MỌI lời mời) với lời mời của tổ chức ở Thùng rác ⇒ chạy trọn; lời mời MỚI cho tổ chức đã xoá ⇒ da_xoa", async () => {
  const { d, D } = moi();
  const [orgXoa, orgSong] = [hoSo(d, "ORGANIZATION", "Đại lý Thử"), hoSo(d, "ORGANIZATION", "Đại lý Sống")];
  const loiMoi = (org: string, het: string) => {
    const id = nid("lm");
    run(d, `INSERT INTO pty_org_invite (id, org_party_id, phone_key, code_hash, status, expires_at, created_at, created_by, updated_at, updated_by)
      VALUES (?, ?, ?, ?, 'MO', ?, ?, 'u1', ?, 'u1')`, id, org, `0912${String(n).padStart(6, "0")}`, `h${n}`.padEnd(64, "0"), het, T, T);
    return id;
  };
  const moQuaHan = [loiMoi(orgXoa, "2026-12-01T05:00:00.000Z"), loiMoi(orgSong, "2026-12-01T05:00:00.000Z")];
  const daHuy = loiMoi(orgXoa, "2026-12-30T00:00:00.000Z");
  run(d, "UPDATE pty_org_invite SET status = 'DA_HUY', cancelled_by = 'u1', cancelled_at = ?, updated_at = ?, updated_by = 'u1' WHERE id = ?", T, T, daHuy);
  xoaHoSo(d, orgXoa);
  const [h, a] = await lo(D, [lmHetHanStatement(D, KP, "tac-nhan"), lmAnDanhStatement(D, XOA, KP, "tac-nhan")]);
  assert.equal(h, 2, "hai lời mời quá hạn (một của tổ chức đã xoá) đều hết hạn");
  assert.ok((a ?? 0) >= 1, "lời mời đã huỷ của tổ chức đã xoá được ẩn danh");
  assert.deepEqual(all(d, "SELECT status FROM pty_org_invite WHERE id IN (?, ?)", ...moQuaHan).map((r) => r.status), ["HET_HAN", "HET_HAN"]);
  chan(() => loiMoi(orgXoa, "2026-12-30T00:00:00.000Z"), "lời mời mới cho tổ chức đã xoá");
  loiMoi(orgSong, "2026-12-30T00:00:00.000Z");
});

// ---- Tài khoản ----------------------------------------------------------------------------------------------------------------------------------------------
test("tài khoản ở Thùng rác: lô ngưng (đúng câu UPDATE_STAFF, gỡ Face ID, đóng phiên, thu hồi máy tin) chạy SAU dòng Thùng rác ⇒ đi qua; bật lại / đổi SĐT / đổi hồ sơ ⇒ da_xoa", async () => {
  const { d, D } = moi();
  const p = hoSo(d);
  const s = taiKhoan(d, p);
  const song = taiKhoan(d, hoSo(d));
  const adm = taiKhoan(d, hoSo(d)); // người làm: aut_session.ended_by có khoá ngoại tới staff
  await lo(D, [
    insertSessionStatement(D, { id: nid("ss"), staffId: s, method: "PIN", single: 0, trustedDeviceId: null, deviceLabel: "Máy thử", userAgent: null, ip: null, at: T, expiresAt: "2026-12-30T00:00:00.000Z" }),
    insertPasskeyStatement(D, { id: nid("pk"), staffId: s, credentialId: nid("cr").padEnd(24, "x"), publicKey: "khoa", algorithm: -7, userHandle: "u".repeat(20), signCount: 0, label: "Face ID", at: T }),
    trustedInsertStatement(D, { id: nid("td"), staffId: s, tokenHash: "b".repeat(64), label: "Máy tin", at: T, expiresAt: "2026-12-30T00:00:00.000Z" }),
  ]);
  // Lô xoá (Task 3): dòng Thùng rác TRƯỚC, rồi đúng các câu của lô ngưng hôm nay (accounts/index.ts patchStaffStatements, active: false).
  xoaTaiKhoan(d, s);
  xoaHoSo(d, p, "TAI_KHOAN");
  const kq = await lo(D, [
    updateStaffStatement(D, s, { active: false }, false),
    revokeAllPasskeysIfSuspendedStatement(D, s, XOA, adm),
    touchCredentialsStatement(D, s, Date.parse(XOA), true),
    endAllSessionsIfSuspendedStatement(D, s, "ngung", XOA, adm),
    trustedRevokeAllIfSuspendedStatement(D, s, XOA, adm),
  ]);
  assert.deepEqual(kq, [1, 1, 1, 1, 1]);
  assert.equal(one<{ a: number }>(d, "SELECT active AS a FROM staff WHERE id = ?", s).a, 0);
  // Cùng câu UPDATE_STAFF không đổi giá trị (COALESCE giữ SĐT) — trigger so GIÁ TRỊ nên không đổ lô.
  assert.equal((await lo(D, [updateStaffStatement(D, s, {}, false)]))[0], 1);
  chan(() => run(d, "UPDATE staff SET active = 1 WHERE id = ?", s), "bật lại tài khoản đã xoá");
  await chanLo(lo(D, [updateStaffStatement(D, s, { active: true }, false)]), "PATCH mở lại");
  await chanLo(lo(D, [updateStaffStatement(D, s, { phone: "0988000111" }, false)]), "đổi SĐT đăng nhập");
  chan(() => run(d, "UPDATE staff SET party_id = ? WHERE id = ?", hoSo(d), s), "đổi hồ sơ của tài khoản đã xoá");
  // Sinh đôi: tài khoản còn sống.
  assert.equal((await lo(D, [updateStaffStatement(D, song, { phone: "0988000222" }, false)]))[0], 1);
  assert.equal(run(d, "UPDATE staff SET active = 0 WHERE id = ?", song).changes, 1);
  assert.equal(run(d, "UPDATE staff SET active = 1 WHERE id = ?", song).changes, 1);
});

test("tài khoản ở Thùng rác: chèn phiên, Face ID, máy tin, yếu tố hai lớp, quyền, chỉnh quyền, thanh dưới, tin đẩy ⇒ da_xoa; đóng phiên ⇒ được; SET_PIN_ACTIVATE không bật lại; khôi phục ⇒ được", async () => {
  const { d, D } = moi();
  const s = taiKhoan(d, hoSo(d));
  const adm = taiKhoan(d, hoSo(d)); // người đóng phiên: aut_session.ended_by có khoá ngoại tới staff
  const phien = nid("ss");
  const chenPhien = (staffId: string, id = nid("ss")) => insertSessionStatement(D, { id, staffId, method: "PIN", single: 0, trustedDeviceId: null, deviceLabel: "Máy thử", userAgent: null, ip: null, at: XOA, expiresAt: "2026-12-30T00:00:00.000Z" });
  await lo(D, [chenPhien(s, phien)]);
  const tt = xoaTaiKhoan(d, s);
  const ghi = (staffId: string) => [
    () => lo(D, [chenPhien(staffId)]),
    () => lo(D, [insertPasskeyStatement(D, { id: nid("pk"), staffId, credentialId: nid("cr").padEnd(24, "x"), publicKey: "khoa", algorithm: -7, userHandle: "u".repeat(20), signCount: 0, label: "Face ID", at: XOA })]),
    () => lo(D, [trustedInsertStatement(D, { id: nid("td"), staffId, tokenHash: nid("h").padEnd(64, "0"), label: "Máy tin", at: XOA, expiresAt: "2026-12-30T00:00:00.000Z" })]),
    () => lo(D, [insertPermissionStatement(D, staffId, "SALES", "adm", XOA, false)]),
    () => lo(D, [upsertThanhDuoiStatement(D, staffId, "/orders", XOA)]),
    async () => run(d, `INSERT INTO aut_mfa_factor (id, staff_id, kind, secret_enc, email, last_totp_step, valid_from_at, created_at, updated_at) VALUES (?, ?, 'TOTP', 'bi-mat', NULL, 0, ?, ?, ?)`, nid("mf"), staffId, XOA, XOA, XOA),
    async () => run(d, `INSERT INTO aut_mfa_recovery_code (id, staff_id, batch_id, code_hash, created_at, updated_at) VALUES (?, ?, 'lo', ?, ?, ?)`, nid("rc"), staffId, nid("c").padEnd(64, "0"), XOA, XOA),
    async () => run(d, `INSERT INTO stf_permission_adjustment (id, staff_id, permission_type_code, direction, reason, valid_from_at, created_at, updated_at) VALUES (?, ?, 'SALES', 'ADD', 'Lý do thử đủ dài', ?, ?, ?)`, nid("adj"), staffId, XOA, XOA, XOA),
    async () => run(d, `INSERT INTO ntf_push_sub (id, staff_id, endpoint, thiet_bi, created_at, created_by, updated_at, updated_by) VALUES (?, ?, ?, 'Máy thử', ?, ?, ?, ?)`, nid("ps"), staffId, `https://push.thu/${n}`, XOA, staffId, XOA, staffId),
  ];
  const ten = ["phiên", "Face ID", "máy tin", "quyền", "thanh dưới", "yếu tố hai lớp", "mã dự phòng", "chỉnh quyền", "tin đẩy"];
  for (const [i, f] of ghi(s).entries()) await chanLo(Promise.resolve().then(f), `chèn ${ten[i]} cho tài khoản đã xoá`);
  const song = taiKhoan(d, hoSo(d));
  for (const f of ghi(song)) await f();
  // Đóng phiên (UPDATE) vẫn được.
  assert.equal((await lo(D, [endSessionStatement(D, phien, "bi_go", XOA, adm)]))[0], 1);
  // Tài khoản duyệt từ phiếu đăng ký, chưa kích hoạt (active = 0), bị xoá rồi bấm đường dẫn kích hoạt ⇒ không bật lại (Trọng tâm soát 1).
  const choKichHoat = taiKhoan(d, hoSo(d), 0);
  xoaTaiKhoan(d, choKichHoat);
  await chanLo(lo(D, [setPinActivateStatement(D, choKichHoat, "pin-moi", Date.parse(KP))]), "kích hoạt tài khoản đã xoá");
  assert.equal(one<{ a: number }>(d, "SELECT active AS a FROM staff WHERE id = ?", choKichHoat).a, 0);
  // Khôi phục: ghi lại được (tài khoản vẫn NGƯNG tới khi mở bằng nút có sẵn — lệnh Khôi phục không bật lại).
  khoiPhuc(d, "stf_staff_trash", tt);
  for (const f of ghi(s)) await f();
  assert.equal(run(d, "UPDATE staff SET active = 1 WHERE id = ?", s).changes, 1);
});

// ---- Dòng Thùng rác -------------------------------------------------------------------------------------------------------------------------------------------
const chanDong = (fn: () => unknown, msg: string) => assert.throws(fn, (e: unknown) => THUNG_RAC_LOI.test(String(e)) && !DA_XOA.test(String(e)), msg);
test("dòng Thùng rác (hồ sơ, tài khoản): dòng mở thứ hai ⇒ UNIQUE; xoá dòng, sửa dòng mở, khôi phục hai lần ⇒ thung_rac (không da_xoa); lý do NULL được, chữ trắng thì không", () => {
  const { d } = moi();
  for (const loai of ["hs", "tk"] as const) {
    const bang = loai === "hs" ? "pty_party_trash" : "stf_staff_trash";
    const doiTuong = loai === "hs" ? hoSo(d) : taiKhoan(d, null);
    const them = (lyDo: string | null = null) => (loai === "hs" ? xoaHoSo(d, doiTuong, "HO_SO", lyDo) : xoaTaiKhoan(d, doiTuong, lyDo));
    for (const t of [`xoa_${loai}_trash_no_delete`, `xoa_${loai}_trash_restore_once`]) {
      const sql = one<{ sql: string }>(d, "SELECT sql FROM sqlite_master WHERE type = 'trigger' AND name = ?", t).sql;
      assert.match(sql, new RegExp(`ON\\s+${bang}\\b`), t);
      assert.match(sql, /RAISE\(ABORT, 'thung_rac: /, `${t}: lời báo mở đầu «thung_rac: »`);
      assert.doesNotMatch(sql, /da_xoa:/, `${t}: không dùng tiền tố router dịch thành 410`);
    }
    assert.throws(() => them("   "), /CHECK/, `${bang}: lý do chỉ có khoảng trắng`);
    const tr = them();
    assert.equal(one<{ r: string | null }>(d, `SELECT reason AS r FROM ${bang} WHERE id = ?`, tr).r, null, "lý do xoá không bắt buộc");
    assert.throws(() => them("Lý do"), new RegExp(`UNIQUE constraint failed: ${bang}\\.(party_id|staff_id)`));
    chanDong(() => run(d, `DELETE FROM ${bang}`), `${bang}: không xoá dòng`);
    chanDong(() => run(d, `UPDATE ${bang} SET reason = 'Sửa lý do', updated_at = ? WHERE id = ?`, KP, tr), `${bang}: dòng mở không sửa được`);
    chanDong(() => run(d, `UPDATE ${bang} SET updated_at = ? WHERE id = ?`, KP, tr), `${bang}: đẩy giờ sửa dòng mở`);
    assert.throws(() => run(d, `UPDATE ${bang} SET restored_at = ?, restored_by = 'tq', restore_reason = NULL, updated_at = ? WHERE id = ?`, KP, KP, tr), /thung_rac:|CHECK/, "khôi phục thiếu lý do");
    assert.equal(khoiPhuc(d, bang, tr).changes, 1);
    chanDong(() => run(d, `UPDATE ${bang} SET restored_at = ?, restored_by = 'khac', restore_reason = 'Lần hai', updated_at = ? WHERE id = ?`, KP, KP, tr), "khôi phục lần hai");
    chanDong(() => run(d, `UPDATE ${bang} SET restored_at = NULL, restored_by = NULL, restore_reason = NULL WHERE id = ?`, tr), "mở lại dòng đã khôi phục");
    const tr2 = them("Nhập trùng");
    assert.notEqual(tr2, tr);
    const cot = loai === "hs" ? "party_id" : "staff_id";
    assert.equal(one<{ n: number }>(d, `SELECT count(*) AS n FROM ${bang} WHERE ${cot} = ?`, doiTuong).n, 2, "lịch sử xoá / khôi phục giữ đủ");
  }
});

test("hai trigger khôi phục-một-lần phủ MỌI cột ngoài nhóm khôi phục (đổi kèm câu khôi phục ⇒ thung_rac); tự kiểm: cột thêm tạm ⇒ lọt", () => {
  const { d } = moi();
  d.exec("PRAGMA foreign_keys = OFF; PRAGMA ignore_check_constraints = ON");
  for (const bang of ["pty_party_trash", "stf_staff_trash"] as const) {
    const tr = bang === "pty_party_trash" ? xoaHoSo(d, hoSo(d)) : xoaTaiKhoan(d, taiKhoan(d, null));
    const lot = (): string[] => {
      const cols = (d.prepare(`PRAGMA table_info(${bang})`).all() as { name: string }[]).map((c) => c.name);
      const out: string[] = [];
      for (const c of cols.filter((x) => !["restored_at", "restored_by", "restore_reason", "updated_at", "updated_by"].includes(x))) {
        d.exec("SAVEPOINT thu");
        try {
          run(d, `UPDATE ${bang} SET restored_at = ?, restored_by = 'tq', restore_reason = 'Khôi phục thử', updated_at = ?, updated_by = 'tq',
            ${c} = CASE WHEN ${c} IS NULL THEN 'z' ELSE NULL END WHERE id = ?`, KP, KP, tr);
          out.push(c);
        } catch (e) {
          if (!THUNG_RAC_LOI.test(String(e))) out.push(`${c} (lỗi khác: ${String(e).slice(0, 80)})`);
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

// ---- N5 của Phần 1: ẩn ảnh bàn giao của đơn đã xoá ----------------------------------------------------------------------------------------------------------
test("abg_photo (N5): ẩn ảnh của đơn đã xoá ⇒ da_xoa; gỡ hẳn ảnh đó ⇒ được (không đổi hidden_at); ẩn ảnh của đơn còn sống ⇒ được", async () => {
  const { d, D } = moi();
  const s = taiKhoan(d, hoSo(d));
  // Đơn ĐÃ XÁC NHẬN chèn thẳng trạng thái (khuôn donXacNhanTho của Phần 1 — trigger xác nhận chỉ canh UPDATE; ảnh bàn giao chỉ gắn đơn đã xác nhận).
  const donXN = () => {
    const o = nid("o");
    run(d, `INSERT INTO orders (id, order_code, staff_id, status, customer_name, customer_phone, created_at, updated_at, confirmed_at)
      VALUES (?, ?, ?, 'confirmed', 'Khách Giả', '0900000009', ?, ?, ?)`, o, `TD-${o}`, s, T, T, T);
    return o;
  };
  const anh = (o: string) => {
    const id = nid("anh");
    const k = () => `abg/${(++n).toString(16).padStart(32, "0")}`;
    run(d, `INSERT INTO abg_photo (id, order_id, task_kind, thumb_key, view_key, thumb_size, view_size, content_hash, retain_until, created_at, created_by, updated_at, updated_by)
      VALUES (?, ?, 'KHAC', ?, ?, 100, 1000, ?, '2027-12-01T00:00:00.000Z', ?, ?, ?, ?)`, id, o, k(), k(), "c".repeat(64), T, s, T, s);
    run(d, "UPDATE abg_photo SET stored_at = ?, updated_at = ? WHERE id = ?", T, T, id);
    return id;
  };
  const [oSong, oXoa] = [donXN(), donXN()];
  const [aSong, aXoa] = [anh(oSong), anh(oXoa)];
  run(d, `INSERT INTO ord_order_trash (id, order_id, deleted_at, deleted_by, reason, created_at, created_by, updated_at, updated_by)
    VALUES (?, ?, ?, 'nguoi-xoa', 'Đơn thử nhập trùng', ?, 'nguoi-xoa', ?, 'nguoi-xoa')`, nid("otr"), oXoa, XOA, XOA, XOA);
  await chanLo(lo(D, [anAnhStatement(D, { id: aXoa, at: KP, by: "adm", lyDo: "Ảnh chụp nhầm" })]), "ẩn ảnh của đơn đã xoá");
  assert.equal(one<{ h: string | null }>(d, "SELECT hidden_at AS h FROM abg_photo WHERE id = ?", aXoa).h, null);
  assert.equal((await lo(D, [anAnhStatement(D, { id: aSong, at: KP, by: "adm", lyDo: "Ảnh chụp nhầm" })]))[0], 1);
  assert.equal((await lo(D, [quyetGoStatement(D, { id: aXoa, at: KP, lyDo: "GIAY_TO_CHUP_NHAM", by: "adm" })]))[0], 1, "gỡ hẳn ảnh của đơn đã xoá vẫn được");
});

// ---- Ba người đọc cột active của v_pty_party_label đã biết (kế hoạch mục «Quyết định») — mỗi mục một bài canh; BOOKER_VALUE ở Task 6 Bước 1 ------------------------
test("LINH_GAC đọc pty_party.active thô: gộp hồ sơ sống vào hồ sơ đã xoá bằng ĐÚNG các câu của lô gộp ⇒ da_xoa, không lật, đơn không đổi; gộp hồ sơ đã xoá vào hồ sơ sống ⇒ da_xoa", async () => {
  const { d, D } = moi();
  const s = taiKhoan(d, hoSo(d));
  const keRong = { lienHe: { dong: [], mo: [] }, congViec: { dong: [], mo: [] }, quanHe: { dong: [], mo: [] }, giayTo: { huy: [], chep: [] } };
  const loGopThat = (a: string, b: string) => {
    const l = loGop(D, { a, b, ke: keRong as never, giayToDu: new Map(), homNay: HN, at: KP, actorId: "adm", tepTheoGiayTo: new Map() });
    return [...l.truocDon, cauDoiNguoiDat(D, a, b, KP), l.lat, ...l.sauNhatKy];
  };
  // Sinh đôi: A1 sống gộp vào B1 sống — lô qua, A1 lật, đơn đổi bên đặt.
  const [a1, b1] = [hoSo(d), hoSo(d)];
  const o1 = don(d, s, a1);
  await lo(D, loGopThat(a1, b1));
  assert.equal(one<{ m: string }>(d, "SELECT merged_into_id AS m FROM pty_party WHERE id = ?", a1).m, b1);
  assert.equal(one<{ b: string }>(d, "SELECT booker_party_id AS b FROM orders WHERE id = ?", o1).b, b1);
  // A sống gộp vào B đã xoá: câu đổi đơn đọc view (active = 0 ⇒ không đổi đơn nào), câu lật đọc active thô (= 1) ⇒ trigger xoa_hs_sua_pty_party chặn cả lô.
  const [a, b] = [hoSo(d), hoSo(d)];
  const o = don(d, s, a);
  xoaHoSo(d, b);
  const truoc = { p: all(d, "SELECT * FROM pty_party WHERE id IN (?, ?) ORDER BY id", a, b), o: all(d, "SELECT * FROM orders WHERE id = ?", o) };
  await chanLo(lo(D, loGopThat(a, b)), "gộp vào hồ sơ đã xoá");
  assert.deepEqual({ p: all(d, "SELECT * FROM pty_party WHERE id IN (?, ?) ORDER BY id", a, b), o: all(d, "SELECT * FROM orders WHERE id = ?", o) }, truoc, "không lật, đơn không đổi");
  // Hồ sơ đã xoá gộp vào hồ sơ sống.
  const c = hoSo(d);
  await chanLo(lo(D, loGopThat(b, c)), "gộp hồ sơ đã xoá vào hồ sơ khác");
  assert.equal(one<{ m: string | null }>(d, "SELECT merged_into_id AS m FROM pty_party WHERE id = ?", b).m, null);
  // Câu lật đơn lẻ (không câu nào trước nó) cũng bị chặn — lớp chặn là trigger, không phải câu đổi đơn.
  await chanLo(lo(D, [gopLatStatement(D, { a: c, b, at: KP, actorId: "adm", homNay: HN })]), "câu lật vào hồ sơ đã xoá");
});

test("bil_attribution_ruling_check (0135) đọc active của v_pty_party_label: phân định MỚI lên hồ sơ đã xoá ⇒ attribution_ruling_invalid; hồ sơ sống ⇒ được", () => {
  const { d } = moi();
  const s = taiKhoan(d, hoSo(d));
  // Đo RIÊNG trigger phân định: gỡ trigger khác của bil_attribution, tắt khoá ngoại (dòng đề nghị chèn thẳng).
  for (const r of d.prepare("SELECT name FROM sqlite_master WHERE type = 'trigger' AND tbl_name = 'bil_attribution' AND name <> 'bil_attribution_ruling_check'").all() as { name: string }[]) {
    d.exec(`DROP TRIGGER "${r.name}"`);
  }
  d.exec("PRAGMA foreign_keys = OFF");
  const o = don(d, s);
  const deNghi = () => {
    const id = nid("rq");
    run(d, "INSERT INTO bil_attribution (id, order_id, step_code, amount, reason, created_at, updated_at) VALUES (?, ?, 'REQUEST', 100000, 'Lý do đề nghị thử', ?, ?)", id, o, T, T);
    return id;
  };
  const phanDinh = (target: string, ben: string) =>
    run(d, `INSERT INTO bil_attribution (id, order_id, step_code, target_id, case_code, liable_party_id, amount, money_out, reason, created_at, updated_at)
      VALUES (?, ?, 'RULING', ?, 'T6', ?, 100000, 0, 'Lý do phân định thử', ?, ?)`, nid("ru"), o, target, ben, KP, KP);
  const [song, x] = [hoSo(d), hoSo(d)];
  phanDinh(deNghi(), song);
  xoaHoSo(d, x);
  assert.throws(() => phanDinh(deNghi(), x), /attribution_ruling_invalid/, "phân định mới lên hồ sơ đã xoá");
  const sql = one<{ sql: string }>(d, "SELECT sql FROM sqlite_master WHERE name = 'bil_attribution_ruling_check'").sql;
  assert.match(sql, /v_pty_party_label l WHERE l\.id = NEW\.liable_party_id AND l\.active = 1/, "trigger 0135 vẫn đọc cột active của view nhãn");
});

test("chuyển dòng sống sang hồ sơ đã xoá: tài khoản sống đổi / tạo mới với hồ sơ đã xoá ⇒ da_xoa; phiếu đăng ký khớp hồ sơ đã xoá ⇒ da_xoa; trả phiếu về (đặt NULL) ⇒ được", () => {
  const { d } = moi();
  const [x, song] = [hoSo(d), hoSo(d)];
  const s = taiKhoan(d, null);
  xoaHoSo(d, x);
  chan(() => run(d, "UPDATE staff SET party_id = ? WHERE id = ?", x, s), "gắn tài khoản sống vào hồ sơ đã xoá");
  chan(() => taiKhoan(d, x), "tạo tài khoản cho hồ sơ đã xoá");
  assert.equal(run(d, "UPDATE staff SET party_id = ? WHERE id = ?", song, s).changes, 1);
  const pk = "DK_THUNGRAC";
  run(d, "INSERT INTO dk_registration (id, kind, status, role_code, current_version, created_at, updated_at) VALUES (?, 'PERSON', 'DANG_DIEN', '', 0, ?, ?)", pk, T, T);
  // Đo RIÊNG trigger Thùng rác của phiếu đăng ký: gỡ trigger khác của dk_registration (luật trạng thái của phiếu báo lỗi riêng).
  for (const r of d.prepare("SELECT name FROM sqlite_master WHERE type = 'trigger' AND tbl_name = 'dk_registration' AND name NOT LIKE 'xoa\\_hs\\_%' ESCAPE '\\'").all() as { name: string }[]) {
    d.exec(`DROP TRIGGER "${r.name}"`);
  }
  for (const c of ["match_party_id", "referrer_party_id", "org_match_party_id", "party_id"]) {
    chan(() => run(d, `UPDATE dk_registration SET ${c} = ?, updated_at = ? WHERE id = ?`, x, KP, pk), `phiếu đăng ký: ${c} trỏ hồ sơ đã xoá`);
    assert.equal(run(d, `UPDATE dk_registration SET ${c} = ?, updated_at = ? WHERE id = ?`, song, KP, pk).changes, 1);
    assert.equal(run(d, `UPDATE dk_registration SET ${c} = NULL, updated_at = ? WHERE id = ?`, KP, pk).changes, 1, `${c}: đặt NULL (trả phiếu về xác minh) được`);
  }
});
