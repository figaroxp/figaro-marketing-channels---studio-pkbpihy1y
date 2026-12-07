// 0087_limpa_prova_ponte.js
//
// Fecha a prova da ponte de artigo (0086) e o diagnóstico da fila (0085).
// Apaga o artigo de teste e as duas contas, na MESMA leva em que foram criados.
//
// ─────────────────────────────────────────────────────────────────────
// O QUE FICOU PROVADO (07/12/2026)
// ─────────────────────────────────────────────────────────────────────
// PONTE DE ARTIGO, ponta a ponta, pela API — o caminho real:
//   09:41 cria o artigo pela API (status `pronto Core`)
//        → sync_pending = true (o hook de marcação pegou)
//   09:45 cron `fila_commit_worker` → `[commit] asset ok ... (201)` CRIADO
//        → sync_pending = false, synced_at preenchido
//   09:46 edita `title` (campo que o Core lê) → sync_pending volta a true
//   09:50 cron → `[commit] asset ok ... (200)` DEDUPLICADO
//        → mesmo idempotency_key, NÃO duplicou
//
// PONTE DE PUBLICAÇÃO, as três de uma vez:
//   09:40 `[commit] pub ok ... (201)` duas + `(200)` uma (o D3, já enviado
//   em 05/12 — deduplicado, como deve ser)
//
// LIÇÃO TÉCNICA: hook de REQUEST não roda em `app.save()` de migração. A
// primeira tentativa de prova criou o artigo dentro da migração e o
// `sync_pending` ficou falso — o hook não é chamado por ali. Testar por
// migração não prova o comportamento de quem usa a tela.

migrate(
  (app) => {
    const problemas = []
    let apagados = 0

    // 1. o artigo de prova
    let artigos = []
    try {
      artigos = app.findRecordsByFilter(
        'assets',
        "proposed_slug ~ 'prova-ponte' || title ~ 'PROVA DA PONTE'",
        '',
        50,
        0,
      )
    } catch (e) {
      problemas.push('nao consegui varrer assets: ' + e)
    }
    for (const a of artigos) {
      app.delete(a)
      apagados++
    }

    // 2. as duas contas de diagnóstico
    for (const email of ['diag.artigo@figaro.invalid', 'diag.fila@figaro.invalid']) {
      let contas = []
      try {
        contas = app.findRecordsByFilter('users', "email = '" + email + "'", '', 5, 0)
      } catch (e) {
        problemas.push('nao consegui procurar ' + email + ': ' + e)
        continue
      }
      for (const u of contas) app.delete(u)
    }

    // ───────────────────────────────────────────────────────────────
    // VERIFICAÇÃO
    // ───────────────────────────────────────────────────────────────
    let restamArtigos = -1
    try {
      restamArtigos = app.findRecordsByFilter('assets', '', '', 200, 0).length
    } catch (e) {
      problemas.push('assets ilegivel: ' + e)
    }
    if (restamArtigos !== 0) problemas.push('restaram ' + restamArtigos + ' artigos')

    for (const email of ['diag.artigo@figaro.invalid', 'diag.fila@figaro.invalid']) {
      let n = -1
      try {
        n = app.findRecordsByFilter('users', "email = '" + email + "'", '', 5, 0).length
      } catch (e) {
        problemas.push('users ilegivel: ' + e)
        continue
      }
      if (n !== 0) problemas.push('a conta ' + email + ' AINDA existe')
    }

    // as 3 publicações ficaram sincronizadas — não podem voltar para a fila
    let naFila = -1
    try {
      naFila = app.findRecordsByFilter('publications', 'sync_pending = true', '', 50, 0).length
    } catch (e) {
      problemas.push('publications ilegivel: ' + e)
    }
    if (naFila !== 0) problemas.push('fila de publicacoes tem ' + naFila + ', esperava 0')

    let pubs = []
    try {
      pubs = app.findRecordsByFilter('publications', '', 'tracking_code', 50, 0)
    } catch (e) {
      problemas.push('nao reli publications: ' + e)
    }
    if (pubs.length !== 3) problemas.push('publications tem ' + pubs.length + ', esperava 3')
    for (const p of pubs) {
      if (!p.getString('synced_at')) {
        problemas.push(p.getString('tracking_code') + ' ficou SEM synced_at')
      }
    }

    const intocadas = { content_pieces: 7, offers: 16, channels: 4, glossary: 42 }
    for (const nome in intocadas) {
      let n = -1
      try {
        n = app.findRecordsByFilter(nome, '', '', 500, 0).length
      } catch (e) {
        problemas.push(nome + ' ilegivel: ' + e)
        continue
      }
      if (n !== intocadas[nome])
        problemas.push(nome + ' tem ' + n + ', esperava ' + intocadas[nome])
    }

    if (problemas.length) {
      throw new Error('[0087] apagados=' + apagados + ' | ' + problemas.join(' | '))
    }
  },
  (app) => {},
)
