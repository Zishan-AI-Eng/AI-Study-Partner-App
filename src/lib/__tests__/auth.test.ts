import { describe, expect, it } from "vitest";
import {
  createSessionToken,
  hashPassword,
  verifyPassword,
  verifySessionToken,
} from "@/lib/server/auth";

describe("server auth utilities", () => {
  it("hashes and verifies passwords correctly while rejecting wrong passwords", () => {
    const { hash, salt } = hashPassword("super-secret-123");
    expect(hash).not.toBe("super-secret-123");
    expect(verifyPassword("super-secret-123", hash, salt)).toBe(true);
    expect(verifyPassword("wrong-password", hash, salt)).toBe(false);
  });

  it("signs and verifies valid session tokens and rejects tampered or expired tokens", () => {
    const token = createSessionToken("user-42", 3600, {
      email: "user42@example.com",
      name: "User 42",
    });
    expect(verifySessionToken(token)).toEqual({
      userId: "user-42",
      email: "user42@example.com",
      name: "User 42",
    });

    const tampered = `${token.slice(0, -3)}xyz`;
    expect(verifySessionToken(tampered)).toBeNull();

    const expired = createSessionToken("user-42", -10);
    expect(verifySessionToken(expired)).toBeNull();
  });
});
