'use client';

/**
 * Dynamic UPI Payment QR Code widget (`qrcode.react`) with PNG download & share.
 */
import { motion } from 'framer-motion';
import { Download, QrCode, Settings, Share2 } from 'lucide-react';
import { QRCodeCanvas } from 'qrcode.react';
import { useRef, useState } from 'react';
import { formatINR } from '@/lib/format';
import { buildUpiUrl, useShopProfile } from './ShopProfileProvider';

export function UpiQrPanel({ amount, productName }: { amount: number; productName?: string | null }) {
  const { profile, setSettingsOpen } = useShopProfile();
  const [open, setOpen] = useState(false);
  const qrWrapRef = useRef<HTMLDivElement>(null);

  const upiUrl = profile.upiId
    ? buildUpiUrl({
        upiId: profile.upiId,
        shopName: profile.shopName,
        amount,
        note: productName ? `BazaarScan-${productName.slice(0, 24)}` : 'BazaarScanOrder',
      })
    : '';

  const downloadQr = () => {
    const canvas = qrWrapRef.current?.querySelector('canvas');
    if (!canvas) return;
    const link = document.createElement('a');
    link.href = canvas.toDataURL('image/png');
    link.download = `upi-qr-${Math.round(amount)}.png`;
    link.click();
  };

  const shareUpi = async () => {
    const text = `Pay ${formatINR(amount)} to ${profile.shopName} via UPI (${profile.upiId}):\n${upiUrl}`;
    if (navigator.share) {
      await navigator.share({ title: `Pay ${formatINR(amount)}`, text }).catch(() => undefined);
    } else {
      window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
    }
  };

  return (
    <div className="rounded-2xl bg-slate-50 p-3 ring-1 ring-slate-200/70 dark:bg-slate-800/60 dark:ring-white/10">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="flex flex-1 items-center gap-2 text-left text-sm font-bold text-slate-900 dark:text-white"
        >
          <QrCode className="h-4 w-4 text-brand-600 dark:text-brand-400" />
          Collect UPI Payment ({formatINR(amount)})
        </button>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="text-xs font-semibold text-brand-700 hover:underline dark:text-brand-400"
        >
          {open ? 'Hide QR' : 'Show QR'}
        </button>
      </div>

      {open && (
        <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="mt-3">
          {!profile.upiId ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-amber-50 p-3 text-xs text-amber-900 dark:bg-amber-900/30 dark:text-amber-200">
              <span>Add your UPI ID (e.g. shop@upi) in Shop Settings to generate instant payment QRs.</span>
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                className="btn bg-amber-500 px-3 py-1.5 text-xs text-white hover:bg-amber-600"
              >
                <Settings className="h-3.5 w-3.5" /> Set UPI ID
              </button>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-3 rounded-2xl bg-white p-4 text-center ring-1 ring-slate-200/60 dark:bg-slate-900 dark:ring-white/10 sm:flex-row sm:text-left">
              <div ref={qrWrapRef} className="rounded-xl bg-white p-2 shadow-sm ring-1 ring-slate-200">
                <QRCodeCanvas value={upiUrl} size={136} level="M" includeMargin={false} />
              </div>
              <div className="min-w-0 flex-1 space-y-2">
                <div>
                  <p className="font-bold text-slate-900 dark:text-white">{profile.shopName}</p>
                  <p className="truncate text-xs text-slate-500 dark:text-slate-400">{profile.upiId}</p>
                  <p className="tabular-nums mt-1 text-base font-extrabold text-brand-700 dark:text-brand-400">
                    {formatINR(amount)}
                  </p>
                </div>
                <div className="flex flex-wrap justify-center gap-1.5 sm:justify-start">
                  <button type="button" onClick={downloadQr} className="btn-secondary px-2.5 py-1.5 text-xs">
                    <Download className="h-3.5 w-3.5" /> Save QR
                  </button>
                  <button type="button" onClick={shareUpi} className="btn-secondary px-2.5 py-1.5 text-xs">
                    <Share2 className="h-3.5 w-3.5" /> Share UPI
                  </button>
                </div>
              </div>
            </div>
          )}
        </motion.div>
      )}
    </div>
  );
}
