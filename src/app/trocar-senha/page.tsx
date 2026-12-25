import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { getPasswordRotationDays } from "@/lib/password-policy";
import { ChangePasswordForm } from "./change-password-form";

export const metadata = { title: "Definir nova senha" };

export default async function TrocarSenhaPage() {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/api/session/expired");
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F8FAFC] p-6">
      <ChangePasswordForm
        forced={session.user.mustChangePassword}
        expired={session.user.passwordExpired}
        rotationDays={getPasswordRotationDays()}
        userName={session.user.name ?? ""}
      />
    </main>
  );
}
