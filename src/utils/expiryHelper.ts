import { OFFICIAL_EXPIRY_RULES, OFFICIAL_MARKET_HOLIDAYS } from '../data/expiryCalendar';
import { formatLocalYYYYMMDD, parseLocalYYYYMMDD } from './fyHelper';

export type ExpiryKind = 'none' | 'weekly' | 'monthly';

const SORTED_EXPIRY_RULES = [...OFFICIAL_EXPIRY_RULES].sort(
  (a, b) => b.symbolRoot.length - a.symbolRoot.length
);

function findMatchingRule(symbol: string) {
  const symUpper = (symbol || '').toUpperCase().trim();
  if (!symUpper) return undefined;
  return SORTED_EXPIRY_RULES.find((rule) => {
    const idx = symUpper.indexOf(rule.symbolRoot);
    if (idx === -1) return false;
    const beforeOk = idx === 0 || !/[A-Z0-9]/.test(symUpper[idx - 1]);
    const afterIdx = idx + rule.symbolRoot.length;
    const afterOk = afterIdx === symUpper.length || !/[A-Z0-9]/.test(symUpper[afterIdx]);
    return beforeOk && afterOk;
  });
}

function isTradingHoliday(dateStr: string): boolean {
  return OFFICIAL_MARKET_HOLIDAYS.includes(dateStr.substring(0, 10));
}

function getEffectiveWeekdayDate(d: Date): Date {
  let cursor = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  while (cursor.getDay() === 0 || cursor.getDay() === 6 || isTradingHoliday(formatLocalYYYYMMDD(cursor))) {
    cursor = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate() - 1);
  }
  return cursor;
}

export function getExpiryKind(symbol: string, dateStr: string): ExpiryKind {
  if (!symbol || !dateStr) return 'none';
  const cleanDate = dateStr.substring(0, 10);
  if (isTradingHoliday(cleanDate)) return 'none';

  const d = parseLocalYYYYMMDD(cleanDate);
  if (isNaN(d.getTime())) return 'none';

  const rule = findMatchingRule(symbol);
  if (rule) {
    const targetDay = rule.expiryDayOfWeek;
    // Find scheduled expiry in this week (could be today or shifted earlier if holiday)
    const year = d.getFullYear();
    const month = d.getMonth();

    // Last occurrence of targetDay in this month
    const lastDayOfMonth = new Date(year, month + 1, 0);
    const offsetBack = (lastDayOfMonth.getDay() - targetDay + 7) % 7;
    const scheduledMonthly = new Date(year, month, lastDayOfMonth.getDate() - offsetBack);
    const effectiveMonthly = getEffectiveWeekdayDate(scheduledMonthly);

    if (rule.hasMonthly && formatLocalYYYYMMDD(effectiveMonthly) === cleanDate) {
      return 'monthly';
    }

    if (rule.hasWeekly) {
      // Find the scheduled targetDay in the same week (or next if shifted from holiday)
      const diffToTarget = (targetDay - d.getDay() + 7) % 7;
      const scheduledWeekly = new Date(year, month, d.getDate() + diffToTarget);
      const effectiveWeekly = getEffectiveWeekdayDate(scheduledWeekly);
      if (formatLocalYYYYMMDD(effectiveWeekly) === cleanDate) {
        return 'weekly';
      }
    }
    return 'none';
  }

  // Stock F&O fallback: last Thursday of the month
  const year = d.getFullYear();
  const month = d.getMonth();
  const lastDayOfMonth = new Date(year, month + 1, 0);
  const offsetBack = (lastDayOfMonth.getDay() - 4 + 7) % 7;
  const effectiveStockMonthly = getEffectiveWeekdayDate(
    new Date(year, month, lastDayOfMonth.getDate() - offsetBack)
  );
  return formatLocalYYYYMMDD(effectiveStockMonthly) === cleanDate ? 'monthly' : 'none';
}
