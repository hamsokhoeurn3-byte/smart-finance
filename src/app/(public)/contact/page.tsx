import Link from "next/link";
import { ArrowLeft, Mail, ShieldCheck, BookOpen } from "lucide-react";
import { Reveal } from "@/components/motion";
import { ContactForm } from "@/components/contact-form";

export default function ContactPage() {
  return (
    <main className="mx-auto max-w-5xl px-5 py-16">
        <Reveal>
          <p className="text-xs font-bold uppercase tracking-widest text-indigo-600">
            Contact
          </p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-950 sm:text-4xl">
            Get in touch with us
          </h1>
          <p className="mt-3 max-w-xl text-base text-slate-600 leading-relaxed">
            Have questions or feedback? Send us a message and we&rsquo;ll be
            happy to help.
          </p>
        </Reveal>

        <div className="mt-10 grid gap-8 md:grid-cols-2 md:items-start">
          <Reveal delay={80}>
            <div className="space-y-4">
              <div className="flex items-start gap-3.5 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                  <Mail className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="text-sm font-bold text-slate-900">Email</h2>
                  <p className="mt-1 text-sm text-slate-600">
                    hamsokhoeurn3@gmail.com
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3.5 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
                  <BookOpen className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="text-sm font-bold text-slate-900">
                    Documentation
                  </h2>
                  <p className="mt-1 text-sm text-slate-600">
                    Check the project README for MySQL, Prisma, and phpMyAdmin
                    setup steps.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3.5 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                  <ShieldCheck className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="text-sm font-bold text-slate-900">
                    Security notice
                  </h2>
                  <p className="mt-1 text-sm text-slate-600">
                    For your safety, do not share bank login credentials or
                    payment-card data.
                  </p>
                </div>
              </div>
            </div>
          </Reveal>

          <Reveal delay={140}>
            <ContactForm />
          </Reveal>
        </div>

        <div className="mt-12 flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 pt-8 text-sm font-semibold">
          <Link
            href="/pricing"
            className="inline-flex items-center gap-1.5 text-slate-600 transition-colors hover:text-indigo-600"
          >
            <ArrowLeft className="h-4 w-4" /> Previous: Pricing
          </Link>
          <Link
            href="/"
            className="text-indigo-600 transition-colors hover:text-indigo-700"
          >
            Back to home
          </Link>
        </div>
      </main>
  );
}
