// 0083_limpa_diag_ponte.js
// Fecha o diagnóstico da ponte (0082). Não toca em nenhum dado de produção —
// a conta era só de leitura.

migrate(
  (app) => {
    const problemas = []

    let contas = []
    try {
      contas = app.findRecordsByFilter('users', "email = 'diag.ponte@figaro.invalid'", '', 5, 0)
    } catch (e) {
      problemas.push('nao consegui procurar a conta: ' + e)
    }
    for (const u of contas) app.delete(u)

    let restam = -1
    try {
      restam = app.findRecordsByFilter(
        'users',
        "email = 'diag.ponte@figaro.invalid'",
        '',
        5,
        0,
      ).length
    } catch (e) {
      problemas.push('users ilegivel: ' + e)
    }
    if (restam !== 0) problemas.push('a conta AINDA existe')

    // as 3 publicações têm de continuar exatamente como estavam
    let pubs = []
    try {
      pubs = app.findRecordsByFilter('publications', '', 'tracking_code', 50, 0)
    } catch (e) {
      problemas.push('publications ilegivel: ' + e)
    }
    if (pubs.length !== 3) problemas.push('publications tem ' + pubs.length + ', esperava 3')

    let artigos = -1
    try {
      artigos = app.findRecordsByFilter('assets', '', '', 200, 0).length
    } catch (e) {
      problemas.push('assets ilegivel: ' + e)
    }
    if (artigos !== 0) problemas.push('assets tem ' + artigos + ', esperava 0')

    if (problemas.length) {
      throw new Error('[0083] ' + problemas.join(' | '))
    }
  },
  (app) => {},
)
