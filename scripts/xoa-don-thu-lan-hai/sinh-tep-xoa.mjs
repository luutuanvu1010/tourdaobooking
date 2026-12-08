// Sinh migrations/0001_xoa_don_thu_lan_hai_adr_0245.sql từ lược đồ thật (ADR-0245 Đ3). Tệp xoá KHÔNG viết tay danh sách bảng.
// Chạy từ gốc kho, sau khi chủ dự án đã đếm (README.md cùng thư mục):
//   node --experimental-sqlite --no-warnings scripts/xoa-don-thu-lan-hai/sinh-tep-xoa.mjs don=N phieu_thu=N chuyen=N ve_da_cap=N muc_hoa_hong=N cap=N
// Tệp đang lưu trong kho mang trần 0 («chốt đóng»): lỡ chạy lên một cơ sở dữ liệu còn đơn thì dừng ngay ở câu đầu tiên.
// Bài kiểm: src/xoa-don-thu-lan-hai.test.ts (gọi thẳng `sinhTepXoa` trên lược đồ đầy đủ, và so tệp đã lưu với kết quả máy sinh).
import { DatabaseSync } from "node:sqlite";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const THU_MUC_XOA = dirname(fileURLToPath(import.meta.url));
const GOC_KHO = join(THU_MUC_XOA, "..", "..");
export const TEN_TEP = "0001_xoa_don_thu_lan_hai_adr_0245.sql";

/** Sáu số của chốt chặn (ADR-0245 Đ3): loại → bảng đếm. Chủ đếm bằng lệnh ở README, AI đặt đúng số đó làm trần. */
export const CHOT = { don: "orders", phieu_thu: "bil_payment_receipt", chuyen: "vc_trip", ve_da_cap: "vdt_allocation", muc_hoa_hong: "prc_commission_rule", cap: "prc_rate_tier" };
const NHAN_CHOT = { don: "đơn", phieu_thu: "phiếu thu", chuyen: "chuyến xe", ve_da_cap: "vé đã cấp", muc_hoa_hong: "mức hoa hồng", cap: "cấp độ đại lý" };
/** Chữ mở đầu thông báo lỗi của chốt chặn; README bảo chủ nhận ra ca «chốt chặn dừng» bằng đúng chữ này. */
export const DAU_CHOT = "CHOT_CHAN_ADR_0245";

/** Gốc lần theo khoá ngoại: đơn, chuyến, lịch hẹn chặng, vé đã cấp (Đ1 mục 1–4) và hoa hồng, cấp (Đ1 mục 7). */
export const GOC = ["orders", "vc_trip", "vc_leg_appt_ack", "vdt_allocation", "vdt_guest_link", "prc_commission_rule", "prc_rate_tier", "prc_role_tier", "prc_party_tier"];
/** Gắn đơn bằng MÃ, không khoá ngoại, nên máy không tự lần ra (Phụ lục ADR-0245): sổ tin nhắc Trả sau, ảnh bàn giao, sổ yêu cầu xoá ảnh. */
export const THEM_TAY = ["bil_credit_reminder", "abg_photo", "abg_erasure_request"];
const DONG_BI_XOA_CUA_NHAT_KY = "order_id IS NOT NULL OR id IN (SELECT id FROM vc_trip_event)";
/** Bảng chỉ xoá MỘT PHẦN. Nhật ký: dòng gắn đơn và dòng cùng id với sự kiện chuyến (R-VC-6). Sổ soát «tự ghi»: dòng gắn đơn và dòng đi theo nhật ký bị xoá. */
const MOT_PHAN = {
  audit_log: DONG_BI_XOA_CUA_NHAT_KY,
  bil_soat_tu_ghi: `order_id IS NOT NULL OR audit_id IN (SELECT id FROM audit_log WHERE ${DONG_BI_XOA_CUA_NHAT_KY})`,
};
/** Thứ tự KHÔNG do khoá ngoại, [xoá trước, xoá sau]: điều kiện của sổ soát đọc nhật ký, điều kiện của nhật ký đọc sự kiện chuyến. */
const TRUOC_SAU = [["bil_soat_tu_ghi", "audit_log"], ["audit_log", "vc_trip_event"]];
/** Trigger canh dấu mở ảnh của vé: bình thường dấu chỉ ghi cho vé đã rút; ở đây phải ghi cho vé đang cấp trước khi xoá phân bổ (ADR-0158 Đ1 mục 4). */
const TRIGGER_DAU_MO = "vdt_ticket_opened_guard";
const LA_TRIGGER_XOA = /^CREATE\s+TRIGGER\s+\S+\s+(BEFORE\s+|AFTER\s+)?DELETE\b/i;
/** Khuôn duy nhất được phép gỡ: thân chỉ có MỘT câu RAISE(ABORT). Trigger có việc khác (ghi sang bảng khác…) thì dừng cho người xem, không lặng lẽ gỡ. */
const CHI_CHAN = /\bBEGIN\s+SELECT\s+RAISE\s*\(\s*ABORT\s*,\s*'[^']*'\s*\)\s*;\s*END\s*;?\s*$/i;

/** Lược đồ đầy đủ: mọi tệp `migrations/*.sql` theo thứ tự tên, trong một cơ sở dữ liệu trong bộ nhớ. */
export function dungLuocDo(thuMuc = join(GOC_KHO, "migrations")) {
  const db = new DatabaseSync(":memory:");
  for (const t of readdirSync(thuMuc).filter((t) => t.endsWith(".sql")).sort()) db.exec(readFileSync(join(thuMuc, t), "utf8"));
  return db;
}

/** Đọc sáu trần đang ghi trong một tệp xoá đã sinh. */
export function docTran(sql) {
  return Object.fromEntries(Object.entries(CHOT).map(([k, b]) => {
    const m = new RegExp(`\\(SELECT count\\(\\*\\) FROM ${b}\\) > (\\d+);`).exec(sql);
    if (!m) throw new Error(`tệp xoá thiếu chốt ${k}`);
    return [k, Number(m[1])];
  }));
}

/**
 * Sinh nội dung tệp xoá. `tran`: sáu số nguyên không âm theo khoá của CHOT. `db`: lược đồ để dò (mặc định dựng từ `migrations/`).
 * Trả { sql, bangXoa (đúng thứ tự xoá), trigger (tên các trigger bị gỡ rồi đặt lại) }. Không đọc và không ghi cơ sở dữ liệu nào ngoài `db` trong bộ nhớ.
 */
export function sinhTepXoa({ tran, db = dungLuocDo() }) {
  for (const k of Object.keys(CHOT)) if (!Number.isSafeInteger(tran?.[k]) || tran[k] < 0) throw new Error(`thiếu trần ${k} (số nguyên không âm)`);

  const bang = db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all().map((r) => r.name).filter((n) => !n.startsWith("sqlite_") && !n.startsWith("_cf_") && n !== "d1_migrations");
  for (const b of [...GOC, ...THEM_TAY, ...Object.keys(MOT_PHAN), "vdt_ticket", "fbk_ticket"]) if (!bang.includes(b)) throw new Error(`lược đồ không có bảng ${b}`);
  const cha = new Map(bang.map((b) => [b, db.prepare(`PRAGMA foreign_key_list("${b}")`).all().map((f) => f.table)]));
  const tap = new Set([...GOC, ...THEM_TAY]);
  for (let doi = true; doi; ) {
    doi = false;
    for (const [b, c] of cha) if (!tap.has(b) && c.some((x) => tap.has(x))) { tap.add(b); doi = true; }
  }
  for (const b of Object.keys(MOT_PHAN)) if (!tap.has(b)) throw new Error(`${b} không còn trỏ về phần bị xoá: xem lại điều kiện xoá một phần`);

  // Con trước cha: một bảng chỉ ra khỏi hàng khi không còn bảng nào trong tập phải xoá trước nó.
  const xoaSau = new Map([...tap].map((b) => [b, new Set(cha.get(b).filter((c) => c !== b && tap.has(c)))]));
  for (const [truoc, sau] of TRUOC_SAU) xoaSau.get(truoc).add(sau);
  const thuTu = [];
  const conLai = new Set(tap);
  while (conLai.size) {
    const ra = [...conLai].filter((b) => ![...conLai].some((x) => x !== b && xoaSau.get(x).has(b))).sort();
    if (!ra.length) throw new Error("vòng khoá ngoại: " + [...conLai].join(","));
    for (const b of ra) { thuTu.push(b); conLai.delete(b); }
  }

  const trigger = db.prepare("SELECT name, tbl_name, sql FROM sqlite_master WHERE type = 'trigger' ORDER BY name").all()
    .filter((t) => (tap.has(t.tbl_name) && LA_TRIGGER_XOA.test(t.sql)) || t.name === TRIGGER_DAU_MO);
  if (!trigger.some((t) => t.name === TRIGGER_DAU_MO)) throw new Error(`lược đồ không có trigger ${TRIGGER_DAU_MO}`);
  for (const t of trigger) if (!CHI_CHAN.test(t.sql)) throw new Error(`trigger ${t.name} không chỉ là một câu chặn: xem tay trước khi cho gỡ`);

  const BAY_GIO = "strftime('%Y-%m-%dT%H:%M:%fZ', 'now')";
  const dong = [
    "-- Xoá MỘT LẦN toàn bộ đơn hàng thử, kể cả đơn đã có tiền, cùng mức hoa hồng và cấp độ đại lý (ADR-0245). Tệp SINH MÁY bằng sinh-tep-xoa.mjs; không sửa tay.",
    "-- Chỉ chủ dự án chạy, theo README.md ở thư mục cha. Tệp này nằm NGOÀI migrations/ của Nền tảng: không lọt vào bộ kiểm hay lần triển khai nào.",
    `-- Chốt chặn: một loại có nhiều dòng hơn số chủ đã đếm thì câu SELECT tương ứng ném lỗi «bad JSON path: '${DAU_CHOT} …'» và tệp dừng TRƯỚC mọi câu gỡ trigger, sửa hay xoá.`,
    "-- Câu chốt không tạo bảng tạm, nên dừng ở đây không để lại gì trong cơ sở dữ liệu.",
  ];
  for (const [k, b] of Object.entries(CHOT)) dong.push(`SELECT json_extract('{}', '${DAU_CHOT} ${k}: số ${NHAN_CHOT[k]} nhiều hơn số đã đếm, chưa xoá gì') WHERE (SELECT count(*) FROM ${b}) > ${tran[k]};`);
  dong.push("", "PRAGMA defer_foreign_keys = ON;", "", `-- Gỡ ${trigger.length} trigger; đặt lại nguyên văn ở cuối tệp.`);
  for (const t of trigger) dong.push(`DROP TRIGGER ${t.name};`);
  dong.push(
    "",
    "-- Vé đã mở ảnh có thể đã tới tay người khác: ghi dấu mở trước khi xoá phân bổ, để trigger chặn nhập lại vĩnh viễn (ADR-0245 Đ1 mục 4).",
    `UPDATE vdt_ticket SET opened_at = (SELECT max(a.revealed_at) FROM vdt_allocation a WHERE a.ticket_id = vdt_ticket.id), updated_at = ${BAY_GIO} WHERE opened_at IS NULL AND EXISTS (SELECT 1 FROM vdt_allocation a WHERE a.ticket_id = vdt_ticket.id AND a.revealed_at IS NOT NULL);`,
    "-- Vé đang cấp cho đơn chuyển sang huỷ, không về kho. Có purged_at thì việc định kỳ xoá ảnh vé trên kho sau hạn lưu.",
    `UPDATE vdt_ticket SET status = 'VOID', purged_at = COALESCE(purged_at, ${BAY_GIO}), updated_at = ${BAY_GIO} WHERE status = 'ALLOCATED';`,
    "",
    "-- Vé hỗ trợ (Góp ý / Báo lỗi) giữ lại, chỉ bỏ liên kết tới đơn sắp xoá, kể cả mã đơn trong ngữ cảnh mà màn vé đọc lại.",
    "UPDATE fbk_ticket SET order_id = NULL, order_code = NULL WHERE order_id IS NOT NULL OR order_code IS NOT NULL;",
    "UPDATE fbk_ticket SET context = json_remove(context, '$.orderCode') WHERE json_valid(context) AND json_extract(context, '$.orderCode') IS NOT NULL;",
    "",
    `-- Xoá ${thuTu.length} bảng, con trước cha. Sổ soát «tự ghi» chỉ xoá dòng gắn đơn và dòng đi theo nhật ký bị xoá; nhật ký chỉ xoá dòng gắn đơn và dòng cùng id với sự kiện chuyến (R-VC-6).`,
  );
  for (const b of thuTu) dong.push(b in MOT_PHAN ? `DELETE FROM ${b} WHERE ${MOT_PHAN[b]};` : `DELETE FROM ${b};`);
  dong.push("", "-- Đặt lại trigger nguyên văn (bài src/xoa-don-thu-lan-hai.test.ts so toàn bộ lược đồ trước và sau).");
  for (const t of trigger) dong.push(t.sql.trim().replace(/;?$/, ";"));
  return { sql: dong.join("\n") + "\n", bangXoa: thuTu, trigger: trigger.map((t) => t.name) };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const tran = Object.fromEntries(process.argv.slice(2).map((a) => a.split("=")).map(([k, v]) => [k, /^\d+$/.test(v ?? "") ? Number(v) : NaN]));
  const { sql, bangXoa, trigger } = sinhTepXoa({ tran });
  const dich = join(THU_MUC_XOA, "migrations", TEN_TEP);
  writeFileSync(dich, sql);
  console.log(`đã ghi ${dich}`);
  console.log(`bảng dọn ${bangXoa.length}, trigger gỡ rồi đặt lại ${trigger.length}, trần ${JSON.stringify(docTran(sql))}`);
}
