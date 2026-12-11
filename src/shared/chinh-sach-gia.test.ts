// SỔ VÀNG CHÍNH SÁCH GIÁ (Hiến chương 5.17; ADR-0266 mục «Bài kiểm» 1). Đọc thẳng `chinh-sach-gia.so-vang.json` (CHỜ KẾ TOÁN xác nhận), không chép số vào đây.
// Thêm: đoạn ngày của form (`doanGia`) khớp TỪNG NGÀY với hàm của máy chủ (`giaTheoNgayDi`) — ADR-0266 bài kiểm 5, khuôn ADR-0229 Đ7.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { chonChinhSach, cungChinhSach, doanGia, giaMotLoaiKhach, giaTheoNgayDi, type ChinhSachGia } from "./chinh-sach-gia.ts";
import type { QuyTacMuaVu } from "./gia-mua-vu.ts";
import type { PaxCode, Prices } from "./order-lines.ts";

type CaGia = {
  ca: string; moTa: string; maDichVu: string; maNhom: string | null; loai: PaxCode; giaHienTai: number | null; ngayDi: string | null;
  gia: number | null; basePrice: number | null; seasonalRuleId: string | null; seasonalIncrease: number; pricePolicyId: string | null;
};
const SO = JSON.parse(readFileSync(new URL("./chinh-sach-gia.so-vang.json", import.meta.url), "utf8")) as {
  trangThai: string;
  chinhSach: ChinhSachGia[];
  quyTac: QuyTacMuaVu[];
  tinhGia: CaGia[];
  cungChinhSach: { ca: string; moTa: string; chinhSachDaChup: string | null; maDichVu: string; ngayMoi: string; cungChinhSach: boolean }[];
};

test("sổ vàng ghi rõ trạng thái xác nhận của Kế toán", () => {
  assert.match(SO.trangThai, /^(CHO_KE_TOAN|DA_XAC_NHAN)/);
});

for (const c of SO.tinhGia) {
  test(`sổ vàng ${c.ca}: ${c.moTa}`, () => {
    const kq = giaMotLoaiKhach({ giaHienTai: c.giaHienTai, loai: c.loai, maDichVu: c.maDichVu, maNhom: c.maNhom, ngayDi: c.ngayDi, chinhSach: SO.chinhSach, quyTac: SO.quyTac });
    assert.deepEqual(kq, { gia: c.gia, basePrice: c.basePrice, seasonalRuleId: c.seasonalRuleId, seasonalIncrease: c.seasonalIncrease, pricePolicyId: c.pricePolicyId });
  });
}

for (const c of SO.cungChinhSach) {
  test(`đổi ngày ${c.ca}: ${c.moTa}`, () => {
    assert.equal(cungChinhSach({ chinhSachDaChup: c.chinhSachDaChup, maDichVu: c.maDichVu, ngayMoi: c.ngayMoi, chinhSach: SO.chinhSach }), c.cungChinhSach);
  });
}

test("thứ tự trong danh sách không đổi kết quả (đảo danh sách chính sách)", () => {
  const dao = [...SO.chinhSach].reverse();
  for (const c of SO.tinhGia) {
    assert.equal(chonChinhSach({ maDichVu: c.maDichVu, ngayDi: c.ngayDi, chinhSach: dao })?.id ?? null, c.pricePolicyId, c.ca);
  }
});

const ngayKe = (ngay: string, buoc: number): string => {
  const d = new Date(`${ngay}T00:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() + buoc);
  return d.toISOString().slice(0, 10);
};

test("bài kiểm 5: đoạn ngày của form khớp TỪNG NGÀY với hàm máy chủ (mọi dịch vụ của sổ vàng, 2027-01-01 → 2028-01-31)", () => {
  const giaHienTai: Prices = { adult: 1_000_000, child: 500_000, senior: null, infant: null };
  for (const ma of ["VE", "VE2", "VE3", "VE4", "VE5", "VE6", "VE7", "VE8", "KHONG_CO"]) {
    const doan = doanGia({ giaHienTai, maDichVu: ma, maNhom: null, chinhSach: SO.chinhSach, quyTac: SO.quyTac, tuNgay: "2027-01-01" });
    for (let i = 1; i < doan.length; i++) assert.ok(doan[i]!.tu > doan[i - 1]!.den, `${ma}: đoạn chồng nhau`);
    for (let ngay = "2027-01-01"; ngay <= "2028-01-31"; ngay = ngayKe(ngay, 1)) {
      const may = giaTheoNgayDi({ giaHienTai, maDichVu: ma, maNhom: null, ngayDi: ngay, chinhSach: SO.chinhSach, quyTac: SO.quyTac }).prices;
      const d = doan.find((x) => x.tu <= ngay && ngay <= x.den);
      assert.deepEqual(d ? d.prices : giaHienTai, may, `${ma} ${ngay}`);
    }
  }
});

test("không chính sách, không mùa vụ ⇒ không đoạn nào; bộ bốn giá giữ nguyên, bản chụp ghi giá hiện tại", () => {
  const giaHienTai: Prices = { adult: 1_000_000, child: null, senior: null, infant: null };
  assert.deepEqual(doanGia({ giaHienTai, maDichVu: "X", maNhom: null, chinhSach: [], quyTac: [], tuNgay: "2027-01-01" }), []);
  const r = giaTheoNgayDi({ giaHienTai, maDichVu: "X", maNhom: null, ngayDi: "2027-05-05", chinhSach: [], quyTac: [] });
  assert.deepEqual(r.prices, giaHienTai);
  assert.deepEqual([...r.chup], [["adult", { basePrice: 1_000_000, seasonalRuleId: null, seasonalIncrease: 0, pricePolicyId: null }]]);
});
