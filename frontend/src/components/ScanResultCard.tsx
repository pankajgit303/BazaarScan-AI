'use client';

import confetti from 'canvas-confetti';
import { motion, useReducedMotion } from 'framer-motion';
import {
  Check,
  Clock,
  Copy,
  Download,
  FileText,
  Gift,
  IndianRupee,
  Megaphone,
  Share2,
  ShoppingBag,
  Sparkles,
  Tag,
} from 'lucide-react';
import { useState } from 'react';
import { api, postJson } from '@/lib/api';
import { formatINR, formatPct, formatPhone } from '@/lib/format';
import { downloadPdfReceipt } from '@/lib/pdfReceipt';
import { downloadStatusCard } from '@/lib/statusCard';
import type { PaymentStatus, Scan } from '@/lib/types';
import { AnimatedNumber } from './AnimatedNumber';
import { BargainingAssistant } from './BargainingAssistant';
import { useShopProfile } from './ShopProfileProvider';
import { UpiQrPanel } from './UpiQrPanel';
import { VerdictBadge } from './VerdictBadge';

type CaptionLang = 'en' | 'hi' | 'bn';

function Stat({
  label,
  value,
  format,
  tone = 'default',
}: {
  label: string;
  value: number | null | undefined;
  format: (n: number) => string;
  tone?: 'default' | 'good' | 'bad';
}) {
  const color =
    tone === 'good'
      ? 'text-brand-700 dark:text-brand-400'
      : tone === 'bad'
        ? 'text-rose-600 dark:text-rose-400'
        : 'text-slate-900 dark:text-white';
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 320, damping: 26 }}
      className="rounded-2xl bg-slate-50 p-3 ring-1 ring-slate-200/60 dark:bg-slate-800/70 dark:ring-white/10"
    >
      <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{label}</p>
      <p className={`tabular-nums mt-0.5 text-lg font-extrabold ${color}`}>
        <AnimatedNumber value={value} format={format} />
      </p>
    </motion.div>
  );
}

/** Full AI result: identification, animated profit plan, multilingual captions, 9:16 Status Card download, and Paid/Udhaar Mark Sold. */
export function ScanResultCard({ scan, phone, onUpdated }: { scan: Scan; phone: string; onUpdated?: (s: Scan) => void }) {
  const prefersReduced = useReducedMotion();
  const { profile } = useShopProfile();
  const [lang, setLang] = useState<CaptionLang>('en');
  const [copied, setCopied] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [soldPrice, setSoldPrice] = useState(String(scan.suggestedPrice ?? ''));
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>('PAID');
  const [customerName, setCustomerName] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeCaptionBody =
    lang === 'hi'
      ? scan.captionHindi || scan.marketingCaption
      : lang === 'bn'
        ? scan.captionBengali || scan.marketingCaption
        : scan.marketingCaption;

  const fullCaption = [activeCaptionBody, scan.hashtags.join(' ')].filter(Boolean).join('\n\n');
  const profitTone = (scan.netProfit ?? 0) > 0 ? 'good' : 'bad';

  const copy = async () => {
    await navigator.clipboard.writeText(fullCaption);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const share = async () => {
    if (navigator.share) {
      await navigator.share({ text: fullCaption }).catch(() => undefined);
    } else {
      window.open(`https://wa.me/?text=${encodeURIComponent(fullCaption)}`, '_blank', 'noopener');
    }
  };

  const handleDownloadCard = async () => {
    setDownloading(true);
    setError(null);
    try {
      await downloadStatusCard(scan, profile.shopName || formatPhone(phone));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setDownloading(false);
    }
  };

  const markSold = async () => {
    setSaving(true);
    setError(null);
    try {
      const res = await postJson<{ scan: Scan }>(`/scans/${scan.id}/sold`, {
        phone,
        soldPrice: Number(soldPrice),
        paymentStatus,
        customerName: paymentStatus === 'UDHAAR' ? customerName.trim() || undefined : undefined,
      });
      if (!prefersReduced) {
        confetti({
          particleCount: 55,
          spread: 62,
          origin: { y: 0.72 },
          colors: ['#10b981', '#059669', '#f59e0b', '#fbbf24', '#ffffff'],
          disableForReducedMotion: true,
        });
      }
      onUpdated?.(res.scan);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const settleUdhaar = async () => {
    setSaving(true);
    setError(null);
    try {
      const res = await api<{ scan: Scan }>(`/scans/${scan.id}/payment`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, paymentStatus: 'PAID' }),
      });
      onUpdated?.(res.scan);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ type: 'spring', stiffness: 280, damping: 24 }}
      className="card overflow-hidden rounded-3xl shadow-card hover:shadow-card-hover"
    >
      <div className="flex gap-4 p-4">
        {scan.imageUrl && (
          <img src={scan.imageUrl} alt={scan.productName ?? 'Product'} className="h-24 w-24 shrink-0 rounded-xl object-cover ring-1 ring-slate-200" />
        )}
        <div className="min-w-0 flex-1">
          <VerdictBadge value={scan.recommendation} />
          <h3 className="mt-1.5 truncate text-lg font-bold">{scan.productName}</h3>
          <p className="text-sm text-slate-500">
            {scan.category} · {scan.material}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Quality: <b className="text-slate-700">{scan.quality}</b> ({scan.qualityScore}/10) · Demand:{' '}
            <b className="text-slate-700">{scan.demandLevel}</b>
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 px-4 sm:grid-cols-4">
        <Stat label="Cost Price" value={scan.costPrice} format={formatINR} />
        <Stat label="Sell At" value={scan.suggestedPrice} format={formatINR} />
        <Stat label="Net Profit" value={scan.netProfit} format={formatINR} tone={profitTone} />
        <Stat label="Margin" value={scan.marginPct} format={formatPct} tone={profitTone} />
      </div>

      {scan.marketPriceLow !== null && (
        <p className="px-4 pt-2 text-xs text-slate-500">
          <Tag className="mr-1 inline h-3.5 w-3.5" />
          Market range {formatINR(scan.marketPriceLow)} – {formatINR(scan.marketPriceHigh)}
        </p>
      )}

      <div className="space-y-3 p-4">
        <div className={`rounded-xl p-3 text-sm ${scan.recommendation === 'BUY_AND_RESELL' ? 'bg-brand-50 text-brand-900' : 'bg-red-50 text-red-900'}`}>
          <p className="flex items-center gap-1.5 font-semibold">
            <Sparkles className="h-4 w-4" /> Why this verdict
          </p>
          <ul className="mt-1 list-inside list-disc space-y-0.5">
            {scan.verdictReasons.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
          {scan.reasoning && <p className="mt-2 text-xs opacity-80">{scan.reasoning}</p>}
        </div>

        {/* Multilingual Caption Switcher + 9:16 Status Card Download */}
        <div className="rounded-2xl bg-slate-50 p-3.5 space-y-2.5 ring-1 ring-slate-200/50 dark:bg-slate-800/60 dark:ring-white/10">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="flex items-center gap-1.5 text-sm font-semibold">
              <Megaphone className="h-4 w-4 text-saffron-500" /> Ready-to-post caption
            </p>
            <div className="flex flex-wrap gap-1">
              <motion.button whileTap={{ scale: 0.94 }} onClick={copy} className="btn-ghost px-2 py-1 text-xs">
                {copied ? <Check className="h-3.5 w-3.5 text-brand-600" /> : <Copy className="h-3.5 w-3.5" />} {copied ? 'Copied' : 'Copy'}
              </motion.button>
              <motion.button whileTap={{ scale: 0.94 }} onClick={share} className="btn-ghost px-2 py-1 text-xs">
                <Share2 className="h-3.5 w-3.5" /> Share
              </motion.button>
              <motion.button
                whileTap={{ scale: 0.94 }}
                onClick={handleDownloadCard}
                disabled={downloading}
                className="btn bg-emerald-600 px-2.5 py-1 text-xs text-white hover:bg-emerald-700"
              >
                <Download className="h-3.5 w-3.5" /> {downloading ? 'Rendering…' : 'Status Card'}
              </motion.button>
            </div>
          </div>

          {/* Language tabs */}
          <div className="flex gap-1.5">
            {(
              [
                ['en', 'English'],
                ['hi', 'Hindi'],
                ['bn', 'বাংলা'],
              ] as const
            ).map(([code, label]) => (
              <button
                key={code}
                type="button"
                onClick={() => setLang(code)}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                  lang === code ? 'bg-slate-900 text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-100'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <p className="whitespace-pre-wrap text-sm text-slate-700 dark:text-slate-200">{activeCaptionBody}</p>
          <p className="text-xs font-medium text-brand-700 dark:text-brand-400">{scan.hashtags.join(' ')}</p>
        </div>

        {scan.comboStrategy && (
          <div className="rounded-xl bg-saffron-400/10 p-3 text-sm">
            <p className="flex items-center gap-1.5 font-semibold text-saffron-600">
              <Gift className="h-4 w-4" /> Combo / upsell idea
            </p>
            <p className="mt-1 text-slate-700 dark:text-slate-200">{scan.comboStrategy}</p>
          </div>
        )}

        {/* AI Bargaining Assistant */}
        {scan.suggestedPrice !== null && (
          <BargainingAssistant
            costPrice={scan.costPrice}
            suggestedPrice={scan.suggestedPrice}
            productName={scan.productName ?? 'this item'}
          />
        )}

        {/* Dynamic UPI Payment QR */}
        {(scan.soldPrice ?? scan.suggestedPrice) !== null && (
          <UpiQrPanel
            amount={scan.soldPrice ?? scan.suggestedPrice ?? scan.costPrice}
            productName={scan.productName}
          />
        )}

        {/* Mark Sold + Paid / Udhaar Toggle + 1-Click PDF Bill */}
        {scan.isSold ? (
          <motion.div
            initial={{ scale: 0.94, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 360, damping: 22 }}
            className={`flex flex-wrap items-center justify-between gap-2 rounded-xl p-3 text-sm font-semibold text-white ${
              scan.paymentStatus === 'UDHAAR' ? 'bg-amber-600' : 'bg-brand-600'
            }`}
          >
            <span className="flex items-center gap-2">
              {scan.paymentStatus === 'UDHAAR' ? <Clock className="h-4 w-4" /> : <ShoppingBag className="h-4 w-4" />}
              {scan.paymentStatus === 'UDHAAR'
                ? `Udhaar Pending: ${formatINR(scan.soldPrice)}${scan.customerName ? ` (${scan.customerName})` : ''}`
                : `Sold for ${formatINR(scan.soldPrice)} · Profit ${formatINR((scan.soldPrice ?? 0) - scan.costPrice)}`}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  downloadPdfReceipt(scan, {
                    shopName: profile.shopName,
                    upiId: profile.upiId,
                    shopPhone: phone,
                  })
                }
                className="inline-flex items-center gap-1 rounded-lg bg-white/20 px-2.5 py-1 text-xs font-bold text-white hover:bg-white/30"
              >
                <FileText className="h-3.5 w-3.5" /> PDF Bill
              </button>
              {scan.paymentStatus === 'UDHAAR' && (
                <button
                  onClick={settleUdhaar}
                  disabled={saving}
                  className="rounded-lg bg-white/20 px-3 py-1 text-xs font-bold text-white hover:bg-white/30"
                >
                  {saving ? 'Updating…' : 'Mark Paid'}
                </button>
              )}
            </div>
          </motion.div>
        ) : (
          <div className="space-y-2 rounded-2xl bg-slate-50 p-3 ring-1 ring-slate-200/60 dark:bg-slate-800/60 dark:ring-white/10">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-600">Payment Mode</span>
              <div className="inline-flex rounded-lg bg-slate-200/80 p-0.5 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setPaymentStatus('PAID')}
                  className={`rounded-md px-2.5 py-1 transition ${
                    paymentStatus === 'PAID' ? 'bg-brand-600 text-white shadow-sm' : 'text-slate-600'
                  }`}
                >
                  Paid
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentStatus('UDHAAR')}
                  className={`rounded-md px-2.5 py-1 transition ${
                    paymentStatus === 'UDHAAR' ? 'bg-amber-500 text-white shadow-sm' : 'text-slate-600'
                  }`}
                >
                  Udhaar (Pending)
                </button>
              </div>
            </div>

            {paymentStatus === 'UDHAAR' && (
              <input
                type="text"
                placeholder="Customer name for Udhaar book (optional)"
                className="input text-xs"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
              />
            )}

            <div className="flex gap-2">
              <div className="relative flex-1">
                <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-slate-400">
                  <IndianRupee className="h-3.5 w-3.5" />
                </span>
                <input
                  inputMode="decimal"
                  className="input pl-7"
                  value={soldPrice}
                  onChange={(e) => setSoldPrice(e.target.value.replace(/[^\d.]/g, ''))}
                  aria-label="Sold price"
                />
              </div>
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.96 }}
                onClick={markSold}
                disabled={saving || !Number(soldPrice)}
                className={`btn whitespace-nowrap ${
                  paymentStatus === 'UDHAAR'
                    ? 'bg-amber-500 text-white hover:bg-amber-600'
                    : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-100'
                }`}
              >
                <ShoppingBag className="h-4 w-4" />{' '}
                {saving ? 'Saving…' : paymentStatus === 'UDHAAR' ? 'Save Udhaar' : 'Mark sold'}
              </motion.button>
            </div>
          </div>
        )}
        {error && <p className="text-sm text-red-600">{error}</p>}
        {scan.aiModel && <p className="text-right text-[11px] text-slate-400">Analysed by {scan.aiModel}</p>}
      </div>
    </motion.div>
  );
}
