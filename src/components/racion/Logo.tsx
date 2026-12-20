import { useId } from "react";
import { cn } from "@/lib/utils";

/** Plato visto desde arriba con un indicador circular de ~3/4. */
export function PlatoLogo({ size = 32, className }: { size?: number; className?: string }) {
  const gid = useId().replace(/:/g, "");
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden className={cn("shrink-0", className)}>
      <defs>
        <linearGradient id={`firma-${gid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#F2A160" />
          <stop offset="0.4" stopColor="#E2725B" />
          <stop offset="1" stopColor="#16264A" />
        </linearGradient>
      </defs>
      <circle cx="16" cy="16" r="15" fill="var(--card)" stroke="#16264A" strokeWidth="1.25" />
      <circle cx="16" cy="16" r="11" fill="var(--logo-light)" />
      <path d="M16 16 L16 5 A11 11 0 1 1 5 16 Z" fill={`url(#firma-${gid})`} />
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <PlatoLogo size={28} />
      <span className="text-xl font-bold tracking-[-0.03em] text-foreground">Ración</span>
    </span>
  );
}
