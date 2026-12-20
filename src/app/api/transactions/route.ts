import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { transactionSchema } from "@/lib/validators";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const data = await prisma.transaction.findMany({
    where: { userId: user.id },
    include: { category: true },
    orderBy: { occurredAt: "desc" },
  });
  return NextResponse.json(data);
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const isJson = req.headers.get("content-type")?.includes("application/json");
  let raw: Record<string, unknown> = {};

  if (isJson) {
    raw = await req.json().catch(() => ({}));
  } else {
    const form = await req.formData();
    raw = {
      type: form.get("type"),
      amount: form.get("amount"),
      description: form.get("description") || undefined,
      categoryId: form.get("categoryId") || undefined,
      occurredAt: form.get("occurredAt") || undefined,
    };
  }

  const parsed = transactionSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid transaction data." },
      { status: 400 }
    );
  }

  if (parsed.data.categoryId) {
    const category = await prisma.category.findUnique({
      where: { id: parsed.data.categoryId },
    });
    if (!category || category.type !== parsed.data.type) {
      return NextResponse.json(
        { error: "Selected category does not match transaction type." },
        { status: 400 }
      );
    }
  }

  const created = await prisma.transaction.create({
    data: {
      userId: user.id,
      type: parsed.data.type,
      amount: parsed.data.amount,
      description: parsed.data.description,
      categoryId: parsed.data.categoryId || null,
      occurredAt: parsed.data.occurredAt,
    },
    include: { category: true },
  });

  if (isJson) {
    return NextResponse.json(
      {
        transaction: {
          ...created,
          amount: Number(created.amount),
          occurredAt: created.occurredAt.toISOString(),
        },
      },
      { status: 201 }
    );
  }
  return NextResponse.redirect(new URL("/transactions", req.url));
}
