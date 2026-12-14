import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { hashPassword } from "@/lib/server/auth";
import {
  calculateStreakDays,
  createUser,
  createUserDocumentWithQuiz,
  deleteUserDocument,
  getUserDocumentWithLastResult,
  getUserDocuments,
  getUserQuizWithDocument,
  getUserResults,
  getUserStats,
  recordQuizResult,
} from "@/lib/server/db";

describe("database and streak operations", () => {
  let tempDir: string;

  beforeEach(async () => {
    tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "studyai-test-"));
    process.env.DATA_DIR = tempDir;
  });

  afterEach(async () => {
    delete process.env.DATA_DIR;
    await fs.rm(tempDir, { recursive: true, force: true });
  });

  it("creates users, enforces unique emails, creates/grades quizzes, and cascades deletes", async () => {
    const { hash, salt } = hashPassword("pass1234");
    const user = await createUser({
      name: "Test Learner",
      email: "learner@example.com",
      passwordHash: hash,
      passwordSalt: salt,
    });

    await expect(
      createUser({
        name: "Duplicate",
        email: "learner@example.com",
        passwordHash: hash,
        passwordSalt: salt,
      }),
    ).rejects.toThrow("already exists");

    const doc = await createUserDocumentWithQuiz(user.id, {
      title: "Virtual Memory",
      content: "Paging maps virtual pages to physical frames using a page table and TLB cache.",
      summary: "Virtual memory isolates address spaces using paging and a TLB cache.",
      keyPoints: ["Pages map to frames", "TLB accelerates translation"],
      flashcards: [{ id: "fc-1", front: "What does TLB stand for?", back: "Translation Lookaside Buffer" }],
      questions: [
        {
          id: "q-1",
          question: "Which hardware cache speeds up virtual-to-physical translation?",
          options: ["ALU", "TLB", "DMA", "IRQ"],
          answerIndex: 1,
          explanation: "The TLB caches recent page-table translations.",
        },
        {
          id: "q-2",
          question: "What does paging divide physical memory into?",
          options: ["Frames", "Sockets", "Threads", "Pipelines"],
          answerIndex: 0,
          explanation: "Physical memory is partitioned into fixed-size frames.",
        },
      ],
      estimatedMinutes: 2,
      sourceType: "text",
      generator: "local",
    });

    const filtered = await getUserDocuments(user.id, "TLB");
    expect(filtered).toHaveLength(1);
    expect(filtered[0].id).toBe(doc.id);

    const quizPayload = await getUserQuizWithDocument(user.id, doc.quizId);
    expect(quizPayload?.quiz.questions).toHaveLength(2);

    const result = await recordQuizResult(user.id, doc.quizId, [1, 0], 42);
    expect(result?.score).toBe(2);
    expect(result?.total).toBe(2);
    expect(result?.durationSeconds).toBe(42);

    const docWithResult = await getUserDocumentWithLastResult(user.id, doc.id);
    expect(docWithResult?.lastResult?.id).toBe(result?.id);
    expect(docWithResult?.document.lastScorePct).toBe(100);

    const stats = await getUserStats(user.id);
    expect(stats.totalDocuments).toBe(1);
    expect(stats.quizzesTaken).toBe(1);
    expect(stats.averageScore).toBe(100);
    expect(stats.streakDays).toBe(1);

    // Cascade delete must remove document, quiz, and results
    const deleted = await deleteUserDocument(user.id, doc.id);
    expect(deleted).toBe(true);
    expect(await getUserDocuments(user.id)).toHaveLength(0);
    expect(await getUserQuizWithDocument(user.id, doc.quizId)).toBeNull();
    expect(await getUserResults(user.id)).toHaveLength(0);
  });

  it("computes active streaks only when latest quiz is today or yesterday", () => {
    const now = new Date("2026-12-14T12:00:00.000Z");

    expect(
      calculateStreakDays(
        [
          { takenAt: "2026-12-14T08:00:00.000Z" },
          { takenAt: "2026-12-13T18:00:00.000Z" },
          { takenAt: "2026-12-12T10:00:00.000Z" },
        ],
        now,
      ),
    ).toBe(3);

    expect(
      calculateStreakDays(
        [
          { takenAt: "2026-12-13T18:00:00.000Z" },
          { takenAt: "2026-12-12T10:00:00.000Z" },
        ],
        now,
      ),
    ).toBe(2);

    // Stale streak from 4 days ago should return 0
    expect(
      calculateStreakDays(
        [
          { takenAt: "2026-12-10T18:00:00.000Z" },
          { takenAt: "2026-12-09T10:00:00.000Z" },
        ],
        now,
      ),
    ).toBe(0);
  });
});
