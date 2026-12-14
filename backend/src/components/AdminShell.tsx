"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";

import {
  ArrowLeftIcon,
  BrandIcon,
  CategoriesIcon,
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

interface AdminShellProps {
  title: string;
  subtitle: string;
  children: ReactNode;
  action?: ReactNode;
  fullPage?: boolean;
  onBack?: () => void;
  backLabel?: string;
}

const NAV_ITEMS = [
  { href: "/", label: "Dashboard", icon: DashboardIcon },
  { href: "/orders", label: "Orders", icon: OrdersIcon },
  { href: "/categories", label: "Categories", icon: CategoriesIcon },
  { href: "/meal-times", label: "Meal Timings", icon: MealTimeIcon },
  { href: "/products", label: "Product", icon: FoodIcon },
  { href: "/sales", label: "Sales", icon: SalesReportIcon },
  { href: "/report", label: "Report", icon: ReportIcon },
  { href: "/settings", label: "Settings", icon: SettingsIcon },
];

export function AdminShell({
  title,
  subtitle,
  children,
  action,
  fullPage = false,
  onBack,
  backLabel = "Back",
}: AdminShellProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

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
            <p className="brand-subtitle">Admin Control</p>
          </div>
        </div>

        <nav className="nav-list" aria-label="Admin Navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/"
                ? pathname === "/" || pathname === "/dashboard"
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
              </Link>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <p className="sidebar-footer-title">Kitchen Online</p>
          <p className="sidebar-footer-text">
            Pure White &amp; Red Admin Panel connected to SpiceCraft menu data.
          </p>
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
            {action ?? (
              <Link href="/products?add=1" className="btn-primary">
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
