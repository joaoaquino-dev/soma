import Brand from './Brand';
import { useState } from 'react';
import { supabase, SUPABASE_URL } from '../lib/supabase';

export default function Auth({ recovery = false, onRecovered, onRecoveryRequested }) {
  const [mode, setMode] = useState(recovery ? 'password' : 'login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [link, setLink] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setMessage('');
    try {
      let result;
      const redirectTo = `${window.location.origin}${import.meta.env.BASE_URL}`;
      if (mode === 'login') result = await supabase.auth.signInWithPassword({ email, password });
      if (mode === 'signup') result = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: redirectTo } });
      if (mode === 'reset') result = await supabase.auth.resetPasswordForEmail(email, { redirectTo });
      if (mode === 'password') result = await supabase.auth.updateUser({ password });
      if (mode === 'verify') {
        const url = new URL(link.trim());
        const token_hash = url.searchParams.get('token') || url.searchParams.get('token_hash');
        const type = url.searchParams.get('type');
        if (url.origin !== new URL(SUPABASE_URL).origin || !token_hash || !['signup', 'email', 'recovery', 'magiclink'].includes(type)) {
          throw new Error('Link inválido. Copie o endereço do botão no e-mail recebido.');
        }
        result = await supabase.auth.verifyOtp({ token_hash, type });
        if (!result.error && type === 'recovery') {
          onRecoveryRequested?.();
          setMode('password');
        }
      }
      if (result.error) throw result.error;
      if (mode === 'signup' || mode === 'reset') {
        setMessage('Confira seu e-mail e o spam. Copie o endereço do botão recebido (sem abrir) e cole abaixo para continuar.');
        setMode('verify');
      }
      if (mode === 'password') onRecovered?.();
    } catch (err) {
      setMessage(
        err.message?.includes('Invalid login')
          ? 'E-mail ou senha incorretos.'
          : err.message?.includes('rate limit')
          ? 'Muitas tentativas. Aguarde alguns minutos antes de tentar novamente.'
          : err.message || 'Não foi possível conectar. Tente novamente.'
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="min-h-screen bg-canvas lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <aside className="soma-hero !rounded-none lg:!rounded-r-[28px] text-white px-6 pt-8 pb-10 lg:px-14 lg:py-16 flex flex-col justify-between gap-10 lg:min-h-screen">
        <span className="[&_.soma-wordmark]:!text-white [&_.soma-tagline]:!text-brand-200/80">
          <Brand />
        </span>
        <div className="soma-rise">
          <h1 className="font-serif text-4xl lg:text-6xl font-medium leading-[1.05] tracking-tight">
            Um mês<br />de cada vez.
          </h1>
          <p className="mt-4 text-base text-brand-200/85 max-w-sm leading-relaxed">
            Contas, faturas e parcelas no mesmo lugar, no celular e no computador.
          </p>
        </div>
        <p className="hidden lg:block text-sm text-brand-200/70 tabular-nums">Saldo previsto, dia a dia, sem planilha.</p>
      </aside>

      <div className="flex items-start lg:items-center justify-center px-6 py-8 lg:px-14">
        <div className="soma-rise w-full max-w-sm space-y-6">
          <h2 className="font-serif text-2xl font-semibold text-slate-900">
            {({ login: 'Entrar', signup: 'Criar conta', reset: 'Recuperar acesso', verify: 'Confirmar link', password: 'Nova senha' })[mode]}
          </h2>

        <form onSubmit={submit} className="space-y-4">
          {!['verify', 'password'].includes(mode) && (
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                E-mail
              </label>
              <input
                required
                autoComplete="email"
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="seu@email.com"
                className="field !min-h-12 text-base"
              />
            </div>
          )}

          {['login', 'signup', 'password'].includes(mode) && (
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                {mode === 'password' ? 'Nova senha' : 'Senha'}
              </label>
              <input
                required
                minLength={8}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                type="password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="Mínimo de 8 caracteres"
                className="field !min-h-12 text-base"
              />
            </div>
          )}

          {mode === 'verify' && (
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                Link recebido no e-mail
              </label>
              <input
                required
                type="url"
                value={link}
                onChange={e => setLink(e.target.value)}
                placeholder="Cole o endereço recebido no e-mail"
                className="field !min-h-12 text-base"
              />
            </div>
          )}

          <button
            disabled={busy}
            className="btn-primary w-full h-12 rounded-xl text-base font-semibold"
          >
            {busy
              ? 'Aguarde…'
              : ({
                  login: 'Entrar no Soma',
                  signup: 'Criar conta gratuita',
                  reset: 'Enviar recuperação',
                  verify: 'Confirmar e continuar',
                  password: 'Salvar nova senha',
                })[mode]}
          </button>
        </form>

        {message && (
          <p role="status" className="text-xs font-medium bg-white border border-slate-200 border-l-2 border-l-brand-600 text-slate-800 p-3.5 rounded-xl break-words leading-relaxed">
            {message}
          </p>
        )}

        {!recovery && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200 text-xs">
            <button
              type="button"
              className="min-h-11 font-semibold text-brand-800 hover:underline underline-offset-4"
              onClick={() => setMode(mode === 'signup' ? 'login' : 'signup')}
            >
              {mode === 'signup' ? 'Já tenho uma conta' : 'Criar nova conta'}
            </button>
            <div className="flex gap-2">
              <button
                type="button"
                className="min-h-11 text-slate-600 hover:text-brand-800 transition-colors duration-120"
                onClick={() => setMode('reset')}
              >
                Esqueci a senha
              </button>
              <span className="text-slate-300">·</span>
              <button
                type="button"
                className="min-h-11 text-slate-600 hover:text-brand-800 transition-colors duration-120"
                onClick={() => setMode('verify')}
              >
                Validar link
              </button>
            </div>
          </div>
        )}
        </div>
      </div>
    </main>
  );
}
