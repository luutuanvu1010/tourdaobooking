// Lệnh đo khung gốc trong lượt kiểm GitHub (ADR-0222 Đ7b; scripts/giao-dien/do-khung-ci.mjs). Phần thuần: bảng màn BANG_CI phải phủ MỌI trang đã khai
// `data-khung-goc` (thiếu dòng thì lượt kiểm báo ĐO THIẾU — bài này báo sớm ngay ở `npm test` trên máy), và bảng sinh ra bỏ dòng khi gieo dữ liệu hỏng
// (để lệnh đo báo đo thiếu, không bao giờ đạt giả). Phép đo trên trang thật chỉ chạy ở phần riêng của lượt kiểm (scripts/kiem-phan.mjs rieng).
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";
import { TRANG_CHI_CHUYEN_HUONG, docThanTrang, duongCuaTrang } from "./shared/khung-goc.ts";

type Dong = { khoa: string; trang: string; bo: string; ma?: string; sauGieo?: boolean };
const ci = (await import(new URL("../scripts/giao-dien/do-khung-ci.mjs", import.meta.url).href)) as {
  BANG_CI: Dong[];
  dungBangMan: (bang: Dong[], ma: Record<string, string | null>) => { bangMan: { khoa: string; tk: string; trang: string }[]; bo: string[] };
  chiaLuot: (bangMan: { khoa: string; tk: string; trang: string }[], bang?: Dong[]) => { sauGieo: boolean; bang: { khoa: string; tk: string; trang: string }[] }[];
  gopLuot: (luot: { ketQua: { trang: string; loi: string[] }[] | null }[], daChuyen: string[]) => { maThoat: number; soO: number; khongDat: number; doThieu: string[]; chayDuoc: boolean };
  chiaManh: (bang: { khoa: string }[], soManh: number, gio?: Record<string, number>) => string[][];
  giayTungMan: (ketQua: { man: string; ms?: number }[]) => Record<string, number>;
  gopManh: (luot: { ketQua: { man: string; trang: string; loi: string[] }[] | null }[], giao: string[]) => { maThoat: number; soO: number; khongDat: number; khoa: string[]; trang: string[]; thieuKhoa: string[] };
};
const { BO_QUYEN } = (await import(new URL("../scripts/giao-dien/moi-truong.mjs", import.meta.url).href)) as { BO_QUYEN: Record<string, string[]> };

test("BANG_CI phủ đúng mọi trang đã khai khuôn khung gốc (thêm màn mới sang khung thì thêm dòng ở scripts/giao-dien/do-khung-ci.mjs)", () => {
  // Trang chỉ chuyển hướng (thẻ meta refresh, không có script): không có giao diện để đo. Danh sách TRANG_CHI_CHUYEN_HUONG ở src/shared/khung-goc.ts; soát chúng thật chỉ chuyển hướng (đợt F, 1/12/2026).
  for (const t of TRANG_CHI_CHUYEN_HUONG) {
    const html = readFileSync(`public/${t}`, "utf8");
    assert.match(html, /<meta http-equiv="refresh" content="0; url=\/[^"]*">/, `${t}: không còn là trang chỉ chuyển hướng — thêm dòng BANG_CI và gỡ khỏi TRANG_CHI_CHUYEN_HUONG`);
    assert.doesNotMatch(html, /<script\b/, `${t}: có script — không còn là trang chỉ chuyển hướng`);
  }
  const daChuyen = readdirSync("public").filter((t) => t.endsWith(".html") && !TRANG_CHI_CHUYEN_HUONG.includes(t)).filter((t) => docThanTrang(readFileSync(`public/${t}`, "utf8")).khuon !== null).map(duongCuaTrang).sort();
  const coDong = [...new Set(ci.BANG_CI.map((d) => d.trang))].sort();
  assert.deepEqual(coDong.filter((t) => !daChuyen.includes(t)), [], "BANG_CI có trang chưa khai khuôn (lệnh đo sẽ dừng)");
  assert.deepEqual(daChuyen.filter((t) => !coDong.includes(t)), [], "trang đã khai khuôn mà BANG_CI chưa có dòng: lượt kiểm sẽ ĐỎ vì đo thiếu");
  for (const d of ci.BANG_CI) {
    assert.ok(BO_QUYEN[d.bo] || (d.bo === "KHACH" && d.trang === "/login"), `${d.khoa}: bộ quyền ${d.bo} không có trong moi-truong.mjs (KHACH — chưa đăng nhập — chỉ cho trang Đăng nhập)`);
    assert.ok(d.ma === undefined || ["don", "nhap", "xe", "chuyen", "toChuc"].includes(d.ma), `${d.khoa}: loại mã ${d.ma} chưa được gieo`);
  }
  assert.equal(new Set(ci.BANG_CI.map((d) => d.khoa)).size, ci.BANG_CI.length, "khoá màn trùng");
});

test("dungBangMan: gắn mã bản ghi vừa gieo; thiếu mã thì BỎ dòng (lệnh đo báo đo thiếu), không gắn id rỗng", () => {
  const bang: Dong[] = [{ khoa: "a", trang: "/orders", bo: "SALES" }, { khoa: "b", trang: "/order", bo: "SALES", ma: "don" }, { khoa: "c", trang: "/xe-sua", bo: "ADMIN", ma: "xe" }];
  const r = ci.dungBangMan(bang, { don: "d 1", xe: null });
  assert.deepEqual(r.bangMan, [{ khoa: "a", tk: "SALES", trang: "/orders" }, { khoa: "b", tk: "SALES", trang: "/order?id=d%201" }]);
  assert.equal(r.bo.length, 1);
  assert.match(r.bo[0]!, /xe-sua.*xe/);
});

test("chiaLuot: màn `sauGieo` (Đơn chờ xác nhận) đo ở lượt hai, sau khi gieo dữ liệu riêng; mọi màn khác ở lượt một (khung gốc đợt A)", () => {
  const bangMan = [{ khoa: "don-hang", tk: "SALES", trang: "/orders" }, { khoa: "cho-xac-nhan", tk: "ADMIN", trang: "/cho-xac-nhan" }];
  const l = ci.chiaLuot(bangMan, [{ khoa: "don-hang", trang: "/orders", bo: "SALES" }, { khoa: "cho-xac-nhan", trang: "/cho-xac-nhan", bo: "ADMIN", sauGieo: true }]);
  assert.deepEqual(l.map((x) => [x.sauGieo, x.bang.map((m) => m.khoa)]), [[false, ["don-hang"]], [true, ["cho-xac-nhan"]]]);
  assert.deepEqual(ci.BANG_CI.filter((d) => d.sauGieo).map((d) => d.khoa), ["account-doi-tac", "cho-xac-nhan"].sort((a, b) => ci.BANG_CI.findIndex((d) => d.khoa === a) - ci.BANG_CI.findIndex((d) => d.khoa === b)), "chỉ màn cần đơn gieo riêng (đơn chờ xác nhận, đơn đối tác còn nợ) đo sau khi gieo");
});

test("gopLuot: hai lượt gộp phải phủ mọi trang đã khai khuôn; lượt không chạy được hay ô không đạt thì KHÔNG đạt", () => {
  const o = (trang: string, loi: string[] = []) => ({ trang, loi });
  const daChuyen = ["/orders", "/cho-xac-nhan"];
  assert.equal(ci.gopLuot([{ ketQua: [o("/orders")] }, { ketQua: [o("/cho-xac-nhan")] }], daChuyen).maThoat, 0, "đủ hai lượt, mọi ô đạt");
  assert.deepEqual(ci.gopLuot([{ ketQua: [o("/orders")] }], daChuyen).doThieu, ["/cho-xac-nhan"], "thiếu lượt hai ⇒ đo thiếu");
  assert.equal(ci.gopLuot([{ ketQua: [o("/orders")] }], daChuyen).maThoat, 2);
  assert.equal(ci.gopLuot([{ ketQua: [o("/orders")] }, { ketQua: null }], daChuyen).maThoat, 2, "lượt không có tệp số đo ⇒ không chạy được");
  assert.equal(ci.gopLuot([{ ketQua: [o("/orders", ["tràn ngang"])] }, { ketQua: [o("/cho-xac-nhan")] }], daChuyen).maThoat, 1, "một ô không đạt ⇒ 1");
  assert.equal(ci.gopLuot([], daChuyen).maThoat, 2, "không lượt nào ⇒ không chạy được");
});

test("chiaManh (rút lượt kiểm 25/11): mọi màn của BANG_CI đúng MỘT mảnh, tất định, không mảnh rỗng; cân theo giây đo; số mảnh sai ⇒ ném lỗi", () => {
  for (const n of [1, 2, 3, 4, 5]) {
    const m = ci.chiaManh(ci.BANG_CI, n);
    assert.equal(m.length, n);
    assert.deepEqual(m.flat().sort(), ci.BANG_CI.map((d) => d.khoa).sort());
    assert.ok(m.every((x) => x.length > 0), "mảnh rỗng");
    assert.deepEqual(ci.chiaManh(ci.BANG_CI, n), m, "cùng đầu vào ⇒ cùng bảng (máy gom dựng lại)");
  }
  // Cân theo giây: màn nặng đứng riêng, các màn nhẹ dồn sang mảnh kia; màn chưa có số tính bằng trung vị; không có số nào thì như xoay vòng (lệch ≤ 1 màn).
  const bang = ["a", "b", "c", "d", "e"].map((khoa) => ({ khoa }));
  assert.deepEqual(ci.chiaManh(bang, 2, { a: 100, b: 10, c: 10, d: 10, e: 10 }), [["a"], ["b", "c", "d", "e"]]);
  assert.deepEqual(ci.chiaManh(bang, 2, { a: 100, b: 10, c: 10, d: 10 }), [["a"], ["b", "c", "d", "e"]], "e chưa có số ⇒ trung vị 10");
  const deu = ci.chiaManh(bang, 2, {});
  assert.ok(Math.max(...deu.map((x) => x.length)) - Math.min(...deu.map((x) => x.length)) <= 1);
  assert.throws(() => ci.chiaManh(ci.BANG_CI, 0));
});

test("giayTungMan: cộng ms các ô theo màn, ra giây (0,1); ô không có ms bỏ qua", () => {
  assert.deepEqual(ci.giayTungMan([{ man: "a", ms: 1500 }, { man: "a", ms: 2520 }, { man: "b", ms: 100 }, { man: "c" }]), { a: 4, b: 0.1 });
});

test("gopManh: mảnh đạt chỉ khi mọi lượt chạy được, mọi ô đạt và đo ĐỦ màn được giao (gieo hỏng làm rơi một màn ⇒ mã 2, không đạt giả)", () => {
  const o = (man: string, trang: string, loi: string[] = []) => ({ man, trang, loi });
  assert.equal(ci.gopManh([{ ketQua: [o("a", "/x"), o("b", "/y")] }], ["a", "b"]).maThoat, 0);
  const thieu = ci.gopManh([{ ketQua: [o("a", "/x")] }], ["a", "b"]);
  assert.equal(thieu.maThoat, 2);
  assert.deepEqual(thieu.thieuKhoa, ["b"]);
  assert.equal(ci.gopManh([{ ketQua: [o("a", "/x", ["tràn ngang"])] }], ["a"]).maThoat, 1);
  assert.equal(ci.gopManh([{ ketQua: [o("a", "/x")] }, { ketQua: null }], ["a"]).maThoat, 2, "lượt hai không chạy được");
  assert.deepEqual(ci.gopManh([{ ketQua: [o("a", "/x"), o("a", "/x")] }], ["a"]).trang, ["/x"]);
});

test("lệnh đo khung gốc không chặn vòng sự kiện khi máy thử đang chạy (sửa 2/12/2026: spawnSync làm wrangler dev dồn kết nối rồi treo trên máy GitHub)", () => {
  // Tiến trình do-khung-ci giữ ống nhật ký của `wrangler dev` và đồng hồ `--han-phut`; chạy lệnh con kiểu đồng bộ thì cả hai đứng (đặc tả
  // docs/superpowers/specs/2026-12-02-sua-do-khung-cho-xac-nhan.md). Bỏ chú thích ra trước khi soát để lời giải thích không làm bài đỏ.
  const ma = readFileSync(new URL("../scripts/giao-dien/do-khung-ci.mjs", import.meta.url), "utf8").replace(/\/\/.*$/gm, "");
  for (const cam of ["spawnSync", "execSync", "execFileSync"]) assert.ok(!ma.includes(cam), `scripts/giao-dien/do-khung-ci.mjs dùng ${cam}: chạy lệnh con bất đồng bộ (spawn + chờ «exit»)`);
});
