// Migração 0012 — campos de sincronização com o Supabase (schema marketing).
// O banco interno do Skip é BUFFER DE RASCUNHO: a fonte de verdade do conteúdo
// é o Supabase do Daniel (schema `marketing`), e a escrita lá passa pelo
// Cloudflare Worker (padrão figaro-comms, HMAC). Estes campos apenas marcam o
// estado do commit de cada rascunho nesse fluxo:
//   - materiais (a publicação): idempotency_key + sync_pending + synced_at
//   - artigos   (o asset canônico): idem + linhagem do bot (skill, prompt_version)
//   - traducoes (variantes): apenas sync_pending + synced_at — a idempotência
//     é da publicação/asset, não da variante.
// Só acrescenta campos: não altera tipo existente nem apaga registro, e não
// mexe em users nem nas regras de acesso já aplicadas (0006/0009).
migrate(
  (app) => {
    const materiais = app.findCollectionByNameOrId('materiais')
    if (!materiais.fields.getByName('idempotency_key')) {
      materiais.fields.add(new TextField({ name: 'idempotency_key' }))
    }
    if (!materiais.fields.getByName('sync_pending')) {
      materiais.fields.add(new BoolField({ name: 'sync_pending' }))
    }
    if (!materiais.fields.getByName('synced_at')) {
      materiais.fields.add(new DateField({ name: 'synced_at' }))
    }
    app.save(materiais)

    const artigos = app.findCollectionByNameOrId('artigos')
    if (!artigos.fields.getByName('idempotency_key')) {
      artigos.fields.add(new TextField({ name: 'idempotency_key' }))
    }
    if (!artigos.fields.getByName('sync_pending')) {
      artigos.fields.add(new BoolField({ name: 'sync_pending' }))
    }
    if (!artigos.fields.getByName('synced_at')) {
      artigos.fields.add(new DateField({ name: 'synced_at' }))
    }
    if (!artigos.fields.getByName('skill')) {
      artigos.fields.add(new TextField({ name: 'skill' }))
    }
    if (!artigos.fields.getByName('prompt_version')) {
      artigos.fields.add(new TextField({ name: 'prompt_version' }))
    }
    app.save(artigos)

    const traducoes = app.findCollectionByNameOrId('traducoes')
    if (!traducoes.fields.getByName('sync_pending')) {
      traducoes.fields.add(new BoolField({ name: 'sync_pending' }))
    }
    if (!traducoes.fields.getByName('synced_at')) {
      traducoes.fields.add(new DateField({ name: 'synced_at' }))
    }
    app.save(traducoes)
  },
  (app) => {
    // Revert: remove apenas os campos acrescentados nesta migração.
    const materiais = app.findCollectionByNameOrId('materiais')
    for (const nome of ['idempotency_key', 'sync_pending', 'synced_at']) {
      const f = materiais.fields.getByName(nome)
      if (f) materiais.fields.removeByName(nome)
    }
    app.save(materiais)

    const artigos = app.findCollectionByNameOrId('artigos')
    for (const nome of [
      'idempotency_key',
      'sync_pending',
      'synced_at',
      'skill',
      'prompt_version',
    ]) {
      const f = artigos.fields.getByName(nome)
      if (f) artigos.fields.removeByName(nome)
    }
    app.save(artigos)

    const traducoes = app.findCollectionByNameOrId('traducoes')
    for (const nome of ['sync_pending', 'synced_at']) {
      const f = traducoes.fields.getByName(nome)
      if (f) traducoes.fields.removeByName(nome)
    }
    app.save(traducoes)
  },
)
