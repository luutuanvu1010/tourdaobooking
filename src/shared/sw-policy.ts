// Chính sách bộ nhớ đệm của service worker — hàm thuần để kiểm thử được; web/sw/sw.ts chỉ nối vào sự kiện.
//
// BẤT BIẾN: dữ liệu từ /api/* (khách, phiên, đơn) KHÔNG BAO GIỜ nằm trong cache của service worker. Giữ bằng hai lớp độc lập:
//  1. routeFor: DANH SÁCH CHO PHÉP, đóng theo mặc định. Chỉ trang và tệp tĩnh đã biết mới vào cache; mọi đường dẫn khác đi thẳng ra mạng.
//     Cố ý KHÔNG viết luật "bỏ qua /api": router của Worker khớp đường dẫn bằng split("/").filter(Boolean) nên "//api/auth/me" vẫn chạm API thật,
//     và một bộ lọc theo tiền tố phải khớp ĐÚNG như router — hai luật khớp cho cùng một khái niệm sẽ lệch nhau (QA2 độc lập lần 1, Q2-01).
//  2. isCacheable: chỉ lưu đúng các loại nội dung của khung (HTML/CSS/JS/PNG/manifest/font woff2); JSON và văn bản thường không bao giờ được lưu.
//  3. isCacheable: phản hồi có `Cache-Control: no-store` KHÔNG BAO GIỜ được lưu (Hiến chương 5.22 — ảnh giấy tờ là image/png / image/jpeg, vốn thuộc loại
//     nội dung của khung; lớp 1 đã cho "pass", lớp này giữ khi ai đó lỡ thêm đường tệp vào danh sách khung).

declare const __BUILD_ID__: string | undefined;

/** Mã bản dựng do esbuild chèn lúc `npm run build:web` (--define:__BUILD_ID__): mỗi lần build/deploy đổi mã → service worker mới xoá cache cũ, khung không bao giờ chạy lệch API sau deploy và không ai phải nhớ tăng tay. Ngoài bản build (test) là "dev". */
export const CACHE_VERSION = typeof __BUILD_ID__ === "undefined" ? "dev" : __BUILD_ID__;
export const CACHE_NAME = `td-shell-${CACHE_VERSION}`;

/** Các trang của app (đường dẫn đúng như trình duyệt yêu cầu, không có .html). Test đối chiếu với các file HTML trong public/ nên không lệch khi thêm/bớt trang. */
export const PAGES: readonly string[] = ["/", "/orders", "/home", "/login", "/order-form", "/order", "/account", "/catalog", "/staff", "/audit", "/parties", "/locations", "/phi-don", "/feedback", "/huong-dan", "/help", "/gui-thong-bao", "/tai-xe", "/xe", "/xe-sua", "/xe-chi-tiet", "/giay-to-sap-het-han", "/danh-muc-giay-to", "/loai-giay-to-xe", "/loai-giay-to-nguoi", "/chinh-sach-dieu-phoi", "/ly-do-dieu-phoi", "/diem-den", "/dieu-kien-xuat-ben", "/chuyen-sua", "/chuyen", "/dieu-phoi", "/cuoc", "/cuoc-chuyen", "/tro-ly-cai-dat", "/sessions", "/giao-dien", "/lich-xe-ban", "/bang-gia-xe", "/bang-ke-xe", "/xe-dang-chay", "/khoa-thang", "/so-cong-no", "/chup-bu", "/cho-xac-nhan", "/dieu-chinh-cong-no", "/phan-dinh", "/hoa-hong", "/cap-dai-ly", "/han-muc-tra-sau", "/luat-ban", "/dac-diem-dich-vu", "/nguoi-ban", "/de-nghi", "/ban", "/thiet-lap", "/404", "/ngoai-mang", "/ve-kho", "/quet-ve", "/ve-doi-chieu", "/ve-cai-dat", "/hoa-hong-gioi-han", "/dang-ky", "/quen-ma-pin", "/to-chuc", "/phieu-dang-ky", "/cai-dat-lap-don", "/thung-rac"];

/** Tệp tĩnh đúng mẫu: CSS (kể cả `/giao-dien.css` — màu giao diện công ty, ADR-0102: do Worker dựng nhưng ĐẶT NGOÀI /api để service worker đệm được; không dữ liệu cá nhân), manifest, JS của trang, font woff2, icon PNG. Không cho phép thư mục lồng nhau hay ký tự lạ. */
const STATIC_FILE = /^\/(?:app\.css|giao-dien\.css|manifest\.webmanifest|js\/[A-Za-z0-9_-]+\.js|fonts\/[A-Za-z0-9_-]+\.woff2|icons\/[A-Za-z0-9_-]+\.png)$/;

/** Nạp sẵn lúc cài: MỌI trang và MỌI tệp JS của trang (tối ưu tải 2026-09-27, ~250 KB nén, một lần mỗi bản dựng) — sau mỗi lần
 *  triển khai, không lần bấm nào phải kéo cả trang qua mạng; mỗi lần bấm chỉ còn chờ dữ liệu. Test đối chiếu với `PAGES` và script
 *  `build:web` nên thêm trang mới mà quên dòng này thì `npm test` đỏ. */
export const PRECACHE: readonly string[] = [
  "/", "/orders", "/home", "/login", "/order-form", "/order", "/account", "/catalog", "/staff", "/audit", "/parties", "/locations", "/phi-don", "/feedback", "/huong-dan", "/help", "/gui-thong-bao", "/tai-xe", "/xe", "/xe-sua", "/xe-chi-tiet", "/giay-to-sap-het-han", "/danh-muc-giay-to", "/loai-giay-to-xe", "/loai-giay-to-nguoi", "/chinh-sach-dieu-phoi", "/ly-do-dieu-phoi", "/diem-den", "/dieu-kien-xuat-ben", "/chuyen-sua", "/chuyen", "/dieu-phoi", "/cuoc", "/cuoc-chuyen", "/tro-ly-cai-dat", "/sessions", "/giao-dien", "/lich-xe-ban", "/bang-gia-xe", "/bang-ke-xe", "/xe-dang-chay", "/khoa-thang", "/so-cong-no", "/chup-bu", "/cho-xac-nhan", "/dieu-chinh-cong-no", "/phan-dinh", "/hoa-hong", "/cap-dai-ly", "/han-muc-tra-sau", "/luat-ban", "/dac-diem-dich-vu", "/nguoi-ban", "/de-nghi", "/ban", "/thiet-lap", "/404", "/ngoai-mang", "/ve-kho", "/quet-ve", "/ve-doi-chieu", "/ve-cai-dat", "/hoa-hong-gioi-han", "/dang-ky", "/quen-ma-pin", "/to-chuc", "/phieu-dang-ky", "/cai-dat-lap-don", "/thung-rac",
  "/app.css", "/giao-dien.css",
  "/fonts/be-vietnam-pro-400.woff2", "/fonts/be-vietnam-pro-500.woff2", "/fonts/be-vietnam-pro-600.woff2",
  "/fonts/be-vietnam-pro-700.woff2", "/fonts/be-vietnam-pro-800.woff2",
  "/js/login.js", "/js/giu-cho-dai.js", "/js/home.js", "/js/orders.js", "/js/don-diem-den.js", "/js/don-can-thu.js", "/js/the-hau-kiem.js", "/js/order-form.js", "/js/order.js", "/js/account.js",
  "/js/catalog.js", "/js/staff.js", "/js/audit.js", "/js/parties.js", "/js/locations.js", "/js/phi-don.js", "/js/feedback.js", "/js/huong-dan.js", "/js/help.js", "/js/gui-thong-bao.js", "/js/tai-xe.js", "/js/xe.js", "/js/xe-sua.js", "/js/xe-chi-tiet.js", "/js/giay-to-sap-het-han.js", "/js/loai-giay-to-xe.js", "/js/loai-giay-to-nguoi.js", "/js/chinh-sach-dieu-phoi.js", "/js/ly-do-dieu-phoi.js", "/js/diem-den.js", "/js/dieu-kien-xuat-ben.js", "/js/chuyen-sua.js", "/js/chuyen.js", "/js/dieu-phoi.js", "/js/cuoc.js", "/js/cuoc-chuyen.js", "/js/tro-ly-cai-dat.js", "/js/sessions.js", "/js/giao-dien.js", "/js/lich-xe-ban.js", "/js/bang-gia-xe.js", "/js/bang-ke-xe.js", "/js/xe-dang-chay.js", "/js/khoa-thang.js", "/js/so-cong-no.js", "/js/chup-bu.js", "/js/ve-kho.js", "/js/quet-ve.js", "/js/ve-doi-chieu.js", "/js/ve-cai-dat.js", "/js/hoa-hong-gioi-han.js", "/js/dang-ky.js", "/js/quen-ma-pin.js", "/js/to-chuc.js", "/js/phieu-dang-ky.js", "/js/cho-xac-nhan.js", "/js/dieu-chinh-cong-no.js", "/js/phan-dinh.js", "/js/hoa-hong.js", "/js/cap-dai-ly.js", "/js/han-muc-tra-sau.js", "/js/luat-ban.js", "/js/dac-diem-dich-vu.js", "/js/nguoi-ban.js", "/js/de-nghi.js", "/js/ban.js", "/js/thiet-lap.js", "/js/cai-dat-lap-don.js", "/js/thung-rac.js", "/js/khong-co-trang.js", "/js/ngoai-mang.js",
  "/manifest.webmanifest",
  "/icons/logo-96.png", "/icons/icon-192.png",
];

export type Route = "pass" | "shell";

/** "pass" = service worker không đụng vào (mạng xử lý như bình thường). Mặc định là "pass"; chỉ trang/tệp tĩnh đã biết là "shell". */
export function routeFor(method: string, url: string, origin: string): Route {
  if (method !== "GET") return "pass";
  const u = new URL(url);
  if (u.origin !== origin) return "pass";
  return PAGES.includes(u.pathname) || STATIC_FILE.test(u.pathname) ? "shell" : "pass";
}

/** Bỏ query/hash: mọi /order?id=… dùng chung một mục cache (cùng một file HTML). */
export function cacheKey(url: string): string {
  const u = new URL(url);
  return u.origin + u.pathname;
}

const CACHEABLE_TYPE = /^(?:text\/html|text\/css|(?:text|application)\/javascript|image\/png|font\/woff2|application\/manifest\+json)\b/i;

/** Không lưu lỗi, phản hồi khác origin hay chuyển hướng, phản hồi `no-store` (lớp 3), và không bao giờ lưu nội dung không thuộc khung (JSON, văn bản thường, loại lạ). */
export function isCacheable(res: { status: number; type: string; redirected: boolean; contentType: string | null; cacheControl?: string | null }): boolean {
  if (/\bno-store\b/i.test(res.cacheControl ?? "")) return false;
  return res.status === 200 && res.type === "basic" && !res.redirected && CACHEABLE_TYPE.test(res.contentType ?? "");
}
