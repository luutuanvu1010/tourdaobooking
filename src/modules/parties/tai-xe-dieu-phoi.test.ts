// Hàm công bố `taiXeChoDieuPhoi` của parties (ADR-0049 D2: "giấy tờ đọc qua hàm công bố của parties, không lấy số"; kế hoạch mục 1.1, Task A5, TC-3) — danh
// sách tài xế cho điều phối xe: tài xế CÔNG TY (hồ sơ đang mở vai tài khoản `DRIVER_INTERNAL`) và tài xế NHÀ XE (có trong view `v_pty_carrier_driver` — kể cả
// người CHƯA có tài khoản, chỉ có quan hệ "Tài xế của"; kể cả nhà xe cá nhân tự lái), mỗi người: loại, các nhà xe đang "thuộc", giấy tờ HIỆN HÀNH (khoá dòng,
// mã loại, hạng, hạn). KHÔNG số giấy tờ, khoá số, nơi cấp. Đúng MỘT hàm mới xuất ra ngoài ở parties/index.ts. Chạy MÃ THẬT (gói esbuild) trên SQLite thật.
// Số và nơi cấp ở đây là GIẢ.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as esbuild from "esbuild";
import { registeredSql } from "../../shared/sql-registry.ts";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { world } from "../../../tests/audit/harness.mjs";

const built = await esbuild.build({ entryPoints: [new URL("./index.ts", import.meta.url).pathname], bundle: true, format: "esm", platform: "neutral", target: "es2022", write: false });
const parties = (await import(`data:text/javascript;base64,${Buffer.from(built.outputFiles[0]!.text).toString("base64")}`)) as Record<string, unknown> & {
  taiXeChoDieuPhoi: (db: unknown, v: { today: string }) => Promise<Record<string, unknown>[]>;
  tenLoaiVai: (db: unknown) => Promise<Map<string, string>>;
};
await import("./repository.ts"); // đăng ký câu SQL của parties vào sổ để bài văn bản câu đọc được

const HOM_NAY = "2026-09-29";
const AT = "2026-09-01T00:00:00.000Z";
const SO = "790000000077";
const NOI = "Nơi cấp riêng A5";
let n = 0;
function nguoi(w: any, id: string, ten: string, active = 1) {
  w.sqlite.exec(`INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES ('${id}', 'PERSON', '${ten}', ${active}, '${AT}', '${AT}')`);
  w.sqlite.exec(`INSERT INTO pty_person (party_id, given_name, created_at, updated_at) VALUES ('${id}', '${ten}', '${AT}', '${AT}')`);
}
function toChuc(w: any, id: string, ten: string) {
  w.sqlite.exec(`INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES ('${id}', 'ORGANIZATION', '${ten}', 1, '${AT}', '${AT}')`);
  w.sqlite.exec(`INSERT INTO pty_organization (party_id, created_at, updated_at) VALUES ('${id}', '${AT}', '${AT}')`);
}
function vai(w: any, party: string, code: string, den: string | null = null, tu = "2026-09-01") {
  w.sqlite.exec(`INSERT INTO pty_party_role (id, party_id, role_type_code, location_id, valid_from_date, valid_to_date, created_at, updated_at)
    VALUES ('r-${++n}', '${party}', '${code}', NULL, '${tu}', ${den ? `'${den}'` : "NULL"}, '${AT}', '${AT}')`);
}
function taiXeCua(w: any, taiXe: string, nhaXe: string) {
  w.sqlite.exec(`INSERT INTO pty_party_relationship (id, from_party_id, to_party_id, relationship_type_code, valid_from_date, created_at, updated_at)
    VALUES ('q-${++n}', '${taiXe}', '${nhaXe}', 'DRIVES_FOR', '2026-09-01', '${AT}', '${AT}')`);
}
function giayTo(w: any, o: { id: string; party: string; type: string; cls?: string; het?: string | null; truoc?: string; huy?: boolean }): string {
  w.sqlite
    .prepare(
      `INSERT INTO pty_person_document (id, party_id, document_type_code, document_number, number_key, license_class_code, issued_place, expiry_date, previous_id,
         voided_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(o.id, o.party, o.type, SO, SO, o.cls ?? null, NOI, o.het ?? null, o.truoc ?? null, o.huy ? AT : null, AT, AT);
  return o.id;
}

function gieo() {
  const w = world();
  // Tài xế công ty: bốn loại giấy — HEALTH_CHECK có dòng cũ đã gia hạn, TRANSPORT_TRAINING có dòng đã huỷ.
  nguoi(w, "p-a", "Tài Xế An");
  vai(w, "p-a", "DRIVER_INTERNAL");
  giayTo(w, { id: "g-a-cccd", party: "p-a", type: "CCCD", het: "2035-01-01" });
  giayTo(w, { id: "g-a-gplx", party: "p-a", type: "GPLX", cls: "D2", het: "2028-06-30" });
  const cu = giayTo(w, { id: "g-a-ksk-cu", party: "p-a", type: "HEALTH_CHECK", het: "2026-09-30" });
  giayTo(w, { id: "g-a-ksk", party: "p-a", type: "HEALTH_CHECK", het: "2027-09-30", truoc: cu });
  giayTo(w, { id: "g-a-th-huy", party: "p-a", type: "TRANSPORT_TRAINING", het: "2027-01-01", huy: true });
  giayTo(w, { id: "g-a-th", party: "p-a", type: "TRANSPORT_TRAINING", het: null });
  // Không phải tài xế: HDV; tài xế công ty đã thôi vai hôm qua; tài xế công ty có hồ sơ ngưng dùng.
  nguoi(w, "p-b", "Hướng Dẫn Bình");
  vai(w, "p-b", "GUIDE_INTERNAL");
  nguoi(w, "p-c", "Tài Xế Cũ");
  vai(w, "p-c", "DRIVER_INTERNAL", "2026-09-28");
  nguoi(w, "p-d", "Tài Xế Ngưng", 0);
  vai(w, "p-d", "DRIVER_INTERNAL");
  // Nhà xe tổ chức X: tài xế đối tác có tài khoản (E), tài xế CHƯA có tài khoản (H — chỉ quan hệ), tài xế vừa là tài xế công ty vừa "Tài xế của" X (K — T-2).
  toChuc(w, "p-x", "Nhà Xe Xuân");
  vai(w, "p-x", "CARRIER");
  nguoi(w, "p-e", "Tài Xế Em");
  vai(w, "p-e", "DRIVER_EXTERNAL");
  taiXeCua(w, "p-e", "p-x");
  giayTo(w, { id: "g-e-gplx", party: "p-e", type: "GPLX", cls: "D", het: "2029-01-01" });
  nguoi(w, "p-h", "Tài Xế Hoà");
  taiXeCua(w, "p-h", "p-x");
  nguoi(w, "p-k", "Tài Xế Kép");
  vai(w, "p-k", "DRIVER_INTERNAL");
  taiXeCua(w, "p-k", "p-x");
  // Nhà xe CÁ NHÂN tự lái (F): tài xế của chính mình (luật ở v_pty_carrier_driver).
  nguoi(w, "p-f", "Nhà Xe Phúc");
  vai(w, "p-f", "CARRIER");
  // Nhà xe đã thôi hợp tác (Y): tài xế M chỉ có quan hệ tới Y → không còn "thuộc" ai → không có mặt.
  toChuc(w, "p-y", "Nhà Xe Yên");
  vai(w, "p-y", "CARRIER");
  nguoi(w, "p-m", "Tài Xế Minh");
  taiXeCua(w, "p-m", "p-y");
  w.sqlite.exec("UPDATE pty_party_role SET valid_to_date = '2026-09-28' WHERE party_id = 'p-y' AND role_type_code = 'CARRIER'");
  return w;
}

test("TC-3 taiXeChoDieuPhoi: tài xế công ty → CONG_TY; tài xế nhà xe (kể cả chưa có tài khoản, nhà xe cá nhân tự lái) → NHA_XE + các nhà xe đang thuộc; không HDV, vai đã thôi, hồ sơ ngưng, nhà xe đã thôi", async () => {
  const w = gieo();
  const ds = await parties.taiXeChoDieuPhoi(w.env.DB, { today: HOM_NAY });
  assert.deepEqual(ds.map((x) => [x.partyId, x.loai, x.carrierPartyIds]), [
    ["p-f", "NHA_XE", ["p-f"]],
    ["p-a", "CONG_TY", []],
    ["p-e", "NHA_XE", ["p-x"]],
    ["p-h", "NHA_XE", ["p-x"]],
    ["p-k", "CONG_TY", ["p-x"]],
  ]);
  assert.equal(ds.find((x) => x.partyId === "p-a")!.displayName, "Tài Xế An");
});

test("TC-3 giấy tờ chỉ dòng HIỆN HÀNH (không dòng đã gia hạn, không dòng đã huỷ), đủ mọi loại (điều kiện xuất bến có thể đòi giấy tài xế bất kỳ), xếp theo thứ tự loại", async () => {
  const w = gieo();
  const a = (await parties.taiXeChoDieuPhoi(w.env.DB, { today: HOM_NAY })).find((x) => x.partyId === "p-a")!;
  assert.deepEqual(a.giayTo, [
    { rowId: "g-a-cccd", typeCode: "CCCD", classCode: null, expiryDate: "2035-01-01" },
    { rowId: "g-a-gplx", typeCode: "GPLX", classCode: "D2", expiryDate: "2028-06-30" },
    { rowId: "g-a-ksk", typeCode: "HEALTH_CHECK", classCode: null, expiryDate: "2027-09-30" },
    { rowId: "g-a-th", typeCode: "TRANSPORT_TRAINING", classCode: null, expiryDate: null },
  ]);
  const h = (await parties.taiXeChoDieuPhoi(w.env.DB, { today: HOM_NAY })).find((x) => x.partyId === "p-h")!;
  assert.deepEqual(h.giayTo, [], "tài xế nhà xe chưa nhập giấy tờ: mảng rỗng (điều phối sẽ chặn vì thiếu GPLX)");
});

test("R-P8 (Q-A5-1) \"vai tài xế công ty đang mở\" = valid_to_date IS NULL — CÙNG cách với nguồn sinh quyền tài khoản (v_pty_open_role_group, OPEN_ROLE_CODES_FOR) và v_pty_carrier_driver: vai kết thúc HÔM NAY → không còn; vai bắt đầu NGÀY MAI (chưa kết thúc) → có", async () => {
  const w = gieo();
  nguoi(w, "p-g", "Tài Xế Giã Từ");
  vai(w, "p-g", "DRIVER_INTERNAL", HOM_NAY);
  nguoi(w, "p-n", "Tài Xế Ngày Mai");
  vai(w, "p-n", "DRIVER_INTERNAL", null, "2026-09-30");
  const ds = await parties.taiXeChoDieuPhoi(w.env.DB, { today: HOM_NAY });
  assert.equal(ds.find((x) => x.partyId === "p-g"), undefined, "vai kết thúc hôm nay: không còn là tài xế công ty (như quyền đăng nhập)");
  assert.deepEqual(ds.filter((x) => x.partyId === "p-n").map((x) => [x.partyId, x.loai, x.carrierPartyIds]), [["p-n", "CONG_TY", []]], "vai bắt đầu ngày mai, chưa kết thúc: đã là tài xế công ty");
  assert.deepEqual(ds.filter((x) => x.partyId === "p-c"), [], "vai kết thúc hôm qua: không có");
});

test("TC-3 liệt kê khoá: đúng năm khoá mỗi tài xế, đúng bốn khoá mỗi giấy — KHÔNG number / numberKey / documentNumber / issuedPlace; thân không chứa số hay nơi cấp", async () => {
  const w = gieo();
  const ds = await parties.taiXeChoDieuPhoi(w.env.DB, { today: HOM_NAY });
  assert.ok(ds.length > 0);
  for (const x of ds) {
    assert.deepEqual(Object.keys(x), ["partyId", "displayName", "loai", "carrierPartyIds", "giayTo"]);
    for (const g of x.giayTo as Record<string, unknown>[]) assert.deepEqual(Object.keys(g), ["rowId", "typeCode", "classCode", "expiryDate"]);
  }
  const text = JSON.stringify(ds);
  for (const cam of [SO, NOI, "number", "numberKey", "documentNumber", "issuedPlace", "number_key", "issued_place"]) assert.ok(!text.includes(cam), `không lộ ${cam}`);
});

test("TC-3 câu SQL của taiXeChoDieuPhoi (đã đăng ký defineSql) không chọn document_number, number_key, issued_place", () => {
  const cau = registeredSql().filter((x) => x.module === "parties" && /cho_dieu_phoi/.test(x.name));
  assert.deepEqual(cau.map((x) => x.name).sort(), ["giay_to_tai_xe_cho_dieu_phoi", "tai_xe_cho_dieu_phoi"]);
  for (const c of cau) for (const cot of ["document_number", "number_key", "issued_place", "issued_date"]) assert.ok(!c.sql.includes(cot), `${c.name}: không chọn ${cot}`);
});

test("tenLoaiVai (sổ đại lý đợt 1): mã vai → tên tiếng Việt đọc từ pty_role_type, kể cả vai Nhà cung cấp mới", async () => {
  const w = world();
  const ten = await parties.tenLoaiVai(w.env.DB);
  assert.equal(ten.get("TRAVEL_AGENCY"), "Công ty lữ hành");
  assert.equal(ten.get("SUPPLIER"), "Nhà cung cấp");
});

test("TC-3 parties/index.ts xuất đúng hai mươi hai hàm mới (sdtChinhCuaHoSo — ADR-0139, SĐT người đi kèm cho tài xế công ty; hanGiuPhienNgay — ADR-0126 đ8, gốc lắp ráp tiêm cho sổ phiên;taiXeChoDieuPhoi; hoSoCaNhanKhop — ADR-0068 Đ9; taiKhoanNhanTienHienHanh — ADR-0108 đ2; tenLoaiVai — sổ đại lý đợt 1; hoSoMangNhanDoiTac — ADR-0117 điều 4; loaiVaiChiTiet, kiemTenLoaiDoiTac, maLoaiDoiTac, themLoaiDoiTacStatement, datHoatDongLoaiDoiTacStatement — ADR-0117 điều 1, cho route loại đối tác ở pricing; suaLoaiDoiTacStatement — mã định danh 5.26, sửa loại đối tác) so với trước ADR-0049 — mọi tên khác giữ nguyên (thêm tên = đổi hợp đồng công bố, sửa bài có chủ đích)", () => {
  const TRUOC_ADR_0049 = [
    "accountRolesOf", "closeAccountRoleStatement", "composePersonName", "expiringDriverDocuments", "findPartiesByPhone", "newOrganizationStatements", "newPersonStatements",
    "nhaXeDangHopTac", "openAccountRoleStatement", "openRoleCodesByParty", "ownerCompany", "partiesModule", "partySummary", "renamePersonStatements",
    "reopenAccountRoleStatement", "splitPersonName", "validatePersonFullName",
  ];
  assert.deepEqual(Object.keys(parties).sort(), [...TRUOC_ADR_0049, "taiXeChoDieuPhoi", "hoSoCaNhanKhop", "taiKhoanNhanTienHienHanh", "tenLoaiVai", "hoSoMangNhanDoiTac",
    "loaiVaiChiTiet", "kiemTenLoaiDoiTac", "maLoaiDoiTac", "themLoaiDoiTacStatement", "datHoatDongLoaiDoiTacStatement", "hanGiuPhienNgay", "soNamGiuAnh" /* ADR-0232 Đ10: số năm giữ Ảnh bàn giao, gốc lắp ráp tiêm */, "sdtChinhCuaHoSo", "suaLoaiDoiTacStatement",
    // ADR-0208 (tệp chờ của phiếu đăng ký, đợt 1 Task 5): dang-ky chỉ gọi các hàm này, không chạm bảng pty_registration_attachment, không chạm kho HO_SO
    "LY_DO_GO_TEP_CHO", "cauChuyenTepCho", "cauGoTepCho", "cauTepChoMoi", "datKhoTepCho", "demTepChoCuaPhieu", "timTepChoTrung", "trangThaiTepChoTheoO", "xoaKhoTepChoDaGo",
    // ADR-0207 (bước xác minh phiếu đăng ký, đợt 1 Task 6): tìm theo số giấy tờ, mục bắt buộc, xem / mở tệp chờ (nhật ký ở dang-ky), gỡ tệp có điều kiện, mặt nạ số
    "hoSoTheoSoGiayTo", "mucXacMinhBatBuocCaNhan", "tepChoDeXemCuaPhieu", "timTepChoDeXem", "moTepChoTuKho", "khoTepChoSanSang", "cauGoTepChoNeuTruocDoi", "cheSo",
    // ADR-0206 Đ6 (xin mã, đợt 1 Task 3): dang-ky đọc chính sách riêng tư hiệu lực qua một hàm hẹp (chỉ phiên bản, ngày hiệu lực, toàn văn) — không đọc bảng pty_privacy_policy
    "chinhSachRiengTuCongKhai",
    // ADR-0206 Đ6 (route của phiếu, đợt 1 Task 4): luật kiểm HÌNH THỨC của tự khai dùng lại cho bản khai của phiếu đăng ký (hàm thuần) + danh mục giấy tờ cho lần kiểm
    "danhMucGiayToChoDangKy", "kiemThemGiayTo", "kiemNgaySinh", "validateContact",
    // ADR-0208 Đ8 (tác nhân dọn phiếu đăng ký, đợt 1 Task 9): quét toàn bảng tệp chờ «chờ xoá» / «tải dở dang» rồi xoá kho — dang-ky không chạm bảng tệp hay kho
    "donKhoTepCho",
    // ADR-0207 Đ5 (lô duyệt phiếu đăng ký, đợt 1 Task 8): câu CHƯA CHẠY cho gốc lắp ráp ghép (hồ sơ + vai, giá trị, dòng xác minh, đồng ý, quan hệ giới thiệu) + một kiểm trước lô (CCCD một người)
    "cauMoHoSoDangKy", "cauGhiGiaTriDaXacMinh", "cauXacMinhTuPhieu", "cauDongYTuPhieu", "cauQuanHeGioiThieu", "canCuocThuocHoSoKhac",
    // ADR-0210 Đ3 (dấu xác minh, đợt 1 Task 10): `staff` bọc hàm này cho màn Quản lý tài khoản; ba màn của Đ3 là chỗ DUY NHẤT đọc (bài src/dau-xac-minh-chi-de-biet.test.ts canh)
    "dauXacMinhTheoHoSo",
    // ADR-0212 Đ1 (vai đăng ký là dữ liệu, đợt 2 Task 1): dang-ky đọc danh sách vai đăng ký được từ pty_role_type qua một hàm hẹp, không chạm bảng
    "vaiDangKyDuoc",
    // ADR-0212 Đ4 (phần tổ chức của phiếu, đợt 2 Task 5): danh mục loại giấy tờ tổ chức cho lần kiểm hình thức (`kiemPhanToChuc`) — dang-ky không đọc bảng pty_organization_document_type
    "danhMucGiayToToChucChoDangKy",
    // ADR-0212 Đ5 (xác minh phần tổ chức, đợt 2 Task 6): mục bắt buộc của tổ chức, đối chiếu Danh bạ tổ chức (không trả số), kiểm hồ sơ đích và trùng GPKD / mã số thuế trước lệnh ghi
    "mucXacMinhBatBuocToChuc", "hoSoToChucKhop", "toChucDichHopLe", "trungToChucKhac", "giayChungNhanHienHanh", // ADR-0256: dòng giấy chứng nhận hiện hành cho lô duyệt phiếu không số
    // ADR-0212 Đ6 (lô duyệt sinh hồ sơ tổ chức, đợt 2 Task 7): câu CHƯA CHẠY cho gốc lắp ráp ghép — hồ sơ + vai tổ chức, «Người liên hệ của», giá trị + giấy tờ, dòng xác minh, chuyển ảnh tổ chức
    "cauMoHoSoToChucDangKy", "cauLienKetNguoiToChuc", "cauQuanLyToChucDangKy", "cauGhiGiaTriToChuc", "cauXacMinhToChucTuPhieu", "cauChuyenTepChoToChuc",
    // ADR-0212 Đ4, Đ7 (giao diện phần tổ chức, đợt 2 Task 8): loại giấy phép thêm chọn được (mã, tên, cờ hạn), tên loại giấy tờ tổ chức cho màn xác minh, và câu gỡ tệp chờ của người đăng ký (có điều kiện trạng thái)
    "loaiGiayPhepThemChoDangKy", "tenLoaiGiayToToChuc", "cauGoTepChoCuaONeuTruocDoi",
    // ADR-0213 Đ2.8 (mốc B1 Task 10): người quản lý đang mở + hồ sơ chưa gộp + tổ chức còn vai — gốc lắp ráp ghép với phần tài khoản của staff thành «người quản lý có hiệu lực»
    "tcQuanLyMo",
    // ADR-0213 Đ3.1 (mốc B1 Task 11): tổ chức một người đang gắn — gốc lắp ráp lọc bằng người quản lý có hiệu lực thành danh sách «Tư cách»
    "tcToChucCuaNguoi",
    // ADR-0213 Đ7 (mốc B2 Task 15): lời mời vào tổ chức — dang-ky (đường phiếu, lô duyệt, lô kết thúc, tác nhân dọn) và gốc lắp ráp chỉ gọi các tên này, không đọc bảng pty_org_invite
    "DAU_AN_DANH_LOI_MOI", "LOI_GAC_LOI_MOI", "cauAnDanhLoiMoi", "cauBoGiuChoLoiMoi", "chinhSachLoiMoi", "cauDungLoiMoiPhieu", "cauGiuChoLoiMoi", "cauHetHanLoiMoi", "loiMoiTheoId",
    "cauThanhVienTuLoiMoi", "loiMoiTheoMa",
    // ADR-0213 Đ8.2 (mốc B2 Task 16): chế độ thành viên hiện hành — gốc lắp ráp tiêm `ctx.cheDoThanhVien` cho orders (orders không đọc bảng của parties)
    "tcCheDo",
    // ADR-0238 Phần 2 (Task 2): tập hồ sơ của lệnh Xoá, câu gác «tập không đổi», quan hệ mở (ruling 6) — CHỈ gốc lắp ráp gọi (vuongXoaHoSo / cauGacXoaHoSo của src/index.ts)
    "tapHoSoXoa", "cauGacTapHoSo", "demQuanHeCuaTap", "cauGacQuanHeCuaTap",
    // ADR-0238 Phần 2 (Task 3): dòng Thùng rác `TAI_KHOAN` của hồ sơ gắn tài khoản — CHỈ gốc lắp ráp gọi, tiêm vào lô Xoá / Khôi phục tài khoản (accounts không có cạnh tới parties)
    "cauHoSoTaiKhoanVaoThungRac", "cauHoSoTaiKhoanRaThungRac",
    // ADR-0250 Đ2 (bản 3 Task 3): «bảo đảm là đối tác» trong lô lưu đơn — orders tra trùng theo số, đọc dữ kiện xét bên đặt, ghép câu mở loại «Khách lẻ» (không đọc bảng pty_*)
    "LOI_CONG_HO_SO_TRUNG_SO", "dacDiemBenDat", "ganLoaiMuaMoiStatement", "hoSoCaNhanTrungSo", "xetBenDat",
    "xoaHanLoaiParties", "goTepHoSoTheoKhoa", // ADR-0291
    // ADR-0250 (bản 3 Task 6, phán quyết B3-R14): dòng «Khách lẻ» đóng hôm nay — gắn lại cùng ngày thì mở lại dòng đó (reopenAccountRoleStatement), không chèn dòng chồng lấn
    "loaiMuaMoiDongTuNgay",
    // ADR-0238 Phần 2 (Task 5 Bước 4): «hồ sơ đã xoá» theo tập — CHỈ gốc lắp ráp gọi, tiêm cho cổng ghi ctx.chanGhiHoSoDaXoa (module khác không đọc bảng Thùng rác của parties)
    "hoSoTrongThungRac",
    // ADR-0238 Phần 2 (vòng sửa 1 Task 6 phần 2, soát m5): cùng định nghĩa theo tập cho MỘT danh sách mã, một câu đọc — billing (Sổ công nợ bỏ hàng số dư 0 của hồ sơ đã xoá) thay N lần hoSoTrongThungRac
    "hoSoDaXoaTrongDs",
    // Ruling 16 (Task 5 vòng 2): lời mời đang giữ chỗ cho phiếu chưa xong, yêu cầu đổi người quản lý đang mở chặn Xoá — CHỈ gốc lắp ráp gọi
    "demToChucCuaTap", "cauGacToChucCuaTap",
    // ADR-0238 Phần 3 (Task 3): Thùng rác của VAI TRÒ (loại đối tác) — dấu ở parties (chủ bảng pty_role_type); pricing chạy lô Xoá / Khôi phục với câu chưa chạy, gốc lắp ráp ghép điều kiện
    // chặn (hồ sơ mang vai theo conMo — ruling 10) và tiêm cổng ghi; danh sách mã đã xoá cho lọc đọc
    "cauChenThungRacLoaiDoiTac", "cauGacLoaiDoiTacParties", "cauKhoiPhucThungRacLoaiDoiTac", "danhSachThungRacLoaiDoiTac", "demVuongLoaiDoiTacParties", "laVaDongMoThungRacLoaiDoiTac",
    "loaiDoiTacTrongThungRac", "maLoaiDoiTacDaXoa",
    // ADR-0247 (gói NỀN, 8/12/2026): dấu «đã xoá» của giấy tờ của hồ sơ (người, tổ chức) cho cổng ghi `ctx.chanGhiCauHinhDaXoa` và tập mã đã xoá; phần của parties trong điều kiện chặn Xoá địa
    // điểm (vai của hồ sơ gắn địa điểm) — CHỈ gốc lắp ráp gọi
    "cauGacDiaDiemParties", "demVuongDiaDiemParties", "giayToNguoiTrongThungRac", "giayToToChucTrongThungRac", "maGiayToNguoiDaXoa", "maGiayToToChucDaXoa",
    // ADR-0257 (Task 3): dang-ky hỏi «có hồ sơ mang liên hệ này» (chỉ đúng / sai) và lấy câu CHƯA CHẠY đặt / gỡ dấu chờ hậu kiểm — không đọc, không ghi bảng pty_contact_point,
    // pty_post_review_mark
    "coHoSoMangLienHe", "cauDatDauChoHauKiem", "cauGoDauChoHauKiem",
    // ADR-0257 Đ4.1 (Task 6): danh sách «Chờ hậu kiểm» hiện cờ «có phiếu tự khai đang chờ» — chỉ mã hồ sơ
    "hoSoCoPhieuTuKhaiCho",
    // Bản vá L1 (24–25/12/2026 — mã lệch ADR-0182 Đ1 mục 6 «Không tính: khoản đại lý tự khai»; ADR-0170 Đ2 mục 2): liên kết «Người quản lý của» / «Thành viên của» tới tổ chức kèm
    // khoảng hiệu lực, cả dòng đã đóng — billing (`phiaDoiTacNhieuDon`) so với ngày ghi khoản thu để không tin tiền người của tổ chức cầm như tiền nhân viên Tour Đảo. Chỉ khoá và
    // ngày, chỉ đọc; không phải điều kiện cho phép. THÊM một hàm công bố = đổi hợp đồng công bố của parties: chủ dự án duyệt khi gộp bản vá.
    "tcLienKetCuaToChuc"].sort());
});
