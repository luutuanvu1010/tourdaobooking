// SQL của chính sách «Duyệt trả sau» (ADR-0273 Đ2; migration 0239): bảng `bil_credit_approval_policy` — CHỈ THÊM, dòng áp dụng = dòng có mốc hiệu lực lớn nhất không sau lúc hỏi.
// Module NGHIÊM: mọi câu qua `defineSql` (câu TĨNH, tham số ?N), chịu bài EXPLAIN. Import kèm đuôi .ts (bài kiểm kiến trúc nạp tệp này thẳng bằng Node).
import type { ChinhSachDuyet } from "../../shared/duyet-tra-sau.ts";
import { LOAI_NGUOI_MUA_MOI } from "../../shared/roles.ts";
import { defineSql } from "../../shared/sql-registry.ts";

interface ChinhSachDuyetRow { enabled: number; order_ceiling: number; party_ceiling: number; term_hours: number; grace_hours: number; effective_at: string }

const CHINH_SACH_TAI = defineSql(
  "billing",
  "credit_approval_policy_at",
  `SELECT enabled, order_ceiling, party_ceiling, term_hours, grace_hours, effective_at FROM bil_credit_approval_policy
   WHERE effective_at <= ?1 ORDER BY effective_at DESC, rowid DESC LIMIT 1`,
);
/** Dòng chính sách áp dụng tại `bayGio` (mốc ISO UTC); `null` = chưa có dòng nào ⇒ không ai duyệt được (ADR-0273 Đ2 mục 2). */
export async function chinhSachDuyetHienHanh(db: D1Database, bayGio: string): Promise<ChinhSachDuyet | null> {
  const r = await db.prepare(CHINH_SACH_TAI).bind(bayGio).first<ChinhSachDuyetRow>();
  return r ? { bat: r.enabled === 1, tranDon: r.order_ceiling, tranDoiTac: r.party_ceiling, gioTra: r.term_hours, gioAnHan: r.grace_hours, hieuLucTu: r.effective_at } : null;
}

const CHINH_SACH_THEM = defineSql(
  "billing",
  "credit_approval_policy_insert",
  `INSERT INTO bil_credit_approval_policy (id, enabled, order_ceiling, party_ceiling, term_hours, grace_hours, effective_at, created_at, created_by, updated_at, updated_by)
   VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?7, ?8, ?7, ?8)`,
);
/** Mốc hiệu lực = lúc lưu (`at`). Hai lần lưu cùng một mili giây va chỉ mục duy nhất của mốc ⇒ route trả 409. */
export const themChinhSachDuyetStatement = (db: D1Database, v: { id: string; bat: boolean; tranDon: number; tranDoiTac: number; gioTra: number; gioAnHan: number; at: string; by: string }) =>
  db.prepare(CHINH_SACH_THEM).bind(v.id, v.bat ? 1 : 0, v.tranDon, v.tranDoiTac, v.gioTra, v.gioAnHan, v.at, v.by);
export const laVaMocChinhSach = (e: unknown): boolean => /UNIQUE constraint failed: bil_credit_approval_policy\.effective_at/.test(e instanceof Error ? e.message : String(e));

// ADR-0273 Đ1 mục 2c: bên đặt đang mở ít nhất một loại đối tác thoả điều kiện cấp hạn mức (CÙNG định nghĩa `BEN_DUOC_HUONG` ở tra-sau-repo.ts — trigger
// `bil_credit_limit_party_ok`, migration 0141) mà KHÔNG phải «Khách lẻ» (?2 = mã loại `LD_MUA_MOI`, ADR-0250). Chỉ siết: hồ sơ không mang loại như vậy không bao giờ được duyệt.
const BEN_DOI_TAC_KHONG_LE = defineSql(
  "billing",
  "credit_approval_party_partner_not_retail",
  `SELECT 1 AS x FROM v_pty_open_role r JOIN v_pty_role_type t ON t.code = r.role_type_code
   WHERE r.party_id = ?1 AND r.role_type_code <> ?2 AND (t.role_group = 'EXTERNAL' OR (t.role_group = 'OTHER' AND t.is_partner_label = 1)) LIMIT 1`,
);
export const benDoiTacKhongLe = async (db: D1Database, partyId: string): Promise<boolean> => (await db.prepare(BEN_DOI_TAC_KHONG_LE).bind(partyId, LOAI_NGUOI_MUA_MOI).first()) !== null;
