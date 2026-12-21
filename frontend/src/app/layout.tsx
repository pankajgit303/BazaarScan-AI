import type { Metadata, Viewport } from 'next';
import { Inter, Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';
import { AppShell } from '@/components/AppShell';
import { MotionProvider } from '@/components/MotionProvider';
import { PhoneProvider } from '@/components/PhoneProvider';
import { ServiceWorkerRegister } from '@/components/ServiceWorkerRegister';
import { ShopProfileProvider } from '@/components/ShopProfileProvider';
import { ThemeProvider } from '@/components/ThemeProvider';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-sans',
  display: 'swap',
});

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  variable: '--font-display',
  weight: ['600', '700', '800'],
  display: 'swap',
});

export const metadata: Metadata = {
  title: { default: 'BazaarScan AI - Profit & Reselling Assistant', template: '%s · BazaarScan AI' },
  description:
    'WhatsApp-first AI assistant for shopkeepers & resellers. Snap a product, get selling price, profit, Buy/Skip verdict and ready-to-post captions in ₹.',
  applicationName: 'BazaarScan AI',
  appleWebApp: { capable: true, title: 'BazaarScan', statusBarStyle: 'default' },
  icons: { icon: '/icon.svg', apple: '/icon.svg' },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: '#059669',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN" className={`${inter.variable} ${plusJakarta.variable}`} suppressHydrationWarning>
      <body>
        <ThemeProvider>
          <MotionProvider>
            <ShopProfileProvider>
              <PhoneProvider>
                <AppShell>{children}</AppShell>
              </PhoneProvider>
            </ShopProfileProvider>
          </MotionProvider>
        </ThemeProvider>
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
