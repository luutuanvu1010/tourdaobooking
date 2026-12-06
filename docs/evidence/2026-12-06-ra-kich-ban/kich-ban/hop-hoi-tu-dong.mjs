// Bản chép 06/12/2026 của docs/evidence/2026-11-13-buoc-1-khung-chung/kich-ban/hop-hoi-tu-dong.mjs (bản 13/11 là hồ sơ có ngày, giữ nguyên).
// Vì sao chép: đợt G1 gỡ lớp cũ (01/12/2026, lần lưu 6c56d4eee) đổi hai nút của hộp hỏi chung `hoiXacNhan` (web/bang-truot.ts): nút đồng ý `.btn-danger` →
// `.nut[data-tong="nguy-hiem"]`, nút giữ `.btn:not(.btn-danger)` → `.nut[data-cap="phu"]`. Bản 13/11 chỉ tìm `.sheet-foot-xac-nhan .btn-danger` nên không thấy nút,
// không trả lời, và kịch bản nào bấm qua hộp hỏi đều kẹt «hết giờ chờ».
// Bản này nhận CẢ HAI thế hệ nút: nút đồng ý = `[data-tong="nguy-hiem"]` hoặc `.btn-danger` trong `.sheet-foot-xac-nhan`; nút giữ = nút CÒN LẠI trong chân hộp
// (cũ: `.btn` không đỏ; mới: `.nut[data-cap="phu"]`). Cách hỏi giữ y nguyên bản 13/11: hỏi `window.__traLoiHopHoi` nếu kịch bản cài, không thì `window.confirm`
// (kịch bản phải cài hàm giả, không bao giờ để confirm gốc của trình duyệt), với câu hỏi = `<p>` trong `.sheet-body`, rồi bấm nút đồng ý hoặc nút giữ.
// Tên xuất giữ `HOP_HOI_TU_DONG` nên bản chép của một kịch bản chỉ đổi dòng import. Cờ cài đặt đổi tên (`__hopHoiTuDongG1`) để nếu một trang lỡ được tiêm cả
// bản 13/11 thì bản này vẫn cài được (bản 13/11 không đánh dấu hộp khi không thấy nút, nên hai bộ không giành nhau).
// Thêm so với bản 13/11: cờ `window.__hopHoiTuDongTat = true` tạm tắt việc tự trả lời — cho bước muốn TỰ đọc nguyên văn hộp (chữ, nút, axe, ảnh) rồi tự bấm; bước đó
// phải đặt lại cờ về false khi xong (hộp chưa được đánh dấu nên sau khi bật lại, bộ này vẫn trả lời hộp kế tiếp). Bản 13/11 không có lối này nên bước kiểu đó của
// `2026-11-25-khung-goc-dot-c/kich-ban/hoa-hong-smoke.mjs` (K, T) đỏ từ 25/11: hộp bị tự bấm trước khi kịch bản kịp đọc.
// Danh sách kịch bản nạp bản này và kết quả chạy: README-kich-ban.md cùng thư mục.
export const HOP_HOI_TU_DONG = `(() => {
  if (window.__hopHoiTuDongG1) return true;
  window.__hopHoiTuDongG1 = true;
  const tra = () => {
    if (window.__hopHoiTuDongTat) return;
    const hop = document.querySelector('.sheet[role="alertdialog"]:not([data-da-tra])');
    const nguy = hop && hop.querySelector('.sheet-foot-xac-nhan [data-tong="nguy-hiem"], .sheet-foot-xac-nhan .btn-danger');
    if (!nguy) return;
    hop.setAttribute('data-da-tra', '1');
    const cau = (hop.querySelector('.sheet-body p') || {}).textContent || '';
    const hoi = typeof window.__traLoiHopHoi === 'function' ? window.__traLoiHopHoi : window.confirm;
    const dongY = !!hoi(cau.trim());
    const giu = [...hop.querySelectorAll('.sheet-foot-xac-nhan button')].find((b) => b !== nguy);
    setTimeout(() => (dongY ? nguy : giu).click(), 0);
  };
  new MutationObserver(tra).observe(document, { childList: true, subtree: true });
  return true;
})();`;
