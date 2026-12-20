import { Wallet } from "lucide-react";

export function BrandLogo({
  variant = "light",
}: {
  variant?: "light" | "dark";
}) {
  return (
    <span className="inline-flex items-center gap-2.5 text-lg font-bold tracking-tight">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-sm transition-transform duration-300 group-hover:scale-105">
        <Wallet className="h-5 w-5" />
      </span>
      <span className={variant === "dark" ? "text-white" : "text-slate-900"}>
        Smart
        <span
          className={
            variant === "dark" ? "text-indigo-400" : "text-indigo-600"
          }
        >
          Finance
        </span>
      </span>
    </span>
  );
}
