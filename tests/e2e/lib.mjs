// Dùng chung cho các kịch bản e2e. Chạy qua `npm run test:e2e` (tests/e2e/run.mjs dựng D1 tạm + wrangler dev riêng).
// Chạy lẻ một kịch bản: đặt E2E_BASE_URL (server đang chạy) và E2E_PERSIST_TO (thư mục D1 local của server đó).
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { execFile } from "node:child_process";
import { appendFileSync, existsSync, readFileSync } from "node:fs";
import { request as httpRequest } from "node:http";
import { join } from "node:path";
import { promisify } from "node:util";
import { CAU_GIEO_CAP_NGUOI_MUA_MOI } from "../audit/gieo-cap-mua-moi.mjs";

const execFileAsync = promisify(execFile);

export const BASE = process.env.E2E_BASE_URL ?? "http://localhost:8787";
const PERSIST = process.env.E2E_PERSIST_TO;

/** ADR-0185 (kế hoạch K8): vai trò đối tác mặc định của dữ liệu thử — dữ liệu thử mặc định là dữ liệu ĐÚNG (cùng giá trị `VAI_DOI_TAC_MAC_DINH` của tests/audit/harness.mjs). */
export const VAI_DOI_TAC_MAC_DINH = "TRAVEL_AGENCY";
/** Tệp trong thư mục D1 tạm ghi id tài khoản kiểu cũ do `gieoTaiKhoanLai` dựng — run.mjs ngưng ĐÚNG các tài khoản này trước audit-invariants cuối máy (kế hoạch K12). */
export const TEP_TAI_KHOAN_KIEU_CU = "tai-khoan-kieu-cu.txt";
/**
 * Phần quyền / vai của thân `POST /api/staff` khi kịch bản tạo tài khoản theo danh sách quyền: Đối tác thuần đi qua vai trò đối tác mặc định, vì đường danh sách
 * quyền không cấp quyền bên ngoài nữa (ADR-0185 Đ2 — 400 `invalid_input`). Mọi danh sách khác giữ nguyên.
 */
export const thanQuyenTaiKhoan = (permissions) => (permissions.length === 1 && permissions[0] === "PARTNER" ? { roles: [VAI_DOI_TAC_MAC_DINH] } : { permissions });

/** Tài khoản test cố định — run.mjs nạp chúng vào D1 tạm. Chỉ có ý nghĩa ở local. */
export const ACCOUNTS = {
  salesA: { name: "NV Bán A (test)", phone: "0900000002", pin: "246810", permissions: ["SALES"] },
  salesB: { name: "NV Bán B (test)", phone: "0900000003", pin: "135790", permissions: ["SALES"] },
  admin: { name: "QTV Test", phone: "0900000004", pin: "112233", permissions: ["ADMIN"] },
  accountant: { name: "Kế Toán Test", phone: "0900000005", pin: "224466", permissions: ["ACCOUNTING"] },
  field: { name: "Hiện Trường Test", phone: "0900000006", pin: "335577", permissions: ["FIELD"] },
  superAdmin: { name: "Super Admin Test", phone: "0900000007", pin: "446688", permissions: ["SUPER_ADMIN"] },
  // Hai HDV cố định (ADR-0030 S20-8/9, Bảng tin `tests/e2e/bangtin.mjs` CA 11): cần PHÂN BIỆT hai tài khoản HDV để kiểm "HDV A không nhận
  // tin về đơn HDV B đang phụ trách" — một tài khoản dùng một lần không đủ vì cả hai đầu của phép thử phải SỐNG SUỐT kịch bản.
  fieldB: { name: "Hiện Trường B Test", phone: "0900000008", pin: "667788", permissions: ["FIELD"] },
  // ADR-0071: Hành chính nhân sự — người tạo tài khoản (Quản trị không tạo nữa). Kịch bản admin.mjs dùng tài khoản này để tạo và kiểm giới hạn của vai.
  hr: { name: "Nhân Sự Test", phone: "0900000009", pin: "778899", permissions: ["HR"] },
};

/**
 * Dấu nhận diện NỘI DUNG câu hỏi gửi trợ lý Hỗ trợ (ADR-0066 điều 7): tests/e2e/tro-ly.mjs chèn nó vào câu hỏi; run.mjs đỏ nếu log của wrangler dev có nó
 * (máy chủ không bao giờ ghi nội dung hỏi / đáp ra log — chỉ mã lý do).
 */
export const TRO_LY_DAU = "DAU-TRO-LY-KHONG-LO-9X";
/** Khoá OpenAI GIẢ của máy chủ e2e (run.mjs `--var OPENAI_API_KEY`). Đủ dài (≥ 16) để route quản lý hiện 4 ký tự cuối "QZ7K" (ADR-0069 điều 2). */
export const TRO_LY_KHOA = "e2e-khoa-gia-thu-nghiem-QZ7K";

let ipn = 0;
/** IP giả khác nhau cho từng request để bộ đếm chống dò theo IP không chặn nhầm kịch bản. */
export const freshIp = () => `10.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}.${(++ipn % 250) + 1}`;

/**
 * Gọi API như trình duyệt cùng trang (có Origin + JSON). Trả status, body JSON, cookie phiên mới (nếu có), headers.
 * Vé chống ghi trùng (ADR-0094, kế hoạch L10): lệnh GHI mặc định mang một vé MỚI mỗi lần gọi (như `web/api.ts` với hai lần bấm có ý định khác nhau —
 * nghĩa e2e cũ giữ nguyên: hai lần gọi là hai lệnh). `opts.ve`: gửi ĐÚNG vé này (bài chống ghi trùng gửi cùng vé hai lần). `opts.veTrong: true`: không
 * gửi vé (thử giai đoạn 1 "thiếu vé cho qua và đếm" — T14). Đọc (GET) không bao giờ mang vé.
 */
export async function call(cookie, method, path, thanGoc, ip = freshIp(), opts = {}) {
  const headers = { cookie: cookie ?? "", "content-type": "application/json", origin: BASE, "cf-connecting-ip": ip };
  if (opts.ve !== undefined) headers["idempotency-key"] = opts.ve;
  else if (method !== "GET" && !opts.veTrong) headers["idempotency-key"] = randomUUID();
  const body = thanMacDinh(method, path, thanGoc, headers["idempotency-key"], opts.khongBenDatMacDinh === true);
  const r = await fetch(BASE + path, {
    method,
    headers,
    body: body !== undefined && method !== "GET" ? JSON.stringify(body) : undefined,
  });
  // HÀNG RÀO H7 (ADR-0094 A-10): mọi 201 phải có Location = trang nội bộ chỉ chứa id (bắt nốt route 201 ngoài khung thử).
  if (r.status === 201 && !/^\/[a-z0-9-]+(\?[a-z]+=[A-Za-z0-9-]+)?$/.test(r.headers.get("location") ?? "")) {
    throw new Error(`H7: ${method} ${path} trả 201 mà thiếu/sai header Location ("${r.headers.get("location")}")`);
  }
  const setCookie = r.headers.get("set-cookie");
  return { status: r.status, body: await r.json().catch(() => null), cookie: setCookie?.split(";")[0] ?? null, headers: r.headers };
}

/**
 * Khoá THỬ chính thức của Cloudflare Turnstile (https://developers.cloudflare.com/turnstile/troubleshooting/testing/). run.mjs bật
 * Turnstile cho server e2e bằng cặp `siteKey` + `secret` (luôn đạt); token thử `dummyToken` chỉ được chấp nhận bởi các khoá thử.
 * Kiểm thật cần mạng (máy chủ gọi siteverify của Cloudflare) — e2e vốn đã cần mạng.
 */
export const TURNSTILE_TEST = {
  siteKey: "1x00000000000000000000AA",
  secret: "1x0000000000000000000000000000000AA", // luôn đạt
  alwaysFailSecret: "2x0000000000000000000000000000000AA", // luôn hỏng (invalid-input-response)
  alreadySpentSecret: "3x0000000000000000000000000000000AA", // luôn báo "token đã dùng" (timeout-or-duplicate)
  dummyToken: "XXXX.DUMMY.TOKEN.XXXX",
};

/** Đăng nhập kèm token thử để qua Turnstile (server e2e bật Turnstile); server không bật thì trường thừa này bị bỏ qua. */
export function login(phone, pin, ip) {
  return call(null, "POST", "/api/auth/login", { phone, pin, turnstileToken: TURNSTILE_TEST.dummyToken }, ip);
}

const PHIEN_DA_CO = new Map(); // phone → cookie. Luật một máy (ADR-0075): đăng nhập lại cùng tài khoản đá cookie cũ — kịch bản dùng chung MỘT phiên mỗi tài khoản.
/** Cookie phiên của tài khoản test (đăng nhập một lần, dùng lại). Bài cần phiên MỚI (thử đăng nhập, thử bị đá) gọi `login()` hoặc `sessionMoi()`. */
export async function session(account) {
  const co = PHIEN_DA_CO.get(account.phone);
  if (co && (await call(co, "GET", "/api/auth/me")).status === 200) return co;
  return sessionMoi(account);
}
/** Đăng nhập MỚI (cố ý): cookie cũ của tài khoản chịu luật một máy bị đá; cookie mới được nhớ cho các lần `session()` sau. */
export async function sessionMoi(account) {
  if (vuaGhiD1Local) {
    vuaGhiD1Local = false;
    await choMayChuOn();
  }
  let r = await login(account.phone, account.pin);
  if (r.status === 500) {
    // Việc 2.4: in thân (null = máy chủ rơi kết nối, không phải câu trả lời của route) rồi thử lại MỘT lần sau khi máy chủ ổn định.
    console.warn(`⚠ Đăng nhập ${account.phone} trả 500, thân ${JSON.stringify(r.body)} — chờ máy chủ ổn định rồi thử lại một lần`);
    await choMayChuOn();
    r = await login(account.phone, account.pin);
  }
  if (r.status !== 200) throw new Error(`Không đăng nhập được ${account.phone}: ${r.status} ${JSON.stringify(r.body)}`);
  PHIEN_DA_CO.set(account.phone, r.cookie);
  return r.cookie;
}

/**
 * Chạy SQL thẳng vào D1 local của server đang test (giả lập Sheet đổi dữ liệu, thử chốt chặn SQL). Lỗi SQL → reject kèm stderr.
 * Cố ý BẤT ĐỒNG BỘ: bản đồng bộ chặn event loop ~1–2 giây, server đóng kết nối keep-alive trong lúc đó mà fetch không hay
 * → request kế tiếp dùng lại socket đã đóng và gặp ECONNRESET (lỗi chập chờn đã gặp khi chạy e2e).
 */
export async function sql(q) {
  const args = ["wrangler", "d1", "execute", "tourdao-sales-db", "--local", "--command", q];
  if (PERSIST) args.push("--persist-to", PERSIST);
  return (await chayD1Local(args)).stdout;
}

/**
 * Việc 2.4 (kế hoạch 2026-11-15): `wrangler d1 execute --local` mở CÙNG tệp SQLite mà `wrangler dev` đang giữ. Lúc máy chủ đang ghi, lệnh gặp
 * «database is locked: SQLITE_BUSY» (4 lượt GitHub đỏ giả 8–9/11). Đây là tranh chấp khoá: đợi rồi thử lại ĐÚNG câu này, có giới hạn — không chạy lại cả kịch bản.
 * Lỗi khác (sai SQL, vi phạm trigger) ném ngay, không thử lại.
 */
export const D1_BAN_SO_LAN = 5;
export const laLoiKhoaD1 = (chu) => /SQLITE_BUSY|database is locked/i.test(chu);
const choMs = (ms) => new Promise((res) => setTimeout(res, ms));
let vuaGhiD1Local = false; // sessionMoi đọc: vừa có lệnh d1 execute --local ⇒ chờ máy chủ ổn định trước khi đăng nhập
async function chayD1Local(args) {
  for (let lan = 1; ; lan++) {
    try {
      const kq = await execFileAsync("npx", args, { encoding: "utf8" });
      vuaGhiD1Local = true;
      return kq;
    } catch (e) {
      const chu = `${e.stderr ?? ""}${e.stdout ?? ""}`;
      if (lan >= D1_BAN_SO_LAN || !laLoiKhoaD1(chu)) throw new Error(chu);
      const doi = Math.min(200 * 2 ** (lan - 1), 3000); // 200, 400, 800, 1600 ms
      console.warn(`⚠ D1 local đang bị máy chủ giữ khoá (SQLITE_BUSY), đợi ${doi} ms rồi thử lại lần ${lan + 1}/${D1_BAN_SO_LAN}`);
      await choMs(doi);
    }
  }
}

/**
 * Việc 2.4: hai lượt GitHub đỏ «Không đăng nhập được …: 500 null» NGAY SAU khi gieo SQL (lib.mjs `gieoTaiKhoanLai`). Trước khi đăng nhập, chờ máy chủ trả lời
 * ổn định (GET công khai `/api/auth/config` ra 200, trần ~10 giây).
 */
async function choMayChuOn(tranMs = 10_000) {
  const het = Date.now() + tranMs;
  for (;;) {
    try {
      const r = await fetch(`${BASE}/api/auth/config`);
      await r.arrayBuffer().catch(() => null);
      if (r.status === 200) return;
    } catch {
      /* kết nối rơi: thử lại tới hết trần */
    }
    if (Date.now() >= het) return; // hết trần: để lần đăng nhập tự báo lỗi thật
    await choMs(200);
  }
}

/**
 * ADR-0074 điều 1 (Phần B Task 6): đặt hạn ân hạn bảo mật hai lớp (`staff.mfa_grace_until`) của tài khoản theo SĐT — `iso` = chuỗi ISO UTC hoặc null. Dùng để thử
 * "hết ân hạn mà chưa bật → 403". Chỉ dùng trên tài khoản DÙNG MỘT LẦN (gieoTaiKhoanLai): đặt hạn quá khứ cho salesA/salesB làm `session()` của kịch bản khác hỏng.
 */
export async function datHanAnHan(account, iso) {
  await sql(`UPDATE staff SET mfa_grace_until = ${iso === null ? "NULL" : `'${iso}'`} WHERE phone = '${account.phone}'`);
}

/**
 * ADR-0074 điều 4 (Phần C): e2e KHÔNG đọc được hộp thư, và mã sản phẩm KHÔNG có công tắc lộ mã — nên kịch bản lấy mã email bằng cách GIEO một dòng
 * `aut_mfa_email_code` với mã BIẾT TRƯỚC: huỷ mã còn mở của (người, mục đích) rồi chèn dòng mới, băm đúng như máy chủ (`email_hash` = SHA-256 địa chỉ chữ
 * thường, `code_hash` = SHA-256("<staffId>:<id>:<mã>")). Sống 10 phút. Trả id dòng.
 */
export async function gieoMaEmail(staffId, email, code, purpose = "login") {
  const bam = (s) => createHash("sha256").update(s).digest("hex");
  const id = randomBytes(8).toString("hex");
  const at = new Date().toISOString();
  const het = new Date(Date.now() + 600_000).toISOString();
  await sql(
    `UPDATE aut_mfa_email_code SET revoked_at = '${at}', updated_at = '${at}' WHERE staff_id = '${staffId}' AND purpose = '${purpose}' AND used_at IS NULL AND revoked_at IS NULL; ` +
      "INSERT INTO aut_mfa_email_code (id, staff_id, purpose, email_hash, code_hash, created_at, created_by, updated_at, updated_by, expires_at, attempts, used_at, revoked_at) " +
      `VALUES ('${id}', '${staffId}', '${purpose}', '${bam(email.trim().toLowerCase())}', '${bam(`${staffId}:${id}:${code}`)}', '${at}', '${staffId}', '${at}', '${staffId}', '${het}', 0, NULL, NULL);`,
  );
  return id;
}

/**
 * Gieo thẳng một tài khoản vào D1 local tạm bằng `insertStaffSql` (cùng hàm run.mjs gieo tài khoản dùng chung) rồi đăng nhập thật. Trả `{ id, partyId, phone, pin, cookie }`.
 * ADR-0083 điều 1b: API không còn tạo tài khoản LAI (quyền bên ngoài kèm quyền nội bộ); dữ liệu lai cũ vẫn có thể còn (điều 1c), nên ca thử hành vi của nó gieo ở đây.
 * ADR-0185 (kế hoạch K8, K12) — cùng luật `seedStaff` của khung thử:
 *  - Đối tác thuần ⇒ hồ sơ mang vai trò đối tác (`vai`, mặc định Công ty lữ hành);
 *  - tài khoản lai (Đối tác kèm quyền nội bộ — chỉ có một hình dạng hợp lệ) hoặc `kieuCu: true` ⇒ hình dạng KIỂU CŨ dựng bằng đường hợp lệ, không gỡ trigger: vai trò
 *    đối tác → quyền Đối tác → kết thúc vai đó → vai STAFF → các quyền còn lại (trigger lc1c chỉ canh lúc mở quyền Đối tác; LC-1 chỉ canh lúc mở quyền nội bộ khi
 *    hồ sơ đang mở vai bên ngoài). Id ghi vào `TEP_TAI_KHOAN_KIEU_CU` để run.mjs ngưng trước audit-invariants (R-LC-1c đúng là đếm các tài khoản này).
 *    `ghiNgung: false` khi chính kịch bản sửa tài khoản cho đúng (gán vai trò đối tác) — để audit cuối máy thật sự kiểm trạng thái cuối của nó.
 */
export async function gieoTaiKhoanLai(name, permissions, { vai, kieuCu = false, ghiNgung = true } = {}) {
  const { insertStaffSql } = await import("../../scripts/staff-lib.mjs");
  const phone = randomPhone();
  const pin = String(100000 + Math.floor(Math.random() * 900000));
  const coDoiTac = permissions.includes("PARTNER");
  const cu = coDoiTac && (kieuCu || permissions.some((p) => p !== "PARTNER"));
  const dau = cu ? ["PARTNER"] : permissions;
  await sql((await insertStaffSql({ name, phone, pin, permissions: dau, ...(coDoiTac ? { vai: vai ?? VAI_DOI_TAC_MAC_DINH } : {}) })).replace(/\n/g, " "));
  const [row] = await sqlRows(`SELECT id, party_id FROM staff WHERE phone = '${phone}'`);
  if (cu) {
    const { mfaGraceOnCreate } = await import("../../src/modules/staff/rules.ts");
    const at = new Date().toISOString();
    const han = mfaGraceOnCreate(permissions, Date.now()); // ân hạn hai lớp theo bộ quyền ĐẦY ĐỦ, như lô tạo tài khoản lai cũ
    await sql([
      `UPDATE pty_party_role SET valid_to_date = valid_from_date, updated_at = '${at}' WHERE party_id = '${row.party_id}' AND valid_to_date IS NULL;`,
      `INSERT INTO pty_party_role (id, party_id, role_type_code, valid_from_date, created_at, updated_at) VALUES ('${randomUUID()}', '${row.party_id}', 'STAFF', '${vnDate(0)}', '${at}', '${at}');`,
      ...permissions.filter((p) => p !== "PARTNER").map(
        (p) => `INSERT INTO stf_permission (id, staff_id, permission_type_code, valid_from_at, created_at, updated_at) VALUES ('${randomUUID()}', '${row.id}', '${p}', '${at}', '${at}', '${at}');`,
      ),
      `UPDATE staff SET mfa_grace_until = ${han === null ? "NULL" : `'${han}'`} WHERE id = '${row.id}';`,
    ].join(" "));
    if (PERSIST && ghiNgung) appendFileSync(join(PERSIST, TEP_TAI_KHOAN_KIEU_CU), `${row.id}\n`);
  }
  return { id: row.id, partyId: row.party_id, phone, pin, cookie: await session({ phone, pin }) };
}

/**
 * ADR-0185 kế hoạch K12 — MỘT nguồn cho run.mjs (cuối mỗi máy) và kịch bản tự chạy audit-invariants giữa chừng: câu SQL ngưng ĐÚNG các tài khoản kiểu cũ do
 * `gieoTaiKhoanLai` dựng (id ở `TEP_TAI_KHOAN_KIEU_CU` trong thư mục D1 tạm `persist`), kèm kết thúc phiên của chúng như lô ngưng của máy chủ (R-AUT-SESSION-2 cấm
 * phiên sống của tài khoản đã ngưng). KHÔNG ngưng theo điều kiện «vi phạm R-LC-1c»: làm thế che lỗi thật nếu Nền tảng tự sinh tài khoản sai.
 * Trả `{ so, cau }`, hoặc `null` khi chưa có tài khoản nào.
 */
export function cauNgungTaiKhoanKieuCu(persist) {
  const tep = join(persist, TEP_TAI_KHOAN_KIEU_CU);
  if (!existsSync(tep)) return null;
  const ids = [...new Set(readFileSync(tep, "utf8").split("\n").map((s) => s.trim()).filter(Boolean))];
  if (!ids.length) return null;
  const la = ids.filter((id) => !/^[0-9a-f-]{36}$/.test(id));
  if (la.length) throw new Error(`${TEP_TAI_KHOAN_KIEU_CU} có dòng không phải mã tài khoản: ${la.join(", ")}`);
  const ds = ids.map((id) => `'${id}'`).join(", ");
  const at = new Date().toISOString();
  return {
    so: ids.length,
    cau: `UPDATE staff SET active = 0 WHERE id IN (${ds}); UPDATE aut_session SET ended_at = '${at}', end_reason = 'ngung', updated_at = '${at}' WHERE staff_id IN (${ds}) AND ended_at IS NULL;`,
  };
}

/**
 * ADR-0185: đơn ĐÃ XÁC NHẬN của tài khoản giữ quyền Đối tác mà không người hưởng (tài khoản lai, kiểu cũ) chỉ còn là dữ liệu trước ADR-0185 — Gửi đơn nay 409
 * `doi_tac_chua_co_vai_tro`. Dựng như `xacNhanDonCu` của khung thử (tests/audit/harness.mjs): đổi tạm người lập sang tài khoản văn phòng `vanPhong` ({ phone, pin }),
 * xác nhận qua route thật, rồi trả người lập. Chỉ cho kịch bản mà ý bài nằm ở việc SAU khi đơn đã xác nhận; không dùng cho bài thử chính đường xác nhận.
 */
export async function xacNhanDonCu(orderId, nguoiLapId, vanPhong) {
  const [vp] = await sqlRows(`SELECT id FROM staff WHERE phone = '${vanPhong.phone}'`);
  await sql(`UPDATE orders SET staff_id = '${vp.id}' WHERE id = '${orderId}'`);
  try {
    return await call(await session(vanPhong), "POST", `/api/orders/${orderId}/status`, { status: "confirmed" });
  } finally {
    await sql(`UPDATE orders SET staff_id = '${nguoiLapId}' WHERE id = '${orderId}'`);
  }
}

/** Như sql() nhưng trả các dòng kết quả của câu SELECT (wrangler --json). */
export async function sqlRows(q) {
  const args = ["wrangler", "d1", "execute", "tourdao-sales-db", "--local", "--json", "--command", q];
  if (PERSIST) args.push("--persist-to", PERSIST);
  const out = (await chayD1Local(args)).stdout;
  return JSON.parse(out)[0].results;
}

export const randomPhone = () => "09" + String(Math.floor(Math.random() * 1e8)).padStart(8, "0");

/** Ngày (YYYY-MM-DD) theo giờ Việt Nam, cách hôm nay `days` ngày — cùng quy ước với src/shared/vn-date.ts. */
export function vnDate(days = 0) {
  return new Date(Date.now() + 7 * 3600_000 + days * 86400_000).toISOString().slice(0, 10);
}

/**
 * ADR-0096 Đ2 (LC-20, gói A1): lệnh xuất bến chỉ được trong cửa sổ trước giờ khởi hành (chính sách `departureWindowMinutes`, gieo 720 phút). Kịch bản đi tới
 * xuất bến chạy chuyến NGÀY MAI (`vnDate(1)` — luôn ngoài mốc 6 giờ cho giờ đón từ 06:30) nên gọi hàm này ở đầu: Toàn quyền THÊM một dòng chính sách giữ
 * nguyên mọi giá trị đang áp, chỉ mở cửa sổ lên 2880 phút (48 giờ — trần của cột) — đường thật qua route, không chèn SQL. Bảng chỉ thêm, D1 tạm: không khôi
 * phục; kịch bản cần giá trị gieo tự thêm dòng (chinh-sach-dieu-phoi khôi phục ở `finally`). Trả số phút cửa sổ trước khi đổi.
 */
export async function moCuaSoXuatBen48Gio() {
  const toanQuyen = await session(ACCOUNTS.superAdmin);
  const g = await call(toanQuyen, "GET", "/api/van-chuyen/chinh-sach-dieu-phoi");
  if (g.status !== 200) throw new Error(`Không đọc được chính sách điều phối: ${g.status} ${JSON.stringify(g.body)}`);
  const c = g.body.current;
  await new Promise((res) => setTimeout(res, 5)); // valid_from_at duy nhất theo mili-giây
  const r = await call(toanQuyen, "POST", "/api/van-chuyen/chinh-sach-dieu-phoi", {
    minLeadMinutes: c.minLeadMinutes, warnLeadMinutes: c.warnLeadMinutes, restMinutes: c.restMinutes, requireManifest: c.requireManifest,
    proxyBackdateMaxMinutes: c.proxyBackdateMaxMinutes, dutyDayMaxMinutes: c.dutyDayMaxMinutes, tripNoBreakMaxMinutes: c.tripNoBreakMaxMinutes, departureWindowMinutes: 2880, refuseLeadMinutes: c.refuseLeadMinutes, officePhone: c.officePhone,
    acceptWaitMinutes: c.acceptWaitMinutes, autoConfirmTransfer: c.autoConfirmTransfer,
  });
  if (r.status !== 201) throw new Error(`Không mở được cửa sổ xuất bến 48 giờ: ${r.status} ${JSON.stringify(r.body)}`);
  return c.departureWindowMinutes;
}

/**
 * Dịch vụ nhập tay (thân gửi API). TỪ 2026-09-26 máy chủ KHÔNG nhận dịch vụ nhập tay MỚI (chủ dự án: "loại bỏ hoàn toàn dịch vụ nhập tay" — DK-T3-01):
 * chỉ dùng để thử chính luật đó, hoặc gửi lại NGUYÊN dịch vụ nhập tay cũ (kèm `id`) của một đơn dựng bằng `makeLegacyManual`. Đơn thường dùng `catalogService`.
 */
export const manualService = (items, extra = {}) => ({ kind: "manual", name: "Dịch vụ thử", pax: { adult: 1 }, departDate: vnDate(7), items, pickupChoice: chonDonMacDinh(extra), ...extra });

/**
 * Lựa chọn đón MẶC ĐỊNH của dịch vụ dựng sẵn (ADR-0134 Đ2 — cửa xác nhận đòi mỗi dịch vụ chọn Đón / Không đón khớp với lượt đưa đón): có `legs` không rỗng
 * (hoặc thân cũ có `pickupTime` / `pickupPlace`) → "DON", còn lại → "KHONG_DON". `extra.pickupChoice` ghi đè (kể cả `null` = chưa chọn). Kịch bản thêm chặng SAU khi lập nháp mà không gửi lại `legs`
 * thì tự gửi `pickupChoice: "DON"`.
 */
function chonDonMacDinh(extra) {
  if (Array.isArray(extra.legs)) return extra.legs.length > 0 ? "DON" : "KHONG_DON";
  // Thân cũ (không khoá `legs`): hai khoá cũ `pickupTime` / `pickupPlace` có giá trị → máy chủ dựng chặng chiều đi → "DON".
  return extra.pickupTime || extra.pickupPlace ? "DON" : "KHONG_DON";
}

/**
 * Danh mục GIẢ dùng chung (mã `ZE*`, "e2e") — thay dịch vụ nhập tay mặc định của các kịch bản. Tránh `ZT*` (trip.mjs xoá khi dọn), `ZZ*` (catalog.mjs),
 * `ZH*` (dispatch.mjs), `ZVA3`/`ZLD*` (kịch bản Chrome). ZE1 cùng tên/giá với dịch vụ nhập tay mặc định cũ ("Dịch vụ thử", 1 người lớn × 100.000₫) nên
 * mọi khẳng định về tên, số khách, tiền của đơn mặc định giữ nguyên.
 */
export const FAKE_CATALOG = {
  ZE1: { name: "Dịch vụ thử", prices: { adult: 100000, child: 50000 } },
  ZE2: { name: "Dịch vụ thử hai", prices: { adult: 50000 } },
};
const FAKE_AT = "'2026-01-01T00:00:00.000Z'";

/**
 * Chèn/bật lại danh mục giả `ZE*` trên D1 local tạm (UPSERT, `in_sheet = 1`). GỌI Ở ĐẦU MỖI KỊCH BẢN dùng `orderInput()`/`catalogService()`: lib.mjs
 * không được có tác dụng phụ lúc nạp (run.mjs nạp nó TRƯỚC khi có D1), và mỗi lần đồng bộ Sheet thật (catalog.mjs) đặt `in_sheet = 0` cho mọi mã không
 * có trên Sheet → kịch bản chạy SAU catalog.mjs phải tự bật lại. Thiếu bước này: POST /api/orders trả 400 `catalog_unavailable`.
 */
export async function ensureFakeCatalog() {
  const rows = Object.entries(FAKE_CATALOG).map(([code, it], i) => {
    const p = (k) => (it.prices[k] ?? "NULL");
    return `('${code}','${it.name}','perPax',${p("adult")},${p("child")},NULL,NULL,NULL,NULL,NULL,${90 + i},1,${FAKE_AT},${FAKE_AT})`;
  });
  // ADR-0276 Đ1: danh mục giả dùng chung khai RÕ «không cần kiểm vé» (cùng một lệnh ghi với câu chèn danh mục — không thêm lần gọi wrangler) — xem `cauKhaiKhongCanKiemVe`.
  await sql(`INSERT INTO catalog_item (code,name,unit,price_adult,price_child,price_senior,price_infant,note_child,note_senior,note_infant,sheet_row,in_sheet,first_seen_at,updated_at) VALUES ${rows.join(",")}
    ON CONFLICT(code) DO UPDATE SET name = excluded.name, unit = excluded.unit, price_adult = excluded.price_adult, price_child = excluded.price_child, in_sheet = 1; ${cauKhaiKhongCanKiemVe(Object.keys(FAKE_CATALOG))}`);
  await gieoCapNguoiMuaMoi(); // ADR-0250: đơn mặc định có bên đặt người mua mới — cần cấp có mức (run.mjs đã gieo; chạy lẻ một kịch bản thì gieo ở đây)
}

/**
 * ADR-0276 Đ1 (18/12/2026) — MỘT chỗ khai «không cần kiểm vé» GHI RÕ cho dịch vụ mẫu của bộ e2e. Từ ADR-0276 dịch vụ không có dòng cờ nào là «cần»: đơn Đối tác gửi phải chờ người
 * phụ trách duyệt, Thực tập phải gửi kiểm vé, và văn phòng chỉ xác nhận thẳng được khi công tắc «tự xác nhận nội bộ» Bật. Kịch bản cũ viết cho «đơn thường, xác nhận ngay» giữ nghĩa
 * bằng ĐƯỜNG MIỄN: dòng cờ `required = 0` của chính dịch vụ — đúng thứ Quản trị hệ thống gạt ở màn cài đặt kiểm vé, chỉ khác là chèn thẳng. `ensureFakeCatalog` khai sẵn cho danh mục
 * giả dùng chung (ZE*); kịch bản tự gieo mã riêng mà cần đường miễn thì gọi `khaiKhongCanKiemVe("ZXX1", …)` cạnh câu chèn danh mục. Kịch bản kiểm đường MẶC ĐỊNH
 * (tests/e2e/nguoi-phu-trach-duyet-don.mjs) KHÔNG khai. Mốc cố định trong quá khứ nên cờ kịch bản đặt qua API sau đó vẫn thắng; chạy lại không sinh dòng thứ hai (bảng chỉ-thêm).
 * Lưu ý: dòng riêng của dịch vụ thắng dòng nhóm — kịch bản đặt cờ theo NHÓM cho một mã thì đừng khai mã đó ở đây. Không có trong mã chạy thật hay migration.
 */
export const MOC_MIEN_KIEM_VE = "2026-01-01T00:00:00.000Z";
const cauKhaiKhongCanKiemVe = (ma) => {
  const la = ma.filter((m) => !/^[A-Z0-9_]{1,40}$/.test(m));
  if (la.length) throw new Error(`khaiKhongCanKiemVe: mã dịch vụ lạ ${la.join(", ")}`);
  return ma.map((m) => `INSERT INTO ord_service_confirm_flag (id, scope, code, required, valid_from_at, created_at, updated_at) SELECT 'mien-kiem-ve-${m}', 'SERVICE', '${m}', 0, '${MOC_MIEN_KIEM_VE}', '${MOC_MIEN_KIEM_VE}', '${MOC_MIEN_KIEM_VE}' WHERE NOT EXISTS (SELECT 1 FROM ord_service_confirm_flag WHERE scope = 'SERVICE' AND code = '${m}' AND valid_from_at = '${MOC_MIEN_KIEM_VE}');`).join(" ");
};
export async function khaiKhongCanKiemVe(...ma) {
  if (ma.length) await sql(cauKhaiKhongCanKiemVe(ma));
}

/** Dịch vụ DANH MỤC giả ZE1 (theo người): mặc định 1 người lớn × 100.000₫, đủ ngày khởi hành để xác nhận được. `extra` ghi đè (vd `pax`, `unitPrices`, `catalogCode`). */
export const catalogService = (extra = {}) => ({ kind: "catalog", catalogCode: "ZE1", pax: { adult: 1 }, catalogPriceSeen: { ...FAKE_CATALOG.ZE1.prices }, departDate: vnDate(7), pickupChoice: chonDonMacDinh(extra), ...extra });

/**
 * Dựng dịch vụ NHẬP TAY "CŨ" bằng SQL trên D1 local tạm (API không nhận dịch vụ nhập tay mới từ 2026-09-26, nhưng đơn cũ vẫn có trong dữ liệu thật và
 * mọi đường đọc/tính tiền vẫn phải đúng với chúng). `serviceId` phải là dịch vụ danh mục MỘT dòng tiền của đơn `orderId` CÒN NHÁP (trigger 0008 khoá
 * dịch vụ của đơn đã xác nhận). Đổi dịch vụ + dòng của nó thành nhập tay rồi tính lại tiền đơn trong MỘT câu (trigger tiền 0007). Cọc phải ≤ tổng mới.
 */
export async function makeLegacyManual(orderId, serviceId, { name = "Dịch vụ nhập tay cũ", description = "Phí phát sinh", detail = null, quantity = 1, unitPrice = 100000 } = {}) {
  const q = (s) => (s === null ? "NULL" : `'${String(s).replaceAll("'", "''")}'`);
  await sql(`UPDATE order_service SET catalog_code = NULL, unit = 'manual', name = ${q(name)} WHERE id = '${serviceId}' AND order_id = '${orderId}'`);
  await sql(`UPDATE order_item SET catalog_code = NULL, pax_code = NULL, catalog_price = NULL, description = ${q(description)}, detail = ${q(detail)},
    quantity = ${quantity}, unit_price = ${unitPrice}, line_total = ${quantity * unitPrice} WHERE service_id = '${serviceId}' AND order_id = '${orderId}'`);
  const sum = `(SELECT SUM(line_total) FROM order_item WHERE order_id = '${orderId}')`;
  await sql(`UPDATE orders SET subtotal = ${sum}, total = ${sum} - discount, remaining_amount = ${sum} - discount - deposit_amount WHERE id = '${orderId}'`);
}

/**
 * Số điện thoại của người mua mới trong bộ thử (ADR-0250): đầu «039» (khác đầu «09» của `randomPhone` dùng cho tài khoản — trùng số tài khoản thì máy chủ coi là nhân viên, 409).
 * `goc` có thì số suy từ nó (gửi lại cùng vé chống ghi trùng = cùng thân); không có thì ngẫu nhiên.
 */
export const soNguoiMuaMoi = (goc) =>
  "039" + String((goc === undefined ? Math.floor(Math.random() * 1e7) : parseInt(createHash("sha256").update(goc).digest("hex").slice(0, 8), 16)) % 1e7).padStart(7, "0");

/**
 * Tên hồ sơ người mua mới của đơn thử: tên gốc + đuôi theo SỐ (cố định theo số ⇒ gửi lại vẫn khớp hồ sơ cũ). Không có đuôi thì mọi đơn thử tạo hồ sơ CÙNG tên ⇒ số cặp
 * «Cùng họ tên» ở `GET /api/parties/duplicates` tăng theo bình phương, vượt trần 300 (`capNghiTrung`, xếp theo id ngẫu nhiên) và cắt mất cặp kịch bản gop-ho-so cần (đỏ ngẫu nhiên 10/12).
 */
const tenNguoiMuaThu = (goc, so) => `${goc} ${so.slice(-7)}`;

/**
 * ADR-0250 Đ3 — MẶC ĐỊNH MỚI của đơn thử (cùng luật với khung thử `tests/audit/harness.mjs`): `POST /api/orders` mà thân không có CẢ HAI khoá bên đặt ⇒ thêm `newBooker` (người mua
 * mới). Khoá có mặt (kể cả `bookerPartyId: null`) ⇒ giữ nguyên thân; kịch bản cần thân KHÔNG bên đặt thật truyền `opts.khongBenDatMacDinh`. Tài khoản Đối tác: máy chủ ép bên đặt
 * theo tư cách (khoá thêm bị bỏ qua); Đối tác chưa có vai trò đi đường cũ (hồ sơ khách mới). Cần cấp người mua mới đã gieo (run.mjs gieo lúc dựng D1; `ensureFakeCatalog` gieo lại).
 */
function thanMacDinh(method, path, body, ve, khong) {
  if (khong || method !== "POST" || path !== "/api/orders" || body === null || typeof body !== "object" || Array.isArray(body)) return body;
  if ("bookerPartyId" in body || "newBooker" in body) return body;
  const so = soNguoiMuaMoi(ve === undefined ? undefined : `${ve}|${JSON.stringify(body)}`);
  return { ...body, newBooker: { fullName: tenNguoiMuaThu("Người Mua Thử", so), phone: so } };
}

/** ADR-0250: gieo «cấp cho người mua mới» (một cấp gán loại «Khách lẻ», mức 0 % mọi dịch vụ) vào D1 local của máy chủ đang thử — chạy lại không sinh dòng thứ hai. */
export async function gieoCapNguoiMuaMoi() {
  await sql(CAU_GIEO_CAP_NGUOI_MUA_MOI.replace(/\n/g, " "));
}

/**
 * Đơn hợp lệ tối thiểu (một dịch vụ danh mục giả ZE1 — nhớ `await ensureFakeCatalog()`); `extra` ghi đè trường cấp đơn (vd `services`, `discount`).
 * ADR-0250 (mặc định mới): bên đặt là người mua mới (số riêng mỗi lần gọi). `extra.bookerPartyId` hoặc `extra.newBooker` ghi đè; `{ newBooker: undefined }` = thân KHÔNG bên đặt
 * (khoá có nên `call` không thêm, JSON bỏ khoá). Đơn khách lẻ đã xác nhận kiểu cũ: `donKhachLeCu`.
 */
export const orderInput = (extra = {}) => ({
  customerName: "Nguyễn Văn A",
  customerPhone: "0901 234 567",
  services: [catalogService()],
  ...("bookerPartyId" in extra || "newBooker" in extra ? {} : ((so) => ({ newBooker: { fullName: tenNguoiMuaThu("Nguyễn Văn A", so), phone: so } }))(soNguoiMuaMoi())),
  ...extra,
});

/** ADR-0250: bên đặt TẠM khi lập nháp của «đơn khách lẻ kiểu cũ» (cùng luật với `benDungDonCu` của khung thử): tổ chức Công ty lữ hành, mức riêng 100 % — giảm giá tự do của đơn cũ qua trần. */
export const BEN_DUNG_DON_CU = "dddc0000-0000-4000-8000-00000000d0c0";
async function benDungDonCu() {
  const at = "2020-01-01T00:00:00.000Z";
  await sql(`INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) SELECT '${BEN_DUNG_DON_CU}', 'ORGANIZATION', 'Đối tác dựng đơn cũ (e2e)', 1, '${at}', '${at}' WHERE NOT EXISTS (SELECT 1 FROM pty_party WHERE id = '${BEN_DUNG_DON_CU}');
    INSERT INTO pty_organization (party_id, created_at, updated_at) SELECT '${BEN_DUNG_DON_CU}', '${at}', '${at}' WHERE NOT EXISTS (SELECT 1 FROM pty_organization WHERE party_id = '${BEN_DUNG_DON_CU}');
    INSERT INTO pty_party_role (id, party_id, role_type_code, valid_from_date, created_at, updated_at) SELECT 'r-dung-don-cu', '${BEN_DUNG_DON_CU}', 'TRAVEL_AGENCY', '2020-01-01', '${at}', '${at}' WHERE NOT EXISTS (SELECT 1 FROM pty_party_role WHERE id = 'r-dung-don-cu');
    INSERT INTO prc_commission_rule (id, target_party_id, target_role_code, target_tier_code, scope, catalog_code, group_code, kind, rate_bp, per_pax_amount, valid_from_date, valid_to_date, note, created_at, created_by, updated_at, updated_by)
      SELECT 'muc-dung-don-cu', '${BEN_DUNG_DON_CU}', NULL, NULL, 'ALL', NULL, NULL, 'RATE', 10000, NULL, '2020-01-01', NULL, NULL, '${at}', NULL, '${at}', NULL WHERE NOT EXISTS (SELECT 1 FROM prc_commission_rule WHERE id = 'muc-dung-don-cu');`);
  return BEN_DUNG_DON_CU;
}

/**
 * ADR-0250: biến một NHÁP có sẵn thành «ĐƠN KHÁCH LẺ KIỂU CŨ» ĐÃ XÁC NHẬN (như đơn xác nhận trước bản 3 — cùng luật với `xacNhanKhachLeCu` của khung thử): gỡ bên đặt và xác nhận bằng
 * MỘT câu SQL ghi hai dấu 0, rồi `phienKeToan` (nếu có) «Chụp bù». Không vé, không chuyến, không khoản thu đặt cọc, không nhật ký `confirmed`.
 */
/**
 * B3-R19: lúc xác nhận của đơn kiểu cũ dựng bằng SQL = một giây TRƯỚC mốc `R-ORD-BD1` (kiểm dữ liệu cuối e2e không coi là đơn mới thiếu đối tác). Cùng luật với `truocMocBd1` của
 * tests/audit/harness.mjs (khung thử); dùng cả cho «cách dựng thứ hai» (`confirmed_at = ${truocMocBd1("confirmed_at")}`).
 */
export const truocMocBd1 = (duPhong) =>
  `COALESCE(strftime('%Y-%m-%dT%H:%M:%fZ', julianday((SELECT cutoff_at FROM ord_audit_cutoff WHERE code = 'R-ORD-BD1')) - 1.0 / 86400), ${duPhong})`;

const CONG_PHI_CU = "(CASE WHEN subtotal = (SELECT COALESCE(SUM(line_total), 0) FROM order_item WHERE order_id = orders.id AND line_kind = 'SERVICE') THEN (SELECT COALESCE(SUM(line_total), 0) FROM order_item WHERE order_id = orders.id AND line_kind = 'TRANSFER_FEE') ELSE 0 END)";
export async function xacNhanKhachLeCu(id, phienKeToan = null) {
  const at = new Date().toISOString();
  // Gộp bản 4 (ADR-0251, B3-R23): đơn cũ theo LUẬT PHÍ CŨ — dấu phí 0, phí đưa đón nằm trong tổng; nháp đang để phí ngoài tổng (bên đặt tạm là đối tác) thì cộng lại.
  await sql(`UPDATE orders SET booker_party_id = NULL, status = 'confirmed', confirmed_at = ${truocMocBd1(`'${at}'`)}, updated_at = '${at}', booker_partner_snapshot = 0, partner_cash_only = 0,
    transfer_fee_on_booker = 0, subtotal = subtotal + ${CONG_PHI_CU}, total = total + ${CONG_PHI_CU}, remaining_amount = remaining_amount + ${CONG_PHI_CU} WHERE id = '${id}' AND status = 'draft'`);
  if (phienKeToan) {
    const c = await call(phienKeToan, "POST", `/api/orders/${id}/chup-bu`, {});
    if (c.status !== 200 && c.status !== 201) throw new Error(`xacNhanKhachLeCu: chụp bù ${c.status} ${JSON.stringify(c.body)}`);
  }
}

/**
 * ADR-0250: «ĐƠN KHÁCH LẺ KIỂU CŨ» đã xác nhận, lập từ đầu: nháp qua route bằng `phienLap` (không khoá bên đặt trong `extra` ⇒ bên đặt tạm `BEN_DUNG_DON_CU`, giảm giá tự do qua
 * được), rồi `xacNhanKhachLeCu`. CHỈ cho kịch bản kiểm hành vi chỉ còn ở đơn cũ. Trả id đơn.
 */
export async function donKhachLeCu(phienLap, phienKeToan, extra = {}) {
  const ben = "bookerPartyId" in extra || "newBooker" in extra ? {} : { bookerPartyId: await benDungDonCu() };
  const r = await call(phienLap, "POST", "/api/orders", orderInput({ ...ben, ...extra }));
  if (r.status !== 201) throw new Error(`donKhachLeCu: lập nháp ${r.status} ${JSON.stringify(r.body)}`);
  await xacNhanKhachLeCu(r.body.order.id, phienKeToan);
  return r.body.order.id;
}

/** Đợi cho tới khi `dieuKien()` trả `true`, hoặc hết `ms` (mặc định 2000) thì trả `false` — không ném, để bên gọi tự `assert`. */
export async function cho(dieuKien, ms = 2000) {
  const hetHan = Date.now() + ms;
  for (;;) {
    if (dieuKien()) return true;
    if (Date.now() > hetHan) return false;
    await new Promise((r) => setTimeout(r, 20));
  }
}

/**
 * Đọc khung WebSocket (RFC 6455) tăng dần từ các gói TCP đã nhận (máy chủ gửi KHÔNG che — `masked` luôn false ở phía này, nhưng đọc cả cờ
 * `masked` để không đoán). Trả `feed(chunk)` — gọi lại mỗi khi có dữ liệu mới; tự gọi `onFrame({ opcode, payload })` cho MỖI khung đọc đủ
 * (giữ phần dữ liệu còn thiếu ở bộ đệm trong, một khung có thể tới rải trên nhiều gói TCP, hoặc nhiều khung gộp trong một gói).
 */
function docKhungWs(onFrame) {
  let buf = Buffer.alloc(0);
  return function feed(chunk) {
    buf = buf.length ? Buffer.concat([buf, chunk]) : chunk;
    for (;;) {
      if (buf.length < 2) return;
      const opcode = buf[0] & 0x0f;
      const masked = (buf[1] & 0x80) !== 0;
      let len = buf[1] & 0x7f;
      let offset = 2;
      if (len === 126) {
        if (buf.length < 4) return;
        len = buf.readUInt16BE(2);
        offset = 4;
      } else if (len === 127) {
        if (buf.length < 10) return;
        len = Number(buf.readBigUInt64BE(2)); // đủ cho tin Bảng tin (vài trăm byte) — không kỳ vọng khung khổng lồ
        offset = 10;
      }
      let maskKey = null;
      if (masked) {
        if (buf.length < offset + 4) return;
        maskKey = buf.subarray(offset, offset + 4);
        offset += 4;
      }
      if (buf.length < offset + len) return; // khung chưa tới đủ — đợi gói kế
      let payload = buf.subarray(offset, offset + len);
      if (masked) {
        const un = Buffer.alloc(len);
        for (let i = 0; i < len; i++) un[i] = payload[i] ^ maskKey[i % 4];
        payload = un;
      }
      buf = buf.subarray(offset + len);
      onFrame({ opcode, payload });
    }
  };
}

/** Dựng một khung CLIENT→máy chủ (LUÔN che theo RFC 6455) — `opcode` 0x1 (văn bản) hoặc 0x8 (đóng). Chỉ cho payload ngắn (< 65536 byte, đủ dùng ở đây). */
function dungKhungWs(opcode, payload) {
  const mask = randomBytes(4);
  const len = payload.length;
  const head = len < 126 ? Buffer.from([0x80 | opcode, 0x80 | len]) : (() => {
    const h = Buffer.alloc(4);
    h[0] = 0x80 | opcode;
    h[1] = 0x80 | 126;
    h.writeUInt16BE(len, 2);
    return h;
  })();
  const masked = Buffer.alloc(len);
  for (let i = 0; i < len; i++) masked[i] = payload[i] ^ mask[i % 4];
  return Buffer.concat([head, mask, masked]);
}

/**
 * Mở một kết nối Bảng tin (GET /api/bang-tin, ADR-0022) — BẰNG `node:http` + sự kiện `upgrade` + bộ đọc/viết khung tối giản ở trên, KHÔNG
 * dùng `WebSocket` gốc của Node 22. Đã thử `WebSocket` gốc trước (thấy đúng `cookie`/`origin` gửi qua tuỳ chọn `headers`, bắt tay 101 báo
 * ĐÚNG) — nhưng đo bằng khung thô cho thấy máy chủ (`wrangler dev`/Miniflare cục bộ) phát khung ĐÓNG (mã 4003) chỉ ~20ms sau khi RPC
 * `dongCua` chạy (xác nhận bằng `console.log` tạm trong `tram.ts`, đã gỡ), còn sự kiện `close` của `WebSocket` gốc chỉ nổi lên sau
 * ~10 GIÂY (cả khi tự khép đúng khung đóng lại) — một hạn chế của tầng TCP cục bộ (Miniflare), không phải hành vi của mã máy chủ. Đọc
 * KHUNG THÔ (đủ để thấy khung đóng gần như ngay) tránh được độ trễ đó, nên `dong` dưới đây phản ánh đúng KN-2 ("đóng trong < 2 giây").
 * Chỉ dùng khi bắt tay được kỳ vọng THÀNH CÔNG (101) — bắt tay bị từ chối (401/403/426/503, không nâng cấp) dùng `batTay` bên dưới.
 */
export async function moBangTin(cookie, { origin = BASE, headers = {} } = {}) {
  const url = new URL(BASE);
  const req = httpRequest({
    hostname: url.hostname,
    port: url.port || (url.protocol === "https:" ? 443 : 80),
    path: "/api/bang-tin",
    headers: {
      connection: "Upgrade",
      upgrade: "websocket",
      "sec-websocket-version": "13",
      "sec-websocket-key": randomBytes(16).toString("base64"),
      cookie: cookie ?? "",
      origin,
      ...headers,
    },
  });
  req.end();
  const tin = [];
  /** MỌI khung văn bản (0x1) nhận được, dạng chuỗi thô — kể cả tin KHÔNG phải SuKienDon (ca 7, BT-3: "pong" tự động đáp cho "ping" là một khung
   * 0x1 bình thường trên đường truyền — chỉ không tới `webSocketMessage()` của trạm — nhưng `JSON.parse("pong")` ném lỗi nên không vào được
   * `tin`; kịch bản kiểm ping/pong đọc `raw` thay vì `tin`). Không dùng cho ca khác: mọi ca 1–6/8–10 chỉ cần `tin` (khung SuKienDon hợp lệ). */
  const raw = [];
  let hetHieuLuc;
  const dong = new Promise((resolve) => { hetHieuLuc = resolve; });
  const socket = await new Promise((resolve, reject) => {
    req.on("upgrade", (res, sock) => (res.statusCode === 101 ? resolve(sock) : reject(new Error(`Bắt tay Bảng tin: mã ${res.statusCode} (mong đợi 101).`))));
    req.on("response", (res) => reject(new Error(`Bắt tay Bảng tin bị từ chối: ${res.statusCode}.`)));
    req.on("error", (e) => reject(e));
  });
  socket.on("data", docKhungWs(({ opcode, payload }) => {
    if (opcode === 0x1) {
      // văn bản: SuKienDon hợp lệ → `tin`; MỌI khung văn bản (kể cả "pong" tự động, BT-3) → `raw`.
      const text = payload.toString("utf8");
      raw.push(text);
      try {
        tin.push(JSON.parse(text));
      } catch {
        // rác hoặc "pong" — trình duyệt thật cũng bỏ qua ở tầng ứng dụng, không đẩy vào `tin`
      }
    } else if (opcode === 0x8) {
      const code = payload.length >= 2 ? payload.readUInt16BE(0) : 1005;
      const reason = payload.length > 2 ? payload.subarray(2).toString("utf8") : "";
      hetHieuLuc({ code, reason });
      try {
        socket.end(); // khép hai chiều cho gọn — không cần đợi máy chủ hoàn tất TCP mới coi là "đã đóng" (xem chú thích trên)
      } catch {
        // đã đóng
      }
    }
  }));
  socket.on("error", () => {}); // ECONNRESET sau khi tự end() ở trên là bình thường, không phải lỗi kịch bản
  return {
    tin,
    raw,
    dong,
    gui: (text) => socket.write(dungKhungWs(0x1, Buffer.from(text, "utf8"))),
    dongLai: () => {
      try {
        socket.write(dungKhungWs(0x8, Buffer.alloc(0)));
        socket.end();
      } catch {
        // đã đóng
      }
    },
    /** Đợi tới khi `dieuKien(tin)` đúng hoặc hết `ms`. */
    cho: (dieuKien, ms = 2000) => cho(() => dieuKien(tin), ms),
  };
}

/**
 * Bắt tay Bảng tin bị TỪ CHỐI (không nâng cấp lên WebSocket) — trả mã HTTP (401/403/426/503). Dùng `node:http` thẳng (KHÔNG `fetch`):
 * `fetch`/undici cấm gửi header `Upgrade` (coi là "forbidden header", ném `InvalidArgumentError: invalid upgrade header`) — cần header
 * đó để thử ca có `Upgrade: websocket` nhưng vẫn bị chặn TRƯỚC khi nâng cấp (vd 503 lúc bảo trì). Máy chủ trả lỗi trước khi mở khung
 * WebSocket nên chỉ cần đọc `response`, không cần đọc `upgrade` (bắt tay THÀNH CÔNG dùng `moBangTin` ở trên, không dùng hàm này).
 */
export function batTay(cookie, headers = {}) {
  const url = new URL(BASE);
  return new Promise((resolve, reject) => {
    const req = httpRequest({ hostname: url.hostname, port: url.port || 80, path: "/api/bang-tin", headers: { cookie: cookie ?? "", ...headers } });
    req.on("response", (res) => {
      res.resume(); // xả thân phản hồi để socket được tái dùng/đóng gọn gàng, không cần đọc nội dung
      resolve(res.statusCode);
    });
    req.on("upgrade", (res) => {
      res.resume();
      resolve(res.statusCode); // không mong đợi (hàm này chỉ dùng cho ca bị từ chối) — vẫn trả mã cho bên gọi tự assert
    });
    req.on("error", reject);
    req.end();
  });
}
