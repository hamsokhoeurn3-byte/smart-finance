import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { serializePlan } from "@/lib/plans";

export async function GET() {
  const rows = await prisma.subscriptionPlan.findMany({
    where: { isActive: true },
    orderBy: [{ sortOrder: "asc" }, { monthlyPrice: "asc" }],
  });

  return NextResponse.json({
    plans: rows.map(serializePlan),
  });
}
