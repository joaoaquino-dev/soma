import { useEffect, useRef, useState } from 'react';
import { EXPENSE_TYPES } from '../utils/finance';
import MoneyInput from './MoneyInput';

export default function QuickAddModal({ onAddRow, onClose }) {
  const dialog = useRef(null);
  const [kind, setKind] = useState('expense');
  const [type, setType] = useState('variable');
  const [name, setName] = useState('');
  const [value, setValue] = useState(0);
  const [dueDay, setDueDay] = useState('');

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

  function handleSubmit(e) {
    e.preventDefault();
    if (!name.trim()) return;

    const parsedDay = dueDay.trim() !== '' ? Math.min(31, Math.max(1, Math.trunc(Number(dueDay)))) : null;
    onAddRow(kind, {
      name: name.trim(),
      value,
      dueDay: Number.isInteger(parsedDay) ? parsedDay : null,
      ...(kind === 'expense' ? { type } : {}),
    });
    onClose();
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby="quick-add-title"
      onCancel={event => {
        event.preventDefault();
        onClose();
      }}
      onClick={event => {
        if (event.target === dialog.current) onClose();
      }}
      className="m-0 mt-auto sm:m-auto w-full max-w-md rounded-t-3xl sm:rounded-2xl bg-white p-5 shadow-2xl backdrop:bg-slate-900/40 backdrop:backdrop-blur-xs"
    >
      <div className="w-10 h-1 bg-slate-200 rounded-full mx-auto mb-3 sm:hidden" />

      <div className="flex items-center justify-between mb-3.5">
        <h3 id="quick-add-title" className="font-bold text-palmeiras-800 text-base">
          Novo lançamento
        </h3>
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar"
          className="w-8 h-8 rounded-full bg-slate-100 text-slate-500 hover:bg-slate-200 flex items-center justify-center font-bold text-sm transition-colors"
        >
          ✕
        </button>
      </div>

      <div className="grid grid-cols-2 gap-1.5 p-1 bg-palmeiras-50 rounded-xl mb-3.5 border border-palmeiras-200/50">
        <button
          type="button"
          onClick={() => setKind('expense')}
          className={`py-2 text-xs font-bold uppercase tracking-wider rounded-lg transition-all flex items-center justify-center gap-1.5 ${
            kind === 'expense'
              ? 'bg-white text-rose-700 shadow-xs'
              : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          <span className="w-2 h-2 rounded-full bg-rose-500" />
          Despesa
        </button>
        <button
          type="button"
          onClick={() => setKind('income')}
          className={`py-2 text-xs font-bold uppercase tracking-wider rounded-lg transition-all flex items-center justify-center gap-1.5 ${
            kind === 'income'
              ? 'bg-palmeiras-600 text-white shadow-xs'
              : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          <span className="w-2 h-2 rounded-full bg-white" />
          Renda
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3.5">
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">Descrição</label>
          <input
            autoFocus
            required
            maxLength={120}
            placeholder={kind === 'expense' ? 'Ex.: Aluguel, Cartão, Mercado' : 'Ex.: Salário, Freelance'}
            value={name}
            onChange={e => setName(e.target.value)}
            className="field rounded-xl text-base"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Valor (R$)</label>
            <MoneyInput
              label="Valor"
              value={value}
              onChange={setValue}
              className="text-left font-bold text-base bg-white"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Dia (opcional)</label>
            <input
              type="number"
              min="1"
              max="31"
              step="1"
              inputMode="numeric"
              placeholder="Ex.: 10"
              value={dueDay}
              onChange={e => setDueDay(e.target.value)}
              className="field rounded-xl text-base"
            />
          </div>
        </div>

        {kind === 'expense' && (
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Tipo</label>
            <select
              value={type}
              onChange={e => setType(e.target.value)}
              className="field bg-slate-50 rounded-xl text-sm"
            >
              {Object.entries(EXPENSE_TYPES)
                .filter(([key]) => key !== 'installment')
                .map(([key, label]) => (
                  <option key={key} value={key}>{label}</option>
                ))}
            </select>
          </div>
        )}

        <button
          type="submit"
          disabled={!name.trim()}
          className="w-full btn-primary py-3 rounded-xl font-bold text-base shadow-sm active:scale-98 transition-transform mt-1 flex items-center justify-center gap-2"
        >
          <span>+</span> Adicionar {kind === 'expense' ? 'despesa' : 'renda'}
        </button>
      </form>
    </dialog>
  );
}
