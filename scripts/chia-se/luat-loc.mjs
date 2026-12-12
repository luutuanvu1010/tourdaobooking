// LUẬT LỌC của «bản sao chia sẻ» (ADR-0269 Đ2′, chủ dự án 12/12/2026: «chia sẻ mã nguồn nhưng không chia sẻ phần hồn của nó»).
// MỘT nguồn cho công cụ tạo bản sao (scripts/chia-se/tao-ban-sao.mjs) và máy canh (src/chia-se-ban-sao.test.ts).
//
// Nguyên tắc: DANH SÁCH TRẮNG. Tệp không khớp `GIU` thì KHÔNG vào bản sao; thư mục hay tài liệu mới thêm sau này mặc định ở lại.
// Phần ở lại («phần hồn»): bộ luật nền (playbook/, Hiến chương, tờ khai, ba khung đối chiếu), mọi quyết định và lý do (docs/adr, đặc tả, kế hoạch, kiểm toán),
// cách làm với AI (CLAUDE.md mọi cấp, .claude/, sổ hàng rào, bài kiểm của hàng rào), vận hành và phát hành (sổ bàn giao, lệnh nhập, lệnh phát hành, sao lưu),
// bằng chứng và bản thiết kế giao diện. Phần đi: mã sản phẩm, migration, bài kiểm của sản phẩm, công cụ dựng và thử ở máy, ba tệp mô tả dữ liệu do máy sinh.
// Thư mục này (scripts/chia-se/) và máy canh của nó cũng ở lại: chúng kể tên phần ở lại.

/** Khớp một trong các mẫu này mới được xét. */
export const GIU = [
  /^(src|web|public|migrations|golden)\//,
  /^tests\/(e2e|audit)\//,
  /^scripts\//,
  /^(package\.json|package-lock\.json|tsconfig\.json|\.gitignore|\.dev\.vars\.example|worker-configuration\.d\.ts|wrangler\.jsonc)$/,
  // Ba tệp mô tả dữ liệu do máy sinh từ mã; bài kiểm của sản phẩm và `npm run dict`, `npm run tham-chieu` đọc chúng.
  /^docs\/(data-dictionary\.json|DATA-DICTIONARY\.md|BANG-THAM-CHIEU\.md)$/,
];

// Kịch bản vận hành, phát hành, sao lưu, dọn dẹp một lần và công cụ của cách làm với AI: ở lại.
const KICH_BAN_O_LAI = [
  "day-len", "trien-khai", "release-lib", "release-shell", "kiem-truoc-nhap", "kiem-phien-ban", "theo-doi-kiem",
  "sao-luu", "sao-luu-lib", "cai-lich-sao-luu", "dien-tap-khoi-phuc", "tach-ban-xuat-d1",
  "len-dev", "len-chinh-thuc", "len-demo", "lam-moi-dev", "moi-truong-lib", "demo-lib", "tao-ban-mau-demo", "ban-mau-lib",
  "don-nhanh-github", "nhanh-github-lib", "chuan-bi-0216", "don-may", "don-may-lib", "thong-bao-may",
  "pin-playbook-manifest", "playbook-manifest-lib", "goi-ma-tro-ly-may", "goi-ma-tro-ly-may-lib", "sinh-bundle-bo-v2", "so-bo-v2-voi-ma",
  "dem-bai", "chrome-tu-dong-dong", "chup-iphone", "chup-muc-giao-dien",
];

/** Khớp `GIU` mà khớp một mẫu ở đây thì vẫn Ở LẠI. */
export const BO = [
  /(^|\/)CLAUDE\.md$/,
  /^scripts\/chia-se\//,
  /^src\/chia-se-ban-sao\.test\.ts$/,
  new RegExp(`^scripts/(${KICH_BAN_O_LAI.join("|")})\\.(mjs|sh)$`),
  /^scripts\/(don-du-lieu-thu|xoa-don-thu-lan-hai)\//,
  // Trang mô tả cách làm «sổ vàng» (ca tiền mẫu do chủ dự án hoặc Kế toán xác nhận): là cách làm, và có nhắc tên bộ khung. Các tệp ca mẫu thì đi.
  /^golden\/README\.md$/,
  // Bài kiểm của cách làm với AI, của lệnh nhập và phát hành, của sao lưu, và bài kiểm chỉ so tài liệu ở lại: xem BAI_KIEM_O_LAI.
];

/**
 * Bài kiểm ở lại, ghi TỪNG TÊN (không dùng mẫu rộng, để bài kiểm sản phẩm mới không vô tình ở lại). Lý do theo nhóm:
 * hàng rào của cách làm với AI; lệnh nhập, phát hành, môi trường, sao lưu; so với tài liệu ở lại (ADR, đặc tả, tiêu chí, sơ đồ, bằng chứng).
 * Danh sách đo ngày 12/12/2026: chạy từng bài trên bản đã lọc, bài nào đỏ vì thiếu tệp ở lại thì vào đây.
 */
export const BAI_KIEM_O_LAI = [
  // Hàng rào của cách làm với AI (nhập khẩu .claude/hooks, đọc CLAUDE.md, bộ luật ghim, gói mã cho trợ lý).
  "src/claude-cong-xanh.test.ts", "src/claude-guard-luat.test.ts", "src/claude-guard-tep.test.ts", "src/claude-guard-thoi-gian.test.ts", "src/claude-guard.test.ts",
  "src/claude-md-gioi-han.test.ts", "src/claude-trang-thai-phien.test.ts", "src/goi-ma-tro-ly-may.test.ts", "src/standards.test.ts", "src/bo-v2-khop-ma.test.ts",
  // Lệnh nhập, lệnh phát hành, lượt kiểm GitHub, môi trường, bản dùng thử, sao lưu, dọn máy, dọn dữ liệu một lần.
  "src/release-lib.test.ts", "src/release-lib-quay-ve.test.ts", "src/kiem-phan.test.ts", "src/kiem-truoc-nhap.test.ts", "src/nhanh-github.test.ts",
  "src/moi-truong-lib.test.ts", "src/ban-dung-thu.test.ts", "src/ban-dung-thu-cau-hinh.test.ts", "src/sao-luu.test.ts", "src/don-may.test.ts",
  "src/don-du-lieu-thu.test.ts", "src/xoa-don-thu-lan-hai.test.ts",
  // Đọc sổ lỗ hổng và danh sách hoãn (docs/quyen-hoan.json): hai hàng rào quyền và bài canh hạn chỉ chạy ở bản chính.
  "src/permission-enforcement.test.ts", "src/route-write-guard.test.ts", "src/phat-hien-han.test.ts",
  // So với tài liệu ở lại: ADR, đặc tả, tiêu chí giao diện, sơ đồ kiến trúc, bằng chứng.
  "src/cau-doc-doi-tac-thieu-vai-tro.test.ts", "src/chup-bu.test.ts", "src/giao-dien-tieu-chi-khop.test.ts", "src/giao-dien-vi-du-phu.test.ts",
  "src/so-do-kien-truc.test.ts", "src/modules/ve-dien-tu/d1-thamdo.test.ts", "src/migrations-ho-so-cong-ty-chu.test.ts",
  // Bài của sản phẩm nhưng có một ca dựa vào kịch bản ở lại (lệnh phát hành, kịch bản dọn dữ liệu).
  "src/shared/thong-bao-doi.test.ts", "src/doc-dong-tien-phi-don.test.ts",
];

/** Tệp «chốt»: nếu một tệp ở đây lọt vào bản sao thì luật lọc đã hỏng. Máy canh đòi mọi chốt còn tồn tại và đều ở lại. */
export const CHOT_PHAI_O_LAI = [
  "CLAUDE.md", "src/CLAUDE.md", "web/CLAUDE.md", "RANG_BUOC_NGOAI.md", "README.md",
  "playbook/CONSTITUTION.md", "playbook/GOVERNANCE.md", "playbook/FRAMEWORK.md",
  "docs/ARCHITECTURE.md", "docs/kernel-18.md", "docs/Ref/MWG-5-tru-cot.md", "docs/Ref/Oracle-crm-triet-ly-va-checklist.md", "docs/Ref/tieu-chi-doi-chieu.md",
  "docs/adr/README.md", "docs/SPEC-tourdao-sales.md", "docs/SYSTEM-DESIGN.md", "docs/CHANGE-GUIDE.md", "docs/SO-HANG-RAO.md", "docs/quyen-hoan.json",
  "docs/HANDOFF-N1.md", "docs/QUY-TRINH-PHAT-HANH.md", "docs/KHOI-PHUC-DU-LIEU.md", "docs/TIEU-CHI-GIAO-DIEN.md", "docs/so-do-kien-truc/README.md", "docs/BACKLOG.md",
  ".claude/settings.json", ".claude/hooks/guard-remote.mjs", ".claude/agents/nguoi-kiem-doc-lap.md", ".github/workflows/kiem.yml",
  "scripts/day-len.mjs", "scripts/trien-khai.mjs", "scripts/release-lib.mjs", "scripts/sao-luu.mjs",
  "scripts/chia-se/luat-loc.mjs", "scripts/chia-se/tao-ban-sao.mjs", "src/chia-se-ban-sao.test.ts",
  "wrangler.dev.jsonc", "wrangler.demo.jsonc", ".gitattributes",
];

/** Gốc cấm: không tệp nào dưới các gốc này được vào bản sao, trừ đúng ba tệp mô tả dữ liệu. Lớp chặn thứ hai, độc lập với `GIU`. */
export const GOC_CAM = /^(docs\/(?!(?:data-dictionary\.json|DATA-DICTIONARY\.md|BANG-THAM-CHIEU\.md)$)|playbook\/|\.claude\/|\.github\/|\.superpowers\/|tro-ly-may\/)/;

/**
 * Tên của bộ khung không được xuất hiện trong bất kỳ tệp nào của bản sao (chủ dự án 12/12 nêu đích danh «trục MWG», «18 kernel»).
 * Chỉ là TÊN: số hiệu kiểu «ADR-0123», «Hiến chương 5.4» trong ghi chú mã vẫn đi theo mã (trỏ tới văn bản không có trong bản sao).
 */
export const TEN_CAM = [/MWG/, /Thế Giới Di Động/i, /kernel[ -]?18/i, /18[ -]?kernel/i, /Master-Project-Framework/i, /Enterprise OS/i];

/**
 * Tệp văn bản mô tả (.md) là nơi «phần hồn» dễ nằm nhất, nên tệp .md nào đi cũng phải có tên ở đây (đã có người đọc qua).
 * Thêm một tệp .md mới vào vùng được chia sẻ mà chưa ghi tên ở đây thì máy canh đỏ.
 */
export const MD_DA_RA = ["docs/BANG-THAM-CHIEU.md", "docs/DATA-DICTIONARY.md", "scripts/giao-dien/README.md", "tests/audit/README.md", "tests/e2e/README.md"];

/** Tệp đọc được như văn bản (để quét tên cấm); ảnh và phông chữ thì không quét. */
export const laVanBan = (p) => /\.(ts|mts|cts|mjs|cjs|js|json|jsonc|sh|css|html|sql|md|yml|yaml|txt|svg|webmanifest|example|gitignore|keep)$/.test(p) || !/\.[A-Za-z0-9]+$/.test(p);

/** Lệnh trong package.json mà bản sao giữ; lệnh khác (nhập, phát hành, môi trường, dọn dẹp) bị gỡ khỏi bản sao. */
export const LENH_GIU = ["dev", "types", "typecheck", "db:migrate:local", "build:web", "test", "test:e2e", "dict", "tham-chieu", "do-khung", "huong-dan:xem-lai"];

/** Tệp phủ: bản sao nhận nội dung riêng thay cho (hoặc thêm vào) tệp của bản chính. Khoá = đường dẫn trong bản sao; giá trị = tệp nguồn trong thư mục này. */
export const TEP_PHU = { "README.md": "scripts/chia-se/phu/README.md", "scripts/chay-test.mjs": "scripts/chia-se/phu/chay-test.mjs" };

const khop = (ds, p) => ds.some((r) => r.test(p));
const BAI_O_LAI = () => new Set(BAI_KIEM_O_LAI);

/** Tệp này có vào bản sao không. */
export function duocChiaSe(p) {
  if (GOC_CAM.test(p)) return false;
  if (!khop(GIU, p)) return false;
  if (khop(BO, p)) return false;
  return !BAI_O_LAI().has(p);
}

/** Tên cấm xuất hiện trong văn bản: trả [{ dong, ten, trich }]. */
export function timTenCam(noiDung) {
  const kq = [];
  const dong = noiDung.split("\n");
  for (let i = 0; i < dong.length; i++) {
    for (const r of TEN_CAM) {
      const m = r.exec(dong[i]);
      if (m) kq.push({ dong: i + 1, ten: m[0], trich: dong[i].trim().slice(0, 160) });
    }
  }
  return kq;
}

const RE_NHAP_KHAU = /(?:import|export)\s+(?:[^"'`;]*?\s+from\s+)?["']([^"']+)["']|import\(\s*["']([^"']+)["']\s*\)/g;
const laMa = (p) => /\.(ts|mts|mjs|cjs|js)$/.test(p);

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

/** package.json của bản sao: giữ nguyên mọi thứ, chỉ bớt các lệnh không thuộc LENH_GIU. */
export function packageBanSao(vanBan) {
  const p = JSON.parse(vanBan);
  p.scripts = Object.fromEntries(Object.entries(p.scripts ?? {}).filter(([k]) => LENH_GIU.includes(k)));
  return `${JSON.stringify(p, null, 2)}\n`;
}
