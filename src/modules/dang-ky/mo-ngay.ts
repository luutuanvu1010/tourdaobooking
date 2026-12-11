// MỞ TÀI KHOẢN NGAY SAU KHI GỬI PHIẾU (ADR-0257 Đ1, Đ2, Đ3, Đ6.1; kế hoạch 2026-12-10 Task 3). Tệp RIÊNG DUY NHẤT dựng tác nhân mở tài khoản ngay; hàm `moNgaySauKhiGui` chỉ được gọi
// từ route gửi phiếu (phieu-route.ts), một lần, SAU khi lô gửi thành công (bài src/tac-nhan-tu-dong.test.ts canh mức hàm — ngoại lệ có tên của ADR-0186 Đ1).
// Thứ tự: hỏi ô của tác nhân TRƯỚC khi đọc gì → đọc ĐỦ các điều kiện Đ1.2 (cộng điều kiện «không chữ người giới thiệu» của mục «Bổ sung sau duyệt») theo một thứ tự cố định
// (không dừng sớm ở ca trùng) → thiếu một điều kiện hoặc một lần đọc lỗi ⇒ không mở →
// MỘT lô: [kết luận mục vai «đạt» + xác minh đạt (hồ sơ mới) của tác nhân] → [lô duyệt của gốc lắp ráp: câu chốt DUYET, hồ sơ, tài khoản tắt KÈM email đăng nhập, cấp mặc định, đồng ý,
// tệp, phiếu ĐÃ DUYỆT, ẩn danh bản khai, nhật ký staff_created] → [đặt dấu chờ hậu kiểm] → [lô kích hoạt: câu chốt KICH_HOAT, đặt PIN đã băm + bật, ẩn danh danh tính].
// Người làm cả lô là tác nhân: cột chữ ghi mã, nhật ký `agent_code`, `audit_log.staff_id` rỗng (ADR-0186 Đ4) — không tài khoản giả. Không thư «đã duyệt», không xin mã mới.
// Lô hỏng (câu chốt, chỉ mục duy nhất của số / email đăng nhập khi hai lời gọi song song, đổi dữ liệu giữa chừng…) ⇒ phiếu đứng ở CHỜ XÁC MINH như mọi phiếu; log CHỈ mã lỗi, không dữ liệu
// khai. PIN: băm như mọi PIN, không vào bảng dk_*, không nhật ký, không log.
import type { LoDuyetDangKyRa, LoDuyetDangKyVao, NguoiLamPhieu } from "../../shared/dang-ky-duyet.ts";
import { phanCuaVai } from "../../shared/dang-ky-vai.ts";
import { can, tacNhan } from "../../shared/permissions.ts";
import { normalizePhone } from "../../shared/phone.ts";
import { CHINH_SACH_QUYEN_XOA_TAT, ROLES, groupOf, isRoleCode, roleAssignmentProblem } from "../../shared/roles.ts";
import { vnToday } from "../../shared/vn-date.ts";
import { canCuocThuocHoSoKhac, cauDatDauChoHauKiem, coHoSoMangLienHe, tenLoaiVai, xoaKhoTepChoDaGo } from "../parties";
import { datPinKichHoatStatements, dinhDanhDangNhapDaDung, hashPin, tenVaiTaiKhoan, validateFreshPin } from "../staff";
import { cauKetLuanMuc, cauKichHoat, cauXacMinhDat, lienHeTuBanKhai } from "./lo-chung.ts";
import { banKhaiDeDuyet, chinhSachHienHanh, coPhanToChucMoiPhienBan, danhTinhMoNgay, phieuXet } from "./repository.ts";
import { quaHanPhienMoNgay } from "./rules.ts";
import { kiemVaiKhiDuyet } from "./vai.ts";
import { loiLoDuyet } from "./xac-minh.ts";

/** Tác nhân mở tài khoản ngay (ADR-0257 Đ1.1): đúng một ô `registration.auto_open`, không ô tiền. */
const MAY = tacNhan("TU_MO_TAI_KHOAN");
const NGUOI_LAM: NguoiLamPhieu = { loai: "TAC_NHAN", ma: MAY.tacNhan };
/**
 * Mã tác nhân mở tài khoản ngay, cho câu SQL của HẬU KIỂM (ADR-0257 Đ4; hau-kiem-route.ts) truyền làm THAM SỐ — nhận ra phiếu do máy mở (quyết định DUYỆT của tác nhân). Chỉ là chữ mã,
 * không phải tác nhân (không `can()` được gì); chuỗi mã vẫn chỉ nằm ở bốn chỗ của bài tác nhân.
 */
export const MA_MAY_MO_TAI_KHOAN: string = MAY.tacNhan;
const NGAY_MS = 86_400_000;

export interface KetQuaMoNgay {
  /** Số đăng nhập (đã chuẩn hoá) và email đăng nhập của tài khoản vừa mở — route CHE trước khi trả. */
  soDangNhap: string;
  emailDangNhap: string;
}

/**
 * Lệnh mở ngay. `null` = không mở (mọi lý do như nhau với người gọi: route trả thân phiếu thường). Không bao giờ ném: lỗi đọc hay lỗi lô đều thành `null` + một dòng log chỉ mã.
 * `loDuyetDangKy` là lời tiêm sẵn của gốc lắp ráp (`ctx.loDuyetDangKy`) — hàm không thêm lời tiêm mới.
 */
export async function moNgaySauKhiGui(
  env: Env,
  loDuyetDangKy: (v: LoDuyetDangKyVao) => Promise<LoDuyetDangKyRa>,
  v: { registrationId: string; identityId: string; pin: string; startMs: number },
): Promise<KetQuaMoNgay | null> {
  if (!can(MAY, "registration.auto_open")) return null; // ADR-0186 Đ3: cổng trong chính hàm lệnh, trước mọi lần đọc
  const db = env.DB;
  const nowMs = Date.now();
  const at = new Date(nowMs).toISOString();
  let docLoi = false;
  const doc = async <T>(f: () => Promise<T>): Promise<T | null> => {
    try {
      return await f();
    } catch {
      docLoi = true;
      return null;
    }
  };
  // ---- Đọc ĐỦ, theo thứ tự cố định (Đ1.2) — không rẽ sớm khi một điều kiện đã hỏng ----
  const cs = await doc(() => chinhSachHienHanh(db, at)); // (a) công tắc
  const p = await doc(() => phieuXet(db, v.registrationId)); // (b), (c) phiếu
  const coToChuc = await doc(() => coPhanToChucMoiPhienBan(db, v.registrationId)); // (b) phần tổ chức ở mọi phiên bản
  const bk = await doc(() => banKhaiDeDuyet(db, v.registrationId, 1)); // bản khai lần gửi đầu
  const dt = await doc(() => danhTinhMoNgay(db, v.identityId, v.registrationId)); // email đã chứng minh
  const so = normalizePhone(bk?.phone_value ?? "") ?? "";
  const email = dt?.subject ?? "";
  const daDung = await doc(() => dinhDanhDangNhapDaDung(db, so, email)); // (e)
  const trungLienHe = await doc(() => coHoSoMangLienHe(db, so, email)); // (f)
  const canCuocKhac = await doc(() => (bk?.document_type_code === "CCCD" && bk.number_key ? canCuocThuocHoSoKhac(db, bk.number_key, null) : Promise.resolve(false)));
  const vai = p?.role_code ?? "";
  const kv = await doc(() => kiemVaiKhiDuyet(db, vai));
  const [tenLd, tenTk] = [await doc(() => tenLoaiVai(db)), await doc(() => tenVaiTaiKhoan(db))];

  // ---- Quyết ----
  const laLoaiDoiTac = kv?.kq === "HOP_LE" && kv.laLoaiDoiTac;
  // Vai: hợp lệ lúc này, không phải vai «chỉ tổ chức», tài khoản sinh ra chỉ giữ quyền Đối tác (Tài xế đối tác — quyền khác — về đường văn phòng; phán quyết Task 3), và qua đúng luật gán
  // vai của một người duyệt không giữ Quản trị (như Nhân sự).
  const vaiDuoc = kv?.kq === "HOP_LE" && vai !== "" && phanCuaVai(vai, laLoaiDoiTac) !== "CHI_TO_CHUC"
    && (laLoaiDoiTac || (isRoleCode(vai) && groupOf([vai]) === "EXTERNAL" && ROLES[vai].defaults.length === 1 && ROLES[vai].defaults[0] === "PARTNER"
      && roleAssignmentProblem({ actorIsSuper: false, actorLaQuanTri: false, currentRoles: [], currentPermissions: [], currentAdjustments: { adds: [], removes: [] },
        next: { roles: [vai], adds: [], removes: [], reason: null }, chinhSach: CHINH_SACH_QUYEN_XOA_TAT }) === null));
  const dieuKien = [
    cs?.auto_open === 1, // (a)
    p !== null && p.kind === "PERSON" && p.status === "CHO_XAC_MINH" && p.current_version === 1, // (c) lần gửi đầu, vừa gửi
    p !== null && p.verified_by === null && p.match_kind === null && p.referrer_party_id === null, // (c) chưa qua tay văn phòng
    p !== null && p.invite_id === null && p.org_role_code === null && p.org_match_kind === null && coToChuc === false, // (b) không phần tổ chức, không mã mời
    validateFreshPin(v.pin) === null && !quaHanPhienMoNgay(v.startMs, nowMs), // (d)
    bk !== null && so !== "", // có số điện thoại hợp lệ làm số đăng nhập
    // ADR-0257 «Bổ sung sau duyệt (2026-12-10)»: ô «Người giới thiệu» khác rỗng ⇒ đường văn phòng (chữ chỉ để người xác minh nối hồ sơ; lô của máy ẩn danh bản khai nên chữ sẽ mất).
    bk !== null && (bk.referrer_text === null || bk.referrer_text.trim() === ""),
    dt !== null && dt.is_open === 1 && email !== "" && dt.contact_email === email, // email đã chứng minh = email liên lạc của danh tính
    daDung === false, // (e)
    trungLienHe === false, // (f)
    canCuocKhac === false, // căn cước không thuộc hồ sơ khác (lưới trigger sẽ làm hỏng lô)
    vaiDuoc,
    cs !== null && tenLd !== null && tenTk !== null,
  ];
  if (docLoi) console.warn(JSON.stringify({ level: "warn", event: "dk_mo_ngay_doc_loi" }));
  if (docLoi || dieuKien.some((x) => !x) || !cs || !p || !bk || !dt || !tenLd || !tenTk) return null;

  // ---- Lô mở (Đ2) ----
  try {
    const lo = await loDuyetDangKy({
      registrationId: v.registrationId, version: 1, nguoiDuyet: NGUOI_LAM, at, today: vnToday(new Date(at)), co: 0, roleCode: vai, laLoaiDoiTac,
      roleLabel: laLoaiDoiTac ? (tenLd.get(vai) ?? vai) : (tenTk[vai as keyof typeof tenTk] ?? vai),
      hoSo: { kieu: "MOI" }, ten: { family: bk.family_name, middle: bk.middle_name, given: bk.given_name }, gender: bk.gender, birthDate: bk.birth_date, loginPhone: so,
      lienHe: lienHeTuBanKhai(bk, so, dt.contact_email),
      giayTo: bk.document_type_code
        ? { typeCode: bk.document_type_code, number: bk.document_number, numberKey: bk.number_key, classCode: bk.license_class_code, issuedDate: bk.issued_date, issuedPlace: bk.issued_place, expiryDate: bk.expiry_date }
        : null,
      // Đ2.3: tác nhân chỉ kết luận mục vai (không có đích) ⇒ KHÔNG dòng pty_verification — hồ sơ mang «Chưa xác minh» (ADR-0210).
      policyId: bk.policy_id, consentedAt: bk.consented_at, verifiedBy: MAY.tacNhan, verifiedAt: at, mucDat: [], referrerPartyId: null,
      deadlineAt: new Date(nowMs + cs.activation_days * NGAY_MS).toISOString(),
      loginEmail: email,
    });
    const pinHash = await hashPin(v.pin);
    await db.batch([
      ...cauKetLuanMuc(db, { registrationId: v.registrationId, item: "ROLE", dat: true, lyDo: null, nguoi: NGUOI_LAM, at, phienBan: 1 }),
      ...cauXacMinhDat(db, {
        registrationId: v.registrationId, nguoi: NGUOI_LAM, at, phienBan: 1, mucBatBuoc: ["ROLE"], referrerPartyId: null, matchKind: "NEW", matchPartyId: null, orgMatchKind: null, orgMatchPartyId: null,
      }),
      ...lo.statements,
      cauDatDauChoHauKiem(db, { partyId: lo.partyId, at, by: MAY.tacNhan }), // Đ5.1
      ...cauKichHoat(db, {
        registrationId: v.registrationId, version: 1, identityId: v.identityId, cauDatPin: [...datPinKichHoatStatements(db, lo.staffId, pinHash, nowMs)], nowMs, at,
        graceDays: cs.activation_grace_days, nguoi: NGUOI_LAM,
      }),
    ]);
  } catch (e) {
    // Chỉ mã lỗi đã dịch (không chữ lỗi thô, không dữ liệu khai). Lỗi lạ: chỉ tên lỗi.
    console.warn(JSON.stringify({ level: "warn", event: "dk_mo_ngay_lo_hong", ma: loiLoDuyet(e)?.code ?? (e instanceof Error ? e.name : "unknown") }));
    return null;
  }
  // Tệp chờ đã nhận quyết gỡ trong lô (không có dòng giấy tờ để nối) ⇒ xoá kho SAU lô (Hiến chương 5.16), như lệnh duyệt của người. Tài khoản đã mở: lỗi kho không đổi kết quả
  // (tệp còn dấu «chờ xoá», lệnh chạy lại xoá kho của parties dọn sau).
  try {
    await xoaKhoTepChoDaGo(env, v.registrationId);
  } catch (e) {
    console.warn(JSON.stringify({ level: "warn", event: "dk_mo_ngay_xoa_kho_loi", loi: e instanceof Error ? e.name : "unknown" }));
  }
  return { soDangNhap: so, emailDangNhap: email };
}
