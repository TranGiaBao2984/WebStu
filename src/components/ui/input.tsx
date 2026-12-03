import * as React from "react";
import { cn } from "@/lib/utils";

export interface InputProps extends React.ComponentProps<"input"> {
  inputSize?: "default" | "sm";
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type = "text", inputSize = "default", ...props }, ref) => {
    return (
      <input
        ref={ref}
        type={type}
        className={cn(
          "flex w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 shadow-2xs tabular-nums transition-colors",
          "placeholder:text-slate-400",
          "file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-slate-700",
          "focus-visible:border-[#0297DE] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0297DE]/20",
          "disabled:cursor-not-allowed disabled:bg-slate-50 disabled:opacity-60",
          "aria-invalid:border-rose-500 aria-invalid:ring-rose-500/20",
          inputSize === "sm" ? "h-9 text-xs" : "h-10",
          className
        )}
        {...props}
      />
    );
  }
);
Input.displayName = "Input";