// 0073_limpa_diag_blocks.js
//
// Fecha o diagnóstico do hook de body_blocks (0071): apaga os artigos de
// teste e a conta temporária, na MESMA leva em que foram criados.
//
// O que ficou provado antes de limpar (teste por HTTP autenticado, 06/12):
//   · body_blocks como string       → 400 "precisa ser uma lista de blocos"  ✔
//   · body_blocks lista válida      → 200, com acento preservado             ✔
//   · body_blocks item sem `type`   → 400 "está sem `type`"                  ✔
//   · body_blocks vazio             → 200                                    ✔
//   · TRÊS artigos criados seguidos → 200, 200, 200 (antes travava no 2º)    ✔
//
// A conta `diag.blocks@figaro.invalid` só existe para medir a API
// autenticada — é o único caminho, porque anônimo recebe 200 com lista vazia
// e não distingue "sem permissão" de "sem dado".

migrate(
  (app) => {
    const problemas = []
    let apagados = 0

    // 1. artigos de teste
    for (const slug of [
      'artigo-teste-1',
      'artigo-teste-2',
      'artigo-teste-3',
      'teste-string-diag',
      'teste-lista-diag',
      'diag-t1',
      'diag-t2',
      'diag-t3',
      'diag-t4',
      'dg1',
      'dg2',
      'dg3',
      'dg4',
    ]) {
      let achados = []
      try {
        achados = app.findRecordsByFilter('assets', "proposed_slug = '" + slug + "'", '', 10, 0)
      } catch (e) {
        continue
      }
      for (const r of achados) {
        app.delete(r)
        apagados++
      }
    }

    // 2. sobras por prefixo (qualquer coisa que os testes deixaram)
    try {
      const sobras = app.findRecordsByFilter(
        'assets',
        "title ~ 'teste' || title ~ 'Artigo ' || proposed_slug ~ 'diag'",
        '',
        100,
        0,
      )
      for (const r of sobras) {
        app.delete(r)
        apagados++
      }
    } catch (e) {
      problemas.push('nao consegui varrer sobras: ' + e)
    }

    // 3. conta de diagnóstico
    let contas = []
    try {
      contas = app.findRecordsByFilter('users', "email = 'diag.blocks@figaro.invalid'", '', 5, 0)
    } catch (e) {
      problemas.push('nao consegui procurar a conta: ' + e)
    }
    for (const u of contas) app.delete(u)

    // ───────────────────────────────────────────────────────────────
    // VERIFICAÇÃO
    // ───────────────────────────────────────────────────────────────
    let restamArtigos = -1
    try {
      restamArtigos = app.findRecordsByFilter('assets', '', '', 500, 0).length
    } catch (e) {
      problemas.push('assets ilegivel: ' + e)
    }
    if (restamArtigos !== 0) {
      problemas.push('restaram ' + restamArtigos + ' artigos (esperava 0)')
    }

    let restamContas = -1
    try {
      restamContas = app.findRecordsByFilter(
        'users',
        "email = 'diag.blocks@figaro.invalid'",
        '',
        5,
        0,
      ).length
    } catch (e) {
      problemas.push('users ilegivel: ' + e)
    }
    if (restamContas !== 0) {
      problemas.push('a conta de diagnostico AINDA existe')
    }

    // 4. as publicações não foram tocadas
    let pubs = -1
    try {
      pubs = app.findRecordsByFilter('publications', '', '', 200, 0).length
    } catch (e) {
      problemas.push('publications ilegivel: ' + e)
    }
    if (pubs !== 3) {
      problemas.push('publications tem ' + pubs + ', esperava 3 (o teste nao devia tocar aqui)')
    }

    if (problemas.length) {
      throw new Error('[0073] apagados=' + apagados + ' | ' + problemas.join(' | '))
    }
  },
  (app) => {},
)
