// Trang «Dữ liệu đã xoá» (/thung-rac — ADR-0238 Đ6; ADR-0240 Đ4 đổi tên, đường dẫn giữ nguyên). Toàn quyền, và Quản trị để «Xoá hẳn», không khối tài khoản (ADR-0288, 0291): chốt chặn trình duyệt là CHÍNH hàm của bảng mục
// (`moTrang("thungRac")` = ô order.purge); máy chủ kiểm lại ở mọi route. Các khối, đúng thứ tự `LOAI_DA_XOA`, và hàng nút lọc theo loại (Đ6 — ADR-0238 Phần 2, Task 7):
//   - «Đơn hàng»: `GET /api/orders/thung-rac` — mỗi đơn đã xoá một dòng (mã đơn mở trang đơn — Toàn quyền mở thẳng được, kể cả nháp người lập đã tự xoá (C6); tên khách; ai xoá;
//     lúc nào; lý do), «Khôi phục» → `POST /api/orders/:id/khoi-phuc`.
//   - «Hồ sơ»: `GET /api/parties/thung-rac` — hồ sơ khách / đại lý / đối tác KHÔNG gắn tài khoản (tên mở Danh bạ — Toàn quyền mở thẳng được; kiểu Cá nhân / Tổ chức), «Khôi phục» →
//     `POST /api/parties/:id/khoi-phuc` (hồ sơ trở lại y nguyên).
//   - «Tài khoản»: `GET /api/staff/thung-rac` — tài khoản cùng hồ sơ của nó (một dòng; Quản lý tài khoản không liệt kê tài khoản đã xoá nên không có trang mở thẳng tài khoản — tên chỉ dẫn sang HỒ SƠ của nó ở Danh bạ qua `hoSoId`), «Khôi phục» →
//     `POST /api/staff/:id/khoi-phuc` (tài khoản VẪN NGƯNG — ADR-0164 Đ5; «Quyền xoá» tính lại theo công tắc vai trò hiện hành — ADR-0240 L1).
//   - ADR-0238 Phần 3 (Task 5a Bước 2) — bốn loại cấu hình: «Dịch vụ» (`GET /api/catalog/thung-rac`, «Khôi phục» → `POST /api/catalog/:code/khoi-phuc` — VẪN NGỪNG BÁN, mang giá đang có
//     trên Google Sheet: P3-1); «Vai người dùng», «Cấp độ đại lý», «Mức hoa hồng» (MỘT lời gọi `GET /api/pricing/thung-rac` cho ba khối; «Khôi phục» → `POST /api/pricing/loai-doi-tac/:code/…`,
//     `…/muc-ta/:code/…`, `…/hoa-hong/:id/khoi-phuc` — vẫn tắt / vẫn khoá / giữ thời hạn cũ). Không màn nào mở thẳng cấu hình đã xoá: dòng hiện đủ loại, mã, tên, ai xoá, lúc nào, lý do (Đ6).
//   - ADR-0247 — bốn khối: «Xe», «Giấy tờ xe» (MỘT lời gọi `GET /api/van-chuyen/thung-rac`; «Khôi phục» → `POST /api/van-chuyen/xe/:id/khoi-phuc`, `…/xe/:id/giay-to/:did/khoi-phuc`),
//     «Giấy tờ của hồ sơ» (người và tổ chức chung — `GET /api/parties/documents/thung-rac`, «Khôi phục» → `POST /api/parties/:id/documents/:did/khoi-phuc`; không số giấy tờ, không nơi cấp),
//     «Địa điểm» (`GET /api/locations/thung-rac`, «Khôi phục» → `POST /api/locations/:id/khoi-phuc`). Khôi phục không tự bật lại: xe vẫn ngừng dùng, địa điểm vẫn ngưng dùng, giấy tờ trở về
//     như một dòng đã huỷ.
//   - ADR-0267 bản một — năm khối: «Chuyến xe» (chung lời gọi `GET /api/van-chuyen/thung-rac`; «Khôi phục» → `POST /api/van-chuyen/chuyen/:id/khoi-phuc`), «Điểm đến», «Khu vực» (chung lời gọi
//     `GET /api/locations/thung-rac`; `POST /api/diem-den/:ma/khoi-phuc`, `POST /api/location-zones/:code/khoi-phuc`), «Nhóm dịch vụ», «Đặc điểm dịch vụ» (chung lời gọi
//     `GET /api/catalog/thung-rac`; `POST /api/catalog/groups/:code/khoi-phuc`, `POST /api/catalog/dac-diem/:code/khoi-phuc`). Khôi phục không tự bật lại gì; chuyến về đúng trạng thái cũ.
//   Lý do NULL (người xoá để trống — 0198) ⇒ «Không nêu lý do». Hộp «Khôi phục» dùng chung (`hopCoLyDo`, lý do BẮT BUỘC — kiemLyDoXoa).
// Khối «Người giữ Quyền xoá» đã chuyển sang Quản lý tài khoản (ADR-0240 Đ4): ở đây chỉ còn lối sang.
// Khuôn Danh sách của khung gốc (ADR-0222): rỗng / đang tải / lỗi là khuôn trạng thái chung trong khối; mỗi khối tải riêng (một khối lỗi không chặn khối khác — ba khối của bảng hoa hồng chung
// một lời gọi nên lỗi cùng nhau, «Thử lại» tải lại cả ba). Không innerHTML.
import { ApiError, api, type Api } from "./api";
import {
  HAU_QUA_KHOI_PHUC_CAP, HAU_QUA_KHOI_PHUC_DIA_DIEM, HAU_QUA_KHOI_PHUC_DICH_VU, HAU_QUA_KHOI_PHUC_GIAY_TO_HO_SO, HAU_QUA_KHOI_PHUC_GIAY_TO_XE, HAU_QUA_KHOI_PHUC_HO_SO, HAU_QUA_KHOI_PHUC_LOAI,
  HAU_QUA_KHOI_PHUC_CHUYEN_XE, HAU_QUA_KHOI_PHUC_DAC_DIEM, HAU_QUA_KHOI_PHUC_DIEM_DEN, HAU_QUA_KHOI_PHUC_KHU_VUC, HAU_QUA_KHOI_PHUC_NHOM,
  HAU_QUA_KHOI_PHUC_MUC, HAU_QUA_KHOI_PHUC_PHIEU, HAU_QUA_KHOI_PHUC_PHIEU_CO_TAI_KHOAN, HAU_QUA_KHOI_PHUC_XE, LOAI_DA_XOA, cauLoaiTrong, chuLyDoDaXoa, hienKhoiDaXoa, loaiTrongDaXoa, locDaXoaHopLe, nhanKieuHoSo, nutLocDaXoa, type LoaiDaXoa, type LocDaXoa,
} from "../src/shared/du-lieu-da-xoa-hien-thi";
import { nhanTrangThaiPhieu } from "../src/shared/dang-ky-hien-thi";
import { NHAN_TRANG_THAI_CHUYEN, type TrangThaiChuyen } from "../src/shared/dieu-phoi-kieu";
import { ngayVN } from "../src/shared/giay-to-hien-thi";
import { NHAN_TRANG_THAI, nhanHieuLuc } from "../src/shared/hoa-hong-hien-thi";
import { moTrang } from "../src/shared/muc-giao-dien";
import { can } from "../src/shared/permissions";
import { homeRedirect } from "../src/shared/start-page";
import { byId, h, replaceChildren } from "./dom";
import { dateTime } from "./format";
import { hopCoLyDo } from "./hop-ly-do";
import { locDong } from "./loc-dong";
import { initShell } from "./shell";
import { hienBaoNgan } from "./toast";
import { trangThaiHeThong, trangThaiToanTrang } from "./trang-thai-he-thong";
import { XOA_HAN_NGUOI_CO_TAI_KHOAN } from "../src/shared/xoa-han-loai";
import { hopXoaHan, thanhChonXoaHan } from "./xoa-han-don";
import { hopXoaHanLoai, type MucXoaHan } from "./xoa-han-loai";

const khoi: Readonly<Record<LoaiDaXoa, { goc: HTMLElement; ds: HTMLElement; tt: HTMLElement }>> = {
  don: { goc: byId("tr-don"), ds: byId("tr-don-danh-sach"), tt: byId("tr-don-trang-thai") },
  ho_so: { goc: byId("tr-ho-so"), ds: byId("tr-ho-so-danh-sach"), tt: byId("tr-ho-so-trang-thai") },
  tai_khoan: { goc: byId("tr-tai-khoan"), ds: byId("tr-tai-khoan-danh-sach"), tt: byId("tr-tai-khoan-trang-thai") },
  dich_vu: { goc: byId("tr-dich-vu"), ds: byId("tr-dich-vu-danh-sach"), tt: byId("tr-dich-vu-trang-thai") },
  loai_doi_tac: { goc: byId("tr-loai-doi-tac"), ds: byId("tr-loai-doi-tac-danh-sach"), tt: byId("tr-loai-doi-tac-trang-thai") },
  cap: { goc: byId("tr-cap"), ds: byId("tr-cap-danh-sach"), tt: byId("tr-cap-trang-thai") },
  muc: { goc: byId("tr-muc"), ds: byId("tr-muc-danh-sach"), tt: byId("tr-muc-trang-thai") },
  xe: { goc: byId("tr-xe"), ds: byId("tr-xe-danh-sach"), tt: byId("tr-xe-trang-thai") },
  giay_to_xe: { goc: byId("tr-giay-to-xe"), ds: byId("tr-giay-to-xe-danh-sach"), tt: byId("tr-giay-to-xe-trang-thai") },
  giay_to_ho_so: { goc: byId("tr-giay-to-ho-so"), ds: byId("tr-giay-to-ho-so-danh-sach"), tt: byId("tr-giay-to-ho-so-trang-thai") },
  dia_diem: { goc: byId("tr-dia-diem"), ds: byId("tr-dia-diem-danh-sach"), tt: byId("tr-dia-diem-trang-thai") },
  phieu_dang_ky: { goc: byId("tr-phieu-dang-ky"), ds: byId("tr-phieu-dang-ky-danh-sach"), tt: byId("tr-phieu-dang-ky-trang-thai") },
  chuyen_xe: { goc: byId("tr-chuyen-xe"), ds: byId("tr-chuyen-xe-danh-sach"), tt: byId("tr-chuyen-xe-trang-thai") },
  diem_den: { goc: byId("tr-diem-den"), ds: byId("tr-diem-den-danh-sach"), tt: byId("tr-diem-den-trang-thai") },
  khu_vuc: { goc: byId("tr-khu-vuc"), ds: byId("tr-khu-vuc-danh-sach"), tt: byId("tr-khu-vuc-trang-thai") },
  nhom_dich_vu: { goc: byId("tr-nhom-dich-vu"), ds: byId("tr-nhom-dich-vu-danh-sach"), tt: byId("tr-nhom-dich-vu-trang-thai") },
  dac_diem: { goc: byId("tr-dac-diem"), ds: byId("tr-dac-diem-danh-sach"), tt: byId("tr-dac-diem-trang-thai") },
};
const locEl = byId("tr-loc");
const timEl = byId<HTMLInputElement>("tr-tim");
const timTrongEl = byId("tr-tim-trong");
const trongEl = byId("tr-loai-trong");
const lienKetQuyenXoa = byId("lien-ket-quyen-xoa");

const staff = await initShell();

// ADR-0288, ADR-0291: Quản trị mở được trang này để «Xoá hẳn», không «Khôi phục» (ô `data.restore`) và không thấy khối «Tài khoản»; máy chủ kiểm lại ở mọi route.
const duocKhoiPhuc = can(staff, "data.restore");
const loaiThay: readonly LoaiDaXoa[] = duocKhoiPhuc ? LOAI_DA_XOA : LOAI_DA_XOA.filter((l) => l !== "tai_khoan");
const chonDon = thanhChonXoaHan({ danhTu: "đơn", nhanNut: "Xoá hẳn đơn đã chọn", mo: (ds, opener) => void hopXoaHan(ds, opener, () => void taiDon()) });
khoi.don.ds.before(chonDon.thanh);

/** ADR-0291: bản ghi của mỗi khối → mục «Xoá hẳn» (loại, mã, tên hiện). Tài khoản không phải loại riêng: chỉ khi phần hồ sơ người đã mở thì dòng tài khoản xoá hẳn được qua hồ sơ của nó. */
const MUC_XOA_HAN: { [L in Exclude<LoaiDaXoa, "don">]: (x: never) => MucXoaHan | null } = {
  ho_so: (x: Api.HoSoTrongThungRacDto) => ({ loai: "ho_so", ma: x.id, ten: x.tenHienThi }),
  tai_khoan: (x: Api.TaiKhoanTrongThungRacDto) => (XOA_HAN_NGUOI_CO_TAI_KHOAN && x.hoSoId ? { loai: "ho_so", ma: x.hoSoId, ten: x.tenHienThi } : null),
  dich_vu: (x: Api.DichVuTrongThungRacDto) => ({ loai: "dich_vu", ma: x.ma, ten: `${x.ten} · ${x.ma}` }),
  loai_doi_tac: (x: Api.LoaiDoiTacTrongThungRacDto) => ({ loai: "loai_doi_tac", ma: x.ma, ten: x.ten }),
  cap: (x: Api.CapTrongThungRacDto) => ({ loai: "cap", ma: x.ma, ten: x.ten }),
  muc: (x: Api.MucTrongThungRacDto) => ({ loai: "muc", ma: x.id, ten: x.moTa }),
  xe: (x: Api.XeTrongThungRacDto) => ({ loai: "xe", ma: x.id, ten: x.bienSo }),
  giay_to_xe: (x: Api.GiayToXeTrongThungRacDto) => ({ loai: "giay_to_xe", ma: x.id, ten: `${x.tenLoai} · xe ${x.bienSo}` }),
  giay_to_ho_so: (x: Api.GiayToHoSoTrongThungRacDto) => ({ loai: x.loaiHoSo === "ORGANIZATION" ? "giay_to_to_chuc" : "giay_to_nguoi", ma: x.id, ten: `${x.tenLoai} · ${x.tenHoSo}` }),
  dia_diem: (x: Api.DiaDiemTrongThungRacDto) => ({ loai: "dia_diem", ma: x.id, ten: x.ten }),
  phieu_dang_ky: (x: Api.PhieuTrongThungRacDto) => ({ loai: "phieu_dang_ky", ma: x.id, ten: x.id }),
  chuyen_xe: (x: Api.ChuyenXeTrongThungRacDto) => ({ loai: "chuyen_xe", ma: x.id, ten: `${x.ma} · ${ngayVN(x.ngayChay)}` }),
  diem_den: (x: Api.MaTenTrongThungRacDto) => ({ loai: "diem_den", ma: x.ma, ten: x.ten }),
  khu_vuc: (x: Api.MaTenTrongThungRacDto) => ({ loai: "khu_vuc", ma: x.ma, ten: x.ten }),
  nhom_dich_vu: (x: Api.MaTenTrongThungRacDto) => ({ loai: "nhom_dich_vu", ma: x.ma, ten: x.ten }),
  dac_diem: (x: Api.MaTenTrongThungRacDto) => ({ loai: "dac_diem", ma: x.ma, ten: x.ten }),
};
type MucChon = MucXoaHan & { id: string; maDon: string };
/** Thanh chọn của từng khối. Xoá hẳn một loại có thể gỡ chỗ vướng hay mất dòng ở khối khác ⇒ xong thì tải lại cả trang dữ liệu. */
const thanhChon = new Map(LOAI_DA_XOA.filter((l): l is Exclude<LoaiDaXoa, "don"> => l !== "don").map((l) => {
  const t = thanhChonXoaHan<MucChon>({ danhTu: "mục", nhanNut: "Xoá hẳn mục đã chọn", mo: (ds, opener) => void hopXoaHanLoai(ds, opener, () => void taiHet()) });
  khoi[l].ds.before(t.thanh);
  return [l, t] as const;
}));
/** Thêm ô chọn và nút «Xoá hẳn» vào một dòng đã dựng; người không có «Khôi phục» thì bỏ nút đó và đường dẫn tới bản ghi đã xoá (máy chủ trả 410 cho họ). */
function gomXoaHan(l: Exclude<LoaiDaXoa, "don">, x: unknown, dong: HTMLElement): HTMLElement {
  const m = MUC_XOA_HAN[l](x as never);
  const khoiPhuc = dong.querySelector<HTMLElement>(":scope > [data-action='khoi-phuc']");
  if (!duocKhoiPhuc) for (const a of dong.querySelectorAll("a")) a.replaceWith(a.textContent ?? "");
  if (!m) return dong;
  const chon: MucChon = { ...m, id: m.ma, maDon: m.ten };
  const dau = dong.querySelector<HTMLElement>(".dong-chu > span")!;
  const boc = h("span", { class: "chon-dong" });
  dau.replaceWith(boc);
  boc.append(thanhChon.get(l)!.oChon(chon), dau);
  const nut = h("button", { type: "button", class: "nut", "data-cap": "nguy-hiem", "data-action": "xoa-han", "aria-label": `Xoá hẳn ${m.ten}` }, "Xoá hẳn");
  nut.addEventListener("click", () => void hopXoaHanLoai([m], nut, () => void taiHet()));
  khoiPhuc?.remove();
  dong.append(h("span", { class: "thanh-nut" }, duocKhoiPhuc ? khoiPhuc : null, nut));
  return dong;
}

const loiCua = (err: unknown): string => (err instanceof ApiError ? err.message : "Không kết nối được máy chủ.");

/** Số dòng mỗi khối (null = khối đó tải lỗi; thiếu = chưa tải xong) và lọc đang chọn (`?loai=` trên địa chỉ — tải lại trang giữ lọc). */
const dem: Partial<Record<LoaiDaXoa, number | null>> = {};
let loc: LocDaXoa = locDaXoaHopLe(new URLSearchParams(location.search).get("loai"));

/** Vẽ hàng nút lọc từ `dem` / `loc` và ẩn / hiện ba khối. Bấm nút vẽ lại cả hàng: giữ tiêu điểm bàn phím ở đúng nút đó (khuôn lọc vai trò của Quản lý tài khoản). */
function veLoc(): void {
  const trong = loaiTrongDaXoa(dem, loaiThay);
  const an = (l: LoaiDaXoa): boolean => loc === "tat-ca" && trong.includes(l);
  const coTieuDiem = locEl.contains(document.activeElement);
  const nut = nutLocDaXoa(dem).filter((n) => n.khoa === "tat-ca" || n.khoa === loc || (loaiThay.includes(n.khoa) && !trong.includes(n.khoa))).map((n) => {
    const b = h("button", { type: "button", class: "vien", "aria-pressed": n.khoa === loc ? "true" : "false", "data-loc": n.khoa }, n.nhan);
    b.addEventListener("click", () => {
      loc = n.khoa;
      const url = new URL(location.href);
      if (loc === "tat-ca") url.searchParams.delete("loai");
      else url.searchParams.set("loai", loc);
      history.replaceState(history.state, "", url.pathname + url.search + url.hash);
      veLoc();
    });
    return b;
  });
  replaceChildren(locEl, ...nut);
  locEl.hidden = false;
  if (coTieuDiem) nut.find((b) => b.dataset.loc === loc)?.focus();
  // Ô tìm: ẩn dòng không khớp trong từng khối; đang tìm thì khối có dữ liệu mà không còn dòng nào khớp cũng ẩn, và cả trang không khớp thì hiện một câu.
  const tim = timEl.value;
  let conHien = 0;
  for (const l of loaiThay) {
    const khop = locDong(khoi[l].ds, ":scope > .dong", tim);
    const hienLoai = hienKhoiDaXoa(loc, l) && !an(l);
    khoi[l].goc.hidden = !hienLoai || (tim.trim() !== "" && khop === 0);
    if (hienLoai) conHien += khop;
  }
  timTrongEl.hidden = tim.trim() === "" || conHien > 0;
  trongEl.textContent = cauLoaiTrong(trong, loaiThay.length);
  // Mọi loại đều trống ⇒ trang không còn khối nào của khung (lệnh đo khung báo «không thấy khối nào», 27/12/2026): câu «Chưa có dữ liệu nào đã xoá.» khi đó đứng trong một khối.
  trongEl.classList.toggle("khoi", trong.length === loaiThay.length);
  trongEl.hidden = loc !== "tat-ca" || tim.trim() !== "" || trong.length === 0;
  // Khối rỗng vẽ GỌN (một dòng) khi trang còn khối khác có dữ liệu; cả trang rỗng thì giữ khuôn rỗng đầy đủ.
  chonDon.ve(); // đơn vừa bị ô tìm ẩn đi thì «Chọn tất cả» không chọn
  for (const t of thanhChon.values()) t.ve();
  const conDuLieu = LOAI_DA_XOA.some((l) => (dem[l] ?? 0) > 0);
  for (const l of LOAI_DA_XOA) khoi[l].goc.toggleAttribute("data-gon", conDuLieu && dem[l] === 0);
}

timEl.addEventListener("input", () => veLoc());

/** Nút «Khôi phục» của mọi khối: hộp có ô lý do BẮT BUỘC (Đ6); xong thì báo ngắn và tải lại đúng khối đó. Lỗi máy chủ (409 / 503…) hiện ngay trong hộp. */
function nutKhoiPhuc(o: { tieuDe: string; hauQua: string; duong: string; baoXong: string; taiLai: () => Promise<void> }): HTMLButtonElement {
  const nut = h("button", { type: "button", class: "nut", "data-cap": "phu", "data-action": "khoi-phuc" }, "Khôi phục");
  nut.addEventListener("click", () =>
    hopCoLyDo({
      tieuDe: o.tieuDe,
      hauQua: [o.hauQua],
      nhanLyDo: "Lý do khôi phục (bắt buộc, không ghi số điện thoại)",
      nhanNguyHiem: "Khôi phục",
      nguyHiem: false,
      opener: nut,
      gui: async (lyDo) => {
        try {
          await api(o.duong, { method: "POST", body: { lyDo } });
        } catch (err) {
          return loiCua(err);
        }
        hienBaoNgan(o.baoXong, { tong: "la" });
        void o.taiLai();
        return null;
      },
    }),
  );
  return nut;
}

/** Hai dòng phụ chung của một bản ghi đã xoá: ai xoá, lúc nào; lý do. */
const dongPhu = (x: { xoaLuc: string; nguoiXoa: string }, lyDo: string): HTMLElement[] => [
  h("span", { class: "o-phu" }, `Xoá lúc ${dateTime(x.xoaLuc)}${x.nguoiXoa ? ` bởi ${x.nguoiXoa}` : ""}`),
  h("span", { class: "o-phu" }, `Lý do: ${lyDo}`),
];

function dongDon(d: Api.DonTrongThungRacDto): HTMLElement {
  const nut = nutKhoiPhuc({
    tieuDe: `Khôi phục đơn ${d.maDon}?`,
    hauQua: "Đơn trở lại y nguyên như trước khi xoá và hiện lại ở mọi màn hình của người được xem đơn. Đường dẫn biên nhận và mã QR đã gửi khách dùng lại được; vé không tự cấp lại — khách vẫn đi thì mở đơn, bấm «Cấp vé».",
    duong: `/api/orders/${encodeURIComponent(d.id)}/khoi-phuc`,
    baoXong: `Đã khôi phục đơn ${d.maDon}.`,
    taiLai: taiDon,
  });
  const chon = { id: d.id, maDon: d.maDon, ten: d.tenHienThi };
  const xoaHan = h("button", { type: "button", class: "nut", "data-cap": "nguy-hiem", "data-action": "xoa-han", "aria-label": `Xoá hẳn ${d.maDon}` }, "Xoá hẳn");
  xoaHan.addEventListener("click", () => void hopXoaHan([chon], xoaHan, () => void taiDon()));
  return h(
    "div",
    { class: "dong", "data-nut-xuong": "", "data-order-id": d.id },
    // Chỉ Toàn quyền mở thẳng được đơn đã xoá (410 với người khác) ⇒ Quản trị thấy mã, không có đường dẫn.
    h("span", { class: "dong-chu" }, h("span", { class: "chon-dong" }, chonDon.oChon(chon), h("span", null, duocKhoiPhuc ? h("a", { href: `/order?id=${encodeURIComponent(d.id)}` }, d.maDon) : d.maDon, d.tenHienThi ? ` · ${d.tenHienThi}` : null)), ...dongPhu(d, d.lyDo)),
    h("span", { class: "thanh-nut" }, duocKhoiPhuc ? nut : null, xoaHan),
  );
}

function dongHoSo(x: Api.HoSoTrongThungRacDto): HTMLElement {
  const kieu = nhanKieuHoSo(x.loai);
  const nut = nutKhoiPhuc({
    tieuDe: `Khôi phục hồ sơ ${x.tenHienThi}?`,
    hauQua: HAU_QUA_KHOI_PHUC_HO_SO, // một bản với dải trên màn hồ sơ (web/parties.ts)
    duong: `/api/parties/${encodeURIComponent(x.id)}/khoi-phuc`,
    baoXong: `Đã khôi phục hồ sơ ${x.tenHienThi}.`,
    taiLai: taiHoSo,
  });
  return h(
    "div",
    { class: "dong", "data-nut-xuong": "", "data-party-id": x.id },
    h("span", { class: "dong-chu" }, h("span", null, h("a", { href: `/parties?id=${encodeURIComponent(x.id)}` }, x.tenHienThi), kieu ? ` · ${kieu}` : null), ...dongPhu(x, chuLyDoDaXoa(x.lyDo))),
    nut,
  );
}

function dongTaiKhoan(x: Api.TaiKhoanTrongThungRacDto): HTMLElement {
  const nut = nutKhoiPhuc({
    tieuDe: `Khôi phục tài khoản ${x.tenHienThi}?`,
    hauQua: "Tài khoản trở lại cùng hồ sơ của người này nhưng vẫn ngưng: không đăng nhập được cho tới khi bấm «Kích hoạt lại» ở Quản lý tài khoản. «Quyền xoá» của người này tính lại theo công tắc vai trò hiện hành.",
    duong: `/api/staff/${encodeURIComponent(x.id)}/khoi-phuc`,
    baoXong: `Đã khôi phục tài khoản ${x.tenHienThi}.`,
    taiLai: taiTaiKhoan,
  });
  // Lối mở bản ghi đầy đủ (ADR-0238 Đ6; đợt sửa cuối Task 7b mục 17): hồ sơ của tài khoản ở Danh bạ — dải «đã xoá», khôi phục qua dòng này. Tài khoản chưa có hồ sơ ⇒ chỉ tên.
  const ten = x.hoSoId ? h("a", { href: `/parties?id=${encodeURIComponent(x.hoSoId)}` }, x.tenHienThi) : x.tenHienThi;
  return h("div", { class: "dong", "data-nut-xuong": "", "data-staff-id": x.id }, h("span", { class: "dong-chu" }, h("span", null, ten), ...dongPhu(x, chuLyDoDaXoa(x.lyDo))), nut);
}

// ---- ADR-0238 Phần 3 (Task 5a Bước 2): bốn loại cấu hình. Dòng hiện tên · mã (Đ6); không lối mở thẳng (không màn nào hiện cấu hình đã xoá). ----------------------------------------
function dongDichVu(x: Api.DichVuTrongThungRacDto): HTMLElement {
  const nut = nutKhoiPhuc({
    tieuDe: `Khôi phục dịch vụ ${x.ten}?`,
    hauQua: HAU_QUA_KHOI_PHUC_DICH_VU,
    duong: `/api/catalog/${encodeURIComponent(x.ma)}/khoi-phuc`,
    baoXong: `Đã khôi phục dịch vụ ${x.ten}.`,
    taiLai: taiDichVu,
  });
  return h("div", { class: "dong", "data-nut-xuong": "", "data-dich-vu": x.ma }, h("span", { class: "dong-chu" }, h("span", null, `${x.ten} · ${x.ma}`), ...dongPhu(x, chuLyDoDaXoa(x.lyDo))), nut);
}

function dongLoai(x: Api.LoaiDoiTacTrongThungRacDto): HTMLElement {
  const nut = nutKhoiPhuc({
    tieuDe: `Khôi phục vai trò ${x.ten}?`,
    hauQua: HAU_QUA_KHOI_PHUC_LOAI,
    duong: `/api/pricing/loai-doi-tac/${encodeURIComponent(x.ma)}/khoi-phuc`,
    baoXong: `Đã khôi phục vai trò ${x.ten}.`,
    taiLai: taiHoaHong,
  });
  return h("div", { class: "dong", "data-nut-xuong": "", "data-loai-doi-tac": x.ma }, h("span", { class: "dong-chu" }, h("span", null, `${x.ten} · ${x.ma}`), ...dongPhu(x, chuLyDoDaXoa(x.lyDo))), nut);
}

function dongCap(x: Api.CapTrongThungRacDto): HTMLElement {
  const nut = nutKhoiPhuc({
    tieuDe: `Khôi phục cấp độ đại lý ${x.ten}?`,
    hauQua: HAU_QUA_KHOI_PHUC_CAP,
    duong: `/api/pricing/muc-ta/${encodeURIComponent(x.ma)}/khoi-phuc`,
    baoXong: `Đã khôi phục cấp độ đại lý ${x.ten}.`,
    taiLai: taiHoaHong,
  });
  return h("div", { class: "dong", "data-nut-xuong": "", "data-cap-da-xoa": x.ma }, h("span", { class: "dong-chu" }, h("span", null, `${x.ten} · ${x.ma}`), ...dongPhu(x, chuLyDoDaXoa(x.lyDo))), nut);
}

/** Mức không có tên: câu mô tả của máy chủ («đối tượng · phạm vi · mức»), rồi thời hạn và trạng thái bằng CHÍNH hàm / nhãn của bảng dòng mức (đã ngừng hay đã thay bằng mức mới). */
function dongMuc(x: Api.MucTrongThungRacDto): HTMLElement {
  const nut = nutKhoiPhuc({
    tieuDe: `Khôi phục mức hoa hồng «${x.moTa}»?`,
    hauQua: HAU_QUA_KHOI_PHUC_MUC,
    duong: `/api/pricing/hoa-hong/${encodeURIComponent(x.id)}/khoi-phuc`,
    baoXong: "Đã khôi phục mức hoa hồng.",
    taiLai: taiHoaHong,
  });
  return h(
    "div",
    { class: "dong", "data-nut-xuong": "", "data-muc-id": x.id },
    h("span", { class: "dong-chu" }, h("span", null, x.moTa), h("span", { class: "o-phu" }, `${nhanHieuLuc(x)} · ${x.daHuy ? NHAN_TRANG_THAI.DA_HUY : NHAN_TRANG_THAI.DA_DONG}`), ...dongPhu(x, chuLyDoDaXoa(x.lyDo))),
    nut,
  );
}

// ---- ADR-0247: xe, giấy tờ xe, giấy tờ của hồ sơ (người và tổ chức chung một khối), địa điểm. Dòng hiện đủ để nhận ra bản ghi; giấy tờ KHÔNG hiện số, không nơi cấp. --------------------
function dongXe(x: Api.XeTrongThungRacDto): HTMLElement {
  const nut = nutKhoiPhuc({
    tieuDe: `Khôi phục xe ${x.bienSo}?`,
    hauQua: HAU_QUA_KHOI_PHUC_XE,
    duong: `/api/van-chuyen/xe/${encodeURIComponent(x.id)}/khoi-phuc`,
    baoXong: `Đã khôi phục xe ${x.bienSo}.`,
    taiLai: taiVanChuyen,
  });
  return h("div", { class: "dong", "data-nut-xuong": "", "data-xe-id": x.id }, h("span", { class: "dong-chu" }, h("span", null, `${x.bienSo} · ${x.ten}`), ...dongPhu(x, chuLyDoDaXoa(x.lyDo))), nut);
}

/** Dòng phụ «Hết hạn …» của một giấy tờ (không hạn ⇒ không dòng). */
const dongHetHan = (hetHan: string | null): HTMLElement[] => (hetHan ? [h("span", { class: "o-phu" }, `Hết hạn ${ngayVN(hetHan)}`)] : []);

function dongGiayToXe(x: Api.GiayToXeTrongThungRacDto): HTMLElement {
  const nut = nutKhoiPhuc({
    tieuDe: `Khôi phục giấy tờ «${x.tenLoai}» của xe ${x.bienSo}?`,
    hauQua: HAU_QUA_KHOI_PHUC_GIAY_TO_XE,
    duong: `/api/van-chuyen/xe/${encodeURIComponent(x.xeId)}/giay-to/${encodeURIComponent(x.id)}/khoi-phuc`,
    baoXong: `Đã khôi phục giấy tờ «${x.tenLoai}» của xe ${x.bienSo}.`,
    taiLai: taiVanChuyen,
  });
  return h(
    "div",
    { class: "dong", "data-nut-xuong": "", "data-giay-to-xe-id": x.id },
    h("span", { class: "dong-chu" }, h("span", null, `${x.tenLoai} · xe ${x.bienSo}`), ...dongHetHan(x.hetHan), ...dongPhu(x, chuLyDoDaXoa(x.lyDo))),
    nut,
  );
}

function dongGiayToHoSo(x: Api.GiayToHoSoTrongThungRacDto): HTMLElement {
  const kieu = nhanKieuHoSo(x.loaiHoSo);
  const nut = nutKhoiPhuc({
    tieuDe: `Khôi phục giấy tờ «${x.tenLoai}» của ${x.tenHoSo}?`,
    hauQua: HAU_QUA_KHOI_PHUC_GIAY_TO_HO_SO,
    duong: `/api/parties/${encodeURIComponent(x.hoSoId)}/documents/${encodeURIComponent(x.id)}/khoi-phuc`,
    baoXong: `Đã khôi phục giấy tờ «${x.tenLoai}» của ${x.tenHoSo}.`,
    taiLai: taiGiayToHoSo,
  });
  return h(
    "div",
    { class: "dong", "data-nut-xuong": "", "data-giay-to-ho-so-id": x.id },
    h(
      "span",
      { class: "dong-chu" },
      h("span", null, `${x.tenLoai} · `, h("a", { href: `/parties?id=${encodeURIComponent(x.hoSoId)}` }, x.tenHoSo), kieu ? ` · ${kieu}` : null),
      ...dongHetHan(x.hetHan),
      ...dongPhu(x, chuLyDoDaXoa(x.lyDo)),
    ),
    nut,
  );
}

function dongDiaDiem(x: Api.DiaDiemTrongThungRacDto): HTMLElement {
  const nut = nutKhoiPhuc({
    tieuDe: `Khôi phục địa điểm ${x.ten}?`,
    hauQua: HAU_QUA_KHOI_PHUC_DIA_DIEM,
    duong: `/api/locations/${encodeURIComponent(x.id)}/khoi-phuc`,
    baoXong: `Đã khôi phục địa điểm ${x.ten}.`,
    taiLai: taiDiaDiem,
  });
  return h("div", { class: "dong", "data-nut-xuong": "", "data-dia-diem-id": x.id }, h("span", { class: "dong-chu" }, h("span", null, `${x.ten} · ${x.ma}`), ...dongPhu(x, chuLyDoDaXoa(x.lyDo))), nut);
}

// ---- ADR-0264 Đ2: phiếu đăng ký. Dòng hiện mã phiếu, trạng thái lúc xoá, vai đã xin, có tài khoản không — không tên, không liên hệ của người đăng ký; không lối mở thẳng. ----------------
function dongPhieu(x: Api.PhieuTrongThungRacDto): HTMLElement {
  const nut = nutKhoiPhuc({
    tieuDe: `Khôi phục phiếu ${x.id}?`,
    hauQua: x.coTaiKhoan ? HAU_QUA_KHOI_PHUC_PHIEU_CO_TAI_KHOAN : HAU_QUA_KHOI_PHUC_PHIEU,
    duong: `/api/dang-ky/phieu/${encodeURIComponent(x.id)}/khoi-phuc`,
    baoXong: `Đã khôi phục phiếu ${x.id}.`,
    taiLai: taiPhieu,
  });
  const nhan = [x.id, nhanTrangThaiPhieu(x.trangThai), x.tenLoai || null, x.coTaiKhoan ? "kèm tài khoản" : null].filter(Boolean).join(" · ");
  return h("div", { class: "dong", "data-nut-xuong": "", "data-phieu-id": x.id }, h("span", { class: "dong-chu" }, h("span", null, nhan), ...dongPhu(x, chuLyDoDaXoa(x.lyDo))), nut);
}

// ---- ADR-0267 bản một: chuyến xe, điểm đến, khu vực, nhóm dịch vụ, đặc điểm dịch vụ. Bốn loại tra cứu chung một hàm dựng dòng (tên; mã chỉ để gọi lệnh, không in). ----------------
function dongChuyenXe(x: Api.ChuyenXeTrongThungRacDto): HTMLElement {
  const nut = nutKhoiPhuc({
    tieuDe: `Khôi phục chuyến ${x.ma}?`,
    hauQua: HAU_QUA_KHOI_PHUC_CHUYEN_XE,
    duong: `/api/van-chuyen/chuyen/${encodeURIComponent(x.id)}/khoi-phuc`,
    baoXong: `Đã khôi phục chuyến ${x.ma}.`,
    taiLai: taiVanChuyen,
  });
  const nhan = [x.ma, ngayVN(x.ngayChay), x.bienSo, NHAN_TRANG_THAI_CHUYEN[x.trangThai as TrangThaiChuyen] ?? null].filter(Boolean).join(" · ");
  return h("div", { class: "dong", "data-nut-xuong": "", "data-chuyen-id": x.id }, h("span", { class: "dong-chu" }, h("span", null, nhan), ...dongPhu(x, chuLyDoDaXoa(x.lyDo))), nut);
}
const dongMaTen = (o: { ten: string; hauQua: string; duong: (ma: string) => string; taiLai: () => Promise<void> }) => (x: Api.MaTenTrongThungRacDto): HTMLElement => {
  const nut = nutKhoiPhuc({ tieuDe: `Khôi phục ${o.ten} ${x.ten}?`, hauQua: o.hauQua, duong: o.duong(encodeURIComponent(x.ma)), baoXong: `Đã khôi phục ${o.ten} ${x.ten}.`, taiLai: o.taiLai });
  return h("div", { class: "dong", "data-nut-xuong": "", "data-ma": x.ma }, h("span", { class: "dong-chu" }, h("span", null, x.ten), ...dongPhu(x, chuLyDoDaXoa(x.lyDo))), nut);
};
const dongDiemDen = dongMaTen({ ten: "điểm đến", hauQua: HAU_QUA_KHOI_PHUC_DIEM_DEN, duong: (ma) => `/api/diem-den/${ma}/khoi-phuc`, taiLai: () => taiDiaDiem() });
const dongKhuVuc = dongMaTen({ ten: "khu vực", hauQua: HAU_QUA_KHOI_PHUC_KHU_VUC, duong: (ma) => `/api/location-zones/${ma}/khoi-phuc`, taiLai: () => taiDiaDiem() });
const dongNhom = dongMaTen({ ten: "nhóm dịch vụ", hauQua: HAU_QUA_KHOI_PHUC_NHOM, duong: (ma) => `/api/catalog/groups/${ma}/khoi-phuc`, taiLai: () => taiDichVu() });
const dongDacDiem = dongMaTen({ ten: "đặc điểm", hauQua: HAU_QUA_KHOI_PHUC_DAC_DIEM, duong: (ma) => `/api/catalog/dac-diem/${ma}/khoi-phuc`, taiLai: () => taiDichVu() });

/** Tải một khối: đếm cho hàng lọc, dòng hoặc câu rỗng; lỗi ⇒ khuôn lỗi máy chủ có «Thử lại» (`thuLai`: khối đó — ba khối của bảng hoa hồng tải lại cùng nhau). */
async function taiKhoi<T>(loai: LoaiDaXoa, doc: () => Promise<T[]>, dong: (x: T) => HTMLElement, rong: string, thuLai: () => Promise<void>): Promise<void> {
  const k = khoi[loai];
  try {
    const ds = await doc();
    dem[loai] = ds.length;
    k.ds.hidden = ds.length === 0;
    replaceChildren(k.ds, ...ds.map((x) => (loai === "don" ? dong(x) : gomXoaHan(loai, x, dong(x)))));
    replaceChildren(k.tt, ds.length === 0 ? trangThaiHeThong("rong", { cau: rong }) : null);
  } catch (err) {
    dem[loai] = null;
    k.ds.hidden = true;
    replaceChildren(k.tt, trangThaiHeThong("loi-may-chu", { loi: err instanceof ApiError ? err : null, thuLai: () => void thuLai() }));
  }
  veLoc();
}
function taiDon(): Promise<void> {
  return taiKhoi("don", async () => (await api<Api.ThungRacDonResponse>("/api/orders/thung-rac")).don, dongDon, "Chưa có đơn nào đã xoá.", taiDon);
}
function taiHoSo(): Promise<void> {
  return taiKhoi("ho_so", async () => (await api<Api.ThungRacHoSoResponse>("/api/parties/thung-rac")).hoSo, dongHoSo, "Chưa có hồ sơ nào đã xoá.", taiHoSo);
}
function taiTaiKhoan(): Promise<void> {
  return taiKhoi("tai_khoan", async () => (await api<Api.ThungRacTaiKhoanResponse>("/api/staff/thung-rac")).taiKhoan, dongTaiKhoan, "Chưa có tài khoản nào đã xoá.", taiTaiKhoan);
}
/** Ba khối của danh mục (ADR-0267 bản một thêm nhóm, đặc điểm): MỘT lời gọi, ba khối đọc chung kết quả (khuôn `taiHoaHong`). */
async function taiDichVu(): Promise<void> {
  const doc = api<Api.ThungRacDichVuResponse>("/api/catalog/thung-rac");
  doc.catch(() => undefined); // lỗi đọc ở từng khối bên dưới; không để lời hứa bị từ chối mà không ai bắt
  await Promise.all([
    taiKhoi("dich_vu", async () => (await doc).dichVu, dongDichVu, "Chưa có dịch vụ nào đã xoá.", taiDichVu),
    taiKhoi("nhom_dich_vu", async () => (await doc).nhom, dongNhom, "Chưa có nhóm dịch vụ nào đã xoá.", taiDichVu),
    taiKhoi("dac_diem", async () => (await doc).dacDiem, dongDacDiem, "Chưa có đặc điểm dịch vụ nào đã xoá.", taiDichVu),
  ]);
}
/** Ba khối của bảng hoa hồng: MỘT lời gọi, ba khối đọc chung kết quả (lỗi thì cả ba hiện khuôn lỗi, «Thử lại» tải lại cả ba). */
async function taiHoaHong(): Promise<void> {
  const doc = api<Api.ThungRacHoaHongResponse>("/api/pricing/thung-rac");
  doc.catch(() => undefined); // lỗi đọc ở từng khối bên dưới; không để lời hứa bị từ chối mà không ai bắt
  await Promise.all([
    taiKhoi("loai_doi_tac", async () => (await doc).loaiDoiTac, dongLoai, "Chưa có vai trò nào đã xoá.", taiHoaHong),
    taiKhoi("cap", async () => (await doc).cap, dongCap, "Chưa có cấp độ đại lý nào đã xoá.", taiHoaHong),
    taiKhoi("muc", async () => (await doc).muc, dongMuc, "Chưa có mức hoa hồng nào đã xoá.", taiHoaHong),
  ]);
}
/** Hai khối của vận chuyển: MỘT lời gọi, hai khối đọc chung kết quả (khuôn `taiHoaHong`). */
async function taiVanChuyen(): Promise<void> {
  const doc = api<Api.ThungRacVanChuyenResponse>("/api/van-chuyen/thung-rac");
  doc.catch(() => undefined); // lỗi đọc ở từng khối bên dưới; không để lời hứa bị từ chối mà không ai bắt
  await Promise.all([
    taiKhoi("xe", async () => (await doc).xe, dongXe, "Chưa có xe nào đã xoá.", taiVanChuyen),
    taiKhoi("giay_to_xe", async () => (await doc).giayToXe, dongGiayToXe, "Chưa có giấy tờ xe nào đã xoá.", taiVanChuyen),
    taiKhoi("chuyen_xe", async () => (await doc).chuyen, dongChuyenXe, "Chưa có chuyến xe nào đã xoá.", taiVanChuyen),
  ]);
}
function taiGiayToHoSo(): Promise<void> {
  return taiKhoi("giay_to_ho_so", async () => (await api<Api.ThungRacGiayToHoSoResponse>("/api/parties/documents/thung-rac")).giayTo, dongGiayToHoSo, "Chưa có giấy tờ của hồ sơ nào đã xoá.", taiGiayToHoSo);
}
/** Ba khối của địa điểm (ADR-0267 bản một thêm điểm đến, khu vực): MỘT lời gọi, ba khối đọc chung kết quả (khuôn `taiHoaHong`). */
async function taiDiaDiem(): Promise<void> {
  const doc = api<Api.ThungRacDiaDiemResponse>("/api/locations/thung-rac");
  doc.catch(() => undefined); // lỗi đọc ở từng khối bên dưới; không để lời hứa bị từ chối mà không ai bắt
  await Promise.all([
    taiKhoi("dia_diem", async () => (await doc).diaDiem, dongDiaDiem, "Chưa có địa điểm nào đã xoá.", taiDiaDiem),
    taiKhoi("diem_den", async () => (await doc).diemDen, dongDiemDen, "Chưa có điểm đến nào đã xoá.", taiDiaDiem),
    taiKhoi("khu_vuc", async () => (await doc).khuVuc, dongKhuVuc, "Chưa có khu vực nào đã xoá.", taiDiaDiem),
  ]);
}
function taiPhieu(): Promise<void> {
  return taiKhoi("phieu_dang_ky", async () => (await api<Api.ThungRacPhieuResponse>("/api/dang-ky/thung-rac")).phieu, dongPhieu, "Chưa có phiếu đăng ký nào đã xoá.", taiPhieu);
}
const taiHet = (): Promise<unknown> => Promise.all([taiDon(), taiHoSo(), ...(duocKhoiPhuc ? [taiTaiKhoan()] : []), taiDichVu(), taiHoaHong(), taiVanChuyen(), taiGiayToHoSo(), taiDiaDiem(), taiPhieu()]);

if (!moTrang("thungRac", staff)) {
  trangThaiToanTrang("403", { cau: "Chỉ Quản trị hệ thống và Quản trị xem được dữ liệu đã xoá.", trangDau: homeRedirect(staff) ?? "/" });
} else {
  for (const l of LOAI_DA_XOA) khoi[l].goc.hidden = !loaiThay.includes(l);
  if (!duocKhoiPhuc) byId("tr-doan-dan").textContent = "Dữ liệu đã bị xoá nằm ở đây. Bấm «Xoá hẳn» thì mất hẳn, không khôi phục được. Muốn đưa trở lại thì nhờ Quản trị hệ thống.";
  for (const l of loaiThay) replaceChildren(khoi[l].tt, trangThaiHeThong("dang-tai", { khuon: "danh-sach" }));
  veLoc();
  lienKetQuyenXoa.hidden = !can(staff, "account.view"); // lối sang khối «Quyền xoá theo vai trò» ở Quản lý tài khoản (cùng ô với trang đó)
  await taiHet();
  window.addEventListener("can-tai-lai", () => void taiHet());
}
