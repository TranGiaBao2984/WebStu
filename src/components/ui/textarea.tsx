import * as React from "react";
import { cn } from "@/lib/utils";

export type TextareaProps = React.ComponentProps<"textarea">;

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, ...props }, ref) => {
    return (
      <textarea
        ref={ref}
        className={cn(
          "flex min-h-24 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-2xs transition-colors",
          "placeholder:text-slate-400",
          "focus-visible:border-[#0297DE] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0297DE]/20",
          "disabled:cursor-not-allowed disabled:bg-slate-50 disabled:opacity-60",
          "aria-invalid:border-rose-500 aria-invalid:ring-rose-500/20",
          className
        )}
        {...props}
      />
    );
  }
);
Textarea.displayName = "Textarea";