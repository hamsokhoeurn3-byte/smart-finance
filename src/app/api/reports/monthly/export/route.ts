import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  buildMonthlyReportCsv,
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

  const result = await getAuthorizedMonthlyReport(user.id, user.currency, {
    month: period.month,
    year: period.year,
    includeAllTransactions: true,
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

  const csv = buildMonthlyReportCsv(result.report, result.allRows);
  const mm = String(period.month).padStart(2, "0");
  const filename = `smart-finance-report-${period.year}-${mm}.csv`;

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
