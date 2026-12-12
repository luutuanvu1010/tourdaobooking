// MÁY CANH của «bản sao chia sẻ» (ADR-0269 Đ2′; chủ dự án 12/12/2026: «chia sẻ mã nguồn nhưng không chia sẻ phần hồn của nó»).
// Chặn NHẦM và QUÊN: một tài liệu nền, một quyết định, một tệp của cách làm với AI lọt vào phần được chia sẻ; một tên cấm nằm trong mã được chia sẻ;
// một tệp được chia sẻ dựa vào tệp ở lại (bản sao sẽ gãy). Không chống người cố ý sửa scripts/chia-se/luat-loc.mjs: sửa tệp đó là việc chủ dự án duyệt.
// Luật lọc và lý do: scripts/chia-se/luat-loc.mjs. Bài này và công cụ tạo bản sao cũng ở lại, vì chúng kể tên phần ở lại.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import {
  BAI_KIEM_O_LAI,
  CHOT_PHAI_O_LAI,
  LENH_GIU,
  MD_DA_RA,
  TEP_PHU,
  duocChiaSe,
  laVanBan,
  nhapKhauThieu,
  packageBanSao,
  timTenCam,
} from "../scripts/chia-se/luat-loc.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const tatCa: string[] = execFileSync("git", ["-C", ROOT, "ls-files", "-z"], { encoding: "utf8", maxBuffer: 1 << 28 }).split("\0").filter(Boolean);
const co = new Set(tatCa);
const doc = (p: string) => readFileSync(join(ROOT, p), "utf8");
const di = tatCa.filter((p) => duocChiaSe(p));

test("mọi tệp chốt còn tồn tại và đều ở lại (đổi tên tệp chốt thì sửa danh sách, không bỏ chốt)", () => {
  const mat = CHOT_PHAI_O_LAI.filter((p: string) => !co.has(p));
  assert.deepEqual(mat, [], `tệp chốt không còn trong kho: ${mat.join(", ")}`);
  const lot = CHOT_PHAI_O_LAI.filter((p: string) => duocChiaSe(p));
  assert.deepEqual(lot, [], `tệp chốt lọt vào bản sao: ${lot.join(", ")}`);
});

test("lớp chặn thứ hai, viết độc lập với luật lọc: không tài liệu, luật, cách làm với AI hay tệp CLAUDE.md nào đi", () => {
  const DUOC = new Set(["docs/data-dictionary.json", "docs/DATA-DICTIONARY.md", "docs/BANG-THAM-CHIEU.md"]);
  const cam = di.filter((p) => (/^(docs|playbook|\.claude|\.github|\.superpowers|tro-ly-may)\//.test(p) && !DUOC.has(p)) || /(^|\/)CLAUDE\.md$/.test(p) || !p.includes("/") && /\.md$/.test(p));
  assert.deepEqual(cam, [], `tệp thuộc phần ở lại mà đi: ${cam.slice(0, 20).join(", ")}`);
  assert.ok(di.length > 1500, `phần chia sẻ chỉ còn ${di.length} tệp — luật lọc có vẻ hỏng theo hướng ngược lại`);
});

test("tệp .md nào đi cũng đã được rà và ghi tên (MD_DA_RA)", () => {
  const la = di.filter((p) => p.endsWith(".md") && !MD_DA_RA.includes(p));
  assert.deepEqual(la, [], `tệp .md chưa rà mà đi: ${la.join(", ")} — đọc rồi ghi tên vào MD_DA_RA, hoặc cho ở lại`);
  const thua = MD_DA_RA.filter((p: string) => !di.includes(p));
  assert.deepEqual(thua, [], `MD_DA_RA còn tên tệp không đi nữa: ${thua.join(", ")}`);
});

test("không tệp nào của bản sao chứa tên của bộ khung (TEN_CAM), kể cả trong tên tệp và tệp phủ", () => {
  const thay: string[] = [];
  for (const p of di) {
    for (const t of timTenCam(p)) thay.push(`${p} (tên tệp) «${t.ten}»`);
    if (!laVanBan(p)) continue;
    for (const t of timTenCam(doc(p))) thay.push(`${p}:${t.dong} «${t.ten}» — ${t.trich}`);
  }
  for (const nguon of Object.values(TEP_PHU) as string[]) for (const t of timTenCam(doc(nguon))) thay.push(`${nguon}:${t.dong} «${t.ten}» (tệp phủ)`);
  assert.deepEqual(thay, [], `tên cấm trong phần chia sẻ (${thay.length} chỗ): sửa chữ, hoặc cho tệp ở lại\n${thay.slice(0, 20).join("\n")}`);
});

test("tệp đi chỉ nhập khẩu tệp đi: bản sao không gãy vì thiếu tệp ở lại", () => {
  const thieu = nhapKhauThieu(tatCa, doc).map((t: { tu: string; den: string }) => `${t.tu} → ${t.den}`);
  assert.deepEqual(thieu, [], `lệnh nhập khẩu trỏ tới tệp ở lại:\n${thieu.slice(0, 20).join("\n")}`);
});

test("bài kiểm ở lại được ghi từng tên, còn tồn tại, và đúng là bài kiểm", () => {
  const sai = BAI_KIEM_O_LAI.filter((p: string) => !co.has(p) || !/^src\/.+\.test\.ts$/.test(p));
  assert.deepEqual(sai, [], `BAI_KIEM_O_LAI có tên không còn đúng: ${sai.join(", ")}`);
  assert.equal(new Set(BAI_KIEM_O_LAI).size, BAI_KIEM_O_LAI.length, "BAI_KIEM_O_LAI có tên trùng");
});

test("package.json của bản sao chỉ còn lệnh dựng, chạy, kiểm; lệnh nào trỏ tới kịch bản thì kịch bản đó có trong bản sao", () => {
  const goc = JSON.parse(doc("package.json"));
  const ban = JSON.parse(packageBanSao(doc("package.json")));
  assert.deepEqual(Object.keys(ban.scripts).sort(), LENH_GIU.filter((k: string) => k in goc.scripts).sort());
  for (const cam of ["day-len", "trien-khai", "kiem-truoc-nhap", "db:migrate:remote", "len-chinh-thuc", "len-demo", "len-dev"]) assert.ok(!(cam in ban.scripts), `lệnh «${cam}» còn trong bản sao`);
  assert.deepEqual({ ...ban, scripts: null }, { ...goc, scripts: null }, "ngoài mục scripts, package.json của bản sao phải giống bản chính");
  const phu = new Set(Object.keys(TEP_PHU));
  for (const [ten, lenh] of Object.entries(ban.scripts) as [string, string][]) {
    for (const m of lenh.matchAll(/(?:scripts|tests)\/[\w\-/]+\.mjs/g)) assert.ok(duocChiaSe(m[0]) || phu.has(m[0]), `lệnh «${ten}» gọi ${m[0]} nhưng tệp đó ở lại`);
  }
});

test("tệp phủ tồn tại, và tệp bị phủ vốn thuộc phần đi hoặc là README", () => {
  for (const [den, nguon] of Object.entries(TEP_PHU) as [string, string][]) {
    assert.ok(co.has(nguon), `thiếu tệp phủ ${nguon}`);
    assert.ok(!duocChiaSe(nguon), `tệp phủ ${nguon} không được tự đi theo đường dẫn gốc`);
    assert.ok(den === "README.md" || duocChiaSe(den), `tệp phủ đặt vào ${den}, nơi không thuộc phần đi`);
  }
});
