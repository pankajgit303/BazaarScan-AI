import type { MetadataRoute } from 'next';

/** PWA Web App Manifest - installable "Add to Home Screen" scanner. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'BazaarScan AI - Profit & Reselling Assistant',
    short_name: 'BazaarScan',
    description: 'Snap a product, get price, profit and a Buy/Skip verdict in seconds.',
    start_url: '/scan',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#f8fafc',
    theme_color: '#059669',
    categories: ['business', 'shopping', 'productivity'],
    icons: [
      { src: '/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
      { src: '/icon-maskable.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'maskable' },
    ],
    shortcuts: [
      { name: 'Scan product', url: '/scan' },
      { name: 'WhatsApp Simulator', url: '/simulator' },
      { name: 'Profit Dashboard', url: '/dashboard' },
    ],
  };
}
