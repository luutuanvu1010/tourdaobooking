// Khối «Ngày bắt đầu cách ghi sổ mới» ở trang «Cài đặt lập đơn» (ADR-0283 Đ1; kế hoạch 25/12/2026, lát L4b): chỉ Quản trị hệ thống xem và đặt (ô `settings.ops`, máy chủ kiểm lại ở
// `GET` / `POST /api/moc-so-luong-a`). Bảng chỉ thêm dòng: đặt lại = dòng mới, «dừng» = dòng để trống ngày; máy chủ từ chối ngày trước hôm nay. Không innerHTML.
import { CHU_SO_MOI, NUT_DAT_MOC, NUT_DUNG_MOC } from "../src/shared/so-luong-a-chu";
import { datMocXaHon } from "../src/shared/so-luong-a";
import { ngayDayDu, vnToday } from "../src/shared/vn-date";
import { ApiError, api, type Api } from "./api";
import { hoiXacNhan } from "./bang-truot";
import { h, replaceChildren } from "./dom";
import { icon } from "./icons";
import { thanhNut, truong } from "./khung";
import { hienBaoNgan } from "./toast";

const DUONG = "/api/moc-so-luong-a";
const LOI_MANG = "Không kết nối được. Kiểm tra mạng rồi thử lại.";
const C = CHU_SO_MOI.manDatMoc;
/** L9 MỞ KHOÁ: đổi thành false (hoặc xoá cùng câu `chuaDungDuoc`) khi kiểm cuối đạt. Chỉ khoá nút trên màn; máy chủ nhận lệnh như trước. «Dừng» không khoá: đó là lối an toàn. */
const KHOA_DAT_MOC: boolean = true;

/** Khối khác trên trang có câu đổi theo việc đã đặt ngày hay chưa (web/o-dat-coc-cai-dat.ts). Chưa đọc được ngày thì coi như chưa đặt: giữ câu cũ. */
let daDatNgay = false;
const nghe: ((da: boolean) => void)[] = [];
export function theoNgayBatDau(cb: (da: boolean) => void): void { nghe.push(cb); cb(daDatNgay); }

export async function ganCaiDatMocSo(el: HTMLElement): Promise<void> {
  const doc = (): Promise<Api.MocSoLuongADto> => api<Api.MocSoLuongADto>(DUONG);
  let s: Api.MocSoLuongADto;
  try {
    s = await doc();
  } catch {
    return; // không có quyền, mất mạng: khối ẩn như các công tắc cạnh nó
  }
  const ve = (d: Api.MocSoLuongADto): void => {
    daDatNgay = d.ngay !== null;
    for (const cb of nghe) cb(daDatNgay);
    const homNay = vnToday(new Date());
    const loi = h("p", { class: "alert", role: "alert", hidden: true });
    const ngay = h("input", { class: "o", type: "date", id: "moc-so-ngay", min: homNay, value: d.ngay !== null && d.ngay > homNay ? d.ngay : "", disabled: KHOA_DAT_MOC });
    const dat = h("button", { type: "button", class: "nut", "data-cap": "phu", id: "moc-so-dat", disabled: KHOA_DAT_MOC, "aria-describedby": KHOA_DAT_MOC ? "moc-so-chua-dung-duoc" : null }, NUT_DAT_MOC);
    const dung = d.ngay === null ? null : h("button", { type: "button", class: "nut", "data-cap": "loi", id: "moc-so-dung" }, NUT_DUNG_MOC);
    const baoLoi = (cau: string): void => { loi.textContent = cau; loi.hidden = false; };
    const ghi = async (nut: HTMLButtonElement, moi: string | null): Promise<void> => {
      loi.hidden = true;
      const dongY = moi === null
        ? await hoiXacNhan({ tieuDe: C.hoiDung, hauQua: C.hauQuaDung, nhanNguyHiem: NUT_DUNG_MOC, opener: nut })
        : await hoiXacNhan({ tieuDe: C.hoiDat(ngayDayDu(moi)), hauQua: datMocXaHon({ dangAp: d.ngay, moi, homNay }) ? C.hauQuaDatXaHon(ngayDayDu(moi)) : C.hauQuaDat, nhanNguyHiem: NUT_DAT_MOC, opener: nut });
      if (!dongY) return;
      nut.disabled = true;
      try {
        ve(await api<Api.MocSoLuongADto>(DUONG, { method: "POST", body: { ngay: moi, tuLucDaDoc: d.tuLuc } }));
        hienBaoNgan(moi === null ? C.daDung : C.daDat(ngayDayDu(moi)));
      } catch (err) {
        if (err instanceof ApiError && err.status === 409) void doc().then(ve, () => undefined).then(() => { const o = el.querySelector<HTMLElement>("[role=alert]"); if (o) { o.textContent = err.message; o.hidden = false; } });
        else { baoLoi(err instanceof ApiError ? err.message : LOI_MANG); nut.disabled = false; }
      }
    };
    dat.addEventListener("click", () => {
      if (!ngay.value) return baoLoi(C.chuaChonNgay);
      if (ngay.value < homNay) return baoLoi(CHU_SO_MOI.ngayLui);
      void ghi(dat, ngay.value);
    });
    dung?.addEventListener("click", () => void ghi(dung, null));
    const [tong, nhan, cau] = d.ngay === null ? (["cat", C.nhanChuaDat, C.cauChuaDat] as const) : d.ngay > homNay ? (["bien", C.nhanSapAp, C.cauSapAp(ngayDayDu(d.ngay))] as const) : (["la", C.nhanDangAp, C.cauDangAp(ngayDayDu(d.ngay))] as const);
    replaceChildren(
      el,
      h("h3", { id: "moc-so-heading" }, C.tieuDe),
      h("div", { class: "hang", id: "moc-so-trang-thai" }, h("span", { class: "huy-hieu", "data-tong": tong }, icon(d.ngay === null ? "alert" : "check", 16), nhan), h("span", null, cau)),
      h("p", { class: "muted" }, C.giaiThich),
      h("p", { class: "alert warn", id: "moc-so-canh-bao" }, C.canhBao),
      truong(C.oNgay, ngay),
      loi,
      KHOA_DAT_MOC ? h("p", { class: "muted", id: "moc-so-chua-dung-duoc" }, C.chuaDungDuoc) : null,
      thanhNut(null, dat, dung),
    );
  };
  ve(s);
  el.hidden = false;
}
