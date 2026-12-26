// Màn «Hồ sơ tổ chức» của NGƯỜI QUẢN LÝ tổ chức (ADR-0213 Đ2, Đ5, Đ6; mốc B1 Task 14): ai là người quản lý, thành viên, gửi yêu cầu «Chuyển quyền quản lý» (chỉ gửi — văn phòng quyết, Đ6),
// gỡ thành viên, cấp độ đại lý của tổ chức (chỉ đọc) và công nợ Trả sau của tổ chức. Mở bằng `/to-chuc?id=<mã hồ sơ tổ chức>` từ trang Tôi.
//   GET /api/to-chuc/:id · GET /api/pricing/cap-cua-to-chuc/:id · GET /api/tra-sau/cua-toi (phần `toChuc`) · POST /api/to-chuc/:id/{yeu-cau-chuyen, go-thanh-vien}
//   Task 18 (1a): GET /api/to-chuc/:id/nhap-thanh-vien — «Nháp chờ»: nháp của thành viên người quản lý được mở (máy chủ quyết theo chế độ, ADR-0213 Đ8)
//   B2 (Task 17): POST /api/to-chuc/:id/loi-moi (mã hiện MỘT lần, chỉ trong trang — không lưu ở máy) · POST /api/to-chuc/:id/loi-moi/:mid/huy · PUT /api/to-chuc/:id/che-do
// Màn chỉ ẩn / hiện; máy chủ kiểm lại vai người quản lý có hiệu lực ở mọi lời gọi. Số nợ và hạn do máy chủ tính, giờ theo giờ Việt Nam. Không innerHTML; dựng bằng h().
import { ApiError, api, type Api } from "./api";
import { hoiXacNhan } from "./bang-truot";
import { byId, h, replaceChildren } from "./dom";
import { initShell, showError } from "./shell";
import { trangThaiToanTrang } from "./trang-thai-he-thong";
import { CAU_TO_CHUC_CHUA_TRA_SAU, CAU_TO_CHUC_HET_DON_TRA_SAU } from "../src/shared/cong-no-cua-toi-hien-thi";
import { cauDangNo, cauDonNo, cauGio } from "../src/shared/han-muc-tra-sau-hien-thi";
import { holdsPartner } from "../src/shared/permissions";
import { dongTien } from "../src/shared/tra-sau";
import { ngayVN } from "../src/shared/giay-to-hien-thi";
import { ngayDayDu, vnDateTimeText, vnToday } from "../src/shared/vn-date";
import { NHAN_CHE_DO_THANH_VIEN } from "../src/shared/to-chuc";

const errorEl = byId("error");
const okEl = byId("ok");
const khungEl = byId("tc-khung");
const lyDoLoi = (e: unknown): string => (e instanceof ApiError ? e.message : "Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.");
const hienLoi = (cau: string | null): void => { showError(errorEl, cau); if (cau) errorEl.scrollIntoView({ block: "nearest" }); };
const hienOk = (cau: string | null): void => { okEl.hidden = cau === null; okEl.textContent = cau ?? ""; };

const staff = await initShell();
const id = new URLSearchParams(location.search).get("id") ?? "";

/** Lệnh ghi: khoá nút trong lúc gửi; xong thì báo và nạp lại (người quản lý / thành viên đổi thì màn phải theo kịp). */
async function lenh(nut: HTMLButtonElement, viec: () => Promise<string>): Promise<void> {
  nut.disabled = true;
  hienLoi(null);
  hienOk(null);
  try {
    const cau = await viec();
    await nap();
    hienOk(cau);
  } catch (e) {
    hienLoi(lyDoLoi(e));
    nut.disabled = false;
  }
}

function veThanhVien(t: Api.ToChucDto): void {
  const dangCho = t.yeuCauChuyen[0] ?? null;
  const ds = t.thanhVien.length === 0
    ? [h("p", { class: "muted" }, "Tổ chức chưa có thành viên nào.")]
    : t.thanhVien.map((tv) => {
        const nutChuyen = h("button", { type: "button", class: "nut", "data-cap": "phu", "data-chuyen": tv.partyId }, "Chuyển quyền quản lý") as HTMLButtonElement;
        nutChuyen.disabled = dangCho !== null;
        nutChuyen.addEventListener("click", () => void (async () => {
          const dongY = await hoiXacNhan({
            tieuDe: "Chuyển quyền quản lý",
            hauQua: `Tour Đảo sẽ xem yêu cầu và quyết định. Nếu được duyệt, ${tv.ten} làm người quản lý; văn phòng sẽ xem và quyết định bạn còn là thành viên hay không.`,
            nhanNguyHiem: "Chuyển quyền quản lý", nhanGiu: "Thôi", opener: nutChuyen,
          });
          if (!dongY) return;
          await lenh(nutChuyen, async () => { await api(`/api/to-chuc/${encodeURIComponent(id)}/yeu-cau-chuyen`, { method: "POST", body: { personPartyId: tv.partyId } }); return `Đã gửi yêu cầu chuyển quyền quản lý cho ${tv.ten}. Tour Đảo sẽ xử lý.`; });
        })());
        const nutGo = h("button", { type: "button", class: "nut", "data-cap": "nguy-hiem", "data-go": tv.partyId }, "Gỡ thành viên") as HTMLButtonElement;
        nutGo.addEventListener("click", () => void (async () => {
          const dongY = await hoiXacNhan({ tieuDe: "Gỡ thành viên", hauQua: `${tv.ten} sẽ không còn là thành viên của tổ chức và không đặt đơn thay mặt tổ chức được nữa.`, nhanNguyHiem: "Gỡ thành viên", nhanGiu: "Thôi", opener: nutGo });
          if (!dongY) return;
          await lenh(nutGo, async () => { await api(`/api/to-chuc/${encodeURIComponent(id)}/go-thanh-vien`, { method: "POST", body: { personPartyId: tv.partyId } }); return `Đã gỡ ${tv.ten} khỏi tổ chức.`; });
        })());
        return h("div", { class: "dong tc-dong", "data-thanh-vien": tv.partyId }, h("span", { class: "tc-dong-ten" }, tv.ten, " ", h("span", { class: "muted" }, `từ ${ngayVN(tv.tuNgay)}`)), nutChuyen, nutGo);
      });
  replaceChildren(byId("tc-tv"), ...ds,
    dangCho ? h("p", { class: "muted", id: "tc-yeu-cau" }, `Đang chờ Tour Đảo xử lý yêu cầu chuyển quyền quản lý cho ${dangCho.nguoiDeXuat.ten} (gửi ${vnDateTimeText(dangCho.luc)}).`) : null);
}

/** Ngày Việt Nam (dd/mm/yyyy) của một mốc ISO. */
const ngayCua = (iso: string): string => ngayDayDu(vnToday(new Date(iso)));
const NHAN_TRANG_THAI_LOI_MOI = { MO: "Chưa dùng", GIU_CHO_PHIEU: "Đang chờ phiếu đăng ký được duyệt" } as const;

/** Mã vừa tạo: chỉ nằm trong khối này của trang (không localStorage, không địa chỉ); tải lại trang là mất — người mời huỷ và tạo lời mời mới nếu quên mã. */
function hienMa(cau: string | null, ma?: string): void {
  const el = byId("tc-ma");
  el.hidden = cau === null;
  replaceChildren(el, ...(cau === null ? [] : [h("p", { class: "alert ok" }, cau), ma ? h("p", { class: "tc-ma" }, h("strong", null, ma)) : null]));
}

function veLoiMoi(t: Api.ToChucDto): void {
  const oSo = h("input", { type: "tel", class: "o", id: "tc-moi-so", inputmode: "tel", autocomplete: "off", "aria-describedby": "tc-moi-goi-y" }) as HTMLInputElement;
  const nutTao = h("button", { type: "button", class: "nut", "data-cap": "chinh", id: "tc-moi-tao" }, "Tạo lời mời") as HTMLButtonElement;
  nutTao.addEventListener("click", () => void (async () => {
    hienLoi(null); hienOk(null); hienMa(null);
    if (oSo.value.trim() === "") { hienLoi("Hãy nhập số điện thoại của người được mời."); oSo.focus(); return; }
    nutTao.disabled = true;
    try {
      const r = await api<Partial<Api.TaoLoiMoiResponse>>(`/api/to-chuc/${encodeURIComponent(id)}/loi-moi`, { method: "POST", body: { soDienThoai: oSo.value.trim() } });
      oSo.value = "";
      await nap();
      // Lớp chống ghi trùng chỉ lưu địa chỉ trả về: bấm lại cùng lượt thì máy chủ KHÔNG trả lại mã — nói rõ cách làm tiếp, không đoán mã.
      if (r.loiMoi?.ma && r.message) hienMa(r.message, r.loiMoi.ma);
      else hienMa("Lời mời đã được tạo ở lần bấm trước nhưng mã không hiện lại được. Hãy huỷ lời mời đó ở danh sách dưới rồi tạo lời mời mới.");
      byId("tc-ma").scrollIntoView({ block: "nearest" });
    } catch (e) {
      hienLoi(lyDoLoi(e));
    } finally {
      nutTao.disabled = false;
    }
  })());
  const ds = t.loiMoi ?? [];
  replaceChildren(byId("tc-lm"),
    h("div", { class: "truong" }, h("label", { for: "tc-moi-so" }, "Số điện thoại người được mời"), oSo,
      h("div", { class: "truong-goi-y", id: "tc-moi-goi-y" }, "Nền tảng tạo một mã dùng một lần, hạn 7 ngày. Bạn tự gửi mã cho người được mời; mã chỉ hiện một lần.")),
    h("div", { class: "thanh-nut" }, nutTao),
    h("h3", null, "Lời mời chưa dùng"),
    ds.length === 0
      ? h("p", { class: "muted", id: "tc-lm-rong" }, "Không có lời mời nào đang chờ.")
      : h("ul", { class: "tc-lm-ds" }, ...ds.map((lm) => {
          const nutHuy = h("button", { type: "button", class: "nut", "data-cap": "loi", "data-huy-loi-moi": lm.id }, "Huỷ lời mời") as HTMLButtonElement;
          nutHuy.addEventListener("click", () => void (async () => {
            const dongY = await hoiXacNhan({ tieuDe: "Huỷ lời mời", hauQua: "Mã của lời mời này sẽ không dùng được nữa. Nếu người được mời đang chờ duyệt phiếu đăng ký, phiếu vẫn đi tiếp nhưng không vào tổ chức.", nhanNguyHiem: "Huỷ lời mời", nhanGiu: "Thôi", opener: nutHuy });
            if (!dongY) return;
            hienMa(null);
            await lenh(nutHuy, async () => { await api(`/api/to-chuc/${encodeURIComponent(id)}/loi-moi/${encodeURIComponent(lm.id)}/huy`, { method: "POST", body: {} }); return "Đã huỷ lời mời."; });
          })());
          return h("li", { class: "dong tc-dong", "data-loi-moi": lm.id },
            h("span", { class: "tc-dong-ten" }, `Tạo lúc ${vnDateTimeText(lm.taoLuc)}`, " ", h("span", { class: "muted" }, `${NHAN_TRANG_THAI_LOI_MOI[lm.trangThai]} · dùng được tới ${ngayCua(lm.hetHan)}`)), nutHuy);
        })));
}

/** Chế độ thành viên (Đ8.2, Đ8.3): người quản lý có hiệu lực đặt; đổi chế độ không đổi nháp đang chờ. */
function veCheDo(t: Api.ToChucDto): void {
  const hienTai = t.cheDo ?? "SOAN_VA_GUI";
  const chon = (["SOAN_VA_GUI", "CHI_SOAN"] as const).map((ma) => {
    const o = h("input", { type: "radio", class: "o-tick", name: "tc-che-do", value: ma, checked: ma === hienTai }) as HTMLInputElement;
    return { ma, o, nhan: h("label", { class: "check" }, o, h("span", null, NHAN_CHE_DO_THANH_VIEN[ma])) };
  });
  const nutLuu = h("button", { type: "button", class: "nut", "data-cap": "phu", id: "tc-che-do-luu" }, "Lưu chế độ") as HTMLButtonElement;
  nutLuu.addEventListener("click", () => void (async () => {
    const ma = chon.find((c) => c.o.checked)?.ma ?? hienTai;
    if (ma === hienTai) { hienOk("Chế độ không đổi."); return; }
    await lenh(nutLuu, async () => { await api(`/api/to-chuc/${encodeURIComponent(id)}/che-do`, { method: "PUT", body: { cheDo: ma } }); return `Đã đổi chế độ thành viên: ${NHAN_CHE_DO_THANH_VIEN[ma]}.`; });
  })());
  replaceChildren(byId("tc-cd"),
    h("fieldset", { class: "tc-che-do" }, h("legend", null, `Đang dùng: ${NHAN_CHE_DO_THANH_VIEN[hienTai]}`), ...chon.map((c) => c.nhan)),
    h("p", { class: "muted" }, "Soạn và gửi: thành viên bấm «Gửi người quản lý xác nhận», bạn nhận tin ở hộp thư rồi mở đơn để gửi lên Tour Đảo hoặc trả lại. Chỉ soạn: bạn tự mở nháp của thành viên. Đổi chế độ không đổi các nháp đang chờ."),
    h("div", { class: "thanh-nut" }, nutLuu));
}

/** «Nháp chờ» (ADR-0213 Đ8; Task 18 phần 1a): danh sách do máy chủ lọc theo chế độ — «Chỉ soạn»: mọi nháp của thành viên; «Soạn và gửi»: nháp đang gửi tới bạn. Mỗi dòng mở trang đơn. */
function veNhapCho(r: Api.NhapThanhVienResponse | null, cheDo: "CHI_SOAN" | "SOAN_VA_GUI"): void {
  const goc = byId("tc-nc");
  if (r === null) { replaceChildren(goc, h("p", { class: "muted" }, "Không tải được danh sách nháp lúc này.")); return; }
  const goiY = cheDo === "CHI_SOAN" ? "Mọi nháp thành viên đang soạn thay mặt tổ chức." : "Nháp thành viên đã gửi bạn xác nhận.";
  const trangThai = (d: Api.NhapThanhVienDto): string => (d.choVanPhong ? "Đã gửi lên, đang chờ kiểm vé" : d.choQuanLy ? "Đang chờ bạn xác nhận" : "Thành viên đang soạn");
  replaceChildren(goc,
    h("p", { class: "muted" }, goiY),
    r.nhap.length === 0
      ? h("p", { class: "muted", id: "tc-nc-rong" }, "Không có nháp nào.")
      : h("ul", { class: "tc-lm-ds" }, ...r.nhap.map((d) => h("li", { class: "dong tc-dong", "data-nhap-cho": d.id },
          h("span", { class: "tc-dong-ten" }, h("a", { href: `/order?id=${encodeURIComponent(d.id)}` }, d.maDon), ` · ${d.nguoiLap}`, " ",
            h("span", { class: "muted" }, `${d.ngayDi ? `đi ngày ${ngayVN(d.ngayDi)} · ` : ""}${trangThai(d)}`))))));
}

function veCongNo(daTai: boolean, r: Api.TraSauToChucDto | undefined): void {
  const goc = byId("tc-ts");
  if (!daTai) { replaceChildren(goc, h("p", { class: "muted" }, "Không tải được công nợ lúc này.")); return; }
  if (!r || (!r.coHanMuc && r.dangNo + r.dangNoDichVu <= 0)) { replaceChildren(goc, h("p", { class: "muted" }, CAU_TO_CHUC_CHUA_TRA_SAU)); return; }
  const dong1 = r.gioTra === null ? "Tổ chức được Trả sau." : `Tổ chức được Trả sau, trả trong ${cauGio(r.gioTra)} kể từ khi đơn được xác nhận${r.gioAnHan ? `, sau đó còn ${cauGio(r.gioAnHan)} ân hạn` : ""}.`;
  replaceChildren(goc,
    h("p", null, dong1),
    h("p", null, cauDangNo(r, true)),
    r.don.length === 0
      ? h("p", { class: "muted" }, CAU_TO_CHUC_HET_DON_TRA_SAU)
      : h("ul", null, ...r.don.map((d) => h("li", { "data-trang-thai": d.trangThai }, h("a", { class: "ts-ma-don", href: `/order?id=${encodeURIComponent(d.orderId)}` }, d.maDon), ` · ${cauDonNo(d)}`))));
}

/** Lần nạp đầu đã xong chưa: trước đó, máy chủ từ chối (403) thì vẽ trạng thái toàn trang thay hộp lỗi đỏ (khung gốc đợt E); sau đó lỗi nạp lại vẫn hiện ở dải lỗi. */
let daNap = false;
async function nap(): Promise<boolean> {
  try {
    const [tc, cap, ts, nhapCho] = await Promise.all([
      api<Api.ToChucResponse>(`/api/to-chuc/${encodeURIComponent(id)}`),
      api<Api.CapCuaToChucResponse>(`/api/pricing/cap-cua-to-chuc/${encodeURIComponent(id)}`).catch(() => null),
      api<Api.TraSauCuaToiResponse>("/api/tra-sau/cua-toi").catch(() => null),
      api<Api.NhapThanhVienResponse>(`/api/to-chuc/${encodeURIComponent(id)}/nhap-thanh-vien`).catch(() => null),
    ]);
    const t = tc.toChuc;
    byId("tc-ten").textContent = t.ten;
    document.title = `${t.ten} — Island Booking System`;
    replaceChildren(byId("tc-ql"), h("p", null, t.nguoiQuanLy ? `${t.nguoiQuanLy.ten} (từ ${ngayVN(t.nguoiQuanLy.tuNgay)})` : "Chưa có"),
      h("p", { class: "muted" }, "Muốn đổi người quản lý, chọn một thành viên rồi bấm «Chuyển quyền quản lý». Tour Đảo xem yêu cầu và quyết định."));
    veThanhVien(t);
    veLoiMoi(t);
    veCheDo(t);
    veNhapCho(nhapCho, t.cheDo ?? "SOAN_VA_GUI");
    replaceChildren(byId("tc-cap"), h("p", null, cap === null ? "Không xem được cấp lúc này." : cap.cap?.cap ? cap.cap.cap.ten : "Chưa có cấp"),
      h("p", { class: "muted" }, "Chỉ để xem. Cấp do Tour Đảo đặt."));
    veCongNo(ts !== null, ts?.toChuc.find((x) => x.partyId === id));
    khungEl.hidden = false;
    daNap = true;
    return true;
  } catch (e) {
    if (!daNap && e instanceof ApiError && e.status === 403) {
      trangThaiToanTrang("403", { cau: "Chỉ người quản lý của tổ chức xem được màn này.", trangCha: VE_TOI });
      return false;
    }
    khungEl.hidden = true;
    hienLoi(e instanceof ApiError && e.status === 403 ? "Chỉ người quản lý của tổ chức xem được màn này." : lyDoLoi(e));
    return false;
  }
}

const VE_TOI = { nhan: "Tôi", href: "/account" };
if (id === "") trangThaiToanTrang("thieu-ma", { doiTuong: "tổ chức", trangCha: VE_TOI });
else if (!holdsPartner(staff)) trangThaiToanTrang("403", { cau: "Màn này dành cho người quản lý của một tổ chức. Mở từ trang Tôi.", trangCha: VE_TOI });
else await nap();
