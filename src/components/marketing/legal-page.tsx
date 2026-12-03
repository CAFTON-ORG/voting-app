import type { ReactNode } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";

/** Shared shell for long-form text pages (privacy, terms): the title over a rule, then the text. */
export function LegalPage({ title, updated, children }: { title: string; updated: string; children: ReactNode }) {
  return (
    <>
      <section className="bg-mk-paper-2 border-mk-line border-b">
        <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 md:py-16">
          <nav aria-label="Breadcrumb" className="text-mk-ink-soft mb-8 flex items-center gap-1.5 text-sm">
            <Link href="/" className="hover:text-mk-ink transition-colors">
              Home
            </Link>
            <ChevronRight className="size-3.5 opacity-60" aria-hidden="true" />
            <span aria-current="page" className="text-mk-ink font-semibold">
              {title}
            </span>
          </nav>
          <h1 className="text-4xl text-balance sm:text-5xl">{title}</h1>
          <p className="text-mk-ink-soft mt-3 text-sm">Last updated {updated}</p>
        </div>
      </section>
      <article className="mx-auto max-w-3xl px-4 py-12 sm:px-6 md:py-16">
        <div className="[&_p]:text-mk-ink-soft [&_li]:text-mk-ink-soft flex flex-col gap-6 [&_h2]:mt-4 [&_h2]:text-xl [&_h2]:font-semibold [&_li]:leading-relaxed [&_p]:leading-relaxed [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-6">
          {children}
        </div>
      </article>
    </>
  );
}
