// «Chọn nhiều đơn» ở trang Đơn hàng (đặc tả 2026-12-05-xoa-nhieu-don). Bảng chọn trên các đơn ĐANG HIỆN trong danh sách, hỏi xác nhận, rồi gọi lần lượt lệnh xoá lẻ
// với cờ `nhieuDon` (máy chủ đòi ô `data.trash.bulk`). Đợt 2 (2026-12-06-xoa-nhieu-don-dot-2): «Chọn tất cả»; đơn còn vé / còn khách thì gọi lệnh Huỷ đơn (cùng cờ) trước rồi xoá lại.
// Giao diện chỉ ẩn / hiện nút; máy chủ quyết từng đơn.
import { CAU_HUY_TRUOC_KHI_XOA, LY_DO_BO_LUOT_KHI_XOA, TOI_DA_XOA_NHIEU, cauTongKet, chayXoaNhieu, chonTatCa, thanLenhHuyNhieu, thanLenhXoaNhieu, type DonXoa, type KetQuaXoaNhieu } from "../src/shared/xoa-nhieu";
import { CAU_HOI_XOA } from "../src/shared/thung-rac";
import { ApiError, api } from "./api";
import { hoiXacNhan, moBangTruot } from "./bang-truot";
import { h, replaceChildren } from "./dom";

/** `moTa` (tên khách · trạng thái) cho bảng chọn; `ten` (tên khách) cho bảng kết quả — trạng thái lúc chọn không còn đúng sau khi xoá (S1, người chấm giao diện 06/12). */
export interface DonChon extends DonXoa { moTa: string; ten: string }

export function moChonNhieuDon(dons: readonly DonChon[], opener: HTMLElement, sauKhiXoa: () => void): void {
  const chon = new Set<string>();
  const dem = h("p", { class: "muted", role: "status" });
  const xoa = h("button", { type: "button", class: "nut", "data-tong": "nguy-hiem", "data-action": "xoa-da-chon", disabled: true }, "Xoá đơn đã chọn");
  const lyDo = h("input", { type: "text", class: "o", maxLength: 300, autocomplete: "off" });
  const tatCa = h("button", { type: "button", class: "nut", "data-cap": "phu", "data-action": "chon-tat-ca", disabled: dons.length === 0 }, "Chọn tất cả");
  const o = dons.map((d) => {
    const tich = h("input", { type: "checkbox", value: d.id });
    tich.addEventListener("change", () => {
      if (tich.checked) chon.add(d.id);
      else chon.delete(d.id);
      ve();
    });
    return { tich, dong: h("label", { class: "dong chon-dong" }, tich, h("span", { class: "dong-chu" }, `${d.maDon} · ${d.moTa}`)) };
  });
  tatCa.addEventListener("click", () => {
    const moi = chonTatCa(dons.map((d) => d.id), chon);
    chon.clear();
    for (const id of moi) chon.add(id);
    for (const x of o) x.tich.checked = chon.has(x.tich.value);
    ve();
  });
  function ve(): void {
    dem.textContent = `Đã chọn ${chon.size} / ${TOI_DA_XOA_NHIEU} đơn.`;
    tatCa.textContent = chon.size > 0 && chon.size >= Math.min(dons.length, TOI_DA_XOA_NHIEU) ? "Bỏ chọn tất cả" : "Chọn tất cả";
    xoa.disabled = chon.size === 0;
    for (const x of o) x.tich.disabled = !x.tich.checked && chon.size >= TOI_DA_XOA_NHIEU;
  }
  ve();
  const bang = moBangTruot({
    title: "Chọn nhiều đơn",
    body: [
      h("p", { class: "muted" }, dons.length === 0 ? "Danh sách đang hiện không có đơn nào." : "Chỉ gồm đơn đang hiện; muốn thêm thì đóng, bấm «Tải thêm» hoặc lọc."),
      h("label", null, "Lý do xoá (không bắt buộc, không ghi số điện thoại)", lyDo),
      h("p", null, tatCa), // khoảng cách trên / dưới của đoạn văn (S8, chấm giao diện 07/12) — không thêm luật bố cục riêng (trần ADR-0222 Đ7a)
      h("div", { class: "khoi" }, h("div", { class: "ds-dong" }, ...o.map((x) => x.dong))), // `.khoi` + `.ds-dong` của khung lo cỡ ô tích và vạch ngăn dòng
    ],
    foot: [dem, xoa],
    opener,
  });
  if (!bang) return;
  xoa.addEventListener("click", () => {
    const ds = dons.filter((d) => chon.has(d.id));
    const chu = lyDo.value.trim();
    bang.close(false);
    void (async () => {
      const dongY = await hoiXacNhan({ tieuDe: `Xoá ${ds.length} đơn?`, hauQua: `${CAU_HOI_XOA} ${CAU_HUY_TRUOC_KHI_XOA}`, nhanNguyHiem: "Xoá", nhanGiu: "Thôi", opener });
      if (dongY) await chay(ds, chu, opener, sauKhiXoa);
    })();
  });
}

async function chay(ds: readonly DonChon[], lyDo: string, opener: HTMLElement, sauKhiXoa: () => void): Promise<void> {
  const tienDo = h("p", { role: "status" });
  const dong = h("button", { type: "button", class: "nut", "data-cap": "phu", disabled: true }, "Đóng");
  const bang = moBangTruot({ title: "Xoá nhiều đơn", body: [tienDo], foot: [dong], opener, onClosed: sauKhiXoa });
  if (!bang) return;
  bang.setBusy(true);
  // M2: mã lượt riêng ⇒ vé chống ghi trùng của lượt trước không bị dùng lại (xem `thanLenhXoaNhieu`); không cần ngẫu nhiên an toàn, chỉ cần khác lượt trước.
  const luot = `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`;
  const kq = await chayXoaNhieu(
    ds,
    // M3: hết phiên giữa lượt ⇒ lỗi 401 về đây (dừng, giữ bảng kết quả); bấm «Đóng» tải lại danh sách thì mới về đăng nhập.
    (id) => api(`/api/orders/${encodeURIComponent(id)}/xoa`, { method: "POST", body: thanLenhXoaNhieu(lyDo, luot), giuTrangKhiHetPhien: true }),
    (thu, tong) => { tienDo.textContent = `Đang xoá đơn ${thu} / ${tong}…`; },
    (id) => api(`/api/orders/${encodeURIComponent(id)}/status`, { method: "POST", body: thanLenhHuyNhieu(lyDo, luot), giuTrangKhiHetPhien: true }),
    boLuot,
  );
  replaceChildren(bang.body, ...veKetQua(kq, ds));
  bang.setBusy(false);
  dong.disabled = false;
  dong.addEventListener("click", () => bang.close());
}

/** Đặc tả 2026-12-08 (chủ «Cho tự bỏ lượt quét»): bỏ mọi lượt «đã dùng» chưa bỏ của đơn — mã lượt lấy từ danh sách từng vé, bỏ bằng lệnh có sẵn (máy chủ kiểm lại quyền,
 *  ghi nhật ký từng lượt). Lượt đã bỏ từ lượt trước (kết quả «chưa rõ») trả 409 `da_bo` ⇒ coi như đã bỏ. */
async function boLuot(id: string): Promise<number> {
  const r = await api<{ ve: { luot?: { id: string } }[]; luotLe: { id: string }[] }>(`/api/ve/don/${encodeURIComponent(id)}/tung-ve`, { giuTrangKhiHetPhien: true });
  const ids = [...r.ve.flatMap((v) => (v.luot ? [v.luot.id] : [])), ...r.luotLe.map((l) => l.id)];
  for (const l of ids) {
    try {
      await api(`/api/ve/quet/${encodeURIComponent(l)}/bo`, { method: "POST", body: { lyDo: LY_DO_BO_LUOT_KHI_XOA }, giuTrangKhiHetPhien: true });
    } catch (e) {
      if (!(e instanceof ApiError && e.code === "da_bo")) throw e;
    }
  }
  return ids.length;
}

function veKetQua(kq: KetQuaXoaNhieu, dons: readonly DonChon[]): HTMLElement[] {
  // Mỗi dòng gọi đơn bằng mã VÀ tên khách (danh sách phía sau không hiện mã); đơn chưa xoá được thì mở được ngay từ dòng đó.
  const don = (ma: string, mo: boolean): Node | string => {
    const d = dons.find((x) => x.maDon === ma)!;
    const chu = `${ma} · ${d.ten}`;
    return mo ? h("a", { href: `/order?id=${encodeURIComponent(d.id)}` }, chu) : chu;
  };
  const ds = (tieuDe: string, dong: (Node | string)[][]) => (dong.length === 0 ? [] : [h("h3", null, tieuDe), ...dong.map((c) => h("p", null, ...c))]);
  return [
    h("p", { role: "status", class: "xn-tom-tat" }, h("strong", null, cauTongKet(kq))),
    ...(kq.viSaoDung ? [h("p", { class: "alert", role: "alert" }, kq.viSaoDung)] : []),
    ...ds("Đã huỷ, chưa xoá", kq.daHuyChuaXoa.map((b) => [don(b.maDon, true), `: ${b.lyDo}`])),
    ...ds("Đã bỏ lượt quét", kq.boLuot.map((b) => [don(b.maDon, !kq.daXoa.includes(b.maDon)), `: ${b.soLuot} lượt${kq.daXoa.includes(b.maDon) ? "" : " (chưa xoá)"}`])),
    ...ds("Bỏ qua", kq.boQua.map((b) => [don(b.maDon, true), `: ${b.lyDo}`])),
    ...ds("Chưa rõ đã xoá chưa (tải lại để xem)", kq.chuaRo ? [[don(kq.chuaRo, true)]] : []),
    ...ds("Chưa thử", kq.chuaThu.map((m) => [don(m, true)])),
    ...ds("Đã xoá", kq.daXoa.map((m) => [don(m, false), ...(kq.huyTruoc.includes(m) ? [" (máy huỷ trước)"] : [])])),
  ];
}
