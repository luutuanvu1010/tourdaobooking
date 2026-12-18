// ADR-0258 Đ3 (chủ chọn 1-a, 11/12/2026) qua ROUTE THẬT: đơn đối tác gửi lúc công tắc «Đối tác không nhập nơi đón» BẬT được xác nhận ngay dù lượt còn chữ tạm; Điều phối xe KHÔNG xếp
// lượt đó lên xe (409, lý do giữ CHUA_CO_NOI_DON «Lượt đưa đón chưa có nơi đón», người xử lý Văn phòng; không mở suất nào); vai nội bộ điền nơi đón bằng «Sửa đưa đón» xong thì xếp được
// và điểm đón mang nơi thật. Chạy CẢ ứng dụng trên SQLite thật, đồng hồ giả (tests/audit/dieu-phoi-khung.mjs). Tên khách GIẢ.
import { mock, test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { ADM, DRIVER, LOC, NGAY, PARTNER, SALES, SUP, batDongHo, chiTiet, setup, taoChuyen, uuid, xe } from "../../../tests/audit/dieu-phoi-khung.mjs";
import { khaiKhongCanKiemVe } from "../../../tests/audit/harness.mjs";
import { NOI_DON_CHUA_GHI } from "../../shared/chang-dua-don.ts";

type W = any;
const xep = async (w: W, tripId: string, legId: string, soSuat: number) =>
  w.call("POST", `/api/van-chuyen/chuyen/${tripId}/phan-bo`, { as: SALES, body: { version: (await chiTiet(w, tripId)).chuyen.version, requestId: uuid(), chang: [{ legId, soSuat }] } });
const suatMo = (w: W, tripId: string): number => w.q("SELECT count(*) c FROM vc_trip_allocation WHERE trip_id = ? AND valid_to_at IS NULL", tripId)[0].c;

test("ADR-0258 Đ3: đơn đối tác không nơi đón ⇒ xác nhận ngay (nhánh B); xếp lượt đó 409 CHUA_CO_NOI_DON, không mở suất; điền nơi đón bằng «Sửa đưa đón» ⇒ xếp được, điểm đón mang nơi thật", async () => {
  const tat = batDongHo();
  try {
    const w = setup();
    khaiKhongCanKiemVe(w.sqlite, "ZA1"); // ADR-0276 Đ1: dịch vụ mẫu khai RÕ «không cần kiểm vé» (đường miễn) để bài giữ nghĩa «đơn thường, xác nhận ngay»
    const bat = await w.call("POST", "/api/cai-dat/noi-don-doi-tac", { as: SUP, body: { bat: true } });
    assert.equal(bat.status, 200, bat.text);
    mock.timers.tick(5); // đồng hồ đóng băng: dòng công tắc vừa ghi có hiệu lực từ «bây giờ + 1 ms»
    const lap = await w.call("POST", "/api/orders", {
      as: PARTNER,
      body: {
        customerName: "Tên Giả Của Trình Duyệt", customerPhone: "0966666666",
        services: [{
          kind: "catalog", catalogCode: "ZA1", pax: { adult: 2, child: 0, senior: 0, infant: 0 }, catalogPriceSeen: { adult: 777000 }, departDate: NGAY, pickupChoice: "DON",
          legs: [{ direction: "OUT", pickupDate: NGAY, pickupTime: "13:00", pickupLocationId: null, pickupPlace: "", dropoffLocationId: LOC, dropoffPlace: "" }],
        }],
      },
    });
    assert.equal(lap.status, 201, lap.text);
    const o = lap.json.order;
    const legId = o.services[0].legs[0].id as string;
    const gui = await w.call("POST", `/api/orders/${o.id}/gui-don`, { as: PARTNER, body: {} });
    assert.equal(gui.status, 200, gui.text);
    assert.equal(gui.json.nhanh, "B", "chữ tạm không còn đẩy đơn sang văn phòng");
    assert.equal(w.q("SELECT status s FROM orders WHERE id = ?", o.id)[0].s, "confirmed");
    assert.deepEqual({ ...w.q("SELECT pickup_location_id l, pickup_place p FROM ord_transfer_leg WHERE id = ?", legId)[0] }, { l: null, p: NOI_DON_CHUA_GHI });

    const t = await taoChuyen(w, { xe: xe(w), taiXe: `pty-${DRIVER}` });
    const chan = await xep(w, t.chuyen.id, legId, 2);
    assert.equal(chan.status, 409, chan.text);
    assert.equal(chan.json.error.code, "chang_khong_hop_le");
    assert.deepEqual(chan.json.error.lyDo.map((l: any) => [l.ma, l.loiNhan, l.aiXuLy]), [["CHUA_CO_NOI_DON", `Lượt đưa đón chưa có nơi đón: ${o.orderCode}`, "VAN_PHONG"]]);
    assert.equal(suatMo(w, t.chuyen.id), 0, "không mở suất nào");
    assert.equal(w.q("SELECT count(*) c FROM vc_trip_stop WHERE trip_id = ?", t.chuyen.id)[0].c, 0, "không dựng điểm dừng «chưa có nơi đón»");

    // Vai nội bộ (Quản trị) điền nơi đón bằng «Sửa đưa đón» của đơn đã xác nhận.
    const leg = (await w.call("GET", `/api/orders/${o.id}`, { as: ADM })).json.order.services[0].legs[0];
    const sua = await w.call("PUT", `/api/orders/${o.id}/legs/${legId}`, {
      as: ADM,
      body: { expectedUpdatedAt: leg.updatedAt, leg: { direction: "OUT", pickupDate: NGAY, pickupTime: "13:00", pickupLocationId: null, pickupPlace: "Khách sạn Nơi Đón Thật", dropoffLocationId: LOC, dropoffPlace: "" } },
    });
    assert.equal(sua.status, 200, sua.text);
    const ok = await xep(w, t.chuyen.id, legId, 2);
    assert.equal(ok.status, 200, ok.text);
    assert.equal(suatMo(w, t.chuyen.id), 2);
    const diemDon = (await chiTiet(w, t.chuyen.id)).diem.filter((d: any) => d.loai === "PICKUP");
    assert.equal(diemDon.length, 1);
    assert.equal(diemDon[0].tenNoi, "Khách sạn Nơi Đón Thật");
  } finally {
    tat();
  }
});
