import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { BrandLogo } from "@/components/brand-logo";

interface FooterLinkItem {
  label: string;
  href?: string;
}

const NAVIGATION_LINKS: FooterLinkItem[] = [
  { label: "Home", href: "/" },
  { label: "About Us", href: "/about" },
  { label: "Features", href: "/features" },
  { label: "Pricing", href: "/pricing" },
  { label: "Blog", href: "/blog" },
  { label: "Contact Us", href: "/contact" },
];

const QUICK_LINKS: FooterLinkItem[] = [
  { label: "FAQ", href: "/faq" },
  { label: "Help & Support", href: "/help" },
  { label: "Privacy Policy", href: "/privacy" },
  { label: "Terms & Conditions", href: "/terms" },
  { label: "Cookie Policy", href: "/cookies" },
];

function FooterLinkList({ items }: { items: FooterLinkItem[] }) {
  return (
    <ul className="mt-4 space-y-2.5 text-sm">
      {items.map((item) => (
        <li key={item.label}>
          {item.href ? (
            <Link
              href={item.href}
              className="group inline-flex items-center gap-1.5 text-slate-400 transition-all duration-200 hover:translate-x-0.5 hover:text-white"
            >
              <span className="h-1 w-1 rounded-full bg-indigo-500/0 transition-colors duration-200 group-hover:bg-indigo-400" />
              <span className="relative">
                {item.label}
                <span className="absolute inset-x-0 -bottom-0.5 h-px origin-left scale-x-0 bg-indigo-400 transition-transform duration-200 group-hover:scale-x-100" />
              </span>
            </Link>
          ) : (
            <span
              aria-disabled="true"
              title="Page not yet available"
              className="inline-flex cursor-not-allowed items-center gap-2 text-slate-500"
            >
              <span>{item.label}</span>
              <span className="rounded-full border border-slate-800 bg-slate-900 px-2 py-0.5 text-[10px] font-medium tracking-wide text-slate-500">
                Soon
              </span>
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}

export function Footer() {
  return (
    <footer className="border-t border-slate-800/80 bg-slate-950 text-slate-300">
      <div className="mx-auto max-w-6xl px-5 pt-14 pb-10 sm:pt-16">
        <div className="grid grid-cols-1 gap-10 sm:grid-cols-2 md:grid-cols-12 md:gap-8">
          {/* Column 1 — Logo, About & Location Map */}
          <div className="sm:col-span-2 md:col-span-5">
            <Link href="/" className="group inline-flex items-center">
              <BrandLogo variant="dark" />
            </Link>
            <p className="mt-4 max-w-sm text-sm leading-6 text-slate-400">
              Smart Finance helps you manage your money, track income and
              expenses, organize budgets, and achieve your financial goals with
              confidence.
            </p>

            {/* Location Map Box */}
            <div className="relative mt-5 h-44 max-w-sm overflow-hidden rounded-xl border border-slate-800/80 bg-slate-900 shadow-md">
              <iframe
                title="Smart Finance Location — Zeal Aspiration Partner Asia Co.,ltd."
                src="https://www.google.com/maps?q=Zeal+Aspiration+Partner+Asia+Co.,ltd.&ll=13.3514544,103.8710974&z=16&output=embed"
                allowFullScreen
                loading="lazy"
                referrerPolicy="strict-origin-when-cross-origin"
                className="h-full w-full border-0"
              />
              <a
                href="https://maps.app.goo.gl/gRJrTc1cCB8twZbW8"
                target="_blank"
                rel="noopener noreferrer"
                className="absolute top-2.5 left-2.5 z-10 inline-flex items-center gap-1.5 rounded-md bg-white px-3 py-1.5 text-xs font-semibold text-blue-600 shadow-md ring-1 ring-slate-200/80 transition-colors hover:bg-slate-50 hover:text-blue-700"
              >
                <span>Maps</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>

          {/* Column 2 — Website Navigation */}
          <div className="md:col-span-3 md:col-start-6">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-white">
              Website Navigation
            </h2>
            <FooterLinkList items={NAVIGATION_LINKS} />
          </div>

          {/* Column 3 — Quick Links */}
          <div className="md:col-span-4 md:col-start-9">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-white">
              Quick Links
            </h2>
            <FooterLinkList items={QUICK_LINKS} />
          </div>
        </div>

        {/* Bottom Section — Copyright */}
        <div className="mt-12 flex flex-col items-center justify-between gap-3 border-t border-slate-800/80 pt-7 text-center text-xs text-slate-500 sm:flex-row sm:text-left">
          <p>© 2026 Smart Finance. All rights reserved.</p>
          <p className="text-slate-500">
            Personal finance clarity, built with security in mind.
          </p>
        </div>
      </div>
    </footer>
  );
}
