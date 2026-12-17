"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  Bell,
  CreditCard,
  FileText,
  Home,
  LifeBuoy,
  LogOut,
  Menu,
  Package,
  Receipt,
  Settings,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Truck,
  UserCircle2,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { StockPilotLogo } from "@/components/brand/logo";
import { Badge } from "@/components/ui/badge";
import { useStore } from "@/components/providers/store-provider";
import { cn } from "@/lib/utils";
import type { UserRole } from "@/types/database";

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  roles: UserRole[];
  group: "ops" | "supply" | "finance" | "admin";
}

const NAV_ITEMS: NavItem[] = [
  { label: "Dashboard", href: "/dashboard", icon: Home, roles: ["owner", "stock_manager"], group: "ops" },
  { label: "Sell (POS)", href: "/pos", icon: ShoppingCart, roles: ["owner", "cashier"], group: "ops" },
  { label: "Sales History", href: "/sales", icon: Receipt, roles: ["owner", "cashier"], group: "ops" },
  { label: "Inventory", href: "/inventory", icon: Package, roles: ["owner", "cashier", "stock_manager"], group: "ops" },
  { label: "Purchases", href: "/purchases", icon: ShoppingBag, roles: ["owner", "stock_manager"], group: "supply" },
  { label: "Suppliers", href: "/suppliers", icon: Truck, roles: ["owner", "stock_manager"], group: "supply" },
  { label: "Customers", href: "/customers", icon: Users, roles: ["owner", "cashier"], group: "supply" },
  { label: "Expenses", href: "/expenses", icon: Wallet, roles: ["owner"], group: "finance" },
  { label: "Reports", href: "/reports", icon: BarChart3, roles: ["owner"], group: "finance" },
  { label: "Alerts", href: "/alerts", icon: Bell, roles: ["owner", "stock_manager"], group: "admin" },
  { label: "Staff & Roles", href: "/settings/staff", icon: ShieldCheck, roles: ["owner"], group: "admin" },
  { label: "Audit Logs", href: "/settings/audit-logs", icon: FileText, roles: ["owner"], group: "admin" },
  { label: "Billing & Plan", href: "/settings/billing", icon: CreditCard, roles: ["owner"], group: "admin" },
  { label: "Settings", href: "/settings", icon: Settings, roles: ["owner"], group: "admin" },
  { label: "Account", href: "/settings/account", icon: UserCircle2, roles: ["owner", "cashier", "stock_manager"], group: "admin" },
  { label: "Help & Support", href: "/support", icon: LifeBuoy, roles: ["owner", "cashier", "stock_manager"], group: "admin" },
];

const GROUP_LABELS: Record<NavItem["group"], string> = {
  ops: "Daily Ops",
  supply: "Supply & Credit",
  finance: "Finance",
  admin: "Business",
};

export function AppShell({
  title,
  subtitle,
  actions,
  children,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { state, setRole, signOutSession, isDemoMode, isHydrated, hasBusiness } = useStore();
  const [moreOpen, setMoreOpen] = useState(false);

  useEffect(() => {
    if (!isDemoMode && isHydrated && !hasBusiness && pathname !== "/onboarding") {
      router.replace("/onboarding");
    }
  }, [isDemoMode, isHydrated, hasBusiness, pathname, router]);

  async function handleSignOut() {
    await signOutSession();
    toast.success("Signed out");
    router.push("/login");
  }

  const visibleNav = NAV_ITEMS.filter((item) => item.roles.includes(state.role));
  const lowStockCount = state.products.filter(
    (p) => !p.is_archived && p.current_quantity <= p.low_stock_threshold
  ).length;

  const roleBadgeLabel =
    state.role === "owner" ? "Owner" : state.role === "cashier" ? "Cashier" : "Stock Mgr";

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 flex flex-col md:flex-row">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden md:flex md:w-60 md:flex-col md:fixed md:inset-y-0 border-r border-slate-200 bg-white">
        <div className="flex h-16 items-center px-5 border-b border-slate-100">
          <StockPilotLogo href="/dashboard" size="sm" />
        </div>

        <div className="px-4 py-3 border-b border-slate-100 bg-slate-50/70">
          <p className="text-xs font-semibold text-slate-900 truncate">{state.business.name}</p>
          <div className="mt-1 flex items-center justify-between gap-2">
            <Badge variant="brand">{roleBadgeLabel}</Badge>
            {isDemoMode && (
              <select
                aria-label="Preview role"
                value={state.role}
                onChange={(e) => setRole(e.target.value as UserRole)}
                className="text-[11px] bg-white border border-slate-200 rounded px-1.5 py-0.5 text-slate-700"
              >
                <option value="owner">View: Owner</option>
                <option value="cashier">View: Cashier</option>
                <option value="stock_manager">View: Stock</option>
              </select>
            )}
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          {(["ops", "supply", "finance", "admin"] as const).map((group) => {
            const items = visibleNav.filter((i) => i.group === group);
            if (items.length === 0) return null;
            return (
              <div key={group}>
                <p className="px-2.5 mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  {GROUP_LABELS[group]}
                </p>
                <div className="space-y-0.5">
                  {items.map((item) => {
                    const active =
                      pathname === item.href ||
                      (item.href !== "/settings" && pathname.startsWith(item.href + "/"));
                    const Icon = item.icon;
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        className={cn(
                          "flex items-center justify-between rounded-lg px-2.5 py-2 text-sm font-medium transition-colors",
                          active
                            ? "bg-[#F0FDFA] text-[#0F766E]"
                            : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                        )}
                      >
                        <span className="flex items-center gap-2.5">
                          <Icon className="h-4 w-4 shrink-0" />
                          {item.label}
                        </span>
                        {item.href === "/alerts" && lowStockCount > 0 && (
                          <span className="rounded-full bg-[#FEF3C7] px-1.5 py-0.5 text-[11px] font-semibold text-[#B45309]">
                            {lowStockCount}
                          </span>
                        )}
                      </Link>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 p-3 bg-slate-50/70">
          <div className="flex items-center justify-between gap-2 px-1">
            <Link href="/settings/account" className="min-w-0 flex-1 group">
              <p className="truncate text-xs font-semibold text-slate-900 group-hover:text-[#0F766E]">
                {state.userName}
              </p>
              <p className="truncate text-[11px] text-slate-500">{state.userEmail}</p>
            </Link>
            <button
              type="button"
              onClick={handleSignOut}
              title="Sign out"
              aria-label="Sign out"
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200/70 hover:text-slate-900"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Top Bar */}
      <header className="no-print sticky top-0 z-30 flex h-14 items-center justify-between border-b border-slate-200 bg-white px-4 md:hidden">
        <div className="flex items-center gap-2.5 min-w-0">
          <StockPilotLogo href="/dashboard" size="sm" />
          <Badge variant="brand" className="shrink-0">
            {roleBadgeLabel}
          </Badge>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/alerts"
            className="relative flex h-10 w-10 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100"
            aria-label="Alerts"
          >
            <Bell className="h-5 w-5" />
            {lowStockCount > 0 && (
              <span className="absolute top-1.5 right-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#B45309] px-1 text-[10px] font-bold text-white">
                {lowStockCount}
              </span>
            )}
          </Link>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 md:pl-60 pb-24 md:pb-10">
        <div className="mx-auto max-w-7xl px-4 py-5 sm:px-6 sm:py-6">
          <div className="no-print mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
                {title}
              </h1>
              {subtitle && <p className="mt-0.5 text-sm text-slate-600">{subtitle}</p>}
            </div>
            {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
          </div>
          {children}
        </div>
      </main>

      {/* Mobile Bottom Navigation */}
      <nav className="no-print fixed bottom-0 inset-x-0 z-30 flex h-16 items-center justify-around border-t border-slate-200 bg-white px-2 md:hidden">
        <Link
          href={state.role === "cashier" ? "/sales" : "/dashboard"}
          className={cn(
            "flex flex-col items-center justify-center gap-0.5 px-3 py-1 text-[11px] font-medium",
            pathname === "/dashboard" ? "text-[#0F766E]" : "text-slate-500"
          )}
        >
          <Home className="h-5 w-5" />
          <span>Home</span>
        </Link>
        <Link
          href="/pos"
          className={cn(
            "flex flex-col items-center justify-center gap-0.5 rounded-xl px-4 py-1.5 text-[11px] font-semibold transition-colors",
            pathname === "/pos"
              ? "bg-[#0F766E] text-white"
              : "bg-[#F0FDFA] text-[#0F766E]"
          )}
        >
          <ShoppingCart className="h-5 w-5" />
          <span>Sell</span>
        </Link>
        <Link
          href="/inventory"
          className={cn(
            "flex flex-col items-center justify-center gap-0.5 px-3 py-1 text-[11px] font-medium",
            pathname.startsWith("/inventory") ? "text-[#0F766E]" : "text-slate-500"
          )}
        >
          <Package className="h-5 w-5" />
          <span>Stock</span>
        </Link>
        <Link
          href="/sales"
          className={cn(
            "flex flex-col items-center justify-center gap-0.5 px-3 py-1 text-[11px] font-medium",
            pathname.startsWith("/sales") ? "text-[#0F766E]" : "text-slate-500"
          )}
        >
          <Receipt className="h-5 w-5" />
          <span>Sales</span>
        </Link>
        <button
          type="button"
          onClick={() => setMoreOpen(true)}
          className="flex flex-col items-center justify-center gap-0.5 px-3 py-1 text-[11px] font-medium text-slate-500"
        >
          <Menu className="h-5 w-5" />
          <span>More</span>
        </button>
      </nav>

      {/* Mobile "More" Drawer */}
      {moreOpen && (
        <div className="no-print fixed inset-0 z-50 md:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMoreOpen(false)}
          />
          <div className="fixed inset-x-0 bottom-0 rounded-t-2xl bg-white p-5 shadow-xl max-h-[80vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <div>
                <p className="text-sm font-bold text-slate-900">{state.business.name}</p>
                <p className="text-xs text-slate-500">Signed in as {roleBadgeLabel}</p>
              </div>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {visibleNav.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMoreOpen(false)}
                    className="flex items-center gap-2.5 rounded-xl border border-slate-200 p-3 text-sm font-medium text-slate-800 hover:bg-slate-50"
                  >
                    <Icon className="h-4 w-4 text-[#0F766E]" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </div>
            <button
              type="button"
              onClick={() => {
                setMoreOpen(false);
                handleSignOut();
              }}
              className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm font-semibold text-rose-700 hover:bg-rose-100"
            >
              <LogOut className="h-4 w-4" />
              Sign out
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
