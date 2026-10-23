"use client";
import { useEffect } from "react";

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => console.error(error), [error]);
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-4 text-center">
      <h1 className="text-3xl font-bold">Something went wrong</h1>
      <p className="mt-2 max-w-sm text-muted">
        The page couldn&apos;t load. Check the internet connection and try again. Nothing you saved earlier is lost.
      </p>
      <button onClick={reset} className="mt-6 min-h-11 rounded-field bg-retail px-5 font-semibold text-white">
        Try again
      </button>
    </main>
  );
}
