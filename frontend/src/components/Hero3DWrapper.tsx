'use client';

import dynamic from 'next/dynamic';

const HeroScene3D = dynamic(() => import('./HeroScene3D'), {
  ssr: false,
  loading: () => (
    <div className="grid h-full w-full place-items-center">
      <div className="h-32 w-32 animate-pulse rounded-full bg-emerald-400/20 blur-xl" />
    </div>
  ),
});

export function Hero3DWrapper() {
  return <HeroScene3D />;
}
