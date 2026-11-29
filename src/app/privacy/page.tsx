import Link from "next/link";
import { ShieldCheck, ArrowLeft } from "lucide-react";
import { vi } from "@/i18n/vi";

export const metadata = {
  title: vi.privacyPage.metaTitle,
  description: vi.privacyPage.metaDesc,
};

export default function PrivacyPolicyPage() {
  return (
    <div className="min-h-screen bg-background text-foreground py-12 px-4 sm:px-6">
      <div className="max-w-3xl mx-auto space-y-8">
        <div>
          <Link
            href="/customer"
            className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground mb-6"
          >
            <ArrowLeft className="h-4 w-4" />
            {vi.privacyPage.backToPortfolio}
          </Link>

          <div className="flex items-center gap-3 mb-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight">
                {vi.privacyPage.title}
              </h1>
              <p className="text-xs text-muted-foreground">
                {vi.privacyPage.subtitle}
              </p>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border bg-card p-6 sm:p-8 space-y-6 text-sm leading-relaxed">
          <section className="space-y-2">
            <h2 className="text-base font-semibold">{vi.privacyPage.section1Title}</h2>
            <p className="text-muted-foreground">
              {vi.privacyPage.section1BeforeStrong}
              <strong>{vi.privacyPage.section1Strong}</strong>
              {vi.privacyPage.section1AfterStrong}
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold">{vi.privacyPage.section2Title}</h2>
            <ul className="list-disc pl-5 text-muted-foreground space-y-1">
              {vi.privacyPage.section2Items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold">{vi.privacyPage.section3Title}</h2>
            <p className="text-muted-foreground">
              {vi.privacyPage.section3Body}
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold">{vi.privacyPage.section4Title}</h2>
            <p className="text-muted-foreground">
              {vi.privacyPage.section4Body}
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}