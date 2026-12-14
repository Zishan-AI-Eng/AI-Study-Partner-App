"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowRight,
  BookOpen,
  FileText,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from "lucide-react";
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { deleteDocument, getDocuments, resetDemoData } from "@/lib/api";
import { Document } from "@/lib/types";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  IconTile,
  Modal,
  ProgressRing,
  Skeleton,
} from "@/components/ui";

function DocumentsContent({ initialQuery }: { initialQuery: string }) {
  const router = useRouter();

  const [docs, setDocs] = useState<Document[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState(initialQuery);
  const [sourceFilter, setSourceFilter] = useState<"all" | "pdf" | "text">("all");
  const [sort, setSort] = useState<"newest" | "oldest" | "title">("newest");
  const [deleteTarget, setDeleteTarget] = useState<Document | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadDocuments = useCallback(async () => {
    setLoading(true);
    try {
      const items = await getDocuments();
      setDocs(items);
    } catch {
      toast.error("Unable to load your library.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    getDocuments()
      .then((items) => {
        if (!cancelled) setDocs(items);
      })
      .catch(() => {
        if (!cancelled) toast.error("Unable to load your library.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return docs
      .filter((doc) => {
        if (sourceFilter !== "all" && doc.sourceType !== sourceFilter) return false;
        if (!needle) return true;
        return (
          doc.title.toLowerCase().includes(needle) ||
          doc.summary.toLowerCase().includes(needle) ||
          doc.keyPoints.some((kp) => kp.toLowerCase().includes(needle))
        );
      })
      .sort((a, b) => {
        if (sort === "title") return a.title.localeCompare(b.title);
        if (sort === "oldest") return Date.parse(a.createdAt) - Date.parse(b.createdAt);
        return Date.parse(b.createdAt) - Date.parse(a.createdAt);
      });
  }, [docs, query, sourceFilter, sort]);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteDocument(deleteTarget.id);
      setDocs((prev) => prev.filter((item) => item.id !== deleteTarget.id));
      toast.success("Study guide deleted");
      setDeleteTarget(null);
    } catch {
      toast.error("Unable to delete study guide.");
    } finally {
      setDeleting(false);
    }
  };

  const handleLoadSamples = async () => {
    try {
      await resetDemoData();
      toast.success("Sample library loaded");
      await loadDocuments();
    } catch {
      toast.error("Unable to load sample library.");
    }
  };

  return (
    <div className="space-y-6 sm:space-y-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-[clamp(2rem,6vw,2.5rem)] font-bold tracking-tight text-[var(--foreground)]">
            Study library
          </h1>
          <p className="mt-2 text-[var(--muted)]">
            Browse, search, and practice all of your study guides.
          </p>
        </div>
        <Link href="/upload">
          <Button>
            <Plus size={18} />
            Upload notes
          </Button>
        </Link>
      </div>

      <Card className="p-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-center">
          <div className="flex h-11 flex-1 items-center gap-2 rounded-xl border hairline bg-[var(--background)] px-3 focus-within:border-[var(--primary)] focus-within:ring-2 focus-within:ring-[var(--primary)]/20">
            <Search size={16} className="shrink-0 text-[var(--muted)]" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Filter by title, summary, or key point…"
              aria-label="Filter library"
              className="search-input field-input h-full w-full border-0 bg-transparent p-0 text-sm text-[var(--foreground)] outline-none placeholder:text-[var(--muted)]"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <select
              value={sourceFilter}
              onChange={(event) => setSourceFilter(event.target.value as "all" | "pdf" | "text")}
              aria-label="Filter by source type"
              className="h-11 rounded-xl border hairline bg-[var(--surface)] px-3 text-sm text-[var(--foreground)] outline-none"
            >
              <option value="all">All sources</option>
              <option value="pdf">PDF uploads</option>
              <option value="text">Pasted notes</option>
            </select>
            <select
              value={sort}
              onChange={(event) => setSort(event.target.value as "newest" | "oldest" | "title")}
              aria-label="Sort documents"
              className="h-11 rounded-xl border hairline bg-[var(--surface)] px-3 text-sm text-[var(--foreground)] outline-none"
            >
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
              <option value="title">Title (A–Z)</option>
            </select>
          </div>
        </div>
      </Card>

      {loading ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((item) => (
            <Card key={item} className="space-y-4 p-5">
              <Skeleton className="h-10 w-10" />
              <Skeleton className="h-5 w-3/4" />
              <Skeleton className="h-14 w-full" />
            </Card>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          title={docs.length === 0 ? "Your library is empty" : "No matching study guides"}
          description={
            docs.length === 0
              ? "Upload a PDF or paste lecture notes to generate summaries, flashcards, and quizzes."
              : "Try clearing your search or changing the source filter."
          }
          action={
            docs.length === 0 ? (
              <div className="flex flex-wrap justify-center gap-2">
                <Link href="/upload">
                  <Button>
                    <Sparkles size={16} />
                    Upload notes
                  </Button>
                </Link>
                <Button variant="secondary" onClick={handleLoadSamples}>
                  Load sample library
                </Button>
              </div>
            ) : (
              <Button
                variant="secondary"
                onClick={() => {
                  setQuery("");
                  setSourceFilter("all");
                  router.replace("/documents");
                }}
              >
                Reset filters
              </Button>
            )
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((doc) => {
            const pct = doc.lastScorePct ?? 0;
            return (
              <Card key={doc.id} className="interactive flex flex-col p-5">
                <div className="flex items-start justify-between">
                  <IconTile icon={doc.sourceType === "pdf" ? FileText : BookOpen} />
                  <ProgressRing value={pct} size={44} stroke={4}>
                    <span className="text-[10px] font-bold text-[var(--foreground)]">
                      {doc.lastScorePct !== null && doc.lastScorePct !== undefined ? `${pct}%` : "—"}
                    </span>
                  </ProgressRing>
                </div>

                <h2 className="mt-4 line-clamp-1 font-semibold text-[var(--foreground)]">
                  {doc.title}
                </h2>
                <p className="mt-2 line-clamp-2 flex-1 text-sm leading-6 text-[var(--muted)]">
                  {doc.summary}
                </p>

                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <Badge>{doc.questionCount} questions</Badge>
                  <Badge tone="slate">{doc.sourceType === "pdf" ? "PDF" : "Notes"}</Badge>
                </div>

                <div className="mt-4 flex items-center justify-between border-t hairline pt-4">
                  <div className="flex items-center gap-3">
                    <Link
                      href={`/documents/${doc.id}`}
                      className="inline-flex items-center gap-1 text-sm font-semibold text-[var(--primary-dark)] hover:underline"
                    >
                      Open <ArrowRight size={14} />
                    </Link>
                    <Link
                      href={`/quiz/${doc.quizId}`}
                      className="text-sm font-medium text-[var(--muted)] hover:text-[var(--foreground)]"
                    >
                      Quiz
                    </Link>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(doc)}
                    aria-label={`Delete ${doc.title}`}
                    className="grid h-9 w-9 place-items-center rounded-lg text-[var(--muted)] hover:bg-[var(--danger)]/10 hover:text-[var(--danger)]"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {deleteTarget && (
        <Modal title="Delete this study guide?" onClose={() => setDeleteTarget(null)}>
          <p className="text-sm leading-6 text-[var(--muted)]">
            This will permanently remove <strong>{deleteTarget.title}</strong>, its quiz, and
            related quiz history.
          </p>
          <div className="mt-6 flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button variant="danger" loading={deleting} onClick={handleDelete}>
              Delete document
            </Button>
          </div>
        </Modal>
      )}
    </div>
  );
}

function DocumentsWithQuery() {
  const searchParams = useSearchParams();
  const initialQuery = searchParams.get("q") ?? "";
  return <DocumentsContent key={initialQuery} initialQuery={initialQuery} />;
}

export default function DocumentsPage() {
  return (
    <Suspense
      fallback={
        <div className="grid min-h-[40vh] place-items-center">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-[var(--sky)] border-t-[var(--primary-dark)]" />
        </div>
      }
    >
      <DocumentsWithQuery />
    </Suspense>
  );
}
