import { useEffect, useRef, useState } from 'react';
import { formatBRL } from '../utils/currency';
import { EXPENSE_TYPES, dueDate, dueStatus, money } from '../utils/finance';
import Money from './Money';
import MoneyInput from './MoneyInput';
import TransactionDrawer from './TransactionDrawer';

export default function TransactionTable({ kind, rows, total, month, onAdd, onUpdate, onDelete, reviewing = false }) {
  const income = kind === 'income';
  const [typeFilter, setTypeFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [showDone, setShowDone] = useState(false);
  // Ao marcar pago, a linha fica no lugar por um instante para o selo confirmar antes de ir para "Pagas".
  const [held, setHeld] = useState(() => new Set());
  const timers = useRef(new Map());
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const hold = id => {
    setHeld(prev => new Set(prev).add(id));
    clearTimeout(timers.current.get(id));
    timers.current.set(id, setTimeout(() => setHeld(prev => { const next = new Set(prev); next.delete(id); return next; }), 800));
  };
  // O drawer vive aqui (não na linha) para não fechar quando a linha troca de grupo.
  const [drawerId, setDrawerId] = useState(null);
  const drawerRow = rows.find(r => r.id === drawerId);
  const open = r => (held.has(r.id) ? { ...r, paid: false, received: false } : r);
  const term = searchKey(search);
  const filtering = !!term || typeFilter !== 'all';

  const shown = rows.filter(row => {
    if (term && !searchKey(row.name).includes(term) && !(row.installments || []).some(p => searchKey(p.name).includes(term))) return false;
    if (!income && typeFilter !== 'all' && row.type !== typeFilter) return false;
    return true;
  });

  // Grupos derivados na renderização; nenhum dado é alterado.
  const isDone = row => (income ? open(row).received : open(row).paid);
  const groups = reviewing
    ? [{ key: 'all', title: null, rows: shown }]
    : [
        !income && { key: 'late', id: 'vencidas', title: 'Vencidas e de hoje', tone: 'late', rows: shown.filter(r => !isDone(r) && dueStatus(open(r), month)) },
        { key: 'open', title: income ? 'A receber' : 'A vencer', rows: shown.filter(r => !isDone(r) && !(!income && dueStatus(open(r), month))) },
        { key: 'done', title: income ? 'Recebidas' : 'Pagas', rows: shown.filter(isDone), collapsible: true },
      ].filter(Boolean).filter(g => g.rows.length);
  const fixedTotal = income ? 0 : money(rows.filter(r => r.type === 'fixed').reduce((s, r) => s + r.value, 0));
  const cardTotal = income ? 0 : money(rows.filter(r => r.type === 'card').reduce((s, r) => s + r.value, 0));
  const groupSum = list => money(list.reduce((sum, r) => sum + (income && r.received ? r.actual ?? r.value : r.value), 0));

  return (
    <section className="soma-rise surface overflow-hidden self-start">
      <div className="pl-4 pr-2 flex items-center justify-between gap-2 min-h-12">
        <h2 className="font-serif text-lg font-semibold text-slate-900">
          {income ? 'Rendas' : 'Contas e cartões'}
        </h2>
        <div className="flex items-center gap-1">
          <Money value={total} className="text-sm font-medium text-slate-900 mr-1" centsClass="text-slate-500" />
          {!reviewing && (rows.length > 4 || filtering) && (
            <button
              type="button"
              aria-expanded={showFilters}
              onClick={() => setShowFilters(v => !v)}
              className={`min-h-11 px-3 rounded-lg text-xs font-medium transition-colors duration-120 hover:bg-slate-100 ${filtering ? 'text-brand-800' : 'text-slate-500'}`}
            >
              Filtrar{filtering ? ' •' : ''}
            </button>
          )}
        </div>
      </div>

      {!income && !reviewing && (fixedTotal > 0 || cardTotal > 0) && (
        <p className="px-4 pb-2 -mt-1 flex flex-wrap gap-x-4 text-xs text-slate-500 tabular-nums">
          {fixedTotal > 0 && <span>Fixas <strong className="font-medium text-slate-700">{formatBRL(fixedTotal)}</strong></span>}
          {cardTotal > 0 && <span>Cartões <strong className="font-medium text-slate-700">{formatBRL(cardTotal)}</strong></span>}
          {total - fixedTotal - cardTotal > 0.005 && <span>Variáveis e outras <strong className="font-medium text-slate-700">{formatBRL(money(total - fixedTotal - cardTotal))}</strong></span>}
        </p>
      )}

      {showFilters && !reviewing && (
        <div className="px-4 pb-3 flex flex-wrap items-center gap-2">
          <input
            type="search"
            aria-label={`Buscar ${income ? 'rendas' : 'despesas'} por nome`}
            placeholder="Buscar por nome…"
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="field flex-1 min-w-40 !py-1.5 !text-sm"
          />
          {!income && (
            <select
              aria-label="Filtrar por tipo de despesa"
              value={typeFilter}
              onChange={e => setTypeFilter(e.target.value)}
              className="field !w-auto !py-1.5 !text-sm"
            >
              <option value="all">Todos os tipos</option>
              {Object.entries(EXPENSE_TYPES).map(([val, label]) => (
                <option key={val} value={val}>{label}</option>
              ))}
            </select>
          )}
        </div>
      )}

      {!shown.length && (
        <p className="px-4 py-6 text-center text-slate-500 text-sm">
          {rows.length
            ? 'Nenhum lançamento com este filtro.'
            : income
              ? 'Nenhuma renda ainda. Adicione o salário abaixo para o saldo fazer sentido.'
              : 'Nenhuma despesa ainda. Adicione abaixo, ou use a barra "Lançar" no topo.'}
        </p>
      )}

      {groups.map(group => {
        const open = !group.collapsible || showDone || filtering;
        return (
          <div key={group.key} id={group.id} className="scroll-mt-20">
            {group.title && (
              group.collapsible ? (
                <button
                  type="button"
                  aria-expanded={open}
                  onClick={() => setShowDone(v => !v)}
                  className="w-full min-h-11 px-4 flex items-center justify-between text-xs font-semibold text-slate-500 border-t border-slate-200/70 hover:bg-slate-50 transition-colors duration-120"
                >
                  <span>{group.title} ({group.rows.length}) <span aria-hidden="true">{open ? '▾' : '▸'}</span></span>
                  <Money value={groupSum(group.rows)} className="font-medium" centsClass="opacity-60" />
                </button>
              ) : (
                <div className={`px-4 min-h-9 flex items-end justify-between pb-1 text-xs font-semibold border-t border-slate-200/70 ${group.tone === 'late' ? 'text-rose-700' : 'text-slate-500'}`}>
                  <span>{group.title} ({group.rows.length})</span>
                  <Money value={groupSum(group.rows)} className="font-medium" centsClass="opacity-60" />
                </div>
              )
            )}
            {open && (
              <div className="divide-y divide-slate-200/60">
                {group.rows.map(row => (
                  <Row
                    key={row.id}
                    row={row}
                    income={income}
                    month={month}
                    onUpdate={patch => {
                      if (patch.paid || patch.received) hold(row.id);
                      onUpdate(row.id, patch);
                    }}
                    onDelete={() => onDelete(row.id)}
                    reviewing={reviewing}
                    onOpen={() => setDrawerId(row.id)}
                  />
                ))}
              </div>
            )}
          </div>
        );
      })}

      {drawerRow && (
        <TransactionDrawer
          row={drawerRow}
          income={income}
          onClose={() => setDrawerId(null)}
          onUpdate={patch => {
            if (patch.paid || patch.received) hold(drawerRow.id);
            onUpdate(drawerRow.id, patch);
          }}
          onDelete={() => {
            setDrawerId(null);
            onDelete(drawerRow.id);
          }}
        />
      )}

      <div className="border-t border-slate-200/70">
        <button
          type="button"
          className="w-full min-h-11 px-4 flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-brand-800 hover:bg-slate-50 transition-colors duration-120"
          onClick={() => {
            setTypeFilter('all');
            setSearch('');
            onAdd();
          }}
        >
          <span aria-hidden="true" className="text-base leading-none">+</span> Adicionar {income ? 'renda' : 'despesa'}
        </button>
      </div>
    </section>
  );
}

// Busca sem diferenciar maiúsculas nem acentos ("agua" encontra "Água").
function searchKey(text) {
  return String(text || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

function Row({ row, income, month, onUpdate, onOpen, reviewing }) {
  const done = income ? row.received : row.paid;
  const status = dueStatus(row, month);
  const date = dueDate(month, row.dueDay);

  const meta = [
    status === 'Atrasado' ? `Venceu dia ${date.slice(8)}` : status === 'Vence hoje' ? 'Vence hoje' : date && !done ? `${income ? 'dia' : 'vence dia'} ${date.slice(8)}` : null,
    income ? (row.recurring ? 'recorrente' : null) : EXPENSE_TYPES[row.type]?.toLowerCase(),
    !income && row.type === 'installment' && row.installment ? `${row.installment.current}/${row.installment.total}` : null,
  ].filter(Boolean);

  return (
    <article className="group flex items-center pr-3 sm:pr-4 transition-colors duration-120 hover:bg-slate-50/70 focus-within:bg-slate-50/70">
      {!reviewing ? (
        <button
          type="button"
          role="checkbox"
          aria-checked={!!done}
          aria-label={income ? `Marcar ${row.name || 'renda'} como recebida` : `Marcar ${row.name || 'despesa'} como paga`}
          onClick={() => {
            if (income) {
              const nextReceived = !row.received;
              onUpdate({ received: nextReceived, actual: nextReceived ? row.actual ?? row.value : null });
            } else {
              onUpdate({ paid: !row.paid });
            }
          }}
          className="w-12 h-14 shrink-0 flex items-center justify-center"
        >
          <span
            className={`w-[22px] h-[22px] rounded-full flex items-center justify-center border transition-colors duration-120 ${
              done
                ? 'bg-positive-600 border-positive-700 text-white shadow-[inset_0_1px_0_rgba(255,255,255,.25)]'
                : 'border-slate-300 bg-slate-50 shadow-inset group-hover:border-brand-600'
            }`}
          >
            {done && (
              <svg className="w-3 h-3 stroke-[3] soma-settle" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
              </svg>
            )}
          </span>
        </button>
      ) : <span className="w-3 shrink-0" />}

      <div className="flex-1 min-w-0 py-1.5">
        <input
          aria-label="Descrição"
          maxLength={120}
          value={row.name}
          placeholder={income ? 'Ex.: Salário' : 'Ex.: Conta de luz ou Cartão'}
          onChange={e => onUpdate({ name: e.target.value })}
          className={`relative z-10 block w-full min-w-0 bg-transparent h-6 text-[15px] font-medium rounded outline-none focus:bg-slate-100 px-1 -mx-1 ${
            done ? 'text-slate-500' : 'text-slate-900'
          }`}
        />
        <button
          type="button"
          aria-label={`Detalhes de ${row.name || 'item'}`}
          onClick={onOpen}
          className={`relative mt-0.5 -mb-1 min-h-6 min-w-11 max-w-full after:content-[''] after:absolute after:inset-x-0 after:-inset-y-2.5 text-left text-xs rounded hover:underline underline-offset-4 ${
            status === 'Atrasado' ? 'text-rose-700 font-medium' : status === 'Vence hoje' ? 'text-amber-800 font-medium' : 'text-slate-500'
          }`}
        >
          {meta.join(' · ') || 'Detalhes'}
          <span aria-hidden="true" className="ml-1 opacity-60 sm:opacity-0 sm:group-hover:opacity-60 sm:group-focus-within:opacity-60 transition-opacity duration-120">›</span>
        </button>
      </div>

      <div className="w-28 sm:w-32 shrink-0">
        <MoneyInput
          label={`Valor de ${row.name || 'item'}`}
          value={row.value}
          onChange={value => onUpdate({ value })}
          className={`num bg-transparent border-transparent shadow-none font-medium text-slate-900 hover:bg-slate-100 py-2 px-2 text-[15px] ${done ? 'opacity-55' : ''}`}
        />
      </div>

    </article>
  );
}
