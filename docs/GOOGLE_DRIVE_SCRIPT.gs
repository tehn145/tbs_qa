/**
 * TBS GROUP QMS — GOOGLE DRIVE 5 TB BRIDGE (BACKUP MỖI 30 PHÚT + ẢNH LỖI)
 * =====================================================================
 * CÀI ĐẶT LẦN ĐẦU (3 phút):
 * 1. Tạo 1 thư mục trên Google Drive 5 TB (VD: "TBS_QMS_DATA").
 *    Copy FOLDER_ID từ URL: https://drive.google.com/drive/folders/<FOLDER_ID>
 * 2. Mở https://script.google.com -> Dự án mới -> Dán toàn bộ file này vào.
 * 3. Điền FOLDER_ID và SECRET_KEY (trùng GDRIVE_SECRET trên Vercel).
 * 4. Bấm "Triển khai" (Deploy) -> "Tùy chọn triển khai mới" (New deployment):
 *    - Loại: "Ứng dụng web" (Web app)
 *    - Thực thi với tư cách: "Tôi" (Me)
 *    - Người có quyền truy cập: "Bất kỳ ai" (Anyone)
 *    -> Copy URL Web App (/exec) dán vào GDRIVE_WEBHOOK_URL trên Vercel rồi Redeploy.
 *
 * CẬP NHẬT LÊN BẢN TỰ ĐỘNG 30 PHÚT (nếu đã cài trước đó):
 * 1. Giữ nguyên FOLDER_ID và SECRET_KEY cũ của bạn, chỉ dán đè phần hàm bên dưới.
 * 2. Bấm Lưu (Ctrl+S).
 * 3. Bấm "Triển khai" -> "Quản lý tùy chọn triển khai" -> biểu tượng bút chì
 *    -> Phiên bản: "Phiên bản mới" (New version) -> "Triển khai" (giữ nguyên URL cũ!).
 * 4. Chọn hàm `runAutoBackup30Min` trên thanh công cụ -> bấm "Chạy" (Run) 1 lần
 *    để cấp quyền kết nối tới https://tbs-qa.vercel.app và kiểm tra chạy thử.
 * 5. Ở thanh bên trái -> bấm "Trình kích hoạt" (Triggers, icon đồng hồ) -> "+ Thêm trình kích hoạt":
 *    - Hàm sẽ chạy: `runAutoBackup30Min`
 *    - Nguồn sự kiện: "Theo thời gian" (Time-driven)
 *    - Loại: "Đồng hồ hẹn giờ phút" (Minutes timer)
 *    - Khoảng thời gian: "Mỗi 30 phút" (Every 30 minutes)
 *    -> Bấm Lưu là hệ thống tự sao lưu 24/7 (chỉ ghi file mới khi có dữ liệu thay đổi!).
 */

const FOLDER_ID = "DAN_FOLDER_ID_CUA_BAN_VAO_DAY";
const SECRET_KEY = "DAN_SECRET_KEY_CUA_BAN_VAO_DAY";
const APP_URL = "https://tbs-qa.vercel.app";

function getOrCreateSubfolder(parent, name) {
  const it = parent.getFoldersByName(name);
  if (it.hasNext()) return it.next();
  return parent.createFolder(name);
}

function jsonOut(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON
  );
}

function doPost(e) {
  try {
    const body = JSON.parse(e.postData.contents || "{}");
    if (!SECRET_KEY || body.secret !== SECRET_KEY) {
      return jsonOut({ ok: false, error: "Unauthorized: sai GDRIVE_SECRET" });
    }

    const root = DriveApp.getFolderById(FOLDER_ID);

    if (body.action === "backup") {
      const folder = getOrCreateSubfolder(root, "Backups");
      const fileName = body.fileName || "TBS_QMS_backup_" + new Date().toISOString().slice(0, 10) + ".json";
      const content = body.content || "{}";
      let file = null;
      if (body.overwrite === true) {
        const existing = folder.getFilesByName(fileName);
        if (existing.hasNext()) {
          file = existing.next();
          file.setContent(content);
        }
      }
      if (!file) {
        const blob = Utilities.newBlob(content, "application/json", fileName);
        file = folder.createFile(blob);
      }
      return jsonOut({
        ok: true,
        fileId: file.getId(),
        fileName: file.getName(),
        url: file.getUrl(),
        sizeBytes: file.getSize(),
      });
    }

    if (body.action === "upload_photo") {
      const folder = getOrCreateSubfolder(root, "Evidence_Photos");
      const rawDataUrl = String(body.dataUrl || "");
      const m = rawDataUrl.match(/^data:([^;]+);base64,(.+)$/);
      if (!m) {
        return jsonOut({ ok: false, error: "dataUrl không hợp lệ" });
      }
      const mimeType = m[1] || "image/jpeg";
      const bytes = Utilities.base64Decode(m[2]);
      const fileName = body.fileName || "evidence_" + Date.now() + ".jpg";
      const blob = Utilities.newBlob(bytes, mimeType, fileName);
      const file = folder.createFile(blob);
      file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
      const fileId = file.getId();
      return jsonOut({
        ok: true,
        fileId: fileId,
        fileName: file.getName(),
        // Direct lightweight image preview URL for <img> tags
        imageUrl: "https://drive.google.com/thumbnail?id=" + fileId + "&sz=w1200",
        viewUrl: file.getUrl(),
      });
    }

    return jsonOut({ ok: false, error: "action không hỗ trợ" });
  } catch (err) {
    return jsonOut({ ok: false, error: String(err) });
  }
}

/**
 * Trigger chạy tự động mỗi 30 phút (miễn phí 24/7 trên Google Apps Script).
 * - Kiểm tra `updated_at` trên Supabase (~40 byte) trước khi tải full backup.
 * - Nếu không có thay đổi mới kể từ lần sao lưu trước -> bỏ qua (không rác Drive, không tốn egress).
 * - Nếu có dữ liệu mới -> tự chuyển ảnh base64 còn sót + lưu file `TBS_QMS_auto_YYYY-MM-DD_HH-mm.json`.
 */
function runAutoBackup30Min() {
  if (!SECRET_KEY || SECRET_KEY.indexOf("DAN_") === 0) {
    throw new Error("Vui lòng điền đúng SECRET_KEY trước khi chạy runAutoBackup30Min.");
  }

  const props = PropertiesService.getScriptProperties();
  const lastUpdatedAt = props.getProperty("LAST_BACKUP_UPDATED_AT") || "";
  const query = lastUpdatedAt ? "?since=" + encodeURIComponent(lastUpdatedAt) : "";
  const endpoint = APP_URL.replace(/\/+$/, "") + "/api/cron/backup" + query;

  const res = UrlFetchApp.fetch(endpoint, {
    method: "get",
    headers: {
      Authorization: "Bearer " + SECRET_KEY,
    },
    muteHttpExceptions: true,
  });

  const code = res.getResponseCode();
  const text = res.getContentText() || "{}";
  let data;
  try {
    data = JSON.parse(text);
  } catch (err) {
    throw new Error("Phản hồi không phải JSON (HTTP " + code + "): " + text.slice(0, 300));
  }

  if (code < 200 || code >= 300 || !data.ok) {
    throw new Error("Auto backup lỗi (HTTP " + code + "): " + (data.error || text.slice(0, 300)));
  }

  if (data.cloudUpdatedAt) {
    props.setProperty("LAST_BACKUP_UPDATED_AT", String(data.cloudUpdatedAt));
  }

  if (data.skipped) {
    Logger.log("Bỏ qua: không có thay đổi mới kể từ " + lastUpdatedAt);
  } else {
    Logger.log(
      "Đã sao lưu: " +
        data.fileName +
        " (" +
        (data.dbSizeKB || 0) +
        " KB, chuyển " +
        (data.offloadedPhotos || 0) +
        " ảnh mới)"
    );
  }
}
