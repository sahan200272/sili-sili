"use client";
import { useEffect, useEffectEvent } from "react";
import { cleanBarcode } from "./barcode";

/*
 * USB barcode scanners act like a keyboard: they type the code very fast and press Enter.
 * A person types far slower, so a burst of keys a few milliseconds apart ending in Enter
 * is treated as a scan.
 */
const MAX_GAP_MS = 50; // a longer pause starts a new burst
const MAX_AVG_MS = 35; // scanners average well under this between keys
const MIN_LENGTH = 4;

export type Scan = {
  code: string;
  /** What had focus when the scan started (the scanner's keys went into it) */
  target: Element | null;
  /** That field's value before the scan, so the caller can put it back */
  valueBefore: string | null;
};

/** Is this a box the user types into? */
export function isField(el: Element | null): boolean {
  return (
    el instanceof HTMLInputElement ||
    el instanceof HTMLTextAreaElement ||
    el instanceof HTMLSelectElement ||
    (el instanceof HTMLElement && el.isContentEditable)
  );
}

/**
 * Calls `onScan` for every scan while `enabled`. Return true when the scan was used:
 * its Enter key is then swallowed so it doesn't submit a form or press a button.
 */
export function useBarcodeScanner(onScan: (scan: Scan) => boolean, enabled = true) {
  const handle = useEffectEvent(onScan);

  useEffect(() => {
    if (!enabled) return;
    let buffer = "";
    let first = 0;
    let last = 0;
    let target: Element | null = null;
    let valueBefore: string | null = null;

    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const now = performance.now();

      if (e.key === "Enter") {
        const n = buffer.length;
        const fast = n >= MIN_LENGTH && now - last < 100 && (last - first) / Math.max(n - 1, 1) < MAX_AVG_MS;
        const code = fast ? cleanBarcode(buffer) : null;
        buffer = "";
        if (code && handle({ code, target, valueBefore })) {
          e.preventDefault();
          e.stopPropagation();
        }
        return;
      }

      if (e.key.length !== 1) return; // Shift and other keys carry no character
      if (now - last > MAX_GAP_MS) {
        buffer = "";
        first = now;
        target = document.activeElement;
        valueBefore =
          target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement ? target.value : null;
      }
      buffer += e.key;
      last = now;
    };

    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [enabled]);
}

let audio: AudioContext | null = null;

/** Short high beep for a found product, low buzz for an unknown barcode. */
export function beep(ok = true) {
  try {
    audio ??= new AudioContext();
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = ok ? "sine" : "square";
    osc.frequency.value = ok ? 1400 : 220;
    gain.gain.value = ok ? 0.08 : 0.05;
    osc.connect(gain).connect(audio.destination);
    osc.start();
    osc.stop(audio.currentTime + (ok ? 0.09 : 0.3));
  } catch {
    // No sound available; the on-screen message still shows
  }
}
