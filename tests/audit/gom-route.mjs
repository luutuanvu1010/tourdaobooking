// BỘ GOM ROUTE DÙNG CHUNG cho các bài TĨNH trên route. Tách NGUYÊN VĂN từ src/route-write-guard.test.ts ngày 2026-12-04 (ruling 5 của sổ điều phối
// docs/superpowers/plans/2026-12-03-xoa-du-lieu-phan-2-thi-cong-nhat-ky.md): nạp thẳng một tệp `.test.ts` từ tệp bài khác làm chạy lại cả bài đó, chép tay thì hai bản trôi
// khác nhau. Tệp này KHÔNG phải tệp bài (không có `test(`); JS có JSDoc vì tests/ không thuộc typecheck. Không nạp gì nặng (không harness, không esbuild).
// Dùng ở: src/route-write-guard.test.ts (hàng rào 2, luật (1)–(4), ROUTE_XOA, CONG_DON_DA_XOA) và src/thung-rac-ho-so-ghi.test.ts (cổng hồ sơ / tài khoản đã xoá, ADR-0238 Phần 2).
// GUARDS nằm ở ĐÂY: thêm tên = NỚI hàng rào 2 (Hiến pháp Điều 9.4) — người rà phải thấy, như khi nó còn trong route-write-guard.test.ts. Bài «các hàm kiểm quyền được công nhận
// có thật, hàm hỏi bảng thật sự gọi can()/MATRIX» và bài «mọi tệp route đều được đọc (index.ts hoặc TEP_ROUTE_PHU)» vẫn ở src/route-write-guard.test.ts.
// GIỚI HẠN (như luật gốc): chỉ đọc THÂN handler khai ở `src/modules/<tên>/index.ts` và các tệp có tên ở TEP_ROUTE_PHU — lời gọi trong hàm mà thân handler gọi tới thì không thấy.
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { maskSource } from "../../scripts/source-mask-lib.mjs";

/** Thư mục src/ của CÙNG cây mã với tệp này (route-write-guard.test.ts trước đây tính từ chính nó — cùng cây). */
export const SRC = fileURLToPath(new URL("../../src/", import.meta.url));
export const WRITE_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);
/** @param {string} method @param {string} path */
export const key = (method, path) => `${method} ${path}`;

/**
 * Hàm kiểm quyền được công nhận — mỗi hàm phải trả lời "NGƯỜI GỌI có được làm không". `hoiBang` = hàm đó (hoặc hàm nó gọi trong cùng tệp)
 * hỏi MATRIX qua `can()`/`MATRIX[`; `mayManage`/`canManageAccount` là luật CẤP BẬC (ADR-0014 điều 8) đi kèm ô `admin.manage` — ô đó đang
 * hoãn ở hàng rào 1. KHÔNG đưa `checkAssignee` vào đây: nó kiểm NGƯỜI ĐƯỢC GIAO có đủ điều kiện, không kiểm người gọi.
 * @type {{ name: string; file: string; hoiBang: boolean }[]}
 */
export const GUARDS = [
  { name: "can", file: "src/shared/permissions.ts", hoiBang: true },
  { name: "canRead", file: "src/modules/feedback/index.ts", hoiBang: true },
  { name: "quyenPhieu", file: "src/modules/feedback/quyen.ts", hoiBang: true }, // ADR-0119: quyền đọc/xử lý phiếu theo tư cách thành viên nhóm; bên trong hỏi can() của MATRIX
  { name: "handlerChangeVerdict", file: "src/modules/dispatch/rules.ts", hoiBang: true },
  { name: "mayManage", file: "src/modules/accounts/index.ts", hoiBang: false },
  { name: "canManageAccount", file: "src/shared/roles.ts", hoiBang: false }, // ADR-0071: chuyển về src/shared (một nguồn cho máy chủ và giao diện)
  // ADR-0213 Đ6; chủ duyệt 16/11 "Duyệt cả hai" (phương án (b), tiền lệ quyenPhieu ADR-0119): vai trên ĐỐI TƯỢNG của người gọi với tổ chức (người quản lý có hiệu lực / thành viên
  // đang mở) cho ba route /api/to-chuc/:id/*. Đ6 nói việc này KHÔNG qua hàng quyền nào ⇒ hàm không hỏi MATRIX (hoiBang: false, như luật cấp bậc mayManage).
  { name: "quyenToChuc", file: "src/modules/parties/quyen-to-chuc.ts", hoiBang: false },
  // ADR-0238 Đ3 (kế hoạch 2026-12-01 Task 3): quyền xoá đơn — MỘT hàm thuần hỏi bảng hai lần (`data.trash`, rồi `order.modify` đúng phạm vi) và luật đơn có tiền (`data.restore`).
  { name: "quyenXoaDon", file: "src/shared/quyen-xoa.ts", hoiBang: true },
  // ADR-0238 Phần 2 (Task 3): quyền xoá hồ sơ không gắn tài khoản (`data.trash` → `party.write`) và tài khoản (`data.trash` → `account.edit` → cấp bậc → quyền tiền) — cùng tệp, cùng khuôn.
  { name: "quyenXoaHoSo", file: "src/shared/quyen-xoa.ts", hoiBang: true },
  { name: "quyenXoaTaiKhoan", file: "src/shared/quyen-xoa.ts", hoiBang: true },
  // ADR-0238 Phần 3 (Task 2): quyền xoá dịch vụ (`data.trash` → `catalog.hidden.write` → từ chối tài khoản giữ quyền Đối tác) — cùng tệp, cùng khuôn (hàm hỏi can(): tiền lệ ruling 36 Phần 2).
  { name: "quyenXoaDichVu", file: "src/shared/quyen-xoa.ts", hoiBang: true },
  { name: "quyenXoaCauHinhHoaHong", file: "src/shared/quyen-xoa.ts", hoiBang: true }, // ADR-0238 Phần 3 Task 3: vai trò, cấp độ đại lý, mức hoa hồng
  // ADR-0247 Đ2 (gói NỀN, 2026-12-08): năm hàm quyền xoá của xe, giấy tờ xe, giấy tờ của hồ sơ (người, tổ chức), địa điểm — cùng tệp, cùng khuôn: `data.trash` rồi ô sửa của loại đó
  // (`vehicle.manage`, `party.document.write` + cấp bậc tài khoản, `admin.manage`); không ô quyền mới. Thêm tên theo tiền lệ các hàm quyenXoa… ở trên (kế hoạch 2026-12-08 mục C).
  { name: "quyenXoaXe", file: "src/shared/quyen-xoa.ts", hoiBang: true },
  { name: "quyenXoaGiayToXe", file: "src/shared/quyen-xoa.ts", hoiBang: true },
  { name: "quyenXoaGiayToNguoi", file: "src/shared/quyen-xoa.ts", hoiBang: true },
  { name: "quyenXoaGiayToToChuc", file: "src/shared/quyen-xoa.ts", hoiBang: true },
  { name: "quyenXoaDiaDiem", file: "src/shared/quyen-xoa.ts", hoiBang: true },
];
export const GUARD_CALL_RE = new RegExp(`\\b(?:${GUARDS.map((g) => g.name).join("|")})\\s*\\(|\\bMATRIX\\[`, "g");

/**
 * Thân handler (đã che chuỗi/chú thích) có ít nhất một lời gọi kiểm quyền mà KẾT QUẢ ĐƯỢC DÙNG: ký tự khác khoảng trắng đứng ngay trước
 * lời gọi không phải là `;`, `{`, `}` (đầu câu lệnh). `if (!can(`, `= can(`, `&& can(`, `return can(`, `=> MATRIX[` đều được tính; `can(…);` trơ thì không.
 * @param {string} body
 * @returns {boolean}
 */
export function isGuardedBody(body) {
  for (const m of body.matchAll(GUARD_CALL_RE)) {
    let k = /** @type {number} */ (m.index) - 1;
    while (k >= 0 && /\s/.test(body[k])) k--;
    const before = k >= 0 ? body[k] : "{";
    if (before !== ";" && before !== "{" && before !== "}") return true;
  }
  return false;
}

/**
 * Tệp route NGOÀI `index.ts` mà bộ gom cũng đọc (siết, ADR-0136 Task 3.3: `orders/xac-nhan-route.ts` — nếu không đọc thì chín route của bước xác nhận đứng ngoài hàng rào 2 và
 * luật (4)). Tệp khác trong src/modules có `route("` mà không có tên ở đây ⇒ bài "mọi tệp route đều được đọc" của src/route-write-guard.test.ts đỏ — không tệp route nào được
 * trốn khỏi hàng rào.
 * @type {Record<string, string[]>}
 */
export const TEP_ROUTE_PHU = { audit: ["xoa-han-route.ts"], parties: ["thung-rac-route.ts", "giay-to-thung-rac-route.ts"], "van-chuyen": ["thung-rac-route.ts"], locations: ["thung-rac-route.ts"], accounts: ["thung-rac-route.ts"], orders: ["xac-nhan-route.ts", "thanh-vien-route.ts", "checkin-dich-vu-route.ts", "thung-rac-route.ts", "duyet-tra-sau-route.ts", "xoa-han-route.ts"], catalog: ["dac-diem-route.ts", "co-ve-route.ts", "nguon-ve-route.ts", "so-ho-tro-route.ts", "ngung-ban-ngay-route.ts", "gia-mua-vu-route.ts", "chinh-sach-gia-route.ts", "chi-tiet-route.ts", "anh-route.ts", "thung-rac-route.ts", "sua-dich-vu-route.ts"], dispatch: ["ban-hang-route.ts"], pricing: ["phi-don-route.ts", "giam-phi-don-route.ts", "chuong-trinh-phi-don-route.ts", "thung-rac-route.ts"], billing: ["tra-sau-dich-vu-route.ts", "duyet-tra-sau-route.ts"] }; // parties: giay-to-thung-rac-route.ts; van-chuyen, locations: thung-rac-route.ts — ADR-0247 (Xoá / Khôi phục / khối «Dữ liệu đã xoá» của giấy tờ của hồ sơ, xe, giấy tờ xe, địa điểm); // pricing: thung-rac-route.ts — ADR-0238 Phần 3 Task 3 (Xoá / Khôi phục / Thùng rác của vai trò, cấp độ đại lý, mức hoa hồng); // catalog: sua-dich-vu-route.ts — ADR-0242 Đ2 (Thêm / Sửa dịch vụ); // catalog: thung-rac-route.ts — ADR-0238 Phần 3 Task 2 (Xoá / Khôi phục / Thùng rác của dịch vụ); // parties, accounts: thung-rac-route.ts — ADR-0238 Phần 2 Task 3 (Xoá / Khôi phục / Thùng rác của hồ sơ, tài khoản); // orders: thung-rac-route.ts — ADR-0238 Đ6 (Xoá / Khôi phục / Thùng rác); // billing: tra-sau-dich-vu-route.ts — ADR-0230 Đ1 (dấu Trả sau theo dịch vụ); // orders: thanh-vien-route.ts — ADR-0213 Đ8 (Task 16); catalog: ADR-0152 T7 (route đặc điểm dịch vụ); ADR-0175 Đ1.2 (ô «Vé do ai phát»); ADR-0231 (ô «Hotline trên vé»); ADR-0201 Đ1 (chi tiết dịch vụ)

/**
 * @typedef {object} RouteInfo
 * @property {string} module
 * @property {string} method
 * @property {string} path
 * @property {string} access
 * @property {boolean} guarded
 * @property {string} body Thân handler `{…}` NGUYÊN VĂN (chưa che) — cho luật (4), cần đọc tên ô trong chuỗi.
 */

/**
 * Bóc mọi `route("METHOD", "path", "access", … => {…})` của src/modules/<tên>/index.ts và TEP_ROUTE_PHU. Gọi khi cần (KHÔNG chạy lúc nạp tệp). Khuôn lạ ⇒ assert đỏ
 * (số route bóc được phải bằng số lời gọi `route(` trong tệp — luật (3) của hàng rào 2).
 * @returns {RouteInfo[]}
 */
export function collectRoutes() {
  /** @type {RouteInfo[]} */
  const out = [];
  for (const mod of readdirSync(join(SRC, "modules")).sort()) {
   for (const ten of ["index.ts", ...(TEP_ROUTE_PHU[mod] ?? [])]) {
    const file = join(SRC, "modules", mod, ten);
    if (!existsSync(file)) continue;
    const text = readFileSync(file, "utf8");
    const masked = maskSource(text); // che chuỗi + chú thích; cùng độ dài nên chỉ số dùng chung với `text`
    const declared = (masked.match(/\broute\(/g) ?? []).length;
    let found = 0;
    for (const hit of text.matchAll(/route\(\s*"(GET|POST|PUT|PATCH|DELETE)",\s*"([^"]+)",\s*"([^"]+)"/g)) {
      found++;
      const tag = `${mod}: route ${hit[1]} ${hit[2]}`;
      const start = /** @type {number} */ (hit.index) + hit[0].length;
      const nextRoute = masked.indexOf("route(", start);
      const limit = nextRoute === -1 ? masked.length : nextRoute;
      const arrow = masked.indexOf("=>", start);
      assert.ok(arrow !== -1 && arrow < limit, `${tag}: không thấy handler dạng mũi tên trước route kế tiếp`);
      const open = masked.indexOf("{", arrow);
      assert.ok(open !== -1 && open < limit, `${tag}: handler không có thân {…}`);
      let depth = 0;
      let i = open;
      for (; i < masked.length; i++) {
        if (masked[i] === "{") depth++;
        else if (masked[i] === "}" && --depth === 0) break;
      }
      assert.equal(depth, 0, `${tag}: ngoặc nhọn không cân — bộ che chuỗi/chú thích không hiểu tệp này`);
      out.push({ module: mod, method: hit[1], path: hit[2], access: hit[3], guarded: isGuardedBody(masked.slice(open, i + 1)), body: text.slice(open, i + 1) });
    }
    assert.equal(found, declared, `${mod}/${ten}: có ${declared} lời gọi route( nhưng chỉ bóc được ${found} theo khuôn route("METHOD", "path", "access", …)`);
   }
  }
  return out;
}

/**
 * BỘ BẮT «KẾT QUẢ CỔNG PHẢI ĐƯỢC DÙNG» — MỘT hàm cho mọi cổng ghi của Thùng rác (`chanGhiDonDaXoa` — Phần 1; `chanGhiHoSoDaXoa`, `chanGhiTaiKhoanDaXoa` — Phần 2).
 * Vị trí lời gọi `tenHam(` đầu tiên mà kết quả được DÙNG, hoặc -1. Thân đã che chuỗi + chú thích. «Dùng» = ký tự đứng trước không phải `;`, `{`, `}` (cùng nghĩa isGuardedBody),
 * sau khi bỏ qua, theo thứ tự:
 *   - chuỗi thành viên ngay trước tên (`ctx.`, `ctx?.`, `this.ctx.`) — siết 2026-12-04 (Phần 2, Task 4 Bước 2): kế hoạch gọi cổng dạng `ctx.chanGhiHoSoDaXoa(…)`; không bỏ qua thì
 *     dấu `.` đứng trước làm lời gọi trơ `ctx.chanGhiHoSoDaXoa(id);` được tính là «dùng». Không route nào của Phần 1 gọi `….chanGhiDonDaXoa(` (đều lấy hàm từ ctx bằng phân rã),
 *     nên kết quả luật CONG_DON_DA_XOA không đổi;
 *   - từ khoá `await` — siết 2026-12-03 (người kiểm độc lập ADR-0238): `await chanGhiDonDaXoa(id);` đứng trơ chạy cổng mà bỏ câu trả lời 410 — cổng là hàm async nên đây là dạng
 *     quên dễ gặp nhất.
 * Trả vị trí của tên hàm, không phải của `await` hay `ctx.`.
 * @param {string} maskedBody
 * @param {string} tenHam
 * @returns {number}
 */
export function viTriCongDaDung(maskedBody, tenHam) {
  if (!/^[A-Za-z_$][\w$]*$/.test(tenHam)) throw new Error(`viTriCongDaDung: tên hàm cổng không hợp lệ «${tenHam}»`);
  for (const m of maskedBody.matchAll(new RegExp(`\\b${tenHam}\\s*\\(`, "g"))) {
    const at = /** @type {number} */ (m.index);
    const truoc = maskedBody
      .slice(0, at)
      .replace(/(?<![\w$])(?:[A-Za-z_$][\w$]*\s*\??\.\s*)+$/, "")
      .replace(/(?<![\w$.])await\s+$/, "");
    let k = truoc.length - 1;
    while (k >= 0 && /\s/.test(maskedBody[k])) k--;
    const before = k >= 0 ? maskedBody[k] : "{";
    if (before !== ";" && before !== "{" && before !== "}") return at;
  }
  return -1;
}

/**
 * LUẬT THỨ TỰ CỔNG — MỘT bản cho CONG_DON_DA_XOA (Phần 1, src/route-write-guard.test.ts) và CONG_HO_SO_DA_XOA (Phần 2, src/thung-rac-ho-so-ghi.test.ts) — soát Task 4 Bước 2, nhỏ 3:
 * MỖI cổng trong `tenCong` có lời gọi DÙNG kết quả (viTriCongDaDung) phải đứng SAU lời hỏi quyền đầu tiên (GUARD_CALL_RE — không trả 410 trước bước kiểm quyền: ghế không thấy bản ghi sẽ dò
 * được bản ghi nào đã xoá), TRƯỚC `.batch(` và `json(` đầu tiên của thân. Thân đã che chuỗi + chú thích. Trả lỗi (rỗng = đạt); cổng không có lời gọi dùng kết quả thì bỏ qua.
 * @param {string} masked
 * @param {readonly string[]} tenCong
 * @returns {string[]}
 */
export function loiThuTuCong(masked, tenCong) {
  /** @type {string[]} */
  const loi = [];
  const hoi = masked.search(GUARD_CALL_RE);
  const lo = masked.search(/\.batch\s*\(/);
  const traVe = masked.search(/\bjson\s*\(/);
  for (const ten of tenCong) {
    const v = viTriCongDaDung(masked, ten);
    if (v === -1) continue;
    if (hoi === -1 || hoi > v) loi.push(`${ten} đứng TRƯỚC lời hỏi quyền đầu tiên (ghế không thấy bản ghi sẽ dò được bản ghi nào đã xoá)`);
    if (lo !== -1 && lo < v) loi.push(`${ten} đứng SAU lô ghi (.batch) đầu tiên của thân`);
    if (traVe !== -1 && traVe < v) loi.push(`${ten} đứng SAU thân trả về (json) đầu tiên`);
  }
  return loi;
}

/**
 * Ca tự kiểm của bộ bắt cổng, CHUNG cho mọi tên cổng (không chép tay sang từng bài): [thân CHƯA che, có tính là «qua cổng» không, lời báo khi sai]. Mười một ca đầu là ca
 * của luật CONG_DON_DA_XOA (Phần 1) giữ nguyên; các ca sau là chuỗi thành viên (siết 2026-12-04). Bài gọi: route-write-guard.test.ts cho `chanGhiDonDaXoa`,
 * thung-rac-ho-so-ghi.test.ts cho `chanGhiHoSoDaXoa`, `chanGhiTaiKhoanDaXoa`.
 * @param {string} ten
 * @returns {[string, boolean, string][]}
 */
export const caTuKiemCong = (ten) => [
  [`{ if (!can(staff, "x")) return F(); { const xoa = await ${ten}(id); if (xoa) return xoa; } }`, true, "khuôn chuẩn: hỏi quyền rồi cổng, dùng kết quả"],
  [`{ const xoa = await ${ten}(...(await donCuaSuat(db, nen, [aid]))); if (xoa) return xoa; }`, true, "nhiều mã đơn"],
  [`{ ${ten}(id); return json({}); }`, false, "lời gọi trơ thành câu lệnh riêng không tính"],
  [`{ await ${ten}(id); return json({}); }`, false, "có await mà đứng trơ (bỏ kết quả) không tính"],
  [`{ if (!can(staff, "x")) return F(); await ${ten}(id); return json({}); }`, false, "await trơ sau `;`"],
  [`{ if (a) { b(); } await  \n  ${ten}(id); return json({}); }`, false, "await trơ sau `}`, cách nhau xuống dòng"],
  [`{ await ${ten}(a); const xoa = await ${ten}(id); if (xoa) return xoa; }`, true, "lời gọi trơ đứng trước không che lời gọi có dùng kết quả"],
  [`{ return await ${ten}(id); }`, true, "trả thẳng kết quả"],
  [`{ if (await ${ten}(id)) return F(); }`, true, "kết quả ở điều kiện"],
  [`{ // const x = await ${ten}(id);\n return json({}); }`, false, "trong chú thích"],
  [`{ const s = "x = ${ten}(id)"; return json({}); }`, false, "trong chuỗi"],
  // Siết 2026-12-04: lời gọi qua chuỗi thành viên (`ctx.`) — kế hoạch Phần 2 viết cổng dạng ctx.chanGhiHoSoDaXoa(partyId).
  [`{ ctx.${ten}(id); return json({}); }`, false, "ctx.… đứng trơ không tính"],
  [`{ if (!can(ctx.staff, "x")) return F(); await ctx.${ten}(id); return json({}); }`, false, "await ctx.… đứng trơ sau `;` không tính"],
  [`{ await ctx . ${ten}(id); return json({}); }`, false, "await ctx . … (có cách) đứng trơ không tính"],
  [`{ await this.ctx?.${ten}(id); return json({}); }`, false, "chuỗi thành viên nhiều bậc, có ?. — đứng trơ không tính"],
  [`{ const xoa = await ctx.${ten}(id); if (xoa) return xoa; }`, true, "ctx.… có dùng kết quả"],
  [`{ if (await ctx.${ten}(id)) return F(); }`, true, "ctx.… kết quả ở điều kiện"],
  [`{ const s = \`x = await ctx.${ten}(id)\`; return json({}); }`, false, "trong khuôn mẫu chuỗi"],
];
