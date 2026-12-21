import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  getAuthorizedMonthlyReport,
  parseAndValidateReportPeriod,
} from "@/lib/monthly-reports";

export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const period = parseAndValidateReportPeriod(
    searchParams.get("month"),
    searchParams.get("year")
  );
  if (!period.ok) {
    return NextResponse.json(
      { error: period.error, code: period.code },
      { status: period.status }
    );
  }

  const categoryFilter = searchParams.get("category") || "";
  const rawType = (searchParams.get("type") || "").toUpperCase();
  const typeFilter =
    rawType === "INCOME" || rawType === "EXPENSE" ? rawType : "";
  const page =
    Number.parseInt(searchParams.get("page") || "1", 10) || 1;
  const limit =
    Number.parseInt(searchParams.get("limit") || "15", 10) || 15;

  const result = await getAuthorizedMonthlyReport(user.id, user.currency, {
    month: period.month,
    year: period.year,
    categoryFilter,
    typeFilter,
    page,
    limit,
  });

  if (!result.ok) {
    return NextResponse.json(
      {
        error: result.error,
        code: result.code,
        requiredPlan: result.requiredPlan,
      },
      { status: result.status }
    );
  }

  return NextResponse.json(result.report, {
    status: 200,
    headers: { "Cache-Control": "no-store" },
  });
}
