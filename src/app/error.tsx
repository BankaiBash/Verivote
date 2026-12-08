"use client";

import { useEffect } from "react";

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <div className="mx-auto max-w-md rounded-lg border border-line bg-slate p-8 text-center">
      <h1 className="text-lg font-semibold">Something went wrong</h1>
      <p className="mt-2 text-sm text-muted">An unexpected error occurred. Your data was not changed.</p>
      <button onClick={reset} className="mt-6 rounded bg-ink px-4 py-2 text-sm font-medium text-obsidian hover:opacity-90">
        Try again
      </button>
    </div>
  );
}
