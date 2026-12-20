import { PublicNav } from "@/components/nav";
import { Footer } from "@/components/footer";
import { BackToTop } from "@/components/motion";

export default function PublicLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <PublicNav />
      <div className="flex-1">{children}</div>
      <Footer />
      <BackToTop />
    </div>
  );
}
