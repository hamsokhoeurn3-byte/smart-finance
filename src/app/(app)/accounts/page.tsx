import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { AccountsClient } from "@/components/app/accounts-client";

export default async function AccountsPage() {
  const user = await getCurrentUser();
  if (!user) return null;

  const accounts = await prisma.account.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
  });

  return (
    <AccountsClient
      initialAccounts={accounts.map((a) => ({
        id: a.id,
        name: a.name,
        type: a.type,
        balance: Number(a.balance),
        currency: a.currency,
      }))}
      currency={user.currency}
    />
  );
}
