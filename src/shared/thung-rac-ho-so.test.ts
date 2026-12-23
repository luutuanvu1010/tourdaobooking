// ADR-0238 Phần 2 (Task 2): dấu câu gác của lô Xoá hồ sơ / tài khoản, hàm dịch lỗi và câu 409 «còn vướng». Thuần, chạy trên SQLite thật cho phần ném lỗi.
import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import {
  CAU_VUA_DOI_XOA, CAU_VUONG_XOA, DAU_HO_SO_VUA_GAN_TAI_KHOAN, DAU_VUONG_XOA, HTTP_TU_CHOI_XOA_BAN_GHI, MA_CON_VUONG, laHoSoVuaGanTaiKhoan, cauDemVuongMau, cauGacVuongMau, gacTuDem, loaiVuongXoa, lyDoCotThungRac, thanVuongXoa, vuongSauGac, vuongTuDem,
  type MaVuongXoa,
} from "./thung-rac-ho-so.ts";
import type { MaTuChoiXoa } from "./quyen-xoa.ts";
import { DAU_CHAN_XOA, loaiChanXoa } from "./thung-rac.ts";
import { DAU_CHAN_QUYEN_XOA, loaiChanQuyenXoa } from "./quyen-xoa-theo-vai.ts";

const MA = Object.keys(DAU_VUONG_XOA) as MaVuongXoa[];

test("mỗi lý do một dấu riêng; không dấu nào (mới hay cũ của Phần 1, ADR-0240) nằm trong dấu khác — `includes` không nhận nhầm", () => {
  const tatCa = [...Object.values(DAU_VUONG_XOA), ...Object.values(DAU_CHAN_XOA), ...Object.values(DAU_CHAN_QUYEN_XOA)];
  assert.equal(new Set(tatCa).size, tatCa.length, "trùng dấu");
  for (const a of tatCa) for (const b of tatCa) if (a !== b) assert.equal(b.includes(a), false, `«${a}» nằm trong «${b}»`);
  for (const d of Object.values(DAU_VUONG_XOA)) assert.match(d, /^[a-z_]+$/, "dấu chỉ chữ thường và gạch dưới (đường dẫn JSON hỏng, không ký tự đặc biệt)");
});

test("trên SQLite thật: câu gác điều kiện đúng ⇒ ném lỗi mang đúng dấu (loaiVuongXoa nhận ra; hai bộ dịch cũ KHÔNG nhận); điều kiện sai ⇒ không dòng", () => {
  const db = new DatabaseSync(":memory:");
  for (const ma of MA) {
    assert.throws(() => db.prepare(cauGacVuongMau(ma, "1")).all(), (e: unknown) => loaiVuongXoa(e) === ma && loaiChanXoa(e) === null && loaiChanQuyenXoa(e) === null, ma);
    assert.deepEqual(db.prepare(cauGacVuongMau(ma, "0")).all(), [], ma);
  }
  assert.equal(loaiVuongXoa(new Error("UNIQUE constraint failed: pty_party_trash.party_id")), null, "lỗi lạ ⇒ null (nơi gọi ném tiếp)");
  assert.equal(loaiVuongXoa(new Error("da_xoa: Dữ liệu này đã bị xoá")), null);
  // Lỗi Phần 1 không bị bộ dịch mới nhận nhầm.
  for (const d of Object.values(DAU_CHAN_XOA)) assert.equal(loaiVuongXoa(new Error(`bad JSON path: '${d}'`)), null, d);
});

test("khuôn câu đếm và câu gác: gacTuDem = câu gác với «<biểu thức> > 0»; câu đếm đặt tên cột theo mã", () => {
  assert.equal(gacTuDem("so_du", "(SELECT 2)"), `SELECT json_extract('{}', '${DAU_VUONG_XOA.so_du}') WHERE (SELECT 2) > 0`);
  assert.equal(cauDemVuongMau([["so_du", "(SELECT 2)"], ["han_muc_tra_sau", "(SELECT 0)"]]), "SELECT (SELECT 2) AS so_du, (SELECT 0) AS han_muc_tra_sau");
  const db = new DatabaseSync(":memory:");
  assert.deepEqual({ ...(db.prepare(cauDemVuongMau([["so_du", "(SELECT 2)"], ["han_muc_tra_sau", "(SELECT 0)"]])).get() as object) }, { so_du: 2, han_muc_tra_sau: 0 });
});

test("vuongTuDem: chỉ mục có số > 0, theo thứ tự cố định của DAU_VUONG_XOA; câu nêu số, không chuỗi rỗng, không «undefined»; rỗng ⇒ được xoá", () => {
  assert.deepEqual(vuongTuDem({}), []);
  assert.deepEqual(vuongTuDem({ so_du: 0, don_chua_xoa: 0 }), []);
  const ra = vuongTuDem({ quan_he_mo: 2, don_chua_xoa: 3, so_du: 1 });
  assert.deepEqual(ra.map((v) => v.ma), ["don_chua_xoa", "so_du", "quan_he_mo"]);
  assert.match(ra[0]!.cau, /\b3\b/);
  for (const ma of MA) {
    const cau = CAU_VUONG_XOA[ma](7);
    assert.ok(cau.trim().length > 10 && !/undefined|NaN|null/.test(cau), ma);
    assert.match(cau, /[.!]$/, `${ma}: câu trọn vẹn`);
    assert.equal(/\d{9,}|@/.test(cau), false, `${ma}: không SĐT, email`);
  }
});

test("ruling 6: câu «còn quan hệ mở» nói màn để đóng và nói người không phải Quản trị phải nhờ Quản trị", () => {
  const cau = CAU_VUONG_XOA.quan_he_mo(2);
  assert.match(cau, /«Danh bạ»/);
  assert.match(cau, /nhờ Quản trị/);
  assert.match(CAU_VUONG_XOA.quan_ly_to_chuc(1), /nhờ Quản trị/);
});

test("thoả thuận thương mại: câu nêu từng thứ và màn để đóng (P2-2)", () => {
  assert.match(CAU_VUONG_XOA.dieu_khoan_cung_ung(1), /«Nhà cung cấp»/);
  assert.match(CAU_VUONG_XOA.muc_hoa_hong_rieng(1), /«Hoa hồng đối tác»/);
  assert.match(CAU_VUONG_XOA.cap_rieng(1), /«Cấp độ đại lý»/);
  assert.match(CAU_VUONG_XOA.han_muc_tra_sau(1), /«Cấp độ đại lý»/);
});

// ---- Task 3: phần thuần của route Xoá / Khôi phục hồ sơ, tài khoản ----------------------------------------------------------------------------------------
test("lyDoCotThungRac: lý do Xoá để trống / thiếu ô ⇒ NULL (cột reason nhận NULL — 0198); có chữ ⇒ bản đã cắt trắng", () => {
  for (const v of [undefined, null, "", "   "]) assert.equal(lyDoCotThungRac(v), null, JSON.stringify(v));
  assert.equal(lyDoCotThungRac("  Nhập trùng hồ sơ  "), "Nhập trùng hồ sơ");
  assert.equal(lyDoCotThungRac("ab"), "ab", "Xoá không chặn lý do ngắn (chủ 2026-12-03)");
});

test("HTTP_TU_CHOI_XOA_BAN_GHI: từ chối vì quyền / phạm vi ⇒ 403; vì trạng thái dữ liệu (công ty chủ, gắn tài khoản, đã gộp, chính mình) ⇒ 409", () => {
  const ma: MaTuChoiXoa[] = ["khong_co_quyen_xoa", "ngoai_pham_vi", "don_co_tien", "la_cong_ty_chu", "ho_so_gan_tai_khoan", "ho_so_da_gop", "chinh_minh", "tai_khoan_cap_tren", "tai_khoan_giu_tien"];
  const ra = Object.fromEntries(ma.map((m) => [m, HTTP_TU_CHOI_XOA_BAN_GHI(m)]));
  assert.deepEqual(ra, {
    khong_co_quyen_xoa: 403, ngoai_pham_vi: 403, don_co_tien: 403, la_cong_ty_chu: 409, ho_so_gan_tai_khoan: 409, ho_so_da_gop: 409, chinh_minh: 409, tai_khoan_cap_tren: 403, tai_khoan_giu_tien: 403,
  });
});

test("thanVuongXoa: 409 «còn vướng» nêu MỌI câu (mỗi câu một dòng) và danh sách mã; vuongSauGac: đọc lại rỗng ⇒ câu «vừa đổi» của chính câu gác, không «Còn 0 …»", () => {
  const v = vuongTuDem({ don_chua_xoa: 2, quan_he_mo: 1 });
  const than = thanVuongXoa(v);
  assert.equal(than.error.code, MA_CON_VUONG);
  assert.equal(than.error.message, `${v[0]!.cau}\n${v[1]!.cau}`);
  assert.deepEqual(than.vuong, v);
  // Đặc tả 2026-12-08 (chỉ dẫn khi vướng): danh sách mã cũng nằm TRONG `error` — trình duyệt chỉ giữ `error` (ApiError.details) để dựng từng dòng có nút «Mở …».
  assert.deepEqual(than.error.vuong, v);
  assert.deepEqual(vuongSauGac(v, "so_du"), v, "đọc lại còn vướng ⇒ dùng câu đọc lại");
  assert.deepEqual(vuongSauGac([], "tap_ho_so_doi"), [{ ma: "tap_ho_so_doi", cau: CAU_VUONG_XOA.tap_ho_so_doi(0) }]);
  assert.deepEqual(vuongSauGac([], "don_chua_xoa"), [{ ma: "don_chua_xoa", cau: CAU_VUA_DOI_XOA }]);
  assert.doesNotMatch(CAU_VUA_DOI_XOA, /\b0\b/);
});

test("dấu «hồ sơ vừa gắn tài khoản» (câu gác riêng của lô Xoá hồ sơ): không nằm trong / không chứa dấu nào khác; loaiVuongXoa không nhận nó, laHoSoVuaGanTaiKhoan nhận", () => {
  const khac = [...Object.values(DAU_VUONG_XOA), ...Object.values(DAU_CHAN_XOA), ...Object.values(DAU_CHAN_QUYEN_XOA)];
  for (const d of khac) assert.ok(!d.includes(DAU_HO_SO_VUA_GAN_TAI_KHOAN) && !DAU_HO_SO_VUA_GAN_TAI_KHOAN.includes(d), d);
  const db = new DatabaseSync(":memory:");
  let loi: unknown = null;
  try { db.prepare(`SELECT json_extract('{}', '${DAU_HO_SO_VUA_GAN_TAI_KHOAN}') WHERE 1`).all(); } catch (e) { loi = e; }
  assert.ok(loi, "câu gác điều kiện đúng phải ném");
  assert.equal(laHoSoVuaGanTaiKhoan(loi), true);
  assert.equal(loaiVuongXoa(loi), null);
  assert.equal(laHoSoVuaGanTaiKhoan(new Error("vuong_xoa_so_du_cong_no")), false);
});

// ADR-0281 Đ3 mục 4 (chủ duyệt 22/12/2026): câu báo không xoá được hồ sơ vì còn số dư thêm chữ «nộp trước» vào danh sách khoản; phép kiểm giữ nguyên.
test("ADR-0281: câu báo còn số dư kể cả khoản «nộp trước»", async () => {
  const m = await import("./thung-rac-ho-so.ts");
  const cau = (Object.values(m).find((v) => v && typeof v === "object" && typeof (v as { so_du?: unknown }).so_du === "function") as { so_du: (n: number) => string }).so_du(1);
  assert.match(cau, /còn tiền «đang giữ», «công ty nợ», «nộp trước» hoặc khoản phải nộp theo quyết định ai chịu khác 0/);
});
