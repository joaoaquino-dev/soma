import { useEffect, useState } from 'react';
import { supabase } from './lib/supabase';
import { useFinanceData } from './hooks/useFinanceData';
import { monthKey, normalizeData, shiftMonth, dueStatus, newRow, money } from './utils/finance';
import { formatBRL } from './utils/currency';
import Brand from './components/Brand';
import SummaryCards from './components/SummaryCards';
import TransactionTable from './components/TransactionTable';
import Forecast from './components/Forecast';
import Auth from './components/Auth';
import MonthReview from './components/MonthReview';
import QuickAddModal from './components/QuickAddModal';
import MonthInsightsCard from './components/MonthInsightsCard';
import History from './components/History';

export default function App() {
  const [session, setSession] = useState(null);
  const [ready, setReady] = useState(false);
  const [recovery, setRecovery] = useState(false);
  const [authError, setAuthError] = useState('');

  useEffect(() => {
    supabase.auth.getSession().then(({ data, error }) => {
      setSession(data.session);
      setAuthError(error ? 'Não foi possível restaurar a sessão. Entre novamente.' : '');
      setReady(true);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, next) => {
      if (event === 'PASSWORD_RECOVERY') setRecovery(true);
      setSession(next);
      setReady(true);
    });
    return () => subscription.unsubscribe();
  }, []);

  if (!ready) return <p className="p-8 text-center text-slate-400">Carregando…</p>;
  if (recovery) return <Auth recovery onRecovered={() => setRecovery(false)} />;
  if (!session) {
    return (
      <>
        {authError && <p role="alert" className="p-4 text-center text-rose-700">{authError}</p>}
        <Auth onRecoveryRequested={() => setRecovery(true)} />
      </>
    );
  }
  return <Finance key={session.user.id} user={session.user} />;
}

function Finance({ user }) {
  const [month, setMonth] = useState(() => monthKey());
  const f = useFinanceData(user.id, month);
  const [notice, setNotice] = useState('');
  const [review, setReview] = useState(false);
  const [showQuickAdd, setShowQuickAdd] = useState(false);

  const [legacy, setLegacy] = useState(() => {
    try {
      const raw = localStorage.getItem('financasApp_v2');
      return raw ? normalizeData(JSON.parse(raw)) : null;
    } catch {
      return null;
    }
  });

  const discard = () => !f.dirty || window.confirm('Há alterações não salvas. Deseja descartá-las?');

  function clearLegacyStorage() {
    try { localStorage.removeItem('financasApp_v2'); } catch {}
    setLegacy(null);
  }

  async function navigateMonth(next) {
    if (f.busy || f.saving || !/^\d{4}-(0[1-9]|1[0-2])$/.test(next)) return;
    if (f.dirty && !(await f.save())) return;
    setMonth(next);
    setNotice('');
  }

  const isEmpty = !f.income.length && !f.expense.length;

  function exportData(data = f.data, suffix = '') {
    const url = URL.createObjectURL(new Blob([JSON.stringify({ month, ...data }, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `soma-${month}${suffix}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function importFile(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      if (file.size > 2e6) throw new Error('Arquivo muito grande.');
      const next = normalizeData(JSON.parse(await file.text()));
      if (isEmpty || window.confirm('Substituir os itens deste mês pelo arquivo? O arquivo será salvo automaticamente.')) {
        f.change(next);
        setNotice('Arquivo importado com sucesso.');
      }
    } catch (err) {
      setNotice(err.message || 'Arquivo inválido.');
    }
  }

  function handleQuickAddRow(kind, { name, value, dueDay, type, installment }) {
    const row = {
      ...newRow(kind),
      name,
      value,
      dueDay,
      ...(kind === 'expense' && type ? { type } : {}),
      ...(kind === 'expense' && type === 'installment' && installment ? { installment } : {}),
    };
    f.change({
      ...f.data,
      [kind]: [...f.data[kind], row],
    });
  }

  function handleAddToCard(cardId, { name, value, installment }) {
    const card = f.expense.find(row => row.id === cardId && row.type === 'card');
    if (!card || value <= 0) return;

    const nextTotal = money(card.value + value);
    if (nextTotal > 999999999) return;

    const patch = { value: nextTotal };
    if (installment) {
      patch.installments = [
        ...(card.installments || []),
        {
          id: crypto.randomUUID(),
          name: name || 'Compra parcelada',
          value,
          current: installment.current,
          total: installment.total,
        },
      ];
    }

    f.update('expense', cardId, patch);
    setNotice(
      installment
        ? `${name || 'Parcela'} (${installment.current}/${installment.total}) adicionada em ${card.name} · Fatura: ${formatBRL(nextTotal)}.`
        : `+${formatBRL(value)} somado em ${card.name} · Fatura: ${formatBRL(nextTotal)}.`
    );
  }

  return (
    <div className="soma-app min-h-screen bg-[#f4f7f5] pb-20 sm:pb-10 text-palmeiras-900">
      <header className="bg-white/95 border-b border-slate-200/90 border-t-4 border-t-palmeiras-600 sticky top-0 z-30 shadow-2xs backdrop-blur-md">
        <div className="max-w-5xl mx-auto px-3.5 py-2.5 flex justify-between gap-2 items-center">
          <Brand />

          <div className="flex gap-1.5 sm:gap-3 items-center">
            <CloudStatus f={f} onDiscardRefresh={() => { if (discard()) f.load(false, { discardDraft: true }); }} />

            <span className="text-xs text-slate-400 truncate hidden sm:block max-w-44 font-mono">
              {user.email}
            </span>

            <button
              className="text-xs text-slate-500 hover:text-palmeiras-600 font-semibold px-2 py-1.5 rounded-lg hover:bg-palmeiras-50 transition-colors"
              disabled={f.busy || f.saving}
              onClick={async () => {
                if (!f.saving && (!f.dirty || (await f.save()))) {
                  const { error } = await supabase.auth.signOut();
                  if (error) setNotice('Não foi possível sair. Tente novamente.');
                }
              }}
            >
              Sair
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-3.5 py-3.5 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1 bg-white p-1 rounded-xl border border-slate-200 shadow-2xs">
            <button
              className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-palmeiras-50 text-slate-600 disabled:opacity-40 transition-colors font-bold"
              aria-label="Mês anterior"
              disabled={f.busy || f.saving}
              onClick={() => navigateMonth(shiftMonth(month, -1))}
            >
              ‹
            </button>
            <input
              aria-label="Mês de pagamento"
              type="month"
              required
              value={month}
              disabled={f.busy || f.saving}
              onChange={e => navigateMonth(e.target.value)}
              className="border-0 bg-transparent text-xs sm:text-sm font-bold text-palmeiras-800 py-1 px-1.5 focus:ring-0 cursor-pointer"
            />
            <button
              className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-palmeiras-50 text-slate-600 disabled:opacity-40 transition-colors font-bold"
              aria-label="Próximo mês"
              disabled={f.busy || f.saving}
              onClick={() => navigateMonth(shiftMonth(month, 1))}
            >
              ›
            </button>
            {month !== monthKey() && (
              <button
                className="text-xs font-bold text-palmeiras-600 hover:bg-palmeiras-50 px-2 py-1 rounded-lg transition-colors"
                disabled={f.busy || f.saving}
                onClick={() => navigateMonth(monthKey())}
              >
                Hoje
              </button>
            )}
          </div>

          {f.loaded && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                className="hidden sm:inline-flex btn-secondary text-xs py-2 px-3 rounded-xl font-bold text-palmeiras-700 border-palmeiras-200 hover:bg-palmeiras-50"
                disabled={f.busy}
                onClick={() => setShowQuickAdd(true)}
              >
                + Novo lançamento
              </button>
              <button
                type="button"
                className="btn-primary text-xs py-2 px-3.5 rounded-xl font-bold"
                disabled={f.busy || f.saving || f.dirty || isEmpty}
                title={f.dirty ? 'Aguarde o salvamento automático para preparar o próximo mês' : 'Avançar parcelas e repetir contas fixas'}
                onClick={() => setReview(true)}
              >
                Preparar próximo mês
              </button>
            </div>
          )}
        </div>

        {f.error && (
          <div role="alert" className="bg-rose-50 border border-rose-200 text-rose-800 rounded-xl p-3 text-xs sm:text-sm flex items-center justify-between gap-2">
            <span>{f.error}</span>
            {f.dirty && f.saveIssue === 'conflict' ? (
              <div className="flex flex-wrap gap-1.5 shrink-0">
                <button className="btn-secondary text-xs py-1 px-3" onClick={() => exportData(f.data, '-minhas-alteracoes')}>
                  Baixar minhas alterações
                </button>
                <button
                  className="btn-primary text-xs py-1 px-3"
                  disabled={f.busy || f.saving}
                  onClick={() => {
                    if (window.confirm('Carregar a versão da nuvem? As alterações deste aparelho serão descartadas (baixe-as antes, se quiser).')) {
                      f.load(false, { discardDraft: true });
                    }
                  }}
                >
                  Carregar versão da nuvem
                </button>
              </div>
            ) : f.dirty && (
              <button
                className="btn-primary text-xs py-1 px-3 shrink-0"
                disabled={f.busy || f.saving}
                onClick={f.save}
              >
                Tentar agora
              </button>
            )}
          </div>
        )}

        {f.staleDraft && f.loaded && (
          <div role="status" className="bg-amber-50 border border-amber-200 text-amber-900 rounded-xl p-3 text-xs sm:text-sm flex flex-wrap items-center justify-between gap-2">
            <span>Encontramos alterações deste aparelho que não chegaram a ser salvas, feitas sobre uma versão anterior do mês.</span>
            <div className="flex gap-1.5 shrink-0">
              <button className="btn-secondary text-xs py-1 px-3" onClick={() => exportData(f.staleDraft, '-nao-salvas')}>
                Baixar
              </button>
              <button className="text-xs text-slate-500 hover:text-rose-700 px-2" onClick={f.dismissStaleDraft}>
                Descartar
              </button>
            </div>
          </div>
        )}

        {notice && (
          <p role="status" className="bg-palmeiras-50 text-palmeiras-700 border border-palmeiras-200 p-2.5 rounded-xl text-xs sm:text-sm flex justify-between items-center">
            {notice}
            <button aria-label="Fechar aviso" className="px-2 font-bold text-slate-400 hover:text-slate-700" onClick={() => setNotice('')}>×</button>
          </p>
        )}

        {legacy && f.loaded && (
          <div className="bg-palmeiras-50 border border-palmeiras-200 rounded-2xl p-3.5 text-xs sm:text-sm space-y-2">
            <p><strong>Encontramos dados antigos neste navegador.</strong> Deseja importá-los para este mês?</p>
            <div className="flex gap-2 flex-wrap">
              <button
                className="btn-secondary text-xs py-1.5"
                disabled={f.busy}
                onClick={() => {
                  if (isEmpty || window.confirm('Substituir os itens deste mês pelos dados antigos?')) {
                    f.change(legacy);
                    clearLegacyStorage();
                    setNotice('Dados antigos importados.');
                  }
                }}
              >
                Importar dados antigos
              </button>
              <button
                className="text-xs text-slate-500 hover:text-rose-700 px-2"
                onClick={clearLegacyStorage}
              >
                Descartar
              </button>
            </div>
          </div>
        )}

        {f.busy && !f.loaded && (
          <p className="py-10 text-center text-sm text-slate-400">Carregando mês…</p>
        )}

        {f.loaded && (
          <>
            <SummaryCards {...f} month={month} />

            {f.expense.some(row => dueStatus(row, month)) && (
              <div className="bg-rose-50/80 border border-rose-200/80 px-3 py-2 rounded-xl flex items-center gap-2 text-xs text-rose-900 font-medium">
                <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" />
                <span>Há contas vencidas ou vencendo hoje.</span>
              </div>
            )}

            <fieldset disabled={f.busy} className="grid grid-cols-1 gap-3.5">
              {['income', 'expense'].map(kind => (
                <TransactionTable
                  key={`${month}-${kind}`}
                  kind={kind}
                  month={month}
                  rows={f[kind]}
                  total={kind === 'income' ? f.totalIncome : f.totalExpense}
                  onAdd={() => f.add(kind)}
                  onUpdate={(id, patch) => f.update(kind, id, patch)}
                  onDelete={id => f.remove(kind, id)}
                />
              ))}
            </fieldset>

            {isEmpty && (
              <p className="text-xs sm:text-sm text-slate-500 text-center py-3">
                Mês vazio. Adicione lançamentos acima ou toque em <strong>+</strong> no celular.
              </p>
            )}

            <Forecast data={f.data} month={month} />

            <History userId={user.id} month={month} data={f.data} />

            {!isEmpty && <MonthInsightsCard key={month} month={month} data={f.data} compact />}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-200/80">
              <div className="flex flex-wrap gap-2">
                <button type="button" className="btn-secondary text-xs py-1.5" onClick={() => exportData()}>
                  Exportar backup (.json)
                </button>
                <label className={`btn-secondary text-xs py-1.5 cursor-pointer ${f.busy ? 'opacity-50' : ''}`}>
                  Importar backup
                  <input disabled={f.busy} className="sr-only" type="file" accept="application/json,.json" onChange={importFile} />
                </label>
              </div>
              <p className="text-[11px] text-slate-400 font-mono">
                Sincronizado via Supabase
              </p>
            </div>
          </>
        )}
      </main>

      <button
        type="button"
        aria-label="Adicionar lançamento rápido"
        onClick={() => setShowQuickAdd(true)}
        className="fixed bottom-5 right-4 sm:hidden z-40 w-14 h-14 bg-palmeiras-600 text-white rounded-full shadow-lg shadow-emerald-950/25 flex items-center justify-center text-3xl font-light hover:bg-palmeiras-700 active:scale-90 transition-transform"
      >
        +
      </button>

      {showQuickAdd && (
        <QuickAddModal
          cards={f.expense.filter(row => row.type === 'card')}
          onAddRow={handleQuickAddRow}
          onAddToCard={handleAddToCard}
          onClose={() => setShowQuickAdd(false)}
        />
      )}

      {review && (
        <MonthReview
          source={f.data}
          sourceMonth={month}
          targetMonth={shiftMonth(month, 1)}
          onClose={() => setReview(false)}
          onCreate={async draft => {
            const next = shiftMonth(month, 1);
            const result = await f.createMonth(next, draft);
            if (result.ok) {
              setReview(false);
              setMonth(next);
              setNotice('Próximo mês criado e salvo com sucesso!');
            }
            return result;
          }}
        />
      )}
    </div>
  );
}

function CloudStatus({ f, onDiscardRefresh }) {
  if (f.saving) {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200">
        <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
        <span className="hidden sm:inline">Salvando…</span>
      </span>
    );
  }
  if (f.dirty && f.saveIssue) {
    const conflict = f.saveIssue === 'conflict';
    return (
      <span
        title={conflict ? 'Conflito com outro dispositivo' : 'Sem conexão: salvaremos quando voltar'}
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200"
      >
        <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
        <span className="hidden sm:inline">{conflict ? 'Conflito' : 'Offline'}</span>
      </span>
    );
  }
  if (f.dirty) {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200">
        <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
        <span className="hidden sm:inline">Pendente</span>
      </span>
    );
  }
  if (f.error) {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold text-rose-700 bg-rose-50 border border-rose-200">
        <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
        <span className="hidden sm:inline">Erro</span>
      </span>
    );
  }
  return (
    <div className="flex items-center gap-1">
      <span
        title="Dados sincronizados na nuvem"
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold text-palmeiras-600 bg-palmeiras-50 border border-palmeiras-200"
      >
        <span className="w-1.5 h-1.5 rounded-full bg-palmeiras-600" />
        <span className="hidden sm:inline">Sincronizado</span>
      </span>
      <button
        type="button"
        title="Recarregar dados da nuvem"
        disabled={f.busy || f.saving}
        onClick={onDiscardRefresh}
        className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-palmeiras-600 hover:bg-palmeiras-50 transition-colors text-xs font-bold"
      >
        ↻
      </button>
    </div>
  );
}
