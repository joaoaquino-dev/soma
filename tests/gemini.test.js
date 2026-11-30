import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildMonthSummaryPayload,
  matchExistingCard,
  sanitizeCardStatement,
  sanitizeMonthInsights,
  sanitizeQuickAdd,
} from '../src/utils/gemini.js';
import { newRow } from '../src/utils/finance.js';

test('sanitizeQuickAdd normaliza lançamento parcelado e valida limites', () => {
  const result = sanitizeQuickAdd({
    kind: 'expense',
    name: '  Tênis Nike  ',
    value: 120.005,
    dueDay: 15,
    type: 'variable',
    installmentCurrent: 1,
    installmentTotal: 3,
  });

  assert.equal(result.kind, 'expense');
  assert.equal(result.name, 'Tênis Nike');
  assert.equal(result.value, 120.01);
  assert.equal(result.dueDay, 15);
  assert.equal(result.type, 'installment');
  assert.deepEqual(result.installment, { current: 1, total: 3 });
});

test('sanitizeQuickAdd descarta dia inválido e renda ignora tipo/parcela', () => {
  const income = sanitizeQuickAdd({
    kind: 'income',
    name: 'Freela',
    value: 500,
    dueDay: 45,
    type: 'fixed',
    installmentCurrent: 1,
    installmentTotal: 2,
  });

  assert.equal(income.kind, 'income');
  assert.equal(income.dueDay, null);
  assert.equal(income.type, null);
  assert.equal(income.installment, null);
});

test('sanitizeCardStatement filtra parcelas inválidas e preserva total da fatura', () => {
  const result = sanitizeCardStatement({
    invoiceTotal: 1450.75,
    parcels: [
      { name: 'Notebook', value: 350, current: 2, total: 10 },
      { name: 'Inválida', value: -10, current: 1, total: 3 },
      { name: 'Ordem errada', value: 100, current: 5, total: 3 },
      { name: '', value: 50, current: 1, total: 2 },
    ],
  });

  assert.equal(result.invoiceTotal, 1450.75);
  assert.equal(result.parcels.length, 1);
  assert.deepEqual(result.parcels[0], { name: 'Notebook', value: 350, current: 2, total: 10 });
});

test('sanitizeMonthInsights rejeita resposta vazia e limita highlights', () => {
  assert.throws(() => sanitizeMonthInsights({ headline: '', highlights: [] }));

  const insights = sanitizeMonthInsights({
    headline: 'Mês equilibrado',
    highlights: ['A', 'B', 'C', 'D', 'E'],
    tip: 'Reserve 10%.',
  });
  assert.equal(insights.headline, 'Mês equilibrado');
  assert.equal(insights.highlights.length, 4);
  assert.equal(insights.tip, 'Reserve 10%.');
});

test('buildMonthSummaryPayload agrega totais por tipo e projeção sem expor IDs', () => {
  const data = {
    version: 2,
    income: [{ ...newRow('income'), name: 'Salário', value: 4000, received: true, actual: 4000 }],
    expense: [
      { ...newRow('expense'), name: 'Aluguel', value: 1200, type: 'fixed' },
      {
        ...newRow('expense'),
        name: 'Cartão',
        value: 800,
        type: 'card',
        installments: [{ id: 'p1', name: 'TV', value: 200, current: 2, total: 4 }],
      },
    ],
  };

  const payload = buildMonthSummaryPayload({ month: '2026-11', data });
  assert.equal(payload.totals.totalIncome, 4000);
  assert.equal(payload.totals.totalExpense, 2000);
  assert.equal(payload.expensesByType.fixed, 1200);
  assert.equal(payload.expensesByType.card, 800);
  assert.equal(payload.installmentForecast.length, 6);
  assert.equal('id' in payload.topExpenses[0], false);
});

test('matchExistingCard e sanitizeQuickAdd encontram cartão existente (ex.: Nubank / Neon)', () => {
  const cards = [
    { id: 'c-nubank', name: 'Cartão Nubank' },
    { id: 'c-neon', name: 'Cartão Neon' },
  ];

  assert.equal(matchExistingCard('nubank', cards)?.id, 'c-nubank');
  assert.equal(matchExistingCard('Cartao Neon', cards)?.id, 'c-neon');
  assert.equal(matchExistingCard('Inter', cards), null);

  const parsed = sanitizeQuickAdd(
    {
      kind: 'expense',
      name: 'Amazon',
      value: 180,
      type: 'card',
      cardName: 'Cartão Nubank',
    },
    cards
  );
  assert.equal(parsed.targetCardId, 'c-nubank');
  assert.equal(parsed.value, 180);
  assert.equal(parsed.installment, null);

  const parcelled = sanitizeQuickAdd(
    {
      kind: 'expense',
      name: 'Tênis',
      value: 120,
      type: 'installment',
      installmentCurrent: 1,
      installmentTotal: 3,
      cardName: 'Neon',
    },
    cards
  );
  assert.equal(parcelled.targetCardId, 'c-neon');
  assert.deepEqual(parcelled.installment, { current: 1, total: 3 });
});
