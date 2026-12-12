// QUYỀN XOÁ (ADR-0238 Đ3, Đ4): MỘT hàm thuần cho mọi route xoá của một loại bản ghi — có tên trong `GUARDS` của tests/audit/gom-route.mjs (luật ROUTE_XOA của src/route-write-guard.test.ts: mọi route
// đường kết thúc `/xoa` phải hỏi hàm `quyenXoa…` và dùng kết quả). Giao diện ẩn / hiện nút bằng CHÍNH hàm này; máy chủ luôn hỏi lại.
// Đợt 1 Phần 1: chỉ đơn hàng. Hồ sơ, tài khoản, cấu hình (Phần 2) thêm hàm `quyenXoa<Loại>` cạnh hàm này.
// Bốn điều kiện của Đ3: (i) ô `data.trash`; (ii) ô quản lý loại bản ghi, ĐÚNG phạm vi — hai lần hỏi cùng một bảng quyền; (iii), (iv) điều kiện dữ liệu của ADR-0164 Đ2 (khách trên
// chuyến, vé đã cấp) do route xét SAU hàm này vì cần đọc CSDL; luật «đơn đã có tiền chỉ Toàn quyền» (Đ4) xét ở đây, «là Toàn quyền» = có ô `data.restore` (không viết cứng mã).
// Thuần, không I/O. Import kèm đuôi .ts. Test cạnh tệp: quyen-xoa.test.ts.
import { can, holdsPartner, type PermissionCode, type PermissionHolder } from "./permissions.ts";
import { canManageAccount, chamTaiKhoanTienDuoc, TIEN_CHI_TOAN_QUYEN_MESSAGE } from "./roles.ts";

export type MaTuChoiXoa =
  | "khong_co_quyen_xoa" | "ngoai_pham_vi" | "don_co_tien"
  | "la_cong_ty_chu" | "ho_so_gan_tai_khoan" | "ho_so_da_gop" | "chinh_minh" | "tai_khoan_cap_tren" | "tai_khoan_giu_tien";
export type KetQuaQuyenXoa = { duoc: true } | { duoc: false; ma: MaTuChoiXoa };

/** Câu «ngoài phạm vi» theo loại bản ghi. Chữ của «don» giữ NGUYÊN như hôm nay (màn đơn). Chữ «ho_so», «tai_khoan» và các câu mã mới bên dưới: CHỜ CHỦ CHỌN, đã khai bảng tham chiếu (khái niệm «Câu báo của lệnh Xoá và Khôi phục hồ sơ, tài khoản», trạng thái «chờ chọn»). */
export const CAU_NGOAI_PHAM_VI_THEO_LOAI = {
  don: "Đơn này ngoài phạm vi bạn được xoá: bạn chỉ xoá được đơn mình được sửa.",
  ho_so: "Bạn không được sửa hồ sơ này nên cũng không xoá được hồ sơ này.",
  tai_khoan: "Bạn không được sửa tài khoản này nên cũng không xoá được tài khoản này.",
  // ADR-0238 Phần 3 (Task 2) — CHỜ CHỦ CHỌN, khai bảng tham chiếu («Câu báo của lệnh Xoá và Khôi phục dịch vụ»).
  dich_vu: "Bạn không ngừng bán được dịch vụ nên cũng không xoá được dịch vụ.",
  // ADR-0238 Phần 3 (Task 3) — MỘT câu cho ba loại của bảng hoa hồng (vai trò, cấp độ đại lý, mức). CHỜ CHỦ CHỌN, khai bảng tham chiếu («Câu báo của lệnh Xoá và Khôi phục vai trò, cấp độ đại lý, mức hoa hồng»).
  hoa_hong: "Bạn không sửa được bảng hoa hồng nên cũng không xoá được vai trò, cấp độ đại lý hay mức hoa hồng.",
  // ADR-0247 Đ2 — CHỜ CHỦ CHỌN (AI viết 2026-12-08), gói GHÉP khai bảng tham chiếu. Giấy tờ của hồ sơ: MỘT câu cho cả thiếu ô ghi giấy tờ lẫn luật cấp bậc tài khoản — đúng như cửa sửa
  // giấy tờ hôm nay trả cùng một câu 403 cho hai trường hợp.
  xe: "Bạn không sửa được xe và giấy tờ xe nên cũng không xoá được.",
  giay_to_ho_so: "Bạn không sửa được giấy tờ của hồ sơ này nên cũng không xoá được.",
  dia_diem: "Bạn không sửa được địa điểm nên cũng không xoá được địa điểm.",
  // ADR-0264 Đ2 — CHỜ CHỦ CHỌN (AI viết 2026-12-10), khai bảng tham chiếu.
  phieu_dang_ky: "Bạn không xác minh hay duyệt phiếu đăng ký nên cũng không xoá được phiếu.",
  // ADR-0267 Đ2 (bản một) — CHỜ CHỦ CHỌN (AI viết 2026-12-12), khai bảng tham chiếu.
  chuyen_xe: "Bạn không điều phối được chuyến xe nên cũng không xoá được chuyến xe.",
  diem_den: "Bạn không sửa được điểm đến nên cũng không xoá được điểm đến.",
  khu_vuc: "Bạn không sửa được khu vực nên cũng không xoá được khu vực.",
  nhom_dich_vu: "Bạn không sửa được nhóm dịch vụ nên cũng không xoá được nhóm dịch vụ.",
  dac_diem: "Bạn không sửa được đặc điểm dịch vụ nên cũng không xoá được đặc điểm.",
} as const;

/** Câu từ chối nói rõ lý do (tiêu chí 6) — một nguồn cho máy chủ (403) và giao diện (hộp báo). Tên «Quyền xoá», «Toàn quyền» theo bảng tham chiếu (ADR-0238 «Tên gọi», C4). */
export const CAU_TU_CHOI_XOA: Readonly<Record<MaTuChoiXoa, string>> = {
  khong_co_quyen_xoa: "Bạn chưa có «Quyền xoá». Chỉ Quản trị hệ thống cấp được quyền này.",
  ngoai_pham_vi: CAU_NGOAI_PHAM_VI_THEO_LOAI.don, // giữ chữ ký cũ cho các nơi đang dùng cho đơn; loại khác dùng CAU_NGOAI_PHAM_VI_THEO_LOAI
  don_co_tien: "Đơn đã có tiền nên chỉ Quản trị hệ thống xoá được. Hãy nhờ Quản trị hệ thống.",
  la_cong_ty_chu: "Đây là hồ sơ công ty chủ của Nền tảng nên không xoá được.",
  ho_so_gan_tai_khoan: "Hồ sơ này đang gắn với một tài khoản. Hãy xoá tài khoản, không xoá riêng hồ sơ.",
  ho_so_da_gop: "Hồ sơ này đã được gộp vào hồ sơ khác nên không xoá riêng được.",
  chinh_minh: "Bạn không tự xoá được tài khoản của chính mình.",
  tai_khoan_cap_tren: "Tài khoản này ở cấp cao hơn quyền của bạn nên chỉ Quản trị hệ thống xoá được.",
  tai_khoan_giu_tien: TIEN_CHI_TOAN_QUYEN_MESSAGE, // nguyên văn ADR-0090 đ1
};

/** Chọn câu từ chối cho một loại bản ghi: chỉ «ngoai_pham_vi» khác nhau theo loại. */
export const cauTuChoiXoa = (ma: MaTuChoiXoa, loai: keyof typeof CAU_NGOAI_PHAM_VI_THEO_LOAI): string => (ma === "ngoai_pham_vi" ? CAU_NGOAI_PHAM_VI_THEO_LOAI[loai] : CAU_TU_CHOI_XOA[ma]);

/**
 * Đ4: luật «đơn đã có tiền chỉ Toàn quyền xoá» ÁP cho người này (không có ô `data.restore`). MỘT định nghĩa cho `quyenXoaDon` và cho route Xoá (thêm câu gác tiền vào lô đúng khi luật áp —
 * vòng sửa 1, I-1, đóng rủi ro M19).
 */
export const luatDonCoTienApCho = (who: PermissionHolder): boolean => !can(who, "data.restore");

/**
 * Người gọi có được đưa đơn vào Thùng rác không. `ownerId` = người lập (`orders.staff_id`); `assigned` = đang là người phụ trách đơn (`ctx.isAssigned` — Bán hàng phụ trách KHÔNG tính:
 * ô `order.modify` không thuộc danh sách trắng ADR-0142); `coTien` = đơn đã từng có dòng tiền (billing) hoặc lời khai đặt cọc > 0 — đọc lỗi thì route truyền `true` (từ chối kín).
 * Thứ tự xét CỐ ĐỊNH: `data.trash` → `order.modify` đúng phạm vi → `coTien && !data.restore`.
 */
export function quyenXoaDon(who: PermissionHolder, don: { ownerId: string; assigned: boolean; coTien: boolean }): KetQuaQuyenXoa {
  if (!can(who, "data.trash")) return { duoc: false, ma: "khong_co_quyen_xoa" };
  if (!can(who, "order.modify", { ownerId: don.ownerId, assigned: don.assigned })) return { duoc: false, ma: "ngoai_pham_vi" };
  if (don.coTien && luatDonCoTienApCho(who)) return { duoc: false, ma: "don_co_tien" };
  return { duoc: true };
}

/**
 * Hồ sơ KHÔNG gắn tài khoản (ADR-0238 Phần 2, Đ3). Thứ tự xét CỐ ĐỊNH: `data.trash` → `party.write` → công ty chủ → gắn tài khoản → đã gộp.
 * Các cờ do route đọc CSDL rồi truyền vào (đọc lỗi thì truyền `true` — từ chối kín). Điều kiện dữ liệu khác (đơn chưa xoá, số dư…) xét SAU hàm này ở module.
 */
export function quyenXoaHoSo(who: PermissionHolder, hs: { ganTaiKhoan: boolean; congTyChu: boolean; daGop: boolean }): KetQuaQuyenXoa {
  if (!can(who, "data.trash")) return { duoc: false, ma: "khong_co_quyen_xoa" };
  if (!can(who, "party.write")) return { duoc: false, ma: "ngoai_pham_vi" };
  if (hs.congTyChu) return { duoc: false, ma: "la_cong_ty_chu" };
  if (hs.ganTaiKhoan) return { duoc: false, ma: "ho_so_gan_tai_khoan" };
  if (hs.daGop) return { duoc: false, ma: "ho_so_da_gop" };
  return { duoc: true };
}

/**
 * Tài khoản (ADR-0238 Phần 2, Đ3). Thứ tự xét CỐ ĐỊNH: `data.trash` → `account.edit` → chính mình → `canManageAccount` (cấp bậc) → `chamTaiKhoanTienDuoc` (ADR-0090 đ1).
 * «Toàn quyền cuối cùng» KHÔNG xét ở đây: đó là câu gác trong lô ghi (cần đọc CSDL).
 */
export function quyenXoaTaiKhoan(who: PermissionHolder & { id: string }, tk: { id: string; permissions: readonly PermissionCode[] }): KetQuaQuyenXoa {
  if (!can(who, "data.trash")) return { duoc: false, ma: "khong_co_quyen_xoa" };
  if (!can(who, "account.edit")) return { duoc: false, ma: "ngoai_pham_vi" };
  if (who.id === tk.id) return { duoc: false, ma: "chinh_minh" };
  if (!canManageAccount(who.permissions, tk.permissions)) return { duoc: false, ma: "tai_khoan_cap_tren" };
  if (!chamTaiKhoanTienDuoc(who, tk)) return { duoc: false, ma: "tai_khoan_giu_tien" };
  return { duoc: true };
}

/**
 * Dịch vụ (ADR-0238 Phần 3, Task 2; Đ3 bảng: ô (ii) là ô của nút «Ngừng bán» `catalog.hidden.write` — Quản lý bán hàng, Quản trị, Toàn quyền). Thứ tự xét CỐ ĐỊNH: `data.trash` →
 * `catalog.hidden.write` → tài khoản giữ quyền Đối tác (kể cả lai) bị từ chối như mọi route cấu hình hôm nay (`holdsPartner`, kiểm kê mục 4). Điều kiện dữ liệu (đã ngừng bán, không còn gì
 * đang áp) do route xét SAU hàm này (cần đọc CSDL).
 */
export function quyenXoaDichVu(who: PermissionHolder): KetQuaQuyenXoa {
  if (!can(who, "data.trash")) return { duoc: false, ma: "khong_co_quyen_xoa" };
  if (!can(who, "catalog.hidden.write") || holdsPartner(who)) return { duoc: false, ma: "ngoai_pham_vi" };
  return { duoc: true };
}

/**
 * Vai trò (loại đối tác), cấp độ đại lý, mức hoa hồng (ADR-0238 Phần 3, Task 3; Đ3 bảng: ô (ii) là ô sửa bảng hoa hồng `partner.commission.write` — Kế toán, Quản trị, Toàn quyền; Quản lý bán
 * hàng không có ⇒ ngoài phạm vi). Thứ tự xét CỐ ĐỊNH: `data.trash` → `partner.commission.write` → tài khoản giữ quyền Đối tác (kể cả lai) bị từ chối như mọi route bảng hoa hồng hôm nay
 * (`holdsPartner`, kiểm kê mục 4). Điều kiện dữ liệu (đã tắt / đã khoá / đã ngừng, không còn gì đang áp) do route xét SAU hàm này (cần đọc CSDL).
 */
export function quyenXoaCauHinhHoaHong(who: PermissionHolder): KetQuaQuyenXoa {
  if (!can(who, "data.trash")) return { duoc: false, ma: "khong_co_quyen_xoa" };
  if (!can(who, "partner.commission.write") || holdsPartner(who)) return { duoc: false, ma: "ngoai_pham_vi" };
  return { duoc: true };
}

// ---- ADR-0247 Đ2: xe, giấy tờ xe, giấy tờ của hồ sơ (người, tổ chức), địa điểm. «Đủ cả hai, hỏi cùng một bảng quyền»: ô `data.trash` VÀ ô sửa của loại đó — KHÔNG thêm ô nào vào bản đồ
// quyền. Hôm nay cả ba ô sửa đều chỉ Quản trị và Quản trị hệ thống giữ ⇒ Kế toán, Quản lý bán hàng có «Quyền xoá» vẫn «ngoài phạm vi» (tiêu chí nghiệm thu 5). Không thêm điều kiện nào
// mà cửa sửa hôm nay không có (không `holdsPartner`). Điều kiện dữ liệu (còn chuyến, còn chặng, dòng đã có dòng gia hạn, đã ẩn danh…) do route xét SAU hàm này vì cần đọc CSDL. ----
/** Xe. Thứ tự xét CỐ ĐỊNH: `data.trash` → `vehicle.manage`. */
export function quyenXoaXe(who: PermissionHolder): KetQuaQuyenXoa {
  if (!can(who, "data.trash")) return { duoc: false, ma: "khong_co_quyen_xoa" };
  if (!can(who, "vehicle.manage")) return { duoc: false, ma: "ngoai_pham_vi" };
  return { duoc: true };
}
/** Giấy tờ của xe: cùng ô với xe (`vehicle.manage` — ô của các cửa thêm, gia hạn, sửa sai giấy tờ xe hôm nay). Hàm riêng để hai loại tách luật được về sau. */
export function quyenXoaGiayToXe(who: PermissionHolder): KetQuaQuyenXoa {
  return quyenXoaXe(who);
}
/**
 * Tài khoản gắn với hồ sơ mang giấy tờ — nhận thẳng kết quả `ctx.partyAccount` (`linked` = hồ sơ có tài khoản; `manageable` = người gọi quản lý được tài khoản đó theo cấp bậc). Hồ sơ
 * không gắn tài khoản thì luật cấp bậc không áp. Gắn tài khoản mà thiếu `manageable` ⇒ coi như không quản lý được (từ chối kín).
 */
export interface TaiKhoanCuaHoSo { linked: boolean; manageable?: boolean }
const quyenXoaGiayToHoSo = (who: PermissionHolder, tk: TaiKhoanCuaHoSo): KetQuaQuyenXoa => {
  if (!can(who, "data.trash")) return { duoc: false, ma: "khong_co_quyen_xoa" };
  if (!can(who, "party.document.write") || (tk.linked && tk.manageable !== true)) return { duoc: false, ma: "ngoai_pham_vi" };
  return { duoc: true };
};
/** Giấy tờ của hồ sơ là NGƯỜI. Thứ tự xét CỐ ĐỊNH: `data.trash` → `party.document.write` → luật cấp bậc tài khoản (như cửa sửa giấy tờ hôm nay: Quản trị không ghi giấy tờ của tài khoản cấp trên). */
export function quyenXoaGiayToNguoi(who: PermissionHolder, tk: TaiKhoanCuaHoSo): KetQuaQuyenXoa {
  return quyenXoaGiayToHoSo(who, tk);
}
/** Giấy tờ của hồ sơ là TỔ CHỨC: cùng luật với giấy tờ của người (dùng chung màn — ADR-0247 «Điều AI tự quyết»). Hàm riêng để hai loại tách luật được về sau. */
export function quyenXoaGiayToToChuc(who: PermissionHolder, tk: TaiKhoanCuaHoSo): KetQuaQuyenXoa {
  return quyenXoaGiayToHoSo(who, tk);
}
/** Địa điểm. Thứ tự xét CỐ ĐỊNH: `data.trash` → `admin.manage` (ô của cửa thêm / sửa địa điểm hôm nay). */
export function quyenXoaDiaDiem(who: PermissionHolder): KetQuaQuyenXoa {
  if (!can(who, "data.trash")) return { duoc: false, ma: "khong_co_quyen_xoa" };
  if (!can(who, "admin.manage")) return { duoc: false, ma: "ngoai_pham_vi" };
  return { duoc: true };
}

/**
 * Phiếu đăng ký (ADR-0264 Đ2 mục 2). Thứ tự xét CỐ ĐỊNH: `data.trash` → làm được một bước của hàng chờ (xác minh = registration.verify + party.view; duyệt = registration.approve —
 * ADR-0219). «Phiếu này có ở hàng chờ của người gọi và trạng thái nào xoá được» do route xét SAU hàm này (`xoaPhieuDuocTheoTrangThai`, câu đọc hàng chờ) vì cần đọc CSDL. Phiếu đã có tài
 * khoản còn qua `quyenXoaTaiKhoan` trong lô Xoá tài khoản.
 */
export function quyenXoaPhieuDangKy(who: PermissionHolder): KetQuaQuyenXoa {
  if (!can(who, "data.trash")) return { duoc: false, ma: "khong_co_quyen_xoa" };
  if (!((can(who, "registration.verify") && can(who, "party.view")) || can(who, "registration.approve"))) return { duoc: false, ma: "ngoai_pham_vi" };
  return { duoc: true };
}

// ---- ADR-0267 Đ2 (bản một; kế hoạch docs/superpowers/plans/2026-12-11-phu-not-nut-xoa-ban-mot.md mục B): năm loại, mỗi loại «đủ cả hai» — ô `data.trash` VÀ ô sửa của CHÍNH loại đó
// hôm nay. KHÔNG thêm ô, không đổi giá trị ô nào. Điều kiện dữ liệu (chuyến chưa huỷ, còn vướng…) do route xét SAU hàm này vì cần đọc CSDL. ----
const quyenXoaTheoO = (who: PermissionHolder, o: "trip.dispatch" | "settings.ops" | "admin.manage"): KetQuaQuyenXoa => {
  if (!can(who, "data.trash")) return { duoc: false, ma: "khong_co_quyen_xoa" };
  if (!can(who, o)) return { duoc: false, ma: "ngoai_pham_vi" };
  return { duoc: true };
};
/** Chuyến xe. Thứ tự xét CỐ ĐỊNH: `data.trash` → `trip.dispatch` (ô của mọi lệnh điều phối, kể cả huỷ chuyến — Bán hàng, Quản trị, Quản trị hệ thống). */
export function quyenXoaChuyenXe(who: PermissionHolder): KetQuaQuyenXoa {
  return quyenXoaTheoO(who, "trip.dispatch");
}
/** Điểm đến. Thứ tự xét CỐ ĐỊNH: `data.trash` → `settings.ops` (ô của ba cửa quản điểm đến hôm nay — chỉ Quản trị hệ thống; ADR-0267 «Hệ quả»: Quản trị không xoá được điểm đến). */
export function quyenXoaDiemDen(who: PermissionHolder): KetQuaQuyenXoa {
  return quyenXoaTheoO(who, "settings.ops");
}
/** Khu vực địa điểm. Thứ tự xét CỐ ĐỊNH: `data.trash` → `admin.manage` (ô của cửa thêm / sửa khu vực hôm nay). */
export function quyenXoaKhuVuc(who: PermissionHolder): KetQuaQuyenXoa {
  return quyenXoaTheoO(who, "admin.manage");
}
/** Nhóm dịch vụ. Thứ tự xét CỐ ĐỊNH: `data.trash` → `admin.manage` (ô của cửa thêm / sửa nhóm hôm nay). */
export function quyenXoaNhomDichVu(who: PermissionHolder): KetQuaQuyenXoa {
  return quyenXoaTheoO(who, "admin.manage");
}
/** Đặc điểm dịch vụ. Thứ tự xét CỐ ĐỊNH: `data.trash` → `admin.manage` VÀ không giữ quyền Đối tác (đúng cửa định nghĩa đặc điểm hôm nay — `holdsPartner`). */
export function quyenXoaDacDiem(who: PermissionHolder): KetQuaQuyenXoa {
  if (!can(who, "data.trash")) return { duoc: false, ma: "khong_co_quyen_xoa" };
  if (!can(who, "admin.manage") || holdsPartner(who)) return { duoc: false, ma: "ngoai_pham_vi" };
  return { duoc: true };
}
