import assert from "node:assert/strict";
import { test } from "node:test";
import { can } from "./shared/permissions.ts";
import { PERMISSION_CODES, type PermissionCode } from "./shared/permissions.ts";
import { THANH_BEN, TRANG, coHien, demMucHienSan, thanhBen, thietLapMoSan, type KhoaTrang } from "./shared/muc-giao-dien.ts";

// Mọi trang có mặt ở thanh bên TRƯỚC khi đổi (cây 14/10) — lối vào không được mất. «Tạo đơn» đã BỎ khỏi thanh bên (Đợt 0, 7/16): nút đó nằm ở thanh trên và tab (THANH_TREN, THANH_TAB).
const TRANG_THANH_BEN_CU: readonly KhoaTrang[] = [
  "trangChu", "donHang", "danhBa", "dichVu", "taiKhoan", "phien", "diaDiem", "loaiGiayToNguoi", "dieuPhoi", "xeDangChay", "deNghi",
  "bangGiaXe", "bangKeXe", "xe", "lichXeBan", "sapHetHan", "loaiGiayToXe", "chinhSachDieuPhoi", "lyDoDieuPhoi", "khoaThang", "dieuChinhCongNo",
  "hoaHong", "nguoiBan", "nhatKy", "guiThongBao", "troLy", "giaoDien", "trangTaiXe", "cuoc", "ban", "toi", "gopY", "troGiup",
  // Thêm sau ảnh chụp 14/10 (trang mới, có chủ đích): sổ đại lý đợt 2 Task 12 — «Chụp bù mức» (ô order.terms.override, không Đối tác).
  "chupBu",
  // Phiếu đăng ký đối tác (ADR-0219 Đ3, 18/11): hàng chờ rời trang Quản lý tài khoản — ô registration.queue.view (Quản lý bán hàng, Quản trị, Nhân sự, Toàn quyền).
  "phieuDangKy",
  // Sổ công nợ theo đối tác (kế hoạch 2026-10-24 P1, 25/10): ô ledger.view không ngữ cảnh.
  "soCongNo",
  // Luật bán theo loại đối tác (ADR-0146 Đ5; kế hoạch 2026-10-30 T11, 30/10): ô sales.block.write, không Đối tác.
  "luatBan",
  // Đặc điểm dịch vụ (ADR-0152 Đ3, Đ5; T12, 30/10): catalog.attribute.assign hoặc admin.manage, không Đối tác.
  "dacDiem",
  // Kho vé điện tử (ADR-0153 Đ3; Task 9a, 1/11): ô ve.kho.manage (Bán hàng, Quản trị, Toàn quyền), không Đối tác.
  "veKho",
  // Cài đặt vé điện tử (ADR-0156 Đ3, 2/11): ô settings.ops, chỉ Toàn quyền.
  "veCaiDat",
  // Giới hạn nhập hoa hồng (ADR-0161 Đ3, 3/11): ô settings.ops, chỉ Toàn quyền, không Đối tác.
  "hoaHongGioiHan",
  // Màn «Cấp độ đại lý» (đặc tả 2026-11-04-man-cap-dai-ly): ô partner.commission.write, không Đối tác.
  "capDaiLy",
  // Màn «Phí đưa đón» (kế hoạch Phí đưa đón, Đợt B Task 8): ô admin.manage (Quản trị, Toàn quyền).
  "phiDon",
  // Hạn mức trả sau (ADR-0168): ô credit.limit.view, không Đối tác (Kế toán, Toàn quyền).
  "hanMucTraSau",
  // Đối chiếu vé (ADR-0175 §2.7, 9/11): cổng office + ô ve.doi-chieu.view (Kế toán, Quản trị, Toàn quyền, Quản lý bán hàng); lối vào ở THIẾT LẬP.
  "veDoiChieu",
  // Cài đặt lập đơn (đặc tả 2026-11-26 menu Thiết lập, câu 3; 30/11): ô settings.ops, chỉ Toàn quyền — mười một công tắc lập đơn rời trang Tôi.
  "caiDatLapDon",
  // Dữ liệu đã xoá, tên cũ «Thùng rác» (ADR-0238 Đ6, ADR-0240 Đ4): ô data.restore, chỉ Toàn quyền — nhóm Thiết lập › Tài khoản & an toàn.
  "thungRac",
  // Điểm đến (ADR-0253 Đ1.4, chủ duyệt 9/12/2026): ô settings.ops, chỉ Quản trị hệ thống — nhóm Thiết lập › Hệ thống.
  "diemDen",
];
const holder = (permissions: readonly PermissionCode[]) => ({ id: "x", permissions });

/** Khoá trang còn tới được từ thanh bên mới: mục hiện + mọi khoá trong `gom` của mục hiện. */
function toiDuoc(permissions: readonly PermissionCode[]): Set<KhoaTrang> {
  const out = new Set<KhoaTrang>();
  for (const c of THANH_BEN) {
    if (!coHien(c, { staff: holder(permissions) })) continue;
    out.add(c.trang);
    for (const k of ("gom" in c ? c.gom : []) as readonly KhoaTrang[]) out.add(k);
  }
  return out;
}

// Bài này kiểm: bảng thanh bên (kể cả `gom`) khớp với điều kiện hiện của TRANG — không mất lối vào và không có mục dẫn tới trang mà người đó không thấy.
// Nó so với `TRANG[k].hien` HIỆN TẠI nên KHÔNG bắt được việc nới điều kiện hiện của một trang: bảo đảm "không thấy thêm so với trước" do ảnh chụp
// src/muc-giao-dien-hien-trang.json bắt (ai chụp lại phải đọc phần thay đổi). Không đóng băng mặt nạ cũ.
test("MỌI tập quyền: bảng thanh bên (kể cả gom) khớp điều kiện hiện của TRANG — không mất lối vào, không có mục dẫn tới trang người đó không thấy", () => {
  for (let m = 0; m < 1 << PERMISSION_CODES.length; m++) {
    const p = PERMISSION_CODES.filter((_, i) => m & (1 << i));
    const truoc = new Set(TRANG_THANH_BEN_CU.filter((k) => TRANG[k].hien(holder(p))));
    const sau = toiDuoc(p);
    for (const k of truoc) assert.ok(sau.has(k), `${p.join("+")}: mất lối vào ${k}`);
    for (const k of sau) if (k !== "quetVe") assert.ok(truoc.has(k), `${p.join("+")}: thấy thêm ${k}`);
    // Quét vé (ADR-0175 Đ3, đặc tả §2.10) hẹp hơn điều kiện trang có chủ đích: mọi người có ô quét thấy ở thanh bên TRỪ tập có cả Quản trị lẫn sổ công nợ (Toàn quyền, Kế toán + Quản trị: trần 10 khối hiện sẵn đã đầy; vào qua trang Tôi). Ghi ở DUOC_MA_AN của bài rào.
    const quet = TRANG.quetVe.hien(holder(p));
    assert.equal(sau.has("quetVe"), quet && !(can(holder(p), "admin.manage") && can(holder(p), "ledger.view")), `${p.join("+")}: Quét vé ở thanh bên`);
  }
});

const SO_MUC_HIEN_SAN = (p: readonly PermissionCode[]): number => demMucHienSan(thanhBen({ staff: holder(p) }, "/"));

test("trần 10 khối hiện sẵn (nhóm gập đếm 1, Thiết lập đếm 1, không tính chân menu) cho các vai thật", () => {
  const vai: Record<string, PermissionCode[]> = {
    "Bán hàng": ["SALES"], "Kế toán": ["ACCOUNTING"], "Quản trị": ["ADMIN"], "Toàn quyền": ["ADMIN", "SUPER_ADMIN"], "Bán hàng+Kế toán": ["SALES", "ACCOUNTING"],
    "Tài xế": ["DRIVER"], "Tài xế đối tác": ["DRIVER_PARTNER"], "Hướng dẫn viên": ["FIELD"], "Đối tác": ["PARTNER"], "Thực tập": ["INTERN"], "Nhân sự": ["HR"],
  };
  for (const [ten, p] of Object.entries(vai)) assert.ok(SO_MUC_HIEN_SAN(p) <= 10, `${ten}: ${SO_MUC_HIEN_SAN(p)} mục`);
});

test("hướng dẫn viên: có Đơn hàng + chân menu, không có nhóm khác", () => {
  const g = thanhBen({ staff: holder(["FIELD"]) }, "/").filter((x) => x.muc.length);
  assert.deepEqual(g.map((x) => x.nhom), ["HẰNG NGÀY", "CHÂN MENU"]);
  assert.deepEqual(g[0].muc.map((m) => m.nhan), ["Đơn hàng", "Quét vé"]); // Quét vé: ADR-0175 Đ3
});

test("Kế toán: Hoa hồng đối tác, Cấp độ đại lý (đặc tả 2026-11-04-man-cap-dai-ly), Hạn mức trả sau (ADR-0168), Người bán dịch vụ (chủ duyệt 14/10), Chụp bù mức (sổ đại lý đợt 2) và Vé điện tử (ADR-0175 Đ1.4: tạo vé Tour Đảo) nằm trong Thiết lập", () => {
  const tl = thanhBen({ staff: holder(["ACCOUNTING"]) }, "/").find((x) => x.nhom === "THIẾT LẬP");
  assert.deepEqual(tl?.muc.map((m) => m.nhan), ["Dịch vụ & giá", "Nhà cung cấp", "Hoa hồng đối tác", "Cấp độ đại lý", "Hạn mức trả sau", "Đơn chờ lấy hoa hồng", "Vé điện tử", "Đối chiếu vé"]); // Đối chiếu vé: ADR-0175 §2.7; Dịch vụ & giá: ADR-0229 (màn hẹp, giá mùa vụ — chủ duyệt 23/11). Thứ tự theo nhóm con của Thiết lập (đặc tả 2026-11-26-menu-thiet-lap-nhieu-tang, chủ duyệt 26/11)
});

test("Quản trị chưa có Phiên đăng nhập, Nhật ký (chỉ Toàn quyền); có Chính sách điều phối để đặt mốc (ADR-0128 Q1)", () => {
  const nhan = thanhBen({ staff: holder(["ADMIN"]) }, "/").flatMap((x) => x.muc).map((m) => m.nhan);
  for (const c of ["Phiên đăng nhập", "Nhật ký"]) assert.ok(!nhan.includes(c), c);
  assert.ok(nhan.includes("Chính sách điều phối"));
});

test("Thiết lập đóng sẵn cho Quản trị ở Trang chủ; mở khi đứng ở /locations; mở sẵn cho Nhân sự", () => {
  assert.equal(thietLapMoSan(thanhBen({ staff: holder(["ADMIN"]) }, "/"), "/"), false);
  assert.equal(thietLapMoSan(thanhBen({ staff: holder(["ADMIN"]) }, "/locations"), "/locations"), true);
  assert.equal(thietLapMoSan(thanhBen({ staff: holder(["HR"]) }, "/"), "/"), true);
});

// Đọc mã tĩnh (như các bài *-cong-bo): huy hiệu "dịch vụ lệch giá" của nút Thiết lập gọi route `admin` (GET /api/catalog/dem-xung-dot); chỉ được đăng ký khi nhóm có mục
// "Dịch vụ & giá" — nếu không, Bán hàng, Kế toán, Nhân sự (có Thiết lập, không có mục đó) nhận 403 ở mọi trang.
test("nút Thiết lập chỉ đăng ký lời gọi lệch giá khi nhóm có mục dichVu", async () => {
  const { readFileSync } = await import("node:fs");
  const nguon = readFileSync(new URL("../web/shell.ts", import.meta.url), "utf8");
  const cho = nguon.indexOf("void catalogConflictBadge()");
  assert.ok(cho > 0, "không thấy chỗ đăng ký lời gọi lệch giá của nút Thiết lập");
  assert.match(nguon.slice(Math.max(0, cho - 120), cho), /if \(muc\.some\(\(m\) => m\.trang === "dichVu"\)\)\s*loaders\.push\(\(\) => \{\s*$/, "lời gọi lệch giá phải nằm sau điều kiện nhóm có mục dichVu");
  // Điều kiện đó đúng với bảng: chỉ người thấy dichVu mới có mục này trong Thiết lập.
  const co = (p: PermissionCode[]) => thanhBen({ staff: holder(p) }, "/").find((g) => g.nhom === "THIẾT LẬP")!.muc.some((m) => m.trang === "dichVu");
  assert.equal(co(["SALES"]), false);
  assert.equal(co(["ACCOUNTING"]), true); // ADR-0229 (chủ duyệt 23/11 «duyệt cả ba theo khuyến nghị»): Kế toán vào màn hẹp Dịch vụ & giá để đặt / duyệt giá mùa vụ
  assert.equal(co(["HR"]), false);
  assert.equal(co(["ADMIN"]), true);
  // Người thấy mục mà KHÔNG giữ admin.manage (Kế toán — ADR-0229; Quản lý bán hàng — ADR-0169) không được gọi route đếm: sidebar() đặt sẵn lời hứa 0 trước khi dựng nhóm.
  assert.match(nguon, /if \(staff && !can\(staff, "admin\.manage"\)\) xungDotHoi \?\?= Promise\.resolve\(0\);/, "thiếu chặn lời gọi đếm lệch giá cho người không giữ admin.manage");
});

test("Cấp độ đại lý (đặc tả 2026-11-04-man-cap-dai-ly): hiện cho Kế toán, Quản trị, Toàn quyền; không hiện cho Bán hàng, Hành chính nhân sự, Đối tác, Tài xế đối tác, tài khoản lai Kế toán + Đối tác", () => {
  const co = (p: PermissionCode[]) => thanhBen({ staff: holder(p) }, "/").flatMap((g) => g.muc).some((m) => m.trang === "capDaiLy");
  for (const p of [["ACCOUNTING"], ["ADMIN"], ["SUPER_ADMIN"]] as PermissionCode[][]) assert.equal(co(p), true, p.join("+"));
  for (const p of [["SALES"], ["HR"], ["PARTNER"], ["DRIVER_PARTNER"], ["FIELD"], ["INTERN"], ["DRIVER"], ["ACCOUNTING", "PARTNER"]] as PermissionCode[][]) assert.equal(co(p), false, p.join("+"));
});

test("Hạn mức trả sau (ADR-0168; ADR-0172 trang ghép (2): Quản trị xem): hiện cho Kế toán, Quản trị và Toàn quyền; không hiện cho Bán hàng, Hành chính nhân sự, Đối tác, Tài xế đối tác, tài khoản lai Kế toán + Đối tác", () => {
  const co = (p: PermissionCode[]) => thanhBen({ staff: holder(p) }, "/").flatMap((g) => g.muc).some((m) => m.trang === "hanMucTraSau");
  for (const p of [["ACCOUNTING"], ["ADMIN"], ["SUPER_ADMIN"]] as PermissionCode[][]) assert.equal(co(p), true, p.join("+"));
  for (const p of [["SALES"], ["HR"], ["PARTNER"], ["DRIVER_PARTNER"], ["FIELD"], ["INTERN"], ["DRIVER"], ["ACCOUNTING", "PARTNER"]] as PermissionCode[][]) assert.equal(co(p), false, p.join("+"));
});
