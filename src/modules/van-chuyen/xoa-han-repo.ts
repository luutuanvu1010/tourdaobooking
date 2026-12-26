// «XOÁ HẲN» ĐƠN, phần của van-chuyen (ADR-0288 Đ3 mục 3; migration 0243). Suất khách, bản chốt danh sách và mốc gọi báo của khách thuộc đơn mất hẳn; CHUYẾN, sự kiện chuyến, chi phí
// chuyến ở lại vì chuyến có thể chở khách đơn khác. Sự kiện chuyến là nhật ký của chuyến: giữ dòng, chỉ bỏ con trỏ tới suất đã mất. Địa chỉ chữ tự do ở điểm dừng chỉ phục vụ khách của
// đơn bị xoá thì ghi đè bằng chữ giữ chỗ; điểm còn khách đơn khác, hay điểm lấy từ danh mục, giữ nguyên.
import { defineSql } from "../../shared/sql-registry.ts";
import { dungCauXoaHan, phanXoaHan } from "../../shared/xoa-han-sql.ts";

const CHANG = (x: string) => `leg_id IN (SELECT id FROM v_ord_leg_key WHERE order_id ${x})`;
const SUAT = (x: string) => `allocation_id IN (SELECT id FROM vc_trip_allocation WHERE ${CHANG(x)})`;
const CAU = dungCauXoaHan("van-chuyen", [
  ["vc_trip_manifest", SUAT],
  ["vc_trip_allocation", CHANG],
  ["vc_leg_appt_ack", CHANG],
]);
const CO_VE = "IN (SELECT order_id FROM v_ord_purge_ticket)";
/** ?1 = bây giờ, ?2 = người bấm. Khoá nơi của chữ tự do phải là «T:» + 64 ký tự hex (CHECK của bảng) ⇒ sinh ngẫu nhiên, không suy ngược được. */
const DIEM_DUNG = defineSql(
  "van-chuyen",
  "xoa_han_ghi_rong_diem_dung",
  `UPDATE vc_trip_stop SET place_text = 'Đã xoá hẳn', place_key = 'T:' || lower(hex(randomblob(32))), updated_at = ?1, updated_by = ?2
   WHERE place_text IS NOT NULL
     AND EXISTS (SELECT 1 FROM vc_trip_allocation s WHERE vc_trip_stop.id IN (s.board_stop_id, s.alight_stop_id) AND s.${CHANG(CO_VE)})
     AND NOT EXISTS (SELECT 1 FROM vc_trip_allocation s WHERE vc_trip_stop.id IN (s.board_stop_id, s.alight_stop_id) AND s.leg_id NOT IN (SELECT id FROM v_ord_leg_key WHERE order_id ${CO_VE}))`,
);
const SU_KIEN = defineSql("van-chuyen", "xoa_han_bo_tro_su_kien", `UPDATE vc_trip_event SET allocation_id = NULL, updated_at = ?1, updated_by = ?2 WHERE ${SUAT(CO_VE)}`);

export const xoaHanVanChuyen = phanXoaHan(CAU, (db, v) => [db.prepare(DIEM_DUNG).bind(v.at, v.by), db.prepare(SU_KIEN).bind(v.at, v.by)]);
