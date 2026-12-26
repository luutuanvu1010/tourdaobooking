// «XOÁ HẲN» ĐƠN ở trang «Dữ liệu đã xoá» (ADR-0288 Đ2): ô chọn trên từng dòng đơn, «Chọn tất cả», «Xoá hẳn đơn đã chọn», và hộp xác nhận (xem trước tiền, lý do, xác nhận chứng từ, mã PIN).
// Hai pha: XEM TRƯỚC (chỉ đọc) rồi gửi lệnh theo từng lượt nhỏ. Đơn dính tiền với đơn chưa chọn thì đứng ngoài lượt, nêu mã đơn kia. Máy chủ kiểm lại mọi điều. Cửa một chiều. Không innerHTML.
import { CAU_XOA_HAN, TOI_DA_CHON_XOA_HAN, TOI_DA_XOA_HAN, cauDinhTien, chiaLuotXoaHan, gomNhomDinh } from "../src/shared/xoa-han";
import { LY_DO_MAX, kiemLyDoXoa } from "../src/shared/thung-rac";
import { ApiError, api, type Api } from "./api";
import { moBangTruot } from "./bang-truot";
import { h, replaceChildren } from "./dom";
import { vnd } from "./format";
import { icon } from "./icons";
import { luoi, truong } from "./khung";

export interface DonChonXoaHan { id: string; maDon: string; ten: string }

/** Thanh chọn ở đầu một khối (đơn; mọi loại khác từ ADR-0291 — `danhTu`, `mo` khác nhau): dựng MỘT lần, `ve` gọi lại sau mỗi lần tải danh sách hay lọc. `dong()` trả các dòng đơn đang hiện. */
export function thanhChonXoaHan<T extends DonChonXoaHan = DonChonXoaHan>(o: { danhTu: string; nhanNut: string; mo: (chon: T[], opener: HTMLElement) => void }): { thanh: HTMLElement; oChon: (d: T) => HTMLElement; ve: () => void; xoaLuaChon: () => void } {
  const chon = new Map<string, T>();
  const cacO = new Map<string, { o: HTMLInputElement; d: T }>();
  const tatCa = h("button", { type: "button", class: "nut", "data-cap": "phu", "data-action": "chon-tat-ca" }, "Chọn tất cả");
  const xoa = h("button", { type: "button", class: "nut", "data-cap": "nguy-hiem", "data-action": "xoa-han-da-chon" }, o.nhanNut);
  const dem = h("span", { class: "muted", role: "status" });
  const thanh = h("div", { class: "thanh-loc", hidden: true }, tatCa, xoa, dem);
  /** Đơn đang hiện (ô tìm ẩn dòng nào thì dòng đó không được chọn hàng loạt). */
  const dangHien = () => [...cacO.values()].filter((x) => x.o.isConnected && !x.o.closest<HTMLElement>(".dong")?.hidden);
  function ve(): void {
    for (const [id, x] of cacO) if (!x.o.isConnected) { cacO.delete(id); chon.delete(id); }
    const hien = dangHien();
    thanh.hidden = cacO.size === 0;
    const du = hien.length > 0 && hien.slice(0, TOI_DA_CHON_XOA_HAN).every((x) => chon.has(x.d.id));
    tatCa.textContent = du ? "Bỏ chọn tất cả" : "Chọn tất cả";
    tatCa.disabled = hien.length === 0;
    xoa.disabled = chon.size === 0;
    dem.textContent = chon.size === 0 ? "" : chon.size >= TOI_DA_CHON_XOA_HAN && hien.length > chon.size ? `Đã chọn ${chon.size} trên ${hien.length} ${o.danhTu}, mỗi lượt tối đa ${TOI_DA_CHON_XOA_HAN}` : `Đã chọn ${chon.size} ${o.danhTu}`;
    for (const x of cacO.values()) { x.o.checked = chon.has(x.d.id); x.o.disabled = !x.o.checked && chon.size >= TOI_DA_CHON_XOA_HAN; }
  }
  tatCa.addEventListener("click", () => {
    const boHet = tatCa.textContent === "Bỏ chọn tất cả";
    chon.clear();
    if (!boHet) for (const x of dangHien().slice(0, TOI_DA_CHON_XOA_HAN)) chon.set(x.d.id, x.d);
    ve();
  });
  xoa.addEventListener("click", () => o.mo([...chon.values()], xoa));
  return {
    thanh,
    oChon: (d) => {
      const tich = h("input", { type: "checkbox", "aria-label": `Chọn ${o.danhTu} ${d.maDon}` });
      tich.addEventListener("change", () => { if (tich.checked) chon.set(d.id, d); else chon.delete(d.id); ve(); });
      cacO.set(d.id, { o: tich, d });
      return tich;
    },
    ve,
    xoaLuaChon: () => { chon.clear(); ve(); },
  };
}

const loiCua = (e: unknown): string => (e instanceof ApiError ? e.message : "Không kết nối được máy chủ.");
/** Mỗi lần gửi mang một mã riêng: vé chống ghi trùng (ADR-0094) của lượt trước không bị dùng lại (khuôn web/xoa-nhieu.ts). */
const maLuot = (): string => `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`;

export async function hopXoaHan(dons: readonly DonChonXoaHan[], opener: HTMLElement, sauKhiXoa: () => void): Promise<void> {
  const thoi = h("button", { type: "button", class: "nut", "data-co": "lon" }, "Thôi");
  const chot = h("button", { type: "button", class: "nut", "data-co": "lon", "data-tong": "nguy-hiem", "data-action": "chot-xoa-han", disabled: true }, "Xoá hẳn");
  const trangThai = h("p", { role: "status" }, "Đang kiểm các đơn…");
  let coXoa = false;
  const bang = moBangTruot({
    title: dons.length === 1 ? `Xoá hẳn đơn ${dons[0]!.maDon}?` : `Xoá hẳn ${dons.length} đơn?`,
    body: [trangThai], foot: [thoi, chot], footClass: "sheet-foot-xac-nhan", opener, vaiTro: "alertdialog", khongNutDong: true,
    onClosed: () => { if (coXoa) sauKhiXoa(); },
  });
  if (!bang) return;
  thoi.addEventListener("click", () => bang.close());

  // ---- Xem trước ----
  const xem: Api.DonXemTruocXoaHanDto[] = [];
  try {
    for (let i = 0; i < dons.length; i += TOI_DA_XOA_HAN)
      xem.push(...(await api<Api.XemTruocXoaHanResponse>("/api/orders/xoa-han/xem-truoc", { method: "POST", body: { ids: dons.slice(i, i + TOI_DA_XOA_HAN).map((d) => d.id) } })).don);
  } catch (e) {
    replaceChildren(bang.body, h("p", { class: "alert", role: "alert" }, loiCua(e)));
    return;
  }
  const theoId = new Map(xem.map((d) => [d.id, d]));
  const boQua: { maDon: string; lyDo: string }[] = dons.filter((d) => !theoId.has(d.id)).map((d) => ({ maDon: d.maDon, lyDo: CAU_XOA_HAN.khong_o_da_xoa }));
  const nhom = gomNhomDinh(xem.map((d) => d.id), new Map(xem.map((d) => [d.id, d.dinhTien.map((x) => x.id)]))).filter((n) => {
    const ngoai = new Map(n.flatMap((id) => theoId.get(id)!.dinhTien).filter((x) => !n.includes(x.id)).map((x) => [x.id, x.maDon]));
    const lyDo = ngoai.size > 0 ? cauDinhTien([...ngoai.values()]) : n.length > TOI_DA_XOA_HAN ? `${n.length} đơn này có tiền chuyển qua lại với nhau, vượt mức ${TOI_DA_XOA_HAN} đơn một lần.` : null;
    if (lyDo) for (const id of n) boQua.push({ maDon: theoId.get(id)!.maDon, lyDo });
    return lyDo === null;
  });
  const seXoa = nhom.flat().map((id) => theoId.get(id)!);
  const phanBoQua = (ds: readonly { maDon: string; lyDo: string }[]) => (ds.length === 0 ? [] : [h("h3", null, "Không xoá hẳn được"), ...ds.map((b) => h("p", null, `${b.maDon}: ${b.lyDo}`))]);
  if (seXoa.length === 0) {
    replaceChildren(bang.body, ...phanBoQua(boQua));
    return;
  }

  // ---- Xác nhận ----
  const coTien = seXoa.filter((d) => d.coTien);
  const hoaDon = [...new Set(coTien.flatMap((d) => d.soHoaDon))];
  const thang = [...new Set(coTien.flatMap((d) => d.thangDaKhoa))].sort().map((t) => `${t.slice(5)}/${t.slice(0, 4)}`);
  const lyDo = h("input", { type: "text", class: "o", id: "xoa-han-ly-do", maxLength: LY_DO_MAX, autocomplete: "off", required: true });
  const pin = h("input", { type: "password", class: "o", id: "xoa-han-pin", inputmode: "numeric", maxLength: 6, autocomplete: "off", required: true });
  const chungTu = h("input", { type: "checkbox", id: "xoa-han-chung-tu" });
  const loi = h("p", { class: "alert hop-ly-do-loi", role: "alert", hidden: true });
  /** Vùng đọc cho trình đọc màn hình; nhận tiêu điểm lúc gửi vì mọi ô và nút bị khoá. */
  const tienDo = h("p", { class: "muted", role: "status", tabindex: -1 });
  const bao = (cau: string, o?: HTMLElement) => { loi.textContent = cau; loi.hidden = false; o?.focus(); };
  const ten = (id: string) => dons.find((d) => d.id === id)?.ten ?? "";
  replaceChildren(
    bang.body,
    h("div", { class: "sheet-canh-bao" }, icon("alertCircle", 24)),
    h("p", null, h("strong", null, "Không khôi phục được."), " Mọi dòng của đơn mất hẳn, chỉ còn nhật ký."),
    ...(coTien.length === 0 ? [] : [
      h("p", null, `${coTien.length} đơn có tiền: ${vnd(coTien.reduce((s, d) => s + d.daThu, 0))} đã thu sẽ biến mất khỏi sổ. Công nợ, doanh thu tính lại như chưa từng có đơn.`),
      ...(thang.length === 0 ? [] : [h("p", null, `Chạm tháng đã khoá sổ: ${thang.join(", ")}.`)]),
      ...(hoaDon.length === 0 ? [] : [h("p", null, `Số hoá đơn: ${hoaDon.join(", ")}.`)]),
    ]),
    luoi(null,
      h("div", { class: "khoi" }, h("div", { class: "ds-dong" }, ...seXoa.map((d) => h("div", { class: "dong" }, h("span", { class: "dong-chu" }, h("span", null, [d.maDon, ten(d.id)].filter(Boolean).join(" · ")), d.coTien ? h("span", { class: "o-phu" }, `Đã thu ${vnd(d.daThu)}`) : null))))),
      ...(boQua.length === 0 ? [] : [h("div", null, ...phanBoQua(boQua))]),
      truong("Lý do xoá hẳn (bắt buộc, không ghi số điện thoại)", lyDo),
      ...(coTien.length === 0 ? [] : [h("div", { class: "khoi" }, h("div", { class: "ds-dong" }, h("label", { class: "dong chon-dong" }, chungTu, h("span", { class: "dong-chu" }, `Chứng từ${hoaDon.length > 0 ? ", hoá đơn" : ""} của các đơn này đã được lưu ngoài Nền tảng, hoặc không thuộc loại pháp luật buộc lưu.`))))]),
      truong("Mã PIN của bạn (6 số)", pin),
    ),
    loi,
    tienDo,
  );
  chot.disabled = false;
  bang.body.scrollTop = 0; // hộp dài mở ở đầu: câu «Không khôi phục được» phải thấy ngay; tiêu điểm ở hộp (moBangTruot), không nhảy xuống ô lý do
  for (const o of [lyDo, pin, chungTu]) o.addEventListener("input", () => { loi.hidden = true; });

  let dangGui = false;
  chot.addEventListener("click", async () => {
    if (dangGui) return;
    const sai = kiemLyDoXoa(lyDo.value);
    if (sai) return bao(sai, lyDo);
    if (coTien.length > 0 && !chungTu.checked) return bao(CAU_XOA_HAN.chung_tu, chungTu);
    if (!/^\d{6}$/.test(pin.value)) return bao(CAU_XOA_HAN.pin, pin);
    dangGui = true;
    const khoa = (b: boolean) => { bang.setBusy(b); for (const x of [chot, thoi, lyDo, pin, chungTu]) x.disabled = b; };
    khoa(true);
    tienDo.focus();
    const luot = chiaLuotXoaHan(nhom);
    const daXoa: string[] = [];
    const khongXoa = [...boQua];
    let dung: string | null = null;
    let conLai: string[] = [];
    for (const [i, ids] of luot.entries()) {
      chot.textContent = `Đang xoá ${daXoa.length} / ${seXoa.length}…`;
      tienDo.textContent = `Đang xoá ${daXoa.length} / ${seXoa.length}…`;
      try {
        const kq = await api<Api.KetQuaXoaHanResponse>("/api/orders/xoa-han", { method: "POST", body: { ids, lyDo: lyDo.value.trim(), pin: pin.value, xacNhanChungTu: chungTu.checked, luot: maLuot() }, giuTrangKhiHetPhien: true });
        daXoa.push(...kq.daXoa.map((d) => d.maDon));
        khongXoa.push(...kq.boQua);
      } catch (e) {
        // Lượt đầu bị từ chối rõ ràng (sai PIN, thiếu xác nhận…): chưa đơn nào mất ⇒ giữ hộp để sửa. Lượt sau, hoặc không rõ máy chủ đã ghi chưa: dừng và nói rõ, không đoán.
        const ro = e instanceof ApiError && typeof e.status === "number" && e.status < 500;
        if (i === 0 && ro) {
          khoa(false);
          chot.textContent = "Xoá hẳn";
          tienDo.textContent = "";
          dangGui = false;
          pin.value = "";
          return bao(loiCua(e), pin);
        }
        dung = loiCua(e);
        conLai = luot.slice(i).flat().map((id) => theoId.get(id)!.maDon);
        break;
      }
    }
    khoa(false);
    coXoa = true;
    chot.hidden = true;
    thoi.textContent = "Đóng";
    const tieuDe = document.querySelector(".sheet-title"); // tiêu đề đang là câu hỏi; đã xong thì nói kết quả
    if (tieuDe) tieuDe.textContent = "Kết quả xoá hẳn";
    const nhomDong = (tieuDe: string, ds: readonly string[]) => (ds.length === 0 ? [] : [h("h3", null, tieuDe), ...ds.map((c) => h("p", null, c))]);
    replaceChildren(
      bang.body,
      h("p", { role: "status", class: "xn-tom-tat" }, h("strong", null, `Đã xoá hẳn ${daXoa.length} đơn.`), ...(daXoa.length === 0 ? [] : [` ${daXoa.join(", ")}`])),
      ...(dung ? [h("p", { class: "alert", role: "alert" }, dung)] : []),
      ...nhomDong("Chưa rõ hoặc chưa xoá (tải lại để xem)", conLai),
      ...phanBoQua(khongXoa),
    );
    thoi.focus();
  });
}
