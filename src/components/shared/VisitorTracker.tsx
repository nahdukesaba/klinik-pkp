"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

const SKIP_PREFIXES = ["/admin", "/api", "/auth", "/login", "/forgot-password", "/reset-password"];

function shouldTrackPath(pathname: string): boolean {
  if (!pathname.startsWith("/")) {
    return false;
  }
  return !SKIP_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

export function VisitorTracker() {
  const pathname = usePathname();
  const lastTrackedRef = useRef<{ path: string; ts: number } | null>(null);

  useEffect(() => {
    if (!pathname || !shouldTrackPath(pathname)) {
      return;
    }

    const now = Date.now();
    const last = lastTrackedRef.current;
    // Guard against React StrictMode double-invoke on the exact same route.
    if (last && last.path === pathname && now - last.ts < 2000) {
      return;
    }
    lastTrackedRef.current = { path: pathname, ts: now };

    const referrer = typeof document !== "undefined" ? document.referrer || "" : "";

    fetch("/api/analytics/visit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ path: pathname, referrer }),
      keepalive: true,
    }).catch(() => undefined);
  }, [pathname]);

  return null;
}
