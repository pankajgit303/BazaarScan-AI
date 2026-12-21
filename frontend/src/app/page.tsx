'use client';

import { motion } from 'framer-motion';
import { ArrowRight, Camera, CheckCircle2, LayoutDashboard, MessageCircle, Sparkles, TrendingUp, Zap } from 'lucide-react';
import Link from 'next/link';
import { Hero3DWrapper } from '@/components/Hero3DWrapper';

const FEATURES = [
  {
    icon: Camera,
    title: 'Snap & Know Instantly',
    body: 'Send a photo on WhatsApp with "Cost: 450" or use the live PWA camera scanner.',
  },
  {
    icon: TrendingUp,
    title: 'Smart INR Profit Plan',
    body: 'Suggested selling price, net profit, margin %, and a clear Buy & Resell vs. Skip verdict.',
  },
  {
    icon: Sparkles,
    title: 'Ready-to-Post Captions',
    body: 'Hinglish WhatsApp Status & Instagram captions with hashtags plus a combo/upsell idea.',
  },
  {
    icon: Zap,
    title: 'Automated Daily Hisaab',
    body: 'Every evening at 9 PM IST, get your total scans, estimated revenue, and booked profit.',
  },
];

const STEPS = [
  ['1. Send photo + cost', 'Message a product photo with "Cost: 450" on WhatsApp or in the built-in Simulator.'],
  ['2. AI Vision + Profit Math', 'Gemini Vision evaluates fabric & demand; our engine computes charm price, profit & verdict.'],
  ['3. Sell & track profit', 'Share the generated caption, reply "SOLD 749", and get your daily profit summary automatically.'],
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
      {/* Hero with interactive Three.js 3D prism */}
      <section className="card relative overflow-hidden bg-gradient-to-br from-brand-700 via-brand-600 to-emerald-900 p-6 text-white sm:p-10">
        <div className="relative z-10 grid items-center gap-6 lg:grid-cols-12">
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
              Snap any kurti, saree, shirt, bag, or local product with your cost price. BazaarScan AI identifies quality,
              calculates your exact ₹ profit margin, tells you whether to buy or skip, and writes your WhatsApp Status caption.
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
                  <Camera className="h-4 w-4" /> Open Live Scanner
                </Link>
              </motion.div>
            </motion.div>
          </motion.div>

          {/* 3D Canvas Container */}
          <motion.div
            initial={{ opacity: 0, scale: 0.88 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
            className="h-56 w-full sm:h-64 lg:col-span-5 lg:h-72"
          >
            <Hero3DWrapper />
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

      {/* 3-step flow */}
      <motion.section
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.2 }}
        transition={{ duration: 0.45 }}
        className="card p-6"
      >
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-lg font-bold">Zero-friction workflow</h2>
            <p className="text-sm text-slate-500">Your WhatsApp number is your account — no passwords, no onboarding.</p>
          </div>
          <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }} className="self-start sm:self-auto">
            <Link href="/dashboard" className="btn-secondary">
              <LayoutDashboard className="h-4 w-4" /> View Profit Dashboard <ArrowRight className="h-4 w-4" />
            </Link>
          </motion.div>
        </div>

        <motion.div
          variants={staggerContainer}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, amount: 0.25 }}
          className="mt-6 grid gap-4 md:grid-cols-3"
        >
          {STEPS.map(([step, desc]) => (
            <motion.div
              key={step}
              variants={fadeUp}
              whileHover={{ y: -3 }}
              className="rounded-xl bg-slate-50 p-4 ring-1 ring-slate-200/60 transition-colors hover:bg-brand-50/40"
            >
              <p className="flex items-center gap-2 font-semibold text-slate-900">
                <CheckCircle2 className="h-4 w-4 text-brand-600" /> {step}
              </p>
              <p className="mt-1.5 text-sm text-slate-600">{desc}</p>
            </motion.div>
          ))}
        </motion.div>
      </motion.section>
    </div>
  );
}
