'use client';

/**
 * Profit Dashboard:
 *  - Today's hisaab + lifetime totals (₹)
 *  - 7-day estimated profit bar chart
 *  - Top categories + recent scan history (expandable to mark sold / copy caption)
 *  - One-click "Send Daily Report Now" button to test the daily summary flow
 */
import { BarChart3, BellRing, Camera, CheckCircle2, RefreshCw, ShoppingBag, TrendingUp } from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { PhoneGate } from '@/components/PhoneGate';
import { usePhone } from '@/components/PhoneProvider';
import { ScanResultCard } from '@/components/ScanResultCard';
import { VerdictBadge } from '@/components/VerdictBadge';
import { api, postJson } from '@/lib/api';
import { formatINR, formatINRCompact, formatPct, timeAgo, weekday } from '@/lib/format';
import type { Dashboard, Scan } from '@/lib/types';

function Metric({ label, value, sub, accent = false }: { label: string; value: string; sub?: string; accent?: boolean }) {
  return (
    <div className={`card p-4 ${accent ? 'bg-gradient-to-br from-brand-600 to-emerald-700 text-white' : ''}`}>
      <p className={`text-xs font-medium ${accent ? 'text-brand-100' : 'text-slate-500'}`}>{label}</p>
      <p className="mt-1 text-2xl font-extrabold tracking-tight">{value}</p>
      {sub && <p className={`mt-1 text-xs ${accent ? 'text-brand-100/90' : 'text-slate-500'}`}>{sub}</p>}
    </div>
  );
}

function DashboardBody() {
  const { phone } = usePhone();
  const [data, setData] = useState<Dashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Scan | null>(null);
  const [sendingReport, setSendingReport] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!phone) return;
    setLoading(true);
    try {
      const res = await api<Dashboard>(`/dashboard/${encodeURIComponent(phone)}`);
      setData(res);
    } finally {
      setLoading(false);
    }
  }, [phone]);

  useEffect(() => {
    load();
  }, [load]);

  const sendReportNow = async () => {
    if (!phone) return;
    setSendingReport(true);
    setToast(null);
    try {
      await postJson(`/reports/daily/${encodeURIComponent(phone)}/send`, {});
      setToast('Daily report sent! Check the WhatsApp Simulator tab.');
    } catch (e) {
      setToast((e as Error).message);
    } finally {
      setSendingReport(false);
    }
  };

  if (loading && !data) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((n) => (
          <div key={n} className="card h-28 animate-pulse" />
        ))}
      </div>
    );
  }

  if (!data?.user || !data.totals) {
    return (
      <div className="card mx-auto max-w-md p-8 text-center space-y-4">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-brand-50 text-brand-700">
          <TrendingUp className="h-7 w-7" />
        </span>
        <h2 className="text-lg font-bold">No scans yet for this number</h2>
        <p className="text-sm text-slate-500">
          Scan your first product via the Live Scanner or WhatsApp Simulator to see your profit dashboard.
        </p>
        <div className="flex justify-center gap-2">
          <Link href="/scan" className="btn-primary">
            <Camera className="h-4 w-4" /> Scan Product
          </Link>
          <Link href="/simulator" className="btn-secondary">WhatsApp Simulator</Link>
        </div>
      </div>
    );
  }

  const { totals, today, trend, categories, recentScans } = data;
  const maxTrend = Math.max(...trend.map((d) => d.estimatedProfit), 1);

  return (
    <div className="space-y-6 animate-fade-up">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold">Profit Dashboard</h1>
          <p className="text-sm text-slate-500">
            Today: {today?.totalScans ?? 0} scans · {formatINR(today?.estimatedProfit ?? 0)} est. profit
          </p>
        </div>
        <div className="flex gap-2">
          <button onClick={sendReportNow} disabled={sendingReport} className="btn-secondary text-xs">
            <BellRing className="h-3.5 w-3.5 text-saffron-500" />
            {sendingReport ? 'Sending…' : 'Send Daily Report'}
          </button>
          <button onClick={load} className="btn-ghost text-xs" aria-label="Refresh">
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {toast && (
        <div className="flex items-center gap-2 rounded-xl bg-brand-50 px-4 py-2.5 text-sm font-medium text-brand-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" /> {toast}
        </div>
      )}

      {/* KPI cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Metric
          label="Potential Net Profit"
          value={formatINRCompact(totals.potentialProfit)}
          sub={`From ${totals.buyCount} Buy picks`}
          accent
        />
        <Metric
          label="Realised Profit"
          value={formatINRCompact(totals.realisedProfit)}
          sub={`${totals.soldCount} sold · ${formatINRCompact(totals.soldRevenue)} rev`}
        />
        <Metric
          label="Avg. Profit Margin"
          value={formatPct(totals.avgMarginPct)}
          sub={`${totals.totalScans} total scans`}
        />
        <Metric
          label="Buy vs. Skip"
          value={`${totals.buyCount} / ${totals.skipCount}`}
          sub="Smart filtering saves capital"
        />
      </div>

      {/* 7-day trend + top categories */}
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="card p-5 lg:col-span-2">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-bold">
              <BarChart3 className="h-4 w-4 text-brand-600" /> 7-Day Estimated Profit
            </h2>
            <span className="text-xs text-slate-400">Buy & Resell picks (₹)</span>
          </div>
          <div className="mt-6 grid h-40 grid-cols-7 items-end gap-2">
            {trend.map((d) => {
              const pct = Math.max(6, Math.round((d.estimatedProfit / maxTrend) * 100));
              return (
                <div key={d.date} className="flex h-full flex-col items-center justify-end gap-1.5">
                  <span className="text-[10px] font-semibold text-slate-500">
                    {d.estimatedProfit > 0 ? formatINRCompact(d.estimatedProfit) : ''}
                  </span>
                  <div
                    className={`w-full max-w-[36px] rounded-t-lg transition-all ${
                      d.estimatedProfit > 0 ? 'bg-brand-500' : 'bg-slate-100'
                    }`}
                    style={{ height: `${pct}%` }}
                    title={`${d.date}: ${d.scans} scans, ${formatINR(d.estimatedProfit)}`}
                  />
                  <span className="text-[11px] font-medium text-slate-500">{weekday(d.date)}</span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="card p-5">
          <h2 className="font-bold">Top Categories</h2>
          {categories.length === 0 ? (
            <p className="mt-4 text-sm text-slate-400">No completed scans yet.</p>
          ) : (
            <ul className="mt-4 space-y-3">
              {categories.map((c) => (
                <li key={c.category} className="flex items-center justify-between text-sm">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-slate-800">{c.category}</p>
                    <p className="text-xs text-slate-400">{c.count} scanned</p>
                  </div>
                  <span className="font-bold text-brand-700">{formatINR(c.estimatedProfit)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Selected scan detail drawer/card */}
      {selected && phone && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-500 uppercase tracking-wide">Selected Scan Details</h2>
            <button onClick={() => setSelected(null)} className="btn-ghost text-xs">Close</button>
          </div>
          <ScanResultCard
            scan={selected}
            phone={phone}
            onUpdated={(updated) => {
              setSelected(updated);
              load();
            }}
          />
        </div>
      )}

      {/* Recent scans list */}
      <div className="card overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <h2 className="font-bold">Recent Scans</h2>
          <span className="text-xs text-slate-400">Tap any item for caption & sold toggle</span>
        </div>
        <div className="divide-y divide-slate-100">
          {recentScans.map((s) => (
            <button
              key={s.id}
              onClick={() => s.status === 'COMPLETED' && setSelected(s)}
              className="flex w-full items-center gap-3 px-5 py-3.5 text-left transition hover:bg-slate-50"
            >
              {s.imageUrl ? (
                <img src={s.imageUrl} alt="" className="h-12 w-12 shrink-0 rounded-xl object-cover" />
              ) : (
                <div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-slate-100 text-slate-400">
                  <ShoppingBag className="h-5 w-5" />
                </div>
              )}
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="truncate font-semibold text-slate-900">
                    {s.productName ?? (s.status === 'FAILED' ? 'Scan failed' : 'Analysing…')}
                  </p>
                  {s.isSold && (
                    <span className="rounded-full bg-brand-600 px-2 py-0.5 text-[10px] font-bold text-white">SOLD</span>
                  )}
                </div>
                <p className="text-xs text-slate-500">
                  Cost {formatINR(s.costPrice)} → Sell {formatINR(s.suggestedPrice)} · {timeAgo(s.createdAt)}
                </p>
              </div>
              <div className="text-right">
                <VerdictBadge value={s.recommendation} />
                {s.netProfit !== null && (
                  <p className={`mt-1 text-xs font-bold ${s.netProfit > 0 ? 'text-brand-700' : 'text-red-600'}`}>
                    {s.netProfit > 0 ? '+' : ''}
                    {formatINR(s.netProfit)} ({formatPct(s.marginPct)})
                  </p>
                )}
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <PhoneGate title="View your Profit Dashboard">
      <DashboardBody />
    </PhoneGate>
  );
}
