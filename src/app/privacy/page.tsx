import Link from "next/link";
import { ShieldCheck, ArrowLeft } from "lucide-react";
import { vi } from "@/i18n/vi";

export const metadata = {
  title: vi.privacyPage.metaTitle,
  description: vi.privacyPage.metaDesc,
};

export default function PrivacyPolicyPage() {
  return (
    <div className="min-h-screen bg-background px-4 py-12 text-foreground sm:px-6">
      <div className="mx-auto max-w-3xl space-y-8">
        <div>
          <Link
            href="/customer"
            className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-[#0297DE] hover:underline"
          >
            <ArrowLeft className="h-4 w-4" />
            {vi.privacyPage.backToPortfolio}
          </Link>

          <div className="mb-2 flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent text-[#0297DE]">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-foreground">
                {vi.privacyPage.title}
              </h1>
              <p className="text-xs text-muted-foreground">
                {vi.privacyPage.subtitle}
              </p>
            </div>
          </div>
        </div>

        <div className="space-y-6 rounded-2xl border border-border bg-white p-6 text-sm leading-relaxed shadow-2xs sm:p-8">
          <section className="space-y-2">
            <h2 className="text-base font-bold text-foreground">{vi.privacyPage.section1Title}</h2>
            <p className="text-muted-foreground">
              {vi.privacyPage.section1BeforeStrong}
              <strong className="text-foreground">{vi.privacyPage.section1Strong}</strong>
              {vi.privacyPage.section1AfterStrong}
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-foreground">{vi.privacyPage.section2Title}</h2>
            <ul className="list-disc space-y-1.5 pl-5 text-muted-foreground">
              {vi.privacyPage.section2Items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-foreground">{vi.privacyPage.section3Title}</h2>
            <p className="text-muted-foreground">
              {vi.privacyPage.section3Body}
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-foreground">{vi.privacyPage.section4Title}</h2>
            <p className="text-muted-foreground">
              {vi.privacyPage.section4Body}
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
