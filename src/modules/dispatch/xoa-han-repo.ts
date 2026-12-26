// «XOÁ HẲN» ĐƠN, phần của dispatch (ADR-0288 Đ3 mục 1; migration 0243): phân công, sổ Nhận / Từ chối, lời mời, Bán hàng phụ trách.
import { defineSql } from "../../shared/sql-registry.ts";
import { phanXoaHan, sqlDem, sqlGac, sqlXoa, type BangXoaHan, type CauXoaHan } from "../../shared/xoa-han-sql.ts";

const THEO_DON = (x: string) => `order_id ${x}`;
const BANG: readonly BangXoaHan[] = [["dsp_assignment", THEO_DON], ["dsp_release_event", THEO_DON], ["dsp_sales_invite", THEO_DON], ["dsp_sales_owner", THEO_DON]];
const DEM = defineSql("dispatch", "xoa_han_dem", sqlDem(BANG));
const GAC = defineSql("dispatch", "xoa_han_gac", sqlGac(BANG));
const XOA_DSP_ASSIGNMENT = defineSql("dispatch", "xoa_han_dsp_assignment", sqlXoa(BANG[0]!));
const XOA_DSP_RELEASE_EVENT = defineSql("dispatch", "xoa_han_dsp_release_event", sqlXoa(BANG[1]!));
const XOA_DSP_SALES_INVITE = defineSql("dispatch", "xoa_han_dsp_sales_invite", sqlXoa(BANG[2]!));
const XOA_DSP_SALES_OWNER = defineSql("dispatch", "xoa_han_dsp_sales_owner", sqlXoa(BANG[3]!));
const CAU: CauXoaHan = { dem: DEM, gac: GAC, xoa: [XOA_DSP_ASSIGNMENT, XOA_DSP_RELEASE_EVENT, XOA_DSP_SALES_INVITE, XOA_DSP_SALES_OWNER] };
export const xoaHanPhanCong = phanXoaHan(CAU);
