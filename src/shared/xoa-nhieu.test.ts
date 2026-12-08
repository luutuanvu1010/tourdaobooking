// Luật thuần «Xoá nhiều đơn» (đặc tả 2026-12-05-xoa-nhieu-don): xoá LẦN LƯỢT, đơn bị máy chủ từ chối thì bỏ qua kèm lý do; không rõ kết quả thì dừng.
import { test } from "node:test";
import assert from "node:assert/strict";
import { LY_DO_BO_LUOT_KHI_XOA, LY_DO_BO_LUOT_KHI_XOA_LE, TOI_DA_XOA_NHIEU, cauKetQuaXoaLe, cauTongKet, chayXoaNhieu, chonTatCa, thanLenhHuyNhieu, thanLenhHuyXoaLe, thanLenhXoaNhieu, thanLenhXoaNhieuDichVu } from "./xoa-nhieu.ts";

const don = (...ma: string[]) => ma.map((m) => ({ id: m.toLowerCase(), maDon: m }));
const loi = (status: number, code: string, message: string) => Object.assign(new Error(message), { status, code });

test("trần một lượt là 50", () => assert.equal(TOI_DA_XOA_NHIEU, 50));

test("xoá lần lượt, đơn bị từ chối bỏ qua kèm câu máy chủ; đơn giữ vé thêm lối đi", async () => {
  const goi: string[] = [];
  let dangChay = 0;
  const kq = await chayXoaNhieu(don("A", "B", "C", "D", "E"), async (id) => {
    assert.equal(++dangChay, 1, "không gửi song song");
    goi.push(id);
    await new Promise((r) => setTimeout(r, 1));
    dangChay--;
    if (id === "b") throw loi(409, "don_con_ve_mo", "Còn 1 vé đã cấp chưa đóng.");
    if (id === "c") throw loi(409, "bo_qua_don_co_tien", "Đơn đã có tiền.");
    if (id === "d") throw loi(503, "unavailable", "Chưa kiểm được.");
  });
  assert.deepEqual(goi, ["a", "b", "c", "d", "e"]);
  assert.deepEqual(kq.daXoa, ["A", "E"]);
  assert.deepEqual(kq.boQua, [
    { maDon: "B", lyDo: "Còn 1 vé đã cấp chưa đóng. Huỷ đơn trước rồi mới xoá." },
    { maDon: "C", lyDo: "Đơn đã có tiền." },
    { maDon: "D", lyDo: "Chưa kiểm được." },
  ]);
  assert.equal(kq.chuaRo, null);
  assert.deepEqual(kq.chuaThu, []);
  assert.equal(cauTongKet(kq), "Đã xoá 2 đơn. Bỏ qua 3 đơn.");
});

for (const [ten, nem] of [
  ["mất mạng", () => new TypeError("fetch failed")],
  ["máy chủ lỗi 500", () => loi(500, "error", "Có lỗi.")],
  ["lần bấm trước còn đang xử lý", () => loi(409, "dang_xu_ly", "Đang xử lý.")],
] as const) {
  test(`${ten} giữa chừng ⇒ dừng: đơn đang gửi «chưa rõ», phần sau «chưa thử»`, async () => {
    const kq = await chayXoaNhieu(don("A", "B", "C"), async (id) => { if (id === "b") throw nem(); });
    assert.deepEqual(kq.daXoa, ["A"]);
    assert.equal(kq.chuaRo, "B");
    assert.deepEqual(kq.chuaThu, ["C"]);
    assert.equal(cauTongKet(kq), "Đã xoá 1 đơn. Bỏ qua 0 đơn. Đã dừng giữa chừng.");
  });
}

test("mất quyền giữa chừng ⇒ dừng, đơn đó chưa xoá nên nằm trong «chưa thử», kèm câu máy chủ", async () => {
  const kq = await chayXoaNhieu(don("A", "B"), async () => { throw loi(403, "khong_co_quyen_xoa_nhieu", "Chỉ Toàn quyền."); });
  assert.deepEqual(kq.chuaThu, ["A", "B"]);
  assert.equal(kq.chuaRo, null);
  assert.equal(kq.viSaoDung, "Chỉ Toàn quyền.");
});

test("cổng chung từ chối (mất vai giữa chừng) ⇒ dừng, không lặp cùng một câu cho mọi đơn", async () => {
  let n = 0;
  const kq = await chayXoaNhieu(don("A", "B", "C"), async () => { n++; throw loi(403, "forbidden", "Không có quyền."); });
  assert.equal(n, 1);
  assert.deepEqual(kq.chuaThu, ["A", "B", "C"]);
});

test("M2: đơn mà lượt trước (kết quả «chưa rõ») đã xoá ⇒ máy chủ trả `da_xoa`, tính là ĐÃ XOÁ, không phải bỏ qua", async () => {
  const kq = await chayXoaNhieu(don("A", "B"), async (id) => { if (id === "a") throw loi(409, "da_xoa", "Dữ liệu này đã bị xoá"); });
  assert.deepEqual(kq.daXoa, ["A", "B"]);
  assert.deepEqual(kq.boQua, []);
  assert.equal(cauTongKet(kq), "Đã xoá 2 đơn. Bỏ qua 0 đơn.");
});

test("M2: mỗi lượt gửi thân lệnh riêng (mã lượt) ⇒ vé chống ghi trùng của lượt trước không bị dùng lại, máy chủ không phát lại «lần trước đã ghi»", () => {
  const a = thanLenhXoaNhieu("Khách huỷ", "luot-1");
  const b = thanLenhXoaNhieu("Khách huỷ", "luot-2");
  assert.deepEqual(a, { lyDo: "Khách huỷ", nhieuDon: true, luot: "luot-1" });
  assert.notEqual(JSON.stringify(a), JSON.stringify(b), "vé ADR-0094 khoá theo thân lệnh: hai lượt phải khác thân");
  assert.equal(JSON.stringify(thanLenhXoaNhieu("Khách huỷ", "luot-1")), JSON.stringify(a), "trong một lượt, gửi lại vẫn cùng thân (cùng vé)");
});

test("M3: hết phiên đăng nhập giữa chừng ⇒ dừng, giữ bảng kết quả; đơn đó và phần sau vào «chưa thử», kèm câu máy chủ", async () => {
  let n = 0;
  const kq = await chayXoaNhieu(don("A", "B", "C"), async (id) => { n++; if (id === "b") throw loi(401, "unauthenticated", "Chưa đăng nhập hoặc đã hết hạn đăng nhập."); });
  assert.equal(n, 2, "không gửi tiếp sau khi hết phiên");
  assert.deepEqual(kq.daXoa, ["A"]);
  assert.deepEqual(kq.chuaThu, ["B", "C"]);
  assert.equal(kq.chuaRo, null);
  assert.equal(kq.viSaoDung, "Chưa đăng nhập hoặc đã hết hạn đăng nhập.");
});

test("báo tiến độ trước mỗi đơn", async () => {
  const moc: string[] = [];
  await chayXoaNhieu(don("A", "B"), async () => {}, (i, n) => moc.push(`${i}/${n}`));
  assert.deepEqual(moc, ["1/2", "2/2"]);
});

// Đợt 2 (đặc tả 2026-12-06-xoa-nhieu-don-dot-2): đơn còn vé / còn khách ⇒ máy huỷ trước (lệnh Huỷ đơn có sẵn) rồi xoá lại MỘT lần.
test("đợt 2: còn vé ⇒ huỷ rồi xoá lại; huỷ bị từ chối ⇒ bỏ qua kèm câu của lệnh huỷ; xoá lại vẫn vướng khách ⇒ «đã huỷ, chưa xoá»", async () => {
  const daHuy = new Set<string>();
  const goi: string[] = [];
  const kq = await chayXoaNhieu(
    don("A", "C", "D", "E", "F"),
    async (id) => {
      goi.push(`xoa:${id}`);
      if (id === "c" && !daHuy.has(id)) throw loi(409, "don_con_ve_mo", "Còn 2 vé đã cấp chưa đóng.");
      if (id === "d" || id === "e") throw loi(409, "don_con_ve_mo", "Còn 1 vé đã cấp chưa đóng.");
      if (id === "f") throw loi(409, "don_con_khach_tren_chuyen", "Còn 3 khách trên chuyến chưa chạy xong.");
    },
    undefined,
    async (id) => {
      goi.push(`huy:${id}`);
      if (id === "d") throw loi(409, "bo_qua_don_co_tien", "Đơn đã có tiền mà còn vé hoặc khách trên chuyến: huỷ tay trước để Kế toán lo phần tiền.");
      if (id === "e") throw loi(409, "ve_da_dung", "Vé khách đã dùng.");
      daHuy.add(id);
    },
  );
  assert.deepEqual(goi, ["xoa:a", "xoa:c", "huy:c", "xoa:c", "xoa:d", "huy:d", "xoa:e", "huy:e", "xoa:f", "huy:f", "xoa:f"]);
  assert.deepEqual(kq.daXoa, ["A", "C"]);
  assert.deepEqual(kq.huyTruoc, ["C"]);
  assert.deepEqual(kq.boQua, [
    { maDon: "D", lyDo: "Đơn đã có tiền mà còn vé hoặc khách trên chuyến: huỷ tay trước để Kế toán lo phần tiền." },
    { maDon: "E", lyDo: "Vé khách đã dùng." },
  ]);
  assert.deepEqual(kq.daHuyChuaXoa, [{ maDon: "F", lyDo: "Còn 3 khách trên chuyến chưa chạy xong. Chờ chuyến chạy xong rồi xoá lại." }]);
  assert.equal(cauTongKet(kq), "Đã xoá 2 đơn (1 đơn máy huỷ trước). Đã huỷ, chưa xoá 1 đơn. Bỏ qua 2 đơn.");
});

test("đợt 2: đơn đã huỷ sẵn mà còn vé ⇒ lệnh huỷ báo không đổi được trạng thái ⇒ bỏ qua bằng câu của lệnh XOÁ (nói đúng chỗ vướng)", async () => {
  const kq = await chayXoaNhieu(don("A"), async () => { throw loi(409, "don_con_ve_mo", "Còn 1 vé đã cấp chưa đóng."); }, undefined, async () => {
    throw loi(409, "invalid_transition", "Không đổi được từ Đã huỷ sang Đã huỷ.");
  });
  // Lượt có lệnh huỷ: KHÔNG nối câu khuyên «Huỷ đơn trước…» — đơn đã huỷ rồi, lời khuyên đó sai (phiên điều phối báo 07/12).
  assert.deepEqual(kq.boQua, [{ maDon: "A", lyDo: "Còn 1 vé đã cấp chưa đóng." }]);
});

test("đợt 2: lệnh huỷ mất mạng ⇒ dừng «chưa rõ» (không biết đơn đã huỷ chưa); lệnh huỷ hết phiên ⇒ dừng cả lượt", async () => {
  const k1 = await chayXoaNhieu(don("A", "B"), async () => { throw loi(409, "don_con_ve_mo", "Còn vé."); }, undefined, async () => { throw new TypeError("fetch failed"); });
  assert.equal(k1.chuaRo, "A");
  assert.deepEqual(k1.chuaThu, ["B"]);
  const k2 = await chayXoaNhieu(don("A", "B"), async () => { throw loi(409, "don_con_ve_mo", "Còn vé."); }, undefined, async () => { throw loi(401, "unauthenticated", "Hết phiên."); });
  assert.deepEqual(k2.chuaThu, ["A", "B"]);
  assert.equal(k2.viSaoDung, "Hết phiên.");
});

test("đợt 2: «Chọn tất cả» — danh sách 80 đơn tick 50 đơn đầu; giữ đơn đã chọn; đủ rồi thì bấm lần nữa bỏ hết; danh sách 3 đơn chọn đủ 3", () => {
  const ids = Array.from({ length: 80 }, (_, i) => `d${i}`);
  const a = chonTatCa(ids, new Set());
  assert.equal(a.size, 50);
  assert.ok(a.has("d0") && a.has("d49") && !a.has("d50"));
  const b = chonTatCa(ids, new Set(["d70"]));
  assert.equal(b.size, 50);
  assert.ok(b.has("d70") && !b.has("d49"), "đơn đã chọn được giữ, không vượt 50");
  assert.equal(chonTatCa(ids, a).size, 0);
  assert.deepEqual([...chonTatCa(["x", "y", "z"], new Set(["y"]))].sort(), ["x", "y", "z"]);
  assert.equal(chonTatCa(["x", "y", "z"], new Set(["x", "y", "z"])).size, 0);
});

test("đợt 2: thân lệnh huỷ kiểu nhiều đơn — lý do «Khác» kèm lý do người xoá gõ, trống thì «Xoá nhiều đơn»; cùng mã lượt", () => {
  assert.deepEqual(thanLenhHuyNhieu("Khách huỷ", "l1"), { status: "cancelled", lyDo: "OTHER", ghiChu: "Khách huỷ", nhieuDon: true, luot: "l1" });
  assert.equal(thanLenhHuyNhieu("", "l1").ghiChu, "Xoá nhiều đơn");
  // Lý do xoá qua được bộ chặn của lệnh Xoá (từ 9 chữ số) nhưng lệnh Huỷ chặn từ 8 chữ số (hasLongDigitRun) ⇒ ghi chú huỷ dùng chữ mặc định, không để lệnh huỷ trả 400 cho mọi đơn.
  assert.equal(thanLenhHuyNhieu("Đơn 1234 5678", "l1").ghiChu, "Xoá nhiều đơn");
  assert.equal(thanLenhHuyNhieu("Lý do 123-456-78", "l1").ghiChu, "Xoá nhiều đơn");
});

// Xoá nhiều dịch vụ (đặc tả 2026-12-07-xoa-nhieu-dich-vu): cùng vòng xoá lần lượt, không lệnh huỷ; câu tổng kết nói «dịch vụ»; thân lệnh mang cờ `nhieuDichVu`.
test("xoá nhiều dịch vụ: dịch vụ còn vướng bị bỏ qua kèm câu máy chủ, không thêm lời khuyên của đơn; câu tổng kết nói «dịch vụ»; mất quyền xoá nhiều thì dừng cả lượt", async () => {
  const dv = don("Tour A", "Tour B", "Tour C");
  const kq = await chayXoaNhieu(dv, async (id) => {
    if (id === "tour b") throw loi(409, "con_vuong", "Dịch vụ còn 1 đơn chưa xong.");
  });
  assert.deepEqual(kq.daXoa, ["Tour A", "Tour C"]);
  assert.deepEqual(kq.boQua, [{ maDon: "Tour B", lyDo: "Dịch vụ còn 1 đơn chưa xong." }]);
  assert.equal(cauTongKet(kq, "dịch vụ"), "Đã xoá 2 dịch vụ. Bỏ qua 1 dịch vụ.");
  const kq2 = await chayXoaNhieu(dv, async () => {
    throw loi(403, "khong_co_quyen_xoa_nhieu", "Chỉ Quản trị hệ thống được xoá nhiều dịch vụ một lượt.");
  });
  assert.deepEqual(kq2.chuaThu, ["Tour A", "Tour B", "Tour C"]);
  assert.equal(kq2.viSaoDung, "Chỉ Quản trị hệ thống được xoá nhiều dịch vụ một lượt.");
  assert.deepEqual(thanLenhXoaNhieuDichVu("Dọn", "l1"), { lyDo: "Dọn", nhieuDichVu: true, luot: "l1" });
});

// Đặc tả 2026-12-08-xem-tung-ve-cua-don (chủ 08/12 «Cho tự bỏ lượt quét», «Giữ, làm đi»): huỷ bị từ chối ĐÚNG vì vé đã dùng ⇒ máy bỏ lượt quét của đơn, huỷ lại, xoá lại.
test("tự bỏ lượt quét: chỉ khi huỷ trả `don_co_ve_da_dung`; bỏ xong huỷ lại rồi xoá; đơn đã bỏ lượt luôn hiện ở nhóm riêng kèm số lượt, kể cả khi vẫn chưa xoá được", async () => {
  const daBo = new Set<string>();
  const daHuy = new Set<string>();
  const goi: string[] = [];
  const kq = await chayXoaNhieu(
    don("A", "B", "C"),
    async (id) => {
      goi.push(`xoa:${id}`);
      if (!daHuy.has(id)) throw loi(409, "don_con_ve_mo", "Còn 2 vé đã cấp chưa đóng.");
      if (id === "c") throw loi(409, "don_con_khach_tren_chuyen", "Còn 1 khách trên chuyến chưa chạy xong.");
    },
    undefined,
    async (id) => {
      goi.push(`huy:${id}`);
      if (id !== "b" && !daBo.has(id)) throw loi(409, "don_co_ve_da_dung", "Đơn có vé đã dùng. Bỏ lượt quét trước khi huỷ.");
      daHuy.add(id);
    },
    async (id) => { goi.push(`bo:${id}`); daBo.add(id); return id === "a" ? 2 : 1; },
  );
  assert.deepEqual(goi, ["xoa:a", "huy:a", "bo:a", "huy:a", "xoa:a", "xoa:b", "huy:b", "xoa:b", "xoa:c", "huy:c", "bo:c", "huy:c", "xoa:c"]);
  assert.deepEqual(kq.daXoa, ["A", "B"]);
  assert.deepEqual(kq.huyTruoc, ["A", "B"]);
  assert.deepEqual(kq.boLuot, [{ maDon: "A", soLuot: 2 }, { maDon: "C", soLuot: 1 }]);
  assert.deepEqual(kq.daHuyChuaXoa.map((x) => x.maDon), ["C"]);
  assert.match(cauTongKet(kq), /Đã bỏ 3 lượt quét của 2 đơn\./);
});

test("tự bỏ lượt quét: không có hàm bỏ lượt ⇒ như trước, bỏ qua bằng câu của lệnh huỷ; bỏ lượt lỗi rõ ⇒ bỏ qua đơn đó, đi tiếp; lỗi không rõ ⇒ dừng «chưa rõ»", async () => {
  const huyChan = async () => { throw loi(409, "don_co_ve_da_dung", "Đơn có vé đã dùng. Bỏ lượt quét trước khi huỷ."); };
  const xoaChan = async () => { throw loi(409, "don_con_ve_mo", "Còn 1 vé đã cấp chưa đóng."); };
  const cu = await chayXoaNhieu(don("A"), xoaChan, undefined, huyChan);
  assert.deepEqual(cu.boQua, [{ maDon: "A", lyDo: "Đơn có vé đã dùng. Bỏ lượt quét trước khi huỷ." }]);
  assert.deepEqual(cu.boLuot, []);
  const ro = await chayXoaNhieu(don("A", "B"), xoaChan, undefined, huyChan, async (id) => { if (id === "a") throw loi(404, "not_found", "Không tìm thấy lượt quét."); return 0; });
  assert.deepEqual(ro.boQua.map((x) => x.maDon), ["A", "B"]);
  const mat = await chayXoaNhieu(don("A", "B"), xoaChan, undefined, huyChan, async () => { throw new TypeError("Failed to fetch"); });
  assert.equal(mat.chuaRo, "A");
  assert.deepEqual(mat.chuaThu, ["B"]);
});

test("xoá lẻ (đặc tả 2026-12-08 §8): cùng chuỗi xoá → huỷ → bỏ lượt → huỷ lại → xoá; câu kết quả null khi đã xoá, câu rõ khi chưa", async () => {
  const daBo = new Set<string>();
  let daHuy = false;
  const kq = await chayXoaNhieu(don("A"), async () => { if (!daHuy) throw loi(409, "don_con_ve_mo", "Còn 2 vé đã cấp chưa đóng."); },
    undefined, async () => { if (!daBo.has("a")) throw loi(409, "don_co_ve_da_dung", "Đơn có vé đã dùng."); daHuy = true; }, async (id) => { daBo.add(id); return 2; });
  assert.deepEqual(kq.daXoa, ["A"]);
  assert.equal(cauKetQuaXoaLe(kq), null);
  // Đơn có tiền: máy chủ từ chối lệnh huỷ kiểu xoá (cờ nhiều đơn) ⇒ không huỷ, câu từ chối nguyên văn.
  const tien = await chayXoaNhieu(don("A"), async () => { throw loi(409, "don_con_ve_mo", "Còn 1 vé đã cấp chưa đóng."); },
    undefined, async () => { throw loi(409, "bo_qua_don_co_tien", "Đơn đã có tiền, không huỷ để xoá."); });
  assert.equal(cauKetQuaXoaLe(tien), "Đơn đã có tiền, không huỷ để xoá.");
  let huy2 = false;
  const chuaXoa = await chayXoaNhieu(don("A"), async () => { if (huy2) throw loi(409, "don_con_khach_tren_chuyen", "Còn 1 khách trên chuyến chưa chạy xong."); throw loi(409, "don_con_ve_mo", "Còn 1 vé đã cấp chưa đóng."); },
    undefined, async () => { huy2 = true; });
  assert.equal(cauKetQuaXoaLe(chuaXoa), "Máy đã huỷ đơn nhưng chưa xoá được: Còn 1 khách trên chuyến chưa chạy xong. Chờ chuyến chạy xong rồi xoá lại.");
  const mat = await chayXoaNhieu(don("A"), async () => { throw new TypeError("Failed to fetch"); });
  assert.equal(cauKetQuaXoaLe(mat), "Chưa rõ đơn đã xoá chưa. Tải lại trang để xem.");
  const quyen = await chayXoaNhieu(don("A"), async () => { throw loi(403, "khong_co_quyen_xoa", "Bạn không có quyền xoá."); });
  assert.equal(cauKetQuaXoaLe(quyen), "Bạn không có quyền xoá.");
});

test("xoá lẻ: lý do bỏ lượt riêng (5–300 ký tự, không chữ số) và ghi chú huỷ mặc định «Xoá đơn»", () => {
  assert.notEqual(LY_DO_BO_LUOT_KHI_XOA_LE, LY_DO_BO_LUOT_KHI_XOA);
  assert.ok(LY_DO_BO_LUOT_KHI_XOA_LE.length >= 5 && LY_DO_BO_LUOT_KHI_XOA_LE.length <= 300 && !/\d/.test(LY_DO_BO_LUOT_KHI_XOA_LE));
  assert.deepEqual(thanLenhHuyXoaLe("", "l1"), { status: "cancelled", lyDo: "OTHER", ghiChu: "Xoá đơn", nhieuDon: true, luot: "l1" });
  assert.equal(thanLenhHuyNhieu("", "l1").ghiChu, "Xoá nhiều đơn");
});
