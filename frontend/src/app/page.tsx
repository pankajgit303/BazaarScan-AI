import { ArrowRight, Camera, CheckCircle2, LayoutDashboard, MessageCircle, Sparkles, TrendingUp, Zap } from 'lucide-react';
import Link from 'next/link';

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

export default function HomePage() {
  return (
    <div className="space-y-10 animate-fade-up">
      {/* Hero */}
      <section className="card relative overflow-hidden bg-gradient-to-br from-brand-700 via-brand-600 to-emerald-800 p-6 text-white sm:p-10">
        <div className="relative z-10 max-w-2xl space-y-5">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold backdrop-blur">
            <Sparkles className="h-3.5 w-3.5 text-saffron-400" /> WhatsApp-First AI for Indian Shopkeepers
          </span>
          <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
            Know your profit <span className="text-saffron-400">before</span> you buy stock.
          </h1>
          <p className="text-sm text-brand-50/90 sm:text-base">
            Snap any kurti, saree, shirt, bag, or local product with your cost price. BazaarScan AI identifies quality,
            calculates your exact ₹ profit margin, tells you whether to buy or skip, and writes your WhatsApp Status caption.
          </p>
          <div className="flex flex-wrap gap-3 pt-1">
            <Link href="/simulator" className="btn bg-white text-brand-800 hover:bg-brand-50">
              <MessageCircle className="h-4 w-4 text-wa-teal" /> Try WhatsApp Simulator
            </Link>
            <Link href="/scan" className="btn bg-brand-900/40 text-white ring-1 ring-white/25 hover:bg-brand-900/60">
              <Camera className="h-4 w-4" /> Open Live Scanner
            </Link>
          </div>
        </div>
        <div className="pointer-events-none absolute -bottom-16 -right-16 h-64 w-64 rounded-full bg-saffron-400/20 blur-3xl" />
      </section>

      {/* Feature grid */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {FEATURES.map(({ icon: Icon, title, body }) => (
          <div key={title} className="card p-5">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-50 text-brand-700">
              <Icon className="h-5 w-5" />
            </span>
            <h2 className="mt-3 font-bold text-slate-900">{title}</h2>
            <p className="mt-1 text-sm text-slate-600">{body}</p>
          </div>
        ))}
      </section>

      {/* 3-step flow */}
      <section className="card p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-lg font-bold">Zero-friction workflow</h2>
            <p className="text-sm text-slate-500">Your WhatsApp number is your account — no passwords, no onboarding.</p>
          </div>
          <Link href="/dashboard" className="btn-secondary self-start sm:self-auto">
            <LayoutDashboard className="h-4 w-4" /> View Profit Dashboard <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-6 grid gap-4 md:grid-cols-3">
          {[
            ['1. Send photo + cost', 'Message a product photo with "Cost: 450" on WhatsApp or in the built-in Simulator.'],
            ['2. AI Vision + Profit Math', 'Gemini Vision evaluates fabric & demand; our engine computes charm price, profit & verdict.'],
            ['3. Sell & track profit', 'Share the generated caption, reply "SOLD 749", and get your daily profit summary automatically.'],
          ].map(([step, desc]) => (
            <div key={step} className="rounded-xl bg-slate-50 p-4">
              <p className="flex items-center gap-2 font-semibold text-slate-900">
                <CheckCircle2 className="h-4 w-4 text-brand-600" /> {step}
              </p>
              <p className="mt-1.5 text-sm text-slate-600">{desc}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
