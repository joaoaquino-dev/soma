import { monthKey, shiftMonth } from '../utils/finance';
import { monthContext, monthName } from '../utils/activeMonth';

const TONE = {
  positive: 'bg-positive-50 text-positive-700 border-positive-200',
  accent: 'bg-accent-50 text-accent-700 border-accent-100',
  neutral: 'bg-slate-100 text-slate-600 border-slate-200/70',
  muted: 'bg-slate-100 text-slate-500 border-slate-200/70',
};

// O mês é o título da página: grande, em serifa, com setas de 44px.
// A troca continua passando por onNavigate (guarda de alterações e validação ficam no App).
export default function MonthBar({ month, settled = false, disabled, onNavigate }) {
  const todayMonth = monthKey();
  const ctx = monthContext(month, todayMonth, { settled });
  const arrow = 'w-11 h-11 -mx-1 rounded-lg flex items-center justify-center text-slate-600 hover:bg-slate-100 disabled:opacity-40 transition-colors duration-120 text-xl';
  return (
    <div className="sticky top-0 z-30 bg-canvas/95 border-b border-slate-200/70">
      <div className="max-w-6xl mx-auto px-3.5 h-14 flex items-center gap-1">
        <button type="button" className={arrow} aria-label="Mês anterior" disabled={disabled} onClick={() => onNavigate(shiftMonth(month, -1))}>
          ‹
        </button>
        <label className="relative flex items-baseline gap-2 px-2 min-h-11 items-center cursor-pointer rounded-lg hover:bg-slate-100 transition-colors duration-120 focus-within:outline focus-within:outline-2 focus-within:outline-brand-600">
          <span className="font-serif text-2xl font-semibold capitalize text-slate-900 leading-none">{monthName(month)}</span>
          <span className="num text-sm text-slate-500">{month.slice(0, 4)}</span>
          <input
            aria-label="Mês de pagamento"
            type="month"
            required
            value={month}
            disabled={disabled}
            onChange={e => onNavigate(e.target.value)}
            onClick={e => e.currentTarget.showPicker?.()}
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
          />
        </label>
        <button type="button" className={arrow} aria-label="Próximo mês" disabled={disabled} onClick={() => onNavigate(shiftMonth(month, 1))}>
          ›
        </button>
        <span className={`ml-1 px-2 py-0.5 rounded-full border text-xs font-medium whitespace-nowrap ${TONE[ctx.tone] || TONE.neutral}`}>
          {ctx.tag}
        </span>
        {month !== todayMonth && (
          <button
            type="button"
            title="Voltar para o mês atual do calendário"
            className="ml-auto sm:ml-1 min-h-11 px-3 text-sm font-semibold text-accent-700 rounded-lg hover:bg-accent-50 disabled:opacity-40 transition-colors duration-120 whitespace-nowrap"
            disabled={disabled}
            onClick={() => onNavigate(todayMonth)}
          >
            Mês atual
          </button>
        )}
      </div>
    </div>
  );
}
