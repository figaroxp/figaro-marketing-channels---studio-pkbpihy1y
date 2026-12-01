// Migração 0013 — complemento da 0012: garante UNICIDADE da idempotency_key
// nas coleções materiais e artigos. A chave é gerada SEMPRE server-side
// (nunca pelo corpo da requisição) e precisa ser estável entre reenvios do
// job de retry — por isso o índice único no buffer.
//
// Pré-requisito da exclusividade: nenhuma linha existente pode ficar com
// chave vazia (duas linhas vazias violariam o índice único). Então, antes de
// criar o índice, este migration carimba toda linha com chave vazia ou nula
// com um valor aleatório. Linhas novas não passam por aqui: a 0012 já criou
// os campos e o hook de commit (sync_supabase.pb.js) é quem carimba na
// criação/atualização — também server-side.
migrate(
  (app) => {
    for (const nome of ['materiais', 'artigos']) {
      const col = app.findCollectionByNameOrId(nome)
      if (!col.fields.getByName('idempotency_key')) {
        continue
      }
      // Backfill idempotente: só preenche linha com chave vazia ou nula, com um
      // valor DIFERENTE por linha (randomblob é avaliado linha a linha; um
      // valor único via bind carimbaria todas as linhas com a mesma chave).
      app
        .db()
        .newQuery(
          `UPDATE ${nome} SET idempotency_key = lower(hex(randomblob(16))) WHERE idempotency_key IS NULL OR idempotency_key = ''`,
        )
        .execute()
      col.addIndex(`idx_${nome}_idempotency_key`, true, 'idempotency_key', '')
      app.save(col)
    }
  },
  (app) => {
    for (const nome of ['materiais', 'artigos']) {
      const col = app.findCollectionByNameOrId(nome)
      col.removeIndex(`idx_${nome}_idempotency_key`)
      app.save(col)
    }
  },
)
