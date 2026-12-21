'use client';

import { ExternalLink } from 'lucide-react';

export function Footer({ compact = false }: { compact?: boolean }) {
  const currentYear = new Date().getFullYear();

  return (
    <footer
      className={`border-t border-slate-200/70 bg-white/60 backdrop-blur-md transition-colors dark:border-slate-800/70 dark:bg-slate-950/60 ${
        compact ? 'px-4 py-3 pb-24 md:py-3 md:pb-3' : 'px-4 py-5 pb-24 md:py-6 md:pb-6'
      }`}
    >
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 text-center text-xs text-slate-500 dark:text-slate-400 sm:flex-row sm:text-left">
        <p>
          © {currentYear} <span className="font-semibold text-slate-700 dark:text-slate-200">BazaarScan AI</span>.
          Designed &amp; Developed by{' '}
          <a
            href="https://pankajportfolioo.vercel.app/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-semibold text-emerald-600 transition hover:text-emerald-700 hover:underline hover:drop-shadow-[0_0_8px_rgba(16,185,129,0.35)] dark:text-emerald-400 dark:hover:text-emerald-300"
          >
            Pankaj Singha
            <ExternalLink className="h-3 w-3" />
          </a>
          .
        </p>
        {!compact && (
          <p className="text-[11px] text-slate-400 dark:text-slate-500">
            WhatsApp-First AI Profit &amp; Reselling Assistant
          </p>
        )}
      </div>
    </footer>
  );
}
