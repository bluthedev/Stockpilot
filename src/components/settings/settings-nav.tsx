"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CreditCard, FileText, Settings, ShieldCheck, UserCircle2 } from "lucide-react";
import { cn } from "@/lib/utils";

const TABS = [
  { label: "Shop Settings", href: "/settings", icon: Settings },
  { label: "Account", href: "/settings/account", icon: UserCircle2 },
  { label: "Staff & Roles", href: "/settings/staff", icon: ShieldCheck },
  { label: "Billing & Plan", href: "/settings/billing", icon: CreditCard },
  { label: "Audit Logs", href: "/settings/audit-logs", icon: FileText },
];

export function SettingsNav() {
  const pathname = usePathname();

  return (
    <div className="mb-6 flex gap-1.5 overflow-x-auto border-b border-slate-200 pb-3">
      {TABS.map((tab) => {
        const active = pathname === tab.href;
        const Icon = tab.icon;
        return (
          <Link
            key={tab.href}
            href={tab.href}
            className={cn(
              "inline-flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
              active
                ? "bg-[#F0FDFA] text-[#0F766E] ring-1 ring-[#0F766E]/20"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            )}
          >
            <Icon className="h-4 w-4" />
            {tab.label}
          </Link>
        );
      })}
    </div>
  );
}
