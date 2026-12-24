import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { getSupabaseServerClient } from "./supabase";

export const MAX_PRODUCT_IMAGE_BYTES = 1024 * 1024; // 1 MB (1024 KB)

export type ImageUploadFolder = "products" | "categories";

const LOCAL_UPLOAD_DIR = process.env.VERCEL
  ? path.join(os.tmpdir(), "spicecraft-data", "uploads", "products")
  : path.join(process.cwd(), ".data", "uploads", "products");
const LOCAL_PUBLIC_PREFIX = "/api/uploads/products/";
const SUPABASE_BUCKET = "product-images";

const ALLOWED_MIME_TO_EXT: Record<string, string[]> = {
  "image/jpeg": [".jpg", ".jpeg"],
  "image/jpg": [".jpg", ".jpeg"],
  "image/png": [".png"],
  "image/svg+xml": [".svg"],
};

const EXT_TO_CONTENT_TYPE: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".svg": "image/svg+xml",
};

const SAFE_FILENAME_RE = /^[a-zA-Z0-9._-]+$/;

export interface UploadedImageResult {
  url: string;
  filename: string;
  size: number;
  mimeType: string;
}

export class ImageValidationError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.name = "ImageValidationError";
    this.status = status;
  }
}

export function isDataUrl(value: unknown): boolean {
  return typeof value === "string" && /^\s*data:/i.test(value);
}

function resolveValidatedExtension(fileName: string, mimeType: string): string {
  const ext = path.extname(fileName || "").toLowerCase();
  const normalizedMime = (mimeType || "").toLowerCase().trim();

  if (normalizedMime && ALLOWED_MIME_TO_EXT[normalizedMime]) {
    const allowedExts = ALLOWED_MIME_TO_EXT[normalizedMime];
    if (ext && allowedExts.includes(ext)) {
      return ext;
    }
    if (!ext) {
      return allowedExts[0];
    }
  }

  if (!normalizedMime && ext && EXT_TO_CONTENT_TYPE[ext]) {
    return ext;
  }

  throw new ImageValidationError(
    "Unsupported file format. Only JPG, PNG, and SVG images are allowed.",
  );
}

function sanitizeSvgBuffer(buffer: Buffer): Buffer {
  const rawText = buffer.toString("utf8");
  const cleaned = rawText
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<foreignObject\b[^>]*>[\s\S]*?<\/foreignObject>/gi, "")
    .replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/(href|xlink:href)\s*=\s*(?:"\s*javascript:[^"]*"|'\s*javascript:[^']*')/gi, "")
    .trim();

  if (!/<svg[\s>]/i.test(cleaned)) {
    throw new ImageValidationError("Invalid SVG image file.");
  }

  return Buffer.from(cleaned, "utf8");
}

function validateAndNormalizeImageBuffer(buffer: Buffer, ext: string): Buffer {
  if (buffer.length === 0) {
    throw new ImageValidationError("Uploaded image file is empty.");
  }

  if (ext === ".jpg" || ext === ".jpeg") {
    const isJpeg =
      buffer.length >= 3 &&
      buffer[0] === 0xff &&
      buffer[1] === 0xd8 &&
      buffer[2] === 0xff;
    if (!isJpeg) {
      throw new ImageValidationError("Invalid JPEG image file.");
    }
    return buffer;
  }

  if (ext === ".png") {
    const pngSig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
    const isPng =
      buffer.length >= pngSig.length &&
      pngSig.every((byte, idx) => buffer[idx] === byte);
    if (!isPng) {
      throw new ImageValidationError("Invalid PNG image file.");
    }
    return buffer;
  }

  if (ext === ".svg") {
    return sanitizeSvgBuffer(buffer);
  }

  return buffer;
}

async function ensureSupabaseBucket(): Promise<boolean> {
  const supabase = getSupabaseServerClient();
  if (!supabase) return false;

  const { data: buckets, error: listError } =
    await supabase.storage.listBuckets();
  if (listError) {
    return false;
  }
  if (buckets?.some((b) => b.name === SUPABASE_BUCKET)) {
    return true;
  }

  const { error: createError } = await supabase.storage.createBucket(
    SUPABASE_BUCKET,
    {
      public: true,
      fileSizeLimit: MAX_PRODUCT_IMAGE_BYTES,
      allowedMimeTypes: ["image/jpeg", "image/png", "image/svg+xml"],
    },
  );
  return !createError;
}

export async function saveProductImage(
  file: File,
  folder: ImageUploadFolder = "products",
): Promise<UploadedImageResult> {
  if (!(file instanceof File)) {
    throw new ImageValidationError("No image file was provided.");
  }

  if (file.size <= 0) {
    throw new ImageValidationError("Uploaded image file is empty.");
  }

  if (file.size > MAX_PRODUCT_IMAGE_BYTES) {
    throw new ImageValidationError(
      "File size exceeds 1 MB (1024 KB). Please upload a smaller image.",
    );
  }

  const ext = resolveValidatedExtension(file.name, file.type);
  const contentType = EXT_TO_CONTENT_TYPE[ext];
  const arrayBuffer = await file.arrayBuffer();
  const rawBuffer = Buffer.from(arrayBuffer);

  if (rawBuffer.length > MAX_PRODUCT_IMAGE_BYTES) {
    throw new ImageValidationError(
      "File size exceeds 1 MB (1024 KB). Please upload a smaller image.",
    );
  }

  const buffer = validateAndNormalizeImageBuffer(rawBuffer, ext);

  const prefix = folder === "categories" ? "cat" : "prod";
  const filename = `${prefix}_${Date.now()}_${crypto.randomUUID().slice(0, 8)}${ext}`;

  // Use Supabase Storage when configured; otherwise persist in local storage.
  const supabase = getSupabaseServerClient();
  if (supabase && (await ensureSupabaseBucket())) {
    const objectPath = `${folder}/${filename}`;
    const { error: uploadError } = await supabase.storage
      .from(SUPABASE_BUCKET)
      .upload(objectPath, buffer, {
        contentType,
        cacheControl: "31536000",
        upsert: false,
      });

    if (!uploadError) {
      const { data: publicData } = supabase.storage
        .from(SUPABASE_BUCKET)
        .getPublicUrl(objectPath);
      if (publicData?.publicUrl) {
        return {
          url: publicData.publicUrl,
          filename,
          size: buffer.length,
          mimeType: contentType,
        };
      }
    }
  }

  fs.mkdirSync(LOCAL_UPLOAD_DIR, { recursive: true });
  const destination = path.join(LOCAL_UPLOAD_DIR, filename);
  fs.writeFileSync(destination, buffer);

  return {
    url: `${LOCAL_PUBLIC_PREFIX}${filename}`,
    filename,
    size: buffer.length,
    mimeType: contentType,
  };
}

export function readLocalProductImage(filename: string): {
  buffer: Buffer;
  contentType: string;
  isSvg: boolean;
} | null {
  if (!filename || !SAFE_FILENAME_RE.test(filename)) {
    return null;
  }
  const ext = path.extname(filename).toLowerCase();
  const contentType = EXT_TO_CONTENT_TYPE[ext];
  if (!contentType) {
    return null;
  }

  const filePath = path.join(LOCAL_UPLOAD_DIR, path.basename(filename));
  if (!fs.existsSync(filePath)) {
    return null;
  }

  return {
    buffer: fs.readFileSync(filePath),
    contentType,
    isSvg: ext === ".svg",
  };
}

export async function deleteStoredProductImage(
  imageUrl: string | null | undefined,
): Promise<boolean> {
  if (!imageUrl || typeof imageUrl !== "string") return false;
  const trimmed = imageUrl.trim();
  if (!trimmed) return false;

  if (trimmed.startsWith(LOCAL_PUBLIC_PREFIX)) {
    const rawName = trimmed.slice(LOCAL_PUBLIC_PREFIX.length).split("?")[0];
    if (!rawName || !SAFE_FILENAME_RE.test(rawName)) {
      return false;
    }
    const targetPath = path.join(LOCAL_UPLOAD_DIR, path.basename(rawName));
    if (fs.existsSync(targetPath)) {
      fs.unlinkSync(targetPath);
      return true;
    }
    return false;
  }

  const supabaseMarker = `/storage/v1/object/public/${SUPABASE_BUCKET}/`;
  const markerIdx = trimmed.indexOf(supabaseMarker);
  if (markerIdx !== -1) {
    const supabase = getSupabaseServerClient();
    if (!supabase) return false;
    const objectPath = decodeURIComponent(
      trimmed.slice(markerIdx + supabaseMarker.length).split("?")[0],
    );
    if (!objectPath) return false;
    const { error } = await supabase.storage
      .from(SUPABASE_BUCKET)
      .remove([objectPath]);
    return !error;
  }

  return false;
}
