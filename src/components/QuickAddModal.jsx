import { useEffect, useRef, useState } from 'react';
import { EXPENSE_TYPES, monthLabel } from '../utils/finance';
import { formatBRL } from '../utils/currency';
import { parseQuickAddWithAI } from '../lib/gemini';
import MoneyInput from './MoneyInput';

export default function QuickAddModal({ month = '', cards = [], initial = {}, onAddRow, onAddToCard, onClose }) {
  const dialog = useRef(null);
  const [kind, setKind] = useState(initial.kind || 'expense');
  const [type, setType] = useState('variable');
  const [targetCardId, setTargetCardId] = useState('');
  const [cardParcelled, setCardParcelled] = useState(false);
  const [name, setName] = useState(initial.name || '');
  const [value, setValue] = useState(initial.value || 0);
  const [dueDay, setDueDay] = useState('');
  const [parcelCurrent, setParcelCurrent] = useState('1');
  const [parcelTotal, setParcelTotal] = useState('2');

  const [showMore, setShowMore] = useState(false);
  const [showAi, setShowAi] = useState(false);
  const [aiText, setAiText] = useState('');
  const [aiFile, setAiFile] = useState(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');
  const [aiNote, setAiNote] = useState('');

  const selectedCard = kind === 'expense' ? cards.find(c => c.id === targetCardId) || null : null;

  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    element.querySelector('#qa-value')?.focus();
    const before = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      element.close();
      document.body.style.overflow = before;
    };
  }, []);

  async function handleAiFill() {
    setAiLoading(true);
    setAiError('');
    setAiNote('');
    try {
      const parsed = await parseQuickAddWithAI({ text: aiText, file: aiFile, cards });
      setKind(parsed.kind);
      setShowMore(true);
      if (parsed.name) setName(parsed.name);
      if (parsed.value > 0) setValue(parsed.value);
      setDueDay(parsed.dueDay ? String(parsed.dueDay) : '');

      if (parsed.kind === 'expense' && parsed.targetCardId) {
        const card = cards.find(c => c.id === parsed.targetCardId);
        setTargetCardId(parsed.targetCardId);
        if (parsed.installment) {
          setCardParcelled(true);
          setParcelCurrent(String(parsed.installment.current));
          setParcelTotal(String(parsed.installment.total));
        } else {
          setCardParcelled(false);
        }
        setAiNote(`Cartão encontrado: ${card?.name || 'Cartão'}. Revise e confirme abaixo.`);
      } else {
        setTargetCardId('');
        setCardParcelled(false);
        if (parsed.kind === 'expense' && parsed.type) {
          setType(parsed.type);
          if (parsed.type === 'installment' && parsed.installment) {
            setParcelCurrent(String(parsed.installment.current));
            setParcelTotal(String(parsed.installment.total));
          }
        }
        setAiNote('Campos preenchidos pela IA. Revise e confirme abaixo.');
      }
    } catch (err) {
      setAiError(err.message || 'Não foi possível interpretar com a IA.');
    } finally {
      setAiLoading(false);
    }
  }

  function handleSubmit(e) {
    e.preventDefault();
    const current = Math.min(600, Math.max(1, Math.trunc(Number(parcelCurrent) || 1)));
    const total = Math.min(600, Math.max(current, Math.trunc(Number(parcelTotal) || current)));

    if (selectedCard && onAddToCard) {
      if (value <= 0) return;
      if (cardParcelled && !name.trim()) return;
      onAddToCard(selectedCard.id, {
        name: name.trim(),
        value,
        installment: cardParcelled ? { current, total } : null,
      });
      onClose();
      return;
    }

    if (!name.trim()) return;
    const parsedDay = dueDay.trim() !== '' ? Math.min(31, Math.max(1, Math.trunc(Number(dueDay)))) : null;

    onAddRow(kind, {
      name: name.trim(),
      value,
      dueDay: Number.isInteger(parsedDay) ? parsedDay : null,
      ...(kind === 'expense' ? { type } : {}),
      ...(kind === 'expense' && type === 'installment' ? { installment: { current, total } } : {}),
    });
    onClose();
  }

  const parcelFields = (
    <div className="grid grid-cols-2 gap-3">
      <div>
        <label className="block text-xs font-semibold text-slate-600 mb-1">Parcela atual</label>
        <input type="number" min="1" max="600" step="1" inputMode="numeric" value={parcelCurrent} onChange={e => setParcelCurrent(e.target.value)} className="field text-sm" />
      </div>
      <div>
        <label className="block text-xs font-semibold text-slate-600 mb-1">Total de parcelas</label>
        <input type="number" min="1" max="600" step="1" inputMode="numeric" value={parcelTotal} onChange={e => setParcelTotal(e.target.value)} className="field text-sm" />
      </div>
    </div>
  );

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
      className="m-0 mt-auto sm:m-auto w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-white p-0 shadow-raised backdrop:bg-[#161614]/50"
    >
      <form onSubmit={handleSubmit} className="flex flex-col">
        <div className="px-5 pt-3 sm:pt-5">
          <div className="w-10 h-1 bg-slate-200 rounded-full mx-auto mb-2 sm:hidden" />
          <div className="flex items-center justify-between">
            <div>
              <h3 id="quick-add-title" className="font-serif font-semibold text-brand-800 text-xl">Novo lançamento</h3>
              {month && <p className="text-xs text-slate-500 capitalize">Para {monthLabel(month)}</p>}
            </div>
            <button type="button" onClick={onClose} aria-label="Fechar" className="w-11 h-11 -mr-2 rounded-full text-slate-500 hover:bg-slate-100 flex items-center justify-center text-sm transition-colors duration-120">✕</button>
          </div>
        </div>

        <div className="px-5 pt-2 pb-4 space-y-4">
          <div role="group" aria-label="Tipo de lançamento" className="grid grid-cols-2 p-1 bg-slate-100 rounded-xl">
            {[['expense', 'Despesa'], ['income', 'Renda']].map(([k, label]) => (
              <button
                key={k}
                type="button"
                aria-pressed={kind === k}
                onClick={() => setKind(k)}
                className={`min-h-11 text-sm font-semibold rounded-lg transition-colors duration-120 ${kind === k ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-800'}`}
              >
                {label}
              </button>
            ))}
          </div>

          <div>
            <label htmlFor="qa-value" className="block text-xs font-semibold text-slate-600 mb-1">
              {selectedCard && cardParcelled ? 'Valor de cada parcela' : 'Valor'}
            </label>
            <MoneyInput
              id="qa-value"
              autoFocus
              label="Valor"
              value={value}
              onChange={setValue}
              className="num !text-left !text-4xl !font-medium !h-16 !px-4 bg-white"
            />
          </div>

          <div>
            <label htmlFor="qa-name" className="block text-xs font-semibold text-slate-600 mb-1">
              {selectedCard && !cardParcelled ? 'Descrição (opcional)' : 'Descrição'}
            </label>
            <input
              id="qa-name"
              required={!selectedCard || cardParcelled}
              maxLength={120}
              placeholder={selectedCard ? 'Ex.: Amazon, Mercado, Tênis' : kind === 'expense' ? 'Ex.: Mercado, Aluguel' : 'Ex.: Salário, Freelance'}
              value={name}
              onChange={e => setName(e.target.value)}
              className="field !min-h-12 text-base"
            />
          </div>

          <div className="flex flex-wrap gap-x-4">
            <button type="button" aria-expanded={showMore} onClick={() => setShowMore(v => !v)} className="min-h-11 text-sm font-medium text-slate-600 hover:text-brand-800 underline-offset-4 hover:underline">
              {showMore ? 'Menos detalhes' : 'Mais detalhes'}
            </button>
            <button type="button" aria-expanded={showAi} onClick={() => setShowAi(v => !v)} className="min-h-11 text-sm font-medium text-slate-600 hover:text-brand-800 underline-offset-4 hover:underline">
              Preencher com IA
            </button>
          </div>

          {showAi && (
        <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-brand-800">
              Texto ou foto do comprovante
            </span>
            {aiFile && (
              <button
                type="button"
                onClick={() => setAiFile(null)}
                className="text-[11px] text-rose-600 hover:underline font-medium"
              >
                Remover anexo
              </button>
            )}
          </div>
          <div className="flex gap-1.5">
            <input
              type="text"
              value={aiText}
              onChange={e => setAiText(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  if ((aiText.trim() || aiFile) && !aiLoading) handleAiFill();
                }
              }}
              placeholder="Ex.: Mercado 185,40 dia 12 ou Tênis 3x 120"
              className="field rounded-lg text-xs bg-white py-2"
            />
            <label
              title="Tirar foto do comprovante"
              aria-label="Tirar foto do comprovante"
              className="sm:hidden btn-secondary text-xs px-2.5 py-2 rounded-lg cursor-pointer shrink-0 flex items-center"
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z" />
                <circle cx="12" cy="13" r="3" />
              </svg>
              <input
                type="file"
                accept="image/*"
                capture="environment"
                className="sr-only"
                onChange={e => {
                  setAiFile(e.target.files?.[0] || null);
                  e.target.value = '';
                }}
              />
            </label>
            <label
              title="Anexar foto ou PDF de comprovante"
              aria-label="Anexar foto ou PDF de comprovante"
              className="btn-secondary text-xs px-2.5 py-2 rounded-lg cursor-pointer shrink-0 flex items-center"
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48" />
              </svg>
              <input
                type="file"
                accept="image/*,application/pdf"
                className="sr-only"
                onChange={e => {
                  setAiFile(e.target.files?.[0] || null);
                  e.target.value = '';
                }}
              />
            </label>
            <button
              type="button"
              disabled={aiLoading || (!aiText.trim() && !aiFile)}
              onClick={handleAiFill}
              className="btn-primary text-xs px-3 py-2 rounded-lg font-bold shrink-0 disabled:opacity-50"
            >
              {aiLoading ? '…' : 'IA'}
            </button>
          </div>
          {aiFile && (
            <p className="text-[11px] text-positive-700 truncate">
              Anexo: <strong>{aiFile.name}</strong>
            </p>
          )}
          {aiError && <p role="alert" className="text-[11px] text-rose-700 font-medium">{aiError}</p>}
          {aiNote && <p role="status" className="text-[11px] text-positive-700 font-medium">✓ {aiNote}</p>}
        </div>
          )}

          {showMore && (
            <div className="space-y-3.5">
              {kind === 'expense' && cards.length > 0 && (
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Onde lançar</label>
                  <select value={targetCardId} onChange={e => setTargetCardId(e.target.value)} className="field text-sm">
                    <option value="">Criar nova despesa</option>
                    {cards.map(card => (
                      <option key={card.id} value={card.id}>Somar na fatura: {card.name || 'Cartão'} ({formatBRL(card.value)})</option>
                    ))}
                  </select>
                </div>
              )}

              {!selectedCard && (
                <div className={`grid gap-3 ${kind === 'expense' ? 'grid-cols-2' : 'grid-cols-1'}`}>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">Dia (opcional)</label>
                    <input type="number" min="1" max="31" step="1" inputMode="numeric" placeholder="Ex.: 10" value={dueDay} onChange={e => setDueDay(e.target.value)} className="field text-sm" />
                  </div>
                  {kind === 'expense' && (
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">Tipo</label>
                      <select value={type} onChange={e => setType(e.target.value)} className="field text-sm">
                        {Object.entries(EXPENSE_TYPES).map(([key, label]) => (
                          <option key={key} value={key}>{label}</option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
              )}

              {kind === 'expense' && selectedCard && (
                <label className="flex items-center gap-2 min-h-11 text-sm text-slate-700 cursor-pointer">
                  <input type="checkbox" className="w-4 h-4" checked={cardParcelled} onChange={e => setCardParcelled(e.target.checked)} />
                  Compra parcelada (registrar parcelas neste cartão)
                </label>
              )}
              {kind === 'expense' && ((selectedCard && cardParcelled) || (!selectedCard && type === 'installment')) && parcelFields}
            </div>
          )}
        </div>

        <div className="sticky bottom-0 bg-white border-t border-slate-100 px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <button
            type="submit"
            disabled={selectedCard ? value <= 0 || (cardParcelled && !name.trim()) : !name.trim()}
            className="w-full btn-primary h-14 rounded-xl font-semibold text-base"
          >
            {selectedCard
              ? cardParcelled
                ? `Adicionar ${parcelCurrent}/${parcelTotal} em ${selectedCard.name} (+${formatBRL(value)})`
                : `Somar ${formatBRL(value)} em ${selectedCard.name}`
              : `Adicionar ${kind === 'expense' ? 'despesa' : 'renda'}`}
          </button>
        </div>
      </form>
    </dialog>
  );
}
