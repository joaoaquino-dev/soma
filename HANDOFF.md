# 🔄 Handoff entre IAs (Claude ⇄ Gemini/Antigravity ⇄ Codex)

### 2026-12-14 10:48 — Gemini/Antigravity
- **Feito:** Fluxo inteligente de mês ativo para não travar no mês atual quando ele já foi quitado (ou quando o usuário já está lançando contas do mês seguinte):
  - `src/utils/activeMonth.js`: `isMonthSettled`, `resolveInitialMonth` (avança automaticamente para o próximo mês se o atual estiver 100% pago e o próximo existir), `readSavedWorkingMonth`/`saveWorkingMonth` (lembra o mês de trabalho atual ou futuro no `localStorage`, ignorando consultas a meses passados) e `monthContext`/`monthName`.
  - `src/App.jsx`: checa se o próximo mês já existe na nuvem; auto-avança quando o mês atual está quitado e o próximo já existe; exibe banner de "Mês quitado" com CTA `Preparar <mês> →` quando o próximo ainda não foi criado; botão do cartão focal alterna entre `Ir para <mês> →` (se já existe) e `Preparar <mês> →` (se não existe).
  - `src/components/MonthBar.jsx`: exibe selo de contexto temporal (`Mês atual`, `Quitado`, `Próximo mês`, `Mês passado`) e troca botão `Hoje` por `Mês atual`.
  - `src/components/QuickBar.jsx` e `src/components/QuickAddModal.jsx`: exibem o mês de destino no placeholder, no aviso de confirmação e no subtítulo do modal para eliminar dúvida sobre onde o lançamento vai cair.
- **Regras intactas:** `useFinanceData.js`, `createMonth` e concorrência otimista intocados; nenhuma migration; 39/39 testes passando (`tests/activeMonth.test.js` adicionado) e `npm run build` ok.
- **Arquivos:** src/utils/activeMonth.js, tests/activeMonth.test.js, src/App.jsx, src/components/MonthBar.jsx, src/components/QuickBar.jsx, src/components/QuickAddModal.jsx
- **Próximo passo:** João validar no uso real (e fazer commit/push quando quiser publicar no GitHub Pages).

### 2026-12-14 — Claude (UX fase 2, branch feature/ux-fase-2)
- **Feito:** mudança estrutural, não só cor. Mês virou título de navegação fixo (MonthBar) e desktop em duas colunas; cartão focal com saldo grande e centavos atenuados (Money.jsx); lista agrupada em Vencidas/A vencer/Pagas (Pagas recolhida), linhas sem chips/⋯/×, detalhes e exclusão só no drawer, "Recebido real" movido para o drawer; barra "Lançar" (QuickBar, texto livre "mercado 85,90", "+" vira renda, interpretador local em src/utils/quickEntry.js com testes) no lugar do botão flutuante; folha de lançamento com valor em destaque e "Mais detalhes"; Forecast/History como seções leves; resumo do "Preparar próximo mês" em um objeto focal; login em duas áreas. Lançar despesa comum: 4 toques antes, 2 agora (barra + Lançar; 1 com Enter).
- **Regras intactas:** `git diff main -- src/hooks src/lib` vazio; a barra grava pelo mesmo handleQuickAddRow do modal; "somar compra" continua só no cartão (modal/drawer); Preparar próximo mês mantém o mesmo onCreate/createMonth.
- **Arquivos:** src/App.jsx, src/components/{MonthBar,SummaryCards,Money,TransactionTable,TransactionDrawer,QuickBar,QuickAddModal,Forecast,History,MonthReview,Auth}.jsx, src/utils/quickEntry.js, tests/quickEntry.test.js
- **Atenção:** `.tmp-preview/` é só de teste (mock do Supabase), não versionar. Antes/depois em Desktop\Fotos e Videos IA\Soma\{antes,depois}.
- **Também:** drawer do cartão com fatura em destaque e "Somar compra" como ação principal; alvos de toque de 44px; selo de pago visível por 800ms antes da linha ir para Pagas; foco abre no valor.
- **Próximo passo:** João revisar no celular real (teclado do iOS com a barra fixa só se valida em aparelho). Gesto de arrastar para pagar e atalho de teclado `N` ficaram de fora.
Entradas mais recentes no topo. Formato: `### 2026-12-14 — Claude
- **Feito:** Redesign visual na branch feat/ui-redesign. Já havia WIP de outra sessão (tokens de sombra/raio, verde Palmeiras), mantido e salvo em .tmp-preview/wip-redesign-2026-12-14.patch. Novo: cartão de saldo vira o único objeto com profundidade (.soma-hero, brilho de topo, sombra em camadas), seletor de mês e "Preparar próximo mês" movidos para dentro dele, topo sem barra, "Novo lançamento" no header (desktop), listas planas só com borda. Direção validada com advisor e agy. Só markup/classes, sem mexer em sync. Segunda passada: linhas da lista sem caixa nos valores (só aparece ao passar o mouse/focar), "Filtrar:" removido, "Adicionar" virou texto discreto, verde só no cartão, botão e checkbox. Mês trocado dentro do cartão testado no mock.
- **Arquivos:** src/App.jsx, src/components/SummaryCards.jsx, src/index.css + WIP anterior
- **Próximo passo:** João revisar no app real. Antes/depois em .tmp-preview/mobile.png (antes).

### AAAA-MM-DD HH:MM — [IA]` → Feito / Arquivos / Próximo passo

### 2026-12-14 — Claude
- **Feito:** Identidade visual trocada (o João liberou a regra do Palmeiras). Direção "papel algodão e nanquim" (consultada com advisor e agy): fundo #f6f4ef, cartão focal em grafite, acento latão, tokens separados `brand`/`accent`/`positive`/`rose` (verde agora só significa entrada). Fontes: Newsreader (marca, títulos de modal) + IBM Plex Sans. Estrutura do redesign anterior (commit 4da04ef) mantida. Skill `soma` atualizada.
- **Arquivos:** tailwind.config.js, src/index.css, index.html, public/soma.svg, src/App.jsx, src/components/*, .claude/skills/soma/SKILL.md
- **Atenção outras IAs:** as classes `palmeiras-*` e `gold-*` foram renomeadas para `brand-*`, `accent-*` e `positive-*` (entrada) no Tailwind; não reintroduzir, senão o build quebra. Duas sessões editaram esta mesma branch/pasta em paralelo (commits 4da04ef, d044186).
- **Próximo passo:** (ícones PNG já regerados na integração com a main). Revisar em celular real e abrir PR quando o João pedir.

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
