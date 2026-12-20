import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { createSession } from "@/lib/auth";
import { registerSchema } from "@/lib/validators";

export async function POST(req: Request) {
  const isJson = req.headers.get("content-type")?.includes("application/json");
  let raw: Record<string, unknown> = {};

  if (isJson) {
    raw = await req.json().catch(() => ({}));
  } else {
    const form = await req.formData();
    raw = {
      name: form.get("name"),
      email: form.get("email"),
      password: form.get("password"),
    };
  }

  const parsed = registerSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ||
          "Please check your registration details (password must be at least 10 characters).",
      },
      { status: 400 }
    );
  }

  const email = parsed.data.email.toLowerCase();
  const freePlan = await prisma.subscriptionPlan.findUnique({
    where: { slug: "free" },
  });
  if (!freePlan) {
    return NextResponse.json(
      { error: "Default Free subscription plan is not configured." },
      { status: 500 }
    );
  }

  const passwordHash = await bcrypt.hash(parsed.data.password, 12);

  let user: { id: string };
  try {
    user = await prisma.$transaction(async (tx) => {
      const existing = await tx.user.findUnique({ where: { email } });
      if (existing) {
        throw new Error("EMAIL_EXISTS");
      }

      const createdUser = await tx.user.create({
        data: {
          name: parsed.data.name,
          email,
          passwordHash,
        },
        select: { id: true },
      });

      const sub = await tx.userSubscription.create({
        data: {
          userId: createdUser.id,
          planId: freePlan.id,
          billingInterval: "MONTHLY",
          status: "ACTIVE",
          paymentVerified: false,
          startsAt: new Date(),
          expiresAt: null,
        },
      });

      await tx.subscriptionHistory.create({
        data: {
          userId: createdUser.id,
          subscriptionId: sub.id,
          toPlanId: freePlan.id,
          action: "REGISTER_DEFAULT_FREE",
          actorId: createdUser.id,
          reason: "Automatic default Free plan assigned on registration",
        },
      });

      return createdUser;
    });
  } catch (err) {
    if (
      (err instanceof Error && err.message === "EMAIL_EXISTS") ||
      (typeof err === "object" &&
        err !== null &&
        "code" in err &&
        err.code === "P2002")
    ) {
      return NextResponse.json(
        { error: "Email is already registered." },
        { status: 409 }
      );
    }
    throw err;
  }

  await createSession(user.id);
  if (isJson) {
    return NextResponse.json(
      { ok: true, redirectTo: "/dashboard" },
      { status: 201 }
    );
  }
  return NextResponse.redirect(new URL("/dashboard", req.url));
}
