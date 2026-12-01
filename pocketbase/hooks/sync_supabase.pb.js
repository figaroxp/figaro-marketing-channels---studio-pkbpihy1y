///
// sync_supabase.pb.js — commit no ponto de aprovação (padrão figaro-comms)
//
// O banco interno do Skip é BUFFER DE RASCUNHO. A fonte de verdade do conteúdo
// é o Supabase (schema `marketing`), e a escrita passa pelo Cloudflare Worker
// do Daniel — nunca service_role no Skip.
//
// Gatilhos:
//   - materiais: status muda para "aprovado" (sem idempotency_key ainda)
//   - artigos: status muda para "pronto Core" (sem idempotency_key ainda)
//
// Comportamento:
//   - WORKER_COMMIT_URL/HMAC_SECRET ausentes → sync_pending=true, rascunho
//     intacto, sem erro visível (a aprovação no Studio nunca falha por sync).
//   - Falha de rede/endpoint → sync_pending=true, log no stream hooks.
//   - Sucesso → sync_pending=false, synced_at=agora.
//   - idempotency_key é gerada server-side (uuid) no primeiro commit e é
//     ESTÁVEL em reenvios — nunca vem do corpo da requisição do usuário.
//   - traduções (variantes) sincronizam junto do asset — a chave é do asset.
//
// Retry: cron */15 * * * * reenvia registros com sync_pending=true usando a
// MESMA idempotency_key (no-op quando não há pendentes).
//
// NOTA (JSVM do PocketBase): callbacks rodam em pool separado — TODA a lógica
// vive inline dentro de cada callback, sem funções de nível superior.

// É o ÚNICO hook de sync do projeto (consolidado da rodada 0.0.17 — a antiga
// cópia sync_supabase_v2.pb.js não existe mais nesta árvore).
///

// ---------- gatilho de atualização (materiais + artigos) ----------

// v0.23+: onRecordAfterUpdateSuccess (pós-commit). e.next() em TODA saída —
// o hook é um elo de cadeia (realtime incluso).
onRecordAfterUpdateSuccess(
  async (e) => {
    try {
      const colecao = e.record.collection().name
      const antes = e.record.original().getString('status')
      const agora = e.record.getString('status')
      const jaTem = e.record.getString('idempotency_key') !== ''

      const disparado =
        (colecao === 'materiais' && antes !== 'aprovado' && agora === 'aprovado' && !jaTem) ||
        (colecao === 'artigos' && antes !== 'pronto Core' && agora === 'pronto Core' && !jaTem)

      if (!disparado) return

      const url = $os.getenv('WORKER_COMMIT_URL') || ''
      const secret = $os.getenv('HMAC_SECRET') || ''

      // ---------- monta o payload canônico (inline: JSVM não vê helpers) ----------
      let payload = null

      if (colecao === 'materiais') {
        const p = {
          publication: {
            copy_blocks: e.record.getString('texto') ? [e.record.getString('texto')] : [],
            funnel: e.record.getString('estagio_funil') || '',
            click_destination: e.record.getString('destino_clique') || '',
            scheduled_for: e.record.getString('data_prevista') || '',
            idempotency_key: e.record.getString('idempotency_key'),
          },
        }
        // asset_key = idempotency_key do artigo vinculado, se houver (asset chega junto)
        const artigoId = e.record.getString('artigo')
        if (artigoId !== '') {
          try {
            const artigo = $app.findRecordById('artigos', artigoId)
            p.publication.asset_key = artigo.getString('idempotency_key')
            // asset canônico do artigo vinculado
            p.publication.asset = {
              title: artigo.getString('titulo'),
              slug: artigo.getString('slug_proposto'),
              body_blocks: artigo.get('corpo_blocos') || [],
              category_slug: artigo.getString('categoria'),
              skill: artigo.getString('skill'),
              prompt_version: artigo.getString('prompt_version'),
              created_by: artigo.getString('responsavel'),
              idempotency_key: artigo.getString('idempotency_key'),
            }
            // variantes (traduções) vão junto do asset — a chave é do asset
            const variantes = $app.findRecordsByFilter(
              'traducoes',
              "artigo = '" + artigoId + "'",
              'locale',
              50,
              0,
            )
            p.publication.asset.variants = variantes.map((v) => ({
              locale: v.getString('locale'),
              title: v.getString('titulo'),
              slug: v.getString('slug_localizado'),
              body_blocks: v.get('corpo_blocos') || [],
              status: v.getString('status'),
            }))
          } catch (err) {
            console.warn('[commit] artigo vinculado não encontrado:', err)
          }
        }
        // channel_ref resolvido do canal vinculado
        const canalId = e.record.getString('canal')
        if (canalId !== '') {
          try {
            const canal = $app.findRecordById('canais', canalId)
            p.publication.channel_ref = {
              platform: canal.getString('plataforma'),
              editorial_line: canal.getString('linha_editorial'),
              locale: canal.getString('idioma'),
            }
          } catch (err) {
            console.warn('[commit] canal vinculado não encontrado:', err)
          }
        }
        payload = p
      } else {
        // artigos → asset canônico + variantes
        const p = {
          asset: {
            title: e.record.getString('titulo'),
            slug: e.record.getString('slug_proposto'),
            body_blocks: e.record.get('corpo_blocos') || [],
            category_slug: e.record.getString('categoria'),
            skill: e.record.getString('skill'),
            prompt_version: e.record.getString('prompt_version'),
            created_by: e.record.getString('responsavel'),
            idempotency_key: e.record.getString('idempotency_key'),
          },
        }
        const variantes = $app.findRecordsByFilter(
          'traducoes',
          "artigo = '" + e.record.id + "'",
          'locale',
          50,
          0,
        )
        p.asset.variants = variantes.map((v) => ({
          locale: v.getString('locale'),
          title: v.getString('titulo'),
          slug: v.getString('slug_localizado'),
          body_blocks: v.get('corpo_blocos') || [],
          status: v.getString('status'),
        }))
        payload = p
      }

      // ---------- envia ao Worker (ou marca pendência) ----------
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
        const assinatura = await (async () => {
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
          return [...new Uint8Array(mac)].map((b) => b.toString(16).padStart(2, '0')).join('')
        })()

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
            console.log('[commit] ok (' + res.statusCode + ') para ' + colecao + '/' + e.record.id)
            sucesso = true
          } else {
            console.warn(
              '[commit] falha no endpoint (status ' +
                res.statusCode +
                ') para ' +
                colecao +
                '/' +
                e.record.id +
                ' — fica pendente de sync.',
            )
          }
        } catch (err) {
          console.warn(
            '[commit] falha de rede no envio ao Worker para ' + colecao + '/' + e.record.id + ':',
            err,
          )
        }
      }

      // ---------- marca o resultado no registro (nunca lança/bloqueia) ----------
      e.record.set('sync_pending', !sucesso)
      if (sucesso) {
        e.record.set('synced_at', new Date().toISOString().replace('T', ' ').replace('Z', '') + 'Z')
      }
      $app.save(e.record)
    } finally {
      e.next()
    }
  },
  'materiais',
  'artigos',
)

// ---------- retry (a cada 15 min) ----------

cronAdd('retry_commit_supabase', '*/15 * * * *', async () => {
  const url = $os.getenv('WORKER_COMMIT_URL') || ''
  const secret = $os.getenv('HMAC_SECRET') || ''
  if (!url || !secret) return // nada a fazer sem endpoint configurado

  const pendentesMateriais = $app.findRecordsByFilter('materiais', 'sync_pending = true', '', 20, 0)
  const pendentesArtigos = $app.findRecordsByFilter('artigos', 'sync_pending = true', '', 20, 0)

  if (pendentesMateriais.length === 0 && pendentesArtigos.length === 0) {
    console.log('[commit] retry: nada pendente.')
    return
  }

  console.log(
    '[commit] retry: ' +
      pendentesMateriais.length +
      ' material(is), ' +
      pendentesArtigos.length +
      ' artigo(s).',
  )

  // O reenvio usa a MESMA idempotency_key gravada no registro (gerada no
  // primeiro commit e estável) — o Worker deduplica pelo unique.
  for (const m of pendentesMateriais) {
    const p = {
      publication: {
        copy_blocks: m.getString('texto') ? [m.getString('texto')] : [],
        funnel: m.getString('estagio_funil') || '',
        click_destination: m.getString('destino_clique') || '',
        scheduled_for: m.getString('data_prevista') || '',
        idempotency_key: m.getString('idempotency_key'),
      },
    }
    const artigoId = m.getString('artigo')
    if (artigoId !== '') {
      try {
        const artigo = $app.findRecordById('artigos', artigoId)
        p.publication.asset_key = artigo.getString('idempotency_key')
        p.publication.asset = {
          title: artigo.getString('titulo'),
          slug: artigo.getString('slug_proposto'),
          body_blocks: artigo.get('corpo_blocos') || [],
          category_slug: artigo.getString('categoria'),
          skill: artigo.getString('skill'),
          prompt_version: artigo.getString('prompt_version'),
          created_by: artigo.getString('responsavel'),
          idempotency_key: artigo.getString('idempotency_key'),
        }
        const variantes = $app.findRecordsByFilter(
          'traducoes',
          "artigo = '" + artigoId + "'",
          'locale',
          50,
          0,
        )
        p.publication.asset.variants = variantes.map((v) => ({
          locale: v.getString('locale'),
          title: v.getString('titulo'),
          slug: v.getString('slug_localizado'),
          body_blocks: v.get('corpo_blocos') || [],
          status: v.getString('status'),
        }))
      } catch (err) {
        console.warn('[commit] retry: artigo vinculado não encontrado:', err)
      }
    }
    const canalId = m.getString('canal')
    if (canalId !== '') {
      try {
        const canal = $app.findRecordById('canais', canalId)
        p.publication.channel_ref = {
          platform: canal.getString('plataforma'),
          editorial_line: canal.getString('linha_editorial'),
          locale: canal.getString('idioma'),
        }
      } catch (err) {
        console.warn('[commit] retry: canal vinculado não encontrado:', err)
      }
    }

    const rawBody = JSON.stringify(p)
    const timestamp = Math.floor(Date.now() / 1000).toString()
    const assinatura = await (async () => {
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
      return [...new Uint8Array(mac)].map((b) => b.toString(16).padStart(2, '0')).join('')
    })()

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
        console.log('[commit] retry ok (' + res.statusCode + ') para materiais/' + m.id)
        m.set('sync_pending', false)
        m.set('synced_at', new Date().toISOString().replace('T', ' ').replace('Z', '') + 'Z')
        $app.save(m)
      } else {
        console.warn(
          '[commit] retry: endpoint respondeu ' + res.statusCode + ' para materiais/' + m.id,
        )
      }
    } catch (err) {
      console.warn('[commit] retry: falha de rede para materiais/' + m.id + ':', err)
    }
  }

  for (const a of pendentesArtigos) {
    const p = {
      asset: {
        title: a.getString('titulo'),
        slug: a.getString('slug_proposto'),
        body_blocks: a.get('corpo_blocos') || [],
        category_slug: a.getString('categoria'),
        skill: a.getString('skill'),
        prompt_version: a.getString('prompt_version'),
        created_by: a.getString('responsavel'),
        idempotency_key: a.getString('idempotency_key'),
      },
    }
    const variantes = $app.findRecordsByFilter(
      'traducoes',
      "artigo = '" + a.id + "'",
      'locale',
      50,
      0,
    )
    p.asset.variants = variantes.map((v) => ({
      locale: v.getString('locale'),
      title: v.getString('titulo'),
      slug: v.getString('slug_localizado'),
      body_blocks: v.get('corpo_blocos') || [],
      status: v.getString('status'),
    }))

    const rawBody = JSON.stringify(p)
    const timestamp = Math.floor(Date.now() / 1000).toString()
    const assinatura = await (async () => {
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
      return [...new Uint8Array(mac)].map((b) => b.toString(16).padStart(2, '0')).join('')
    })()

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
        console.log('[commit] retry ok (' + res.statusCode + ') para artigos/' + a.id)
        a.set('sync_pending', false)
        a.set('synced_at', new Date().toISOString().replace('T', ' ').replace('Z', '') + 'Z')
        $app.save(a)
      } else {
        console.warn(
          '[commit] retry: endpoint respondeu ' + res.statusCode + ' para artigos/' + a.id,
        )
      }
    } catch (err) {
      console.warn('[commit] retry: falha de rede para artigos/' + a.id + ':', err)
    }
  }
})
