"use client";
import { useState } from "react";
import { MessageCircle } from "lucide-react";
import { Sheet } from "./sheet";
import { inputClass } from "./ui";
import { cn } from "@/lib/cn";
import { whatsappLink } from "@/lib/phone";
import { getBillShare, getDayShare, type Share } from "@/app/admin/share-actions";

type Target = { saleId: string; date?: never } | { date: string; saleId?: never };

/**
 * Opens a window showing the message and the phone number, then WhatsApp with the
 * message ready to send. Works on the phone (WhatsApp app) and the computer (WhatsApp Web / desktop).
 */
export function WhatsAppButton({
  label = "WhatsApp",
  className,
  ...target
}: Target & { label?: string; className?: string }) {
  const [open, setOpen] = useState(false);
  const [share, setShare] = useState<Share | null>(null);
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(false);

  async function start() {
    setOpen(true);
    setLoading(true);
    const s = target.saleId ? await getBillShare(target.saleId) : await getDayShare(target.date!);
    setShare(s);
    setPhone(s.phone ?? "");
    setLoading(false);
  }

  const digits = phone.replace(/\D/g, "");
  const phoneError = digits.length > 0 && digits.length < 9 ? "This number looks too short." : undefined;
  const link = share && !share.error && !phoneError ? whatsappLink(share.text, digits ? phone : null) : null;

  return (
    <>
      <button
        type="button"
        onClick={start}
        className={cn(
          "inline-flex min-h-11 items-center justify-center gap-2 rounded-field border border-line-strong bg-surface px-4 font-semibold text-ink hover:bg-paper",
          className,
        )}
      >
        <MessageCircle className="size-5" aria-hidden />
        {label}
      </button>

      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title="Send on WhatsApp"
        footer={
          link ? (
            <a
              href={link}
              target="_blank"
              rel="noopener"
              onClick={() => setOpen(false)}
              className="grid min-h-12 place-items-center rounded-field bg-ok font-bold text-white hover:opacity-90"
            >
              Open WhatsApp
            </a>
          ) : (
            <span className="grid min-h-12 place-items-center rounded-field bg-ok font-bold text-white opacity-50">
              Open WhatsApp
            </span>
          )
        }
      >
        {loading || !share ? (
          <p className="py-6 text-center text-muted">Preparing the message…</p>
        ) : share.error ? (
          <p className="rounded-field bg-bad-soft px-3 py-2 font-semibold text-bad">{share.error}</p>
        ) : (
          <div className="space-y-4">
            <label className="block">
              <span className="mb-1 block text-sm font-semibold">Phone number{share.to ? ` (${share.to})` : ""}</span>
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                inputMode="tel"
                placeholder="e.g. 077 123 4567"
                className={cn(inputClass, "num", phoneError && "border-bad")}
              />
              <span className={cn("mt-1 block text-sm", phoneError ? "text-bad" : "text-muted")}>
                {phoneError ?? (digits ? "WhatsApp opens a chat with this number." : "Leave empty to choose the chat in WhatsApp.")}
              </span>
            </label>
            <div>
              <p className="mb-1 text-sm font-semibold">Message</p>
              <pre className="num max-h-72 overflow-y-auto whitespace-pre-wrap rounded-field bg-paper p-3 font-sans text-sm leading-snug">
                {share.text}
              </pre>
            </div>
          </div>
        )}
      </Sheet>
    </>
  );
}
