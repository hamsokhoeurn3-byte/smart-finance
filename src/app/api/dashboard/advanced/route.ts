import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getAuthorizedAdvancedDashboard } from "@/lib/advanced-dashboard";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const result = await getAuthorizedAdvancedDashboard(user.id, user.currency);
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

  return NextResponse.json(result.data, {
    status: 200,
    headers: { "Cache-Control": "no-store" },
  });
}
