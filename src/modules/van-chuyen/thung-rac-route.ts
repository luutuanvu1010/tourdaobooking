// ROUTE «XOÁ» / «KHÔI PHỤC» XE VÀ GIẤY TỜ XE, khối «Xe», «Giấy tờ xe» của trang «Dữ liệu đã xoá» (ADR-0247 Đ1–Đ5; khuôn src/modules/catalog/thung-rac-route.ts — xoá MỘT bước).
// Tệp riêng — có tên ở `TEP_ROUTE_PHU["van-chuyen"]` của tests/audit/gom-route.mjs; `vanChuyenModule` trải mảng này ĐẦU danh sách route.
// GÓI NỀN (2026-12-08) chốt đường dẫn, cổng vào và thứ tự cổng quyền (kế hoạch docs/superpowers/plans/2026-12-08-nut-xoa-xe-giay-to-dia-diem.md, mục «Tên đã chốt»); GÓI 1 (Vận chuyển)
// dựng thân nghiệp vụ, theo đúng thứ tự mã CỐ ĐỊNH của khuôn:
//   Xoá:       403 thiếu ô `data.trash` (trước mọi câu đọc) → 404 → 403 ngoài phạm vi (`quyenXoaXe` / `quyenXoaGiayToXe`) → 400 lý do (để trống thì qua) → 409 đã xoá
//              → [giấy tờ: 410 xe đã xoá; 409 `giay_to_da_gia_han`] → 503 không kiểm được → 409 còn vướng → MỘT lô: câu gác → câu «về nghỉ» (+ nhật ký gác `changes() > 0`) → chèn dấu → nhật ký.
//   Khôi phục: 403 thiếu ô `data.restore` → 404 → 400 lý do (bắt buộc) → 409 không ở dữ liệu đã xoá → lô: câu khôi phục + nhật ký gác `changes() > 0`. Không tự dùng lại xe.
// SQL ở `thung-rac-repo.ts` (nghiêm). Điều kiện «còn vướng» tới qua `ctx.vuongXoaCauHinh("xe", …)` / `ctx.cauGacXoaCauHinh("xe", …)` do gốc lắp ráp ghép; tên người xoá qua
// `ctx.nhanNhanVien`. Nhật ký `vehicle_trashed` / `vehicle_restored`, `vehicle_document_trashed` / `vehicle_document_restored`: đích là mã xe, chi tiết chỉ lý do. Không tin nào gửi cho ai.
// «Xe đã xoá» ở hai lệnh của giấy tờ xe hỏi THẲNG `xeTrongThungRac` (không qua `ctx.chanGhiCauHinhDaXoa`): tám lệnh Xoá / Khôi phục xếp «không chạm» ở tests/audit/thung-rac-cau-hinh-ghi-ds.mjs
// (LENH_XOA_VAN_HANH) — gọi cổng thì bộ quét coi là «qua cổng». Cùng mã 410 `da_xoa`, cùng câu.
import { auditStatement } from "../audit";
import type { ThungRacVanChuyenResponse } from "../../shared/contracts";
import { TRANG_THAI_XE } from "../../shared/giay-to";
import { UUID_RE, error, json, readJson } from "../../shared/http";
import { can } from "../../shared/permissions";
import { chayLenhKhoiPhucBanMot, chayLenhXoaBanMot } from "../../shared/lenh-xoa-ban-mot";
import { cauTuChoiXoa, CAU_TU_CHOI_XOA, quyenXoaChuyenXe, quyenXoaGiayToXe, quyenXoaXe } from "../../shared/quyen-xoa";
import { route, type Route } from "../../shared/router";
import { CAU_DA_XOA, HTTP_DA_XOA, MA_DA_XOA, kiemLyDoTuyChon, kiemLyDoXoa, lyDoXoaDeLuu } from "../../shared/thung-rac";
import { CAU_CHUYEN_CHUA_HUY, CAU_CHUYEN_KHONG_O_THUNG_RAC, chuyenDaNghi } from "../../shared/thung-rac-cau-hinh";
import { tripById } from "./chuyen-repo";
import { cauChenThungRacChuyen, cauKhoiPhucThungRacChuyen, chuyenTrongThungRac, danhSachThungRacChuyen, laVaDongMoThungRacChuyen } from "./thung-rac-repo";
import {
  CAU_GIAY_TO_CHUA_HUY, CAU_GIAY_TO_DA_GIA_HAN, CAU_GIAY_TO_KHONG_O_THUNG_RAC, CAU_XE_CHUA_NGUNG_DUNG, CAU_XE_KHONG_O_THUNG_RAC, laLoiChuaTat, MA_CHUA_TAT, MA_GIAY_TO_DA_GIA_HAN,
} from "../../shared/thung-rac-cau-hinh";
import {
  CAU_CHUA_KIEM_XOA, CHI_TOAN_QUYEN, DA_XOA, HTTP_TU_CHOI_XOA_BAN_GHI, laLoiDaXoa, loaiVuongXoa, lyDoCotThungRac, lyDoCua, thanVuongXoa, vuongSauGac,
} from "../../shared/thung-rac-ho-so";
import { vnToday } from "../../shared/vn-date";
import { findVehicle, findVehicleDocument, voidVehicleDocStatement } from "./repository";
import {
  cauChenThungRacGiayToXe, cauChenThungRacXe, cauKhoiPhucThungRacGiayToXe, cauKhoiPhucThungRacXe, cauNgungDungKhiXoaXe, danhSachThungRacGiayToXe, danhSachThungRacXe, giayToXeTrongThungRac,
  laVaDongMoThungRacGiayToXe, laVaDongMoThungRacXe, xeTrongThungRac,
} from "./thung-rac-repo";

const KHONG_THAY_XE = () => error(404, "not_found", "Không tìm thấy xe.");
const KHONG_THAY_CHUYEN = () => error(404, "not_found", "Không tìm thấy chuyến xe.");
const KHONG_THAY_GIAY_TO = () => error(404, "not_found", "Không tìm thấy giấy tờ xe.");
const CHUA_KIEM_DUOC = () => error(503, "unavailable", CAU_CHUA_KIEM_XOA);
const XE_DA_XOA = () => error(HTTP_DA_XOA, MA_DA_XOA, CAU_DA_XOA);
const XE_KHONG_O_THUNG_RAC = () => error(409, "khong_o_thung_rac", CAU_XE_KHONG_O_THUNG_RAC);
const GIAY_TO_KHONG_O_THUNG_RAC = () => error(409, "khong_o_thung_rac", CAU_GIAY_TO_KHONG_O_THUNG_RAC);
// Cùng câu với khối Dịch vụ, Hồ sơ (catalog/thung-rac-route.ts) — CHỜ CHỦ CHỌN cùng các câu của trang.
const CHUA_DOC_DUOC_NGUOI_XOA = () => error(503, "unavailable", "Chưa đọc được danh sách dữ liệu đã xoá. Thử lại sau ít phút.");

export const thungRacVanChuyenRoutes = (): Route[] => [
  // Trang «Dữ liệu đã xoá» — khối «Xe» và «Giấy tờ xe» (MỘT lời gọi): chỉ người giữ ô `data.restore`. Trả `ThungRacVanChuyenResponse`. Không số giấy tờ (chỉ loại, hạn).
  route("GET", "/api/van-chuyen/thung-rac", "office", async ({ env, staff, nhanNhanVien }) => {
    if (!can(staff, "data.restore") && !can(staff, "data.purge")) return CHI_TOAN_QUYEN(); // ADR-0291 Đ1: Quản trị xem để «Xoá hẳn»
    const [xe, giayTo, chuyen] = await Promise.all([danhSachThungRacXe(env.DB), danhSachThungRacGiayToXe(env.DB), danhSachThungRacChuyen(env.DB)]);
    const nhan = await nhanNhanVien([...new Set([...xe, ...giayTo, ...chuyen].map((r) => r.deleted_by))]);
    if (nhan === null) return CHUA_DOC_DUOC_NGUOI_XOA();
    return json({
      xe: xe.map((r) => ({ id: r.id, bienSo: r.plate_number, ten: r.name, nguoiXoa: nhan.get(r.deleted_by) ?? "", xoaLuc: r.deleted_at, lyDo: r.reason })),
      giayToXe: giayTo.map((r) => ({
        id: r.id, xeId: r.vehicle_id, bienSo: r.plate_number, tenLoai: r.type_name, hetHan: r.expiry_date, nguoiXoa: nhan.get(r.deleted_by) ?? "", xoaLuc: r.deleted_at, lyDo: r.reason,
      })),
      // ADR-0267 bản một: khối «Chuyến xe».
      chuyen: chuyen.map((r) => ({
        id: r.id, ma: r.code, ngayChay: r.service_date, bienSo: r.plate_number, trangThai: r.status, nguoiXoa: nhan.get(r.deleted_by) ?? "", xoaLuc: r.deleted_at, lyDo: r.reason,
      })),
    } satisfies ThungRacVanChuyenResponse);
  }),

  // XOÁ một xe: lô tự «Ngừng dùng» rồi ghi dấu (ADR-0247 Đ3). Còn chuyến chưa kết thúc / khung bận phía trước ⇒ 409 còn vướng (Đ4); cả lô lui, xe giữ nguyên trạng thái.
  route("POST", "/api/van-chuyen/xe/:id/xoa", "office", async (ctx) => {
    const { env, request, params, staff } = ctx;
    if (!can(staff, "data.trash")) return error(403, "khong_co_quyen_xoa", CAU_TU_CHOI_XOA.khong_co_quyen_xoa);
    const id = params.id ?? "";
    const xe = UUID_RE.test(id) ? await findVehicle(env.DB, id) : null;
    if (!xe) return KHONG_THAY_XE();
    const quyen = quyenXoaXe(staff);
    if (!quyen.duoc) return error(HTTP_TU_CHOI_XOA_BAN_GHI(quyen.ma), quyen.ma, cauTuChoiXoa(quyen.ma, "xe"));
    const raw = await readJson(request);
    const loiLyDo = kiemLyDoTuyChon(lyDoCua(raw));
    if (loiLyDo) return error(400, "ly_do", loiLyDo);
    if (await xeTrongThungRac(env.DB, xe.id)) return DA_XOA();
    const vuong = await ctx.vuongXoaCauHinh("xe", xe.id);
    if (vuong === null) return CHUA_KIEM_DUOC();
    if (vuong.length > 0) return json(thanVuongXoa(vuong), 409);
    // Câu gác CHƯA CHẠY cùng định nghĩa với câu đọc trên, ĐẦU lô — chuyến mới / khung bận mới chen giữa lúc đọc và lúc ghi ⇒ cả lô lui.
    const cauGac = await ctx.cauGacXoaCauHinh("xe", xe.id);
    if (cauGac === null) return CHUA_KIEM_DUOC();
    const now = new Date();
    const at = now.toISOString();
    try {
      await env.DB.batch([
        ...cauGac,
        cauNgungDungKhiXoaXe(env.DB, { id: xe.id, homNay: vnToday(now), at, by: staff.id }),
        auditStatement(env.DB, {
          staffId: staff.id, action: "vehicle_updated", at, targetType: "vehicle", targetId: xe.id, detail: `xe ${xe.plate_number}: trạng thái ${TRANG_THAI_XE[xe.status]} → ${TRANG_THAI_XE.retired}`,
        }, "changes() > 0"),
        cauChenThungRacXe(env.DB, { id: xe.id, at, by: staff.id, lyDo: lyDoCotThungRac(lyDoCua(raw)) }),
        auditStatement(env.DB, { staffId: staff.id, action: "vehicle_trashed", at, targetType: "vehicle", targetId: xe.id, detail: lyDoXoaDeLuu(lyDoCua(raw)) }),
      ]);
    } catch (e) {
      if (laVaDongMoThungRacXe(e) || laLoiDaXoa(e)) return DA_XOA(); // hai lệnh Xoá cùng lúc
      if (laLoiChuaTat(e)) return error(409, MA_CHUA_TAT, CAU_XE_CHUA_NGUNG_DUNG); // lưới: lô đã tự ngừng dùng trước câu chèn
      const ma = loaiVuongXoa(e);
      if (ma !== null) return json(thanVuongXoa(vuongSauGac((await ctx.vuongXoaCauHinh("xe", xe.id)) ?? [], ma)), 409);
      throw e;
    }
    return json({ ok: true });
  }),

  // KHÔI PHỤC một xe: xe trở lại VẪN NGỪNG DÙNG; giấy tờ và khung bận của xe về nguyên (Đ5).
  route("POST", "/api/van-chuyen/xe/:id/khoi-phuc", "office", async ({ env, request, params, staff }) => {
    if (!can(staff, "data.restore")) return CHI_TOAN_QUYEN();
    const id = params.id ?? "";
    if (!UUID_RE.test(id) || !(await findVehicle(env.DB, id))) return KHONG_THAY_XE();
    const raw = await readJson(request);
    const loiLyDo = kiemLyDoXoa(lyDoCua(raw));
    if (loiLyDo) return error(400, "ly_do", loiLyDo);
    const lyDo = String(lyDoCua(raw)).trim();
    if (!(await xeTrongThungRac(env.DB, id))) return XE_KHONG_O_THUNG_RAC();
    const at = new Date().toISOString();
    const kq = await env.DB.batch([
      cauKhoiPhucThungRacXe(env.DB, { id, at, by: staff.id, lyDo }),
      auditStatement(env.DB, { staffId: staff.id, action: "vehicle_restored", at, targetType: "vehicle", targetId: id, detail: lyDo }, "changes() > 0"),
    ]);
    if ((kq[0]?.meta?.changes ?? 0) === 0) return XE_KHONG_O_THUNG_RAC(); // người khác vừa khôi phục
    return json({ ok: true });
  }),

  // XOÁ một dòng giấy tờ xe. Dòng hiện hành: lô tự huỷ dòng trước (voidVehicleDocStatement); dòng chưa huỷ đã có dòng gia hạn: 409 `giay_to_da_gia_han` (xoá dòng gia hạn trước).
  route("POST", "/api/van-chuyen/xe/:id/giay-to/:did/xoa", "office", async ({ env, request, params, staff }) => {
    if (!can(staff, "data.trash")) return error(403, "khong_co_quyen_xoa", CAU_TU_CHOI_XOA.khong_co_quyen_xoa);
    const id = params.id ?? "";
    const did = params.did ?? "";
    const xe = UUID_RE.test(id) ? await findVehicle(env.DB, id) : null;
    if (!xe) return KHONG_THAY_XE();
    const giayTo = UUID_RE.test(did) ? await findVehicleDocument(env.DB, did, id) : null;
    if (!giayTo) return KHONG_THAY_GIAY_TO();
    const quyen = quyenXoaGiayToXe(staff);
    if (!quyen.duoc) return error(HTTP_TU_CHOI_XOA_BAN_GHI(quyen.ma), quyen.ma, cauTuChoiXoa(quyen.ma, "xe"));
    const raw = await readJson(request);
    const loiLyDo = kiemLyDoTuyChon(lyDoCua(raw));
    if (loiLyDo) return error(400, "ly_do", loiLyDo);
    if (await giayToXeTrongThungRac(env.DB, did)) return DA_XOA();
    if (await xeTrongThungRac(env.DB, id)) return XE_DA_XOA(); // giấy tờ ẩn theo xe (Đ5)
    if (giayTo.voided_at === null && giayTo.is_current !== 1) return error(409, MA_GIAY_TO_DA_GIA_HAN, CAU_GIAY_TO_DA_GIA_HAN);
    const at = new Date().toISOString();
    try {
      await env.DB.batch([
        // Dòng hiện hành: huỷ dòng (khoá lạc quan updated_at) — người khác vừa sửa ⇒ 0 dòng ⇒ câu chèn vấp `chua_tat:` ⇒ 409.
        ...(giayTo.voided_at === null ? [voidVehicleDocStatement(env.DB, did, id, giayTo.updated_at, staff.id, at)] : []),
        cauChenThungRacGiayToXe(env.DB, { id: did, at, by: staff.id, lyDo: lyDoCotThungRac(lyDoCua(raw)) }),
        auditStatement(env.DB, {
          staffId: staff.id, action: "vehicle_document_trashed", at, targetType: "vehicle", targetId: id, detail: `${giayTo.type_name} — ${lyDoXoaDeLuu(lyDoCua(raw))}`,
        }),
      ]);
    } catch (e) {
      if (laVaDongMoThungRacGiayToXe(e)) return DA_XOA();
      if (laLoiDaXoa(e)) return (await xeTrongThungRac(env.DB, id)) ? XE_DA_XOA() : DA_XOA(); // xe vừa bị xoá / dòng vừa bị xoá
      if (laLoiChuaTat(e)) return error(409, MA_CHUA_TAT, CAU_GIAY_TO_CHUA_HUY);
      throw e;
    }
    return json({ ok: true });
  }),

  // KHÔI PHỤC một dòng giấy tờ xe: dòng trở về như một dòng đã huỷ trong lịch sử, không thành hiện hành. Xe của giấy tờ đã xoá ⇒ 410 (khôi phục xe trước).
  route("POST", "/api/van-chuyen/xe/:id/giay-to/:did/khoi-phuc", "office", async ({ env, request, params, staff }) => {
    if (!can(staff, "data.restore")) return CHI_TOAN_QUYEN();
    const id = params.id ?? "";
    const did = params.did ?? "";
    if (!UUID_RE.test(id) || !UUID_RE.test(did) || !(await findVehicleDocument(env.DB, did, id))) return KHONG_THAY_GIAY_TO();
    const raw = await readJson(request);
    const loiLyDo = kiemLyDoXoa(lyDoCua(raw));
    if (loiLyDo) return error(400, "ly_do", loiLyDo);
    const lyDo = String(lyDoCua(raw)).trim();
    if (await xeTrongThungRac(env.DB, id)) return XE_DA_XOA();
    if (!(await giayToXeTrongThungRac(env.DB, did))) return GIAY_TO_KHONG_O_THUNG_RAC();
    const at = new Date().toISOString();
    const kq = await env.DB.batch([
      cauKhoiPhucThungRacGiayToXe(env.DB, { id: did, at, by: staff.id, lyDo }),
      auditStatement(env.DB, { staffId: staff.id, action: "vehicle_document_restored", at, targetType: "vehicle", targetId: id, detail: lyDo }, "changes() > 0"),
    ]);
    if ((kq[0]?.meta?.changes ?? 0) === 0) return GIAY_TO_KHONG_O_THUNG_RAC();
    return json({ ok: true });
  }),

  // ==== ADR-0267 bản một — CHUYẾN XE (kế hoạch docs/superpowers/plans/2026-12-11-phu-not-nut-xoa-ban-mot.md mục B1). Phần sau ba cổng đầu: MỘT bản ở src/shared/lenh-xoa-ban-mot.ts.
  // `quyenXoaChuyenXe` = «Quyền xoá» + ô `trip.dispatch` (ô của mọi lệnh điều phối, kể cả huỷ chuyến). Máy chủ KHÔNG tự huỷ chuyến (Đ3): chuyến chưa huỷ, chưa kết thúc ⇒ 409 `chua_tat`.
  // Lô KHÔNG sửa `vc_trip` (không cần dấu lệnh) và KHÔNG ghi `vc_trip_event`; nhật ký `trip_trashed` / `trip_restored` giữ `order_id` NULL như mọi dòng `trip_*`. ====
  route("POST", "/api/van-chuyen/chuyen/:id/xoa", "office", async (ctx) => {
    const { env, params, staff } = ctx;
    if (!can(staff, "data.trash")) return error(403, "khong_co_quyen_xoa", CAU_TU_CHOI_XOA.khong_co_quyen_xoa);
    const id = params.id ?? "";
    const chuyen = UUID_RE.test(id) ? await tripById(env.DB, id) : null;
    if (!chuyen) return KHONG_THAY_CHUYEN();
    const quyen = quyenXoaChuyenXe(staff);
    if (!quyen.duoc) return error(HTTP_TU_CHOI_XOA_BAN_GHI(quyen.ma), quyen.ma, cauTuChoiXoa(quyen.ma, "chuyen_xe"));
    return chayLenhXoaBanMot(ctx, {
      loai: "chuyen_xe", ma: id, trongThungRac: () => chuyenTrongThungRac(env.DB, id), laVaDongMo: laVaDongMoThungRacChuyen, cauChuaTat: CAU_CHUYEN_CHUA_HUY,
      congRieng: () => (chuyenDaNghi(chuyen) ? null : error(409, MA_CHUA_TAT, CAU_CHUYEN_CHUA_HUY)),
      lo: ({ at, lyDoCot, lyDoNhatKy }) => [
        cauChenThungRacChuyen(env.DB, { ma: id, at, by: staff.id, lyDo: lyDoCot }),
        auditStatement(env.DB, { staffId: staff.id, action: "trip_trashed", at, targetType: "trip", targetId: id, detail: `${chuyen.code} · ${chuyen.service_date} — ${lyDoNhatKy}` }),
      ],
    });
  }),

  // KHÔI PHỤC một chuyến xe: chỉ ô `data.restore`, bắt buộc lý do. Chuyến về ĐÚNG trạng thái cũ (đã huỷ hoặc đã kết thúc) — dòng `vc_trip` không đổi.
  route("POST", "/api/van-chuyen/chuyen/:id/khoi-phuc", "office", async (ctx) => {
    const { env, params, staff } = ctx;
    if (!can(staff, "data.restore")) return CHI_TOAN_QUYEN();
    const id = params.id ?? "";
    const chuyen = UUID_RE.test(id) ? await tripById(env.DB, id) : null;
    if (!chuyen) return KHONG_THAY_CHUYEN();
    return chayLenhKhoiPhucBanMot(ctx, {
      trongThungRac: () => chuyenTrongThungRac(env.DB, id), cauKhongOThungRac: CAU_CHUYEN_KHONG_O_THUNG_RAC,
      lo: ({ at, lyDo }) => [
        cauKhoiPhucThungRacChuyen(env.DB, { ma: id, at, by: staff.id, lyDo }),
        auditStatement(env.DB, { staffId: staff.id, action: "trip_restored", at, targetType: "trip", targetId: id, detail: `${chuyen.code} · ${chuyen.service_date} — ${lyDo}` }, "changes() > 0"),
      ],
    });
  }),
];
