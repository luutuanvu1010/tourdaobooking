// Chia danh sách kiểm (scripts/audit-checks.mjs) thành nhiều lượt gọi wrangler — tệp thuần, `src/audit-invariants.test.ts` đo đúng các hàm này.
// Vì sao: scripts/audit-invariants.mjs gọi `npx wrangler … --command "<SQL>"`; npx chạy `sh -c "<cả dòng lệnh>"`, mỗi đối số thoát theo hàm sh() của npm
// (@npmcli/promise-spawn/lib/escape.js: bọc trong '…', mỗi ' thành '\''). Linux giới hạn MỘT chuỗi đối số ở 131.072 byte (MAX_ARG_STRLEN, tính cả NUL);
// vượt thì E2BIG, wrangler không chạy (lần nhập 3.88 đỏ 10/12/2026: chuỗi 131.533 byte). macOS không có trần này nên máy của chủ không báo trước.
// Giữ `--command` (không `--file`: `wrangler d1 --remote --file` lỗi OAuth, mà trien-khai chạy script này với --db remote).
export const TRAN_LINUX = 131072;
/** Mỗi lượt tối đa nửa trần: chừa chỗ cho câu kiểm thêm sau này và cho đường --persist-to dài. */
export const NGAN_SACH_LUOT = 65536;

/** Thoát một đối số đúng như sh() của npm (posix). */
export function thoatSh(a) {
  if (!a.length) return "''";
  if (!/[\t\n\r "#$&'()*;<>?\\`|~]/.test(a)) return a;
  return `'${a.replace(/'/g, `'\\''`)}'`.replace(/^(?:'')+(?!$)/, "").replace(/\\'''/g, `\\'`);
}

/** Độ dài (byte) của chuỗi `sh -c` mà hệ điều hành nhận cho `lenh args…`, cộng ký tự kết thúc NUL. */
export function doDaiChuoiSh(lenh, args) {
  return Buffer.byteLength(lenh + args.map((a) => ` ${thoatSh(a)}`).join(""), "utf8") + 1;
}

/** Một câu SQL thành một mệnh đề của `--command` (gọn khoảng trắng, kết thúc bằng ;). */
export function cauLenh(sql) {
  return `${sql.replace(/\s+/g, " ").trim()};`;
}

/** Chia các câu (giữ thứ tự) thành lượt; mỗi lượt là danh sách chỉ số câu, chuỗi sh của lượt ≤ nganSach. Một câu một mình đã vượt ⇒ ném lỗi. */
export function chiaLuot(sqls, tienTo, nganSach = NGAN_SACH_LUOT) {
  const dai = (ds) => doDaiChuoiSh("wrangler", [...tienTo, "--command", ds.map((i) => cauLenh(sqls[i])).join(" ")]);
  const luot = [];
  let hienTai = [];
  sqls.forEach((_, i) => {
    if (dai([i]) > nganSach) throw new Error(`một câu kiểm (thứ ${i + 1}) một mình đã dài ${dai([i])} byte > ngân sách ${nganSach}`);
    if (hienTai.length && dai([...hienTai, i]) > nganSach) {
      luot.push(hienTai);
      hienTai = [];
    }
    hienTai.push(i);
  });
  if (hienTai.length) luot.push(hienTai);
  return luot;
}
