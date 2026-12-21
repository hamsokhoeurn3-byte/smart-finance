import ExcelJS from "exceljs";
import type {
  MonthlyReportData,
  ReportTransactionRow,
} from "@/lib/monthly-reports";

const COLORS = {
  navy: "FF1E293B",
  indigo: "FF3730A3",
  indigoSoft: "FFEEF2FF",
  slateHeader: "FF334155",
  zebra: "FFF8FAFC",
  border: "FFCBD5E1",
  white: "FFFFFFFF",
  textDark: "FF0F172A",
  textMuted: "FF475569",
  emeraldText: "FF047857",
  emeraldBg: "FFECFDF5",
  amberText: "FFB45309",
  amberBg: "FFFFFBEB",
  roseText: "FFBE123C",
  roseBg: "FFFFF1F2",
};

const THIN_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: "thin", color: { argb: COLORS.border } },
  bottom: { style: "thin", color: { argb: COLORS.border } },
  left: { style: "thin", color: { argb: COLORS.border } },
  right: { style: "thin", color: { argb: COLORS.border } },
};

function currencyNumFmt(currency: string): string {
  const symMap: Record<string, string> = {
    USD: "$",
    EUR: "€",
    GBP: "£",
    JPY: "¥",
    AUD: "A$",
    CAD: "C$",
    SGD: "S$",
  };
  const sym = symMap[currency.toUpperCase()];
  if (sym) {
    return `"${sym}"#,##0.00;[Red]("${sym}"#,##0.00);"-"`;
  }
  return `#,##0.00 " ${currency.toUpperCase()}";[Red](#,##0.00 " ${currency.toUpperCase()}");"-"`;
}

function styleBanner(
  ws: ExcelJS.Worksheet,
  colCount: number,
  title: string,
  subtitle: string
) {
  ws.mergeCells(1, 1, 1, colCount);
  const titleCell = ws.getCell(1, 1);
  titleCell.value = title;
  titleCell.font = { name: "Calibri", size: 15, bold: true, color: { argb: COLORS.white } };
  titleCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: COLORS.navy } };
  titleCell.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
  ws.getRow(1).height = 30;

  ws.mergeCells(2, 1, 2, colCount);
  const subCell = ws.getCell(2, 1);
  subCell.value = subtitle;
  subCell.font = { name: "Calibri", size: 10, italic: true, color: { argb: COLORS.indigo } };
  subCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: COLORS.indigoSoft } };
  subCell.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
  ws.getRow(2).height = 20;
}

function styleTableHeader(row: ExcelJS.Row, colCount: number) {
  row.height = 22;
  for (let c = 1; c <= colCount; c++) {
    const cell = row.getCell(c);
    cell.font = { name: "Calibri", size: 10, bold: true, color: { argb: COLORS.white } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: COLORS.slateHeader } };
    cell.alignment = { vertical: "middle", horizontal: c === 1 ? "left" : "left" };
    cell.border = THIN_BORDER;
  }
}

function styleDataRow(row: ExcelJS.Row, colCount: number, zebra: boolean) {
  row.height = 20;
  for (let c = 1; c <= colCount; c++) {
    const cell = row.getCell(c);
    cell.font = { name: "Calibri", size: 10, color: { argb: COLORS.textDark } };
    if (zebra) {
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: COLORS.zebra } };
    }
    cell.border = THIN_BORDER;
    cell.alignment = { vertical: "middle" };
  }
}

function styleTotalRow(row: ExcelJS.Row, colCount: number) {
  row.height = 22;
  for (let c = 1; c <= colCount; c++) {
    const cell = row.getCell(c);
    cell.font = { name: "Calibri", size: 10, bold: true, color: { argb: COLORS.navy } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: COLORS.indigoSoft } };
    cell.border = {
      top: { style: "medium", color: { argb: COLORS.navy } },
      bottom: { style: "double", color: { argb: COLORS.navy } },
      left: { style: "thin", color: { argb: COLORS.border } },
      right: { style: "thin", color: { argb: COLORS.border } },
    };
    cell.alignment = { vertical: "middle" };
  }
}

export async function buildMonthlyReportExcelBuffer(
  report: MonthlyReportData,
  allRows: ReportTransactionRow[]
): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "Smart Finance";
  wb.created = new Date(report.generatedAt);
  wb.modified = new Date(report.generatedAt);

  const curFmt = currencyNumFmt(report.currency);
  const pctFmt = "0.0%";
  const dateFmt = "yyyy-mm-dd";
  const subtitle = `Reporting Period: ${report.period.label}  |  Generated: ${report.generatedAt.slice(0, 10)}  |  Currency: ${report.currency}  |  Plan: ${report.planName}`;

  // =========================================================================
  // SHEET 1: Executive Summary
  // =========================================================================
  const s1 = wb.addWorksheet("Executive Summary", {
    views: [{ state: "frozen", ySplit: 4 }],
  });
  s1.columns = [
    { width: 32 },
    { width: 20 },
    { width: 20 },
    { width: 22 },
  ];
  styleBanner(s1, 4, "SMART FINANCE — EXECUTIVE MONTHLY REPORT", subtitle);

  const s1Header = s1.getRow(4);
  s1Header.values = ["Financial Metric", report.period.label, report.period.previousLabel, "Change"];
  styleTableHeader(s1Header, 4);

  const summaryRows: Array<[string, number, number | null, number | null, "cur" | "pct" | "int"]> = [
    ["Total Income", report.summary.totalIncome, report.previousComparison.previousIncome, report.previousComparison.incomeDelta, "cur"],
    ["Total Expenses", report.summary.totalExpenses, report.previousComparison.previousExpenses, report.previousComparison.expenseDelta, "cur"],
    ["Net Cash Flow", report.summary.netCashFlow, report.previousComparison.previousNetCashFlow, report.previousComparison.netCashFlowDelta, "cur"],
    ["Savings Rate", report.summary.savingsRatePercent / 100, report.previousComparison.previousSavingsRatePercent / 100, report.previousComparison.savingsRateDeltaPoints / 100, "pct"],
    ["Total Budget", report.summary.totalBudget, null, null, "cur"],
    ["Budget Actual Spending", report.summary.totalBudgetSpent, null, null, "cur"],
    ["Remaining Budget", report.summary.remainingBudget, null, null, "cur"],
    ["Income Transaction Count", report.incomeAnalysis.transactionCount, null, null, "int"],
    ["Expense Transaction Count", report.expenseAnalysis.transactionCount, null, null, "int"],
    ["Excluded Internal Transfers", report.summary.excludedTransfersCount, null, null, "int"],
  ];

  summaryRows.forEach(([label, curVal, prevVal, diffVal, fmt], idx) => {
    const r = s1.getRow(5 + idx);
    r.values = [label, curVal, prevVal ?? "—", diffVal ?? "—"];
    styleDataRow(r, 4, idx % 2 === 1);
    const numFormat = fmt === "cur" ? curFmt : fmt === "pct" ? pctFmt : "#,##0";
    r.getCell(2).numFmt = numFormat;
    r.getCell(2).alignment = { horizontal: "right", vertical: "middle" };
    if (prevVal !== null) {
      r.getCell(3).numFmt = numFormat;
      r.getCell(3).alignment = { horizontal: "right", vertical: "middle" };
    } else {
      r.getCell(3).alignment = { horizontal: "center", vertical: "middle" };
    }
    if (diffVal !== null) {
      r.getCell(4).numFmt = numFormat;
      r.getCell(4).alignment = { horizontal: "right", vertical: "middle" };
      const isExpense = label === "Total Expenses";
      const good = isExpense ? diffVal <= 0 : diffVal >= 0;
      if (diffVal !== 0) {
        r.getCell(4).font = {
          name: "Calibri",
          size: 10,
          bold: true,
          color: { argb: good ? COLORS.emeraldText : COLORS.roseText },
        };
      }
    } else {
      r.getCell(4).alignment = { horizontal: "center", vertical: "middle" };
    }
    if (label === "Net Cash Flow" || label === "Remaining Budget") {
      r.getCell(1).font = { name: "Calibri", size: 10, bold: true, color: { argb: COLORS.navy } };
      r.getCell(2).font = {
        name: "Calibri",
        size: 10,
        bold: true,
        color: { argb: curVal >= 0 ? COLORS.emeraldText : COLORS.roseText },
      };
    }
  });

  // Insights block on Executive Summary
  const insightStart = 5 + summaryRows.length + 2;
  s1.mergeCells(insightStart, 1, insightStart, 4);
  const insTitle = s1.getCell(insightStart, 1);
  insTitle.value = "KEY FINANCIAL INSIGHTS";
  insTitle.font = { name: "Calibri", size: 11, bold: true, color: { argb: COLORS.white } };
  insTitle.fill = { type: "pattern", pattern: "solid", fgColor: { argb: COLORS.indigo } };
  insTitle.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
  s1.getRow(insightStart).height = 22;

  report.insights.forEach((ins, idx) => {
    const rIdx = insightStart + 1 + idx;
    s1.mergeCells(rIdx, 1, rIdx, 4);
    const cell = s1.getCell(rIdx, 1);
    cell.value = `• ${ins.text}`;
    cell.font = { name: "Calibri", size: 10, color: { argb: COLORS.textDark } };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: {
        argb:
          ins.tone === "positive"
            ? COLORS.emeraldBg
            : ins.tone === "warning"
              ? COLORS.amberBg
              : COLORS.zebra,
      },
    };
    cell.border = THIN_BORDER;
    s1.getRow(rIdx).height = 20;
  });

  // =========================================================================
  // SHEET 2: Income
  // =========================================================================
  const s2 = wb.addWorksheet("Income", {
    views: [{ state: "frozen", ySplit: 4 }],
  });
  s2.columns = [
    { width: 15 },
    { width: 38 },
    { width: 22 },
    { width: 18 },
  ];
  styleBanner(s2, 4, `INCOME DETAILS — ${report.period.label.toUpperCase()}`, subtitle);

  const s2Header = s2.getRow(4);
  s2Header.values = ["Date", "Description", "Category", "Amount"];
  styleTableHeader(s2Header, 4);

  const incomeRows = allRows.filter((t) => !t.isTransfer && t.type === "INCOME");
  let s2RowIdx = 5;
  if (incomeRows.length === 0) {
    const r = s2.getRow(s2RowIdx++);
    r.values = ["—", "No income transactions recorded for this period", "—", 0];
    styleDataRow(r, 4, false);
    r.getCell(4).numFmt = curFmt;
  } else {
    incomeRows.forEach((tx, idx) => {
      const r = s2.getRow(s2RowIdx++);
      r.values = [new Date(tx.date), tx.description, tx.category, tx.amount];
      styleDataRow(r, 4, idx % 2 === 1);
      r.getCell(1).numFmt = dateFmt;
      r.getCell(4).numFmt = curFmt;
      r.getCell(4).alignment = { horizontal: "right", vertical: "middle" };
    });
  }

  const s2Total = s2.getRow(s2RowIdx++);
  s2Total.values = ["TOTAL", `${report.incomeAnalysis.transactionCount} income transactions`, "", report.incomeAnalysis.total];
  styleTotalRow(s2Total, 4);
  s2Total.getCell(4).numFmt = curFmt;
  s2Total.getCell(4).alignment = { horizontal: "right", vertical: "middle" };

  // Income Category Totals table
  s2RowIdx += 2;
  const s2CatHeader = s2.getRow(s2RowIdx++);
  s2CatHeader.values = ["Income Category", "Transaction Count", "Share (%)", "Category Total"];
  styleTableHeader(s2CatHeader, 4);
  report.incomeAnalysis.byCategory.forEach((c, idx) => {
    const r = s2.getRow(s2RowIdx++);
    r.values = [c.category, c.transactionCount, c.sharePercent / 100, c.amount];
    styleDataRow(r, 4, idx % 2 === 1);
    r.getCell(2).alignment = { horizontal: "right", vertical: "middle" };
    r.getCell(3).numFmt = pctFmt;
    r.getCell(3).alignment = { horizontal: "right", vertical: "middle" };
    r.getCell(4).numFmt = curFmt;
    r.getCell(4).alignment = { horizontal: "right", vertical: "middle" };
  });

  // =========================================================================
  // SHEET 3: Expenses
  // =========================================================================
  const s3 = wb.addWorksheet("Expenses", {
    views: [{ state: "frozen", ySplit: 4 }],
  });
  s3.columns = [
    { width: 15 },
    { width: 38 },
    { width: 22 },
    { width: 18 },
  ];
  styleBanner(s3, 4, `EXPENSE DETAILS — ${report.period.label.toUpperCase()}`, subtitle);

  const s3Header = s3.getRow(4);
  s3Header.values = ["Date", "Description", "Category", "Amount"];
  styleTableHeader(s3Header, 4);

  const expenseRows = allRows.filter((t) => !t.isTransfer && t.type === "EXPENSE");
  let s3RowIdx = 5;
  if (expenseRows.length === 0) {
    const r = s3.getRow(s3RowIdx++);
    r.values = ["—", "No expense transactions recorded for this period", "—", 0];
    styleDataRow(r, 4, false);
    r.getCell(4).numFmt = curFmt;
  } else {
    expenseRows.forEach((tx, idx) => {
      const r = s3.getRow(s3RowIdx++);
      r.values = [new Date(tx.date), tx.description, tx.category, tx.amount];
      styleDataRow(r, 4, idx % 2 === 1);
      r.getCell(1).numFmt = dateFmt;
      r.getCell(4).numFmt = curFmt;
      r.getCell(4).alignment = { horizontal: "right", vertical: "middle" };
    });
  }

  const s3Total = s3.getRow(s3RowIdx++);
  s3Total.values = ["TOTAL", `${report.expenseAnalysis.transactionCount} expense transactions`, "", report.expenseAnalysis.total];
  styleTotalRow(s3Total, 4);
  s3Total.getCell(4).numFmt = curFmt;
  s3Total.getCell(4).alignment = { horizontal: "right", vertical: "middle" };

  // Expense Category Totals & Spending Percentages
  s3RowIdx += 2;
  const s3CatHeader = s3.getRow(s3RowIdx++);
  s3CatHeader.values = ["Expense Category", "Transaction Count", "Spending %", "Category Total"];
  styleTableHeader(s3CatHeader, 4);
  report.expenseAnalysis.byCategory.forEach((c, idx) => {
    const r = s3.getRow(s3RowIdx++);
    r.values = [c.category, c.transactionCount, c.sharePercent / 100, c.amount];
    styleDataRow(r, 4, idx % 2 === 1);
    r.getCell(2).alignment = { horizontal: "right", vertical: "middle" };
    r.getCell(3).numFmt = pctFmt;
    r.getCell(3).alignment = { horizontal: "right", vertical: "middle" };
    r.getCell(4).numFmt = curFmt;
    r.getCell(4).alignment = { horizontal: "right", vertical: "middle" };
  });

  // =========================================================================
  // SHEET 4: Budget Performance
  // =========================================================================
  const s4 = wb.addWorksheet("Budget Performance", {
    views: [{ state: "frozen", ySplit: 4 }],
  });
  s4.columns = [
    { width: 28 },
    { width: 18 },
    { width: 18 },
    { width: 18 },
    { width: 16 },
    { width: 16 },
  ];
  styleBanner(s4, 6, `BUDGET PERFORMANCE — ${report.period.label.toUpperCase()}`, subtitle);

  const s4Header = s4.getRow(4);
  s4Header.values = [
    "Budget Name",
    "Budget Limit",
    "Actual Spending",
    "Remaining Balance",
    "Utilization %",
    "Budget Status",
  ];
  styleTableHeader(s4Header, 6);

  let s4RowIdx = 5;
  if (report.budgetPerformance.items.length === 0) {
    const r = s4.getRow(s4RowIdx++);
    r.values = ["No monthly budgets configured", 0, 0, 0, 0, "N/A"];
    styleDataRow(r, 6, false);
    r.getCell(2).numFmt = curFmt;
    r.getCell(3).numFmt = curFmt;
    r.getCell(4).numFmt = curFmt;
    r.getCell(5).numFmt = pctFmt;
  } else {
    report.budgetPerformance.items.forEach((b, idx) => {
      const r = s4.getRow(s4RowIdx++);
      const statusLabel =
        b.status === "OVER_BUDGET"
          ? "Over Budget"
          : b.status === "WARNING"
            ? "Warning"
            : "On Track";
      r.values = [
        b.name,
        b.limit,
        b.spent,
        b.remaining,
        b.utilizationPercent / 100,
        statusLabel,
      ];
      styleDataRow(r, 6, idx % 2 === 1);
      r.getCell(2).numFmt = curFmt;
      r.getCell(3).numFmt = curFmt;
      r.getCell(4).numFmt = curFmt;
      r.getCell(5).numFmt = pctFmt;
      for (const c of [2, 3, 4, 5]) {
        r.getCell(c).alignment = { horizontal: "right", vertical: "middle" };
      }

      // Conditional status styling
      const statusCell = r.getCell(6);
      statusCell.alignment = { horizontal: "center", vertical: "middle" };
      if (b.status === "OVER_BUDGET") {
        statusCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: COLORS.roseBg } };
        statusCell.font = { name: "Calibri", size: 10, bold: true, color: { argb: COLORS.roseText } };
      } else if (b.status === "WARNING") {
        statusCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: COLORS.amberBg } };
        statusCell.font = { name: "Calibri", size: 10, bold: true, color: { argb: COLORS.amberText } };
      } else {
        statusCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: COLORS.emeraldBg } };
        statusCell.font = { name: "Calibri", size: 10, bold: true, color: { argb: COLORS.emeraldText } };
      }

      if (b.remaining < 0) {
        r.getCell(4).font = { name: "Calibri", size: 10, bold: true, color: { argb: COLORS.roseText } };
      }
    });
  }

  const s4Total = s4.getRow(s4RowIdx++);
  s4Total.values = [
    "TOTAL BUDGETS",
    report.budgetPerformance.totalBudget,
    report.budgetPerformance.totalSpent,
    report.budgetPerformance.totalRemaining,
    report.budgetPerformance.overallUtilizationPercent / 100,
    "",
  ];
  styleTotalRow(s4Total, 6);
  s4Total.getCell(2).numFmt = curFmt;
  s4Total.getCell(3).numFmt = curFmt;
  s4Total.getCell(4).numFmt = curFmt;
  s4Total.getCell(5).numFmt = pctFmt;
  for (const c of [2, 3, 4, 5]) {
    s4Total.getCell(c).alignment = { horizontal: "right", vertical: "middle" };
  }

  // =========================================================================
  // SHEET 5: Transactions
  // =========================================================================
  const s5 = wb.addWorksheet("Transactions", {
    views: [{ state: "frozen", ySplit: 4 }],
  });
  s5.columns = [
    { width: 14 },
    { width: 38 },
    { width: 16 },
    { width: 20 },
    { width: 14 },
    { width: 18 },
    { width: 12 },
  ];
  styleBanner(s5, 7, `MONTHLY TRANSACTIONS — ${report.period.label.toUpperCase()}`, subtitle);

  const s5Header = s5.getRow(4);
  s5Header.values = ["Date", "Description", "Type", "Category", "Status", "Amount", "Currency"];
  styleTableHeader(s5Header, 7);
  s5.autoFilter = "A4:G4";

  let s5RowIdx = 5;
  if (allRows.length === 0) {
    const r = s5.getRow(s5RowIdx++);
    r.values = ["—", "No transactions recorded for this period", "—", "—", "—", 0, report.currency];
    styleDataRow(r, 7, false);
    r.getCell(6).numFmt = curFmt;
  } else {
    allRows.forEach((tx, idx) => {
      const r = s5.getRow(s5RowIdx++);
      const signedAmount = tx.isTransfer
        ? tx.amount
        : tx.type === "EXPENSE"
          ? -tx.amount
          : tx.amount;
      r.values = [
        new Date(tx.date),
        tx.description,
        tx.isTransfer ? "TRANSFER" : tx.type,
        tx.category,
        tx.status,
        signedAmount,
        report.currency,
      ];
      styleDataRow(r, 7, idx % 2 === 1);
      r.getCell(1).numFmt = dateFmt;
      r.getCell(6).numFmt = curFmt;
      r.getCell(6).alignment = { horizontal: "right", vertical: "middle" };
      r.getCell(6).font = {
        name: "Calibri",
        size: 10,
        bold: true,
        color: {
          argb: tx.isTransfer
            ? COLORS.textMuted
            : tx.type === "INCOME"
              ? COLORS.emeraldText
              : COLORS.roseText,
        },
      };
    });
  }

  const s5Total = s5.getRow(s5RowIdx++);
  s5Total.values = [
    "NET TOTAL",
    `${allRows.length} total records (${report.summary.excludedTransfersCount} transfers excluded)`,
    "",
    "",
    "",
    report.summary.netCashFlow,
    report.currency,
  ];
  styleTotalRow(s5Total, 7);
  s5Total.getCell(6).numFmt = curFmt;
  s5Total.getCell(6).alignment = { horizontal: "right", vertical: "middle" };

  // =========================================================================
  // SHEET 6: Monthly Comparison
  // =========================================================================
  const s6 = wb.addWorksheet("Monthly Comparison", {
    views: [{ state: "frozen", ySplit: 4 }],
  });
  s6.columns = [
    { width: 26 },
    { width: 20 },
    { width: 20 },
    { width: 20 },
    { width: 18 },
  ];
  styleBanner(
    s6,
    5,
    `MONTHLY COMPARISON — ${report.period.label.toUpperCase()} VS ${report.period.previousLabel.toUpperCase()}`,
    subtitle
  );

  const s6Header = s6.getRow(4);
  s6Header.values = [
    "Metric",
    report.period.label,
    report.period.previousLabel,
    "Difference",
    "% / Pts Change",
  ];
  styleTableHeader(s6Header, 5);

  const compRows: Array<[string, number, number, number, string | number, "cur" | "pct"]> = [
    [
      "Total Income",
      report.summary.totalIncome,
      report.previousComparison.previousIncome,
      report.previousComparison.incomeDelta,
      report.previousComparison.incomeDeltaPercent !== null
        ? report.previousComparison.incomeDeltaPercent / 100
        : "N/A",
      "cur",
    ],
    [
      "Total Expenses",
      report.summary.totalExpenses,
      report.previousComparison.previousExpenses,
      report.previousComparison.expenseDelta,
      report.previousComparison.expenseDeltaPercent !== null
        ? report.previousComparison.expenseDeltaPercent / 100
        : "N/A",
      "cur",
    ],
    [
      "Net Cash Flow",
      report.summary.netCashFlow,
      report.previousComparison.previousNetCashFlow,
      report.previousComparison.netCashFlowDelta,
      "N/A",
      "cur",
    ],
    [
      "Savings Rate",
      report.summary.savingsRatePercent / 100,
      report.previousComparison.previousSavingsRatePercent / 100,
      report.previousComparison.savingsRateDeltaPoints / 100,
      `${report.previousComparison.savingsRateDeltaPoints >= 0 ? "+" : ""}${report.previousComparison.savingsRateDeltaPoints} pts`,
      "pct",
    ],
  ];

  compRows.forEach(([metric, curVal, prevVal, diff, pct, kind], idx) => {
    const r = s6.getRow(5 + idx);
    r.values = [metric, curVal, prevVal, diff, pct];
    styleDataRow(r, 5, idx % 2 === 1);
    const fmt = kind === "cur" ? curFmt : pctFmt;
    r.getCell(2).numFmt = fmt;
    r.getCell(3).numFmt = fmt;
    r.getCell(4).numFmt = fmt;
    for (const c of [2, 3, 4, 5]) {
      r.getCell(c).alignment = { horizontal: "right", vertical: "middle" };
    }
    if (typeof pct === "number") {
      r.getCell(5).numFmt = pctFmt;
    }
    if (diff !== 0) {
      const isExpense = metric === "Total Expenses";
      const good = isExpense ? diff < 0 : diff > 0;
      r.getCell(4).font = {
        name: "Calibri",
        size: 10,
        bold: true,
        color: { argb: good ? COLORS.emeraldText : COLORS.roseText },
      };
    }
  });

  const arrayBuffer = await wb.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}
