import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { listOrders } from "./admin-store";
import type {
  AdminOrderSummary,
  CustomerAccountStatus,
  CustomerCategory,
  CustomerCategoryRules,
  CustomerPaymentRecord,
  CustomerProfileRecord,
  CustomerSummary,
} from "./admin-types";
import { getSupabaseServerClient } from "./supabase";

export const CUSTOMER_CATEGORY_LABELS: Record<CustomerCategory, string> = {
  new: "New Customer",
  regular: "Regular Customer",
  vip: "VIP Customer",
  inactive: "Inactive Customer",
  blocked: "Blocked Customer",
};

export const DEFAULT_CATEGORY_RULES: CustomerCategoryRules = {
  regularMinOrders: 2,
  vipMinOrders: 5,
  vipMinSpent: 2000,
  inactiveDays: 30,
};

interface LocalCustomerStore {
  profiles: Record<string, CustomerProfileRecord>;
  rules: CustomerCategoryRules;
}

const DATA_DIR = process.env.VERCEL
  ? path.join(os.tmpdir(), "spicecraft-data")
  : path.join(process.cwd(), ".data");
const CUSTOMERS_FILE = path.join(DATA_DIR, "customers-store.json");

let memoryStore: LocalCustomerStore = {
  profiles: {},
  rules: { ...DEFAULT_CATEGORY_RULES },
};

export function normalizePhoneKey(phone: string): string {
  const digits = phone.replace(/\D+/g, "");
  if (digits.length >= 10) {
    return digits.slice(-10);
  }
  if (digits.length > 0) {
    return digits;
  }
  return phone.trim().toLowerCase();
}

function customerIdFromPhoneKey(phoneKey: string): string {
  return `CUST-${phoneKey || "UNKNOWN"}`;
}

function cleanAddresses(addresses: unknown[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of addresses) {
    if (typeof raw !== "string") continue;
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(trimmed);
  }
  return result;
}

function normalizeRules(
  input?: Partial<CustomerCategoryRules> | null,
): CustomerCategoryRules {
  const regularMinOrders = Math.max(
    1,
    Math.floor(Number(input?.regularMinOrders ?? DEFAULT_CATEGORY_RULES.regularMinOrders) || 2),
  );
  const vipMinOrders = Math.max(
    regularMinOrders,
    Math.floor(Number(input?.vipMinOrders ?? DEFAULT_CATEGORY_RULES.vipMinOrders) || 5),
  );
  const vipMinSpent = Math.max(
    0,
    Math.round(Number(input?.vipMinSpent ?? DEFAULT_CATEGORY_RULES.vipMinSpent) || 0),
  );
  const inactiveDays = Math.max(
    1,
    Math.floor(Number(input?.inactiveDays ?? DEFAULT_CATEGORY_RULES.inactiveDays) || 30),
  );
  return {
    regularMinOrders,
    vipMinOrders,
    vipMinSpent,
    inactiveDays,
  };
}

function readLocalCustomerStore(): LocalCustomerStore {
  try {
    if (!fs.existsSync(CUSTOMERS_FILE)) {
      return structuredClone(memoryStore);
    }
    const raw = fs.readFileSync(CUSTOMERS_FILE, "utf8");
    const parsed = JSON.parse(raw) as Partial<LocalCustomerStore>;
    const store: LocalCustomerStore = {
      profiles:
        parsed.profiles && typeof parsed.profiles === "object"
          ? parsed.profiles
          : {},
      rules: normalizeRules(parsed.rules),
    };
    memoryStore = store;
    return structuredClone(store);
  } catch {
    return structuredClone(memoryStore);
  }
}

function writeLocalCustomerStore(store: LocalCustomerStore): void {
  memoryStore = structuredClone(store);
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(CUSTOMERS_FILE, JSON.stringify(store, null, 2));
  } catch {
    // Keep memory store available even on read-only filesystems
  }
}

const MONTH_INDEX: Record<string, number> = {
  jan: 0,
  feb: 1,
  mar: 2,
  apr: 3,
  may: 4,
  jun: 5,
  jul: 6,
  aug: 7,
  sep: 8,
  oct: 9,
  nov: 10,
  dec: 11,
};

function applyTimePart(date: Date, timePart?: string): void {
  if (!timePart) return;
  const match = timePart
    .trim()
    .match(/^(\d{1,2}):(\d{2})(?:\s*(am|pm))?$/i);
  if (!match) return;
  let hours = Number(match[1]);
  const minutes = Number(match[2]);
  const meridiem = match[3]?.toLowerCase();
  if (meridiem === "pm" && hours < 12) hours += 12;
  if (meridiem === "am" && hours === 12) hours = 0;
  date.setHours(hours, minutes, 0, 0);
}

export function parseOrderTimestampMs(
  orderDate: string,
  createdAt?: string,
  referenceNow: Date = new Date(),
): number | null {
  if (createdAt) {
    const parsedIso = Date.parse(createdAt);
    if (Number.isFinite(parsedIso)) {
      return parsedIso;
    }
  }

  const raw = orderDate.trim();
  if (!raw) return null;

  const lower = raw.toLowerCase();
  if (lower.startsWith("today")) {
    const d = new Date(referenceNow);
    const [, timePart] = raw.split(",");
    applyTimePart(d, timePart);
    return d.getTime();
  }

  if (lower.startsWith("yesterday")) {
    const d = new Date(referenceNow);
    d.setDate(d.getDate() - 1);
    const [, timePart] = raw.split(",");
    applyTimePart(d, timePart);
    return d.getTime();
  }

  const dayMonthMatch = raw.match(
    /^(\d{1,2})\s+([A-Za-z]{3,})(?:\s+(\d{4}))?(?:,\s*(.+))?$/,
  );
  if (dayMonthMatch) {
    const day = Number(dayMonthMatch[1]);
    const monthKey = dayMonthMatch[2].slice(0, 3).toLowerCase();
    const month = MONTH_INDEX[monthKey];
    const year = dayMonthMatch[3]
      ? Number(dayMonthMatch[3])
      : referenceNow.getFullYear();
    if (month !== undefined) {
      const d = new Date(year, month, day);
      applyTimePart(d, dayMonthMatch[4]);
      return d.getTime();
    }
  }

  const fallback = Date.parse(raw);
  return Number.isFinite(fallback) ? fallback : null;
}

export function categorizeCustomer(params: {
  accountStatus: CustomerAccountStatus;
  totalOrders: number;
  totalSpent: number;
  lastOrderMs: number | null;
  rules: CustomerCategoryRules;
  nowMs?: number;
}): { category: CustomerCategory; label: string } {
  const { accountStatus, totalOrders, totalSpent, lastOrderMs, rules } = params;
  const nowMs = params.nowMs ?? Date.now();

  if (accountStatus === "blocked") {
    return {
      category: "blocked",
      label: CUSTOMER_CATEGORY_LABELS.blocked,
    };
  }

  if (lastOrderMs !== null) {
    const daysSinceLastOrder = Math.max(0, (nowMs - lastOrderMs) / 86_400_000);
    if (daysSinceLastOrder >= rules.inactiveDays) {
      return {
        category: "inactive",
        label: CUSTOMER_CATEGORY_LABELS.inactive,
      };
    }
  }

  if (totalOrders >= rules.vipMinOrders || totalSpent >= rules.vipMinSpent) {
    return {
      category: "vip",
      label: CUSTOMER_CATEGORY_LABELS.vip,
    };
  }

  if (totalOrders >= rules.regularMinOrders) {
    return {
      category: "regular",
      label: CUSTOMER_CATEGORY_LABELS.regular,
    };
  }

  return {
    category: "new",
    label: CUSTOMER_CATEGORY_LABELS.new,
  };
}

const CUSTOMER_CACHE_TTL_MS = 10_000;

let cachedCustomerState: {
  profilesById: Map<string, CustomerProfileRecord>;
  rules: CustomerCategoryRules;
} | null = null;
let cachedCustomerExpiresAt = 0;
let inFlightCustomerRead: Promise<{
  profilesById: Map<string, CustomerProfileRecord>;
  rules: CustomerCategoryRules;
}> | null = null;
let customerCacheGeneration = 0;

function invalidateCustomerCache(): void {
  cachedCustomerState = null;
  cachedCustomerExpiresAt = 0;
  inFlightCustomerRead = null;
  customerCacheGeneration += 1;
}

async function fetchPersistedProfilesAndRules(): Promise<{
  profilesById: Map<string, CustomerProfileRecord>;
  rules: CustomerCategoryRules;
}> {
  const local = readLocalCustomerStore();
  const profilesById = new Map<string, CustomerProfileRecord>(
    Object.values(local.profiles).map((p) => [p.id, p]),
  );
  let rules = local.rules;

  const supabase = getSupabaseServerClient();
  if (!supabase) {
    return { profilesById, rules };
  }

  const [custRes, rulesRes] = await Promise.all([
    supabase.from("customers").select("*"),
    supabase
      .from("customer_category_rules")
      .select("*")
      .eq("id", "default")
      .maybeSingle(),
  ]);

  if (!custRes.error && Array.isArray(custRes.data)) {
    for (const row of custRes.data) {
      const phone = String(row.phone ?? "").trim();
      const phoneKey = String(row.phone_key ?? normalizePhoneKey(phone));
      const id = String(row.id ?? customerIdFromPhoneKey(phoneKey));
      const record: CustomerProfileRecord = {
        id,
        phoneKey,
        name: String(row.name ?? ""),
        phone,
        email: String(row.email ?? ""),
        addresses: Array.isArray(row.addresses)
          ? cleanAddresses(row.addresses)
          : [],
        accountStatus:
          row.account_status === "blocked" ? "blocked" : "active",
        createdAt: String(row.created_at ?? new Date().toISOString()),
        updatedAt: String(row.updated_at ?? new Date().toISOString()),
      };
      profilesById.set(record.id, record);
    }
  }

  if (!rulesRes.error && rulesRes.data) {
    rules = normalizeRules({
      regularMinOrders: Number(rulesRes.data.regular_min_orders),
      vipMinOrders: Number(rulesRes.data.vip_min_orders),
      vipMinSpent: Number(rulesRes.data.vip_min_spent),
      inactiveDays: Number(rulesRes.data.inactive_days),
    });
  }

  return { profilesById, rules };
}

async function readPersistedProfilesAndRules(options?: {
  bypassCache?: boolean;
}): Promise<{
  profilesById: Map<string, CustomerProfileRecord>;
  rules: CustomerCategoryRules;
}> {
  const bypassCache = Boolean(options?.bypassCache);
  if (!bypassCache && cachedCustomerState && Date.now() < cachedCustomerExpiresAt) {
    return cachedCustomerState;
  }

  if (!bypassCache && inFlightCustomerRead) {
    return inFlightCustomerRead;
  }

  const generation = customerCacheGeneration;
  const loadPromise = fetchPersistedProfilesAndRules().then((result) => {
    if (generation === customerCacheGeneration) {
      cachedCustomerState = result;
      cachedCustomerExpiresAt = Date.now() + CUSTOMER_CACHE_TTL_MS;
    }
    return result;
  });

  if (!bypassCache) {
    inFlightCustomerRead = loadPromise;
  }

  try {
    return await loadPromise;
  } finally {
    if (!bypassCache && inFlightCustomerRead === loadPromise) {
      inFlightCustomerRead = null;
    }
  }
}

export async function listCustomerProfilesByPhone(): Promise<
  Map<string, CustomerProfileRecord>
> {
  const { profilesById } = await readPersistedProfilesAndRules();
  const byPhone = new Map<string, CustomerProfileRecord>();
  for (const profile of profilesById.values()) {
    byPhone.set(normalizePhoneKey(profile.phone || profile.phoneKey), profile);
  }
  return byPhone;
}

async function saveProfileRecord(record: CustomerProfileRecord): Promise<void> {
  invalidateCustomerCache();
  const local = readLocalCustomerStore();
  local.profiles[record.id] = record;
  writeLocalCustomerStore(local);

  const supabase = getSupabaseServerClient();
  if (!supabase) return;

  await supabase.from("customers").upsert(
    {
      id: record.id,
      phone_key: record.phoneKey,
      name: record.name,
      phone: record.phone,
      email: record.email,
      addresses: record.addresses,
      account_status: record.accountStatus,
      created_at: record.createdAt,
      updated_at: record.updatedAt,
    },
    { onConflict: "id" },
  );
}

export async function listCustomersWithRules(): Promise<{
  customers: CustomerSummary[];
  rules: CustomerCategoryRules;
}> {
  const [orders, persisted] = await Promise.all([
    listOrders(),
    readPersistedProfilesAndRules(),
  ]);

  const { profilesById, rules } = persisted;
  const profileByPhoneKey = new Map<string, CustomerProfileRecord>();
  for (const profile of profilesById.values()) {
    profileByPhoneKey.set(profile.phoneKey, profile);
  }

  // Group all actual orders by normalized phone key (prevents duplicate customer records)
  const ordersByPhoneKey = new Map<string, AdminOrderSummary[]>();
  for (const order of orders) {
    const phoneKey = normalizePhoneKey(order.customerPhone);
    if (!phoneKey) continue;
    const list = ordersByPhoneKey.get(phoneKey) ?? [];
    list.push(order);
    ordersByPhoneKey.set(phoneKey, list);
  }

  const allKeys = new Set<string>([
    ...ordersByPhoneKey.keys(),
    ...profileByPhoneKey.keys(),
  ]);

  const nowMs = Date.now();
  const customers: CustomerSummary[] = [];
  const latestActivityById = new Map<string, number>();

  for (const phoneKey of allKeys) {
    const rawOrders = ordersByPhoneKey.get(phoneKey) ?? [];
    const saved = profileByPhoneKey.get(phoneKey);

    // Sort customer's orders newest-first
    const customerOrders = [...rawOrders].sort((a, b) => {
      const aMs = parseOrderTimestampMs(a.orderDate, a.createdAt) ?? 0;
      const bMs = parseOrderTimestampMs(b.orderDate, b.createdAt) ?? 0;
      return bMs - aMs;
    });

    const latestOrder = customerOrders[0];
    const totalOrders = customerOrders.length;
    const totalSpent =
      Math.round(
        customerOrders.reduce((sum, o) => sum + Number(o.totalAmount || 0), 0) *
          100,
      ) / 100;

    let lastOrderMs: number | null = null;
    for (const ord of customerOrders) {
      const ms = parseOrderTimestampMs(ord.orderDate, ord.createdAt);
      if (ms !== null && (lastOrderMs === null || ms > lastOrderMs)) {
        lastOrderMs = ms;
      }
    }

    const orderAddresses = customerOrders
      .map((o) => o.deliveryAddress)
      .filter((addr): addr is string => Boolean(addr?.trim()));
    const addresses = cleanAddresses([
      ...(saved?.addresses ?? []),
      ...orderAddresses,
    ]);

    const emailFromOrders =
      customerOrders.find((o) => o.customerEmail?.trim())?.customerEmail?.trim() ??
      "";

    const id = saved?.id ?? customerIdFromPhoneKey(phoneKey);
    const name =
      saved?.name?.trim() || latestOrder?.customerName.trim() || "Guest Customer";
    const phone = saved?.phone?.trim() || latestOrder?.customerPhone.trim() || phoneKey;
    const email = saved?.email?.trim() || emailFromOrders;
    const accountStatus: CustomerAccountStatus =
      saved?.accountStatus ?? "active";

    const categoryInfo = categorizeCustomer({
      accountStatus,
      totalOrders,
      totalSpent,
      lastOrderMs,
      rules,
      nowMs,
    });

    const paymentHistory: CustomerPaymentRecord[] = customerOrders.map((ord) => ({
      orderId: ord.id,
      paymentMethod: ord.paymentMethod,
      amount: ord.totalAmount,
      status: ord.status,
      date: ord.orderDate || ord.createdAt || "—",
    }));

    const savedUpdatedMs = saved?.updatedAt
      ? Date.parse(saved.updatedAt)
      : Number.NaN;
    const savedCreatedMs = saved?.createdAt
      ? Date.parse(saved.createdAt)
      : Number.NaN;
    latestActivityById.set(
      id,
      Math.max(
        lastOrderMs ?? 0,
        Number.isFinite(savedUpdatedMs) ? savedUpdatedMs : 0,
        Number.isFinite(savedCreatedMs) ? savedCreatedMs : 0,
      ),
    );

    customers.push({
      id,
      name,
      phone,
      email,
      deliveryAddress: addresses[0] ?? "",
      addresses,
      totalOrders,
      totalSpent,
      lastOrderDate: latestOrder?.orderDate || "No orders yet",
      lastOrderTimestamp:
        lastOrderMs !== null ? new Date(lastOrderMs).toISOString() : null,
      category: categoryInfo.category,
      categoryLabel: categoryInfo.label,
      accountStatus,
      orders: customerOrders,
      paymentHistory,
    });
  }

  customers.sort((a, b) => {
    const aMs = latestActivityById.get(a.id) ?? 0;
    const bMs = latestActivityById.get(b.id) ?? 0;
    return bMs - aMs;
  });

  return { customers, rules };
}

export async function getCustomerById(
  id: string,
): Promise<CustomerSummary | null> {
  const { customers } = await listCustomersWithRules();
  return customers.find((c) => c.id === id) ?? null;
}

export async function updateCustomerDetails(
  id: string,
  input: {
    name?: string;
    phone?: string;
    email?: string;
    addresses?: string[];
    accountStatus?: CustomerAccountStatus;
  },
): Promise<{ customer?: CustomerSummary; error?: string; status?: number }> {
  const { customers } = await listCustomersWithRules();
  const existing = customers.find((c) => c.id === id);
  if (!existing) {
    return { error: "Customer not found.", status: 404 };
  }

  const nextName =
    input.name !== undefined ? input.name.trim() : existing.name;
  if (!nextName) {
    return { error: "Customer name cannot be empty.", status: 400 };
  }

  const nextPhone =
    input.phone !== undefined ? input.phone.trim() : existing.phone;
  if (!nextPhone) {
    return { error: "Phone number cannot be empty.", status: 400 };
  }

  const nextPhoneKey = normalizePhoneKey(nextPhone);
  const currentPhoneKey = normalizePhoneKey(existing.phone);
  const duplicate = customers.find(
    (c) => c.id !== id && normalizePhoneKey(c.phone) === nextPhoneKey,
  );
  if (duplicate) {
    return {
      error: "Another customer already exists with this phone number.",
      status: 409,
    };
  }

  const nextEmail =
    input.email !== undefined ? input.email.trim() : existing.email;
  const nextAddresses =
    input.addresses !== undefined
      ? cleanAddresses(input.addresses)
      : existing.addresses;
  const nextStatus: CustomerAccountStatus =
    input.accountStatus === "blocked" || input.accountStatus === "active"
      ? input.accountStatus
      : existing.accountStatus;

  const now = new Date().toISOString();
  const record: CustomerProfileRecord = {
    id,
    phoneKey: currentPhoneKey || nextPhoneKey,
    name: nextName,
    phone: nextPhone,
    email: nextEmail,
    addresses: nextAddresses,
    accountStatus: nextStatus,
    createdAt: existing.lastOrderTimestamp ?? now,
    updatedAt: now,
  };

  await saveProfileRecord(record);
  const updated = await getCustomerById(id);
  return { customer: updated ?? undefined };
}

export async function setCustomerAccountStatus(
  id: string,
  accountStatus: CustomerAccountStatus,
): Promise<{ customer?: CustomerSummary; error?: string; status?: number }> {
  return updateCustomerDetails(id, { accountStatus });
}

export async function updateCategoryRules(
  input: Partial<CustomerCategoryRules>,
): Promise<CustomerCategoryRules> {
  invalidateCustomerCache();
  const next = normalizeRules(input);

  const local = readLocalCustomerStore();
  local.rules = next;
  writeLocalCustomerStore(local);

  const supabase = getSupabaseServerClient();
  if (supabase) {
    await supabase.from("customer_category_rules").upsert(
      {
        id: "default",
        regular_min_orders: next.regularMinOrders,
        vip_min_orders: next.vipMinOrders,
        vip_min_spent: next.vipMinSpent,
        inactive_days: next.inactiveDays,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "id" },
    );
  }

  return next;
}

export async function isCustomerBlockedByPhone(phone: string): Promise<boolean> {
  const phoneKey = normalizePhoneKey(phone);
  if (!phoneKey) return false;
  const { profilesById } = await readPersistedProfilesAndRules();
  for (const profile of profilesById.values()) {
    if (profile.phoneKey === phoneKey && profile.accountStatus === "blocked") {
      return true;
    }
  }
  return false;
}

export async function getCustomerProfileByPhone(phone: string): Promise<{
  found: boolean;
  name: string;
  phone: string;
  addresses: string[];
  accountStatus: CustomerAccountStatus;
}> {
  const phoneKey = normalizePhoneKey(phone);
  if (!phoneKey) {
    return {
      found: false,
      name: "",
      phone: phone.trim(),
      addresses: [],
      accountStatus: "active",
    };
  }

  const { profilesById } = await readPersistedProfilesAndRules();
  const saved = Array.from(profilesById.values()).find(
    (p) => p.phoneKey === phoneKey,
  );

  if (saved) {
    return {
      found: true,
      name: saved.name,
      phone: saved.phone || phone.trim(),
      addresses: saved.addresses ?? [],
      accountStatus: saved.accountStatus,
    };
  }

  const orders = await listOrders();
  const matchingOrders = orders
    .filter((o) => normalizePhoneKey(o.customerPhone) === phoneKey)
    .sort((a, b) => {
      const aMs = parseOrderTimestampMs(a.orderDate, a.createdAt) ?? 0;
      const bMs = parseOrderTimestampMs(b.orderDate, b.createdAt) ?? 0;
      return bMs - aMs;
    });

  if (matchingOrders.length > 0) {
    const latest = matchingOrders[0];
    return {
      found: true,
      name: latest.customerName,
      phone: latest.customerPhone || phone.trim(),
      addresses: [],
      accountStatus: "active",
    };
  }

  return {
    found: false,
    name: "",
    phone: phone.trim(),
    addresses: [],
    accountStatus: "active",
  };
}

export async function upsertCustomerProfileByPhone(input: {
  phone: string;
  name?: string;
  addresses?: string[];
}): Promise<{
  name: string;
  phone: string;
  addresses: string[];
  accountStatus: CustomerAccountStatus;
}> {
  const phoneKey = normalizePhoneKey(input.phone);
  if (!phoneKey) {
    return {
      name: input.name?.trim() || "",
      phone: input.phone.trim(),
      addresses: cleanAddresses(input.addresses ?? []),
      accountStatus: "active",
    };
  }

  const { profilesById } = await readPersistedProfilesAndRules();
  const existing = Array.from(profilesById.values()).find(
    (p) => p.phoneKey === phoneKey,
  );

  const now = new Date().toISOString();
  const nextAddresses =
    input.addresses !== undefined
      ? cleanAddresses(input.addresses)
      : existing?.addresses ?? [];

  const record: CustomerProfileRecord = {
    id: existing?.id ?? customerIdFromPhoneKey(phoneKey),
    phoneKey,
    name: input.name?.trim() || existing?.name?.trim() || "",
    phone: input.phone.trim() || existing?.phone?.trim() || "",
    email: existing?.email ?? "",
    addresses: nextAddresses,
    accountStatus: existing?.accountStatus ?? "active",
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  };

  await saveProfileRecord(record);
  return {
    name: record.name,
    phone: record.phone,
    addresses: record.addresses,
    accountStatus: record.accountStatus,
  };
}

export async function syncCustomerFromOrder(input: {
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  deliveryAddress?: string;
}): Promise<void> {
  const phoneKey = normalizePhoneKey(input.customerPhone);
  if (!phoneKey) return;

  const { profilesById } = await readPersistedProfilesAndRules();
  const existing = Array.from(profilesById.values()).find(
    (p) => p.phoneKey === phoneKey,
  );

  const now = new Date().toISOString();
  const nextAddresses = cleanAddresses([
    ...(input.deliveryAddress ? [input.deliveryAddress] : []),
    ...(existing?.addresses ?? []),
  ]);

  const record: CustomerProfileRecord = {
    id: existing?.id ?? customerIdFromPhoneKey(phoneKey),
    phoneKey,
    name: input.customerName.trim() || existing?.name?.trim() || "",
    phone: input.customerPhone.trim() || existing?.phone?.trim() || "",
    email: input.customerEmail?.trim() || existing?.email?.trim() || "",
    addresses: nextAddresses,
    accountStatus: existing?.accountStatus ?? "active",
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  };

  await saveProfileRecord(record);
}

/**
 * Checks whether a customer exists by normalized 10-digit phone_key in
 * Supabase PostgreSQL (or local fallback). Logs into the existing account or
 * creates a single new account without duplicates.
 */
export async function authenticateOrCreateCustomerByPhone(rawPhone: string): Promise<{
  customer?: CustomerProfileRecord;
  isNewUser?: boolean;
  error?: string;
  status?: number;
}> {
  const rawDigits = rawPhone.replace(/\D+/g, "");
  const phoneKey =
    rawDigits.length === 12 && rawDigits.startsWith("91")
      ? rawDigits.slice(2)
      : rawDigits.length === 10
        ? rawDigits
        : "";

  if (!/^\d{10}$/.test(phoneKey) || phoneKey === "0000000000") {
    return {
      error: "Please enter a valid 10-digit mobile number.",
      status: 400,
    };
  }

  const formattedPhone = `+91 ${phoneKey.slice(0, 5)} ${phoneKey.slice(5)}`;
  const now = new Date().toISOString();
  const supabase = getSupabaseServerClient();

  let existing: CustomerProfileRecord | undefined;

  if (supabase) {
    const { data, error } = await supabase
      .from("customers")
      .select("*")
      .eq("phone_key", phoneKey)
      .maybeSingle();

    if (error) {
      return {
        error: `Database error while looking up user: ${error.message}`,
        status: 500,
      };
    }

    if (data) {
      existing = {
        id: String(data.id ?? customerIdFromPhoneKey(phoneKey)),
        phoneKey: String(data.phone_key ?? phoneKey),
        name: String(data.name ?? "").trim(),
        phone: String(data.phone ?? formattedPhone).trim(),
        email: String(data.email ?? "").trim(),
        addresses: Array.isArray(data.addresses)
          ? cleanAddresses(data.addresses)
          : [],
        accountStatus:
          data.account_status === "blocked" ? "blocked" : "active",
        createdAt: String(data.created_at ?? now),
        updatedAt: String(data.updated_at ?? now),
      };
    }
  }

  if (!existing) {
    const local = readLocalCustomerStore();
    existing = Object.values(local.profiles).find(
      (profile) => profile.phoneKey === phoneKey,
    );
  }

  if (existing) {
    if (existing.accountStatus === "blocked") {
      return {
        error: "This account is blocked. Please contact support.",
        status: 403,
      };
    }

    const updatedRecord: CustomerProfileRecord = {
      ...existing,
      phone: existing.phone || formattedPhone,
      updatedAt: now,
    };

    const local = readLocalCustomerStore();
    local.profiles[updatedRecord.id] = updatedRecord;
    writeLocalCustomerStore(local);
    invalidateCustomerCache();

    if (supabase) {
      const { error: updateErr } = await supabase
        .from("customers")
        .update({ updated_at: now })
        .eq("id", updatedRecord.id);
      if (updateErr) {
        return {
          error: `Database error while updating login timestamp: ${updateErr.message}`,
          status: 500,
        };
      }
    }

    return { customer: updatedRecord, isNewUser: false };
  }

  // New user: check if past orders exist for this mobile number to prefill name
  const existingOrders = await listOrders();
  const matchedOrder = existingOrders.find(
    (order) => normalizePhoneKey(order.customerPhone) === phoneKey,
  );

  const newRecord: CustomerProfileRecord = {
    id: customerIdFromPhoneKey(phoneKey),
    phoneKey,
    name: matchedOrder?.customerName?.trim() || "",
    phone: formattedPhone,
    email: "",
    addresses: [],
    accountStatus: "active",
    createdAt: now,
    updatedAt: now,
  };

  const local = readLocalCustomerStore();
  local.profiles[newRecord.id] = newRecord;
  writeLocalCustomerStore(local);
  invalidateCustomerCache();

  if (supabase) {
    const { data: upserted, error: upsertErr } = await supabase
      .from("customers")
      .upsert(
        {
          id: newRecord.id,
          phone_key: newRecord.phoneKey,
          name: newRecord.name,
          phone: newRecord.phone,
          email: newRecord.email,
          addresses: newRecord.addresses,
          account_status: newRecord.accountStatus,
          created_at: newRecord.createdAt,
          updated_at: newRecord.updatedAt,
        },
        { onConflict: "phone_key" },
      )
      .select("*")
      .maybeSingle();

    if (upsertErr) {
      return {
        error: `Database error while creating user account: ${upsertErr.message}`,
        status: 500,
      };
    }

    if (upserted) {
      newRecord.id = String(upserted.id ?? newRecord.id);
      newRecord.name = String(upserted.name ?? newRecord.name);
      newRecord.phone = String(upserted.phone ?? newRecord.phone);
      newRecord.email = String(upserted.email ?? newRecord.email);
    }
  }

  return { customer: newRecord, isNewUser: true };
}
