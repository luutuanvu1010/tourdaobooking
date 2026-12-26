// Bộ dò "nhật ký không chứa dữ liệu hạng N3, N4" (Hiến chương 5.20; lát H-0 Gói 2) — gọi ở CUỐI các bài chạy cả ứng dụng trên SQLite thật.
// Nguồn hạng: docs/data-dictionary.json (khoá hangDuLieu). Chỉ xét cột của BẢNG (view chiếu lại cột bảng). Giá trị dưới 8 ký tự bỏ qua (dễ trùng ngẫu nhiên).
// N4 chỉ dò ở đây, không dò trên D1 production (scripts/audit-checks.mjs): phải so từng giá trị băm với mọi dòng nhật ký — quá nặng cho bước kiểm của
// `npm run trien-khai`. N3 còn có kiểm dữ liệu R-PTY-4 / R-PD-1.
import { readFileSync } from "node:fs";

const DICT = JSON.parse(readFileSync(new URL("../../docs/data-dictionary.json", import.meta.url), "utf8"));
const BANG = new Set(DICT.tables.map((t) => t.name));

/** Mọi cột BẢNG hạng N3/N4, dạng "bảng.cột", đã sắp xếp. */
export function cotN3N4() {
  const out = [];
  for (const [obj, cot] of Object.entries(DICT.hangDuLieu ?? {})) {
    if (!BANG.has(obj)) continue;
    for (const [c, h] of Object.entries(cot)) if (h === "N3" || h === "N4") out.push(`${obj}.${c}`);
  }
  return out.sort();
}

/** Cột N3/N4 → bài chạy cả ứng dụng sinh dữ liệu THẬT cho cột đó (qua route) rồi gọi doNhatKyHang với cột trong danh sách phải có dữ liệu. */
export const PHU_TRACH = {
  "fbk_attachment.content_hash": "src/modules/feedback/tep-route.test.ts", // ADR-0144: gửi tin kèm tệp (cả đường kho hỏng)
  "fbk_attachment.storage_key": "src/modules/feedback/tep-route.test.ts",
  "bil_receipt_proof.content_hash": "src/modules/billing/bien-lai-route.test.ts", // ADR-0196: ghi khoản thu kèm ảnh biên lai (cả đường xem, gỡ, kho hỏng)
  "bil_receipt_proof.storage_key": "src/modules/billing/bien-lai-route.test.ts",
  "abg_photo.content_hash": "src/modules/anh-ban-giao/route.test.ts", // ADR-0232: tải, xem, ẩn, xoá Ảnh bàn giao
  "abg_purge_file.storage_key": "src/modules/billing/xoa-han-ghep.test.ts", // ADR-0288: xoá hẳn đơn có ảnh bàn giao, ảnh biên lai
  "bil_purge_file.storage_key": "src/modules/billing/xoa-han-ghep.test.ts",
  "aud_purge_file.storage_key": "src/xoa-han-loai.test.ts", // ADR-0291
  "abg_photo.thumb_key": "src/modules/anh-ban-giao/route.test.ts",
  "abg_photo.view_key": "src/modules/anh-ban-giao/route.test.ts",
  "abg_photo.hidden_reason": "src/modules/anh-ban-giao/route.test.ts",
  "abg_photo.purge_note": "src/modules/anh-ban-giao/route.test.ts",
  "bil_remittance_proof.content_hash": "src/khoan-nop-dai-ly.test.ts", // ADR-0182 phần B: ghi khoản nộp kèm ảnh biên lai (cả đường xem, gỡ)
  "bil_remittance_proof.storage_key": "src/khoan-nop-dai-ly.test.ts",
  "pty_organization.tax_code": "src/giay-to-khong-lo-so.test.ts", // ADR-0212 Đ7 (R8): nâng N2 → N3; tạo hồ sơ tổ chức có mã số thuế qua route thật
  "pty_person_document.document_number": "src/giay-to-khong-lo-so.test.ts",
  "pty_person_document.number_key": "src/giay-to-khong-lo-so.test.ts",
  "pty_person_document.issued_place": "src/giay-to-khong-lo-so.test.ts",
  "staff.pin_hash": "src/hai-lop-email-khong-lo.test.ts",
  "aut_mfa_factor.secret_enc": "src/hai-lop-email-khong-lo.test.ts",
  "aut_mfa_recovery_code.code_hash": "src/hai-lop-email-khong-lo.test.ts",
  "aut_mfa_email_code.code_hash": "src/hai-lop-email-khong-lo.test.ts",
  "aut_login_email_code.code_hash": "src/modules/accounts/email-dang-nhap-route.test.ts", // ADR-0259 Task 4: route thật (ghi nhật ký «thêm»/«đổi»); hàm của auth: src/modules/auth/email-dang-nhap.test.ts
  "aut_pin_reset_code.code_hash": "src/modules/accounts/quen-ma-pin-route.test.ts", // ADR-0263: route thật (ghi nhật ký «Đặt lại mã PIN qua email»); hàm của auth: src/modules/auth/quen-ma-pin.test.ts
  "aut_trusted_device.token_hash": "src/hai-lop-email-khong-lo.test.ts",
  "pty_attachment.content_hash": "src/modules/parties/tep-route.test.ts",
  "pty_attachment.storage_key": "src/modules/parties/tep-route.test.ts",
  "pty_registration_attachment.content_hash": "src/modules/dang-ky/tep-route.test.ts", // ADR-0208: người đăng ký tải tệp chờ (cả đường kho hỏng)
  "pty_registration_attachment.storage_key": "src/modules/dang-ky/tep-route.test.ts",
  "dk_submission.document_number": "src/modules/dang-ky/phieu-route.test.ts", // ADR-0206 Đ6 (Task 4): người đăng ký gửi, gửi lại, rút phiếu qua route thật (quét nhật ký + lịch sử phiếu)
  "dk_submission.number_key": "src/modules/dang-ky/phieu-route.test.ts",
  "dk_submission.issued_place": "src/modules/dang-ky/phieu-route.test.ts",
  "dk_submission_org.tax_code": "src/modules/dang-ky/phieu-route.test.ts", // ADR-0212 Đ4 (đợt 2 Task 5): người đăng ký gửi phiếu có phần tổ chức qua route thật
  "dk_submission_org.tax_key": "src/modules/dang-ky/phieu-route.test.ts",
  "dk_submission_org.gpkd_number": "src/modules/dang-ky/phieu-route.test.ts",
  "dk_submission_org.gpkd_key": "src/modules/dang-ky/phieu-route.test.ts",
  "dk_submission_org.gpkd_issued_place": "src/modules/dang-ky/phieu-route.test.ts",
  "dk_submission_org.extra_number": "src/modules/dang-ky/phieu-route.test.ts",
  "dk_submission_org.extra_key": "src/modules/dang-ky/phieu-route.test.ts",
  "dk_submission_org.extra_issued_place": "src/modules/dang-ky/phieu-route.test.ts",
  "pty_org_invite.code_hash": "src/modules/parties/loi-moi.test.ts", // ADR-0213 Đ7.2: bản băm mã vào tổ chức (quét nhật ký lời mời; dò thêm số điện thoại N2 của lời mời)
  "dk_email_code.code_hash": "src/modules/dang-ky/xin-ma-route.test.ts", // ADR-0206 Đ8: người đăng ký xin mã gửi email (chỉ bản băm có khoá; quét nhật ký + lịch sử phiếu)
  "pty_self_submission.document_number": "src/giay-to-khong-lo-so.test.ts",
  "pty_self_submission.number_key": "src/giay-to-khong-lo-so.test.ts",
  "pty_self_submission.issued_place": "src/giay-to-khong-lo-so.test.ts", // lát H-3 Task 4: route gửi phiếu tự khai (ADR-0124)
};

/** Cột N3/N4 chưa có route ghi nên chưa bài nào sinh được dữ liệu thật — kèm lý do và lát sẽ chuyển sang PHU_TRACH. */
export const MIEN = {
  "pty_organization_document.document_number": "chưa có route ghi giấy tờ tổ chức (lát H-1 chỉ có bảng) — lát H-2 chuyển sang src/giay-to-khong-lo-so.test.ts",
  "pty_organization_document.number_key": "chưa có route ghi giấy tờ tổ chức (lát H-1 chỉ có bảng) — lát H-2 chuyển sang src/giay-to-khong-lo-so.test.ts",
  "pty_organization_document.issued_place": "chưa có route ghi giấy tờ tổ chức (lát H-1 chỉ có bảng) — lát H-2 chuyển sang src/giay-to-khong-lo-so.test.ts",
};

const chuan = (s) => s.normalize("NFC").toUpperCase().replace(/[\s.\-/]/g, "");

/**
 * Dò mọi giá trị của mọi cột N3/N4 trong audit_log.detail (nguyên văn, hoặc đã bỏ khoảng trắng . - / và viết HOA).
 * `phaiCoDuLieu`: các cột bài gọi chịu trách nhiệm — cột nào không có giá trị ≥ 8 ký tự thì vào `rong` (chống bài rỗng).
 * Thông báo lộ KHÔNG in lại giá trị.
 * `cotThem` (vòng sửa 1 lát H-3, M-5): cột BẢNG hạng N2 bài gọi muốn dò thêm (vd ngày sinh / địa chỉ của phiếu tự khai) — phải có hạng N2 trong sổ dữ liệu
 * (gõ sai tên thì ném, không lặng lẽ bỏ qua); dò và chống-bài-rỗng y như cột N3/N4.
 */
export function doNhatKyHang(sqlite, phaiCoDuLieu, cotThem = []) {
  for (const cot of cotThem) {
    const [bang, ten] = cot.split(".");
    if (!BANG.has(bang) || DICT.hangDuLieu?.[bang]?.[ten] !== "N2") throw new Error(`doNhatKyHang: cotThem "${cot}" không phải cột bảng hạng N2 trong docs/data-dictionary.json`);
  }
  const nhatKy = sqlite.prepare("SELECT id, action, detail FROM audit_log WHERE detail IS NOT NULL").all();
  const lo = [];
  const rong = [];
  for (const cot of [...cotN3N4(), ...cotThem]) {
    const [bang, ten] = cot.split(".");
    const giaTri = sqlite.prepare(`SELECT DISTINCT "${ten}" AS v FROM "${bang}" WHERE "${ten}" IS NOT NULL AND length("${ten}") >= 8`).all().map((r) => String(r.v));
    if (phaiCoDuLieu.includes(cot) && giaTri.length === 0) rong.push(cot);
    for (const v of giaTri) {
      const vc = chuan(v);
      for (const r of nhatKy) {
        const d = String(r.detail);
        if (d.includes(v) || (vc.length >= 8 && chuan(d).includes(vc))) lo.push(`${cot} lộ ở nhật ký ${r.action} (${r.id})`);
      }
    }
  }
  return { lo, rong };
}
