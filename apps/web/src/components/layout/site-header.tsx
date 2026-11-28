"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X, ArrowUpRight, UserRound } from "lucide-react";
import { useEffect, useState } from "react";
import { Brand } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/theme-toggle";
import { publicLinks } from "@/config/navigation";
import { api, ApiError, type Account } from "@/lib/auth-api";
import { cn } from "@/lib/utils";

type SessionState =
  | { status: "checking" }
  | { status: "guest" }
  | { status: "authenticated"; account: Account }
  | { status: "unavailable" };

export function SiteHeader() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [session, setSession] = useState<SessionState>({ status: "checking" });
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;
    let generation = 0;

    async function checkSession() {
      const request = ++generation;
      try {
        const account = await api<Account>("/users/me", "GET", undefined, true);
        if (active && request === generation) {
          setSession({ status: "authenticated", account });
        }
      } catch (error) {
        if (active && request === generation) {
          setSession({
            status: error instanceof ApiError && error.status === 401
              ? "guest"
              : "unavailable",
          });
        }
      }
    }

    const onVisible = () => {
      if (document.visibilityState === "visible") void checkSession();
    };
    void checkSession();
    window.addEventListener("focus", onVisible);
    window.addEventListener("pageshow", onVisible);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      active = false;
      window.removeEventListener("focus", onVisible);
      window.removeEventListener("pageshow", onVisible);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [path, retry]);

  function accountActions(mobile = false) {
    const width = mobile ? "w-full" : undefined;
    const close = () => setOpen(false);
    if (session.status === "checking") {
      return <span role="status" className="block px-3 py-2 text-sm text-muted-foreground">Checking session…</span>;
    }
    if (session.status === "unavailable") {
      return <Button variant="outline" className={width} onClick={() => setRetry(n => n + 1)}>Retry session check</Button>;
    }
    if (session.status === "authenticated") {
      return <>
        <Button asChild variant="outline" className={width}>
          <Link href="/dashboard/profile" onClick={close}>
            <UserRound aria-hidden="true" /> My account
          </Link>
        </Button>
        <Button asChild className={width}>
          <Link href="/dashboard" onClick={close}>Dashboard <ArrowUpRight aria-hidden="true" /></Link>
        </Button>
      </>;
    }
    return <>
      <Button asChild variant="outline" className={width}>
        <Link href="/login" onClick={close}>Sign in</Link>
      </Button>
      <Button asChild className={width}>
        <Link href="/dashboard" onClick={close}>Open dashboard <ArrowUpRight aria-hidden="true" /></Link>
      </Button>
    </>;
  }

  return (
    <header className="relative z-20 border-b bg-background">
      <div className="site-container flex min-h-18 items-center justify-between gap-4 py-3">
        <Brand />
        <nav aria-label="Main navigation" className="hidden items-center gap-7 lg:flex">
          {publicLinks.map(l => (
            <Link key={l.href} href={l.href} aria-current={path === l.href ? "page" : undefined}
              className={cn("text-sm font-medium text-muted-foreground hover:text-foreground", path === l.href && "text-foreground underline underline-offset-8")}>
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="hidden items-center gap-3 lg:flex">
          <ThemeToggle />
          {accountActions()}
        </div>
        <button type="button" className="grid size-11 place-items-center rounded-lg border lg:hidden"
          aria-expanded={open} aria-controls="mobile-navigation" aria-label={open ? "Close menu" : "Open menu"}
          onClick={() => setOpen(!open)}>
          {open ? <X /> : <Menu />}
        </button>
      </div>
      {open && (
        <nav id="mobile-navigation" aria-label="Mobile navigation" className="site-container space-y-2 border-t py-4 lg:hidden"
          onKeyDown={e => { if (e.key === "Escape") setOpen(false); }}>
          {publicLinks.map(l => (
            <Link key={l.href} href={l.href} onClick={() => setOpen(false)} aria-current={path === l.href ? "page" : undefined}
              className="block rounded-lg px-3 py-3 text-sm font-medium hover:bg-muted">{l.label}</Link>
          ))}
          {accountActions(true)}
          <ThemeToggle />
        </nav>
      )}
    </header>
  );
}
