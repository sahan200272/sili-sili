import type { ReactNode } from "react";
import { SHOP } from "@/config/shop";
import { BagMark } from "@/components/brand";

export function AuthShell({ title, intro, children }: { title: string; intro?: ReactNode; children: ReactNode }) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex items-center gap-3">
          <BagMark className="size-11" />
          <p className="font-display text-xl font-bold leading-tight">{SHOP.name}</p>
        </div>
        <h1 className="text-3xl font-bold">{title}</h1>
        {intro && <p className="mt-2 text-muted">{intro}</p>}
        <div className="mt-6">{children}</div>
      </div>
    </main>
  );
}
