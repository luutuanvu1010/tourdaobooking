// Khối «Nội dung trang giới thiệu» (ADR-0262) ở trang «Phiếu đăng ký đối tác»: Quản trị hệ thống tự sửa mười bốn ô chữ và con số của trang công khai /dang-ky.
// Chỉ hiện khi `can(staff, "registration.policy.write")`; máy chủ kiểm lại. Bản đang chạy đọc kèm GET /api/dang-ky/chinh-sach (khoá `noiDungGioiThieu`), lưu qua
// POST /api/dang-ky/noi-dung-gioi-thieu kèm mã bản đang thấy (`dangHieuLuc`). Lỗi theo ô hiện ngay dưới ô đó, chữ đang gõ còn nguyên. Ô, nhãn, trần lấy từ MỘT nguồn
// src/shared/noi-dung-gioi-thieu.ts (cùng hàm kiểm với máy chủ). Chỉ dựng DOM bằng h(); vỏ khối, lưới, thanh nút theo khung gốc.
import { ApiError, api, type Api } from "./api";
import { can } from "../src/shared/permissions";
import { O_NOI_DUNG, TRAN, kiemNoiDung, type NoiDungGioiThieu } from "../src/shared/noi-dung-gioi-thieu";
import { h, replaceChildren } from "./dom";
import { luoi, thanhNut, truong } from "./khung";

type Ban = { id: string; tuLuc: string; noiDung: NoiDungGioiThieu };
type Khoa = keyof NoiDungGioiThieu;

export function dungNoiDungGioiThieu(goc: HTMLElement, staff: Api.StaffProfile): void {
  if (!can(staff, "registration.policy.write")) return;
  const bao = h("p", { class: "hint", role: "status", id: "dk-nd-bao", hidden: true });
  const than = h("div", { id: "dk-nd-than" }, h("p", { class: "muted" }, "Đang tải…"));
  let ban: Ban | null = null;
  const o = new Map<Khoa, HTMLInputElement | HTMLTextAreaElement>();
  const loi = new Map<Khoa, HTMLElement>();

  const baoLoi = (k: Khoa, cau: string | null): void => {
    const e = loi.get(k);
    const i = o.get(k);
    if (!e || !i) return;
    e.textContent = cau ?? "";
    e.hidden = !cau;
    if (cau) i.setAttribute("aria-invalid", "true");
    else i.removeAttribute("aria-invalid");
  };
  const docO = (): Record<string, unknown> => Object.fromEntries(O_NOI_DUNG.map((x) => {
    const v = o.get(x.khoa)?.value ?? "";
    return [x.khoa, x.khoa === "chietKhau" ? (/^\d+$/.test(v.trim()) ? Number(v.trim()) : v) : v];
  }));

  const ve = (b: Ban): void => {
    ban = b;
    o.clear();
    loi.clear();
    const dong = O_NOI_DUNG.map((x) => {
      const id = `dk-nd-${x.khoa}`;
      const giaTri = String(b.noiDung[x.khoa]);
      const thuoc = { id, class: "o", value: giaTri, autocomplete: "off", "aria-describedby": `${id}-loi` };
      const i = (x.khoa === "moTa"
        ? h("textarea", { ...thuoc, rows: 4 })
        : x.khoa === "chietKhau"
          ? h("input", { ...thuoc, type: "text", inputmode: "numeric" })
          : h("input", { ...thuoc, type: "text" })) as HTMLInputElement | HTMLTextAreaElement;
      if (i instanceof HTMLTextAreaElement) {
        i.value = giaTri;
        i.addEventListener("keydown", (e) => { if (e.key === "Enter") e.preventDefault(); }); // một dòng: máy chủ không nhận xuống dòng
      }
      i.addEventListener("input", () => baoLoi(x.khoa, null));
      const e = h("div", { id: `${id}-loi`, class: "truong-loi", role: "alert", hidden: true });
      o.set(x.khoa, i);
      loi.set(x.khoa, e);
      const goiY = x.khoa === "chietKhau" ? "Số nguyên 1 đến 100. Trang tự ghi «đến …%» ở tiêu đề, ô số thứ ba và thẻ chiết khấu."
        : x.batBuoc ? `Tối đa ${x.tran} ký tự.` : `Tối đa ${x.tran} ký tự. Để trống thì không hiện.`;
      return truong(x.nhan, i, { cot: x.khoa === "moTa" || x.khoa.startsWith("tieuDe") ? undefined : 6, loi: e, goiY });
    });
    // Nút phụ «Đổi nội dung»: trang đã có nút chính «Lưu» của khối «Nhận đăng ký mới» — một màn chỉ một nút nền đặc (máy đo khung). Động từ «Đổi» là cấp phụ ở bảng
    // động từ → cấp nút (src/shared/cap-nut.ts, ADR-0234 Đ4), cùng khuôn «Đổi mức», «Đổi giá»; giữ «Lưu» mà hạ cấp sẽ thêm một nút lệch bảng (src/cap-nut.test.ts, trần chỉ hạ).
    const luu = h("button", { type: "button", class: "nut", "data-cap": "phu", id: "dk-nd-luu" }, "Đổi nội dung") as HTMLButtonElement;
    luu.addEventListener("click", () => void bamLuu(luu));
    replaceChildren(than, luoi(null, ...dong), thanhNut(null, luu));
  };

  const bamLuu = async (luu: HTMLButtonElement): Promise<void> => {
    if (!ban) return;
    bao.hidden = true;
    for (const x of O_NOI_DUNG) baoLoi(x.khoa, null);
    const k = kiemNoiDung(docO()); // cùng hàm với máy chủ: báo ngay, không gửi khi có ô sai
    if (!k.ok) {
      for (const [khoa, cau] of Object.entries(k.loi)) baoLoi(khoa as Khoa, cau ?? null);
      bao.textContent = k.message;
      bao.hidden = false;
      o.get(Object.keys(k.loi)[0] as Khoa)?.focus();
      return;
    }
    luu.disabled = true;
    try {
      const r = await api<{ noiDungGioiThieu: Ban }>("/api/dang-ky/noi-dung-gioi-thieu", { method: "POST", body: { noiDung: k.noiDung, dangHieuLuc: ban.id } });
      const doi = r.noiDungGioiThieu.id !== ban.id;
      ve(r.noiDungGioiThieu);
      bao.textContent = doi ? "Đã lưu. Người xem tải lại trang đăng ký là thấy chữ mới." : "Không có gì thay đổi.";
    } catch (e) {
      const ct = e instanceof ApiError ? (e.details as { loi?: Partial<Record<Khoa, string>> } | undefined)?.loi : undefined;
      if (ct) for (const [khoa, cau] of Object.entries(ct)) baoLoi(khoa as Khoa, cau ?? null);
      bao.textContent = e instanceof ApiError ? e.message : "Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.";
    } finally {
      bao.hidden = false;
      luu.disabled = false;
    }
  };

  replaceChildren(goc,
    h("header", { class: "khoi-dau" }, h("h2", { id: "dk-nd-heading" }, "Nội dung trang giới thiệu")),
    h("p", { class: "khoi-mo-ta" }, `Chữ và con số ở đầu trang đăng ký đối tác. Đổi xong, người xem tải lại trang là thấy chữ mới. Mỗi lần lưu giữ lại bản cũ. Hotline và email sửa ở Danh bạ, hồ sơ công ty, không ghi vào đây. Tiêu đề hai phần cộng lại tối đa ${TRAN.tieuDe} ký tự.`),
    bao, than);
  goc.hidden = false;
  void (async () => {
    try {
      const cs = await api<{ noiDungGioiThieu?: Ban | null }>("/api/dang-ky/chinh-sach");
      if (cs.noiDungGioiThieu) ve(cs.noiDungGioiThieu);
      else replaceChildren(than, h("p", { class: "o-loi" }, "Chưa có nội dung trang giới thiệu."));
    } catch (e) {
      replaceChildren(than, h("p", { class: "o-loi" }, e instanceof ApiError ? e.message : "Không tải được."));
    }
  })();
}
