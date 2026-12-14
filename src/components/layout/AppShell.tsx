"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowLeft,
  Bell,
  BookOpen,
  ChartNoAxesCombined,
  CheckCheck,
  FilePlus2,
  LayoutDashboard,
  LogOut,
  Moon,
  Search,
  Settings,
  Sun,
  UserRound,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTheme } from "next-themes";
import { toast } from "sonner";
import {
  clearAllData,
  getCurrentUser,
  getDocuments,
  getNotifications,
  logout,
  markNotificationsRead,
  resetDemoData,
} from "@/lib/api";
import { Document, NotificationItem, User } from "@/lib/types";
import Logo from "@/components/brand/Logo";

const desktopNav = [
  ["/dashboard", "Home", LayoutDashboard],
  ["/documents", "Library", BookOpen],
  ["/upload", "Upload", FilePlus2],
  ["/history", "History", ChartNoAxesCombined],
] as const;

const mobileNav = [
  ["/dashboard", "Home", LayoutDashboard],
  ["/documents", "Library", BookOpen],
  ["/upload", "Upload", FilePlus2],
  ["/history", "History", ChartNoAxesCombined],
  ["/profile", "Profile", UserRound],
] as const;

export default function AppShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const { resolvedTheme, setTheme } = useTheme();
  const [user, setUser] = useState<User | null>(null);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [accountOpen, setAccountOpen] = useState(false);
  const [searchValue, setSearchValue] = useState("");
  const [searchResults, setSearchResults] = useState<Document[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);
  const [shortcutLabel, setShortcutLabel] = useState("Ctrl K");
  const [themeMounted, setThemeMounted] = useState(false);
  const notificationRef = useRef<HTMLDivElement>(null);
  const accountRef = useRef<HTMLDivElement>(null);
  const searchBoxRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    getCurrentUser().then((currentUser) => {
      if (!currentUser) {
        router.replace(`/login?next=${encodeURIComponent(path || "/dashboard")}`);
      } else {
        setUser(currentUser);
        getNotifications()
          .then(setNotifications)
          .catch(() => undefined);
      }
    });
  }, [router, path]);

  useEffect(() => {
    const themeFrame = requestAnimationFrame(() => setThemeMounted(true));
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    const frame = requestAnimationFrame(() => {
      setShortcutLabel(navigator.userAgent.includes("Mac") ? "⌘K" : "Ctrl K");
    });
    return () => {
      cancelAnimationFrame(frame);
      cancelAnimationFrame(themeFrame);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  useEffect(() => {
    const onOverlayPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!notificationRef.current?.contains(target)) setNotificationsOpen(false);
      if (!accountRef.current?.contains(target)) setAccountOpen(false);
      if (!searchBoxRef.current?.contains(target)) setSearchFocused(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setNotificationsOpen(false);
        setAccountOpen(false);
        setSearchFocused(false);
      }
    };
    document.addEventListener("pointerdown", onOverlayPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onOverlayPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  useEffect(() => {
    const query = searchValue.trim();
    if (!query || !user) return;

    let cancelled = false;
    const timer = window.setTimeout(() => {
      setSearchLoading(true);
      getDocuments(query)
        .then((items) => {
          if (!cancelled) setSearchResults(items.slice(0, 5));
        })
        .catch(() => {
          if (!cancelled) setSearchResults([]);
        })
        .finally(() => {
          if (!cancelled) setSearchLoading(false);
        });
    }, 180);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [searchValue, user]);

  if (!user) {
    return (
      <div className="grid min-h-[100dvh] place-items-center app-bg">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-[var(--sky)] border-t-[var(--primary-dark)]" />
      </div>
    );
  }

  const initials =
    user.name
      .split(" ")
      .filter(Boolean)
      .map((part) => part[0])
      .join("")
      .slice(0, 2)
      .toUpperCase() || "S";

  const title = path.includes("history")
    ? "History"
    : path.includes("upload")
      ? "Upload"
      : path.includes("quiz")
        ? "Quiz"
        : path.startsWith("/documents/")
          ? "Study guide"
          : path === "/documents"
            ? "Library"
            : path.includes("profile")
              ? "Profile"
              : "Home";

  const isQuiz = path.includes("/quiz");
  const isNested = path.startsWith("/documents/") || isQuiz;
  const unreadCount = notifications.filter((item) => !item.read).length;

  const signOut = async () => {
    await logout();
    toast.success("Signed out");
    router.replace("/login");
  };

  const resetDemo = async () => {
    setAccountOpen(false);
    try {
      await resetDemoData();
      toast.success("Sample library restored");
      window.location.reload();
    } catch {
      toast.error("Unable to restore sample library");
    }
  };

  const clearData = async () => {
    setAccountOpen(false);
    try {
      await clearAllData();
      toast.success("All study data cleared");
      window.location.reload();
    } catch {
      toast.error("Unable to clear study data");
    }
  };

  const markAllRead = async () => {
    try {
      await markNotificationsRead();
      setNotifications((prev) => prev.map((item) => ({ ...item, read: true })));
    } catch {
      toast.error("Unable to update notifications");
    }
  };

  const navLinks = () =>
    desktopNav.map(([href, label, Icon]) => {
      const active =
        href === "/documents"
          ? path.startsWith("/documents")
          : path.startsWith(href);
      return (
        <Link
          key={href}
          href={href}
          onClick={(event) => {
            if (href === "/dashboard" && path === "/dashboard") {
              event.preventDefault();
              window.scrollTo({ top: 0, behavior: "smooth" });
            }
          }}
          title={label}
          aria-label={label}
          aria-current={active ? "page" : undefined}
          className={`relative flex min-h-11 items-center justify-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
            active
              ? "bg-[var(--active-nav)] text-[var(--active-nav-text)]"
              : "text-[var(--sidebar-text)] hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)]"
          }`}
        >
          <Icon size={18} aria-hidden="true" />
        </Link>
      );
    });

  return (
    <div className={`app-bg min-h-[100dvh] overflow-x-hidden ${isQuiz ? "pb-0" : "pb-20 lg:pb-0"}`}>
      <aside
        id="desktop-sidebar"
        aria-label="Sidebar navigation"
        className="fixed inset-y-0 left-0 z-40 hidden w-[72px] overflow-visible border-r border-[var(--border)] bg-[var(--sidebar)] p-4 lg:flex lg:flex-col"
      >
        <div className="flex justify-center px-0">
          <Logo
            href="/dashboard"
            className="h-10 w-10 shrink-0 justify-center gap-0 overflow-hidden text-transparent [&>span:first-child]:text-[var(--orange-button-text)] [&>span:last-child]:hidden"
          />
        </div>
        <div className="mt-10 flex-1">
          <nav className="space-y-2">{navLinks()}</nav>
        </div>
        <div ref={accountRef} className="relative flex flex-col items-center border-t border-[var(--border)] pt-4">
          <button
            type="button"
            onClick={() => setAccountOpen((value) => !value)}
            aria-expanded={accountOpen}
            aria-haspopup="menu"
            aria-label={`Open account menu for ${user.name}`}
            title={`${user.name} account menu`}
            className="mb-2 flex min-h-11 items-center justify-center rounded-lg px-2 text-left transition hover:bg-[var(--surface-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
          >
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[var(--primary-action)] text-xs font-bold text-[var(--orange-button-text)]">
              {initials}
            </span>
          </button>
          {accountOpen && (
            <div
              role="menu"
              className="absolute bottom-14 left-14 z-50 w-72 rounded-2xl border hairline bg-[var(--surface)] p-2 shadow-2xl"
            >
              <div className="border-b hairline px-3 py-2">
                <p className="truncate text-sm font-semibold text-[var(--foreground)]">{user.name}</p>
                <p className="truncate text-xs text-[var(--muted)]">{user.email}</p>
              </div>
              <Link
                href="/profile"
                role="menuitem"
                onClick={() => setAccountOpen(false)}
                className="mt-1 flex min-h-11 w-full items-center gap-2 rounded-lg px-3 text-left text-sm text-[var(--foreground)] hover:bg-[var(--surface-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
              >
                <Settings size={16} aria-hidden="true" />
                Profile &amp; settings
              </Link>
              <button
                type="button"
                role="menuitem"
                onClick={resetDemo}
                className="flex min-h-11 w-full items-center rounded-lg px-3 text-left text-sm text-[var(--foreground)] hover:bg-[var(--surface-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
              >
                Reset demo data
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={clearData}
                className="flex min-h-11 w-full items-center rounded-lg px-3 text-left text-sm text-[var(--foreground)] hover:bg-[var(--surface-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
              >
                Clear all data
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={signOut}
                className="flex min-h-11 w-full items-center gap-2 rounded-lg px-3 text-left text-sm text-[var(--danger)] hover:bg-[var(--danger)]/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
              >
                <LogOut size={16} aria-hidden="true" />
                Log out
              </button>
            </div>
          )}
        </div>
      </aside>

      <div className="transition-none lg:pl-[72px]">
        <header className="sticky top-0 z-30 min-h-[56px] select-none border-b hairline bg-[var(--surface)] px-4 pt-[env(safe-area-inset-top)] sm:px-6 md:px-0 lg:min-h-16 lg:px-0 lg:pt-0">
          <div className="mx-auto flex min-h-[56px] w-full max-w-[1280px] items-center gap-2 md:grid md:min-h-16 md:grid-cols-[1fr_minmax(160px,560px)_1fr] md:gap-4 md:px-6 lg:grid-cols-[1fr_minmax(0,560px)_1fr] lg:px-10">
            {isNested ? (
              <button
                type="button"
                className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-[var(--foreground)] active:scale-95 lg:hidden"
                onClick={() => router.back()}
                aria-label={isQuiz ? "Close quiz" : "Go back"}
              >
                {isQuiz ? <X size={19} /> : <ArrowLeft size={19} />}
              </button>
            ) : null}
            <div className="min-w-0 md:justify-self-start">
              <h1
                className={`${isNested ? "text-sm" : "text-xl"} truncate font-semibold text-[var(--foreground)] lg:text-lg`}
              >
                {isNested ? (isQuiz ? "Knowledge check" : "Study guide") : title}
              </h1>
            </div>

            <div ref={searchBoxRef} className="relative ml-auto hidden min-w-0 flex-1 md:ml-0 md:block md:w-full">
              <div className="flex h-10 items-center gap-2 rounded-lg border hairline bg-[var(--surface-muted)] px-3 transition-colors duration-150 focus-within:border-[var(--primary)] focus-within:bg-[var(--background)] focus-within:ring-2 focus-within:ring-[var(--primary)]/20">
                <Search size={16} className="shrink-0 text-[var(--muted)]" aria-hidden="true" />
                <input
                  ref={searchInputRef}
                  id="global-search"
                  type="search"
                  value={searchValue}
                  onChange={(event) => {
                    const nextVal = event.target.value;
                    setSearchValue(nextVal);
                    if (!nextVal.trim()) {
                      setSearchResults([]);
                      setSearchLoading(false);
                    }
                  }}
                  onFocus={() => setSearchFocused(true)}
                  onKeyDown={(event) => {
                    if (event.key === "Escape") {
                      if (searchValue) setSearchValue("");
                      else event.currentTarget.blur();
                    } else if (event.key === "Enter" && searchValue.trim()) {
                      setSearchFocused(false);
                      router.push(`/documents?q=${encodeURIComponent(searchValue.trim())}`);
                    }
                  }}
                  className="search-input field-input h-full min-w-0 flex-1 border-0 bg-transparent p-0 text-sm text-[var(--foreground)] outline-none ring-0 shadow-none placeholder:text-[var(--muted)] focus:outline-none focus:ring-0 focus-visible:outline-none focus-visible:ring-0"
                  placeholder="Search study guides…"
                  aria-label="Search study guides"
                />
                {searchValue ? (
                  <button
                    type="button"
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => {
                      setSearchValue("");
                      setSearchResults([]);
                      setSearchLoading(false);
                      requestAnimationFrame(() => searchInputRef.current?.focus());
                    }}
                    className="grid h-6 w-6 shrink-0 place-items-center rounded-md text-[var(--muted)] transition-colors hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                    aria-label="Clear search"
                  >
                    <X size={14} />
                  </button>
                ) : !searchFocused ? (
                  <kbd className="shrink-0 rounded-md border hairline bg-[var(--surface)] px-1.5 py-0.5 text-[10px] text-[var(--muted)]">
                    {shortcutLabel}
                  </kbd>
                ) : null}
              </div>

              {searchFocused && searchValue.trim().length > 0 && (
                <div className="absolute inset-x-0 top-12 z-50 overflow-hidden rounded-2xl border hairline bg-[var(--surface)] shadow-2xl">
                  {searchLoading ? (
                    <p className="px-4 py-3 text-sm text-[var(--muted)]">Searching library…</p>
                  ) : searchResults.length === 0 ? (
                    <p className="px-4 py-3 text-sm text-[var(--muted)]">
                      No guides match &ldquo;{searchValue.trim()}&rdquo;.
                    </p>
                  ) : (
                    <div className="divide-y hairline">
                      {searchResults.map((doc) => (
                        <Link
                          key={doc.id}
                          href={`/documents/${doc.id}`}
                          onClick={() => setSearchFocused(false)}
                          className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-[var(--surface-muted)]"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-[var(--foreground)]">
                              {doc.title}
                            </p>
                            <p className="truncate text-xs text-[var(--muted)]">{doc.summary}</p>
                          </div>
                          <span className="shrink-0 text-xs font-semibold text-[var(--primary-dark)]">
                            Open
                          </span>
                        </Link>
                      ))}
                      <Link
                        href={`/documents?q=${encodeURIComponent(searchValue.trim())}`}
                        onClick={() => setSearchFocused(false)}
                        className="block bg-[var(--surface-muted)] px-4 py-2.5 text-center text-xs font-semibold text-[var(--primary-dark)] hover:underline"
                      >
                        View all matching guides in Library
                      </Link>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="ml-auto flex items-center gap-2 md:ml-0 md:justify-self-end">
              <button
                type="button"
                title="Switch theme"
                onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
                className="grid h-10 w-10 place-items-center rounded-lg text-[var(--muted)] active:scale-95 hover:bg-[var(--surface-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                aria-label="Switch theme"
              >
                {themeMounted && resolvedTheme === "dark" ? <Sun size={17} /> : <Moon size={17} />}
              </button>

              <div ref={notificationRef} className="relative hidden md:block">
                <button
                  type="button"
                  title="Notifications"
                  onClick={() => setNotificationsOpen((value) => !value)}
                  className="relative grid h-10 w-10 place-items-center rounded-lg text-[var(--muted)] active:scale-95 hover:bg-[var(--surface-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                  aria-label="Notifications"
                  aria-expanded={notificationsOpen}
                >
                  <Bell size={20} />
                  {unreadCount > 0 && (
                    <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-[var(--primary)]" />
                  )}
                </button>

                {notificationsOpen && (
                  <div className="absolute right-0 top-12 z-50 w-80 rounded-2xl border hairline bg-[var(--surface)] p-4 shadow-2xl">
                    <div className="flex items-center justify-between">
                      <p className="font-semibold text-[var(--foreground)]">Notifications</p>
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={markAllRead}
                          className="flex items-center gap-1 text-xs font-semibold text-[var(--primary-dark)] hover:underline"
                        >
                          <CheckCheck size={14} />
                          Mark read
                        </button>
                      )}
                    </div>
                    {notifications.length === 0 ? (
                      <p className="mt-3 text-sm text-[var(--muted)]">You&apos;re all caught up</p>
                    ) : (
                      <div className="mt-3 max-h-72 space-y-2 overflow-y-auto pr-1">
                        {notifications.slice(0, 6).map((item) => (
                          <div
                            key={item.id}
                            className={`rounded-xl border hairline p-3 text-xs ${
                              item.read ? "bg-[var(--surface)]" : "bg-[var(--active-nav)]/60"
                            }`}
                          >
                            <p className="font-semibold text-[var(--foreground)]">{item.title}</p>
                            <p className="mt-1 leading-5 text-[var(--muted)]">{item.body}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1280px] p-4 sm:p-6 lg:p-10 fade-in">{children}</main>
      </div>

      {!isQuiz && (
        <nav
          className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t hairline bg-[var(--surface)] px-1 pt-1 [padding-bottom:env(safe-area-inset-bottom)] lg:hidden"
          aria-label="Primary navigation"
        >
          {mobileNav.map(([href, label, Icon]) => {
            const active =
              href === "/documents" ? path.startsWith("/documents") : path.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-11 flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1 text-[11px] font-semibold transition active:scale-95 ${
                  active ? "text-[var(--primary-dark)]" : "text-[var(--muted)]"
                }`}
              >
                <span
                  className={`grid h-7 w-8 place-items-center rounded-lg ${
                    active ? "bg-[var(--active-nav)]" : ""
                  }`}
                >
                  <Icon size={18} aria-hidden="true" />
                </span>
                <span>{label}</span>
              </Link>
            );
          })}
        </nav>
      )}
    </div>
  );
}
