import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { HUONG_DAN, nhomCuaToi, nutCuaNhom, phanTich, phanTichDong, phutDoc, viPhamNoiDung, type NhomHuongDan } from "./huong-dan.ts";
import { NHOM_BAI_VIEC } from "./huong-dan-bai.ts";
import { MA_VAI } from "./permissions.ts";

const CHUNG = HUONG_DAN.find((n) => n.quyen.length === 0) as NhomHuongDan;

// ADR-0238 Đ2: «Quyền xoá» không phải vai — không có nhóm hướng dẫn riêng; bài về nút Xoá thuộc nhóm của vai được cấp (khi có nút).
test("A1: mỗi mã VAI có ít nhất một nhóm hướng dẫn riêng (thêm vai mới mà quên hướng dẫn ⇒ đỏ)", () => {
  for (const q of MA_VAI) assert.ok(HUONG_DAN.some((n) => n.quyen.includes(q)), `quyền ${q} chưa có hướng dẫn`);
});

test("id nhóm không trùng, đúng một Phần chung, mỗi nhóm có bắt đầu nhanh và ít nhất một mục", () => {
  assert.equal(new Set(HUONG_DAN.map((n) => n.id)).size, HUONG_DAN.length);
  assert.equal(HUONG_DAN.filter((n) => n.quyen.length === 0).length, 1);
  for (const n of HUONG_DAN) {
    assert.ok(n.gioiThieu.trim() && n.batDauNhanh.trim(), n.id);
    assert.ok(n.muc.length >= 1, n.id);
    for (const m of n.muc) assert.ok(m.tieuDe.trim() && m.noiDung.trim(), `${n.id}: mục rỗng`);
  }
});

// Kho chữ giao diện: mọi tệp chạy của app, TRỪ chính các tệp hướng dẫn (nếu không bài kiểm tự đúng), TRỪ nhật ký thay đổi và chú thích
// (người kiểm độc lập 30/9: đổi tên nút mà changelog.ts / chú thích còn trích tên cũ ⇒ bài xanh giả — đúng lúc cần đỏ).
// Kho tri thức của trợ lý Hỗ trợ (ADR-0066) cũng bỏ: sơ đồ trang là BẢN CHÉP nhãn giao diện (sinh từ mã), kiến trúc lời thường là văn xuôi —
// để chúng trong kho thì một nút bị đổi tên vẫn "còn" trong bản chép và bài A2 xanh giả.
const BO_QUA = new Set(["changelog.ts", "so-do-trang.ts", "tro-ly-kien-truc.ts", "tro-ly-cau-truc.ts", "tro-ly-cau-truc-ten.ts"]);
const boChuThich = (s: string): string => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/<!--[\s\S]*?-->/g, "").replace(/(^|\s)\/\/.*$/gm, "$1");
function khoChuGiaoDien(): string {
  const doc = (dir: string, duoi: string): string[] =>
    readdirSync(dir)
      .filter((f) => f.endsWith(duoi) && !f.startsWith("huong-dan") && !f.endsWith(".test.ts") && !BO_QUA.has(f))
      .map((f) => boChuThich(readFileSync(`${dir}/${f}`, "utf8")));
  return [...doc("web", ".ts"), ...doc("public", ".html"), ...doc("src/shared", ".ts")].join("\n").replace(/&amp;/g, "&").replace(/\\"/g, '"');
}

test("A2: kho chữ bỏ chú thích nhưng giữ chuỗi có // (đường dẫn)", () => {
  assert.equal(boChuThich(`a("Lưu"); // nút "Xoá"\n/* "Sửa" */ b('https://x.vn') <!-- "Gọi" -->`).includes("Xoá"), false);
  assert.ok(boChuThich(`b('https://x.vn')`).includes("https://x.vn"));
  assert.ok(!boChuThich(`/* "Sửa" */ x`).includes("Sửa"));
});

// Nhãn phải là NGUYÊN một chuỗi trong mã (đứng giữa hai dấu nháy, hoặc giữa > < của HTML) — không chỉ là khúc con: nhãn ngắn như
// "Đổi", "Gọi" là khúc con của gần như mọi tệp, kiểm "có chứa" thì không bao giờ đỏ. Cho phép khoảng trắng / dấu "…" sát mép (nhãn nút có dấu cách đệm).
const coNguyenChuoi = (kho: string, nut: string): boolean => {
  const e = nut.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`["'\`>]\\s*${e}\\s*["'\`<]`, "u").test(kho);
};

test("A2: mọi [[Tên nút]] trong hướng dẫn còn nguyên văn (nguyên chuỗi) trong mã giao diện (đổi tên nút mà quên hướng dẫn ⇒ đỏ)", () => {
  const kho = khoChuGiaoDien();
  const thieu: string[] = [];
  for (const n of [...HUONG_DAN, NHOM_BAI_VIEC]) for (const nut of nutCuaNhom(n)) if (!coNguyenChuoi(kho, nut)) thieu.push(`${n.id}: [[${nut}]]`);
  assert.deepEqual(thieu, []);
});

test("A2: bộ so nguyên chuỗi — khúc con không tính", () => {
  const kho = `h("button", null, "Đổi khách"); label: 'Gọi'; <a>Trợ giúp</a>`;
  assert.equal(coNguyenChuoi(kho, "Đổi khách"), true);
  assert.equal(coNguyenChuoi(kho, "Gọi"), true);
  assert.equal(coNguyenChuoi(kho, "Trợ giúp"), true);
  assert.equal(coNguyenChuoi(kho, "Đổi"), false, "khúc con của \"Đổi khách\" không được tính");
  assert.equal(coNguyenChuoi(kho, "khách"), false);
});

test("A3: luật nội dung — không số tiền, không chuỗi giống SĐT, không email", () => {
  assert.deepEqual([...HUONG_DAN, NHOM_BAI_VIEC].flatMap(viPhamNoiDung), []);
});

test("A3: bộ bắt luật nội dung bắt đúng từng loại", () => {
  const mau = (s: string): NhomHuongDan => ({ id: "x", tieuDe: "x", quyen: [], gioiThieu: s, batDauNhanh: "x", muc: [{ tieuDe: "x", noiDung: "x" }] });
  for (const bad of ["giá 450.000 đ", "thu 1.200.000 VNĐ", "gọi 0905 123 456", "gọi 0905123456", "gửi a.b@tourdao.vn"]) assert.equal(viPhamNoiDung(mau(bad)).length, 1, bad);
  for (const ok of ["đón lúc 07:30", "ngày 5/10", "xe 16 chỗ", "mốc 6 giờ", "tối đa 180 phút"]) assert.deepEqual(viPhamNoiDung(mau(ok)), [], ok);
});

test("A4: Phần chung + một nhóm vai đọc được trong 30 phút (150 chữ/phút)", () => {
  for (const n of HUONG_DAN) if (n !== CHUNG) assert.ok(phutDoc(CHUNG) + phutDoc(n) <= 30, `${n.id}: ${phutDoc(CHUNG)} + ${phutDoc(n)} phút`);
});

test("A5: nhomCuaToi — mỗi tài khoản thấy Phần chung + đúng nhóm của mình", () => {
  const ids = (p: Parameters<typeof nhomCuaToi>[0]): string[] => nhomCuaToi(p).map((n) => n.id);
  assert.deepEqual(ids(["SALES"]), ["chung", "ban-hang"]);
  assert.deepEqual(ids(["INTERN"]), ["chung", "ban-hang"]);
  assert.deepEqual(ids(["DRIVER"]), ["chung", "tai-xe"]);
  assert.deepEqual(ids(["DRIVER_PARTNER"]), ["chung", "tai-xe"]);
  assert.deepEqual(ids(["PARTNER"]), ["chung", "doi-tac"]);
  assert.deepEqual(ids(["HR"]), ["chung", "nhan-su"], "ADR-0071: Hành chính nhân sự");
  assert.deepEqual(ids(["SALES", "SALES_MANAGER"]), ["chung", "ban-hang", "quan-ly-ban-hang"], "ADR-0169: vai Quản lý bán hàng thấy cả nhóm Bán hàng");
  assert.ok(!ids(["SALES"]).includes("quan-tri"));
  assert.ok(ids(["SALES", "ADMIN"]).includes("quan-tri"));
  assert.ok(ids(["SUPER_ADMIN"]).includes("quan-tri"));
  assert.deepEqual(ids([]), ["chung"]);
});

test("phanTich: tiêu đề, đoạn, danh sách số / chấm, ghi chú, mục con thụt lề", () => {
  const k = phanTich("### Lập đơn\n\nMở trang.\nBấm nút.\n\n1. Bấm [[Tạo đơn]].\n2. Chọn **tour**.\n   - mục con\n\n> Ví dụ: chị Lan.\n> Hai dòng.\n\n- a\n- b");
  assert.deepEqual(k.map((x) => x.k), ["tieuDe", "doan", "dsSo", "ghiChu", "dsCham"]);
  const ds = k[2] as { k: "dsSo"; muc: unknown[][] };
  assert.equal(ds.muc.length, 3, "mục con thụt lề gộp vào danh sách số");
  assert.deepEqual(phanTichDong("Bấm [[Lưu]] rồi **xong**"), [{ k: "chu", t: "Bấm " }, { k: "nut", t: "Lưu" }, { k: "chu", t: " rồi " }, { k: "dam", t: "xong" }]);
  const bang = phanTich("| Gặp | Làm gì |\n| --- | --- |\n| Lỗi | Bấm [[Huỷ lô]] |")[0] as { k: string; dau: unknown[]; hang: unknown[][] };
  assert.equal(bang.k, "bang");
  assert.equal(bang.dau.length, 2);
  assert.equal(bang.hang.length, 1, "dòng --- không thành hàng");
  assert.deepEqual(phanTichDong("dấu ** mở không đóng"), [{ k: "chu", t: "dấu ** mở không đóng" }]);
});

test("A4 T10 (ADR-0053 D8, D9): nhóm Tài xế dạy Từ chối chuyến, Báo bận, Gọi văn phòng; không còn câu giữ chỗ \"sẽ hiện ở đây\" (trang đã bỏ ở A4 T9)", () => {
  const tx = HUONG_DAN.find((n) => n.id === "tai-xe")!;
  const nut = nutCuaNhom(tx);
  for (const x of ["Từ chối chuyến", "Xác nhận từ chối", "Báo bận của tôi", "Lưu khung bận", "Bỏ khung bận này", "Gọi văn phòng"]) assert.ok(nut.includes(x), `thiếu [[${x}]]`);
  const chu = [tx.gioiThieu, tx.batDauNhanh, ...tx.muc.map((m) => m.noiDung)].join("\n");
  assert.ok(!chu.includes("sẽ hiện ở đây"), "câu giữ chỗ cũ của trang chủ tài xế");
  assert.ok(!chu.includes("chưa có phần cuốc xe"), "tài xế đối tác nay có Cuốc của tôi (A4 T6)");
});

test("A6: định dạng nội dung — không dòng dính ('.- ') và tiêu đề '### ' có dòng trống phía trên", () => {
  const loi: string[] = [];
  for (const n of HUONG_DAN) {
    for (const m of n.muc) {
      const dong = m.noiDung.split("\n");
      dong.forEach((d, i) => {
        const k = d.search(/[.!?]- /);
        if (k >= 0) loi.push(`${n.id} › ${m.tieuDe}: dòng dính gạch đầu dòng: …${d.slice(Math.max(0, k - 20), k + 10)}`);
        if (d.startsWith("### ") && i > 0 && dong[i - 1]!.trim() !== "") loi.push(`${n.id} › ${m.tieuDe}: thiếu dòng trống trên "${d.slice(0, 30)}"`);
      });
    }
  }
  assert.deepEqual(loi, []);
});

// Mục "Nhận mã đăng nhập qua email" (ADR-0074 Phần C Task 4): ruling điều phối — chỉ vào nhóm vai CÒN CHỖ trong ngân sách đọc (bài A4 không nới). Bán hàng đầy
// (chưa có mục, chờ chủ quyết); Kế toán, Quản trị không dùng được email (ADR-0074 điều 7) nên không đặt.
test("Phần C: mục «Nhận mã đăng nhập qua email» có ở nhóm Hướng dẫn viên, Tài xế, Nhân sự, Đối tác; không ở Kế toán, Quản trị", () => {
  const co = (id: string) => HUONG_DAN.find((n) => n.id === id)!.muc.some((m) => m.tieuDe === "Nhận mã đăng nhập qua email");
  for (const id of ["hdv", "tai-xe", "nhan-su", "doi-tac"]) assert.ok(co(id), id);
  for (const id of ["ke-toan", "quan-tri"]) assert.ok(!co(id), id);
});

test("ADR-0030 điều 1 (nút Từ chối): nhóm Hướng dẫn viên, Bán hàng, Quản trị dạy [[Từ chối đơn]]; không còn câu «chưa có nút trả đơn» / «HDV từ chối đơn: chưa có nút này»", () => {
  for (const id of ["hdv", "ban-hang", "quan-tri"]) {
    const n = HUONG_DAN.find((x) => x.id === id);
    assert.ok(n, `không có nhóm ${id}`);
    assert.ok(nutCuaNhom(n).includes("Từ chối đơn"), `${id}: thiếu [[Từ chối đơn]]`);
  }
  const moi = HUONG_DAN.flatMap((n) => [n.gioiThieu, n.batDauNhanh, ...n.muc.map((m) => m.noiDung)]).join("\n");
  assert.ok(!moi.includes("chưa có nút trả đơn"), "câu cũ ở hướng dẫn HDV");
  assert.ok(!moi.includes("HDV từ chối đơn**: chưa có nút này"), "câu cũ ở hướng dẫn Bán hàng");
  assert.ok(moi.includes("được trả lại"), "phải giải thích chip «được trả lại»");
});
