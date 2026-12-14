"use client";

import Link from "next/link";
import {
  ArrowLeft,
  BookOpen,
  Check,
  Clipboard,
  Clock3,
  Copy,
  FileQuestion,
  Trash2,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { toast } from "sonner";
import { deleteDocument, getDocument } from "@/lib/api";
import { Document, Result } from "@/lib/types";
import { Badge, Button, Card, EmptyState, Modal } from "@/components/ui";

export default function DocumentPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [doc, setDoc] = useState<Document | null>(null);
  const [last, setLast] = useState<Result | null>(null);
  const [loadedId, setLoadedId] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [flippedIds, setFlippedIds] = useState<Record<string, boolean>>({});
  const loading = loadedId !== id;

  useEffect(() => {
    let cancelled = false;
    getDocument(id)
      .then((payload) => {
        if (cancelled) return;
        setDoc(payload?.document ?? null);
        setLast(payload?.lastResult ?? null);
      })
      .catch(() => {
        if (!cancelled) {
          setDoc(null);
          setLast(null);
        }
      })
      .finally(() => {
        if (!cancelled) setLoadedId(id);
      });

    return () => {
      cancelled = true;
    };
  }, [id]);

  if (loading) {
    return (
      <div className="grid min-h-[50vh] place-items-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-[var(--sky)] border-t-[var(--primary-dark)]" />
      </div>
    );
  }

  if (!doc) {
    return (
      <EmptyState
        title="Study guide not found"
        description="This document may have been deleted or the link is no longer valid."
        action={
          <Link href="/documents">
            <Button>Back to library</Button>
          </Link>
        }
      />
    );
  }

  const remove = async () => {
    setDeleting(true);
    try {
      await deleteDocument(doc.id);
      toast.success("Document deleted");
      router.push("/documents");
    } catch {
      toast.error("Unable to delete document.");
      setDeleting(false);
    }
  };

  const toggleFlip = (cardId: string) => {
    setFlippedIds((prev) => ({ ...prev, [cardId]: !prev[cardId] }));
  };

  const generatorLabel =
    doc.generator === "gemini"
      ? "Gemini AI"
      : doc.generator === "openai"
        ? "OpenAI"
        : "StudyAI Engine";

  return (
    <div className="space-y-6 pb-20 sm:space-y-8 lg:pb-0">
      <Link
        href="/documents"
        className="flex items-center gap-2 text-sm font-medium text-[var(--muted)] hover:text-[var(--primary-dark)]"
      >
        <ArrowLeft size={16} />
        Library / {doc.title}
      </Link>

      <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-start">
        <div>
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-2 rounded-full bg-[var(--sky-soft)] px-3 py-1 text-xs font-bold text-[var(--primary-dark)] dark:bg-[var(--sky-deep)] dark:text-[var(--lilac)]">
              <BookOpen size={13} /> Study guide
            </span>
            <Badge tone="slate">{doc.sourceType === "pdf" ? "PDF upload" : "Pasted notes"}</Badge>
            <Badge>{generatorLabel}</Badge>
          </div>
          <h1 className="text-[clamp(2rem,6vw,2.5rem)] font-bold tracking-tight text-[var(--foreground)]">
            {doc.title}
          </h1>
          <p className="mt-3 text-sm text-[var(--muted)]">
            Created{" "}
            {new Date(doc.createdAt).toLocaleDateString(undefined, {
              month: "long",
              day: "numeric",
              year: "numeric",
            })}
          </p>
        </div>

        <div className="flex gap-2">
          <Link href={`/quiz/${doc.quizId}`}>
            <Button>
              <FileQuestion size={17} />
              Take Quiz
            </Button>
          </Link>
          <Button variant="danger" onClick={() => setConfirm(true)}>
            <Trash2 size={16} />
            Delete
          </Button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          <Card className="p-6 sm:p-8">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="rounded-xl bg-[var(--sky-soft)] p-2.5 text-[var(--primary-dark)] dark:bg-[var(--sky-deep)]">
                  <BookOpen size={19} />
                </div>
                <h2 className="text-lg font-bold text-[var(--foreground)]">AI Summary</h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(doc.summary);
                  toast.success("Summary copied");
                }}
                className="flex items-center gap-2 text-sm font-semibold text-[var(--primary-dark)]"
              >
                <Copy size={15} />
                Copy
              </button>
            </div>
            <p className="mt-6 text-[15px] leading-8 text-[var(--muted)]">{doc.summary}</p>
          </Card>

          <Card className="p-6 sm:p-8">
            <h2 className="text-lg font-bold text-[var(--foreground)]">Key points</h2>
            <ul className="mt-5 space-y-4">
              {doc.keyPoints.map((point) => (
                <li
                  key={point}
                  className="flex gap-3 text-sm leading-6 text-[var(--muted)]"
                >
                  <span className="mt-1 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-[var(--success)]/10 text-[var(--success)] dark:bg-[var(--success)]/20">
                    <Check size={13} />
                  </span>
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </Card>

          <div>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-[var(--foreground)]">Flashcards</h2>
              <span className="text-xs text-[var(--muted)]">Click, tap, or hover to flip</span>
            </div>
            <div className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2 sm:grid sm:grid-cols-2 sm:overflow-visible">
              {doc.flashcards.map((card, index) => {
                const flipped = Boolean(flippedIds[card.id]);
                return (
                  <button
                    type="button"
                    key={card.id}
                    onClick={() => toggleFlip(card.id)}
                    aria-pressed={flipped}
                    className="flip-card h-44 min-w-[min(82vw,19rem)] snap-start text-left focus-visible:outline-none sm:min-w-0"
                  >
                    <div
                      className="flip-inner relative h-full w-full"
                      style={flipped ? { transform: "rotateY(180deg)" } : undefined}
                    >
                      <div className="flip-front absolute inset-0 flex flex-col justify-between rounded-2xl border hairline bg-[var(--surface)] p-5 shadow-sm">
                        <div className="flex items-center justify-between">
                          <Badge>Card {index + 1}</Badge>
                          <span className="text-[11px] text-[var(--muted)]">Tap to reveal</span>
                        </div>
                        <p className="text-sm font-semibold leading-6 text-[var(--foreground)]">
                          {card.front}
                        </p>
                      </div>
                      <div className="flip-back absolute inset-0 flex flex-col justify-between rounded-2xl bg-[var(--primary)] p-5 text-[var(--orange-button-text)] shadow-lg">
                        <p className="text-xs font-semibold uppercase tracking-wider opacity-80">
                          Answer
                        </p>
                        <p className="text-sm leading-6">{card.back}</p>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <Card className="h-fit p-6 lg:sticky lg:top-24">
          <h2 className="text-lg font-bold text-[var(--foreground)]">Quiz info</h2>
          <div className="mt-5 space-y-4">
            <div className="flex items-center justify-between text-sm">
              <span className="flex items-center gap-2 text-[var(--muted)]">
                <Clipboard size={16} />
                Questions
              </span>
              <strong className="text-[var(--foreground)]">{doc.questionCount}</strong>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="flex items-center gap-2 text-[var(--muted)]">
                <Clock3 size={16} />
                Estimated time
              </span>
              <strong className="text-[var(--foreground)]">{doc.estimatedMinutes} min</strong>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-[var(--muted)]">Last score</span>
              {last ? (
                <Badge
                  tone={
                    last.score / last.total >= 0.7
                      ? "green"
                      : last.score / last.total >= 0.4
                        ? "amber"
                        : "rose"
                  }
                >
                  {Math.round((last.score / last.total) * 100)}%
                </Badge>
              ) : (
                <span className="text-[var(--muted)]">Not attempted</span>
              )}
            </div>
          </div>

          <Link
            href={`/quiz/${doc.quizId}`}
            className="fixed inset-x-4 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-30 block lg:static lg:mt-6"
          >
            <Button className="h-11 w-full">Start practice</Button>
          </Link>
        </Card>
      </div>

      {confirm && (
        <Modal title="Delete this study guide?" onClose={() => setConfirm(false)}>
          <p className="text-sm leading-6 text-[var(--muted)]">
            This will remove the document, its quiz, and any recorded quiz results from your
            workspace.
          </p>
          <div className="mt-6 flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setConfirm(false)}>
              Cancel
            </Button>
            <Button variant="danger" loading={deleting} onClick={remove}>
              Delete document
            </Button>
          </div>
        </Modal>
      )}
    </div>
  );
}
