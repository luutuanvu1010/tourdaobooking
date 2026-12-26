// Trang «Sổ công nợ» — Kế toán, Toàn quyền (kế hoạch docs/superpowers/plans/2026-10-24-so-cong-no-doi-tac-ke-hoach-thi-cong.md P1; bản vẽ docs/design/so-cong-no-2026-10-25/ bản 2a).
// Chỉ đọc, trừ nút «Công ty trả» (web/cong-ty-tra.ts — ADR-0283 Đ10). Gọi hai route đọc của billing:
//   GET /api/ledger                 → SoCongNoResponse: số dư từng bên, hai ô tổng (máy chủ tính), khoản chờ xác nhận, khoản chưa rõ người thu;
//   GET /api/ledger/ben/:partyId    → SoCongNoBenResponse: từng đơn chia hai nhóm, X − Y, cờ lệch (máy chủ tính).
// Trang KHÔNG cộng trừ tiền — chỉ định dạng, lọc, xếp, đếm. Ẩn/hiện hỏi `can(staff, "ledger.view")` — cùng ô máy chủ hỏi. Chữ ở src/shared/so-cong-no-hien-thi.ts (có bài kiểm).
// Máy tính rộng: danh sách trái + ngăn chi tiết phải; điện thoại / máy tính bảng: chi tiết là «trang con» (thay danh sách, nút Quay lại, nút Back của trình duyệt cũng về).
// HAI THẺ (đặc tả docs/superpowers/specs/2026-12-24-man-tong-no-doi-tac.md, chủ duyệt 24/12/2026): «Tiền đang giữ» là toàn bộ nội dung mô tả ở trên — đọc sổ, mở trước, không đổi;
// «Đối tác nợ» đọc Phiếu công nợ từng đơn, nằm ở web/so-cong-no-the-no.ts, tải riêng lần đầu được mở. Tệp này chỉ lo dải thẻ: chọn thẻ, bàn phím, địa chỉ `#doi-tac-no`.
// Tài khoản giữ quyền Đối tác (kể cả lai) không có thẻ «Đối tác nợ» — cùng cổng với máy chủ — nên không thấy dải thẻ, màn như trước.
import { ApiError, api, type Api } from "./api";
import { can, holdsPartner } from "../src/shared/permissions";
import { CAU_CHUA_CO_DONG, NHAN_CAN_SOAT, NUT_DA_SOAT, cauTrangThaiSoat } from "../src/shared/tach-nhiem-vu";
import {
  BEN_MOI_LAN, CAU_DAN_THE, CAU_KHAC_THE, CAU_LECH, DON_MOI_LAN, NHAN_LOC, NHAN_XEP, TEN_NO_THEO_SO, TEN_NOP_TRUOC, TEN_NOP_TRUOC_NGAN, TEN_THE, cauSoDuCuaBen, cauSoDuRong, khoanSoDuCuaBen, khopTen, qua, xepBen,
  type LocSoCongNo, type TheSoCongNo, type XepSoCongNo,
} from "../src/shared/so-cong-no-hien-thi";
import { benTuHash, ganTheNo, hashTheNo, laHashTheNo } from "./so-cong-no-the-no";
import { ngayDayDu } from "../src/shared/vn-date";
import { TEN_KHOAN_NOP } from "../src/shared/cong-no-dai-ly";
import { nutCongTyTra } from "./cong-ty-tra";
import { byId, h, replaceChildren } from "./dom";
import { oMaDon } from "./o-ma-don";
import { dateTime, vnd } from "./format";
import { hienBaoNgan } from "./toast";
import { ganDaiTrangAnhEm } from "./dai-trang-anh-em";
import { homeRedirect } from "../src/shared/start-page";
import { cap, dsDong, vungPhu } from "./khung";
import { initShell } from "./shell";
import { trangThaiHeThong, trangThaiToanTrang } from "./trang-thai-he-thong";

const NHAN_PHAN_DINH = "Khoản phải nộp theo quyết định ai chịu";

const noiDungEl = byId("scn-noi-dung");
const canhBaoEl = byId("scn-canh-bao");
const tongEl = byId("scn-tong");
const tongKhuEl = byId("scn-tong-khu");
const dsKhuEl = byId("scn-ds-khu");
const ctKhuEl = byId("scn-ct-khu");
const dsEl = byId("scn-ds");
const locEl = byId("scn-loc");
const timEl = byId<HTMLInputElement>("scn-tim");
const xepEl = byId<HTMLSelectElement>("scn-xep");
const theEl = byId("scn-the");
const THE: readonly TheSoCongNo[] = ["giu", "no"];
const tabEl = { giu: byId<HTMLButtonElement>("scn-tab-giu"), no: byId<HTMLButtonElement>("scn-tab-no") };
const panelEl = { giu: byId("scn-the-giu"), no: byId("scn-the-no") };

const staff = await initShell();
ganDaiTrangAnhEm("/so-cong-no", staff); // mục gộp «Sổ công nợ & khoá sổ» (25/10): dải chuyển nhanh hai trang
const reasonOf = (err: unknown): string => (err instanceof ApiError ? err.message : "Không kết nối được máy chủ.");
// Hai cột chỉ khi vùng nội dung (main) từ 800 — đúng ngưỡng mà lưới của khung gom hai khối cạnh nhau, nên «trang con» ở khổ hẹp khớp với bố cục thật.
const mainEl = document.querySelector("main") as HTMLElement;
const beRongMain = (): number => {
  const cs = getComputedStyle(mainEl);
  return mainEl.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
};
let laRong = false; // giá trị đã thấy ở lần đo trước, chỉ để ResizeObserver biết khổ có đổi
const rong = (): boolean => beRongMain() >= 800;

if (!can(staff, "ledger.view")) {
  trangThaiToanTrang("403", { cau: "Trang Sổ công nợ chỉ Kế toán và Quản trị hệ thống xem được.", trangDau: homeRedirect(staff) ?? "/" });
} else {
  noiDungEl.hidden = false;
  // ---- Hai thẻ. Thẻ «Đối tác nợ» cùng cổng với máy chủ: ô ledger.view (đã hỏi ở trên) và không tài khoản giữ quyền Đối tác. ----
  const coTheNo = !holdsPartner(staff);
  for (const k of THE) tabEl[k].textContent = TEN_THE[k];
  byId("scn-dan-giu").textContent = CAU_DAN_THE.giu;
  byId("scn-dan-no").textContent = CAU_DAN_THE.no;
  if (coTheNo) byId("scn-khac-giu").textContent = CAU_KHAC_THE.giu; // không có thẻ kia thì không nhắc tới nó
  byId("scn-khac-no").textContent = CAU_KHAC_THE.no;
  theEl.hidden = !coTheNo;
  const theNo = coTheNo ? ganTheNo() : null;
  let theDangMo: TheSoCongNo = "giu";
  /** Hiện một thẻ (không đụng địa chỉ). Thẻ «Đối tác nợ» nhận mã hồ sơ đang mở từ địa chỉ; lần đầu được mở thì tự tải. */
  function hienThe(t: TheSoCongNo, lay = false): void {
    theDangMo = t;
    for (const k of THE) {
      const on = k === t;
      tabEl[k].setAttribute("aria-selected", String(on));
      tabEl[k].tabIndex = on ? 0 : -1;
      panelEl[k].hidden = !on;
    }
    if (t === "no") theNo?.mo(benTuHash(location.hash));
    if (lay) tabEl[t].focus();
  }
  /** Người dùng chọn thẻ: thay địa chỉ tại chỗ (không thêm bước lịch sử cho việc đổi thẻ). Quay lại thẻ «Đối tác nợ» thì mở đúng đối tác đang xem dở; bấm thẻ lúc đang ở chi tiết của chính nó thì về danh sách. Về «Tiền đang giữ» thì bỏ `#…` của thẻ kia; bên đang mở ở thẻ này giữ nguyên. */
  function chonThe(t: TheSoCongNo, lay = false): void {
    if (t === theDangMo && !(t === "no" && benTuHash(location.hash))) { if (lay) tabEl[t].focus(); return; }
    history.replaceState(null, "", t === "no" ? hashTheNo(t === theDangMo ? null : theNo?.dangMo() ?? null) : dangChon ? `#ben=${encodeURIComponent(dangChon)}` : location.pathname + location.search);
    hienThe(t, lay);
  }
  THE.forEach((k, i) => {
    tabEl[k].addEventListener("click", () => chonThe(k));
    tabEl[k].addEventListener("keydown", (e) => {
      const toi = e.key === "ArrowRight" ? (i + 1) % THE.length : e.key === "ArrowLeft" ? (i - 1 + THE.length) % THE.length : e.key === "Home" ? 0 : e.key === "End" ? THE.length - 1 : -1;
      if (toi < 0) return;
      e.preventDefault();
      chonThe(THE[toi]!, true);
    });
  });
  let so: Api.SoCongNoResponse | null = null;
  let loc: LocSoCongNo = "tat_ca";
  let xep: XepSoCongNo = "so_tien";
  let soBenHien = BEN_MOI_LAN;
  let dangChon: string | null = null;
  let ct: Api.SoCongNoBenResponse | null = null;
  let ctLoi: string | null = null;
  // Luật khung 30/10 [8]: màn rộng tự mở bên đầu danh sách (trước: ngăn chi tiết trống chiếm nửa màn). Cờ này nhớ «máy tự chọn» để khi thu về khổ hẹp
  // thì trả lại danh sách, không bày «trang con» mà người dùng chưa bấm.
  let tuDongChon = false;
  // ADR-0187 Đ3 mức (a): bộ lọc «Cần người thứ hai soát» — dòng tiền do CHÍNH người lập đơn ghi; Kế toán KHÁC / Toàn quyền bấm «Đã soát». Chỉ người có ô ledger.view,
  // không Đối tác (cùng cổng với máy chủ). `cheDoSoat` thay danh sách bên bằng danh sách dòng; `#tu-ghi` mở thẳng từ thẻ Trang chủ.
  const soatDuoc = !holdsPartner(staff);
  let cheDoSoat = soatDuoc && location.hash === "#tu-ghi";
  let tuGhi: Api.TuGhiListResponse | null = null;
  let tuGhiLoi: string | null = null;
  const soDonHien = { dangGiu: DON_MOI_LAN, congTyNo: DON_MOI_LAN, khoanPhanDinh: DON_MOI_LAN, nopTruoc: DON_MOI_LAN, noTheoSo: DON_MOI_LAN };

  for (const k of Object.keys(NHAN_XEP) as XepSoCongNo[]) xepEl.append(h("option", { value: k }, NHAN_XEP[k]));
  xepEl.addEventListener("change", () => { xep = xepEl.value as XepSoCongNo; soBenHien = BEN_MOI_LAN; veDanhSach(); });
  timEl.addEventListener("input", () => { soBenHien = BEN_MOI_LAN; veDanhSach(); });

  function veCanhBao(s: Api.SoCongNoResponse): void {
    const phan = [s.choXacNhan.length > 0 && `${s.choXacNhan.length} khoản chờ xác nhận`, s.chuaRo.length > 0 && `${s.chuaRo.length} khoản chưa rõ người thu tiền`].filter(Boolean);
    replaceChildren(canhBaoEl, phan.length > 0 && h("a", { class: "alert warn scn-canh-bao", href: "/" }, `${phan.join(" · ")} — xử lý ở Trang chủ ›`));
  }

  // ADR-0182 phần B (Đ2 mục 4, 8): khoản nộp của đại lý đang chờ — Kế toán mở đơn để đối chiếu và xác nhận / từ chối trên phiếu công nợ (cạnh khoản «Công ty thu» chờ của cùng đơn).
  // Ô `dai-ly.nop.xem`, không tài khoản giữ quyền Đối tác — cùng cổng máy chủ. Không có khoản chờ thì không hiện gì.
  const nopEl = h("section", { class: "khoi", "data-khoi": "khoan-nop-cho", hidden: true });
  canhBaoEl.after(nopEl);
  async function taiNopCho(): Promise<void> {
    if (!can(staff, "dai-ly.nop.xem") || holdsPartner(staff)) return;
    try {
      const { ds } = await api<Api.KhoanNopChoResponse>("/api/ledger/khoan-nop-cho");
      nopEl.hidden = ds.length === 0;
      replaceChildren(
        nopEl,
        h("header", { class: "khoi-dau" }, h("h2", null, `${TEN_KHOAN_NOP} chờ xác nhận (${ds.length})`)),
        dsDong(null, ...ds.map((k) => h(
          "div",
          { class: "dong", "data-khoan-nop": k.id },
          h(
            "span",
            { class: "dong-chu" },
            h("span", null, oMaDon(k), ` · ${k.daiLy}`), // ADR-0238: đơn ở Thùng rác ⇒ «mã · Đơn đã xoá», không liên kết
            cap(`Chuyển ngày ${ngayDayDu(k.ngayChuyen)}`, vnd(k.soTien), { kieu: "so" }),
            k.coCongTyCho ? h("span", { class: "o-phu" }, "Đơn còn khoản «Công ty thu» chờ đối chiếu") : null,
          ),
        ))),
      );
    } catch (err) {
      nopEl.hidden = false;
      replaceChildren(nopEl, h("p", { class: "alert", role: "alert" }, `Không tải được khoản nộp chờ: ${reasonOf(err)}`));
    }
  }
  void taiNopCho();

  function veTong(s: Api.SoCongNoResponse): void {
    const o = (nhan: string, so: string) => h("div", null, h("dt", null, nhan), h("dd", null, so));
    replaceChildren(tongEl, o("Các bên đang giữ", vnd(s.tongDangGiu)), o("Công ty đang nợ", vnd(s.tongCongTyNo)),
      ...(s.tongNoTheoSo > 0 ? [o(TEN_NO_THEO_SO, vnd(s.tongNoTheoSo))] : []), // ADR-0283 Đ11: chỉ khi có đơn luật sổ mới còn nợ
      // ADR-0281 Đ3 mục 2: tiền đối tác nộp trước khi chốt bước không cộng vào «Công ty đang nợ» — ô riêng, chỉ hiện khi khác 0.
      ...(s.tongNopTruoc > 0 ? [o(TEN_NOP_TRUOC, vnd(s.tongNopTruoc))] : []), ...(s.tongPhanDinh > 0 ? [o(NHAN_PHAN_DINH, vnd(s.tongPhanDinh))] : []), o("Số bên", String(s.soDu.length)));
  }

  function veLoc(s: Api.SoCongNoResponse): void {
    const nutSoat = soatDuoc && h("button", { type: "button", class: "vien", "aria-pressed": String(cheDoSoat), "data-loc": "tu-ghi" }, `${NHAN_CAN_SOAT} (${tuGhi ? tuGhi.soChuaSoat : "…"})`);
    if (nutSoat) nutSoat.addEventListener("click", () => { cheDoSoat = true; veLoc(s); veDanhSach(); });
    replaceChildren(locEl, ...(Object.keys(NHAN_LOC) as LocSoCongNo[]).filter((k) => k !== "no_theo_so" || s.tongNoTheoSo > 0).map((k) => {
      const dem = s.soDu.filter((b) => qua(k, b.dangGiu, b.nopTruoc, b.soMoi)).length;
      const b = h("button", { type: "button", class: "vien", "aria-pressed": String(!cheDoSoat && loc === k) }, `${NHAN_LOC[k]} (${dem})`);
      b.addEventListener("click", () => { loc = k; cheDoSoat = false; soBenHien = BEN_MOI_LAN; veLoc(s); veDanhSach(); });
      return b;
    }), nutSoat);
  }

  async function taiTuGhi(): Promise<void> {
    try {
      tuGhi = await api<Api.TuGhiListResponse>("/api/ledger/tu-ghi");
      tuGhiLoi = null;
    } catch (err) {
      tuGhiLoi = reasonOf(err);
    }
    if (so) veLoc(so);
    if (cheDoSoat) veSoat();
  }

  /** Danh sách dòng «tự ghi đơn mình lập»: chưa soát trước, rồi đã soát 30 ngày gần nhất. Nút «Đã soát» chỉ cho người có ô ledger.write và KHÁC người ghi (máy chủ kiểm lại: 403 tu_soat). */
  function veSoat(): void {
    if (!tuGhi) { replaceChildren(dsEl, tuGhiLoi ? h("div", { class: "alert", role: "alert" }, `Không tải được danh sách: ${tuGhiLoi}`) : trangThaiHeThong("dang-tai", { khuon: "danh-sach" })); return; }
    if (tuGhi.dong.length === 0) { replaceChildren(dsEl, trangThaiHeThong("rong", { cau: CAU_CHUA_CO_DONG })); return; }
    replaceChildren(dsEl, dsDong(null, ...tuGhi.dong.map((d) => {
      const nut = can(staff, "ledger.write") && d.nguoiSoat === null && d.nguoiGhiId !== staff.id
        && h("button", { type: "button", class: "nut", "data-cap": "phu", "data-soat": d.auditId }, NUT_DA_SOAT);
      if (nut) nut.addEventListener("click", () => void daSoat(d.auditId, nut));
      return h("div", { class: "dong", "data-trang-thai": d.nguoiSoat ? "da-soat" : "chua-soat" },
        h("span", { class: "dong-chu" },
          h("span", null, oMaDon(d), " · ", d.hanhDong),
          h("span", { class: "o-phu" }, `${d.nguoiGhi} ghi lúc ${dateTime(d.luc)}`),
          h("span", { class: "o-phu" }, cauTrangThaiSoat(d, dateTime))),
        nut);
    })));
  }

  async function daSoat(auditId: string, nut: HTMLButtonElement): Promise<void> {
    nut.disabled = true;
    try {
      await api(`/api/ledger/tu-ghi/${encodeURIComponent(auditId)}/da-soat`, { method: "POST", body: {} });
      hienBaoNgan("Đã ghi nhận bạn soát dòng này.", { tong: "la" });
    } catch (err) {
      hienBaoNgan(reasonOf(err), { tong: "do" });
    }
    await taiTuGhi();
  }

  function veDanhSach(): void {
    if (cheDoSoat) { veSoat(); return; }
    if (!so) return;
    const tim = timEl.value;
    const loc2 = xepBen(so.soDu.filter((b) => qua(loc, b.dangGiu, b.nopTruoc, b.soMoi) && (!tim.trim() || khopTen(b.ten, tim))), xep);
    if (so.soDu.length === 0) { replaceChildren(dsEl, trangThaiHeThong("rong", { cau: "Chưa bên nào có số dư với công ty." })); return; }
    if (loc2.length === 0) { replaceChildren(dsEl, trangThaiHeThong("rong", { cau: tim.trim() ? `Không tìm thấy bên nào tên «${tim.trim()}».` : "Không có bên nào trong nhóm này." })); return; }
    const hien = loc2.slice(0, soBenHien);
    const ul = dsDong(null, ...hien.map((b) => {
      // Mỗi bên một dòng bấm được (nút giữ data-ben); `scn-ben` chỉ còn lo nền nút và dấu «đang chọn» (khung chưa có).
      const nut = h("button", { type: "button", class: "dong scn-ben", "aria-current": String(b.partyId === dangChon), "data-ben": b.partyId },
        h("span", { class: "dong-chu" },
          h("strong", null, b.ten),
          b.khoanPhanDinh ? h("span", { class: "o-phu", "data-khoi": "khoan-phan-dinh" }, `${NHAN_PHAN_DINH}: ${vnd(b.khoanPhanDinh)}`) : false),
        b.soMoi ? dongSoDu(b) : h("span", null, cauSoDuCuaBen({ soDu: b.dangGiu, nopTruoc: b.nopTruoc }, vnd)));
      nut.addEventListener("click", () => void chon(b.partyId));
      return nut;
    }));
    const con = loc2.length - hien.length;
    const them = con > 0 && h("button", { type: "button", class: "nut", "data-cap": "phu" }, `Xem thêm ${Math.min(BEN_MOI_LAN, con)} bên`);
    if (them) them.addEventListener("click", () => { soBenHien += BEN_MOI_LAN; veDanhSach(); });
    replaceChildren(dsEl, ul, them);
  }

  /** Bên có đơn theo cách ghi sổ mới: mỗi khoản một dòng, số canh phải (câu một dòng dài quá thì «₫» rớt dòng). */
  const dongSoDu = (b: Parameters<typeof khoanSoDuCuaBen>[0], thuoc: Record<string, string> = {}): HTMLElement =>
    h("div", { ...thuoc, class: "dong-chu" }, ...khoanSoDuCuaBen(b).map((k) => cap(k.nhan, vnd(k.so), { kieu: "so" })));

  function nhom(tieuDe: string, khoa: "dangGiu" | "congTyNo" | "khoanPhanDinh" | "nopTruoc" | "noTheoSo", n: Api.SoCongNoBenResponse["dangGiu"]): HTMLElement | false {
    if (n.don.length === 0) return false;
    const hien = n.don.slice(0, soDonHien[khoa]);
    const con = n.don.length - hien.length;
    const them = con > 0 && h("button", { type: "button", class: "nut", "data-cap": "phu" }, `Xem thêm ${Math.min(DON_MOI_LAN, con)} đơn`);
    if (them) them.addEventListener("click", () => { soDonHien[khoa] += DON_MOI_LAN; veChiTiet(); });
    return h("div", { class: "muc-con", "data-nhom": khoa },
      cap(`${tieuDe} · ${n.don.length} đơn`, vnd(n.tong), { kieu: "so" }),
      dsDong(null, ...hien.map((d) => h("div", { class: "dong" },
        h("span", { class: "dong-chu" },
          h("span", null, d.orderId ? h("a", { href: `/order?id=${encodeURIComponent(d.orderId)}` }, d.maDon ?? "—") : (d.maDon ?? "—")),
          d.daHuy ? h("span", { class: "huy-hieu", "data-tong": "do" }, d.trangThai) : h("span", { class: "o-phu" }, d.trangThai),
          cap(`Phát sinh ${ngayDayDu(d.ngayGanNhat)}`, vnd(d.soTien), { kieu: "so" })),
        ct && nutCongTyTra({ staff, ben: ct, don: d, xong: () => void taiLai() })))),
      them);
  }

  function veChiTiet(): void {
    const quay = !rong() && h("button", { type: "button", class: "nut", "data-cap": "loi" }, "‹ Danh sách");
    if (quay) quay.addEventListener("click", () => history.back());
    const dau = (ten: string | null): (HTMLElement | false)[] => [
      h("header", { class: "khoi-dau" }, ten === null ? h("h2", { class: "visually-hidden" }, "Chi tiết") : h("h2", null, ten)),
      quay && h("div", { class: "khoi-viec", "data-cho": "dau" }, quay),
    ];
    if (!dangChon) {
      replaceChildren(ctKhuEl, trangThaiHeThong("rong", { cau: "Chọn một bên ở danh sách để xem từng đơn." }));
      return;
    }
    if (ctLoi) { replaceChildren(ctKhuEl, ...dau(null), h("div", { class: "alert", role: "alert" }, ctLoi)); return; }
    if (!ct || ct.partyId !== dangChon) { replaceChildren(ctKhuEl, ...dau(null), trangThaiHeThong("dang-tai", { khuon: "chi-tiet" })); return; }
    const c = ct;
    const lech = c.lech !== 0;
    replaceChildren(ctKhuEl,
      ...dau(c.ten),
      c.soMoi ? dongSoDu({ nopTruoc: c.nopTruoc.tong, soMoi: c.soMoi }, { "data-khoi": "cau-so-du" }) : h("p", { "data-khoi": "cau-so-du" }, cauSoDuCuaBen({ soDu: c.conLai, nopTruoc: c.nopTruoc.tong }, vnd)),
      lech && h("div", { class: "alert scn-lech", role: "alert" }, CAU_LECH(vnd(Math.abs(c.lech)))),
      nhom("Bên này đang giữ", "dangGiu", c.dangGiu),
      nhom("Công ty nợ bên này", "congTyNo", c.congTyNo),
      nhom(TEN_NO_THEO_SO, "noTheoSo", c.noTheoSo),
      nhom(TEN_NOP_TRUOC, "nopTruoc", c.nopTruoc),
      nhom(NHAN_PHAN_DINH, "khoanPhanDinh", c.khoanPhanDinh),
      vungPhu(null,
        cap("Đang giữ", vnd(c.dangGiu.tong), { kieu: "so" }),
        cap("Công ty nợ", vnd(c.congTyNo.tong), { kieu: "so" }),
        c.noTheoSo.tong > 0 ? cap(TEN_NO_THEO_SO, vnd(c.noTheoSo.tong), { kieu: "so" }) : false,
        c.khoanPhanDinh.tong > 0 ? cap(NHAN_PHAN_DINH, vnd(c.khoanPhanDinh.tong), { kieu: "so" }) : false,
        // Chủ chọn 22/12/2026 «Số dư còn lại»: hai dòng tổng theo số dư còn lại (máy chủ gửi `congConLai`, `conLai`); khoản nộp trước không phải tiền công ty nợ nên không
        // nằm trong hai dòng này — dòng «Nộp trước» đứng riêng sau cùng (ADR-0281 Đ3 mục 2). Cờ «lệch» vẫn do máy chủ so với sổ.
        c.soMoi ? false : cap("Cộng các đơn", vnd(c.congConLai), { kieu: "so" }),
        c.soMoi && !lech ? false : lech ? cap("Số dư sổ", `${vnd(c.conLai)} — lệch ${vnd(Math.abs(c.lech))}`, { manh: true }) : cap("= Số dư", `${vnd(c.conLai)} ✓ Khớp`, { manh: true }),
        c.nopTruoc.tong > 0 ? cap(TEN_NOP_TRUOC_NGAN, vnd(c.nopTruoc.tong), { kieu: "so", thuoc: { "data-khoi": "cong-nop-truoc" } }) : false,
        c.soMoi && !lech ? h("p", { class: "muted", "data-khoi": "so-du-rong" }, cauSoDuRong(c.ten, c.conLai, c.nopTruoc.tong > 0, vnd)) : false),
    );
  }

  function veBo(): void {
    const coCt = dangChon !== null;
    // Hẹp: chi tiết là «trang con» — ẩn danh sách, ba ô tổng và dòng cảnh báo; rộng: hai cột cùng lúc.
    dsKhuEl.hidden = !rong() && coCt;
    tongKhuEl.hidden = !rong() && coCt;
    canhBaoEl.hidden = !rong() && coCt;
    ctKhuEl.hidden = !rong() && !coCt;
    veChiTiet();
    veDanhSach();
  }

  async function chon(partyId: string, tuLichSu = false): Promise<void> {
    tuDongChon = false;
    dangChon = partyId;
    ct = null;
    ctLoi = null;
    soDonHien.dangGiu = DON_MOI_LAN;
    soDonHien.khoanPhanDinh = DON_MOI_LAN;
    soDonHien.congTyNo = DON_MOI_LAN;
    soDonHien.nopTruoc = DON_MOI_LAN;
    soDonHien.noTheoSo = DON_MOI_LAN;
    if (!tuLichSu) history.pushState({ ben: partyId }, "", `#ben=${encodeURIComponent(partyId)}`);
    veBo();
    try {
      const r = await api<Api.SoCongNoBenResponse>(`/api/ledger/ben/${encodeURIComponent(partyId)}`);
      if (dangChon === partyId) ct = r;
    } catch (err) {
      if (dangChon === partyId) ctLoi = reasonOf(err);
    }
    veChiTiet();
    if (!rong()) ctKhuEl.scrollIntoView({ block: "start" });
  }

  /** Sau khi ghi «Công ty trả»: đọc lại cả danh sách lẫn chi tiết (bên hết số dư thì rời danh sách). Lỗi đọc lại không che câu «đã ghi». */
  async function taiLai(): Promise<void> {
    const ben = dangChon;
    theNo?.boSoCu(); // thẻ «Đối tác nợ» đọc lại ở lần mở tới
    try {
      so = await api<Api.SoCongNoResponse>("/api/ledger");
      veCanhBao(so); veTong(so); veLoc(so); veDanhSach();
      if (ben && dangChon === ben) { const r = await api<Api.SoCongNoBenResponse>(`/api/ledger/ben/${encodeURIComponent(ben)}`); if (dangChon === ben) ct = r; }
    } catch (err) {
      ctLoi = reasonOf(err);
    }
    veChiTiet();
  }

  const tuHash = (): string | null => {
    const m = /^#ben=(.+)$/.exec(location.hash);
    return m ? decodeURIComponent(m[1]!) : null;
  };
  window.addEventListener("popstate", () => {
    // Địa chỉ của thẻ «Đối tác nợ» (`#doi-tac-no`, `#doi-tac-no=<mã>`): chỉ đổi thẻ, không đụng trạng thái của thẻ này.
    if (coTheNo && laHashTheNo(location.hash)) { hienThe("no"); return; }
    if (theDangMo !== "giu") hienThe("giu");
    if (soatDuoc && location.hash === "#tu-ghi") { cheDoSoat = true; if (so) veLoc(so); veDanhSach(); return; }
    const p = tuHash();
    if (p) void chon(p, true);
    else { dangChon = null; ct = null; veBo(); }
  });
  laRong = rong();
  new ResizeObserver(() => {
    if (beRongMain() <= 0) return; // khung tạm có bề rộng 0 (chụp cả trang, thẻ ẩn): không coi là đổi khổ, khỏi bỏ mất bên đang mở
    const moi = rong();
    if (moi === laRong) return;
    laRong = moi;
    if (tuDongChon && !rong() && !tuHash()) { dangChon = null; ct = null; tuDongChon = false; }
    veBo();
  }).observe(mainEl);

  // Mở thẳng thẻ «Đối tác nợ» bằng địa chỉ: hiện thẻ đó NGAY (nó tự tải), không chờ thẻ «Tiền đang giữ» tải xong — hai thẻ tải độc lập.
  if (coTheNo && laHashTheNo(location.hash)) hienThe("no");
  replaceChildren(dsEl, trangThaiHeThong("dang-tai", { khuon: "danh-sach" }));
  try {
    so = await api<Api.SoCongNoResponse>("/api/ledger");
    veCanhBao(so);
    veTong(so);
    veLoc(so);
    if (soatDuoc) void taiTuGhi(); // số cho chip «Cần người thứ hai soát» (và danh sách khi mở bằng #tu-ghi)
  } catch (err) {
    replaceChildren(dsEl, trangThaiHeThong("loi-may-chu", { loi: err instanceof ApiError ? err : null, thuLai: () => location.reload() }));
  }
  const dau = tuHash();
  const dauDanhSach = so && rong() ? xepBen(so.soDu.filter((b) => qua(loc, b.dangGiu, b.nopTruoc, b.soMoi)), xep)[0] : undefined;
  if (dau) void chon(dau, true);
  else if (dauDanhSach) {
    void chon(dauDanhSach.partyId, true);
    tuDongChon = true;
  } else veBo();
}
