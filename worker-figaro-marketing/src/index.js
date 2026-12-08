// =====================================================================
// figaro-marketing — Cloudflare Worker
// Ponte Skip (Studio de Canais) -> Supabase (schema marketingchannels)
// =====================================================================
// DEPLOY: pasta `worker-figaro-marketing/` -> npx wrangler deploy
// Segredos: HMAC_SECRET, SUPABASE_URL, SUPABASE_SERVICE_ROLE
//
// Rotas:
//   GET  /                          health
//   GET  /health/supabase           diagnóstico: fala com o Supabase de verdade
//   GET  /health/media              diagnóstico: media_asset tem as colunas novas?
//   POST /marketingchannels/commit  { publication } | { asset } | { metric } | { media }
//
// Sem dependências externas: sem npm install, sem bundler.
// =====================================================================

const PROFILE = 'marketingchannels'

const RATE_LIMIT = 60
const RATE_WINDOW_MS = 60_000
const buckets = new Map()

// ---------------------------------------------------------------------
// DIREITOS DE IMAGEM — a MESMA lista do Core.
//
// CC-BY-NC e CC-BY-ND NÃO estão aqui e não podem ser gravadas: a Figaro
// comercializa experiências, e licença não-comercial ou sem-derivados é
// proibida (Lei 9.610/98). Recusar aqui E no banco (CHECK constraint) é
// proposital: a tela não garante nada, o destino tem de garantir.
//
// Nomes e valores iguais aos do `public.entity_media` do Core — é o que faz
// o import ser cópia em vez de tradução.
// ---------------------------------------------------------------------
const LICENCAS = ['copyright', 'CC_BY', 'CC_BY_SA', 'CC0', 'figaro_commercial', 'guest_consent']

const TIPOS = ['image', 'video', 'document', 'audio', 'embed']

const SLOTS = ['capa', 'corpo', 'cta', 'avatar']

// Limite do payload: Worker tem memória e o JSON em base64 infla ~33%.
// 20 MB de arquivo => ~27 MB de JSON. Acima disso o upload tem de ser outro
// caminho (upload direto ao storage), não este.
const MAX_BYTES = 20 * 1024 * 1024

function rateLimit(ip) {
  const now = Date.now()
  const b = buckets.get(ip) || { count: 0, start: now }
  if (now - b.start > RATE_WINDOW_MS) {
    b.count = 0
    b.start = now
  }
  b.count += 1
  buckets.set(ip, b)
  return b.count <= RATE_LIMIT
}

async function hmacHex(secret, mensagem) {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  const mac = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(mensagem))
  return [...new Uint8Array(mac)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

function timingSafeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

async function validarHmac(rawBody, timestamp, signature, secret) {
  if (!timestamp || !signature) return false
  const ts = Number(timestamp)
  const agora = Math.floor(Date.now() / 1000)
  if (!Number.isFinite(ts) || Math.abs(agora - ts) > 300) return false
  const esperado = await hmacHex(secret, `${timestamp}.${rawBody}`)
  return timingSafeEqual(esperado, signature)
}

async function sha256Hex(obj) {
  const clone = { ...obj }
  delete clone.idempotency_key
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(clone)))
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

async function sha256Bytes(bytes) {
  const buf = await crypto.subtle.digest('SHA-256', bytes)
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

function restHeaders(env, extra = {}) {
  return {
    apikey: env.SUPABASE_SERVICE_ROLE,
    Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE}`,
    'Accept-Profile': PROFILE,
    'Content-Profile': PROFILE,
    ...extra,
  }
}

// Um restGet que devolve lista vazia em erro esconde a causa por horas.
// Este devolve o dado E o diagnóstico.
async function restGetDiag(env, table, query) {
  try {
    const res = await fetch(`${env.SUPABASE_URL}/rest/v1/${table}?${query}`, {
      headers: restHeaders(env),
    })
    const text = await res.text()
    let data = []
    try {
      data = JSON.parse(text)
    } catch (_) {
      data = []
    }
    return { ok: res.ok, status: res.status, data, raw: String(text).slice(0, 500) }
  } catch (err) {
    return { ok: false, status: 0, data: [], raw: String(err) }
  }
}

async function restGet(env, table, query) {
  const r = await restGetDiag(env, table, query)
  return r.ok && Array.isArray(r.data) ? r.data : []
}

async function restInsert(env, table, row) {
  const res = await fetch(`${env.SUPABASE_URL}/rest/v1/${table}`, {
    method: 'POST',
    headers: restHeaders(env, {
      'Content-Type': 'application/json',
      Prefer: 'resolution=ignore-duplicates,return=representation',
    }),
    body: JSON.stringify(row),
  })
  const text = await res.text()
  let parsed = null
  try {
    parsed = JSON.parse(text)
  } catch (_) {
    parsed = null
  }
  return { status: res.status, rows: parsed, raw: String(text).slice(0, 500) }
}

async function restPatch(env, table, query, row) {
  const res = await fetch(`${env.SUPABASE_URL}/rest/v1/${table}?${query}`, {
    method: 'PATCH',
    headers: restHeaders(env, {
      'Content-Type': 'application/json',
      Prefer: 'return=representation',
    }),
    body: JSON.stringify(row),
  })
  const text = await res.text()
  let parsed = null
  try {
    parsed = JSON.parse(text)
  } catch (_) {
    parsed = null
  }
  return { status: res.status, rows: parsed, raw: String(text).slice(0, 500) }
}

function pgCodeDe(rows, raw) {
  if (Array.isArray(rows) && rows.length > 0 && rows[0].code) return rows[0].code
  if (rows && rows.code) return rows.code
  const m = /"code"\s*:\s*"([A-Za-z0-9]{5})"/.exec(raw || '')
  return m ? m[1] : null
}

function erro(code, message, pg_code = null, status = 400) {
  return new Response(JSON.stringify({ error: { code, message, pg_code } }), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function ok(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function normalizarAsset(p) {
  return {
    title: p.title ?? p.titulo ?? '',
    slug: p.slug ?? p.slug_proposto ?? '',
    body_blocks: p.body_blocks ?? p.corpo_blocos ?? [],
    category_slug: p.category_slug ?? p.categoria ?? null,
    skill: p.skill ?? null,
    prompt_version: p.prompt_version ?? null,
    created_by_ref: p.created_by_ref ?? p.responsavel ?? null,
    idempotency_key: p.idempotency_key,
  }
}

function normalizarPublication(p) {
  return {
    asset_key: p.asset_key ?? null,
    channel_ref: p.channel_ref ?? null,
    offer_key: p.offer_key ?? null,
    copy_blocks: p.copy_blocks ?? p.blocos_texto ?? [],
    funnel: p.funnel ?? p.estagio_funil ?? null,
    click_destination: p.click_destination ?? p.destino_clique ?? null,
    pillar: p.pillar ?? p.pilar ?? null,
    tracking_code: p.tracking_code ?? p.codigo_rastreio ?? null,
    scheduled_for: p.scheduled_for ?? p.data_prevista ?? null,
    approved_by_ref: p.approved_by_ref ?? p.aprovado_por ?? null,
    idempotency_key: p.idempotency_key,
  }
}

function normalizarMetric(p) {
  return {
    publication_key: p.publication_key ?? null,
    captured_at: p.captured_at ?? null,
    views: p.views ?? p.visualizacoes ?? 0,
    reactions: p.reactions ?? p.reacoes ?? 0,
    clicks: p.clicks ?? p.cliques ?? 0,
    conversations: p.conversations ?? p.conversas_geradas ?? 0,
    source: p.source ?? 'manual',
    notes: p.notes ?? null,
    idempotency_key: p.idempotency_key,
  }
}

// ---------------------------------------------------------------------
// MEDIA — valida os direitos ANTES de qualquer coisa tocar o banco.
//
// A ordem importa: se a licença é proibida ou falta o fotógrafo de um CC,
// nada é gravado. Gravar primeiro e "consertar depois" é como um crédito
// errado vai ao ar sem ninguém ver.
//
// Devolve { pronto, erro } — um objeto, não exceção, para o chamador decidir.
// ---------------------------------------------------------------------
function conferirMedia(m) {
  if (!m.media_key) return { erro: 'media_key ausente.' }
  if (!m.asset_key) return { erro: 'asset_key ausente: mídia sem artigo não tem onde ser usada.' }

  const kind = m.kind
  if (TIPOS.indexOf(kind) < 0) {
    return { erro: `kind precisa ser um destes: ${TIPOS.join(', ')}.` }
  }

  // Imagem é upload, nunca URL (decisão do Daniel, 07/12).
  if (kind === 'image') {
    if (!m.file_base64) return { erro: 'Imagem precisa do arquivo em base64 (file_base64).' }
    if (m.url) return { erro: 'Imagem não aceita `url`: é sempre upload.' }
  } else if (kind === 'video') {
    if (!m.file_base64 && !m.url) return { erro: 'Vídeo precisa de arquivo ou de `url`.' }
  } else if (kind === 'embed') {
    if (!(m.url || m.embed_url)) return { erro: 'Incorporado precisa de `url`/`embed_url`.' }
  } else {
    if (!m.file_base64) return { erro: `${kind} precisa de upload do arquivo.` }
  }

  if (!m.license_type) {
    return {
      erro:
        'license_type é obrigatório. Licenças não comerciais (CC-BY-NC) e sem ' +
        'derivados (CC-BY-ND) são proibidas: a Figaro comercializa experiências.',
    }
  }
  if (!LICENCAS.includes(m.license_type)) {
    return { erro: `license_type "${m.license_type}" não é aceita. Use: ${LICENCAS.join(', ')}.` }
  }

  const cc = ['CC_BY', 'CC_BY_SA'].includes(m.license_type)
  // CC BY e CC BY-SA exigem autor E o link da licença — é o que o modal do
  // Core promete na descrição de cada opção. CC0 NÃO exige: crédito lá é
  // recomendado, não condição.
  if (['CC_BY', 'CC_BY_SA'].includes(m.license_type)) {
    if (!(m.photographer || '').trim()) {
      return {
        erro:
          `license_type ${m.license_type} exige photographer: o crédito do Core ` +
          'é "Foto de {autor} — CC BY". Sem o autor, o crédito sai errado.',
      }
    }
    if (!(m.license_ref || '').trim()) {
      return {
        erro: `license_type ${m.license_type} exige license_ref (o link da licença).`,
      }
    }
  }
  // CC0: "Sem restrições. Crédito recomendado." — recomendado não é exigido.

  if (!m.rights_guaranteed) {
    return {
      erro:
        'rights_guaranteed tem de ser true: "Confirmo que possuo autorização escrita ' +
        'ou licença para uso comercial desta mídia pela Figaro XP".',
    }
  }

  if (m.ai_generated && !(m.ai_tool || '').trim()) {
    return { erro: 'Mídia gerada por IA exige ai_tool.' }
  }

  if (m.slot && !SLOTS.includes(m.slot)) {
    return { erro: `slot "${m.slot}" não existe. Use: ${SLOTS.join(', ')}.` }
  }

  return { pronto: true }
}

// base64 -> Uint8Array. `atob` existe no runtime do Worker.
function base64ParaBytes(b64) {
  const limpo = String(b64).replace(/^data:[^;]+;base64,/, '')
  const bin = atob(limpo)
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  return bytes
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url)

    // ---------- diagnóstico ----------
    if (request.method === 'GET' && url.pathname === '/health/supabase') {
      const pronto = Boolean(env.HMAC_SECRET && env.SUPABASE_URL && env.SUPABASE_SERVICE_ROLE)
      if (!pronto) return ok({ secrets_configured: false })

      const canal = await restGetDiag(
        env,
        'channel',
        'select=id,platform,editorial_line,locale&limit=5',
      )
      return ok({
        secrets_configured: true,
        supabase_url: env.SUPABASE_URL,
        channel_query: {
          ok: canal.ok,
          status: canal.status,
          rows: Array.isArray(canal.data) ? canal.data.length : 0,
          sample: Array.isArray(canal.data) ? canal.data.slice(0, 5) : null,
          upstream: canal.ok ? null : canal.raw,
        },
      })
    }

    // Diz se a migração 008 já foi aplicada. Sem isso, a rota de mídia
    // responde erro de coluna inexistente e parece bug do Worker.
    if (request.method === 'GET' && url.pathname === '/health/media') {
      const r = await restGetDiag(
        env,
        'media_asset',
        'select=id,license_type,photographer,rights_guaranteed,sha256,asset_id&limit=1',
      )
      return ok({
        ok: r.ok,
        status: r.status,
        colunas_novas: r.ok,
        dica: r.ok
          ? 'media_asset pronto para receber mídia com direitos.'
          : 'Aplique artifacts/marketing-schema/008_media_asset_direitos.sql no Supabase.',
        upstream: r.ok ? null : r.raw,
      })
    }

    if (request.method === 'GET') {
      const pronto = Boolean(env.HMAC_SECRET && env.SUPABASE_URL && env.SUPABASE_SERVICE_ROLE)
      return ok({
        ok: true,
        service: 'figaro-marketing',
        profile: PROFILE,
        secrets_configured: pronto,
      })
    }

    if (request.method !== 'POST' || url.pathname !== '/marketingchannels/commit') {
      return erro('NOT_FOUND', 'Rota não existe. Use POST /marketingchannels/commit.', null, 404)
    }

    const secret = env.HMAC_SECRET
    if (!secret || !env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE) {
      return erro('WORKER_MISCONFIGURED', 'Segredos do Worker não configurados.', null, 500)
    }

    const ip = request.headers.get('CF-Connecting-IP') || 'desconhecido'
    if (!rateLimit(ip)) {
      return erro('RATE_LIMITED', 'Muitas requisições — tente em instantes.', null, 429)
    }

    const rawBody = await request.text()
    const timestamp = request.headers.get('X-Figaro-Timestamp')
    const signature = request.headers.get('X-Figaro-Signature')

    if (!(await validarHmac(rawBody, timestamp, signature, secret))) {
      return erro(
        'INVALID_SIGNATURE',
        'Assinatura HMAC inválida ou timestamp fora da janela de 5 min.',
        null,
        401,
      )
    }

    let body
    try {
      body = JSON.parse(rawBody)
    } catch (_) {
      return erro('INVALID_JSON', 'Corpo não é um JSON válido.')
    }

    try {
      // ═══════════════════════════════════════════════════════════════
      // MEDIA — arquivo + direitos viajam juntos
      // ═══════════════════════════════════════════════════════════════
      if (body.media) {
        const m = body.media

        const conf = conferirMedia(m)
        if (conf.erro) return erro('MEDIA_INVALID', conf.erro)

        // 1. bytes (foto sempre; vídeo quando vier por arquivo)
        let bytes = null
        let sha = null
        let tamanho = 0
        if (m.file_base64) {
          try {
            bytes = base64ParaBytes(m.file_base64)
          } catch (err) {
            return erro('MEDIA_BAD_BASE64', 'file_base64 não decodifica: ' + err)
          }
          tamanho = bytes.length
          if (tamanho === 0) return erro('MEDIA_EMPTY', 'O arquivo veio vazio.')
          if (tamanho > MAX_BYTES) {
            return erro(
              'MEDIA_TOO_LARGE',
              `Arquivo de ${Math.round(tamanho / 1048576)} MB; o limite desta rota é ` +
                `${MAX_BYTES / 1048576} MB. Acima disso o upload precisa de outro caminho.`,
            )
          }
          sha = await sha256Bytes(bytes)
        }

        // 2. o artigo existe? mídia órfã não serve de nada
        //    `core_article_ref` NÃO existe em content_asset: o schema do Core só
        //    tem `core_partner_ref` (em partner). O link de volta do artigo vive
        //    no Studio (`assets.core_article_id`), não aqui. Pedir coluna
        //    inexistente dá 42703 e derrubava a rota inteira.
        const artigo = await restGetDiag(
          env,
          'content_asset',
          `idempotency_key=eq.${encodeURIComponent(m.asset_key)}&select=id`,
        )
        if (!artigo.ok) {
          return erro(
            'SUPABASE_QUERY_FAILED',
            'consulta de content_asset falhou (' + artigo.status + '): ' + artigo.raw,
            String(artigo.status),
            500,
          )
        }
        if (!Array.isArray(artigo.data) || artigo.data.length === 0) {
          return erro(
            'ASSET_NOT_FOUND',
            'O artigo ' +
              m.asset_key +
              ' ainda não está no Supabase. Aprove o artigo ' +
              '(a fila leva em até 5 min) e envie a mídia depois.',
          )
        }
        const assetId = artigo.data[0].id

        // 3. deduplicação por hash: o MESMO arquivo não vira duas linhas.
        //    Se já existe, atualiza os direitos (a licença pode ter sido
        //    corrigida) e devolve 200.
        if (sha) {
          const existente = await restGetDiag(env, 'media_asset', `sha256=eq.${sha}&select=id`)
          if (existente.ok && Array.isArray(existente.data) && existente.data.length > 0) {
            const id = existente.data[0].id
            const patch = {
              asset_id: assetId,
              alt: m.alt ?? null,
              caption: m.caption ?? null,
              slot: m.slot ?? null,
              sort_order: m.sort_order ?? 0,
              license_type: m.license_type,
              photographer: m.photographer ?? null,
              license_ref: m.license_ref ?? null,
              credit: m.credit ?? null,
              rights_guaranteed: true,
              ai_generated: !!m.ai_generated,
              ai_tool: m.ai_tool ?? null,
              format: m.format ?? null,
              width: m.width ?? null,
              height: m.height ?? null,
            }
            const r = await restPatch(env, 'media_asset', `id=eq.${id}`, patch)
            if (r.status >= 200 && r.status < 300) {
              return ok({ media: (r.rows && r.rows[0]) || { id }, deduplicated: true }, 200)
            }
            return erro('PG_' + (r.status || 500), r.raw, null, 500)
          }
        }

        // 4. grava
        const linha = {
          kind: m.kind,
          url: m.url ?? null,
          alt: m.alt ?? null,
          caption: m.caption ?? null,
          slot: m.slot ?? null,
          sort_order: m.sort_order ?? 0,
          format: m.format ?? null,
          width: m.width ?? null,
          height: m.height ?? null,
          license_type: m.license_type,
          photographer: m.photographer ?? null,
          license_ref: m.license_ref ?? null,
          credit: m.credit ?? null,
          rights_guaranteed: true,
          ai_generated: !!m.ai_generated,
          ai_tool: m.ai_tool ?? null,
          sha256: sha,
          asset_id: assetId,
          media_key: m.media_key,
          meta: {
            // fica em `meta` porque a coluna `credit` não existe no schema;
            // `jsonb` é o lugar previsto para o que não tem coluna própria.
            credit: m.credit ?? null,
            source_url: m.source_url ?? null,
            bytes: tamanho,
            slot: m.slot ?? null,
            sort_order: m.sort_order ?? 0,
            surface_key: m.surface_key ?? null,
            // a imagem em si. Guardar o binário é decisão de armazenamento,
            // não de schema — está aqui para o Core poder buscar sem
            // depender do storage do Skip.
            data_base64: m.file_base64 ?? null,
          },
        }

        const { status, rows, raw } = await restInsert(env, 'media_asset', linha)
        if (status >= 200 && status < 300 && Array.isArray(rows) && rows.length > 0) {
          return ok({ media: rows[0], deduplicated: false, bytes: tamanho, sha256: sha }, 201)
        }
        if (status >= 200 && status < 300) return ok({ deduplicated: true }, 200)
        const pg = pgCodeDe(rows, raw)
        if (pg === '23505') return ok({ deduplicated: true }, 200)
        return erro('PG_' + (pg || status), raw, pg, 500)
      }

      if (body.asset) {
        const a = normalizarAsset(body.asset)
        if (!a.idempotency_key) return erro('MISSING_IDEMPOTENCY', 'idempotency_key ausente.')
        if (!a.title) return erro('MISSING_TITLE', 'title ausente.')
        if (!a.slug) return erro('MISSING_SLUG', 'slug ausente.')

        const hash = await sha256Hex(a)
        const { status, rows, raw } = await restInsert(env, 'content_asset', {
          ...a,
          content_hash: hash,
          status: 'approved',
        })
        if (status >= 200 && status < 300 && Array.isArray(rows) && rows.length > 0) {
          return ok({ asset: rows[0], deduplicated: false }, 201)
        }
        if (status >= 200 && status < 300) return ok({ deduplicated: true }, 200)
        const pg = pgCodeDe(rows, raw)
        if (pg === '23505') return ok({ deduplicated: true }, 200)
        return erro('PG_' + (pg || status), raw, pg, 500)
      }

      if (body.metric) {
        const m = normalizarMetric(body.metric)
        if (!m.idempotency_key) return erro('MISSING_IDEMPOTENCY', 'idempotency_key ausente.')
        if (!m.captured_at) return erro('MISSING_CAPTURED_AT', 'captured_at ausente.')

        let publicationId = null
        let channelId = null
        if (m.publication_key) {
          const rows = await restGet(
            env,
            'publication',
            `idempotency_key=eq.${encodeURIComponent(m.publication_key)}&select=id,channel_id`,
          )
          if (rows.length > 0) {
            publicationId = rows[0].id
            channelId = rows[0].channel_id
          }
        }

        const { status, rows, raw } = await restInsert(env, 'metric', {
          publication_id: publicationId,
          channel_id: channelId,
          captured_at: m.captured_at,
          views: m.views,
          reactions: m.reactions,
          clicks: m.clicks,
          conversations: m.conversations,
          source: m.source,
          notes: m.notes,
          idempotency_key: m.idempotency_key,
        })
        if (status >= 200 && status < 300 && Array.isArray(rows) && rows.length > 0) {
          return ok({ metric: rows[0], deduplicated: false }, 201)
        }
        if (status >= 200 && status < 300) return ok({ deduplicated: true }, 200)
        const pg = pgCodeDe(rows, raw)
        if (pg === '23505') return ok({ deduplicated: true }, 200)
        return erro('PG_' + (pg || status), raw, pg, 500)
      }

      if (body.publication) {
        const p = normalizarPublication(body.publication)
        if (!p.idempotency_key) return erro('MISSING_IDEMPOTENCY', 'idempotency_key ausente.')

        let channelId = null
        if (p.channel_ref && p.channel_ref.platform) {
          const q =
            `platform=eq.${encodeURIComponent(p.channel_ref.platform)}` +
            `&editorial_line=eq.${encodeURIComponent(p.channel_ref.editorial_line || '')}` +
            `&locale=eq.${encodeURIComponent(p.channel_ref.locale || '')}&select=id`
          const found = await restGetDiag(env, 'channel', q)
          if (found.ok && Array.isArray(found.data) && found.data.length > 0) {
            channelId = found.data[0].id
          } else if (!found.ok) {
            // erro do Supabase NÃO é "canal não existe" — dizer qual é
            return erro(
              'SUPABASE_QUERY_FAILED',
              'consulta de channel falhou (' + found.status + '): ' + found.raw,
              String(found.status),
              500,
            )
          } else {
            const { rows, raw } = await restInsert(env, 'channel', {
              platform: p.channel_ref.platform,
              editorial_line: p.channel_ref.editorial_line || '',
              locale: p.channel_ref.locale || 'pt-BR',
            })
            if (Array.isArray(rows) && rows.length > 0) channelId = rows[0].id
            if (!channelId) {
              return erro('CHANNEL_CREATE_FAILED', 'criar channel falhou: ' + raw, null, 500)
            }
          }
        }
        if (!channelId) {
          return erro(
            'CHANNEL_REF_UNRESOLVED',
            'channel_ref ausente no payload. Diagnóstico em GET /health/supabase.',
          )
        }

        let assetId = null
        if (p.asset_key) {
          const rows = await restGet(
            env,
            'content_asset',
            `idempotency_key=eq.${encodeURIComponent(p.asset_key)}&select=id`,
          )
          if (rows.length > 0) assetId = rows[0].id
        }

        let offerId = null
        if (p.offer_key) {
          const rows = await restGet(
            env,
            'offer',
            `idempotency_key=eq.${encodeURIComponent(p.offer_key)}&select=id`,
          )
          if (rows.length > 0) offerId = rows[0].id
        }

        const hash = await sha256Hex(p)
        const { status, rows, raw } = await restInsert(env, 'publication', {
          asset_id: assetId,
          channel_id: channelId,
          offer_id: offerId,
          offer_key: p.offer_key,
          copy_blocks: p.copy_blocks,
          funnel: p.funnel,
          click_destination: p.click_destination,
          pillar: p.pillar,
          tracking_code: p.tracking_code,
          scheduled_for: p.scheduled_for || null,
          approved_by_ref: p.approved_by_ref,
          approved_at: new Date().toISOString(),
          idempotency_key: p.idempotency_key,
          content_hash: hash,
          status: 'approved',
        })
        if (status >= 200 && status < 300 && Array.isArray(rows) && rows.length > 0) {
          return ok({ publication: rows[0], deduplicated: false }, 201)
        }
        if (status >= 200 && status < 300) return ok({ deduplicated: true }, 200)
        const pg = pgCodeDe(rows, raw)
        if (pg === '23505') return ok({ deduplicated: true }, 200)
        return erro('PG_' + (pg || status), raw, pg, 500)
      }

      return erro(
        'INVALID_PAYLOAD',
        'Payload precisa de { asset }, { publication }, { metric } ou { media }.',
      )
    } catch (err) {
      return erro('WORKER_ERROR', String(err && err.message ? err.message : err), null, 500)
    }
  },
}
