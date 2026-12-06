# MIGRACOES.md — registro de ordinais do Studio (projeto 81693)

Regra: **quem aplica reserva o ordinal aqui antes de criar a migração.**
`0007` já colidiu uma vez porque dois executores assumiram o mesmo número.
Ordinal usado nunca é reutilizado, nem depois de revertido.

Último ordinal aplicado: **0064**
Próximo livre: **0065**

| #         | Nome                                      | Aplicada em | O que faz                                                                                        | Coleções tocadas                                                                     |
| --------- | ----------------------------------------- | ----------- | ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------ |
| 0002      | create_registro_collections               | 23/11 19:18 | cria o registro base                                                                             | canais, decisoes, materiais, ofertas                                                 |
| 0003      | seed_registro_inicial                     | 23/11 19:18 | seed do dia 23                                                                                   | —                                                                                    |
| 0004      | normaliza_datas                           | 23/11 19:21 | datas ao meio-dia UTC                                                                            | materiais, decisoes, ofertas                                                         |
| 0005      | estudio_gossip                            | 24/11 15:25 | coleções do fluxo editorial                                                                      | pautas, artigos, traducoes, auditoria_seo, midias, glossario, fontes, prontidao_core |
| 0006      | fecha_leitura_auth                        | 25/11 09:02 | leitura exige login                                                                              | todas                                                                                |
| 0007      | equipe_perfis                             | 25/11 11:08 | perfil admin/membro                                                                              | users                                                                                |
| 0008      | autoria_responsavel                       | 25/11 12:11 | campo `responsavel`                                                                              | 7 coleções                                                                           |
| 0009      | regra_dono                                | 25/11 12:12 | update/delete só do dono                                                                         | 7 coleções                                                                           |
| 0010      | eixo_canais_metricas                      | 25/11 13:04 | separa canais em 3 eixos; cria `metricas`                                                        | canais, materiais, metricas                                                          |
| 0011      | restore_pilar                             | 25/11 13:09 | restaura `pilar` (ortogonal a `pilar_gossip`)                                                    | materiais                                                                            |
| 0012      | sync_fields                               | 01/12 11:48 | campos de sync                                                                                   | materiais, artigos                                                                   |
| 0013      | idempotency_unique                        | 01/12 11:49 | índice único de idempotência                                                                     | materiais, artigos                                                                   |
| 0014      | taxonomia_categorias                      | 02/12 09:18 | coleção `categorias`                                                                             | categorias                                                                           |
| 0015      | seed_categorias_glossario                 | 02/12 09:22 | 384 categorias + 379 termos errados no glossário                                                 | categorias, glossario                                                                |
| 0016      | create_admin_user                         | 03/12 11:26 | cria a conta admin do Daniel                                                                     | users                                                                                |
| 0017      | ensure_admin_user                         | 03/12 11:39 | garante admin/verified/senha (idempotente)                                                       | users                                                                                |
| 0018      | rename_collections_english                | 03/12       | renomeia coleções e campos para inglês; regras e índices reescritos                              | todas                                                                                |
| 0019      | regras_dono_ou_admin                      | 03/12       | **dono OU admin** pode editar; fecha a leitura pública de `metrics`                              | 7 coleções + metrics                                                                 |
| 0020      | backfill_ingles                           | 03/12       | valores de select em inglês + migra os dados                                                     | publications, offers, channels, briefs, assets, variants                             |
| 0021      | taxonomia_select_ingles                   | 03/12       | tentativa de migrar `categories.level` (não persistiu)                                           | categories                                                                           |
| 0022      | categories_level_ingles                   | 03/12       | **recria** o campo `level` com valores em inglês                                                 | categories                                                                           |
| 0023      | selects_ingles_efetivo                    | 04/12 20:27 | valores de select em inglês (efetivo)                                                            | publications, offers, channels                                                       |
| 0024      | selects_ingles_ordem_correta              | 04/12 20:29 | refaz na ordem certa                                                                             | publications, offers, channels                                                       |
| 0025      | dados_select_portugues                    | 04/12 20:29 | **valores de status ficam em PORTUGUÊS** (rascunho/aprovado/publicado)                           | publications, assets                                                                 |
| 0026      | content_pieces                            | 05/12 17:18 | coleção `content_pieces` (a ideia, sem canal)                                                    | content_pieces                                                                       |
| 0027      | pieces_relacoes                           | 05/12 17:18 | relações `categories`, `target_channels`, `owner`                                                | content_pieces                                                                       |
| 0028      | pieces_timestamps                         | 05/12 17:21 | `created`/`updated`                                                                              | content_pieces                                                                       |
| 0030      | probe_relacoes                            | 05/12 17:21 | sonda de relações (descartável)                                                                  | content_pieces                                                                       |
| 0032      | seed_content_pieces                       | 06/12 09:26 | seed das 7 peças                                                                                 | content_pieces                                                                       |
| 0037      | repara_origem_content_pieces              | 06/12 13:10 | corrige `created` falso e `owner`                                                                | content_pieces                                                                       |
| 0039      | repara_formato_relacoes                   | 06/12 13:31 | relação salva como lista                                                                         | content_pieces                                                                       |
| 0041      | remove_gossip_pillar                      | 06/12 13:56 | remove `gossip_pillar` de content_pieces                                                         | content_pieces                                                                       |
| 0042      | repara_seed_content_pieces                | 06/12 14:09 | repara id 15 chars e owner JSON                                                                  | content_pieces                                                                       |
| 0043/0044 | diag_usuario_temporario                   | 06/12 14:10 | cria e remove conta de diagnóstico                                                               | users                                                                                |
| 0045/0046 | diag + gossip_pillar                      | 06/12 14:15 | encerra diagnóstico; remove `gossip_pillar` de publications/briefs                               | publications, briefs                                                                 |
| 0047      | pillar_aec_enum                           | 06/12 14:28 | `pillar` vira select EN (**esvaziou os pilares — ver 0049**)                                     | content_pieces, publications                                                         |
| 0049      | restaura_pilares                          | 06/12 14:29 | **restaura os 16 pilares** com evidência                                                         | content_pieces, publications                                                         |
| 0050–0059 | contas de diagnóstico                     | 06/12 14:30 | 5 pares criar/remover; 0057/0058 limpam teste                                                    | users, offers, glossary, assets                                                      |
| 0061      | offers_title_experiences_glossary_autoria | 06/12 15:40 | `offers.title`, coleção `experiences`, `offers.experience`, `glossary.owner/updated_by`          | offers, experiences, glossary                                                        |
| 0062      | experiences_source                        | 06/12 12:57 | `source` (core/partner_api/affiliate); `status` ativa/inativa fica (esgotada/expirada → inativa) | experiences                                                                          |
| 0063      | diag_dashboard                            | 06/12       | conta de diagnostico temporaria (conferir Dashboard logado)                                      | users                                                                                |
| 0064      | remove_diag_dashboard                     | 06/12       | **remove a conta da 0063** — mesma entrega                                                       | users                                                                                |

## 06/12 — o que o teste no navegador provou (Dashboard)

- **7 itens em "Aguardando você"**: 4 para publicar, 3 para aprovar, com
  prazo vencido em vermelho. A linha rola na horizontal.
- **`?registro=<id>` funciona**: o card "Abrir" cai no modal do registro certo
  (`ModuloPage` consome o parâmetro e limpa a URL).
- **PATCH por membro que não é o dono → 404**, e isso é CORRETO:
  `updateRule` é `owner = @request.auth.id || @request.auth.role = 'admin'`.
  Aprovar é do admin (o Daniel). Eu quase abri uma migração "corrigindo" isso
  sem medir — era leitura errada minha.
- **Pendente de medir**: o caminho do ADMIN (aprovar com a conta do Daniel) e
  o botão Publicar, que chamam a mesma updateRule.

## Estado do schema (03/12, após a renomeação)

`channels` · `decisions` · `publications` · `offers` · `sources` · `briefs` ·
`assets` · `variants` · `media` · `seo_audits` · `core_readiness` · `glossary` ·
`categories` · `metrics` · `users`

Campo de autoria: `owner` (era `responsavel`).
Schema de destino no Core: **`marketingchannels`** (ver `artifacts/marketingchannels_schema.sql`).

## Pendências conhecidas

- **Seed da taxonomia não é migração.** Os 711 nós foram inseridos por
  `scripts/semear_taxonomia.py`, porque 54 KB de dados dentro de migração não
  coube e a escrita falhou. Se o banco for restaurado de um ponto anterior, o
  seed precisa ser rodado de novo (é idempotente por slug).
- **0015 deixou lixo**: 379 rótulos de categoria no `glossario`. Limpos em
  03/12 por script, backup em `artifacts/glossario-backup-2026-12-03.json`.
  O glossário tem **42 termos** reais.
- **Ponte Supabase desligada**: `WORKER_COMMIT_URL` e `HMAC_SECRET` seguem
  placeholders. Toda publicação aprovada fica `sync_pending = true` até o
  Worker ser publicado e a URL chegar.
- **Telas novas não foram exercitadas por um humano** ainda.

## Armadilhas do PocketBase (aprendidas na prática, 03/12)

1. Alterar `f.values` de um SelectField **não persiste**. Use
   `col.fields.removeByName()` + `col.fields.add(new SelectField({...}))`.
2. Substituir nome de campo por regex dentro de `updateRule` **falha na
   validação do save**. Reescreva a regra de forma explícita, por coleção.
3. `app.save()` dentro de seed **falha em silêncio** dentro de try/catch: a
   migração "aplica" com zero registro. Conte os sucessos e `throw` se forem 0.
4. `categories.label_pt` é obrigatório — enviar vazio estoura.
5. Log de migration **não aparece** em `skip_cloud_list_logs source=hooks`.
   Não dá para depurar por log: verifique o dado.
6. `users` só aceita `role` = `admin` | `membro`.
7. Relação usa `collectionId`, não nome — renomear coleção não quebra vínculo.
