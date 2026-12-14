import { shiftMonth } from './finance.js';

const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

export function isValidMonth(month) {
  return typeof month === 'string' && MONTH_RE.test(month);
}

export function monthName(month) {
  if (!isValidMonth(month)) return '';
  return new Date(`${month}-01T12:00:00Z`).toLocaleDateString('pt-BR', {
    month: 'long',
    timeZone: 'UTC',
  });
}

export function monthDiff(fromMonth, toMonth) {
  if (!isValidMonth(fromMonth) || !isValidMonth(toMonth)) return 0;
  const [fy, fm] = fromMonth.split('-').map(Number);
  const [ty, tm] = toMonth.split('-').map(Number);
  return (ty - fy) * 12 + (tm - fm);
}

export function isMonthSettled(data) {
  return Array.isArray(data?.expense)
    && data.expense.length > 0
    && data.expense.every(row => row?.paid === true);
}

function workingMonthKey(userId) {
  return `soma_working_month_${userId}`;
}

export function readSavedWorkingMonth(userId, todayMonth, storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  if (!userId || !isValidMonth(todayMonth) || !storage) return null;
  try {
    const saved = storage.getItem(workingMonthKey(userId));
    if (!isValidMonth(saved) || saved < todayMonth) return null;
    return saved;
  } catch {
    return null;
  }
}

export function saveWorkingMonth(userId, month, todayMonth, storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  if (!userId || !isValidMonth(month) || !isValidMonth(todayMonth) || !storage) return false;
  // Meses passados são só consulta; não trocam o mês de trabalho salvo.
  if (month < todayMonth) return false;
  try {
    storage.setItem(workingMonthKey(userId), month);
    return true;
  } catch {
    return false;
  }
}

export function resolveInitialMonth({ savedMonth, todayMonth, currentData, nextMonthExists }) {
  if (isValidMonth(savedMonth) && savedMonth > todayMonth) {
    return { month: savedMonth, reason: 'saved' };
  }
  if (nextMonthExists && isMonthSettled(currentData)) {
    return { month: shiftMonth(todayMonth, 1), reason: 'settled' };
  }
  return { month: todayMonth, reason: 'current' };
}

export function monthContext(month, todayMonth, { settled = false } = {}) {
  const diff = monthDiff(todayMonth, month);
  if (diff === 0) {
    return settled
      ? { tag: 'Quitado', tone: 'positive' }
      : { tag: 'Mês atual', tone: 'neutral' };
  }
  if (diff === 1) return { tag: 'Próximo mês', tone: 'accent' };
  if (diff > 1) return { tag: `Em ${diff} meses`, tone: 'accent' };
  if (diff === -1) return { tag: 'Mês passado', tone: 'muted' };
  return { tag: 'Passado', tone: 'muted' };
}
