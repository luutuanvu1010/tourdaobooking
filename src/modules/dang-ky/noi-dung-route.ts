// «Nội dung trang giới thiệu» (ADR-0262): Quản trị hệ thống tự sửa mười bốn ô chữ và con số của trang công khai /dang-ky. Cổng `accounts`; ô `registration.policy.write` hỏi ở THÂN
// route trong index.ts (cùng ô với công tắc «Nhận đăng ký mới»; đường lưu này là tên thứ ba trong danh sách có tên của src/route-write-guard.test.ts — ADR-0262 câu 1).
// Lệnh lưu = MỘT lô: chèn một dòng dk_intro_content mới (khoá «có người vừa sửa» riêng, không chung khoá dk_policy) → nhật ký `changes() > 0`. Không bao giờ sửa dòng cũ (trigger 0232).
// Nhật ký CHỈ tên các ô đã đổi, không chép chữ (Hiến chương 5.12, 5.20). Bản để khối đọc đi kèm GET /api/dang-ky/chinh-sach (không thêm route đọc).
import { error, json, readJson } from "../../shared/http.ts";
import type { Ctx } from "../../shared/router.ts";
import { kiemNoiDung, oDaDoi, type NoiDungGioiThieu } from "../../shared/noi-dung-gioi-thieu.ts";
import { auditStatement } from "../audit";
import { luuNoiDungStatement, noiDungHienHanh, noiDungTuDong } from "./repository.ts";

const DA_SUA = () => error(409, "stale", "Có người vừa sửa nội dung trang giới thiệu. Hãy tải lại rồi làm lại.");

export interface BanNoiDungDto { id: string; tuLuc: string; noiDung: NoiDungGioiThieu }

/** Bản đang hiệu lực cho khối của Quản trị hệ thống; chưa có ⇒ null. */
export async function banNoiDung(db: D1Database, at: string): Promise<BanNoiDungDto | null> {
  const r = await noiDungHienHanh(db, at);
  return r ? { id: r.id, tuLuc: r.valid_from_at, noiDung: noiDungTuDong(r) } : null;
}

/** Cho trang công khai: đọc RIÊNG, lỗi thì ghi log và trả null — trang chỉ ẩn phần giới thiệu, đăng ký vẫn chạy (đặc tả §6). */
export async function noiDungCongKhai(db: D1Database, at: string): Promise<NoiDungGioiThieu | null> {
  try {
    const r = await noiDungHienHanh(db, at);
    return r ? noiDungTuDong(r) : null;
  } catch (e) {
    console.error(JSON.stringify({ level: "error", msg: "dang_ky_intro_content_read_failed", error: e instanceof Error ? e.message : String(e) }));
    return null;
  }
}

// ---- POST /api/dang-ky/noi-dung-gioi-thieu ---- thân `{ noiDung: {mười bốn ô}, dangHieuLuc: "<mã bản đang thấy>" }`
export async function luuNoiDung({ request, env, staff }: Ctx<"accounts">): Promise<Response> {
  const raw = await readJson(request);
  if (!raw || Object.keys(raw).some((k) => k !== "noiDung" && k !== "dangHieuLuc") || typeof raw.dangHieuLuc !== "string" || !raw.dangHieuLuc) {
    return error(400, "invalid_input", "Yêu cầu không hợp lệ.");
  }
  const k = kiemNoiDung(raw.noiDung);
  if (!k.ok) return json({ error: { code: "invalid_input", message: k.message, loi: k.loi } }, 400);
  const at = new Date().toISOString();
  const cu = await banNoiDung(env.DB, at);
  if (!cu || cu.id !== raw.dangHieuLuc) return DA_SUA();
  const doi = oDaDoi(cu.noiDung, k.noiDung);
  if (doi.length === 0) return json({ noiDungGioiThieu: cu }); // không đổi gì: không thêm bản, không ghi nhật ký
  const id = crypto.randomUUID();
  let kq: D1Result[];
  try {
    kq = await env.DB.batch([
      luuNoiDungStatement(env.DB, { id, n: k.noiDung, dangHieuLuc: cu.id, at, by: staff.id }),
      auditStatement(env.DB, { staffId: staff.id, action: "registration_intro_set", at, targetType: "system", targetId: "dang-ky", detail: `Ô đã đổi: ${doi.join(", ")}` }, "changes() > 0"),
    ]);
  } catch (e) {
    if (/UNIQUE constraint failed: dk_intro_content/.test(e instanceof Error ? e.message : "")) return DA_SUA();
    throw e;
  }
  if ((kq[0]?.meta.changes ?? 0) === 0) return DA_SUA();
  return json({ noiDungGioiThieu: await banNoiDung(env.DB, new Date().toISOString()) });
}
