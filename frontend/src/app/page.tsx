'use client';

import { motion } from 'framer-motion';
import {
  ArrowRight,
  Camera,
  CheckCircle2,
  IndianRupee,
  LayoutDashboard,
  MessageCircle,
  ScanLine,
  Sparkles,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { Hero3DWrapper } from '@/components/Hero3DWrapper';

const FEATURES = [
  {
    icon: ScanLine,
    title: 'Snap & Know Instantly',
    body: 'Send a photo on WhatsApp with "Cost: 450" or use the live PWA camera scanner.',
  },
  {
    icon: IndianRupee,
    title: 'Smart INR Profit Plan',
    body: 'Suggested selling price, net profit, margin %, and a clear Buy & Resell vs. Skip verdict.',
  },
  {
    icon: Sparkles,
    title: 'EN / HI / বাংলা Captions',
    body: 'Multilingual WhatsApp Status & Instagram captions plus a downloadable 9:16 Status Card.',
  },
  {
    icon: Wallet,
    title: 'Daily Hisaab & Udhaar',
    body: 'Automated 9 PM IST profit summaries, buyer CRM broadcasts, and pending Udhaar tracking.',
  },
];

const WORKFLOW = [
  {
    step: '01',
    icon: Camera,
    title: 'Snap Product Photo',
    desc: 'Capture with your phone camera, pick a sample, or speak your cost price hands-free.',
    image: '/samples/kurti.jpg',
    badge: 'Cost ₹420',
  },
  {
    step: '02',
    icon: TrendingUp,
    title: 'Instant AI Margin & Pricing',
    desc: 'Gemini Vision evaluates fabric & demand; our engine computes charm price, profit & verdict.',
    image: '/samples/sneakers.jpg',
    badge: '42% Margin',
  },
  {
    step: '03',
    icon: MessageCircle,
    title: '1-Click WhatsApp Sell',
    desc: 'Broadcast to saved VIP buyers, post a 9:16 Status Card, and book Paid or Udhaar sales.',
    image: '/samples/handbag.jpg',
    badge: 'WA Ready',
  },
] as const;

const staggerContainer = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.09, delayChildren: 0.05 } },
};

const fadeUp = {
  hidden: { opacity: 0, y: 18 },
  show: { opacity: 1, y: 0, transition: { type: 'spring', stiffness: 280, damping: 24 } },
};

export default function HomePage() {
  return (
    <div className="space-y-10">
      {/* Hero with interactive 3D backdrop + Realistic Product Profit Showcase */}
      <section className="card relative overflow-hidden bg-gradient-to-br from-brand-700 via-brand-600 to-emerald-950 p-6 text-white sm:p-10">
        {/* Subtle 3D prism ambient layer */}
        <div className="pointer-events-none absolute -right-10 -top-10 h-72 w-72 opacity-35 lg:h-96 lg:w-96">
          <Hero3DWrapper />
        </div>

        <div className="relative z-10 grid items-center gap-8 lg:grid-cols-12">
          <motion.div
            variants={staggerContainer}
            initial="hidden"
            animate="show"
            className="space-y-5 lg:col-span-7"
          >
            <motion.span
              variants={fadeUp}
              className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold backdrop-blur"
            >
              <Sparkles className="h-3.5 w-3.5 text-saffron-400" /> WhatsApp-First AI for Indian Shopkeepers
            </motion.span>

            <motion.h1 variants={fadeUp} className="text-3xl font-extrabold tracking-tight sm:text-5xl sm:leading-[1.1]">
              Know your profit <span className="text-saffron-400">before</span> you buy stock.
            </motion.h1>

            <motion.p variants={fadeUp} className="max-w-xl text-sm text-brand-50/90 sm:text-base">
              Snap any kurti, sneaker, handbag, or local product with your cost price. BazaarScan AI identifies quality,
              calculates your exact INR profit margin, tells you whether to buy or skip, and writes your WhatsApp sales copy.
            </motion.p>

            <motion.div variants={fadeUp} className="flex flex-wrap gap-3 pt-1">
              <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}>
                <Link href="/simulator" className="btn bg-white text-brand-800 shadow-lg hover:bg-brand-50">
                  <MessageCircle className="h-4 w-4 text-wa-teal" /> Try WhatsApp Simulator
                </Link>
              </motion.div>
              <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}>
                <Link
                  href="/scan"
                  className="btn bg-brand-900/45 text-white ring-1 ring-white/25 backdrop-blur hover:bg-brand-900/65"
                >
                  <ScanLine className="h-4 w-4" /> Open Live Scanner
                </Link>
              </motion.div>
            </motion.div>
          </motion.div>

          {/* Hero Showcase Visual: Curated Product Card with Floating Profit Overlays */}
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ type: 'spring', stiffness: 240, damping: 24, delay: 0.12 }}
            className="relative mx-auto w-full max-w-xs lg:col-span-5"
          >
            <div className="relative overflow-hidden rounded-3xl bg-white/10 p-2.5 shadow-2xl ring-1 ring-white/25 backdrop-blur-md">
              <div className="relative aspect-[4/5] w-full overflow-hidden rounded-2xl bg-slate-100">
                <Image
                  src="/samples/kurti.jpg"
                  alt="Embroidered Indian Rayon Kurti scanned by BazaarScan AI"
                  width={420}
                  height={525}
                  priority
                  className="h-full w-full object-cover"
                />
                {/* Top verdict pill */}
                <div className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-brand-600/95 px-3 py-1 text-xs font-bold text-white shadow-lg backdrop-blur">
                  <CheckCircle2 className="h-3.5 w-3.5 text-saffron-400" /> BUY & RESELL
                </div>
              </div>

              {/* Floating profit overlay card */}
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.35, type: 'spring', stiffness: 300, damping: 24 }}
                className="mt-2.5 flex items-center justify-between rounded-2xl bg-white px-4 py-3 text-slate-900 shadow-lg"
              >
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">AI Profit Plan</p>
                  <p className="flex items-center text-sm font-extrabold text-brand-700">
                    +₹350 Profit <span className="mx-1.5 text-slate-300">|</span> 42% Margin
                  </p>
                </div>
                <span className="rounded-xl bg-saffron-400/20 px-2.5 py-1 text-xs font-extrabold text-saffron-600">
                  Sell ₹799
                </span>
              </motion.div>
            </div>
          </motion.div>
        </div>

        <div className="pointer-events-none absolute -bottom-20 -right-20 h-72 w-72 rounded-full bg-saffron-400/20 blur-3xl" />
        <div className="pointer-events-none absolute -left-20 -top-20 h-56 w-56 rounded-full bg-emerald-300/15 blur-3xl" />
      </section>

      {/* Feature grid */}
      <motion.section
        variants={staggerContainer}
        initial="hidden"
        whileInView="show"
        viewport={{ once: true, amount: 0.2 }}
        className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        {FEATURES.map(({ icon: Icon, title, body }) => (
          <motion.div
            key={title}
            variants={fadeUp}
            whileHover={{ y: -4, transition: { type: 'spring', stiffness: 400, damping: 25 } }}
            className="card p-5 transition-shadow hover:shadow-lg"
          >
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-50 text-brand-700">
              <Icon className="h-5 w-5" />
            </span>
            <h2 className="mt-3 font-bold text-slate-900">{title}</h2>
            <p className="mt-1 text-sm text-slate-600">{body}</p>
          </motion.div>
        ))}
      </motion.section>

      {/* Visual 3-step workflow with product thumbnails */}
      <motion.section
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.2 }}
        transition={{ duration: 0.45 }}
        className="card p-6"
      >
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-lg font-bold">Zero-friction 3-step workflow</h2>
            <p className="text-sm text-slate-500">Your WhatsApp number is your account — no passwords, no onboarding.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}>
              <Link href="/customers" className="btn-secondary">
                <Users className="h-4 w-4 text-brand-600" /> Buyer CRM
              </Link>
            </motion.div>
            <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}>
              <Link href="/dashboard" className="btn-secondary">
                <LayoutDashboard className="h-4 w-4 text-brand-600" /> Profit Dashboard <ArrowRight className="h-4 w-4" />
              </Link>
            </motion.div>
          </div>
        </div>

        <motion.div
          variants={staggerContainer}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, amount: 0.2 }}
          className="mt-6 grid gap-4 md:grid-cols-3"
        >
          {WORKFLOW.map(({ step, icon: Icon, title, desc, image, badge }) => (
            <motion.div
              key={step}
              variants={fadeUp}
              whileHover={{ y: -4 }}
              className="overflow-hidden rounded-2xl bg-slate-50 ring-1 ring-slate-200/70 transition-shadow hover:shadow-md"
            >
              <div className="relative h-40 w-full overflow-hidden bg-slate-100">
                <Image src={image} alt={title} width={360} height={160} className="h-full w-full object-cover" />
                <span className="absolute left-3 top-3 rounded-full bg-slate-900/75 px-2.5 py-0.5 text-[11px] font-bold text-white backdrop-blur">
                  Step {step}
                </span>
                <span className="absolute bottom-3 right-3 rounded-full bg-white/95 px-2.5 py-0.5 text-[11px] font-bold text-brand-700 shadow-sm">
                  {badge}
                </span>
              </div>
              <div className="p-4">
                <p className="flex items-center gap-2 font-bold text-slate-900">
                  <Icon className="h-4 w-4 text-brand-600" /> {title}
                </p>
                <p className="mt-1.5 text-sm text-slate-600">{desc}</p>
              </div>
            </motion.div>
          ))}
        </motion.div>
      </motion.section>
    </div>
  );
}
