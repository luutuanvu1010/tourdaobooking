// Đổi tên quyền cao nhất thành «Quản trị hệ thống» (đặc tả docs/superpowers/specs/2026-12-06-doi-ten-toan-quyen.md, mục 2 «Xong khi»), Chrome thật, 390 + 1280,
// D1 tạm + wrangler dev, không cần mạng ngoài. Chạy từ gốc: npm run build:web && CHROME_BIN=docs/evidence/2026-09-20-a2/kich-ban/chrome-wrap.sh node docs/evidence/2026-12-06-doi-ten-toan-quyen/kich-ban/doi-ten-smoke.mjs
//   1  Chủ (Quản trị + quyền cao nhất) mở màn sửa tài khoản của mình: chữ quyền ghi «Quản trị hệ thống», không còn chữ cũ; tên ở menu tài khoản cũng vậy.
//   2  Quản trị (không giữ quyền cao nhất) mở Quản lý tài khoản: nhãn quyền của tài khoản chủ là TRỌN chữ «Quản trị» (vai ẩn, ADR-0042), không thấy tên mới.
// Ảnh ghi vào OUT (mặc định docs/evidence/2026-12-06-doi-ten-toan-quyen/anh/, .gitignore chặn ảnh — chỉ nằm trên máy, ADR-0215 Đ3).
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { ACCOUNTS, ok, startEnv } from "../../2026-09-20-a2/kich-ban/a2-cdp.mjs";

const OUT = process.env.OUT ?? "docs/evidence/2026-12-06-doi-ten-toan-quyen/anh";
mkdirSync(OUT, { recursive: true });
const KHO = [["390", { width: 390, height: 844, mobile: true }], ["1280", { width: 1280, height: 900, mobile: false }]];
const CHU_CU = /Toàn [Qq]uyền|TOÀN QUYỀN/;

const env = await startEnv();
try {
  const chu = env.sql(`SELECT id FROM staff WHERE phone = '${ACCOUNTS.chu.phone}'`)[0].id;
  for (const [ten, vp] of KHO) {
    // 1. Chủ mở màn sửa tài khoản của chính mình (lối `?id=` của web/staff.ts mở thẳng màn sửa có sẵn).
    let p = await env.as(ACCOUNTS.chu, `/staff?id=${chu}`, vp);
    await p.waitFor(`document.body.innerText.includes('chưa gán vai trò, đang dùng quyền cũ')`, "màn sửa tài khoản của chủ", 12000);
    const thanChu = await p.ev("document.body.innerText");
    assert.ok(thanChu.includes("Quản trị hệ thống"), `${ten}: màn sửa của chủ không có chữ «Quản trị hệ thống»`);
    assert.doesNotMatch(thanChu, CHU_CU, `${ten}: màn sửa của chủ còn chữ cũ`);
    const oQuyen = await p.ev(`[...document.querySelectorAll('label')].map((l) => l.innerText.trim()).filter((t) => t.startsWith('Quản trị'))`);
    assert.ok(oQuyen.includes("Quản trị hệ thống"), `${ten}: ô quyền «Quản trị hệ thống» — thấy ${JSON.stringify(oQuyen)}`);
    assert.deepEqual(p.consoleErrors, [], `${ten}: lỗi JS ở màn của chủ`);
    await p.shot(join(OUT, `1-chu-sua-tai-khoan-${ten}.png`));
    ok(`${ten}: chủ mở màn sửa tài khoản của mình — ô quyền ${JSON.stringify(oQuyen)}, không còn chữ cũ`);
    p.close();

    // 2. Quản trị mở Quản lý tài khoản: dòng của chủ ghi trọn «Quản trị (chưa gán vai trò)».
    p = await env.as(ACCOUNTS.admin, "/staff", vp);
    await p.waitFor(`document.body.innerText.includes(${JSON.stringify(ACCOUNTS.chu.name)})`, "danh sách có dòng của chủ", 12000);
    const nhan = await p.ev(`(() => {
      const hang = [...document.querySelectorAll('tr')].find((tr) => tr.innerText.includes(${JSON.stringify(ACCOUNTS.chu.name)}) && tr.offsetParent !== null);
      if (hang) return [...hang.querySelectorAll('td')].map((td) => td.innerText.trim()).find((t) => t.endsWith('(chưa gán vai trò)')) ?? null;
      // Thẻ điện thoại (web/staff.ts): dòng phụ «<SĐT> · <nhãn quyền>»; thẻ còn dòng phụ khác (vd «Hai lớp: …») nên chọn đúng dòng bắt đầu bằng SĐT của chủ.
      const dau = ${JSON.stringify(ACCOUNTS.chu.phone + " · ")};
      const the = [...document.querySelectorAll('.o-phu')].find((s) => s.offsetParent !== null && s.innerText.trim().startsWith(dau));
      return the ? the.innerText.trim().slice(dau.length).trim() : null;
    })()`);
    assert.equal(nhan, "Quản trị (chưa gán vai trò)", `${ten}: nhãn quyền của chủ ở màn của Quản trị`);
    const thanQt = await p.ev("document.body.innerText");
    assert.ok(!thanQt.includes("Quản trị hệ thống"), `${ten}: Quản trị thấy tên quyền cao nhất`);
    assert.doesNotMatch(thanQt, CHU_CU, `${ten}: màn của Quản trị còn chữ cũ`);
    assert.deepEqual(p.consoleErrors, [], `${ten}: lỗi JS ở màn của Quản trị`);
    await p.shot(join(OUT, `2-quan-tri-thay-chu-${ten}.png`));
    ok(`${ten}: Quản trị thấy tài khoản chủ ghi trọn «${nhan}»`);
    p.close();
  }
  console.log("DOI-TEN SMOKE OK");
} finally {
  await env.stop();
}
