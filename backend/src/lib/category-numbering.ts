import type { AdminCategory } from "./admin-types";

export const DEFAULT_CATEGORY_NUMBERS: Record<string, number> = {
  rice: 10,
  biryani: 20,
  snacks: 30,
  chicken: 40,
  mutton: 50,
  fish: 60,
  idly: 70,
  dosa: 80,
  desserts: 90,
  beverages: 100,
  starters: 110,
};

function slugifyCategoryName(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "");
}

export function normalizeCategoryNumber(value: unknown): number | undefined {
  if (value === null || value === undefined || value === "") return undefined;
  const num = Number(value);
  if (!Number.isInteger(num) || num <= 0 || num > 999999) return undefined;
  return num;
}

/**
 * Suggests the next continuous multiple of 10 (10, 20, 30, ...) continuing
 * after the highest existing category number.
 */
export function suggestNextCategoryNumber(
  categories: Array<{ categoryNumber?: number; id?: string }>,
): number {
  const used = new Set<number>();
  let maxUsed = 0;
  for (const cat of categories) {
    const explicit = normalizeCategoryNumber(cat.categoryNumber);
    if (explicit !== undefined) {
      used.add(explicit);
      if (explicit > maxUsed) maxUsed = explicit;
    }
    if (typeof cat.id === "string" && /^\d+$/.test(cat.id.trim())) {
      const fromId = normalizeCategoryNumber(cat.id.trim());
      if (fromId !== undefined) {
        used.add(fromId);
        if (fromId > maxUsed) maxUsed = fromId;
      }
    }
  }

  let candidate = maxUsed === 0 ? 10 : Math.floor(maxUsed / 10) * 10 + 10;
  while (used.has(candidate)) {
    candidate += 10;
  }
  return candidate;
}

/**
 * Guarantees every category has a unique positive integer `categoryNumber`
 * and returns categories sorted in continuous ascending order (10, 20, 30...).
 */
export function ensureUniqueCategoryNumbers(
  categories: AdminCategory[],
  persistedMap: Record<string, number> = {},
): AdminCategory[] {
  const used = new Set<number>();

  // Reserve explicit persisted/row numbers first so custom assignments never shift
  const preassigned = new Map<string, number>();
  for (const cat of categories) {
    const explicit =
      normalizeCategoryNumber(cat.categoryNumber) ??
      normalizeCategoryNumber(persistedMap[cat.id]) ??
      (/^\d+$/.test(cat.id.trim())
        ? normalizeCategoryNumber(cat.id.trim())
        : undefined);
    if (explicit !== undefined && !used.has(explicit)) {
      used.add(explicit);
      preassigned.set(cat.id, explicit);
    }
  }

  let maxAssigned = 0;
  for (const num of used) {
    if (num > maxAssigned) maxAssigned = num;
  }

  const assignedList = categories.map((cat) => {
    const assigned = preassigned.get(cat.id);
    if (assigned !== undefined) {
      return { ...cat, categoryNumber: assigned };
    }

    const slug = slugifyCategoryName(cat.name);
    const preferred =
      DEFAULT_CATEGORY_NUMBERS[cat.id.toLowerCase()] ??
      DEFAULT_CATEGORY_NUMBERS[slug];
    if (preferred !== undefined && !used.has(preferred)) {
      used.add(preferred);
      if (preferred > maxAssigned) maxAssigned = preferred;
      return { ...cat, categoryNumber: preferred };
    }

    let next = maxAssigned === 0 ? 10 : Math.floor(maxAssigned / 10) * 10 + 10;
    while (used.has(next)) {
      next += 10;
    }
    used.add(next);
    if (next > maxAssigned) maxAssigned = next;
    return { ...cat, categoryNumber: next };
  });

  return assignedList.sort(
    (a, b) => (a.categoryNumber ?? 0) - (b.categoryNumber ?? 0),
  );
}

/**
 * Generates sequential product IDs prefixed with the category's unique number:
 * e.g. Category 10 -> "101", "102", "103"; Category 20 -> "201", "202", "203".
 */
export function generateNextProductId(
  categoryNumber: number,
  existingFoods: Array<{ id: string; category_id: string }>,
  categoryId?: string,
): string {
  const prefix = String(categoryNumber);
  const usedIds = new Set(existingFoods.map((f) => String(f.id).trim()));

  let maxSeq = 0;
  for (const food of existingFoods) {
    const foodId = String(food.id).trim();
    if (!foodId.startsWith(prefix)) continue;

    // If categoryId is known, avoid falsely reading IDs from a different category
    // whose categoryNumber happens to share a leading digit (e.g. 1 vs 10).
    if (categoryId && food.category_id && food.category_id !== categoryId) {
      continue;
    }

    const suffix = foodId.slice(prefix.length);
    if (/^[1-9]\d*$/.test(suffix)) {
      const seq = Number.parseInt(suffix, 10);
      if (seq > maxSeq) {
        maxSeq = seq;
      }
    }
  }

  let nextSeq = maxSeq + 1;
  let candidate = `${prefix}${nextSeq}`;
  while (usedIds.has(candidate)) {
    nextSeq += 1;
    candidate = `${prefix}${nextSeq}`;
  }
  return candidate;
}
