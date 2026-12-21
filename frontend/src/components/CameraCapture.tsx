'use client';

/**
 * Live mobile camera capture (getUserMedia, rear camera) with graceful fallbacks:
 *  - no camera / permission denied / insecure context -> native file picker with `capture`
 */
import { Camera, ImagePlus, RefreshCw, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';

interface Props {
  onCapture: (file: File) => void;
  onClose?: () => void;
  className?: string;
}

export function CameraCapture({ onCapture, onClose, className = '' }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [facing, setFacing] = useState<'environment' | 'user'>('environment');
  const [error, setError] = useState<string | null>(null);
  const [live, setLive] = useState(false);

  const stop = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setLive(false);
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function start() {
      setError(null);
      if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
        setError('Live camera needs HTTPS (or localhost). Use "Upload / Take photo" instead.');
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: facing }, width: { ideal: 1920 }, height: { ideal: 1080 } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => undefined);
        }
        setLive(true);
      } catch (err) {
        const name = (err as DOMException).name;
        setError(
          name === 'NotAllowedError'
            ? 'Camera permission denied. Allow camera access or upload a photo.'
            : 'No camera found. Upload a photo instead.',
        );
      }
    }
    start();
    return () => {
      cancelled = true;
      stop();
    };
  }, [facing, stop]);

  const snap = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext('2d')?.drawImage(video, 0, 0);
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        stop();
        onCapture(new File([blob], `scan-${Date.now()}.jpg`, { type: 'image/jpeg' }));
      },
      'image/jpeg',
      0.9,
    );
  };

  const onFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      stop();
      onCapture(file);
    }
    e.target.value = '';
  };

  return (
    <div className={`relative overflow-hidden rounded-2xl bg-black ${className}`}>
      <video ref={videoRef} playsInline muted className={`h-full w-full object-cover ${live ? '' : 'hidden'}`} />

      {!live && (
        <div className="flex h-full min-h-[18rem] flex-col items-center justify-center gap-3 p-6 text-center text-slate-300">
          <Camera className="h-10 w-10 opacity-60" />
          <p className="max-w-xs text-sm">{error ?? 'Starting camera…'}</p>
        </div>
      )}

      {/* Framing guide */}
      {live && <div className="pointer-events-none absolute inset-6 rounded-2xl border-2 border-dashed border-white/40" />}

      {onClose && (
        <button onClick={onClose} className="absolute right-3 top-3 rounded-full bg-black/50 p-2 text-white" aria-label="Close camera">
          <X className="h-5 w-5" />
        </button>
      )}

      <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-black/70 to-transparent px-6 pb-5 pt-10">
        <button
          onClick={() => fileRef.current?.click()}
          className="grid h-11 w-11 place-items-center rounded-full bg-white/15 text-white backdrop-blur"
          aria-label="Upload photo"
        >
          <ImagePlus className="h-5 w-5" />
        </button>
        <button
          onClick={live ? snap : () => fileRef.current?.click()}
          className="grid h-16 w-16 place-items-center rounded-full bg-white ring-4 ring-white/40 transition active:scale-95"
          aria-label={live ? 'Capture photo' : 'Upload or take photo'}
        >
          <span className="h-12 w-12 rounded-full bg-brand-600" />
        </button>
        <button
          onClick={() => setFacing((f) => (f === 'environment' ? 'user' : 'environment'))}
          className="grid h-11 w-11 place-items-center rounded-full bg-white/15 text-white backdrop-blur disabled:opacity-40"
          disabled={!live}
          aria-label="Switch camera"
        >
          <RefreshCw className="h-5 w-5" />
        </button>
      </div>

      <input ref={fileRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={onFile} />
    </div>
  );
}
