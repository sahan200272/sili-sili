/** A Sri Lankan phone number as WhatsApp links need it: 0771234567 -> 94771234567 */
export function waNumber(phone: string): string {
  const d = phone.replace(/\D/g, "");
  if (d.startsWith("94")) return d;
  if (d.startsWith("0")) return "94" + d.slice(1);
  return d;
}

/** wa.me link that opens WhatsApp with the message ready; no number = choose the chat in WhatsApp */
export function whatsappLink(text: string, phone?: string | null): string {
  const n = phone ? waNumber(phone) : "";
  return `https://wa.me/${n}?text=${encodeURIComponent(text)}`;
}
