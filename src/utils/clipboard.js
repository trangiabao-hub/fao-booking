/**
 * Copy text vào clipboard với fallback execCommand cho webview cũ / ngữ cảnh không HTTPS.
 * Trả về true nếu copy thành công.
 */
export async function copyTextToClipboard(text) {
  const value = String(text ?? "");

  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(value);
      return true;
    }
  } catch {
    /* rơi xuống fallback bên dưới */
  }

  return copyWithExecCommand(value);
}

/**
 * Copy ảnh PNG vào clipboard. Trả về false khi trình duyệt / webview không hỗ trợ ghi ảnh.
 * Nhận cả Promise<Blob>: Safari chỉ cho ghi clipboard ngay trong cú bấm,
 * nên phải gọi write() trước rồi mới chờ ảnh vẽ xong.
 */
export async function copyImageToClipboard(pngBlobOrPromise) {
  if (typeof ClipboardItem === "undefined" || !navigator.clipboard?.write) {
    return false;
  }
  const png = Promise.resolve(pngBlobOrPromise).then(async (blob) => {
    if (!blob) throw new Error("empty image");
    return blob.type === "image/png"
      ? blob
      : new Blob([await blob.arrayBuffer()], { type: "image/png" });
  });
  try {
    await navigator.clipboard.write([new ClipboardItem({ "image/png": png })]);
    return true;
  } catch {
    return false;
  }
}

function copyWithExecCommand(value) {
  try {
    const textarea = document.createElement("textarea");
    textarea.value = value;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.top = "0";
    textarea.style.left = "0";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}
