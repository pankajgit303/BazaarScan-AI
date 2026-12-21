'use client';

import { MessageCircle, Phone, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { formatPhone, normalizePhone } from '@/lib/format';
import { usePhone } from './PhoneProvider';

/**
 * Renders children only once a WhatsApp number is linked.
 * No passwords, no forms - the number *is* the account.
 */
export function PhoneGate({ children, title = 'Link your WhatsApp number' }: { children: React.ReactNode; title?: string }) {
  const { phone, ready, setPhone } = usePhone();
  const [value, setValue] = useState('');
  const [error, setError] = useState<string | null>(null);

  if (!ready) return <div className="skeleton mx-auto h-52 max-w-md rounded-3xl" />;
  if (phone) return <>{children}</>;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const normalised = normalizePhone(value);
    if (!normalised) {
      setError('Enter a valid number, e.g. 98765 43210');
      return;
    }
    setPhone(normalised);
  };

  return (
    <div className="mx-auto max-w-md animate-fade-up">
      <form onSubmit={submit} className="card space-y-5 rounded-3xl p-6">
        <div className="flex items-center gap-3">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-wa-green/15 text-wa-teal">
            <MessageCircle className="h-6 w-6" />
          </span>
          <div>
            <h2 className="text-lg font-bold">{title}</h2>
            <p className="text-sm text-slate-500">Your WhatsApp number is your account. No signup.</p>
          </div>
        </div>

        <div>
          <label htmlFor="phone" className="label">WhatsApp number</label>
          <div className="flex rounded-xl bg-white ring-1 ring-inset ring-slate-200 focus-within:ring-2 focus-within:ring-brand-500 dark:bg-slate-800/90 dark:ring-slate-700">
            <span className="flex items-center gap-1.5 pl-3.5 pr-2 text-sm font-semibold text-slate-500">
              <Phone className="h-3.5 w-3.5 text-brand-600" /> +91
            </span>
            <input
              id="phone"
              inputMode="tel"
              autoComplete="tel"
              placeholder="98765 43210"
              className="w-full rounded-r-xl border-0 bg-transparent py-2.5 pr-3 focus:ring-0"
              value={value}
              onChange={(e) => {
                setValue(e.target.value);
                setError(null);
              }}
            />
          </div>
          {error && <p className="mt-1.5 text-sm text-red-600">{error}</p>}
          {!error && normalizePhone(value) && (
            <p className="mt-1.5 text-sm text-slate-500">Linking {formatPhone(normalizePhone(value) as string)}</p>
          )}
        </div>

        <button type="submit" className="btn-primary w-full py-3">Continue</button>
        <p className="flex items-center justify-center gap-1.5 text-xs text-slate-400">
          <ShieldCheck className="h-3.5 w-3.5" /> Stored only on this device
        </p>
      </form>
    </div>
  );
}
