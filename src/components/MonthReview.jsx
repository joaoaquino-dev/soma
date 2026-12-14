import { useEffect, useRef, useState } from 'react';
import { monthLabel, newRow, prepareNextMonth, totals } from '../utils/finance';
import TransactionTable from './TransactionTable';
import Money from './Money';
import MonthInsightsCard from './MonthInsightsCard';

export default function MonthReview({ source, sourceMonth, targetMonth, onClose, onCreate }) {
  const dialog = useRef(null);
  const [draft, setDraft] = useState(() => prepareNextMonth(source));
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const summary = totals(draft);
  const ended = source.expense.filter(
    row => row.type === 'once' || (row.type === 'installment' && row.installment.current === row.installment.total)
  );
  const endedParcels = source.expense.flatMap(
    row => (row.type === 'card' ? row.installments.filter(p => p.current === p.total) : [])
  );

  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    const before = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      element.close();
      document.body.style.overflow = before;
    };
  }, []);

  const update = (kind, id, patch) =>
    setDraft(prev => ({
      ...prev,
      [kind]: prev[kind].map(row => (row.id === id ? { ...row, ...patch } : row)),
    }));

  return (
    <dialog
      ref={dialog}
      aria-labelledby="review-title"
      onCancel={event => {
        event.preventDefault();
        if (!submitting) onClose();
      }}
      className="rounded-2xl p-0 w-[calc(100%-1.5rem)] max-w-5xl max-h-[92dvh] bg-slate-50 border border-slate-200/90 shadow-raised backdrop:bg-[#161614]/55 overflow-hidden"
    >
      <div className="p-4 sm:p-6 space-y-5 overflow-y-auto max-h-[92dvh]">
        {/* Cabeçalho */}
        <div className="flex justify-between gap-3 items-start border-b border-slate-200/80 pb-4">
          <div>
            <p className="text-xs font-semibold text-brand-700">
              Revisar antes de criar
            </p>
            <h2 id="review-title" className="text-xl sm:text-2xl font-bold text-slate-900 mt-0.5">
              Preparar {monthLabel(targetMonth)}
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Base: {monthLabel(sourceMonth)}. Ajuste valores e remova o que não continua. O mês atual permanecerá intacto.
            </p>
          </div>
          <button
            type="button"
            aria-label="Fechar revisão"
            disabled={submitting}
            onClick={onClose}
            className="w-11 h-11 rounded-full bg-white border border-slate-200 text-slate-500 hover:text-slate-700 hover:bg-slate-100 flex items-center justify-center font-bold text-base transition-colors shrink-0"
          >
            ✕
          </button>
        </div>

        <p className="text-sm text-slate-600 leading-relaxed">
          Contas fixas e variáveis repetem o valor como previsão; rendas usam o último valor recebido real. Cartões trazem só as parcelas vigentes, e compras avulsas não se repetem.
        </p>

        {!!(ended.length + endedParcels.length) && (
          <div className="bg-amber-50 border border-amber-200/80 rounded-2xl p-3.5 text-xs text-amber-900">
            <strong>Não continuarão (finalizados):</strong>{' '}
            {[...ended, ...endedParcels].map(row => row.name || 'Sem descrição').join(', ')}.
          </div>
        )}

        {/* Resumo do próximo mês: um objeto focal, não três cartões iguais */}
        <section aria-label="Resumo do próximo mês" className="soma-hero text-white">
          <div className="px-5 pt-4 pb-4">
            <p className="text-xs font-medium text-brand-200/80">Saldo previsto</p>
            <p className={`mt-1 text-4xl font-medium leading-none ${summary.balance < 0 ? 'text-rose-200' : 'text-white'}`}>
              <Money value={summary.balance} centsClass="text-[0.55em] opacity-55 font-normal" />
            </p>
          </div>
          <dl className="grid grid-cols-2 border-t border-white/10 bg-black/10 text-sm">
            <div className="px-5 py-3">
              <dt className="text-brand-200/80">Rendas</dt>
              <dd><Money value={summary.totalIncome} className="font-medium" centsClass="opacity-60" /></dd>
            </div>
            <div className="px-5 py-3 border-l border-white/10">
              <dt className="text-brand-200/80">Despesas</dt>
              <dd><Money value={summary.totalExpense} className="font-medium" centsClass="opacity-60" /></dd>
            </div>
          </dl>
        </section>

        <MonthInsightsCard
          month={sourceMonth}
          data={source}
          nextMonth={targetMonth}
          nextDraft={draft}
          compact
        />

        {/* Tabelas de revisão */}
        <fieldset disabled={submitting} className="grid grid-cols-1 gap-4 min-w-0">
          {['income', 'expense'].map(kind => (
            <TransactionTable
              key={kind}
              reviewing
              kind={kind}
              rows={draft[kind]}
              month={targetMonth}
              total={kind === 'income' ? summary.totalIncome : summary.totalExpense}
              onAdd={() => setDraft(prev => ({ ...prev, [kind]: [...prev[kind], newRow(kind)] }))}
              onUpdate={(id, patch) => update(kind, id, patch)}
              onDelete={id => setDraft(prev => ({ ...prev, [kind]: prev[kind].filter(row => row.id !== id) }))}
            />
          ))}
        </fieldset>

        {error && (
          <p role="alert" className="bg-rose-50 border border-rose-200 text-rose-800 rounded-2xl p-3 text-xs sm:text-sm">
            {error}
          </p>
        )}

        <div className="sticky bottom-0 bg-slate-50 border-t border-slate-200/80 pt-3 pb-1 flex flex-wrap gap-2.5 justify-end">
          <button
            type="button"
            disabled={submitting}
            className="btn-secondary text-xs sm:text-sm py-2.5 px-4 font-semibold"
            onClick={onClose}
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={submitting}
            className="btn-primary text-xs sm:text-sm py-2.5 px-5 font-bold shadow-sm"
            onClick={async () => {
              setSubmitting(true);
              setError('');
              const result = await onCreate(draft);
              if (result && !result.ok) {
                setError(result.error || 'Não foi possível criar o mês. Tente novamente.');
                setSubmitting(false);
              }
            }}
          >
            {submitting ? 'Criando…' : 'Confirmar e criar mês'}
          </button>
        </div>
      </div>
    </dialog>
  );
}
