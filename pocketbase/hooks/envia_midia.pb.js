// envia_midia.pb.js — manda o arquivo e os direitos ao Worker
//
// POR QUE ESTE ARQUIVO EXISTE
// A fila (`sync_supabase.pb.js`) leva o ARTIGO. Mas o Worker só aceita mídia
// de um artigo que já exista lá — `ASSET_NOT_FOUND` se tentar antes. Então a
// mídia tem um caminho próprio, e ele roda DEPOIS: `onRecordAfterUpdateSuccess`
// em `assets`, quando `sync_pending` acabou de virar falso, ou seja quando o
// artigo foi confirmado no Supabase.
//
// POR QUE NÃO JUNTO DO ARTIGO
// Duas razões. Primeira: o artigo precisa existir lá para a mídia ter onde
// pendurar (`asset_id`). Segunda: o payload com o arquivo em base64 infla
// ~33%; mandar isso no mesmo corpo do artigo faria um envio de 12 MB de
// imagem segurar o artigo inteiro por minutos na fila.
//
// O QUE VAI
//   · o arquivo (base64) — foto SEMPRE; vídeo quando é upload
//   · `url` — vídeo quando é link
//   · licença, fotógrafo, referência da licença, declaração de direitos
//   · slot, ordem, alt, legenda, formato, dimensões
//   · IA declarada + ferramenta
//
// O Worker valida tudo de novo (licença proibida, CC sem fotógrafo, foto sem
// arquivo) e o banco tem CHECK constraint. Três camadas: tela, Worker, banco.
// A tela sozinha não garante nada.
//
// ESTADO: `media.sync_pending` diz o que falta ir. Sucesso → false +
// `synced_at`. Falha → continua pendente e o próximo artigo aprovado tenta de
// novo; o cron de 5 min também varre a mídia pendente.
//
// NOTA (JSVM): cada callback roda em VM próprio. Tudo inline, repetido.

onRecordAfterUpdateSuccess(async (e) => {
  try {
    const colecao = e.record.collection().name
    if (colecao !== 'assets') return

    const pendenteAntes = e.record.original().getBool('sync_pending')
    const pendenteAgora = e.record.getBool('sync_pending')
    // só interessa a hora em que o artigo ACABOU de ser confirmado no Core
    if (!(pendenteAntes && !pendenteAgora)) return

    const worker = $secrets.get('WORKER_COMMIT_URL') || ''
    const segredo = $secrets.get('HMAC_SECRET') || ''
    if (!worker || !segredo) return

    const assetKey = e.record.getString('idempotency_key') || 'pb-' + e.record.id

    // mídias deste artigo que ainda não foram
    let midias = []
    try {
      midias = $app.findRecordsByFilter(
        'media',
        "asset = '" + e.record.id + "' && sync_pending = true",
        'sort_order',
        20,
        0,
      )
    } catch (err) {
      console.warn('[midia] nao consegui ler a fila de media: ' + err)
      return
    }
    if (midias.length === 0) return

    for (const m of midias) {
      try {
        const kind = m.getString('kind')
        if (kind !== 'photo' && kind !== 'video') {
          console.warn('[midia] ' + m.id + ' sem kind valido — fica pendente')
          continue
        }

        // ── o arquivo ────────────────────────────────────────────
        let base64 = null
        const nomeArquivo = m.getString('file')
        if (nomeArquivo && nomeArquivo !== '') {
          try {
            const caminho =
              $app.dataDir() + '/storage/' + m.collection().id + '/' + m.id + '/' + nomeArquivo
            const f = $filesystem.fileFromPath(caminho)
            if (f) {
              // File -> bytes -> base64. `atob`/`btoa` não bastam para
              // binário: percorrer os bytes e montar a string.
              const bytes = f.bytes()
              base64 = $security.encodeToString(bytes, 'base64')
            }
          } catch (err) {
            console.warn('[midia] nao li o arquivo de ' + m.id + ': ' + err)
          }
        }

        const videoUrl = m.getString('video_url')
        if (kind === 'photo' && !base64) {
          console.warn('[midia] ' + m.id + ' foto sem arquivo legivel — fica pendente')
          continue
        }
        if (kind === 'video' && !base64 && !videoUrl) {
          console.warn('[midia] ' + m.id + ' video sem arquivo nem url — fica pendente')
          continue
        }

        const corpo = {
          media: {
            media_key: 'pb-' + m.id,
            asset_key: assetKey,
            kind: kind,
            file_base64: base64,
            url: videoUrl || null,
            format: m.getString('format') || null,
            slot: m.getString('slot') || null,
            sort_order: m.getInt('sort_order') || 0,
            alt: m.getString('alt') || null,
            caption: m.getString('caption') || null,
            width: m.getInt('width') || null,
            height: m.getInt('height') || null,
            license_type: m.getString('license_type') || null,
            photographer: m.getString('photographer') || null,
            license_ref: m.getString('license_ref') || null,
            credit: m.getString('credit') || null,
            source_url: m.getString('source_url') || null,
            rights_guaranteed: m.getBool('rights_guaranteed'),
            ai_generated: m.getBool('ai_generated'),
            ai_tool: m.getString('ai_tool') || null,
          },
        }

        const rawBody = JSON.stringify(corpo)
        const ts = String(Math.floor(Date.now() / 1000))
        const assinatura = $security.hs256(ts + '.' + rawBody, segredo)

        const res = await $http.send({
          url: worker,
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Figaro-Timestamp': ts,
            'X-Figaro-Signature': assinatura,
          },
          body: rawBody,
          timeout: 60, // arquivo é maior que texto
        })

        if (res.statusCode === 200 || res.statusCode === 201) {
          m.set('sync_pending', false)
          m.set('synced_at', new Date().toISOString())
          $app.save(m)
          console.log('[midia] ok ' + m.id + ' (' + res.statusCode + ')')
        } else {
          console.warn(
            '[midia] ' +
              m.id +
              ' recusada ' +
              res.statusCode +
              ': ' +
              (res.body ? JSON.stringify(res.body).slice(0, 240) : ''),
          )
        }
      } catch (err) {
        console.warn('[midia] ' + m.id + ' falhou: ' + err)
      }
    }
  } finally {
    e.next()
  }
}, 'assets')
