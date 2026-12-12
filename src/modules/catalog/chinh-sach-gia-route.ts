// Route «Chính sách giá» (ADR-0266 Đ1, Đ3). Mảng `chinhSachGiaRoutes` được `index.ts` trải vào đầu danh sách, trước `/api/catalog/:code`. Khuôn `gia-mua-vu-route.ts`.
// Quyền: ô `catalog.price_policy.write` (xem, đặt, kết thúc), `catalog.price_policy.approve` (duyệt chính sách NGƯỜI KHÁC đặt); tài khoản giữ quyền Đối tác bị từ chối dù tài
// khoản lai. Mỗi lệnh = MỘT lô ghi kèm nhật ký; trigger lùi cả lô khi trạng thái đã đổi (hai người cùng bấm). Luật tính giá: `src/shared/chinh-sach-gia.ts`.
import { auditStatement } from "../audit";
import { can, holdsPartner } from "../../shared/permissions";
import { error, json, kemLocation, readJson } from "../../shared/http";
import { route, type Route } from "../../shared/router";
import { ngayDayDu, vnToday } from "../../shared/vn-date";
import { MAX_AMOUNT_VND, PAX_LABEL, PAX_ORDER, type Prices } from "../../shared/order-lines";
import type { CatalogChinhSachGiaDto, CatalogChinhSachGiaListResponse, CatalogChinhSachGiaResponse } from "../../shared/contracts";
import {
  cauDuyetChinhSach, cauKetThucChinhSach, cauThemChinhSach, cauThemDongGia, chinhSachChuaKetThuc, chinhSachTheoId, dongGiaCuaCac, giaCuaDong, type ChinhSachRow, type DongGiaRow,
} from "./chinh-sach-gia-repo";
import { danhSachNhomKeCaDaXoa, nhomHienHanhTheoMa } from "./nhom-repo";
import { loadAll } from "./repository";
import { toEffective } from "./rules";
import { maDichVuDaXoa } from "./thung-rac-repo";

const CAM = () => error(403, "forbidden", "Tài khoản này không đặt được chính sách giá.");
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const LA_NGAY = /^\d{4}-\d{2}-\d{2}$/;
/** Trần số dòng một chính sách — một nhóm thường vài chục dịch vụ; chặn thân quá cỡ trước khi đọc CSDL. */
const MAX_DONG = 300;
const khoangChu = (tu: string, den: string): string => (tu === den ? ngayDayDu(tu) : `${ngayDayDu(tu)} – ${ngayDayDu(den)}`);

/** Dịch vụ đang bán (không ở Thùng rác) theo mã: tên + giá hiện tại (sau ghi đè). Ô `null` = loại khách không bán. */
async function dichVuHienTai(db: D1Database): Promise<Map<string, { ten: string; gia: Prices }>> {
  const [items, daXoa] = await Promise.all([loadAll(db), maDichVuDaXoa(db)]);
  return new Map(items.filter((i) => !daXoa.has(i.code)).map((i) => [i.code, { ten: i.name, gia: toEffective(i).prices }]));
}
const thanhDto = (r: ChinhSachRow, dong: readonly DongGiaRow[], ten: { nhom: Map<string, string>; dichVu: Map<string, string> }, toi: string): CatalogChinhSachGiaDto => ({
  id: r.id, nhom: r.group_code, tenNhom: ten.nhom.get(r.group_code) ?? r.group_code, tuNgay: r.from_date, denNgay: r.to_date, ghiChu: r.note, taoLuc: r.created_at,
  daDuyet: r.approved_at !== null, duyetLuc: r.approved_at, cuaToi: r.created_by === toi,
  dong: dong.filter((d) => d.policy_id === r.id).map((d) => ({ ma: d.catalog_code, ten: ten.dichVu.get(d.catalog_code) ?? d.catalog_code, gia: giaCuaDong(d) })),
});
async function tenTheoMa(db: D1Database): Promise<{ nhom: Map<string, string>; dichVu: Map<string, string> }> {
  const [items, nhoms] = await Promise.all([loadAll(db), danhSachNhomKeCaDaXoa(db)]); // ADR-0267 Đ4: tên cho dòng cũ, kể cả nhóm đã xoá
  return { dichVu: new Map(items.map((i) => [i.code, i.name])), nhom: new Map(nhoms.map((g) => [g.code, g.name])) };
}
/** Nhật ký: tên nhóm, khoảng ngày, số dòng — KHÔNG chép bảng giá (Đ1 mục 5). */
const chiTietNhatKy = (v: { tenNhom: string; tu: string; den: string; soDong: number }): string => `Nhóm ${v.tenNhom}: ${khoangChu(v.tu, v.den)}, ${v.soDong} dịch vụ`;
const loiTrigger = (e: unknown): boolean => /ctl_append_only|ctl_price_policy_empty|CHECK constraint/.test(String((e as Error)?.message ?? e));

type DongHopLe = { ma: string; gia: Prices };
/** Đ1 mục 5 — kiểm các dòng giá gửi lên (thứ tự: hình dạng, trùng mã, thuộc nhóm, giá, ít nhất một ô, loại khách không bán). Trả câu báo hoặc dòng đã chuẩn hoá. */
function kiemDong(raw: unknown, nhom: string, nhomCua: ReadonlyMap<string, string | null>, dichVu: ReadonlyMap<string, { ten: string; gia: Prices }>): string | DongHopLe[] {
  if (!Array.isArray(raw) || raw.length === 0) return "Chính sách cần ít nhất một dịch vụ.";
  if (raw.length > MAX_DONG) return `Một chính sách tối đa ${MAX_DONG} dịch vụ.`;
  const out: DongHopLe[] = [];
  const daCo = new Set<string>();
  for (const x of raw) {
    if (!x || typeof x !== "object" || Array.isArray(x)) return "Dòng giá không hợp lệ.";
    const { ma, gia } = x as { ma?: unknown; gia?: unknown };
    if (typeof ma !== "string" || ma === "") return "Dòng giá thiếu mã dịch vụ.";
    if (daCo.has(ma)) return `Dịch vụ ${ma} có hai lần trong chính sách.`;
    daCo.add(ma);
    const dv = dichVu.get(ma);
    if (!dv || nhomCua.get(ma) !== nhom) return `Dịch vụ ${ma} không thuộc nhóm này.`;
    if (!gia || typeof gia !== "object" || Array.isArray(gia)) return `Dịch vụ ${dv.ten}: giá không hợp lệ.`;
    const g = gia as Record<string, unknown>;
    if (Object.keys(g).some((k) => !(PAX_ORDER as readonly string[]).includes(k))) return `Dịch vụ ${dv.ten}: loại khách không hợp lệ.`;
    const prices: Prices = { adult: null, child: null, senior: null, infant: null };
    for (const c of PAX_ORDER) {
      const v = g[c];
      if (v === undefined || v === null) continue;
      if (typeof v !== "number" || !Number.isInteger(v) || v < 0 || v > MAX_AMOUNT_VND) return `Dịch vụ ${dv.ten}: giá ${PAX_LABEL[c].toLowerCase()} phải là số đồng nguyên từ 0 trở lên.`;
      if (dv.gia[c] === null) return `Dịch vụ ${dv.ten} không bán vé ${PAX_LABEL[c].toLowerCase()} — bỏ ô giá này.`;
      prices[c] = v;
    }
    if (PAX_ORDER.every((c) => prices[c] === null)) return `Dịch vụ ${dv.ten}: cần ít nhất một ô giá.`;
    out.push({ ma, gia: prices });
  }
  return out;
}

export const chinhSachGiaRoutes: Route[] = [
  // Chính sách chưa kết thúc, chưa qua ngày cuối của MỘT nhóm (chờ duyệt, sắp áp, đang áp) + dịch vụ đang thuộc nhóm với giá hiện tại (form làm sẵn). Đã kết thúc: xem ở Nhật ký.
  route("GET", "/api/catalog/chinh-sach-gia", "office", async ({ env, staff, url }) => {
    if (!can(staff, "catalog.price_policy.write") || holdsPartner(staff)) return CAM();
    const nhom = url.searchParams.get("nhom") ?? "";
    const [mo, ten, nhomCua, dichVu] = await Promise.all([chinhSachChuaKetThuc(env.DB, vnToday(new Date())), tenTheoMa(env.DB), nhomHienHanhTheoMa(env.DB), dichVuHienTai(env.DB)]);
    if (!ten.nhom.has(nhom)) return error(404, "not_found", "Không tìm thấy nhóm dịch vụ.");
    const rows = mo.filter((r) => r.group_code === nhom);
    // ADR-0238 Phần 3 (khuôn GET giá mùa vụ): bỏ DÒNG giá của dịch vụ ở Thùng rác — `dichVuHienTai` đã bỏ mã đó, nên dòng nào không còn trong đó là dòng của dịch vụ đã xoá.
    const dong = (await dongGiaCuaCac(env.DB, rows.map((r) => r.id))).filter((d) => dichVu.has(d.catalog_code));
    const dv = [...dichVu].filter(([ma]) => nhomCua.get(ma) === nhom).map(([ma, d]) => ({ ma, ten: d.ten, gia: d.gia })).sort((a, b) => a.ten.localeCompare(b.ten, "vi"));
    return json({ chinhSach: rows.map((r) => thanhDto(r, dong, ten, staff.id)), dichVu: dv } satisfies CatalogChinhSachGiaListResponse);
  }),

  route("POST", "/api/catalog/chinh-sach-gia", "office", async ({ env, request, staff, chanGhiCauHinhDaXoa }) => {
    if (!can(staff, "catalog.price_policy.write") || holdsPartner(staff)) return CAM();
    const b = ((await readJson(request)) ?? {}) as Record<string, unknown>;
    if (typeof b.nhom !== "string" || b.nhom === "") return error(400, "invalid_input", "Chọn nhóm dịch vụ.");
    const nhomXoa = await chanGhiCauHinhDaXoa("nhom_dich_vu", b.nhom); // ADR-0267 bản một: nhóm đã xoá ⇒ 410 TRƯỚC kiểm còn lại (trigger xoa_nhom_ctl_price_policy là lưới)
    if (nhomXoa) return nhomXoa;
    let ghiChu: string | null = null;
    if (b.ghiChu !== undefined && b.ghiChu !== null) {
      if (typeof b.ghiChu !== "string" || b.ghiChu.trim().length > 200) return error(400, "invalid_input", "Ghi chú tối đa 200 ký tự.");
      ghiChu = b.ghiChu.trim() || null;
    }
    const homNay = vnToday(new Date());
    if (typeof b.tuNgay !== "string" || typeof b.denNgay !== "string" || !LA_NGAY.test(b.tuNgay) || !LA_NGAY.test(b.denNgay) || b.denNgay < b.tuNgay) {
      return error(400, "invalid_input", "Chọn từ ngày đi và đến hết ngày đi; ngày cuối không được trước ngày đầu.");
    }
    if (b.denNgay < homNay) return error(400, "invalid_input", "Ngày cuối đã qua.");
    const nhom = b.nhom, tuNgay = b.tuNgay, denNgay = b.denNgay;
    const [ten, nhomCua, dichVu] = await Promise.all([tenTheoMa(env.DB), nhomHienHanhTheoMa(env.DB), dichVuHienTai(env.DB)]);
    if (!ten.nhom.has(nhom)) return error(400, "invalid_input", "Nhóm dịch vụ không có.");
    const dong = kiemDong(b.dong, nhom, nhomCua, dichVu);
    if (typeof dong === "string") return error(400, "invalid_input", dong);
    // ADR-0238 Phần 3 (ruling 1): dịch vụ ở Thùng rác ⇒ 410 TRƯỚC lô ghi (trigger `xoa_dv_ctl_price_policy_line` là lớp hai). `dichVuHienTai` đã bỏ mã ở Thùng rác nên tới đây hiếm.
    const daXoa = await chanGhiCauHinhDaXoa("dich_vu", ...dong.map((d) => d.ma));
    if (daXoa) return daXoa;
    const id = crypto.randomUUID();
    const at = new Date().toISOString();
    await env.DB.batch([
      cauThemChinhSach(env.DB, { id, nhom, tuNgay, denNgay, ghiChu, at, by: staff.id }),
      ...dong.map((d) => cauThemDongGia(env.DB, { policyId: id, ma: d.ma, gia: d.gia, at, by: staff.id })),
      auditStatement(env.DB, { staffId: staff.id, action: "catalog_price_policy_added", at, targetType: "catalog", detail: chiTietNhatKy({ tenNhom: ten.nhom.get(nhom) ?? nhom, tu: tuNgay, den: denNgay, soDong: dong.length }) }),
    ]);
    const r = (await chinhSachTheoId(env.DB, id))!;
    return kemLocation(json({ chinhSach: thanhDto(r, await dongGiaCuaCac(env.DB, [id]), ten, staff.id) } satisfies CatalogChinhSachGiaResponse, 201), "/catalog");
  }),

  // Duyệt (câu 3a): người duyệt KHÁC người đặt (403 — bài kiểm 3 của ADR); chính sách chưa duyệt, chưa kết thúc, ngày cuối chưa qua.
  route("POST", "/api/catalog/chinh-sach-gia/:id/duyet", "office", async ({ env, params, staff, chanGhiCauHinhDaXoa }) => {
    if (!can(staff, "catalog.price_policy.approve") || holdsPartner(staff)) return error(403, "forbidden", "Tài khoản này không duyệt được chính sách giá.");
    const id = params.id!;
    const r = UUID_RE.test(id) ? await chinhSachTheoId(env.DB, id) : null;
    if (!r) return error(404, "not_found", "Không tìm thấy chính sách giá.");
    const dong = await dongGiaCuaCac(env.DB, [id]);
    // ADR-0238 Phần 3 (ruling 1, 14): duyệt làm giá bắt đầu áp — dịch vụ ở Thùng rác ⇒ 410 (câu duyệt chỉ sửa bảng cha nên trigger Thùng rác không chặn).
    const daXoa = await chanGhiCauHinhDaXoa("dich_vu", ...dong.map((d) => d.catalog_code));
    if (daXoa) return daXoa;
    const DOI = () => error(409, "price_policy_state_changed", "Chính sách giá này đã được duyệt hoặc đã kết thúc. Hãy tải lại.");
    if (r.approved_at !== null || r.ended_at !== null) return DOI();
    if (r.created_by === staff.id) return error(403, "price_policy_self_approve", "Người đặt chính sách giá không tự duyệt được; cần người khác duyệt.");
    if (r.to_date < vnToday(new Date())) return error(409, "price_policy_expired", "Ngày cuối của chính sách này đã qua; không duyệt được.");
    const at = new Date().toISOString();
    const ten = await tenTheoMa(env.DB);
    try {
      await env.DB.batch([
        cauDuyetChinhSach(env.DB, { id, at, by: staff.id }),
        auditStatement(env.DB, { staffId: staff.id, action: "catalog_price_policy_approved", at, targetType: "catalog", detail: chiTietNhatKy({ tenNhom: ten.nhom.get(r.group_code) ?? r.group_code, tu: r.from_date, den: r.to_date, soDong: dong.length }) }),
      ]);
    } catch (e) {
      if (loiTrigger(e)) return DOI();
      throw e;
    }
    return json({ chinhSach: thanhDto((await chinhSachTheoId(env.DB, id))!, dong, ten, staff.id) } satisfies CatalogChinhSachGiaResponse);
  }),

  // Kết thúc (cả chính sách chờ duyệt). Giá về giá hiện tại ngay cho ngày chưa chụp; đơn đã chụp giữ nguyên tiền.
  route("POST", "/api/catalog/chinh-sach-gia/:id/ket-thuc", "office", async ({ env, params, staff }) => {
    if (!can(staff, "catalog.price_policy.write") || holdsPartner(staff)) return CAM();
    const id = params.id!;
    const r = UUID_RE.test(id) ? await chinhSachTheoId(env.DB, id) : null;
    if (!r) return error(404, "not_found", "Không tìm thấy chính sách giá.");
    const DA = () => error(409, "already_ended", "Chính sách giá này đã kết thúc. Hãy tải lại.");
    if (r.ended_at !== null) return DA();
    const at = new Date().toISOString();
    const [ten, dong] = await Promise.all([tenTheoMa(env.DB), dongGiaCuaCac(env.DB, [id])]);
    try {
      await env.DB.batch([
        cauKetThucChinhSach(env.DB, { id, at, by: staff.id }),
        auditStatement(env.DB, { staffId: staff.id, action: "catalog_price_policy_ended", at, targetType: "catalog", detail: chiTietNhatKy({ tenNhom: ten.nhom.get(r.group_code) ?? r.group_code, tu: r.from_date, den: r.to_date, soDong: dong.length }) }),
      ]);
    } catch (e) {
      if (loiTrigger(e)) return DA();
      throw e;
    }
    return json({ id, daKetThuc: true });
  }),
];
