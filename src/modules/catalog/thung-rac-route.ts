// ROUTE THÙNG RÁC CỦA DỊCH VỤ (ADR-0238 Phần 3, Task 2; ADR-0238 Đ1, Đ3, Đ6, Đ7; ADR-0164 Đ2, Đ4, Đ5): «Xoá», «Khôi phục» một dịch vụ và khối Dịch vụ của trang «Thùng rác». Khuôn:
// src/modules/parties/thung-rac-route.ts (Phần 2). Tệp riêng — có tên ở `TEP_ROUTE_PHU.catalog` của tests/audit/gom-route.mjs; `catalogModule` trải mảng này TRƯỚC các route `/api/catalog/:code…`.
// SQL ở `thung-rac-repo.ts` (nửa nghiêm). Điều kiện «không còn gì đang áp theo» của module khác (đơn, mức, điều khoản, luật bán, Trả sau, Trả lúc check-in, chương trình phí, phí đưa đón, lô vé) và
// của chính catalog (giá mùa vụ đang áp / chờ duyệt, ngừng bán theo ngày) tới qua `ctx.vuongXoaCauHinh` / `ctx.cauGacXoaCauHinh` do gốc lắp ráp ghép; tên người xoá qua `ctx.nhanNhanVien`.
// ADR-0242 Đ3 (thay «Đã ngừng bán là điều kiện bắt buộc» của ADR-0238 Phần 3): Xoá MỘT bước — lô tự ghi Ngừng bán TRƯỚC câu chèn; trigger `xoa_dv_trash_chua_tat` (ruling 11) giữ nguyên
// làm lớp hai. Còn vướng ⇒ cả lô lui, dịch vụ vẫn đang bán.
// Nhật ký `service_trashed` / `service_restored`: mã dịch vụ (đích) + lý do (đã chặn SĐT, email, mã vé) — không tên khách, không số điện thoại (HC 5.12, 5.20). Không tin nào gửi cho ai (Đ6).
import { auditStatement } from "../audit";
import type { ThungRacDichVuResponse } from "../../shared/contracts";
import { tenHieuLuc } from "../../shared/chi-tiet-dich-vu";
import { error, json, readJson } from "../../shared/http";
import { CATALOG_CODE_RE } from "../../shared/order-lines";
import { can } from "../../shared/permissions";
import { chayLenhKhoiPhucBanMot, chayLenhXoaBanMot } from "../../shared/lenh-xoa-ban-mot";
import { cauTuChoiXoa, CAU_TU_CHOI_XOA, quyenXoaDacDiem, quyenXoaDichVu, quyenXoaNhomDichVu } from "../../shared/quyen-xoa";
import { route, type Route } from "../../shared/router";
import { kiemLyDoTuyChon, kiemLyDoXoa, lyDoXoaDeLuu } from "../../shared/thung-rac";
import { CAU_XOA_NHIEU_DICH_VU } from "../../shared/xoa-nhieu-chu";
import {
  CAU_DAC_DIEM_CHUA_TAT, CAU_DAC_DIEM_KHONG_O_THUNG_RAC, CAU_DICH_VU_CHUA_NGUNG_BAN, CAU_DICH_VU_KHONG_O_THUNG_RAC, CAU_NHOM_CHUA_TAT, CAU_NHOM_KHONG_O_THUNG_RAC, laLoiChuaTat, MA_CHUA_NGUNG_BAN,
} from "../../shared/thung-rac-cau-hinh";
import {
  cauChenThungRacDacDiem, cauKhoiPhucThungRacDacDiem, cauTatKhiXoaDacDiem, dacDiemTheoMa, dacDiemTrongThungRac, danhSachThungRacDacDiem, laVaDongMoThungRacDacDiem,
} from "./dac-diem-repo";
import {
  cauChenThungRacNhom, cauKhoiPhucThungRacNhom, cauTatKhiXoaNhom, danhSachThungRacNhom, laVaDongMoThungRacNhom, nhomTheoMa, nhomTrongThungRac, type MaTenTrongThungRacRow,
} from "./nhom-repo";
import {
  CAU_CHUA_KIEM_XOA, CHI_TOAN_QUYEN, DA_XOA, HTTP_TU_CHOI_XOA_BAN_GHI, laLoiDaXoa, loaiVuongXoa, lyDoCotThungRac, lyDoCua, thanVuongXoa, vuongSauGac,
} from "../../shared/thung-rac-ho-so";
import { chiTietHienHanh } from "./chi-tiet-repo";
import { loadOne } from "./repository";
import { cauChenThungRacDichVu, cauKhoiPhucThungRacDichVu, cauNgungBanKhiXoa, danhSachThungRacDichVu, dichVuTrongThungRac, laVaDongMoThungRacDichVu } from "./thung-rac-repo";

const KHONG_THAY = () => error(404, "not_found", "Không tìm thấy dịch vụ.");
const KHONG_THAY_NHOM = () => error(404, "not_found", "Không tìm thấy nhóm dịch vụ.");
const KHONG_THAY_DAC_DIEM = () => error(404, "not_found", "Không tìm thấy đặc điểm dịch vụ.");
/** Mã tra cứu của nhóm, đặc điểm: chữ, số, gạch dưới, gạch nối (chặn chuỗi lạ trước khi hỏi CSDL; câu đọc vẫn tham số hoá). */
const MA_TRA_CUU_RE = /^[A-Za-z0-9_-]{1,64}$/;
const CHUA_KIEM_DUOC = () => error(503, "unavailable", CAU_CHUA_KIEM_XOA);
const CHUA_NGUNG_BAN = () => error(409, MA_CHUA_NGUNG_BAN, CAU_DICH_VU_CHUA_NGUNG_BAN);
const KHONG_O_THUNG_RAC = () => error(409, "khong_o_thung_rac", CAU_DICH_VU_KHONG_O_THUNG_RAC);
// Cùng câu với khối Hồ sơ (parties/thung-rac-route.ts) — CHỜ CHỦ CHỌN ở Task 5 cùng các câu của trang.
const CHUA_DOC_DUOC_NGUOI_XOA = () => error(503, "unavailable", "Chưa đọc được danh sách dữ liệu đã xoá. Thử lại sau ít phút.");
const dichVuTheoMa = (db: D1Database, code: string | undefined) => (code && CATALOG_CODE_RE.test(code) ? loadOne(db, code) : Promise.resolve(null));

export const thungRacDichVuRoutes = (): Route[] => [
  // Trang «Thùng rác» — khối Dịch vụ (Đ6): chỉ Toàn quyền (ô `data.restore`). Tên hiển thị (tên Sheet nếu chưa đặt), ai xoá, lúc nào, lý do (NULL ⇒ giao diện hiện «Không nêu lý do»).
  route("GET", "/api/catalog/thung-rac", "office", async ({ env, staff, nhanNhanVien }) => {
    if (!can(staff, "data.restore") && !can(staff, "data.purge")) return CHI_TOAN_QUYEN(); // ADR-0291 Đ1: Quản trị xem để «Xoá hẳn»
    // ADR-0267 bản một: MỘT lời gọi cho ba khối của catalog — «Dịch vụ», «Nhóm dịch vụ», «Đặc điểm dịch vụ».
    const [rows, chiTiet, nhomRows, dacDiemRows] = await Promise.all([danhSachThungRacDichVu(env.DB), chiTietHienHanh(env.DB), danhSachThungRacNhom(env.DB), danhSachThungRacDacDiem(env.DB)]);
    const nhan = await nhanNhanVien([...new Set([...rows, ...nhomRows, ...dacDiemRows].map((r) => r.deleted_by))]);
    if (nhan === null) return CHUA_DOC_DUOC_NGUOI_XOA();
    const dichVu = rows.map((r) => ({ ma: r.code, ten: tenHieuLuc(r.name, chiTiet.get(r.code)), nguoiXoa: nhan.get(r.deleted_by) ?? "", xoaLuc: r.deleted_at, lyDo: r.reason }));
    const maTen = (r: MaTenTrongThungRacRow) => ({ ma: r.ma, ten: r.ten, nguoiXoa: nhan.get(r.deleted_by) ?? "", xoaLuc: r.deleted_at, lyDo: r.reason });
    return json({ dichVu, nhom: nhomRows.map(maTen), dacDiem: dacDiemRows.map(maTen) } satisfies ThungRacDichVuResponse);
  }),

  // XOÁ một dịch vụ. Thứ tự mã CỐ ĐỊNH (khuôn POST /api/parties/:id/xoa): 403 thiếu mã (trước mọi câu đọc) → 404 → 403 ngoài phạm vi (quyenXoaDichVu: ô ngừng bán, tài khoản giữ quyền Đối tác)
  // → (cờ `nhieuDichVu`: 400 sai kiểu → 403 thiếu `data.trash.bulk`) → 400 lý do (để trống thì qua) → 409 đã ở Thùng rác → 503 không kiểm được → 409 còn vướng → lô ghi (câu gác → Ngừng bán → chèn dòng Thùng rác → nhật ký; ruling 12, ADR-0242 Đ3.2).
  route("POST", "/api/catalog/:code/xoa", "office", async (ctx) => {
    const { env, request, params, staff } = ctx;
    if (!can(staff, "data.trash")) return error(403, "khong_co_quyen_xoa", CAU_TU_CHOI_XOA.khong_co_quyen_xoa);
    const dv = await dichVuTheoMa(env.DB, params.code);
    if (!dv) return KHONG_THAY();
    const quyen = quyenXoaDichVu(staff);
    if (!quyen.duoc) return error(HTTP_TU_CHOI_XOA_BAN_GHI(quyen.ma), quyen.ma, cauTuChoiXoa(quyen.ma, "dich_vu"));
    const raw = await readJson(request);
    // Xoá nhiều dịch vụ (đặc tả 2026-12-07-xoa-nhieu-dich-vu, khuôn cờ `nhieuDon` của lệnh xoá đơn): cờ CHỈ SIẾT — đòi ô `data.trash.bulk`. Sai kiểu ⇒ 400, không âm thầm coi là xoá lẻ.
    const co = raw && typeof raw === "object" ? (raw as Record<string, unknown>).nhieuDichVu : undefined;
    if (co !== undefined && typeof co !== "boolean") return error(400, "invalid_input", "Yêu cầu xoá không hợp lệ.");
    if (co === true && !can(staff, "data.trash.bulk")) return error(403, "khong_co_quyen_xoa_nhieu", CAU_XOA_NHIEU_DICH_VU);
    const loiLyDo = kiemLyDoTuyChon(lyDoCua(raw)); // chủ 3/12: Xoá không bắt buộc lý do
    if (loiLyDo) return error(400, "ly_do", loiLyDo);
    if (await dichVuTrongThungRac(env.DB, dv.code)) return DA_XOA();
    // ADR-0242 Đ3: không còn đòi «Ngừng bán» trước — lô dưới tự ghi Ngừng bán trước câu chèn.
    const vuong = await ctx.vuongXoaCauHinh("dich_vu", dv.code);
    if (vuong === null) return CHUA_KIEM_DUOC();
    if (vuong.length > 0) return json(thanVuongXoa(vuong), 409);
    // Câu gác CHƯA CHẠY cùng định nghĩa với câu đọc trên, ĐẦU lô — TRƯỚC câu chèn dòng Thùng rác (ruling 12): lệnh khác chen giữa lúc đọc và lúc ghi (đơn mới, mức mới, lô vé mới…) ⇒ cả lô lui.
    const cauGac = await ctx.cauGacXoaCauHinh("dich_vu", dv.code);
    if (cauGac === null) return CHUA_KIEM_DUOC();
    const at = new Date().toISOString();
    try {
      await env.DB.batch([
        ...cauGac,
        // ADR-0242 Đ3.2: Ngừng bán TRƯỚC câu chèn (trigger ruling 11 giữ nguyên); đang bán ⇒ thêm dòng «Ngừng bán dịch vụ» (gác changes() của câu ngay trên).
        cauNgungBanKhiXoa(env.DB, { code: dv.code, at, by: staff.id }),
        auditStatement(env.DB, { staffId: staff.id, action: "catalog_hidden", at, targetType: "catalog", targetId: dv.code }, "changes() > 0"),
        cauChenThungRacDichVu(env.DB, { code: dv.code, at, by: staff.id, lyDo: lyDoCotThungRac(lyDoCua(raw)) }),
        auditStatement(env.DB, { staffId: staff.id, action: "service_trashed", at, targetType: "catalog", targetId: dv.code, detail: lyDoXoaDeLuu(lyDoCua(raw)) }),
      ]);
    } catch (e) {
      if (laVaDongMoThungRacDichVu(e) || laLoiDaXoa(e)) return DA_XOA(); // hai lệnh Xoá cùng lúc: chỉ mục «một dòng mở mỗi dịch vụ»
      if (laLoiChuaTat(e)) return CHUA_NGUNG_BAN(); // lưới: lô đã tự Ngừng bán trước câu chèn (ADR-0242 Đ3.2) nên trigger ruling 11 không còn vấp
      const ma = loaiVuongXoa(e);
      if (ma !== null) return json(thanVuongXoa(vuongSauGac((await ctx.vuongXoaCauHinh("dich_vu", dv.code)) ?? [], ma)), 409); // đọc lại để nói đúng điều và số
      throw e;
    }
    return json({ ok: true });
  }),

  // KHÔI PHỤC (Đ6): chỉ Toàn quyền (ô `data.restore`), bắt buộc lý do. Lô chỉ đóng dòng Thùng rác: dịch vụ trở lại VẪN NGỪNG BÁN (ADR-0164 Đ5) với giá đang có trên Sheet (P3-1).
  route("POST", "/api/catalog/:code/khoi-phuc", "office", async ({ env, request, params, staff }) => {
    if (!can(staff, "data.restore")) return CHI_TOAN_QUYEN();
    const code = params.code;
    if (!code || !CATALOG_CODE_RE.test(code)) return KHONG_THAY();
    const raw = await readJson(request);
    const loiLyDo = kiemLyDoXoa(lyDoCua(raw));
    if (loiLyDo) return error(400, "ly_do", loiLyDo);
    const lyDo = String(lyDoCua(raw)).trim();
    if (!(await loadOne(env.DB, code))) return KHONG_THAY();
    if (!(await dichVuTrongThungRac(env.DB, code))) return KHONG_O_THUNG_RAC();
    const at = new Date().toISOString();
    const kq = await env.DB.batch([
      cauKhoiPhucThungRacDichVu(env.DB, { code, at, by: staff.id, lyDo }),
      auditStatement(env.DB, { staffId: staff.id, action: "service_restored", at, targetType: "catalog", targetId: code, detail: lyDo }, "changes() > 0"),
    ]);
    if ((kq[0]?.meta?.changes ?? 0) === 0) return KHONG_O_THUNG_RAC(); // người khác vừa khôi phục
    return json({ ok: true });
  }),

  // ==== ADR-0267 bản một — NHÓM DỊCH VỤ và ĐẶC ĐIỂM DỊCH VỤ (kế hoạch docs/superpowers/plans/2026-12-11-phu-not-nut-xoa-ban-mot.md mục B4, B5). Phần sau ba cổng đầu: MỘT bản ở
  // src/shared/lenh-xoa-ban-mot.ts. Cổng vào «office» — khác các cửa sửa nhóm, đặc điểm (cổng «admin»). Nhật ký của nhóm và đặc điểm: targetId NULL, chi tiết = tên (mã máy sinh không
  // lên trang Nhật ký — khuôn `catalog_group_updated`, `ctl_attribute_updated`). ====
  // XOÁ một nhóm dịch vụ: `quyenXoaNhomDichVu` = «Quyền xoá» + ô `admin.manage`. Còn dịch vụ (kể cả đã xoá), còn giá, hoa hồng, điều khoản, luật bán, đặc điểm theo nhóm ⇒ 409 còn vướng.
  route("POST", "/api/catalog/groups/:code/xoa", "office", async (ctx) => {
    const { env, params, staff } = ctx;
    if (!can(staff, "data.trash")) return error(403, "khong_co_quyen_xoa", CAU_TU_CHOI_XOA.khong_co_quyen_xoa);
    const ma = params.code ?? "";
    const cu = MA_TRA_CUU_RE.test(ma) ? await nhomTheoMa(env.DB, ma) : null;
    if (!cu) return KHONG_THAY_NHOM();
    const quyen = quyenXoaNhomDichVu(staff);
    if (!quyen.duoc) return error(HTTP_TU_CHOI_XOA_BAN_GHI(quyen.ma), quyen.ma, cauTuChoiXoa(quyen.ma, "nhom_dich_vu"));
    return chayLenhXoaBanMot(ctx, {
      loai: "nhom_dich_vu", ma, trongThungRac: () => nhomTrongThungRac(env.DB, ma), laVaDongMo: laVaDongMoThungRacNhom, cauChuaTat: CAU_NHOM_CHUA_TAT,
      lo: ({ at, lyDoCot, lyDoNhatKy }) => [
        cauTatKhiXoaNhom(env.DB, { ma, at, by: staff.id }),
        auditStatement(env.DB, { staffId: staff.id, action: "catalog_group_updated", at, targetType: "catalog", detail: `${cu.name}: tắt khi xoá` }, "changes() > 0"),
        cauChenThungRacNhom(env.DB, { ma, at, by: staff.id, lyDo: lyDoCot }),
        auditStatement(env.DB, { staffId: staff.id, action: "catalog_group_trashed", at, targetType: "catalog", detail: `${cu.name} — ${lyDoNhatKy}` }),
      ],
    });
  }),

  // KHÔI PHỤC một nhóm dịch vụ: chỉ ô `data.restore`, bắt buộc lý do. Nhóm trở lại VẪN TẮT.
  route("POST", "/api/catalog/groups/:code/khoi-phuc", "office", async (ctx) => {
    const { env, params, staff } = ctx;
    if (!can(staff, "data.restore")) return CHI_TOAN_QUYEN();
    const ma = params.code ?? "";
    const cu = MA_TRA_CUU_RE.test(ma) ? await nhomTheoMa(env.DB, ma) : null;
    if (!cu) return KHONG_THAY_NHOM();
    return chayLenhKhoiPhucBanMot(ctx, {
      trongThungRac: () => nhomTrongThungRac(env.DB, ma), cauKhongOThungRac: CAU_NHOM_KHONG_O_THUNG_RAC,
      lo: ({ at, lyDo }) => [
        cauKhoiPhucThungRacNhom(env.DB, { ma, at, by: staff.id, lyDo }),
        auditStatement(env.DB, { staffId: staff.id, action: "catalog_group_restored", at, targetType: "catalog", detail: `${cu.name} — ${lyDo}` }, "changes() > 0"),
      ],
    });
  }),

  // XOÁ một đặc điểm dịch vụ: `quyenXoaDacDiem` = «Quyền xoá» + ô `admin.manage`, không giữ quyền Đối tác. Lô tự tắt các giá trị rồi tắt đặc điểm; giá trị ẩn theo đặc điểm (chưa có
  // nút xoá riêng cho giá trị — kế hoạch E-3 phương án (b)). Còn dòng gán mở hoặc luật bán chưa hết hạn ⇒ 409 còn vướng.
  route("POST", "/api/catalog/dac-diem/:code/xoa", "office", async (ctx) => {
    const { env, params, staff } = ctx;
    if (!can(staff, "data.trash")) return error(403, "khong_co_quyen_xoa", CAU_TU_CHOI_XOA.khong_co_quyen_xoa);
    const ma = params.code ?? "";
    const cu = MA_TRA_CUU_RE.test(ma) ? await dacDiemTheoMa(env.DB, ma) : null;
    if (!cu) return KHONG_THAY_DAC_DIEM();
    const quyen = quyenXoaDacDiem(staff);
    if (!quyen.duoc) return error(HTTP_TU_CHOI_XOA_BAN_GHI(quyen.ma), quyen.ma, cauTuChoiXoa(quyen.ma, "dac_diem"));
    return chayLenhXoaBanMot(ctx, {
      loai: "dac_diem", ma, trongThungRac: () => dacDiemTrongThungRac(env.DB, ma), laVaDongMo: laVaDongMoThungRacDacDiem, cauChuaTat: CAU_DAC_DIEM_CHUA_TAT,
      lo: ({ at, lyDoCot, lyDoNhatKy }) => [
        ...cauTatKhiXoaDacDiem(env.DB, { ma, at, by: staff.id }),
        auditStatement(env.DB, { staffId: staff.id, action: "ctl_attribute_updated", at, targetType: "catalog", detail: `${cu.name}: tắt khi xoá` }, "changes() > 0"),
        cauChenThungRacDacDiem(env.DB, { ma, at, by: staff.id, lyDo: lyDoCot }),
        auditStatement(env.DB, { staffId: staff.id, action: "ctl_attribute_trashed", at, targetType: "catalog", detail: `${cu.name} — ${lyDoNhatKy}` }),
      ],
    });
  }),

  // KHÔI PHỤC một đặc điểm dịch vụ: chỉ ô `data.restore`, bắt buộc lý do. Đặc điểm và các giá trị của nó trở lại VẪN TẮT.
  route("POST", "/api/catalog/dac-diem/:code/khoi-phuc", "office", async (ctx) => {
    const { env, params, staff } = ctx;
    if (!can(staff, "data.restore")) return CHI_TOAN_QUYEN();
    const ma = params.code ?? "";
    const cu = MA_TRA_CUU_RE.test(ma) ? await dacDiemTheoMa(env.DB, ma) : null;
    if (!cu) return KHONG_THAY_DAC_DIEM();
    return chayLenhKhoiPhucBanMot(ctx, {
      trongThungRac: () => dacDiemTrongThungRac(env.DB, ma), cauKhongOThungRac: CAU_DAC_DIEM_KHONG_O_THUNG_RAC,
      lo: ({ at, lyDo }) => [
        cauKhoiPhucThungRacDacDiem(env.DB, { ma, at, by: staff.id, lyDo }),
        auditStatement(env.DB, { staffId: staff.id, action: "ctl_attribute_restored", at, targetType: "catalog", detail: `${cu.name} — ${lyDo}` }, "changes() > 0"),
      ],
    });
  }),
];
