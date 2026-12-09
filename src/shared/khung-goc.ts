// Khung gốc giao diện (ADR-0222) — phần KHAI BÁO: bảy khuôn trang, mức bề rộng mỗi khuôn được khai (bảng loại trang của lưới 15/11),
// sổ ngoại lệ (Đ5d); mọi trang phải khai khuôn (danh sách «chưa chuyển» đã bỏ 1/12/2026). Tệp thuần, không nhập gì; không tệp nào ở web/ nhập nó (không vào gói trang).
// Người đọc: bài `src/khung-goc.test.ts` (máy canh trong `npm test`) và lệnh `npm run do-khung` (đo trên trang thật).
// Hình của từng khuôn và các con số của thang đo do chủ dự án duyệt bằng ảnh (ADR-0222 Đ8); nơi ghi: `docs/superpowers/plans/2026-11-21-khung-goc-giao-dien-thi-cong-nhat-ky.md`.

/** Thuộc tính khai khuôn ở `<body>`. KHÔNG phải `data-khuon` (thuộc tính đó là «trang biểu mẫu không nhận dải nhắc bảo mật», `web/dai.ts`). */
export const THUOC_TINH_KHUON = "data-khung-goc";

export type MucRong = "hep" | "vua" | "rong";

export interface Khuon {
  /** Tên khuôn bằng lời thường. */
  readonly ten: string;
  /** Mức bề rộng `data-rong` khuôn này được khai, theo bảng 15/11; `null` = không ràng mức (trang trạng thái tự căn giữa một khối). */
  readonly rong: readonly MucRong[] | null;
  /** Chỗ đặt nút chính. Bốn khuôn đầu chủ đã duyệt bằng ảnh 21/11, Tổng quan ngày 24/11 (đợt B), Trang đọc 30/11 (đợt E), Trạng thái 1/12 (đợt F) — đủ bảy khuôn. */
  readonly nutChinh: string;
}

export const KHUON = {
  "danh-sach": { ten: "Danh sách", rong: ["rong"], nutChinh: "đầu trang, bên phải; điện thoại dùng nút của thanh tab" },
  "chi-tiet": { ten: "Chi tiết", rong: ["vua"], nutChinh: "thanh việc đầu trang, bên trái, việc nguy hiểm tách sang phải; điện thoại dính đáy, việc nguy hiểm ở cuối trang" },
  "bieu-mau": { ten: "Biểu mẫu", rong: ["hep", "vua"], nutChinh: "thanh nút cuối biểu mẫu, «Lưu» bên phải, «Huỷ» cạnh nó, việc nguy hiểm tách sang trái; điện thoại dính đáy" },
  "thiet-lap": { ten: "Thiết lập", rong: ["vua"], nutChinh: "đầu khối, bên phải; «Sửa» ở cuối dòng" },
  "tong-quan": { ten: "Tổng quan", rong: ["rong"], nutChinh: "đầu trang, bên phải, tối đa một (chủ duyệt bằng ảnh đợt B 24/11/2026); vùng nội dung hẹp hơn 560 thì kín bề ngang, hàng riêng dưới đoạn dẫn" },
  "trang-doc": { ten: "Trang đọc", rong: ["hep"], nutChinh: "không có nút chính ở đầu trang; việc phụ (nếu có) là nút phụ trong khối (chủ duyệt bằng ảnh đợt E 30/11/2026)" },
  "trang-thai": { ten: "Trạng thái", rong: null, nutChinh: "một cột giữa trang: vòng hình, câu chính, câu phụ, tối đa một nút chính ngay dưới; không có nút ở đầu trang (chủ duyệt bằng ảnh đợt F 1/12/2026)" },
} as const satisfies Record<string, Khuon>;

export type MaKhuon = keyof typeof KHUON;

/** Một mục của sổ ngoại lệ: phần giao diện được phép không theo bộ dựng sẵn của khung. Khung ngoài và vỏ khối vẫn theo khung. */
export interface NgoaiLe {
  /** Màn nào (tên người dùng thấy). */
  readonly man: string;
  /** Đường dẫn trang trong `PAGES`; `null` khi phần ngoại lệ không gắn một trang (hiện ở nhiều trang, hoặc là ảnh máy vẽ). */
  readonly trang: string | null;
  /** Phần nào của màn được ngoại lệ. */
  readonly phan: string;
  /** Loại: `vung-tu-do` = bố cục riêng trong một khối «vùng tự do»; `muc-rong` = khai mức bề rộng khác bảng của khuôn. */
  readonly loai: "vung-tu-do" | "muc-rong";
  /** Vì sao. */
  readonly lyDo: string;
  /** Ngày chủ dự án duyệt (năm-tháng-ngày). */
  readonly ngayDuyet: string;
  /** Nơi ghi lời duyệt. */
  readonly nguon: string;
  /** Tệp mã được dựng «vùng tự do» cho mục này (đường dẫn tính từ gốc kho). */
  readonly tep: readonly string[];
}

/** Sổ ngoại lệ — khởi đầu bằng sáu mục ADR-0222 Đ5 nêu tên. Thêm mục = chủ dự án duyệt, ghi ngày và nơi ghi lời duyệt. */
export const SO_NGOAI_LE: readonly NgoaiLe[] = [
  { man: "Trang chủ", trang: "/", phan: "cả vùng nội dung", loai: "vung-tu-do", lyDo: "bản vẽ Trang chủ đã duyệt riêng (lề 12 ở điện thoại, 24 ở máy tính, lưới ô số liệu của nó)", ngayDuyet: "2026-11-21", nguon: "ADR-0222 Đ5", tep: ["web/home.ts"] },
  { man: "Đăng nhập", trang: "/login", phan: "cả trang", loai: "vung-tu-do", lyDo: "trang không dùng khung chung (không thanh trên, không thanh bên), bố cục một thẻ giữa màn hình", ngayDuyet: "2026-11-21", nguon: "ADR-0222 Đ5", tep: ["web/login.ts"] },
  { man: "Màn bảo trì", trang: null, phan: "thẻ báo bảo trì phủ trang", loai: "vung-tu-do", lyDo: "hiện đè lên mọi trang khi bật bảo trì, bản mẫu duyệt 13/11", ngayDuyet: "2026-11-21", nguon: "ADR-0222 Đ5", tep: ["web/maintenance-screen.ts"] },
  { man: "Điều phối xe", trang: "/dieu-phoi", phan: "dòng thời gian", loai: "vung-tu-do", lyDo: "trục giờ và các chuyến xếp theo thời gian không dựng được bằng lưới cột", ngayDuyet: "2026-11-21", nguon: "ADR-0222 Đ5", tep: ["web/dieu-phoi.ts", "web/dieu-phoi-ui.ts"] },
  { man: "Ảnh vé", trang: null, phan: "ảnh vé gửi khách", loai: "vung-tu-do", lyDo: "ảnh do máy vẽ theo bố cục riêng của vé (ADR-0175), không phải trang", ngayDuyet: "2026-11-21", nguon: "ADR-0222 Đ5", tep: ["web/ve-anh-tour-dao.ts"] },
  { man: "Hoa hồng đối tác", trang: "/hoa-hong", phan: "bảng nhập mức cấp × dịch vụ", loai: "vung-tu-do", lyDo: "bảng cuộn cả ngang lẫn dọc trong khung riêng, cột Dịch vụ và hàng đầu dính, mỗi cấp một cột — không dựng được bằng bảng chung của khung", ngayDuyet: "2026-11-25", nguon: "trang ảnh đợt C, chủ dự án «Duyệt theo khuyến nghị»; sổ việc khung gốc mục «Đợt C»", tep: ["web/hoa-hong-cap.ts"] },
  { man: "Hỗ trợ › Hướng dẫn", trang: "/huong-dan", phan: "bề rộng nội dung", loai: "muc-rong", lyDo: "Hướng dẫn và Yêu cầu của tôi là hai thẻ của cùng màn Hỗ trợ; theo khuôn, Hướng dẫn hẹp còn Yêu cầu rộng nên chuyển thẻ thì nội dung và nút «Gửi yêu cầu» nhảy ngang — khai rộng cho hai thẻ cùng một bề rộng", ngayDuyet: "2026-11-30", nguon: "trang ảnh đợt E (phương án B), chủ dự án «E duyệt theo khuyến nghị»; sổ việc khung gốc mục «Đợt E»", tep: [] },
  { man: "Giao diện", trang: "/giao-dien", phan: "ô xem trước bên phải", loai: "vung-tu-do", lyDo: "mẫu thu nhỏ vẽ lại nút, ô, bảng theo núm đang chỉnh để thấy ngay kết quả — phải giữ hình như trang thật, không dựng lại bằng khối của khung", ngayDuyet: "2026-11-26", nguon: "trang ảnh đợt D3, chủ dự án «D3 và D1 duyệt theo khuyến nghị»; sổ việc khung gốc mục «Đợt D3»", tep: ["web/giao-dien.ts"] },
  { man: "Quét vé", trang: "/quet-ve", phan: "khung ngắm của máy ảnh", loai: "vung-tu-do", lyDo: "khung hình máy ảnh chiếm màn hình theo tỉ lệ của nó", ngayDuyet: "2026-11-21", nguon: "ADR-0222 Đ5", tep: ["web/quet-ve.ts"] },
  { man: "Đăng ký làm đối tác", trang: "/dang-ky", phan: "phần giới thiệu ở bước nhập email khi đang nhận đăng ký: thanh đầu trang, dải mở đầu có ảnh, các dải quyền lợi, hỏi đáp, dải mời, chân trang", loai: "vung-tu-do", lyDo: "trang công khai mời đối tác: các dải kín chiều ngang và dải mở đầu có ảnh nằm ngoài vùng nội dung của khuôn Biểu mẫu; thẻ nhập email vẫn là khối của khung, bố cục các dải vẫn dùng thang đo của khung", ngayDuyet: "2026-12-09", nguon: "đặc tả docs/superpowers/specs/2026-12-09-trang-gioi-thieu-doi-tac.md; chủ dự án «ok hướng A» rồi «Duyệt» ngày 9/12/2026 trên ảnh mockup", tep: ["web/dang-ky-gioi-thieu.ts"] },
];

/** Hai thuộc tính bố cục ở thẻ mở `<body …>` của một trang: khuôn (`data-khung-goc`) và mức bề rộng (`data-rong`). */
export function docThanTrang(html: string): { khuon: string | null; rong: string | null } {
  const body = /<body\b[^>]*>/.exec(html)?.[0] ?? "";
  const lay = (ten: string): string | null => new RegExp(`\\s${ten}="([^"]*)"`).exec(body)?.[1] ?? null;
  return { khuon: lay(THUOC_TINH_KHUON), rong: lay("data-rong") };
}

/** Đường dẫn của trang từ tên tệp trong `public/` (`index.html` là `/`). */
export const duongCuaTrang = (tenTep: string): string => (tenTep === "index.html" ? "/" : `/${tenTep.replace(/\.html$/, "")}`);

/** Soát một trang: khai đúng một khuôn hợp lệ (mọi trang, không ngoại lệ), mức bề rộng khớp khuôn (hoặc có mục `muc-rong` trong sổ ngoại lệ).
 *  Trả các câu lỗi; mảng rỗng = đạt. */
export function soatTrang(tenTep: string, html: string, soNgoaiLe: readonly NgoaiLe[]): string[] {
  const { khuon, rong } = docThanTrang(html);
  if (khuon === null) {
    return [`${tenTep}: chưa khai khuôn. Thêm ${THUOC_TINH_KHUON}="…" vào <body> (bảy khuôn: ${Object.keys(KHUON).join(", ")}) và dựng trang bằng hàm của web/khung.ts.`];
  }
  const loi: string[] = [];
  if (!Object.hasOwn(KHUON, khuon)) return [`${tenTep}: khuôn «${khuon}» không thuộc bảy khuôn (${Object.keys(KHUON).join(", ")}).`];
  const k: Khuon = KHUON[khuon as MaKhuon];
  if (k.rong !== null && (rong === null || !(k.rong as readonly string[]).includes(rong))) {
    const coNgoaiLe = soNgoaiLe.some((m) => m.loai === "muc-rong" && m.trang === duongCuaTrang(tenTep));
    if (!coNgoaiLe) loi.push(`${tenTep}: mức bề rộng data-rong=${rong === null ? "(thiếu)" : `"${rong}"`} không khớp khuôn ${k.ten} (được khai: ${k.rong.join(", ")} theo bảng lưới 15/11). Đổi mức, hoặc trình chủ dự án bằng ảnh rồi ghi một mục «muc-rong» vào sổ ngoại lệ.`);
  }
  return loi;
}

/** Soát sổ ngoại lệ: mỗi mục đủ màn, phần, lý do, ngày chủ duyệt hợp lệ (không ở tương lai), nơi ghi lời duyệt, tệp; trang (nếu có) phải có thật. */
export function soatNgoaiLe(so: readonly NgoaiLe[], trangCo: readonly string[], homNay: string): string[] {
  const loi: string[] = [];
  const daGap = new Set<string>();
  so.forEach((m, i) => {
    const ten = `mục ${i + 1} (${m.man || "không tên"})`;
    const thieu = (["man", "phan", "lyDo", "nguon"] as const).filter((k) => String(m[k] ?? "").trim() === "");
    if (thieu.length) loi.push(`${ten}: thiếu ${thieu.map((k) => ({ man: "tên màn", phan: "phần được ngoại lệ", lyDo: "lý do", nguon: "nơi ghi lời duyệt" })[k]).join(", ")}.`);
    const ngay = String(m.ngayDuyet ?? "");
    const hopLe = /^\d{4}-\d{2}-\d{2}$/.test(ngay) && !Number.isNaN(Date.parse(`${ngay}T00:00:00Z`)) && new Date(`${ngay}T00:00:00Z`).toISOString().slice(0, 10) === ngay;
    if (!hopLe) loi.push(`${ten}: thiếu ngày chủ dự án duyệt (dạng năm-tháng-ngày), đang là «${ngay}».`);
    else if (ngay > homNay) loi.push(`${ten}: ngày duyệt ${ngay} ở tương lai.`);
    if (m.loai !== "vung-tu-do" && m.loai !== "muc-rong") loi.push(`${ten}: loại «${String(m.loai)}» không hợp lệ.`);
    if (m.trang !== null && !trangCo.includes(m.trang)) loi.push(`${ten}: trang «${m.trang}» không có trong danh sách trang của Nền tảng.`);
    if (m.loai === "muc-rong" && m.trang === null) loi.push(`${ten}: ngoại lệ mức bề rộng phải gắn một trang.`);
    if (!Array.isArray(m.tep) || (m.loai === "vung-tu-do" && m.tep.length === 0)) loi.push(`${ten}: thiếu tệp mã dựng vùng tự do.`);
    const khoa = `${m.man}|${m.phan}|${m.loai}`;
    if (daGap.has(khoa)) loi.push(`${ten}: trùng một mục khác (cùng màn, phần, loại).`);
    daGap.add(khoa);
  });
  return loi;
}

/** Trang chỉ chuyển hướng (thẻ meta refresh, không có script, không có giao diện): vẫn khai khuôn Trạng thái nhưng không có gì để đo — lệnh đo khung và lượt
 *  kiểm GitHub bỏ qua; bài `src/do-khung-ci.test.ts` soát chúng thật chỉ chuyển hướng (đợt F, 1/12/2026). */
export const TRANG_CHI_CHUYEN_HUONG: readonly string[] = ["danh-muc-giay-to.html", "home.html"];

/* Danh sách «trang chưa chuyển» (TRANG_CHUA_CHUYEN) đã bỏ ngày 1/12/2026 khi đợt F xong (kế hoạch khung gốc mục 4): MỌI trang phải khai khuôn, không còn cửa
 * xin ngoại lệ «chưa chuyển». */
