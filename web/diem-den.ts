// Màn «Điểm đến» (/diem-den — ADR-0253 Đ1; Task 5). Chỉ Quản trị hệ thống (ô settings.ops qua `moTrang("diemDen")` — máy chủ hỏi lại ở mọi route `/api/diem-den/quan`, POST, PUT).
// Liệt kê mọi điểm đến; «Thêm điểm đến» (điểm đến mới sinh ra ở trạng thái TẮT — Đ1.4); «Sửa» tên, thứ tự, «Dòng thương hiệu», «Khẩu hiệu» (hai ô bản 2 mới dùng cho ảnh gửi
// khách); «Bật» / «Tắt» ngay trên dòng. Dòng mặc định mang nhãn «Mặc định» và KHÔNG có nút tắt (máy chủ và trigger cũng chặn). Không xoá cứng (Đ1.3); nút «Xoá» đưa vào «Dữ liệu đã xoá» (ADR-0267 bản một). Khoá lạc quan `updatedAt`.
// Khuôn trang theo web/ly-do-dieu-phoi.ts: khuôn Thiết lập, bảng trượt cho thêm / sửa, lỗi của thao tác hiện trong bảng.
import type { DiemDenQuanDto, DiemDenQuanListResponse, DiemDenQuanResponse, KhungGioDonResponse } from "../src/shared/contracts";
import { hienBoLocDiemDen } from "../src/shared/diem-den";
import { MAX_CAU_LUU_Y, chuCuaKhung, docKhungTuChu, kiemCauLuuY, nhanKhung } from "../src/shared/khung-gio-don";
import { can } from "../src/shared/permissions";
import { moTrang } from "../src/shared/muc-giao-dien";
import { quyenXoaDiemDen } from "../src/shared/quyen-xoa";
import { ApiError, api } from "./api";
import { moBangTruot, type BangTruot } from "./bang-truot";
import { byId, h, replaceChildren } from "./dom";
import { loiCua } from "./giay-to-ui";
import { icon } from "./icons";
import { dsDong, khoi, truong } from "./khung";
import { initShell, showError } from "./shell";
import { hopXoaCauHinh } from "./xoa-cau-hinh";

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
  // ADR-0267 bản một: nút «Xoá» — chỉ dựng khi CHÍNH hàm quyền của máy chủ cho phép; điểm đến mặc định luôn bật nên không có nút. Máy chủ tự tắt rồi đưa vào «Dữ liệu đã xoá»; còn nhóm
  // dịch vụ, địa điểm, đơn hay chuyến chưa xong thì hộp hiện nguyên câu 409 của máy chủ.
  const xoa = !d.macDinh && quyenXoaDiemDen(staff).duoc ? h("button", { type: "button", class: "nut", "data-cap": "nguy-hiem", "data-action": "xoa", "aria-label": `Xoá điểm đến ${d.ten}` }, "Xoá") : null;
  xoa?.addEventListener("click", () =>
    hopXoaCauHinh({
      tieuDe: `Xoá điểm đến ${d.ten}?`, duong: `/api/diem-den/${encodeURIComponent(d.ma)}/xoa`, baoXong: `Đã xoá điểm đến ${d.ten}.`, opener: xoa, nguoi: staff,
      sauKhiXoa: async () => {
        await nap();
        ve();
      },
    }),
  );
  return h(
    "div",
    { class: "dong", "data-ma": d.ma, "data-ngung": d.dangBat ? undefined : "" },
    // Dòng thương hiệu (dữ liệu của điểm đến, sửa ở khung Sửa) hiện dưới tên: người quản thấy ngay chữ in trên ảnh gửi khách; cũng giữ tỉ lệ chữ đậm của khuôn Thiết lập dưới trần khi chỉ một dòng (cham-khung-goc.mjs).
    h("div", { class: "dong-chu" }, h("span", null, d.ten), d.dongThuongHieu ? h("span", { class: "o-phu" }, d.dongThuongHieu) : null, h("span", { class: "o-phu" }, `Thứ tự ${d.thuTu}`)),
    d.macDinh ? h("span", { class: "huy-hieu", "data-tong": "bien", "data-mac-dinh": "" }, icon("check", 14), "Mặc định") : null,
    d.dangBat ? null : h("span", { class: "huy-hieu", "data-tong": "xam" }, icon("ban", 14), "Đã tắt"),
    sua,
    batTat,
    xoa,
  );
}

// ---- Khối «Khung giờ đón» (ADR-0254 Đ1.5): chung và riêng từng điểm đến. Chỉ người giữ settings.ops (máy chủ kiểm lại ở POST /api/cai-dat/khung-gio-don). ----
// Một điểm đến (hienBoLocDiemDen sai) ⇒ chỉ phần chung, không ô chọn. Điểm đến đang theo chung ⇒ dòng «Dùng giá trị chung» + nút «Đặt riêng cho điểm đến này»;
// đang riêng ⇒ «Sửa» + «Quay về giá trị chung». Không khoá đọc-rồi-ghi (ADR-0254 «Điều đi kèm»): người lưu sau thắng.
const CHUNG = "chung";
let khungChon = CHUNG;
let khungDang: KhungGioDonResponse | null = null;
let khungLoi: string | null = null;
let khungKhoi: HTMLElement = h("div", { hidden: true });

async function napKhung(): Promise<void> {
  try {
    khungDang = await api<KhungGioDonResponse>(`/api/cai-dat/khung-gio-don?diemDen=${encodeURIComponent(khungChon)}`);
    khungLoi = null;
  } catch (err) {
    khungDang = null;
    khungLoi = loiCua(err);
  }
}

/** Lệnh ghi khung giờ đón: xong ⇒ nạp lại khung đang chọn, vẽ lại khối, báo. Lỗi ⇒ câu máy chủ (trong bảng nếu có bảng). */
async function ghiKhung(than: Record<string, unknown>, cau: string, bang?: { bang: BangTruot; loi: HTMLElement }): Promise<void> {
  if (dangGui) return;
  dangGui = true;
  bao(null, null);
  bang?.bang.setBusy(true);
  try {
    await api<KhungGioDonResponse>("/api/cai-dat/khung-gio-don", { method: "POST", body: than });
    bang?.bang.close(false);
    await napKhung();
    veKhung();
    bao(cau, null);
  } catch (err) {
    if (bang) showError(bang.loi, loiCua(err));
    else bao(null, loiCua(err));
  } finally {
    bang?.bang.setBusy(false);
    dangGui = false;
  }
}

const tenPhamVi = (): string => (khungChon === CHUNG ? "Chung cho mọi điểm đến" : (ds.find((d) => d.ma === khungChon)?.ten ?? ""));
const thanDiemDen = (): { diemDen?: string } => (khungChon === CHUNG ? {} : { diemDen: khungChon });

/** Bảng trượt đặt khung giờ đón của phạm vi đang chọn (chung, hoặc riêng của một điểm đến). */
function moKhung(opener: HTMLElement): void {
  const dang = khungDang;
  if (!dang) return;
  const khung = h("textarea", { id: "dd-khung-gio", class: "o", "data-loai": "nhieu-dong", rows: 6, autocomplete: "off" }, chuCuaKhung(dang.khung)) as HTMLTextAreaElement;
  const luuY = o("dd-luu-y", dang.luuY, MAX_CAU_LUU_Y);
  const loi = h("div", { class: "alert", role: "alert", hidden: true });
  const bieuMau = h("form", { id: "dd-khung-bieu-mau", class: "luoi", autocomplete: "off" },
    truong("Khung giờ đón", khung, { goiY: "Mỗi dòng một khung, ví dụ 07:30–08:00." }), truong("Câu lưu ý", luuY));
  const luu = h("button", { type: "submit", class: "nut", "data-co": "lon", "data-cap": "chinh", "data-action": "luu-khung" }, "Lưu");
  luu.setAttribute("form", "dd-khung-bieu-mau");
  const dongNut = h("button", { type: "button", class: "nut", "data-co": "lon", "data-action": "dong" }, "Đóng");
  bao(null, null);
  const bang = moBangTruot({ title: `Khung giờ đón — ${tenPhamVi()}`, body: [loi, bieuMau], foot: [dongNut, luu], footClass: "vc-foot-2", opener });
  if (!bang) return;
  dongNut.addEventListener("click", () => bang.close());
  bieuMau.addEventListener("submit", (e) => {
    e.preventDefault();
    // Kiểm trước bằng CÙNG luật thuần với máy chủ (câu báo giống hệt); máy chủ vẫn kiểm lại.
    const k = docKhungTuChu(khung.value);
    const c = kiemCauLuuY(luuY.value);
    if (!k.ok || !c.ok) return showError(loi, !k.ok ? k.loi : !c.ok ? c.loi : null);
    void ghiKhung({ ...thanDiemDen(), khung: k.khung, luuY: c.cau }, `Đã lưu khung giờ đón — ${tenPhamVi()}.`, { bang, loi });
  });
  khung.focus();
}

function veKhung(): void {
  const hai = hienBoLocDiemDen(ds);
  const chon = hai
    ? h("select", { id: "dd-khung-chon", class: "o" },
      h("option", { value: CHUNG, selected: khungChon === CHUNG }, "Chung cho mọi điểm đến"),
      ...ds.map((d) => h("option", { value: d.ma, selected: khungChon === d.ma }, d.ten)))
    : null;
  chon?.addEventListener("change", () => {
    khungChon = (chon as HTMLSelectElement).value;
    void napKhung().then(veKhung);
  });
  const dang = khungDang;
  const viec: HTMLElement[] = [];
  if (dang) {
    const nut = (chu: string, action: string, bam: (n: HTMLButtonElement) => void): void => {
      const n = h("button", { type: "button", class: "nut", "data-cap": "phu", "data-action": action }, chu);
      n.addEventListener("click", () => bam(n));
      viec.push(n);
    };
    if (khungChon !== CHUNG && !dang.rieng) nut("Đặt riêng cho điểm đến này", "dat-rieng", (n) => moKhung(n));
    else nut("Sửa", "sua-khung", (n) => moKhung(n));
    if (khungChon !== CHUNG && dang.rieng) {
      nut("Quay về giá trị chung", "ve-chung", () => void ghiKhung({ diemDen: khungChon, dungChung: true }, `Đã quay về giá trị chung — ${tenPhamVi()}.`));
    }
  }
  const moi = khoi(
    { tieuDe: "Khung giờ đón", idTieuDe: "dd-khung-tieu-de", viec, thuoc: { id: "dd-khung" } },
    chon ? truong("Điểm đến", chon) : null,
    khungLoi ? h("p", { class: "alert", role: "alert" }, khungLoi) : null,
    dang && khungChon !== CHUNG && !dang.rieng ? h("p", { class: "o-phu", "data-o": "dung-chung" }, "Dùng giá trị chung") : null,
    dang ? h("p", { "data-o": "khung" }, dang.khung.map(nhanKhung).join(" · ")) : null,
    dang ? h("p", { class: "o-phu", "data-o": "luu-y" }, dang.luuY) : null,
  );
  khungKhoi.replaceWith(moi);
  khungKhoi = moi;
}

function ve(): void {
  const them = h("button", { type: "button", class: "nut", "data-cap": "chinh", "data-action": "them" }, "Thêm điểm đến"); // «Thêm…» là nút chính theo bảng động từ (ADR-0234 Đ4)
  them.addEventListener("click", () => moBieuMau(null, them));
  replaceChildren(khoiEl, khoi(
    { tieuDe: "Điểm đến", idTieuDe: "dd-tieu-de", viec: [them], viecODau: true, kieu: "bang", moTa: "Điểm đến mới sinh ra ở trạng thái tắt; bật khi đã có nhóm và dịch vụ. Muốn xoá điểm đến: chuyển hết nhóm dịch vụ và địa điểm của nó sang điểm đến khác trước." },
    dsDong(null, ...ds.map(dongDiemDen)),
  ), khungKhoi);
  // Điểm đến đang chọn ở khối khung giờ vừa biến mất khỏi danh sách (điểm đến vừa bị xoá vào «Dữ liệu đã xoá» — ADR-0267 bản một) ⇒ về chung.
  if (khungChon !== CHUNG && !ds.some((d) => d.ma === khungChon)) khungChon = CHUNG;
  if (can(staff, "settings.ops")) veKhung();
}

async function main(): Promise<void> {
  if (!moTrang("diemDen", staff)) return showError(errorEl, "Chỉ Quản trị hệ thống được quản lý điểm đến.");
  try {
    await nap();
  } catch (err) {
    return showError(errorEl, loiCua(err));
  }
  if (can(staff, "settings.ops")) await napKhung();
  ve();
}
await main();
