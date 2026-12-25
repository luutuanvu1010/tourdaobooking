// Sổ vàng golden/cua-ve-han-muc-doi-tac.json — cửa mở vé và hạn mức trả sau của đơn đối tác (ADR-0282, chủ dự án duyệt 25/12/2026). Tệp ca chép 21 dòng của bảng «xong khi»;
// mọi ca còn «chờ chủ dự án hoặc Kế toán xác nhận từng đồng» (AI không tự đánh dấu).
// LỚP 1: ca tự cân. LỚP 2: chạy từng ca của TỆP trên ứng dụng thật, số lấy từ tệp. Các bài `src/cua-ve-theo-cong-no.test.ts`, `src/han-muc-theo-cong-no.test.ts` kiểm thêm biên và câu chữ.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import {
  BEN, DT, HDV, KT, KT2, NCC, QL, SALES, benKiaDaNhan, capHanMuc, dichVuDau, donA, donB, donC, dung, dvBaLoai, dvCoPhi, dvMau, ghiNop, ghiThay, khoiVe, lapDon, loi, manHanMuc,
  nopThang, nopVaXacNhan, phieu, phuTrach, suaSoKhach, than, thu, tienVe, tuChoiNop, xacNhanNop,
} from "../tests/audit/cua-ve-han-muc-khung.mjs";
import { deXuatTraNgay, docVuotHanMuc } from "./shared/vuot-han-muc.ts";

const ROOT = join(fileURLToPath(new URL(".", import.meta.url)), "..");
const cases = (JSON.parse(readFileSync(join(ROOT, "golden/cua-ve-han-muc-doi-tac.json"), "utf8")) as { cac_ca: any[] }).cac_ca;

test("sổ vàng cửa vé và hạn mức LỚP 1: đủ 21 dòng của bảng, mỗi dòng một ca, ca chờ xác nhận không có tên người", () => {
  assert.deepEqual(cases.map((c) => c.dong).sort((a, b) => a - b), Array.from({ length: 21 }, (_, i) => i + 1));
  assert.equal(new Set(cases.map((c) => c.ma)).size, 21, "mã ca không trùng");
  for (const c of cases) {
    if (c.xac_nhan.trang_thai === "cho_xac_nhan") assert.deepEqual([c.xac_nhan.nguoi, c.xac_nhan.ngay], [null, null], c.ma);
    else assert.ok(c.xac_nhan.trang_thai === "da_xac_nhan" && c.xac_nhan.nguoi && c.xac_nhan.ngay, c.ma);
    assert.ok(Number.isInteger(c.dau_vao.doi_tac_tra) && c.dau_vao.doi_tac_tra > 0, `${c.ma}: số đối tác trả Công ty`);
  }
});

test("sổ vàng cửa vé LỚP 1: ở mọi bước có đáp án, vé mở khi và chỉ khi Công nợ còn lại của Phiếu ≤ 0", () => {
  let dem = 0;
  for (const c of cases.filter((x) => x.loai === "cua_ve")) {
    assert.ok(c.kich_ban.length >= 1, c.ma);
    for (const k of c.kich_ban) {
      assert.ok(["a", "b", "c"].includes(k.nhom), `${c.ma}: nhóm`);
      const coDapAn = k.buoc.filter((b: any) => b.phieu_con !== undefined);
      assert.ok(coDapAn.length >= 1, `${c.ma} «${k.ten}»: phải có ít nhất một bước mang đáp án`);
      for (const b of coDapAn) {
        assert.ok(Number.isInteger(b.phieu_con), `${c.ma} «${k.ten}»: tiền là số nguyên đồng`);
        assert.equal(b.ve_mo, b.phieu_con <= 0, `${c.ma} «${k.ten}», bước ${b.lenh}: Phiếu còn ${b.phieu_con}`);
        dem++;
      }
    }
  }
  assert.ok(dem >= 30, `chống bài rỗng: ${dem} bước có đáp án`);
});

test("sổ vàng hạn mức LỚP 1: số đo là số đối tác trả Công ty; qua khi và chỉ khi số đo (hoặc phần tăng của Tổng công nợ) không vượt hạn mức khả dụng", () => {
  let dem = 0;
  for (const c of cases.filter((x) => x.loai === "han_muc")) {
    let hanMuc: number | null = null;
    for (const b of c.buoc) {
      if (b.lenh === "the_gioi_moi") hanMuc = null;
      if (b.lenh === "cap_han_muc") hanMuc = b.so_tien;
      if (b.lenh === "kiem_han_muc") assert.equal((hanMuc ?? NaN) - b.dang_no, b.kha_dung, `${c.ma}: khả dụng = hạn mức − đang nợ`);
      if (b.lenh === "luu_don") {
        assert.equal(b.so_do, c.dau_vao.doi_tac_tra, `${c.ma}: số đo`);
        const traSauDungDuoc = b.so_do <= b.kha_dung;
        // «Thanh toán ngay» luôn được, kể cả khi còn hạn mức (ADR-0285 Đ1); đơn Trả sau qua đúng khi dùng được.
        assert.equal(b.qua, b.hinh_thuc === "PREPAID" || traSauDungDuoc, `${c.ma}: lưu ${b.hinh_thuc}`);
        assert.equal(b.ma_loi ?? null, b.qua ? null : "vuot_han_muc", `${c.ma}: mã lỗi`);
        dem++;
      }
      if (b.lenh === "sua_so_khach") {
        assert.equal(b.qua, b.phan_tang_cong_no <= 0 || b.phan_tang_cong_no <= b.kha_dung, `${c.ma}: sửa số khách`);
        if (!b.qua) assert.equal(b.tra_phan_vuot, b.phan_tang_cong_no - b.kha_dung, `${c.ma}: phần vượt (ADR-0285 Đ2)`);
        // Chính số của ca: giá và hoa hồng mỗi khách × số khách trước / sau phải ra đúng hai «phần tăng» đã ghi.
        const { gia, hoa_hong_moi_khach: hh, so_khach: truoc } = c.dau_vao;
        const tong = (sk: any, don: (loai: string) => number) => ["nguoi_lon", "tre_em", "nguoi_cao_tuoi"].reduce((s, l) => s + (sk[l] ?? 0) * don(l), 0);
        assert.equal(tong(b.so_khach, (l) => gia[l]) - tong(truoc, (l) => gia[l]), b.phan_tang_gia_ban, `${c.ma}: phần tăng giá bán`);
        assert.equal(tong(b.so_khach, (l) => gia[l] - hh[l]) - tong(truoc, (l) => gia[l] - hh[l]), b.phan_tang_cong_no, `${c.ma}: phần tăng Tổng công nợ`);
        dem++;
      }
    }
  }
  assert.ok(dem >= 8, `chống bài rỗng: ${dem} lệnh có đáp án`);
});

// ---------------------------------------------------------------------------------------------------------------------------------------------------
// LỚP 2: chạy TỪNG CA của tệp trên ứng dụng thật (SQLite tạm đủ migration). Số lấy từ tệp ca, không chép tay ở đây; lệnh, vai hay dịch vụ lạ ⇒ đỏ, không bỏ qua.
// ---------------------------------------------------------------------------------------------------------------------------------------------------
type The = Awaited<ReturnType<typeof dung>>;
const VAI: Record<string, string> = { DOI_TAC: DT, BAN_HANG: SALES, HUONG_DAN_VIEN: HDV, KE_TOAN: KT, KE_TOAN_KHAC: KT2, NGUOI_LAP: QL };
const tra = <T>(bang: Record<string, T>, khoa: string, ten: string): T => {
  assert.ok(Object.hasOwn(bang, khoa), `${ten}: «${khoa}» chưa có trong bảng của bài`);
  return bang[khoa];
};
const dat = (r: { status: number; text: string }, ma: number, ten: string) => assert.equal(r.status, ma, `${ten}: ${r.text}`);
const khachCua = (k: any) => ({ adult: k.nguoi_lon, child: k.tre_em, senior: k.nguoi_cao_tuoi });
const dungTheoCa = (v: any): Promise<The> => dung({
  ...(v.hoa_hong_moi_khach
    ? { moiKhach: v.hoa_hong_moi_khach.nguoi_lon, theoLoai: { treEm: v.hoa_hong_moi_khach.tre_em, nguoiCaoTuoi: v.hoa_hong_moi_khach.nguoi_cao_tuoi } }
    : { tyLeBp: v.hoa_hong_ty_le_bp }),
  phi: v.dich_vu === "co_phi", checkin: v.tra_luc_checkin === true,
});
const dichVuCua = (v: any): unknown[] => [tra<() => unknown>({
  mau: () => dvMau(), quay: () => dvMau("ZQ1"), co_phi: () => dvCoPhi(v.phi_moi_khach), ba_loai: () => dvBaLoai(khachCua(v.so_khach)),
}, v.dich_vu, "dịch vụ")()];
/** Số đầu vào của ca phải đúng là số của đơn vừa dựng: phải thu bán lẻ và Tổng công nợ của Phiếu. */
async function soDau(w: The, id: string, v: any, ten: string) {
  assert.equal((await tienVe(w, id)).phaiThu, v.gia_ban_le, `${ten}: giá bán của đơn`);
  assert.equal((await phieu(w, id))?.tong, v.doi_tac_tra, `${ten}: đối tác trả Công ty`);
}

for (const c of cases.filter((x) => x.loai === "cua_ve")) for (const k of c.kich_ban) {
  test(`sổ vàng cửa vé LỚP 2 ${c.ma} (${k.nhom}) «${k.ten}»: Phiếu và cờ mở vé của mã thật đúng từng bước của tệp`, async () => {
    const w = await dungTheoCa(c.dau_vao);
    const them = {
      ...(c.dau_vao.khach_da_dua_doi_tac ? { declaredDeposit: c.dau_vao.khach_da_dua_doi_tac } : {}),
      ...(c.dau_vao.tra_luc_checkin ? { traLucCheckin: true } : {}),
    };
    if (k.nhom === "c") assert.equal(c.dau_vao.dich_vu, "mau", "nhóm (c) của khung chỉ lập dịch vụ mẫu");
    const id: string = k.nhom === "c" ? await donC(w, QL, them) : await tra<any>(lapDon, k.nhom, "nhóm")(w, them, dichVuCua(c.dau_vao));
    phuTrach(w, id);
    await soDau(w, id, c.dau_vao, c.ma);
    for (const [i, b] of k.buoc.entries()) {
      const ten = `${c.ma} «${k.ten}» bước ${i + 1} ${b.lenh}`;
      await tra<() => Promise<void>>({
        thu: async () => dat(await thu(w, id, tra(VAI, b.ai, ten), b.so_tien, b.nguoi_thu === "quay" ? { nhaCungCapPartyId: NCC } : b.nguoi_thu), 201, ten),
        ben_kia_da_nhan: async () => dat(await benKiaDaNhan(w, id), 200, ten),
        ke_toan_ghi_nop: async () => dat(await nopThang(w, id, b.so_tien, tra({ BAN_HANG: `pty-${SALES}`, DOI_TAC: BEN }, b.ben, ten)), 201, ten),
        ghi_khoan_nop: async () => dat(await (b.ai === "DOI_TAC" ? ghiNop : ghiThay)(w, id, b.so_tien, b.khai_kem ?? undefined, tra(VAI, b.ai, ten)), 201, ten),
        xac_nhan_khoan_nop: async () => dat(await xacNhanNop(w, id, tra(VAI, b.ai, ten)), 200, ten),
        tu_choi_khoan_nop: async () => dat(await tuChoiNop(w, id), 200, ten),
        nop_va_xac_nhan: async () => { await nopVaXacNhan(w, id, k.nhom, b.so_tien); },
      }, b.lenh, ten)();
      if (b.phieu_con === undefined) continue;
      assert.equal((await phieu(w, id))?.conLai, b.phieu_con, `${ten}: Công nợ còn lại của Phiếu`);
      assert.equal((await khoiVe(w, id)).thuDu, b.ve_mo, `${ten}: vé ${b.ve_mo ? "phải mở" : "phải khoá"}`);
    }
  });
}

const dong = (n: number) => `${n.toLocaleString("vi-VN")} ₫`;
for (const c of cases.filter((x) => x.loai === "han_muc")) {
  test(`sổ vàng hạn mức LỚP 2 ${c.ma}: số đo, hạn mức khả dụng, qua hay từ chối của mã thật đúng từng lệnh của tệp`, async () => {
    const v = c.dau_vao;
    let w = await dungTheoCa(v);
    let id = "";
    const khaDung = async (muon: number, ten: string) => assert.equal((await manHanMuc(w, BEN))?.conDuocDung, muon, `${ten}: hạn mức khả dụng`);
    for (const [i, b] of c.buoc.entries()) {
      const ten = `${c.ma} bước ${i + 1} ${b.lenh}`;
      await tra<() => Promise<void>>({
        the_gioi_moi: async () => { w = await dungTheoCa(v); id = ""; },
        cap_han_muc: async () => dat(await capHanMuc(w, BEN, b.so_tien), 201, ten),
        don_tra_sau_da_xac_nhan: async () => {
          id = await tra<any>({ DOI_TAC: donA, BAN_HANG: donB }, b.ai, ten)(w, { paymentTerm: "CREDIT" }, dichVuCua(v));
          await soDau(w, id, v, ten);
        },
        kiem_han_muc: async () => {
          await khaDung(b.kha_dung, ten);
          assert.equal((await manHanMuc(w, BEN))?.dangNo, b.dang_no, `${ten}: đang nợ`);
        },
        luu_don: async () => {
          await khaDung(b.kha_dung, ten);
          const doiTac = tra({ DOI_TAC: true, BAN_HANG: false }, b.ai, ten);
          const r = await w.call("POST", "/api/orders", { as: tra(VAI, b.ai, ten), body: than({ paymentTerm: b.hinh_thuc, ...(doiTac ? {} : { bookerPartyId: BEN }) }, dichVuCua(v)) });
          if (!b.qua) {
            assert.deepEqual([loi(r).status, loi(r).ma], [409, b.ma_loi], `${ten}: ${r.text}`);
            if (b.ma_loi === "vuot_han_muc" && !doiTac) assert.ok(loi(r).cau.includes(`đối tác trả Công ty ${dong(b.so_do)},`), `${ten}: câu từ chối nêu số đo — ${loi(r).cau}`);
            return;
          }
          dat(r, 201, ten);
          if (!b.xac_nhan_luon) return;
          id = r.json.order.id;
          dat(doiTac ? await w.call("POST", `/api/orders/${id}/gui-don`, { as: DT, body: {} }) : await w.call("POST", `/api/orders/${id}/status`, { as: SALES, body: { status: "confirmed" } }), 200, `${ten}: xác nhận`);
          assert.equal((await phieu(w, id))?.tong, b.so_do, `${ten}: số đo = Tổng công nợ của Phiếu`);
        },
        tra_ngay: async () => {
          dat(await ghiThay(w, id, b.so_tien), 201, ten);
          dat(await xacNhanNop(w, id), 200, `${ten}: Kế toán xác nhận`);
        },
        sua_so_khach: async () => {
          await khaDung(b.kha_dung, ten);
          const so = async () => [(await tienVe(w, id)).phaiThu, (await phieu(w, id))!.tong];
          const truoc = await so();
          const r = await suaSoKhach(w, id, dichVuDau(w, id), khachCua(b.so_khach));
          const sau = await so();
          if (b.qua) {
            dat(r, 200, ten);
            assert.deepEqual([sau[0] - truoc[0], sau[1] - truoc[1]], [b.phan_tang_gia_ban, b.phan_tang_cong_no], `${ten}: phần tăng giá bán, Tổng công nợ`);
          } else {
            assert.deepEqual([loi(r).status, loi(r).ma], [409, b.ma_loi], `${ten}: ${r.text}`);
            assert.ok(loi(r).cau.includes(`Số tiền tăng thêm ${dong(b.phan_tang_cong_no)} `), `${ten}: câu từ chối nêu phần tăng — ${loi(r).cau}`);
            assert.deepEqual(sau, truoc, `${ten}: bị từ chối thì không ghi gì`);
            const nop = (await w.call("GET", `/api/orders/${id}/cong-no-dai-ly`, { as: SALES })).json.phieu.nop;
            assert.deepEqual(deXuatTraNgay(docVuotHanMuc(r.json.error)!, nop)?.nut.map((n) => n.soTien), [b.tra_phan_vuot, b.tra_het], `${ten}: hai lựa chọn trả ngay`);
          }
        },
      }, b.lenh, ten)();
    }
  });
}
