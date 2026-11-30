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
}) {
  const dailyAllowance = calculateCurrentMonthDaily(balance, month);
  const progress = getProgressTheme(pct);

  return (
    <section aria-label="Resumo do mês" className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
      <MetricCard
        label="Rendas"
        value={formatBRL(totalIncome)}
        accent="text-palmeiras-600"
        detail={`Rec. ${formatBRL(receivedTotal)} · Falta ${formatBRL(toReceive)}`}
      />
      <MetricCard
        label="Despesas"
        value={formatBRL(totalExpense)}
        accent="text-rose-700"
        detail={`Pago ${formatBRL(paidTotal)} · Falta ${formatBRL(toPay)}`}
      />
      <MetricCard
        label="Saldo previsto"
        value={formatBRL(balance)}
        accent={balance < 0 ? 'text-rose-600' : 'text-palmeiras-600'}
        detail={
          dailyAllowance
            ? `~${formatBRL(dailyAllowance.dailyValue)}/dia (${dailyAllowance.daysLeft}d)`
            : 'rendas − despesas'
        }
        highlight
      />

      <div className="bg-white border border-slate-200/90 rounded-2xl p-3 shadow-xs flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between gap-1 mb-1">
            <p className="text-[10px] font-bold tracking-wider text-slate-500 uppercase">Comprometido</p>
            <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${progress.badgeBg} ${progress.textColor}`}>
              {progress.label}
            </span>
          </div>
          <p className={`text-base sm:text-xl font-bold tabular-nums ${progress.textColor}`}>
            {pct.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%
          </p>
        </div>

        <div className="mt-2">
          <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${progress.barColor}`}
              style={{ width: `${Math.min(pct, 100)}%` }}
            />
          </div>
        </div>
      </div>
    </section>
  );
}

function MetricCard({ label, value, detail, accent, highlight = false }) {
  return (
    <div
      className={`bg-white border rounded-2xl p-3 shadow-xs flex flex-col justify-between ${
        highlight
          ? 'border-palmeiras-600/40 ring-1 ring-palmeiras-600/15'
          : 'border-slate-200/90'
      }`}
    >
      <div>
        <p className="text-[10px] font-bold tracking-wider text-slate-500 uppercase mb-1">{label}</p>
        <p className={`text-base sm:text-xl font-bold tabular-nums break-words ${accent}`}>{value}</p>
      </div>
      <p className="text-[10px] text-slate-400 mt-1.5 tabular-nums truncate" title={detail}>
        {detail}
      </p>
    </div>
  );
}

function getProgressTheme(pct) {
  if (pct > 100) {
    return { barColor: 'bg-rose-600', textColor: 'text-rose-700', badgeBg: 'bg-rose-100', label: 'Crítico' };
  }
  if (pct >= 80) {
    return { barColor: 'bg-gold-500', textColor: 'text-amber-800', badgeBg: 'bg-amber-100', label: 'Atenção' };
  }
  return { barColor: 'bg-palmeiras-600', textColor: 'text-palmeiras-600', badgeBg: 'bg-palmeiras-100', label: 'Saudável' };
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
