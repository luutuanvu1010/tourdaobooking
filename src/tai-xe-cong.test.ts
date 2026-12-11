// BÀI CỔNG TOÀN TUYẾN CỦA TÀI XẾ (ADR-0040 D3: "không vào cổng văn phòng, không vào cổng đơn hàng"; lượt 1a tài xế chỉ đăng nhập, dùng trang Tài khoản,
// nhận thông báo gửi cho mình, xem giấy tờ của chính mình). Kế hoạch Task A18 — SIẾT thêm, điều phối giữ (Ruling R11).
// Bài `src/shared/cong-quyen.test.ts` chỉ khoá DANH SÁCH cổng; bài này chứng minh ROUTER THẬT áp danh sách đó với MỌI route thật:
//   (1) mọi route cổng office / orders / admin, gọi bằng tài khoản CHỈ có quyền DRIVER → 403 `forbidden` với ĐÚNG câu của cổng (không phải câu của route);
//   (2) mọi route cổng "staff" có một dòng ở BANG_STAFF ghi TAY mã trạng thái kỳ vọng + lý do (đối chiếu ADR-0040 D3 từng dòng lúc thi công) — tập khoá phải
//       BẰNG tập route "staff" thật: route "staff" mới mà chưa quyết cho tài xế → đỏ.
// Danh sách route lấy từ MÃ THẬT: mọi thư mục src/modules/* có `export const xModule: AppModule` (gói bằng esbuild như src/route-access.test.ts).
// ADR-0048 D2 (SIẾT, Task A4): hai bài (1), (2) chạy cho TỪNG mã tài xế — DRIVER (tài xế công ty) và DRIVER_PARTNER (tài xế đối tác: "không vào office,
// orders, admin; chỉ staff"). BANG_STAFF giữ MỘT bảng vì mã trả GIỐNG NHAU ở mọi route (đối chiếu ADR-0048 D2 từng dòng 2026-09-29: ô party.document.view
// = own ở cả hai cột nên /api/parties/documents/mine 200 cho cả hai; mọi ô đơn/tiền/liên hệ none ở cả hai). Route nào khác mã → tách giá trị theo mã.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import * as esbuild from "esbuild";
import type { AppModule } from "./shared/router.ts";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { world, seedStaff } from "../tests/audit/harness.mjs";

const SRC = fileURLToPath(new URL(".", import.meta.url));
const ROUTES: { method: string; path: string; access: string }[] = [];
for (const d of readdirSync(join(SRC, "modules")).sort()) {
  if (!statSync(join(SRC, "modules", d)).isDirectory()) continue;
  const entry = join(SRC, "modules", d, "index.ts");
  const m = /export const (\w+Module)\s*:\s*AppModule/.exec(readFileSync(entry, "utf8"));
  if (!m) continue;
  const built = await esbuild.build({ entryPoints: [entry], bundle: true, format: "esm", platform: "neutral", target: "es2022", write: false, logLevel: "silent" });
  const mod = (await import(`data:text/javascript;base64,${Buffer.from(built.outputFiles[0]!.text).toString("base64")}`)) as Record<string, AppModule>;
  for (const r of mod[m[1]!]!.routes) ROUTES.push({ method: r.method, path: r.path, access: r.access });
}

const DRIVER = "66666666-6666-4666-8666-666666666666";
const DRIVER_PARTNER = "66666666-6666-4666-8666-666666666667";
/** Hai mã tài xế — mỗi bài cổng chạy cho TỪNG mã (tên bài mang mã). */
const TAI_XE: readonly [string, string][] = [["DRIVER", DRIVER], ["DRIVER_PARTNER", DRIVER_PARTNER]];
const SALES = "11111111-1111-4111-8111-111111111111";
const DON = "99999999-9999-4999-8999-999999999991"; // đơn CÓ THẬT (gieo dưới) — route đơn cổng "staff" phải 403, không phải 404, không phải dữ liệu
const LA = "99999999-9999-4999-8999-999999999999";
/** Câu của ba cổng trong src/shared/router.ts (403 của cổng, trước khi vào route). */
const CAU_CONG = new Set([
  "Chỉ quản trị viên được thực hiện thao tác này.",
  "Tài khoản này chỉ dùng cho việc được giao, không dùng màn hình này.",
  "Tài khoản này không dùng được màn hình đơn.",
]);

/**
 * Route cổng "staff" → mã trạng thái kỳ vọng khi tài khoản CHỈ-DRIVER gọi (thân `{}` với POST/PUT/DELETE; tham số `:x` = id lạ, riêng route đơn dùng đơn có
 * thật) + lý do đối chiếu ADR-0040 D3. Ghi TAY lúc thi công (2026-09-28) sau khi đọc từng dòng; không có dòng nào trả dữ liệu đơn / khách / tiền.
 */
type MucBang = { ma: number; ly_do: string };
/**
 * Dòng CHUNG (một mã cho cả hai mã tài xế) hoặc dòng TÁCH theo mã quyền `{ DRIVER, DRIVER_PARTNER }` — ADR-0049 Task A15 (TC-36): route "Cuốc của tôi" và lệnh tiến
 * độ của tài xế trả khác nhau: DRIVER (ô trip.view / trip.progress = assigned) → 200 danh sách / 404 chuyến lạ; DRIVER_PARTNER (ô none) → 403 ở bước đầu.
 */
const BANG_STAFF: Record<string, MucBang | { DRIVER: MucBang; DRIVER_PARTNER: MucBang }> = {
  "POST /api/account/change-pin": { ma: 400, ly_do: "tự phục vụ: đổi PIN của chính mình (trang Tài khoản); thân rỗng → 400" },
  "GET /api/account/passkeys": { ma: 503, ly_do: "tự phục vụ Face ID của chính mình; khung thử tắt Face ID → 503" },
  "POST /api/account/passkeys": { ma: 503, ly_do: "như trên" },
  "POST /api/account/passkeys/options": { ma: 503, ly_do: "như trên" },
  "POST /api/account/passkeys/remove-all": { ma: 503, ly_do: "như trên" },
  "DELETE /api/account/passkeys/:id": { ma: 503, ly_do: "như trên" },
  "POST /api/account/pin-by-passkey": { ma: 503, ly_do: "như trên" },
  "POST /api/account/pin-by-passkey/options": { ma: 503, ly_do: "như trên" },
  "POST /api/account/thong-bao/da-doc": { ma: 200, ly_do: "tự phục vụ: mốc đã đọc thông báo của chính mình (nhận thông báo gửi cho mình — D3)" },
  "POST /api/account/thong-bao/:id/da-hieu": { ma: 404, ly_do: "tự phục vụ: xác nhận đã hiểu tin của mình; tin lạ → 404" },
  "GET /api/account/sessions": { ma: 200, ly_do: "tự phục vụ: lịch sử phiên đăng nhập của CHÍNH MÌNH (ADR-0075 điều 7) — không dữ liệu đơn" },
  // ADR-0074 điều 5 (Task 5): bảo mật hai lớp của CHÍNH MÌNH — tài xế công ty là nội bộ (thuộc diện bắt buộc), tài xế đối tác tự chọn; không dữ liệu đơn / khách / tiền.
  "GET /api/account/mfa": { ma: 200, ly_do: "tự phục vụ: trạng thái bảo mật hai lớp của chính mình (chỉ loại yếu tố, số mã còn lại, máy tin)" },
  "POST /api/account/mfa/totp/start": { ma: 503, ly_do: "tự phục vụ bật ứng dụng xác thực; khung thử không có MFA_ENCRYPTION_KEY → 503" },
  "POST /api/account/mfa/totp/confirm": { ma: 503, ly_do: "như trên (kiểm khoá máy chủ trước phiếu bật)" },
  "POST /api/account/mfa/email/start": { ma: 400, ly_do: "tự phục vụ bật yếu tố email (tài xế được dùng email — ADR-0074 điều 7); thân rỗng (thiếu địa chỉ) → 400" },
  "POST /api/account/mfa/email/confirm": { ma: 400, ly_do: "như trên; thân rỗng → 400" },
  "POST /api/account/email-dang-nhap/gui-ma": { ma: 400, ly_do: "tự phục vụ thêm / đổi email đăng nhập của chính mình (ADR-0259 Đ1: mọi vai); thân rỗng (thiếu PIN) → 400" },
  "POST /api/account/email-dang-nhap/xac-nhan": { ma: 400, ly_do: "như trên; thân rỗng (thiếu email, mã) → 400" },
  "POST /api/account/mfa/recovery/regenerate": { ma: 409, ly_do: "tự phục vụ; chưa bật ứng dụng xác thực → 409" },
  "POST /api/account/mfa/remove": { ma: 400, ly_do: "tự phục vụ; thân rỗng (thiếu loại yếu tố) → 400" },
  "POST /api/account/mfa/trusted/:id/forget": { ma: 404, ly_do: "tự phục vụ quên máy tin của chính mình; máy lạ → 404" },
  "POST /api/account/mfa/trusted/forget-all": { ma: 200, ly_do: "tự phục vụ quên mọi máy tin của chính mình" },
  "GET /api/account/thong-bao/may": { ma: 200, ly_do: "tự phục vụ: máy nhận thông báo của chính mình" },
  "POST /api/account/thong-bao/may": { ma: 400, ly_do: "như trên; thân rỗng → 400" },
  "POST /api/account/thong-bao/may/huy": { ma: 400, ly_do: "như trên; thân rỗng → 400" },
  "GET /api/auth/me": { ma: 200, ly_do: "phiên của chính mình (đăng nhập — D3)" },
  "POST /api/auth/xem-nhu-vai": { ma: 403, ly_do: "ADR-0180: chỉ Toàn quyền (quyền thật) bật xem như vai trò khác; tài xế → 403" },
  "DELETE /api/auth/xem-nhu-vai": { ma: 403, ly_do: "như trên; không phải Toàn quyền → 403" },
  "POST /api/account/dung-thu-vai": { ma: 404, ly_do: "ADR-0223 Đ3.1: chỉ có trên bản dùng thử (BAN_DUNG_THU); bản chính / khung thử → 404; trên bản dùng thử cũng chỉ tài khoản dùng thử chọn được" },
  "PUT /api/account/thanh-duoi": { DRIVER: { ma: 400, ly_do: "ADR-0187 Đ2.3: tự phục vụ nút thanh dưới của chính mình (ô me.favorites.write = own); thân rỗng → 400" }, DRIVER_PARTNER: { ma: 403, ly_do: "ADR-0187 Đ2.3: Tài xế đối tác không có ô me.favorites.write → 403" } },
  "GET /api/bang-tin": { ma: 426, ly_do: "bắt tay Bảng tin; nhãn nhận tin tính bằng can() — DRIVER không có tat-ca/cho-nhan, chỉ nguoi:<mình>; thiếu Upgrade → 426" },
  "GET /api/dispatch/mine": { ma: 403, ly_do: "việc của hướng dẫn viên — ô contact.view / money.view của DRIVER là none" },
  "POST /api/feedback": { ma: 400, ly_do: "gửi góp ý (feedback.submit any — Ruling R2, như mọi tài khoản); thân rỗng → 400" },
  "GET /api/tro-ly/khung": { ma: 200, ly_do: "ADR-0069 điều 3, 4: cờ được dùng trợ lý + câu chào, câu hỏi mẫu (chữ đã qua bộ lọc nội dung) + cách gọi / cách xưng của CHÍNH người gọi (ADR-0084, không giới tính thô) — không dữ liệu nghiệp vụ" },
  "POST /api/tro-ly/hoi": { ma: 400, ly_do: "ADR-0066 điều 1: hỏi trợ lý Hỗ trợ (assistant.ask any — mọi tài khoản); thân rỗng → 400, không đọc dữ liệu nghiệp vụ" },
  "GET /api/feedback/:id": { ma: 404, ly_do: "góp ý của mình (feedback.view own); id lạ → 404" },
  "POST /api/feedback/:id/messages": { ma: 404, ly_do: "như trên" },
  "POST /api/feedback/:id/claim": { ma: 404, ly_do: "ADR-0119 Việc 5c: nhận việc — phiếu lạ → 404 trước mọi kiểm khác; tài xế không có tư cách nhóm nên phiếu có thật mà không phải của mình cũng 404 (quyenPhieu doc = false)" },
  "PATCH /api/feedback/:id/xu-ly": { ma: 404, ly_do: "như trên — kiểm phiếu và quyenPhieu TRƯỚC khi đọc thân (thân {} không thành 400)" },
  "POST /api/feedback/:id/transfer": { ma: 404, ly_do: "ADR-0119 Việc 5d: chuyển nhóm — như trên (phiếu lạ / không đọc được → 404 trước khi đọc thân)" },
  "GET /api/feedback/badge": { ma: 200, ly_do: "số góp ý của mình (ADR-0038)" },
  "GET /api/feedback/mine": { ma: 200, ly_do: "góp ý của mình" },
  "GET /api/feedback/admin/teams": { ma: 403, ly_do: "ADR-0119: quản lý nhóm hỗ trợ chỉ Toàn quyền (feedback.team.manage none ở cả hai cột tài xế) — can() chặn đầu thân" },
  "POST /api/feedback/admin/teams": { ma: 403, ly_do: "như trên" },
  "PATCH /api/feedback/admin/teams/:id": { ma: 403, ly_do: "như trên" },
  "PUT /api/feedback/admin/teams/:id/members/:staffId": { ma: 403, ly_do: "như trên" },
  "DELETE /api/feedback/admin/teams/:id/members/:staffId": { ma: 403, ly_do: "như trên" },
  "GET /api/feedback/teams": { ma: 200, ly_do: "ADR-0119: danh sách nhóm hỗ trợ để chọn khi gửi (tên, mô tả nhóm) + tư cách thành viên của chính mình — không dữ liệu đơn / khách / tiền; tài khoản bên ngoài chỉ thấy Kỹ thuật" },
  "GET /api/feedback/my-orders": { ma: 403, ly_do: "ADR-0127: đơn do chính mình lập để gắn vào phiếu — ô order.view none ở cả hai cột tài xế ⇒ can() chặn đầu thân, không đọc gì (không mã đơn)" },
  "GET /api/feedback/teams/:id/members": { ma: 404, ly_do: "ADR-0127 Việc 4: ứng viên giao việc — nhóm lạ → 404 trước quyền; nhóm có thật thì quyenPhieu giaoViecChoNguoiKhac (tài xế không có tư cách nhóm ⇒ 403); chỉ id / tên / vai, không dữ liệu đơn" },
  "GET /api/feedback/:id/messages": { ma: 404, ly_do: "ADR-0127 Việc 4: tuyến làm mới — phiếu lạ / không đọc được → 404 trước khi xét since (như GET /api/feedback/:id); không ghi mốc đã xem" },
  "GET /api/feedback/queue": { ma: 400, ly_do: "ADR-0119: hàng đợi MỘT nhóm hỗ trợ — thiếu ?team ⇒ 400 trước khi đọc gì; có team thì quyenPhieu chỉ cho thành viên nhóm / Toàn quyền (tài xế không có tư cách nhóm ⇒ 403; tài khoản bên ngoài luôn rỗng tư cách — R6b)" },
  // ADR-0144 (tệp kèm tin vé): mở tệp theo cùng quyền đọc vé; gỡ tệp và hàng chờ xoá kho chỉ Toàn quyền (ô feedback.triage none ở cả hai cột tài xế).
  "GET /api/feedback/:id/tep/:tid": { ma: 404, ly_do: "ADR-0144 đ4: mở tệp kèm tin — vé lạ / không đọc được (quyenPhieu doc = false) → 404 TRƯỚC khi ghi nhật ký và đọc kho; thân là byte tệp, không dữ liệu đơn" },
  "POST /api/feedback/:id/tep/:tid/go": { ma: 403, ly_do: "ADR-0144 đ6: gỡ tệp gửi nhầm chỉ Toàn quyền — can() chặn đầu thân, trước mọi truy vấn" },
  "GET /api/feedback/tep-cho-xoa": { ma: 403, ly_do: "ADR-0144 đ5: hàng chờ xoá kho tệp vé chỉ Toàn quyền — can() chặn đầu thân" },
  "POST /api/feedback/tep-cho-xoa/chay-lai": { ma: 403, ly_do: "như trên" },
  "GET /api/ledger/phan-dinh-cua-toi": { ma: 403, ly_do: "ADR-0116: cùng ô ledger.view own với Sổ của tôi; tài xế không có" },
  "POST /api/ledger/phan-dinh-cua-toi/:id/phan-hoi": { ma: 403, ly_do: "ADR-0116: cùng ô ledger.view own với Sổ của tôi; tài xế không có" },
  "GET /api/ledger/mine": { ma: 403, ly_do: "sổ tiền lượt 1: \"Sổ của tôi\" — ô ledger.view của DRIVER, DRIVER_PARTNER là none (tài xế không thu tiền khách — bản làm mới §2)" },
  "GET /api/locations": { ma: 200, ly_do: "tên địa điểm (không nhạy cảm; mọi tài khoản đăng nhập — người làm hiện trường cũng cần)" },
  "GET /api/diem-den": { ma: 200, ly_do: "ADR-0253 Đ1.6: danh sách điểm đến (mã, tên, đang bật, mặc định) — không nhạy cảm, mọi tài khoản nhân viên đọc để ẩn hiện ô «Điểm đến»" },
  "POST /api/orders/:id/handler-cancel": { ma: 403, ly_do: "huỷ đơn đang phụ trách — ô order.cancel của DRIVER là none (đơn có thật → 403, không dữ liệu)" },
  "POST /api/orders/:id/handler-money-edit": { ma: 403, ly_do: "sửa số khách đơn đang phụ trách — chỉ cấp hẹp đang được giao / Toàn quyền (đơn có thật → 403)" },
  "GET /api/parties/documents/mine": { ma: 200, ly_do: "giấy tờ của CHÍNH MÌNH, số che (Ruling R4, R5; ô party.document.view own)" },
  "GET /api/parties/cua-toi": { ma: 200, ly_do: "ADR-0124 đ4 (lát H-3): hồ sơ của CHÍNH MÌNH (ô party.self.view own, hồ sơ = staff.partyId), số che, chính sách riêng tư — không dữ liệu đơn" },
  "POST /api/parties/cua-toi/dong-y": { ma: 400, ly_do: "ADR-0124 đ3 (ô party.self.submit own); thân rỗng (thiếu quyết định đồng ý / rút) → 400 trước mọi ghi" },
  "POST /api/parties/cua-toi/phieu": { ma: 409, ly_do: "ADR-0124 đ1 (ô party.self.submit own); khung thử chưa đăng chính sách riêng tư → 409 no_privacy_policy trước mọi ghi" },
  "POST /api/parties/cua-toi/phieu/:pid/rut": { ma: 404, ly_do: "ADR-0124 đ1: chỉ phiếu của hồ sơ PHIÊN — mã lạ / phiếu người khác → 404 (không dò được)" },
  "POST /api/parties/cua-toi/phieu-xoa": { ma: 400, ly_do: "ADR-0126 đ2 (lát H-5; ô party.erasure.request own, hồ sơ = staff.partyId); thân rỗng thiếu xacNhan → 400 trước mọi ghi" },
  "POST /api/parties/cua-toi/phieu-xoa/:pid/rut": { ma: 404, ly_do: "ADR-0126 đ2: chỉ yêu cầu xoá của hồ sơ PHIÊN — mã lạ / của người khác → 404 (không dò được)" },
  // ADR-0213 Đ5, Đ6 (đợt 2 đăng ký, lượt B1): các route «Tổ chức của tôi» — chỉ người đang là người quản lý / thành viên của tổ chức mới qua; tài xế không có liên kết → bị chặn, không dữ liệu đơn.
  "GET /api/to-chuc/cua-toi": { ma: 200, ly_do: "ADR-0213 Đ5: danh sách tư cách của CHÍNH MÌNH (người quản lý / thành viên); tài xế không có liên kết → danh sách rỗng, không dữ liệu đơn" },
  "GET /api/to-chuc/:id": { ma: 403, ly_do: "ADR-0213 Đ5: chỉ người quản lý của tổ chức xem màn tổ chức; tài xế không có liên kết → 403 trước khi đọc" },
  "GET /api/to-chuc/:id/nhap-thanh-vien": { ma: 403, ly_do: "ADR-0213 Đ8 (Task 18 phần 1a): chỉ người quản lý của tổ chức (giữ quyền Đối tác, lập đơn được) xem nháp của thành viên; tài xế → 403 trước mọi câu đọc đơn" },
  "POST /api/to-chuc/:id/yeu-cau-chuyen": { ma: 403, ly_do: "ADR-0213 Đ6: chỉ người quản lý của tổ chức gửi yêu cầu chuyển quyền → 403 trước mọi ghi" },
  "POST /api/to-chuc/:id/go-thanh-vien": { ma: 403, ly_do: "ADR-0213 Đ4: chỉ người quản lý của tổ chức gỡ thành viên → 403 trước mọi ghi" },
  "POST /api/to-chuc/:id/loi-moi": { ma: 403, ly_do: "ADR-0213 Đ7.1: chỉ người quản lý của tổ chức hoặc văn phòng tạo lời mời → 403 trước mọi ghi" },
  "POST /api/to-chuc/:id/loi-moi/:mid/huy": { ma: 403, ly_do: "ADR-0213 Đ7.2: chỉ người quản lý của tổ chức hoặc văn phòng huỷ lời mời → 403 trước mọi ghi" },
  "GET /api/to-chuc/loi-moi-cua-toi": { ma: 403, ly_do: "ADR-0213 Đ7.4, Đ2.6: chỉ tài khoản Đối tác lập đơn được (order.create + quyền Đối tác) xem lời mời của chính số mình → 403 ở cổng (Task 15 vòng sửa 1)" },
  "POST /api/to-chuc/loi-moi/nhan": { ma: 403, ly_do: "ADR-0213 Đ7.4, Đ2.6: chỉ tài khoản Đối tác lập đơn được (order.create + quyền Đối tác) mới nhận lời mời vào tổ chức → 403 trước mọi ghi" },
  "PUT /api/to-chuc/:id/che-do": { ma: 403, ly_do: "ADR-0213 Đ8.3: chỉ người quản lý có hiệu lực của tổ chức hoặc Toàn quyền đổi chế độ thành viên; tài xế → 403 trước mọi ghi" },
  "POST /api/to-chuc/:id/roi": { ma: 404, ly_do: "ADR-0213 Đ4: chỉ thành viên của tổ chức mới rời; không phải thành viên → 404 (không dò được tổ chức có thật)" },
  "GET /api/pricing/cap-cua-to-chuc/:id": { ma: 403, ly_do: "ADR-0213 Đ5: chỉ người quản lý của tổ chức xem cấp độ đại lý của tổ chức → 403; không dữ liệu đơn" },
  "GET /api/thong-bao": { ma: 200, ly_do: "hộp thông báo gửi cho mình (D3)" },
  "GET /api/thong-bao/tom-tat": { ma: 200, ly_do: "như trên" },
  "GET /api/thong-bao/moi-nhat": { ma: 200, ly_do: "như trên (Web Push)" },
  // ADR-0049 D3 (Task A15, TC-36): "Cuốc của tôi" + lệnh tiến độ của tài xế công ty — TÁCH theo mã (kế hoạch mục 1.2: 403 → 404 → 400).
  "GET /api/van-chuyen/cuoc-cua-toi": {
    DRIVER: { ma: 200, ly_do: "chuyến MÌNH đang lái (trip.view assigned) — tài khoản thử không lái chuyến nào → danh sách rỗng" },
    // NỚI có tên (kế hoạch A4 §3.1 hàng T6; ADR-0053 D7.1; SO-HANG-RAO "cổng tài xế đối tác"): trước 403 (trip.view none).
    DRIVER_PARTNER: { ma: 200, ly_do: "ADR-0053 D7.1 (A4 T6): chuyến MÌNH đang lái (trip.view assigned) — tài khoản thử không lái chuyến nào → danh sách rỗng" },
  },
  ...Object.fromEntries(
    ["GET /api/van-chuyen/cuoc-cua-toi/:id", ...["xuat-ben", "diem/:sid/da-toi", "phan-bo/:aid/don", "phan-bo/:aid/vang", "phan-bo/:aid/khach-huy", "phan-bo/:aid/tra",
      "ket-thuc", "ket-thuc-gian-doan", "thu-tu"].map((d) => `POST /api/van-chuyen/cuoc-cua-toi/:id/${d}`)].map((k) => [k, {
      DRIVER: { ma: 404, ly_do: "chuyến lạ / không phải chuyến mình đang lái → 404 TRƯỚC khi đọc thân (mục 1.2)" },
      // NỚI có tên (kế hoạch A4 §3.1 hàng T6): trước 403 (trip.view none).
      DRIVER_PARTNER: { ma: 404, ly_do: "ADR-0053 D7.1 (A4 T6): ô assigned; chuyến lạ / không phải chuyến mình đang lái → 404 TRƯỚC khi đọc thân" },
    }]),
  ),
  // ADR-0052 D5b (Đợt 5 A-1b — chủ duyệt 5/10): tài xế bổ sung tên khách chưa có tên — ô trip.passenger.add.
  "POST /api/van-chuyen/cuoc-cua-toi/:id/hanh-khach": {
    DRIVER: { ma: 404, ly_do: "ô trip.passenger.add assigned; chuyến lạ / không phải chuyến mình đang lái → 404 TRƯỚC khi đọc thân" },
    DRIVER_PARTNER: { ma: 403, ly_do: "ô trip.passenger.add none (chủ 5/10: chỉ tài xế công ty) → 403 ở bước đầu, trước mọi truy vấn" },
  },
  // ADR-0052 D4 + ADR-0111 (kế hoạch A5): chuyển khách giữa hai xe — ô trip.transfer (DRIVER và DRIVER_PARTNER assigned — nới N4, ADR-0053 :46 + ADR-0111 N4, mở khi A4 đã gộp).
  "GET /api/van-chuyen/cuoc-cua-toi/:id/xe-nhan": {
    DRIVER: { ma: 404, ly_do: "ô trip.transfer assigned; chuyến lạ / không phải chuyến mình đang lái → 404 TRƯỚC khi đọc tham số" },
    DRIVER_PARTNER: { ma: 404, ly_do: "ô trip.transfer assigned (N4); chuyến lạ / không phải chuyến mình đang lái → 404 TRƯỚC khi đọc tham số" },
  },
  // ADR-0111 (gói A5): gửi / rút đề nghị — khuôn lệnh tài xế (trip.transfer assigned → 403 ở cổng đầu; có ô mà không lái chuyến / đề nghị lạ → 404 TRƯỚC khi đọc thân).
  "POST /api/van-chuyen/cuoc-cua-toi/:id/de-nghi": {
    DRIVER: { ma: 404, ly_do: "chuyến lạ / không phải chuyến mình đang lái → 404 TRƯỚC khi đọc thân" },
    DRIVER_PARTNER: { ma: 404, ly_do: "ô trip.transfer assigned (N4): có ô mà không lái chuyến / đề nghị lạ → 404 TRƯỚC khi đọc thân" },
  },
  "POST /api/van-chuyen/de-nghi/:rid/rut": {
    DRIVER: { ma: 404, ly_do: "đề nghị lạ / không phải xe mình đang lái → 404 TRƯỚC khi đọc thân" },
    DRIVER_PARTNER: { ma: 404, ly_do: "ô trip.transfer assigned (N4): có ô mà không lái chuyến / đề nghị lạ → 404 TRƯỚC khi đọc thân" },
  },
  "POST /api/van-chuyen/de-nghi/:rid/nhan": {
    DRIVER: { ma: 404, ly_do: "đề nghị lạ / không phải xe nhận mình đang lái → 404 TRƯỚC khi đọc thân" },
    DRIVER_PARTNER: { ma: 404, ly_do: "ô trip.transfer assigned (N4): có ô mà không lái chuyến / đề nghị lạ → 404 TRƯỚC khi đọc thân" },
  },
  "POST /api/van-chuyen/de-nghi/:rid/khong-nhan": {
    DRIVER: { ma: 404, ly_do: "đề nghị lạ / không phải xe nhận mình đang lái → 404 TRƯỚC khi đọc thân" },
    DRIVER_PARTNER: { ma: 404, ly_do: "ô trip.transfer assigned (N4): có ô mà không lái chuyến / đề nghị lạ → 404 TRƯỚC khi đọc thân" },
  },
  "GET /api/van-chuyen/de-nghi-cua-toi": {
    DRIVER: { ma: 200, ly_do: "đề nghị chuyển khách của chuyến CHÍNH MÌNH đang lái (mã chuyến, số khách, tên điểm — không tên khách, SĐT, mã đơn)" },
    DRIVER_PARTNER: { ma: 200, ly_do: "ô trip.transfer assigned (N4): đề nghị của chuyến CHÍNH MÌNH đang lái (không có chuyến nào → danh sách rỗng)" },
  },
  // A4 T7 (ADR-0053 D8.3): Từ chối chuyến — ô trip.refuse: DRIVER none, DRIVER_PARTNER assigned.
  "POST /api/van-chuyen/cuoc-cua-toi/:id/tu-choi": {
    DRIVER: { ma: 403, ly_do: "ô trip.refuse none (tài xế công ty không Từ chối — ADR-0053 D8.3) → 403 ở bước đầu, trước mọi truy vấn" },
    DRIVER_PARTNER: { ma: 404, ly_do: "ô trip.refuse assigned; chuyến lạ / không phải chuyến mình đang lái → 404 TRƯỚC khi đọc thân (G-A4-15)" },
  },
  // A4 T8 (ADR-0053 D9): báo bận của tôi — ô unavailability.self: DRIVER none, DRIVER_PARTNER own (khung luôn của chính mình).
  "GET /api/van-chuyen/ban/cua-toi": {
    DRIVER: { ma: 403, ly_do: "ô unavailability.self none (Đợt 6 chỉ mở cho tài xế đối tác — 0053:49)" },
    DRIVER_PARTNER: { ma: 200, ly_do: "khung bận của CHÍNH mình + danh mục lý do bận — không dữ liệu đơn / khách / tiền" },
  },
  "POST /api/van-chuyen/ban": {
    DRIVER: { ma: 403, ly_do: "ô unavailability.self none → 403 trước thân" },
    DRIVER_PARTNER: { ma: 400, ly_do: "thân rỗng → 400 (khung của chính mình; không nhận id tài xế từ thân)" },
  },
  "POST /api/van-chuyen/ban/:id/rut": {
    DRIVER: { ma: 403, ly_do: "ô unavailability.self none → 403 trước mọi truy vấn" },
    DRIVER_PARTNER: { ma: 404, ly_do: "khung lạ / không phải của mình → 404 (SQL lọc driver_party_id của người gọi)" },
  },
  // ADR-0219 Đ3: hàng chờ phiếu đăng ký và gửi lại thư sang cổng staff — ô registration.queue.view = none ở cả hai mã tài xế ⇒ 403 ở đầu thân, trước mọi truy vấn.
  "GET /api/dang-ky/hang-cho": { ma: 403, ly_do: "ô registration.queue.view none → 403 trước mọi truy vấn; không dữ liệu phiếu" },
  "POST /api/dang-ky/phieu/:id/gui-lai-thu": { ma: 403, ly_do: "như trên — ô registration.queue.view none → 403 trước khi đọc phiếu" },
  // ADR-0264 Đ2: Thùng rác của phiếu đăng ký (cổng staff như hàng chờ) — ô data.trash / data.restore none ở cả hai mã tài xế ⇒ 403 ở đầu thân, trước mọi truy vấn.
  "GET /api/dang-ky/thung-rac": { ma: 403, ly_do: "ô data.restore none → 403 trước mọi truy vấn; không dữ liệu phiếu" },
  "POST /api/dang-ky/phieu/:id/xoa": { ma: 403, ly_do: "ô data.trash none → 403 trước khi đọc phiếu" },
  "POST /api/dang-ky/phieu/:id/khoi-phuc": { ma: 403, ly_do: "ô data.restore none → 403 trước khi đọc thân, phiếu" },
  "GET /api/dang-ky/hau-kiem/cua-toi": { ma: 200, ly_do: "ADR-0257 Đ4.2: thẻ hậu kiểm của CHÍNH MÌNH (ô party.self.view own, như «Hồ sơ của tôi») — chỉ kết luận về tài khoản người gọi; tài xế không có phiếu do máy mở ⇒ canBoSung null; không dữ liệu đơn" },
  // ADR-0175 Đ3 (vé Tour Đảo Đợt 2): quét vé — ô ve.quet.xem = any (Tài xế công ty quét chỉ-xem), ô ve.quet.tinh = none; Tài xế đối tác không có ô nào.
  "GET /api/ve/quet/quyen": {
    DRIVER: { ma: 200, ly_do: "chỉ báo được tính đã dùng hay không ({ tinh: false }) — không dữ liệu đơn / khách / tiền" },
    DRIVER_PARTNER: { ma: 403, ly_do: "không có ô quét vé nào → 403 ở bước đầu" },
  },
  "POST /api/ve/quet": {
    DRIVER: { ma: 200, ly_do: "thân rỗng = mã lạ: trả kết quả đỏ «mã lạ», không ghi lượt, không dữ liệu đơn / khách / tiền" },
    DRIVER_PARTNER: { ma: 403, ly_do: "không có ô quét vé nào → 403 ở bước đầu, trước khi đọc thân" },
  },
  // ADR-0232 Đ4 (Ảnh bàn giao, NGOÀI cổng đơn): Tài xế công ty có ô tải (assigned, theo chuyến) và xem (own — ảnh mình gửi) ⇒ qua cổng ô, gặp đơn / ảnh lạ ⇒ 404;
  // Tài xế đối tác không có ô nào ⇒ 403 ở bước đầu, trước mọi tra cứu. Không route nào trả dữ liệu đơn / khách / tiền.
  "POST /api/anh-ban-giao/don/:orderId": {
    DRIVER: { ma: 404, ly_do: "ô order.photo.upload assigned ⇒ qua bước đầu; đơn lạ ⇒ 404 (không ghi gì)" },
    DRIVER_PARTNER: { ma: 403, ly_do: "không có ô Ảnh bàn giao nào ⇒ 403 trước mọi tra cứu" },
  },
  "GET /api/anh-ban-giao/don/:orderId/tom-tat": {
    DRIVER: { ma: 404, ly_do: "ô order.photo.view own ⇒ qua bước đầu; đơn lạ ⇒ 404" },
    DRIVER_PARTNER: { ma: 403, ly_do: "như trên — 403 trước mọi tra cứu" },
  },
  "GET /api/anh-ban-giao/don/:orderId": {
    DRIVER: { ma: 404, ly_do: "ô order.photo.view own ⇒ qua bước đầu; đơn lạ ⇒ 404" },
    DRIVER_PARTNER: { ma: 403, ly_do: "như trên — 403 trước mọi tra cứu" },
  },
  "GET /api/anh-ban-giao/anh/:anhId": {
    DRIVER: { ma: 404, ly_do: "ô order.photo.view own ⇒ qua bước đầu; ảnh lạ ⇒ 404" },
    DRIVER_PARTNER: { ma: 403, ly_do: "như trên — 403 trước mọi tra cứu" },
  },
  "POST /api/ve/quet/:id/bo": {
    DRIVER: { ma: 400, ly_do: "thân rỗng thiếu lý do → 400 TRƯỚC khi tra lượt quét (không lộ lượt nào có thật); bỏ lượt thật còn bị chặn ở bước sau (không phải người quét / Quản trị)" },
    DRIVER_PARTNER: { ma: 403, ly_do: "không có ô quét vé nào → 403 ở bước đầu" },
  },
};
const mucCua = (k: string, ma: string): MucBang => {
  const m = BANG_STAFF[k]!;
  return "ma" in m ? m : m[ma as "DRIVER" | "DRIVER_PARTNER"];
};

function setup() {
  const w = world();
  seedStaff(w.sqlite, { id: DRIVER, phone: "0900000006", name: "Tài xế", perms: ["DRIVER"] });
  seedStaff(w.sqlite, { id: DRIVER_PARTNER, phone: "0900000007", name: "Tài xế đối tác", perms: ["DRIVER_PARTNER"] });
  seedStaff(w.sqlite, { id: SALES, phone: "0900000001", name: "An", perms: ["SALES"] });
  w.sqlite.exec(`INSERT INTO orders (id, order_code, staff_id, status, customer_name, customer_phone, created_at, updated_at)
                 VALUES ('${DON}', 'TD-THU-01', '${SALES}', 'confirmed', 'Khách Thử', '0900000011', '2026-09-01T00:00:00.000Z', '2026-09-01T00:00:00.000Z')`);
  return w;
}
const dienThamSo = (path: string) => (path.startsWith("/api/orders/:id/") ? path.replace(":id", DON) : path.replace(/:[A-Za-z]+/g, LA));
const khoa = (r: { method: string; path: string }) => `${r.method} ${r.path}`;

test("danh sách route đủ: 17 module có route; mỗi route cổng staff có đúng một dòng ở BANG_STAFF (và ngược lại)", () => {
  assert.ok(ROUTES.length >= 110, `ít nhất 110 route (ảnh chụp route-access), thấy ${ROUTES.length}`);
  assert.deepEqual(Object.keys(BANG_STAFF).sort(), ROUTES.filter((r) => r.access === "staff").map(khoa).sort(), "route staff mới phải được QUYẾT cho tài xế (thêm dòng BANG_STAFF)");
});

for (const [ma, id] of TAI_XE) {
  test(`ADR-0040 D3 + ADR-0048 D2: tài khoản CHỈ-${ma} gọi MỌI route cổng office / orders / admin → 403 forbidden ở CỔNG (đúng câu của cổng)`, async () => {
    const w = setup();
    const cong = ROUTES.filter((r) => r.access === "office" || r.access === "orders" || r.access === "admin");
    assert.ok(cong.length >= 70, `chống bài rỗng: ${cong.length} route sau cổng`);
    for (const r of cong) {
      const res = await w.call(r.method, dienThamSo(r.path), { as: id, body: r.method === "GET" ? undefined : {} });
      assert.equal(res.status, 403, `${ma} — ${khoa(r)} (${r.access}): ${res.text}`);
      assert.equal(res.json?.error?.code, "forbidden", `${ma} — ${khoa(r)}`);
      assert.ok(CAU_CONG.has(res.json.error.message), `${ma} — ${khoa(r)}: 403 phải là của CỔNG, thấy "${res.json.error.message}"`);
    }
  });

  test(`ADR-0040 D3 + ADR-0048 D2: ${ma} — mọi route cổng staff trả ĐÚNG mã đã quyết ở BANG_STAFF; không route nào trả dữ liệu đơn / khách / tiền`, async () => {
    const w = setup();
    for (const r of ROUTES.filter((x) => x.access === "staff")) {
      const res = await w.call(r.method, dienThamSo(r.path), { as: id, body: r.method === "GET" ? undefined : {} });
      const k = khoa(r);
      const muc = mucCua(k, ma);
      assert.equal(res.status, muc.ma, `${ma} — ${k} — ${muc.ly_do}: ${res.text.slice(0, 200)}`);
      for (const lo of ["TD-THU-01", "Khách Thử", "0900000011"]) assert.ok(!res.text.includes(lo), `${ma} — ${k}: lộ dữ liệu đơn "${lo}"`);
    }
  });
}
