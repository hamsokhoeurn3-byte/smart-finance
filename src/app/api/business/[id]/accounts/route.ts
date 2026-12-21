import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  recordBusinessAudit,
  requireBusinessAccess,
} from "@/lib/business-auth";

const createAccountSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Account name must be at least 2 characters.")
    .max(100),
  type: z.enum(["CASH", "BANK", "WALLET"]).default("CASH"),
  currency: z.enum(["USD", "KHR"]).default("USD"),
  balance: z.coerce.number().finite().min(0).max(999999999).default(0),
});

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const auth = await requireBusinessAccess(id, "business:view_accounts");
  if (!auth.ok) return auth.error;

  const accounts = await prisma.businessAccount.findMany({
    where: { businessId: auth.business.id },
    orderBy: [{ status: "asc" }, { createdAt: "asc" }],
  });

  return NextResponse.json({
    accounts: accounts.map((a) => ({
      id: a.id,
      businessId: a.businessId,
      name: a.name,
      type: a.type,
      currency: a.currency,
      balance: Number(a.balance),
      status: a.status,
      createdAt: a.createdAt.toISOString(),
    })),
  });
}

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const auth = await requireBusinessAccess(id, "business:manage_accounts");
  if (!auth.ok) return auth.error;

  const body = await req.json().catch(() => ({}));
  const parsed = createAccountSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid business account." },
      { status: 400 }
    );
  }

  const existing = await prisma.businessAccount.findUnique({
    where: {
      businessId_name: {
        businessId: auth.business.id,
        name: parsed.data.name,
      },
    },
  });
  if (existing) {
    return NextResponse.json(
      {
        error: "A business account with this name already exists.",
        code: "DUPLICATE_BUSINESS_ACCOUNT",
      },
      { status: 409 }
    );
  }

  const account = await prisma.$transaction(async (tx) => {
    const created = await tx.businessAccount.create({
      data: {
        businessId: auth.business.id,
        name: parsed.data.name,
        type: parsed.data.type,
        currency: parsed.data.currency,
        balance: parsed.data.balance,
        status: "ACTIVE",
      },
    });

    await recordBusinessAudit(
      {
        businessId: auth.business.id,
        actorId: auth.user.id,
        action: "BUSINESS_ACCOUNT_CREATED",
        targetType: "business_account",
        targetId: created.id,
        summary: `Created ${created.currency} ${created.type} account "${created.name}"`,
        metadata: {
          type: created.type,
          currency: created.currency,
          openingBalance: Number(created.balance),
        },
      },
      tx
    );

    return created;
  });

  return NextResponse.json(
    {
      account: {
        id: account.id,
        businessId: account.businessId,
        name: account.name,
        type: account.type,
        currency: account.currency,
        balance: Number(account.balance),
        status: account.status,
        createdAt: account.createdAt.toISOString(),
      },
    },
    { status: 201 }
  );
}
