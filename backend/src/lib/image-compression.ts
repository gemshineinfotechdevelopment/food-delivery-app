export const MAX_IMAGE_UPLOAD_BYTES = 1024 * 1024; // 1 MB (1024 KB)

const ALLOWED_EXTENSIONS = [".jpg", ".jpeg", ".png", ".svg"] as const;
const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/svg+xml",
]);

const MAX_DIMENSION_STEPS = [1200, 960, 768, 640, 512] as const;
const JPEG_QUALITY_STEPS = [0.85, 0.78, 0.7, 0.62, 0.54] as const;

export interface CompressedImageResult {
  file: File;
  originalSize: number;
  compressedSize: number;
  wasCompressed: boolean;
  width?: number;
  height?: number;
}

export function isSupportedImageFile(file: File): boolean {
  const lowerName = file.name.toLowerCase();
  const hasValidExt = ALLOWED_EXTENSIONS.some((ext) =>
    lowerName.endsWith(ext),
  );
  const mime = (file.type || "").toLowerCase().trim();
  const hasValidMime = mime ? ALLOWED_MIME_TYPES.has(mime) : hasValidExt;
  return hasValidExt && hasValidMime;
}

function sanitizeSvgMarkup(rawSvg: string): string {
  const cleaned = rawSvg
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<foreignObject\b[^>]*>[\s\S]*?<\/foreignObject>/gi, "")
    .replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/(href|xlink:href)\s*=\s*(?:"\s*javascript:[^"]*"|'\s*javascript:[^']*')/gi, "")
    .replace(/>\s+</g, "><")
    .trim();

  if (!/<svg[\s>]/i.test(cleaned)) {
    throw new Error("Invalid SVG image file.");
  }
  return cleaned;
}

function replaceFileExtension(fileName: string, nextExt: string): string {
  const dotIdx = fileName.lastIndexOf(".");
  const base = dotIdx > 0 ? fileName.slice(0, dotIdx) : fileName;
  return `${base}${nextExt}`;
}

async function decodeImageDimensions(
  file: File,
): Promise<{ width: number; height: number; draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void; dispose: () => void }> {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file);
      return {
        width: bitmap.width,
        height: bitmap.height,
        draw: (ctx, w, h) => ctx.drawImage(bitmap, 0, 0, w, h),
        dispose: () => bitmap.close(),
      };
    } catch {
      // Fallback to HTMLImageElement if createImageBitmap rejects a particular encoding
    }
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Unable to decode the selected image."));
      el.src = objectUrl;
    });

    return {
      width: img.naturalWidth || img.width,
      height: img.naturalHeight || img.height,
      draw: (ctx, w, h) => ctx.drawImage(img, 0, 0, w, h),
      dispose: () => URL.revokeObjectURL(objectUrl),
    };
  } catch (err) {
    URL.revokeObjectURL(objectUrl);
    throw err;
  }
}

function canvasHasTransparency(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
): boolean {
  const { data } = ctx.getImageData(0, 0, width, height);
  // Sample every 4th pixel for fast alpha detection without blocking UI
  for (let i = 3; i < data.length; i += 16) {
    if (data[i] < 250) {
      return true;
    }
  }
  return false;
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality?: number,
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error("Failed to encode compressed image."));
          return;
        }
        resolve(blob);
      },
      mimeType,
      quality,
    );
  });
}

/**
 * Automatically compresses and resizes JPG/PNG images before upload while
 * preserving aspect ratio, and sanitizes SVG files cleanly.
 */
export async function compressProductImage(
  file: File,
): Promise<CompressedImageResult> {
  if (!isSupportedImageFile(file)) {
    throw new Error(
      "Unsupported file format. Please upload a JPG, PNG, or SVG image.",
    );
  }

  if (file.size <= 0) {
    throw new Error("Selected file is empty. Please choose a valid image.");
  }

  const lowerName = file.name.toLowerCase();
  const isSvg = lowerName.endsWith(".svg") || file.type === "image/svg+xml";

  if (isSvg) {
    const rawText = await file.text();
    const sanitized = sanitizeSvgMarkup(rawText);
    const svgBlob = new Blob([sanitized], { type: "image/svg+xml" });
    if (svgBlob.size > MAX_IMAGE_UPLOAD_BYTES) {
      throw new Error(
        "SVG file size exceeds 1 MB (1024 KB) even after optimization.",
      );
    }
    const sanitizedFile = new File(
      [svgBlob],
      replaceFileExtension(file.name, ".svg"),
      { type: "image/svg+xml", lastModified: Date.now() },
    );
    return {
      file: sanitizedFile,
      originalSize: file.size,
      compressedSize: sanitizedFile.size,
      wasCompressed: sanitizedFile.size < file.size,
    };
  }

  const decoded = await decodeImageDimensions(file);
  try {
    const origW = decoded.width;
    const origH = decoded.height;
    if (origW <= 0 || origH <= 0) {
      throw new Error("Invalid image dimensions.");
    }

    const isPng = lowerName.endsWith(".png") || file.type === "image/png";

    // Draw first pass at max 1200px preserving exact aspect ratio
    const firstMax = MAX_DIMENSION_STEPS[0];
    const initialScale = Math.min(1, firstMax / Math.max(origW, origH));
    let currentW = Math.max(1, Math.round(origW * initialScale));
    let currentH = Math.max(1, Math.round(origH * initialScale));

    const canvas = document.createElement("canvas");
    canvas.width = currentW;
    canvas.height = currentH;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Browser canvas is unavailable for image compression.");
    }
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    decoded.draw(ctx, currentW, currentH);

    const hasAlpha = isPng && canvasHasTransparency(ctx, currentW, currentH);

    if (hasAlpha) {
      // Transparent PNG: resize cleanly across dimension steps until <= 1 MB
      for (const maxDim of MAX_DIMENSION_STEPS) {
        const scale = Math.min(1, maxDim / Math.max(origW, origH));
        currentW = Math.max(1, Math.round(origW * scale));
        currentH = Math.max(1, Math.round(origH * scale));
        if (canvas.width !== currentW || canvas.height !== currentH) {
          canvas.width = currentW;
          canvas.height = currentH;
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = "high";
          ctx.clearRect(0, 0, currentW, currentH);
          decoded.draw(ctx, currentW, currentH);
        }

        const pngBlob = await canvasToBlob(canvas, "image/png");
        if (pngBlob.size <= MAX_IMAGE_UPLOAD_BYTES) {
          const useOriginal =
            file.size <= MAX_IMAGE_UPLOAD_BYTES &&
            origW <= firstMax &&
            origH <= firstMax &&
            file.size <= pngBlob.size;

          const finalFile = useOriginal
            ? file
            : new File([pngBlob], replaceFileExtension(file.name, ".png"), {
                type: "image/png",
                lastModified: Date.now(),
              });

          return {
            file: finalFile,
            originalSize: file.size,
            compressedSize: finalFile.size,
            wasCompressed: finalFile.size < file.size,
            width: currentW,
            height: currentH,
          };
        }
      }

      throw new Error(
        "Transparent PNG image still exceeds 1 MB after resizing. Please choose a smaller PNG.",
      );
    }

    // Opaque PNG or JPEG -> compress as high-quality JPEG maintaining aspect ratio
    for (const maxDim of MAX_DIMENSION_STEPS) {
      const scale = Math.min(1, maxDim / Math.max(origW, origH));
      currentW = Math.max(1, Math.round(origW * scale));
      currentH = Math.max(1, Math.round(origH * scale));
      if (canvas.width !== currentW || canvas.height !== currentH) {
        canvas.width = currentW;
        canvas.height = currentH;
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
        decoded.draw(ctx, currentW, currentH);
      }

      for (const quality of JPEG_QUALITY_STEPS) {
        const jpgBlob = await canvasToBlob(canvas, "image/jpeg", quality);
        if (jpgBlob.size <= MAX_IMAGE_UPLOAD_BYTES) {
          const keepTinyOriginal =
            !isPng &&
            file.size <= 150 * 1024 &&
            origW <= firstMax &&
            origH <= firstMax &&
            file.size <= jpgBlob.size;

          const finalFile = keepTinyOriginal
            ? file
            : new File([jpgBlob], replaceFileExtension(file.name, ".jpg"), {
                type: "image/jpeg",
                lastModified: Date.now(),
              });

          return {
            file: finalFile,
            originalSize: file.size,
            compressedSize: finalFile.size,
            wasCompressed: finalFile.size < file.size,
            width: currentW,
            height: currentH,
          };
        }
      }
    }

    throw new Error(
      "Image could not be compressed under 1 MB. Please pick a smaller image.",
    );
  } finally {
    decoded.dispose();
  }
}
