import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { checkAccountLimitInTx } from "@/lib/entitlements";

const schema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Account name must be at least 2 characters.")
    .max(80),
  type: z.enum(["CASH", "BANK", "WALLET"]),
  balance: z.coerce.number().finite().min(-999999999).max(999999999).optional(),
});

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const accounts = await prisma.account.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({
    accounts: accounts.map((a) => ({ ...a, balance: Number(a.balance) })),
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
      type: f.get("type"),
      balance: f.get("balance") || undefined,
    };
  }

  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid account." },
      { status: 400 }
    );
  }

  // Concurrency-safe InnoDB transaction: lock user row -> check plan limit -> insert
  const result = await prisma.$transaction(async (tx) => {
    const check = await checkAccountLimitInTx(tx, user.id);
    if (!check.allowed) {
      return { ok: false as const, check };
    }

    const account = await tx.account.create({
      data: {
        userId: user.id,
        name: parsed.data.name,
        type: parsed.data.type,
        balance: parsed.data.balance ?? 0,
        currency: user.currency,
      },
    });

    return { ok: true as const, account };
  });

  if (!result.ok) {
    return NextResponse.json(
      {
        error: result.check.error,
        code: result.check.code,
        ...("limit" in result.check
          ? {
              currentCount: result.check.currentCount,
              limit: result.check.limit,
              planName: result.check.planName,
            }
          : {}),
      },
      { status: result.check.status }
    );
  }

  if (isJson) {
    return NextResponse.json(
      { account: { ...result.account, balance: Number(result.account.balance) } },
      { status: 201 }
    );
  }
  return NextResponse.redirect(new URL("/accounts", req.url));
}
