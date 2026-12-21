'use client';

/**
 * Shop Profile settings (Shop Name, UPI ID, Min Margin %, Privacy PIN hash)
 * persisted in localStorage (`bazaarscan.shop`).
 */
import { createContext, useCallback, useContext, useEffect, useState } from 'react';

export interface ShopProfile {
  shopName: string;
  upiId: string;
  minMarginPct: number;
  privacyPinHash: string | null;
}

const DEFAULT_PROFILE: ShopProfile = {
  shopName: 'My Bazaar Shop',
  upiId: '',
  minMarginPct: 25,
  privacyPinHash: null,
};

const STORAGE_KEY = 'bazaarscan.shop';

interface ShopProfileContextValue {
  profile: ShopProfile;
  updateProfile: (patch: Partial<ShopProfile>) => void;
  settingsOpen: boolean;
  setSettingsOpen: (open: boolean) => void;
}

const ShopProfileContext = createContext<ShopProfileContextValue>({
  profile: DEFAULT_PROFILE,
  updateProfile: () => undefined,
  settingsOpen: false,
  setSettingsOpen: () => undefined,
});

export function ShopProfileProvider({ children }: { children: React.ReactNode }) {
  const [profile, setProfile] = useState<ShopProfile>(DEFAULT_PROFILE);
  const [settingsOpen, setSettingsOpen] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) setProfile({ ...DEFAULT_PROFILE, ...JSON.parse(raw) });
    } catch {
      // ignore corrupted storage
    }
  }, []);

  const updateProfile = useCallback((patch: Partial<ShopProfile>) => {
    setProfile((prev) => {
      const next = { ...prev, ...patch };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  return (
    <ShopProfileContext.Provider value={{ profile, updateProfile, settingsOpen, setSettingsOpen }}>
      {children}
    </ShopProfileContext.Provider>
  );
}

export const useShopProfile = () => useContext(ShopProfileContext);

/** Builds an NPCI-compliant UPI deep link for scannable QR codes & instant payment apps. */
export function buildUpiUrl({
  upiId,
  shopName,
  amount,
  note = 'BazaarScanOrder',
}: {
  upiId: string;
  shopName: string;
  amount: number;
  note?: string;
}): string {
  const params = new URLSearchParams({
    pa: upiId.trim(),
    pn: shopName.trim() || 'BazaarScan Shop',
    am: amount.toFixed(2),
    cu: 'INR',
    tn: note,
  });
  return `upi://pay?${params.toString()}`;
}

/** Hashes a 4-digit PIN locally with SHA-256 (fallback to simple hash if crypto.subtle unavailable). */
export async function hashPin(pin: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const data = new TextEncoder().encode(`bazaarscan:${pin}`);
    const digest = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return btoa(`bazaarscan:${pin}`);
}
