'use client';

/**
 * Profit Dashboard:
 *  - Animated KPI stat counters (₹ & %)
 *  - 7-day estimated profit bar chart with smooth height animations
 *  - Top categories + recent scan history with hover/tap micro-interactions
 *  - One-click "Send Daily Report" button
 */
import { AnimatePresence, motion } from 'framer-motion';
import { BarChart3, BellRing, Camera, CheckCircle2, Download, Eye, EyeOff, FileText, Lock, RefreshCw, ShoppingBag, Wallet } from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { AnimatedNumber } from '@/components/AnimatedNumber';
import { EmptyDashboardIllustration } from '@/components/EmptyIllustrations';
import { PhoneGate } from '@/components/PhoneGate';
import { usePhone } from '@/components/PhoneProvider';
import { ScanResultCard } from '@/components/ScanResultCard';
import { hashPin, useShopProfile } from '@/components/ShopProfileProvider';
import { VerdictBadge } from '@/components/VerdictBadge';
import { api, postJson } from '@/lib/api';
import { formatINR, formatINRCompact, formatPct, timeAgo, weekday } from '@/lib/format';
import { downloadPdfReceipt } from '@/lib/pdfReceipt';
import type { Dashboard, Scan } from '@/lib/types';

function Metric({
  label,
  value,
  sub,
  accent = false,
  index = 0,
}: {
  label: string;
  value: React.ReactNode;
  sub?: string;
  accent?: boolean;
  index?: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 320, damping: 26, delay: index * 0.06 }}
      whileHover={{ y: -3, transition: { type: 'spring', stiffness: 400, damping: 25 } }}
      className={`rounded-2xl p-[1px] shadow-sm transition-shadow hover:shadow-md ${
        accent
          ? 'bg-gradient-to-br from-brand-400 via-brand-600 to-emerald-800'
          : 'bg-gradient-to-br from-slate-200/80 via-slate-100 to-slate-200/60 dark:from-slate-700/80 dark:via-slate-800 dark:to-slate-700/50'
      }`}
    >
      <div
        className={`h-full rounded-[15px] p-4 ${
          accent
            ? 'bg-gradient-to-br from-brand-600 to-emerald-800 text-white'
            : 'bg-white dark:bg-slate-900'
        }`}
      >
        <p className={`text-xs font-medium ${accent ? 'text-brand-100' : 'text-slate-500 dark:text-slate-400'}`}>{label}</p>
        <p className="tabular-nums mt-1 text-2xl font-extrabold tracking-tight">{value}</p>
        {sub && <p className={`mt-1 text-xs ${accent ? 'text-brand-100/90' : 'text-slate-500 dark:text-slate-400'}`}>{sub}</p>}
      </div>
    </motion.div>
  );
}

function DashboardBody() {
  const { phone } = usePhone();
  const { profile } = useShopProfile();
  const [data, setData] = useState<Dashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Scan | null>(null);
  const [sendingReport, setSendingReport] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [privacyMode, setPrivacyMode] = useState(false);
  const [pinPromptOpen, setPinPromptOpen] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);

  const togglePrivacy = () => {
    if (!privacyMode) {
      setPrivacyMode(true);
      setToast('Privacy Mode ON — Cost & profit figures are hidden from customers.');
      return;
    }
    if (profile.privacyPinHash) {
      setPinInput('');
      setPinError(null);
      setPinPromptOpen(true);
    } else {
      setPrivacyMode(false);
    }
  };

  const unlockPrivacy = async (e: React.FormEvent) => {
    e.preventDefault();
    const hashed = await hashPin(pinInput);
    if (hashed === profile.privacyPinHash) {
      setPrivacyMode(false);
      setPinPromptOpen(false);
      setPinInput('');
    } else {
      setPinError('Incorrect 4-digit PIN');
    }
  };

  const exportCsv = () => {
    if (!data?.recentScans.length) return;
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const headers = [
      'Date (IST)',
      'Scan ID',
      'Product',
      'Category',
      'Cost Price (INR)',
      'Suggested Price (INR)',
      'Sold',
      'Final Selling Price (INR)',
      'Net Profit (INR)',
      'Margin (%)',
      'Recommendation',
      'Payment Status',
      'Customer Name',
    ];
    const rows = data.recentScans.map((s) => {
      const dateIST = new Date(s.createdAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });
      const actualProfit = s.isSold && s.soldPrice !== null ? s.soldPrice - s.costPrice : s.netProfit;
      return [
        dateIST,
        s.id,
        s.productName ?? '',
        s.category ?? '',
        s.costPrice,
        s.suggestedPrice ?? '',
        s.isSold ? 'YES' : 'NO',
        s.soldPrice ?? '',
        actualProfit ?? '',
        s.marginPct ?? '',
        s.recommendation ?? '',
        s.isSold ? s.paymentStatus : '',
        s.customerName ?? '',
      ]
        .map(esc)
        .join(',');
    });
    const csv = [headers.map(esc).join(','), ...rows].join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bazaarscan-accounting-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    setToast('Exported accounting CSV!');
  };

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
      <div className="space-y-6">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          {[1, 2, 3, 4, 5].map((n) => (
            <div key={n} className="skeleton h-28 rounded-2xl" />
          ))}
        </div>
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="skeleton h-56 rounded-2xl lg:col-span-2" />
          <div className="skeleton h-56 rounded-2xl" />
        </div>
        <div className="skeleton h-64 rounded-2xl" />
      </div>
    );
  }

  if (!data?.user || !data.totals) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="card mx-auto max-w-md space-y-4 p-8 text-center"
      >
        <EmptyDashboardIllustration className="mx-auto h-36 w-36" />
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
      </motion.div>
    );
  }

  const { totals, today, trend, categories, recentScans } = data;
  const maxTrend = Math.max(...trend.map((d) => d.estimatedProfit), 1);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-extrabold">
            <Wallet className="h-5 w-5 text-brand-600" /> Profit Dashboard
          </h1>
          <p className="text-sm text-slate-500">
            Today: {today?.totalScans ?? 0} scans · {privacyMode ? '₹ ••••' : `${formatINR(today?.estimatedProfit ?? 0)} est. profit`}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <motion.button
            whileTap={{ scale: 0.96 }}
            onClick={togglePrivacy}
            className={`btn text-xs ${
              privacyMode
                ? 'bg-slate-900 text-white dark:bg-amber-500 dark:text-slate-950'
                : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50 dark:bg-slate-800 dark:text-slate-200 dark:ring-slate-700'
            }`}
          >
            {privacyMode ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            {privacyMode ? 'Privacy ON' : 'Hide Profit'}
          </motion.button>
          <motion.button whileTap={{ scale: 0.96 }} onClick={exportCsv} className="btn-secondary text-xs">
            <Download className="h-3.5 w-3.5 text-brand-600 dark:text-brand-400" /> Export CSV
          </motion.button>
          <motion.button
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.96 }}
            onClick={sendReportNow}
            disabled={sendingReport}
            className="btn-secondary text-xs"
          >
            <BellRing className="h-3.5 w-3.5 text-saffron-500" />
            {sendingReport ? 'Sending…' : 'Send Daily Report'}
          </motion.button>
          <motion.button
            whileTap={{ scale: 0.92 }}
            onClick={load}
            className="btn-ghost text-xs"
            aria-label="Refresh"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          </motion.button>
        </div>
      </div>

      {/* Optional 4-digit PIN Unlock Modal */}
      <AnimatePresence>
        {pinPromptOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
            <motion.form
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              onSubmit={unlockPrivacy}
              className="card w-full max-w-xs space-y-4 rounded-3xl p-6 text-center shadow-2xl"
            >
              <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-brand-50 text-brand-700 dark:bg-brand-900/40 dark:text-brand-300">
                <Lock className="h-6 w-6" />
              </span>
              <div>
                <h3 className="font-bold text-slate-900 dark:text-white">Enter 4-Digit PIN</h3>
                <p className="text-xs text-slate-500">Unlock cost prices &amp; profit margins</p>
              </div>
              <input
                autoFocus
                type="password"
                inputMode="numeric"
                maxLength={4}
                className="input text-center text-xl font-bold tracking-[0.5em]"
                value={pinInput}
                onChange={(e) => {
                  setPinInput(e.target.value.replace(/\D/g, '').slice(0, 4));
                  setPinError(null);
                }}
              />
              {pinError && <p className="text-xs font-semibold text-rose-600">{pinError}</p>}
              <div className="flex gap-2">
                <button type="button" onClick={() => setPinPromptOpen(false)} className="btn-ghost flex-1 text-xs">
                  Cancel
                </button>
                <button type="submit" disabled={pinInput.length !== 4} className="btn-primary flex-1 text-xs">
                  Unlock
                </button>
              </div>
            </motion.form>
          </div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="flex items-center gap-2 rounded-xl bg-brand-50 px-4 py-2.5 text-sm font-medium text-brand-800"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" /> {toast}
          </motion.div>
        )}
      </AnimatePresence>

      {/* KPI cards with animated counters (masked in Privacy Mode) */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Metric
          index={0}
          label="Potential Net Profit"
          value={privacyMode ? '₹ ••••' : <AnimatedNumber value={totals.potentialProfit} format={formatINRCompact} />}
          sub={`From ${totals.buyCount} Buy picks`}
          accent
        />
        <Metric
          index={1}
          label="Realised Profit"
          value={privacyMode ? '₹ ••••' : <AnimatedNumber value={totals.realisedProfit} format={formatINRCompact} />}
          sub={`${totals.soldCount} sold · ${formatINRCompact(totals.soldRevenue)} rev`}
        />
        <Metric
          index={2}
          label="Pending Udhaar"
          value={
            <span className={totals.pendingUdhaar > 0 ? 'text-amber-600' : ''}>
              <AnimatedNumber value={totals.pendingUdhaar} format={formatINRCompact} />
            </span>
          }
          sub={totals.udhaarCount > 0 ? `${totals.udhaarCount} credit sale(s) due` : 'All sales settled'}
        />
        <Metric
          index={3}
          label="Avg. Profit Margin"
          value={privacyMode ? '••.••%' : <AnimatedNumber value={totals.avgMarginPct} format={formatPct} />}
          sub={`${totals.totalScans} total scans`}
        />
        <Metric
          index={4}
          label="Buy vs. Skip"
          value={
            <>
              <AnimatedNumber value={totals.buyCount} format={(n) => String(Math.round(n))} />
              {' / '}
              <AnimatedNumber value={totals.skipCount} format={(n) => String(Math.round(n))} />
            </>
          }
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
            {trend.map((d, i) => {
              const pct = Math.max(6, Math.round((d.estimatedProfit / maxTrend) * 100));
              return (
                <div key={d.date} className="flex h-full flex-col items-center justify-end gap-1.5">
                  <span className="text-[10px] font-semibold text-slate-500">
                    {d.estimatedProfit > 0 ? formatINRCompact(d.estimatedProfit) : ''}
                  </span>
                  <motion.div
                    initial={{ height: 0 }}
                    animate={{ height: `${pct}%` }}
                    transition={{ type: 'spring', stiffness: 240, damping: 24, delay: i * 0.05 }}
                    className={`w-full max-w-[36px] rounded-t-lg ${
                      d.estimatedProfit > 0 ? 'bg-gradient-to-t from-brand-600 to-emerald-400' : 'bg-slate-100'
                    }`}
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

      {/* Selected scan detail card */}
      <AnimatePresence>
        {selected && phone && (
          <motion.div
            key={selected.id}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            className="space-y-2"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold uppercase tracking-wide text-slate-500">Selected Scan Details</h2>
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
          </motion.div>
        )}
      </AnimatePresence>

      {/* Recent scans list */}
      <div className="card overflow-hidden rounded-3xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 dark:border-slate-800">
          <h2 className="font-bold">Recent Scans</h2>
          <span className="text-xs text-slate-400">Tap any item for caption & sold toggle</span>
        </div>
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {recentScans.map((s) => (
            <motion.button
              key={s.id}
              whileTap={{ scale: 0.99 }}
              onClick={() => s.status === 'COMPLETED' && setSelected(s)}
              className="flex w-full items-center gap-3 px-5 py-3.5 text-left transition hover:bg-slate-50 dark:hover:bg-slate-800/60"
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
                  <p className="truncate font-semibold text-slate-900 dark:text-slate-100">
                    {s.productName ?? (s.status === 'FAILED' ? 'Scan failed' : 'Analysing…')}
                  </p>
                  {s.isSold && s.paymentStatus === 'UDHAAR' && (
                    <span className="rounded-full bg-amber-500 px-2 py-0.5 text-[10px] font-bold text-white">
                      UDHAAR{s.customerName ? ` · ${s.customerName}` : ''}
                    </span>
                  )}
                  {s.isSold && s.paymentStatus !== 'UDHAAR' && (
                    <span className="rounded-full bg-brand-600 px-2 py-0.5 text-[10px] font-bold text-white">SOLD</span>
                  )}
                </div>
                <p className="tabular-nums text-xs text-slate-500 dark:text-slate-400">
                  Cost {privacyMode ? '₹•••' : formatINR(s.costPrice)} → Sell {formatINR(s.suggestedPrice)} · {timeAgo(s.createdAt)}
                </p>
              </div>
              <div className="flex items-center gap-2 text-right">
                {s.isSold && (
                  <span
                    role="button"
                    tabIndex={0}
                    onClick={(e) => {
                      e.stopPropagation();
                      downloadPdfReceipt(s, { shopName: profile.shopName, upiId: profile.upiId, shopPhone: phone ?? undefined });
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.stopPropagation();
                        downloadPdfReceipt(s, { shopName: profile.shopName, upiId: profile.upiId, shopPhone: phone ?? undefined });
                      }
                    }}
                    className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-brand-50 hover:text-brand-700 dark:bg-slate-800 dark:text-slate-200"
                    title="Download PDF Bill"
                  >
                    <FileText className="h-3.5 w-3.5" /> Bill
                  </span>
                )}
                <div>
                  <VerdictBadge value={s.recommendation} />
                  {s.netProfit !== null && (
                    <p className={`tabular-nums mt-1 text-xs font-bold ${s.netProfit > 0 ? 'text-brand-700 dark:text-brand-400' : 'text-rose-600 dark:text-rose-400'}`}>
                      {privacyMode
                        ? '₹ •••'
                        : `${s.netProfit > 0 ? '+' : ''}${formatINR(s.netProfit)} (${formatPct(s.marginPct)})`}
                    </p>
                  )}
                </div>
              </div>
            </motion.button>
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
