import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

import { Brand } from "@/components/shared/brand";
import { FooterLight } from "@/components/shared/footer-light";
import { marketing } from "@/config/marketing";
import { siteConfig } from "@/config/site";

/** The foot of every marketing page: the name and what it is, three columns of links, and a closing line. */
export function SiteFooter() {
  return (
    <footer className="dark bg-mk-deep text-mk-on-deep @container relative isolate overflow-hidden">
      <FooterLight name={siteConfig.name} />
      <div className="relative mx-auto max-w-6xl px-4 pt-16 pb-24 sm:px-8 md:pt-24 md:pb-40">
        <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)]">
          <div className="grid content-start gap-4">
            <Brand markClassName="text-current" />
            <p className="text-mk-on-deep-soft max-w-sm text-lg leading-relaxed text-balance">
              {siteConfig.description}
            </p>
            <Link
              href="/sign-in"
              className="mt-2 inline-flex h-11 w-fit items-center gap-2 rounded-full bg-white px-5 font-semibold text-black transition-colors outline-none hover:bg-white/90 focus-visible:ring-2 focus-visible:ring-white/60 focus-visible:ring-offset-2 focus-visible:ring-offset-black"
            >
              Start free <ArrowUpRight className="size-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="grid grid-cols-2 gap-x-6 gap-y-10 sm:grid-cols-3 [&>nav:last-child]:max-sm:col-span-2">
            {marketing.footer.columns.map((column) => (
              <nav key={column.title} aria-label={column.title} className="grid content-start gap-3">
                <h2 className="font-sans text-xs font-semibold tracking-[0.14em] text-white/55 uppercase">
                  {column.title}
                </h2>
                <ul className="grid gap-2.5">
                  {column.links.map((link) => (
                    <li key={link.href}>
                      <Link
                        href={link.href}
                        className="text-mk-on-deep-soft hover:text-mk-on-deep rounded-sm underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-white/60"
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
            ))}
          </div>
        </div>

        <div className="border-mk-deep-line mt-12 flex flex-wrap items-center justify-between gap-4 border-t pt-6 text-sm">
          <p className="text-mk-on-deep-soft">
            © {new Date().getFullYear()} {siteConfig.name}. All rights reserved.
          </p>
          <a
            href="#main"
            className="text-mk-on-deep-soft hover:text-mk-on-deep rounded-sm underline underline-offset-4 outline-none focus-visible:ring-2 focus-visible:ring-white/60"
          >
            Back to top
          </a>
        </div>
      </div>
    </footer>
  );
}
