import test from 'node:test';
import assert from 'node:assert/strict';
import { parseQuickEntry } from '../src/utils/quickEntry.js';

test('último número vira valor e o resto vira descrição', () => {
  assert.deepEqual(parseQuickEntry('mercado 85,90'), { name: 'Mercado', value: 85.9, kind: 'expense' });
  assert.deepEqual(parseQuickEntry('Uber 23.50'), { name: 'Uber', value: 23.5, kind: 'expense' });
  assert.deepEqual(parseQuickEntry('85 padaria'), { name: 'Padaria', value: 85, kind: 'expense' });
});
test('milhar com ponto e prefixo R$', () => {
  assert.equal(parseQuickEntry('aluguel R$ 1.200,50').value, 1200.5);
  assert.equal(parseQuickEntry('notebook 1.200').value, 1200);
});
test('mais no começo vira renda', () => {
  assert.deepEqual(parseQuickEntry('+ freela 900'), { name: 'Freela', value: 900, kind: 'income' });
});
test('sem número devolve valor 0 e mantém o texto', () => {
  assert.deepEqual(parseQuickEntry('mercado'), { name: 'Mercado', value: 0, kind: 'expense' });
  assert.deepEqual(parseQuickEntry('   '), { name: '', value: 0, kind: 'expense' });
});
test('mantém números no meio do nome', () => {
  assert.deepEqual(parseQuickEntry('Plano 5G 99,90'), { name: 'Plano 5G', value: 99.9, kind: 'expense' });
});
