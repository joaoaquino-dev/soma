import { formatBRL } from '../utils/currency';
import { money } from '../utils/finance';
import Money from './Money';

export default function SummaryCards({
  totalIncome = 0,
  totalExpense = 0,
  balance = 0,
  pct = 0,
  toReceive = 0,
  toPay = 0,
  receivedTotal = 0,
  paidTotal = 0,
  month = '',
  overdue = 0,
  action = null,
}) {
  const dailyAllowance = calculateCurrentMonthDaily(balance, month);
  const progress = getProgressTheme(pct);
  const negative = balance < 0;

  return (
    <section aria-label="Resumo do mês" className="soma-rise soma-hero relative overflow-hidden text-white">
      <div className="px-5 pt-5 pb-5 lg:px-6 lg:pt-6">
        <p className="text-xs font-medium text-brand-200/80">Saldo previsto</p>
        <p
          className={`mt-2 text-[2.75rem] lg:text-5xl font-medium leading-none break-words ${negative ? 'text-rose-200' : 'text-white'}`}
        >
          <span className="sr-only">{formatBRL(balance)}</span>
          <span aria-hidden="true"><Money value={balance} centsClass="text-[0.55em] opacity-55 font-normal" /></span>
        </p>
        <p className="mt-3 text-sm text-brand-200/80 tabular-nums">
          {dailyAllowance
            ? `~${formatBRL(dailyAllowance.dailyValue)} por dia, nos ${dailyAllowance.daysLeft} dias restantes`
            : 'Rendas menos despesas do mês'}
        </p>
        {overdue > 0 && (
          <button
            type="button"
            onClick={() => document.getElementById('vencidas')?.scrollIntoView({ block: 'start' })}
            className="mt-4 inline-flex items-center min-h-11 -my-1 text-sm font-medium text-rose-200 underline underline-offset-4 decoration-rose-200/40 hover:decoration-rose-200"
          >
            {overdue === 1 ? '1 conta vencida' : `${overdue} contas vencidas`} →
          </button>
        )}
      </div>

      <dl className="grid grid-cols-2 lg:grid-cols-1 border-t border-white/10 bg-black/10 text-sm">
        <Line label="Rendas" value={totalIncome} detail={`falta ${formatBRL(toReceive)}`} title={`Recebido ${formatBRL(receivedTotal)}`} />
        <Line label="Despesas" value={totalExpense} detail={`falta ${formatBRL(toPay)}`} title={`Pago ${formatBRL(paidTotal)}`} />
        <div className="col-span-2 lg:col-span-1 px-5 lg:px-6 py-3 border-t border-white/10">
          <div className="flex items-baseline justify-between gap-3">
            <dt className="text-brand-200/80">Comprometido</dt>
            <dd className="num font-medium" style={{ color: progress.hero }}>
              {pct.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}% <span className="text-xs font-normal text-brand-200/80">{progress.label}</span>
            </dd>
          </div>
          <div className="mt-2 h-1 rounded-full bg-black/30 overflow-hidden shadow-[inset_0_1px_1px_rgba(0,0,0,.3)]">
            <div
              className="h-full rounded-full transition-all duration-320 ease-soma"
              style={{ width: `${Math.min(pct, 100)}%`, background: progress.hero }}
            />
          </div>
        </div>
      </dl>

      {action && <div className="border-t border-white/10 px-5 lg:px-6 py-1">{action}</div>}
    </section>
  );
}

function Line({ label, value, detail, title }) {
  return (
    <div className="px-5 lg:px-6 py-3 min-w-0 lg:flex lg:items-baseline lg:justify-between lg:gap-3 lg:border-t lg:border-white/10 first:lg:border-t-0 [&:nth-child(2)]:border-l [&:nth-child(2)]:border-white/10 lg:[&:nth-child(2)]:border-l-0" title={title}>
      <dt className="text-brand-200/80">{label}</dt>
      <dd className="mt-0.5 lg:mt-0 text-right lg:text-right">
        <Money value={value} className="font-medium" centsClass="opacity-60" />
        <span className="block text-xs text-brand-200/80 tabular-nums">{detail}</span>
      </dd>
    </div>
  );
}

function getProgressTheme(pct) {
  if (pct > 100) return { label: 'Crítico', hero: '#ffb4a8' };
  if (pct >= 80) return { label: 'Atenção', hero: '#f1cf7a' };
  return { label: 'Saudável', hero: '#a8d9c0' };
}

function calculateCurrentMonthDaily(balance, month) {
  if (balance <= 0 || !month || !/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return null;
  const [year, num] = month.split('-').map(Number);
  const now = new Date();
  if (now.getFullYear() !== year || now.getMonth() + 1 !== num) return null;
  const daysInMonth = new Date(year, num, 0).getDate();
  const daysLeft = Math.max(1, daysInMonth - now.getDate() + 1);
  return { dailyValue: money(balance / daysLeft), daysLeft };
}
