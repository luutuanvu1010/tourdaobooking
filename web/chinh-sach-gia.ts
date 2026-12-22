// «Chính sách giá» (ADR-0266 Đ1, Đ3): nút ở dòng NHÓM của màn Dịch vụ & giá (cả màn hẹp), bảng trượt xem / đặt / duyệt / kết thúc chính sách giá theo ngày đi cho cả nhóm.
// Khuôn: web/gia-mua-vu.ts (ADR-0229). Chữ trên màn là TÊN TẠM của ADR (chủ chọn khi xem ảnh thật — HC 5.27).
//   GET  /api/catalog/chinh-sach-gia?nhom=<mã>   → chính sách chờ duyệt / sắp áp / đang áp của nhóm + dịch vụ đang thuộc nhóm với giá hiện tại
//   POST /api/catalog/chinh-sach-gia             → đặt (chờ người khác duyệt)
//   POST /api/catalog/chinh-sach-gia/:id/duyet | /:id/ket-thuc
// Giao diện chỉ ẩn / hiện theo ô quyền (nơi gọi hỏi `can()`); máy chủ kiểm lại và báo lỗi nguyên câu tiếng Việt.
import { ApiError, api, type Api } from "./api";
import { h } from "./dom";
import { moBangTruot } from "./bang-truot";
import { hienBaoNgan } from "./toast";
import { grouped, parseMoney } from "./format";
import { PAX_LABEL, PAX_ORDER, type PaxCode } from "../src/shared/order-lines";
import { ngayDayDu, vnToday } from "../src/shared/vn-date";
import { can, holdsPartner, isOffice, type PermissionHolder } from "../src/shared/permissions";

type ChinhSach = Api.CatalogChinhSachGiaDto;
/** Ô quyền của người xem — nơi gọi tính bằng `can()` (cùng bảng với máy chủ). */
export interface QuyenChinhSachGia {
  /** `catalog.price_policy.write` && văn phòng && không giữ quyền Đối tác: xem, đặt, kết thúc. */
  dat: boolean;
  /** `catalog.price_policy.approve`: duyệt chính sách người khác đặt. */
  duyet: boolean;
}
/** Ô quyền chính sách giá — hỏi bảng quyền (Hiến chương 5.28); dùng cho cả màn đầy đủ và màn hẹp. */
export const quyenChinhSachGia = (who: PermissionHolder): QuyenChinhSachGia => {
  const vanPhong = isOffice(who) && !holdsPartner(who);
  return { dat: vanPhong && can(who, "catalog.price_policy.write"), duyet: vanPhong && can(who, "catalog.price_policy.approve") };
};
export interface ChinhSachGiaNut {
  /** Nút «Chính sách giá» ở dòng nhóm (ẩn khi thiếu ô `dat`). */
  nut(maNhom: string, tenNhom: string, lop: string): HTMLButtonElement;
}

const lyDo = (err: unknown): string => (err instanceof ApiError ? err.message : "Không kết nối được máy chủ. Hãy thử lại.");
const khoangChu = (c: { tuNgay: string; denNgay: string }): string => `${ngayDayDu(c.tuNgay)} – ${ngayDayDu(c.denNgay)}`;
/** Trạng thái (ADR-0266 «Chữ trên màn», theo bảng từ ADR-0130): Chờ duyệt / Sắp áp dụng / Đang áp dụng. */
const trangThai = (c: ChinhSach, homNay: string): "Chờ duyệt" | "Sắp áp dụng" | "Đang áp dụng" => (!c.daDuyet ? "Chờ duyệt" : c.tuNgay > homNay ? "Sắp áp dụng" : "Đang áp dụng");
const giaChu = (g: number | null): string => (g === null ? "giá hiện tại" : `${grouped(g)} đ`);

export function taoChinhSachGia(quyen: QuyenChinhSachGia, sauKhiDoi: () => void): ChinhSachGiaNut {
  async function mo(maNhom: string, tenNhom: string, opener: HTMLButtonElement): Promise<void> {
    const hn = vnToday(new Date());
    const loi = h("div", { class: "alert", role: "alert", hidden: true });
    const dangCo = h("div", { class: "gmv-ds", "data-khoi": "csg-ds" }, h("p", { class: "muted" }, "Đang tải…"));
    const bangGia = h("div", { "data-khoi": "csg-bang" });
    const tuNgay = h("input", { type: "date", class: "o", id: "csg-tu", min: hn, value: hn, required: true }) as HTMLInputElement;
    const denNgay = h("input", { type: "date", class: "o", id: "csg-den", min: hn, value: hn, required: true }) as HTMLInputElement;
    const ghiChu = h("input", { type: "text", class: "o", id: "csg-ghi-chu", maxlength: 200, placeholder: "Ví dụ: Bảng giá năm 2027" }) as HTMLInputElement;
    const luu = h("button", { type: "button", class: "nut", "data-cap": "chinh", "data-action": "chinh-sach-gia-luu" }, "Thêm chính sách") as HTMLButtonElement;
    let ds: ChinhSach[] = [];
    /** Hàng của form: mỗi dịch vụ đang thuộc nhóm — ô «Đưa vào» và ô giá cho loại khách đang bán. */
    let hang: { ma: string; ten: string; chon: HTMLInputElement; o: Partial<Record<PaxCode, HTMLInputElement>> }[] = [];
    const bao = (cau: string): void => {
      loi.textContent = cau;
      loi.hidden = false;
      loi.scrollIntoView({ block: "nearest" });
    };

    const nutLenh = (chu: string, action: string, cap: "loi" | "nguy-hiem", duong: string, xong: (r: unknown) => void): HTMLButtonElement => {
      const b = h("button", { type: "button", class: "nut", "data-cap": cap, "data-action": action }, chu) as HTMLButtonElement;
      b.addEventListener("click", async () => {
        loi.hidden = true;
        b.disabled = true;
        try {
          xong(await api(duong, { method: "POST", body: {} }));
          veDangCo();
          sauKhiDoi();
        } catch (err) {
          bao(lyDo(err));
          b.disabled = false;
        }
      });
      return b;
    };
    const dong = (c: ChinhSach): HTMLElement => {
      const duong = `/api/catalog/chinh-sach-gia/${encodeURIComponent(c.id)}`;
      const nutDuyet = !c.daDuyet && quyen.duyet && !c.cuaToi
        ? nutLenh("Duyệt", "chinh-sach-gia-duyet", "loi", `${duong}/duyet`, (r) => {
            const moi = (r as Api.CatalogChinhSachGiaResponse).chinhSach;
            ds = ds.map((x) => (x.id === moi.id ? moi : x));
            hienBaoNgan(`${tenNhom}: chính sách giá ${khoangChu(moi)} đã duyệt.`);
          })
        : null;
      const nutKt = nutLenh("Ngừng áp dụng", "chinh-sach-gia-ket-thuc", "nguy-hiem", `${duong}/ket-thuc`, () => {
        ds = ds.filter((x) => x.id !== c.id);
        hienBaoNgan(`${tenNhom}: đã kết thúc chính sách giá ${khoangChu(c)}. Đơn đã lập giữ nguyên giá.`);
      });
      return h("li", { "data-chinh-sach": c.id },
        h("span", null, `${khoangChu(c)} · ${trangThai(c, hn)}${c.ghiChu ? ` · ${c.ghiChu}` : ""}`),
        h("ul", { class: "muted" }, ...c.dong.map((d) => h("li", null, `${d.ten}: ${PAX_ORDER.filter((k) => d.gia[k] !== null).map((k) => `${PAX_LABEL[k]} ${giaChu(d.gia[k])}`).join(", ")}`))),
        !c.daDuyet && c.cuaToi && h("span", { class: "hint" }, " Bạn đặt — cần người khác duyệt."),
        h("div", { class: "actions" }, nutDuyet, nutKt));
    };
    const nhomDs = (tieuDe: string, cac: ChinhSach[], rong: string): HTMLElement[] => [
      h("h3", null, tieuDe),
      h("ul", { class: "nbn-ds" }, ...(cac.length === 0 ? [h("li", { class: "muted" }, rong)] : cac.map(dong))),
    ];
    const veDangCo = (): void => {
      const cac = [...ds].sort((a, b) => a.tuNgay.localeCompare(b.tuNgay));
      dangCo.replaceChildren(
        ...nhomDs("Chờ duyệt", cac.filter((c) => !c.daDuyet), "Không có chính sách chờ duyệt."),
        ...nhomDs("Đang áp dụng và sắp áp dụng", cac.filter((c) => c.daDuyet), "Chưa có chính sách giá đã duyệt."),
        h("p", { class: "muted" }, "Chính sách đã kết thúc hoặc đã qua ngày cuối xem ở Nhật ký. Chính sách đã đặt không sửa được: đặt nhầm thì bấm «Ngừng áp dụng» rồi đặt lại."),
      );
    };
    const veBangGia = (dichVu: Api.CatalogChinhSachGiaListResponse["dichVu"]): void => {
      hang = dichVu.map((d) => {
        const chon = h("input", { type: "checkbox", id: `csg-chon-${d.ma}`, checked: true }) as HTMLInputElement;
        const o: Partial<Record<PaxCode, HTMLInputElement>> = {};
        for (const k of PAX_ORDER) {
          const g = d.gia[k];
          if (g === null) continue; // loại khách dịch vụ không bán: không có ô (Đ1 mục 5)
          const input = h("input", { type: "text", inputmode: "numeric", class: "o", id: `csg-${d.ma}-${k}`, autocomplete: "off", value: grouped(g) }) as HTMLInputElement;
          input.addEventListener("blur", () => {
            const n = parseMoney(input.value);
            if (input.value.trim() !== "" && Number.isFinite(n)) input.value = grouped(n);
          });
          o[k] = input;
        }
        return { ma: d.ma, ten: d.ten, chon, o };
      });
      bangGia.replaceChildren(
        h("h3", null, "Giá theo dịch vụ"),
        h("p", { class: "muted" }, "Giá làm sẵn là giá hiện tại. Sửa ô cần đổi; bỏ dấu «Đưa vào» ở dịch vụ không muốn đưa vào chính sách. Ô để trống thì dùng giá hiện tại."),
        ...(hang.length === 0
          ? [h("p", { class: "muted" }, "Nhóm chưa có dịch vụ nào.")]
          : hang.map((r) => h("fieldset", { class: "lb-truong", "data-dich-vu": r.ma },
              h("legend", { class: "nhan" }, r.ten),
              h("label", { for: r.chon.id }, r.chon, " Đưa vào"),
              ...PAX_ORDER.flatMap((k) => (r.o[k] ? [h("label", { class: "nhan", for: r.o[k]!.id }, PAX_LABEL[k]), r.o[k]!] : []))))),
      );
    };

    const bang = moBangTruot({
      title: `Chính sách giá: ${tenNhom}`,
      opener,
      body: [
        h("p", { class: "muted" }, "Đặt trước giá của các dịch vụ trong nhóm cho các chuyến có ngày đi trong một khoảng. Ngày nào có nhiều chính sách thì chính sách bắt đầu muộn hơn được áp."),
        h("p", { class: "muted" }, "Giá mùa vụ (nếu có) vẫn cộng thêm trên giá chính sách. Đơn đã xác nhận giữ nguyên giá. Phí đưa đón không đổi."),
        h("p", { class: "alert warn", "data-khoi": "csg-can-duyet" }, "Giá chỉ áp sau khi người khác duyệt."),
        dangCo,
        h("h3", null, "Thêm chính sách"),
        h("div", { class: "lb-truong" }, h("label", { class: "nhan", for: "csg-tu" }, "Từ ngày đi"), tuNgay),
        h("div", { class: "lb-truong" }, h("label", { class: "nhan", for: "csg-den" }, "Đến hết ngày đi"), denNgay),
        h("div", { class: "lb-truong" }, h("label", { class: "nhan", for: "csg-ghi-chu" }, "Ghi chú (không bắt buộc)"), ghiChu),
        bangGia,
        loi,
      ],
      foot: [luu],
    });
    if (!bang) return;
    tuNgay.addEventListener("change", () => {
      denNgay.min = tuNgay.value || hn;
      if (denNgay.value < tuNgay.value) denNgay.value = tuNgay.value;
    });
    try {
      const r = await api<Api.CatalogChinhSachGiaListResponse>(`/api/catalog/chinh-sach-gia?nhom=${encodeURIComponent(maNhom)}`);
      ds = r.chinhSach;
      veDangCo();
      veBangGia(r.dichVu);
    } catch (err) {
      dangCo.replaceChildren();
      bao(lyDo(err));
    }
    luu.addEventListener("click", async () => {
      loi.hidden = true;
      if (!tuNgay.value || !denNgay.value) return bao("Chọn từ ngày đi và đến hết ngày đi; ngày cuối không được trước ngày đầu.");
      // Ô trống = không gửi (dùng giá hiện tại); chữ không phải số gửi nguyên để máy chủ trả đúng câu.
      const dongGui = hang.filter((r) => r.chon.checked).map((r) => {
        const gia: Partial<Record<PaxCode, number>> = {};
        for (const k of PAX_ORDER) {
          const o = r.o[k];
          if (o && o.value.trim() !== "") gia[k] = parseMoney(o.value);
        }
        return { ma: r.ma, gia };
      });
      luu.disabled = true;
      bang.setBusy(true);
      try {
        const r = await api<Api.CatalogChinhSachGiaResponse>("/api/catalog/chinh-sach-gia", {
          method: "POST",
          body: { nhom: maNhom, tuNgay: tuNgay.value, denNgay: denNgay.value, ghiChu: ghiChu.value, dong: dongGui } satisfies Api.CatalogChinhSachGiaInput,
        });
        bang.setBusy(false);
        bang.close(false);
        hienBaoNgan(`${tenNhom}: đã đặt chính sách giá ${khoangChu(r.chinhSach)}. Giá chỉ áp sau khi người khác duyệt.`, { tong: "cat" });
        sauKhiDoi();
      } catch (err) {
        bang.setBusy(false);
        bao(lyDo(err));
        luu.disabled = false;
      }
    });
  }

  return {
    nut(maNhom, tenNhom, lop) {
      const b = h("button", { type: "button", class: lop, "data-action": "chinh-sach-gia", hidden: !quyen.dat, "aria-label": `Chính sách giá: ${tenNhom}` }, "Chính sách giá") as HTMLButtonElement;
      b.addEventListener("click", () => void mo(maNhom, tenNhom, b));
      return b;
    },
  };
}
