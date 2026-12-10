// LÕI DÙNG CHUNG của các lệnh trên phiếu đăng ký (ADR-0257 Task 2; kế hoạch 2026-12-10 «Người lập kế hoạch quyết» 2): phần câu lệnh CHƯA CHẠY của «kết luận một mục», «xác minh đạt»
// và «kích hoạt», nhận NGƯỜI LÀM là tài khoản hoặc tác nhân (`NguoiLamPhieu`). Route của người (xac-minh-route.ts, kich-hoat-route.ts) và lệnh mở ngay của tác nhân gọi CÙNG hàm, nên hai
// đường không lệch nhau. Không đọc gì, không chạy gì; mọi điều kiện trạng thái nằm TRONG câu (câu chốt, trigger) như hôm nay. Lõi DUYỆT nằm ở gốc lắp ráp (`ctx.loDuyetDangKy`).
// Nhật ký và lịch sử không chứa SĐT, email, số giấy tờ, PIN.
import { maNguoiLam, nhatKyNguoiLam, type LoDuyetDangKyVao, type NguoiLamPhieu } from "../../shared/dang-ky-duyet.ts";
import { auditStatement } from "../audit";
import { validateContact } from "../parties";
import {
  cauAnDanhDanhTinh, cauCanhKichHoat, cauChotKichHoat, cauKichHoatPhieu, datStatement, ketLuanMucStatement, suKienLenhStatement, suKienNguoiDangKyStatement,
} from "./repository.ts";

/** «Kết luận một mục» (ADR-0207 Đ3): [câu kết luận (điều kiện CHỜ XÁC MINH + phiên bản trong câu), lịch sử, nhật ký (chỉ khi câu liền trước đổi dòng)]. */
export function cauKetLuanMuc(
  db: D1Database,
  v: { registrationId: string; item: string; dat: boolean; lyDo: string | null; nguoi: NguoiLamPhieu; at: string; phienBan: number },
): D1PreparedStatement[] {
  return [
    ketLuanMucStatement(db, { registrationId: v.registrationId, item: v.item, dat: v.dat, lyDo: v.lyDo, by: maNguoiLam(v.nguoi), at: v.at, phienBan: v.phienBan }),
    suKienLenhStatement(db, { registrationId: v.registrationId, nguoi: v.nguoi, command: "KET_LUAN", lyDo: v.lyDo, at: v.at }),
    auditStatement(db, { ...nhatKyNguoiLam(v.nguoi), action: "registration_item_concluded", at: v.at, targetType: "party", targetId: v.registrationId,
      detail: `phiếu ${v.registrationId} · mục ${v.item} · ${v.dat ? "đạt" : `không đạt · ${v.lyDo}`}` }, "changes() > 0"),
  ];
}

/**
 * «Xác minh đạt» (ADR-0207 Đ2): [câu đạt (CHỜ XÁC MINH → CHỜ DUYỆT; mọi mục trong `mucBatBuoc` phải có kết luận MỚI NHẤT là đạt, có kết luận Danh bạ — điều kiện trong câu), lịch sử,
 * nhật ký]. Kết luận Danh bạ `null` = dùng kết luận đã ghi. Câu đầu khớp 0 dòng ⇒ hai câu sau không ghi.
 */
export function cauXacMinhDat(
  db: D1Database,
  v: {
    registrationId: string; nguoi: NguoiLamPhieu; at: string; phienBan: number; mucBatBuoc: readonly string[]; referrerPartyId: string | null;
    matchKind: "NEW" | "EXISTING" | null; matchPartyId: string | null; orgMatchKind: "NEW" | "EXISTING" | null; orgMatchPartyId: string | null;
  },
): D1PreparedStatement[] {
  const hoSo = v.matchKind === null ? "theo kết luận đã ghi" : v.matchKind === "NEW" ? "hồ sơ mới" : "gắn hồ sơ có sẵn";
  const toChuc = v.orgMatchKind === null ? "" : v.orgMatchKind === "NEW" ? " · hồ sơ tổ chức mới" : " · gắn tổ chức có sẵn";
  return [
    datStatement(db, {
      registrationId: v.registrationId, by: maNguoiLam(v.nguoi), at: v.at, matchKind: v.matchKind, matchPartyId: v.matchPartyId, mucBatBuoc: v.mucBatBuoc, phienBan: v.phienBan,
      referrerPartyId: v.referrerPartyId, orgMatchKind: v.orgMatchKind, orgMatchPartyId: v.orgMatchPartyId,
    }),
    suKienLenhStatement(db, { registrationId: v.registrationId, nguoi: v.nguoi, command: "DAT", lyDo: null, at: v.at }),
    auditStatement(db, { ...nhatKyNguoiLam(v.nguoi), action: "registration_verified", at: v.at, targetType: "party", targetId: v.registrationId, detail: `phiếu ${v.registrationId} · xác minh đạt · ${hoSo}${toChuc}` }, "changes() > 0"),
  ];
}

/**
 * «Kích hoạt» (ADR-0207 Đ7): [câu chốt KICH_HOAT (trigger RAISE nếu chưa duyệt / đã kích hoạt / quá hạn) → câu đặt PIN đã băm + bật của staff (`WHERE active = 0`) → câu canh 0 dòng
 * (PHẢI liền sau câu của staff) → mốc kích hoạt → lịch sử → ẩn danh danh tính → nhật ký]. Người làm:
 *   - TAI_KHOAN = chính tài khoản mới (người đăng ký tự đặt PIN — đường hôm nay): lịch sử ghi danh tính người đăng ký, nhật ký do tài khoản mới đứng tên.
 *   - TAC_NHAN (ADR-0257 Đ2.4): mọi cột người làm ghi mã tác nhân, lịch sử dòng `AGENT`, nhật ký mang `agent_code`. Câu canh vẫn mang danh tính (dòng dấu đó không bao giờ nằm lại trong bảng).
 * `cauDatPin` = câu đặt PIN đã băm + bật của staff (`datPinKichHoatStatements`) do NGƯỜI GỌI dựng NGAY trong mảng truyền vào — lời gọi đó nằm thẳng trong lô ở chỗ gọi (rào đọc mã
 * src/modules/accounts/phien-cung-lo.test.ts ghim chỗ gọi). PIN thô không bao giờ tới đây.
 */
export function cauKichHoat(
  db: D1Database,
  v: { registrationId: string; version: number; identityId: string; cauDatPin: readonly D1PreparedStatement[]; nowMs: number; at: string; graceDays: number; nguoi: NguoiLamPhieu },
): D1PreparedStatement[] {
  const by = maNguoiLam(v.nguoi);
  return [
    cauChotKichHoat(db, { registrationId: v.registrationId, version: v.version, staffId: by, at: v.at }),
    ...v.cauDatPin,
    cauCanhKichHoat(db, { registrationId: v.registrationId, identityId: v.identityId, at: v.at }), // PHẢI liền sau câu của staff: `changes()` đọc câu đó
    cauKichHoatPhieu(db, { registrationId: v.registrationId, at: v.at, by }),
    v.nguoi.loai === "TAI_KHOAN"
      ? suKienNguoiDangKyStatement(db, { registrationId: v.registrationId, identityId: v.identityId, command: "KICH_HOAT", at: v.at })
      : suKienLenhStatement(db, { registrationId: v.registrationId, nguoi: v.nguoi, command: "KICH_HOAT", lyDo: null, at: v.at }),
    cauAnDanhDanhTinh(db, { registrationId: v.registrationId, at: v.at, by, mocAnHan: new Date(v.nowMs - v.graceDays * 86_400_000).toISOString() }),
    auditStatement(db, {
      ...nhatKyNguoiLam(v.nguoi), action: "registration_activated", at: v.at, targetType: "party", targetId: v.registrationId,
      detail: v.nguoi.loai === "TAI_KHOAN" ? `phiếu ${v.registrationId} · tự đặt mã PIN, kích hoạt tài khoản` : `phiếu ${v.registrationId} · mã PIN đặt trên phiếu, máy kích hoạt tài khoản`,
    }),
  ];
}

/**
 * Liên hệ của hồ sơ mới chép từ bản khai cho lô duyệt (ADR-0207 Đ5 câu 4): số điện thoại (dạng khai, lùi về số đăng nhập), email liên lạc của danh tính, địa chỉ — qua đúng luật kiểm liên hệ
 * của parties; giá trị không hợp lệ thì bỏ (như hôm nay). Người duyệt và tác nhân dùng CHUNG hàm này.
 */
export function lienHeTuBanKhai(bk: { phone_value: string | null; address_value: string | null }, loginPhone: string, email: string | null): LoDuyetDangKyVao["lienHe"] {
  const cho: { kind: "PHONE" | "EMAIL" | "ADDRESS"; value: string }[] = [
    { kind: "PHONE", value: bk.phone_value ?? loginPhone },
    ...(email ? [{ kind: "EMAIL" as const, value: email }] : []),
    ...(bk.address_value ? [{ kind: "ADDRESS" as const, value: bk.address_value }] : []),
  ];
  return cho.flatMap((c) => {
    const v = validateContact({ kind: c.kind, value: c.value });
    return v.ok ? [{ kind: c.kind, value: v.value.value, valueNormalized: v.value.valueNormalized }] : [];
  });
}
