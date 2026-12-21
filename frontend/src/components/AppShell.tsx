'use client';

import { motion } from 'framer-motion';
import { Home, LayoutDashboard, LogOut, MessageCircle, Moon, ScanLine, Settings, Sun, Users } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { formatPhone } from '@/lib/format';
import { Footer } from './Footer';
import { usePhone } from './PhoneProvider';
import { useShopProfile } from './ShopProfileProvider';
import { ShopSettingsModal } from './ShopSettingsModal';
import { useTheme } from './ThemeProvider';

const NAV = [
  { href: '/', label: 'Home', desktop: 'Home', icon: Home },
  { href: '/simulator', label: 'WhatsApp', desktop: 'Simulator', icon: MessageCircle },
  { href: '/scan', label: 'Scan', desktop: 'Scan', icon: ScanLine },
  { href: '/customers', label: 'Buyers', desktop: 'CRM & Broadcast', icon: Users },
  { href: '/dashboard', label: 'Profit', desktop: 'Dashboard', icon: LayoutDashboard },
];

export function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2.5">
      <motion.span whileHover={{ rotate: -6, scale: 1.06 }} className="inline-flex">
        <Image src="/icon.svg" alt="BazaarScan AI" width={32} height={32} className="h-8 w-8 rounded-xl shadow-sm" />
      </motion.span>
      <span className="font-display text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">
        Bazaar<span className="text-brand-600 dark:text-brand-400">Scan</span>{' '}
        <span className="text-saffron-500">AI</span>
      </span>
    </Link>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { phone, setPhone } = usePhone();
  const { setSettingsOpen } = useShopProfile();
  const { theme, toggle } = useTheme();
  const isActive = (href: string) => (href === '/' ? pathname === '/' : pathname.startsWith(href));
  const fullBleed = pathname.startsWith('/simulator');

  return (
    <div className="flex min-h-dvh flex-col">
      {/* Frosted glass top bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200/60 bg-white/80 backdrop-blur-xl dark:border-slate-800/70 dark:bg-slate-900/80">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4">
          <Logo />

          <nav className="hidden items-center gap-1 rounded-2xl bg-slate-100/80 p-1 dark:bg-slate-800/70 md:flex">
            {NAV.map(({ href, desktop, icon: Icon }) => {
              const active = isActive(href);
              return (
                <Link
                  key={href}
                  href={href}
                  className={`relative flex items-center gap-2 rounded-xl px-3.5 py-1.5 text-sm font-semibold transition-colors ${
                    active
                      ? 'text-brand-700 dark:text-brand-300'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="desktop-nav-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                      className="absolute inset-0 rounded-xl bg-white shadow-sm ring-1 ring-slate-900/5 dark:bg-slate-700/90 dark:ring-white/10"
                    />
                  )}
                  <span className="relative z-10 flex items-center gap-2">
                    <Icon className="h-4 w-4" /> {desktop}
                  </span>
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            <motion.button
              whileTap={{ scale: 0.92 }}
              onClick={() => setSettingsOpen(true)}
              className="grid h-9 w-9 place-items-center rounded-xl bg-slate-100 text-slate-600 transition hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
              aria-label="Shop & UPI settings"
              title="Shop Name & UPI Settings"
            >
              <Settings className="h-4 w-4" />
            </motion.button>

            <motion.button
              whileTap={{ scale: 0.92 }}
              onClick={toggle}
              className="grid h-9 w-9 place-items-center rounded-xl bg-slate-100 text-slate-600 transition hover:bg-slate-200 dark:bg-slate-800 dark:text-amber-400 dark:hover:bg-slate-700"
              aria-label="Toggle dark mode"
              title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </motion.button>

            {phone ? (
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.96 }}
                onClick={() => setPhone(null)}
                className="flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                title="Switch WhatsApp number"
              >
                <span className="tabular-nums">{formatPhone(phone)}</span> <LogOut className="h-3.5 w-3.5" />
              </motion.button>
            ) : (
              <span className="hidden text-xs font-medium text-slate-400 sm:block">WhatsApp-first profit assistant</span>
            )}
          </div>
        </div>
      </header>

      <motion.main
        key={pathname}
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22, ease: 'easeOut' }}
        className={`mx-auto w-full flex-1 ${fullBleed ? 'max-w-6xl md:px-4 md:py-4' : 'max-w-6xl px-4 py-5 md:py-8'}`}
      >
        {children}
      </motion.main>

      <Footer compact={fullBleed} />
      <ShopSettingsModal />

      {/* Frosted glass mobile bottom dock with glowing floating Scan CTA */}
      <nav className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-slate-200/60 bg-white/85 backdrop-blur-xl dark:border-slate-800/70 dark:bg-slate-900/85 md:hidden">
        <div className="mx-auto grid max-w-md grid-cols-5">
          {NAV.map(({ href, label, icon: Icon }) => {
            const active = isActive(href);
            return (
              <Link
                key={href}
                href={href}
                className={`relative flex flex-col items-center gap-0.5 pt-2 text-[10px] font-semibold transition-colors ${
                  active ? 'text-brand-600 dark:text-brand-400' : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {href === '/scan' ? (
                  <motion.span
                    whileTap={{ scale: 0.9 }}
                    className="-mt-6 grid h-[52px] w-[52px] place-items-center rounded-full bg-gradient-to-br from-brand-500 to-brand-700 text-white shadow-emerald-glow ring-4 ring-white dark:ring-slate-900"
                  >
                    <Icon className="h-5 w-5" />
                  </motion.span>
                ) : (
                  <span className={`rounded-xl px-2.5 py-1 transition-colors ${active ? 'bg-brand-50 dark:bg-brand-900/40' : ''}`}>
                    <Icon className="h-5 w-5" />
                  </span>
                )}
                {label}
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
