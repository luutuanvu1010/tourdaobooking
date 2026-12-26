// Sổ đại lý đợt 2, Task 12 — luật THUẦN của giao diện: lựa chọn người thu tiền (khách trả cho đại lý / tại quầy nhà cung cấp), ô «Phần tiền này cho»,
// nhãn lý do «Chụp bù», nhãn loại khoản chờ đối chiếu, cảnh báo giảm giá vượt hoa hồng. Đọc qua không gian tên: thiếu tên (trước khi cài) thì từng bài đỏ riêng.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as B from "./ben-kia-hien-thi.ts";
import { NGHIA_HON_DAO, TU_DA_LOAI } from "./bang-tu-giao-dien.ts";

const DL = { benDat: { ten: "Đại Lý A" }, nhaCungCap: [{ partyId: "pty-ncc", ten: "i-resort" }] };
const giaTri = (ds: readonly { value: string }[]) => ds.map((x) => x.value);

test("lựa chọn người thu tiền: đơn khách lẻ / không đủ điều kiện (benKia null) ⇒ chỉ Công ty và Tôi thu — hai lựa chọn mới ẨN", () => {
  assert.deepEqual(giaTri(B.luaChonNguoiThu(null)), ["cong_ty", "toi"]);
  assert.deepEqual(giaTri(B.luaChonNguoiThu({ benDat: null, nhaCungCap: [] })), ["cong_ty", "toi"]);
});

test("lựa chọn người thu tiền: đơn đại lý có quầy nhà cung cấp ⇒ thêm «Khách trả cho đại lý <tên>» và «Khách trả tại quầy <nhà cung cấp>»", () => {
  const ds = B.luaChonNguoiThu(DL);
  assert.deepEqual(giaTri(ds), ["cong_ty", "toi", "ben_dat", "ncc:pty-ncc"]);
  assert.equal(ds[2]!.nhan, "Khách trả cho đại lý Đại Lý A");
  assert.equal(ds[3]!.nhan, "Khách trả tại quầy i-resort");
  // Chỉ có quầy, không có đại lý hưởng ⇒ không có lựa chọn đại lý.
  assert.deepEqual(giaTri(B.luaChonNguoiThu({ benDat: null, nhaCungCap: DL.nhaCungCap })), ["cong_ty", "toi", "ncc:pty-ncc"]);
});

test("giá trị ô chọn → thân gửi máy chủ đúng hợp đồng LanThuInput.nguoiThu", () => {
  assert.equal(B.nguoiThuTuGiaTri("cong_ty"), "cong_ty");
  assert.equal(B.nguoiThuTuGiaTri("toi"), "toi");
  assert.equal(B.nguoiThuTuGiaTri("ben_dat"), "ben_dat");
  assert.deepEqual(B.nguoiThuTuGiaTri("ncc:pty-ncc"), { nhaCungCapPartyId: "pty-ncc" });
  assert.equal(B.laBenKia("ben_dat"), true);
  assert.equal(B.laBenKia("ncc:pty-ncc"), true);
  assert.equal(B.laBenKia("toi"), false);
});

test("ô «Phần tiền này cho»: chỉ hiện khi đơn có dòng làm đại lý (có nhà cung cấp); chọn quầy nhà cung cấp ⇒ khoá vào đúng nhà cung cấp đó (máy chủ 400 nếu khác)", () => {
  assert.deepEqual(B.oThuCho(null, "cong_ty"), { hien: false, khoa: null });
  assert.deepEqual(B.oThuCho({ benDat: { ten: "Đại Lý A" }, nhaCungCap: [] }, "ben_dat"), { hien: false, khoa: null });
  assert.deepEqual(B.oThuCho(DL, "cong_ty"), { hien: true, khoa: null });
  assert.deepEqual(B.oThuCho(DL, "ncc:pty-ncc"), { hien: true, khoa: "pty-ncc" });
  assert.deepEqual(giaTri(B.luaChonThuCho(DL)), ["", "pty-ncc"]);
  assert.equal(B.luaChonThuCho(DL)[0]!.nhan, "Tour Đảo");
  assert.equal(B.luaChonThuCho(DL)[1]!.nhan, "i-resort");
});

test("câu «chờ Kế toán xác nhận»: chỉ cho người KHÔNG ghi sổ khi chọn hai lựa chọn mới; Kế toán ghi thẳng ⇒ không câu", () => {
  assert.match(B.cauChoKeToan("ben_dat", false) ?? "", /chờ Kế toán xác nhận/);
  assert.match(B.cauChoKeToan("ncc:pty-ncc", false) ?? "", /chờ Kế toán xác nhận/);
  assert.equal(B.cauChoKeToan("ben_dat", true), null);
  assert.equal(B.cauChoKeToan("toi", false), null);
  assert.equal(B.cauChoKeToan("cong_ty", false), null);
});

test("Chụp bù: nhãn lời thường cho cả ba lý do của GET /api/orders/cho-chup-bu (R-52) — không lộ mã thô", () => {
  for (const ma of ["co_nguoi_huong", "nhap_tay", "khach_le"] as const) {
    const nhan = B.nhanLyDoChupBu(ma);
    assert.ok(nhan.length > 5 && !nhan.includes("_"), `${ma}: ${nhan}`);
  }
  assert.equal(new Set((["co_nguoi_huong", "nhap_tay", "khach_le"] as const).map(B.nhanLyDoChupBu)).size, 3, "ba nhãn khác nhau");
  assert.match(B.nhanLyDoChupBu("nhap_tay"), /Sửa hoa hồng, nhà cung cấp/);
});

test("nút «Chụp bù» trong khối Phần đối tác: chỉ đơn đã xác nhận chưa có bản chụp, người có ô ghi tay (không nháp)", () => {
  assert.equal(B.hienNutChupBu(true, { duKien: false, chuaChup: true }), true);
  assert.equal(B.hienNutChupBu(false, { duKien: false, chuaChup: true }), false);
  assert.equal(B.hienNutChupBu(true, { duKien: false, chuaChup: false }), false);
  assert.equal(B.hienNutChupBu(true, { duKien: true, chuaChup: false }), false);
});

test("nhãn loại khoản chờ đối chiếu (Trang chủ Kế toán): ba loại; nút xác nhận đúng route", () => {
  assert.equal(B.nhanKhoanDoiChieu({ loai: "ben_dat", benKia: "Đại Lý A" }), "Khách trả cho đại lý Đại Lý A");
  assert.equal(B.nhanKhoanDoiChieu({ loai: "nha_cung_cap", benKia: "i-resort" }), "Khách trả tại quầy i-resort");
  // «Công ty thu» gồm cả khoản tiền mặt người ghi chưa nộp về công ty (nhánh HELD của `PENDING_COMPANY`) — nhãn không được nói «chuyển khoản» (rà chữ Trang chủ 28/10).
  assert.equal(B.nhanKhoanDoiChieu({ loai: "cong_ty", benKia: null }), "Công ty thu");
  assert.equal(B.nutXacNhanDoiChieu("ben_dat"), "Đại lý, nhà cung cấp đã nhận tiền");
  assert.equal(B.nutXacNhanDoiChieu("nha_cung_cap"), "Đại lý, nhà cung cấp đã nhận tiền");
  assert.equal(B.nutXacNhanDoiChieu("cong_ty"), null, "khoản Công ty thu cần mã giao dịch — xác nhận ở trang đơn");
});

test("cảnh báo giảm giá vượt hoa hồng (canhBaoGiamGia.vuot sau xác nhận); trần giảm giá cùng câu với máy chủ", () => {
  const vnd = (n: number) => `${n.toLocaleString("vi-VN")} ₫`;
  assert.equal(B.cauCanhBaoGiamGia(null, vnd), null);
  assert.equal(B.cauCanhBaoGiamGia({ vuot: 50_000 }, vnd), "Giảm giá đang lớn hơn hoa hồng 50.000 ₫ — đại lý chịu phần này.");
  assert.equal(B.CAU_TRAN_HOA_HONG(100_000), "Giảm tối đa 100.000 ₫ (bằng hoa hồng của đơn).");
});

test("lý do giữ «stale» có nút tải lại; lý do khác không", () => {
  assert.equal(B.lyDoCanTaiLai("stale"), true);
  assert.equal(B.lyDoCanTaiLai("reconciling"), false);
});

test("mọi chữ của tệp qua bảng từ ADR-0130", () => {
  const chu = [
    ...B.luaChonNguoiThu(DL).map((x) => x.nhan), ...B.luaChonThuCho(DL).map((x) => x.nhan), B.cauChoKeToan("ben_dat", false)!,
    ...(["co_nguoi_huong", "nhap_tay", "khach_le"] as const).map(B.nhanLyDoChupBu), B.NHAN_O_THU_CHO,
  ];
  for (const c of chu) for (const t of TU_DA_LOAI) assert.ok(!t.cam.test(c.replace(NGHIA_HON_DAO, "")), `«${c}» dính chữ đã loại ${t.cam}`);
});

test("form lập / sửa đơn — ô giảm giá của tài khoản chỉ giá danh mục: Đối tác ĐƯỢC HƯỞNG (máy chủ ép bên đặt về mình) mở ô; Đối tác không hưởng, Thực tập khoá; câu cũ «tạm chưa» bỏ", () => {
  const huong = B.oGiamGiaChiGiaDanhMuc({ laDoiTac: true, laThucTap: false, duocHuong: true });
  assert.equal(huong.khoa, false);
  // ADR-0295 E1 (chủ dự án 26/12/2026): câu gửi cho Đối tác không nói hoa hồng — cả câu dưới ô giảm giá của form.
  assert.equal(huong.cau, "Giảm giá được tới một mức tối đa của đơn; Nền tảng báo số cụ thể nếu vượt khi lưu.");
  const khong = B.oGiamGiaChiGiaDanhMuc({ laDoiTac: true, laThucTap: false, duocHuong: false });
  assert.equal(khong.khoa, true);
  assert.equal(khong.cau, "Đơn này không giảm giá được.");
  for (const c of [huong.cau, khong.cau]) assert.ok(!/hoa hồng/i.test(c), c);
  assert.ok(!khong.cau.includes("tạm chưa"), khong.cau);
  assert.deepEqual(B.oGiamGiaChiGiaDanhMuc({ laDoiTac: false, laThucTap: true, duocHuong: false }), { khoa: true, cau: "Tài khoản Thực tập không được giảm giá.", an: true });
  // ADR-0295 Đ-B (lượt sửa 27/12): chỉ ô của Thực tập thuần được bỏ khỏi màn; ô khoá của Đối tác vẫn hiện kèm lý do.
  assert.equal("an" in khong || "an" in huong, false);
  assert.equal(B.oGiamGiaChiGiaDanhMuc({ laDoiTac: true, laThucTap: true, duocHuong: true }).khoa, true, "Đối tác + Thực tập: máy chủ trần 0");
});

test("form sửa đơn — câu trần theo đơn đã lưu: chỉ khi có người hưởng và tổng hoa hồng đã đủ mức (null = thiếu mức ⇒ không đoán số)", () => {
  assert.equal(B.cauTranGiamGiaForm(null), null);
  assert.match(B.cauTranGiamGiaForm(100_000) ?? "", /^Giảm tối đa 100\.000 ₫ \(bằng hoa hồng của đơn\)\./);
  // ADR-0295 E1 (chủ dự án 26/12/2026): câu gửi cho Đối tác không nói hoa hồng; vai văn phòng (hai dòng trên và bài ADR-0161 dưới) giữ câu cũ.
  assert.equal(B.cauTranDoiTac(790_000), "Giảm tối đa 790.000 ₫ cho đơn này.");
  assert.equal(B.cauTranDoiTac(0), "Đơn này chưa giảm giá được.");
  assert.equal(B.cauTranGiamGiaForm(100_000, false, true), "Giảm tối đa 100.000 ₫ cho đơn này. Số này theo đơn đã lưu; đổi dịch vụ hay số khách thì Nền tảng tính lại khi lưu.");
  assert.equal(B.cauTranGiamGiaForm(100_000, true, true), B.cauTranGiamGiaForm(100_000, false, true), "Đối tác: đơn có dòng vượt cũng không nói hoa hồng, Kế toán");
  assert.match(B.cauTranGiamGiaForm(0, true, true) ?? "", /^Đơn này chưa giảm giá được\. Số này theo đơn đã lưu/);
  assert.equal(B.cauTranGiamGiaForm(null, false, true), null);
});

test("ADR-0161 Đ5 — câu trần khi đơn có dịch vụ hoa hồng vượt giá bán: trần 0 ⇒ chưa giảm được; trần còn số ⇒ nói không tính dịch vụ vượt; không dòng vượt thì câu cũ", () => {
  assert.equal(B.cauTranCoDongVuot(0), "Chưa giảm giá được: mức hoa hồng của dịch vụ trong đơn đang vượt giá bán — nhờ Kế toán xem lại.");
  assert.equal(B.cauTranCoDongVuot(300_000), "Giảm tối đa 300.000 ₫ (không tính dịch vụ có mức hoa hồng vượt giá bán — nhờ Kế toán xem lại).");
  assert.match(B.cauTranGiamGiaForm(300_000, true) ?? "", /^Giảm tối đa 300\.000 ₫ \(không tính dịch vụ có mức hoa hồng vượt giá bán — nhờ Kế toán xem lại\)\. Số này theo đơn đã lưu/);
  assert.match(B.cauTranGiamGiaForm(300_000, true) ?? "", /không tính dịch vụ/);
  assert.match(B.cauTranGiamGiaForm(0, true) ?? "", /^Chưa giảm giá được: mức hoa hồng của dịch vụ trong đơn đang vượt giá bán/);
  assert.equal(B.cauTranGiamGiaForm(null, true), null, "còn dịch vụ thiếu mức ⇒ không đoán số, dù có dòng vượt");
  assert.equal(B.cauTranGiamGiaForm(300_000, false), B.cauTranGiamGiaForm(300_000), "không có dòng vượt ⇒ câu cũ");
  assert.match(B.cauTranGiamGiaForm(300_000, false) ?? "", /^Giảm tối đa 300\.000 ₫ \(bằng hoa hồng của đơn\)\./);
});

// Vòng sửa theo người kiểm Task 12 (Minor 1, 2, 4).
test("khối «Chờ đối chiếu» ở Trang chủ: chỉ người ghi sổ (ledger.write) KHÔNG giữ quyền Đối tác — tài khoản lai Kế toán + Đối tác không thấy", () => {
  const ai = (permissions: string[]) => ({ id: "x", permissions }) as unknown as Parameters<typeof B.coKhoiChoDoiChieu>[0];
  assert.equal(B.coKhoiChoDoiChieu(ai(["ACCOUNTING"])), true);
  assert.equal(B.coKhoiChoDoiChieu(ai(["SUPER_ADMIN"])), true);
  assert.equal(B.coKhoiChoDoiChieu(ai(["ACCOUNTING", "PARTNER"])), false, "lai Kế toán + Đối tác");
  assert.equal(B.coKhoiChoDoiChieu(ai(["SALES"])), false);
  assert.equal(B.coKhoiChoDoiChieu(null), false);
});

test("«Chụp bù cả danh sách» bấm lại: chỉ gửi đơn CHƯA xong; câu kết quả đếm theo lượt này", () => {
  const ds = [{ orderId: "a" }, { orderId: "b" }, { orderId: "c" }];
  assert.deepEqual(B.donChupBuConLai(ds, new Set(["a"])).map((d) => d.orderId), ["b", "c"]);
  assert.deepEqual(B.donChupBuConLai(ds, new Set(["a", "b", "c"])), []);
  assert.equal(B.cauKetQuaChupBu(2, 0), "Đã lấy hoa hồng cho 2 đơn.");
  assert.equal(B.cauKetQuaChupBu(1, 1), "Đã lấy hoa hồng cho 1 đơn; 1 đơn còn thiếu mức — xem câu dưới từng đơn.");
});

test("câu «Bên kia đã nhận»: người xem không được biết tên người thu (tài khoản lai — «Người thu tiền khác») ⇒ nói «bên nhận tiền», không ghép tên giả", () => {
  const c = B.cauBenKiaDaNhan("Người thu tiền khác", "500.000 ₫");
  assert.ok(!c.includes("Người thu tiền khác"), c);
  assert.match(c, /bên nhận tiền xác nhận đã nhận 500\.000 ₫ của khách\?/);
  assert.match(B.cauBenKiaDaNhan("Lê Thu Hà", "500.000 ₫"), /Lê Thu Hà xác nhận đã nhận 500\.000 ₫ của khách\? Từ lúc này khoản này là nợ của Lê Thu Hà với Tour Đảo\./);
});

// ADR-0178 Đ1 mục 2 (Task A5): đơn mang dấu «Khách của đối tác trả cho Công ty» = Tắt — người thu chỉ là hồ sơ của tài khoản Đối tác đã lập đơn.
const TAT = { congTyThu: false, nguoiLapTen: "Đại Lý B", nguoiLapLaBenDatHuong: false };
test("dấu Tắt: tài khoản Đối tác (người lập) chỉ có một lựa chọn «Tôi thu» — không Công ty, không bên kia", () => {
  assert.deepEqual(B.luaChonNguoiThu(null, TAT, true), [{ value: "toi", nhan: "Tôi thu" }]);
  assert.deepEqual(B.luaChonNguoiThu(DL, TAT, true), [{ value: "toi", nhan: "Tôi thu" }]);
});

test("dấu Tắt: văn phòng, hồ sơ người lập là bên đặt được hưởng ⇒ đúng một lựa chọn «Khách trả cho đại lý <tên người lập>», không quầy nhà cung cấp", () => {
  const k = { ...TAT, nguoiLapLaBenDatHuong: true };
  assert.deepEqual(B.luaChonNguoiThu(DL, k, false), [{ value: "ben_dat", nhan: "Khách trả cho đại lý Đại Lý B" }]);
  assert.deepEqual(B.luaChonNguoiThu(null, k, false), [{ value: "ben_dat", nhan: "Khách trả cho đại lý Đại Lý B" }]);
});

test("dấu Tắt: văn phòng, người lập không phải bên đặt được hưởng ⇒ không lựa chọn nào (khối ghi khoản thu nói đối tác tự ghi)", () => {
  assert.deepEqual(B.luaChonNguoiThu(DL, TAT, false), []);
  assert.deepEqual(B.luaChonNguoiThu(null, TAT, false), []);
  assert.equal(B.CAU_DOI_TAC_TU_GHI, "Đối tác lập đơn tự ghi khoản thu của đơn này.");
});

test("dấu Bật / không dấu (kenhThu null hoặc congTyThu true) ⇒ giữ nguyên lựa chọn như trước", () => {
  for (const k of [null, undefined, { congTyThu: true, nguoiLapTen: "Đại Lý B", nguoiLapLaBenDatHuong: true }]) {
    assert.deepEqual(giaTri(B.luaChonNguoiThu(null, k, false)), ["cong_ty", "toi"]);
    assert.deepEqual(giaTri(B.luaChonNguoiThu(DL, k, false)), ["cong_ty", "toi", "ben_dat", "ncc:pty-ncc"]);
    assert.deepEqual(giaTri(B.luaChonNguoiThu(null, k, true)), ["cong_ty", "toi"]);
  }
});

// Vòng sửa cuối Phần A (kiểm độc lập I-1): ô người thu của Kế toán («Sửa khoản thu đã ghi», «Ghi bù khoản thu») ở đơn dấu Tắt — đúng một lựa chọn là hồ sơ người lập,
// không «Công ty», kể cả khi danh sách người đang giữ tiền không còn người lập (đối tác đã nộp hết).
const THUONG = [{ value: "cong_ty", nhan: "Công ty" }, { value: "pty-nv", nhan: "Nhân Viên Giữ" }];
test("ô người thu của Kế toán, dấu Tắt: đúng một lựa chọn = hồ sơ người lập (value = partyId), không Công ty, không người giữ khác", () => {
  const k = { congTyThu: false, nguoiLapTen: "Đại Lý B", nguoiLapLaBenDatHuong: false, nguoiLapPartyId: "pty-dl-b" };
  assert.deepEqual(B.luaChonNguoiThuSoKeToan(k, THUONG), [{ value: "pty-dl-b", nhan: "Đại Lý B (người lập đơn)" }]);
  assert.deepEqual(B.luaChonNguoiThuSoKeToan(k, []), [{ value: "pty-dl-b", nhan: "Đại Lý B (người lập đơn)" }], "người lập đã nộp hết vẫn có lựa chọn");
  assert.deepEqual(B.luaChonNguoiThuSoKeToan({ ...k, nguoiLapPartyId: null, nguoiLapTen: null }, THUONG), [], "người lập chưa gắn hồ sơ ⇒ không lựa chọn nào");
});

test("ô người thu của Kế toán, dấu Bật / không dấu ⇒ giữ nguyên danh sách thường", () => {
  for (const k of [null, undefined, { congTyThu: true, nguoiLapTen: "Đại Lý B", nguoiLapLaBenDatHuong: true, nguoiLapPartyId: "pty-dl-b" }]) assert.deepEqual(B.luaChonNguoiThuSoKeToan(k, THUONG), THUONG);
});

test("dấu Tắt: câu thay form «Ghi khoản thu đòi được»", () => {
  assert.equal(B.CAU_KHONG_GHI_DOI_DUOC, "Đơn này chỉ nhận tiền khách trả cho đối tác đã lập đơn nên Công ty không ghi khoản thu đòi được.");
});

test("«Ghi sổ theo phân định», phần sửa khoản thu: Bật / không dấu ⇒ Công ty; Tắt ⇒ { partyId người lập }; Tắt mà người lập chưa gắn hồ sơ ⇒ null (ẩn phần sửa)", () => {
  const k = { congTyThu: false, nguoiLapTen: "Đại Lý B", nguoiLapLaBenDatHuong: false, nguoiLapPartyId: "pty-dl-b" };
  assert.equal(B.nguoiThuSuaPhanDinh(null), "cong_ty");
  assert.equal(B.nguoiThuSuaPhanDinh({ ...k, congTyThu: true }), "cong_ty");
  assert.deepEqual(B.nguoiThuSuaPhanDinh(k), { partyId: "pty-dl-b" });
  assert.equal(B.nguoiThuSuaPhanDinh({ ...k, nguoiLapPartyId: null }), null);
});

test("ADR-0225 Đ2: đơn chỉ thu hộ tiền mặt — bỏ «Công ty (vào tài khoản công ty)»; ô Hình thức phía Tour Đảo chỉ «Tiền mặt», Đối tác và khách trả bên kia giữ đủ", async () => {
  const { luaChonNguoiThu: chon, hinhThucChoPhep } = await import("./ben-kia-hien-thi.ts");
  const benKia = { benDat: { ten: "Đại Lý A" }, nhaCungCap: [{ partyId: "pty-ncc", ten: "i-resort" }] };
  assert.ok(!chon(benKia, null, false, true).some((c) => c.value === "cong_ty"));
  assert.ok(chon(benKia, null, false, false).some((c) => c.value === "cong_ty"), "đơn không dấu giữ như cũ");
  assert.deepEqual(chon(benKia, null, false, true).map((c) => c.value), chon(benKia, null).map((c) => c.value).filter((v) => v !== "cong_ty"), "chỉ bớt đúng một lựa chọn");
  assert.deepEqual(hinhThucChoPhep({ chiTienMat: true, laDoiTac: false, nguoiThu: "toi" }), ["CASH"]);
  assert.deepEqual(hinhThucChoPhep({ chiTienMat: true, laDoiTac: false, nguoiThu: "cong_ty" }), ["CASH"]);
  assert.deepEqual(hinhThucChoPhep({ chiTienMat: true, laDoiTac: false, nguoiThu: "ben_dat" }), ["BANK_TRANSFER", "CASH", "OTHER"]);
  assert.deepEqual(hinhThucChoPhep({ chiTienMat: true, laDoiTac: true, nguoiThu: "toi" }), ["BANK_TRANSFER", "CASH", "OTHER"]);
  assert.deepEqual(hinhThucChoPhep({ chiTienMat: false, laDoiTac: false, nguoiThu: "toi" }), ["BANK_TRANSFER", "CASH", "OTHER"]);
});

test("đơn luật sổ mới (ADR-0284 Đ7): văn phòng chỉ còn «Tôi thu» và «Khách trả tại quầy»; tài khoản Đối tác không có lựa chọn nào; kênh thu Tắt cũng vậy, câu thay form không bảo đối tác tự ghi", () => {
  assert.deepEqual(giaTri(B.luaChonNguoiThu(DL, null, false, true, true)), ["toi", "ncc:pty-ncc"]);
  assert.deepEqual(giaTri(B.luaChonNguoiThu(DL, null, false, false, true)), ["toi", "ncc:pty-ncc"], "không dựa vào cờ chỉ tiền mặt");
  assert.deepEqual(B.luaChonNguoiThu(DL, null, true, true, true), []);
  const tat = { congTyThu: false as const, nguoiLapTen: "Đại Lý A", nguoiLapLaBenDatHuong: true, nguoiLapPartyId: "p" };
  for (const doiTac of [true, false]) assert.deepEqual(B.luaChonNguoiThu(DL, tat, doiTac, true, true), []);
  assert.equal(B.cauThayFormGhiThu(true), "Đơn này không ghi tiền khách trả cho đối tác vào sổ. Hãy sửa số trên đơn.");
  assert.equal(B.cauThayFormGhiThu(false), B.CAU_DOI_TAC_TU_GHI);
});
