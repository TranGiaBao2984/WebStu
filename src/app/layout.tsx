import localFont from "next/font/local";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import type { Metadata } from "next";
import "./globals.css";
import { vi } from "@/i18n/vi";
import { ToastProvider } from "@/components/ui/toast";
import { ConfirmProvider } from "@/components/ui/confirm-dialog";


const appFont = localFont({
  src: [
    { path: "../../static/PlusJakartaSans-ExtraLightItalic.ttf", weight: "200", style: "italic" },
    { path: "../../static/PlusJakartaSans-ExtraLight.ttf", weight: "200", style: "normal" },
    { path: "../../static/PlusJakartaSans-LightItalic.ttf", weight: "300", style: "italic" },
    { path: "../../static/PlusJakartaSans-Light.ttf", weight: "300", style: "normal" },
    { path: "../../static/PlusJakartaSans-Italic.ttf", weight: "400", style: "italic" },
    { path: "../../static/PlusJakartaSans-Regular.ttf", weight: "400", style: "normal" },
    { path: "../../static/PlusJakartaSans-MediumItalic.ttf", weight: "500", style: "italic" },
    { path: "../../static/PlusJakartaSans-Medium.ttf", weight: "500", style: "normal" },
    { path: "../../static/PlusJakartaSans-SemiBoldItalic.ttf", weight: "600", style: "italic" },
    { path: "../../static/PlusJakartaSans-SemiBold.ttf", weight: "600", style: "normal" },
    { path: "../../static/PlusJakartaSans-BoldItalic.ttf", weight: "700", style: "italic" },
    { path: "../../static/PlusJakartaSans-Bold.ttf", weight: "700", style: "normal" },
    { path: "../../static/PlusJakartaSans-ExtraBoldItalic.ttf", weight: "800", style: "italic" },
    { path: "../../static/PlusJakartaSans-ExtraBold.ttf", weight: "800", style: "normal" },
  ],
  variable: "--font-app",
  display: "swap",
});

export const metadata: Metadata = {
  title: vi.common.appName,
  description: vi.auth.subtitle,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi" className={appFont.variable}>
      <head>
        {process.env.NEXT_PUBLIC_SUPABASE_URL && (
          <>
            <link
              rel="preconnect"
              href={process.env.NEXT_PUBLIC_SUPABASE_URL}
              crossOrigin="anonymous"
            />
            <link rel="dns-prefetch" href={process.env.NEXT_PUBLIC_SUPABASE_URL} />
          </>
        )}
      </head>
      <body className={`${appFont.className} min-h-screen bg-background text-foreground antialiased`}>
        <ToastProvider>
          <ConfirmProvider>{children}</ConfirmProvider>
        </ToastProvider>
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}