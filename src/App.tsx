import { useEffect, useMemo, useState } from 'react';
import {
  Truck,
  DollarSign,
  Users,
  Receipt,
  Plus,
  Trash2,
  CheckCircle2,
  Circle,
  RefreshCw,
  Loader2,
  ChevronLeft,
  ChevronRight,
  TrendingUp,
  CalendarDays,
  CalendarRange,
  Pencil,
  X,
  Wallet,
  Calculator,
  Target,
  AlertCircle,
  Download,
} from 'lucide-react';
import { supabase, type WorkDay, type Expense, type HelperPayment } from '@/lib/supabase';
import { computeStats, useRouteData, startKeepalive, type MonthStats } from '@/lib/data';
import {
  formatBRL,
  formatDateBR,
  todayISO,
  CATEGORY_LABELS,
  HELPER_DAILY_RATE,
  DEFAULT_DAILY_RATE,
  fortnightsForMonth,
  inFortnight,
  daysUntil,
  successPercent,
  estimateForDay,
  buildHistoryBuckets,
  projectFortnight,
  getEstimateTiers,
  type HistoryBucket,
  getFortnightPaymentStatus,
  setFortnightPaymentStatus,
  getAllFortnightPayments,
  type FortnightPaymentInfo,
  type FortnightPaymentStatus,
} from '@/lib/business';

type Tab = 'dias' | 'quinzenas' | 'financeiro' | 'ajudante' | 'calculadora';

const MONTH_NAMES = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
];

function monthLabel(ym: string) {
  const [y, m] = ym.split('-');
  return `${MONTH_NAMES[Number(m) - 1]} ${y}`;
}

function shiftMonth(ym: string, delta: number) {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

function StatCard({
  label,
  value,
  icon,
  tone,
}: {
  label: string;
  value: string;
  icon: React.ReactNode;
  tone: string;
}) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm">
      <div className="flex items-center gap-3">
        <div className={`p-2 rounded-xl ${tone}`}>{icon}</div>
        <span className="text-sm text-slate-500 font-medium">{label}</span>
      </div>
      <p className="mt-3 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">{value}</p>
    </div>
  );
}

function SummaryCards({ stats }: { stats: MonthStats }) {
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
      <StatCard
        label="Receita bruta"
        value={formatBRL(stats.totalGross)}
        icon={<TrendingUp className="h-5 w-5 text-emerald-600" />}
        tone="bg-emerald-100"
      />
      <StatCard
        label="Ajudante (saldo)"
        value={formatBRL(stats.helperBalance)}
        icon={<Users className="h-5 w-5 text-amber-600" />}
        tone="bg-amber-100"
      />
      <StatCard
        label="Despesas"
        value={formatBRL(stats.expensesTotal)}
        icon={<Receipt className="h-5 w-5 text-rose-600" />}
        tone="bg-rose-100"
      />
      <StatCard
        label="Lucro líquido"
        value={formatBRL(stats.netProfit)}
        icon={<DollarSign className="h-5 w-5 text-sky-600" />}
        tone="bg-sky-100"
      />
    </div>
  );
}

function MonthNav({ month, onChange }: { month: string; onChange: (m: string) => void }) {
  const current = todayISO().slice(0, 7);
  return (
    <div className="flex items-center justify-between gap-2 bg-white rounded-2xl border border-slate-200 px-3 py-2 shadow-sm">
      <button
        onClick={() => onChange(shiftMonth(month, -1))}
        className="p-2 rounded-xl hover:bg-slate-100 text-slate-600 transition-colors"
        aria-label="Mês anterior"
      >
        <ChevronLeft className="h-5 w-5" />
      </button>
      <div className="text-center">
        <p className="font-semibold text-slate-900">{monthLabel(month)}</p>
        {month !== current && (
          <button
            onClick={() => onChange(current)}
            className="text-xs text-sky-600 hover:text-sky-700 font-medium"
          >
            voltar ao mês atual
          </button>
        )}
      </div>
      <button
        onClick={() => onChange(shiftMonth(month, 1))}
        className="p-2 rounded-xl hover:bg-slate-100 text-slate-600 transition-colors"
        aria-label="Próximo mês"
      >
        <ChevronRight className="h-5 w-5" />
      </button>
    </div>
  );
}

function ValueBadge({ value }: { value: number }) {
  const tone =
    value > DEFAULT_DAILY_RATE
      ? 'bg-emerald-100 text-emerald-700 border-emerald-200'
      : value === DEFAULT_DAILY_RATE
        ? 'bg-sky-100 text-sky-700 border-sky-200'
        : 'bg-slate-100 text-slate-600 border-slate-200';
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${tone}`}>
      {formatBRL(value)}
    </span>
  );
}

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center">
      <div className="absolute inset-0 bg-slate-900/50" onClick={onClose} />
      <div className="relative bg-white w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl shadow-xl max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 bg-white flex items-center justify-between px-5 py-4 border-b border-slate-200">
          <h2 className="font-semibold">{title}</h2>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 transition-colors"
            aria-label="Fechar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="p-5 space-y-4">{children}</div>
      </div>
    </div>
  );
}

const inputCls =
  'mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-sky-500';

function HelpToggle({
  value,
  onChange,
}: {
  value: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div>
      <span className="text-sm text-slate-600 font-medium">Com ajuda do ajudante?</span>
      <div className="mt-2 flex gap-2">
        <button
          type="button"
          onClick={() => onChange(true)}
          className={`flex-1 px-3 py-2 rounded-xl text-sm font-medium border transition-colors ${
            value
              ? 'bg-amber-500 text-white border-amber-500 shadow-sm'
              : 'bg-white text-slate-600 border-slate-300 hover:border-amber-400'
          }`}
        >
          Sim
        </button>
        <button
          type="button"
          onClick={() => onChange(false)}
          className={`flex-1 px-3 py-2 rounded-xl text-sm font-medium border transition-colors ${
            !value
              ? 'bg-sky-600 text-white border-sky-600 shadow-sm'
              : 'bg-white text-slate-600 border-slate-300 hover:border-sky-400'
          }`}
        >
          Não
        </button>
      </div>
    </div>
  );
}

function CalculatorSection({ dailyRate: defaultDailyRate }: { dailyRate: number }) {
  const [totalPackages, setTotalPackages] = useState(183);
  const [targetPercent, setTargetPercent] = useState(95);
  const [dailyRate, setDailyRate] = useState(defaultDailyRate);

  // Cálculo exato: para ter >= 95%, preciso de ceil(totalPackages * 0.95) sucessos
  const minSuccessful = Math.ceil(totalPackages * (targetPercent / 100));
  const maxFailures = totalPackages - minSuccessful;
  const actualPercent = totalPackages > 0 ? ((minSuccessful / totalPackages) * 100).toFixed(2) : '0.00';
  const nextThresholdPercent = targetPercent === 95 ? 93 : 91;
  const nextThresholdSuccessful = Math.ceil(totalPackages * (nextThresholdPercent / 100));
  const nextThresholdFailures = totalPackages - nextThresholdSuccessful;
  const valueAtTarget = Math.round(dailyRate * (targetPercent >= 95 ? 1.00 : targetPercent >= 93 ? 0.86 : targetPercent >= 91 ? 0.82 : 0));
  const valueAtNext = Math.round(dailyRate * (nextThresholdPercent >= 95 ? 1.00 : nextThresholdPercent >= 93 ? 0.86 : nextThresholdPercent >= 91 ? 0.82 : 0));
  const loss = valueAtTarget - valueAtNext;

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-sky-100 rounded-xl">
            <Calculator className="h-5 w-5 text-sky-600" />
          </div>
          <div>
            <h2 className="font-semibold">Calculadora de Meta (≥95%)</h2>
            <p className="text-sm text-slate-500 mt-0.5">
              Calcule exatamente quantas entregas precisa para bater a meta e receber a diária integral.
            </p>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <label className="block">
            <span className="text-sm text-slate-600 font-medium">Valor da diária atual (R$)</span>
            <input
              type="number"
              min="0"
              step="0.01"
              value={dailyRate}
              onChange={(e) => setDailyRate(Math.max(0, Number(e.target.value) || 0))}
              placeholder="ex.: 90,00"
              className={inputCls}
            />
          </label>
          <label className="block">
            <span className="text-sm text-slate-600 font-medium">Total de pacotes da rota</span>
            <input
              type="number"
              min="1"
              value={totalPackages}
              onChange={(e) => setTotalPackages(Math.max(1, Number(e.target.value) || 1))}
              className={inputCls}
            />
          </label>
          <label className="block">
            <span className="text-sm text-slate-600 font-medium">Meta de sucesso (%)</span>
            <select value={targetPercent} onChange={(e) => setTargetPercent(Number(e.target.value))} className={inputCls}>
              <option value={95}>95% (Diária cheia)</option>
              <option value={93}>93-94% (≈86%)</option>
              <option value={91}>91-92% (≈82%)</option>
            </select>
          </label>
        </div>

        <div className="bg-emerald-50 rounded-xl border border-emerald-200 p-4">
          <h3 className="font-semibold text-emerald-800 flex items-center gap-2">
            <Target className="h-5 w-5" />
            Para bater {targetPercent}% com {totalPackages} pacotes:
          </h3>
          <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
            <div className="bg-white rounded-lg p-3 border border-emerald-200">
              <p className="text-3xl font-bold text-emerald-700">{minSuccessful}</p>
              <p className="text-xs text-slate-500 mt-1">Entregas mÃ­nimas (sucessos)</p>
            </div>
            <div className="bg-white rounded-lg p-3 border border-rose-200">
              <p className="text-3xl font-bold text-rose-700">{maxFailures}</p>
              <p className="text-xs text-slate-500 mt-1">Máximo de insucessos permitidos</p>
            </div>
            <div className="bg-white rounded-lg p-3 border border-sky-200">
              <p className="text-3xl font-bold text-sky-700">{actualPercent}%</p>
              <p className="text-xs text-slate-500 mt-1">Percentual real atingido</p>
            </div>
            <div className="bg-white rounded-lg p-3 border border-amber-200">
              <p className="text-3xl font-bold text-amber-700">{formatBRL(valueAtTarget)}</p>
              <p className="text-xs text-slate-500 mt-1">Valor estimado a receber</p>
            </div>
          </div>
        </div>

        <div className="bg-amber-50 rounded-xl border border-amber-200 p-4">
          <h3 className="font-semibold text-amber-800 flex items-center gap-2">
            <AlertCircle className="h-5 w-5" />
            Se ficar em {nextThresholdPercent}% (próxima faixa):
          </h3>
          <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
            <div className="bg-white rounded-lg p-3 border border-emerald-200">
              <p className="text-2xl font-bold text-emerald-700">{nextThresholdSuccessful}</p>
              <p className="text-xs text-slate-500 mt-1">Entregas mÃ­nimas</p>
            </div>
            <div className="bg-white rounded-lg p-3 border border-rose-200">
              <p className="text-2xl font-bold text-rose-700">{nextThresholdFailures}</p>
              <p className="text-xs text-slate-500 mt-1">Insucessos permitidos</p>
            </div>
            <div className="bg-white rounded-lg p-3 border border-sky-200">
              <p className="text-2xl font-bold text-sky-700">{formatBRL(valueAtNext)}</p>
              <p className="text-xs text-slate-500 mt-1">Valor estimado</p>
            </div>
            <div className="bg-white rounded-lg p-3 border border-rose-300">
              <p className="text-2xl font-bold text-rose-700">-{formatBRL(loss)}</p>
              <p className="text-xs text-slate-500 mt-1">Perda vs meta {targetPercent}%</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const [tab, setTab] = useState<Tab>('dias');
  const [month, setMonth] = useState(todayISO().slice(0, 7));
  const [busy, setBusy] = useState(false);
  const [editingDay, setEditingDay] = useState<WorkDay | null>(null);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [editingPayment, setEditingPayment] = useState<HelperPayment | null>(null);
  const { workDays, expenses, helperPayments, loading, error, refetch } = useRouteData();

  useEffect(() => startKeepalive(), []);

  const stats = useMemo(
    () => computeStats(workDays, expenses, helperPayments, month),
    [workDays, expenses, helperPayments, month]
  );

  const monthDays = useMemo(
    () => workDays.filter((d) => d.work_date.startsWith(month)),
    [workDays, month]
  );
  const monthExpenses = useMemo(
    () => expenses.filter((e) => e.expense_date.startsWith(month)),
    [expenses, month]
  );
  const monthHelperPayments = useMemo(
    () => helperPayments.filter((p) => p.payment_date.startsWith(month)),
    [helperPayments, month]
  );
  const historyBuckets = useMemo(() => buildHistoryBuckets(workDays), [workDays]);

  async function addWorkDay(
    date: string,
    routeNumber: string,
    myEarning: number,
    withHelper: boolean,
    helperAmount: number,
    notes: string,
    totalPackages: number,
    successful: number,
    totalKm: number,
    excessKm: number
  ) {
    setBusy(true);
    await supabase
      .from('work_days')
      .upsert(
        {
          work_date: date,
          route_number: routeNumber || null,
          my_earning: myEarning,
          with_helper: withHelper,
          helper_amount: withHelper ? helperAmount : 0,
          total_packages: totalPackages,
          successful_deliveries: successful,
          total_km: totalKm,
          excess_km: excessKm,
          notes: notes || null,
        },
        { onConflict: 'work_date' }
      );
    await refetch();
    setBusy(false);
  }

  async function updateWorkDay(
    day: WorkDay,
    date: string,
    routeNumber: string,
    myEarning: number,
    withHelper: boolean,
    helperAmount: number,
    notes: string,
    totalPackages: number,
    successful: number,
    totalKm: number,
    excessKm: number
  ) {
    setBusy(true);
    await supabase
      .from('work_days')
      .update({
        work_date: date,
        route_number: routeNumber || null,
        my_earning: myEarning,
        with_helper: withHelper,
        helper_amount: withHelper ? helperAmount : 0,
        total_packages: totalPackages,
        successful_deliveries: successful,
        total_km: totalKm,
        excess_km: excessKm,
        notes: notes || null,
      })
      .eq('id', day.id);
    await refetch();
    setBusy(false);
    setEditingDay(null);
  }

  async function toggleHelperPaid(day: WorkDay) {
    setBusy(true);
    await supabase.from('work_days').update({ helper_paid: !day.helper_paid }).eq('id', day.id);
    await refetch();
    setBusy(false);
  }

  async function deleteWorkDay(id: string) {
    setBusy(true);
    await supabase.from('work_days').delete().eq('id', id);
    await refetch();
    setBusy(false);
  }

  async function addExpense(
    date: string,
    description: string,
    amount: number,
    category: string,
    kind: 'despesa' | 'receita'
  ) {
    setBusy(true);
    await supabase.from('expenses').insert({ expense_date: date, description, amount, category, kind });
    await refetch();
    setBusy(false);
  }

  async function updateExpense(
    exp: Expense,
    date: string,
    description: string,
    amount: number,
    category: string,
    kind: 'despesa' | 'receita'
  ) {
    setBusy(true);
    await supabase
      .from('expenses')
      .update({ expense_date: date, description, amount, category, kind })
      .eq('id', exp.id);
    await refetch();
    setBusy(false);
    setEditingExpense(null);
  }

  async function deleteExpense(id: string) {
    setBusy(true);
    await supabase.from('expenses').delete().eq('id', id);
    await refetch();
    setBusy(false);
  }

  async function addHelperPayment(amount: number, notes: string) {
    setBusy(true);
    await supabase.from('helper_payments').insert({ amount, notes: notes || null });
    await refetch();
    setBusy(false);
  }

  async function updateHelperPayment(p: HelperPayment, amount: number, notes: string) {
    setBusy(true);
    await supabase.from('helper_payments').update({ amount, notes: notes || null }).eq('id', p.id);
    await refetch();
    setBusy(false);
    setEditingPayment(null);
  }

  async function deleteHelperPayment(id: string) {
    setBusy(true);
    await supabase.from('helper_payments').delete().eq('id', id);
    await refetch();
    setBusy(false);
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <Loader2 className="h-8 w-8 animate-spin text-sky-600" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-slate-50 px-4">
        <p className="text-rose-600 font-medium text-center">{error}</p>
        <button
          onClick={refetch}
          className="inline-flex items-center gap-2 bg-sky-600 text-white px-4 py-2 rounded-xl hover:bg-sky-700 transition-colors"
        >
          <RefreshCw className="h-4 w-4" /> Tentar novamente
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="bg-white border-b border-slate-200 sticky top-0 z-20">
        <div className="max-w-5xl mx-auto px-4 py-4 flex items-center gap-3">
          <div className="p-2 bg-sky-100 rounded-xl">
            <Truck className="h-6 w-6 text-sky-600" />
          </div>
          <div>
            <h1 className="text-lg font-bold leading-tight">Controle de Rotas</h1>
            <p className="text-xs text-slate-500">Entregas Mercado Livre — MEI</p>
          </div>
          <button
            onClick={refetch}
            className="ml-auto p-2 rounded-xl hover:bg-slate-100 text-slate-500 transition-colors"
            aria-label="Atualizar dados"
          >
            <RefreshCw className={`h-5 w-5 ${busy ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-6 space-y-6">
        <SummaryCards stats={stats} />

        <div className="grid grid-cols-3 gap-2 sm:gap-3 text-center">
          <div className="bg-white rounded-2xl border border-slate-200 p-3 shadow-sm">
            <p className="text-2xl font-bold text-slate-900">{stats.daysWorked}</p>
            <p className="text-xs text-slate-500 mt-1">dias trabalhados</p>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-3 shadow-sm">
            <p className="text-2xl font-bold text-emerald-600">{stats.routes100}</p>
            <p className="text-xs text-slate-500 mt-1">dias acima de R$100</p>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-3 shadow-sm">
            <p className="text-2xl font-bold text-sky-600">{stats.routes90}</p>
            <p className="text-xs text-slate-500 mt-1">dias a R$100</p>
          </div>
        </div>

        <MonthNav month={month} onChange={setMonth} />

        <div className="relative bg-white rounded-2xl border border-slate-200 p-1 shadow-sm">
          <div className="relative flex" role="tablist">
            {/* Animated indicator */}
            <div
              className="absolute inset-y-1 bg-sky-600 rounded-xl shadow-lg transition-all duration-300 ease-out z-0"
              style={{
                width: '33.33%',
                transform: `translateX(${tab === 'dias' ? '0%' :
                                    tab === 'quinzenas' ? '100%' :
                                    '200%'})`,
              }}
            />
            {(
              [
                ['dias', 'Dias', <CalendarDays className="h-4 w-4" />],
                ['quinzenas', 'Quinzenas', <CalendarRange className="h-4 w-4" />],
                ['calculadora', 'Calculadora', <Calculator className="h-4 w-4" />],
              ] as [Tab, string, React.ReactNode][]
            ).map(([key, label, icon]) => (
              <button
                key={key}
                onClick={() => setTab(key)}
                role="tab"
                aria-selected={tab === key}
                className={`relative z-10 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-sm font-medium transition-all duration-200 flex-1 min-w-0 ${
                  tab === key
                    ? 'text-white'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <span className="flex items-center gap-1.5">
                  {icon}
                  <span className="hidden sm:inline">{label}</span>
                </span>
              </button>
            ))}
          </div>
        </div>

        {tab === 'dias' && (
          <DaysSection
            days={monthDays}
            buckets={historyBuckets}
            busy={busy}
            onAdd={addWorkDay}
            onToggleHelper={toggleHelperPaid}
            onDelete={deleteWorkDay}
            onEdit={setEditingDay}
          />
        )}
        {tab === 'quinzenas' && (
          <FortnightSection
            workDays={workDays}
            expenses={expenses}
            month={month}
            onEditWorkDay={setEditingDay}
            onDeleteWorkDay={deleteWorkDay}
            onEditExpense={setEditingExpense}
            onDeleteExpense={deleteExpense}
          />
        )}
        {tab === 'financeiro' && (
          <FinanceSection
            expenses={monthExpenses}
            stats={stats}
            busy={busy}
            onAdd={addExpense}
            onDelete={deleteExpense}
            onEdit={setEditingExpense}
          />
        )}
        {tab === 'ajudante' && (
          <HelperSection
            payments={monthHelperPayments}
            stats={stats}
            month={month}
            busy={busy}
            onAdd={addHelperPayment}
            onDelete={deleteHelperPayment}
            onEdit={setEditingPayment}
          />
        )}
        {tab === 'calculadora' && (
          <CalculatorSection dailyRate={DEFAULT_DAILY_RATE} />
        )}
      </main>

      {editingDay && (
        <DayFormModal
          day={editingDay}
          buckets={historyBuckets}
          busy={busy}
          onClose={() => setEditingDay(null)}
          onSave={(date, routeNumber, myEarning, withHelper, helperAmount, notes, totalPackages, successful, totalKm, excessKm) =>
            updateWorkDay(
              editingDay,
              date,
              routeNumber,
              myEarning,
              withHelper,
              helperAmount,
              notes,
              totalPackages,
              successful,
              totalKm,
              excessKm
            )
          }
        />
      )}
      {editingExpense && (
        <EditExpenseModal
          expense={editingExpense}
          busy={busy}
          onClose={() => setEditingExpense(null)}
          onSave={(date, desc, amount, cat, kind) =>
            updateExpense(editingExpense, date, desc, amount, cat, kind)
          }
        />
      )}
      {editingPayment && (
        <EditPaymentModal
          payment={editingPayment}
          busy={busy}
          onClose={() => setEditingPayment(null)}
          onSave={(amount, notes) => updateHelperPayment(editingPayment, amount, notes)}
        />
      )}
    </div>
  );
}

function DayFormModal({
  day,
  buckets,
  busy,
  onClose,
  onSave,
}: {
  day?: WorkDay;
  buckets: HistoryBucket[];
  busy: boolean;
  onClose: () => void;
  onSave: (
    date: string,
    routeNumber: string,
    myEarning: number,
    withHelper: boolean,
    helperAmount: number,
    notes: string,
    totalPackages: number,
    successful: number,
    totalKm: number,
    excessKm: number
  ) => void;
}) {
  const [date, setDate] = useState(day?.work_date ?? todayISO());
  const [myEarning, setMyEarning] = useState(day ? String(day.my_earning) : String(DEFAULT_DAILY_RATE));
  const [withHelper, setWithHelper] = useState(day?.with_helper ?? true);
  const [helperAmount, setHelperAmount] = useState(
    day ? String(day.helper_amount) : String(HELPER_DAILY_RATE)
  );
  const [totalPackages, setTotalPackages] = useState(
    day && day.total_packages > 0 ? String(day.total_packages) : ''
  );
  const [successful, setSuccessful] = useState(
    day && day.total_packages > 0 ? String(day.successful_deliveries) : ''
  );
  const [notes, setNotes] = useState(day?.notes ?? '');

  const earningNum = Number(myEarning) || 0;
  const helperNum = withHelper ? Number(helperAmount) || 0 : 0;
  const dailyRateNum = earningNum; // usa o próprio valor do dia como referência
  const totalPk = Number(totalPackages) || 0;
  const successfulNum = Math.min(totalPk, Number(successful) || 0);
  const failedNum = Math.max(0, totalPk - successfulNum);
  const pct = successPercent(totalPk, successfulNum);
  const estimate = estimateForDay(totalPk, successfulNum, buckets, dailyRateNum);

  return (
    <Modal title={day ? 'Editar dia' : 'Registrar dia trabalhado'} onClose={onClose}>
      <label className="block">
        <span className="text-sm text-slate-600 font-medium">Data</span>
        <input
          type="date"
          value={date}
          max={day ? undefined : todayISO()}
          onChange={(e) => setDate(e.target.value)}
          className={inputCls}
        />
      </label>
      <label className="block">
        <span className="text-sm text-slate-600 font-medium">Diária de referência / Seu valor do dia (R$)</span>
        <input
          type="number"
          min="0"
          step="0.01"
          value={myEarning}
          onChange={(e) => setMyEarning(e.target.value)}
          placeholder="ex.: 90,00"
          className={inputCls}
        />
        <span className="text-xs text-slate-400 mt-1 block">
          Valor base para estimativa e valor real do dia (padrão R$ 90).
        </span>
      </label>
      <div className="grid grid-cols-3 gap-3">
        <label className="block">
          <span className="text-sm text-slate-600 font-medium">Pacotes</span>
          <input
            type="number"
            min="0"
            value={totalPackages}
            onChange={(e) => setTotalPackages(e.target.value)}
            placeholder="100"
            className={inputCls}
          />
        </label>
        <label className="block">
          <span className="text-sm text-slate-600 font-medium">Sucessos</span>
          <input
            type="number"
            min="0"
            max={totalPackages || undefined}
            value={successful}
            onChange={(e) => setSuccessful(e.target.value)}
            placeholder="95"
            className={inputCls}
          />
        </label>
        <div className="rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-center">
          <span className="text-xs text-slate-500">Insucessos</span>
          <p className="text-lg font-bold text-rose-600">{totalPk > 0 ? failedNum : '—'}</p>
        </div>
      </div>
      {totalPk > 0 && (
        <div className="rounded-xl border px-4 py-3 text-sm space-y-2">
          <div className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 ${estimate.tierColor}`}>
            <span className="font-medium">{estimate.tierLabel}</span>
            <span className="text-xs opacity-80">({pct}% de sucesso)</span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span>
              Com <strong>{pct}%</strong> de sucesso
            </span>
            <span className="font-bold whitespace-nowrap text-lg">
              {estimate.estimated != null ? `~ ${formatBRL(estimate.estimated)}` : 'sem previsão'}
            </span>
          </div>
          <p className="text-xs opacity-80">{estimate.message}</p>
          {estimate.estimated && estimate.estimated !== earningNum && (
            <p className="text-xs text-amber-600">
              ⚠ Valor digitado ({formatBRL(earningNum)}) difere da estimativa ({formatBRL(estimate.estimated)})
            </p>
          )}
        </div>
      )}
      <HelpToggle value={withHelper} onChange={setWithHelper} />
      {withHelper && (
        <label className="block">
          <span className="text-sm text-slate-600 font-medium">Valor do ajudante neste dia (R$)</span>
          <input
            type="number"
            min="0"
            step="0.01"
            value={helperAmount}
            onChange={(e) => setHelperAmount(e.target.value)}
            placeholder="ex.: 10,00"
            className={inputCls}
          />
          <span className="text-xs text-slate-400 mt-1 block">
            Padrão é R$10, mas você define o valor real desse dia.
          </span>
        </label>
      )}
      <div className="flex items-center justify-between bg-slate-50 rounded-xl px-4 py-3">
        <span className="text-sm text-slate-600">
          Você {formatBRL(earningNum)} · Ajudante {formatBRL(helperNum)}
        </span>
        <span className="font-bold">{formatBRL(earningNum - helperNum)}</span>
      </div>
      <label className="block">
        <span className="text-sm text-slate-600 font-medium">Observação (opcional)</span>
        <input
          type="text"
          value={notes}
          placeholder="ex.: carro emprestado, chuva"
          onChange={(e) => setNotes(e.target.value)}
          className={inputCls}
        />
      </label>
      <button
        disabled={busy || !date || earningNum < 0 || helperNum < 0}
        onClick={() =>
          onSave(
            date,
            '',
            earningNum,
            withHelper,
            helperNum,
            notes,
            totalPk,
            successfulNum,
            0,
            0
          )
        }
        className="w-full bg-sky-600 text-white font-semibold px-4 py-3 rounded-xl hover:bg-sky-700 disabled:opacity-50 transition-colors"
      >
        {day ? 'Salvar alterações' : 'Salvar dia'}
      </button>
    </Modal>
  );
}

function EditExpenseModal({
  expense,
  busy,
  onClose,
  onSave,
}: {
  expense: Expense;
  busy: boolean;
  onClose: () => void;
  onSave: (date: string, description: string, amount: number, category: string, kind: 'despesa' | 'receita') => void;
}) {
  const [date, setDate] = useState(expense.expense_date);
  const [description, setDescription] = useState(expense.description);
  const [amount, setAmount] = useState(String(expense.amount));
  const [category, setCategory] = useState(expense.category);
  const [kind, setKind] = useState<'despesa' | 'receita'>(expense.kind);

  return (
    <Modal title={kind === 'receita' ? 'Editar receita' : 'Editar despesa'} onClose={onClose}>
      <div>
        <span className="text-sm text-slate-600 font-medium">Tipo</span>
        <div className="mt-2 flex gap-2">
          <button
            type="button"
            onClick={() => setKind('despesa')}
            className={`flex-1 px-3 py-2 rounded-xl text-sm font-medium border transition-colors ${
              kind === 'despesa'
                ? 'bg-rose-600 text-white border-rose-600 shadow-sm'
                : 'bg-white text-slate-600 border-slate-300 hover:border-rose-400'
            }`}
          >
            Despesa (sai dinheiro)
          </button>
          <button
            type="button"
            onClick={() => setKind('receita')}
            className={`flex-1 px-3 py-2 rounded-xl text-sm font-medium border transition-colors ${
              kind === 'receita'
                ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                : 'bg-white text-slate-600 border-slate-300 hover:border-emerald-400'
            }`}
          >
            Saldo positivo (entra dinheiro)
          </button>
        </div>
      </div>
      <label className="block">
        <span className="text-sm text-slate-600 font-medium">Data</span>
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={inputCls} />
      </label>
      <label className="block">
        <span className="text-sm text-slate-600 font-medium">Descrição</span>
        <input
          type="text"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className={inputCls}
        />
      </label>
      <label className="block">
        <span className="text-sm text-slate-600 font-medium">Valor (R$)</span>
        <input
          type="number"
          min="0"
          step="0.01"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          className={inputCls}
        />
      </label>
      <div>
        <span className="text-sm text-slate-600 font-medium">Categoria</span>
        <div className="mt-2 flex flex-wrap gap-2">
          {Object.entries(CATEGORY_LABELS).map(([key, label]) => (
            <button
              key={key}
              onClick={() => setCategory(key)}
              className={`px-3 py-1.5 rounded-full text-sm font-medium border transition-colors ${
                category === key
                  ? 'bg-sky-600 text-white border-sky-600'
                  : 'bg-white text-slate-600 border-slate-300 hover:border-sky-400'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <button
        disabled={busy || !description || !amount || Number(amount) <= 0}
        onClick={() => onSave(date, description, Number(amount), category, kind)}
        className="w-full bg-sky-600 text-white font-semibold px-4 py-3 rounded-xl hover:bg-sky-700 disabled:opacity-50 transition-colors"
      >
        Salvar alterações
      </button>
    </Modal>
  );
}

function EditPaymentModal({
  payment,
  busy,
  onClose,
  onSave,
}: {
  payment: HelperPayment;
  busy: boolean;
  onClose: () => void;
  onSave: (amount: number, notes: string) => void;
}) {
  const [amount, setAmount] = useState(String(payment.amount));
  const [notes, setNotes] = useState(payment.notes ?? '');

  return (
    <Modal title="Editar pagamento" onClose={onClose}>
      <label className="block">
        <span className="text-sm text-slate-600 font-medium">Valor (R$)</span>
        <input
          type="number"
          min="0"
          step="0.01"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          className={inputCls}
        />
      </label>
      <label className="block">
        <span className="text-sm text-slate-600 font-medium">Observação (opcional)</span>
        <input type="text" value={notes} onChange={(e) => setNotes(e.target.value)} className={inputCls} />
      </label>
      <button
        disabled={busy || !amount || Number(amount) <= 0}
        onClick={() => onSave(Number(amount), notes)}
        className="w-full bg-sky-600 text-white font-semibold px-4 py-3 rounded-xl hover:bg-sky-700 disabled:opacity-50 transition-colors"
      >
        Salvar alterações
      </button>
    </Modal>
  );
}

function FortnightSection({
  workDays,
  expenses,
  month,
  onEditWorkDay,
  onDeleteWorkDay,
  onEditExpense,
  onDeleteExpense,
}: {
  workDays: WorkDay[];
  expenses: Expense[];
  month: string;
  onEditWorkDay: (day: WorkDay) => void;
  onDeleteWorkDay: (id: string) => void;
  onEditExpense: (expense: Expense) => void;
  onDeleteExpense: (id: string) => void;
}) {
  const periods = useMemo(() => fortnightsForMonth(month), [month]);
  const [expandedPeriod, setExpandedPeriod] = useState<string | null>(null);
  const [paymentStatuses, setPaymentStatuses] = useState<Record<string, FortnightPaymentStatus>>({});

  // Load payment statuses on mount
  useEffect(() => {
    const stored = getAllFortnightPayments();
    const statusMap: Record<string, FortnightPaymentStatus> = {};
    stored.forEach(p => { statusMap[p.periodKey] = p.status; });
    setPaymentStatuses(statusMap);
  }, [month]);

  const rows = periods.map((p) => {
    const days = workDays.filter((d) => inFortnight(d.work_date, p));
    const exs = expenses.filter((e) => inFortnight(e.expense_date, p));
    const gross = days.reduce((s, d) => s + Number(d.my_earning), 0);
    const helper = days.reduce(
      (s, d) => s + (d.with_helper ? Number(d.helper_amount) : 0),
      0
    );
    const extra = exs
      .filter((e) => e.kind === 'receita')
      .reduce((s, e) => s + Number(e.amount), 0);
    const exp = exs
      .filter((e) => e.kind === 'despesa')
      .reduce((s, e) => s + Number(e.amount), 0);
    const totalPackages = days.reduce((s, d) => s + Number(d.total_packages), 0);
    const successful = days.reduce((s, d) => s + Number(d.successful_deliveries), 0);
    const totalKm = days.reduce((s, d) => s + Number(d.total_km), 0);
    const excessKm = days.reduce((s, d) => s + Number(d.excess_km), 0);
    return {
      period: p,
      days,
      expenseItems: exs,
      daysWorked: days.length,
      helperDays: days.filter((d) => d.with_helper).length,
      gross,
      helper,
      extra,
      expenses: exp,
      totalPackages,
      successful,
      failures: Math.max(0, totalPackages - successful),
      totalKm,
      excessKm,
      successRate: totalPackages ? (successful / totalPackages) * 100 : 0,
      net: gross + extra - helper - exp,
    };
  });

  const handleStatusChange = (periodKey: string, newStatus: FortnightPaymentStatus) => {
    setPaymentStatuses(prev => ({ ...prev, [periodKey]: newStatus }));
    setFortnightPaymentStatus(periodKey, newStatus);
  };

  const handleExportSingleFortnight = (r: typeof rows[0]) => {
    const monthLabel = month.split('-').map((v, i) => i === 0 ? v : ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'][Number(v)-1]).join(' ');

    import('./calculator/pdfExport').then(({ exportSingleFortnightPDF }) => {
      exportSingleFortnightPDF({
        period: r.period,
        monthLabel,
        daysWorked: r.daysWorked,
        totalPackages: r.totalPackages,
        successful: r.successful,
        failures: r.failures,
        successRate: r.successRate,
        gross: r.gross,
        helper: r.helper,
        extraIncome: r.extra,
        expenses: r.expenses,
        net: r.net,
        kmTotal: r.totalKm,
        kmExcess: r.excessKm,
        paymentStatus: paymentStatuses[r.period.key] || 'pendente',
        workDays: r.days.map(d => ({
          id: d.id,
          work_date: d.work_date,
          route_number: d.route_number,
          total_packages: d.total_packages,
          successful_deliveries: d.successful_deliveries,
          my_earning: d.my_earning,
          total_km: d.total_km,
          excess_km: d.excess_km,
          with_helper: d.with_helper,
          helper_amount: d.helper_amount,
        })),
        expenseItems: r.expenseItems.map(e => ({
          id: e.id,
          expense_date: e.expense_date,
          description: e.description,
          category: e.category,
          kind: e.kind,
          amount: e.amount,
        })),
      });
    });
  };

  const handleExportPDF = () => {
    const monthLabel = month.split('-').map((v, i) => i === 0 ? v : ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'][Number(v)-1]).join(' ');

    const data = {
      month,
      monthLabel,
      periods: rows.map(r => ({
        period: r.period,
        daysWorked: r.daysWorked,
        totalPackages: r.totalPackages,
        successful: r.successful,
        failures: r.failures,
        successRate: r.successRate,
        gross: r.gross,
        helper: r.helper,
        extraIncome: r.extra,
        expenses: r.expenses,
        net: r.net,
        kmTotal: r.totalKm,
        kmExcess: r.excessKm,
        paymentStatus: paymentStatuses[r.period.key] || 'pendente',
      })),
      totals: {
        daysWorked: rows.reduce((s, r) => s + r.daysWorked, 0),
        totalPackages: rows.reduce((s, r) => s + r.totalPackages, 0),
        successful: rows.reduce((s, r) => s + r.successful, 0),
        failures: rows.reduce((s, r) => s + r.failures, 0),
        gross: rows.reduce((s, r) => s + r.gross, 0),
        helper: rows.reduce((s, r) => s + r.helper, 0),
        extraIncome: rows.reduce((s, r) => s + r.extra, 0),
        expenses: rows.reduce((s, r) => s + r.expenses, 0),
        net: rows.reduce((s, r) => s + r.net, 0),
      },
    };

    // Dynamic import to avoid SSR issues
    import('./calculator/pdfExport').then(({ exportFortnightReportPDF }) => {
      exportFortnightReportPDF(data);
    });
  };

  const statusColors: Record<FortnightPaymentStatus, string> = {
    paga: 'bg-emerald-100 text-emerald-700 border-emerald-200',
    pendente: 'bg-amber-100 text-amber-700 border-amber-200',
    nao_paga: 'bg-rose-100 text-rose-700 border-rose-200',
  };

  const statusLabels: Record<FortnightPaymentStatus, string> = {
    paga: 'Paga',
    pendente: 'Pendente',
    nao_paga: 'Não paga',
  };

  const statusIcons: Record<FortnightPaymentStatus, React.ReactNode> = {
    paga: <CheckCircle2 className="h-3.5 w-3.5" />,
    pendente: <Circle className="h-3.5 w-3.5" />,
    nao_paga: <X className="h-3.5 w-3.5" />,
  };

  return (

    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div className="flex items-start gap-3">
            <div className="p-2 bg-indigo-100 rounded-xl">
              <Wallet className="h-5 w-5 text-indigo-600" />
            </div>
            <div className="text-sm text-slate-600">
              <p className="font-semibold text-slate-900">Fechamento por quinzena</p>
              <p className="mt-1">Dias 11 ao 25: recebe no dia 30. Dias 26 ao 10: recebe no dia 15.</p>
            </div>
          </div>
          <button
            onClick={handleExportPDF}
            className="inline-flex items-center gap-2 bg-indigo-600 text-white px-4 py-2 rounded-xl hover:bg-indigo-700 transition-colors text-sm font-medium self-end"
            title="Exportar relatório em PDF"
          >
            <Download className="h-4 w-4" />
            <span className="hidden sm:inline">Exportar PDF</span>
          </button>
        </div>
      </div>

      {rows.map((r) => {
        const until = daysUntil(r.period.payDateISO);
        const payLabel =
          until < 0
            ? `pagamento foi há ${Math.abs(until)} dia${Math.abs(until) !== 1 ? 's' : ''}`
            : until === 0
              ? 'pagamento é hoje'
              : `recebe em ${until} dia${until !== 1 ? 's' : ''}`;
        const currentStatus = paymentStatuses[r.period.key] || 'pendente';

            return (
              <div key={r.period.key} className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="px-4 sm:px-5 py-3 border-b border-slate-200 flex items-center justify-between gap-2 flex-wrap">
                  <div>
                    <p className="font-semibold">Quinzena {r.period.rangeLabel}</p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Pagamento: {formatDateBR(r.period.payDateISO)} · {payLabel}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <select
                      value={currentStatus}
                      onChange={(e) => handleStatusChange(r.period.key, e.target.value as FortnightPaymentStatus)}
                      className={`text-xs font-semibold rounded-full px-2.5 py-1 border ${statusColors[currentStatus]}`}
                    >
                      <option value="paga">Paga</option>
                      <option value="pendente">Pendente</option>
                      <option value="nao_paga">Não paga</option>
                    </select>
                    <span
                      className={`text-xs font-semibold rounded-full px-2.5 py-1 ${
                        until < 0 ? 'bg-slate-100 text-slate-500' : 'bg-indigo-50 text-indigo-700'
                      }`}
                    >
                      {formatBRL(r.net)}
                    </span>
                    <button
                      onClick={() => handleExportSingleFortnight(r)}
                      className="p-2 rounded-xl hover:bg-slate-100 text-slate-500 transition-colors"
                      title="Exportar esta quinzena em PDF"
                    >
                      <Download className="h-4 w-4" />
                    </button>
                  </div>
                </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 divide-x divide-y sm:divide-y-0 divide-slate-100 text-center">
              <div className="p-3">
                <p className="text-xs text-slate-500">Rotas</p>
                <p className="font-bold mt-1">{r.daysWorked}</p>
              </div>
              <div className="p-3">
                <p className="text-xs text-slate-500">Pacotes</p>
                <p className="font-bold mt-1 text-slate-900">{r.totalPackages || '—'}</p>
              </div>
              <div className="p-3">
                <p className="text-xs text-slate-500">Sucesso</p>
                <p className="font-bold mt-1 text-emerald-600">{r.successful || '—'}</p>
                <p className="text-[11px] text-emerald-600">{r.totalPackages ? `${r.successRate.toFixed(2)}%` : ''}</p>
              </div>
              <div className="p-3">
                <p className="text-xs text-slate-500">Insucesso</p>
                <p className="font-bold mt-1 text-rose-600">{r.failures || '—'}</p>
              </div>
              <div className="p-3">
                <p className="text-xs text-slate-500">Bruto</p>
                <p className="font-bold mt-1 text-emerald-600">{formatBRL(r.gross)}</p>
              </div>
              <div className="p-3">
                <p className="text-xs text-slate-500">Ajudante</p>
                <p className="font-bold mt-1 text-amber-600">{formatBRL(r.helper)}</p>
              </div>
              <div className="p-3 bg-slate-50">
                <p className="text-xs text-slate-500">A receber</p>
                <p className="font-bold mt-1 text-sky-700">{formatBRL(r.net)}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setExpandedPeriod(expandedPeriod === r.period.key ? null : r.period.key)}
              className="w-full px-4 py-2.5 border-t border-slate-100 text-sm font-medium text-sky-700 hover:bg-sky-50 transition-colors"
            >
              {expandedPeriod === r.period.key ? 'Ocultar detalhes das rotas' : 'Ver detalhes das rotas'}
            </button>
            {expandedPeriod === r.period.key && (
              <div className="border-t border-slate-100">
                {/* Rotas */}
                <div className="p-4 bg-slate-50 border-b border-slate-100">
                  <h4 className="font-semibold text-slate-700 flex items-center gap-2">
                    <CalendarDays className="h-4 w-4" />
                    Rotas desta quinzena
                  </h4>
                </div>
                {r.days.length === 0 ? (
                  <p className="p-5 text-center text-sm text-slate-400">Nenhuma rota registrada nesta quinzena.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[720px] text-sm">
                      <thead className="bg-slate-50 text-xs text-slate-500 uppercase tracking-wide">
                        <tr>
                          <th className="text-left px-4 py-3 font-medium">Data</th>
                          <th className="text-left px-4 py-3 font-medium">Rota</th>
                          <th className="text-right px-4 py-3 font-medium">Pacotes</th>
                          <th className="text-right px-4 py-3 font-medium">Sucesso</th>
                          <th className="text-right px-4 py-3 font-medium">Valor</th>
                          <th className="text-center px-4 py-3 font-medium">Ações</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {r.days.map((d) => (
                          <tr key={d.id} className="hover:bg-slate-50">
                            <td className="px-4 py-3 font-medium">{formatDateBR(d.work_date)}</td>
                            <td className="px-4 py-3 text-slate-600">{d.route_number || '—'}</td>
                            <td className="px-4 py-3 text-right">{d.total_packages || '—'}</td>
                            <td className="px-4 py-3 text-right">
                              {d.total_packages ? (
                                <span className="text-emerald-600 font-medium">
                                  {d.successful_deliveries} ({successPercent(d.total_packages, d.successful_deliveries)}%)
                                </span>
                              ) : '—'}
                            </td>
                            <td className="px-4 py-3 text-right font-semibold">{formatBRL(Number(d.my_earning))}</td>
                            <td className="px-4 py-3 text-center">
                              <div className="flex items-center justify-center gap-1">
                                <button
                                  onClick={() => onEditWorkDay(d)}
                                  className="p-1.5 text-sky-600 hover:bg-sky-100 rounded transition-colors"
                                  title="Editar rota"
                                >
                                  <Pencil className="h-4 w-4" />
                                </button>
                                <button
                                  onClick={() => onDeleteWorkDay(d.id)}
                                  className="p-1.5 text-rose-600 hover:bg-rose-100 rounded transition-colors"
                                  title="Excluir rota"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {/* Despesas/Receitas */}
                <div className="p-4 bg-slate-50 border-t border-slate-100">
                  <h4 className="font-semibold text-slate-700 flex items-center gap-2">
                    <Receipt className="h-4 w-4" />
                    Despesas e Receitas
                  </h4>
                </div>
                {r.expenseItems.length === 0 ? (
                  <p className="p-5 text-center text-sm text-slate-400">Nenhuma despesa ou receita registrada nesta quinzena.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[720px] text-sm">
                      <thead className="bg-slate-50 text-xs text-slate-500 uppercase tracking-wide">
                        <tr>
                          <th className="text-left px-4 py-3 font-medium">Data</th>
                          <th className="text-left px-4 py-3 font-medium">Descrição</th>
                          <th className="text-left px-4 py-3 font-medium">Categoria</th>
                          <th className="text-center px-4 py-3 font-medium">Tipo</th>
                          <th className="text-right px-4 py-3 font-medium">Valor</th>
                          <th className="text-center px-4 py-3 font-medium">Ações</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {r.expenseItems.map((e: Expense) => (
                          <tr key={e.id} className="hover:bg-slate-50">
                            <td className="px-4 py-3 font-medium">{formatDateBR(e.expense_date)}</td>
                            <td className="px-4 py-3 text-slate-600">{e.description}</td>
                            <td className="px-4 py-3">
                              <span className="text-xs px-2 py-1 rounded-full bg-slate-100 text-slate-600">
                                {CATEGORY_LABELS[e.category] || e.category}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-center">
                              <span className={`text-xs font-medium px-2 py-1 rounded-full ${
                                e.kind === 'receita' ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'
                              }`}>
                                {e.kind === 'receita' ? '+' : 'âˆ’'} {e.kind}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-right font-semibold">
                              {e.kind === 'receita' ? '+' : 'âˆ’'}{formatBRL(Number(e.amount))}
                            </td>
                            <td className="px-4 py-3 text-center">
                              <div className="flex items-center justify-center gap-1">
                                <button
                                  onClick={() => onEditExpense(e)}
                                  className="p-1.5 text-sky-600 hover:bg-sky-100 rounded transition-colors"
                                  title="Editar despesa/receita"
                                >
                                  <Pencil className="h-4 w-4" />
                                </button>
                                <button
                                  onClick={() => onDeleteExpense(e.id)}
                                  className="p-1.5 text-rose-600 hover:bg-rose-100 rounded transition-colors"
                                  title="Excluir despesa/receita"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function DaysSection({
  days,
  buckets,
  busy,
  onAdd,
  onToggleHelper,
  onDelete,
  onEdit,
}: {
  days: WorkDay[];
  buckets: HistoryBucket[];
  busy: boolean;
  onAdd: (
    date: string,
    routeNumber: string,
    myEarning: number,
    withHelper: boolean,
    helperAmount: number,
    notes: string,
    totalPackages: number,
    successful: number,
    totalKm: number,
    excessKm: number
  ) => void;
  onToggleHelper: (d: WorkDay) => void;
  onDelete: (id: string) => void;
  onEdit: (d: WorkDay) => void;
}) {
  const [showForm, setShowForm] = useState(false);

  const withPackages = days.filter((d) => d.total_packages > 0);
  const monthPercent = withPackages.length
    ? Math.round(
        withPackages.reduce((s, d) => s + successPercent(d.total_packages, d.successful_deliveries), 0) /
          withPackages.length
      )
    : 0;
  const monthPackages = withPackages.reduce((s, d) => s + d.total_packages, 0);
  const monthSuccess = withPackages.reduce((s, d) => s + d.successful_deliveries, 0);

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-semibold">Dias trabalhados</h2>
            <p className="text-sm text-slate-500 mt-0.5">
              Registre cada dia com o valor real — muda conforme o carro.
            </p>
          </div>
          <button
            onClick={() => setShowForm(true)}
            disabled={busy}
            className="shrink-0 inline-flex items-center gap-2 bg-sky-600 text-white font-semibold px-4 py-2.5 rounded-xl hover:bg-sky-700 disabled:opacity-50 transition-colors"
          >
            <Plus className="h-4 w-4" /> <span className="hidden sm:inline">Registrar dia</span>
          </button>
        </div>
      </div>

      {withPackages.length > 0 && (
        <div className="grid grid-cols-3 gap-2 sm:gap-3 text-center">
          <div className="bg-white rounded-2xl border border-slate-200 p-3 shadow-sm">
            <p className="text-2xl font-bold text-sky-700">{monthPercent}%</p>
            <p className="text-xs text-slate-500 mt-1">sucesso médio</p>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-3 shadow-sm">
            <p className="text-2xl font-bold text-emerald-600">{monthSuccess}</p>
            <p className="text-xs text-slate-500 mt-1">entregas ok</p>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-3 shadow-sm">
            <p className="text-2xl font-bold text-rose-600">{monthPackages - monthSuccess}</p>
            <p className="text-xs text-slate-500 mt-1">insucessos</p>
          </div>
        </div>
      )}

      {buckets.length >= 2 && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm">
          <h2 className="font-semibold">O que esperar, pelo seu histórico</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Estimativa baseada nos dias que você registrou — não é regra oficial.
          </p>
          <ul className="mt-3 divide-y divide-slate-100">
            {buckets.slice(0, 6).map((b) => (
              <li key={b.minPercent} className="py-2 flex items-center justify-between text-sm">
                <span className="text-slate-600">
                  Rota com {b.minPercent}%
                  <span className="text-xs text-slate-400 ml-1">({b.count} dia{b.count !== 1 ? 's' : ''})</span>
                </span>
                <span className="font-semibold">~ {formatBRL(b.avgEarning)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Previsão da quinzena baseada nas rotas registradas */}
      {withPackages.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm">
          <h2 className="font-semibold">Previsão da quinzena (estimativa)</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Baseado nas rotas já registradas e na diária de R$ 90.
          </p>
          {(() => {
            const projection = projectFortnight(days, DEFAULT_DAILY_RATE);
            return (
              <div className="mt-3 space-y-2">
                <div className="grid grid-cols-3 gap-2 sm:gap-3 text-center">
                  <div className="bg-emerald-50 rounded-xl p-3 border border-emerald-100">
                    <p className="text-2xl font-bold text-emerald-700">{projection.routesAtFullRate}</p>
                    <p className="text-xs text-emerald-600 mt-0.5">rotas na meta (95%+)</p>
                  </div>
                  <div className="bg-amber-50 rounded-xl p-3 border border-amber-100">
                    <p className="text-2xl font-bold text-amber-700">{projection.routesBelowTarget}</p>
                    <p className="text-xs text-amber-600 mt-0.5">rotas abaixo da meta</p>
                  </div>
                  <div className="bg-sky-50 rounded-xl p-3 border border-sky-100">
                    <p className="text-2xl font-bold text-sky-700">{formatBRL(projection.estimatedTotal)}</p>
                    <p className="text-xs text-sky-600 mt-0.5">estimado a receber</p>
                  </div>
                </div>
                <ul className="mt-3 divide-y divide-slate-100">
                  {projection.breakdown.filter(b => b.count > 0).map((b) => (
                    <li key={b.percent} className="py-2 flex items-center justify-between text-sm">
                      <span className="text-slate-600 flex items-center gap-2">
                        <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium ${getEstimateTiers().find(t => t.min === b.percent)?.color}`}>
                          {b.percent}%+
                        </span>
                        <span>{b.count} rota{b.count !== 1 ? 's' : ''}</span>
                      </span>
                      <span className="font-semibold">{formatBRL(b.estimated)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })()}
        </div>
      )}

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-4 sm:px-5 py-3 border-b border-slate-200">
          <h2 className="font-semibold">Dias do mês ({days.length})</h2>
        </div>
        {days.length === 0 ? (
          <p className="px-5 py-8 text-center text-slate-400 text-sm">
            Nenhum dia registrado neste mês.
          </p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {days.map((d) => (
              <li key={d.id} className="px-4 sm:px-5 py-3 flex items-center gap-2 hover:bg-slate-50 transition-colors">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-medium">{formatDateBR(d.work_date)}</span>
                    <ValueBadge value={Number(d.my_earning)} />
                    {d.total_packages > 0 && (
                      <span className="text-xs bg-slate-100 text-slate-600 rounded-full px-2 py-0.5 font-medium">
                        {d.successful_deliveries}/{d.total_packages} pacotes ·{' '}
                        {successPercent(d.total_packages, d.successful_deliveries)}%
                      </span>
                    )}
                    {d.notes && <span className="text-xs text-slate-400 truncate">{d.notes}</span>}
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {d.with_helper
                      ? `Ajudante: ${formatBRL(Number(d.helper_amount))}`
                      : 'Sem ajuda — valor total para você'}
                  </p>
                </div>
                <button
                  onClick={() => onToggleHelper(d)}
                  title={d.helper_paid ? 'Ajudante já recebeu' : 'Marcar ajudante como pago'}
                  className={`p-1.5 rounded-lg transition-colors ${
                    d.helper_paid
                      ? 'text-emerald-600 hover:bg-emerald-50'
                      : 'text-slate-300 hover:text-amber-500 hover:bg-amber-50'
                  }`}
                >
                  {d.helper_paid ? <CheckCircle2 className="h-5 w-5" /> : <Circle className="h-5 w-5" />}
                </button>
                <button
                  onClick={() => onEdit(d)}
                  disabled={busy}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-sky-600 hover:bg-sky-50 transition-colors disabled:opacity-50"
                  aria-label="Editar dia"
                >
                  <Pencil className="h-4 w-4" />
                </button>
                <button
                  onClick={() => onDelete(d.id)}
                  disabled={busy}
                  className="p-1.5 rounded-lg text-slate-300 hover:text-rose-600 hover:bg-rose-50 transition-colors disabled:opacity-50"
                  aria-label="Excluir dia"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {showForm && (
        <DayFormModal
          buckets={buckets}
          busy={busy}
          onClose={() => setShowForm(false)}
          onSave={(date, routeNumber, myEarning, withHelper, helperAmount, notes, totalPackages, successful, totalKm, excessKm) => {
            onAdd(
              date,
              routeNumber,
              myEarning,
              withHelper,
              helperAmount,
              notes,
              totalPackages,
              successful,
              totalKm,
              excessKm
            );
            setShowForm(false);
          }}
        />
      )}
    </div>
  );
}

function FinanceSection({
  expenses,
  stats,
  busy,
  onAdd,
  onDelete,
  onEdit,
}: {
  expenses: Expense[];
  stats: MonthStats;
  busy: boolean;
  onAdd: (date: string, description: string, amount: number, category: string, kind: 'despesa' | 'receita') => void;
  onDelete: (id: string) => void;
  onEdit: (e: Expense) => void;
}) {
  const [date, setDate] = useState(todayISO());
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('combustivel');
  const [kind, setKind] = useState<'despesa' | 'receita'>('despesa');

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <p className="text-xs text-slate-500 font-medium">Receita bruta</p>
          <p className="text-xl font-bold text-emerald-600 mt-1">{formatBRL(stats.totalGross)}</p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <p className="text-xs text-slate-500 font-medium">Ajudante + despesas</p>
          <p className="text-xl font-bold text-rose-600 mt-1">
            {formatBRL(stats.helperOwed + stats.expensesTotal)}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <p className="text-xs text-slate-500 font-medium">Lucro líquido</p>
          <p className="text-xl font-bold text-sky-600 mt-1">{formatBRL(stats.netProfit)}</p>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm space-y-4">
        <h2 className="font-semibold">Novo lançamento</h2>
        <div>
          <span className="text-sm text-slate-600 font-medium">Tipo</span>
          <div className="mt-2 flex gap-2">
            <button
              onClick={() => setKind('despesa')}
              className={`flex-1 px-3 py-2 rounded-xl text-sm font-medium border transition-colors ${
                kind === 'despesa'
                  ? 'bg-rose-600 text-white border-rose-600 shadow-sm'
                  : 'bg-white text-slate-600 border-slate-300 hover:border-rose-400'
              }`}
            >
              Despesa (sai dinheiro)
            </button>
            <button
              onClick={() => setKind('receita')}
              className={`flex-1 px-3 py-2 rounded-xl text-sm font-medium border transition-colors ${
                kind === 'receita'
                  ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                  : 'bg-white text-slate-600 border-slate-300 hover:border-emerald-400'
              }`}
            >
              Saldo positivo (entra dinheiro)
            </button>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="block">
            <span className="text-sm text-slate-600 font-medium">Data</span>
            <input
              type="date"
              value={date}
              max={todayISO()}
              onChange={(e) => setDate(e.target.value)}
              className={inputCls}
            />
          </label>
          <label className="block">
            <span className="text-sm text-slate-600 font-medium">Valor (R$)</span>
            <input
              type="number"
              min="0"
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0,00"
              className={inputCls}
            />
          </label>
        </div>
        <label className="block">
          <span className="text-sm text-slate-600 font-medium">Descrição</span>
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="ex.: gasolina, almoço"
            className={inputCls}
          />
        </label>
        <div className={kind === 'receita' ? 'opacity-40 pointer-events-none' : ''}>
          <span className="text-sm text-slate-600 font-medium">Categoria</span>
          <div className="mt-2 flex flex-wrap gap-2">
            {Object.entries(CATEGORY_LABELS).map(([key, label]) => (
              <button
                key={key}
                onClick={() => setCategory(key)}
                className={`px-3 py-1.5 rounded-full text-sm font-medium border transition-colors ${
                  category === key
                    ? 'bg-sky-600 text-white border-sky-600'
                    : 'bg-white text-slate-600 border-slate-300 hover:border-sky-400'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <button
          disabled={busy || !description || !amount || Number(amount) <= 0}
          onClick={() => {
            onAdd(date, description, Number(amount), category, kind);
            setDescription('');
            setAmount('');
          }}
          className="w-full inline-flex items-center justify-center gap-2 bg-sky-600 text-white font-semibold px-4 py-3 rounded-xl hover:bg-sky-700 disabled:opacity-50 transition-colors"
        >
          <Plus className="h-4 w-4" /> {kind === 'receita' ? 'Salvar saldo positivo' : 'Salvar despesa'}
        </button>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-4 sm:px-5 py-3 border-b border-slate-200 flex items-center justify-between">
          <h2 className="font-semibold">Lançamentos do mês</h2>
          <span className="text-sm font-semibold text-rose-600">-{formatBRL(stats.expensesTotal)}</span>
        </div>
        {expenses.length === 0 ? (
          <p className="px-5 py-8 text-center text-slate-400 text-sm">
            Nenhum lançamento registrado neste mês.
          </p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {expenses.map((e) => {
              const isIncome = e.kind === 'receita';
              return (
                <li key={e.id} className="px-4 sm:px-5 py-3 flex items-center gap-2 hover:bg-slate-50 transition-colors">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-medium truncate">{e.description}</span>
                      <span
                        className={`text-xs rounded-full px-2 py-0.5 ${
                          isIncome
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {isIncome ? 'Saldo positivo' : CATEGORY_LABELS[e.category] ?? e.category}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">{formatDateBR(e.expense_date)}</p>
                  </div>
                  <span
                    className={`font-semibold whitespace-nowrap ${
                      isIncome ? 'text-emerald-600' : 'text-rose-600'
                    }`}
                  >
                    {isIncome ? '+' : '-'}
                    {formatBRL(Number(e.amount))}
                  </span>
                  <button
                    onClick={() => onEdit(e)}
                    disabled={busy}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-sky-600 hover:bg-sky-50 transition-colors disabled:opacity-50"
                    aria-label="Editar lançamento"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => onDelete(e.id)}
                    disabled={busy}
                    className="p-1.5 rounded-lg text-slate-300 hover:text-rose-600 hover:bg-rose-50 transition-colors disabled:opacity-50"
                    aria-label="Excluir lançamento"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}

function HelperSection({
  payments,
  stats,
  month,
  busy,
  onAdd,
  onDelete,
  onEdit,
}: {
  month: string;
  payments: HelperPayment[];
  stats: MonthStats;
  busy: boolean;
  onAdd: (amount: number, notes: string) => void;
  onDelete: (id: string) => void;
  onEdit: (p: HelperPayment) => void;
}) {
  const [amount, setAmount] = useState('');
  const [notes, setNotes] = useState('');
  const [payFull, setPayFull] = useState(false);

  const owed = stats.helperOwed;
  const paid = stats.helperPaidTotal;
  const balance = stats.helperBalance;

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-5">
          <h2 className="font-semibold">Situação do ajudante — {monthLabel(month)}</h2>
          <div className="mt-4 grid grid-cols-3 gap-3 text-center">
            <div className="bg-amber-50 rounded-xl p-3">
              <p className="text-xs text-amber-700 font-medium">A receber</p>
              <p className="text-lg sm:text-xl font-bold text-amber-700 mt-1">{formatBRL(owed)}</p>
              <p className="text-[11px] text-amber-600/70 mt-0.5">
                {stats.helperDays} dias com ajuda
              </p>
            </div>
            <div className="bg-emerald-50 rounded-xl p-3">
              <p className="text-xs text-emerald-700 font-medium">Já pago</p>
              <p className="text-lg sm:text-xl font-bold text-emerald-700 mt-1">{formatBRL(paid)}</p>
            </div>
            <div className={`rounded-xl p-3 ${balance >= 0 ? 'bg-sky-50' : 'bg-rose-50'}`}>
              <p className={`text-xs font-medium ${balance >= 0 ? 'text-sky-700' : 'text-rose-700'}`}>Saldo</p>
              <p
                className={`text-lg sm:text-xl font-bold mt-1 ${balance >= 0 ? 'text-sky-700' : 'text-rose-700'}`}
              >
                {formatBRL(balance)}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {balance >= 0 ? 'falta pagar' : 'pago a mais'}
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm space-y-4">
        <h2 className="font-semibold">Registrar pagamento ao ajudante</h2>
        {balance > 0 && (
          <label className="flex items-center gap-2 text-sm text-slate-600">
            <input
              type="checkbox"
              checked={payFull}
              onChange={(e) => {
                setPayFull(e.target.checked);
                if (e.target.checked) setAmount(String(balance));
                else setAmount('');
              }}
              className="h-4 w-4 accent-sky-600"
            />
            Pagar saldo completo ({formatBRL(balance)})
          </label>
        )}
        <label className="block">
          <span className="text-sm text-slate-600 font-medium">Valor (R$)</span>
          <input
            type="number"
            min="0"
            step="0.01"
            value={amount}
            onChange={(e) => {
              setAmount(e.target.value);
              setPayFull(false);
            }}
            placeholder="0,00"
            className={inputCls}
          />
        </label>
        <label className="block">
          <span className="text-sm text-slate-600 font-medium">Observação (opcional)</span>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="ex.: quinzena 1"
            className={inputCls}
          />
        </label>
        <button
          disabled={busy || !amount || Number(amount) <= 0}
          onClick={() => {
            onAdd(Number(amount), notes);
            setAmount('');
            setNotes('');
            setPayFull(false);
          }}
          className="w-full inline-flex items-center justify-center gap-2 bg-sky-600 text-white font-semibold px-4 py-3 rounded-xl hover:bg-sky-700 disabled:opacity-50 transition-colors"
        >
          <Plus className="h-4 w-4" /> Salvar pagamento
        </button>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-4 sm:px-5 py-3 border-b border-slate-200">
          <h2 className="font-semibold">Pagamentos do mês</h2>
        </div>
        {payments.length === 0 ? (
          <p className="px-5 py-8 text-center text-slate-400 text-sm">
            Nenhum pagamento registrado neste mês.
          </p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {payments.map((p) => (
              <li key={p.id} className="px-4 sm:px-5 py-3 flex items-center gap-2 hover:bg-slate-50 transition-colors">
                <div className="min-w-0 flex-1">
                  <span className="font-medium">{formatBRL(Number(p.amount))}</span>
                  {p.notes && <span className="text-xs text-slate-400 ml-2">{p.notes}</span>}
                  <p className="text-xs text-slate-500 mt-0.5">{formatDateBR(p.payment_date)}</p>
                </div>
                <button
                  onClick={() => onEdit(p)}
                  disabled={busy}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-sky-600 hover:bg-sky-50 transition-colors disabled:opacity-50"
                  aria-label="Editar pagamento"
                >
                  <Pencil className="h-4 w-4" />
                </button>
                <button
                  onClick={() => onDelete(p.id)}
                  disabled={busy}
                  className="p-1.5 rounded-lg text-slate-300 hover:text-rose-600 hover:bg-rose-50 transition-colors disabled:opacity-50"
                  aria-label="Excluir pagamento"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}


