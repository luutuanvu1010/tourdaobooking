// «XOÁ HẲN» MỌI LOẠI KHÁC ĐƠN ở trang «Dữ liệu đã xoá» (ADR-0291; đơn: xoa-han-don.ts, ADR-0288): hộp xác nhận hai pha — XEM TRƯỚC (chỉ đọc: còn vướng gì, có tiền không) rồi gửi lệnh theo lượt nhỏ,
// mỗi lượt một loại. Mục còn được dùng đứng ngoài lượt, nêu lý do. Máy chủ kiểm lại mọi điều. Cửa một chiều. Không innerHTML.
import { CAU_MAT_CA_HO_SO, CAU_NHAT_KY_MAT_TEN, CAU_XOA_HAN_LOAI, type LoaiXoaHan } from "../src/shared/xoa-han-loai";
import { TOI_DA_XOA_HAN } from "../src/shared/xoa-han";
import { LY_DO_MAX, kiemLyDoXoa } from "../src/shared/thung-rac";
import { ApiError, api, type Api } from "./api";
import { moBangTruot } from "./bang-truot";
import { h, replaceChildren } from "./dom";
import { icon } from "./icons";
import { luoi, truong } from "./khung";

export interface MucXoaHan { loai: LoaiXoaHan; ma: string; ten: string }
type BoQua = { ten: string; lyDo: string };
const loiCua = (e: unknown): string => (e instanceof ApiError ? e.message : "Không kết nối được máy chủ.");
const maLuot = (): string => `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`;
/** Chia lượt trong trần, không trộn loại (khối «Giấy tờ của hồ sơ» có hai loại). */
function chiaLuot(ds: readonly MucXoaHan[]): MucXoaHan[][] {
  const theo = new Map<LoaiXoaHan, MucXoaHan[]>();
  for (const m of ds) theo.set(m.loai, [...(theo.get(m.loai) ?? []), m]);
  return [...theo.values()].flatMap((x) => Array.from({ length: Math.ceil(x.length / TOI_DA_XOA_HAN) }, (_, i) => x.slice(i * TOI_DA_XOA_HAN, (i + 1) * TOI_DA_XOA_HAN)));
}
const phanBoQua = (ds: readonly BoQua[]): HTMLElement[] => (ds.length === 0 ? [] : [h("h3", null, "Không xoá hẳn được"), ...ds.map((b) => h("p", null, `${b.ten}: ${b.lyDo}`))]);

export async function hopXoaHanLoai(muc: readonly MucXoaHan[], opener: HTMLElement, sauKhiXoa: () => void): Promise<void> {
  const thoi = h("button", { type: "button", class: "nut", "data-co": "lon" }, "Thôi");
  const chot = h("button", { type: "button", class: "nut", "data-co": "lon", "data-tong": "nguy-hiem", "data-action": "chot-xoa-han", disabled: true }, "Xoá hẳn");
  let coXoa = false;
  const bang = moBangTruot({
    title: muc.length === 1 ? `Xoá hẳn «${muc[0]!.ten}»?` : `Xoá hẳn ${muc.length} mục?`,
    body: [h("p", { role: "status" }, "Đang kiểm…")], foot: [thoi, chot], footClass: "sheet-foot-xac-nhan", opener, vaiTro: "alertdialog", khongNutDong: true,
    onClosed: () => { if (coXoa) sauKhiXoa(); },
  });
  if (!bang) return;
  thoi.addEventListener("click", () => bang.close());

  const xem = new Map<string, Api.XemTruocXoaHanLoaiResponse["muc"][number]>();
  try {
    for (const l of chiaLuot(muc))
      for (const m of (await api<Api.XemTruocXoaHanLoaiResponse>("/api/xoa-han/xem-truoc", { method: "POST", body: { loai: l[0]!.loai, ma: l.map((x) => x.ma) } })).muc) xem.set(`${l[0]!.loai}|${m.ma}`, m);
  } catch (e) {
    replaceChildren(bang.body, h("p", { class: "alert", role: "alert" }, loiCua(e)));
    return;
  }
  const cua = (m: MucXoaHan) => xem.get(`${m.loai}|${m.ma}`);
  // Giấy tờ đã có dòng gia hạn: xoá được khi dòng gia hạn cũng đang được chọn (máy chủ xoá dòng mới trước) ⇒ còn từ hai mục cùng loại thì để máy chủ quyết, đừng loại sớm.
  const choMayChu = (m: MucXoaHan) => /gia hạn sau nó/.test(cua(m)?.vuong ?? "") && muc.filter((x) => x.loai === m.loai).length > 1;
  const boQua: BoQua[] = muc.flatMap((m) => { const x = cua(m); return !x ? [{ ten: m.ten, lyDo: CAU_XOA_HAN_LOAI.khong_o_da_xoa }] : x.vuong && !choMayChu(m) ? [{ ten: m.ten, lyDo: x.vuong }] : []; });
  const seXoa = muc.filter((m) => { const x = cua(m); return x && (!x.vuong || choMayChu(m)); });
  if (seXoa.length === 0) { replaceChildren(bang.body, ...phanBoQua(boQua)); return; }

  const coTien = seXoa.some((m) => cua(m)!.coTien);
  const lyDo = h("input", { type: "text", class: "o", id: "xoa-han-ly-do", maxLength: LY_DO_MAX, autocomplete: "off", required: true });
  const pin = h("input", { type: "password", class: "o", id: "xoa-han-pin", inputmode: "numeric", maxLength: 6, autocomplete: "off", required: true });
  const chungTu = h("input", { type: "checkbox", id: "xoa-han-chung-tu" });
  const loi = h("p", { class: "alert hop-ly-do-loi", role: "alert", hidden: true });
  /** Vùng đọc cho trình đọc màn hình; nhận tiêu điểm lúc gửi vì mọi ô và nút bị khoá. */
  const tienDo = h("p", { class: "muted", role: "status", tabindex: -1 });
  const bao = (cau: string, o?: HTMLElement) => { loi.textContent = cau; loi.hidden = false; o?.focus(); };
  replaceChildren(
    bang.body,
    h("div", { class: "sheet-canh-bao" }, icon("alertCircle", 24)),
    h("p", null, h("strong", null, "Không khôi phục được."), " Nội dung và mọi dữ liệu thuộc riêng mục này mất hẳn, chỉ còn nhật ký."),
    ...(seXoa.some((m) => cua(m)!.matTenNhatKy) ? [h("p", null, CAU_MAT_CA_HO_SO), h("p", null, CAU_NHAT_KY_MAT_TEN)] : []),
    ...(coTien ? [h("p", null, "Có mục mang tiền: phần tiền đó cũng mất khỏi sổ.")] : []),
    luoi(null,
      h("div", { class: "khoi" }, h("div", { class: "ds-dong" }, ...seXoa.map((m) => h("div", { class: "dong" }, h("span", { class: "dong-chu" }, h("span", null, m.ten)))))),
      ...(boQua.length === 0 ? [] : [h("div", null, ...phanBoQua(boQua))]),
      truong("Lý do xoá hẳn (bắt buộc, không ghi số điện thoại)", lyDo),
      ...(coTien ? [h("div", { class: "khoi" }, h("div", { class: "ds-dong" }, h("label", { class: "dong chon-dong" }, chungTu, h("span", { class: "dong-chu" }, "Chứng từ của các mục này đã được lưu ngoài Nền tảng, hoặc không còn phải lưu theo pháp luật."))))] : []),
      truong("Mã PIN của bạn (6 số)", pin),
    ),
    loi,
    tienDo,
  );
  const tieuDeHop = document.querySelector(".sheet-title"); // có mục đứng ngoài lượt thì câu hỏi nêu đúng số sẽ xoá
  if (tieuDeHop && seXoa.length < muc.length) tieuDeHop.textContent = seXoa.length === 1 ? `Xoá hẳn «${seXoa[0]!.ten}»?` : `Xoá hẳn ${seXoa.length} mục?`;
  chot.disabled = false;
  bang.body.scrollTop = 0; // hộp dài mở ở đầu: câu «Không khôi phục được» phải thấy ngay; tiêu điểm ở hộp (moBangTruot), không nhảy xuống ô lý do
  for (const o of [lyDo, pin, chungTu]) o.addEventListener("input", () => { loi.hidden = true; });

  let dangGui = false;
  chot.addEventListener("click", async () => {
    if (dangGui) return;
    const sai = kiemLyDoXoa(lyDo.value);
    if (sai) return bao(sai, lyDo);
    if (coTien && !chungTu.checked) return bao(CAU_XOA_HAN_LOAI.chung_tu, chungTu);
    if (!/^\d{6}$/.test(pin.value)) return bao(CAU_XOA_HAN_LOAI.pin, pin);
    dangGui = true;
    const khoa = (b: boolean) => { bang.setBusy(b); for (const x of [chot, thoi, lyDo, pin, chungTu]) x.disabled = b; };
    khoa(true);
    tienDo.focus();
    const luot = chiaLuot(seXoa);
    const daXoa: string[] = [];
    const khongXoa = [...boQua];
    let dung: string | null = null;
    let conLai: string[] = [];
    for (const [i, l] of luot.entries()) {
      chot.textContent = `Đang xoá ${daXoa.length} / ${seXoa.length}…`;
      tienDo.textContent = `Đang xoá ${daXoa.length} / ${seXoa.length}…`;
      const ten = (ma: string) => l.find((m) => m.ma === ma)?.ten ?? ma;
      try {
        const kq = await api<Api.KetQuaXoaHanLoaiResponse>("/api/xoa-han", { method: "POST", body: { loai: l[0]!.loai, ma: l.map((m) => m.ma), lyDo: lyDo.value.trim(), pin: pin.value, xacNhanChungTu: chungTu.checked, luot: maLuot() }, giuTrangKhiHetPhien: true });
        daXoa.push(...kq.daXoa.map(ten));
        khongXoa.push(...kq.boQua.map((b) => ({ ten: ten(b.ma), lyDo: b.lyDo })));
      } catch (e) {
        // Lượt đầu bị từ chối rõ ràng: chưa mục nào mất ⇒ giữ hộp để sửa. Lượt sau, hoặc không rõ máy chủ đã ghi chưa: dừng và nói rõ, không đoán.
        if (i === 0 && e instanceof ApiError && typeof e.status === "number" && e.status < 500) {
          khoa(false);
          chot.textContent = "Xoá hẳn";
          tienDo.textContent = "";
          dangGui = false;
          pin.value = "";
          return bao(loiCua(e), pin);
        }
        dung = loiCua(e);
        conLai = luot.slice(i).flat().map((m) => m.ten);
        break;
      }
    }
    khoa(false);
    coXoa = true;
    chot.hidden = true;
    thoi.textContent = "Đóng";
    const tieuDe = document.querySelector(".sheet-title");
    if (tieuDe) tieuDe.textContent = "Kết quả xoá hẳn";
    replaceChildren(
      bang.body,
      h("p", { role: "status", class: "xn-tom-tat" }, h("strong", null, `Đã xoá hẳn ${daXoa.length} mục.`), ...(daXoa.length === 0 ? [] : [` ${daXoa.join(", ")}`])),
      ...(dung ? [h("p", { class: "alert", role: "alert" }, dung)] : []),
      ...(conLai.length === 0 ? [] : [h("h3", null, "Chưa rõ hoặc chưa xoá (tải lại để xem)"), ...conLai.map((c) => h("p", null, c))]),
      ...phanBoQua(khongXoa),
    );
    thoi.focus();
  });
}
