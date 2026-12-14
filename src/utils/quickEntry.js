// Interpreta o texto da barra "Lançar" sem rede e sem IA.
// "mercado 85,90" -> { name: 'Mercado', value: 85.9, kind: 'expense' }
// Começar com "+" vira renda. Sem número, devolve value 0 (o app abre a folha completa).
const NUMBER = /(?:r\$\s*)?(\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?|\d+(?:[.,]\d{1,2})?)(?!\d)/gi;

function toNumber(raw) {
  const clean = raw.includes(',') ? raw.replace(/\./g, '').replace(',', '.') : /^\d{1,3}(\.\d{3})+$/.test(raw) ? raw.replace(/\./g, '') : raw;
  return Math.round(Number(clean) * 100) / 100;
}

export function parseQuickEntry(input) {
  let text = String(input ?? '').trim();
  const kind = text.startsWith('+') ? 'income' : 'expense';
  if (kind === 'income') text = text.slice(1).trim();

  const matches = [...text.matchAll(NUMBER)];
  const last = matches[matches.length - 1];
  let value = 0;
  if (last) {
    const n = toNumber(last[1]);
    if (n > 0 && n <= 999999999) {
      value = n;
      text = (text.slice(0, last.index) + ' ' + text.slice(last.index + last[0].length));
    }
  }
  const name = text.replace(/\s+/g, ' ').trim().slice(0, 120);
  return { name: name ? name[0].toUpperCase() + name.slice(1) : '', value, kind };
}
