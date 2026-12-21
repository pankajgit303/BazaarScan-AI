'use client';

import { Check, Copy, Gift, Megaphone, Share2, ShoppingBag, Sparkles, Tag } from 'lucide-react';
import { useState } from 'react';
import { postJson } from '@/lib/api';
import { formatINR, formatPct } from '@/lib/format';
import type { Scan } from '@/lib/types';
import { VerdictBadge } from './VerdictBadge';

function Stat({ label, value, tone = 'default' }: { label: string; value: string; tone?: 'default' | 'good' | 'bad' }) {
  const color = tone === 'good' ? 'text-brand-700' : tone === 'bad' ? 'text-red-600' : 'text-slate-900';
  return (
    <div className="rounded-xl bg-slate-50 p-3">
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <p className={`mt-0.5 text-lg font-bold ${color}`}>{value}</p>
    </div>
  );
}

/** Full AI result: identification, profit plan, verdict, caption, combo idea, mark-as-sold. */
export function ScanResultCard({ scan, phone, onUpdated }: { scan: Scan; phone: string; onUpdated?: (s: Scan) => void }) {
  const [copied, setCopied] = useState(false);
  const [soldPrice, setSoldPrice] = useState(String(scan.suggestedPrice ?? ''));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const caption = [scan.marketingCaption, scan.hashtags.join(' ')].filter(Boolean).join('\n\n');
  const profitTone = (scan.netProfit ?? 0) > 0 ? 'good' : 'bad';

  const copy = async () => {
    await navigator.clipboard.writeText(caption);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const share = async () => {
    if (navigator.share) {
      await navigator.share({ text: caption }).catch(() => undefined);
    } else {
      window.open(`https://wa.me/?text=${encodeURIComponent(caption)}`, '_blank', 'noopener');
    }
  };

  const markSold = async () => {
    setSaving(true);
    setError(null);
    try {
      const res = await postJson<{ scan: Scan }>(`/scans/${scan.id}/sold`, { phone, soldPrice: Number(soldPrice) });
      onUpdated?.(res.scan);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="card animate-fade-up overflow-hidden">
      <div className="flex gap-4 p-4">
        {scan.imageUrl && <img src={scan.imageUrl} alt={scan.productName ?? 'Product'} className="h-24 w-24 shrink-0 rounded-xl object-cover" />}
        <div className="min-w-0 flex-1">
          <VerdictBadge value={scan.recommendation} />
          <h3 className="mt-1.5 truncate text-lg font-bold">{scan.productName}</h3>
          <p className="text-sm text-slate-500">
            {scan.category} · {scan.material}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Quality: <b className="text-slate-700">{scan.quality}</b> ({scan.qualityScore}/10) · Demand: <b className="text-slate-700">{scan.demandLevel}</b>
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 px-4 sm:grid-cols-4">
        <Stat label="Cost Price" value={formatINR(scan.costPrice)} />
        <Stat label="Sell At" value={formatINR(scan.suggestedPrice)} />
        <Stat label="Net Profit" value={formatINR(scan.netProfit)} tone={profitTone} />
        <Stat label="Margin" value={formatPct(scan.marginPct)} tone={profitTone} />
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

        <div className="rounded-xl bg-slate-50 p-3">
          <div className="flex items-center justify-between">
            <p className="flex items-center gap-1.5 text-sm font-semibold">
              <Megaphone className="h-4 w-4 text-saffron-500" /> Ready-to-post caption
            </p>
            <div className="flex gap-1">
              <button onClick={copy} className="btn-ghost px-2 py-1 text-xs">
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />} {copied ? 'Copied' : 'Copy'}
              </button>
              <button onClick={share} className="btn-ghost px-2 py-1 text-xs">
                <Share2 className="h-3.5 w-3.5" /> Share
              </button>
            </div>
          </div>
          <p className="mt-2 whitespace-pre-wrap text-sm text-slate-700">{scan.marketingCaption}</p>
          <p className="mt-2 text-xs font-medium text-brand-700">{scan.hashtags.join(' ')}</p>
        </div>

        {scan.comboStrategy && (
          <div className="rounded-xl bg-saffron-400/10 p-3 text-sm">
            <p className="flex items-center gap-1.5 font-semibold text-saffron-600">
              <Gift className="h-4 w-4" /> Combo / upsell idea
            </p>
            <p className="mt-1 text-slate-700">{scan.comboStrategy}</p>
          </div>
        )}

        {scan.isSold ? (
          <p className="flex items-center gap-2 rounded-xl bg-brand-600 p-3 text-sm font-semibold text-white">
            <ShoppingBag className="h-4 w-4" /> Sold for {formatINR(scan.soldPrice)} · Profit {formatINR((scan.soldPrice ?? 0) - scan.costPrice)}
          </p>
        ) : (
          <div className="flex gap-2">
            <div className="relative flex-1">
              <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-slate-400">₹</span>
              <input
                inputMode="decimal"
                className="input pl-7"
                value={soldPrice}
                onChange={(e) => setSoldPrice(e.target.value.replace(/[^\d.]/g, ''))}
                aria-label="Sold price"
              />
            </div>
            <button onClick={markSold} disabled={saving || !Number(soldPrice)} className="btn-secondary whitespace-nowrap">
              <ShoppingBag className="h-4 w-4" /> {saving ? 'Saving…' : 'Mark sold'}
            </button>
          </div>
        )}
        {error && <p className="text-sm text-red-600">{error}</p>}
        {scan.aiModel && <p className="text-right text-[11px] text-slate-400">Analysed by {scan.aiModel}</p>}
      </div>
    </div>
  );
}
