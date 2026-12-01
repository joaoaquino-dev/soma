# Soma — contexto para agentes de IA
Planejador financeiro pessoal (mês a mês, parcelas, cartões, sync entre dispositivos). Detalhes em `README.md` e `docs/`.

## Stack e comandos
- React 18 + Vite 5 + Tailwind 3; Supabase (Postgres, Auth, RLS, Edge Functions); Gemini API (lançamento multimodal, leitor de fatura, diagnóstico).
- Publicado em GitHub Pages: https://joaoaquino-dev.github.io/soma/
- `npm run dev` · `npm run build` · `npm test` (node --test tests/*.test.js)

## Regras
- Não editar `dist/` gerado. Não ler/copiar valores de `.env` / `.env.local` para docs ou mensagens.
- Preservar a concorrência otimista da sincronização e a regra de que "Preparar próximo mês" nunca sobrescreve mês existente.
- Não aplicar migrations no Supabase sem pedido explícito do João.

## Protocolo Multi-IA (Claude + Gemini/Antigravity + Codex)
O João usa várias IAs ao mesmo tempo neste projeto. Este `AGENTS.md` é a fonte única de verdade para todas.
- **Ao iniciar:** leia `HANDOFF.md` (entradas do topo) e o `C:\dev\AGENTS.md` (visão geral de todos os projetos).
- **Ao encerrar ou após mudança relevante:** adicione uma entrada no topo do `HANDOFF.md` (data/hora, qual IA, o que foi feito, arquivos, próximo passo).
- Não desfaça trabalho de outra IA sem registrar no `HANDOFF.md`. Na dúvida, pergunte ao João.
- Nunca registre secrets, tokens ou conteúdo de `.env` no `HANDOFF.md`.
