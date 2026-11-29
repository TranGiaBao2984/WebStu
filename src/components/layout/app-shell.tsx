"use client";

import { Suspense, use, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutGrid,
  Compass,
  UsersRound,
  Sparkles,
  LogOut,
  Camera,
  Menu,
  X,
  ChevronDown,
  CalendarCheck,
  Images,
  Wallet,
  Plus,
} from "lucide-react";
import { vi } from "@/i18n/vi";
import { logoutAction } from "@/features/auth/actions";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const TOP_ITEMS = [
  { href: "/dashboard", label: vi.appShell.navTop.dashboard, icon: LayoutGrid },
  { href: "/bookings/schedule", label: vi.appShell.navTop.schedule, icon: Compass },
] as const;

const NAV_GROUPS = [
  {
    key: "customers",
    title: vi.appShell.navGroups.customersTitle,
    icon: UsersRound,
    items: [
      { href: "/bookings", label: vi.appShell.navGroups.bookings },
      { href: "/albums", label: vi.appShell.navGroups.albums },
      { href: "/clients", label: vi.appShell.navGroups.clients },
    ],
  },
  {
    key: "profile",
    title: vi.appShell.navGroups.profileTitle,
    icon: Sparkles,
    items: [
      { href: "/settings", label: vi.appShell.navGroups.settings },
      { href: "/portfolio", label: vi.appShell.navGroups.portfolio },
    ],
  },
] as const;

const BOTTOM_ITEMS = [
  { href: "/finance", label: vi.appShell.navBottom.finance, icon: Wallet },
] as const;

function ResolvedStudioName({
  promise,
  className,
}: {
  promise: Promise<string>;
  className: string;
}) {
  const name = use(promise);
  return <span className={className}>{name}</span>;
}

function StudioNameText({
  studioNamePromise,
  className,
}: {
  studioNamePromise: Promise<string>;
  className: string;
}) {
  return (
    <Suspense fallback={<span className={className}>{vi.common.appName}</span>}>
      <ResolvedStudioName promise={studioNamePromise} className={className} />
    </Suspense>
  );
}

export function AppShell({
  studioNamePromise,
  children,
}: {
  studioNamePromise: Promise<string>;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    customers: true,
    profile: true,
  });

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileMenuOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileMenuOpen]);

  const toggleGroup = (key: string) => {
    setOpenGroups((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const isActive = (href: string) => {
    if (href === "/bookings") {
      return (
        pathname === "/bookings" ||
        (pathname.startsWith("/bookings/") &&
          !pathname.startsWith("/bookings/schedule"))
      );
    }
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const navLinkClass = (active: boolean) =>
    cn(
      "group flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
      active
        ? "bg-accent text-accent-foreground font-semibold"
        : "font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
    );

  const renderNavSections = (onNavigate?: () => void) => (
    <div className="space-y-1">
      {TOP_ITEMS.map((item) => {
        const Icon = item.icon;
        const active = isActive(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            prefetch={true}
            aria-current={active ? "page" : undefined}
            onClick={onNavigate}
            className={navLinkClass(active)}
          >
            <Icon
              className={cn(
                "h-4 w-4 shrink-0 transition-colors",
                active
                  ? "text-primary"
                  : "text-muted-foreground group-hover:text-foreground"
              )}
            />
            <span>{item.label}</span>
          </Link>
        );
      })}

      <div className="my-2 border-t border-border/60" />

      {NAV_GROUPS.map((group) => {
        const GroupIcon = group.icon;
        const isOpen = Boolean(openGroups[group.key]);
        const groupHasActive = group.items.some((sub) => isActive(sub.href));

        return (
          <div key={group.key} className="space-y-1 pt-0.5">
            <button
              type="button"
              onClick={() => toggleGroup(group.key)}
              aria-expanded={isOpen}
              className={cn(
                "group flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                groupHasActive && !isOpen
                  ? "bg-accent/70 text-accent-foreground font-semibold"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              )}
            >
              <span className="flex items-center gap-3">
                <GroupIcon
                  className={cn(
                    "h-4 w-4 shrink-0 transition-colors",
                    groupHasActive
                      ? "text-primary"
                      : "text-muted-foreground group-hover:text-foreground"
                  )}
                />
                <span>{group.title}</span>
              </span>
              <ChevronDown
                className={cn(
                  "h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform duration-200",
                  isOpen && "rotate-180 text-foreground"
                )}
              />
            </button>

            {isOpen && (
              <div className="ml-4 space-y-0.5 border-l border-border pl-3 pt-0.5">
                {group.items.map((sub) => {
                  const active = isActive(sub.href);
                  return (
                    <Link
                      key={sub.href}
                      href={sub.href}
                      prefetch={true}
                      aria-current={active ? "page" : undefined}
                      onClick={onNavigate}
                      className={cn(
                        "block rounded-lg px-3 py-1.5 text-sm transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        active
                          ? "bg-accent text-accent-foreground font-semibold"
                          : "text-muted-foreground hover:bg-muted hover:text-foreground"
                      )}
                    >
                      {sub.label}
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}

      <div className="my-2 border-t border-border/60" />

      {BOTTOM_ITEMS.map((item) => {
        const Icon = item.icon;
        const active = isActive(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            prefetch={true}
            aria-current={active ? "page" : undefined}
            onClick={onNavigate}
            className={navLinkClass(active)}
          >
            <Icon
              className={cn(
                "h-4 w-4 shrink-0 transition-colors",
                active
                  ? "text-primary"
                  : "text-muted-foreground group-hover:text-foreground"
              )}
            />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </div>
  );

  return (
    <div className="flex min-h-screen bg-background text-foreground print:block print:bg-white">
      {/* Sidebar cố định trên Laptop / Desktop (>= 1024px) */}
      <aside className="hidden w-64 shrink-0 border-r border-border bg-card lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col print:hidden">
        <div className="flex h-16 items-center gap-3 border-b border-border/70 px-5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-xs">
            <Camera className="h-4.5 w-4.5" />
          </div>
          <div className="min-w-0">
            <StudioNameText
              studioNamePromise={studioNamePromise}
              className="block truncate text-base font-bold tracking-tight text-foreground"
            />
            <span className="block text-[11px] font-medium text-muted-foreground">
              Studio Workspace
            </span>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4">
          {renderNavSections()}
        </nav>

        <div className="border-t border-border p-3">
          <form action={logoutAction}>
            <Button
              type="submit"
              variant="ghost"
              className="w-full justify-start gap-3 rounded-lg px-3 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
            >
              <LogOut className="h-4 w-4 shrink-0" />
              <span>{vi.common.logout}</span>
            </Button>
          </form>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Header trên Điện thoại & iPad (< 1024px) */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-border bg-card/90 px-4 backdrop-blur-md lg:hidden print:hidden">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label={vi.appShell.openMenuAria}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border bg-background text-foreground hover:bg-muted cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Menu className="h-4.5 w-4.5" />
            </button>
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <Camera className="h-4 w-4" />
            </div>
            <StudioNameText
              studioNamePromise={studioNamePromise}
              className="truncate text-sm font-bold text-foreground sm:text-base"
            />
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/bookings/new"
              className={cn(
                buttonVariants({ size: "sm" }),
                "h-8 rounded-lg px-3 text-xs font-medium shadow-2xs"
              )}
            >
              <Plus className="mr-1 h-3.5 w-3.5" />
              {vi.appShell.quickBook}
            </Link>
            <form action={logoutAction}>
              <Button
                type="submit"
                size="icon"
                variant="ghost"
                className="h-8 w-8 text-muted-foreground hover:text-destructive"
              >
                <LogOut className="h-4 w-4" />
              </Button>
            </form>
          </div>
        </header>

        {/* Thanh topbar tinh gọn trên Desktop (>= 1024px) */}
        <header className="sticky top-0 z-20 hidden h-16 items-center justify-between border-b border-border bg-card/85 px-8 backdrop-blur-md lg:flex print:hidden">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-foreground">
              {vi.appShell.welcomeTitle}
            </p>
            <p className="text-xs text-muted-foreground">
              {vi.appShell.welcomeSubtitle}
            </p>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/bookings/new"
              className={cn(
                buttonVariants({ size: "sm" }),
                "h-9 rounded-lg px-3.5 font-medium shadow-2xs"
              )}
            >
              <Plus className="mr-1.5 h-4 w-4" />
              {vi.bookings.newBooking}
            </Link>

            <Link
              href="/settings"
              className="flex items-center gap-2.5 rounded-lg border border-border bg-background py-1.5 pl-2 pr-3 text-xs font-semibold text-foreground transition-colors hover:border-input hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="flex h-6 w-6 items-center justify-center rounded-md bg-primary/10 text-primary">
                <Camera className="h-3.5 w-3.5" />
              </span>
              <StudioNameText
                studioNamePromise={studioNamePromise}
                className="max-w-36 truncate"
              />
            </Link>
          </div>
        </header>

        {/* Ngăn kéo Menu đầy đủ cho Điện thoại & iPad */}
        {mobileMenuOpen && (
          <div
            onClick={() => setMobileMenuOpen(false)}
            className="fixed inset-0 z-50 bg-slate-950/40 backdrop-blur-xs lg:hidden print:hidden"
          >
            <aside
              onClick={(e) => e.stopPropagation()}
              className="flex h-full w-72 max-w-[82vw] flex-col border-r border-border bg-card shadow-xl"
            >
              <div className="flex h-14 items-center justify-between border-b border-border px-4">
                <div className="flex min-w-0 items-center gap-2.5">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                    <Camera className="h-4 w-4" />
                  </div>
                  <StudioNameText
                    studioNamePromise={studioNamePromise}
                    className="truncate text-sm font-bold text-foreground"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label={vi.appShell.closeMenuAria}
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <nav className="flex-1 overflow-y-auto p-3">
                {renderNavSections(() => setMobileMenuOpen(false))}
              </nav>

              <div className="border-t border-border p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
                <form action={logoutAction}>
                  <Button
                    type="submit"
                    variant="ghost"
                    className="w-full justify-start gap-3 rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                  >
                    <LogOut className="h-4 w-4" />
                    <span>{vi.common.logout}</span>
                  </Button>
                </form>
              </div>
            </aside>
          </div>
        )}

        <main className="flex-1 min-w-0 pb-22 md:pb-8 print:pb-0">
          <div className="mx-auto max-w-7xl p-4 sm:p-6 lg:p-8 print:p-0">
            {children}
          </div>
        </main>

        {/* Thanh điều hướng nhanh dưới đáy trên Điện thoại (< 768px) */}
        <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-border bg-card/95 backdrop-blur-md pt-1.5 pb-[calc(0.375rem+env(safe-area-inset-bottom))] md:hidden print:hidden">
          {[
            { href: "/dashboard", label: vi.appShell.bottomNav.dashboard, icon: LayoutGrid },
            { href: "/bookings", label: vi.appShell.bottomNav.bookings, icon: CalendarCheck },
            { href: "/albums", label: vi.appShell.bottomNav.albums, icon: Images },
            { href: "/finance", label: vi.appShell.bottomNav.finance, icon: Wallet },
          ].map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch={true}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex flex-col items-center justify-center gap-1 px-1 py-1 text-[10px]",
                  active
                    ? "font-semibold text-primary"
                    : "font-medium text-muted-foreground hover:text-foreground"
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="max-w-full truncate">{item.label}</span>
              </Link>
            );
          })}

          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className="flex flex-col items-center justify-center gap-1 px-1 py-1 text-[10px] font-medium text-muted-foreground hover:text-foreground cursor-pointer"
          >
            <Menu className="h-4 w-4 shrink-0" />
            <span>{vi.appShell.bottomNav.more}</span>
          </button>
        </nav>
      </div>
    </div>
  );
}