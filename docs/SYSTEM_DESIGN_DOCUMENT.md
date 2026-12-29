# System Design Document (SDD)

## SpiceCraft Kitchen — Food Delivery Admin Website & Backend API

| Document Control | Value |
| :--- | :--- |
| **System Name** | SpiceCraft Kitchen (`food-delivery-backend`) |
| **Project Status** | Development in Progress (Production Preview / Pre-Release) |
| **Primary Stack** | React 19.3.1, Next.js 16.5.1 (App Router & API Routes), TypeScript 5, PostgreSQL (Supabase), Zod 4.6.7 |
| **Verification & Tooling** | Vitest 5.1.2 (49 unit tests across 11 suites), Playwright 1.66.1 (E2E), Postman (API Testing) |
| **Target Client Ecosystem** | React.js Admin & Super Admin Web Portal (`backend/`) + Flutter Customer App (`frontend/`) |
| **Author Role** | Senior Software Architect |

---

## 1. Project Overview

**SpiceCraft Kitchen** is a full-stack food delivery management platform built around a unified **Next.js App Router** application (`backend/`) that serves both the **React.js Admin / Super Admin Web Portal** and the **REST + SSE Backend API**, backed by **PostgreSQL (Supabase)** and **Supabase Storage**. A separate **Flutter** client (`frontend/`) consumes the public and customer-facing endpoints.

> [!NOTE]
> **Architectural Reality Note:** In this repository, the React.js Admin Website (`src/app/**`, `src/components/**`) and the Next.js API (`src/app/api/**`) run inside a single Next.js 16 deployment unit (`backend/`), while the end-user mobile/web storefront runs in Flutter (`frontend/`). Throughout this document, all existing features are mapped directly to observed files, and missing or planned enterprise capabilities (such as online payment gateway integration and distributed Redis caching) are explicitly labeled as **Assumptions** or **Recommendations**.

### 1.1 Business Objectives
- Centralize menu catalog management with deterministic numeric category IDs (`10`, `20`, `30`...) and category-prefixed sequential product IDs (`101..109`, `110`, `111`).
- Enforce time-of-day meal availability (`Asia/Kolkata` IST) with manual kitchen overrides (`auto`, `enabled`, `disabled`).
- Automate server-side order pricing, delivery threshold calculation, 5% GST, and promotional coupon validation so client price tampering returns HTTP `409 Conflict`.
- Stream real-time new order alerts to active Admin and Super Admin browser sessions via Server-Sent Events (SSE).
- Enforce strict Role-Based Access Control (RBAC) separating **Super Admin** (business configuration, pricing edits, sales analytics, customer blocking) from **Kitchen Admin** (catalog browsing, availability toggles, live order fulfillment).

---

## 2. Functional Requirements

### 2.1 Admin & Super Admin Portal Functions
| ID | Requirement | Role Access | Implementation Reference |
| :--- | :--- | :--- | :--- |
| **FR-01** | Authenticate panel users with email/password into an `HttpOnly` signed session cookie (`sc_panel_session`). | Super Admin, Admin | `src/app/api/auth/login/route.ts`, `src/lib/admin-auth.ts` |
| **FR-02** | Support invite/password-recovery token completion (`accessToken` or `tokenHash`) via Supabase Auth. | Super Admin, Admin | `src/app/api/auth/complete-invite/route.ts`, `src/lib/admin-users-store.ts` |
| **FR-03** | Create, view, edit, toggle active state, and delete food categories with unique `categoryNumber` (`10`, `20`, `30`...). | Super Admin (full CRUD), Admin (read & toggle `isActive`) | `src/app/api/admin/categories/route.ts`, `src/lib/category-numbering.ts` |
| **FR-04** | Create, view, edit, toggle availability, and delete menu items with auto-generated `productNumber` (`101`, `102`, ..., `110`). | Super Admin (full CRUD), Admin (read & toggle `isAvailable`) | `src/app/api/admin/foods/route.ts`, `src/lib/admin-store.ts` |
| **FR-05** | Upload, client-compress, store (Supabase Storage / local fallback), and clean up replaced product/category images (max 1 MB, no Base64 DB storage). | Super Admin, Admin | `src/app/api/admin/upload/route.ts`, `src/lib/image-storage.ts`, `src/lib/image-compression.ts` |
| **FR-06** | Configure meal windows (Breakfast, Lunch, Dinner, etc.) with `HH:MM` IST schedules and `auto`/`enabled`/`disabled` overrides. | Super Admin (full CRUD/schedule), Admin (read & status override) | `src/app/api/admin/meal-times/route.ts`, `src/app/api/meals/[id]/schedule/route.ts`, `src/app/api/meals/[id]/status/route.ts` |
| **FR-07** | Monitor incoming orders in real time (SSE + notification center) and transition statuses (`placed` -> `confirmed` -> `preparing` -> `outForDelivery` -> `delivered`). | Super Admin, Admin | `src/app/api/admin/orders/route.ts`, `src/app/api/admin/notifications/stream/route.ts` |
| **FR-08** | View segmented customer CRM (`VIP`, `Regular`, `New`, `Inactive`), configure segmentation thresholds, and block/unblock accounts. | Super Admin only | `src/app/api/admin/customers/route.ts`, `src/lib/customer-store.ts` |
| **FR-09** | Analyze revenue KPIs, top items, and inspect individual order breakdown (`items`, `paymentMethod`, `totalAmount`) via the `/sales` Detail modal. | Super Admin only | `src/app/api/admin/sales-report/route.ts`, `src/app/sales/page.tsx` |
| **FR-10** | Manage restaurant branding, tax %, delivery fee, free delivery threshold, order acceptance flags, and promotional discount coupons (`minOrderAmount` eligibility). | Super Admin only | `src/app/api/admin/settings/route.ts`, `src/app/api/admin/coupons/route.ts` |

### 2.2 Public / Customer API Functions
| ID | Requirement | Implementation Reference |
| :--- | :--- | :--- |
| **FR-11** | Issue, rate-limit, verify, and lock out 6-digit phone OTPs stored solely as salted HMAC-SHA256 hashes. | `src/app/api/auth/send-otp/route.ts`, `src/app/api/auth/verify-otp/route.ts`, `src/lib/otp-store.ts` |
| **FR-12** | List active menu catalog filtered by category, meal time (`Breakfast`/`Lunch`/`Dinner`), dietary type, search query, or `include_out_of_time`. | `src/app/api/products/route.ts`, `src/app/api/meals/availability/route.ts` |
| **FR-13** | List active promotional coupons for customer checkout discovery. | `src/app/api/coupons/route.ts` |
| **FR-14** | Submit customer orders with server-side price recalculation, GST/delivery fee computation, coupon verification, meal-window gating, and customer profile sync. | `src/app/api/orders/route.ts`, `src/lib/order-pricing.ts` |
| **FR-15** | Retrieve and update customer profile (name, email, saved delivery addresses) by phone. | `src/app/api/customers/profile/route.ts` |

---

## 3. Non-Functional Requirements

| Category | Target / Current Design Behavior |
| :--- | :--- |
| **Security & Confidentiality** | Production fails closed when `ADMIN_AUTH_SECRET` is missing or matches known placeholders. Cookies are signed with HMAC-SHA256 (`timingSafeEqual`), `HttpOnly`, `SameSite=Lax`, and `Secure` in production. OTPs are hashed with salted HMAC-SHA256 (`otp-store.ts`). |
| **Integrity & Anti-Tampering** | Order item prices, portion/add-on upcharges, coupon discounts, 5% GST, and total order amounts are recomputed server-side from database records; tampered totals return HTTP `409 Conflict` (`priceMismatch: true`). |
| **Availability & Resilience** | Non-production builds automatically fall back to local JSON/file storage (`.data/*.json`) or `os.tmpdir()` on serverless platforms if Supabase env vars are unset. Production deployments verify DB readiness via `/api/health`. |
| **Performance** | `next.config.ts` enables `cacheComponents: true` and `partialPrefetching: true`. Images are compressed client-side before upload and capped at `1 MB` (`MAX_PRODUCT_IMAGE_BYTES = 1048576`). Category and product sorting are numeric and deterministic (`compareProductsByNumber`). |
| **Timezone Determinism** | All meal availability calculations normalize timestamps to `Asia/Kolkata` (`Intl.DateTimeFormat`) regardless of Vercel serverless UTC host timezone. |
| **Maintainability & Testability** | Pure business logic modules (`order-pricing.ts`, `category-numbering.ts`, `meal-service.ts`, `otp-store.ts`, `admin-auth.ts`) are decoupled from Next.js route handlers and covered by 49 automated Vitest unit tests plus Playwright E2E tests. |

---

## 4. High-Level Design (HLD)

The platform follows a **Modular Monolith (Next.js App Router) backed by BaaS (Supabase PostgreSQL + Auth + Storage)**.

```mermaid
flowchart LR
    SA["Super Admin Browser (React 19 UI)"] -->|"HTTPS + Cookie (sc_panel_session)"| EDGE["Next.js Proxy Guard (src/proxy.ts)"]
    KA["Kitchen Admin Browser (React 19 UI)"] -->|"HTTPS + Cookie (sc_panel_session)"| EDGE
    FC["Flutter Customer App (Web / Android APK)"] -->|"HTTPS REST + CORS"| API["Next.js Route Handlers (src/app/api/*)"]
    PM["Postman Test Runner"] -->|"HTTPS / Localhost REST"| API

    EDGE -->|"SSR + Client Views"| UI["React Views & Components"]
    UI -->|"fetch + EventSource (SSE)"| API

    API -->|"Auth / Validation / Business Logic"| SVC["Domain Services (src/lib/*)"]
    SVC -->|"Primary Persistence"| PG[("Supabase PostgreSQL")]
    SVC -->|"Admin Auth"| SUPAAUTH["Supabase Auth (GoTrue)"]
    SVC -->|"Images <= 1MB"| BUCKET[("Supabase Storage (product-images)")]
    SVC -->|"Dev / Demo Fallback"| LOCAL[(".data/*.json & tmpdir")]
```

### Key HLD Decisions
1. **Single Origin for Admin Web + API:** Eliminates cross-domain cookie headaches for `HttpOnly` `sc_panel_session` admin authentication while keeping `/api/*` open via configurable `CORS_ORIGIN` for the separate Flutter storefront.
2. **Database-First with Graceful Dev Fallback:** Every store (`admin-store.ts`, `coupon-store.ts`, `customer-store.ts`, `otp-store.ts`, `image-storage.ts`) attempts Supabase PostgreSQL/Storage first when `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are configured, falling back to `.data/` JSON files only in non-production environments (never silently hiding DB failures in production where configured).
3. **Server-Authoritative Pricing & Meal Windows:** The client UI never dictates authoritative prices, tax, discounts, or meal open/close status; Next.js API routes enforce them before persisting to PostgreSQL.

---

## 5. Low-Level Design (LLD)

### 5.1 Backend Module Inventory (`backend/src/lib/`)
| Module | Responsibility |
| :--- | :--- |
| `admin-auth.ts` | HMAC-SHA256 token creation/verification, `PANEL_SESSION_COOKIE` management, production secret enforcement, `requirePanelSession()` RBAC helper. |
| `admin-users-store.ts` | Authenticates panel users via Supabase `signInWithPassword` in production or PBKDF2-HMAC-SHA256 (`100000` iterations) `admin_users` lookup in non-prod; resolves `super-admin` / `admin` role. |
| `admin-store.ts` | Primary repository & orchestration layer for `categories`, `foods`, `orders`, `meal_times`, `restaurant_settings`, dashboard overview aggregations, and sales reports. |
| `category-numbering.ts` | Assigns and validates unique `categoryNumber` (`10, 20, 30...`), computes sequential `productNumber` (`categoryNumber * 10 + seq` -> `101..109, 110, 111`), and sorts numerically. |
| `meal-service.ts` & `meal-controller.ts` | Parses IST clock (`Asia/Kolkata`), handles midnight-wrapping meal windows, evaluates `manualOverride` (`auto`/`enabled`/`disabled`), and rejects out-of-window orders. |
| `order-pricing.ts` | Computes server subtotal, portion/add-on upcharges (`Half`/`Full`, `Extra Cheese` ₹40, etc.), `SAVE20`/`FIRST20`/custom DB coupon discounts, 5% GST, ₹30 delivery fee (free >= ₹299), and detects `priceMismatch`. |
| `coupon-store.ts` | Manages `coupons` table + `.data/coupons-store.json` with default coupons (`SAVE20`, `FIRST20`, `FEAST150`, `SWEET15`) and dynamic CRUD. |
| `customer-store.ts` | Normalizes phone keys (`+91` handling), derives `VIP` / `Regular` / `New` / `Inactive` tiers from order aggregates and `customer_category_rules`, syncs profiles on order/login. |
| `otp-store.ts` | Generates 6-digit OTPs (`OTP_EXPIRY_MS = 2m`), hashes with salted HMAC-SHA256, enforces cooldown (`30s`), resend rate window (`5 / 10m`), and progressive lockouts (`5m` after 3 fails, `1h` after 6 fails). |
| `image-storage.ts` & `image-compression.ts` | Validates MIME/bytes (`<= 1 MB`), uploads to Supabase Storage bucket `product-images` (`public`), falls back to `/api/uploads/products/[filename]` locally, deletes orphaned images on update/delete. |
| `order-notifications.ts` | In-memory subscriber pub/sub emitter feeding `/api/admin/notifications/stream` SSE when `createOrder` inserts a new order. |
| `validation.ts` | Centralized Zod schemas (`createOrderSchema`, `createCategorySchema`, `createCouponSchema`, etc.) and `parseRequestBody()` uniform 400 error responder. |
| `supabase.ts` | Singleton Supabase Admin client (`service_role`, `persistSession: false`) and public client initializer. |

### 5.2 Category & Sequential Product Numbering Algorithm (`category-numbering.ts`)
To fulfill deterministic IDs (`Rice = 10` -> `101, 102, ..., 109, 110, 111`, `Biryani = 20` -> `201, 202...`):
1. `suggestNextCategoryNumber(categories)` starts at `10`, increments by `10` (`nextMultiple = ceil(max/10) * 10 + 10`), and skips any occupied number.
2. `generateNextProductId(categoryNumber, existingProductIds)` starts `nextId = categoryNumber * 10 + 1` (e.g., `10 * 10 + 1 = 101`) and computes `max(existing, start - 1) + 1`, naturally advancing `109 -> 110 -> 111` (avoiding lexicographical `1010` pitfalls).
3. `compareProductsByNumber(a, b)` sorts numerically (`a.productNumber - b.productNumber`) rather than alphabetically.

---

## 6. System Architecture Diagram

```mermaid
flowchart TB
    subgraph Clients["Client Layer"]
        WebUI["React 19 Admin / Super Admin SPA (Next.js App Router)"]
        MobileApp["Flutter Storefront App (Android APK / Flutter Web)"]
        PostmanClient["Postman API Test Suite"]
    end

    subgraph EdgeSecurity["Edge & Routing Layer (Vercel / Next.js)"]
        Proxy["src/proxy.ts (Session Guard + Role Routing + Security Headers)"]
        CORS["next.config.ts (CORS Headers for /api/*)"]
    end

    subgraph ApiLayer["Next.js App Router API Layer (src/app/api/*)"]
        AuthAPI["Auth Routes (/auth/login, logout, send-otp, verify-otp, customer-login, complete-invite)"]
        AdminAPI["Protected Admin Routes (/admin/categories, foods, orders, customers, coupons, sales-report, settings, upload, notifications)"]
        PublicAPI["Storefront Routes (/products, meals, coupons, orders, customers/profile, health)"]
    end

    subgraph DomainLayer["Business Logic & Stores (src/lib/*)"]
        AuthSvc["admin-auth.ts & admin-users-store.ts"]
        CatalogSvc["admin-store.ts & category-numbering.ts"]
        MealSvc["meal-service.ts & meal-controller.ts"]
        PricingSvc["order-pricing.ts & coupon-store.ts"]
        OtpSvc["otp-store.ts & customer-store.ts"]
        MediaSvc["image-storage.ts & order-notifications.ts"]
    end

    subgraph DataLayer["Data & External Services"]
        PG[("PostgreSQL (Supabase)")]
        SupaAuth["Supabase Auth"]
        SupaBucket[("Supabase Storage: product-images")]
        LocalFS[("Local /tmp JSON & File Fallback")]
    end

    WebUI --> Proxy
    Proxy --> AdminAPI
    MobileApp --> CORS --> PublicAPI
    PostmanClient --> PublicAPI
    PostmanClient --> AuthAPI
    PostmanClient --> AdminAPI

    AuthAPI --> AuthSvc
    AuthAPI --> OtpSvc
    AdminAPI --> AuthSvc
    AdminAPI --> CatalogSvc
    AdminAPI --> MealSvc
    AdminAPI --> PricingSvc
    AdminAPI --> MediaSvc
    PublicAPI --> CatalogSvc
    PublicAPI --> MealSvc
    PublicAPI --> PricingSvc
    PublicAPI --> OtpSvc

    AuthSvc --> SupaAuth
    AuthSvc --> PG
    CatalogSvc --> PG
    MealSvc --> PG
    PricingSvc --> PG
    OtpSvc --> PG
    MediaSvc --> SupaBucket
    CatalogSvc -.->|"Non-prod fallback"| LocalFS
    MediaSvc -.->|"Non-prod fallback"| LocalFS
```

---

## 7. Frontend Architecture (React.js Admin Website)

Although the customer mobile/web frontend lives in `frontend/` (Flutter), the **Food Delivery Admin Website** is built with **React 19.3.1**, **Next.js 16.5.1 App Router**, **TypeScript**, and custom modular CSS (`src/app/globals.css`).

### 7.1 Page & Dual-Portal Route Structure (`src/app/`)
The application serves two role-isolated UI experiences from shared React View components (`basePath` prop `"/"` vs `"/admin"`):

| Route | Portal | View Component | Core Functionality |
| :--- | :--- | :--- | :--- |
| `/login` | Shared | `LoginPage` | Email/password sign-in + invite recovery completion |
| `/` & `/admin` | Super Admin / Admin | `DashboardView` | Live KPIs, recent active orders, revenue metrics (Super Admin only) |
| `/categories` & `/admin/categories` | Both | `CategoriesView` | Category table with `categoryNumber`, meal assignments, active switch |
| `/categories/[id]` & `/admin/categories/[id]` | Both | `CategoryProductsView` | Filtered category items ordered by numeric `productNumber` |
| `/products` (`/foods`) & `/admin/products` | Both | `ProductsView` | Full catalog CRUD, compressed image upload, veg/non-veg & badges |
| `/meal-management` & `/admin/meal-management` | Both | `MealManagementView` | Meal time windows (IST), `auto` / `enabled` / `disabled` quick overrides |
| `/meal-management/dishes` (`/meal-times`) | Both | `MealTimeDishesView` | Assign/inspect dishes linked to each meal period |
| `/orders` & `/admin/orders` | Both | `OrdersView` | Order queue, status filter tabs, one-click progression buttons |
| `/customers` | Super Admin | `CustomersView` | Customer CRM table, tier segmentation rules, block/unblock toggle |
| `/sales` (`/sales-report`) | Super Admin | `SalesPage` | Compact order table (`Order ID`, `Date`, `Customer`, `Status`, `Detail` modal) |
| `/report` | Super Admin | `ReportPage` | Category/meal revenue analytics & top-selling dish summaries |
| `/settings` | Super Admin | `SettingsPage` | Restaurant details, delivery fee, tax %, coupon code management |

### 7.2 Component Architecture & State Management
```mermaid
flowchart TD
    RootLayout["RootLayout (src/app/layout.tsx)"] --> LoginPage["/login"]
    RootLayout --> Shell["AdminShell.tsx (Sidebar + Header + Toast)"]
    Shell --> Notif["OrderNotificationCenter.tsx (EventSource SSE + Fallback Polling)"]
    Shell --> Views["Feature Views (src/components/views/*)"]
    Views --> ModalUpload["ProductImageUpload.tsx (image-compression.ts)"]
    Views --> Switch["AvailabilitySwitch.tsx (Optimistic PATCH)"]
    Views --> Pager["PaginationBar.tsx"]
    Views --> Thumb["ProductThumb.tsx"]
```
- **State Strategy:** Local React `useState` / `useEffect` / `useCallback` hooks paired with direct `fetch("/api/...")` calls and `cache: "no-store"` on operational dashboards. No heavy external state library (Redux/Zustand) is required because Server Components + lightweight client views fetch normalized domain DTOs directly.
- **Real-Time UX:** `OrderNotificationCenter.tsx` opens an `EventSource` stream to `/api/admin/notifications/stream` to trigger instant new-order alerts in the admin navbar.

---

## 8. Backend Architecture (Next.js API)

The backend uses Next.js Route Handlers (`src/app/api/**/route.ts`) running on Node.js serverless functions (Vercel) with dynamic rendering enforced (`await connection()`) on live database queries.

### Request Processing Pipeline
1. **CORS & Transport Headers (`next.config.ts`):** Injects `Access-Control-Allow-Origin` (`CORS_ORIGIN` or `*`), `Access-Control-Allow-Methods`, and `Access-Control-Allow-Headers` on `/api/:path*`.
2. **Authentication & RBAC Guard (`requirePanelSession`):** Reads `sc_panel_session` cookie, verifies HMAC-SHA256 signature and expiration, and asserts allowed roles (`["super-admin"]` or `["super-admin", "admin"]`).
3. **Payload Parsing & Validation (`parseRequestBody` + Zod):** Validates JSON shapes, trims strings, bounds numbers, and rejects `data:image/...` Base64 payloads before any DB write.
4. **Domain Service Execution (`src/lib/*`):** Executes business rules (e.g., `calculateAndValidateOrderPricing`, `validateOrderMealAvailability`, `generateNextProductId`).
5. **Dual-Backend Persistence:** Routes DB calls through `supabaseAdmin` when configured, with automatic schema/column resilience and development JSON fallback.
6. **Side-Effects:** Fires `emitNewOrderNotification(order)` for SSE subscribers and `syncCustomerFromOrder(...)` for customer CRM aggregation.

---

## 9. API Architecture (`GET`, `POST`, `PUT`, `PATCH`, `DELETE`)

The backend exposes **28 Route Handler files** partitioned into **Auth API**, **Public Storefront API**, and **Protected Admin API**.

### 9.1 Endpoint Catalog Summary
| Group | Route | Methods | Auth |
| :--- | :--- | :--- | :--- |
| **System** | `/api`, `/api/health` | `GET`, `OPTIONS` | Public |
| **Auth** | `/api/auth/login`, `/api/auth/logout`, `/api/auth/complete-invite` | `POST` | Public (issues/clears cookie) |
| **Customer Auth** | `/api/auth/send-otp`, `/api/auth/verify-otp`, `/api/auth/customer-login` | `GET`, `POST`, `OPTIONS` | Public / Rate-limited |
| **Catalog (Public)** | `/api/products`, `/api/meals`, `/api/meals/availability`, `/api/coupons` | `GET` | Public |
| **Customer Orders/Profile** | `/api/orders`, `/api/customers/profile` | `GET`, `POST`, `PUT`, `OPTIONS` | Public / Phone-scoped |
| **Meal Controls** | `/api/meals/[id]/schedule`, `/api/meals/[id]/status` | `PUT`, `PATCH` | Super Admin / Admin |
| **Admin CRUD** | `/api/admin/categories`, `/api/admin/foods`, `/api/admin/meal-times` | `GET`, `POST`, `PUT`/`PATCH`, `DELETE` | Super Admin / Admin (role-split) |
| **Admin Ops** | `/api/admin/orders`, `/api/admin/upload`, `/api/admin/overview` | `GET`, `POST`, `PATCH`, `DELETE` | Super Admin / Admin |
| **Super Admin Only** | `/api/admin/customers`, `/api/admin/coupons`, `/api/admin/sales-report`, `/api/admin/settings` | `GET`, `POST`, `PUT`/`PATCH`, `DELETE` | Super Admin only |
| **Notifications & Media** | `/api/admin/notifications`, `/api/admin/notifications/stream`, `/api/uploads/products/[filename]` | `GET` | Panel Session (SSE) / Public (local media) |

### 9.2 Concrete Method Examples

#### `GET` — Fetch Dinner Products (Public Storefront)
**Request:**
```http
GET /api/products?meal_time=Dinner&include_out_of_time=true
```
**Response (`200 OK`):**
```json
{
  "products": [
    {
      "id": "101",
      "productNumber": 101,
      "name": "Ghee Roast Dosa",
      "price": 120,
      "categoryId": "cat_dosa",
      "categoryNumber": 10,
      "foodType": "veg",
      "mealTimes": ["breakfast", "dinner"],
      "isAvailable": true
    }
  ],
  "totalCount": 13,
  "menuTime": "Dinner"
}
```

#### `POST` — Create Customer Order with Coupon & Server Pricing
**Request:**
```http
POST /api/orders
Content-Type: application/json

{
  "customerName": "Arun",
  "customerPhone": "9876543210",
  "paymentMethod": "Cash on Delivery",
  "couponCode": "SAVE20",
  "items": [
    {
      "foodId": "201",
      "quantity": 2,
      "portion": "Full"
    }
  ]
}
```
**Response (`201 Created`):**
```json
{
  "order": {
    "id": "SC-...",
    "customerName": "Arun",
    "customerPhone": "+91 9876543210",
    "status": "placed",
    "paymentMethod": "Cash on Delivery",
    "totalAmount": 350.70
  },
  "pricing": {
    "subtotal": 320,
    "discount": 20,
    "gst": 15,
    "deliveryFee": 30,
    "totalAmount": 345
  }
}
```
*(Exact fees/GST depend on current product price, coupon percentage/flat rules, `restaurant_settings.tax_percent`, and `FREE_DELIVERY_THRESHOLD = 299`.)*

#### `PUT` — Update Restaurant Settings (Super Admin)
**Request:**
```http
PUT /api/admin/settings
Cookie: sc_panel_session=<signed-token>
Content-Type: application/json

{
  "restaurantName": "SpiceCraft Kitchen",
  "deliveryFee": 30,
  "freeDeliveryMinOrder": 299,
  "taxPercent": 5,
  "acceptingOrders": true,
  "autoConfirmOrders": false
}
```
**Response (`200 OK`):** Returns `{ "settings": { ...updatedSettings } }`.
*(Note: `/api/admin/foods`, `/api/admin/meal-times`, `/api/meals/[id]/schedule`, and `/api/customers/profile` also export `PUT` handlers.)*

#### `PATCH` — Transition Order Status (Admin / Super Admin)
**Request:**
```http
PATCH /api/admin/orders
Cookie: sc_panel_session=<signed-token>
Content-Type: application/json

{
  "id": "SC-1042",
  "status": "preparing"
}
```
**Response (`200 OK`):** `{ "order": { "id": "SC-1042", "status": "preparing", ... } }`.

#### `DELETE` — Delete Product & Cleanup Storage Image (Super Admin)
**Request:**
```http
DELETE /api/admin/foods?id=203
Cookie: sc_panel_session=<signed-token>
```
**Response (`200 OK`):**
```json
{
  "deleted": true
}
```
*(When deleted, `deleteStoredProductImage(existingFood.imageUrl)` removes orphaned files from Supabase Storage `product-images` or local `.data/uploads/products/`.)*

---

## 10. Database Design (PostgreSQL via Supabase)

The PostgreSQL schema is defined in `backend/supabase/schema.sql` and evolved incrementally via migrations `002` through `009`.

### 10.1 Core Tables

#### 1. `meal_times` & `meal_timings` (`schema.sql`, `002_meal_timings.sql`)
*Assumption/Note:* Both `meal_times` (used by existing catalog code) and `meal_timings` (added in Migration `002` with explicit `manual_override`) are maintained in sync for backward compatibility.

| Column (`meal_times`) | Type | Constraints / Default |
| :--- | :--- | :--- |
| `id` | `VARCHAR(120)` | `PRIMARY KEY` |
| `name` | `VARCHAR(120)` | `NOT NULL UNIQUE` |
| `start_time` | `VARCHAR(5)` | `NOT NULL DEFAULT '07:00'` |
| `end_time` | `VARCHAR(5)` | `NOT NULL DEFAULT '11:00'` |
| `is_active` | `BOOLEAN` | `NOT NULL DEFAULT TRUE` |
| `manual_override` | `VARCHAR(20)` | `NOT NULL DEFAULT 'auto'` (`'auto'`, `'enabled'`, `'disabled'`) |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` |

#### 2. `categories` (`schema.sql`, `008_category_numbers.sql`)
| Column | Type | Constraints / Default |
| :--- | :--- | :--- |
| `id` | `VARCHAR(120)` | `PRIMARY KEY` |
| `category_number` | `INTEGER` | `UNIQUE` (`10`, `20`, `30`...) |
| `name` | `VARCHAR(160)` | `NOT NULL UNIQUE` |
| `subtitle` | `TEXT` | `NOT NULL DEFAULT ''` |
| `image_url` | `TEXT` | `NOT NULL DEFAULT ''` |
| `meal_time_ids` | `TEXT[]` | `NOT NULL DEFAULT '{}'` |
| `is_active` | `BOOLEAN` | `NOT NULL DEFAULT TRUE` |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` |

#### 3. `foods` (`schema.sql`, `009_product_numbers.sql`)
| Column | Type | Constraints / Default |
| :--- | :--- | :--- |
| `id` | `VARCHAR(120)` | `PRIMARY KEY` |
| `product_number` | `INTEGER` | `UNIQUE` (sequential per category: `101..109, 110, 111`) |
| `name` | `VARCHAR(180)` | `NOT NULL` |
| `description` | `TEXT` | `NOT NULL DEFAULT ''` |
| `price` | `NUMERIC(10, 2)` | `NOT NULL CHECK (price > 0)` |
| `original_price` | `NUMERIC(10, 2)` | `NULL` (MRP comparison) |
| `category_id` | `VARCHAR(120)` | `NOT NULL REFERENCES categories(id) ON DELETE CASCADE` |
| `food_type` | `VARCHAR(20)` | `NOT NULL CHECK (food_type IN ('veg', 'non-veg'))` |
| `meal_time_ids` | `TEXT[]` | `NOT NULL DEFAULT '{}'` |
| `image_url` | `TEXT` | `NOT NULL DEFAULT ''` |
| `prep_time` | `VARCHAR(60)` | `NOT NULL DEFAULT '20 mins'` |
| `badge` | `VARCHAR(60)` | `NULL` |
| `is_available` | `BOOLEAN` | `NOT NULL DEFAULT TRUE` |
| `is_popular`, `is_best_seller`, `is_recommended` | `BOOLEAN` | `NOT NULL DEFAULT FALSE` |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` |

#### 4. `orders` (`schema.sql`)
| Column | Type | Constraints / Default |
| :--- | :--- | :--- |
| `id` | `VARCHAR(120)` | `PRIMARY KEY` |
| `customer_name` | `VARCHAR(160)` | `NOT NULL` |
| `customer_phone` | `VARCHAR(40)` | `NOT NULL` |
| `items_summary` | `TEXT` | `NOT NULL` |
| `total_amount` | `NUMERIC(10, 2)` | `NOT NULL CHECK (total_amount >= 0)` |
| `status` | `VARCHAR(30)` | `NOT NULL DEFAULT 'placed'` (`placed`, `confirmed`, `preparing`, `outForDelivery`, `delivered`) |
| `payment_method` | `VARCHAR(80)` | `NOT NULL DEFAULT 'Cash on Delivery'` |
| `order_date` | `VARCHAR(80)` | `NOT NULL DEFAULT ''` |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` |

#### 5. `customers` & `customer_category_rules` (`schema.sql`, `004_customers.sql`)
- **`customers`:** `id (PK)`, `phone_key (UNIQUE)`, `name`, `phone`, `email`, `addresses (JSONB DEFAULT '[]')`, `account_status ('active' | 'blocked')`, `created_at`, `updated_at`.
- **`customer_category_rules`:** `id (PK DEFAULT 'default')`, `regular_min_orders (DEFAULT 2)`, `vip_min_orders (DEFAULT 5)`, `vip_min_spent (DEFAULT 2000)`, `inactive_days (DEFAULT 30)`, `updated_at`.

#### 6. `coupons` (`007_coupons.sql`)
- `id (PK)`, `code (UNIQUE)`, `title`, `description`, `discount_type ('percentage' | 'flat')`, `discount_value (> 0)`, `min_order_amount (>= 0)`, `max_discount (>= 0)`, `is_active`, `created_at`, `updated_at`.

#### 7. `admin_users` (`003_admin_users.sql`), `restaurant_settings` (`schema.sql`), `otp_verifications` (`005_otp_security.sql`, `006_otp_timestamps.sql`)
- **`admin_users`:** `id (PK)`, `name`, `email (UNIQUE)`, `password_hash`, `role ('super-admin' | 'admin')`, `is_active`, `created_at`, `updated_at`.
- **`restaurant_settings`:** `id (PK DEFAULT 'default')`, `restaurant_name`, `tagline`, `support_phone`, `support_email`, `about`, `delivery_time`, `free_delivery_min_order (299)`, `delivery_fee (30)`, `tax_percent (5)`, `accepting_orders`, `auto_confirm_orders`, `show_unavailable_items`, `updated_at`.
- **`otp_verifications`:** `phone_key (PK)`, `otp_hash`, `otp_created_at`, `otp_expires_at`, `attempt_count`, `locked_until`, `last_sent_at`, `last_resend_at`, `resend_count`, `resend_window_start`, `created_at`, `updated_at`.

### 10.2 Relational Improvements (Recommendation)
Currently, `orders` stores `items_summary` as flat text (`"Ghee Roast Dosa x2, Filter Coffee x1"`) and links to `customers` dynamically by normalized phone number (`phone_key`). **Recommendation:** Introduce normalized `order_items` (`order_id FK`, `food_id FK`, `quantity`, `unit_price`) and nullable `customer_id FK -> customers(id)` + `applied_coupon_code` columns so item-level analytics and refund reconciliation do not rely on parsing summary strings.

---

## 11. ER Diagram

```mermaid
erDiagram
    CATEGORIES ||--o{ FOODS : "contains (category_id)"
    CATEGORIES }o--o{ MEAL_TIMES : "scheduled in (meal_time_ids array)"
    FOODS }o--o{ MEAL_TIMES : "available in (meal_time_ids array)"
    CUSTOMERS ||--o{ ORDERS : "associated by normalized phone_key"
    CUSTOMERS ||--|| OTP_VERIFICATIONS : "verifies (phone_key)"
    COUPONS ||--o{ ORDERS : "discounted at checkout (logical)"
    CUSTOMER_CATEGORY_RULES ||--o{ CUSTOMERS : "segments tier"

    CATEGORIES {
        varchar id PK
        int category_number UK
        varchar name UK
        text subtitle
        text image_url
        text_array meal_time_ids
        boolean is_active
        timestamptz created_at
    }

    FOODS {
        varchar id PK
        int product_number UK
        varchar category_id FK
        varchar name
        numeric price
        numeric original_price
        varchar food_type
        text_array meal_time_ids
        boolean is_available
    }

    MEAL_TIMES {
        varchar id PK
        varchar name UK
        varchar start_time
        varchar end_time
        boolean is_active
        varchar manual_override
    }

    ORDERS {
        varchar id PK
        varchar customer_name
        varchar customer_phone
        text items_summary
        numeric total_amount
        varchar status
        varchar payment_method
        varchar order_date
        timestamptz created_at
    }

    CUSTOMERS {
        varchar id PK
        varchar phone_key UK
        varchar name
        varchar phone
        varchar email
        jsonb addresses
        varchar account_status
    }

    COUPONS {
        varchar id PK
        varchar code UK
        varchar discount_type
        numeric discount_value
        numeric min_order_amount
        numeric max_discount
        boolean is_active
    }

    ADMIN_USERS {
        varchar id PK
        varchar email UK
        text password_hash
        varchar role
        boolean is_active
    }

    OTP_VERIFICATIONS {
        varchar phone_key PK
        varchar otp_hash
        timestamptz otp_expires_at
        int attempt_count
        timestamptz locked_until
        int resend_count
    }

    RESTAURANT_SETTINGS {
        varchar id PK
        varchar restaurant_name
        numeric free_delivery_min_order
        numeric delivery_fee
        numeric tax_percent
        boolean accepting_orders
        boolean auto_confirm_orders
    }

    CUSTOMER_CATEGORY_RULES {
        varchar id PK
        int regular_min_orders
        int vip_min_orders
        numeric vip_min_spent
        int inactive_days
    }
```

---

## 12. Admin, User, and Order Management Workflows

### 12.1 Admin Login & Role-Isolated Navigation Flow
```mermaid
sequenceDiagram
    actor User as Admin / Super Admin
    participant Proxy as Next.js proxy.ts
    participant API as POST /api/auth/login
    participant Supa as Supabase Auth / admin_users
    participant Auth as admin-auth.ts

    User->>API: POST email + password
    API->>Supa: signInWithPassword (prod) or PBKDF2 verify (dev)
    Supa-->>API: Verified user + role (super-admin or admin)
    API->>Auth: Sign HMAC-SHA256 token (7d TTL)
    Auth-->>User: Set Cookie sc_panel_session (HttpOnly, SameSite=Lax)
    User->>Proxy: GET /orders or /sales
    Proxy->>Auth: verifyPanelSessionToken(cookie)
    alt role == admin and path == /sales
        Proxy-->>User: 307 Redirect to /admin
    else Authorized role
        Proxy-->>User: Render Portal Page
    end
```

### 12.2 Customer OTP Authentication Workflow
```mermaid
flowchart TD
    Req["POST /api/auth/send-otp (phone)"] --> Norm["Normalize Phone Key (+91)"]
    Norm --> CheckLock{"locked_until > now?"}
    CheckLock -->|Yes| Reject429["HTTP 429 Locked"]
    CheckLock -->|No| Cooldown{"30s cooldown / >5 resends in 10m?"}
    Cooldown -->|Yes| RejectRate["HTTP 429 Rate Limited"]
    Cooldown -->|No| Gen["Generate 6-digit OTP & HMAC-SHA256 hash"]
    Gen --> SaveDB[("Upsert otp_verifications (2 min TTL)")]
    SaveDB --> VerifyReq["POST /api/auth/verify-otp (phone + otp)"]
    VerifyReq --> ValidCheck{"Expired or hash mismatch?"}
    ValidCheck -->|Yes| IncFail["Increment attempt_count (Lock 5m at 3, 1h at 6)"]
    ValidCheck -->|No| CustSync["Authenticate / Create Customer Profile"]
```

### 12.3 Order Placement & Fulfillment State Machine
```mermaid
stateDiagram-v2
    [*] --> placed : POST /api/orders (autoConfirmOrders = false)
    [*] --> confirmed : POST /api/orders (autoConfirmOrders = true)
    placed --> confirmed : PATCH /api/admin/orders
    confirmed --> preparing : PATCH /api/admin/orders
    preparing --> outForDelivery : PATCH /api/admin/orders
    outForDelivery --> delivered : PATCH /api/admin/orders
    delivered --> [*]
```

---

## 13. Authentication and Authorization

| Mechanism | Scope | Details |
| :--- | :--- | :--- |
| **Admin Session Cookie** | Panel UI + `/api/admin/*` + `/api/meals/[id]/*` | Signed payload (`role`, `email`, `exp`) stored in `sc_panel_session` using HMAC-SHA256 (`SHA-256` signature verified with `crypto.timingSafeEqual`). Default TTL is `7 days`. |
| **Dual Verification Provider** | Panel Login | **Production:** Uses Supabase Auth (`signInWithPassword`) and resolves authorization via `app_metadata.role` or `admin_users.role` (`is_active !== false`). **Non-Production Fallback:** Supports PBKDF2-HMAC-SHA256 (`100000` iterations) hashes against `admin_users` or env credentials. |
| **RBAC Enforcement** | Page & API Layers | Implemented in both `src/proxy.ts` (page redirects: `admin` role strictly confined to `/admin` & `/admin/*`) and route handlers via `requirePanelSession(request, allowedRoles)`. |
| **Blocked Customer Protection** | Orders & OTP | Customer accounts with `account_status === "blocked"` are rejected at login/OTP/order APIs (`403 Forbidden`). |

> [!IMPORTANT]
> **Gap & Recommendation (Customer Session Tokens):** Customer APIs (`/api/orders?phone=...`, `/api/customers/profile?phone=...`) currently identify customers via normalized `phone` query/body fields after phone OTP verification (`verify-otp` issues no signed customer JWT/cookie yet). **Recommendation:** Issue a short-lived signed Customer JWT upon `/api/auth/verify-otp` and enforce customer ownership (`jwt.phoneKey === order.phoneKey`) on `/api/orders` and `/api/customers/profile` to prevent horizontal privilege escalation (IDOR).

---

## 14. Product and Category Management

1. **Dynamic Category Numbering:** Each category holds a unique integer `categoryNumber` (`10, 20, 30...`) stored in PostgreSQL (`categories.category_number`) and auto-suggested by `suggestNextCategoryNumber()`.
2. **Sequential Product IDs (`productNumber`):** Creating a product in Category `10` invokes `generateNextProductId(10, existingIds)`, generating `101, 102, ..., 109, 110, 111` cleanly without string sorting anomalies (`compareProductsByNumber()` sorts numerically).
3. **Meal Time Association & Availability:** Products bind to `mealTimeIds` (defaulting to the parent category's `mealTimeIds` if omitted). Effective availability combines `food.isAvailable`, `category.isActive`, and IST meal schedule (`meal-service.ts`).
4. **Role Split on Mutations:**
   - **Super Admin:** Full Create, Edit (price, category, meal times, image, flags), and Delete on categories and foods.
   - **Kitchen Admin:** Can create categories/foods and toggle availability (`isActive` / `isAvailable`), while price/title edits (`403`) and deletions (`403`) are blocked.
5. **Image Pipeline:** Client compresses images (`image-compression.ts`) -> uploads multipart form data to `POST /api/admin/upload` -> validates MIME type & `<= 1 MB` (`image-storage.ts`) -> writes to Supabase Storage (`product-images`) -> rejects raw `data:image/...` strings in JSON APIs -> deletes superseded images automatically.

---

## 15. Order Management

1. **Pre-Order Gates (`POST /api/orders`):**
   - Rejects orders when `restaurant_settings.acceptingOrders === false` (`503`).
   - Validates every item against live catalog and active IST meal schedules via `validateOrderMealAvailability()`.
2. **Server-Side Pricing Engine (`calculateAndValidateOrderPricing`):**
   - Looks up authoritative product price from DB (`id`, `productNumber`, or `name`), computes portion multipliers (`Half`/`Full`), applies add-on costs (`ADDON_EXTRA_PRICES`), evaluates active coupon rules (`SAVE20`, `FIRST20`, `FEAST150`, `SWEET15`, or custom Super Admin coupons with `minOrderAmount`), applies `taxPercent` (default `5%`), and adds ₹30 delivery fee if subtotal after discount `< ₹299`.
   - If the client-submitted total mismatches server calculation by > ₹0.01, returns HTTP `409 Conflict` with `priceMismatch: true` and the authoritative breakdown.
3. **Live Notifications & Sales Detail:**
   - Newly persisted orders broadcast to connected Admin/Super Admin browsers over `/api/admin/notifications/stream` (`event: new-order`).
   - `/orders` provides operational status transition tabs; `/sales` gives Super Admins a compact ledger (`Order ID`, `Date`, `Customer`, `Status`, `Detail`) with an interactive **Detail** modal showing ordered items, payment method, and total amount.

---

## 16. Payment Gateway Integration

> [!WARNING]
> **Current Implementation Status:** Online payment gateway processing is **NOT yet implemented** in the codebase. Currently, `orders.payment_method` is persisted as a descriptive string (defaulting to `"Cash on Delivery"` in `schema.sql` and `validation.ts`), with no payment gateway SDK (Razorpay/Stripe), transaction ledger, webhook signature verification, or refund API in `backend/src/`.

### Recommended Production Payment & Refund Architecture
When enabling online payments (UPI / Cards / Wallets via **Razorpay** or **Stripe**), implement the following architecture:

```mermaid
sequenceDiagram
    participant App as Flutter App
    participant API as Next.js Payment API
    participant GW as Payment Gateway (Razorpay / Stripe)
    participant DB as PostgreSQL (payments + orders)

    App->>API: POST /api/payments/create-intent (validated server total)
    API->>GW: Create Gateway Order (amount, receipt = orderId)
    GW-->>API: gateway_order_id
    API->>DB: Record status = pending
    API-->>App: Return gateway_order_id + public key
    App->>GW: Complete UPI / Card Checkout
    GW-->>API: POST /api/payments/webhook (HMAC Signature Header)
    API->>API: Verify Webhook Signature + Idempotency Key
    API->>DB: Update payment = captured, order = confirmed
```

1. **New PostgreSQL Tables Required:** `payment_transactions` (`id`, `order_id FK`, `gateway`, `gateway_order_id UNIQUE`, `gateway_payment_id`, `amount`, `status`, `idempotency_key UNIQUE`, `raw_webhook JSONB`) and `refunds` (`id`, `order_id FK`, `payment_id FK`, `amount`, `reason`, `status`, `idempotency_key UNIQUE`).
2. **Duplicate Refund Prevention:** Enforce `UNIQUE` database constraint on `refunds.payment_id` (for full refunds) and check cumulative `refunded_amount + new_refund <= captured_amount` inside a database transaction (`SELECT ... FOR UPDATE`).

---

## 17. Error Handling and Validation

- **Schema Validation (`src/lib/validation.ts`):** Every write route parses JSON through Zod (`createOrderSchema`, `createCategorySchema`, `updateFoodSchema`, `createCouponSchema`, `restaurantSettingsUpdateSchema`, etc.). Malformed JSON or schema errors return standardized `400 Bad Request` `{ "error": "..." }` responses.
- **Standardized HTTP Status Matrix:**
  - `400 Bad Request` — Invalid payload, invalid phone format, Base64 image URL, invalid order quantity (`<= 0`).
  - `401 Unauthorized` — Missing/expired/invalid `sc_panel_session`, invalid login credentials, expired/wrong OTP (`401`/`410`).
  - `403 Forbidden` — Insufficient role (`admin` calling Super Admin routes), blocked customer account, missing production secret guard.
  - `404 Not Found` — Missing food, category, order, coupon, or customer record.
  - `405 Method Not Allowed` — Wrong HTTP verb (e.g. `POST /api/products` which only exports `GET`).
  - `409 Conflict` — Duplicate `categoryNumber` (`createCategory`) or client/server `priceMismatch` on checkout (`createOrder`).
  - `429 Too Many Requests` — OTP resend cooldown (`30s`), window limit (`5/10m`), or verification lockout (`5m` / `1h`).
  - `500` / `503` — Database configuration failures in production or ordering disabled (`acceptingOrders: false`).

---

## 18. Security Architecture

1. **HTTP Security Headers (`src/proxy.ts`):** Sets `X-Frame-Options: DENY` (clickjacking defense), `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, and `Permissions-Policy: camera=(), microphone=(), geolocation=()`.
2. **Production Secret Guard (`admin-auth.ts`):** Fails closed if `NODE_ENV === "production"` (or `APP_ENV === "production"`) and `ADMIN_AUTH_SECRET` is empty, shorter than recommended, or matches any default placeholder secret.
3. **PostgreSQL Row Level Security (RLS):** Migrations `003`, `004`, `005`, `007` enable RLS (`ENABLE ROW LEVEL SECURITY`) and grant table privileges strictly to `service_role`, blocking direct anonymous Supabase PostgREST queries.
4. **OTP Hardening (`otp-store.ts`):** Never persists plain-text OTPs (`otp_hash` uses salted HMAC-SHA256); enforces `2m` TTL, constant-time signature checks, and progressive lockouts (`5m`, `1h`). Note: `EXPOSE_DEMO_OTP` must remain unset/`false` in production.
5. **Recommendations:**
   - Add per-IP / per-route **API rate limiting** (e.g., Upstash Redis / Vercel WAF rules) on `/api/orders` and `/api/auth/login`.
   - Enforce **Customer JWT authentication** on customer-specific routes (`/api/orders` GET, `/api/customers/profile`).

---

## 19. Postman API Testing Strategy

Postman is used alongside automated Vitest tests to validate live local (`http://localhost:3000`) and Vercel (`https://food-delivery-app-cbz2.vercel.app`) deployments.

### 19.1 Environment Configuration & Agent Caveat
- **Postman Variables:** `baseUrl` (`http://localhost:3000` for local runs, `https://...vercel.app` for deployed preview), `testPhone`, `testFoodId`, `orderId`.
- **Postman Cloud vs Desktop Agent:** Localhost (`http://localhost:3000`) requires **Postman Desktop Agent**; Postman Cloud Agent returns `Cannot send requests to localhost`.
- **Vercel Security Checkpoint Caveat:** Automated requests missing standard client headers or triggering Vercel Bot Protection may receive `403 Forbidden` HTML (`Vercel Security Checkpoint`) instead of JSON—verified test scripts should guard `pm.response.headers.get("Content-Type")` before `pm.response.json()`.

### 19.2 Auth Cookie Jar Workflow
1. Send `POST {{baseUrl}}/api/auth/login` with JSON `{ "email": "...", "password": "..." }`.
2. Postman automatically captures `Set-Cookie: sc_panel_session=...` in its Cookie Jar and attaches it to subsequent requests to `/api/admin/*`.

### 19.3 Recommended Postman Test Assertions
- **Status & Schema Check:** Verify `200`/`201` on valid calls and `400`/`401`/`403`/`405`/`409` on negative cases (e.g., `POST /api/products` -> `405`, negative order quantity -> `400`, tampered price -> `409`).
- **Meal Count Assertion (Verified Pattern):**
  ```javascript
  pm.test("Response is JSON", () => pm.response.to.be.json);
  const data = pm.response.json();
  pm.test("Dinner meal filter returns products array", () => {
    pm.expect(data.menuTime).to.eql("Dinner");
    pm.expect(data.products).to.be.an("array");
    pm.expect(data.totalCount).to.eql(data.products.length);
  });
  ```

---

## 20. Deployment Architecture

```mermaid
flowchart LR
    Dev["Developer Push (main / pull_request)"] --> GH["GitHub Repository"]

    subgraph CI["GitHub Actions CI/CD"]
        CI_Job[".github/workflows/ci.yml (Typecheck + Vitest + Next Build + Flutter Verify)"]
        APK_Job[".github/workflows/build-apk.yml (Flutter Release APK Build)"]
    end

    GH --> CI_Job
    GH --> APK_Job
    APK_Job -->|"Artifact"| APK["app-release.apk"]

    subgraph VercelCloud["Vercel Hosting"]
        BE["Backend & Admin Web Project (backend/vercel.json)"]
        FE["Flutter Web Client Project (frontend/vercel.json)"]
    end

    subgraph SupabaseCloud["Supabase Managed Cloud"]
        DB[("PostgreSQL Database")]
        Auth["Supabase Auth"]
        Storage[("Storage: product-images")]
    end

    GH -->|"Auto Deploy"| BE
    GH -->|"Auto Deploy"| FE
    FE -->|"HTTPS API Calls (CORS)"| BE
    BE -->|"Service Role Key"| DB
    BE --> Auth
    BE --> Storage
```

### 20.1 Current Deployment Components
- **Backend & Admin Web (`backend/vercel.json`):** Deployed to Vercel (`framework: "nextjs"`, `installCommand: "node scripts/verify-pkg.mjs && PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 npm ci --no-audit --no-fund"`, `buildCommand: "npm run build"`). Skipping Playwright browser downloads avoids heavy binary installs on serverless deployments. Required production env vars: `ADMIN_AUTH_SECRET`, `SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `CORS_ORIGIN`, `APP_ENV=production`.
- **Flutter Customer Web (`frontend/vercel.json`):** Built on Vercel via custom `vercel-install.sh` + `vercel-build.sh` targeting the deployed backend URL (`--dart-define=API_BASE_URL=...`).
- **Android Mobile Release (`.github/workflows/build-apk.yml`):** Builds production Flutter release APKs on GitHub Actions using `API_BASE_URL` pointing to the deployed Vercel backend.
- **CI Quality Gate (`.github/workflows/ci.yml`):** `backend-verify` executes `node scripts/verify-pkg.mjs`, `npm ci`, `npx tsc --noEmit`, `npm test` (49/49 passing Vitest unit tests), and `npm run build`; `frontend-verify` runs `flutter pub get`, `flutter analyze`, `flutter test`, and `flutter build web --release`.

### 20.2 Production Scalability Recommendations
1. **Multi-Instance SSE Notifications:** Current `order-notifications.ts` uses an in-memory Node.js `Set<Listener>`. Because Vercel scales across stateless serverless lambdas, an order created in Instance A will not notify an Admin SSE stream connected to Instance B. **Recommendation:** Back real-time order notifications with **Supabase Realtime** (Postgres CDC on `orders`) or **Upstash Redis Pub/Sub**.
2. **Play Store Release Signing:** Configure Android Keystore secrets (`KEYSTORE_BASE64`, `KEY_ALIAS`) in `build-apk.yml` for signed AAB Play Store distribution.
3. **Database Connection Pooling:** Ensure `SUPABASE_URL` uses Supavisor transaction pooling cleanly under high concurrent serverless traffic.
