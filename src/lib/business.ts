export const DEFAULT_DAILY_RATE = 90; // diária padrão (R$ 90)
export const HELPER_DAILY_RATE = 10; // referência padrão, editável por dia

// Mantido para compatibilidade com código existente
export const ROUTE_MIN_VALUE = DEFAULT_DAILY_RATE;

export const EXPENSE_CATEGORIES = [
  'combustivel',
  'manutencao',
  'alimentacao',
  'outros',
] as const;

export const CATEGORY_LABELS: Record<string, string> = {
  combustivel: 'Combustível',
  manutencao: 'Manutenção',
  alimentacao: 'Alimentação',
  outros: 'Outros',
};

export function formatBRL(value: number): string {
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export function formatDateBR(iso: string): string {
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

export function todayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export interface FortnightPeriod {
  key: string;
  startISO: string;
  endISO: string;
  payDateISO: string;
  rangeLabel: string;
}

function pad2(n: number) {
  return String(n).padStart(2, '0');
}

function mkISO(y: number, m: number, d: number) {
  return `${y}-${pad2(m)}-${pad2(d)}`;
}

function daysInMonth(y: number, m: number) {
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

// Quinzenas de fechamento: 11–25 (recebe dia 30) e 26–10 (recebe dia 15)
export function fortnightsForMonth(ym: string): FortnightPeriod[] {
  const [y, m] = ym.split('-').map(Number);
  const prevM = m === 1 ? 12 : m - 1;
  const prevY = m === 1 ? y - 1 : y;
  const nextM = m === 12 ? 1 : m + 1;
  const nextY = m === 12 ? y + 1 : y;

  return [
    {
      // q0: 26 do mês anterior a 10 do mês atual → recebe dia 15 do mês atual
      key: `${ym}-q0`,
      startISO: mkISO(prevY, prevM, 26),
      endISO: mkISO(y, m, 10),
      payDateISO: mkISO(y, m, 15),
      rangeLabel: `26/${pad2(prevM)} – 10/${pad2(m)}`,
    },
    {
      // q1: 11 a 25 do mês atual → recebe dia 30 do mês atual
      key: `${ym}-q1`,
      startISO: mkISO(y, m, 11),
      endISO: mkISO(y, m, 25),
      payDateISO: mkISO(y, m, 30),
      rangeLabel: `11 – 25/${pad2(m)}`,
    },
    {
      // q2: 26 do mês atual a 10 do próximo mês → recebe dia 15 do próximo mês
      key: `${ym}-q2`,
      startISO: mkISO(y, m, 26),
      endISO: mkISO(nextY, nextM, 10),
      payDateISO: mkISO(nextY, nextM, 15),
      rangeLabel: `26/${pad2(m)} – 10/${pad2(nextM)}`,
    },
  ];
}

export function inFortnight(iso: string, p: FortnightPeriod) {
  return iso >= p.startISO && iso <= p.endISO;
}

export function daysUntil(iso: string): number {
  const [y, m, d] = iso.split('-').map(Number);
  const target = Date.UTC(y, m - 1, d);
  const now = new Date();
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((target - today) / 86400000);
}

// --- Pacotes e estimativa por histórico ---

export function successPercent(totalPackages: number, successful: number): number {
  if (!totalPackages || totalPackages <= 0) return 0;
  return Math.round((successful / totalPackages) * 100);
}

export interface HistoryBucket {
  minPercent: number;
  maxPercent: number;
  count: number;
  avgEarning: number;
}

// Agrupa dias com pacotes registrados em faixas de 1% e tira a média do valor
export function buildHistoryBuckets(workDays: { total_packages: number; successful_deliveries: number; my_earning: number }[]): HistoryBucket[] {
  const groups = new Map<number, { sum: number; count: number }>();
  for (const d of workDays) {
    if (!d.total_packages || d.total_packages <= 0) continue;
    const pct = successPercent(d.total_packages, d.successful_deliveries);
    const g = groups.get(pct) ?? { sum: 0, count: 0 };
    g.sum += Number(d.my_earning);
    g.count += 1;
    groups.set(pct, g);
  }
  return [...groups.entries()]
    .map(([pct, { sum, count }]) => ({
      minPercent: pct,
      maxPercent: pct,
      count,
      avgEarning: sum / count,
    }))
    .sort((a, b) => b.minPercent - a.minPercent);
}

export interface EstimateResult {
  percent: number;
  estimated: number | null;
  message: string;
  tier: 'excellent' | 'good' | 'fair' | 'poor' | 'unknown';
  tierLabel: string;
  tierColor: string;
  dailyRate: number;
}

// Tabela de estimativa baseada na diária inserida (ex: R$ 90)
export function getEstimateTiers(): { min: number; max: number; multiplier: number; label: string; color: string }[] {
  return [
    { min: 95, max: 100, multiplier: 1.00, label: 'Diária cheia', color: 'bg-emerald-100 text-emerald-700 border-emerald-200' },
    { min: 93, max: 94, multiplier: 0.86, label: 'R$ 77-78', color: 'bg-amber-100 text-amber-700 border-amber-200' },
    { min: 91, max: 92, multiplier: 0.82, label: 'R$ 73-74', color: 'bg-orange-100 text-orange-700 border-orange-200' },
    { min: 0, max: 90, multiplier: 0, label: 'Sem previsão', color: 'bg-slate-100 text-slate-600 border-slate-200' },
  ];
}

export function estimateForDay(
  totalPackages: number,
  successful: number,
  buckets: HistoryBucket[],
  dailyRate: number = DEFAULT_DAILY_RATE
): EstimateResult {
  const percent = successPercent(totalPackages, successful);
  const tiers = getEstimateTiers();

  if (!totalPackages || totalPackages <= 0) {
    return {
      percent: 0,
      estimated: null,
      message: 'Informe os pacotes da rota para ver a estimativa',
      tier: 'unknown',
      tierLabel: '—',
      tierColor: 'bg-slate-100 text-slate-600 border-slate-200',
      dailyRate
    };
  }

  // Encontra o tier correspondente
  const tier = tiers.find(t => percent >= t.min && percent <= t.max);

  if (!tier || tier.multiplier === 0) {
    return {
      percent,
      estimated: null,
      message: `Com ${percent}% de sucesso, não há dados para prever o valor`,
      tier: 'poor',
      tierLabel: 'Sem previsão',
      tierColor: 'bg-slate-100 text-slate-600 border-slate-200',
      dailyRate
    };
  }

  const estimated = Math.round(dailyRate * tier.multiplier);
  const historyNear = buckets.filter((b) => Math.abs(b.minPercent - percent) <= 2);
  let message = `Com ${percent}% de sucesso, espera-se cerca de ${formatBRL(estimated)}`;

  if (historyNear.length > 0) {
    const avg = historyNear.reduce((s, b) => s + b.avgEarning * b.count, 0) / historyNear.reduce((s, b) => s + b.count, 0);
    message += ` (histórico: ~${formatBRL(Math.round(avg))})`;
  }

  let tierType: EstimateResult['tier'] = 'fair';
  if (percent >= 95) tierType = 'excellent';
  else if (percent >= 93) tierType = 'good';
  else if (percent >= 91) tierType = 'fair';
  else tierType = 'poor';

  return {
    percent,
    estimated,
    message,
    tier: tierType,
    tierLabel: tier.label,
    tierColor: tier.color,
    dailyRate
  };
}

// Status de pagamento da quinzena
export type FortnightPaymentStatus = 'paga' | 'pendente' | 'nao_paga';

export interface FortnightPaymentInfo {
  periodKey: string;
  status: FortnightPaymentStatus;
  paidDate?: string;
  notes?: string;
}

// Chave do localStorage para persistir status de pagamento das quinzenas
const FORTNIGHT_PAYMENT_STORAGE_KEY = 'fortnight_payment_status';

function getStoredFortnightPayments(): FortnightPaymentInfo[] {
  try {
    const stored = localStorage.getItem(FORTNIGHT_PAYMENT_STORAGE_KEY);
    return stored ? JSON.parse(stored) : [];
  } catch {
    return [];
  }
}

function saveFortnightPayments(payments: FortnightPaymentInfo[]): void {
  try {
    localStorage.setItem(FORTNIGHT_PAYMENT_STORAGE_KEY, JSON.stringify(payments));
  } catch {
    // Silencioso
  }
}

export function getFortnightPaymentStatus(periodKey: string): FortnightPaymentStatus {
  const payments = getStoredFortnightPayments();
  const found = payments.find(p => p.periodKey === periodKey);
  return found?.status || 'pendente';
}

export function setFortnightPaymentStatus(periodKey: string, status: FortnightPaymentStatus, notes?: string): void {
  const payments = getStoredFortnightPayments();
  const existingIndex = payments.findIndex(p => p.periodKey === periodKey);
  const paymentInfo: FortnightPaymentInfo = {
    periodKey,
    status,
    paidDate: status === 'paga' ? new Date().toISOString().split('T')[0] : undefined,
    notes,
  };
  if (existingIndex >= 0) {
    payments[existingIndex] = paymentInfo;
  } else {
    payments.push(paymentInfo);
  }
  saveFortnightPayments(payments);
}

export function getAllFortnightPayments(): FortnightPaymentInfo[] {
  return getStoredFortnightPayments();
}

// Calcula previsão de quinzena baseada nas rotas registradas
export interface FortnightProjection {
  routesAtFullRate: number;
  routesBelowTarget: number;
  estimatedTotal: number;
  breakdown: { percent: number; count: number; estimated: number }[];
}

export function projectFortnight(
  workDays: { total_packages: number; successful_deliveries: number; my_earning: number }[],
  dailyRate: number = DEFAULT_DAILY_RATE
): FortnightProjection {
  const tiers = getEstimateTiers();
  const withPackages = workDays.filter(d => d.total_packages > 0);

  const breakdown = tiers.slice(0, -1).map(t => {
    const count = withPackages.filter(d => {
      const pct = successPercent(d.total_packages, d.successful_deliveries);
      return pct >= t.min && pct <= t.max;
    }).length;
    return {
      percent: t.min,
      count,
      estimated: count * Math.round(dailyRate * t.multiplier)
    };
  });

  const routesAtFullRate = breakdown.find(b => b.percent === 95)?.count || 0;
  const routesBelowTarget = withPackages.length - routesAtFullRate;
  const estimatedTotal = breakdown.reduce((sum, b) => sum + b.estimated, 0);

  return { routesAtFullRate, routesBelowTarget, estimatedTotal, breakdown };
}
