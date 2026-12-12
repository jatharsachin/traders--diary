
export function formatLocalYYYYMMDD(d: Date = new Date()): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseLocalYYYYMMDD(dateStr: string): Date {
  if (!dateStr) return new Date();
  const [y, m, d] = dateStr.substring(0, 10).split('-').map(Number);
  if (isNaN(y) || isNaN(m) || isNaN(d)) return new Date();
  return new Date(y, m - 1, d);
}

export function getFinancialYear(dateStr: string): string {
  if (!dateStr || dateStr.length < 10) return 'Unknown';
  const parts = dateStr.split('-');
  const year = parseInt(parts[0], 10);
  const month = parseInt(parts[1], 10) - 1; // 0-indexed: 3 = April
  if (isNaN(year) || isNaN(month)) return 'Unknown';
  
  if (month >= 3) {
    return `FY ${year}-${(year + 1).toString().slice(-2)}`;
  } else {
    return `FY ${year - 1}-${year.toString().slice(-2)}`;
  }
}

export function filterTradesByFY<T extends { date: string; exitDate?: string }>(records: T[], fy: string): T[] {
  if (fy === 'All') return records;
  const match = fy.match(/FY (\d{4})/);
  if (!match) return records;
  const startYear = parseInt(match[1], 10);
  const endYear = startYear + 1;

  const startStr = `${startYear}-04-01`;
  const endStr = `${endYear}-03-31`;

  return records.filter((t) => {
    const d = (t.exitDate || t.date || '').substring(0, 10);
    return d >= startStr && d <= endStr;
  });
}

export function getCurrentLiveFY(): string {
  const today = new Date();
  const year = today.getFullYear();
  const month = today.getMonth(); // 0-indexed: 3 = April
  if (month >= 3) {
    return `FY ${year}-${(year + 1).toString().slice(-2)}`;
  } else {
    return `FY ${year - 1}-${year.toString().slice(-2)}`;
  }
}

// Build the menu from unfiltered records so account and segment filters never hide a year.
export function financialYearOptions(
  groups: ReadonlyArray<ReadonlyArray<{ date: string; exitDate?: string }>>,
  noteDates: string[],
  reviewWeeks: string[],
  current = getCurrentLiveFY(),
): string[] {
  const years = new Set([current]);
  function include(date?: string) {
    if (typeof date !== 'string' || !/^\d{4}-(0[1-9]|1[0-2])-\d{2}/.test(date)) return;
    years.add(getFinancialYear(date));
  }
  for (const group of groups) {
    for (const record of group) {
      include(record?.date);
      include(record?.exitDate);
    }
  }
  noteDates.forEach(include);
  for (const week of reviewWeeks) {
    const match = /^(\d{4})-W\d{2}$/.exec(week);
    if (match) include(match[1] + '-04-01');
  }
  return ['All', ...Array.from(years).sort()];
}

export function formatTimeToAMPM(timeStr: string): string {
  if (!timeStr) return '';
  const trimmed = timeStr.trim();
  if (/AM|PM/i.test(trimmed)) return trimmed;
  const parts = trimmed.split(':');
  if (parts.length < 2) return trimmed;
  
  let hours = parseInt(parts[0], 10);
  const minutes = (parts[1].split(' ')[0] || '').padStart(2, '0');
  
  if (isNaN(hours)) return trimmed;
  
  const ampm = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12;
  hours = hours ? hours : 12; // the hour '0' should be '12'
  
  const formattedHours = hours.toString().padStart(2, '0');
  
  return `${formattedHours}:${minutes} ${ampm}`;
}
