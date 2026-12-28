import { NextResponse } from "next/server";
import { z } from "zod";

const trimmedString = z.string().trim();
const optionalTrimmedString = z.string().trim().optional();

const optionalNullableTrimmedString = z
  .union([z.string(), z.null()])
  .optional()
  .transform((value) => (typeof value === "string" ? value.trim() : undefined));

/**
 * Helper to extract a clean error message and structured issue list from a ZodError.
 */
export function formatZodError(error: z.ZodError): {
  error: string;
  issues: Array<{ path: string; message: string }>;
} {
  const issues = error.issues.map((issue) => ({
    path: issue.path.join("."),
    message: issue.message,
  }));
  const firstMessage =
    issues[0]?.message && issues[0].message.trim().length > 0
      ? issues[0].message
      : "Invalid request payload.";
  return { error: firstMessage, issues };
}

/**
 * Reads the JSON body from a Request and validates it against a Zod schema.
 */
export async function parseRequestBody<T>(
  request: Request,
  schema: z.ZodType<T>,
  options?: {
    invalidJsonError?: string;
    extraErrorFields?: Record<string, unknown>;
  },
): Promise<{ ok: true; data: T } | { ok: false; response: NextResponse }> {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return {
      ok: false,
      response: NextResponse.json(
        {
          ...(options?.extraErrorFields ?? {}),
          error: options?.invalidJsonError ?? "Invalid JSON request payload.",
        },
        { status: 400 },
      ),
    };
  }

  return validateData(schema, rawBody, options?.extraErrorFields);
}

/**
 * Validates an already-parsed object against a Zod schema.
 */
export function validateData<T>(
  schema: z.ZodType<T>,
  rawBody: unknown,
  extraErrorFields?: Record<string, unknown>,
): { ok: true; data: T } | { ok: false; response: NextResponse } {
  const result = schema.safeParse(rawBody);
  if (!result.success) {
    const formatted = formatZodError(result.error);
    return {
      ok: false,
      response: NextResponse.json(
        {
          ...(extraErrorFields ?? {}),
          error: formatted.error,
          issues: formatted.issues,
        },
        { status: 400 },
      ),
    };
  }

  return { ok: true, data: result.data };
}

// ---------------------------------------------------------------------------
// Auth & OTP Schemas
// ---------------------------------------------------------------------------

export const adminLoginSchema = z.object({
  email: trimmedString.min(1, "Email and password are required."),
  password: z.string().min(1, "Email and password are required."),
});

export const completeInviteSchema = z.object({
  accessToken: optionalTrimmedString,
  tokenHash: optionalTrimmedString,
  type: trimmedString.default("invite"),
  password: z.string().default(""),
});

export const phoneRequestSchema = z
  .object({
    phone: optionalTrimmedString,
    mobile: optionalTrimmedString,
    mobileNumber: optionalTrimmedString,
    resend: z.boolean().optional().default(false),
  })
  .transform((data) => ({
    rawPhone: data.phone ?? data.mobile ?? data.mobileNumber ?? "",
    resend: Boolean(data.resend),
  }));

export const verifyOtpSchema = z
  .object({
    phone: optionalTrimmedString,
    mobile: optionalTrimmedString,
    mobileNumber: optionalTrimmedString,
    otp: optionalTrimmedString,
    code: optionalTrimmedString,
  })
  .transform((data) => ({
    rawPhone: data.phone ?? data.mobile ?? data.mobileNumber ?? "",
    otp: data.otp ?? data.code ?? "",
  }));

// ---------------------------------------------------------------------------
// Customer Profile & Admin Customer Management Schemas
// ---------------------------------------------------------------------------

export const customerProfileUpdateSchema = z
  .object({
    phone: trimmedString.min(1, "A valid 10-digit mobile number is required."),
    name: optionalTrimmedString,
    addresses: z.array(z.string().trim()).optional(),
  })
  .refine((data) => data.phone.replace(/\D/g, "").length >= 10, {
    message: "A valid 10-digit mobile number is required.",
    path: ["phone"],
  });

const rawCustomersPatchSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("update_rules"),
    regularMinOrders: z.coerce
      .number()
      .finite("Please provide valid positive rule thresholds.")
      .min(1, "Please provide valid positive rule thresholds."),
    vipMinOrders: z.coerce
      .number()
      .finite("Please provide valid positive rule thresholds.")
      .min(1, "Please provide valid positive rule thresholds."),
    vipMinSpent: z.coerce
      .number()
      .finite("Please provide valid positive rule thresholds.")
      .min(0, "Please provide valid positive rule thresholds."),
    inactiveDays: z.coerce
      .number()
      .finite("Please provide valid positive rule thresholds.")
      .min(1, "Please provide valid positive rule thresholds."),
  }),
  z.object({
    action: z.literal("toggle_block"),
    id: trimmedString.min(1, "Customer id is required."),
    accountStatus: z.enum(["active", "blocked"]).default("active"),
  }),
  z.object({
    action: z.literal("update_customer"),
    id: trimmedString.min(1, "Customer id is required."),
    name: optionalTrimmedString,
    phone: optionalTrimmedString,
    email: optionalTrimmedString,
    addresses: z.array(z.string()).optional(),
    accountStatus: z.enum(["active", "blocked"]).optional(),
  }),
]);

export const adminCustomersPatchSchema = z.preprocess((val) => {
  if (val && typeof val === "object" && !Array.isArray(val) && !("action" in val)) {
    return { ...(val as Record<string, unknown>), action: "update_customer" };
  }
  return val;
}, rawCustomersPatchSchema);

// ---------------------------------------------------------------------------
// Categories & Products Schemas
// ---------------------------------------------------------------------------

export const createCategorySchema = z.object({
  name: trimmedString.min(1, "Category name is required."),
  categoryNumber: z.coerce
    .number()
    .int("Category number must be a whole positive number.")
    .positive("Category number must be a positive number.")
    .max(999999, "Category number is too large.")
    .optional(),
  subtitle: optionalTrimmedString,
  imageUrl: optionalTrimmedString,
  isActive: z.boolean().optional().default(true),
  mealTimeIds: z.array(z.string()).optional(),
  meal_time_ids: z.array(z.string()).optional(),
  mealTimes: z.array(z.string()).optional(),
});

export const updateCategorySchema = z.object({
  id: z.string().min(1, "Category id is required."),
  name: z.string().optional(),
  categoryNumber: z.coerce
    .number()
    .int("Category number must be a whole positive number.")
    .positive("Category number must be a positive number.")
    .max(999999, "Category number is too large.")
    .optional(),
  subtitle: z.string().optional(),
  imageUrl: z.string().optional(),
  isActive: z.boolean().optional(),
  mealTimeIds: z.array(z.string()).optional(),
  meal_time_ids: z.array(z.string()).optional(),
  mealTimes: z.array(z.string()).optional(),
});

const rawFoodTypeSchema = z.unknown().optional();

export const createFoodSchema = z.object({
  name: trimmedString.min(1, "Product name and a valid selling price are required."),
  description: optionalTrimmedString.default(""),
  category_id: optionalTrimmedString,
  categoryId: optionalTrimmedString,
  category: optionalTrimmedString,
  price: z.coerce
    .number()
    .finite("Product name and a valid selling price are required.")
    .positive("Product name and a valid selling price are required."),
  originalPrice: z.union([z.number(), z.string(), z.null()]).optional(),
  food_type: rawFoodTypeSchema,
  foodType: rawFoodTypeSchema,
  mealTimeIds: z.array(z.string()).optional(),
  meal_time_ids: z.array(z.string()).optional(),
  mealTimes: z.array(z.string()).optional(),
  imageUrl: optionalNullableTrimmedString,
  prepTime: optionalTrimmedString,
  badge: z.union([z.string(), z.null()]).optional(),
  isAvailable: z.boolean().optional(),
  isActive: z.boolean().optional(),
  isPopular: z.boolean().optional(),
  isBestSeller: z.boolean().optional(),
  isRecommended: z.boolean().optional(),
});

export const updateFoodSchema = z.object({
  id: trimmedString.min(1, "Food id is required."),
  name: trimmedString.min(1, "Product name cannot be empty.").optional(),
  description: optionalTrimmedString,
  price: z.coerce
    .number()
    .finite("Price must be greater than zero.")
    .positive("Price must be greater than zero.")
    .optional(),
  originalPrice: z.union([z.number(), z.string(), z.null()]).optional(),
  food_type: rawFoodTypeSchema,
  foodType: rawFoodTypeSchema,
  category_id: optionalTrimmedString,
  categoryId: optionalTrimmedString,
  category: optionalTrimmedString,
  mealTimeIds: z.array(z.string()).optional(),
  meal_time_ids: z.array(z.string()).optional(),
  mealTimes: z.array(z.string()).optional(),
  imageUrl: optionalNullableTrimmedString,
  prepTime: optionalTrimmedString,
  badge: z.union([z.string(), z.null()]).optional(),
  isAvailable: z.boolean().optional(),
  isActive: z.boolean().optional(),
  isPopular: z.boolean().optional(),
  isBestSeller: z.boolean().optional(),
  isRecommended: z.boolean().optional(),
});

// ---------------------------------------------------------------------------
// Orders & Checkout Schemas
// ---------------------------------------------------------------------------

export const orderItemInputSchema = z.object({
  foodId: optionalTrimmedString,
  id: optionalTrimmedString,
  name: optionalTrimmedString,
  quantity: z.coerce
    .number()
    .finite("Each item must have a valid positive integer quantity.")
    .int("Each item must have a valid positive integer quantity.")
    .min(1, "Each item must have a valid positive integer quantity."),
  price: z.union([z.number().finite(), z.string()]).optional(),
  unitPrice: z.union([z.number().finite(), z.string()]).optional(),
  selectedPortion: optionalNullableTrimmedString,
  selectedAddOns: z
    .array(z.string())
    .nullish()
    .transform((v) => v ?? undefined),
});

export const createOrderSchema = z.object({
  id: optionalTrimmedString,
  customerName: trimmedString.min(1, "customerName and customerPhone are required."),
  customerPhone: trimmedString.min(1, "customerName and customerPhone are required."),
  customerEmail: optionalNullableTrimmedString,
  deliveryAddress: optionalNullableTrimmedString,
  itemsSummary: optionalTrimmedString.default(""),
  totalAmount: z
    .union([z.number(), z.string(), z.null()])
    .optional()
    .transform((value, ctx) => {
      if (value === undefined || value === null || value === "") return undefined;
      const numeric = Number(value);
      if (!Number.isFinite(numeric)) {
        ctx.addIssue({
          code: "custom",
          message: "totalAmount must be a valid number.",
        });
        return z.NEVER;
      }
      return numeric;
    }),
  couponCode: optionalNullableTrimmedString,
  paymentMethod: optionalTrimmedString.default("Cash on Delivery"),
  orderDate: optionalTrimmedString,
  items: z.array(orderItemInputSchema).optional(),
});

export const updateAdminOrderStatusSchema = z.object({
  id: trimmedString.min(1, "Valid order id and status are required."),
  status: z.enum(
    ["placed", "confirmed", "preparing", "outForDelivery", "delivered"],
    { error: "Valid order id and status are required." },
  ),
});

// ---------------------------------------------------------------------------
// Meal Time & Settings Schemas
// ---------------------------------------------------------------------------

export const updateMealScheduleSchema = z
  .object({
    startTime: optionalTrimmedString,
    start_time: optionalTrimmedString,
    endTime: optionalTrimmedString,
    end_time: optionalTrimmedString,
    name: optionalTrimmedString,
    meal_name: optionalTrimmedString,
  })
  .transform((data) => ({
    startTime: data.startTime ?? data.start_time,
    endTime: data.endTime ?? data.end_time,
    name: data.name ?? data.meal_name,
  }))
  .refine((data) => Boolean(data.startTime && data.endTime), {
    message: "start_time and end_time (HH:MM) are required.",
  });

export const updateMealStatusSchema = z
  .object({
    manualOverride: z.unknown().optional(),
    manual_override: z.unknown().optional(),
    isActive: z.boolean().optional(),
    is_enabled: z.boolean().optional(),
  })
  .refine(
    (data) =>
      data.manualOverride !== undefined ||
      data.manual_override !== undefined ||
      typeof data.isActive === "boolean" ||
      typeof data.is_enabled === "boolean",
    {
      message:
        "Provide manual_override ('auto' | 'enabled' | 'disabled') or is_enabled (boolean).",
    },
  );

export const createMealTimeSchema = z.object({
  name: trimmedString.default(""),
  startTime: optionalTrimmedString,
  start_time: optionalTrimmedString,
  endTime: optionalTrimmedString,
  end_time: optionalTrimmedString,
  isActive: z.boolean().optional().default(true),
  manualOverride: z.unknown().optional(),
  manual_override: z.unknown().optional(),
});

export const updateMealTimeSchema = z.object({
  id: trimmedString.min(1, "Meal time id is required."),
  name: optionalTrimmedString,
  startTime: optionalTrimmedString,
  start_time: optionalTrimmedString,
  endTime: optionalTrimmedString,
  end_time: optionalTrimmedString,
  isActive: z.boolean().optional(),
  manualOverride: z.unknown().optional(),
  manual_override: z.unknown().optional(),
});

export const restaurantSettingsUpdateSchema = z.object({
  restaurantName: optionalTrimmedString,
  tagline: optionalTrimmedString,
  supportPhone: optionalTrimmedString,
  supportEmail: optionalTrimmedString,
  about: optionalTrimmedString,
  deliveryTime: optionalTrimmedString,
  freeDeliveryMinOrder: z.number().finite().nonnegative().optional(),
  deliveryFee: z.number().finite().nonnegative().optional(),
  taxPercent: z.number().finite().min(0).max(100).optional(),
  acceptingOrders: z.boolean().optional(),
  autoConfirmOrders: z.boolean().optional(),
  showUnavailableItems: z.boolean().optional(),
});

export const createCouponSchema = z.object({
  code: trimmedString
    .min(3, "Coupon code must be at least 3 characters.")
    .max(24, "Coupon code cannot exceed 24 characters."),
  title: optionalTrimmedString.default(""),
  description: optionalTrimmedString.default(""),
  discountType: z.enum(["percentage", "flat"]).default("percentage"),
  discountPercent: z.coerce
    .number()
    .finite()
    .positive("Discount percent must be greater than 0.")
    .max(100, "Discount percent cannot exceed 100.")
    .optional(),
  maxDiscount: z.coerce
    .number()
    .finite()
    .positive("Discount amount must be greater than 0."),
  minOrder: z.coerce
    .number()
    .finite()
    .min(0, "Minimum spend cannot be negative.")
    .default(200),
  badgeText: optionalTrimmedString.default("OFFER"),
  isActive: z.boolean().optional().default(true),
});

export const updateCouponSchema = z.object({
  id: trimmedString.min(1, "Coupon id is required."),
  code: trimmedString.min(3).max(24).optional(),
  title: optionalTrimmedString,
  description: optionalTrimmedString,
  discountType: z.enum(["percentage", "flat"]).optional(),
  discountPercent: z.coerce.number().finite().positive().max(100).optional(),
  maxDiscount: z.coerce.number().finite().positive().optional(),
  minOrder: z.coerce.number().finite().min(0).optional(),
  badgeText: optionalTrimmedString,
  isActive: z.boolean().optional(),
});
