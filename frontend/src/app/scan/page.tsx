'use client';

/**
 * Mobile-First PWA Web Scanner:
 *  - Live rear-camera capture (or photo upload fallback)
 *  - Cost price input (₹) with quick preset chips
 *  - Animated glowing emerald AI laser scan-line sweeping over the product photo while analyzing
 *  - Spring transitions when the result card arrives
 */
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Camera, ImagePlus, Loader2, RotateCcw, Sparkles } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { CameraCapture } from '@/components/CameraCapture';
import { PhoneGate } from '@/components/PhoneGate';
import { usePhone } from '@/components/PhoneProvider';
import { ScanResultCard } from '@/components/ScanResultCard';
import { api } from '@/lib/api';
import { compressImage } from '@/lib/image';
import type { Scan } from '@/lib/types';

const QUICK_COSTS = [250, 450, 650, 950, 1500];

function ScannerBody() {
  const { phone } = usePhone();
  const prefersReduced = useReducedMotion();
  const fileRef = useRef<HTMLInputElement>(null);

  const [cameraOpen, setCameraOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [costPrice, setCostPrice] = useState('450');
  const [submitting, setSubmitting] = useState(false);
  const [scan, setScan] = useState<Scan | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Clean up object URL on unmount / change
  useEffect(() => {
    if (!file) {
      setPreview(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  // Poll while the scan is queued or processing
  useEffect(() => {
    if (!scan || (scan.status !== 'QUEUED' && scan.status !== 'PROCESSING')) return;
    const timer = setInterval(async () => {
      try {
        const res = await api<{ scan: Scan }>(`/scans/${scan.id}`);
        setScan(res.scan);
      } catch {
        // transient network hiccup - keep polling
      }
    }, 1500);
    return () => clearInterval(timer);
  }, [scan]);

  const handleFile = (f: File) => {
    setFile(f);
    setCameraOpen(false);
    setScan(null);
    setError(null);
  };

  const reset = () => {
    setFile(null);
    setScan(null);
    setError(null);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!phone || !file) return;
    const cost = Number(costPrice);
    if (!Number.isFinite(cost) || cost <= 0) {
      setError('Enter a valid cost price in ₹');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const compressed = await compressImage(file);
      const fd = new FormData();
      fd.append('phone', phone);
      fd.append('costPrice', String(cost));
      fd.append('image', compressed);
      const res = await api<{ scan: Scan }>('/scans', { method: 'POST', body: fd });
      setScan(res.scan);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  const isAnalyzing = !!scan && (scan.status === 'QUEUED' || scan.status === 'PROCESSING');
  const busy = submitting || isAnalyzing;

  return (
    <div className="mx-auto max-w-xl space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-extrabold">Live Product Scanner</h1>
          <p className="text-sm text-slate-500">Snap a product & enter your cost price in ₹</p>
        </div>
        {(file || scan) && (
          <motion.button whileTap={{ scale: 0.95 }} onClick={reset} className="btn-ghost text-xs">
            <RotateCcw className="h-3.5 w-3.5" /> New scan
          </motion.button>
        )}
      </div>

      <AnimatePresence mode="wait">
        {/* Step 1: Capture / Upload + Cost Input */}
        {!scan && (
          <motion.div
            key="capture-form"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.25 }}
            className="card space-y-4 overflow-hidden p-4"
          >
            {cameraOpen ? (
              <CameraCapture onCapture={handleFile} onClose={() => setCameraOpen(false)} className="aspect-[4/5]" />
            ) : preview ? (
              <div className="relative overflow-hidden rounded-xl bg-slate-100">
                <img src={preview} alt="Selected product" className="max-h-96 w-full object-contain" />
                <button
                  type="button"
                  onClick={() => setFile(null)}
                  className="btn-secondary absolute right-3 top-3 py-1.5 text-xs"
                >
                  Retake
                </button>
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  type="button"
                  onClick={() => setCameraOpen(true)}
                  className="flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-brand-300 bg-brand-50/50 p-8 text-brand-800 transition hover:bg-brand-50"
                >
                  <span className="grid h-12 w-12 place-items-center rounded-full bg-brand-600 text-white shadow-md">
                    <Camera className="h-6 w-6" />
                  </span>
                  <span className="font-semibold">Open Live Camera</span>
                  <span className="text-xs text-brand-700/80">Rear camera capture</span>
                </motion.button>

                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50 p-8 text-slate-700 transition hover:bg-slate-100"
                >
                  <span className="grid h-12 w-12 place-items-center rounded-full bg-slate-200 text-slate-700">
                    <ImagePlus className="h-6 w-6" />
                  </span>
                  <span className="font-semibold">Upload Photo</span>
                  <span className="text-xs text-slate-500">Gallery or file picker</span>
                </motion.button>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleFile(f);
                    e.target.value = '';
                  }}
                />
              </div>
            )}

            {/* Cost price form */}
            <form onSubmit={submit} className="space-y-3">
              <div>
                <label htmlFor="costPrice" className="label">Your Cost Price (INR)</label>
                <div className="relative">
                  <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-base font-semibold text-slate-400">
                    ₹
                  </span>
                  <input
                    id="costPrice"
                    inputMode="decimal"
                    placeholder="450"
                    className="input pl-8 text-lg font-semibold"
                    value={costPrice}
                    onChange={(e) => setCostPrice(e.target.value.replace(/[^\d.]/g, ''))}
                  />
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {QUICK_COSTS.map((c) => (
                    <motion.button
                      key={c}
                      whileTap={{ scale: 0.94 }}
                      type="button"
                      onClick={() => setCostPrice(String(c))}
                      className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                        costPrice === String(c)
                          ? 'bg-brand-600 text-white shadow-sm'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      ₹{c}
                    </motion.button>
                  ))}
                </div>
              </div>

              {error && <p className="text-sm text-red-600">{error}</p>}

              <motion.button
                whileHover={{ scale: 1.01 }}
                whileTap={{ scale: 0.98 }}
                type="submit"
                disabled={!file || busy}
                className="btn-primary w-full py-3 text-base"
              >
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                {submitting ? 'Uploading…' : 'Analyse Profit with AI'}
              </motion.button>
            </form>
          </motion.div>
        )}

        {/* Step 2: Glowing Emerald AI Laser Scan-Line over product photo */}
        {isAnalyzing && (
          <motion.div
            key="analyzing"
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 300, damping: 26 }}
            className="card overflow-hidden p-4 space-y-4"
          >
            <div className="relative overflow-hidden rounded-xl bg-slate-950">
              {(preview || scan.imageUrl) && (
                <img
                  src={preview || scan.imageUrl || ''}
                  alt="Scanning product"
                  className="max-h-80 w-full object-contain opacity-90"
                />
              )}

              {/* Subtle emerald HUD tint & corner reticles */}
              <div className="pointer-events-none absolute inset-0 bg-emerald-950/20" />
              <div className="pointer-events-none absolute left-3 top-3 h-6 w-6 rounded-tl-lg border-l-2 border-t-2 border-emerald-400" />
              <div className="pointer-events-none absolute right-3 top-3 h-6 w-6 rounded-tr-lg border-r-2 border-t-2 border-emerald-400" />
              <div className="pointer-events-none absolute bottom-3 left-3 h-6 w-6 rounded-bl-lg border-b-2 border-l-2 border-emerald-400" />
              <div className="pointer-events-none absolute bottom-3 right-3 h-6 w-6 rounded-br-lg border-b-2 border-r-2 border-emerald-400" />

              {/* Sweeping emerald laser line */}
              {!prefersReduced && (
                <motion.div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 h-1 bg-gradient-to-r from-transparent via-emerald-400 to-transparent shadow-[0_0_24px_6px_rgba(16,185,129,0.85)]"
                  initial={{ top: '4%' }}
                  animate={{ top: ['4%', '94%', '4%'] }}
                  transition={{ duration: 2.1, repeat: Infinity, ease: 'easeInOut' }}
                />
              )}
            </div>

            <div className="flex items-center justify-center gap-3 py-1 text-center">
              <Loader2 className="h-5 w-5 animate-spin text-brand-600" />
              <div className="text-left">
                <p className="text-sm font-bold text-slate-900">Scanning with Gemini Vision…</p>
                <p className="text-xs text-slate-500">Checking fabric, quality & calculating your ₹ margin</p>
              </div>
            </div>
          </motion.div>
        )}

        {/* Step 3a: Failed */}
        {scan && scan.status === 'FAILED' && (
          <motion.div
            key="failed"
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            className="card space-y-3 border border-red-200 bg-red-50 p-6 text-center"
          >
            <p className="font-bold text-red-800">Analysis failed</p>
            <p className="text-sm text-red-700">{scan.error ?? 'Please try again with a clearer photo.'}</p>
            <button onClick={reset} className="btn-secondary">Try again</button>
          </motion.div>
        )}

        {/* Step 3b: Completed Result Card */}
        {scan && scan.status === 'COMPLETED' && phone && (
          <motion.div key={`result-${scan.id}`}>
            <ScanResultCard scan={scan} phone={phone} onUpdated={setScan} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function ScanPage() {
  return (
    <PhoneGate title="Link WhatsApp to scan">
      <ScannerBody />
    </PhoneGate>
  );
}
