import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  getAuthorizedMonthlyReport,
  parseAndValidateReportPeriod,
} from "@/lib/monthly-reports";
import { buildMonthlyReportExcelBuffer } from "@/lib/monthly-reports-excel";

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

  const buffer = await buildMonthlyReportExcelBuffer(
    result.report,
    result.allRows
  );
  const mm = String(period.month).padStart(2, "0");
  const filename = `smart-finance-report-${period.year}-${mm}.xlsx`;

  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
