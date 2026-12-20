import assert from "node:assert/strict";
import { test } from "node:test";
import { cauConLai, cauTomTatViec, coOSoCuaToi, KHOA_PHAM_VI, nguonCanTai, soTuKetQua, soXemLai, trangChuQuanTri, viecCuaBan } from "./viec-cua-ban.ts";
import { PHAM_VI_O_TRANG_CHU } from "./pham-vi-so.ts";
import { PERMISSION_CODES, seesAllOrders } from "./permissions.ts";
import type { PermissionCode } from "./permissions.ts";

const who = (...permissions: PermissionCode[]) => ({ id: "x", permissions });
const day = { nhap: 3, conThieu: { count: 5, total: 18_400_000 }, chuaPhuTrach: 2, chuyenHomNay: 4, xemLai: 3, dieuChinh: 2, gopY: 4 };

test("Bán hàng: nhap · conThieu · chuaPhuTrach · chuyenHomNay, không thẻ của Kế toán/Quản trị", () => {
  assert.deepEqual(viecCuaBan(who("SALES"), day).the.map((t) => t.khoa), ["nhap", "conThieu", "chuaPhuTrach", "chuyenHomNay"]);
});
// Bản đồ thật: Kế toán giữ ledger.adjust.approve (any) nhưng không order.create / admin.manage ⇒ không có chuaPhuTrach.
// Thẻ cọc bị bỏ khỏi đợt 1 (chưa có trang cọc), nên Kế toán còn bốn thẻ này.
test("Kế toán: dieuChinh · nhap · conThieu · chuyenHomNay, không chuaPhuTrach", () => {
  assert.deepEqual(viecCuaBan(who("ACCOUNTING"), day).the.map((t) => t.khoa), ["dieuChinh", "nhap", "conThieu", "chuyenHomNay"]);
});
// Chủ 28/10: hai ô «Của tôi» (Doanh thu của tôi, Đơn nháp) chỉ đếm đơn do chính người xem lập — ai không lập được đơn thì luôn 0, nên ẩn.
test("coOSoCuaToi: chỉ người lập được đơn mới có ô «Doanh thu của tôi» và «Đơn nháp»", () => {
  for (const p of ["ACCOUNTING", "FIELD"] as const) assert.equal(coOSoCuaToi(who(p)), false, p);
  for (const p of ["SALES", "ADMIN", "SUPER_ADMIN", "INTERN", "PARTNER"] as const) assert.equal(coOSoCuaToi(who(p)), true, p);
  assert.equal(coOSoCuaToi(who("ACCOUNTING", "SALES")), true, "Kế toán kiêm Bán hàng lập được đơn");
});
// Đặc tả §9.3: bốn thẻ Quản trị đợt 1 = Cần xem lại · Đơn nháp · Chưa phụ trách · Chuyến hôm nay (dieuChinh, conThieu xếp sau).
test("Quản trị: đúng bốn thẻ xemLai · nhap · chuaPhuTrach · chuyenHomNay; không Góp ý", () => {
  const r = viecCuaBan(who("ADMIN"), day);
  assert.deepEqual(r.the.map((t) => t.khoa), ["xemLai", "nhap", "chuaPhuTrach", "chuyenHomNay"]);
  assert.equal(r.conLai, 2);
});
test("Toàn quyền: cùng bốn thẻ đầu; Góp ý (nếu có) xếp sau dieuChinh/conThieu", () => {
  const r = viecCuaBan(who("ADMIN", "SUPER_ADMIN"), day);
  assert.deepEqual(r.the.map((t) => t.khoa), ["xemLai", "nhap", "chuaPhuTrach", "chuyenHomNay"]);
  assert.deepEqual(nguonCanTai(who("ADMIN", "SUPER_ADMIN")).slice(-3), ["dieuChinh", "conThieu", "gopY"]);
});
test("Toàn quyền có thể có thẻ Góp ý khi còn chỗ; thẻ thứ 5 trở đi tính vào conLai", () => {
  const r = viecCuaBan(who("ADMIN", "SUPER_ADMIN"), day);
  assert.equal(r.the.length, 4);
  assert.ok(r.conLai >= 1);
});
test("số 0 thì không có thẻ; nguồn lỗi (null) thì GIỮ thẻ với so = null", () => {
  const r = viecCuaBan(who("SALES"), { ...day, nhap: 0, conThieu: null });
  assert.ok(!r.the.some((t) => t.khoa === "nhap"));
  assert.equal(r.the.find((t) => t.khoa === "conThieu")?.so, null);
});
test("không việc nào → danh sách rỗng, conLai 0", () => {
  assert.deepEqual(viecCuaBan(who("SALES"), { nhap: 0, conThieu: { count: 0, total: 0 }, chuaPhuTrach: 0, chuyenHomNay: 0 }), { the: [], conLai: 0, conLaiThe: [] });
});
test("nguồn chưa tải (khoá vắng) thì không có thẻ, không phải thẻ 0", () => {
  assert.deepEqual(viecCuaBan(who("SALES"), {}).the, []);
});
test("chỉ thẻ 'nhap' của Quản trị là nút chốt (san hô); Bán hàng không có thẻ chốt", () => {
  assert.equal(viecCuaBan(who("SALES"), day).the.filter((t) => t.chot).length, 0);
  const the = viecCuaBan(who("ADMIN"), day).the;
  assert.equal(the.filter((t) => t.chot).length, 1);
  assert.equal(the.find((t) => t.chot)?.khoa, "nhap");
});
// Trang chủ 05/12 (TC-9): dòng «Đơn còn thiếu tiền» viết tiền ĐỦ bằng hàm tiền trang truyền vào (khuôn danhSachThuTruoc(…, { tien: vnd })) — không thêm hàm vào money.ts.
const tienDu = (n: number): string => `${new Intl.NumberFormat("vi-VN").format(n)} ₫`; // cùng cách `vnd` của web/format.ts
test("câu phụ thẻ conThieu nói số tiền còn thu, viết đủ bằng hàm tiền trang truyền vào; nguồn lỗi thì không bịa số tiền", () => {
  assert.equal(viecCuaBan(who("SALES"), day, { tien: tienDu }).the.find((t) => t.khoa === "conThieu")?.phu, "Còn phải thu 18.400.000 ₫");
  assert.equal(viecCuaBan(who("SALES"), day).the.find((t) => t.khoa === "conThieu")?.phu, "Còn phải thu 18,4tr ₫", "không truyền hàm tiền: giữ dạng rút gọn cũ");
  const loi = viecCuaBan(who("SALES"), { ...day, conThieu: null }, { tien: tienDu }).the.find((t) => t.khoa === "conThieu");
  assert.ok(!/\d/.test(loi?.phu ?? ""));
});
test("thẻ chuaPhuTrach (nay là «Đơn chưa có HDV nhận»): Bán hàng 'Xem đơn', Quản trị 'Phân công'", () => {
  assert.equal(viecCuaBan(who("SALES"), day).the.find((t) => t.khoa === "chuaPhuTrach")?.nut, "Xem đơn");
  assert.equal(viecCuaBan(who("ADMIN"), { chuaPhuTrach: 2 }).the[0]?.nut, "Phân công");
});
test("thẻ chuyenHomNay đếm ĐƠN, không phải chuyến xe: «Đơn đi hôm nay» (chủ chọn 28/10)", () => {
  const t = viecCuaBan(who("SALES"), day).the.find((x) => x.khoa === "chuyenHomNay");
  assert.deepEqual([t?.nhan, t?.nut, t?.phu], ["Đơn đi hôm nay", "Xem đơn", "Các đơn có ngày đi hôm nay"]);
});
test("nguonCanTai: chỉ nguồn người này dùng; không nguồn quản trị cho Bán hàng/Kế toán", () => {
  assert.deepEqual([...nguonCanTai(who("SALES"))], ["donCho", "chuaBanHang", "nhap", "conThieu", "chuaPhuTrach", "chuyenHomNay"]);
  assert.deepEqual([...nguonCanTai(who("ACCOUNTING"))], ["chuaBanHang", "doiChieu", "thuTruoc", "tuGhi", "dieuChinh", "nhap", "conThieu", "chuyenHomNay"]); // ADR-0187 Đ3 mức (a): Kế toán soát được ⇒ nguồn tuGhi. ADR-0142: Kế toán không còn thẻ donCho. Phương án A (31/10): hai dòng chờ đối chiếu / thu trước theo cổng của khối cũ
  assert.ok(nguonCanTai(who("ADMIN")).includes("xemLai"));
  assert.ok(!nguonCanTai(who("ADMIN")).includes("gopY"));
  assert.ok(nguonCanTai(who("SUPER_ADMIN")).includes("gopY"));
});

test("4096 tập quyền: không xem mọi đơn ⇒ không thẻ đơn/tiền/chuyến và không đòi nguồn đó", () => {
  const DON = ["nhap", "conThieu", "chuaPhuTrach", "chuyenHomNay"];
  const dayDu = { ...day, conThieu: { count: 5, total: 1 } };
  let xet = 0;
  for (let m = 0; m < 1 << PERMISSION_CODES.length; m++) {
    const w = who(...PERMISSION_CODES.filter((_, i) => m & (1 << i)));
    if (seesAllOrders(w)) continue;
    xet++;
    assert.ok(!viecCuaBan(w, dayDu).the.some((t) => DON.includes(t.khoa)), `thẻ đơn lọt cho ${w.permissions.join("+")}`);
    assert.ok(!nguonCanTai(w).some((k) => DON.includes(k)), `nguồn đơn bị đòi cho ${w.permissions.join("+")}`);
  }
  assert.ok(xet > 0);
});
test("nút theo quyền thật: Xác nhận đơn chỉ khi sửa được đơn; Ghi thu chỉ khi ghi được sổ", () => {
  const nut = (w: ReturnType<typeof who>, k: string) => viecCuaBan(w, day).the.find((t) => t.khoa === k);
  // Số đơn nháp là của cả công ty; Bán hàng chỉ xác nhận được đơn của mình nên chỉ "xem" (chủ chốt 2026-10-16); Quản trị xác nhận được mọi đơn.
  assert.equal(nut(who("SALES"), "nhap")?.nut, "Xem đơn nháp");
  assert.equal(nut(who("SALES"), "nhap")?.chot, false);
  assert.equal(nut(who("ADMIN"), "nhap")?.nut, "Xác nhận đơn");
  assert.equal(nut(who("ADMIN"), "nhap")?.chot, true);
  assert.equal(nut(who("ACCOUNTING"), "nhap")?.nut, "Xem đơn nháp");
  assert.equal(nut(who("ACCOUNTING"), "nhap")?.chot, false);
  assert.equal(nut(who("ACCOUNTING"), "conThieu")?.nut, "Ghi thu");
  assert.equal(nut(who("SALES"), "conThieu")?.nut, "Xem đơn");
  assert.equal(nut(who("SALES"), "nhap")?.href, "/orders");
  for (const w of [who("SALES"), who("ACCOUNTING"), who("ADMIN"), who("ADMIN", "SUPER_ADMIN")]) {
    assert.ok(viecCuaBan(w, day).the.filter((t) => t.chot).length <= 1);
  }
});

test("soXemLai: số dịch vụ lệch giá + số giấy tờ sắp hết hạn; KHÔNG cộng góp ý; không có bảng thì 0", () => {
  assert.equal(soXemLai(null), 0);
  assert.equal(soXemLai({ catalogConflict: { moreCount: 2 }, expiringDocs: { count: 4 } }), 7);
  assert.equal(soXemLai({ catalogConflict: null, expiringDocs: { count: 4 } }), 4);
  assert.equal(soXemLai({ catalogConflict: { moreCount: 0 }, expiringDocs: null }), 1);
});
// Trang chủ 05/12 (TC-2): câu tóm tắt rút còn «Có N việc chờ bạn» (đứng sau ngày: «Thứ Ba, 01/12/2026 · Có 4 việc chờ bạn»); vế «— gấp nhất: …» bỏ vì dòng đầu «Đang chờ bạn» đã nói.
test("cauTomTatViec: 'Có N việc chờ bạn'; N gồm cả thẻ dồn; không thẻ thì null; không còn vế «gấp nhất»", () => {
  const r = viecCuaBan(who("ADMIN"), day);
  assert.equal(cauTomTatViec(r.the, r.conLai), "Có 6 việc chờ bạn");
  assert.equal(cauTomTatViec([], 0), null);
});
test("cauTomTatViec: việc có số chưa tải (null) vẫn tính là một việc", () => {
  const r = viecCuaBan(who("SALES"), { ...day, nhap: null });
  assert.equal(cauTomTatViec(r.the, r.conLai), "Có 4 việc chờ bạn");
});

// ---- Sửa vòng 1 (kiểm độc lập Task 6) ----
test("soXemLai: nguồn lỗi (loi) thì null — KHÔNG lẫn với 0 (không việc)", () => {
  assert.equal(soXemLai(null, true), null);
  assert.equal(soXemLai({ catalogConflict: { moreCount: 0 }, expiringDocs: null }, true), null);
  assert.equal(soXemLai(null, false), 0);
});
test("soTuKetQua: fulfilled → số, rejected → null (thẻ '—' + Thử lại), nguồn không cần (undefined) → vắng", () => {
  assert.equal(soTuKetQua({ status: "fulfilled", value: 3 }), 3);
  assert.equal(soTuKetQua({ status: "fulfilled", value: 0 }), 0);
  assert.equal(soTuKetQua({ status: "rejected", reason: new Error("mạng") }), null);
  assert.equal(soTuKetQua({ status: "fulfilled", value: undefined }), undefined);
  assert.equal(viecCuaBan(who("ACCOUNTING"), { ...day, dieuChinh: soTuKetQua({ status: "rejected", reason: 1 }) }).the[0]?.so, null);
  assert.ok(!viecCuaBan(who("SALES"), { ...day, dieuChinh: soTuKetQua({ status: "fulfilled", value: undefined }) }).the.some((t) => t.khoa === "dieuChinh"));
});
test("conLaiThe: phần dồn theo thứ tự ưu tiên; cauConLai viết nhãn thường + số (bỏ số nếu null)", () => {
  const r = viecCuaBan(who("ADMIN"), day);
  assert.deepEqual(r.conLaiThe.map((t) => t.khoa), ["dieuChinh", "conThieu"]);
  assert.equal(r.conLai, r.conLaiThe.length);
  assert.equal(cauConLai(r.conLai, r.conLaiThe), "Còn 2 việc nữa: điều chỉnh công nợ chờ duyệt (2).");
  assert.equal(cauConLai(1, [{ ...r.conLaiThe[0]!, so: null }]), "Còn 1 việc nữa: điều chỉnh công nợ chờ duyệt.");
  assert.equal(cauConLai(0, []), null);
  assert.deepEqual(viecCuaBan(who("SALES"), day).conLaiThe, []);
});
test("nhãn phạm vi: mỗi khoá thẻ có phạm vi trong bảng chung (điều chỉnh và đơn nháp = Của tôi — ADR-0135; còn lại Toàn công ty)", () => {
  assert.deepEqual(
    Object.entries(KHOA_PHAM_VI).map(([k, v]) => [k, PHAM_VI_O_TRANG_CHU[v]]),
    [["xemLai", "TOAN_CONG_TY"], ["dieuChinh", "CUA_TOI"], ["nhap", "CUA_TOI"], ["conThieu", "TOAN_CONG_TY"], ["chuaPhuTrach", "TOAN_CONG_TY"], ["chuaBanHang", "TOAN_CONG_TY"], ["chuyenHomNay", "TOAN_CONG_TY"], ["gopY", "TOAN_CONG_TY"], ["donCho", "TOAN_CONG_TY"], ["doiChieu", "TOAN_CONG_TY"], ["thuTruoc", "TOAN_CONG_TY"], ["tuGhi", "TOAN_CONG_TY"], ["choChayThieu", "TOAN_CONG_TY"]],
  );
});

// Ruling R-P18 (sổ đại lý đợt 2, vòng sửa 1 Task 6): máy chủ chặn tài khoản giữ quyền Đối tác ở mọi route yêu cầu điều chỉnh ⇒ thẻ «Điều chỉnh công nợ chờ duyệt» không hiện,
// và trang chủ không tải số đó (tải sẽ bị 403) — mọi tập con quyền có PARTNER.
test("ADR-0187 Đ3 mức (a): thẻ «Cần người thứ hai soát» chỉ cho người soát được (ledger.write, không Đối tác); số 0 ⇒ không thẻ; nguồn lỗi ⇒ thẻ «—»", () => {
  const co = { ...day, tuGhi: 3 };
  const t = viecCuaBan(who("ACCOUNTING"), co).the.find((x) => x.khoa === "tuGhi");
  assert.ok(t, "Kế toán có thẻ");
  assert.deepEqual([t!.nhan, t!.so, t!.nut, t!.href, t!.tone], ["Cần người thứ hai soát", 3, "Soát", "/so-cong-no#tu-ghi", "cat"]);
  assert.ok(viecCuaBan(who("SUPER_ADMIN"), co).the.some((x) => x.khoa === "tuGhi"), "Toàn quyền có thẻ");
  for (const p of [["SALES"], ["ADMIN"], ["FIELD"], ["PARTNER"], ["ACCOUNTING", "PARTNER"], ["SUPER_ADMIN", "PARTNER"]] as PermissionCode[][]) {
    assert.ok(!viecCuaBan(who(...p), co).the.some((x) => x.khoa === "tuGhi"), `${p.join("+")} không có thẻ`);
    assert.ok(!nguonCanTai(who(...p)).includes("tuGhi"), `${p.join("+")} không tải nguồn`);
  }
  assert.ok(!viecCuaBan(who("ACCOUNTING"), { ...day, tuGhi: 0 }).the.some((x) => x.khoa === "tuGhi"), "0 dòng ⇒ không thẻ");
  assert.equal(viecCuaBan(who("ACCOUNTING"), { ...day, tuGhi: null }).the.find((x) => x.khoa === "tuGhi")?.so, null, "nguồn lỗi ⇒ «—»");
});

test("R-P18: mọi tập quyền có PARTNER (kể cả lai Kế toán / Toàn quyền) ⇒ không thẻ dieuChinh, không tải nguồn dieuChinh", () => {
  let soTap = 0;
  for (let m = 0; m < 1 << PERMISSION_CODES.length; m++) {
    const p = PERMISSION_CODES.filter((_, i) => (m >> i) & 1) as PermissionCode[];
    if (!p.includes("PARTNER")) continue;
    soTap++;
    assert.ok(!viecCuaBan(who(...p), day).the.concat(viecCuaBan(who(...p), day).conLaiThe).some((t) => t.khoa === "dieuChinh"), p.join("+"));
    assert.ok(!nguonCanTai(who(...p)).includes("dieuChinh"), p.join("+"));
  }
  assert.equal(soTap, 2048); // nửa số tập (12 mã — ADR-0238 thêm DATA_TRASH)
  assert.ok(viecCuaBan(who("ACCOUNTING"), day).the.some((t) => t.khoa === "dieuChinh"), "Kế toán thường vẫn có thẻ");
});

// ADR-0184 việc 5: thẻ «Xe thiếu giấy tờ — đã cho chạy» — chỉ người có ô trip.override (Quản trị, Toàn quyền), bấm tới Điều phối xe; số 0 thì không thẻ; nguồn lỗi hiện «—».
test("thẻ choChayThieu: Quản trị / Toàn quyền thấy, Bán hàng và Kế toán không; số 0 → vắng; lỗi → «—»", () => {
  for (const p of ["ADMIN", "SUPER_ADMIN"] as const) {
    const t = viecCuaBan(who(p), { choChayThieu: 2 }).the.find((x) => x.khoa === "choChayThieu");
    assert.deepEqual([t?.nhan, t?.so, t?.href, t?.nut], ["Xe thiếu giấy tờ — đã cho chạy", 2, "/dieu-phoi", "Xem chuyến"], p);
    assert.ok(nguonCanTai(who(p)).includes("choChayThieu"), p);
  }
  for (const p of ["SALES", "ACCOUNTING"] as const) {
    assert.ok(!viecCuaBan(who(p), { choChayThieu: 2 }).the.some((x) => x.khoa === "choChayThieu"), p);
    assert.ok(!nguonCanTai(who(p)).includes("choChayThieu"), p);
  }
  assert.ok(!viecCuaBan(who("ADMIN"), { choChayThieu: 0 }).the.some((x) => x.khoa === "choChayThieu"));
  assert.equal(viecCuaBan(who("ADMIN"), { choChayThieu: null }).the.find((x) => x.khoa === "choChayThieu")?.so, null);
});

// Trang chủ của Quản trị (đặc tả 2026-12-19-trang-chu-quan-tri-bo-thong-ke, chủ duyệt 19/12): phạm vi là người GIỮ quyền Quản trị (ADMIN), kèm quyền khác vẫn tính;
// chỉ Quản trị hệ thống (SUPER_ADMIN) không kèm ADMIN thì KHÔNG thuộc phạm vi — chủ định nghĩa bằng chính mã quyền, không bằng ô thao tác.
test("trangChuQuanTri: có ADMIN (dù kèm quyền khác) thì thuộc phạm vi; chỉ Quản trị hệ thống hay vai khác thì không", () => {
  assert.equal(trangChuQuanTri({ permissions: ["ADMIN"] }), true);
  assert.equal(trangChuQuanTri({ permissions: ["ADMIN", "SALES"] }), true);
  assert.equal(trangChuQuanTri({ permissions: ["SUPER_ADMIN", "ADMIN"] }), true);
  assert.equal(trangChuQuanTri({ permissions: ["SUPER_ADMIN"] }), false);
  assert.equal(trangChuQuanTri({ permissions: ["SALES"] }), false);
  assert.equal(trangChuQuanTri({ permissions: ["SALES_MANAGER", "SALES"] }), false);
  assert.equal(trangChuQuanTri({ permissions: ["ACCOUNTING"] }), false);
});
