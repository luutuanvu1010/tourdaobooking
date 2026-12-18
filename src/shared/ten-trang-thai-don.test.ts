// ADR-0277 Đ2 — hàm thuần đặt TÊN ở huy hiệu trạng thái của đơn: tám tên, mỗi tổ hợp đầu vào ra đúng một tên (tiêu chí nghiệm thu 10); bảng tham chiếu có đủ tám tên (tiêu chí 13).
import { test } from "node:test";
import assert from "node:assert/strict";
import { NHAN_DANG_CHO_XAC_NHAN, STATUS_LABEL, trangThaiHienThi } from "./order-status-label.ts";
import { TEN_TRANG_THAI, daHoanTienChoTen, duTienChoTen, tenTrangThaiDon, type KhoaTenTrangThai, type VaoTenTrangThai } from "./ten-trang-thai-don.ts";
import { KHAI_NIEM } from "./bang-tham-chieu-khai-niem.ts";

const HAI = [false, true] as const;
const moi = (): VaoTenTrangThai[] => {
  const ra: VaoTenTrangThai[] = [];
  for (const status of ["draft", "confirmed", "cancelled"] as const)
    for (const dangCho of HAI) for (const hoanThanh of HAI) for (const traSau of HAI) for (const duTien of HAI) for (const daHoanTien of HAI)
      ra.push({ status, dangCho, completedAt: hoanThanh ? "2026-12-19T03:00:00.000Z" : null, traSau, duTien, daHoanTien });
  return ra;
};
const don = (x: Partial<VaoTenTrangThai>): VaoTenTrangThai => ({ status: "confirmed", dangCho: false, completedAt: null, traSau: false, duTien: false, daHoanTien: false, ...x });

test("tám tên đúng bảng Đ2 (phương án a): bốn tên đang có lấy từ hằng cũ, bốn tên mới về tiền đúng từng chữ", () => {
  assert.deepEqual(TEN_TRANG_THAI, {
    chua_xac_nhan: "Chưa xác nhận", cho_xac_nhan: "Chờ xác nhận", cho_thanh_toan: "Chờ thanh toán", xac_nhan_cho_thanh_toan: "Xác nhận và chờ thanh toán",
    da_thanh_toan: "Đã thanh toán", hoan_thanh: "Hoàn thành", da_huy: "Đã huỷ", da_hoan_tien: "Đã hoàn tiền",
  });
  assert.equal(TEN_TRANG_THAI.chua_xac_nhan, STATUS_LABEL.draft);
  assert.equal(TEN_TRANG_THAI.cho_xac_nhan, NHAN_DANG_CHO_XAC_NHAN);
  assert.equal(TEN_TRANG_THAI.da_huy, STATUS_LABEL.cancelled);
  assert.equal(TEN_TRANG_THAI.hoan_thanh, trangThaiHienThi({ status: "confirmed", completedAt: "2026-12-19T03:00:00.000Z" }).nhan);
  assert.equal(new Set(Object.values(TEN_TRANG_THAI)).size, 8, "tám tên khác nhau");
});

test("tiêu chí 10: duyệt hết 96 tổ hợp trạng thái × đang chờ × hoàn thành × Trả sau × đủ tiền × hoàn tiền — mỗi tổ hợp ra đúng MỘT tên trong tám tên, đúng luật của bảng Đ2", () => {
  const dem = new Map<KhoaTenTrangThai, number>();
  for (const i of moi()) {
    const mong: KhoaTenTrangThai =
      i.status === "cancelled" ? (i.daHoanTien ? "da_hoan_tien" : "da_huy")
      : i.status === "draft" ? (i.dangCho ? "cho_xac_nhan" : "chua_xac_nhan")
      : i.completedAt !== null ? "hoan_thanh" : i.duTien ? "da_thanh_toan" : i.traSau ? "xac_nhan_cho_thanh_toan" : "cho_thanh_toan";
    const r = tenTrangThaiDon(i);
    assert.equal(r.khoa, mong, JSON.stringify(i));
    assert.equal(r.ten, TEN_TRANG_THAI[mong]);
    assert.ok(Object.hasOwn(TEN_TRANG_THAI, r.khoa));
    dem.set(r.khoa, (dem.get(r.khoa) ?? 0) + 1);
  }
  assert.equal(moi().length, 96);
  assert.equal(dem.size, 8, "cả tám tên đều có tổ hợp sinh ra");
  assert.equal([...dem.values()].reduce((a, b) => a + b, 0), 96);
});

test("từng dòng của bảng Đ2 bằng ví dụ; mốc «Khách đã trả đủ» không phải đầu vào (Đ2 điểm 3)", () => {
  assert.equal(tenTrangThaiDon(don({ status: "draft" })).ten, "Chưa xác nhận");
  assert.equal(tenTrangThaiDon(don({ status: "draft", dangCho: true })).ten, "Chờ xác nhận");
  assert.equal(tenTrangThaiDon(don({})).ten, "Chờ thanh toán");
  assert.equal(tenTrangThaiDon(don({ traSau: true })).ten, "Xác nhận và chờ thanh toán");
  assert.equal(tenTrangThaiDon(don({ duTien: true })).ten, "Đã thanh toán");
  assert.equal(tenTrangThaiDon(don({ traSau: true, duTien: true })).ten, "Đã thanh toán", "đơn Trả sau hết nợ");
  assert.equal(tenTrangThaiDon(don({ completedAt: "2026-12-19T03:00:00.000Z" })).ten, "Hoàn thành");
  assert.equal(tenTrangThaiDon(don({ status: "cancelled" })).ten, "Đã huỷ");
  assert.equal(tenTrangThaiDon(don({ status: "cancelled", daHoanTien: true })).ten, "Đã hoàn tiền");
  // Đơn đã qua bước «Khách đã trả đủ» mà tiền chưa đủ vẫn «Chờ thanh toán»: mốc đó không nằm trong đầu vào, truyền thừa cũng không đổi kết quả.
  const thua = { ...don({}), deliveredAt: "2026-12-19T02:00:00.000Z" };
  assert.equal(tenTrangThaiDon(thua).ten, "Chờ thanh toán");
  // Cờ không thuộc trạng thái của đơn thì không có tác dụng: đơn chưa xác nhận không bao giờ mang tên về tiền, đơn huỷ không bao giờ «Hoàn thành».
  assert.equal(tenTrangThaiDon(don({ status: "draft", duTien: true, completedAt: "x", daHoanTien: true })).ten, "Chưa xác nhận");
  assert.equal(tenTrangThaiDon(don({ status: "cancelled", duTien: true, completedAt: "x", dangCho: true })).ten, "Đã huỷ");
});

test("lớp màu dùng lại lớp đang có: ba tên về tiền theo «Đã xác nhận», «Hoàn thành» theo «Hoàn thành», «Đã hoàn tiền» theo «Đã huỷ», hai tên chưa xác nhận giữ lớp cũ", () => {
  const lop = Object.fromEntries(moi().map((i) => { const r = tenTrangThaiDon(i); return [r.khoa, r.lop]; }));
  assert.deepEqual(lop, {
    chua_xac_nhan: "draft", cho_xac_nhan: "draft", cho_thanh_toan: "confirmed", xac_nhan_cho_thanh_toan: "confirmed", da_thanh_toan: "confirmed",
    hoan_thanh: "completed", da_huy: "cancelled", da_hoan_tien: "cancelled",
  });
  assert.equal(tenTrangThaiDon(don({ completedAt: "x" })).lop, trangThaiHienThi({ status: "confirmed", completedAt: "x" }).khoa);
  assert.ok(!Object.values(lop).includes("delivered"), "không tên nào còn dùng lớp của bước «Khách đã trả đủ»");
});

test("Đ2 điểm 2: «đủ tiền» — đơn Thanh toán ngay theo «đã thu đủ» của cổng mở vé; đơn Trả sau theo số nợ bằng 0", () => {
  assert.equal(duTienChoTen({ thuDu: true, noTraSau: null }), true);
  assert.equal(duTienChoTen({ thuDu: false, noTraSau: null }), false);
  assert.equal(duTienChoTen({ thuDu: false, noTraSau: 0 }), true, "đơn Trả sau hết nợ: đủ tiền dù cổng vé không xét «thu đủ»");
  assert.equal(duTienChoTen({ thuDu: true, noTraSau: 500_000 }), false, "đơn Trả sau còn nợ: chưa đủ");
});

test("bảng Đ2 dòng 8: «Đã hoàn tiền» khi đã có khoản hoàn trả cho khách VÀ không còn khoản hoàn nào chờ chi", () => {
  assert.equal(daHoanTienChoTen({ daChi: 0, choChi: 0 }), false, "đơn huỷ không có tiền");
  assert.equal(daHoanTienChoTen({ daChi: 0, choChi: 300_000 }), false, "đã duyệt hoàn, chưa chi");
  assert.equal(daHoanTienChoTen({ daChi: 200_000, choChi: 100_000 }), false, "chi một phần, còn khoản chờ chi");
  assert.equal(daHoanTienChoTen({ daChi: 300_000, choChi: 0 }), true);
});

test("tiêu chí 13: bảng tham chiếu có đủ tám tên; bốn tên mới «đã chốt» trỏ ADR-0277; ba tên nhóm và «Khách đã trả đủ» nói rõ chỗ dùng mới", () => {
  const theoTen = new Map(KHAI_NIEM.map((k) => [k.ten, k]));
  for (const ten of Object.values(TEN_TRANG_THAI)) assert.ok(theoTen.has(ten), `thiếu khái niệm «${ten}»`);
  for (const ten of ["Chờ thanh toán", "Xác nhận và chờ thanh toán", "Đã thanh toán", "Đã hoàn tiền"]) {
    const k = theoTen.get(ten)!;
    assert.equal(k.trangThai, "da-chot", ten);
    assert.match(k.chuChon, /^2026-12-19 \(.*ADR-0277/u, ten);
    assert.ok(k.giaiNghia.trim().length > 0, ten);
  }
  for (const ten of ["Chưa xác nhận", "Đã xác nhận", "Đã huỷ"]) assert.match(theoTen.get(ten)!.khacVoi, /tên nhóm.*ADR-0277/u, `«${ten}» phải ghi còn là tên nhóm`);
  assert.match(theoTen.get("Khách đã trả đủ")!.khacVoi, /tên bước.*huy hiệu.*ADR-0277/u);
});
