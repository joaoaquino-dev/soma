import { formatBRL } from '../utils/currency';
import { money } from '../utils/finance';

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
  top = null,
  action = null,
}) {
  const dailyAllowance = calculateCurrentMonthDaily(balance, month);
  const progress = getProgressTheme(pct);

  const negative = balance < 0;

  return (
    <section
      aria-label="Resumo do mês"
      className="soma-rise soma-hero relative overflow-hidden text-white"
    >
      <div className="relative px-4 pt-2.5 pb-4 sm:px-6 sm:pt-3 sm:pb-5">
        {top && <div className="-ml-2 mb-3">{top}</div>}
        <p className="text-[11px] font-semibold text-palmeiras-200/80">Saldo previsto</p>
        <p className={`num mt-1 text-[2.5rem] sm:text-6xl font-medium leading-none break-words ${negative ? 'text-rose-200' : 'text-white'}`}>
          {formatBRL(balance)}
        </p>
        <p className="mt-2 text-xs text-palmeiras-200/75 tabular-nums">
          {dailyAllowance
            ? `~${formatBRL(dailyAllowance.dailyValue)} por dia, nos ${dailyAllowance.daysLeft} dias restantes`
            : 'Rendas menos despesas do mês'}
        </p>
        {action && <div className="mt-3">{action}</div>}
      </div>

      <dl className="relative grid grid-cols-3 border-t border-white/10 bg-black/10 text-xs">
        <Figure label="Rendas" value={formatBRL(totalIncome)} detail={`Falta ${formatBRL(toReceive)}`} title={`Recebido ${formatBRL(receivedTotal)}`} />
        <Figure label="Despesas" value={formatBRL(totalExpense)} detail={`Falta ${formatBRL(toPay)}`} title={`Pago ${formatBRL(paidTotal)}`} divided />
        <div className="px-3 py-2.5 sm:px-5 border-l border-white/10">
          <dt className="text-palmeiras-200/75">Comprometido</dt>
          <dd className="num mt-0.5 text-sm sm:text-base font-medium" style={{ color: progress.hero }}>
            {pct.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%
          </dd>
          <div className="mt-1.5 h-1 rounded-full bg-black/25 overflow-hidden shadow-[inset_0_1px_1px_rgba(0,0,0,.3)]">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{ width: `${Math.min(pct, 100)}%`, background: progress.hero }}
            />
          </div>
          <dd className="mt-1 text-[10px] text-palmeiras-200/70">{progress.label}</dd>
        </div>
      </dl>
    </section>
  );
}

function Figure({ label, value, detail, title, divided = false }) {
  return (
    <div className={`px-3 py-2.5 sm:px-5 min-w-0 ${divided ? 'border-l border-white/10' : ''}`} title={title}>
      <dt className="text-palmeiras-200/75">{label}</dt>
      <dd className="num mt-0.5 text-sm sm:text-base font-medium truncate">{value}</dd>
      <dd className="mt-1 text-[10px] text-palmeiras-200/70 tabular-nums truncate">{detail}</dd>
    </div>
  );
}

function getProgressTheme(pct) {
  if (pct > 100) {
    return { barColor: 'bg-rose-600', textColor: 'text-rose-700', badgeBg: 'bg-rose-100', label: 'Crítico', hero: '#ffb4a8' };
  }
  if (pct >= 80) {
    return { barColor: 'bg-gold-500', textColor: 'text-amber-800', badgeBg: 'bg-amber-100', label: 'Atenção', hero: '#f1cf7a' };
  }
  return { barColor: 'bg-palmeiras-600', textColor: 'text-palmeiras-600', badgeBg: 'bg-palmeiras-100', label: 'Saudável', hero: '#bde1cc' };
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
