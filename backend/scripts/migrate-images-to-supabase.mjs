import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

const ROOT = process.cwd();
const BUCKET = "product-images";
const MAX_BYTES = 1024 * 1024;
const LOCAL_PUBLIC_PREFIX = "/api/uploads/products/";
const LOCAL_UPLOAD_DIR = path.join(ROOT, ".data", "uploads", "products");

function loadEnvFile(filePath, override = false) {
  if (!fs.existsSync(filePath)) return;
  const raw = fs.readFileSync(filePath, "utf8");
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIndex = trimmed.indexOf("=");
    if (eqIndex <= 0) continue;
    const key = trimmed.slice(0, eqIndex).trim();
    let val = trimmed.slice(eqIndex + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (override || !(key in process.env)) {
      process.env[key] = val;
    }
  }
}

function detectImageFormat(buffer) {
  if (
    buffer.length >= 3 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff
  ) {
    return { ext: "jpg", contentType: "image/jpeg" };
  }
  const pngSig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (
    buffer.length >= pngSig.length &&
    pngSig.every((byte, idx) => buffer[idx] === byte)
  ) {
    return { ext: "png", contentType: "image/png" };
  }
  const head = buffer.subarray(0, 256).toString("utf8").trim();
  if (/^<svg[\s>]/i.test(head) || /<svg[\s>]/i.test(head)) {
    return { ext: "svg", contentType: "image/svg+xml" };
  }
  return null;
}

function buildDownloadUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.hostname.includes("images.unsplash.com")) {
      parsed.searchParams.delete("auto");
      parsed.searchParams.set("fm", "jpg");
      if (!parsed.searchParams.has("q")) {
        parsed.searchParams.set("q", "80");
      }
      return parsed.toString();
    }
  } catch {
    // Keep rawUrl if not a standard URL
  }
  return rawUrl;
}

async function fetchImageBuffer(imageUrl) {
  if (imageUrl.startsWith(LOCAL_PUBLIC_PREFIX)) {
    const fileName = path.basename(
      imageUrl.slice(LOCAL_PUBLIC_PREFIX.length).split("?")[0],
    );
    const localPath = path.join(LOCAL_UPLOAD_DIR, fileName);
    if (!fs.existsSync(localPath)) {
      throw new Error(`Local upload file not found: ${localPath}`);
    }
    return fs.readFileSync(localPath);
  }

  const downloadUrl = buildDownloadUrl(imageUrl);
  const response = await fetch(downloadUrl, {
    headers: { Accept: "image/jpeg,image/png,image/svg+xml,*/*;q=0.8" },
  });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status} downloading ${downloadUrl}`);
  }
  const arrayBuf = await response.arrayBuffer();
  return Buffer.from(arrayBuf);
}

async function ensureBucket(supabase) {
  const { data: buckets, error } = await supabase.storage.listBuckets();
  if (error) {
    throw new Error(`Failed to list storage buckets: ${error.message}`);
  }
  if (buckets?.some((b) => b.name === BUCKET)) return;

  const { error: createErr } = await supabase.storage.createBucket(BUCKET, {
    public: true,
    fileSizeLimit: MAX_BYTES,
    allowedMimeTypes: ["image/jpeg", "image/png", "image/svg+xml"],
  });
  if (createErr) {
    throw new Error(`Failed to create bucket ${BUCKET}: ${createErr.message}`);
  }
}

async function migrateTable(supabase, { table, folder, prefix }) {
  const { data: rows, error } = await supabase
    .from(table)
    .select("id, name, image_url");
  if (error) {
    throw new Error(`Failed reading ${table}: ${error.message}`);
  }

  const targetMarker = `/storage/v1/object/public/${BUCKET}/${folder}/`;
  const summary = {
    table,
    uploaded: 0,
    alreadyInBucket: 0,
    emptySkipped: 0,
    failed: [],
  };

  for (const row of rows ?? []) {
    const currentUrl = String(row.image_url ?? "").trim();
    if (!currentUrl) {
      summary.emptySkipped += 1;
      continue;
    }
    if (currentUrl.includes(targetMarker)) {
      summary.alreadyInBucket += 1;
      continue;
    }

    try {
      const buffer = await fetchImageBuffer(currentUrl);
      if (buffer.length === 0 || buffer.length > MAX_BYTES) {
        throw new Error(`Invalid image size (${buffer.length} bytes)`);
      }

      const detected = detectImageFormat(buffer);
      if (!detected) {
        throw new Error("Unsupported or unrecognized image binary");
      }

      const safeId = String(row.id).replace(/[^a-zA-Z0-9_-]/g, "_");
      const objectPath = `${folder}/${prefix}_${safeId}.${detected.ext}`;

      const { error: uploadErr } = await supabase.storage
        .from(BUCKET)
        .upload(objectPath, buffer, {
          contentType: detected.contentType,
          cacheControl: "31536000",
          upsert: true,
        });
      if (uploadErr) {
        throw new Error(uploadErr.message);
      }

      const { data: pubData } = supabase.storage
        .from(BUCKET)
        .getPublicUrl(objectPath);
      const publicUrl = pubData?.publicUrl;
      if (!publicUrl) {
        throw new Error("Failed to get public URL from Supabase Storage");
      }

      const { error: updateErr } = await supabase
        .from(table)
        .update({ image_url: publicUrl })
        .eq("id", row.id);
      if (updateErr) {
        throw new Error(updateErr.message);
      }

      summary.uploaded += 1;
      console.log(`[${table}] Migrated ${row.id} (${row.name}) -> ${objectPath}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      summary.failed.push({ id: row.id, name: row.name, error: msg });
      console.warn(`[${table}] Failed ${row.id} (${row.name}): ${msg}`);
    }
  }

  return summary;
}

async function main() {
  loadEnvFile(path.join(ROOT, ".env"), false);
  loadEnvFile(path.join(ROOT, ".env.local"), true);

  const url = (
    process.env.SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    ""
  ).trim();
  const key = (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
  if (!/^https?:\/\//i.test(url) || !key) {
    throw new Error("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set.");
  }

  const supabase = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  await ensureBucket(supabase);

  const catSummary = await migrateTable(supabase, {
    table: "categories",
    folder: "categories",
    prefix: "cat",
  });
  const prodSummary = await migrateTable(supabase, {
    table: "products",
    folder: "products",
    prefix: "prod",
  });

  console.log("\nMigration Summary:");
  console.log(JSON.stringify({ categories: catSummary, products: prodSummary }, null, 2));
}

main().catch((err) => {
  console.error("Image migration failed:", err);
  process.exit(1);
});
