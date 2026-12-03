// =====================================================================
// marketing-schema/002_worker_commit.js
// Cloudflare Worker — POST /marketingchannels/commit
// =====================================================================
// ATUALIZADO 03/12/2026: schema `marketingchannels` (era `marketing`) e
// identificadores em inglês, conforme regra geral da Figaro XP
// (backend e database obrigatoriamente em inglês).
//
// DEPLOY (Daniel):
//   npx wrangler deploy
//   confirmar no dashboard da Cloudflare que o Version ID incrementou
//
// Segredos (wrangler secret put):
//   HMAC_SECRET           — mesma chave configurada no Skip
//   SUPABASE_URL          — ex. https://xyz.supabase.co
//   SUPABASE_SERVICE_ROLE — service_role SÓ aqui, nunca no Skip
//
// Contrato:
//   POST /marketingchannels/commit
//   Headers: X-Figaro-Timestamp (unix s), X-Figaro-Signature
//            = hex(HMAC_SHA256(HMAC_SECRET, timestamp + "." + rawBody))
//   Body: { asset } | { publication } | { metric }
//   201 criado | 200 já existia (deduplicated) | 401 assinatura |
//   400 payload | 500 com pg_code do Postgres
//
// Por que Content-Profile/Accept-Profile:
//   O schema NÃO fica exposto na API pública do Supabase. O PostgREST
//   aceita escolher o schema por header, então o Worker fala com
//   `marketingchannels` sem que ele apareça em Exposed Schemas.
// =====================================================================

import { Hono } from 'hono'

const app = new Hono()

const PROFILE = 'marketingchannels'

// ---------- rate limit ----------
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

// ---------- HMAC ----------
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

// ---------- normalização (o Skip fala pt; o Core fala en) ----------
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

// ---------- hash ----------
async function sha256Hex(obj) {
  const clone = { ...obj }
  delete clone.idempotency_key
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(clone)))
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

// ---------- HTTP para o PostgREST ----------
function restHeaders(env, extra = {}) {
  return {
    apikey: env.SUPABASE_SERVICE_ROLE,
    Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE}`,
    'Accept-Profile': PROFILE,
    'Content-Profile': PROFILE,
    ...extra,
  }
}

async function restGet(env, table, query) {
  const res = await fetch(`${env.SUPABASE_URL}/rest/v1/${table}?${query}`, {
    headers: restHeaders(env),
  })
  if (!res.ok) return []
  try {
    return await res.json()
  } catch (_) {
    return []
  }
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
  return { status: res.status, rows: parsed, raw: text }
}

function pgCodeDe(rows, raw) {
  if (Array.isArray(rows) && rows.length > 0 && rows[0].code) return rows[0].code
  if (rows && rows.code) return rows.code
  const m = /"code"\s*:\s*"(\d{5})"/.exec(raw || '')
  return m ? m[1] : null
}

function erro(c, code, message, pg_code = null, status = 400) {
  return c.json({ error: { code, message, pg_code } }, status)
}

// ---------------------------------------------------------------------
app.post('/marketingchannels/commit', async (c) => {
  const env = c.env
  const secret = env.HMAC_SECRET

  if (!secret || !env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE) {
    return erro(c, 'WORKER_MISCONFIGURED', 'Segredos do Worker não configurados.', null, 500)
  }

  const ip = c.req.header('CF-Connecting-IP') || 'desconhecido'
  if (!rateLimit(ip)) {
    return erro(c, 'RATE_LIMITED', 'Muitas requisições — tente novamente em instantes.', null, 429)
  }

  const rawBody = await c.req.text()
  const timestamp = c.req.header('X-Figaro-Timestamp')
  const signature = c.req.header('X-Figaro-Signature')

  if (!(await validarHmac(rawBody, timestamp, signature, secret))) {
    return erro(
      c,
      'INVALID_SIGNATURE',
      'Assinatura HMAC inválida ou timestamp fora da janela.',
      null,
      401,
    )
  }

  let body
  try {
    body = JSON.parse(rawBody)
  } catch (_) {
    return erro(c, 'INVALID_JSON', 'Corpo não é um JSON válido.')
  }

  try {
    // ---------------- asset ----------------
    if (body.asset) {
      const a = normalizarAsset(body.asset)
      if (!a.idempotency_key) return erro(c, 'MISSING_IDEMPOTENCY', 'idempotency_key ausente.')
      const hash = await sha256Hex(a)
      const { status, rows, raw } = await restInsert(env, 'content_asset', {
        ...a,
        content_hash: hash,
      })
      if (status >= 200 && status < 300 && Array.isArray(rows) && rows.length > 0) {
        return c.json({ asset: rows[0], deduplicated: false }, 201)
      }
      if (status >= 200 && status < 300) return c.json({ deduplicated: true }, 200)
      const pg = pgCodeDe(rows, raw)
      if (pg === '23505') return c.json({ deduplicated: true }, 200)
      return erro(c, 'PG_' + (pg || status), raw, pg, 500)
    }

    // ---------------- metric ----------------
    if (body.metric) {
      const m = normalizarMetric(body.metric)
      if (!m.idempotency_key) return erro(c, 'MISSING_IDEMPOTENCY', 'idempotency_key ausente.')
      if (!m.captured_at) return erro(c, 'MISSING_CAPTURED_AT', 'captured_at ausente.')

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
        return c.json({ metric: rows[0], deduplicated: false }, 201)
      }
      if (status >= 200 && status < 300) return c.json({ deduplicated: true }, 200)
      const pg = pgCodeDe(rows, raw)
      if (pg === '23505') return c.json({ deduplicated: true }, 200)
      return erro(c, 'PG_' + (pg || status), raw, pg, 500)
    }

    // ---------------- publication ----------------
    if (body.publication) {
      const p = normalizarPublication(body.publication)
      if (!p.idempotency_key) return erro(c, 'MISSING_IDEMPOTENCY', 'idempotency_key ausente.')

      // channel_ref -> channel_id (cria se ainda não existir)
      let channelId = null
      if (p.channel_ref && p.channel_ref.platform) {
        const q =
          `platform=eq.${encodeURIComponent(p.channel_ref.platform)}` +
          `&editorial_line=eq.${encodeURIComponent(p.channel_ref.editorial_line || '')}` +
          `&locale=eq.${encodeURIComponent(p.channel_ref.locale || '')}&select=id`
        const found = await restGet(env, 'channel', q)
        if (found.length > 0) {
          channelId = found[0].id
        } else {
          const { rows } = await restInsert(env, 'channel', {
            platform: p.channel_ref.platform,
            editorial_line: p.channel_ref.editorial_line || '',
            locale: p.channel_ref.locale || 'pt-BR',
          })
          if (Array.isArray(rows) && rows.length > 0) channelId = rows[0].id
        }
      }
      if (!channelId) {
        return erro(c, 'CHANNEL_REF_UNRESOLVED', 'channel_ref não resolveu para channel_id.')
      }

      // asset_key -> asset_id
      let assetId = null
      if (p.asset_key) {
        const rows = await restGet(
          env,
          'content_asset',
          `idempotency_key=eq.${encodeURIComponent(p.asset_key)}&select=id`,
        )
        if (rows.length > 0) assetId = rows[0].id
      }

      // offer_key -> offer_id (a oferta é o elo com o negócio)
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
        return c.json({ publication: rows[0], deduplicated: false }, 201)
      }
      if (status >= 200 && status < 300) return c.json({ deduplicated: true }, 200)
      const pg = pgCodeDe(rows, raw)
      if (pg === '23505') return c.json({ deduplicated: true }, 200)
      return erro(c, 'PG_' + (pg || status), raw, pg, 500)
    }

    return erro(
      c,
      'INVALID_PAYLOAD',
      'Payload precisa de { asset }, { publication } ou { metric }.',
    )
  } catch (err) {
    return erro(c, 'WORKER_ERROR', String(err && err.message ? err.message : err), null, 500)
  }
})

// health check — útil para o Studio saber se a ponte está de pé
app.get('/marketingchannels/health', (c) => c.json({ ok: true, profile: PROFILE }))

export default app
