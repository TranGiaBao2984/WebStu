import * as React from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

export interface SelectProps extends React.ComponentProps<"select"> {
  selectSize?: "default" | "sm";
  wrapperClassName?: string;
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ className, wrapperClassName, selectSize = "default", children, ...props }, ref) => {
    return (
      <div className={cn("relative inline-flex w-full items-center", wrapperClassName)}>
        <select
          ref={ref}
          className={cn(
            "w-full appearance-none rounded-xl border border-slate-200 bg-white pr-9 pl-3.5 text-sm text-slate-900 shadow-2xs tabular-nums transition-colors",
            "focus-visible:border-[#0297DE] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0297DE]/20",
            "disabled:cursor-not-allowed disabled:bg-slate-50 disabled:opacity-60",
            "aria-invalid:border-rose-500 aria-invalid:ring-rose-500/20",
            selectSize === "sm" ? "h-9 text-xs" : "h-10",
            className
          )}
          {...props}
        >
          {children}
        </select>
        <ChevronDown
          aria-hidden="true"
          className="pointer-events-none absolute right-3 size-4 text-slate-400"
        />
      </div>
    );
  }
);
Select.displayName = "Select";