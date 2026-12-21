import type { Metadata, Viewport } from 'next';
import './globals.css';
import { AppShell } from '@/components/AppShell';
import { MotionProvider } from '@/components/MotionProvider';
import { PhoneProvider } from '@/components/PhoneProvider';
import { ServiceWorkerRegister } from '@/components/ServiceWorkerRegister';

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
    <html lang="en-IN">
      <body>
        <MotionProvider>
          <PhoneProvider>
            <AppShell>{children}</AppShell>
          </PhoneProvider>
        </MotionProvider>
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
