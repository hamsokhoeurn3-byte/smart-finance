import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { requireFeatureAccess } from "@/lib/entitlements";

function escapeCsvCell(value: string): string {
  // Prevent CSV formula injection in spreadsheet apps
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const access = await requireFeatureAccess(user.id, "csvExport");
  if (!access.allowed) {
    return NextResponse.json(
      {
        error: access.error,
        code: access.code,
        requiredPlan: access.requiredPlan,
      },
      { status: access.status }
    );
  }

  const transactions = await prisma.transaction.findMany({
    where: { userId: user.id },
    include: { category: { select: { name: true } } },
    orderBy: { occurredAt: "desc" },
  });

  const header = ["Date", "Type", "Status", "Category", "Description", "Amount", "Currency"];
  const lines = [
    header.join(","),
    ...transactions.map((t) =>
      [
        t.occurredAt.toISOString().slice(0, 10),
        t.type,
        t.status,
        t.category?.name || "Uncategorized",
        t.description || "",
        Number(t.amount).toFixed(2),
        user.currency,
      ]
        .map((cell) => escapeCsvCell(String(cell)))
        .join(",")
    ),
  ];

  return new NextResponse(lines.join("\r\n"), {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="smart-finance-transactions.csv"',
      "Cache-Control": "no-store",
    },
  });
}
