// BÀI QUÉT ĐƯỜNG GHI CỦA CẤU HÌNH ĐÃ XOÁ — dịch vụ, vai trò (loại đối tác), cấp độ đại lý, mức hoa hồng (ADR-0238 Phần 3, Task 4 Bước 2; ADR-0238 Đ1; ADR-0164 Đ4; Hiến chương 5.1).
// Ruling 1, 4 của sổ điều phối docs/superpowers/plans/2026-12-03-xoa-du-lieu-phan-3-thi-cong-nhat-ky.md. Khuôn src/thung-rac-ho-so-ghi.test.ts (Phần 2). Danh sách và lý do:
// tests/audit/thung-rac-cau-hinh-ghi-ds.mjs. Bộ gom route và bộ bắt «kết quả cổng phải được dùng» DÙNG CHUNG: tests/audit/gom-route.mjs.
//
// LUẬT TĨNH (thân handler đã che chuỗi / chú thích):
//   (1) MỌI route POST / PUT / PATCH / DELETE đã đăng ký thuộc ĐÚNG MỘT nhóm: «qua cổng» (thân GỌI `chanGhiCauHinhDaXoa(` và DÙNG kết quả), «không chạm», «miễn», «chưa gắn cổng».
//   (2) «Qua cổng»: MỖI lời gọi cổng có dùng kết quả đứng SAU lời hỏi quyền đầu tiên, TRƯỚC `.batch(` và `json(` đầu tiên — kể cả route bắt lỗi lô chung thành 409 (khuôn lệnh gán
//       nhóm, việc hoãn Task 1 «a»): 410 phải trả trước lô.
//   (3) Bảng sống DA_GAN_CONG_CAU_HINH: tập loại (đối số đầu — chuỗi viết sẵn) của mọi lời gọi cổng có dùng kết quả BẰNG tập ở bảng; đối số đầu không viết sẵn ⇒ đỏ.
//   (4) Danh sách không thừa, rời nhau, lý do ≥ 40 ký tự; trần miễn / chưa gắn cổng chỉ hạ; sàn «cần cổng»; đường dẫn mang mã cấu hình không «không chạm».
// CA CHẠY THẬT (khung tests/audit/harness.mjs): cổng mới của Task 4 (`POST /api/ve/lo/:id/ve` — đỏ trước), ba cổng Task 3 trước chỉ kiểm bằng đọc mã (duyệt phiếu đăng ký chọn vai
// trò đã xoá; điều kiện «cấp» của mức phí đưa đón; vế vai trò / cấp của «Đổi» / «Sửa» mức), và lập đơn với mã dịch vụ đã xoá trả giống hệt mã không có (nhóm miễn, ruling 2).
// GIỚI HẠN: canh QUÊN, không canh CỐ Ý — không biết mã đưa vào cổng có đúng bản ghi của route không. Xếp «không chạm» / «miễn» dựa vào người xếp đọc thân.
import { test } from "node:test";
import assert from "node:assert/strict";
import { maskSource } from "../scripts/source-mask-lib.mjs";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { WRITE_METHODS, caTuKiemCong, collectRoutes, key, loiThuTuCong, viTriCongDaDung, type RouteInfo } from "../tests/audit/gom-route.mjs";
import {
  CHUA_GAN_CONG_CAU_HINH, DA_GAN_CONG_CAU_HINH, KHONG_CHAM_CAU_HINH, LENH_XOA_BAN_MOT, LENH_XOA_VAN_HANH, LOAI_CONG_CAU_HINH, MANG_MA_BAN_MOT, MANG_MA_CAU_HINH, MANG_MA_VAN_HANH, MIEN_GHI_CAU_HINH, SAN_CAN_CONG_CAU_HINH,
  TRAN_CHUA_GAN_CONG_CAU_HINH, TRAN_MIEN_CAU_HINH,
} from "../tests/audit/thung-rac-cau-hinh-ghi-ds.mjs";
import { seedStaff, world } from "../tests/audit/harness.mjs";
import { CAU_DA_XOA } from "./shared/thung-rac.ts";
import { DK_COOKIE, taoPhienDangKy } from "./modules/dang-ky/phien.ts";

const CONG = "chanGhiCauHinhDaXoa";
const KHONG_CHAM = KHONG_CHAM_CAU_HINH as Record<string, string>;
const MIEN = MIEN_GHI_CAU_HINH as Record<string, string>;
const CHUA = CHUA_GAN_CONG_CAU_HINH as Record<string, { task: string; ghiChu: string }>;
const BANG = DA_GAN_CONG_CAU_HINH as Record<string, string[]>;

/**
 * Mọi lời gọi cổng CÓ DÙNG kết quả trong thân: [vị trí, loại]. Dùng lại ĐÚNG bộ bắt chung `viTriCongDaDung` (lấy lời gọi dùng kết quả đầu tiên, xoá tên ở đó cùng độ dài, hỏi lại).
 * Loại đọc từ thân CHƯA che ở cùng vị trí (che giữ độ dài); đối số đầu không phải chuỗi viết sẵn ⇒ loại null.
 */
export function loiGoiCong(than: string): { viTri: number; loai: string | null }[] {
  let masked = maskSource(than);
  const ra: { viTri: number; loai: string | null }[] = [];
  for (let v = viTriCongDaDung(masked, CONG); v !== -1; v = viTriCongDaDung(masked, CONG)) {
    const m = /^\s*\(\s*"(\w+)"/.exec(than.slice(v + CONG.length));
    ra.push({ viTri: v, loai: m ? m[1]! : null });
    masked = masked.slice(0, v) + " ".repeat(CONG.length) + masked.slice(v + CONG.length);
  }
  return ra;
}

const routes = collectRoutes() as RouteInfo[];
const ghi = routes.filter((r) => WRITE_METHODS.has(r.method));
const ghiTheoKhoa = new Map(ghi.map((r) => [key(r.method, r.path), r]));

test("CONG_CAU_HINH_DA_XOA: mọi route ghi thuộc ĐÚNG MỘT nhóm — qua cổng cấu hình (sau lời hỏi quyền đầu tiên, trước lô ghi và thân trả về), không chạm, miễn, hoặc chưa gắn cổng", () => {
  assert.ok(ghi.length >= 350, `chống bài rỗng: ${ghi.length} route ghi`);
  const loi: string[] = [];
  let quaCong = 0;
  for (const r of ghi) {
    const k = key(r.method, r.path);
    const cong = loiGoiCong(r.body);
    const nhom = [cong.length > 0 && "qua cổng", k in KHONG_CHAM && "không chạm", k in MIEN && "miễn", k in CHUA && "chưa gắn cổng"].filter(Boolean);
    if (nhom.length !== 1) {
      loi.push(`${k} (${r.module}): ${nhom.length === 0 ? "CHƯA XẾP NHÓM — gọi chanGhiCauHinhDaXoa(\"<loại>\", <mã>) sau cổng quyền, hoặc khai ở tests/audit/thung-rac-cau-hinh-ghi-ds.mjs" : `ở ${nhom.join(" + ")}`}`);
      continue;
    }
    if (cong.length === 0) continue;
    quaCong++;
    for (const l of loiThuTuCong(maskSource(r.body), [CONG])) loi.push(`${k}: ${l}`);
  }
  assert.deepEqual(loi, []);
  const chua = Object.keys(CHUA).length;
  assert.ok(quaCong + chua >= SAN_CAN_CONG_CAU_HINH, `route qua cổng (${quaCong}) + chưa gắn cổng (${chua}) < SAN_CAN_CONG_CAU_HINH ${SAN_CAN_CONG_CAU_HINH}: một route rời cổng mà không nói vì sao`);
});

test("CONG_CAU_HINH_DA_XOA: bảng sống «route → tập loại cổng» — mọi route qua cổng có tên, tập loại viết sẵn BẰNG bảng; mục nào cũng là route qua cổng", () => {
  const loi: string[] = [];
  const quaCong = new Set<string>();
  for (const r of ghi) {
    const k = key(r.method, r.path);
    const cong = loiGoiCong(r.body);
    if (cong.length === 0) continue;
    quaCong.add(k);
    if (cong.some((c) => c.loai === null)) { loi.push(`${k}: đối số đầu của chanGhiCauHinhDaXoa không phải chuỗi viết sẵn — bảng không đối chiếu được`); continue; }
    const tap = [...new Set(cong.map((c) => c.loai!))].sort();
    if (!BANG[k]) { loi.push(`${k}: qua cổng (${tap.join(", ")}) mà chưa có tên ở DA_GAN_CONG_CAU_HINH`); continue; }
    if (tap.some((l) => !(LOAI_CONG_CAU_HINH as string[]).includes(l))) loi.push(`${k}: loại lạ ${tap.join(", ")}`);
    if (JSON.stringify(tap) !== JSON.stringify([...BANG[k]!].sort())) loi.push(`${k}: thân gọi cổng loại [${tap.join(", ")}] ≠ bảng [${[...BANG[k]!].sort().join(", ")}] — sửa bảng có chủ đích`);
  }
  for (const k of Object.keys(BANG)) {
    if (!quaCong.has(k)) loi.push(`${k}: có tên ở DA_GAN_CONG_CAU_HINH mà thân không qua cổng`);
    if (k in CHUA) loi.push(`${k}: có tên ở cả DA_GAN_CONG_CAU_HINH và CHUA_GAN_CONG_CAU_HINH`);
  }
  assert.deepEqual(loi, []);
  assert.equal(Object.keys(BANG).length, quaCong.size, "số mục bảng = số route qua cổng");
});

test("CONG_CAU_HINH_DA_XOA: danh sách không thừa, rời nhau, có lý do; trần chỉ hạ; đường dẫn mang mã cấu hình không «không chạm»", () => {
  const loi: string[] = [];
  for (const [ten, ds] of [["KHONG_CHAM_CAU_HINH", KHONG_CHAM], ["MIEN_GHI_CAU_HINH", MIEN]] as const) {
    for (const [k, lyDo] of Object.entries(ds)) {
      if (!ghiTheoKhoa.has(k)) loi.push(`${ten}: ${k} không còn là route ghi — gỡ mục`);
      if (typeof lyDo !== "string" || lyDo.trim().length < 40) loi.push(`${ten}: ${k} thiếu lý do (≥ 40 ký tự)`);
    }
  }
  for (const [k, m] of Object.entries(CHUA)) {
    if (!ghiTheoKhoa.has(k)) loi.push(`CHUA_GAN_CONG_CAU_HINH: ${k} không còn là route ghi`);
    if (typeof m?.ghiChu !== "string" || m.ghiChu.trim().length < 40) loi.push(`CHUA_GAN_CONG_CAU_HINH: ${k}: thiếu ghi chú`);
  }
  const trung = Object.keys(KHONG_CHAM).filter((k) => k in MIEN || k in CHUA).concat(Object.keys(MIEN).filter((k) => k in CHUA));
  for (const k of trung) loi.push(`${k}: có tên ở hai danh sách`);
  for (const k of Object.keys(KHONG_CHAM)) if (MANG_MA_CAU_HINH.test(k.slice(k.indexOf(" ") + 1))) loi.push(`KHONG_CHAM_CAU_HINH: ${k} mang mã cấu hình trong đường dẫn — phải qua cổng hoặc «miễn» có tên`);
  assert.deepEqual(loi, []);
  assert.equal(Object.keys(MIEN).length, TRAN_MIEN_CAU_HINH, `nhóm miễn ${Object.keys(MIEN).length} mục ≠ TRAN_MIEN_CAU_HINH ${TRAN_MIEN_CAU_HINH} — gỡ mục thì hạ trần cùng lần lưu; thêm mục = nới, trình người điều phối`);
  assert.ok(TRAN_MIEN_CAU_HINH <= 25, "TRAN_MIEN_CAU_HINH chỉ được giảm (25 lúc lập 05/12/2026)");
  assert.equal(Object.keys(CHUA).length, TRAN_CHUA_GAN_CONG_CAU_HINH, "nhóm chưa gắn cổng ≠ trần");
  assert.equal(TRAN_CHUA_GAN_CONG_CAU_HINH, 0, "nhóm tạm luôn rỗng ở Phần 3: route sót cổng thì gắn cổng (bài đỏ trước)");
  assert.equal(SAN_CAN_CONG_CAU_HINH, 48, "SAN_CAN_CONG_CAU_HINH = 47 route Task 2, 3 + POST /api/ve/lo/:id/ve (Task 4); hạ sàn phải nói vì sao xếp lúc lập là sai");
});

test("ADR-0247: route ghi mang mã xe, giấy tờ, địa điểm trong đường dẫn không «không chạm», trừ đúng tám lệnh Xoá / Khôi phục", () => {
  const lenh = new Set<string>(LENH_XOA_VAN_HANH as string[]);
  const loi: string[] = [];
  for (const k of Object.keys(KHONG_CHAM)) {
    if (MANG_MA_VAN_HANH.test(k.slice(k.indexOf(" ") + 1)) && !lenh.has(k)) loi.push(`${k}: mang mã xe / giấy tờ / địa điểm — gắn cổng chanGhiCauHinhDaXoa rồi chuyển sang DA_GAN_CONG_CAU_HINH`);
  }
  for (const k of lenh) if (!ghiTheoKhoa.has(k)) loi.push(`LENH_XOA_VAN_HANH: ${k} không còn là route ghi — gỡ mục`);
  assert.deepEqual(loi, []);
  assert.ok(lenh.size <= 8, "LENH_XOA_VAN_HANH chỉ được co lại (8 lúc lập 08/12/2026)");
  for (const p of ["/api/van-chuyen/xe/:id", "/api/van-chuyen/xe/:id/giay-to/:did/gia-han", "/api/locations/:id", "/api/parties/:id/documents/:did/renew"]) assert.ok(MANG_MA_VAN_HANH.test(p), p);
  for (const p of ["/api/van-chuyen/xe", "/api/locations", "/api/parties/:id/documents", "/api/van-chuyen/chuyen/:id"]) assert.ok(!MANG_MA_VAN_HANH.test(p), p);
});

test("ADR-0267 bản một: route ghi mang mã chuyến xe, điểm đến, khu vực, nhóm dịch vụ, đặc điểm dịch vụ trong đường dẫn không «không chạm», trừ đúng mười lệnh Xoá / Khôi phục", () => {
  const lenh = new Set<string>(LENH_XOA_BAN_MOT as string[]);
  const loi: string[] = [];
  for (const k of Object.keys(KHONG_CHAM)) {
    if (MANG_MA_BAN_MOT.test(k.slice(k.indexOf(" ") + 1)) && !lenh.has(k)) loi.push(`${k}: mang mã chuyến xe / điểm đến / khu vực / nhóm / đặc điểm — gắn cổng chanGhiCauHinhDaXoa rồi chuyển sang DA_GAN_CONG_CAU_HINH`);
  }
  for (const k of lenh) {
    if (!ghiTheoKhoa.has(k)) loi.push(`LENH_XOA_BAN_MOT: ${k} không còn là route ghi — gỡ mục`);
    if (!(k in KHONG_CHAM)) loi.push(`LENH_XOA_BAN_MOT: ${k} phải ở «không chạm» (không xếp «miễn», không gắn cổng lên chính lệnh)`);
  }
  assert.deepEqual(loi, []);
  assert.ok(lenh.size <= 10, "LENH_XOA_BAN_MOT chỉ được co lại (10 lúc lập 12/12/2026)");
  for (const p of ["/api/van-chuyen/chuyen/:id", "/api/van-chuyen/chuyen/:id/chi-phi/dao", "/api/van-chuyen/cuoc-cua-toi/:id/xuat-ben", "/api/diem-den/:ma", "/api/location-zones/:code",
    "/api/catalog/groups/:code", "/api/catalog/groups/:code/dac-diem/:attr", "/api/catalog/dac-diem/:code", "/api/catalog/dac-diem/:code/gia-tri", "/api/catalog/dac-diem/gia-tri/:code"]) assert.ok(MANG_MA_BAN_MOT.test(p), p);
  for (const p of ["/api/van-chuyen/chuyen", "/api/van-chuyen/xe/:id", "/api/diem-den", "/api/location-zones", "/api/catalog/groups", "/api/catalog/dac-diem", "/api/catalog/:code", "/api/catalog/group-assignments"]) assert.ok(!MANG_MA_BAN_MOT.test(p), p);
});

test("CONG_CAU_HINH_DA_XOA: bộ bắt nhận đúng khuôn, từ chối khuôn lách; đọc đúng loại viết sẵn; MANG_MA_CAU_HINH bắt đúng khuôn", () => {
  const ca = caTuKiemCong(CONG) as [string, boolean, string][];
  assert.ok(ca.length >= 11, "chống bài rỗng: bảng ca tự kiểm chung");
  for (const [than, ky, loi] of ca) assert.equal(viTriCongDaDung(maskSource(than), CONG) !== -1, ky, `${loi}: ${than}`);
  assert.deepEqual(loiGoiCong(`{ const a = await ctx.chanGhiCauHinhDaXoa("cap", x); if (a) return a; const b = await chanGhiCauHinhDaXoa("dich_vu", y); if (b) return b; }`).map((c) => c.loai), ["cap", "dich_vu"]);
  assert.deepEqual(loiGoiCong(`{ await chanGhiCauHinhDaXoa("muc", x); const b = await chanGhiCauHinhDaXoa(loai, y); if (b) return b; }`).map((c) => c.loai), [null], "lời gọi trơ không tính; loại không viết sẵn ⇒ null");
  assert.deepEqual(loiGoiCong(`{ return doi(ctx, (...ma) => ctx.chanGhiCauHinhDaXoa("loai_doi_tac", ...ma)); }`).map((c) => c.loai), ["loai_doi_tac"], "cổng truyền vào hàm bằng mũi tên");
  for (const p of ["/api/catalog/:code", "/api/catalog/:code/xoa", "/api/pricing/loai-doi-tac/:code/tat", "/api/pricing/muc-ta/:code", "/api/pricing/hoa-hong/:id/doi", "/api/tra-sau/goi-y/:cap"]) assert.ok(MANG_MA_CAU_HINH.test(p), p);
  for (const p of ["/api/catalog/groups/:code", "/api/catalog/dac-diem/:code", "/api/pricing/muc-ta/gan/:id/doi", "/api/pricing/muc-rieng/:id/doi", "/api/ve/lo/:id/ve"]) assert.ok(!MANG_MA_CAU_HINH.test(p), p);
});

// ---- Ca chạy thật ------------------------------------------------------------------------------------------------------------------------------------------------
const SUP = "0e238620-0000-4000-8000-000000000001";
const ADM = "0e238620-0000-4000-8000-000000000002";
const KT = "0e238620-0000-4000-8000-000000000003";
const A = "0e238620-0000-4000-8000-000000000004";
const HR = "0e238620-0000-4000-8000-000000000005";
const XM = "0e238620-0000-4000-8000-000000000006";
const AT = "2026-11-10T00:00:00.000Z";
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d, 0x49, 0x48, 0x44, 0x52, 6, 6, 6]);
const ngayVn = (n = 0): string => new Date(Date.now() + 7 * 3600_000 + n * 86_400_000).toISOString().slice(0, 10);
const DA_XOA = { error: { code: "da_xoa", message: CAU_DA_XOA } };
function setup() {
  const w = world();
  seedStaff(w.sqlite, { id: SUP, phone: "0906238621", name: "Chủ", perms: ["SUPER_ADMIN"] });
  seedStaff(w.sqlite, { id: ADM, phone: "0906238622", name: "Quản Trị", perms: ["ADMIN"] });
  seedStaff(w.sqlite, { id: KT, phone: "0906238623", name: "Kế Toán", perms: ["ACCOUNTING"] });
  seedStaff(w.sqlite, { id: A, phone: "0906238624", name: "Bán Hàng", perms: ["SALES"] });
  seedStaff(w.sqlite, { id: HR, phone: "0906238625", name: "Nhân Sự", perms: ["HR"] });
  seedStaff(w.sqlite, { id: XM, phone: "0906238626", name: "Quản Lý Bán Hàng", perms: ["SALES_MANAGER", "SALES"] });
  return w;
}
type W = ReturnType<typeof setup>;
const dem = (w: W, sql: string, ...a: unknown[]): number => Number((w.q(sql, ...a)[0] as { n: number }).n);
const dichVu = (w: W, ma: string) =>
  w.sqlite.prepare("INSERT INTO catalog_item (code, name, unit, price_adult, in_sheet, first_seen_at, updated_at) VALUES (?, ?, 'perPax', 300000, 1, '2026-01-01', '2026-01-01')").run(ma, `Tour ${ma}`);
async function xoaDichVu(w: W, ma: string) {
  assert.equal((await w.call("PUT", `/api/catalog/${ma}/ngung-ban`, { as: SUP, body: { ngungBan: true } })).status, 200);
  const r = await w.call("POST", `/api/catalog/${ma}/xoa`, { as: SUP, body: {} });
  assert.equal(r.status, 200, r.text);
}
async function themLoai(w: W, ten: string): Promise<string> {
  const r = await w.call("POST", "/api/pricing/loai-doi-tac", { as: KT, body: { ten } });
  assert.equal(r.status, 201, r.text);
  return r.json.loai.code as string;
}
async function themCap(w: W, ten: string): Promise<string> {
  const r = await w.call("POST", "/api/pricing/muc-ta", { as: KT, body: { ten } });
  assert.equal(r.status, 201, r.text);
  return r.json.muc.code as string;
}

test("Task 4 (việc hoãn soát Task 2, nhỏ 1): thêm vé vào lô (chưa kích hoạt) của dịch vụ đã xoá ⇒ 410 câu chung, không vé nào; lô của dịch vụ sống vẫn thêm được (đối chứng)", async () => {
  const w = setup();
  const lo = async (ma: string) => {
    dichVu(w, ma);
    const r = await w.call("POST", "/api/ve/lo", { as: SUP, body: { catalogCode: ma, nhomKhach: "ADULT", tenSanPham: "Vé thử", nguon: "TOUR_DAO", soVeDuKien: 1 } });
    assert.equal(r.status, 201, r.text);
    return r.json as { loId: string; soSeri: string[] };
  };
  const ve = (l: { soSeri: string[] }, c: string) => ({ ve: [{ noiDung: Buffer.from(PNG).toString("base64"), maVe: `TD1.${c.repeat(26)}`, tuNgay: "2026-01-01", denNgay: "2099-12-31", soSeri: l.soSeri[0] }] });
  const xoa = await lo("ZQX1");
  const song = await lo("ZQX2");
  await xoaDichVu(w, "ZQX1");
  const r = await w.call("POST", `/api/ve/lo/${xoa.loId}/ve`, { as: SUP, body: ve(xoa, "M") });
  assert.equal(r.status, 410, r.text);
  assert.deepEqual(r.json, DA_XOA);
  assert.equal(dem(w, "SELECT count(*) AS n FROM vdt_ticket WHERE batch_id = ?", xoa.loId), 0, "không vé nào vào lô của dịch vụ đã xoá");
  const dc = await w.call("POST", `/api/ve/lo/${song.loId}/ve`, { as: SUP, body: ve(song, "N") });
  assert.equal(dc.json?.themDuoc, 1, dc.text);
});

test("Task 3 việc hoãn «o»: điều kiện «cấp» của mức phí đưa đón là cấp đã xoá ⇒ 410 câu chung, không dòng mức nào; cấp sống thì thêm được (đối chứng)", async () => {
  const w = setup();
  const cap = await themCap(w, "Cấp Phí Xoá");
  assert.equal((await w.call("POST", `/api/pricing/muc-ta/${cap}/tat`, { as: KT })).status, 200);
  assert.equal((await w.call("POST", `/api/pricing/muc-ta/${cap}/xoa`, { as: SUP, body: {} })).status, 200);
  const capSong = await themCap(w, "Cấp Phí Sống");
  const than = (c: string) => ({ kind: "PER_PAX", amount: 5000, validFrom: ngayVn(30), validTo: null, note: null, dieuKien: [{ khoa: "ZONE", giaTri: "NGOAI_VUNG" }, { khoa: "TIER", giaTri: c }] });
  const truoc = dem(w, "SELECT count(*) AS n FROM prc_transfer_fee_rule");
  const r = await w.call("POST", "/api/pricing/phi-don", { as: SUP, body: than(cap) });
  assert.equal(r.status, 410, r.text);
  assert.deepEqual(r.json, DA_XOA);
  assert.equal(dem(w, "SELECT count(*) AS n FROM prc_transfer_fee_rule"), truoc);
  assert.equal((await w.call("POST", "/api/pricing/phi-don", { as: SUP, body: than(capSong) })).status, 201);
});

test("Đợt sửa cuối (m1 của soát Task 4): điều kiện mức phí đưa đón ở DẠNG ĐỐI TƯỢNG ({ ZONE, TIER } — validator nhận cả hai dạng) cũng qua cổng: cấp / dịch vụ đã xoá ⇒ 410 câu chung, không dòng mức nào; cấp sống thì thêm được", async () => {
  const w = setup();
  const cap = await themCap(w, "Cấp Phí Đối Tượng");
  assert.equal((await w.call("POST", `/api/pricing/muc-ta/${cap}/tat`, { as: KT })).status, 200);
  assert.equal((await w.call("POST", `/api/pricing/muc-ta/${cap}/xoa`, { as: SUP, body: {} })).status, 200);
  dichVu(w, "ZQX5");
  await xoaDichVu(w, "ZQX5");
  const capSong = await themCap(w, "Cấp Phí Đối Tượng Sống");
  const than = (dieuKien: Record<string, string>) => ({ kind: "PER_PAX", amount: 5000, validFrom: ngayVn(30), validTo: null, note: null, dieuKien });
  const truoc = dem(w, "SELECT count(*) AS n FROM prc_transfer_fee_rule");
  for (const dk of [{ ZONE: "NGOAI_VUNG", TIER: cap }, { ZONE: "NGOAI_VUNG", SERVICE: "ZQX5" }]) {
    const r = await w.call("POST", "/api/pricing/phi-don", { as: SUP, body: than(dk) });
    assert.equal(r.status, 410, `${JSON.stringify(dk)}: ${r.text}`);
    assert.deepEqual(r.json, DA_XOA);
  }
  assert.equal(dem(w, "SELECT count(*) AS n FROM prc_transfer_fee_rule"), truoc, "không dòng mức nào");
  assert.equal((await w.call("POST", "/api/pricing/phi-don", { as: SUP, body: than({ ZONE: "NGOAI_VUNG", TIER: capSong }) })).status, 201, "đối chứng: cấp sống ở dạng đối tượng thêm được");
});

test("Task 3 việc hoãn «o»: «Đổi» / «Sửa» một mức mà dòng thay thế chép VAI TRÒ / CẤP đã xoá (dữ liệu đua: bản ghi vào Thùng rác khi mức còn áp) ⇒ 410 câu chung, không dòng mức mới", async () => {
  const w = setup();
  const loai = await themLoai(w, "Vai Đổi Mức");
  const cap = await themCap(w, "Cấp Đổi Mức");
  const vaiR = await w.call("POST", "/api/pricing/hoa-hong", { as: KT, body: { tuNgay: ngayVn(0), doiTuong: { loai: "VAI", code: loai }, phamVi: "ALL", kieu: "RATE", tyLeBp: 500 } });
  assert.equal(vaiR.status, 201, vaiR.text);
  const mVai = vaiR.json.dong.id as string;
  const capR = await w.call("POST", `/api/pricing/muc-ta/${cap}/dong`, { as: KT, body: { phamVi: "ALL", kieu: "RATE", tyLeBp: 300, tuNgay: ngayVn(0) } }); // dòng mức theo cấp
  assert.ok([200, 201].includes(capR.status), capR.text);
  const mCap = (capR.json.dong?.id ?? capR.json.id) as string;
  // Đua: vai trò / cấp vào Thùng rác khi mức còn áp — đặt trạng thái «đã tắt» và dòng Thùng rác đúng bộ cột câu chèn thật (route Xoá thật từ chối vì còn mức áp).
  w.sqlite.prepare("UPDATE pty_role_type SET active = 0 WHERE code = ?").run(loai);
  w.sqlite.prepare("INSERT INTO pty_role_type_trash (id, role_type_code, deleted_at, deleted_by, reason, created_at, created_by, updated_at, updated_by) VALUES (?, ?, ?, ?, NULL, ?, ?, ?, ?)")
    .run(crypto.randomUUID(), loai, AT, SUP, AT, SUP, AT, SUP);
  w.sqlite.prepare("UPDATE prc_rate_tier SET active = 0 WHERE code = ?").run(cap);
  w.sqlite.prepare("INSERT INTO prc_rate_tier_trash (id, tier_code, deleted_at, deleted_by, reason, created_at, created_by, updated_at, updated_by) VALUES (?, ?, ?, ?, NULL, ?, ?, ?, ?)")
    .run(crypto.randomUUID(), cap, AT, SUP, AT, SUP, AT, SUP);
  const truoc = dem(w, "SELECT count(*) AS n FROM prc_commission_rule");
  for (const m of [mVai, mCap]) {
    for (const [duoi, body] of [["doi", { kieu: "RATE", tyLeBp: 900, tuNgay: ngayVn(1) }], ["sua", { kieu: "RATE", tyLeBp: 900, tuNgay: ngayVn(0), lyDo: "Nhập sai tỷ lệ" }]] as const) {
      const r = await w.call("POST", `/api/pricing/hoa-hong/${m}/${duoi}`, { as: KT, body });
      assert.equal(r.status, 410, `${duoi} ${m === mVai ? "vai trò" : "cấp"}: ${r.text}`);
      assert.deepEqual(r.json, DA_XOA);
    }
  }
  assert.equal(dem(w, "SELECT count(*) AS n FROM prc_commission_rule"), truoc, "không dòng mức mới");
});

test("Task 3 việc hoãn «o»: duyệt phiếu đăng ký mà người duyệt CHỌN vai trò đã xoá ⇒ 410 câu chung, không hồ sơ / tài khoản nào", async () => {
  const w = setup();
  if (w.q("SELECT 1 FROM pty_privacy_policy LIMIT 1").length === 0) {
    w.sqlite.exec(`INSERT INTO pty_privacy_policy (id, version, purposes, body, valid_from_at, created_at, created_by, updated_at, updated_by) VALUES ('pol', 1, 'thử', 'thử', '${AT}', '${AT}', '${SUP}', '${AT}', '${SUP}')`);
  }
  const loai = await themLoai(w, "Vai Duyệt Xoá");
  assert.equal((await w.call("POST", `/api/pricing/loai-doi-tac/${loai}/tat`, { as: KT })).status, 200);
  assert.equal((await w.call("POST", `/api/pricing/loai-doi-tac/${loai}/xoa`, { as: SUP, body: {} })).status, 200);
  // Phiếu cá nhân xin vai Hướng dẫn viên tự do, CHỜ XÁC MINH (đúng bộ cột câu chèn thật — khuôn src/modules/dang-ky/duyet-route.test.ts), xác minh đạt bằng route thật.
  const id = "DK_QWRTZXVN";
  w.sqlite.prepare("INSERT INTO dk_registration (id, kind, status, role_code, created_at, updated_at) VALUES (?, 'PERSON', 'DANG_DIEN', 'GUIDE_FREELANCE', ?, ?)").run(id, AT, AT);
  w.sqlite.prepare("INSERT INTO dk_identity (id, registration_id, provider, subject, contact_email, created_at, updated_at) VALUES (?, ?, 'EMAIL', ?, ?, ?, ?)").run(`ident-${id}`, id, "khach-quet@example.invalid", "khach-quet@example.invalid", AT, AT);
  w.sqlite.prepare(`INSERT INTO dk_submission (id, registration_id, version, family_name, given_name, birth_date, address_value, phone_value, phone_key, document_type_code, document_number, number_key, issued_date, issued_place,
      expiry_date, policy_id, consented_at, created_at, updated_at) VALUES (?, ?, 1, 'Phạm', 'Duyệt Thử', '1990-05-06', '12 Đường Thử, Nha Trang', '0648 352 917', '0648352917', 'CCCD', '099 285 937 463', '099285937463', '2021-01-02', 'Cục thử', '2040-01-02', (SELECT id FROM pty_privacy_policy LIMIT 1), ?, ?, ?)`)
    .run(`sub-${id}`, id, AT, AT, AT);
  w.sqlite.prepare("UPDATE dk_registration SET current_version = 1, submitted_at = ? WHERE id = ?").run(AT, id);
  w.sqlite.prepare("UPDATE dk_registration SET status = 'CHO_XAC_MINH' WHERE id = ?").run(id);
  for (const muc of ["ROLE", "CALLED", "HO_TEN", "NGAY_SINH", "CCCD"]) {
    const r = await w.call("POST", `/api/dang-ky/phieu/${id}/ket-luan`, { as: XM, body: { phienBan: 1, muc, dat: true } });
    assert.equal(r.status, 200, `${muc}: ${r.text}`);
  }
  const dat = await w.call("POST", `/api/dang-ky/phieu/${id}/dat`, { as: XM, body: { phienBan: 1, hoSo: { kieu: "MOI" } } });
  assert.equal(dat.status, 200, dat.text);
  const truoc = { hoSo: dem(w, "SELECT count(*) AS n FROM pty_party"), tk: dem(w, "SELECT count(*) AS n FROM staff") };
  const r = await w.call("POST", `/api/dang-ky/phieu/${id}/duyet`, { as: HR, body: { phienBan: 1, roleCode: loai } });
  assert.equal(r.status, 410, r.text);
  assert.deepEqual(r.json, DA_XOA);
  assert.deepEqual({ hoSo: dem(w, "SELECT count(*) AS n FROM pty_party"), tk: dem(w, "SELECT count(*) AS n FROM staff") }, truoc, "không hồ sơ / tài khoản mới");
  assert.equal((w.q("SELECT status FROM dk_registration WHERE id = ?", id)[0] as { status: string }).status, "CHO_DUYET", "phiếu vẫn chờ duyệt");
});

test("Nhóm miễn (ruling 2; Task 2 quyết định 11): lập đơn với mã dịch vụ đã xoá trả GIỐNG HỆT mã chưa từng có — không 410, không ai dò được", async () => {
  const w = setup();
  dichVu(w, "ZQX3");
  await xoaDichVu(w, "ZQX3");
  const lap = (ma: string) => w.call("POST", "/api/orders", {
    as: A,
    body: { customerName: "Khách Quét Ghi", customerPhone: "0648352918", services: [{ kind: "catalog", pickupChoice: "KHONG_DON", catalogCode: ma, pax: { adult: 2, child: 0, senior: 0, infant: 0 }, catalogPriceSeen: { adult: 300000 }, departDate: ngayVn(5), legs: [] }] },
  });
  const truoc = dem(w, "SELECT count(*) AS n FROM orders");
  const daXoa = await lap("ZQX3");
  const khongCo = await lap("ZQX9");
  assert.notEqual(daXoa.status, 410, daXoa.text);
  assert.equal(daXoa.status, khongCo.status, `${daXoa.text} ≠ ${khongCo.text}`);
  assert.equal(daXoa.text.split("ZQX3").join("ZQX9"), khongCo.text, "thân giống từng byte (sau khi thay mã)");
  assert.equal(dem(w, "SELECT count(*) AS n FROM orders"), truoc, "không đơn nào");
});

/** Cờ «còn lộ» của GET /api/dang-ky/phieu (chỉ co lại: true ⇒ false khi lọc). Ruling 20: đã lọc — false. */
const GET_PHIEU_CON_LO = false;

// ---- Route công khai của người đăng ký (ruling 2, ruling 20) ---------------------------------------------------------------------------------------------------
const PHIEU_AT = new Date(Date.now() - 3_600_000).toISOString();
function chinhSachRiengTuThu(w: W) {
  if (w.q("SELECT 1 FROM pty_privacy_policy LIMIT 1").length === 0) {
    w.sqlite.prepare("INSERT INTO pty_privacy_policy (id, version, purposes, body, valid_from_at, created_at, created_by, updated_at, updated_by) VALUES ('cs-q', 1, 'mục đích', 'Toàn văn.', ?, ?, 'x', ?, 'x')").run(PHIEU_AT, PHIEU_AT, PHIEU_AT);
  }
}
async function datChinhSachDangKy(w: W, them: string[], bo: string[], nhan: boolean) {
  const cs = await w.call("GET", "/api/dang-ky/chinh-sach", { as: SUP });
  assert.equal(cs.status, 200, cs.text);
  const loaiMo = [...new Set([...(cs.json.loaiMo ?? []), ...them])].filter((x: string) => !bo.includes(x));
  const r = await w.call("POST", "/api/dang-ky/chinh-sach", { as: SUP, body: { nhanDangKy: nhan, loaiMo, dangHieuLuc: cs.json.id ?? null } });
  assert.equal(r.status, 200, r.text);
}
/** Phiếu + danh tính (đúng bộ cột câu chèn thật — khuôn src/modules/dang-ky/phieu-route.test.ts) và cookie đăng ký thật. */
async function phieuCuaNguoiDangKy(w: W, id: string, role: string) {
  const ident = `ident-${id.toLowerCase()}`;
  w.sqlite.prepare("INSERT INTO dk_registration (id, kind, status, role_code, created_at, updated_at) VALUES (?, 'PERSON', 'DANG_DIEN', ?, ?, ?)").run(id, role, PHIEU_AT, PHIEU_AT);
  w.sqlite.prepare("INSERT INTO dk_identity (id, registration_id, provider, subject, contact_email, created_at, updated_at) VALUES (?, ?, 'EMAIL', ?, ?, ?, ?)").run(ident, id, `${ident}@example.invalid`, `${ident}@example.invalid`, PHIEU_AT, PHIEU_AT);
  const cookie = `${DK_COOKIE}=${await taoPhienDangKy(w.env.SESSION_SECRET, id, ident, Date.now())}`;
  return { cookie, xem: () => w.call("GET", "/api/dang-ky/phieu", { headers: { cookie } }), luu: (ma: string) => w.call("PUT", "/api/dang-ky/phieu", { headers: { cookie }, body: { loai: ma } }) };
}
async function xoaVai(w: W, loai: string) {
  await datChinhSachDangKy(w, [], [loai], true);
  const tat = await w.call("POST", `/api/pricing/loai-doi-tac/${loai}/tat`, { as: KT });
  assert.ok([200, 409].includes(tat.status), tat.text); // 409 = đã tắt (sau khôi phục vai trò vẫn tắt)
  const xoa = await w.call("POST", `/api/pricing/loai-doi-tac/${loai}/xoa`, { as: SUP, body: {} });
  assert.equal(xoa.status, 200, xoa.text);
}
/**
 * ĐỐI CHỨNG «chính phiếu đó khi chưa chọn vai» (ruling 20): không lệnh nào bỏ vai đã chọn của phiếu ⇒ chỉnh dòng trực tiếp `role_code = ''` (giá trị câu PHIEU_MOI đặt cho phiếu mới).
 * Phiếu đã gửi (`current_version > 0`) bị trigger `dk_registration_immutable` khoá cột vai ⇒ tắt trigger đó TRONG CSDL THỬ ngay trước câu sửa (chỉ dựng đối chứng; không đổi luật nào).
 */
function veChuaChonVai(w: W, id: string) {
  if ((w.q("SELECT current_version AS v FROM dk_registration WHERE id = ?", id)[0] as { v: number }).v > 0) w.sqlite.exec("DROP TRIGGER dk_registration_immutable");
  w.sqlite.prepare("UPDATE dk_registration SET role_code = '' WHERE id = ?").run(id);
}
function kiemPhieuKhongLo(text: string, loai: string, dauTen: string) {
  const conLo = text.includes(loai) || text.includes(dauTen);
  if (GET_PHIEU_CON_LO) assert.ok(conLo, "GET phiếu đã hết lộ vai trò đã xoá — đặt GET_PHIEU_CON_LO = false cùng lần lưu lọc");
  else assert.ok(!conLo, `GET phiếu sau khi xoá còn mã / tên vai trò đã xoá: ${text.slice(0, 300)}`);
}

test("Ruling 20 — phiếu ĐANG ĐIỀN của người đăng ký (route công khai, cookie thật) chọn vai trò rồi vai trò bị xoá: GET giống hệt từng byte chính phiếu đó khi chưa chọn vai; Khôi phục vai trò ⇒ phiếu hiện lại vai; PUT mã đã xoá giống hệt mã chưa từng có", async () => {
  const w = setup();
  chinhSachRiengTuThu(w);
  const TEN = "Vai Phiếu Mzxwk";
  const loai = await themLoai(w, TEN);
  await datChinhSachDangKy(w, [loai], [], true);
  const PHIEU = "DK_QWRTZXVM";
  const ph = await phieuCuaNguoiDangKy(w, PHIEU, "");
  const chon = await ph.luu(loai);
  assert.equal(chon.status, 200, chon.text);
  const song = await ph.xem();
  assert.equal(song.status, 200, song.text);
  assert.ok(song.text.includes(loai) && song.text.includes("Mzxwk"), `đối chứng: phiếu đang điền mang vai trò đã chọn (${song.text.slice(0, 200)})`);
  await xoaVai(w, loai);
  const daXoa = await ph.xem();
  assert.equal(daXoa.status, 200, daXoa.text);
  kiemPhieuKhongLo(daXoa.text, loai, "Mzxwk");
  // Khôi phục vai trò (Toàn quyền) ⇒ phiếu hiện lại như cũ (dòng phiếu giữ nguyên role_code), rồi xoá lại.
  const kp = await w.call("POST", `/api/pricing/loai-doi-tac/${loai}/khoi-phuc`, { as: SUP, body: { lyDo: "Xoá nhầm, lấy lại" } });
  assert.equal(kp.status, 200, kp.text);
  const sauKp = await ph.xem();
  assert.equal(sauKp.status, 200, sauKp.text);
  assert.equal(sauKp.json.loai?.ma, loai, `khôi phục: phiếu hiện lại vai đã chọn (${sauKp.text.slice(0, 200)})`);
  await xoaVai(w, loai);
  const lan2 = await ph.xem();
  assert.equal(lan2.text, daXoa.text, "xoá lại: thân y như lần xoá trước");
  // PUT (miễn DANG_KY_CONG_KHAI): mã đã xoá giống hệt mã chưa từng có.
  const putXoa = await ph.luu(loai);
  const putKhongCo = await ph.luu("LD_QWRTZXVN");
  assert.notEqual(putXoa.status, 410, putXoa.text);
  assert.equal(putXoa.status, putKhongCo.status, `${putXoa.text} ≠ ${putKhongCo.text}`);
  assert.equal(putXoa.text.split(loai).join("LD_QWRTZXVN"), putKhongCo.text, "PUT: thân giống từng byte (sau khi thay mã)");
  // Đối chứng «chính phiếu đó khi chưa chọn vai»: so TỪNG BYTE cả thân.
  const coVaiDaXoa = await ph.xem();
  veChuaChonVai(w, PHIEU);
  const chuaChon = await ph.xem();
  assert.equal(chuaChon.json.loai, null, "đối chứng: phiếu chưa chọn vai");
  assert.equal(coVaiDaXoa.status, chuaChon.status);
  assert.equal(coVaiDaXoa.text, chuaChon.text, "GET phiếu có vai đã xoá ≠ chính phiếu đó khi chưa chọn vai (ruling 20)");
});

test("Ruling 20 — phiếu CẦN BỔ SUNG (đã gửi bản khai, trả lại bằng lệnh thật) mang vai trò bị xoá: GET giống hệt từng byte chính phiếu đó khi chưa chọn vai — bản khai trước và mọi trường khác y nguyên", async () => {
  const w = setup();
  chinhSachRiengTuThu(w);
  const loai = await themLoai(w, "Vai Bổ Sung Qzrvk");
  const PHIEU = "DK_QWRTZXVK";
  const ph = await phieuCuaNguoiDangKy(w, PHIEU, loai);
  // Bản khai 1 đã gửi, CHỜ XÁC MINH (đúng bộ cột câu chèn thật — khuôn src/modules/dang-ky/duyet-route.test.ts), rồi «Cần bổ sung» bằng lệnh thật của người xác minh.
  w.sqlite.prepare(`INSERT INTO dk_submission (id, registration_id, version, family_name, given_name, birth_date, address_value, phone_value, phone_key, document_type_code, document_number, number_key, issued_date, issued_place,
      expiry_date, policy_id, consented_at, created_at, updated_at) VALUES (?, ?, 1, 'Phạm', 'Bổ Sung', '1990-05-06', '12 Đường Thử, Nha Trang', '0648 352 916', '0648352916', 'CCCD', '099 285 937 464', '099285937464', '2021-01-02', 'Cục thử', '2040-01-02', (SELECT id FROM pty_privacy_policy LIMIT 1), ?, ?, ?)`)
    .run(`sub-${PHIEU}`, PHIEU, PHIEU_AT, PHIEU_AT, PHIEU_AT);
  w.sqlite.prepare("UPDATE dk_registration SET current_version = 1, submitted_at = ? WHERE id = ?").run(PHIEU_AT, PHIEU);
  w.sqlite.prepare("UPDATE dk_registration SET status = 'CHO_XAC_MINH' WHERE id = ?").run(PHIEU);
  const bs = await w.call("POST", `/api/dang-ky/phieu/${PHIEU}/bo-sung`, { as: XM, body: { phienBan: 1, lyDo: "KHONG_DOC_DUOC" } });
  assert.equal(bs.status, 200, bs.text);
  const song = await ph.xem();
  assert.equal(song.status, 200, song.text);
  assert.equal(song.json.trangThai, "CAN_BO_SUNG", song.text);
  assert.ok(song.json.banKhaiTruoc && song.text.includes(loai), `đối chứng: phiếu cần bổ sung mang vai và bản khai trước (${song.text.slice(0, 200)})`);
  await xoaVai(w, loai);
  const coVaiDaXoa = await ph.xem();
  assert.equal(coVaiDaXoa.status, 200, coVaiDaXoa.text);
  kiemPhieuKhongLo(coVaiDaXoa.text, loai, "Qzrvk");
  veChuaChonVai(w, PHIEU);
  const chuaChon = await ph.xem();
  assert.equal(chuaChon.json.loai, null, "đối chứng: phiếu chưa chọn vai");
  assert.ok(chuaChon.json.banKhaiTruoc, "đối chứng: bản khai trước vẫn trả");
  assert.equal(coVaiDaXoa.text, chuaChon.text, "GET phiếu cần bổ sung có vai đã xoá ≠ chính phiếu đó khi chưa chọn vai (ruling 20)");
});

test("Ruling 20 (quyết định 12 — vai của phần TỔ CHỨC): phiếu ĐANG ĐIỀN có vai tổ chức là vai trò bị xoá — GET giống hệt từng byte chính phiếu đó khi chưa chọn vai tổ chức", async () => {
  const w = setup();
  chinhSachRiengTuThu(w);
  const loai = await themLoai(w, "Vai Tổ Chức Wkzrq");
  const PHIEU = "DK_QWRTZXVJ";
  const ph = await phieuCuaNguoiDangKy(w, PHIEU, "GUIDE_FREELANCE");
  // Vai của phần tổ chức đặt bằng đúng cột câu lưu nháp (vai đang sống, phiếu chưa gửi — trigger cho đặt).
  w.sqlite.prepare("UPDATE dk_registration SET org_role_code = ? WHERE id = ?").run(loai, PHIEU);
  const song = await ph.xem();
  assert.equal(song.status, 200, song.text);
  assert.equal(song.json.loaiToChuc?.ma, loai, `đối chứng: phiếu mang vai tổ chức (${song.text.slice(0, 200)})`);
  const tat = await w.call("POST", `/api/pricing/loai-doi-tac/${loai}/tat`, { as: KT });
  assert.equal(tat.status, 200, tat.text);
  const xoa = await w.call("POST", `/api/pricing/loai-doi-tac/${loai}/xoa`, { as: SUP, body: {} });
  assert.equal(xoa.status, 200, xoa.text);
  const coVaiDaXoa = await ph.xem();
  assert.equal(coVaiDaXoa.status, 200, coVaiDaXoa.text);
  assert.ok(!coVaiDaXoa.text.includes(loai) && !coVaiDaXoa.text.includes("Wkzrq"), `GET phiếu còn vai tổ chức đã xoá: ${coVaiDaXoa.text.slice(0, 300)}`);
  // Đối chứng «chưa chọn vai tổ chức» = NULL (câu tạo phiếu mới không đặt cột này); phiếu chưa gửi nên không trigger nào chặn.
  w.sqlite.prepare("UPDATE dk_registration SET org_role_code = NULL WHERE id = ?").run(PHIEU);
  const chuaChon = await ph.xem();
  assert.equal(chuaChon.json.loaiToChuc, null);
  assert.equal(coVaiDaXoa.text, chuaChon.text, "GET phiếu có vai tổ chức đã xoá ≠ chính phiếu đó khi chưa chọn vai tổ chức");
});

test("Ruling 24 — hàng chờ văn phòng: phiếu CÁ NHÂN cần bổ sung có vai trò đã xoá ⇒ dòng `chiToChuc: false` (vai rỗng — giao diện «—»); phiếu chỉ làm cho tổ chức ⇒ `chiToChuc: true`; trường tính từ cột thô nên giống hệt trước và sau khi xoá", async () => {
  const w = setup();
  chinhSachRiengTuThu(w);
  const loai = await themLoai(w, "Vai Hàng Chờ Qzvwk");
  const CA_NHAN = "DK_QWRTZXVH";
  const CHI_TO_CHUC = "DK_QWRTZXVG";
  await phieuCuaNguoiDangKy(w, CA_NHAN, loai);
  w.sqlite.prepare("INSERT INTO dk_registration (id, kind, status, role_code, created_at, updated_at) VALUES (?, 'PERSON', 'DANG_DIEN', '', ?, ?)").run(CHI_TO_CHUC, PHIEU_AT, PHIEU_AT);
  w.sqlite.prepare("UPDATE dk_registration SET org_role_code = 'TRAVEL_AGENCY' WHERE id = ?").run(CHI_TO_CHUC); // vai của tổ chức đặt trước lần gửi đầu (trigger khoá sau đó)
  // Bản khai 1 đã gửi, CHỜ XÁC MINH (đúng bộ cột câu chèn thật — khuôn ruling 20); phiếu cá nhân rồi «Cần bổ sung» bằng lệnh thật của người xác minh.
  for (const [id, so] of [[CA_NHAN, "915"], [CHI_TO_CHUC, "914"]] as const) {
    w.sqlite.prepare(`INSERT INTO dk_submission (id, registration_id, version, family_name, given_name, birth_date, address_value, phone_value, phone_key, document_type_code, document_number, number_key, issued_date, issued_place,
        expiry_date, policy_id, consented_at, created_at, updated_at) VALUES (?, ?, 1, 'Phạm', 'Hàng Chờ', '1990-05-06', '12 Đường Thử, Nha Trang', ?, ?, 'CCCD', ?, ?, '2021-01-02', 'Cục thử', '2040-01-02', (SELECT id FROM pty_privacy_policy LIMIT 1), ?, ?, ?)`)
      .run(`sub-${id}`, id, `0648 352 ${so}`, `0648352${so}`, `099 285 937 ${so}`, `099285937${so}`, PHIEU_AT, PHIEU_AT, PHIEU_AT);
    w.sqlite.prepare("UPDATE dk_registration SET current_version = 1, submitted_at = ? WHERE id = ?").run(PHIEU_AT, id);
    w.sqlite.prepare("UPDATE dk_registration SET status = 'CHO_XAC_MINH' WHERE id = ?").run(id);
  }
  const bs = await w.call("POST", `/api/dang-ky/phieu/${CA_NHAN}/bo-sung`, { as: XM, body: { phienBan: 1, lyDo: "KHONG_DOC_DUOC" } });
  assert.equal(bs.status, 200, bs.text);
  const dong = async (id: string) => {
    const r = await w.call("GET", "/api/dang-ky/hang-cho", { as: XM });
    assert.equal(r.status, 200, r.text);
    const d = r.json.phieu.find((x: { id: string }) => x.id === id);
    assert.ok(d, `hàng chờ thiếu ${id}: ${r.text.slice(0, 300)}`);
    return d as { loai: string; tenLoai: string; chiToChuc: unknown; trangThai: string };
  };
  const truocCn = await dong(CA_NHAN);
  assert.deepEqual([truocCn.trangThai, truocCn.loai, truocCn.tenLoai, truocCn.chiToChuc], ["CAN_BO_SUNG", loai, "Vai Hàng Chờ Qzvwk", false], "đối chứng: phiếu cá nhân còn vai sống");
  const truocTc = await dong(CHI_TO_CHUC);
  assert.deepEqual([truocTc.loai, truocTc.tenLoai, truocTc.chiToChuc], ["", "", true], "phiếu chỉ làm cho tổ chức: vai cá nhân rỗng, trường đúng");
  await xoaVai(w, loai);
  const sauCn = await dong(CA_NHAN);
  assert.deepEqual([sauCn.loai, sauCn.tenLoai], ["", ""], "ruling 21: phiếu còn sửa được mang vai trò đã xoá ⇒ như chưa chọn vai");
  assert.equal(sauCn.chiToChuc, false, "ruling 24: phiếu CÁ NHÂN có vai đã xoá KHÔNG phải «chỉ làm cho tổ chức»");
  assert.equal(sauCn.chiToChuc, truocCn.chiToChuc, "trường tính từ cột thô: giống hệt trước khi xoá (không lộ gì về dữ liệu đã xoá)");
  assert.equal((await dong(CHI_TO_CHUC)).chiToChuc, true);
});

test("Ruling 21 — vai TỔ CHỨC trên ba màn văn phòng (hàng chờ, xem phiếu, xem trước duyệt): phiếu CẦN BỔ SUNG có vai tổ chức là vai trò đã xoá ⇒ xem trước duyệt trả như chưa chọn vai tổ chức; phiếu ĐÃ QUYẾT (từ chối) giữ mã và tên vai tổ chức; hàng chờ và tóm tắt xem phiếu không nêu vai tổ chức, giống hệt trước khi xoá", async () => {
  const w = setup();
  chinhSachRiengTuThu(w);
  const DAU = "Wqrzv";
  const loai = await themLoai(w, `Vai Tổ Chức Văn Phòng ${DAU}`);
  const BO_SUNG = "DK_QWRTZXVF";
  const TU_CHOI = "DK_QWRTZXVE";
  // Phiếu cá nhân (vai Hướng dẫn viên tự do — còn sống) kèm phần tổ chức xin vai trò `loai`; vai tổ chức đặt trước lần gửi đầu (trigger khoá sau đó). Bản khai 1 đã gửi, CHỜ XÁC MINH (đúng bộ
  // cột câu chèn thật — khuôn ruling 20), rồi lệnh thật của người xác minh: «Cần bổ sung» / «Từ chối».
  for (const [id, so, lenh, lyDo] of [[BO_SUNG, "913", "bo-sung", "KHONG_DOC_DUOC"], [TU_CHOI, "912", "tu-choi", "KHONG_THUOC_DIEN"]] as const) {
    w.sqlite.prepare("INSERT INTO dk_registration (id, kind, status, role_code, created_at, updated_at) VALUES (?, 'PERSON', 'DANG_DIEN', 'GUIDE_FREELANCE', ?, ?)").run(id, PHIEU_AT, PHIEU_AT);
    w.sqlite.prepare("UPDATE dk_registration SET org_role_code = ? WHERE id = ?").run(loai, id);
    w.sqlite.prepare(`INSERT INTO dk_submission (id, registration_id, version, family_name, given_name, birth_date, address_value, phone_value, phone_key, document_type_code, document_number, number_key, issued_date, issued_place,
        expiry_date, policy_id, consented_at, created_at, updated_at) VALUES (?, ?, 1, 'Phạm', 'Tổ Chức', '1990-05-06', '12 Đường Thử, Nha Trang', ?, ?, 'CCCD', ?, ?, '2021-01-02', 'Cục thử', '2040-01-02', (SELECT id FROM pty_privacy_policy LIMIT 1), ?, ?, ?)`)
      .run(`sub-${id}`, id, `0648 352 ${so}`, `0648352${so}`, `099 285 937 ${so}`, `099285937${so}`, PHIEU_AT, PHIEU_AT, PHIEU_AT);
    w.sqlite.prepare("UPDATE dk_registration SET current_version = 1, submitted_at = ? WHERE id = ?").run(PHIEU_AT, id);
    w.sqlite.prepare("UPDATE dk_registration SET status = 'CHO_XAC_MINH' WHERE id = ?").run(id);
    const r = await w.call("POST", `/api/dang-ky/phieu/${id}/${lenh}`, { as: XM, body: { phienBan: 1, lyDo } });
    assert.equal(r.status, 200, `${lenh}: ${r.text}`);
  }
  const ba = async () => {
    const hangCho = await w.call("GET", "/api/dang-ky/hang-cho", { as: XM });
    assert.equal(hangCho.status, 200, hangCho.text);
    const ra: Record<string, { status: number; text: string; json: any }> = { hangCho };
    for (const id of [BO_SUNG, TU_CHOI]) {
      ra[`phieu ${id}`] = await w.call("GET", `/api/dang-ky/phieu/${id}`, { as: XM });
      ra[`xemDuyet ${id}`] = await w.call("GET", `/api/dang-ky/phieu/${id}/xem-duyet`, { as: HR });
    }
    for (const [k, r] of Object.entries(ra)) assert.equal(r.status, 200, `${k}: ${r.text}`);
    return ra;
  };
  const dongHangCho = (r: { json: any }, id: string) => r.json.phieu.find((x: { id: string }) => x.id === id);
  const truoc = await ba();
  for (const id of [BO_SUNG, TU_CHOI]) {
    assert.deepEqual([truoc[`xemDuyet ${id}`]!.json.loaiToChuc, truoc[`xemDuyet ${id}`]!.json.tenLoaiToChuc], [loai, `Vai Tổ Chức Văn Phòng ${DAU}`], `đối chứng: xem trước duyệt nêu vai tổ chức còn sống (${id})`);
  }
  await xoaVai(w, loai);
  const sau = await ba();
  // Xem trước duyệt: phiếu còn sửa được ⇒ như chưa chọn vai tổ chức; phiếu đã quyết giữ mã, tên (chứng từ cũ — P2-1).
  const bs = sau[`xemDuyet ${BO_SUNG}`]!;
  assert.deepEqual([bs.json.loaiToChuc, bs.json.tenLoaiToChuc], [null, null], `phiếu cần bổ sung: vai tổ chức đã xoá như chưa chọn (${bs.text.slice(0, 300)})`);
  assert.ok(!bs.text.includes(loai) && !bs.text.includes(DAU), `xem trước duyệt phiếu cần bổ sung còn mã / tên vai tổ chức đã xoá: ${bs.text.slice(0, 300)}`);
  assert.equal(bs.json.loai, "GUIDE_FREELANCE", "vai cá nhân còn sống không đổi");
  const tc = sau[`xemDuyet ${TU_CHOI}`]!;
  assert.deepEqual([tc.json.loaiToChuc, tc.json.tenLoaiToChuc], [loai, `Vai Tổ Chức Văn Phòng ${DAU}`], "phiếu đã quyết giữ mã, tên vai tổ chức (ruling 21)");
  assert.equal(tc.text, truoc[`xemDuyet ${TU_CHOI}`]!.text, "phiếu đã quyết: thân xem trước duyệt giống hệt trước khi xoá");
  // Hàng chờ và tóm tắt xem phiếu: không nêu vai tổ chức ở mọi trạng thái — giống hệt trước khi xoá (dòng hàng chờ so theo từng phiếu: hàng chờ còn phiếu khác của thế giới thử).
  for (const id of [BO_SUNG, TU_CHOI]) {
    assert.deepEqual(dongHangCho(sau.hangCho!, id), dongHangCho(truoc.hangCho!, id), `hàng chờ: dòng ${id} giống hệt trước khi xoá`);
    assert.equal(sau[`phieu ${id}`]!.text, truoc[`phieu ${id}`]!.text, `xem phiếu ${id}: tóm tắt giống hệt trước khi xoá`);
    assert.ok(!sau[`phieu ${id}`]!.text.includes(loai) && !sau[`phieu ${id}`]!.text.includes(DAU), `xem phiếu ${id} không nêu vai tổ chức`);
  }
  assert.ok(!sau.hangCho!.text.includes(loai) && !sau.hangCho!.text.includes(DAU), "hàng chờ không nêu vai tổ chức");
});
