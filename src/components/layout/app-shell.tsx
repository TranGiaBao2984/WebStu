"use client";

import { Suspense, use, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutGrid,
  Compass,
  UsersRound,
  Sparkles,
  Wallet,
  LogOut,
  Camera,
  Menu,
  X,
  ChevronDown,
  CalendarCheck,
  Images,
  Plus,
} from "lucide-react";
import { vi } from "@/i18n/vi";
import { logoutAction } from "@/features/auth/actions";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const TOP_ITEMS = [
  { href: "/dashboard", label: "Tổng quan", icon: LayoutGrid },
  { href: "/bookings/schedule", label: "Lịch làm việc", icon: Compass },
] as const;

const NAV_GROUPS = [
  {
    key: "customers",
    title: "Khách hàng",
    icon: UsersRound,
    items: [
      { href: "/bookings", label: "Quản lý đặt lịch" },
      { href: "/albums", label: "Album ảnh" },
      { href: "/clients", label: "Data khách hàng" },
    ],
  },
  {
    key: "profile",
    title: "Profile",
    icon: Sparkles,
    items: [
      { href: "/settings", label: "Giao diện website" },
      { href: "/portfolio", label: "Album mẫu" },
    ],
  },
] as const;

const BOTTOM_ITEMS = [
  { href: "/finance", label: "Tài chính", icon: Wallet },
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

  const renderNavSections = (onNavigate?: () => void) => (
    <div className="space-y-1.5">
      {TOP_ITEMS.map((item) => {
        const Icon = item.icon;
        const active = isActive(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            prefetch={true}
            onClick={onNavigate}
            className={cn(
              "flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all",
              active
                ? "bg-[#0297DE] text-white shadow-sm shadow-[#0297DE]/25"
                : "text-slate-600 hover:bg-[#0297DE]/8 hover:text-[#0297DE]"
            )}
          >
            <Icon
              className={cn(
                "h-4 w-4 shrink-0",
                active ? "text-white" : "text-[#0297DE]"
              )}
            />
            <span>{item.label}</span>
          </Link>
        );
      })}

      {NAV_GROUPS.map((group) => {
        const GroupIcon = group.icon;
        const isOpen = Boolean(openGroups[group.key]);
        const groupHasActive = group.items.some((sub) => isActive(sub.href));

        return (
          <div key={group.key} className="space-y-1 pt-1">
            <button
              type="button"
              onClick={() => toggleGroup(group.key)}
              aria-expanded={isOpen}
              className={cn(
                "flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors cursor-pointer",
                groupHasActive && !isOpen
                  ? "bg-[#0297DE]/10 text-[#0297DE] font-semibold"
                  : "text-slate-600 hover:bg-[#0297DE]/8 hover:text-[#0297DE]"
              )}
            >
              <span className="flex items-center gap-3">
                <GroupIcon
                  className={cn(
                    "h-4 w-4 shrink-0",
                    group.key === "profile" ? "text-[#D03995]" : "text-[#0297DE]"
                  )}
                />
                <span>{group.title}</span>
              </span>
              <ChevronDown
                className={cn(
                  "h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200",
                  isOpen && "rotate-180 text-[#0297DE]"
                )}
              />
            </button>

            {isOpen && (
              <div className="space-y-1 pl-7 pt-0.5">
                {group.items.map((sub) => {
                  const active = isActive(sub.href);
                  return (
                    <Link
                      key={sub.href}
                      href={sub.href}
                      prefetch={true}
                      onClick={onNavigate}
                      className={cn(
                        "block rounded-xl px-3.5 py-2 text-sm transition-all",
                        active
                          ? "bg-[#0297DE] text-white font-medium shadow-sm shadow-[#0297DE]/20"
                          : "text-slate-600 hover:bg-[#0297DE]/8 hover:text-[#0297DE]"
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

      <div className="pt-1">
        {BOTTOM_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = isActive(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              prefetch={true}
              onClick={onNavigate}
              className={cn(
                "flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all",
                active
                  ? "bg-[#0297DE] text-white shadow-sm shadow-[#0297DE]/25"
                  : "text-slate-600 hover:bg-[#0297DE]/8 hover:text-[#0297DE]"
              )}
            >
              <Icon
                className={cn(
                  "h-4 w-4 shrink-0",
                  active ? "text-white" : "text-[#0297DE]"
                )}
              />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen lg:p-4 print:p-0">
      <div className="mx-auto flex min-h-screen max-w-[1440px] flex-col bg-[#f7fbfe]/95 lg:min-h-[calc(100vh-2rem)] lg:flex-row lg:overflow-hidden lg:rounded-3xl lg:border lg:border-white lg:shadow-[0_20px_50px_-15px_rgba(2,151,222,0.14)] print:block print:rounded-none print:border-none print:bg-white print:shadow-none">
        {/* Sidebar cố định trên Laptop / Desktop (>= 1024px) */}
        <aside className="hidden w-64 shrink-0 border-r border-[#e1f0fa] bg-white lg:flex lg:flex-col print:hidden">
          <div className="flex h-20 items-center gap-3 px-6">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#0297DE] to-[#D03995] text-white shadow-sm shadow-[#0297DE]/25">
              <Camera className="h-5 w-5" />
            </div>
            <StudioNameText
              studioNamePromise={studioNamePromise}
              className="truncate text-lg font-bold tracking-tight text-slate-800"
            />
          </div>

          <nav className="flex-1 overflow-y-auto px-4 py-2">
            {renderNavSections()}
          </nav>

          <div className="border-t border-[#e1f0fa] p-4">
            <form action={logoutAction}>
              <Button
                type="submit"
                variant="ghost"
                className="w-full justify-start gap-3 rounded-xl text-slate-500 hover:bg-rose-50 hover:text-destructive"
              >
                <LogOut className="h-4 w-4" />
                <span>{vi.common.logout}</span>
              </Button>
            </form>
          </div>
        </aside>

        {/* Header trên Điện thoại & iPad (< 1024px) */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-[#e1f0fa] bg-white/95 px-4 backdrop-blur lg:hidden print:hidden">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Mở menu điều hướng"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#d8ebf8] bg-[#f4f9fd] text-slate-700 hover:bg-[#e6f5fd] cursor-pointer"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-[#0297DE] to-[#D03995] text-white">
              <Camera className="h-4 w-4" />
            </div>
            <StudioNameText
              studioNamePromise={studioNamePromise}
              className="truncate font-bold text-slate-800 text-sm sm:text-base"
            />
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/bookings/new"
              className={cn(
                buttonVariants({ size: "sm" }),
                "h-8 rounded-lg bg-[#0297DE] px-2.5 text-xs text-white hover:bg-[#0281be]"
              )}
            >
              <Plus className="mr-1 h-3.5 w-3.5" />
              Đặt lịch
            </Link>
            <form action={logoutAction}>
              <Button type="submit" size="icon" variant="ghost" className="h-8 w-8 text-slate-500">
                <LogOut className="h-4 w-4" />
              </Button>
            </form>
          </div>
        </header>

        {/* Ngăn kéo Menu đầy đủ cho Điện thoại & iPad */}
        {mobileMenuOpen && (
          <div
            onClick={() => setMobileMenuOpen(false)}
            className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-xs lg:hidden print:hidden"
          >
            <aside
              onClick={(e) => e.stopPropagation()}
              className="flex h-full w-72 max-w-[82vw] flex-col bg-white shadow-2xl border-r border-[#e1f0fa]"
            >
              <div className="flex h-14 items-center justify-between border-b border-[#e1f0fa] px-4">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-[#0297DE] to-[#D03995] text-white">
                    <Camera className="h-4 w-4" />
                  </div>
                  <StudioNameText
                    studioNamePromise={studioNamePromise}
                    className="truncate font-bold text-slate-800 text-sm"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Đóng menu"
                  className="flex h-8 w-8 items-center justify-center rounded-lg hover:bg-[#e6f5fd] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <nav className="flex-1 overflow-y-auto p-3">
                {renderNavSections(() => setMobileMenuOpen(false))}
              </nav>

              <div className="border-t border-[#e1f0fa] p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
                <form action={logoutAction}>
                  <Button
                    type="submit"
                    variant="ghost"
                    className="w-full justify-start gap-3 text-slate-500 hover:text-destructive"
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
          {/* Thanh topbar trên Desktop */}
          <div className="hidden h-20 items-center justify-between border-b border-[#e1f0fa] bg-white/80 px-8 backdrop-blur-xs lg:flex print:hidden">
            <div className="flex items-center gap-3">
              <span className="h-2.5 w-2.5 rounded-full bg-[#D03995]" />
              <div>
                <p className="text-xs font-semibold text-slate-800">
                  Chào mừng trở lại Studio
                </p>
                <p className="text-xs text-slate-500">
                  Quản lý lịch chụp, bàn giao album & doanh thu
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <Link
                href="/bookings/new"
                className={cn(
                  buttonVariants({ size: "sm" }),
                  "rounded-xl bg-[#0297DE] px-4 text-white shadow-sm shadow-[#0297DE]/25 hover:bg-[#0281be]"
                )}
              >
                <Plus className="mr-1.5 h-4 w-4" />
                {vi.bookings.newBooking}
              </Link>
              <Link
                href="/settings"
                className="flex items-center gap-2.5 rounded-full border border-[#d8ebf8] bg-white py-1 pl-1.5 pr-3.5 text-xs font-semibold text-slate-700 shadow-2xs transition-colors hover:border-[#0297DE]"
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-[#0297DE] to-[#D03995] text-white">
                  <Camera className="h-3.5 w-3.5" />
                </span>
                <StudioNameText
                  studioNamePromise={studioNamePromise}
                  className="max-w-36 truncate"
                />
              </Link>
            </div>
          </div>

          <div className="mx-auto max-w-7xl p-3.5 sm:p-5 lg:p-7 print:p-0">{children}</div>
        </main>

        {/* Thanh điều hướng nhanh dưới đáy trên Điện thoại (< 768px) */}
        <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-[#e1f0fa] bg-white/95 backdrop-blur pt-1.5 pb-[calc(0.375rem+env(safe-area-inset-bottom))] md:hidden print:hidden">
          {[
            { href: "/dashboard", label: "Tổng quan", icon: LayoutGrid },
            { href: "/bookings", label: "Đặt lịch", icon: CalendarCheck },
            { href: "/albums", label: "Album ảnh", icon: Images },
            { href: "/finance", label: "Tài chính", icon: Wallet },
          ].map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch={true}
                className={cn(
                  "flex flex-col items-center justify-center gap-1 py-1 px-1 text-[10px] font-medium",
                  active ? "text-[#0297DE] font-semibold" : "text-slate-500"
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
            className="flex flex-col items-center justify-center gap-1 py-1 px-1 text-[10px] font-medium text-slate-500 hover:text-[#0297DE] cursor-pointer"
          >
            <Menu className="h-4 w-4 shrink-0" />
            <span>Thêm</span>
          </button>
        </nav>
      </div>
    </div>
  );
}