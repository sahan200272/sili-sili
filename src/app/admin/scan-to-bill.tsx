"use client";
import { usePathname, useRouter } from "next/navigation";
import { isField, useBarcodeScanner } from "@/lib/use-barcode-scanner";

/**
 * A scan on any shop page opens New bill with that product on it.
 * Pages with their own scanning (billing, product form, stock in) handle scans themselves.
 */
export function ScanToBill() {
  const path = usePathname();
  const router = useRouter();
  const ownScanning =
    path.startsWith("/admin/billing") || path.startsWith("/admin/products/") || path.startsWith("/admin/stock");

  useBarcodeScanner(({ code, target }) => {
    // Someone is typing in a box: leave the scanner's text there
    if (isField(target) && !(target instanceof HTMLInputElement && target.type === "search")) return false;
    if (path === "/admin/products") {
      router.push(`/admin/products?q=${encodeURIComponent(code)}`);
    } else {
      router.push(`/admin/billing?scan=${encodeURIComponent(code)}`);
    }
    return true;
  }, !ownScanning);

  return null;
}
