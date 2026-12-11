// Nối dây GIAO DIỆN của trục «Điểm đến» (ADR-0253, Task 5): lưới VĂN BẢN rẻ cho các trang không chạy được trong node:test (khuôn src/dua-don-nhom-giao-dien.test.ts).
// Hành vi thuần do src/shared/diem-den.test.ts (ba bộ dữ liệu: một điểm đến; hai mà một tắt; hai đang bật), src/shared/chon-nhanh.test.ts, src/shared/xe-dang-chay-man.test.ts
// canh; ô và bộ lọc dùng chung do src/o-diem-den-web.test.ts (DOM giả) canh; cổng thật ở máy chủ do bài route của Task 1–4 canh. Bài này bắt «mất dây»: một màn tự
// quyết hiện / ẩn không qua hai hàm thuần, quên gửi khoá, quên lọc. Chạy Chrome thật là việc của Task 6.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const ROOT = new URL("../", import.meta.url).pathname;
const doc = (rel: string): string => readFileSync(`${ROOT}${rel}`, "utf8");
const boChuThich = (s: string): string => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`\\])\/\/[^\n]*/g, "$1");
const ma = (rel: string): string => boChuThich(doc(rel));

const TEP = ["web/diem-den.ts", "web/o-diem-den.ts", "web/diem-den-nho.ts", "web/diem-den-tai.ts", "web/don-diem-den.ts", "web/orders.ts", "web/order.ts", "web/order-form.ts",
  "web/catalog.ts", "web/locations.ts", "web/dieu-phoi.ts", "web/chuyen-sua.ts", "web/chuyen.ts", "web/viec-cua-toi.ts"] as const;

test("không innerHTML; không màn nào tự so số lượng điểm đến (hiện / ẩn CHỈ qua hienBoLocDiemDen / diemDenChonDuoc — gồm oDiemDenForm, diemDenLoc, diemDenTaoChuyen dựng trên hai hàm đó)", () => {
  for (const f of TEP) {
    const s = ma(f);
    assert.doesNotMatch(s, /innerHTML|outerHTML|insertAdjacentHTML/, f);
    assert.doesNotMatch(s, /(dsDD|diemDen|dd\.chon)\.length\s*(>=|>|===|<)\s*[0-9]/, `${f}: tự đếm điểm đến`);
    assert.doesNotMatch(s, /filter\(\(d\) => d\.dangBat\)/, `${f}: tự lọc điểm đến đang bật — dùng diemDenChonDuoc / oDiemDenForm`);
  }
});

test("nhớ lựa chọn: MỘT khoá localStorage ở web/diem-den-nho.ts (khuôn tu-cach-nho, bọc try/catch); không màn nào tự đọc / ghi khoá đó", () => {
  const nho = ma("web/diem-den-nho.ts");
  assert.match(nho, /const KHOA = "tourdao\.diemDenCuoi"/);
  assert.equal((nho.match(/try \{/g) ?? []).length, 2);
  for (const f of TEP.filter((x) => x !== "web/diem-den-nho.ts")) assert.doesNotMatch(ma(f), /tourdao\.diemDenCuoi/, f);
  for (const f of ["web/orders.ts", "web/don-diem-den.ts", "web/order-form.ts", "web/catalog.ts", "web/dieu-phoi.ts", "web/chuyen-sua.ts", "web/viec-cua-toi.ts"]) {
    assert.match(ma(f === "web/orders.ts" ? "web/don-diem-den.ts" : f), /docDiemDen\(\)/, `${f} đọc lựa chọn đã nhớ`);
  }
});

test("danh sách đơn: ô «Điểm đến» ở tệp PHỤ ngoài gói trang (public/orders.html nạp /js/don-diem-den.js SAU /js/orders.js); trang nhận `dd-loc`, gắn nhãn khi có từ hai, «Xoá lọc» giữ điểm đến; ô lọc dịch vụ gọi for-order «tat-ca»", () => {
  const html = doc("public/orders.html");
  assert.ok(html.indexOf('src="/js/orders.js"') < html.indexOf('src="/js/don-diem-den.js"') && html.includes('src="/js/don-diem-den.js"'));
  const phu = ma("web/don-diem-den.ts");
  assert.match(phu, /diemDenLoc\(ds, docDiemDen\(\)\)/);
  assert.match(phu, /boLocDiemDen\(\{ id: "loc-diem-den"/);
  assert.match(phu, /if \(o\) \{[\s\S]*?getElementById\("loc-mo"\)\?\.before\(o\);[\s\S]*?bao\(giaTri\);/, "một điểm đến ⇒ không dựng, không báo (trang y như trước)");
  const s = ma("web/orders.ts");
  assert.match(s, /addEventListener\("dd-loc"/);
  assert.match(s, /diemDen: null \}/, "không lấy điểm đến từ bộ lọc nhớ riêng");
  assert.match(s, /if \(hienDD\) el\.querySelector\("\.order-row-when"\)\?\.append\(h\("i", null, o\.diemDen\.ten\)\)/);
  assert.match(s, /loc = \{ \.\.\.moi, diemDen: loc\.diemDen \}/);
  assert.match(s, /"\/api\/catalog\/for-order\?diemDen=tat-ca"/);
  assert.doesNotMatch(s, /o-diem-den|diem-den-tai/, "gói trang Đơn hàng không kéo ô dùng chung (trần dung lượng)");
});

test("trang đơn: nhãn điểm đến ở đầu trang chỉ khi hienBoLocDiemDen", () => {
  const s = ma("web/order.ts");
  assert.match(s, /hienDiemDen = hienBoLocDiemDen\(await layDiemDenTrang\)/);
  assert.match(s, /hienDiemDen \? h\("span", \{ class: "o-phu", "data-o": "diem-den" \}, order\.diemDen\.ten\) : null/);
});

test("form đặt đơn: ô ở đầu theo oDiemDenForm (đơn mới: lựa chọn nhớ; sửa nháp: điểm đến của đơn); thân mang diemDen chỉ khi ô hiện; đổi khi có dịch vụ ⇒ doiDiemDenForm; danh mục theo thamSoDiemDen; bản chụp khôi phục điểm đến TRƯỚC thẻ", () => {
  const s = ma("web/order-form.ts");
  assert.match(s, /dd = oDiemDenForm\(await layDiemDen\(\), \{ nho: docDiemDen\(\), cuaDon \}\)/);
  assert.match(s, /const cuaDon = donDau \? await donDau\.then\(\(r\) => r\.order\.diemDen\.ma/);
  assert.match(s, /\.\.\.\(dd\.hien \? \{ diemDen: dd\.giaTri \} : \{\}\)/);
  assert.match(s, /return \{ services, tuCach, \.\.\.\(diemDen \? \{ diemDen \} : \{\}\) \};/, "tính thử hoa hồng mang điểm đến (máy chủ kiểm cùng luật)");
  assert.match(s, /doiDiemDenForm\(\{ hienTai: dd\.giaTri, moi, soDichVu: entries\.filter\(\(e\) => e\.draft\.kind === "catalog"\)\.length \}\)/);
  assert.match(s, /o\.value = kq\.giaTri;/, "từ chối đổi ⇒ ô quay về giá trị cũ");
  assert.match(s, /\/api\/catalog\/for-order\$\{thamSoDiemDen\(dd\.giaTri, dd\.macDinh\)\}/);
  assert.match(s, /thamSoDiemDen\(dd\.giaTri, dd\.macDinh\) \? await api<Api\.CatalogPublicResponse>\(urlDanhMuc\(\)\) : await layDanhMuc\(\)/, "mặc định ⇒ dùng lời gọi sớm y như trước");
  assert.match(s, /if \(!dd\.hien\) return;/, "ô ẩn ⇒ không dựng gì");
  assert.match(s, /async function apBanChup[\s\S]*?await doiDiemDen\(t\.diemDen\);[\s\S]*?napThe\(g\.dv/);
  assert.match(s, /diem = uuTienDiemDen\(diemTho\.diem, dd\.giaTri\);\n  diemNhanh = diemChonNhanh\(diemTho\.ds, dd\.giaTri\);/, "gợi ý nơi đón, «Chọn nhanh» xếp theo điểm đến của đơn");
  assert.match(ma("web/khoi-dua-don.ts"), /diemDen\?: string;/);
});

test("danh mục, form nhóm, form địa điểm: ô «Điểm đến» chỉ khi hienBoLocDiemDen; ô đánh dấu «Nhóm thuê xe»; dòng nhắc «Chưa phân loại» khi có từ hai; bộ lọc dùng chung", () => {
  const c = ma("web/catalog.ts");
  assert.match(c, /const oDD = hienBoLocDiemDen\(dsDD\) \? chonDiemDen\(/);
  assert.match(c, /h\("label", \{ class: "check" \}, oThueXe, "Nhóm thuê xe"\)/);
  assert.match(c, /laNhomThueXe/);
  assert.match(c, /hai && chuaPhanLoai > 0/);
  assert.match(c, /boLocDiemDen\(\{ id: "nhom-loc-diem-den"/);
  assert.match(c, /return !locDD \|\| it\.diemDen === locDD;/);
  const l = ma("web/locations.ts");
  assert.match(l, /hienBoLocDiemDen\(dsDD\) \? chonDiemDen\(/);
  assert.match(l, /\.\.\.\(dd \? \{ diemDen: dd\.value \} : \{\}\)/);
});

test("điều phối, sửa chuyến: tạo chuyến theo diemDenTaoChuyen (đang lọc ⇒ gửi mã; «Mọi điểm đến» ⇒ bắt chọn); bộ lọc chung lọc cột «Chưa xếp» và dòng thời gian; «Bỏ lọc» giữ điểm đến", () => {
  const d = ma("web/dieu-phoi.ts");
  assert.match(d, /const tc = diemDenTaoChuyen\(dsDD, boLoc\.diemDen\);/);
  assert.match(d, /\.\.\.\(diemDen \? \{ diemDen \} : \{\}\)/);
  assert.match(d, /dd: selDD && !diemDen \? \["Chọn điểm đến\."\] : \[\]/);
  assert.match(d, /boLoc = \{ \.\.\.LOC_TRONG, diemDen: boLoc\.diemDen \}/);
  assert.match(d, /c\.diemDen === boLoc\.diemDen/);
  assert.match(d, /if \(oDD\) byId\("dp-ngay-nhan"\)\.closest\("\.hang"\)!\.after\(oDD\)/);
  const cs = ma("web/chuyen-sua.ts");
  assert.match(cs, /diemDenTaoChuyen\(dsDD, diemDenLoc\(dsDD, docDiemDen\(\)\)\)/);
  assert.match(cs, /\.\.\.\(selDD \? \{ diemDen \} : \{\}\)/);
  assert.match(cs, /chuyen \? \[\] : await layDiemDen\(\)/, "sửa chuyến: không ô điểm đến (Đ2.4: không sửa)");
  const ch = ma("web/chuyen.ts");
  assert.match(ch, /chonThemDiem\(await api<LichChungResponse>\(`\/api\/van-chuyen\/lich\?ngay=\$\{c\.ngayChay\}`\), c\.diemDen\)/);
  assert.match(ch, /x\.chuyen\.diemDen === c\.diemDen/);
});

test("«Chờ nhận», «Đơn của tôi»: một bộ lọc chung; vắng điểm đến ⇒ lời gọi y như trước; tài xế (cuoc, tai-xe) không có bộ lọc", () => {
  const v = ma("web/viec-cua-toi.ts");
  assert.match(v, /const qDD = \(\): string => \(diemDen \? `\?diemDen=\$\{diemDen\}` : ""\)/);
  assert.match(v, /`\/api\/orders\/pool\$\{qDD\(\)\}`/);
  assert.match(v, /`\/api\/dispatch\/mine\$\{qDD\(\)\}`/);
  for (const f of ["web/cuoc.ts", "web/tai-xe.ts", "web/cuoc-chuyen.ts"]) assert.doesNotMatch(ma(f), /diem-den|diemDen/i, f);
});

test("màn «Điểm đến»: lối vào và trang cùng hàm moTrang (ô settings.ops); «Thêm điểm đến»; dòng mặc định nhãn «Mặc định» và KHÔNG nút tắt; hai ô «Dòng thương hiệu», «Khẩu hiệu»", () => {
  const s = ma("web/diem-den.ts");
  assert.match(s, /if \(!moTrang\("diemDen", staff\)\) return showError/);
  assert.match(s, /"Thêm điểm đến"/);
  assert.match(s, /const batTat = d\.macDinh\s*\? null/);
  assert.match(s, /icon\("check", 14\), "Mặc định"/);
  assert.match(s, /truong\("Dòng thương hiệu", dong\), truong\("Khẩu hiệu", khau\)/);
  const m = ma("src/shared/muc-giao-dien.ts");
  assert.match(m, /diemDen: \{ duong: "\/diem-den", hien: veCaiDat, moTrang: veCaiDat \}/);
  assert.match(m, /const veCaiDat = ve\("settings\.ops"\)/);
});

test("form đặt đơn: ô «Điểm đến» gắn sau THANH BƯỚC, không tìm lại chỗ giữ `#buoc-slot` (thanh bước đã thay chỗ giữ lúc nạp trang — tìm lại ném lỗi, form hỏng khi có từ hai điểm đến; kịch bản Chrome 9/12 bắt)", () => {
  const s = ma("web/order-form.ts");
  assert.equal(s.match(/byId\("buoc-slot"\)/g)?.length, 1, "chỉ một lần tìm `#buoc-slot` — lần thay bằng thanh bước");
  assert.match(s, /thanhBuoc\.root\.after\(h\("div", \{ id: "o-diem-den-khoi"/);
});
