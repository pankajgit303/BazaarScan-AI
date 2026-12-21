'use client';

/**
 * Compact Shop Settings modal (Shop Name, UPI ID, Target Min Margin %, optional 4-digit Privacy PIN).
 */
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, Lock, QrCode, Store, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { hashPin, useShopProfile } from './ShopProfileProvider';

export function ShopSettingsModal() {
  const { profile, updateProfile, settingsOpen, setSettingsOpen } = useShopProfile();
  const [shopName, setShopName] = useState(profile.shopName);
  const [upiId, setUpiId] = useState(profile.upiId);
  const [minMargin, setMinMargin] = useState(String(profile.minMarginPct));
  const [pin, setPin] = useState('');
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (settingsOpen) {
      setShopName(profile.shopName);
      setUpiId(profile.upiId);
      setMinMargin(String(profile.minMarginPct));
      setPin('');
      setSaved(false);
    }
  }, [settingsOpen, profile]);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const marginNum = Math.min(80, Math.max(5, Number(minMargin) || 25));
    let privacyPinHash = profile.privacyPinHash;
    if (pin.length === 4) {
      privacyPinHash = await hashPin(pin);
    }
    updateProfile({
      shopName: shopName.trim() || 'My Bazaar Shop',
      upiId: upiId.trim(),
      minMarginPct: marginNum,
      privacyPinHash,
    });
    setSaved(true);
    setTimeout(() => {
      setSaved(false);
      setSettingsOpen(false);
    }, 650);
  };

  const clearPin = () => {
    updateProfile({ privacyPinHash: null });
    setPin('');
  };

  return (
    <AnimatePresence>
      {settingsOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/55 p-4 backdrop-blur-sm sm:items-center">
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            className="card w-full max-w-md overflow-hidden rounded-3xl p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-lg font-extrabold text-slate-900 dark:text-white">
                <Store className="h-5 w-5 text-brand-600 dark:text-brand-400" /> Shop &amp; UPI Settings
              </h2>
              <button
                onClick={() => setSettingsOpen(false)}
                className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                aria-label="Close settings"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={save} className="mt-5 space-y-4">
              <div>
                <label className="label text-xs">Shop / Boutique Name (shown on PDF Bills &amp; UPI QR)</label>
                <input
                  className="input text-sm"
                  placeholder="e.g. Sharma Ethnic Boutique"
                  value={shopName}
                  onChange={(e) => setShopName(e.target.value)}
                  maxLength={60}
                />
              </div>

              <div>
                <label className="label flex items-center gap-1.5 text-xs">
                  <QrCode className="h-3.5 w-3.5 text-brand-600" /> UPI ID (for instant payment QR codes)
                </label>
                <input
                  className="input text-sm"
                  placeholder="shopname@upi or 9876543210@ybl"
                  value={upiId}
                  onChange={(e) => setUpiId(e.target.value)}
                  maxLength={80}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label text-xs">Safe Min Margin (%)</label>
                  <input
                    type="number"
                    min={5}
                    max={80}
                    className="input tabular-nums text-sm"
                    value={minMargin}
                    onChange={(e) => setMinMargin(e.target.value)}
                  />
                </div>
                <div>
                  <label className="label flex items-center gap-1 text-xs">
                    <Lock className="h-3 w-3 text-saffron-500" /> Privacy PIN (4 digits)
                  </label>
                  <input
                    inputMode="numeric"
                    maxLength={4}
                    type="password"
                    className="input tabular-nums text-sm"
                    placeholder={profile.privacyPinHash ? '•••• (set)' : 'Optional'}
                    value={pin}
                    onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  />
                </div>
              </div>

              {profile.privacyPinHash && (
                <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-xs dark:bg-slate-800/70">
                  <span className="text-slate-600 dark:text-slate-300">Privacy PIN is active</span>
                  <button type="button" onClick={clearPin} className="font-semibold text-rose-600 hover:underline">
                    Remove PIN
                  </button>
                </div>
              )}

              <button type="submit" className="btn-primary w-full py-2.5">
                {saved ? (
                  <>
                    <CheckCircle2 className="h-4 w-4" /> Saved!
                  </>
                ) : (
                  'Save Shop Profile'
                )}
              </button>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
