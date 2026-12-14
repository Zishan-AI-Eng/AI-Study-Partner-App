"use client";

import Link from "next/link";
import { AlertTriangle, RotateCcw } from "lucide-react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="grid min-h-[100dvh] place-items-center bg-[var(--background)] px-6 py-16 text-center">
      <div className="max-w-md rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-8 shadow-xl">
        <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-[var(--danger)]/10 text-[var(--danger)]">
          <AlertTriangle size={28} />
        </div>
        <h1 className="mt-5 text-2xl font-bold tracking-tight text-[var(--foreground)]">
          Something went wrong
        </h1>
        <p className="mt-2 text-sm leading-6 text-[var(--muted)]">
          {error.message || "An unexpected error occurred while loading this page."}
        </p>
        <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
          <button
            type="button"
            onClick={reset}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[var(--primary-action)] px-5 py-2.5 text-sm font-semibold text-[var(--orange-button-text)] hover:bg-[var(--primary-dark)]"
          >
            <RotateCcw size={16} />
            Try again
          </button>
          <Link
            href="/dashboard"
            className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] px-5 py-2.5 text-sm font-semibold text-[var(--foreground)] hover:bg-[var(--surface-muted)]"
          >
            Dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}
