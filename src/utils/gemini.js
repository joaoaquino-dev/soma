import { EXPENSE_TYPES, dueStatus, forecastInstallments, money, totals } from './finance.js';

function clampInt(value, min, max) {
  const num = Number(value);
  if (!Number.isInteger(num) || num < min || num > max) return null;
  return num;
}

function safeMoney(value) {
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0 || num > 999999999) return 0;
  return money(num);
}

function normalizeText(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\b(cartao|credito|fatura)\b/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function matchExistingCard(cardName, cards = []) {
  if (!cardName || !Array.isArray(cards) || !cards.length) return null;
  const rawQuery = String(cardName).trim().toLowerCase();
  const exact = cards.find(c => String(c.name || '').trim().toLowerCase() === rawQuery);
  if (exact) return exact;

  const query = normalizeText(cardName);
  if (!query) return null;

  return (
    cards.find(c => {
      const target = normalizeText(c.name);
      return target && (target === query || target.includes(query) || query.includes(target));
    }) || null
  );
}

export function sanitizeQuickAdd(raw, cards = []) {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Não foi possível interpretar o lançamento.');
  }

  const kind = raw.kind === 'income' ? 'income' : 'expense';
  const name = typeof raw.name === 'string' ? raw.name.trim().slice(0, 120) : '';
  const value = safeMoney(raw.value);
  const dueDay = raw.dueDay == null || raw.dueDay === '' ? null : clampInt(raw.dueDay, 1, 31);

  if (kind === 'income') {
    return { kind, name, value, dueDay, type: null, installment: null, targetCardId: null };
  }

  let type = Object.hasOwn(EXPENSE_TYPES, raw.type) ? raw.type : 'variable';
  const current = clampInt(raw.installmentCurrent, 1, 600);
  const total = clampInt(raw.installmentTotal, 1, 600);
  const hasValidInstallment = current !== null && total !== null && total >= current && total > 1;
  const matchedCard = matchExistingCard(raw.cardName, cards);

  if (hasValidInstallment && type !== 'card') {
    type = 'installment';
  } else if (type === 'installment' && !hasValidInstallment) {
    type = 'variable';
  }

  return {
    kind,
    name,
    value,
    dueDay,
    type,
    installment: hasValidInstallment ? { current, total } : null,
    targetCardId: matchedCard ? matchedCard.id : null,
  };
}

export function sanitizeCardStatement(raw) {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Não foi possível interpretar a fatura.');
  }

  const invoiceTotal = raw.invoiceTotal == null ? null : safeMoney(raw.invoiceTotal);
  const list = Array.isArray(raw.parcels) ? raw.parcels : [];

  const parcels = list
    .map(item => {
      if (!item || typeof item !== 'object') return null;
      const name = typeof item.name === 'string' ? item.name.trim().slice(0, 120) : '';
      const value = safeMoney(item.value);
      const current = clampInt(item.current, 1, 600);
      const total = clampInt(item.total, 1, 600);
      if (!name || value <= 0 || current === null || total === null || total < current) return null;
      return { name, value, current, total };
    })
    .filter(Boolean);

  return {
    invoiceTotal: invoiceTotal && invoiceTotal > 0 ? invoiceTotal : null,
    parcels,
  };
}

export function sanitizeMonthInsights(raw) {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Não foi possível gerar o resumo do mês.');
  }

  const headline = typeof raw.headline === 'string' ? raw.headline.trim().slice(0, 180) : '';
  const highlights = (Array.isArray(raw.highlights) ? raw.highlights : [])
    .filter(item => typeof item === 'string' && item.trim())
    .map(item => item.trim().slice(0, 220))
    .slice(0, 4);
  const tip = typeof raw.tip === 'string' ? raw.tip.trim().slice(0, 240) : '';

  if (!headline && !highlights.length) {
    throw new Error('A IA retornou uma análise vazia.');
  }

  return { headline, highlights, tip };
}

export function buildMonthSummaryPayload({ month, data, nextMonth = null, nextDraft = null }) {
  const currentTotals = totals(data);
  const byType = Object.fromEntries(
    Object.keys(EXPENSE_TYPES).map(type => [
      type,
      money(data.expense.filter(row => row.type === type).reduce((sum, row) => sum + row.value, 0)),
    ])
  );

  const overdue = data.expense
    .filter(row => dueStatus(row, month) === 'Atrasado')
    .map(row => ({ name: row.name, value: row.value, dueDay: row.dueDay }));

  const topExpenses = [...data.expense]
    .sort((a, b) => b.value - a.value)
    .slice(0, 8)
    .map(row => ({ name: row.name, value: row.value, type: row.type, paid: row.paid }));

  const forecast = forecastInstallments(data, month, 6).map(item => ({
    month: item.month,
    total: item.total,
    freed: item.freed,
    ending: item.ending,
  }));

  const payload = {
    month,
    totals: currentTotals,
    expensesByType: byType,
    overdueCount: overdue.length,
    overdue: overdue.slice(0, 5),
    topExpenses,
    installmentForecast: forecast,
  };

  if (nextMonth && nextDraft) {
    payload.nextMonthPreview = {
      month: nextMonth,
      totals: totals(nextDraft),
    };
  }

  return payload;
}
