// "Giữ" (Hiến chương 5.7; ADR-0049 D2): chuyến không đạt điều kiện thì ở PLANNED, hiện LÝ DO + AI XỬ LÝ. Kiểu `LyDoGiu` và bộ mã là CHỖ SỐNG DUY NHẤT của
// khái niệm này (K9) — máy chủ và màn hình cùng dùng; không lưu cột "giữ", tính lại mỗi lần đọc.
import { test } from "node:test";
import assert from "node:assert/strict";
import { AI_XU_LY, MA_GIU, NHAN_AI_XU_LY, NUT_CAP_NHAT_KHACH, VAI_AI_XU_LY, isMaGiu, lyDoGiu, lyDoTheoMoc, nhanAiXuLy } from "./ly-do-giu.ts";

test("mỗi mã giữ có câu tiếng Việt (không lộ mã kỹ thuật) và đúng một 'ai xử lý' thuộc tập đóng", () => {
  assert.deepEqual([...AI_XU_LY], ["VAN_PHONG", "QUAN_TRI", "QUAN_TRI_TOAN_QUYEN", "TOAN_QUYEN"]);
  for (const a of AI_XU_LY) assert.ok(NHAN_AI_XU_LY[a].trim().length > 0);
  const ma = Object.keys(MA_GIU);
  assert.ok(ma.length >= 25, `bộ mã giữ phải đủ các luật của lượt 1, thấy ${ma.length}`);
  for (const [k, v] of Object.entries(MA_GIU)) {
    assert.match(k, /^[A-Z][A-Z0-9_]+$/, k);
    assert.ok(v.loiNhan.trim().length > 0, `${k}: thiếu câu`);
    assert.doesNotMatch(v.loiNhan, /\b[A-Z]{2,}_[A-Z_]+\b/, `${k}: câu không được lộ mã kỹ thuật`);
    assert.ok((AI_XU_LY as readonly string[]).includes(v.aiXuLy), `${k}: aiXuLy lạ ${v.aiXuLy}`);
  }
});

test("ai xử lý đúng vai: giấy tờ → Quản trị; chính sách / bảng hạng bằng / hợp đồng → Toàn quyền; xếp, tên, chặng → văn phòng; mốc → văn phòng (ADR-0104 Đ1); khoảng nghỉ / nghỉ thiếu → Quản trị (câu gốc, ngoài mốc)", () => {
  const ai = (m: keyof typeof MA_GIU) => MA_GIU[m].aiXuLy;
  for (const m of ["GPLX_THIEU", "GPLX_THIEU_HANG", "GPLX_HET_HAN", "DIEU_KIEN_GIAY_TO_XE", "DIEU_KIEN_GIAY_TO_TAI_XE"] as const) assert.equal(ai(m), "QUAN_TRI", m);
  for (const m of ["CHINH_SACH_RONG", "KHONG_CO_HANG_BANG", "HOP_DONG"] as const) assert.equal(ai(m), "TOAN_QUYEN", m);
  for (const m of ["THIEU_TEN", "THIEU_SUAT", "THUA_SUAT", "CHUA_CO_TAI_XE", "CHUA_CO_NOI_TRA", "CHUA_CO_GIO", "CHUA_CO_NOI_DON", "DON_DA_HUY", "CHANG_DA_DONG", "VUOT_SO_CHO"] as const) {
    assert.equal(ai(m), "VAN_PHONG", m);
  }
  // ADR-0258 Đ3 (chủ chọn 1-a): lượt chưa có nơi đón (chữ tạm) — câu ghép hai chữ đã có, khuôn «chưa có nơi trả».
  assert.deepEqual({ ...MA_GIU.CHUA_CO_NOI_DON }, { loiNhan: "Lượt đưa đón chưa có nơi đón", aiXuLy: "VAN_PHONG" });
  // NỚI có tên (ADR-0104 Đ1 mục 9 ★, 2026-10-08): vượt mốc luôn là điều chỉnh khẩn cấp của người xếp xe → văn phòng.
  assert.deepEqual({ ...MA_GIU.MOC_TOI_THIEU }, { loiNhan: "Đã qua hạn chốt trước giờ xe chạy — người xếp xe điều chỉnh khẩn cấp kèm lý do", aiXuLy: "VAN_PHONG" });
  for (const m of ["KHOANG_NGHI", "NGHI_THIEU"] as const) assert.equal(ai(m), "QUAN_TRI", m);
});

test("ADR-0104 Đ1 mục 9 ★ lyDoTheoMoc: dưới mốc → khoảng nghỉ / nghỉ thiếu / cam kết do văn phòng (giữ chi tiết); ngoài mốc và mã khác → nguyên; gọi lại không đổi", () => {
  const ng = lyDoGiu("KHOANG_NGHI", "CX-1203-02");
  assert.deepEqual(lyDoTheoMoc(ng, false), ng, "ngoài mốc: giữ câu Quản trị phá lệ");
  const ngDuoi = lyDoTheoMoc(ng, true);
  assert.deepEqual(ngDuoi, { ma: "KHOANG_NGHI", loiNhan: "Chưa đủ khoảng nghỉ giữa hai chuyến — người xếp xe điều chỉnh khẩn cấp kèm lý do: CX-1203-02", aiXuLy: "VAN_PHONG" });
  assert.deepEqual(lyDoTheoMoc(ngDuoi, true), ngDuoi, "gọi hai lần không đổi thêm");
  assert.deepEqual(lyDoTheoMoc(lyDoGiu("CAM_KET", "ĐH-1024 xe riêng"), true), { ma: "CAM_KET", loiNhan: "Trái cam kết xe riêng / số chỗ tối thiểu: ĐH-1024 xe riêng", aiXuLy: "VAN_PHONG" });
  assert.deepEqual(lyDoTheoMoc(lyDoGiu("NGHI_THIEU", "CX-1"), true).aiXuLy, "VAN_PHONG");
  for (const ma of ["CAM_KET", "NGHI_THIEU"] as const) assert.deepEqual(lyDoTheoMoc(lyDoGiu(ma), false), lyDoGiu(ma));
  for (const ma of ["MOC_TOI_THIEU", "GPLX_THIEU", "THIEU_GIA", "CHINH_SACH_RONG", "THIEU_TEN"] as const) {
    assert.deepEqual(lyDoTheoMoc(lyDoGiu(ma, "x"), true), lyDoGiu(ma, "x"), `${ma}: không thuộc luật vượt theo mốc`);
  }
});

test("ADR-0056 VK3-A (Đợt 7, C9): CAM_KET — trái cam kết xe riêng / số chỗ → Quản trị phá lệ; THIEU_GIA của Đợt 4 vẫn giữ (Quản trị)", () => {
  assert.deepEqual({ ...MA_GIU.CAM_KET }, { loiNhan: "Trái cam kết xe riêng / số chỗ tối thiểu", aiXuLy: "QUAN_TRI" });
  assert.deepEqual(lyDoGiu("CAM_KET", "ĐH-1024 xe riêng"), { ma: "CAM_KET", loiNhan: "Trái cam kết xe riêng / số chỗ tối thiểu: ĐH-1024 xe riêng", aiXuLy: "QUAN_TRI" });
  assert.equal(MA_GIU.THIEU_GIA.aiXuLy, "QUAN_TRI");
  assert.ok(isMaGiu("CAM_KET") && isMaGiu("THIEU_GIA"));
});

test("lyDoGiu(ma, chiTiet): dựng đúng khoá; chi tiết nối vào câu; mã lạ bị isMaGiu từ chối", () => {
  assert.deepEqual(lyDoGiu("THIEU_TEN"), { ma: "THIEU_TEN", loiNhan: MA_GIU.THIEU_TEN.loiNhan, aiXuLy: "VAN_PHONG" });
  const r = lyDoGiu("THIEU_TEN", "ĐH-1024 thiếu 2");
  assert.equal(r.loiNhan, `${MA_GIU.THIEU_TEN.loiNhan}: ĐH-1024 thiếu 2`);
  assert.deepEqual(Object.keys(r).sort(), ["aiXuLy", "loiNhan", "ma"]);
  assert.equal(isMaGiu("THIEU_TEN"), true);
  for (const bad of ["thieu_ten", "KHONG_CO_MA_NAY", "", null]) assert.equal(isMaGiu(bad), false, String(bad));
});

test("ADR-0050 VK1-B: NOI_HEN_DOI — nơi đón / trả đổi sau khi xếp → văn phòng xử lý (bấm 'cập nhật điểm theo đơn'); câu không lộ mã", () => {
  assert.deepEqual({ ...MA_GIU.NOI_HEN_DOI }, { loiNhan: "Nơi đón / trả đã đổi sau khi xếp — cập nhật điểm", aiXuLy: "VAN_PHONG" });
  assert.deepEqual(lyDoGiu("NOI_HEN_DOI", "ĐH-1024"), { ma: "NOI_HEN_DOI", loiNhan: "Nơi đón / trả đã đổi sau khi xếp — cập nhật điểm: ĐH-1024", aiXuLy: "VAN_PHONG" });
});

test("R-P29 (chủ lần 16): KHACH_DA_DOI — khách trong xe không còn trong đơn → văn phòng bấm nút 'Sửa danh sách khách theo đơn' (chữ nút DÙNG CHUNG); câu không lộ mã", () => {
  assert.equal(NUT_CAP_NHAT_KHACH, "Sửa danh sách khách theo đơn");
  assert.deepEqual({ ...MA_GIU.KHACH_DA_DOI }, { loiNhan: "Khách trong xe không còn trong đơn — bấm Sửa danh sách khách theo đơn", aiXuLy: "VAN_PHONG" });
  assert.deepEqual(lyDoGiu("KHACH_DA_DOI", "ĐH-1024"), { ma: "KHACH_DA_DOI", loiNhan: "Khách trong xe không còn trong đơn — bấm Sửa danh sách khách theo đơn: ĐH-1024", aiXuLy: "VAN_PHONG" });
});

test("ADR-0184 P10: «Ai xử lý» mỗi giá trị có danh sách vai; chữ gom bỏ trùng theo VAI, thứ tự Văn phòng → Quản trị → Toàn quyền; chỉ cặp Kiểm định / Bảo hiểm mang hai vai", () => {
  assert.deepEqual(VAI_AI_XU_LY.QUAN_TRI_TOAN_QUYEN, ["QUAN_TRI", "TOAN_QUYEN"]);
  for (const a of AI_XU_LY) assert.ok(VAI_AI_XU_LY[a].length >= 1, a);
  assert.equal(NHAN_AI_XU_LY.QUAN_TRI_TOAN_QUYEN, "Quản trị, Quản trị hệ thống");
  assert.equal(nhanAiXuLy(["QUAN_TRI_TOAN_QUYEN"]), "Quản trị, Quản trị hệ thống");
  assert.equal(nhanAiXuLy(["QUAN_TRI", "QUAN_TRI_TOAN_QUYEN"]), "Quản trị, Quản trị hệ thống", "không lặp «Quản trị»");
  assert.equal(nhanAiXuLy(["QUAN_TRI_TOAN_QUYEN", "QUAN_TRI"]), "Quản trị, Quản trị hệ thống");
  assert.equal(nhanAiXuLy(["TOAN_QUYEN", "VAN_PHONG", "QUAN_TRI"]), "Văn phòng, Quản trị, Quản trị hệ thống", "thứ tự cố định theo vai, không theo thứ tự vào");
  assert.equal(nhanAiXuLy(["QUAN_TRI_TOAN_QUYEN", "TOAN_QUYEN"]), "Quản trị, Quản trị hệ thống");
  assert.equal(nhanAiXuLy(["VAN_PHONG", "VAN_PHONG"]), "Văn phòng");
  const hai = Object.entries(MA_GIU).filter(([, v]) => v.aiXuLy === "QUAN_TRI_TOAN_QUYEN").map(([k]) => k);
  assert.deepEqual(hai, ["DIEU_KIEN_GIAY_TO_XE_TOAN_QUYEN"]);
});
