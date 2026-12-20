import { getCurrentUser } from "@/lib/auth";
import { SettingsClient } from "@/components/app/settings-client";

export default async function SettingsPage() {
  const user = await getCurrentUser();
  if (!user) return null;

  return <SettingsClient user={user} />;
}
