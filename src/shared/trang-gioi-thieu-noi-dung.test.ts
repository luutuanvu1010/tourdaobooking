// Nội dung và ba hàm thuần của phần giới thiệu trên /dang-ky (kế hoạch 2026-12-09 mục 1.5 và 3): số liên hệ từ hotline, thẻ «Dành cho ai» theo loại đang mở,
// câu trả lời «cần giấy tờ gì» từ ô đang bắt buộc. Bài này viết TRƯỚC tệp nội dung (đỏ trước, xanh sau).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { GIOI_THIEU, cauGiayTo, lienHeTuHotline, theDanhChoAi } from "./trang-gioi-thieu-noi-dung.ts";
import type { DongOTep } from "./dang-ky-o-tep.ts";

const doc = (duong: string): string => readFileSync(new URL(`../../${duong}`, import.meta.url), "utf8");

test("lienHeTuHotline: không đủ chữ số thì null", () => {
  for (const x of [null, undefined, "", "   ", "gọi văn phòng", "123"]) assert.equal(lienHeTuHotline(x), null, String(x));
});

test("lienHeTuHotline: số di động Việt Nam 10 chữ số có cả tel và Zalo", () => {
  assert.deepEqual(lienHeTuHotline("0849 256 256"), { hien: "0849 256 256", tel: "tel:0849256256", zalo: "https://zalo.me/0849256256" });
  assert.deepEqual(lienHeTuHotline("  0912.345.678 "), { hien: "0912.345.678", tel: "tel:0912345678", zalo: "https://zalo.me/0912345678" });
});

test("lienHeTuHotline: số bàn, đầu số lạ, 9 chữ số thì có tel nhưng không có Zalo", () => {
  assert.deepEqual(lienHeTuHotline("0258 3 123 456"), { hien: "0258 3 123 456", tel: "tel:02583123456", zalo: null });
  assert.equal(lienHeTuHotline("0149 256 256")?.zalo, null); // đầu 01 không phải di động hiện hành
  assert.equal(lienHeTuHotline("084925625")?.zalo, null); // 9 chữ số
});

test("lienHeTuHotline: số di động ghi theo mã nước Việt Nam thì tel giữ dấu + và Zalo dùng số trong nước", () => {
  for (const x of ["(+84) 912 345 678", "+84 912 345 678"]) {
    const l = lienHeTuHotline(x);
    assert.equal(l?.tel, "tel:+84912345678", x);
    assert.equal(l?.zalo, "https://zalo.me/0912345678", x);
  }
  assert.equal(lienHeTuHotline("+84 258 3 522 522")?.zalo, null); // mã nước nhưng là số bàn
});

test("lienHeTuHotline: ca cụ thể của người soát", () => {
  assert.deepEqual(lienHeTuHotline("0845 256 256"), { hien: "0845 256 256", tel: "tel:0845256256", zalo: "https://zalo.me/0845256256" });
  assert.deepEqual(lienHeTuHotline("1900 1234"), { hien: "1900 1234", tel: "tel:19001234", zalo: null });
  const ban = lienHeTuHotline("0258 3 522 522");
  assert.ok(ban && ban.tel === "tel:02583522522" && ban.zalo === null);
});

test("lienHeTuHotline: chuỗi có chữ ghi chú hoặc hai số thì null (không gộp chữ số thành số gọi sai)", () => {
  for (const x of ["0912 345 678 (24/7)", "0258 3 522 522 - 0914 111 222", "0912345678 gặp Hùng", "0912/345/678", "1234567", "1234567890123456"]) {
    assert.equal(lienHeTuHotline(x), null, x);
  }
});

test("lienHeTuHotline: dấu + chỉ được đứng đầu; số 0 viết thừa sau mã nước được bỏ", () => {
  for (const x of ["0912+345678", "0912 345 678+", "+84 912 + 345 678"]) assert.equal(lienHeTuHotline(x), null, x);
  for (const x of ["(+84) 0912 345 678", "+84 0912 345 678", "+840912345678"]) {
    const l = lienHeTuHotline(x);
    assert.equal(l?.tel, "tel:+84912345678", x);
    assert.equal(l?.zalo, "https://zalo.me/0912345678", x);
  }
  assert.equal(lienHeTuHotline("+1 415 555 2671")?.tel, "tel:+14155552671"); // số nước khác: gọi được, không có Zalo
  assert.equal(lienHeTuHotline("+1 415 555 2671")?.zalo, null);
});

const LOAI = [
  { ma: "GUIDE_FREELANCE", ten: "Hướng dẫn viên", phan: "CA_NHAN" },
  { ma: "TAXI_DRIVER", ten: "Tài xế taxi", phan: "CA_NHAN" },
  { ma: "LU_HANH", ten: "Công ty lữ hành", phan: "CHI_TO_CHUC" },
  { ma: "DAI_LY", ten: "Đại lý", phan: "CA_NHAN_HOAC_TO_CHUC" },
  { ma: "LA_HOAC", ten: "Người giới thiệu", phan: "CA_NHAN" },
];

test("theDanhChoAi: thẻ cá nhân giữ thứ tự cấu hình, bỏ loại chỉ-tổ-chức, mô tả và hình theo mã, mã lạ dùng mặc định", () => {
  const { the } = theDanhChoAi(LOAI, true);
  assert.deepEqual(the.map((t) => t.ten), ["Hướng dẫn viên", "Tài xế taxi", "Đại lý", "Người giới thiệu"]);
  assert.equal(the[0]!.hinh, GIOI_THIEU.danhChoAi.theoMa.GUIDE_FREELANCE.hinh);
  assert.equal(the[0]!.moTa, GIOI_THIEU.danhChoAi.theoMa.GUIDE_FREELANCE.moTa);
  assert.equal(the[1]!.hinh, "taxi");
  assert.equal(the[2]!.moTa, GIOI_THIEU.danhChoAi.macDinh.moTa); // mã DAI_LY chưa có chữ riêng
  assert.equal(the[3]!.hinh, GIOI_THIEU.danhChoAi.macDinh.hinh);
});

test("theDanhChoAi: thẻ tổ chức chỉ khi phần tổ chức mở; gồm loại chỉ-tổ-chức và loại cả hai", () => {
  assert.deepEqual(theDanhChoAi(LOAI, true).toChuc, ["Công ty lữ hành", "Đại lý"]);
  assert.deepEqual(theDanhChoAi(LOAI, false).toChuc, []);
  assert.deepEqual(theDanhChoAi([], true), { the: [], toChuc: [] });
});

const O_TEP: DongOTep[] = [
  { phan: "CA_NHAN", vai: "", o: "CCCD_MAT_TRUOC", cach: "BAT_BUOC", thuTu: 1 },
  { phan: "CA_NHAN", vai: "", o: "CCCD_MAT_SAU", cach: "TUY_CHON", thuTu: 2 },
  { phan: "TO_CHUC", vai: "", o: "GPKD", cach: "BAT_BUOC", thuTu: 1 },
];

test("cauGiayTo: chỉ ô luôn bắt buộc, không có phần tổ chức", () => {
  assert.equal(
    cauGiayTo({ oBatBuoc: [], oTep: [], tepKhacMo: false, coToChuc: false }),
    "Phiếu cá nhân bắt buộc: Họ tên, Số điện thoại. Các ô và giấy tờ khác không bắt buộc, gửi kèm nếu có.",
  );
});

test("cauGiayTo: thêm ô do Quản trị chọn, ảnh bắt buộc và phần tổ chức", () => {
  const c = cauGiayTo({ oBatBuoc: ["ngaySinh", "giayTo.number"], oTep: O_TEP, tepKhacMo: false, coToChuc: true });
  assert.match(c, /^Phiếu cá nhân bắt buộc: Họ tên, Số điện thoại, Ngày sinh, Số căn cước, Ảnh mặt trước căn cước\. /);
  assert.ok(!c.includes("Ảnh mặt sau căn cước"), "ô tuỳ chọn không được liệt kê");
  assert.match(c, /Đăng ký cho tổ chức cần thêm: Tên tổ chức, Xác nhận được tổ chức cho phép đăng ký thay, Ảnh giấy chứng nhận đăng ký kinh doanh\. /);
  assert.ok(c.endsWith("Các ô và giấy tờ khác không bắt buộc, gửi kèm nếu có."));
});

test("cauGiayTo: coToChuc sai thì không có câu tổ chức; ô vai chỉ hiện ở phần cá nhân", () => {
  const c = cauGiayTo({ oBatBuoc: ["vai"], oTep: O_TEP, tepKhacMo: false, coToChuc: false });
  assert.ok(!c.includes("tổ chức"), c);
  assert.ok(c.includes("Vai người dùng"), c);
  assert.ok(!cauGiayTo({ oBatBuoc: ["vai"], oTep: [], tepKhacMo: false, coToChuc: true }).split("Đăng ký cho tổ chức")[1]!.includes("Vai người dùng"));
});

test("nội dung: mọi dòng chữ không rỗng và không còn chữ «biển đảo» (bảng chữ đã loại bắt chữ «đảo» ngoài cụm được miễn)", () => {
  const chu: string[] = [];
  const di = (x: unknown): void => { if (typeof x === "string") chu.push(x); else if (Array.isArray(x)) x.forEach(di); else if (x && typeof x === "object") Object.values(x).forEach(di); };
  di(GIOI_THIEU);
  assert.ok(chu.length > 80, `chỉ thấy ${chu.length} dòng chữ`);
  assert.deepEqual(chu.filter((s) => s.trim() === ""), []);
  assert.ok(!chu.some((s) => /biển đảo/.test(s)));
  // ADR-0262 (một nguồn): tiêu đề, mô tả, điểm nổi và bốn ô số rời khỏi tệp này, sang «Nội dung trang giới thiệu» (src/shared/noi-dung-gioi-thieu.ts, bảng dk_intro_content).
  assert.deepEqual(Object.keys(GIOI_THIEU.moDau).sort(), ["daCoTaiKhoan", "nhan"]);
  assert.equal("conSo" in GIOI_THIEU, false);
  assert.ok(!chu.some((s) => /\d+%/.test(s)), "mức chiết khấu chỉ ở một ô (noi-dung-gioi-thieu.ts)");
});

test("nội dung: mọi tên hình dùng trong nội dung đều có hình vẽ ở web/dang-ky-gioi-thieu.ts", () => {
  const ten = new Set<string>([
    ...GIOI_THIEU.quyenLoi.the.map((t) => t.hinh), ...GIOI_THIEU.nenTang.muc.map((t) => t.hinh),
    ...Object.values(GIOI_THIEU.danhChoAi.theoMa).map((t) => t.hinh), GIOI_THIEU.danhChoAi.macDinh.hinh,
    "tich", "toChuc", "dienThoai", "tinNhan", // hình ngoài nội dung: dấu tích, thẻ tổ chức, nút gọi, nút Zalo
  ]);
  const ma = doc("web/dang-ky-gioi-thieu.ts");
  const thieu = [...ten].filter((t) => !new RegExp(`(?:^|[\\s,{])${t}:\\s*\\[`, "m").test(ma));
  assert.deepEqual(thieu, [], "tên hình chưa có trong HINH");
});
