import { describe, expect, it } from "vitest";
import { generateLocalStudyGuide } from "@/lib/server/ai";

describe("generateLocalStudyGuide", () => {
  const sampleNotes = `
    TCP is a connection-oriented transport protocol that guarantees reliable and ordered byte-stream delivery.
    It uses sequence numbers, acknowledgments, and sliding-window flow control to prevent receivers from overflowing.
    Congestion control algorithms such as AIMD and slow start regulate the sending rate across shared routers.
    UDP is a lightweight, connectionless protocol that avoids handshakes and retransmissions for low-latency streams.
    Real-time voice and gaming applications frequently prefer UDP over TCP when occasional packet loss is acceptable.
  `;

  it("produces a clean summary, key points without double dots, flashcards, and 5 distinct MCQs", () => {
    const guide = generateLocalStudyGuide("Transport Protocols", sampleNotes);

    expect(guide.generator).toBe("local");
    expect(guide.summary.length).toBeGreaterThan(60);
    expect(guide.keyPoints.length).toBeGreaterThanOrEqual(3);
    for (const point of guide.keyPoints) {
      expect(point.endsWith(".")).toBe(false);
    }

    expect(guide.flashcards.length).toBeGreaterThanOrEqual(4);
    for (const card of guide.flashcards) {
      expect(card.front.trim().length).toBeGreaterThan(5);
      expect(card.back.trim().length).toBeGreaterThan(10);
    }

    expect(guide.questions).toHaveLength(5);
    const answerIndices = new Set<number>();
    const prompts = new Set<string>();

    for (const q of guide.questions) {
      expect(q.options).toHaveLength(4);
      expect(new Set(q.options.map((o) => o.toLowerCase())).size).toBe(4);
      expect(q.answerIndex).toBeGreaterThanOrEqual(0);
      expect(q.answerIndex).toBeLessThan(4);
      expect(q.explanation.length).toBeGreaterThan(10);
      answerIndices.add(q.answerIndex);
      prompts.add(q.question);
    }

    expect(prompts.size).toBe(5);
    expect(answerIndices.size).toBeGreaterThanOrEqual(3);
  });
});
