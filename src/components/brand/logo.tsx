import Link from "next/link";
import { cn } from "@/lib/utils";

interface LogoProps {
  href?: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}

export function StockPilotLogo({ href = "/", size = "md", className }: LogoProps) {
  const iconSize = size === "sm" ? "h-7 w-7" : size === "lg" ? "h-10 w-10" : "h-8 w-8";
  const textSize = size === "sm" ? "text-base" : size === "lg" ? "text-2xl" : "text-lg";

  const content = (
    <span className={cn("inline-flex items-center gap-2.5 select-none", className)}>
      <svg
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={cn(iconSize, "shrink-0 drop-shadow-xs")}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="sp-brand-grad" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#0F766E" />
            <stop offset="100%" stopColor="#0D9488" />
          </linearGradient>
        </defs>
        <rect width="64" height="64" rx="16" fill="url(#sp-brand-grad)" />
        <path
          d="M32 14L49 23.5V41.5L32 51L15 41.5V23.5L32 14Z"
          fill="#0F172A"
          fillOpacity="0.2"
          stroke="#CCFBF1"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <path
          d="M15 23.5L32 33L49 23.5"
          stroke="#99F6E4"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        <path d="M32 33V51" stroke="#99F6E4" strokeWidth="2.2" strokeLinecap="round" />
        <path
          d="M23 39L30.5 31.5L35 36L43 27"
          stroke="#FFFFFF"
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M37.5 27H43V32.5"
          stroke="#FFFFFF"
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span className={cn("font-bold tracking-tight text-slate-900", textSize)}>
        Stock<span className="text-[#0F766E]">Pilot</span>
      </span>
    </span>
  );

  if (href) {
    return (
      <Link href={href} className="inline-flex items-center focus:outline-none">
        {content}
      </Link>
    );
  }
  return content;
}
