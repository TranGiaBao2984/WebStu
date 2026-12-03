"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

interface DialogContextValue {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const DialogContext = React.createContext<DialogContextValue | null>(null);

const emptySubscribe = () => () => {};
function useIsMounted() {
  return React.useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
}

export interface DialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: React.ReactNode;
  description?: React.ReactNode;
  className?: string;
  contentClassName?: string;
  showCloseButton?: boolean;
  zIndexClass?: string;
  children: React.ReactNode;
}

export function Dialog({
  open,
  onOpenChange,
  title,
  description,
  className,
  contentClassName,
  showCloseButton = true,
  zIndexClass = "z-50",
  children,
}: DialogProps) {
  const childArray = React.Children.toArray(children);
  const usesComposableContent = childArray.some(
    (child) => React.isValidElement(child) && child.type === DialogContent
  );

  return (
    <DialogContext.Provider value={{ open, onOpenChange }}>
      {usesComposableContent ? (
        children
      ) : (
        <DialogContent
          className={className}
          showCloseButton={showCloseButton}
          zIndexClass={zIndexClass}
        >
          {(title || description) && (
            <DialogHeader>
              {title && <DialogTitle>{title}</DialogTitle>}
              {description && <DialogDescription>{description}</DialogDescription>}
            </DialogHeader>
          )}
          <div
            className={cn(
              "flex-1 overflow-y-auto px-5 py-4 sm:px-6",
              contentClassName
            )}
          >
            {children}
          </div>
        </DialogContent>
      )}
    </DialogContext.Provider>
  );
}

export interface DialogContentProps extends React.ComponentProps<"div"> {
  showCloseButton?: boolean;
  zIndexClass?: string;
}

export function DialogContent({
  className,
  children,
  showCloseButton = true,
  zIndexClass = "z-50",
  ...props
}: DialogContentProps) {
  const context = React.useContext(DialogContext);
  const mounted = useIsMounted();
  const open = context?.open ?? false;
  const onOpenChange = context?.onOpenChange;

  React.useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onOpenChange?.(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, onOpenChange]);

  if (!mounted || !open) return null;

  return createPortal(
    <div
      className={cn(
        "fixed inset-0 flex items-center justify-center p-4 sm:p-6",
        zIndexClass
      )}
      role="dialog"
      aria-modal="true"
    >
      <div
        aria-hidden="true"
        className="fixed inset-0 bg-slate-950/50 backdrop-blur-[2px] transition-opacity"
        onClick={() => onOpenChange?.(false)}
      />
      <div
        className={cn(
          "relative z-10 flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xl",
          className
        )}
        onClick={(event) => event.stopPropagation()}
        {...props}
      >
        {showCloseButton && (
          <button
            type="button"
            aria-label="Đóng hộp thoại"
            onClick={() => onOpenChange?.(false)}
            className="absolute top-4 right-4 z-10 inline-flex size-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0297DE]/30"
          >
            <X className="size-4" />
          </button>
        )}
        {children}
      </div>
    </div>,
    document.body
  );
}

export function DialogHeader({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "flex flex-col gap-1.5 border-b border-slate-100 px-5 py-4 pr-12 sm:px-6",
        className
      )}
      {...props}
    />
  );
}

export function DialogTitle({
  className,
  ...props
}: React.ComponentProps<"h2">) {
  return (
    <h2
      className={cn(
        "text-base leading-snug font-semibold tracking-tight text-slate-900",
        className
      )}
      {...props}
    />
  );
}

export function DialogDescription({
  className,
  ...props
}: React.ComponentProps<"p">) {
  return (
    <p className={cn("text-sm text-slate-500", className)} {...props} />
  );
}

export function DialogFooter({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 bg-slate-50/70 px-5 py-3.5 sm:px-6",
        className
      )}
      {...props}
    />
  );
}