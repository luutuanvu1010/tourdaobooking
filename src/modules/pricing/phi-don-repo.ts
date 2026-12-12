// SQL của BẢNG PHÍ ĐƯA ĐÓN (ADR-0147 Đ2, ADR-0203 ĐB1; kế hoạch Phí đưa đón Đợt B, Task 7): các bảng prc_transfer_fee_*. Module nghiêm: câu TĨNH qua `defineSql`, tham số ?N.
// KHÔNG nhắc bảng của module khác (vùng thuộc `locations` đến qua `ctx.vungDon`, không đọc bảng của vùng). Import kèm đuôi .ts, không import index.ts (bài kiểm nạp tệp này thẳng bằng Node).
// BẤT BIẾN GÁC CỔNG: CSDL KHÔNG có trigger chặn chèn thêm điều kiện vào dòng mức đã có (chèn thêm sẽ đổi nghĩa mức mà không đổi `condition_sig`). Vì vậy câu chèn điều kiện
// chỉ được dùng trong `cauThemMucPhiDon` — dòng mức và mọi điều kiện của nó đi CÙNG MỘT lô — và không có hàm nào khác xuất câu đó (bài `phi-don-route.test.ts` khoá điều này).
import { defineSql } from "../../shared/sql-registry.ts";
import { cauDemVuongMau, gacTuDem } from "../../shared/thung-rac-ho-so.ts";
import { capCuaHoSoNgay, chuKyDieuKien, tinhPhiDonThuan, type ChangDauVao, type KetQuaPhiDonDon, type CapCuaHoSo, type DieuKienPhiDon, type KhoaPhiDon, type KieuPhiDon, type MucPhiDon } from "./phi-don-rules.ts";
import { groupsOf, openRolesOf, partyTiersOf, roleTiersOn, vaiMoKemSeCo } from "./repository.ts";
import { hieuLuc } from "./rules.ts";

export interface DongMucPhiDon { muc: MucPhiDon; ghiChu: string | null; updatedAt: string }
interface HangMuc { id: string; kind: KieuPhiDon; amount: number; valid_from_date: string; valid_to_date: string | null; note: string | null; updated_at: string; key_code: string | null; value: string | null }
export interface DongQuyTac { id: string; kind: KieuPhiDon; valid_from_date: string; valid_to_date: string | null; updated_at: string }

// Dòng mức + điều kiện bằng MỘT câu LEFT JOIN: mọi dòng chưa hết hạn từ ngày ?1 (kể cả dòng chưa tới ngày — màn quản lý cần thấy).
const MUC_TU = defineSql("pricing", "transfer_fee_rules_from",
  `SELECT r.id, r.kind, r.amount, r.valid_from_date, r.valid_to_date, r.note, r.updated_at, c.key_code, c.value
   FROM prc_transfer_fee_rule r LEFT JOIN prc_transfer_fee_condition c ON c.rule_id = r.id
   WHERE r.valid_to_date IS NULL OR r.valid_to_date >= ?1
   ORDER BY r.valid_from_date, r.id, c.key_code`);
const MUC_TIM = defineSql("pricing", "transfer_fee_rule_find", `SELECT id, kind, valid_from_date, valid_to_date, updated_at FROM prc_transfer_fee_rule WHERE id = ?1`);
const MUC_THEM = defineSql("pricing", "transfer_fee_rule_insert",
  `INSERT INTO prc_transfer_fee_rule (id, kind, amount, valid_from_date, valid_to_date, condition_sig, note, created_at, created_by, updated_at, updated_by)
   SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?8, ?9
   WHERE ?10 IS NULL OR EXISTS (SELECT 1 FROM prc_transfer_fee_rule WHERE id = ?10 AND valid_to_date = ?11 AND updated_at = ?12)`);
// Câu chèn điều kiện DUY NHẤT (xem đầu tệp): chỉ `cauThemMucPhiDon` được dùng hằng này.
const CAU_THEM_DIEU_KIEN = defineSql("pricing", "transfer_fee_condition_insert",
  `INSERT INTO prc_transfer_fee_condition (rule_id, key_code, value, created_at, created_by, updated_at, updated_by) SELECT ?1, ?2, ?3, ?4, ?5, ?4, ?5 WHERE EXISTS (SELECT 1 FROM prc_transfer_fee_rule WHERE id = ?1)`);
// Đóng dòng: khoá lạc quan theo `updated_at` đã đọc; chỉ rút ngắn (trigger `close_only` là lưới CSDL).
const MUC_DONG = defineSql("pricing", "transfer_fee_rule_close",
  `UPDATE prc_transfer_fee_rule SET valid_to_date = ?2, updated_at = ?3, updated_by = ?4 WHERE id = ?1 AND updated_at = ?5 AND (valid_to_date IS NULL OR valid_to_date > ?2)`);
// ADR-0254 Đ2.2: MỘT câu đọc cho luật tra «riêng rồi chung» — dòng mới nhất CỦA điểm đến ?1 (?1 NULL ⇒ không có dòng riêng), dòng mới nhất CHUNG (mã NULL hoặc rỗng),
// và mốc mới nhất CẢ BẢNG (UNIQUE cả bảng ⇒ dòng mới đi sau mốc này). Giữ đúng hành vi trước bản này: KHÔNG lọc theo lúc hiệu lực (dòng mới nhất là hiện hành).
const AP_THEO_DIEM_DEN = defineSql("pricing", "transfer_fee_start_by_destination",
  `SELECT (SELECT max(valid_from_at) FROM prc_transfer_fee_start) AS moi_nhat_bang,
     r.start_date AS r_ngay, r.use_common AS r_chung, r.valid_from_at AS r_luc, c.start_date AS c_ngay, c.valid_from_at AS c_luc
   FROM (SELECT 1) x
   LEFT JOIN (SELECT start_date, use_common, valid_from_at FROM prc_transfer_fee_start WHERE ?1 IS NOT NULL AND destination_code = ?1 ORDER BY valid_from_at DESC LIMIT 1) r ON 1
   LEFT JOIN (SELECT start_date, valid_from_at FROM prc_transfer_fee_start WHERE COALESCE(destination_code, '') = '' ORDER BY valid_from_at DESC LIMIT 1) c ON 1`);
// Khoá lạc quan NẰM TRONG câu chèn (khuôn `entry_limit_insert`): `IS ?6` vì phạm vi ban đầu RỖNG (mốc đã đọc là NULL). ADR-0254 Đ2.7: mốc so là dòng mới nhất CỦA ĐÚNG PHẠM VI
// (?7 NULL ⇒ các dòng chung; có mã ⇒ các dòng của điểm đến đó) — hai phạm vi khác nhau không chặn nhau; UNIQUE `valid_from_at` cả bảng vẫn là lưới cuối (409).
const AP_THEM = defineSql("pricing", "transfer_fee_start_insert",
  `INSERT INTO prc_transfer_fee_start (id, start_date, valid_from_at, created_at, created_by, updated_at, updated_by, destination_code, use_common)
   SELECT ?1, ?2, ?3, ?4, ?5, ?4, ?5, ?7, ?8
   WHERE (SELECT max(valid_from_at) FROM prc_transfer_fee_start WHERE (?7 IS NULL AND COALESCE(destination_code, '') = '') OR destination_code = ?7) IS ?6`);

const KHOA_HOP_LE = new Set<string>(["ZONE", "DIRECTION", "SERVICE_GROUP", "EXCLUSIVE", "TIER", "SERVICE"]);

/** Gom các hàng JOIN thành dòng mức. Dòng KHÔNG có điều kiện ZONE (không thể sinh qua route) bị bỏ: khớp rộng là nguy hiểm, thiếu mức an toàn hơn (không bao giờ là 0 đồng). */
export async function docMucPhiDonTu(db: D1Database, ngay: string): Promise<DongMucPhiDon[]> {
  const hang = (await db.prepare(MUC_TU).bind(ngay).all<HangMuc>()).results;
  const ra = new Map<string, DongMucPhiDon>();
  for (const h of hang) {
    let d = ra.get(h.id);
    if (!d) {
      d = { muc: { id: h.id, kind: h.kind, amount: h.amount, validFrom: h.valid_from_date, validTo: h.valid_to_date, dieuKien: {} }, ghiChu: h.note, updatedAt: h.updated_at };
      ra.set(h.id, d);
    }
    if (h.key_code !== null && h.value !== null && KHOA_HOP_LE.has(h.key_code)) d.muc.dieuKien[h.key_code as KhoaPhiDon] = h.value;
  }
  return [...ra.values()].filter((d) => d.muc.dieuKien.ZONE !== undefined);
}
export const quyTacTheoId = async (db: D1Database, id: string): Promise<DongQuyTac | null> => (await db.prepare(MUC_TIM).bind(id).first<DongQuyTac>()) ?? null;
/** Ngày bắt đầu áp của một phạm vi (ADR-0254 Đ2). */
export interface BatDauApPhamVi {
  /** Ngày đang áp cho phạm vi (riêng rồi chung); null = tắt hoặc chưa có dòng nào. */
  ngay: string | null;
  /** Đang theo dòng RIÊNG của điểm đến (dòng riêng mới nhất không mang «dùng giá trị chung»). Phạm vi chung luôn false. */
  rieng: boolean;
  /** Mốc dòng mới nhất CỦA PHẠM VI (khoá chống ghi đè, Đ2.7); null = phạm vi chưa có dòng. */
  tuLuc: string | null;
  /** Ngày của dòng chung mới nhất (dòng «dùng giá trị chung» chép ngày này lúc ghi). */
  ngayChung: string | null;
  /** Mốc mới nhất CẢ BẢNG (dòng mới phải đi sau — UNIQUE cả bảng). */
  moiNhatBang: string | null;
}
/**
 * HÀM TRA DUY NHẤT của ngày bắt đầu thu phí đưa đón (ADR-0254 Đ2.2): `diemDen` = mã điểm đến (của ĐƠN, hoặc điểm đến màn cài đặt đang chọn) ⇒ dòng riêng mới nhất rồi dòng chung
 * mới nhất; `null` ⇒ đúng dòng chung. Dòng riêng mang `use_common = 1` ⇒ theo chung (kể cả khi chung đổi sau đó). Không lọc theo lúc hiệu lực (như trước bản này). Chỉ đọc; mã điểm
 * đến KHÔNG được kiểm ở đây (pricing không đọc locations — route kiểm bằng danh sách gốc lắp ráp tiêm; đơn mang mã đã có thật).
 */
export async function batDauApTheoPhamVi(db: D1Database, diemDen: string | null): Promise<BatDauApPhamVi> {
  const r = await db.prepare(AP_THEO_DIEM_DEN).bind(diemDen).first<{ moi_nhat_bang: string | null; r_ngay: string | null; r_chung: number | null; r_luc: string | null; c_ngay: string | null; c_luc: string | null }>();
  const coRieng = r?.r_luc != null;
  const rieng = coRieng && r!.r_chung !== 1;
  const ngayChung = r?.c_luc != null ? r.c_ngay : null;
  return { ngay: rieng ? r!.r_ngay : ngayChung, rieng, tuLuc: diemDen === null ? (r?.c_luc ?? null) : (r?.r_luc ?? null), ngayChung, moiNhatBang: r?.moi_nhat_bang ?? null };
}
/**
 * «Ngày bắt đầu áp» phí đưa đón đang áp cho điểm đến `diemDen` (giờ Việt Nam, YYYY-MM-DD); null = tắt. Từ ADR-0214 đây là CÔNG TẮC duy nhất `orders` đọc của pricing cho phí trên
 * đơn; ADR-0254 Đ2.2: điểm đến là tham số BẮT BUỘC (đơn truyền điểm đến của chính nó). Chỉ đọc.
 */
export const ngayBatDauApPhiDon = async (db: D1Database, diemDen: string | null): Promise<string | null> => (await batDauApTheoPhamVi(db, diemDen)).ngay;

export interface ThemMucPhiDon { id: string; kind: KieuPhiDon; amount: number; validFrom: string; validTo: string | null; note: string | null; dieuKien: DieuKienPhiDon; at: string; by: string;
  /** Chỉ khi đổi mức (`thayCho`): dòng mới chỉ được chèn nếu dòng cũ SAU câu đóng đang ở `denNgay` với `updated_at` = `updatedAt` (mốc câu đóng vừa ghi, hoặc mốc đã đọc khi dòng đã đóng sẵn). Sai ⇒ không chèn gì (route trả 409 stale). */
  chiKhiDongCu?: { id: string; denNgay: string; updatedAt: string } }
/** Lô tạo mức: [chèn dòng mức, chèn từng điều kiện]. Đây là NƠI DUY NHẤT chèn điều kiện; nơi gọi nối nhật ký rồi chạy MỘT `db.batch`. */
export function cauThemMucPhiDon(db: D1Database, v: ThemMucPhiDon): D1PreparedStatement[] {
  const dieuKien = Object.entries(v.dieuKien).filter((e): e is [string, string] => typeof e[1] === "string").sort((a, b) => (a[0] < b[0] ? -1 : 1));
  return [
    db.prepare(MUC_THEM).bind(v.id, v.kind, v.amount, v.validFrom, v.validTo, chuKyDieuKien(v.dieuKien), v.note, v.at, v.by, v.chiKhiDongCu?.id ?? null, v.chiKhiDongCu?.denNgay ?? null, v.chiKhiDongCu?.updatedAt ?? null),
    ...dieuKien.map(([khoa, giaTri]) => db.prepare(CAU_THEM_DIEU_KIEN).bind(v.id, khoa, giaTri, v.at, v.by)),
  ];
}
export const cauDongMucPhiDon = (db: D1Database, v: { id: string; denNgay: string; at: string; by: string; truocLuc: string }): D1PreparedStatement =>
  db.prepare(MUC_DONG).bind(v.id, v.denNgay, v.at, v.by, v.truocLuc);
/** `diemDen` null = dòng chung; `dungChung` = dòng «quay về giá trị chung» của điểm đến (CHECK cấm với dòng chung). `tuLucDaDoc` = mốc dòng mới nhất CỦA PHẠM VI đã đọc. */
export const cauDatBatDauAp = (db: D1Database, v: { id: string; ngay: string | null; tuLuc: string; tuLucDaDoc: string | null; at: string; by: string; diemDen: string | null; dungChung: boolean }): D1PreparedStatement =>
  db.prepare(AP_THEM).bind(v.id, v.ngay, v.tuLuc, v.at, v.by, v.tuLucDaDoc, v.diemDen, v.dungChung ? 1 : 0);

/** Cấp của hồ sơ bên đặt tại ngày `ngay` (cùng nguồn với `docBangPhiDonChoDon`, không đọc bảng mức cũ) — dùng cho phí đưa đón tính từ giá gốc (ADR-0218 Đ1.4). `bookerPartyId` null ⇒ KHONG_CAP. */
export async function capCuaBenDatNgay(db: D1Database, v: { bookerPartyId: string | null; ngay: string; /** ADR-0250 B3-R13: loại lô lưu sắp mở */ vaiSeCo?: string | null }): Promise<CapCuaHoSo> {
  if (v.bookerPartyId === null) return { loai: "KHONG_CAP" };
  const [vai, gan, ganRieng] = await Promise.all([vaiMoKemSeCo(db, v.bookerPartyId, v.vaiSeCo), roleTiersOn(db, v.ngay), partyTiersOf(db, v.bookerPartyId)]);
  return capCuaHoSoNgay({
    partyId: v.bookerPartyId, vai: vai.map((r) => r.role_type_code), ngay: v.ngay,
    gan: gan.map((r) => ({ roleTypeCode: r.role_type_code, tierCode: r.tier_code, validFrom: r.valid_from_date, validTo: r.valid_to_date })),
    ganRieng: ganRieng.map((r) => ({ partyId: r.party_id, tierCode: r.tier_code, validFrom: r.valid_from_date, validTo: r.valid_to_date })),
  });
}

export interface BangPhiDonChoDon { batDauAp: string | null; muc: MucPhiDon[]; cap: CapCuaHoSo }
/**
 * Hàm công bố cho Đợt C (gốc lắp ráp / `orders` gọi qua `pricing/index.ts`): ngày bắt đầu áp hiện hành, các mức hiệu lực ngày `ngay` kèm điều kiện, và cấp của hồ sơ bên đặt tại ngày đó
 * (cùng nguồn vai + cấp với `docBangChoChup`, cùng MỘT `capCuaHoSoNgay`). KHÔNG tự kiểm quyền. `bookerPartyId` null ⇒ KHONG_CAP.
 * Cố ý đọc vai đang mở HÔM NAY (`openRolesOf`): ngày tính phí luôn là hôm nay (ràng buộc của kế hoạch Đợt C), nên không cần vai theo ngày khác.
 */
export async function docBangPhiDonChoDon(db: D1Database, v: { bookerPartyId: string | null; ngay: string }): Promise<BangPhiDonChoDon> {
  const [ap, dong, vai, gan, ganRieng] = await Promise.all([
    ngayBatDauApPhiDon(db, null), docMucPhiDonTu(db, v.ngay), // bảng cũ (chỉ bài đối chiếu còn gọi): ngày CHUNG
    v.bookerPartyId ? openRolesOf(db, v.bookerPartyId) : Promise.resolve([]), roleTiersOn(db, v.ngay), v.bookerPartyId ? partyTiersOf(db, v.bookerPartyId) : Promise.resolve([]),
  ]);
  const cap = capCuaHoSoNgay({
    partyId: v.bookerPartyId, vai: vai.map((r) => r.role_type_code), ngay: v.ngay,
    gan: gan.map((r) => ({ roleTypeCode: r.role_type_code, tierCode: r.tier_code, validFrom: r.valid_from_date, validTo: r.valid_to_date })),
    ganRieng: ganRieng.map((r) => ({ partyId: r.party_id, tierCode: r.tier_code, validFrom: r.valid_from_date, validTo: r.valid_to_date })),
  });
  return { batDauAp: ap, muc: dong.map((d) => d.muc).filter((m) => hieuLuc(m, v.ngay)), cap };
}

/** Phí đưa đón của MỘT đơn: đọc bảng + cấp bên đặt + nhóm dịch vụ, rồi gọi hàm thuần `tinhPhiDonThuan` (cùng hàm với «Thử tra»). Không ghi gì. */
export async function tinhPhiDonChoDon(db: D1Database, v: { bookerPartyId: string | null; ngay: string; chang: readonly ChangDauVao[] }): Promise<KetQuaPhiDonDon> {
  const bang = await docBangPhiDonChoDon(db, { bookerPartyId: v.bookerPartyId, ngay: v.ngay });
  if (bang.batDauAp === null || v.ngay < bang.batDauAp || v.chang.length === 0) return tinhPhiDonThuan({ bang, nhom: new Map(), ngay: v.ngay, chang: v.chang });
  const ma = [...new Set(v.chang.map((c) => c.catalogCode).filter((x): x is string => x !== null))];
  const nhom = ma.length === 0 ? new Map<string, string | null>() : await groupsOf(db, ma);
  return tinhPhiDonThuan({ bang, nhom, ngay: v.ngay, chang: v.chang });
}

// ---- Điều kiện chặn XOÁ DỊCH VỤ (ADR-0238 Phần 3, Task 2) — ?1 = mã dịch vụ, ?2 = hôm nay (ngày Việt Nam). Câu đếm và câu gác từ CÙNG hằng. CHỈ gốc lắp ráp gọi.
/** Dòng mức phí đưa đón có điều kiện «dịch vụ = ?1» chưa hết hạn (cùng vế «chưa hết hạn từ ngày ?1» của `MUC_TU` — màn quản lý). */
export const DEM_PHI_DON_THEO_DICH_VU = `(SELECT count(*) FROM prc_transfer_fee_rule r WHERE (r.valid_to_date IS NULL OR r.valid_to_date >= ?2)
     AND EXISTS (SELECT 1 FROM prc_transfer_fee_condition c WHERE c.rule_id = r.id AND c.key_code = 'SERVICE' AND c.value = ?1))`;
const VUONG_XOA_DICH_VU = defineSql("pricing", "transfer_fee_xoa_dich_vu_vuong", cauDemVuongMau([["dv_phi_don", DEM_PHI_DON_THEO_DICH_VU]]));
const GAC_XOA_DICH_VU = defineSql("pricing", "transfer_fee_xoa_dich_vu_gac", gacTuDem("dv_phi_don", DEM_PHI_DON_THEO_DICH_VU));
export async function demPhiDonTheoDichVu(db: D1Database, ma: string, homNay: string): Promise<{ dv_phi_don: number }> {
  return { dv_phi_don: (await db.prepare(VUONG_XOA_DICH_VU).bind(ma, homNay).first<{ dv_phi_don: number }>())?.dv_phi_don ?? 0 };
}
export const cauGacPhiDonTheoDichVu = (db: D1Database, ma: string, homNay: string): D1PreparedStatement => db.prepare(GAC_XOA_DICH_VU).bind(ma, homNay);

// ---- Điều kiện chặn XOÁ CẤP ĐỘ ĐẠI LÝ (ADR-0238 Phần 3, Task 3) — CÙNG vế với `DEM_PHI_DON_THEO_DICH_VU` (mức chưa hết hạn), điều kiện khoá TIER. ?1 = mã cấp, ?2 = hôm nay.
export const DEM_PHI_DON_THEO_CAP = `(SELECT count(*) FROM prc_transfer_fee_rule r WHERE (r.valid_to_date IS NULL OR r.valid_to_date >= ?2)
     AND EXISTS (SELECT 1 FROM prc_transfer_fee_condition c WHERE c.rule_id = r.id AND c.key_code = 'TIER' AND c.value = ?1))`;
const VUONG_XOA_CAP = defineSql("pricing", "transfer_fee_xoa_cap_vuong", cauDemVuongMau([["ct_dieu_kien_phi", DEM_PHI_DON_THEO_CAP]]));
const GAC_XOA_CAP = defineSql("pricing", "transfer_fee_xoa_cap_gac", gacTuDem("ct_dieu_kien_phi", DEM_PHI_DON_THEO_CAP));
export async function demPhiDonTheoCap(db: D1Database, ma: string, homNay: string): Promise<{ ct_dieu_kien_phi: number }> {
  return { ct_dieu_kien_phi: (await db.prepare(VUONG_XOA_CAP).bind(ma, homNay).first<{ ct_dieu_kien_phi: number }>())?.ct_dieu_kien_phi ?? 0 };
}
export const cauGacPhiDonTheoCap = (db: D1Database, ma: string, homNay: string): D1PreparedStatement => db.prepare(GAC_XOA_CAP).bind(ma, homNay);

// ---- Điều kiện chặn XOÁ NHÓM DỊCH VỤ (ADR-0267 bản một) — CÙNG vế với `DEM_PHI_DON_THEO_DICH_VU` (mức chưa hết hạn), điều kiện khoá SERVICE_GROUP. ?1 = mã nhóm, ?2 = hôm nay.
// Bảng điều kiện giữ mã nhóm dạng chữ, không khoá ngoại và không trigger: câu đếm này cùng cổng 410 của `POST /api/pricing/phi-don` là lớp chặn (chỉ có lớp máy chủ).
export const DEM_PHI_DON_THEO_NHOM = `(SELECT count(*) FROM prc_transfer_fee_rule r WHERE (r.valid_to_date IS NULL OR r.valid_to_date >= ?2)
     AND EXISTS (SELECT 1 FROM prc_transfer_fee_condition c WHERE c.rule_id = r.id AND c.key_code = 'SERVICE_GROUP' AND c.value = ?1))`;
const VUONG_XOA_NHOM = defineSql("pricing", "transfer_fee_xoa_nhom_vuong", cauDemVuongMau([["nhom_phi_don", DEM_PHI_DON_THEO_NHOM]]));
const GAC_XOA_NHOM = defineSql("pricing", "transfer_fee_xoa_nhom_gac", gacTuDem("nhom_phi_don", DEM_PHI_DON_THEO_NHOM));
export async function demPhiDonTheoNhom(db: D1Database, ma: string, homNay: string): Promise<{ nhom_phi_don: number }> {
  return { nhom_phi_don: (await db.prepare(VUONG_XOA_NHOM).bind(ma, homNay).first<{ nhom_phi_don: number }>())?.nhom_phi_don ?? 0 };
}
export const cauGacPhiDonTheoNhom = (db: D1Database, ma: string, homNay: string): D1PreparedStatement => db.prepare(GAC_XOA_NHOM).bind(ma, homNay);

// ---- Điều kiện chặn XOÁ KHU VỰC ĐỊA ĐIỂM (ADR-0267 bản một; người kiểm độc lập 12/12, V-2) — cùng vế «mức chưa hết hạn», điều kiện khoá ZONE. ?1 = mã khu vực, ?2 = hôm nay.
export const DEM_PHI_DON_THEO_KHU_VUC = `(SELECT count(*) FROM prc_transfer_fee_rule r WHERE (r.valid_to_date IS NULL OR r.valid_to_date >= ?2)
     AND EXISTS (SELECT 1 FROM prc_transfer_fee_condition c WHERE c.rule_id = r.id AND c.key_code = 'ZONE' AND c.value = ?1))`;
const VUONG_XOA_KHU_VUC = defineSql("pricing", "transfer_fee_xoa_khu_vuc_vuong", cauDemVuongMau([["kv_phi_don", DEM_PHI_DON_THEO_KHU_VUC]]));
const GAC_XOA_KHU_VUC = defineSql("pricing", "transfer_fee_xoa_khu_vuc_gac", gacTuDem("kv_phi_don", DEM_PHI_DON_THEO_KHU_VUC));
export async function demPhiDonTheoKhuVuc(db: D1Database, ma: string, homNay: string): Promise<{ kv_phi_don: number }> {
  return { kv_phi_don: (await db.prepare(VUONG_XOA_KHU_VUC).bind(ma, homNay).first<{ kv_phi_don: number }>())?.kv_phi_don ?? 0 };
}
export const cauGacPhiDonTheoKhuVuc = (db: D1Database, ma: string, homNay: string): D1PreparedStatement => db.prepare(GAC_XOA_KHU_VUC).bind(ma, homNay);
