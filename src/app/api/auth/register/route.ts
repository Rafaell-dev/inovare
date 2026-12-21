import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

const registerSchema = z.object({
  name: z.string().trim().min(2, "Informe seu nome completo").max(120),
  email: z.string().trim().email("E-mail inválido").max(254),
  password: z
    .string()
    .min(6, "A senha deve ter pelo menos 6 caracteres")
    .max(72, "A senha deve ter no máximo 72 caracteres"),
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

    const email = parsed.data.email.toLowerCase();
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json(
        { error: "Já existe uma conta cadastrada com este e-mail." },
        { status: 409 }
      );
    }

    const passwordHash = await bcrypt.hash(parsed.data.password, 12);

    const user = await prisma.user.create({
      data: {
        name: parsed.data.name,
        email,
        passwordHash,
        role: "USER",
        companies: {
          create: {
            name: "Minha Empresa",
            cityState: "Garanhuns/PE",
            activityType: "GERAL",
            extraHourPct: 50,
            nightExtraPct: 20,
            shifts: {
              create: [
                { code: "M", name: "Comercial", startTime: "08:00", endTime: "17:00", breakMinutes: 60 },
                { code: "T", name: "Tarde", startTime: "13:00", endTime: "21:24", breakMinutes: 60 },
                { code: "N", name: "Noite", startTime: "22:00", endTime: "05:00", breakMinutes: 60 },
                { code: "P", name: "Plantão 12h", startTime: "07:00", endTime: "19:00", breakMinutes: 60 },
              ],
            },
          },
        },
      },
      select: { id: true, name: true, email: true },
    });

    return NextResponse.json({ user }, { status: 201 });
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
