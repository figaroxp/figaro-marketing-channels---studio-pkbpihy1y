/// <reference path="../pb_data/types.d.ts" />
//
// sync_supabase.pb.js — commit no ponto de aprovação (padrão figaro-comms)
//
// ATUALIZADO 03/12/2026 (migração 0021): nomes de coleção e campo em INGLÊS,
// conforme a regra geral da Figaro XP, e status 'approved' no lugar de
// 'aprovado'. O schema de destino é `marketingchannels` no banco do Core.
//
// O banco do Skip é BUFFER DE RASCUNHO. A fonte de verdade é
// marketingchannels, e a escrita passa pelo Cloudflare Worker — nunca
// service_role no Skip.
//
// Gatilhos:
//   - publications: status passa a 'approved' (sem idempotency_key ainda)
//   - assets: status passa a 'core_ready'
//
// Comportamento:
//   - WORKER_COMMIT_URL/HMAC_SECRET ausentes → sync_pending=true, rascunho
//     intacto, sem erro visível.
//   - Falha de rede/endpoint → sync_pending=true, log no stream hooks.
//   - Sucesso → sync_pending=false, synced_at=agora.
//   - idempotency_key é gerada server-side e ESTÁVEL em reenvios.
//
// NOTA (JSVM): cada callback roda em VM isolado — toda a lógica vive inline,
// sem função de nível superior.

// ---------- gatilho de aprovação ----------
onRecordAfterUpdateSuccess(
  async (e) => {
    try {
      const colecao = e.record.collection().name
      const antes = e.record.original().getString('status')
      const agora = e.record.getString('status')
      const jaTem = e.record.getString('idempotency_key') !== ''

      const disparado =
        (colecao === 'publications' && antes !== 'approved' && agora === 'approved' && !jaTem) ||
        (colecao === 'assets' && antes !== 'core_ready' && agora === 'core_ready' && !jaTem)

      if (!disparado) return

      const url = $os.getenv('WORKER_COMMIT_URL') || ''
      const secret = $os.getenv('HMAC_SECRET') || ''

      // ---------- payload canônico ----------
      let payload = null

      if (colecao === 'publications') {
        // carimba a chave de idempotência server-side antes de enviar
        const chave = e.record.id + '-' + Date.now().toString(36)
        e.record.set('idempotency_key', chave)

        const p = {
          publication: {
            copy_blocks: e.record.getString('body') ? [e.record.getString('body')] : [],
            funnel: e.record.getString('funnel_stage') || '',
            click_destination: e.record.getString('click_destination') || '',
            pillar: e.record.getString('pillar') || '',
            tracking_code: e.record.getString('tracking_code') || '',
            scheduled_for: e.record.getString('scheduled_for') || '',
            approved_by_ref: e.record.getString('approved_by') || '',
            idempotency_key: chave,
          },
        }

        const offerKey = e.record.getString('offer_key')
        if (offerKey !== '') p.publication.offer_key = offerKey

        const assetId = e.record.getString('asset')
        if (assetId !== '') {
          try {
            const artigo = $app.findRecordById('assets', assetId)
            p.publication.asset_key = artigo.getString('idempotency_key')
            p.publication.asset = {
              title: artigo.getString('title'),
              slug: artigo.getString('proposed_slug'),
              body_blocks: artigo.get('body_blocks') || [],
              category_slug: artigo.getString('category'),
              skill: artigo.getString('skill'),
              prompt_version: artigo.getString('prompt_version'),
              created_by_ref: artigo.getString('owner'),
              idempotency_key: artigo.getString('idempotency_key'),
            }
            const variantes = $app.findRecordsByFilter(
              'variants',
              "asset = '" + assetId + "'",
              'locale',
              50,
              0,
            )
            p.publication.asset.variants = variantes.map((v) => ({
              locale: v.getString('locale'),
              title: v.getString('title'),
              slug_localized: v.getString('localized_slug'),
              body_blocks: v.get('body_blocks') || [],
              status: v.getString('status'),
            }))
          } catch (err) {
            console.warn('[commit] asset vinculado não encontrado:', err)
          }
        }

        const canalId = e.record.getString('channel')
        if (canalId !== '') {
          try {
            const canal = $app.findRecordById('channels', canalId)
            p.publication.channel_ref = {
              platform: canal.getString('platform'),
              editorial_line: canal.getString('editorial_line'),
              locale: canal.getString('locale'),
            }
          } catch (err) {
            console.warn('[commit] canal vinculado não encontrado:', err)
          }
        }
        payload = p
      } else {
        const chave = e.record.id + '-' + Date.now().toString(36)
        e.record.set('idempotency_key', chave)

        const p = {
          asset: {
            title: e.record.getString('title'),
            slug: e.record.getString('proposed_slug'),
            body_blocks: e.record.get('body_blocks') || [],
            category_slug: e.record.getString('category'),
            skill: e.record.getString('skill'),
            prompt_version: e.record.getString('prompt_version'),
            created_by_ref: e.record.getString('owner'),
            idempotency_key: chave,
          },
        }
        const variantes = $app.findRecordsByFilter(
          'variants',
          "asset = '" + e.record.id + "'",
          'locale',
          50,
          0,
        )
        p.asset.variants = variantes.map((v) => ({
          locale: v.getString('locale'),
          title: v.getString('title'),
          slug_localized: v.getString('localized_slug'),
          body_blocks: v.get('body_blocks') || [],
          status: v.getString('status'),
        }))
        payload = p
      }

      // ---------- envio ----------
      let sucesso = false

      if (!url || !secret) {
        console.warn(
          '[commit] WORKER_COMMIT_URL/HMAC_SECRET não configurados — ' +
            colecao +
            '/' +
            e.record.id +
            ' fica pendente de sync.',
        )
      } else {
        const rawBody = JSON.stringify(payload)
        const timestamp = Math.floor(Date.now() / 1000).toString()
        const key = await crypto.subtle.importKey(
          'raw',
          new TextEncoder().encode(secret),
          { name: 'HMAC', hash: 'SHA-256' },
          false,
          ['sign'],
        )
        const mac = await crypto.subtle.sign(
          'HMAC',
          key,
          new TextEncoder().encode(timestamp + '.' + rawBody),
        )
        const assinatura = [...new Uint8Array(mac)]
          .map((b) => b.toString(16).padStart(2, '0'))
          .join('')

        try {
          const res = await $http.send({
            url: url,
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'X-Figaro-Timestamp': timestamp,
              'X-Figaro-Signature': assinatura,
            },
            body: rawBody,
            timeout: 15,
          })
          if (res.statusCode >= 200 && res.statusCode < 300) {
            console.log('[commit] ok (' + res.statusCode + ') ' + colecao + '/' + e.record.id)
            sucesso = true
          } else {
            console.warn('[commit] endpoint respondeu ' + res.statusCode + ' — fica pendente')
          }
        } catch (err) {
          console.warn('[commit] falha de rede: ' + colecao + '/' + e.record.id, err)
        }
      }

      e.record.set('sync_pending', !sucesso)
      if (sucesso) {
        e.record.set('synced_at', new Date().toISOString())
      }
      $app.save(e.record)
    } finally {
      e.next()
    }
  },
  'publications',
  'assets',
)

// ---------- retry a cada 15 min ----------
cronAdd('retry_commit_supabase', '*/15 * * * *', async () => {
  const url = $os.getenv('WORKER_COMMIT_URL') || ''
  const secret = $os.getenv('HMAC_SECRET') || ''
  if (!url || !secret) return

  const pendentes = $app.findRecordsByFilter('publications', 'sync_pending = true', '', 20, 0)
  if (pendentes.length === 0) {
    console.log('[commit] retry: nada pendente.')
    return
  }

  for (const m of pendentes) {
    const p = {
      publication: {
        copy_blocks: m.getString('body') ? [m.getString('body')] : [],
        funnel: m.getString('funnel_stage') || '',
        click_destination: m.getString('click_destination') || '',
        pillar: m.getString('pillar') || '',
        tracking_code: m.getString('tracking_code') || '',
        scheduled_for: m.getString('scheduled_for') || '',
        approved_by_ref: m.getString('approved_by') || '',
        idempotency_key: m.getString('idempotency_key'),
      },
    }

    const canalId = m.getString('channel')
    if (canalId !== '') {
      try {
        const canal = $app.findRecordById('channels', canalId)
        p.publication.channel_ref = {
          platform: canal.getString('platform'),
          editorial_line: canal.getString('editorial_line'),
          locale: canal.getString('locale'),
        }
      } catch (err) {
        console.warn('[commit] retry: canal não encontrado', err)
      }
    }

    const rawBody = JSON.stringify(p)
    const timestamp = Math.floor(Date.now() / 1000).toString()
    const key = await crypto.subtle.importKey(
      'raw',
      new TextEncoder().encode(secret),
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['sign'],
    )
    const mac = await crypto.subtle.sign(
      'HMAC',
      key,
      new TextEncoder().encode(timestamp + '.' + rawBody),
    )
    const assinatura = [...new Uint8Array(mac)].map((b) => b.toString(16).padStart(2, '0')).join('')

    try {
      const res = await $http.send({
        url: url,
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Figaro-Timestamp': timestamp,
          'X-Figaro-Signature': assinatura,
        },
        body: rawBody,
        timeout: 15,
      })
      if (res.statusCode >= 200 && res.statusCode < 300) {
        console.log('[commit] retry ok ' + m.id)
        m.set('sync_pending', false)
        m.set('synced_at', new Date().toISOString())
        $app.save(m)
      }
    } catch (err) {
      console.warn('[commit] retry falhou ' + m.id, err)
    }
  }
})
