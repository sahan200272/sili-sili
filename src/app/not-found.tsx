import Link from "next/link";
import { BagMark } from "@/components/brand";

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-4 text-center">
      <BagMark className="size-12" />
      <h1 className="mt-4 text-3xl font-bold">Page not found</h1>
      <p className="mt-2 text-muted">This page doesn&apos;t exist or was deleted.</p>
      <div className="mt-6 flex gap-3">
        <Link href="/" className="rounded-field border border-line-strong bg-surface px-4 py-2.5 font-semibold">
          Product list
        </Link>
        <Link href="/admin" className="rounded-field bg-retail px-4 py-2.5 font-semibold text-white">
          Shop home
        </Link>
      </div>
    </main>
  );
}
