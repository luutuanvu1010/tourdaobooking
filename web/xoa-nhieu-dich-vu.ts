// «Xoá N dịch vụ» ở thanh chọn nhiều của màn «Dịch vụ & giá» (đặc tả 2026-12-07-xoa-nhieu-dich-vu, chủ duyệt 07/12 «Duyệt cả hai»). Khuôn xoá nhiều đơn (web/xoa-nhieu.ts):
// hỏi lại bằng hộp «Xoá» chung (hopCoLyDo, câu CAU_HOI_XOA, lý do không bắt buộc), rồi gọi LẦN LƯỢT lệnh xoá lẻ `POST /api/catalog/:code/xoa` với cờ `nhieuDichVu`
// (máy chủ đòi ô `data.trash.bulk`). Không có lệnh huỷ: dịch vụ còn vướng thì bỏ qua kèm câu máy chủ. Giao diện chỉ ẩn / hiện nút; máy chủ quyết từng dịch vụ. Không innerHTML.
import { CAU_HOI_XOA } from "../src/shared/thung-rac";
import { cauTongKet, chayXoaNhieu, thanLenhXoaNhieuDichVu, type KetQuaXoaNhieu } from "../src/shared/xoa-nhieu";
import { api } from "./api";
import { moBangTruot } from "./bang-truot";
import { h, replaceChildren } from "./dom";
import { hopCoLyDo } from "./hop-ly-do";

export interface DichVuChon { code: string; ten: string }

export function hopXoaNhieuDichVu(ds: readonly DichVuChon[], opener: HTMLElement, sauKhiXoa: () => void): void {
  hopCoLyDo({
    tieuDe: `Xoá ${ds.length} dịch vụ?`,
    hauQua: [CAU_HOI_XOA],
    nhanLyDo: "Lý do xoá (không bắt buộc, không ghi số điện thoại)",
    batBuocLyDo: false,
    nhanNguyHiem: "Xoá",
    opener,
    gui: async (lyDo) => {
      // Hộp hỏi đóng SAU khi `gui` trả null (hopCoLyDo); moBangTruot từ chối mở khi còn bảng khác ⇒ hẹn bảng tiến độ ở lượt sau của vòng sự kiện, không phải microtask.
      setTimeout(() => void chay(ds, lyDo, opener, sauKhiXoa), 0);
      return null;
    },
  });
}

async function chay(ds: readonly DichVuChon[], lyDo: string, opener: HTMLElement, sauKhiXoa: () => void): Promise<void> {
  const tienDo = h("p", { role: "status" });
  const dong = h("button", { type: "button", class: "nut", "data-cap": "phu", disabled: true }, "Đóng");
  const bang = moBangTruot({ title: "Xoá nhiều dịch vụ", body: [tienDo], foot: [dong], opener, onClosed: sauKhiXoa });
  if (!bang) return;
  bang.setBusy(true);
  // Mã lượt riêng: vé chống ghi trùng (ADR-0094) của lượt trước không bị dùng lại (khuôn `thanLenhXoaNhieu`).
  const luot = `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`;
  const kq = await chayXoaNhieu(
    ds.map((d) => ({ id: d.code, maDon: d.code })),
    (code) => api(`/api/catalog/${encodeURIComponent(code)}/xoa`, { method: "POST", body: thanLenhXoaNhieuDichVu(lyDo, luot), giuTrangKhiHetPhien: true }),
    (thu, tong) => { tienDo.textContent = `Đang xoá dịch vụ ${thu} / ${tong}…`; },
  );
  replaceChildren(bang.body, ...veKetQua(kq, ds));
  bang.setBusy(false);
  dong.disabled = false;
  dong.addEventListener("click", () => bang.close());
}

function veKetQua(kq: KetQuaXoaNhieu, ds: readonly DichVuChon[]): HTMLElement[] {
  // Gọi dịch vụ bằng tên kèm mã — cùng cách dòng danh sách hiện.
  const ten = (code: string): string => `${ds.find((d) => d.code === code)?.ten ?? code} (${code})`;
  const nhom = (tieuDe: string, dong: string[]) => (dong.length === 0 ? [] : [h("h3", null, tieuDe), ...dong.map((c) => h("p", { class: "hop-ly-do-loi" }, c))]);
  return [
    h("p", { role: "status", class: "xn-tom-tat" }, h("strong", null, cauTongKet(kq, "dịch vụ"))),
    ...(kq.viSaoDung ? [h("p", { class: "alert", role: "alert" }, kq.viSaoDung)] : []),
    ...nhom("Bỏ qua", kq.boQua.map((b) => `${ten(b.maDon)}: ${b.lyDo}`)),
    ...nhom("Chưa rõ đã xoá chưa (tải lại để xem)", kq.chuaRo ? [ten(kq.chuaRo)] : []),
    ...nhom("Chưa thử", kq.chuaThu.map(ten)),
    ...nhom("Đã xoá", kq.daXoa.map(ten)),
  ];
}
