// Menu Thiết lập nhiều tầng (đặc tả docs/superpowers/specs/2026-11-26-menu-thiet-lap-nhieu-tang.md, chủ duyệt 26/11/2026 «Duyệt cả ba»).
// Thiết lập chia sáu nhóm con theo chủ đề; nhóm con một mục hiện phẳng; tổng ≤ 5 mục thì không chia. Thanh bên máy tính và trang Thiết lập điện thoại cùng hỏi `khoiThietLap`.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { PERMISSION_CODES, type PermissionCode } from "./shared/permissions.ts";
import { THANH_BEN, khoiThietLap, thanhBen, type KhoiThanhBen } from "./shared/muc-giao-dien.ts";

const holder = (permissions: readonly PermissionCode[]) => ({ id: "x", permissions });
const thietLap = (p: readonly PermissionCode[]) => thanhBen({ staff: holder(p) }, "/").find((g) => g.nhom === "THIẾT LẬP")!.muc;
const tom = (k: KhoiThanhBen): string => ("muc" in k ? `${k.nhomGap.nhan}:${k.muc.length}` : k.nhan);

const DV = "Dịch vụ & giá bán", DT = "Đối tác & hoa hồng", VE = "Vé", VC = "Danh mục vận chuyển", TK = "Tài khoản & an toàn", HT = "Hệ thống";

test("Toàn quyền: sáu nhóm con đúng thứ tự và đúng số mục", () => {
  // «Dữ liệu đã xoá» (tên cũ «Thùng rác»; ADR-0238 Đ6, ADR-0240 Đ4, 4/12/2026): chỉ Toàn quyền (ô data.restore), nay ở «Tài khoản & an toàn» cạnh «Nhật ký» (Tài khoản 4 → 5, Hệ thống 5 → 4).
  // «Điểm đến» (ADR-0253 Đ1.4, chủ duyệt 9/12/2026): chỉ Quản trị hệ thống (ô settings.ops), nhóm «Hệ thống» (4 → 5), đứng trước «Cài đặt lập đơn».
  assert.deepEqual(khoiThietLap(thietLap(["ADMIN", "SUPER_ADMIN"])).map(tom), [`${DV}:5`, `${DT}:6`, `${VE}:3`, `${VC}:4`, `${TK}:5`, `${HT}:5`]);
  assert.deepEqual(khoiThietLap(thietLap(["SUPER_ADMIN"])).map(tom), [`${DV}:5`, `${DT}:6`, `${VE}:3`, `${VC}:4`, `${TK}:5`, `${HT}:5`]);
});

test("Quản trị: năm nhóm con, không có nhóm Hệ thống", () => {
  assert.deepEqual(khoiThietLap(thietLap(["ADMIN"])).map(tom), [`${DV}:5`, `${DT}:5`, `${VE}:2`, `${VC}:4`, `${TK}:3`]); // ADR-0288: Quản trị thấy «Dữ liệu đã xoá» (2 → 3)
});

test("Kế toán: ba nhóm con, đủ tám mục như cũ", () => {
  assert.deepEqual(khoiThietLap(thietLap(["ACCOUNTING"])).map(tom), [`${DV}:2`, `${DT}:4`, `${VE}:2`]);
});

test("Nhân sự, Bán hàng: tổng ≤ 5 mục nên hiện phẳng, không tiêu đề nhóm", () => {
  for (const p of [["HR"], ["SALES"]] as const) assert.ok(khoiThietLap(thietLap(p)).every((k) => !("muc" in k)), p.join("+"));
});

test("mọi dòng Thiết lập có nhóm con; mỗi nhóm con là MỘT đoạn liền (nhóm không bị chẻ)", () => {
  const dong = THANH_BEN.filter((c) => c.nhom === "THIẾT LẬP");
  assert.ok(dong.every((c) => "nhomGap" in c && c.nhomGap), "dòng Thiết lập thiếu nhomGap");
  const thuTu = dong.map((c) => (c as { nhomGap: { ma: string } }).nhomGap.ma).filter((m, i, a) => m !== a[i - 1]);
  assert.equal(new Set(thuTu).size, thuTu.length, `nhóm con bị chẻ: ${thuTu.join(" ")}`);
});

test("MỌI tập quyền: khối Thiết lập giữ đủ mục (không mất, không thêm, đúng thứ tự)", () => {
  for (let m = 0; m < 1 << PERMISSION_CODES.length; m++) {
    const muc = thietLap(PERMISSION_CODES.filter((_, i) => m & (1 << i)));
    const phang = khoiThietLap(muc).flatMap((k) => ("muc" in k ? k.muc : [k]));
    assert.deepEqual(phang.map((x) => x.trang), muc.map((x) => x.trang));
  }
});

test("thanh bên máy tính và trang Thiết lập điện thoại cùng vẽ theo khoiThietLap", () => {
  for (const tep of ["web/shell.ts", "web/thiet-lap.ts"]) assert.match(readFileSync(tep, "utf8"), /khoiThietLap\(/, tep);
});

// Trang riêng «Cài đặt lập đơn» (đặc tả trên, câu 3; chủ duyệt 26/11/2026): mười một công tắc lập đơn rời trang «Của tôi» về một trang trong nhóm Hệ thống.
const CONG_TAC = ["nhap-tay-cai-dat", "an-khach-cai-dat", "hanh-khach-dt-cai-dat", "mien-du-ten-cai-dat", "gio-don-cai-dat", "khong-can-gio-cai-dat",
  "phi-don-bien-nhan-cai-dat", "noi-don-cai-dat", "chan-chua-gio-cai-dat", "o-dat-coc-cai-dat", "o-bang-lai-cai-dat"];

test("Cài đặt lập đơn: mục cuối nhóm Hệ thống, chỉ Toàn quyền thấy", () => {
  const ht = (p: readonly PermissionCode[]) => khoiThietLap(thietLap(p)).find((k) => "muc" in k && k.nhomGap.nhan === HT);
  const muc = ht(["SUPER_ADMIN"]);
  assert.ok(muc && "muc" in muc);
  assert.deepEqual(muc.muc.map((m) => m.nhan).at(-1), "Cài đặt lập đơn");
  assert.equal(muc.muc.at(-1)!.href, "/cai-dat-lap-don");
  for (const p of [["ADMIN"], ["ACCOUNTING"], ["HR"], ["SALES_MANAGER", "SALES"]] as const)
    assert.ok(!thietLap(p).some((m) => m.trang === "caiDatLapDon"), p.join("+"));
});

test("Cài đặt lập đơn: đủ mười một công tắc trên trang mới, không còn ở trang «Của tôi»", () => {
  const moi = readFileSync("public/cai-dat-lap-don.html", "utf8"), toi = readFileSync("public/account.html", "utf8");
  for (const id of CONG_TAC) {
    assert.match(moi, new RegExp(`id="${id}"`), `trang mới thiếu ${id}`);
    assert.doesNotMatch(toi, new RegExp(`id="${id}"`), `trang Của tôi còn ${id}`);
  }
  const tsMoi = readFileSync("web/cai-dat-lap-don.ts", "utf8"), tsToi = readFileSync("web/account.ts", "utf8");
  for (const id of CONG_TAC) assert.match(tsMoi, new RegExp(`"${id}"`), `web/cai-dat-lap-don.ts không gắn ${id}`);
  assert.doesNotMatch(tsToi, /cai-dat"\)|ganCaiDat|ganCongTacDoiTac/, "web/account.ts còn gắn công tắc lập đơn");
});
