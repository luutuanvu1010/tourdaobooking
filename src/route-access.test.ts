// LƯỚI CHỐNG HỒI QUY MỨC TRUY CÁP (public/staff/office/admin) — KHÔNG PHẢI TRỌNG TÀI ĐÚNG/SAI (ADR-0002 điều 8.2/8.5: mặc định từ chối).
// Mảng SNAPSHOT dưới đây là ảnh chụp mức truy cập của TOÀN BỘ route hiện có, ĐÃ DUYỆT tại thời điểm viết bài kiểm này (2026-09-22).
// Bất kỳ thay đổi THẬT nào về "ai được gọi route nào" — thêm route, bớt route, hay đổi `access` — PHẢI sửa SNAPSHOT trong CÙNG một lần sửa,
// không thì bài kiểm này đỏ. Người rà soát PR: một diff vào tệp này là cờ báo "quyền truy cập vừa đổi" — đọc kỹ SNAPSHOT thay đổi ở đâu
// trước khi duyệt, đừng chỉ chạy `npm test` rồi cho qua.
//
// Trước bài kiểm này, không có bài kiểm tự động nào đọc TRỰC TIẾP `access` thật mà route khai (C-2, người kiểm độc lập 2026-09-22): một tay
// gõ nhầm "admin" thành "staff" (hay ngược lại) ở `route(method, path, access, handler)` không bị bất kỳ bài kiểm nào bắt.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import * as esbuild from "esbuild";
import type { AppModule } from "./shared/router.ts";

const SRC_DIR = fileURLToPath(new URL(".", import.meta.url));

interface RouteSnapshot {
  method: string;
  path: string;
  access: string;
}

/**
 * Gói MỘT module bằng esbuild rồi nạp qua `data:` URL — như `src/modules/accounts/patch-staff.test.ts` và
 * `src/modules/dispatch/service.test.ts` đã làm: mã nguồn của module import module khác bằng đường dẫn KHÔNG đuôi
 * (`../staff`, `../audit`…) — đúng cho `tsc`/wrangler nhưng bộ giải ESM của Node thì không giải được, nên không import
 * thẳng `index.ts` vào bài kiểm `node --test` được. Gói bằng esbuild (đúng công cụ dự án dùng để build) rồi nạp bản gói:
 * vẫn là MÃ THẬT của route (kể cả `access` khai trong đó), không phải bản chép tay.
 */
async function loadModule(entry: string): Promise<Record<string, AppModule>> {
  const built = await esbuild.build({
    entryPoints: [new URL(entry, import.meta.url).pathname],
    bundle: true,
    format: "esm",
    platform: "neutral",
    target: "es2022",
    write: false,
  });
  const code = Buffer.from(built.outputFiles[0]!.text).toString("base64");
  return (await import(`data:text/javascript;base64,${code}`)) as Record<string, AppModule>;
}

/** 17 module có route, đúng tên tệp + tên export như `src/index.ts` (gốc lắp ráp) dùng. */
const MODULES: readonly { entry: string; exportName: string }[] = [
  { entry: "./modules/accounts/index.ts", exportName: "accountsModule" },
  { entry: "./modules/anh-ban-giao/index.ts", exportName: "anhBanGiaoModule" },
  { entry: "./modules/audit/index.ts", exportName: "auditModule" },
  { entry: "./modules/auth/index.ts", exportName: "authModule" },
  { entry: "./modules/bangtin/index.ts", exportName: "bangtinModule" },
  { entry: "./modules/billing/index.ts", exportName: "billingModule" }, // sổ tiền lượt 1 (ADR-0024 điều 1)
  { entry: "./modules/catalog/index.ts", exportName: "catalogModule" },
  { entry: "./modules/company/index.ts", exportName: "companyModule" },
  { entry: "./modules/dispatch/index.ts", exportName: "dispatchModule" },
  { entry: "./modules/feedback/index.ts", exportName: "feedbackModule" },
  { entry: "./modules/giao-dien/index.ts", exportName: "giaoDienModule" },
  { entry: "./modules/locations/index.ts", exportName: "locationsModule" },
  { entry: "./modules/maintenance/index.ts", exportName: "maintenanceModule" },
  { entry: "./modules/orders/index.ts", exportName: "ordersModule" },
  { entry: "./modules/parties/index.ts", exportName: "partiesModule" },
  { entry: "./modules/pricing/index.ts", exportName: "pricingModule" }, // sổ đại lý đợt 1 (ADR-0077, ADR-0078 B1)
  { entry: "./modules/receipt/index.ts", exportName: "receiptModule" }, // sổ tiền lượt 1 (ADR-0024 điều 1 — hạng KHONG_BANG)
  { entry: "./modules/thongbao/index.ts", exportName: "thongbaoModule" },
  { entry: "./modules/van-chuyen/index.ts", exportName: "vanChuyenModule" }, // ADR-0040 D1
  { entry: "./modules/tro-ly/index.ts", exportName: "troLyModule" }, // ADR-0066: trợ lý Hỗ trợ
  { entry: "./modules/ve-dien-tu/index.ts", exportName: "veDienTuModule" }, // ADR-0153 (đề xuất): kho vé điện tử — khung chưa có route; mỗi route mới phải vào SNAPSHOT
  { entry: "./modules/dang-ky/index.ts", exportName: "dangKyModule" }, // ADR-0206: đăng ký đối tác tự đăng ký; route công khai kiểm cookie đăng ký trong thân (bài src/dang-ky-route-dong.test.ts)
];

/** Sắp xếp tất định: theo `path` rồi theo `method` (so sánh chuỗi thường, không qua `localeCompare`). */
function sortRoutes(routes: RouteSnapshot[]): RouteSnapshot[] {
  return [...routes].sort((a, b) => {
    if (a.path !== b.path) return a.path < b.path ? -1 : 1;
    if (a.method !== b.method) return a.method < b.method ? -1 : 1;
    return 0;
  });
}

async function collectRealRoutes(): Promise<RouteSnapshot[]> {
  const out: RouteSnapshot[] = [];
  for (const m of MODULES) {
    const loaded = await loadModule(m.entry);
    const appModule = loaded[m.exportName];
    assert.ok(appModule && Array.isArray(appModule.routes), `không nạp được "${m.exportName}" (có .routes) từ ${m.entry}`);
    for (const r of appModule.routes) out.push({ method: r.method, path: r.path, access: r.access });
  }
  return sortRoutes(out);
}

// Ảnh chụp ĐÃ DUYỆT — lấy bằng `grep -n 'route(' src/modules/*/index.ts` ngày 2026-09-22, đọc từng dòng để chắc đúng (không đoán).
// 73 route trên 12 module (55 gốc + 2 route ADR-0014 Phase B: handler-cancel, handler-money-edit + 1 route "việc của tôi": dispatch/mine
// + 1 route Trang chủ mới 2026-09-23: GET /api/orders/dashboard + 2 route passkey công khai 2026-09-23 (ADR-0016): đăng nhập bằng Face ID
// + 8 route passkey tự phục vụ/quản trị 2026-09-23 (ADR-0016): bật/gỡ Face ID, đặt PIN bằng Face ID
// + 2 route vai 2026-09-24 (ADR-0018) + 1 route bắt tay Bảng tin 2026-09-26 (ADR-0022): GET /api/bang-tin, module bangtin
// + 1 route 2026-09-27 (ADR-0033): GET /api/catalog/for-order — danh mục cho người lập đơn)
// — đếm lại bằng `grep -c 'route(' src/modules/*/index.ts` khi nghi ngờ con số này lệch.
const SNAPSHOT: RouteSnapshot[] = sortRoutes([
  { method: "POST", path: "/api/account/change-pin", access: "staff" },
  { method: "GET", path: "/api/audit", access: "admin" },
  { method: "GET", path: "/api/auth/config", access: "public" },
  { method: "GET", path: "/api/dang-ky/cau-hinh", access: "public" }, // ADR-0206 Đ6 (đợt 1 Task 3): công tắc, loại mở, mục bắt buộc, phiên bản chính sách — không cookie, không con số chống lạm dụng
  { method: "POST", path: "/api/dang-ky/ma", access: "public" }, // ADR-0206 Đ6, Đ8: xin mã gửi email — Turnstile + bộ đếm `dk:`; luôn cùng một câu trả lời
  { method: "POST", path: "/api/dang-ky/xac-nhan", access: "public" }, // ADR-0206 Đ6: nhập mã — đúng thì CẤP cookie đăng ký (không route nào ở đây đọc nó)
  { method: "GET", path: "/api/chinh-sach-rieng-tu", access: "public" }, // ADR-0206 Đ6, ADR-0200 Đ3 (module parties): chính sách riêng tư hiệu lực — chỉ phiên bản, ngày hiệu lực, toàn văn
  { method: "GET", path: "/api/dang-ky/phieu", access: "public" }, // ADR-0206 Đ6 (đợt 1 Task 4): phiếu CỦA CHÍNH người đăng ký — cổng là cookie đăng ký kiểm trong thân route (phiếu lấy từ cookie, không từ đường dẫn)
  { method: "PUT", path: "/api/dang-ky/phieu", access: "public" }, // lưu nháp (chọn loại đối tác)
  { method: "POST", path: "/api/dang-ky/phieu/gui", access: "public" }, // gửi / gửi lại: bản khai bất biến
  { method: "POST", path: "/api/dang-ky/phieu/rut", access: "public" }, // rút phiếu (kèm quyết gỡ tệp chờ, ADR-0208 Đ7)
  { method: "POST", path: "/api/dang-ky/phien/thoat", access: "public" }, // đăng xuất phiên đăng ký (chủ dự án 10/12): chỉ trả Set-Cookie xoá td_dang_ky; không đọc, không ghi
  { method: "POST", path: "/api/dang-ky/phieu/dat-pin", access: "public" }, // ADR-0207 Đ7 (đợt 1 Task 9): người được duyệt tự đặt PIN — cookie đăng ký + mã email MỚI kiểm trong thân; KHÔNG cấp td_session
  { method: "POST", path: "/api/dang-ky/phieu/tep", access: "public" }, // ADR-0208 Đ2: tải tệp vào ô của phiếu — công khai, cổng là cookie đăng ký td_dang_ky kiểm trong thân route (ADR-0206 Đ7)
  // ADR-0207 Đ9 (đợt 1 Task 6): bước xác minh phiếu đăng ký — cổng accounts; thân hỏi registration.queue.view (hàng chờ) hoặc party.verify + party.view (+ party.verify.attachment cho số, ảnh).
  { method: "GET", path: "/api/dang-ky/chinh-sach", access: "accounts" }, // registration.policy.write (chỉ Toàn quyền) — ADR-0206 Đ9 chỗ mở, đóng đăng ký (Task 12 vòng sửa 1): công tắc, loại mở
  { method: "POST", path: "/api/dang-ky/chinh-sach", access: "accounts" }, // registration.policy.write — thêm một dòng dk_policy (chỉ đổi công tắc và loại mở), khoá lạc quan
  { method: "POST", path: "/api/dang-ky/noi-dung-gioi-thieu", access: "accounts" }, // registration.policy.write — ADR-0262: thêm một dòng dk_intro_content (Nội dung trang giới thiệu), khoá «có người vừa sửa» riêng
  { method: "GET", path: "/api/dang-ky/hang-cho", access: "staff" }, // ADR-0219 Đ3: người xác minh (cổng office) và người duyệt (cổng accounts) không chung cổng nào ⇒ staff + registration.queue.view trong thân
  // ADR-0219 Đ3: bước xác minh (Quản lý bán hàng, Toàn quyền) — cổng office + registration.verify + party.view
  { method: "GET", path: "/api/dang-ky/thung-rac", access: "staff" }, // ADR-0264 Đ2: mục «Phiếu đăng ký» của Thùng rác — thân hỏi data.restore (chỉ Quản trị hệ thống)
  { method: "POST", path: "/api/dang-ky/phieu/:id/xoa", access: "staff" }, // ADR-0264 Đ2: Xoá phiếu ở hàng chờ của người gọi — cổng staff như hàng chờ; thân hỏi data.trash
  { method: "POST", path: "/api/dang-ky/phieu/:id/khoi-phuc", access: "staff" }, // ADR-0264 Đ2: Khôi phục phiếu — thân hỏi data.restore
  { method: "GET", path: "/api/dang-ky/phieu/:id", access: "office" },
  { method: "POST", path: "/api/dang-ky/phieu/:id/sua-thay", access: "office" }, // ADR-0264 Đ1: người xác minh sửa thay bản khai (registration.verify + party.view)
  { method: "POST", path: "/api/dang-ky/phieu/:id/ket-luan", access: "office" },
  { method: "POST", path: "/api/dang-ky/phieu/:id/xem-so", access: "office" },
  { method: "GET", path: "/api/dang-ky/phieu/:id/tep/:tid", access: "office" },
  { method: "POST", path: "/api/dang-ky/phieu/:id/dat", access: "office" },
  { method: "POST", path: "/api/dang-ky/phieu/:id/bo-sung", access: "office" },
  { method: "POST", path: "/api/dang-ky/phieu/:id/tu-choi", access: "office" },
  // ADR-0207 Đ4, Đ7, Đ9 (đợt 1 Task 8): bước DUYỆT — thân hỏi account.create (Nhân sự, Toàn quyền); màn duyệt riêng không ảnh, không số giấy tờ
  { method: "GET", path: "/api/dang-ky/phieu/:id/xem-duyet", access: "accounts" },
  { method: "POST", path: "/api/dang-ky/phieu/:id/duyet", access: "accounts" },
  { method: "POST", path: "/api/dang-ky/phieu/:id/tu-choi-duyet", access: "accounts" },
  { method: "POST", path: "/api/dang-ky/phieu/:id/gui-lai-loi-moi", access: "accounts" },
  { method: "POST", path: "/api/dang-ky/phieu/:id/tra-ve-xac-minh", access: "accounts" }, // registration.approve (ADR-0219 Đ2; trước là account.create) — ADR-0207 Đ5 «Trả về xác minh» (rà soát cuối I-3)
  { method: "POST", path: "/api/dang-ky/phieu/:id/gui-lai-thu", access: "staff" }, // ADR-0219 Đ3: cổng staff như hàng chờ; // registration.queue.view ở cổng + ô theo bước trong thân — ADR-0206 Đ13 gửi lại thư báo (rà soát cuối I-1)
  // ADR-0257 Đ4.2 (Task 6): hậu kiểm tài khoản do máy mở — ba kết luận ở cổng office, thân hỏi registration.verify VÀ party.view (ADR-0219); thẻ «Cần bổ sung» của CHÍNH đối tác ở cổng staff
  // (không ô — chỉ đọc kết luận về tài khoản của người gọi).
  { method: "POST", path: "/api/dang-ky/hau-kiem/:id/dat", access: "office" },
  { method: "POST", path: "/api/dang-ky/hau-kiem/:id/bo-sung", access: "office" },
  { method: "POST", path: "/api/dang-ky/hau-kiem/:id/ngung", access: "office" },
  { method: "GET", path: "/api/dang-ky/hau-kiem/cua-toi", access: "staff" },
  { method: "GET", path: "/api/bang-tin", access: "staff" }, // bắt tay WebSocket Bảng tin (ADR-0022) — mọi tài khoản đăng nhập; nhãn nhận tin tính ở máy chủ bằng can()
  { method: "POST", path: "/api/auth/login", access: "public" },
  { method: "POST", path: "/api/auth/quen-pin/gui-ma", access: "public" }, // ADR-0263: «Quên mã PIN» — gửi mã tới email đăng nhập (cùng câu mọi ca)
  { method: "POST", path: "/api/auth/quen-pin/dat-pin", access: "public" }, // ADR-0263: đặt PIN bằng mã; không cấp phiên
  { method: "POST", path: "/api/auth/logout", access: "public" },
  { method: "POST", path: "/api/auth/session-ended", access: "public" }, // lý do máy này vừa bị đăng xuất (ADR-0075) — chỉ trả khi chữ ký token đúng
  { method: "GET", path: "/api/auth/me", access: "staff" },
  { method: "POST", path: "/api/auth/xem-nhu-vai", access: "staff" }, // ADR-0180: Toàn quyền bật xem như vai trò khác — cổng xét quyền THẬT trong handler (module accounts)
  { method: "DELETE", path: "/api/auth/xem-nhu-vai", access: "staff" }, // ADR-0180: thoát chế độ đó
  { method: "POST", path: "/api/account/dung-thu-vai", access: "staff" }, // ADR-0223 Đ3.1: tài khoản dùng thử chọn vai trò cho phiên — chỉ bản dùng thử (bản chính 404), chỉ đúng tài khoản dùng thử
  { method: "POST", path: "/api/auth/passkey/login", access: "public" }, // đăng nhập bằng Face ID (ADR-0016) — tự gọi maintenanceBlock, không qua cổng bảo trì của router
  { method: "POST", path: "/api/auth/passkey/options", access: "public" }, // xin thách thức WebAuthn để đăng nhập
  { method: "POST", path: "/api/auth/mfa/verify", access: "public" }, // bước hai của đăng nhập PIN (ADR-0074) — cổng là cookie chờ td_mfa_pending (khoá ký riêng, 5 phút); tự gọi maintenanceBlock
  // ADR-0074 điều 4 (Phần C Task 2): gửi mã email ở bước hai — cổng là cookie chờ purpose "verify" + yếu tố EMAIL sống; tự gọi maintenanceBlock; hạn mức mfa-mail:<id> 3 thư / 15 phút.
  { method: "POST", path: "/api/auth/mfa/email", access: "public" },
  // ADR-0074 điều 5 (Phần B Task 6): bật lại lớp hai ở bước đăng nhập trong cửa sổ 24 giờ sau khi Quản trị/Toàn quyền tắt — cổng là cookie chờ purpose "enroll"
  // (+ cửa sổ còn mở, chưa có yếu tố); tự gọi maintenanceBlock; confirm có hạn mức mfa:<id>.
  { method: "POST", path: "/api/auth/mfa/enroll/start", access: "public" },
  { method: "POST", path: "/api/auth/mfa/enroll/confirm", access: "public" },
  { method: "GET", path: "/api/catalog", access: "office" }, // ADR-0033 (2026-09-27): về cổng office như ADR-0019 điều 1 — đảo có chủ đích bản 1.15 (ADR-0028 điều 1: orders)
  { method: "GET", path: "/api/catalog/for-order", access: "orders" }, // ADR-0033: danh mục cho form lập đơn (Đối tác, Thực tập); chốt chặn thật là can(order.create) trong thân
  { method: "GET", path: "/api/catalog/quan-ly-ban", access: "office" }, // ADR-0169 Đ5: mã, tên, nhóm, đã ngừng bán; thân hỏi admin.manage hoặc catalog.hidden.write, chặn tài khoản giữ Đối tác
  { method: "PUT", path: "/api/catalog/:code/ngung-ban", access: "office" }, // ADR-0169 Đ5: thân hỏi catalog.hidden.write, chặn tài khoản giữ Đối tác
  { method: "POST", path: "/api/catalog", access: "admin" }, // ADR-0242 Đ2: Thêm dịch vụ — thân hỏi admin.manage, chặn tài khoản giữ Đối tác
  { method: "PUT", path: "/api/catalog/:code", access: "admin" }, // ADR-0242 Đ2: Sửa dịch vụ — như trên + chanGhiCauHinhDaXoa
  { method: "PATCH", path: "/api/catalog/:code", access: "admin" },
  { method: "POST", path: "/api/catalog/:code/ack", access: "admin" },
  { method: "DELETE", path: "/api/catalog/:code/override", access: "admin" },
  // ADR-0238 Phần 3 (Task 2): Thùng rác của dịch vụ — thân hỏi data.restore (danh sách, khôi phục) / quyenXoaDichVu (xoá).
  { method: "GET", path: "/api/catalog/thung-rac", access: "office" },
  { method: "POST", path: "/api/catalog/:code/xoa", access: "office" },
  { method: "POST", path: "/api/catalog/:code/khoi-phuc", access: "office" },
  // ADR-0238 Phần 3 (Task 3): Thùng rác của bảng hoa hồng — thân hỏi data.restore (danh sách, khôi phục) / quyenXoaCauHinhHoaHong (xoá).
  { method: "GET", path: "/api/pricing/thung-rac", access: "office" },
  { method: "POST", path: "/api/pricing/loai-doi-tac/:code/xoa", access: "office" },
  { method: "POST", path: "/api/pricing/loai-doi-tac/:code/khoi-phuc", access: "office" },
  { method: "POST", path: "/api/pricing/muc-ta/:code/xoa", access: "office" },
  { method: "POST", path: "/api/pricing/muc-ta/:code/khoi-phuc", access: "office" },
  { method: "POST", path: "/api/pricing/hoa-hong/:id/xoa", access: "office" },
  { method: "POST", path: "/api/pricing/hoa-hong/:id/khoi-phuc", access: "office" },
  // ADR-0247 (gói NỀN, 8/12/2026): Xoá / Khôi phục xe, giấy tờ xe, giấy tờ của hồ sơ (người và tổ chức chung đường dẫn), địa điểm và ba route của trang «Dữ liệu đã xoá» — cổng office;
  // thân hỏi data.restore (danh sách, khôi phục) / data.trash rồi quyenXoaXe, quyenXoaGiayToXe, quyenXoaGiayToNguoi | quyenXoaGiayToToChuc, quyenXoaDiaDiem (xoá).
  { method: "GET", path: "/api/van-chuyen/thung-rac", access: "office" },
  { method: "POST", path: "/api/van-chuyen/xe/:id/xoa", access: "office" },
  { method: "POST", path: "/api/van-chuyen/xe/:id/khoi-phuc", access: "office" },
  { method: "POST", path: "/api/van-chuyen/xe/:id/giay-to/:did/xoa", access: "office" },
  { method: "POST", path: "/api/van-chuyen/xe/:id/giay-to/:did/khoi-phuc", access: "office" },
  { method: "GET", path: "/api/parties/documents/thung-rac", access: "office" },
  { method: "POST", path: "/api/parties/:id/documents/:did/xoa", access: "office" },
  { method: "POST", path: "/api/parties/:id/documents/:did/khoi-phuc", access: "office" },
  { method: "GET", path: "/api/locations/thung-rac", access: "office" },
  { method: "POST", path: "/api/locations/:id/xoa", access: "office" },
  { method: "POST", path: "/api/locations/:id/khoi-phuc", access: "office" },
  // ADR-0267 bản một (12/12/2026): Xoá / Khôi phục chuyến xe, điểm đến, khu vực địa điểm, nhóm dịch vụ, đặc điểm dịch vụ — cổng office; thân hỏi data.restore (khôi phục) / data.trash rồi
  // quyenXoaChuyenXe, quyenXoaDiemDen, quyenXoaKhuVuc, quyenXoaNhomDichVu, quyenXoaDacDiem (xoá). Năm khối mới của trang «Dữ liệu đã xoá» đi chung ba route đọc đã có.
  { method: "POST", path: "/api/van-chuyen/chuyen/:id/xoa", access: "office" },
  { method: "POST", path: "/api/van-chuyen/chuyen/:id/khoi-phuc", access: "office" },
  { method: "POST", path: "/api/diem-den/:ma/xoa", access: "office" },
  { method: "POST", path: "/api/diem-den/:ma/khoi-phuc", access: "office" },
  { method: "POST", path: "/api/location-zones/:code/xoa", access: "office" },
  { method: "POST", path: "/api/location-zones/:code/khoi-phuc", access: "office" },
  { method: "POST", path: "/api/catalog/groups/:code/xoa", access: "office" },
  { method: "POST", path: "/api/catalog/groups/:code/khoi-phuc", access: "office" },
  { method: "POST", path: "/api/catalog/dac-diem/:code/xoa", access: "office" },
  { method: "POST", path: "/api/catalog/dac-diem/:code/khoi-phuc", access: "office" },
  { method: "GET", path: "/api/catalog/admin", access: "admin" },
  // ADR-0152 Đ3 (T7): đọc / gắn cho một dịch vụ cổng office (catalog.attribute.assign hoặc admin.manage, không Đối tác); định nghĩa và gắn theo nhóm cổng admin.
  { method: "GET", path: "/api/catalog/co-ve", access: "office" }, // ADR-0174 Đ4; thân hỏi catalog.ticket_flag.write
  { method: "POST", path: "/api/catalog/co-ve", access: "office" },
  { method: "GET", path: "/api/catalog/nguon-ve", access: "office" }, // ADR-0175 Đ1.2; thân hỏi catalog.ticket_flag.write, chặn Đối tác
  { method: "POST", path: "/api/catalog/nguon-ve", access: "office" },
  { method: "GET", path: "/api/catalog/so-ho-tro", access: "office" }, // ADR-0231; thân hỏi catalog.ticket_flag.write hoặc ve.phat-hanh, chặn Đối tác
  { method: "POST", path: "/api/catalog/so-ho-tro", access: "office" }, // ADR-0231; thân hỏi catalog.ticket_flag.write, chặn Đối tác
  { method: "GET", path: "/api/catalog/ngung-ban-ngay", access: "office" }, // ADR-0220 Đ4; thân hỏi catalog.hidden.write, chặn tài khoản giữ Đối tác
  { method: "POST", path: "/api/catalog/ngung-ban-ngay", access: "office" },
  { method: "POST", path: "/api/catalog/ngung-ban-ngay/:id/ket-thuc", access: "office" },
  { method: "GET", path: "/api/catalog/gia-mua-vu", access: "office" }, // ADR-0229 Đ8; thân hỏi catalog.seasonal.write, chặn tài khoản giữ Đối tác
  { method: "POST", path: "/api/catalog/gia-mua-vu", access: "office" },
  { method: "POST", path: "/api/catalog/gia-mua-vu/:id/duyet", access: "office" }, // thân hỏi catalog.seasonal.approve; người duyệt ≠ người đặt
  { method: "POST", path: "/api/catalog/gia-mua-vu/:id/ket-thuc", access: "office" },
  { method: "POST", path: "/api/catalog/gia-mua-vu/tran", access: "office" }, // thân hỏi catalog.seasonal.cap (chỉ Toàn quyền)
  { method: "GET", path: "/api/catalog/chinh-sach-gia", access: "office" }, // ADR-0266 Đ3; thân hỏi catalog.price_policy.write, chặn tài khoản giữ Đối tác
  { method: "POST", path: "/api/catalog/chinh-sach-gia", access: "office" },
  { method: "POST", path: "/api/catalog/chinh-sach-gia/:id/duyet", access: "office" }, // thân hỏi catalog.price_policy.approve; người duyệt ≠ người đặt
  { method: "POST", path: "/api/catalog/chinh-sach-gia/:id/ket-thuc", access: "office" },
  { method: "GET", path: "/api/catalog/:code/chi-tiet", access: "admin" }, // ADR-0201 Đ1; thân hỏi admin.manage
  { method: "PUT", path: "/api/catalog/:code/chi-tiet", access: "admin" },
  { method: "PUT", path: "/api/catalog/:code/anh", access: "admin" }, // ADR-0201 Đ3; thân hỏi admin.manage
  { method: "GET", path: "/api/catalog/:code/anh", access: "office" }, // ADR-0201 Đ3; thân hỏi money.view (như GET /api/catalog)
  // ADR-0232 (Ảnh bàn giao): NGOÀI cổng đơn — cổng staff vì Hướng dẫn viên, tài xế công ty cũng tải / xem; thân hỏi order.photo.upload / order.photo.view (phạm vi
  // assigned / own). Ẩn, xoá, hàng chờ: cổng office, thân hỏi order.photo.hide / order.photo.purge (chỉ Toàn quyền).
  { method: "POST", path: "/api/anh-ban-giao/don/:orderId", access: "staff" },
  { method: "GET", path: "/api/anh-ban-giao/don/:orderId/tom-tat", access: "staff" },
  { method: "GET", path: "/api/anh-ban-giao/don/:orderId", access: "staff" },
  { method: "GET", path: "/api/anh-ban-giao/anh/:anhId", access: "staff" },
  { method: "POST", path: "/api/anh-ban-giao/anh/:anhId/an", access: "office" },
  { method: "POST", path: "/api/anh-ban-giao/anh/:anhId/xoa", access: "office" },
  { method: "GET", path: "/api/anh-ban-giao/cho-xoa", access: "office" },
  { method: "POST", path: "/api/anh-ban-giao/cho-xoa/chay-lai", access: "office" },
  { method: "GET", path: "/api/catalog/dac-diem", access: "office" },
  { method: "GET", path: "/api/catalog/dac-diem/dem-chua-khai", access: "office" },
  { method: "POST", path: "/api/catalog/dac-diem", access: "admin" },
  { method: "POST", path: "/api/catalog/dac-diem/:code/gia-tri", access: "admin" },
  { method: "PATCH", path: "/api/catalog/dac-diem/gia-tri/:code", access: "admin" },
  { method: "PATCH", path: "/api/catalog/dac-diem/:code", access: "admin" },
  { method: "PUT", path: "/api/catalog/groups/:code/dac-diem/:attr", access: "admin" },
  { method: "PUT", path: "/api/catalog/:code/dac-diem/:attr", access: "office" },
  { method: "GET", path: "/api/catalog/dem-xung-dot", access: "admin" }, // huy hiệu thanh bên: CHỈ số dịch vụ lệch giá; cùng ô admin.manage (dem-xung-dot.test.ts)
  { method: "POST", path: "/api/catalog/sync", access: "office" }, // ADR-0186 (chủ duyệt 8/11): cổng office + ô catalog.sync trong thân route
  // ADR-0058 Đ4 (2026-09-30, Task A3): năm route nhóm dịch vụ — cổng admin + can(admin.manage) dòng đầu thân
  { method: "GET", path: "/api/catalog/groups", access: "admin" },
  { method: "POST", path: "/api/catalog/groups", access: "admin" },
  { method: "PATCH", path: "/api/catalog/groups/:code", access: "admin" },
  { method: "PUT", path: "/api/catalog/group-assignments", access: "admin" },
  { method: "GET", path: "/api/catalog/:code/group-history", access: "admin" },
  { method: "PUT", path: "/api/catalog/:code/transfer-rule", access: "admin" }, // ADR-0149 Đ1: ô «Được đón không» của dịch vụ — cổng admin + can(admin.manage) dòng đầu thân
  { method: "GET", path: "/api/company", access: "public" },
  { method: "GET", path: "/api/dispatch/assignees", access: "office" },
  { method: "GET", path: "/api/dispatch/ban-hang-moi", access: "orders" }, // ADR-0142: danh sách Bán hàng để mời lúc lập (mã + tên) — thân hỏi can(dispatch.sales.invitees)
  { method: "GET", path: "/api/dispatch/ban-hang", access: "orders" }, // ADR-0142: Bán hàng phụ trách + lời mời của các đơn (≤ 30) — lọc từng đơn bằng can(order.view); Đối tác, Thực tập chỉ nhận tên
  { method: "GET", path: "/api/dispatch/handlers", access: "orders" }, // ADR-0019 điều 1: màn đơn; thân hỏi can(order.view) không ngữ cảnh
  { method: "GET", path: "/api/dispatch/mine", access: "staff" }, // "việc của tôi" (FIELD) — ADR-0014 điều 6/11, tự khoanh phạm vi bằng staff.id
  // ADR-0032 (hạn mức Từ chối, 2026-10-23): bảng số lần (admin.manage), đổi cài đặt / đặt lại (settings.ops) — can() dòng đầu thân
  { method: "GET", path: "/api/dispatch/han-muc-tu-choi", access: "admin" },
  { method: "POST", path: "/api/dispatch/han-muc-tu-choi/chinh-sach", access: "admin" },
  { method: "POST", path: "/api/dispatch/han-muc-tu-choi/dat-lai", access: "admin" },
  { method: "GET", path: "/api/feedback", access: "admin" },
  { method: "POST", path: "/api/feedback", access: "staff" },
  { method: "GET", path: "/api/feedback/:id", access: "staff" },
  { method: "PATCH", path: "/api/feedback/:id", access: "admin" },
  { method: "POST", path: "/api/feedback/:id/messages", access: "staff" },
  { method: "POST", path: "/api/feedback/:id/claim", access: "staff" }, // ADR-0119 Việc 5c — nhận việc cho mình (quyenPhieu xuLy; 409 taken khi đã có người giữ)
  { method: "PATCH", path: "/api/feedback/:id/xu-ly", access: "staff" }, // ADR-0119 Việc 5c — đổi trạng thái / giao việc theo nhóm (quyenPhieu; giao việc cần giaoViecChoNguoiKhac)
  { method: "POST", path: "/api/feedback/:id/transfer", access: "staff" }, // ADR-0119 Việc 5d — chuyển nhóm (quyenPhieu chuyenNhom: Trưởng nhóm đang giữ phiếu, Toàn quyền)
  { method: "GET", path: "/api/feedback/badge", access: "staff" },
  { method: "GET", path: "/api/feedback/mine", access: "staff" },
  { method: "GET", path: "/api/feedback/teams", access: "staff" },
  { method: "GET", path: "/api/feedback/my-orders", access: "staff" }, // ADR-0127 Việc 3 — đơn do chính mình lập để gắn vào phiếu (can order.view, ownerId = người gọi)
  { method: "GET", path: "/api/feedback/teams/:id/members", access: "staff" }, // ADR-0127 Việc 4 — ứng viên giao việc (quyenPhieu giaoViecChoNguoiKhac của nhóm đó; chỉ đọc)
  { method: "GET", path: "/api/feedback/:id/messages", access: "staff" }, // ADR-0127 Việc 4 — tuyến làm mới khung trò chuyện (quyenPhieu doc như chi tiết; KHÔNG ghi mốc đã xem)
  { method: "GET", path: "/api/feedback/:id/tep/:tid", access: "staff" }, // ADR-0144 đ3, đ4 — mở tệp kèm tin (quyenPhieu doc + cùng đoạn lọc ghi chú nội bộ; nhật ký trước đọc kho)
  { method: "POST", path: "/api/feedback/:id/tep/:tid/go", access: "staff" }, // ADR-0144 đ6 — gỡ tệp gửi nhầm (CHỈ Toàn quyền: can feedback.triage)
  { method: "GET", path: "/api/feedback/tep-cho-xoa", access: "staff" }, // ADR-0144 đ5 — hàng chờ xoá kho tệp vé (can feedback.triage), DTO chỉ mã
  { method: "POST", path: "/api/feedback/tep-cho-xoa/chay-lai", access: "staff" }, // chạy lại xoá kho SAU lô quyết xoá (Hiến chương 5.16) — can feedback.triage
  { method: "GET", path: "/api/feedback/queue", access: "staff" },
  { method: "GET", path: "/api/feedback/admin/teams", access: "staff" },
  { method: "POST", path: "/api/feedback/admin/teams", access: "staff" },
  { method: "PATCH", path: "/api/feedback/admin/teams/:id", access: "staff" },
  { method: "PUT", path: "/api/feedback/admin/teams/:id/members/:staffId", access: "staff" },
  { method: "DELETE", path: "/api/feedback/admin/teams/:id/members/:staffId", access: "staff" },
  { method: "GET", path: "/api/giao-dien", access: "admin" }, // ADR-0087: chỉ Toàn quyền (ô settings.ops viết thẳng trong thân route)
  { method: "PUT", path: "/api/giao-dien", access: "admin" },
  { method: "GET", path: "/giao-dien.css", access: "public" }, // ADR-0102: đường MỚI (ngoài /api, service worker đệm được); cùng thân với đường cũ ngay dưới
  { method: "GET", path: "/api/giao-dien.css", access: "public" }, // CÔNG KHAI có chủ đích: trang Đăng nhập cần CSS trước khi có phiên; chỉ màu/phông/cỡ, không dữ liệu cá nhân (ADR-0087) — GIỮ làm đường cũ cho trang đã đệm trước khi đổi (ADR-0102)
  { method: "GET", path: "/api/locations", access: "staff" },
  { method: "POST", path: "/api/locations", access: "admin" },
  { method: "PUT", path: "/api/locations/:id", access: "admin" },
  { method: "POST", path: "/api/location-zones", access: "admin" }, // ADR-0147 Đ1: thêm khu vực đón (admin.manage)
  { method: "PUT", path: "/api/location-zones/:code", access: "admin" }, // ADR-0147 Đ1: sửa / ngưng khu vực đón (admin.manage)
  { method: "GET", path: "/api/diem-den", access: "staff" }, // ADR-0253 Đ1.6: danh sách điểm đến cho mọi tài khoản nhân viên (mã, tên, đang bật, mặc định)
  { method: "GET", path: "/api/diem-den/quan", access: "admin" }, // ADR-0253 Đ1.4: màn quản điểm đến — thân hỏi settings.ops (chỉ Quản trị hệ thống)
  { method: "POST", path: "/api/diem-den", access: "admin" }, // ADR-0253 Đ1.4: thêm điểm đến (sinh ra ở trạng thái tắt) — settings.ops
  { method: "PUT", path: "/api/diem-den/:ma", access: "admin" }, // ADR-0253 Đ1.4: sửa, bật, tắt điểm đến; khoá lạc quan — settings.ops
  { method: "GET", path: "/api/pricing/phi-don", access: "admin" }, // ADR-0147 Đ2: bảng phí đưa đón (admin.manage ở dòng đầu thân)
  { method: "POST", path: "/api/pricing/phi-don", access: "admin" }, // ADR-0147 Đ2: bảng phí đưa đón (admin.manage ở dòng đầu thân)
  { method: "POST", path: "/api/pricing/phi-don/bat-dau-ap", access: "admin" }, // ADR-0147 Đ2: bảng phí đưa đón (admin.manage ở dòng đầu thân)
  { method: "POST", path: "/api/pricing/phi-don/:id/ket-thuc", access: "admin" }, // ADR-0147 Đ2: bảng phí đưa đón (admin.manage ở dòng đầu thân)
  { method: "GET", path: "/api/pricing/phi-don/thu-tra", access: "admin" }, // ADR-0147 Đ2: bảng phí đưa đón (admin.manage ở dòng đầu thân)
  { method: "GET", path: "/api/pricing/phi-don/dich-vu-chua-co-phi", access: "admin" }, // ADR-0218 Đ1.8: danh sách nhắc dịch vụ chưa có giá gốc phí đưa đón (admin.manage ở dòng đầu thân)
  { method: "GET", path: "/api/pricing/chuong-trinh-phi-don", access: "admin" }, // ADR-0218 Đ2: chương trình miễn phí đưa đón (admin.manage ở dòng đầu thân)
  { method: "POST", path: "/api/pricing/chuong-trinh-phi-don", access: "admin" }, // ADR-0218 Đ2
  { method: "POST", path: "/api/pricing/chuong-trinh-phi-don/:id/ket-thuc", access: "admin" }, // ADR-0218 Đ2
  { method: "GET", path: "/api/pricing/giam-phi-don", access: "office" }, // ADR-0218 Đ1.4: mức giảm phí đưa đón theo cấp (partner.commission.view, không giữ quyền Đối tác)
  { method: "POST", path: "/api/pricing/giam-phi-don", access: "office" }, // ADR-0218 Đ1.4 (partner.commission.write, không giữ quyền Đối tác)
  { method: "POST", path: "/api/pricing/giam-phi-don/:id/ket-thuc", access: "office" }, // ADR-0218 Đ1.4
  { method: "GET", path: "/api/maintenance", access: "admin" },
  { method: "PUT", path: "/api/maintenance", access: "admin" },
  { method: "PUT", path: "/api/maintenance/content", access: "admin" }, // ADR-0202: nội dung màn bảo trì — cổng admin + ô settings.ops trong handler (chỉ Toàn quyền)
  { method: "GET", path: "/api/orders", access: "orders" },
  { method: "POST", path: "/api/orders", access: "orders" },
  { method: "GET", path: "/api/orders/:id", access: "orders" },
  { method: "PUT", path: "/api/orders/:id", access: "orders" },
  { method: "PUT", path: "/api/orders/:id/booker", access: "orders" },
  { method: "PUT", path: "/api/orders/:id/handler", access: "orders" }, // module dispatch, không phải orders; ADR-0019 điều 1: màn đơn, thân hỏi dispatch.claim/dispatch.assign trước mọi thứ
  { method: "POST", path: "/api/orders/:id/handler-cancel", access: "staff" }, // module dispatch, ADR-0014 điều 11 — FIELD đang phụ trách, tự kiểm can() bên trong
  { method: "POST", path: "/api/orders/:id/handler-money-edit", access: "staff" }, // module dispatch, ADR-0014 điều 6 — FIELD đang phụ trách, tự kiểm can() bên trong
  { method: "POST", path: "/api/orders/:id/handler-refuse", access: "orders" }, // module dispatch, ADR-0030 điều 1 — người ĐANG phụ trách tự trả đơn (dispatch.refuse + chốt đúng người)
  { method: "GET", path: "/api/orders/:id/han-muc-tu-choi", access: "orders" }, // module dispatch, ADR-0032 điều 9 — «còn N lần» (dispatch.refuse + chốt đúng người)
  { method: "GET", path: "/api/orders/:id/tu-choi-truoc", access: "orders" }, // module dispatch, ADR-0032 điều 10 — bảng chọn người (dispatch.assign ownerId + assigned)
  // Sổ tiền lượt 1 (module billing — ADR-0024/0025/0026, kế hoạch §3.4): 12 route; mỗi route tự hỏi can() với ô của MATRIX.
  { method: "GET", path: "/api/orders/:id/payments", access: "orders" }, // order.view + money.view phạm vi đơn
  { method: "POST", path: "/api/orders/:id/payments", access: "orders" }, // payment.receive { ownerId, assigned }
  { method: "GET", path: "/api/orders/:id/payments/:receiptId/bien-lai", access: "orders" }, // ADR-0196 Đ6: payment.proof.view { ownerId = người lập } — Đối tác chính chủ xem được
  { method: "POST", path: "/api/orders/:id/payments/:receiptId/bien-lai/go", access: "office" }, // ADR-0196 Đ7: payment.proof.purge (chỉ Toàn quyền)
  { method: "GET", path: "/api/ledger/bien-lai-cho-xoa", access: "office" }, // ADR-0196 Đ2: payment.proof.purge
  { method: "POST", path: "/api/ledger/bien-lai-cho-xoa/chay-lai", access: "office" }, // ADR-0196 Đ2: payment.proof.purge — chạy lại dọn kho SAU lô quyết xoá
  { method: "POST", path: "/api/orders/:id/khoan-nop", access: "orders" }, // ADR-0182 phần B Đ2 mục 4: dai-ly.nop.ghi own + vị từ «đơn có phiếu» (người phiên là bên đặt)
  { method: "POST", path: "/api/orders/:id/khoan-nop-thay", access: "office" }, // ADR-0246 Đ3: dai-ly.nop.ghi-thay { ownerId, assigned } + lamThayBenDat (không giữ quyền Đối tác)
  { method: "GET", path: "/api/orders/:id/khoan-nop/:nopId/bien-lai", access: "orders" }, // ADR-0182 Đ3: dai-ly.nop.xem (Đối tác: đơn có phiếu của chính mình)
  { method: "POST", path: "/api/orders/:id/khoan-nop/:nopId/bien-lai/go", access: "office" }, // ADR-0182 Đ2 mục 5: payment.proof.purge (chỉ Toàn quyền)
  { method: "POST", path: "/api/orders/:id/khoan-nop/:nopId/xac-nhan", access: "office" }, // ADR-0182 Đ2 mục 8: dai-ly.nop.xac-nhan, không Đối tác
  { method: "POST", path: "/api/orders/:id/khoan-nop/:nopId/tu-choi", access: "office" }, // ADR-0182 Đ2 mục 8: dai-ly.nop.xac-nhan, không Đối tác
  { method: "GET", path: "/api/ledger/khoan-nop-cho", access: "office" }, // ADR-0182 Đ2 mục 4: dai-ly.nop.xem, không Đối tác
  { method: "GET", path: "/api/cong-no/cua-toi", access: "orders" }, // mục «Công nợ với Tour Đảo» của đối tác (đặc tả 2026-12-24-doi-tac-xem-tong-phai-tra): chỉ đối tác thuần (apCongTacAnKhach) + credit.own.view; hồ sơ từ phiên
  { method: "GET", path: "/api/ledger/doi-tac-no", access: "office" }, // thẻ «Đối tác nợ» của Sổ công nợ (đặc tả 2026-12-24-man-tong-no-doi-tac): ledger.view không ngữ cảnh, không Đối tác
  { method: "GET", path: "/api/orders/:id/nhap-ke-toan", access: "orders" }, // ADR-0060: order.view + accounting.entry.view phạm vi đơn
  { method: "POST", path: "/api/orders/:id/nhap-ke-toan", access: "office" }, // ADR-0060: accounting.entry.mark (Kế toán, Toàn quyền)
  { method: "POST", path: "/api/orders/:id/delivered", access: "orders" }, // order.handover { assigned } — HDV đang phụ trách, Quản trị, Toàn quyền
  { method: "POST", path: "/api/orders/:id/completed", access: "office" }, // order.complete — Kế toán, Toàn quyền
  { method: "POST", path: "/api/ledger/balances", access: "orders" }, // POST chỉ-đọc: order.view + money.view từng đơn
  { method: "GET", path: "/api/ledger/unpaid-summary", access: "orders" }, // order.view + money.view không ngữ cảnh (khuôn Trang chủ)
  { method: "GET", path: "/api/ledger/mine", access: "staff" }, // ledger.view own — HDV không qua cổng office
  { method: "GET", path: "/api/ledger", access: "office" }, // ledger.view any
  { method: "GET", path: "/api/ledger/tu-ghi", access: "office" }, // ADR-0187 Đ3 mức (a): ledger.view any, không Đối tác — dòng tiền tự ghi đơn mình lập
  { method: "GET", path: "/api/ledger/tu-ghi/dem", access: "office" }, // ADR-0187 Đ3 mức (a): ledger.view any — số chưa soát cho Trang chủ
  { method: "POST", path: "/api/ledger/tu-ghi/:auditId/da-soat", access: "office" }, // ADR-0187 Đ3 mức (a): ledger.write, người soát ≠ người ghi (máy chủ + trigger 0150)
  { method: "GET", path: "/api/ledger/ben/:partyId", access: "office" }, // ledger.view any — chi tiết một bên của màn Sổ công nợ (kế hoạch 2026-10-24 P1), chỉ đọc
  { method: "POST", path: "/api/ledger/company-receipts/:receiptId/confirm", access: "office" }, // ledger.write
  { method: "POST", path: "/api/ledger/counterparty-receipts/:receiptId/confirm", access: "office" }, // ledger.write — «Bên kia đã nhận» (ADR-0132 điều 2)
  { method: "POST", path: "/api/ledger/settlements", access: "office" }, // ledger.write
  { method: "POST", path: "/api/ledger/refunds", access: "office" }, // payment.refund
  { method: "POST", path: "/api/ledger/adjustments", access: "office" }, // ledger.write
  // ADR-0115 đợt 1: lệnh `dieu_chinh` thành yêu cầu CHỜ DUYỆT; danh sách (ledger.write HOẶC ledger.adjust.approve), duyệt / từ chối (ledger.adjust.approve), rút (ledger.write + đúng người tạo).
  { method: "GET", path: "/api/ledger/adjustment-requests", access: "office" },
  { method: "POST", path: "/api/ledger/adjustment-requests/:requestId/approve", access: "office" },
  { method: "POST", path: "/api/ledger/adjustment-requests/:requestId/reject", access: "office" },
  { method: "POST", path: "/api/ledger/adjustment-requests/:requestId/withdraw", access: "office" },
  { method: "GET", path: "/api/ledger/phan-dinh", access: "office" },
  { method: "POST", path: "/api/ledger/phan-dinh", access: "office" },
  { method: "POST", path: "/api/ledger/phan-dinh/:id/quyet", access: "office" },
  { method: "POST", path: "/api/ledger/phan-dinh/:id/doi-ben-chiu", access: "office" },
  { method: "POST", path: "/api/ledger/phan-dinh/:id/ghi", access: "office" },
  { method: "POST", path: "/api/ledger/phan-dinh/:id/huy", access: "office" },
  { method: "GET", path: "/api/ledger/phan-dinh-cua-toi", access: "staff" },
  { method: "POST", path: "/api/ledger/phan-dinh-cua-toi/:id/phan-hoi", access: "staff" },
  { method: "POST", path: "/api/ledger/receipt-replacements", access: "office" }, // ledger.write — "Thay lần thu" (ADR-0088 đ2)
  { method: "GET", path: "/api/ledger/ky", access: "office" }, // khoá sổ tháng (ADR-0080 D1): ledger.view any — tháng đã khoá, tháng khoá kế tiếp, bảng kiểm
  { method: "POST", path: "/api/ledger/ky/:period/khoa", access: "office" }, // ledger.period.close (Kế toán, Toàn quyền — Quản trị không)
  { method: "GET", path: "/api/orders/:id/receipt", access: "orders" }, // module receipt: order.view + money.view + contact.view phạm vi đơn
  { method: "GET", path: "/api/orders/:id/tien-khach", access: "orders" }, // ADR-0284 Đ7, module receipt: order.view rồi money.view phạm vi đơn; hướng dẫn viên chỉ nhận số cần thu
  { method: "POST", path: "/api/orders/can-thu", access: "orders" }, // ADR-0284 Đ6, module receipt: POST chỉ-đọc — order.view + money.view từng đơn
  { method: "GET", path: "/api/orders/:id/qr-thanh-toan", access: "orders" }, // ADR-0108 đ3, module receipt: order.view (HDV không phụ trách → 404) rồi money.view phạm vi đơn
  { method: "GET", path: "/api/orders/:id/cong-no-dai-ly", access: "orders" }, // ADR-0182 Đ2 mục 2, module receipt: order.view rồi xemDuocPhieuCongNo (credit.limit.view; Đối tác: credit.own.view + bên đặt = hồ sơ phiên)
  // Sổ đại lý đợt 1 (module pricing — ADR-0077, ADR-0078 B1): 8 route; mỗi route tự hỏi can() ở dòng đầu thân (partner.commission.*, supply.terms.*; route tìm người hưởng hỏi order.create).
  { method: "GET", path: "/api/pricing/hoa-hong", access: "office" }, // partner.commission.view
  { method: "POST", path: "/api/pricing/hoa-hong", access: "office" }, // partner.commission.write — thêm mức (chỉ thêm)
  { method: "POST", path: "/api/pricing/hoa-hong/:id/dong", access: "office" }, // partner.commission.write — đóng mức
  { method: "POST", path: "/api/pricing/hoa-hong/:id/doi", access: "office" }, // partner.commission.write — Đổi mức một bước (ngừng dòng cũ + mở dòng mới)
  { method: "GET", path: "/api/pricing/hoa-hong/:id/sua", access: "office" }, // partner.commission.write + không giữ quyền Đối tác — ADR-0148 xem trước «Sửa» (đường, ngày sớm nhất)
  { method: "POST", path: "/api/pricing/hoa-hong/:id/sua", access: "office" }, // partner.commission.write + không giữ quyền Đối tác — ADR-0148 Sửa (huỷ–thay hoặc từ ngày)
  { method: "GET", path: "/api/pricing/thu-tra", access: "office" }, // partner.commission.view — thử tra, chỉ đọc
  { method: "GET", path: "/api/pricing/cap-dai-ly", access: "office" }, // partner.commission.write + không giữ quyền Đối tác — màn «Cấp độ đại lý» (đặc tả 2026-11-04-man-cap-dai-ly), chỉ đọc: tên, loại hồ sơ, vai trò, có tài khoản hay chưa, cấp; không SĐT, email, MST, địa chỉ
  { method: "GET", path: "/api/pricing/cap-hien-hanh", access: "office" }, // partner.commission.view + không giữ quyền Đối tác — ADR-0155 Đ2.5 cột «Cấp độ đại lý», chỉ đọc (mã hồ sơ, mã + tên cấp, ngày; không tên hồ sơ, không SĐT)
  { method: "GET", path: "/api/pricing/cap-mac-dinh", access: "office" }, // partner.commission.view + không giữ quyền Đối tác — ADR-0209 «Cấp cho đối tác tự đăng ký», chỉ đọc (mã, tên loại, tên cấp, mốc giờ)
  { method: "GET", path: "/api/pricing/cap-mac-dinh/se-ap", access: "office" }, // partner.commission.view + không giữ quyền Đối tác — ADR-0209 Đ4 «cấp sẽ áp» cho người xác minh (Task 12), chỉ đọc
  { method: "POST", path: "/api/pricing/cap-mac-dinh", access: "office" }, // partner.signup_tier.write + không giữ quyền Đối tác — ADR-0209 Đ2 đặt cấp mặc định theo loại (chỉ thêm dòng chính sách, khoá lạc quan)
  { method: "GET", path: "/api/pricing/ho-so/:id/hoa-hong", access: "office" }, // partner.commission.view — YC-0020 khối «Hoa hồng hiện hành» trên hồ sơ, chỉ đọc (mã, tên, số đếm; không tiền)
  { method: "POST", path: "/api/pricing/ho-so/:id/muc-rieng", access: "office" }, // partner.commission.write + không giữ quyền Đối tác — ADR-0138 gắn mức TA riêng
  { method: "POST", path: "/api/pricing/muc-rieng/:id/ket-thuc", access: "office" }, // partner.commission.write + không giữ quyền Đối tác — ADR-0138 kết thúc mức riêng
  { method: "POST", path: "/api/pricing/muc-rieng/:id/doi", access: "office" }, // như trên — ADR-0151 Đổi cấp riêng (một lô)
  { method: "GET", path: "/api/pricing/muc-rieng/:id/sua", access: "office" }, // như trên — ADR-0148 xem trước «Sửa» gắn riêng
  { method: "POST", path: "/api/pricing/muc-rieng/:id/sua", access: "office" }, // như trên — ADR-0148 Sửa gắn riêng
  { method: "GET", path: "/api/pricing/cung-ung", access: "office" }, // supply.terms.view — Bán hàng KHÔNG xem
  { method: "POST", path: "/api/pricing/cung-ung", access: "office" }, // supply.terms.write
  { method: "POST", path: "/api/pricing/cung-ung/:id/dong", access: "office" }, // supply.terms.write
  // ADR-0117 lần 1: loại đối tác là dữ liệu — xem (partner.commission.view), thêm / tắt / bật (partner.commission.write); tài khoản giữ quyền Đối tác (kể cả lai) bị chặn thêm bằng holdsPartner.
  { method: "GET", path: "/api/pricing/luat-ban", access: "office" },
  { method: "POST", path: "/api/pricing/luat-ban", access: "office" },
  { method: "POST", path: "/api/pricing/luat-ban/:id/ket-thuc", access: "office" },
  { method: "GET", path: "/api/pricing/loai-doi-tac", access: "office" },
  { method: "POST", path: "/api/pricing/loai-doi-tac", access: "office" },
  { method: "PATCH", path: "/api/pricing/loai-doi-tac/:code", access: "office" },
  { method: "POST", path: "/api/pricing/loai-doi-tac/:code/tat", access: "office" },
  { method: "POST", path: "/api/pricing/loai-doi-tac/:code/bat", access: "office" },
  // ADR-0117 lần 2: mức TA dùng chung — xem (partner.commission.view), tạo / gắn / kết thúc gắn / tắt / bật / thêm dòng (partner.commission.write); chặn tài khoản giữ quyền Đối tác (holdsPartner).
  { method: "GET", path: "/api/pricing/muc-ta", access: "office" },
  { method: "POST", path: "/api/pricing/muc-ta", access: "office" },
  { method: "PATCH", path: "/api/pricing/muc-ta/:code", access: "office" },
  { method: "POST", path: "/api/pricing/muc-ta/gan", access: "office" },
  { method: "POST", path: "/api/pricing/muc-ta/gan/:id/ket-thuc", access: "office" },
  { method: "POST", path: "/api/pricing/muc-ta/gan/:id/doi", access: "office" }, // partner.commission.write — Đổi chính sách của loại một bước
  { method: "GET", path: "/api/pricing/muc-ta/gan/:id/sua", access: "office" }, // partner.commission.write + không giữ quyền Đối tác — ADR-0148 xem trước «Sửa» gắn loại
  { method: "POST", path: "/api/pricing/muc-ta/gan/:id/sua", access: "office" }, // như trên — ADR-0148 Sửa gắn loại
  { method: "POST", path: "/api/pricing/muc-ta/:code/tat", access: "office" },
  { method: "POST", path: "/api/pricing/muc-ta/:code/bat", access: "office" },
  { method: "POST", path: "/api/pricing/muc-ta/:code/dong", access: "office" }, // thêm MỘT DÒNG cho mức (đóng dòng: POST /api/pricing/hoa-hong/:id/dong)
  { method: "GET", path: "/api/pricing/gioi-han-nhap", access: "office" }, // partner.commission.view + không giữ quyền Đối tác — ADR-0161 Đ3 đọc giới hạn nhập mức hoa hồng (hai con số + mốc hiệu lực)
  { method: "POST", path: "/api/pricing/gioi-han-nhap", access: "admin" }, // settings.ops (chỉ Toàn quyền) — ADR-0161 Đ3 đổi giới hạn nhập: bảng chỉ-thêm, một lô dòng mới + nhật ký
  { method: "GET", path: "/api/pricing/nguoi-huong", access: "orders" }, // order.create và không phải Đối tác — tìm người hưởng theo tên cho form lập đơn
  // Sổ đại lý đợt 1 (module orders — ADR-0077 điều 10–11; đặc tả §6, Task 5): phần thương mại của đơn. Đọc: order.view + order.terms.view phạm vi đơn (Đối tác nhận DTO hẹp); ghi: order.terms.override, không bao giờ cho tài khoản có quyền Đối tác.
  { method: "GET", path: "/api/orders/:id/thuong-mai", access: "orders" },
  { method: "POST", path: "/api/orders/:id/thuong-mai/:serviceId", access: "office" }, // order.terms.override — ghi mức tay (Kế toán, Quản trị, Toàn quyền)
  // Sổ đại lý đợt 2 Task 6 (ADR-0079 điều 7 b2): «Chụp bù» — thân hỏi can(order.terms.override) và chặn tài khoản giữ quyền Đối tác (kể cả lai), như ghi mức tay.
  { method: "GET", path: "/api/orders/cho-chup-bu", access: "office" }, // danh sách đơn chờ chụp bù — chỉ khoá + nhãn, không tiền / SĐT khách
  { method: "POST", path: "/api/orders/:id/chup-bu", access: "office" },
  { method: "POST", path: "/api/orders/:id/status", access: "orders" },
  { method: "POST", path: "/api/orders/:id/gui-don", access: "orders" }, // ADR-0136 Đ13 (Task 3.4): Đối tác gửi đơn — thân hỏi can(order.submit) + chỉ người lập
  { method: "POST", path: "/api/orders/:id/gui-xac-nhan", access: "orders" }, // ADR-0136 Đ3 (Task 3.3): người lập gửi xác nhận — thân hỏi can(order.modify) + chỉ người lập
  { method: "POST", path: "/api/orders/:id/rut-xac-nhan", access: "orders" },
  { method: "POST", path: "/api/orders/:id/gui-quan-ly", access: "orders" }, // ADR-0213 Đ8.2 (mốc B2 Task 16): thành viên gửi người quản lý xác nhận — chanGhiNhap + can(order.modify, own)
  { method: "POST", path: "/api/orders/:id/rut-gui-quan-ly", access: "orders" }, // ADR-0213 Đ8.2: thành viên rút lại — quyenGhiNhap (còn liên kết) + can(order.modify, own)
  { method: "POST", path: "/api/orders/:id/tra-lai", access: "orders" }, // ADR-0213 Đ8.2: người quản lý trả lại — ngoại lệ nháp có tên + can(order.submit, quanLyBenDat)
  { method: "POST", path: "/api/orders/:id/quyet-dinh", access: "orders" }, // ADR-0136 Đ5, Đ7: Còn vé / Hết vé / Huỷ — thân hỏi can(order.confirm.review) + duocQuyetDinh
  { method: "GET", path: "/api/orders/chua-co-ban-hang", access: "orders" }, // ADR-0142 Đ6: thẻ cảnh báo — thân hỏi can(order.view, đơn của mình) rồi lọc theo người xem (cachThayTheCanhBao); đứng TRƯỚC /api/orders/:id
  { method: "POST", path: "/api/orders/:id/ban-hang/nhan", access: "orders" }, // ADR-0142: thân hỏi can(dispatch.sales.claim) + duocNhanBanHang
  { method: "POST", path: "/api/orders/:id/ban-hang/tu-choi", access: "orders" }, // ADR-0142: thân hỏi can(dispatch.sales.claim) + chỉ người được mời
  { method: "PUT", path: "/api/orders/:id/ban-hang", access: "orders" }, // ADR-0142: thân hỏi can(dispatch.sales.assign) — Quản trị, Toàn quyền
  { method: "GET", path: "/api/cai-dat/ban-hang-phu-trach", access: "admin" }, // ADR-0142 Đ5: giờ hành chính + phút ưu tiên — thân hỏi can(settings.ops)
  { method: "POST", path: "/api/cai-dat/ban-hang-phu-trach", access: "admin" }, // như trên; chỉ Toàn quyền ghi
  { method: "GET", path: "/api/orders/cho-xac-nhan", access: "orders" }, // ADR-0136 Đ6: danh sách chờ (không tên / SĐT / email khách) — thân hỏi can(order.confirm.review); đứng TRƯỚC /api/orders/:id // ADR-0136 Đ3: người lập rút lại — thân hỏi can(order.modify) + chỉ người lập
  { method: "POST", path: "/api/orders/:id/cancel-reason", access: "orders" }, // ADR-0089 đ8: phân loại lý do huỷ — tự kiểm can(order.cancel.classify) bên trong
  // ADR-0238 Đ1, Đ3, Đ4, Đ6 (kế hoạch 2026-12-01 Task 3): Thùng rác của đơn — cổng office; thân hỏi can(data.trash) + quyenXoaDon / can(data.restore). GET đứng TRƯỚC /api/orders/:id.
  { method: "GET", path: "/api/orders/thung-rac", access: "office" },
  { method: "POST", path: "/api/orders/:id/xoa", access: "office" },
  { method: "POST", path: "/api/orders/:id/khoi-phuc", access: "office" },
  { method: "POST", path: "/api/xoa-han", access: "office" }, // ADR-0291: ô data.purge trong thân
  { method: "POST", path: "/api/xoa-han/xem-truoc", access: "office" }, // ADR-0291: chỉ đọc
  { method: "POST", path: "/api/orders/xoa-han", access: "office" }, // ADR-0288: ô order.purge trong thân
  { method: "POST", path: "/api/orders/xoa-han/xem-truoc", access: "office" }, // ADR-0288: chỉ đọc
  // ADR-0238 Phần 2 (Task 3): Thùng rác / Xoá / Khôi phục hồ sơ (parties) và tài khoản (accounts) — cổng văn phòng, thân hỏi data.trash + quyenXoaHoSo / quyenXoaTaiKhoan, data.restore.
  { method: "GET", path: "/api/parties/thung-rac", access: "office" },
  { method: "POST", path: "/api/parties/:id/xoa", access: "office" },
  { method: "POST", path: "/api/parties/:id/khoi-phuc", access: "office" },
  { method: "GET", path: "/api/staff/thung-rac", access: "office" },
  { method: "POST", path: "/api/staff/:id/xoa", access: "office" },
  { method: "POST", path: "/api/staff/:id/khoi-phuc", access: "office" },
  // ADR-0089 (cọc đơn huỷ, migration 0079): sáu lệnh ghi văn phòng (tự kiểm ô bên trong) + ba route đọc của Kế toán (ledger.view any).
  { method: "POST", path: "/api/orders/:id/coc/duyet", access: "office" },
  { method: "POST", path: "/api/orders/:id/coc/duyet/:duyetId/huy", access: "office" },
  { method: "POST", path: "/api/orders/:id/coc/chi", access: "office" },
  { method: "POST", path: "/api/orders/:id/coc/chuyen", access: "office" },
  { method: "POST", path: "/api/orders/:id/coc/hoan-ngoai", access: "office" },
  { method: "POST", path: "/api/orders/:id/coc/hoan-ngoai/:ghiId/xac-nhan", access: "office" },
  { method: "GET", path: "/api/ledger/coc", access: "office" },
  { method: "GET", path: "/api/ledger/coc/doi-chieu", access: "office" },
  { method: "GET", path: "/api/ledger/coc/dem", access: "office" },
  { method: "PUT", path: "/api/orders/:id/trip", access: "orders" },
  // ADR-0047 A1 (2026-09-29): chặng đưa đón SAU XÁC NHẬN — thân hỏi can(order.trip.edit, { ownerId, assigned }) trước khi đọc thân
  { method: "POST", path: "/api/orders/:id/legs", access: "orders" },
  { method: "PUT", path: "/api/orders/:id/legs/:legId", access: "orders" },
  { method: "POST", path: "/api/orders/:id/legs/:legId/close", access: "orders" },
  // C14 (đánh giá ERP 2026-10-07): thay chặng = đóng + thêm một lô — cùng ô can(order.trip.edit, { ownerId, assigned }) hỏi trước khi đọc thân
  { method: "POST", path: "/api/orders/:id/legs/:legId/replace", access: "orders" },
  { method: "POST", path: "/api/orders/:id/legs/:legId/short-notice", access: "orders" },
  // ADR-0047 A2 (2026-09-29): danh sách hành khách — GET hỏi can(order.view) rồi can(contact.view); POST hỏi can(order.passenger.write) trước khi đọc thân
  { method: "GET", path: "/api/orders/:id/passengers", access: "orders" },
  { method: "POST", path: "/api/orders/:id/passengers", access: "orders" },
  { method: "POST", path: "/api/orders/:id/money-edit", access: "office" }, // ADR-0063 D1 — văn phòng sửa số khách sau xác nhận; thân route hỏi can(order.money.edit, { ownerId }) KHÔNG assigned
  { method: "GET", path: "/api/orders/dashboard", access: "orders" }, // Trang chủ — ADR-0019 điều 1: màn đơn; Đối tác/Thực tập vẫn 403 nhờ can(order.view/money.view/contact.view) không ngữ cảnh trong thân
  { method: "GET", path: "/api/orders/dem-nhap", access: "orders" }, // huy hiệu thanh bên: CHỈ số đơn nháp; cùng ba ô quyền với dashboard (dem-nhap.test.ts)
  { method: "GET", path: "/api/orders/pool", access: "orders" }, // hàng chờ nhận (phần hẹp) — ADR-0030 S23-1/S23-2: thân hỏi can(order.pool.view) + !holdsPartner trước mọi đọc
  { method: "GET", path: "/api/orders/nguoi-lap", access: "orders" }, // ADR-0067: thân hỏi ba ô "xem mọi đơn" (order.view/money.view/contact.view, không ngữ cảnh) trước mọi đọc
  { method: "GET", path: "/api/orders/moc-toi-thieu", access: "orders" }, // ruling R-P15 (ADR-0049 I31 cách a): thân hỏi can(order.create) trước mọi đọc; mốc qua ctx.mocToiThieu
  { method: "GET", path: "/api/orders/phi-don-ap", access: "orders" }, // ADR-0214 Task 6: thân hỏi can(order.create) trước mọi đọc; chỉ trả cờ «phí đưa đón đang áp hôm nay»
  { method: "POST", path: "/api/orders/tinh-thu-ho", access: "orders" }, // ADR-0284 Đ4 mục 1: POST chỉ-đọc — thân hỏi can(order.create) (403) trước mọi đọc; một con số và một cờ
  { method: "PUT", path: "/api/orders/:id/tien-khach", access: "orders" }, // ADR-0284 Đ4: thân hỏi order.modify theo đơn (người lập, người phụ trách, Quản trị)
  { method: "POST", path: "/api/orders/tinh-thu", access: "orders" }, // ADR-0243 Đ1: POST chỉ-đọc — thân hỏi can(order.create) rồi quyền Đối tác (403) trước mọi đọc; số chỉ khi cheDoThuongMai ra «doiTac»
  { method: "GET", path: "/api/cai-dat/nhap-tay", access: "orders" }, // ADR-0061 điều 6: công tắc nhập tay (module orders) — thân hỏi can(order.create); trả duocNhapTay của người gọi
  { method: "POST", path: "/api/cai-dat/nhap-tay", access: "admin" }, // ADR-0061 điều 6: bật / tắt — thân hỏi can(settings.ops) (chỉ Toàn quyền)
  { method: "GET", path: "/api/cai-dat/xac-nhan-don", access: "office" }, // ADR-0136 Đ1, Đ5 + ADR-0169 Đ5: cờ cần xác nhận + công tắc tự xác nhận — thân hỏi ô theo từng việc
  { method: "POST", path: "/api/cai-dat/xac-nhan-don", access: "office" }, // ADR-0169 Đ5: thân có tuXacNhanNoiBo hỏi settings.ops; thân cờ hỏi catalog.confirm_flag.write
  { method: "GET", path: "/api/cai-dat/an-thong-tin-khach", access: "orders" }, // ADR-0154 Đ2: công tắc «Ẩn thông tin khách khi đối tác đặt vé» — thân hỏi can(order.create); trả apChoToi của người gọi
  { method: "POST", path: "/api/cai-dat/an-thong-tin-khach", access: "admin" }, // như trên; bật / tắt — thân hỏi can(settings.ops) (chỉ Toàn quyền)
  { method: "GET", path: "/api/cai-dat/bat-buoc-gio-don", access: "orders" }, // ADR-0193 mục 1: công tắc «Bắt buộc giờ đón cho đơn đối tác» — thân hỏi can(order.create)
  { method: "POST", path: "/api/cai-dat/bat-buoc-gio-don", access: "admin" }, // như trên; bật / tắt — thân hỏi can(settings.ops) (chỉ Toàn quyền)
  { method: "GET", path: "/api/cai-dat/phi-don-bien-nhan", access: "orders" }, // ADR-0218 Đ3.4: công tắc «Hiện riêng phí đưa đón trên biên nhận khách lẻ» — thân hỏi can(order.create)
  { method: "POST", path: "/api/cai-dat/phi-don-bien-nhan", access: "admin" }, // như trên; thân hỏi can(settings.ops) (chỉ Toàn quyền)
  { method: "GET", path: "/api/cai-dat/noi-don-doi-tac", access: "orders" }, // ADR-0221 Đ1: công tắc «Đối tác không nhập nơi đón» — thân hỏi can(order.create); trả apChoToi theo người gọi
  { method: "POST", path: "/api/cai-dat/noi-don-doi-tac", access: "admin" }, // như trên; bật / tắt — thân hỏi can(settings.ops) (chỉ Toàn quyền)
  { method: "GET", path: "/api/cai-dat/o-dat-coc-doi-tac", access: "orders" }, // ADR-0236 Đ1: công tắc «Ô khách đặt cọc cho đối tác» — thân hỏi can(order.create) hoặc can(settings.ops); trả apChoToi
  { method: "POST", path: "/api/cai-dat/o-dat-coc-doi-tac", access: "admin" }, // ADR-0236 Đ2: bật / tắt — thân hỏi can(settings.ops) (chỉ Toàn quyền)
  { method: "GET", path: "/api/cai-dat/chan-chua-gio-sat-ngay", access: "orders" }, // ADR-0227 Đ1: công tắc «Chặn đơn chưa có giờ đón khi sát ngày đón» — thân hỏi can(order.create)
  { method: "POST", path: "/api/cai-dat/chan-chua-gio-sat-ngay", access: "admin" }, // như trên; bật / tắt — thân hỏi can(settings.ops) (chỉ Toàn quyền)
  { method: "GET", path: "/api/cai-dat/hanh-khach-doi-tac", access: "orders" }, // ADR-0228 Đ1: công tắc «Đối tác không nhập danh sách hành khách» — thân hỏi can(order.create); trả apChoToi theo người gọi
  { method: "POST", path: "/api/cai-dat/hanh-khach-doi-tac", access: "admin" }, // như trên; bật / tắt — thân hỏi can(settings.ops) (chỉ Toàn quyền)
  { method: "GET", path: "/api/cai-dat/khong-can-gio-don", access: "orders" }, // ADR-0228 Đ3: công tắc «Đơn đối tác không cần giờ đón» — thân hỏi can(order.create)
  { method: "POST", path: "/api/cai-dat/khong-can-gio-don", access: "admin" }, // như trên; bật / tắt — thân hỏi can(settings.ops) (chỉ Toàn quyền)
  { method: "GET", path: "/api/cai-dat/mien-du-ten-doi-tac", access: "orders" }, // ADR-0228 Đ2: công tắc «Đơn đối tác không cần đủ tên khách» — thân hỏi can(order.create)
  { method: "POST", path: "/api/cai-dat/mien-du-ten-doi-tac", access: "admin" }, // như trên; bật / tắt — thân hỏi can(settings.ops) (chỉ Toàn quyền)
  { method: "GET", path: "/api/cai-dat/giao-dien", access: "orders" }, // ADR-0194 đợt 1: chính sách hiện/ẩn/bắt buộc ÁP CHO CHÍNH NGƯỜI GỌI (no-store); thân hỏi order.create / admin.manage / account.view / party.view
  { method: "GET", path: "/api/cai-dat/giao-dien/tat-ca", access: "admin" }, // ADR-0194: danh mục + mọi dòng — thân hỏi can(settings.ops) (chỉ Toàn quyền)
  { method: "POST", path: "/api/cai-dat/giao-dien", access: "admin" }, // ADR-0194: đổi một lô dòng của một màn — thân hỏi can(settings.ops)
  { method: "POST", path: "/api/cai-dat/giao-dien/khoi-phuc", access: "admin" }, // ADR-0194: khôi phục mặc định một màn — thân hỏi can(settings.ops)
  { method: "GET", path: "/api/cai-dat/khung-gio-don", access: "orders" }, // ADR-0134 Đ6: bộ khung giờ đón — thân hỏi can(order.create) hoặc can(order.confirm.review) (ADR-0154 Đ1.5)
  { method: "POST", path: "/api/cai-dat/khung-gio-don", access: "admin" }, // ADR-0134 Đ6: đổi khung / câu lưu ý — thân hỏi can(settings.ops) (chỉ Toàn quyền)
  { method: "GET", path: "/api/parties", access: "office" },
  { method: "POST", path: "/api/parties", access: "office" },
  { method: "GET", path: "/api/parties/:id", access: "office" },
  { method: "PUT", path: "/api/parties/:id", access: "office" },
  { method: "POST", path: "/api/parties/:id/contacts", access: "office" },
  { method: "POST", path: "/api/parties/:id/contacts/:cid/end", access: "office" },
  { method: "GET", path: "/api/parties/:id/tai-khoan-nhan-tien", access: "office" }, // ADR-0108 đ2: company.legal.write (chỉ Toàn quyền); hồ sơ phải đang là công ty chủ
  { method: "PUT", path: "/api/parties/:id/tai-khoan-nhan-tien", access: "office" }, // ADR-0108 đ2: đóng + mở + nhật ký một lô; nhật ký không chép số
  { method: "GET", path: "/api/to-chuc/cua-toi", access: "staff" }, // ADR-0213 Đ3.1 (Task 11): tư cách của chính người gọi (ô «Tư cách» ở màn Tạo đơn) — hỏi order.create, chỉ đọc phiên
  { method: "GET", path: "/api/to-chuc/:id", access: "staff" }, // ADR-0213 Đ6 (mốc B1 Task 14): màn tổ chức của người quản lý có hiệu lực — vai trên đối tượng (quyenToChuc.quanLy), chỉ đọc
  { method: "GET", path: "/api/pricing/cap-cua-to-chuc/:id", access: "staff" }, // ADR-0213 (mốc B1 Task 14): cấp đại lý của tổ chức cho người quản lý của nó — order.create + Đối tác + laQuanLyCuaBen, chỉ đọc
  { method: "GET", path: "/api/to-chuc/:id/nhap-thanh-vien", access: "staff" }, // ADR-0213 Đ8 (mốc B2 Task 18 phần 1a): «Nháp chờ» của người quản lý — order.create + Đối tác + laQuanLyCuaBen; lọc từng dòng bằng quanLyThayNhapThanhVien; chỉ đọc
  { method: "POST", path: "/api/to-chuc/:id/yeu-cau-chuyen", access: "staff" }, // ADR-0213 Đ6: CHỈ người quản lý có hiệu lực — hàm vai trên đối tượng quyenToChuc (chủ duyệt 16/11 «Duyệt cả hai»), không qua hàng quyền
  { method: "POST", path: "/api/to-chuc/:id/go-thanh-vien", access: "staff" }, // ADR-0213 Đ6: người quản lý có hiệu lực gỡ thành viên — quyenToChuc
  { method: "POST", path: "/api/to-chuc/:id/roi", access: "staff" }, // ADR-0213 Đ6 (PF14): thành viên tự rời; người quản lý 409 — quyenToChuc
  { method: "PUT", path: "/api/to-chuc/:id/che-do", access: "staff" }, // ADR-0213 Đ8.3 (mốc B2 Task 16): chế độ thành viên — người quản lý có hiệu lực (quyenToChuc) hoặc Toàn quyền (admin.manage.superadmin)
  { method: "POST", path: "/api/to-chuc/:id/loi-moi", access: "staff" }, // ADR-0213 Đ7.1 (mốc B2 Task 15): tạo lời mời — người quản lý có hiệu lực (quyenToChuc) hoặc văn phòng (partner.org.manager.write, không giữ Đối tác)
  { method: "POST", path: "/api/to-chuc/:id/loi-moi/:mid/huy", access: "staff" }, // ADR-0213 Đ7.2: huỷ lời mời còn mở / đang giữ — cùng cổng tạo
  { method: "GET", path: "/api/to-chuc/loi-moi-cua-toi", access: "staff" }, // ADR-0213 Đ7.4: lời mời gửi tới số đăng nhập của CHÍNH người gọi — hỏi order.create + quyền Đối tác (Đ2.6), chỉ đọc phiên
  { method: "POST", path: "/api/to-chuc/loi-moi/nhan", access: "staff" }, // ADR-0213 Đ7.4: nhận lời mời — order.create + quyền Đối tác ở cổng; số đăng nhập trùng, Đ2.6, người mời còn quyền ở thân
  { method: "GET", path: "/api/parties/:id/to-chuc", access: "office" }, // ADR-0213 Đ6: màn tổ chức — partner.org.manager.write (Quản lý bán hàng, Quản trị, Toàn quyền) + không giữ quyền Đối tác
  { method: "POST", path: "/api/parties/:id/to-chuc/nguoi-quan-ly", access: "office" }, // ADR-0213 Đ2.4, Đ6: giao / chuyển người quản lý — cùng ô
  { method: "POST", path: "/api/parties/:id/to-chuc/go-nguoi-quan-ly", access: "office" }, // ADR-0213 Đ2.5: gỡ người quản lý khi không còn thành viên — cùng ô
  { method: "POST", path: "/api/parties/:id/to-chuc/go-thanh-vien", access: "office" }, // ADR-0213 Đ6: văn phòng gỡ thành viên — cùng ô
  { method: "POST", path: "/api/parties/:id/to-chuc/gui-lai-thu", access: "office" }, // ADR-0213 Đ6: gửi lại thư báo người quản lý cũ — cùng ô
  { method: "POST", path: "/api/parties/:id/relationships", access: "admin" },
  { method: "POST", path: "/api/parties/:id/relationships/:rid/end", access: "admin" },
  { method: "POST", path: "/api/parties/:id/roles", access: "admin" },
  { method: "POST", path: "/api/parties/:id/roles/:rid/end", access: "admin" },
  { method: "POST", path: "/api/parties/:id/merge/preview", access: "admin" }, // ADR-0068: xem trước gộp hồ sơ — admin.manage viết thẳng + cấp bậc
  { method: "POST", path: "/api/parties/:id/merge", access: "admin" }, // ADR-0068: gộp hồ sơ cá nhân — admin.manage + cấp bậc, một db.batch()
  { method: "GET", path: "/api/parties/lookup", access: "office" },
  { method: "GET", path: "/api/parties/duplicates", access: "admin" }, // ADR-0068 Đ8: hồ sơ nghi trùng — admin.manage, chỉ đọc
  { method: "GET", path: "/api/parties/tep-cho-xoa", access: "office" }, // ADR-0123 đ6: hàng chờ xoá kho tệp — party.attachment.view (Toàn quyền), DTO chỉ mã
  { method: "POST", path: "/api/parties/tep-cho-xoa/chay-lai", access: "office" }, // chạy lại xoá kho SAU lô quyết xoá (Hiến chương 5.16) — party.attachment.view
  { method: "POST", path: "/api/parties/chinh-sach-rieng-tu", access: "admin" }, // ADR-0126 đ1 (lát H-3): đăng chính sách riêng tư — thân hỏi party.privacy.policy (chỉ Toàn quyền)
  { method: "GET", path: "/api/parties/cua-toi", access: "staff" }, // ADR-0124 đ4: hồ sơ của TÔI — party.self.view own (staff.partyId); cổng staff để Đối tác, Tài xế đối tác vào được
  { method: "POST", path: "/api/parties/cua-toi/dong-y", access: "staff" }, // ADR-0124 đ3, 5.21: đồng ý / rút đồng ý — party.self.submit own; rút đồng ý rút phiếu đang chờ cùng lô
  { method: "POST", path: "/api/parties/cua-toi/phieu", access: "staff" }, // ADR-0124 đ1, đ3: gửi phiếu tự khai — party.self.submit own; giá trị khai là đề xuất (5.23)
  { method: "POST", path: "/api/parties/cua-toi/phieu/:pid/rut", access: "staff" }, // rút phiếu ĐANG CHỜ của chính mình — phiếu người khác 404
  { method: "POST", path: "/api/parties/cua-toi/phieu-xoa", access: "staff" }, // ADR-0126 đ2 (lát H-5): gửi yêu cầu xoá dữ liệu của chính mình — party.erasure.request own; hồ sơ từ phiên
  { method: "POST", path: "/api/parties/cua-toi/phieu-xoa/:pid/rut", access: "staff" }, // ADR-0126 đ2: rút yêu cầu xoá ĐANG CHỜ của chính mình — phiếu người khác 404
  { method: "GET", path: "/api/parties/phieu-xoa", access: "admin" }, // ADR-0126 đ2 (lát H-5 việc 5): hàng chờ / đã xử lý yêu cầu xoá dữ liệu — admin.manage rồi party.erasure.process; lọc cấp bậc
  { method: "GET", path: "/api/parties/phieu-xoa/:pid", access: "admin" }, // ADR-0126 đ3: xem trước — CHỈ số đếm; no-store; ngoài cấp bậc 404
  { method: "POST", path: "/api/parties/phieu-xoa/:pid/thuc-hien", access: "admin" }, // ADR-0126 đ3: THỰC HIỆN ẩn danh hoá (cửa một chiều) — quyết là câu đầu của lô, mọi câu ẩn danh mang lính gác
  { method: "POST", path: "/api/parties/phieu-xoa/:pid/tu-choi", access: "admin" }, // ADR-0126 đ2: từ chối theo danh sách đóng — chỉ câu quyết + nhật ký
  { method: "POST", path: "/api/parties/phieu-xoa/chay-lai", access: "admin" }, // ADR-0126 đ7: chạy lại xoá kho + chép bản ngoài D1 (tự lặp an toàn)
  { method: "GET", path: "/api/parties/anh-can-xoa", access: "admin" }, // ADR-0126 đ6 (lát H-5 việc 6): danh sách ảnh hết lý do giữ — admin.manage rồi party.erasure.process; chỉ ĐỌC; Quản trị chỉ thấy trong cấp bậc
  { method: "POST", path: "/api/parties/anh-can-xoa/xoa", access: "admin" }, // ADR-0126 đ6: bấm xoá 1–50 ảnh (lính gác "vẫn hết lý do giữ" trong câu) rồi xoá kho
  { method: "GET", path: "/api/parties/xac-minh", access: "accounts" }, // ADR-0125 đ1 (lát H-4): hàng chờ / đã xử lý — party.verify (Quản trị, Toàn quyền, Nhân sự); HR vẫn không vào Danh bạ
  { method: "GET", path: "/api/parties/xac-minh/:pid", access: "accounts" }, // ADR-0125 đ1, đ6: chi tiết phiếu ĐANG CHỜ (số che) — party.verify; ngoài cấp bậc 404
  { method: "POST", path: "/api/parties/xac-minh/:pid/xem-so", access: "accounts" }, // ADR-0125 đ1: xem đủ số của phiếu đang chờ — party.verify.attachment; nhật ký TRƯỚC
  { method: "POST", path: "/api/parties/xac-minh/:pid/chap-nhan", access: "accounts" }, // ADR-0125 đ4 (lát H-4 việc 4): chấp nhận nguyên văn — party.verify; lính gác tách nhiệm vụ TRONG câu ghi
  { method: "POST", path: "/api/parties/xac-minh/:pid/tu-choi", access: "accounts" }, // ADR-0125 đ6: từ chối theo danh sách đóng — party.verify; chỉ mã lý do
  { method: "GET", path: "/api/parties/meta", access: "office" },
  { method: "GET", path: "/api/parties/documents/mine", access: "staff" }, // ADR-0040 D2 (Ruling R4, R5): giấy tờ của CHÍNH MÌNH, số che — mọi nhân viên nội bộ; thân hỏi party.document.view (Đối tác 403)
  { method: "GET", path: "/api/parties/documents/meta", access: "office" }, // ADR-0040 D2: danh mục loại giấy tờ của người + hạng GPLX; thân hỏi party.document.write / admin.manage
  { method: "GET", path: "/api/parties/:id/documents", access: "office" }, // ADR-0040 D2: giấy tờ (số che) của một người; thân hỏi party.document.write (party.view KHÔNG mở giấy tờ)
  { method: "POST", path: "/api/parties/:id/documents", access: "office" }, // ADR-0040 D2: thêm giấy tờ; thân hỏi party.document.write + cấp bậc (Ruling R8)
  { method: "POST", path: "/api/parties/:id/documents/:did/renew", access: "office" }, // gia hạn = dòng mới (không gửi số thì chép số cũ); như trên
  { method: "POST", path: "/api/parties/:id/documents/:did/correct", access: "office" }, // sửa sai có lý do / huỷ dòng nhập nhầm; như trên
  { method: "POST", path: "/api/parties/:id/documents/:did/reveal", access: "office" }, // "xem đủ số" — route DUY NHẤT trả số đầy đủ; thân hỏi party.document.reveal + cấp bậc, ghi nhật ký TRƯỚC
  { method: "POST", path: "/api/parties/:id/documents/:did/tep", access: "office" }, // ADR-0123: tải ảnh giấy tờ — thân hỏi party.document.write VÀ party.attachment.view (chỉ Toàn quyền)
  { method: "GET", path: "/api/parties/:id/documents/:did/tep", access: "office" }, // danh sách ảnh của một dòng giấy tờ — party.attachment.view
  { method: "GET", path: "/api/parties/:id/documents/:did/tep/:tid", access: "office" }, // tải ảnh — party.attachment.view, nhật ký TRƯỚC khi đọc kho, no-store + nosniff
  { method: "POST", path: "/api/parties/document-types", access: "admin" }, // ADR-0040 D2: danh mục loại giấy tờ của người — admin.manage viết thẳng (luật 4)
  { method: "PUT", path: "/api/parties/document-types/:code", access: "admin" }, // như trên; CCCD/GPLX không ngưng được (409 fixed_type)
  { method: "POST", path: "/api/parties/license-classes", access: "admin" }, // ADR-0040 D2: danh mục hạng giấy phép lái xe — admin.manage
  { method: "PUT", path: "/api/parties/license-classes/:code", access: "admin" }, // như trên
  // ADR-0071 điều 1b: Quản lý tài khoản sang cổng MỚI "accounts" (Quản trị, Toàn quyền, Hành chính nhân sự); thân hỏi account.view / account.create / account.edit.
  { method: "GET", path: "/api/staff/quyen-xoa-theo-vai/xem-truoc", access: "admin" }, // ADR-0240 L3: xem trước đổi công tắc «Quyền xoá» theo vai trò — thân hỏi admin.manage.superadmin (chỉ Toàn quyền), không ghi gì
  { method: "POST", path: "/api/staff/:id/quan-tri-he-thong", access: "admin" }, // ADR-0270 Đ2: cấp / gỡ quyền Quản trị hệ thống — thân hỏi admin.manage.superadmin; gọi lại cửa đổi vai trò / đổi quyền
  { method: "POST", path: "/api/staff/tai-khoan-goc", access: "admin" }, // ADR-0270 Đ3: chuyển tài khoản gốc — thân hỏi admin.manage.superadmin VÀ người gọi phải là tài khoản gốc
  { method: "PUT", path: "/api/staff/quyen-xoa-theo-vai", access: "admin" }, // ADR-0240 L2: lưu công tắc (một lô: chốt, dòng chính sách, quyền, nhật ký) — thân hỏi admin.manage.superadmin
  { method: "GET", path: "/api/staff", access: "accounts" },
  { method: "POST", path: "/api/staff", access: "accounts" }, // tạo tài khoản: account.create (HCNS + Toàn quyền — Quản trị KHÔNG)
  { method: "PATCH", path: "/api/staff/:id", access: "accounts" },
  { method: "PUT", path: "/api/staff/:id/permissions", access: "accounts" },
  { method: "GET", path: "/api/staff/:id/roles", access: "accounts" }, // vai + chỉnh tay của một tài khoản (ADR-0018)
  { method: "PUT", path: "/api/staff/:id/roles", access: "accounts" }, // gán vai — quyền sinh từ vai (ADR-0018)
  { method: "POST", path: "/api/staff/:id/passkeys/remove-all", access: "admin" }, // quản trị viên gỡ mọi Face ID của một tài khoản (ADR-0016 điều 6/8) — GIỮ cổng admin (ADR-0071 điều 1e: HCNS không)
  { method: "POST", path: "/api/staff/:id/reset-pin", access: "admin" },
  { method: "POST", path: "/api/staff/:id/unlock", access: "admin" },
  { method: "POST", path: "/api/staff/:id/mfa-reset", access: "admin" }, // ADR-0074 đ5 (Phần B Task 6): tắt lớp hai của người khác — GIỮ cổng admin như đặt lại PIN (ADR-0071 đ1e: HCNS không)
  { method: "GET", path: "/api/account/sessions", access: "staff" }, // ADR-0075 điều 7: lịch sử phiên của CHÍNH MÌNH (tự phục vụ)
  { method: "PUT", path: "/api/account/thanh-duoi", access: "staff" }, // ADR-0187 Đ2.3: nút thanh dưới của CHÍNH MÌNH — thân hỏi me.favorites.write (own; Tài xế đối tác không) rồi ghimDuoc; đang đóng vai 403
  // ADR-0074 điều 5 (Phần B Task 5): bảo mật hai lớp của CHÍNH MÌNH — tự phục vụ, id lấy từ phiên; đổi khoá / gỡ / tạo lại mã dự phòng cần mã yếu tố hiện có.
  { method: "GET", path: "/api/account/mfa", access: "staff" },
  { method: "POST", path: "/api/account/mfa/totp/start", access: "staff" },
  { method: "POST", path: "/api/account/mfa/totp/confirm", access: "staff" },
  // ADR-0074 điều 4, 7 (Phần C Task 3): tự bật / đổi yếu tố email — tự phục vụ; Quản trị / Toàn quyền / Kế toán → 409 trong thân (allowedFactors).
  { method: "POST", path: "/api/account/mfa/email/start", access: "staff" },
  { method: "POST", path: "/api/account/mfa/email/confirm", access: "staff" },
  // ADR-0259 Đ1–Đ2: tự thêm / đổi email đăng nhập của chính mình — gửi mã (PIN trước) và xác nhận mã.
  { method: "POST", path: "/api/account/email-dang-nhap/gui-ma", access: "staff" },
  { method: "POST", path: "/api/account/email-dang-nhap/xac-nhan", access: "staff" },
  { method: "POST", path: "/api/account/mfa/recovery/regenerate", access: "staff" },
  { method: "POST", path: "/api/account/mfa/remove", access: "staff" },
  { method: "POST", path: "/api/account/mfa/trusted/:id/forget", access: "staff" },
  { method: "POST", path: "/api/account/mfa/trusted/forget-all", access: "staff" },
  { method: "GET", path: "/api/sessions", access: "admin" }, // ADR-0075 điều 7: sổ phiên của mọi tài khoản — thân hỏi auth.session.viewAll (chỉ Toàn quyền)
  { method: "POST", path: "/api/sessions/:id/revoke", access: "admin" }, // ADR-0075 điều 7–8: gỡ một phiên — thân hỏi auth.session.revoke (chỉ Toàn quyền), nhật ký im lặng session_revoked
  { method: "GET", path: "/api/sessions/policy", access: "admin" }, // ADR-0085: chính sách đăng nhập — thân hỏi auth.session.policy (chỉ Toàn quyền)
  { method: "GET", path: "/api/sessions/policy/preview", access: "admin" }, // ADR-0085: xem trước số máy bị đăng xuất — thân hỏi auth.session.policy
  { method: "PUT", path: "/api/sessions/policy", access: "admin" }, // ADR-0085: lưu chính sách (kiểm phiên bản, siết theo tập) — thân hỏi auth.session.policy, nhật ký im lặng session_policy_changed
  { method: "GET", path: "/api/sessions/an-danh-cu", access: "admin" }, // ADR-0126 đ8: số phiên đã kết thúc quá hạn còn IP / thông tin máy — thân hỏi auth.session.policy (chỉ Toàn quyền); chỉ ĐỌC
  { method: "POST", path: "/api/sessions/an-danh-cu", access: "admin" }, // ADR-0126 đ8: ẩn danh IP / User-Agent phiên cũ theo thời hạn của chính sách (409 khi chưa có số) — auth.session.policy
  { method: "GET", path: "/api/staff/ho-so-khop", access: "accounts" }, // ADR-0068 Đ9 (C1): hồ sơ khớp khi Thêm tài khoản — account.create (ADR-0071)
  // ADR-0071 điều 2: GET /api/staff/sheet, POST /api/staff/sheet/apply (đồng bộ nhân viên từ Google Sheet) ĐÃ GỠ.
  { method: "GET", path: "/api/account/passkeys", access: "staff" }, // danh sách Face ID của chính mình
  { method: "POST", path: "/api/account/passkeys", access: "staff" }, // hoàn tất đăng ký một Face ID mới
  { method: "POST", path: "/api/account/passkeys/options", access: "staff" }, // xin thách thức "register" (yêu cầu PIN hiện tại trước)
  { method: "POST", path: "/api/account/passkeys/remove-all", access: "staff" }, // gỡ mọi Face ID của chính mình, đăng xuất mọi máy khác
  { method: "DELETE", path: "/api/account/passkeys/:id", access: "staff" }, // gỡ một Face ID, đăng xuất mọi máy khác
  { method: "POST", path: "/api/account/pin-by-passkey", access: "staff" }, // đặt PIN mới bằng Face ID, không cần PIN cũ (ADR-0016 điều 2b)
  { method: "POST", path: "/api/account/pin-by-passkey/options", access: "staff" }, // xin thách thức "pin" riêng
  { method: "GET", path: "/api/thong-bao", access: "staff" }, // hộp thông báo (ADR-0034)
  { method: "GET", path: "/api/thong-bao/tom-tat", access: "staff" }, // chuông: số chưa đọc + tin quan trọng chưa "Đã hiểu"
  { method: "POST", path: "/api/account/thong-bao/da-doc", access: "staff" }, // tự phục vụ: đặt mốc đã đọc của chính mình
  { method: "POST", path: "/api/account/thong-bao/:id/da-hieu", access: "staff" }, // tự phục vụ: xác nhận đã hiểu tin quan trọng
  { method: "POST", path: "/api/thong-bao", access: "admin" }, // Toàn quyền gửi tin thủ công (ADR-0034 điều 7; notice.send)
  { method: "GET", path: "/api/thong-bao/da-gui", access: "admin" }, // Toàn quyền xem danh sách tin đã gửi
  { method: "GET", path: "/api/thong-bao/:id/nguoi-da-hieu", access: "admin" }, // Toàn quyền xem ai đã hiểu một tin
  { method: "POST", path: "/api/thong-bao/:id/thu-hoi", access: "admin" }, // Toàn quyền thu hồi một tin đã gửi
  { method: "GET", path: "/api/thong-bao/moi-nhat", access: "staff" }, // Web Push (ADR-0036): SW hỏi câu của tin chưa đọc mới nhất
  { method: "GET", path: "/api/account/thong-bao/may", access: "staff" }, // Web Push: khoá công khai (nếu có) + số máy đang bật của chính mình
  { method: "POST", path: "/api/account/thong-bao/may", access: "staff" }, // Web Push: tự phục vụ đăng ký một máy
  { method: "POST", path: "/api/account/thong-bao/may/huy", access: "staff" }, // Web Push: tự phục vụ tắt một máy hoặc mọi máy
  { method: "GET", path: "/api/van-chuyen/xe", access: "office" }, // ADR-0040 D1: danh sách xe (cảnh báo giấy tờ); thân hỏi vehicle.manage — Quản trị + Toàn quyền
  { method: "POST", path: "/api/van-chuyen/xe", access: "office" }, // thêm xe (chủ xe = công ty chủ); như trên
  { method: "GET", path: "/api/van-chuyen/xe/:id", access: "office" }, // một xe + giấy tờ xe; như trên
  { method: "PUT", path: "/api/van-chuyen/xe/:id", access: "office" }, // sửa / ngừng / dùng lại xe (R15); như trên
  { method: "POST", path: "/api/van-chuyen/xe/:id/giay-to", access: "office" }, // ADR-0040 D1: thêm giấy tờ xe (xe đã ngừng → 409); thân hỏi vehicle.manage
  { method: "POST", path: "/api/van-chuyen/xe/:id/giay-to/:did/gia-han", access: "office" }, // gia hạn = dòng mới (không gửi số thì chép số cũ); như trên
  { method: "POST", path: "/api/van-chuyen/xe/:id/giay-to/:did/sua-sai", access: "office" }, // sửa sai có lý do (chỉ lý do dùng cho xe) / huỷ dòng; như trên
  { method: "GET", path: "/api/van-chuyen/xe/:id/ban", access: "office" }, // ADR-0055 A5: khung bận của xe; thân hỏi vehicle.manage
  { method: "POST", path: "/api/van-chuyen/xe/:id/ban", access: "office" }, // ghi khung (chồng chuyến → 409 khung_ban_chong_chuyen)
  { method: "POST", path: "/api/van-chuyen/xe/:id/ban/:bid/rut", access: "office" }, // rút một lần (version)
  { method: "GET", path: "/api/van-chuyen/meta", access: "office" }, // loại giấy tờ xe + ngưỡng; thân hỏi vehicle.manage / admin.manage
  { method: "POST", path: "/api/van-chuyen/loai-giay-to-xe", access: "admin" }, // danh mục loại giấy tờ xe — admin.manage viết thẳng (luật 4)
  { method: "PUT", path: "/api/van-chuyen/loai-giay-to-xe/:code", access: "admin" }, // như trên
  { method: "POST", path: "/api/van-chuyen/nguong-het-han", access: "admin" }, // ngưỡng "sắp hết hạn" (dòng chính sách mới) — CHỈ settings.ops (Toàn quyền), viết thẳng (luật 4)
  { method: "GET", path: "/api/van-chuyen/cho-chay-thieu/dem", access: "office" }, // ADR-0184: số chuyến hôm nay có nhãn «đã cho chạy dù thiếu giấy tờ» (thẻ Trang chủ Quản trị); thân hỏi trip.override
  { method: "GET", path: "/api/van-chuyen/sap-het-han", access: "office" }, // danh sách giấy tờ sắp hết hạn (xe + tài xế, KHÔNG số) + count (R15); thân hỏi vehicle.manage
  { method: "GET", path: "/api/van-chuyen/nha-xe", access: "office" }, // ADR-0048 D1: nhà xe đang hợp tác + công ty chủ + số xe, số tài xế; thân hỏi vehicle.manage
  // ADR-0057 T1 (kế hoạch Đợt 4 Task 4): bảng giá thuê xe — thân hỏi transport.rate.view / transport.rate.manage; tuyến, cỡ xe: đọc trip.dispatch HOẶC rate.view.
  { method: "GET", path: "/api/van-chuyen/bang-gia", access: "office" },
  { method: "POST", path: "/api/van-chuyen/bang-gia", access: "office" },
  { method: "POST", path: "/api/van-chuyen/bang-gia/:id/ket-thuc", access: "office" },
  { method: "GET", path: "/api/van-chuyen/tuyen", access: "office" },
  { method: "POST", path: "/api/van-chuyen/tuyen", access: "office" },
  { method: "PUT", path: "/api/van-chuyen/tuyen/:code", access: "office" },
  { method: "GET", path: "/api/van-chuyen/co-xe", access: "office" },
  { method: "POST", path: "/api/van-chuyen/co-xe", access: "office" },
  { method: "PUT", path: "/api/van-chuyen/co-xe/:code", access: "office" },
  // ADR-0057 T2 (kế hoạch Đợt 4 Task 10): chi phí chuyến xe thuê + bảng kê — thân hỏi transport.cost.view / transport.cost.adjust.
  { method: "GET", path: "/api/van-chuyen/chuyen/:id/chi-phi", access: "office" },
  { method: "POST", path: "/api/van-chuyen/chuyen/:id/chi-phi/dieu-chinh", access: "office" },
  { method: "POST", path: "/api/van-chuyen/chuyen/:id/chi-phi/dao", access: "office" },
  { method: "POST", path: "/api/van-chuyen/chuyen/:id/chi-phi/chup-lai", access: "office" },
  { method: "POST", path: "/api/van-chuyen/chuyen/:id/chi-phi/gia-thoa-thuan", access: "office" },
  { method: "GET", path: "/api/van-chuyen/chi-phi", access: "office" },
  // ADR-0049 D2, D3 (kế hoạch mục 1.7 route 9–18): chính sách điều phối, điều kiện xuất bến, hạng bằng — cổng office, thân hỏi settings.ops (chỉ Toàn quyền);
  // danh mục lý do — cổng admin, thân hỏi admin.manage viết thẳng (luật 4).
  { method: "GET", path: "/api/van-chuyen/chinh-sach-dieu-phoi", access: "office" }, // bản đang hiệu lực + lịch sử; thân hỏi settings.ops
  { method: "POST", path: "/api/van-chuyen/chinh-sach-dieu-phoi", access: "office" }, // thêm bản mới (hiệu lực ngay, không nhận ngày hiệu lực); như trên
  { method: "GET", path: "/api/van-chuyen/moc-ra-lenh", access: "office" }, // ADR-0128 Q1: mốc ra lệnh hiện hành; thân hỏi dispatch.policy.lead
  { method: "POST", path: "/api/van-chuyen/moc-ra-lenh", access: "office" }, // đặt mốc (Quản trị, Toàn quyền); như trên
  { method: "GET", path: "/api/van-chuyen/dieu-kien", access: "office" }, // điều kiện xuất bến theo cỡ xe; thân hỏi settings.ops
  { method: "POST", path: "/api/van-chuyen/dieu-kien", access: "office" }, // thêm điều kiện; như trên
  { method: "POST", path: "/api/van-chuyen/dieu-kien/:id/dong", access: "office" }, // đóng hiệu lực một lần; như trên
  { method: "GET", path: "/api/van-chuyen/hang-bang", access: "office" }, // hạng bằng → số khách (đang hiệu lực + lịch sử); thân hỏi settings.ops
  { method: "POST", path: "/api/van-chuyen/hang-bang", access: "office" }, // thêm dòng mới cho một hạng; như trên
  { method: "GET", path: "/api/van-chuyen/ly-do", access: "admin" }, // danh mục lý do điều phối — admin.manage viết thẳng (luật 4)
  { method: "POST", path: "/api/van-chuyen/ly-do", access: "admin" }, // thêm lý do; như trên
  { method: "PUT", path: "/api/van-chuyen/ly-do/:code", access: "admin" }, // sửa nhãn / thứ tự / ngưng (khoá lạc quan); như trên
  // ADR-0054 D10.1 (+ ADR nháp nơi trả mặc định, đã duyệt 1/10): mẫu đưa đón theo dịch vụ. Màn Danh mục: cổng admin + admin.manage đầu thân; form lập đơn: cổng orders
  // (tiền lệ /api/catalog/for-order) + can(order.create) đầu thân — chỉ mẫu hiện hành, ba khoá mỗi mã.
  { method: "GET", path: "/api/van-chuyen/mau-chang", access: "orders" },
  { method: "GET", path: "/api/van-chuyen/mau-chang/:code", access: "admin" },
  { method: "POST", path: "/api/van-chuyen/mau-chang/:code", access: "admin" },
  // ADR-0049 D1–D3 (Task A13, kế hoạch mục 1.7 route 1–8, 40): chuyến xe — văn phòng lập kế hoạch. Thân hỏi trip.view / trip.dispatch (+ trip.override khi
  // gửi phá lệ) TRƯỚC mọi đọc; hàm hẹp của orders chỉ gọi sau can() (src/orders-cong-bo.test.ts).
  { method: "GET", path: "/api/van-chuyen/lich", access: "office" },
  { method: "GET", path: "/api/van-chuyen/ban-xe", access: "office" }, // trang tuần Lịch xe bận; thân hỏi vehicle.manage (câu 3.4)
  { method: "GET", path: "/api/van-chuyen/huong-dan-vien", access: "office" }, // người đi kèm gắn được (lời chủ 2026-10-01) — ô trip.dispatch
  { method: "GET", path: "/api/van-chuyen/chuyen/:id", access: "office" },
  { method: "POST", path: "/api/van-chuyen/chuyen", access: "office" },
  { method: "PUT", path: "/api/van-chuyen/chuyen/:id", access: "office" },
  { method: "POST", path: "/api/van-chuyen/chuyen/:id/phan-bo", access: "office" },
  { method: "POST", path: "/api/van-chuyen/chuyen/:id/rut", access: "office" },
  { method: "POST", path: "/api/van-chuyen/chuyen/:id/doi", access: "office" },
  { method: "POST", path: "/api/van-chuyen/chuyen/:id/huy", access: "office" },
  { method: "POST", path: "/api/van-chuyen/chuyen/:id/cap-nhat-diem", access: "office" }, // ADR-0050 VK1-B route 40
  { method: "POST", path: "/api/van-chuyen/chuyen/:id/cap-nhat-khach", access: "office" }, // R-P29 (chủ lần 16) — "Cập nhật khách theo đơn" (khuôn route 40)
  { method: "GET", path: "/api/van-chuyen/chuyen/:id/cuu-ho", access: "office" }, // Đợt 5 ADR-0052 D5c — cứu hộ đơn giản, chỉ đọc (trip.dispatch)
  { method: "POST", path: "/api/van-chuyen/chuyen/:id/them-diem", access: "office" }, // Đợt 5 ADR-0052 D5.1 — thêm điểm khi xe đang chạy (trip.dispatch)
  { method: "POST", path: "/api/van-chuyen/chuyen/:id/phan-bo/:aid/bao-huy", access: "office" }, // Đợt 5 ADR-0052 D5.2 — văn phòng báo khách huỷ (trip.dispatch)
  { method: "POST", path: "/api/van-chuyen/chuyen/:id/phan-bo/:aid/dieu-chinh", access: "office" }, // ADR-0097 Đ2 (gói A1) — văn phòng điều chỉnh kết quả một khách (trip.progress)
  { method: "POST", path: "/api/van-chuyen/chuyen/:id/thu-hoi-xuat-ben", access: "office" }, // ADR-0097 Đ3 (gói A1) — văn phòng thu hồi xuất bến nhầm (trip.progress)
  { method: "POST", path: "/api/van-chuyen/chuyen/:id/cho-chay-thieu-giay", access: "office" }, // ADR-0184 — Quản trị / Toàn quyền cho chạy dù thiếu giấy tờ xe (trip.override; Kiểm định, Bảo hiểm: trip.override.giay_to_cung)
  { method: "GET", path: "/api/van-chuyen/cuoc-cua-toi", access: "staff" }, // ADR-0049 Task A15 route 19 — tài xế (ô trip.view assigned)
  { method: "GET", path: "/api/van-chuyen/cuoc-cua-toi/:id", access: "staff" }, // route 20
  { method: "POST", path: "/api/van-chuyen/cuoc-cua-toi/:id/hanh-khach", access: "staff" }, // Đợt 5 A-1b ADR-0052 D5b — tài xế bổ sung tên (trip.passenger.add) — chủ duyệt 5/10
  { method: "POST", path: "/api/van-chuyen/cuoc-cua-toi/:id/tu-choi", access: "staff" }, // A4 T7 ADR-0053 D8 — tài xế đối tác Từ chối chuyến (trip.refuse assigned)
  { method: "GET", path: "/api/van-chuyen/ban/cua-toi", access: "staff" }, // A4 T8 ADR-0053 D9 — báo bận của tôi (unavailability.self own)
  { method: "POST", path: "/api/van-chuyen/ban", access: "staff" }, // A4 T8 — ghi khung bận của chính mình (201 + Location /ban)
  { method: "POST", path: "/api/van-chuyen/ban/:id/rut", access: "staff" }, // A4 T8 — rút khung của chính mình (khung người khác → 404)
  { method: "GET", path: "/api/van-chuyen/ban-tai-xe", access: "office" }, // A4 T8 G-A4-19 — dải "Tài xế bận" của văn phòng; thân hỏi trip.dispatch; không lý do
  { method: "GET", path: "/api/van-chuyen/cuoc-cua-toi/:id/xe-nhan", access: "staff" }, // A5 ADR-0052 D4 + ADR-0111 — xe nhận đề nghị chuyển khách (trip.transfer assigned)
  { method: "POST", path: "/api/van-chuyen/cuoc-cua-toi/:id/de-nghi", access: "staff" }, // A5 ADR-0111 — tài xế gửi đề nghị chuyển khách (trip.transfer assigned)
  { method: "POST", path: "/api/van-chuyen/de-nghi/:rid/rut", access: "staff" }, // A5 ADR-0111 — tài xế xe nhờ rút đề nghị (trip.transfer assigned)
  { method: "GET", path: "/api/van-chuyen/de-nghi-cua-toi", access: "staff" }, // A5 ADR-0111 — đề nghị của chuyến mình đang lái (trip.transfer assigned)
  { method: "POST", path: "/api/van-chuyen/chuyen/:id/cuu-ho", access: "office" }, // A5 ADR-0111 Đ4 — văn phòng gửi thay đề nghị cứu hộ (trip.progress)
  { method: "GET", path: "/api/van-chuyen/chuyen/:id/xe-nhan", access: "office" }, // A5 ADR-0111 Đ4 (T14) — xe nhận cho văn phòng gửi thay cứu hộ (trip.progress; chỉ đọc)
  { method: "POST", path: "/api/van-chuyen/de-nghi/:rid/nhan", access: "staff" }, // A5 ADR-0111 Đ3 — tài xế xe nhận bấm Nhận (trip.transfer assigned)
  { method: "POST", path: "/api/van-chuyen/de-nghi/:rid/khong-nhan", access: "staff" }, // A5 ADR-0111 Đ3 — tài xế xe nhận bấm Không nhận (trip.transfer assigned)
  { method: "GET", path: "/api/van-chuyen/de-nghi", access: "office" }, // A5 ADR-0111 — danh sách đề nghị theo ngày (trip.view; chỉ đọc)
  { method: "POST", path: "/api/van-chuyen/de-nghi/:rid/duyet", access: "office" }, // A5 ADR-0111 Đ1 — duyệt đề nghị leo thang (trip.override — nới N2)
  { method: "POST", path: "/api/van-chuyen/de-nghi/:rid/bac", access: "office" }, // A5 ADR-0111 Đ3 — bác đề nghị leo thang (trip.override — nới N2)
  { method: "POST", path: "/api/van-chuyen/cuoc-cua-toi/:id/xuat-ben", access: "staff" }, // route 21 — tài xế (trip.progress assigned)
  { method: "POST", path: "/api/van-chuyen/cuoc-cua-toi/:id/diem/:sid/da-toi", access: "staff" }, // route 22 — tài xế (trip.progress assigned)
  { method: "POST", path: "/api/van-chuyen/cuoc-cua-toi/:id/phan-bo/:aid/don", access: "staff" }, // route 23 — tài xế (trip.progress assigned)
  { method: "POST", path: "/api/van-chuyen/cuoc-cua-toi/:id/phan-bo/:aid/vang", access: "staff" }, // route 24 — tài xế (trip.progress assigned)
  { method: "POST", path: "/api/van-chuyen/cuoc-cua-toi/:id/phan-bo/:aid/khach-huy", access: "staff" }, // route 25 — tài xế (trip.progress assigned)
  { method: "POST", path: "/api/van-chuyen/cuoc-cua-toi/:id/phan-bo/:aid/tra", access: "staff" }, // route 26 — tài xế (trip.progress assigned)
  { method: "POST", path: "/api/van-chuyen/cuoc-cua-toi/:id/ket-thuc", access: "staff" }, // route 27 — tài xế (trip.progress assigned)
  { method: "POST", path: "/api/van-chuyen/cuoc-cua-toi/:id/ket-thuc-gian-doan", access: "staff" }, // route 28 — tài xế (trip.progress assigned)
  { method: "POST", path: "/api/van-chuyen/cuoc-cua-toi/:id/thu-tu", access: "staff" }, // route 29 — tài xế (trip.progress assigned)
  { method: "POST", path: "/api/van-chuyen/chuyen/:id/xuat-ben", access: "office" }, // route 31 — văn phòng bấm thay (R-P1)
  { method: "POST", path: "/api/van-chuyen/chuyen/:id/diem/:sid/da-toi", access: "office" }, // route 32 — văn phòng bấm thay (R-P1)
  { method: "POST", path: "/api/van-chuyen/chuyen/:id/phan-bo/:aid/don", access: "office" }, // route 33 — văn phòng bấm thay (R-P1)
  { method: "POST", path: "/api/van-chuyen/chuyen/:id/phan-bo/:aid/vang", access: "office" }, // route 34 — văn phòng bấm thay (R-P1)
  { method: "POST", path: "/api/van-chuyen/chuyen/:id/phan-bo/:aid/khach-huy", access: "office" }, // route 35 — văn phòng bấm thay (R-P1)
  { method: "POST", path: "/api/van-chuyen/chuyen/:id/phan-bo/:aid/tra", access: "office" }, // route 36 — văn phòng bấm thay (R-P1)
  { method: "POST", path: "/api/van-chuyen/chuyen/:id/ket-thuc", access: "office" }, // route 37 — văn phòng bấm thay (R-P1)
  { method: "POST", path: "/api/van-chuyen/chuyen/:id/ket-thuc-gian-doan", access: "office" }, // route 38 — văn phòng bấm thay (R-P1)
  { method: "POST", path: "/api/van-chuyen/chuyen/:id/thu-tu", access: "office" }, // route 39 — văn phòng bấm thay (R-P1)
  { method: "GET", path: "/api/van-chuyen/nhac-goi-khach", access: "office" }, // ADR-0051 GB1 — danh sách nhắc gọi khách (trip.view)
  { method: "POST", path: "/api/van-chuyen/chang/:legId/da-goi-bao", access: "office" }, // ADR-0051 — trip.call_ack
  { method: "POST", path: "/api/van-chuyen/chang/:legId/bo-danh-dau-goi-bao", access: "office" }, // ADR-0051 — trip.call_ack
  { method: "GET", path: "/api/van-chuyen/xe-cua-don/:orderId", access: "office" }, // ADR-0059 — xe trên chi tiết đơn (trip.view + order.view không ngữ cảnh)
  { method: "POST", path: "/api/tro-ly/hoi", access: "staff" }, // ADR-0066 điều 1 — mọi tài khoản đăng nhập, ô assistant.ask (any)
  { method: "GET", path: "/api/tro-ly/cai-dat", access: "office" }, // ADR-0066 trang ghép — chỉ Toàn quyền (settings.ops trong thân)
  { method: "POST", path: "/api/tro-ly/cai-dat", access: "office" }, // như trên
  { method: "GET", path: "/api/ve/kho", access: "office" }, // ADR-0153 kho vé điện tử; thân hỏi ve.kho.manage (Bán hàng, Quản trị, Toàn quyền)
  { method: "POST", path: "/api/ve/quet", access: "staff" }, // ADR-0175 Đ3 quét vé Tour Đảo; thân hỏi ve.quet.tinh / ve.quet.xem (Hướng dẫn viên, Tài xế công ty vào được)
  { method: "POST", path: "/api/ve/quet/:id/bo", access: "staff" }, // bỏ lượt quét: người quét trong 5 phút, hoặc Quản trị, Toàn quyền
  { method: "GET", path: "/api/ve/quet/quyen", access: "staff" }, // đường gọi chính của trang /quet-ve; cùng ô quyền với route quét
  { method: "GET", path: "/api/ve/doi-chieu", access: "office" }, // ADR-0175 §2.7 màn đối chiếu; thân hỏi ve.doi-chieu.view (Kế toán, Quản trị, Toàn quyền, Quản lý bán hàng)
  { method: "GET", path: "/api/ve/luot-quet", access: "office" }, // danh sách lượt đã dùng để bỏ; thân hỏi ve.doi-chieu.view và cổng Quản trị (Quản trị, Toàn quyền)
  { method: "GET", path: "/api/ve/nguoi-quet", access: "office" }, // theo dõi người quét; cùng ô ve.doi-chieu.view
  { method: "POST", path: "/api/ve/lo", access: "office" }, // ADR-0153 kho vé điện tử; thân hỏi ve.kho.manage (Bán hàng, Quản trị, Toàn quyền)
  { method: "POST", path: "/api/ve/lo/:id/ve", access: "office" }, // ADR-0153 kho vé điện tử; thân hỏi ve.kho.manage (Bán hàng, Quản trị, Toàn quyền)
  { method: "POST", path: "/api/ve/lo/:id/xac-nhan", access: "office" }, // ADR-0153 kho vé điện tử; thân hỏi ve.kho.manage (Bán hàng, Quản trị, Toàn quyền)
  { method: "POST", path: "/api/ve/lo/:id/sua-ma-tour", access: "office" }, // ADR-0153 kho vé điện tử; thân hỏi ve.kho.manage (Bán hàng, Quản trị, Toàn quyền)
  { method: "GET", path: "/api/ve/lo", access: "office" }, // ADR-0156 Đ2 mục 3: các lô còn bỏ được; thân hỏi ve.kho.manage
  { method: "GET", path: "/api/ve/lo-da-huy", access: "office" }, // Lô đã huỷ gần đây (chủ quyết 2/11/2026); thân hỏi ve.kho.manage
  { method: "POST", path: "/api/ve/lo-da-huy/:veId/mo", access: "office" }, // Mở ảnh vé của lô đã huỷ, khoá hẳn vé (chủ quyết 2/11/2026); thân hỏi ve.kho.manage
  { method: "GET", path: "/api/ve/lo-da-huy/:veId/anh", access: "office" }, // Xem ảnh vé đã mở; thân hỏi ve.kho.manage
  { method: "POST", path: "/api/ve/lo/:id/bo", access: "office" }, // ADR-0156 Đ2 mục 3: Bỏ lô; thân hỏi ve.kho.manage; lô hãng ngoài ĐÃ cấp thêm ve.huy-hang-ngoai (ADR-0217, chủ 18/11)
  { method: "POST", path: "/api/ve/huy-ve", access: "office" }, // ADR-0217 Đ3: huỷ vé lẻ theo số sê-ri; thân hỏi ve.phat-hanh (vé Tour Đảo) hoặc ve.kho.manage + ve.huy-hang-ngoai (vé hãng ngoài; chủ chốt 18/11)
  { method: "GET", path: "/api/ve/tim", access: "office" }, // ADR-0217: tìm vé theo số sê-ri; quyền xem như GET /api/ve/lo
  { method: "GET", path: "/api/ve/lo/:id/xem-truoc-huy", access: "office" }, // ADR-0217 Đ3 mục 5: bản xem trước khi huỷ lô, máy chủ đếm
  { method: "GET", path: "/api/ve/lo/:id/ve-trong-lo", access: "office" }, // ADR-0217: danh sách vé của lô (số sê-ri, hạn, tình trạng)
  { method: "GET", path: "/api/ve/cai-dat", access: "admin" }, // ADR-0156 Đ3: trần lô; thân hỏi settings.ops (chỉ Toàn quyền)
  { method: "PUT", path: "/api/ve/cai-dat", access: "admin" }, // ADR-0156 Đ3: như trên
  { method: "GET", path: "/api/tra-sau/han-muc", access: "office" }, // ADR-0168 Đ1: credit.limit.view (Kế toán, Quản trị, Toàn quyền — ADR-0172), không Đối tác
  { method: "GET", path: "/api/tra-sau/han-muc/:partyId/don", access: "office" }, // như trên
  { method: "GET", path: "/api/tra-sau/han-muc/:partyId", access: "office" }, // ADR-0172 Đ1: ô Trả sau ở Cấp độ đại lý — credit.limit.view
  { method: "POST", path: "/api/tra-sau/muc-toi-da", access: "office" }, // ADR-0172: credit.ceiling.write (chỉ Toàn quyền)
  { method: "GET", path: "/api/tra-sau/chinh-sach-duyet", access: "office" }, // ADR-0273 Đ2 mục 5: credit.approval_policy.view (Kế toán, Quản trị, Quản lý bán hàng, Toàn quyền), không Đối tác
  { method: "POST", path: "/api/tra-sau/chinh-sach-duyet", access: "office" }, // ADR-0273 Đ2 mục 5: credit.approval_policy.write (chỉ Toàn quyền)
  { method: "POST", path: "/api/tra-sau/don/:id/duyet", access: "office" }, // ADR-0273 Đ1 mục 1: credit.order.approve (Bán hàng đơn mình lập / phụ trách; Kế toán, Quản trị, Quản lý bán hàng, Toàn quyền mọi đơn), không giữ quyền Đối tác
  { method: "GET", path: "/api/moc-so-luong-a", access: "admin" }, // ADR-0283 Đ1: mốc bắt đầu luật sổ mới — thân hỏi settings.ops (chỉ Quản trị hệ thống)
  { method: "POST", path: "/api/moc-so-luong-a", access: "admin" }, // như trên; đặt hoặc dừng mốc (bảng chỉ-thêm, khoá chống ghi đè)
  { method: "GET", path: "/api/kenh-thu-doi-tac", access: "office" }, // ADR-0178 Đ1 mục 1: billing.partner_channel.view (Kế toán, Quản trị, Toàn quyền), không Đối tác
  { method: "POST", path: "/api/kenh-thu-doi-tac", access: "office" }, // ADR-0178 Đ1 mục 1: billing.partner_channel.write (chỉ Toàn quyền)
  { method: "GET", path: "/api/tra-sau/dich-vu", access: "office" }, // ADR-0178 Đ3, ADR-0230 Đ1: credit.service_rule.view (Kế toán, Quản trị, Toàn quyền), không Đối tác
  { method: "POST", path: "/api/tra-sau/dich-vu", access: "office" }, // ADR-0178 Đ3, ADR-0230 Đ1: credit.service_rule.write (chỉ Toàn quyền)
  { method: "POST", path: "/api/tra-sau/dich-vu/go", access: "office" }, // như trên
  { method: "GET", path: "/api/tra-luc-checkin/dich-vu", access: "office" }, // ADR-0237 Đ2: checkin.service_rule.view (Kế toán, Quản trị, Quản lý bán hàng, Toàn quyền), không Đối tác
  { method: "GET", path: "/api/tra-luc-checkin/dich-vu/cho-form", access: "orders" }, // ADR-0237 Đ3: form Tạo đơn (văn phòng và Đối tác) — chỉ loại đích, mã, cho / không
  { method: "POST", path: "/api/tra-luc-checkin/dich-vu", access: "office" }, // ADR-0237 Đ2: checkin.service_rule.write (Quản trị, Quản lý bán hàng, Toàn quyền)
  { method: "POST", path: "/api/tra-luc-checkin/dich-vu/go", access: "office" }, // như trên
  { method: "GET", path: "/api/tra-sau/goi-y", access: "office" }, // ADR-0172 Đ2: credit.limit.view
  { method: "PUT", path: "/api/tra-sau/goi-y/:cap", access: "office" }, // ADR-0172 Đ2: credit.limit.write (Quản trị, Toàn quyền)
  { method: "GET", path: "/api/tra-sau/cua-toi", access: "orders" }, // ADR-0173 Đ3 mục 3: credit.own.view (Đối tác, own)
  { method: "POST", path: "/api/tra-sau/don/:id/an-han", access: "office" }, // ADR-0173 Đ1 mục 3: credit.due.extend (Quản trị, Toàn quyền), không giữ quyền Đối tác
  { method: "POST", path: "/api/tra-sau/han-muc", access: "office" }, // credit.limit.write (Quản trị, Toàn quyền — ADR-0172)
  { method: "POST", path: "/api/tra-sau/han-muc/:partyId/ngung", access: "office" }, // như trên
  { method: "GET", path: "/api/tra-sau/con-duoc-dung", access: "orders" }, // đường đọc hẹp cho người lập đơn: order.create; Đối tác bị ép về hồ sơ của phiên
  { method: "GET", path: "/api/ve/don/:orderId", access: "orders" }, // ADR-0153 Đ3 (Task 6); thân hỏi order.view rồi isOffice hoặc ve.cap.send (ADR-0170 Đ1: cổng orders mở cho Đối tác; FIELD, INTERN vẫn 403)
  { method: "GET", path: "/api/ve/don/:orderId/tung-ve", access: "office" }, // đặc tả 2026-12-08-xem-tung-ve-cua-don: chỉ đọc; thân hỏi ve.kho.manage / ve.phat-hanh rồi order.view
  { method: "GET", path: "/api/ve/anh/:allocationId", access: "orders" }, // ADR-0153 Đ3 (Task 6); thân hỏi ve.cap.send + thu đủ
  { method: "POST", path: "/api/ve/giao", access: "orders" }, // ADR-0153 Đ3 (Task 6); thân hỏi ve.cap.send + thu đủ
  { method: "POST", path: "/api/ve/cap", access: "orders" }, // ADR-0153 Đ1 mục 3: cấp bù bằng tay; thân hỏi ve.cap.send
  { method: "POST", path: "/api/ve/duong-dan", access: "orders" }, // ADR-0153 Đ2 (Task 7); thân hỏi ve.cap.send + thu đủ
  { method: "POST", path: "/api/ve/duong-dan/:id/thu-hoi", access: "orders" }, // như trên (ve.cap.send)
  { method: "GET", path: "/ve/:token", access: "public" }, // ADR-0153 Đ2: trang khách; token băm + hạn + thu hồi + giới hạn tốc độ; CHỈ ĐỌC
  { method: "GET", path: "/api/ve-khach/:token/anh/:slot", access: "public" }, // ADR-0153 Đ2: ảnh vé của khách; như trên
  { method: "GET", path: "/api/tro-ly/khung", access: "staff" }, // ADR-0069 điều 3, 4 — cờ được dùng + câu chào (mọi tài khoản, không dữ liệu nghiệp vụ); ADR-0084: + cách gọi / xưng của chính người gọi
  { method: "POST", path: "/api/tro-ly/vai", access: "office" }, // ADR-0069 điều 1, 3 — chỉ Toàn quyền (settings.ops trong thân)
  { method: "POST", path: "/api/tro-ly/thu-khoa", access: "office" }, // ADR-0069 điều 2 — như trên
  { method: "GET", path: "/api/tro-ly/loi-dan", access: "office" }, // ADR-0069 điều 4 — như trên
  { method: "POST", path: "/api/tro-ly/loi-dan", access: "office" }, // như trên
  { method: "GET", path: "/api/tro-ly/ngu-canh", access: "office" }, // như trên
  { method: "POST", path: "/api/tro-ly/ngu-canh", access: "office" }, // như trên
  { method: "PUT", path: "/api/tro-ly/ngu-canh/:id", access: "office" }, // như trên
  { method: "GET", path: "/api/tro-ly/lich-su", access: "office" }, // ADR-0069 điều 5 — như trên
  { method: "GET", path: "/api/tro-ly/bo-nao", access: "office" }, // ADR-0073 Đ1, Đ2 — chỉ Toàn quyền (settings.ops trong thân)
  { method: "PUT", path: "/api/tro-ly/bo-nao", access: "office" }, // như trên
  { method: "GET", path: "/api/tro-ly/bo-nao/lich-su", access: "office" }, // ADR-0073 B6 — như trên
  { method: "POST", path: "/api/tro-ly/thu", access: "office" }, // ADR-0073 Đ5 — ô thử, chỉ Toàn quyền (settings.ops trong thân)
]);

// Lưới cho chính danh sách MODULES ở trên: nếu ai thêm một module mới có khai `export const xModule: AppModule` (tức có route) mà quên
// đưa vào MODULES, route của nó không được canh mức truy cập gì cả — bài kiểm chính bên dưới vẫn xanh vì nó chỉ thấy 13 module đã liệt kê,
// không tự phát hiện module thứ 14. Bài kiểm này quét THƯ MỤC thật (không hardcode số 13) để bắt đúng tình huống đó.
test("MODULES liệt kê ĐỦ mọi thư mục module có khai `...Module: AppModule` (module mới có route không được lặng lẽ thoát khỏi bài kiểm)", () => {
  const dirs = readdirSync(join(SRC_DIR, "modules")).filter((d) => statSync(join(SRC_DIR, "modules", d)).isDirectory());
  const routedDirs = dirs
    .filter((d) => /export const \w+Module\s*:\s*AppModule/.test(readFileSync(join(SRC_DIR, "modules", d, "index.ts"), "utf8")))
    .sort();
  const listed = MODULES.map((m) => m.entry.split("/")[2]!).sort();
  assert.deepEqual(routedDirs, listed, "có thư mục module khai AppModule nhưng chưa có trong MODULES của bài kiểm route-access này — thêm vào MODULES và SNAPSHOT");
});

test("mức truy cập của 560 route hiện có khớp ảnh chụp đã duyệt (đổi access/thêm/bớt route phải tự tay sửa SNAPSHOT)", async () => {
  const actual = await collectRealRoutes();
  // deepEqual TRƯỚC: khi có route mới/bị xoá, thông báo của nó chỉ ra ĐÚNG route lệch — hai assert.equal độ dài bên dưới chỉ để phòng hờ
  // (không bao giờ tự chạy tới nếu deepEqual đã trượt) và tài liệu hoá con số 86 để đối chiếu nhanh bằng mắt.
  // (Cập nhật 2026-09-22: 55 gốc + 2 route ADR-0014 Phase B (handler-cancel, handler-money-edit) + 1 route "việc của tôi" (dispatch/mine) = 58;
  // 2026-09-23: + 1 route Trang chủ mới (GET /api/orders/dashboard) = 59; + 2 route passkey công khai (đăng nhập bằng Face ID, ADR-0016) = 61;
  // + 8 route passkey tự phục vụ/quản trị (bật/gỡ Face ID, đặt PIN bằng Face ID, ADR-0016) = 69;
  // 2026-09-24: + 2 route vai (GET/PUT /api/staff/:id/roles, ADR-0018) = 71;
  // 2026-09-26: + 1 route bắt tay Bảng tin (GET /api/bang-tin, module bangtin, ADR-0022) = 72;
  // 2026-09-27: + 1 route danh mục cho người lập đơn (GET /api/catalog/for-order, ADR-0033) = 73;
  // + 1 route hàng chờ nhận (GET /api/orders/pool, ADR-0030 S23-1) = 74;
  // + 4 route module thongbao đọc (ADR-0034): GET /api/thong-bao, GET /api/thong-bao/tom-tat, POST /api/account/thong-bao/da-doc,
  // POST /api/account/thong-bao/:id/da-hieu = 78; + 4 route Toàn quyền (ADR-0034 điều 7: gửi, xem đã gửi, xem ai đã hiểu, thu hồi) = 82;
  // + 4 route Web Push màn hình khoá (ADR-0036, Task 1): GET /api/thong-bao/moi-nhat, GET/POST /api/account/thong-bao/may,
  // POST /api/account/thong-bao/may/huy = 86.
  // 2026-09-28 (ADR-0040, Vận chuyển 1a): + 3 route đọc giấy tờ của người (GET /api/parties/documents/mine, /documents/meta, /:id/documents) = 89;
  // + 3 route ghi giấy tờ của người (POST /api/parties/:id/documents, …/renew, …/correct) = 92; + 1 route "xem đủ số" (…/reveal) = 93;
  // + 4 route danh mục giấy tờ của người (POST/PUT /api/parties/document-types, POST/PUT /api/parties/license-classes) = 97;
  // + 4 route xe của module mới van-chuyen (GET/POST /api/van-chuyen/xe, GET/PUT /api/van-chuyen/xe/:id) = 101;
  // + 3 route giấy tờ xe (POST …/xe/:id/giay-to, …/gia-han, …/sua-sai) = 104;
  // + 5 route danh mục loại giấy tờ xe, ngưỡng, danh sách sắp hết hạn (GET /api/van-chuyen/meta, POST/PUT …/loai-giay-to-xe, POST …/nguong-het-han,
  // GET …/sap-het-han) = 109.
  // 2026-09-29 (ADR-0048 D1): + 1 route danh sách nhà xe đối tác (GET /api/van-chuyen/nha-xe) = 110.
  // 2026-09-29 (ADR-0049 lát 1.1, nhánh song song từ main): + 7 route chính sách điều phối / điều kiện xuất bến / hạng bằng (cổng office, settings.ops)
  // + 3 route danh mục lý do (cổng admin, admin.manage) = 120 (gộp trên nền main 1.37 = 110 route, 29/9).
  // 2026-09-29 (ADR-0047 A1, gộp nền Phần A vào nhánh ADR-0049): + 3 route chặng đưa đón sau xác nhận (POST /api/orders/:id/legs, PUT …/legs/:legId,
  // POST …/legs/:legId/close) + 2 route danh sách hành khách (GET/POST /api/orders/:id/passengers, ADR-0047 A2) = 125.
  // 2026-09-29 (ADR-0049 lát 1.4, Task A10): + 1 route đặt gấp (POST /api/orders/:id/legs/:legId/short-notice — cổng orders, ô order.leg.short_notice) = 126.
  // 2026-09-29 đêm (ruling R-P15 của điều phối): + 1 route đọc mốc (GET /api/orders/moc-toi-thieu — cổng orders, ô order.create) = 127.
  // 2026-09-29 đêm (ADR-0049 Task A13): + 9 route chuyến xe của văn phòng (route 1–8, 40 — cổng office) = 136.
  // 2026-09-30 (ADR-0049 Task A15): + 11 route tài xế (19–29 — cổng staff) + 9 route văn phòng bấm thay (31–39 — cổng office) = 156. Kế hoạch mục 1.7 ghi 155:
  // lệch MỘT vì route đọc mốc của ruling R-P15 (GET /api/orders/moc-toi-thieu) không có trong bảng kế hoạch.
  // 2026-09-30 (ADR-0051, Task A-GB): + 3 route nhắc "gọi báo khách" (GET …/nhac-goi-khach, POST …/chang/:legId/da-goi-bao, …/bo-danh-dau-goi-bao) = 159.)
  // 2026-09-30 (R-P29, chủ lần 16): + POST /api/van-chuyen/chuyen/:id/cap-nhat-khach = 160.
  // 2026-09-30 (sổ tiền lượt 1, module billing): + 12 route (/api/orders/:id/payments ×2, delivered, completed; /api/ledger ×8) = 172.
  // 2026-09-30 (sổ tiền lượt 1, module receipt): + GET /api/orders/:id/receipt = 173.
  // 2026-09-30 (ADR-0066, module tro-ly): + POST /api/tro-ly/hoi (staff), GET/POST /api/tro-ly/cai-dat (office) = 176.
  // 2026-09-30 (ADR-0059, module van-chuyen): + GET /api/van-chuyen/xe-cua-don/:orderId (office) = 177.
  // 2026-09-30 (ADR-0060, module billing): + GET/POST /api/orders/:id/nhap-ke-toan (orders / office) = 179 (gộp 1.46: nhánh ghi 178 trên nền 176).
  // 2026-09-30 (ADR-0061, module orders): + GET /api/cai-dat/nhap-tay (orders), POST /api/cai-dat/nhap-tay (admin) = 181 (gộp 1.46: nhánh ghi 178 trên nền 176).
  // 2026-09-30 (ADR-0067, module orders): + GET /api/orders/nguoi-lap (orders) = 182 (gộp 1.46: nhánh ghi 177 trên nền 176).
  // 2026-10-01 (ADR-0069, bảng điều khiển trợ lý): + GET /api/tro-ly/khung (staff) + 8 route quản lý (office, settings.ops) = 191 (gộp 1.47: nhánh ghi 185 trên nền 176).
  // 2026-09-30 (ADR-0058 Đ4, Task A3): + 5 route nhóm dịch vụ (GET/POST /api/catalog/groups, PATCH …/groups/:code, PUT …/group-assignments,
  // GET /api/catalog/:code/group-history — cổng admin) = 187 (gộp main 1.46: nhánh ghi 181 trên nền 176, main thêm 6); gộp main 1.47 (+ 9 route ADR-0069) = 196.
  // 2026-10-01 (ADR-0068, gộp hồ sơ): + 2 route (POST /api/parties/:id/merge/preview, …/merge — admin) = 198 (gộp main 1.49: nhánh ghi 193 trên nền 191).
  // 2026-10-01 (ADR-0068 Đ8): + GET /api/parties/duplicates = 199.
  // 2026-10-01 (ADR-0068 Đ9): + GET /api/staff/ho-so-khop = 200.
  // 2026-10-01 (ADR-0071 điều 2): − GET /api/staff/sheet, − POST /api/staff/sheet/apply (gỡ đồng bộ nhân viên từ Google Sheet) = 198.
  // 2026-10-01 (ADR-0054 D10.1 + nơi trả mặc định — kế hoạch ô mới của chặng Task 6): + GET /api/van-chuyen/mau-chang (orders), GET/POST …/mau-chang/:code (admin) = 201.
  // 2026-10-01 (ADR-0073, bộ não trợ lý): + GET/PUT /api/tro-ly/bo-nao, GET /api/tro-ly/bo-nao/lich-su (office, settings.ops) = 204 (gộp main 1.53: nhánh ghi 201 trên nền 198, main thêm 3).
  // 2026-10-01 (ADR-0073 Đ5): + POST /api/tro-ly/thu (office, settings.ops) = 205.
  // 2026-10-01 (ADR-0075 Task 4 + điều 7–8): + POST /api/auth/session-ended (public), GET /api/account/sessions (staff), GET /api/sessions, POST /api/sessions/:id/revoke (admin) = 209 (gộp main 1.57: nhánh ghi 205 trên nền 201, main lên 205 ⇒ 201 + 4 + 4).
  // 2026-10-01 (ADR-0085): + 3 route chính sách đăng nhập (GET/PUT /api/sessions/policy, GET /api/sessions/policy/preview — admin) = 212.
  // 2026-10-02 (Đợt 1 Task 7): + GET /api/van-chuyen/huong-dan-vien (office; người đi kèm, lời chủ 1/10) = 213.
  // 2026-10-02 (ADR-0087, module giao-dien): + GET/PUT /api/giao-dien (admin, settings.ops), GET /api/giao-dien.css (public) = 216 (gộp main 1.66: nhánh ghi 215 trên nền 212, main lên 213 ⇒ 213 + 3).
  // 2026-10-02 (ADR-0055 VK2-A, Vận chuyển Đợt 3): + GET/POST /api/van-chuyen/xe/:id/ban, POST …/ban/:bid/rut, GET /api/van-chuyen/ban-xe (office, vehicle.manage) = 220.
  // 2026-10-05 (Vận chuyển Đợt 5, ADR-0052 D5): + POST /api/van-chuyen/chuyen/:id/them-diem, POST …/phan-bo/:aid/bao-huy (office, trip.dispatch) = 222.
  // 2026-10-05 (Đợt 5 A-1b Task 15): + GET /api/van-chuyen/chuyen/:id/cuu-ho (office, trip.dispatch; chỉ đọc) = 223.
  // 2026-10-05 (Đợt 5 A-1b Task 14 — chủ duyệt 5/10): + POST /api/van-chuyen/cuoc-cua-toi/:id/hanh-khach (staff, trip.passenger.add) = 224.
  assert.deepEqual(actual, SNAPSHOT);
  // 2026-10-02 (Đợt 4 Task 4, ADR-0057 T1): + 9 route bảng giá thuê xe, tuyến, cỡ xe (office) = 225 (trên nền 216 của nhánh).
  // 2026-10-02 (Đợt 4 Task 10, ADR-0057 T2): + 6 route chi phí chuyến xe thuê + bảng kê (office) = 231 trên nhánh; gộp main ffed6f1c (1.78): main 220 + 15 route Đợt 4 = 238.
  // 2026-10-05 (dot5-tang3): gộp tầng 3 Đợt 5 (POST …/cuoc-cua-toi/:id/hanh-khach) lên main 1.79 238 = 239.
  // 2026-10-05 (ADR-0102, nghiên cứu tốc độ đợt 1): + GET /giao-dien.css (public, cùng thân với /api/giao-dien.css) = 240.
  // 2026-10-05 (nghiên cứu tốc độ, đợt 1 việc 3): + GET /api/orders/dem-nhap (orders), GET /api/catalog/dem-xung-dot (admin) = 242.
  // 2026-10-06 (dựng lại nhánh năm lỗi tiền lên main đã có tốc độ đợt 1): + POST /api/orders/:id/cancel-reason (orders; ADR-0089, phân loại lý do huỷ) = 243; Phần B: + 6 lệnh cọc /api/orders/:id/coc/* + 3 route đọc /api/ledger/coc* (office) = 252; TNV-G3 (ADR-0088 đ2): + POST /api/ledger/receipt-replacements (office) = 253.
  // 2026-10-08 (C14, đánh giá ERP 7/10): + POST /api/orders/:id/legs/:legId/replace (orders; thay chặng một lô) = 254.
  // 2026-10-08 (gói A1 vận chuyển, ADR-0097 Đ2, Đ3): + POST /api/van-chuyen/chuyen/:id/phan-bo/:aid/dieu-chinh, POST …/thu-hoi-xuat-ben (office, trip.progress) = 256 (cộng C14 = 254 + 2).
  // 2026-10-08 (gói A2, ADR-0063 D1): + POST /api/orders/:id/money-edit (office; văn phòng sửa số khách sau xác nhận) = 257 (cộng C14 + A1 = 256 + 1).
  // 2026-10-09 (A4 T7, ADR-0053 D8): + POST /api/van-chuyen/cuoc-cua-toi/:id/tu-choi (staff, trip.refuse) = 258.
  // 2026-10-09 (A4 T8, ADR-0053 D9): + GET /ban/cua-toi, POST /ban, POST /ban/:id/rut (staff, unavailability.self) + GET /ban-tai-xe (office, trip.dispatch) = 262.
  // 2026-10-09 (gói A5, ADR-0111): + GET /api/van-chuyen/cuoc-cua-toi/:id/xe-nhan (staff, trip.transfer).
  // 2026-10-09 (gói A5, ADR-0111): + POST …/cuoc-cua-toi/:id/de-nghi, POST …/de-nghi/:rid/rut, GET …/de-nghi-cua-toi (staff), POST …/chuyen/:id/cuu-ho (office).
  // 2026-10-09 (gói A5 lát 3): + POST …/de-nghi/:rid/nhan, …/khong-nhan (staff), GET …/de-nghi, POST …/de-nghi/:rid/duyet, …/bac (office).
  // 2026-10-09 (gói A5 T14): + GET …/chuyen/:id/xe-nhan (office, trip.progress — văn phòng chọn xe nhận khi gửi thay cứu hộ).
  // 2026-10-12 (nhập nền A4 vào A5): 257 + 5 (A4) + 11 (A5) = 273.
  // 2026-10-12 (ghép main 1c471990 vào gói A+C): 273 (nền A+C) + 15 route của main (QR +3; sổ đại lý đợt 1 +12: pricing +8, khoá sổ +2, phần thương mại của đơn +2) = 288.
  // 2026-10-08 (ADR-0108 đ2): + GET/PUT /api/parties/:id/tai-khoan-nhan-tien (office) = 255.
  // 2026-10-08 (ADR-0108 đ3): + GET /api/orders/:id/qr-thanh-toan (orders) = 256.
  // 2026-10-08 (sổ đại lý đợt 1, module pricing — ADR-0077/0078): + 8 route /api/pricing/* (hoa-hong ×3, thu-tra, cung-ung ×3, nguoi-huong) = 264.
  // 2026-10-08 (sổ đại lý đợt 1, Task 7 — khoá sổ tháng, module billing; ADR-0080 D1): + GET /api/ledger/ky, POST /api/ledger/ky/:period/khoa (office) = HIỆU +2 trên nền 264 (= 266 nếu đứng riêng; điều phối chỉnh số tuyệt đối lúc gộp).
  // 2026-10-08 (sổ đại lý đợt 1, Task 5 — phần thương mại của đơn, module orders; ADR-0077 điều 10–11): + GET /api/orders/:id/thuong-mai (orders), POST /api/orders/:id/thuong-mai/:serviceId (office) = HIỆU +2 (tuyệt đối 268 khi cả Task 3, 5, 7 đã gộp).
  // 2026-10-13 (ADR-0115 đợt 1, điều chỉnh công nợ cần duyệt): + GET /api/ledger/adjustment-requests, + POST …/:requestId/{approve, reject, withdraw} (office) = 292.
  // 2026-10-14 (ADR-0117 lần 1): + GET/POST /api/pricing/loai-doi-tac, POST …/loai-doi-tac/:code/{tat, bat} (office) = 296.
  // 2026-10-15 (ADR-0119 Vé hỗ trợ đợt 1, Việc 3): + GET /api/feedback/teams (staff) = 297.
  // 2026-10-15 (ADR-0119 Việc 4): + năm route quản lý nhóm /api/feedback/admin/teams* (staff, rồi can feedback.team.manage) = 302.
  // 2026-10-15 (ADR-0119 Việc 5b): + GET /api/feedback/queue (staff, rồi quyenPhieu theo nhóm) = 303.
  // 2026-10-15 (ADR-0119 Việc 5c): + POST /api/feedback/:id/claim, PATCH /api/feedback/:id/xu-ly (staff, rồi quyenPhieu) = 305.
  // 2026-10-15 (ADR-0119 Việc 5d): + POST /api/feedback/:id/transfer (staff, rồi quyenPhieu chuyenNhom) = 306.
  // 2026-10-14 (ADR-0117 lần 2, mức TA): + 7 route /api/pricing/muc-ta* (office) = 313.
  // 2026-10-16 (ADR-0074 Phần B Task 4): + POST /api/auth/mfa/verify (public; cổng = cookie chờ, tự gọi maintenanceBlock) = 314.
  // 2026-10-16 (ADR-0074 Phần B Task 5): + GET /api/account/mfa và sáu route ghi /api/account/mfa/* (staff, tự phục vụ) = 321.
  // 2026-10-16 (ADR-0074 Phần B Task 6): + POST /api/staff/:id/mfa-reset (admin) và POST /api/auth/mfa/enroll/{start, confirm} (public; cookie chờ "enroll") = 324.
  // 2026-10-16 (ADR-0074 Phần C Task 2): + POST /api/auth/mfa/email (public; cookie chờ "verify", tự gọi maintenanceBlock) = 325.
  // 2026-10-16 (ADR-0074 Phần C Task 3): + POST /api/account/mfa/email/{start, confirm} (staff, tự phục vụ; vai lớn 409 trong thân) = 327.
  // 2026-10-16 (ADR-0123 lát H-2 Gói 2, Task 4): + POST/GET /api/parties/:id/documents/:did/tep, GET …/tep/:tid (office; thân hỏi party.attachment.view) = 330.
  // 2026-10-17 (ADR-0123 đ6, Task 5): + GET /api/parties/tep-cho-xoa, POST …/tep-cho-xoa/chay-lai (office; party.attachment.view) = 332.
  // 2026-10-17 (ADR-0124, ADR-0126 đ1; lát H-3 Gói 2, Task 3): + POST /api/parties/chinh-sach-rieng-tu (admin; party.privacy.policy), GET /api/parties/cua-toi,
  // POST /api/parties/cua-toi/dong-y (staff; party.self.view / party.self.submit own) = 335.
  // 2026-10-17 (ADR-0124 đ1, đ3; lát H-3 Task 4): + POST /api/parties/cua-toi/phieu, POST /api/parties/cua-toi/phieu/:pid/rut (staff; party.self.submit own) = 337.
  // 2026-10-17 (ADR-0125 đ1; lát H-4 việc 3): + GET /api/parties/xac-minh, GET /api/parties/xac-minh/:pid, POST /api/parties/xac-minh/:pid/xem-so (accounts; party.verify / party.verify.attachment) = 340.
  // 2026-10-17 (ADR-0125 đ4, đ6; lát H-4 việc 4): + POST /api/parties/xac-minh/:pid/chap-nhan, POST …/tu-choi (accounts; party.verify) = 342.
  // 2026-10-17 (ADR-0126 đ2; lát H-5 việc 4): + POST /api/parties/cua-toi/phieu-xoa, POST …/phieu-xoa/:pid/rut (staff; party.erasure.request own) = 344.
  // 2026-10-17 (ADR-0126 đ2, đ3, đ7; lát H-5 việc 5): + GET /api/parties/phieu-xoa, GET …/phieu-xoa/:pid, POST …/:pid/thuc-hien, POST …/:pid/tu-choi, POST /api/parties/phieu-xoa/chay-lai (admin; party.erasure.process) = 349.
  // 2026-10-17 (ADR-0126 đ6, đ8; lát H-5 việc 6): + GET /api/parties/anh-can-xoa, POST …/anh-can-xoa/xoa (admin; party.erasure.process), GET + POST /api/sessions/an-danh-cu (admin; auth.session.policy) = 353.
  // Nhận main (bản 2.11) vào nhánh hồ sơ riêng tư: main thêm 5 route so với tổ tiên (327 → 332: vé hỗ trợ đợt 2a +3 — GET /api/feedback/my-orders, GET /api/feedback/teams/:id/members,
  // GET /api/feedback/:id/messages; ADR-0128 Q1 +2 — GET, POST /api/van-chuyen/moc-ra-lenh, office, ô dispatch.policy.lead); nhánh này thêm 26 (327 → 353) => 327 + 26 + 5 = 358.
  // 2026-10-19 (sổ đại lý đợt 2 Task 5, ADR-0132 điều 2): + POST /api/ledger/counterparty-receipts/:receiptId/confirm (office; ledger.write) = 359.
  // 2026-10-19 (sổ đại lý đợt 2 Task 6, ADR-0079 điều 7 b2): + GET /api/orders/cho-chup-bu, POST /api/orders/:id/chup-bu (office; order.terms.override, không Đối tác) = 361.
  // 2026-10-19 (ADR-0134 Đ6): + GET /api/cai-dat/khung-gio-don (orders), POST /api/cai-dat/khung-gio-don (admin) = 360.
  // Gộp main 7dfd642a vào nhánh sổ đại lý đợt 2 (2026-10-19): nhánh 361 + main thêm 2 (ADR-0134 Đ6) = 363.
  // 2026-10-23 (ADR-0030 điều 1, nút Từ chối): + POST /api/orders/:id/handler-refuse (orders; dispatch.refuse) = 364.
  // 2026-10-23 (ADR-0032, hạn mức Từ chối): + GET /api/dispatch/han-muc-tu-choi, POST …/chinh-sach, POST …/dat-lai (admin), GET /api/orders/:id/han-muc-tu-choi,
  // GET /api/orders/:id/tu-choi-truoc (orders) = 370. ADR-0138 (24/10): +2 POST /api/pricing/ho-so/:id/muc-rieng, /api/pricing/muc-rieng/:id/ket-thuc (office) = 372.
  // 2026-10-25 (Sổ công nợ P1, kế hoạch 2026-10-24): + GET /api/ledger/ben/:partyId (office, ledger.view any) = 373.
  // 2026-10-25 (Hoa hồng + Hỗ trợ PR 1, Task 4): + POST /api/pricing/hoa-hong/:id/doi (office, partner.commission.write) = 374.
  // 2026-10-25 (Hoa hồng + Hỗ trợ PR 1, Task 5): + POST /api/pricing/muc-ta/gan/:id/doi (office, partner.commission.write) = 375.
  // 2026-10-26 (ADR-0136 Task 3.3 lát 1–3): + POST gui-xac-nhan, POST rut-xac-nhan, POST quyet-dinh, GET cho-xac-nhan (orders) = 379.
  // + GET, POST /api/cai-dat/xac-nhan-don (admin; lát 4) = 381. 2026-10-26 (Task 3.4): + POST /api/orders/:id/gui-don (orders) = 382.
  // 2026-10-28 (ADR-0144 Task 5): + GET /api/feedback/:id/tep/:tid, POST …/tep/:tid/go, GET /api/feedback/tep-cho-xoa, POST …/tep-cho-xoa/chay-lai (staff; quyenPhieu / can feedback.triage) = 386.
  // 2026-10-29 (ADR-0148 Đ1, nút Sửa): + GET, POST /api/pricing/hoa-hong/:id/sua, /api/pricing/muc-ta/gan/:id/sua, /api/pricing/muc-rieng/:id/sua (office) = 392.
  // 2026-10-29 (ADR-0149 Đ1): + PUT /api/catalog/:code/transfer-rule (admin) = 393.
  // 2026-10-30 (ADR-0151): + POST /api/pricing/muc-rieng/:id/doi (office) = 394.
  // 2026-10-30 (ADR-0146 Đ5, luật bán): + GET, POST /api/pricing/luat-ban, POST …/luat-ban/:id/ket-thuc (office; sales.block.write, không Đối tác) = 397.
  // 2026-10-30 (ADR-0152 Đ1, Đ3, Đ5): + 8 route /api/catalog/dac-diem* (GET ×2, PUT gắn dịch vụ: office; POST ×2, PATCH ×2, PUT gắn nhóm: admin) = 405.
  // 2026-10-31 (mã định danh 5.26, Task 3): + PATCH /api/pricing/loai-doi-tac/:code (office; partner.commission.write, không Đối tác) = 406.
  // 2026-11-02 (ADR-0116): + 6 route /api/ledger/phan-dinh* (office) + 2 route /api/ledger/phan-dinh-cua-toi* (staff, chỉ hồ sơ của chính người gọi) = 438.
  // 2026-11-05 (ADR-0168 Task 2): + 5 route /api/tra-sau/* (4 office, 1 orders). Tổng sau khi nhập bản chính (9813f1a4): 454 (con số hiện ở hai dòng assert dưới).
  // 2026-11-05 (ADR-0170 Đ1): sáu route /api/ve/don, anh, giao, cap, duong-dan, duong-dan/thu-hoi đổi cổng office → orders (số route không đổi = 438); thân vẫn hỏi ve.cap.send.
  // 2026-11-02 (ADR-0156): + GET /api/ve/lo, POST /api/ve/lo/:id/bo (office; ve.kho.manage), GET, PUT /api/ve/cai-dat (admin; settings.ops) = 424.
  // 2026-11-01 (ADR-0153 cấp bù bằng tay): + POST /api/ve/cap (office; ve.cap.send) = 420.
  // 2026-11-01 (ADR-0153 Task 7): + POST /api/ve/duong-dan, …/:id/thu-hoi (office), GET /ve/:token, GET /api/ve-khach/:token/anh/:slot (public, chỉ đọc) = 420.
  // 2026-11-01 (ADR-0153 Task 6): + GET /api/ve/don/:orderId, GET /api/ve/anh/:allocationId, POST /api/ve/giao (office) = 420.
  // 2026-11-01 (ADR-0153 Task 4c): + 5 route /api/ve/* (office; ve.kho.manage) = 420.
  // 2026-10-31 (mã định danh 5.26, Task 4): + PATCH /api/pricing/muc-ta/:code (office; partner.commission.write, không Đối tác) = 420.
  // 2026-11-02 (ADR-0154 Đ2.1, lượt 2 Task 2.1): + GET (orders), POST (admin) /api/cai-dat/an-thong-tin-khach = 422.
  // 2026-11-02 (ADR-0155 Đ2.5, lượt 2 Task 4.1): + GET /api/pricing/cap-hien-hanh (office; partner.commission.view, không Đối tác) = 423.
  // 2026-11-03 (ADR-0161 Đ3, Task 1): + GET (office; partner.commission.view, không Đối tác), POST (admin; settings.ops) /api/pricing/gioi-han-nhap = 440 (hai route mới của giới hạn nhập mức hoa hồng).
  // 2026-11-04 (màn «Cấp độ đại lý», đặc tả 2026-11-04-man-cap-dai-ly): + GET /api/pricing/cap-dai-ly (office; partner.commission.write, không Đối tác) = 441.
  // 2026-11-05 (ADR-0142, Task 5): + GET /api/orders/chua-co-ban-hang, POST /api/orders/:id/ban-hang/nhan, POST …/ban-hang/tu-choi, PUT /api/orders/:id/ban-hang (orders; dispatch.sales.*), GET /api/dispatch/ban-hang-moi, GET /api/dispatch/ban-hang (orders), GET, POST /api/cai-dat/ban-hang-phu-trach (admin; settings.ops) = 451.
  // 2026-11-05 (ADR-0169 Đ5): + GET /api/catalog/quan-ly-ban, PUT /api/catalog/:code/ngung-ban (office; thân hỏi ô, chặn Đối tác) = 451.
  // 2026-11-05 (ADR-0168, Trả sau): thêm năm route hạn mức trả sau của billing = 456.
  // 2026-11-06 (ADR-0172, ADR-0173): + GET /api/tra-sau/han-muc/:partyId, POST /api/tra-sau/muc-toi-da, GET /api/tra-sau/goi-y, PUT /api/tra-sau/goi-y/:cap (office), GET /api/tra-sau/cua-toi (orders; credit.own.view), POST /api/tra-sau/don/:id/an-han (office, ở orders) = 462.
  // 2026-11-06 (ADR-0178 Đ1 mục 1, Task A2): + GET, POST /api/kenh-thu-doi-tac (office; billing.partner_channel.view / .write) = 464.
  // 2026-11-07 (ADR-0180 Đ1): + POST, DELETE /api/auth/xem-nhu-vai (staff; module accounts; thân hỏi ô settings.ops theo quyền THẬT) = 466.
  // 2026-11-07 (ADR-0184 việc 3): + POST /api/van-chuyen/chuyen/:id/cho-chay-thieu-giay (office; trip.override, thân hỏi thêm trip.override.giay_to_cung) = 467.
  // 2026-11-08 (ADR-0184 việc 5): + GET /api/van-chuyen/cho-chay-thieu/dem (office; thân hỏi trip.override — số cho thẻ Trang chủ) = 468.
  // 2026-11-09 (ADR-0194 đợt 1): + GET (orders), GET …/tat-ca, POST, POST …/khoi-phuc (admin; settings.ops) /api/cai-dat/giao-dien = 480.
  // 2026-11-08 (ADR-0187 Đ3 mức (a)): + GET /api/ledger/tu-ghi, GET /api/ledger/tu-ghi/dem, POST /api/ledger/tu-ghi/:auditId/da-soat (office; billing; ledger.view / ledger.write, không Đối tác) = 469 trên main.
  // 2026-11-14 (ADR-0147 Đ1, Phí đưa đón Task 2): + POST /api/location-zones, PUT /api/location-zones/:code (admin; admin.manage) = 506 (504 + 2).
  // 2026-11-14 (ADR-0147 Đ2, Phí đưa đón Task 7): + GET, POST /api/pricing/phi-don, POST …/bat-dau-ap, POST …/:id/ket-thuc, GET …/thu-tra (admin; admin.manage) = 511.
  // 2026-11-10 (ADR-0193 mục 1, Đợt 5B): + GET (orders), POST (admin) /api/cai-dat/bat-buoc-gio-don = 488 (main 486 + 2).
  // 2026-11-08 (gộp ADR-0187 vào nhánh ADR-0184): 466 + 2 route của ADR-0184 + 3 route của ADR-0187 = 471.
  // 2026-11-08 (nối ADR-0174 vào main): + GET, POST /api/catalog/co-ve (office; thân hỏi catalog.ticket_flag.write, chặn Đối tác) = 473.
  // 2026-11-08 (ADR-0175 Đ1.2, vé Tour Đảo Task 3): + GET, POST /api/catalog/nguon-ve (office; thân hỏi catalog.ticket_flag.write, chặn Đối tác) = 475.
  // 2026-11-09 (ADR-0175 Đ3, Đợt 2): + POST /api/ve/quet, POST /api/ve/quet/:id/bo, GET /api/ve/quet/quyen (staff; thân hỏi ve.quet.tinh / ve.quet.xem) = 478.
  // 2026-11-09 (ADR-0175 §2.7, Task 15): + GET /api/ve/doi-chieu, GET /api/ve/nguoi-quet (office; thân hỏi ve.doi-chieu.view) = 480.
  // 2026-11-09 (vòng sửa 1, I-2): + GET /api/ve/luot-quet (office; thân hỏi ve.doi-chieu.view và cổng Quản trị) = 481.
  // 2026-11-09 (ADR-0187 Đ2.3, gộp bản chính có vé Tour Đảo): + PUT /api/account/thanh-duoi (staff; thân hỏi me.favorites.write rồi ghimDuoc) = 486 (476 của bản chính + 6 của Đợt 2).
  // 2026-11-09 (ADR-0194 đợt 1, gộp bản chính có vé Tour Đảo Đợt 2): + 4 route /api/cai-dat/giao-dien* (GET, GET tat-ca, POST, POST khoi-phuc) = 486.
  // 2026-11-11 (ADR-0196, Đợt 6A): + GET (orders) /api/orders/:id/payments/:receiptId/bien-lai, POST (office) …/bien-lai/go, GET + POST (office) /api/ledger/bien-lai-cho-xoa[/chay-lai] = 492.
  // 2026-11-12 (ADR-0182 phần A, Đ2 mục 2): + GET (orders) /api/orders/:id/cong-no-dai-ly (module receipt) = 493.
  // 2026-11-13 (ADR-0182 phần B): + POST (orders) /api/orders/:id/khoan-nop, GET (orders) …/khoan-nop/:nopId/bien-lai, POST (office) …/bien-lai/go, …/xac-nhan, …/tu-choi,
  //   GET (office) /api/ledger/khoan-nop-cho = 499.
  // 2026-11-13 (ADR-0201 Đ1): + GET, PUT /api/catalog/:code/chi-tiet (admin; thân hỏi admin.manage) = 501.
  // 2026-11-13 (ADR-0201 Đ3): + PUT (admin) / GET (office) /api/catalog/:code/anh = 503.
  // ADR-0202 (nội dung màn bảo trì): +1 PUT (admin) /api/maintenance/content = 504.
  // ADR-0208 Đ2 (đăng ký đối tác, đợt 1 Task 5): +1 POST (public) /api/dang-ky/phieu/tep = 505.
  // ADR-0207 Đ9 (đợt 1 Task 6): + 8 route /api/dang-ky/* (accounts) = 513.
  // ADR-0206 Đ6 (đợt 1 Task 3): + 4 route công khai (GET /api/dang-ky/cau-hinh, POST /api/dang-ky/ma, POST /api/dang-ky/xac-nhan, GET /api/chinh-sach-rieng-tu) = 513 + 4 = 517.
  // ADR-0206 Đ6 (đợt 1 Task 4): + 4 route của chính người đăng ký (GET, PUT /api/dang-ky/phieu, POST …/gui, POST …/rut; public) = 517 + 4 = 521.
  // ADR-0207 Đ4, Đ7, Đ9 (đợt 1 Task 8): + 4 route duyệt (GET …/xem-duyet, POST …/duyet, …/tu-choi-duyet, …/gui-lai-loi-moi; accounts) = 521 + 4 = 525.
  // ADR-0207 Đ7 (đợt 1 Task 9): + 1 route kích hoạt (POST /api/dang-ky/phieu/dat-pin; public) = 526.
  // ADR-0209 (đợt 1 Task 11): + 2 route «Cấp cho đối tác tự đăng ký» (GET, POST /api/pricing/cap-mac-dinh; office) = 528.
  // ADR-0209 Đ4 (đợt 1 Task 12): + 1 GET /api/pricing/cap-mac-dinh/se-ap (office) = 529.
  // ADR-0206 Đ9 (đợt 1 Task 12 vòng sửa 1): + 2 GET, POST /api/dang-ky/chinh-sach (accounts) = 531.
  // Gộp main 16/11: ADR-0147 Đ1+Đ2 (Phí đưa đón): + 2 location-zones, + 5 pricing/phi-don (admin) = 538.
  // Rà soát cuối đợt 1 đăng ký (ADR-0207 Đ5, ADR-0206 Đ13): + 2 POST /api/dang-ky/phieu/:id/{tra-ve-xac-minh, gui-lai-thu} (accounts) = 540.
  // ADR-0213 Đ6 (mốc B1 Task 10): + 5 route màn tổ chức của văn phòng (office) = 545 (ba route của người quản lý / thành viên chưa khai — chờ điều phối).
  // ADR-0213 Đ3.1 (mốc B1 Task 11): + 1 GET /api/to-chuc/cua-toi (staff) = 546.
  // ADR-0213 Đ6 (mốc B1 Task 14): + 2 GET /api/to-chuc/:id, /api/pricing/cap-cua-to-chuc/:id (staff) = 551.
  // ADR-0213 Đ7 (mốc B2 Task 15): + 4 POST /api/to-chuc/:id/loi-moi, …/loi-moi/:mid/huy, GET /api/to-chuc/loi-moi-cua-toi, POST /api/to-chuc/loi-moi/nhan (staff) = 555.
  // ADR-0213 Đ6 (Task 10, chủ duyệt 16/11 «Duyệt cả hai»): + 3 POST /api/to-chuc/:id/{yeu-cau-chuyen, go-thanh-vien, roi} (staff) = 549.
  // ADR-0213 Đ8 (mốc B2 Task 16): + 3 POST /api/orders/:id/{gui-quan-ly, rut-gui-quan-ly, tra-lai} (orders), + 1 PUT /api/to-chuc/:id/che-do (staff) = 559.
  // ADR-0213 Đ8 (mốc B2 Task 18 phần 1a): + 1 GET /api/to-chuc/:id/nhap-thanh-vien (staff, orders/index.ts) = 560.
  // ADR-0214 Task 6: + 1 GET /api/orders/phi-don-ap (orders) = 541.
  // ADR-0217 (số sê-ri vé): + 4 route kho vé (POST /api/ve/huy-ve, GET /api/ve/tim, GET /api/ve/lo/:id/xem-truoc-huy, GET /api/ve/lo/:id/ve-trong-lo; cổng office) = 545; gộp main 17/11 (561 của main) + 4 = 565.
  // Gộp main vào nhánh đăng ký đợt 2 (17/11/2026): 560 của nhánh + 1 route phí đón của main = 561.
  // ADR-0218 Đợt 1 (Task 3): + 3 route mức giảm phí đưa đón theo cấp (GET, POST, POST :id/ket-thuc; cổng office) = 568; Task 4: + 3 route chương trình miễn phí đưa đón (GET, POST, POST :id/ket-thuc; cổng admin) = 571; Task 5: + GET, POST /api/cai-dat/phi-don-bien-nhan (orders, admin) + GET /api/pricing/phi-don/dich-vu-chua-co-phi (admin) = 574.
  // 2026-11-20 (ADR-0220 Đ4): + GET, POST /api/catalog/ngung-ban-ngay, POST /api/catalog/ngung-ban-ngay/:id/ket-thuc (office; thân hỏi catalog.hidden.write, chặn Đối tác) = 568.
  // 2026-11-21 (ADR-0221 Đ1): + GET (orders), POST (admin) /api/cai-dat/noi-don-doi-tac = 570.
  // Gộp main vào nhánh ADR-0218 (22/11/2026): 574 của nhánh + 5 route của main (ngừng bán theo ngày 3, nơi đón đối tác 2) = 579.
  // Gộp main vào nhánh việc 7 (23/11/2026, ADR-0227): + GET (orders), POST (admin) /api/cai-dat/chan-chua-gio-sat-ngay = 581.
  // Gộp main vào nhánh việc 8 (23/11/2026, ADR-0228): + GET (orders), POST (admin) /api/cai-dat/hanh-khach-doi-tac, /api/cai-dat/khong-can-gio-don, /api/cai-dat/mien-du-ten-doi-tac = 587.
  // Gộp main vào nhánh Việc 13 (23/11/2026, ADR-0232 Ảnh bàn giao): 589 (main sau việc 12, ADR-0231) + 8 route /api/anh-ban-giao/* (4 staff, 4 office) = 597.
  // Gộp main vào nhánh Việc 11 (23/11/2026, ADR-0230 Đ1): 597 (main sau Việc 12, 13) + GET, POST /api/tra-sau/dich-vu, POST /api/tra-sau/dich-vu/go (office; billing) = 600.
  // Gộp main vào nhánh việc 1 (23/11/2026, ADR-0223 Đ3.1): + POST /api/account/dung-thu-vai (staff; chỉ bản dùng thử, bản chính 404) = 601.
  // Gộp main vào nhánh Việc 10 lần ba (23/11/2026, ADR-0229 Giá mùa vụ): + 5 route /api/catalog/gia-mua-vu* (office) = 606.
  // ADR-0236 (26/11/2026): + GET (orders), POST (admin) /api/cai-dat/o-dat-coc-doi-tac = 608.
  // ADR-0237 (30/11/2026): + GET (office), GET …/cho-form (orders), POST (office), POST …/go (office) /api/tra-luc-checkin/dich-vu = 612.
  // ADR-0238 (1/12/2026, Task 3): + GET /api/orders/thung-rac, POST /api/orders/:id/xoa, POST /api/orders/:id/khoi-phuc (office) = 615.
  // ADR-0240 (4/12/2026): + GET …/quyen-xoa-theo-vai/xem-truoc, PUT /api/staff/quyen-xoa-theo-vai (admin; accounts) = 617.
  // ADR-0238 Phần 2 (4/12/2026, Task 3): + GET /api/parties/thung-rac, POST /api/parties/:id/xoa, …/khoi-phuc, GET /api/staff/thung-rac, POST /api/staff/:id/xoa, …/khoi-phuc (office) = 623.
  // ADR-0238 Phần 3 (5/12/2026, Task 2): + GET /api/catalog/thung-rac, POST /api/catalog/:code/xoa, …/khoi-phuc (office) = 626.
  // ADR-0238 Phần 3 (5/12/2026, Task 3): + GET /api/pricing/thung-rac, POST /api/pricing/loai-doi-tac/:code/xoa, …/khoi-phuc, POST /api/pricing/muc-ta/:code/xoa, …/khoi-phuc, POST /api/pricing/hoa-hong/:id/xoa, …/khoi-phuc (office) = 633.
  // ADR-0242 Đ2 (7/12/2026): + POST /api/catalog, PUT /api/catalog/:code (admin; tệp phụ catalog/sua-dich-vu-route.ts) = 635.
  // Đặc tả 2026-12-08-xem-tung-ve-cua-don: + GET /api/ve/don/:orderId/tung-ve (office; ve.kho.manage / ve.phat-hanh rồi order.view) = 636.
  // ADR-0243 Đ1 (8/12/2026): + POST /api/orders/tinh-thu (orders; POST chỉ-đọc) = 636.
  // Gộp bản chính vào nhánh bản 1 (8/12/2026): 635 + 1 (xem từng vé) + 1 (tính thử hoa hồng) = 637.
  // ADR-0247 (gói NỀN, 8/12/2026): + 11 route cổng office — GET /api/van-chuyen/thung-rac, POST /api/van-chuyen/xe/:id/{xoa, khoi-phuc}, POST /api/van-chuyen/xe/:id/giay-to/:did/{xoa, khoi-phuc},
  // GET /api/parties/documents/thung-rac, POST /api/parties/:id/documents/:did/{xoa, khoi-phuc}, GET /api/locations/thung-rac, POST /api/locations/:id/{xoa, khoi-phuc} = 648.
  // ADR-0246 Đ3 (bản 2 Task 2; gộp sau ADR-0247 ngày 9/12/2026): + POST /api/orders/:id/khoan-nop-thay (office; thân hỏi dai-ly.nop.ghi-thay + lamThayBenDat) = 649.
  // ADR-0253 Đ1 (phần ba bản 1 Task 1, 9/12/2026): + GET /api/diem-den (staff), GET /api/diem-den/quan, POST /api/diem-den, PUT /api/diem-den/:ma (admin; thân hỏi settings.ops) = 653.
  // ADR-0257 Đ4.2 (Task 6, 10/12/2026): + POST /api/dang-ky/hau-kiem/:id/{dat, bo-sung, ngung} (office), GET /api/dang-ky/hau-kiem/cua-toi (staff) = 657.
  // 2026-12-10 (ADR-0259 Task 4): + POST /api/account/email-dang-nhap/{gui-ma, xac-nhan} (staff, tự phục vụ) = 659.
  // ADR-0262 (10/12/2026): + POST /api/dang-ky/noi-dung-gioi-thieu (accounts; thân hỏi registration.policy.write) = 660.
  // 2026-12-10 (đăng xuất phiên đăng ký, chủ dự án yêu cầu): + POST /api/dang-ky/phien/thoat (public; chỉ xoá cookie) = 660.
  // 2026-12-10 (ADR-0264 Đ2): + GET /api/dang-ky/thung-rac, POST /api/dang-ky/phieu/:id/{xoa, khoi-phuc} (staff; thân hỏi data.trash / data.restore) = 663.
  // 2026-12-10 (ADR-0264 Đ1): + POST /api/dang-ky/phieu/:id/sua-thay (office; registration.verify + party.view) = 664.
  // Gộp bản chính 3.93 (ADR-0262, 660) với 3.94 (Đăng xuất + ADR-0264, +5): 665.
  // ADR-0263 (gộp bản chính 11/12): + POST /api/auth/quen-pin/{gui-ma, dat-pin} (public; module accounts; «Quên mã PIN») = 667.
  // ADR-0266 (11/12): + GET, POST /api/catalog/chinh-sach-gia, POST …/:id/duyet, …/:id/ket-thuc (office; thân hỏi catalog.price_policy.*) = 671.
  // ADR-0267 bản một (12/12): + 10 route cổng office — POST /api/van-chuyen/chuyen/:id/{xoa, khoi-phuc}, POST /api/diem-den/:ma/{xoa, khoi-phuc}, POST /api/location-zones/:code/{xoa, khoi-phuc},
  // POST /api/catalog/groups/:code/{xoa, khoi-phuc}, POST /api/catalog/dac-diem/:code/{xoa, khoi-phuc} = 681.
  // ADR-0270 (14/12): + POST /api/staff/tai-khoan-goc, POST /api/staff/:id/quan-tri-he-thong (admin; accounts) = 683.
  // ADR-0273 (17/12): + GET, POST /api/tra-sau/chinh-sach-duyet (office; billing; thân hỏi credit.approval_policy.*), POST /api/tra-sau/don/:id/duyet (office; orders; thân hỏi credit.order.approve) = 686.
  // ADR-0283 Đ1 (25/12): + GET, POST /api/moc-so-luong-a (admin; billing; thân hỏi settings.ops) = 688.
  // ADR-0284 Đ4 (25/12): + PUT /api/orders/:id/tien-khach, POST /api/orders/tinh-thu-ho (orders; orders) = 690.
  // ADR-0284 Đ6, Đ7 (25/12, lát L4a): + GET /api/orders/:id/tien-khach, POST /api/orders/can-thu (orders; receipt; chỉ đọc) = 692.
  // ADR-0288 (26/12): + POST /api/orders/xoa-han, POST /api/orders/xoa-han/xem-truoc (office; order.purge) = 694.
  // Thẻ «Đối tác nợ» (bản 3.123, đặc tả 2026-12-24-man-tong-no-doi-tac): + GET /api/ledger/doi-tac-no (office; billing; thân hỏi ledger.view rồi chặn tài khoản giữ quyền Đối tác) = 695.
  // ADR-0291 (26/12): + POST /api/xoa-han, POST /api/xoa-han/xem-truoc (office; data.purge) = 697.
  // Mục «Công nợ với Tour Đảo» (bản 3.126, đặc tả 2026-12-24-doi-tac-xem-tong-phai-tra): + GET /api/cong-no/cua-toi (orders; billing; thân chỉ nhận đối tác thuần, hỏi credit.own.view own) = 698.
  assert.equal(actual.length, 698, "số route thực tế lệch 698 — có route mới chưa vào SNAPSHOT hoặc route bị xoá còn sót trong SNAPSHOT");
  assert.equal(SNAPSHOT.length, 698,"SNAPSHOT phải có đúng 698 dòng (khớp `grep -c 'route(' src/modules/*/index.ts` cộng lại)");
});
