// Khối «Quản trị hệ thống» của trang Quản lý tài khoản (ADR-0270). Chỉ Quản trị hệ thống thấy (người gọi truyền `duocDoi`); máy chủ kiểm lại ở mọi route.
// Danh sách người đang giữ quyền; «Cấp quyền» cho một tài khoản nội bộ; «Gỡ quyền» ở từng dòng. Tài khoản gốc mang nhãn «Tài khoản gốc», không có nút gỡ.
// «Chuyển tài khoản gốc» chỉ hiện với CHÍNH tài khoản gốc. Màn hình chỉ phát lệnh: cấp / gỡ là MỘT lệnh `POST /api/staff/:id/quan-tri-he-thong`; máy chủ tự đi cửa đổi vai trò /
// đổi quyền đang có (phần thuần dùng chung: src/shared/cap-quan-tri-he-thong.ts — ở đây chỉ dùng để lọc danh sách chọn). Không innerHTML.
import { ApiError, api, type Api } from "./api";
import { capDuocCho, giuQuanTriHeThong } from "../src/shared/cap-quan-tri-he-thong";
import { moBangTruot } from "./bang-truot";
import { h, replaceChildren } from "./dom";
import { icon } from "./icons";
import { hienBaoNgan } from "./toast";

export interface KhoiQuanTriHeThong {
  /** Vẽ lại từ lần nạp `GET /api/staff` mới nhất. */
  ve(r: Api.StaffListResponse): void;
}
type Dong = Api.StaffListRowDto;
const LOI_MANG = "Không kết nối được máy chủ.";

export function dungKhoiQuanTriHeThong(o: {
  goc: HTMLElement;
  /** Người xem là Quản trị hệ thống (ô gán / gỡ quyền này). Không phải thì khối ẩn hẳn. */
  duocDoi: boolean;
  /** Mã tài khoản của người xem. */
  toi: string;
  taiLai: () => Promise<void>;
  moSua: (s: Dong, opener: HTMLElement) => void;
}): KhoiQuanTriHeThong {
  let ds: Dong[] = [];
  let maGoc: string | null = null;

  /** MỘT lệnh của máy chủ (ADR-0270 Đ2): máy chủ tự đọc trạng thái và đi đúng cửa đổi quyền đang có. `false` ⇒ quyền đến từ vai trò, phải đổi ở màn Sửa. */
  async function doi(s: Dong, giu: boolean): Promise<boolean> {
    const body: Api.QuanTriHeThongRequest = { giu };
    try {
      await api<Api.StaffResponse>(`/api/staff/${s.id}/quan-tri-he-thong`, { method: "POST", body });
      return true;
    } catch (err) {
      if (err instanceof ApiError && err.code === "quyen_nho_vai_tro") return false;
      throw err;
    }
  }

  /** Hộp xác nhận dùng chung: `lam` chạy khi bấm nút chốt; ném lỗi thì hiện câu ngay trong hộp. */
  function hop(v: { tieuDe: string; than: (HTMLElement | null)[]; chot: HTMLButtonElement; opener: HTMLElement; lam: () => Promise<string | null> }): void {
    const giu = h("button", { type: "button", class: "nut", "data-co": "lon" }, "Thôi");
    const loi = h("p", { class: "alert", role: "alert", hidden: true });
    const bang = moBangTruot({ title: v.tieuDe, body: [h("div", { class: "sheet-canh-bao" }, icon("alertCircle", 24)), ...v.than, loi], foot: [giu, v.chot], footClass: "sheet-foot-xac-nhan", opener: v.opener, vaiTro: "alertdialog", khongNutDong: true });
    if (!bang) return;
    giu.addEventListener("click", () => bang.close());
    v.chot.addEventListener("click", async () => {
      v.chot.disabled = true;
      giu.disabled = true;
      bang.setBusy(true);
      loi.hidden = true;
      try {
        const cau = await v.lam();
        bang.setBusy(false);
        bang.close();
        if (cau) hienBaoNgan(cau, { tong: "la" });
        await o.taiLai();
      } catch (err) {
        bang.setBusy(false);
        v.chot.disabled = false;
        giu.disabled = false;
        loi.textContent = err instanceof ApiError ? err.message : LOI_MANG;
        loi.hidden = false;
      }
    });
  }

  const oChon = (id: string, nhan: string, ung: Dong[]): HTMLSelectElement =>
    h("select", { id, class: "o", "aria-label": nhan }, h("option", { value: "" }, "Chọn tài khoản"), ...ung.map((s) => h("option", { value: s.id }, s.fullName))) as HTMLSelectElement;

  function moCap(opener: HTMLElement): void {
    const ung = ds.filter(capDuocCho);
    const chon = oChon("qtht-chon-cap", "Tài khoản nhận quyền Quản trị hệ thống", ung);
    const chot = h("button", { type: "button", class: "nut", "data-co": "lon", "data-cap": "chinh", id: "qtht-chot-cap" }, "Cấp quyền") as HTMLButtonElement;
    hop({
      tieuDe: "Cấp quyền Quản trị hệ thống?",
      than: [
        h("p", null, "Người được cấp làm được mọi việc trên Nền tảng, kể cả cấp và gỡ quyền này của người khác. Họ không gỡ được quyền của tài khoản gốc."),
        ung.length > 0 ? chon : h("p", { class: "muted" }, "Không còn tài khoản nội bộ đang hoạt động nào chưa giữ quyền này."),
      ],
      chot, opener,
      lam: async () => {
        const s = ung.find((x) => x.id === chon.value);
        if (!s) throw new ApiError(400, "invalid_input", "Chọn tài khoản nhận quyền.");
        await doi(s, true);
        return `Đã cấp quyền Quản trị hệ thống cho ${s.fullName}.`;
      },
    });
    chot.disabled = ung.length === 0;
  }

  function moGo(s: Dong, opener: HTMLElement): void {
    const chot = h("button", { type: "button", class: "nut", "data-co": "lon", "data-tong": "nguy-hiem", id: "qtht-chot-go" }, "Gỡ quyền") as HTMLButtonElement;
    hop({
      tieuDe: `Gỡ quyền Quản trị hệ thống của ${s.fullName}?`,
      than: [h("p", null, "Người này mất quyền ngay. Các quyền khác của họ giữ nguyên.")],
      chot, opener,
      lam: async () => {
        if (!(await doi(s, false))) {
          // Quyền đến từ vai trò (vai trò IT) hoặc quyền kiểu cũ lệch: đổi là việc của màn Sửa tài khoản.
          queueMicrotask(() => o.moSua(s, opener));
          return "Quyền này của người đó đến từ vai trò, không gỡ được ở đây. Hãy đổi ở màn sửa tài khoản.";
        }
        return `Đã gỡ quyền Quản trị hệ thống của ${s.fullName}.`;
      },
    });
  }

  function moChuyenGoc(opener: HTMLElement): void {
    const ung = ds.filter((s) => giuQuanTriHeThong(s) && s.active && s.id !== o.toi);
    const chon = oChon("qtht-chon-goc", "Tài khoản sẽ làm tài khoản gốc", ung);
    const chot = h("button", { type: "button", class: "nut", "data-co": "lon", "data-tong": "nguy-hiem", id: "qtht-chot-goc" }, "Chuyển quyền tài khoản gốc cho người khác") as HTMLButtonElement;
    hop({
      tieuDe: "Chuyển quyền tài khoản gốc cho người khác?",
      than: [
        h("p", null, "Sau khi chuyển, bạn vẫn là Quản trị hệ thống, nhưng người giữ tài khoản gốc mới gỡ được quyền, ngưng hoặc xoá tài khoản của bạn. Chỉ người đó chuyển lại được cho bạn."),
        ung.length > 0 ? chon : h("p", { class: "muted" }, "Chưa có Quản trị hệ thống nào khác đang hoạt động. Hãy cấp quyền cho người đó trước."),
      ],
      chot, opener,
      lam: async () => {
        const s = ung.find((x) => x.id === chon.value);
        if (!s) throw new ApiError(400, "invalid_input", "Chọn tài khoản sẽ làm tài khoản gốc.");
        const body: Api.DoiTaiKhoanGocRequest = { staffId: s.id };
        await api<Api.DoiTaiKhoanGocResponse>("/api/staff/tai-khoan-goc", { method: "POST", body });
        return `Đã chuyển tài khoản gốc cho ${s.fullName}.`;
      },
    });
    chot.disabled = ung.length === 0;
  }

  const tomTat = h("span", { class: "o-phu" });
  const dsNguoi = h("div", { class: "ds-dong" });
  const nutCap = h("button", { type: "button", class: "nut", "data-cap": "phu", id: "qtht-cap" }, "Cấp quyền");
  const nutGoc = h("button", { type: "button", class: "nut", "data-cap": "phu", id: "qtht-chuyen-goc", hidden: true }, "Chuyển quyền tài khoản gốc cho người khác");
  nutCap.addEventListener("click", () => moCap(nutCap));
  nutGoc.addEventListener("click", () => moChuyenGoc(nutGoc));
  replaceChildren(
    o.goc,
    h("summary", { class: "khoi-dau" }, h("span", { class: "qx-tieu" }, "Quản trị hệ thống"), tomTat),
    h("p", { class: "khoi-mo-ta" }, "Người giữ quyền này làm được mọi việc trên Nền tảng. Riêng tài khoản gốc thì không ai gỡ quyền, ngưng hay xoá được."),
    h("div", { class: "khoi-dau" }, h("h3", null, "Người giữ quyền"), h("div", { class: "thanh-nut" }, nutCap, nutGoc)),
    dsNguoi,
  );
  o.goc.hidden = !o.duocDoi;

  return {
    ve(r) {
      if (!o.duocDoi) return;
      ds = r.staff;
      maGoc = r.taiKhoanGoc;
      const giu = ds.filter(giuQuanTriHeThong);
      tomTat.textContent = `${giu.length} người giữ`;
      nutGoc.hidden = maGoc !== o.toi;
      replaceChildren(
        dsNguoi,
        ...giu.map((s) => {
          const laGoc = s.id === maGoc;
          const go = !laGoc && s.id !== o.toi ? h("button", { type: "button", class: "nut", "data-cap": "phu", "data-action": "go-quan-tri-he-thong" }, "Gỡ quyền") : null;
          go?.addEventListener("click", () => moGo(s, go));
          const phu = [laGoc ? "Tài khoản gốc" : null, s.id === o.toi ? "bạn" : null, s.active ? null : "đã ngưng"].filter(Boolean).join(" · ");
          return h("div", { class: "dong", "data-staff-id": s.id, ...(laGoc ? { "data-goc": "" } : {}) }, h("span", { class: "dong-chu" }, h("span", null, s.fullName), phu ? h("span", { class: "o-phu" }, phu) : null), go);
        }),
      );
    },
  };
}
