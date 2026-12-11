// ADR-0262: mười bốn ô «Nội dung trang giới thiệu» — kiểm lúc lưu và ghép ra chữ trên trang /dang-ky.
import { test } from "node:test";
import assert from "node:assert/strict";
import { NOI_DUNG_GOC, O_NOI_DUNG, TRAN, coLienHe, ghepGioiThieu, kiemNoiDung, type NoiDungGioiThieu } from "./noi-dung-gioi-thieu.ts";

// Chữ ĐANG CHẠY trên booking.tourdao.vn 3.91 (chép cứng từ GIOI_THIEU trước ADR-0262): bản gieo phải dựng lại y hệt.
const HOM_NAY = {
  tieuDe: ["Bán vé, tour đảo Nha Trang. Nhận chiết khấu ", "đến 10%", "."],
  moTa: "Dành cho hướng dẫn viên, cộng tác viên, lễ tân khách sạn và tài xế. Đặt vé Sun World, Vinpearl, VinWonders và tour đảo cho khách ngay trên điện thoại — vé cấp tự động, chiết khấu cao nhất thị trường.",
  diem: ["Miễn phí đăng ký", "Có vé ngay", "Đối tác toàn quốc của Vinpearl, Sun Group"],
  conSo: [
    { so: "2022", chu: "Năm bắt đầu hoạt động" },
    { so: "150+ tỷ", chu: "Doanh thu mỗi năm" },
    { so: "Đến 10%", chu: "Chiết khấu vé Sun World, Vinpearl, VinWonders" },
    { so: "300+", chu: "Đối tác doanh nghiệp và không ngừng tăng" },
  ],
  moTaTheChietKhau: "Vé Sun World, Vinpearl, VinWonders chiết khấu đến 10%, cùng hoa hồng tour hấp dẫn. Hoa hồng của từng đơn ghi rõ trên Nền tảng.",
};

test("bản gieo dựng lại đúng chữ đang chạy hôm nay", () => {
  assert.deepEqual(ghepGioiThieu(NOI_DUNG_GOC), HOM_NAY);
});

test("mười bốn ô, đủ tên", () => {
  assert.equal(O_NOI_DUNG.length, 14);
  assert.equal(Object.keys(NOI_DUNG_GOC).length, 14);
});

test("đổi mức chiết khấu thì cả ba chỗ đổi theo", () => {
  const g = ghepGioiThieu({ ...NOI_DUNG_GOC, chietKhau: 12 });
  assert.equal(g.tieuDe[1], "đến 12%");
  assert.equal(g.conSo[2]!.so, "Đến 12%");
  assert.match(g.moTaTheChietKhau, /chiết khấu đến 12%,/);
});

test("điểm nổi để trống thì không hiện; phần sau tiêu đề bắt đầu bằng chữ thì có dấu cách", () => {
  const g = ghepGioiThieu({ ...NOI_DUNG_GOC, diem3: "", tieuDeSau: "cho mọi đơn." });
  assert.deepEqual(g.diem, ["Miễn phí đăng ký", "Có vé ngay"]);
  assert.equal(g.tieuDe[2], " cho mọi đơn.");
});

const sach = (o: Partial<Record<keyof NoiDungGioiThieu, unknown>>) => ({ ...NOI_DUNG_GOC, ...o });

test("bản gieo hợp lệ; chữ rộng nhất được phép vẫn hợp lệ", () => {
  assert.equal(kiemNoiDung(NOI_DUNG_GOC).ok, true);
  const r = kiemNoiDung(sach({ so2: "1.000+ tỷ", so4: "1.000+ tỷ", chietKhau: 100 }));
  assert.equal(r.ok, true);
});

test("ô số dài quá trần bị báo đúng ô", () => {
  const r = kiemNoiDung(sach({ so4: "Hơn 1.000 đối tác" }));
  assert.equal(r.ok, false);
  if (!r.ok) assert.deepEqual(Object.keys(r.loi), ["so4"]);
});

test("ô bắt buộc để trống bị báo; điểm nổi để trống thì được", () => {
  const r = kiemNoiDung(sach({ moTa: "   ", nhan1: "" }));
  assert.equal(r.ok, false);
  if (!r.ok) assert.deepEqual(Object.keys(r.loi).sort(), ["moTa", "nhan1"]);
  assert.equal(kiemNoiDung(sach({ diem1: "", diem2: "", diem3: "", tieuDeSau: "" })).ok, true);
});

test("phần trước và sau tiêu đề cộng lại quá trần thì báo ở phần trước", () => {
  const r = kiemNoiDung(sach({ tieuDeTruoc: "a".repeat(TRAN.tieuDe - 5), tieuDeSau: "b".repeat(6) }));
  assert.equal(r.ok, false);
  if (!r.ok) assert.ok("tieuDeTruoc" in r.loi);
});

test("đếm theo ký tự sau chuẩn hoá NFC, không theo đơn vị mã", () => {
  const toHop = "ê".normalize("NFD").repeat(TRAN.diem); // mỗi «ê» là hai đơn vị mã khi chưa chuẩn hoá
  const r = kiemNoiDung(sach({ diem1: toHop }));
  assert.equal(r.ok, true);
  if (r.ok) assert.equal(r.noiDung.diem1, "ê".repeat(TRAN.diem));
});

test("mức chiết khấu: số nguyên 1 đến 100", () => {
  for (const x of [0, 101, 9.5, "10", null]) assert.equal(kiemNoiDung(sach({ chietKhau: x })).ok, false, String(x));
  assert.equal(kiemNoiDung(sach({ chietKhau: 1 })).ok, true);
});

test("chặn số điện thoại và email, câu báo chỉ sang Danh bạ", () => {
  for (const x of ["Gọi 0912 345 678", "Gọi 0912.345.678", "+84 912 345 678", "Hotline 1900 1234", "Liên hệ ban@tourdao.vn", "Gọi (0905) 123 456", "Gọi 0905·123·456"]) {
    const r = kiemNoiDung(sach({ moTa: x }));
    assert.equal(r.ok, false, x);
    if (!r.ok) assert.match(r.loi.moTa!, /Danh bạ/);
  }
});

test("không chặn nhầm con số thường", () => {
  for (const x of ["2022", "150+ tỷ", "300+", "1.000+ tỷ", "10.000.000", "1.000.000.000 đồng", "Năm 2022 có 300 đối tác"]) assert.equal(coLienHe(x), false, x);
});

test("không nhận xuống dòng, ký tự điều khiển, khoá lạ, kiểu sai", () => {
  assert.equal(kiemNoiDung(sach({ moTa: "dòng một\ndòng hai" })).ok, false);
  assert.equal(kiemNoiDung(sach({ diem1: "a\u0007" })).ok, false);
  assert.equal(kiemNoiDung(sach({ diem1: 5 })).ok, false);
  assert.equal(kiemNoiDung({ ...NOI_DUNG_GOC, la: "x" }).ok, false);
  assert.equal(kiemNoiDung(null).ok, false);
});

test("khoảng trắng hai đầu được bỏ", () => {
  const r = kiemNoiDung(sach({ so1: "  2022  " }));
  assert.equal(r.ok, true);
  if (r.ok) assert.equal(r.noiDung.so1, "2022");
});
