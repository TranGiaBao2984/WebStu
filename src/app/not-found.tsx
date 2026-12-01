import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { vi } from "@/i18n/vi";

export default function NotFoundPage() {
  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center p-6 text-center">
      <div className="max-w-md space-y-4 rounded-2xl border border-border bg-white p-6 shadow-2xs sm:p-8">
        <p className="font-mono text-xs font-bold uppercase tracking-wider text-[#0297DE]">
          {vi.notFound.badge}
        </p>
        <h1 className="text-xl font-bold tracking-tight text-foreground">
          {vi.notFound.title}
        </h1>
        <p className="text-sm text-muted-foreground">
          {vi.notFound.description}
        </p>
        <div className="pt-2">
          <Link
            href="/dashboard"
            className={cn(
              buttonVariants(),
              "h-10 rounded-xl bg-[#0297DE] px-5 font-semibold text-white hover:bg-[#0297DE]/90"
            )}
          >
            {vi.notFound.backHome}
          </Link>
        </div>
      </div>
    </div>
  );
}
