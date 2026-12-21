/** Shapes returned by the backend API (mirrors backend serializers). */

export type ScanStatus = 'QUEUED' | 'PROCESSING' | 'COMPLETED' | 'FAILED';
export type Recommendation = 'BUY_AND_RESELL' | 'SKIP';
export type PaymentStatus = 'PAID' | 'UDHAAR';
export type BroadcastStatus = 'QUEUED' | 'SENDING' | 'COMPLETED' | 'READY_LINKS' | 'FAILED';

export interface Scan {
  id: string;
  source: 'WHATSAPP' | 'SIMULATOR' | 'WEB';
  status: ScanStatus;
  imageUrl: string | null;
  costPrice: number;
  productName: string | null;
  category: string | null;
  material: string | null;
  quality: string | null;
  qualityScore: number | null;
  demandLevel: string | null;
  marketPriceLow: number | null;
  marketPriceHigh: number | null;
  suggestedPrice: number | null;
  netProfit: number | null;
  marginPct: number | null;
  recommendation: Recommendation | null;
  reasoning: string | null;
  verdictReasons: string[];
  marketingCaption: string | null;
  captionHindi: string | null;
  captionBengali: string | null;
  hashtags: string[];
  comboStrategy: string | null;
  aiModel: string | null;
  aiConfidence: number | null;
  isSold: boolean;
  soldPrice: number | null;
  soldAt: string | null;
  paymentStatus: PaymentStatus;
  customerName: string | null;
  error: string | null;
  createdAt: string;
  completedAt: string | null;
}

export interface ChatMessage {
  id: string;
  direction: 'INBOUND' | 'OUTBOUND';
  channel: 'WHATSAPP' | 'SIMULATOR' | 'WEB';
  body: string;
  imageUrl: string | null;
  scanId: string | null;
  createdAt: string;
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  tag: string;
  createdAt: string;
}

export interface Broadcast {
  id: string;
  scanId: string | null;
  message: string;
  recipientCount: number;
  sentCount: number;
  status: BroadcastStatus;
  createdAt: string;
  completedAt: string | null;
}

export interface BroadcastLink {
  customerId: string;
  name: string;
  phone: string;
  tag: string;
  waUrl: string;
}

export interface DailySummary {
  date: string;
  totalScans: number;
  completedScans: number;
  buyCount: number;
  skipCount: number;
  estimatedRevenue: number;
  estimatedProfit: number;
  soldCount: number;
  realisedRevenue: number;
  realisedProfit: number;
  topCategory: string | null;
}

export interface Dashboard {
  user: { phone: string; name: string | null; memberSince: string; reportOptIn: boolean } | null;
  totals: {
    totalScans: number;
    completedScans: number;
    buyCount: number;
    skipCount: number;
    avgMarginPct: number;
    potentialRevenue: number;
    potentialProfit: number;
    soldCount: number;
    soldRevenue: number;
    realisedProfit: number;
    udhaarCount: number;
    pendingUdhaar: number;
  } | null;
  today: DailySummary | null;
  trend: { date: string; scans: number; estimatedProfit: number }[];
  categories: { category: string; count: number; estimatedProfit: number }[];
  recentScans: Scan[];
}

export interface Health {
  status: 'ok' | 'degraded';
  checks: {
    database: { status: string };
    redis: { status: string };
    gemini: { status: string; model: string };
    whatsapp: { status: string };
  };
}
