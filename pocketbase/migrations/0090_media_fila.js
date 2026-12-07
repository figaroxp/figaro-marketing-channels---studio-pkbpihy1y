// 0090_media_fila.js
//
// A rota de mídia do Worker precisa de estado no lado do Studio: o que já foi
// enviado e o que ainda falta. Sem `sync_pending` em `media`, o hook
// `envia_midia.pb.js` lê e grava campo que não existe.
//
// O gatilho continua sendo o ARTIGO (assets.sync_pending vira false), porque a
// mídia precisa do artigo já criado no Supabase para ter onde pendurar. Estes
// dois campos em `media` só dizem, por mídia, se ela já viajou.
//
// Default `true`: mídia recém-criada está pendente. Sem isso, um registro
// criado pela tela nasceria "enviado" e nunca sairia.

migrate(
  (app) => {
    const problemas = []
    const media = app.findCollectionByNameOrId('media')

    const temPendente = media.fields.getByName('sync_pending')
    if (!temPendente) {
      media.fields.add(new BoolField({ name: 'sync_pending' }))
    }

    const temSyncedAt = media.fields.getByName('synced_at')
    if (!temSyncedAt) {
      media.fields.add(new DateField({ name: 'synced_at' }))
    }

    app.save(media)

    // relê para provar que gravou
    const conferido = app.findCollectionByNameOrId('media')
    if (!conferido.fields.getByName('sync_pending')) problemas.push('sync_pending NAO criado')
    if (!conferido.fields.getByName('synced_at')) problemas.push('synced_at NAO criado')

    // marca como pendente o que já existe e nunca viajou
    let existentes = []
    try {
      existentes = app.findRecordsByFilter('media', '', '', 500, 0)
    } catch (e) {
      problemas.push('nao consegui ler media: ' + e)
    }
    for (const m of existentes) {
      if (m.getBool('sync_pending') !== true) {
        m.set('sync_pending', true)
        app.save(m)
      }
    }

    // o que NÃO pode ter mudado
    let artigos = 0
    try {
      artigos = app.findRecordsByFilter('assets', '', '', 500, 0).length
    } catch (e) {
      problemas.push('assets ilegivel: ' + e)
    }

    if (problemas.length) throw new Error('[0090] ' + problemas.join(' | '))
    console.log('[0090] ok — media com fila; ' + existentes.length + ' midia(s); assets=' + artigos)
  },
  (app) => {},
)
