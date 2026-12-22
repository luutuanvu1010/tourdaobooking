// "GIỮ" — chỗ sống DUY NHẤT của khái niệm này (ADR-0049 D2; Hiến chương 5.7; K9). Chuyến không đạt điều kiện thì ở PLANNED và hiện LÝ DO + AI XỬ LÝ
// (văn phòng / Quản trị / Toàn quyền). Không lưu cột "giữ": máy chủ và màn hình tính lại mỗi lần đọc bằng các hàm thuần ở `dieu-phoi-kiem.ts`, mọi hàm đó
// trả mã thuộc bộ `MA_GIU` dưới đây. Cùng bộ mã dùng cho lý do CHẶN một lệnh xếp/tạo/sửa chuyến (409 kèm lý do bằng lời) và lý do CẦN PHÁ LỆ (luật cấu hình).
// Logic thuần, không I/O, không import module. Câu chữ không bao giờ chứa tên khách, năm sinh, SĐT, số giấy tờ (LC-18); phần `chiTiet` chỉ là mã đơn,
// mã chuyến, biển số, con số.

/**
 * "Ai xử lý" = tập ĐÓNG bốn giá trị (không chữ tự do). Mỗi giá trị ứng với một DANH SÁCH VAI (`VAI_AI_XU_LY`); giá trị `QUAN_TRI_TOAN_QUYEN` (ADR-0184, chủ 2026-11-08
 * «Quản trị và toàn quyền» — xe thiếu Kiểm định / Bảo hiểm) ứng với HAI vai. Chữ hiện ra luôn đi qua `nhanAiXuLy` — gom nhiều lý do, bỏ trùng theo VAI rồi mới đổi ra tên.
 */
export const AI_XU_LY = ["VAN_PHONG", "QUAN_TRI", "QUAN_TRI_TOAN_QUYEN", "TOAN_QUYEN"] as const;
/** Chữ NÚT của lệnh "Sửa danh sách khách theo đơn" (R-P29, chủ lần 16 — route `POST /api/van-chuyen/chuyen/:id/cap-nhat-khach`) — màn và câu lý do giữ dùng CHUNG. */
export const NUT_CAP_NHAT_KHACH = "Sửa danh sách khách theo đơn";
export type AiXuLy = (typeof AI_XU_LY)[number];
/** Tên VAI; thứ tự khai báo = thứ tự khi ghép chữ: Văn phòng → Quản trị → Toàn quyền. */
const TEN_VAI = { VAN_PHONG: "Văn phòng", QUAN_TRI: "Quản trị", TOAN_QUYEN: "Quản trị hệ thống" } as const;
export type VaiXuLy = keyof typeof TEN_VAI;
export const VAI_AI_XU_LY: Readonly<Record<AiXuLy, readonly VaiXuLy[]>> = {
  VAN_PHONG: ["VAN_PHONG"], QUAN_TRI: ["QUAN_TRI"], QUAN_TRI_TOAN_QUYEN: ["QUAN_TRI", "TOAN_QUYEN"], TOAN_QUYEN: ["TOAN_QUYEN"],
};
/** MỘT hàm chữ "Ai xử lý" cho máy chủ và giao diện: gom một hay nhiều giá trị, bỏ trùng theo vai, thứ tự Văn phòng → Quản trị → Toàn quyền, nối bằng dấu phẩy. */
export const nhanAiXuLy = (ds: readonly AiXuLy[]): string =>
  (Object.keys(TEN_VAI) as VaiXuLy[]).filter((v) => ds.some((a) => VAI_AI_XU_LY[a].includes(v))).map((v) => TEN_VAI[v]).join(", ");
export const NHAN_AI_XU_LY = Object.fromEntries(AI_XU_LY.map((a) => [a, nhanAiXuLy([a])])) as Readonly<Record<AiXuLy, string>>;

/**
 * Bộ mã ĐÓNG (thêm mã = sửa tệp này, có test). "Ai xử lý" = ai gỡ được: giấy tờ (GPLX, giấy tờ theo điều kiện xuất bến) → Quản trị (người giữ hồ sơ,
 * ô `vehicle.manage` / giấy tờ); chính sách, bảng hạng bằng, hợp đồng → Toàn quyền (ô `settings.ops`); xếp, tên khách, chặng, xe, tài xế → văn phòng
 * (người xếp xe, người phụ trách đơn). ADR-0104 Đ1 mục 9: vượt mốc LUÔN là điều chỉnh khẩn cấp → văn phòng (người xếp xe, ô `trip.urgent_adjust`);
 * khoảng nghỉ / nghỉ thiếu / cam kết xe: câu gốc dưới đây là lớp Quản trị phá lệ (chuyến ngoài mốc, ô `trip.override`) — chuyến DƯỚI mốc thì nơi dựng DTO đổi
 * qua `lyDoTheoMoc` (văn phòng điều chỉnh khẩn cấp).
 */
/** Cụm «lượt đưa đón» lặp ở nhiều câu dưới đây — MỘT nguồn chữ (ADR-0258: bộ mã này nằm trong gói trang Đơn hàng, mỗi chữ có dấu thành \uXXXX; gom lại giữ gói dưới trần). */
const LUOT = "Lượt đưa đón";
const CUA_LUOT = "lượt đưa đón";
export const MA_GIU = {
  // Tên, suất, chặng, đơn (văn phòng)
  THIEU_TEN: { loiNhan: "Chưa đủ tên khách", aiXuLy: "VAN_PHONG" },
  THIEU_SUAT: { loiNhan: `${LUOT} chưa xếp đủ người lên xe`, aiXuLy: "VAN_PHONG" },
  THUA_SUAT: { loiNhan: `${LUOT} đang xếp nhiều người hơn số khách`, aiXuLy: "VAN_PHONG" },
  VUOT_SO_NGUOI_CHANG: { loiNhan: `Xếp quá số khách của ${CUA_LUOT}`, aiXuLy: "VAN_PHONG" },
  NGUOI_DA_O_CHUYEN_KHAC: { loiNhan: "Khách này đang ở một chuyến khác", aiXuLy: "VAN_PHONG" },
  KHACH_KHONG_THUOC_DON: { loiNhan: `Khách không thuộc đơn của ${CUA_LUOT}`, aiXuLy: "VAN_PHONG" },
  CHANG_KHONG_HOP_LE: { loiNhan: `${LUOT} chưa xếp được: đơn chưa xác nhận, đã huỷ hoặc lượt đã bỏ`, aiXuLy: "VAN_PHONG" },
  // ADR-0253 Đ2.5: «một chuyến một điểm đến» — chặng của đơn thuộc điểm đến khác điểm đến của chuyến (xếp, thêm khi xe đang chạy, đổi chuyến). Chỉ là lý do CHẶN lệnh, không bao giờ là lý do giữ.
  DIEM_DEN_KHAC: { loiNhan: "Chuyến này thuộc điểm đến khác.", aiXuLy: "VAN_PHONG" },
  DON_DA_HUY: { loiNhan: "Có đơn đã huỷ còn khách trên chuyến", aiXuLy: "VAN_PHONG" },
  CHANG_DA_DONG: { loiNhan: `Có ${CUA_LUOT} đã bỏ còn khách trên chuyến`, aiXuLy: "VAN_PHONG" },
  CHUA_CO_GIO: { loiNhan: `${LUOT} chưa chốt giờ đón`, aiXuLy: "VAN_PHONG" },
  CHUA_CO_NOI_TRA: { loiNhan: `${LUOT} chưa có nơi trả`, aiXuLy: "VAN_PHONG" },
  // ADR-0258 Đ3 (chủ chọn 1-a, 11/12/2026): lượt của đơn đã xác nhận còn mang chữ tạm ở nơi đón (đối tác gửi lúc công tắc «Đối tác không nhập nơi đón» bật) — KHÔNG lên xe được (chặn lệnh
  // xếp / dời / thêm khi chạy như CHUA_CO_GIO; giữ ở cổng xuất bến) tới khi vai nội bộ điền nơi đón bằng «Sửa đưa đón». Mọi chữ tạm chung một khoá nơi nên xếp sẽ dồn khách khác nhau vào một điểm.
  CHUA_CO_NOI_DON: { loiNhan: `${LUOT} chưa có nơi đón`, aiXuLy: "VAN_PHONG" },
  // ADR-0050 VK1-B: nơi đón / trả của chặng đổi sau khi xếp (khoá so sánh nơi lệch điểm của suất) → văn phòng bấm "cập nhật điểm theo đơn".
  NOI_HEN_DOI: { loiNhan: "Nơi đón / trả đã đổi sau khi xếp — cập nhật điểm", aiXuLy: "VAN_PHONG" },
  // R-P29 (chủ lần 16, khuôn VK1-B): suất trên xe mang khoá người KHÔNG còn là hành khách hiện hành của đơn (khách bị bỏ / thay sau khi gắn tên) → văn phòng
  // bấm "Sửa danh sách khách theo đơn". Câu không lộ tên; chi tiết chỉ mã đơn.
  KHACH_DA_DOI: { loiNhan: `Khách trong xe không còn trong đơn — bấm ${NUT_CAP_NHAT_KHACH}`, aiXuLy: "VAN_PHONG" },
  // I38 (R-P9): chặng có suất trên chuyến mà ngày đón đã dời ra ngoài khoảng đọc quanh ngày chạy (không còn thuộc chuyến này).
  GIO_HEN_NGOAI_CHUYEN: { loiNhan: `Ngày đón của ${CUA_LUOT} đã đổi ra ngoài ngày chạy của chuyến`, aiXuLy: "VAN_PHONG" },
  // ADR-0096 Đ1 (LC-19): khách CHỜ LÊN có điểm trả đứng trước (hoặc bằng số) điểm đón — văn phòng đổi thứ tự điểm (nút ↑/↓). Chi tiết: mã đơn + số thứ tự
  // điểm (không tên nơi — chọn của người thi công A1, câu ADR có {nơi trả}). Không ai phá lệ (không thuộc MA_LUAT_PHA_LE).
  TRA_TRUOC_DON: { loiNhan: "Điểm trả đứng trước điểm đón — đổi thứ tự điểm rồi cho xe chạy", aiXuLy: "VAN_PHONG" },
  // ADR-0096 Đ2 (LC-20): giờ xuất bến sớm hơn giờ khởi hành dự kiến − cửa sổ của chính sách hiệu lực. Chi tiết dựng ở `lyDoNgoaiCuaSo` (dieu-phoi-kiem.ts):
  // giờ + ngày khởi hành, giờ + ngày được xuất bến, đường khắc phục (văn phòng sửa giờ chuyến). Không ai phá lệ.
  NGOAI_CUA_SO_XUAT_BEN: { loiNhan: "Chưa tới giờ được cho xe chạy", aiXuLy: "VAN_PHONG" },
  // Chuyến, xe, tài xế (văn phòng)
  CHUYEN_KHONG_CON_LEN_KE_HOACH: { loiNhan: "Chuyến đã chạy, đã kết thúc hoặc đã huỷ", aiXuLy: "VAN_PHONG" },
  GIO_CHUYEN_KHONG_HOP_LE: { loiNhan: "Giờ kết thúc phải sau giờ bắt đầu và chuyến không quá 24 giờ", aiXuLy: "VAN_PHONG" },
  CHUA_CO_TAI_XE: { loiNhan: "Chuyến chưa có tài xế", aiXuLy: "VAN_PHONG" },
  XE_KHONG_DUNG: { loiNhan: "Xe đang bảo dưỡng hoặc đã ngừng dùng", aiXuLy: "VAN_PHONG" },
  VUOT_SO_CHO: { loiNhan: "Vượt số chỗ của xe", aiXuLy: "VAN_PHONG" },
  TRUNG_GIO_XE: { loiNhan: "Xe trùng giờ với chuyến khác", aiXuLy: "VAN_PHONG" },
  TRUNG_GIO_TAI_XE: { loiNhan: "Tài xế trùng giờ với chuyến khác", aiXuLy: "VAN_PHONG" },
  CHEO_XE_TAI_XE: { loiNhan: "Tài xế không thuộc chủ của xe này", aiXuLy: "VAN_PHONG" },
  HANG_BANG_KHONG_DU: { loiNhan: "Hạng bằng lái không đủ chở số chỗ của xe", aiXuLy: "VAN_PHONG" },
  // Giấy tờ (Quản trị)
  GPLX_THIEU: { loiNhan: "Tài xế chưa có giấy phép lái xe còn dùng được", aiXuLy: "QUAN_TRI" },
  GPLX_THIEU_HANG: { loiNhan: "Giấy phép lái xe chưa ghi hạng", aiXuLy: "QUAN_TRI" },
  GPLX_HET_HAN: { loiNhan: "Giấy phép lái xe hết hạn trước khi chuyến kết thúc", aiXuLy: "QUAN_TRI" },
  DIEU_KIEN_GIAY_TO_XE: { loiNhan: "Xe thiếu hoặc hết hạn giấy tờ bắt buộc", aiXuLy: "QUAN_TRI" },
  // ADR-0184 (P3, P10): xe thiếu Kiểm định / Bảo hiểm trách nhiệm dân sự — chỉ Toàn quyền cho chạy được (D1=b); bốn loại còn lại giữ mã trên (Quản trị). Cùng lời nhắn.
  // Ai xử lý: «Quản trị, Toàn quyền» (chủ 2026-11-08) — Quản trị vẫn là người nhập giấy mới để gỡ giữ, Toàn quyền là người cho chạy.
  DIEU_KIEN_GIAY_TO_XE_TOAN_QUYEN: { loiNhan: "Xe thiếu hoặc hết hạn giấy tờ bắt buộc", aiXuLy: "QUAN_TRI_TOAN_QUYEN" },
  DIEU_KIEN_GIAY_TO_TAI_XE: { loiNhan: "Tài xế thiếu hoặc hết hạn giấy tờ bắt buộc", aiXuLy: "QUAN_TRI" },
  // ADR-0057 C5 (chủ lần 18 "chưa có giá thì không được chạy"): chuyến xe thuê chưa có giá bảng đã chụp / giá thoả thuận — KHÔNG ai phá lệ (không thuộc
  // MA_LUAT_PHA_LE). aiXuLy giữ tập đóng AI_XU_LY (G-T5): Quản trị; lời nhắn nói rõ Kế toán cũng làm được. Không kèm số tiền (G-T4).
  THIEU_GIA: { loiNhan: "Chuyến xe thuê chưa có giá — Quản trị hoặc Kế toán nhập giá bảng hoặc giá thoả thuận", aiXuLy: "QUAN_TRI" },
  // Luật cấu hình — vượt được kèm lý do (ADR-0104 Đ1: mốc = điều chỉnh khẩn cấp của người xếp xe; khoảng nghỉ / cam kết theo mốc — `lyDoTheoMoc`) hoặc giữ vì
  // nghỉ chưa đủ lúc xuất bến
  MOC_TOI_THIEU: { loiNhan: "Đã qua hạn chốt trước giờ xe chạy — người xếp xe điều chỉnh khẩn cấp kèm lý do", aiXuLy: "VAN_PHONG" },
  KHOANG_NGHI: { loiNhan: "Chưa đủ khoảng nghỉ giữa hai chuyến — cần Quản trị phá lệ", aiXuLy: "QUAN_TRI" },
  NGHI_THIEU: { loiNhan: "Chưa đủ thời gian nghỉ sau chuyến trước", aiXuLy: "QUAN_TRI" },
  // ADR-0056 VK3-A (Đợt 7, C9): chuyến trái cam kết "xe riêng" / "xe tối thiểu N chỗ" của khách — Quản trị / Toàn quyền phá lệ (ô `trip.override`). Chi
  // tiết chỉ mã đơn + loại + con số (`kiemCamKet`), không tên.
  CAM_KET: { loiNhan: "Trái cam kết xe riêng / số chỗ tối thiểu", aiXuLy: "QUAN_TRI" },
  // Chính sách (Toàn quyền)
  CHINH_SACH_RONG: { loiNhan: "Chưa có chính sách điều phối đang hiệu lực", aiXuLy: "TOAN_QUYEN" },
  KHONG_CO_HANG_BANG: { loiNhan: "Chưa có quy định số khách cho hạng bằng lái này", aiXuLy: "TOAN_QUYEN" },
  HOP_DONG: { loiNhan: "Chính sách đòi hợp đồng vận chuyển nhưng Nền tảng chưa hỗ trợ", aiXuLy: "TOAN_QUYEN" },
} as const satisfies Record<string, { loiNhan: string; aiXuLy: AiXuLy }>;

export type MaGiu = keyof typeof MA_GIU;
/**
 * ADR-0104 Đ2.11: lý do giữ mà nút "Sửa danh sách khách theo đơn" gỡ được (luật thuần chung với máy đồng bộ — `dongBoChuyenTheoDon`): khách đổi, đơn huỷ, chặng đã
 * bỏ, đơn không còn xác nhận, thừa suất (khi còn suất chưa tên; mọi suất có tên người vẫn trong đơn thì nút không đoán — người xếp xe rút). MỘT tập cho ba
 * chỗ hiện nút (Cần xử lý, thẻ chuyến đang chọn, dải ở Chi tiết chuyến). Ô quyền không đổi (`trip.dispatch`).
 */
export const MA_GIU_CAP_NHAT_KHACH: readonly MaGiu[] = ["KHACH_DA_DOI", "DON_DA_HUY", "CHANG_DA_DONG", "CHANG_KHONG_HOP_LE", "THUA_SUAT"];
export const giuCapNhatKhach = <T extends { ma: string }>(lyDo: readonly T[]): T[] => lyDo.filter((x) => (MA_GIU_CAP_NHAT_KHACH as readonly string[]).includes(x.ma));
export const isMaGiu = (v: unknown): v is MaGiu => typeof v === "string" && Object.hasOwn(MA_GIU, v);

export interface LyDoGiu {
  ma: MaGiu;
  loiNhan: string;
  aiXuLy: AiXuLy;
}

/**
 * ADR-0104 Đ1 mục 9 ★: lý do của luật vượt được theo lớp — chuyến DƯỚI mốc (`chuyenDuoiMoc` của nơi gọi) thì khoảng nghỉ / nghỉ thiếu / cam kết do người xếp
 * xe điều chỉnh khẩn cấp (văn phòng); ngoài mốc giữ nguyên câu gốc (Quản trị phá lệ). Mã khác và chuyến ngoài mốc: trả nguyên. Giữ phần chi tiết sau câu gốc;
 * gọi hai lần không đổi thêm (câu đã đổi không còn khớp câu gốc).
 */
const CAU_KHAN_CAP: Partial<Record<MaGiu, string>> = {
  KHOANG_NGHI: "Chưa đủ khoảng nghỉ giữa hai chuyến — người xếp xe điều chỉnh khẩn cấp kèm lý do",
  NGHI_THIEU: MA_GIU.NGHI_THIEU.loiNhan,
  CAM_KET: MA_GIU.CAM_KET.loiNhan,
};
export function lyDoTheoMoc(l: LyDoGiu, duoiMoc: boolean): LyDoGiu {
  const moi = duoiMoc ? CAU_KHAN_CAP[l.ma] : undefined;
  if (moi === undefined) return l;
  const goc: string = MA_GIU[l.ma].loiNhan;
  return { ma: l.ma, loiNhan: l.loiNhan.startsWith(goc) ? moi + l.loiNhan.slice(goc.length) : l.loiNhan, aiXuLy: "VAN_PHONG" };
}

/** Dựng một lý do giữ/chặn. `chiTiet` (tuỳ chọn) chỉ gồm mã đơn, mã chuyến, biển số, con số — không bao giờ tên, năm sinh, SĐT, số giấy tờ. */
export function lyDoGiu(ma: MaGiu, chiTiet?: string): LyDoGiu {
  const m = MA_GIU[ma];
  return { ma, loiNhan: chiTiet ? `${m.loiNhan}: ${chiTiet}` : m.loiNhan, aiXuLy: m.aiXuLy };
}
