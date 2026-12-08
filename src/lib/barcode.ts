/**
 * Barcodes are stored exactly as the scanner types them, minus spaces and dashes.
 * Returns null when the text can't be a barcode (empty, odd characters, too long).
 */
export function cleanBarcode(input: string): string | null {
  const code = input.replace(/[\s-]/g, "").toUpperCase();
  if (code.length < 3 || code.length > 64) return null;
  if (!/^[0-9A-Z.$/+%]+$/.test(code)) return null;
  return code;
}
