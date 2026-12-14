import { useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from '../lib/supabase';
import { emptyMonth, normalizeData, newRow, totals } from '../utils/finance';

function draftStorageKey(userId, month) {
  return `soma_draft_${userId}_${month}`;
}
function readDraft(key) {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}
function writeDraft(key, payload) {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(key, JSON.stringify(payload));
  } catch {}
}
function clearDraft(key) {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.removeItem(key);
  } catch {}
}

export function useFinanceData(userId, month) {
  const [data, setData] = useState(emptyMonth);
  const [revision, setRevision] = useState(0);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  // 'conflict': outro dispositivo salvou antes; 'network': falha temporária, tenta de novo sozinho.
  const [saveIssue, setSaveIssue] = useState(null);
  const [staleDraft, setStaleDraft] = useState(null);
  const retryCount = useRef(0);
  const savingRef = useRef(false);
  const editVersion = useRef(0);
  const activeMonth = useRef(month); activeMonth.current = month;
  const revisionRef = useRef(revision); revisionRef.current = revision;
  const dataRef = useRef(data); dataRef.current = data;
  const generation = useRef(0);
  const draftKey = draftStorageKey(userId, month);

  const load = useCallback(async (quiet = false, { discardDraft = false } = {}) => {
    const gen = ++generation.current;
    if (discardDraft) clearDraft(draftKey);
    if (!quiet) { setBusy(true); setLoaded(false); setStaleDraft(null); }
    const { data: row, error: err } = await supabase.from('finance_months').select('data,revision').eq('user_id', userId).eq('month', month).maybeSingle();
    if (gen !== generation.current) return;
    if (err) {
      if (!quiet) setError('Não foi possível carregar os dados. Verifique sua conexão e tente atualizar.');
    } else {
      let next;
      try { next = row ? normalizeData(row.data, { regenerateIds: false }) : emptyMonth(); }
      catch { setError('Os dados recebidos são inválidos. Exporte um backup antes de alterar.'); setBusy(false); return; }
      const serverRevision = row?.revision || 0;
      let restoredDraft = null;
      if (!quiet && !discardDraft) {
        const saved = readDraft(draftKey);
        if (saved && saved.revision === serverRevision) {
          try { restoredDraft = normalizeData(saved.data, { regenerateIds: false }); }
          catch { clearDraft(draftKey); }
        } else if (saved) {
          // Rascunho de uma versão anterior: não descarta em silêncio, deixa o usuário baixar.
          setStaleDraft(saved.data);
        }
      }
      setData(restoredDraft || next);
      setRevision(serverRevision);
      setDirty(Boolean(restoredDraft));
      setError('');
      setSaveIssue(null);
      setLoaded(true);
    }
    if (!quiet) setBusy(false);
  }, [userId, month, draftKey]);

  useEffect(() => { load(); return () => { generation.current++; }; }, [load]);
  useEffect(() => {
    if (dirty || busy || saving || !loaded) return;
    const refresh = () => { if (document.visibilityState === 'visible') load(true); };
    window.addEventListener('focus', refresh);
    const timer = setInterval(refresh, 30000);
    return () => { window.removeEventListener('focus', refresh); clearInterval(timer); };
  }, [dirty, busy, saving, loaded, load]);
  useEffect(() => {
    if (!dirty) return;
    const warn = event => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  function change(next) {
    editVersion.current++;
    generation.current++;
    setData(next);
    setDirty(true);
    setError('');
    writeDraft(draftKey, { revision: revisionRef.current, data: next });
  }
  function add(kind) { change({ ...data, [kind]: [...data[kind], newRow(kind)] }); }
  function update(kind, id, patch) { change({ ...data, [kind]: data[kind].map(row => row.id === id ? { ...row, ...patch } : row) }); }
  function remove(kind, id) { change({ ...data, [kind]: data[kind].filter(row => row.id !== id) }); }

  async function save() {
    if (savingRef.current || busy || !loaded) return false;
    if (!dirty) return true;
    let canonical;
    try { canonical = normalizeData(data, { regenerateIds: false }); }
    catch (err) { setError(err.message); setSaveIssue(null); return false; }
    savingRef.current = true; setSaving(true); setError('');
    const version = editVersion.current;
    try {
      const { data: nextRevision, error: err } = await supabase.rpc('save_finance_month', { p_month: month, p_data: canonical, p_revision: revision });
      if (err) throw err;
      if (activeMonth.current !== month) return false;
      retryCount.current = 0;
      setSaveIssue(null);
      setRevision(nextRevision);
      if (editVersion.current === version) {
        setData(canonical);
        setDirty(false);
        clearDraft(draftKey);
      } else {
        writeDraft(draftKey, { revision: nextRevision, data: dataRef.current });
      }
      return editVersion.current === version;
    } catch (err) {
      if (String(err?.message || '').includes('CONFLICT')) {
        setSaveIssue('conflict');
        setError('Este mês mudou em outro dispositivo. Suas alterações estão guardadas neste aparelho: baixe-as se quiser e carregue a versão da nuvem.');
      } else {
        setSaveIssue('network');
        setError('Sem conexão com a nuvem. Suas alterações estão guardadas neste aparelho e serão salvas assim que a conexão voltar.');
      }
      return false;
    } finally { savingRef.current = false; setSaving(false); }
  }

  useEffect(() => {
    if (!dirty || busy || saving || !loaded || error) return;
    const timer = setTimeout(() => { save(); }, 900);
    return () => clearTimeout(timer);
  }, [data, dirty, busy, saving, loaded, error, month, revision]);

  // Falha de rede: tenta de novo com espera crescente e imediatamente quando a conexão volta.
  useEffect(() => {
    if (saveIssue !== 'network' || !dirty || saving || busy) return;
    const retry = () => { retryCount.current++; save(); };
    const delay = Math.min(60000, 5000 * 2 ** retryCount.current);
    const timer = setTimeout(retry, delay);
    window.addEventListener('online', retry);
    return () => { clearTimeout(timer); window.removeEventListener('online', retry); };
  }, [saveIssue, dirty, saving, busy, data, revision]);

  function dismissStaleDraft() {
    setStaleDraft(null);
    const saved = readDraft(draftKey);
    if (saved && saved.revision !== revisionRef.current) clearDraft(draftKey);
  }

  async function createMonth(targetMonth, draft) {
    try {
      const canonical = normalizeData(draft, { regenerateIds: false });
      const { error: err } = await supabase.rpc('save_finance_month', { p_month: targetMonth, p_data: canonical, p_revision: 0 });
      if (err) throw err;
      return { ok: true, error: '' };
    } catch (err) {
      const message = err.message?.includes('CONFLICT')
        ? 'Esse mês já existe. Nada foi substituído. Feche a revisão e abra o mês pelo seletor.'
        : err.message || 'Não foi possível criar o mês. Tente novamente.';
      return { ok: false, error: message };
    }
  }

  return { ...data, data, busy, saving, dirty, error, saveIssue, staleDraft, dismissStaleDraft, loaded, load, save, change, add, update, remove, createMonth, ...totals(data) };
}
