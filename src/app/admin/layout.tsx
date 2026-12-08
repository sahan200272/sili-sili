import { requireUser } from "@/lib/auth";
import { AdminNav } from "./nav";
import { ScanToBill } from "./scan-to-bill";

// Reads the live database on every request
export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const user = await requireUser();
  return (
    <div className="min-h-dvh lg:pl-60">
      <AdminNav userName={user.name} />
      <ScanToBill />
      <main className="mx-auto w-full max-w-5xl px-4 pb-28 pt-5 sm:px-6 lg:pb-12 lg:pt-8">{children}</main>
    </div>
  );
}
