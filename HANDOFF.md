# 🔄 Handoff entre IAs (Claude ⇄ Gemini/Antigravity ⇄ Codex)
Entradas mais recentes no topo. Formato: `### 2026-12-14 — Claude
- **Feito:** Redesign visual na branch feat/ui-redesign. Já havia WIP de outra sessão (tokens de sombra/raio, verde Palmeiras), mantido e salvo em .tmp-preview/wip-redesign-2026-12-14.patch. Novo: cartão de saldo vira o único objeto com profundidade (.soma-hero, brilho de topo, sombra em camadas), seletor de mês e "Preparar próximo mês" movidos para dentro dele, topo sem barra, "Novo lançamento" no header (desktop), listas planas só com borda. Direção validada com advisor e agy. Só markup/classes, sem mexer em sync. Segunda passada: linhas da lista sem caixa nos valores (só aparece ao passar o mouse/focar), "Filtrar:" removido, "Adicionar" virou texto discreto, verde só no cartão, botão e checkbox. Mês trocado dentro do cartão testado no mock.
- **Arquivos:** src/App.jsx, src/components/SummaryCards.jsx, src/index.css + WIP anterior
- **Próximo passo:** João revisar no app real. Antes/depois em .tmp-preview/mobile.png (antes).

### AAAA-MM-DD HH:MM — [IA]` → Feito / Arquivos / Próximo passo

### 2026-12-14 — Claude
- **Feito:** Identidade visual trocada (o João liberou a regra do Palmeiras). Direção "papel algodão e nanquim" (consultada com advisor e agy): fundo #f6f4ef, cartão focal em grafite, acento latão, tokens separados `brand`/`accent`/`positive`/`rose` (verde agora só significa entrada). Fontes: Newsreader (marca, títulos de modal) + IBM Plex Sans. Estrutura do redesign anterior (commit 4da04ef) mantida. Skill `soma` atualizada.
- **Arquivos:** tailwind.config.js, src/index.css, index.html, public/soma.svg, src/App.jsx, src/components/*, .claude/skills/soma/SKILL.md
- **Atenção outras IAs:** as classes `palmeiras-*` e `gold-*` foram renomeadas para `brand-*`, `accent-*` e `positive-*` (entrada) no Tailwind; não reintroduzir, senão o build quebra. Duas sessões editaram esta mesma branch/pasta em paralelo (commits 4da04ef, d044186).
- **Próximo passo:** `public/apple-touch-icon.png` ainda é o ícone verde antigo (raster, precisa regerar a partir de soma.svg). Revisar em celular real e abrir PR quando o João pedir.

### 2026-12-01 15:30 — Claude
- **Feito:** CLAUDE.md e GEMINI.md passam a ler só as 3 primeiras entradas do HANDOFF.md (economia de tokens). Nenhum código alterado.
- **Arquivos:** CLAUDE.md, GEMINI.md, HANDOFF.md
- **Próximo passo:** —

### 2026-12-01 12:40 — Claude
- **Feito:** Configurado protocolo multi-IA (AGENTS.md, CLAUDE.md, GEMINI.md, HANDOFF.md). Nenhum código alterado.
- **Próximo passo:** —
