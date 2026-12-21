'use client';

/**
 * Mobile-First PWA Web Scanner:
 *  - Live rear-camera capture (or photo upload fallback)
 *  - Cost price input (₹) with quick preset chips
 *  - Async submission -> polls /api/scans/:id until COMPLETED / FAILED
 */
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

  const busy = submitting || scan?.status === 'QUEUED' || scan?.status === 'PROCESSING';

  return (
    <div className="mx-auto max-w-xl space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-extrabold">Live Product Scanner</h1>
          <p className="text-sm text-slate-500">Snap a product & enter your cost price in ₹</p>
        </div>
        {(file || scan) && (
          <button onClick={reset} className="btn-ghost text-xs">
            <RotateCcw className="h-3.5 w-3.5" /> New scan
          </button>
        )}
      </div>

      {/* Camera / preview */}
      {!scan && (
        <div className="card overflow-hidden p-4 space-y-4">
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
              <button
                type="button"
                onClick={() => setCameraOpen(true)}
                className="flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-brand-300 bg-brand-50/50 p-8 text-brand-800 transition hover:bg-brand-50"
              >
                <span className="grid h-12 w-12 place-items-center rounded-full bg-brand-600 text-white">
                  <Camera className="h-6 w-6" />
                </span>
                <span className="font-semibold">Open Live Camera</span>
                <span className="text-xs text-brand-700/80">Rear camera capture</span>
              </button>

              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50 p-8 text-slate-700 transition hover:bg-slate-100"
              >
                <span className="grid h-12 w-12 place-items-center rounded-full bg-slate-200 text-slate-700">
                  <ImagePlus className="h-6 w-6" />
                </span>
                <span className="font-semibold">Upload Photo</span>
                <span className="text-xs text-slate-500">Gallery or file picker</span>
              </button>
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
                <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-base font-semibold text-slate-400">₹</span>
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
                  <button
                    key={c}
                    type="button"
                    onClick={() => setCostPrice(String(c))}
                    className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                      costPrice === String(c)
                        ? 'bg-brand-600 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    ₹{c}
                  </button>
                ))}
              </div>
            </div>

            {error && <p className="text-sm text-red-600">{error}</p>}

            <button type="submit" disabled={!file || busy} className="btn-primary w-full py-3 text-base">
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              {submitting ? 'Uploading…' : 'Analyse Profit with AI'}
            </button>
          </form>
        </div>
      )}

      {/* Async processing state */}
      {scan && (scan.status === 'QUEUED' || scan.status === 'PROCESSING') && (
        <div className="card flex flex-col items-center gap-3 p-8 text-center animate-fade-up">
          <Loader2 className="h-10 w-10 animate-spin text-brand-600" />
          <h2 className="text-lg font-bold">Analysing product with Gemini Vision…</h2>
          <p className="text-sm text-slate-500">
            Checking fabric, quality, market demand & computing your ₹ profit margin.
          </p>
        </div>
      )}

      {/* Failed state */}
      {scan && scan.status === 'FAILED' && (
        <div className="card border border-red-200 bg-red-50 p-6 text-center space-y-3">
          <p className="font-bold text-red-800">Analysis failed</p>
          <p className="text-sm text-red-700">{scan.error ?? 'Please try again with a clearer photo.'}</p>
          <button onClick={reset} className="btn-secondary">Try again</button>
        </div>
      )}

      {/* Completed result */}
      {scan && scan.status === 'COMPLETED' && phone && (
        <ScanResultCard scan={scan} phone={phone} onUpdated={setScan} />
      )}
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
