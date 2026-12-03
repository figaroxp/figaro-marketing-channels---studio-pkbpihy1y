/// <reference path="../pb_data/types.d.ts" />
//
// sync_supabase.pb.js — commit no ponto de aprovação
//
// ARQUITETURA (03/12/2026, decidida com o Daniel):
//   O Cloudflare Worker NÃO é publicado pelo Skip — ele é um serviço à parte.
//   Como o Daniel quer que a publicação aconteça "dentro do Skip", o commit é
//   feito AQUI, por este hook, falando direto com a API REST do Supabase no
//   schema `marketingchannels`.
//
//   O Skip é BUFFER DE RASCUNHO. A fonte de verdade é `marketingchannels`.
//
// SEGREDOS USADOS (Skip Cloud → Secrets):
//   SUPABASE_URL          https://fkawgoqibubgiojijkic.supabase.co
//   SUPABASE_SERVICE_ROLE a chave service_role do projeto
//
//   POR QUE service_role: o PostgREST autentica por JWT e o schema tem RLS
//   ligado com nenhuma policy — é exatamente o desenho: só quem tem a chave
//   de serviço escreve. Alternativa de menor privilégio (JWT assinado com
//   claim de role restrita) fica para quando houver volume.
//
//   A chave fica SÓ no cofre de secrets do Skip, nunca no código e nunca no
//   frontend.
//
// GATILHOS:
//   - publications: status passa a 'approved' (e ainda não tem idempotency_key)
//   - assets: status passa a 'core_ready'
//
// COMPORTAMENTO:
//   - segredo ausente → sync_pending=true, rascunho intacto, sem erro visível
//   - falha de rede/protocolo → sync_pending=true, log em [commit]
//   - sucesso → sync_pending=false, synced_at=agora
//   - reenvio nunca duplica (idempotency_key única no destino)
//
// NOTA (JSVM): cada callback roda em VM isolado — lógica toda inline.

const SCHEMA = 'marketingchannels'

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

      const base = $secrets.get('SUPABASE_URL') || ''
      const chave = $secrets.get('SUPABASE_SERVICE_ROLE') || ''

      // carimba a chave de idempotência no registro (server-side, estável)
      const idem = e.record.id + '-' + Date.now().toString(36)
      e.record.set('idempotency_key', idem)

      let tabela = ''
      let linha = {}

      if (colecao === 'publications') {
        tabela = 'publication'
        linha = {
          copy_blocks: e.record.getString('body') ? [e.record.getString('body')] : [],
          funnel: e.record.getString('funnel_stage') || null,
          click_destination: e.record.getString('click_destination') || null,
          pillar: e.record.getString('pillar') || null,
          tracking_code: e.record.getString('tracking_code') || null,
          scheduled_for: e.record.getString('scheduled_for') || null,
          approved_by_ref: e.record.getString('approved_by') || null,
          approved_at: new Date().toISOString(),
          idempotency_key: idem,
          content_hash: idem,
          status: 'approved',
        }

        // canal: platform + editorial_line + locale
        const canalId = e.record.getString('channel')
        if (canalId !== '') {
          try {
            const canal = $app.findRecordById('channels', canalId)
            linha.channel_platform = canal.getString('platform')
            linha.channel_editorial_line = canal.getString('editorial_line')
            linha.channel_locale = canal.getString('locale')
          } catch (err) {
            console.warn('[commit] canal não encontrado:', err)
          }
        }
      } else {
        tabela = 'content_asset'
        linha = {
          title: e.record.getString('title'),
          slug: e.record.getString('proposed_slug') || e.record.id,
          body_blocks: e.record.get('body_blocks') || [],
          category_slug: e.record.getString('category') || null,
          skill: e.record.getString('skill') || null,
          prompt_version: e.record.getString('prompt_version') || null,
          created_by_ref: e.record.getString('owner') || null,
          idempotency_key: idem,
          content_hash: idem,
          status: 'approved',
        }
      }

      let sucesso = false

      if (!base || !chave) {
        console.warn(
          '[commit] SUPABASE_URL/SUPABASE_SERVICE_ROLE ausentes — ' +
            colecao +
            '/' +
            e.record.id +
            ' fica pendente.',
        )
      } else {
        const urlBase = base.endsWith('/') ? base.slice(0, -1) : base
        try {
          const res = await $http.send({
            url: urlBase + '/rest/v1/' + tabela,
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              apikey: chave,
              Authorization: 'Bearer ' + chave,
              'Content-Profile': SCHEMA,
              'Accept-Profile': SCHEMA,
              Prefer: 'resolution=ignore-duplicates,return=minimal',
            },
            body: JSON.stringify(linha),
            timeout: 20,
          })
          if (res.statusCode >= 200 && res.statusCode < 300) {
            console.log('[commit] ok ' + res.statusCode + ' → ' + SCHEMA + '.' + tabela)
            sucesso = true
          } else {
            console.warn(
              '[commit] destino respondeu ' +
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

// ---------- retry a cada 15 min (reenvia o que ficou pendente) ----------
cronAdd('retry_commit_supabase', '*/15 * * * *', async () => {
  const base = $secrets.get('SUPABASE_URL') || ''
  const chave = $secrets.get('SUPABASE_SERVICE_ROLE') || ''
  if (!base || !chave) return

  const pendentes = $app.findRecordsByFilter('publications', 'sync_pending = true', '', 20, 0)
  if (pendentes.length === 0) {
    console.log('[commit] retry: nada pendente.')
    return
  }

  const urlBase = base.endsWith('/') ? base.slice(0, -1) : base

  for (const m of pendentes) {
    const linha = {
      copy_blocks: m.getString('body') ? [m.getString('body')] : [],
      funnel: m.getString('funnel_stage') || null,
      click_destination: m.getString('click_destination') || null,
      pillar: m.getString('pillar') || null,
      tracking_code: m.getString('tracking_code') || null,
      scheduled_for: m.getString('scheduled_for') || null,
      approved_by_ref: m.getString('approved_by') || null,
      approved_at: new Date().toISOString(),
      idempotency_key: m.getString('idempotency_key'),
      content_hash: m.getString('idempotency_key'),
      status: 'approved',
    }

    try {
      const res = await $http.send({
        url: urlBase + '/rest/v1/publication',
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: chave,
          Authorization: 'Bearer ' + chave,
          'Content-Profile': SCHEMA,
          'Accept-Profile': SCHEMA,
          Prefer: 'resolution=ignore-duplicates,return=minimal',
        },
        body: JSON.stringify(linha),
        timeout: 20,
      })
      if (res.statusCode >= 200 && res.statusCode < 300) {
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
