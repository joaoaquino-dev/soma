import { useState } from 'react';
import { supabase } from '../lib/supabase';
import { monthHistory, shiftMonth } from '../utils/finance';
import { formatBRL } from '../utils/currency';

const SHORT = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const shortLabel = month => `${SHORT[Number(month.slice(5)) - 1]}/${month.slice(2, 4)}`;

// Carrega só quando aberto, para não pesar na abertura do app. O mês atual usa os dados da tela.
export default function History({ userId, month, data }) {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadedFor, setLoadedFor] = useState('');

  async function load() {
    if (loading || loadedFor === month) return;
    setLoading(true); setError('');
    const { data: result, error: err } = await supabase
      .from('finance_months')
      .select('month,data')
      .eq('user_id', userId)
      .gte('month', shiftMonth(month, -11))
      .lte('month', month);
    setLoading(false);
    if (err) { setError('Não foi possível carregar o histórico. Tente de novo.'); return; }
    setRows(result || []);
    setLoadedFor(month);
  }

  const stale = rows && loadedFor !== month;
  const history = rows && !stale
    ? monthHistory([...rows.filter(r => r.month !== month), { month, data }], month)
    : null;
  const withData = history?.filter(h => h.exists) || [];
  const max = Math.max(1, ...withData.flatMap(h => [h.totalIncome, h.totalExpense]));
  const avgExpense = withData.length ? withData.reduce((s, h) => s + h.totalExpense, 0) / withData.length : 0;

  return (
    <details
      className="group bg-white border border-slate-200/90 rounded-2xl shadow-xs overflow-hidden"
      onToggle={e => { if (e.currentTarget.open) load(); }}
    >
      <summary className="px-4 py-3.5 cursor-pointer font-bold text-sm text-[#003e22] hover:bg-[#f0f7f3]/50 flex items-center justify-between list-none">
        <div className="flex items-center gap-2">
          <span>Histórico</span>
          <span className="text-[11px] font-semibold text-[#006437] bg-[#f0f7f3] border border-[#bde1cc] px-2 py-0.5 rounded-full">
            Últimos 12 meses
          </span>
        </div>
        <span className="text-slate-400 group-open:rotate-180 transition-transform text-xs font-mono">▼</span>
      </summary>

      <div className="p-4 border-t border-slate-100 space-y-3">
        {(loading || stale) && <p className="text-xs text-slate-400">Carregando histórico…</p>}
        {error && (
          <p role="alert" className="text-xs text-rose-700">
            {error} <button className="underline font-semibold" onClick={() => { setLoadedFor(''); load(); }}>Recarregar</button>
          </p>
        )}
        {stale && !loading && !error && (
          <button className="btn-secondary text-xs py-1" onClick={load}>Carregar histórico até este mês</button>
        )}
        {history && (
          <>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-500">
              <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm bg-palmeiras-600" /> Rendas</span>
              <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm bg-rose-400" /> Despesas</span>
              {withData.length > 1 && <span>Média de despesas: <strong className="text-slate-700">{formatBRL(avgExpense)}</strong></span>}
            </div>
            <ul className="space-y-1.5">
              {history.map(h => (
                <li key={h.month} className="grid grid-cols-[3.25rem_1fr_6.5rem] items-center gap-2 text-xs">
                  <span className={`font-mono ${h.month === month ? 'font-bold text-palmeiras-800' : 'text-slate-500'}`}>{shortLabel(h.month)}</span>
                  {h.exists ? (
                    <div className="space-y-0.5" title={`Rendas ${formatBRL(h.totalIncome)} · Despesas ${formatBRL(h.totalExpense)}`}>
                      <div className="h-2 rounded-full bg-palmeiras-600" style={{ width: `${(h.totalIncome / max) * 100}%` }} />
                      <div className="h-2 rounded-full bg-rose-400" style={{ width: `${(h.totalExpense / max) * 100}%` }} />
                    </div>
                  ) : (
                    <span className="text-slate-300">sem dados</span>
                  )}
                  <span className={`text-right tabular-nums font-semibold ${!h.exists ? 'text-slate-300' : h.balance < 0 ? 'text-rose-600' : 'text-palmeiras-700'}`}>
                    {h.exists ? formatBRL(h.balance) : '—'}
                  </span>
                </li>
              ))}
            </ul>
            <p className="text-[11px] text-slate-400">Saldo = rendas − despesas de cada mês salvo.</p>
          </>
        )}
      </div>
    </details>
  );
}
