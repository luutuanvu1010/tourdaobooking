// THAY BẰNG (9/12/2026): thay bằng docs/evidence/2026-12-09-mot-loai-khach/kich-ban/mot-loai-khach-smoke.mjs (ADR-0250 lát B, 9/12/2026): công tắc «Đơn của», khung «Qua đối tác», nút «Điền thông tin đối tác» đã bỏ; ô «Đối tác *» vẫn tìm theo tên hoặc số.
// Kịch bản Chrome — Việc 3 (kế hoạch 16 việc, 21/11/2026): ô «Tìm đối tác» ở màn Tạo đơn nhận cả số điện thoại; «Điền thông tin đối tác» gặp hồ sơ chưa có số thì báo rõ
// kèm lối mở hồ sơ ở Danh bạ (tab mới). Hai khổ 390 và 1280. D1 local tạm (startEnv), tên và SĐT là GIẢ, không đụng dữ liệu thật; không cần mạng ngoài.
// Chạy từ GỐC repo, sau `npm run build:web`:
//   AXE_JS=$PWD/node_modules/axe-core/axe.min.js CHROME_BIN=$PWD/docs/evidence/2026-09-20-a2/kich-ban/chrome-wrap.sh OUT=docs/evidence/2026-11-21-tim-doi-tac-theo-so \
//     node docs/evidence/2026-11-21-tim-doi-tac-theo-so/kich-ban/tim-doi-tac-theo-so-smoke.mjs
// Bước (mỗi khổ): 1 nhãn + chữ gợi ý nói cả số điện thoại; 2 gõ số (dạng +84, có dấu cách) ⇒ ra đúng một cộng tác viên ⇒ chọn ⇒ «Điền thông tin đối tác» ⇒ ô SĐT khách đúng số;
//   3 số gõ chưa đủ ⇒ nhắc gõ đủ 10 số; 4 đối tác tạo từ Quản lý tài khoản (chưa có số liên hệ, Bán hàng không sửa được) ⇒ câu «nhờ Quản trị hoặc Toàn quyền» + «Mở hồ sơ ở Danh bạ»,
//   ô SĐT không bị điền số đăng nhập; 5 hồ sơ không gắn tài khoản chưa có số ⇒ «Thêm số ở Danh bạ»; 6 gõ tên vẫn tìm như cũ. Bước 7 (390): tài khoản chỉ Thực tập giữ chữ cũ,
//   gõ số không ra ai. Bước 8 (390): đi theo lối câu báo — Danh bạ mở đúng hồ sơ; hồ sơ gắn tài khoản không có «Thêm liên hệ»; hồ sơ sửa được thêm số
//   chính rồi về Tạo đơn tìm theo số đó + điền ra đúng số. Bước 9 (390): bảng «Đổi khách» của đơn đã xác nhận có cùng nhãn và tìm theo số. Cuối cùng in «TIM DOI TAC THEO SO OK» hoặc danh sách bước đỏ (thoát 1). Ảnh (chỉ trên máy, .gitignore chặn) ở <OUT>/anh/.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ACCOUNTS, MOB, OUT, assert, axe, axeNote, boDem, dungMoiTruong, noOverflowX, sleep, vnDate } from "../../2026-09-29-adr-0049/kich-ban/dp-lib.mjs";
import { setInput } from "../../2026-09-20-a2/kich-ban/a2-cdp.mjs";
import { HOP_HOI_TU_DONG } from "../../2026-11-13-buoc-1-khung-chung/kich-ban/hop-hoi-tu-dong.mjs"; // trả lời hộp hỏi trong trang khi bấm «Xác nhận đơn»

const DESK = { width: 1280, height: 860, mobile: false };
const THUC_TAP = { name: "Thực Tập Tìm Số", phone: "0900000751", pin: "246751", permissions: ["INTERN"] };
const DAI_LY = { name: "Đại Lý Chưa Số", phone: "0900000731" }; // tài khoản Đối tác tạo từ Quản lý tài khoản: số đăng nhập KHÔNG thành số liên hệ (ADR-0001 mục 5)
const CTV_SO = { name: "Cộng Tác Viên Có Số", phone: "0900000741" }; // hồ sơ không gắn tài khoản, có số liên hệ, vai Cộng tác viên (được hưởng)
const CTV_KHONG = { name: "Cộng Tác Viên Chưa Số" }; // hồ sơ không gắn tài khoản, chưa có số liên hệ — Bán hàng sửa được

const { env, call } = await dungMoiTruong([THUC_TAP]);
const b = boDem("TIM DOI TAC THEO SO");
mkdirSync(join(OUT, "anh"), { recursive: true });
const phai = (r, ma, viec) => { assert.equal(r.status, ma, `${viec}: ${r.status} ${r.text}`); return r.json; };

// ---- dựng dữ liệu bằng API TRƯỚC khi mở trang nào (mỗi lúc một phiên cho mỗi tài khoản) ----
const dl = phai(await call(ACCOUNTS.chu, "POST", "/api/staff", { taoHoSoMoi: true, fullName: DAI_LY.name, phone: DAI_LY.phone, roles: ["TRAVEL_AGENCY"] }), 201, "Toàn quyền tạo tài khoản đại lý");
DAI_LY.partyId = dl.staff.partyId;
for (const ctv of [CTV_SO, CTV_KHONG]) {
  const tao = phai(await call(ACCOUNTS.admin, "POST", "/api/parties", { kind: "PERSON", fullName: ctv.name, ...(ctv.phone ? { contacts: [{ kind: "PHONE", value: ctv.phone }] } : {}) }), 201, `tạo hồ sơ ${ctv.name}`);
  ctv.partyId = tao.party.id;
  phai(await call(ACCOUNTS.admin, "POST", `/api/parties/${ctv.partyId}/roles`, { roleTypeCode: "COLLABORATOR" }), 201, `gán vai Cộng tác viên cho ${ctv.name}`);
}
// Bước 9: một đơn nháp của Bán hàng (xác nhận trên trang rồi mở bảng «Đổi khách»). Dịch vụ không đón, ngày xa — không vướng mốc giờ.
const DON_ID = phai(await call(ACCOUNTS.salesA, "POST", "/api/orders", { customerName: "Khách Bảng Đổi", customerPhone: "0903 111 222", customerEmail: "", customerNote: "", discount: 0, paymentNote: "",
  services: [{ kind: "catalog", pickupChoice: "KHONG_DON", catalogCode: "TD101", pax: { adult: 2, child: 0, senior: 0, infant: 0 }, catalogPriceSeen: { adult: 1350000 }, departDate: vnDate(10), legs: [] }], passengers: [] }), 201, "Bán hàng lập đơn để đổi khách").order.id;

const chup = async (p, ten, khung) => {
  await sleep(400);
  const cao = await p.ev("Math.ceil(document.documentElement.scrollHeight)");
  const dat = (h) => p.send("Emulation.setDeviceMetricsOverride", { width: khung.width, height: h, deviceScaleFactor: khung.mobile ? 2 : 1, mobile: khung.mobile });
  await dat(Math.max(khung.height, cao));
  await sleep(350);
  const r = await p.send("Page.captureScreenshot", { format: "png" });
  writeFileSync(join(OUT, "anh", `${ten}.png`), Buffer.from(r.result.data, "base64"));
  await dat(khung.height);
  await sleep(200);
};
const O_TIM = "document.querySelector('#dat-qua-doi-tac input[type=search]')";
const moTim = async (p) => {
  await p.ev("(document.querySelector('[data-action=\"dat-qua-doi\"]') ?? document.querySelector('[data-action=\"dat-qua-mo\"]')).click(); true");
  await p.waitFor(`!!${O_TIM}`, "ô tìm đối tác mở");
};
const go = (p, q) => p.ev(setInput(O_TIM, q));
const dsId = (p) => p.ev("[...document.querySelectorAll('#dat-qua-doi-tac .dqdt-dong')].map((x) => x.dataset.partyId)");
const chuDs = (p) => p.ev("document.querySelector('#dat-qua-doi-tac .dqdt-ket-qua').innerText.replace(/\\s+/g, ' ').trim()");
const chon = async (p, partyId) => {
  await p.waitFor(`!!document.querySelector('#dat-qua-doi-tac .dqdt-dong[data-party-id=${JSON.stringify(partyId)}]')`, `kết quả có ${partyId}`);
  await p.ev(`document.querySelector('#dat-qua-doi-tac .dqdt-dong[data-party-id=${JSON.stringify(partyId)}]').click(); true`);
  await p.waitFor("!!document.querySelector('#dat-qua-doi-tac .dqdt-chon-xanh')", "dòng đã chọn");
};
const bao = (p) => p.ev("(() => { const e = document.getElementById('use-partner-bao'); const a = e.querySelector('a'); return { hien: !e.hidden && e.getClientRects().length > 0, chu: e.innerText.replace(/\\s+/g, ' ').trim(), lienKet: a ? { chu: a.textContent, href: a.getAttribute('href'), target: a.target, rel: a.rel } : null }; })()");
const dien = async (p) => {
  await p.ev("document.getElementById('use-partner').click(); true");
  await sleep(900);
};
const o = (p, id) => p.ev(`document.getElementById(${JSON.stringify(id)}).value`);

for (const [hau, khung] of [["390", MOB], ["1280", DESK]]) {
  const p = await env.as(ACCOUNTS.salesA, "/order-form", khung);
  await p.waitFor("!!document.querySelector('[data-action=\"dat-qua-mo\"]')", "công tắc «Đơn của»");

  await b.step(`${hau}-1`, `${hau}: Bán hàng bấm «Qua đối tác» ⇒ nhãn «Tìm đối tác theo tên hoặc số điện thoại», chữ gợi ý «Gõ tên hoặc số điện thoại», ô cỡ 16px`, async () => {
    await moTim(p);
    const v = await p.ev(`(() => { const i = ${O_TIM}; return { nhan: i.closest('label').firstChild.textContent, goiY: i.placeholder, co: getComputedStyle(i).fontSize }; })()`);
    assert.deepEqual(v, { nhan: "Tìm đối tác theo tên hoặc số điện thoại", goiY: "Gõ tên hoặc số điện thoại", co: "16px" });
    await p.waitFor("document.querySelectorAll('#dat-qua-doi-tac .dqdt-dong').length >= 1", "danh sách đối tác");
    await chup(p, `${hau}-1-o-tim`, khung);
  });

  await b.step(`${hau}-2`, `${hau}: gõ «+84 900 000 741» ⇒ ra đúng một cộng tác viên ⇒ chọn ⇒ «Điền thông tin đối tác» ⇒ ô tên + SĐT khách đúng; không tràn ngang${axeNote()}`, async () => {
    await go(p, "+84 900 000 741");
    await p.waitFor(`document.querySelectorAll('#dat-qua-doi-tac .dqdt-dong').length === 1`, "một kết quả theo số", 6000);
    assert.deepEqual(await dsId(p), [CTV_SO.partyId]);
    await chon(p, CTV_SO.partyId);
    await dien(p);
    assert.deepEqual([await o(p, "customerName"), await o(p, "customerPhone")], [CTV_SO.name, CTV_SO.phone]);
    assert.equal((await bao(p)).hien, false, "có số thì không hiện câu báo");
    assert.equal(await p.ev(noOverflowX), true, "không tràn ngang");
    await axe(p, `đã điền đối tác ${hau}`);
    await chup(p, `${hau}-2-dien-theo-so`, khung);
  });

  await b.step(`${hau}-3`, `${hau}: «Đổi» rồi gõ «0900 00» (chưa đủ số) ⇒ nhắc «Gõ đủ 10 số để tìm theo số điện thoại.»`, async () => {
    await moTim(p);
    await go(p, "0900 00");
    await p.waitFor(`/Gõ đủ 10 số/.test(document.querySelector('#dat-qua-doi-tac .dqdt-ket-qua').innerText)`, "câu nhắc gõ đủ số", 6000);
    assert.equal(await chuDs(p), "Gõ đủ 10 số để tìm theo số điện thoại.");
    await chup(p, `${hau}-3-go-chua-du-so`, khung);
  });

  await b.step(`${hau}-4`, `${hau}: đối tác tạo từ Quản lý tài khoản (chưa có số liên hệ) ⇒ câu nhờ Quản trị hoặc Toàn quyền + «Mở hồ sơ ở Danh bạ» (tab mới); ô SĐT không nhận số đăng nhập${axeNote()}`, async () => {
    await go(p, DAI_LY.name);
    await chon(p, DAI_LY.partyId);
    const truoc = await o(p, "customerPhone");
    await dien(p);
    const v = await bao(p);
    assert.equal(v.hien, true);
    assert.equal(v.chu, "Đối tác này chưa có số điện thoại. Nhờ Quản trị hoặc Quản trị hệ thống thêm số. Mở hồ sơ ở Danh bạ");
    assert.deepEqual(v.lienKet, { chu: "Mở hồ sơ ở Danh bạ", href: `/parties?id=${DAI_LY.partyId}`, target: "_blank", rel: "noopener" });
    assert.equal(await o(p, "customerPhone"), truoc, "không điền rỗng, không xoá ô đang có");
    assert.equal(await p.ev("document.querySelector('#use-partner-bao a').getClientRects().length"), 1, "liên kết nằm trọn một dòng (không gãy giữa chữ)");
    assert.notEqual(await o(p, "customerPhone"), DAI_LY.phone, "không tự chép số đăng nhập");
    await axe(p, `câu báo chưa có số ${hau}`);
    await chup(p, `${hau}-4-chua-co-so-gan-tai-khoan`, khung);
  });

  await b.step(`${hau}-5`, `${hau}: hồ sơ không gắn tài khoản, chưa có số (Bán hàng sửa được) ⇒ «Thêm số ở Danh bạ»`, async () => {
    await moTim(p);
    await go(p, CTV_KHONG.name);
    await chon(p, CTV_KHONG.partyId);
    await dien(p);
    const v = await bao(p);
    assert.equal(v.chu, "Đối tác này chưa có số điện thoại. Thêm số ở Danh bạ");
    assert.deepEqual(v.lienKet, { chu: "Thêm số ở Danh bạ", href: `/parties?id=${CTV_KHONG.partyId}`, target: "_blank", rel: "noopener" });
    await chup(p, `${hau}-5-chua-co-so-sua-duoc`, khung);
  });

  await b.step(`${hau}-6`, `${hau}: gõ tên vẫn tìm như cũ («Có Số» ⇒ cộng tác viên có số); số không thuộc đối tác nào ⇒ «Không có đối tác nào có tên hoặc số điện thoại này.»`, async () => {
    await moTim(p);
    await go(p, "Có Số");
    await p.waitFor(`[...document.querySelectorAll('#dat-qua-doi-tac .dqdt-dong')].some((x) => x.dataset.partyId === ${JSON.stringify(CTV_SO.partyId)})`, "tìm theo tên", 6000);
    await go(p, "0911 222 333");
    await p.waitFor(`/Không có đối tác nào/.test(document.querySelector('#dat-qua-doi-tac .dqdt-ket-qua').innerText)`, "câu rỗng", 6000);
    assert.equal(await chuDs(p), "Không có đối tác nào có tên hoặc số điện thoại này.");
  });
  p.close();
}

await b.step("390-7", "tài khoản chỉ Thực tập (không xem được hồ sơ): nhãn cũ «Tìm đối tác theo tên»; gõ số của cộng tác viên ⇒ «Không có đối tác nào tên như vậy.»", async () => {
  const p = await env.as(THUC_TAP, "/order-form", MOB);
  await p.waitFor("!!document.querySelector('[data-action=\"dat-qua-mo\"]')", "công tắc «Đơn của» (Thực tập có ô — coODatQuaDoiTac)");
  await moTim(p);
  assert.equal(await p.ev(`${O_TIM}.closest('label').firstChild.textContent`), "Tìm đối tác theo tên");
  assert.equal(await p.ev(`${O_TIM}.placeholder`), "Gõ tên đại lý / cộng tác viên");
  await go(p, CTV_SO.phone);
  await p.waitFor(`/Không có đối tác nào/.test(document.querySelector('#dat-qua-doi-tac .dqdt-ket-qua').innerText)`, "câu rỗng của Thực tập", 6000);
  assert.equal(await chuDs(p), "Không có đối tác nào tên như vậy.");
  assert.deepEqual(await dsId(p), []);
  await chup(p, "390-7-thuc-tap", MOB);
  p.close();
});

await b.step("390-8", "lối câu báo chỉ tới: Bán hàng mở /parties?id=<hồ sơ gắn tài khoản> ⇒ đúng hồ sơ, KHÔNG có «Thêm liên hệ»; mở hồ sơ sửa được ⇒ có «Thêm liên hệ», thêm số chính ⇒ về Tạo đơn bấm «Điền thông tin đối tác» ⇒ ô SĐT khách có đúng số", async () => {
  const SO_MOI = "0900000761";
  const nutThem = "[...document.querySelectorAll('#detail button')].some((b) => b.textContent.trim() === 'Thêm liên hệ')";
  let p = await env.as(ACCOUNTS.salesA, `/parties?id=${encodeURIComponent(DAI_LY.partyId)}`, MOB);
  await p.waitFor(`document.getElementById('detail').innerText.includes(${JSON.stringify(DAI_LY.name)})`, "Danh bạ mở đúng hồ sơ gắn tài khoản", 8000);
  assert.equal(await p.ev(nutThem), false, "Bán hàng không sửa được hồ sơ gắn tài khoản ⇒ không có «Thêm liên hệ» (khớp câu «Nhờ Quản trị hoặc Toàn quyền»)");
  p.close();
  p = await env.as(ACCOUNTS.salesA, `/parties?id=${encodeURIComponent(CTV_KHONG.partyId)}`, MOB);
  await p.waitFor(`document.getElementById('detail').innerText.includes(${JSON.stringify(CTV_KHONG.name)}) && ${nutThem}`, "Danh bạ mở đúng hồ sơ sửa được, có «Thêm liên hệ»", 8000);
  await p.ev(setInput("[...document.querySelectorAll('#detail label')].find((l) => l.firstChild?.textContent === 'Giá trị').querySelector('input')", SO_MOI));
  await p.ev("(() => { const c = [...document.querySelectorAll('#detail label.check')].find((l) => l.textContent.includes('Liên hệ chính')).querySelector('input'); c.checked = true; c.dispatchEvent(new Event('change', { bubbles: true })); return true; })()");
  await p.ev("[...document.querySelectorAll('#detail button')].find((b) => b.textContent.trim() === 'Thêm liên hệ').click(); true");
  await p.waitFor(`document.getElementById('detail').innerText.includes(${JSON.stringify(SO_MOI)})`, "số mới hiện trong danh sách liên hệ", 8000);
  p.close();
  p = await env.as(ACCOUNTS.salesA, "/order-form", MOB);
  await p.waitFor("!!document.querySelector('[data-action=\"dat-qua-mo\"]')", "công tắc «Đơn của»");
  await moTim(p);
  await go(p, SO_MOI);
  await p.waitFor("document.querySelectorAll('#dat-qua-doi-tac .dqdt-dong').length === 1", "số vừa thêm tìm ra đối tác", 6000);
  await chon(p, CTV_KHONG.partyId);
  await dien(p);
  assert.deepEqual([await o(p, "customerName"), await o(p, "customerPhone")], [CTV_KHONG.name, SO_MOI]);
  assert.equal((await bao(p)).hien, false);
  p.close();
});

await b.step("390-9", "bảng «Đổi khách» ở trang đơn đã xác nhận (cùng ô tìm đối tác): nhãn «…hoặc số điện thoại»; gõ số của cộng tác viên ⇒ ra đúng một người", async () => {
  const p = await env.as(ACCOUNTS.salesA, `/order?id=${DON_ID}`, MOB);
  await p.waitFor("document.querySelectorAll('#order .svc-view').length === 1", "đơn nạp xong", 10000);
  await p.ev(HOP_HOI_TU_DONG);
  // Hộp hỏi gốc của trình duyệt (nếu còn) chặn đứng Runtime.evaluate: giả trả lời trước, và bấm qua setTimeout để lệnh điều khiển không chờ hộp (lượt 21/11 treo 28 phút ở đây).
  await p.ev("window.confirm = () => true; window.alert = () => {}; true");
  await p.ev("setTimeout(() => [...document.querySelectorAll('#actions button')].find((x) => x.textContent.trim() === 'Xác nhận đơn').click(), 0); true");
  await p.waitFor("document.querySelector('#order .badge')?.textContent === 'Đã xác nhận'", "đã xác nhận", 10000);
  await p.ev("document.querySelector('[data-action=\"change-booker\"]').click(); true");
  await p.waitFor("!!document.querySelector('.sheet[role=dialog] [data-action=\"dat-qua-mo\"]')", "bảng Đổi khách mở, có công tắc");
  await p.ev("document.querySelector('.sheet[role=dialog] [data-action=\"dat-qua-mo\"]').click(); true");
  await p.waitFor("!!document.querySelector('.sheet[role=dialog] #dat-qua-doi-tac input[type=search]')", "ô tìm trong bảng");
  const oi = "document.querySelector('.sheet[role=dialog] #dat-qua-doi-tac input[type=search]')";
  assert.deepEqual(await p.ev(`({ nhan: ${oi}.closest('label').firstChild.textContent, goiY: ${oi}.placeholder })`), { nhan: "Tìm đối tác theo tên hoặc số điện thoại", goiY: "Gõ tên hoặc số điện thoại" });
  await p.ev(setInput(oi, CTV_SO.phone));
  await p.waitFor("document.querySelectorAll('.sheet[role=dialog] #dat-qua-doi-tac .dqdt-dong').length === 1", "một kết quả theo số trong bảng", 6000);
  assert.deepEqual(await p.ev("[...document.querySelectorAll('.sheet[role=dialog] #dat-qua-doi-tac .dqdt-dong')].map((x) => x.dataset.partyId)"), [CTV_SO.partyId]);
  await chup(p, "390-9-bang-doi-khach", MOB);
  p.close();
});

await env.stop();
b.xong();
