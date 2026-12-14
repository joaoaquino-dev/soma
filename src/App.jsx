import { useEffect, useRef, useState } from 'react';
import { supabase } from './lib/supabase';
import { useFinanceData } from './hooks/useFinanceData';
import { monthKey, normalizeData, shiftMonth, dueStatus, newRow, money } from './utils/finance';
import { isMonthSettled, monthName, readSavedWorkingMonth, resolveInitialMonth, saveWorkingMonth } from './utils/activeMonth';
import { formatBRL } from './utils/currency';
import Brand from './components/Brand';
import MonthBar from './components/MonthBar';
import SummaryCards from './components/SummaryCards';
import TransactionTable from './components/TransactionTable';
import Forecast from './components/Forecast';
import Auth from './components/Auth';
import MonthReview from './components/MonthReview';
import QuickAddModal from './components/QuickAddModal';
import QuickBar from './components/QuickBar';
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

  if (!ready) return <div role="status" aria-label="Carregando" className="min-h-screen" />;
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
  const todayMonth = monthKey();
  const initialSaved = useRef(readSavedWorkingMonth(user.id, todayMonth));
  const [month, setMonth] = useState(() => initialSaved.current || todayMonth);
  const f = useFinanceData(user.id, month);
  const [notice, setNotice] = useState('');
  const [review, setReview] = useState(false);
  const [sheet, setSheet] = useState(null);
  const [nextMonthState, setNextMonthState] = useState({ forMonth: '', exists: false });
  const autoAdvancedRef = useRef(Boolean(initialSaved.current && initialSaved.current > todayMonth));
  const nextMonth = shiftMonth(month, 1);
  const nextMonthKnown = nextMonthState.forMonth === month;
  const nextMonthExists = nextMonthKnown && nextMonthState.exists;
  const settled = f.loaded && isMonthSettled(f.data);

  useEffect(() => {
    let cancelled = false;
    supabase
      .from('finance_months')
      .select('month')
      .eq('user_id', user.id)
      .eq('month', nextMonth)
      .maybeSingle()
      .then(({ data: row }) => {
        if (!cancelled) setNextMonthState({ forMonth: month, exists: Boolean(row) });
      })
      .catch(() => {
        if (!cancelled) setNextMonthState({ forMonth: month, exists: false });
      });
    return () => { cancelled = true; };
  }, [user.id, month, nextMonth]);

  useEffect(() => {
    if (autoAdvancedRef.current || !f.loaded || !nextMonthKnown || month !== todayMonth) return;
    autoAdvancedRef.current = true;
    const resolved = resolveInitialMonth({
      savedMonth: initialSaved.current,
      todayMonth,
      currentData: f.data,
      nextMonthExists,
    });
    if (resolved.month !== month) {
      saveWorkingMonth(user.id, resolved.month, todayMonth);
      setMonth(resolved.month);
      const from = monthName(todayMonth);
      const to = monthName(resolved.month);
      setNotice(`${from.charAt(0).toUpperCase()}${from.slice(1)} já está quitado. Abrimos ${to} para suas próximas contas.`);
    }
  }, [user.id, f.loaded, f.data, nextMonthKnown, nextMonthExists, month, todayMonth]);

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
    saveWorkingMonth(user.id, next, monthKey());
    setMonth(next);
    setNotice('');
  }

  const isEmpty = !f.income.length && !f.expense.length;
  const overdueCount = f.expense.filter(row => dueStatus(row, month)).length;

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

  const nextLabel = monthName(nextMonth);
  const prepareButton = nextMonthExists ? (
    <button
      type="button"
      className="min-h-11 inline-flex items-center text-sm font-medium text-white/90 hover:text-white underline-offset-4 hover:underline disabled:opacity-40 disabled:no-underline"
      disabled={f.busy || f.saving}
      onClick={() => navigateMonth(nextMonth)}
    >
      Ir para {nextLabel} →
    </button>
  ) : (
    <button
      type="button"
      className="min-h-11 inline-flex items-center text-sm font-medium text-white/90 hover:text-white underline-offset-4 hover:underline disabled:opacity-40 disabled:no-underline"
      disabled={f.busy || f.saving || f.dirty || isEmpty}
      title={f.dirty ? 'Aguarde o salvamento automático para preparar o próximo mês' : 'Avançar parcelas e repetir contas fixas'}
      onClick={() => setReview(true)}
    >
      Preparar {nextLabel} →
    </button>
  );

  return (
    <div className="soma-app min-h-screen pb-28 sm:pb-12 text-slate-900">
      <header className="bg-canvas">
        <div className="max-w-6xl mx-auto px-3.5 py-2 flex justify-between gap-2 items-center">
          <Brand />

          <div className="flex gap-1.5 sm:gap-3 items-center">
            {f.loaded && (<button type="button" className="hidden sm:inline-flex btn-secondary text-xs px-3" disabled={f.busy} onClick={() => setSheet({})}>+ Novo lançamento</button>)}
            <CloudStatus f={f} onDiscardRefresh={() => { if (discard()) f.load(false, { discardDraft: true }); }} />

            <span className="text-xs text-slate-500 truncate hidden sm:block max-w-44">
              {user.email}
            </span>

            <button
              className="min-h-11 text-sm text-slate-600 hover:text-brand-800 font-semibold px-3 rounded-lg hover:bg-slate-100 transition-colors"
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

      <MonthBar month={month} settled={settled} disabled={f.busy || f.saving} onNavigate={navigateMonth} />

      <main className="max-w-6xl mx-auto px-3.5 py-4 space-y-4">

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
          <p role="status" className="bg-white text-brand-800 border border-slate-200 border-l-2 border-l-brand-600 p-2.5 rounded-xl text-xs sm:text-sm flex justify-between items-center shadow-2xs">
            {notice}
            <button aria-label="Fechar aviso" className="px-2 font-bold text-slate-400 hover:text-slate-700" onClick={() => setNotice('')}>×</button>
          </p>
        )}

        {legacy && f.loaded && (
          <div className="surface p-3.5 text-xs sm:text-sm space-y-2">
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

        {f.busy && !f.loaded && <LoadingSkeleton />}

        {f.loaded && (
          <div className="space-y-4 lg:space-y-0 lg:grid lg:grid-cols-[340px_minmax(0,1fr)] lg:gap-6 lg:items-start">
            <aside key={month} className="lg:sticky lg:top-[72px]">
              <SummaryCards {...f} month={month} overdue={overdueCount} action={prepareButton} />
            </aside>

            <div className="space-y-4 min-w-0">
              {settled && month === todayMonth && nextMonthKnown && !nextMonthExists && (
                <div className="surface p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-l-2 border-l-positive-600">
                  <div className="space-y-0.5">
                    <p className="text-sm font-semibold text-slate-900 capitalize">
                      {monthName(month)} quitado
                    </p>
                    <p className="text-xs text-slate-600">
                      Todas as contas deste mês estão pagas. Prepare {nextLabel} para lançar as despesas do próximo mês.
                    </p>
                  </div>
                  <button
                    type="button"
                    className="btn-primary text-xs px-4 h-10 shrink-0"
                    disabled={f.dirty || f.saving}
                    onClick={() => setReview(true)}
                  >
                    Preparar {nextLabel} →
                  </button>
                </div>
              )}

              <QuickBar month={month} disabled={f.busy} onAddRow={handleQuickAddRow} onOpenSheet={setSheet} />

              <fieldset disabled={f.busy} className="grid grid-cols-1 gap-4">
                {['expense', 'income'].map(kind => (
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
                  Mês vazio. Digite na barra <strong>Lançar</strong> (ex.: mercado 85,90) ou use Preparar próximo mês no mês anterior.
                </p>
              )}

              <Forecast data={f.data} month={month} />

              <History userId={user.id} month={month} data={f.data} />

              {!isEmpty && <MonthInsightsCard key={month} month={month} data={f.data} compact />}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-200">
                <div className="flex flex-wrap gap-2">
                  <button type="button" className="btn-secondary text-xs py-1.5" onClick={() => exportData()}>
                    Exportar backup (.json)
                  </button>
                  <label className={`btn-secondary text-xs py-1.5 cursor-pointer ${f.busy ? 'opacity-50' : ''}`}>
                    Importar backup
                    <input disabled={f.busy} className="sr-only" type="file" accept="application/json,.json" onChange={importFile} />
                  </label>
                </div>
                <p className="text-xs text-slate-500">Sincronizado via Supabase</p>
              </div>
            </div>
          </div>
        )}
      </main>

      {sheet && (
        <QuickAddModal
          month={month}
          cards={f.expense.filter(row => row.type === 'card')}
          onAddRow={handleQuickAddRow}
          onAddToCard={handleAddToCard}
          initial={sheet}
          onClose={() => setSheet(null)}
        />
      )}

      {review && (
        <MonthReview
          source={f.data}
          sourceMonth={month}
          targetMonth={nextMonth}
          onClose={() => setReview(false)}
          onCreate={async draft => {
            const result = await f.createMonth(nextMonth, draft);
            if (result.ok) {
              saveWorkingMonth(user.id, nextMonth, monthKey());
              setNextMonthState({ forMonth: month, exists: true });
              setReview(false);
              setMonth(nextMonth);
              setNotice(`${nextLabel.charAt(0).toUpperCase()}${nextLabel.slice(1)} criado e salvo com sucesso!`);
            }
            return result;
          }}
        />
      )}
    </div>
  );
}

function LoadingSkeleton() {
  return (
    <div role="status" aria-label="Carregando mês" className="space-y-4 lg:space-y-0 lg:grid lg:grid-cols-[340px_minmax(0,1fr)] lg:gap-6">
      <div className="soma-skel h-72 rounded-2xl" />
      <div className="space-y-3">
        {[0, 1, 2, 3, 4].map(i => <div key={i} className="soma-skel h-14" style={{ opacity: 1 - i * 0.15 }} />)}
      </div>
    </div>
  );
}

function CloudStatus({ f, onDiscardRefresh }) {
  const conflict = f.saveIssue === 'conflict';
  const state = f.saving
    ? { label: 'Salvando…', dot: 'bg-amber-500', text: 'text-amber-800' }
    : f.dirty && f.saveIssue
      ? { label: conflict ? 'Conflito' : 'Offline', dot: 'bg-rose-500', text: 'text-rose-700', title: conflict ? 'Conflito com outro dispositivo' : 'Sem conexão: salvaremos quando voltar' }
      : f.dirty
        ? { label: 'Pendente', dot: 'bg-amber-500', text: 'text-amber-800' }
        : f.error
          ? { label: 'Erro', dot: 'bg-rose-600', text: 'text-rose-700' }
          : { label: 'Sincronizado', dot: 'bg-positive-600', text: 'text-slate-500' };
  const synced = !f.saving && !f.dirty && !f.error;
  return (
    <div className="flex items-center gap-1">
      <span title={synced ? 'Dados sincronizados na nuvem' : (state.title || state.label)} className={`inline-flex items-center gap-1.5 px-1.5 text-xs font-medium ${state.text}`}>
        <span className={`w-1.5 h-1.5 rounded-full ${state.dot}`} />
        <span className="hidden sm:inline">{state.label}</span>
      </span>
      {synced && (
        <button
          type="button"
          title="Recarregar dados da nuvem"
          aria-label="Recarregar dados da nuvem"
          disabled={f.busy || f.saving}
          onClick={onDiscardRefresh}
          className="w-11 h-11 rounded-lg flex items-center justify-center text-slate-500 hover:text-brand-700 hover:bg-slate-100 transition-colors text-sm"
        >
          ↻
        </button>
      )}
    </div>
  );
}
