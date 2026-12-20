import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { createSession } from "@/lib/auth";

export async function POST(req: Request) {
  const isJson = req.headers.get("content-type")?.includes("application/json");
  let email = "";
  let password = "";

  if (isJson) {
    const body = await req.json().catch(() => ({}));
    email = String(body.email || "").trim().toLowerCase();
    password = String(body.password || "");
  } else {
    const form = await req.formData();
    email = String(form.get("email") || "").trim().toLowerCase();
    password = String(form.get("password") || "");
  }

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    return NextResponse.json(
      { error: "Invalid email or password." },
      { status: 401 }
    );
  }

  if (user.status !== "ACTIVE") {
    return NextResponse.json(
      {
        error:
          "This account has been suspended. Please contact an administrator.",
        code: "ACCOUNT_SUSPENDED",
      },
      { status: 403 }
    );
  }

  await createSession(user.id);
  if (isJson) {
    return NextResponse.json({ ok: true, redirectTo: "/dashboard" });
  }
  return NextResponse.redirect(new URL("/dashboard", req.url));
}
