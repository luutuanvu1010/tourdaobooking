// BẢN ĐỒ QUYỀN → THAO TÁC (ADR-0007) — MỘT NƠI DUY NHẤT trong mã (P6). Logic thuần: server (kiểm quyền) và web/ (ẩn/hiện) cùng import.
// Mặc định từ chối (Điều 8.5): thao tác lạ hoặc ô không khai = không được. Quyền app KHÔNG phải vai trò hồ sơ (ADR-0005): vai trò
// hồ sơ (HDV, tài xế…) không bao giờ là điều kiện ở đây (R-N1-12).

export const PERMISSION_CODES = ["SALES", "ACCOUNTING", "ADMIN", "FIELD", "PARTNER", "SUPER_ADMIN", "INTERN", "DRIVER", "DRIVER_PARTNER", "HR", "SALES_MANAGER", "DATA_TRASH"] as const;
export type PermissionCode = (typeof PERMISSION_CODES)[number];

export const PERMISSION_LABEL: Record<PermissionCode, string> = {
  SALES: "Bán hàng",
  ACCOUNTING: "Kế toán",
  ADMIN: "Quản trị",
  FIELD: "Hướng dẫn viên",
  PARTNER: "Đối tác",
  SUPER_ADMIN: "Quản trị hệ thống", // ADR-0018 điều 4: bỏ chữ Anh "Super Admin" lộ ra người dùng
  INTERN: "Thực tập", // ADR-0018 điều 4
  DRIVER: "Tài xế", // ADR-0040 D3: tài xế công ty là nhân viên có tài khoản (vai "Tài xế công ty", mã vai DRIVER_INTERNAL)
  DRIVER_PARTNER: "Tài xế đối tác", // ADR-0048 D2: tài xế của nhà xe đối tác (vai "Tài xế đối tác", mã vai DRIVER_EXTERNAL) — khác quyền DRIVER
  SALES_MANAGER: "Quản lý bán hàng", // ADR-0169 Đ1: vai cùng tên, kèm SALES; thêm công tắc kiểm vé và Ngừng bán. Đặt cuối PERMISSION_CODES, nhãn đứng đây để cạnh HR
  HR: "Nhân sự", // ADR-0071 điều 1a: vai "Hành chính nhân sự" (mã vai HR_STAFF) — tạo / xem / sửa tài khoản; không đơn, tiền, Danh bạ, danh mục
  DATA_TRASH: "Quyền xoá", // ADR-0238 Đ2: Toàn quyền cấp riêng từng người (chỉ người giữ Quản trị, Kế toán, Quản lý bán hàng hoặc Nhân sự — ADR-0264 Đ3) — không phải vai
};

/**
 * ADR-0238 Đ2: các mã quyền đồng thời là VAI (nhóm quyền đặt theo vai trò): mọi mã trừ «Quyền xoá» (`DATA_TRASH` — mã cấp riêng từng người, luôn đi kèm một mã vai).
 * Dùng ở nơi coi mỗi mã quyền là một nhóm người (gửi thông báo theo nhóm, chọn vai xem hướng dẫn, hiển thị trường theo nhóm quyền, «Xem như vai trò khác»…).
 * Nơi cần MỌI mã (ô tick quyền, kiểm dữ liệu, bản đồ quyền) vẫn dùng `PERMISSION_CODES`.
 */
export const MA_VAI: readonly PermissionCode[] = PERMISSION_CODES.filter((p) => p !== "DATA_TRASH");

export const isPermissionCode = (v: unknown): v is PermissionCode => typeof v === "string" && (PERMISSION_CODES as readonly string[]).includes(v);

/**
 * QUYỀN BÊN NGOÀI — MỘT hằng cho hai luật (ADR-0048 B2.1, thay `EXTERNAL_ALLOWED` cũ của roles.ts):
 * (1) LC-1 (ADR-0018 điều 5 sửa bởi ADR-0048): tài khoản mang vai bên ngoài chỉ giữ các quyền này — `effectivePermissions`, `roleAssignmentProblem`
 *     (roles.ts), ô tick ở web/role-picker.ts; trigger LC-1 của migration *_tai_xe_doi_tac giữ CÙNG tập (src/migrations-tai-xe-doi-tac.test.ts đối chiếu
 *     theo hành vi — thêm mã ở đây thì phải tạo lại trigger bằng migration mới);
 * (2) nghĩa "Toàn công ty" (ADR-0034 điều 6 sửa bởi ADR-0048): `laNoiBo` = có ít nhất một quyền KHÔNG thuộc tập này (thong-bao.ts).
 */
export const EXTERNAL_PERMISSIONS = ["PARTNER", "DRIVER_PARTNER"] as const satisfies readonly PermissionCode[];
/** Mã quyền này có thuộc EXTERNAL_PERMISSIONS không (đọc hằng trên — không phải tập thứ hai). */
export const isExternalPermission = (p: PermissionCode): boolean => (EXTERNAL_PERMISSIONS as readonly PermissionCode[]).includes(p);

/**
 * Phạm vi của một ô: `none` không được; `own` chỉ đơn của mình (`orders.staff_id`); `assigned` chỉ việc đang được giao (N2);
 * `ownOrAssigned` một trong hai; `any` tất cả.
 */
export type Scope = "none" | "own" | "assigned" | "ownOrAssigned" | "any";

/**
 * Thứ tự cột của mỗi hàng ở MATRIX. `INTERN` thêm CUỐI (ADR-0018), `DRIVER` thêm CUỐI (ADR-0040 D3), `DRIVER_PARTNER` thêm CUỐI (ADR-0048 D2, cột thứ 9),
 * `HR` thêm CUỐI (ADR-0071, cột thứ 10) để thứ tự các mảng quyền cũ không đổi.
 */
type Row = Record<PermissionCode, Scope>;
const row = (
  SALES: Scope, ACCOUNTING: Scope, ADMIN: Scope, FIELD: Scope, PARTNER: Scope, SUPER_ADMIN: Scope, INTERN: Scope, DRIVER: Scope, DRIVER_PARTNER: Scope, HR: Scope, SALES_MANAGER: Scope = "none", // ADR-0169 Đ1: cột thứ 11, mặc định `none` (từ chối) để các hàng cũ và nhánh đang làm dở không phải đổi
  DATA_TRASH: Scope = "none", // ADR-0238 Đ2: cột thứ 12 «Quyền xoá» — mọi hàng cũ nhận `none` (kể cả hàng tuPhucVu())
): Row => ({
  SALES, ACCOUNTING, ADMIN, FIELD, PARTNER, SUPER_ADMIN, INTERN, DRIVER, DRIVER_PARTNER, HR, SALES_MANAGER, DATA_TRASH,
});
/** Hàng "chỉ Toàn quyền": SUPER_ADMIN `any`, mọi cột khác `none`. Một hàm dùng chung (mỗi lần gọi một đối tượng MỚI) để gói giao diện gọn — giá trị y như viết
 * tay `row("none", "none", "none", "none", "none", "any", "none", "none", "none", "none")`; bài ghim từng ô ở permissions.test.ts canh. */
const chiToanQuyen = (): Row => row("none", "none", "none", "none", "none", "any", "none", "none", "none", "none");
/** Hàng "tự phục vụ": mọi cột `own` (chính mình — route truyền `{ ownerId: staff.id }` và lấy hồ sơ từ `staff.partyId`), SUPER_ADMIN `any` (ADR-0014 điều 2 — Toàn quyền
 * any ở MỌI ô; route vẫn chỉ phục vụ hồ sơ của phiên). Một hàm dùng chung để gói giao diện gọn (trần gói Đơn hàng — src/goi-trang-nhe.test.ts, không nới). */
const tuPhucVu = (): Row => row("own", "own", "own", "own", "own", "any", "own", "own", "own", "own", "own");
/** Hàng "Quản trị + Toàn quyền": ADMIN, SUPER_ADMIN `any`, mọi cột khác `none`. Hàm dùng chung để gói giao diện gọn (trần gói Đơn hàng — src/goi-trang-nhe.test.ts,
 * KHÔNG nới; kế hoạch H-4 R11). Giá trị y như viết tay; bài ghim từng ô ở permissions.test.ts canh. */
const quanTri = (): Row => row("none", "none", "any", "none", "none", "any", "none", "none", "none", "none");
/** Hàng "Quản trị + Toàn quyền + Nhân sự" (ba cột của cổng accounts): như trên, thêm HR `any`. */
const quanTriNhanSu = (): Row => row("none", "none", "any", "none", "none", "any", "none", "none", "none", "any");
/** Hàng "Bán hàng + Quản trị + Toàn quyền": SALES, ADMIN, SUPER_ADMIN `any`, mọi cột khác `none`. Hàm dùng chung để gói giao diện gọn (trần gói Đơn hàng — src/goi-trang-nhe.test.ts,
 * KHÔNG nới; thêm ô `sales.block.write` 30/10). Giá trị y như viết tay `row("any", "none", "any", "none", "none", "any", "none", "none", "none", "none")`; bài ghim từng ô ở permissions.test.ts canh. */
/** ADR-0169 Đ1: Quản lý bán hàng + Quản trị + Toàn quyền. */
const quanLyBanHang = (): Row => row("none", "none", "any", "none", "none", "any", "none", "none", "none", "none", "any");
/** Quản lý bán hàng + Quản trị + Toàn quyền + Kế toán (`ve.phat-hanh`, `ve.doi-chieu.view`). Giá trị y như viết tay từng ô; bài ghim canh. */
const keToanQuanLy = (): Row => ({ ...quanLyBanHang(), ACCOUNTING: "any" });
/** ADR-0175 §2.9: hàng quét vé — mọi vai nội bộ có ô quét trừ Nhân sự, Thực tập; chỉ ô DRIVER (Tài xế công ty) đổi giữa «tính đã dùng» (none) và «chỉ xem» (any). Giá trị y như viết tay từng ô (bài ghim canh). */
const quetVe = (taiXe: Scope): Row => row("any", "any", "any", "any", "none", "any", "none", taiXe, "none", "none", "any");
/** ADR-0219 Đ2: người xác minh phiếu đăng ký — Quản lý bán hàng + Toàn quyền (KHÔNG Quản trị, khác quanLyBanHang()). Hàm dùng chung cho gói giao diện gọn; bài ghim từng ô canh. */
const xacMinhDangKy = (): Row => ({ ...chiToanQuyen(), SALES_MANAGER: "any" });
const banHangQuanTri = (): Row => row("any", "none", "any", "none", "none", "any", "none", "none", "none", "none");

/**
 * Bản đồ ADR-0007 điều 1 (ADMIN làm được mọi thao tác) đã đổi theo ADR-0009, ADR-0014 (thêm PARTNER/SUPER_ADMIN, bốn thao tác mới), cộng 3 thao tác
 * Góp ý (`feedback.*` — mở rộng của module Góp ý, không thuộc bảng ADR-0007 gốc); ô `feedback.team.manage` (ADR-0119: tạo/ngưng nhóm hỗ trợ,
 * gán/gỡ thành viên) chỉ Toàn quyền — tư cách thành viên nhóm là DỮ LIỆU của module feedback, không phải ô của bản đồ này.
 * "Của mình" = người lập đơn (với `feedback.view` là người GỬI yêu cầu); "được giao" = người phụ trách đang mở của đơn
 * (do `dispatch` cung cấp hàm `isOrderHandler`, gốc lắp ráp `src/index.ts` tiêm vào `ctx.isAssigned` — ADR-0007 điều 4(b); route nào cần thì gọi và truyền kết quả vào
 * `can(who, op, { ownerId, assigned })`). Route KHÔNG truyền `assigned` thì ô `ownOrAssigned` chạy như `own`.
 * Route dùng ô nào: tra `"<thao tác>"` trong src/modules (danh sách chép tay ở đây từng lệch mã — bỏ). Mọi thao tác đều có route dùng, TRỪ bốn ô giữ chỗ
 * (đếm lại 2026-10-01, rà soát vai↔quyền mục 3D): task.progress (N2), invoice.request, invoice.issue (N3), dispatch.guides.view (ADR-0014 Phase C) — có
 * mặt để test khoá bản đồ, thi công ở phiên sau.
 * `SUPER_ADMIN` = `any` ở MỌI thao tác, không ngoại lệ (ADR-0014 điều 2) — kể cả bốn ô giữ chỗ trên. `order.cancel`/`order.money.edit` (FIELD) đã có route thật (`POST /api/orders/:id/handler-cancel`,
 * `POST /api/orders/:id/handler-money-edit`, module dispatch — ADR-0014 điều 11/6, Phase B; `order.money.edit` ghi qua "dòng điều chỉnh" chỉ-thêm
 * ở bảng `order_money_adjustment`, không sửa đè `order_service`/`order_item`/cột tiền của `orders`).
 * ADR-0018 giai đoạn 1: cột INTERN TẠM HẸP (lập đơn; xem/sửa đơn của mình); giai đoạn 2 đổi sang giá trị đích của đặc tả §5.
 * ADR-0030 lượt 1 (S23-1, S23-3, S23-5, S20-6, S20-12 — thay ADR-0017 điều 1, không thi công ADR-0017 nguyên dạng): cột FIELD xem đơn/tiền/liên hệ/lịch sử
 * của đơn ĐANG PHỤ TRÁCH (`assigned`), tự nhận đơn chờ nhận (`dispatch.claim` any — chốt Nhận + chặn tài khoản lai ở route), xem hàng chờ (`order.pool.view`).
 * ADR-0040 D3 (Ruling R2 của điều phối 2026-09-28): cột DRIVER (Tài xế công ty) — lượt 1a MỌI ô nghiệp vụ = none (không thấy đơn, tiền, khách, danh mục giá,
 * hồ sơ người khác); ngoại lệ có tên: gửi/xem góp ý của mình (như mọi tài khoản) và xem giấy tờ của chính mình. Có bài ghim cả hàng (permissions.test.ts).
 * ADR-0048 D2 (accepted 2026-09-28): cột DRIVER_PARTNER (Tài xế đối tác — người của nhà xe đối tác) — MỌI ô nghiệp vụ = none, kể cả MỌI ô tiền; ngoại lệ có
 * tên: gửi/xem góp ý của mình và xem giấy tờ của chính mình (số che). Không vào cổng nào ngoài "staff". Có bài ghim cả hàng (permissions.test.ts).
 * ADR-0053 D7.1 (accepted; kế hoạch A4 T6 — NỚI có tên, Điều 9.4): tài xế đối tác xem + bấm tiến độ + Từ chối chuyến MÌNH ĐANG LÁI (`trip.view`, `trip.progress`,
 * `trip.refuse` = assigned — route tài xế `…/cuoc-cua-toi/*`, cổng staff); khung xem khách có vế hạn Từ chối (D7.2). Vẫn none ở mọi ô tiền, đơn, hồ sơ.
 * ADR-0071 (accepted 2026-10-01): cột HR (Nhân sự — vai "Hành chính nhân sự") — CHỈ ba ô tài khoản (account.create/view/edit) + các ô của mọi tài khoản nội bộ
 * (gửi/xem góp ý của mình, hỏi trợ lý, giấy tờ của chính mình). Vào cổng "staff" và cổng "accounts". Có bài ghim cả hàng (permissions.test.ts).
 */
const KE_TOAN_QUAN_TRI = row("none", "any", "any", "none", "none", "any", "none", "none", "none", "none");
/** Kế toán, Quản trị, Toàn quyền + Quản lý bán hàng — hằng chung cho các ô cùng giá trị (ADR-0237 Đ2 xem dấu; ADR-0273 xem chính sách duyệt, nền của ô duyệt). */
const KE_TOAN_QUAN_TRI_QLBH: Row = { ...KE_TOAN_QUAN_TRI, SALES_MANAGER: "any" };
export const MATRIX = {
  "order.view": row("any", "any", "any", "assigned", "own", "any", "own", "none", "none", "none"), // xem đơn — FIELD: chỉ đơn đang phụ trách (ADR-0030 S23-1); chi tiết đơn khác → 404 (seesOnlyAssignedOrders)
  "money.view": row("any", "any", "any", "assigned", "own", "any", "own", "none", "none", "none"), // xem tiền, bảng giá danh mục — FIELD assigned (ADR-0030 S23-5): tiền đơn mình phụ trách, KHÔNG bảng giá (for-order chặn ở order.create)
  "order.history.view": row("ownOrAssigned", "any", "any", "assigned", "own", "any", "own", "none", "none", "none"), // mở khối "Lịch sử" của đơn — lớp RÚT GỌN không tên (ADR-0131); ADR-0009: cả người phụ trách; ADR-0030 S23-3: FIELD đơn đang phụ trách
  "contact.view": row("any", "any", "any", "assigned", "ownOrAssigned", "any", "own", "none", "none", "none"), // tên/SĐT khách, điểm đón, giờ — PARTNER: own (đơn tự lập) + assigned (đơn được duyệt "xin nhận", ADR-0014 điều 10). NGOẠI LỆ CÓ TÊN (ADR-0030 S23-2): nơi đón/giờ đón ở PHẦN HẸP của hàng chờ (order.pool.view) không đòi ô này — nơi đón đã che dãy số. Nay gồm HỌ TÊN + NĂM SINH của từng hành khách (ADR-0047 A2 — GET /api/orders/:id/passengers)
  "order.create": row("any", "none", "any", "none", "any", "any", "any", "none", "none", "none"), // lập đơn (đơn mới luôn là của người lập)
  "order.modify": row("ownOrAssigned", "none", "any", "none", "own", "any", "own", "none", "none", "none"), // sửa, huỷ đơn; xác nhận thẳng (ADR-0009: cả người phụ trách; ADR-0014: PARTNER của mình — nhưng ĐỐI TÁC xác nhận bằng «Gửi đơn», ô order.submit, ADR-0136 Đ13)
  "order.trip.edit": row("ownOrAssigned", "none", "any", "none", "none", "any", "none", "none", "none", "none"), // thông tin vận hành sau xác nhận
  // ADR-0049 D3: ĐẶT GẤP chặng dưới mốc tối thiểu (route POST /api/orders/:id/legs/:legId/short-notice + nhánh `datGap` của lệnh sửa / thêm / thay chặng và
  // `PUT …/trip`). ADR-0107 ý (i) (accepted 2026-10-08 — NỚI có tên, Điều 9.4): Bán hàng, Quản trị, Toàn quyền. Không phạm vi đơn: đặt gấp cho mọi đơn; bốn
  // lệnh sửa vẫn hỏi `order.trip.edit` theo phạm vi trước. Ý (ii): dấu chỉ ghi lên chặng ĐANG dưới mốc — canh ở `xetDatGapSua` (orders/index.ts), không ở ô này.
  "order.leg.short_notice": banHangQuanTri(),
  // Chủ trả lời H4 / N-14 (29/9 tối, "Trả lời lần 12"): XEM ĐỦ dấu đặt gấp trên chi tiết đơn (mã + nhãn lý do, tên người duyệt, lúc duyệt, ghi chú đã che
  // số) — văn phòng (Bán hàng, Kế toán, Quản trị, Toàn quyền). Mã khác xem được đơn (Đối tác, HDV, Thực tập) chỉ nhận cờ "Điều chỉnh khẩn cấp (văn phòng)"
  // (`legs[].datGap = { daDuyet: true }`). Không phạm vi đơn: phạm vi đã do order.view quyết. Hỏi ở `loadOrderView` qua `xemDuDatGap` (orders/index.ts).
  "order.leg.short_notice.view": row("any", "any", "any", "none", "none", "any", "none", "none", "none", "none"),
  // ADR-0136 Đ4 (chủ duyệt 25/10/2026): QUYẾT ĐỊNH đơn đang chờ xác nhận (Còn vé / Hết vé / Huỷ) và đọc đơn chờ ở phần hẹp (route `quyet-dinh`, danh sách chờ).
  // ADR-0142 (chủ duyệt 27/10): CHỈ Bán hàng, Quản trị, Toàn quyền — Kế toán và HDV (FIELD) không còn quyết định đơn chờ xác nhận; KHÔNG Đối tác, Thực tập, tài xế, Nhân sự. Không phạm vi đơn. `can()` lấy HỢP các ô của mọi quyền
  // tài khoản giữ — tài khoản lai (Bán hàng + Đối tác) có ô này; cổng «không tự quyết đơn của mình» đặt ở route bằng `duocQuyetDinh` (src/shared/xac-nhan-don.ts).
  "order.confirm.review": row("any", "none", "any", "none", "none", "any", "none", "none", "none", "none"),
  // ADR-0136 Đ13.6 (đúng hàng đích ADR-0018 đ6): nút «Gửi đơn» của ĐỐI TÁC (own = đơn của mình). Toàn quyền any (bài «Toàn quyền = any ở mọi thao tác»); mọi mã khác none —
  // văn phòng không «gửi» mà xác nhận thẳng. KHÔNG tách ô `order.confirm`: `order.modify` giữ nguyên giá trị.
  "order.submit": row("none", "none", "none", "none", "own", "any", "none", "none", "none", "none"),
  "order.passenger.write": row("ownOrAssigned", "none", "any", "none", "own", "any", "own", "none", "none", "none"), // ADR-0047 A2: nhập, sửa (dòng mới), huỷ dòng trong danh sách hành khách — bằng order.modify; tài xế không đi qua ô này
  // ADR-0061 điều 2 (accepted 2026-09-30): thêm / sửa tên-giá DỊCH VỤ NHẬP TAY khi công tắc nhập tay đang BẬT. Không phạm vi đơn (đơn nào lập/sửa được vẫn do
  // order.create / order.modify quyết). Hỏi ở MỘT hàm `duocNhapTay` (orders/price-guards.ts): Đối tác TRƯỚC (holdsPartner — tài khoản lai cũng bị chặn), rồi
  // công tắc, rồi ô này. ACCOUNTING any nhưng CHƯA CÓ TÁC DỤNG: Kế toán không lập / sửa đơn (order.create, order.modify = none) — chủ Q-1 "Giữ quyền sẵn,
  // chờ việc C2" (route sửa đơn sau xác nhận tương lai phải gọi duocNhapTay).
  "order.service.manual": row("any", "any", "any", "none", "none", "any", "none", "none", "none", "none"),
  "task.progress": row("none", "none", "any", "assigned", "assigned", "any", "none", "none", "none", "none"), // cập nhật trạng thái việc được giao — PARTNER chỉ có tác dụng khi đang phụ trách (ADR-0014 điều 10)
  "order.money.edit": row("own", "any", "any", "assigned", "none", "any", "none", "none", "none", "none"), // số khách, dịch vụ, tiền sau xác nhận — ADR-0014 điều 6, route: POST /api/orders/:id/handler-money-edit (module dispatch, FIELD)
  "order.cancel": row("none", "none", "none", "assigned", "none", "any", "none", "none", "none", "none"), // huỷ đơn đang phụ trách, lý do bắt buộc — ADR-0014 điều 11, route: POST /api/orders/:id/handler-cancel (module dispatch)
  // ADR-0089 đ8 (lời chủ 5 Đ-2): chọn lý do nhóm "Công ty huỷ" khi huỷ (route POST /api/orders/:id/status) và PHÂN LOẠI lý do "chưa kết luận" (route
  // POST /api/orders/:id/cancel-reason) — chỉ Quản trị, Toàn quyền, vì nhóm này kéo theo hoàn toàn bộ và miễn hạn 60 ngày. Không phạm vi đơn.
  "order.cancel.classify": quanTri(),
  "dispatch.assign": row("ownOrAssigned", "none", "any", "none", "none", "any", "none", "none", "none", "none"), // đặt/đổi người phụ trách và nhiệm vụ (ADR-0009: cả người phụ trách hiện tại)
  "dispatch.claim": row("any", "none", "any", "any", "none", "any", "none", "none", "none", "none"), // nhận phụ trách đơn CHƯA có người (ADR-0009; điều kiện "chưa có người" do dịch vụ của dispatch kiểm, không phải ô này) — FIELD any (ADR-0030 S20-6/S20-12); chốt Nhận (đã huỷ/qua ngày đi) + chặn tài khoản có quyền Đối tác ở route PUT /api/orders/:id/handler
  // ADR-0142 (chủ duyệt 27/10): BÁN HÀNG PHỤ TRÁCH đơn — ô riêng, KHÔNG phải người phụ trách (HANDLE). Nhận: Bán hàng, Quản trị, Toàn quyền (ưu tiên lời mời, đơn chưa có người, tài khoản lai
  // bị chặn do dispatch kiểm, không phải ô này). Đặt / đổi / gỡ: Quản trị + Toàn quyền. Xem danh sách Bán hàng để mời: cùng hàng order.create. Không ô nào chạm tiền.
  "dispatch.sales.claim": banHangQuanTri(),
  "dispatch.sales.assign": quanTri(),
  "dispatch.sales.invitees": row("any", "none", "any", "none", "any", "any", "any", "none", "none", "none"),
  // ADR-0030 điều 1 (nút «Từ chối»): người ĐANG phụ trách tự trả đơn — ô `assigned` cho Bán hàng / Quản trị / Hướng dẫn viên, `any` cho Toàn quyền, NHƯNG route
  // POST /api/orders/:id/handler-refuse còn chốt "người gọi đúng là người đang phụ trách" áp CẢ Toàn quyền (không ai trả đơn hộ người khác; văn phòng đổi
  // người bằng PUT …/handler). Ô chỉ là sàng sớm + câu hỏi ẩn/hiện nút ở giao diện.
  "dispatch.refuse": row("assigned", "none", "assigned", "assigned", "none", "any", "none", "none", "none", "none"),
  "dispatch.guides.view": row("none", "none", "none", "none", "any", "any", "none", "none", "none", "none"), // danh sách hẹp hướng dẫn viên nội bộ — thao tác MỚI (ADR-0014 điều 9, chưa có route)
  // Sổ tiền lượt 1 (ADR-0026 điều 10, bảng 9 cột bản làm mới §2 — accepted 2026-09-29): ghi KHOẢN THU trước "Đã giao" (route POST /api/orders/:id/payments,
  // module billing). FIELD assigned (HDV đang phụ trách ghi tiền mình thu trước chuyến), PARTNER own, INTERN own — thay ô cọc trên form đơn của mình.
  // Người thu ∈ {chính mình, Công ty} trừ Kế toán/Toàn quyền (kiểm ở route, không phải ô này).
  "payment.receive": row("own", "any", "any", "assigned", "own", "any", "own", "none", "none", "none"),
  // ADR-0196 Đ5 (accepted 2026-11-11): XEM ảnh biên lai chuyển khoản (route GET /api/orders/:id/payments/:receiptId/bien-lai) — Kế toán any, Toàn quyền any, Đối tác own
  // (`ownerId` = NGƯỜI LẬP đơn, như payment.receive; Đối tác chỉ ghi khoản thu trên đơn mình). Mọi cột khác none — kể cả Quản trị, Bán hàng, Hướng dẫn viên.
  // Viết gọn bằng hàng «chỉ Toàn quyền» + hai ô (gói trang Đơn hàng có trần — src/goi-trang-nhe.test.ts); giá trị từng ô ghim ở permissions.test.ts.
  "payment.proof.view": { ...chiToanQuyen(), ACCOUNTING: "any", PARTNER: "own" },
  // ADR-0196 Đ7, Đ2: GỠ ảnh biên lai gửi nhầm và xem / chạy lại hàng chờ dọn kho ảnh — chỉ Toàn quyền. Ô riêng (giả định của người thi công 6A, ghi ở nhật ký
  // thi công 2026-11-11-dot-6a): ADR chỉ nói «chỉ Toàn quyền», không có ô sẵn mang đúng nghĩa đó; ô này không nới ai.
  "payment.proof.purge": chiToanQuyen(),
  // ADR-0232 Đ4 — «Ảnh bàn giao» (module anh-ban-giao, route /api/anh-ban-giao/*, NGOÀI cổng đơn). Bốn ô KHÔNG theo luật «⊆ order.view» (cột tài xế): FIELD assigned = người
  // phụ trách đơn (ctx.isAssigned); DRIVER assigned = đang lái chuyến chở lượt đón của đơn (ctx.taiXeLaiChang, tính ở van-chuyen). view own = ảnh do chính mình tải.
  // Cột SALES_MANAGER để mặc định none: Quản lý bán hàng luôn kèm SALES (ADR-0169 Đ1) nên đã có quyền qua cột SALES — cột này chỉ chứa phần THÊM (bài quan-ly-ban-hang.test.ts).
  "order.photo.upload": row("any", "none", "any", "assigned", "none", "any", "none", "assigned", "none", "none"),
  "order.photo.view": row("any", "any", "any", "own", "none", "any", "none", "own", "none", "none"),
  "order.photo.hide": chiToanQuyen(),
  "order.photo.purge": chiToanQuyen(),
  // ADR-0182 Đ3 (phần B, accepted 2026-11-13): khoản nộp của đại lý. Ghi + tải biên lai — Đối tác own (route còn đòi tài khoản Đối tác, hồ sơ phiên = bên đặt, ADR Đ2 mục 11);
  // xác nhận / từ chối — Kế toán, Toàn quyền (khuôn ADR-0090; Quản trị KHÔNG); xem khoản và biên lai — Kế toán, Quản trị, Toàn quyền, Đối tác own. Viết gọn (trần gói Đơn hàng).
  "dai-ly.nop.ghi": { ...chiToanQuyen(), PARTNER: "own" }, // Toàn quyền `any` theo luật ADR-0014 điều 2 (không ngoại lệ); route vẫn chỉ cho tài khoản Đối tác bên đặt (`coPhieuNopTien`)
  "dai-ly.nop.xac-nhan": { ...chiToanQuyen(), ACCOUNTING: "any" },
  "dai-ly.nop.xem": { ...quanTri(), ACCOUNTING: "any", PARTNER: "own" },
  // ADR-0246 Đ2: ghi thay «đối tác đã chuyển tiền» — Bán hàng đơn mình lập / đang phụ trách, Kế toán, Toàn quyền; route còn đòi `lamThayBenDat` (không giữ quyền Đối tác, đơn không do Đối tác bên đặt tự lập).
  "dai-ly.nop.ghi-thay": { ...chiToanQuyen(), SALES: "ownOrAssigned", ACCOUNTING: "any" },
  // Ghi HOÀN KHÁCH (route POST /api/ledger/refunds, module billing) — ADR-0026 điều 10: ADMIN any → none (H4 "Kế toán ghi", thận trọng).
  "payment.refund": row("none", "any", "none", "none", "none", "any", "none", "none", "none", "none"),
  // ADR-0089 đ4a, đ6, X-1, X-4 (cọc đơn huỷ — migration 0079): DUYỆT hoàn cọc / huỷ duyệt khoản hoàn / XÁC NHẬN hoặc từ chối dòng "đã hoàn
  // ngoài hệ thống" — Quản trị (lời chủ 3 câu 3), Toàn quyền. Người duyệt không tự chi (đ4c — kiểm theo người ở máy chủ + trigger, không ở ô này).
  // Route: POST /api/orders/:id/coc/duyet, …/coc/duyet/:duyetId/huy, …/coc/hoan-ngoai/:ghiId/xac-nhan.
  "deposit.refund.approve": quanTri(),
  // ADR-0120 Điều 2 (thay X-1 của ADR-0089): DUYỆT CHUYỂN tiền của đơn huỷ sang đơn mới (và huỷ duyệt khoản chuyển) — Kế toán, Quản trị, Toàn quyền, vì chuyển
  // không làm tiền ra khỏi công ty. Ô `deposit.refund.approve` ở trên chỉ còn duyệt HOÀN cho khách. Route POST /api/orders/:id/coc/duyet với loai "chuyen".
  "deposit.transfer.approve": row("none", "any", "any", "none", "none", "any", "none", "none", "none", "none"),
  // ADR-0089 đ16, X-4: GHI "đã hoàn ngoài hệ thống" cho đơn huỷ cũ — chỉ Toàn quyền (Quản trị xác nhận). Route POST /api/orders/:id/coc/hoan-ngoai.
  "deposit.outside.record": chiToanQuyen(),
  // Sổ tiền lượt 1 — BỐN Ô MỚI (bảng 9 cột bản làm mới §2, accepted 2026-09-29), mỗi ô có route hỏi nó ở module billing:
  // "Đã giao – đã thu đủ" (ADR-0025 đ2): HDV đang phụ trách (assigned), Quản trị, Toàn quyền — Bán hàng KHÔNG (chủ chọn A 30/9). Route POST /api/orders/:id/delivered.
  // ADR-0279 Đ2 (chủ duyệt 21/12/2026, sửa một phần lựa chọn A 30/9): Kế toán `none` → `any`, mọi đơn (ô không chia theo loại đơn). Không vào nhóm «ghi tiền» O_GHI_TIEN.
  "order.handover": row("none", "any", "any", "assigned", "none", "any", "none", "none", "none", "none"),
  // "Hoàn thành" (ADR-0025 đ6): Kế toán, Toàn quyền — Quản trị KHÔNG. Route POST /api/orders/:id/completed.
  "order.complete": row("none", "any", "none", "none", "none", "any", "none", "none", "none", "none"),
  // Xem sổ công nợ (ADR-0026 đ7, đ10): own = "Sổ của tôi" (GET /api/ledger/mine); any = sổ mọi bên (GET /api/ledger). Đối tác none ở lượt 1; tài xế none.
  "ledger.view": row("own", "any", "own", "own", "none", "any", "own", "none", "none", "none"),
  // Ghi sổ (ADR-0026 đ5, đ8): xác nhận công ty đã nhận, nộp/trả, điều chỉnh, đảo; cũng là "Kế toán" khi ghi khoản thu (ghi người thu khác, chọn ngày phát sinh).
  "ledger.write": row("none", "any", "none", "none", "none", "any", "none", "none", "none", "none"),
  // ADR-0115 đợt 1 (điều 2, Q1 = A): DUYỆT hoặc TỪ CHỐI yêu cầu điều chỉnh công nợ — Kế toán, Quản trị, Toàn quyền; phải KHÁC người tạo (kiểm theo tài khoản ở máy chủ + trigger 0094, không ở
  // ô này). Quản trị chỉ thấy danh sách yêu cầu CHỜ DUYỆT, KHÔNG thấy cả sổ (`ledger.view` không đổi). KHÔNG thêm vào `O_GHI_TIEN` (duyệt không phải ghi tiền; Quản trị vẫn không ghi sổ).
  // `ledger.write` đổi nghĩa ở lệnh điều chỉnh công nợ: chỉ TẠO yêu cầu. Cột HR, DRIVER, DRIVER_PARTNER = none. Route: /api/ledger/adjustment-requests* (module billing).
  "ledger.adjust.approve": KE_TOAN_QUAN_TRI,
  // ADR-0116 (Q3 = A, QT2): mở đề nghị phân định trách nhiệm — Kế toán, Quản trị, Toàn quyền. Phân định — Quản trị, Toàn quyền. Ghi sổ theo phân định dùng `ledger.write` (+ `payment.refund` nếu có tiền ra);
  // không thêm vào `O_GHI_TIEN` (phân định là quyết định, không phải ghi tiền; Quản trị vẫn không ghi sổ). Route: /api/ledger/phan-dinh* (module billing).
  "attribution.request": KE_TOAN_QUAN_TRI,
  "attribution.decide": quanTri(),
  // Khoá sổ tháng (ADR-0080 phần D1; đặc tả sổ đại lý đợt 1 §6): khoá MỘT tháng đã qua, lần lượt, không mở lại — CHỈ Kế toán, Toàn quyền (Quản trị KHÔNG; cột HR, DRIVER, DRIVER_PARTNER = none).
  // KHÔNG đổi `O_GHI_TIEN` (đặc tả §6, N6). Route: POST /api/ledger/ky/:period/khoa (module billing); xem kỳ dùng ô `ledger.view` any.
  "ledger.period.close": row("none", "any", "none", "none", "none", "any", "none", "none", "none", "none"),
  // Sổ đại lý đợt 1 (ADR-0077 điều 11, ADR-0078 điều 6; đặc tả 2026-10-08 §6). Cột HR = none (ADR-0071). Route: /api/pricing/* (module pricing).
  "partner.commission.view": row("any", "any", "any", "none", "none", "any", "none", "none", "none", "none"),
  "partner.commission.write": row("none", "any", "any", "none", "none", "any", "none", "none", "none", "none"),
  // ADR-0209 Đ2 (chủ duyệt 2026-11-15): đặt «Cấp cho đối tác tự đăng ký» theo từng loại — Quản lý bán hàng, Quản trị, Toàn quyền (Kế toán KHÔNG). Route POST /api/pricing/cap-mac-dinh; xem dùng partner.commission.view.
  "partner.signup_tier.write": quanLyBanHang(),
  // ADR-0213 Đ6 (chủ duyệt 2026-11-16): giao, chuyển, gỡ người quản lý của tổ chức; gỡ thành viên; gửi lại thư báo người quản lý cũ — Quản lý bán hàng, Quản trị, Toàn quyền.
  // Việc của người quản lý (yêu cầu chuyển, gỡ thành viên) đi theo vai trên đối tượng (người quản lý có hiệu lực, Đ2.8), KHÔNG qua hàng này. Route /api/parties/:id/to-chuc*.
  "partner.org.manager.write": quanLyBanHang(),
  // ADR-0146 Đ5 (bổ sung 28/10): đặt / kết thúc LUẬT BÁN theo loại đối tác (route /api/pricing/luat-ban*, cổng office) — Bán hàng, Quản trị, Toàn quyền `any` (luật không có người sở hữu).
  "sales.block.write": banHangQuanTri(),
  // ADR-0168 Đ1 mục 3, sửa bởi ADR-0172 Đ1: đặt / đổi / ngừng Trả sau của đại lý và số gợi ý theo cấp — Quản trị, Toàn quyền (Quản trị bị giới hạn bởi mức tối đa — ADR-0173 Đ1,
  // so ở máy chủ). Xem hạn mức và nợ của mọi đối tác — Kế toán, Quản trị, Toàn quyền (ADR-0172 trang ghép (2)).
  "credit.limit.write": quanTri(),
  "credit.limit.view": row("none", "any", "any", "none", "none", "any", "none", "none", "none", "none"),
  // ADR-0173 Đ1 mục 1: đặt mức tối đa Quản trị được cấp — chỉ Toàn quyền.
  "credit.ceiling.write": chiToanQuyen(),
  // ADR-0178 Đ1 mục 1: công tắc «Khách của đối tác trả cho Công ty» — đổi chỉ Toàn quyền; xem: Kế toán, Quản trị, Toàn quyền (khuôn credit.limit.view). Route: /api/kenh-thu-doi-tac (module billing).
  "billing.partner_channel.write": chiToanQuyen(),
  "billing.partner_channel.view": KE_TOAN_QUAN_TRI, // giá trị y như viết tay row("none", "any", "any", "none", "none", "any", …) — dùng hằng chung để gói Đơn hàng không lớn thêm (src/goi-trang-nhe.test.ts)
  // ADR-0178 Đ3, ADR-0230 Đ1 mục 1: dấu «Trả sau theo dịch vụ» — đặt / gỡ chỉ Toàn quyền (KHÔNG Quản lý bán hàng); xem: Kế toán, Quản trị, Toàn quyền. Route: /api/tra-sau/dich-vu* (module billing).
  "credit.service_rule.write": chiToanQuyen(),
  "credit.service_rule.view": KE_TOAN_QUAN_TRI,
  // ADR-0237 Đ2 (lệnh chủ 30/11): dấu «Trả lúc check-in» theo nhóm / dịch vụ — bật / tắt: Quản trị, Quản lý bán hàng, Toàn quyền (LỆCH CÓ CHỦ Ý khuôn quyền tiền ADR-0090,
  // chủ đã nghe và vẫn chọn); xem: thêm Kế toán. Route: /api/tra-luc-checkin/dich-vu* (module orders).
  // Viết bằng hằng chung (giá trị y như row(…, "any") ở cột Quản lý bán hàng) cho gói Đơn hàng nhỏ nhất có thể (src/goi-trang-nhe.test.ts — +109 byte, chủ duyệt nới 30/11); bài ghim từng ô canh.
  "checkin.service_rule.write": { ...quanTri(), SALES_MANAGER: "any" },
  "checkin.service_rule.view": KE_TOAN_QUAN_TRI_QLBH,
  // ADR-0173 Đ1 mục 3: lùi hạn trả của MỘT đơn Trả sau đã xác nhận (bắt buộc lý do) — Quản trị, Toàn quyền.
  "credit.due.extend": quanTri(),
  // ADR-0273 Đ1 mục 1 (chủ duyệt 2026-12-17): lệnh «Duyệt trả sau» cho MỘT đơn Thanh toán ngay đã xác nhận — Quản lý bán hàng, Kế toán, Quản trị, Toàn quyền mọi đơn; Bán hàng đơn mình lập
  // hoặc đang phụ trách. Tài khoản giữ quyền Đối tác không duyệt được dù giữ thêm quyền khác (route chặn `holdsPartner`). KHÔNG thuộc `O_GHI_TIEN` (lệnh không ghi dòng sổ — ADR-0273
  // mục «Quyền tiền»). Route: POST /api/tra-sau/don/:id/duyet (module orders).
  "credit.order.approve": { ...KE_TOAN_QUAN_TRI_QLBH, SALES: "ownOrAssigned" }, // giá trị y như row("ownOrAssigned", "any", "any", "none", "none", "any", …, "any") — viết bằng hằng chung cho gói Đơn hàng nhỏ nhất có thể (src/goi-trang-nhe.test.ts); bài ghim từng ô canh
  // ADR-0273 Đ2 mục 5: chính sách duyệt trả sau (công tắc, hai mức trần, số giờ) — đặt chỉ Toàn quyền; xem: Kế toán, Quản trị, Toàn quyền, Quản lý bán hàng. Route: /api/tra-sau/chinh-sach-duyet (module billing).
  "credit.approval_policy.write": chiToanQuyen(),
  "credit.approval_policy.view": KE_TOAN_QUAN_TRI_QLBH,
  // ADR-0173 Đ3 mục 3: đại lý xem Trả sau của CHÍNH hồ sơ mình (hạn mức, đang nợ, còn được dùng, từng đơn nợ) — Đối tác phạm vi `own`; hồ sơ lấy từ phiên, không nhận từ trình duyệt.
  "credit.own.view": row("none", "none", "none", "none", "own", "any", "none", "none", "none", "none"), // Toàn quyền `any` theo luật ADR-0014 điều 2; route vẫn chỉ đọc hồ sơ của phiên
  // ADR-0186 Đ2: gửi tin nhắc hạn trả sau — chỉ tác nhân NHAC_HAN_TRA_SAU dùng (Cron, src/modules/billing/tra-sau-nhac.ts); không route cho người. Toàn quyền có ô
  // chỉ vì ADR-0014 điều 2 (Toàn quyền `any` ở mọi ô); Trợ lý không kể ô này là việc người làm được (O_HEP ở tro-ly-cau-truc-ten.ts).
  "credit.due.remind": chiToanQuyen(),
  // ADR-0278 Đ3: chụp hạn trả của đơn «Trả sau theo duyệt» khi đơn đã giữ đủ vé (hoặc tới ngày đi) — chỉ tác nhân TINH_HAN_KHI_DU_VE dùng (Cron, src/modules/orders/cho-ve-han.ts);
  // không route cho người, không thuộc O_GHI_TIEN (không ghi dòng sổ). Toàn quyền có ô chỉ vì ADR-0014 điều 2, như credit.due.remind.
  "credit.due.set_on_tickets": chiToanQuyen(),
  // ADR-0152 Đ3: gắn / đổi / bỏ giá trị ĐẶC ĐIỂM cho MỘT dịch vụ (route PUT /api/catalog/:code/dac-diem/:attr, cổng office) và xem màn Đặc điểm dịch vụ (cùng admin.manage) —
  // Bán hàng, Quản trị, Toàn quyền. Không rộng hơn sales.block.write ở cột nào (hàng rào (i), permissions.test.ts). Định nghĩa đặc điểm, gắn theo nhóm: admin.manage.
  "catalog.attribute.assign": banHangQuanTri(),
  // ADR-0169 Đ1 (chủ duyệt 2026-11-05): bật, tắt «cần kiểm vé» theo vé và cả nhóm (thay một phần ADR-0136 Đ1); Ngừng bán, Mở bán lại. Bán hàng thường không có. Route còn chặn tài khoản giữ Đối tác.
  "catalog.confirm_flag.write": quanLyBanHang(),
  "catalog.hidden.write": quanLyBanHang(),
  // ADR-0174 Đ4 (chủ duyệt 2026-11-05): đặt ô «Có vé» theo dịch vụ và nhóm. Chỉ Quản trị, Toàn quyền; Quản lý bán hàng không có việc này.
  "catalog.ticket_flag.write": quanTri(),
  // ADR-0186 Đ2, Đ3 (chủ duyệt 2026-11-08): «Đồng bộ ngay từ Google Sheet» — Quản lý bán hàng, Quản trị, Toàn quyền (trước: admin.manage); tác nhân DONG_BO_DANH_MUC
  // (Cron 15 phút, đồng bộ lần đầu) giữ đúng ô này. Một hàm lệnh cho cả ba đường: syncCatalog (src/modules/catalog/service.ts) hỏi ô này trước khi ghi.
  "catalog.sync": quanLyBanHang(),
  // ADR-0229 Đ8 (chủ duyệt 2026-11-22): «Giá mùa vụ» — «quyền tiền mềm», KHÔNG thuộc O_GHI_TIEN (ADR-0090). write = xem danh sách, đặt, kết thúc quy tắc; approve = duyệt
  // quy tắc NGƯỜI KHÁC đặt (máy chủ + CHECK CSDL người duyệt ≠ người đặt); cap = đặt trần % (chỉ Toàn quyền). Route còn chặn tài khoản giữ Đối tác.
  "catalog.seasonal.write": keToanQuanLy(),
  "catalog.seasonal.approve": keToanQuanLy(),
  "catalog.seasonal.cap": chiToanQuyen(),
  // ADR-0266 Đ3 (chủ duyệt 2026-12-11): «Chính sách giá» theo ngày đi cho nhóm dịch vụ — cùng hàng giá mùa vụ. write = xem, đặt, kết thúc; approve = duyệt chính sách NGƯỜI KHÁC
  // đặt (máy chủ + CHECK CSDL). Route còn chặn tài khoản giữ Đối tác.
  "catalog.price_policy.write": keToanQuanLy(),
  "catalog.price_policy.approve": keToanQuanLy(),
  "supply.terms.view": row("none", "any", "any", "none", "none", "any", "none", "none", "none", "none"), // Bán hàng KHÔNG xem tỷ lệ mua lại của nhà cung cấp
  "supply.terms.write": row("none", "any", "any", "none", "none", "any", "none", "none", "none", "none"),
  // Phần đối tác của đơn (đặc tả §6; Task 5): xem = bằng `order.view` ở MỌI cột (supply.terms.view ⊆ order.terms.view ⊆ money.view — bài khoá ở permissions.test.ts), nhưng tài khoản giữ
  // PARTNER (kể cả lai) nhận DTO HẸP (`holdsPartner` ở route — "có quyền Đối tác là áp") VÀ chỉ mở đơn của chính mình có người hưởng là hồ sơ của mình hoặc không ai (còn lại 404 — hàm thuần
  // `cheDoThuongMai` ở orders/thuong-mai.ts; ô `any` của Bán hàng / Kế toán KHÔNG cứu được tài khoản lai); ghi mức tay chỉ Kế toán, Quản trị, Toàn quyền (Bán hàng KHÔNG). Cột HR, DRIVER, DRIVER_PARTNER = none.
  // Route: GET /api/orders/:id/thuong-mai, POST /api/orders/:id/thuong-mai/:serviceId (module orders).
  "order.terms.view": row("any", "any", "any", "assigned", "own", "any", "own", "none", "none", "none"),
  "order.terms.override": row("none", "any", "any", "none", "none", "any", "none", "none", "none", "none"),
  "invoice.request": row("own", "any", "any", "none", "none", "any", "none", "none", "none", "none"), // ghi yêu cầu hoá đơn + thông tin xuất
  "invoice.issue": row("none", "any", "any", "none", "none", "any", "none", "none", "none", "none"), // đánh dấu hoá đơn đã xuất
  // ADR-0060 (accepted 2026-09-30): dấu "đã nhập phần mềm kế toán" + "Số hoá đơn đã nhập" (bảng chỉ-thêm bil_accounting_entry, module billing). KHÔNG dùng lại
  // invoice.issue (khác nghĩa, có Quản trị — R-K1). Ghi: Kế toán + Toàn quyền (route POST /api/orders/:id/nhap-ke-toan). Xem: MỘT ô quyết cả chi tiết đơn,
  // nhãn/lọc danh sách đơn, dòng nhật ký order_accounting_entry_* trong lịch sử đơn — bằng order.view trừ Đối tác none (Q-2 "Không"); bài ghim ⊆ order.view.
  "accounting.entry.mark": row("none", "any", "none", "none", "none", "any", "none", "none", "none", "none"),
  "accounting.entry.view": row("any", "any", "any", "assigned", "none", "any", "own", "none", "none", "none"),
  "party.view": row("any", "any", "any", "none", "none", "any", "none", "none", "none", "none"), // xem hồ sơ khách/đại lý
  "party.write": row("any", "any", "any", "none", "none", "any", "none", "none", "none", "none"), // tạo/sửa hồ sơ KHÔNG gắn tài khoản (khách, đại lý, HDV/tài xế chưa có tài khoản) — ADR-0007, ADR-0013
  // ADR-0190 (chủ duyệt 2026-11-09): ngừng dùng / dùng lại hồ sơ KHÔNG gắn tài khoản — Quản trị, Toàn quyền. Route PUT /api/parties/:id hỏi khi cờ đổi.
  "party.deactivate": quanTri(),
  "party.staff.write": quanTri(), // sửa hồ sơ GẮN TÀI KHOẢN (tên, liên hệ) — ADR-0013; ADMIN còn phải quản được tài khoản đó (cấp bậc, ADR-0014 điều 8: ctx.partyAccount)
  // ADR-0122 đ5 (accepted 2026-10-16): xem / ghi NGÀY SINH và liên hệ ĐỊA CHỈ (ADDRESS) của hồ sơ người KHÁC — Quản trị + Toàn quyền. party.view (Bán hàng, Kế toán)
  // KHÔNG thấy hai trường này; chính chủ thấy của mình nhưng không ghi trực tiếp (Hiến chương 5.23). Quản trị còn theo luật cấp bậc khi hồ sơ gắn tài khoản
  // (ctx.partyAccount — ruling R6 của kế hoạch 2026-10-16-goi-2-h0-h1). Route: GET/PUT/POST /api/parties*, luật ở src/modules/parties/rieng-tu.ts.
  "party.personal.view": quanTri(),
  "admin.manage": quanTri(), // tài khoản, quyền, địa điểm, danh mục, vai trò hồ sơ, gộp hồ sơ — ADR-0014 điều 8: "cấp dưới" nằm NGOÀI MATRIX (canManageAccount)
  "admin.manage.superadmin": chiToanQuyen(), // gán/gỡ quyền SUPER_ADMIN của một tài khoản — thao tác MỚI (ADR-0014 điều 2/8)
  // ADR-0038 điều 6 (sửa bởi ADR-0042, ADR-0071): việc KỸ THUẬT tách khỏi admin.manage — Nhật ký chỉ Toàn quyền; đăng nhập (PIN, Face ID, mở khoá) Quản trị làm được cho cấp dưới
  // (HCNS KHÔNG — ADR-0071 điều 1e). Route vẫn hỏi admin.manage TRƯỚC (hàng rào cổng quản trị), rồi hỏi ô dưới. Đồng bộ nhân viên từ Google Sheet (staff.sheet.sync) đã GỠ HẲN (ADR-0071 điều 2).
  "account.access.manage": quanTri(), // đặt lại PIN, gỡ Face ID, mở khoá đăng nhập của tài khoản khác — ADR-0042: Quản trị lấy lại (vẫn chỉ cấp dưới, luật mayManage)
  // ADR-0071 điều 1b (accepted 2026-10-01): Quản lý tài khoản. TẠO tài khoản (mọi loại — nội bộ, đối tác, tài xế đối tác): chỉ HCNS (HR) + Toàn quyền — Quản trị KHÔNG.
  // XEM danh sách / SỬA (tên, SĐT, ngưng / mở lại, gán vai thường): Quản trị, HCNS, Toàn quyền. Cấp bậc (canManageAccount, src/shared/roles.ts) + luật vai (superAdminOnly,
  // LC-4) vẫn hỏi SAU ô này. Route: POST /api/staff (+ GET /api/staff/ho-so-khop của luồng tạo) hỏi account.create; GET /api/staff, PATCH /api/staff/:id,
  // GET|PUT /api/staff/:id/roles, PUT /api/staff/:id/permissions hỏi account.view / account.edit (cổng router "accounts" = ACCOUNTS_GATE).
  "account.create": row("none", "none", "none", "none", "none", "any", "none", "none", "none", "any"),
  "account.view": quanTriNhanSu(),
  "account.edit": quanTriNhanSu(),
  "audit.view": chiToanQuyen(), // đọc nhật ký kiểm toán ĐẦY ĐỦ: trang Nhật ký (GET /api/audit) và lịch sử đơn đủ tên (ADR-0131: chỉ Toàn quyền)
  "feedback.submit": row("any", "any", "any", "any", "any", "any", "any", "any", "any", "any", "any"), // gửi báo lỗi/đề xuất (mọi tài khoản đăng nhập)
  "feedback.view": row("own", "own", "own", "own", "own", "any", "own", "own", "own", "own", "own"), // xem yêu cầu: chỉ của mình (ownerId = người gửi); đọc mọi yêu cầu chỉ Toàn quyền (ADR-0038)
  "feedback.triage": chiToanQuyen(), // tiếp nhận: đổi trạng thái/người xử lý, ghi chú nội bộ, hàng đợi — chỉ Toàn quyền (ADR-0038)
  "feedback.team.manage": chiToanQuyen(), // tạo/ngưng nhóm hỗ trợ, gán/gỡ thành viên — chỉ Toàn quyền (ADR-0119)
  // ADR-0153 Đ3 (accepted 2026-10-31): KHO VÉ ĐIỆN TỬ. `ve.kho.manage` = nhập lô, xem kho và thống kê, sửa mã tour lô chưa giữ chỗ, thu hồi vé (Toàn quyền, Quản trị, Bán hàng — chủ chốt 31/10;
  // Kế toán không). `ve.cap.send` = nút Cấp vé, xem ảnh vé, gửi Zalo, tạo / thu hồi đường dẫn khách: Bán hàng chỉ đơn của mình hoặc được giao, Quản trị, Toàn quyền. Danh sách vé của đơn
  // (số lượng, không ảnh, không mã) đi theo quyền xem đơn `order.view` nên Kế toán thấy. Xem ảnh còn bị cổng thu đủ chặn ở máy chủ, không chỉ ô này.
  "ve.kho.manage": row("any", "none", "any", "none", "none", "any", "none", "none", "none", "none"),
  // ADR-0217 Đ3 (chủ chốt 18/11): HUỶ vé / lô HÃNG NGOÀI đã từng cấp cho đơn (không quay lại được) — Quản lý bán hàng, Quản trị, Toàn quyền; Bán hàng thường KHÔNG (vẫn dọn lô nhập dở bằng `ve.kho.manage`).
  // «Điều hành chung» mang quyền ADMIN nên đã nằm trong ô Quản trị. Vé và lô Tour Đảo giữ `ve.phat-hanh`.
  "ve.huy-hang-ngoai": quanLyBanHang(),
  "ve.phat-hanh": keToanQuanLy(), // ADR-0175 Đ1.3: tạo và thao tác lô vé Tour Đảo; Bán hàng thường không dù có ve.kho.manage
  // ADR-0175 Đ3, §2.9: quét vé Tour Đảo. `ve.quet.tinh` = tính đã dùng (Hướng dẫn viên, Bán hàng, Quản lý bán hàng, Kế toán, Quản trị, Toàn quyền); `ve.quet.xem` = chỉ xem, thêm Tài xế công ty.
  // Tài xế đối tác, Thực tập, Nhân sự, Đối tác không có ô quét. Quét không mở quyền xem đơn: tên, SĐT, giá không đi qua; mã đơn chỉ khi người quét có `order.view` trên đơn.
  "ve.quet.tinh": quetVe("none"),
  "ve.quet.xem": quetVe("any"),
  // ADR-0175 §2.7: màn đối chiếu khách thực tế và theo dõi người quét — cùng bốn vai với `ve.phat-hanh` (Kế toán, Quản trị, Toàn quyền, Quản lý bán hàng).
  "ve.doi-chieu.view": keToanQuanLy(),
  "ve.cap.send": row("ownOrAssigned", "none", "any", "none", "own", "any", "none", "none", "none", "none"), // ADR-0170 Đ1: Đối tác chỉ đơn do chính tài khoản lập (`orders.staff_id`); mở vé còn qua cổng tiền Đ2
  // ADR-0186 Đ2: xoá ảnh vé đã hết hạn lưu khỏi kho — chỉ tác nhân DON_ANH_VE dùng (Cron, src/modules/ve-dien-tu/kho-tep.ts); hẹp hơn ve.kho.manage; không route
  // cho người. Toàn quyền có ô chỉ vì ADR-0014 điều 2; Trợ lý không kể ô này là việc người làm được.
  "ve.kho.purge": chiToanQuyen(),
  // Đợt 2 sau kiểm toán (đặc tả 2026-11-16 «lấy lại được dữ liệu», chủ duyệt 16/11): soát số liệu tiền và vé mỗi sáng — chỉ tác nhân SOAT_TIEN_HANG_NGAY dùng
  // (Cron, src/modules/audit/soat-tien-hang-ngay.ts). CHỈ ĐỌC + gửi một thư tên luật và số vi phạm; không ghi gì. Toàn quyền có ô chỉ vì ADR-0014 điều 2; không route cho người.
  "audit.money.daily": chiToanQuyen(),
  "settings.ops": chiToanQuyen(), // cài đặt vận hành: chế độ bảo trì (ADR-0019); thời hạn nhận, giờ làm việc (giai đoạn 5 mô hình vai — đặc tả §5, §9)
  // hàng chờ nhận — PHẦN HẸP của đơn chưa có người phụ trách (ADR-0030 S23-1, S23-2; route GET /api/orders/pool, module orders, còn chặn tài khoản có quyền
  // Đối tác). ADMIN "none": Quản trị đã thấy đủ mọi đơn qua order.view. Nơi đón/giờ đón ở phần hẹp là NGOẠI LỆ CÓ TÊN của chú thích ô contact.view (không
  // đòi contact.view; nơi đón đã che dãy từ 8 chữ số — src/modules/orders/pool.ts).
  "order.pool.view": row("none", "none", "none", "any", "none", "any", "none", "none", "none", "none"),
  "notice.send": chiToanQuyen(), // gửi/thu hồi thông báo thủ công, xem ai đã hiểu — chỉ Toàn quyền (ADR-0034 điều 7)
  // ADR-0038 điều 7 + ADR-0024 6.4 (T2b): sửa định danh (tên, MST, địa chỉ), liên hệ, công việc của hồ sơ công ty chủ và ĐỔI công ty chủ (gán vai
  // "Công ty chủ" — chủ trả lời 2026-09-28) — chỉ Toàn quyền. party.write / party.staff.write / admin.manage từ chối hồ sơ này (module parties).
  "company.legal.write": chiToanQuyen(),
  // ADR-0040 D2 (giấy tờ của NGƯỜI — số CCCD, số bằng lái là dữ liệu cá nhân; party.view / party.write KHÔNG mở giấy tờ):
  // xem giấy tờ của CHÍNH MÌNH (số che) — mọi tài khoản nội bộ (Ruling R5: chủ trả lời 28/9 "Mọi nhân viên"), Đối tác không (Ruling R4: route cổng
  // "staff", thân route hỏi ô này với ownerId = chính người gọi). Route: GET /api/parties/documents/mine. ADR-0048 D2 (sửa ADR-0040 D2): "… mọi tài khoản nội
  // bộ VÀ tài khoản Tài xế đối tác, phạm vi của mình".
  "party.document.view": row("own", "own", "own", "own", "none", "any", "own", "own", "own", "own", "own"),
  // ghi giấy tờ của người (thêm, gia hạn, sửa sai) + xem danh sách giấy tờ (số che) của người khác — Quản trị + Toàn quyền; Quản trị còn theo luật cấp bậc
  // khi hồ sơ gắn tài khoản (Ruling R8). Route: GET/POST /api/parties/:id/documents…, GET /api/parties/documents/meta.
  "party.document.write": quanTri(),
  // "xem đủ số" giấy tờ của người — CHỈ Toàn quyền (ADR-0083 điều 2 sửa ADR-0040 D2: Quản trị chỉ thấy số đã che, vẫn ghi/sửa giấy tờ qua
  // party.document.write); mỗi lần xem một dòng nhật ký KHÔNG kèm số, ghi TRƯỚC khi trả số. Route DUY NHẤT trả số đầy đủ: POST /api/parties/:id/documents/:did/reveal
  // (route còn giữ luật cấp bậc R8 — lưới phòng thủ, Toàn quyền quản lý mọi tài khoản).
  "party.document.reveal": chiToanQuyen(),
  // ADR-0124 đ4 + ADR-0123 (accepted 2026-10-16): MỞ ẢNH giấy tờ của người khác ngoài hàng chờ xác minh — CHỈ Toàn quyền. Mỗi lần mở một dòng nhật ký CHỈ MÃ,
  // ghi TRƯỚC khi đọc kho R2. Lát H-2 dùng thêm ô này cho: tải ảnh lên (kèm party.document.write — ruling Q1 kế hoạch 2026-10-16-goi-2-h2-kho-tep) và hàng
  // "chờ xoá" của kho (ruling Q4). Route: GET/POST /api/parties/:id/documents/:did/tep*, GET /api/parties/tep-cho-xoa, POST …/chay-lai. Mở ảnh của PHIẾU ĐANG
  // CHỜ là ô khác (party.verify.attachment — lát H-4).
  "party.attachment.view": chiToanQuyen(),
  // ADR-0124 đ4 (accepted 2026-10-16; lát H-3 Gói 2): XEM hồ sơ của CHÍNH MÌNH (giá trị hiện hành, số che, chính sách riêng tư hiện hành, phiếu tự khai của mình) — mọi
  // tài khoản; NỚI có chủ ý cho Đối tác, Tài xế đối tác (ADR-0124 Hệ quả; ruling R7 — party.document.view KHÔNG đổi). Route: GET /api/parties/cua-toi (cổng staff).
  // Phạm vi own = staff.partyId của PHIÊN, không bao giờ từ đường dẫn / thân.
  "party.self.view": tuPhucVu(),
  // ADR-0124 đ1, đ3, đ4: GỬI / RÚT phiếu tự khai của chính mình và ĐỒNG Ý / RÚT ĐỒNG Ý chính sách riêng tư (Hiến chương 5.21). Route: POST /api/parties/cua-toi/dong-y,
  // POST /api/parties/cua-toi/phieu, POST /api/parties/cua-toi/phieu/:pid/rut (cổng staff).
  "party.self.submit": tuPhucVu(),
  // ADR-0126 đ1: ĐĂNG phiên bản chính sách riêng tư mới — chỉ Toàn quyền (ruling Q4: hiệu lực ngay lúc đăng). Route: POST /api/parties/chinh-sach-rieng-tu (cổng admin).
  "party.privacy.policy": chiToanQuyen(),
  // ADR-0124 đ4 + ADR-0126 đ2 (lát H-5 Gói 2): GỬI / RÚT yêu cầu xoá dữ liệu của CHÍNH MÌNH — mọi tài khoản (kể cả Tài xế đối tác, Nhân sự — kế hoạch H-5 sự thật 1).
  // Phạm vi own = staff.partyId của PHIÊN. Không đòi đồng ý chính sách. Route: POST /api/parties/cua-toi/phieu-xoa, POST …/phieu-xoa/:id/rut (cổng staff).
  "party.erasure.request": tuPhucVu(),
  // ADR-0187 Đ2.3 (accepted 2026-11-08): TỰ CHỌN NÚT THANH DƯỚI điện thoại của CHÍNH MÌNH (bảng stf_thanh_duoi) — mọi mã quyền có khung, TRỪ Tài xế đối tác (chủ 8/11: chỉ hai
  // trang, không chọn). Viết tay, KHÔNG dùng tuPhucVu() (hàm đó cho DRIVER_PARTNER own). Route PUT /api/account/thanh-duoi (cổng staff) hỏi { ownerId: staff.id }; trang chọn được
  // còn phải qua ghimDuoc (src/shared/muc-giao-dien.ts) — CÙNG hàm với giao diện.
  "me.favorites.write": row("own", "own", "own", "own", "own", "any", "own", "own", "none", "own", "own"),
  // ADR-0126 đ2 (lát H-5 Gói 2): XỬ LÝ phiếu yêu cầu xoá của NGƯỜI KHÁC (xem hàng chờ, xem trước, thực hiện ẩn danh hoá, từ chối, chạy lại) — Quản trị, Toàn quyền; route cổng admin
  // hỏi admin.manage rồi ô này, còn hỏi cấp bậc và tách người gửi / người xử lý (xoa-an-danh.ts). Nhân sự KHÔNG có. Route: /api/parties/phieu-xoa*.
  "party.erasure.process": quanTri(),
  // ADR-0125 đ1 (accepted 2026-10-16; lát H-4 Gói 2): HÀNG CHỜ XÁC MINH — xem trường khai của phiếu ĐANG CHỜ (số che), chấp nhận nguyên văn / từ chối theo danh sách đóng.
  // Cột ADMIN, HR, SUPER_ADMIN (đảo ADR-0083 đ2, thay ADR-0071 đ1e chỉ trong phạm vi phiếu đang chờ — HR vẫn party.view = none). Còn hỏi cấp bậc canManageAccount
  // và tách nhiệm vụ (đ5 — lính gác trong câu ghi). Route: GET /api/parties/xac-minh*, POST …/:pid/chap-nhan, POST …/:pid/tu-choi (cổng accounts).
  "party.verify": quanTriNhanSu(),
  "verification.requirement.write": chiToanQuyen(), // ADR-0210 Đ1: đặt danh sách mục bắt buộc để hồ sơ được «Đã xác minh» — chỉ Toàn quyền (khuôn payment.proof.purge). Chưa có route ghi ở Task 10 (màn đặt thuộc việc sau); ô có trước để bản đồ và bài canh khoá sẵn.
  // ADR-0125 đ1: XEM ĐỦ SỐ (và ảnh — lát mở loại nối SELF_SUBMISSION) CHỈ của phiếu ĐANG CHỜ; nhật ký ghi TRƯỚC, không chứa số. Route: POST /api/parties/xac-minh/:pid/xem-so.
  "party.verify.attachment": quanTriNhanSu(),
  // ADR-0206 / ADR-0207 (accepted 2026-11-15; đợt 1 Task 6): phiếu đăng ký đối tác. `registration.queue.view` = xem hàng chờ của phiếu (Quản trị, Toàn quyền thấy mọi phiếu chưa kết thúc; Nhân sự chỉ phiếu CHỜ DUYỆT chưa kích hoạt);
  // xem nội dung / kết luận / xem đủ số / mở ảnh còn đòi `party.verify` VÀ `party.view` (+ `party.verify.attachment` cho số và ảnh) — Nhân sự không có `party.view` nên không làm bước xác minh.
  // `registration.policy.write` (đổi chính sách đăng ký, công tắc) và `registration.agent.purge` (tác nhân dọn phiếu DON_PHIEU_DANG_KY — Cron, src/modules/dang-ky/don-phieu.ts, đợt 1 Task 9;
  // không route cho người) chỉ Toàn quyền; ô chính sách còn chờ route ở task sau (docs/quyen-hoan.json).
  // ADR-0219 Đ2 (accepted 2026-11-18; thay câu trên về người xác minh / người duyệt): phiếu đăng ký thôi dùng `party.verify*` và `account.create`, chuyển sang ba ô riêng.
  // Xác minh = Quản lý bán hàng, Toàn quyền — viết hàng riêng, KHÔNG dùng quanLyBanHang() (hàm đó gồm Quản trị). Còn đòi `party.view` (Hiến chương 5.29) — Quản lý bán hàng có nhờ
  // mã Bán hàng đi kèm (ADR-0169 Đ4). Duyệt mở tài khoản = Quản trị, Nhân sự, Toàn quyền — ô này chỉ mở tài khoản ĐỐI TÁC từ phiếu đã xác minh (lô duyệt chặn vai nội bộ);
  // Quản trị KHÔNG có `account.create` (ADR-0071 1b, ngoại lệ có tên). Hàng chờ = hợp hai nhóm; route lọc theo năng lực (xemHangCho).
  "registration.queue.view": row("none", "none", "any", "none", "none", "any", "none", "none", "none", "any", "any"),
  "registration.verify": xacMinhDangKy(),
  "registration.verify.attachment": xacMinhDangKy(),
  "registration.approve": quanTriNhanSu(),
  "registration.policy.write": chiToanQuyen(),
  "registration.agent.purge": chiToanQuyen(),
  "registration.auto_open": chiToanQuyen(), // ADR-0257 Đ1.1: tác nhân TU_MO_TAI_KHOAN mở tài khoản ngay trong lời gọi gửi phiếu; không route cho người
  // ADR-0040 D1: quản lý xe, giấy tờ xe, xem danh sách giấy tờ sắp hết hạn (xe + tài xế, không số) — Quản trị + Toàn quyền (việc kinh doanh, ADR-0038
  // điều 6). Route: /api/van-chuyen/* (module van-chuyen, cổng office). Danh mục loại giấy tờ xe: admin.manage; ngưỡng sắp hết hạn: settings.ops.
  "vehicle.manage": quanTri(),
  // ADR-0057 T1 B3 (accepted 2026-09-30): BẢNG GIÁ THUÊ XE theo nhà xe (giá vốn). Xem: Kế toán, Quản trị, Toàn quyền. Thêm / đóng giá, sửa danh mục tuyến,
  // cỡ xe: cùng ba vai — Quản trị = Kế toán (chủ lần 18 "Hai vai giống hệt"). Bán hàng chọn tuyến qua trip.dispatch (đọc TÊN tuyến, không giá). HDV không bao
  // giờ đọc giá (ADR-0019 điều 3). HR none (ADR-0071). Route: /api/van-chuyen/bang-gia*, /tuyen*, /co-xe* (cổng office).
  "transport.rate.view": row("none", "any", "any", "none", "none", "any", "none", "none", "none", "none"),
  "transport.rate.manage": row("none", "any", "any", "none", "none", "any", "none", "none", "none", "none"),
  // ADR-0057 T2 C7: CHI PHÍ CHUYẾN XE THUÊ (giá vốn) + bảng kê — xem: Kế toán, Quản trị, Toàn quyền; điều chỉnh, đảo, chụp lại, NHẬP GIÁ THOẢ THUẬN: cùng ba vai
  // (chủ lần 18 "Hai vai giống hệt"). Không bao giờ vào DTO của orders, tài xế, lịch chung, chi tiết chuyến. Route: /api/van-chuyen/chuyen/:id/chi-phi*, /chi-phi.
  "transport.cost.view": row("none", "any", "any", "none", "none", "any", "none", "none", "none", "none"),
  "transport.cost.adjust": row("none", "any", "any", "none", "none", "any", "none", "none", "none", "none"),
  // ADR-0049 D3 (Task A13): CHUYẾN XE. `trip.view` — xem lịch chung, chi tiết chuyến (văn phòng: Bán hàng, Kế toán, Quản trị, Toàn quyền; Tài xế công ty:
  // CHỈ chuyến mình đang lái — `assigned` = dòng lái mở trên chuyến, tính trong van-chuyen, route tài xế A15). NỚI bài ghim hàng DRIVER — ĐÃ DUYỆT 2026-09-30 (lần 17)
  // (đề xuất luật mục 2). `trip.dispatch` — tạo / sửa / xếp / rút / dời / huỷ chuyến, cập nhật điểm theo đơn (Bán hàng, Quản trị, Toàn quyền). `trip.override`
  // — phá lệ luật CẤU HÌNH (khoảng nghỉ, cam kết KHI chuyến ngoài mốc — ADR-0104 Đ1 thay ĐP3) HOẶC cho chạy dù thiếu giấy tờ xe khác Kiểm định / Bảo hiểm, kèm lý do
  // (ADR-0184) — chỉ Quản trị, Toàn quyền. `trip.override.giay_to_cung` (ADR-0184, chủ chọn D1=b, D2): cho chạy dù thiếu Kiểm định / Bảo hiểm trách nhiệm dân sự
  // và được bỏ trống lý do — CHỈ Toàn quyền. Luật lõi LC-01…21 không ai vượt.
  // ADR-0053 D7.1 (kế hoạch A4 T6): tài xế đối tác `assigned` — chỉ chuyến mình có dòng lái mở (route tài xế), như tài xế công ty.
  "trip.view": row("any", "any", "any", "none", "none", "any", "none", "assigned", "assigned", "none"),
  "trip.dispatch": banHangQuanTri(),
  "trip.override": quanTri(),
  "trip.override.giay_to_cung": chiToanQuyen(),
  // ADR-0104 Đ1 (accepted 2026-10-08, Q-1 b): "Điều chỉnh khẩn cấp" — vượt mốc ở MỌI lệnh bị khoá (xếp, rút, dời, thêm khách khi xe chạy, đổi xe, đổi tài
  // xế, huỷ chuyến còn khách); vượt khoảng nghỉ, cam kết KHI chuyến dưới mốc (ngoài mốc vẫn `trip.override`). Bán hàng, Quản trị, Toàn quyền — bằng
  // `trip.dispatch`; bài ghim: không rộng hơn `trip.dispatch` ở mọi cột. Lớp quyết ở `src/shared/moc-toi-thieu.ts` (lopVuotMoc / lopVuotNghiCamKet).
  // ADR-0128 Q1 (chủ duyệt 2026-10-17): đặt MỐC RA LỆNH (mốc tối thiểu, cảnh báo sát mốc) — Quản trị, Toàn quyền; các cột khác của chính sách điều phối vẫn chỉ `settings.ops`.
  "dispatch.policy.lead": row("none", "none", "any", "none", "none", "any", "none", "none", "none", "none"),
  "trip.urgent_adjust": banHangQuanTri(),
  // ADR-0049 D3 (Task A15): lệnh TIẾN ĐỘ (xuất bến, đã tới, đã đón, vắng, khách huỷ, đã trả, kết thúc, kết thúc gián đoạn, đổi thứ tự điểm khi đang chạy).
  // Tài xế công ty: CHỈ chuyến mình đang lái (`assigned` — route tài xế `…/cuoc-cua-toi/*`, cổng staff). Văn phòng (Bán hàng, Quản trị, Toàn quyền) bấm thay
  // qua route RIÊNG `…/chuyen/:id/<lệnh>` (cổng office — R-P1), cùng một hàm xử lý. Kế toán: không. NỚI bài ghim hàng DRIVER — ĐÃ DUYỆT 2026-09-30 (lần 17) (đề xuất luật mục 2).
  // ADR-0053 D7.1 (kế hoạch A4 T6): tài xế đối tác `assigned` — cùng chín lệnh tiến độ trên chuyến mình đang lái.
  "trip.progress": row("any", "none", "any", "none", "none", "any", "none", "assigned", "assigned", "none"),
  // ADR-0052 D5b (Vận chuyển Đợt 5 A-1b — chủ duyệt 5/10, tệp đề xuất luật A-1b mục 1): tài xế công ty BỔ SUNG TÊN khách chưa có tên trên chuyến MÌNH ĐANG LÁI,
  // trong ngày chạy (route POST /api/van-chuyen/cuoc-cua-toi/:id/hanh-khach). Văn phòng không có route riêng (nhập tên ở đơn) — Bán hàng, Quản trị none; Toàn
  // quyền any. Tài xế đối tác none (chủ 5/10: chỉ tài xế công ty; ADR-0053 để Đợt 6). NỚI bài ghim hàng DRIVER (3 ô assigned).
  "trip.passenger.add": row("none", "none", "none", "none", "none", "any", "none", "assigned", "none", "none"),
  // ADR-0052 D4 :84 (ĐP2, chủ duyệt A-1 30/9) + ADR-0111 (accepted 8/10): CHUYỂN KHÁCH giữa hai xe — tài xế gửi / rút đề nghị của chuyến MÌNH ĐANG LÁI
  // (nguồn) và nhận / không nhận đề nghị gửi tới chuyến MÌNH ĐANG LÁI (đích). `assigned` = dòng lái mở trên đúng chuyến đó (van-chuyen tính). Toàn quyền any
  // nhưng vẫn phải là tài xế đang lái (route trả 404 — :84 "áp cả Toàn quyền"; CSDL: trigger vc_transfer_request_nguoi_nhan). Văn phòng KHÔNG: gửi thay cứu hộ
  // đi ô trip.progress (D5c), duyệt / bác đề nghị leo thang đi ô trip.override. NỚI N1 bài ghim hàng DRIVER (ADR-0052:190). Tài xế đối tác assigned (NỚI N4: ADR-0053 D7.1 :46 đã duyệt 30/9 + ADR-0111 N4 — mở khi A4 đã gộp, gói A5 12/10): cùng luật tài xế công ty; mã quyền không đổi nên EXTERNAL_PERMISSIONS và trigger LC-1 không đổi (ADR-0053 :50).
  "trip.transfer": row("none", "none", "none", "none", "none", "any", "none", "assigned", "assigned", "none"),
  // ADR-0053 D8 (accepted; kế hoạch A4 T3): tài xế TỪ CHỐI chuyến MÌNH ĐANG LÁI trước hạn (route POST /api/van-chuyen/cuoc-cua-toi/:id/tu-choi — T7). Ô này CŨNG
  // bật VẾ HẠN của khung xem khách và của mã đơn (D7.2; G-A4-2): người gọi có `can(trip.refuse, {assigned:true})` chỉ thấy khách, liên hệ, mã đơn SAU hạn Từ chối
  // của cặp — máy chủ hỏi ô ở `khungCuaNguoiGoi` (van-chuyen/index.ts). ĐÓNG ô này cho một mã quyền thì khung của mã đó RỘNG ra (thấy từ 00:00 ngày chạy):
  // ADR nào đóng ô phải xét lại khung (kế hoạch A4 §6.1). Tài xế công ty none (D8.3 — không Từ chối, không vế hạn); văn phòng none (không từ chối thay —
  // N-TU-CHOI); Toàn quyền any (chỉ có hiệu lực khi chính mình lái). Tài xế đối tác assigned — lật ở T6 CÙNG LÚC với trip.view (vế hạn áp ngay từ lúc thấy chuyến).
  "trip.refuse": row("none", "none", "none", "none", "none", "any", "none", "none", "assigned", "none"),
  // ADR-0053 D9 (accepted; kế hoạch A4 T8): BÁO BẬN CỦA TÔI — tài xế đối tác ghi / xem / rút khung bận của CHÍNH MÌNH (route /api/van-chuyen/ban*, cổng staff;
  // route luôn dùng staff.partyId và hỏi `can(staff, "unavailability.self", { ownerId: staff.id })`). Văn phòng KHÔNG ghi thay (xem dải "Tài xế bận" qua
  // trip.dispatch — GET /api/van-chuyen/ban-tai-xe); tài xế công ty none (Đợt 6 chỉ mở cho tài xế đối tác — 0053:49); Toàn quyền any (chỉ khung của chính mình).
  "unavailability.self": row("none", "none", "none", "none", "none", "any", "none", "none", "own", "none"),
  // ADR-0051 GB2 (Task A-GB): ghi / bỏ dấu "đã gọi báo khách" giờ hẹn mới của chặng đang trên xe — "đơn của ai người đó lo" (Hiến chương 5.8, ĐP6): Bán hàng
  // CHỈ đơn mình lập hoặc mình đang phụ trách (route truyền cả ownerId lẫn assigned — ctx.isAssigned của người phụ trách ĐƠN); Quản trị, Toàn quyền mọi chặng.
  // Ô riêng (không dùng lại order.trip.edit — một mã một nghĩa, R-K1); bài ghim: không rộng hơn order.trip.edit ở mọi cột.
  "trip.call_ack": row("ownOrAssigned", "none", "any", "none", "none", "any", "none", "none", "none", "none"),
  // ADR-0066 điều 1 (accepted 2026-09-30): hỏi trợ lý AI "Hỗ trợ" cách dùng app — MỌI tài khoản đăng nhập (cả 9 mã quyền). Route POST /api/tro-ly/hoi
  // (module tro-ly, cổng staff). Trợ lý không đọc dữ liệu nghiệp vụ nên ô này không mở gì ngoài kho hướng dẫn (ngoại lệ có tên ở ba bài ghim hàng tài xế / Nhân sự).
  "assistant.ask": row("any", "any", "any", "any", "any", "any", "any", "any", "any", "any", "any"),
  // ADR-0075 điều 7: sổ phiên đăng nhập. Xem phiên của MỌI tài khoản (GET /api/sessions) và gỡ một phiên (POST /api/sessions/:id/revoke) — chỉ Toàn quyền
  // (vai IT mặc định mang Toàn quyền). Toàn quyền gỡ được phiên của Toàn quyền khác (cùng cấp). Lịch sử phiên của CHÍNH MÌNH là tự phục vụ, không qua ô.
  "auth.session.viewAll": chiToanQuyen(),
  "auth.session.revoke": chiToanQuyen(),
  // ADR-0085 Q1 điều 3: đặt chính sách đăng nhập (quyền nào Một máy / Nhiều máy) — chỉ Toàn quyền. Route GET/PUT /api/sessions/policy (+ xem trước) hỏi ô này
  // trong handler; giao diện hỏi đúng ô này (không dùng chung auth.session.viewAll — luật 1.52).
  "auth.session.policy": chiToanQuyen(),
  // ADR-0238 Đ2 (chủ duyệt 2026-12-01): «Xoá» — đưa bản ghi vào Thùng rác: người được Toàn quyền cấp «Quyền xoá» (cột DATA_TRASH) và Toàn quyền; ô thứ hai (phạm vi loại bản ghi) và
  // luật đơn có tiền do MỘT hàm thuần `quyenXoaDon` (src/shared/quyen-xoa.ts) hỏi. «Khôi phục» và trang «Thùng rác»: chỉ Toàn quyền.
  "data.trash": { ...chiToanQuyen(), DATA_TRASH: "any" },
  "data.restore": chiToanQuyen(),
  // Xoá nhiều đơn một lượt (đặc tả 2026-12-05-xoa-nhieu-don, chủ duyệt 5/12): chỉ Toàn quyền. CHỈ SIẾT — mỗi đơn vẫn qua đủ cổng của `data.trash` và `quyenXoaDon`.
  "data.trash.bulk": chiToanQuyen(),
  // ADR-0288 Đ1 (chủ duyệt 2026-12-26: «Toàn quyền hoặc Quản trị», «Mọi đơn kể cả đơn có tiền»): «Xoá hẳn» đơn đang ở «Dữ liệu đã xoá» và xem khối «Đơn hàng» của trang đó.
  // «Khôi phục» và mọi khối khác vẫn hỏi `data.restore`.
  "order.purge": row("none", "none", "any", "none", "none", "any", "none", "none", "none", "none"),
  // ADR-0291 Đ1: «Xoá hẳn» mọi loại khác đơn và xem các khối của chúng ở «Dữ liệu đã xoá» (trừ khối tài khoản). «Khôi phục» vẫn hỏi `data.restore`.
  "data.purge": row("none", "none", "any", "none", "none", "any", "none", "none", "none", "none"),
} as const satisfies Record<string, Row>;

export type OperationCode = keyof typeof MATRIX;

/**
 * ADR-0090 đ0: bốn ô GHI TIỀN mà Quản trị không có (ghim theo văn bản ADR — permissions.test.ts khẳng định ADMIN = none ở cả bốn).
 * "Tài khoản có quyền tiền" = giữ một mã quyền có ô ≠ none ở ít nhất một ô này; danh sách mã SUY từ MATRIX (thêm mã mới giữ ô tiền thì tự nhận).
 * MỘT nguồn cho máy chủ (cổng đặt lại PIN, gán vai/quyền, tạo tài khoản — roles.ts) và giao diện (cờ theo dòng, khoá ô quyền).
 */
export const O_GHI_TIEN = ["ledger.write", "payment.refund", "order.complete", "accounting.entry.mark"] as const satisfies readonly OperationCode[];
export const MA_QUYEN_TIEN: readonly PermissionCode[] = PERMISSION_CODES.filter((p) => O_GHI_TIEN.some((o) => MATRIX[o][p] !== "none"));
export const coQuyenTien = (perms: readonly PermissionCode[]): boolean => perms.some((p) => MA_QUYEN_TIEN.includes(p));

export interface PermissionHolder {
  readonly id: string;
  readonly permissions: readonly PermissionCode[];
}

/**
 * Ngữ cảnh của một thao tác: `ownerId` = người lập đơn; `assigned` = người dùng đang được giao (N2, do gốc lắp ráp tiêm); `quanLyBenDat` = người gọi đang là người quản lý
 * CÓ HIỆU LỰC của bên đặt của đơn (ADR-0213 Đ5, Đ2.8 — gốc lắp ráp tiêm `ctx.laQuanLyCuaBen`, tính mỗi request; route đọc chỉ bật khi đơn đã gửi lên Tour Đảo).
 */
export interface OperationContext {
  readonly ownerId?: string;
  readonly assigned?: boolean;
  readonly quanLyBenDat?: boolean;
  /** ADR-0271 Đ1: người gọi CHÍNH LÀ bên đặt của đơn đã rời nháp (`laBenDatCuaDon`). */
  readonly laBenDat?: boolean;
}

/**
 * ADR-0271 Đ1 mục 2: các ô DUY NHẤT nhận cờ `laBenDat` — bốn ô XEM, chỉ cột Đối tác. KHÔNG có ô gửi đơn, ô ghi nào, hay ảnh biên lai khoản thu.
 * Bài quét src/quan-ly-ben-dat-truyen-co.test.ts ghim danh sách và mọi route xét các ô này phải truyền cờ.
 */
export const O_NHAN_BEN_DAT = ["order.view", "money.view", "order.history.view", "contact.view"] as const satisfies readonly OperationCode[];

/**
 * ADR-0213 Đ5, Đ8.1 (ruling R13 của điều phối, mốc B1 Task 12): các ô DUY NHẤT nhận cờ `quanLyBenDat` — và chỉ ở cột Đối tác, chỉ vế «của mình» (own / own của ownOrAssigned).
 * KHÔNG có `order.modify`, `order.passenger.write`, `dai-ly.nop.ghi`, `ve.cap.send`: người quản lý không sửa, không huỷ đơn đã gửi, không nộp tiền thay, vé giữ cho người lập (ADR-0170 Đ1).
 * Bài quét src/quan-ly-ben-dat-truyen-co.test.ts ghim danh sách (đỏ cả khi thiếu lẫn khi thừa) và mọi route xét các ô này phải truyền cờ.
 */
export const O_NHAN_QUAN_LY_BEN_DAT = [...O_NHAN_BEN_DAT, "order.submit", "dai-ly.nop.xem", "payment.proof.view"] as const satisfies readonly OperationCode[];

/**
 * ADR-0186 Đ1 (đóng HC-5.11): TÁC NHÂN TỰ ĐỘNG — mỗi việc định giờ một mã; không phải tài khoản đăng nhập (không số điện thoại, PIN, phiên). Chỉ năm việc
 * định giờ (và đồng bộ lần đầu) dựng tác nhân — bài src/tac-nhan-tu-dong.test.ts canh chỗ gọi hàm dựng. Dòng nhật ký của tác nhân mang `audit_log.agent_code`.
 * Ngoại lệ có tên (ADR-0257 Đ3): tác nhân mở tài khoản ngay chạy trong lời gọi gửi phiếu — đúng một hàm, đúng một chỗ gọi (bài cùng tệp canh mức hàm).
 */
export const MA_TAC_NHAN = ["DONG_BO_DANH_MUC", "NHAC_HAN_TRA_SAU", "DON_ANH_VE", "DON_PHIEU_DANG_KY", "SOAT_TIEN_HANG_NGAY", "TU_MO_TAI_KHOAN", "TINH_HAN_KHI_DU_VE"] as const;
export type MaTacNhan = (typeof MA_TAC_NHAN)[number];
export const laMaTacNhan = (v: unknown): v is MaTacNhan => typeof v === "string" && (MA_TAC_NHAN as readonly string[]).includes(v);
/** ADR-0186 Đ2: quyền riêng của mỗi tác nhân — đúng ô nó cần. Không bao giờ ô ghi tiền (`O_GHI_TIEN`), không `admin.manage` (bài canh). */
export const QUYEN_TAC_NHAN: Readonly<Record<MaTacNhan, readonly OperationCode[]>> = {
  DONG_BO_DANH_MUC: ["catalog.sync"],
  NHAC_HAN_TRA_SAU: ["credit.due.remind"],
  DON_ANH_VE: ["ve.kho.purge"],
  DON_PHIEU_DANG_KY: ["registration.agent.purge"], // ADR-0208 Đ8 (đợt 1 Task 9): dọn phiếu đăng ký — hết hạn, ẩn danh, xoá kho tệp chờ, xoá mã email cũ
  SOAT_TIEN_HANG_NGAY: ["audit.money.daily"], // Đợt 2 sau kiểm toán (đặc tả 2026-11-16): soát tiền và vé mỗi sáng — chỉ đọc, thư báo khi lệch
  // ADR-0257 Đ1.1, Đ3: ngoại lệ có tên của Đ1 ADR-0186 — tác nhân DUY NHẤT chạy trong một lời gọi công khai (gửi phiếu, src/modules/dang-ky/mo-ngay.ts); không ô tiền
  TU_MO_TAI_KHOAN: ["registration.auto_open"],
  TINH_HAN_KHI_DU_VE: ["credit.due.set_on_tickets"], // ADR-0278 Đ3: lượt Cron chụp hạn trả của đơn duyệt lúc chờ vé — không ô tiền
};
/** Người phát lệnh là tác nhân: không giữ mã quyền nào của người, nên mọi cổng router từ chối nó; `can()` chỉ tra `QUYEN_TAC_NHAN`. */
export interface TacNhan extends PermissionHolder {
  readonly id: MaTacNhan;
  readonly permissions: readonly [];
  readonly tacNhan: MaTacNhan;
}
export function tacNhan(ma: MaTacNhan): TacNhan {
  return Object.freeze({ id: ma, permissions: [] as const, tacNhan: ma });
}
export const laTacNhan = (who: PermissionHolder): who is TacNhan => laMaTacNhan((who as { readonly tacNhan?: unknown }).tacNhan);

/**
 * ADR-0042: Toàn quyền là vai ẩn — người xem không giữ Toàn quyền thấy tài khoản Toàn quyền như Quản trị thường (SUPER_ADMIN → ADMIN,
 * bỏ trùng, giữ thứ tự chuẩn). Chỉ dùng cho dữ liệu TRẢ VỀ người khác xem; không dùng để quyết quyền.
 */
export function quyenHienThi(perms: readonly PermissionCode[], viewerSeesHidden: boolean): PermissionCode[] {
  if (viewerSeesHidden) return PERMISSION_CODES.filter((p) => perms.includes(p));
  const set = new Set<PermissionCode>(perms.map((p) => (p === "SUPER_ADMIN" ? "ADMIN" : p)));
  return PERMISSION_CODES.filter((p) => set.has(p));
}

export const hasPermission = (who: { readonly permissions: readonly PermissionCode[] }, code: PermissionCode): boolean => who.permissions.includes(code);

function allows(scope: Scope | undefined, whoId: string, ctx: OperationContext, ma: PermissionCode, op: OperationCode): boolean {
  // ADR-0213 Đ5: vế «của mình» = mình lập HOẶC (cờ người quản lý bên đặt VÀ đang xét cột Đối tác VÀ ô thuộc danh sách R13). Định nghĩa viết MỘT lần ở đây.
  const own = (ctx.ownerId !== undefined && ctx.ownerId === whoId)
    || (ma === "PARTNER" && ((ctx.quanLyBenDat ? O_NHAN_QUAN_LY_BEN_DAT : ctx.laBenDat ? O_NHAN_BEN_DAT : []) as readonly string[]).includes(op)); // ADR-0271 Đ1
  switch (scope) {
    case "any":
      return true;
    case "own":
      return own;
    case "assigned":
      return ctx.assigned === true;
    case "ownOrAssigned":
      return own || ctx.assigned === true;
    default:
      return false;
  }
}

/** Người dùng được làm thao tác `op` không — hợp các ô của mọi quyền họ có. Thao tác lạ → false. */
export function can(who: PermissionHolder, op: OperationCode, ctx: OperationContext = {}): boolean {
  const cells = (MATRIX as Record<string, Row | undefined>)[op];
  if (!cells) return false;
  if (laTacNhan(who)) return QUYEN_TAC_NHAN[who.tacNhan].includes(op); // ADR-0186 Đ2: tác nhân chỉ có ô của nó, không xét phạm vi người
  return who.permissions.some((p) => allows(cells[p], who.id, ctx, p, op));
}

/**
 * ADR-0019: CỔNG của router = danh sách mã quyền KHAI TƯỜNG MINH (không suy từ ô nào). Cổng chỉ LỌC THÔ; mỗi route sau cổng vẫn phải gọi `can()`
 * trong thân xử lý (hàng rào 2). Đổi danh sách = sửa `src/shared/cong-quyen.test.ts` trong cùng commit.
 */
export const ADMIN_GATE = ["ADMIN", "SUPER_ADMIN"] as const satisfies readonly PermissionCode[];
/**
 * ADR-0071 điều 1b: Quản lý tài khoản (`GET|POST /api/staff`, `GET /api/staff/ho-so-khop`, `PATCH /api/staff/:id`, `GET|PUT /api/staff/:id/roles`,
 * `PUT /api/staff/:id/permissions`) — Quản trị, Toàn quyền, Nhân sự. Mỗi mã ở đây phải có `account.view` ≠ none (bài đối chiếu ở cong-quyen.test.ts). Route hỗ
 * trợ đăng nhập (reset-pin, unlock, passkeys) GIỮ cổng "admin": Nhân sự không qua.
 */
export const ACCOUNTS_GATE = ["ADMIN", "SUPER_ADMIN", "HR"] as const satisfies readonly PermissionCode[];
/**
 * Văn phòng: Hồ sơ, danh mục `GET /api/catalog`, danh sách người được giao. KHÔNG gồm FIELD (Q3 của chủ dự án): hướng dẫn viên chỉ xem đơn mình phụ
 * trách và hàng chờ (ADR-0030 S23-1/S23-5 — ADR-0017 "FIELD xem mọi đơn" không thi công nguyên dạng).
 */
export const OFFICE_GATE = ["SALES", "ACCOUNTING", "ADMIN", "SUPER_ADMIN"] as const satisfies readonly PermissionCode[];
/**
 * Màn đơn: `/api/orders*`, Trang chủ, người phụ trách của đơn. Mỗi mã ở đây phải có `order.view` ≠ none (bài kiểm đối chiếu). FIELD vào cổng này từ ADR-0030
 * S23-5 (sửa ADR-0019 điều 1), CÙNG lần phát hành với nhánh lọc thứ ba của `GET /api/orders` và chi tiết 404 (S23-4) — mọi route sau cổng tự hỏi `can()`.
 */
export const ORDERS_GATE = ["SALES", "ACCOUNTING", "ADMIN", "FIELD", "PARTNER", "SUPER_ADMIN", "INTERN"] as const satisfies readonly PermissionCode[];

const holdsAny = (who: { readonly permissions: readonly PermissionCode[] }, gate: readonly PermissionCode[]): boolean => who.permissions.some((p) => gate.includes(p));
export const passesAdminGate = (who: PermissionHolder): boolean => holdsAny(who, ADMIN_GATE);
/** Qua cổng "accounts" (Quản lý tài khoản — ADR-0071). Mỗi route sau cổng vẫn tự hỏi `can(account.*)`. */
export const passesAccountsGate = (who: PermissionHolder): boolean => holdsAny(who, ACCOUNTS_GATE);
/** Qua cổng "office" (vào Hồ sơ…). KHÔNG dùng để hiện Trang chủ/Đơn hàng — dùng `seesAllOrders`. */
export const isOffice = (who: PermissionHolder): boolean => holdsAny(who, OFFICE_GATE);
/**
 * ADR-0169 Đ4: dùng được màn hẹp Dịch vụ & giá. Cổng office vẫn là điều kiện: mã SALES_MANAGER KHÔNG vào cổng (cổng này còn mở Danh bạ, tin đơn), nên tài khoản bị bớt tay SALES không dùng được.
 * ADR-0229 (chủ dự án 2026-11-23, nguyên văn «duyệt cả ba theo khuyến nghị» — câu 1: mở màn hẹp cho người giữ ô đặt giá mùa vụ): thêm người giữ `catalog.seasonal.write` (Kế toán) —
 * họ chỉ thấy nút Giá mùa vụ; nút Ngừng bán / Cần kiểm vé trên màn vẫn theo ô riêng (`catalog.hidden.write`, `catalog.confirm_flag.write`), route của chúng vẫn tự hỏi ô.
 * ADR-0266 Đ3 mục 1: thêm `catalog.price_policy.write` cho đủ nghĩa — cùng hàng với ô mùa vụ nên tập người vào được không đổi.
 */
export const dungManHepDichVu = (who: PermissionHolder): boolean =>
  (can(who, "catalog.hidden.write") || can(who, "catalog.seasonal.write") || can(who, "catalog.price_policy.write")) && isOffice(who) && !holdsPartner(who);
/** Qua cổng "orders". Mỗi route đơn vẫn tự gọi `can()` để kiểm phạm vi. */
export const canAccessOrders = (who: PermissionHolder): boolean => holdsAny(who, ORDERS_GATE);
/** Xem được MỌI đơn (không ngữ cảnh): hiện Trang chủ, mục "Đơn hàng", ô tìm đơn; `homeRedirect` giữ người này ở Trang chủ. Là câu hỏi của BẢNG, không phải cổng. */
export const seesAllOrders = (who: PermissionHolder): boolean => can(who, "order.view");
/**
 * CHỈ xem được đơn mình ĐANG PHỤ TRÁCH (ADR-0030 S23-4): mọi ô `order.view` của các quyền người đó là `none` hoặc `assigned`, và có ít nhất một `assigned`
 * (hôm nay: đúng tài khoản chỉ-FIELD). Chi tiết đơn không được xem trả 404 CHO NGƯỜI NÀY (như đơn không tồn tại — hướng dẫn viên không dò được đơn của người
 * khác); người có ô `own` (Đối tác, Thực tập) hay `any` vẫn nhận 403 như cũ (Review Focus 2). Câu hỏi của BẢNG, không phải cổng.
 */
export const seesOnlyAssignedOrders = (who: Pick<PermissionHolder, "permissions">): boolean => {
  const cells = who.permissions.map((p) => MATRIX["order.view"][p]);
  return cells.some((c) => c === "assigned") && cells.every((c) => c === "none" || c === "assigned");
};

/**
 * Tài khoản CÓ quyền Đối tác (`PARTNER`), kể cả khi kèm quyền khác — chủ dự án chốt 2026-09-26: "Có quyền Đối tác là áp". Đường quản trị cũ
 * (`POST /api/staff` không kèm vai, `PUT /api/staff/:id/permissions`) vẫn gán được PARTNER cùng quyền nội bộ mà luật LC-1 của mô hình vai không
 * chạy; nếu chỉ xét "mọi quyền đều là PARTNER" thì tài khoản lai lọt R2/R3 (người kiểm độc lập chứng minh 26/9: PARTNER+FIELD lập đơn 1đ → 201).
 * Chỉ xét MÃ QUYỀN, không xét vai hồ sơ (vai hồ sơ không bao giờ là điều kiện — `src/CLAUDE.md`).
 * Dùng ở máy chủ (`orders/price-guards.ts`: R2 đơn giá = giá danh mục, R3 trần giảm giá) và ở form lập đơn (khoá ô đơn giá, ô giảm giá).
 */
export const holdsPartner = (who: Pick<PermissionHolder, "permissions">): boolean => who.permissions.includes("PARTNER");

/** Tài khoản CÓ quyền Thực tập (`INTERN`), kể cả khi kèm quyền khác. Chỉ xét MÃ QUYỀN. */
export const holdsIntern = (who: Pick<PermissionHolder, "permissions">): boolean => who.permissions.includes("INTERN");

/**
 * Tài khoản phải dùng GIÁ DANH MỤC, không giảm giá — luật giá R2 (đơn giá mọi dòng = giá danh mục) và R3 (giảm giá cấp đơn ≤ trần) của ADR-0027 Đ2,
 * áp ở ba cổng (lập đơn, sửa nháp, xác nhận). Gồm tài khoản có quyền Đối tác (`holdsPartner`) VÀ tài khoản có quyền Thực tập (`holdsIntern`, ADR-0100:
 * chủ dự án 2026-10-03 "Thực tập như Đối tác, chỉ giá danh mục, không giảm"). "Có quyền … là áp" — kể cả khi kèm quyền nội bộ khác, để không có đường
 * lách bằng gán thêm quyền. Chỉ mở rộng luật GIÁ: `holdsPartner` giữ nguyên nghĩa cho R1 (nhập tay), DTO thương mại hẹp, Nhật ký… Chỉ xét MÃ QUYỀN.
 * Dùng ở máy chủ (`orders/price-guards.ts` → `priceGuard` và nhánh xác nhận) và ở form lập đơn (khoá ô đơn giá, ô giảm giá) — MỘT định nghĩa.
 */
export const chiGiaDanhMuc = (who: Pick<PermissionHolder, "permissions">): boolean => holdsPartner(who) || holdsIntern(who);
