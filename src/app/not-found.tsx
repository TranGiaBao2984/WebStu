import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { vi } from "@/i18n/vi";

export default function NotFoundPage() {
  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center p-6 text-center">
      <div className="max-w-md space-y-4 rounded-2xl border bg-card p-6 shadow-sm">
        <p className="font-mono text-xs font-semibold uppercase tracking-wider text-primary">
          {vi.notFound.badge}
        </p>
        <h1 className="text-xl font-bold tracking-tight">
          {vi.notFound.title}
        </h1>
        <p className="text-sm text-muted-foreground">
          {vi.notFound.description}
        </p>
        <div className="pt-2">
          <Link href="/dashboard" className={buttonVariants()}>
            {vi.notFound.backHome}
          </Link>
        </div>
      </div>
    </div>
  );
}