import * as React from "react";
import { cn } from "@/lib/utils";

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: "default" | "success" | "warning" | "danger" | "info" | "brand";
}

export function Badge({ className, variant = "default", ...props }: BadgeProps) {
  const styles = {
    default: "bg-slate-100 text-slate-700 border-slate-200",
    success: "bg-[#DCFCE7] text-[#15803D] border-green-200",
    warning: "bg-[#FEF3C7] text-[#B45309] border-amber-200",
    danger: "bg-[#FEE2E2] text-[#B91C1C] border-red-200",
    info: "bg-[#DBEAFE] text-[#1D4ED8] border-blue-200",
    brand: "bg-[#F0FDFA] text-[#0F766E] border-teal-200",
  };

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium",
        styles[variant],
        className
      )}
      {...props}
    />
  );
}
