import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { checkMonthlyBudgetLimitInTx } from "@/lib/entitlements";

const schema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Budget name must be at least 2 characters.")
    .max(50),
  amount: z.coerce.number().positive("Limit must be greater than 0.").finite(),
  month: z.coerce.number().int().min(1).max(12),
  year: z.coerce.number().int().min(2000).max(2100).optional(),
});

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const budgets = await prisma.budget.findMany({
    where: { userId: user.id },
    orderBy: [{ year: "desc" }, { month: "desc" }],
  });

  return NextResponse.json({
    budgets: budgets.map((b) => ({
      ...b,
      amount: Number(b.amount),
      spent: Number(b.spent),
    })),
  });
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const isJson = req.headers.get("content-type")?.includes("application/json");
  let raw: Record<string, unknown> = {};
  if (isJson) {
    raw = await req.json().catch(() => ({}));
  } else {
    const f = await req.formData();
    raw = {
      name: f.get("name"),
      amount: f.get("amount"),
      month: f.get("month"),
      year: f.get("year") || undefined,
    };
  }

  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid budget." },
      { status: 400 }
    );
  }

  const year = parsed.data.year ?? new Date().getFullYear();

  // Concurrency-safe InnoDB transaction: lock user row -> check monthly limit -> check duplicate -> insert
  const result = await prisma.$transaction(async (tx) => {
    const check = await checkMonthlyBudgetLimitInTx(
      tx,
      user.id,
      parsed.data.month,
      year
    );
    if (!check.allowed) {
      return { ok: false as const, status: check.status, body: check };
    }

    const duplicate = await tx.budget.findFirst({
      where: {
        userId: user.id,
        name: parsed.data.name,
        month: parsed.data.month,
        year,
      },
    });
    if (duplicate) {
      return {
        ok: false as const,
        status: 409,
        body: {
          error: "A budget with this name already exists for that month.",
          code: "DUPLICATE_BUDGET",
        },
      };
    }

    const budget = await tx.budget.create({
      data: {
        userId: user.id,
        name: parsed.data.name,
        amount: parsed.data.amount,
        month: parsed.data.month,
        year,
      },
    });

    return { ok: true as const, budget };
  });

  if (!result.ok) {
    return NextResponse.json(result.body, { status: result.status });
  }

  if (isJson) {
    return NextResponse.json(
      {
        budget: {
          ...result.budget,
          amount: Number(result.budget.amount),
          spent: Number(result.budget.spent),
        },
      },
      { status: 201 }
    );
  }
  return NextResponse.redirect(new URL("/budgets", req.url));
}
