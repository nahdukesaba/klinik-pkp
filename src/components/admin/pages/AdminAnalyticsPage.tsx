"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  BarChart3,
  Eye,
  Globe,
  Monitor,
  RefreshCw,
  Search,
  Smartphone,
  Tablet,
  TrendingUp,
  Users,
} from "lucide-react";

import { AdminAccessDenied, AdminErrorAlert, AdminPageHeader } from "@/components/admin";
import { useAdminAuth } from "@/components/admin/AdminAuthGuard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { canManageUsers } from "@/lib/admin/roles";
import { formatDateId } from "@/lib/date";

interface TopPageInfo {
  path: string;
  visits: number;
}

interface SummaryOverview {
  totalVisits: number;
  uniqueVisitors: number;
  todayVisits: number;
  todayUniqueVisitors: number;
  totalPages: number;
  topPage: TopPageInfo | null;
}

interface DailyStat {
  date: string;
  visits: number;
  uniqueVisitors: number;
}

interface PageStat {
  path: string;
  visits: number;
  uniqueVisitors: number;
  lastVisitedAt: string;
}

interface DeviceStat {
  deviceType: string;
  visits: number;
}

interface AnalyticsSummary {
  days: number;
  overview: SummaryOverview;
  dailyTrend: DailyStat[];
  pages: PageStat[];
  devices: DeviceStat[];
}

const PAGE_LABELS: Record<string, string> = {
  "/": "Beranda Utama",
  "/informasi": "Informasi Perumahan",
  "/lokasi-klinik": "Lokasi Klinik PKP",
  "/konsultasi": "Konsultasi",
  "/hubungi-kami": "Hubungi Kami",
  "/penerimaan-bsps": "Penerimaan BSPS",
  "/sebaran-rusun": "Sebaran Rusun",
  "/kawasan-kumuh": "Kawasan Kumuh",
  "/bank-desain": "Bank Desain",
  "/sosialisasi-klinik-pkp": "Sosialisasi Klinik PKP",
  "/berita": "Berita",
  "/faq": "FAQ",
};

function getPageLabel(path: string): string {
  if (PAGE_LABELS[path]) {
    return PAGE_LABELS[path];
  }
  if (path.startsWith("/berita/")) return "Detail Berita";
  if (path.startsWith("/sosialisasi-klinik-pkp/berita/")) return "Detail Berita Sosialisasi";
  if (path.startsWith("/informasi/")) return "Detail Informasi";
  return "Halaman Publik";
}

function getDeviceMeta(deviceType: string) {
  switch (deviceType) {
    case "mobile":
      return { label: "Mobile", icon: <Smartphone className="h-4 w-4 text-sky-500" /> };
    case "tablet":
      return { label: "Tablet", icon: <Tablet className="h-4 w-4 text-amber-500" /> };
    default:
      return { label: "Desktop", icon: <Monitor className="h-4 w-4 text-emerald-500" /> };
  }
}

const PERIOD_OPTIONS = [
  { label: "7 Hari", value: 7 },
  { label: "30 Hari", value: 30 },
  { label: "90 Hari", value: 90 },
] as const;

export default function AdminAnalyticsPage() {
  const { user } = useAdminAuth();
  const canView = canManageUsers(user.role);

  const [days, setDays] = useState<number>(30);
  const [search, setSearch] = useState("");
  const [data, setData] = useState<AnalyticsSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchSummary = useCallback(async (selectedDays: number) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/analytics?days=${selectedDays}`, {
        cache: "no-store",
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        const errMsg =
          (typeof json?.message === "string" && json.message) ||
          (typeof json?.error === "string" && json.error) ||
          (typeof json?.error?.message === "string" && json.error.message) ||
          "Gagal memuat analitik visitor.";
        throw new Error(errMsg);
      }
      const summary = (json?.data ?? json) as AnalyticsSummary;
      setData(summary);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat analitik visitor.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (canView) {
      fetchSummary(days);
    }
  }, [canView, days, fetchSummary]);

  const filteredPages = useMemo(() => {
    const pages = data?.pages ?? [];
    const q = search.trim().toLowerCase();
    if (!q) return pages;
    return pages.filter(
      (p) =>
        p.path.toLowerCase().includes(q) ||
        getPageLabel(p.path).toLowerCase().includes(q)
    );
  }, [data?.pages, search]);

  const maxDailyVisits = useMemo(() => {
    if (!data?.dailyTrend?.length) return 1;
    return Math.max(1, ...data.dailyTrend.map((d) => d.visits));
  }, [data?.dailyTrend]);

  const totalDeviceVisits = useMemo(() => {
    if (!data?.devices?.length) return 0;
    return data.devices.reduce((acc, item) => acc + item.visits, 0);
  }, [data?.devices]);

  if (!canView) {
    return (
      <AdminAccessDenied description="Halaman analitik visitor hanya dapat diakses oleh role Admin." />
    );
  }

  const overview = data?.overview;

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Analitik Visitor"
        description="Pantau jumlah kunjungan dan pengunjung unik untuk setiap halaman publik Klinik PKP."
        icon={<BarChart3 className="h-5 w-5" />}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl border border-border bg-card p-1">
              {PERIOD_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setDays(opt.value)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                    days === opt.value
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => fetchSummary(days)}
              disabled={loading}
              className="gap-1.5"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              Muat Ulang
            </Button>
          </div>
        }
      />

      {error && <AdminErrorAlert message={error} />}

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>Total Kunjungan ({days} Hari)</span>
            <Eye className="h-4 w-4 text-primary" />
          </div>
          {loading && !data ? (
            <Skeleton className="mt-3 h-8 w-24" />
          ) : (
            <p className="mt-2 text-2xl font-bold text-foreground">
              {(overview?.totalVisits ?? 0).toLocaleString("id-ID")}
            </p>
          )}
          <p className="mt-1 text-xs text-muted-foreground">
            Hari ini: {(overview?.todayVisits ?? 0).toLocaleString("id-ID")} kunjungan
          </p>
        </div>

        <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>Pengunjung Unik ({days} Hari)</span>
            <Users className="h-4 w-4 text-emerald-500" />
          </div>
          {loading && !data ? (
            <Skeleton className="mt-3 h-8 w-24" />
          ) : (
            <p className="mt-2 text-2xl font-bold text-foreground">
              {(overview?.uniqueVisitors ?? 0).toLocaleString("id-ID")}
            </p>
          )}
          <p className="mt-1 text-xs text-muted-foreground">
            Hari ini: {(overview?.todayUniqueVisitors ?? 0).toLocaleString("id-ID")} unik
          </p>
        </div>

        <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>Halaman Terpantau</span>
            <Globe className="h-4 w-4 text-sky-500" />
          </div>
          {loading && !data ? (
            <Skeleton className="mt-3 h-8 w-20" />
          ) : (
            <p className="mt-2 text-2xl font-bold text-foreground">
              {(overview?.totalPages ?? 0).toLocaleString("id-ID")}
            </p>
          )}
          <p className="mt-1 text-xs text-muted-foreground">
            URL unik yang dikunjungi publik
          </p>
        </div>

        <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>Halaman Terpopuler</span>
            <TrendingUp className="h-4 w-4 text-amber-500" />
          </div>
          {loading && !data ? (
            <Skeleton className="mt-3 h-8 w-32" />
          ) : overview?.topPage ? (
            <>
              <p className="mt-2 truncate text-lg font-bold text-foreground" title={overview.topPage.path}>
                {getPageLabel(overview.topPage.path)}
              </p>
              <p className="mt-1 truncate text-xs text-muted-foreground">
                {overview.topPage.path} · {overview.topPage.visits.toLocaleString("id-ID")}x
              </p>
            </>
          ) : (
            <p className="mt-2 text-sm text-muted-foreground">Belum ada data</p>
          )}
        </div>
      </div>

      {/* Daily Trend + Device Breakdown */}
      <div className="grid gap-6 lg:grid-cols-3">
        <section className="rounded-3xl border border-border bg-card p-5 shadow-sm lg:col-span-2">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-foreground">
                Tren Kunjungan Harian
              </h2>
              <p className="text-xs text-muted-foreground">
                Jumlah page view per hari dalam {days} hari terakhir
              </p>
            </div>
          </div>

          {loading && !data ? (
            <Skeleton className="h-44 w-full rounded-2xl" />
          ) : data?.dailyTrend?.length ? (
            <div className="flex h-44 items-end gap-1 overflow-x-auto pt-4">
              {data.dailyTrend.map((item) => {
                const pct = Math.max(
                  item.visits > 0 ? 6 : 2,
                  Math.round((item.visits / maxDailyVisits) * 100)
                );
                return (
                  <div
                    key={item.date}
                    className="group flex min-w-[10px] flex-1 flex-col items-center justify-end gap-1.5"
                    title={`${item.date}: ${item.visits} kunjungan (${item.uniqueVisitors} unik)`}
                  >
                    <div className="flex h-36 w-full items-end justify-center">
                      <div
                        className={`w-full max-w-[20px] rounded-t-md transition-all ${
                          item.visits > 0
                            ? "bg-primary/80 group-hover:bg-primary"
                            : "bg-muted/50"
                        }`}
                        style={{ height: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="flex h-44 items-center justify-center text-sm text-muted-foreground">
              Belum ada data kunjungan harian.
            </div>
          )}

          {data?.dailyTrend?.length ? (
            <div className="mt-2 flex items-center justify-between text-[11px] text-muted-foreground">
              <span>{data.dailyTrend[0]?.date}</span>
              <span>{data.dailyTrend[data.dailyTrend.length - 1]?.date}</span>
            </div>
          ) : null}
        </section>

        <section className="rounded-3xl border border-border bg-card p-5 shadow-sm">
          <h2 className="text-base font-semibold text-foreground">Perangkat Pengunjung</h2>
          <p className="mb-4 text-xs text-muted-foreground">
            Distribusi akses berdasarkan tipe perangkat
          </p>

          {loading && !data ? (
            <div className="space-y-3">
              <Skeleton className="h-12 w-full rounded-xl" />
              <Skeleton className="h-12 w-full rounded-xl" />
            </div>
          ) : data?.devices?.length ? (
            <div className="space-y-3">
              {data.devices.map((dev) => {
                const meta = getDeviceMeta(dev.deviceType);
                const pct =
                  totalDeviceVisits > 0
                    ? Math.round((dev.visits / totalDeviceVisits) * 100)
                    : 0;
                return (
                  <div
                    key={dev.deviceType}
                    className="rounded-2xl border border-border/70 bg-background/60 p-3.5"
                  >
                    <div className="flex items-center justify-between text-sm">
                      <span className="inline-flex items-center gap-2 font-medium text-foreground">
                        {meta.icon}
                        {meta.label}
                      </span>
                      <span className="font-semibold text-foreground">
                        {dev.visits.toLocaleString("id-ID")}{" "}
                        <span className="text-xs font-normal text-muted-foreground">
                          ({pct}%)
                        </span>
                      </span>
                    </div>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full bg-primary"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">Belum ada data perangkat.</p>
          )}
        </section>
      </div>

      {/* Per-page breakdown table */}
      <section className="rounded-3xl border border-border bg-card p-5 shadow-sm">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-foreground">
              Statistik Visitor per Halaman
            </h2>
            <p className="text-xs text-muted-foreground">
              Menampilkan {filteredPages.length} halaman dalam {days} hari terakhir
            </p>
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari path atau nama halaman..."
              className="pl-9"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-border text-xs uppercase tracking-wider text-muted-foreground">
                <th className="py-3 pr-4 font-semibold">#</th>
                <th className="py-3 pr-4 font-semibold">Halaman</th>
                <th className="py-3 pr-4 font-semibold">Path URL</th>
                <th className="py-3 pr-4 text-right font-semibold">Total Kunjungan</th>
                <th className="py-3 pr-4 text-right font-semibold">Visitor Unik</th>
                <th className="py-3 text-right font-semibold">Terakhir Dikunjungi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {loading && !data ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-muted-foreground">
                    Memuat data analitik...
                  </td>
                </tr>
              ) : filteredPages.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-muted-foreground">
                    Belum ada data kunjungan yang cocok.
                  </td>
                </tr>
              ) : (
                filteredPages.map((row, idx) => (
                  <tr key={row.path} className="hover:bg-muted/30">
                    <td className="py-3 pr-4 text-xs text-muted-foreground">{idx + 1}</td>
                    <td className="py-3 pr-4 font-medium text-foreground">
                      {getPageLabel(row.path)}
                    </td>
                    <td className="py-3 pr-4 font-mono text-xs text-muted-foreground">
                      {row.path}
                    </td>
                    <td className="py-3 pr-4 text-right font-semibold text-foreground">
                      {row.visits.toLocaleString("id-ID")}
                    </td>
                    <td className="py-3 pr-4 text-right text-muted-foreground">
                      {row.uniqueVisitors.toLocaleString("id-ID")}
                    </td>
                    <td className="py-3 text-right text-xs text-muted-foreground">
                      {formatDateId(row.lastVisitedAt)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
