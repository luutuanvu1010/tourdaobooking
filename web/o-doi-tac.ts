// ADR-0250 lát B (kế hoạch bản 3, Task 7): MỘT ô «Đối tác *» cho màn Tạo đơn của văn phòng và bảng «Đổi khách» — thay công tắc «Đơn của: Khách lẻ | Qua đối tác», khung «Đúng, qua …»,
// nút «Điền thông tin đối tác» và dòng «Hồ sơ khách: chưa liên kết». Tìm qua GET /api/pricing/nguoi-huong?q= (trễ 300 ms): dòng đối tác (`ketQua`), dòng hồ sơ cá nhân trùng số chưa là
// đối tác kèm chữ «sẽ thành đối tác khi lưu» (`sapThanhDoiTac`, chỉ người có party.view tìm theo số), dòng cuối «＋ Thêm đối tác mới» (hai ô «Tên đối tác *», «Số điện thoại *» ngay
// trong khung; không ghi gì tới khi lưu đơn). Chọn xong tự điền hai ô khách theo luật thuần `tuDienKhach` (src/shared/o-doi-tac.ts): người có party.view lấy tên và số chính qua
// GET /api/parties/:id; người không xem được hồ sơ chỉ điền tên. Không bao giờ chép số đăng nhập (ADR-0001 mục 5). Máy chủ vẫn kiểm lại mọi thứ.
// Mọi nút type="button" (ô nằm trong <form>); ô tìm type="search", Enter không gửi form (web/CLAUDE.md). Id cố định cho kịch bản Chrome: #o-doi-tac.
import { CAU_CHON_DOI_TAC, CHU_DA_CO_DOI_TAC, CHU_SAP_THANH_DOI_TAC, NHAN_DIEN_LAI, NHAN_O_DOI_TAC, NHAN_THEM_DOI_TAC, dienLaiKhach, tuDienKhach, type OKhach } from "../src/shared/o-doi-tac";
import { baoDoiTacChuaCoSdt, type BenDatChon, cauTimDoiTacRong, chuOTimDoiTac, type BenDatGui } from "../src/shared/phan-doi-tac-hien-thi";
import { ApiError, api, type Api } from "./api";
import { h, replaceChildren } from "./dom";
import { oNhanNoi } from "./o-nhan-noi";

const NHAN_LOAI: Record<"PERSON" | "ORGANIZATION", string> = { PERSON: "cá nhân", ORGANIZATION: "tổ chức" };
const CHO_GO_MS = 300;

/** Lựa chọn của ô: hồ sơ có sẵn (đối tác, hoặc hồ sơ sẽ thành đối tác khi lưu), đối tác mới (tên + số gõ trong khung), hoặc «đã có đối tác» (người không xem được hồ sơ mở đơn đã có bên đặt). */
export type ChonDoiTac =
  | { kind: "co-san"; partyId: string; ten: string; loai?: "PERSON" | "ORGANIZATION"; sapThanh?: boolean }
  | { kind: "moi"; ten: string; so: string }
  | { kind: "da-co" };

export interface ODoiTac {
  root: HTMLElement;
  /** Khoá bên đặt gửi kèm thân lưu: chưa chọn ⇒ không khoá nào (máy chủ báo «Chọn đối tác cho đơn.»); «đã có đối tác» ⇒ không khoá (máy chủ giữ bên đặt đang lưu — B3-R12). */
  guiDi(): BenDatGui | Record<string, never>;
  /** Mã hồ sơ đang chọn (hỏi hạn mức Trả sau); null khi chưa chọn, đối tác mới, hoặc «đã có đối tác». */
  benDatId(): string | null;
  /** Nạp bên đặt đang lưu của đơn (không tự điền, không gọi `onDoi`). */
  napTuDon(o: { bookerPartyId: string | null; bookerName: string | null; coBenDat?: boolean }): void;
  /** ADR-0192: chụp / đặt lại lựa chọn khi hết phiên. */
  chup(): ChonDoiTac | null;
  datChup(c: ChonDoiTac | null): void;
  /** 409 `ben_dat_trung_so`: hiện danh sách hồ sơ trùng số để chọn một. */
  hienTrung(ds: readonly { partyId: string; ten: string }[]): void;
}

let dem = 0;

export function oDoiTac(v: { ten: HTMLInputElement; so: HTMLInputElement; xemHoSo: boolean; theoSo: boolean; onDoi?: () => void }): ODoiTac {
  const id = `odt-${++dem}`;
  let chon: ChonDoiTac | null = null;
  let seq = 0;
  let timer: number | undefined;
  const chu = chuOTimDoiTac(v.theoSo);
  // Trạng thái tự điền của hai ô khách: gõ tay vào ô ⇒ ô thành «đã sửa tay».
  const khach: { ten: OKhach; so: OKhach } = { ten: { giaTri: v.ten.value, tuDien: false }, so: { giaTri: v.so.value, tuDien: false } };
  let dangDien = false;
  for (const [k, el] of [["ten", v.ten], ["so", v.so]] as const) {
    el.addEventListener("input", () => {
      if (!dangDien) khach[k] = { giaTri: el.value, tuDien: false };
    });
  }
  let doiTacDien: { ten: string; so: string | null } | null = null;

  const root = h("div", { class: "dqdt", id: "o-doi-tac" });
  const o = h("input", { type: "search", id: `${id}-q`, autocomplete: "off", maxLength: 60, placeholder: chu.goiY, "aria-controls": `${id}-ds` });
  const ds = h("div", { class: "dqdt-ket-qua", id: `${id}-ds`, "aria-live": "polite" });
  const bao = h("p", { class: "muted", role: "status", hidden: true });
  const nutDienLai = h("button", { type: "button", class: "nut", "data-cap": "loi", "data-action": "dien-lai-doi-tac", hidden: true }, NHAN_DIEN_LAI);
  const tenMoi = h("input", { type: "text", maxLength: 200, autocomplete: "off" });
  const soMoi = h("input", { type: "tel", inputMode: "tel", maxLength: 30, autocomplete: "off" });

  function ghiKhach(k: { ten: OKhach; so: OKhach }): void {
    dangDien = true;
    for (const [key, el] of [["ten", v.ten], ["so", v.so]] as const) {
      khach[key] = k[key];
      if (el.value !== k[key].giaTri) {
        el.value = k[key].giaTri;
        el.dispatchEvent(new Event("input", { bubbles: true })); // dọn lỗi kiểm của ô như khi gõ tay
      }
    }
    dangDien = false;
  }
  function tuDien(d: { ten: string; so: string | null }): void {
    // Ô bị đặt giá trị không qua sự kiện gõ (khôi phục form sau khi hết phiên — ADR-0192, nạp đơn) ⇒ coi là giá trị người dùng, không phải giá trị tự điền.
    for (const [k, el] of [["ten", v.ten], ["so", v.so]] as const) if (el.value !== khach[k].giaTri) khach[k] = { giaTri: el.value, tuDien: false };
    doiTacDien = d;
    const r = tuDienKhach(khach, d);
    ghiKhach(r);
    nutDienLai.hidden = !r.hienDienLai;
  }
  nutDienLai.addEventListener("click", () => {
    if (!doiTacDien) return;
    ghiKhach(dienLaiKhach(khach, doiTacDien));
    nutDienLai.hidden = true;
  });

  /** Chọn hồ sơ có sẵn: tự điền tên ngay; người xem được hồ sơ thì lấy số chính (thiếu số ⇒ câu sẵn có kèm lối mở Danh bạ). */
  async function dienTheoHoSo(c: { partyId: string; ten: string }): Promise<void> {
    bao.hidden = true;
    if (!v.xemHoSo) return tuDien({ ten: c.ten, so: null });
    try {
      const { party } = await api<Api.PartyResponse>(`/api/parties/${encodeURIComponent(c.partyId)}`);
      if (chon?.kind !== "co-san" || chon.partyId !== c.partyId) return; // đã đổi đối tác trong lúc chờ
      tuDien({ ten: party.displayName, so: party.primaryPhone });
      if (!party.primaryPhone) {
        const b = baoDoiTacChuaCoSdt(party);
        replaceChildren(bao, `${b.cau} `, h("a", { href: b.href, target: "_blank", rel: "noopener", "data-action": "them-so-doi-tac" }, b.nhanLienKet));
        bao.hidden = false;
      }
    } catch {
      tuDien({ ten: c.ten, so: null });
    }
  }

  const doi = (next: ChonDoiTac | null): void => {
    chon = next;
    ve();
    v.onDoi?.();
  };

  const dongChon = (r: { partyId: string; ten: string; loai?: "PERSON" | "ORGANIZATION"; sapThanh?: boolean }): HTMLButtonElement => {
    const phu = [r.loai ? NHAN_LOAI[r.loai] : NHAN_LOAI.PERSON, ...(r.sapThanh ? [CHU_SAP_THANH_DOI_TAC] : [])].join(" · ");
    const b = h("button", { type: "button", class: "nut dqdt-dong", "data-cap": "phu", "data-party-id": r.partyId }, h("span", { class: "dqdt-ten" }, r.ten), h("span", { class: "muted" }, phu));
    b.addEventListener("click", () => {
      doi({ kind: "co-san", partyId: r.partyId, ten: r.ten, ...(r.loai ? { loai: r.loai } : {}), ...(r.sapThanh ? { sapThanh: true } : {}) });
      void dienTheoHoSo(r);
      root.querySelector<HTMLElement>('[data-action="doi-doi-tac"]')?.focus();
    });
    return b;
  };
  const nutThem = (): HTMLButtonElement => {
    const b = h("button", { type: "button", class: "nut dqdt-dong", "data-cap": "phu", "data-action": "them-doi-tac" }, h("span", { class: "dqdt-ten" }, NHAN_THEM_DOI_TAC));
    b.addEventListener("click", () => {
      tenMoi.value = "";
      soMoi.value = "";
      doi({ kind: "moi", ten: "", so: "" });
      tenMoi.focus();
    });
    return b;
  };

  async function tim(): Promise<void> {
    const mine = ++seq;
    let kq: Api.NguoiHuongTimResponse;
    try {
      kq = await api<Api.NguoiHuongTimResponse>(`/api/pricing/nguoi-huong?q=${encodeURIComponent(o.value.trim())}`);
    } catch (err) {
      if (mine === seq) replaceChildren(ds, h("p", { class: "field-error", role: "alert" }, err instanceof ApiError ? err.message : "Không tìm được đối tác — kiểm tra mạng rồi thử lại."), nutThem());
      return;
    }
    if (mine !== seq) return;
    const dong = [...kq.ketQua.map((r) => dongChon(r)), ...(kq.sapThanhDoiTac ?? []).map((r) => dongChon({ ...r, sapThanh: true }))];
    replaceChildren(ds, ...(dong.length ? dong : [h("p", { class: "muted" }, cauTimDoiTacRong(o.value, v.theoSo))]), nutThem());
  }

  // Hai ô của «Thêm đối tác mới»: gõ tới đâu tự điền hai ô khách tới đó (cùng luật — ô khách đã sửa tay thì giữ).
  for (const el of [tenMoi, soMoi]) {
    el.addEventListener("input", () => {
      if (chon?.kind !== "moi") return;
      chon = { kind: "moi", ten: tenMoi.value, so: soMoi.value };
      tuDien({ ten: tenMoi.value.trim(), so: soMoi.value.trim() || null });
    });
  }

  const nutDoi = (): HTMLButtonElement => {
    const b = h("button", { type: "button", class: "nut", "data-cap": "phu", "data-action": "doi-doi-tac" }, "Đổi");
    b.addEventListener("click", () => {
      doi(null);
      o.focus();
    });
    return b;
  };

  function ve(): void {
    const nhan = h("span", { class: "dqdt-nhan", id: `${id}-nhan` }, NHAN_O_DOI_TAC);
    if (chon?.kind === "co-san") {
      const loai = chon.loai ? ` · ${NHAN_LOAI[chon.loai]}` : "";
      const sap = chon.sapThanh ? ` · ${CHU_SAP_THANH_DOI_TAC}` : "";
      replaceChildren(root, nhan, h("p", { class: "dqdt-chon dqdt-chon-xanh", "data-party-id": chon.partyId }, h("span", { class: "dqdt-chon-chu" }, h("strong", { class: "dqdt-chon-ten" }, chon.ten), `${loai}${sap}`), nutDoi()), bao, nutDienLai);
    } else if (chon?.kind === "da-co") {
      replaceChildren(root, nhan, h("p", { class: "dqdt-chon dqdt-chon-xanh" }, h("span", { class: "dqdt-chon-chu" }, h("strong", { class: "dqdt-chon-ten" }, CHU_DA_CO_DOI_TAC)), nutDoi()), nutDienLai);
    } else if (chon?.kind === "moi") {
      replaceChildren(root, nhan, h("p", { class: "dqdt-chon" }, h("strong", null, NHAN_THEM_DOI_TAC.replace(/^＋\s*/, "")), nutDoi()), oNhanNoi("Tên đối tác *", tenMoi), oNhanNoi("Số điện thoại *", soMoi), nutDienLai);
    } else {
      replaceChildren(root, h("label", { for: `${id}-q`, class: "dqdt-hang" }, nhan, o), ds, h("p", { class: "muted", hidden: !daCoDon }, CAU_CHON_DOI_TAC), nutDienLai);
      nutDienLai.hidden = true;
      o.value = "";
      void tim();
    }
  }
  let daCoDon = false;

  o.addEventListener("input", () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => void tim(), CHO_GO_MS);
  });
  o.addEventListener("keydown", (e) => {
    if (e.key === "Enter") e.preventDefault();
  });
  ve();

  return {
    root,
    guiDi(): BenDatGui | Record<string, never> {
      if (chon?.kind === "co-san") return { bookerPartyId: chon.partyId };
      if (chon?.kind === "moi") return { newBooker: { fullName: tenMoi.value.trim(), phone: soMoi.value.trim() } };
      return {};
    },
    benDatId: () => (chon?.kind === "co-san" ? chon.partyId : null),
    napTuDon(d) {
      daCoDon = true;
      khach.ten = { giaTri: v.ten.value, tuDien: false };
      khach.so = { giaTri: v.so.value, tuDien: false };
      chon = d.bookerPartyId ? { kind: "co-san", partyId: d.bookerPartyId, ten: d.bookerName ?? "" } : d.coBenDat ? { kind: "da-co" } : null;
      ve();
    },
    chup: () => (chon?.kind === "moi" ? { kind: "moi", ten: tenMoi.value, so: soMoi.value } : chon),
    datChup(c) {
      chon = c;
      if (c?.kind === "moi") {
        tenMoi.value = c.ten;
        soMoi.value = c.so;
      }
      ve();
    },
    hienTrung(trung) {
      chon = null;
      ve();
      seq++; // kết quả tìm đang bay về bị bỏ
      replaceChildren(ds, ...trung.map((r) => dongChon({ ...r, loai: "PERSON" })), nutThem());
    },
  };
}

/**
 * Dòng chỉ đọc của tài khoản Đối tác mà máy chủ ÉP bên đặt (trường `benDatCuaToi` của `/api/auth/me`): thay ô tra hồ sơ khách — không ô nào để chọn.
 * Id riêng (không phải `#o-doi-tac`: Đối tác không có ô chọn đó). Chuyển từ web/dat-qua-doi-tac.ts (đã xoá, ADR-0250 lát B); màn Đối tác không đổi.
 */
export function dongBenDatChiDoc(ben: BenDatChon): HTMLElement {
  return h(
    "p",
    { class: "dqdt-chi-doc", id: "ben-dat-chi-doc", "data-party-id": ben.partyId },
    h("span", { class: "muted" }, "Bên đặt: "),
    h("strong", null, ben.ten),
  );
}
