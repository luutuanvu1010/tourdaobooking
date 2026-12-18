// Khung thử phá: nạp CẢ ứng dụng (src/index.ts: router + mọi module) bằng esbuild, chạy trên D1 giả = SQLite thật (node:sqlite) với schema dựng
// từ migrations/*.sql. Không mạng, không Turnstile (thiếu TURNSTILE_SECRET_KEY = tắt), không đụng D1 local/remote.
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import * as esbuild from "esbuild";
import { mfaGraceOnCreate } from "../../src/modules/staff/rules.ts";
import { isExternalPermission } from "../../src/shared/permissions.ts";
import { KHONG_CHAM_DON, MIEN_CONG_DON_DA_XOA, ROUTE_CHI_DOC, TRA_DON_CON_LO, TRA_MA_DON } from "./thung-rac-route-ghi-ds.mjs";
import { CAU_GIEO_CAP_NGUOI_MUA_MOI } from "./gieo-cap-mua-moi.mjs";

export const ROOT = process.env.AUDIT_ROOT ?? new URL("../../", import.meta.url).pathname;
const MIG = `${ROOT}/migrations/`;

/** Dựng THẲNG một CSDL mới từ migrations/*.sql (chậm: ~0,4–1 giây cho ~150 tệp). Chỉ dùng để dựng bản mẫu, và cho bài khoá bản mẫu so với nó. */
/**
 * ADR-0250, phán quyết B3-R19: lúc xác nhận của «đơn khách lẻ kiểu cũ» dựng bằng SQL = MỘT GIÂY TRƯỚC mốc `R-ORD-BD1` (đúng nghĩa «đơn xác nhận trước bản 3»), để kiểm dữ liệu
 * R-ORD-BD1 không coi đơn dựng là đơn mới thiếu đối tác. Không có mốc (CSDL dựng trước 0225) ⇒ `duPhong` (biểu thức SQL). Dùng cho CẢ «cách dựng thứ hai» (xác nhận qua route rồi
 * SQL gỡ bên đặt, hai dấu về 0): ghi `confirmed_at = ${truocMocBd1("confirmed_at")}` cùng câu.
 */
export const truocMocBd1 = (duPhong) =>
  `COALESCE(strftime('%Y-%m-%dT%H:%M:%fZ', julianday((SELECT cutoff_at FROM ord_audit_cutoff WHERE code = 'R-ORD-BD1')) - 1.0 / 86400), ${duPhong})`;

export function dungTuMigration(duongDan = ":memory:") {
  const db = new DatabaseSync(duongDan);
  db.exec("PRAGMA journal_mode = MEMORY; PRAGMA synchronous = OFF; PRAGMA foreign_keys = ON");
  for (const f of readdirSync(MIG).filter((f) => f.endsWith(".sql")).sort()) db.exec(readFileSync(MIG + f, "utf8"));
  coDinhMocCongTacTuXacNhan(db);
  return db;
}

/**
 * CHỈ CSDL thử (ADR-0276, 18/12/2026). Migration 0119 gieo dòng công tắc «nhân viên nội bộ tự xác nhận» (Bật) với `valid_from_at` = GIỜ THẬT lúc áp migration; trên bản chạy thật giờ đó
 * luôn nằm trong quá khứ. Ở khung thử, giờ đó là lúc DỰNG BẢN MẪU, nên bài chạy ĐỒNG HỒ GIẢ (đứng yên ở «bây giờ» ngay trước khi dựng, hay lùi về một ngày cũ) đọc ra «chưa có dòng» ⇒ Tắt.
 * Trước ADR-0276 điều đó vô hại (công tắc chỉ đọc khi người lập tự quyết đơn đang chờ); từ ADR-0276 Đ2 mọi lần văn phòng xác nhận thẳng đơn theo mặc định đều đọc công tắc, nên kết quả bài
 * sẽ tuỳ tiến trình nào dựng bản mẫu trước (đã thấy: src/modules/van-chuyen/tu-choi.test.ts đỏ khi tự dựng bản mẫu). Hàm này đưa mốc của ĐÚNG dòng gieo đó về một mốc cố định trong quá khứ
 * — như trên bản chạy thật — bằng cách gỡ trigger chống sửa, sửa một cột của một dòng, rồi dựng lại NGUYÊN VĂN trigger (đọc từ sqlite_master). Không đổi giá trị công tắc, không thêm dòng;
 * bài muốn Tắt vẫn thêm dòng mới như trước. CSDL chưa có bảng (dựng dở) thì bỏ qua.
 */
export const MOC_CONG_TAC_TU_XAC_NHAN = "2026-01-01T00:00:00.000Z";
function coDinhMocCongTacTuXacNhan(db) {
  const t = db.prepare("SELECT sql FROM sqlite_master WHERE type = 'trigger' AND name = 'ord_confirm_policy_no_update'").get();
  if (!t) return;
  db.exec("DROP TRIGGER ord_confirm_policy_no_update");
  db.prepare("UPDATE ord_confirm_policy SET valid_from_at = ? WHERE id = 'gieo-0119'").run(MOC_CONG_TAC_TU_XAC_NHAN);
  db.exec(t.sql);
}

// Việc 2.5 (kế hoạch 2026-11-15): áp migration chiếm gần hết thời gian của mỗi `world()` (~0,8 giây). Dựng bản mẫu MỘT lần mỗi tiến trình (lần gọi
// openDb đầu tiên), mỗi lần sau sao chép tệp mẫu (~10 ms). Thư mục tạm dọn khi tiến trình thoát. Mỗi CSDL vẫn là một tệp riêng ⇒ độc lập như `:memory:` cũ
// (bài khoá: src/khung-thu-ban-mau.test.ts).
let thuMucTam = null;
let tepMau = null;
let soBan = 0;
// Rút lượt kiểm 25/11/2026: hơn 400 tệp kiểm dùng khung này, mỗi tệp một tiến trình tự dựng bản mẫu (~1,5 giây trên máy GitHub, ~10 phút máy mỗi lượt).
// Nay các tiến trình trên CÙNG MÁY dùng chung một tệp mẫu đặt theo DẤU NỘI DUNG (băm mọi migration theo thứ tự + mã hàm dungTuMigration + phiên bản SQLite):
// đổi một migration là ra tên khác, không bao giờ dùng mẫu cũ. Tệp mẫu ghi ra tên tạm riêng rồi đổi tên (nguyên tử) — tiến trình chết giữa chừng không để lại
// mẫu dở; hai tiến trình cùng dựng thì cùng ra một nội dung. Mẫu chỉ được CHÉP, không bao giờ mở để ghi.
// Sự cố 26/11/2026: migration 0030 gieo hồ sơ công ty chủ với valid_from_date = date('now', '+7 hours') (ngày VN LÚC DỰNG) ⇒ tệp mẫu dựng hôm qua
// mang ngày hôm qua, dùng lại hôm nay làm đỏ src/khung-thu-ban-mau.test.ts và «đổi lại trong cùng ngày» của cong-ty-chu.test.ts (vai cũ 25, vai mới 26).
// Nên dấu nội dung gồm cả NGÀY VN theo ĐỒNG HỒ SQLITE (đúng đồng hồ migration dùng; Date của JS có thể bị bài giả lập giờ đổi).
function ngayVnCuaSqlite() {
  const db = new DatabaseSync(":memory:");
  try {
    return db.prepare("SELECT date('now', '+7 hours') AS d").get().d;
  } finally {
    db.close();
  }
}
function dauNoiDung(ngayVn) {
  const h = createHash("sha256");
  h.update(process.versions.sqlite ?? "");
  h.update(`\0ngay-vn:${ngayVn}\0`);
  h.update(dungTuMigration.toString());
  for (const f of readdirSync(MIG).filter((f) => f.endsWith(".sql")).sort()) h.update(`\0${f}\0`).update(readFileSync(MIG + f));
  return h.digest("hex").slice(0, 32);
}
function banMau() {
  if (tepMau) return tepMau;
  thuMucTam = mkdtempSync(join(tmpdir(), "tourdao-khung-thu-"));
  process.on("exit", () => {
    try {
      rmSync(thuMucTam, { recursive: true, force: true });
    } catch {
      /* thoát rồi: không làm gì thêm được */
    }
  });
  const chung = join(tmpdir(), "tourdao-khung-thu-mau");
  mkdirSync(chung, { recursive: true });
  const ngayVn = ngayVnCuaSqlite();
  const p = join(chung, `${dauNoiDung(ngayVn)}.sqlite`);
  if (!existsSync(p)) {
    const tam = join(thuMucTam, "mau-dang-dung.sqlite");
    dungTuMigration(tam).close();
    // Dựng vắt qua nửa đêm VN: nội dung mang ngày mới nhưng tên theo ngày cũ ⇒ không chia sẻ, chỉ tiến trình này dùng.
    if (ngayVnCuaSqlite() !== ngayVn) return (tepMau = tam);
    renameSync(tam, p);
  }
  tepMau = p;
  // Mỗi ngày một tệp mẫu (~4 MB): xoá tệp mẫu khác cũ hơn 2 ngày (tiến trình đang dùng tệp đó đã chép xong từ lâu).
  for (const f of readdirSync(chung)) {
    const q = join(chung, f);
    try {
      if (q !== p && Date.now() - statSync(q).mtimeMs > 2 * 86400e3) rmSync(q, { force: true });
    } catch {
      /* tiến trình khác vừa xoá: bỏ qua */
    }
  }
  return tepMau;
}

export function openDb() {
  const mau = banMau();
  const dich = join(thuMucTam, `db-${++soBan}.sqlite`);
  copyFileSync(mau, dich);
  const db = new DatabaseSync(dich);
  db.exec("PRAGMA journal_mode = MEMORY; PRAGMA synchronous = OFF; PRAGMA foreign_keys = ON");
  // Bỏ tên tệp ngay sau khi mở: kết nối giữ tệp tới khi đóng / tiến trình thoát, thư mục tạm không phình theo số world (mỗi bản ~3 MB). Nhật ký ghi
  // trong bộ nhớ (journal_mode = MEMORY) nên SQLite không cần tạo tệp cạnh tên đã xoá.
  rmSync(dich, { force: true });
  return db;
}

// src/index.ts export lớp Durable Object `BangTin` (Bảng tin, ADR-0022) — lớp đó import "cloudflare:workers", mô-đun chỉ có trong runtime Worker. Trỏ nó
// về một lớp giả rỗng cạnh tệp này (đường dẫn theo CHÍNH tệp này, không theo ROOT — AUDIT_ROOT có thể trỏ nơi khác). Khung thử không có binding
// BANG_TIN nên trạm không bao giờ được dựng; `baoThayDoi`/`dongBangTin` của gốc lắp ráp thấy vắng binding là thôi (DP-3).
const CLOUDFLARE_WORKERS_GIA = new URL("./cloudflare-workers-gia.mjs", import.meta.url).pathname;
const cloudflareWorkersGia = {
  name: "cloudflare-workers-gia",
  setup(b) {
    b.onResolve({ filter: /^cloudflare:workers$/ }, () => ({ path: CLOUDFLARE_WORKERS_GIA }));
  },
};

async function bundle(entry) {
  const built = await esbuild.build({
    stdin: { contents: entry, resolveDir: `${ROOT}/src`, loader: "ts" },
    bundle: true, format: "esm", platform: "neutral", target: "es2022", write: false, logLevel: "silent",
    plugins: [cloudflareWorkersGia],
  });
  // Tên ngắn cho khối mã gói: thiếu dòng này, MỖI khung dấu vết lỗi chép cả URL data: ~4,5 MB — một lỗi chưa bắt in dòng nhật ký hàng chục MB, máy chạy
  // GitHub nghẽn và «npm test» treo tới hết giờ (sự cố 2026-11-07). Bài giữ: src/khung-thu-dau-vet-ngan.test.ts.
  const ma = `${built.outputFiles[0].text}\n//# sourceURL=khung-thu-app.mjs\n`;
  return import(`data:text/javascript;base64,${Buffer.from(ma).toString("base64")}`);
}
// listAll: bộ lọc thao tác im lặng (ADR-0038) chỉ kiểm được ở tầng truy vấn — trang Nhật ký nay chỉ Toàn quyền gọi được.
export const app = (await bundle(
  'export { default, taoAppChoKhungThu } from "./index"; export { createSessionToken } from "./modules/auth/session"; export { listAll } from "./modules/audit/repository"; export { xoaBoNhoVanNghia } from "./modules/tro-ly/van-nghia";' +
    ' export { isSingleDevice } from "./modules/auth/session-ledger"; export { accountRoleCodesOf, getActiveStaff } from "./modules/staff"; export { docTapNhieuMay } from "./modules/auth";' +
    ' export { chuyenChoTinTheoId, dongBoChuyenChoDon, suKienTheoYeuCau } from "./modules/van-chuyen"; export { cauDatCocKhiXacNhan, tienDonVe, nhacHanTraSau, doiTacTuGhiDuoc } from "./modules/billing"; export { dongChuyenTheoId } from "./modules/thongbao";' +
    ' export { vuongXoaHoSo, cauGacXoaHoSo, vuongXoaTaiKhoan, cauGacXoaTaiKhoan } from "./index";' +
    ' export { syncCatalog } from "./modules/catalog/service"; export { auditStatement } from "./modules/audit"; export { giaDaiLyNhieuDon, phanThuongMaiCuaDon } from "./modules/orders"; export { donPhieuDangKy } from "./modules/dang-ky"; export { lamMoiBanDungThu, lamMoiNeuDenMoc } from "./ban-dung-thu";', // ADR-0186: bài src/tac-nhan-tu-dong.test.ts gọi thẳng hàm lệnh đồng bộ và hàm dựng câu nhật ký; ADR-0182: src/cong-no-dai-ly.test.ts so giá đại lý đọc nhiều đơn với từng đơn; ADR-0208 Đ8: src/modules/dang-ky/don-phieu.test.ts gọi thẳng hàm lệnh của tác nhân dọn phiếu; ADR-0246 Đ1: src/khoan-nop-dai-ly.test.ts gọi thẳng doiTacTuGhiDuoc
));

const isRead = (sql) => /^\s*(SELECT|WITH|PRAGMA|EXPLAIN)\b/i.test(sql);

/**
 * GIỚI HẠN MẪU LIKE CỦA D1 THẬT: mẫu LIKE/GLOB dài hơn 50 BYTE (UTF-8, tính cả hai dấu `%` và các dấu `\` thoát) bị D1 từ chối với
 * "LIKE or GLOB pattern too complex" ⇒ route trả 500. `node:sqlite` không có giới hạn này nên khung thử từng không thấy lỗi (chữ tìm có dấu tiếng Việt
 * 17 chữ là đủ vượt: mỗi chữ 3 byte). Hàm này tìm các tham số đứng ngay sau `LIKE`/`GLOB` (kể cả dạng `LIKE '%' || ?N || '%'`) rồi ném đúng lỗi của D1.
 * Chỉ nhận ra tham số đứng trần hoặc kẹp `'%' || ?N || '%'`; mẫu dựng bằng biểu thức khác thì không bắt được (chưa gặp trong mã).
 */
export const GIOI_HAN_MAU_LIKE_BYTE = 50;
const doByte = new TextEncoder();
export function kiemMauLike(sql, args) {
  const thuan = sql.replace(/'%'/g, "§").replace(/'(?:[^']|'')*'/g, "''");
  let lonNhat = 0;
  for (const m of thuan.matchAll(/\b(?:LIKE|GLOB)\s+(§\s*\|\|\s*)?\?(\d*)(\s*\|\|\s*§)?|\?(\d*)/gi)) {
    const dauSo = m[1] !== undefined || m[2] !== undefined ? m[2] : m[4];
    const so = dauSo ? Number(dauSo) : ++lonNhat;
    lonNhat = Math.max(lonNhat, so);
    if (m[0][0] === "?") continue; // tham số thường, không đứng sau LIKE/GLOB
    const v = args[so - 1];
    if (typeof v !== "string") continue;
    const byte = doByte.encode(v).length + (m[1] !== undefined ? 2 : 0);
    if (byte > GIOI_HAN_MAU_LIKE_BYTE) throw new Error(`D1_ERROR: LIKE or GLOB pattern too complex: SQLITE_ERROR (mẫu ${byte} byte, tối đa ${GIOI_HAN_MAU_LIKE_BYTE})`);
  }
}
/**
 * D1 giả = SQLite thật. CHẾ ĐỘ NGHIÊM (ADR-0094, kế hoạch L4a — bật mặc định, không tắt được): `batch` TỪ CHỐI mọi câu không do CHÍNH D1 giả này tạo
 * (`prepare`/`bind`). D1 thật không nhận câu bọc của bộ bọc lớp vé (src/shared/lan-gui-boc.ts) — thiếu chế độ này, lỗi "quên gỡ bọc" chỉ lộ trên D1 thật.
 * `moc.truocTraVe` (CHỈ khung thử): gọi và chờ trước câu tra vé (`… FROM lg_lan_gui WHERE staff_id …`) — rào cho ca gửi đồng thời (L5 ca c, e).
 * `moc.truocLo(stmts)` (CHỈ khung thử): gọi và chờ NGAY TRƯỚC khi một `batch` bắt đầu — giả một người khác vừa đổi dữ liệu giữa lúc route đọc và lúc ghi (NT-A5-20, "thua cổng").
 */
export function fakeD1(sqlite, moc = {}) {
  const cuaToi = new WeakSet();
  const laTraVe = (sql) => /FROM lg_lan_gui WHERE staff_id/.test(sql);
  // Mọi câu đi qua đây trước khi chạy: mẫu LIKE quá 50 byte thì ném lỗi như D1 thật (xem kiemMauLike).
  const chuanBi = (sql, args) => (kiemMauLike(sql, args), sqlite.prepare(sql));
  const stmt = (sql, args = []) => {
    const s = {
    sql, args,
    bind: (...a) => stmt(sql, a),
    first: async (col) => { if (moc.truocTraVe && laTraVe(sql)) await moc.truocTraVe(); const r = chuanBi(sql, args).get(...args); return r ? (col ? r[col] : { ...r }) : null; },
    all: async () => ({ results: chuanBi(sql, args).all(...args).map((r) => ({ ...r })), meta: {} }),
    raw: async () => chuanBi(sql, args).all(...args).map((r) => Object.values(r)),
    run: async () => ({ results: [], meta: { changes: Number(chuanBi(sql, args).run(...args).changes) } }),
    };
    cuaToi.add(s);
    return s;
  };
  // Câu ghi có RETURNING trả dòng trong `results` như D1 thật (lô đăng nhập đọc mã phiên vừa bị thay — ADR-0075 điều 6).
  const exec1 = (s) => {
    if (isRead(s.sql)) return { results: chuanBi(s.sql, s.args).all(...s.args).map((r) => ({ ...r })), meta: { changes: 0 } };
    if (/\bRETURNING\b/i.test(s.sql)) { const rows = chuanBi(s.sql, s.args).all(...s.args).map((r) => ({ ...r })); return { results: rows, meta: { changes: rows.length } }; }
    return { results: [], meta: { changes: Number(chuanBi(s.sql, s.args).run(...s.args).changes) } };
  };
  return {
    prepare: (sql) => stmt(sql),
    batch: async (stmts) => {
      const la = stmts.findIndex((s) => !cuaToi.has(s));
      if (la !== -1) throw new Error(`fakeD1 nghiêm: câu thứ ${la} của lô không do D1 này tạo (quên gỡ bọc?)`);
      if (moc.truocLo) await moc.truocLo(stmts);
      sqlite.exec("BEGIN");
      try { const out = stmts.map(exec1); sqlite.exec("COMMIT"); return out; } catch (e) { sqlite.exec("ROLLBACK"); throw e; }
    },
    exec: async (sql) => { sqlite.exec(sql); return { count: 1 }; },
  };
}

export const SECRET = "a".repeat(48);
/**
 * Mọi route ghi KHÔNG qua cổng đơn đã xoá (hai danh sách của thung-rac-route-ghi-ds.mjs): [route, mẫu đường dẫn], route ít tham số đứng trước — đường dẫn khớp route cụ thể nhất.
 * Route «qua cổng» không nằm ở hai danh sách nên không khớp.
 */
const ROUTE_KHONG_QUA_CONG = Object.keys({ ...KHONG_CHAM_DON, ...MIEN_CONG_DON_DA_XOA })
  .sort((a, b) => a.split(":").length - b.split(":").length)
  .map((k) => [k, new RegExp(`^${k.replace(/:\w+/g, "[^/ ]+")}$`)]);
const MA_DON_THAT = /TD-\d{8}-\d{4}/g;
/** HÀNG RÀO H8 (ADR-0238 Đ1; xem cuối thung-rac-route-ghi-ds.mjs): route ghi không qua cổng trả mã đơn dạng thật mà lời gọi không gửi lên, và chưa khai tên ⇒ câu lỗi; còn lại null. */
export function loiTraMaDon(method, path, guiLen, text) {
  if (method === "GET") return null;
  const la = (text.match(MA_DON_THAT) ?? []).find((ma) => !guiLen.includes(ma));
  if (la === undefined) return null;
  const k = ROUTE_KHONG_QUA_CONG.find(([, mau]) => mau.test(`${method} ${path.split("?")[0]}`))?.[0];
  if (k === undefined || k in TRA_MA_DON || k in TRA_DON_CON_LO || ROUTE_CHI_DOC.includes(k)) return null;
  return `H8: ${k} trả mã đơn (${la}) mà chưa khai — đơn ĐÃ XOÁ có lộ ở thân này không? Đọc mã rồi khai ở TRA_MA_DON kèm lý do (tests/audit/thung-rac-route-ghi-ds.mjs)`;
}
/** `Location` hợp lệ của route tạo (ADR-0094 A-10): `/trang` hoặc `/trang?khoa=<id>` — cùng mẫu `ketQuaDeLuu` (src/shared/lan-gui-luat.ts). */
export const LOCATION_HOP_LE = /^\/[a-z0-9-]+(\?[a-z]+=[A-Za-z0-9-]+)?$/;
/** Khoá HMAC GIẢ của lớp vé (ADR-0094 đ4) — khác SESSION_SECRET; thiếu thì mọi API của khung thử trả 500 (T15). */
export const LAN_GUI_SECRET_GIA = "l".repeat(48);
const NOW = "2026-09-01T00:00:00.000Z";

/** Vai trò đối tác mặc định khi bài gieo tài khoản giữ PARTNER mà không nói vai (ADR-0185 Đ2: trigger lc1c đòi hồ sơ mang vai trò đối tác). Công ty lữ hành: «Có sẵn», được hưởng. */
export const VAI_DOI_TAC_MAC_DINH = "TRAVEL_AGENCY";
const NGAY_VAI = "2026-01-01";
/** Ngày của dòng vai trò đối tác ĐÃ KẾT THÚC trong hình dạng kiểu cũ — trước `NGAY_VAI` để bài tự mở lại vai trò đối tác cho hồ sơ đó (từ `NGAY_VAI`) không chồng lấn. */
const NGAY_VAI_CU = "2025-01-01";

/**
 * Gieo tài khoản có hồ sơ + quyền.
 * ADR-0185 Đ2 (trigger `lc1c_stf_permission_partner_needs_role`): tài khoản giữ PARTNER phải có hồ sơ mang vai trò đối tác. `vai` (mã vai trò hồ sơ) chèn TRƯỚC quyền,
 * dòng vai có id `r-<id>` từ `NGAY_VAI`; vắng mà có PARTNER thì dùng `VAI_DOI_TAC_MAC_DINH` — hồ sơ thành bên đặt máy chủ ép, đơn có người hưởng. Bài cần LOẠI khác
 * cho chính hồ sơ này truyền qua `vai`, đừng chèn thêm sau (hồ sơ mở hai vai trò đối tác: đổi hoa hồng, hoặc chồng lấn khi cùng loại).
 * Hình dạng KIỂU CŨ (dữ liệu còn trên bản thật: tài khoản giữ PARTNER mà hồ sơ không mở vai trò đối tác — cổng ADR-0185 Đ1, R-LC-1c): mở vai trò đối tác cũ
 * (`r-<id>-cu`), mở PARTNER, KẾT THÚC vai trò đó, gắn vai STAFF như lô tạo tài khoản kiểu cũ, rồi mới mở các quyền còn lại. Không gỡ trigger, không mở lại dòng
 * quyền bằng UPDATE (LC-1 chỉ canh lúc mở quyền nội bộ khi hồ sơ đang mở vai bên ngoài). Dựng khi `kieuCu: true` (tài khoản chỉ giữ quyền bên ngoài: bài tự chọn),
 * và LUÔN dựng cho tài khoản lai — PARTNER cùng một quyền nội bộ (ADR-0083 1c: chỉ còn trong dữ liệu cũ, không có hình dạng hợp lệ nào khác).
 */
export function seedStaff(sqlite, { id, phone, name, perms, vai, kieuCu }) {
  const giuDoiTac = perms.includes("PARTNER");
  const lai = giuDoiTac && perms.some((p) => !isExternalPermission(p));
  if (kieuCu && !giuDoiTac) throw new Error("seedStaff({ kieuCu }): chỉ dùng cho tài khoản giữ PARTNER");
  if (lai && (vai !== undefined || kieuCu === false)) throw new Error("seedStaff: tài khoản lai (PARTNER + quyền nội bộ) chỉ dựng được theo hình dạng kiểu cũ — bỏ `vai` / `kieuCu: false`");
  const cu = kieuCu === true || lai;
  if (cu && vai !== undefined) throw new Error("seedStaff: hình dạng kiểu cũ không đi cùng `vai`");
  sqlite.exec(`INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES ('pty-${id}', 'PERSON', '${name}', 1, '${NOW}', '${NOW}')`);
  sqlite.exec(`INSERT INTO pty_person (party_id, given_name, created_at, updated_at) VALUES ('pty-${id}', '${name}', '${NOW}', '${NOW}')`);
  const moVai = (rid, code, tuNgay) =>
    sqlite.exec(`INSERT INTO pty_party_role (id, party_id, role_type_code, location_id, valid_from_date, created_at, updated_at) VALUES ('${rid}', 'pty-${id}', '${code}', NULL, '${tuNgay}', '${NOW}', '${NOW}')`);
  const moQuyen = (p) => sqlite.exec(`INSERT INTO stf_permission (id, staff_id, permission_type_code, valid_from_at, created_at, updated_at) VALUES ('${id}-${p}', '${id}', '${p}', '${NOW}', '${NOW}', '${NOW}')`);
  if (cu) {
    moVai(`r-${id}-cu`, VAI_DOI_TAC_MAC_DINH, NGAY_VAI_CU);
  } else if (vai ?? giuDoiTac) {
    moVai(`r-${id}`, vai ?? VAI_DOI_TAC_MAC_DINH, NGAY_VAI);
  }
  sqlite.exec(`INSERT INTO staff (id, full_name, phone, pin_hash, role, active, created_at, party_id) VALUES ('${id}', '', '${phone}', 'x', 'sales', 1, '${NOW}', 'pty-${id}')`);
  if (cu) {
    moQuyen("PARTNER");
    sqlite.exec(`UPDATE pty_party_role SET valid_to_date = '${NGAY_VAI_CU}', updated_at = '${NOW}' WHERE id = 'r-${id}-cu'`);
    moVai(`r-${id}-staff`, "STAFF", NGAY_VAI);
    for (const p of perms) if (p !== "PARTNER") moQuyen(p);
  } else {
    for (const p of perms) moQuyen(p);
  }
  // ADR-0074 điều 1: tài khoản nội bộ có hạn ân hạn bảo mật hai lớp như lô tạo tài khoản thật (CÙNG hàm mfaGraceOnCreate) — tính từ giờ THẬT (không
  // từ NOW giả ở trên, kẻo hạn đã qua và cổng lớp hai chặn đăng nhập PIN của mọi bài). Bài kiểm cổng tự đặt lại cột này.
  const grace = mfaGraceOnCreate(perms, Date.now());
  if (grace) sqlite.prepare("UPDATE staff SET mfa_grace_until = ? WHERE id = ?").run(grace, id);
}

/**
 * ADR-0276 Đ1 — MỘT chỗ khai «không cần kiểm vé» GHI RÕ cho dịch vụ mẫu của khung thử. Từ ADR-0276 dịch vụ không có dòng cờ nào là «cần» (đơn phải được người phụ trách duyệt), nên bài
 * cũ muốn giữ nghĩa «đơn thường, xác nhận ngay» phải đi ĐƯỜNG MIỄN: dòng cờ `required = 0` của chính dịch vụ, đúng thứ Quản trị hệ thống gạt ở màn cài đặt kiểm vé (chỉ khác là chèn thẳng).
 * Gọi ở chỗ gieo danh mục của khung / bài; bài kiểm đường mặc định (đơn chờ duyệt) thì KHÔNG gọi. Mốc cố định trong quá khứ nên dòng bài tự đặt sau đó (`datCo`, route cài đặt) thắng.
 * Lưu ý: dòng riêng của dịch vụ thắng dòng nhóm — bài đặt cờ theo NHÓM cho dịch vụ này thì đừng khai ở đây. Chạy lại không sinh dòng thứ hai. Không có trong mã chạy thật hay migration.
 */
export const MOC_MIEN_KIEM_VE = "2026-01-01T00:00:00.000Z";
export function khaiKhongCanKiemVe(sqlite, ...ma) {
  const them = sqlite.prepare(
    "INSERT INTO ord_service_confirm_flag (id, scope, code, required, valid_from_at, created_at, updated_at) SELECT ?1, 'SERVICE', ?2, 0, ?3, ?3, ?3 WHERE NOT EXISTS (SELECT 1 FROM ord_service_confirm_flag WHERE scope = 'SERVICE' AND code = ?2 AND valid_from_at = ?3)",
  );
  for (const m of ma) them.run(`mien-kiem-ve-${m}`, m, MOC_MIEN_KIEM_VE);
}

/**
 * ADR-0161 Đ3 (kế hoạch 2026-11-03 Task 1): nới GIỚI HẠN NHẬP mức hoa hồng của `w` (trần 100%, bước 1 đ) bằng cách chèn thêm MỘT dòng chỉ-thêm — đúng đường Toàn quyền đổi giới hạn, chỉ khác là chèn thẳng.
 * CHỈ cho bài cố ý dùng «số lạ» (vd 48,17%, 480.017 đ/khách) làm dấu để dò rò rỉ hay thử làm tròn, chứ không kiểm giới hạn: bài đó giữ nguyên số đầu vào và đáp án, chỉ gọi hàm này ở phần gieo.
 * Mốc dòng mới = mốc lớn nhất hiện có + 1 ms (dòng gieo của migration lấy giờ thật lúc dựng `world()`; bài mock đồng hồ về quá khứ vẫn thấy dòng này là dòng mới nhất).
 */
export function noiGioiHanNhap(w) {
  const moiNhat = w.sqlite.prepare("SELECT max(valid_from_at) AS m FROM prc_entry_limit_policy").get().m;
  const tuLuc = new Date(Date.parse(moiNhat) + 1).toISOString();
  w.sqlite.prepare("INSERT INTO prc_entry_limit_policy (id, max_rate_bp, amount_step, valid_from_at, created_at, updated_at) VALUES (?, 10000, 1, ?, ?, ?)").run(`noi-gioi-han-${tuLuc}`, tuLuc, tuLuc, tuLuc);
}

/** Mã chính sách của mốc GIẢ khung thử (Ruling N-9 (iii)) — bài thấy mã này trong dữ liệu là biết mình đang chạy mốc giả. */
export const MOC_GIA_POLICY_ID = "moc-gia-khung-thu";

/**
 * Kho R2 GIẢ cho bài chạy cả ứng dụng (ADR-0123; kế hoạch 2026-10-16-goi-2-h2-kho-tep). Lưu byte trong bộ nhớ. Không nới luật nào:
 * - `hong.put / hong.get / hong.delete = true` — lần gọi kế tiếp ném lỗi (giả kho hỏng) để bài thấy dòng "chờ xoá" / "tải dở dang";
 * - `khiGet(key)` — chạy NGAY khi route gọi get (trước khi trả thân): bài kiểm "nhật ký đã có TRƯỚC khi đọc kho";
 * - `soLan` — đếm lời gọi; `co(key)` — đối tượng còn trong kho không.
 */
export function khoR2Gia() {
  const kho = new Map();
  const r2 = {
    hong: { put: false, get: false, delete: false },
    khiGet: null,
    soLan: { put: 0, get: 0, delete: 0 },
    co: (key) => kho.has(key),
    async put(key, value, opts) {
      r2.soLan.put++;
      if (r2.hong.put) throw new Error("r2_put_gia_hong");
      const b = value instanceof Uint8Array ? new Uint8Array(value) : new Uint8Array(await new Response(value).arrayBuffer());
      kho.set(key, { b, contentType: opts?.httpMetadata?.contentType ?? null });
      return { key, size: b.length };
    },
    async get(key) {
      r2.soLan.get++;
      if (r2.hong.get) throw new Error("r2_get_gia_hong");
      r2.khiGet?.(key);
      const x = kho.get(key);
      if (!x) return null;
      return { key, size: x.b.length, httpMetadata: { contentType: x.contentType }, body: new Response(x.b).body };
    },
    // Bản dùng thử (ADR-0223 Đ2.2): lệnh làm sạch liệt kê rồi xoá mọi tệp trong kho.
    async list(opts) {
      const keys = [...kho.keys()].sort();
      const lim = opts?.limit ?? 1000;
      return { objects: keys.slice(0, lim).map((key) => ({ key, size: kho.get(key).b.length })), truncated: keys.length > lim };
    },
    async head(key) {
      if (r2.hong.get) throw new Error("r2_head_gia_hong");
      const x = kho.get(key);
      return x ? { key, size: x.b.length } : null;
    },
    async delete(keys) {
      r2.soLan.delete++;
      if (r2.hong.delete) throw new Error("r2_delete_gia_hong");
      for (const k of [keys].flat()) kho.delete(k);
    },
  };
  return r2;
}

/**
 * Dựng một "thế giới" thử: SQLite thật + CẢ ứng dụng. MẶC ĐỊNH dùng mốc tối thiểu THẬT (hàm tiêm của gốc lắp ráp đọc chính sách gieo 360 phút) — bài nào
 * vô tình chạm mốc 6 giờ sẽ ĐỎ, không bị che. Tuỳ chọn (ADR-0049 D2 — Ruling N-9, TC-26):
 * - `mocGiaChoBaiKhongKiemMoc: <phút>` — CHỈ cho bài KHÔNG kiểm mốc (vd xác nhận đơn đón "hôm nay" để kiểm việc khác): hàm tiêm GIẢ trả mốc do bài chỉ
 *   định (`policyId` = MOC_GIA_POLICY_ID). Bài kiểm luật mốc / đặt gấp KHÔNG được dùng (bài canh ở src/modules/orders/dat-gap.test.ts).
 * - `khongTiemMoc: true` — bỏ hàm tiêm mốc (TC-26: route phải trả 503, không đoán con số).
 * - `demMoc: true` — mốc giả 360 phút có ĐẾM số lần gọi (`w.soLanGoiMoc()`) — TC-26 "đúng một lần mỗi request".
 * - `ghiDe: { dongBangTin }` / `{ baoThayDoiChuyen }` — CHỈ để GHI LẠI lời gọi `dongBangTin` (ADR-0075 điều 6) / `baoThayDoiChuyen` (ADR-0052 D6.3). Danh sách khoá được phép đóng (`GHI_DE_DUOC_PHEP`): khoá khác (vd
 *   `mocToiThieu` — lách hàng rào N-9) → ném lỗi; dùng chung với tuỳ chọn khác → ném lỗi (không lặng lẽ bỏ). Không nới luật cho môi trường thử.
 * - `khongTiemNhan: true` — bỏ hàm tiêm nhãn người bấm (ruling R-P20: route để trống nhãn, không đoán). `demNhan: true` — nhãn GIẢ có ĐẾM số lần gọi
 *   (`w.soLanGoiNhan()`, mỗi lần một mảng id) — "một lần mỗi request cho cả danh sách".
 * - `kenhThuGia: async () => 0|1` — ADR-0178 Đ1: hàm tiêm GIẢ cho công tắc «Khách của đối tác trả cho Công ty» (ném lỗi ⇒ route lập đơn của Đối tác trả 503). `khongTiemKenhThu: true` — bỏ hàm tiêm ⇒ router trả 1.
 * - `khongTiemDaThu: true` — ADR-0136 Đ3: bỏ hàm tiêm «số đã thu của đơn» ⇒ route gửi xác nhận PHẢI trả 503 `khoan_thu_chua_kiem` (từ chối kín, không đoán). `daThuGia: <số VNĐ>` — hàm tiêm GIẢ
 *   trả số cố định, CHỈ để kiểm nhánh «đơn đã có khoản thu» (từ L2 nháp không ghi thu được qua API).
 * - `khongTiemAnDanhPhien: true` — ADR-0126 đ8 (lát H-5 Gói 2): bỏ hàm tiêm câu ẩn danh sổ phiên của auth ⇒ route Thực hiện phiếu xoá của chủ có tài khoản PHẢI trả 503 `erasure_unavailable`,
 *   không thực hiện thiếu phần sổ phiên. Cùng khuôn `khongTiemNhan` (bỏ đúng MỘT hàm tiêm, không nới luật nào).
 * - `khongTiemTraSauCuaDon: true` — bỏ ĐÚNG MỘT hàm tiêm «nợ của một đơn Trả sau» (kế hoạch 2026-11-05 Task 3): cổng sửa tăng / huỷ / đổi bên đặt phải trả 503, không đoán.
 * - `tiemNemLoi: "<tên>"` — ADR-0238 (Task 3 vòng sửa 1, m1): ĐÚNG MỘT hàm tiêm của lệnh Xoá đơn NÉM LỖI (đọc hỏng / dựng câu gác hỏng) — route phải từ chối kín (403 don_co_tien hoặc 503),
 *   không ghi dòng Thùng rác. Chỉ tên trong `TIEM_NEM_LOI_DUOC_PHEP`; tên khác ⇒ ném lỗi (không thay luật nào, chỉ làm hàm hỏng).
 * - `khongDongBoChuyen: true` — ADR-0104 Đ2 (kế hoạch N9 "đổi cách dựng, không nới luật"): bỏ hàm tiêm máy đồng bộ chuyến ⇒ router dùng `dongBoDiThang` (lô = câu
 *   đơn, phản hồi `capNhatTay`). CHỈ cho bài cần TRẠNG THÁI GIỮ (suất của đơn huỷ / khách đã đổi còn trên chuyến) để kiểm lý do giữ hay nút tay — bài đó vẫn phải
 *   thấy lý do giữ.
 * - `khongTiemDaChup: true` — ADR-0148 Đ1: bỏ hàm tiêm «đã chụp chưa» ⇒ route Sửa / Đổi / Ngừng của trang Hoa hồng PHẢI trả 503 (từ chối kín, không đoán «chưa chụp»).
 *   `ngayChupGia: "<YYYY-MM-DD>"` — hàm tiêm GIẢ trả ngày chụp gần nhất cố định (mọi câu hỏi), CHỈ cho ca «đã có đơn chụp» khó dựng bằng đơn thật (vd đơn chụp hôm nay của
 *   dòng bắt đầu hôm qua); ít nhất một ca mỗi đường đi đường thật (xác nhận đơn rồi Sửa). Mặc định: hàm thật của gốc lắp ráp.
 * - `chenGiuaDocVaGhi: async ({ x }) => …` — ADR-0104 Đ2 (NT-5 "thua cổng"): máy đồng bộ THẬT đọc + lập khúc, rồi hàm này chạy TRƯỚC khi route chạy lô (giả một
 *   người khác vừa đổi chuyến / đơn giữa lúc đọc và lúc ghi). Không thay luật nào.
 */
const GHI_DE_DUOC_PHEP = ["dongBangTin", "baoThayDoiChuyen"]; // baoThayDoiChuyen: CHỈ để bài NHÌN lời gọi hàm tiêm (ADR-0052 D6.3) — không nới luật nghiệp vụ
const TIEM_NEM_LOI_DUOC_PHEP = [
  "donDaCoTien", "donConKhachTrenChuyenMo", "donConVeMo", "cauChanKhachTrenChuyen", "cauChanVeMo", "cauChanDonCoTien", // ADR-0238 Task 3 vòng sửa 1 (m1)
  // ADR-0238 Phần 2 Task 3: lệnh Xoá / Khôi phục hồ sơ, tài khoản phải trả 503 (không chạy lô) khi điều kiện hay câu của module khác không có — chỉ để bài NHÌN đường từ chối kín.
  "vuongXoaHoSo", "cauGacXoaHoSo", "vuongXoaTaiKhoan", "cauGacXoaTaiKhoan", "cauHoSoTaiKhoanVaoThungRac", "cauHoSoTaiKhoanRaThungRac", "cauTatThongBaoTaiKhoan", "cauGacHoSoChuaCoTaiKhoan",
  // ADR-0238 Phần 3 Task 2: lệnh Xoá dịch vụ trả 503 khi điều kiện / câu gác của module khác không có; cổng ghi cấu hình trả 503 khi không đọc được Thùng rác — chỉ để bài NHÌN đường từ chối kín.
  "vuongXoaCauHinh", "cauGacXoaCauHinh", "cauHinhTrongThungRac",
  // ADR-0273 Đ1 mục 11 (ii): lệnh «Duyệt trả sau» trả 503 khi không đọc được vé của đơn (đọc lỗi KHÔNG được coi là «đủ vé») — chỉ để bài NHÌN đường từ chối kín.
  "donDuVe",
];
/** ADR-0273 Đ1 mục 11: hàm tiêm của lệnh «Duyệt trả sau» mà khung thử được BỎ (gốc lắp ráp không tiêm ⇒ lệnh trả 503, không đoán). Không nới luật nào. */
const KHONG_TIEM_DUYET_DUOC_PHEP = ["kiemDuyetTraSau", "donDuVe"];
export function world(tuyChon = {}) {
  if (tuyChon.ghiDe !== undefined) {
    const la = Object.keys(tuyChon.ghiDe).filter((k) => !GHI_DE_DUOC_PHEP.includes(k));
    if (la.length) throw new Error(`world({ ghiDe }): chỉ được ghi đè ${GHI_DE_DUOC_PHEP.join(", ")} — không được ghi đè ${la.join(", ")} (không nới luật cho khung thử)`);
    const khac = Object.keys(tuyChon).filter((k) => k !== "ghiDe" && tuyChon[k] !== undefined);
    if (khac.length) throw new Error(`world({ ghiDe }): không dùng chung với tuỳ chọn khác (${khac.join(", ")})`);
  }
  // ADR-0082: bộ nhớ isolate của dấu vân nghĩa sống theo MÔ-ĐUN (ứng dụng nạp một lần mỗi tiến trình thử); mỗi world là một D1 mới ⇒ xoá, kẻo bài sau thấy véc-tơ của bài trước.
  app.xoaBoNhoVanNghia();
  const sqlite = openDb();
  let soLanGoiMoc = 0;
  const goiNhan = [];
  let ungDung = app.default;
  if (tuyChon.mocGiaChoBaiKhongKiemMoc !== undefined) {
    const phut = tuyChon.mocGiaChoBaiKhongKiemMoc;
    ungDung = app.taoAppChoKhungThu({ mocToiThieu: async () => ({ phut, policyId: MOC_GIA_POLICY_ID, canhBaoPhut: 120 }) });
  } else if (tuyChon.khongTiemMoc) {
    ungDung = app.taoAppChoKhungThu({ mocToiThieu: undefined });
  } else if (tuyChon.demMoc) {
    ungDung = app.taoAppChoKhungThu({ mocToiThieu: async () => (soLanGoiMoc++, { phut: 360, policyId: MOC_GIA_POLICY_ID, canhBaoPhut: 120 }) });
  } else if (tuyChon.khongTiemDaThu) {
    ungDung = app.taoAppChoKhungThu({ daThuCuaDon: undefined });
  } else if (tuyChon.daThuGia !== undefined) {
    const so = tuyChon.daThuGia;
    ungDung = app.taoAppChoKhungThu({ daThuCuaDon: async () => so });
  } else if (tuyChon.khongTiemDaChup) {
    ungDung = app.taoAppChoKhungThu({ hoiDaChup: undefined });
  } else if (tuyChon.ngayChupGia !== undefined) {
    const ngay = tuyChon.ngayChupGia;
    ungDung = app.taoAppChoKhungThu({ hoiDaChup: async () => ngay });
  } else if (tuyChon.khongTiemAnDanhPhien) {
    ungDung = app.taoAppChoKhungThu({ cauAnDanhPhien: undefined });
  } else if (tuyChon.khongTiemNhan) {
    ungDung = app.taoAppChoKhungThu({ nhanNhanVien: undefined });
  } else if (tuyChon.ghiDe) {
    ungDung = app.taoAppChoKhungThu(tuyChon.ghiDe); // bài cần NHÌN lời gọi hàm tiêm (vd dongBangTin lúc đăng nhập — ADR-0075 điều 6)
  } else if (tuyChon.khongDongBoChuyen) {
    ungDung = app.taoAppChoKhungThu({ dongBoChuyen: undefined });
  } else if (tuyChon.chenGiuaDocVaGhi) {
    const chen = tuyChon.chenGiuaDocVaGhi;
    ungDung = app.taoAppChoKhungThu({
      dongBoChuyen: async (env, actor, x) => {
        const d = await app.dongBoChuyenChoDon(env.DB, actor, x);
        await chen({ x });
        return d;
      },
    });
  } else if (tuyChon.khongTiemTraSau) {
    ungDung = app.taoAppChoKhungThu({ kiemTraSau: undefined }); // ADR-0168: gốc lắp ráp không tiêm cổng hạn mức ⇒ đơn Trả sau bị chặn 503
  } else if (tuyChon.tiemNemLoi !== undefined) {
    const ten = tuyChon.tiemNemLoi;
    if (!TIEM_NEM_LOI_DUOC_PHEP.includes(ten)) throw new Error(`world({ tiemNemLoi }): chỉ được làm hỏng ${TIEM_NEM_LOI_DUOC_PHEP.join(", ")} — không phải ${ten}`);
    ungDung = app.taoAppChoKhungThu({ [ten]: () => { throw new Error("tiem_nem_loi_gia"); } });
  } else if (tuyChon.khongTiemTraSauCuaDon) {
    ungDung = app.taoAppChoKhungThu({ traSauCuaDon: undefined }); // Kế hoạch Trả sau 2026-11-05 Task 3: không đọc được nợ của đơn ⇒ cổng sửa tăng / huỷ / đổi bên đặt chặn 503
  } else if (tuyChon.kenhThuGia) {
    ungDung = app.taoAppChoKhungThu({ kenhThuHienTai: tuyChon.kenhThuGia }); // ADR-0178 Đ1: hàm tiêm GIẢ trả 0/1 hoặc ném lỗi (⇒ 503); mặc định: hàm thật của gốc lắp ráp
  } else if (tuyChon.khongTiemKenhThu) {
    ungDung = app.taoAppChoKhungThu({ kenhThuHienTai: undefined }); // router trả 1 (Bật) khi KHÔNG tiêm — các bài route cũ giữ hành vi
  } else if (tuyChon.khongTiemCoc) {
    ungDung = app.taoAppChoKhungThu({ cauCocKhiXacNhan: undefined }); // ADR-0159: gốc lắp ráp không dựng được câu ⇒ 503
  } else if (tuyChon.chenTruocLoCoc) {
    // ADR-0159: chen một việc SAU mọi cổng của route, TRƯỚC lô xác nhận (đơn vừa bị đổi / người khác vừa xác nhận) — để nhìn lô thua không ghi khoản thu.
    const chen = tuyChon.chenTruocLoCoc;
    ungDung = app.taoAppChoKhungThu({
      cauCocKhiXacNhan: async (env, i) => {
        const k = await app.cauDatCocKhiXacNhan(env.DB, i);
        await chen(i);
        return k;
      },
    });
  } else if (tuyChon.khongTiemDuyet !== undefined) {
    const ten = tuyChon.khongTiemDuyet;
    if (!KHONG_TIEM_DUYET_DUOC_PHEP.includes(ten)) throw new Error(`world({ khongTiemDuyet }): chỉ được bỏ ${KHONG_TIEM_DUYET_DUOC_PHEP.join(", ")} — không phải ${ten}`);
    ungDung = app.taoAppChoKhungThu({ [ten]: undefined }); // ADR-0273: không tiêm ⇒ lệnh «Duyệt trả sau» chặn 503
  } else if (tuyChon.demNhan) {
    ungDung = app.taoAppChoKhungThu({ nhanNhanVien: async (_env, ids) => (goiNhan.push([...ids]), new Map(ids.map((id) => [id, `Nhãn ${id.slice(0, 4)}`]))) });
  }
  // Rào cho ca gửi ĐỒNG THỜI (ADR-0094, L5 ca c, e): `raoTraVe(n)` giữ n lần tra vé kế tiếp cho tới khi đủ n yêu cầu cùng tới bước tra trước. Chỉ khung thử.
  let rao = null;
  const moc = {
    truocTraVe: () => {
      if (!rao) return undefined;
      const r = rao;
      r.den++;
      if (r.den >= r.n) {
        rao = null;
        r.mo();
      }
      return r.cho;
    },
  };
  /**
   * Chèn một thay đổi NGAY TRƯỚC `soLan` lô đầu tiên thoả `khop(stmts)` (rồi tự gỡ). Chỉ khung thử; không nới luật nào — lô vẫn chạy nguyên văn sau đó, nên cổng
   * version / trạng thái của chính lô phải tự bắt được thay đổi (NT-A5-20: thua cổng → 409 `stale` hoặc đọc lại thử lại một lần).
   */
  let chenLo = null;
  moc.truocLo = async (stmts) => {
    if (!chenLo || !chenLo.khop(stmts)) return;
    const c = chenLo;
    if (--c.con <= 0) chenLo = null;
    await c.chen(stmts);
  };
  function chenTruocLo(khop, chen, soLan = 1) {
    chenLo = { khop, chen, con: soLan };
  }
  function raoTraVe(n) {
    let mo;
    const cho = new Promise((res) => (mo = res));
    const r = { n, den: 0, cho, mo };
    rao = r;
    // Không ai tới bước tra (vd mã chưa có lớp vé) ⇒ tự mở sau 2 giây và gỡ rào, để bài ĐỎ chứ không treo.
    setTimeout(() => {
      if (rao === r) rao = null;
      mo();
    }, 2000).unref?.();
  }
  const r2 = khoR2Gia();
  const r2HoTro = khoR2Gia(); // kho tệp vé hỗ trợ (ADR-0144) — kho RIÊNG, không chung đối tượng với kho hồ sơ
  const r2VeDienTu = khoR2Gia(); // kho vé điện tử (ADR-0153) — kho RIÊNG, không chung đối tượng với hai kho kia
  const r2BienLai = khoR2Gia(); // kho ảnh biên lai chuyển khoản (ADR-0196) — kho RIÊNG
  const r2AnhDichVu = khoR2Gia(); // kho ảnh đại diện dịch vụ (ADR-0201 Đ3) — kho RIÊNG
  const r2AnhBanGiao = khoR2Gia(); // kho Ảnh bàn giao (ADR-0232 Đ3) — kho RIÊNG
  const env = { DB: fakeD1(sqlite, moc), HO_SO: r2, HO_TRO: r2HoTro, VE_DIEN_TU: r2VeDienTu, BIEN_LAI: r2BienLai, ANH_DICH_VU: r2AnhDichVu, ANH_BAN_GIAO: r2AnhBanGiao, SESSION_SECRET: SECRET, LAN_GUI_SECRET: LAN_GUI_SECRET_GIA, SERVICES_SHEET_ID: "x" };
  // Danh mục đã đồng bộ gần đây để POST /api/orders không đi gọi Google Sheet.
  sqlite.exec(`UPDATE catalog_sync SET last_attempt_at = '${new Date().toISOString()}', last_success_at = '${new Date().toISOString()}' WHERE id = 'default'`);
  // waitUntil THU promise (promise vốn đã chạy — bài cũ không đổi hành vi); `choNen()` chờ hết việc chạy nền (ADR-0094 L5: bước 6 cập nhật kết quả vé).
  const nen = [];
  const exec = { waitUntil: (p) => { nen.push(Promise.resolve(p).catch(() => {})); }, passThroughOnException: () => {} };
  async function choNen() {
    while (nen.length) await Promise.all(nen.splice(0));
  }
  /**
   * Token phiên của `as` (sổ phiên ADR-0075): dùng lại phiên CÒN SỐNG mới nhất của tài khoản (kể cả phiên do route đăng nhập vừa cấp); không có thì
   * chèn một dòng phiên như lô đăng nhập thật (dọn phiên hết hạn trước; `single` theo ĐÚNG luật miễn một máy — không nới luật cho khung thử).
   */
  async function token(as) {
    const now = Date.now();
    const at = new Date(now).toISOString();
    let id = sqlite.prepare("SELECT id FROM aut_session WHERE staff_id = ? AND ended_at IS NULL AND expires_at > ? ORDER BY created_at DESC LIMIT 1").get(as, at)?.id;
    if (!id) {
      const prof = await app.getActiveStaff(env.DB, as);
      // single theo ĐÚNG luật thật (ADR-0085): quyền + vai + chính sách đọc từ bảng — không nới luật cho khung thử; quên tham số chính sách là lỗi (không mặc định).
      const nhieuMay = await app.docTapNhieuMay(env.DB);
      const single = prof && !app.isSingleDevice(prof.permissions, await app.accountRoleCodesOf(env.DB, as), nhieuMay) ? 0 : 1;
      id = crypto.randomUUID();
      sqlite.prepare("UPDATE aut_session SET ended_at = ?2, end_reason = 'het_han', updated_at = ?2 WHERE staff_id = ?1 AND ended_at IS NULL AND expires_at <= ?2").run(as, at);
      sqlite.prepare(
        "INSERT INTO aut_session (id, staff_id, method, single, trusted_device_id, device_label, user_agent, ip, created_at, last_seen_at, expires_at, ended_at, end_reason, ended_by, created_by, updated_at, updated_by) " +
          "VALUES (?1, ?2, 'PIN', ?3, NULL, 'Khung thử', NULL, NULL, ?4, ?4, ?5, NULL, NULL, NULL, ?2, ?4, NULL)",
      ).run(id, as, single, at, new Date(now + 7 * 24 * 3600 * 1000).toISOString());
    }
    return app.createSessionToken(SECRET, as, id, now);
  }
  /** ADR-0250 (kế hoạch bản 3 Task 5): gieo «cấp cho người mua mới» (một cấp gán loại LD_MUA_MOI, mức 0 % mọi dịch vụ) — LƯỜI, lần đầu cần, không gieo vào bản mẫu. */
  let daGieoCap = false;
  function gieoCapNguoiMuaMoi() {
    if (daGieoCap) return;
    sqlite.exec(CAU_GIEO_CAP_NGUOI_MUA_MOI);
    daGieoCap = true;
  }
  let soMuaMoi = 0;
  /**
   * ADR-0250 Đ3 — MẶC ĐỊNH MỚI của đơn thử: `POST /api/orders` mà thân không có CẢ HAI khoá bên đặt (`bookerPartyId`, `newBooker`) do người KHÔNG giữ quyền Đối tác gửi ⇒ khung thử
   * thêm `newBooker` (người mua mới, số riêng cho mỗi lệnh) và gieo cấp người mua mới. Cùng mặc định với `orderInput` của e2e. Khoá có mặt (kể cả `bookerPartyId: null`) thì giữ
   * nguyên thân; bài cần thân KHÔNG bên đặt thật (thử luật 400) truyền `khongBenDatMacDinh: true`. Số theo vé chống ghi trùng khi có (gửi lại cùng vé = cùng thân).
   * Không nới luật: máy chủ vẫn xét bên đặt như với mọi thân khác. Tài khoản giữ quyền Đối tác: không thêm (máy chủ ép bên đặt theo tư cách — ADR-0077 đ3, ADR-0185).
   */
  function thanMacDinh(method, path, as, body, headers, khongBenDatMacDinh) {
    if (khongBenDatMacDinh || method !== "POST" || path !== "/api/orders" || body === null || typeof body !== "object" || Array.isArray(body)) return body;
    if ("bookerPartyId" in body || "newBooker" in body) return body;
    if (as && sqlite.prepare("SELECT 1 FROM stf_permission WHERE staff_id = ? AND permission_type_code = 'PARTNER' AND valid_to_at IS NULL").get(as) !== undefined) return body;
    gieoCapNguoiMuaMoi();
    const ve = headers["idempotency-key"];
    const so = ve !== undefined
      ? `0987${String(parseInt(createHash("sha256").update(`${ve}|${JSON.stringify(body)}`).digest("hex").slice(0, 8), 16) % 1_000_000).padStart(6, "0")}`
      : `0988${String(++soMuaMoi).padStart(6, "0")}`;
    return { ...body, newBooker: { fullName: "Người Mua Thử", phone: so } };
  }
  async function call(method, path, { as, body: thanGoc, headers = {}, khongBenDatMacDinh = false } = {}) {
    const body = thanMacDinh(method, path, as, thanGoc, headers, khongBenDatMacDinh);
    const h = { ...headers };
    if (as) h.cookie = `td_session=${await token(as)}`;
    if (body !== undefined && h["content-type"] === undefined) h["content-type"] = "application/json";
    if (method !== "GET" && h.origin === undefined) h.origin = "https://booking.tourdao.vn";
    if (h.origin === null) delete h.origin;
    const res = await ungDung.fetch(new Request(`https://booking.tourdao.vn${path}`, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) }), env, exec);
    // HÀNG RÀO H7 (ADR-0094 A-10): MỌI phản hồi 201 phải có `Location` = trang nội bộ chỉ chứa id — mọi bài dùng khung thử thành bài canh.
    if (res.status === 201 && !LOCATION_HOP_LE.test(res.headers.get("location") ?? "")) {
      throw new Error(`H7: ${method} ${path} trả 201 mà thiếu/sai header Location ("${res.headers.get("location")}") — thêm Location (src/shared/http.ts kemLocation)`);
    }
    const bytes = new Uint8Array(await res.arrayBuffer());
    const text = new TextDecoder().decode(bytes); // = res.text() (UTF-8, thay ký tự hỏng) — bài cũ không đổi
    const loiMa = loiTraMaDon(method, path, `${path} ${JSON.stringify(body ?? null)}`, text);
    if (loiMa) throw new Error(loiMa);
    let json = null; try { json = JSON.parse(text); } catch {}
    return { status: res.status, json, text, bytes, headers: res.headers };
  }
  const giuQuyen = (as, ma) => sqlite.prepare("SELECT 1 FROM stf_permission WHERE staff_id = ? AND permission_type_code = ? AND valid_to_at IS NULL").get(as, ma) !== undefined;
  /**
   * ADR-0276 Đ1 (đơn mặc định phải được người phụ trách duyệt): trợ giúp này đưa nháp sang ĐÃ XÁC NHẬN ngay trong một lệnh, nên với người lập KHÔNG được tự quyết (Đối tác, Thực tập) nó
   * đi ĐƯỜNG MIỄN — khai rõ «không cần kiểm vé» (`khaiKhongCanKiemVe`) cho các dịch vụ danh mục của CHÍNH đơn đó mà chưa có dòng cờ nào (dịch vụ có dòng riêng, hoặc nhóm của nó có dòng,
   * thì giữ nguyên: bài đã tự đặt cờ). Người lập văn phòng (Bán hàng, Quản trị, Quản trị hệ thống) KHÔNG khai gì: họ xác nhận thẳng theo Đ2 trên đúng đường mặc định. Bài kiểm chính bước
   * xác nhận / Gửi đơn gọi route trực tiếp và tự khai ở chỗ gieo danh mục.
   */
  function mienKiemVeChoDon(id) {
    const ma = sqlite.prepare("SELECT DISTINCT catalog_code AS c FROM order_service WHERE order_id = ? AND catalog_code IS NOT NULL").all(id).map((r) => r.c);
    const coDong = sqlite.prepare(
      "SELECT 1 FROM ord_service_confirm_flag f WHERE (f.scope = 'SERVICE' AND f.code = ?1) OR (f.scope = 'GROUP' AND f.code IN (SELECT g.group_code FROM v_ctl_service_group g WHERE g.catalog_code = ?1)) LIMIT 1",
    );
    khaiKhongCanKiemVe(sqlite, ...ma.filter((m) => coDong.get(m) === undefined));
  }
  /**
   * Xác nhận một đơn nháp THAY NGƯỜI LẬP `as` theo đúng đường của ADR-0136 Đ13.5: người giữ quyền Đối tác không xác nhận thẳng (409 `partner_submit_required`) — họ «Gửi đơn»
   * (`gui-don`, đơn được miễn kiểm vé → nhánh B, 200); người khác dùng `POST /status`. Chỉ là trợ giúp dựng bài; bài kiểm đường cũ/mới gọi route trực tiếp.
   */
  const xacNhanDon = (id, as) => {
    const laDoiTac = giuQuyen(as, "PARTNER");
    if (laDoiTac || giuQuyen(as, "INTERN")) mienKiemVeChoDon(id);
    return laDoiTac ? call("POST", `/api/orders/${id}/gui-don`, { as, body: {} }) : call("POST", `/api/orders/${id}/status`, { as, body: { status: "confirmed" } });
  };
  /**
   * ADR-0185 (cổng `congDoiTacChuaCoVaiTro`): đơn do tài khoản giữ quyền Đối tác lập mà người hưởng ra «không người hưởng» (tài khoản kiểu cũ, tài khoản lai; bên đặt là khách lẻ hay trống)
   * KHÔNG còn Gửi đơn / xác nhận được. Đơn như thế ở trạng thái đã xác nhận hay đang chờ kiểm vé chỉ còn là DỮ LIỆU CŨ (trước ADR-0185 — ADR Đ3 mục 2), hoặc do văn phòng «Đổi khách» sau đó.
   * Bài cần trạng thái đó (sổ tiền, kênh thu, trang đơn…) dựng bằng hai trợ giúp dưới: văn phòng `vanPhong` làm THAY (người lập tạm là văn phòng — nháp chỉ người lập ghi được, ADR-0135 Đ2),
   * rồi trả người lập về `nguoiLap` bằng SQL như dữ liệu cũ. Khác đường thật: nhật ký, bản chụp, yêu cầu ghi người bấm là văn phòng; lời khai đặt cọc (nếu có) thành khoản của văn phòng —
   * đừng dùng cho đơn có lời khai. KHÔNG dùng cho bài kiểm chính đường xác nhận / Gửi đơn (bài đó phải thấy 409 `doi_tac_chua_co_vai_tro`).
   */
  async function quaVanPhong(id, nguoiLap, vanPhong, goi) {
    sqlite.prepare("UPDATE orders SET staff_id = ? WHERE id = ?").run(vanPhong, id);
    try { return await goi(); } finally { sqlite.prepare("UPDATE orders SET staff_id = ? WHERE id = ?").run(nguoiLap, id); }
  }
  const xacNhanDonCu = (id, nguoiLap, vanPhong) => quaVanPhong(id, nguoiLap, vanPhong, () => call("POST", `/api/orders/${id}/status`, { as: vanPhong, body: { status: "confirmed" } }));
  /**
   * ADR-0250 (kế hoạch bản 3 Task 5): bên đặt DỰNG ĐƠN CŨ — hồ sơ tổ chức «Đối tác dựng đơn cũ (khung thử)» mang vai Công ty lữ hành, mức riêng 100 % mọi dịch vụ (LƯỜI, lần đầu cần).
   * CHỈ dùng làm bên đặt TẠM khi lập nháp của «đơn khách lẻ kiểu cũ»: mức 100 % để trần giảm giá theo hoa hồng (đơn đối tác) không chặn giảm giá tự do của đơn cũ; bên đặt bị gỡ trước khi
   * đơn rời nháp (`xacNhanKhachLeCu`). Không phải dữ liệu thật của bài nào.
   */
  const BEN_DUNG_DON_CU = "dddc0000-0000-4000-8000-00000000d0c0";
  function benDungDonCu() {
    if (sqlite.prepare("SELECT 1 FROM pty_party WHERE id = ?").get(BEN_DUNG_DON_CU) === undefined) {
      const at = "2020-01-01T00:00:00.000Z";
      sqlite.prepare("INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES (?, 'ORGANIZATION', 'Đối tác dựng đơn cũ (khung thử)', 1, ?, ?)").run(BEN_DUNG_DON_CU, at, at);
      sqlite.prepare("INSERT INTO pty_organization (party_id, created_at, updated_at) VALUES (?, ?, ?)").run(BEN_DUNG_DON_CU, at, at); // R-N1-2: hồ sơ tổ chức có dòng tổ chức
      sqlite.prepare("INSERT INTO pty_party_role (id, party_id, role_type_code, valid_from_date, created_at, updated_at) VALUES ('r-dung-don-cu', ?, 'TRAVEL_AGENCY', '2020-01-01', ?, ?)").run(BEN_DUNG_DON_CU, at, at);
      sqlite.prepare(`INSERT INTO prc_commission_rule (id, target_party_id, target_role_code, target_tier_code, scope, catalog_code, group_code, kind, rate_bp, per_pax_amount, valid_from_date, valid_to_date, note, created_at, created_by, updated_at, updated_by)
        VALUES ('muc-dung-don-cu', ?, NULL, NULL, 'ALL', NULL, NULL, 'RATE', 10000, NULL, '2020-01-01', NULL, NULL, ?, NULL, ?, NULL)`).run(BEN_DUNG_DON_CU, at, at);
    }
    return BEN_DUNG_DON_CU;
  }
  /**
   * ADR-0250: biến một NHÁP có sẵn (lập qua route, hoặc chèn SQL như `nhap(w, null)` của các khung) thành «ĐƠN KHÁCH LẺ KIỂU CŨ» ĐÃ XÁC NHẬN — như đơn xác nhận trước bản 3: không bên đặt,
   * dấu «đơn đối tác» 0, dấu «chỉ thu hộ tiền mặt» 0. Từ bản 3 không lối nào của API sinh được đơn này (lưu thiếu đối tác 400; câu xác nhận đòi bên đặt là đối tác), nên gỡ bên đặt và
   * xác nhận bằng MỘT câu SQL (trigger 0184 / 0225 chỉ cho NULL → giá trị trong câu draft → confirmed), rồi `keToan` (nếu có) «Chụp bù» qua route thật ⇒ bản chụp NONE như lúc xác nhận
   * đơn khách lẻ cũ. Thiếu so với đường xác nhận thật: không vé, không chuyến, không khoản thu đặt cọc, không dòng nhật ký `confirmed`. Trả phản hồi chụp bù (hoặc null).
   */
  const CONG_PHI_CU = "(CASE WHEN subtotal = (SELECT COALESCE(SUM(line_total), 0) FROM order_item WHERE order_id = orders.id AND line_kind = 'SERVICE') THEN (SELECT COALESCE(SUM(line_total), 0) FROM order_item WHERE order_id = orders.id AND line_kind = 'TRANSFER_FEE') ELSE 0 END)";
  async function xacNhanKhachLeCu(id, keToan = null) {
    const at = new Date().toISOString();
    // Gộp bản 4 (ADR-0251, B3-R23): đơn cũ theo LUẬT PHÍ CŨ — dấu phí 0, phí đưa đón nằm trong tổng; nháp đang để phí ngoài tổng (bên đặt tạm là đối tác) thì cộng lại.
    const r = sqlite.prepare(`UPDATE orders SET booker_party_id = NULL, status = 'confirmed', confirmed_at = ${truocMocBd1("?2")}, updated_at = ?2, booker_partner_snapshot = 0, partner_cash_only = 0,
      transfer_fee_on_booker = 0, subtotal = subtotal + ${CONG_PHI_CU}, total = total + ${CONG_PHI_CU}, remaining_amount = remaining_amount + ${CONG_PHI_CU}
      WHERE id = ?1 AND status = 'draft'`).run(id, at);
    if (r.changes !== 1) throw new Error(`xacNhanKhachLeCu: đơn ${id} không còn nháp`);
    if (!keToan) return null;
    const c = await call("POST", `/api/orders/${id}/chup-bu`, { as: keToan, body: {} });
    if (c.status !== 200 && c.status !== 201) throw new Error(`xacNhanKhachLeCu: chụp bù ${c.status} ${c.text}`);
    return c;
  }
  /**
   * ADR-0250 (kế hoạch bản 3 Task 5): «ĐƠN KHÁCH LẺ KIỂU CŨ» đã xác nhận, lập từ đầu: nháp qua route `as` (`body` = thân lập đơn; không khoá bên đặt ⇒ bên đặt tạm `benDungDonCu`, giảm giá
   * tự do qua được), rồi `xacNhanKhachLeCu`. CHỈ cho bài kiểm hành vi chỉ còn ở đơn cũ (QR giá bán lẻ, «Công ty thu» chuyển khoản, giảm giá tự do, mẫu biên nhận nội bộ…). Trả id đơn.
   */
  async function donKhachLeCu({ as, keToan = null, body }) {
    const than = body && !("bookerPartyId" in body) && !("newBooker" in body) ? { ...body, bookerPartyId: benDungDonCu() } : body;
    const r = await call("POST", "/api/orders", { as, body: than });
    if (r.status !== 201) throw new Error(`donKhachLeCu: lập nháp ${r.status} ${r.text}`);
    await xacNhanKhachLeCu(r.json.order.id, keToan);
    return r.json.order.id;
  }
  const guiKiemVeCu = (id, nguoiLap, vanPhong) => quaVanPhong(id, nguoiLap, vanPhong, () => call("POST", `/api/orders/${id}/gui-xac-nhan`, { as: vanPhong, body: {} }));
  return { sqlite, env, r2, r2HoTro, r2VeDienTu, r2BienLai, r2AnhDichVu, r2AnhBanGiao, call, xacNhanDon, xacNhanDonCu, guiKiemVeCu, donKhachLeCu, xacNhanKhachLeCu, benDungDonCu, gieoCapNguoiMuaMoi, token, choNen, raoTraVe, chenTruocLo, q:(sql, ...a) => sqlite.prepare(sql).all(...a), soLanGoiMoc: () => soLanGoiMoc, soLanGoiNhan: () => goiNhan.length, goiNhan: () => goiNhan };
}
