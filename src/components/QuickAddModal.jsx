import { useEffect, useRef, useState } from 'react';
import { EXPENSE_TYPES } from '../utils/finance';
import { formatBRL } from '../utils/currency';
import { parseQuickAddWithAI } from '../lib/gemini';
import MoneyInput from './MoneyInput';

export default function QuickAddModal({ cards = [], onAddRow, onAddToCard, onClose }) {
  const dialog = useRef(null);
  const [kind, setKind] = useState('expense');
  const [type, setType] = useState('variable');
  const [targetCardId, setTargetCardId] = useState('');
  const [cardParcelled, setCardParcelled] = useState(false);
  const [name, setName] = useState('');
  const [value, setValue] = useState(0);
  const [dueDay, setDueDay] = useState('');
  const [parcelCurrent, setParcelCurrent] = useState('1');
  const [parcelTotal, setParcelTotal] = useState('2');

  const [aiText, setAiText] = useState('');
  const [aiFile, setAiFile] = useState(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');
  const [aiNote, setAiNote] = useState('');

  const selectedCard = kind === 'expense' ? cards.find(c => c.id === targetCardId) || null : null;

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

  async function handleAiFill() {
    setAiLoading(true);
    setAiError('');
    setAiNote('');
    try {
      const parsed = await parseQuickAddWithAI({ text: aiText, file: aiFile, cards });
      setKind(parsed.kind);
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
      className="m-0 mt-auto sm:m-auto w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-white p-5 shadow-2xl backdrop:bg-slate-900/40 backdrop:backdrop-blur-xs"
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

      <div className="mb-3.5 p-3 rounded-xl bg-palmeiras-50/70 border border-palmeiras-200/70 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-palmeiras-800">
            Preencher com IA (texto ou comprovante)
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
              if (e.key === 'Enter' && (aiText.trim() || aiFile) && !aiLoading) {
                e.preventDefault();
                handleAiFill();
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
          <p className="text-[11px] text-palmeiras-700 truncate">
            Anexo: <strong>{aiFile.name}</strong>
          </p>
        )}
        {aiError && <p role="alert" className="text-[11px] text-rose-700 font-medium">{aiError}</p>}
        {aiNote && <p role="status" className="text-[11px] text-palmeiras-700 font-medium">✓ {aiNote}</p>}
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
        {kind === 'expense' && cards.length > 0 && (
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Onde lançar</label>
            <select
              value={targetCardId}
              onChange={e => setTargetCardId(e.target.value)}
              className={`field rounded-xl text-sm ${
                selectedCard ? 'bg-palmeiras-50 border-palmeiras-300 font-semibold text-palmeiras-900' : 'bg-slate-50'
              }`}
            >
              <option value="">Criar nova despesa</option>
              {cards.map(card => (
                <option key={card.id} value={card.id}>
                  Somar na fatura: {card.name || 'Cartão'} ({formatBRL(card.value)})
                </option>
              ))}
            </select>
          </div>
        )}

        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">
            {selectedCard && !cardParcelled ? 'Descrição (opcional)' : 'Descrição'}
          </label>
          <input
            autoFocus
            required={!selectedCard || cardParcelled}
            maxLength={120}
            placeholder={
              selectedCard
                ? 'Ex.: Amazon, Mercado, Tênis'
                : kind === 'expense'
                  ? 'Ex.: Aluguel, Cartão, Mercado'
                  : 'Ex.: Salário, Freelance'
            }
            value={name}
            onChange={e => setName(e.target.value)}
            className="field rounded-xl text-base"
          />
        </div>

        <div className={`grid ${selectedCard ? 'grid-cols-1' : 'grid-cols-2'} gap-3`}>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              {selectedCard && cardParcelled ? 'Valor de cada parcela (R$)' : 'Valor (R$)'}
            </label>
            <MoneyInput
              label="Valor"
              value={value}
              onChange={setValue}
              className="text-left font-bold text-base bg-white"
            />
          </div>
          {!selectedCard && (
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
          )}
        </div>

        {kind === 'expense' && selectedCard && (
          <div className="space-y-2.5">
            <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={cardParcelled}
                onChange={e => setCardParcelled(e.target.checked)}
              />
              Compra parcelada (registrar parcelas neste cartão)
            </label>

            {cardParcelled && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Parcela atual</label>
                  <input
                    type="number"
                    min="1"
                    max="600"
                    step="1"
                    inputMode="numeric"
                    value={parcelCurrent}
                    onChange={e => setParcelCurrent(e.target.value)}
                    className="field rounded-xl text-sm bg-slate-50"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Total de parcelas</label>
                  <input
                    type="number"
                    min="1"
                    max="600"
                    step="1"
                    inputMode="numeric"
                    value={parcelTotal}
                    onChange={e => setParcelTotal(e.target.value)}
                    className="field rounded-xl text-sm bg-slate-50"
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {kind === 'expense' && !selectedCard && (
          <div className="space-y-2.5">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Tipo</label>
              <select
                value={type}
                onChange={e => setType(e.target.value)}
                className="field bg-slate-50 rounded-xl text-sm"
              >
                {Object.entries(EXPENSE_TYPES).map(([key, label]) => (
                  <option key={key} value={key}>{label}</option>
                ))}
              </select>
            </div>

            {type === 'installment' && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Parcela atual</label>
                  <input
                    type="number"
                    min="1"
                    max="600"
                    step="1"
                    inputMode="numeric"
                    value={parcelCurrent}
                    onChange={e => setParcelCurrent(e.target.value)}
                    className="field rounded-xl text-sm bg-slate-50"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Total de parcelas</label>
                  <input
                    type="number"
                    min="1"
                    max="600"
                    step="1"
                    inputMode="numeric"
                    value={parcelTotal}
                    onChange={e => setParcelTotal(e.target.value)}
                    className="field rounded-xl text-sm bg-slate-50"
                  />
                </div>
              </div>
            )}
          </div>
        )}

        <button
          type="submit"
          disabled={selectedCard ? value <= 0 || (cardParcelled && !name.trim()) : !name.trim()}
          className="w-full btn-primary py-3 rounded-xl font-bold text-sm sm:text-base shadow-sm active:scale-98 transition-transform mt-1 flex items-center justify-center gap-2"
        >
          {selectedCard ? (
            cardParcelled ? (
              <>Adicionar {parcelCurrent}/{parcelTotal} em {selectedCard.name} (+{formatBRL(value)})</>
            ) : (
              <>Somar {formatBRL(value)} em {selectedCard.name}</>
            )
          ) : (
            <>
              <span>+</span> Adicionar {kind === 'expense' ? 'despesa' : 'renda'}
            </>
          )}
        </button>
      </form>
    </dialog>
  );
}
