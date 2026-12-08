// ADR-0247 (gói NỀN, 2026-12-08) — KHUNG route «Xoá» / «Khôi phục» / «Dữ liệu đã xoá» của xe, giấy tờ xe, giấy tờ của hồ sơ, địa điểm qua ROUTE THẬT (khung tests/audit/harness.mjs —
// router + mọi module trên SQLite dựng từ migrations, gốc lắp ráp thật). Bài này ghim CỔNG QUYỀN và thứ tự mã đã chốt (kế hoạch docs/superpowers/plans/2026-12-08-nut-xoa-xe-giay-to-dia-diem.md,
// mục F7): 403 thiếu ô `data.trash` → 404 → 403 ngoài phạm vi (ADR-0247 Đ2, tiêu chí 5: Kế toán, Quản lý bán hàng có «Quyền xoá» vẫn bị từ chối) → 400 lý do → 409 đã xoá; Khôi phục và
// danh sách: chỉ ô `data.restore`. Sau các cổng đó thân nghiệp vụ CHƯA dựng: route trả 503 `chua_dung` — các dòng `KHUNG(...)` dưới đây ghim điều đó; gói Vận chuyển / Hồ sơ / Địa điểm dựng
// thân thật thì những dòng ấy ĐỎ, thay bằng kết quả thật (các dòng cổng quyền giữ nguyên). Cuối tệp: các hàm ĐỌC dấu của ba tệp repo chạy trên lược đồ thật.
// Tên, số ở đây là dữ liệu GIẢ.
import { test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { seedStaff, world } from "../tests/audit/harness.mjs";
import { CAU_NGOAI_PHAM_VI_THEO_LOAI, CAU_TU_CHOI_XOA } from "./shared/quyen-xoa.ts";
import { MA_CHUA_DUNG_XOA } from "./shared/thung-rac-cau-hinh.ts";
import { giayToXeTrongThungRac, laVaDongMoThungRacXe, maGiayToXeDaXoa, maXeDaXoa, xeTrongThungRac } from "./modules/van-chuyen/thung-rac-repo.ts";
import { giayToNguoiTrongThungRac, giayToToChucTrongThungRac, maGiayToNguoiDaXoa, maGiayToToChucDaXoa } from "./modules/parties/giay-to-thung-rac-repo.ts";
import { diaDiemTrongThungRac, laVaDongMoThungRacDiaDiem, maDiaDiemDaXoa } from "./modules/locations/thung-rac-repo.ts";

const SUP = "0e247000-0000-4000-8000-000000000001"; // Quản trị hệ thống (có data.restore)
const QT = "0e247000-0000-4000-8000-000000000002"; // Quản trị + Quyền xoá
const ADM = "0e247000-0000-4000-8000-000000000003"; // Quản trị KHÔNG có Quyền xoá
const KT = "0e247000-0000-4000-8000-000000000004"; // Kế toán + Quyền xoá
const QL = "0e247000-0000-4000-8000-000000000005"; // Quản lý bán hàng + Quyền xoá
const XE = "0e247000-0000-4000-8000-0000000000a1";
const GTX = "0e247000-0000-4000-8000-0000000000a2";
const DD = "0e247000-0000-4000-8000-0000000000a3";
const KHACH = "0e247000-0000-4000-8000-0000000000a4"; // hồ sơ người không gắn tài khoản
const GTN = "0e247000-0000-4000-8000-0000000000a5";
const TC = "0e247000-0000-4000-8000-0000000000a6"; // hồ sơ tổ chức
const GTT = "0e247000-0000-4000-8000-0000000000a7";
const KHONG_CO = "0e247000-0000-4000-8000-0000000000ff";
const T = "2026-12-01T03:00:00.000Z";

function setup() {
  const w = world();
  seedStaff(w.sqlite, { id: SUP, phone: "0907247001", name: "Chủ", perms: ["SUPER_ADMIN"] });
  seedStaff(w.sqlite, { id: QT, phone: "0907247002", name: "Quản Trị Xoá", perms: ["ADMIN", "DATA_TRASH"] });
  seedStaff(w.sqlite, { id: ADM, phone: "0907247003", name: "Quản Trị", perms: ["ADMIN"] });
  seedStaff(w.sqlite, { id: KT, phone: "0907247004", name: "Kế Toán Xoá", perms: ["ACCOUNTING", "DATA_TRASH"] });
  seedStaff(w.sqlite, { id: QL, phone: "0907247005", name: "Quản Lý Xoá", perms: ["SALES", "SALES_MANAGER", "DATA_TRASH"] });
  const run = (sql: string, ...a: (string | number | null)[]) => w.sqlite.prepare(sql).run(...a);
  const chu = (w.q("SELECT party_id FROM v_pty_owner_company")[0] as { party_id: string }).party_id;
  run(`INSERT INTO vc_vehicle (id, plate_number, plate_key, chassis_number, chassis_key, name, model_year, passenger_capacity, owner_party_id, status, valid_from_date, created_at, updated_at)
    VALUES (?, '79B-247.01', '79B24701', 'KHUNG247A', 'KHUNG247A', 'Xe thử', 2020, 15, ?, 'active', '2026-09-01', ?, ?)`, XE, chu, T, T);
  run(`INSERT INTO vc_vehicle_document (id, vehicle_id, document_type_code, document_number, issued_date, expiry_date, previous_id, created_at, updated_at)
    VALUES (?, ?, 'INSPECTION', 'KD-247', '2026-01-01', '2027-01-01', NULL, ?, ?)`, GTX, XE, T, T);
  run("INSERT INTO loc_location (id, code, name, location_type_code, sort_order, active, created_at, updated_at) VALUES (?, 'DD_THU_247', 'Điểm thử', 'OFFICE', 50, 1, ?, ?)", DD, T, T);
  run("INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES (?, 'PERSON', 'Khách Thử', 1, ?, ?)", KHACH, T, T);
  run("INSERT INTO pty_person (party_id, given_name, created_at, updated_at) VALUES (?, 'Khách Thử', ?, ?)", KHACH, T, T);
  run(`INSERT INTO pty_person_document (id, party_id, document_type_code, document_number, number_key, issued_date, issued_place, expiry_date, created_at, created_by, updated_at, updated_by)
    VALUES (?, ?, 'CCCD', '079247000111', '079247000111', '2020-01-01', 'Nơi cấp thử', '2035-01-01', ?, 's-1', ?, 's-1')`, GTN, KHACH, T, T);
  run("INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES (?, 'ORGANIZATION', 'Tổ Chức Thử', 1, ?, ?)", TC, T, T);
  run("INSERT INTO pty_organization (party_id, created_at, updated_at) VALUES (?, ?, ?)", TC, T, T);
  run(`INSERT INTO pty_organization_document (id, party_id, document_type_code, document_number, number_key, issued_date, issued_place, expiry_date, created_at, created_by, updated_at, updated_by)
    VALUES (?, ?, 'GPKD', '4200247001', '4200247001', '2020-01-01', 'Nơi cấp thử', NULL, ?, 's-1', ?, 's-1')`, GTT, TC, T, T);
  return { w, run };
}
type W = ReturnType<typeof setup>["w"];
const goi = (w: W, as: string, method: string, duong: string, body?: unknown) => w.call(method, duong, { as, body });
const ma = (r: { json: any }) => r.json?.error?.code as string | undefined;
/** Thân nghiệp vụ chưa dựng: 503 `chua_dung`. Gói module dựng thân thật thì dòng gọi hàm này đỏ — thay bằng kết quả thật. */
const KHUNG = (r: { status: number; json: any; text: string }, viec: string) => {
  assert.equal(r.status, 503, `${viec}: ${r.text}`);
  assert.equal(ma(r), MA_CHUA_DUNG_XOA, viec);
};
/** Đường dẫn của gói ĐÃ dựng thân thật — các dòng KHUNG bỏ qua chúng; ca thật nằm ở bài của gói (địa điểm: src/modules/locations/thung-rac.test.ts). Gói nào dựng xong thì thêm tiền tố của mình. */
const DA_DUNG_THAN: readonly string[] = ["/api/locations/", "/api/van-chuyen/", "/api/parties/"]; // van-chuyen: ca thật ở src/modules/van-chuyen/thung-rac-xe.test.ts; parties: src/modules/parties/giay-to-thung-rac.test.ts
const conKhung = (duong: string): boolean => !DA_DUNG_THAN.some((p) => duong.startsWith(p));
const dau = (run: ReturnType<typeof setup>["run"], bang: string, cot: string, id: string) =>
  run(`INSERT INTO ${bang} (id, ${cot}, deleted_at, deleted_by, reason, created_at, created_by, updated_at, updated_by) VALUES (?, ?, ?, 'nguoi-xoa', NULL, ?, 'nguoi-xoa', ?, 'nguoi-xoa')`, `dau-${id}`, id, T, T, T);

/** Bốn lệnh Xoá: đường dẫn của bản ghi có thật, của bản ghi không có, và câu «ngoài phạm vi» của loại. */
const XOA = [
  { ten: "xe", duong: `/api/van-chuyen/xe/${XE}/xoa`, khongCo: `/api/van-chuyen/xe/${KHONG_CO}/xoa`, cau: CAU_NGOAI_PHAM_VI_THEO_LOAI.xe },
  { ten: "giấy tờ xe", duong: `/api/van-chuyen/xe/${XE}/giay-to/${GTX}/xoa`, khongCo: `/api/van-chuyen/xe/${XE}/giay-to/${KHONG_CO}/xoa`, cau: CAU_NGOAI_PHAM_VI_THEO_LOAI.xe },
  { ten: "giấy tờ của người", duong: `/api/parties/${KHACH}/documents/${GTN}/xoa`, khongCo: `/api/parties/${KHONG_CO}/documents/${GTN}/xoa`, cau: CAU_NGOAI_PHAM_VI_THEO_LOAI.giay_to_ho_so },
  { ten: "giấy tờ của tổ chức", duong: `/api/parties/${TC}/documents/${GTT}/xoa`, khongCo: `/api/parties/${KHONG_CO}/documents/${GTT}/xoa`, cau: CAU_NGOAI_PHAM_VI_THEO_LOAI.giay_to_ho_so },
  { ten: "địa điểm", duong: `/api/locations/${DD}/xoa`, khongCo: `/api/locations/${KHONG_CO}/xoa`, cau: CAU_NGOAI_PHAM_VI_THEO_LOAI.dia_diem },
];
const KHOI_PHUC = [
  { ten: "xe", duong: `/api/van-chuyen/xe/${XE}/khoi-phuc`, khongCo: `/api/van-chuyen/xe/${KHONG_CO}/khoi-phuc` },
  { ten: "giấy tờ xe", duong: `/api/van-chuyen/xe/${XE}/giay-to/${GTX}/khoi-phuc`, khongCo: `/api/van-chuyen/xe/${XE}/giay-to/${KHONG_CO}/khoi-phuc` },
  { ten: "giấy tờ của người", duong: `/api/parties/${KHACH}/documents/${GTN}/khoi-phuc`, khongCo: `/api/parties/${KHONG_CO}/documents/${GTN}/khoi-phuc` },
  { ten: "giấy tờ của tổ chức", duong: `/api/parties/${TC}/documents/${GTT}/khoi-phuc`, khongCo: `/api/parties/${KHONG_CO}/documents/${GTT}/khoi-phuc` },
  { ten: "địa điểm", duong: `/api/locations/${DD}/khoi-phuc`, khongCo: `/api/locations/${KHONG_CO}/khoi-phuc` },
];
const DANH_SACH = ["/api/van-chuyen/thung-rac", "/api/parties/documents/thung-rac", "/api/locations/thung-rac"];

test("Xoá (năm loại): thiếu «Quyền xoá» ⇒ 403 khong_co_quyen_xoa TRƯỚC mọi câu đọc (kể cả mã không có); có «Quyền xoá»: mã không có ⇒ 404; Kế toán, Quản lý bán hàng ⇒ 403 ngoai_pham_vi đúng câu của loại (tiêu chí 5)", async () => {
  const { w } = setup();
  for (const x of XOA) {
    for (const d of [x.duong, x.khongCo]) {
      const r = await goi(w, ADM, "POST", d, {});
      assert.equal(r.status, 403, `${x.ten}: Quản trị không có Quyền xoá — ${r.text}`);
      assert.equal(ma(r), "khong_co_quyen_xoa");
      assert.equal(r.json.error.message, CAU_TU_CHOI_XOA.khong_co_quyen_xoa);
    }
    assert.equal((await goi(w, QT, "POST", x.khongCo, {})).status, 404, `${x.ten}: mã không có`);
    for (const ghe of [KT, QL]) {
      const r = await goi(w, ghe, "POST", x.duong, {});
      assert.equal(r.status, 403, `${x.ten}: ${ghe} — ${r.text}`);
      assert.equal(ma(r), "ngoai_pham_vi", x.ten);
      assert.equal(r.json.error.message, x.cau, x.ten);
    }
  }
  assert.equal(w.q("SELECT (SELECT count(*) FROM vc_vehicle_trash) + (SELECT count(*) FROM vc_vehicle_document_trash) + (SELECT count(*) FROM pty_person_document_trash) + (SELECT count(*) FROM pty_organization_document_trash) + (SELECT count(*) FROM loc_location_trash) AS n")[0].n, 0, "không lệnh nào ghi dấu");
});

test("Xoá: Quản trị có «Quyền xoá» và Quản trị hệ thống qua đủ cổng quyền; lý do sai kiểu ⇒ 400 (xe, giấy tờ xe, địa điểm); thân nghiệp vụ chưa dựng ⇒ 503 chua_dung", async () => {
  const { w } = setup();
  for (const x of XOA) {
    if (!x.ten.startsWith("giấy tờ của")) assert.equal((await goi(w, QT, "POST", x.duong, { lyDo: 5 })).status, 400, `${x.ten}: lý do không phải chữ`);
    if (!conKhung(x.duong)) continue;
    KHUNG(await goi(w, QT, "POST", x.duong, { lyDo: "Nhập nhầm" }), `${x.ten} — Quản trị có Quyền xoá`);
    KHUNG(await goi(w, SUP, "POST", x.duong, {}), `${x.ten} — Quản trị hệ thống, không nêu lý do`);
  }
});

test("Xoá bản ghi ĐÃ có dấu ⇒ 409 da_xoa (không 410, không tới thân): xe, giấy tờ xe, địa điểm", async () => {
  const { w, run } = setup();
  run("UPDATE vc_vehicle_document SET voided_at = ?, updated_at = ? WHERE id = ?", T, T, GTX);
  dau(run, "vc_vehicle_document_trash", "vehicle_document_id", GTX);
  run("UPDATE loc_location SET active = 0, updated_at = ? WHERE id = ?", T, DD);
  dau(run, "loc_location_trash", "location_id", DD);
  for (const d of [`/api/van-chuyen/xe/${XE}/giay-to/${GTX}/xoa`, `/api/locations/${DD}/xoa`]) {
    const r = await goi(w, QT, "POST", d, {});
    assert.equal(r.status, 409, `${d}: ${r.text}`);
    assert.equal(ma(r), "da_xoa");
  }
  run("UPDATE vc_vehicle SET status = 'retired', valid_to_date = '2026-12-01', updated_at = ? WHERE id = ?", T, XE);
  dau(run, "vc_vehicle_trash", "vehicle_id", XE);
  const r = await goi(w, QT, "POST", `/api/van-chuyen/xe/${XE}/xoa`, {});
  assert.equal(r.status, 409, r.text);
  assert.equal(ma(r), "da_xoa");
});

test("giấy tờ của hồ sơ: luật cấp bậc — Quản trị có «Quyền xoá» không xoá được giấy tờ của hồ sơ gắn tài khoản Quản trị hệ thống (403 ngoai_pham_vi); hồ sơ đã xoá ⇒ 410 cho cả Xoá lẫn Khôi phục", async () => {
  const { w, run } = setup();
  run(`INSERT INTO pty_person_document (id, party_id, document_type_code, document_number, number_key, issued_date, issued_place, expiry_date, created_at, created_by, updated_at, updated_by)
    VALUES ('gt-cua-chu', ?, 'CCCD', '079247000999', '079247000999', '2020-01-01', 'Nơi cấp thử', '2035-01-01', ?, 's-1', ?, 's-1')`, `pty-${SUP}`, T, T);
  const capTren = await goi(w, QT, "POST", `/api/parties/pty-${SUP}/documents/gt-cua-chu/xoa`, {});
  assert.equal(capTren.status, 403, capTren.text);
  assert.equal(ma(capTren), "ngoai_pham_vi");
  assert.equal(capTren.json.error.message, CAU_NGOAI_PHAM_VI_THEO_LOAI.giay_to_ho_so);
  const cuaMinh = await goi(w, SUP, "POST", `/api/parties/pty-${SUP}/documents/gt-cua-chu/xoa`, {}); // gói 2: thân thật — Quản trị hệ thống xoá được giấy tờ của chính hồ sơ mình
  assert.equal(cuaMinh.status, 200, cuaMinh.text);
  // Hồ sơ đã xoá: cổng hồ sơ trả 410 SAU cổng quyền, cho mọi người kể cả Quản trị hệ thống.
  run(`INSERT INTO pty_party_trash (id, party_id, nguon, deleted_at, deleted_by, reason, created_at, created_by, updated_at, updated_by) VALUES ('thr-khach', ?, 'HO_SO', ?, 'nguoi-xoa', NULL, ?, 'nguoi-xoa', ?, 'nguoi-xoa')`, KHACH, T, T, T);
  for (const [ghe, d] of [[QT, `/api/parties/${KHACH}/documents/${GTN}/xoa`], [SUP, `/api/parties/${KHACH}/documents/${GTN}/xoa`], [SUP, `/api/parties/${KHACH}/documents/${GTN}/khoi-phuc`]] as const) {
    const r = await goi(w, ghe, "POST", d, { lyDo: "Lý do thử" });
    assert.equal(r.status, 410, `${d}: ${r.text}`);
    assert.equal(ma(r), "da_xoa");
  }
  assert.equal((await goi(w, KT, "POST", `/api/parties/${KHACH}/documents/${GTN}/xoa`, {})).status, 403, "ghế ngoài phạm vi vẫn 403, không dò được hồ sơ nào đã xoá");
});

test("Khôi phục và danh sách «Dữ liệu đã xoá»: chỉ ô data.restore — Quản trị (kể cả có «Quyền xoá»), Kế toán, Quản lý bán hàng ⇒ 403; Quản trị hệ thống: mã không có ⇒ 404, còn lại tới thân chưa dựng (503 chua_dung)", async () => {
  const { w } = setup();
  for (const ghe of [QT, ADM, KT, QL]) {
    for (const d of DANH_SACH) assert.equal((await goi(w, ghe, "GET", d)).status, 403, `${ghe} GET ${d}`);
    for (const k of KHOI_PHUC) {
      const r = await goi(w, ghe, "POST", k.duong, { lyDo: "Xoá nhầm, lấy lại" });
      assert.equal(r.status, 403, `${ghe} khôi phục ${k.ten}`);
      assert.equal(ma(r), "forbidden");
    }
  }
  for (const d of DANH_SACH) if (conKhung(d)) KHUNG(await goi(w, SUP, "GET", d), `GET ${d}`);
  for (const k of KHOI_PHUC) {
    assert.equal((await goi(w, SUP, "POST", k.khongCo, { lyDo: "Xoá nhầm, lấy lại" })).status, 404, `${k.ten}: mã không có`);
    if (conKhung(k.duong)) KHUNG(await goi(w, SUP, "POST", k.duong, { lyDo: "Xoá nhầm, lấy lại" }), `khôi phục ${k.ten}`);
  }
});

test("hàm ĐỌC dấu của ba tệp repo (cổng `ctx.chanGhiCauHinhDaXoa` và tập mã đã xoá dùng chúng): chưa có dấu ⇒ false / tập rỗng; có dòng mở ⇒ true / có mã; dòng thứ hai ⇒ lỗi chỉ mục được nhận ra", async () => {
  const { w, run } = setup();
  const db = w.env.DB as D1Database;
  assert.deepEqual([await xeTrongThungRac(db, XE), await giayToXeTrongThungRac(db, GTX), await giayToNguoiTrongThungRac(db, GTN), await giayToToChucTrongThungRac(db, GTT), await diaDiemTrongThungRac(db, DD)], [false, false, false, false, false]);
  for (const tap of [await maXeDaXoa(db), await maGiayToXeDaXoa(db), await maGiayToNguoiDaXoa(db), await maGiayToToChucDaXoa(db), await maDiaDiemDaXoa(db)]) assert.equal(tap.size, 0);
  // Đưa về trạng thái nghỉ rồi ghi dấu (đúng thứ tự lô Xoá một bước).
  run("UPDATE vc_vehicle_document SET voided_at = ?, updated_at = ? WHERE id = ?", T, T, GTX);
  dau(run, "vc_vehicle_document_trash", "vehicle_document_id", GTX);
  run("UPDATE vc_vehicle SET status = 'retired', valid_to_date = '2026-12-01', updated_at = ? WHERE id = ?", T, XE);
  dau(run, "vc_vehicle_trash", "vehicle_id", XE);
  run("UPDATE pty_person_document SET voided_at = ?, updated_at = ? WHERE id = ?", T, T, GTN);
  dau(run, "pty_person_document_trash", "person_document_id", GTN);
  run("UPDATE pty_organization_document SET voided_at = ?, updated_at = ? WHERE id = ?", T, T, GTT);
  dau(run, "pty_organization_document_trash", "organization_document_id", GTT);
  run("UPDATE loc_location SET active = 0, updated_at = ? WHERE id = ?", T, DD);
  dau(run, "loc_location_trash", "location_id", DD);
  assert.deepEqual([await xeTrongThungRac(db, XE), await giayToXeTrongThungRac(db, GTX), await giayToNguoiTrongThungRac(db, GTN), await giayToToChucTrongThungRac(db, GTT), await diaDiemTrongThungRac(db, DD)], [true, true, true, true, true]);
  assert.deepEqual([[...(await maXeDaXoa(db))], [...(await maGiayToXeDaXoa(db))], [...(await maGiayToNguoiDaXoa(db))], [...(await maGiayToToChucDaXoa(db))], [...(await maDiaDiemDaXoa(db))]], [[XE], [GTX], [GTN], [GTT], [DD]]);
  assert.equal(await xeTrongThungRac(db, KHONG_CO), false, "mã khác không dính");
  for (const [bang, cot, id, nhan] of [["vc_vehicle_trash", "vehicle_id", XE, laVaDongMoThungRacXe], ["loc_location_trash", "location_id", DD, laVaDongMoThungRacDiaDiem]] as const) {
    let loi: unknown = null;
    try {
      run(`INSERT INTO ${bang} (id, ${cot}, deleted_at, deleted_by, reason, created_at, created_by, updated_at, updated_by) VALUES ('dau-lan-hai', ?, ?, 'x', NULL, ?, 'x', ?, 'x')`, id, T, T, T);
    } catch (e) {
      loi = e;
    }
    assert.equal(nhan(loi), true, `${bang}: dòng mở thứ hai phải vấp chỉ mục và được hàm dịch lỗi nhận ra`);
  }
});
