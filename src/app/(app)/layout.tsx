import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { AppNav } from "@/components/nav";
export default async function AppLayout({children}:{children:React.ReactNode}) {
 const user = await getCurrentUser();
 if (!user) redirect("/login");
 return <div className="min-h-screen md:flex"><AppNav name={user.name} role={user.role}/><main className="min-w-0 flex-1 p-5 md:p-10">{children}</main></div>;
}
