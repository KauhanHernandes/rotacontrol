import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatBRL, formatDateBR, type FortnightPeriod, type FortnightPaymentInfo, type FortnightPaymentStatus, successPercent } from '@/lib/business';

export interface MetaCalcData {
  dailyRate: string;
  totalPackages: string;
  targetPercent: number;
  minSuccessful: number;
  maxFailures: number;
  actualPercent: string;
  valueAtTarget: number;
  nextThresholdPercent: number;
  nextThresholdSuccessful: number;
  nextThresholdFailures: number;
  valueAtNext: number;
  loss: number;
  projectedEarnings: Array<{
    label: string;
    multiplier: number;
    minPercent: number;
    value: number;
  }>;
}

export interface PNRCalcData {
  dailyRate: string;
  totalPackages: string;
  successfulDeliveries: string;
  pnrQuantity: string;
  pnrValue: string;
  totalPk: number;
  successNum: number;
  pnrQty: number;
  pnrUnitValue: number;
  dailyRateNum: number;
  normalFailures: number;
  effectiveDeliveries: number;
  currentPercent: number;
  currentTierLabel: string;
  currentValue: number;
  pnrDeduction: number;
  netValue: number;
  nextTierInfo: {
    tierLabel: string;
    neededSuccesses: number;
    additionalSuccessesNeeded: number;
    nextValue: number;
    nextNetValue: number;
    gain: number;
  } | null;
  dropTierInfo: {
    tierLabel: string;
    failuresBeforeDrop: number;
    prevValue: number;
    prevNetValue: number;
    loss: number;
  } | null;
  quickRefRows: Array<{
    deliveries: string;
    percent: number;
    tierLabel: string;
    brute: number;
    liquid: number;
    delta: number;
  }>;
}

export function exportMetaCalcPDF(data: MetaCalcData, fileName = 'relatorio-meta.pdf') {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();
  let y = 20;

  // Header
  doc.setFontSize(20);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(14, 165, 233);
  doc.text('Calculadora de Meta (≥95%)', pageWidth / 2, y, { align: 'center' });
  y += 10;

  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 116, 139);
  doc.text('Entregas Mercado Livre - MEI', pageWidth / 2, y, { align: 'center' });
  y += 6;

  doc.setDrawColor(203, 213, 225);
  doc.line(20, y, pageWidth - 20, y);
  y += 10;

  // Parâmetros de entrada
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text('Parâmetros Informados', 20, y);
  y += 8;

  const inputData = [
    ['Valor da diária (R$)', formatBRL(Number(data.dailyRate) || 0)],
    ['Total de pacotes da rota', data.totalPackages],
    ['Meta de sucesso (%)', `${data.targetPercent}%`],
  ];

  autoTable(doc, {
    startY: y,
    head: [['Parâmetro', 'Valor']],
    body: inputData,
    theme: 'striped',
    headStyles: { fillColor: [14, 165, 233], textColor: 255 },
    margin: { left: 20, right: 20 },
  });

  y = ((doc as any).lastAutoTable?.finalY ?? y) + 10;

  // Resultado Principal
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text('Resultado para Bater a Meta', 20, y);
  y += 8;

  const resultData = [
    ['Entregas mínimas (sucessos)', data.minSuccessful.toString()],
    ['Máximo de insucessos permitidos', data.maxFailures.toString()],
    ['Percentual real atingido', `${data.actualPercent}%`],
    ['Valor estimado a receber', formatBRL(data.valueAtTarget)],
  ];

  autoTable(doc, {
    startY: y,
    head: [['Métrica', 'Valor']],
    body: resultData,
    theme: 'striped',
    headStyles: { fillColor: [5, 150, 105], textColor: 255 },
    margin: { left: 20, right: 20 },
  });

  y = ((doc as any).lastAutoTable?.finalY ?? y) + 10;

  // Próxima Faixa (se aplicável)
  if (data.nextThresholdPercent > 0) {
    doc.setFontSize(12);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(217, 119, 6);
    doc.text(`Se Ficar em ${data.nextThresholdPercent}% (Próxima Faixa)`, 20, y);
    y += 8;

    const nextData = [
      ['Entregas mínimas', data.nextThresholdSuccessful.toString()],
      ['Insucessos permitidos', data.nextThresholdFailures.toString()],
      ['Valor estimado', formatBRL(data.valueAtNext)],
      [`Perda vs meta ${data.targetPercent}%`, formatBRL(data.loss)],
    ];

    autoTable(doc, {
      startY: y,
      head: [['Métrica', 'Valor']],
      body: nextData,
      theme: 'striped',
      headStyles: { fillColor: [217, 119, 6], textColor: 255 },
      margin: { left: 20, right: 20 },
    });

    y = ((doc as any).lastAutoTable?.finalY ?? y) + 10;
  }

  // Tabela de Faixas
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text('Tabela de Faixas de Pagamento', 20, y);
  y += 8;

  const tierData = data.projectedEarnings.map(t => [
    t.label,
    `≥ ${t.minPercent}%`,
    `×${t.multiplier}`,
    formatBRL(t.value),
  ]);

  autoTable(doc, {
    startY: y,
    head: [['Faixa', 'Mínimo', 'Multiplicador', 'Valor Estimado']],
    body: tierData,
    theme: 'striped',
    headStyles: { fillColor: [71, 85, 105], textColor: 255 },
    margin: { left: 20, right: 20 },
  });

  y = (doc as any).lastAutoTable.finalY + 15;

  // Rodapé
  doc.setFontSize(8);
  doc.setTextColor(148, 163, 184);
  doc.text('Valores baseados na tabela padrão: ≥95% = 100%, 93-94% = 86%, 91-92% = 82%, ≤90% = 0%', pageWidth / 2, y, { align: 'center' });
  y += 5;
  doc.text(`Gerado em ${new Date().toLocaleString('pt-BR')}`, pageWidth / 2, y, { align: 'center' });

  doc.save(fileName);
}

export interface SingleFortnightData {
  period: FortnightPeriod;
  monthLabel: string;
  daysWorked: number;
  totalPackages: number;
  successful: number;
  failures: number;
  successRate: number;
  gross: number;
  helper: number;
  extraIncome: number;
  expenses: number;
  net: number;
  kmTotal: number;
  kmExcess: number;
  paymentStatus: FortnightPaymentStatus;
  paidDate?: string;
  paymentNotes?: string;
  // Detailed data
  workDays: Array<{
    id: string;
    work_date: string;
    route_number: string | null;
    total_packages: number | null;
    successful_deliveries: number | null;
    my_earning: string | number;
    total_km: number | null;
    excess_km: number | null;
    with_helper: boolean;
    helper_amount: string | number;
  }>;
  expenseItems: Array<{
    id: string;
    expense_date: string;
    description: string;
    category: string;
    kind: 'despesa' | 'receita';
    amount: string | number;
  }>;
}

export interface FortnightReportData {
  month: string;
  monthLabel: string;
  periods: Array<{
    period: FortnightPeriod;
    daysWorked: number;
    totalPackages: number;
    successful: number;
    failures: number;
    successRate: number;
    gross: number;
    helper: number;
    extraIncome: number;
    expenses: number;
    net: number;
    kmTotal: number;
    kmExcess: number;
    paymentStatus: FortnightPaymentStatus;
    paidDate?: string;
    paymentNotes?: string;
  }>;
  totals: {
    daysWorked: number;
    totalPackages: number;
    successful: number;
    failures: number;
    gross: number;
    helper: number;
    extraIncome: number;
    expenses: number;
    net: number;
  };
}

export function exportSingleFortnightPDF(data: SingleFortnightData, fileName?: string) {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();
  let y = 20;

  // Default filename
  if (!fileName) {
    fileName = `relatorio-quinzena-${data.period.key}.pdf`;
  }

  // Header
  doc.setFontSize(20);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(99, 102, 241);
  doc.text('Relatório de Quinzena', pageWidth / 2, y, { align: 'center' });
  y += 10;

  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 116, 139);
  doc.text(`Entregas Mercado Livre - MEI - ${data.monthLabel}`, pageWidth / 2, y, { align: 'center' });
  y += 6;

  doc.setDrawColor(203, 213, 225);
  doc.line(20, y, pageWidth - 20, y);
  y += 10;

  // Status color
  const statusColors: Record<FortnightPaymentStatus, [number, number, number]> = {
    paga: [5, 150, 105],
    pendente: [245, 158, 11],
    nao_paga: [225, 29, 72],
  };

  const statusLabels: Record<FortnightPaymentStatus, string> = {
    paga: 'Paga',
    pendente: 'Pendente',
    nao_paga: 'Não paga',
  };

  // Informações da Quinzena
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text('Informações da Quinzena', 20, y);
  y += 8;

  const periodData = [
    ['Período', data.period.rangeLabel],
    ['Pagamento Previsto', formatDateBR(data.period.payDateISO)],
    ['Status', statusLabels[data.paymentStatus]],
    ['Dias trabalhados', data.daysWorked.toString()],
    ['Total de pacotes', data.totalPackages.toString()],
    ['Entregas realizadas', data.successful.toString()],
    ['Insucessos', data.failures.toString()],
    ['Taxa de sucesso', `${data.successRate.toFixed(2)}%`],
  ];

  if (data.paymentStatus === 'paga' && data.paidDate) {
    periodData.push(['Data do pagamento', formatDateBR(data.paidDate)]);
  }
  if (data.paymentNotes) {
    periodData.push(['Observações', data.paymentNotes]);
  }

  autoTable(doc, {
    startY: y,
    head: [['Métrica', 'Valor']],
    body: periodData,
    theme: 'striped',
    headStyles: { fillColor: statusColors[data.paymentStatus], textColor: 255 },
    margin: { left: 20, right: 20 },
  });

  y = ((doc as any).lastAutoTable?.finalY ?? y) + 10;

  // Resumo Financeiro - Destacar Bruto
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text('Resumo Financeiro', 20, y);
  y += 8;

  // Caixa de destaque para o Bruto
  const boxX = 20;
  const boxY = y;
  const boxW = pageWidth - 40;
  const boxH = 18;
  doc.setFillColor(14, 165, 233); // sky-500
  doc.roundedRect(boxX, boxY, boxW, boxH, 3, 3, 'F');
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(255, 255, 255);
  doc.text(`Bruto (rotas): ${formatBRL(data.gross)}`, boxX + 10, boxY + 12);
  y = boxY + boxH + 10;

  const financialData = [
    ['Ajudante', formatBRL(data.helper)],
    ['Receitas extras', formatBRL(data.extraIncome)],
    ['Despesas', formatBRL(data.expenses)],
    ['Líquido a receber', formatBRL(data.net)],
  ];

  autoTable(doc, {
    startY: y,
    head: [['Descrição', 'Valor']],
    body: financialData,
    theme: 'striped',
    headStyles: { fillColor: [71, 85, 105], textColor: 255 },
    margin: { left: 20, right: 20 },
  });

  y = ((doc as any).lastAutoTable?.finalY ?? y) + 10;

  // Detalhes das Rotas
  if (data.workDays.length > 0) {
    doc.setFontSize(12);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text('Rotas Registradas', 20, y);
    y += 8;

    const routesData = data.workDays.map(d => [
      formatDateBR(d.work_date),
      d.route_number || '-',
      d.total_packages?.toString() || '-',
      d.total_packages && d.successful_deliveries !== null
        ? `${d.successful_deliveries} (${successPercent(d.total_packages, d.successful_deliveries)}%)`
        : '-',
      formatBRL(Number(d.my_earning)),
      d.with_helper ? 'Sim' : 'Não',
      d.with_helper ? formatBRL(Number(d.helper_amount)) : '-',
      d.total_km?.toString() || '-',
      d.excess_km?.toString() || '-',
    ]);

    autoTable(doc, {
      startY: y,
      head: [['Data', 'Rota', 'Pacotes', 'Sucesso', 'Valor', 'Ajudante', 'Vlr Ajudante', 'KM', 'KM Exc.']],
      body: routesData,
      theme: 'striped',
      headStyles: { fillColor: [14, 165, 233], textColor: 255, fontSize: 7 },
      margin: { left: 10, right: 10 },
      styles: { fontSize: 7 },
      columnStyles: {
        0: { cellWidth: 20 },
        1: { cellWidth: 18 },
        2: { cellWidth: 15 },
        3: { cellWidth: 25 },
        4: { cellWidth: 25 },
        5: { cellWidth: 15 },
        6: { cellWidth: 20 },
        7: { cellWidth: 15 },
        8: { cellWidth: 18 },
      },
    });

    y = ((doc as any).lastAutoTable?.finalY ?? y) + 10;
  } else {
    doc.setFontSize(10);
    doc.setTextColor(148, 163, 184);
    doc.text('Nenhuma rota registrada nesta quinzena.', 20, y);
    y += 10;
  }

  // Despesas e Receitas
  if (data.expenseItems.length > 0) {
    // Check if we need a new page
    if (y > pageWidth * 1.3) {
      doc.addPage();
      y = 20;
    }

    doc.setFontSize(12);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text('Despesas e Receitas', 20, y);
    y += 8;

    const expenseData = data.expenseItems.map(e => [
      formatDateBR(e.expense_date),
      e.description,
      e.category,
      e.kind === 'receita' ? 'Receita' : 'Despesa',
      `${e.kind === 'receita' ? '+' : '-'}${formatBRL(Number(e.amount))}`,
    ]);

    autoTable(doc, {
      startY: y,
      head: [['Data', 'Descrição', 'Categoria', 'Tipo', 'Valor']],
      body: expenseData,
      theme: 'striped',
      headStyles: { fillColor: [245, 158, 11], textColor: 255 },
      margin: { left: 20, right: 20 },
    });

    y = ((doc as any).lastAutoTable?.finalY ?? y) + 10;
  } else {
    if (y > pageWidth * 1.3) {
      doc.addPage();
      y = 20;
    }
    doc.setFontSize(10);
    doc.setTextColor(148, 163, 184);
    doc.text('Nenhuma despesa ou receita registrada nesta quinzena.', 20, y);
    y += 10;
  }

  // Rodapé
  doc.setFontSize(8);
  doc.setTextColor(148, 163, 184);
  doc.text('Pagamento: Dias 11-25 recebe dia 30 | Dias 26-10 recebe dia 15', pageWidth / 2, y, { align: 'center' });
  y += 5;
  doc.text(`Gerado em ${new Date().toLocaleString('pt-BR')}`, pageWidth / 2, y, { align: 'center' });

  doc.save(fileName);
}

export function exportFortnightReportPDF(data: FortnightReportData, fileName = 'relatorio-quinzenas.pdf') {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();
  let y = 20;

  // Header
  doc.setFontSize(20);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(99, 102, 241);
  doc.text('Relatório de Quinzenas', pageWidth / 2, y, { align: 'center' });
  y += 10;

  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 116, 139);
  doc.text(`Entregas Mercado Livre - MEI - ${data.monthLabel}`, pageWidth / 2, y, { align: 'center' });
  y += 6;

  doc.setDrawColor(203, 213, 225);
  doc.line(20, y, pageWidth - 20, y);
  y += 10;

  // Resumo geral - Destacar Bruto Total
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text('Resumo do Mês', 20, y);
  y += 8;

  // Caixa de destaque para o Bruto Total
  const boxX = 20;
  const boxY = y;
  const boxW = pageWidth - 40;
  const boxH = 18;
  doc.setFillColor(99, 102, 241); // indigo-500
  doc.roundedRect(boxX, boxY, boxW, boxH, 3, 3, 'F');
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(255, 255, 255);
  doc.text(`Bruto Total: ${formatBRL(data.totals.gross)}`, boxX + 10, boxY + 12);
  y = boxY + boxH + 10;

  const summaryData = [
    ['Dias trabalhados', data.totals.daysWorked.toString()],
    ['Total de pacotes', data.totals.totalPackages.toString()],
    ['Entregas realizadas', data.totals.successful.toString()],
    ['Insucessos', data.totals.failures.toString()],
    ['Ajudante', formatBRL(data.totals.helper)],
    ['Receitas extras', formatBRL(data.totals.extraIncome)],
    ['Despesas', formatBRL(data.totals.expenses)],
    ['Líquido total', formatBRL(data.totals.net)],
  ];

  autoTable(doc, {
    startY: y,
    head: [['Métrica', 'Valor']],
    body: summaryData,
    theme: 'striped',
    headStyles: { fillColor: [99, 102, 241], textColor: 255 },
    margin: { left: 20, right: 20 },
  });

  y = ((doc as any).lastAutoTable?.finalY ?? y) + 15;

  // Detalhes por quinzena
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text('Detalhes por Quinzena', 20, y);
  y += 8;

  const statusColors: Record<FortnightPaymentStatus, [number, number, number]> = {
    paga: [5, 150, 105],
    pendente: [245, 158, 11],
    nao_paga: [225, 29, 72],
  };

  const statusLabels: Record<FortnightPaymentStatus, string> = {
    paga: 'Paga',
    pendente: 'Pendente',
    nao_paga: 'Não paga',
  };

  data.periods.forEach((p, idx) => {
    // Destacar Bruto da quinzena com caixa colorida
    const boxX = 20;
    const boxY = y;
    const boxW = pageWidth - 40;
    const boxH = 16;
    doc.setFillColor(14, 165, 233); // sky-500
    doc.roundedRect(boxX, boxY, boxW, boxH, 3, 3, 'F');
    doc.setFontSize(12);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(255, 255, 255);
    doc.text(`${p.period.rangeLabel} — Bruto: ${formatBRL(p.gross)}`, boxX + 10, boxY + 11);
    y = boxY + boxH + 8;

    const periodData = [
      ['Pagamento', formatDateBR(p.period.payDateISO)],
      ['Status', statusLabels[p.paymentStatus]],
      ['Dias trabalhados', p.daysWorked.toString()],
      ['Total de pacotes', p.totalPackages.toString()],
      ['Entregas realizadas', p.successful.toString()],
      ['Insucessos', p.failures.toString()],
      ['Taxa de sucesso', `${p.successRate.toFixed(2)}%`],
      ['Ajudante', formatBRL(p.helper)],
      ['Receitas extras', formatBRL(p.extraIncome)],
      ['Despesas', formatBRL(p.expenses)],
      ['Líquido', formatBRL(p.net)],
    ];

    if (p.paymentStatus === 'paga' && p.paidDate) {
      periodData.push(['Data pagamento', formatDateBR(p.paidDate)]);
    }
    if (p.paymentNotes) {
      periodData.push(['Observações', p.paymentNotes]);
    }

    autoTable(doc, {
      startY: y,
      head: [['Métrica', 'Valor']],
      body: periodData,
      theme: 'striped',
      headStyles: { fillColor: statusColors[p.paymentStatus], textColor: 255 },
      margin: { left: 20, right: 20 },
    });

    y = ((doc as any).lastAutoTable?.finalY ?? y) + 10;

    // Add page break if needed
    if (y > pageWidth * 1.3 && idx < data.periods.length - 1) {
      doc.addPage();
      y = 20;
    }
  });

  // Tabela consolidada
  if (data.periods.length > 0) {
    doc.setFontSize(12);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text('Consolidado', 20, y);
    y += 8;

    const consolidatedData = data.periods.map(p => [
      p.period.rangeLabel,
      formatDateBR(p.period.payDateISO),
      statusLabels[p.paymentStatus],
      p.daysWorked.toString(),
      p.totalPackages.toString(),
      p.successful.toString(),
      `${p.successRate.toFixed(2)}%`,
      formatBRL(p.gross),
      formatBRL(p.helper),
      formatBRL(p.extraIncome),
      formatBRL(p.expenses),
      formatBRL(p.net),
    ]);

    autoTable(doc, {
      startY: y,
      head: [['Período', 'Pagamento', 'Status', 'Dias', 'Pacotes', 'Sucesso', '%', 'Bruto', 'Ajudante', 'Extra', 'Despesas', 'Líquido']],
      body: consolidatedData,
      theme: 'striped',
      headStyles: { fillColor: [71, 85, 105], textColor: 255, fontSize: 7 },
      margin: { left: 10, right: 10 },
      styles: { fontSize: 7 },
      columnStyles: {
        0: { cellWidth: 28 },
        1: { cellWidth: 22 },
        2: { cellWidth: 20 },
      },
    });

    y = ((doc as any).lastAutoTable?.finalY ?? y) + 15;
  }

  // Rodapé
  doc.setFontSize(8);
  doc.setTextColor(148, 163, 184);
  doc.text('Pagamento: Dias 11-25 recebe dia 30 | Dias 26-10 recebe dia 15', pageWidth / 2, y, { align: 'center' });
  y += 5;
  doc.text(`Gerado em ${new Date().toLocaleString('pt-BR')}`, pageWidth / 2, y, { align: 'center' });

  doc.save(fileName);
}

export function exportPNRCalcPDF(data: PNRCalcData, fileName = 'relatorio-pnr.pdf') {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();
  let y = 20;

  // Header
  doc.setFontSize(20);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(245, 158, 11);
  doc.text('Calculadora PNR (Subtração)', pageWidth / 2, y, { align: 'center' });
  y += 10;

  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 116, 139);
  doc.text('Entregas Mercado Livre - MEI', pageWidth / 2, y, { align: 'center' });
  y += 6;

  doc.setDrawColor(203, 213, 225);
  doc.line(20, y, pageWidth - 20, y);
  y += 10;

  // Parâmetros de entrada
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text('Parâmetros Informados', 20, y);
  y += 8;

  const inputData = [
    ['Valor da diária (R$)', formatBRL(Number(data.dailyRate) || 0)],
    ['Total de pacotes', data.totalPackages],
    ['Entregas realizadas', data.successfulDeliveries],
    ['Qtd PNR', data.pnrQuantity],
    ['Valor PNR unitário (R$)', formatBRL(Number(data.pnrValue) || 0)],
  ];

  autoTable(doc, {
    startY: y,
    head: [['Parâmetro', 'Valor']],
    body: inputData,
    theme: 'striped',
    headStyles: { fillColor: [245, 158, 11], textColor: 255 },
    margin: { left: 20, right: 20 },
  });

  y = ((doc as any).lastAutoTable?.finalY ?? y) + 10;

  // Situação Atual
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text('Situação Atual', 20, y);
  y += 8;

  const statusData = [
    ['Faixa atual', data.currentTierLabel],
    ['Entregas', `${data.successNum}/${data.totalPk}`],
    ['% de sucesso', `${data.currentPercent}%`],
    ['Insucessos (volta p/ galpão)', data.normalFailures.toString()],
    [`PNR (${data.pnrQty}x R$ ${Number(data.pnrValue).toFixed(2).replace('.', ',')})`, formatBRL(data.pnrDeduction)],
  ];

  autoTable(doc, {
    startY: y,
    head: [['Métrica', 'Valor']],
    body: statusData,
    theme: 'striped',
    headStyles: { fillColor: [71, 85, 105], textColor: 255 },
    margin: { left: 20, right: 20 },
  });

  y = ((doc as any).lastAutoTable?.finalY ?? y) + 10;

  // Cálculo Financeiro
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text('Cálculo Financeiro', 20, y);
  y += 8;

  const financialData = [
    ['Bruto estimado (pela faixa)', formatBRL(data.currentValue)],
    ['- PNR', `-${formatBRL(data.pnrDeduction)}`],
    ['= Líquido real', formatBRL(data.netValue)],
  ];

  autoTable(doc, {
    startY: y,
    head: [['Descrição', 'Valor']],
    body: financialData,
    theme: 'striped',
    headStyles: { fillColor: [5, 150, 105], textColor: 255 },
    margin: { left: 20, right: 20 },
  });

  y = ((doc as any).lastAutoTable?.finalY ?? y) + 10;

  // Próxima Faixa (se aplicável)
  if (data.nextTierInfo) {
    doc.setFontSize(12);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(2, 132, 199);
    doc.text(`Próxima Faixa: ${data.nextTierInfo.tierLabel}`, 20, y);
    y += 8;

    const nextData = [
      ['Entregas necessárias', data.nextTierInfo.neededSuccesses.toString()],
      ['Entregas extras necessárias', data.nextTierInfo.additionalSuccessesNeeded.toString()],
      ['Novo bruto', formatBRL(data.nextTierInfo.nextValue)],
      ['Novo líquido', formatBRL(data.nextTierInfo.nextNetValue)],
      ['Ganho líquido extra', `+${formatBRL(data.nextTierInfo.gain)}`],
    ];

    autoTable(doc, {
      startY: y,
      head: [['Métrica', 'Valor']],
      body: nextData,
      theme: 'striped',
      headStyles: { fillColor: [2, 132, 199], textColor: 255 },
      margin: { left: 20, right: 20 },
    });

    y = ((doc as any).lastAutoTable?.finalY ?? y) + 10;
  }

  // Alerta de Queda de Faixa (se aplicável)
  if (data.dropTierInfo && data.dropTierInfo.failuresBeforeDrop > 0) {
    doc.setFontSize(12);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(225, 29, 72);
    doc.text(`⚠ Cuidado: ${data.dropTierInfo.failuresBeforeDrop} insucesso(s) a mais cai para ${data.dropTierInfo.tierLabel}`, 20, y);
    y += 8;

    const dropData = [
      ['Bruto atual', formatBRL(data.currentValue)],
      ['Bruto se cair', formatBRL(data.dropTierInfo.prevValue)],
      ['Líquido atual', formatBRL(data.netValue)],
      ['Perda líquida', `-${formatBRL(data.dropTierInfo.loss)}`],
    ];

    autoTable(doc, {
      startY: y,
      head: [['Métrica', 'Valor']],
      body: dropData,
      theme: 'striped',
      headStyles: { fillColor: [225, 29, 72], textColor: 255 },
      margin: { left: 20, right: 20 },
    });

    y = ((doc as any).lastAutoTable?.finalY ?? y) + 10;
  }

  // Simulação Rápida
  if (data.quickRefRows.length > 0) {
    doc.setFontSize(12);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text('Simulação: Impacto de Cada Entrega Extra/Perdida', 20, y);
    y += 8;

    const simData = data.quickRefRows.map(r => [
      r.deliveries,
      `${r.percent}%`,
      r.tierLabel,
      formatBRL(r.brute),
      formatBRL(r.liquid),
      r.delta > 0 ? `+${formatBRL(r.delta)}` : formatBRL(r.delta),
    ]);

    autoTable(doc, {
      startY: y,
      head: [['Entregas', '%', 'Faixa', 'Bruto', 'Líquido', 'Δ Líquido']],
      body: simData,
      theme: 'striped',
      headStyles: { fillColor: [71, 85, 105], textColor: 255 },
      margin: { left: 20, right: 20 },
    });

    y = ((doc as any).lastAutoTable?.finalY ?? y) + 10;
  }

  // Rodapé
  doc.setFontSize(8);
  doc.setTextColor(148, 163, 184);
  doc.text('Valores baseados na tabela padrão: ≥95% = 100%, 93-94% = 86%, 91-92% = 82%, ≤90% = 0%', pageWidth / 2, y, { align: 'center' });
  y += 5;
  doc.text(`Gerado em ${new Date().toLocaleString('pt-BR')}`, pageWidth / 2, y, { align: 'center' });

  doc.save(fileName);
}
