"use client";
import { useMemo, useState } from "react";
import { BookUser, MessageCircle, Search } from "lucide-react";
import { Sheet } from "./sheet";
import { inputClass } from "./ui";
import { cn } from "@/lib/cn";
import { waNumber, whatsappLink } from "@/lib/phone";
import { getBillShare, getCustomerPhones, getDayShare, type PhoneContact, type Share } from "@/app/admin/share-actions";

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
  const [contacts, setContacts] = useState<PhoneContact[]>([]);
  const [picking, setPicking] = useState(false);
  const [q, setQ] = useState("");

  async function start() {
    setOpen(true);
    setLoading(true);
    setPicking(false);
    setQ("");
    const [s, c] = await Promise.all([
      target.saleId ? getBillShare(target.saleId) : getDayShare(target.date!),
      getCustomerPhones(),
    ]);
    setShare(s);
    setContacts(c);
    setPhone(s.phone ?? "");
    setLoading(false);
  }

  const matches = useMemo(() => {
    const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const qDigits = q.replace(/\D/g, "");
    return contacts.filter(
      (c) =>
        (qDigits.length >= 3 && c.phone.replace(/\D/g, "").includes(qDigits)) ||
        words.every((w) => c.name.toLowerCase().includes(w) || c.shopName?.toLowerCase().includes(w)),
    );
  }, [contacts, q]);

  const digits = phone.replace(/\D/g, "");
  // Whose number is this? Works for picked, saved and typed numbers alike
  const recipient = digits.length >= 9 ? contacts.find((c) => waNumber(c.phone) === waNumber(phone)) : undefined;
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
            <div>
              <label className="block">
                <span className="mb-1 block text-sm font-semibold">Phone number</span>
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  inputMode="tel"
                  placeholder="e.g. 077 123 4567"
                  className={cn(inputClass, "num", phoneError && "border-bad")}
                />
              </label>
              <p className={cn("mt-1 text-sm", phoneError ? "text-bad" : recipient ? "font-semibold text-ok" : "text-muted")}>
                {phoneError ??
                  (recipient
                    ? `Sending to ${recipient.name}${recipient.shopName ? `, ${recipient.shopName}` : ""}`
                    : digits
                      ? "WhatsApp opens a chat with this number."
                      : "Leave empty to choose the chat in WhatsApp.")}
              </p>

              {!picking ? (
                <button
                  type="button"
                  onClick={() => setPicking(true)}
                  className="mt-2 inline-flex min-h-10 items-center gap-2 rounded-field border border-line-strong px-3 text-sm font-semibold hover:bg-paper"
                >
                  <BookUser className="size-4" aria-hidden /> Choose from customers
                </button>
              ) : (
                <div className="mt-2 rounded-field border border-line-strong">
                  <div className="relative border-b border-line">
                    <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
                    <input
                      value={q}
                      onChange={(e) => setQ(e.target.value)}
                      autoFocus
                      placeholder="Search name, shop or phone"
                      aria-label="Search customers"
                      className="min-h-11 w-full rounded-t-field bg-transparent pl-9 pr-3 focus:outline-none"
                    />
                  </div>
                  <ul className="max-h-56 divide-y divide-line overflow-y-auto">
                    {matches.map((c) => (
                      <li key={c.id}>
                        <button
                          type="button"
                          onClick={() => {
                            setPhone(c.phone);
                            setPicking(false);
                            setQ("");
                          }}
                          className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left hover:bg-paper"
                        >
                          <span className="min-w-0">
                            <span className="block font-semibold">{c.name}</span>
                            {c.shopName && <span className="block text-sm text-muted">{c.shopName}</span>}
                          </span>
                          <span className="num shrink-0 text-sm">{c.phone}</span>
                        </button>
                      </li>
                    ))}
                    {matches.length === 0 && (
                      <li className="px-3 py-4 text-center text-sm text-muted">
                        {contacts.length === 0
                          ? "No saved customer has a phone number yet. Add it on the customer's page."
                          : "No customer matches."}
                      </li>
                    )}
                  </ul>
                </div>
              )}
            </div>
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
