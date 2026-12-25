/**
 * TBS GROUP QMS — GOOGLE DRIVE 5 TB BRIDGE (BACKUP + EVIDENCE PHOTOS)
 * =====================================================================
 * HƯỚNG DẪN CÀI ĐẶT (chỉ mất 3 phút):
 * 1. Tạo 1 thư mục trên Google Drive 5 TB (VD: "TBS_QMS_DATA").
 *    Copy FOLDER_ID từ URL: https://drive.google.com/drive/folders/<FOLDER_ID>
 * 2. Mở https://script.google.com -> Dự án mới -> Xóa code cũ -> Dán toàn bộ file này vào.
 * 3. Đổi SECRET_KEY thành 1 chuỗi bí mật bất kỳ (VD: "TBS_QMS_2027_SECRET") và dán FOLDER_ID.
 * 4. Bấm "Triển khai" (Deploy) -> "Tùy chọn triển khai mới" (New deployment):
 *    - Loại: "Ứng dụng web" (Web app)
 *    - Thực thi với tư cách: "Tôi" (Me)
 *    - Người có quyền truy cập: "Bất kỳ ai" (Anyone)
 *    -> Bấm Triển khai -> Cấp quyền -> Copy URL Web App.
 * 5. Trên Vercel -> Settings -> Environment Variables, thêm 2 biến:
 *    - GDRIVE_WEBHOOK_URL = <URL Web App vừa copy>
 *    - GDRIVE_SECRET      = <SECRET_KEY vừa đặt>
 * 6. Redeploy Vercel là xong!
 */

const FOLDER_ID = "DAN_FOLDER_ID_CUA_BAN_VAO_DAY";
const SECRET_KEY = "DAN_SECRET_KEY_CUA_BAN_VAO_DAY";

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
      const blob = Utilities.newBlob(body.content || "{}", "application/json", fileName);
      const file = folder.createFile(blob);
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
