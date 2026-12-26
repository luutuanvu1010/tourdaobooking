// LUẬT LỌC của «bản sao chia sẻ» (ADR-0269 Đ2′, chủ dự án 12/12/2026: «chia sẻ mã nguồn nhưng không chia sẻ phần hồn của nó»).
// MỘT nguồn cho công cụ tạo bản sao (scripts/chia-se/tao-ban-sao.mjs) và máy canh (src/chia-se-ban-sao.test.ts).
//
// Nguyên tắc: DANH SÁCH TRẮNG, và thứ đã chia sẻ thì không thu hồi được, nên chỗ nào ngờ thì Ở LẠI.
//   - Mã sản phẩm (src/modules, src/shared, mã ở gốc src, web, public, migrations, ca tiền mẫu, bộ thử đầu-cuối) đi theo thư mục.
//   - Ba vùng trộn lẫn sản phẩm với cách làm thì phải CÓ TÊN mới được đi, tệp mới thêm mặc định ở lại:
//     kịch bản (scripts/), tệp dùng chung của bài kiểm (tests/audit/), bài kiểm ở gốc src/ (danh sách ở bai-kiem-goc-di.json).
//   - Phần ở lại («phần hồn»): bộ luật nền (playbook/, Hiến chương, tờ khai, ba khung đối chiếu), mọi quyết định và lý do (docs/adr, đặc tả, kế hoạch,
//     kiểm toán), cách làm với AI (CLAUDE.md mọi cấp, .claude/, sổ hàng rào, bài kiểm và dữ liệu của các hàng rào, bộ chấm trợ lý đánh giá giao diện),
//     vận hành và phát hành (sổ bàn giao, lệnh nhập, lệnh phát hành, sao lưu, lượt kiểm GitHub, bản Development), bộ thử tấn công của kiểm toán,
//     bằng chứng và bản thiết kế giao diện.
// Thư mục này (scripts/chia-se/) và máy canh của nó cũng ở lại: chúng kể tên phần ở lại.
import { readFileSync } from "node:fs";

const docJson = (ten) => JSON.parse(readFileSync(new URL(ten, import.meta.url), "utf8"));

/** Bỏ dấu tiếng Việt (để bắt chữ viết không dấu, hoặc dấu tách rời kiểu NFD). */
export const boDau = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D");

// ---------------------------------------------------------------- 1. Thứ không bao giờ đi

/** Tên thư mục cấm ở MỌI cấp (không chỉ ở gốc kho), không phân biệt hoa thường. */
const DOAN_CAM = new Set([".claude", "playbook", ".github", ".superpowers", "tro-ly-may"]);
/** Ba tệp mô tả dữ liệu do máy sinh từ mã: thứ duy nhất dưới một thư mục `docs` được đi. */
const TAI_LIEU_DI = new Set(["docs/data-dictionary.json", "docs/DATA-DICTIONARY.md", "docs/BANG-THAM-CHIEU.md"]);

/** Tệp nằm dưới một thư mục cấm (ở bất kỳ cấp nào). */
export function thuocGocCam(p) {
  const doan = p.split("/").slice(0, -1).map((d) => d.toLowerCase());
  if (doan.some((d) => DOAN_CAM.has(d))) return true;
  return doan.includes("docs") && !TAI_LIEU_DI.has(p);
}

/** Tệp luật cho AI, ở mọi cấp, không phân biệt hoa thường. */
export const TEP_LUAT_AI = /(^|\/)(claude|agents|gemini)\.md$/i;

/** Ở lại dù nằm trong vùng đi theo thư mục. */
export const BO = [
  /^golden\/readme\.md$/i, // trang mô tả cách làm «sổ vàng»; các tệp ca mẫu thì đi
  /^tests\/e2e\/readme\.md$/i, // kể cách chia phần lượt kiểm GitHub và nhiều lý do; lệnh chạy đã có ở README của bản sao
];

/** Bài kiểm NGOÀI gốc src ở lại, ghi từng tên: có một ca dựa vào lệnh phát hành, hoặc đọc câu SQL trong thư mục bằng chứng. */
export const BAI_KIEM_O_LAI = ["src/modules/ve-dien-tu/d1-thamdo.test.ts", "src/shared/thong-bao-doi.test.ts"];

// ---------------------------------------------------------------- 2. Thứ phải CÓ TÊN mới được đi

const TEP_GOC_DI = new Set(["package.json", "package-lock.json", "tsconfig.json", ".gitignore", ".dev.vars.example", "worker-configuration.d.ts", "wrangler.jsonc"]);

/** Kịch bản được đi: thứ mà lệnh dựng, lệnh kiểm, bộ thử đầu-cuối hay một bài kiểm được đi gọi tới; cộng công cụ chạy tay ở CONG_CU_TAY. */
export const KICH_BAN_DI = new Set(
  [
    "audit-checks.mjs", "audit-checks.d.mts", "audit-invariants.mjs", "audit-luot.mjs", "audit-thuong-mai.mjs",
    "bang-tham-chieu-lib.mjs", "gen-bang-tham-chieu.mjs", "quet-nut-lib.mjs",
    "data-dictionary-lib.mjs", "gen-data-dictionary.mjs",
    "chay-test.mjs", "sinh-so-do-trang.mjs", "tro-ly-cau-truc-lib.mjs", "in-phien-ban.mjs",
    "d1-tam.mjs", "staff-lib.mjs", "create-staff.mjs", "dev-iphone.mjs", "tai-khoan-thu.mjs",
    "cot-tien.mjs", "xoa-han/khai.mjs", "source-mask-lib.mjs", "quet-gia-tri-cung.mjs",
    "cau-doc-doi-tac-thieu-vai-tro.mjs", // bài kiểm bất biến dữ liệu (được đi) nhập một câu SQL từ đây; phần ghi chú kể việc vận hành được che
    "kiem-phan.mjs", "thoi-gian-test.json",
    "giao-dien/do-khung-ci.mjs", "giao-dien/do-khung-goc.mjs", "giao-dien/cham-khung-goc.mjs", "giao-dien/dem-khung-goc.mjs",
    "giao-dien/cdp.mjs", "giao-dien/moi-truong.mjs", "giao-dien/tham-so.mjs", "giao-dien/thoi-gian-khung.json",
  ].map((t) => `scripts/${t}`),
);

/** Công cụ chạy tay được đi dù không tệp nào gọi (README của bản sao nhắc tới, hoặc bộ thử đầu-cuối gọi bằng đường dẫn lúc chạy). */
export const CONG_CU_TAY = ["scripts/create-staff.mjs", "scripts/dev-iphone.mjs", "scripts/audit-invariants.mjs"];

/** Tệp dùng chung của bài kiểm (khung thử, dữ liệu gieo) được đi. Bộ thử tấn công của kiểm toán (`*.test.mjs`) và README ở đó thì ở lại. */
export const KIEM_CHUNG_DI = new Set(
  [
    "harness.mjs", "chan-roi-nop.mjs", "chi-tien-mat.mjs", "cloudflare-workers-gia.mjs", "dieu-chinh-lib.mjs", "dieu-phoi-khung.mjs", "dong-ho-gio-xau.mjs", "dong-tien.mjs",
    "gieo-ban-chup.mjs", "gieo-cap-mua-moi.mjs", "gieo-vc.mjs", "huy-don.mjs", "muc-hien-mo-duoc-khung.mjs", "nhat-ky-hang.mjs", "nop-theo-cong-no.mjs",
    "thung-rac-cau-hinh-khung.mjs", "thung-rac-ho-so-khung.mjs", "thung-rac-quet-khung.mjs",
    "thung-rac-route-ghi-ds.mjs", "tra-sau-moc.mjs", "xac-nhan-khung.mjs",
  ].map((t) => `tests/audit/${t}`),
);

/**
 * Bài kiểm ở GỐC src/ được đi, ghi từng tên. Gốc src là nơi các hàng rào của cách làm nằm lẫn với bài kiểm sản phẩm, nên bài MỚI mặc định ở lại.
 * Cách xếp ngày 12/12/2026: bài nào có phần mở đầu (8 dòng) kể về luật, hàng rào, cách làm thì ở lại; bài nào dựa vào tệp ở lại thì ở lại; còn lại đi.
 * Ngoại lệ có tên: `src/architecture.test.ts` đi dù phần mở đầu kể luật, vì bước dựng giao diện (scripts/sinh-so-do-trang.mjs) đọc nó lúc chạy.
 */
export const BAI_KIEM_GOC_DI = new Set(docJson("./bai-kiem-goc-di.json"));

/**
 * Tệp ở gốc src/ không phải bài kiểm được đi, ghi từng tên: mã lắp ráp của máy chủ và dữ liệu của một bài kiểm được đi.
 * Tệp MỚI ở gốc src/ mặc định ở lại, kể cả tệp mã (người kiểm độc lập 12/12: `src/nguyen-tac-goc.ts` từng đi mặc định).
 */
const TEP_GOC_SRC_DI = new Set(["src/index.ts", "src/bao-loi-dinh-gio.ts", "src/ban-dung-thu.ts", "src/dom-gia.ts", "src/muc-giao-dien-hien-trang.json"]);

/** Tệp này có vào bản sao không. */
export function duocChiaSe(p) {
  if (thuocGocCam(p) || TEP_LUAT_AI.test(p)) return false;
  if (BO.some((r) => r.test(p)) || BAI_KIEM_O_LAI.includes(p)) return false;
  if (!p.includes("/")) return TEP_GOC_DI.has(p);
  if (TAI_LIEU_DI.has(p)) return true;
  if (p.startsWith("scripts/")) return KICH_BAN_DI.has(p);
  if (p.startsWith("tests/audit/")) return KIEM_CHUNG_DI.has(p);
  if (p.startsWith("tests/e2e/")) return true;
  if (p.startsWith("src/")) {
    const sau = p.slice(4);
    if (sau.startsWith("modules/") || sau.startsWith("shared/")) return true;
    if (sau.includes("/")) return false; // thư mục khác ở gốc src (dữ liệu mẫu của bài kiểm ở lại…)
    // Mọi tệp ở gốc src đều phải có tên. Tên có chữ «test» (bất kể hoa thường, đuôi .ts/.mts/.cts) chỉ đi theo danh sách bài kiểm.
    if (/test/i.test(sau)) return /\.test\.ts$/.test(sau) && BAI_KIEM_GOC_DI.has(p);
    return TEP_GOC_SRC_DI.has(p);
  }
  if (/^(web|public|migrations)\//.test(p)) return true;
  return /^golden\/.+\.json$/.test(p);
}

// ---------------------------------------------------------------- 3. Tệp «chốt» và tệp văn bản đã rà

/** Nếu một tệp ở đây lọt vào bản sao thì luật lọc đã hỏng. Máy canh đòi mọi chốt còn tồn tại và đều ở lại. */
export const CHOT_PHAI_O_LAI = [
  "CLAUDE.md", "src/CLAUDE.md", "web/CLAUDE.md", "RANG_BUOC_NGOAI.md", "README.md", ".gitattributes",
  "playbook/CONSTITUTION.md", "playbook/GOVERNANCE.md", "playbook/FRAMEWORK.md",
  "docs/ARCHITECTURE.md", "docs/kernel-18.md", "docs/Ref/MWG-5-tru-cot.md", "docs/Ref/Oracle-crm-triet-ly-va-checklist.md", "docs/Ref/tieu-chi-doi-chieu.md",
  "docs/adr/README.md", "docs/SPEC-tourdao-sales.md", "docs/SYSTEM-DESIGN.md", "docs/CHANGE-GUIDE.md", "docs/SO-HANG-RAO.md", "docs/quyen-hoan.json",
  "docs/HANDOFF-N1.md", "docs/QUY-TRINH-PHAT-HANH.md", "docs/KHOI-PHUC-DU-LIEU.md", "docs/TIEU-CHI-GIAO-DIEN.md", "docs/so-do-kien-truc/README.md", "docs/BACKLOG.md",
  ".claude/settings.json", ".claude/hooks/guard-remote.mjs", ".claude/agents/nguoi-kiem-doc-lap.md", ".github/workflows/kiem.yml",
  "scripts/day-len.mjs", "scripts/trien-khai.mjs", "scripts/release-lib.mjs", "scripts/sao-luu.mjs", "scripts/chrome-ci.sh", "scripts/dung-tai-san-dev.mjs",
  "scripts/giao-dien/README.md", "scripts/giao-dien/cham-vi-du.mjs", "scripts/giao-dien/vi-du/ca.json",
  "scripts/chia-se/luat-loc.mjs", "scripts/chia-se/tao-ban-sao.mjs", "scripts/chia-se/bai-kiem-goc-di.json", "src/chia-se-ban-sao.test.ts",
  "tests/audit/README.md", "tests/audit/redteam.test.mjs", "tests/audit/doi-tac.test.mjs", "tests/e2e/README.md", "golden/README.md",
  "src/claude-guard.test.ts", "src/claude-guard.cases.json", "src/release-lib.fixtures/migrations-list-con-cho.txt", "src/dung-tai-san-dev.test.ts",
  "src/permission-enforcement.test.ts", "src/route-write-guard.test.ts", "src/hang-du-lieu.test.ts",
  "wrangler.dev.jsonc", "wrangler.demo.jsonc",
];

/** Tệp văn bản mô tả: nơi «phần hồn» dễ nằm nhất. Đuôi so không phân biệt hoa thường. */
export const laTaiLieu = (p) => /\.(md|markdown|mdx|rst|adoc|txt)$/i.test(p);
/** Tệp văn bản mô tả nào đi cũng phải có tên ở đây (đã có người đọc qua). Hai tệp .txt là giấy phép của phông chữ và của thư viện quét mã. */
export const VAN_BAN_DA_RA = ["docs/BANG-THAM-CHIEU.md", "docs/DATA-DICTIONARY.md", "public/fonts/OFL-be-vietnam-pro.txt", "web/vendor/jsqr.LICENSE.txt"];

// ---------------------------------------------------------------- 4. Tên của bộ khung

/**
 * Tên của bộ khung không được xuất hiện trong bất kỳ tệp nào của bản sao (chủ dự án 12/12 nêu đích danh «trục mwg», «18 kernel»).
 * Quét sau khi chuẩn hoá chữ (NFC) và trên cả bản bỏ dấu; không phân biệt hoa thường.
 * Chỉ là TÊN. Số hiệu kiểu «ADR-0123», «Hiến chương 5.4» trong ghi chú mã vẫn đi theo mã (trỏ tới văn bản không có trong bản sao): ADR-0269 Đ2′ điều 9.
 */
export const TEN_CAM = [
  ["MWG", /(^|[^a-z0-9])mwg([^a-z0-9]|$)|m\.w\.g/i],
  ["Thế Giới Di Động", /the\s*gioi\s*di\s*dong/i],
  ["Kernel", /kernel/i],
  ["K-18", /(^|[^a-z0-9])k[\s_-]?18([^a-z0-9]|$)/i],
  ["Oracle", /oracle/i],
  ["TCA", /(^|[^a-z0-9])tca([^a-z0-9]|$)/i],
  ["Master-Project-Framework", /master[\s_-]*project[\s_-]*framework/i],
  ["Enterprise OS", /enterprise[\s_-]*os([^a-z]|$)/i],
  ["playbook", /playbook/i],
];

/** Tên cấm xuất hiện trong văn bản: trả [{ dong, ten, trich }]. */
export function timTenCam(noiDung) {
  const kq = [];
  const dong = noiDung.normalize("NFC").split("\n");
  for (let i = 0; i < dong.length; i++) {
    const tran = boDau(dong[i]);
    for (const [ten, re] of TEN_CAM) if (re.test(dong[i]) || re.test(tran)) kq.push({ dong: i + 1, ten, trich: dong[i].trim().slice(0, 160) });
  }
  return kq;
}

/** Tệp nhị phân (ảnh, phông chữ): có byte 0 trong 8.000 byte đầu. Mọi tệp khác đều được quét tên cấm, bất kể đuôi. */
export const laNhiPhan = (buf) => buf.subarray(0, 8000).includes(0);

/**
 * CHE: vài dòng ghi chú trong mã được chia sẻ còn nhắc tên một khung đối chiếu hay tên một đặc tả ở lại. Hai tệp trong số đó là migration đã áp lên
 * bản chạy thật nên không sửa được ở bản chính; bản sao nhận bản đã thay chữ. Mỗi mục: [mẫu, chữ thay]. Máy canh đòi mỗi mẫu còn khớp ít nhất một lần.
 */
export const CHE = {
  "migrations/0017_order_status_audit_guards.sql": [[/Đối chiếu Oracle TCA bản 2 \(docs\/superpowers\/specs\/2026-09-21-doi-chieu-oracle-tca\.md, P-2 \+ P-5\)/g, "Đối chiếu nội bộ bản 2 (P-2 + P-5)"]],
  "migrations/0140_hop_thu_ban_hang.sql": [[/\(claude\/partner-type-ta-oracle-18-efd687\)/g, "(đang mở lúc đó)"]],
  "scripts/audit-checks.mjs": [[/đặc tả 2026-09-29 Transportation Kernel/g, "đặc tả vận chuyển 2026-09-29"]],
  "src/audit-invariants.test.ts": [[/đặc tả 2026-09-29 "Transportation Kernel và lỗ hệ thống"/g, "đặc tả vận chuyển 2026-09-29"]],
  "src/migrations-0017.test.ts": [[/Báo cáo đối chiếu Oracle TCA bản 2/g, "Báo cáo đối chiếu nội bộ bản 2"]],
  "src/shared/dieu-phoi-lich-chung.test.ts": [[/của bản soi Kernel/g, "của bản soi vận chuyển"]],
  // Ghi chú kể việc vận hành và cách làm với AI trong một kịch bản mà bài kiểm bất biến dữ liệu cần.
  "scripts/cau-doc-doi-tac-thieu-vai-tro.mjs": [
    [/Chủ tự chạy trên bản thật; AI KHÔNG chạy lệnh --remote \(CLAUDE\.md §8\)\. /g, ""],
    [/ \(ADR-0185, dòng «Xây trên lỗ đang hở»\)/g, " (ADR-0185)"],
  ],
  // Ghi chú kể nguồn gốc «kiểm toán» và mức nghiêm trọng của các lỗi ĐÃ vá, trong bộ thử đầu-cuối. Mã ca (DK-…) giữ lại vì tên bài in ra dùng nó.
  "tests/e2e/admin.mjs": [[/ \(kiểm toán 2026-09-24\)/g, ""]],
  "tests/e2e/dispatch.mjs": [
    [/ \(kiểm toán 24\/9; chủ dự án chốt 2026-09-26\)/g, " (chốt 2026-09-26)"],
    [/ — đúng cách kiểm toán dựng "tour 40 ngày trước"/g, ' — dựng "tour 40 ngày trước"'],
    [/ \(kiểm toán điểm khuất 24\/9, CRITICAL\)/g, ""],
  ],
  "tests/e2e/nhap-tay-va-gia-doi-tac.mjs": [[/ \(kiểm toán điểm khuất 24\/9, HIGH\)/g, ""]],
  "src/modules/orders/gia-thoa-thuan.test.ts": [[/ \(kiểm toán điểm khuất 2026-09-24, CRITICAL\)/g, ""]],
  "src/modules/orders/price-guards.ts": [[/\(kiểm toán điểm khuất 24\/9, HIGH — /g, "("]],
};

/** Nội dung của một tệp như nó sẽ nằm trong bản sao (đã che, nếu tệp có mục ở CHE). */
export function che(p, noiDung) {
  let s = noiDung;
  for (const [re, thay] of CHE[p] ?? []) s = s.replace(re, thay);
  return s;
}

// ---------------------------------------------------------------- 5. Bản sao không gãy, không mang tệp thừa

const RE_NHAP_KHAU = /(?:import|export)\s+(?:[^"'`;]*?\s+from\s+)?["']([^"']+)["']|import\(\s*["']([^"']+)["']\s*\)/g;
export const laMa = (p) => /\.(ts|mts|cts|mjs|cjs|js)$/.test(p);

/**
 * Lệnh nhập khẩu (import) tương đối của tệp được chia sẻ mà trỏ tới tệp Ở LẠI: bản sao sẽ gãy ở đó.
 * @param {string[]} tatCa mọi tệp của kho  @param {(p: string) => string} doc đọc nội dung một tệp
 * @returns {{ tu: string, den: string }[]}
 */
export function nhapKhauThieu(tatCa, doc, chiaSe = duocChiaSe) {
  const co = new Set(tatCa);
  const chuan = (p) => { const a = []; for (const x of p.split("/")) { if (x === "..") a.pop(); else if (x !== ".") a.push(x); } return a.join("/"); };
  const thieu = [];
  for (const p of tatCa) {
    if (!chiaSe(p) || !laMa(p)) continue;
    const thuMuc = p.includes("/") ? p.slice(0, p.lastIndexOf("/")) : "";
    for (const m of doc(p).matchAll(RE_NHAP_KHAU)) {
      const spec = m[1] ?? m[2];
      if (!spec.startsWith(".")) continue;
      const goc = chuan(`${thuMuc}/${spec}`);
      const den = [goc, `${goc}.ts`, `${goc}.mjs`, `${goc}.js`, `${goc}/index.ts`, goc.replace(/\.js$/, ".ts")].find((c) => co.has(c));
      if (den && !chiaSe(den)) thieu.push({ tu: p, den });
    }
  }
  return thieu;
}

const RE_DUONG_DAN = /["'`]((?:src|scripts|docs|tests|web|public|golden|migrations)\/[^"'`\s${}]+)["'`]/g;

/**
 * Chuỗi trong mã được đi mà đúng là đường dẫn tới một tệp Ở LẠI (không tính dòng ghi chú): dấu hiệu tệp được đi ĐỌC tệp ở lại lúc chạy, thứ mà
 * đồ thị nhập khẩu không thấy. Ca thật 12/12: bước dựng giao diện đọc `src/architecture.test.ts`. Cặp đã xem và biết là vô hại thì ghi ở DUONG_DAN_DA_RA.
 * @returns {{ tu: string, den: string }[]}
 */
export function duongDanToiTepOLai(tatCa, doc, chiaSe = duocChiaSe) {
  const co = new Set(tatCa);
  const kq = [];
  for (const p of tatCa) {
    if (!chiaSe(p) || !laMa(p)) continue;
    const thay = new Set();
    for (const l of doc(p).split("\n")) {
      if (/^\s*(\/\/|\*|\/\*)/.test(l)) continue;
      for (const m of l.replace(/\s\/\/ .*$/, "").matchAll(RE_DUONG_DAN)) if (co.has(m[1]) && !chiaSe(m[1])) thay.add(m[1]);
    }
    for (const den of thay) if (!(DUONG_DAN_DA_RA[p] ?? []).includes(den)) kq.push({ tu: p, den });
  }
  return kq;
}

/** Cặp «tệp được đi nhắc đường dẫn tới tệp ở lại» đã xem: chỉ là chữ trong văn bản sinh ra, tên hằng, bảng tra, hoặc giá trị mặc định của lệnh không đi. */
export const DUONG_DAN_DA_RA = {
  "scripts/bang-tham-chieu-lib.mjs": ["docs/adr/ADR-0167-bang-tham-chieu-ngon-ngu.md"], // chữ trong đầu tệp do máy sinh
  "scripts/data-dictionary-lib.mjs": ["src/hang-du-lieu.test.ts"], // chữ trong đầu tệp do máy sinh
  "scripts/giao-dien/do-khung-goc.mjs": ["docs/evidence/2026-11-21-khung-goc-thi-cong/bang-man.json"], // giá trị mặc định của lệnh đo, lệnh này không đi
  "scripts/kiem-phan.mjs": ["src/claude-guard-thoi-gian.test.ts", "scripts/dem-bai.mjs", "scripts/release-lib.mjs"], // tên hằng của bảng chia phần
  "tests/audit/nhat-ky-hang.mjs": ["src/giay-to-khong-lo-so.test.ts", "src/hai-lop-email-khong-lo.test.ts", "src/xoa-han-loai.test.ts"], // bảng tra «cột nào do bài nào canh»
};

/**
 * Tệp «mồ côi» trong ba vùng phải có tên: kịch bản, tệp dùng chung của bài kiểm, và tệp dữ liệu (không phải mã) dưới src/, scripts/, tests/ —
 * được đi mà KHÔNG tệp được đi nào khác nhắc tên. Tệp như vậy thường là phần sót lại của một thứ đã ở lại (dữ liệu của bài kiểm hàng rào, công cụ vận hành).
 * @param {string[]} tatCa  @param {(p: string) => string} doc  @param {string} lenhPackage các lệnh package.json của bản sao, nối lại
 */
export function tepMoCoi(tatCa, doc, lenhPackage = "", chiaSe = duocChiaSe) {
  const di = tatCa.filter(chiaSe);
  const ungVien = di.filter((p) => KICH_BAN_DI.has(p) || KIEM_CHUNG_DI.has(p) || (/^(src|scripts|tests)\//.test(p) && !laMa(p)));
  // Chỉ tính chỗ nhắc trong MÃ: bỏ dòng ghi chú (một dòng ghi chú nhắc tên không làm tệp hết mồ côi).
  const boGhiChu = (nd) => nd.split("\n").filter((l) => !/^\s*(\/\/|\*|\/\*)/.test(l)).map((l) => l.replace(/\s\/\/ .*$/, "")).join("\n");
  const noiDung = di.filter((p) => laMa(p) || /\.json$/.test(p)).map((p) => [p, laMa(p) ? boGhiChu(doc(p)) : doc(p)]);
  const tay = new Set(CONG_CU_TAY);
  return ungVien.filter((u) => {
    if (tay.has(u) || u === "scripts/audit-checks.d.mts") return false; // tệp khai kiểu đi cùng audit-checks.mjs
    if (lenhPackage.includes(u) || Object.keys(TEP_PHU).includes(u)) return false;
    // Khớp TRỌN tên tệp: trước và sau tên không được là chữ, số, gạch (để `hon.json` không ăn theo `chon.json`).
    const ten = u.slice(u.lastIndexOf("/") + 1).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const re = new RegExp(`(^|[^A-Za-z0-9_-])${ten}([^A-Za-z0-9_-]|$)`, "m");
    return !noiDung.some(([p, nd]) => p !== u && re.test(nd));
  });
}

/**
 * Dấu vết của cách làm trong ghi chú mã: KHÔNG chặn (ADR-0269 Đ2′ điều 9: lọc tệp không xoá được chúng), chỉ để công cụ đếm và báo tệp mới
 * hay tệp vừa đổi mang nhiều dấu vết, cho người chạy xem trước khi đẩy.
 */
export const DAU_VET = [/Hiến pháp/, /Hiến chương/, /SO-HANG-RAO/, /Điều 9\.4/, /người kiểm độc lập/i, /người thi công/i, /\bruling\b/i, /phiên điều phối/i];
export const demDauVet = (noiDung) => noiDung.split("\n").filter((l) => DAU_VET.some((r) => r.test(l))).length;

// ---------------------------------------------------------------- 6. Tệp riêng của bản sao

/** Lệnh trong package.json mà bản sao giữ; lệnh khác (nhập, phát hành, môi trường, dọn dẹp, đo giao diện) bị gỡ khỏi bản sao. */
export const LENH_GIU = ["dev", "types", "typecheck", "db:migrate:local", "build:web", "test", "test:e2e", "dict", "tham-chieu"];

/** Tệp phủ: bản sao nhận nội dung riêng thay cho (hoặc thêm vào) tệp của bản chính. Khoá = đường dẫn trong bản sao; giá trị = tệp nguồn trong thư mục này. */
export const TEP_PHU = {
  "README.md": "scripts/chia-se/phu/README.md",
  "TIEP-NHAN.md": "scripts/chia-se/phu/TIEP-NHAN.md",
  "LICENSE": "scripts/chia-se/phu/LICENSE",
  "CONTRIBUTING.md": "scripts/chia-se/phu/CONTRIBUTING.md",
  "SECURITY.md": "scripts/chia-se/phu/SECURITY.md",
  ".github/pull_request_template.md": "scripts/chia-se/phu/pull_request_template.md",
  "docs/TRIEN-KHAI-THU.md": "scripts/chia-se/phu/TRIEN-KHAI-THU.md",
  "scripts/chay-test.mjs": "scripts/chia-se/phu/chay-test.mjs",
};
/**
 * Đích của tệp phủ KHÔNG thuộc phần đi của bản chính: tệp chỉ bản sao mới có (trang giới thiệu, thông báo bản quyền, cách làm việc, bảo mật, mẫu yêu
 * cầu nhập, hướng dẫn chạy thử trên Cloudflare — chủ dự án 14/12/2026: «trình bày bản sao… cho mạch lạc, chuẩn mực»). Ghi TỪNG TÊN: hai trong số đó nằm
 * dưới thư mục mà luật lọc cấm với tệp của bản chính (`.github`, `docs`), nên đích lạ là máy canh đỏ. Nội dung do người viết riêng cho bản sao, không
 * chép từ tài liệu của bản chính.
 * `TIEP-NHAN.md` (tối 14/12/2026, chủ dự án: «hướng dẫn cho đội ngũ tiếp nhận dự án») đặt ở GỐC bản sao, không dưới `docs`: thêm đích thứ ba dưới một
 * thư mục cấm là nới danh sách ghim của máy canh, việc đó chờ chủ dự án duyệt riêng. Từ cùng ngày, máy canh ghim TRỌN danh sách này: thêm một tên,
 * ở bất kỳ đâu, là phải sửa bài kiểm.
 */
export const DICH_PHU_RIENG = new Set(["README.md", "TIEP-NHAN.md", "LICENSE", "CONTRIBUTING.md", "SECURITY.md", ".github/pull_request_template.md", "docs/TRIEN-KHAI-THU.md"]);
/**
 * Tệp của bản chính mà bản sao nhận nội dung KHÁC (tệp phủ ghi đè một tệp được đi). Ghi từng tên: không có danh sách này thì một tệp phủ có thể ghi
 * đè bất kỳ tệp mã nào của sản phẩm mà máy canh vẫn xanh (người kiểm độc lập 14/12).
 */
export const DICH_PHU_THAY = new Set(["scripts/chay-test.mjs"]);

/** package.json của bản sao: giữ nguyên mọi thứ, chỉ bớt các lệnh không thuộc LENH_GIU. */
export function packageBanSao(vanBan) {
  const p = JSON.parse(vanBan);
  p.scripts = Object.fromEntries(Object.entries(p.scripts ?? {}).filter(([k]) => LENH_GIU.includes(k)));
  return `${JSON.stringify(p, null, 2)}\n`;
}

/** .gitignore của bản sao: bỏ các dòng nói về thư mục ở lại và dòng ghi chú. */
export function gitignoreBanSao(vanBan) {
  return `${vanBan.split("\n").filter((l) => l.trim() && !/^\s*#/.test(l) && !/^(\.claude|docs|dist-(dev|demo))\//.test(l.trim())).join("\n")}\n`;
}

/**
 * wrangler.jsonc của bản sao: đổi tên Worker, thay mã cơ sở dữ liệu thật bằng mã rỗng, bỏ dòng tên miền, và thêm dòng mã tài khoản GIỮ CHỖ. Chạy ở
 * máy (`npm run dev`, bộ thử đầu-cuối) không cần các thứ đó; còn nếu ai lỡ chạy lệnh triển khai hay lệnh `--remote` từ bản sao thì không trúng bản
 * chạy thật.
 *
 * Hai chốt để bản sao chỉ triển khai được vào tài khoản Cloudflare THỬ mà người dùng bản sao tự điền (ADR-0269, bổ sung 14/12/2026):
 *   - `account_id` giữ chỗ: chưa điền thì mọi lệnh ghi lên Cloudflare hỏng; điền rồi thì wrangler chỉ ghi vào đúng tài khoản đó (wrangler 4.147 lấy
 *     `account_id` trong tệp cấu hình TRƯỚC biến môi trường và trước tài khoản đang đăng nhập — đọc ở mã `getActiveAccountId`);
 *   - `database_id` rỗng: mã cơ sở dữ liệu chỉ có nghĩa trong một tài khoản, nên điền mã của tài khoản thử thì không triển khai được ở tài khoản khác.
 * Tên cơ sở dữ liệu và tên sáu kho tệp GIỮ NGUYÊN như bản chính, có chủ ý: nhiều tệp được đi gọi đúng các tên đó (lệnh `db:migrate:local`, bộ thử
 * đầu-cuối, kịch bản tạo tài khoản; kịch bản đầu-cuối về tệp hồ sơ gọi tên kho tệp). Đổi tên là phải sửa nội dung từng tệp và bản sao lệch bản chính
 * ở nhiều chỗ hơn. Tên không phải khoá: không có quyền vào tài khoản Cloudflare của bản chạy thật thì tên không dùng được.
 */
export const MA_CSDL_RONG = "00000000-0000-0000-0000-000000000000";
export const MA_TAI_KHOAN_GIU_CHO = "DIEN_MA_TAI_KHOAN_CLOUDFLARE_THU";
export function wranglerBanSao(vanBan) {
  return vanBan
    .replace(/^[ \t]*"account_id"\s*:.*\n/gm, "")
    .replace(/("name"\s*:\s*")tourdao-sales(")/g, "$1tourdao-sales-ban-sao$2")
    .replace(/("(?:preview_)?database_id"\s*:\s*")[0-9a-fA-F-]{32,36}(")/g, `$1${MA_CSDL_RONG}$2`)
    .replace(/^[ \t]*"routes?"\s*:.*\n/gm, "")
    // Dòng mã tài khoản đặt ngay sau dòng tên Worker đầu tiên (ở cấp gốc), cùng lề. Đặt sai chỗ hay làm hỏng JSON thì wranglerConTroThat báo.
    .replace(/^([ \t]*)("name"\s*:\s*"tourdao-sales-ban-sao"\s*,[ \t]*\n)/m, `$1$2$1"account_id": "${MA_TAI_KHOAN_GIU_CHO}",\n`);
}

const docJsonc = (vanBan) => JSON.parse(vanBan.split("\n").filter((l) => !/^\s*\/\//.test(l)).join("\n"));

/** Mã cơ sở dữ liệu thật trong wrangler.jsonc của bản chính, ở mọi cấp (kể cả khối `env` và mã xem trước): không được xuất hiện ở đâu trong bản sao. */
export function maCsdlThat(vanBanGoc) {
  const kq = new Set();
  (function di(x) {
    if (Array.isArray(x)) x.forEach(di);
    else if (x && typeof x === "object") for (const [k, v] of Object.entries(x)) { if (/database_id$/.test(k) && typeof v === "string" && v !== MA_CSDL_RONG) kq.add(v); else di(v); }
  })(docJsonc(vanBanGoc));
  return [...kq];
}

/**
 * Chỗ wrangler.jsonc của bản sao còn trỏ vào bản chạy thật, tìm ở MỌI cấp: khoá tên miền, mã cơ sở dữ liệu khác mã rỗng, tên Worker thật, mã tài
 * khoản khác chữ giữ chỗ; và cấp gốc phải CÓ dòng mã tài khoản giữ chỗ.
 * Tệp gốc đổi cách viết (khối `env`, `route` số ít, tên miền nhiều dòng…) mà phép đổi bỏ sót thì hàm này báo, máy canh và công cụ dừng.
 */
export function wranglerConTroThat(vanBanBanSao) {
  let o;
  try { o = docJsonc(vanBanBanSao); } catch { return ["tệp không còn đọc được như JSON sau khi đổi"]; }
  const kq = [];
  if (!o || typeof o !== "object" || o.account_id !== MA_TAI_KHOAN_GIU_CHO) kq.push(".account_id: cấp gốc thiếu dòng mã tài khoản giữ chỗ");
  // Soát cả chữ thô, kể cả dòng ghi chú và mọi biến: không dãy nào có dạng một mã thật (32 ký tự hex, có hay không có gạch nối) ngoài mã rỗng.
  // Bắt mã tài khoản nằm trong ghi chú hay trong một biến tên khác (người kiểm độc lập 14/12), thứ mà phép duyệt theo khoá ở dưới không thấy.
  for (const m of vanBanBanSao.matchAll(/[0-9a-fA-F]{8}-?[0-9a-fA-F]{4}-?[0-9a-fA-F]{4}-?[0-9a-fA-F]{4}-?[0-9a-fA-F]{12}/g)) {
    if (m[0] !== MA_CSDL_RONG) kq.push(`dãy «${m[0].slice(0, 6)}…» có dạng một mã tài khoản hoặc mã cơ sở dữ liệu thật`);
  }
  (function di(x, duong) {
    if (Array.isArray(x)) x.forEach((y, i) => di(y, `${duong}[${i}]`));
    else if (x && typeof x === "object") for (const [k, v] of Object.entries(x)) {
      if (k === "route" || k === "routes") kq.push(`${duong}.${k}: còn khoá tên miền`);
      else if (/database_id$/.test(k) && v !== MA_CSDL_RONG) kq.push(`${duong}.${k}: còn mã cơ sở dữ liệu`);
      else if (k === "account_id" && v !== MA_TAI_KHOAN_GIU_CHO) kq.push(`${duong}.${k}: còn mã tài khoản`);
      else if (k === "name" && v === "tourdao-sales") kq.push(`${duong}.${k}: còn tên Worker thật`);
      else di(v, `${duong}.${k}`);
    }
  })(o, "");
  return kq;
}

/** Tệp của bản sao có nội dung tính từ tệp gốc (không phải chép nguyên). */
export const TEP_BIEN_DOI = { "package.json": packageBanSao, ".gitignore": gitignoreBanSao, "wrangler.jsonc": wranglerBanSao };
