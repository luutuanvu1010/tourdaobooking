// ADR-0245 — xoá lần hai toàn bộ đơn thử, kể cả đơn có tiền. Phần xoá nằm ngoài `migrations/` (scripts/xoa-don-thu-lan-hai/).
// Bài này chạy MÁY SINH thật trên lược đồ đầy đủ (mọi tệp `migrations/*.sql`) và canh:
//   1. danh sách bảng đúng Phụ lục của ADR (62 theo khoá ngoại + 3 gắn bằng mã), con xoá trước cha;
//   2. GIEO MỌI BẢNG rồi chạy: bảng Đ1 về 0, bảng Đ2 nguyên từng dòng, khoá ngoại sạch, lược đồ trước và sau giống hệt;
//   3. đường vé (lần 2/11 chưa từng chạy trên dòng thật): vé đang cấp sang huỷ, vé đã mở ảnh giữ dấu mở nên không nhập lại được;
//   4. chốt chặn dừng trước câu đầu tiên khi một trong sáu số đếm vượt trần (P16: đã quan sát chặn thật, xem docs/SO-HANG-RAO.md);
//   5. tệp đã lưu trong kho khớp đúng máy sinh trên lược đồ hiện tại (có migration mới mà quên sinh lại ⇒ đỏ).
// Bộ gieo tự đọc lược đồ: gỡ hết trigger, tắt CHECK, chèn mỗi bảng vài dòng có khoá ngoại thật (cha trước con), rồi đặt lại trigger nguyên văn.
// Nó KHÔNG kiểm đường chèn của Nền tảng; nó chỉ tạo dòng để đường XOÁ chạy qua đủ khoá ngoại và trigger thật.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { copyFileSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
// @ts-expect-error tệp .mjs không có khai báo kiểu; bài kiểm chạy bằng node --test (typecheck không phủ tệp kiểm)
import { CHOT, DAU_CHOT, THU_MUC_XOA, TEN_TEP, docTran, dungLuocDo, sinhTepXoa } from "../scripts/xoa-don-thu-lan-hai/sinh-tep-xoa.mjs";
// @ts-expect-error như trên
import { CAU_CHOT, CAU_KHOA_ANH, CAU_LUOC_DO, CAU_RA_DON_GOM, CAU_RA_DON_TUNG_DON, cauDemBang, chiDoc, chupDem, soSanh } from "../scripts/xoa-don-thu-lan-hai/doc.mjs";

type GiaTri = string | number | null;
type Dong = Record<string, GiaTri>;
type Tran = Record<string, number>;
interface KetQuaSinh { sql: string; bangXoa: string[]; trigger: string[] }

const GOC_KHO = fileURLToPath(new URL("..", import.meta.url));
// Máy sinh chỉ ĐỌC lược đồ (sqlite_master, PRAGMA), nên mọi bài dùng chung một cơ sở dữ liệu đã dựng: dựng lại từ 200 tệp migration mỗi lần gọi mất khoảng 2,5 giây.
let dbSinh: DatabaseSync;
const sinh = (tran: Tran): KetQuaSinh => sinhTepXoa({ tran, db: dbSinh }) as KetQuaSinh;
const TRAN_LON: Tran = Object.fromEntries(Object.keys(CHOT as Record<string, string>).map((k) => [k, 1_000_000]));

// Phụ lục ADR-0245 (đo 2026-12-08, lược đồ tới migration 0201). Máy dò ra khác danh sách này ⇒ đỏ: phạm vi xoá là việc chủ duyệt, không tự nở.
const PHU_LUC = {
  don: ["orders", "order_service", "order_item", "order_money_adjustment", "ord_passenger", "ord_transfer_leg", "ord_confirm_request", "ord_cancel_reason", "ord_service_terms", "ord_service_terms_pax", "ord_checkin_payment", "ord_purge_ticket", "ord_purge_log", "ord_credit_approval", "ord_member_submit", "ord_order_trash"],
  phanCong: ["dsp_assignment", "dsp_release_event", "dsp_sales_invite", "dsp_sales_owner"],
  soTien: ["bil_payment_receipt", "bil_posting", "bil_debt_line", "bil_accounting_entry", "bil_adjustment_request", "bil_deposit_approval", "bil_outside_refund", "bil_receipt_recon", "bil_receipt_bank_txn", "bil_receipt_proof", "bil_agent_remittance", "bil_remittance_bank_txn", "bil_remittance_proof", "bil_attribution", "bil_soat_tu_ghi"],
  chuyen: ["vc_trip", "vc_trip_stop", "vc_trip_allocation", "vc_trip_manifest", "vc_trip_driver", "vc_trip_event", "vc_trip_cost_line", "vc_trip_departure_check", "vc_trip_departure_check_item", "vc_trip_departure_waiver", "vc_transfer_request", "vc_transfer_check", "vc_refuse_deadline", "vc_leg_appt_ack",
    "vc_trip_trash"], // ADR-0267 bản một (migration 0237): dấu «đã xoá» của chuyến trỏ `vc_trip` bằng khoá ngoại nên phải xoá cùng chuyến (khuôn `ord_order_trash`, `prc_commission_rule_trash`)
  ve: ["vdt_allocation", "vdt_delivery", "vdt_guest_link", "vdt_scan"],
  nhatKy: ["audit_log"],
  hoaHongVaCap: ["prc_commission_rule", "prc_commission_rule_pax", "prc_commission_rule_trash", "prc_rate_tier", "prc_rate_tier_trash", "prc_role_tier", "prc_party_tier"],
  cauHinhTheoCap: ["prc_signup_tier_policy", "prc_transfer_fee_tier_discount", "bil_credit_tier_default"],
  ganBangMa: ["bil_credit_reminder", "abg_photo", "abg_erasure_request"],
};
const BANG_D1 = Object.values(PHU_LUC).flat();
const MOT_PHAN = ["audit_log", "bil_soat_tu_ghi"]; // chỉ xoá dòng gắn đơn / chuyến; phần còn lại giữ
// Đ2 — phải giữ. Hai bảng `vdt_ticket`, `fbk_ticket` giữ dòng nhưng bị SỬA có chủ đích (vé đang cấp sang huỷ; vé hỗ trợ bỏ liên kết đơn).
const PHAI_GIU = ["staff", "stf_permission", "stf_staff_trash", "pty_party", "pty_party_role", "pty_party_trash", "pty_person", "pty_organization", "dk_registration", "catalog_item", "catalog_override", "ctl_service_trash",
  "prc_beneficiary_role", "prc_supply_term", "prc_sales_block", "prc_transfer_fee_program", "prc_transfer_fee_rule", "bil_credit_setting", "bil_credit_limit", "vc_vehicle", "vc_route", "vc_rental_rate",
  "loc_location", "vdt_batch", "vdt_ticket", "vdt_serial", "fbk_ticket", "fbk_message", "ky_period_close", "mnt_setting", "ord_xac_nhan_phi_gac"];
const BI_SUA = ["vdt_ticket", "fbk_ticket"];

const T = (phut: number): string => new Date(Date.UTC(2026, 11, 1, 0, phut)).toISOString();
const moiDong = (db: DatabaseSync, sql: string): Dong[] => db.prepare(sql).all() as Dong[];
const dem = (db: DatabaseSync, bang: string): number => (db.prepare(`SELECT count(*) AS n FROM "${bang}"`).get() as { n: number }).n;
const luocDo = (db: DatabaseSync): string[] => moiDong(db, "SELECT type, name, tbl_name, sql FROM sqlite_master WHERE sql IS NOT NULL ORDER BY type, name").map((r) => `${r.type}|${r.name}|${r.tbl_name}|${r.sql}`);
const tenBang = (db: DatabaseSync): string[] => moiDong(db, "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name").map((r) => String(r.name));
const noiDung = (db: DatabaseSync, bang: string): string[] => moiDong(db, `SELECT * FROM "${bang}"`).map((r) => JSON.stringify(r)).sort();

interface Moc { [ten: string]: string }

/** Gieo mỗi bảng `soDong` dòng theo thứ tự cha trước con, rồi thêm các dòng có nghĩa cho từng điều của ADR. Trả mã các dòng mốc. */
function gieo(db: DatabaseSync, soDong = 2): Moc {
  const trigger = moiDong(db, "SELECT sql FROM sqlite_master WHERE type = 'trigger' ORDER BY rowid").map((r) => String(r.sql));
  for (const t of moiDong(db, "SELECT name FROM sqlite_master WHERE type = 'trigger'")) db.exec(`DROP TRIGGER "${t.name}"`);
  db.exec("PRAGMA ignore_check_constraints = ON");
  const bang = tenBang(db);
  const khoaNgoai = new Map(bang.map((b) => [b, moiDong(db, `PRAGMA foreign_key_list("${b}")`)]));
  const cot = new Map(bang.map((b) => [b, moiDong(db, `PRAGMA table_xinfo("${b}")`)]));
  const daGieo = new Map<string, Dong[]>(bang.map((b) => [b, []]));
  let so = 0;
  const them = (b: string, ghiDe: Dong = {}): Dong => {
    const dong: Dong = {};
    const stt = daGieo.get(b)!.length;
    const nhom = new Map<number, Dong[]>();
    for (const f of khoaNgoai.get(b)!) nhom.set(Number(f.id), [...(nhom.get(Number(f.id)) ?? []), f]);
    for (const fk of nhom.values()) {
      const cha = String(fk[0]!.table);
      if (cha === b || fk.some((f) => String(f.from) in ghiDe)) continue; // tự trỏ để trống; cột đã ghi đè thì theo người gọi
      const dongCha = daGieo.get(cha)!;
      assert.ok(dongCha.length > 0, `${b}: bảng cha ${cha} chưa có dòng`);
      for (const f of fk) dong[String(f.from)] = dongCha[stt % dongCha.length]![String(f.to)]!;
    }
    for (const c of cot.get(b)!) {
      const ten = String(c.name);
      if (ten in ghiDe) { dong[ten] = ghiDe[ten]!; continue; }
      if (ten in dong || (!c.pk && (!c.notnull || c.dflt_value !== null))) continue; // có mặc định hoặc cho phép trống: để máy lo
      so++;
      dong[ten] = /INT|REAL|NUM/i.test(String(c.type)) ? 1000 + so : /_at$/.test(ten) ? T(so) : /_date$/.test(ten) ? "2026-12-01" : `${ten}-${so}`;
    }
    const ten = Object.keys(dong);
    const kq = db.prepare(`INSERT INTO "${b}" (${ten.map((t) => `"${t}"`).join(", ")}) VALUES (${ten.map(() => "?").join(", ")})`).run(...ten.map((t) => dong[t]!));
    const khoa = cot.get(b)!.filter((c) => c.pk).map((c) => String(c.name));
    const day = (khoa.length > 0 && khoa.every((k) => k in dong)
      ? db.prepare(`SELECT * FROM "${b}" WHERE ${khoa.map((k) => `"${k}" IS ?`).join(" AND ")}`).get(...khoa.map((k) => dong[k]!))
      : db.prepare(`SELECT * FROM "${b}" WHERE rowid = ?`).get(kq.lastInsertRowid)) as Dong;
    daGieo.get(b)!.push(day);
    return day;
  };

  // Cha trước con trên TOÀN lược đồ (không có vòng khoá ngoại giữa các bảng; có thì dừng ở đây cho người sửa bộ gieo).
  const conLai = new Set(bang);
  while (conLai.size > 0) {
    const ra = [...conLai].filter((b) => khoaNgoai.get(b)!.every((f) => f.table === b || !conLai.has(String(f.table)))).sort();
    assert.ok(ra.length > 0, `vòng khoá ngoại: ${[...conLai].join(", ")}`);
    for (const b of ra) { for (let i = 0; i < soDong; i++) them(b); conLai.delete(b); }
  }

  // ---- Dòng có nghĩa (Xong khi mục 6 của ADR) ----
  const don = daGieo.get("orders")!;
  db.prepare("UPDATE orders SET status = 'confirmed' WHERE id = ?").run(don[0]!.id!); // đơn đã xác nhận, có phiếu thu và công nợ (do lượt gieo chung)
  db.prepare("UPDATE orders SET status = 'cancelled' WHERE id = ?").run(don[1]!.id!); // đơn đã huỷ; lượt gieo chung cũng cho nó một dòng ord_order_trash («Dữ liệu đã xoá»)
  const donNhap = them("orders", { status: "draft" });
  // Công nợ nguồn chuyến: tiền thuê xe phải trả đối tác, không gắn đơn.
  const noChuyen = them("bil_debt_line", { order_id: null, order_service_id: null, receipt_id: null, trip_id: daGieo.get("vc_trip")![0]!.id! });
  // Vé: đang cấp đã mở ảnh, đang cấp chưa mở, còn trong kho, đã huỷ từ trước, và vé từng cấp đã trả về kho.
  const lo = them("vdt_batch", { status: "ACTIVE", source: "HANG_NGOAI" });
  const ve = (ghiDe: Dong): Dong => them("vdt_ticket", { batch_id: lo.id!, valid_from: "2026-12-01", valid_to: "2026-12-31", byte_size: 2048, content_kind: "image/jpeg", stored_at: T(1), ...ghiDe });
  const phanBo = (veId: GiaTri, ghiDe: Dong = {}): Dong => them("vdt_allocation", { ticket_id: veId, order_id: don[0]!.id!, pax_group: "ADULT", allocated_at: T(2), ...ghiDe });
  const veDaMo = ve({ status: "ALLOCATED", ticket_code: "VE-DA-MO", content_hash: "bam-ve-da-mo" });
  const pbDaMo = phanBo(veDaMo.id!, { slot_no: 1, revealed_at: T(5) });
  const veChuaMo = ve({ status: "ALLOCATED", ticket_code: "VE-CHUA-MO", content_hash: "bam-ve-chua-mo" });
  phanBo(veChuaMo.id!, { slot_no: 2 });
  const veTrongKho = ve({ status: "AVAILABLE" });
  const veHuyCu = ve({ status: "VOID", purged_at: T(3) });
  const veDaTra = ve({ status: "AVAILABLE" });
  phanBo(veDaTra.id!, { slot_no: 3, released_at: T(4), release_reason: "DON_HUY" });
  them("vdt_scan", { ticket_id: veDaMo.id!, allocation_id: pbDaMo.id!, order_id: don[0]!.id!, ket_qua: "DA_TINH", scanned_at: T(6) }); // lượt quét ở cổng
  // Nhật ký: dòng gắn đơn (lượt gieo chung), dòng đi đôi sự kiện chuyến (R-VC-6: cùng id), và hai dòng phải giữ.
  const nkDon = daGieo.get("audit_log")![0]!;
  const nkChuyen = them("audit_log", { id: daGieo.get("vc_trip_event")![0]!.id!, order_id: null, action: "trip_started" });
  const nkKhac = them("audit_log", { order_id: null, action: "staff_updated" });
  const nkHoaHong = them("audit_log", { order_id: null, action: "commission_rule_created", target_type: "commission_rule", target_id: daGieo.get("prc_commission_rule")![0]!.id! });
  // Sổ soát «tự ghi»: dòng đi theo nhật ký bị xoá (không mang mã đơn) phải mất; dòng đi theo nhật ký được giữ phải còn.
  const soatMat = them("bil_soat_tu_ghi", { audit_id: nkDon.id!, order_id: null });
  const soatGiu = them("bil_soat_tu_ghi", { audit_id: nkKhac.id!, order_id: null });
  // Vé hỗ trợ có liên kết đơn và mã đơn trong ngữ cảnh.
  const veHoTro = them("fbk_ticket", { order_id: don[0]!.id!, order_code: "TD-0812-0001", context: JSON.stringify({ orderCode: "TD-0812-0001", trang: "don-hang" }) });
  // «Cấp cho đối tác tự đăng ký» có dòng không trỏ tới cấp nào («Theo cấp của vai trò»): cũng xoá (Đ1 mục 7).
  them("prc_signup_tier_policy", { tier_code: null });

  db.exec("PRAGMA ignore_check_constraints = OFF");
  for (const sql of trigger) db.exec(sql);
  return {
    donXacNhan: String(don[0]!.id), donNhap: String(donNhap.id), noChuyen: String(noChuyen.id), lo: String(lo.id),
    veDaMo: String(veDaMo.id), veChuaMo: String(veChuaMo.id), veTrongKho: String(veTrongKho.id), veHuyCu: String(veHuyCu.id), veDaTra: String(veDaTra.id),
    nkDon: String(nkDon.id), nkChuyen: String(nkChuyen.id), nkKhac: String(nkKhac.id), nkHoaHong: String(nkHoaHong.id),
    soatMat: String(soatMat.audit_id), soatGiu: String(soatGiu.audit_id), veHoTro: String(veHoTro.id),
  };
}

// Dựng lược đồ (khoảng 2,5 giây) và gieo MỘT lần, cất ra tệp; mỗi bài mở một bản chép riêng.
let thuMucTam = "";
let tepGoc = "";
let luocDoGoc: string[] = [];
let moc: Moc = {};
let nhatKyCoSan: string[] = []; // dòng nhật ký do chính các migration chèn (không gắn đơn): phải còn nguyên
let soBan = 0;
before(() => {
  thuMucTam = mkdtempSync(join(tmpdir(), "tourdao-xoa-lan-hai-"));
  tepGoc = join(thuMucTam, "goc.sqlite");
  const db = dungLuocDo() as DatabaseSync;
  luocDoGoc = luocDo(db);
  nhatKyCoSan = moiDong(db, "SELECT id FROM audit_log WHERE order_id IS NULL").map((r) => String(r.id));
  moc = gieo(db);
  assert.deepEqual(luocDo(db), luocDoGoc, "bộ gieo phải đặt lại mọi trigger nguyên văn");
  assert.deepEqual(moiDong(db, "PRAGMA foreign_key_check"), [], "dữ liệu gieo phải sạch khoá ngoại");
  db.exec(`VACUUM INTO '${tepGoc.replaceAll("'", "''")}'`);
  dbSinh = db; // lược đồ của nó giống hệt lược đồ gốc (vừa so ở trên)
});
after(() => { dbSinh.close(); rmSync(thuMucTam, { recursive: true, force: true }); });
const moBan = (): DatabaseSync => {
  const tep = join(thuMucTam, `ban-${++soBan}.sqlite`);
  copyFileSync(tepGoc, tep);
  return new DatabaseSync(tep);
};
/** Trần đúng bằng số đang có của bản gieo (ca biên: bằng trần thì vẫn chạy). */
const tranDung = (db: DatabaseSync): Tran => Object.fromEntries(Object.entries(CHOT as Record<string, string>).map(([k, b]) => [k, dem(db, b)]));

test("chỉ nằm ngoài migrations/: chuỗi migration thường không có tệp xoá này", () => {
  assert.ok(!readdirSync(join(GOC_KHO, "migrations")).some((t) => /xoa_don_thu|xoa_du_lieu_thu|don_du_lieu_thu/.test(t)));
  assert.deepEqual(readdirSync(join(THU_MUC_XOA as string, "migrations")), [TEN_TEP]);
});

test("danh sách bảng đúng Phụ lục ADR-0245 (cộng dấu «đã xoá» của chuyến — ADR-0267, dòng duyệt trả sau — ADR-0273): 63 bảng theo khoá ngoại và 3 bảng gắn bằng mã", () => {
  const { bangXoa } = sinh(TRAN_LON);
  assert.equal(BANG_D1.length, 68); // + ord_purge_ticket, ord_purge_log (ADR-0288, 0243): trỏ orders bằng khoá ngoại
  // // + ord_credit_approval (dòng duyệt trả sau của đơn — ADR-0273, migration 0239): bảng con của đơn theo khoá ngoại
  assert.deepEqual([...bangXoa].sort(), [...BANG_D1].sort());
});

test("mọi bảng có khoá ngoại trỏ về bảng bị xoá đều nằm trong danh sách, và xoá con trước cha", () => {
  const db = moBan();
  const { bangXoa: xoa, sql } = sinh(TRAN_LON);
  for (const b of tenBang(db)) {
    for (const f of moiDong(db, `PRAGMA foreign_key_list("${b}")`)) {
      const cha = String(f.table);
      if (!xoa.includes(cha)) continue;
      assert.ok(xoa.includes(b), `${b} trỏ về ${cha} nhưng không được xoá`);
      if (b !== cha) assert.ok(xoa.indexOf(b) < xoa.indexOf(cha), `${b} phải xoá trước ${cha}`);
    }
  }
  // Thứ tự KHÔNG do khoá ngoại: sổ soát đọc nhật ký, nhật ký đọc sự kiện chuyến, nên phải xoá theo đúng chiều đó.
  assert.ok(xoa.indexOf("bil_soat_tu_ghi") < xoa.indexOf("audit_log") && xoa.indexOf("audit_log") < xoa.indexOf("vc_trip_event"));
  assert.deepEqual([...sql.matchAll(/^DELETE FROM (\w+)/gm)].map((m) => m[1]), xoa, "mỗi bảng đúng một câu xoá, theo thứ tự đã tính");
  db.close();
});

test("phần giữ lại (Đ2) không có câu xoá nào; hai bảng xoá một phần có điều kiện đúng", () => {
  const { bangXoa, sql } = sinh(TRAN_LON);
  for (const b of PHAI_GIU) assert.ok(!bangXoa.includes(b), `${b} phải được giữ`);
  assert.match(sql, /^DELETE FROM audit_log WHERE order_id IS NOT NULL OR id IN \(SELECT id FROM vc_trip_event\);$/m);
  assert.match(sql, /^DELETE FROM bil_soat_tu_ghi WHERE order_id IS NOT NULL OR audit_id IN \(SELECT id FROM audit_log WHERE order_id IS NOT NULL OR id IN \(SELECT id FROM vc_trip_event\)\);$/m);
  for (const b of BANG_D1.filter((x) => !MOT_PHAN.includes(x))) assert.match(sql, new RegExp(`^DELETE FROM ${b};$`, "m"), `${b} phải xoá hết`);
  assert.ok(!/\b(DROP|ALTER)\s+TABLE\b|\bDROP\s+(VIEW|INDEX)\b|\bINSERT\b/i.test(sql), "tệp không đổi cấu trúc và không chèn dòng nào");
});

test("chỉ gỡ trigger chặn xoá của đúng các bảng bị dọn (cộng trigger canh dấu mở ảnh), và đặt lại đủ", () => {
  const db = moBan();
  const { sql, trigger, bangXoa } = sinh(TRAN_LON);
  const chanXoa = moiDong(db, "SELECT name, tbl_name, sql FROM sqlite_master WHERE type = 'trigger'")
    .filter((t) => bangXoa.includes(String(t.tbl_name)) && /^CREATE\s+TRIGGER\s+\S+\s+(BEFORE\s+|AFTER\s+)?DELETE\b/i.test(String(t.sql))).map((t) => String(t.name));
  assert.deepEqual([...trigger].sort(), [...chanXoa, "vdt_ticket_opened_guard"].sort());
  assert.deepEqual([...sql.matchAll(/^DROP TRIGGER (\w+);$/gm)].map((m) => m[1]).sort(), [...trigger].sort());
  assert.deepEqual([...sql.matchAll(/^CREATE TRIGGER (\w+)/gm)].map((m) => m[1]).sort(), [...trigger].sort());
  // Thứ tự trong tệp: chốt chặn → gỡ trigger → sửa vé / vé hỗ trợ → xoá → đặt lại trigger.
  const viTri = (mau: RegExp, cuoi = false): number => { const m = [...sql.matchAll(mau)]; assert.ok(m.length > 0, String(mau)); return m[cuoi ? m.length - 1 : 0]!.index; };
  assert.ok(viTri(new RegExp(DAU_CHOT as string, "g"), true) < viTri(/^DROP TRIGGER/gm));
  assert.ok(viTri(/^DROP TRIGGER/gm, true) < viTri(/^UPDATE /gm));
  assert.ok(viTri(/^UPDATE /gm, true) < viTri(/^DELETE FROM/gm));
  assert.ok(viTri(/^DELETE FROM/gm, true) < viTri(/^CREATE TRIGGER/gm));
  db.close();
});

test("gieo mọi bảng rồi chạy: bảng Đ1 về 0, bảng Đ2 nguyên từng dòng, khoá ngoại sạch, lược đồ giống hệt", () => {
  const db = moBan();
  const bang = tenBang(db);
  for (const b of BANG_D1) assert.ok(dem(db, b) > 0, `bài kiểm phải gieo ${b}`);
  for (const b of PHAI_GIU) assert.ok(dem(db, b) > 0, `bài kiểm phải gieo bảng giữ ${b}`);
  const giu = bang.filter((b) => !BANG_D1.includes(b));
  assert.equal(giu.length + BANG_D1.length, bang.length);
  const truoc = new Map(giu.map((b) => [b, noiDung(db, b)]));
  // Trước khi chạy, trigger đang chặn thật: đơn đã xác nhận và phiếu thu không xoá được.
  assert.throws(() => db.prepare("DELETE FROM orders WHERE id = ?").run(moc.donXacNhan!), /order_frozen/);
  db.exec("SAVEPOINT ve"); // bộ gieo đặt dòng ở MỌI bảng, kể cả vé xoá (0243): bỏ vé rồi mới đo trigger chặn
  for (const t of ["ord_purge_ticket_close_when_done"]) db.exec(`DROP TRIGGER "${t}"`);
  db.exec("DELETE FROM ord_purge_ticket");
  assert.throws(() => db.exec("DELETE FROM bil_payment_receipt"), /bil_append_only|không xoá/);
  db.exec("ROLLBACK TO ve; RELEASE ve");

  db.exec(sinh(tranDung(db)).sql);

  for (const b of BANG_D1.filter((x) => !MOT_PHAN.includes(x))) assert.equal(dem(db, b), 0, `${b} phải về 0`);
  for (const b of giu.filter((x) => !BI_SUA.includes(x))) assert.deepEqual(noiDung(db, b), truoc.get(b), `${b} phải nguyên từng dòng`);
  for (const b of BI_SUA) assert.equal(dem(db, b), truoc.get(b)!.length, `${b} giữ đủ số dòng`);
  assert.deepEqual(moiDong(db, "PRAGMA foreign_key_check"), [], "không dòng nào trỏ vào chỗ trống");
  assert.deepEqual(luocDo(db), luocDoGoc, "mọi trigger, bảng, view, chỉ mục trước và sau giống hệt");
  db.close();
});

test("nhật ký chỉ mất dòng gắn đơn và dòng đi đôi sự kiện chuyến; sổ soát chỉ mất dòng đi theo nhật ký bị xoá; vé hỗ trợ chỉ bỏ liên kết", () => {
  const db = moBan();
  db.exec(sinh(tranDung(db)).sql);
  assert.deepEqual(moiDong(db, "SELECT id FROM audit_log ORDER BY id").map((r) => r.id), [...nhatKyCoSan, moc.nkKhac, moc.nkHoaHong].sort(), "giữ nhật ký không gắn đơn, kể cả dòng về mức hoa hồng đã xoá");
  for (const id of [moc.nkDon, moc.nkChuyen]) assert.equal(db.prepare("SELECT count(*) AS n FROM audit_log WHERE id = ?").get(id!)!.n, 0, `nhật ký ${id} phải mất`);
  assert.deepEqual(moiDong(db, "SELECT audit_id FROM bil_soat_tu_ghi").map((r) => r.audit_id), [moc.soatGiu]);
  const v = db.prepare("SELECT order_id, order_code, context FROM fbk_ticket WHERE id = ?").get(moc.veHoTro!) as Dong;
  assert.deepEqual({ ...v }, { order_id: null, order_code: null, context: JSON.stringify({ trang: "don-hang" }) });
  db.close();
});

test("vé: đang cấp sang huỷ không về kho, vé đã mở ảnh giữ dấu mở nên không nhập lại được, vé trong kho nguyên vẹn", () => {
  const db = moBan();
  const veTruoc = (id: string): Dong => db.prepare("SELECT * FROM vdt_ticket WHERE id = ?").get(id) as Dong;
  const khoTruoc = { ...veTruoc(moc.veTrongKho!) }, traTruoc = { ...veTruoc(moc.veDaTra!) }, huyTruoc = { ...veTruoc(moc.veHuyCu!) };
  db.exec(sinh(tranDung(db)).sql);

  const daMo = veTruoc(moc.veDaMo!), chuaMo = veTruoc(moc.veChuaMo!);
  assert.equal(daMo.status, "VOID");
  assert.equal(daMo.opened_at, T(5), "dấu mở = lúc khách mở ảnh");
  assert.ok(daMo.purged_at !== null, "có dấu thu hồi để việc định kỳ dọn ảnh sau hạn lưu");
  assert.equal(chuaMo.status, "VOID");
  assert.equal(chuaMo.opened_at, null);
  assert.deepEqual({ ...veTruoc(moc.veTrongKho!) }, khoTruoc, "vé chưa cấp không bị đụng");
  assert.deepEqual({ ...veTruoc(moc.veDaTra!) }, traTruoc, "vé đã trả về kho (chưa ai mở) vẫn là vé trong kho");
  assert.deepEqual({ ...veTruoc(moc.veHuyCu!) }, huyTruoc, "vé đã huỷ từ trước giữ nguyên dấu cũ");
  for (const b of PHU_LUC.ve) assert.equal(dem(db, b), 0);
  assert.equal(dem(db, "vdt_ticket"), 2 + 5, "không vé nào bị xoá");

  // Trigger đã về chỗ: vé đã mở ảnh không nhập lại được; vé chưa mở thì rút được rồi nhập lại được (đường «huỷ lô chưa cấp» của Nền tảng).
  const nhap = (id: string, ma: string, bam: string): void => {
    db.prepare("INSERT INTO vdt_ticket (id, batch_id, ticket_code, valid_from, valid_to, storage_key, content_kind, byte_size, content_hash, status, created_at, updated_at) VALUES (?, ?, ?, '2026-12-01', '2026-12-31', ?, 'image/jpeg', 2048, ?, 'AVAILABLE', ?, ?)")
      .run(id, moc.lo!, ma, `kho/${id}`, bam, T(30), T(30));
  };
  assert.throws(() => nhap("ve-nhap-lai-1", "VE-DA-MO", "bam-khac"), /không nhập lại được/);
  assert.throws(() => nhap("ve-nhap-lai-2", "VE-CHUA-MO", "bam-ve-chua-mo"), /UNIQUE/, "chưa rút thì mã vé còn bị giữ");
  db.prepare("UPDATE vdt_ticket SET withdrawn_at = ?, purged_at = COALESCE(purged_at, ?) WHERE id = ?").run(T(31), T(31), moc.veChuaMo!);
  nhap("ve-nhap-lai-2", "VE-CHUA-MO", "bam-ve-chua-mo");
  assert.throws(() => db.prepare("UPDATE vdt_ticket SET opened_at = NULL WHERE id = ?").run(moc.veDaMo!), /vdt_one_way/, "trigger canh dấu mở đã được đặt lại");
  db.close();
});

test("sau khi chạy, trigger chặn xoá lại chặn như trước", () => {
  const db = moBan();
  db.exec(sinh(tranDung(db)).sql);
  db.exec(`INSERT INTO prc_rate_tier (code, name, name_key, created_at, updated_at) VALUES ('CAP_MOI', 'Cấp nhập lại', 'cap nhap lai', '${T(40)}', '${T(40)}')`);
  assert.throws(() => db.exec("DELETE FROM prc_rate_tier"), /prc_append_only/);
  assert.throws(() => db.exec("DELETE FROM audit_log"), /không xoá|append_only|no_delete/);
  db.close();
});

test("chốt chặn: một trong sáu số đếm vượt trần thì dừng trước câu đầu tiên, không gỡ trigger, không xoá dòng nào", () => {
  const db = moBan();
  const dung = tranDung(db);
  assert.deepEqual(Object.keys(dung).sort(), ["cap", "chuyen", "don", "muc_hoa_hong", "phieu_thu", "ve_da_cap"]);
  const bang = tenBang(db);
  const truoc = new Map(bang.map((b) => [b, noiDung(db, b)]));
  for (const loai of Object.keys(dung)) {
    assert.ok(dung[loai]! > 0, `bài kiểm phải gieo ${loai}`);
    assert.throws(() => db.exec(sinh({ ...dung, [loai]: dung[loai]! - 1 }).sql), new RegExp(`${DAU_CHOT as string}.*${loai}`), `chốt ${loai} phải chặn`);
    assert.deepEqual(luocDo(db), luocDoGoc, `chốt ${loai}: không trigger nào bị gỡ`);
    for (const b of bang) assert.deepEqual(noiDung(db, b), truoc.get(b), `chốt ${loai}: ${b} không đổi`);
  }
  db.close();
});

test("máy sinh từ chối trần thiếu hoặc không phải số nguyên không âm", () => {
  assert.throws(() => sinhTepXoa({ tran: { ...TRAN_LON, don: undefined }, db: dbSinh }), /thiếu trần don/);
  assert.throws(() => sinhTepXoa({ tran: { ...TRAN_LON, cap: -1 }, db: dbSinh }), /thiếu trần cap/);
  assert.throws(() => sinhTepXoa({ tran: { ...TRAN_LON, chuyen: "12; DROP" }, db: dbSinh }), /thiếu trần chuyen/);
});

test("tệp đã lưu trong kho khớp đúng máy sinh trên lược đồ hiện tại", () => {
  const daLuu = readFileSync(join(THU_MUC_XOA as string, "migrations", TEN_TEP as string), "utf8");
  assert.equal(daLuu, sinh(docTran(daLuu) as Tran).sql, "có migration mới hoặc sửa máy sinh: chạy lại sinh-tep-xoa.mjs với đúng trần đang ghi trong tệp");
});

// ---- Ba lệnh chỉ đọc cho chủ dự án (scripts/xoa-don-thu-lan-hai/doc.mjs) ----
interface LanDem { luc: string; chot: Tran; bang: Record<string, number>; luocDo: Record<string, string | number> }
const docTrong = (db: DatabaseSync) => (sql: string): Dong[][] => (chiDoc(sql) as string).split(";").map((c) => c.trim()).filter(Boolean).map((c) => moiDong(db, c));
const dem6 = (db: DatabaseSync): LanDem => chupDem(docTrong(db), "thử") as LanDem;

test("lệnh chỉ đọc: mọi câu là SELECT, chạy được trên lược đồ đầy đủ; câu khác bị chặn trước khi gửi", () => {
  const db = moBan();
  const moiCau = [CAU_CHOT, CAU_LUOC_DO, CAU_RA_DON_GOM, CAU_RA_DON_TUNG_DON, ...(CAU_KHOA_ANH as string[]), ...(cauDemBang(tenBang(db)) as string[])] as string[];
  for (const c of moiCau) {
    assert.match(c, /^SELECT\b/);
    assert.ok(!/\b(UNION|INTERSECT|EXCEPT)\b/i.test(c), `không dùng câu ghép (D1 đặt trần thấp cho số vế): ${c.slice(0, 60)}`);
    assert.doesNotThrow(() => docTrong(db)(c), c.slice(0, 60));
  }
  for (const xau of ["DELETE FROM orders", "SELECT 1; DROP TABLE orders", "UPDATE orders SET total = 0", "PRAGMA foreign_keys = OFF", "SELECT 1; INSERT INTO staff DEFAULT VALUES"]) assert.throws(() => chiDoc(xau), /chỉ được gửi câu SELECT/, xau);
  db.close();
});

test("lệnh rà đơn: có bên đặt, người lập, tên khách; KHÔNG có số điện thoại hay email", () => {
  const db = moBan();
  const don = moiDong(db, "SELECT customer_phone, customer_email FROM orders");
  db.prepare("UPDATE orders SET customer_email = 'khach@example.com' WHERE id = ?").run(moc.donNhap!); // cột cho phép trống nên lượt gieo để trống
  const [gom, tung] = docTrong(db)(`${CAU_RA_DON_GOM as string}; ${CAU_RA_DON_TUNG_DON as string}`) as [Dong[], Dong[]];
  assert.equal(tung.length, dem(db, "orders"));
  assert.equal(gom.reduce((n, r) => n + Number(r.so_don), 0), tung.length);
  assert.deepEqual(Object.keys(tung[0]!), ["ma_don", "ngay_lap", "ngay_di", "trang_thai", "tong_tien", "so_phieu_thu", "da_xoa", "ben_dat", "ten_khach", "nguoi_lap"]);
  assert.ok(tung.some((r) => r.da_xoa === 1), "đơn đang ở «Dữ liệu đã xoá» vẫn được liệt kê");
  const chu = JSON.stringify([gom, tung]);
  for (const r of don) assert.ok(!chu.includes(String(r.customer_phone)), "không in số điện thoại");
  assert.ok(!chu.includes("khach@example.com"), "không in email");
  db.close();
});

test("lệnh đếm: so trước và sau khi xoá thì khớp; chưa xoá, hoặc một bảng giữ lại bị đụng, thì báo lệch", () => {
  const db = moBan();
  const truoc = dem6(db);
  assert.deepEqual({ ...truoc.chot }, tranDung(db), "sáu số của lệnh đếm đúng là sáu số chốt chặn so");
  const { sql, bangXoa } = sinh(truoc.chot);
  assert.ok((soSanh(truoc, dem6(db), bangXoa) as string[]).length > 6, "chưa chạy xoá: phải báo lệch");
  db.exec(sql);
  assert.deepEqual(soSanh(truoc, dem6(db), bangXoa), [], "sau khi chạy: phần xoá về 0, phần giữ nguyên số dòng, lược đồ giống hệt");
  // Một bảng giữ lại mất một dòng, hoặc một trigger không được đặt lại: lệnh đếm phải thấy.
  db.exec("DROP TRIGGER orders_no_delete");
  assert.match((soSanh(truoc, dem6(db), bangXoa) as string[]).join(" | "), /lược đồ đổi/);
  db.exec("DELETE FROM ord_xac_nhan_phi_gac WHERE rowid = (SELECT min(rowid) FROM ord_xac_nhan_phi_gac)");
  assert.match((soSanh(truoc, dem6(db), bangXoa) as string[]).join(" | "), /bảng giữ lại ord_xac_nhan_phi_gac đổi từ 2 thành 1 dòng/);
  db.close();
});

test("lệnh xuất khoá ảnh: đủ khoá của ảnh bàn giao, ảnh biên lai, ảnh khoản nộp còn trong kho", () => {
  const db = moBan();
  const khoa = docTrong(db)((CAU_KHOA_ANH as string[]).join("; ")).flat();
  assert.equal(khoa.length, 2 * dem(db, "abg_photo") + dem(db, "bil_receipt_proof") + dem(db, "bil_remittance_proof"));
  assert.deepEqual([...new Set(khoa.map((r) => r.kho))].sort(), ["tourdao-sales-anh-ban-giao", "tourdao-sales-bien-lai"]);
  db.close();
});
