import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // `auth()` revalida status/validade/sessionVersion no banco (ver src/lib/auth.ts)
  const session = await auth();
  if (!session?.user) {
    redirect("/api/session/expired");
  }
  if (session.user.mustChangePassword) {
    redirect("/trocar-senha");
  }

  return <>{children}</>;
}
