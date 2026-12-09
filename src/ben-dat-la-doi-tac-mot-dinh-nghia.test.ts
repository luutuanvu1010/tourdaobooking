// MỘT định nghĩa «bên đặt là đối tác» (ADR-0250 Đ4): hồ sơ đang mở một vai có trong danh sách được hưởng đang bật VÀ không phải công ty chủ (thống nhất theo
// `nguoiHuongCua` của pricing). Một đoạn SQL dựng sẵn bằng hàm TypeScript (`benDatLaDoiTacSql`); «đơn đối tác» của một đơn (`donDoiTacSql`): đơn đã rời nháp
// đọc dấu chụp `booker_partner_snapshot`, đơn nháp đọc vai hiện tại. Chạy thật trên SQLite mọi migration.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { VE_BEN_DAT_HUONG, benDatLaDoiTacSql, donDoiTacSql } from "./modules/orders/chang-hanh-khach-repo.ts";

const DIR = new URL("../migrations/", import.meta.url);
const AT = "2026-12-09T03:00:00.000Z";
type V = string | number | null;
const db = new DatabaseSync(":memory:");
for (const f of readdirSync(DIR).filter((n) => n.endsWith(".sql")).sort()) db.exec(readFileSync(new URL(f, DIR), "utf8"));
const run = (sql: string, ...a: V[]) => db.prepare(sql).run(...a);
let n = 0;
function hoSo(kind = "PERSON", ...vai: string[]): string {
  const p = `p${++n}`;
  run("INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES (?, ?, ?, 1, ?, ?)", p, kind, `Hồ Sơ ${n}`, AT, AT);
  for (const c of vai) run("INSERT INTO pty_party_role (id, party_id, role_type_code, valid_from_date, created_at, updated_at) VALUES (?, ?, ?, '2026-01-01', ?, ?)", `r${++n}`, p, c, AT, AT);
  return p;
}
const la = (p: string | null): number => (db.prepare(`SELECT ${benDatLaDoiTacSql("?1")} AS la`).get(p) as { la: number }).la;

test("benDatLaDoiTacSql: vai được hưởng đang bật ⇒ 1; chỉ Khách hàng, không bên đặt, vai đã tắt ⇒ 0; «Khách lẻ» ⇒ 1", () => {
  assert.equal(la(hoSo("ORGANIZATION", "TRAVEL_AGENCY")), 1);
  assert.equal(la(hoSo("PERSON", "LD_MUA_MOI")), 1);
  assert.equal(la(hoSo("PERSON", "CUSTOMER")), 0);
  assert.equal(la(hoSo("PERSON")), 0);
  assert.equal(la(null), 0);
  const tat = hoSo("PERSON", "TAXI_DRIVER");
  run("UPDATE prc_beneficiary_role SET active = 0 WHERE role_type_code = 'TAXI_DRIVER'");
  assert.equal(la(tat), 0, "vai đã tắt khỏi danh sách được hưởng");
  run("UPDATE prc_beneficiary_role SET active = 1 WHERE role_type_code = 'TAXI_DRIVER'");
});

test("benDatLaDoiTacSql: công ty chủ mang vai được hưởng vẫn KHÔNG là đối tác (thống nhất theo nguoiHuongCua)", () => {
  const ctc = (db.prepare("SELECT party_id FROM v_pty_owner_company").get() as { party_id: string } | undefined)?.party_id ?? hoSo("ORGANIZATION", "OWNER_COMPANY");
  run("INSERT INTO pty_party_role (id, party_id, role_type_code, valid_from_date, created_at, updated_at) VALUES ('rctc', ?, 'TRAVEL_AGENCY', '2026-01-01', ?, ?)", ctc, AT, AT);
  assert.equal(la(ctc), 0);
});

test("donDoiTacSql: đơn có dấu đọc dấu; dấu NULL đọc vai hiện tại", () => {
  const sql = (dau: string, ben: string) => `SELECT ${donDoiTacSql("o")} AS la FROM (SELECT ${dau} AS booker_partner_snapshot, ${ben} AS booker_party_id) o`;
  const daiLy = hoSo("ORGANIZATION", "TRAVEL_AGENCY");
  const khach = hoSo("PERSON", "CUSTOMER");
  const doc = (dau: string, ben: string) => (db.prepare(sql(dau, `'${ben}'`)).get() as { la: number }).la;
  assert.equal(doc("0", daiLy), 0, "dấu 0 thắng vai hiện tại");
  assert.equal(doc("1", khach), 1, "dấu 1 thắng vai hiện tại");
  assert.equal(doc("NULL", daiLy), 1);
  assert.equal(doc("NULL", khach), 0);
});

test("hình của hai hàm: một đoạn SQL bọc ngoặc, nhắc đúng cột truyền vào", () => {
  const s = benDatLaDoiTacSql("orders.booker_party_id");
  assert.match(s, /^\(.*\)$/s);
  assert.ok(s.includes("v_prc_beneficiary_role") && s.includes("v_pty_owner_company"));
  assert.equal(donDoiTacSql("o"), `COALESCE(o.booker_partner_snapshot, ${benDatLaDoiTacSql("o.booker_party_id")})`);
});

// ---- Task 2: mọi nơi xác nhận / đọc dùng MỘT định nghĩa (bài tĩnh) -------------------------------------------------------------------------------
import { readdirSync as lietKe } from "node:fs";
import { registeredSql } from "./shared/sql-registry.ts";
import "./modules/orders/thuong-mai-repo.ts";

const ORD = new URL("./modules/orders/", import.meta.url);
const nguon = (ten: string) => readFileSync(new URL(ten, ORD), "utf8");
const cau = (ten: string) => registeredSql().find((e) => e.module === "orders" && e.name === ten)?.sql ?? "";

test("câu xác nhận ghi dấu bằng benDatLaDoiTacSql, dấu «chỉ thu hộ tiền mặt» bằng VE_BEN_DAT_HUONG; DON_DAI_LY_NHIEU đọc donDoiTacSql", () => {
  const xn = cau("order_confirm");
  assert.ok(xn.includes(`booker_partner_snapshot = ${benDatLaDoiTacSql("orders.booker_party_id")}`), "order_confirm ghi dấu");
  // ADR-0225 sửa đổi 2026-12-09: «chỉ thu hộ tiền mặt» theo «đối tác thật» (VE_BEN_DAT_HUONG), không theo «đơn đối tác».
  assert.ok(xn.includes(`partner_cash_only = (company_collects_snapshot IS NOT NULL OR ${VE_BEN_DAT_HUONG("orders.booker_party_id")})`), "order_confirm: partner_cash_only");
  assert.ok(cau("orders_agent_flags_many").includes(`${donDoiTacSql("o")} AS la`), "DON_DAI_LY_NHIEU");
});

test("repository.ts: BOOKER_LA_DOI_TAC đọc donDoiTacSql; changeBooker chụp lại dấu bằng benDatLaDoiTacSql, partner_cash_only bằng VE_BEN_DAT_HUONG", () => {
  const repo = nguon("repository.ts");
  // ADR-0251 sửa đổi 9/12: câu thêm cột `khach_le` (chọn mẫu biên nhận) sau cột `la` — cột «đơn đối tác» vẫn là CHÍNH donDoiTacSql.
  assert.match(repo, /const BOOKER_LA_DOI_TAC = `SELECT \$\{donDoiTacSql\("o"\)\} AS la,[\s\S]*?FROM orders o WHERE o\.id = \?`;/);
  const doi = repo.slice(repo.indexOf("export async function changeBooker"), repo.indexOf("export async function demThanCu"));
  assert.match(doi, /booker_partner_snapshot = CASE WHEN booker_partner_snapshot IS NULL THEN NULL\s+ELSE \(SELECT \$\{benDatLaDoiTacSql\("n\.pid"\)\} FROM \(SELECT \? AS pid\) n\) END/);
  // ADR-0225 sửa đổi 2026-12-09: «chỉ thu hộ tiền mặt» theo «đối tác thật» (VE_BEN_DAT_HUONG — đối tác được hưởng có vai khác «Khách lẻ»), không theo «đơn đối tác».
  assert.match(doi, /partner_cash_only = CASE WHEN partner_cash_only IS NULL THEN NULL\s+ELSE \(company_collects_snapshot IS NOT NULL OR \(SELECT \$\{VE_BEN_DAT_HUONG\("n\.pid"\)\} FROM \(SELECT \? AS pid\) n\)\) END/);
});

test("trong src/modules/orders không còn câu đọc v_prc_beneficiary_role viết tay ngoài benDatLaDoiTacSql — trừ ngoại lệ có tên (terms_backfill_pending, BOOKER_VALUE)", () => {
  /** Ngoại lệ có tên: đoạn [mở, đóng) bị cắt khỏi nguồn trước khi quét. */
  const NGOAI_LE: Record<string, [string, string, string][]> = {
    "chang-hanh-khach-repo.ts": [["export function benDatLaDoiTacSql", "\n}\n", "chính định nghĩa"],
      ["export const VE_BEN_DAT_HUONG", "`;", "ADR-0251 sửa đổi 9/12: «đối tác trả phí» = CHÍNH benDatLaDoiTacSql + một vế «có vai được hưởng khác Khách lẻ» (đọc lại view để lọc mã loại)"]],
    "thuong-mai-repo.ts": [['defineSql("orders", "terms_backfill_pending"', "`);", "B3-R5: danh sách «đơn chờ chụp bù» gắn nhãn lý do theo định nghĩa rộng có chủ đích (ADR-0250 Bối cảnh)"]],
    "repository.ts": [["const BOOKER_VALUE = `", "`;", "lọc giá trị ghi vào booker_party_id (tổ chức phải mang vai được hưởng) — không phải phán «đơn đối tác»; đổi sang định nghĩa mới thêm vế công ty chủ, để Task 6"]],
  };
  const vi: string[] = [];
  for (const ten of lietKe(ORD).filter((f) => f.endsWith(".ts") && !f.endsWith(".test.ts"))) {
    let s = nguon(ten);
    for (const [mo, dong] of NGOAI_LE[ten] ?? []) {
      const i = s.indexOf(mo);
      assert.ok(i >= 0, `${ten}: không thấy ngoại lệ «${mo}» (dòng thừa?)`);
      s = s.slice(0, i) + s.slice(s.indexOf(dong, i) + dong.length);
    }
    if (/(JOIN|FROM)\s+v_prc_beneficiary_role/.test(s)) vi.push(ten);
  }
  assert.deepEqual(vi, []);
});
