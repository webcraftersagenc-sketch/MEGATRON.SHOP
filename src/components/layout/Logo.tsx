import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";

/** The store's round badge logo (public/logo-*.webp, cut from "MEGATRON LOGO .jpg"). */
export function LogoMark({ size = 48, className }: { size?: number; className?: string }) {
  return (
    <img
      src={size > 64 ? "/logo-256.webp" : "/logo-128.webp"}
      srcSet={size > 64 ? "/logo-256.webp 1x, /logo-512.webp 2x" : "/logo-128.webp 1x, /logo-256.webp 2x"}
      width={size}
      height={size}
      alt=""
      aria-hidden
      decoding="async"
      className={cn("shrink-0 rounded-full shadow-[0_4px_14px_rgba(124,58,237,0.35)]", className)}
    />
  );
}

export function Logo({ className, light }: { className?: string; light?: boolean }) {
  return (
    <Link to="/" className={cn("flex items-center gap-2.5", className)} aria-label="MEGATRON.SHOP home">
      <LogoMark />
      <span className="leading-none">
        <span className={cn("block text-[19px] font-extrabold tracking-tight sm:text-[21px]", light ? "text-white" : "text-ink")}>MEGATRON.SHOP</span>
        <span className={cn("mt-1 block text-[11px] font-medium sm:text-xs", light ? "text-white/60" : "text-ink/80")}>Digital Products Marketplace</span>
      </span>
    </Link>
  );
}
