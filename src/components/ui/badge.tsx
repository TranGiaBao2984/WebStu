import * as React from "react";
import { cn } from "@/lib/utils";

export type BadgeVariant =
  | "default"
  | "secondary"
  | "outline"
  | "success"
  | "warning"
  | "destructive";

const BADGE_VARIANTS: Record<BadgeVariant, string> = {
  default: "border-transparent bg-[#0297DE]/12 text-[#0277B0]",
  secondary: "border-transparent bg-slate-100 text-slate-700",
  outline: "border-slate-200 bg-white text-slate-700",
  success: "border-transparent bg-emerald-50 text-emerald-700",
  warning: "border-transparent bg-amber-50 text-amber-700",
  destructive: "border-transparent bg-rose-50 text-rose-700",
};

export interface BadgeProps extends React.ComponentProps<"span"> {
  variant?: BadgeVariant;
}

export function Badge({
  className,
  variant = "default",
  ...props
}: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap tabular-nums",
        BADGE_VARIANTS[variant],
        className
      )}
      {...props}
    />
  );
}