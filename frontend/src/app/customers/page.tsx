'use client';

/**
 * Customer WhatsApp Broadcast CRM (/customers):
 *  - Manage saved WhatsApp buyers (add, CSV/JSON bulk import, filter by tag, delete)
 *  - Launch a 1-Click WhatsApp Broadcast for any scanned product in EN / HI / BN
 *  - Uses Meta Cloud API via BullMQ when configured, or opens a 1-click `wa.me` quick-send queue + Web Share API fallback
 */
import { AnimatePresence, motion } from 'framer-motion';
import {
  Check,
  CheckCircle2,
  ExternalLink,
  Megaphone,
  Plus,
  Send,
  Share2,
  Trash2,
  Upload,
  UserPlus,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { EmptyBuyersIllustration } from '@/components/EmptyIllustrations';
import { PhoneGate } from '@/components/PhoneGate';
import { usePhone } from '@/components/PhoneProvider';
import { api, postJson } from '@/lib/api';
import { formatINR, formatPhone } from '@/lib/format';
import type { Broadcast, BroadcastLink, Customer, Scan } from '@/lib/types';

const TAGS = ['ALL', 'VIP', 'Wholesale', 'Retail'] as const;
type Lang = 'en' | 'hi' | 'bn';

function getScanCaption(scan: Scan, lang: Lang): string {
  const base =
    lang === 'hi'
      ? scan.captionHindi || scan.marketingCaption
      : lang === 'bn'
        ? scan.captionBengali || scan.marketingCaption
        : scan.marketingCaption;
  return [base, scan.hashtags.join(' ')].filter(Boolean).join('\n\n');
}

function CustomersBody() {
  const { phone } = usePhone();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [scans, setScans] = useState<Scan[]>([]);
  const [broadcasts, setBroadcasts] = useState<Broadcast[]>([]);
  const [tagFilter, setTagFilter] = useState<string>('ALL');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Add buyer form
  const [name, setName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [tag, setTag] = useState<'VIP' | 'Wholesale' | 'Retail'>('Retail');
  const [showImport, setShowImport] = useState(false);
  const [csvText, setCsvText] = useState('Priya Sharma, 9876543211, VIP\nAmit Traders, 9876543212, Wholesale');

  // Broadcast composer
  const [selectedScanId, setSelectedScanId] = useState<string>('');
  const [lang, setLang] = useState<Lang>('hi');
  const [caption, setCaption] = useState('');
  const [launching, setLaunching] = useState(false);
  const [quickQueue, setQuickQueue] = useState<{ mode: string; links: BroadcastLink[]; sent: Set<string> } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    if (!phone) return;
    const [cRes, sRes, bRes] = await Promise.all([
      api<{ customers: Customer[] }>(`/customers?phone=${encodeURIComponent(phone)}`),
      api<{ scans: Scan[] }>(`/scans?phone=${encodeURIComponent(phone)}&status=COMPLETED&limit=20`),
      api<{ broadcasts: Broadcast[] }>(`/broadcasts?phone=${encodeURIComponent(phone)}`),
    ]);
    setCustomers(cRes.customers);
    setScans(sRes.scans);
    setBroadcasts(bRes.broadcasts);
    if (sRes.scans.length > 0 && !selectedScanId) {
      setSelectedScanId(sRes.scans[0].id);
      setCaption(getScanCaption(sRes.scans[0], 'hi'));
    }
  }, [phone, selectedScanId]);

  useEffect(() => {
    loadAll().catch(() => undefined);
  }, [loadAll]);

  const filtered = tagFilter === 'ALL' ? customers : customers.filter((c) => c.tag === tagFilter);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectAllFiltered = () => {
    const allSelected = filtered.length > 0 && filtered.every((c) => selectedIds.has(c.id));
    if (allSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filtered.map((c) => c.id)));
    }
  };

  const addCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!phone) return;
    setError(null);
    try {
      const res = await postJson<{ customer: Customer }>('/customers', {
        phone,
        name,
        customerPhone,
        tag,
      });
      setCustomers((prev) => [res.customer, ...prev.filter((c) => c.id !== res.customer.id)]);
      setName('');
      setCustomerPhone('');
      setToast(`Saved ${res.customer.name} (${res.customer.tag})`);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const bulkImport = async () => {
    if (!phone || !csvText.trim()) return;
    setError(null);
    try {
      const res = await postJson<{ imported: number; customers: Customer[] }>('/customers/import', {
        phone,
        csv: csvText,
      });
      setCustomers(res.customers);
      setShowImport(false);
      setToast(`Imported ${res.imported} buyers!`);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const removeCustomer = async (id: string) => {
    if (!phone) return;
    await api(`/customers/${id}?phone=${encodeURIComponent(phone)}`, { method: 'DELETE' });
    setCustomers((prev) => prev.filter((c) => c.id !== id));
    setSelectedIds((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
  };

  const onSelectScan = (scanId: string, nextLang = lang) => {
    setSelectedScanId(scanId);
    const found = scans.find((s) => s.id === scanId);
    if (found) setCaption(getScanCaption(found, nextLang));
  };

  const onSwitchLang = (nextLang: Lang) => {
    setLang(nextLang);
    const found = scans.find((s) => s.id === selectedScanId);
    if (found) setCaption(getScanCaption(found, nextLang));
  };

  const launchBroadcast = async () => {
    if (!phone || selectedIds.size === 0 || !caption.trim()) return;
    setLaunching(true);
    setError(null);
    setToast(null);
    try {
      const res = await postJson<{ broadcast: Broadcast; mode: 'cloud_api' | 'wa_links'; links: BroadcastLink[] }>(
        '/broadcasts',
        {
          phone,
          scanId: selectedScanId || undefined,
          customerIds: Array.from(selectedIds),
          caption,
        },
      );
      setBroadcasts((prev) => [res.broadcast, ...prev]);
      setQuickQueue({ mode: res.mode, links: res.links, sent: new Set() });
      setToast(
        res.mode === 'cloud_api'
          ? `Broadcast queued via WhatsApp Cloud API for ${res.links.length} buyers!`
          : `Ready! Tap each buyer below for 1-click WhatsApp send.`,
      );
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLaunching(false);
    }
  };

  const shareNative = async () => {
    if (navigator.share) {
      await navigator.share({ text: caption }).catch(() => undefined);
    } else {
      window.open(`https://wa.me/?text=${encodeURIComponent(caption)}`, '_blank', 'noopener');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold">WhatsApp Buyer CRM & Broadcasts</h1>
          <p className="text-sm text-slate-500">Save regular buyers and send 1-click product alerts on WhatsApp</p>
        </div>
        <motion.button whileTap={{ scale: 0.96 }} onClick={() => setShowImport((v) => !v)} className="btn-secondary text-xs">
          <Upload className="h-3.5 w-3.5" /> Bulk CSV Import
        </motion.button>
      </div>

      {toast && (
        <div className="flex items-center gap-2 rounded-xl bg-brand-50 px-4 py-2.5 text-sm font-medium text-brand-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" /> {toast}
        </div>
      )}
      {error && <p className="rounded-xl bg-red-50 px-4 py-2.5 text-sm text-red-700">{error}</p>}

      {/* Bulk CSV import drawer */}
      <AnimatePresence>
        {showImport && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="card overflow-hidden p-4 space-y-3"
          >
            <p className="text-sm font-bold">Paste CSV (`Name, Phone, Tag` — one per line)</p>
            <textarea
              rows={4}
              className="input font-mono text-xs"
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
            />
            <div className="flex gap-2">
              <button onClick={bulkImport} className="btn-primary text-xs">Import Buyers</button>
              <button onClick={() => setShowImport(false)} className="btn-ghost text-xs">Cancel</button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left column: Saved buyers CRM */}
        <div className="space-y-4 lg:col-span-6">
          {/* Quick add buyer */}
          <form onSubmit={addCustomer} className="card space-y-3 p-4">
            <p className="flex items-center gap-2 text-sm font-bold">
              <UserPlus className="h-4 w-4 text-brand-600" /> Add WhatsApp Buyer
            </p>
            <div className="grid gap-2 sm:grid-cols-2">
              <input
                placeholder="Buyer name (e.g. Sunita)"
                className="input text-sm"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
              <input
                inputMode="tel"
                placeholder="98765 43210"
                className="input text-sm"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                required
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex gap-1.5">
                {(['VIP', 'Wholesale', 'Retail'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTag(t)}
                    className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                      tag === t ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
              <motion.button whileTap={{ scale: 0.96 }} type="submit" className="btn-primary py-2 text-xs">
                <Plus className="h-3.5 w-3.5" /> Save Buyer
              </motion.button>
            </div>
          </form>

          {/* Buyer list with tag filters */}
          <div className="card overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 p-4">
              <div className="flex flex-wrap gap-1.5">
                {TAGS.map((t) => (
                  <button
                    key={t}
                    onClick={() => setTagFilter(t)}
                    className={`rounded-full px-3 py-1 text-xs font-semibold ${
                      tagFilter === t ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
              <button onClick={selectAllFiltered} className="text-xs font-semibold text-brand-700 hover:underline">
                {filtered.length > 0 && filtered.every((c) => selectedIds.has(c.id)) ? 'Clear selection' : `Select all (${filtered.length})`}
              </button>
            </div>

            {filtered.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                <EmptyBuyersIllustration className="mx-auto mb-2 h-28 w-28" />
                <p className="font-semibold text-slate-700">No buyers saved yet</p>
                <p className="mt-1 text-xs text-slate-400">Add your first WhatsApp buyer above or use Bulk CSV Import.</p>
              </div>
            ) : (
              <div className="max-h-96 divide-y divide-slate-100 overflow-y-auto">
                {filtered.map((c) => {
                  const checked = selectedIds.has(c.id);
                  return (
                    <div
                      key={c.id}
                      onClick={() => toggleSelect(c.id)}
                      className={`flex cursor-pointer items-center gap-3 px-4 py-3 transition ${
                        checked ? 'bg-brand-50/60' : 'hover:bg-slate-50'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => undefined}
                        className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-slate-900">{c.name}</p>
                        <p className="text-xs text-slate-500">{formatPhone(c.phone)}</p>
                      </div>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          c.tag === 'VIP'
                            ? 'bg-saffron-400/20 text-saffron-600'
                            : c.tag === 'Wholesale'
                              ? 'bg-brand-100 text-brand-800'
                              : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {c.tag}
                      </span>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          removeCustomer(c.id);
                        }}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                        aria-label={`Remove ${c.name}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right column: 1-Click Broadcast Studio */}
        <div className="space-y-4 lg:col-span-6">
          <div className="card space-y-4 p-5">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 font-bold">
                <Megaphone className="h-4 w-4 text-saffron-500" /> 1-Click WhatsApp Broadcast
              </h2>
              <span className="rounded-full bg-brand-50 px-2.5 py-1 text-xs font-bold text-brand-700">
                {selectedIds.size} selected
              </span>
            </div>

            {scans.length > 0 && (
              <div>
                <label className="label text-xs">Pick a scanned product (auto-fills AI caption)</label>
                <select
                  className="input text-sm"
                  value={selectedScanId}
                  onChange={(e) => onSelectScan(e.target.value)}
                >
                  <option value="">Custom message (no product)</option>
                  {scans.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.productName ?? 'Product'} — {formatINR(s.suggestedPrice)}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Language switcher */}
            {selectedScanId && (
              <div className="flex gap-1.5">
                {(
                  [
                    ['en', 'English'],
                    ['hi', 'Hindi / Hinglish'],
                    ['bn', 'বাংলা'],
                  ] as const
                ).map(([code, label]) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => onSwitchLang(code)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                      lang === code ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}

            <div>
              <label className="label text-xs">Broadcast Message</label>
              <textarea
                rows={5}
                className="input text-sm"
                placeholder="Write your WhatsApp offer message…"
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
              />
            </div>

            <div className="flex flex-wrap gap-2">
              <motion.button
                whileHover={{ scale: 1.01 }}
                whileTap={{ scale: 0.97 }}
                disabled={launching || selectedIds.size === 0 || !caption.trim()}
                onClick={launchBroadcast}
                className="btn-primary flex-1"
              >
                <Send className="h-4 w-4" /> {launching ? 'Preparing…' : `Launch Broadcast (${selectedIds.size})`}
              </motion.button>
              <motion.button whileTap={{ scale: 0.96 }} type="button" onClick={shareNative} disabled={!caption.trim()} className="btn-secondary">
                <Share2 className="h-4 w-4" /> Share
              </motion.button>
            </div>
          </div>

          {/* 1-Click wa.me Quick-Send Queue */}
          <AnimatePresence>
            {quickQueue && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="card space-y-3 border border-brand-200 bg-brand-50/40 p-4"
              >
                <div className="flex items-center justify-between">
                  <p className="text-sm font-bold text-brand-900">
                    {quickQueue.mode === 'cloud_api' ? 'Cloud API Queue Active' : 'Quick-Send WhatsApp Queue'}
                  </p>
                  <span className="text-xs font-semibold text-brand-700">
                    {quickQueue.sent.size}/{quickQueue.links.length} opened
                  </span>
                </div>
                <div className="max-h-60 space-y-2 overflow-y-auto">
                  {quickQueue.links.map((item) => {
                    const done = quickQueue.sent.has(item.customerId);
                    return (
                      <div key={item.customerId} className="flex items-center justify-between rounded-xl bg-white px-3 py-2 shadow-sm">
                        <div>
                          <p className="text-sm font-semibold">{item.name}</p>
                          <p className="text-xs text-slate-500">{formatPhone(item.phone)} · {item.tag}</p>
                        </div>
                        <a
                          href={item.waUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() =>
                            setQuickQueue((prev) =>
                              prev ? { ...prev, sent: new Set(prev.sent).add(item.customerId) } : prev,
                            )
                          }
                          className={`btn py-1.5 text-xs ${
                            done ? 'bg-slate-100 text-slate-600' : 'bg-wa-teal text-white hover:bg-wa-header'
                          }`}
                        >
                          {done ? <Check className="h-3.5 w-3.5" /> : <ExternalLink className="h-3.5 w-3.5" />}
                          {done ? 'Sent' : 'Send on WA'}
                        </a>
                      </div>
                    );
                  })}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Past campaigns */}
          {broadcasts.length > 0 && (
            <div className="card p-4 space-y-2">
              <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Recent Campaigns</p>
              <div className="divide-y divide-slate-100">
                {broadcasts.slice(0, 5).map((b) => (
                  <div key={b.id} className="flex items-center justify-between py-2 text-xs">
                    <p className="max-w-[65%] truncate font-medium text-slate-700">{b.message}</p>
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-semibold text-slate-600">
                      {b.recipientCount} buyers · {b.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function CustomersPage() {
  return (
    <PhoneGate title="Link WhatsApp for Buyer CRM">
      <CustomersBody />
    </PhoneGate>
  );
}
