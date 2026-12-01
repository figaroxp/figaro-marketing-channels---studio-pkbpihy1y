// =====================================================================
// marketing-schema/002_worker_commit.js
// Cloudflare Worker — rota POST /marketing/commit (padrão figaro-comms)
// =====================================================================
// DEPLOY (Daniel):
//   git pull
//   npx wrangler deploy
//   confirmar no dashboard da Cloudflare que o Version ID incrementou
//
// Segredos (wrangler secret put / dashboard):
//   HMAC_SECRET          — mesma chave configurada no Skip (set_env)
//   SUPABASE_URL         — ex. https://xyz.supabase.co
//   SUPABASE_SERVICE_ROLE — service_role SÓ aqui, nunca no Skip
//
// Contrato:
//   POST /marketing/commit
//   Headers: X-Figaro-Timestamp (unix s), X-Figaro-Signature
//            = hex(HMAC_SHA256(HMAC_SECRET, timestamp + "." + rawBody))
//   Body: { asset: {...} }  ou  { publication: {...} }
//   201 → criado (deduplicated:false) | 200 → já existia (deduplicated:true)
//   Erros SEMPRE com o pg_code do Postgres: {error:{code,message,pg_code}}
//
// Regras:
//   - idempotência por idempotency_key (unique) + unique (channel_id, content_hash)
//   - insert on conflict do nothing returning * → distingue 201/200
//   - janela ±5 min anti-replay no timestamp
//   - rate limit no padrão do ecossistema figaro-comms
// =====================================================================

import { Hono } from 'hono'
import { createHash } from 'node:crypto'

const app = new Hono()

// ---------- rate limit (padrão do ecossistema) ----------
// Janela fixa em memória do isolate: 60 requisições por minuto por IP.
// Suficiente para o volume do Studio; se o isolate reinicia, a janela zera
// (falha aberta, não fechada — não bloqueia o Studio por infraestrutura).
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

// ---------- validação HMAC (mesmo algoritmo do hook do Skip) ----------
async function validarHmac(rawBody, timestamp, signature, secret) {
  if (!timestamp || !signature) return false
  const ts = Number(timestamp)
  const agora = Math.floor(Date.now() / 1000)
  // janela ±5 min anti-replay
  if (!Number.isFinite(ts) || Math.abs(agora - ts) > 300) return false
  const esperado = await hmacHex(secret, `${timestamp}.${rawBody}`)
  return timingSafeEqual(esperado, signature)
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
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

// ---------- normalização de payload ----------
// Campos canônicos em inglês; valores de UI continuam pt-BR.
function normalizarAsset(p) {
  return {
    title: p.titulo ?? p.title ?? '',
    slug: p.slug_proposto ?? p.slug ?? '',
    body_blocks: p.corpo_blocos ?? p.body_blocks ?? [],
    category_slug: p.categoria ?? p.category_slug ?? null,
    skill: p.skill ?? null,
    prompt_version: p.prompt_version ?? null,
    created_by: p.responsavel ?? p.created_by ?? null,
    idempotency_key: p.idempotency_key,
  }
}

function normalizarPublication(p) {
  return {
    asset_key: p.asset_key ?? null,
    channel_ref: p.channel_ref ?? null,
    copy_blocks: p.copy_blocks ?? [],
    funnel: p.funnel ?? null,
    click_destination: p.click_destination ?? null,
    scheduled_for: p.scheduled_for ?? null,
    idempotency_key: p.idempotency_key,
  }
}

// content_hash = sha256 do payload normalizado (sem idempotency_key).
function contentHash(obj) {
  const clone = { ...obj }
  delete clone.idempotency_key
  return createHash('sha256').update(JSON.stringify(clone)).digest('hex')
}

// ---------- resolução de channel_ref → channel_id ----------
async function resolverChannel(supabase, channelRef) {
  if (!channelRef || !channelRef.platform) return null
  const url = `${supabase.url}/rest/v1/channel?platform=eq.${encodeURIComponent(channelRef.platform)}&editorial_line=eq.${encodeURIComponent(channelRef.editorial_line || '')}&locale=eq.${encodeURIComponent(channelRef.locale || '')}&select=id`
  const res = await fetch(url, {
    headers: {
      apikey: supabase.serviceRole,
      Authorization: `Bearer ${supabase.serviceRole}`,
    },
  })
  if (!res.ok) return null
  const rows = await res.json()
  return rows.length > 0 ? rows[0].id : null
}

// Upsert "channel" on-demand quando o ref não existe ainda.
async function criarChannelSeFaltar(supabase, channelRef) {
  if (!channelRef || !channelRef.platform) return null
  const res = await fetch(`${supabase.url}/rest/v1/channel`, {
    method: 'POST',
    headers: {
      apikey: supabase.serviceRole,
      Authorization: `Bearer ${supabase.serviceRole}`,
      'Content-Type': 'application/json',
      Prefer: 'return=representation',
    },
    body: JSON.stringify({
      platform: channelRef.platform,
      editorial_line: channelRef.editorial_line || '',
      locale: channelRef.locale || 'pt-BR',
    }),
  })
  if (!res.ok) return null
  const rows = await res.json()
  return rows.length > 0 ? rows[0].id : null
}

async function supabaseInsert(supabase, table, row) {
  const res = await fetch(`${supabase.url}/rest/v1/${table}`, {
    method: 'POST',
    headers: {
      apikey: supabase.serviceRole,
      Authorization: `Bearer ${supabase.serviceRole}`,
      'Content-Type': 'application/json',
      Prefer: 'resolution=ignore-duplicates,return=representation',
    },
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

// Extrai o pg_code (ex. 23505) do corpo de erro do PostgREST.
function pgCodeDe(res, raw) {
  if (res && Array.isArray(res) && res.length > 0 && res[0].code) return res[0].code
  if (res && res.code) return res.code
  const m = /"code"\s*:\s*"(PG?\d+|\d{5})"/.exec(raw || '')
  return m ? m[1] : null
}

// ---------------------------------------------------------------------
// Rota principal
// ---------------------------------------------------------------------
app.post('/marketing/commit', async (c) => {
  const env = c.env
  const supabase = {
    url: env.SUPABASE_URL,
    serviceRole: env.SUPABASE_SERVICE_ROLE,
  }
  const secret = env.HMAC_SECRET

  if (!secret || !supabase.url || !supabase.serviceRole) {
    return c.json(
      {
        error: {
          code: 'WORKER_MISCONFIGURED',
          message: 'Segredos do Worker não configurados.',
          pg_code: null,
        },
      },
      500,
    )
  }

  // rate limit
  const ip = c.req.header('CF-Connecting-IP') || 'desconhecido'
  if (!rateLimit(ip)) {
    return c.json(
      {
        error: {
          code: 'RATE_LIMITED',
          message: 'Muitas requisições — tente novamente em instantes.',
          pg_code: null,
        },
      },
      429,
    )
  }

  const rawBody = await c.req.text()
  const timestamp = c.req.header('X-Figaro-Timestamp')
  const signature = c.req.header('X-Figaro-Signature')

  if (!(await validarHmac(rawBody, timestamp, signature, secret))) {
    return c.json(
      {
        error: {
          code: 'INVALID_SIGNATURE',
          message: 'Assinatura HMAC inválida ou timestamp fora da janela.',
          pg_code: null,
        },
      },
      401,
    )
  }

  let body
  try {
    body = JSON.parse(rawBody)
  } catch (_) {
    return c.json(
      { error: { code: 'INVALID_JSON', message: 'Corpo não é um JSON válido.', pg_code: null } },
      400,
    )
  }

  try {
    // ---------------- asset (artigo canônico) ----------------
    if (body.asset) {
      const a = normalizarAsset(body.asset)
      if (!a.idempotency_key) {
        return c.json(
          {
            error: {
              code: 'MISSING_IDEMPOTENCY',
              message: 'idempotency_key ausente.',
              pg_code: null,
            },
          },
          400,
        )
      }
      const hash = contentHash(a)
      const { status, rows, raw } = await supabaseInsert(supabase, 'content_asset', {
        ...a,
        content_hash: hash,
      })
      if (status >= 200 && status < 300 && Array.isArray(rows) && rows.length > 0) {
        return c.json({ asset: rows[0], deduplicated: false }, 201)
      }
      if (status >= 200 && status < 300) {
        // conflict do nothing → já existia
        return c.json({ deduplicated: true }, 200)
      }
      const pg = pgCodeDe(rows, raw)
      if (pg === '23505') {
        return c.json({ deduplicated: true }, 200)
      }
      return c.json({ error: { code: 'PG_' + (pg || status), message: raw, pg_code: pg } }, 500)
    }

    // ---------------- publication (material) ----------------
    if (body.publication) {
      const p = normalizarPublication(body.publication)
      if (!p.idempotency_key) {
        return c.json(
          {
            error: {
              code: 'MISSING_IDEMPOTENCY',
              message: 'idempotency_key ausente.',
              pg_code: null,
            },
          },
          400,
        )
      }

      // resolve channel_ref → channel_id (cria on-demand se faltar)
      let channelId = await resolverChannel(supabase, p.channel_ref)
      if (!channelId) {
        channelId = await criarChannelSeFaltar(supabase, p.channel_ref)
      }
      if (!channelId) {
        return c.json(
          {
            error: {
              code: 'CHANNEL_REF_UNRESOLVED',
              message: 'channel_ref não resolveu para channel_id.',
              pg_code: null,
            },
          },
          400,
        )
      }

      // asset_key → asset_id (se o asset ainda não chegou, publica sem vínculo)
      let assetId = null
      if (p.asset_key) {
        const r = await fetch(
          `${supabase.url}/rest/v1/content_asset?idempotency_key=eq.${encodeURIComponent(p.asset_key)}&select=id`,
          {
            headers: {
              apikey: supabase.serviceRole,
              Authorization: `Bearer ${supabase.serviceRole}`,
            },
          },
        )
        if (r.ok) {
          const rows = await r.json()
          if (rows.length > 0) assetId = rows[0].id
        }
      }

      const row = {
        asset_id: assetId,
        channel_id: channelId,
        copy_blocks: p.copy_blocks,
        funnel: p.funnel,
        click_destination: p.click_destination,
        scheduled_for: p.scheduled_for,
        idempotency_key: p.idempotency_key,
        content_hash: contentHash(p),
        status: 'approved',
      }
      const { status, rows, raw } = await supabaseInsert(supabase, 'publication', row)
      if (status >= 200 && status < 300 && Array.isArray(rows) && rows.length > 0) {
        return c.json({ publication: rows[0], deduplicated: false }, 201)
      }
      if (status >= 200 && status < 300) {
        return c.json({ deduplicated: true }, 200)
      }
      const pg = pgCodeDe(rows, raw)
      if (pg === '23505') {
        return c.json({ deduplicated: true }, 200)
      }
      return c.json({ error: { code: 'PG_' + (pg || status), message: raw, pg_code: pg } }, 500)
    }

    return c.json(
      {
        error: {
          code: 'INVALID_PAYLOAD',
          message: 'Payload precisa de { asset } ou { publication }.',
          pg_code: null,
        },
      },
      400,
    )
  } catch (err) {
    return c.json(
      {
        error: {
          code: 'WORKER_ERROR',
          message: String(err && err.message ? err.message : err),
          pg_code: null,
        },
      },
      500,
    )
  }
})

export default app
