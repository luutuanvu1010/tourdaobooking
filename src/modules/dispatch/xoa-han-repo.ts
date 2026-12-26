// «XOÁ HẲN» ĐƠN, phần của dispatch (ADR-0288 Đ3 mục 1; migration 0243): phân công, sổ Nhận / Từ chối, lời mời, Bán hàng phụ trách.
import { dungCauXoaHan, phanXoaHan } from "../../shared/xoa-han-sql.ts";

const THEO_DON = (x: string) => `order_id ${x}`;
export const xoaHanPhanCong = phanXoaHan(
  dungCauXoaHan("dispatch", [["dsp_assignment", THEO_DON], ["dsp_release_event", THEO_DON], ["dsp_sales_invite", THEO_DON], ["dsp_sales_owner", THEO_DON]]),
);
