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
//   POST /marketingchannels/commit  { publication } | { asset } | { metric }
//
// Sem dependências externas: sem npm install, sem bundler.
// =====================================================================

const PROFILE = 'marketingchannels'

const RATE_LIMIT = 60
const RATE_WINDOW_MS = 60_000
const buckets = new Map()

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

      return erro('INVALID_PAYLOAD', 'Payload precisa de { asset }, { publication } ou { metric }.')
    } catch (err) {
      return erro('WORKER_ERROR', String(err && err.message ? err.message : err), null, 500)
    }
  },
}
