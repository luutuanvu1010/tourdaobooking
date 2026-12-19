// ADR-0278 Đ2, Đ3 (chủ duyệt 2026-12-19): đơn «Trả sau theo duyệt» được duyệt lúc còn chờ vé thì CHƯA có hạn trả; hạn chụp ĐÚNG MỘT LẦN khi đơn lần đầu giữ đủ vé —
//   (1) ngay sau mỗi lần giữ vé của gốc lắp ráp (`chupHanNeuDuVe`, người làm = người của lần giữ vé đó), và
//   (2) lượt Cron bắt bù (`chupHanChoVeDinhGio`, tác nhân TINH_HAN_KHI_DU_VE): đơn đã đủ vé ⇒ mốc gốc là lúc quét; tới 00:00 ngày đi mà vẫn thiếu ⇒ mốc gốc = muộn hơn của
//       00:00 ngày đi và lúc duyệt (câu 1 — a).
// Hai số giờ lấy từ DÒNG DUYỆT (chụp lúc người duyệt), không từ chính sách / hạn mức hiện hành. `orders` không import kho vé: «còn thiếu không» do gốc lắp ráp hỏi và truyền vào.
import { auditStatement, nguoiLam } from "../audit";
import { can, tacNhan, type PermissionHolder } from "../../shared/permissions";
import { daToiNgayDi, mocGocHanChoVe } from "../../shared/duyet-tra-sau";
import { hanTraTu, hetAnHanTu, ngayCuaMoc } from "../../shared/tra-sau";
import { cauChupHanKhiDuVe, donChoHanVe, donDangChoHanVe, type DonChoHanRow } from "./chang-hanh-khach-repo";

/** Tác nhân tự động của lượt bắt bù (ADR-0278 Đ3): chỉ Cron dùng; giữ đúng ô `credit.due.set_on_tickets`, không có nút hay route nào cho người. */
const TINH_HAN_KHI_DU_VE = tacNhan("TINH_HAN_KHI_DU_VE");

/** Hai mốc hạn từ mốc gốc: không bao giờ sớm hơn lúc duyệt (mốc gốc kẹp về lúc duyệt) — cùng luật trigger `orders_credit_due_on_tickets` (0240). */
export function hanKhiDuVe(d: Pick<DonChoHanRow, "created_at" | "term_hours" | "grace_hours">, mocGoc: string): { hanTra: string; hetAnHan: string; ngayHan: string } {
  const goc = mocGoc > d.created_at ? mocGoc : d.created_at;
  const hanTra = hanTraTu(goc, d.term_hours);
  return { hanTra, hetAnHan: hetAnHanTu(hanTra, d.grace_hours), ngayHan: ngayCuaMoc(hanTra) };
}

/** Lô chụp: câu chụp (chỉ khớp đơn đang chờ hạn) rồi một dòng nhật ký nối `changes() > 0` — không chụp thì không có nhật ký. Không SĐT, không email. `at` = lúc ghi. */
function loChup(db: D1Database, d: DonChoHanRow, mocGoc: string, nguoi: PermissionHolder, at: string): D1PreparedStatement[] {
  const h = hanKhiDuVe(d, mocGoc);
  return [
      cauChupHanKhiDuVe(db, { orderId: d.order_id, ...h }),
      auditStatement(db, {
        ...nguoiLam(nguoi), action: "credit_due_set_on_tickets", at, targetType: "order", targetId: d.order_id, orderId: d.order_id,
        detail: `hạn trả ${h.hanTra} · hết ân hạn ${h.hetAnHan} · trả trong ${d.term_hours} giờ, ân hạn ${d.grace_hours} giờ (số giờ chụp lúc duyệt)`,
      }, "changes() > 0"),
  ];
}

/**
 * Đường (1): gốc lắp ráp gọi NGAY SAU mỗi lần giữ vé (`capVeSauXacNhan`, `canBangVeSauSuaKhach`). Đơn không đang chờ hạn ⇒ không hỏi kho vé, không ghi gì. `conThieu` = kho vé
 * còn thiếu vé ở đơn không. Lần ghi thứ hai của lệnh giữ vé: nơi gọi NUỐT lỗi (khai ở `src/shared/lan-gui-no.ts`); lượt Cron bắt bù.
 */
export async function chupHanNeuDuVe(db: D1Database, orderId: string, conThieu: () => Promise<boolean>, nguoi: PermissionHolder, at: string = new Date().toISOString()): Promise<boolean> {
  const d = await donChoHanVe(db, orderId);
  if (!d || (await conThieu())) return false;
  const kq = await db.batch(loChup(db, d, at, nguoi, at));
  return (kq[0]!.meta.changes ?? 0) > 0;
}

/** Kho vé trả lời cho một đơn đang chờ hạn: còn thiếu không, và ngày đi sớm nhất trong các dịch vụ còn thiếu (null khi không thiếu). `null` = không đọc được ⇒ bỏ qua lượt này. */
export type HoiVeChoHan = (orderId: string) => Promise<{ thieu: boolean; ngayDiThieuSomNhat: string | null } | null>;

/**
 * Đường (2): một lượt bắt bù. Trả số đơn vừa chụp. Bên phát lệnh qua `can(…, "credit.due.set_on_tickets")` TRƯỚC khi đọc hay ghi (ADR-0186 Đ3) — bị từ chối thì ném lỗi tên
 * `TuChoiQuyen`. Mỗi đơn MỘT lô riêng: một đơn hỏng không kéo cả lượt.
 */
export async function chupHanChoVeDinhGio(db: D1Database, hoiVe: HoiVeChoHan, nguoiPhat: PermissionHolder, bayGio: string = new Date().toISOString()): Promise<number> {
  if (!can(nguoiPhat, "credit.due.set_on_tickets")) {
    const loi = new Error("Bên phát lệnh không có quyền tính hạn trả khi đủ vé.");
    loi.name = "TuChoiQuyen";
    throw loi;
  }
  let so = 0;
  for (const d of await donDangChoHanVe(db)) {
    try {
      const v = await hoiVe(d.order_id);
      if (!v) continue;
      let moc: string | null = null;
      if (!v.thieu) moc = bayGio;
      else if (v.ngayDiThieuSomNhat !== null && daToiNgayDi({ ngayDi: v.ngayDiThieuSomNhat, bayGio })) moc = mocGocHanChoVe({ ngayDi: v.ngayDiThieuSomNhat, lucDuyet: d.created_at });
      if (moc === null) continue;
      const kq = await db.batch(loChup(db, d, moc, nguoiPhat, bayGio));
      if ((kq[0]!.meta.changes ?? 0) > 0) so++;
    } catch (e) {
      console.error(JSON.stringify({ level: "error", event: "tinh_han_khi_du_ve_loi_don", orderId: d.order_id, name: e instanceof Error ? e.name : "loi" }));
    }
  }
  return so;
}

/** Bọc cho Cron: chạy dưới tác nhân TINH_HAN_KHI_DU_VE; không ném. Trả tên lỗi khi hỏng (gốc lắp ráp báo thư lỗi việc định giờ), `null` khi thành. */
export async function chupHanChoVeAnToan(env: Pick<Env, "DB">, hoiVe: HoiVeChoHan): Promise<string | null> {
  try {
    const so = await chupHanChoVeDinhGio(env.DB, hoiVe, TINH_HAN_KHI_DU_VE);
    if (so > 0) console.log(JSON.stringify({ level: "info", event: "tinh_han_khi_du_ve", so }));
    return null;
  } catch (e) {
    const name = e instanceof Error ? e.name : "unknown";
    console.warn(JSON.stringify({ level: "warn", event: "tinh_han_khi_du_ve_loi", name }));
    return name;
  }
}
