// Bài đọc mã tĩnh cho thẻ «Đang chờ bạn» (trước 31/10: khối "Việc của bạn") và dải việc gấp của Trang chủ máy tính: DOM thật cần Chrome (kịch bản Task 7), ở đây khoá những điều đọc mã là thấy được.
// Phương án A (31/10) đổi cấu trúc: bốn thẻ lớn → danh sách dòng trong một thẻ; các bất biến I-1…I-5 giữ nguyên ý, chỉ đổi tên hàm / mã neo.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";

const doc = (p: string): string => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const home = doc("web/home.ts");
const html = doc("public/index.html");
const css = doc("public/app.css");

test("chỉ web/home.ts import viec-cua-ban (gói web/orders.ts sát trần byte)", () => {
  const ai: string[] = [];
  for (const dir of ["web/", "src/shared/"]) {
    for (const f of readdirSync(new URL(`../${dir}`, import.meta.url))) {
      if (!f.endsWith(".ts") || f.endsWith(".test.ts") || f === "viec-cua-ban.ts") continue;
      if (/from\s+["'][^"']*viec-cua-ban(?:\.ts)?["']/.test(doc(dir + f))) ai.push(dir + f);
    }
  }
  assert.deepEqual(ai, ["web/home.ts"]);
});

test("nguồn ngoài chỉ gọi khi nguonCanTai đòi; gopY lấy trường queue; unpaid-summary gọi một lần", () => {
  assert.match(home, /const canTai = nguonCanTai\(staff\);/, "taiDashboard phải hỏi nguonCanTai(staff)");
  assert.match(home, /canTai\.includes\("dieuChinh"\) \? api<Api\.YeuCauDieuChinhListResponse>\("\/api\/ledger\/adjustment-requests"\)\.then\(\(r\) => r\.choDuyetChoToi\)/);
  assert.match(home, /canTai\.includes\("gopY"\) \? api<Api\.FeedbackBadgeResponse>\("\/api\/feedback\/badge"\)\.then\(\(r\) => r\.queue\)/);
  assert.match(home, /Promise\.allSettled\(\[\s*canTai\.includes\("dieuChinh"\)/);
  assert.match(home, /soTuKetQua\(ngoai\[0\]\)/);
  assert.match(home, /soTuKetQua\(ngoai\[1\]\)/);
  assert.doesNotMatch(home, /status === "fulfilled" \? r\.value : null\)/, "đổi kết quả allSettled → số qua soTuKetQua (có bài), không tự viết lại trong trang");
  assert.equal((home.match(/\/api\/ledger\/unpaid-summary/g) ?? []).length, 1);
  assert.doesNotMatch(home, /hasPermission/);
});

// Bản vẽ 05/12 (TC-6) đảo bố cục Phương án A 31/10: cột RỘNG (2/3) = Đang chờ bạn → Chờ đối chiếu → Thu trước → Cần xem lại; cột HẸP (1/3) = Doanh thu → Đơn đi.
test("thẻ «Đang chờ bạn» đứng đầu cột rộng, «Đơn đi» ở cột hẹp sau Doanh thu; điện thoại giữ thứ tự đọc cũ; chỉ ≥641px hiện; dải việc gấp đứng trước lưới", () => {
  assert.match(html, /<section id="dash-dang-cho" class="dash-dang-cho" aria-labelledby="dash-dang-cho-h" hidden>/);
  assert.match(html, /<section id="dash-gap" class="dash-gap" aria-label="Việc gấp" hidden><\/section>/);
  const vt = (s: string): number => {
    const i = html.indexOf(s);
    assert.ok(i >= 0, `index.html phải có ${s}`);
    return i;
  };
  assert.ok(vt('id="dash-gap"') < vt('id="dash-grid"'), "#dash-gap phải đứng trước #dash-grid");
  const thuTu = ['id="dash-grid"', 'id="dash-cot-chinh"', 'id="dash-dang-cho"', 'id="dash-chi-tiet"', 'id="dash-review"', 'id="dash-cot-phu"', 'id="dash-so-mt"', 'id="dash-today"'];
  for (let i = 1; i < thuTu.length; i++) assert.ok(vt(thuTu[i - 1]!) < vt(thuTu[i]!), `${thuTu[i - 1]} phải đứng trước ${thuTu[i]}`);
  assert.doesNotMatch(html, /id="dash-viec"|dash-xuong-viec|id="dash-tl"/, "bốn thẻ «Việc của bạn» và dòng thời gian trang trí đã bỏ");
  assert.match(css, /\.dash-dai, \.dash-gap, \.dash-so-mt, \.dash-xuong-mt, \.dash-sap-toi, \.dash-loi-tat, \.dash-dang-cho \{ display: none; \}/, "mặc định (điện thoại) ẩn");
  assert.match(css, /\.dash-cot-chinh, \.dash-cot-phu \{ display: contents; \}/, "điện thoại: hai vỏ cột không đổi thứ tự đọc (chi tiết → Cần xem lại → Đơn đi)");
  // Người chấm giao diện 05/12 (Nặng, có từ trước lô 2): thẻ Doanh thu `overflow: hidden` là vùng cuộn được bằng mã — máy đo (T3 cuộn từng số tiền vào giữa màn),
  // trình đọc màn hình hay «tìm trong trang» cuộn tới bảng ẩn của biểu đồ làm nhãn và con số Doanh thu trượt khỏi mép trên thẻ. `clip` cắt như cũ mà không cuộn được.
  assert.match(css, /\.dash-so-mt \{ position: relative; display: flex; flex-direction: column; min-width: 0; overflow: hidden; overflow: clip;/, "thẻ Doanh thu không là vùng cuộn");
  assert.match(css, /@media \(min-width: 641px\) \{[\s\S]*\n  \.dash-dang-cho \{ display: flex;/, "chỉ ≥641px mới hiện");
  assert.match(css, /@media \(min-width: 641px\) \{[\s\S]*\n  \.dash-gap \{ display: flex;/, "dải gấp chỉ ≥641px");
  assert.match(css, /@media \(min-width: 1100px\) \{\n  \.dash-grid, \.dash-xuong-mt \{ grid-template-columns: minmax\(0, 2fr\) minmax\(0, 1fr\); \}\n  \.dash-grid:has\(> \.dash-cot-chinh\[hidden\]\) \{ grid-template-columns: minmax\(0, 1fr\); \}/, "hai cột 2/3 – 1/3 từ 1100px (luật khung 3); cột rộng ẩn thì cột hẹp chiếm cả hàng");
  assert.doesNotMatch(css, /\.dash-cot-chinh \{[^}]*column-reverse/, "không còn đảo cột chính bằng column-reverse");
  assert.doesNotMatch(css, /--w-home-side/, "ba token bề rộng cột phụ cũ đã gỡ cùng hai mốc 1200 / 1400");
  assert.match(home, /prefers-reduced-motion: reduce/);
  assert.doesNotMatch(home, /href: "\/order-form" \}, "Tạo đơn"/, "nút «Tạo đơn» san hô của trạng thái rỗng đã bỏ");
});

// Bản vẽ 05/12 (TC-3) đảo luật khung 7 (31/10): nút của dải việc gấp chỉ là liên kết mở trang (bảng tham chiếu), nay ở cấp chính màu nhấn — cả bản vẽ Biển cũng không dùng san hô.
test("TC-3: Trang chủ không còn nút san hô; «Xem đơn chờ xác nhận» của dải việc gấp ở cấp chính", () => {
  assert.equal([...home.matchAll(/"data-tong": "san-ho"/g)].length, 0);
  assert.match(home, /h\("a", \{ class: "nut", "data-cap": "chinh", href: "\/cho-xac-nhan" \}, "Xem đơn chờ xác nhận"\)/);
});

test("TC-3: dải việc gấp có đồng hồ — phần đậm và phần nhạt cùng dòng, dòng phụ «đi hôm nay hoặc ngày mai» giữ; từ 19/12/2026 cả dải đỏ bằng bộ màu nguy hiểm đã có (chủ chọn theo khuyến nghị)", () => {
  const dg = home.slice(home.indexOf("function datDaiGap"), home.indexOf("/** Biểu tượng trang trí"));
  assert.match(dg, /icon\("clock", \d+\)/);
  assert.match(dg, /h\("b", null, g\.cauDam\)/);
  assert.match(dg, /g\.cauNhat \? h\("span", \{ class: "dash-gap-qua" \}, ` · \$\{g\.cauNhat\}`\) : false/);
  assert.match(dg, /g\.phu \? h\("p", \{ class: "dash-gap-phu" \}, g\.phu\) : false/);
  const k = css.slice(css.indexOf("\n  .dash-gap {"), css.indexOf("\n  .dash-gap-phu {"));
  assert.ok(k.length > 100, "tìm được khối CSS dải gấp");
  assert.match(k, /\.dash-gap \{[^}]*color: var\(--c-danger-text\); background: var\(--c-danger-soft\); border: 1px solid var\(--c-danger-border\)/, "nền hồng nhạt, viền đỏ (token nguy hiểm, không màu mới)");
  assert.match(k, /\.dash-gap > svg \{[^}]*color: var\(--c-danger-text\)/, "đồng hồ đỏ");
  assert.match(k, /\.dash-gap-cau \{[^}]*color: var\(--c-danger-text\)/, "chữ dải đỏ");
  assert.match(k, /\.dash-gap-qua \{ color: var\(--c-danger-text\); \}/);
});

test("dải việc gấp: luật ở viec-gap.ts, dựng cùng lúc với lưới (không nhảy bố cục), cập nhật theo đồng hồ phút, không giật tiêu điểm", () => {
  assert.match(home, /viecGap\(staff, ds, Date\.now\(\)\)/);
  assert.match(home, /datDaiGap\(staff, dsDonCho\);/);
  assert.ok(home.indexOf("datDaiGap(staff, dsDonCho);") < home.indexOf('byId("dash-grid").hidden = false;'), "dải dựng TRƯỚC khi hiện lưới, cùng một lượt chạy");
  assert.match(home, /!byId\("dash-gap"\)\.contains\(document\.activeElement\)\) datDaiGap\(nguoiXem, dsDonChoGanNhat\)/);
  assert.match(home, /api<Api\.DonChoXacNhanResponse>\("\/api\/orders\/cho-xac-nhan"\)\.then\(\(r\) => r\.don, \(\) => null\)/, "giữ cả danh sách (ngayDi, guiLuc) cho dải; lỗi → null, không phải rỗng");
  assert.equal((home.match(/\/api\/orders\/cho-xac-nhan/g) ?? []).length, 1, "một lời gọi cho cả thẻ, dải điện thoại và dải gấp");
});

test("I-1: nguồn lỗi của 'Cần xem lại' → xemLai null, không nuốt thành 0", () => {
  const lr = home.slice(home.indexOf("async function loadReview"), home.indexOf("function reviewRow"));
  assert.match(lr, /layDanhSachSapHet\(\)\.then\(\(r\) => r\.count\)/, "đọc giấy tờ qua lời gọi biết lỗi (demSapHetHan nuốt lỗi thành 0 và nằm trong gói orders — không đổi)");
  assert.match(lr, /catalogRes\.status === "rejected"/);
  assert.match(home, /soXemLaiGanNhat = soXemLai\(review\.alerts, review\.loi\)/);
});

test("I-1 vòng 2: 'Thử lại' tải giấy tờ MỚI (bỏ lời hứa lỗi đã nhớ của vc-dem), không sửa vc-dem", () => {
  const lr = home.slice(home.indexOf("async function loadReview"), home.indexOf("function reviewRow"));
  assert.match(lr, /staff: Staff, taiMoi: boolean/);
  assert.match(lr, /taiMoi \? api<Api\.ExpiringListResponse>\("\/api\/van-chuyen\/sap-het-han"\)\.then\(\(r\) => r\.count\) : layDanhSachSapHet\(\)\.then\(\(r\) => r\.count\)/);
  assert.match(home, /lamMoi \? undefined : loadReview\(staff, taiMoi \|\| soXemLaiGanNhat === null\)/);
  assert.match(home, /async function taiDashboard\(staff: Staff, lamMoi = false, taiMoi = false\)/);
  assert.match(home, /void taiDashboard\(staff, false, true\)\.finally/, "Thử lại của thẻ");
  assert.match(home, /void taiDashboard\(nguoiXem, false, true\)/, "Thử lại của dải lỗi chung");
});

test("I-2: hai nguồn ngoài chỉ tải khi khối thật sự hiện, tải lại khi cửa sổ rộng ra, làm mới lặng lẽ dùng lại số cũ", () => {
  assert.match(home, /byId\("dash-dai"\)\.offsetParent !== null/);
  assert.match(home, /addEventListener\("resize"/);
  assert.match(home, /!ngoaiDaTai && dangChoHien\(staff\)/);
  assert.match(home, /const dangChoHien = \(staff: Staff\): boolean => khoiHien\(\) \|\| trangChuQuanTri\(staff\);/, "điện thoại của Quản trị có «Đang chờ bạn» nên cũng tải hai nguồn ngoài (19/12/2026)");
  assert.match(home, /ngoaiDaTai = /);
});

test("I-4: dòng «Đang chờ bạn» mang viên nhãn phạm vi từ bảng chung, cùng kiểu .dash-pham-vi của ô số", () => {
  const tv = home.slice(home.indexOf("function dongDangCho"), home.indexOf("function renderDangCho"));
  assert.match(tv, /PHAM_VI_O_TRANG_CHU\[KHOA_PHAM_VI\[t\.khoa\]\]/);
  assert.match(tv, /dash-pham-vi is-/);
  assert.match(tv, /NHAN_PHAM_VI\[/);
});

test("I-5: cuộn tới khối không làm đồng hồ phút ngừng vẽ lại (tiêu điểm vào tiêu đề, chỉ nút ngày / dòng chuyến mới chặn)", () => {
  assert.doesNotMatch(home, /byId\("dash-today"\)\.contains\(document\.activeElement\)/);
  assert.match(home, /byId\("dash-today-days"\)\.contains\(document\.activeElement\) \|\| byId\("dash-today-list"\)\.contains\(document\.activeElement\)/);
});

test("«Đang chờ bạn» là danh sách: không cắt bốn dòng (gồm cả phần dồn), ẩn cả thẻ khi không dòng nào; cột rộng ẩn khi MỌI khối trong đó ẩn", () => {
  assert.match(home, /return \[\.\.\.r\.the, \.\.\.r\.conLaiThe\];/);
  const rd = home.slice(home.indexOf("function renderDangCho"), home.indexOf("/** Dải việc gấp đầu trang"));
  assert.match(rd, /if \(dong\.length === 0\) \{\s*sec\.hidden = true;/);
  assert.match(home, /byId\("dash-cot-chinh"\)\.hidden = byId\("dash-dang-cho"\)\.hidden && byId\("dash-doi-chieu"\)\.hidden && byId\("dash-thu-truoc"\)\.hidden && byId\("dash-review"\)\.hidden;/);
  assert.doesNotMatch(home, /byId\("dash-cot-phu"\)\.hidden =/, "cột hẹp luôn có «Đơn đi» nên không bao giờ ẩn cả cột");
  assert.ok(home.indexOf('byId("dash-cot-chinh").hidden =') < home.indexOf('byId("dash-grid").hidden = false;'), "tính cột rộng TRƯỚC khi hiện lưới");
  assert.doesNotMatch(home, /xem ở các mục bên dưới/);
  assert.doesNotMatch(home, /chuyenHomNay: data\.today\.length/, "«Đơn đi hôm nay» không còn là dòng chờ — chính thẻ Chuyến đón");
});

test("TC-8: dòng «Đang chờ bạn»: phạm vi đứng đầu dòng phụ («Toàn công ty · đơn đã gửi…», chữ đầu mô tả viết thường), mũi tên › cuối dòng liên kết và dòng cuộn; dòng lỗi «thử lại» không mũi tên và giữ nguyên chữ nút", () => {
  const tv = home.slice(home.indexOf("function dongDangCho"), home.indexOf("function renderDangCho"));
  assert.match(tv, /h\("span", \{ class: "dash-dc-phu" \}, phamVi, ` · \$\{chuDauThuong\(t\.phu\)\}`\)/);
  assert.match(tv, /h\("span", \{ class: "dash-dc-so" \}, String\(t\.so\)\),\s*muiTen\(\),/, "mũi tên đứng sau số");
  const loi = tv.slice(tv.indexOf("if (t.so === null)"), tv.indexOf("return nut;"));
  assert.ok(loi.length > 100, "tìm được nhánh dòng lỗi");
  assert.doesNotMatch(loi, /muiTen\(|icon\("next"/, "dòng lỗi không có mũi tên");
  // Chữ nút dòng lỗi bị khoá ở danh sách bỏ qua của bảng tham chiếu (⟪t.nhan⟫ / ⟪NHAN_PHAM_VI[…]⟫ / Chưa tải được … / — / chưa tải được): giữ đúng thứ tự con.
  assert.match(loi, /const nhan = h\("span", \{ class: "dash-dc-nhan" \}, t\.nhan, phamVi\);/);
  assert.match(loi, /h\("span", \{ class: "dash-dc-chu" \}, nhan, h\("span", \{ class: "dash-dc-phu", role: "status" \}, "Chưa tải được số này — bấm để thử lại"\)\)/);
  assert.match(home, /const chuDauThuong = \(s: string\): string => s\.charAt\(0\)\.toLocaleLowerCase\("vi-VN"\) \+ s\.slice\(1\);/);
  assert.match(css, /\n\.dash-dc-dong \{ display: grid; grid-template-columns: minmax\(0, 1fr\) auto var\(--icon-md\);/, "cột thứ ba cố định cho mũi tên: dòng lỗi (không mũi tên) vẫn giữ chỗ nên «—» thẳng cột với số các dòng khác");
  assert.match(css, /\n\.dash-mui-ten \{[^}]*color: var\(--c-text-muted\)/, "một luật mũi tên chung cho «Đang chờ bạn» và «Cần xem lại»");
});

test("TC-9: dòng «Đơn còn thiếu tiền» viết tiền đủ — trang truyền vnd của web/format.ts vào luật thuần", () => {
  assert.match(home, /const r = viecCuaBan\(staff, nguon, \{ tien: vnd \}\);/);
});

test("TC-2: lời chào máy tính: lời chào trên, dòng dưới «ngày · Có N việc chờ bạn»; câu dự phòng «N đơn đi hôm nay · M việc cần xem lại» giữ; viên vai giữ bên phải", () => {
  const vd = home.slice(home.indexOf("function veDai"), home.indexOf("function datTomTatDai"));
  assert.ok(vd.indexOf('class: "dash-dai-loi"') > 0 && vd.indexOf('class: "dash-dai-loi"') < vd.indexOf('class: "dash-dai-ngay"'), "lời chào đứng trước dòng ngày");
  assert.match(vd, /h\("span", \{ class: "dash-dai-tom" \}, h\("span", \{ class: "dash-dai-ngay" \}, ngayChao\(now, true\)\), h\("span", \{ id: "dash-dai-tom", hidden: true \}\)\)/);
  assert.match(vd, /h\("span", \{ class: "dash-dai-vai" \}, vaiCua\(staff\)\)/);
  const tt = home.slice(home.indexOf("function datTomTatDai"), home.indexOf("/**\n * Đồng hồ phút"));
  assert.match(tt, /el\.textContent = ` · \$\{cauViec \?\? \(soViecXemLai > 0 \? `\$\{soChuyen\} đơn đi hôm nay · \$\{soViecXemLai\} việc cần xem lại` : `\$\{soChuyen\} đơn đi hôm nay`\)\}`;/);
});

test("TC-5: Lối tắt máy tính: không còn vỏ thẻ chung, mỗi ô là một thẻ riêng (ô biểu tượng trên trái, nhãn căn trái); lưới tự chia cột giữ nguyên", () => {
  assert.match(html, /<section id="dash-loi-tat" class="dash-loi-tat" aria-labelledby="dash-loi-tat-h" hidden>/);
  assert.match(css, /\n  \.dash-loi-tat \{ container-type: inline-size; display: block; min-width: 0; \}/, "không còn viền, bóng, đệm của vỏ chung");
  assert.match(css, /\n  \.dash-loi-tat-luoi \{ display: grid; grid-template-columns: repeat\(auto-fit, minmax\(var\(--w-loi-tat-o\), 1fr\)\);/);
  assert.match(css, /\n  \.dash-loi-tat \.dash-o-muc \{ align-items: flex-start;[^}]*background: var\(--c-card\);[^}]*border: 1px solid var\(--c-border\);/);
  assert.match(css, /\n  \.dash-loi-tat \.dash-o-nhan \{[^}]*text-align: left;/);
});

test("TC-7: «Đơn đi» ở cột hẹp: dòng chuyến theo bề rộng KHỐI (container query) sang dáng gọn hai hàng như điện thoại, có nút «Gọi»; khối rộng giữ bảng ba cột", () => {
  assert.match(css, /\n  \.dash-today \{ container-type: inline-size;/);
  const mt = css.slice(css.indexOf("  /* Bảng Chuyến đón (Phương án A"), css.indexOf("  /* Thẻ Doanh thu tuần này"));
  const gon = /@container \(max-width: 30rem\) \{([\s\S]*?)\n  \}/.exec(mt);
  assert.ok(gon, "có khối @container (max-width: 30rem) trong khối CSS Chuyến đón máy tính");
  assert.match(gon[1]!, /\.dash-today-row \{ grid-template-columns: var\(--w-trip-time-dt\) minmax\(0, 1fr\) auto; \}/);
  assert.match(gon[1]!, /\.dash-today-row \.lbl-full, \.dash-today-place \{ display: none; \}/);
  assert.match(gon[1]!, /\.dash-today-row \.lbl-short \{ display: inline; \}/);
  assert.match(gon[1]!, /\.dash-today-row \.huy-hieu\.lbl-short, \.dash-today-row \.dash-today-call \{ display: inline-flex; \}/);
  assert.match(css, /\n\.dash-today-call \{ align-items: center;[^}]*min-height: var\(--tap-min\);/, "kiểu nút «Gọi» dùng chung điện thoại và cột hẹp (hiện / ẩn ở hai chỗ)");
});

test("TC-11: thẻ Doanh thu: nhãn «Doanh thu của tôi · tuần này» (phạm vi trong nhãn, không viên riêng, không biểu tượng), dòng phụ «khoảng ngày · N đơn», biểu đồ chỉ khi có tiền", () => {
  const mt = home.slice(home.indexOf("function renderSoMayTinh"), home.indexOf('/**\n * Một dòng "Chuyến đón hôm nay"'));
  assert.match(mt, /oSoMayTinh\("dash-smt-o-dt", "Doanh thu của tôi · tuần này", PHAM_VI_O_TRANG_CHU\.doanhThu, vnd\(rev\.total\), `\$\{ngayNganHomNay\(rev\.from\)\}–\$\{ngayNganHomNay\(rev\.to\)\} · \$\{rev\.count\} đơn`/);
  const o = home.slice(home.indexOf("function oSoMayTinh"), home.indexOf("function renderSoMayTinh"));
  assert.doesNotMatch(o, /icon\(|NHAN_PHAM_VI/, "không biểu tượng, không viên phạm vi riêng");
  assert.match(o, /h\("span", \{ class: "dash-smt-nhan", "data-pham-vi": phamVi \}, nhan\)/, "phạm vi vẫn đọc được bằng máy (data-pham-vi)");
  const bd = home.slice(home.indexOf("function revenueChart"), home.indexOf("function oSoMayTinh"));
  assert.match(bd, /if \(max === 0\) return null;/, "tuần chưa có tiền: không biểu đồ, không câu «Chưa có đơn nào tuần này» (đã có «0 đơn»)");
  assert.doesNotMatch(home, /"Chưa có đơn nào tuần này"/);
  assert.doesNotMatch(css, /dash-chart-empty|dash-smt-nhan-chu/, "luật của câu rỗng và chữ nhãn cũ đã gỡ");
});

test("TC-4: dải «Đơn chờ xác nhận» điện thoại đứng ngay dưới ô tìm (trước lưới ô), từ 19/12/2026 đỏ bằng bộ màu nguy hiểm: số đậm, mũi tên ›; tín hiệu quá hạn (hạn 15 phút của máy chủ) giữ ở chữ và biểu tượng", () => {
  const vt = (s: string): number => {
    const i = html.indexOf(s);
    assert.ok(i >= 0, `index.html phải có ${s}`);
    return i;
  };
  assert.ok(vt('id="dash-tim"') < vt('id="dash-cho-dt"') && vt('id="dash-cho-dt"') < vt('id="dash-o"'), "ô tìm → dải đơn chờ → lưới ô");
  const dt = home.slice(home.indexOf("function datDaiDonChoDienThoai"), home.indexOf("/** Các dòng của «Đang chờ bạn»"));
  assert.match(dt, /el\.classList\.toggle\("dash-cho-dt-qua-han", donCho\.quaHan > 0\)/);
  assert.match(dt, /h\("b", null, `\$\{donCho\.count\} đơn chờ xác nhận`\)/);
  assert.match(dt, /donCho\.quaHan > 0 \? h\("span", \{ class: "dash-cho-dt-qua" \}, ` · \$\{donCho\.quaHan\} quá hạn`\) : false/);
  assert.match(dt, /icon\("clock", \d+\)[\s\S]*icon\("next", \d+\)/, "đồng hồ đầu dải, mũi tên cuối dải");
  assert.match(css, /\n\.dash-cho-dt \{[^}]*color: var\(--c-danger-text\);[^}]*background: var\(--c-danger-soft\); border: 1px solid var\(--c-danger-border\);/, "chữ đỏ, nền hồng nhạt, viền đỏ (token nguy hiểm, không màu mới)");
  assert.match(css, /\n\.dash-cho-dt > svg \{ flex: none; color: var\(--c-danger-text\); \}/, "đồng hồ và mũi tên đỏ");
  assert.match(css, /\n\.dash-cho-dt-qua-han > svg:first-child, \.dash-cho-dt-qua \{ color: var\(--c-danger-text\); \}/, "quá hạn: biểu tượng và chữ đỏ");
});

test("TC-14: đầu trang điện thoại cùng nền trang (không dải nền), chữ theo màu chữ trang (không theo núm thanh trên); ô tìm thôi đè lên đầu trang; giữ dòng ngày · vai, nút Hướng dẫn, nút Trợ lý", () => {
  assert.match(css, /\n  --hero-bg: transparent;/);
  assert.match(css, /\n  --c-on-hero: var\(--c-text\);/);
  assert.doesNotMatch(css, /--search-overlap|--hero-btn-tint/, "ô tìm không còn lề âm đè lên đầu trang; nền tròn nút không còn pha màu chữ");
  assert.doesNotMatch(css, /~ main \.dash-tim/, "luật né dải nhắc của ô tìm đè đã gỡ");
  assert.match(css, /\n  body\.trang-chu #topbar \{[^}]*box-shadow: none;/, "không kẻ đường đáy như thanh trên");
  assert.match(css, /\n  body\.trang-chu #topbar \.bar-tro-ly \{ color: var\(--c-on-hero\); \}/, "nút Trợ lý theo màu chữ đầu trang");
  const dt = home.slice(home.indexOf("function dungDauTrang"), home.indexOf("function ganOTim"));
  assert.match(dt, /`\$\{ngayChao\(new Date\(\)\)\} · \$\{vaiCua\(staff\)\}`/, "giữ dòng ngày · vai");
  assert.match(dt, /href: "\/huong-dan\?the=1", "aria-label": "Hướng dẫn"/, "giữ nút Hướng dẫn");
});

test("TC-16: khung xương máy tính theo bố cục mới — cột rộng là thẻ danh sách, cột hẹp là thẻ Doanh thu rồi thẻ «Đơn đi» dáng gọn; điện thoại giữ ô số 2×2 + thẻ chuyến (thẻ 2×2 chưa bỏ, TC-10 không làm lô này)", () => {
  const mt = html.slice(html.indexOf('<div class="dash-xuong-mt">'), html.indexOf('<div id="dash-so"'));
  const cot = mt.split('<div class="dash-xuong-mt-cot">');
  assert.equal(cot.length, 3, "khung xương máy tính có đúng hai cột");
  assert.match(cot[1]!, /dash-xuong-mt-cho/);
  assert.doesNotMatch(cot[1]!, /dash-xuong-mt-chuyen|dash-xuong-mt-so/, "cột rộng chỉ có thẻ danh sách");
  assert.ok(cot[2]!.indexOf("dash-xuong-mt-so") >= 0 && cot[2]!.indexOf("dash-xuong-mt-so") < cot[2]!.indexOf("dash-xuong-mt-chuyen"), "cột hẹp: Doanh thu trước Đơn đi");
  assert.match(css, /\n  \.dash-xuong-mt-dong \{ display: grid; grid-template-columns: var\(--w-trip-time-dt\) minmax\(0, 1fr\) auto;/, "dòng chuyến của khung xương theo dáng gọn của cột hẹp");
  assert.match(html, /<div class="dash-xuong-so">/, "điện thoại giữ khung ô số 2×2");
  assert.match(html, /<div class="dash-xuong-chuyen">/, "điện thoại giữ khung thẻ chuyến");
});

test("TC-15: «Cần xem lại» theo dáng «Đang chờ bạn»: tiêu đề h2 như hai khối chi tiết, bỏ biểu tượng trang trí ở tiêu đề", () => {
  assert.match(html, /<section id="dash-review" class="tc-the dash-review" aria-labelledby="dash-review-h" hidden>\s*<div class="dash-review-head"><h2 id="dash-review-h" class="dash-review-heading">Cần xem lại<\/h2><\/div>/);
  assert.doesNotMatch(home, /prepend\("\.dash-review-heading"/);
  assert.match(css, /\n\.dash-ct-head h2, \.dash-review-head h2 \{ margin: 0;/, "ba tiêu đề khối cùng một luật chữ");
  assert.doesNotMatch(css, /\.dash-review-heading svg/);
});

test("«Chờ đối chiếu» / «Thu trước đơn huỷ»: khối chi tiết cũ còn nguyên (nút «Bên kia đã nhận»), hàm tải trả SỐ cho dòng, lỗi → null; làm mới lặng lẽ giữ số cũ", () => {
  assert.match(html, /id="dash-doi-chieu"/);
  assert.match(html, /id="dash-thu-truoc"/);
  assert.match(home, /async function taiDoiChieu\(staff: Staff, lamMoi = false\): Promise<number \| null \| undefined>/);
  assert.match(home, /async function taiThuTruoc\(staff: Staff, lamMoi = false\): Promise<number \| null \| undefined>/);
  assert.match(home, /return lamMoi && typeof soDoiChieuGanNhat === "number" \? soDoiChieuGanNhat : null;/);
  assert.match(home, /return lamMoi && typeof soThuTruocGanNhat === "number" \? soThuTruocGanNhat : null;/);
  assert.match(home, /taiDoiChieu\(staff, lamMoi\),/);
  assert.match(home, /taiThuTruoc\(staff, lamMoi\),/);
  assert.match(home, /doiChieu: soDoiChieu, thuTruoc: soThuTruoc/);
  assert.match(home, /data-action": "ben-kia-da-nhan"/, "nút «Bên kia đã nhận» vẫn ở khối chi tiết của Trang chủ");
});

test("biểu đồ doanh thu giãn theo thẻ: chiều cao theo token tối thiểu / tối đa, không còn cố định bằng --h-chart ở thẻ máy tính; cột đặt tuyệt đối trong ô", () => {
  assert.match(css, /\.dash-smt-o \.dash-chart-bars \{[^}]*flex: 1 1 var\(--h-chart-min\)[^}]*min-height: var\(--h-chart-min\)[^}]*max-height: var\(--h-chart-max\)/);
  assert.doesNotMatch(css, /\.dash-smt-o \.dash-chart-bars \{[^}]*height: var\(--h-chart\)/, "thẻ máy tính không còn cố định chiều cao biểu đồ");
  assert.match(css, /\.dash-smt-o \.dash-chart-bar \{ position: absolute;/);
  assert.match(home, /h\("span", \{ class: "dash-chart-cot", "aria-hidden": "true" \}/);
  for (const t of ["--h-chart-min", "--h-chart-max"]) assert.match(css, new RegExp(`\\n  ${t}: \\d+px;`), `${t} khai ở :root`);
});

test("bảng Chuyến đón thẳng cột (luật khung 3, 6): ba cột, nơi đón ở cột giữa, không cắt tên / số khách / tiền, không dòng thời gian trang trí", () => {
  assert.match(css, /\.dash-today-row \{ display: grid; grid-template-columns: var\(--w-trip-gio\) minmax\(0, 1fr\) var\(--w-trip-tien\);/);
  const rows = home.slice(home.indexOf("function todayRow"), home.indexOf("/** Ba ngày của khối"));
  assert.match(rows, /const noiDon: Child = o\.trip\.pickupPlace \? h\("span", \{ class: "dash-today-place icon-label" \}/);
  assert.match(rows, /noiDon,\s*\n\s*h\("span", \{ class: "muted dash-today-sub" \}/, "nơi đón nằm giữa tên khách và dòng dịch vụ (hai dòng riêng)");
  assert.doesNotMatch(home, /veDongThoiGian|dash-tl/);
  const mt = css.slice(css.indexOf("  /* Bảng Chuyến đón (Phương án A"), css.indexOf("  /* Thẻ Doanh thu tuần này"));
  assert.ok(mt.length > 500, "tìm được khối CSS chuyến đón máy tính");
  assert.doesNotMatch(mt, /text-overflow: ellipsis|-webkit-line-clamp/, "chuyến đón máy tính không rút «…» bất kỳ chữ nào");
  assert.match(css, /\.dash-today-time \{[^}]*white-space: nowrap/);
});

test("khối số máy tính chỉ còn ô Doanh thu; điện thoại vẫn đủ bốn ô", () => {
  const mt = home.slice(home.indexOf("function renderSoMayTinh"), home.indexOf('/**\n * Một dòng "Chuyến đón hôm nay"'));
  assert.equal((mt.match(/oSoMayTinh\(/g) ?? []).length, 1);
  assert.match(mt, /Doanh thu của tôi/);
  const dt = home.slice(home.indexOf("function renderSoDienThoai"), home.indexOf("const LOI_SO_LIEU"));
  for (const nhan of ["Còn thiếu", "Doanh thu của tôi", "Đơn nháp", "Chưa phụ trách"]) assert.ok(dt.includes(`"${nhan}"`), nhan);
});

test("G-06(d): ô số Trang chủ điện thoại viết tiền đủ (vnd), không rút gọn vndShort; hai ô tiền có đúng một lời gọi vnd", () => {
  const dt = home.slice(home.indexOf("function renderSoDienThoai"), home.indexOf("const LOI_SO_LIEU"));
  assert.doesNotMatch(dt, /vndShort\(/, "ô số không dùng vndShort");
  assert.match(dt, /vnd\(unpaid\.total\)/);
  assert.match(dt, /vnd\(rev\.total\)/);
  assert.equal((dt.match(/\bvnd\(/g) ?? []).length, 2);
});

// Trang chủ của Quản trị (đặc tả docs/superpowers/specs/2026-12-19-trang-chu-quan-tri-bo-thong-ke.md, chủ duyệt 19/12/2026 «Duyệt, 1a và 2a»).
test("Trang chủ Quản trị: bỏ thẻ «Doanh thu của tôi» và ô số điện thoại, ẩn lưới lối tắt điện thoại, điện thoại hiện «Đang chờ bạn» — cùng MỘT hàm phạm vi", () => {
  const so = home.slice(home.indexOf("function renderSoMayTinh"), home.indexOf("/**\n * Một dòng \"Chuyến đón hôm nay\""));
  assert.match(so, /the\.hidden = !coOSoCuaToi\(staff\) \|\| trangChuQuanTri\(staff\);/);
  const dt = home.slice(home.indexOf("function renderSoDienThoai"), home.indexOf("const LOI_SO_LIEU"));
  assert.match(dt, /if \(trangChuQuanTri\(staff\)\) \{\s*\/\/[^\n]*\n\s*replaceChildren\(byId\("dash-so"\)\);\s*byId\("dash-so"\)\.hidden = true;\s*return;/);
  const lu = home.slice(home.indexOf("function veLuoi"), home.indexOf("/** Thẻ \"Lối tắt\" máy tính"));
  assert.ok(lu.indexOf("luoiTrangChu = luoi;") < lu.indexOf("if (trangChuQuanTri(staff))"), "vẫn giữ bảng ô (napHuyHieu đọc nhóm) trước khi ẩn lưới");
  assert.match(lu, /if \(trangChuQuanTri\(staff\)\) \{[\s\S]*?nav\.hidden = true;\s*return;/);
  assert.match(home, /document\.body\.classList\.toggle\("trang-chu-quan-tri", trangChuQuanTri\(staff\)\);/);
  assert.match(css, /\nbody\.trang-chu-quan-tri \.dash-dang-cho \{ display: flex; \}/);
  assert.match(css, /\n\.dash-dang-cho \{ display: none; \}|\.dash-loi-tat, \.dash-dang-cho \{ display: none; \}/, "người khác: điện thoại vẫn không có «Đang chờ bạn»");
});
