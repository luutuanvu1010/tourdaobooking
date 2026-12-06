// BẢN CHÉP 06/12/2026 của docs/evidence/2026-11-26-khung-goc-dot-d3/kich-ban/bang-dieu-khien-tro-ly-smoke.mjs (bản D3 là hồ sơ có ngày, giữ nguyên). Bản D3 đạt 12/12
// ngày 26/11; chạy lại 06/12 trên bản chính: 11 ✓ / 1 ✗ — bước l «có hỏi xác nhận 0 !== 1»: «Khôi phục mặc định» hỏi qua hộp hỏi chung `hoiXacNhan`, đợt G1 (01/12) đổi
// nút đồng ý sang `.nut[data-tong="nguy-hiem"]` nên bộ tự trả lời 13/11 không hỏi hàm trả lời của kịch bản, không bấm. Bản này CHỈ đổi dòng nạp bộ tự trả lời (bản chép
// cùng thư mục, nhận cả hai kiểu nút) và thư mục ảnh mặc định; mọi phép so giữ nguyên. Kết quả: README-kich-ban.md cùng thư mục.
// ---- phần dưới: chú thích của bản D3 ----
// BẢN CHÉP (đợt D3 khung gốc, 26/11/2026) của docs/evidence/2026-09-30-bang-dieu-khien-tro-ly/kich-ban/bang-dieu-khien-tro-ly-smoke.mjs — hồ sơ có ngày giữ nguyên.
// Đổi theo trang mới: Tình trạng, Ai được dùng, Lời dặn hiện chỉ đọc + nút «Sửa» mở bảng trượt (ô và nút lưu trong `.sheet`, lỗi ở dải lỗi của bảng); «Ai được
// dùng» là hàng huy hiệu vai trò (`#tl-ai-dung .dp-chips .huy-hieu`). Dòng đánh dấu [trước D3] là chữ đã đổi từ trước đợt D3. Bảng đổi: README-kich-ban.md cùng thư mục.
// Chạy từ GỐC repo: npm run build:web && CHROME_BIN=docs/evidence/2026-09-20-a2/kich-ban/chrome-wrap.sh node docs/evidence/2026-11-26-khung-goc-dot-d3/kich-ban/bang-dieu-khien-tro-ly-smoke.mjs
// ---- phần dưới: chú thích của bản gốc ----
// Kiểm trang "Trợ lý Hỗ trợ" của Toàn quyền (ADR-0069) bằng Chrome thật (môi trường A2: D1 tạm + wrangler dev + Chrome headless qua CDP). KHÔNG cần mạng ngoài:
// máy OpenAI GIẢ chạy ngay trong kịch bản, wrangler dev trỏ vào nó bằng --var OPENAI_BASE_URL + khoá giả đủ dài (≥ 16 ký tự ⇒ hiện 4 ký tự cuối).
// Chạy từ GỐC repo: npm run build:web && CHROME_BIN=docs/evidence/2026-09-20-a2/kich-ban/chrome-wrap.sh node docs/evidence/2026-09-30-bang-dieu-khien-tro-ly/kich-ban/bang-dieu-khien-tro-ly-smoke.mjs
// Làm ĐÚNG mục 6 "Cách kiểm" của đặc tả (docs/superpowers/specs/2026-09-30-bang-dieu-khien-tro-ly-dac-ta.md):
//   a  1040: Toàn quyền thấy mục "Trợ lý Hỗ trợ" ở nhóm QUẢN TRỊ; trang có đủ 6 phần (thêm Bộ não — ADR-0073); key "đã đặt (…QZ7K)" — không lộ thêm ký tự; Thử key ⇒ "Key dùng được"
//   b  tắt vai Đối tác trên trang ⇒ tài khoản Đối tác KHÔNG có nút Hỗ trợ; Bán hàng vẫn có
//   c  sửa câu chào + câu hỏi mẫu trên trang ⇒ khung Hỗ trợ của Bán hàng hiện câu mới + nút câu mẫu (chạm để gửi); KHÔNG còn dòng "Câu hỏi được lưu…"
//      (ADR-0084 Đ6). Lịch sử bản = 3: gieo 0054 + câu chào Mai (migration *_pty_person_gender) + bản vừa lưu.
//   d  câu chào có số điện thoại ⇒ câu lỗi lời thường trên trang, không lưu (ô "Lời dặn thêm" đã bỏ — ADR-0073 R3)
//   e  hỏi một câu có SĐT ⇒ phần Lịch sử hỏi đáp có dòng đã che, không có số gốc
//   f  thêm đoạn ngữ cảnh ⇒ đoạn hiện trong danh sách, "Đang dùng" được tick
//   g  390 + 320: trang không tràn ngang; ô gõ 16px
//   h  Bán hàng: không có mục ở thanh bên / trang Tôi; mở thẳng trang ⇒ câu từ chối tiếng Việt
//   j  Bộ não: chọn GPT-5 mini, mức Thấp, độ dài Vừa, lưu ⇒ "Đã lưu thành bản mới"; câu hỏi của Bán hàng gửi đúng mẫu; lịch sử bản có 1 bản
//   k  ô thử: vai Kế toán + câu hỏi ⇒ kết quả (câu trả lời, token, tiền); máy giả nhận cấu hình ĐANG SOẠN (chưa lưu), nhóm vai Kế toán; dưới kết quả có 'Đoạn đã dùng' (nhãn khớp nghĩa / khớp từ khoá — ADR-0082 H1)
//   l  cảnh báo cố định có mặt; "Khôi phục mặc định" chỉ đưa bản mặc định vào ô (hỏi xác nhận khi ô có chỗ sửa) ⇒ "Lưu bộ não" ⇒ "Đang dùng lời nhắc mặc định."
//   i  console sạch ở mọi trang đã mở
// [trước D3] nút mở khung Trợ lý nay là #tl-nut ở thanh trên (bản gốc: #tl-fab).
// Các trang dùng CHUNG kho cookie: mỗi bước mở trang của tài khoản cần dùng ngay trước khi thao tác.
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { createServer } from "node:http";
import { join } from "node:path";
import { ACCOUNTS, ok, sleep, startEnv } from "../../2026-09-20-a2/kich-ban/a2-cdp.mjs";
import { HOP_HOI_TU_DONG } from "./hop-hoi-tu-dong.mjs"; // [06/12] bản chép bộ tự trả lời: nhận cả nút hộp hỏi đợt G1 `.nut[data-tong="nguy-hiem"]` lẫn `.btn-danger` cũ (bản 13/11 chỉ tìm `.btn-danger`, kẹt «hết giờ chờ» từ G1 01/12). Bản cũ: bước 1 khung chung 13/11: trả lời hộp hỏi trong trang (thay confirm() của trình duyệt)

const OUT = process.env.OUT ?? "/tmp/ra-kich-ban-0612-tl"; // [06/12] thư mục ảnh mặc định ngoài kho
mkdirSync(join(OUT, "anh"), { recursive: true });
const M = { width: 390, height: 844, mobile: true };
const NARROW = { width: 320, height: 568, mobile: true };
const DESK = { width: 1040, height: 800, mobile: false };
const KHOA = "sk-Xq9Zr7Lw2Vn4Tb8Pk3Jm6QZ7K"; // ngẫu nhiên — tránh chuỗi con trùng chữ thật của trang (bản đầu "…-dieu-…" khớp nhầm "chinh-sach-dieu-phoi")
ACCOUNTS.owner = { name: "Chủ Hệ Thống", phone: "0900000299", pin: "135246", permissions: ["SUPER_ADMIN"] }; // startEnv gieo mọi ACCOUNTS vào D1 tạm
ACCOUNTS.partner = { name: "Đối Tác Thử", phone: "0900000298", pin: "135247", permissions: ["PARTNER"], vai: "TRAVEL_AGENCY" }; // [trước D3] ADR-0185: tài khoản Đối tác phải kèm vai đối tác

const nhan = [];
const nhung = [];
const may = createServer((req, res) => {
  let raw = "";
  req.on("data", (d) => (raw += d));
  req.on("end", () => {
    const body = JSON.parse(raw || "{}");
    // ADR-0082: cửa dấu vân nghĩa — véc-tơ một-nóng (chữ có "pin" ⇒ chiều 0, còn lại ⇒ chiều 1); `nhan` chỉ ghi /v1/responses như trước.
    if (req.url === "/v1/embeddings") {
      nhung.push(body);
      const dau = Array.isArray(body.input) ? body.input : [];
      const data = dau.map((s, index) => { const e = new Array(body.dimensions).fill(0); e[/pin/i.test(String(s)) ? 0 : 1] = 1; return { object: "embedding", index, embedding: e }; });
      res.writeHead(200, { "content-type": "application/json" });
      return res.end(JSON.stringify({ object: "list", data, model: body.model, usage: { prompt_tokens: 10 * dau.length, total_tokens: 10 * dau.length } }));
    }
    nhan.push(body);
    // Tên đoạn ĐẦU TIÊN của khối "TÀI LIỆU:" CUỐI (máy chủ luôn nối khối này sau lời nhắc — ADR-0073 B4); lời nhắc có "[tên mục]" ở luật Nguồn không tính.
    const ins = String(body.instructions ?? "");
    const ten = /\[([^\]]+)\]/.exec(ins.slice(ins.lastIndexOf("TÀI LIỆU:")))?.[1] ?? "";
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify({
      status: "completed",
      output: [{ type: "message", content: [{ type: "output_text", text: `1. Vào trang Tôi.\n2. Bấm Đổi PIN.${ten ? `\nNguồn: [${ten}]` : ""}` }] }],
      usage: { input_tokens: 1000, output_tokens: 100 },
    }));
  });
});
await new Promise((r) => may.listen(0, "127.0.0.1", r));
const PORT = may.address().port;

const failures = [];
async function step(id, name, fn) {
  try {
    await fn();
    ok(`${id}) ${name}`);
  } catch (e) {
    failures.push(id);
    console.log(`✗ ${id}) ${name}\n    ${String(e?.message ?? e).split("\n").slice(0, 12).join("\n    ")}`);
  }
}
const q = (sel) => `document.querySelector(${JSON.stringify(sel)})`;
const khungMo = `!!${q("#tl-khung.tl-khung")}`;
const tatCa = [];
const trangDung = `!${q("#tl-trang")}.hidden && !!${q("#tl-lich-su .tl-ls-ds")}`;
const env = await startEnv({ vars: { OPENAI_API_KEY: KHOA, OPENAI_BASE_URL: `http://127.0.0.1:${PORT}` } });
const moTrang = async (vp = DESK) => {
  const p = await env.as(ACCOUNTS.owner, "/tro-ly-cai-dat", vp);
  tatCa.push(p);
  await p.waitFor(trangDung, "trang Trợ lý Hỗ trợ dựng xong", 15000);
  return p;
};
/** Đặt giá trị một ô rồi phát sự kiện như người gõ. */
const go = (sel, v) => `(() => { const el = ${q(sel)}; el.value = ${JSON.stringify(v)}; el.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`;
/** Đợt D3: bấm «Sửa» của một khối rồi chờ bảng trượt có ô `oSel`. */
const moSua = async (p, khoi, oSel) => {
  await p.ev(`[...document.querySelectorAll('#${khoi} .khoi-viec button, #${khoi} .khoi-dau button')].find((b) => b.textContent === 'Sửa').click(), true`);
  await p.waitFor(`!!document.querySelector('.sheet ${oSel}')`, `bảng trượt Sửa của ${khoi}`, 5000);
};
const guiBang = `document.querySelector('.sheet form').requestSubmit(), true`;

try {
  await step("a", "1040: mục ở nhóm QUẢN TRỊ; đủ 6 phần; key chỉ hiện 4 ký tự cuối; Thử key ⇒ dùng được", async () => {
    const p = await moTrang();
    const nhom = await p.ev(`[...document.querySelectorAll('#sidebar a')].map((a) => a.textContent.trim())`);
    assert.ok(nhom.some((t) => t.includes("Trợ lý Hỗ trợ")), nhom.join(" | "));
    const h2 = await p.ev(`[...document.querySelectorAll('#tl-trang h2')].map((x) => x.textContent)`);
    assert.deepEqual(h2, ["Tình trạng", "Ai được dùng", "Bộ não", "Lời dặn", "Ngữ cảnh bổ sung", "Lịch sử hỏi đáp"]);
    const chu = await p.ev(`${q("#tl-tinh-trang")}.innerText`);
    assert.match(chu, /Khoá: đã đặt \(kết thúc bằng …QZ7K\)/); // [trước D3] chữ đã đổi từ trước đợt D3 — cập nhật để bước chạy tới phần bộ chọn D3; README-kich-ban.md
    const html = await p.ev("document.documentElement.outerHTML");
    for (let i = 0; i + 5 <= KHOA.length; i++) assert.ok(!html.includes(KHOA.slice(i, i + 5)), `trang lộ "${KHOA.slice(i, i + 5)}"`);
    const n = nhan.length;
    await p.ev(`[...${q("#tl-tinh-trang")}.querySelectorAll('button')].find((b) => b.textContent === 'Thử khoá').click(), true`); // [trước D3] chữ đã đổi từ trước đợt D3 — cập nhật để bước chạy tới phần bộ chọn D3; README-kich-ban.md
    await p.waitFor(`[...document.querySelectorAll('#tl-tinh-trang .tl-cd-bao')].some((x) => !x.hidden && /Khoá dùng được/.test(x.textContent))`, "báo Khoá dùng được", 10000); // [trước D3] chữ / bộ chọn đã đổi từ trước đợt D3
    assert.equal(nhan.length, n + 1);
    assert.equal(nhan.at(-1).input, "Thử kết nối.");
    await p.shot(join(OUT, "anh/a-trang-1040.png"));
  });

  await step("b", "tắt vai Đối tác trên trang ⇒ tài khoản Đối tác không có nút Hỗ trợ; Bán hàng vẫn có", async () => {
    const p = await moTrang();
    await moSua(p, "tl-ai-dung", "#tl-vai-PARTNER");
    await p.ev(`(() => { ${q("#tl-vai-PARTNER")}.checked = false; return true; })()`);
    await p.ev(guiBang);
    await p.waitFor(`!document.querySelector('.sheet') && !!${q("#tl-ai-dung .tl-cd-bao")} && /Đã lưu/.test(${q("#tl-ai-dung .tl-cd-bao")}.textContent)`, "đã lưu công tắc", 10000);
    const vai = await p.ev(`[...document.querySelectorAll('#tl-ai-dung .dp-chips .huy-hieu')].map((x) => x.textContent)`);
    assert.ok(vai.includes("Bán hàng") && !vai.includes("Đối tác"), vai.join(" | "));
    const d = await env.as(ACCOUNTS.partner, "/orders", M);
    tatCa.push(d);
    await d.waitFor(`document.readyState === 'complete' && !!${q("#topbar")}`, "trang Đối tác dựng xong", 10000);
    await sleep(1500);
    assert.equal(await d.ev(`!!${q("#tl-nut")}`), false, "Đối tác không được có nút Hỗ trợ");
    await d.shot(join(OUT, "anh/b-doi-tac-khong-nut-390.png"));
    const s = await env.as(ACCOUNTS.salesA, "/orders", M);
    tatCa.push(s);
    await s.waitFor(`!!${q("#tl-nut")}`, "Bán hàng vẫn có nút", 10000);
  });

  await step("c", "sửa câu chào + câu hỏi mẫu ⇒ khung của Bán hàng hiện câu mới, nút câu mẫu gửi được, KHÔNG còn dòng 'Câu hỏi được lưu…' (ADR-0084 Đ6)", async () => {
    const p = await moTrang();
    await moSua(p, "tl-loi-dan", "#tl-cau-chao");
    await p.ev(go("#tl-cau-chao", "Chào bạn, mình là trợ lý của Tour Đảo. Hỏi gì cứ hỏi nhé."));
    await p.ev(go("#tl-cau-mau", "Đổi mã PIN thế nào?\nLập đơn mới ra sao?"));
    await p.ev(guiBang);
    await p.waitFor(`!document.querySelector('.sheet') && !!${q("#tl-loi-dan .tl-cd-bao")} && /Đã lưu/.test(${q("#tl-loi-dan .tl-cd-bao")}.textContent)`, "đã lưu lời dặn", 10000);
    assert.match(await p.ev(`${q("#tl-loi-dan summary")}.textContent`), /Lịch sử bản \(3\)/);
    const s = await env.as(ACCOUNTS.salesA, "/orders", M);
    tatCa.push(s);
    await s.waitFor(`!!${q("#tl-nut")}`, "có nút", 10000);
    await s.ev(`${q("#tl-nut")}.click(), true`);
    await s.waitFor(khungMo, "mở khung");
    assert.equal(await s.ev(`${q(".tl-khung .tl-tin-tro-ly .tl-chu")}.textContent`), "Chào bạn, mình là trợ lý của Tour Đảo. Hỏi gì cứ hỏi nhé.");
    assert.deepEqual(await s.ev(`[...document.querySelectorAll('.tl-mau-nut')].map((b) => b.textContent)`), ["Đổi mã PIN thế nào?", "Lập đơn mới ra sao?"]);
    assert.equal(await s.ev(`${q(".tl-khung")}.textContent.includes("Câu hỏi được lưu")`), false, "ADR-0084 Đ6: khung không còn dòng nhắc");
    await s.shot(join(OUT, "anh/c-khung-cau-chao-390.png"));
    const n = nhan.length;
    await s.ev(`${q(".tl-mau-nut")}.click(), true`);
    await s.waitFor(`!${q(".tl-dang-tra")} && document.querySelectorAll('.tl-tin-tro-ly').length >= 2`, "câu mẫu gửi được, có trả lời", 15000);
    assert.equal(nhan.length, n + 1);
    assert.equal(nhan.at(-1).input, "Đổi mã PIN thế nào?");
    assert.equal(await s.ev(`!!${q(".tl-mau-nut")}`), false, "câu mẫu ẩn sau khi đã hỏi");
  });

  await step("d", "câu chào có số điện thoại ⇒ câu lỗi lời thường, không thêm bản", async () => {
    const p = await moTrang();
    await moSua(p, "tl-loi-dan", "#tl-cau-chao");
    await p.ev(go("#tl-cau-chao", "Khách cần gấp thì gọi 0905 123 456."));
    await p.ev(guiBang);
    // Đợt D3: lỗi hiện trong dải lỗi của bảng trượt (bảng vẫn mở).
    await p.waitFor(`!!${q(".sheet .alert[role=alert]")} && !${q(".sheet .alert[role=alert]")}.hidden`, "có câu lỗi", 10000);
    assert.match(await p.ev(`${q(".sheet .alert[role=alert]")}.textContent`), /^Câu chào không được chứa chuỗi số dài/);
    assert.match(await p.ev(`${q("#tl-loi-dan summary")}.textContent`), /Lịch sử bản \(3\)/, "không thêm bản");
    await p.shot(join(OUT, "anh/d-loi-sdt-1040.png"));
  });

  await step("e", "hỏi câu có SĐT ⇒ Lịch sử hỏi đáp có dòng đã che, không có số gốc", async () => {
    const s = await env.as(ACCOUNTS.salesA, "/orders", M);
    tatCa.push(s);
    await s.waitFor(`!!${q("#tl-nut")}`, "có nút", 10000);
    await s.ev(`${q("#tl-nut")}.click(), true`);
    await s.waitFor(khungMo, "mở khung");
    await s.ev(`(() => { ${q(".tl-o")}.value = 'Khách 0905 777 888 hỏi đổi mã PIN thế nào CHROME-LS'; ${q(".tl-gui")}.click(); return true; })()`);
    await s.waitFor(`!${q(".tl-dang-tra")} && document.querySelectorAll('.tl-tin-tro-ly').length >= 2`, "có trả lời", 15000);
    const p = await moTrang();
    await p.ev(go("#tl-ls-q", "CHROME-LS"));
    await p.ev(`${q("#tl-lich-su form")}.requestSubmit(), true`);
    await p.waitFor(`/CHROME-LS/.test(${q("#tl-lich-su .tl-ls-ds")}.innerText) && document.querySelectorAll('#tl-lich-su .tl-ls-ds > li').length === 1`, "lọc ra đúng một dòng", 10000);
    const dong = await p.ev(`${q("#tl-lich-su .tl-ls-ds")}.innerText`);
    assert.match(dong, /\[đã che\]/);
    assert.ok(!/777|0905/.test(dong), dong);
    assert.match(dong, /Sales Một/);
    assert.match(dong, /Bán hàng/);
    await p.ev(`${q("#tl-lich-su")}.scrollIntoView(), true`);
    await p.shot(join(OUT, "anh/e-lich-su-1040.png"));
  });

  await step("f", "thêm đoạn ngữ cảnh ⇒ đoạn hiện, đang dùng", async () => {
    const p = await moTrang();
    await p.ev(go("#tl-nc-tieu-de", "Giờ làm việc văn phòng"));
    await p.ev(go("#tl-nc-noi-dung", "Văn phòng làm việc từ 7 giờ 30 tới 17 giờ, nghỉ trưa một tiếng."));
    await p.ev(`${q("#tl-ngu-canh form")}.requestSubmit(), true`);
    await p.waitFor(`!!${q("#tl-ngu-canh .tl-cd-tieu-de")}`, "đoạn hiện trong danh sách", 10000);
    assert.equal(await p.ev(`${q("#tl-ngu-canh .tl-cd-tieu-de")}.textContent`), "Giờ làm việc văn phòng");
    assert.equal(await p.ev(`${q("#tl-ngu-canh .tl-cd-ban-dong input[type=checkbox]")}.checked`), true);
    await p.ev(`${q("#tl-ngu-canh")}.scrollIntoView(), true`);
    await p.shot(join(OUT, "anh/f-ngu-canh-1040.png"));
  });

  await step("g", "390 + 320: trang không tràn ngang; ô gõ 16px", async () => {
    for (const vp of [M, NARROW]) {
      const p = await moTrang(vp);
      await sleep(400);
      assert.equal(await p.ev("document.documentElement.scrollWidth - innerWidth"), 0, `${vp.width}: trang tràn ngang`);
      const co = await p.ev(`[...document.querySelectorAll('#tl-trang input:not([type=checkbox]), #tl-trang textarea, #tl-trang select')].map((x) => getComputedStyle(x).fontSize)`);
      assert.ok(co.length >= 8 && co.every((c) => c === "16px"), co.join(","));
      await p.shot(join(OUT, `anh/g-trang-${vp.width}.png`));
      // Chữ lựa chọn mẫu dài ("tên — khoảng X USD một câu"): ô chọn và mục Bộ não nằm gọn trong khung nhìn, trang không tràn ngang.
      const chuMau = await p.ev(`[...${q("#tl-mau")}.options].map((o) => o.textContent)`);
      assert.ok(chuMau.length >= 2 && chuMau.every((t) => / — khoảng .+ một câu$/.test(t)), chuMau.join(" | "));
      const hop = await p.ev(`(() => { const r = ${q("#tl-mau")}.getBoundingClientRect(); return { left: r.left, right: r.right }; })()`);
      assert.ok(hop.left >= 0 && hop.right <= vp.width, `${vp.width}: ô chọn mẫu tràn ${JSON.stringify(hop)}`);
      assert.equal(await p.ev(`${q("#tl-bo-nao")}.scrollWidth <= ${q("#tl-bo-nao")}.clientWidth`), true, `${vp.width}: mục Bộ não tràn ngang`);
      await p.ev(`${q("#tl-bo-nao")}.scrollIntoView(), true`);
      await sleep(200);
      assert.equal(await p.ev("document.documentElement.scrollWidth - innerWidth"), 0, `${vp.width}: trang tràn ngang ở mục Bộ não`);
      await p.shot(join(OUT, `anh/g-bo-nao-${vp.width}.png`));
    }
  });

  await step("h", "Bán hàng: không mục ở thanh bên / trang Tôi; mở thẳng ⇒ câu từ chối tiếng Việt", async () => {
    const d = await env.as(ACCOUNTS.salesA, "/account", DESK);
    tatCa.push(d);
    await d.waitFor(`!!${q("#links")} && ${q("#links")}.children.length > 0`, "trang Tôi dựng xong", 10000);
    assert.equal(await d.ev(`[...document.querySelectorAll('a')].some((a) => a.getAttribute('href') === '/tro-ly-cai-dat')`), false);
    const p = await env.as(ACCOUNTS.salesA, "/tro-ly-cai-dat", DESK);
    tatCa.push(p);
    await p.waitFor(`!${q("#error")}.hidden`, "có câu từ chối", 10000);
    assert.match(await p.ev(`${q("#error")}.textContent`), /Chỉ người phụ trách hệ thống/);
    assert.equal(await p.ev(`${q("#tl-trang")}.hidden`), true);
    const o = await env.as(ACCOUNTS.owner, "/account", M);
    tatCa.push(o);
    await o.waitFor(`[...document.querySelectorAll('#links a')].some((a) => a.getAttribute('href') === '/tro-ly-cai-dat')`, "Toàn quyền có dòng ở trang Tôi", 10000);
    assert.equal(await o.ev(`!!document.getElementById('tro-ly-cai-dat')`), false, "khối cài đặt cũ ở trang Tôi đã bỏ");
  });

  await step("j", "Bộ não: chọn GPT-5 mini, mức Thấp, độ dài Vừa, lưu ⇒ 'Đã lưu thành bản mới'; câu hỏi của Bán hàng gửi đúng mẫu; lịch sử bản có 1 bản", async () => {
    const p = await moTrang();
    assert.match(await p.ev(`${q("#tl-gia")}.textContent`), /GPT-5 nano.*1 triệu token.*Một câu khoảng/);
    await p.ev(`(() => { const s = ${q("#tl-mau")}; s.value = 'gpt-5-mini'; s.dispatchEvent(new Event('change', { bubbles: true })); return true; })()`);
    assert.match(await p.ev(`${q("#tl-gia")}.textContent`), /GPT-5 mini/);
    await p.ev(`(() => { ${q("#tl-muc")}.value = 'low'; ${q("#tl-do-dai")}.value = 'medium'; return true; })()`);
    await p.ev(`${q("#tl-bo-nao form")}.requestSubmit(), true`);
    await p.waitFor(`!!${q("#tl-bo-nao .tl-cd-bao")} && /Đã lưu thành bản mới/.test(${q("#tl-bo-nao .tl-cd-bao")}.textContent)`, "đã lưu bộ não", 10000);
    assert.equal(await p.ev(`${q("#tl-mau")}.value`), "gpt-5-mini");
    assert.equal(await p.ev(`${q("#tl-muc")}.value`), "low");
    assert.equal(await p.ev(`${q("#tl-do-dai")}.value`), "medium");
    await p.ev(`(() => { const d = [...document.querySelectorAll('#tl-bo-nao details')].find((x) => /Lịch sử bản/.test(x.querySelector('summary').textContent)); d.open = true; return true; })()`);
    await p.waitFor(`[...document.querySelectorAll('#tl-bo-nao .tl-cd-ban-dong')].length === 1`, "lịch sử 1 bản", 10000);
    await p.shot(join(OUT, "anh/j-bo-nao-1040.png"));
    const s = await env.as(ACCOUNTS.salesA, "/orders", M);
    tatCa.push(s);
    await s.waitFor(`!!${q("#tl-nut")}`, "có nút", 10000);
    await s.ev(`${q("#tl-nut")}.click(), true`);
    await s.waitFor(khungMo, "mở khung");
    const n = nhan.length;
    await s.ev(`(() => { ${q(".tl-o")}.value = 'đổi mã PIN thế nào'; ${q(".tl-form")}.requestSubmit(); return true; })()`);
    await s.waitFor(`!${q(".tl-dang-tra")} && document.querySelectorAll('.tl-tin-tro-ly').length >= 2`, "có trả lời", 15000);
    assert.equal(nhan.length, n + 1);
    assert.equal(nhan.at(-1).model, "gpt-5-mini");
  });

  await step("k", "ô thử: vai Kế toán + câu hỏi ⇒ kết quả hiện (câu trả lời, token, tiền); máy giả nhận cấu hình ĐANG SOẠN (chưa lưu), nhóm vai Kế toán", async () => {
    const p = await moTrang();
    await p.ev(`(() => { const s = ${q("#tl-mau")}; s.value = 'gpt-5'; s.dispatchEvent(new Event('change', { bubbles: true })); return true; })()`);
    await p.ev(go("#tl-loi-nhac", "Lời nhắc đang soạn trên Chrome."));
    await p.ev(`(() => { ${q("#tl-thu-vai")}.value = 'ACCOUNTING'; return true; })()`);
    await p.ev(go("#tl-thu-cau", "đổi mã PIN thế nào"));
    const n = nhan.length;
    await p.ev(`[...${q("#tl-bo-nao")}.querySelectorAll('button')].find((b) => b.textContent === 'Thử với cấu hình đang soạn').click(), true`);
    await p.waitFor(`/token vào/.test(${q("#tl-thu-kq")}.textContent)`, "có kết quả thử", 15000);
    assert.equal(nhan.length, n + 1);
    assert.equal(nhan.at(-1).model, "gpt-5");
    assert.ok(String(nhan.at(-1).instructions).startsWith("Lời nhắc đang soạn trên Chrome."));
    assert.match(String(nhan.at(-1).instructions), /nhóm vai trò: Kế toán\./); // [trước D3] chữ / bộ chọn đã đổi từ trước đợt D3
    assert.match(await p.ev(`${q("#tl-tinh-trang")}.innerText`), /[1-9]\d* lượt thử/, "Thử key ở bước a cũng là lượt thử");
    assert.equal(await p.ev(`${q("#tl-mau")}.value`), "gpt-5", "thử không lưu, ô vẫn giữ cấu hình đang soạn");
    // ADR-0082 H1: danh sách "Đoạn đã dùng" dưới kết quả thử, nhãn tiếng Việt; có đoạn khớp nghĩa (máy giả: câu có "PIN")
    const kqThu = await p.ev(`${q("#tl-thu-kq")}.innerText`);
    assert.match(kqThu, /Đoạn đã dùng:/);
    assert.match(kqThu, /khớp nghĩa/);
    assert.ok(!/theoNghia|theoTuKhoa|embedding/i.test(kqThu), "không lộ mã thô / chữ Anh");
    assert.ok((await p.ev(`${q("#tl-thu-doan")}.querySelectorAll('li').length`)) >= 1);
    assert.match(kqThu, /tìm theo nghĩa \(tính vào trần tháng\)/);
    await p.ev(`${q("#tl-thu-kq")}.scrollIntoView(), true`);
    await p.shot(join(OUT, "anh/k-o-thu-1040.png"));
  });

  await step("l", "cảnh báo cố định có mặt; lưu lời nhắc đã sửa ⇒ 'đã sửa'; 'Khôi phục mặc định' (hỏi xác nhận khi ô có chỗ sửa) chỉ đưa bản mặc định vào ô ⇒ 'Lưu bộ não' ⇒ 'Đang dùng lời nhắc mặc định.'", async () => {
    const p = await moTrang();
    assert.match(await p.ev(`${q("#tl-bo-nao .alert")}.textContent`), /^Xoá các luật an toàn trong lời nhắc/);
    // Bước j lưu đúng bản mặc định ⇒ trước hết lưu một bản đã sửa để bước khôi phục có ý nghĩa.
    await p.ev(go("#tl-loi-nhac", "Bạn là trợ lý thử của Chrome — bản đã sửa."));
    await p.ev(`${q("#tl-bo-nao form")}.requestSubmit(), true`);
    await p.waitFor(`/Đang dùng lời nhắc đã sửa/.test(${q("#tl-mac-dinh")}.textContent)`, "đã lưu bản sửa", 10000);
    // Ô có chỗ sửa chưa lưu ⇒ nút hỏi xác nhận (confirm); kịch bản thay confirm để đếm và đồng ý.
    await p.ev(go("#tl-loi-nhac", "Chỗ sửa chưa lưu."));
    await p.ev(HOP_HOI_TU_DONG); // bước 1 khung chung 13/11: hộp hỏi trong trang thay confirm()
    await p.ev(`(() => { window.__hoi = []; window.confirm = (m) => { window.__hoi.push(m); return true; }; return true; })()`);
    await p.ev(`[...${q("#tl-bo-nao")}.querySelectorAll('button')].find((b) => b.textContent === 'Điền lời nhắc mặc định').click(), true`); // [trước D3] chữ đã đổi từ trước đợt D3 — cập nhật để bước chạy tới phần bộ chọn D3; README-kich-ban.md
    assert.equal(await p.ev(`window.__hoi.length`), 1, "có hỏi xác nhận");
    assert.match(await p.ev(`${q("#tl-loi-nhac")}.value`), /^Bạn là Mai, trợ lý "Hỗ trợ"/);
    assert.match(await p.ev(`${q("#tl-mac-dinh")}.textContent`), /Đang dùng lời nhắc đã sửa/, "Khôi phục chưa lưu");
    await p.ev(`[...${q("#tl-bo-nao")}.querySelectorAll('button')].find((b) => b.textContent === 'Lưu bộ não').click(), true`);
    await p.waitFor(`/Đang dùng lời nhắc mặc định\\./.test(${q("#tl-bo-nao")}.textContent)`, "đã khôi phục", 10000);
    assert.match(await p.ev(`${q("#tl-loi-nhac")}.value`), /^Bạn là Mai, trợ lý "Hỗ trợ"/);
    assert.match(await p.ev(`${q("#tl-bo-nao .tl-cd-bao")}.textContent`), /Đã lưu thành bản mới/);
    await p.shot(join(OUT, "anh/l-khoi-phuc-1040.png"));
  });

  await step("i", "console sạch ở mọi trang đã mở", async () => {
    const loi = tatCa.flatMap((p) => p.consoleErrors).filter((e) => !/Failed to load resource: the server responded with a status of 40[03]/.test(e));
    assert.deepEqual(loi, []);
  });
} finally {
  for (const p of tatCa) p.close();
  may.close();
  await env.stop();
}
if (failures.length) {
  console.log(`\n${failures.length} bước lỗi: ${failures.join(", ")}`);
  process.exit(1);
}
console.log("\nTất cả bước đạt.");
