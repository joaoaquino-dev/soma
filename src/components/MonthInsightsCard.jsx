import { useState } from 'react';
import { getMonthInsightsWithAI } from '../lib/gemini';

export default function MonthInsightsCard({ month, data, nextMonth = null, nextDraft = null, compact = false }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [insights, setInsights] = useState(null);

  const hasData = (data?.income?.length || 0) + (data?.expense?.length || 0) > 0;

  async function handleAnalyze() {
    setLoading(true);
    setError('');
    try {
      const result = await getMonthInsightsWithAI({ month, data, nextMonth, nextDraft });
      setInsights(result);
    } catch (err) {
      setError(err.message || 'Não foi possível gerar o diagnóstico.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className={`bg-white border border-palmeiras-200/80 rounded-2xl ${compact ? 'p-3.5' : 'p-4'} space-y-2.5 shadow-2xs`}>
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="min-w-0">
          <p className="text-xs font-bold text-palmeiras-800 flex items-center gap-1.5">
            <span className="inline-block w-2 h-2 rounded-full bg-palmeiras-600" />
            Diagnóstico do mês com IA
          </p>
          <p className="text-[11px] text-slate-500">
            Resumo sob demanda com base nos totais e na projeção de parcelas.
          </p>
        </div>
        <button
          type="button"
          disabled={loading || !hasData}
          onClick={handleAnalyze}
          className="btn-secondary text-xs py-1.5 px-3 font-semibold text-palmeiras-700 border-palmeiras-200 hover:bg-palmeiras-50 shrink-0 disabled:opacity-50"
        >
          {loading ? 'Analisando…' : insights ? 'Atualizar análise' : 'Analisar mês'}
        </button>
      </div>

      {error && (
        <p role="alert" className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
          {error}
        </p>
      )}

      {insights && (
        <div className="bg-palmeiras-50/70 border border-palmeiras-200/70 rounded-xl p-3 space-y-2 text-xs text-slate-700">
          {insights.headline && (
            <p className="font-bold text-palmeiras-900">{insights.headline}</p>
          )}
          {insights.highlights.length > 0 && (
            <ul className="space-y-1 list-disc pl-4 text-slate-700">
              {insights.highlights.map((item, idx) => (
                <li key={idx}>{item}</li>
              ))}
            </ul>
          )}
          {insights.tip && (
            <p className="pt-1.5 border-t border-palmeiras-200/60 text-palmeiras-800 font-medium">
              Dica: {insights.tip}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
