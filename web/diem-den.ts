// Màn «Điểm đến» (/diem-den — ADR-0253 Đ1; Task 5). Chỉ Quản trị hệ thống (ô settings.ops qua `moTrang("diemDen")` — máy chủ hỏi lại ở mọi route `/api/diem-den/quan`, POST, PUT).
// Liệt kê mọi điểm đến; «Thêm điểm đến» (điểm đến mới sinh ra ở trạng thái TẮT — Đ1.4); «Sửa» tên, thứ tự, «Dòng thương hiệu», «Khẩu hiệu» (hai ô bản 2 mới dùng cho ảnh gửi
// khách); «Bật» / «Tắt» ngay trên dòng. Dòng mặc định mang nhãn «Mặc định» và KHÔNG có nút tắt (máy chủ và trigger cũng chặn). Không xoá (Đ1.3). Khoá lạc quan `updatedAt`.
// Khuôn trang theo web/ly-do-dieu-phoi.ts: khuôn Thiết lập, bảng trượt cho thêm / sửa, lỗi của thao tác hiện trong bảng.
import type { DiemDenQuanDto, DiemDenQuanListResponse, DiemDenQuanResponse } from "../src/shared/contracts";
import { moTrang } from "../src/shared/muc-giao-dien";
import { ApiError, api } from "./api";
import { moBangTruot, type BangTruot } from "./bang-truot";
import { byId, h, replaceChildren } from "./dom";
import { loiCua } from "./giay-to-ui";
import { icon } from "./icons";
import { dsDong, khoi, truong } from "./khung";
import { initShell, showError } from "./shell";

const errorEl = byId("error");
const okEl = byId("dd-ok");
const khoiEl = byId("dd-khoi");
/** Cỡ chữ tối đa — đúng luật máy chủ (`diem-den-rules.ts`). */
const TOI_DA = { ten: 60, dong: 80, khau: 160 } as const;
const STALE = "Điểm đến vừa được người khác sửa. Đã nạp bản mới — hãy kiểm tra rồi làm lại nếu vẫn cần.";

const staff = await initShell();
let ds: DiemDenQuanDto[] = [];
let dangGui = false;

const nap = async (): Promise<void> => {
  ds = (await api<DiemDenQuanListResponse>("/api/diem-den/quan")).diemDen;
};
function bao(ok: string | null, loi: string | null): void {
  showError(okEl, ok);
  showError(errorEl, loi);
}

/** Lệnh ghi: xong ⇒ nạp lại, vẽ lại, báo; 409 stale ⇒ nạp lại rồi báo; lỗi khác ⇒ câu máy chủ (trong bảng nếu có bảng). */
async function ghi(fn: () => Promise<string>, bang?: { bang: BangTruot; loi: HTMLElement }): Promise<void> {
  if (dangGui) return;
  dangGui = true;
  bao(null, null);
  if (bang) showError(bang.loi, null);
  bang?.bang.setBusy(true);
  try {
    const cau = await fn();
    bang?.bang.close(false);
    await nap();
    ve();
    bao(cau, null);
  } catch (err) {
    if (err instanceof ApiError && err.code === "stale") {
      bang?.bang.close(false);
      await nap().catch(() => undefined);
      ve();
      bao(null, STALE);
    } else if (bang) showError(bang.loi, loiCua(err));
    else bao(null, loiCua(err));
  } finally {
    bang?.bang.setBusy(false);
    dangGui = false;
  }
}

const o = (id: string, giaTri: string, toiDa: number): HTMLInputElement => h("input", { id, class: "o", type: "text", value: giaTri, maxLength: toiDa, autocomplete: "off" });

/** Bảng trượt thêm / sửa: Tên, Thứ tự, Dòng thương hiệu, Khẩu hiệu. */
function moBieuMau(d: DiemDenQuanDto | null, opener: HTMLElement): void {
  const ten = o("dd-ten", d?.ten ?? "", TOI_DA.ten);
  const thuTu = h("input", { id: "dd-thu-tu", class: "o", type: "number", min: 0, max: 9999, value: String(d?.thuTu ?? 0) });
  const dong = o("dd-dong-thuong-hieu", d?.dongThuongHieu ?? "", TOI_DA.dong);
  const khau = o("dd-khau-hieu", d?.khauHieu ?? "", TOI_DA.khau);
  const loi = h("div", { class: "alert", role: "alert", hidden: true });
  const bieuMau = h("form", { id: "dd-bieu-mau", class: "luoi", autocomplete: "off" },
    truong("Tên", ten), truong("Thứ tự", thuTu), truong("Dòng thương hiệu", dong), truong("Khẩu hiệu", khau));
  const luu = h("button", { type: "submit", class: "nut", "data-co": "lon", "data-cap": "chinh", "data-action": d ? "luu-sua" : "luu-them" }, "Lưu");
  luu.setAttribute("form", "dd-bieu-mau");
  const dongNut = h("button", { type: "button", class: "nut", "data-co": "lon", "data-action": "dong" }, "Đóng");
  bao(null, null);
  const bang = moBangTruot({ title: d ? `Sửa điểm đến ${d.ten}` : "Thêm điểm đến", body: [loi, bieuMau], foot: [dongNut, luu], footClass: "vc-foot-2", opener });
  if (!bang) return;
  dongNut.addEventListener("click", () => bang.close());
  bieuMau.addEventListener("submit", (e) => {
    e.preventDefault();
    const than = { ten: ten.value, thuTu: Number(thuTu.value || 0), dongThuongHieu: dong.value, khauHieu: khau.value };
    void ghi(async () => {
      if (!d) {
        const r = await api<DiemDenQuanResponse>("/api/diem-den", { method: "POST", body: than });
        return `Đã thêm điểm đến «${r.diemDen.ten}» (đang tắt).`;
      }
      await api<DiemDenQuanResponse>(`/api/diem-den/${encodeURIComponent(d.ma)}`, { method: "PUT", body: { ...than, dangBat: d.dangBat, expectedUpdatedAt: d.updatedAt } });
      return `Đã sửa điểm đến «${than.ten.trim()}».`;
    }, { bang, loi });
  });
  ten.focus();
}

function dongDiemDen(d: DiemDenQuanDto): HTMLElement {
  const sua = h("button", { type: "button", class: "nut", "data-cap": "phu", "data-action": "sua", "aria-label": `Sửa điểm đến ${d.ten}` }, "Sửa");
  sua.addEventListener("click", () => moBieuMau(d, sua));
  // Đ1.3: dòng mặc định không có nút tắt (luôn bật).
  const batTat = d.macDinh
    ? null
    : d.dangBat
      ? h("button", { type: "button", class: "nut", "data-cap": "phu", "data-action": "tat", "aria-label": `Tắt điểm đến ${d.ten}` }, "Tắt")
      : h("button", { type: "button", class: "nut", "data-cap": "phu", "data-action": "bat", "aria-label": `Bật điểm đến ${d.ten}` }, "Bật");
  batTat?.addEventListener("click", () => void ghi(async () => {
    await api<DiemDenQuanResponse>(`/api/diem-den/${encodeURIComponent(d.ma)}`, {
      method: "PUT", body: { ten: d.ten, thuTu: d.thuTu, dongThuongHieu: d.dongThuongHieu, khauHieu: d.khauHieu, dangBat: !d.dangBat, expectedUpdatedAt: d.updatedAt },
    });
    return d.dangBat ? `Đã tắt điểm đến «${d.ten}».` : `Đã bật điểm đến «${d.ten}».`;
  }));
  return h(
    "div",
    { class: "dong", "data-ma": d.ma, "data-ngung": d.dangBat ? undefined : "" },
    // Dòng thương hiệu (dữ liệu của điểm đến, sửa ở khung Sửa) hiện dưới tên: người quản thấy ngay chữ in trên ảnh gửi khách; cũng giữ tỉ lệ chữ đậm của khuôn Thiết lập dưới trần khi chỉ một dòng (cham-khung-goc.mjs).
    h("div", { class: "dong-chu" }, h("span", null, d.ten), d.dongThuongHieu ? h("span", { class: "o-phu" }, d.dongThuongHieu) : null, h("span", { class: "o-phu" }, `Thứ tự ${d.thuTu}`)),
    d.macDinh ? h("span", { class: "huy-hieu", "data-tong": "bien", "data-mac-dinh": "" }, icon("check", 14), "Mặc định") : null,
    d.dangBat ? null : h("span", { class: "huy-hieu", "data-tong": "xam" }, icon("ban", 14), "Đã tắt"),
    sua,
    batTat,
  );
}

function ve(): void {
  const them = h("button", { type: "button", class: "nut", "data-cap": "chinh", "data-action": "them" }, "Thêm điểm đến"); // «Thêm…» là nút chính theo bảng động từ (ADR-0234 Đ4)
  them.addEventListener("click", () => moBieuMau(null, them));
  replaceChildren(khoiEl, khoi(
    { tieuDe: "Điểm đến", idTieuDe: "dd-tieu-de", viec: [them], viecODau: true, kieu: "bang", moTa: "Điểm đến mới sinh ra ở trạng thái tắt; bật khi đã có nhóm và dịch vụ. Điểm đến không xoá được." },
    dsDong(null, ...ds.map(dongDiemDen)),
  ));
}

async function main(): Promise<void> {
  if (!moTrang("diemDen", staff)) return showError(errorEl, "Chỉ Quản trị hệ thống được quản lý điểm đến.");
  try {
    await nap();
  } catch (err) {
    return showError(errorEl, loiCua(err));
  }
  ve();
}
await main();
