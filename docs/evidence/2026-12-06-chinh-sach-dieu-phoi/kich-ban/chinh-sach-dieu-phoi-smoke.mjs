// BẢN CHÉP 06/12/2026 của docs/evidence/2026-11-26-khung-goc-dot-d3/kich-ban/chinh-sach-dieu-phoi-smoke.mjs (bản D3, chính nó chép từ docs/evidence/2026-09-29-adr-0049/kich-ban/) —
// hai bản trước là hồ sơ có ngày, giữ nguyên. Vì sao chép: trên bản chính d3b506407 bản D3 đỏ 6/14 bước (1, 5, 8, 10, 11, 12), bản 29/9 dừng ngay ở dòng chờ đầu tiên
// (`#cs-form .dp-cs-nums` không còn). Mọi kiểm phần thân trang khác vẫn đạt. Dòng đổi đánh dấu [06/12]; bảng đổi và kết quả chạy: README-kich-ban.md cùng thư mục.
//   - Thanh bên (bước 1, 5, 8, 12): menu theo việc 15/10 bỏ `.sidebar-sub`; Thiết lập nhiều tầng (đặc tả docs/superpowers/specs/2026-11-26-menu-thiet-lap-nhieu-tang.md, chủ duyệt
//     26/11) đưa Chính sách và Lý do vào Thiết lập › «Danh mục vận chuyển». Nhóm VẬN CHUYỂN đọc bằng `vcSub` của dp-lib đợt B (24/11); nhóm con, mục đang sáng và cả thanh bên đọc
//     bằng `MENU` dưới đây. Ý kiểm giữ nguyên, chỉ đổi chỗ tìm.
//   - Hộp hỏi «Ngừng điều kiện» (bước 5): đợt G1 (01/12, 6c56d4eee) đổi nút đỏ `.btn-danger` thành `.nut[data-tong="nguy-hiem"]`; bộ tự trả lời chỉnh y như tiền lệ
//     docs/evidence/2026-12-05-kho-chu-de/kich-ban/a2-smoke-order.mjs.
//   - ĐỔI Ý KIỂM (bước 8, 10, 11): ADR-0128 Q1 (chủ duyệt 17/10/2026) cho Quản trị vào trang Chính sách ở CHẾ ĐỘ HẸP hai ô hạn chốt (`veMocRieng` ở web/chinh-sach-dieu-phoi.ts,
//     `TRANG.chinhSachDieuPhoi.hien` ở src/shared/muc-giao-dien.ts). Lý do ghi ngay tại chỗ đổi; bước 10 kiểm thêm ở máy chủ để ý «Quản trị không xem, không đổi được chính sách
//     đầy đủ» không bị nới.
//   - KHÔI PHỤC kiểm mà bản D3 đã hạ thành dòng ghi nhận (bước 5: ở trang con Điều kiện cho xe chạy, mục «Chính sách điều phối» vẫn sáng).
// Chạy từ GỐC repo, sau `npm run build:web` (không cần mạng ngoài; thiếu AXE_JS thì bỏ qua kiểm axe):
//   AXE_JS=$PWD/node_modules/axe-core/axe.min.js CHROME_BIN=docs/evidence/2026-09-20-a2/kich-ban/chrome-wrap.sh node docs/evidence/2026-12-06-chinh-sach-dieu-phoi/kich-ban/chinh-sach-dieu-phoi-smoke.mjs
// ---- phần dưới: chú thích của bản D3 ----
// BẢN CHÉP (đợt D3 khung gốc, 26/11/2026) của docs/evidence/2026-09-29-adr-0049/kich-ban/chinh-sach-dieu-phoi-smoke.mjs — hồ sơ có ngày giữ nguyên. Đổi BỘ CHỌN
// theo khuôn Thiết lập (ADR-0222) của ba trang Chính sách / Điều kiện cho xe chạy / Lý do điều phối; biểu mẫu thêm, sửa, đổi hạng nay mở trong bảng trượt (.sheet).
// Dòng đánh dấu [trước D3] là chữ đã đổi từ trước đợt D3, cập nhật cho bước chạy tới phần bộ chọn D3. Bảng đổi và các bước đỏ không do D3: README-kich-ban.md.
// ---- phần dưới: chú thích của bản gốc ----
// B8 — V13: Chính sách điều phối (Toàn quyền), Lý do điều phối (Quản trị), Điều kiện xuất bến + hạng bằng (khuôn sẵn). ADR-0049 D2; ADR-0050 VK1-A (thành
// phần F), VK1-C; bản vẽ docs/design/van-chuyen-dieu-phoi/project/08 Chinh sach dieu phoi.dc.html (8a–8d); bản đối chiếu DOI-CHIEU-2026-09-29.md mục 2.4, 2.14,
// H19; chủ trả lời Q3 (29/9): hiệu lực ngay khi lưu — không ô ngày, không dòng "Đang soạn".
// Kho cookie của Chrome dùng CHUNG: làm hết các bước của một tài khoản rồi mới sang tài khoản khác (Toàn quyền → Quản trị → Bán hàng).
process.env.OUT ??= "/tmp/chinh-sach-dieu-phoi-0612"; // ảnh chỉ nằm trên máy (ADR-0215 Đ3); đặt TRƯỚC khi nạp dp-lib vì dp-lib đọc OUT và tạo thư mục lúc nạp
const { HOP_HOI_TU_DONG } = await import("../../2026-11-13-buoc-1-khung-chung/kich-ban/hop-hoi-tu-dong.mjs"); // bước 1 khung chung 13/11: trả lời hộp hỏi trong trang (thay confirm() của trình duyệt)
// [06/12] Đợt G1 (01/12) đổi nút của hộp hỏi chung (`hoiXacNhan`, web/bang-truot.ts) từ `.btn-danger` / `.btn` sang `.nut[data-tong="nguy-hiem"]` / `.nut`: đoạn tự trả lời 13/11 không
// còn thấy nút nên bước 5 kẹt ở «hết giờ chờ: báo đã đóng». Dùng cùng đoạn, chỉ đổi bộ chọn nút (y như 2026-12-05-kho-chu-de/kich-ban/a2-smoke-order.mjs).
const HOP_HOI = HOP_HOI_TU_DONG.replaceAll(".sheet-foot-xac-nhan .btn-danger", '.sheet-foot-xac-nhan [data-tong="nguy-hiem"]').replaceAll(".sheet-foot-xac-nhan .btn:not(.btn-danger)", '.sheet-foot-xac-nhan button:not([data-tong="nguy-hiem"])');
// [06/12] dp-lib bản chép đợt B (24/11): giống bản 29/9, chỉ khác `vcSub` (đọc nhóm VẬN CHUYỂN của thanh bên hiện tại) và OUT mặc định (đã đặt ở trên).
const { fetchTrang,
  ACCOUNTS, CHU, DESK, MOB, apiCalls, assert, axe, axeNote, boDem, click, dungMoiTruong, noCode, noOverflowX, shotFull, shotView, shown, sleep, txt, typeInto, vcSub,
} = await import("../../2026-11-24-khung-goc-dot-b/kich-ban/dp-lib.mjs");

const { env, call } = await dungMoiTruong([CHU]);
const b = boDem("CHINH SACH DIEU PHOI SMOKE");
const O = (truong) => `#cs-${truong}`;
const loiO = (truong) => txt(`#cs-${truong}-error`);
const lichSu = `[...document.querySelectorAll('#cs-lich-su .dong[data-ban]')].map((r) => r.innerText.replace(/\\s+/g, ' ').trim())`;
// [06/12] Cả thanh bên: nhãn mọi mục (`tatCa`), mục đang sáng (`current`), các mục của nhóm con «Danh mục vận chuyển» trong Thiết lập (`danhMucVc`, null nếu không có nhóm con đó).
// Đọc bằng textContent: nhóm gập đang đóng là [hidden] nên innerText rỗng. Nhóm con tìm theo CHỮ trên nút gập rồi theo aria-controls của nút (web/shell.ts `nutGap`).
const MENU = `(() => {
  const nhan = (x) => (x.querySelector('.sidebar-item-label')?.textContent ?? '').replace(/\\s+/g, ' ').trim().replace(/\\s*\\d+$/, '');
  const muc = [...document.querySelectorAll('#sidebar .sidebar-item')];
  const nut = [...document.querySelectorAll('#sidebar .sidebar-group-toggle')].find((x) => x.firstChild?.textContent.trim() === 'Danh mục vận chuyển');
  const than = nut ? document.getElementById(nut.getAttribute('aria-controls')) : null;
  const sang = muc.find((x) => x.getAttribute('aria-current') === 'page');
  return { tatCa: muc.map(nhan), danhMucVc: than ? [...than.querySelectorAll('.sidebar-item')].map(nhan) : null, current: sang ? nhan(sang) : null };
})()`;
/** [06/12] Thứ tự nhóm con «Danh mục vận chuyển» theo đặc tả menu Thiết lập nhiều tầng (26/11) mục 2.4 — Toàn quyền và Quản trị thấy cả bốn. */
const DANH_MUC_VC = ["Địa điểm", "Loại giấy tờ xe", "Lý do điều phối", "Chính sách điều phối"];
// + nhóm BAN_XE (ADR-0055, Đợt 3 — 0071 gieo 4 lý do); + nhóm BAO_HUY_DIEM (ADR-0052 D5.2, Đợt 5 — 0076 gieo 4 lý do); Đợt 4 (migration 0073, ADR-0057 T2): nhóm "Chi phí xe thuê" ở cuối — do máy chủ gieo, màn Lý do tự hiện. Gói A1 (migration 0085, ADR-0097 Đ2.5): + nhóm "Điều chỉnh chuyến đang chạy" ở cuối.
const NHOM_BAN_VE = ["Điều chỉnh khẩn cấp, phá lệ", /* ADR-0104 Đ1 mục 9: tên nhóm PHA_LE */ "Huỷ chuyến", "Kết thúc gián đoạn", "Bỏ qua điểm", "Đổi giờ xe tới", "Báo huỷ điểm đón", "Không nhận chuyển điểm" /* gói A5: nhóm TU_CHOI_NHAN, 0093 */, "Cho chạy dù thiếu giấy tờ" /* ADR-0184 (0147): nhóm CHO_CHAY_THIEU_GIAY */, "Lý do xe bận", "Chi phí xe thuê", "Điều chỉnh chuyến đang chạy", "Tài xế từ chối chuyến", "Tài xế báo bận"]; // A4 (migration 0092, ADR-0053 D8, D9): + hai nhóm cuối

try {
  // ---- Toàn quyền, máy tính ----------------------------------------------------------------------------------------------------------------------------------
  const p = await env.as(CHU, "/chinh-sach-dieu-phoi", DESK);
  await p.waitFor(shown("#cs-form .truong"), "form chính sách dựng xong");

  await b.step("1", "8a 1040 Toàn quyền: bốn ô theo bản gieo (6 giờ, 2 giờ, 30 phút, 180 phút), công tắc đủ danh sách BẬT, hợp đồng KHOÁ TẮT, hai điều kiện gieo sẵn, KHÔNG ô ngày, KHÔNG 'Đang soạn'; thanh bên: Chính sách + Lý do ở Thiết lập › Danh mục vận chuyển, mục Chính sách sáng; 'Điều phối xe' đứng đầu Vận chuyển", async () => {
    const v = await p.ev(`[${["mocPhut", "satMocPhut", "nghiPhut", "khaiLuiPhut"].map((t) => `document.querySelector('${O(t)}').value`).join(",")}]`);
    assert.deepEqual(v, ["360", "120", "30", "180"]); // rà soát ngôn ngữ lượt 2 (18/10): ô hạn chốt nhập PHÚT
    const nhan = await p.ev(`[...document.querySelectorAll('#cs-form .truong > label')].map((l) => l.textContent)`);
    assert.deepEqual(nhan, ["Hạn chốt trước giờ đón (phút)", "Cảnh báo sắp tới hạn chốt (phút)", "Khoảng nghỉ tài xế (phút)", "Khai lùi tối đa (phút)", "Giờ lái tối đa một ngày (giờ)", "Nhắc nghỉ khi chuyến dài hơn (giờ)", "Cửa sổ cho xe chạy (giờ)", "Hạn từ chối chuyến (giờ)", "Số điện thoại văn phòng", "Chờ tài xế xe nhận trả lời (phút)"]); // + ô chờ trả lời chuyển khách (gói A5, 0093); + hai ô giờ lái (ADR-0055 VK2-B, Đợt 3); + cửa sổ xuất bến (ADR-0096 Đ2.2, gói A1); + hạn từ chối, SĐT văn phòng (A4 T5, ADR-0053 D8)
    assert.equal(await p.ev(`document.querySelector('${O("cuaSoGio")}').value`), "12", "cửa sổ xuất bến gieo 720 phút = 12 giờ");
    assert.equal(await p.ev(txt(`#cs-satMocPhut-hint`)), "Lượt đưa đón chưa xếp trong 2 giờ trước hạn chốt hiện nhãn “Sắp tới hạn chốt”.");
    assert.equal(await p.ev(txt("#cs-khaiLuiPhut-hint")), "Từ 1 đến 1440, mặc định 180.");
    const sw = await p.ev(`[...document.querySelectorAll('.dp-switch')].map((s) => ({ checked: s.getAttribute('aria-checked'), disabled: s.disabled, label: document.getElementById(s.getAttribute('aria-labelledby')).textContent }))`);
    assert.deepEqual(sw, [{ checked: "true", disabled: false, label: "Phải đủ danh sách khách" }, { checked: "false", disabled: true, label: "Phải có hợp đồng" }, { checked: "true", disabled: false, label: "Tự đồng ý chuyển khách" }]); // + công tắc chuyển khách (gói A5)
    const chips = await p.ev(`[...document.querySelectorAll('.dp-chips .huy-hieu')].map((c) => c.textContent)`);
    assert.deepEqual(chips, ["Kiểm định — mọi xe", "Bảo hiểm trách nhiệm dân sự — mọi xe"]);
    assert.equal(await p.ev(`document.querySelector('.dp-link').getAttribute('href')`), "/dieu-kien-xuat-ben");
    assert.equal(await p.ev(`document.querySelectorAll('main input[type=date]').length`), 0, "không có ô ngày hiệu lực (chủ Q3)");
    assert.match(await p.ev(txt("#cs-form .khoi-mo-ta")), /hiệu lực ngay khi lưu/);
    assert.equal(await p.ev(`document.body.innerText.includes('Đang soạn')`), false);
    assert.ok(await p.ev(shown("#cs-lich-su")), "cột lịch sử hiện ở máy tính");
    assert.deepEqual(await p.ev(lichSu), ["Bản 1 Đang dùng Hiệu lực từ 01/09/2026 Hạn chốt 6 giờ · cảnh báo sắp tới hạn chốt 2 giờ · nghỉ 30 phút · khai lùi 180 phút · lái tối đa 8 giờ/ngày · nhắc nghỉ chuyến trên 4 giờ · cho xe chạy sớm nhất 12 giờ trước giờ khởi hành · từ chối chuyến trước 12 giờ · phải đủ danh sách khách · chờ nhận chuyển khách 10 phút · tự đồng ý chuyển khách"]);
    // [06/12] Bản gốc: ba mục cuối dưới Vận chuyển là «Loại giấy tờ xe», «Chính sách điều phối», «Lý do điều phối». Nay ba mục ấy (kèm «Địa điểm») ở Thiết lập › «Danh mục vận chuyển»
    // (đặc tả menu Thiết lập nhiều tầng, chủ duyệt 26/11) — kiểm cả nhóm con, đúng thứ tự; «Điều phối xe» vẫn là mục đầu dưới Vận chuyển; mục đang sáng vẫn là Chính sách.
    assert.equal((await p.ev(vcSub)).items[0], "Điều phối xe", "B1 (vòng 3): mục con đầu dưới Vận chuyển");
    const nav = await p.ev(MENU);
    assert.deepEqual(nav.danhMucVc, DANH_MUC_VC, JSON.stringify(nav));
    assert.equal(nav.current, "Chính sách điều phối");
    assert.equal(await p.ev(noCode), "");
    assert.ok(await p.ev(noOverflowX));
    await axe(p, "chính sách 1040");
    await shotFull(p, "b8-chinh-sach-may-tinh.png");
  });

  await b.step("2", `F + H19: ô ngoài khoảng báo lời thường dưới ô, không gửi gì (khai lùi 1441, 0; mốc 0, 49 giờ)${axeNote()}`, async () => {
    const truoc = apiCalls(p).filter((r) => r.method === "POST").length;
    for (const [t, v, cau] of [
      ["khaiLuiPhut", "1441", "Khai lùi tối đa là số phút nguyên từ 1 đến 1440."],
      ["khaiLuiPhut", "0", "Khai lùi tối đa là số phút nguyên từ 1 đến 1440."],
      ["mocPhut", "0", "Hạn chốt trước giờ đón là số phút nguyên lớn hơn 0, tối đa 2880 — không tắt được; muốn nới thì giảm con số."],
      ["mocPhut", "2881", "Hạn chốt trước giờ đón là số phút nguyên lớn hơn 0, tối đa 2880 — không tắt được; muốn nới thì giảm con số."],
    ]) {
      await p.ev(typeInto(O(t), v));
      await p.ev(click(".dp-cs-actions button[type=submit]"));
      await p.waitFor(`${loiO(t)} === ${JSON.stringify(cau)}`, `câu lỗi ${t}=${v}`);
      assert.equal(await p.ev(`document.querySelector('${O(t)}').getAttribute('aria-invalid')`), "true");
      if (t === "khaiLuiPhut" && v === "1441") {
        await axe(p, "chính sách — ô lỗi");
        await shotFull(p, "b8-chinh-sach-loi-khai-lui-may-tinh.png");
      }
    }
    await sleep(300);
    assert.equal(apiCalls(p).filter((r) => r.method === "POST").length, truoc, "ô sai thì không gửi lệnh lưu");
    // Gõ lại thì câu lỗi của ô đó tắt.
    await p.ev(typeInto(O("mocPhut"), "360"));
    assert.equal(await p.ev(`document.querySelector('#cs-mocPhut-error').hidden`), true);
  });

  await b.step("3", "Không đổi gì → không lưu bản giống hệt (câu nhắc, không gửi)", async () => {
    await p.ev(typeInto(O("khaiLuiPhut"), "180"));
    const truoc = apiCalls(p).filter((r) => r.method === "POST").length;
    await p.ev(click(".dp-cs-actions button[type=submit]"));
    await p.waitFor(`${txt("#error")} === 'Chưa đổi gì so với bản đang dùng — không cần lưu bản mới.'`, "câu nhắc không đổi gì");
    assert.equal(apiCalls(p).filter((r) => r.method === "POST").length, truoc);
  });

  await b.step("4", "Lưu bản mới (mốc 5 giờ, khai lùi 240 phút, tắt đủ danh sách): thân đúng năm khoá theo PHÚT; lịch sử hai bản khác nhau ở ô F; máy chủ lưu đúng", async () => {
    await p.ev(typeInto(O("mocPhut"), "300"));
    await p.ev(typeInto(O("khaiLuiPhut"), "240"));
    await p.ev(click("#cs-du-danh-sach"));
    await p.ev(click(".dp-cs-actions button[type=submit]"));
    await p.waitFor(`${txt("#cs-ok")} === 'Đã lưu bản mới — có hiệu lực từ bây giờ.'`, "báo đã lưu");
    const post = apiCalls(p).filter((r) => r.method === "POST" && r.path === "/api/van-chuyen/chinh-sach-dieu-phoi").at(-1);
    assert.deepEqual(JSON.parse(post.body), { minLeadMinutes: 300, warnLeadMinutes: 120, restMinutes: 30, requireManifest: false, proxyBackdateMaxMinutes: 240, dutyDayMaxMinutes: 480, tripNoBreakMaxMinutes: 240, departureWindowMinutes: 720, refuseLeadMinutes: 720, officePhone: null, acceptWaitMinutes: 10, autoConfirmTransfer: true }); // + hai khoá chuyển khách (gói A5); A4 T5: + hạn từ chối (mặc định 12 giờ), SĐT văn phòng (trống)
    const rows = await p.ev(lichSu);
    assert.equal(rows.length, 2);
    // R-P23: bản vừa lưu có "ai lưu" (tên tài khoản Toàn quyền + lúc lưu); bản gieo (không người lưu) không có dòng đó.
    assert.match(rows[0], /^Bản 2 Đang dùng Hiệu lực từ \d\d\/\d\d\/\d{4} Hạn chốt 5 giờ · cảnh báo sắp tới hạn chốt 2 giờ · nghỉ 30 phút · khai lùi 240 phút · lái tối đa 8 giờ\/ngày · nhắc nghỉ chuyến trên 4 giờ · cho xe chạy sớm nhất 12 giờ trước giờ khởi hành · từ chối chuyến trước 12 giờ · chờ nhận chuyển khách 10 phút · tự đồng ý chuyển khách Chủ Điều Phối lưu \d\d\/\d\d \d\d:\d\d$/);
    assert.equal(await p.ev(`document.querySelectorAll('#cs-lich-su [data-nguoi-luu]').length`), 1, "chỉ bản có người lưu mới có dòng ai lưu");
    assert.match(rows[1], /^Bản 1 Hết hiệu lực Hiệu lực 01\/09 – \d\d\/\d\d\/\d{4} Hạn chốt 6 giờ · cảnh báo sắp tới hạn chốt 2 giờ · nghỉ 30 phút · khai lùi 180 phút · lái tối đa 8 giờ\/ngày · nhắc nghỉ chuyến trên 4 giờ · cho xe chạy sớm nhất 12 giờ trước giờ khởi hành · từ chối chuyến trước 12 giờ · phải đủ danh sách khách · chờ nhận chuyển khách 10 phút · tự đồng ý chuyển khách$/);
    const g = await call(CHU, "GET", "/api/van-chuyen/chinh-sach-dieu-phoi");
    assert.equal(g.json.current.minLeadMinutes, 300);
    assert.equal(g.json.current.proxyBackdateMaxMinutes, 240);
    assert.equal(g.json.current.requireManifest, false);
    assert.equal(await p.ev(`document.querySelector('#cs-hop-dong').disabled`), true, "hợp đồng vẫn khoá tắt sau khi lưu");
    await axe(p, "chính sách sau lưu");
    await shotFull(p, "b8-chinh-sach-hai-ban-may-tinh.png");
  });

  await b.step("5", "Điều kiện xuất bến (khuôn sẵn, mở từ liên kết): hai điều kiện gieo 'Đang áp'; thanh bên vẫn sáng mục Chính sách; thêm 'Phù hiệu xe hợp đồng — xe chở từ 9 người', đóng nó; hạng D1 đổi 16 → 15; không lộ mã", async () => {
    await p.ev(click(".dp-link"));
    await p.waitFor(`location.pathname === '/dieu-kien-xuat-ben' && !!document.querySelector('#dk-dieu-kien:not([hidden]) .dong[data-rule]')`, "trang điều kiện dựng xong");
    const dong = `[...document.querySelectorAll('#dk-dieu-kien .dong[data-rule]')].map((r) => r.innerText.replace(/\\s+/g, ' ').trim())`;
    const truoc = await p.ev(dong);
    assert.equal(truoc.length, 2);
    assert.match(truoc[0], /^Kiểm định — mọi xe Áp từ 01\/09\/2026 Đang áp dụng Ngừng điều kiện$/); // [trước D3] chữ đã đổi từ trước đợt D3 (gốc nhánh 9daf029c2 đã khác bản 29/9) — cập nhật để bước chạy tới phần bộ chọn D3; README-kich-ban.md
    assert.match(truoc[1], /^Bảo hiểm trách nhiệm dân sự — mọi xe Áp từ 01\/09\/2026 Đang áp dụng Ngừng điều kiện$/); // [trước D3] chữ đã đổi từ trước đợt D3 (gốc nhánh 9daf029c2 đã khác bản 29/9) — cập nhật để bước chạy tới phần bộ chọn D3; README-kich-ban.md
    // [06/12] KHÔI PHỤC khẳng định của bản gốc (bản D3 hạ thành dòng ghi nhận vì `vcSub` cũ không còn đọc được thanh bên): trang con /dieu-kien-xuat-ben nằm trong `cungSang` của
    // trang Chính sách (src/shared/muc-giao-dien.ts) nên mục «Chính sách điều phối» — nay ở Thiết lập › Danh mục vận chuyển — vẫn sáng.
    assert.equal((await p.ev(MENU)).current, "Chính sách điều phối", "trang con vẫn sáng mục Chính sách");
    // Đợt D3: biểu mẫu thêm điều kiện mở trong bảng trượt từ nút «+ Thêm điều kiện».
    await p.ev(click('[data-action="mo-them-dieu-kien"]'));
    await p.waitFor(shown(".sheet #dk-co-xe"), "bảng trượt thêm điều kiện");
    await p.ev(typeInto("#dk-co-xe", "9"));
    await p.ev(`(() => { const s = document.querySelector('#dk-loai'); s.value = 'CONTRACT_BADGE'; s.dispatchEvent(new Event('change')); return true; })()`);
    await p.ev(click('.sheet [data-action="them-dieu-kien"]'));
    await p.waitFor(`${txt("#dk-ok")} === 'Đã thêm điều kiện cho xe chạy — áp ngay từ bây giờ.'`, "báo đã thêm điều kiện");
    const sau = await p.ev(dong);
    assert.ok(sau.some((t) => t.startsWith("Phù hiệu xe hợp đồng — xe chở từ 9 người") && t.includes("Đang áp")), JSON.stringify(sau));
    await p.ev(HOP_HOI); // [06/12] bộ chọn nút theo G1 (xem đầu tệp); bước 1 khung chung 13/11: hộp hỏi trong trang thay confirm()
    await p.ev("window.confirm = () => true; true");
    await p.ev(`[...document.querySelectorAll('#dk-dieu-kien .dong[data-rule]')].find((r) => r.innerText.includes('Phù hiệu')).querySelector('[data-action="dong-dieu-kien"]').click()`);
    await p.waitFor(`${txt("#dk-ok")} === 'Đã ngừng điều kiện “Phù hiệu xe hợp đồng — xe chở từ 9 người”.'`, "báo đã đóng"); // [trước D3] chữ đã đổi từ trước đợt D3 (gốc nhánh 9daf029c2 đã khác bản 29/9) — cập nhật để bước chạy tới phần bộ chọn D3; README-kich-ban.md
    assert.ok((await p.ev(dong)).some((t) => t.startsWith("Phù hiệu xe hợp đồng") && t.includes("Đã ngừng"))); // [trước D3] chữ đã đổi từ trước đợt D3 (gốc nhánh 9daf029c2 đã khác bản 29/9) — cập nhật để bước chạy tới phần bộ chọn D3; README-kich-ban.md
    const hang = `[...document.querySelectorAll('#dk-hang-bang [data-hang]')].map((r) => r.innerText.replace(/\\s+/g, ' ').trim())`;
    await p.ev(`document.querySelector('#dk-hang-bang [data-hang="D1"] [data-action="doi-hang"]').click()`);
    await p.waitFor(shown("#dk-hang-o"), "ô đổi hạng D1");
    assert.equal(await p.ev(`document.querySelector('#dk-hang-o').value`), "16");
    await p.ev(typeInto("#dk-hang-o", "15"));
    await p.ev(click('[data-action="luu-hang"]'));
    await p.waitFor(`(${hang}).some((t) => t.includes('Tối đa 15 khách'))`, "hạng D1 thành 15 khách");
    const g = await call(CHU, "GET", "/api/van-chuyen/hang-bang");
    assert.equal(g.json.current.find((c) => c.classCode === "D1").maxPassengers, 15);
    assert.equal(await p.ev(noCode), "");
    assert.ok(await p.ev(noOverflowX));
    await axe(p, "điều kiện xuất bến 1040");
    await shotFull(p, "b8-dieu-kien-xuat-ben-may-tinh.png");
  });
  p.close();

  // ---- Toàn quyền, điện thoại ----------------------------------------------------------------------------------------------------------------------------------
  const m = await env.as(CHU, "/chinh-sach-dieu-phoi", MOB);
  await m.waitFor(shown("#cs-form .truong"), "form chính sách (390) dựng xong");
  await b.step("6", "8b 390 Toàn quyền: một cột, cột lịch sử ẩn, 'Lịch sử bản (2) ›' mở bảng trượt hai bản, nút 'Lưu thành bản mới' dính đáy, ô gõ ≥ 16px, không tràn ngang", async () => {
    assert.equal(await m.ev(shown("#cs-lich-su")), false);
    assert.equal(await m.ev(shown(".dp-cs-actions")), false);
    assert.ok(await m.ev(shown("#cs-bottom button")));
    assert.equal(await m.ev(txt("#cs-bottom button")), "Lưu thành bản mới");
    assert.equal(await m.ev(txt("#cs-hist-open")), "Lịch sử bản (2) ›");
    const co = await m.ev(`[...document.querySelectorAll('#cs-form input')].map((i) => parseFloat(getComputedStyle(i).fontSize))`);
    assert.ok(co.every((x) => x >= 16), JSON.stringify(co));
    assert.ok(await m.ev(noOverflowX));
    await axe(m, "chính sách 390");
    await shotFull(m, "b8-chinh-sach-dien-thoai.png");
    await m.ev(click("#cs-hist-open"));
    await m.waitFor(`document.querySelectorAll('.sheet .dong[data-ban]').length === 2`, "bảng trượt lịch sử có hai bản");
    assert.match(await m.ev(txt(".sheet .dong[data-ban]")), /^Bản 2 Đang dùng/);
    await axe(m, "lịch sử bản 390");
    await shotView(m, "b8-chinh-sach-lich-su-dien-thoai.png");
    await m.ev(click(".sheet .sheet-close"));
  });
  await b.step("7", "Trang Tôi (390) của Toàn quyền: nhóm VẬN CHUYỂN có 'Chính sách điều phối' và 'Lý do điều phối'", async () => {
    await m.send("Page.navigate", { url: env.base + "/account" });
    await m.waitFor(shown("#vc-links"), "nhóm Vận chuyển ở trang Tôi");
    const rows = await m.ev(`[...document.querySelectorAll('#vc-links a')].map((a) => a.innerText.replace(/\\s+/g, ' ').trim())`);
    assert.deepEqual(rows.slice(-3), ["Loại giấy tờ xe", "Chính sách điều phối", "Lý do điều phối"]);
  });
  m.close();

  // ---- Quản trị ----------------------------------------------------------------------------------------------------------------------------------------------
  const a = await env.as(ACCOUNTS.admin, "/ly-do-dieu-phoi", DESK);
  await a.waitFor(`document.querySelectorAll('.khoi[data-nhom]').length > 0`, "danh mục lý do dựng xong");
  const nhom = `[...document.querySelectorAll('.khoi[data-nhom]')].map((g) => { const t = g.querySelector('.khoi-dau h2'); return { nhom: t.querySelector('span').firstChild.textContent.trim(), dem: t.querySelector('.huy-hieu').textContent, dong: [...g.querySelectorAll('.dong[data-code] > .dong-chu > span:first-child')].map((l) => l.textContent) }; })`;
  await b.step("8", "8c 1040 Quản trị: năm nhóm (Phá lệ, Huỷ chuyến, Kết thúc gián đoạn, Bỏ qua điểm, Đổi giờ xe tới) — KHÔNG 'Đặt gấp', 'Bỏ chặng'; số đếm; không lộ mã; thanh bên: Thiết lập › Danh mục vận chuyển có 'Lý do điều phối' (sáng) và 'Chính sách điều phối' (chế độ hẹp, ADR-0128)", async () => {
    const n = await a.ev(nhom);
    assert.deepEqual(n.map((x) => x.nhom), NHOM_BAN_VE);
    assert.deepEqual(n[0], { nhom: "Điều chỉnh khẩn cấp, phá lệ", dem: "3", dong: ["Sự cố vận hành", "Đơn đặt gấp", "Khác"] });
    assert.deepEqual(n[3].dong, ["Không còn khách ở điểm", "Khác"]);
    // R-P22 (Q-B-3): lý do HỆ THỐNG "Không còn khách ở điểm" — không có nút "Ngưng", có ghi chú; lý do thường cùng nhóm vẫn có "Ngưng".
    const heThong = '.dong[data-code="BO_QUA_KHONG_CON_KHACH"]';
    assert.equal(await a.ev(`!!document.querySelector('${heThong} [data-action="ngung"]')`), false, "lý do hệ thống không có nút Ngưng");
    assert.equal(await a.ev(txt(`${heThong} [data-he-thong]`)), "Hệ thống tự dùng — không ngưng được");
    assert.equal(await a.ev(`!!document.querySelector('.dong[data-code="BO_QUA_KHAC"] [data-action="ngung"]')`), true, "lý do thường vẫn có Ngưng");
    assert.equal(await a.ev(`document.body.innerText.includes('Đặt gấp') || document.body.innerText.includes('Bỏ lượt')`), false);
    assert.equal(await a.ev(txt(".dau-trang .doan-dan")), "Hiện trong các hộp chọn lý do");
    // [06/12] ĐỔI Ý KIỂM. Bản gốc: thanh bên của Quản trị có «Lý do điều phối» nhưng KHÔNG có «Chính sách điều phối». Từ ADR-0128 Q1 (chủ duyệt 17/10/2026) Quản trị giữ ô
    // `dispatch.policy.lead` và vào trang Chính sách ở chế độ hẹp (chỉ hai ô hạn chốt) — `TRANG.chinhSachDieuPhoi.hien` của src/shared/muc-giao-dien.ts — nên mục ấy hiện là đúng.
    // Phần «Quản trị không xem, không đổi được chính sách ĐẦY ĐỦ» chuyển sang bước 10 (chế độ hẹp + máy chủ trả 403). Vị trí hai mục: Thiết lập › Danh mục vận chuyển (như bước 1).
    const nav = await a.ev(MENU);
    assert.deepEqual(nav.danhMucVc, DANH_MUC_VC, JSON.stringify(nav));
    assert.equal(nav.current, "Lý do điều phối");
    assert.equal(await a.ev(noCode), "");
    assert.ok(await a.ev(noOverflowX));
    await axe(a, "lý do 1040");
    await shotFull(a, "b8-ly-do-may-tinh.png");
  });

  await b.step("9", "Thêm 'Khách tự đi' vào Bỏ qua điểm (mã sinh từ nhãn, đứng trước 'Khác'); thêm trùng tên → mã hậu tố _2; sửa tên; Ngưng → 'Đã ngưng' + 'Dùng lại'", async () => {
    const themVao = async (nhan) => {
      await a.ev(`document.querySelector('.khoi[data-nhom="BO_QUA_DIEM"] [data-action="them"]').click()`);
      await a.waitFor(shown('.sheet #ld-moi-BO_QUA_DIEM'), "bảng trượt thêm mở");
      assert.equal(await a.ev(`document.activeElement.id`), "ld-moi-BO_QUA_DIEM", "focus vào ô lý do mới");
      await a.ev(typeInto('#ld-moi-BO_QUA_DIEM', nhan));
      await a.ev(`document.querySelector('.sheet [data-action="luu-them"]').click()`);
      await a.waitFor(`${txt("#ld-ok")} === 'Đã thêm lý do “${nhan}” vào nhóm Bỏ qua điểm.'`, `báo đã thêm ${nhan}`);
    };
    await themVao("Khách tự đi");
    let n = (await a.ev(nhom))[3];
    assert.deepEqual(n, { nhom: "Bỏ qua điểm", dem: "3", dong: ["Không còn khách ở điểm", "Khách tự đi", "Khác"] });
    await themVao("Khách tự đi");
    const ds = (await fetchTrang(a, "GET", "/api/van-chuyen/ly-do")).json.reasons.filter((r) => r.label === "Khách tự đi").map((r) => [r.code, r.group, r.sortOrder]);
    assert.deepEqual(ds, [["BO_QUA_KHACH_TU_DI", "BO_QUA_DIEM", 2], ["BO_QUA_KHACH_TU_DI_2", "BO_QUA_DIEM", 3]]);
    // ADR-0075 (một phiên mỗi tài khoản): đọc bằng phiên của trang — call() của Quản trị đá phiên trình duyệt (đỏ sẵn trước Đợt 4, sửa 2/10).
    // Sửa tên lý do thứ hai.
    await a.ev(`document.querySelector('.dong[data-code="BO_QUA_KHACH_TU_DI_2"] [data-action="sua"]').click()`);
    await a.waitFor(shown('.sheet #ld-sua-BO_QUA_KHACH_TU_DI_2'), "bảng trượt sửa mở");
    await a.ev(typeInto('#ld-sua-BO_QUA_KHACH_TU_DI_2', "Khách tự đến bến"));
    await a.ev(click('.sheet [data-action="luu-sua"]'));
    await a.waitFor(`${txt("#ld-ok")} === 'Đã sửa lý do “Khách tự đến bến”.'`, "báo đã sửa");
    // Ngưng lý do vừa sửa.
    await a.ev(`document.querySelector('.dong[data-code="BO_QUA_KHACH_TU_DI_2"] [data-action="ngung"]').click()`);
    await a.waitFor(`${txt('.dong[data-code="BO_QUA_KHACH_TU_DI_2"]')} === 'Khách tự đến bến Đã ngưng Sửa Dùng lại'`, "dòng đã ngưng");
    n = (await a.ev(nhom))[3];
    assert.equal(n.dem, "4");
    const r = (await fetchTrang(a, "GET", "/api/van-chuyen/ly-do")).json.reasons.find((x) => x.code === "BO_QUA_KHACH_TU_DI_2");
    assert.deepEqual([r.label, r.active], ["Khách tự đến bến", false]);
    assert.equal(await a.ev(noCode), "");
    await axe(a, "lý do sau sửa");
  });

  await b.step("9b", "R-P22: trang cũ vẫn hiện nút Ngưng cho lý do hệ thống (giả lập dữ liệu cũ thiếu cờ heThong) → bấm → máy chủ 409 `ly_do_he_thong` → dải lỗi câu lời thường; lý do vẫn đang dùng", async () => {
    const ax = await env.openPage(DESK);
    // Chỉ trang này: bọc fetch để GET danh mục lý do trả heThong = false (như bản app cũ / dữ liệu cũ) — máy chủ KHÔNG đổi; lệnh PUT đi thẳng tới máy chủ thật.
    await ax.send("Page.addScriptToEvaluateOnNewDocument", {
      source: `(() => { const f = window.fetch; window.fetch = async (u, init) => { const r = await f(u, init); if (String(u).endsWith('/api/van-chuyen/ly-do') && (!init || !init.method || init.method === 'GET')) { const j = await r.clone().json(); for (const x of j.reasons) x.heThong = false; return new Response(JSON.stringify(j), { status: r.status, headers: r.headers }); } return r; }; })();`,
    });
    const c = await env.login(ACCOUNTS.admin);
    await ax.send("Network.setCookie", { name: c.name, value: c.value, url: env.base, httpOnly: true });
    await ax.send("Page.navigate", { url: env.base + "/ly-do-dieu-phoi" });
    await ax.waitFor(`!!document.querySelector('.dong[data-code="BO_QUA_KHONG_CON_KHACH"] [data-action="ngung"]')`, "trang giả lập cũ có nút Ngưng ở lý do hệ thống");
    await ax.ev(`document.querySelector('.dong[data-code="BO_QUA_KHONG_CON_KHACH"] [data-action="ngung"]').click(); true`);
    await ax.waitFor(`${txt("#error")} === 'Lý do này do hệ thống tự dùng nên không ngưng được — chỉ sửa được tên và thứ tự.'`, "câu 409 ly_do_he_thong");
    const put = apiCalls(ax).filter((x) => x.method === "PUT");
    assert.equal(put.length, 1);
    const r = (await fetchTrang(ax, "GET", "/api/van-chuyen/ly-do")).json.reasons.find((x) => x.code === "BO_QUA_KHONG_CON_KHACH");
    // Đọc bằng phiên của trang giả lập (fetch bị bọc làm heThong = false) — chỉ khẳng định cờ đang dùng; cờ hệ thống có bài máy chủ riêng.
    assert.equal(r.active, true, "máy chủ không ngưng");
    assert.equal(await ax.ev(noCode), "");
    await shotView(ax, "b8-ly-do-he-thong-409-may-tinh.png");
    ax.close();
  });

  await b.step("10", "Quản trị mở thẳng /dieu-kien-xuat-ben → câu tiếng Việt, không dựng gì; /chinh-sach-dieu-phoi → CHẾ ĐỘ HẸP (ADR-0128): đúng hai ô hạn chốt, không công tắc, không lịch sử, không thanh lưu đáy; máy chủ từ chối chính sách đầy đủ (đọc và ghi 403)", async () => {
    await a.send("Page.navigate", { url: env.base + "/dieu-kien-xuat-ben" });
    // Đợt D3: câu từ chối nay là trang trạng thái 403 toàn trang (trangThaiToanTrang), không ở #error.
    await a.waitFor(`document.body.innerText.includes('Chỉ Toàn quyền xem và đổi được điều kiện cho xe chạy.')`, "câu từ chối điều kiện");
    assert.equal(await a.ev(shown("#dk-dieu-kien")), false);
    // [06/12] ĐỔI Ý KIỂM. Bản gốc: Quản trị mở /chinh-sach-dieu-phoi thì nhận câu «Chỉ Toàn quyền xem và đổi được chính sách điều phối.», không có biểu mẫu. Từ ADR-0128 Q1 (chủ duyệt
    // 17/10/2026) Quản trị có ô `dispatch.policy.lead`: trang vào CHẾ ĐỘ HẸP (`veMocRieng` ở web/chinh-sach-dieu-phoi.ts) — chỉ hai ô hạn chốt, lưu qua route hẹp
    // /api/van-chuyen/moc-ra-lenh. Ý giữ của bước cũ «Quản trị không xem, không đổi được chính sách ĐẦY ĐỦ» kiểm bằng: (1) màn chỉ có đúng hai ô đó, một nút «Lưu hạn chốt», không
    // công tắc, không lịch sử bản, không thanh lưu dính đáy, không liên kết sang điều kiện; (2) máy chủ trả 403 khi Quản trị đọc VÀ khi Quản trị ghi chính sách đầy đủ (gọi bằng phiên
    // của trang — ADR-0075), còn route hẹp trả đúng hai số đang dùng. Câu từ chối cũ vẫn kiểm ở bước 12 (Bán hàng không có ô hẹp).
    await a.send("Page.navigate", { url: env.base + "/chinh-sach-dieu-phoi" });
    await a.waitFor(shown("#cs-moc-phut"), "chế độ hẹp hai ô hạn chốt");
    assert.deepEqual(await a.ev(`[...document.querySelectorAll('#cs-form input')].map((i) => [i.id, i.value])`), [["cs-moc-phut", "300"], ["cs-sat-phut", "120"]], "đúng hai ô, giá trị của bản đang dùng (bước 4 lưu hạn chốt 300 phút)");
    assert.deepEqual(await a.ev(`[...document.querySelectorAll('#cs-form .truong > label')].map((l) => l.textContent)`), ["Hạn chốt trước giờ đón (phút)", "Cảnh báo sắp tới hạn chốt (phút)"]);
    assert.deepEqual(await a.ev(`[...document.querySelectorAll('#cs-form .khoi-mo-ta')].map((x) => x.textContent)`), ["Bạn chỉ đổi được hai con số này; các cài đặt điều phối khác do Toàn quyền giữ.", "Bản mới có hiệu lực ngay khi lưu."]);
    assert.deepEqual(await a.ev(`[...document.querySelectorAll('#cs-form button')].map((x) => x.textContent)`), ["Lưu hạn chốt"]);
    assert.equal(await a.ev(`document.querySelectorAll('.dp-switch, .dp-link, #cs-hist-open').length`), 0, "không công tắc, không liên kết điều kiện, không nút lịch sử bản");
    assert.equal(await a.ev(shown("#cs-lich-su")), false, "không lịch sử bản");
    // Đọc THUỘC TÍNH hidden, không đọc «có hiện»: ở khổ ≥ 641 CSS luôn giấu `.vc-bottom-bar` (public/app.css), nên «không hiện» ở 1040 luôn đạt mà không chứng minh gì.
    assert.equal(await a.ev(`document.querySelector('#cs-bottom').hidden`), true, "không thanh lưu dính đáy");
    assert.equal(await a.ev(txt("#error")), "", "không câu từ chối");
    const doc = await fetchTrang(a, "GET", "/api/van-chuyen/chinh-sach-dieu-phoi");
    assert.equal(doc.status, 403, `máy chủ: Quản trị không đọc được chính sách đầy đủ — ${doc.text}`);
    const ghi = await fetchTrang(a, "POST", "/api/van-chuyen/chinh-sach-dieu-phoi", { minLeadMinutes: 300, warnLeadMinutes: 120, restMinutes: 45, requireManifest: false, proxyBackdateMaxMinutes: 240, dutyDayMaxMinutes: 480, tripNoBreakMaxMinutes: 240, departureWindowMinutes: 720, refuseLeadMinutes: 720, officePhone: null, acceptWaitMinutes: 10, autoConfirmTransfer: true });
    assert.equal(ghi.status, 403, `máy chủ: Quản trị không ghi được chính sách đầy đủ (đổi khoảng nghỉ) — ${ghi.text}`);
    const hep = await fetchTrang(a, "GET", "/api/van-chuyen/moc-ra-lenh");
    assert.deepEqual([hep.status, hep.json], [200, { minLeadMinutes: 300, warnLeadMinutes: 120 }], "route hẹp trả đúng hai số đang dùng");
    await shotFull(a, "b8-chinh-sach-che-do-hep-quan-tri-may-tinh.png");
  });
  a.close();

  const am = await env.as(ACCOUNTS.admin, "/ly-do-dieu-phoi", MOB);
  await am.waitFor(`document.querySelectorAll('.khoi[data-nhom]').length > 0`, "danh mục lý do (390) dựng xong");
  await b.step("11", "8d 390 Quản trị 'đang thêm': khung thêm trong nhóm, bộ đếm n/80, Thêm / Đóng; Đóng trả focus về nút thêm; không tràn; trang Tôi: ba dòng cuối nhóm VẬN CHUYỂN là Loại giấy tờ xe, Chính sách điều phối (chế độ hẹp, ADR-0128), Lý do điều phối", async () => {
    await am.ev(`document.querySelector('.khoi[data-nhom="BO_QUA_DIEM"] [data-action="them"]').click()`);
    // Đợt D3 (đổi có chủ ý, chủ duyệt ảnh 26/11): khung thêm nay là bảng trượt, không còn mở trong nhóm; bộ đếm n/80 ở gợi ý dưới ô.
    await am.waitFor(shown('.sheet #ld-moi-BO_QUA_DIEM'), "bảng trượt thêm mở (390)");
    await am.ev(typeInto('#ld-moi-BO_QUA_DIEM', "Khách tự đi"));
    assert.equal(await am.ev(txt('.sheet .truong-goi-y')), "11/80");
    assert.ok(await am.ev(noOverflowX));
    assert.ok(parseFloat(await am.ev(`getComputedStyle(document.querySelector('.sheet #ld-moi-BO_QUA_DIEM')).fontSize`)) >= 16);
    await axe(am, "lý do 390 đang thêm");
    await shotView(am, "b8-ly-do-dang-them-dien-thoai.png");
    await am.ev(click('.sheet [data-action="dong"]'));
    assert.equal(await am.ev(`document.activeElement.getAttribute('data-action')`), "them");
    await shotFull(am, "b8-ly-do-dien-thoai.png");
    await am.send("Page.navigate", { url: env.base + "/account" });
    await am.waitFor(shown("#vc-links"), "nhóm Vận chuyển ở trang Tôi (Quản trị)");
    const rows = await am.ev(`[...document.querySelectorAll('#vc-links a')].map((a) => a.innerText.replace(/\\s+/g, ' ').trim())`);
    // [06/12] ĐỔI Ý KIỂM. Bản gốc: trang Tôi của Quản trị có «Lý do điều phối», KHÔNG có «Chính sách điều phối». Từ ADR-0128 Q1 Quản trị mở được trang Chính sách ở chế độ hẹp
    // (bước 10) nên dòng ấy hiện là đúng: ba dòng cuối nhóm VẬN CHUYỂN y như của Toàn quyền (bước 7).
    assert.deepEqual(rows.slice(-3), ["Loại giấy tờ xe", "Chính sách điều phối", "Lý do điều phối"], JSON.stringify(rows));
  });
  am.close();

  // ---- Bán hàng ----------------------------------------------------------------------------------------------------------------------------------------------
  const s = await env.as(ACCOUNTS.salesA, "/ly-do-dieu-phoi", DESK);
  await b.step("12", "Bán hàng: nhóm Vận chuyển chỉ có \"Điều phối xe\", \"Xe đang chạy\" (B1, Q-B-4); CẢ thanh bên không có Chính sách, Lý do; mở thẳng hai trang → câu tiếng Việt, không dựng gì", async () => {
    await s.waitFor(`${txt("#error")} === 'Chỉ Quản trị, Toàn quyền xem và sửa được lý do điều phối.'`, "câu từ chối lý do");
    assert.equal(await s.ev(`document.querySelectorAll('.khoi[data-nhom]').length`), 0);
    assert.deepEqual((await s.ev(vcSub)).items, ["Điều phối xe", "Xe đang chạy"]);
    // [06/12] Chính sách và Lý do nay nằm ở Thiết lập, không còn dưới Vận chuyển: kiểm «không có» trên CẢ thanh bên — chỉ xét nhóm Vận chuyển thì đạt mà không chứng minh gì.
    const tat = (await s.ev(MENU)).tatCa;
    assert.ok(tat.length > 0 && !tat.includes("Chính sách điều phối") && !tat.includes("Lý do điều phối"), JSON.stringify(tat));
    await s.send("Page.navigate", { url: env.base + "/chinh-sach-dieu-phoi" });
    await s.waitFor(`${txt("#error")} === 'Chỉ Toàn quyền xem và đổi được chính sách điều phối.'`, "câu từ chối chính sách");
  });
  await b.step("13", "Không lỗi console ở mọi trang đã mở", async () => {
    for (const [ten, pg] of [["toàn quyền 1040", p], ["toàn quyền 390", m], ["quản trị 1040", a], ["quản trị 390", am], ["bán hàng", s]]) {
      const loi = pg.consoleErrors.filter((e) => !/Failed to load resource: the server responded with a status of 40[13]/.test(e));
      assert.deepEqual(loi, [], ten);
    }
  });
  s.close();
} finally {
  b.xong();
  await env.stop();
}
