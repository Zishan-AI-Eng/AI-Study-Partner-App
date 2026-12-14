"use client";

import { motion } from "framer-motion";
import { CheckCircle2, FileText, FileUp, Sparkles, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { Button, Card, IconTile, ProgressBar } from "@/components/ui";
import { createDocument } from "@/lib/api";

const STEPS = [
  "Extracting text",
  "Generating summary & key points",
  "Building flashcards & quiz",
  "Done",
];

export default function Upload() {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const titleInputRef = useRef<HTMLInputElement>(null);
  const [tab, setTab] = useState<"pdf" | "text">("pdf");
  const [title, setTitle] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [text, setText] = useState("");
  const [processing, setProcessing] = useState(false);
  const [step, setStep] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [errors, setErrors] = useState({ title: "", source: "" });

  const chooseFile = (candidate: File) => {
    const isPdf =
      candidate.type === "application/pdf" || candidate.name.toLowerCase().endsWith(".pdf");
    if (!isPdf) {
      toast.error("Please choose a PDF file.");
      return;
    }
    if (candidate.size > 10 * 1024 * 1024) {
      toast.error("PDFs must be smaller than 10MB.");
      return;
    }
    setFile(candidate);
    setErrors((current) => ({ ...current, source: "" }));
    if (!title.trim()) {
      setTitle(candidate.name.replace(/\.pdf$/i, "").replace(/[_-]+/g, " "));
    }
  };

  const submit = async () => {
    const nextErrors = {
      title: title.trim() ? "" : "Add a title for your study guide",
      source:
        tab === "pdf"
          ? file
            ? ""
            : "Choose a PDF file"
          : text.trim().length >= 30
            ? ""
            : "Paste at least 30 characters of notes",
    };
    setErrors(nextErrors);
    if (nextErrors.title || nextErrors.source) {
      if (nextErrors.title) titleInputRef.current?.focus();
      return;
    }

    setProcessing(true);
    setStep(0);
    const timer = window.setInterval(() => {
      setStep((prev) => Math.min(prev + 1, 2));
    }, 650);

    try {
      const created = await createDocument(title.trim(), tab === "pdf" ? file! : text.trim());
      window.clearInterval(timer);
      setStep(3);
      toast.success("Study guide, flashcards, and quiz ready!");
      router.push(`/documents/${created.id}`);
    } catch (error) {
      window.clearInterval(timer);
      const message =
        error instanceof Error ? error.message : "Unable to generate a study guide.";
      toast.error(message);
      setErrors((current) => ({ ...current, source: message }));
      setProcessing(false);
      setStep(0);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="mx-auto max-w-4xl space-y-6 sm:space-y-8"
    >
      <div>
        <h1 className="text-[clamp(2rem,6vw,2.5rem)] font-bold tracking-tight text-[var(--foreground)]">
          Upload notes
        </h1>
        <p className="mt-3 max-w-2xl text-[var(--muted)]">
          Upload a PDF or paste your notes. StudyAI creates a summary, flashcards, and a quiz.
        </p>
      </div>

      {processing ? (
        <Card className="overflow-hidden p-8 sm:p-12">
          <div className="mx-auto max-w-lg text-center">
            <IconTile icon={Sparkles} variant="solid" className="mx-auto h-16 w-16 rounded-2xl" />
            <h2 className="mt-6 text-2xl font-bold text-[var(--foreground)]">
              Building your study guide
            </h2>
            <p className="mt-2 text-sm text-[var(--muted)]">
              Extracting key concepts, flashcards, and recall questions.
            </p>
            <ProgressBar value={(step + 1) * 25} className="mt-9" />
            <div className="mt-7 space-y-4 text-left">
              {STEPS.map((label, index) => (
                <div
                  key={label}
                  className={`flex items-center gap-3 text-sm font-medium ${
                    index <= step
                      ? "text-[var(--primary-dark)] dark:text-[var(--lilac)]"
                      : "text-[var(--muted)]"
                  }`}
                >
                  {index <= step ? (
                    <CheckCircle2 size={18} />
                  ) : (
                    <span className="h-[18px] w-[18px] rounded-full border-2 border-current" />
                  )}
                  {label}
                  {index === step && step < 3 && (
                    <span className="ml-auto text-xs text-[var(--muted)]">In progress</span>
                  )}
                </div>
              ))}
            </div>
          </div>
        </Card>
      ) : (
        <Card className="p-6 sm:p-9">
          <label className="block text-sm font-semibold text-[var(--foreground)]">
            Study guide title
            <input
              ref={titleInputRef}
              value={title}
              onChange={(event) => {
                setTitle(event.target.value);
                setErrors((current) => ({ ...current, title: "" }));
              }}
              placeholder="e.g., Operating Systems — Process Scheduling"
              className="mt-2 min-h-11 w-full rounded-xl border hairline bg-[var(--surface)] px-4 py-3.5 text-base text-[var(--foreground)] outline-none placeholder:text-[var(--muted)] focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--sky-soft)]"
            />
            {errors.title && (
              <span className="mt-2 block text-sm text-[var(--danger)]">{errors.title}</span>
            )}
          </label>

          <div className="mt-8 flex gap-1 overflow-visible border-b hairline">
            <button
              type="button"
              onClick={() => {
                setTab("pdf");
                setErrors((current) => ({ ...current, source: "" }));
              }}
              className={`relative min-h-11 flex-1 pb-3 text-sm font-semibold ${
                tab === "pdf" ? "text-[var(--primary-dark)]" : "text-[var(--muted)]"
              }`}
            >
              Upload PDF
              {tab === "pdf" && (
                <span className="absolute inset-x-0 -bottom-px h-0.5 bg-[var(--primary)]" />
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                setTab("text");
                setErrors((current) => ({ ...current, source: "" }));
              }}
              className={`relative min-h-11 flex-1 pb-3 text-sm font-semibold ${
                tab === "text" ? "text-[var(--primary-dark)]" : "text-[var(--muted)]"
              }`}
            >
              Paste text
              {tab === "text" && (
                <span className="absolute inset-x-0 -bottom-px h-0.5 bg-[var(--primary)]" />
              )}
            </button>
          </div>

          {tab === "pdf" ? (
            <div
              onDragOver={(event) => {
                event.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(event) => {
                event.preventDefault();
                setDragging(false);
                const dropped = event.dataTransfer.files[0];
                if (dropped) chooseFile(dropped);
              }}
              onClick={() => inputRef.current?.click()}
              className={`mt-7 flex min-h-64 cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-8 text-center transition ${
                dragging
                  ? "border-[var(--primary)] bg-[var(--sky-soft)] dark:bg-[var(--sky-deep)]/30"
                  : "border-[var(--sky)] bg-[var(--sky-soft)]/40 hover:bg-[var(--sky-soft)] dark:border-[var(--sky-deep)]"
              }`}
            >
              <input
                ref={inputRef}
                type="file"
                accept=".pdf,application/pdf"
                hidden
                onChange={(event) => event.target.files?.[0] && chooseFile(event.target.files[0])}
              />
              {file ? (
                <>
                  <IconTile icon={FileText} variant="soft" />
                  <p className="mt-4 font-semibold text-[var(--foreground)]">{file.name}</p>
                  <p className="mt-1 text-sm text-[var(--muted)]">
                    {(file.size / 1024 / 1024).toFixed(2)} MB · PDF document
                  </p>
                  <button
                    type="button"
                    onClick={(event) => {
                      event.stopPropagation();
                      setFile(null);
                    }}
                    className="mt-4 flex items-center gap-1 text-sm font-semibold text-[var(--danger)]"
                  >
                    <X size={15} />
                    Remove file
                  </button>
                </>
              ) : (
                <>
                  <IconTile icon={FileUp} variant="solid" />
                  <p className="mt-4 font-semibold text-[var(--foreground)]">Drop your PDF here</p>
                  <p className="mt-1 text-sm text-[var(--muted)]">
                    or click to browse · PDF only, up to 10MB
                  </p>
                </>
              )}
            </div>
          ) : (
            <div className="mt-7 w-full">
              <textarea
                value={text}
                onChange={(event) => {
                  setText(event.target.value);
                  setErrors((current) => ({ ...current, source: "" }));
                }}
                className="h-64 w-full resize-none rounded-2xl border hairline bg-[var(--surface)] p-5 text-base leading-7 text-[var(--foreground)] outline-none placeholder:text-[var(--muted)] focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--sky-soft)]"
                placeholder="Paste your lecture notes or reading here (minimum 30 characters)..."
              />
              <p className="mt-2 text-right text-xs text-[var(--muted)]">
                {text.length.toLocaleString()} characters
              </p>
            </div>
          )}

          {errors.source && <p className="mt-2 text-sm text-[var(--danger)]">{errors.source}</p>}

          <Button
            onClick={submit}
            disabled={processing}
            className="sticky bottom-20 z-20 mt-7 h-12 w-full text-base shadow-lg sm:static sm:shadow-none"
          >
            <Sparkles size={17} />
            Generate summary and quiz
          </Button>
        </Card>
      )}
    </motion.div>
  );
}
