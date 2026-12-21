// Trang "Chụp bù mức" (sổ đại lý đợt 2, Task 12; Task 6 — ADR-0079 điều 7 b2, Ruling R-52, R-53, R-P13, R-P19). Gọi hai route của module orders:
//   GET  /api/orders/cho-chup-bu       → ChoChupBuResponse: đơn đã xác nhận, chưa giao, CHƯA có bản chụp nào (mã đơn, ngày xác nhận, bên đặt, lý do — không tên / SĐT khách, không tiền);
//   POST /api/orders/:id/chup-bu       → 200 ChupBuResponse; 409 nêu dịch vụ còn thiếu mức (không ghi gì) / đơn đã có bản chụp / đã giao.
// «Chụp bù cả danh sách» gọi TỪNG đơn lần lượt (R-53: không có route hàng loạt); đơn chụp được thì xong, đơn còn thiếu mức hiện đúng câu máy chủ ngay dưới đơn đó.
// Ẩn/hiện hỏi bảng quyền: ô `order.terms.override` VÀ không giữ quyền Đối tác (cùng cổng route). Máy chủ vẫn kiểm lại. Nhãn lý do ở src/shared/ben-kia-hien-thi.ts (có bài).
import { ApiError, api, type Api } from "./api";
import { can, holdsPartner } from "../src/shared/permissions";
import { cauKetQuaChupBu, donChupBuConLai, nhanLyDoChupBu } from "../src/shared/ben-kia-hien-thi";
import { ngayDayDu } from "../src/shared/vn-date";
import { byId, h, replaceChildren } from "./dom";
import { dsDong } from "./khung";
import { homeRedirect } from "../src/shared/start-page";
import { initShell } from "./shell";
import { trangThaiHeThong, trangThaiToanTrang } from "./trang-thai-he-thong";

const okEl = byId("ok");
const noiDungEl = byId("cb-noi-dung");
const caDsEl = byId("cb-ca-danh-sach");
const dsEl = byId("cb-danh-sach");

const staff = await initShell();
const reasonOf = (err: unknown): string => (err instanceof ApiError ? err.message : "Không kết nối được máy chủ.");

function hienOk(text: string | null): void {
  okEl.textContent = text ?? "";
  okEl.hidden = !text;
}

if (!can(staff, "order.terms.override") || holdsPartner(staff)) {
  trangThaiToanTrang("403", { cau: "Trang «Đơn chờ lấy hoa hồng» chỉ Kế toán, Quản trị và Quản trị hệ thống dùng được.", trangDau: homeRedirect(staff) ?? "/" });
} else {
  noiDungEl.hidden = false;
  replaceChildren(dsEl, trangThaiHeThong("dang-tai", { khuon: "danh-sach" }));

  /** Một đơn: chụp bù; trả câu lỗi (409 của máy chủ) hoặc null khi xong. Nút + dòng trạng thái của đơn do nơi gọi vẽ. */
  const chupMot = async (d: Api.ChoChupBuDto): Promise<string | null> => {
    try {
      await api<Api.ChupBuResponse>(`/api/orders/${encodeURIComponent(d.orderId)}/chup-bu`, { method: "POST", body: {} });
      return null;
    } catch (err) {
      return reasonOf(err);
    }
  };

  const dongDon = (d: Api.ChoChupBuDto): { li: HTMLElement; chay: () => Promise<boolean>; daChup: () => boolean } => {
    let daChup = false;
    const nut = h("button", { type: "button", class: "nut", "data-cap": "phu", "data-action": "chup-bu-don", "data-order-id": d.orderId }, "Lấy hoa hồng theo bảng mức");
    const trangThai = h("span", { class: "o-phu", role: "status", hidden: true });
    const li = h(
      "div",
      { class: "dong", "data-order-id": d.orderId },
      h(
        "span",
        { class: "dong-chu" },
        h("span", null, h("a", { href: `/order?id=${encodeURIComponent(d.orderId)}` }, d.maDon)),
        h("span", { class: "o-phu" }, `Xác nhận ${ngayDayDu(d.ngayXacNhan)} · ${d.benDat ? `bên đặt ${d.benDat}` : "khách lẻ"}`),
        h("span", { class: "o-phu" }, nhanLyDoChupBu(d.lyDo)),
        trangThai,
      ),
      nut,
    );
    const chay = async (): Promise<boolean> => {
      nut.disabled = true;
      const loi = await chupMot(d);
      trangThai.hidden = false;
      if (loi === null) {
        trangThai.className = "o-phu";
        trangThai.textContent = d.lyDo === "nhap_tay" ? "Đã lấy hoa hồng theo bảng mức. Mở đơn, bấm «Sửa hoa hồng, nhà cung cấp» ở dịch vụ nhập tay." : "Đã lấy hoa hồng theo bảng mức.";
        nut.remove();
        daChup = true;
        return true;
      }
      trangThai.className = "truong-loi";
      trangThai.textContent = loi;
      nut.disabled = false;
      return false;
    };
    nut.addEventListener("click", () => void chay());
    return { li, chay, daChup: () => daChup };
  };

  async function tai(): Promise<void> {
    let res: Api.ChoChupBuResponse;
    try {
      res = await api<Api.ChoChupBuResponse>("/api/orders/cho-chup-bu");
    } catch (err) {
      caDsEl.hidden = true;
      replaceChildren(dsEl, trangThaiHeThong("loi-may-chu", { loi: err instanceof ApiError ? err : null, thuLai: () => void tai() }));
      return;
    }
    if (res.don.length === 0) {
      caDsEl.hidden = true;
      replaceChildren(dsEl, trangThaiHeThong("rong", { cau: "Không còn đơn nào chờ lấy hoa hồng." }));
      return;
    }
    const dong = res.don.map(dongDon);
    const caDs = h("button", { type: "button", class: "nut", "data-cap": "chinh", "data-action": "chup-bu-ca-danh-sach" }, `Lấy hoa hồng cho cả danh sách (${res.don.length} đơn)`);
    caDs.addEventListener("click", async () => {
      caDs.disabled = true;
      hienOk(null);
      // Bấm lại chỉ gửi đơn CHƯA chụp xong (kể cả đơn đã chụp bằng nút riêng) — vòng sửa người kiểm Task 12, Minor 2.
      const tatCa = dong.map((x, i) => ({ orderId: res.don[i]!.orderId, x }));
      const luot = donChupBuConLai(tatCa, new Set(tatCa.filter((t) => t.x.daChup()).map((t) => t.orderId)));
      let xong = 0;
      for (const { x } of luot) if (await x.chay()) xong++;
      const con = luot.length - xong;
      hienOk(cauKetQuaChupBu(xong, con));
      caDs.disabled = con === 0;
    });
    caDsEl.hidden = false;
    replaceChildren(caDsEl, caDs);
    replaceChildren(dsEl, dsDong({ "data-khoi": "cho-chup-bu" }, ...dong.map((d) => d.li)));
  }
  await tai();
}
