import { requireAdminPage } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import { AdminNav } from "@/components/admin/admin-nav";

export const metadata = { title: "Painel Administrativo" };
export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireAdminPage();
  if (user.mustChangePassword) {
    redirect("/trocar-senha");
  }
  const pendingCount = await prisma.user.count({ where: { status: "PENDING" } });

  return (
    <div className="min-h-screen bg-[#F8FAFC] lg:flex">
      <AdminNav userName={user.name ?? "Administrador"} pendingCount={pendingCount} />
      <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8">
        <div className="mx-auto max-w-7xl space-y-6">{children}</div>
      </main>
    </div>
  );
}
