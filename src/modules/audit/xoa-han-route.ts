// ROUTE «XOÁ HẲN» TỪNG LOẠI (ADR-0291): xem trước và xoá hẳn bản ghi đang ở «Dữ liệu đã xoá», mọi loại trừ đơn (đơn: orders/xoa-han-route.ts, ADR-0288). Ô quyền `data.purge`. Cửa MỘT CHIỀU.
// audit không import module nào: phần của từng module và việc kiểm PIN tới qua `ctx.xoaHanLoai` do gốc lắp ráp ghép. Đặt ở audit vì vé và sổ xoá là một phần của nhật ký.
// Mỗi bản ghi một lô, tất cả hoặc không: cấp vé → gác số dòng, gác «còn dùng» → tệp vào hàng chờ → bỏ con trỏ → xoá dòng riêng → sổ xoá → ghi rỗng → gác đã ghi rỗng → nhật ký → rút vé.
import type { KetQuaXoaHanLoaiResponse, XemTruocXoaHanLoaiResponse } from "../../shared/contracts";
import { error, json, readJson } from "../../shared/http";
import { can } from "../../shared/permissions";
import { route, type XoaHanLoaiCtx } from "../../shared/router";
import { CAU_XOA_HAN_LOAI, NHOM_NHAT_KY_XOA_HAN, TEN_LOAI_XOA_HAN, cauConDung, docLenhXoaHanLoai, docMaXoaHan, gopConDung, type LoaiXoaHan } from "../../shared/xoa-han-loai";
import { DAU_CHUA_GHI_RONG, DAU_CON_DUNG, type PhanMotLoai } from "../../shared/xoa-han-loai-sql";
import { DAU_KHONG_O_DA_XOA, DAU_SO_DONG_DOI, tongDong, type SoDong } from "../../shared/xoa-han-sql";
import { insertStatement } from "./repository";
import { cauCapVe, cauGhiSo, cauRutVe, cauTepVaoHangCho } from "./xoa-han-repo";

const CHI_QUAN_TRI = () => error(403, "forbidden", CAU_XOA_HAN_LOAI.khong_co_quyen);
const CHUA_KIEM = () => error(503, "unavailable", CAU_XOA_HAN_LOAI.chua_kiem);

interface MucXet { ma: string; coTien: boolean; vuong: string | null; matTenNhatKy: boolean }
async function coTienRieng(db: D1Database, phan: readonly PhanMotLoai[], ma: string): Promise<boolean> {
  const cau = phan.find((p) => p.tien)?.tien;
  return cau ? ((await db.prepare(cau).bind(ma).first<{ n: number }>())?.n ?? 0) > 0 : false;
}
/** null = không còn ở «Dữ liệu đã xoá». */
async function xetMuc(db: D1Database, xh: XoaHanLoaiCtx, loai: LoaiXoaHan, ma: string, cuaMinh: string | null): Promise<MucXet | null> {
  const phan = xh.phan(loai);
  const chu = phan.find((p) => p.doc);
  if (!chu?.doc) throw new Error("xoa_han_loai_thieu_module_chu");
  if (!(await db.prepare(chu.doc).bind(ma).first())) return null;
  const chan = await Promise.all(phan.flatMap((p) => [p.chan, xh.moNguoi ? undefined : p.chanDong].flatMap((s) => (s ? [db.prepare(s).bind(ma).first<Record<string, number>>()] : []))));
  if (chan.some((c) => c === null)) throw new Error("xoa_han_loai_dem_rong");
  const tien = await coTienRieng(db, phan, ma);
  // «Chính mình» chỉ có nghĩa với hồ sơ; người bấm luôn có tài khoản nên khi phần này đóng câu «đã có tài khoản» chặn trước.
  const tuMinh = loai === "ho_so" && cuaMinh === ma ? [{ chinh_minh: 1 }] : [];
  const nguoi = await Promise.all(phan.flatMap((p) => (p.chanDong ? [db.prepare(p.chanDong).bind(ma).first<Record<string, number>>()] : [])));
  return { ma, coTien: tien, vuong: cauConDung(loai, gopConDung([...(chan as Record<string, number>[]), ...tuMinh])), matTenNhatKy: nguoi.some((n) => Object.values(n ?? {}).some((x) => x > 0)) };
}

async function xoaMotMuc(db: D1Database, xh: XoaHanLoaiCtx, loai: LoaiXoaHan, x: MucXet, v: { by: string; cuaMinh: string | null; lyDo: string; xacNhanChungTu: boolean }): Promise<string | null> {
  const at = new Date().toISOString(), phan = xh.phan(loai), ma = x.ma;
  try {
    // Xét lại trước: mục còn vướng (đang chờ mục khác cùng lượt) thì dừng sớm, không tốn câu đếm.
    const lai = await xetMuc(db, xh, loai, ma, v.cuaMinh);
    if (!lai) return CAU_XOA_HAN_LOAI.khong_o_da_xoa;
    if (lai.vuong) return lai.vuong;
    const dem = await Promise.all(phan.map(async (p): Promise<SoDong | null> => {
      if (!p.dem) return null;
      const r = await db.prepare(p.dem).bind(ma).first<Record<string, number>>();
      if (!r) throw new Error("xoa_han_loai_dem_rong");
      return r;
    }));
    // Tiền chen vào sau lúc xét mà trước lúc đếm thì câu gác số dòng không thấy ⇒ hỏi lại tiền SAU khi đếm; đổi thì dừng để người bấm xem lại (khuôn ADR-0288).
    if ((await coTienRieng(db, phan, ma)) !== x.coTien) return CAU_XOA_HAN_LOAI.vua_doi;
    const tep = (await Promise.all(phan.flatMap((p) => (p.tep ?? []).map(async (t) => ({ kho: t.kho, khoa: (await db.prepare(t.sql).bind(ma).all<{ khoa: string }>()).results.map((r) => r.khoa) }))))).filter((t) => t.khoa.length > 0);
    const soDong: SoDong = Object.fromEntries(dem.flatMap((d) => Object.entries(d ?? {})).filter(([, n]) => n > 0));
    await db.batch([
      cauCapVe(db, loai, ma, at, v.by),
      ...phan.flatMap((p, i) => (p.gac && dem[i] ? [db.prepare(p.gac).bind(ma, tongDong(dem[i]))] : [])),
      ...phan.flatMap((p) => [p.gacChan, xh.moNguoi ? undefined : p.gacChanDong].flatMap((s) => (s ? [db.prepare(s).bind(ma)] : []))),
      ...tep.map((t) => cauTepVaoHangCho(db, t.kho, t.khoa, at, v.by)),
      ...phan.flatMap((p) => (p.boTro ?? []).map((s) => db.prepare(s))),
      ...phan.flatMap((p) => (p.xoa ?? []).map((s) => db.prepare(s))),
      cauGhiSo(db, { kind: loai, code: ma, at, by: v.by, lyDo: v.lyDo, coTien: x.coTien, xacNhanChungTu: v.xacNhanChungTu, soDong }),
      ...phan.flatMap((p) => (p.rong ?? []).map((s) => (s.includes("?2") ? db.prepare(s).bind(at, v.by) : s.includes("?1") ? db.prepare(s).bind(at) : db.prepare(s)))),
      ...phan.flatMap((p) => (p.gacXong ? [db.prepare(p.gacXong).bind(ma, at)] : [])),
      insertStatement(db, { staffId: v.by, action: "data_purged", at, targetType: NHOM_NHAT_KY_XOA_HAN[loai], targetId: ma, detail: `${TEN_LOAI_XOA_HAN[loai]} ${ma} · ${v.lyDo}` }),
      cauRutVe(db),
    ]);
    return null;
  } catch (e) {
    const loi = e instanceof Error ? e.message : String(e);
    if (loi.includes(DAU_KHONG_O_DA_XOA)) return CAU_XOA_HAN_LOAI.khong_o_da_xoa;
    if ([DAU_SO_DONG_DOI, DAU_CON_DUNG, DAU_CHUA_GHI_RONG].some((d) => loi.includes(d)) || /FOREIGN KEY/i.test(loi)) return CAU_XOA_HAN_LOAI.vua_doi;
    console.error(JSON.stringify({ level: "error", event: "xoa_han_loai_loi", loai, ma, loi })); // lô đã lui trọn; không ghi nội dung bản ghi
    return CAU_XOA_HAN_LOAI.chua_kiem;
  }
}

export const xoaHanLoaiRoutes = () => [
  route("POST", "/api/xoa-han/xem-truoc", "office", async ({ env, request, staff, xoaHanLoai }) => {
    if (!can(staff, "data.purge")) return CHI_QUAN_TRI();
    const m = docMaXoaHan(await readJson(request));
    if (!m) return error(400, "invalid_input", CAU_XOA_HAN_LOAI.chon);
    if (!xoaHanLoai) return CHUA_KIEM();
    const ds = await Promise.all(m.ma.map((ma) => xetMuc(env.DB, xoaHanLoai, m.loai, ma, staff.partyId)));
    return json({ muc: ds.filter((d): d is MucXet => d !== null) } satisfies XemTruocXoaHanLoaiResponse);
  }),
  // 403 → 400 → 503 thiếu tiêm → PIN (401 / 429) → 409 thiếu xác nhận chứng từ → từng bản ghi một lô.
  route("POST", "/api/xoa-han", "office", async ({ env, request, staff, xoaHanLoai }) => {
    if (!can(staff, "data.purge")) return CHI_QUAN_TRI();
    const doc = docLenhXoaHanLoai(await readJson(request));
    if (!doc.ok) return error(400, doc.ma, doc.cau);
    if (!xoaHanLoai) return CHUA_KIEM();
    const { loai, ma, lyDo, pin, xacNhanChungTu } = doc.lenh;
    const chanPin = await xoaHanLoai.kiemPin(pin);
    if (chanPin) return chanPin;
    const xet = await Promise.all(ma.map(async (m) => [m, await xetMuc(env.DB, xoaHanLoai, loai, m, staff.partyId)] as const));
    if (!xacNhanChungTu && xet.some(([, x]) => x?.coTien)) return error(409, "chua_xac_nhan_chung_tu", CAU_XOA_HAN_LOAI.chung_tu);
    const daXoa: string[] = [];
    const loiCuoi = new Map<string, string>(xet.filter(([, x]) => !x).map(([m]) => [m, CAU_XOA_HAN_LOAI.khong_o_da_xoa]));
    // Mục cùng loại trỏ lẫn nhau (giấy tờ gia hạn, hồ sơ có quan hệ): mục sau xoá xong thì mục trước hết vướng ⇒ chạy lại tới khi không xoá thêm được.
    let con = xet.flatMap(([, x]) => (x ? [x] : []));
    for (let them = true; them && con.length > 0; ) {
      them = false;
      const sau: MucXet[] = [];
      for (const x of con) {
        const loi = await xoaMotMuc(env.DB, xoaHanLoai, loai, x, { by: staff.id, cuaMinh: staff.partyId, lyDo, xacNhanChungTu });
        if (loi === null) { daXoa.push(x.ma); loiCuoi.delete(x.ma); them = true; } else { loiCuoi.set(x.ma, loi); sau.push(x); }
      }
      con = sau;
    }
    if (daXoa.length > 0) await xoaHanLoai.donTep();
    return json({ daXoa, boQua: ma.filter((m) => loiCuoi.has(m)).map((m) => ({ ma: m, lyDo: loiCuoi.get(m)! })) } satisfies KetQuaXoaHanLoaiResponse);
  }),
];
