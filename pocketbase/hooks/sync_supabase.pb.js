/// <reference path="../pb_data/types.d.ts" />
//
// sync_supabase.pb.js — envio ao Core por FILA, não por transição de status
//
// ─────────────────────────────────────────────────────────────────────
// POR QUE MUDOU (07/12/2026)
// ─────────────────────────────────────────────────────────────────────
// O desenho anterior disparava na TRANSIÇÃO de status
// (`antes !== 'aprovado' && agora === 'aprovado'`). Isso tinha dois defeitos
// que a medição mostrou:
//
//   1. Reprovar matava o envio para sempre. Quando o Daniel devolveu o D3 para
//      `rascunho`, a transição deixou de existir e o retry — que só olha
//      `sync_pending = true` — nunca mais o pegou. Um registro que sai do
//      estado "aprovado" sai do pipeline em definitivo.
//   2. Publicação que já nasceu `publicado` nunca disparou. D2 e D4 estão
//      `publicado` desde novembro e NUNCA sincronizaram: o gatilho exige que a
//      transição aconteça depois de ele estar olhando.
//
// O desenho novo é o óbvio: **um campo de fila**. Se o registro deve existir
// no Core e não está lá, `sync_pending = true`. Um job varre a fila e envia.
// Não importa como o registro chegou nesse estado — aprovado, publicado,
// reaprovado depois de uma reprovação — se está na fila, vai.
//
// ─────────────────────────────────────────────────────────────────────
// COMO FUNCIONA
// ─────────────────────────────────────────────────────────────────────
//   1. HOOK DE REQUEST (antes de gravar): marca `sync_pending = true` quando o
//      registro passa a ser "coisa que o Core precisa ter":
//        publications → status `aprovado` ou `publicado`
//        assets       → status `pronto Core` ou `publicado`
//      No update, marca se o STATUS entrou nesse conjunto, ou se um campo que
//      o Core lê mudou. Editar uma observação interna NÃO reenvia.
//
//   2. CRON a cada 5 min: varre `sync_pending = true` nas duas coleções, monta
//      o payload, assina e envia. Sucesso → `sync_pending = false` e
//      `synced_at`. Falha → continua pendente e tenta de novo. É a fila.
//
// Isso também conserta o caso de ontem: devolver para rascunho não apaga o
// `sync_pending`; se o registro é aprovado de novo, ele já está na fila.
//
// ─────────────────────────────────────────────────────────────────────
// O QUE ESTE ARQUIVO NÃO FAZ
// ─────────────────────────────────────────────────────────────────────
// Não envia mídia junto do artigo: o Worker tem rota própria para isso, e ela
// roda depois que o artigo é confirmado (ver `envia_midia.pb.js`). Aqui vai só
// o que o contrato atual do Worker aceita para o texto.
//
// ARQUITETURA (04/12/2026)
//   Skip → Cloudflare Worker (HMAC) → Supabase `marketingchannels`.
//   `service_role` NUNCA no Skip. Segredos: WORKER_COMMIT_URL, HMAC_SECRET.
//
// VALORES DE STATUS estão em PORTUGUÊS (confirmado no banco), mesmo com os
// nomes de campo em inglês. A tradução para `approved` acontece na borda, no
// Worker.
//
// NOTA (JSVM, verificado): cada callback roda em VM isolado — nenhuma
// const/function de nível superior é visível lá dentro. Por isso a lógica se
// repete; é feio e é o que funciona.

// ═══════════════════════════════════════════════════════════════════
// 1. MARCAÇÃO — quem deve existir no Core entra na fila
// ═══════════════════════════════════════════════════════════════════

onRecordCreateRequest(
  (e) => {
    const status = e.record.getString('status')
    const colecao = e.collection.name
    const alvo =
      colecao === 'publications'
        ? status === 'aprovado' || status === 'publicado'
        : status === 'pronto Core' || status === 'publicado'

    if (alvo) e.record.set('sync_pending', true)
    e.next()
  },
  'publications',
  'assets',
)

onRecordUpdateRequest(
  (e) => {
    const colecao = e.collection.name
    const status = e.record.getString('status')
    const antes = e.record.original().getString('status')

    const elegivel =
      colecao === 'publications'
        ? status === 'aprovado' || status === 'publicado'
        : status === 'pronto Core' || status === 'publicado'

    if (!elegivel) {
      e.next()
      return
    }

    // Campos que o Core lê. Editar `notes` (interno) não reenvia nada.
    const relevantes =
      colecao === 'publications'
        ? [
            'body',
            'channel',
            'tracking_code',
            'scheduled_for',
            'pillar',
            'funnel_stage',
            'click_destination',
            'approved_by',
            'variant',
            'locale',
          ]
        : [
            'title',
            'subtitle',
            'proposed_slug',
            'body_blocks',
            'meta_description',
            'categories',
            'author_key',
            'country_code',
            'city_slug',
            'tags',
            'skill',
            'prompt_version',
            'cta_key',
            'cta_url',
          ]

    let mudou = status !== antes
    for (let i = 0; i < relevantes.length; i++) {
      const campo = relevantes[i]
      const agoraVal = e.record.getString(campo)
      const antesVal = e.record.original().getString(campo)
      if (agoraVal !== antesVal) {
        mudou = true
        break
      }
    }

    if (mudou) e.record.set('sync_pending', true)
    e.next()
  },
  'publications',
  'assets',
)

// ═══════════════════════════════════════════════════════════════════
// 2. FILA — o job que envia
// ═══════════════════════════════════════════════════════════════════
//
// Roda a cada 5 minutos. Varre as duas coleções; um registro que falhou fica
// pendente e o ciclo seguinte tenta de novo. Não existe "perdeu o envio":
// só existe "ainda não foi".

cronAdd('fila_commit_worker', '*/5 * * * *', async () => {
  const worker = $secrets.get('WORKER_COMMIT_URL') || ''
  const segredo = $secrets.get('HMAC_SECRET') || ''
  if (!worker || !segredo) {
    console.warn('[commit] fila parada: WORKER_COMMIT_URL ou HMAC_SECRET ausente')
    return
  }

  const enviar = async (rawBody) => {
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
    return res
  }

  // ── publicações ────────────────────────────────────────────────
  let pubs = []
  try {
    pubs = $app.findRecordsByFilter('publications', 'sync_pending = true', '', 20, 0)
  } catch (err) {
    console.warn('[commit] nao consegui ler a fila de publications: ' + err)
  }

  for (const p of pubs) {
    try {
      const canalId = p.getString('channel')
      if (canalId === '') {
        console.warn('[commit] ' + p.id + ' sem canal — fica pendente')
        continue
      }

      let channelRef = null
      try {
        const canal = $app.findRecordById('channels', canalId)
        channelRef = {
          platform: canal.getString('platform'),
          editorial_line: canal.getString('editorial_line') || '',
          locale: canal.getString('locale') || 'pt-BR',
        }
      } catch (err) {
        console.warn('[commit] canal ' + canalId + ' sumiu (registro ' + p.id + ')')
        continue
      }
      if (!channelRef.platform) {
        console.warn('[commit] ' + p.id + ' com canal sem plataforma — fica pendente')
        continue
      }

      // chave ESTÁVEL por registro: reenviar cai na mesma linha do Core
      const idem = p.getString('idempotency_key') || 'pb-' + p.id
      if (!p.getString('idempotency_key')) {
        p.set('idempotency_key', idem)
        $app.save(p)
      }

      const corpo = {
        publication: {
          channel_ref: channelRef,
          asset_key: null,
          offer_key: null,
          copy_blocks: p.getString('body') ? [p.getString('body')] : [],
          funnel: p.getString('funnel_stage') || null,
          click_destination: p.getString('click_destination') || null,
          pillar: p.getString('pillar') || null,
          tracking_code: p.getString('tracking_code') || null,
          scheduled_for: p.getString('scheduled_for') || null,
          approved_by_ref: p.getString('approved_by') || null,
          idempotency_key: idem,
        },
      }

      const res = await enviar(JSON.stringify(corpo))
      if (res.statusCode === 200 || res.statusCode === 201) {
        p.set('sync_pending', false)
        p.set('synced_at', new Date().toISOString())
        $app.save(p)
        console.log('[commit] pub ok ' + p.id + ' (' + res.statusCode + ')')
      } else {
        console.warn(
          '[commit] pub ' +
            p.id +
            ' recusada ' +
            res.statusCode +
            ': ' +
            (res.body ? JSON.stringify(res.body).slice(0, 220) : ''),
        )
      }
    } catch (err) {
      console.warn('[commit] pub ' + p.id + ' falhou: ' + err)
    }
  }

  // ── artigos ────────────────────────────────────────────────────
  let arts = []
  try {
    arts = $app.findRecordsByFilter('assets', 'sync_pending = true', '', 20, 0)
  } catch (err) {
    console.warn('[commit] nao consegui ler a fila de assets: ' + err)
  }

  for (const a of arts) {
    try {
      // SLUG: preenchido, nunca inventado (Daniel, 08/12/2026).
      // Antes aqui havia `|| a.id`: quando o slug faltava, o Studio mandava o
      // id do registro como se fosse slug. Isso criava um slug que ninguém
      // escreveu e que ninguém consegue adivinhar. O campo é OBRIGATÓRIO no
      // banco desde então, justamente para isto não acontecer; se ainda assim
      // vier vazio (registro antigo ou importação), o envio NÃO sai e o
      // registro fica pendente com aviso — não se inventa slug.
      const slug = a.getString('proposed_slug')
      if (slug === '') {
        console.warn('[commit] asset ' + a.id + ' sem proposed_slug — não envia, fica pendente')
        continue
      }

      const idem = a.getString('idempotency_key') || 'pb-' + a.id
      if (!a.getString('idempotency_key')) {
        a.set('idempotency_key', idem)
        $app.save(a)
      }

      // category_slug vem da TAXONOMIA (`categories`, 711 nós). O campo
      // `category` é um select de 6 letras maiúsculas e não serve.
      let categorySlug = null
      try {
        const ids = a.get('categories')
        if (ids && ids.length > 0) {
          categorySlug = $app.findRecordById('categories', ids[0]).getString('slug') || null
        }
      } catch (err) {
        console.warn('[commit] categories de ' + a.id + ' nao resolveu')
      }

      const corpo = {
        asset: {
          title: a.getString('title'),
          slug: slug,
          body_blocks: a.get('body_blocks') || [],
          category_slug: categorySlug,
          skill: a.getString('skill') || null,
          prompt_version: a.getString('prompt_version') || null,
          created_by_ref: a.getString('owner') || null,
          idempotency_key: idem,
        },
      }

      const res = await enviar(JSON.stringify(corpo))
      if (res.statusCode === 200 || res.statusCode === 201) {
        a.set('sync_pending', false)
        a.set('synced_at', new Date().toISOString())
        $app.save(a)
        console.log('[commit] asset ok ' + a.id + ' (' + res.statusCode + ')')
      } else {
        console.warn(
          '[commit] asset ' +
            a.id +
            ' recusado ' +
            res.statusCode +
            ': ' +
            (res.body ? JSON.stringify(res.body).slice(0, 220) : ''),
        )
      }
    } catch (err) {
      console.warn('[commit] asset ' + a.id + ' falhou: ' + err)
    }
  }
})
