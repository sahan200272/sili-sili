"use client";
import { useEffect } from "react";

/**
 * Makes the printed page exactly as long as the receipt (so no blank paper feeds out),
 * then opens printing when asked to (the Print button loads this page with ?print=1).
 */
export function ReceiptPrinter({ autoPrint }: { autoPrint: boolean }) {
  useEffect(() => {
    let cancelled = false;
    const doPrint = () => window.print();
    const button = document.querySelector("[data-print]");
    button?.addEventListener("click", doPrint);

    document.fonts.ready.then(() => {
      if (cancelled) return;
      const receipt = document.getElementById("receipt");
      if (receipt) {
        // CSS pixels are 96 per inch; 1 inch = 25.4 mm
        const mm = Math.ceil((receipt.getBoundingClientRect().height * 25.4) / 96) + 2;
        const style = document.createElement("style");
        style.textContent = `@page { size: 58mm ${mm}mm; margin: 0; }`;
        document.head.appendChild(style);
      }
      if (autoPrint) doPrint();
    });

    return () => {
      cancelled = true;
      button?.removeEventListener("click", doPrint);
    };
  }, [autoPrint]);

  return null;
}
