import type { CSSProperties, ReactNode } from "react";
import { Bot, BookOpen, Gamepad2, GraduationCap, Heart, LayoutGrid, Music2, Package, PenTool, Play, Vault } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Original, simplified product glyphs drawn with SVG/CSS — NOT official logos.
 * Product names are shown as text for identification. Replace with approved brand assets
 * only if you have the right to use them.
 */

type Art = { bg: string; ring?: boolean; glyph: (s: number) => ReactNode };

const Knot = (s: number) => (
  <svg viewBox="0 0 64 64" width={s * 0.62} height={s * 0.62} fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round">
    {[0, 60, 120].map((r) => (
      <rect key={r} x="20" y="8" width="24" height="48" rx="12" transform={`rotate(${r} 32 32)`} />
    ))}
  </svg>
);

const Burst = (s: number) => (
  <svg viewBox="0 0 64 64" width={s * 0.64} height={s * 0.64}>
    {Array.from({ length: 12 }).map((_, i) => (
      <path key={i} d="M30.4 32 L32 5 L33.6 32 Z" fill="#D97757" transform={`rotate(${i * 30 + (i % 2 ? 8 : 0)} 32 32)`} />
    ))}
    <circle cx="32" cy="32" r="5" fill="#D97757" />
  </svg>
);

const Star4 = (s: number) => (
  <svg viewBox="0 0 64 64" width={s * 0.62} height={s * 0.62}>
    <defs>
      <linearGradient id="g4" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#4F8BFF" />
        <stop offset=".45" stopColor="#9B72FF" />
        <stop offset=".75" stopColor="#FF6FA8" />
        <stop offset="1" stopColor="#FFC54D" />
      </linearGradient>
    </defs>
    <path d="M32 2 C34 22 42 30 62 32 C42 34 34 42 32 62 C30 42 22 34 2 32 C22 30 30 22 32 2 Z" fill="url(#g4)" />
  </svg>
);

const Owl = (s: number) => (
  <svg viewBox="0 0 64 64" width={s * 0.7} height={s * 0.7}>
    <path d="M14 22 L20 10 L26 20 M50 22 L44 10 L38 20" fill="#58CC02" stroke="#46A302" strokeWidth="2" strokeLinejoin="round" />
    <ellipse cx="32" cy="36" rx="22" ry="22" fill="#58CC02" />
    <ellipse cx="32" cy="44" rx="13" ry="10" fill="#89E219" />
    <circle cx="23" cy="31" r="8" fill="#fff" />
    <circle cx="41" cy="31" r="8" fill="#fff" />
    <circle cx="24.5" cy="32" r="4" fill="#1d2b36" />
    <circle cx="39.5" cy="32" r="4" fill="#1d2b36" />
    <path d="M28 38 L36 38 L32 44 Z" fill="#FFA800" />
  </svg>
);

const Chevrons = (s: number) => (
  <svg viewBox="0 0 64 64" width={s * 0.66} height={s * 0.66} fill="none" stroke="currentColor" strokeWidth="7" strokeLinejoin="round">
    <path d="M8 16 H56 L22 40 H56 M8 48 H56 L22 24" />
  </svg>
);

const Loop = (s: number) => (
  <svg viewBox="0 0 64 64" width={s * 0.62} height={s * 0.62}>
    <defs>
      <linearGradient id="o365" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#FF8A3D" />
        <stop offset=".55" stopColor="#E43D30" />
        <stop offset="1" stopColor="#B4164A" />
      </linearGradient>
    </defs>
    <path d="M18 8 L44 4 L54 10 V54 L44 60 L18 56 L10 48 V16 Z" fill="url(#o365)" />
    <path d="M24 18 V46 L42 50 V14 Z" fill="#fff" opacity=".9" />
  </svg>
);

const lucide = (Icon: typeof Bot, color = "#fff") => (s: number) => <Icon style={{ width: s * 0.5, height: s * 0.5, color }} strokeWidth={2} />;
const word = (text: string, style: CSSProperties) => (s: number) => (
  <span style={{ fontSize: s * 0.3, lineHeight: 1, ...style }} className="select-none">
    {text}
  </span>
);

const ART: Record<string, Art> = {
  chatgpt: { bg: "#0d0d0d", glyph: (s) => <span className="text-white">{Knot(s)}</span> },
  claude: { bg: "#F4EBDD", glyph: Burst },
  canva: { bg: "linear-gradient(135deg,#00C4CC 0%,#3B6CF6 55%,#7D2AE8 100%)", glyph: word("Canva", { fontFamily: "var(--font-hand)", color: "#fff", fontWeight: 700, fontSize: undefined }) },
  microsoft365: { bg: "#ffffff", ring: true, glyph: Loop },
  capcut: { bg: "#ffffff", ring: true, glyph: (s) => <span className="text-black">{Chevrons(s)}</span> },
  duolingo: { bg: "#E9FBD9", glyph: Owl },
  gemini: { bg: "#ffffff", ring: true, glyph: Star4 },
  perplexity: { bg: "#13343B", glyph: (s) => <span style={{ color: "#20B8CD" }}>{Knot(s)}</span> },
  figma: { bg: "conic-gradient(from 200deg,#F24E1E,#A259FF,#1ABCFE,#0ACF83,#FF7262,#F24E1E)", glyph: lucide(PenTool) },
  gamma: { bg: "linear-gradient(135deg,#7B5CFF,#C04BFF)", glyph: word("γ", { color: "#fff", fontWeight: 800, fontFamily: "Georgia, serif" }) },
  lovable: { bg: "linear-gradient(135deg,#FF8A00,#FF3D77 55%,#8A3FFC)", glyph: (s) => <Heart style={{ width: s * 0.48, height: s * 0.48 }} className="fill-white text-white" /> },
  notion: { bg: "#ffffff", ring: true, glyph: (s) => (
    <span className="grid place-items-center rounded-[18%] border-[3px] border-black bg-white font-serif font-bold text-black" style={{ width: s * 0.56, height: s * 0.56, fontSize: s * 0.36 }}>
      N
    </span>
  ) },
  copilot: { bg: "linear-gradient(135deg,#1f2328,#3a3f47)", glyph: lucide(Bot) },
  spotify: { bg: "#1DB954", glyph: lucide(Music2, "#0b0b0b") },
  playstation: { bg: "linear-gradient(135deg,#0050D8,#0070F3)", glyph: lucide(Gamepad2) },
  youtube: { bg: "#FF0033", glyph: (s) => <Play style={{ width: s * 0.42, height: s * 0.42 }} className="fill-white text-white" /> },
  windows: { bg: "linear-gradient(135deg,#0B7BFF,#00C2FF)", glyph: lucide(LayoutGrid) },
  adobe: { bg: "linear-gradient(135deg,#FF2E63,#B5179E)", glyph: word("A", { color: "#fff", fontWeight: 900, fontSize: undefined }) },
  vault: { bg: "linear-gradient(135deg,#0B1530,#1E3A8A)", glyph: lucide(Vault, "#FACC15") },
  ebook: { bg: "linear-gradient(135deg,#FF9F43,#F76B1C)", glyph: lucide(BookOpen) },
  masterclass: { bg: "linear-gradient(135deg,#4F46E5,#0866FF)", glyph: lucide(GraduationCap) },
};

export const ICON_KEYS = Object.keys(ART);

export function ProductIcon({ iconKey, imageUrl, size = 64, className, rounded = 0.26 }: { iconKey: string; imageUrl?: string | null; size?: number; className?: string; rounded?: number }) {
  if (imageUrl) {
    return (
      <img
        src={imageUrl}
        alt=""
        aria-hidden
        width={size}
        height={size}
        loading="lazy"
        decoding="async"
        className={cn("shrink-0 bg-white object-cover ring-1 ring-line", className)}
        style={{ width: size, height: size, borderRadius: size * rounded }}
      />
    );
  }
  const art = ART[iconKey] ?? { bg: "linear-gradient(135deg,#0866FF,#7C3AED)", glyph: lucide(Package) };
  const isWord = iconKey === "canva" || iconKey === "adobe" || iconKey === "gamma";
  return (
    <div
      aria-hidden
      className={cn("relative grid shrink-0 place-items-center overflow-hidden", art.ring && "ring-1 ring-line", className)}
      style={{ width: size, height: size, background: art.bg, borderRadius: size * rounded, boxShadow: "inset 0 1px 0 rgba(255,255,255,.25)" }}
    >
      {isWord ? <span style={{ fontSize: size * (iconKey === "canva" ? 0.25 : 0.46) }}>{art.glyph(size)}</span> : art.glyph(size)}
    </div>
  );
}
