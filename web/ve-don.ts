// Khối "Vé điện tử" ở trang chi tiết đơn (ADR-0153; kế hoạch Task 9b). Gọi:
//   GET  /api/ve/don/:orderId            → số lượng vé theo dịch vụ + nhóm khách (cần / đang giữ / thiếu), cờ thu đủ, đường dẫn khách (KHÔNG token), mã phân bổ để xem ảnh
//   GET  /api/ve/anh/:allocationId       → ảnh vé (chỉ khi đơn thu đủ và người xem có ô `ve.cap.send`)
//   POST /api/ve/giao                    → ghi lần giao Zalo (bấm đúp cùng requestId không nhân đôi)
//   POST /api/ve/duong-dan, …/:id/thu-hoi → đường dẫn riêng cho khách (token chỉ hiện MỘT lần ngay sau khi tạo)
// 404 / 403 ⇒ ẩn khối lặng lẽ (người xem không có phần ở đơn này). Không có vé nào cần giữ ⇒ ẩn. Chưa thu đủ: chỉ hiện số lượng, KHÔNG có nút ảnh / Zalo / đường dẫn.
// Chia sẻ nhiều ảnh sang Zalo: iOS chỉ cho mở bảng chia sẻ ngay trong lần bấm, nên tải ảnh về TRƯỚC (nút «Chuẩn bị vé»), rồi nút «Gửi Zalo» gọi `navigator.share` đồng bộ;
// máy không chia sẻ được tệp thì có «Tải ảnh về» và «Sao chép đường dẫn». Không innerHTML.
import { ApiError, api } from "./api";
import { h, replaceChildren } from "./dom";
import { cauKhoaVe } from "../src/shared/ve-cau-khoa";
import { veTungVe } from "./ve-tung-ve";

interface NhomVe { nhom: string; nhan: string; can: number; giu: number; thieu: number }
interface VeDonRes {
  dichVu: { serviceId: string; catalogCode: string; nhom: NhomVe[]; /** ADR-0175 §2.7: số khách đã quét «Đã dùng» (chỉ khi dịch vụ có vé Tour Đảo hoặc đã có lượt quét). */ daDung?: number; /** Số khách hiệu lực của dịch vụ (không em bé): mẫu số của «Đã dùng x/y». */ soKhach?: number }[];
  thuDu: boolean;
  choDoiTacNop?: boolean;
  /** ADR-0170 Đ2 mục 5: người xem giữ quyền Đối tác — nói câu «Công ty chưa xác nhận…». */
  nguoiXemLaDoiTac?: boolean;
  /** Q-07: người xem giữ quyền Đối tác, chính họ lập đơn, còn số chờ nộp, đơn chưa huỷ — máy chủ tính, giao diện chỉ đọc. */
  nguoiLapCamTien?: boolean;
  /** ADR-0168 Đ3 mục 1: đơn Trả sau quá hạn còn nợ — vé chưa mở chưa xem được, vé đã mở (trong `veXem`) vẫn xem. */
  traSauQuaHan?: boolean;
  duongDan: { id: string; hetHan: string; daThuHoi: boolean; luotMo: number }[];
  veXem: { id: string; stt: number }[];
  /** ADR-0175 Đ2.2: có vé Tour Đảo mở được trước khi thu đủ (đơn nội bộ đã xác nhận) — `veXem` đã chỉ gồm vé mở được, theo từng vé. */
  veTourDaoMoSom?: boolean;
}
/** ADR-0166 câu 3: nói trước khi bấm — mở vé hoặc tạo đường dẫn là coi mọi vé của đơn đã lộ, vé đã lộ không về lại kho. */
const CAU_VE_KHONG_VE_KHO = "Bấm là coi như vé đã giao cho khách: vé của đơn này sẽ không quay về kho nữa, kể cả khi khách huỷ. Chưa chắc khách lấy thì đừng bấm.";
export interface VeDonVao { orderId: string; coQuyenGui: boolean }

const ngayVn = (iso: string): string => new Date(new Date(iso).getTime() + 7 * 3600 * 1000).toISOString().slice(0, 10).split("-").reverse().join("/");
const lyDoLoi = (err: unknown): string => (err instanceof ApiError ? err.message : "Không kết nối được máy chủ.");

/** Đầu khối của khung gốc (ADR-0222): `el` là một khối của trang đơn, tên khối nằm trong đầu khối. */
const dauKhoi = (): HTMLElement => h("header", { class: "khoi-dau" }, h("h2", null, "Vé điện tử"));

export async function initVeDon(el: HTMLElement, vao: VeDonVao): Promise<void> {
  let res: VeDonRes;
  try {
    res = await api<VeDonRes>(`/api/ve/don/${encodeURIComponent(vao.orderId)}`);
  } catch (err) {
    if (err instanceof ApiError && (err.status === 404 || err.status === 403)) return; // không có phần ở đơn này: ẩn lặng lẽ
    el.hidden = false;
    replaceChildren(el, dauKhoi(), h("p", { class: "alert", role: "alert" }, lyDoLoi(err)));
    return;
  }
  const dong = res.dichVu.filter((d) => d.nhom.length > 0);
  if (dong.length === 0) return;
  el.hidden = false;
  veKhoi(el, vao, res, dong);
}

function veKhoi(el: HTMLElement, vao: VeDonVao, res: VeDonRes, dong: VeDonRes["dichVu"]): void {
  const tongThieu = dong.reduce((n, d) => n + d.nhom.reduce((m, x) => m + x.thieu, 0), 0);
  const thongBao = h("p", { class: "muted", role: "status", hidden: true });
  const loi = h("p", { class: "alert", role: "alert", hidden: true });
  const hien = (cau: string | null, laLoi = false): void => {
    thongBao.hidden = laLoi || !cau; loi.hidden = !laLoi || !cau;
    (laLoi ? loi : thongBao).textContent = cau ?? "";
  };
  const danhSach = h("ul", { class: "pay-list", "data-khoi": "ve-don" }, ...dong.map((d) =>
    h("li", { "data-service-id": d.serviceId },
      ...d.nhom.map((x) => h("p", null, `${x.nhan}: ${x.giu}/${x.can} vé`, x.thieu > 0 ? h("span", { class: "huy-hieu", "data-tong": "cat" }, ` Thiếu ${x.thieu} vé`) : null)),
      d.daDung === undefined ? null : h("p", { class: "muted", "data-khoi": "da-dung" }, `Đã dùng ${d.daDung}/${d.soKhach ?? 0}`))));
  const nutCap = tongThieu > 0 ? h("button", { type: "button", class: "nut", "data-cap": "phu", "data-action": "cap-ve" }, "Cấp vé") : null;
  nutCap?.addEventListener("click", async () => {
    nutCap.disabled = true; hien(null);
    try { await api("/api/ve/cap", { method: "POST", body: { orderId: vao.orderId } }); await initVeDon(el, vao); } catch (err) { hien(lyDoLoi(err), true); nutCap.disabled = false; }
  });
  const khoi: (Node | null)[] = [dauKhoi(), tongThieu > 0 ? h("p", { class: "muted" }, res.nguoiXemLaDoiTac ? `Còn thiếu ${tongThieu} vé. Bấm Cấp vé; nếu vẫn thiếu, báo văn phòng.` : `Còn thiếu ${tongThieu} vé. Nhập thêm vé vào kho rồi bấm Cấp vé.`) : null, danhSach, nutCap ? h("div", { class: "handler-actions" }, nutCap) : null];

  if (!res.thuDu && res.veXem.length === 0 && !res.veTourDaoMoSom) {
    khoi.push(h("p", { class: "muted" }, cauKhoaVe({ traSauQuaHan: !!res.traSauQuaHan, nguoiXemLaDoiTac: !!res.nguoiXemLaDoiTac, choDoiTacNop: !!res.choDoiTacNop, nguoiLapCamTien: !!res.nguoiLapCamTien })));
  } else if (vao.coQuyenGui && res.veXem.length > 0) {
    // ---- Gửi Zalo / tải ảnh -------------------------------------------------------------------------------------------------------------------------------
    let tep: File[] = [];
    const nutChuanBi = h("button", { type: "button", class: "nut", "data-cap": "phu", "data-action": "chuan-bi-ve" }, `Mở ${res.veXem.length} vé để gửi khách`);
    const canhBaoMo = h("p", { class: "muted", "data-khoi": "ve-khong-ve-kho" }, CAU_VE_KHONG_VE_KHO);
    const nutGui = h("button", { type: "button", class: "nut", "data-cap": "phu", "data-action": "gui-zalo", hidden: true }, "Gửi vé cho khách");
    const khuTai = h("div", { class: "handler-actions", hidden: true });
    const ghiLanGiao = async (): Promise<void> => {
      try { await api("/api/ve/giao", { method: "POST", body: { orderId: vao.orderId, requestId: crypto.randomUUID() } }); } catch (err) { hien(lyDoLoi(err), true); }
    };
    nutChuanBi.addEventListener("click", async () => {
      nutChuanBi.disabled = true; hien("Đang tải vé…");
      try {
        tep = await Promise.all(res.veXem.map(async (v) => {
          const r = await fetch(`/api/ve/anh/${encodeURIComponent(v.id)}`, { credentials: "same-origin" });
          if (!r.ok) throw new Error("Không tải được một vé.");
          const blob = await r.blob();
          return new File([blob], `ve-${v.stt}.${blob.type === "image/jpeg" ? "jpg" : "png"}`, { type: blob.type || "image/png" });
        }));
      } catch (err) { hien(err instanceof Error ? err.message : lyDoLoi(err), true); nutChuanBi.disabled = false; return; }
      nutChuanBi.hidden = true; canhBaoMo.hidden = true; hien(`Đã mở ${tep.length} vé. Các vé này sẽ không quay về kho nữa, kể cả khi khách huỷ.`);
      const chiaSeDuoc = typeof navigator.canShare === "function" && typeof navigator.share === "function" && navigator.canShare({ files: tep });
      nutGui.hidden = !chiaSeDuoc;
      khuTai.hidden = false;
      replaceChildren(khuTai, ...tep.map((f, i) => {
        const url = URL.createObjectURL(f);
        return h("a", { class: "nut", "data-cap": "phu", href: url, download: f.name, "data-action": "tai-ve" }, `Tải vé ${i + 1}`);
      }));
      khuTai.querySelectorAll("a").forEach((a) => a.addEventListener("click", () => void ghiLanGiao()));
    });
    nutGui.addEventListener("click", () => {
      // GỌI NGAY trong lần bấm (không await trước đó) — iOS chỉ cho phép bảng chia sẻ trong cử chỉ của người dùng.
      navigator.share({ files: tep, title: "Vé tham quan" }).then(() => ghiLanGiao()).catch(() => { /* người dùng đóng bảng chia sẻ: không ghi lần giao */ });
    });
    khoi.push(h("div", { class: "handler-actions" }, nutChuanBi, nutGui), canhBaoMo, khuTai);

    // ---- Đường dẫn riêng cho khách -------------------------------------------------------------------------------------------------------------------------
    const khuLink = h("div", { "data-khoi": "duong-dan" });
    const veLink = (): void => replaceChildren(khuLink, ...res.duongDan.map((l) => {
      const nut = l.daThuHoi ? null : h("button", { type: "button", class: "nut", "data-cap": "phu", "data-action": "thu-hoi-duong-dan", "data-id": l.id }, "Khoá đường dẫn");
      nut?.addEventListener("click", async () => {
        nut.disabled = true;
        try { await api(`/api/ve/duong-dan/${encodeURIComponent(l.id)}/thu-hoi`, { method: "POST", body: {} }); l.daThuHoi = true; veLink(); hien("Đã thu hồi đường dẫn."); } catch (err) { hien(lyDoLoi(err), true); nut.disabled = false; }
      });
      return h("p", { class: "muted" }, `Đường dẫn khách · ${l.daThuHoi ? "đã thu hồi" : `hết hạn ${ngayVn(l.hetHan)}`} · mở ${l.luotMo} lần `, nut);
    }));
    veLink();
    const nutLink = h("button", { type: "button", class: "nut", "data-cap": "phu", "data-action": "tao-duong-dan" }, "Tạo đường dẫn cho khách");
    const oLink = h("p", { class: "muted", hidden: true });
    nutLink.addEventListener("click", async () => {
      nutLink.disabled = true; hien(null);
      try {
        const r = await api<{ id: string; duongDan: string; hetHan: string }>("/api/ve/duong-dan", { method: "POST", body: { orderId: vao.orderId, requestId: crypto.randomUUID() } });
        const day = `${location.origin}${r.duongDan}`;
        const nutChep = h("button", { type: "button", class: "nut", "data-cap": "phu", "data-action": "chep-duong-dan" }, "Sao chép");
        nutChep.addEventListener("click", () => { void navigator.clipboard?.writeText(day).then(() => hien("Đã sao chép đường dẫn."), () => hien("Không sao chép được, hãy chép tay.", true)); });
        oLink.hidden = false;
        replaceChildren(oLink, `Đường dẫn chỉ hiện lúc này, gửi ngay cho khách: ${day} `, nutChep);
        res.duongDan.unshift({ id: r.id, hetHan: r.hetHan, daThuHoi: false, luotMo: 0 }); veLink();
      } catch (err) { hien(lyDoLoi(err), true); }
      nutLink.disabled = false;
    });
    khoi.push(h("div", { class: "handler-actions" }, nutLink), h("p", { class: "muted", "data-khoi": "ve-khong-ve-kho-link" }, CAU_VE_KHONG_VE_KHO), oLink, khuLink);
  }
  // Đặc tả 2026-12-08: từng vé của đơn (chỉ người thấy Kho vé — máy chủ trả 403 thì khu này trống).
  const khuTungVe = h("div", { "data-khoi": "khu-tung-ve" });
  replaceChildren(el, ...khoi, khuTungVe, thongBao, loi);
  void veTungVe(khuTungVe, vao.orderId, () => initVeDon(el, vao));
}
