// Bài NỐI DÂY của màn Chi tiết đơn, lô 2 kế hoạch docs/superpowers/plans/2026-12-05-kho-chu-de-va-bon-man-thi-diem.md (Task 10; bản khảo sát chiTietDon,
// mã thay đổi gọi là CT-n): canh các điểm bố cục mà kịch bản Chrome không chạy trong `npm test`. Khớp mẫu chữ trong mã giao diện — đổi cấu trúc thì bài đỏ để
// người sửa đọc lại kế hoạch. Màn có tiền: lô này chỉ đổi cách bày, không đổi phép tính hay lệnh gửi máy chủ; luật thuần có bài riêng (src/shared/order-view.test.ts).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const doc = (tep: string): string => readFileSync(new URL(`../${tep}`, import.meta.url), "utf8");
const don = doc("web/order.ts");
const css = doc("public/app.css");

test("CT-1: bỏ dải tóm tắt nền xanh đậm; dòng đầu trang nền sáng dựng bằng dauTrang của khung — huy hiệu, ngày đi · giờ đón, số khách viết đủ chữ, dòng «Lập … bởi … · Xác nhận …»", () => {
  assert.doesNotMatch(don, /summaryBand|order-summary-band/, "không còn dải tóm tắt");
  assert.doesNotMatch(css, /\.order-summary-band/, "luật kiểu của dải đã gỡ");
  const dau = don.slice(don.indexOf("function dauDon("), don.indexOf("function badgeTrangThai("));
  assert.ok(dau.length > 0, "có hàm dựng dòng đầu trang dauDon, đứng trước badgeTrangThai");
  assert.match(dau, /dauTrang\(\s*\{ "data-khoi": "dau-don" \}/, "dòng đầu trang là thành phần dauTrang của khung, có dấu data-khoi cho kịch bản kiểm");
  assert.match(dau, /badgeTrangThai\(order\)/, "huy hiệu trạng thái dùng lại hàm cũ");
  assert.match(dau, /order\.services\[0\]/, "ngày đi lấy từ dịch vụ đầu (tripRows bỏ dòng «Khởi hành» trùng ngày nên ngày phải còn ở đầu trang)");
  assert.match(dau, /"Chưa có ngày khởi hành"/);
  assert.match(dau, /soKhachDon\(order\.services\)/, "số khách cộng mọi dịch vụ, viết đủ chữ — luật thuần soKhachDon");
  assert.match(dau, /anChiTiet\("staffName"\) \? `Lập \$\{dateTime\(order\.createdAt\)\}` : `Lập \$\{dateTime\(order\.createdAt\)\} bởi \$\{order\.staffName\}`/, "tên người lập vẫn theo chính sách ẩn hiển thị (ADR-0195)");
  assert.match(dau, /order\.confirmedAt && ` · Xác nhận \$\{dateTime\(order\.confirmedAt\)\}`/, "giữ «· Xác nhận …»");
  assert.doesNotMatch(dau, /vnd\(|tien\b|tien\?\./, "tiền không lên đầu trang: mọi số tiền đã có ở khối Thanh toán");
  assert.equal(don.split("`Lập ${dateTime(order.createdAt)}`").length - 1, 1, "dòng «Lập …» chỉ dựng một nơi (đã dời lên đầu trang, không còn đoạn riêng)");
  assert.match(don, /h\("header", \{ class: "detail-head gop" \}, h\("h1", null, order\.orderCode\)\),\n\s*dauDon\(order\),/, "h1 (ẩn khỏi mắt) giữ nguyên, dòng đầu trang đứng ngay sau");
});

test("CT-4: vùng nội dung từ 560 dòng đầu trang đứng TRÊN thanh việc (thanh việc mang order -1 của phần khung); điện thoại giữ thứ tự trong mã", () => {
  assert.match(css, /@container trang \(min-width: 560px\) \{ #order > \.dau-trang \{ order: -2; \} \}/);
});

test("CT-2: «⋯» cuối thanh việc gom «Sửa số khách dịch vụ», «Huỷ đơn», «Xoá» qua nutViecDong (web/viec-dong.ts); mỗi nút giữ điều kiện cũ và vẫn dựng bằng h(\"button\") trong web/order.ts", () => {
  assert.match(don, /import \{ nutViecDong \} from "\.\/viec-dong";/, "dùng thành phần chung của Task 7, không nhập thẳng catalog-kiem-ve.ts");
  assert.match(don, /nutViecDong\(order\.orderCode, \[coNutSuaSoKhach && nguonSoKhach \? nutSuaSoKhach\(order, nguonSoKhach\) : null, huyDuoc \? nutHuyDon\(\) : null, giaoDonHuy, xoa\]\)/, "thứ tự trong «⋯»: Sửa số khách, Huỷ đơn, Chọn Hướng dẫn viên (chỉ đơn huỷ chưa có ai — ADR-0030 S20-5 giao được cả đơn huỷ), Xoá");
  // MỘT điều kiện cho nút sửa số khách trong «⋯» và câu khoá chỉ đường tới nó (từ 26/12/2026 chỉ còn MỘT câu chỉ đường, câu cho Kế toán / Quản trị thôi nhắc lại): Đối tác có đơn đã mở vé không có
  // nút, nên câu không được bảo «bấm ⋯ rồi chọn …» (phiên điều phối 05/12, sau khi câu đổi sang chỉ đường tới «⋯»).
  assert.match(don, /const coNutSuaSoKhach = nguonSoKhach !== null && !coVeDaMo;/);
  assert.match(don, /cauKhoaXacNhan\(coNutSuaSoKhach\)/);
  assert.match(don, /khongQuyenSuaText\(\{ ownerName: order\.staffName, status: order\.status, viewer: staff! \}\)/);
  // Máy quét bảng tham chiếu (ADR-0167) đọc chữ nút ở chính chỗ dựng: ba nút phải còn là h("button", …, "chữ") trong tệp này.
  assert.match(don, /h\("button", \{ type: "button", class: "nut", "data-cap": "phu", "data-action": "sua-so-khach" \}, "Sửa số khách dịch vụ"\)/);
  assert.match(don, /h\("button", \{ type: "button", class: "nut", "data-cap": "nguy-hiem", "data-action": "xoa-don" \}, "Xoá"\)/);
  assert.match(don, /h\("button", \{ type: "button", class: "nut", "data-cap": "loi", "data-action": "cancel-order" \}, "Huỷ đơn"\)/, "«Huỷ đơn» trong «⋯» theo bảng động từ → cấp nút (ADR-0234 Đ4: «Huỷ» là lối chữ)");
  // Câu thay nút (đơn đã mở vé) vẫn hiện ở thanh việc, không giấu vào «⋯».
  assert.match(don, /if \(nguonSoKhach && coVeDaMo\) btns\.push\(h\("p", \{ class: "muted", "data-chan": "sua-so-khach-da-mo-ve" \}, CAU_DON_DA_MO_VE_SUA_KHACH\)\);/);
  assert.match(don, /if \(a\.cancel && coVeDaMo\) btns\.push\(h\("p", \{ class: "muted", "data-chan": "huy-da-mo-ve" \}, CAU_DON_DA_MO_VE\)\);/);
  // Không còn hai bản nút «Huỷ đơn» (đầu trang, cuối trang điện thoại); «Xoá» không còn đứng riêng ở thanh việc.
  assert.doesNotMatch(don, /huyCuoi|huy-cuoi/);
  assert.doesNotMatch(don, /if \(xoa\) btns\.push\(xoa\)/);
  assert.match(don, /if \(btns\.length === 0 && !viecKhac\) actions\.dataset\.chi = "rong";/, "có «⋯» thì thanh việc phải hiện ở điện thoại — không thì Huỷ, Sửa số khách, Xoá mất hẳn ở điện thoại");
  assert.match(don, /replaceChildren\(actions, coAnh \? nutAnh\(true\) : null, \.\.\.btns\.filter\(laNut\), viecKhac, \.\.\.btns\.filter\(\(e\) => !laNut\(e\)\)\);/, "nút chính mép trái, nút phụ ở giữa, «⋯» rồi câu giải thích");
  assert.match(don, /viecKhac\.classList\.add\("day-phai"\);/, "«⋯» mép phải thanh việc từ 560");
  assert.match(don, /viecKhac\.dataset\.action = "viec-khac";/, "chỗ bám cho kịch bản kiểm và cho tiêu điểm");
  // 26/12/2026 (chủ dự án): «⋯» thôi chiếm riêng một hàng ở điện thoại — đứng cùng hàng nút đầu tiên; vẫn không giãn (flex: none).
  assert.match(css, /#actions > \.nut\.hh-viec-khac \{ flex: none; order: -1; \}/);
  assert.match(css, /#actions:not\(\[data-chi="rong"\]\):has\(> \.hh-viec-khac\) \{ flex-flow: row wrap;/);
  assert.match(don, /const focusSoKhach = \(\): void => \(document\.querySelector<HTMLElement>\('\[data-action="sua-so-khach"\]'\) \?\? actions\.querySelector<HTMLElement>\('\[data-action="viec-khac"\]'\)\)\?\.focus\(\);/, "lưu số khách xong, nút đã nằm trong «⋯»: tiêu điểm về «⋯» mới");
});

test("CT-3: «Huỷ đơn» mở bảng trượt chọn lý do — cùng danh sách lý do, cùng lệnh và cùng thân gửi máy chủ; bảng vai dialog nên làm mới theo tin không vẽ đè lý do đang chọn", () => {
  const huy = don.slice(don.indexOf("function nutHuyDon("), don.indexOf("function change("));
  assert.ok(huy.length > 0, "nutHuyDon và bảng huỷ đứng trước change()");
  assert.match(huy, /moBangTruot\(\{ title: "Huỷ đơn này\? Việc huỷ không hoàn tác được\.", body: \[form\], foot: \[giu, nut\]/, "tiêu đề bảng là câu hỏi cũ, không chữ mới");
  assert.doesNotMatch(huy, /vaiTro:/, "vai mặc định dialog: sheetOpen() nhận ra bảng đang mở, lamMoi chỉ báo «Tải lại»");
  assert.match(huy, /luaChonLyDo\(\{ coTheChonCongTy: can\(staff!, "order\.cancel\.classify"\) \}\)/, "nhóm «Công ty huỷ» theo đúng ô máy chủ hỏi");
  assert.match(huy, /h\(\s*"form",\s*\{ "data-khoi": "huy-don" \}/, "kịch bản kiểm tìm form[data-khoi=\"huy-don\"]");
  assert.match(huy, /maxlength: GHI_CHU_HUY_TOI_DA/);
  assert.match(huy, /"Chọn lý do huỷ \(bắt buộc\)"/);
  assert.match(huy, /placeholder: "Ghi rõ lý do \(không nhập số điện thoại\)"/);
  // Màn có tiền: lệnh huỷ giữ nguyên đường và thân gửi máy chủ.
  assert.match(huy, /api<Api\.OrderResponse>\(`\/api\/orders\/\$\{encodeURIComponent\(id!\)\}\/status`, \{\n\s*method: "POST",\n\s*body: chon === "OTHER" \? \{ status: "cancelled", lyDo: chon, ghiChu: ghiChu\.value\.trim\(\) \} : \{ status: "cancelled", lyDo: chon \},\n\s*\}\)/);
  // Thứ ba (đặc tả 2026-12-08-xem-tung-ve-cua-don §8): lệnh huỷ trong chuỗi xoá lẻ của Quản trị hệ thống — thân `thanLenhHuyXoaLe` (cờ nhiều đơn: máy chủ từ chối đơn có tiền).
  assert.equal(don.split("/status`").length - 1, 3, "đúng ba lời gọi đổi trạng thái: Xác nhận đơn (change), Huỷ đơn, huỷ trong chuỗi xoá lẻ");
  assert.match(don, /\/status`, \{ method: "POST", body: thanLenhHuyXoaLe\(lyDo, luot\), giuTrangKhiHetPhien: true \}/);
  assert.match(huy, /bang\.setBusy\(b\)/, "đang gửi thì bảng không đóng được (lỗi máy chủ còn chỗ hiện)");
  // Người kiểm độc lập 05/12 (phát hiện TRUNG 1): nút chốt ở chân bảng, NGOÀI form, nên Enter trong ô «Lý do khác» vẫn gửi form khi nút đã khoá — gửi lệnh huỷ
  // lần hai. Bản cũ không bị vì nút gửi nằm trong form và bị khoá. Cờ `dangGui` chặn ngay đầu `gui()`; chỉ thả khi máy chủ báo lỗi (huỷ xong thì bảng đóng).
  assert.match(huy, /const gui = async \(\): Promise<void> => \{\n\s*if \(dangGui \|\| chon === null/, "gui() chặn lần gửi thứ hai trước mọi việc khác");
  assert.match(huy, /dangGui = true;\n\s*khoa\(true\);/);
  assert.match(huy, /\} catch \(err\) \{\n\s*dangGui = false;/);
  assert.match(huy, /if \(errorBanner\(err\)\.action === "reload_order"\) show\(errorBanner\(err\)\);/, "lỗi cần «Tải lại đơn» thì dải đầu trang còn nút đó khi đóng bảng");
  assert.match(huy, /bang\.close\(false\);\n\s*await load\(\);\n\s*baoSauLenh\("Đã huỷ đơn\.", null, \[r\.dongBoChuyen\]\);/);
  assert.match(huy, /h\("button", \{ type: "button", class: "nut", "data-cap": "nguy-hiem", "data-tong": "nguy-hiem", disabled: true \}, "Huỷ đơn"\)/, "nút chốt đỏ đặc ở chân bảng");
  assert.match(huy, /h\("button", \{ type: "button", class: "nut", "data-cap": "phu" \}, "Không huỷ"\)/);
});

test("CT-5: cột chính theo bản vẽ 1280 — Dịch vụ lên đầu, rồi Khách hàng, Đưa đón (mỗi khối kín hàng — chia đôi làm gãy số điện thoại ở 1280), Hành khách, Phần đối tác, Vé điện tử, Ảnh bàn giao, Lịch sử", () => {
  const hai = don.slice(don.indexOf("\n    haiCot(\n"), don.indexOf("    sendEl,\n  );"));
  assert.ok(hai.length > 0, "tìm thấy lời gọi haiCot của render");
  const thuTu = [
    "renderServices(order, a.locked",
    'tieuDe: "Khách hàng"',
    "khoiDuaDonDon(order, suaChuyen, viecDuaDon, laTaiKhoanDoiTac(staff!))",
    "khoiHanhKhachDon(khachDon",
    'id: "phan-doi-tac"',
    'id: "ve-don"',
    'id: "anh-ban-giao"',
    '"data-khoi": "lich-su"',
    "[tienCard(order)",
  ];
  const so = thuTu.map((mau) => {
    const i = hai.indexOf(mau);
    assert.ok(i >= 0, `thiếu «${mau}» trong haiCot`);
    return i;
  });
  assert.deepEqual([...so].sort((x, y) => x - y), so, `thứ tự khối: ${thuTu.join(" → ")}`);
  // Người chấm giao diện 05/12: ở 1280 (thanh bên + cột phụ) cột chính chỉ ~620px, «Khách hàng | Đưa đón» chia đôi làm số điện thoại khách gãy hai dòng («0902 345 /
  // 678») và khối Đưa đón kéo cao rỗng. Hai khối nay kín hàng, xếp chồng (như trước lô 2), thứ tự giữ: Dịch vụ → Khách hàng → Đưa đón.
  assert.equal(hai.split("luoi(").length - 1, 0, "cột chính không còn lưới chia đôi");
  assert.match(hai, /thuoc: \{ "data-khoi": "khach-hang" \}/, "khối Khách hàng kín hàng");
  assert.match(don, /thuoc: \{ class: "dd-card", "data-khoi": "dua-don" \}/, "khối Đưa đón kín hàng (chữ ký lời gọi khoiDuaDonDon giữ nguyên)");
  assert.doesNotMatch(don, /"data-khoi": "(khach-hang|dua-don)", "data-cot"/);
});

test("CT-6: «Người phụ trách» và «Hướng dẫn viên» sang cột phụ ngay dưới «Thanh toán»; «Phần mềm kế toán» xuống cuối cột phụ", () => {
  // ADR-0295 C7 (chủ dự án 26/12/2026): vị trí giữ nguyên; đơn chưa đánh dấu thì khối chỉ dựng cho người đánh dấu được.
  assert.match(don, /\[tienCard\(order\), \.\.\.phuTrach, nhapKt && \(nhapKt\.coTheGhi \|\| nhapKt\.hienTai\?\.daNhap\) \? khoiNhapKeToan\(order\.id, nhapKt, hangXacNhan\) : null\]/);
  assert.doesNotMatch(don, /\.\.\.phuTrach\) : phuTrach\[0\]/, "hai khối không còn chia lưới ở cột chính");
  assert.doesNotMatch(don, /"handler-card", "data-khoi": "ban-hang-phu-trach", "data-cot": 6|"handler-card", "data-cot": 6/, "bỏ data-cot 6 không còn dùng");
});

test("CT-7: khối Thanh toán — «Nhập khoản thu» đứng trước «QR thanh toán»; dòng dựng QR giữ nguyên điều kiện", () => {
  const tt = don.slice(don.indexOf("function tienCard("), don.indexOf("function hangXacNhan("));
  const ghiThu = tt.indexOf("else nut.push(ghiThu);");
  assert.ok(ghiThu >= 0, "nhánh văn phòng đẩy «Nhập khoản thu» vào thanh nút");
  assert.ok(tt.indexOf("nut.push(nutQr(") > ghiThu, "«QR thanh toán» được đẩy vào thanh nút SAU «Nhập khoản thu»");
  // Người chấm giao diện 05/12 (Nặng): «Tổng cộng» và «Còn lại» cùng in to nên không biết số nào phải thu — nay lô 2 đã bỏ dải tóm tắt, khối này là nơi duy nhất.
  // Chỉ «Còn lại» (hoặc «Khách trả dư») là dòng nhấn mạnh; «Tổng cộng» là dòng thường như Tạm tính, Giảm giá.
  assert.match(tt, /kvSo\("Tổng cộng", vnd\(order\.total\)\)/, "«Tổng cộng» không nhấn mạnh");
  assert.match(tt, /kvSo\("Khách trả dư", `\$\{vnd\(t\.du\)\} — chờ Kế toán hoàn`, "strong"\) : kvSo\("Còn lại", vnd\(t\.conLai\), "strong"\)/, "«Còn lại» là dòng nhấn mạnh");
});

test("CT-8: khối Lịch sử bày hai cột giờ | việc bằng cặp nhãn và giá trị của khung; giữ giờ đủ ngày tháng năm, tên người làm, dòng chi tiết, mục «Số khách qua các lần sửa»", () => {
  const ls = don.slice(don.indexOf("const lichSuGap = taoKhoiGap("), don.indexOf("khoiLichSuSoKhach(dongLichSuHienThi("));
  assert.ok(ls.length > 0);
  assert.match(ls, /cap\(\s*dateTime\(e\.at\),/, "cột giờ: đủ ngày tháng năm (dateTime), không bỏ năm như bản vẽ");
  assert.match(ls, /`\$\{actionLabel\(e\.action\)\}\$\{e\.staffName \? ` · \$\{e\.staffName\}` : ""\}`/, "tên người làm (chỉ Toàn quyền nhận) giữ như cũ");
  assert.match(ls, /e\.detail \? h\("span", \{ class: "o-phu history-detail" \}, e\.detail\) : null/, "dòng chi tiết giữ xuống dòng (history-detail)");
  assert.match(ls, /role: "list"/);
  assert.match(ls, /role: "listitem"/);
  assert.match(don, /khoiLichSuSoKhach\(dongLichSuHienThi\(lichSuSoKhach, vnd\)\)/);
  // Thu gọn (chủ dự án 26/12/2026): đóng sẵn, tên khối là nút mở (khối gập chung: aria-expanded, aria-controls); chỉ ẨN, không bỏ dòng nào; trang tự vẽ lại thì giữ trạng thái.
  assert.match(don, /let lichSuMo = false;/);
  assert.match(don, /mo: lichSuMo,\n\s*khiDoi: \(mo\) => \{ lichSuMo = mo; \},/);
  assert.match(don, /history\.length\n\s*\? khoiKhung\(\n\s*\{ tieuDe: lichSuGap\.nut, thuoc: \{ "data-khoi": "lich-su", class: "ls-gap" \} \},\n\s*lichSuGap\.than,/);
});

test("CT-9: khối Hành khách — «x/y khách đã có tên» lên đầu khối, cạnh tên khối (tên khối vẫn là «Hành khách»)", () => {
  const hk = don.slice(don.indexOf("function khoiHanhKhachDon("), don.indexOf("async function layDiemChon("));
  assert.ok(hk.length > 0);
  assert.match(hk, /tieuDe: "Hành khách"/);
  assert.match(hk, /\.querySelector\("\.khoi-dau"\)\?\.append\(dem\)/, "số đếm đứng trong đầu khối, sau h2");
  assert.match(hk, /"khách đã có tên"/, "giữ chữ sẵn có");
  assert.doesNotMatch(css, /\.khoi\.hk-card-don > \.hk-dem/, "luật lề của số đếm khi còn là con trực tiếp của khối đã gỡ");
});
