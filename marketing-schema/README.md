# marketing-schema — entrega para o Daniel

Integração Studio (buffer de rascunho no Skip) → Supabase (schema `marketing`,
fonte de verdade do conteúdo), via Cloudflare Worker, padrão **figaro-comms**
(HMAC, escopo restrito, rate limit). Sem sync em tempo real, sem espelho, sem
dump: escrita **idempotente** no ponto de commit.

## Arquivos

| Arquivo | O que é |
|---|---|
| `001_marketing_schema.sql` | DDL completo do schema `marketing` no Supabase: 13 tabelas, view `v_core_import`, role `marketing_writer`, triggers `touch_updated_at`, RLS em todas as tabelas, rollback comentado no fim. |
| `002_worker_commit.js` | Handler Hono para o Cloudflare Worker: rota `POST /marketing/commit`, validação HMAC com janela ±5 min anti-replay, normalização de payload, `content_hash` (sha256 do payload normalizado), insert idempotente `on conflict do nothing returning *`, resolução de `channel_ref` → `channel_id`, erros sempre com `pg_code` do Postgres. |

## Ordem de aplicação

1. **DDL no Supabase** (fora da janela de migração do Core Engine):
   SQL Editor → colar `001_marketing_schema.sql` → Run.
2. **Remover `marketing` das Exposed Schemas do Data API** — passo MANUAL no
   dashboard do Supabase: Settings → API → Exposed Schemas → retirar
   `marketing` da lista → Save. O acesso passa a ser exclusivamente pelo
   Worker (service_role ignora RLS; o role `marketing_writer` fica como
   opção de menor privilégio para uso futuro).
3. **Deploy do Worker** (instruções no topo de `002_worker_commit.js`):
   `git pull` → `npx wrangler deploy` → confirmar Version ID incrementado.
   Segredos do Worker: `HMAC_SECRET`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE`
   (só no Worker, nunca no Skip).
4. **Configurar os segredos no Skip** (Conectores / variáveis de ambiente do
   projeto): `WORKER_COMMIT_URL` (URL do Worker, ex.
   `https://figaro-comms.<conta>.workers.dev/marketing/commit`) e
   `HMAC_SECRET` (a MESMA chave do Worker).

## Testes de aceite

1. **Aprovação carimba idempotência**: aprovar um material no Studio → o
   registro ganha `idempotency_key` (server-side, nunca do usuário) e
   `sync_pending=true` quando o Worker ainda não está configurado — sem erro
   visível para o usuário.
2. **Endpoint ausente ou falho**: com `WORKER_COMMIT_URL` vazio (ou Worker
   fora do ar), a aprovação segue funcionando; o rascunho fica intacto e
   aparece como "pendente de sync" na página de Materiais; log `[commit]` no
   stream hooks do Skip.
3. **Sucesso**: com Worker e Supabase configurados, aprovar → linha criada em
   `marketing.publication` (ou `content_asset` para artigos), `sync_pending`
   vira `false` e `synced_at` é preenchido.
4. **Reenvio não duplica**: forçar falha (derrubar o Worker), aprovar,
   reestabelecer e esperar o job de retry (15 min) → a MESMA
   `idempotency_key` é reenviada e o Worker responde `deduplicated: true`
   (HTTP 200), sem criar segunda linha.
5. **Assinatura inválida rejeitada**: `curl` com assinatura errada ou
   timestamp fora da janela de ±5 min → HTTP 401 com
   `{error:{code:"INVALID_SIGNATURE",…}}`.

## Vocabulário

`guest`, `partner`, `Maestro` — papéis usados no Studio; valores de UI em
pt-BR, campos canônicos em inglês.
