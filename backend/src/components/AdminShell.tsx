"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

import {
  ArrowLeftIcon,
  BrandIcon,
  CategoriesIcon,
  CustomersIcon,
  DashboardIcon,
  FoodIcon,
  MealTimeIcon,
  MenuIcon,
  OrdersIcon,
  PlusIcon,
  ReportIcon,
  SalesReportIcon,
  SettingsIcon,
} from "./Icons";
import { OrderNotificationCenter } from "./OrderNotificationCenter";

export type PanelRole = "super-admin" | "admin";

interface AdminShellProps {
  title: string;
  subtitle: string;
  children: ReactNode;
  action?: ReactNode;
  fullPage?: boolean;
  onBack?: () => void;
  backLabel?: string;
  role?: PanelRole;
}

const SUPER_ADMIN_NAV_ITEMS = [
  { href: "/", label: "Dashboard", icon: DashboardIcon },
  { href: "/orders", label: "Orders", icon: OrdersIcon },
  { href: "/customers", label: "Customers", icon: CustomersIcon },
  { href: "/categories", label: "Categories", icon: CategoriesIcon },
  { href: "/meal-management", label: "Meal Management", icon: MealTimeIcon },
  { href: "/products", label: "Product", icon: FoodIcon },
  { href: "/sales", label: "Sales", icon: SalesReportIcon },
  { href: "/report", label: "Report", icon: ReportIcon },
  { href: "/settings", label: "Settings", icon: SettingsIcon },
];

const ADMIN_NAV_ITEMS = [
  { href: "/admin", label: "Dashboard", icon: DashboardIcon },
  { href: "/admin/orders", label: "Orders", icon: OrdersIcon },
  { href: "/admin/categories", label: "Categories", icon: CategoriesIcon },
  {
    href: "/admin/meal-management",
    label: "Meal Management",
    icon: MealTimeIcon,
  },
  { href: "/admin/products", label: "Product", icon: FoodIcon },
];

export function AdminShell({
  title,
  subtitle,
  children,
  action,
  fullPage = false,
  onBack,
  backLabel = "Back",
  role,
}: AdminShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [unreadOrdersCount, setUnreadOrdersCount] = useState(0);

  useEffect(() => {
    function handleUnreadCount(event: Event) {
      const custom = event as CustomEvent<number>;
      if (typeof custom.detail === "number") {
        setUnreadOrdersCount(custom.detail);
      }
    }
    window.addEventListener("spicecraft:unread-count", handleUnreadCount);
    return () => {
      window.removeEventListener("spicecraft:unread-count", handleUnreadCount);
    };
  }, []);

  const resolvedRole: PanelRole =
    role ?? (pathname.startsWith("/admin") ? "admin" : "super-admin");

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await fetch("/api/auth/logout", {
        method: "POST",
      });
    } finally {
      setSigningOut(false);
      router.push("/login");
      router.refresh();
    }
  }
  const navItems =
    resolvedRole === "admin" ? ADMIN_NAV_ITEMS : SUPER_ADMIN_NAV_ITEMS;
  const addProductHref =
    resolvedRole === "admin" ? "/admin/products?add=1" : "/products?add=1";

  return (
    <div className="admin-shell">
      {mobileOpen && (
        <div
          className="sidebar-overlay"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside
        className={`admin-sidebar ${mobileOpen ? "admin-sidebar-open" : ""}`}
      >
        <div className="brand-box">
          <div className="brand-icon">
            <BrandIcon />
          </div>
          <div>
            <h1 className="brand-title">SpiceCraft</h1>
            <p className="brand-subtitle">
              {resolvedRole === "super-admin" ? "Super Admin" : "Admin Control"}
            </p>
          </div>
        </div>

        <nav className="nav-list" aria-label="Admin Navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/" || item.href === "/admin"
                ? pathname === item.href ||
                  (item.href === "/" && pathname === "/dashboard")
                : pathname.startsWith(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`nav-link ${active ? "nav-link-active" : ""}`}
              >
                <Icon />
                <span>{item.label}</span>
                {item.label === "Orders" && unreadOrdersCount > 0 && (
                  <span
                    className={`nav-badge${active ? " nav-badge-active" : ""}`}
                  >
                    {unreadOrdersCount > 99 ? "99+" : unreadOrdersCount}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <p className="sidebar-footer-title">
            {resolvedRole === "super-admin"
              ? "Super Admin Mode"
              : "Admin Mode"}
          </p>
          <p className="sidebar-footer-text">
            {resolvedRole === "super-admin"
              ? "Full access to orders, menu, sales, reports, and settings."
              : "Manage orders, categories, and add products."}
          </p>
          <button
            type="button"
            className="btn-outline"
            onClick={handleSignOut}
            disabled={signingOut}
            style={{
              width: "100%",
              justifyContent: "center",
              marginTop: 10,
              padding: "7px 12px",
              fontSize: 13,
            }}
          >
            {signingOut ? "Signing out..." : "Sign Out"}
          </button>
        </div>
      </aside>

      <div className="admin-main">
        <header className="admin-topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="mobile-menu-btn"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
            >
              <MenuIcon />
            </button>
            {onBack && (
              <button
                type="button"
                className="topbar-back-btn"
                onClick={onBack}
                aria-label={backLabel}
                title={backLabel}
              >
                <ArrowLeftIcon />
              </button>
            )}
            <div>
              <h2 className="page-title">{title}</h2>
              <p className="page-subtitle">{subtitle}</p>
            </div>
          </div>

          <div className="topbar-actions">
            <span className="status-pill">
              <span className="status-dot" />
              Live Kitchen
            </span>
            <OrderNotificationCenter role={resolvedRole} />
            {action ?? (
              <Link href={addProductHref} className="btn-primary">
                <PlusIcon />
                <span>Add Product</span>
              </Link>
            )}
          </div>
        </header>

        <main className={`admin-content${fullPage ? " admin-content-full" : ""}`}>
          {children}
        </main>
      </div>
    </div>
  );
}
