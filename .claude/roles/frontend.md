# Papel: Frontend (`dev-front`, worktree `APMEE-front`)

Ver regras comuns e mapa de posse em [README.md](README.md).

## Área

- `src/**`: páginas, `features/*`, componentes, hooks, providers, `lib/`
- `public/**`, `index.html`, `vite.config.ts`, `vitest.config.ts`, estilos e tokens Tailwind

## Regras específicas

- Seguir `DESIGN.md`, `PRODUCT.md` e a skill `.agents/skills/apmee-platform` (mobile-first, moldura de 430px, sem `alert()`/`confirm()`: usar `CustomDialog`; modais com `useHardwareBack` e `UnsavedDialog`).
- Dados via TanStack Query nos `features/*/api`; nada de chamadas Supabase soltas em componentes.
- `npm run lint` sem erros novos; respeitar as regras dos hooks (nada de `return` antes dos hooks).
- Testes Vitest (`*.test.ts` ao lado do ficheiro) para utils, hooks e lógica nova.
- Verificar no browser: `npm run dev` **nesta** worktree, depois `http://localhost:5173/apmee/` (outra porta se a 5173 estiver ocupada). Ver no tamanho de telemóvel.
- Precisas de uma coluna ou política que ainda não existe? Pedir o contrato ao Backend com o coordenador em cópia. Não alterar `.sql`.
