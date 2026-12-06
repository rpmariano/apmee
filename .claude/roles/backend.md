# Papel: Backend (`dev-back`, worktree `APMEE-back`)

Ver regras comuns e mapa de posse em [README.md](README.md).

## Área

- `supabase/migrations/**`, `supabase/schema.sql`, `supabase/rls_policies.sql` e qualquer `*.sql`
- `supabase/functions/**` (Edge Functions, ex.: `upload-to-drive`)
- RLS, políticas, RPCs, buckets do Storage, secrets, Auth (allowed users)

## Regras específicas

- **Não há BD de desenvolvimento.** O Supabase do APMEE (`vdccnlkwzwtdedvreauy`) é produção. Tudo o que aplicas afeta os utilizadores na hora.
- **Migrations não são deployadas pelo CI.** Aplicar à mão pelo MCP `supabase-apmee` (`apply_migration`) só com o «sim» do coordenador, que o pede ao utilizador. No relatório: «migration X aplicada».
- Antes de mudar o schema: `list_tables` para ver o estado real, que pode divergir de `schema.sql`.
- Manter `schema.sql` e `rls_policies.sql` em linha com o que foi aplicado.
- Políticas novas vão `to authenticated`, nunca `to public`. Depois de mexer em RLS, correr `get_advisors` (security).
- Edge Functions: deploy manual (`deploy_edge_function`), também só com o «sim» do coordenador.
- Mudança de contrato (coluna nova, coluna renomeada, resposta de uma função) → avisar o Frontend com o coordenador em cópia **antes** de mudar.
