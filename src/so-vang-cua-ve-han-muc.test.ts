// Sổ vàng golden/cua-ve-han-muc-doi-tac.json — cửa mở vé và hạn mức trả sau của đơn đối tác (quyết định A, chủ dự án duyệt 25/12/2026; chưa có số ADR).
// CHỈ CÓ LỚP 1 (ca tự cân): tệp ca chép 21 dòng của bảng «xong khi» mục 3 của đề xuất, mọi ca còn «chờ chủ dự án hoặc Kế toán xác nhận từng đồng» (AI không tự đánh dấu).
// LỚP 2 (chạy từng ca của TỆP này trên mã thật) CHƯA viết. Cùng các con số đó đang được chạy thật, viết tay từng dòng, ở `src/cua-ve-theo-cong-no.test.ts` (dòng 1–12, 17, 20, 21)
// và `src/han-muc-theo-cong-no.test.ts` (dòng 13–16, 18, 19); sửa số ở tệp ca thì phải sửa ở hai bài đó và ngược lại — bài này không bắt được hai nơi lệch nhau.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(fileURLToPath(new URL(".", import.meta.url)), "..");
const cases = (JSON.parse(readFileSync(join(ROOT, "golden/cua-ve-han-muc-doi-tac.json"), "utf8")) as { cac_ca: any[] }).cac_ca;

test("sổ vàng cửa vé và hạn mức LỚP 1: đủ 21 dòng của bảng, mỗi dòng một ca, ca chờ xác nhận không có tên người", () => {
  assert.deepEqual(cases.map((c) => c.dong).sort((a, b) => a - b), Array.from({ length: 21 }, (_, i) => i + 1));
  assert.equal(new Set(cases.map((c) => c.ma)).size, 21, "mã ca không trùng");
  for (const c of cases) {
    if (c.xac_nhan.trang_thai === "cho_xac_nhan") assert.deepEqual([c.xac_nhan.nguoi, c.xac_nhan.ngay], [null, null], c.ma);
    else assert.ok(c.xac_nhan.trang_thai === "da_xac_nhan" && c.xac_nhan.nguoi && c.xac_nhan.ngay, c.ma);
    assert.ok(Number.isInteger(c.dau_vao.doi_tac_tra) && c.dau_vao.doi_tac_tra > 0, `${c.ma}: số đối tác trả Công ty`);
  }
});

test("sổ vàng cửa vé LỚP 1: ở mọi bước có đáp án, vé mở khi và chỉ khi Công nợ còn lại của Phiếu ≤ 0", () => {
  let dem = 0;
  for (const c of cases.filter((x) => x.loai === "cua_ve")) {
    assert.ok(c.kich_ban.length >= 1, c.ma);
    for (const k of c.kich_ban) {
      assert.ok(["a", "b", "c"].includes(k.nhom), `${c.ma}: nhóm`);
      const coDapAn = k.buoc.filter((b: any) => b.phieu_con !== undefined);
      assert.ok(coDapAn.length >= 1, `${c.ma} «${k.ten}»: phải có ít nhất một bước mang đáp án`);
      for (const b of coDapAn) {
        assert.ok(Number.isInteger(b.phieu_con), `${c.ma} «${k.ten}»: tiền là số nguyên đồng`);
        assert.equal(b.ve_mo, b.phieu_con <= 0, `${c.ma} «${k.ten}», bước ${b.lenh}: Phiếu còn ${b.phieu_con}`);
        dem++;
      }
    }
  }
  assert.ok(dem >= 30, `chống bài rỗng: ${dem} bước có đáp án`);
});

test("sổ vàng hạn mức LỚP 1: số đo là số đối tác trả Công ty; qua khi và chỉ khi số đo (hoặc phần tăng của Tổng công nợ) không vượt hạn mức khả dụng", () => {
  let dem = 0;
  for (const c of cases.filter((x) => x.loai === "han_muc")) {
    let hanMuc: number | null = null;
    for (const b of c.buoc) {
      if (b.lenh === "the_gioi_moi") hanMuc = null;
      if (b.lenh === "cap_han_muc") hanMuc = b.so_tien;
      if (b.lenh === "kiem_han_muc") assert.equal((hanMuc ?? NaN) - b.dang_no, b.kha_dung, `${c.ma}: khả dụng = hạn mức − đang nợ`);
      if (b.lenh === "luu_don") {
        assert.equal(b.so_do, c.dau_vao.doi_tac_tra, `${c.ma}: số đo`);
        const traSauDungDuoc = b.so_do <= b.kha_dung;
        // Đơn «Thanh toán ngay» của đối tác bị từ chối đúng khi Trả sau dùng được (ADR-0224); đơn Trả sau qua đúng khi dùng được.
        assert.equal(b.qua, b.hinh_thuc === "CREDIT" ? traSauDungDuoc : !traSauDungDuoc, `${c.ma}: lưu ${b.hinh_thuc}`);
        assert.equal(b.ma_loi ?? null, b.qua ? null : b.hinh_thuc === "CREDIT" ? "vuot_han_muc" : "tra_sau_bat_buoc_doi_tac", `${c.ma}: mã lỗi`);
        dem++;
      }
      if (b.lenh === "sua_so_khach") {
        assert.equal(b.qua, b.phan_tang_cong_no <= 0 || b.phan_tang_cong_no <= b.kha_dung, `${c.ma}: sửa số khách`);
        // Chính số của ca: giá và hoa hồng mỗi khách × số khách trước / sau phải ra đúng hai «phần tăng» đã ghi.
        const { gia, hoa_hong_moi_khach: hh, so_khach: truoc } = c.dau_vao;
        const tong = (sk: any, don: (loai: string) => number) => ["nguoi_lon", "tre_em", "nguoi_cao_tuoi"].reduce((s, l) => s + (sk[l] ?? 0) * don(l), 0);
        assert.equal(tong(b.so_khach, (l) => gia[l]) - tong(truoc, (l) => gia[l]), b.phan_tang_gia_ban, `${c.ma}: phần tăng giá bán`);
        assert.equal(tong(b.so_khach, (l) => gia[l] - hh[l]) - tong(truoc, (l) => gia[l] - hh[l]), b.phan_tang_cong_no, `${c.ma}: phần tăng Tổng công nợ`);
        dem++;
      }
    }
  }
  assert.ok(dem >= 8, `chống bài rỗng: ${dem} lệnh có đáp án`);
});
