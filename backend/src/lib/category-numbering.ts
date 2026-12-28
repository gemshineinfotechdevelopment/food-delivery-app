import type { AdminCategory, AdminFoodItem } from "./admin-types";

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
  existingFoods: Array<{
    id: string;
    productNumber?: string;
    category_id: string;
  }>,
  categoryId?: string,
): string {
  const prefix = String(categoryNumber);
  const usedIds = new Set<string>();
  for (const f of existingFoods) {
    usedIds.add(String(f.id).trim());
    if (f.productNumber) usedIds.add(String(f.productNumber).trim());
  }

  let maxSeq = 0;
  for (const food of existingFoods) {
    if (categoryId && food.category_id && food.category_id !== categoryId) {
      continue;
    }

    for (const candidateVal of [food.productNumber, food.id]) {
      const foodId = typeof candidateVal === "string" ? candidateVal.trim() : "";
      if (!foodId.startsWith(prefix)) continue;
      const suffix = foodId.slice(prefix.length);
      if (/^[1-9]\d*$/.test(suffix)) {
        const seq = Number.parseInt(suffix, 10);
        if (seq > maxSeq) {
          maxSeq = seq;
        }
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

/**
 * Assigns dynamic category-prefixed `productNumber` (`101`, `102`, `103`...)
 * to every product based on its category's current `categoryNumber`.
 * Whenever a category's number changes (e.g. 10 -> 50), all its products
 * immediately reflect 501, 502, 503... while preserving DB primary keys.
 */
export function assignCategoryProductNumbers(
  foods: AdminFoodItem[],
  categories: AdminCategory[],
): AdminFoodItem[] {
  const catNumberById = new Map<string, number>();
  for (const cat of categories) {
    const num = normalizeCategoryNumber(cat.categoryNumber);
    if (num !== undefined) {
      catNumberById.set(cat.id, num);
    }
  }

  // Group indices by category and sort oldest-first within each category so
  // product 1 gets 101, product 2 gets 102, product 3 gets 103 deterministically.
  const indicesByCat = new Map<string, number[]>();
  foods.forEach((food, idx) => {
    const list = indicesByCat.get(food.category_id) ?? [];
    list.push(idx);
    indicesByCat.set(food.category_id, list);
  });

  const assignedNumbers = new Array<string | undefined>(foods.length);

  for (const [catId, indices] of indicesByCat.entries()) {
    const catNum = catNumberById.get(catId);
    if (catNum === undefined) continue;

    const sortedIndices = [...indices].sort((a, b) => {
      const ca = foods[a].createdAt ?? "";
      const cb = foods[b].createdAt ?? "";
      if (ca !== cb) return ca.localeCompare(cb);
      return foods[a].id.localeCompare(foods[b].id);
    });

    sortedIndices.forEach((foodIdx, pos) => {
      assignedNumbers[foodIdx] = `${catNum}${pos + 1}`;
    });
  }

  return foods.map((food, idx) =>
    assignedNumbers[idx] !== undefined
      ? { ...food, productNumber: assignedNumbers[idx] }
      : food,
  );
}

/**
 * Sorts products numerically by `productNumber` (e.g. 101, 102, 103, 201, 1010)
 * rather than alphabetically or by reverse creation timestamp.
 */
export function compareProductsByNumber(
  a: Pick<AdminFoodItem, "id" | "productNumber" | "createdAt">,
  b: Pick<AdminFoodItem, "id" | "productNumber" | "createdAt">,
): number {
  const rawA = String(a.productNumber ?? a.id).trim();
  const rawB = String(b.productNumber ?? b.id).trim();
  const isNumA = /^\d+$/.test(rawA);
  const isNumB = /^\d+$/.test(rawB);

  if (isNumA && isNumB) {
    const diff = Number(rawA) - Number(rawB);
    if (diff !== 0) return diff;
  } else if (isNumA !== isNumB) {
    return isNumA ? -1 : 1;
  }

  return (a.createdAt ?? "").localeCompare(b.createdAt ?? "");
}
