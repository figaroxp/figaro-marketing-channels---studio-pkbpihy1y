// 0089_limpa_diag_rota.js
// Fecha a conta de diagnóstico da rota de mídia (0088).

migrate(
  (app) => {
    const problemas = []

    let contas = []
    try {
      contas = app.findRecordsByFilter('users', "email = 'diag.rota@figaro.invalid'", '', 5, 0)
    } catch (e) {
      problemas.push('nao consegui procurar a conta: ' + e)
    }
    for (const u of contas) app.delete(u)

    let restam = -1
    try {
      restam = app.findRecordsByFilter(
        'users',
        "email = 'diag.rota@figaro.invalid'",
        '',
        5,
        0,
      ).length
    } catch (e) {
      problemas.push('users ilegivel: ' + e)
    }
    if (restam !== 0) problemas.push('a conta AINDA existe')

    // o que não pode ter mudado
    let artigos = -1
    try {
      artigos = app.findRecordsByFilter('assets', '', '', 200, 0).length
    } catch (e) {
      problemas.push('assets ilegivel: ' + e)
    }
    if (artigos !== 0) problemas.push('assets tem ' + artigos + ', esperava 0')

    let pubs = -1
    try {
      pubs = app.findRecordsByFilter('publications', '', '', 50, 0).length
    } catch (e) {
      problemas.push('publications ilegivel: ' + e)
    }
    if (pubs !== 3) problemas.push('publications tem ' + pubs + ', esperava 3')

    let midias = -1
    try {
      midias = app.findRecordsByFilter('media', '', '', 200, 0).length
    } catch (e) {
      problemas.push('media ilegivel: ' + e)
    }
    if (midias !== 0) problemas.push('media tem ' + midias + ', esperava 0')

    if (problemas.length) throw new Error('[0089] ' + problemas.join(' | '))
  },
  (app) => {},
)
