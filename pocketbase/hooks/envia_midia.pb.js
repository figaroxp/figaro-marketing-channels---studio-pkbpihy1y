// envia_midia.pb.js — manda o arquivo e os direitos ao Worker
//
// POR QUE ESTE ARQUIVO EXISTE
// A fila (`sync_supabase.pb.js`) leva o ARTIGO. O Worker só aceita mídia de um
// artigo que já exista lá — devolve `ASSET_NOT_FOUND` se tentar antes. Então a
// mídia tem caminho próprio e roda DEPOIS: quando `sync_pending` do artigo
// acabou de virar falso, ou seja quando o Supabase confirmou que o artigo
// chegou.
//
// POR QUE NÃO JUNTO DO ARTIGO
// (1) o artigo precisa existir lá para a mídia ter onde pendurar (`asset_id`);
// (2) o arquivo em base64 infla ~33% — um envio de 12 MB de imagem seguraria o
// artigo inteiro na fila por minutos.
//
// O QUE VAI
//   · o arquivo em base64 — foto SEMPRE; vídeo quando é upload
//   · `url` — vídeo quando é link
//   · licença, fotógrafo, referência da licença, declaração de direitos
//   · slot, ordem, alt, legenda, formato, dimensões
//   · IA declarada + ferramenta
//
// O Worker valida tudo de novo (licença proibida, CC sem fotógrafo, foto sem
// arquivo) e o banco tem CHECK constraint. Três camadas: tela, Worker, banco.
// A tela sozinha não garante nada.
//
// ─────────────────────────────────────────────────────────────────────
// API DE ARQUIVO — MEDIDA, NÃO SUPOSTA (07/12)
// ─────────────────────────────────────────────────────────────────────
// Sondado no runtime: `$security.encodeToString` NÃO existe (devolve
// undefined); `btoa` existe; `$app.dataDir()` não está documentado. O caminho
// correto é o do guia:
//     const fsys = $app.newFilesystem()
//     const chave = registro.baseFilesPath() + '/' + registro.getString('file')
//     const f = fsys.getFile(chave)      // devolve File
//     fsys.close()                       // SEMPRE, em finally
// `File.bytes()` dá os bytes; `btoa` monta o base64 byte a byte.
//
// NOTA (JSVM): cada callback roda em VM próprio. Tudo inline, repetido.

onRecordAfterUpdateSuccess(async (e) => {
  try {
    if (e.record.collection().name !== 'assets') return

    const pendenteAntes = e.record.original().getBool('sync_pending')
    const pendenteAgora = e.record.getBool('sync_pending')
    // interessa só o momento em que o artigo ACABOU de ser confirmado
    if (!(pendenteAntes && !pendenteAgora)) return

    const worker = $secrets.get('WORKER_COMMIT_URL') || ''
    const segredo = $secrets.get('HMAC_SECRET') || ''
    if (!worker || !segredo) return

    const assetKey = e.record.getString('idempotency_key') || 'pb-' + e.record.id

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
        const TIPOS = ['image', 'video', 'document', 'audio', 'embed']
        if (TIPOS.indexOf(kind) < 0) {
          console.warn('[midia] ' + m.id + ' sem kind valido — fica pendente')
          continue
        }

        // ── o arquivo, pelo caminho oficial do storage ────────────
        let base64 = null
        const nomeArquivo = m.getString('file')
        if (nomeArquivo && nomeArquivo !== '') {
          let fsys = null
          try {
            fsys = $app.newFilesystem()
            const chave = m.baseFilesPath() + '/' + nomeArquivo
            const f = fsys.getFile(chave)
            if (f) {
              const bytes = f.bytes()
              let bin = ''
              for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i])
              base64 = btoa(bin)
            }
          } catch (err) {
            console.warn('[midia] nao li o arquivo de ' + m.id + ': ' + err)
          } finally {
            if (fsys) fsys.close()
          }
        }

        const videoUrl = m.getString('video_url')
        const embedUrl = m.getString('embed_url')
        if (kind === 'image' && !base64) {
          console.warn('[midia] ' + m.id + ' imagem sem arquivo legivel — fica pendente')
          continue
        }
        if (kind === 'video' && !base64 && !videoUrl) {
          console.warn('[midia] ' + m.id + ' video sem arquivo nem url — fica pendente')
          continue
        }
        if (kind === 'embed' && !embedUrl) {
          console.warn('[midia] ' + m.id + ' embed sem url — fica pendente')
          continue
        }
        if ((kind === 'document' || kind === 'audio') && !base64) {
          console.warn('[midia] ' + m.id + ' ' + kind + ' sem arquivo — fica pendente')
          continue
        }

        const corpo = {
          media: {
            media_key: 'pb-' + m.id,
            asset_key: assetKey,
            kind: kind,
            file_base64: base64,
            // `url` é o endereço da mídia: link do vídeo quando é vídeo,
            // link do embed quando é incorporado. Imagem e arquivo vão em
            // base64 e o Core grava a URL do CDN dele.
            url: videoUrl || embedUrl || null,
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
            attribution: m.getString('attribution') || null,
            disclaimer: m.getString('disclaimer') || null,
            original_url: m.getString('original_url') || null,
            embed_url: embedUrl || null,
            is_cover: m.getBool('is_cover'),
            consent_at: m.getString('consent_at') || null,
            consent_expires_at: m.getString('consent_expires_at') || null,
            consent_review_status: m.getString('consent_review_status') || null,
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
          timeout: 60, // arquivo é bem maior que texto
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
