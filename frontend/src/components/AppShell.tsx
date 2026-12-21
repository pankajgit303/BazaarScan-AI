'use client';

import { motion } from 'framer-motion';
import { Home, LayoutDashboard, LogOut, MessageCircle, ScanLine, Users } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { formatPhone } from '@/lib/format';
import { usePhone } from './PhoneProvider';

const NAV = [
  { href: '/', label: 'Home', desktop: 'Home', icon: Home },
  { href: '/simulator', label: 'WhatsApp', desktop: 'Simulator', icon: MessageCircle },
  { href: '/scan', label: 'Scan', desktop: 'Scan', icon: ScanLine },
  { href: '/customers', label: 'Buyers', desktop: 'CRM & Broadcast', icon: Users },
  { href: '/dashboard', label: 'Profit', desktop: 'Dashboard', icon: LayoutDashboard },
];

export function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2">
      <motion.span whileHover={{ rotate: -6, scale: 1.06 }} className="inline-flex">
        <Image src="/icon.svg" alt="BazaarScan AI" width={32} height={32} className="h-8 w-8 rounded-lg shadow-sm" />
      </motion.span>
      <span className="text-lg font-extrabold tracking-tight">
        Bazaar<span className="text-brand-600">Scan</span> <span className="text-saffron-500">AI</span>
      </span>
    </Link>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { phone, setPhone } = usePhone();
  const isActive = (href: string) => (href === '/' ? pathname === '/' : pathname.startsWith(href));
  const fullBleed = pathname.startsWith('/simulator');

  return (
    <div className="flex min-h-dvh flex-col">
      {/* Top bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200/70 bg-white/85 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4">
          <Logo />
          <nav className="hidden items-center gap-1 md:flex">
            {NAV.map(({ href, desktop, icon: Icon }) => {
              const active = isActive(href);
              return (
                <motion.div key={href} whileHover={{ y: -1 }} whileTap={{ scale: 0.96 }}>
                  <Link
                    href={href}
                    className={`relative flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition ${
                      active ? 'bg-brand-50 text-brand-700' : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <Icon className="h-4 w-4" /> {desktop}
                  </Link>
                </motion.div>
              );
            })}
          </nav>
          {phone ? (
            <motion.button
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.96 }}
              onClick={() => setPhone(null)}
              className="flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-200"
              title="Switch WhatsApp number"
            >
              {formatPhone(phone)} <LogOut className="h-3.5 w-3.5" />
            </motion.button>
          ) : (
            <span className="hidden text-xs text-slate-400 sm:block">WhatsApp-first profit assistant</span>
          )}
        </div>
      </header>

      <motion.main
        key={pathname}
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22, ease: 'easeOut' }}
        className={`mx-auto w-full flex-1 ${fullBleed ? 'max-w-6xl md:px-4 md:py-6' : 'max-w-6xl px-4 py-5 md:py-8'} pb-24 md:pb-8`}
      >
        {children}
      </motion.main>

      {/* Mobile bottom navigation (5 tabs, centered floating Scan CTA) */}
      <nav className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur md:hidden">
        <div className="mx-auto grid max-w-md grid-cols-5">
          {NAV.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              className={`flex flex-col items-center gap-0.5 pt-2 text-[10px] font-medium ${
                isActive(href) ? 'text-brand-600' : 'text-slate-500'
              }`}
            >
              {href === '/scan' ? (
                <motion.span
                  whileTap={{ scale: 0.9 }}
                  className="-mt-6 grid h-12 w-12 place-items-center rounded-full bg-brand-600 text-white shadow-lg ring-4 ring-white"
                >
                  <Icon className="h-5 w-5" />
                </motion.span>
              ) : (
                <Icon className="h-5 w-5" />
              )}
              {label}
            </Link>
          ))}
        </div>
      </nav>
    </div>
  );
}
