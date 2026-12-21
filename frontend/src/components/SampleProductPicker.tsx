'use client';

/**
 * 1-Click Sample Product Picker for first-time users & judges on /scan and /simulator.
 * Fetches a local studio photo from /public/samples/ and converts it to a File object.
 */
import { motion } from 'framer-motion';
import { IndianRupee, Loader2, Sparkles } from 'lucide-react';
import Image from 'next/image';
import { useState } from 'react';

export interface SampleProduct {
  id: string;
  label: string;
  cost: number;
  src: string;
  filename: string;
}

export const SAMPLE_PRODUCTS: SampleProduct[] = [
  { id: 'kurti', label: 'Embroidered Kurti', cost: 420, src: '/samples/kurti.jpg', filename: 'sample-kurti.jpg' },
  { id: 'sneakers', label: 'Street Sneakers', cost: 680, src: '/samples/sneakers.jpg', filename: 'sample-sneakers.jpg' },
  { id: 'handbag', label: 'Tan Handbag', cost: 550, src: '/samples/handbag.jpg', filename: 'sample-handbag.jpg' },
];

export function SampleProductPicker({
  onSelect,
  compact = false,
}: {
  onSelect: (file: File, suggestedCost: number) => void;
  compact?: boolean;
}) {
  const [loadingId, setLoadingId] = useState<string | null>(null);

  const pick = async (sample: SampleProduct) => {
    setLoadingId(sample.id);
    try {
      const res = await fetch(sample.src);
      const blob = await res.blob();
      const file = new File([blob], sample.filename, { type: blob.type || 'image/jpeg' });
      onSelect(file, sample.cost);
    } finally {
      setLoadingId(null);
    }
  };

  return (
    <div className={compact ? 'space-y-2' : 'space-y-2.5'}>
      <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
        <Sparkles className="h-3.5 w-3.5 text-saffron-500" /> Quick-try sample products (1-click demo)
      </p>
      <div className="grid grid-cols-3 gap-2.5">
        {SAMPLE_PRODUCTS.map((s) => (
          <motion.button
            key={s.id}
            whileHover={{ y: -2 }}
            whileTap={{ scale: 0.96 }}
            type="button"
            disabled={loadingId !== null}
            onClick={() => pick(s)}
            className="group flex flex-col overflow-hidden rounded-xl bg-white text-left ring-1 ring-slate-200 transition hover:ring-brand-400"
          >
            <div className="relative aspect-square w-full overflow-hidden bg-slate-50">
              <Image
                src={s.src}
                alt={s.label}
                width={200}
                height={200}
                className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
              />
              {loadingId === s.id && (
                <div className="absolute inset-0 grid place-items-center bg-black/40 text-white">
                  <Loader2 className="h-5 w-5 animate-spin" />
                </div>
              )}
            </div>
            <div className="p-2">
              <p className="truncate text-xs font-semibold text-slate-800">{s.label}</p>
              <p className="mt-0.5 flex items-center text-[11px] font-bold text-brand-700">
                <IndianRupee className="h-3 w-3" />
                {s.cost} cost
              </p>
            </div>
          </motion.button>
        ))}
      </div>
    </div>
  );
}
