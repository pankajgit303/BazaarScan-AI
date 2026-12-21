'use client';

/**
 * Zero-friction "account": the user's WhatsApp number, remembered on this device.
 */
import { createContext, useCallback, useContext, useEffect, useState } from 'react';

const STORAGE_KEY = 'bazaarscan.phone';

interface PhoneContextValue {
  phone: string | null;
  ready: boolean;
  setPhone: (phone: string | null) => void;
}

const PhoneContext = createContext<PhoneContextValue>({ phone: null, ready: false, setPhone: () => undefined });

export function PhoneProvider({ children }: { children: React.ReactNode }) {
  const [phone, setPhoneState] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setPhoneState(localStorage.getItem(STORAGE_KEY));
    setReady(true);
  }, []);

  const setPhone = useCallback((value: string | null) => {
    if (value) localStorage.setItem(STORAGE_KEY, value);
    else localStorage.removeItem(STORAGE_KEY);
    setPhoneState(value);
  }, []);

  return <PhoneContext.Provider value={{ phone, ready, setPhone }}>{children}</PhoneContext.Provider>;
}

export const usePhone = () => useContext(PhoneContext);
