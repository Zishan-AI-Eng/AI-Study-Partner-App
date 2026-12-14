"use client";

import Link from "next/link";
import { ArrowRight, BarChart3, SlidersHorizontal, Trophy } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { toast } from "sonner";
import { getResults } from "@/lib/api";
import { Result } from "@/lib/types";
import { Badge, Button, Card, CountUp, EmptyState, IconTile } from "@/components/ui";

const average = (items: Result[]) =>
  items.length
    ? Math.round(
        items.reduce((sum, result) => sum + (result.score / result.total) * 100, 0) / items.length,
      )
    : null;

function formatDuration(seconds: number): string {
  const safe = Math.max(1, Math.round(seconds || 1));
  if (safe < 60) return `${safe}s`;
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return secs > 0 ? `${mins}m ${secs}s` : `${mins}m`;
}

export default function History() {
  const [results, setResults] = useState<Result[]>([]);
  const [filter, setFilter] = useState("all");
  const [sort, setSort] = useState("latest");
  const [today, setToday] = useState(0);

  useEffect(() => {
    getResults()
      .then(setResults)
      .catch(() => toast.error("Unable to load quiz history."));
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => setToday(Date.now()), 0);
    return () => window.clearTimeout(timer);
  }, []);

  const docs = useMemo(
    () => Array.from(new Set(results.map((result) => result.documentTitle))),
    [results],
  );

  const filtered = useMemo(
    () =>
      results
        .filter((result) => filter === "all" || result.documentTitle === filter)
        .sort((a, b) =>
          sort === "latest"
            ? Date.parse(b.takenAt) - Date.parse(a.takenAt)
            : Date.parse(a.takenAt) - Date.parse(b.takenAt),
        ),
    [results, filter, sort],
  );

  const chart = useMemo(
    () =>
      results
        .slice()
        .sort((a, b) => Date.parse(a.takenAt) - Date.parse(b.takenAt))
        .map((result) => ({
          date: new Intl.DateTimeFormat("en-GB", {
            month: "short",
            day: "numeric",
            timeZone: "UTC",
          }).format(new Date(result.takenAt)),
          score: Math.round((result.score / result.total) * 100),
        })),
    [results],
  );

  const avg = average(results);
  const best = results.length
    ? Math.max(...results.map((result) => Math.round((result.score / result.total) * 100)))
    : null;

  const now = today;
  const lastWeek = results.filter((result) => now - Date.parse(result.takenAt) <= 7 * 86400000);
  const previousWeek = results.filter(
    (result) =>
      now - Date.parse(result.takenAt) > 7 * 86400000 &&
      now - Date.parse(result.takenAt) <= 14 * 86400000,
  );
  const trend =
    lastWeek.length && previousWeek.length
      ? Math.round((average(lastWeek) ?? 0) - (average(previousWeek) ?? 0))
      : null;

  const formatDate = (value: string) =>
    new Intl.DateTimeFormat("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    }).format(new Date(value));

  return (
    <div className="space-y-6 sm:space-y-8">
      <div>
        <h1 className="text-[clamp(2rem,6vw,2.5rem)] font-bold tracking-tight text-[var(--foreground)]">
          Progress
        </h1>
        <p className="mt-3 text-[var(--muted)]">
          A calm view of the work you&apos;ve put in so far.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: "Average score", value: avg, sub: "Across all sessions" },
          { label: "Best score", value: best, sub: "Personal high" },
          { label: "Total quizzes", value: results.length, sub: "Practice sessions" },
        ].map(({ label, value, sub }) => (
          <Card key={label} className="interactive p-5">
            <IconTile icon={label === "Average score" ? BarChart3 : Trophy} />
            <p className="mt-5 text-sm text-[var(--muted)]">{label}</p>
            <p className="mt-2 tabular-nums text-[clamp(1.75rem,5vw,2.25rem)] font-bold text-[var(--foreground)]">
              {value === null ? (
                "—"
              ) : (
                <CountUp value={value} suffix={label.includes("score") ? "%" : ""} />
              )}
            </p>
            <p className="mt-2 text-xs text-[var(--muted)]">{sub}</p>
          </Card>
        ))}

        <Card className="interactive p-5">
          {trend === null ? (
            <>
              <p className="text-sm font-semibold text-[var(--foreground)]">Trend</p>
              <p className="mt-3 text-[clamp(1.75rem,5vw,2.25rem)] font-bold text-[var(--foreground)]">
                —
              </p>
              <p className="mt-2 text-xs text-[var(--muted)]">
                Complete quizzes across multiple weeks to see your trend
              </p>
            </>
          ) : (
            <>
              <div
                className={`flex items-center gap-2 ${
                  trend > 0
                    ? "text-[var(--success)]"
                    : trend < 0
                      ? "text-[var(--danger)]"
                      : "text-[var(--muted)]"
                }`}
              >
                <ArrowRight
                  size={18}
                  className={trend > 0 ? "-rotate-45" : trend < 0 ? "rotate-45" : ""}
                />
                <span className="text-sm font-semibold">Trend</span>
              </div>
              <p className="mt-3 text-[clamp(1.75rem,5vw,2.25rem)] font-bold text-[var(--foreground)]">
                {trend > 0 ? "+" : ""}
                {trend}%
              </p>
              <p className="mt-2 text-xs text-[var(--muted)]">Last 7 days vs previous 7</p>
            </>
          )}
        </Card>
      </div>

      <Card className="p-6 sm:p-8">
        <div className="mb-7 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-[var(--foreground)]">Score over time</h2>
            <p className="mt-1 text-sm text-[var(--muted)]">Your consistency at a glance.</p>
          </div>
          <IconTile icon={Trophy} />
        </div>

        <div className="h-[12.5rem] w-full sm:h-72">
          {chart.length ? (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chart}>
                <defs>
                  <linearGradient id="scoreFillPremium" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--primary)" stopOpacity={0.34} />
                    <stop offset="100%" stopColor="var(--primary)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="var(--border)" vertical={false} />
                <XAxis
                  dataKey="date"
                  tickLine={false}
                  axisLine={false}
                  tick={{ fontSize: 12, fill: "var(--muted)" }}
                />
                <YAxis
                  domain={[0, 100]}
                  tickLine={false}
                  axisLine={false}
                  tick={{ fontSize: 12, fill: "var(--muted)" }}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: 14,
                    border: "1px solid var(--border)",
                    background: "var(--surface)",
                    color: "var(--foreground)",
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="score"
                  stroke="var(--primary-dark)"
                  strokeWidth={3}
                  fill="url(#scoreFillPremium)"
                />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <div className="grid h-full place-items-center text-center text-sm text-[var(--muted)]">
              <div>
                <p>Take a quiz to see your score trend</p>
                <Link href="/documents" className="mt-3 inline-flex">
                  <Button variant="secondary">Open a document</Button>
                </Link>
              </div>
            </div>
          )}
        </div>
      </Card>

      <section>
        <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <h2 className="text-xl font-bold text-[var(--foreground)]">Quiz history</h2>
            <p className="mt-1 text-sm text-[var(--muted)]">
              Review previous attempts and keep going.
            </p>
          </div>
          {results.length > 0 && (
            <div className="flex max-w-full gap-2 overflow-visible pb-1">
              <div className="flex min-w-max items-center gap-2 rounded-xl border hairline bg-[var(--surface)] px-3">
                <SlidersHorizontal size={15} className="text-[var(--muted)]" />
                <select
                  value={filter}
                  onChange={(event) => setFilter(event.target.value)}
                  className="bg-transparent py-2 text-sm text-[var(--foreground)] outline-none"
                >
                  <option value="all">All documents</option>
                  {docs.map((doc) => (
                    <option key={doc} value={doc}>
                      {doc}
                    </option>
                  ))}
                </select>
              </div>
              <select
                value={sort}
                onChange={(event) => setSort(event.target.value)}
                className="min-w-max rounded-xl border hairline bg-[var(--surface)] px-3 py-2 text-sm text-[var(--foreground)] outline-none"
              >
                <option value="latest">Latest first</option>
                <option value="oldest">Oldest first</option>
              </select>
            </div>
          )}
        </div>

        {filtered.length ? (
          <Card className="overflow-hidden">
            <div className="hidden grid-cols-[1fr_90px_90px_80px_120px_70px] gap-4 border-b hairline bg-[var(--surface-muted)] px-5 py-3 text-[10px] font-bold uppercase tracking-[.16em] text-[var(--muted)] sm:grid">
              <span>Document</span>
              <span>Score</span>
              <span>Percent</span>
              <span>Time</span>
              <span>Date</span>
              <span />
            </div>
            {filtered.map((result) => (
              <div
                key={result.id}
                className="grid gap-2 border-b hairline px-5 py-4 transition last:border-0 hover:bg-[var(--surface-muted)] sm:grid-cols-[1fr_90px_90px_80px_120px_70px] sm:items-center sm:gap-4"
              >
                <div>
                  <p className="line-clamp-1 text-sm font-semibold text-[var(--foreground)]">
                    {result.documentTitle}
                  </p>
                  <p className="mt-1 text-xs text-[var(--muted)] sm:hidden">
                    {formatDate(result.takenAt)} · {formatDuration(result.durationSeconds)}
                  </p>
                </div>
                <span className="text-sm text-[var(--muted)]">
                  {result.score} / {result.total}
                </span>
                <div>
                  <Badge
                    tone={
                      result.score / result.total >= 0.7
                        ? "green"
                        : result.score / result.total >= 0.4
                          ? "amber"
                          : "rose"
                    }
                  >
                    {Math.round((result.score / result.total) * 100)}%
                  </Badge>
                </div>
                <span className="hidden text-sm text-[var(--muted)] sm:block">
                  {formatDuration(result.durationSeconds)}
                </span>
                <span className="hidden text-sm text-[var(--muted)] sm:block">
                  {formatDate(result.takenAt)}
                </span>
                <Link
                  href={`/quiz/${result.quizId}`}
                  className="text-sm font-semibold text-[var(--primary-dark)]"
                >
                  Retake
                </Link>
              </div>
            ))}
          </Card>
        ) : (
          <EmptyState
            title="Your progress starts here"
            description="Complete a quiz to start building your history."
          />
        )}
      </section>
    </div>
  );
}
