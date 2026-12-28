import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import type { AdminCoupon, CouponDiscountType } from "./admin-types";
import { getSupabaseServerClient } from "./supabase";

const DATA_DIR = process.env.VERCEL
  ? path.join(os.tmpdir(), "spicecraft-data")
  : path.join(process.cwd(), ".data");
const COUPONS_FILE = path.join(DATA_DIR, "coupons-store.json");

const DEFAULT_TIMESTAMP = "2026-12-01T00:00:00.000Z";

export const DEFAULT_COUPONS: AdminCoupon[] = [
  {
    id: "coupon_save20",
    code: "SAVE20",
    title: "20% OFF Above ₹200",
    description: "Spend more than ₹200 and get 20% off (up to ₹100)",
    discountType: "percentage",
    discountPercent: 20,
    maxDiscount: 100,
    minOrder: 200,
    badgeText: "SAVE BIG",
    isActive: true,
    createdAt: DEFAULT_TIMESTAMP,
    updatedAt: DEFAULT_TIMESTAMP,
  },
  {
    id: "coupon_first20",
    code: "FIRST20",
    title: "20% OFF First Order",
    description: "Get up to ₹120 off on orders above ₹249",
    discountType: "percentage",
    discountPercent: 20,
    maxDiscount: 120,
    minOrder: 249,
    badgeText: "WELCOME",
    isActive: true,
    createdAt: DEFAULT_TIMESTAMP,
    updatedAt: DEFAULT_TIMESTAMP,
  },
  {
    id: "coupon_feast150",
    code: "FEAST150",
    title: "Flat ₹150 OFF",
    description: "Valid on orders above ₹599 from SpiceCraft",
    discountType: "flat",
    discountPercent: 100,
    maxDiscount: 150,
    minOrder: 599,
    badgeText: "MEGA DEAL",
    isActive: true,
    createdAt: DEFAULT_TIMESTAMP,
    updatedAt: DEFAULT_TIMESTAMP,
  },
  {
    id: "coupon_sweet15",
    code: "SWEET15",
    title: "15% OFF Combos",
    description: "Save up to ₹90 on snacks, beverages & desserts",
    discountType: "percentage",
    discountPercent: 15,
    maxDiscount: 90,
    minOrder: 199,
    badgeText: "COMBO",
    isActive: true,
    createdAt: DEFAULT_TIMESTAMP,
    updatedAt: DEFAULT_TIMESTAMP,
  },
];

let memoryCoupons: AdminCoupon[] = structuredClone(DEFAULT_COUPONS);
let cachedCoupons: AdminCoupon[] | null = null;
let cachedAt = 0;
let supabaseSeedChecked = false;
const COUPONS_CACHE_TTL_MS = 10_000;

function invalidateCouponsCache(): void {
  cachedCoupons = null;
  cachedAt = 0;
}

function normalizeCode(raw: string): string {
  return raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, "");
}

function normalizeCouponRecord(
  input: Partial<AdminCoupon> & { code: string },
): AdminCoupon {
  const nowIso = new Date().toISOString();
  const code = normalizeCode(input.code);
  const discountType: CouponDiscountType =
    input.discountType === "flat" ? "flat" : "percentage";
  const maxDiscount = Math.max(1, Math.round(Number(input.maxDiscount ?? 50)));
  const discountPercent =
    discountType === "flat"
      ? 100
      : Math.min(100, Math.max(1, Math.round(Number(input.discountPercent ?? 10))));
  const minOrder = Math.max(0, Math.round(Number(input.minOrder ?? 200)));
  const title =
    input.title?.trim() ||
    (discountType === "flat"
      ? `Flat ₹${maxDiscount} OFF`
      : `${discountPercent}% OFF Above ₹${minOrder}`);
  const description =
    input.description?.trim() ||
    (discountType === "flat"
      ? `Spend ₹${minOrder}+ and get flat ₹${maxDiscount} off`
      : `Spend ₹${minOrder}+ and get ${discountPercent}% off (up to ₹${maxDiscount})`);

  return {
    id: input.id?.trim() || `coupon_${code.toLowerCase()}_${Date.now()}`,
    code,
    title,
    description,
    discountType,
    discountPercent,
    maxDiscount,
    minOrder,
    badgeText: input.badgeText?.trim().toUpperCase() || "OFFER",
    isActive: typeof input.isActive === "boolean" ? input.isActive : true,
    createdAt: input.createdAt ?? nowIso,
    updatedAt: input.updatedAt ?? nowIso,
  };
}

function readLocalCoupons(): AdminCoupon[] {
  try {
    if (!fs.existsSync(COUPONS_FILE)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
      fs.writeFileSync(
        COUPONS_FILE,
        JSON.stringify(DEFAULT_COUPONS, null, 2),
      );
      memoryCoupons = structuredClone(DEFAULT_COUPONS);
      return structuredClone(DEFAULT_COUPONS);
    }
    const raw = fs.readFileSync(COUPONS_FILE, "utf8");
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return structuredClone(memoryCoupons);
    const normalized = parsed
      .filter((row): row is Partial<AdminCoupon> & { code: string } =>
        Boolean(row && typeof row === "object" && typeof row.code === "string"),
      )
      .map((row) => normalizeCouponRecord(row));
    memoryCoupons = normalized;
    return structuredClone(normalized);
  } catch {
    return structuredClone(memoryCoupons);
  }
}

function writeLocalCoupons(coupons: AdminCoupon[]): void {
  memoryCoupons = structuredClone(coupons);
  invalidateCouponsCache();
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(COUPONS_FILE, JSON.stringify(coupons, null, 2));
  } catch {
    // Keep memory fallback on read-only FS
  }
}

function rowToCoupon(row: Record<string, unknown>): AdminCoupon {
  return normalizeCouponRecord({
    id: String(row.id ?? ""),
    code: String(row.code ?? ""),
    title: String(row.title ?? ""),
    description: String(row.description ?? ""),
    discountType: row.discount_type === "flat" ? "flat" : "percentage",
    discountPercent: Number(row.discount_percent ?? 10),
    maxDiscount: Number(row.max_discount ?? 50),
    minOrder: Number(row.min_order ?? 200),
    badgeText: String(row.badge_text ?? "OFFER"),
    isActive: row.is_active !== false,
    createdAt: String(row.created_at ?? DEFAULT_TIMESTAMP),
    updatedAt: String(row.updated_at ?? DEFAULT_TIMESTAMP),
  });
}

export async function listCoupons(options?: {
  activeOnly?: boolean;
  bypassCache?: boolean;
}): Promise<AdminCoupon[]> {
  const bypassCache = Boolean(options?.bypassCache);
  if (!bypassCache && cachedCoupons && Date.now() < cachedAt) {
    return options?.activeOnly
      ? cachedCoupons.filter((c) => c.isActive)
      : structuredClone(cachedCoupons);
  }

  let coupons = readLocalCoupons();
  const supabase = getSupabaseServerClient();
  if (supabase) {
    const { data, error } = await supabase
      .from("coupons")
      .select("*")
      .order("created_at", { ascending: true });

    if (!error && Array.isArray(data)) {
      if (data.length === 0 && !supabaseSeedChecked) {
        supabaseSeedChecked = true;
        await supabase.from("coupons").upsert(
          DEFAULT_COUPONS.map((c) => ({
            id: c.id,
            code: c.code,
            title: c.title,
            description: c.description,
            discount_type: c.discountType,
            discount_percent: c.discountPercent,
            max_discount: c.maxDiscount,
            min_order: c.minOrder,
            badge_text: c.badgeText,
            is_active: c.isActive,
            created_at: c.createdAt,
            updated_at: c.updatedAt,
          })),
          { onConflict: "code", ignoreDuplicates: true },
        );
        coupons = structuredClone(DEFAULT_COUPONS);
      } else {
        supabaseSeedChecked = true;
        coupons = data.map((r) => rowToCoupon(r as Record<string, unknown>));
      }
      memoryCoupons = structuredClone(coupons);
    }
  }

  cachedCoupons = structuredClone(coupons);
  cachedAt = Date.now() + COUPONS_CACHE_TTL_MS;
  return options?.activeOnly
    ? coupons.filter((c) => c.isActive)
    : structuredClone(coupons);
}

export async function createCoupon(input: {
  code: string;
  title?: string;
  description?: string;
  discountType: CouponDiscountType;
  discountPercent?: number;
  maxDiscount: number;
  minOrder: number;
  badgeText?: string;
  isActive?: boolean;
}): Promise<{ coupon?: AdminCoupon; error?: string; status?: number }> {
  const code = normalizeCode(input.code);
  if (code.length < 3) {
    return {
      error: "Coupon code must be at least 3 letters or numbers.",
      status: 400,
    };
  }

  const existing = await listCoupons({ bypassCache: true });
  if (existing.some((c) => c.code === code)) {
    return { error: `Coupon code "${code}" already exists.`, status: 409 };
  }

  const coupon = normalizeCouponRecord({ ...input, code });

  const supabase = getSupabaseServerClient();
  if (supabase) {
    const { data, error } = await supabase
      .from("coupons")
      .insert({
        id: coupon.id,
        code: coupon.code,
        title: coupon.title,
        description: coupon.description,
        discount_type: coupon.discountType,
        discount_percent: coupon.discountPercent,
        max_discount: coupon.maxDiscount,
        min_order: coupon.minOrder,
        badge_text: coupon.badgeText,
        is_active: coupon.isActive,
        created_at: coupon.createdAt,
        updated_at: coupon.updatedAt,
      })
      .select("*")
      .single();

    if (!error && data) {
      const saved = rowToCoupon(data as Record<string, unknown>);
      writeLocalCoupons([...existing, saved]);
      return { coupon: saved };
    }
  }

  writeLocalCoupons([...existing, coupon]);
  return { coupon };
}

export async function updateCoupon(
  id: string,
  patch: Partial<{
    code: string;
    title: string;
    description: string;
    discountType: CouponDiscountType;
    discountPercent: number;
    maxDiscount: number;
    minOrder: number;
    badgeText: string;
    isActive: boolean;
  }>,
): Promise<{ coupon?: AdminCoupon; error?: string; status?: number }> {
  const existing = await listCoupons({ bypassCache: true });
  const idx = existing.findIndex((c) => c.id === id);
  if (idx < 0) {
    return { error: "Coupon not found.", status: 404 };
  }

  const current = existing[idx];
  const nextCode =
    patch.code !== undefined ? normalizeCode(patch.code) : current.code;
  if (nextCode.length < 3) {
    return {
      error: "Coupon code must be at least 3 letters or numbers.",
      status: 400,
    };
  }
  if (existing.some((c) => c.id !== id && c.code === nextCode)) {
    return { error: `Coupon code "${nextCode}" already exists.`, status: 409 };
  }

  const updated = normalizeCouponRecord({
    ...current,
    ...patch,
    id: current.id,
    code: nextCode,
    createdAt: current.createdAt,
    updatedAt: new Date().toISOString(),
  });

  const nextList = [...existing];
  nextList[idx] = updated;

  const supabase = getSupabaseServerClient();
  if (supabase) {
    const { data, error } = await supabase
      .from("coupons")
      .update({
        code: updated.code,
        title: updated.title,
        description: updated.description,
        discount_type: updated.discountType,
        discount_percent: updated.discountPercent,
        max_discount: updated.maxDiscount,
        min_order: updated.minOrder,
        badge_text: updated.badgeText,
        is_active: updated.isActive,
        updated_at: updated.updatedAt,
      })
      .eq("id", id)
      .select("*")
      .single();

    if (!error && data) {
      const saved = rowToCoupon(data as Record<string, unknown>);
      nextList[idx] = saved;
      writeLocalCoupons(nextList);
      return { coupon: saved };
    }
  }

  writeLocalCoupons(nextList);
  return { coupon: updated };
}

export async function deleteCoupon(id: string): Promise<boolean> {
  const existing = await listCoupons({ bypassCache: true });
  const nextList = existing.filter((c) => c.id !== id);
  if (nextList.length === existing.length) {
    return false;
  }

  const supabase = getSupabaseServerClient();
  if (supabase) {
    await supabase.from("coupons").delete().eq("id", id);
  }

  writeLocalCoupons(nextList);
  return true;
}
