/// <reference path="../pb_data/types.d.ts" />
//
// sync_supabase.pb.js — commit no ponto de aprovação
//
// ARQUITETURA (03/12/2026 · Daniel + Core Engine)
//   O Skip NÃO fala com o Supabase. Ele fala SÓ com o Cloudflare Worker,
//   que valida a assinatura HMAC e grava no schema `marketingchannels`.
//   `marketingchannels` é exposto no Data API com RLS fechada: `anon` e
//   `authenticated` não têm privilégio nenhum, só o `service_role` do Worker.
//
// CREDENCIAL DO SKIP — nenhuma chave do Supabase
//     WORKER_COMMIT_URL  https://<worker>.workers.dev/marketingchannels/commit
//     HMAC_SECRET        32+ bytes aleatórios; o MESMO valor no Worker
//
// CONTRATO DO WORKER (marketing-schema/002_worker_commit.js)
//   POST <WORKER_COMMIT_URL>
//   Headers: X-Figaro-Timestamp  unix segundos
//            X-Figaro-Signature  hex(HMAC_SHA256(HMAC_SECRET,
//                                timestamp + "." + rawBody))
//   Body: { publication: {...} } | { asset: {...} }
//   201 criado · 200 já existia (deduplicated) · 401 assinatura
//   400 payload · 429 rate limited · 500 erro do Postgres
//
// VALORES DE STATUS — conferidos no banco, NÃO são os que eu tinha na
// memória. Os nomes de campo estão em inglês, mas os VALORES dos selects
// continuam em português (a migração 0020 não pegou — armadilha conhecida
// do PocketBase: alterar f.values de SelectField não persiste).
//   publications.status: rascunho · aprovado · publicado · descartado
//   assets.status:       pauta · rascunho · em teste · pronto Core ·
//                        publicado · arquivado
// Por isso o gatilho compara 'aprovado' e 'pronto Core', e a linha enviada
// ao Core leva status 'approved' — a tradução acontece aqui, na borda.
//
// LIMPEZA 06/12/2026 (auditoria de Frankenstein):
//   · `gossip_pillar` REMOVIDO do hook. Era fallback de `pillar`, mas o campo
//     não existe mais em nenhuma coleção (migrações 0041 e 0046) — foi
//     substituído pela taxonomia (`categories`), conforme correção de
//     conceito do Daniel: não existe "pilar de canal".
//     Verificado antes de remover: `getString` em campo inexistente devolve
//     "" e NÃO lança, então o hook não estava quebrando — mas o fallback
//     morto é exatamente o tipo de resto que confunde a próxima leitura.
//   · `pillar` agora é ENUM com valor em inglês
//     (inspiration/culture/concierge/opportunities/inside).
//
// NOTA (JSVM, verificado): cada callback roda em VM isolado — nenhuma
// const/function de nível superior é visível dentro do callback.

onRecordAfterUpdateSuccess(
  async (e) => {
    try {
      const colecao = e.record.collection().name
      const antes = e.record.original().getString('status')
      const agora = e.record.getString('status')

      // O gatilho NÃO pode depender de idempotency_key vazio: os posts que
      // já existem foram semeados com chave. A idempotência do Core é a coluna
      // UNIQUE do idempotency_key — se a linha já existe, o Worker responde
      // 'deduplicated' e nada duplica. Idempotência é do destino, não do gatilho.
      // Proteção contra reenvio: a chave só é renovada quando NÃO é sucesso.
      const disparado =
        (colecao === 'publications' && antes !== 'aprovado' && agora === 'aprovado') ||
        (colecao === 'assets' && antes !== 'pronto Core' && agora === 'pronto Core')

      if (!disparado) return

      const worker = $secrets.get('WORKER_COMMIT_URL') || ''
      const segredo = $secrets.get('HMAC_SECRET') || ''

      // slug ESTÁVEL por registro: o mesmo post reenviado cai na mesma linha.
      // Não usar data aqui — data nova a cada envio duplicaria a publicação.
      const idem = 'pb-' + e.record.id
      e.record.set('idempotency_key', idem)

      let corpo = null
      let bloqueio = ''

      if (colecao === 'publications') {
        // o Worker exige channel_ref para resolver channel_id — sem ele, 400
        const canalId = e.record.getString('channel')
        let channelRef = null
        if (canalId !== '') {
          try {
            const canal = $app.findRecordById('channels', canalId)
            channelRef = {
              platform: canal.getString('platform'),
              editorial_line: canal.getString('editorial_line') || '',
              locale: canal.getString('locale') || 'pt-BR',
            }
          } catch (err) {
            console.warn('[commit] canal não encontrado:', err)
          }
        }

        if (!channelRef || !channelRef.platform) {
          bloqueio = 'sem canal resolvível (o Worker rejeita sem channel_ref)'
        } else {
          corpo = {
            publication: {
              channel_ref: channelRef,
              asset_key: null, // publications não tem relation com assets preenchida por chave
              offer_key: null, // publications NÃO tem campo de oferta — ver nota no README
              copy_blocks: e.record.getString('body') ? [e.record.getString('body')] : [],
              funnel: e.record.getString('funnel_stage') || null,
              click_destination: e.record.getString('click_destination') || null,
              pillar: e.record.getString('pillar') || null,
              tracking_code: e.record.getString('tracking_code') || null,
              scheduled_for: e.record.getString('scheduled_for') || null,
              approved_by_ref: e.record.getString('approved_by') || null,
              idempotency_key: idem,
            },
          }
        }
      } else {
        // assets: status 'pronto Core' -> Core status 'approved'
        // category_slug vem da relation `categories` (taxonomia de 711 nós);
        // o campo `category` é um select de 6 letras maiúsculas, não é slug.
        let categorySlug = null
        try {
          const ids = e.record.get('categories')
          if (ids && ids.length > 0) {
            const primeira = $app.findRecordById('categories', ids[0])
            categorySlug = primeira.getString('slug') || null
          }
        } catch (err) {
          console.warn('[commit] categories não resolveu:', err)
        }

        corpo = {
          asset: {
            title: e.record.getString('title'),
            slug: e.record.getString('proposed_slug') || e.record.id,
            body_blocks: e.record.get('body_blocks') || [],
            category_slug: categorySlug,
            skill: e.record.getString('skill') || null,
            prompt_version: e.record.getString('prompt_version') || null,
            created_by_ref: e.record.getString('owner') || null,
            idempotency_key: idem,
          },
        }
      }

      let sucesso = false

      if (bloqueio !== '') {
        console.warn(
          '[commit] ' + colecao + '/' + e.record.id + ' — ' + bloqueio + '. Fica pendente.',
        )
      } else if (!worker || !segredo) {
        console.warn(
          '[commit] WORKER_COMMIT_URL ou HMAC_SECRET ausente — ' +
            colecao +
            '/' +
            e.record.id +
            ' fica pendente.',
        )
      } else {
        try {
          // o corpo é serializado UMA vez: a assinatura cobre exatamente estes bytes
          const rawBody = JSON.stringify(corpo)
          const ts = String(Math.floor(Date.now() / 1000))
          // hex HMAC-SHA256(segredo, ts + "." + rawBody) — igual ao Worker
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
            timeout: 20,
          })

          if (res.statusCode === 200 || res.statusCode === 201) {
            console.log('[commit] ok ' + res.statusCode + ' (' + colecao + ')')
            sucesso = true
          } else {
            console.warn(
              '[commit] worker respondeu ' +
                res.statusCode +
                ': ' +
                (res.body ? JSON.stringify(res.body).slice(0, 300) : ''),
            )
          }
        } catch (err) {
          console.warn('[commit] falha de transporte:', err)
        }
      }

      e.record.set('sync_pending', !sucesso)
      if (sucesso) e.record.set('synced_at', new Date().toISOString())
      $app.save(e.record)
    } finally {
      e.next()
    }
  },
  'publications',
  'assets',
)

// ---------- retry a cada 15 min ----------
cronAdd('retry_commit_worker', '*/15 * * * *', async () => {
  const worker = $secrets.get('WORKER_COMMIT_URL') || ''
  const segredo = $secrets.get('HMAC_SECRET') || ''
  if (!worker || !segredo) return

  // só o que falhou. Post gravado com sucesso nunca fica pendente.
  const pendentes = $app.findRecordsByFilter('publications', 'sync_pending = true', '', 20, 0)
  if (pendentes.length === 0) return

  for (const m of pendentes) {
    try {
      const canalId = m.getString('channel')
      if (canalId === '') continue

      let channelRef = null
      try {
        const canal = $app.findRecordById('channels', canalId)
        channelRef = {
          platform: canal.getString('platform'),
          editorial_line: canal.getString('editorial_line') || '',
          locale: canal.getString('locale') || 'pt-BR',
        }
      } catch (err) {
        console.warn('[commit] retry: canal sumiu em ' + m.id)
        continue
      }
      if (!channelRef.platform) continue

      const corpo = {
        publication: {
          channel_ref: channelRef,
          asset_key: null,
          offer_key: null,
          copy_blocks: m.getString('body') ? [m.getString('body')] : [],
          funnel: m.getString('funnel_stage') || null,
          click_destination: m.getString('click_destination') || null,
          pillar: m.getString('pillar') || null,
          tracking_code: m.getString('tracking_code') || null,
          scheduled_for: m.getString('scheduled_for') || null,
          approved_by_ref: m.getString('approved_by') || null,
          idempotency_key: m.getString('idempotency_key'),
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
        timeout: 20,
      })

      if (res.statusCode === 200 || res.statusCode === 201) {
        m.set('sync_pending', false)
        m.set('synced_at', new Date().toISOString())
        $app.save(m)
        console.log('[commit] retry ok ' + m.id)
      }
    } catch (err) {
      console.warn('[commit] retry falhou ' + m.id, err)
    }
  }
})
