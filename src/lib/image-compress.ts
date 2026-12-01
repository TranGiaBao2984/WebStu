export interface CompressOptions {
  maxDimension?: number;
  quality?: number;
  skipBelowBytes?: number;
}

/**
 * Nén và resize ảnh trên trình duyệt bằng Canvas trước khi upload lên Storage.
 * Giảm 80-90% dung lượng ảnh gốc từ điện thoại/máy ảnh nhưng vẫn giữ độ nét cao.
 */
export async function compressImageFile(
  file: File,
  options: CompressOptions = {}
): Promise<File> {
  const {
    maxDimension = 1400,
    quality = 0.84,
    skipBelowBytes = 220 * 1024, // Bỏ qua nếu ảnh đã nhỏ hơn 220KB
  } = options;

  if (!file.type.startsWith("image/") || file.type === "image/gif") {
    return file;
  }

  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      try {
        const origW = img.naturalWidth || img.width;
        const origH = img.naturalHeight || img.height;
        const maxSide = Math.max(origW, origH);

        // Nếu ảnh đã nhỏ gọn và kích thước nằm trong ngưỡng, giữ nguyên file gốc
        if (file.size <= skipBelowBytes && maxSide <= maxDimension) {
          URL.revokeObjectURL(objectUrl);
          resolve(file);
          return;
        }

        const scale = maxSide > maxDimension ? maxDimension / maxSide : 1;
        const targetW = Math.max(1, Math.round(origW * scale));
        const targetH = Math.max(1, Math.round(origH * scale));

        const canvas = document.createElement("canvas");
        canvas.width = targetW;
        canvas.height = targetH;

        const ctx = canvas.getContext("2d");
        if (!ctx) {
          URL.revokeObjectURL(objectUrl);
          resolve(file);
          return;
        }

        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(img, 0, 0, targetW, targetH);

        canvas.toBlob(
          (blob) => {
            URL.revokeObjectURL(objectUrl);
            if (!blob || blob.size >= file.size) {
              resolve(file);
              return;
            }
            const baseName = file.name.replace(/\.[^.]+$/, "") || "photo";
            const compressed = new File([blob], `${baseName}.webp`, {
              type: "image/webp",
              lastModified: Date.now(),
            });
            resolve(compressed);
          },
          "image/webp",
          quality
        );
      } catch {
        URL.revokeObjectURL(objectUrl);
        resolve(file);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(file);
    };

    img.src = objectUrl;
  });
}

export async function compressImageFiles(
  files: File[],
  options?: CompressOptions
): Promise<File[]> {
  return Promise.all(files.map((file) => compressImageFile(file, options)));
}