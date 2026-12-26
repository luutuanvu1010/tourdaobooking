// ROUTE «XOÁ HẲN» ĐƠN (ADR-0288): xem trước và xoá hẳn đơn đang ở «Dữ liệu đã xoá». Toàn quyền và Quản trị (ô `order.purge`). Cửa MỘT CHIỀU.
// orders không import module khác: phần của billing, van-chuyen, ve-dien-tu, dispatch, anh-ban-giao, feedback và việc kiểm PIN tới qua `ctx.xoaHan` do gốc lắp ráp ghép (`lapRapXoaHan` ở src/index.ts).
// Mỗi đơn một lô, tất cả hoặc không; các đơn dính tiền với nhau chung một lô. Thứ tự lô: cấp vé → câu gác số dòng → xoá con ở mọi module → sổ xoá → ghi rỗng đơn → nhật ký → rút vé.
import { auditStatement } from "../audit";
import type { KetQuaXoaHanResponse, XemTruocXoaHanResponse } from "../../shared/contracts";
import { error, json, readJson } from "../../shared/http";
import { can } from "../../shared/permissions";
import { route, type XoaHanCtx } from "../../shared/router";
import { CAU_XOA_HAN, cauDinhTien, docIdsXoaHan, docLenhXoaHan, gomNhomDinh } from "../../shared/xoa-han";
import { DAU_KHONG_O_DA_XOA, DAU_SO_DONG_DOI, type SoDong } from "../../shared/xoa-han-sql";
import { cauCapVeXoa, cauGhiRongDon, cauGhiSoXoa, cauRutVeXoa, docDonXoaHan, maDonTheoId, xoaHanDonHang } from "./xoa-han-repo";

const CHI_QUAN_TRI = () => error(403, "forbidden", CAU_XOA_HAN.khong_co_quyen);
const CHUA_KIEM = () => error(503, "unavailable", CAU_XOA_HAN.chua_kiem);

interface DonXet { id: string; maDon: string; coTien: boolean; daThu: number; soHoaDon: string[]; thangDaKhoa: string[]; dinh: string[] }
async function xetDon(db: D1Database, xh: XoaHanCtx, ids: readonly string[]): Promise<DonXet[]> {
  const dons = await docDonXoaHan(db, ids);
  return Promise.all(dons.map(async (d) => {
    const [t, dinh] = await Promise.all([xh.tomTatTien(d.id), xh.donDinhTien(d.id)]);
    return { id: d.id, maDon: d.order_code, coTien: t.coDongTien || d.declared_deposit > 0, daThu: t.daThu, soHoaDon: t.soHoaDon, thangDaKhoa: t.thangDaKhoa, dinh };
  }));
}

async function xoaMotNhom(db: D1Database, xh: XoaHanCtx, nhom: readonly DonXet[], v: { by: string; lyDo: string; xacNhanChungTu: boolean }): Promise<string | null> {
  const at = new Date().toISOString();
  try {
    const dem = await Promise.all(nhom.map(async (d) => ({ d, cuaMinh: await xoaHanDonHang.dem(db, d.id), khac: await xh.dem(d.id) })));
    const ids = nhom.map((d) => d.id);
    // Khoản tiền chen vào SAU lúc xét mà TRƯỚC lúc đếm thì câu gác số dòng không thấy ⇒ xét lại sau khi đếm: đổi thì dừng, để người bấm xem trước lại (và xác nhận chứng từ).
    const lai = await xetDon(db, xh, ids);
    const dau = (ds: readonly DonXet[]) => JSON.stringify([...ds].sort((a, b) => a.id.localeCompare(b.id)));
    if (dau(lai) !== dau(nhom)) return CAU_XOA_HAN.vua_doi;
    await db.batch([
      ...nhom.map((d) => cauCapVeXoa(db, d.id, at, v.by)),
      ...dem.flatMap((x) => [xoaHanDonHang.gac(db, x.d.id, x.cuaMinh), ...xh.gac(x.d.id, x.khac)]),
      ...xh.xoa({ ids, at, by: v.by }),
      ...dem.map((x) => {
        const soDong: SoDong = Object.fromEntries(Object.entries(Object.assign({}, x.cuaMinh, ...x.khac) as Record<string, number>).filter(([, n]) => n > 0));
        return cauGhiSoXoa(db, { id: crypto.randomUUID(), orderId: x.d.id, at, by: v.by, lyDo: v.lyDo, coTien: x.d.coTien, xacNhanChungTu: v.xacNhanChungTu, thangDaKhoa: x.d.thangDaKhoa, soDong });
      }),
      ...xoaHanDonHang.xoa(db, { ids, at, by: v.by }),
      ...cauGhiRongDon(db, at, v.by),
      ...nhom.map((d) => auditStatement(db, { staffId: v.by, action: "order_purged", at, orderId: d.id, targetType: "order", targetId: d.id, detail: `${d.maDon} · ${v.lyDo}` })),
      cauRutVeXoa(db),
    ]);
    return null;
  } catch (e) {
    const loi = e instanceof Error ? e.message : String(e);
    if (loi.includes(DAU_KHONG_O_DA_XOA)) return CAU_XOA_HAN.khong_o_da_xoa;
    if (loi.includes(DAU_SO_DONG_DOI) || /FOREIGN KEY/i.test(loi)) return CAU_XOA_HAN.vua_doi;
    // Một đơn hỏng không làm hỏng đơn khác của lượt; lô đã lui trọn nên không đơn nào của nhóm mất dòng. Không ghi nội dung đơn ra log.
    console.error(JSON.stringify({ level: "error", event: "xoa_han_loi", orderIds: nhom.map((d) => d.id), loi }));
    return CAU_XOA_HAN.chua_kiem;
  }
}

export const xoaHanRoutes = () => [
  // XEM TRƯỚC: chỉ đọc. Đơn không còn ở «Dữ liệu đã xoá» thì vắng trong kết quả. Đơn dính tiền: mã đơn kia, kèm id để giao diện chọn cùng.
  route("POST", "/api/orders/xoa-han/xem-truoc", "office", async ({ env, request, staff, xoaHan }) => {
    if (!can(staff, "order.purge")) return CHI_QUAN_TRI();
    const ids = docIdsXoaHan(await readJson(request));
    if (!ids) return error(400, "invalid_input", CAU_XOA_HAN.chon_don);
    if (!xoaHan) return CHUA_KIEM();
    const dons = await xetDon(env.DB, xoaHan, ids);
    const ma = await maDonTheoId(env.DB, [...new Set(dons.flatMap((d) => d.dinh))]);
    return json({
      don: dons.map((d) => ({ id: d.id, maDon: d.maDon, coTien: d.coTien, daThu: d.daThu, soHoaDon: d.soHoaDon, thangDaKhoa: d.thangDaKhoa, dinhTien: d.dinh.map((id) => ({ id, maDon: ma.get(id) ?? "" })) })),
    } satisfies XemTruocXoaHanResponse);
  }),

  // XOÁ HẲN: 403 → 400 thân lệnh → 503 thiếu tiêm → PIN (401 / 429, dùng bộ chống dò của đăng nhập) → 409 thiếu xác nhận chứng từ → từng nhóm một lô. Kết quả liệt kê đơn đã xoá và đơn bị bỏ qua.
  route("POST", "/api/orders/xoa-han", "office", async ({ env, request, staff, xoaHan }) => {
    if (!can(staff, "order.purge")) return CHI_QUAN_TRI();
    const doc = docLenhXoaHan(await readJson(request));
    if (!doc.ok) return error(400, doc.ma, doc.cau);
    if (!xoaHan) return CHUA_KIEM();
    const { ids, lyDo, pin, xacNhanChungTu } = doc.lenh;
    const chanPin = await xoaHan.kiemPin(pin);
    if (chanPin) return chanPin;
    const dons = await xetDon(env.DB, xoaHan, ids);
    if (!xacNhanChungTu && dons.some((d) => d.coTien)) return error(409, "chua_xac_nhan_chung_tu", CAU_XOA_HAN.chung_tu);
    const theoId = new Map(dons.map((d) => [d.id, d]));
    const maThieu = await maDonTheoId(env.DB, ids.filter((id) => !theoId.has(id)));
    const boQua: { id: string; maDon: string; lyDo: string }[] = ids.filter((id) => !theoId.has(id)).map((id) => ({ id, maDon: maThieu.get(id) ?? "", lyDo: CAU_XOA_HAN.khong_o_da_xoa }));
    const daXoa: { id: string; maDon: string }[] = [];
    for (const n of gomNhomDinh(dons.map((d) => d.id), new Map(dons.map((d) => [d.id, d.dinh])))) {
      const nhom = n.map((id) => theoId.get(id)!);
      const ngoai = [...new Set(nhom.flatMap((d) => d.dinh))].filter((id) => !n.includes(id));
      const loi = ngoai.length > 0 ? cauDinhTien([...(await maDonTheoId(env.DB, ngoai)).values()]) : await xoaMotNhom(env.DB, xoaHan, nhom, { by: staff.id, lyDo, xacNhanChungTu });
      for (const d of nhom) if (loi === null) daXoa.push({ id: d.id, maDon: d.maDon }); else boQua.push({ id: d.id, maDon: d.maDon, lyDo: loi });
    }
    if (daXoa.length > 0) await xoaHan.donTep();
    return json({ daXoa, boQua } satisfies KetQuaXoaHanResponse);
  }),
];
