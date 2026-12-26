// ROUTE THÙNG RÁC CỦA ĐƠN (ADR-0238 Đ1, Đ3, Đ4, Đ6; ADR-0164 Đ2; ADR-0165): «Xoá», «Khôi phục», trang «Thùng rác». Tệp riêng (khuôn xac-nhan-route.ts) — có tên ở `TEP_ROUTE_PHU.orders`
// của tests/audit/gom-route.mjs (bài canh vẫn ở src/route-write-guard.test.ts); mảng route trải ĐẦU mảng của `ordersModule` (TRƯỚC `GET /api/orders/:id` — router lấy route ĐẦU TIÊN khớp, «thung-rac» không bị bắt làm `:id`).
// SQL ở `thung-rac-repo.ts` (nửa nghiêm). Ba câu hỏi của module khác (đơn có tiền, khách trên chuyến chưa kết thúc, vé đã cấp chưa đóng) tới qua `ctx` do gốc lắp ráp tiêm —
// orders không import billing / van-chuyen / ve-dien-tu. Cổng `office` (văn phòng; Quản lý bán hàng luôn kèm Bán hàng); mỗi route tự hỏi bảng quyền trong thân (mặc định từ chối).
// Nhật ký `order_trashed` / `order_restored`: chỉ mã đơn + lý do (lý do đã chặn số điện thoại, mã vé) — không tên, SĐT, email khách (HC 5.12, 5.20).
import { auditStatement } from "../audit";
import type { ThungRacDonResponse } from "../../shared/contracts";
import { UUID_RE, error, json, readJson } from "../../shared/http";
import { can, type PermissionHolder } from "../../shared/permissions";
import { CAU_TU_CHOI_XOA, luatDonCoTienApCho, quyenXoaDon } from "../../shared/quyen-xoa";
import { route } from "../../shared/router";
import { CAU_DA_XOA, HTTP_DA_XOA, MA_DA_XOA, kiemLyDoTuyChon, kiemLyDoXoa, loaiChanXoa, lyDoXoaDeLuu } from "../../shared/thung-rac";
import { CHI_TOAN_QUYEN, DA_XOA, lyDoCua, xetMoThangDaXoa } from "../../shared/thung-rac-ho-so";
import { CAU_XOA_NHIEU } from "../../shared/xoa-nhieu-chu";
import {
  cauChanLoiKhaiCoc, cauChenThungRac, cauGacKhoiPhucBenDaXoa, cauKhoiPhucThungRac, danhSachThungRac, donDeXoa, donTrongThungRac, hoSoBenCuaDon, laGacKhoiPhucBenDaXoa, laVaDongMoThungRac,
  nhapNguoiLapDaXoa,
} from "./thung-rac-repo";
import { donDaXoaHan } from "./xoa-han-repo";

const KHONG_THAY = () => error(404, "not_found", "Không tìm thấy đơn.");
const BO_QUA_CO_TIEN = () => error(409, "bo_qua_don_co_tien", CAU_XOA_NHIEU.bo_qua_don_co_tien);
/** Cờ `nhieuDon` của thân lệnh: thiếu ⇒ false; đúng / sai ⇒ giá trị; kiểu khác ⇒ «sai» (400, không âm thầm coi là lệnh lẻ). */
const docCoNhieuDon = (raw: unknown): boolean | "sai" => {
  const co = (raw as { nhieuDon?: unknown } | null)?.nhieuDon;
  return co === undefined ? false : typeof co === "boolean" ? co : "sai";
};

/**
 * CỔNG «HUỶ ĐƠN» KIỂU NHIỀU ĐƠN (đặc tả 2026-12-06-xoa-nhieu-don-dot-2, T2; câu 1 = A) — `POST /api/orders/:id/status` gọi ở nhánh huỷ, SAU mọi cổng chung của lệnh huỷ. Cờ CHỈ SIẾT:
 * thiếu cờ ⇒ `{ gac: [] }` (huỷ như cũ); cờ sai kiểu, hoặc cờ đi cùng «xác nhận» ⇒ 400; thiếu ô `data.trash.bulk` ⇒ 403; đơn có tiền (CÙNG định nghĩa với lệnh Xoá: billing không trả
 * đúng `false`, hoặc có lời khai đặt cọc) ⇒ 409 `bo_qua_don_co_tien` — huỷ đơn đã thu tiền kéo theo quyết định hoàn / giữ cọc, việc của người làm tay. Qua cổng ⇒ hai câu gác tiền
 * (của billing và của orders) để nơi gọi nối vào lô huỷ: tiền chen giữa lúc kiểm và lúc ghi thì cả lô lui (`laChanTienHuyNhieu` dịch lỗi).
 */
export async function congHuyNhieuDon(
  db: D1Database, staff: PermissionHolder, raw: unknown, id: string, to: string,
  h: { donDaCoTien: (orderId: string) => Promise<boolean | null>; cauChanDonCoTien: (orderId: string) => D1PreparedStatement | null },
): Promise<{ loi: Response } | { gac: D1PreparedStatement[] }> {
  const co = docCoNhieuDon(raw);
  if (co === false) return { gac: [] };
  if (co === "sai" || to !== "cancelled") return { loi: error(400, "invalid_input", "Yêu cầu huỷ không hợp lệ.") };
  if (!can(staff, "data.trash.bulk")) return { loi: error(403, "khong_co_quyen_xoa_nhieu", CAU_XOA_NHIEU.khong_co_quyen_xoa_nhieu) };
  const [coDongTien, don] = await Promise.all([h.donDaCoTien(id), donDeXoa(db, id)]);
  if (!don) return { loi: KHONG_THAY() };
  if (don.declared_deposit > 0 || coDongTien === true) return { loi: BO_QUA_CO_TIEN() };
  const gacTien = h.cauChanDonCoTien(id);
  if (coDongTien === null || gacTien === null) return { loi: error(503, "unavailable", "Chưa kiểm được tiền của đơn. Thử lại sau ít phút.") };
  return { gac: [gacTien, cauChanLoiKhaiCoc(db, id)] };
}
/** Lô huỷ kiểu nhiều đơn lui vì câu gác tiền ⇒ 409 `bo_qua_don_co_tien`; lỗi khác ⇒ null (nơi gọi dịch tiếp). */
export const laChanTienHuyNhieu = (e: unknown): Response | null => (loaiChanXoa(e) === "tien" ? BO_QUA_CO_TIEN() : null);
/** ADR-0238 Phần 2 (Task 6, ruling 10c): một BÊN của đơn (COT_BEN_DON) đang ở Thùng rác ⇒ đơn khôi phục sẽ trỏ hồ sơ đã xoá. Câu chờ chủ chọn (Task 7 Bước 3 khai bảng tham chiếu). */
const KHOI_PHUC_HO_SO_TRUOC = () => error(409, "ho_so_cua_don_da_xoa", "Một hồ sơ của đơn này (bên đặt, bên thay mặt hoặc bên trong phần đối tác) đang ở mục dữ liệu đã xoá. Hãy khôi phục hồ sơ đó trước, rồi khôi phục đơn.");
/** 503: chỉ nhắc «tiền» khi luật «đơn có tiền chỉ Toàn quyền xoá» áp cho người gọi (`luatDonCoTienApCho`) — Toàn quyền không cần kiểm tiền để xoá (Task 8, điểm hoãn từ soát Task 3). */
const CHUA_KIEM_DUOC = (kiemTien: boolean) =>
  error(503, "unavailable", kiemTien ? "Chưa kiểm được khách trên chuyến, vé đã cấp và tiền của đơn. Thử lại sau ít phút." : "Chưa kiểm được khách trên chuyến và vé đã cấp của đơn. Thử lại sau ít phút.");
const CON_KHACH = (n: number | null) =>
  error(409, "don_con_khach_tren_chuyen", n !== null && n > 0 ? `Còn ${n} khách trên chuyến chưa chạy xong.` : "Vừa có khách được xếp lên chuyến chưa chạy xong của đơn này. Tải lại rồi thử lại.");
const CON_VE = (n: number | null) => error(409, "don_con_ve_mo", n !== null && n > 0 ? `Còn ${n} vé đã cấp chưa đóng.` : "Vừa có vé được cấp cho đơn này. Tải lại rồi thử lại.");
/**
 * ĐƯỜNG DẪN CHI TIẾT của đơn ở Thùng rác (ADR-0238 Đ1; kế hoạch Phần 1 Task 4) — route đọc theo mã đơn gọi SAU mọi cổng xem của chính nó (người không được xem đơn vẫn nhận 403 / 404 như
 * cũ, nháp của người khác vẫn 404 — ADR-0135 Đ2 — nên không ai dò được đơn nào đã xoá). Không ở Thùng rác ⇒ `{ daXoa: false }`. Ở Thùng rác: Toàn quyền (ô `data.restore`, không viết cứng mã
 * quyền) ⇒ `{ daXoa: true }` — mở thẳng được, DTO kèm `daXoa: true`; người khác ⇒ `{ chan }` = 410 «Dữ liệu này đã bị xoá», không nội dung.
 */
export const xetDonDaXoa = (db: D1Database, staff: PermissionHolder, orderId: string): Promise<{ chan: Response } | { daXoa: boolean }> =>
  donDaXoaHan(db, orderId).then((han) => (han ? { chan: error(HTTP_DA_XOA, MA_DA_XOA, CAU_DA_XOA) } : xetMoThangDaXoa(staff, () => donTrongThungRac(db, orderId)))); // ADR-0288: xoá hẳn ⇒ kể cả Toàn quyền

/**
 * Cờ `nhapThungRacToanQuyen` của `ketQuaXemDon` cho `GET /api/orders/:id` (chủ dự án 2026-12-01, C6 — ngoại lệ có tên của ADR-0135): nháp của người khác, người xem là Toàn quyền (ô
 * `data.restore`, không viết cứng mã quyền) và nháp đang ở Thùng rác do CHÍNH người lập xoá. Chỉ truy vấn khi ba điều đầu đúng (mọi lần đọc khác không thêm câu hỏi CSDL).
 */
export async function nhapThungRacChoToanQuyen(db: D1Database, staff: PermissionHolder & { id: string }, o: { id: string; status: string; staffId: string }): Promise<boolean> {
  if (o.status !== "draft" || o.staffId === staff.id || !can(staff, "data.restore")) return false;
  return nhapNguoiLapDaXoa(db, o.id);
}

export const thungRacRoutes = () => [
  // Trang «Thùng rác» (Đ6): chỉ Toàn quyền (ô `data.restore`). Đứng TRƯỚC `GET /api/orders/:id`.
  // ADR-0288 Đ1: Quản trị cũng xem được khối này để «Xoá hẳn» (ô `order.purge`); «Khôi phục» vẫn chỉ Toàn quyền.
  route("GET", "/api/orders/thung-rac", "office", async ({ env, staff }) => {
    if (!can(staff, "data.restore") && !can(staff, "order.purge")) return CHI_TOAN_QUYEN();
    const don = (await danhSachThungRac(env.DB)).map((r) => ({ id: r.id, maDon: r.order_code, tenHienThi: r.customer_name, nguoiXoa: r.nguoi_xoa, xoaLuc: r.deleted_at, lyDo: r.reason }));
    return json({ don } satisfies ThungRacDonResponse);
  }),

  // XOÁ (Đ1, Đ3, Đ4): thứ tự mã CỐ ĐỊNH — 403 thiếu mã (trước mọi câu đọc) → 404 (mã sai / không có đơn / nháp của người khác) → 403 phạm vi / đơn có tiền (quyenXoaDon)
  // → (cờ `nhieuDon`: 400 sai kiểu → 403 thiếu `data.trash.bulk`) → 400 lý do có số điện thoại / quá dài (để trống thì qua) → 409 đã ở Thùng rác → 503 không kiểm được → 409 còn khách trên chuyến chưa kết thúc → 409 còn vé đã cấp chưa đóng → lô ghi (câu gác → chèn → nhật ký).
  route("POST", "/api/orders/:id/xoa", "office", async ({ env, request, params, staff, isAssigned, donDaCoTien, donConKhachTrenChuyenMo, donConVeMo, cauChanKhachTrenChuyen, cauChanVeMo, cauChanDonCoTien }) => {
    if (!can(staff, "data.trash")) return error(403, "khong_co_quyen_xoa", CAU_TU_CHOI_XOA.khong_co_quyen_xoa);
    const id = params.id!;
    if (!UUID_RE.test(id)) return KHONG_THAY();
    const [don, assigned, coDongTien] = await Promise.all([donDeXoa(env.DB, id), isAssigned(id), donDaCoTien(id)]);
    if (!don) return KHONG_THAY();
    // ADR-0135 Đ2: đơn nháp chỉ người lập thấy và ghi (kể cả Toàn quyền) ⇒ nháp của người khác trả 404 như mọi lệnh ghi nháp (`quyenGhiNhap`).
    if (don.status === "draft" && don.staff_id !== staff.id) return KHONG_THAY();
    // Đ4: «đã có tiền» = billing trả lời ĐÚNG `false` VÀ không có lời khai đặt cọc. Đọc lỗi / không tiêm (null) ⇒ coi như có tiền (từ chối kín: chỉ Toàn quyền xoá).
    const coTien = coDongTien !== false || don.declared_deposit > 0;
    const quyen = quyenXoaDon(staff, { ownerId: don.staff_id, assigned, coTien });
    if (!quyen.duoc) return error(403, quyen.ma, CAU_TU_CHOI_XOA[quyen.ma]);
    const raw = await readJson(request);
    // Xoá nhiều đơn (đặc tả 2026-12-05): cờ `nhieuDon` CHỈ SIẾT — đòi ô `data.trash.bulk`. Sai kiểu ⇒ 400, không âm thầm coi là xoá lẻ.
    const co = docCoNhieuDon(raw);
    if (co === "sai") return error(400, "invalid_input", "Yêu cầu xoá không hợp lệ.");
    if (co && !can(staff, "data.trash.bulk")) return error(403, "khong_co_quyen_xoa_nhieu", CAU_XOA_NHIEU.khong_co_quyen_xoa_nhieu);
    const loiLyDo = kiemLyDoTuyChon(lyDoCua(raw)); // chủ 3/12: Xoá không bắt buộc lý do (ADR-0238 «Bổ sung sau duyệt»)
    if (loiLyDo) return error(400, "ly_do", loiLyDo);
    const lyDo = lyDoXoaDeLuu(lyDoCua(raw));
    if (await donTrongThungRac(env.DB, id)) return DA_XOA();
    // Đợt 2 (đặc tả 2026-12-06-xoa-nhieu-don-dot-2, T1): cờ `nhieuDon` KHÔNG còn bỏ qua đơn có tiền — luật tiền chỉ còn là luật của người gọi (quyenXoaDon), như xoá lẻ.
    const luatTien = luatDonCoTienApCho(staff);
    // ADR-0164 Đ2 (giữ nguyên ở ADR-0238; chủ chọn C3 — hiểu HẸP): không còn khách trên chuyến chưa kết thúc, không còn vé đã cấp chưa đóng. Nói rõ còn vướng gì.
    const [khach, ve] = await Promise.all([donConKhachTrenChuyenMo(id), donConVeMo(id)]);
    if (khach === null || ve === null) return CHUA_KIEM_DUOC(luatTien);
    if (khach > 0) return CON_KHACH(khach);
    if (ve > 0) return CON_VE(ve);
    // Vòng sửa 1 (I-1; đóng rủi ro M19): CÂU GÁC CHƯA CHẠY của module chủ, CÙNG điều kiện với các câu đọc trên, đứng TRƯỚC câu chèn dòng Thùng rác trong CÙNG lô — lệnh khác xếp khách,
    // cấp vé, ghi tiền / lời khai đặt cọc chen giữa lúc đọc và lúc ghi thì cả lô lui. Hai câu gác tiền chỉ khi luật «đơn có tiền chỉ Toàn quyền» áp cho người gọi (cùng hàm với quyenXoaDon)
    // và đứng ĐẦU mảng: tiền và khách / vé cùng chen ⇒ 403 don_co_tien (người gọi không tự gỡ được, phải nhờ Toàn quyền) thắng 409 (Task 8).
    const gac = [...(luatTien ? [cauChanDonCoTien(id), cauChanLoiKhaiCoc(env.DB, id)] : []), cauChanKhachTrenChuyen(id), cauChanVeMo(id)];
    const cauGac = gac.filter((c): c is D1PreparedStatement => c !== null);
    if (cauGac.length !== gac.length) return CHUA_KIEM_DUOC(luatTien); // thiếu một câu gác ⇒ không chạy lô (không mở lại cửa sổ đua)
    const at = new Date().toISOString();
    try {
      const kq = await env.DB.batch([
        ...cauGac,
        cauChenThungRac(env.DB, { id: crypto.randomUUID(), orderId: id, at, by: staff.id, lyDo }),
        auditStatement(env.DB, { staffId: staff.id, action: "order_trashed", at, orderId: id, targetType: "order", targetId: id, detail: `${don.order_code} · ${lyDo}` }, "changes() > 0"),
      ]);
      if ((kq[cauGac.length]?.meta?.changes ?? 0) === 0) return DA_XOA(); // người khác vừa xoá (lính gác trong câu chèn)
    } catch (e) {
      if (laVaDongMoThungRac(e)) return DA_XOA(); // hai lệnh Xoá cùng lúc: chỉ mục «một dòng mở mỗi đơn»
      const chan = loaiChanXoa(e);
      if (chan === "tien") return error(403, "don_co_tien", CAU_TU_CHOI_XOA.don_co_tien);
      if (chan === "khach") return CON_KHACH(await donConKhachTrenChuyenMo(id)); // đọc lại để nói đúng số
      if (chan === "ve") return CON_VE(await donConVeMo(id));
      throw e;
    }
    return json({ ok: true });
  }),

  // KHÔI PHỤC (Đ6): chỉ Toàn quyền (ô `data.restore`), bắt buộc lý do. Không tự bật lại gì (ADR-0164 Đ5); đơn trở lại y nguyên — lô chỉ sửa dòng Thùng rác.
  route("POST", "/api/orders/:id/khoi-phuc", "office", async ({ env, request, params, staff, chanGhiHoSoDaXoa }) => {
    if (!can(staff, "data.restore")) return CHI_TOAN_QUYEN();
    const id = params.id!;
    if (!UUID_RE.test(id)) return KHONG_THAY();
    const raw = await readJson(request);
    const loiLyDo = kiemLyDoXoa(lyDoCua(raw));
    if (loiLyDo) return error(400, "ly_do", loiLyDo);
    const lyDo = String(lyDoCua(raw)).trim();
    const don = await donDeXoa(env.DB, id);
    if (!don) return KHONG_THAY();
    // ADR-0238 Phần 2 (Task 6, ruling 10c): đơn ĐÃ XOÁ không chặn lệnh Xoá hồ sơ của nó, nên khôi phục đơn khi một bên (đúng bộ cột của «đơn gắn với hồ sơ») còn ở Thùng rác sẽ để lại
    // đơn sống trỏ hồ sơ đã xoá (CSDL không chặn — trái bất biến R-PTY-XOA-2). Cổng hồ sơ trả 410 ⇒ đổi thành 409 nói khôi phục hồ sơ trước; 503 (chưa kiểm được) giữ nguyên.
    const benDaXoa = await chanGhiHoSoDaXoa(...(await hoSoBenCuaDon(env.DB, id)));
    if (benDaXoa) return benDaXoa.status === HTTP_DA_XOA ? KHOI_PHUC_HO_SO_TRUOC() : benDaXoa;
    const at = new Date().toISOString();
    // Đợt sửa cuối Task 7b (mục 7): câu gác CÙNG bộ cột đứng ĐẦU lô — lệnh Xoá hồ sơ chen giữa lúc qua cổng và lúc lô chạy ⇒ cả lô lui, cùng câu 409.
    let kq: D1Result[];
    try {
      kq = await env.DB.batch([
        cauGacKhoiPhucBenDaXoa(env.DB, id),
        cauKhoiPhucThungRac(env.DB, { orderId: id, at, by: staff.id, lyDo }),
        auditStatement(env.DB, { staffId: staff.id, action: "order_restored", at, orderId: id, targetType: "order", targetId: id, detail: `${don.order_code} · ${lyDo}` }, "changes() > 0"),
      ]);
    } catch (e) {
      if (laGacKhoiPhucBenDaXoa(e)) return KHOI_PHUC_HO_SO_TRUOC();
      throw e;
    }
    if ((kq[1]?.meta?.changes ?? 0) === 0) return error(409, "khong_o_thung_rac", "Đơn này không còn trong dữ liệu đã xoá (có thể vừa được khôi phục). Tải lại để xem.");
    return json({ ok: true });
  }),
];
