import { useCallback, useEffect, useState } from 'react';
import { supabase, type WorkDay, type Expense, type HelperPayment, pingKeepalive } from './supabase';

export interface MonthStats {
  daysWorked: number;
  routes90: number;
  routes100: number;
  totalGross: number;
  helperDays: number;
  helperOwed: number;
  helperPaidTotal: number;
  helperBalance: number;
  extraIncome: number;
  expensesTotal: number;
  netProfit: number;
  avgPercent: number;
}

function monthKey(iso: string) {
  return iso.slice(0, 7);
}

export function computeStats(
  workDays: WorkDay[],
  expenses: Expense[],
  helperPayments: HelperPayment[],
  month: string
): MonthStats {
  const wd = workDays.filter((d) => monthKey(d.work_date) === month);
  const ex = expenses.filter((d) => monthKey(d.expense_date) === month);
  const hp = helperPayments.filter((d) => monthKey(d.payment_date) === month);

  const daysWorked = wd.length;
  const routes90 = wd.filter((d) => Number(d.my_earning) === 100).length;
  const routes100 = wd.filter((d) => Number(d.my_earning) > 100).length;
  const totalGross = wd.reduce((sum, d) => sum + Number(d.my_earning), 0);

  const helperDays = wd.filter((d) => d.with_helper).length;
  const helperOwed = wd.reduce(
    (sum, d) => sum + (d.with_helper ? Number(d.helper_amount) : 0),
    0
  );
  const helperPaidTotal = hp.reduce((sum, p) => sum + Number(p.amount), 0);
  const helperBalance = helperOwed - helperPaidTotal;

  const extraIncome = ex
    .filter((e) => e.kind === 'receita')
    .reduce((sum, e) => sum + Number(e.amount), 0);
  const expensesTotal = ex
    .filter((e) => e.kind === 'despesa')
    .reduce((sum, e) => sum + Number(e.amount), 0);
  const netProfit = totalGross + extraIncome - helperOwed - expensesTotal;

  const avgPercent = daysWorked
    ? Math.round(wd.reduce((sum, d) => sum + Number(d.my_earning), 0) / daysWorked)
    : 0;

  return {
    daysWorked,
    routes90,
    routes100,
    totalGross,
    helperDays,
    helperOwed,
    helperPaidTotal,
    helperBalance,
    extraIncome,
    expensesTotal,
    netProfit,
    avgPercent,
  };
}

export function useRouteData() {
  const [workDays, setWorkDays] = useState<WorkDay[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [helperPayments, setHelperPayments] = useState<HelperPayment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchAll = useCallback(async () => {
    setError(null);
    const [wd, ex, hp] = await Promise.all([
      supabase.from('work_days').select('*').order('work_date', { ascending: false }),
      supabase.from('expenses').select('*').order('expense_date', { ascending: false }),
      supabase.from('helper_payments').select('*').order('payment_date', { ascending: false }),
    ]);
    if (wd.error || ex.error || hp.error) {
      setError('Não foi possível carregar os dados.');
      setLoading(false);
      return;
    }
    setWorkDays((wd.data as WorkDay[]) ?? []);
    setExpenses((ex.data as Expense[]) ?? []);
    setHelperPayments((hp.data as HelperPayment[]) ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  return { workDays, expenses, helperPayments, loading, error, refetch: fetchAll };
}

export async function pingKeepaliveLoop() {
  try {
    await pingKeepalive();
  } catch {
    // silencioso
  }
}

export function startKeepalive() {
  pingKeepaliveLoop();
  const interval = setInterval(pingKeepaliveLoop, 5 * 60 * 1000);
  return () => clearInterval(interval);
}
