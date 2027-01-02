import { useState, useMemo } from 'react';
import {
  Calculator,
  Minus,
  Target,
  AlertCircle,
  TrendingUp,
  ArrowDownLeft,
  ArrowUpRight,
  HelpCircle,
  Download,
} from 'lucide-react';
import {
  formatBRL,
  DEFAULT_DAILY_RATE,
  successPercent,
  getEstimateTiers,
} from '@/lib/business';
import { exportMetaCalcPDF, exportPNRCalcPDF, type MetaCalcData, type PNRCalcData } from './pdfExport';

type CalcTab = 'meta' | 'pnr';

const TIER_COLORS: Record<string, string> = {
  'Diária cheia': 'bg-emerald-100 text-emerald-700 border-emerald-200',
  'R$ 77-78': 'bg-amber-100 text-amber-700 border-amber-200',
  'R$ 73-74': 'bg-orange-100 text-orange-700 border-orange-200',
  'Sem previsão': 'bg-slate-100 text-slate-600 border-slate-200',
};

const TIER_ICONS: Record<string, React.ReactNode> = {
  'Diária cheia': <TrendingUp className="h-4 w-4" />,
  'R$ 77-78': <AlertCircle className="h-4 w-4" />,
  'R$ 73-74': <AlertCircle className="h-4 w-4" />,
  'Sem previsão': <HelpCircle className="h-4 w-4" />,
};

const inputCls =
  'mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-sky-500';

function StatBox({
  label,
  value,
  icon,
  color,
  bgColor,
}: {
  label: string;
  value: string | number;
  icon: React.ReactNode;
  color: string;
  bgColor: string;
}) {
  return (
    <div className={`bg-white rounded-xl border p-4 text-center ${bgColor}`}>
      <div className={`inline-flex items-center justify-center p-2 rounded-xl ${color}`}>
        {icon}
      </div>
      <p className="mt-2 text-2xl sm:text-3xl font-bold text-slate-900">{value}</p>
      <p className="text-xs text-slate-500 mt-1">{label}</p>
    </div>
  );
}

function TierBadge({ tier }: { tier: string }) {
  const color = TIER_COLORS[tier] || 'bg-slate-100 text-slate-600 border-slate-200';
  const icon = TIER_ICONS[tier] || <HelpCircle className="h-4 w-4" />;
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm font-medium ${color}`}>
      {icon}
      {tier}
    </span>
  );
}

function MetaCalculator() {
  const [totalPackages, setTotalPackages] = useState('');
  const [targetPercent, setTargetPercent] = useState(95);
  const [dailyRate, setDailyRate] = useState('');

  const totalPk = Number(totalPackages) || 0;
  const dailyRateNum = Number(dailyRate) || 0;
  const minSuccessful = totalPk > 0 ? Math.ceil(totalPk * (targetPercent / 100)) : 0;
  const maxFailures = totalPk > 0 ? totalPk - minSuccessful : 0;
  const actualPercent = totalPk > 0 && minSuccessful > 0 ? ((minSuccessful / totalPk) * 100).toFixed(2) : '0.00';

  const nextThresholdPercent = targetPercent === 95 ? 93 : targetPercent === 93 ? 91 : 0;
  const nextThresholdSuccessful = nextThresholdPercent > 0 && totalPk > 0 ? Math.ceil(totalPk * (nextThresholdPercent / 100)) : 0;
  const nextThresholdFailures = nextThresholdPercent > 0 && totalPk > 0 ? totalPk - nextThresholdSuccessful : 0;

  const tiers = getEstimateTiers();
  const currentTier = tiers.find(t => targetPercent >= t.min && targetPercent <= t.max);
  const nextTier = tiers.find(t => nextThresholdPercent >= t.min && nextThresholdPercent <= t.max);

  const valueAtTarget = currentTier && dailyRateNum > 0 ? Math.round(dailyRateNum * currentTier.multiplier) : 0;
  const valueAtNext = nextTier && dailyRateNum > 0 ? Math.round(dailyRateNum * nextTier.multiplier) : 0;
  const loss = valueAtTarget - valueAtNext;

  const projectedEarnings = useMemo(() => {
    return tiers.slice(0, -1).map(t => ({
      label: t.label,
      multiplier: t.multiplier,
      minPercent: t.min,
      value: dailyRateNum > 0 ? Math.round(dailyRateNum * t.multiplier) : 0,
      color: TIER_COLORS[t.label],
      icon: TIER_ICONS[t.label],
    }));
  }, [dailyRateNum]);

  const handleExportMeta = useMemo(() => {
    const data: MetaCalcData = {
      dailyRate,
      totalPackages,
      targetPercent,
      minSuccessful,
      maxFailures,
      actualPercent,
      valueAtTarget,
      nextThresholdPercent,
      nextThresholdSuccessful,
      nextThresholdFailures,
      valueAtNext,
      loss,
      projectedEarnings,
    };
    return () => exportMetaCalcPDF(data);
  }, [dailyRate, totalPackages, targetPercent, minSuccessful, maxFailures, actualPercent, valueAtTarget, nextThresholdPercent, nextThresholdSuccessful, nextThresholdFailures, valueAtNext, loss, projectedEarnings]);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-sky-100 rounded-xl">
            <Calculator className="h-5 w-5 text-sky-600" />
          </div>
          <div className="flex-1">
            <h2 className="font-semibold text-slate-900">Calculadora de Meta (≥95%)</h2>
            <p className="text-sm text-slate-500 mt-0.5">
              Calcule exatamente quantas entregas precisa para bater a meta e receber a diária integral.
            </p>
          </div>
          <button
            onClick={handleExportMeta}
            className="inline-flex items-center gap-2 bg-sky-600 text-white px-4 py-2 rounded-xl hover:bg-sky-700 transition-colors text-sm font-medium"
            title="Exportar relatório em PDF"
          >
            <Download className="h-4 w-4" />
            <span className="hidden sm:inline">Exportar PDF</span>
          </button>
        </div>
      </div>

      {/* Inputs */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <label className="block">
            <span className="text-sm text-slate-600 font-medium">Valor da diária atual (R$)</span>
            <input
              type="number"
              min="0"
              step="0.01"
              value={dailyRate}
              onChange={(e) => setDailyRate(e.target.value)}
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
              onChange={(e) => setTotalPackages(e.target.value)}
              placeholder="ex.: 183"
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

        {/* Main Result */}
        <div className="bg-emerald-50 rounded-xl border border-emerald-200 p-4">
          <h3 className="font-semibold text-emerald-800 flex items-center gap-2">
            <Target className="h-5 w-5" />
            Para bater {targetPercent}% com {totalPackages} pacotes:
          </h3>
          <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
            <StatBox
              label="Entregas mínimas (sucessos)"
              value={minSuccessful}
              icon={<Target className="h-5 w-5" />}
              color="bg-emerald-100 text-emerald-600"
              bgColor="border-emerald-200"
            />
            <StatBox
              label="Máximo de insucessos permitidos"
              value={maxFailures}
              icon={<AlertCircle className="h-5 w-5" />}
              color="bg-rose-100 text-rose-600"
              bgColor="border-rose-200"
            />
            <StatBox
              label="Percentual real atingido"
              value={`${actualPercent}%`}
              icon={<TrendingUp className="h-5 w-5" />}
              color="bg-sky-100 text-sky-600"
              bgColor="border-sky-200"
            />
            <StatBox
              label="Valor estimado a receber"
              value={formatBRL(valueAtTarget)}
              icon={<TrendingUp className="h-5 w-5" />}
              color="bg-amber-100 text-amber-600"
              bgColor="border-amber-200"
            />
          </div>
        </div>

        {/* Next Threshold Warning */}
        {nextThresholdPercent > 0 && (
          <div className="bg-amber-50 rounded-xl border border-amber-200 p-4">
            <h3 className="font-semibold text-amber-800 flex items-center gap-2">
              <AlertCircle className="h-5 w-5" />
              Se ficar em {nextThresholdPercent}% (próxima faixa):
            </h3>
            <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
              <StatBox
                label="Entregas mínimas"
                value={nextThresholdSuccessful}
                icon={<Target className="h-5 w-5" />}
                color="bg-emerald-100 text-emerald-600"
                bgColor="border-emerald-200"
              />
              <StatBox
                label="Insucessos permitidos"
                value={nextThresholdFailures}
                icon={<AlertCircle className="h-5 w-5" />}
                color="bg-rose-100 text-rose-600"
                bgColor="border-rose-200"
              />
              <StatBox
                label="Valor estimado"
                value={formatBRL(valueAtNext)}
                icon={<TrendingUp className="h-5 w-5" />}
                color="bg-sky-100 text-sky-600"
                bgColor="border-sky-200"
              />
              <StatBox
                label="Perda vs meta {targetPercent}%"
                value={formatBRL(loss)}
                icon={<ArrowDownLeft className="h-5 w-5" />}
                color="bg-rose-100 text-rose-600"
                bgColor="border-rose-300"
              />
            </div>
          </div>
        )}

        {/* Tier Reference */}
        <div className="bg-slate-50 rounded-xl border border-slate-200 p-4">
          <h3 className="font-semibold text-slate-700 flex items-center gap-2">
            <HelpCircle className="h-5 w-5" />
            Tabela de faixas (base diária R$ {Number(dailyRate).toFixed(2).replace('.', ',')})
          </h3>
          <div className="mt-3 flex flex-wrap gap-2 justify-center">
            {projectedEarnings.map((t, i) => (
              <div
                key={t.minPercent}
                className={`px-3 py-2 rounded-xl text-sm font-medium text-center min-w-[100px] ${t.color} border`}
              >
                <div className="flex items-center justify-center gap-1.5">
                  {t.icon}
                  <span>{t.label}</span>
                </div>
                <div className="mt-1 text-lg font-bold">{formatBRL(t.value)}</div>
                <div className="text-[10px] opacity-75">≥ {t.minPercent}%</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function PNRCalculator() {
  const [totalPackages, setTotalPackages] = useState('');
  const [successfulDeliveries, setSuccessfulDeliveries] = useState('');
  const [dailyRate, setDailyRate] = useState('');
  const [pnrQuantity, setPnrQuantity] = useState(''); // Quantidade de pacotes PNR
  const [pnrValue, setPnrValue] = useState(''); // Valor unitário do PNR (R$)

  const totalPk = Number(totalPackages) || 0;
  const successNum = Number(successfulDeliveries) || 0;
  const pnrQty = Number(pnrQuantity) || 0;
  const pnrUnitValue = Number(pnrValue) || 0;
  const dailyRateNum = Number(dailyRate) || 0;

  // Normal failures = packages that return to warehouse (proportional pay)
  // PNR packages = packages not delivered for abnormal reasons (fixed value deduction)
  const normalFailures = Math.max(0, totalPk - successNum - pnrQty);
  const effectiveDeliveries = successNum; // Only successful deliveries count for tier
  const currentPercent = totalPk > 0 ? successPercent(totalPk, effectiveDeliveries) : 0;

  const tiers = getEstimateTiers();
  const currentTier = tiers.find(t => currentPercent >= t.min && currentPercent <= t.max);
  const currentValue = currentTier && dailyRateNum > 0 ? Math.round(dailyRateNum * currentTier.multiplier) : 0;
  const pnrDeduction = pnrQty * pnrUnitValue; // Fixed value deduction: quantidade × valor unitário
  const netValue = currentValue - pnrDeduction;

  // Calculate how many more successes needed to reach next tier
  const nextTier = tiers.find(t => t.min > currentPercent && t.multiplier > 0);
  let nextTierInfo = null;
  if (nextTier && totalPk > 0 && dailyRateNum > 0) {
    const neededSuccesses = Math.ceil(totalPk * (nextTier.min / 100));
    const additionalSuccessesNeeded = Math.max(0, neededSuccesses - effectiveDeliveries);
    const nextValue = Math.round(dailyRateNum * nextTier.multiplier);
    const nextNetValue = nextValue - pnrDeduction;
    const gain = nextNetValue - netValue;
    nextTierInfo = {
      tier: nextTier,
      neededSuccesses,
      additionalSuccessesNeeded,
      nextValue,
      nextNetValue,
      gain,
    };
  }

  // Calculate how many failures can be afforded before dropping tier
  const prevTier = tiers.slice(0, -1).reverse().find(t => t.min < currentPercent && t.multiplier > 0);
  let dropTierInfo = null;
  if (prevTier && totalPk > 0 && dailyRateNum > 0) {
    const maxSuccessesForPrev = Math.ceil(totalPk * (prevTier.min / 100)) - 1;
    const failuresBeforeDrop = Math.max(0, effectiveDeliveries - maxSuccessesForPrev);
    const prevValue = Math.round(dailyRateNum * prevTier.multiplier);
    const prevNetValue = prevValue - pnrDeduction;
    const loss = netValue - prevNetValue;
    dropTierInfo = {
      tier: prevTier,
      failuresBeforeDrop,
      prevValue,
      prevNetValue,
      loss,
    };
  }

  const handleExportPNR = useMemo(() => {
    const data: PNRCalcData = {
      dailyRate,
      totalPackages,
      successfulDeliveries,
      pnrQuantity,
      pnrValue,
      totalPk,
      successNum,
      pnrQty,
      pnrUnitValue,
      dailyRateNum,
      normalFailures,
      effectiveDeliveries,
      currentPercent,
      currentTierLabel: currentTier?.label || 'Sem previsão',
      currentValue,
      pnrDeduction,
      netValue,
      nextTierInfo: nextTierInfo ? {
        tierLabel: nextTierInfo.tier.label,
        neededSuccesses: nextTierInfo.neededSuccesses,
        additionalSuccessesNeeded: nextTierInfo.additionalSuccessesNeeded,
        nextValue: nextTierInfo.nextValue,
        nextNetValue: nextTierInfo.nextNetValue,
        gain: nextTierInfo.gain,
      } : null,
      dropTierInfo: dropTierInfo && dropTierInfo.failuresBeforeDrop > 0 ? {
        tierLabel: dropTierInfo.tier.label,
        failuresBeforeDrop: dropTierInfo.failuresBeforeDrop,
        prevValue: dropTierInfo.prevValue,
        prevNetValue: dropTierInfo.prevNetValue,
        loss: dropTierInfo.loss,
      } : null,
      quickRefRows: (() => {
        const rows = [];
        const start = Math.max(0, successNum - 5);
        const end = Math.min(totalPk, successNum + 5);
        const pnrDeductionFixed = pnrDeduction;
        for (let s = start; s <= end; s++) {
          const pct = successPercent(totalPk, s);
          const tier = tiers.find(t => pct >= t.min && pct <= t.max);
          const brute = tier && dailyRateNum > 0 ? Math.round(dailyRateNum * tier.multiplier) : 0;
          const liquid = brute - pnrDeductionFixed;
          const delta = liquid - netValue;
          rows.push({
            deliveries: `${s}/${totalPk}`,
            percent: pct,
            tierLabel: tier?.label || 'Sem previsão',
            brute,
            liquid,
            delta,
          });
        }
        return rows;
      })(),
    };
    return () => exportPNRCalcPDF(data);
  }, [dailyRate, totalPackages, successfulDeliveries, pnrQuantity, pnrValue, totalPk, successNum, pnrQty, pnrUnitValue, dailyRateNum, normalFailures, effectiveDeliveries, currentPercent, currentTier, currentValue, pnrDeduction, netValue, nextTierInfo, dropTierInfo, tiers]);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-amber-100 rounded-xl">
            <Minus className="h-5 w-5 text-amber-600" />
          </div>
          <div className="flex-1">
            <h2 className="font-semibold text-slate-900">Calculadora PNR (Subtração)</h2>
            <p className="text-sm text-slate-500 mt-0.5">
              Calcule o líquido real subtraindo PNR e veja o impacto de cada entrega extra ou perdida.
            </p>
          </div>
          <button
            onClick={handleExportPNR}
            className="inline-flex items-center gap-2 bg-amber-600 text-white px-4 py-2 rounded-xl hover:bg-amber-700 transition-colors text-sm font-medium"
            title="Exportar relatório em PDF"
          >
            <Download className="h-4 w-4" />
            <span className="hidden sm:inline">Exportar PDF</span>
          </button>
        </div>
      </div>

      {/* Inputs */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4">
          <label className="block">
            <span className="text-sm text-slate-600 font-medium">Valor da diária (R$)</span>
            <input
              type="number"
              min="0"
              step="0.01"
              value={dailyRate}
              onChange={(e) => setDailyRate(e.target.value)}
              placeholder="ex.: 170,00"
              className={inputCls}
            />
          </label>
          <label className="block">
            <span className="text-sm text-slate-600 font-medium">Total de pacotes</span>
            <input
              type="number"
              min="1"
              value={totalPackages}
              onChange={(e) => setTotalPackages(e.target.value)}
              placeholder="ex.: 183"
              className={inputCls}
            />
          </label>
          <label className="block">
            <span className="text-sm text-slate-600 font-medium">Entregas realizadas</span>
            <input
              type="number"
              min="0"
              max={totalPk || undefined}
              value={successfulDeliveries}
              onChange={(e) => setSuccessfulDeliveries(e.target.value)}
              placeholder="ex.: 174"
              className={inputCls}
            />
          </label>
          <label className="block">
            <span className="text-sm text-slate-600 font-medium">Qtd PNR</span>
            <input
              type="number"
              min="0"
              max={totalPk - successNum || undefined}
              value={pnrQuantity}
              onChange={(e) => setPnrQuantity(e.target.value)}
              placeholder="ex.: 2"
              className={inputCls}
            />
            <span className="text-xs text-slate-400 mt-1 block">Quantidade de pacotes PNR</span>
          </label>
          <label className="block">
            <span className="text-sm text-slate-600 font-medium">Valor PNR (R$)</span>
            <input
              type="number"
              min="0"
              step="0.01"
              value={pnrValue}
              onChange={(e) => setPnrValue(e.target.value)}
              placeholder="ex.: 20,00"
              className={inputCls}
            />
            <span className="text-xs text-slate-400 mt-1 block">Valor unitário do PNR</span>
          </label>
        </div>

        {/* Current Status */}
        <div className={`bg-${currentTier ? (currentTier.multiplier === 1 ? 'emerald' : currentTier.multiplier >= 0.86 ? 'amber' : 'orange') : 'slate'}-50 rounded-xl border-2 p-4`}>
          <div className="flex items-center justify-between flex-wrap gap-4">
            <div className="flex items-center gap-3 flex-wrap">
              <div className={`p-2 rounded-xl ${TIER_COLORS[currentTier?.label || 'Sem previsão'] || 'bg-slate-100 text-slate-600 border-slate-200'}`}>
                {TIER_ICONS[currentTier?.label || 'Sem previsão'] || <HelpCircle className="h-5 w-5" />}
              </div>
              <div>
                <p className="font-semibold text-slate-900">Situação atual: {currentTier?.label || 'Sem previsão'}</p>
                <p className="text-sm text-slate-500">
                  {successNum}/{totalPk} entregas · {currentPercent}% de sucesso · {normalFailures} insucessos (volta p/ galpão) · {pnrQty} PNR (R$ {pnrUnitValue.toFixed(2).replace('.', ',')} c/u)
                </p>
              </div>
            </div>
            <div className="flex items-center gap-6 text-right min-w-[200px]">
              <div>
                <p className="text-xs text-slate-500">Bruto estimado</p>
                <p className="text-2xl font-bold text-slate-900">{formatBRL(currentValue)}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">- PNR ({pnrQty}x R$ {pnrUnitValue.toFixed(2).replace('.', ',')})</p>
                <p className="text-2xl font-bold text-rose-600">-{formatBRL(pnrDeduction)}</p>
              </div>
              <div className="pt-2 border-t border-slate-200">
                <p className="text-xs text-slate-500">Líquido real</p>
                <p className="text-2xl font-bold text-sky-700">{formatBRL(netValue)}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Next Tier Projection */}
        {nextTierInfo && (
          <div className="bg-sky-50 rounded-xl border border-sky-200 p-4">
            <h3 className="font-semibold text-sky-800 flex items-center gap-2">
              <ArrowUpRight className="h-5 w-5" />
              Próxima faixa: {nextTierInfo.tier.label} (≥{nextTierInfo.tier.min}%)
            </h3>
            <div className="mt-3 grid grid-cols-2 sm:grid-cols-5 gap-3 text-center">
              <StatBox
                label="Entregas necessárias"
                value={nextTierInfo.neededSuccesses}
                icon={<Target className="h-5 w-5" />}
                color="bg-emerald-100 text-emerald-600"
                bgColor="border-emerald-200"
              />
              <StatBox
                label="Entregas extras necessárias"
                value={nextTierInfo.additionalSuccessesNeeded}
                icon={<ArrowUpRight className="h-5 w-5" />}
                color="bg-sky-100 text-sky-600"
                bgColor="border-sky-200"
              />
              <StatBox
                label="Novo bruto"
                value={formatBRL(nextTierInfo.nextValue)}
                icon={<TrendingUp className="h-5 w-5" />}
                color="bg-emerald-100 text-emerald-600"
                bgColor="border-emerald-200"
              />
              <StatBox
                label="Novo líquido"
                value={formatBRL(nextTierInfo.nextNetValue)}
                icon={<TrendingUp className="h-5 w-5" />}
                color="bg-sky-100 text-sky-600"
                bgColor="border-sky-200"
              />
              <StatBox
                label="Ganho líquido extra"
                value={formatBRL(nextTierInfo.gain)}
                icon={<ArrowUpRight className="h-5 w-5" />}
                color="bg-emerald-100 text-emerald-700"
                bgColor="border-emerald-200"
              />
            </div>
          </div>
        )}

        {/* Drop Tier Warning */}
        {dropTierInfo && dropTierInfo.failuresBeforeDrop > 0 && (
          <div className="bg-rose-50 rounded-xl border border-rose-200 p-4">
            <h3 className="font-semibold text-rose-800 flex items-center gap-2">
              <ArrowDownLeft className="h-5 w-5" />
              Cuidado: {dropTierInfo.failuresBeforeDrop} insucesso{dropTierInfo.failuresBeforeDrop !== 1 ? 's' : ''} a mais cai para {dropTierInfo.tier.label}
            </h3>
            <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
              <StatBox
                label="Bruto atual"
                value={formatBRL(currentValue)}
                icon={<TrendingUp className="h-5 w-5" />}
                color="bg-emerald-100 text-emerald-600"
                bgColor="border-emerald-200"
              />
              <StatBox
                label="Bruto se cair"
                value={formatBRL(dropTierInfo.prevValue)}
                icon={<ArrowDownLeft className="h-5 w-5" />}
                color="bg-rose-100 text-rose-600"
                bgColor="border-rose-200"
              />
              <StatBox
                label="Líquido atual"
                value={formatBRL(netValue)}
                icon={<TrendingUp className="h-5 w-5" />}
                color="bg-sky-100 text-sky-600"
                bgColor="border-sky-200"
              />
              <StatBox
                label="Perda líquida"
                value={formatBRL(dropTierInfo.loss)}
                icon={<ArrowDownLeft className="h-5 w-5" />}
                color="bg-rose-100 text-rose-700"
                bgColor="border-rose-300"
              />
            </div>
          </div>
        )}

        {/* Quick Reference Table */}
        <div className="bg-slate-50 rounded-xl border border-slate-200 p-4">
          <h3 className="font-semibold text-slate-700 flex items-center gap-2">
            <HelpCircle className="h-5 w-5" />
            Simulação rápida: impacto de cada entrega extra/perdida (PNR fixo: {pnrQty}x R$ {pnrUnitValue.toFixed(2).replace('.', ',')})
          </h3>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-slate-500 border-b border-slate-200">
                  <th className="pb-2 font-medium">Entregas</th>
                  <th className="pb-2 font-medium text-center">%</th>
                  <th className="pb-2 font-medium text-center">Faixa</th>
                  <th className="pb-2 font-medium text-right">Bruto</th>
                  <th className="pb-2 font-medium text-right">Líquido</th>
                  <th className="pb-2 font-medium text-right">Δ Líquido</th>
                </tr>
              </thead>
              <tbody>
                {(() => {
                  const rows = [];
                  const start = Math.max(0, successNum - 5);
                  const end = Math.min(totalPk, successNum + 5);
                  const pnrDeductionFixed = pnrDeduction; // Fixed: qty × unit value
                  for (let s = start; s <= end; s++) {
                    const pct = successPercent(totalPk, s);
                    const tier = tiers.find(t => pct >= t.min && pct <= t.max);
                    const brute = tier && dailyRateNum > 0 ? Math.round(dailyRateNum * tier.multiplier) : 0;
                    const liquid = brute - pnrDeductionFixed;
                    const delta = liquid - netValue;
                    rows.push(
                      <tr
                        key={s}
                        className={`border-b border-slate-100 ${s === successNum ? 'bg-sky-50 font-semibold' : ''}`}
                      >
                        <td className="py-2 font-medium">{s}/{totalPk}</td>
                        <td className="py-2 text-center">{pct}%</td>
                        <td className="py-2 text-center">
                          <TierBadge tier={tier?.label || 'Sem previsão'} />
                        </td>
                        <td className="py-2 text-right">{formatBRL(brute)}</td>
                        <td className="py-2 text-right font-medium">{formatBRL(liquid)}</td>
                        <td className={`py-2 text-right font-medium ${delta > 0 ? 'text-emerald-600' : delta < 0 ? 'text-rose-600' : 'text-slate-500'}`}>
                          {delta > 0 ? '+' : ''}{formatBRL(delta)}
                        </td>
                      </tr>
                    );
                  }
                  return rows;
                })()}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function CalculatorApp() {
  const [tab, setTab] = useState<CalcTab>('meta');

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="bg-white border-b border-slate-200 sticky top-0 z-20">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center gap-3">
          <div className="p-2 bg-sky-100 rounded-xl">
            <Calculator className="h-6 w-6 text-sky-600" />
          </div>
          <div>
            <h1 className="text-lg font-bold leading-tight">Calculadora de Rotas</h1>
            <p className="text-xs text-slate-500">Entregas Mercado Livre — MEI</p>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-6 space-y-6">
        {/* Tab Navigation */}
        <div className="relative bg-white rounded-2xl border border-slate-200 p-1 shadow-sm">
          <div className="relative flex" role="tablist">
            {/* Animated indicator */}
            <div
              className="absolute inset-y-1 bg-sky-600 rounded-xl shadow-lg transition-all duration-300 ease-out z-0"
              style={{
                width: '50%',
                transform: `translateX(${tab === 'meta' ? '0%' : '100%'})`,
              }}
            />
            {([
              ['meta', 'Meta ≥95%', <Target className="h-4 w-4" />],
              ['pnr', 'PNR (Subtração)', <Minus className="h-4 w-4" />],
            ] as [CalcTab, string, React.ReactNode][]).map(([key, label, icon]) => (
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

        {tab === 'meta' && <MetaCalculator />}
        {tab === 'pnr' && <PNRCalculator />}

        {/* Footer */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm text-center text-xs text-slate-400">
          <p>Valores baseados na tabela padrão: ≥95% = 100%, 93-94% = 86%, 91-92% = 82%, ≤90% = 0%</p>
          <p className="mt-1">Ajuste o valor da diária conforme o valor real pago na sua rota.</p>
        </div>
      </main>
    </div>
  );
}