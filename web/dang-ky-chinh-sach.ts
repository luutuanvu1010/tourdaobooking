// Khối «Nhận đăng ký mới» của Toàn quyền ở trang «Phiếu đăng ký đối tác» (ADR-0219 Đ3), ngay trên hàng chờ phiếu đăng ký (ADR-0206 Đ9; PHU-LUC lượt A «Nhận đăng ký mới (Bật, Tắt)»; đợt 1 Task 12 vòng sửa 1).
// Chỉ hiện khi `can(staff, "registration.policy.write")` (chỉ Toàn quyền); máy chủ kiểm lại. Công tắc Bật / Tắt và ô chọn loại mở (bốn vai cá nhân, không bao giờ Công ty lữ hành);
// «Lưu» gửi kèm khoá lạc quan `dangHieuLuc` (dòng chính sách đang thấy); người khác vừa đổi ⇒ 409, nạp lại. Mỗi lần lưu là một dòng chính sách mới. Chỉ dựng DOM bằng h().
// Vỏ khối, nhóm chọn, thanh nút theo khung gốc (ADR-0222; đợt D1) — chỉ trang Phiếu đăng ký đối tác dùng tệp này.
import { ApiError, api, type Api } from "./api";
import { can } from "../src/shared/permissions";
import { h, replaceChildren } from "./dom";
import { thanhNut } from "./khung";
import { NHAN_O_BAT_BUOC, O_CHON_BAT_BUOC, O_LUON_BAT_BUOC, TEP_CHON_BAT_BUOC } from "../src/shared/dang-ky-truong";
import { nhanOTep, phanCuaO } from "../src/shared/dang-ky-o-tep";

type ChinhSach = { id: string | null; nhanDangKy: boolean; loaiMo: string[]; loaiCoThe: { ma: string; ten: string; laLoaiDoiTac: boolean; lyDoChuaMo: string | null }[]; coChinhSachRiengTu: boolean; tuLuc: string | null;
  /** ADR-0255: ô Quản trị hệ thống đã đặt «Bắt buộc», ô ảnh đang bắt buộc. Máy chủ cũ (chưa có) ⇒ vắng. */
  oBatBuoc?: string[]; tepBatBuoc?: string[];
  /** ADR-0257 Đ7: công tắc «Mở tài khoản ngay». Máy chủ cũ (chưa có) ⇒ vắng, khối không hiện. */
  moTaiKhoanNgay?: boolean };
const laToChuc = (khoa: string): boolean => khoa.startsWith("toChuc.");

export function dungChinhSachDangKy(goc: HTMLElement, staff: Api.StaffProfile): void {
  if (!can(staff, "registration.policy.write")) return;
  const bao = h("p", { class: "hint", role: "status", id: "dk-cs-bao", hidden: true });
  const than = h("div", { id: "dk-cs-than", class: "luoi" }, h("p", { class: "muted" }, "Đang tải…"));
  const ve = (d: ChinhSach) => {
    const bat = h("input", { type: "radio", name: "dk-cs-cong-tac", value: "1", id: "dk-cs-bat", checked: d.nhanDangKy }) as HTMLInputElement;
    const tat = h("input", { type: "radio", name: "dk-cs-cong-tac", value: "0", id: "dk-cs-tat", checked: !d.nhanDangKy }) as HTMLInputElement;
    const o = d.loaiCoThe.map((l) => h("label", { class: "xm-ly-do" }, h("input", { type: "checkbox", value: l.ma, name: "dk-cs-loai", checked: d.loaiMo.includes(l.ma), disabled: l.lyDoChuaMo !== null }), h("span", null, l.lyDoChuaMo ? `${l.ten} — ${l.lyDoChuaMo}` : l.ten)));
    // ADR-0255 Đ1–Đ3: ô luôn bắt buộc hiện đã tích, không bấm được; ô còn lại tích = bắt buộc. Hai nhóm theo phần của phiếu.
    const coMoi = d.oBatBuoc !== undefined && d.tepBatBuoc !== undefined;
    const dongLuon = (k: string) => h("label", { class: "xm-ly-do" }, h("input", { type: "checkbox", checked: true, disabled: true }), h("span", null, `${NHAN_O_BAT_BUOC[k] ?? k} (luôn bắt buộc)`));
    const dongO = (k: string) => h("label", { class: "xm-ly-do" }, h("input", { type: "checkbox", value: k, name: "dk-cs-o", checked: d.oBatBuoc?.includes(k) ?? false }), h("span", null, NHAN_O_BAT_BUOC[k] ?? k));
    const dongTep = (o: string) => h("label", { class: "xm-ly-do" }, h("input", { type: "checkbox", value: o, name: "dk-cs-tep", checked: d.tepBatBuoc?.includes(o) ?? false }), h("span", null, nhanOTep(o)));
    const nhomO = (toChuc: boolean, tieuDe: string, id: string) => h("fieldset", { class: "nhom-chon", id },
      h("legend", null, tieuDe),
      ...O_LUON_BAT_BUOC.filter((k) => laToChuc(k) === toChuc).map(dongLuon),
      ...O_CHON_BAT_BUOC.filter((k) => laToChuc(k) === toChuc).map(dongO),
      ...TEP_CHON_BAT_BUOC.filter((o) => (phanCuaO(o) === "TO_CHUC") === toChuc).map(dongTep));
    // ADR-0257 Đ7: công tắc «Mở tài khoản ngay» (chỉ Toàn quyền — cùng ô `registration.policy.write`), lưu cùng nút «Lưu» thành dòng chính sách mới có nhật ký.
    const coMoNgay = d.moTaiKhoanNgay !== undefined;
    const moNgayBat = h("input", { type: "radio", name: "dk-cs-mo-ngay", value: "1", id: "dk-cs-mo-ngay-bat", checked: d.moTaiKhoanNgay === true }) as HTMLInputElement;
    const moNgayTat = h("input", { type: "radio", name: "dk-cs-mo-ngay", value: "0", id: "dk-cs-mo-ngay-tat", checked: d.moTaiKhoanNgay !== true }) as HTMLInputElement;
    const luu = h("button", { type: "button", class: "nut", "data-cap": "chinh", id: "dk-cs-luu" }, "Lưu") as HTMLButtonElement;
    luu.addEventListener("click", async () => {
      luu.disabled = true;
      bao.hidden = true;
      try {
        const loaiMo = [...than.querySelectorAll<HTMLInputElement>("input[name=dk-cs-loai]:checked")].map((x) => x.value);
        const chon = (ten: string) => [...than.querySelectorAll<HTMLInputElement>(`input[name=${ten}]:checked`)].map((x) => x.value);
        const moi = await api<ChinhSach>("/api/dang-ky/chinh-sach", { method: "POST", body: { nhanDangKy: bat.checked, loaiMo, dangHieuLuc: d.id, ...(coMoi ? { oBatBuoc: chon("dk-cs-o"), tepBatBuoc: chon("dk-cs-tep") } : {}), ...(coMoNgay ? { moTaiKhoanNgay: moNgayBat.checked } : {}) } });
        ve(moi);
        bao.textContent = moi.nhanDangKy ? "Đã lưu: đang nhận đăng ký mới." : "Đã lưu: đã tạm ngừng nhận đăng ký mới.";
      } catch (e) {
        bao.textContent = e instanceof ApiError ? e.message : "Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.";
        if (e instanceof ApiError && e.status === 409 && e.code === "stale") void tai();
      } finally {
        bao.hidden = false;
        luu.disabled = false;
      }
    });
    replaceChildren(than,
      h("fieldset", { class: "nhom-chon" }, h("legend", null, "Nhận đăng ký mới"),
        h("label", { class: "xm-ly-do" }, bat, h("span", null, "Bật")), h("label", { class: "xm-ly-do" }, tat, h("span", null, "Tắt"))),
      h("fieldset", { class: "nhom-chon" }, h("legend", null, "Vai người dùng được đăng ký"), ...o),
      coMoNgay ? h("fieldset", { class: "nhom-chon", id: "dk-cs-mo-ngay" }, h("legend", null, "Mở tài khoản ngay"),
        h("p", { class: "khoi-mo-ta" }, "Bật thì phiếu cá nhân gửi lần đầu, không có phần tổ chức, số điện thoại và email chưa có trong Danh bạ, được mở tài khoản ngay với mã PIN người đăng ký tự đặt. Tài khoản đó chưa trả sau được tới khi Tour Đảo hậu kiểm «Đạt» ở danh sách «Chờ hậu kiểm». Phiếu khác vẫn chờ văn phòng như cũ. Tắt là mọi phiếu về lại đường cũ."),
        h("label", { class: "xm-ly-do" }, moNgayBat, h("span", null, "Bật")), h("label", { class: "xm-ly-do" }, moNgayTat, h("span", null, "Tắt"))) : null,
      coMoi ? h("p", { class: "khoi-mo-ta" }, "Ô bắt buộc: tích ô nào thì người đăng ký phải điền ô đó mới gửi được phiếu; ô không tích để trống được. Tích một ô bất kỳ của căn cước thì Số căn cước cũng thành bắt buộc; tích Ảnh giấy chứng nhận đăng ký kinh doanh thì Số giấy chứng nhận cũng thành bắt buộc.") : null,
      coMoi ? nhomO(false, "Ô bắt buộc — thông tin cá nhân", "dk-cs-o-ca-nhan") : null,
      coMoi ? nhomO(true, "Ô bắt buộc — thông tin tổ chức", "dk-cs-o-to-chuc") : null,
      d.coChinhSachRiengTu ? null : h("p", { class: "xm-chan", id: "dk-cs-chua-rieng-tu" }, "Chưa có chính sách riêng tư đang hiệu lực nên chưa bật được. Hãy đăng chính sách riêng tư trước."),
      thanhNut(null, luu));
  };
  const tai = async () => {
    try { ve(await api<ChinhSach>("/api/dang-ky/chinh-sach")); } catch (e) { replaceChildren(than, h("p", { class: "o-loi" }, e instanceof ApiError ? e.message : "Không tải được.")); }
  };
  replaceChildren(goc,
    h("header", { class: "khoi-dau" }, h("h2", { id: "dk-cs-heading" }, "Nhận đăng ký mới")),
    h("p", { class: "khoi-mo-ta" }, "Tắt thì không ai mở được phiếu đăng ký mới; phiếu đã có vẫn đi tiếp. Mỗi lần lưu ghi một dòng chính sách mới, các con số khác giữ nguyên."),
    bao, than);
  goc.hidden = false;
  void tai();
}
