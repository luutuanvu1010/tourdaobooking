// PHẦN CHUNG CỦA LỆNH «XOÁ» / «KHÔI PHỤC» NĂM LOẠI CỦA ADR-0267 BẢN MỘT (chuyến xe, điểm đến, khu vực địa điểm, nhóm dịch vụ, đặc điểm dịch vụ): MỘT bản cho ba module
// (van-chuyen, locations, catalog), không chép tay năm lần. Route của từng loại vẫn là một `route(…)` viết rõ ở tệp `thung-rac-route.ts` của module chủ và TỰ làm ba cổng đầu — 403
// thiếu ô `data.trash` (trước mọi câu đọc), 404, 403 ngoài phạm vi bằng hàm `quyenXoa<Loại>` (luật ROUTE_XOA của src/route-write-guard.test.ts quét thân route) — rồi mới gọi hàm ở đây
// cho phần còn lại, đúng thứ tự mã CỐ ĐỊNH của khuôn ADR-0247:
//   Xoá:       400 lý do (để trống thì qua) → 409 đã xoá → [cổng riêng của loại: chuyến chưa huỷ, điểm đến mặc định, khu vực «Ngoài khu vực»] → 503 không kiểm được → 409 còn vướng
//              → MỘT lô: câu gác (cùng hằng với câu đếm) → các câu của loại (về trạng thái nghỉ + nhật ký sửa gác `changes() > 0`, chèn dấu, nhật ký xoá).
//   Khôi phục: 400 lý do (bắt buộc) → 409 không ở dữ liệu đã xoá → lô: câu khôi phục + nhật ký gác `changes() > 0`. Không tự bật lại gì.
// Tệp này không dựng câu SQL và không biết bảng nào: câu CHƯA CHẠY do module chủ đưa vào. Chỉ máy chủ dùng (web/ không nạp). Import kèm đuôi .ts.
import { error, json, readJson } from "./http.ts";
import { kiemLyDoTuyChon, kiemLyDoXoa, lyDoXoaDeLuu } from "./thung-rac.ts";
import { laLoiChuaTat, MA_CHUA_TAT, type LoaiCauHinhXoa } from "./thung-rac-cau-hinh.ts";
import { CAU_CHUA_KIEM_XOA, DA_XOA, laLoiDaXoa, loaiVuongXoa, lyDoCotThungRac, lyDoCua, thanVuongXoa, vuongSauGac, type VuongXoa } from "./thung-rac-ho-so.ts";

interface CtxXoa {
  env: { DB: D1Database };
  request: Request;
  vuongXoaCauHinh: (loai: LoaiCauHinhXoa, ma: string) => Promise<VuongXoa[] | null>;
  cauGacXoaCauHinh: (loai: LoaiCauHinhXoa, ma: string) => Promise<D1PreparedStatement[] | null>;
}
const CHUA_KIEM_DUOC = (): Response => error(503, "unavailable", CAU_CHUA_KIEM_XOA);

export interface LenhXoaBanMot {
  loai: LoaiCauHinhXoa;
  /** Mã của CHÍNH bản ghi (mã chuyến; `code` của bốn loại còn lại). */
  ma: string;
  trongThungRac: () => Promise<boolean>;
  /** Cổng riêng của loại, xét SAU «đã xoá» và TRƯỚC «còn vướng» (chuyến chưa huỷ; điểm đến mặc định; khu vực «Ngoài khu vực»). `null` = qua. */
  congRieng?: () => Response | null;
  /** Các câu CHƯA CHẠY của lô, đứng SAU câu gác: về trạng thái nghỉ (+ nhật ký sửa gác `changes() > 0`), chèn dấu, nhật ký xoá. `lyDoCot` = NULL khi để trống; `lyDoNhatKy` = «Không nêu lý do» khi để trống. */
  lo: (v: { at: string; lyDoCot: string | null; lyDoNhatKy: string }) => D1PreparedStatement[];
  laVaDongMo: (e: unknown) => boolean;
  /** Câu 409 `chua_tat` khi trigger «đã nghỉ mới vào được» vấp (đua, hoặc chuyến chưa huỷ lọt qua cổng riêng). */
  cauChuaTat: string;
}

/** Phần sau ba cổng đầu của lệnh Xoá. Trả 200 `{ ok: true }` hoặc đúng mã lỗi của khuôn. */
export async function chayLenhXoaBanMot(ctx: CtxXoa, o: LenhXoaBanMot): Promise<Response> {
  const raw = await readJson(ctx.request);
  const loiLyDo = kiemLyDoTuyChon(lyDoCua(raw));
  if (loiLyDo) return error(400, "ly_do", loiLyDo);
  if (await o.trongThungRac()) return DA_XOA();
  const chan = o.congRieng?.() ?? null;
  if (chan) return chan;
  const vuong = await ctx.vuongXoaCauHinh(o.loai, o.ma);
  if (vuong === null) return CHUA_KIEM_DUOC();
  if (vuong.length > 0) return json(thanVuongXoa(vuong), 409);
  // Câu gác CHƯA CHẠY cùng định nghĩa với câu đọc trên, ĐẦU lô — lệnh khác chen giữa lúc đọc và lúc ghi ⇒ cả lô lui.
  const cauGac = await ctx.cauGacXoaCauHinh(o.loai, o.ma);
  if (cauGac === null) return CHUA_KIEM_DUOC();
  const at = new Date().toISOString();
  try {
    await ctx.env.DB.batch([...cauGac, ...o.lo({ at, lyDoCot: lyDoCotThungRac(lyDoCua(raw)), lyDoNhatKy: lyDoXoaDeLuu(lyDoCua(raw)) })]);
  } catch (e) {
    if (o.laVaDongMo(e) || laLoiDaXoa(e)) return DA_XOA(); // hai lệnh Xoá cùng lúc
    if (laLoiChuaTat(e)) return error(409, MA_CHUA_TAT, o.cauChuaTat);
    const ma = loaiVuongXoa(e);
    if (ma !== null) return json(thanVuongXoa(vuongSauGac((await ctx.vuongXoaCauHinh(o.loai, o.ma)) ?? [], ma)), 409); // đọc lại để nói đúng điều và số
    throw e;
  }
  return json({ ok: true });
}

export interface LenhKhoiPhucBanMot {
  trongThungRac: () => Promise<boolean>;
  /** Hai câu CHƯA CHẠY: [câu khôi phục, nhật ký gác `changes() > 0`]. */
  lo: (v: { at: string; lyDo: string }) => [D1PreparedStatement, D1PreparedStatement];
  cauKhongOThungRac: string;
}

/** Phần sau hai cổng đầu (403 thiếu ô `data.restore`, 404) của lệnh Khôi phục. Lô chỉ đóng dòng dấu. */
export async function chayLenhKhoiPhucBanMot(ctx: Pick<CtxXoa, "env" | "request">, o: LenhKhoiPhucBanMot): Promise<Response> {
  const KHONG_O = (): Response => error(409, "khong_o_thung_rac", o.cauKhongOThungRac);
  const raw = await readJson(ctx.request);
  const loiLyDo = kiemLyDoXoa(lyDoCua(raw));
  if (loiLyDo) return error(400, "ly_do", loiLyDo);
  const lyDo = String(lyDoCua(raw)).trim();
  if (!(await o.trongThungRac())) return KHONG_O();
  const kq = await ctx.env.DB.batch(o.lo({ at: new Date().toISOString(), lyDo }));
  if ((kq[0]?.meta?.changes ?? 0) === 0) return KHONG_O(); // người khác vừa khôi phục
  return json({ ok: true });
}
