# APMEE EB Cobre — instruções para Claude Code

PWA de gestão da associação de pais (Vite + React 19 + TypeScript + Tailwind v4 + TanStack Query + Supabase). Convenções de arquitetura e UI: `.agents/skills/apmee-platform/SKILL.md`, `DESIGN.md`, `PRODUCT.md`, `SDD.md`.

## Papéis — ler primeiro

Antes de qualquer trabalho: `git branch --show-current` e ler o papel em `.claude/roles/`.

- `dev-claude` → **Coordenador**: o único que faz push e merges.
- `dev-front`, `dev-back` → **Especialista**: commit local, nunca push nem merge.
- `main` (pasta `APMEE`) → hub. Ninguém edita aqui.

## ⚠️ O que cada push faz

| Branch | O que acontece |
|---|---|
| `dev-claude`, `dev` | CI corre testes, lint e build. **Não faz deploy.** |
| `main` | **DEPLOY EM PRODUÇÃO** no GitHub Pages (`.github/workflows/deploy.yml`). |
| BD / Storage / Edge Functions | **Não há staging.** Migrations e funções aplicadas pelo MCP vão logo para produção, sem push. |

## Fluxo de deploy

1. `git add <ficheiros>` explícitos (nunca `git add -A` nem `git commit -a`).
2. Commit e push de `dev-claude`.
3. `git fetch`; ver o lock de `dev` (secção abaixo); merge em `dev` e push por SHA (`git push origin <sha>:refs/heads/dev`), **sem pedir autorização**.
4. Merge para `main` **só com autorização explícita e fresca** do utilizador, nunca reaproveitada de pedidos anteriores, e depois do agente `.claude/agents/pre-deploy-reviewer.md`.
5. Nunca fazer commit nem push diretamente em `main`.

## Antes de um merge para dev/main

- `npm test`, `npm run lint` e `npm run build` antes do push. Não assumir que o merge é limpo.
- O hook `pre-push` (`.githooks/pre-push`) corre testes, lint, build e uma revisão por IA, e demora minutos: correr o push em background.
- Se tocar `supabase/**` ou `*.sql`: rever com cuidado de produção e confirmar que as migrations já estão aplicadas.
- Nunca fazer commits enquanto um push corre.

## Regras de produção

- **Migrations não vão no deploy:** o Backend aplica-as à mão (MCP `supabase-apmee`, `apply_migration`) **antes** do push a `dev`, com o «sim» do utilizador.
- **O frontend em `main` tem de ser compatível com a BD atual.** Ao remover ou renomear colunas: primeiro o código deixa de as usar e chega a `main`, só depois a migration.
- **Cada correção de bug traz um teste** que falhava antes e passa depois.
- **Testes que dependem do relógio:** o CI corre em UTC. Congelar a data e o fuso nos testes (`vi.setSystemTime`).
- **Falhas sob carga:** se a suite falhar com ficheiros diferentes de cada vez, correr os ficheiros sozinhos antes de culpar o código.
- **Nunca adicionar ficheiros que não são teus** (`package.json`, lockfiles, rascunhos de outras sessões) só porque aparecem no `git status`.

## Coordenação entre sessões (lock)

Ficheiro `.claude-session-lock.<branch>.json` na raiz, **com commit**:

```json
{ "session": "<nome da sessão>", "startedAt": "<ISO>", "heartbeatAt": "<ISO>" }
```

- **Ao começar** (antes do primeiro commit): `git fetch` e `git show origin/<branch>:.claude-session-lock.<branch>.json`. Se o `heartbeatAt` for de há menos de 45 min, **parar e perguntar ao utilizador**. Senão, escrever o lock no primeiro commit e fazer push cedo.
- **Durante a sessão:** atualizar o `heartbeatAt` em cada push (pode ir no commit de trabalho).
- Não há limpeza garantida no fim: a janela de 45 min é a rede de segurança.
- Antes de fazer push a `dev`, ver também `.claude-session-lock.dev.json`.

## Comandos

- `npm run dev`: servidor local (`http://localhost:5173/apmee/`)
- `npm test`: Vitest · `npm run lint`: oxlint · `npm run typecheck`: `tsc -b` · `npm run build`: `tsc -b && vite build`

## Ligações (MCP)

`.mcp.json` define `supabase-apmee`, preso ao projeto `vdccnlkwzwtdedvreauy`, com o token na variável de utilizador do Windows `SUPABASE_APMEE_TOKEN`. Preferir este servidor ao conector Supabase do claude.ai, que pode saltar para outro projeto.
