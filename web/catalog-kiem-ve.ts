// Công tắc «Cần kiểm vé» của màn Dịch vụ & giá (ADR-0169 Đ4, thay trang riêng của ADR-0136 Đ1, Đ5). Gọi:
//   GET  /api/cai-dat/xac-nhan-don → cờ theo dịch vụ / nhóm + công tắc tự kiểm;
//   POST /api/cai-dat/xac-nhan-don { pham, ma, canXacNhan } | { tuXacNhanNoiBo };
//   GET  /api/catalog/quan-ly-ban, PUT /api/catalog/:code/ngung-ban → màn hẹp của Quản lý bán hàng;
//   ADR-0242 Đ1.2: nút «Đồng bộ ngay từ Google Sheet» đã gỡ (route `POST /api/catalog/sync` trả 410) — Nền tảng là nguồn duy nhất của danh mục.
// Ẩn/hiện hỏi `can()`; máy chủ kiểm lại. Luật ở src/shared/dich-vu-kiem-ve.ts. Không innerHTML.
import type { PermissionHolder } from "../src/shared/permissions";
import { TEN_CHUA_PHAN_LOAI, cauHoiNgungBan, demKiemVe, locNhomKiemVe, moSanNhomKiemVe, nhanNguonKiemVe, xepNhomKiemVe, type DongDichVuKiemVe, type NhomKiemVe } from "../src/shared/dich-vu-kiem-ve";
import { ApiError, api, type Api } from "./api";
import { taoNgungBanNgay } from "./ngung-ban-ngay";
import { taoTraLucCheckinDv } from "./catalog-tra-luc-checkin";
import { taoGiaMuaVu, type QuyenGiaMuaVu } from "./gia-mua-vu";
import { quyenChinhSachGia, taoChinhSachGia } from "./chinh-sach-gia";
import { hoiXacNhan } from "./bang-truot";
import { nutViecDong } from "./viec-dong";
import { icon } from "./icons";
import { h, replaceChildren } from "./dom";
import { showError } from "./shell";
import { hienBaoNgan } from "./toast";
import { hopXoaCauHinh } from "./xoa-cau-hinh";

const URL_CAI_DAT = "/api/cai-dat/xac-nhan-don";
const lyDo = (err: unknown): string => (err instanceof ApiError ? err.message : "Không kết nối được máy chủ.");

export interface KiemVe {
  dongCo(): Api.CaiDatXacNhanResponse["dongCo"];
  tuKiem(): boolean;
  tai(): Promise<void>;
  /** Một công tắc: gạt xong tải lại cờ rồi gọi `sauKhiDoi`. */
  congTac(nhan: string, bat: boolean, duLieu: Record<string, string>, khiBam: (nut: HTMLButtonElement) => void): HTMLButtonElement;
  luu(nut: HTMLButtonElement, than: Api.CaiDatXacNhanInput, cauBao: string): Promise<void>;
  /** Khối một vé: chữ nhìn thấy «Cần kiểm vé» + chữ nguồn (`nhanNguon`) cạnh công tắc; tên công tắc đọc từ hai chữ đó (aria-labelledby) kèm tên vé ẩn. */
  oKiemVe(ma: string, ten: string, can: boolean, nhanNguon: string): HTMLElement;
  /** Công tắc cả nhóm, có hộp hỏi lại. */
  congTacNhom(ma: string, ten: string, can: boolean): HTMLButtonElement;
  /** Khối công tắc tự kiểm vé (chỉ Toàn quyền vẽ). */
  khoiTuKiem(): HTMLElement;
}

let demNhan = 0;

export function taoKiemVe(errorEl: HTMLElement, sauKhiDoi: () => void): KiemVe {
  let caiDat: Api.CaiDatXacNhanResponse = { dongCo: [], tuXacNhanNoiBo: true };

  const congTac: KiemVe["congTac"] = (nhan, bat, duLieu, khiBam) => {
    const nut = h("button", { type: "button", role: "switch", class: "dp-switch", "aria-checked": String(bat), "aria-label": nhan, ...duLieu }, h("span", { class: "dp-switch-knob", "aria-hidden": "true" })) as HTMLButtonElement;
    nut.addEventListener("click", () => khiBam(nut));
    return nut;
  };

  const luu: KiemVe["luu"] = async (nut, than, cauBao) => {
    errorEl.hidden = true;
    nut.disabled = true;
    try {
      caiDat = await api<Api.CaiDatXacNhanResponse>(URL_CAI_DAT, { method: "POST", body: than });
      hienBaoNgan(cauBao);
      sauKhiDoi();
    } catch (err) {
      showError(errorEl, lyDo(err));
      errorEl.scrollIntoView({ block: "nearest" });
      nut.disabled = false;
    }
  };

  const doiCaNhom = async (ma: string, ten: string, canMoi: boolean, nut: HTMLButtonElement): Promise<void> => {
    const dongY = await hoiXacNhan({
      tieuDe: canMoi ? `Bật kiểm vé cho cả nhóm ${ten}?` : `Tắt kiểm vé cả nhóm ${ten}?`,
      hauQua: canMoi
        ? "Đơn mới có vé thuộc nhóm này phải chờ người kiểm vé. Vé đã đặt riêng giữ nguyên. Đơn đã xác nhận không đổi."
        : "Vé của nhóm này xác nhận như thường, trừ vé đã đặt riêng. Đơn đang chờ kiểm vé vẫn phải được quyết.",
      nhanNguyHiem: canMoi ? "Bật cả nhóm" : "Tắt cả nhóm",
      opener: nut,
    });
    if (dongY) await luu(nut, { pham: "GROUP", ma, canXacNhan: canMoi }, canMoi ? `Nhóm ${ten}: cần kiểm vé.` : `Nhóm ${ten}: không cần kiểm vé.`);
  };

  return {
    dongCo: () => caiDat.dongCo,
    tuKiem: () => caiDat.tuXacNhanNoiBo,
    tai: async () => {
      caiDat = await api<Api.CaiDatXacNhanResponse>(URL_CAI_DAT);
    },
    congTac,
    luu,
    oKiemVe: (ma, ten, can, nhanNguon) => {
      const id = `kv-nhan-${++demNhan}`;
      const nut = congTac("", can, { "data-action": "kiem-ve" }, (n) => void luu(n, { pham: "SERVICE", ma, canXacNhan: !can }, can ? `${ten}: không cần kiểm vé.` : `${ten}: cần kiểm vé.`));
      nut.removeAttribute("aria-label");
      nut.setAttribute("aria-labelledby", `${id}-ten ${id}-nhan ${id}-nguon`);
      return h(
        "div",
        { class: "kv-o" },
        h("div", { class: "kv-chu" }, h("span", { class: "visually-hidden", id: `${id}-ten` }, ten), h("span", { id: `${id}-nhan` }, "Cần kiểm vé"), h("span", { class: "hint", id: `${id}-nguon` }, nhanNguon)),
        nut,
      );
    },
    congTacNhom: (ma, ten, can) => congTac(`Cả nhóm cần kiểm vé: ${ten}`, can, { "data-action": "ca-nhom" }, (nut) => void doiCaNhom(ma, ten, !can, nut)),
    khoiTuKiem: () => {
      const bat = caiDat.tuXacNhanNoiBo;
      return h(
        "div",
        { class: "kv-dong" },
        h(
          "div",
          { class: "kv-chu" },
          h("span", { class: "kv-ten" }, "Nhân viên tự kiểm vé đơn mình lập"),
          h("span", { class: "hint" }, bat ? "Đang bật: người kiểm vé tự quyết được đơn do chính mình lập. Đối tác và Thực tập luôn chờ người khác." : "Đang tắt: mọi đơn cần kiểm vé phải do người khác với người lập quyết."),
        ),
        congTac("Nhân viên tự kiểm vé đơn mình lập", bat, { "data-action": "tu-kiem" }, (nut) => void luu(nut, { tuXacNhanNoiBo: !bat }, bat ? "Đã tắt nhân viên tự kiểm vé." : "Đã bật nhân viên tự kiểm vé.")),
      );
    },
  };
}

/**
 * Màn hẹp của Quản lý bán hàng (ADR-0169 Đ4): tên vé theo nhóm, ô tìm, công tắc kiểm vé, Ngừng bán / Mở bán lại, Xoá. Không giá, không sửa nhóm.
 * ADR-0242 Đ1.2: không còn nút «Đồng bộ ngay từ Google Sheet» ở đầu màn.
 */
export async function veManHep(
  noiDungEl: HTMLElement, errorEl: HTMLElement, quyenMuaVu: QuyenGiaMuaVu,
  /** ADR-0229 (chủ 23/11): màn hẹp mở cả cho người chỉ giữ ô giá mùa vụ (Kế toán) — nút Ngừng bán, Ngừng bán theo ngày, Cần kiểm vé chỉ hiện khi giữ ô tương ứng (trang hỏi bảng quyền). */
  quyenMan: {
    ngungBan: boolean; kiemVe: boolean; /** ADR-0237: ô xem / ô bật-tắt dấu «Trả lúc check-in» (Quản lý bán hàng dùng màn này). */ checkinXem: boolean; checkinSua: boolean;
    /** ADR-0238 Phần 3, ADR-0242 Đ3.1: có nút «Xoá» dịch vụ không — CHÍNH `coNutXoaDichVu` của người xem (hàm quyền của máy chủ; không còn đòi ngừng bán). */
    xoa: () => boolean;
    /** Người xem — nút «Mở …» trong hộp Xoá bị vướng chỉ hiện khi người này mở được màn đích (đặc tả 2026-12-08). */
    nguoi: PermissionHolder;
  },
): Promise<void> {
  let dm: Api.CatalogQuanLyBanResponse | null = null;
  let tuKhoa = "";
  const nhomMo = new Set<string>();
  const dsEl = h("div", { class: "kv-ds" });
  const veDs = (): void => {
    if (!dm) return;
    const ds = locNhomKiemVe(xepNhomKiemVe(dm.dichVu, dm.nhom, kv.dongCo(), true), tuKhoa);
    if (ds.length === 0) {
      replaceChildren(dsEl, h("p", { class: "rong" }, tuKhoa.trim() === "" ? "Danh mục chưa có dịch vụ." : "Không có vé khớp từ đang tìm."));
      return;
    }
    replaceChildren(dsEl, ...ds.map((n) => theNhom(n, moSanNhomKiemVe(ds, n, tuKhoa.trim() !== ""))));
  };
  const kv = taoKiemVe(errorEl, veDs);
  const ngungNgay = taoNgungBanNgay(quyenMan.ngungBan, veDs); // ô `catalog.hidden.write` (màn hẹp nay mở cả cho người chỉ giữ ô giá mùa vụ)
  const giaMuaVu = taoGiaMuaVu(quyenMuaVu, veDs); // ADR-0229 Đ9: ô quyền do trang hỏi bảng quyền
  const chinhSachGia = taoChinhSachGia(quyenChinhSachGia(quyenMan.nguoi), () => undefined); // ADR-0266: nút ở dòng nhóm
  const checkin = taoTraLucCheckinDv(errorEl, quyenMan.checkinXem, quyenMan.checkinSua, veDs); // ADR-0237

  const doiBan = async (d: DongDichVuKiemVe, nut: HTMLButtonElement): Promise<void> => {
    if (d.dangBan && !(await hoiXacNhan({ ...cauHoiNgungBan(d.ten), opener: nut }))) return;
    errorEl.hidden = true;
    nut.disabled = true;
    try {
      const r = await api<Api.CatalogNgungBanResponse>(`/api/catalog/${encodeURIComponent(d.ma)}/ngung-ban`, { method: "PUT", body: { ngungBan: d.dangBan } satisfies Api.CatalogNgungBanInput });
      dm = dm && { ...dm, dichVu: dm.dichVu.map((x) => (x.code === r.code ? { ...x, dangBan: !r.ngungBan } : x)) };
      hienBaoNgan(r.ngungBan ? `${d.ten}: đã ngừng bán.` : `${d.ten}: đã mở bán lại.`);
      veDs();
    } catch (err) {
      showError(errorEl, lyDo(err));
      errorEl.scrollIntoView({ block: "nearest" });
      nut.disabled = false;
    }
  };

  const dongVe = (d: DongDichVuKiemVe): HTMLElement => {
    const nutBan = h("button", { type: "button", class: "nut", "data-cap": d.dangBan ? "nguy-hiem" : "phu", "data-action": "ngung-ban" }, d.dangBan ? "Ngừng bán" : "Mở bán lại") as HTMLButtonElement;
    // ADR-0242 Đ3.1: «Xoá» hiện cả với dịch vụ đang bán (máy ngừng bán trong cùng lô Xoá); còn vướng thì máy chủ từ chối, dịch vụ vẫn đang bán.
    const nutXoa = quyenMan.xoa() ? (h("button", { type: "button", class: "nut", "data-cap": "nguy-hiem", "data-action": "xoa-dich-vu" }, "Xoá") as HTMLButtonElement) : null;
    const viec = nutViecDong(d.ten, [quyenMan.ngungBan && nutBan, ngungNgay.nut("SERVICE", d.ma, d.ten, "nut"), giaMuaVu.nut("SERVICE", d.ma, d.ten, "nut"), checkin.nut("SERVICE", d.ma, d.ten, "nut")]);
    // Nút nằm trong bảng «⋯» đã đóng khi việc chạy: hộp hỏi lấy nút «⋯» của dòng làm nút mở. «Xoá» hiện THẲNG trên dòng (ADR-0242 Đ3.1), là nút mở của chính hộp hỏi.
    nutBan.addEventListener("click", () => void doiBan(d, viec ?? nutBan));
    nutXoa?.addEventListener("click", () => hopXoaCauHinh({
      tieuDe: `Xoá dịch vụ ${d.ten}?`, duong: `/api/catalog/${encodeURIComponent(d.ma)}/xoa`, baoXong: `Đã xoá dịch vụ ${d.ten}.`, opener: nutXoa, nguoi: quyenMan.nguoi,
      sauKhiXoa: () => {
        dm = dm && { ...dm, dichVu: dm.dichVu.filter((x) => x.code !== d.ma) }; // dịch vụ đã xoá rời màn (máy chủ cũng không trả nó nữa)
        veDs();
      },
    }));
    return h(
      "div",
      { class: "kv-dong kv-dong-ve", "data-ngung": d.dangBan ? undefined : "", "data-ma": d.ma },
      h("div", { class: "kv-chu" }, h("span", { class: "kv-ten" }, d.ten), !d.dangBan && h("span", { class: "huy-hieu", "data-tong": "xam" }, icon("ban", 14), "Đã ngừng bán"), ...ngungNgay.nhanDichVu(d.ma, dm?.dichVu.find((x) => x.code === d.ma)?.groupCode ?? null), ...giaMuaVu.nhanDichVu(d.ma, dm?.dichVu.find((x) => x.code === d.ma)?.groupCode ?? null), ...checkin.nhanDichVu(d.ma, dm?.dichVu.find((x) => x.code === d.ma)?.groupCode ?? null)),
      viec,
      nutXoa,
      quyenMan.kiemVe && kv.oKiemVe(d.ma, d.ten, d.can, nhanNguonKiemVe(d)),
    );
  };

  const theNhom = (n: NhomKiemVe, moSan: boolean): HTMLElement => {
    const khoa = n.ma ?? TEN_CHUA_PHAN_LOAI;
    const the = h(
      "details",
      { class: "kv-nhom", "data-nhom": khoa, open: moSan || nhomMo.has(khoa) },
      h("summary", { class: "kv-dau" }, h("h2", {}, n.ten), h("span", { class: "hint" }, demKiemVe(n))),
      n.ma === null
        ? null
        : h(
            "div",
            { class: "kv-dong kv-ca-nhom" },
            h("div", { class: "kv-chu" }, h("span", { class: "kv-ten" }, quyenMan.kiemVe ? "Cả nhóm cần kiểm vé" : "Cả nhóm"), quyenMan.kiemVe && h("span", { class: "hint" }, "Vé đã đặt riêng không đổi theo nhóm."), ...ngungNgay.nhanNhom(n.ma), ...giaMuaVu.nhanNhom(n.ma), ...checkin.nhanNhom(n.ma)),
            quyenMan.kiemVe && kv.congTacNhom(n.ma, n.ten, n.caNhomCan),
            nutViecDong(n.ten, [ngungNgay.nut("GROUP", n.ma, n.ten, "nut"), giaMuaVu.nut("GROUP", n.ma, n.ten, "nut"), chinhSachGia.nut(n.ma, n.ten, "nut"), checkin.nut("GROUP", n.ma, n.ten, "nut")]),
          ),
      ...n.dichVu.map(dongVe),
    ) as HTMLDetailsElement;
    the.addEventListener("toggle", () => (the.open ? nhomMo.add(khoa) : nhomMo.delete(khoa)));
    return the; // kế hoạch 2026-12-05 lô 2, DV-12: mọi nhóm chung MỘT khối (dưới), mỗi nhóm một dòng mở / đóng có mũi tên — trước đây mỗi nhóm một khối riêng
  };

  try {
    const [, ds] = await Promise.all([quyenMan.kiemVe ? kv.tai() : Promise.resolve(), api<Api.CatalogQuanLyBanResponse>("/api/catalog/quan-ly-ban"), ngungNgay.tai(), giaMuaVu.tai(), checkin.tai()]);
    dm = ds;
    const oTim = h("input", { type: "search", class: "o", id: "kv-tim", placeholder: "Ví dụ: buffet" }) as HTMLInputElement;
    oTim.addEventListener("input", () => {
      tuKhoa = oTim.value;
      veDs();
    });
    replaceChildren(noiDungEl, h("section", { class: "khoi" }, h("div", { class: "thanh-loc" }, h("label", { class: "nhan", for: "kv-tim" }, "Tìm vé"), oTim), dsEl));
    veDs();
    noiDungEl.hidden = false;
  } catch (err) {
    showError(errorEl, lyDo(err));
  }
}
