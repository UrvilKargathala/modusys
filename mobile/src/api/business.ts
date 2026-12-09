import { api } from './client';

export type QuoteSummary = {
  id: string;
  quoteNumber: string;
  revision: number;
  date: string;
  status: string;
  customerId: string | null;
  customerName: string;
  amount: number;
  updatedAt: string;
};

export type DateRange = { from: string; to: string };
export type TrendStep = 'day' | 'month' | 'year';

export type Dashboard = {
  range: DateRange;
  granularity: TrendStep;
  hero: { quotesToday: number; quotesThisMonth: number; revenueThisMonth: number };
  kpis: { totalQuotes: number; totalRevenue: number; totalRevenueDeltaPct: number; conversionRatePct: number; overdueTasks: number };
  quoteTrends: { label: string; quotes: number; revenue: number }[];
  statusDistribution: { status: string; count: number }[];
  revenueByMonth: { label: string; revenue: number }[];
  pipelineByStage: Record<string, number>;
  customerCount: number;
  topCustomers: { name: string; revenue: number }[];
  customerAcquisition: { label: string; count: number }[];
  teamPerformance: { name: string; quotes: number; revenue: number }[];
  staleQuotes: { id: string; quoteNumber: string; customerName: string; daysIdle: number }[];
  recentQuotes: QuoteSummary[];
  upcomingBirthdays: { id: string; name: string; role: 'Customer' | 'Architect'; mobile: string; date: string; daysAway: number }[];
};

export type HomeSummary = {
  quotesThisMonth: number;
  revenueThisMonth: number;
  revenueDeltaPct: number;
  confirmedThisMonth: number;
  overdueTasks: number;
  recentQuotes: QuoteSummary[];
};

export const listCustomerQuotes = (customerId: string) =>
  api<QuoteSummary[]>(`/api/mobile/quotes?customerId=${encodeURIComponent(customerId)}`);
export const getDashboard = (range: DateRange, step: TrendStep) =>
  api<Dashboard>(`/api/mobile/dashboard?from=${range.from}&to=${range.to}&granularity=${step}`);
export const getHomeSummary = () => api<HomeSummary>('/api/mobile/home');
