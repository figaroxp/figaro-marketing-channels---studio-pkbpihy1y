# MIGRACOES.md — registro de ordinais do Studio (projeto 81693)

Regra: **quem aplica reserva o ordinal aqui antes de criar a migração.**
`0007` já colidiu uma vez porque dois executores assumiram o mesmo número.
Ordinal usado nunca é reutilizado, nem depois de revertido.

Último ordinal aplicado: **0017**
Próximo livre: **0018**

| #    | Nome                        | Aplicada em | O que faz                                     | Coleções tocadas                                                                     |
| ---- | --------------------------- | ----------- | --------------------------------------------- | ------------------------------------------------------------------------------------ |
| 0002 | create_registro_collections | 23/11 19:18 | cria o registro base                          | canais, decisoes, materiais, ofertas                                                 |
| 0003 | seed_registro_inicial       | 23/11 19:18 | seed do dia 23                                | —                                                                                    |
| 0004 | normaliza_datas             | 23/11 19:21 | datas ao meio-dia UTC                         | materiais, decisoes, ofertas                                                         |
| 0005 | estudio_gossip              | 24/11 15:25 | coleções do fluxo editorial                   | pautas, artigos, traducoes, auditoria_seo, midias, glossario, fontes, prontidao_core |
| 0006 | fecha_leitura_auth          | 25/11 09:02 | leitura exige login                           | todas                                                                                |
| 0007 | equipe_perfis               | 25/11 11:08 | perfil admin/membro                           | users                                                                                |
| 0008 | autoria_responsavel         | 25/11 12:11 | campo `responsavel`                           | 7 coleções                                                                           |
| 0009 | regra_dono                  | 25/11 12:12 | update/delete só do dono                      | 7 coleções                                                                           |
| 0010 | eixo_canais_metricas        | 25/11 13:04 | separa canais em 3 eixos; cria `metricas`     | canais, materiais, metricas                                                          |
| 0011 | restore_pilar               | 25/11 13:09 | restaura `pilar` (ortogonal a `pilar_gossip`) | materiais                                                                            |
| 0012 | sync_fields                 | 01/12 11:48 | campos de sync                                | materiais, artigos                                                                   |
| 0013 | idempotency_unique          | 01/12 11:49 | índice único de idempotência                  | materiais, artigos                                                                   |
| 0014 | taxonomia_categorias        | 02/12 09:18 | coleção `categorias`                          | categorias                                                                           |
| 0015 | seed_categorias_glossario   | 02/12 09:22 | 384 categorias + 379 termos no glossário      | categorias, glossario                                                                |
| 0016 | create_admin_user           | 03/12 11:26 | cria a conta admin do Daniel                  | users                                                                                |
| 0017 | ensure_admin_user           | 03/12 11:39 | garante admin/verified/senha (idempotente)    | users                                                                                |

## Pendências conhecidas

- **0015 semeou 379 termos errados no `glossario`** (rótulos de categoria com
  `tipo='canônico'`). Limpos em 03/12 por script, sem migração: apagar dado é
  one-off, não migração. Backup em `artifacts/glossario-backup-2026-12-03.json`.
  O glossário ficou com **42 termos**, que é o dicionário real.
- **Renomeação para inglês** ainda não aplicada: 15 coleções e 125 campos a
  renomear. Mapa em `work/figaro-channels/renomeacao-ingles.md`. Reservar
  `0018` quando for executar.
