// Bài nối dây cho bố cục trang đơn của tài khoản Đối tác (nhập một phần PR 10, PR 11 của kho nhóm Tdbooking; chỉnh theo lời chủ dự án 26/12/2026:
// «b- ẩn hoa hồng … Thứ tự nên là để Thanh toán ở dưới cùng», «Đổi nút thành " Quét QR thanh toán" và đặt nút này ngay cạnh nội dung công nợ»).
// Điều quan trọng nhất bài này giữ: khối «Thanh toán» của Đối tác KHÔNG bị ẩn hay gỡ, và nút phiếu công nợ không bao giờ mất (ADR-0271 Đ2).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const doc = (tep: string): string => readFileSync(new URL(`../${tep}`, import.meta.url), "utf8");
const don = doc("web/order.ts");
const hopAnh = doc("web/confirmation-dialog.ts");
const thanHam = (ten: string): string => {
  const dau = don.indexOf(`function ${ten}(`);
  assert.notEqual(dau, -1, `không thấy hàm ${ten}`);
  return don.slice(dau, don.indexOf("\n}\n", dau));
};

test("bố cục Đối tác: chỉ chạy cho tài khoản Đối tác; «Vé điện tử» lên đầu cột phụ; «Hành khách» rồi «Thanh toán» xuống cuối cột chính, ngay trên «Lịch sử»", () => {
  assert.match(don, /if \(laTaiKhoanDoiTac\(staff!\)\) boTriChoDoiTac\(\);/);
  const than = thanHam("boTriChoDoiTac");
  assert.match(than, /root\.querySelector<HTMLElement>\("\.cot-phu"\)\?\.prepend\(veDon\)/);
  assert.match(than, /const xuongCuoi = \[root\.querySelector<HTMLElement>\('\[data-khoi="hanh-khach"\]'\), root\.querySelector<HTMLElement>\('\[data-khoi="thanh-toan"\]'\)\]/);
  assert.match(than, /if \(lichSu\) lichSu\.before\(\.\.\.xuongCuoi\);\n\s*else cotChinh\?\.append\(\.\.\.xuongCuoi\);/);
});

test("bố cục Đối tác chỉ DỜI khối «Thanh toán»: không ẩn, không gỡ", () => {
  const than = thanHam("boTriChoDoiTac");
  assert.doesNotMatch(than, /hidden/);
  assert.doesNotMatch(than, /\.remove\(\)/);
  assert.doesNotMatch(than, /replaceChildren|replaceWith/);
  assert.doesNotMatch(than, /style|display|classList|setAttribute|toggleAttribute/, "hàm chỉ dời khối: không đụng kiểu, lớp hay thuộc tính của khối nào");
});

test("tài khoản Đối tác không còn khối «Hoa hồng của bạn» ở trang đơn; văn phòng giữ «Phần đối tác»", () => {
  // ADR-0295 C1 (chủ dự án 26/12/2026): thêm điều kiện xem được phần thương mại của MỌI đơn ⇒ Hướng dẫn viên, Thực tập cũng không có khối.
  assert.match(don, /can\(staff!, "order\.terms\.view"\) && !laTaiKhoanDoiTac\(staff!\) && coXemPhanDoiTac\(staff!, order\) \? h\("section", \{ class: "khoi pdt", id: "phan-doi-tac", hidden: true \}\) : null/);
});

test("nút phiếu công nợ: tên theo nợ («Quét QR thanh toán» / «Xem phiếu công nợ»), Kế toán thuần «Phiếu công nợ»; với Đối tác đứng ngay dưới dòng công nợ; đơn không có dòng đó thì ở cuối thẻ — không bao giờ mất", () => {
  // ADR-0295 D1 (chủ dự án 26/12/2026, 27/12/2026): còn nợ «Quét QR thanh toán», hết nợ «Xem phiếu công nợ» cho Đối tác, Bán hàng, Quản lý bán hàng, Quản trị; Kế toán thuần giữ «Phiếu công nợ» (thay ADR-0294 Đ3).
  assert.match(don, /const btn = keToanThuan\(staff!\)\n\s*\? h\("button", \{ type: "button", class: "nut", "data-cap": "phu", "data-action": "cong-no-dai-ly" \}, "Phiếu công nợ"\)\n\s*: hetNo\n\s*\? h\("button", \{ type: "button", class: "nut", "data-cap": "phu", "data-action": "cong-no-dai-ly" \}, "Xem phiếu công nợ"\)\n\s*: h\("button", \{ type: "button", class: "nut", "data-cap": "phu", "data-action": "cong-no-dai-ly" \}, "Quét QR thanh toán"\);/);
  // «hết nợ» lấy từ số máy chủ gửi; chưa đọc được số ⇒ không coi là hết nợ
  assert.match(don, /const cn = nutCongNo\(order, noDoiTac != null && noDoiTac\.no <= 0\);/);
  assert.match(doc("web/orders.ts"), /if \(n && n\.no <= 0\) phieu\?\.replaceChildren\("Xem phiếu công nợ"\);/);
  // hai nhánh dựng dòng công nợ (đơn theo cách ghi sổ mới và đơn luật công nợ cũ) đều ghi lại vị trí ngay sau dòng
  assert.equal((don.match(/"data-khoi": "no-doi-tac" \} \}\)\);\n\s*sauNoDoiTac = rows\.length;/g) ?? []).length, 2);
  // chèn «Nhập khoản thu» phía trên thì vị trí dời theo
  assert.match(don, /rows\.splice\(sauConLai, 0, ghiThu\); if \(sauNoDoiTac >= sauConLai\) sauNoDoiTac \+= 1; \}/);
  assert.match(don, /if \(sauNoDoiTac >= 0\) \{ rows\.splice\(sauNoDoiTac, 0, choCongNo\); choCongNo = null; \}/);
  // `choCongNo` chỉ bị gán null ở ĐÚNG một chỗ: ngay sau khi đã chèn vào hàng — thêm một lệnh nữa là mất nút ở đơn không có dòng công nợ
  assert.equal((don.match(/choCongNo = null/g) ?? []).length, 1);
  assert.equal((don.match(/\bchoCongNo\b/g) ?? []).length, 5, "khai, gán, chèn, xoá sau chèn, dựng cuối thẻ — không thêm chỗ đọc ghi nào khác");
  // không có dòng công nợ ⇒ `choCongNo` còn nguyên và được dựng ở cuối thẻ
  assert.match(don, /nut\.length \? thanhNut\(null, \.\.\.nut\) : null,\n\s*choCongNo,\n\s*\);/);
  assert.match(doc("public/orders.html"), /data-action="cong-no-dai-ly" href="\/order\?phieu=1&amp;id=">Quét QR thanh toán<\/a>/);
});

test("các mốc mà hàm dời khối dựa vào còn trong trang đơn", () => {
  for (const moc of ['id: "ve-don"', '"data-khoi": "hanh-khach"', '"data-khoi": "lich-su"', '"data-khoi": "thanh-toan"']) assert.ok(don.includes(moc), `thiếu mốc ${moc}`);
  assert.match(doc("web/khung.ts"), /class: "cot-chinh"[^]*class: "cot-phu"/);
});

test("nút «Đóng» ở hộp «Ảnh gửi khách» (mọi vai) và ở «Phiếu công nợ với Tour Đảo» (Đối tác): nút phụ, chỉ đóng hộp", () => {
  // ADR-0295 F1 (chủ dự án 27/12/2026: «có luôn nút Đóng biên lai sau khi mở»): hộp «Ảnh gửi khách» có nút cho MỌI vai; phiếu công nợ giữ như cũ.
  assert.match(hopAnh, /const dongDuoi = h\("button", \{ type: "button", class: "nut confirm-close", "data-cap": "phu", "data-rong": "day" \}, "Đóng"\);/);
  assert.match(hopAnh, /dongDuoi\.addEventListener\("click", \(\) => close\(\)\)/);
  assert.match(hopAnh, /h\("div", \{ class: "sheet-foot confirm-foot" \}, noteSlot, downloadEl, shareSlot, dongDuoi\)/);
  assert.match(don, /laTaiKhoanDoiTac\(staff!\) \? h\("button", \{ type: "button", class: "nut", "data-cap": "phu", "data-action": "phieu-dong" \}, "Đóng"\) : null/);
  assert.match(don, /nutDong\?\.addEventListener\("click", \(\) => bang\.close\(\)\)/);
});

test("ADR-0289 Đ6: đơn chưa xác nhận của Đối tác — thẻ Thanh toán có số dự kiến trả Công ty, số do máy chủ tính, tên dùng lại, không hiện hoa hồng", () => {
  assert.match(don, /const duKienTra = laDoiTac && order\.status === "draft" && !chiCanThu && coXemPhanDoiTac\(staff!, order\) \? h\("div", \{ "data-khoi": "du-kien-tra-cong-ty", hidden: true \}\) : null;/);
  assert.match(thanHam("tienCard"), /\n {4}duKienTra,\n/, "khung nằm trong thẻ");
  assert.match(thanHam("render"), /if \(duKienTra\) void napDuKienTraCongTy\(order, duKienTra\);/, "khung được điền sau khi dựng");
  const than = thanHam("napDuKienTraCongTy");
  assert.match(than, /api<Api\.ThuongMaiResponse>\(`\/api\/orders\/\$\{encodeURIComponent\(order\.id\)\}\/thuong-mai`\)/);
  assert.match(than, /if \(!\("doiTac" in r\) \|\| !host\.isConnected\) return;/);
  assert.match(than, /const tongGia = chuTongGiaDaiLy\(d\.tong, d\.dong, vnd\);/);
  assert.match(than, /hienPhiBenDat\(order\) \? \[kvSo\("Tổng giá đại lý", tongGia\), kvSo\(TEN_PHI_DUA_DON, vnd\(d\.phiDon\)\), chinh\(NHAN_TRA_CONG_TY, chuTraCongTy\(d, vnd\)\)\] : \[chinh\("Tổng giá đại lý", tongGia\)\]/);
  assert.match(than, /removeAttribute\("data-nhan-manh"\)/, "cả thẻ chỉ một dòng nhấn mạnh: số đối tác trả Công ty");
  assert.doesNotMatch(than, /hoaHong|Hoa hồng/, "khung này không hiện hoa hồng");
  assert.doesNotMatch(than, /[-+*] *d\.|Math\./, "trình duyệt không tự cộng trừ số nào");
  assert.match(than, /err instanceof ApiError && err\.status === 404/);
});
