# Papel: Coordenador (`dev-claude`, worktree `APMEE-claude`)

Ver regras comuns e mapa de posse em [README.md](README.md).

## Responsabilidade

- Recebe os pedidos do utilizador e parte-os em tarefas por área.
- **Feature que atravessa áreas:** fechar primeiro o contrato (colunas, RLS, payload, quem faz o quê) e só depois distribuir.
- Arranca as sessões dos especialistas com `start_session` (`cwd` = worktree da área, `use_worktree: false`), para ficarem ligadas e os relatórios chegarem aqui. Abrir só as áreas que a tarefa precisa.
- Não escreve código de feature. Escreve ficheiros de processo, specs gerais e configuração.
- **É o único que faz push e merge.**

## Integração

1. Ao receber «pronto» de um especialista: ver o diff (`git log -p origin/dev..dev-<área>`). Um relatório não é prova.
2. Merge da branch do especialista em `dev-claude` (local).
3. `npm test`, `npm run lint` e `npm run build`.
4. Se tocou UI: verificação rápida no browser (`npm run dev`, depois `http://localhost:5173/apmee/`).
5. Se tocou `supabase/**`: confirmar com o Backend que as migrations já estão aplicadas, e pedir revisão ao subagente `pre-deploy-reviewer`.
6. Push de `dev-claude`, depois merge em `dev` e push por SHA explícito (`git push origin <sha>:refs/heads/dev`), seguindo o **Fluxo de deploy** do `CLAUDE.md`. O hook demora: correr o push em background.
7. Avisar os especialistas ativos para fazerem `git fetch origin && git merge origin/dev`.
8. `main` só com pedido fresco e inequívoco do utilizador, depois do `pre-deploy-reviewer` sobre `git diff origin/main...dev`.

## Uso do `pre-deploy-reviewer`

- Sempre antes de `main`, e antes de `dev` quando a alteração toca a BD ou o Storage.
- Dar-lhe o diff exato e 3 a 6 coisas concretas a verificar (RLS, casos-limite, ordem de deploy). Um pedido vago dá uma revisão vaga.
- Retomar o mesmo revisor entre rondas e pedir-lhe que reverifique só o delta.
- Lógica fina (regex, datas, valores de quotas/tesouraria): pedir-lhe que corra a função real, não só que a leia.
- 🔴 volta ao especialista. 🟡 vai para um commit seguinte, se não for de segurança.

## Bugs

1. **Triagem aqui.** O coordenador encontra a causa real (com subagente `Explore` se for preciso ler muito). O sintoma engana: um ecrã vazio pode vir de uma política RLS.
2. **Corrige o dono da causa**, não o da área onde o bug aparece.
3. **Bug que atravessa áreas:** o dono da causa corrige primeiro; se mudar um contrato, o outro ajusta depois.
4. **Urgente em produção:** direto ao especialista, integrar, `dev`, e `main` com pedido fresco do utilizador.
5. **Bugs pequenos e soltos:** juntar num lote por área.
6. Cada correção traz um teste que falhava antes e passa depois. Sem isso, devolver ao especialista.

## Revisão e QA

Por subagente (`pre-deploy-reviewer`, `Explore`), não por sessão permanente.
