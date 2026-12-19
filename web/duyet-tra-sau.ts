// Lệnh «Duyệt trả sau» trên trang đơn (ADR-0273 Đ1 mục 8, 12): nút mở bảng nhập lý do (chỉ hiện khi máy chủ gửi cờ `duyetTraSau`), và hai dòng «theo duyệt» của đơn đã duyệt
// (ai duyệt, lúc nào, «tự duyệt», lý do — máy chủ chỉ gửi cho người xem không giữ quyền Đối tác).
// Gọi: POST /api/tra-sau/don/:id/duyet { lyDo } — máy chủ hỏi lại quyền, trạng thái đơn, vé, công nợ và hai mức trần; không duyệt được thì trả câu nói rõ đang vướng điều gì.
// Không confirm / alert / innerHTML; dựng bằng h(). Tách khỏi web/order.ts để tệp trang đơn không phình.
import { ApiError, api, type Api } from "./api";
import { moBangTruot } from "./bang-truot";
import { h } from "./dom";
import { cap, thanhNut } from "./khung";
import { hienBaoNgan } from "./toast";
import { kiemLyDoDuyet } from "../src/shared/duyet-tra-sau";
import { CHU_HAN_CHO_VE, NHAN_CO_SO_TRA_SAU } from "../src/shared/tra-sau";
import { vnDateTimeText } from "../src/shared/vn-date";

type TheoDuyet = NonNullable<NonNullable<Api.OrderDetailResponse["traSau"]>["theoDuyet"]>;

const lyDoLoi = (err: unknown): string => (err instanceof ApiError ? err.message : "Không kết nối được máy chủ.");

/** Hai dòng của đơn Trả sau theo duyệt, chèn vào khối Thanh toán. Không có dữ liệu (đơn Trả sau thường, hoặc người xem là đối tác) ⇒ không dòng nào. */
export function dongTheoDuyet(td: TheoDuyet | undefined): HTMLElement[] {
  if (!td) return [];
  const ai = [td.nguoiDuyet, vnDateTimeText(td.luc), ...(td.tuDuyet ? ["tự duyệt"] : [])].filter((x) => x !== "").join(" · ");
  // KHÔNG dùng kiểu "so" (giá trị không xuống dòng): tên, giờ và lý do là chữ dài — ở khổ 390 kiểu "so" làm tràn ngang (kịch bản Chrome 17/12 bắt được).
  return [cap(NHAN_CO_SO_TRA_SAU.APPROVAL, ai, { thuoc: { "data-theo-duyet": td.tuDuyet ? "tu-duyet" : "nguoi-khac" } }), cap("Lý do duyệt", td.lyDo)];
}

/** Hàng nút «Duyệt trả sau» của khối Thanh toán. Chỉ gọi khi máy chủ gửi cờ `duyetTraSau`. `napLai`: tải lại trang đơn sau khi duyệt. */
export function nutDuyetTraSau(orderId: string, napLai: () => Promise<void>): HTMLElement {
  const nut = h("button", { type: "button", class: "nut", "data-cap": "phu", "data-action": "duyet-tra-sau" }, "Duyệt trả sau");
  nut.addEventListener("click", () => moBangDuyet(orderId, nut, napLai));
  return thanhNut(null, nut);
}

function moBangDuyet(orderId: string, opener: HTMLElement, napLai: () => Promise<void>): void {
  const loi = h("div", { class: "vc-field-error", role: "alert", hidden: true });
  const oLyDo = h("input", { id: "duyet-ts-ly-do", class: "vc-input", type: "text", autocomplete: "off", maxLength: 500, required: true });
  const luu = h("button", { type: "button", class: "nut", "data-cap": "chinh", "data-rong": "day", "data-action": "luu-duyet-tra-sau" }, "Duyệt trả sau");
  const bang = moBangTruot({
    title: "Duyệt trả sau cho đơn này",
    body: [
      h(
        "div",
        { class: "vc-gt" },
        h("div", { class: "vc-hint" }, "Đơn sẽ thành đơn trả sau: vé mở ngay, công nợ của đơn tính cho bên đặt và có hạn trả. Đơn đã duyệt không quay lại Thanh toán ngay được."),
        h("div", { class: "vc-field" }, h("label", { for: "duyet-ts-ly-do" }, "Lý do"), oLyDo),
        loi,
      ),
    ],
    foot: [luu],
    opener,
  });
  if (!bang) return;
  luu.addEventListener("click", async () => {
    loi.hidden = true;
    // CÙNG luật thuần với máy chủ: bắt buộc, tối đa 500 chữ, không số điện thoại, email, mã vé (lý do được chép vào nhật ký).
    const kiem = kiemLyDoDuyet(oLyDo.value);
    if (!kiem.ok) {
      loi.textContent = oLyDo.value.trim() === "" ? "Ghi lý do duyệt trả sau." : kiem.cau;
      loi.hidden = false;
      return;
    }
    const lyDo = kiem.lyDo;
    bang.setBusy(true);
    luu.disabled = true;
    let kq: Api.DuyetTraSauResponse;
    try {
      kq = await api<Api.DuyetTraSauResponse>(`/api/tra-sau/don/${encodeURIComponent(orderId)}/duyet`, { method: "POST", body: { lyDo } });
    } catch (err) {
      bang.setBusy(false);
      luu.disabled = false;
      loi.textContent = lyDoLoi(err);
      loi.hidden = false;
      return;
    }
    bang.setBusy(false);
    bang.close(false);
    hienBaoNgan(`Đã duyệt trả sau. ${kq.hanTra ? `Hạn trả ${vnDateTimeText(kq.hanTra)}` : CHU_HAN_CHO_VE}.`); // ADR-0278 Đ2 mục 7: duyệt lúc chờ vé ⇒ chữ chủ chọn
    await napLai();
  });
  oLyDo.addEventListener("input", () => { loi.hidden = true; }); // gõ lại thì thôi báo lỗi cũ (người chấm giao diện 17/12)
  oLyDo.focus();
}
