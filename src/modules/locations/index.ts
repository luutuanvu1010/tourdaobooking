// Module locations — địa điểm phát sinh nghiệp vụ (văn phòng, quầy vé, bến tàu, bến cảng). Route: /api/locations*.
// Đáy đồ thị phụ thuộc (ADR-0002): chỉ dùng audit để ghi dấu vết. Module khác đọc nhãn địa điểm qua view công bố v_loc_location_label,
// KHÔNG import repository.ts. Thêm/sửa/ngưng dùng địa điểm chỉ quản trị viên (ADR-0007: "quản lý địa điểm" = ADMIN).
import { auditStatement } from "../audit";
import type { DiemDenDto, DiemDenListResponse, DiemDenQuanDto, DiemDenQuanListResponse, DiemDenQuanResponse, LocationDto, LocationListResponse, LocationResponse, VungDonDto, VungDonResponse } from "../../shared/contracts";
import { sinhMa } from "../../shared/ma-dinh-danh";
import { UUID_RE, error, json, readJson } from "../../shared/http";
import { can } from "../../shared/permissions";
import { route, type AppModule } from "../../shared/router";
import { findLocation, insertLocationStatement, listLocationTypes, listLocations, locationTypeExists, updateLocationStatement, type LocationRow } from "./repository";
import { validateLocationCreate, validateLocationUpdate } from "./rules";
import { MA_NGOAI_VUNG, kiemThanVungSua, kiemThanVungTao } from "./vung-rules";
import { thungRacDiaDiemRoutes } from "./thung-rac-route";
import { danhSachDiemDenRows, diemDenDangBatTonTai, diemDenTonTai, maDiemDenMacDinh, suaDiemDenStatement, tenDiemDenDangBatBiTrung, themDiemDenStatement, timDiemDen, type DiemDenRow } from "./diem-den-repo";
import { kiemThanDiemDenSua, kiemThanDiemDenTao, moTaSuaDiemDen } from "./diem-den-rules";
import { findVung, insertVungStatement, khuVucCuaDiaDiem, listVung, listVungDangBat, updateVungStatement, vungDangBatTonTai, type VungRow } from "./vung-repo";

const toDto = (r: LocationRow): LocationDto => ({
  id: r.id,
  code: r.code,
  name: r.name,
  locationTypeCode: r.location_type_code,
  locationTypeName: r.type_name,
  address: r.address,
  sortOrder: r.sort_order,
  active: r.active === 1,
  quickPickOrder: r.quick_pick_order,
  zoneCode: r.zone_code,
  diemDen: r.destination_code,
  updatedAt: r.updated_at,
});

const vungToDto = (r: VungRow): VungDonDto => ({ code: r.code, name: r.name, sortOrder: r.sort_order, active: r.active === 1, soDiaDiem: r.so_dia_diem, updatedAt: r.updated_at });

const diemDenDto = (r: DiemDenRow): DiemDenDto => ({ ma: r.code, ten: r.name, dangBat: r.active === 1, macDinh: r.is_default === 1 });
const diemDenQuanDto = (r: DiemDenRow): DiemDenQuanDto => ({ ...diemDenDto(r), thuTu: r.sort_order, dongThuongHieu: r.brand_line, khauHieu: r.tagline, updatedAt: r.updated_at });

/** ADR-0253 Đ1: mã điểm đến mặc định (tìm bằng cờ, không viết mã) — hàm công bố cho module khác / gốc lắp ráp. */
export function diemDenMacDinh(db: D1Database): Promise<string> {
  return maDiemDenMacDinh(db);
}
/** ADR-0253 Đ1.5: điểm đến `ma` có đang bật (nhận đơn mới) không. Mã không có ⇒ false. */
export function diemDenDangBat(db: D1Database, ma: string): Promise<boolean> {
  return diemDenDangBatTonTai(db, ma);
}

/** ADR-0253 Đ2.4: mã `ma` có trong danh sách điểm đến không (kể cả đang tắt) — tạo chuyến cho đơn đã có của điểm đến đã tắt vẫn được. */
export function diemDenCoThat(db: D1Database, ma: string): Promise<boolean> {
  return diemDenTonTai(db, ma);
}

/**
 * ADR-0254 Đ2.3: MỌI điểm đến (kể cả đang tắt — đặt ngày riêng trước khi bật) cho `pricing` kiểm mã và ghi tên vào nhật ký — hàm công bố cho gốc lắp ráp tiêm (khuôn `vungDangBat`);
 * `pricing` không import locations, không đọc view của locations.
 */
export async function diemDenChoPhiDon(db: D1Database): Promise<{ ma: string; ten: string; macDinh: boolean }[]> {
  return (await danhSachDiemDenRows(db)).map((d) => ({ ma: d.code, ten: d.name, macDinh: d.is_default === 1 }));
}

/** Khu vực đón đang bật (sắp theo thứ tự, rồi mã) — hàm công bố cho gốc lắp ráp (ADR-0147 Đ1). Module khác KHÔNG import repository. */
export function vungDangBat(db: D1Database): Promise<{ code: string; name: string }[]> {
  return listVungDangBat(db);
}

/**
 * Khu vực đón của các địa điểm (id địa điểm → mã khu vực; chưa xếp vùng ⇒ NGOAI_VUNG) — hàm công bố cho `orders` làm phẳng chặng tính phí đưa đón (Đợt C; ADR-0147 Đ1).
 * Tên cột khu vực chỉ nằm trong `locations` (bài «khoá điều kiện chỉ được biết ở pricing» quét `orders`). Id không có trong danh mục: vắng khỏi kết quả.
 */
export function khuVucCuaDiaDiemDanhMuc(db: D1Database, ids: readonly string[]): Promise<Map<string, string>> {
  return khuVucCuaDiaDiem(db, ids);
}

// ADR-0247 (gói NỀN): dấu «đã xoá» của địa điểm — cổng ghi `ctx.chanGhiCauHinhDaXoa("dia_diem", …)` và tập mã đã xoá cho module khác lọc ô chọn. CHỈ gốc lắp ráp gọi.
export { diaDiemTrongThungRac, maDiaDiemDaXoa } from "./thung-rac-repo";
// ADR-0267 bản một: dấu «đã xoá» của điểm đến, khu vực và phần «còn vướng» của locations cho gốc lắp ráp.
export { cauGacDiemDenLocations, cauGacKhuVuc, demVuongDiemDenLocations, demVuongKhuVuc, diemDenTrongThungRac, khuVucTrongThungRac, maDiemDenDaXoa, maKhuVucDaXoa } from "./thung-rac-repo";

const NOT_FOUND = () => error(404, "not_found", "Không tìm thấy địa điểm.");
const BAD_TYPE = () => error(400, "invalid_input", "Loại địa điểm không tồn tại.");
const BAD_DIEM_DEN = () => error(400, "invalid_input", "Điểm đến không có trong danh sách điểm đến.");
const BAD_ZONE = () => error(400, "invalid_input", "Khu vực đón không có hoặc đã ngưng dùng.");
const ZONE_NOT_FOUND = () => error(404, "not_found", "Không tìm thấy khu vực đón.");
const CHI_QUAN_TRI = () => error(403, "forbidden", "Chỉ quản trị viên được thực hiện thao tác này.");
const CHI_QUAN_TRI_HE_THONG = () => error(403, "forbidden", "Chỉ Quản trị hệ thống được quản lý điểm đến.");
const MA_DIEM_DEN_RE = /^DD_[A-Z]{8}$/;

export const locationsModule: AppModule = {
  name: "locations",
  routes: [
    ...thungRacDiaDiemRoutes(), // ADR-0247: Xoá / Khôi phục địa điểm và khối «Địa điểm» của trang «Dữ liệu đã xoá» (thung-rac-route.ts; TEP_ROUTE_PHU)
    // Mọi tài khoản đăng nhập đọc được danh sách (nhãn không nhạy cảm; người làm việc ngoài hiện trường cũng cần thấy tên nơi). Địa điểm đã xoá KHÔNG có (ADR-0247 Đ1 — lọc ở `listLocations`);
    // số địa điểm của khu vực (`listVung`) vẫn tính địa điểm đã xoá (ADR-0247 «Hệ quả»).
    route("GET", "/api/locations", "staff", async ({ env }) => {
      const [rows, types, zones] = await Promise.all([listLocations(env.DB), listLocationTypes(env.DB), listVung(env.DB)]);
      return json({ locations: rows.map(toDto), types, zones: zones.map(vungToDto) } satisfies LocationListResponse);
    }),

    route("POST", "/api/locations", "admin", async ({ request, env, staff }) => {
      if (!can(staff, "admin.manage")) return error(403, "forbidden", "Chỉ quản trị viên được thực hiện thao tác này.");
      const parsed = validateLocationCreate(await readJson(request));
      if (!parsed.ok) return error(400, "invalid_input", parsed.message);
      if (!(await locationTypeExists(env.DB, parsed.value.locationTypeCode))) return BAD_TYPE();
      // ADR-0253 Đ2.1: khoá `diemDen` vắng ⇒ điểm đến mặc định (câu chèn tự lấy theo cờ); có ⇒ phải có trong danh sách (đang tắt vẫn gán được — trang ghép mục 5).
      if (parsed.value.diemDen !== undefined && !(await diemDenTonTai(env.DB, parsed.value.diemDen))) return BAD_DIEM_DEN();
      const id = crypto.randomUUID();
      const at = new Date().toISOString();
      try {
        await env.DB.batch([
          insertLocationStatement(env.DB, id, parsed.value, staff.id, at),
          auditStatement(env.DB, { staffId: staff.id, action: "location_created", at, targetType: "location", targetId: id, detail: `${parsed.value.code} — ${parsed.value.name}` }),
        ]);
      } catch (e) {
        if (e instanceof Error && /UNIQUE constraint failed: loc_location\.code/.test(e.message)) return error(409, "code_taken", "Mã địa điểm này đã có.");
        throw e;
      }
      return json({ location: toDto((await findLocation(env.DB, id))!) } satisfies LocationResponse, 201, { location: "/locations" });
    }),

    route("PUT", "/api/locations/:id", "admin", async ({ request, env, params, staff, chanGhiCauHinhDaXoa }) => {
      if (!can(staff, "admin.manage")) return error(403, "forbidden", "Chỉ quản trị viên được thực hiện thao tác này.");
      const id = params.id!;
      const current = UUID_RE.test(id) ? await findLocation(env.DB, id) : null;
      if (!current) return NOT_FOUND();
      // ADR-0247 Đ7: địa điểm đang ở «Dữ liệu đã xoá» ⇒ 410 (lớp hai: trigger xoa_dd_sua_loc_location — router dịch `da_xoa:` ra 410).
      const daXoa = await chanGhiCauHinhDaXoa("dia_diem", id);
      if (daXoa) return daXoa;
      const parsed = validateLocationUpdate(await readJson(request));
      if (!parsed.ok) return error(400, "invalid_input", parsed.message);
      if (!(await locationTypeExists(env.DB, parsed.value.locationTypeCode))) return BAD_TYPE();
      const at = new Date().toISOString();
      // ADR-0118 Đ4 / Ruling R-G: khoá `quickPickOrder` VẮNG = giữ số đang lưu (màn Địa điểm bản cũ không biết khoá này); `null` = bỏ chọn nhanh.
      const quickPick = parsed.value.quickPickOrder === undefined ? current.quick_pick_order : parsed.value.quickPickOrder;
      // ADR-0147 Đ1: cùng luật với quickPickOrder — khoá `zoneCode` VẮNG = giữ vùng đang lưu; `null` = bỏ xếp vùng; mã phải là vùng đang bật.
      const zone = parsed.value.zoneCode === undefined ? current.zone_code : parsed.value.zoneCode;
      if (zone !== null && zone !== current.zone_code && !(await vungDangBatTonTai(env.DB, zone))) return BAD_ZONE();
      // ADR-0253 Đ2.1: cùng luật khoá vắng = giữ điểm đến đang lưu; mã mới phải có trong danh sách.
      const diemDen = parsed.value.diemDen ?? current.destination_code;
      if (diemDen !== current.destination_code && !(await diemDenTonTai(env.DB, diemDen))) return BAD_DIEM_DEN();
      let detail = current.code;
      if (quickPick !== current.quick_pick_order) detail += ` — chọn nhanh: ${current.quick_pick_order ?? "chưa có"} → ${quickPick ?? "bỏ"}`;
      if (zone !== current.zone_code) detail += ` — khu vực: ${current.zone_code ?? "chưa xếp"} → ${zone ?? "chưa xếp"}`;
      if (diemDen !== current.destination_code) {
        const [truoc, sau] = await Promise.all([timDiemDen(env.DB, current.destination_code), timDiemDen(env.DB, diemDen)]);
        detail += ` — điểm đến: ${truoc?.name ?? current.destination_code} → ${sau?.name ?? diemDen}`;
      }
      let results;
      try {
        results = await env.DB.batch([
          updateLocationStatement(env.DB, id, parsed.value, quickPick, zone, diemDen, staff.id, at),
          // Chỉ ghi nhật ký khi UPDATE thật sự áp dụng (thắng khoá lạc quan).
          auditStatement(env.DB, { staffId: staff.id, action: "location_updated", at, targetType: "location", targetId: id, detail }, "changes() > 0"),
        ]);
      } catch (e) {
        // Lớp hai: trigger 0164 chặn gán vùng vừa bị ngưng giữa lúc kiểm và lúc ghi.
        if (e instanceof Error && /loc_location_zone_dang_bat/.test(e.message)) return BAD_ZONE();
        if (e instanceof Error && /loc_location_destination_co_that/.test(e.message)) return BAD_DIEM_DEN();
        throw e;
      }
      if ((results[0]!.meta.changes ?? 0) === 0) return error(409, "stale", "Địa điểm vừa được người khác sửa, hãy tải lại rồi sửa tiếp.");
      return json({ location: toDto((await findLocation(env.DB, id))!) } satisfies LocationResponse);
    }),

    // ---- Điểm đến (ADR-0253 Đ1) ---------------------------------------------------------------------------------------------------------------
    // Đọc: mọi tài khoản nhân viên (Đ1.6) — chỉ mã, tên, đang bật, mặc định. Quản: cổng admin + ô có sẵn `settings.ops` (chỉ Quản trị hệ thống; Đ1.4 — không thêm ô quyền).
    route("GET", "/api/diem-den", "staff", async ({ env }) => {
      return json({ diemDen: (await danhSachDiemDenRows(env.DB)).map(diemDenDto) } satisfies DiemDenListResponse);
    }),

    route("GET", "/api/diem-den/quan", "admin", async ({ env, staff }) => {
      if (!can(staff, "settings.ops")) return CHI_QUAN_TRI_HE_THONG();
      return json({ diemDen: (await danhSachDiemDenRows(env.DB)).map(diemDenQuanDto) } satisfies DiemDenQuanListResponse);
    }),

    // Đ1.4: điểm đến mới sinh ra ở trạng thái TẮT (không mặc định); mã do máy cấp (tiền tố DD, Hiến chương 5.26).
    route("POST", "/api/diem-den", "admin", async ({ request, env, staff }) => {
      if (!can(staff, "settings.ops")) return CHI_QUAN_TRI_HE_THONG();
      const parsed = kiemThanDiemDenTao(await readJson(request));
      if (!parsed.ok) return error(400, "invalid_input", parsed.message);
      const ma = sinhMa("DD", crypto.getRandomValues(new Uint8Array(8)));
      const at = new Date().toISOString();
      try {
        await env.DB.batch([
          themDiemDenStatement(env.DB, ma, parsed.value, staff.id, at),
          auditStatement(env.DB, { staffId: staff.id, action: "destination_created", at, targetType: "location", targetId: ma, detail: `${parsed.value.ten} (đang tắt)` }),
        ]);
      } catch (e) {
        if (e instanceof Error && /UNIQUE constraint failed: loc_destination\.code/.test(e.message)) return error(409, "conflict", "Chưa thêm được điểm đến, hãy thử lại.");
        throw e;
      }
      return json({ diemDen: diemDenQuanDto((await timDiemDen(env.DB, ma))!) } satisfies DiemDenQuanResponse, 201, { location: "/locations" });
    }),

    route("PUT", "/api/diem-den/:ma", "admin", async ({ request, env, params, staff, chanGhiCauHinhDaXoa }) => {
      if (!can(staff, "settings.ops")) return CHI_QUAN_TRI_HE_THONG();
      const ma = params.ma!;
      const cu = MA_DIEM_DEN_RE.test(ma) ? await timDiemDen(env.DB, ma) : null;
      if (!cu) return error(404, "not_found", "Không tìm thấy điểm đến.");
      const daXoa = await chanGhiCauHinhDaXoa("diem_den", ma); // ADR-0267 bản một: điểm đến đã xoá ⇒ 410 (trigger xoa_dden_sua_loc_destination là lưới)
      if (daXoa) return daXoa;
      const parsed = kiemThanDiemDenSua(await readJson(request));
      if (!parsed.ok) return error(400, "invalid_input", parsed.message);
      const v = parsed.value;
      if (cu.updated_at !== v.expectedUpdatedAt) return error(409, "stale", "Điểm đến vừa được người khác sửa, hãy tải lại rồi sửa tiếp.");
      if (cu.is_default === 1 && !v.dangBat) return error(409, "destination_default", "Điểm đến mặc định luôn bật, không tắt được.");
      const truoc = { ten: cu.name, thuTu: cu.sort_order, dongThuongHieu: cu.brand_line, khauHieu: cu.tagline, dangBat: cu.active === 1 };
      const doi = moTaSuaDiemDen(truoc, v);
      if (doi === "") return json({ diemDen: diemDenQuanDto(cu) } satisfies DiemDenQuanResponse); // không đổi gì
      if (v.dangBat && (v.ten !== cu.name || cu.active !== 1) && (await tenDiemDenDangBatBiTrung(env.DB, v.ten, ma))) {
        return error(409, "destination_name_taken", `Tên «${v.ten}» trùng với một điểm đến đang bật.`);
      }
      const at = new Date().toISOString();
      let results;
      try {
        results = await env.DB.batch([
          suaDiemDenStatement(env.DB, ma, v, staff.id, at),
          auditStatement(env.DB, { staffId: staff.id, action: "destination_updated", at, targetType: "location", targetId: ma, detail: `${cu.name}: ${doi}` }, "changes() > 0"),
        ]);
      } catch (e) {
        // Lưới chặn đua: chỉ mục tên đang bật, trigger mặc định luôn bật.
        if (e instanceof Error && /UNIQUE constraint failed: loc_destination\.name/.test(e.message)) return error(409, "destination_name_taken", `Tên «${v.ten}» trùng với một điểm đến đang bật.`);
        if (e instanceof Error && /loc_destination_mac_dinh_luon_bat/.test(e.message)) return error(409, "destination_default", "Điểm đến mặc định luôn bật, không tắt được.");
        throw e;
      }
      if ((results[0]!.meta.changes ?? 0) === 0) return error(409, "stale", "Điểm đến vừa được người khác sửa, hãy tải lại rồi sửa tiếp.");
      return json({ diemDen: diemDenQuanDto((await timDiemDen(env.DB, ma))!) } satisfies DiemDenQuanResponse);
    }),

    route("POST", "/api/location-zones", "admin", async ({ request, env, staff }) => {
      if (!can(staff, "admin.manage")) return CHI_QUAN_TRI();
      const parsed = kiemThanVungTao(await readJson(request));
      if (!parsed.ok) return error(400, "invalid_input", parsed.message);
      const at = new Date().toISOString();
      try {
        await env.DB.batch([
          insertVungStatement(env.DB, parsed.value, staff.id, at),
          auditStatement(env.DB, { staffId: staff.id, action: "location_zone_created", at, targetType: "location", targetId: parsed.value.code, detail: `${parsed.value.code} — ${parsed.value.name}` }),
        ]);
      } catch (e) {
        if (e instanceof Error && /UNIQUE constraint failed: loc_zone\.code/.test(e.message)) return error(409, "code_taken", "Mã khu vực này đã có.");
        throw e;
      }
      return json({ zone: vungToDto((await findVung(env.DB, parsed.value.code))!) } satisfies VungDonResponse, 201, { location: "/locations" });
    }),

    route("PUT", "/api/location-zones/:code", "admin", async ({ request, env, params, staff, chanGhiCauHinhDaXoa }) => {
      if (!can(staff, "admin.manage")) return CHI_QUAN_TRI();
      const code = params.code!;
      const current = await findVung(env.DB, code);
      if (!current) return ZONE_NOT_FOUND();
      const daXoa = await chanGhiCauHinhDaXoa("khu_vuc", code); // ADR-0267 bản một: khu vực đã xoá ⇒ 410 (trigger xoa_kv_sua_loc_zone là lưới)
      if (daXoa) return daXoa;
      const parsed = kiemThanVungSua(await readJson(request));
      if (!parsed.ok) return error(400, "invalid_input", parsed.message);
      const v = parsed.value;
      if (!v.active && current.code === MA_NGOAI_VUNG) return error(409, "zone_required", "Khu vực «Ngoài khu vực» luôn bật, không ngưng được.");
      if (!v.active && current.active === 1 && current.so_dia_diem > 0) return error(409, "zone_in_use", "Khu vực còn địa điểm, hãy chuyển các địa điểm sang khu vực khác trước khi ngưng.");
      const at = new Date().toISOString();
      const doiTrangThai = (v.active ? 1 : 0) !== current.active ? (v.active ? " — bật lại" : " — ngưng") : "";
      let results;
      try {
        results = await env.DB.batch([
          updateVungStatement(env.DB, code, v, staff.id, at),
          auditStatement(env.DB, { staffId: staff.id, action: "location_zone_updated", at, targetType: "location", targetId: code, detail: `${code} — ${v.name}${doiTrangThai}` }, "changes() > 0"),
        ]);
      } catch (e) {
        // Lớp hai: trigger 0164 chặn ngưng vùng vừa có địa điểm giữa lúc kiểm và lúc ghi.
        if (e instanceof Error && /loc_zone_con_dia_diem/.test(e.message)) return error(409, "zone_in_use", "Khu vực còn địa điểm, hãy chuyển các địa điểm sang khu vực khác trước khi ngưng.");
        throw e;
      }
      if ((results[0]!.meta.changes ?? 0) === 0) return error(409, "stale", "Khu vực vừa được người khác sửa, hãy tải lại rồi sửa tiếp.");
      return json({ zone: vungToDto((await findVung(env.DB, code))!) } satisfies VungDonResponse);
    }),
  ],
};
// ADR-0291: phần của locations trong «Xoá hẳn» từng loại; gốc lắp ráp ghép (`lapRapXoaHanLoai`).
export { xoaHanLoai as xoaHanLoaiLocations } from "./xoa-han-loai-repo";
