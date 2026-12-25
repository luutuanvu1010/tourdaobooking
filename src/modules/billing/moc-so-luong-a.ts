// Mốc bắt đầu luật sổ mới (ADR-0283 Đ1): đọc cho gốc lắp ráp (tiêm vào `ctx.mocSoLuongA` — `orders` không import billing) và lệnh đặt của Quản trị hệ thống. Route (index.ts) hỏi
// `can(staff, "settings.ops")` ở dòng đầu thân. Mỗi lần đặt = thêm MỘT dòng + một nhật ký trong một lô; dừng = thêm dòng để trống ngày; đơn đã mang dấu không đổi.
import { auditStatement } from "../audit";
import type { MocSoLuongADto } from "../../shared/contracts";
import { error, json, readJson } from "../../shared/http";
import { CHU_SO_MOI } from "../../shared/so-luong-a-chu";
import { ngayDayDu, vnToday } from "../../shared/vn-date";
import { mocHienHanh, themMocStatement } from "./moc-so-luong-a-repo";

/** Ngày bắt đầu đang áp (YYYY-MM-DD, giờ Việt Nam); null = chưa đặt hoặc đã dừng. Lỗi đọc ném ra (router đổi thành `null` cả kết quả ⇒ lệnh xác nhận trả 503, không đoán). */
export const mocSoLuongAHienHanh = async (db: D1Database): Promise<string | null> => (await mocHienHanh(db)).ngay;
export const mocSoLuongADto = (db: D1Database): Promise<MocSoLuongADto> => mocHienHanh(db);

const laNgayThat = (s: string): boolean => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s)) && new Date(s).toISOString().slice(0, 10) === s;
const VUA_DOI = () => error(409, "stale", CHU_SO_MOI.vuaDoi);

/** Thân: `{ ngay: "YYYY-MM-DD" | null, tuLucDaDoc: string | null }` — cả hai khoá BẮT BUỘC (thiếu `ngay` không được hiểu là dừng). */
export async function datMocSoLuongA(db: D1Database, request: Request, by: string, now: Date): Promise<Response> {
  const b = ((await readJson(request)) ?? {}) as Record<string, unknown>;
  const { ngay, tuLucDaDoc } = b;
  if ((ngay !== null && (typeof ngay !== "string" || !laNgayThat(ngay))) || (tuLucDaDoc !== null && typeof tuLucDaDoc !== "string")) return error(400, "invalid_input", CHU_SO_MOI.ngaySai);
  if (ngay !== null && ngay < vnToday(now)) return error(400, "invalid_input", CHU_SO_MOI.ngayLui);
  const hien = await mocHienHanh(db);
  if (hien.tuLuc !== tuLucDaDoc) return VUA_DOI();
  // Mốc dòng mới = max(lúc ghi, mốc dòng mới nhất + 1 ms): hai lần đặt liền nhau không va UNIQUE (khuôn «ngày bắt đầu áp» của phí đưa đón).
  const tuLuc = (hien.tuLuc !== null && Date.parse(hien.tuLuc) >= now.getTime() ? new Date(Date.parse(hien.tuLuc) + 1) : now).toISOString();
  const at = now.toISOString();
  let kq: D1Result[];
  try {
    kq = await db.batch([
      themMocStatement(db, { id: crypto.randomUUID(), ngay, tuLuc, at, by, tuLucDaDoc }),
      auditStatement(db, { staffId: by, action: "ledger_basis_start_set", at, targetType: "ledger", targetId: "moc-so-luong-a", detail: ngay === null ? CHU_SO_MOI.dung : CHU_SO_MOI.apDungTu(ngayDayDu(ngay)) }, "changes() > 0"),
    ]);
  } catch (e) {
    if (/UNIQUE constraint failed: bil_ledger_basis_start/.test(e instanceof Error ? e.message : String(e))) return VUA_DOI();
    throw e;
  }
  if ((kq[0]?.meta.changes ?? 0) === 0) return VUA_DOI();
  return json({ ngay, tuLuc } satisfies MocSoLuongADto);
}
