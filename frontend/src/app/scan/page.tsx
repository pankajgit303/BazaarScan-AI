'use client';

/**
 * Mobile-First PWA Web Scanner:
 *  - Live rear-camera capture (or photo upload fallback)
 *  - Cost price input (₹) with quick preset chips + hands-free Web Speech API Voice Input
 *  - Real-time SSE updates (instant result arrival without aggressive polling)
 *  - Glowing emerald AI laser scan-line sweeping over the product photo while analyzing
 */
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Camera, CloudOff, CloudUpload, ImagePlus, IndianRupee, Loader2, Mic, MicOff, RotateCcw, ScanLine, Sparkles } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { CameraCapture } from '@/components/CameraCapture';
import { PhoneGate } from '@/components/PhoneGate';
import { usePhone } from '@/components/PhoneProvider';
import { SampleProductPicker } from '@/components/SampleProductPicker';
import { ScanResultCard } from '@/components/ScanResultCard';
import { api } from '@/lib/api';
import { compressImage } from '@/lib/image';
import { enqueueOfflineScan, listOfflineScans, removeOfflineScan } from '@/lib/offlineQueue';
import type { Scan } from '@/lib/types';
import { useRealtimeEvents } from '@/lib/useEvents';

const QUICK_COSTS = [250, 450, 650, 950, 1500];

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
}

function ScannerBody() {
  const { phone } = usePhone();
  const prefersReduced = useReducedMotion();
  const fileRef = useRef<HTMLInputElement>(null);

  const [cameraOpen, setCameraOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [costPrice, setCostPrice] = useState('450');
  const [listening, setListening] = useState(false);
  const [voiceHint, setVoiceHint] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [scan, setScan] = useState<Scan | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState(true);
  const [queuedCount, setQueuedCount] = useState(0);
  const [syncing, setSyncing] = useState(false);
  const [syncToast, setSyncToast] = useState<string | null>(null);

  const refreshQueueCount = useCallback(async () => {
    const items = await listOfflineScans();
    setQueuedCount(items.length);
  }, []);

  const syncOfflineQueue = useCallback(async () => {
    const items = await listOfflineScans();
    if (items.length === 0) return;
    setSyncing(true);
    let synced = 0;
    for (const item of items) {
      try {
        const fd = new FormData();
        fd.append('phone', item.phone);
        fd.append('costPrice', String(item.costPrice));
        fd.append('image', new File([item.blob], item.filename, { type: item.mimeType }));
        const res = await api<{ scan: Scan }>('/scans', { method: 'POST', body: fd });
        await removeOfflineScan(item.id);
        synced += 1;
        setScan(res.scan);
      } catch {
        break; // still offline or server unreachable
      }
    }
    setSyncing(false);
    await refreshQueueCount();
    if (synced > 0) {
      setSyncToast(`Back online! Synced ${synced} offline scan${synced > 1 ? 's' : ''}.`);
    }
  }, [refreshQueueCount]);

  useEffect(() => {
    setIsOnline(typeof navigator !== 'undefined' ? navigator.onLine : true);
    refreshQueueCount();
    const onOnline = () => {
      setIsOnline(true);
      void syncOfflineQueue();
    };
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [refreshQueueCount, syncOfflineQueue]);

  // Instant SSE updates when the worker finishes analysing this scan
  const { connected: sseConnected } = useRealtimeEvents(phone, {
    onScanUpdated: (updated) => {
      setScan((prev) => (prev && prev.id === updated.id ? updated : prev));
    },
  });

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

  // Fallback polling only if SSE isn't connected
  useEffect(() => {
    if (sseConnected || !scan || (scan.status !== 'QUEUED' && scan.status !== 'PROCESSING')) return;
    const timer = setInterval(async () => {
      try {
        const res = await api<{ scan: Scan }>(`/scans/${scan.id}`);
        setScan(res.scan);
      } catch {
        // ignore transient hiccup
      }
    }, 3000);
    return () => clearInterval(timer);
  }, [scan, sseConnected]);

  const startVoiceInput = () => {
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) {
      setVoiceHint('Voice input is not supported in this browser (try Chrome on Android/Desktop).');
      return;
    }
    const rec = new SpeechRec();
    rec.lang = 'en-IN';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    setListening(true);
    setVoiceHint('Listening… say "Cost 450"');

    rec.onresult = (ev) => {
      const transcript = ev.results[0]?.[0]?.transcript ?? '';
      const match = transcript.replace(/,/g, '').match(/(\d+(?:\.\d{1,2})?)/);
      if (match?.[1]) {
        setCostPrice(match[1]);
        setVoiceHint(`Heard "${transcript}" → ₹${match[1]}`);
      } else {
        setVoiceHint(`Heard "${transcript}" — please say a number like "Cost 450"`);
      }
    };
    rec.onerror = () => {
      setListening(false);
      setVoiceHint('Could not hear clearly. Tap mic to try again.');
    };
    rec.onend = () => setListening(false);
    rec.start();
  };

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
      if (!navigator.onLine) {
        await enqueueOfflineScan({
          phone,
          costPrice: cost,
          blob: compressed,
          filename: compressed.name,
          mimeType: compressed.type || 'image/jpeg',
        });
        await refreshQueueCount();
        setFile(null);
        setSyncToast('Offline Mode — Saved to device queue! Will auto-sync when online.');
        return;
      }
      const fd = new FormData();
      fd.append('phone', phone);
      fd.append('costPrice', String(cost));
      fd.append('image', compressed);
      const res = await api<{ scan: Scan }>('/scans', { method: 'POST', body: fd });
      setScan(res.scan);
    } catch (err) {
      if (!navigator.onLine) {
        const compressed = await compressImage(file);
        await enqueueOfflineScan({
          phone,
          costPrice: cost,
          blob: compressed,
          filename: compressed.name,
          mimeType: compressed.type || 'image/jpeg',
        });
        await refreshQueueCount();
        setFile(null);
        setSyncToast('Offline Mode — Saved to device queue! Will auto-sync when online.');
      } else {
        setError((err as Error).message);
      }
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
          <h1 className="flex items-center gap-2 text-xl font-extrabold">
            <ScanLine className="h-5 w-5 text-brand-600" /> Live Product Scanner
          </h1>
          <p className="text-sm text-slate-500">Snap a product, pick a sample, or speak your cost price</p>
        </div>
        {(file || scan) && (
          <motion.button whileTap={{ scale: 0.95 }} onClick={reset} className="btn-ghost text-xs">
            <RotateCcw className="h-3.5 w-3.5" /> New scan
          </motion.button>
        )}
      </div>

      {/* Offline Mode / Queued Scans Banner */}
      {(!isOnline || queuedCount > 0) && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-900 ring-1 ring-amber-200 dark:bg-amber-900/30 dark:text-amber-200 dark:ring-amber-700/50">
          <span className="flex items-center gap-2">
            <CloudOff className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
            {!isOnline
              ? `Offline Mode — Saved to Queue (${queuedCount} pending)`
              : `${queuedCount} offline scan${queuedCount > 1 ? 's' : ''} ready to sync`}
          </span>
          {isOnline && queuedCount > 0 && (
            <button
              type="button"
              onClick={syncOfflineQueue}
              disabled={syncing}
              className="inline-flex items-center gap-1 rounded-lg bg-amber-500 px-3 py-1 text-xs font-bold text-white hover:bg-amber-600"
            >
              <CloudUpload className="h-3.5 w-3.5" /> {syncing ? 'Syncing…' : 'Sync Now'}
            </button>
          )}
        </div>
      )}

      {syncToast && (
        <div className="rounded-xl bg-brand-50 px-4 py-2.5 text-xs font-semibold text-brand-800 dark:bg-brand-900/40 dark:text-brand-200">
          {syncToast}
        </div>
      )}

      <AnimatePresence mode="wait">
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

            {/* Quick-try sample products */}
            {!preview && !cameraOpen && (
              <div className="border-t border-slate-100 pt-3">
                <SampleProductPicker
                  onSelect={(sampleFile, suggestedCost) => {
                    handleFile(sampleFile);
                    setCostPrice(String(suggestedCost));
                  }}
                />
              </div>
            )}

            {/* Cost price + Hands-free Voice Input */}
            <form onSubmit={submit} className="space-y-3">
              <div>
                <label htmlFor="costPrice" className="label">Your Cost Price (INR)</label>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-slate-400">
                      <IndianRupee className="h-4 w-4" />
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
                  <motion.button
                    whileTap={{ scale: 0.93 }}
                    type="button"
                    onClick={startVoiceInput}
                    disabled={listening}
                    className={`btn px-3.5 ${
                      listening
                        ? 'animate-pulse bg-red-500 text-white'
                        : 'bg-brand-50 text-brand-700 ring-1 ring-brand-200 hover:bg-brand-100'
                    }`}
                    title='Speak cost price (e.g. "Cost 450")'
                    aria-label="Speak cost price"
                  >
                    {listening ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
                  </motion.button>
                </div>
                {voiceHint && <p className="mt-1.5 text-xs font-medium text-brand-700">{voiceHint}</p>}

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

        {/* Glowing Emerald AI Laser Scan-Line */}
        {isAnalyzing && (
          <motion.div
            key="analyzing"
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 300, damping: 26 }}
            className="card space-y-4 overflow-hidden p-4"
          >
            <div className="relative overflow-hidden rounded-xl bg-slate-950">
              {(preview || scan.imageUrl) && (
                <img
                  src={preview || scan.imageUrl || ''}
                  alt="Scanning product"
                  className="max-h-80 w-full object-contain opacity-90"
                />
              )}

              <div className="pointer-events-none absolute inset-0 bg-emerald-950/20" />
              <div className="pointer-events-none absolute left-3 top-3 h-6 w-6 rounded-tl-lg border-l-2 border-t-2 border-emerald-400" />
              <div className="pointer-events-none absolute right-3 top-3 h-6 w-6 rounded-tr-lg border-r-2 border-t-2 border-emerald-400" />
              <div className="pointer-events-none absolute bottom-3 left-3 h-6 w-6 rounded-bl-lg border-b-2 border-l-2 border-emerald-400" />
              <div className="pointer-events-none absolute bottom-3 right-3 h-6 w-6 rounded-br-lg border-b-2 border-r-2 border-emerald-400" />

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
              <Loader2 className="h-5 w-5 animate-spin text-brand-600 dark:text-brand-400" />
              <div className="text-left">
                <p className="text-sm font-bold text-slate-900 dark:text-white">Scanning with Gemini Vision…</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {sseConnected ? 'Live stream connected · result arrives instantly' : 'Checking fabric, quality & ₹ margin'}
                </p>
              </div>
            </div>

            {/* Shimmer skeleton preview of incoming profit KPIs */}
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="skeleton h-16 rounded-2xl" />
              ))}
            </div>
            <div className="skeleton h-20 rounded-2xl" />
          </motion.div>
        )}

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
