import { useEffect, useRef, useState } from 'react';
import { formatBRL } from '../utils/currency';
import { EXPENSE_TYPES, installmentTotal, money } from '../utils/finance';
import MoneyInput from './MoneyInput';

export default function TransactionDrawer({ row, income, onClose, onUpdate, onDelete }) {
  const dialog = useRef(null);
  const [dueDayInput, setDueDayInput] = useState(row.dueDay == null ? '' : String(row.dueDay));
  const [dueDayError, setDueDayError] = useState('');
  const [parcelInput, setParcelInput] = useState(() => ({
    current: String(row.installment?.current ?? 1),
    total: String(row.installment?.total ?? 1),
  }));
  const [parcelError, setParcelError] = useState('');
  const [addingPurchase, setAddingPurchase] = useState(false);
  const [purchaseAmount, setPurchaseAmount] = useState(0);
  const [addedFeedback, setAddedFeedback] = useState('');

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

  function setType(type) {
    if (
      row.type === 'card' &&
      row.installments.length &&
      type !== 'card' &&
      !window.confirm('Mudar o tipo remove o detalhamento das parcelas deste cartão. O total será mantido. Continuar?')
    ) return;

    const nextInstallment = row.installment || { current: 1, total: 1 };
    if (type === 'installment') {
      setParcelInput({ current: String(nextInstallment.current), total: String(nextInstallment.total) });
      setParcelError('');
    }
    onUpdate({
      type,
      installments: type === 'card' ? row.installments : [],
      ...(type === 'installment' ? { installment: nextInstallment } : {}),
    });
  }

  function handleDueDayChange(raw) {
    setDueDayInput(raw);
    if (raw.trim() === '') {
      setDueDayError('');
      onUpdate({ dueDay: null });
      return;
    }
    const num = Number(raw);
    if (!Number.isInteger(num) || num < 1 || num > 31) {
      setDueDayError('Informe um dia inteiro entre 1 e 31.');
      return;
    }
    setDueDayError('');
    onUpdate({ dueDay: num });
  }

  function handleInstallmentChange(next) {
    setParcelInput(next);
    const current = Number(next.current);
    const total = Number(next.total);
    if (!Number.isInteger(current) || !Number.isInteger(total) || current < 1 || total < current || total > 600) {
      setParcelError('A parcela atual deve estar entre 1 e o total (máx. 600).');
      return;
    }
    setParcelError('');
    onUpdate({ installment: { current, total } });
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby="drawer-title"
      onCancel={event => {
        event.preventDefault();
        onClose();
      }}
      onClick={event => {
        if (event.target === dialog.current) onClose();
      }}
      className="m-0 mt-auto sm:m-auto w-full max-w-lg rounded-t-3xl sm:rounded-2xl bg-white p-0 shadow-2xl max-h-[85dvh] overflow-hidden backdrop:bg-slate-900/40 backdrop:backdrop-blur-xs"
    >
      <div className="p-4 sm:p-5 overflow-y-auto max-h-[85dvh]">
        <div className="w-10 h-1 bg-slate-200 rounded-full mx-auto mb-3 sm:hidden" />

        <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
          <div className="min-w-0">
            <h3 id="drawer-title" className="font-bold text-palmeiras-800 text-base truncate">
              {row.name || 'Sem nome'}
            </h3>
            <p className="text-xs text-slate-400">Repetição, vencimento e parcelamentos</p>
          </div>
          <button
            type="button"
            aria-label="Fechar detalhes"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-100 text-slate-500 hover:bg-slate-200 flex items-center justify-center font-bold text-sm shrink-0"
          >
            ✕
          </button>
        </div>

        <div className="space-y-3.5">
          {income ? (
            <label className="flex items-center gap-3 p-3 bg-palmeiras-50 rounded-xl cursor-pointer">
              <input
                type="checkbox"
                checked={row.recurring}
                onChange={e => onUpdate({ recurring: e.target.checked })}
                className="w-4 h-4 accent-palmeiras-600 rounded"
              />
              <span className="text-sm font-medium text-palmeiras-800">
                Repetir esta renda automaticamente no próximo mês
              </span>
            </label>
          ) : (
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Tipo da despesa</label>
              <select
                value={row.type}
                onChange={e => setType(e.target.value)}
                className="field bg-slate-50 border border-slate-200 text-sm rounded-xl"
              >
                {Object.entries(EXPENSE_TYPES).map(([val, label]) => (
                  <option key={val} value={val}>{label}</option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              {income ? 'Dia do recebimento' : 'Dia do vencimento'} (opcional)
            </label>
            <input
              type="number"
              min="1"
              max="31"
              step="1"
              inputMode="numeric"
              value={dueDayInput}
              onChange={e => handleDueDayChange(e.target.value)}
              placeholder="Ex.: 10"
              className="field bg-slate-50 border border-slate-200 text-sm rounded-xl"
            />
            {dueDayError && <p className="text-xs text-rose-600 mt-1">{dueDayError}</p>}
          </div>

          {!income && row.type === 'installment' && (
            <div className="p-3 bg-slate-50 border border-slate-200/80 rounded-xl space-y-2.5">
              <p className="text-xs font-semibold text-slate-700">Controle de parcelas</p>
              <ParcelFields value={parcelInput} onChange={handleInstallmentChange} />
              {parcelError && <p className="text-xs text-rose-600">{parcelError}</p>}
              <p className="text-[11px] text-slate-500">
                O valor principal acima é de uma parcela deste mês, não da compra inteira.
              </p>
            </div>
          )}

          {!income && row.type === 'card' && (
            <div className="space-y-3 border-t border-slate-100 pt-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700">Compras no cartão</span>
                <span className="text-xs text-slate-500 tabular-nums">
                  Parcelas: {formatBRL(installmentTotal(row))} · Fatura: <strong>{formatBRL(row.value)}</strong>
                </span>
              </div>

              <div>
                <button
                  type="button"
                  className="text-xs font-semibold text-palmeiras-600 hover:underline"
                  onClick={() => {
                    setAddingPurchase(!addingPurchase);
                    setAddedFeedback('');
                  }}
                >
                  {addingPurchase ? 'Cancelar soma' : '+ Somar compra avulsa na fatura'}
                </button>
                {addingPurchase && (
                  <form
                    onSubmit={e => {
                      e.preventDefault();
                      if (purchaseAmount > 0 && row.value + purchaseAmount <= 999999999) {
                        const nextTotal = money(row.value + purchaseAmount);
                        onUpdate({ value: nextTotal });
                        setAddedFeedback(`+${formatBRL(purchaseAmount)} somado à fatura (total: ${formatBRL(nextTotal)}).`);
                        setAddingPurchase(false);
                        setPurchaseAmount(0);
                      }
                    }}
                    className="flex gap-2 items-center mt-2"
                  >
                    <MoneyInput
                      autoFocus
                      label="Valor da compra"
                      value={purchaseAmount}
                      onChange={setPurchaseAmount}
                      className="text-sm bg-white"
                    />
                    <button type="submit" className="btn-primary text-xs py-2 px-3">
                      Somar
                    </button>
                  </form>
                )}
                {addedFeedback && (
                  <p role="status" className="mt-2 text-xs font-medium text-palmeiras-700 bg-palmeiras-50 border border-palmeiras-200 rounded-lg px-2.5 py-1.5">
                    ✓ {addedFeedback}
                  </p>
                )}
              </div>

              <CardInstallments row={row} onUpdate={onUpdate} />
            </div>
          )}

          {!income && row.type === 'variable' && (
            <p className="text-xs text-slate-500">O valor deste mês será sugerido como previsão para o próximo.</p>
          )}
        </div>

        <div className="mt-5 pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              if (window.confirm(`Remover "${row.name || 'este item'}" deste mês?`)) {
                onDelete();
              }
            }}
            className="text-xs text-rose-600 hover:text-rose-800 font-medium py-2 px-3 rounded-lg hover:bg-rose-50"
          >
            Excluir lançamento
          </button>
          <button
            type="button"
            onClick={onClose}
            className="btn-primary py-2 px-5 text-sm"
          >
            Concluir
          </button>
        </div>
      </div>
    </dialog>
  );
}

function ParcelFields({ value, onChange }) {
  return (
    <div className="grid grid-cols-2 gap-2">
      <label className="text-xs text-slate-500">
        Parcela atual
        <input
          type="number"
          inputMode="numeric"
          min="1"
          max="600"
          step="1"
          value={value.current}
          onChange={e => onChange({ ...value, current: e.target.value })}
          className="field mt-1 text-sm bg-white"
        />
      </label>
      <label className="text-xs text-slate-500">
        Total de parcelas
        <input
          type="number"
          inputMode="numeric"
          min="1"
          max="600"
          step="1"
          value={value.total}
          onChange={e => onChange({ ...value, total: e.target.value })}
          className="field mt-1 text-sm bg-white"
        />
      </label>
    </div>
  );
}

function CardInstallments({ row, onUpdate }) {
  const [draft, setDraft] = useState(null);
  const [originalValue, setOriginalValue] = useState(0);
  const [error, setError] = useState('');
  const [includeInTotal, setIncludeInTotal] = useState(true);
  const [feedback, setFeedback] = useState('');

  function saveParcel(e) {
    e.preventDefault();
    const current = Number(draft.current);
    const total = Number(draft.total);
    const diff = draft.id ? money(draft.value - originalValue) : draft.value;
    const nextCardValue = includeInTotal ? money(row.value + diff) : row.value;

    if (
      !draft.name.trim() ||
      draft.value <= 0 ||
      !Number.isInteger(current) ||
      !Number.isInteger(total) ||
      current < 1 ||
      total < current ||
      total > 600 ||
      nextCardValue < 0 ||
      nextCardValue > 999999999
    ) {
      setError('Preencha descrição, valor positivo e parcelas válidas (máximo 600).');
      return;
    }

    const updated = { id: draft.id || crypto.randomUUID(), name: draft.name.trim(), value: draft.value, current, total };
    onUpdate({
      installments: draft.id
        ? row.installments.map(p => (p.id === draft.id ? updated : p))
        : [...row.installments, updated],
      ...(includeInTotal && diff !== 0 ? { value: nextCardValue } : {}),
    });
    if (includeInTotal && diff !== 0) {
      setFeedback(`Fatura atualizada para ${formatBRL(nextCardValue)}.`);
    } else {
      setFeedback('');
    }
    setDraft(null);
    setError('');
  }

  return (
    <div className="space-y-2">
      <p className="text-[11px] text-slate-500">
        As parcelas cadastradas abaixo avançam automaticamente no próximo mês.
      </p>

      {feedback && (
        <p role="status" className="text-xs font-medium text-palmeiras-700 bg-palmeiras-50 border border-palmeiras-200 rounded-lg px-2.5 py-1.5">
          ✓ {feedback}
        </p>
      )}

      {row.installments.map(p => (
        <div key={p.id} className="flex justify-between items-center bg-slate-50 rounded-xl p-2.5 border border-slate-100">
          <div className="min-w-0">
            <p className="text-xs font-medium text-slate-800 break-words">{p.name}</p>
            <p className="text-[11px] text-slate-500 tabular-nums">
              {p.current}/{p.total} · {formatBRL(p.value)}
              {p.current === p.total ? ' · última' : ''}
            </p>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              className="text-xs text-palmeiras-600 font-semibold px-2 py-1 hover:underline"
              onClick={() => {
                setDraft({ ...p, current: String(p.current), total: String(p.total) });
                setOriginalValue(p.value);
                setIncludeInTotal(false);
                setError('');
                setFeedback('');
              }}
            >
              Editar
            </button>
            <button
              type="button"
              aria-label={`Remover parcela ${p.name}`}
              className="text-slate-400 hover:text-rose-600 px-2 py-1 text-sm"
              onClick={() => {
                if (window.confirm('Remover este detalhamento? O total da fatura não será alterado.')) {
                  onUpdate({ installments: row.installments.filter(item => item.id !== p.id) });
                }
              }}
            >
              ×
            </button>
          </div>
        </div>
      ))}

      {!draft ? (
        <button
          type="button"
          onClick={() => {
            setDraft({ name: '', value: 0, current: '1', total: '2' });
            setOriginalValue(0);
            setIncludeInTotal(true);
            setError('');
            setFeedback('');
          }}
          className="w-full py-2 text-xs text-palmeiras-600 font-semibold border border-dashed border-palmeiras-600/30 rounded-xl hover:bg-palmeiras-50"
        >
          + Cadastrar compra parcelada neste cartão
        </button>
      ) : (
        <form onSubmit={saveParcel} className="p-3 border rounded-xl bg-slate-50 space-y-2.5">
          <input
            autoFocus
            required
            maxLength={120}
            value={draft.name}
            onChange={e => setDraft({ ...draft, name: e.target.value })}
            placeholder="Ex.: Máquina de lavar"
            className="field text-sm bg-white"
          />
          <MoneyInput
            label="Valor de cada parcela"
            value={draft.value}
            onChange={value => setDraft({ ...draft, value })}
            className="bg-white text-sm"
          />
          <ParcelFields value={draft} onChange={setDraft} />
          {(!draft.id || draft.value !== originalValue) && (
            <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
              <input
                type="checkbox"
                checked={includeInTotal}
                onChange={e => setIncludeInTotal(e.target.checked)}
              />
              {draft.id
                ? `Ajustar fatura atual (${draft.value > originalValue ? '+' : ''}${formatBRL(money(draft.value - originalValue))})`
                : 'Somar esta parcela à fatura atual'}
            </label>
          )}
          {error && <p className="text-xs text-rose-600">{error}</p>}
          <div className="flex gap-2">
            <button type="submit" className="btn-primary text-xs py-1.5 px-3">
              {draft.id ? 'Atualizar parcela' : 'Adicionar parcela'}
            </button>
            <button type="button" onClick={() => { setDraft(null); setError(''); }} className="btn-secondary text-xs py-1.5 px-3">
              Cancelar
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
