"use client";
import { useState, type ReactNode } from "react";
import { Printer } from "lucide-react";
import { cn } from "@/lib/cn";

/**
 * Prints a bill's receipt without leaving the page: the receipt loads in a hidden
 * frame and prints itself. With Chrome's silent printing set up, it goes straight
 * to the receipt printer; otherwise the normal print window opens.
 */
export function PrintButton({ href, className, children }: { href: string; className?: string; children?: ReactNode }) {
  const [busy, setBusy] = useState(false);

  function print() {
    setBusy(true);
    document.getElementById("receipt-frame")?.remove();
    const frame = document.createElement("iframe");
    frame.id = "receipt-frame";
    frame.title = "Receipt";
    frame.setAttribute("aria-hidden", "true");
    frame.style.cssText = "position:fixed;left:-10000px;top:0;width:58mm;height:400px;border:0;opacity:0;pointer-events:none";
    frame.src = `${href}${href.includes("?") ? "&" : "?"}print=1`;
    frame.onload = () => setTimeout(() => setBusy(false), 1200);
    document.body.appendChild(frame);
  }

  return (
    <button
      type="button"
      onClick={print}
      disabled={busy}
      className={cn(
        "inline-flex min-h-11 items-center justify-center gap-2 rounded-field border border-line-strong bg-surface px-4 font-semibold text-ink hover:bg-paper disabled:opacity-60",
        className,
      )}
    >
      <Printer className="size-5" aria-hidden />
      {busy ? "Printing…" : (children ?? "Print")}
    </button>
  );
}
