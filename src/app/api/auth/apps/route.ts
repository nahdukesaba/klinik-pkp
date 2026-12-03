import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { AUTH_COOKIE_NAME, BACKEND_ACCESS_COOKIE_NAME, verifyToken } from "@/lib/auth";
import { buildTrustedServiceUrl } from "@/lib/auth/browser-sso-contract";
import {
  clearAuthenticatedSessionCookies,
  getAuthenticatedSessionUserFromCookies,
} from "@/lib/server/auth-session";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getAuthenticatedSessionUserFromCookies();
  if (!user || user.status !== "approved") {
    return clearAuthenticatedSessionCookies(
      NextResponse.json(
        {
          error: "unauthorized",
          message: "Autentikasi diperlukan.",
          apps: [],
        },
        { status: 401, headers: { "Cache-Control": "no-store" } },
      ),
    );
  }

  const ssoBase = (process.env.SSO_BASE_URL?.trim() || "http://localhost:8082").replace(/\/+$/, "");
  const serverSsoBase = ssoBase.replace(/^http:\/\/localhost(?=[:/]|$)/i, "http://127.0.0.1");
  const defaultLogoUrl = `${ssoBase}/widget/default-logo.png`;
  const cookieStore = await cookies();
  const backendToken = cookieStore.get(BACKEND_ACCESS_COOKIE_NAME)?.value?.trim();
  const ssoBrowserCookie = cookieStore.get("balai_sso_session")?.value?.trim();
  const localToken = cookieStore.get(AUTH_COOKIE_NAME)?.value?.trim();
  const localPayload = localToken ? await verifyToken(localToken) : null;
  const sessionId =
    user.ssoSessionId ||
    (typeof localPayload?.iat === "number"
      ? `direct:${user.appUserId}:${localPayload.iat}`
      : user.appUserId);

  if (backendToken || ssoBrowserCookie) {
    try {
      const headers: Record<string, string> = { Accept: "application/json" };
      if (backendToken) headers.Authorization = `Bearer ${backendToken}`;
      if (ssoBrowserCookie) headers.Cookie = `balai_sso_session=${ssoBrowserCookie}`;
      const response = await fetch(
        buildTrustedServiceUrl(serverSsoBase, "api/v1/auth/apps"),
        {
          method: "GET",
          headers,
          cache: "no-store",
          signal: AbortSignal.timeout(5_000),
        },
      );
      if (response.ok) {
        const payload = (await response.json().catch(() => null)) as {
          defaultLogoUrl?: string;
          profileComplete?: boolean;
          completeProfileUrl?: string;
          apps?: unknown[];
        } | null;
        return NextResponse.json(
          {
            ssoBaseUrl: ssoBase,
            defaultLogoUrl: payload?.defaultLogoUrl || defaultLogoUrl,
            sid: sessionId,
            profileComplete:
              typeof payload?.profileComplete === "boolean"
                ? payload.profileComplete
                : null,
            completeProfileUrl:
              payload?.completeProfileUrl || "/lengkapi-data",
            apps: Array.isArray(payload?.apps) ? payload.apps : [],
          },
          { headers: { "Cache-Control": "no-store" } },
        );
      }
    } catch {
      // Fallback below
    }
  }

  return NextResponse.json(
    {
      ssoBaseUrl: ssoBase,
      defaultLogoUrl,
      sid: sessionId,
      apps: [],
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
