// Thẻ «Đối tác nợ» của trang «Sổ công nợ» (đặc tả docs/superpowers/specs/2026-12-24-man-tong-no-doi-tac.md, chủ duyệt 24/12/2026; kế hoạch V5). CHỈ ĐỌC.
// Gọi MỘT route của billing: GET /api/ledger/doi-tac-no → DoiTacNoResponse (mỗi bên đặt một hàng, từng đơn đúng ba số của Phiếu công nợ, bốn ô tổng, nhóm khách lẻ riêng).
// Trang KHÔNG cộng trừ tiền — chỉ định dạng, lọc, đếm; thứ tự hàng là thứ tự máy chủ gửi. Thẻ TẢI RIÊNG, lần đầu khi được mở: thẻ này lỗi thì thẻ «Tiền đang giữ» vẫn dùng
// được và ngược lại; nút «Thử lại» chỉ tải lại thẻ này. Chữ ở src/shared/so-cong-no-hien-thi.ts (có bài kiểm).
// Bấm một đối tác: danh sách nhường chỗ cho chi tiết (ở mọi khổ) — khối chi tiết kín bề ngang nên bảng từng đơn hiện từ 800, hẹp hơn thì mỗi đơn một dòng thẻ (khuôn
// «bảng có danh sách dòng thay thế» của khung gốc). Địa chỉ: `#doi-tac-no` = thẻ; `#doi-tac-no=<mã hồ sơ>` = chi tiết một đối tác (nút Back của trình duyệt về danh sách).
import { ApiError, api, type Api } from "./api";
import { byId, h, replaceChildren, type Child } from "./dom";
import { cap, dsDong } from "./khung";
import { dateTime, vnd } from "./format";
import { icon } from "./icons";
import { trangThaiHeThong } from "./trang-thai-he-thong";
import { ngayDayDu } from "../src/shared/vn-date";
import { CHU_THIEU_MUC, NHAN_DA_TRA_LAI, dongDaThu } from "../src/shared/cong-no-dai-ly";
import {
  BEN_MOI_LAN, CAU_KHONG_AI_NO, DON_MOI_LAN, NHAN_LOC_NO, NUT_MO_PHIEU, O_TONG_NO, TEN_SO_PHIEU, CAU_THU_TU_NO, cauChoXacNhan, cauHangNo, cauNguoiDoiTacGiu, conLaiCuaDonNo, khopTen, hangDanhSachNo, quaLocNo, type LocDoiTacNo,
} from "../src/shared/so-cong-no-hien-thi";

const HASH_THE_NO = "#doi-tac-no";
/** Địa chỉ của thẻ: danh sách (`null`) hoặc chi tiết một đối tác. */
export const hashTheNo = (partyId: string | null): string => (partyId === null ? HASH_THE_NO : `${HASH_THE_NO}=${encodeURIComponent(partyId)}`);
/** Mã hồ sơ trong địa chỉ `#doi-tac-no=<mã>`; null = đang ở danh sách (hoặc không phải địa chỉ của thẻ này). */
export const benTuHash = (hash: string): string | null => (hash.startsWith(`${HASH_THE_NO}=`) ? decodeURIComponent(hash.slice(HASH_THE_NO.length + 1)) : null);
export const laHashTheNo = (hash: string): boolean => hash === HASH_THE_NO || hash.startsWith(`${HASH_THE_NO}=`);

type Hang = Api.DoiTacNoHangDto;
type Don = Api.DoiTacNoDonDto;

export function ganTheNo(): { mo: (partyId: string | null) => void; boSoCu: () => void; dangMo: () => string | null } {
  const tongKhuEl = byId("dtn-tong-khu");
  const tongEl = byId("dtn-tong");
  const dsKhuEl = byId("dtn-ds-khu");
  const timEl = byId<HTMLInputElement>("dtn-tim");
  const locEl = byId("dtn-loc");
  const dsEl = byId("dtn-ds");
  const ctEl = byId("dtn-ct-khu");
  const thuTuEl = byId("dtn-thu-tu");
  thuTuEl.textContent = CAU_THU_TU_NO;

  let du: Api.DoiTacNoResponse | null = null;
  let dangTai = false;
  let loc: LocDoiTacNo = "tat_ca";
  let soHien = BEN_MOI_LAN;
  let soDonHien = DON_MOI_LAN;
  let dangChon: string | null = null;
  /** Chi tiết đang mở là do người dùng bấm ở danh sách (đã thêm một bước lịch sử) — «‹ Danh sách» lùi một bước; mở thẳng bằng địa chỉ thì thay địa chỉ tại chỗ. */
  let daThemLichSu = false;

  const hangDangLoc = (d: Api.DoiTacNoResponse): Hang[] => (loc === "khach_le" ? d.khachLe.hang : d.doiTac.filter((b) => quaLocNo(loc as Exclude<LocDoiTacNo, "khach_le">, b)));
  const timHang = (d: Api.DoiTacNoResponse, partyId: string): Hang | undefined => [...d.doiTac, ...d.khachLe.hang].find((b) => b.partyId === partyId);

  /** Ô tổng luôn là của danh sách đang xem: lọc «Khách lẻ» thì bốn ô là của khách lẻ, còn lại là của đối tác. */
  function veTong(d: Api.DoiTacNoResponse): void {
    const t = loc === "khach_le" ? d.khachLe.tong : d.tong;
    // «Quá hạn» là số DUY NHẤT được nhấn (màu cảnh báo, chỉ khi khác 0); ô «Tour Đảo cần trả lại đối tác» đứng riêng cuối dải.
    const o = (khoa: keyof typeof O_TONG_NO, so: number, cho = 0) => h("div", { "data-o-tong": khoa, "data-nhan-manh": khoa === "quaHan" && so > 0 ? "" : undefined },
      h("dt", null, O_TONG_NO[khoa]), h("dd", null, vnd(so)), cho > 0 && h("dd", { class: "o-phu", "data-khoi": "cho-xac-nhan" }, cauChoXacNhan(vnd(cho))));
    replaceChildren(tongEl, o("quaHan", t.quaHan, t.cho.quaHan), o("traSauTrongHan", t.traSauTrongHan, t.cho.traSauTrongHan), o("thanhToanNgay", t.thanhToanNgay, t.cho.thanhToanNgay), o("canTraLai", t.canTraLai));
  }

  function veLoc(d: Api.DoiTacNoResponse): void {
    replaceChildren(locEl, ...(Object.keys(NHAN_LOC_NO) as LocDoiTacNo[]).map((k) => {
      // Khách lẻ có số đếm và TỔNG RIÊNG ngay trên nút (không cộng vào bốn ô tổng của đối tác — chủ chọn câu 1, a).
      const chu = k === "khach_le"
        ? `${NHAN_LOC_NO[k]} (${d.khachLe.hang.length})${d.khachLe.no > 0 ? ` · ${vnd(d.khachLe.no)}` : ""}`
        : `${NHAN_LOC_NO[k]} (${d.doiTac.filter((b) => quaLocNo(k, b)).length})`;
      const b = h("button", { type: "button", class: "vien", "aria-pressed": String(loc === k), "data-loc-no": k }, chu);
      b.addEventListener("click", () => {
        loc = k;
        soHien = BEN_MOI_LAN;
        veTong(d);
        veLoc(d);
        veDanhSach();
        locEl.querySelector<HTMLElement>(`[data-loc-no="${k}"]`)?.focus(); // nút vừa bấm đã được vẽ lại: trả tiêu điểm về đúng nút đó
      });
      return b;
    }));
  }

  const dongCho = (so: number): Child => (so > 0 ? h("span", { class: "o-phu", "data-khoi": "cho-xac-nhan" }, cauChoXacNhan(vnd(so))) : false);
  const dongGiu = (so: number | undefined): Child => (so ? h("span", { class: "o-phu", "data-khoi": "nguoi-doi-tac-giu" }, cauNguoiDoiTacGiu(vnd(so))) : false);
  /** Huy hiệu «Quá hạn» (luôn có hình — không chỉ dựa vào màu). Bọc một lớp để huy hiệu giữ bề rộng theo chữ khi đứng trong cột chữ của dòng. */
  const huyHieuQuaHan = (chu: string): HTMLElement => h("span", null, h("span", { class: "huy-hieu", "data-tong": "do" }, icon("alertCircle", 14), chu));

  function veDanhSach(): void {
    if (!du) return;
    const tim = timEl.value.trim();
    const d = du;
    // Không đối tác nào nợ: nói đúng câu của đặc tả, kể cả khi còn khách lẻ nợ (nhóm đó nằm sau nút lọc «Khách lẻ», có số đếm ngay trên nút).
    thuTuEl.hidden = true;
    if (loc !== "khach_le" && d.doiTac.length === 0) { replaceChildren(dsEl, trangThaiHeThong("rong", { cau: CAU_KHONG_AI_NO })); return; }
    const hang = hangDangLoc(d).filter((b) => !tim || khopTen(b.ten, tim));
    if (hang.length === 0) { replaceChildren(dsEl, trangThaiHeThong("rong", { cau: tim ? `Không tìm thấy bên nào tên «${tim}».` : "Không có bên nào trong nhóm này." })); return; }
    thuTuEl.hidden = hang.length < 2;
    const hien = hang.slice(0, soHien);
    const ds = dsDong(null, ...hien.map((b) => {
      // Hàng hai cột ở mọi khổ: tên bên trái, số chính (có nhãn chiều tiền) là một cột riêng thẳng mép phải; mọi chữ khác nằm ở dòng phụ bên dưới, kín bề ngang.
      const x = hangDanhSachNo(b, loc === "can_tra_lai", vnd);
      const phu = (chu: string): HTMLElement => h("span", { class: "o-phu" }, chu);
      const nut = h("button", { type: "button", class: "dong", "data-hang-so": "", "data-doi-tac": b.partyId },
        h("strong", null, b.ten),
        h("span", { "data-so": "" }, h("span", { class: "o-phu", "data-khoi": "nhan-so" }, x.nhan), h("strong", null, vnd(x.so))), // nhãn đứng trước số trong mã để trình đọc màn hình đọc đúng chiều tiền
        h("span", { class: "dong-chu" }, b.quaHan > 0 ? huyHieuQuaHan(`${O_TONG_NO.quaHan} ${vnd(b.quaHan)}`) : false,
          // «trong đó … chờ» và ghi chú người đang giữ nói về SỐ NỢ nên đứng ngay sau dòng nói về số nợ, trước dòng «cần trả lại».
          ...x.truoc.map(phu), dongCho(b.choXacNhan), dongGiu(b.nguoiDoiTacGiu), ...x.sau.map(phu)));
      nut.addEventListener("click", () => chon(b.partyId));
      return nut;
    }));
    const con = hang.length - hien.length;
    const them = con > 0 && h("button", { type: "button", class: "nut", "data-cap": "phu" }, `Xem thêm ${Math.min(BEN_MOI_LAN, con)} bên`);
    if (them) them.addEventListener("click", () => {
      const daHien = hien.length;
      soHien += BEN_MOI_LAN;
      veDanhSach();
      dsEl.querySelectorAll<HTMLElement>("[data-doi-tac]")[daHien]?.focus(); // hàng đầu tiên vừa hiện thêm
    });
    replaceChildren(dsEl, ds, them);
  }

  /** Liên kết mở đơn (mã đơn) và nút «Mở Phiếu»: trang đơn tự bật Phiếu công nợ một lần khi mang `phieu=1` (ADR-0271 Đ2). */
  const maDon = (d: Don): HTMLElement => h("a", { href: `/order?id=${encodeURIComponent(d.orderId)}` }, d.maDon);
  const nutPhieu = (d: Don): HTMLElement => h("a", { class: "nut", "data-cap": "phu", href: `/order?phieu=1&id=${encodeURIComponent(d.orderId)}`, "data-mo-phieu": d.orderId, "aria-label": `${NUT_MO_PHIEU} ${d.maDon}` }, NUT_MO_PHIEU);
  /** Dòng phụ dưới mã đơn. `thayCot`: chữ này đã có cột riêng ở bảng rộng (từ 1040) nên bảng rộng ẩn nó đi. */
  function phuCuaDon(d: Don, thayCot: boolean): Child[] {
    const o = (chu: string, thay = false) => h("span", { class: "o-phu", "data-thay-cot": thay && thayCot ? "" : undefined }, chu);
    return [
      d.ngayDi ? o(`${TEN_SO_PHIEU.ngayDi} ${ngayDayDu(d.ngayDi)}`, true) : false,
      d.hanTra ? o(`${TEN_SO_PHIEU.hanTra} ${dateTime(d.hanTra)}`, true) : false,
      d.quaHan ? huyHieuQuaHan(O_TONG_NO.quaHan) : false,
      d.thieuMuc ? o(CHU_THIEU_MUC) : false,
    ];
  }

  /** «Đã thu» và các dòng đi kèm, đúng chữ và thứ tự của Phiếu công nợ (hoàn khách quá số đã thu; Tour Đảo đã trả lại đối tác): Tổng − Đã thu + hai dòng đó = Công nợ còn lại. */
  const dongThu = (d: Don): { nhan: string; so: number; khoa: string }[] => [...dongDaThu(d.daThu), ...(d.daTraLai ? [{ nhan: NHAN_DA_TRA_LAI, so: d.daTraLai, khoa: "da-tra-lai" }] : [])];

  function veChiTiet(): void {
    const b = du && dangChon ? timHang(du, dangChon) : undefined;
    const quay = h("button", { type: "button", class: "nut", "data-cap": "loi" }, "‹ Danh sách");
    quay.addEventListener("click", () => {
      if (daThemLichSu) history.back();
      else { history.replaceState(null, "", hashTheNo(null)); mo(null); }
    });
    const dau = (ten: string | null): Child[] => [
      h("header", { class: "khoi-dau" }, ten === null ? h("h2", { class: "visually-hidden" }, "Chi tiết") : h("h2", { tabindex: "-1", "data-ten-doi-tac": "" }, ten)),
      h("div", { class: "khoi-viec", "data-cho": "dau" }, quay),
    ];
    if (!b) {
      // Đối tác không còn trong thẻ (đã trả đủ từ lúc mở địa chỉ, hoặc mã lạ): nói rõ, không để khối trống.
      replaceChildren(ctEl, ...dau(null), trangThaiHeThong("rong", { cau: "Không có bên nào trong nhóm này." }));
      return;
    }
    const hien = b.don.slice(0, soDonHien);
    const con = b.don.length - hien.length;
    const them = con > 0 && h("button", { type: "button", class: "nut", "data-cap": "phu" }, `Xem thêm ${Math.min(DON_MOI_LAN, con)} đơn`);
    if (them) them.addEventListener("click", () => {
      const daHien = hien.length;
      soDonHien += DON_MOI_LAN;
      veChiTiet();
      [...ctEl.querySelectorAll<HTMLElement>("[data-don-no]")].filter((x) => x.getClientRects().length > 0)[daHien]?.querySelector<HTMLElement>("a")?.focus();
    });
    // Ô «Công nợ còn lại» của bảng: SỐ đứng trước để thẳng hàng với hai số cạnh nó; chữ chiều ngược và dòng khoản chờ nằm dưới con số chúng nói tới.
    const soConLai = (d: Don): Child[] => {
      const c = conLaiCuaDonNo(d.conLai);
      return [vnd(c.soTien), d.conLai < 0 ? h("span", { class: "o-phu" }, c.nhan) : false, dongCho(d.choXacNhan), dongGiu(d.nguoiDoiTacGiu)];
    };
    const bang = h("table", { class: "bang", "data-chu-phu": "xuong" },
      h("thead", null, h("tr", null,
        h("th", null, "Đơn"), h("th", { "data-cot-phu": "" }, TEN_SO_PHIEU.ngayDi), h("th", { "data-cot-phu": "" }, TEN_SO_PHIEU.hanTra),
        h("th", { "data-so": "" }, TEN_SO_PHIEU.tong), h("th", { "data-so": "" }, TEN_SO_PHIEU.daThu), h("th", { "data-so": "" }, TEN_SO_PHIEU.conLai), h("th", null, h("span", { class: "visually-hidden" }, NUT_MO_PHIEU)))),
      h("tbody", null, ...hien.map((d) => h("tr", { "data-don-no": d.orderId },
        h("td", null, maDon(d), ...phuCuaDon(d, true)),
        h("td", { "data-cot-phu": "", "data-gon": "" }, d.ngayDi ? ngayDayDu(d.ngayDi) : "—"),
        h("td", { "data-cot-phu": "", "data-gon": "" }, d.hanTra ? dateTime(d.hanTra) : "—"),
        h("td", { "data-so": "", "data-so-phieu": "tong" }, vnd(d.tong)),
        h("td", { "data-so": "", "data-so-phieu": "da-thu" }, vnd(dongThu(d)[0]!.so), ...dongThu(d).slice(1).map((x) => h("span", { class: "o-phu", "data-khoi": x.khoa }, `${x.nhan} ${vnd(x.so)}`))),
        h("td", { "data-so": "", "data-so-phieu": "con-lai" }, ...soConLai(d)),
        h("td", null, nutPhieu(d))))));
    // Khổ hẹp: mỗi đơn một dòng thẻ, «Công nợ còn lại» là số chính (đặc tả mục 2) nên in đậm; ba số cùng thứ tự với bảng và với Phiếu.
    const the = dsDong({ "data-thay-bang": "" }, ...hien.map((d) => {
      const c = conLaiCuaDonNo(d.conLai);
      return h("div", { class: "dong", "data-don-no": d.orderId, "data-nut-xuong": "" }, // khối hẹp: phần chữ kín hàng, nút «Mở Phiếu» xuống dưới
        h("div", { class: "dong-chu" },
          h("span", null, maDon(d)), ...phuCuaDon(d, false),
          cap(TEN_SO_PHIEU.tong, vnd(d.tong), { kieu: "so", thuoc: { "data-so-phieu": "tong" } }),
          ...dongThu(d).map((x) => cap(x.nhan, vnd(x.so), { kieu: "so", thuoc: { "data-so-phieu": x.khoa } })),
          cap(c.nhan, vnd(c.soTien), { kieu: "so", manh: true, thuoc: { "data-so-phieu": "con-lai" } }),
          dongCho(d.choXacNhan), dongGiu(d.nguoiDoiTacGiu)),
        nutPhieu(d));
    }));
    replaceChildren(ctEl, ...dau(b.ten),
      h("p", { class: "khoi-mo-ta", "data-khoi": "cau-hang" }, cauHangNo(b, vnd)),
      bang, the, them && h("div", { class: "khoi-viec" }, them));
  }

  function veBo(): void {
    const coCt = dangChon !== null;
    dsKhuEl.hidden = coCt;
    tongKhuEl.hidden = coCt || !du;
    ctEl.hidden = !coCt;
    if (coCt) veChiTiet();
    else veDanhSach();
  }

  async function tai(): Promise<void> {
    dangTai = true;
    replaceChildren(dangChon ? ctEl : dsEl, trangThaiHeThong("dang-tai", { khuon: dangChon ? "chi-tiet" : "danh-sach" }));
    try {
      du = await api<Api.DoiTacNoResponse>("/api/ledger/doi-tac-no");
      veTong(du);
      veLoc(du);
    } catch (err) {
      du = null;
      dangTai = false;
      // Lỗi của RIÊNG thẻ này: báo ngay trong khối đang mở, «Thử lại» chỉ tải lại thẻ (không tải lại trang — thẻ «Tiền đang giữ» giữ nguyên).
      replaceChildren(dangChon ? ctEl : dsEl, trangThaiHeThong("loi-may-chu", { loi: err instanceof ApiError ? err : null, thuLai: () => void tai() }));
      replaceChildren(locEl);
      thuTuEl.hidden = true;
      tongKhuEl.hidden = true;
      timEl.hidden = true; // chưa có gì để tìm
      return;
    }
    dangTai = false;
    timEl.hidden = false;
    veBo();
  }

  function chon(partyId: string): void {
    history.pushState({ doiTacNo: partyId }, "", hashTheNo(partyId));
    daThemLichSu = true;
    mo(partyId);
    ctEl.scrollIntoView({ block: "nearest" });
  }

  /** Chi tiết: tên đối tác. Danh sách: đúng hàng vừa rời; hàng đó không còn trên màn thì nút lọc đang chọn. */
  function datTieuDiem(vuaRoi: string | null): void {
    const hang = [...dsEl.querySelectorAll<HTMLElement>("[data-doi-tac]")].find((x) => x.dataset.doiTac === vuaRoi);
    const dich = dangChon !== null ? ctEl.querySelector<HTMLElement>("h2") : hang ?? locEl.querySelector<HTMLElement>('[aria-pressed="true"]');
    dich?.focus({ preventScroll: dangChon !== null });
  }

  /** Mở thẻ ở danh sách (`null`) hoặc ở chi tiết một đối tác. Lần đầu thì tải; đang tải thì chỉ ghi nhớ chỗ cần mở. */
  function mo(partyId: string | null): void {
    if (partyId === null) daThemLichSu = false;
    const truoc = dangChon;
    // Mở hoặc quay lại thì phần đang có tiêu điểm bị ẩn: ghi nhớ để đặt lại. Tiêu điểm đang ở nơi khác (ví dụ người dùng vừa bấm tên thẻ) thì không giành.
    const giuTieuDiem = partyId !== truoc && [dsKhuEl, ctEl].some((e) => e.contains(document.activeElement));
    if (partyId !== dangChon) soDonHien = DON_MOI_LAN;
    dangChon = partyId;
    dsKhuEl.hidden = partyId !== null;
    ctEl.hidden = partyId === null;
    if (du) {
      veBo();
      if (giuTieuDiem) datTieuDiem(truoc);
    } else if (!dangTai) void tai();
  }

  timEl.addEventListener("input", () => { soHien = BEN_MOI_LAN; veDanhSach(); });
  /** Vừa ghi tiền ở thẻ kia (nút «Công ty trả»): bỏ số đã tải để lần mở thẻ tới đọc lại từ máy chủ. */
  const boSoCu = (): void => { du = null; };
  return { mo, boSoCu, dangMo: () => dangChon };
}
