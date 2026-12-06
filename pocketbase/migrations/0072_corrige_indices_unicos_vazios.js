// 0072_corrige_indices_unicos_vazios.js
//
// DEFEITO GRAVE DO FLUXO EDITORIAL — descoberto por teste HTTP em 06/12/2026.
//
// SINTOMA: cria-se UM artigo. O SEGUNDO falha com
//   {"idempotency_key":{"code":"validation_not_unique","message":"Value must be unique."}}
//
// CAUSA: o índice
//   CREATE UNIQUE INDEX idx_artigos_idempotency_key ON assets (idempotency_key)
// não tem cláusula parcial. Em SQLite (o banco do PocketBase) vários NULL
// convivem, mas várias STRINGS VAZIAS não: `''` não é NULL. Todo artigo
// criado pela tela nasce com `idempotency_key = ''` (o campo não aparece no
// formulário porque é de sistema, e o hook de sync só o preenche depois, ao
// aprovar). Resultado: o primeiro artigo ocupa o `''`, e do segundo em diante
// a criação é recusada.
//
// Isso NÃO é detalhe: é o que impede o Figaro Gossip de produzir mais de um
// artigo. O fluxo editorial inteiro trava no segundo.
//
// MESMO DEFEITO EM `publications`: `idx_materiais_idempotency_key` é único e
// sem filtro, e as publicações também nascem com `''`. Hoje há 3 publicações
// com chave preenchida por seed, então não apareceu — mas a próxima criada
// pela tela repetiria o erro.
//
// A CORREÇÃO: recriar os dois índices com `WHERE idempotency_key != ''`.
// Assim o índice ÚNICO continua garantindo o que ele existe para garantir —
// dois envios da MESMA chave não duplicam no Core — e deixa de punir o
// rascunho que ainda não tem chave.
//
// `variants` não tem esse índice (a chave de idempotência é a do artigo, por
// desenho); confirmei na definição da coleção.

migrate(
  (app) => {
    const problemas = []

    const alvos = [
      {
        colecao: 'assets',
        indiceAntigo: 'idx_artigos_idempotency_key',
        indiceNovo:
          "CREATE UNIQUE INDEX `idx_artigos_idempotency_key` ON `assets` (`idempotency_key`) WHERE `idempotency_key` != ''",
      },
      {
        colecao: 'publications',
        indiceAntigo: 'idx_materiais_idempotency_key',
        indiceNovo:
          "CREATE UNIQUE INDEX `idx_materiais_idempotency_key` ON `publications` (`idempotency_key`) WHERE `idempotency_key` != ''",
      },
    ]

    for (const alvo of alvos) {
      let col = null
      try {
        col = app.findCollectionByNameOrId(alvo.colecao)
      } catch (e) {
        problemas.push(alvo.colecao + ' nao existe')
        continue
      }

      const atuais = col.indexes || []
      const outros = []
      let tinha = false
      for (const q of atuais) {
        if (String(q).indexOf(alvo.indiceAntigo) >= 0) {
          tinha = true
        } else {
          outros.push(q)
        }
      }
      if (!tinha) {
        problemas.push(
          alvo.colecao + ': indice ' + alvo.indiceAntigo + ' nao encontrado para trocar',
        )
        continue
      }

      col.indexes = outros.concat([alvo.indiceNovo])
      try {
        app.save(col)
      } catch (e) {
        // se a recriação falhar (ex.: já existirem duas chaves iguais não
        // vazias), o índice antigo precisa voltar, senão a coleção fica sem
        // proteção nenhuma.
        problemas.push(alvo.colecao + ': falhou salvar indices: ' + e)
        continue
      }
    }

    // ───────────────────────────────────────────────────────────────
    // VERIFICAÇÃO — o índice novo tem o filtro e o antigo sem filtro saiu
    // ───────────────────────────────────────────────────────────────
    for (const alvo of alvos) {
      let col = null
      try {
        col = app.findCollectionByNameOrId(alvo.colecao)
      } catch (e) {
        problemas.push(alvo.colecao + ' ilegivel depois do save')
        continue
      }
      const lista = col.indexes || []
      let comFiltro = false
      let semFiltro = false
      for (const q of lista) {
        const s = String(q)
        if (s.indexOf(alvo.indiceAntigo) < 0) continue
        if (s.toUpperCase().indexOf('WHERE') >= 0) comFiltro = true
        else semFiltro = true
      }
      if (!comFiltro) problemas.push(alvo.colecao + ': indice novo sem clausula WHERE')
      if (semFiltro) problemas.push(alvo.colecao + ': indice ANTIGO sem filtro ainda presente')
    }

    // ───────────────────────────────────────────────────────────────
    // PROVA: agora pode existir mais de um registro com chave vazia
    // ───────────────────────────────────────────────────────────────
    let colA = null
    try {
      colA = app.findCollectionByNameOrId('assets')
    } catch (e) {
      throw new Error('[0072] assets ilegivel: ' + e)
    }

    const a = new Record(colA)
    a.set('title', 'probe-indice-a')
    a.set('category', 'TRAVEL')
    a.set('proposed_slug', 'probe-indice-a')
    a.set('status', 'rascunho')
    a.set('idempotency_key', '')
    app.save(a)

    const b = new Record(colA)
    b.set('title', 'probe-indice-b')
    b.set('category', 'TRAVEL')
    b.set('proposed_slug', 'probe-indice-b')
    b.set('status', 'rascunho')
    b.set('idempotency_key', '')
    try {
      app.save(b)
    } catch (e) {
      problemas.push('SEGUNDO registro com chave vazia AINDA falha: ' + e)
    }

    // e o índice único tem de CONTINUAR valendo para chave preenchida
    const c = new Record(colA)
    c.set('title', 'probe-indice-c')
    c.set('category', 'TRAVEL')
    c.set('proposed_slug', 'probe-indice-c')
    c.set('status', 'rascunho')
    c.set('idempotency_key', 'chave-unica-teste-0072')
    app.save(c)

    const d = new Record(colA)
    d.set('title', 'probe-indice-d')
    d.set('category', 'TRAVEL')
    d.set('proposed_slug', 'probe-indice-d')
    d.set('status', 'rascunho')
    d.set('idempotency_key', 'chave-unica-teste-0072')
    let duplicou = false
    try {
      app.save(d)
      duplicou = true
    } catch (e) {
      duplicou = false
    }
    if (duplicou) {
      problemas.push('chave preenchida DUPLICOU — o indice unico parou de valer')
    }

    // limpa os probes (as 4 linhas de teste e a d2 da conta de diagnóstico)
    for (const r of [a, b, c]) {
      try {
        app.delete(r)
      } catch (e) {
        problemas.push('nao consegui apagar probe: ' + e)
      }
    }
    try {
      const restos = app.findRecordsByFilter(
        'assets',
        "proposed_slug ~ 'diag-' || proposed_slug ~ 'dg' || proposed_slug ~ 'probe-'",
        '',
        50,
        0,
      )
      for (const r of restos) app.delete(r)
    } catch (e) {
      problemas.push('nao consegui limpar sobras de teste: ' + e)
    }

    let total = -1
    try {
      total = app.findRecordsByFilter('assets', '', '', 500, 0).length
    } catch (e) {
      problemas.push('assets ilegivel no fim: ' + e)
    }
    if (total !== 0) {
      problemas.push('esperava 0 artigos depois da limpeza, achei ' + total)
    }

    if (problemas.length) {
      throw new Error('[0072] ' + problemas.join(' | '))
    }
  },
  (app) => {},
)
