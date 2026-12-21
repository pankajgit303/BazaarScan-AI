'use client';

import { motion } from 'framer-motion';
import {
  ArrowRight,
  Camera,
  CheckCircle2,
  IndianRupee,
  LayoutDashboard,
  MessageCircle,
  Mic,
  ScanLine,
  Sparkles,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { Hero3DWrapper } from '@/components/Hero3DWrapper';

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
  show: { opacity: 1, transition: { staggerChildren: 0.08, delayChildren: 0.04 } },
};

const fadeUp = {
  hidden: { opacity: 0, y: 18 },
  show: { opacity: 1, y: 0, transition: { type: 'spring', stiffness: 280, damping: 24 } },
};

export default function HomePage() {
  return (
    <div className="space-y-10">
      {/* Hero with radial mesh gradient + 3D prism + Realistic Product Profit Showcase */}
      <section className="hero-mesh relative overflow-hidden rounded-3xl p-6 text-white shadow-xl ring-1 ring-white/15 sm:p-10">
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
              className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3.5 py-1 text-xs font-semibold ring-1 ring-white/20 backdrop-blur"
            >
              <Sparkles className="h-3.5 w-3.5 text-saffron-400" /> WhatsApp-First AI for Indian Shopkeepers
            </motion.span>

            <motion.h1 variants={fadeUp} className="text-3xl font-extrabold tracking-tight sm:text-5xl sm:leading-[1.08]">
              Know your profit <span className="text-saffron-400">before</span> you buy stock.
            </motion.h1>

            <motion.p variants={fadeUp} className="max-w-xl text-sm leading-relaxed text-emerald-50/90 sm:text-base">
              Snap any kurti, sneaker, handbag, or local product with your cost price. BazaarScan AI identifies quality,
              calculates your exact INR profit margin, tells you whether to buy or skip, and writes your WhatsApp sales copy.
            </motion.p>

            <motion.div variants={fadeUp} className="flex flex-wrap gap-3 pt-1">
              <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
                <Link href="/simulator" className="btn bg-white text-brand-800 shadow-lg hover:bg-emerald-50">
                  <MessageCircle className="h-4 w-4 text-wa-teal" /> Try WhatsApp Simulator
                </Link>
              </motion.div>
              <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
                <Link
                  href="/scan"
                  className="btn bg-slate-950/35 text-white ring-1 ring-white/25 backdrop-blur hover:bg-slate-950/50"
                >
                  <ScanLine className="h-4 w-4" /> Open Live Scanner
                </Link>
              </motion.div>
            </motion.div>
          </motion.div>

          {/* Hero Showcase Visual */}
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
                <div className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-brand-600/95 px-3 py-1 text-xs font-bold text-white shadow-emerald-glow backdrop-blur">
                  <CheckCircle2 className="h-3.5 w-3.5 text-saffron-400" /> BUY & RESELL
                </div>
              </div>

              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.35, type: 'spring', stiffness: 300, damping: 24 }}
                className="mt-2.5 flex items-center justify-between rounded-2xl bg-white px-4 py-3 text-slate-900 shadow-lg dark:bg-slate-900 dark:text-white"
              >
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">AI Profit Plan</p>
                  <p className="tabular-nums text-sm font-extrabold text-brand-700 dark:text-brand-400">
                    +₹350 Profit <span className="mx-1 text-slate-300 dark:text-slate-600">|</span> 42% Margin
                  </p>
                </div>
                <span className="tabular-nums rounded-xl bg-saffron-400/20 px-2.5 py-1 text-xs font-extrabold text-saffron-600 dark:text-saffron-400">
                  Sell ₹799
                </span>
              </motion.div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Modern Bento Grid Feature Highlights */}
      <motion.section
        variants={staggerContainer}
        initial="hidden"
        whileInView="show"
        viewport={{ once: true, amount: 0.15 }}
        className="grid grid-cols-1 gap-4 md:grid-cols-6"
      >
        {/* Bento 1 (Wide) */}
        <motion.div
          variants={fadeUp}
          whileHover={{ y: -3 }}
          className="card group relative overflow-hidden rounded-3xl p-6 hover:shadow-card-hover md:col-span-4"
        >
          <div className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full bg-brand-500/10 blur-2xl transition group-hover:bg-brand-500/20" />
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-2">
              <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-50 text-brand-700 ring-1 ring-brand-200/60 dark:bg-brand-900/40 dark:text-brand-400 dark:ring-brand-800">
                <ScanLine className="h-5 w-5" />
              </span>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">WhatsApp-First & Hands-Free Voice Scanner</h2>
              <p className="max-w-lg text-sm text-slate-600 dark:text-slate-400">
                Send a product photo on WhatsApp with <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs font-semibold dark:bg-slate-800">Cost: 450</code>, or use the live PWA camera with built-in voice cost entry and real-time SSE updates.
              </p>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700 dark:bg-brand-900/40 dark:text-brand-300">
              <Mic className="h-3.5 w-3.5" /> Voice Input
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
              <Camera className="h-3.5 w-3.5" /> Live Camera PWA
            </span>
          </div>
        </motion.div>

        {/* Bento 2 (Tall/Compact) */}
        <motion.div
          variants={fadeUp}
          whileHover={{ y: -3 }}
          className="card relative overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-50/80 to-white p-6 hover:shadow-card-hover dark:from-brand-900/30 dark:to-slate-900 md:col-span-2"
        >
          <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-600 text-white shadow-sm">
            <IndianRupee className="h-5 w-5" />
          </span>
          <h2 className="mt-3 text-lg font-bold text-slate-900 dark:text-white">Deterministic INR Math</h2>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
            Charm pricing (₹749, ₹999), exact net profit, margin %, and an honest Buy vs. Skip verdict.
          </p>
          <div className="mt-4 flex items-center gap-2 text-xs font-bold tabular-nums text-brand-700 dark:text-brand-400">
            <span className="rounded-lg bg-brand-100 px-2 py-1 dark:bg-brand-900/60">+39.9% Margin</span>
            <span className="rounded-lg bg-saffron-400/20 px-2 py-1 text-saffron-600 dark:text-saffron-400">₹749</span>
          </div>
        </motion.div>

        {/* Bento 3 (Medium) */}
        <motion.div
          variants={fadeUp}
          whileHover={{ y: -3 }}
          className="card relative overflow-hidden rounded-3xl p-6 hover:shadow-card-hover md:col-span-3"
        >
          <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-saffron-400/15 text-saffron-600 ring-1 ring-saffron-400/30 dark:text-saffron-400">
            <Sparkles className="h-5 w-5" />
          </span>
          <h2 className="mt-3 text-lg font-bold text-slate-900 dark:text-white">EN / Hindi / বাংলা Captions & 9:16 Posters</h2>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
            Generate localized WhatsApp sales copy in one tap and download branded 9:16 Status Cards ready for WhatsApp & Instagram.
          </p>
        </motion.div>

        {/* Bento 4 (Medium) */}
        <motion.div
          variants={fadeUp}
          whileHover={{ y: -3 }}
          className="card relative overflow-hidden rounded-3xl p-6 hover:shadow-card-hover md:col-span-3"
        >
          <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-50 text-brand-700 ring-1 ring-brand-200/60 dark:bg-brand-900/40 dark:text-brand-400 dark:ring-brand-800">
            <Wallet className="h-5 w-5" />
          </span>
          <h2 className="mt-3 text-lg font-bold text-slate-900 dark:text-white">Buyer CRM, Broadcasts & Udhaar Book</h2>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
            Tag VIP & Wholesale buyers, send 1-click WhatsApp broadcasts, track pending Udhaar, and receive 9 PM IST profit reports.
          </p>
        </motion.div>
      </motion.section>

      {/* Visual 3-step workflow with product thumbnails */}
      <motion.section
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.2 }}
        transition={{ duration: 0.45 }}
        className="card rounded-3xl p-6"
      >
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">Zero-friction 3-step workflow</h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Your WhatsApp number is your account — no passwords, no onboarding.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/customers" className="btn-secondary">
              <Users className="h-4 w-4 text-brand-600 dark:text-brand-400" /> Buyer CRM
            </Link>
            <Link href="/dashboard" className="btn-secondary">
              <LayoutDashboard className="h-4 w-4 text-brand-600 dark:text-brand-400" /> Profit Dashboard{' '}
              <ArrowRight className="h-4 w-4" />
            </Link>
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
              className="overflow-hidden rounded-2xl bg-slate-50 ring-1 ring-slate-200/70 transition-shadow hover:shadow-md dark:bg-slate-800/60 dark:ring-white/10"
            >
              <div className="relative h-40 w-full overflow-hidden bg-slate-100 dark:bg-slate-800">
                <Image src={image} alt={title} width={360} height={160} className="h-full w-full object-cover" />
                <span className="absolute left-3 top-3 rounded-full bg-slate-900/75 px-2.5 py-0.5 text-[11px] font-bold text-white backdrop-blur">
                  Step {step}
                </span>
                <span className="tabular-nums absolute bottom-3 right-3 rounded-full bg-white/95 px-2.5 py-0.5 text-[11px] font-bold text-brand-700 shadow-sm">
                  {badge}
                </span>
              </div>
              <div className="p-4">
                <p className="flex items-center gap-2 font-bold text-slate-900 dark:text-white">
                  <Icon className="h-4 w-4 text-brand-600 dark:text-brand-400" /> {title}
                </p>
                <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">{desc}</p>
              </div>
            </motion.div>
          ))}
        </motion.div>
      </motion.section>
    </div>
  );
}
