// ROUTE «XOÁ» / «KHÔI PHỤC» ĐỊA ĐIỂM và khối «Địa điểm» của trang «Dữ liệu đã xoá» (ADR-0247 Đ1–Đ5, Đ7; khuôn src/modules/catalog/thung-rac-route.ts — xoá MỘT bước).
// Tệp riêng — có tên ở `TEP_ROUTE_PHU.locations` của tests/audit/gom-route.mjs; `locationsModule` trải mảng này ĐẦU danh sách route (`thung-rac` không bị bắt làm `:id`).
// Gói NỀN (2026-12-08) dựng khung (đường dẫn, cổng vào, thứ tự cổng quyền — kế hoạch docs/superpowers/plans/2026-12-08-nut-xoa-xe-giay-to-dia-diem.md, mục «Tên đã chốt»); GÓI 3 dựng thân,
// theo đúng thứ tự mã CỐ ĐỊNH của khuôn:
//   Xoá:       403 thiếu ô `data.trash` (trước mọi câu đọc) → 404 → 403 ngoài phạm vi (`quyenXoaDiaDiem`) → 400 lý do (để trống thì qua) → 409 đã xoá → 503 không kiểm được
//              → 409 còn vướng → MỘT lô: câu gác → «Ngưng dùng» (+ nhật ký location_updated gác `changes() > 0`) → chèn dấu → nhật ký location_trashed.
//   Khôi phục: 403 thiếu ô `data.restore` → 404 → 400 lý do (bắt buộc) → 409 không ở dữ liệu đã xoá → lô: câu khôi phục + nhật ký gác `changes() > 0`. Địa điểm trở lại VẪN NGƯNG DÙNG.
// Cổng vào «office» (ADR-0247 trang ghép mục 3: route xoá đứng sau cổng văn phòng và hỏi hàm quyền xoá trong thân) — khác các cửa sửa địa điểm (cổng «admin»).
// SQL ở `thung-rac-repo.ts` (nghiêm). Điều kiện «còn vướng» của bốn module chủ dữ liệu (orders, van-chuyen, parties, dispatch) tới qua `ctx.vuongXoaCauHinh("dia_diem", …)` /
// `ctx.cauGacXoaCauHinh("dia_diem", …)` do gốc lắp ráp ghép; tên người xoá qua `ctx.nhanNhanVien`. Không tin nào gửi cho ai.
import { auditStatement } from "../audit";
import type { ThungRacDiaDiemResponse } from "../../shared/contracts";
import { UUID_RE, error, json, readJson } from "../../shared/http";
import { can } from "../../shared/permissions";
import { chayLenhKhoiPhucBanMot, chayLenhXoaBanMot } from "../../shared/lenh-xoa-ban-mot";
import { cauTuChoiXoa, CAU_TU_CHOI_XOA, quyenXoaDiaDiem, quyenXoaDiemDen, quyenXoaKhuVuc } from "../../shared/quyen-xoa";
import { route, type Route } from "../../shared/router";
import { kiemLyDoTuyChon, kiemLyDoXoa, lyDoXoaDeLuu } from "../../shared/thung-rac";
import {
  CAU_DIA_DIEM_CHUA_NGUNG_DUNG, CAU_DIA_DIEM_KHONG_O_THUNG_RAC, CAU_DIEM_DEN_CHUA_TAT, CAU_DIEM_DEN_KHONG_O_THUNG_RAC, CAU_KHU_VUC_CHUA_NGUNG, CAU_KHU_VUC_KHONG_O_THUNG_RAC, laLoiChuaTat,
  MA_CHUA_TAT,
} from "../../shared/thung-rac-cau-hinh";
import {
  CAU_CHUA_KIEM_XOA, CHI_TOAN_QUYEN, DA_XOA, HTTP_TU_CHOI_XOA_BAN_GHI, laLoiDaXoa, loaiVuongXoa, lyDoCotThungRac, lyDoCua, thanVuongXoa, vuongSauGac,
} from "../../shared/thung-rac-ho-so";
import { findLocation } from "./repository";
import { timDiemDen } from "./diem-den-repo";
import {
  cauChenThungRacDiaDiem, cauChenThungRacDiemDen, cauChenThungRacKhuVuc, cauKhoiPhucThungRacDiaDiem, cauKhoiPhucThungRacDiemDen, cauKhoiPhucThungRacKhuVuc, cauNgungDungKhiXoaDiaDiem,
  cauNgungKhiXoaKhuVuc, cauTatKhiXoaDiemDen, danhSachThungRacDiaDiem, danhSachThungRacDiemDen, danhSachThungRacKhuVuc, diaDiemTrongThungRac, diemDenTrongThungRac, khuVucTrongThungRac,
  laVaDongMoThungRacDiaDiem, laVaDongMoThungRacDiemDen, laVaDongMoThungRacKhuVuc, type MaTenTrongThungRacRow,
} from "./thung-rac-repo";
import { findVung } from "./vung-repo";
import { MA_NGOAI_VUNG } from "./vung-rules";

const KHONG_THAY = () => error(404, "not_found", "Không tìm thấy địa điểm.");
const KHONG_THAY_DIEM_DEN = () => error(404, "not_found", "Không tìm thấy điểm đến.");
const KHONG_THAY_KHU_VUC = () => error(404, "not_found", "Không tìm thấy khu vực này.");
const MA_DIEM_DEN_RE = /^DD_[A-Z]{8}$/;
const CHUA_KIEM_DUOC = () => error(503, "unavailable", CAU_CHUA_KIEM_XOA);
const CHUA_NGUNG_DUNG = () => error(409, MA_CHUA_TAT, CAU_DIA_DIEM_CHUA_NGUNG_DUNG);
const KHONG_O_THUNG_RAC = () => error(409, "khong_o_thung_rac", CAU_DIA_DIEM_KHONG_O_THUNG_RAC);
// Cùng câu với khối Dịch vụ (catalog/thung-rac-route.ts).
const CHUA_DOC_DUOC_NGUOI_XOA = () => error(503, "unavailable", "Chưa đọc được danh sách dữ liệu đã xoá. Thử lại sau ít phút.");

export const thungRacDiaDiemRoutes = (): Route[] => [
  // Trang «Dữ liệu đã xoá» — khối «Địa điểm»: chỉ người giữ ô `data.restore`. Mã, tên, ai xoá, lúc nào, lý do (NULL ⇒ giao diện hiện «Không nêu lý do»).
  route("GET", "/api/locations/thung-rac", "office", async ({ env, staff, nhanNhanVien }) => {
    if (!can(staff, "data.restore") && !can(staff, "data.purge")) return CHI_TOAN_QUYEN(); // ADR-0291 Đ1: Quản trị xem để «Xoá hẳn»
    // ADR-0267 bản một: MỘT lời gọi cho ba khối của locations — «Địa điểm», «Điểm đến», «Khu vực».
    const [rows, dden, kv] = await Promise.all([danhSachThungRacDiaDiem(env.DB), danhSachThungRacDiemDen(env.DB), danhSachThungRacKhuVuc(env.DB)]);
    const nhan = await nhanNhanVien([...new Set([...rows, ...dden, ...kv].map((r) => r.deleted_by))]);
    if (nhan === null) return CHUA_DOC_DUOC_NGUOI_XOA();
    const diaDiem = rows.map((r) => ({ id: r.id, ma: r.code, ten: r.name, nguoiXoa: nhan.get(r.deleted_by) ?? "", xoaLuc: r.deleted_at, lyDo: r.reason }));
    const maTen = (r: MaTenTrongThungRacRow) => ({ ma: r.ma, ten: r.ten, nguoiXoa: nhan.get(r.deleted_by) ?? "", xoaLuc: r.deleted_at, lyDo: r.reason });
    return json({ diaDiem, diemDen: dden.map(maTen), khuVuc: kv.map(maTen) } satisfies ThungRacDiaDiemResponse);
  }),

  // XOÁ một địa điểm (xoá MỘT bước — ADR-0247 Đ3).
  route("POST", "/api/locations/:id/xoa", "office", async (ctx) => {
    const { env, request, params, staff } = ctx;
    if (!can(staff, "data.trash")) return error(403, "khong_co_quyen_xoa", CAU_TU_CHOI_XOA.khong_co_quyen_xoa);
    const id = params.id ?? "";
    const diaDiem = UUID_RE.test(id) ? await findLocation(env.DB, id) : null;
    if (!diaDiem) return KHONG_THAY();
    const quyen = quyenXoaDiaDiem(staff);
    if (!quyen.duoc) return error(HTTP_TU_CHOI_XOA_BAN_GHI(quyen.ma), quyen.ma, cauTuChoiXoa(quyen.ma, "dia_diem"));
    const raw = await readJson(request);
    const loiLyDo = kiemLyDoTuyChon(lyDoCua(raw));
    if (loiLyDo) return error(400, "ly_do", loiLyDo);
    if (await diaDiemTrongThungRac(env.DB, diaDiem.id)) return DA_XOA();
    const vuong = await ctx.vuongXoaCauHinh("dia_diem", diaDiem.id);
    if (vuong === null) return CHUA_KIEM_DUOC();
    if (vuong.length > 0) return json(thanVuongXoa(vuong), 409);
    // Câu gác CHƯA CHẠY cùng định nghĩa với câu đọc trên, ĐẦU lô — lệnh khác chen giữa lúc đọc và lúc ghi (đơn mới chọn điểm này, vai mới, chuyến mới…) ⇒ cả lô lui.
    const cauGac = await ctx.cauGacXoaCauHinh("dia_diem", diaDiem.id);
    if (cauGac === null) return CHUA_KIEM_DUOC();
    const at = new Date().toISOString();
    try {
      await env.DB.batch([
        ...cauGac,
        // ADR-0247 Đ3: «Ngưng dùng» TRƯỚC câu chèn (trigger xoa_dd_trash_chua_tat); đang dùng ⇒ thêm dòng «Sửa địa điểm» (gác changes() của câu ngay trên).
        cauNgungDungKhiXoaDiaDiem(env.DB, { id: diaDiem.id, at, by: staff.id }),
        auditStatement(env.DB, { staffId: staff.id, action: "location_updated", at, targetType: "location", targetId: diaDiem.id, detail: `${diaDiem.code} — ngưng dùng khi xoá` }, "changes() > 0"),
        cauChenThungRacDiaDiem(env.DB, { id: diaDiem.id, at, by: staff.id, lyDo: lyDoCotThungRac(lyDoCua(raw)) }),
        auditStatement(env.DB, { staffId: staff.id, action: "location_trashed", at, targetType: "location", targetId: diaDiem.id, detail: lyDoXoaDeLuu(lyDoCua(raw)) }),
      ]);
    } catch (e) {
      if (laVaDongMoThungRacDiaDiem(e) || laLoiDaXoa(e)) return DA_XOA(); // hai lệnh Xoá cùng lúc
      if (laLoiChuaTat(e)) return CHUA_NGUNG_DUNG(); // lưới: lô đã tự ngưng dùng trước câu chèn
      const ma = loaiVuongXoa(e);
      if (ma !== null) return json(thanVuongXoa(vuongSauGac((await ctx.vuongXoaCauHinh("dia_diem", diaDiem.id)) ?? [], ma)), 409); // đọc lại để nói đúng điều và số
      throw e;
    }
    return json({ ok: true });
  }),

  // KHÔI PHỤC một địa điểm: chỉ ô `data.restore`, bắt buộc lý do. Lô chỉ đóng dòng dấu: địa điểm trở lại VẪN NGƯNG DÙNG (ADR-0247 Đ3).
  route("POST", "/api/locations/:id/khoi-phuc", "office", async ({ env, request, params, staff }) => {
    if (!can(staff, "data.restore")) return CHI_TOAN_QUYEN();
    const id = params.id ?? "";
    if (!UUID_RE.test(id) || !(await findLocation(env.DB, id))) return KHONG_THAY();
    const raw = await readJson(request);
    const loiLyDo = kiemLyDoXoa(lyDoCua(raw));
    if (loiLyDo) return error(400, "ly_do", loiLyDo);
    const lyDo = String(lyDoCua(raw)).trim();
    if (!(await diaDiemTrongThungRac(env.DB, id))) return KHONG_O_THUNG_RAC();
    const at = new Date().toISOString();
    const kq = await env.DB.batch([
      cauKhoiPhucThungRacDiaDiem(env.DB, { id, at, by: staff.id, lyDo }),
      auditStatement(env.DB, { staffId: staff.id, action: "location_restored", at, targetType: "location", targetId: id, detail: lyDo }, "changes() > 0"),
    ]);
    if ((kq[0]?.meta?.changes ?? 0) === 0) return KHONG_O_THUNG_RAC(); // người khác vừa khôi phục
    return json({ ok: true });
  }),

  // ==== ADR-0267 bản một — ĐIỂM ĐẾN và KHU VỰC ĐỊA ĐIỂM (kế hoạch docs/superpowers/plans/2026-12-11-phu-not-nut-xoa-ban-mot.md mục B2, B3). Phần sau ba cổng đầu: MỘT bản ở
  // src/shared/lenh-xoa-ban-mot.ts. Cổng vào «office» (route xoá đứng sau cổng văn phòng và hỏi hàm quyền xoá trong thân) — khác các cửa quản điểm đến, khu vực (cổng «admin»). ====
  // XOÁ một điểm đến: `quyenXoaDiemDen` = «Quyền xoá» + ô `settings.ops` (hôm nay chỉ Quản trị hệ thống — ADR-0267 «Hệ quả»). Điểm đến mặc định không tắt được nên không xoá được.
  route("POST", "/api/diem-den/:ma/xoa", "office", async (ctx) => {
    const { env, params, staff } = ctx;
    if (!can(staff, "data.trash")) return error(403, "khong_co_quyen_xoa", CAU_TU_CHOI_XOA.khong_co_quyen_xoa);
    const ma = params.ma ?? "";
    const cu = MA_DIEM_DEN_RE.test(ma) ? await timDiemDen(env.DB, ma) : null;
    if (!cu) return KHONG_THAY_DIEM_DEN();
    const quyen = quyenXoaDiemDen(staff);
    if (!quyen.duoc) return error(HTTP_TU_CHOI_XOA_BAN_GHI(quyen.ma), quyen.ma, cauTuChoiXoa(quyen.ma, "diem_den"));
    return chayLenhXoaBanMot(ctx, {
      loai: "diem_den", ma, trongThungRac: () => diemDenTrongThungRac(env.DB, ma), laVaDongMo: laVaDongMoThungRacDiemDen, cauChuaTat: CAU_DIEM_DEN_CHUA_TAT,
      congRieng: () => (cu.is_default === 1 ? error(409, "destination_default", "Điểm đến mặc định luôn bật, không tắt được.") : null),
      lo: ({ at, lyDoCot, lyDoNhatKy }) => [
        cauTatKhiXoaDiemDen(env.DB, { ma, at, by: staff.id }),
        auditStatement(env.DB, { staffId: staff.id, action: "destination_updated", at, targetType: "location", targetId: ma, detail: `${cu.name}: tắt khi xoá` }, "changes() > 0"),
        cauChenThungRacDiemDen(env.DB, { ma, at, by: staff.id, lyDo: lyDoCot }),
        auditStatement(env.DB, { staffId: staff.id, action: "destination_trashed", at, targetType: "location", targetId: ma, detail: `${cu.name} — ${lyDoNhatKy}` }),
      ],
    });
  }),

  // KHÔI PHỤC một điểm đến: chỉ ô `data.restore`, bắt buộc lý do. Điểm đến trở lại VẪN TẮT.
  route("POST", "/api/diem-den/:ma/khoi-phuc", "office", async (ctx) => {
    const { env, params, staff } = ctx;
    if (!can(staff, "data.restore")) return CHI_TOAN_QUYEN();
    const ma = params.ma ?? "";
    const cu = MA_DIEM_DEN_RE.test(ma) ? await timDiemDen(env.DB, ma) : null;
    if (!cu) return KHONG_THAY_DIEM_DEN();
    return chayLenhKhoiPhucBanMot(ctx, {
      trongThungRac: () => diemDenTrongThungRac(env.DB, ma), cauKhongOThungRac: CAU_DIEM_DEN_KHONG_O_THUNG_RAC,
      lo: ({ at, lyDo }) => [
        cauKhoiPhucThungRacDiemDen(env.DB, { ma, at, by: staff.id, lyDo }),
        auditStatement(env.DB, { staffId: staff.id, action: "destination_restored", at, targetType: "location", targetId: ma, detail: `${cu.name} — ${lyDo}` }, "changes() > 0"),
      ],
    });
  }),

  // XOÁ một khu vực địa điểm: `quyenXoaKhuVuc` = «Quyền xoá» + ô `admin.manage`. «Ngoài khu vực» luôn bật nên không xoá được; còn địa điểm (kể cả đã xoá) ⇒ 409 còn vướng.
  route("POST", "/api/location-zones/:code/xoa", "office", async (ctx) => {
    const { env, params, staff } = ctx;
    if (!can(staff, "data.trash")) return error(403, "khong_co_quyen_xoa", CAU_TU_CHOI_XOA.khong_co_quyen_xoa);
    const ma = params.code ?? "";
    const cu = await findVung(env.DB, ma);
    if (!cu) return KHONG_THAY_KHU_VUC();
    const quyen = quyenXoaKhuVuc(staff);
    if (!quyen.duoc) return error(HTTP_TU_CHOI_XOA_BAN_GHI(quyen.ma), quyen.ma, cauTuChoiXoa(quyen.ma, "khu_vuc"));
    return chayLenhXoaBanMot(ctx, {
      loai: "khu_vuc", ma, trongThungRac: () => khuVucTrongThungRac(env.DB, ma), laVaDongMo: laVaDongMoThungRacKhuVuc, cauChuaTat: CAU_KHU_VUC_CHUA_NGUNG,
      congRieng: () => (cu.code === MA_NGOAI_VUNG ? error(409, "zone_required", "Khu vực «Ngoài khu vực» luôn bật, không ngưng được.") : null),
      lo: ({ at, lyDoCot, lyDoNhatKy }) => [
        cauNgungKhiXoaKhuVuc(env.DB, { ma, at, by: staff.id }),
        auditStatement(env.DB, { staffId: staff.id, action: "location_zone_updated", at, targetType: "location", targetId: ma, detail: `${ma} — ${cu.name} — ngưng khi xoá` }, "changes() > 0"),
        cauChenThungRacKhuVuc(env.DB, { ma, at, by: staff.id, lyDo: lyDoCot }),
        auditStatement(env.DB, { staffId: staff.id, action: "location_zone_trashed", at, targetType: "location", targetId: ma, detail: `${cu.name} — ${lyDoNhatKy}` }),
      ],
    });
  }),

  // KHÔI PHỤC một khu vực: chỉ ô `data.restore`, bắt buộc lý do. Khu vực trở lại VẪN NGƯNG.
  route("POST", "/api/location-zones/:code/khoi-phuc", "office", async (ctx) => {
    const { env, params, staff } = ctx;
    if (!can(staff, "data.restore")) return CHI_TOAN_QUYEN();
    const ma = params.code ?? "";
    const cu = await findVung(env.DB, ma);
    if (!cu) return KHONG_THAY_KHU_VUC();
    return chayLenhKhoiPhucBanMot(ctx, {
      trongThungRac: () => khuVucTrongThungRac(env.DB, ma), cauKhongOThungRac: CAU_KHU_VUC_KHONG_O_THUNG_RAC,
      lo: ({ at, lyDo }) => [
        cauKhoiPhucThungRacKhuVuc(env.DB, { ma, at, by: staff.id, lyDo }),
        auditStatement(env.DB, { staffId: staff.id, action: "location_zone_restored", at, targetType: "location", targetId: ma, detail: `${cu.name} — ${lyDo}` }, "changes() > 0"),
      ],
    });
  }),
];
