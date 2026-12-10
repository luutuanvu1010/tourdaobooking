// Khối «Quyền xoá theo vai trò» của trang Quản lý tài khoản (ADR-0240 Đ4, đặc tả 2026-12-03 mục 2.1). Chỉ Toàn quyền thấy (người gọi truyền `duocDoi`); máy chủ kiểm lại ở mọi route.
// Bốn dòng (Quản trị, Kế toán, Quản lý bán hàng, Nhân sự — ADR-0264 Đ3): công tắc, số người có quyền nhờ vai trò, người đổi và lúc đổi gần nhất. Gạt công tắc → `GET …/xem-truoc` → hộp xác nhận nêu các con số →
// chỉ khi bấm xác nhận mới `PUT …/quyen-xoa-theo-vai` (kèm đúng các con số đã xem). 409 `xem_truoc_da_doi` / `chinh_sach_da_doi`: báo và tải lại, không dòng nào đổi.
// Dưới bốn dòng: «Người giữ Quyền xoá» (chuyển từ trang «Dữ liệu đã xoá»), mỗi người ghi nguồn «theo vai trò» hoặc «cấp riêng», nút «Sửa» mở màn sửa tài khoản có sẵn. Không innerHTML.
import { ApiError, api, type Api } from "./api";
import { PERMISSION_LABEL, type PermissionCode } from "../src/shared/permissions";
import { moBangTruot } from "./bang-truot";
import { h, replaceChildren } from "./dom";
import { dateTime } from "./format";
import { icon } from "./icons";
import { hienBaoNgan } from "./toast";

export interface KhoiQuyenXoa {
  /** Vẽ lại từ lần nạp `GET /api/staff` mới nhất. */
  ve(r: Api.StaffListResponse): void;
}

type Dong = Api.QuyenXoaTheoVaiDong;

const NGUON: Readonly<Record<"vai_tro" | "cap_rieng", string>> = { vai_tro: "theo vai trò", cap_rieng: "cấp riêng" };

/** Dòng số liệu của hộp xác nhận: «Sẽ có thêm: 2 người.» — chỉ dòng có số > 0 (trừ hai dòng đầu, luôn có). */
export function dongSoXemTruoc(x: Api.QuyenXoaTheoVaiSo): string[] {
  const c = [`Người sẽ có thêm Quyền xoá: ${x.coThem}.`, `Người sẽ mất Quyền xoá: ${x.matDi}.`];
  if (x.dangXuat > 0) c.push(`Người bị đăng xuất vì đang dùng mã gửi qua email (Quyền xoá chỉ dùng ứng dụng xác thực): ${x.dangXuat}.`);
  if (x.kieuCu > 0) c.push(`Tài khoản kiểu cũ (chưa gán vai trò) không áp được: ${x.kieuCu}.`);
  if (x.ngung > 0) c.push(`Trong các con số trên có tài khoản đang ngưng: ${x.ngung}.`);
  return c;
}

/** Câu mở đầu của hộp xác nhận: không hứa điều chưa xảy ra khi số người đổi bằng 0 (ADR-0240 Đ4, người đánh giá giao diện 4/12). */
export function cauMoDau(x: Api.QuyenXoaTheoVaiXemTruoc): string {
  if (x.bat) return x.coThem === 0 ? "Chưa ai có thêm Quyền xoá lúc này. Người được gán vai trò này về sau sẽ có Quyền xoá." : "Người giữ vai trò này sẽ có Quyền xoá. Quyền áp ngay, không cần đăng nhập lại.";
  return x.matDi === 0 ? "Chưa ai mất Quyền xoá lúc này. Người được gán vai trò này về sau sẽ không có Quyền xoá nhờ vai trò." : "Người chỉ có Quyền xoá nhờ vai trò này sẽ mất quyền ngay. Quyền cấp riêng cho từng người vẫn giữ.";
}

export function dungKhoiQuyenXoa(o: {
  goc: HTMLElement;
  /** Người xem là Toàn quyền (ô gán / gỡ Toàn quyền). Không phải thì khối ẩn hẳn. */
  duocDoi: boolean;
  /** Nạp lại danh sách tài khoản (và vẽ lại khối này). */
  taiLai: () => Promise<void>;
  baoLoi: (cau: string | null) => void;
  /** Người xem sửa được tài khoản này không (cùng luật nút «Sửa» của dòng). */
  quanDuoc: (s: Api.StaffListRowDto) => boolean;
  moSua: (s: Api.StaffListRowDto, opener: HTMLElement) => void;
}): KhoiQuyenXoa {
  const tenGoc = (g: Dong["goc"]): string => PERMISSION_LABEL[g as PermissionCode];
  let dangBan = false;

  function hopXacNhan(d: Dong, xt: Api.QuyenXoaTheoVaiXemTruoc, opener: HTMLElement): void {
    const bat = xt.bat;
    const giu = h("button", { type: "button", class: "nut", "data-co": "lon" }, "Thôi");
    const chot = h("button", { type: "button", class: "nut", "data-co": "lon", ...(bat ? { "data-cap": "chinh" } : { "data-tong": "nguy-hiem" }) }, bat ? "Bật" : "Tắt");
    const loi = h("p", { class: "alert", role: "alert", hidden: true });
    const bang = moBangTruot({
      title: `${bat ? "Bật" : "Tắt"} Quyền xoá cho vai trò ${tenGoc(d.goc)}?`,
      body: [
        h("div", { class: "sheet-canh-bao" }, icon("alertCircle", 24)),
        h("p", null, cauMoDau(xt)),
        h("ul", null, ...dongSoXemTruoc(xt).map((c) => h("li", null, c))),
        loi,
      ],
      foot: [giu, chot],
      footClass: "sheet-foot-xac-nhan",
      opener,
      vaiTro: "alertdialog",
      khongNutDong: true,
    });
    if (!bang) return;
    giu.addEventListener("click", () => bang.close());
    chot.addEventListener("click", async () => {
      chot.disabled = true;
      giu.disabled = true;
      bang.setBusy(true);
      const body: Api.QuyenXoaTheoVaiRequest = { vaiTro: d.goc, bat, xemTruoc: { coThem: xt.coThem, matDi: xt.matDi, dangXuat: xt.dangXuat, kieuCu: xt.kieuCu, ngung: xt.ngung } };
      try {
        await api<Api.QuyenXoaTheoVaiResponse>("/api/staff/quyen-xoa-theo-vai", { method: "PUT", body });
      } catch (err) {
        bang.setBusy(false);
        const c409 = err instanceof ApiError && err.status === 409;
        if (!c409) {
          chot.disabled = false;
          giu.disabled = false;
          loi.textContent = err instanceof ApiError ? err.message : "Không kết nối được máy chủ.";
          loi.hidden = false;
          return;
        }
        // Dữ liệu đã đổi giữa lúc xem và lúc lưu: không dòng nào đổi — đóng hộp, báo, tải lại để xem số mới.
        bang.close();
        await o.taiLai();
        o.baoLoi(err.message);
        return;
      }
      bang.setBusy(false);
      bang.close();
      hienBaoNgan(`Đã ${bat ? "bật" : "tắt"} Quyền xoá cho vai trò ${tenGoc(d.goc)}.`, { tong: "la" });
      await o.taiLai();
    });
  }

  async function gat(d: Dong, nut: HTMLButtonElement): Promise<void> {
    if (dangBan) return;
    dangBan = true;
    nut.disabled = true;
    o.baoLoi(null);
    try {
      const bat = !d.bat;
      const xt = await api<Api.QuyenXoaTheoVaiXemTruoc>(`/api/staff/quyen-xoa-theo-vai/xem-truoc?${new URLSearchParams({ vaiTro: d.goc, bat: bat ? "1" : "0" })}`);
      if (xt.khongDoi) await o.taiLai(); // đã ở trạng thái đó (người khác vừa đổi): chỉ vẽ lại
      else hopXacNhan(d, xt, nut);
    } catch (err) {
      o.baoLoi(err instanceof ApiError ? err.message : "Không kết nối được máy chủ.");
    } finally {
      dangBan = false;
      nut.disabled = false;
    }
  }

  function dongVaiTro(d: Dong): HTMLElement {
    const nhan = tenGoc(d.goc);
    const nut = h("button", { type: "button", role: "switch", class: "dp-switch", "aria-checked": String(d.bat), "aria-label": `Quyền xoá cho vai trò ${nhan}`, "data-vai-tro": d.goc }, h("span", { class: "dp-switch-knob", "aria-hidden": "true" })) as HTMLButtonElement;
    nut.addEventListener("click", () => void gat(d, nut));
    return h(
      "div",
      { class: "dong", "data-vai-tro": d.goc },
      h(
        "span",
        { class: "dong-chu" },
        h("span", null, nhan),
        h("span", { class: "o-phu" }, `${d.soNguoiNhoVaiTro} người có Quyền xoá nhờ vai trò này`),
        h("span", { class: "o-phu" }, d.luc ? `Đổi gần nhất: ${dateTime(d.luc)}${d.nguoiDoi ? ` bởi ${d.nguoiDoi}` : ""}` : "Chưa đổi lần nào"),
      ),
      nut,
    );
  }

  const tomTat = h("span", { class: "o-phu" });
  const dsVai = h("div", { class: "ds-dong" });
  const dsNguoi = h("div", { class: "ds-dong" });
  const ttNguoi = h("p", { class: "khoi-mo-ta", hidden: true }, "Chưa ai có Quyền xoá.");
  replaceChildren(
    o.goc,
    h("summary", { class: "khoi-dau" }, h("span", { class: "qx-tieu" }, "Quyền xoá theo vai trò"), tomTat),
    h("p", { class: "khoi-mo-ta" }, "Chỉ Quản trị hệ thống cấp hoặc gỡ Quyền xoá, theo vai trò hoặc cho từng người."),
    dsVai,
    h("div", { class: "khoi-dau" }, h("h3", null, "Người giữ Quyền xoá")),
    ttNguoi,
    dsNguoi,
  );
  o.goc.hidden = !o.duocDoi;

  return {
    ve(r) {
      if (!o.duocDoi) return;
      replaceChildren(dsVai, ...r.quyenXoaTheoVai.map(dongVaiTro));
      const giu = r.staff.filter((s) => s.quyenXoaNguon !== null);
      const soVaiBat = r.quyenXoaTheoVai.filter((d) => d.bat).length;
      tomTat.textContent = `${soVaiBat} trong ${r.quyenXoaTheoVai.length} vai trò đang bật · ${giu.length} người giữ`;
      ttNguoi.hidden = giu.length > 0;
      replaceChildren(
        dsNguoi,
        ...giu.map((s) => {
          const sua = o.quanDuoc(s) ? h("button", { type: "button", class: "nut", "data-cap": "phu", "data-action": "sua-tai-khoan" }, "Sửa") : null;
          sua?.addEventListener("click", () => o.moSua(s, sua));
          const kem = s.permissions.filter((p) => p !== "DATA_TRASH").map((p) => PERMISSION_LABEL[p]).join(", ");
          return h(
            "div",
            { class: "dong", "data-staff-id": s.id },
            h("span", { class: "dong-chu" }, h("span", null, s.fullName), h("span", { class: "o-phu" }, `${NGUON[s.quyenXoaNguon!]}${kem ? ` · ${kem}` : ""}${s.active ? "" : " · đã ngưng"}`)),
            sua,
          );
        }),
      );
    },
  };
}
