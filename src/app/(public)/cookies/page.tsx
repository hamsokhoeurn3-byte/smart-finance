import type { Metadata } from "next";
import Link from "next/link";
import { Cookie } from "lucide-react";
import { Reveal } from "@/components/motion";

export const metadata: Metadata = {
  title: "Cookie Policy — Smart Finance",
  description:
    "How Smart Finance uses essential authentication cookies and how you can manage your browser cookie preferences.",
};

export default function CookiePolicyPage() {
  return (
    <main className="mx-auto max-w-4xl px-5 py-16">
      <Reveal>
        <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200/80 bg-indigo-50 px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-indigo-700">
          <Cookie className="h-3.5 w-3.5" />
          Cookie Transparency
        </div>
        <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-slate-950 sm:text-4xl">
          Cookie Policy
        </h1>
        <p className="mt-2 text-sm text-slate-500">
          Last updated: December 20, 2026
        </p>
        <p className="mt-4 text-base leading-7 text-slate-600">
          Smart Finance uses a minimal, privacy-first cookie setup designed
          strictly to keep your account signed in and secure.
        </p>
      </Reveal>

      <div className="mt-10 space-y-6">
        <section className="rounded-2xl border border-slate-200/80 bg-white p-7 shadow-xs">
          <h2 className="text-lg font-bold text-slate-950">
            1. What Cookies We Use
          </h2>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[540px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase tracking-wider text-slate-500">
                  <th className="py-2.5 pr-4 font-semibold">Cookie Name</th>
                  <th className="py-2.5 pr-4 font-semibold">Type</th>
                  <th className="py-2.5 font-semibold">Purpose</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-600">
                <tr>
                  <td className="py-3 pr-4 font-mono text-xs font-semibold text-slate-900">
                    sf_session
                  </td>
                  <td className="py-3 pr-4">
                    <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                      Strictly Necessary
                    </span>
                  </td>
                  <td className="py-3 leading-6">
                    HTTP-only signed JWT token that authenticates your session
                    and protects your dashboard, financial data, and
                    subscription access. Cannot be read by client-side scripts.
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200/80 bg-white p-7 shadow-xs">
          <h2 className="text-lg font-bold text-slate-950">
            2. No Third-Party Advertising Trackers
          </h2>
          <p className="mt-3 text-sm leading-6 text-slate-600">
            Smart Finance does not deploy third-party advertising pixels,
            cross-site behavioral tracking cookies, or data-broker scripts.
          </p>
        </section>

        <section className="rounded-2xl border border-slate-200/80 bg-white p-7 shadow-xs">
          <h2 className="text-lg font-bold text-slate-950">
            3. Managing Cookies
          </h2>
          <p className="mt-3 text-sm leading-6 text-slate-600">
            You can clear or block cookies through your browser settings at any
            time, or sign out of Smart Finance to immediately clear your{" "}
            <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs text-slate-800">
              sf_session
            </code>{" "}
            cookie. Please note that disabling strictly necessary cookies will
            prevent you from staying signed in to your dashboard.
          </p>
          <p className="mt-3 text-sm leading-6 text-slate-600">
            See also our{" "}
            <Link href="/privacy" className="font-semibold text-indigo-600 hover:underline">
              Privacy Policy
            </Link>{" "}
            and{" "}
            <Link href="/terms" className="font-semibold text-indigo-600 hover:underline">
              Terms &amp; Conditions
            </Link>
            .
          </p>
        </section>
      </div>
    </main>
  );
}
