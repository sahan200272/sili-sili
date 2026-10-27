"use client";
import { useEffect, useEffectEvent, useId, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { cn } from "@/lib/cn";

// Open sheets, oldest first. Escape closes only the newest (top) one.
const openSheets: string[] = [];

/** Bottom sheet on phones, centred dialog on larger screens. */
export function Sheet({
  open,
  onClose,
  title,
  children,
  footer,
  className,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
}) {
  const titleId = useId();
  const panel = useRef<HTMLDivElement>(null);
  // Always calls the latest onClose without making the effect below re-run
  const onEscape = useEffectEvent(() => onClose());

  // Runs only when the sheet opens or closes. It must not re-run on every
  // render, or it would pull focus out of the input the user is typing in.
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    openSheets.push(titleId);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && openSheets.at(-1) === titleId && onEscape();
    window.addEventListener("keydown", onKey);
    // Focus the sheet for keyboard users, unless an input inside already took focus (autoFocus)
    if (!panel.current?.contains(document.activeElement)) panel.current?.focus();
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
      const i = openSheets.lastIndexOf(titleId);
      if (i !== -1) openSheets.splice(i, 1);
    };
  }, [open, titleId]);

  if (!open) return null;
  // Drawn at page level, so a sheet opened from inside another sheet covers the whole screen
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6">
      <div className="absolute inset-0 bg-ink/40" onClick={onClose} aria-hidden />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={cn(
          "sheet-enter relative flex max-h-[92dvh] w-full flex-col rounded-t-[1.25rem] bg-surface shadow-2xl outline-none sm:max-w-lg sm:rounded-panel",
          className,
        )}
      >
        <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
          <h2 id={titleId} className="text-xl font-bold">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="grid size-10 place-items-center rounded-full hover:bg-paper"
            aria-label="Close"
          >
            <X className="size-6" aria-hidden />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-4 py-4">{children}</div>
        {footer && <div className="safe-bottom border-t border-line px-4 py-3">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}
