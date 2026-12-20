import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { AdminSubNav } from "@/components/admin/admin-subnav";

export default async function AdminLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const user = await getCurrentUser();
  if (!user || user.status !== "ACTIVE" || user.role !== "ADMIN") {
    redirect("/dashboard");
  }

  return (
    <div>
      <AdminSubNav adminName={user.name} adminEmail={user.email} />
      {children}
    </div>
  );
}
