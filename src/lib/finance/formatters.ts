/**
 * Indian currency and financial formatting utilities.
 * Independent of any UI framework.
 */

export function formatINR(amount: number, decimals = 0): string {
  if (!Number.isFinite(amount)) return '₹0';
  const sign = amount < 0 ? '-' : '';
  const abs = Math.abs(amount);
  const formatted = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(abs);
  return `${sign}₹${formatted}`;
}

export function formatINRCompact(amount: number): string {
  if (!Number.isFinite(amount)) return '₹0';
  const sign = amount < 0 ? '-' : '';
  const abs = Math.abs(amount);
  if (abs >= 1_00_00_000) {
    return `${sign}₹${(abs / 1_00_00_000).toFixed(2)} Cr`;
  }
  if (abs >= 1_00_000) {
    return `${sign}₹${(abs / 1_00_000).toFixed(2)} L`;
  }
  if (abs >= 1_000) {
    return `${sign}₹${(abs / 1_000).toFixed(1)} K`;
  }
  return formatINR(amount, 0);
}

export function formatPercent(value: number, decimals = 2): string {
  if (!Number.isFinite(value)) return '0.00%';
  return `${value.toFixed(decimals)}%`;
}

export function formatTenure(months: number): string {
  if (!Number.isFinite(months) || months <= 0) return '0 mos';
  const rounded = Math.round(months);
  const yrs = Math.floor(rounded / 12);
  const rem = rounded % 12;
  if (yrs === 0) return `${rem} mo${rem === 1 ? '' : 's'}`;
  if (rem === 0) return `${yrs} yr${yrs === 1 ? '' : 's'}`;
  return `${yrs}y ${rem}m`;
}

export function addMonthsToDate(startDateStr: string, monthsToAdd: number): string {
  const base = startDateStr ? new Date(startDateStr) : new Date();
  if (Number.isNaN(base.getTime())) {
    const now = new Date();
    now.setMonth(now.getMonth() + Math.max(0, Math.round(monthsToAdd)));
    return now.toISOString().slice(0, 7);
  }
  const d = new Date(base.getFullYear(), base.getMonth() + Math.round(monthsToAdd), 1);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export function formatMonthYear(yyyyMm: string): string {
  if (!yyyyMm) return '—';
  const parts = yyyyMm.split('-');
  if (parts.length < 2) return yyyyMm;
  const year = Number(parts[0]);
  const month = Number(parts[1]) - 1;
  const date = new Date(year, month, 1);
  if (Number.isNaN(date.getTime())) return yyyyMm;
  return date.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
}

export function getIndianFinancialYear(yyyyMm: string): string {
  const [yStr, mStr] = yyyyMm.split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  if (!Number.isFinite(year) || !Number.isFinite(month)) return 'FY Unknown';
  // Indian FY runs April (4) to March (3)
  const fyStart = month >= 4 ? year : year - 1;
  const fyEndShort = String((fyStart + 1) % 100).padStart(2, '0');
  return `FY ${fyStart}-${fyEndShort}`;
}
