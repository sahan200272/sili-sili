import { cn } from "@/lib/cn";

/** A carry bag with two handles: the shop's mark. Teal = retail, indigo = wholesale. */
export function BagMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={cn("shrink-0", className)} aria-hidden>
      <path d="M8 16h32l-2.5 26a3 3 0 0 1-3 2.7H13.5a3 3 0 0 1-3-2.7Z" fill="#0b7a6e" />
      <path d="M8 16h32l-1 10.5c-8 3-22 3-30 0Z" fill="#4038a8" opacity=".9" />
      <path d="M17 18v-5.5a7 7 0 0 1 14 0V18" fill="none" stroke="#16211e" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}
