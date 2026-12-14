import { Document, NotificationItem, Quiz, Result, Stats, User } from "./types";

async function apiFetch<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    credentials: "include",
    cache: "no-store",
  });

  const data = (await response.json().catch(() => ({}))) as { error?: string } & T;
  if (!response.ok) {
    throw new Error(data.error || `Request failed (${response.status})`);
  }
  return data;
}

export async function login(email: string, password: string, rememberMe = false): Promise<User> {
  const data = await apiFetch<{ user: User }>("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password, rememberMe }),
  });
  return data.user;
}

export async function register(name: string, email: string, password: string): Promise<User> {
  const data = await apiFetch<{ user: User }>("/api/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, email, password }),
  });
  return data.user;
}

export async function logout(): Promise<void> {
  await apiFetch<{ ok: boolean }>("/api/auth/logout", { method: "POST" });
}

export async function getCurrentUser(): Promise<User | null> {
  try {
    const response = await fetch("/api/auth/me", {
      credentials: "include",
      cache: "no-store",
    });
    if (!response.ok) return null;
    const data = (await response.json()) as { user?: User };
    return data.user ?? null;
  } catch {
    return null;
  }
}

export async function updateProfile(payload: {
  name?: string;
  notificationsEnabled?: boolean;
  currentPassword?: string;
  newPassword?: string;
}): Promise<User> {
  const data = await apiFetch<{ user: User }>("/api/profile", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return data.user;
}

export async function deleteAccount(): Promise<boolean> {
  const data = await apiFetch<{ deleted: boolean }>("/api/profile", {
    method: "DELETE",
  });
  return data.deleted;
}

export async function getDocuments(query?: string): Promise<Document[]> {
  const qs = query?.trim() ? `?q=${encodeURIComponent(query.trim())}` : "";
  const data = await apiFetch<{ documents: Document[] }>(`/api/documents${qs}`);
  return data.documents;
}

export async function getDocument(
  id: string,
): Promise<{ document: Document; lastResult: Result | null } | null> {
  try {
    const response = await fetch(`/api/documents/${encodeURIComponent(id)}`, {
      credentials: "include",
      cache: "no-store",
    });
    if (response.status === 404 || response.status === 401) return null;
    const data = (await response.json()) as {
      document?: Document;
      lastResult?: Result | null;
      error?: string;
    };
    if (!response.ok || !data.document) {
      throw new Error(data.error || "Unable to load study guide.");
    }
    return { document: data.document, lastResult: data.lastResult ?? null };
  } catch {
    return null;
  }
}

export async function createDocument(title: string, fileOrText: File | string): Promise<Document> {
  if (typeof fileOrText === "string") {
    const data = await apiFetch<{ document: Document }>("/api/documents", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, content: fileOrText }),
    });
    return data.document;
  }

  const formData = new FormData();
  formData.append("title", title);
  formData.append("file", fileOrText);
  const data = await apiFetch<{ document: Document }>("/api/documents", {
    method: "POST",
    body: formData,
  });
  return data.document;
}

export async function deleteDocument(id: string): Promise<boolean> {
  const data = await apiFetch<{ deleted: boolean }>(
    `/api/documents/${encodeURIComponent(id)}`,
    { method: "DELETE" },
  );
  return data.deleted;
}

export async function getQuiz(id: string): Promise<{ quiz: Quiz; document: Document } | null> {
  try {
    const response = await fetch(`/api/quizzes/${encodeURIComponent(id)}`, {
      credentials: "include",
      cache: "no-store",
    });
    if (!response.ok) return null;
    const data = (await response.json()) as { quiz?: Quiz; document?: Document };
    if (!data.quiz || !data.document) return null;
    return { quiz: data.quiz, document: data.document };
  } catch {
    return null;
  }
}

export async function submitQuiz(
  quizId: string,
  answers: number[],
  durationSeconds = 1,
): Promise<Result> {
  const data = await apiFetch<{ result: Result }>(
    `/api/quizzes/${encodeURIComponent(quizId)}/submit`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ answers, durationSeconds }),
    },
  );
  return data.result;
}

export async function getResults(): Promise<Result[]> {
  const data = await apiFetch<{ results: Result[] }>("/api/results");
  return data.results;
}

export async function getStats(): Promise<Stats> {
  const data = await apiFetch<{ stats: Stats }>("/api/stats");
  return data.stats;
}

export async function getNotifications(): Promise<NotificationItem[]> {
  const data = await apiFetch<{ notifications: NotificationItem[] }>("/api/notifications");
  return data.notifications;
}

export async function markNotificationsRead(): Promise<boolean> {
  const data = await apiFetch<{ ok: boolean }>("/api/notifications", { method: "POST" });
  return data.ok;
}

export async function resetDemoData(): Promise<boolean> {
  const data = await apiFetch<{ ok: boolean }>("/api/demo/reset", { method: "POST" });
  return data.ok;
}

export async function clearAllData(): Promise<boolean> {
  const data = await apiFetch<{ ok: boolean }>("/api/demo/clear", { method: "POST" });
  return data.ok;
}

export async function requestPasswordReset(
  email: string,
): Promise<{ accepted: boolean; previewResetUrl: string | null }> {
  return apiFetch<{ accepted: boolean; previewResetUrl: string | null }>(
    "/api/auth/forgot-password",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    },
  );
}

export async function validateResetToken(token: string): Promise<boolean> {
  try {
    const data = await apiFetch<{ valid: boolean }>(
      `/api/auth/reset-password?token=${encodeURIComponent(token)}`,
    );
    return data.valid;
  } catch {
    return false;
  }
}

export async function resetPassword(
  token: string,
  newPassword: string,
): Promise<{ updated: boolean }> {
  return apiFetch<{ updated: boolean }>("/api/auth/reset-password", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token, newPassword }),
  });
}
