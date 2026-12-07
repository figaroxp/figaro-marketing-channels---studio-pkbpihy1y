// 0081_limpa_diag_cta.js
// Fecha o diagnóstico do cta_key (0080): apaga os artigos de teste e a conta.
//
// PROVADO (HTTP, 07/12): cta com `cta_key` → 200 · cta com `cta_id` → 200 ·
// cta sem nenhum dos dois → 400 com a mensagem certa · lista misturando texto
// e cta_key → 200.

migrate(
  (app) => {
    const problemas = []
    let apagados = 0

    for (const slug of ['cta-1', 'cta-2', 'cta-3', 'cta-4']) {
      let achados = []
      try {
        achados = app.findRecordsByFilter('assets', "proposed_slug = '" + slug + "'", '', 5, 0)
      } catch (e) {
        continue
      }
      for (const r of achados) {
        app.delete(r)
        apagados++
      }
    }

    let contas = []
    try {
      contas = app.findRecordsByFilter('users', "email = 'diag.cta@figaro.invalid'", '', 5, 0)
    } catch (e) {
      problemas.push('nao consegui procurar a conta: ' + e)
    }
    for (const u of contas) app.delete(u)

    let restam = -1
    try {
      restam = app.findRecordsByFilter('assets', '', '', 200, 0).length
    } catch (e) {
      problemas.push('assets ilegivel: ' + e)
    }
    if (restam !== 0) problemas.push('restaram ' + restam + ' artigos')

    let restamContas = -1
    try {
      restamContas = app.findRecordsByFilter(
        'users',
        "email = 'diag.cta@figaro.invalid'",
        '',
        5,
        0,
      ).length
    } catch (e) {
      problemas.push('users ilegivel: ' + e)
    }
    if (restamContas !== 0) problemas.push('a conta AINDA existe')

    const intocadas = { publications: 3, content_pieces: 7, offers: 16, channels: 4 }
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
      throw new Error('[0081] apagados=' + apagados + ' | ' + problemas.join(' | '))
    }
  },
  (app) => {},
)
