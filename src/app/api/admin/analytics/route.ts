import { NextRequest } from "next/server";

import { ADMIN_ONLY_ROLES } from "@/lib/admin/roles";
import { authorizeAdminRequest } from "@/lib/admin/security";
import { buildConfiguredBackendApiUrl } from "@/lib/server/backend-config";
import { createJsonErrorResponse, createJsonResponse } from "@/lib/server/http";

export async function GET(request: NextRequest) {
  const auth = await authorizeAdminRequest(request, {
    roles: [...ADMIN_ONLY_ROLES],
  });
  if (!auth.ok) {
    return auth.response;
  }

  if (!auth.user.backendAccessToken) {
    return createJsonErrorResponse(
      "Sesi backend admin tidak tersedia. Silakan login ulang.",
      401,
      undefined,
      "MISSING_BACKEND_TOKEN"
    );
  }

  const days = request.nextUrl.searchParams.get("days") || "30";
  const search = request.nextUrl.searchParams.get("search") || "";

  const url = new URL(buildConfiguredBackendApiUrl("/analytics/summary"));
  url.searchParams.set("days", days);
  if (search.trim()) {
    url.searchParams.set("search", search.trim());
  }

  try {
    const res = await fetch(url, {
      method: "GET",
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${auth.user.backendAccessToken}`,
      },
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });

    const payload = await res.json().catch(() => null);
    if (!res.ok) {
      return createJsonErrorResponse(
        (payload && typeof payload.message === "string" && payload.message) ||
          "Gagal memuat data analitik visitor.",
        res.status
      );
    }

    return createJsonResponse(payload?.data ?? payload, 200);
  } catch {
    return createJsonErrorResponse(
      "Tidak dapat terhubung ke layanan analitik backend.",
      502,
      undefined,
      "BACKEND_UNAVAILABLE"
    );
  }
}
