'use client';

/**
 * Built-in WhatsApp Chat Simulator (Instant Demo):
 * Lets you upload/capture product photos with a caption (e.g. "Cost: 450"),
 * send commands ("REPORT", "SOLD 749", "HELP"), and see the exact WhatsApp
 * replies produced asynchronously by BullMQ + Gemini Vision + Profit Engine.
 */
import { AnimatePresence, motion } from 'framer-motion';
import { Camera, CheckCheck, Paperclip, Send, Sparkles, Trash2, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { CameraCapture } from '@/components/CameraCapture';
import { EmptySimulatorIllustration } from '@/components/EmptyIllustrations';
import { PhoneGate } from '@/components/PhoneGate';
import { usePhone } from '@/components/PhoneProvider';
import { SampleProductPicker } from '@/components/SampleProductPicker';
import { WhatsAppText } from '@/components/WhatsAppText';
import { api } from '@/lib/api';
import { clockTime, formatPhone } from '@/lib/format';
import { compressImage } from '@/lib/image';
import type { ChatMessage } from '@/lib/types';
import { useRealtimeEvents } from '@/lib/useEvents';

const QUICK_CMDS = ['HELP', 'REPORT', 'SOLD 749'];

function SimulatorBody() {
  const { phone } = usePhone();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [text, setText] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fileRef = useRef<HTMLInputElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const fetchMessages = useCallback(async () => {
    if (!phone) return;
    try {
      const res = await api<{ messages: ChatMessage[] }>(`/simulator/messages?phone=${encodeURIComponent(phone)}`);
      setMessages(res.messages);
    } catch {
      // ignore transient polling error
    }
  }, [phone]);

  // Real-time SSE stream for instant incoming AI replies (no aggressive polling)
  const { connected: sseConnected } = useRealtimeEvents(phone, {
    onMessageCreated: (msg) => {
      setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
    },
  });

  // Initial load + gentle fallback poll only if SSE disconnects
  useEffect(() => {
    fetchMessages();
    if (sseConnected) return;
    const id = setInterval(fetchMessages, 4000);
    return () => clearInterval(id);
  }, [fetchMessages, sseConnected]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  useEffect(() => {
    if (!file) {
      setPreview(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const sendMessage = async (overrideText?: string) => {
    if (!phone) return;
    const body = (overrideText ?? text).trim();
    if (!file && !body) return;

    setSending(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.append('phone', phone);
      if (body) fd.append('text', body);
      if (file) {
        const compressed = await compressImage(file);
        fd.append('image', compressed);
      }
      await api('/simulator/messages', { method: 'POST', body: fd });
      if (!overrideText) setText('');
      setFile(null);
      await fetchMessages();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSending(false);
    }
  };

  const clearChat = async () => {
    if (!phone) return;
    await api(`/simulator/messages?phone=${encodeURIComponent(phone)}`, { method: 'DELETE' });
    setMessages([]);
  };

  const attachFile = (f: File) => {
    setFile(f);
    setCameraOpen(false);
    if (!text.trim()) setText('Cost: 450');
  };

  // Show typing indicator when the last bot message is the "⏳ Got it! Scanning…" ack
  const lastMsg = messages[messages.length - 1];
  const isWaitingForAi = lastMsg?.direction === 'OUTBOUND' && lastMsg.body.startsWith('⏳');

  return (
    <div className="mx-auto flex h-[calc(100dvh-7.5rem)] max-w-2xl flex-col overflow-hidden bg-white dark:bg-slate-900 md:h-[calc(100dvh-6.5rem)] md:rounded-3xl md:shadow-card md:ring-1 md:ring-slate-900/10 dark:md:ring-white/10">
      {/* WhatsApp header */}
      <div className="flex items-center justify-between bg-wa-header px-4 py-3 text-white">
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-full bg-wa-green text-white shadow-sm">
            <Sparkles className="h-5 w-5" />
          </span>
          <div>
            <p className="font-bold leading-tight">BazaarScan AI</p>
            <p className="text-xs text-emerald-100/90">
              {isWaitingForAi ? 'AI is analyzing…' : `Simulator · ${phone ? formatPhone(phone) : ''}`}
            </p>
          </div>
        </div>
        <motion.button
          whileTap={{ scale: 0.9 }}
          onClick={clearChat}
          className="rounded-lg p-2 text-emerald-100 hover:bg-white/10"
          title="Clear simulator chat"
          aria-label="Clear chat"
        >
          <Trash2 className="h-4 w-4" />
        </motion.button>
      </div>

      {/* Chat feed */}
      <div className="wa-wallpaper flex-1 space-y-2.5 overflow-y-auto p-3 sm:p-4">
        {messages.length === 0 && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="mx-auto my-4 max-w-md space-y-3 rounded-2xl bg-white/95 p-4 text-center shadow-sm"
          >
            <EmptySimulatorIllustration className="mx-auto h-24 w-24" />
            <div>
              <p className="font-bold text-slate-800">Try the live WhatsApp flow</p>
              <p className="mt-1 text-xs text-slate-600">
                Pick a sample product below or attach your own photo with caption{' '}
                <code className="rounded bg-slate-100 px-1 py-0.5 font-semibold">Cost: 450</code>.
              </p>
            </div>
            <div className="text-left">
              <SampleProductPicker
                compact
                onSelect={(sampleFile, suggestedCost) => {
                  setFile(sampleFile);
                  setText(`Cost: ${suggestedCost}`);
                }}
              />
            </div>
          </motion.div>
        )}

        <AnimatePresence initial={false}>
          {messages.map((m) => {
            const outbound = m.direction === 'OUTBOUND';
            return (
              <motion.div
                key={m.id}
                layout="position"
                initial={{ opacity: 0, y: 12, scale: 0.94 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, scale: 0.94 }}
                transition={{ type: 'spring', stiffness: 420, damping: 28 }}
                className={`flex ${outbound ? 'justify-start' : 'justify-end'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-sm shadow-sm ${
                    outbound
                      ? 'wa-tail-in ml-1.5 rounded-tl-none bg-white text-slate-900 dark:bg-slate-800 dark:text-slate-100'
                      : 'wa-tail-out mr-1.5 rounded-tr-none bg-wa-bubble text-slate-900 dark:bg-wa-bubbleDark dark:text-slate-100'
                  }`}
                >
                  {m.imageUrl && (
                    <img
                      src={m.imageUrl}
                      alt="Uploaded product"
                      className="mb-2 max-h-60 w-full rounded-xl object-cover"
                    />
                  )}
                  <WhatsAppText text={m.body} className="leading-relaxed" />
                  <div className="tabular-nums mt-1 flex items-center justify-end gap-1 text-[10px] text-slate-500 dark:text-slate-300/80">
                    <span>{clockTime(m.createdAt)}</span>
                    {!outbound && <CheckCheck className="h-3.5 w-3.5 text-sky-500 dark:text-sky-300" />}
                  </div>
                </div>
              </motion.div>
            );
          })}

          {isWaitingForAi && (
            <motion.div
              key="typing-indicator"
              initial={{ opacity: 0, y: 8, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="flex justify-start"
            >
              <div className="flex items-center gap-2 rounded-2xl rounded-tl-sm bg-white px-4 py-2.5 text-xs font-medium text-slate-600 shadow-sm">
                <span>AI is analyzing</span>
                <span className="flex items-center gap-1">
                  {[0, 1, 2].map((i) => (
                    <motion.span
                      key={i}
                      className="h-1.5 w-1.5 rounded-full bg-wa-teal"
                      animate={{ y: [0, -4, 0] }}
                      transition={{ duration: 0.65, repeat: Infinity, delay: i * 0.14, ease: 'easeInOut' }}
                    />
                  ))}
                </span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        <div ref={bottomRef} />
      </div>

      {/* Camera modal inside simulator */}
      {cameraOpen && (
        <div className="border-t border-slate-200 bg-black p-2">
          <CameraCapture onCapture={attachFile} onClose={() => setCameraOpen(false)} className="h-72" />
        </div>
      )}

      {/* Pending attachment preview */}
      <AnimatePresence>
        {preview && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="flex items-center gap-3 overflow-hidden border-t border-slate-200 bg-slate-50 px-3 py-2"
          >
            <img src={preview} alt="Attachment" className="h-12 w-12 rounded-lg object-cover" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-slate-700">{file?.name}</p>
              <p className="text-[11px] text-slate-500">Add cost in caption, e.g. Cost: 450</p>
            </div>
            <button onClick={() => setFile(null)} className="rounded-full p-1 text-slate-500 hover:bg-slate-200">
              <X className="h-4 w-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Quick command chips */}
      <div className="no-scrollbar flex gap-1.5 overflow-x-auto border-t border-slate-200/70 bg-slate-50/90 px-3 py-1.5 backdrop-blur dark:border-slate-800 dark:bg-slate-900/90">
        {QUICK_CMDS.map((cmd) => (
          <motion.button
            key={cmd}
            whileHover={{ scale: 1.04 }}
            whileTap={{ scale: 0.94 }}
            type="button"
            disabled={sending}
            onClick={() => sendMessage(cmd)}
            className="shrink-0 rounded-full bg-white px-3 py-1 text-xs font-semibold text-wa-header ring-1 ring-slate-200 hover:bg-emerald-50 dark:bg-slate-800 dark:text-emerald-300 dark:ring-slate-700 dark:hover:bg-slate-700"
          >
            {cmd}
          </motion.button>
        ))}
      </div>

      {error && <p className="bg-red-50 px-3 py-1 text-xs text-red-700">{error}</p>}

      {/* Sticky frosted composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendMessage();
        }}
        className="flex items-center gap-2 bg-slate-100/95 px-3 py-2 backdrop-blur dark:bg-slate-900"
      >
        <motion.button
          whileTap={{ scale: 0.9 }}
          type="button"
          onClick={() => fileRef.current?.click()}
          className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-slate-600 hover:bg-slate-200 dark:text-slate-300 dark:hover:bg-slate-800"
          aria-label="Attach photo"
        >
          <Paperclip className="h-5 w-5" />
        </motion.button>
        <motion.button
          whileTap={{ scale: 0.9 }}
          type="button"
          onClick={() => setCameraOpen((v) => !v)}
          className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-slate-600 hover:bg-slate-200 dark:text-slate-300 dark:hover:bg-slate-800"
          aria-label="Open camera"
        >
          <Camera className="h-5 w-5" />
        </motion.button>
        <input
          type="text"
          placeholder={file ? 'Caption (e.g. Cost: 450)' : 'Type a message or attach a photo…'}
          className="flex-1 rounded-full border-0 bg-white px-4 py-2 text-sm text-slate-900 ring-1 ring-slate-200 focus:ring-2 focus:ring-wa-teal dark:bg-slate-800 dark:text-slate-100 dark:ring-slate-700"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <motion.button
          whileHover={{ scale: 1.06 }}
          whileTap={{ scale: 0.92 }}
          type="submit"
          disabled={sending || (!file && !text.trim())}
          className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-wa-teal text-white transition hover:bg-wa-header disabled:opacity-50"
          aria-label="Send"
        >
          <Send className="h-4 w-4" />
        </motion.button>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) attachFile(f);
            e.target.value = '';
          }}
        />
      </form>
    </div>
  );
}

export default function SimulatorPage() {
  return (
    <PhoneGate title="Enter WhatsApp number for Simulator">
      <SimulatorBody />
    </PhoneGate>
  );
}
