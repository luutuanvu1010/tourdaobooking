// Luật THUẦN của gộp hồ sơ cá nhân (ADR-0068 Đ1 bước 1–4, Đ2). Không I/O: route đọc hai hồ sơ + phần của module khác (qua ctx.gopHoSo) rồi gọi hàm này; bộ dựng
// lô (gop-lo.ts) biến kế hoạch thành câu lệnh. Dùng cho CẢ xem trước lẫn gộp thật (route gộp TÍNH LẠI, không tin xem trước). Không bao giờ chứa số giấy tờ.
// "Còn mở" = valid_to_date IS NULL hoặc > hôm nay (giờ VN) — dòng đóng đúng hôm nay coi là "vừa kết thúc" (kế hoạch R7).
// Hệ quả (phán quyết F16): các đường đọc cũ dùng `>= hôm nay`, nên dòng của A đóng đúng hôm nay vẫn hiện là hiệu lực trong ngày ở đó — chấp nhận được vì A bị ẩn sau khi gộp.

import { CHU_SO_MOI } from "../../shared/so-luong-a-chu.ts";
import { vaiMoChoHoSoKhongTaiKhoan } from "../../shared/roles.ts";
import { veKhoiPhucTruoc } from "../../shared/thung-rac.ts";
import { laLienKetToChuc } from "../../shared/to-chuc.ts";

export type NhomVai = "INTERNAL" | "EXTERNAL" | "OTHER";
export interface LienHeGop { id: string; kind: string; value: string; valueNormalized: string; label: string | null; isPrimary: boolean; validFrom: string; validTo: string | null }
export interface CongViecGop { id: string; code: string; name: string; group: NhomVai; locationId: string | null; locationName: string | null; validFrom: string; validTo: string | null }
export interface QuanHeGop { id: string; typeCode: string; typeName: string; fromId: string; fromName: string; toId: string; toName: string; validFrom: string; validTo: string | null }
/**
 * `current` (HỢP ĐỒNG với nơi dựng đầu vào từ CSDL): dòng hiện hành ⇔ CHƯA huỷ VÀ không có dòng gia hạn nào CHƯA huỷ trỏ tới nó (`previous_id`) — đúng biểu
 * thức HIEN_HANH của repository.ts (cột `is_current` của docsForMerge). `voided` = voided_at khác NULL.
 */
export interface GiayToGop { id: string; typeCode: string; typeName: string; className: string | null; previousId: string | null; voided: boolean; current: boolean }
export interface HoSoGop {
  id: string;
  kind: "PERSON" | "ORGANIZATION";
  displayName: string;
  active: boolean;
  mergedIntoId: string | null;
  laCongTyChu: boolean;
  coTaiKhoan: boolean;
  /** Đã có hồ sơ khác gộp VÀO hồ sơ này (ADR-0068 Đ3 — không chuỗi). */
  coHoSoTroVao: boolean;
  /** ADR-0117 điều 4: đang mở vai thuộc loại đối tác được hưởng hoa hồng. */
  nhanDoiTac: boolean;
  /** ADR-0117 điều 4: hồ sơ «nội bộ» (rules.ts hoSoNoiBo — vai INTERNAL, vai cũ STAFF/SALES, hoặc tài khoản có quyền nội bộ). */
  noiBo: boolean;
  lienHe: LienHeGop[];
  congViec: CongViecGop[];
  quanHe: QuanHeGop[];
  giayTo: GiayToGop[];
}
/**
 * ADR-0257 Đ5.6: dấu «chờ hậu kiểm» của một hồ sơ khi gộp. `KHONG` = không dấu (kể cả sau «Đạt» — dấu đã gỡ); `CHO` = còn dấu, phiếu CHƯA có kết luận cuối; `DA_KET_LUAN` = còn
 * dấu, phiếu đã có kết luận cuối («Ngưng tài khoản» — dấu không gỡ, cổng tiền vẫn chặn). parties tự đọc dấu (bảng của mình); kết luận cuối do dang-ky cho qua `ctx.hauKiemDaKetLuan`.
 */
export type TrangThaiHauKiemGop = "KHONG" | "CHO" | "DA_KET_LUAN";
/**
 * Phần của module khác, gốc lắp ráp đếm (ctx.gopHoSo) — parties không đọc dsp_ / vc_ / orders. `hauKiem` (BẮT BUỘC, ADR-0257 Đ5.6): trạng thái dấu chờ hậu kiểm của hồ sơ phụ (`a`)
 * và hồ sơ chính (`b`). `donTienDoi` (BẮT BUỘC): số đơn của hồ sơ phụ mà lô sẽ đổi bên đặt (đã xác nhận, chưa giao) VÀ là trả sau hoặc «Trả lúc check-in» — đúng tập trigger
 * `orders_cho_hau_kiem_upd` xét (`ctx.gopHoSo.donNguoiDat`).
 */
export interface NgoaiGop {
  phuTrachDon: number; laiChuyen: number; toLaiChuyen: number; chuXeChuyen: number; soXe: number; donLechTien: string[]; donConNoTraSau?: string[];
  hauKiem: { a: TrangThaiHauKiemGop; b: TrangThaiHauKiemGop }; donTienDoi: number;
  /** ADR-0283 Đ1 (lát L6): mã đơn theo luật sổ mới sẽ chuyển sang hồ sơ chính trong khi hồ sơ chính KHÔNG là «đối tác trả phí». Vắng hoặc rỗng ⇒ không chặn. */
  donSoMoiThieuDoiTac?: string[];
}
export type MaChanGop =
  | "merge_same" | "merge_not_person" | "merge_inactive" | "merge_owner_company" | "merge_both_accounts" | "merge_source_has_account" | "merge_source_account_role"
  | "merge_role_group_conflict" | "merge_source_busy" | "merge_source_is_target" | "merge_source_future_row" | "merge_order_invalid" | "merge_source_owns_vehicle"
  | "merge_partner_label_internal" | "merge_erasure" | "merge_credit_debt" | "merge_credit_no_limit" | "merge_credit_overdue" | "merge_org_link" | "merge_party_trashed"
  | "merge_cho_hau_kiem" | "merge_cho_hau_kiem_giu_lai" | "merge_so_moi_can_doi_tac";
export interface LyDoChan { code: MaChanGop; message: string }
export interface KeHoachGop {
  chan: LyDoChan[];
  lienHe: { dong: LienHeGop[]; mo: { tu: LienHeGop; chinh: boolean }[]; bo: LienHeGop[] };
  congViec: { dong: CongViecGop[]; mo: CongViecGop[]; bo: { cv: CongViecGop; lyDo: "DA_CO" | "VUA_KET_THUC" }[] };
  quanHe: { dong: QuanHeGop[]; mo: { tu: QuanHeGop; fromId: string; toId: string }[]; chiDong: { qh: QuanHeGop; lyDo: "HAI_DAU_LA_MOT" | "DA_CO" | "VUA_KET_THUC" }[] };
  /** `huy` theo thứ tự PHẢI chạy (mới → cũ trong mỗi chuỗi gia hạn — trigger *_superseded). */
  giayTo: { huy: GiayToGop[]; chep: GiayToGop[]; giu: GiayToGop[] };
  /** Hồ sơ ở đầu kia của quan hệ bị chuyển / đóng — route xét cấp bậc từng hồ sơ (kế hoạch R4). */
  benThu3: string[];
}

const CAU: Record<Exclude<MaChanGop, "merge_source_busy" | "merge_order_invalid" | "merge_credit_debt" | "merge_so_moi_can_doi_tac">, string> = {
  merge_same: "Hồ sơ phụ và hồ sơ chính phải là hai hồ sơ khác nhau.",
  merge_not_person: "Chỉ gộp được hai hồ sơ cá nhân (chưa gộp được hồ sơ tổ chức).",
  merge_inactive: "Một trong hai hồ sơ đã ngưng dùng hoặc đã gộp vào hồ sơ khác.",
  merge_owner_company: "Không gộp được hồ sơ công ty chủ.",
  merge_both_accounts: "Cả hai hồ sơ đều có tài khoản — không gộp được.",
  merge_source_has_account: "Hồ sơ phụ có tài khoản: hãy chọn hồ sơ có tài khoản làm hồ sơ chính.",
  merge_source_account_role: "Hồ sơ phụ đang giữ vai trò quyết định quyền đăng nhập (nội bộ hoặc bên ngoài) — bỏ chọn vai trò đó ở màn Quản lý tài khoản (Sửa → Lưu) trước, rồi gộp lại.",
  merge_role_group_conflict: "Sau khi gộp, hồ sơ chính sẽ vừa giữ vai trò nội bộ vừa giữ vai trò bên ngoài — không được.",
  merge_partner_label_internal: "Gộp xong, hồ sơ chính vừa là nhân viên nội bộ vừa mang vai trò đối tác được hưởng hoa hồng — không được.",
  merge_source_is_target: "Đã có hồ sơ khác gộp vào hồ sơ phụ này — hãy chọn nó làm hồ sơ chính (không gộp nối tiếp).",
  merge_source_future_row: "Hồ sơ phụ có liên hệ, công việc hoặc quan hệ bắt đầu sau hôm nay — kết thúc hoặc sửa dòng đó trước khi gộp.",
  merge_source_owns_vehicle: "Hồ sơ phụ đang đứng tên xe — đổi chủ xe ở mục Xe trước khi gộp.",
  // ADR-0213 Đ2.6, Đ2.7 (Task 9 vòng sửa 1): lô gộp không phải đường ghi liên kết tổ chức — văn phòng chuyển hoặc gỡ ở màn tổ chức trước.
  merge_org_link: "Một trong hai hồ sơ đang là người quản lý hoặc thành viên của một tổ chức — hãy chuyển hoặc gỡ liên kết đó ở màn tổ chức trước, rồi gộp lại.",
  // ADR-0126 (lát H-5): chặn ở route (đọc phiếu xoá của CẢ HAI hồ sơ trước lô) và ở trigger party_merge_erasure; cùng câu.
  merge_erasure: "Hồ sơ đang có hoặc đã thực hiện yêu cầu xoá dữ liệu — không gộp được.",
  // ADR-0188 mục 4(a): cùng câu a / b của đường đổi bên đặt, đổi «bên đặt mới» thành «hồ sơ chính» (câu a viết lại cho đúng việc gộp). Route tính (cổng hạn mức của billing), không phải luật thuần.
  merge_credit_no_limit:
    "Hồ sơ phụ có đơn trả sau đã xác nhận nên chỉ gộp được vào hồ sơ chính có hạn mức trả sau còn hiệu lực. Nhờ Quản trị hoặc Quản trị hệ thống cấp hạn mức cho hồ sơ chính, hoặc chọn hồ sơ chính khác.",
  merge_credit_overdue: "Hồ sơ chính còn đơn trả sau quá hạn chưa thanh toán nên chưa nhận thêm đơn trả sau.",
  // ADR-0238 Phần 2 (Task 5 Bước 4; sổ việc hoãn Task 1 việc a): lô gộp chuyển quan hệ đang mở sang hồ sơ chính; đầu kia đã ở Thùng rác thì trigger 0198 huỷ cả lô — báo câu rõ thay vì
  // «thử lại». Route tính (đọc Thùng rác), không phải luật thuần. CHỜ CHỦ CHỌN — Task 7 khai bảng tham chiếu.
  merge_party_trashed: "Hồ sơ phụ còn quan hệ đang mở với một hồ sơ đã xoá. Nhờ Quản trị hệ thống «Khôi phục» hồ sơ đó trước rồi mới gộp.",
  // ADR-0257 Đ5.6 (phán quyết điều phối D3). CHỜ CHỦ CHỌN — bảng tham chiếu. Câu thứ hai KHÔNG khuyên «chọn hồ sơ kia làm hồ sơ giữ lại»: hồ sơ còn dấu luôn có tài khoản (máy mở),
  // mà hồ sơ có tài khoản không làm hồ sơ phụ được (merge_source_has_account) — khuyên vậy là chỉ vào một ngõ cụt (sổ thi công Task 4).
  merge_cho_hau_kiem: "Hồ sơ này đang chờ Tour Đảo hậu kiểm tài khoản. Hậu kiểm trước («Đạt» hoặc «Ngưng tài khoản») rồi mới gộp.",
  merge_cho_hau_kiem_giu_lai:
    "Hồ sơ chính còn dấu chờ hậu kiểm (tài khoản đã ngưng) nên không nhận đơn trả sau hay «Trả lúc check-in» đã xác nhận của hồ sơ phụ. Hai hồ sơ này chưa gộp được.",
};
export const chanCo = (code: keyof typeof CAU): LyDoChan => ({ code, message: CAU[code] });
/**
 * ADR-0155 Đ1.4: hồ sơ phụ KHÔNG tài khoản mà mọi vai bên ngoài/nội bộ đang giữ đều thuộc năm vai mở cho hồ sơ không tài khoản → vai đó gỡ ở Danh bạ (không có màn
 * Quản lý tài khoản nào để bỏ chọn). Thứ tự gỡ theo C3: vai hưởng cuối còn đơn nháp / cấp riêng / mức riêng thì phải xử lý những việc đó trước.
 */
const CAU_PHU_VAI_DANH_BA =
  "Hồ sơ phụ đang giữ vai trò đối tác (công ty lữ hành, hướng dẫn viên tự do, lễ tân, tài xế taxi hoặc cộng tác viên) — kết thúc vai trò đó ở Danh bạ (mở hồ sơ, mục Công việc) rồi gộp lại. " +
  "Nếu đó là vai trò hưởng hoa hồng cuối của hồ sơ, hãy xử lý trước các đơn nháp, cấp riêng và mức riêng còn mở, vì Nền tảng không cho kết thúc vai trò khi còn những việc này.";
function chanVaiPhu(a: HoSoGop, vaiMoA: CongViecGop[]): LyDoChan {
  const chiNamVai = !a.coTaiKhoan && vaiMoA.filter((r) => r.group !== "OTHER").every((r) => vaiMoChoHoSoKhongTaiKhoan(r.code));
  return chiNamVai ? { code: "merge_source_account_role", message: CAU_PHU_VAI_DANH_BA } : chanCo("merge_source_account_role");
}
const conMo = (validTo: string | null, homNay: string): boolean => validTo === null || validTo > homNay;
const cungNoi = (x: string | null, y: string | null): boolean => (x ?? "") === (y ?? "");

/** Thứ tự huỷ một nhóm giấy tờ cùng loại: luôn lấy dòng KHÔNG còn dòng gia hạn nào trong nhóm (mới nhất của chuỗi) trước. */
function thuTuHuy(ds: GiayToGop[]): GiayToGop[] {
  const con = [...ds].sort((x, y) => x.id.localeCompare(y.id));
  const ra: GiayToGop[] = [];
  while (con.length > 0) {
    const i = con.findIndex((r) => !con.some((x) => x.previousId === r.id));
    ra.push(con.splice(i === -1 ? 0 : i, 1)[0]!);
  }
  return ra;
}

export function keHoachGop(a: HoSoGop, b: HoSoGop, ngoai: NgoaiGop, homNay: string): KeHoachGop {
  const chan: LyDoChan[] = [];
  const ke: KeHoachGop = {
    chan,
    lienHe: { dong: [], mo: [], bo: [] },
    congViec: { dong: [], mo: [], bo: [] },
    quanHe: { dong: [], mo: [], chiDong: [] },
    giayTo: { huy: [], chep: [], giu: [] },
    benThu3: [],
  };
  if (a.id === b.id) {
    chan.push(chanCo("merge_same"));
    return ke;
  }

  // ---- Đ2: điều kiện ------------------------------------------------------------------------------------------------
  if (a.kind !== "PERSON" || b.kind !== "PERSON") chan.push(chanCo("merge_not_person"));
  if (!a.active || a.mergedIntoId !== null || !b.active || b.mergedIntoId !== null) chan.push(chanCo("merge_inactive"));
  if (a.laCongTyChu || b.laCongTyChu) chan.push(chanCo("merge_owner_company"));
  if (a.coTaiKhoan && b.coTaiKhoan) chan.push(chanCo("merge_both_accounts"));
  else if (a.coTaiKhoan) chan.push(chanCo("merge_source_has_account"));
  const vaiMoA = a.congViec.filter((r) => r.validFrom <= homNay && conMo(r.validTo, homNay));
  if (vaiMoA.some((r) => r.group !== "OTHER")) chan.push(chanVaiPhu(a, vaiMoA));
  const nhomSau = new Set([...b.congViec.filter((r) => conMo(r.validTo, homNay)).map((r) => r.group), ...vaiMoA.map((r) => r.group)]);
  if (nhomSau.has("INTERNAL") && nhomSau.has("EXTERNAL")) chan.push(chanCo("merge_role_group_conflict"));
  // ADR-0117 điều 4: nhân viên nội bộ không mang loại đối tác được hưởng — chặn ở kế hoạch (lý do riêng), không để trigger huỷ lô thành merge_stale.
  if ((a.nhanDoiTac && b.noiBo) || (a.noiBo && b.nhanDoiTac)) chan.push(chanCo("merge_partner_label_internal"));
  const ban = [
    ngoai.phuTrachDon > 0 ? `phụ trách ${ngoai.phuTrachDon} đơn chưa xong` : null,
    ngoai.laiChuyen > 0 ? `lái ${ngoai.laiChuyen} chuyến chưa chốt` : null,
    ngoai.toLaiChuyen > 0 ? `đi kèm ${ngoai.toLaiChuyen} chuyến chưa chốt` : null,
    ngoai.chuXeChuyen > 0 ? `là nhà xe của ${ngoai.chuXeChuyen} chuyến chưa chốt` : null,
  ].filter((x): x is string => x !== null);
  if (ban.length > 0) chan.push({ code: "merge_source_busy", message: `Hồ sơ phụ đang có việc chưa xong: ${ban.join(", ")}. Đổi người trước khi gộp.` });
  if (a.coHoSoTroVao) chan.push(chanCo("merge_source_is_target"));
  // [Dừng Q5] — khuyến nghị: chặn dòng bắt đầu sau hôm nay (câu đóng dòng đòi ngày đóng ≥ ngày bắt đầu).
  // Phán quyết rà Task 3: cả LIÊN HỆ bắt đầu sau hôm nay (câu đóng liên hệ "hôm nay" sẽ phạm CHECK valid_to_date >= valid_from_date).
  if (a.lienHe.some((c) => c.validFrom > homNay) || a.congViec.some((r) => r.validFrom > homNay) || a.quanHe.some((x) => x.validFrom > homNay)) {
    chan.push(chanCo("merge_source_future_row"));
  }
  if (ngoai.donLechTien.length > 0) {
    chan.push({ code: "merge_order_invalid", message: `Có đơn của hồ sơ phụ đang lệch số tiền: ${ngoai.donLechTien.join(", ")} — sửa đơn trước khi gộp.${veKhoiPhucTruoc(ngoai.donLechTien)}` }); // mã đơn đã xoá tới đây đã thành «Đơn đã xoá» (gốc lắp ráp / orders — A4)
  }
  // ADR-0168 Đ2 mục 6: hồ sơ đang đứng tên đơn Trả sau còn nợ thì không gộp (nợ và hạn mức gắn với hồ sơ này; dời đơn sang hồ sơ khác làm mất dấu).
  if ((ngoai.donConNoTraSau ?? []).length > 0) {
    chan.push({ code: "merge_credit_debt", message: `Có đơn trả sau của hồ sơ phụ còn nợ: ${ngoai.donConNoTraSau!.join(", ")} — chờ thanh toán xong rồi gộp.${veKhoiPhucTruoc(ngoai.donConNoTraSau!)}` });
  }
  // ADR-0283 Đ1: đơn theo luật sổ mới chỉ đứng tên đối tác — gộp không được là đường vòng của lệnh đổi đối tác.
  if ((ngoai.donSoMoiThieuDoiTac ?? []).length > 0) chan.push({ code: "merge_so_moi_can_doi_tac", message: `${CHU_SO_MOI.gopCanDoiTac(ngoai.donSoMoiThieuDoiTac!.join(", "))}${veKhoiPhucTruoc(ngoai.donSoMoiThieuDoiTac!)}` });
  // [Dừng Q2] — khuyến nghị: chặn khi hồ sơ phụ đứng tên xe.
  if (ngoai.soXe > 0) chan.push(chanCo("merge_source_owns_vehicle"));
  // ADR-0213 Đ2.7: liên kết tổ chức đang mở (kể cả dòng bắt đầu sau hôm nay) ở hồ sơ phụ HOẶC hồ sơ chính ⇒ chặn. Hai loại này cũng bị loại khỏi bước 3 bên dưới.
  if ([a, b].some((h) => h.quanHe.some((x) => laLienKetToChuc(x.typeCode) && conMo(x.validTo, homNay)))) chan.push(chanCo("merge_org_link"));
  // ADR-0257 Đ5.6: còn dấu chờ hậu kiểm mà phiếu chưa có kết luận cuối (hồ sơ phụ HOẶC chính) ⇒ hậu kiểm trước. Sau «Ngưng tài khoản» dấu còn mà gộp được — trừ khi hồ sơ GIỮ LẠI
  // còn dấu và lô sẽ dời sang nó đơn đã xác nhận trả sau / «Trả lúc check-in» (lưới cơ sở dữ liệu sẽ huỷ lô; chặn trước với câu rõ). Hồ sơ phụ mang dấu đã kết luận: đơn của nó
  // dời sang hồ sơ chính không dấu ⇒ không chặn vì dấu.
  if (ngoai.hauKiem.a === "CHO" || ngoai.hauKiem.b === "CHO") chan.push(chanCo("merge_cho_hau_kiem"));
  else if (ngoai.hauKiem.b === "DA_KET_LUAN" && ngoai.donTienDoi > 0) chan.push(chanCo("merge_cho_hau_kiem_giu_lai"));

  // ---- Đ1 bước 1: liên hệ ---------------------------------------------------------------------------------------------
  const lhMoA = a.lienHe.filter((c) => conMo(c.validTo, homNay));
  const lhMoB = b.lienHe.filter((c) => conMo(c.validTo, homNay));
  ke.lienHe.dong = lhMoA;
  const daCoChinh = new Set(lhMoB.filter((c) => c.isPrimary).map((c) => c.kind));
  const trung = (x: LienHeGop, y: LienHeGop) => x.kind === y.kind && x.valueNormalized === y.valueNormalized;
  for (const c of [...lhMoA].sort((x, y) => Number(y.isPrimary) - Number(x.isPrimary))) {
    if (lhMoB.some((x) => trung(x, c)) || ke.lienHe.mo.some((m) => trung(m.tu, c))) {
      ke.lienHe.bo.push(c);
      continue;
    }
    const chinh = c.isPrimary && !daCoChinh.has(c.kind);
    if (chinh) daCoChinh.add(c.kind);
    ke.lienHe.mo.push({ tu: c, chinh });
  }

  // ---- Đ1 bước 2: công việc (chỉ nhóm OTHER được chuyển; nhóm tài khoản đã bị chặn ở trên) ------------------------------------------
  ke.congViec.dong = vaiMoA;
  for (const r of vaiMoA.filter((x) => x.group === "OTHER")) {
    const cung = b.congViec.filter((x) => x.code === r.code && cungNoi(x.locationId, r.locationId));
    if (cung.some((x) => conMo(x.validTo, homNay) || x.validFrom > homNay)) ke.congViec.bo.push({ cv: r, lyDo: "DA_CO" });
    else if (cung.some((x) => x.validTo === homNay)) ke.congViec.bo.push({ cv: r, lyDo: "VUA_KET_THUC" });
    else ke.congViec.mo.push(r);
  }

  // ---- Đ1 bước 3: quan hệ ----------------------------------------------------------------------------------------------
  const qhMoA = a.quanHe.filter((x) => x.validFrom <= homNay && conMo(x.validTo, homNay) && !laLienKetToChuc(x.typeCode));
  ke.quanHe.dong = qhMoA;
  for (const x of qhMoA) {
    const khac = x.fromId === a.id ? x.toId : x.fromId;
    if (khac === b.id) {
      ke.quanHe.chiDong.push({ qh: x, lyDo: "HAI_DAU_LA_MOT" });
      continue;
    }
    if (!ke.benThu3.includes(khac)) ke.benThu3.push(khac);
    const fromId = x.fromId === a.id ? b.id : x.fromId;
    const toId = x.toId === a.id ? b.id : x.toId;
    const cung = b.quanHe.filter((y) => y.fromId === fromId && y.toId === toId && y.typeCode === x.typeCode);
    if (cung.some((y) => conMo(y.validTo, homNay) || y.validFrom > homNay)) ke.quanHe.chiDong.push({ qh: x, lyDo: "DA_CO" });
    else if (cung.some((y) => y.validTo === homNay)) ke.quanHe.chiDong.push({ qh: x, lyDo: "VUA_KET_THUC" });
    else ke.quanHe.mo.push({ tu: x, fromId, toId });
  }

  // ---- Đ1 bước 4 + Đ4: giấy tờ ----------------------------------------------------------------------------------------
  const theoLoai = new Map<string, GiayToGop[]>();
  for (const d of a.giayTo.filter((x) => !x.voided)) theoLoai.set(d.typeCode, [...(theoLoai.get(d.typeCode) ?? []), d]);
  for (const [loai, ds] of theoLoai) {
    if (b.giayTo.some((d) => d.typeCode === loai && d.current)) {
      ke.giayTo.giu.push(...ds);
      continue;
    }
    ke.giayTo.huy.push(...thuTuHuy(ds));
    ke.giayTo.chep.push(...ds.filter((d) => d.current));
  }
  return ke;
}
