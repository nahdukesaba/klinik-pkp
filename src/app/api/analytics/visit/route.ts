import { NextRequest, NextResponse } from "next/server";

import { buildConfiguredBackendApiUrl } from "@/lib/server/backend-config";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => null)) as
      | { path?: unknown; referrer?: unknown }
      | null;

    const path = typeof body?.path === "string" ? body.path.trim() : "";
    if (!path.startsWith("/") || path.length > 255) {
      return new NextResponse(null, { status: 204 });
    }

    const referrer =
      typeof body?.referrer === "string" ? body.referrer.slice(0, 255) : "";

    const forwardedFor =
      request.headers.get("x-forwarded-for") ||
      request.headers.get("x-real-ip") ||
      "";
    const userAgent = request.headers.get("user-agent") || "";

    const backendUrl = buildConfiguredBackendApiUrl("/analytics/visit");

    await fetch(backendUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(forwardedFor ? { "X-Forwarded-For": forwardedFor } : {}),
        ...(userAgent ? { "User-Agent": userAgent } : {}),
      },
      body: JSON.stringify({ path, referrer }),
      signal: AbortSignal.timeout(5000),
    }).catch(() => null);
  } catch {
    // Visitor tracking must never fail the user-facing request.
  }

  return new NextResponse(null, { status: 204 });
}
