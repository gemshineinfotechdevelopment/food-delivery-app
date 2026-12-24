import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import type { CustomerProfileRecord } from "./admin-types";
import { authenticateOrCreateCustomerByPhone } from "./customer-store";
import { getSupabaseServerClient } from "./supabase";

export const OTP_EXPIRY_MS = 2 * 60 * 1000; // 2 minutes (120 seconds)
export const RESEND_COOLDOWN_MS = 30 * 1000; // 30 seconds
export const RESEND_WINDOW_MS = 10 * 60 * 1000;
export const MAX_RESENDS_PER_WINDOW = 5;
export const SHORT_LOCK_DURATION_MS = 5 * 60 * 1000; // 4th incorrect attempt -> 5 mins
export const LONG_LOCK_DURATION_MS = 60 * 60 * 1000; // 5th+ incorrect attempt -> 1 hour

export interface OtpSecurityRecord {
  phoneKey: string;
  otpHash: string;
  otpCreatedAt: string | null;
  otpExpiresAt: string | null;
  attemptCount: number;
  lockedUntil: string | null;
  lastSentAt: string | null;
  lastResendAt: string | null;
  resendCount: number;
  resendWindowStart: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SendOtpResponsePayload {
  sent: boolean;
  phoneKey: string;
  formattedPhone: string;
  demoOtp?: string;
  otpCreatedAt: string | null;
  otpExpiresAt: string | null;
  lastResendAt: string | null;
  resendAvailableAt: string | null;
  resendCooldownSeconds: number;
  attemptCount: number;
  remainingAttemptsBeforeLock: number;
  locked: boolean;
  lockedUntil: string | null;
  lockRemainingSeconds: number;
  serverTime: string;
  message: string;
}

export interface VerifyOtpResponsePayload {
  authenticated: boolean;
  isNewUser?: boolean;
  user?: CustomerProfileRecord;
  attemptCount: number;
  remainingAttemptsBeforeLock: number;
  locked: boolean;
  lockedUntil: string | null;
  lockRemainingSeconds: number;
  expired?: boolean;
  serverTime: string;
  message?: string;
  error?: string;
  status: number;
}

export type OtpTransportHook = (payload: {
  phoneKey: string;
  formattedPhone: string;
  otp: string;
  expiresAt: string;
}) => Promise<void> | void;

const DATA_DIR = process.env.VERCEL
  ? path.join(os.tmpdir(), "spicecraft-data")
  : path.join(process.cwd(), ".data");
const OTP_STORE_FILE = path.join(DATA_DIR, "otp-security-store.json");

let memoryOtpStore: Record<string, OtpSecurityRecord> = {};
let customOtpTransport: OtpTransportHook | null = null;
const demoPlainOtpCache = new Map<string, { otp: string; expiresAt: string }>();

function shouldExposeDemoOtp(): boolean {
  const flag = process.env.EXPOSE_DEMO_OTP?.trim().toLowerCase();
  if (flag === "false") return false;
  if (flag === "true") return true;
  return !process.env.SMS_WEBHOOK_URL?.trim();
}

/**
 * Registers an SMS/delivery transport callback (or test capture hook).
 * OTPs are never written to logs.
 */
export function setOtpDeliveryTransport(hook: OtpTransportHook | null): void {
  customOtpTransport = hook;
}

function getOtpHashSecret(): string {
  return (
    process.env.OTP_HASH_SECRET?.trim() ||
    process.env.ADMIN_AUTH_SECRET?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    "spicecraft-dev-otp-hmac-secret-2026"
  );
}

/**
 * Generates a cryptographically random 6-digit OTP.
 */
export function generateSecureOtpCode(): string {
  return String(crypto.randomInt(100000, 1000000));
}

function generateShuffledOtpCode(previousOtp?: string): string {
  let code = generateSecureOtpCode();
  while (previousOtp && code === previousOtp) {
    code = generateSecureOtpCode();
  }
  return code;
}

function computeOtpDigest(phoneKey: string, otp: string, salt: string): string {
  return crypto
    .createHmac("sha256", getOtpHashSecret())
    .update(`${phoneKey}:${salt}:${otp}`)
    .digest("hex");
}

/**
 * Produces a salted HMAC-SHA256 OTP hash (`salt:digest`) so plain-text OTPs
 * are never persisted and identical codes hash differently across resends.
 */
export function hashOtp(
  phoneKey: string,
  otp: string,
  salt: string = crypto.randomBytes(16).toString("hex"),
): string {
  return `${salt}:${computeOtpDigest(phoneKey, otp, salt)}`;
}

function verifyStoredOtpHash(
  storedHash: string,
  phoneKey: string,
  candidateOtp: string,
): boolean {
  if (!storedHash || !storedHash.includes(":")) return false;
  const [salt, expectedDigest] = storedHash.split(":");
  if (!salt || !expectedDigest) return false;

  const candidateDigest = computeOtpDigest(phoneKey, candidateOtp, salt);
  const expectedBuf = Buffer.from(expectedDigest, "utf8");
  const candidateBuf = Buffer.from(candidateDigest, "utf8");
  if (expectedBuf.length !== candidateBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, candidateBuf);
}

export function normalizeIndianPhoneDigits(rawPhone: string): string | null {
  const digits = rawPhone.replace(/\D+/g, "");
  const phoneKey =
    digits.length === 12 && digits.startsWith("91")
      ? digits.slice(2)
      : digits.length === 10
        ? digits
        : "";
  if (!/^\d{10}$/.test(phoneKey) || phoneKey === "0000000000") {
    return null;
  }
  return phoneKey;
}

export function formatIndianPhone(phoneKey: string): string {
  return `+91 ${phoneKey.slice(0, 5)} ${phoneKey.slice(5)}`;
}

export function formatLockCountdown(seconds: number): string {
  const clamped = Math.max(0, Math.floor(seconds));
  const displaySeconds = clamped >= 3600 ? 3599 : clamped;
  const mins = String(Math.floor(displaySeconds / 60)).padStart(2, "0");
  const secs = String(displaySeconds % 60).padStart(2, "0");
  return `${mins}:${secs}`;
}

export function buildLockErrorMessage(lockRemainingSeconds: number): string {
  return `Too many incorrect attempts. Try again in ${formatLockCountdown(lockRemainingSeconds)} minutes.`;
}

function readLocalOtpStore(): Record<string, OtpSecurityRecord> {
  try {
    if (!fs.existsSync(OTP_STORE_FILE)) {
      return structuredClone(memoryOtpStore);
    }
    const raw = fs.readFileSync(OTP_STORE_FILE, "utf8");
    const parsed = JSON.parse(raw) as Record<string, OtpSecurityRecord>;
    if (parsed && typeof parsed === "object") {
      memoryOtpStore = parsed;
      return structuredClone(parsed);
    }
  } catch {
    // Fall back to in-memory store
  }
  return structuredClone(memoryOtpStore);
}

function writeLocalOtpStore(store: Record<string, OtpSecurityRecord>): void {
  memoryOtpStore = structuredClone(store);
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(OTP_STORE_FILE, JSON.stringify(store, null, 2));
  } catch {
    // Keep memory store even on read-only FS
  }
}

function isMissingSchemaError(
  error: { code?: string; message?: string } | null,
): boolean {
  if (!error) return false;
  const msg = (error.message ?? "").toLowerCase();
  return (
    error.code === "42P01" ||
    error.code === "42703" ||
    error.code === "PGRST204" ||
    error.code === "PGRST205" ||
    (msg.includes("otp_verifications") &&
      (msg.includes("does not exist") || msg.includes("schema cache"))) ||
    msg.includes("otp_created_at") ||
    msg.includes("last_resend_at")
  );
}

async function getOtpRecord(phoneKey: string): Promise<OtpSecurityRecord | null> {
  const local = readLocalOtpStore();
  const supabase = getSupabaseServerClient();

  if (supabase) {
    const { data, error } = await supabase
      .from("otp_verifications")
      .select("*")
      .eq("phone_key", phoneKey)
      .maybeSingle();

    if (!error && data) {
      const record: OtpSecurityRecord = {
        phoneKey: String(data.phone_key ?? phoneKey),
        otpHash: String(data.otp_hash ?? ""),
        otpCreatedAt: data.otp_created_at
          ? String(data.otp_created_at)
          : local[phoneKey]?.otpCreatedAt ?? null,
        otpExpiresAt: data.otp_expires_at ? String(data.otp_expires_at) : null,
        attemptCount: Number(data.attempt_count ?? 0),
        lockedUntil: data.locked_until ? String(data.locked_until) : null,
        lastSentAt: data.last_sent_at ? String(data.last_sent_at) : null,
        lastResendAt: data.last_resend_at
          ? String(data.last_resend_at)
          : local[phoneKey]?.lastResendAt ?? null,
        resendCount: Number(data.resend_count ?? 0),
        resendWindowStart: data.resend_window_start
          ? String(data.resend_window_start)
          : null,
        createdAt: String(data.created_at ?? new Date().toISOString()),
        updatedAt: String(data.updated_at ?? new Date().toISOString()),
      };
      local[phoneKey] = record;
      writeLocalOtpStore(local);
      return record;
    }

    if (error && !isMissingSchemaError(error)) {
      return local[phoneKey] ?? null;
    }
  }

  return local[phoneKey] ?? null;
}

async function saveOtpRecord(record: OtpSecurityRecord): Promise<void> {
  const local = readLocalOtpStore();
  local[record.phoneKey] = record;
  writeLocalOtpStore(local);

  const supabase = getSupabaseServerClient();
  if (!supabase) return;

  const fullRow = {
    phone_key: record.phoneKey,
    otp_hash: record.otpHash,
    otp_created_at: record.otpCreatedAt,
    otp_expires_at: record.otpExpiresAt,
    attempt_count: record.attemptCount,
    locked_until: record.lockedUntil,
    last_sent_at: record.lastSentAt,
    last_resend_at: record.lastResendAt,
    resend_count: record.resendCount,
    resend_window_start: record.resendWindowStart,
    created_at: record.createdAt,
    updated_at: record.updatedAt,
  };

  const { error } = await supabase
    .from("otp_verifications")
    .upsert(fullRow, { onConflict: "phone_key" });

  if (error && isMissingSchemaError(error)) {
    // Retry without migration 006 columns if DB still only has migration 005
    const baseRow = {
      phone_key: record.phoneKey,
      otp_hash: record.otpHash,
      otp_expires_at: record.otpExpiresAt,
      attempt_count: record.attemptCount,
      locked_until: record.lockedUntil,
      last_sent_at: record.lastSentAt,
      resend_count: record.resendCount,
      resend_window_start: record.resendWindowStart,
      created_at: record.createdAt,
      updated_at: record.updatedAt,
    };
    await supabase
      .from("otp_verifications")
      .upsert(baseRow, { onConflict: "phone_key" });
    return;
  }

  if (error) {
    throw new Error("Failed to persist OTP security state.");
  }
}

function getLockState(
  record: OtpSecurityRecord | null,
  nowMs: number,
): { locked: boolean; lockedUntil: string | null; lockRemainingSeconds: number } {
  if (!record?.lockedUntil) {
    return { locked: false, lockedUntil: null, lockRemainingSeconds: 0 };
  }
  const lockedUntilMs = Date.parse(record.lockedUntil);
  if (!Number.isFinite(lockedUntilMs) || lockedUntilMs <= nowMs) {
    return { locked: false, lockedUntil: null, lockRemainingSeconds: 0 };
  }
  return {
    locked: true,
    lockedUntil: new Date(lockedUntilMs).toISOString(),
    lockRemainingSeconds: Math.max(1, Math.ceil((lockedUntilMs - nowMs) / 1000)),
  };
}

function getResendCooldownState(
  record: OtpSecurityRecord | null,
  nowMs: number,
): { resendCooldownSeconds: number; resendAvailableAt: string | null } {
  const anchor = record?.lastResendAt ?? record?.lastSentAt;
  if (!anchor) {
    return { resendCooldownSeconds: 0, resendAvailableAt: null };
  }
  const anchorMs = Date.parse(anchor);
  if (!Number.isFinite(anchorMs)) {
    return { resendCooldownSeconds: 0, resendAvailableAt: null };
  }
  const availableMs = anchorMs + RESEND_COOLDOWN_MS;
  if (availableMs <= nowMs) {
    return { resendCooldownSeconds: 0, resendAvailableAt: null };
  }
  return {
    resendCooldownSeconds: Math.max(1, Math.ceil((availableMs - nowMs) / 1000)),
    resendAvailableAt: new Date(availableMs).toISOString(),
  };
}

function remainingBeforeShortLock(attemptCount: number): number {
  if (attemptCount >= 4) return 0;
  return Math.max(0, 4 - attemptCount);
}

async function dispatchOtpToProvider(payload: {
  phoneKey: string;
  formattedPhone: string;
  otp: string;
  expiresAt: string;
}): Promise<void> {
  if (customOtpTransport) {
    await customOtpTransport(payload);
    return;
  }

  const webhookUrl = process.env.SMS_WEBHOOK_URL?.trim();
  if (webhookUrl) {
    await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        to: `+91${payload.phoneKey}`,
        message: `Your verification OTP is ${payload.otp}. It expires in 2 minutes.`,
        expiresAt: payload.expiresAt,
      }),
    }).catch(() => {});
  }
}

/**
 * Reads current attempt count, lock status, OTP expiry, and resend cooldown
 * using server time without creating or sending a new OTP.
 */
export async function getOtpSecuritySnapshot(
  rawPhone: string,
  nowMs: number = Date.now(),
): Promise<{
  phoneKey: string;
  formattedPhone: string;
  demoOtp?: string;
  attemptCount: number;
  remainingAttemptsBeforeLock: number;
  locked: boolean;
  lockedUntil: string | null;
  lockRemainingSeconds: number;
  otpCreatedAt: string | null;
  otpExpiresAt: string | null;
  lastResendAt: string | null;
  resendAvailableAt: string | null;
  resendCooldownSeconds: number;
  hasActiveOtp: boolean;
  serverTime: string;
} | null> {
  const phoneKey = normalizeIndianPhoneDigits(rawPhone);
  if (!phoneKey) return null;

  const existing = await getOtpRecord(phoneKey);
  const attemptCount = existing?.attemptCount ?? 0;
  const lockState = getLockState(existing, nowMs);
  const cooldown = getResendCooldownState(existing, nowMs);
  const expMs = existing?.otpExpiresAt ? Date.parse(existing.otpExpiresAt) : NaN;
  const hasActiveOtp =
    Boolean(existing?.otpHash) && Number.isFinite(expMs) && expMs > nowMs;
  const cachedDemo = demoPlainOtpCache.get(phoneKey);
  const demoOtp =
    shouldExposeDemoOtp() &&
    hasActiveOtp &&
    cachedDemo &&
    cachedDemo.expiresAt === existing?.otpExpiresAt
      ? cachedDemo.otp
      : undefined;

  return {
    phoneKey,
    formattedPhone: formatIndianPhone(phoneKey),
    ...(demoOtp ? { demoOtp } : {}),
    attemptCount,
    remainingAttemptsBeforeLock: remainingBeforeShortLock(attemptCount),
    locked: lockState.locked,
    lockedUntil: lockState.lockedUntil,
    lockRemainingSeconds: lockState.lockRemainingSeconds,
    otpCreatedAt: existing?.otpCreatedAt ?? null,
    otpExpiresAt: existing?.otpExpiresAt ?? null,
    lastResendAt: existing?.lastResendAt ?? null,
    resendAvailableAt: cooldown.resendAvailableAt,
    resendCooldownSeconds: cooldown.resendCooldownSeconds,
    hasActiveOtp,
    serverTime: new Date(nowMs).toISOString(),
  };
}

/**
 * Issues or resends a cryptographically random 6-digit OTP on the backend:
 * - Generates a fresh OTP and invalidates any previous OTP immediately.
 * - Enforces a strict 30-second resend cooldown and sliding-window rate limit.
 * - Preserves failed attempt counts and active lockouts.
 * - Never exposes OTP values or secrets in API responses or logs.
 */
export async function issueServerDemoOtp(input: {
  rawPhone: string;
  resend?: boolean;
  nowMs?: number;
}): Promise<{ payload: SendOtpResponsePayload; status: number }> {
  const phoneKey = normalizeIndianPhoneDigits(input.rawPhone);
  const nowMs = input.nowMs ?? Date.now();
  const nowIso = new Date(nowMs).toISOString();

  if (!phoneKey) {
    return {
      status: 400,
      payload: {
        sent: false,
        phoneKey: "",
        formattedPhone: "",
        otpCreatedAt: null,
        otpExpiresAt: null,
        lastResendAt: null,
        resendAvailableAt: null,
        resendCooldownSeconds: 0,
        attemptCount: 0,
        remainingAttemptsBeforeLock: 4,
        locked: false,
        lockedUntil: null,
        lockRemainingSeconds: 0,
        serverTime: nowIso,
        message: "Please enter a valid 10-digit mobile number.",
      },
    };
  }

  const existing = await getOtpRecord(phoneKey);
  const lockState = getLockState(existing, nowMs);
  const attemptCount = existing?.attemptCount ?? 0;

  // Never allow OTP generation/resend while locked
  if (lockState.locked) {
    return {
      status: 429,
      payload: {
        sent: false,
        phoneKey,
        formattedPhone: formatIndianPhone(phoneKey),
        otpCreatedAt: null,
        otpExpiresAt: null,
        lastResendAt: existing?.lastResendAt ?? null,
        resendAvailableAt: lockState.lockedUntil,
        resendCooldownSeconds: lockState.lockRemainingSeconds,
        attemptCount,
        remainingAttemptsBeforeLock: 0,
        locked: true,
        lockedUntil: lockState.lockedUntil,
        lockRemainingSeconds: lockState.lockRemainingSeconds,
        serverTime: nowIso,
        message: buildLockErrorMessage(lockState.lockRemainingSeconds),
      },
    };
  }

  const cooldown = getResendCooldownState(existing, nowMs);
  const cachedDemo = demoPlainOtpCache.get(phoneKey);
  const hasCachedDemoMatch =
    Boolean(cachedDemo) && cachedDemo?.expiresAt === existing?.otpExpiresAt;

  // When user submits phone without explicit resend and still has an unexpired OTP,
  // resume the existing challenge state without issuing a duplicate OTP.
  if (
    !input.resend &&
    existing?.otpHash &&
    existing.otpExpiresAt &&
    (!shouldExposeDemoOtp() || hasCachedDemoMatch || cooldown.resendCooldownSeconds > 0)
  ) {
    const expMs = Date.parse(existing.otpExpiresAt);
    if (Number.isFinite(expMs) && expMs > nowMs) {
      return {
        status: 200,
        payload: {
          sent: true,
          phoneKey,
          formattedPhone: formatIndianPhone(phoneKey),
          ...(shouldExposeDemoOtp() && hasCachedDemoMatch
            ? { demoOtp: cachedDemo!.otp }
            : {}),
          otpCreatedAt: existing.otpCreatedAt,
          otpExpiresAt: existing.otpExpiresAt,
          lastResendAt: existing.lastResendAt,
          resendAvailableAt: cooldown.resendAvailableAt,
          resendCooldownSeconds: cooldown.resendCooldownSeconds,
          attemptCount,
          remainingAttemptsBeforeLock: remainingBeforeShortLock(attemptCount),
          locked: false,
          lockedUntil: null,
          lockRemainingSeconds: 0,
          serverTime: nowIso,
          message: "OTP sent successfully. Valid for 2 minutes.",
        },
      };
    }
  }

  // Enforce 30-second cooldown before generating a new OTP
  if (cooldown.resendCooldownSeconds > 0) {
    return {
      status: 429,
      payload: {
        sent: false,
        phoneKey,
        formattedPhone: formatIndianPhone(phoneKey),
        otpCreatedAt: existing?.otpCreatedAt ?? null,
        otpExpiresAt: existing?.otpExpiresAt ?? null,
        lastResendAt: existing?.lastResendAt ?? null,
        resendAvailableAt: cooldown.resendAvailableAt,
        resendCooldownSeconds: cooldown.resendCooldownSeconds,
        attemptCount,
        remainingAttemptsBeforeLock: remainingBeforeShortLock(attemptCount),
        locked: false,
        lockedUntil: null,
        lockRemainingSeconds: 0,
        serverTime: nowIso,
        message: `Please wait ${cooldown.resendCooldownSeconds}s before requesting another OTP.`,
      },
    };
  }

  // Enforce sliding-window resend rate limit
  const windowExpired =
    !existing?.resendWindowStart ||
    !Number.isFinite(Date.parse(existing.resendWindowStart)) ||
    nowMs - Date.parse(existing.resendWindowStart) >= RESEND_WINDOW_MS;

  if (input.resend && !windowExpired && (existing?.resendCount ?? 0) >= MAX_RESENDS_PER_WINDOW) {
    const windowStartMs = Date.parse(existing!.resendWindowStart!);
    const waitSecs = Math.max(
      1,
      Math.ceil((RESEND_WINDOW_MS - (nowMs - windowStartMs)) / 1000),
    );
    return {
      status: 429,
      payload: {
        sent: false,
        phoneKey,
        formattedPhone: formatIndianPhone(phoneKey),
        otpCreatedAt: existing?.otpCreatedAt ?? null,
        otpExpiresAt: existing?.otpExpiresAt ?? null,
        lastResendAt: existing?.lastResendAt ?? null,
        resendAvailableAt: new Date(nowMs + waitSecs * 1000).toISOString(),
        resendCooldownSeconds: waitSecs,
        attemptCount,
        remainingAttemptsBeforeLock: remainingBeforeShortLock(attemptCount),
        locked: false,
        lockedUntil: null,
        lockRemainingSeconds: 0,
        serverTime: nowIso,
        message: `Too many OTP requests. Please try again in ${formatLockCountdown(waitSecs)} minutes.`,
      },
    };
  }

  // Generate a brand-new 6-digit OTP (distinct from previous OTP) and replace previous hash immediately
  const freshOtp = generateShuffledOtpCode(
    input.resend ? cachedDemo?.otp : undefined,
  );
  const otpExpiresAt = new Date(nowMs + OTP_EXPIRY_MS).toISOString();
  const resendAvailableAt = new Date(nowMs + RESEND_COOLDOWN_MS).toISOString();
  const formattedPhone = formatIndianPhone(phoneKey);
  demoPlainOtpCache.set(phoneKey, { otp: freshOtp, expiresAt: otpExpiresAt });

  const nextResendWindowStart = windowExpired
    ? nowIso
    : existing!.resendWindowStart;
  const nextResendCount = input.resend
    ? windowExpired
      ? 1
      : (existing?.resendCount ?? 0) + 1
    : windowExpired
      ? 0
      : (existing?.resendCount ?? 0);

  const nextRecord: OtpSecurityRecord = {
    phoneKey,
    otpHash: hashOtp(phoneKey, freshOtp),
    otpCreatedAt: nowIso,
    otpExpiresAt,
    attemptCount, // Preserve failed attempt count across resends
    lockedUntil: null,
    lastSentAt: nowIso,
    lastResendAt: input.resend ? nowIso : existing?.lastResendAt ?? nowIso,
    resendCount: nextResendCount,
    resendWindowStart: nextResendWindowStart,
    createdAt: existing?.createdAt ?? nowIso,
    updatedAt: nowIso,
  };

  await saveOtpRecord(nextRecord);
  await dispatchOtpToProvider({
    phoneKey,
    formattedPhone,
    otp: freshOtp,
    expiresAt: otpExpiresAt,
  });

  return {
    status: 200,
    payload: {
      sent: true,
      phoneKey,
      formattedPhone,
      ...(shouldExposeDemoOtp() ? { demoOtp: freshOtp } : {}),
      otpCreatedAt: nowIso,
      otpExpiresAt,
      lastResendAt: nextRecord.lastResendAt,
      resendAvailableAt,
      resendCooldownSeconds: Math.ceil(RESEND_COOLDOWN_MS / 1000),
      attemptCount,
      remainingAttemptsBeforeLock: remainingBeforeShortLock(attemptCount),
      locked: false,
      lockedUntil: null,
      lockRemainingSeconds: 0,
      serverTime: nowIso,
      message: input.resend
        ? "New OTP sent successfully. Previous OTP is now invalid."
        : "OTP sent successfully. Valid for 2 minutes.",
    },
  };
}

/**
 * Verifies the 6-digit OTP strictly on the backend using server timestamps,
 * rejects expired OTPs even when correct, enforces attempt lockouts, and resets
 * state only upon successful verification.
 */
export async function verifyServerDemoOtp(input: {
  rawPhone: string;
  otp: string;
  nowMs?: number;
}): Promise<VerifyOtpResponsePayload> {
  const phoneKey = normalizeIndianPhoneDigits(input.rawPhone);
  const nowMs = input.nowMs ?? Date.now();
  const nowIso = new Date(nowMs).toISOString();

  if (!phoneKey) {
    return {
      status: 400,
      authenticated: false,
      attemptCount: 0,
      remainingAttemptsBeforeLock: 4,
      locked: false,
      lockedUntil: null,
      lockRemainingSeconds: 0,
      serverTime: nowIso,
      error: "Please enter a valid 10-digit mobile number.",
    };
  }

  const cleanedOtp = input.otp.replace(/\D+/g, "");
  const existing = await getOtpRecord(phoneKey);
  const currentAttempts = existing?.attemptCount ?? 0;
  const lockState = getLockState(existing, nowMs);

  // 1. Reject if locked
  if (lockState.locked) {
    return {
      status: 429,
      authenticated: false,
      attemptCount: currentAttempts,
      remainingAttemptsBeforeLock: 0,
      locked: true,
      lockedUntil: lockState.lockedUntil,
      lockRemainingSeconds: lockState.lockRemainingSeconds,
      serverTime: nowIso,
      error: buildLockErrorMessage(lockState.lockRemainingSeconds),
    };
  }

  if (!/^\d{6}$/.test(cleanedOtp)) {
    return {
      status: 400,
      authenticated: false,
      attemptCount: currentAttempts,
      remainingAttemptsBeforeLock: remainingBeforeShortLock(currentAttempts),
      locked: false,
      lockedUntil: null,
      lockRemainingSeconds: 0,
      serverTime: nowIso,
      error: "Please enter the 6-digit OTP.",
    };
  }

  if (!existing || !existing.otpHash || !existing.otpExpiresAt) {
    return {
      status: 410,
      authenticated: false,
      attemptCount: currentAttempts,
      remainingAttemptsBeforeLock: remainingBeforeShortLock(currentAttempts),
      locked: false,
      lockedUntil: null,
      lockRemainingSeconds: 0,
      expired: true,
      serverTime: nowIso,
      error: "OTP has expired. Please resend OTP.",
    };
  }

  // 2. Enforce 2-minute server expiry strictly BEFORE validating OTP hash
  const expMs = Date.parse(existing.otpExpiresAt);
  if (!Number.isFinite(expMs) || expMs <= nowMs) {
    return {
      status: 410,
      authenticated: false,
      attemptCount: currentAttempts,
      remainingAttemptsBeforeLock: remainingBeforeShortLock(currentAttempts),
      locked: false,
      lockedUntil: null,
      lockRemainingSeconds: 0,
      expired: true,
      serverTime: nowIso,
      error: "OTP has expired. Please resend OTP.",
    };
  }

  // 3. Compare submitted OTP against salted HMAC hash using timingSafeEqual
  const isValidOtp = verifyStoredOtpHash(existing.otpHash, phoneKey, cleanedOtp);

  if (!isValidOtp) {
    const nextAttempts = currentAttempts + 1;
    let nextLockedUntil: string | null = null;
    let lockDurationMs = 0;

    if (nextAttempts === 4) {
      lockDurationMs = SHORT_LOCK_DURATION_MS;
      nextLockedUntil = new Date(nowMs + lockDurationMs).toISOString();
    } else if (nextAttempts >= 5) {
      lockDurationMs = LONG_LOCK_DURATION_MS;
      nextLockedUntil = new Date(nowMs + lockDurationMs).toISOString();
    }

    const updatedRecord: OtpSecurityRecord = {
      ...existing,
      attemptCount: nextAttempts,
      lockedUntil: nextLockedUntil,
      updatedAt: nowIso,
    };
    await saveOtpRecord(updatedRecord);

    if (nextLockedUntil && lockDurationMs > 0) {
      const lockSeconds = Math.ceil(lockDurationMs / 1000);
      return {
        status: 429,
        authenticated: false,
        attemptCount: nextAttempts,
        remainingAttemptsBeforeLock: 0,
        locked: true,
        lockedUntil: nextLockedUntil,
        lockRemainingSeconds: lockSeconds,
        serverTime: nowIso,
        error: buildLockErrorMessage(lockSeconds),
      };
    }

    return {
      status: 401,
      authenticated: false,
      attemptCount: nextAttempts,
      remainingAttemptsBeforeLock: remainingBeforeShortLock(nextAttempts),
      locked: false,
      lockedUntil: null,
      lockRemainingSeconds: 0,
      serverTime: nowIso,
      error: "Incorrect OTP. Please try again.",
    };
  }

  // 4. Authenticate / register user in PostgreSQL
  const customerAuth = await authenticateOrCreateCustomerByPhone(phoneKey);
  if (!customerAuth.customer) {
    return {
      status: customerAuth.status ?? 403,
      authenticated: false,
      attemptCount: currentAttempts,
      remainingAttemptsBeforeLock: remainingBeforeShortLock(currentAttempts),
      locked: false,
      lockedUntil: null,
      lockRemainingSeconds: 0,
      serverTime: nowIso,
      error: customerAuth.error ?? "Unable to authenticate user.",
    };
  }

  // 5. Invalidate used OTP and reset attempt counters
  demoPlainOtpCache.delete(phoneKey);
  const resetRecord: OtpSecurityRecord = {
    ...existing,
    otpHash: "",
    otpCreatedAt: null,
    otpExpiresAt: null,
    attemptCount: 0,
    lockedUntil: null,
    updatedAt: nowIso,
  };
  await saveOtpRecord(resetRecord);

  return {
    status: 200,
    authenticated: true,
    isNewUser: Boolean(customerAuth.isNewUser),
    user: customerAuth.customer,
    attemptCount: 0,
    remainingAttemptsBeforeLock: 4,
    locked: false,
    lockedUntil: null,
    lockRemainingSeconds: 0,
    serverTime: nowIso,
    message: customerAuth.isNewUser
      ? "Account created and logged in successfully."
      : "Logged in successfully.",
  };
}
