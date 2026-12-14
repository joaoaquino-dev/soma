import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isMonthSettled,
  monthContext,
  monthDiff,
  readSavedWorkingMonth,
  resolveInitialMonth,
  saveWorkingMonth,
} from '../src/utils/activeMonth.js';

function memoryStorage() {
  const map = new Map();
  return {
    getItem: key => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
  };
}

test('isMonthSettled só considera quitado quando há despesas e todas estão pagas', () => {
  assert.equal(isMonthSettled(null), false);
  assert.equal(isMonthSettled({ expense: [], income: [] }), false);
  assert.equal(isMonthSettled({ expense: [{ paid: true }, { paid: false }] }), false);
  assert.equal(isMonthSettled({ expense: [{ paid: true }, { paid: true }] }), true);
});

test('resolveInitialMonth avança para o próximo mês quando o atual está quitado e o próximo já existe', () => {
  const settledData = { expense: [{ paid: true }], income: [] };
  assert.deepEqual(
    resolveInitialMonth({
      savedMonth: null,
      todayMonth: '2026-12',
      currentData: settledData,
      nextMonthExists: true,
    }),
    { month: '2027-01', reason: 'settled' }
  );

  // Mesmo se o usuário voltou para olhar dezembro quitado (savedMonth === todayMonth),
  // na próxima abertura volta a abrir direto em janeiro.
  assert.deepEqual(
    resolveInitialMonth({
      savedMonth: '2026-12',
      todayMonth: '2026-12',
      currentData: settledData,
      nextMonthExists: true,
    }),
    { month: '2027-01', reason: 'settled' }
  );
});

test('resolveInitialMonth fica no mês atual se ainda há contas em aberto ou se o próximo não foi criado', () => {
  assert.deepEqual(
    resolveInitialMonth({
      savedMonth: null,
      todayMonth: '2026-12',
      currentData: { expense: [{ paid: true }] },
      nextMonthExists: false,
    }),
    { month: '2026-12', reason: 'current' }
  );

  assert.deepEqual(
    resolveInitialMonth({
      savedMonth: null,
      todayMonth: '2026-12',
      currentData: { expense: [{ paid: false }] },
      nextMonthExists: true,
    }),
    { month: '2026-12', reason: 'current' }
  );
});

test('resolveInitialMonth respeita mês futuro salvo pelo usuário', () => {
  assert.deepEqual(
    resolveInitialMonth({
      savedMonth: '2027-01',
      todayMonth: '2026-12',
      currentData: { expense: [{ paid: false }] },
      nextMonthExists: true,
    }),
    { month: '2027-01', reason: 'saved' }
  );
});

test('saveWorkingMonth e readSavedWorkingMonth ignoram meses passados', () => {
  const storage = memoryStorage();
  assert.equal(saveWorkingMonth('u1', '2027-01', '2026-12', storage), true);
  assert.equal(readSavedWorkingMonth('u1', '2026-12', storage), '2027-01');

  // Consultar um mês passado não sobrescreve o mês de trabalho salvo.
  assert.equal(saveWorkingMonth('u1', '2026-11', '2026-12', storage), false);
  assert.equal(readSavedWorkingMonth('u1', '2026-12', storage), '2027-01');

  // Quando o calendário avança além do mês salvo, ele deixa de ser retornado.
  assert.equal(readSavedWorkingMonth('u1', '2027-02', storage), null);
});

test('monthContext e monthDiff rotulam corretamente relação temporal do mês', () => {
  assert.equal(monthDiff('2026-12', '2027-01'), 1);
  assert.equal(monthDiff('2026-12', '2026-11'), -1);

  assert.deepEqual(monthContext('2026-12', '2026-12', { settled: false }), { tag: 'Mês atual', tone: 'neutral' });
  assert.deepEqual(monthContext('2026-12', '2026-12', { settled: true }), { tag: 'Quitado', tone: 'positive' });
  assert.deepEqual(monthContext('2027-01', '2026-12'), { tag: 'Próximo mês', tone: 'accent' });
  assert.deepEqual(monthContext('2027-03', '2026-12'), { tag: 'Em 3 meses', tone: 'accent' });
  assert.deepEqual(monthContext('2026-11', '2026-12'), { tag: 'Mês passado', tone: 'muted' });
  assert.deepEqual(monthContext('2026-08', '2026-12'), { tag: 'Passado', tone: 'muted' });
});
