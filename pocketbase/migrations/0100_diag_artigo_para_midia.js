// 0100_diag_artigo_para_midia.js
//
// Cria UM artigo temporário no Studio e o enfileira para o Worker, para eu
// poder mandar mídia de verdade contra o Supabase e conferir a linha gravada.
// Removido na 0101 junto com a mídia e a conta.
//
// O artigo nasce com `sync_pending = true`; o hook `sync_supabase` o envia ao
// Worker, que grava em `marketingchannels.content_asset`. Só depois disso a
// mídia pode apontar para ele (a rota exige o artigo existente).
//
// NÃO usa `app.save()` em laço: é uma linha só.

migrate(
  (app) => {
    const problemas = []
    const assets = app.findCollectionByNameOrId('assets')
    const dono = app.findRecordsByFilter(
      'users',
      "email = 'diag.rota.real@figaro.invalid'",
      '',
      1,
      0,
    )
    if (dono.length !== 1) throw new Error('[0100] conta de diag ausente — rodar 0099 antes')

    const chave = 'diag-midia-artigo-0808'

    let existentes = []
    try {
      existentes = app.findRecordsByFilter('assets', "idempotency_key = '" + chave + "'", '', 5, 0)
    } catch (e) {
      problemas.push('nao consegui procurar o artigo: ' + e)
      existentes = []
    }
    for (const a of existentes) app.delete(a)

    const art = new Record(assets)
    art.set('title', 'DIAGNOSTICO midia — apagar')
    art.set('proposed_slug', 'diagnostico-midia-apagar-0808')
    art.set('status', 'em teste')
    art.set('category', 'TOURISM')
    art.set('idempotency_key', chave)
    art.set('owner', dono[0].id)
    art.set('sync_pending', true)
    app.save(art)

    // confere que gravou de verdade
    let conf = []
    try {
      conf = app.findRecordsByFilter('assets', "idempotency_key = '" + chave + "'", '', 1, 0)
    } catch (e) {
      problemas.push('nao consegui reler: ' + e)
    }
    if (conf.length !== 1) problemas.push('artigo nao ficou gravado')
    if (problemas.length) throw new Error('[0100] ' + problemas.join(' | '))

    console.log('[0100] artigo criado para o teste de midia: ' + conf[0].id + ' | chave ' + chave)
  },
  (app) => {},
)
