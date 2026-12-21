'use client';

/**
 * Interactive "Customer Bargaining?" Assistant:
 * Deterministically computes the Safe Floor Price from costPrice + minMarginPct
 * so the reseller never sells at a loss, and provides polite counter-offer replies in EN / Hinglish / Bengali.
 */
import { motion } from 'framer-motion';
import { Check, Copy, Handshake, IndianRupee, ShieldAlert } from 'lucide-react';
import { useState } from 'react';
import { formatINR } from '@/lib/format';
import { useShopProfile } from './ShopProfileProvider';

type Lang = 'en' | 'hi' | 'bn';

export function BargainingAssistant({
  costPrice,
  suggestedPrice,
  productName,
}: {
  costPrice: number;
  suggestedPrice: number;
  productName: string;
}) {
  const { profile } = useShopProfile();
  const minMargin = profile.minMarginPct || 25;

  // Deterministic safe floor price: ensures profit margin >= minMargin% (and strictly above cost)
  const floorPrice = Math.max(costPrice + 30, Math.ceil(costPrice / (1 - minMargin / 100)));
  const [offerInput, setOfferInput] = useState(String(Math.max(costPrice, Math.round(suggestedPrice * 0.85))));
  const [lang, setLang] = useState<Lang>('hi');
  const [copied, setCopied] = useState(false);

  const offer = Number(offerInput) || 0;
  const remainingProfit = Math.round((offer - costPrice) * 100) / 100;
  const offerMargin = offer > 0 ? Math.round(((offer - costPrice) / offer) * 1000) / 10 : 0;

  let verdict: 'ACCEPT' | 'COUNTER' | 'DECLINE' = 'COUNTER';
  if (offer >= floorPrice) verdict = 'ACCEPT';
  else if (offer <= costPrice) verdict = 'DECLINE';

  const counterPrice = Math.max(floorPrice, Math.round((floorPrice + suggestedPrice) / 2));

  const replies: Record<Lang, string> =
    verdict === 'ACCEPT'
      ? {
          en: `Done! For you, I can confirm ${productName} at ${formatINR(offer)}. Shall I pack it for you?`,
          hi: `Done ji! Aapke liye ${productName} ${formatINR(offer)} mein final kar dete hain. Pack kar doon?`,
          bn: `ঠিক আছে! আপনার জন্য ${productName} মাত্র ${formatINR(offer)} টাকায় কনফার্ম করে দিলাম। প্যাক করে দেব?`,
        }
      : verdict === 'COUNTER'
        ? {
            en: `This is premium quality stock — ${formatINR(offer)} is too low for us. Best final price I can do for you is ${formatINR(counterPrice)}.`,
            hi: `Ji quality ekdum top-class hai, ${formatINR(offer)} mein padta nahi hai. Aapke liye last final price ${formatINR(counterPrice)} laga deta hoon!`,
            bn: `দাদা/দিদি, কোয়ালিটি খুব ভালো — ${formatINR(offer)} টাকায় দেওয়া সম্ভব নয়। আপনার জন্য একদম ফাইনাল দাম ${formatINR(counterPrice)} টাকা করে দিচ্ছি!`,
          }
        : {
            en: `Sorry, ${formatINR(offer)} is below our wholesale cost! The absolute lowest we can offer is ${formatINR(floorPrice)}.`,
            hi: `Maaf kijiyega, ${formatINR(offer)} hamari khareed se bhi kam hai! Last se last ${formatINR(floorPrice)} tak ho payega.`,
            bn: `দুঃখিত, ${formatINR(offer)} টাকা আমাদের কেনা দামের থেকেও কম! একদম শেষ দাম ${formatINR(floorPrice)} টাকায় নিতে পারেন।`,
          };

  const copyReply = async () => {
    await navigator.clipboard.writeText(replies[lang]);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div className="space-y-3 rounded-2xl bg-slate-50 p-3.5 ring-1 ring-slate-200/70 dark:bg-slate-800/70 dark:ring-white/10">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-sm font-bold text-slate-900 dark:text-white">
          <Handshake className="h-4 w-4 text-brand-600 dark:text-brand-400" /> Customer Bargaining?
        </p>
        <span className="tabular-nums rounded-full bg-brand-100 px-2.5 py-0.5 text-[11px] font-bold text-brand-800 dark:bg-brand-900/60 dark:text-brand-300">
          Safe Floor: {formatINR(floorPrice)}
        </span>
      </div>

      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-slate-400">
            <IndianRupee className="h-3.5 w-3.5" />
          </span>
          <input
            inputMode="decimal"
            className="input tabular-nums py-2 pl-8 text-sm font-semibold"
            placeholder="Customer's offer"
            value={offerInput}
            onChange={(e) => setOfferInput(e.target.value.replace(/[^\d.]/g, ''))}
            aria-label="Customer offered price"
          />
        </div>
        <span
          className={`shrink-0 rounded-xl px-3 py-2 text-xs font-extrabold ${
            verdict === 'ACCEPT'
              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300'
              : verdict === 'COUNTER'
                ? 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300'
                : 'bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300'
          }`}
        >
          {verdict === 'ACCEPT' ? 'ACCEPT' : verdict === 'COUNTER' ? `COUNTER ${formatINR(counterPrice)}` : 'DECLINE'}
        </span>
      </div>

      <p className="tabular-nums flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
        {verdict === 'DECLINE' && <ShieldAlert className="h-3.5 w-3.5 text-rose-500" />}
        At {formatINR(offer)}: {remainingProfit >= 0 ? `Profit ${formatINR(remainingProfit)} (${offerMargin}%)` : `Loss of ${formatINR(Math.abs(remainingProfit))}`}
      </p>

      {/* Polite counter-offer reply in EN / HI / BN */}
      <div className="space-y-2 rounded-xl bg-white p-3 ring-1 ring-slate-200/70 dark:bg-slate-900 dark:ring-white/10">
        <div className="flex items-center justify-between gap-2">
          <div className="flex gap-1">
            {(
              [
                ['en', 'EN'],
                ['hi', 'Hinglish'],
                ['bn', 'বাংলা'],
              ] as const
            ).map(([code, label]) => (
              <button
                key={code}
                type="button"
                onClick={() => setLang(code)}
                className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                  lang === code
                    ? 'bg-slate-900 text-white dark:bg-brand-600'
                    : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <motion.button whileTap={{ scale: 0.94 }} type="button" onClick={copyReply} className="btn-ghost px-2 py-1 text-xs">
            {copied ? <Check className="h-3.5 w-3.5 text-brand-600" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? 'Copied' : 'Copy reply'}
          </motion.button>
        </div>
        <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-200">{replies[lang]}</p>
      </div>
    </div>
  );
}
