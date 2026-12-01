import { useState } from 'react';
import { formatBRL } from '../utils/currency';
import { EXPENSE_TYPES, dueDate, dueStatus, money } from '../utils/finance';
import MoneyInput from './MoneyInput';
import TransactionDrawer from './TransactionDrawer';

export default function TransactionTable({ kind, rows, total, month, onAdd, onUpdate, onDelete, reviewing = false }) {
  const income = kind === 'income';
  const [filter, setFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [search, setSearch] = useState('');
  const term = searchKey(search);

  const fixedTotal = income ? 0 : money(rows.filter(r => r.type === 'fixed').reduce((s, r) => s + r.value, 0));
  const cardTotal = income ? 0 : money(rows.filter(r => r.type === 'card').reduce((s, r) => s + r.value, 0));

  const shown = rows.filter(row => {
    if (term && !searchKey(row.name).includes(term) && !(row.installments || []).some(p => searchKey(p.name).includes(term))) return false;
    if (!income && typeFilter !== 'all' && row.type !== typeFilter) return false;
    if (filter === 'all') return true;
    if (filter === 'done') return income ? row.received : row.paid;
    if (filter === 'late') return !!dueStatus(row, month);
    return !(income ? row.received : row.paid);
  });

  return (
    <section className="bg-white border border-slate-200/90 rounded-2xl overflow-hidden shadow-xs self-start">
      <div className="px-3.5 py-2.5 border-b border-slate-100 bg-palmeiras-50/70 flex flex-wrap gap-2 items-center justify-between">
        <h2 className="font-bold text-palmeiras-800 flex items-center gap-2 text-sm">
          <span className={`w-2 h-2 rounded-full ${income ? 'bg-palmeiras-600' : 'bg-rose-500'}`} />
          {income ? 'Rendas' : 'Contas e Cartões'}
          <span className="text-xs font-normal text-slate-400">({rows.length})</span>
        </h2>
        <span className="text-sm font-bold tabular-nums text-palmeiras-800 bg-white px-2.5 py-0.5 rounded-lg border border-palmeiras-200/80">
          {formatBRL(total)}
        </span>
      </div>

      {!income && rows.length > 0 && (fixedTotal > 0 || cardTotal > 0) && (
        <div className="px-3.5 py-1.5 border-b border-slate-100 bg-slate-50/60 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-slate-500 tabular-nums">
          {fixedTotal > 0 && (
            <span>Fixas: <strong className="text-slate-700">{formatBRL(fixedTotal)}</strong></span>
          )}
          {cardTotal > 0 && (
            <span>Cartões: <strong className="text-slate-700">{formatBRL(cardTotal)}</strong></span>
          )}
          {total - fixedTotal - cardTotal > 0 && (
            <span>Outras: <strong className="text-slate-700">{formatBRL(money(total - fixedTotal - cardTotal))}</strong></span>
          )}
        </div>
      )}

      {!reviewing && rows.length > 0 && (
        <div className="px-3.5 py-2 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          {!income ? (
            <select
              aria-label="Filtrar por tipo de despesa"
              value={typeFilter}
              onChange={e => setTypeFilter(e.target.value)}
              className="bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 text-xs text-slate-700 focus:bg-white"
            >
              <option value="all">Todos os tipos</option>
              {Object.entries(EXPENSE_TYPES).map(([val, label]) => (
                <option key={val} value={val}>{label}</option>
              ))}
            </select>
          ) : (
            <span className="font-medium text-slate-600">Filtrar:</span>
          )}
          <select
            aria-label={`Filtrar ${income ? 'rendas' : 'despesas'}`}
            value={filter}
            onChange={e => setFilter(e.target.value)}
            className="bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 text-xs text-slate-700 focus:bg-white"
          >
            <option value="all">Todas ({rows.length})</option>
            <option value="pending">{income ? 'A receber' : 'A pagar'}</option>
            <option value="done">{income ? 'Recebidas' : 'Pagas'}</option>
            <option value="late">{income ? 'Previstas até hoje' : 'Vencidas ou hoje'}</option>
          </select>
          <input
            type="search"
            aria-label={`Buscar ${income ? 'rendas' : 'despesas'} por nome`}
            placeholder="Buscar por nome…"
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 text-xs text-slate-700 focus:bg-white"
          />
        </div>
      )}

      {!shown.length && (
        <div className="p-6 text-center text-slate-400 text-xs sm:text-sm">
          {rows.length ? 'Nenhum lançamento com este filtro.' : 'Nenhum lançamento neste mês.'}
        </div>
      )}

      <div className="divide-y divide-slate-100">
        {shown.map(row => (
          <Row
            key={row.id}
            row={row}
            income={income}
            month={month}
            onUpdate={patch => onUpdate(row.id, patch)}
            onDelete={() => onDelete(row.id)}
            reviewing={reviewing}
          />
        ))}
      </div>

      <div className="p-2.5 border-t border-slate-100 bg-palmeiras-50/40">
        <button
          type="button"
          className="btn-secondary w-full flex items-center justify-center gap-1.5 text-xs font-semibold text-palmeiras-600 hover:border-palmeiras-600/40 transition-colors"
          onClick={() => {
            setFilter('all');
            setTypeFilter('all');
            setSearch('');
            onAdd();
          }}
        >
          <span className="text-sm font-bold leading-none">+</span> Adicionar {income ? 'renda' : 'despesa'}
        </button>
      </div>
    </section>
  );
}

// Busca sem diferenciar maiúsculas nem acentos ("agua" encontra "Água").
function searchKey(text) {
  return String(text || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

function Row({ row, income, month, onUpdate, onDelete, reviewing }) {
  const [showDrawer, setShowDrawer] = useState(false);
  const done = income ? row.received : row.paid;
  const status = dueStatus(row, month);
  const date = dueDate(month, row.dueDay);

  return (
    <article
      className={`px-3 py-2.5 sm:px-3.5 transition-colors ${
        done ? 'bg-slate-50/70' : 'hover:bg-palmeiras-50/25'
      }`}
    >
      <div className="flex items-center gap-2">
        {!reviewing && (
          <button
            type="button"
            role="checkbox"
            aria-checked={!!done}
            aria-label={income ? 'Marcar renda como recebida' : 'Marcar despesa como paga'}
            onClick={() => {
              if (income) {
                const nextReceived = !row.received;
                onUpdate({ received: nextReceived, actual: nextReceived ? row.actual ?? row.value : null });
              } else {
                onUpdate({ paid: !row.paid });
              }
            }}
            className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 border transition-all active:scale-90 ${
              done
                ? 'bg-palmeiras-600 border-palmeiras-600 text-white'
                : 'border-slate-300 bg-white hover:border-palmeiras-600'
            }`}
          >
            {done && (
              <svg className="w-3 h-3 stroke-[3]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
              </svg>
            )}
          </button>
        )}

        <div className="flex-1 min-w-0">
          <input
            aria-label="Descrição"
            maxLength={120}
            value={row.name}
            placeholder={income ? 'Ex.: Salário' : 'Ex.: Conta de luz ou Cartão'}
            onChange={e => onUpdate({ name: e.target.value })}
            className={`w-full min-w-0 bg-transparent py-0.5 text-sm font-medium rounded outline-none ${
              done ? 'line-through text-slate-400 decoration-slate-300' : 'text-slate-800'
            } focus:bg-palmeiras-50 px-1`}
          />

          <div className="flex flex-wrap items-center gap-1 mt-0.5 px-1">
            {status === 'Atrasado' ? (
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                Vencida
              </span>
            ) : status === 'Vence hoje' ? (
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                Vence hoje
              </span>
            ) : done ? (
              <span className="inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-medium bg-palmeiras-50 text-palmeiras-600 border border-palmeiras-200">
                {income ? 'Recebido' : 'Pago'}
              </span>
            ) : null}

            <span className="inline-flex items-center text-[10px] text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded">
              {income ? (row.recurring ? 'Recorrente' : 'Só neste mês') : EXPENSE_TYPES[row.type]}
            </span>

            {!income && row.type === 'installment' && row.installment && (
              <span className="inline-flex items-center text-[10px] font-mono font-medium text-slate-600 bg-slate-100 px-1.5 py-0.5 rounded">
                {row.installment.current}/{row.installment.total}
              </span>
            )}

            {date && !done && (
              <span className="text-[10px] text-slate-400">
                {income ? 'dia' : 'vence'} {date.slice(8)}
              </span>
            )}
          </div>
        </div>

        <div className="w-24 sm:w-28 shrink-0">
          <MoneyInput
            label={`Valor de ${row.name || 'item'}`}
            value={row.value}
            onChange={value => onUpdate({ value })}
            className={`py-1.5 px-2 text-xs sm:text-sm ${done ? 'opacity-60' : ''}`}
          />
        </div>

        <button
          type="button"
          aria-label={`Detalhes de ${row.name || 'item'}`}
          onClick={() => setShowDrawer(true)}
          className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-palmeiras-600 hover:bg-palmeiras-50 transition-colors shrink-0 text-base font-bold"
        >
          ⋯
        </button>

        <button
          type="button"
          aria-label={`Remover ${row.name || 'item'}`}
          onClick={() => {
            if (window.confirm(`Remover ${row.name || 'este item'} deste mês?`)) {
              onDelete();
            }
          }}
          className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-300 hover:text-rose-600 hover:bg-rose-50 transition-colors shrink-0 text-base leading-none"
        >
          ×
        </button>
      </div>

      {income && row.received && !reviewing && (
        <div className="mt-2 ml-7 bg-palmeiras-50 border border-palmeiras-200 rounded-xl px-3 py-2 flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-semibold text-palmeiras-700">Recebido real (R$)</p>
            <p className="text-[10px] text-palmeiras-600">Previsto: {formatBRL(row.value)}</p>
          </div>
          <div className="w-28">
            <MoneyInput
              label={`Recebido real de ${row.name}`}
              value={row.actual ?? row.value}
              onChange={actual => onUpdate({ actual })}
              className="bg-white text-right py-1 px-2 text-xs sm:text-sm"
            />
          </div>
        </div>
      )}

      {showDrawer && (
        <TransactionDrawer
          row={row}
          income={income}
          onClose={() => setShowDrawer(false)}
          onUpdate={onUpdate}
          onDelete={() => {
            setShowDrawer(false);
            onDelete();
          }}
        />
      )}
    </article>
  );
}
