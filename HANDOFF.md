# 🔄 Handoff entre IAs (Claude ⇄ Gemini/Antigravity ⇄ Codex)
Entradas mais recentes no topo. Formato: `### AAAA-MM-DD HH:MM — [IA]` → Feito / Arquivos / Próximo passo

### 2026-12-01 17:05 BRT — Claude (nuvem)
- **Feito:** Aviso amigável quando a IA não está liberada para a conta ("Peça ao João para liberar", HTTP 403 `AI_NOT_ALLOWED`). Deploy do GitHub Pages separado em jobs build/deploy (falhava de forma intermitente com "No artifacts named github-pages").
- **Arquivos:** supabase/functions/gemini-assistant/index.ts, src/lib/gemini.js, .github/workflows/deploy.yml
- **Próximo passo:** publicar a edge function com o secret `ALLOWED_EMAILS` (João aprovou: só o e-mail dele).

### 2026-12-01 17:10 — Claude (nuvem)
- **Feito (PR #15, um commit por item):**
  1. Sincronização resiliente: falha de rede tenta salvar de novo sozinha (espera crescente + evento `online`); conflito mostra "Baixar minhas alterações" / "Carregar versão da nuvem"; rascunho de revisão antiga não é mais apagado em silêncio (aviso Baixar/Descartar). Status "Offline"/"Conflito".
  2. Edge function `gemini-assistant`: secret opcional `ALLOWED_EMAILS` restringe a IA a essas contas. **Ainda não publicada no Supabase** (aguarda ok do João); sem o secret o comportamento é o mesmo de antes.
  3. PWA: `public/manifest.webmanifest`, ícones 192/512, `public/sw.js` (rede primeiro, só mesma origem, nunca Supabase), registrado só em produção.
  4. Histórico dos últimos 12 meses (`src/components/History.jsx`, `monthHistory` em finance.js), carrega só ao abrir.
  5. Busca por nome (sem acento/maiúscula) nas tabelas, inclui parcelas dos cartões.
- **Arquivos:** src/hooks/useFinanceData.js, src/App.jsx, src/main.jsx, src/components/{History,TransactionTable}.jsx, src/utils/finance.js, supabase/functions/gemini-assistant/index.ts, public/*, index.html, docs/GUIA-DE-USO.md, tests/*
- **Próximo passo:** João revisar/mergear o PR #15; depois publicar a edge function e definir `ALLOWED_EMAILS` (ou desativar cadastro no painel do Supabase).

### 2026-12-01 15:30 — Claude
- **Feito:** CLAUDE.md e GEMINI.md passam a ler só as 3 primeiras entradas do HANDOFF.md (economia de tokens). Nenhum código alterado.
- **Arquivos:** CLAUDE.md, GEMINI.md, HANDOFF.md
- **Próximo passo:** —

### 2026-12-01 12:40 — Claude
- **Feito:** Configurado protocolo multi-IA (AGENTS.md, CLAUDE.md, GEMINI.md, HANDOFF.md). Nenhum código alterado.
- **Próximo passo:** —
