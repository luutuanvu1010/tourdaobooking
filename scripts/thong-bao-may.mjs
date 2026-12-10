// Thông báo macOS kèm tiếng và giữ máy thức, dùng chung cho lệnh nhập bản chính và bộ theo dõi nền (ADR-0261). Lỗi gì cũng bỏ qua.
import { spawn } from "node:child_process";

/** Thông báo macOS kèm tiếng (cùng cách hook báo tin cấp máy). Chữ đi qua tham số (argv), không ghép vào mã AppleScript. */
export function thongBao(tieuDe, noiDung) {
  try {
    const p = spawn("osascript", ["-e", "on run argv", "-e", 'display notification (item 2 of argv) with title (item 1 of argv) sound name "Glass"', "-e", "end run", String(tieuDe), String(noiDung)], { stdio: "ignore" });
    p.on("error", () => {});
  } catch {
    /* không có osascript (không phải macOS) — bỏ qua */
  }
}

/** Giữ máy thức tới khi CHÍNH tiến trình này thoát (`caffeinate -w <pid>` tự dừng theo). */
export function giuThuc() {
  try {
    const p = spawn("caffeinate", ["-i", "-w", String(process.pid)], { stdio: "ignore", detached: true });
    p.on("error", () => {});
    p.unref();
  } catch {
    /* không có caffeinate (không phải macOS) — bỏ qua */
  }
}
