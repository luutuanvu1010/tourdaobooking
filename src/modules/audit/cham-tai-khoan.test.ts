// HÀNG RÀO "chạm quyền truy cập" (ADR-0125 đ5; lát H-4 Gói 2). (1) MỌI hành động nhóm staff được xếp vào ĐÚNG MỘT tầng (TAO / VINH_VIEN / CUA_SO_30 / theo chi tiết /
// KHONG_CHAM có lý do) — thêm hành động tài khoản mới mà quên xếp thì đỏ (giữ vế vĩnh viễn không hở khi lát ADR-0121 thêm sự kiện). (2) Hằng khớp TỪNG CHỮ với view của
// migration *_xac_minh_ho_so.sql. (3) Chữ đổi SĐT là MỘT hằng, nơi ghi (accounts) dùng chính hằng đó. (4) Câu SQL GHI cột hạn lớp hai (mfa_grace_until, mfa_enroll_until)
// = đúng tập ghim — câu mới (vd "mở lại 24 giờ" của ADR-0121) phải ghi sự kiện tầng VINH_VIEN cùng lô và được thêm vào đây có lý do.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { AUDIT_ACTIONS } from "../../shared/audit-actions.ts";
import { CHAM_TAI_KHOAN, CHI_TIET_DOI_SDT } from "./cham-tai-khoan.ts";

const nhomStaff = Object.entries(AUDIT_ACTIONS).filter(([, v]) => v.group === "staff").map(([k]) => k).sort();
const xep: string[] = [
  ...CHAM_TAI_KHOAN.TAO, ...CHAM_TAI_KHOAN.VINH_VIEN, ...CHAM_TAI_KHOAN.CUA_SO_30,
  ...CHAM_TAI_KHOAN.CUA_SO_30_THEO_CHI_TIET.map((x) => x.action), ...Object.keys(CHAM_TAI_KHOAN.KHONG_CHAM),
];

test("(1) mọi hành động nhóm staff được xếp đúng một tầng; KHONG_CHAM có lý do", () => {
  assert.deepEqual([...xep].sort(), nhomStaff, "hành động nhóm staff chưa xếp tầng hoặc xếp trùng");
  assert.equal(new Set(xep).size, xep.length, "một hành động ở hai tầng");
  for (const [a, lyDo] of Object.entries(CHAM_TAI_KHOAN.KHONG_CHAM)) assert.ok(lyDo && lyDo.trim().length > 10, `${a}: thiếu lý do`);
  for (const a of ["pin_reset", "mfa_reset", "mfa_grace_reopened", "mfa_exception_set"]) assert.ok((CHAM_TAI_KHOAN.VINH_VIEN as readonly string[]).includes(a), `${a} phải VĨNH VIỄN (ADR-0125 đ5)`);
});

test("(2) hằng khớp từng chữ với view của migration", () => {
  const mig = new URL("../../../migrations/", import.meta.url);
  const f = readdirSync(mig).find((x) => x.endsWith("_xac_minh_ho_so.sql"))!;
  const view = readFileSync(new URL(f, mig), "utf8").split(/CREATE VIEW v_aud_cham_tai_khoan/)[1]!.split(";")[0]!;
  const inVinhVien = view.match(/WHEN action IN \(([^)]*)\) THEN 'VINH_VIEN'/)![1]!.match(/'([a-z_]+)'/g)!.map((s) => s.slice(1, -1));
  assert.deepEqual([...inVinhVien].sort(), [...CHAM_TAI_KHOAN.VINH_VIEN].sort());
  const inTatCa = view.match(/AND \(action IN \(([^)]*)\)/)![1]!.match(/'([a-z_]+)'/g)!.map((s) => s.slice(1, -1));
  assert.deepEqual([...inTatCa].sort(), [...CHAM_TAI_KHOAN.TAO, ...CHAM_TAI_KHOAN.VINH_VIEN, ...CHAM_TAI_KHOAN.CUA_SO_30].sort());
  for (const x of CHAM_TAI_KHOAN.CUA_SO_30_THEO_CHI_TIET) assert.ok(view.includes(`action = '${x.action}' AND instr(COALESCE(detail, ''), '${x.chua}') > 0`), x.action);
});

test("(3) chữ đổi SĐT là MỘT hằng; accounts ghi bằng hằng đó, không viết tay", () => {
  assert.equal(CHI_TIET_DOI_SDT, "đổi SĐT đăng nhập");
  assert.deepEqual(CHAM_TAI_KHOAN.CUA_SO_30_THEO_CHI_TIET, [{ action: "staff_updated", chua: CHI_TIET_DOI_SDT }]);
  const acc = readFileSync(new URL("../accounts/index.ts", import.meta.url), "utf8");
  assert.match(acc, /CHI_TIET_DOI_SDT/);
  assert.doesNotMatch(acc.replace(/\/\/.*$/gm, ""), /"đổi SĐT đăng nhập"/, "accounts phải dùng hằng, không viết tay chữ");
});

test("(4) câu SQL GHI cột hạn lớp hai = đúng tập ghim", () => {
  const SRC = fileURLToPath(new URL("../../", import.meta.url));
  const tep = (d: string): string[] => readdirSync(d).flatMap((f) => {
    const p = join(d, f);
    return statSync(p).isDirectory() ? tep(p) : p.endsWith(".ts") && !p.endsWith(".test.ts") ? [p] : [];
  });
  const ghi: string[] = [];
  for (const p of tep(SRC)) {
    for (const m of readFileSync(p, "utf8").matchAll(/defineSql\(\s*"([a-z-]+)",\s*"([a-z_]+)",\s*[`"]([^`"]*)[`"]/g)) {
      if (/\b(UPDATE|INSERT)\b/i.test(m[3]!) && /mfa_grace_until|mfa_enroll_until/.test(m[3]!)) ghi.push(`${m[1]}/${m[2]}`);
    }
  }
  // Ghim 2026-10-17: tạo tài khoản (ân hạn lúc tạo), đặt ân hạn khi NULL (trở thành nội bộ / kích hoạt lại — không trao quyền đăng nhập thay ai),
  // cửa sổ bật lại 24 giờ (CHỈ trong lô mfa_reset — đã là tầng VINH_VIEN). Thêm câu mới ⇒ ghi sự kiện tầng VINH_VIEN cùng lô rồi mới thêm vào đây.
  assert.deepEqual(ghi.sort(), ["staff/insert", "staff/mfa_enroll_set", "staff/mfa_grace_if_null", "staff/xoa_han_loai_ho_so_rong_staff" /* ADR-0291: đặt NULL khi xoá hẳn */].sort());
});

// (5) Vòng sửa 1, I-2: câu SQL ghi cột hạn lớp hai chỉ là một nửa — ai GỌI hai hàm công bố của staff mới là nơi "mở lại 24 giờ" xảy ra. Mỗi lời gọi chỉ được nằm ở nơi có trong
// danh sách đóng dưới đây, kèm lý do. Thêm lời gọi mới (vd lát ADR-0121 "mở lại 24 giờ") ⇒ phải ghi sự kiện tầng VINH_VIEN (mfa_grace_reopened) CÙNG LÔ rồi mới thêm vào đây.
// GIỚI HẠN (dựa vào kỷ luật): bảng ngoại lệ tạm của ADR-0121 (sự kiện mfa_exception_set) chưa tồn tại nên chưa có bài canh — xem docs/SO-HANG-RAO.md.
const nenCode = (s: string): string => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
const cacTepKhongTest = (d: string): string[] => readdirSync(d).flatMap((f) => {
  const p = join(d, f);
  return statSync(p).isDirectory() ? cacTepKhongTest(p) : p.endsWith(".ts") && !p.endsWith(".test.ts") ? [p] : [];
});
const GOC_SRC = fileURLToPath(new URL("../../", import.meta.url));

test("(5) nơi gọi mfaEnrollWindowStatement / mfaGraceIfNullStatement = đúng tập ghim có lý do", () => {
  const dem: Record<string, number> = {};
  for (const p of cacTepKhongTest(GOC_SRC)) {
    for (const m of nenCode(readFileSync(p, "utf8")).matchAll(/\b(mfaEnrollWindowStatement|mfaGraceIfNullStatement)\(/g)) {
      const k = `${p.slice(GOC_SRC.length)}:${m[1]}`;
      dem[k] = (dem[k] ?? 0) + 1;
    }
  }
  const GHIM: Record<string, { n: number; lyDo: string }> = {
    // định nghĩa của staff/index.ts là `= (db …) =>` nên không khớp mẫu gọi
    "modules/auth/index.ts:mfaEnrollWindowStatement": { n: 1, lyDo: "đóng cửa sổ (đặt null) khi người dùng đã bật xong lớp hai — không mở thêm quyền" },
    "modules/accounts/index.ts:mfaEnrollWindowStatement": { n: 1, lyDo: "route mfa-reset: cửa sổ 24 giờ nằm CÙNG LÔ với sự kiện mfa_reset (tầng VINH_VIEN)" },
    "ban-dung-thu.ts:mfaGraceIfNullStatement": { n: 1, lyDo: "ADR-0223 Đ2.2: lô làm sạch bản dùng thử đặt lại ân hạn của Toàn quyền demo vừa nạp lại (bản mẫu để trống hạn); chỉ chạy sau hai khoá an toàn" },
    "modules/accounts/index.ts:mfaGraceIfNullStatement": { n: 2, lyDo: "chỉ đặt ân hạn khi đang NULL (kích hoạt lại / trở thành nội bộ) — không trao quyền đăng nhập thay ai" },
  };
  assert.deepEqual(dem, Object.fromEntries(Object.entries(GHIM).map(([k, v]) => [k, v.n])));
  for (const [k, v] of Object.entries(GHIM)) assert.ok(v.lyDo.length > 10, k);
});

test("(5b) accounts / auth không tự ghi cột hạn lớp hai bằng SQL thô (chỉ qua hàm công bố của staff)", () => {
  for (const mod of ["accounts", "auth"]) {
    for (const p of cacTepKhongTest(join(GOC_SRC, "modules", mod))) {
      assert.doesNotMatch(nenCode(readFileSync(p, "utf8")), /mfa_grace_until|mfa_enroll_until/, `${p}: ghi cột hạn lớp hai bằng SQL thô`);
    }
  }
});

test("(5) ADR-0207 Đ6 (M-4): không hành động registration_* nào thuộc nhóm staff — bước xác minh phiếu đăng ký không chạm tài khoản", () => {
  const dk = Object.entries(AUDIT_ACTIONS).filter(([k]) => k.startsWith("registration_"));
  assert.ok(dk.length >= 6, "chống bài rỗng: có sáu hành động registration_*");
  assert.deepEqual(dk.filter(([, v]) => v.group === "staff").map(([k]) => k), []);
  for (const [k] of dk) assert.ok(!xep.includes(k), `${k} không được xếp vào tầng chạm tài khoản`);
});
