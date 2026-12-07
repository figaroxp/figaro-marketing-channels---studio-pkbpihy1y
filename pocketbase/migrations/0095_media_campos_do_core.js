// =====================================================================
// 0095_media_campos_do_core.js
//
// Campos do `entity_media` do Core que a mídia do Studio precisa ter para o
// import ser cópia. Só entram os que têm função DO LADO DO STUDIO — campo do
// Core que só faz sentido na renderização dele fica lá.
//
// ENTRAM (e por quê)
//   attribution       → o Core tem `attribution` E `photographer`. `attribution`
//                       é a linha pronta de crédito ("Foto: Ana Costa / CC BY");
//                       `photographer` é o nome. O `credit` que eu tinha no
//                       Studio era o meu nome para a mesma coisa. Em vez de
//                       duplicar, `credit` vira `attribution`? NÃO: mexer em
//                       nome que já existe pode quebrar tela — deixo `credit`
//                       e crio `attribution` como a versão canônica. A tela
//                       passa a mostrar `attribution`, e `credit` fica como
//                       campo legado até você dizer para remover.
//   is_cover          → qual mídia é a capa. Hoje o Studio usa `slot='capa'`;
//                       o Core usa `is_cover`. Ter os dois é ambiguidade: vale
//                       `is_cover`, e `slot` continua para posição no texto.
//   position          → mesma ideia de `sort_order`. O Core chama `position`.
//                       Mesmo dilema; mantenho `sort_order` e crio `position`
//                       como espelho? NÃO — dois campos para a mesma coisa é o
//                       Frankenstein que você proibiu. **Não crio `position`.**
//                       Fica `sort_order`, e o import mapeia (é um rename).
//   disclaimer        → aviso que aparece junto da imagem (ex.: "imagem
//                       ilustrativa"). Existe no Core e o Studio precisa poder
//                       escrever: é texto, custa nada e evita o Core inventar.
//   consent_at        → quando o consentimento foi dado. O Studio coleta a
//                       declaração; guardar QUANDO é o que dá validade.
//   consent_expires_at→ consentimento com prazo. Sem isso não se sabe quando
//                       revisar.
//   consent_review_status → 'not_required' | 'approved' | 'needs_consent' |
//                       'rejected'. É o estado de revisão — o Studio é quem
//                       revisa, então precisa do campo.
//   original_url      → de onde o arquivo veio antes do CDN. Distinto de
//                       `source_url`? `source_url` é a página; `original_url`
//                       é o arquivo. Os dois servem.
//   embed_url         → vídeo incorporado (YouTube/TikTok). Hoje o Studio tem
//                       `video_url`; o Core separa link de vídeo próprio
//                       (upload) de embed. `embed_url` entra; `video_url` fica
//                       como origem do upload.
//
// NÃO ENTRA (de propósito)
//   position, cloudflare_id, phash, quality_score, img_orientation,
//   img_brightness, img_content_kind, analysis, variants, tags, usage_count,
//   last_seen_at, archived_at, superseded_by, purge_cache, uploaded_by,
//   deleted_at, rejected_at, rejected_reason, consent_backfill_source,
//   consent_reviewed_at, consent_reviewed_by, profile, partner_id,
//   entity_type, entity_id, source, media_type, usage_references
//   → são do pipeline de ingestão, CDN, curadoria automática e auditoria do
//     Core. O Studio não produz nem consome isso; criar aqui seria campo morto
//     — e campo morto já me custou uma remoção errada em 06/12.

migrate(
  (app) => {
    const problemas = []

    const media = app.findCollectionByNameOrId('media')

    const novos = [
      ['attribution', 'text'],
      ['disclaimer', 'text'],
      ['original_url', 'text'],
      ['embed_url', 'text'],
      ['is_cover', 'bool'],
      ['consent_at', 'date'],
      ['consent_expires_at', 'date'],
      ['consent_review_status', 'select'],
    ]

    for (const par of novos) {
      const nome = par[0]
      const tipo = par[1]
      if (!media.fields.getByName(nome)) {
        if (tipo === 'text') media.fields.add(new TextField({ name: nome }))
        else if (tipo === 'bool') media.fields.add(new BoolField({ name: nome }))
        else if (tipo === 'date') media.fields.add(new DateField({ name: nome }))
        else if (tipo === 'select') {
          media.fields.add(
            new SelectField({
              name: nome,
              maxSelect: 1,
              values: ['not_required', 'approved', 'needs_consent', 'rejected'],
            }),
          )
        }
        console.log('[0095] criado ' + nome)
      }
    }

    app.save(media)

    // ── prova ──────────────────────────────────────────────────────────
    const final = app.findCollectionByNameOrId('media')
    const faltam = []
    for (const par of novos) {
      if (!final.fields.getByName(par[0])) faltam.push(par[0])
    }
    if (faltam.length) problemas.push('FALTAM: ' + faltam.join(','))

    // não criei os que decidi NÃO criar — se existirem, veio de outro lugar
    for (const naoCriado of ['position', 'phash', 'cloudflare_id', 'quality_score']) {
      if (final.fields.getByName(naoCriado)) {
        problemas.push('campo do Core que eu NAO deveria ter criado: ' + naoCriado)
      }
    }

    const crs = final.fields.getByName('consent_review_status')
    if (crs && (!crs.values || crs.values.length !== 4)) {
      problemas.push('consent_review_status com ' + (crs ? crs.values.length : 0) + ' valores')
    }

    // nada mais pode ter mudado
    const esperadas = {
      media: 0,
      assets: 0,
      publications: 3,
      content_pieces: 7,
      offers: 16,
      channels: 4,
    }
    for (const nome of Object.keys(esperadas)) {
      let n = -1
      try {
        n = app.findRecordsByFilter(nome, '', '', 500, 0).length
      } catch (e) {
        problemas.push(nome + ' ilegivel: ' + e)
      }
      if (n !== esperadas[nome])
        problemas.push(nome + ': ' + n + ' (esperava ' + esperadas[nome] + ')')
    }

    if (problemas.length) throw new Error('[0095] ' + problemas.join(' | '))

    console.log('[0095] ok — media com os campos do Core: ' + final.fields.length + ' campos')
  },
  (app) => {},
)
