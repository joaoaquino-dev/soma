import { useState } from 'react';
import { parseQuickEntry } from '../utils/quickEntry';

// Barra de entrada: "mercado 85,90" + Enter lança uma despesa; "+ freela 900" lança uma renda.
// Sem valor reconhecido, abre a folha completa com a descrição já preenchida.
// A gravação passa pelo mesmo onAddRow do modal; nada paralelo.
export default function QuickBar({ disabled, onAddRow, onOpenSheet, onDone }) {
  const [text, setText] = useState('');

  function submit(e) {
    e.preventDefault();
    const entry = parseQuickEntry(text);
    if (!entry.name && !entry.value) return onOpenSheet({});
    if (!entry.name || !entry.value) return onOpenSheet({ name: entry.name, kind: entry.kind });
    onAddRow(entry.kind, { name: entry.name, value: entry.value, dueDay: null, ...(entry.kind === 'expense' ? { type: 'variable' } : {}) });
    onDone?.(`${entry.kind === 'income' ? 'Renda' : 'Despesa'} lançada: ${entry.name}.`);
    setText('');
  }

  return (
    <form
      onSubmit={submit}
      role="search"
      aria-label="Lançar rápido"
      className="fixed inset-x-0 bottom-0 z-40 sm:static sm:z-auto bg-canvas/95 sm:bg-transparent border-t border-slate-200 sm:border-0 px-3.5 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:p-0"
    >
      <div className="max-w-6xl mx-auto flex items-center gap-2 sm:rounded-2xl sm:border sm:border-slate-200 sm:bg-white sm:pl-4 sm:pr-1.5 sm:h-14 sm:shadow-[0_1px_0_rgba(255,255,255,.9)_inset,0_1px_2px_rgba(22,22,20,.06)]">
        <input
          aria-label="Lançar: descrição e valor"
          disabled={disabled}
          value={text}
          maxLength={140}
          enterKeyHint="send"
          autoComplete="off"
          onChange={e => setText(e.target.value)}
          placeholder="Ex.: mercado 85,90"
          className="field flex-1 min-w-0 !h-12 sm:!h-11 text-base sm:!border-0 sm:!bg-transparent sm:!shadow-none"
        />
        <button type="button" disabled={disabled} onClick={() => onOpenSheet({})} className="min-h-11 px-3 rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-100 transition-colors duration-120">
          Detalhes
        </button>
        <button type="submit" disabled={disabled || !text.trim()} className="btn-primary h-12 sm:h-11 px-5 rounded-xl text-sm font-semibold">
          Lançar
        </button>
      </div>
    </form>
  );
}
