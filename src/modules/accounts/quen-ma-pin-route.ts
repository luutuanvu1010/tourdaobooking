// THÂN HAI ROUTE «QUÊN MÃ PIN» (ADR-0263 Đ1–Đ4; đặc tả 2026-12-10): hai route CÔNG KHAI — người chưa đăng nhập, đã quên PIN, tự đặt PIN mới bằng mã gửi tới email đăng nhập. Lời KHAI
// `route(…)` nằm ở accounts/index.ts (khuôn dang-ky: thân ở tệp riêng), để bài H2 (src/lan-gui-phu-route.test.ts — chỉ đọc index.ts) thấy hai route ghi công khai này. Ở accounts vì lô
// đặt PIN phải gồm dòng nhật ký (auth không import audit); bảo trì qua `chanBaoTriCongKhai` của auth (accounts không có cạnh tới maintenance — không nới ALLOWED_EDGES).
//   POST /api/auth/quen-pin/gui-ma — { email, turnstileToken }. Thứ tự: bảo trì → Turnstile (THIẾU KHOÁ = 503, khác đăng nhập — như xin mã đăng ký, ADR-0206 Đ8) → dạng email → auth
//     (hai trần, tra tài khoản, mã, thư trong waitUntil). Mọi ca phụ thuộc tài khoản (lạ, ngưng, chưa kích hoạt, Thùng rác, Toàn quyền, trần toàn Nền tảng) CÙNG 200 `{ ok: true }`.
//   POST /api/auth/quen-pin/dat-pin — { email, ma, pinMoi, pinNhapLai }. Thứ tự: bảo trì → dạng email → PIN mới (validateFreshPin) và hai lần khớp — TRƯỚC khi đụng mã (PIN mới sai không
//     đốt mã) → auth kiểm-tiêu mã → MỘT lô {đặt PIN (đẩy credentials_changed_at), kết thúc MỌI phiên, thu hồi máy được tin, gỡ khoá đăng nhập (số, email, lớp hai), nhật ký}.
//     KHÔNG cấp phiên, không cookie (bài src/modules/auth/cap-phien-bon-cua.test.ts giữ bốn cửa): người dùng đăng nhập lại, nên lớp hai và bảo trì áp nguyên vẹn. Face ID giữ nguyên.
// Không vé (KHONG_VE + mục miễn `congKhai`); thân có PIN mới (BI_MAT). Log, nhật ký không chứa email, mã, địa chỉ mạng.
import { auditStatement } from "../audit";
import {
  baoDaDatLaiPin, chanBaoTriCongKhai, chuanHoaEmailMoi, endAllSessionsStatement, guiMaQuenPin, kiemMaQuenPin, trustedRevokeOnPinStatement, turnstileGate, turnstileLog, unlockLoginStatements,
} from "../auth";
import { setPinStatement, validateFreshPin } from "../staff";
import { error, json, readJson } from "../../shared/http";
import type { Ctx } from "../../shared/router";

// Chữ CHỜ CHỦ CHỌN (docs/BANG-THAM-CHIEU.md, trạng thái cho-chon).
const CAU_TAM_NGUNG = "Tạm ngừng lấy lại mã PIN. Hãy thử lại sau ít phút hoặc liên hệ Tour Đảo.";
const CAU_SAI_EMAIL = "Email chưa đúng dạng. Hãy kiểm tra lại.";
export const CAU_SAI_MA_QUEN_PIN = "Mã không đúng hoặc đã hết hạn. Hãy xin mã mới.";
const CAU_PIN_LECH = "Hai lần nhập mã PIN mới chưa khớp.";
const OK = (): Response => json({ ok: true }, 200, { "cache-control": "no-store" });
const QUA_TRAN = (giay: number): Response =>
  json({ error: { code: "too_many_attempts", message: `Bạn đã thử quá nhiều lần. Hãy đợi ${Math.ceil(giay / 60)} phút rồi thử lại.`, retryAfterSeconds: giay } }, 429, { "retry-after": String(giay) });
const diaChiMang = (request: Request): string => request.headers.get("cf-connecting-ip") ?? "khong-ro";

/** POST /api/auth/quen-pin/gui-ma */
export async function guiMaQuenPinRoute({ request, env, exec }: Ctx<"public">): Promise<Response> {
  const baoTri = await chanBaoTriCongKhai(env.DB);
  if (baoTri) return baoTri;
  const body = await readJson(request);
  const ip = diaChiMang(request);
  const gate = await turnstileGate(env, body?.turnstileToken, ip);
  for (const dong of turnstileLog(gate)) (dong.level === "error" ? console.error : console.warn)(JSON.stringify(dong));
  if (gate.warn === "disabled") return error(503, "pin_reset_unavailable", CAU_TAM_NGUNG);
  if (!gate.pass) return error(gate.status, gate.code, gate.message);
  const email = chuanHoaEmailMoi(body?.email);
  if (!email) return error(400, "invalid_input", CAU_SAI_EMAIL);
  const kq = await guiMaQuenPin(env, exec, email, ip);
  return kq.kq === "qua-tran" ? QUA_TRAN(kq.retryAfterSeconds) : OK();
}

/**
 * POST /api/auth/quen-pin/dat-pin. Trả kèm `staffId` khi đã đặt PIN: lời gọi `dongBangTin` (đóng Bảng tin, tắt thông báo — ADR-0046) nằm ở thân route của accounts/index.ts để bài
 * src/tat-thong-bao-dung-may.test.ts xếp loại được.
 */
export async function datPinQuenPinRoute({ request, env, exec }: Ctx<"public">): Promise<{ res: Response; staffId?: string }> {
  const baoTri = await chanBaoTriCongKhai(env.DB);
  if (baoTri) return { res: baoTri };
  const body = await readJson(request);
  const email = chuanHoaEmailMoi(body?.email);
  if (!email) return { res: error(400, "invalid_input", CAU_SAI_EMAIL) };
  const loiPin = validateFreshPin(body?.pinMoi);
  if (loiPin) return { res: error(400, "invalid_input", loiPin) };
  if (body?.pinNhapLai !== body?.pinMoi) return { res: error(400, "invalid_input", CAU_PIN_LECH) };
  const kq = await kiemMaQuenPin(env, email, body?.ma, diaChiMang(request));
  if (kq.kq === "khoa") return { res: QUA_TRAN(kq.retryAfterSeconds) };
  if (kq.kq === "sai") return { res: error(401, "invalid_code", CAU_SAI_MA_QUEN_PIN) };
  const tk = kq.taiKhoan;
  const now = Date.now(); // MỘT mốc: credentials_changed_at = now (lưới thu hồi mọi phiên, máy tin tạo trước), at = ISO của now
  const at = new Date(now).toISOString();
  await env.DB.batch([
    await setPinStatement(env.DB, tk.id, body!.pinMoi as string, now),
    endAllSessionsStatement(env.DB, tk.id, "doi_pin", at, tk.id), // ADR-0263 Đ2.2: mọi máy bị đăng xuất (người dùng không có phiên nào ở đây)
    trustedRevokeOnPinStatement(env.DB, tk.id, "doi_pin", at, tk.id), // như Đổi PIN: mọi máy được tin ở lớp hai bị thu hồi
    ...(await unlockLoginStatements(env, tk)), // ADR-0259 Đ3: gỡ khoá theo số, theo email đăng nhập, lớp hai
    auditStatement(env.DB, { staffId: tk.id, action: "pin_reset_by_email", at, targetType: "staff", targetId: tk.id }), // không email, không mã (Đ4)
  ]);
  baoDaDatLaiPin(env, exec, email); // thư báo «mã PIN vừa được đặt lại» tới email đăng nhập (sau lô, trong waitUntil; rà soát 14/12/2026 mục 7)
  return { res: OK(), staffId: tk.id };
}
