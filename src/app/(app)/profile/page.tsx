"use client";

import {
  Bell,
  ChevronRight,
  HelpCircle,
  KeyRound,
  LogOut,
  Moon,
  Sun,
  Trash2,
} from "lucide-react";
import { useTheme } from "next-themes";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  clearAllData,
  deleteAccount,
  getCurrentUser,
  logout,
  resetDemoData,
  updateProfile,
} from "@/lib/api";
import { User } from "@/lib/types";
import { Button, Card, Input, Modal } from "@/components/ui";

export default function Profile() {
  const router = useRouter();
  const { resolvedTheme, setTheme } = useTheme();
  const [user, setUser] = useState<User | null>(null);
  const [name, setName] = useState("");
  const [savingName, setSavingName] = useState(false);
  const [themeMounted, setThemeMounted] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);

  const [helpOpen, setHelpOpen] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);

  useEffect(() => {
    getCurrentUser().then((current) => {
      setUser(current);
      if (current) setName(current.name);
    });
  }, []);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => setThemeMounted(true));
    return () => window.cancelAnimationFrame(frame);
  }, []);

  const signOut = async () => {
    await logout();
    toast.success("Signed out");
    router.replace("/login");
  };

  const resetDemo = async () => {
    try {
      await resetDemoData();
      toast.success("Sample library restored");
      window.location.reload();
    } catch {
      toast.error("Unable to restore sample library.");
    }
  };

  const clearData = async () => {
    try {
      await clearAllData();
      toast.success("All study data cleared");
      window.location.reload();
    } catch {
      toast.error("Unable to clear study data.");
    }
  };

  const handleSaveName = async (event: React.FormEvent) => {
    event.preventDefault();
    if (name.trim().length < 2) {
      toast.error("Name must be at least 2 characters.");
      return;
    }
    setSavingName(true);
    try {
      const updated = await updateProfile({ name: name.trim() });
      setUser(updated);
      toast.success("Profile updated");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to update profile.");
    } finally {
      setSavingName(false);
    }
  };

  const toggleNotifications = async () => {
    if (!user) return;
    const nextValue = !user.notificationsEnabled;
    try {
      const updated = await updateProfile({ notificationsEnabled: nextValue });
      setUser(updated);
      toast.success(nextValue ? "Notifications enabled" : "Notifications muted");
    } catch {
      toast.error("Unable to update notification preference.");
    }
  };

  const handleChangePassword = async (event: React.FormEvent) => {
    event.preventDefault();
    if (newPassword.length < 6) {
      toast.error("New password must be at least 6 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("New passwords do not match.");
      return;
    }
    setSavingPassword(true);
    try {
      await updateProfile({ currentPassword, newPassword });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      toast.success("Password changed successfully");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to update password.");
    } finally {
      setSavingPassword(false);
    }
  };

  const handleDeleteAccount = async () => {
    setDeletingAccount(true);
    try {
      await deleteAccount();
      toast.success("Account deleted");
      router.replace("/");
    } catch {
      toast.error("Unable to delete account.");
      setDeletingAccount(false);
    }
  };

  const initials =
    user?.name
      .split(" ")
      .filter(Boolean)
      .map((part) => part[0])
      .join("")
      .slice(0, 2)
      .toUpperCase() ?? "?";

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[var(--foreground)]">Profile</h1>
        <p className="mt-2 text-sm text-[var(--muted)]">
          Manage your account, security, and preferences.
        </p>
      </div>

      <Card className="p-5">
        <div className="flex items-center gap-4">
          <div className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-[var(--primary-action)] font-bold text-[var(--orange-button-text)]">
            {initials}
          </div>
          <div className="min-w-0">
            <p className="truncate font-semibold text-[var(--foreground)]">
              {user?.name ?? "Student"}
            </p>
            <p className="truncate text-sm text-[var(--muted)]">{user?.email ?? ""}</p>
          </div>
        </div>

        <form onSubmit={handleSaveName} className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1">
            <Input
              label="Display name"
              name="display-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Your full name"
              required
            />
          </div>
          <Button type="submit" loading={savingName} className="h-12 sm:w-auto">
            Save name
          </Button>
        </form>
      </Card>

      <Card className="divide-y hairline overflow-hidden">
        <button
          type="button"
          onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
          className="flex min-h-14 w-full items-center gap-3 px-4 text-left active:bg-[var(--surface-muted)]"
        >
          <span className="grid h-9 w-9 place-items-center rounded-lg bg-[var(--active-nav)] text-[var(--active-nav-text)]">
            {themeMounted && resolvedTheme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
          </span>
          <span className="flex-1 text-sm font-semibold text-[var(--foreground)]">Appearance</span>
          <span className="text-sm text-[var(--muted)]">
            {themeMounted ? (resolvedTheme === "dark" ? "Dark" : "Light") : "Light"}
          </span>
          <ChevronRight size={17} className="text-[var(--muted)]" />
        </button>

        <button
          type="button"
          onClick={toggleNotifications}
          className="flex min-h-14 w-full items-center gap-3 px-4 text-left active:bg-[var(--surface-muted)]"
        >
          <span className="grid h-9 w-9 place-items-center rounded-lg bg-[var(--surface-muted)] text-[var(--muted)]">
            <Bell size={18} />
          </span>
          <span className="flex-1 text-sm font-semibold text-[var(--foreground)]">
            Study notifications
          </span>
          <span className="text-sm text-[var(--muted)]">
            {user?.notificationsEnabled ? "On" : "Off"}
          </span>
          <ChevronRight size={17} className="text-[var(--muted)]" />
        </button>

        <button
          type="button"
          onClick={() => setHelpOpen(true)}
          className="flex min-h-14 w-full items-center gap-3 px-4 text-left active:bg-[var(--surface-muted)]"
        >
          <span className="grid h-9 w-9 place-items-center rounded-lg bg-[var(--surface-muted)] text-[var(--muted)]">
            <HelpCircle size={18} />
          </span>
          <span className="flex-1 text-sm font-semibold text-[var(--foreground)]">
            Help &amp; shortcuts
          </span>
          <span className="text-sm text-[var(--muted)]">Guide</span>
          <ChevronRight size={17} className="text-[var(--muted)]" />
        </button>
      </Card>

      <Card className="p-5">
        <div className="mb-4 flex items-center gap-2">
          <KeyRound size={17} className="text-[var(--primary)]" />
          <h2 className="text-sm font-semibold text-[var(--foreground)]">Change password</h2>
        </div>
        <form onSubmit={handleChangePassword} className="space-y-3">
          <Input
            label="Current password"
            name="current-password"
            type="password"
            value={currentPassword}
            onChange={(event) => setCurrentPassword(event.target.value)}
            placeholder="Enter current password"
            required
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              label="New password"
              name="new-password"
              type="password"
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
              placeholder="At least 6 characters"
              required
            />
            <Input
              label="Confirm password"
              name="confirm-new-password"
              type="password"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              placeholder="Re-enter new password"
              required
            />
          </div>
          <Button type="submit" variant="secondary" loading={savingPassword}>
            Update password
          </Button>
        </form>
      </Card>

      <Card className="space-y-3 p-4">
        <p className="text-sm font-semibold text-[var(--foreground)]">Demo data</p>
        <p className="text-xs text-[var(--muted)]">
          Restore the prepared study library or clear it for a clean workspace.
        </p>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button variant="secondary" onClick={resetDemo} className="flex-1">
            Reset demo data
          </Button>
          <Button variant="ghost" onClick={clearData} className="flex-1 text-[var(--danger)]">
            Clear all data
          </Button>
        </div>
      </Card>

      <div className="flex flex-col gap-2 sm:flex-row">
        <Button variant="danger" onClick={signOut} className="flex-1">
          <LogOut size={17} />
          Log out
        </Button>
        <Button
          variant="ghost"
          onClick={() => setDeleteModalOpen(true)}
          className="flex-1 text-[var(--danger)]"
        >
          <Trash2 size={17} />
          Delete account
        </Button>
      </div>

      {helpOpen && (
        <Modal title="Help & keyboard shortcuts" onClose={() => setHelpOpen(false)}>
          <div className="space-y-3 text-sm text-[var(--muted)]">
            <div className="flex items-center justify-between rounded-xl bg-[var(--surface-muted)] px-3 py-2">
              <span>Global library search</span>
              <kbd className="rounded border hairline bg-[var(--surface)] px-2 py-0.5 text-xs font-semibold text-[var(--foreground)]">
                Ctrl / ⌘ + K
              </kbd>
            </div>
            <div className="flex items-center justify-between rounded-xl bg-[var(--surface-muted)] px-3 py-2">
              <span>Select quiz option</span>
              <kbd className="rounded border hairline bg-[var(--surface)] px-2 py-0.5 text-xs font-semibold text-[var(--foreground)]">
                1 – 4
              </kbd>
            </div>
            <div className="flex items-center justify-between rounded-xl bg-[var(--surface-muted)] px-3 py-2">
              <span>Next question / Submit</span>
              <kbd className="rounded border hairline bg-[var(--surface)] px-2 py-0.5 text-xs font-semibold text-[var(--foreground)]">
                Enter
              </kbd>
            </div>
            <p className="pt-1 text-xs leading-5">
              Tip: Flashcards flip on click/tap on touchscreens and on hover/focus on desktop.
            </p>
          </div>
        </Modal>
      )}

      {deleteModalOpen && (
        <Modal title="Delete your account?" onClose={() => setDeleteModalOpen(false)}>
          <p className="text-sm leading-6 text-[var(--muted)]">
            This permanently removes your profile, all uploaded study guides, quizzes, and quiz
            history. This action cannot be undone.
          </p>
          <div className="mt-6 flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setDeleteModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="danger" loading={deletingAccount} onClick={handleDeleteAccount}>
              Permanently delete
            </Button>
          </div>
        </Modal>
      )}
    </div>
  );
}
