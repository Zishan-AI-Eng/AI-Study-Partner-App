import Link from "next/link";
import { ArrowLeft, Compass } from "lucide-react";

export default function NotFound() {
  return (
    <div className="grid min-h-[100dvh] place-items-center bg-[var(--background)] px-6 py-16 text-center">
      <div className="max-w-md rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-8 shadow-xl">
        <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-[var(--active-nav)] text-[var(--active-nav-text)]">
          <Compass size={28} />
        </div>
        <p className="mt-5 text-xs font-bold uppercase tracking-widest text-[var(--primary)]">
          404 · Page not found
        </p>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-[var(--foreground)]">
          We couldn&apos;t find that study page
        </h1>
        <p className="mt-2 text-sm leading-6 text-[var(--muted)]">
          The study guide or link you requested may have been moved or deleted.
        </p>
        <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
          <Link
            href="/dashboard"
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[var(--primary-action)] px-5 py-2.5 text-sm font-semibold text-[var(--orange-button-text)] hover:bg-[var(--primary-dark)]"
          >
            <ArrowLeft size={16} />
            Go to dashboard
          </Link>
          <Link
            href="/"
            className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] px-5 py-2.5 text-sm font-semibold text-[var(--foreground)] hover:bg-[var(--surface-muted)]"
          >
            Landing page
          </Link>
        </div>
      </div>
    </div>
  );
}
