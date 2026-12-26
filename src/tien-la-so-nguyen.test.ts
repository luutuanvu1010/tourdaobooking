// «Tiền là số nguyên đồng» ở lớp cơ sở dữ liệu (Hiến chương 5.1; đặc tả docs/superpowers/specs/2026-12-08-ep-tien-la-so-nguyen-o-co-so-du-lieu.md).
// Chạy trên SQLite thật (node:sqlite) dựng từ TOÀN BỘ migrations/*.sql. node:sqlite gắn số JavaScript thành SỐ THỰC, đúng như D1 — nên ca «số tròn vẫn qua và lưu thành
// số nguyên» ở đây là ca thật của bản chạy thật, không phải ca giả lập.
// Bốn việc: (1) danh sách cột tiền (scripts/cot-tien.mjs) khớp lược đồ — cột tên giống tiền mà chưa xếp loại là ĐỎ; (2) cột rào bằng CHECK có điều kiện kiểu số;
// (3) TỪNG cột rào bằng trigger chặn số lẻ / chữ lúc chèn và lúc sửa, số nguyên thì qua; (4) câu kiểm dữ liệu R-TIEN-1 phủ đúng mọi cột tiền, có ca đỏ cho từng bảng.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";

interface Kiem { code: string; what: string; sql: string; level: string }
const { COT_TIEN_TRIGGER, COT_TIEN_CHECK, KHONG_PHAI_TIEN, cotTienTheoBang } = (await import(new URL("../scripts/cot-tien.mjs", import.meta.url).href)) as {
  COT_TIEN_TRIGGER: Record<string, string[]>;
  COT_TIEN_CHECK: Record<string, string[]>;
  KHONG_PHAI_TIEN: Record<string, string>;
  cotTienTheoBang: () => { bang: string; cot: string[] }[];
};
const { CHECKS, demViPham } = (await import(new URL("../scripts/audit-checks.mjs", import.meta.url).href)) as { CHECKS: Kiem[]; demViPham: (c: Kiem, rows: unknown[]) => number };

/** Tên cột «giống tiền». Rộng có chủ ý: thà bắt nhầm (rồi ghi lý do vào KHONG_PHAI_TIEN) còn hơn sót một cột tiền mới. */
const TEN_GIONG_TIEN =
  /amount|price|total|deposit|discount|increase|per_pax|_snapshot$|limit|ceiling|fee|cost|commission|paid|balance|charge|revenue|cash|refund|debt|credit|debit|vnd|(^|_)tip(_|$)|tien|^gia_|_gia$|^phi_|_phi$|coc|hoa_hong|cong_no|micro_usd/i;
const KIEU_SO = /INT|REAL|NUM|DEC|FLOA|DOUB/;
const HUONG_DAN =
  "Cột có tên giống tiền mà chưa xếp loại ở scripts/cot-tien.mjs. Là tiền đồng: (cột mới) khai CHECK (cột IS NULL OR typeof(cột) = 'integer') ngay trong migration rồi thêm vào " +
  "COT_TIEN_CHECK; (cột của bảng đã có) thêm trigger theo khuôn migrations/0202_tien_la_so_nguyen.sql rồi thêm vào COT_TIEN_TRIGGER. Không phải tiền đồng: thêm vào KHONG_PHAI_TIEN kèm lý do.";

interface Cot { name: string; type: string; nn: number; d: string | null; pk: number }
type GiaTri = string | number | null;

const DIR = new URL("../migrations/", import.meta.url);
let chung: DatabaseSync | null = null;
/** Một cơ sở dữ liệu cho cả tệp (dựng từ mọi migration mất vài giây); mỗi bài tự bọc phần ghi trong một giao dịch rồi hoàn lại. */
function csdl(): DatabaseSync {
  if (chung) return chung;
  const db = new DatabaseSync(":memory:");
  for (const f of readdirSync(DIR).filter((f) => f.endsWith(".sql")).sort()) db.exec(readFileSync(new URL(f, DIR), "utf8"));
  db.exec("PRAGMA foreign_keys = OFF"); // các bài dưới chèn dòng tối thiểu, không dựng cả cây khoá ngoại (đặt ngoài giao dịch mới có hiệu lực)
  chung = db;
  return db;
}
const hang = <R>(db: DatabaseSync, sql: string, ...a: GiaTri[]): R[] => JSON.parse(JSON.stringify(db.prepare(sql).all(...a))) as R[];
const cotCua = (db: DatabaseSync, bang: string): Cot[] => hang<Cot>(db, `SELECT name, upper(type) AS type, "notnull" AS nn, dflt_value AS d, pk FROM pragma_table_info(?)`, bang);
const khoa = (m: Record<string, string[]>): string[] => Object.entries(m).flatMap(([bang, cot]) => cot.map((c) => `${bang}.${c}`));
const loi = (f: () => void): string => {
  try { f(); return ""; } catch (e) { return e instanceof Error ? e.message : String(e); }
};
const TRIGGER_TIEN = (bang: string): string[] => [`${bang}_money_integer_insert`, `${bang}_money_integer_update`];

/**
 * Chạy `viec` với RIÊNG lớp rào tiền của `bang`: gỡ tạm mọi trigger khác của bảng và tắt CHECK, để chèn được một dòng tối thiểu mà không dựng cả nghiệp vụ quanh nó.
 * `boRaoTien` gỡ luôn hai trigger tiền (dựng dữ liệu hỏng «có từ trước migration» cho ca đỏ của R-TIEN-1). Mọi thứ hoàn lại khi xong.
 */
function coLap(db: DatabaseSync, bang: string, viec: () => void, boRaoTien = false): void {
  db.exec("BEGIN");
  try {
    for (const t of hang<{ name: string }>(db, "SELECT name FROM sqlite_master WHERE type = 'trigger' AND tbl_name = ?", bang)) {
      if (boRaoTien || !TRIGGER_TIEN(bang).includes(t.name)) db.exec(`DROP TRIGGER "${t.name}"`);
    }
    db.exec("PRAGMA ignore_check_constraints = ON");
    db.exec(`DELETE FROM ${bang}`); // vài bảng có dòng do migration gieo sẵn (vd prc_entry_limit_policy): dọn để các phép đếm dưới chỉ thấy dòng của bài
    viec();
  } finally {
    db.exec("PRAGMA ignore_check_constraints = OFF");
    db.exec("ROLLBACK");
  }
}
let soDong = 0;
/** Chèn một dòng tối thiểu: cột trong `giaTri` lấy đúng giá trị đó; khoá chính và cột bắt buộc không có mặc định nhận giá trị giả theo kiểu; còn lại để mặc định. */
function chen(db: DatabaseSync, bang: string, giaTri: Record<string, GiaTri>): void {
  const ten: string[] = [];
  const gt: GiaTri[] = [];
  for (const c of cotCua(db, bang)) {
    if (c.name in giaTri) { ten.push(c.name); gt.push(giaTri[c.name] ?? null); continue; }
    const laSo = KIEU_SO.test(c.type);
    if (c.pk && laSo) continue; // INTEGER PRIMARY KEY tự sinh
    if (c.pk) { ten.push(c.name); gt.push(`dong-${++soDong}`); continue; }
    if (c.nn && c.d === null) { ten.push(c.name); gt.push(laSo ? 1 : "x"); }
  }
  db.prepare(`INSERT INTO ${bang} (${ten.join(", ")}) VALUES (${ten.map(() => "?").join(", ")})`).run(...gt);
}

test("danh sách cột tiền khớp lược đồ: cột số nào có tên giống tiền cũng đã được xếp loại; không mục nào trỏ tới cột không còn, không cột nào ở hai danh sách", () => {
  const db = csdl();
  const coThat = new Map<string, Cot>();
  const giongTien: string[] = [];
  for (const { name: bang } of hang<{ name: string }>(db, "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name")) {
    for (const c of cotCua(db, bang)) {
      coThat.set(`${bang}.${c.name}`, c);
      if ((c.type === "" || KIEU_SO.test(c.type)) && TEN_GIONG_TIEN.test(c.name)) giongTien.push(`${bang}.${c.name}`);
    }
  }
  const tien = [...khoa(COT_TIEN_TRIGGER), ...khoa(COT_TIEN_CHECK)];
  const tatCa = [...tien, ...Object.keys(KHONG_PHAI_TIEN)];
  assert.deepEqual(tatCa.filter((k) => !coThat.has(k)), [], "scripts/cot-tien.mjs có mục trỏ tới cột không còn trong lược đồ");
  assert.deepEqual(tatCa.filter((k, i) => tatCa.indexOf(k) !== i), [], "một cột chỉ được nằm ở một danh sách");
  assert.deepEqual(giongTien.filter((k) => !tatCa.includes(k)), [], HUONG_DAN);
  assert.deepEqual(tien.filter((k) => coThat.get(k)?.type !== "INTEGER"), [], "cột tiền phải khai kiểu INTEGER (CLAUDE.md §7)");
  assert.deepEqual(Object.keys(KHONG_PHAI_TIEN).filter((k) => !giongTien.includes(k)), [], "KHONG_PHAI_TIEN có mục thừa: cột đó không còn bị bộ quét tên bắt, xoá mục đi");
  assert.deepEqual(Object.entries(KHONG_PHAI_TIEN).filter(([, lyDo]) => lyDo.trim().length < 5).map(([k]) => k), [], "mỗi mục KHONG_PHAI_TIEN phải có lý do");
  // Con số của đặc tả (mục 6): 48 cột ở 27 bảng rào bằng trigger, trong đó 15 cột của sổ công nợ; cộng 3 cột rào bằng CHECK là đủ 51 cột tiền. Đổi danh sách thì đổi
  // luôn các số này một cách có chủ ý.
  assert.equal(khoa(COT_TIEN_TRIGGER).length, 48);
  assert.equal(Object.keys(COT_TIEN_TRIGGER).length, 27);
  assert.equal(khoa(COT_TIEN_TRIGGER).filter((k) => k.startsWith("bil_")).length, 15);
  // ADR-0266 (11/12): + 4 cột giá của ctl_price_policy_line rào bằng CHECK ⇒ 55.
  // ADR-0273 (17/12): + 2 mức trần của bil_credit_approval_policy và 3 cột bản chụp của ord_credit_approval (công nợ lúc duyệt, hai mức trần), đều rào bằng CHECK ⇒ 60.
  // ADR-0284 (25/12): + orders.collect_on_behalf_amount («nhờ Tour Đảo thu hộ») rào bằng CHECK ⇒ 61.
  // ADR-0283 (25/12): + bil_posting.collected_snapshot (số thu hộ chụp trên phiếu chốt) rào bằng CHECK ⇒ 62.
  // ADR-0288 (26/12): + bil_purged_bank_txn.transferred_amount, purged_amount rào bằng CHECK ⇒ 64.
  assert.equal(tien.length, 64);
});

test("cột tiền rào bằng CHECK: câu tạo bảng có điều kiện typeof(cột) = 'integer' cho đúng cột đó", () => {
  const db = csdl();
  for (const [bang, cots] of Object.entries(COT_TIEN_CHECK)) {
    const sql = hang<{ sql: string }>(db, "SELECT sql FROM sqlite_master WHERE type = 'table' AND name = ?", bang)[0]?.sql ?? "";
    // Chỉ nhận typeof: điều kiện kiểu `cột = round(cột)` còn nhận số thực vượt cỡ số nguyên 64 bit (vd 1e30) — cột như vậy phải rào thêm bằng trigger (COT_TIEN_TRIGGER).
    for (const c of cots) assert.match(sql, new RegExp(`typeof\\(\\s*${c}\\s*\\)\\s*=\\s*'integer'`), `${bang}.${c}: không thấy CHECK typeof trong câu tạo bảng`);
  }
});

test("mỗi bảng trong danh sách có đúng hai trigger tiền nguyên; trigger sửa khai đủ và đúng các cột tiền ở UPDATE OF; không trigger tiền nào nằm ngoài danh sách", () => {
  const db = csdl();
  for (const [bang, cots] of Object.entries(COT_TIEN_TRIGGER)) {
    const [chenT, suaT] = TRIGGER_TIEN(bang) as [string, string];
    const t = new Map(hang<{ name: string; sql: string }>(db, "SELECT name, sql FROM sqlite_master WHERE type = 'trigger' AND tbl_name = ?", bang).map((r) => [r.name, r.sql]));
    assert.match(t.get(chenT) ?? "", new RegExp(`BEFORE INSERT ON ${bang}\\b`), `${bang}: thiếu trigger ${chenT}`);
    const m = new RegExp(`BEFORE UPDATE OF ([a-z_, ]+) ON ${bang}\\b`).exec(t.get(suaT) ?? "");
    assert.ok(m, `${bang}: thiếu trigger ${suaT} (hoặc không khai UPDATE OF)`);
    assert.deepEqual(m[1]!.split(",").map((s) => s.trim()).sort(), [...cots].sort(), `${bang}: danh sách UPDATE OF của ${suaT} phải đúng bằng các cột tiền của bảng`);
  }
  const mong = Object.keys(COT_TIEN_TRIGGER).flatMap(TRIGGER_TIEN).sort();
  const coThat = hang<{ name: string }>(db, "SELECT name FROM sqlite_master WHERE type = 'trigger' AND name GLOB '*_money_integer_*' ORDER BY name").map((r) => r.name);
  assert.deepEqual(coThat, mong);
});

/** Gỡ tạm hai trigger tiền của `bang`, chạy `viec` (ghi giá trị hỏng như thể «có từ trước migration»), rồi dựng lại ĐÚNG hai trigger đó từ câu tạo đã lưu. */
function ghiNhuTruocMigration(db: DatabaseSync, bang: string, viec: () => void): void {
  const cu = hang<{ name: string; sql: string }>(db, "SELECT name, sql FROM sqlite_master WHERE type = 'trigger' AND tbl_name = ? AND name GLOB '*_money_integer_*'", bang);
  assert.equal(cu.length, 2, `${bang}: phải có đúng hai trigger tiền nguyên`);
  for (const t of cu) db.exec(`DROP TRIGGER "${t.name}"`);
  viec();
  for (const t of cu) db.exec(t.sql);
}

test("TỪNG cột tiền: chèn số lẻ, chữ, số vượt cỡ 64 bit đều bị chặn; sửa thành số lẻ hay chữ cũng bị chặn; số nguyên (gửi dạng số thực tròn như D1) thì qua; dòng hỏng có từ trước không bị kẹt", () => {
  const db = csdl();
  for (const [bang, cots] of Object.entries(COT_TIEN_TRIGGER)) {
    coLap(db, bang, () => {
      const dung = Object.fromEntries(cots.map((c) => [c, 450000])) as Record<string, GiaTri>;
      const chan = (c: string) => new RegExp(`^money_not_integer: ${bang}\\.${c} `);
      // Ví dụ 1 và 4 của đặc tả: chèn sai bị chặn, và chặn đúng tên cột.
      for (const c of cots) {
        for (const sai of [100.5, "12abc", 1e30] as GiaTri[]) {
          assert.match(loi(() => chen(db, bang, { ...dung, [c]: sai })), chan(c), `${bang}.${c}: chèn ${JSON.stringify(sai)} phải bị chặn`);
        }
      }
      assert.equal(hang<{ n: number }>(db, `SELECT count(*) AS n FROM ${bang}`)[0]!.n, 0, `${bang}: lần chèn bị chặn không được để lại dòng nào`);
      // Ví dụ 3: số nguyên gửi dạng số thực tròn (cách D1 và node:sqlite gắn số JavaScript) thì qua, lưu thành số nguyên.
      chen(db, bang, dung);
      for (const c of cots) {
        assert.deepEqual(hang(db, `SELECT ${c} AS v, typeof(${c}) AS kieu FROM ${bang}`), [{ v: 450000, kieu: "integer" }], `${bang}.${c}: 450000 phải lưu thành số nguyên`);
      }
      // Ví dụ 2 và 4: sửa sai bị chặn; sửa thành số tròn thì qua.
      for (const c of cots) {
        for (const bieuThuc of ["100.5", "'12abc'", `${c} + 0.5`]) {
          assert.match(loi(() => db.exec(`UPDATE ${bang} SET ${c} = ${bieuThuc}`)), chan(c), `${bang}.${c}: sửa thành ${bieuThuc} phải bị chặn`);
        }
        db.exec(`UPDATE ${bang} SET ${c} = 500000.0`);
        assert.deepEqual(hang(db, `SELECT ${c} AS v, typeof(${c}) AS kieu FROM ${bang}`), [{ v: 500000, kieu: "integer" }], `${bang}.${c}: sửa thành 500000.0 phải qua và lưu thành số nguyên`);
      }
      // Rỗng không phải việc của rào này: cột cho rỗng thì vẫn rỗng được; cột bắt buộc thì NOT NULL chặn như cũ (không phải lỗi «không nguyên»).
      for (const c of cots) {
        const batBuoc = cotCua(db, bang).find((x) => x.name === c)!.nn === 1;
        const l = loi(() => db.exec(`UPDATE ${bang} SET ${c} = NULL`));
        if (batBuoc) assert.match(l, /NOT NULL constraint failed/, `${bang}.${c}: rỗng ở cột bắt buộc phải do NOT NULL chặn`);
        else assert.equal(l, "", `${bang}.${c}: cột cho rỗng thì rào tiền không được chặn giá trị rỗng`);
      }
      // Dữ liệu hỏng CÓ TỪ TRƯỚC migration không bị kẹt (người kiểm độc lập, điểm N1): trigger sửa chỉ xét cột có giá trị ĐỔI. Dựng dòng mà MỌI cột tiền đều là 7.5.
      ghiNhuTruocMigration(db, bang, () => db.exec(`UPDATE ${bang} SET ${cots.map((c) => `${c} = 7.5`).join(", ")}`));
      for (const c of cots) {
        assert.equal(loi(() => db.exec(`UPDATE ${bang} SET ${c} = ${c}`)), "", `${bang}.${c}: ghi lại đúng giá trị hỏng cũ không phải là thêm cái hỏng mới — không chặn`);
        assert.match(loi(() => db.exec(`UPDATE ${bang} SET ${c} = 8.5`)), chan(c), `${bang}.${c}: đổi sang một giá trị hỏng KHÁC phải bị chặn`);
      }
      for (const c of cots) {
        assert.equal(loi(() => db.exec(`UPDATE ${bang} SET ${c} = 600000`)), "", `${bang}.${c}: sửa về số nguyên phải qua dù các cột tiền khác của dòng còn hỏng`);
      }
      for (const c of cots) assert.deepEqual(hang(db, `SELECT ${c} AS v, typeof(${c}) AS kieu FROM ${bang}`), [{ v: 600000, kieu: "integer" }]);
    });
  }
});

test("R-TIEN-1: mỗi bảng có cột tiền một câu kiểm, phủ đúng mọi cột tiền (rào bằng trigger lẫn bằng CHECK), mức fail; cơ sở dữ liệu mới dựng cho 0 vi phạm", () => {
  const db = csdl();
  const ks = CHECKS.filter((c) => c.code === "R-TIEN-1");
  const mong = cotTienTheoBang();
  assert.equal(ks.length, mong.length, "số câu R-TIEN-1 phải bằng số bảng có cột tiền");
  for (const { bang, cot } of mong) {
    const k = ks.filter((c) => c.what.endsWith(`: ${bang} (${cot.join(", ")})`));
    assert.equal(k.length, 1, `R-TIEN-1 phải có đúng một câu cho ${bang} (${cot.join(", ")})`);
    assert.equal(k[0]!.level, "fail");
    assert.match(k[0]!.sql, new RegExp(`FROM ${bang} WHERE`));
    for (const c of cot) assert.ok(k[0]!.sql.includes(`typeof(${c}) NOT IN ('integer', 'null')`), `R-TIEN-1 của ${bang} thiếu cột ${c}`);
    assert.equal(demViPham(k[0]!, db.prepare(k[0]!.sql).all()), 0);
  }
});

test("R-TIEN-1, ca đỏ cho TỪNG bảng rào bằng trigger: dòng tiền số lẻ hoặc chữ có từ trước migration (dựng bằng cách gỡ rào) bị câu kiểm của đúng bảng đó báo", () => {
  const db = csdl();
  const cuaBang = (bang: string): Kiem => {
    const k = CHECKS.filter((c) => c.code === "R-TIEN-1" && c.what.includes(`: ${bang} (`));
    assert.equal(k.length, 1, `thiếu câu R-TIEN-1 cho ${bang}`);
    return k[0]!;
  };
  for (const [bang, cots] of Object.entries(COT_TIEN_TRIGGER)) {
    coLap(db, bang, () => {
      const k = cuaBang(bang);
      const dem = (): number => demViPham(k, db.prepare(k.sql).all());
      chen(db, bang, Object.fromEntries(cots.map((c) => [c, 450000])));
      assert.equal(dem(), 0, `${bang}: dòng tiền nguyên không phải vi phạm`);
      for (const c of cots) {
        for (const sai of ["100.5", "'12abc'"]) {
          db.exec(`UPDATE ${bang} SET ${c} = ${sai}`);
          assert.equal(dem(), 1, `${bang}.${c} = ${sai}: R-TIEN-1 phải báo 1 dòng`);
        }
        db.exec(`UPDATE ${bang} SET ${c} = 450000`);
        assert.equal(dem(), 0);
      }
    }, true);
  }
});
