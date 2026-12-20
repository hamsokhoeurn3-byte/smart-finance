import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const ALLOWED_CURRENCIES = ["USD", "EUR", "GBP", "KHR", "JPY", "SGD", "THB"] as const;

const schema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters.").max(80),
  currency: z.enum(ALLOWED_CURRENCIES),
});

export async function PATCH(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid profile settings." },
      { status: 400 }
    );
  }

  const updated = await prisma.user.update({
    where: { id: user.id },
    data: {
      name: parsed.data.name,
      currency: parsed.data.currency,
    },
    select: { id: true, name: true, email: true, role: true, currency: true },
  });

  return NextResponse.json({ user: updated });
}
