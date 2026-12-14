import {
  Box,
  Briefcase,
  Code2,
  Cpu,
  Crown,
  GraduationCap,
  LayoutGrid,
  MoreHorizontal,
  Music,
  Palette,
  PlayCircle,
  ShoppingBag,
  Sparkles,
  type LucideIcon,
} from "lucide-react";

export const CATEGORY_ICONS: Record<string, LucideIcon> = {
  all: LayoutGrid,
  crown: Crown,
  cpu: Cpu,
  palette: Palette,
  briefcase: Briefcase,
  "graduation-cap": GraduationCap,
  code: Code2,
  play: PlayCircle,
  "more-horizontal": MoreHorizontal,
  music: Music,
  sparkles: Sparkles,
  bag: ShoppingBag,
  box: Box,
};

export function CategoryIcon({ icon, className, strokeWidth = 2 }: { icon: string; className?: string; strokeWidth?: number }) {
  const Icon = CATEGORY_ICONS[icon] ?? Box;
  return <Icon className={className} strokeWidth={strokeWidth} />;
}
