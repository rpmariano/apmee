# Processo de trabalho (espelho das regras do Claude Code)

As regras completas estão em `CLAUDE.md` e `.claude/roles/`. Resumo para qualquer assistente que trabalhe neste repositório:

- Uma sessão = um papel, identificado pela branch da worktree: `dev-claude` (coordenador), `dev-front`, `dev-back`. A pasta `APMEE` (`main`) é o hub e ninguém edita lá.
- Só o coordenador faz push e merge. Os especialistas fazem commits locais na própria branch.
- **Push para `main` = deploy em produção** (GitHub Pages). Só com autorização explícita e fresca do utilizador.
- **Não há BD de desenvolvimento:** migrations e Edge Functions aplicadas no Supabase vão logo para produção.
- `git add <ficheiros>` explícitos; nunca `git add -A`, `git commit -a` nem `git stash` sem nome.
- Antes de cada push: `npm test`, `npm run lint`, `npm run build`. O hook `.githooks/pre-push` verifica o mesmo.
- Cada correção de bug traz um teste que falhava antes e passa depois.
- Lock de sessão: `.claude-session-lock.<branch>.json` (ver `CLAUDE.md`).
