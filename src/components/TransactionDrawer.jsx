import { useEffect, useRef, useState } from 'react';
import { formatBRL } from '../utils/currency';
import { EXPENSE_TYPES, installmentTotal, money } from '../utils/finance';
import { parseCardStatementWithAI } from '../lib/gemini';
import MoneyInput from './MoneyInput';
import Money from './Money';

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
      className="m-0 mt-auto sm:m-auto w-full max-w-lg rounded-t-3xl sm:rounded-2xl bg-white p-0 shadow-raised max-h-[85dvh] overflow-hidden backdrop:bg-[#161614]/50"
    >
      <div className="p-4 sm:p-5 overflow-y-auto max-h-[85dvh]">
        <div className="w-10 h-1 bg-slate-200 rounded-full mx-auto mb-3 sm:hidden" />

        <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
          <div className="min-w-0">
            <h3 id="drawer-title" className="font-serif font-semibold text-brand-800 text-lg truncate">
              {row.name || 'Sem nome'}
            </h3>
            {!income && row.type === 'card' ? (
              <p className="mt-1 text-xs text-slate-500">Fatura do mês</p>
            ) : (
              <p className="text-xs text-slate-500">Repetição, vencimento e parcelamentos</p>
            )}
          </div>
          <button
            type="button"
            aria-label="Fechar detalhes"
            onClick={onClose}
            className="w-11 h-11 -mr-2 rounded-full text-slate-500 hover:bg-slate-100 flex items-center justify-center text-sm shrink-0 transition-colors duration-120"
          >
            ✕
          </button>
        </div>

        {!income && row.type === 'card' && (
          <p className="-mt-2 mb-4 text-4xl font-medium leading-none text-slate-900">
            <Money value={row.value} centsClass="text-[0.55em] text-slate-500 font-normal" />
          </p>
        )}

        <div className="flex flex-col gap-3.5">
          {income ? (
            <label className="flex items-center gap-3 p-3 bg-brand-50 rounded-xl cursor-pointer">
              <input
                type="checkbox"
                checked={row.recurring}
                onChange={e => onUpdate({ recurring: e.target.checked })}
                className="w-4 h-4 accent-brand-600 rounded"
              />
              <span className="text-sm font-medium text-brand-800">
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

          {income && row.received && (
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Recebido de verdade (previsto {formatBRL(row.value)})
              </label>
              <MoneyInput
                label={`Recebido real de ${row.name || 'renda'}`}
                value={row.actual ?? row.value}
                onChange={actual => onUpdate({ actual })}
                className="text-sm bg-slate-50 !text-left"
              />
            </div>
          )}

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
            <div className="order-first space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700">Compras no cartão</span>
                <span className="text-xs text-slate-500 tabular-nums">
                  Parcelas: {formatBRL(installmentTotal(row))} · Fatura: <strong>{formatBRL(row.value)}</strong>
                </span>
              </div>

              <div>
                <button
                  type="button"
                  className={addingPurchase ? 'btn-secondary w-full min-h-11 text-sm' : 'btn-primary w-full min-h-12 text-sm font-semibold'}
                  onClick={() => {
                    setAddingPurchase(!addingPurchase);
                    setAddedFeedback('');
                  }}
                >
                  {addingPurchase ? 'Cancelar' : '+ Somar compra na fatura'}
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
                    <button type="submit" className="btn-primary text-sm min-h-11 px-4">
                      Somar
                    </button>
                  </form>
                )}
                {addedFeedback && (
                  <p role="status" className="mt-2 text-xs font-medium text-positive-700 bg-positive-50 border border-positive-200 rounded-lg px-2.5 py-1.5">
                    ✓ {addedFeedback}
                  </p>
                )}
              </div>

              <CardInstallments row={row} onUpdate={onUpdate} />
              <CardStatementImporter row={row} onUpdate={onUpdate} />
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
            className="min-h-11 text-sm text-rose-700 hover:text-rose-800 font-medium px-3 rounded-lg hover:bg-rose-50"
          >
            Excluir lançamento
          </button>
          <button
            type="button"
            onClick={onClose}
            className="btn-primary min-h-11 px-6 text-sm"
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
        <p role="status" className="text-xs font-medium text-positive-700 bg-positive-50 border border-positive-200 rounded-lg px-2.5 py-1.5">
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
              className="min-h-11 min-w-11 text-sm text-brand-700 font-semibold px-2 hover:underline"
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
              className="text-slate-500 hover:text-rose-600 min-w-11 min-h-11 text-base"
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
          className="w-full py-2 text-xs text-brand-600 font-semibold border border-dashed border-brand-600/30 rounded-xl hover:bg-brand-50"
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

function CardStatementImporter({ row, onUpdate }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const [selected, setSelected] = useState([]);
  const [totalMode, setTotalMode] = useState('keep');
  const [feedback, setFeedback] = useState('');

  async function handleReadStatement() {
    setLoading(true);
    setError('');
    setFeedback('');
    try {
      const parsed = await parseCardStatementWithAI({ text, file });
      setResult(parsed);
      setSelected(parsed.parcels.map(() => true));
      setTotalMode(parsed.invoiceTotal && row.value === 0 ? 'invoice' : 'keep');
      if (!parsed.parcels.length && !parsed.invoiceTotal) {
        setError('Nenhuma parcela ou total foi identificado na fatura.');
      }
    } catch (err) {
      setError(err.message || 'Não foi possível ler a fatura.');
    } finally {
      setLoading(false);
    }
  }

  function applyImported() {
    if (!result) return;
    const chosen = result.parcels
      .filter((_, i) => selected[i])
      .map(p => ({ ...p, id: crypto.randomUUID() }));

    const nextInstallments = [...row.installments, ...chosen];
    const patch = { installments: nextInstallments };

    if (totalMode === 'invoice' && result.invoiceTotal) {
      patch.value = result.invoiceTotal;
    } else if (totalMode === 'sum' && chosen.length) {
      const added = money(chosen.reduce((sum, p) => sum + p.value, 0));
      patch.value = money(row.value + added);
    }

    onUpdate(patch);
    setFeedback(
      `${chosen.length} ${chosen.length === 1 ? 'parcela importada' : 'parcelas importadas'}${
        patch.value !== undefined ? ` · Fatura: ${formatBRL(patch.value)}` : ''
      }.`
    );
    setResult(null);
    setText('');
    setFile(null);
    setOpen(false);
  }

  return (
    <div className="pt-2 border-t border-slate-100 space-y-2">
      <button
        type="button"
        onClick={() => {
          setOpen(prev => !prev);
          setError('');
        }}
        className="w-full py-2 text-xs text-brand-700 font-semibold bg-brand-50/70 border border-brand-200/80 rounded-xl hover:bg-brand-50 transition-colors"
      >
        {open ? 'Fechar leitor de fatura (IA)' : 'Importar parcelas da fatura com IA'}
      </button>

      {feedback && (
        <p role="status" className="text-xs font-medium text-positive-700 bg-positive-50 border border-positive-200 rounded-lg px-2.5 py-1.5">
          ✓ {feedback}
        </p>
      )}

      {open && (
        <div className="p-3 bg-slate-50 border border-slate-200/80 rounded-xl space-y-2.5">
          <p className="text-[11px] text-slate-500">
            Envie um print/PDF da fatura ou cole as linhas de compras parceladas.
          </p>

          <textarea
            rows={2}
            value={text}
            onChange={e => setText(e.target.value)}
            placeholder="Opcional: cole aqui o texto da fatura…"
            className="field text-xs bg-white rounded-lg resize-none"
          />

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <label
                title="Tirar foto da fatura"
                aria-label="Tirar foto da fatura"
                className="sm:hidden btn-secondary text-xs py-1.5 px-2.5 cursor-pointer shrink-0"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z" />
                  <circle cx="12" cy="13" r="3" />
                </svg>
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="sr-only"
                  onChange={e => {
                    setFile(e.target.files?.[0] || null);
                    e.target.value = '';
                  }}
                />
              </label>
              <label className="btn-secondary text-xs py-1.5 px-2.5 cursor-pointer truncate gap-1.5 min-w-0">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0" aria-hidden="true">
                  <path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48" />
                </svg>
                <span className="truncate">{file ? file.name : 'Anexar imagem/PDF'}</span>
                <input
                  type="file"
                  accept="image/*,application/pdf"
                  className="sr-only"
                  onChange={e => {
                    setFile(e.target.files?.[0] || null);
                    e.target.value = '';
                  }}
                />
              </label>
            </div>
            <button
              type="button"
              disabled={loading || (!text.trim() && !file)}
              onClick={handleReadStatement}
              className="btn-primary text-xs py-1.5 px-3 font-bold shrink-0 disabled:opacity-50"
            >
              {loading ? 'Lendo…' : 'Ler fatura'}
            </button>
          </div>

          {error && <p role="alert" className="text-xs text-rose-600">{error}</p>}

          {result && (result.parcels.length > 0 || result.invoiceTotal) && (
            <div className="pt-2 border-t border-slate-200/80 space-y-2">
              {result.invoiceTotal && (
                <p className="text-xs text-slate-700">
                  Total detectado na fatura: <strong className="tabular-nums">{formatBRL(result.invoiceTotal)}</strong>
                </p>
              )}

              {result.parcels.length > 0 && (
                <div className="space-y-1.5 max-h-44 overflow-y-auto pr-0.5">
                  {result.parcels.map((p, idx) => (
                    <label
                      key={`${p.name}-${p.current}-${p.total}-${idx}`}
                      className="flex items-center justify-between gap-2 bg-white border border-slate-200/80 rounded-lg px-2.5 py-1.5 cursor-pointer text-xs"
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <input
                          type="checkbox"
                          checked={Boolean(selected[idx])}
                          onChange={e =>
                            setSelected(prev => prev.map((v, i) => (i === idx ? e.target.checked : v)))
                          }
                          className="accent-brand-600"
                        />
                        <span className="truncate font-medium text-slate-800">{p.name}</span>
                      </span>
                      <span className="text-[11px] text-slate-500 tabular-nums shrink-0">
                        {p.current}/{p.total} · {formatBRL(p.value)}
                      </span>
                    </label>
                  ))}
                </div>
              )}

              <div className="space-y-1 text-[11px] text-slate-600">
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input type="radio" name="card-total-mode" checked={totalMode === 'keep'} onChange={() => setTotalMode('keep')} />
                  Manter valor atual da fatura ({formatBRL(row.value)})
                </label>
                {result.invoiceTotal && (
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input type="radio" name="card-total-mode" checked={totalMode === 'invoice'} onChange={() => setTotalMode('invoice')} />
                    Atualizar fatura para {formatBRL(result.invoiceTotal)}
                  </label>
                )}
                {result.parcels.length > 0 && (
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input type="radio" name="card-total-mode" checked={totalMode === 'sum'} onChange={() => setTotalMode('sum')} />
                    Somar parcelas selecionadas à fatura atual
                  </label>
                )}
              </div>

              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={applyImported}
                  disabled={!selected.some(Boolean) && totalMode === 'keep'}
                  className="btn-primary text-xs py-1.5 px-3 font-bold disabled:opacity-50"
                >
                  Aplicar seleção
                </button>
                <button
                  type="button"
                  onClick={() => setResult(null)}
                  className="btn-secondary text-xs py-1.5 px-3"
                >
                  Descartar
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
