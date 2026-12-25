import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { DEFAULT_COMPANY_CREATE } from "@/lib/default-company";
import { logAudit } from "@/lib/audit";
import {
  computePasswordExpiry,
  validatePasswordStrength,
} from "@/lib/password-policy";

const registerSchema = z.object({
  name: z.string().trim().min(2, "Informe seu nome completo").max(120),
  email: z.string().trim().email("E-mail inválido").max(254),
  password: z
    .string()
    .min(6, "A senha deve ter pelo menos 6 caracteres")
    .max(72, "A senha deve ter no máximo 72 caracteres"),
  phone: z.string().trim().max(30).optional().default(""),
  organizationName: z.string().trim().max(200).optional().default(""),
  signupNote: z.string().trim().max(500).optional().default(""),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Dados inválidos" },
        { status: 400 }
      );
    }

    const strength = validatePasswordStrength(parsed.data.password);
    if (!strength.ok) {
      return NextResponse.json({ error: strength.error }, { status: 400 });
    }

    const email = parsed.data.email.toLowerCase();
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json(
        { error: "Já existe uma conta cadastrada com este e-mail." },
        { status: 409 }
      );
    }

    const now = new Date();
    const passwordHash = await bcrypt.hash(parsed.data.password, 12);

    // Novo cadastro público SEMPRE entra como PENDING: só acessa após liberação no painel admin.
    const user = await prisma.user.create({
      data: {
        name: parsed.data.name,
        email,
        passwordHash,
        role: "USER",
        status: "PENDING",
        passwordChangedAt: now,
        passwordExpiresAt: computePasswordExpiry(now),
        phone: parsed.data.phone || null,
        organizationName: parsed.data.organizationName || null,
        signupNote: parsed.data.signupNote || null,
        companies: { create: DEFAULT_COMPANY_CREATE },
      },
      select: { id: true, name: true, email: true, status: true },
    });

    await logAudit({ targetId: user.id, action: "USER_SIGNUP" });

    return NextResponse.json({ user, pendingApproval: true }, { status: 201 });
  } catch (error) {
    console.error(
      "Erro no cadastro:",
      error instanceof Error ? error.message : "Erro interno"
    );
    return NextResponse.json(
      { error: "Erro interno ao criar conta." },
      { status: 500 }
    );
  }
}
